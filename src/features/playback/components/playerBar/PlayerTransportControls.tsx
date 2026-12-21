import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Blend, ListOrdered, MessageSquareText, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Square, Sunrise } from 'lucide-react';
import { audioPreviewStop, audioPreviewStopSilent } from '@/lib/api/audio';
import type { TFunction } from 'i18next';
import type { PlayerState } from '@/features/playback/store/playerStoreTypes';
import { useAutodjTransitionUi } from '@/features/playback/store/autodjTransitionUi';
import { usePreviewStore } from '@/features/playback/store/previewStore';
import PlaybackScheduleBadge from '@/features/playback/components/PlaybackScheduleBadge';
import { usePlaybackDelayPress } from '@/features/playback/hooks/usePlaybackDelayPress';
import { usePlaybackScheduleRemaining } from '@/features/playback/utils/playbackScheduleFormat';
import { usePlayerBarLayoutStore } from '@/features/playback/store/playerBarLayoutStore';
import { skipToNextAlbum, skipToPreviousAlbum } from '@/features/playback/store/albumSkip';
import { usePlayerBarAnchoredPopover } from '@/features/playback/hooks/usePlayerBarAnchoredPopover';
import { albumSkipTooltip } from '@/features/playback/utils/albumSkipTooltip';

type RepeatMode = PlayerState['repeatMode'];
type PlayPauseBind = ReturnType<typeof usePlaybackDelayPress>['playPauseBind'];
type ScheduleRemaining = ReturnType<typeof usePlaybackScheduleRemaining>;

interface Props {
  isPlaying: boolean;
  isRadio: boolean;
  isPreviewing: boolean;
  stop: () => void;
  previous: () => void;
  next: () => void;
  toggleRepeat: () => void;
  repeatMode: RepeatMode;
  toggleShuffleMode: () => void;
  shuffleMode: boolean;
  playPauseBind: PlayPauseBind;
  scheduleRemaining: ScheduleRemaining;
  transportAnchorRef: React.RefObject<HTMLDivElement | null>;
  playSlotRef: React.RefObject<HTMLSpanElement | null>;
  lyricsAction: { disabled: boolean; active: boolean; onClick: () => void; glyph?: string };
  t: TFunction;
}

