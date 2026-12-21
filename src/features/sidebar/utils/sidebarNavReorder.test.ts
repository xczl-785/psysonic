import { describe, expect, it } from 'vitest';
import { applySidebarReorderById, getVisibleLibraryItems, resolveStartRoute } from '@/features/sidebar/utils/sidebarNavReorder';
import { DEFAULT_SIDEBAR_ITEMS, migrateSidebarItems, sidebarItemEnabled, type SidebarItemConfig } from '@/features/sidebar/store/sidebarStore';

const online = { localSourceActive: false, navidromeSharingEnabled: false, isServerOffline: false };
const start = (items: SidebarItemConfig[], mode: 'hub' | 'separate', lucky: boolean) =>
  resolveStartRoute(items, mode, lucky, online);

const only = (...ids: string[]): SidebarItemConfig[] =>
  DEFAULT_SIDEBAR_ITEMS.map(i => ({ ...i, visible: ids.includes(i.id) }));

const ids = (items: SidebarItemConfig[]): string[] => items.map(i => i.id);

describe('applySidebarReorderById', () => {
  it('moves a library item to before the target by id', () => {
    // Hidden entries can still be rearranged by stable id.
    const next = applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'genres',
      { id: 'artists', before: true, section: 'library' },
    );
    expect(next).not.toBeNull();
    const order = ids(next!);
    expect(order.indexOf('genres')).toBe(order.indexOf('artists') - 1);
    expect(next!.length).toBe(DEFAULT_SIDEBAR_ITEMS.length);
  });

  it('moves a library item to after the target by id', () => {
    const next = applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'artists',
      { id: 'genres', before: false, section: 'library' },
    );
    const order = ids(next!);
    expect(order.indexOf('artists')).toBe(order.indexOf('genres') + 1);
  });

  it('reorders correctly even when a hidden/gated item sits between the rows', () => {
    // The #1164 class: luckyMix is present in the stored list but hidden from
    // render. An index-based reorder desynced here; the id-based one must not.
    // Move genres to just before artists; luckyMix must keep its absolute slot.
    const items = only('genres', 'artists');
    const anchors = ['artists', 'luckyMix', 'genres'];
    const ordered = [...anchors.map(id => items.find(item => item.id === id)!),
      ...items.filter(item => !anchors.includes(item.id))];
    const next = applySidebarReorderById(
      ordered, 'library', 'genres', { id: 'artists', before: true, section: 'library' },
    );
    expect(ids(next!).slice(0, 3)).toEqual(['genres', 'artists', 'luckyMix']);
  });

  it('returns null on an unknown dragged id (defensive guard)', () => {
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'does-not-exist',
      { id: 'artists', before: true, section: 'library' },
    )).toBeNull();
  });

  it('returns null on an unknown target id (defensive guard)', () => {
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'genres',
      { id: 'does-not-exist', before: true, section: 'library' },
    )).toBeNull();
  });

  it('returns null when the section does not match the drop target', () => {
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'genres',
      { id: 'statistics', before: true, section: 'system' },
    )).toBeNull();
  });

  it('returns null when an id does not belong to the claimed section', () => {
    // 'statistics' is a system item — cannot be reordered as a library row.
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'system', 'statistics',
      { id: 'genres', before: true, section: 'system' },
    )).toBeNull();
  });

  it('returns null for a conserved (non-reorderable) id', () => {
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'losslessAlbums',
      { id: 'genres', before: true, section: 'library' },
    )).toBeNull();
  });

  it('returns null on a no-op drop (onto itself or its own edge)', () => {
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'artists',
      { id: 'artists', before: true, section: 'library' },
    )).toBeNull();
    // Dropping artists immediately before Most Played changes nothing.
    expect(applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'artists',
      { id: 'mostPlayed', before: true, section: 'library' },
    )).toBeNull();
  });

  it('does not mutate the input array', () => {
    const snapshot = ids(DEFAULT_SIDEBAR_ITEMS);
    applySidebarReorderById(
      DEFAULT_SIDEBAR_ITEMS, 'library', 'genres',
      { id: 'artists', before: true, section: 'library' },
    );
    expect(ids(DEFAULT_SIDEBAR_ITEMS)).toEqual(snapshot);
  });
});

