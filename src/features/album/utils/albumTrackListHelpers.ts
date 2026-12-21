import type { ColDef } from '@/lib/hooks/useTracklistColumns';
import { TRACK_TITLE_COL } from '@/lib/hooks/useTracklistColumns';

export function codecLabel(song: { suffix?: string; bitRate?: number }, showBitrate: boolean): string {
  const parts: string[] = [];
  if (song.suffix) parts.push(song.suffix.toUpperCase());
  if (showBitrate && song.bitRate) parts.push(`${song.bitRate} kbps`);
  return parts.join(' · ');
}

export const COLUMNS: readonly ColDef[] = [
  { key: 'num',        i18nKey: null,              minWidth: 60,  defaultWidth: 60,  required: true,  align: 'end' },
  { key: 'title',      i18nKey: 'trackTitle',      ...TRACK_TITLE_COL, defaultWidth: 272, required: true },
  { key: 'artist',     i18nKey: 'trackArtist',     minWidth: 80,  defaultWidth: 132, required: false },
  { key: 'favorite',   i18nKey: 'trackFavorite',   minWidth: 50,  defaultWidth: 96,  required: false, align: 'center' },
  { key: 'rating',     i18nKey: 'trackRating',     minWidth: 80,  defaultWidth: 120, required: false, align: 'center' },
  { key: 'duration',   i18nKey: 'trackDuration',   minWidth: 72,  defaultWidth: 112,  required: false },
  { key: 'format',     i18nKey: 'trackFormat',     minWidth: 60,  defaultWidth: 90,  required: false, defaultHidden: true },
  { key: 'genre',      i18nKey: 'trackGenre',      minWidth: 60,  defaultWidth: 90,  required: false, defaultHidden: true },
  // Every genre the track carries, next to the single-value column above. Off by
  // default: most libraries tag one genre, and the pair only earns its width
  // where files carry several.
  { key: 'genres',     i18nKey: 'trackGenres',     minWidth: 80,  defaultWidth: 150, required: false, defaultHidden: true },
  // Mood tags from the file (MOOD / TMOO). Off by default like the genres pair:
  // most libraries have none, and an empty column is worse than no column.
  { key: 'mood',       i18nKey: 'trackMood',       minWidth: 80,  defaultWidth: 150, required: false, defaultHidden: true },
  { key: 'playCount',  i18nKey: 'trackPlayCount', minWidth: 60,  defaultWidth: 80,  required: false, defaultHidden: true },
  { key: 'lastPlayed', i18nKey: 'trackLastPlayed', minWidth: 90,  defaultWidth: 130, required: false, defaultHidden: true },
  { key: 'bpm',        i18nKey: 'trackBpm',        minWidth: 50,  defaultWidth: 70,  required: false, defaultHidden: true },
];

export type ColKey = 'num' | 'title' | 'artist' | 'favorite' | 'rating' | 'duration' | 'format' | 'genre' | 'genres' | 'mood' | 'playCount' | 'lastPlayed' | 'bpm';

export type SortKey = 'natural' | 'title' | 'artist' | 'album' | 'favorite' | 'rating' | 'duration' | 'playCount' | 'lastPlayed' | 'bpm';

export const SORTABLE_COLS = new Set<ColKey | 'album'>(['title', 'artist', 'album', 'favorite', 'rating', 'duration', 'playCount', 'lastPlayed', 'bpm']);

export function isSortable(key: ColKey | string): key is SortKey {
  return SORTABLE_COLS.has(key as ColKey);
}
