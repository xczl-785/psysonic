import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/store/authStore';
import { shouldAttemptSubsonicForServer } from '@/lib/network/subsonicNetworkGuard';
import { resolveStorageServerIndexKey, canonicalQueueServerKey } from '@/lib/server/serverIndexKey';
import { enterLocalMusicLibrary, refreshLocalSource, useLocalSourceScans } from './localSourceSession';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', async importOriginal => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke,
}));
vi.mock('@/store/offlineLocalLibrarySyncRevision', () => ({ bumpLibrarySyncRevision: vi.fn() }));

beforeEach(() => {
  invoke.mockReset();
  useLocalSourceScans.setState({}, true);
  useAuthStore.setState({ servers: [], activeServerId: null, libraryBrowseServerIds: [], isLoggedIn: false });
});

describe('native source session', () => {
  it('admits a local source immediately and never treats it as a Subsonic endpoint', async () => {
    invoke.mockResolvedValue({
      folders: [{ id: 'music', name: 'Music', path: '/Music' }],
      trackCount: 3,
      skippedCount: 1,
    });
    const id = enterLocalMusicLibrary('Local library', ['/Music']);
    expect(useAuthStore.getState()).toMatchObject({ isLoggedIn: true, activeServerId: id });
    expect(useAuthStore.getState().getBaseUrl()).toBe('');
    expect(shouldAttemptSubsonicForServer(id)).toBe(false);
    expect(resolveStorageServerIndexKey(id)).toBe(id);
    expect(canonicalQueueServerKey(id)).toBe(id);
    expect(useAuthStore.getState().mintedServerProfileIds).toContain(id);
    expect(invoke).toHaveBeenCalledWith('local_library_refresh', { serverKey: id, roots: ['/Music'] });
    await vi.waitFor(() => expect(useLocalSourceScans.getState()[id]).toMatchObject({ phase: 'ready', trackCount: 3 }));
    expect(useAuthStore.getState().musicFolders).toEqual([{ id: 'music', name: 'Music' }]);
  });

  it('leaves the old roots in place if native scan fails and only uses refresh to remove roots', async () => {
    const id = useAuthStore.getState().addServer({
      kind: 'local', name: 'Local', localRoots: ['/Music'], url: '', username: '', password: '',
    });
    invoke.mockRejectedValueOnce(new Error('folder missing'));
    await expect(refreshLocalSource(id, [])).resolves.toBe(false);
    expect(useAuthStore.getState().servers[0]?.localRoots).toEqual(['/Music']);
    invoke.mockResolvedValueOnce({ folders: [], trackCount: 0, skippedCount: 0 });
    await expect(refreshLocalSource(id, [])).resolves.toBe(true);
    expect(useAuthStore.getState().servers[0]?.localRoots).toEqual([]);
    expect(invoke.mock.calls.every(([command]) => command === 'local_library_refresh')).toBe(true);
  });
});

describe('background source publication', () => {
  it('updates a configured local source while a remote source is active, without restoring stale roots', async () => {
    const { applyLocalWatchUpdate } = await import('./localSourceSession');
    const auth = useAuthStore.getState();
    const id = auth.addServer({
      kind: 'local', name: 'Local', localRoots: ['/Music'], url: '', username: '', password: '',
    });
    const remote = auth.addServer({ name: 'Remote', url: 'https://example.test', username: 'u', password: 'p' });
    auth.setActiveServer(remote);
    const watched = {
      serverKey: id,
      requestedRoots: ['/Music'],
      folders: [{ id: 'music', name: 'Music', path: '/Music' }],
      trackCount: 7,
      skippedCount: 0,
    };
    applyLocalWatchUpdate(watched);
    expect(useAuthStore.getState().activeServerId).toBe(remote);
    expect(useAuthStore.getState().musicFoldersByServer[id]).toEqual([{ id: 'music', name: 'Music' }]);
    expect(useLocalSourceScans.getState()[id]).toMatchObject({ phase: 'ready', trackCount: 7 });
    auth.updateServer(id, { localRoots: [] });
    applyLocalWatchUpdate({ ...watched, trackCount: 99 });
    expect(useAuthStore.getState().servers.find(server => server.id === id)?.localRoots).toEqual([]);
    expect(useLocalSourceScans.getState()[id]).toMatchObject({ phase: 'ready', trackCount: 7 });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('does not take over the visible state of an in-flight manual refresh', async () => {
    const { applyLocalWatchUpdate } = await import('./localSourceSession');
    const id = useAuthStore.getState().addServer({
      kind: 'local', name: 'Local', localRoots: ['/Music'], url: '', username: '', password: '',
    });
    useLocalSourceScans.setState({ [id]: { phase: 'scanning' } });
    applyLocalWatchUpdate({
      serverKey: id, requestedRoots: ['/Music'],
      folders: [{ id: 'music', name: 'Music', path: '/Music' }],
      trackCount: 7, skippedCount: 0,
    });
    expect(useLocalSourceScans.getState()[id]).toEqual({ phase: 'scanning' });
    expect(useAuthStore.getState().musicFoldersByServer[id] ?? []).toEqual([]);
  });
});