describe('resolveStartRoute', () => {
  it('defaults to Tracks and preserves Mainstage as an explicit destination', () => {
    expect(start(DEFAULT_SIDEBAR_ITEMS, 'hub', false)).toBe('/tracks');
    expect(start(only('mainstage'), 'hub', false)).toBe('/mainstage');
  });

  it('shares the same default and source-aware library ordering as the sidebar', () => {
    expect(ids(getVisibleLibraryItems(DEFAULT_SIDEBAR_ITEMS, 'hub', false, online)))
      .toEqual(['tracks', 'favorites', 'allAlbums', 'artists', 'mostPlayed', 'playlists']);
    const native = { ...online, localSourceActive: true };
    expect(ids(getVisibleLibraryItems(DEFAULT_SIDEBAR_ITEMS, 'hub', false, native)))
      .toEqual(['tracks', 'favorites', 'allAlbums', 'artists', 'mostPlayed', 'folderBrowser', 'playlists']);
    expect(resolveStartRoute(only('folderBrowser'), 'hub', false, native)).toBe('/folders');
    expect(start(only('folderBrowser'), 'hub', false)).toBeNull();
  });

  it('returns null when no library item is visible (caller renders empty Mainstage)', () => {
    const items = DEFAULT_SIDEBAR_ITEMS.map(i => ({ ...i, visible: false }));
    expect(start(items, 'hub', false)).toBeNull();
  });

  it('honours sidebar order — first visible entry wins', () => {
    expect(start(only('favorites', 'artists'), 'hub', false)).toBe('/favorites');
    expect(start(only('favorites'), 'hub', false)).toBe('/favorites');
  });

  it('skips luckyMix when it is not available', () => {
    const items = only('luckyMix', 'genres');
    // separate mode surfaces luckyMix, but availability gate is off → next item
    expect(start(items, 'separate', false)).toBe('/genres');
    expect(start(items, 'separate', true)).toBe('/lucky-mix');
  });

  it('respects randomNavMode hub/separate gating', () => {
    // randomPicker (Build a Mix) only exists in hub mode; randomMix only in separate.
    expect(start(only('randomPicker'), 'hub', false)).toBe('/random');
    expect(start(only('randomPicker'), 'separate', false)).toBeNull();
    expect(start(only('randomMix'), 'separate', false)).toBe('/random/mix');
    expect(start(only('randomMix'), 'hub', false)).toBeNull();
  });
});

describe('legacy Sidebar settings', () => {
  it('migrates only an unmodified legacy default preset', () => {
    const order = 'mainstage newReleases allAlbums tracks randomPicker randomMix randomAlbums luckyMix artists composers genres moods labels favorites playlists shared mostPlayed losslessAlbums radio folderBrowser deviceSync burner statistics help'.split(' ');
    const hidden = new Set('composers labels losslessAlbums folderBrowser deviceSync burner'.split(' '));
    const legacy = order.map(id => ({ id, visible: !hidden.has(id) }));
    expect(migrateSidebarItems(legacy)).toEqual(DEFAULT_SIDEBAR_ITEMS);
    const custom = [legacy[3], ...legacy.filter(({ id }) => id !== 'tracks')].map(item =>
      item.id === 'genres' || item.id === 'folderBrowser' ? { ...item, visible: item.id === 'folderBrowser' } : item);
    expect(migrateSidebarItems(custom)).toEqual(custom);
    const folder = migrateSidebarItems([legacy.find(item => item.id === 'folderBrowser')!])[0];
    expect(sidebarItemEnabled(folder, true)).toBe(true);
    expect(sidebarItemEnabled(folder, false)).toBe(false);
  });
});