export function PlayerTransportControls({
  isPlaying, isRadio, isPreviewing, stop, previous, next, toggleRepeat, repeatMode,
  toggleShuffleMode, shuffleMode,
  playPauseBind, scheduleRemaining, transportAnchorRef, playSlotRef, lyricsAction, t,
}: Props) {
  const autodjPhase = useAutodjTransitionUi(s => s.phase);
  const showAutodjTransition =
    isPlaying && !isPreviewing && scheduleRemaining == null && autodjPhase === 'mixing';
  // Hiding Stop leaves no dead end: while previewing, the primary button already
  // renders as a stop control and ends the preview.
  const showStop = usePlayerBarLayoutStore(
    s => s.items.find(i => i.id === 'stop')?.visible !== false,
  );
  const showShuffle = usePlayerBarLayoutStore(
    s => s.items.find(i => i.id === 'shuffle')?.visible !== false,
  );

  const {
    open: modeOpen,
    btnRef: modeButtonRef,
    popRef: modePopoverRef,
    popStyle: modePosition,
    toggleOpen: toggleMode,
  } = usePlayerBarAnchoredPopover(230);
  const modeIsOpen = modeOpen && !isRadio;
  useEffect(() => {
    if (modeIsOpen) modePopoverRef.current?.querySelector('button')?.focus();
  }, [modeIsOpen, modePopoverRef]);
  const repeatLabel = t(repeatMode === 'off' ? 'player.repeatOff' : repeatMode === 'all' ? 'player.repeatAll' : 'player.repeatOne');
  const shuffleLabel = t(shuffleMode ? 'player.shuffleOn' : 'player.shuffleOff');

  return (
    <div className="player-buttons" ref={transportAnchorRef}>
      {showStop && (
        <button
          className="player-btn player-btn-sm player-stop-btn"
          onClick={() => {
            if (isPreviewing) {
              usePreviewStore.setState({ previewingId: null, previewingTrack: null, elapsed: 0 });
              audioPreviewStopSilent().catch(() => {});
            } else {
              stop();
            }
          }}
          aria-label={isPreviewing ? t('playlists.previewStop') : t('player.stop')}
          data-tooltip={isPreviewing ? t('playlists.previewStop') : t('player.stop')}
        >
          <Square size={14} fill="currentColor" />
        </button>
      )}
      <button
        type="button"
        ref={modeButtonRef}
        className={`player-btn player-btn-sm player-mode-btn${modeOpen || (showShuffle && shuffleMode) || repeatMode !== 'off' ? ' active' : ''}`}
        aria-label={t('player.playbackMode')}
        aria-expanded={modeIsOpen}
        data-tooltip={[repeatLabel, showShuffle ? shuffleLabel : undefined].filter(Boolean).join(' · ')}
        onClick={toggleMode}
        disabled={isRadio}
      >
        {showShuffle && shuffleMode ? <Shuffle size={16} /> : repeatMode === 'one' ? <Repeat1 size={16} />
          : repeatMode === 'all' ? <Repeat size={16} /> : <ListOrdered size={16} />}
      </button>
      {modeIsOpen && createPortal(
        <div className="player-overflow-menu player-mode-popover" ref={modePopoverRef} style={modePosition}>
          {showShuffle && (
            <button type="button"
              className={`player-overflow-menu-btn${shuffleMode ? ' active' : ''}`}
              aria-label={t('player.shuffle')}
              aria-pressed={shuffleMode}
              onClick={toggleShuffleMode}
            >
              <Shuffle size={14} aria-hidden="true" />
              {t('player.shuffle')}: {shuffleLabel}
            </button>
          )}
          <button type="button"
            className={`player-overflow-menu-btn${repeatMode !== 'off' ? ' active' : ''}`}
            aria-label={t('player.repeat')}
            aria-pressed={repeatMode !== 'off'}
            onClick={toggleRepeat}
          >
            {repeatMode === 'one' ? <Repeat1 size={14} aria-hidden="true" /> : <Repeat size={14} aria-hidden="true" />}
            {t('player.repeat')}: {repeatLabel}
          </button>
        </div>,
        document.body,
      )}
      <button
        className="player-btn player-prev-btn"
        onClick={e => (e.altKey ? skipToPreviousAlbum() : previous())}
        aria-label={t('player.prev')}
        data-tooltip={albumSkipTooltip(t, 'prev')}
        disabled={isRadio}
        style={isRadio ? { opacity: 0.3, pointerEvents: 'none' } : undefined}
      >
        <SkipBack size={19} />
      </button>
      <span className="playback-transport-play-wrap" ref={playSlotRef}>
        <PlaybackScheduleBadge layoutAnchorRef={playSlotRef} />
        {isPreviewing && (
          <svg className="player-btn-preview-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="47" pathLength="100" className="player-btn-preview-ring-track" />
            <circle cx="50" cy="50" r="47" pathLength="100" className="player-btn-preview-ring-progress" />
          </svg>
        )}
        <button
          className={[
            'player-btn player-btn-primary',
            isPreviewing ? 'is-previewing' : '',
            showAutodjTransition ? 'is-autodj-transition' : '',
          ].filter(Boolean).join(' ')}
          type="button"
          {...playPauseBind}
          onClick={isPreviewing
            ? (() => {
                // Visual is "stop preview"; semantics match the tracklist preview
                // button — preview ends, main playback auto-resumes if it was
                // playing before. Use regular audio_preview_stop (not _silent).
                usePreviewStore.setState({ previewingId: null, previewingTrack: null, elapsed: 0 });
                audioPreviewStop().catch(() => {});
              })
            : playPauseBind.onClick}
          aria-label={isPreviewing
            ? t('playlists.previewStop')
            : showAutodjTransition
              ? t('player.autoDjMixing')
              : isPlaying ? t('player.pause') : t('player.play')}
          data-tooltip={isPreviewing
            ? t('playlists.previewStop')
            : showAutodjTransition
              ? t('player.autoDjMixing')
              : isPlaying ? t('player.pause') : t('player.play')}
        >
          {scheduleRemaining != null ? (
            <span className={`player-btn-schedule-stack player-btn-schedule-stack--${scheduleRemaining.mode}`}>
              {scheduleRemaining.mode === 'pause'
                ? <Moon size={10} strokeWidth={2.5} />
                : <Sunrise size={10} strokeWidth={2.5} />}
              <span className="player-btn-schedule-time">{scheduleRemaining.remaining}</span>
            </span>
          ) : isPreviewing ? (
            <Square size={16} fill="currentColor" strokeWidth={0} />
          ) : showAutodjTransition ? (
            <Blend size={22} className="player-btn-autodj-icon" strokeWidth={2.25} />
          ) : isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
      </span>
      <button
        className="player-btn player-next-btn"
        onClick={e => (e.altKey ? skipToNextAlbum() : next())}
        aria-label={t('player.next')}
        data-tooltip={albumSkipTooltip(t, 'next')}
        disabled={isRadio}
        style={isRadio ? { opacity: 0.3, pointerEvents: 'none' } : undefined}
      >
        <SkipForward size={19} />
      </button>
      <button
        type="button"
        className={`player-btn player-btn-sm player-lyrics-btn${lyricsAction.active ? ' active' : ''}`}
        aria-label={t('player.lyrics')}
        aria-pressed={lyricsAction.active}
        data-tooltip={t('player.lyrics')}
        onClick={lyricsAction.onClick}
        disabled={lyricsAction.disabled}
      >
        {lyricsAction.glyph ?? <MessageSquareText size={15} aria-hidden="true" />}
      </button>
    </div>
  );
}
