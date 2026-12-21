import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface SidebarItemConfig {
  id: string;
  visible: boolean;
  /** The built-in Folders preference is on only for native sources. */
  localOnly?: true;
}

/** Kept in nav/routes but hidden from sidebar and visibility settings. */
export const CONSERVED_SIDEBAR_NAV_IDS = new Set<string>(['losslessAlbums']);

// All configurable nav items in their default order.
// Fixed items (nowPlaying, settings, offline) are not listed here.
const LEGACY_DEFAULT_SIDEBAR_ITEMS: SidebarItemConfig[] = [
  { id: 'mainstage',     visible: true },
  { id: 'newReleases',   visible: true },
  { id: 'allAlbums',     visible: true },
  { id: 'tracks',        visible: true },
  { id: 'randomPicker',  visible: true },
  { id: 'randomMix',     visible: true },
  { id: 'randomAlbums',  visible: true },
  { id: 'luckyMix',      visible: true },
  { id: 'artists',       visible: true },
  { id: 'composers',     visible: false },
  { id: 'genres',        visible: true },
  { id: 'moods',         visible: true },
  { id: 'labels',        visible: false },
  { id: 'favorites',     visible: true },
  { id: 'playlists',     visible: true },
  { id: 'shared',        visible: true },
  { id: 'mostPlayed',    visible: true },
  { id: 'losslessAlbums',visible: false },
  { id: 'radio',         visible: true },
  { id: 'folderBrowser', visible: false },
  { id: 'deviceSync',    visible: false },
  { id: 'burner',        visible: false },
  { id: 'statistics',    visible: true },
  { id: 'help',          visible: true },
];

const CORE_ITEMS = ['tracks', 'favorites', 'allAlbums', 'artists', 'mostPlayed', 'folderBrowser', 'playlists'] as const;
const coreIds = new Set<string>(CORE_ITEMS);

export const DEFAULT_SIDEBAR_ITEMS: SidebarItemConfig[] = [
  ...CORE_ITEMS.map(id => id === 'folderBrowser'
    ? { id, visible: true, localOnly: true as const }
    : { id, visible: true }),
  ...LEGACY_DEFAULT_SIDEBAR_ITEMS.filter(item => !coreIds.has(item.id)).map(item => ({ ...item, visible: false })),
];

export function sidebarItemEnabled(item: SidebarItemConfig, local: boolean): boolean {
  return item.visible && (!item.localOnly || local);
}

/** Untouched v0 defaults get the new preset; any deliberate order/visibility
 * change keeps the old layout. Folders used to be implicit on native sources. */
export function migrateSidebarItems(raw: unknown): SidebarItemConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_SIDEBAR_ITEMS;
  const items = raw.filter((item): item is SidebarItemConfig =>
    item != null && typeof item.id === 'string' && typeof item.visible === 'boolean');
  const untouched = items.length === LEGACY_DEFAULT_SIDEBAR_ITEMS.length
    && items.every((item, index) => {
      const old = LEGACY_DEFAULT_SIDEBAR_ITEMS[index];
      return item.id === old.id && item.visible === old.visible;
    });
  if (untouched) return DEFAULT_SIDEBAR_ITEMS;
  return items.map(item => item.id === 'folderBrowser' && !item.visible
    ? { ...item, visible: true, localOnly: true }
    : item);
}

interface SidebarStore {
  items: SidebarItemConfig[];
  setItems: (items: SidebarItemConfig[]) => void;
  toggleItem: (id: string, local?: boolean) => void;
  reset: () => void;
}

export const useSidebarStore = create<SidebarStore>()(
  persist(
    (set) => ({
      items: DEFAULT_SIDEBAR_ITEMS,

      setItems: (items) => set({ items }),

      toggleItem: (id, local = false) => set((s) => ({
        items: s.items.map(item => item.id === id ? { id, visible: !sidebarItemEnabled(item, local) } : item),
      })),

      reset: () => set({ items: DEFAULT_SIDEBAR_ITEMS }),
    }),
    {
      name: 'psysonic_sidebar',
      version: 1,
      migrate: (state, version) => ({
        items: version === 0 ? migrateSidebarItems((state as { items?: unknown } | null)?.items)
          : DEFAULT_SIDEBAR_ITEMS,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Sanitize: remove any null/corrupted entries that may have been persisted
        const safe = (state.items ?? []).filter((i): i is SidebarItemConfig => i != null && typeof i.id === 'string');
        const known = new Set(safe.map(i => i.id));
        const missing = DEFAULT_SIDEBAR_ITEMS.filter(i => !known.has(i.id));
        const merged = missing.length > 0 ? [...safe, ...missing] : safe;
        state.items = merged.map(item =>
          CONSERVED_SIDEBAR_NAV_IDS.has(item.id) ? { ...item, visible: false } : item,
        );
      },
    }
  )
);
