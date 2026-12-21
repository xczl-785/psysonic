import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderWithProviders } from '@/test/helpers/renderWithProviders';
import { DragDropProvider } from '@/lib/dnd/DragDropContext';
import SidebarNavBody from '@/features/sidebar/components/SidebarNavBody';

const baseProps = () => ({
  isCollapsed: false,
  showLibraryPicker: true,
  libraryGroups: [{
    serverId: 'server-a',
    serverLabel: 'Home',
    folders: [
      { id: 'lib-a', name: 'Rock' },
      { id: 'lib-b', name: 'Jazz' },
    ],
    selectedLibraryIds: [] as string[],
  }],
  libraryDropdownOpen: false,
  setLibraryDropdownOpen: vi.fn(),
  dropdownRect: { top: 0, left: 0, width: 240 },
  libraryTriggerRef: createRef<HTMLButtonElement>(),
  onLibrarySelectionChange: vi.fn(),
  visibleLibraryConfigs: [],
  visibleSystemConfigs: [],
  playlistsExpanded: false,
  setPlaylistsExpanded: vi.fn(),
  playlists: [],
  playlistsLoading: false,
  multiServerPlaylistScope: false,
  playlistFolderServerId: 'server-a',
  newReleasesUnreadCount: 0,
  navDnd: null,
  navDndRowClass: () => '',
  handleNavRowPointerDown: vi.fn(),
  isPlaying: false,
  hasNowPlayingTrack: false,
  nowPlayingAtTop: false,
  hasOfflineContent: false,
  activeJobsCount: 0,
  activePinName: null,
  queuedPinCount: 0,
  cancelAllDownloads: vi.fn(),
  isSyncing: false,
  syncJobDone: 0,
  syncJobSkip: 0,
  syncJobFail: 0,
  syncJobTotal: 0,
});

function renderBody(over: Partial<ReturnType<typeof baseProps>> = {}) {
  renderWithProviders(
    <DragDropProvider>
      <SidebarNavBody {...baseProps()} {...over} />
    </DragDropProvider>,
  );
}

describe('SidebarNavBody library picker gate', () => {
  it('renders the picker when showLibraryPicker is true', () => {
    renderBody({ showLibraryPicker: true });

    expect(screen.getByRole('button', { name: 'Library scope' })).toBeInTheDocument();
  });

  it('shows the section label instead of the picker when showLibraryPicker is false', () => {
    renderBody({ showLibraryPicker: false });

    expect(screen.queryByRole('button', { name: 'Library scope' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Library', level: 2 })).toBeInTheDocument();
  });

  it('keeps the Library title on the first row while Now Playing remains the first navigation link', () => {
    renderBody({ showLibraryPicker: false, nowPlayingAtTop: true });

    const heading = screen.getByRole('heading', { name: 'Library' });
    const link = screen.getByRole('link', { name: 'Now Playing' });
    expect(heading.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('hides the picker and title when the sidebar is collapsed', () => {
    renderBody({ isCollapsed: true, showLibraryPicker: false });

    expect(screen.queryByRole('button', { name: 'Library scope' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Library' })).not.toBeInTheDocument();
  });
});
