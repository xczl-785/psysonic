import { invoke } from '@tauri-apps/api/core';
import type { SubsonicPlaylist, SubsonicSong } from './subsonicTypes';
import { findServerByIdOrIndexKey } from '@/lib/server/serverLookup';
import { useAuthStore } from '@/store/authStore';

export type LocalPlaylistMutation =
  | { type: 'create'; name: string; songIds: string[] }
  | { type: 'append' | 'replace'; id: string; songIds: string[] }
  | { type: 'remove'; id: string; indices: number[] }
  | { type: 'rename'; id: string; name: string; comment: string }
  | { type: 'delete'; id: string };

export function localPlaylistServer(serverId?: string | null): string | undefined {
  const profile = serverId ? findServerByIdOrIndexKey(serverId) : useAuthStore.getState().getActiveServer();
  return profile?.kind === 'local' ? profile.id : undefined;
}

export async function listLocalPlaylists(serverKey: string): Promise<SubsonicPlaylist[]> {
  const rows = await invoke<SubsonicPlaylist[]>('local_playlists_list', { serverKey });
  return rows.map(row => ({ ...row, serverId: serverKey, public: false, smart: false }));
}

export async function getLocalPlaylist(serverKey: string, id: string): Promise<{ playlist: SubsonicPlaylist; songs: SubsonicSong[] }> {
  const result = await invoke<{ playlist: SubsonicPlaylist; songs: SubsonicSong[] }>('local_playlist_get', { serverKey, id });
  return {
    playlist: { ...result.playlist, serverId: serverKey, public: false, smart: false },
    songs: result.songs.map(song => ({ ...song, artist: song.artist ?? '', serverId: serverKey })),
  };
}

export async function mutateLocalPlaylist(serverKey: string, mutation: LocalPlaylistMutation): Promise<SubsonicPlaylist | null> {
  const row = await invoke<SubsonicPlaylist | null>('local_playlist_mutate', { serverKey, mutation });
  return row && { ...row, serverId: serverKey, public: false, smart: false };
}

export async function importLocalPlaylist(serverKey: string): Promise<{ playlist: SubsonicPlaylist; skipped: number } | null> {
  const result = await invoke<{ playlist: SubsonicPlaylist; skipped: number } | null>('local_playlist_import', { serverKey });
  return result && { skipped: result.skipped, playlist: { ...result.playlist, serverId: serverKey } };
}

export function exportLocalPlaylist(serverKey: string, id: string): Promise<boolean> {
  return invoke('local_playlist_export', { serverKey, id });
}
