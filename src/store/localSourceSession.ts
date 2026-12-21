import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { bumpLibrarySyncRevision } from './offlineLocalLibrarySyncRevision';

interface LocalFolder {
  id: string;
  name: string;
  path: string;
}

interface LocalRefreshResult {
  folders: LocalFolder[];
  trackCount: number;
  skippedCount: number;
}

type LocalScanState =
  | { phase: 'scanning' }
  | { phase: 'ready'; trackCount: number; skippedCount: number }
  | { phase: 'failed' };

export const useLocalSourceScans = create<Record<string, LocalScanState | undefined>>(() => ({}));

export async function chooseLocalMusicDirectories(): Promise<string[]> {
  const result = await open({ directory: true, multiple: true });
  return (Array.isArray(result) ? result : result ? [result] : []).filter(Boolean);
}

export async function refreshLocalSource(serverKey: string, roots?: readonly string[]): Promise<boolean> {
  const auth = useAuthStore.getState();
  const source = auth.servers.find(server => server.id === serverKey && server.kind === 'local');
  if (!source || useLocalSourceScans.getState()[serverKey]?.phase === 'scanning') return false;
  const requested = [...new Set(roots ?? source.localRoots ?? [])];
  useLocalSourceScans.setState({ [serverKey]: { phase: 'scanning' } });
  try {
    const result = await invoke<LocalRefreshResult>('local_library_refresh', { serverKey, roots: requested });
    const current = useAuthStore.getState();
    if (!current.servers.some(server => server.id === serverKey && server.kind === 'local')) return false;
    current.updateServer(serverKey, { localRoots: result.folders.map(folder => folder.path) });
    current.setMusicFoldersForServer(serverKey, result.folders.map(({ id, name }) => ({ id, name })));
    bumpLibrarySyncRevision(serverKey);
    useLocalSourceScans.setState({
      [serverKey]: { phase: 'ready', trackCount: result.trackCount, skippedCount: result.skippedCount },
    });
    return true;
  } catch {
    useLocalSourceScans.setState({ [serverKey]: { phase: 'failed' } });
    return false;
  }
}

/** Enter the real shell immediately. Refresh is independent of login and keeps its status across routes. */
export function enterLocalMusicLibrary(name: string, roots: string[]): string {
  const auth = useAuthStore.getState();
  const serverKey = auth.addServer({ kind: 'local', name, localRoots: roots, url: '', username: '', password: '' });
  auth.setActiveServer(serverKey);
  auth.setLibraryBrowseServerExclusive(serverKey);
  auth.setLoggedIn(true);
  void refreshLocalSource(serverKey);
  return serverKey;
}

interface LocalWatchSource {
  serverKey: string;
  roots: string[];
}

interface LocalWatchUpdate extends LocalRefreshResult {
  serverKey: string;
  requestedRoots: string[];
}

function configuredLocalSources(): LocalWatchSource[] {
  return useAuthStore.getState().servers
    .filter(server => server.kind === 'local')
    .map(server => ({ serverKey: server.id, roots: server.localRoots ?? [] }));
}

function sameRoots(current: readonly string[] = [], expected: readonly string[]): boolean {
  return current.length === expected.length && current.every((root, index) => root === expected[index]);
}

/** Observer events update projections, not user configuration. The manual
 * chooser is the only path allowed to replace saved roots. */
export function applyLocalWatchUpdate(update: LocalWatchUpdate): void {
  const current = useAuthStore.getState();
  const server = current.servers.find(profile => profile.id === update.serverKey && profile.kind === 'local');
  if (!server || !sameRoots(server.localRoots, update.requestedRoots)) return;
  if (useLocalSourceScans.getState()[update.serverKey]?.phase !== 'scanning') {
    const folders = update.folders.map(({ id, name }) => ({ id, name }));
    const shown = current.musicFoldersByServer[update.serverKey] ?? [];
    if (folders.length !== shown.length || folders.some((folder, index) => (
      folder.id !== shown[index].id || folder.name !== shown[index].name
    ))) {
      current.setMusicFoldersForServer(update.serverKey, folders);
    }
    useLocalSourceScans.setState({
      [update.serverKey]: { phase: 'ready', trackCount: update.trackCount, skippedCount: update.skippedCount },
    });
  }
  bumpLibrarySyncRevision(update.serverKey);
}

let watching = false;

/** Main window owns this subscription for its lifetime, even across a Strict
 * Mode remount, route change, or a switch to Subsonic. Observe configured local
 * profiles, not the active login source. The Tauri app owns worker teardown. */
export function startLocalSourceWatches(): void {
  if (watching || !isTauri()) return;
  watching = true;
  void listen<LocalWatchUpdate>('local-library:updated', ({ payload }) => applyLocalWatchUpdate(payload))
    .then(() => {
      // Keep only the latest desired set while an IPC request is in flight.
      // The ready event listener precedes even the first native configuration.
      let lastSent = '';
      let syncing = false;
      const sync = async () => {
        if (syncing) return;
        syncing = true;
        try {
          let sources = configuredLocalSources();
          let signature = JSON.stringify(sources);
          while (signature !== lastSent) {
            try {
              await invoke('local_library_watch_sources', { sources });
            } catch {
              // Keep the desired signature unsent so the next profile update
              // can recover a failed watcher setup without a user-facing alert.
              break;
            }
            lastSent = signature;
            sources = configuredLocalSources();
            signature = JSON.stringify(sources);
          }
        } finally {
          syncing = false;
        }
      };
      useAuthStore.subscribe((state, previous) => {
        if (state.servers !== previous.servers) void sync();
      });
      void sync();
    })
    .catch(() => { watching = false; });
}
