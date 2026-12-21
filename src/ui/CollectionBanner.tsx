import { useAlbumCoverRef } from '@/cover/useLibraryCoverRef';
import { useCoverArt } from '@/cover/useCoverArt';
import { coverServerScopeForServerId } from '@/cover/serverScope';
import type { SubsonicSong } from '@/lib/api/subsonicTypes';
import { isExplicit } from '@/lib/media/explicitStatus';
import ExplicitCoverVeil from '@/ui/ExplicitCoverVeil';
import { totalDurationLabel } from '@/lib/format/playlistDetailHelpers';
import { Music2, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function CollectionBanner({ title, songs, complete, onPlay, accessory }: {
  title: string;
  songs: SubsonicSong[];
  complete: boolean;
  onPlay?: () => void;
  accessory?: ReactNode;
}) {
  const { t } = useTranslation();
  const cover = songs.find(song => song.albumId && song.coverArt) ?? songs.find(song => song.albumId);
  const coverRef = useAlbumCoverRef(cover?.albumId, cover?.coverArt, coverServerScopeForServerId(cover?.serverId),
    { libraryResolve: false });
  const art = useCoverArt(coverRef, 172, { surface: 'sparse', ensurePriority: 'high' });
  const durationKnown = complete && songs.length > 0 && songs.every(song => (song.duration ?? 0) > 0);
  return (
    <header className="collection-banner">
      <div className="collection-banner-cover" aria-hidden="true">
        <Music2 size={42} strokeWidth={1.2} />
        {art.src && <img src={art.src} alt="" onError={event => {
          event.currentTarget.style.visibility = 'hidden';
          art.onImgError?.();
        }} />}
        <ExplicitCoverVeil explicit={isExplicit(cover)} />
      </div>
      <div className="collection-banner-meta">
        <h1 className="album-detail-title">{title}</h1>
        {complete && <div className="collection-banner-stats">
          <span>{t('tracks.count', { count: songs.length })}</span>
          {durationKnown && <span>{totalDurationLabel(songs)}</span>}
        </div>}
        <div className="collection-banner-actions">
          {onPlay && songs.length > 0 && (
            <button type="button" className="btn btn-primary collection-banner-play" onClick={onPlay}>
              <Play size={16} fill="currentColor" /> {t('albumDetail.playAll')}
            </button>
          )}
          {accessory}
        </div>
      </div>
    </header>
  );
}
