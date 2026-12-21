import { type ReactNode, useEffect, useRef } from 'react';
import { ChevronDown, Disc3, SkipBack, SkipForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useViewPlaying, useViewTrack } from '@/features/hub';
import { useAlbumCoverRef } from '@/cover/useLibraryCoverRef';
import { usePlaybackCoverArt } from '@/cover/usePlaybackCoverArt';
import { usePlayerStore } from '@/features/playback';
import ExplicitCoverVeil from '@/ui/ExplicitCoverVeil';
import { useThemeStore } from '@/store/themeStore';
import { isExplicit } from '@/lib/media/explicitStatus';
import { FsLyricsApple } from './FsLyricsApple';
import { FsPlayBtn } from './FsPlayBtn';
import { FsSeekbar } from './FsSeekbar';

export default function FullscreenPlayerVinyl({ onClose, themeToggle }: { onClose: () => void; themeToggle?: ReactNode }) {
  const { t } = useTranslation();
  const track = useViewTrack();
  const playing = useViewPlaying();
  const previous = usePlayerStore(state => state.previous);
  const next = usePlayerStore(state => state.next);
  const hideExplicit = useThemeStore(state => state.blurExplicitCovers) && isExplicit(track);
  const albumRef = useAlbumCoverRef(track?.albumId, undefined, undefined, { libraryResolve: false }) ?? undefined;
  const cover = usePlaybackCoverArt(albumRef, 500, {
    ensureOpts: { artistName: track?.artist ?? '', albumTitle: track?.album ?? '', allowExternalAlbum: true },
  });
  const artwork = track?.directCoverArtUrl || cover.src;
  const close = useRef<HTMLButtonElement>(null);
  const controls = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    close.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  return <section className="vinyl-player" data-vinyl-playing={playing || undefined}
    role="dialog" aria-modal="true" aria-label={t('player.fullscreen')}
    onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
      if (event.key !== 'Tab') return;
      const candidates = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
      )).filter(node => node.getClientRects().length > 0);
      const first = candidates[0];
      const last = candidates[candidates.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
    }}>
    {artwork && !hideExplicit && <img className="vinyl-backdrop" src={artwork} alt="" />}
    <button ref={close} className="vinyl-close" type="button" onClick={onClose} aria-label={t('player.closeFullscreen')}>
      <ChevronDown size={23} />
    </button>
    {themeToggle && <div className="vinyl-theme-toggle">{themeToggle}</div>}
    {track && <>
      <div className="vinyl-art">
        <div className="vinyl-deck" aria-hidden="true">
          <div className="vinyl-record">
            <div className="vinyl-label">
              {artwork ? <img src={artwork} alt="" /> : <Disc3 size={38} />}
              <ExplicitCoverVeil explicit={isExplicit(track)} />
            </div>
          </div>
          <div className="vinyl-arm"><div className="vinyl-arm-shaft" /></div>
        </div>
      </div>
      <div className="vinyl-lyrics">
        <div className="vinyl-metadata">
          <h1 title={track.title}>{track.title}</h1>
          {[track.artist, track.album === track.title ? '' : track.album].filter(Boolean).length > 0 &&
            <p>{[track.artist, track.album === track.title ? '' : track.album].filter(Boolean).join(' · ')}</p>}
        </div>
        <div className="vinyl-lyrics-lines">
          <FsLyricsApple currentTrack={track} readable showScaleBadge={false} />
        </div>
      </div>
      <div className="vinyl-transport">
        <div className="vinyl-controls" ref={controls}>
          <button type="button" className="fs-btn" onClick={() => previous()} aria-label={t('player.prev')}><SkipBack size={20} /></button>
          <FsPlayBtn controlsAnchorRef={controls} />
          <button type="button" className="fs-btn" onClick={() => next(true)} aria-label={t('player.next')}><SkipForward size={20} /></button>
        </div>
        {track.duration > 0 && <FsSeekbar duration={track.duration} />}
      </div>
    </>}
  </section>;
}
