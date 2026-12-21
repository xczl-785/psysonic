import { act, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAuthStore, resetPlayerStore } from '@/test/helpers/storeReset';
import { renderWithProviders } from '@/test/helpers/renderWithProviders';
import { makeTrack } from '@/test/helpers/factories';
import { usePlayerStore } from '@/features/playback/store/playerStore';
import FullscreenPlayerVinyl from './FullscreenPlayerVinyl';

vi.mock('./FsLyricsApple', () => ({ FsLyricsApple: ({ showScaleBadge = true }: { showScaleBadge?: boolean }) => showScaleBadge ? <span>100%</span> : null }));
vi.mock('@/cover/usePlaybackCoverArt', () => ({
  usePlaybackCoverArt: () => ({ src: '/known-art.png', cacheKey: 'fixture' }),
}));

describe('FullscreenPlayerVinyl', () => {
  beforeEach(() => {
    resetPlayerStore();
    resetAuthStore();
  });

  it('reads Now Playing, pauses the record with the actual playback state and dismisses on Escape', () => {
    usePlayerStore.setState({ currentTrack: makeTrack({ title: 'Fixture song', duration: 80 }), isPlaying: false });
    const close = vi.fn();
    const ui = renderWithProviders(<FullscreenPlayerVinyl onClose={close} />);
    const dialog = ui.getByRole('dialog', { name: 'Fullscreen Player' });
    const dismiss = ui.getByRole('button', { name: 'Close Fullscreen' });
    expect(ui.getByRole('heading', { name: 'Fixture song' })).toBeVisible();
    expect(dialog).not.toHaveAttribute('data-vinyl-playing');
    expect(dismiss).toHaveFocus();
    expect(ui.queryByText('100%')).not.toBeInTheDocument();
    act(() => usePlayerStore.setState({ isPlaying: true }));
    expect(dialog).toHaveAttribute('data-vinyl-playing', 'true');
    act(() => usePlayerStore.setState({ isPlaying: false }));
    expect(dialog).not.toHaveAttribute('data-vinyl-playing');
    fireEvent.keyDown(dismiss, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
  });
});
