import { createPortal } from 'react-dom';
import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Settings, HardDriveDownload } from 'lucide-react';
import { useSidebarStore } from '@/features/sidebar';
import { useAuthStore } from '@/store/authStore';
import { ALL_NAV_ITEMS } from '@/config/navItems';
import { useLuckyMixAvailable } from '@/features/randomMix';
import { getVisibleLibraryItems, getSystemItemsForReorder, isSidebarConfigAllowed } from '@/features/sidebar/utils/sidebarNavReorder';
import { useReactiveOfflineBrowseContext } from '@/features/sidebar/hooks/useReactiveOfflineBrowseContext';
import { offlineBrowseNavFlags } from '@/features/offline';
import { useShareSettingsStore } from '@/features/share';

const BOTTOM_NAV_ROUTES = new Set(['/tracks', '/albums', '/now-playing']);

export default function MobileMoreOverlay({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const sidebarItems = useSidebarStore(s => s.items);
  const localSourceActive = useAuthStore(s => s.getActiveServer()?.kind === 'local');
  const randomNavMode = useAuthStore(s => s.randomNavMode);
  const offlineCtx = useReactiveOfflineBrowseContext();
  const offlineNav = offlineBrowseNavFlags(offlineCtx.capabilities);
  const isServerOffline = offlineCtx.active;
  const hasOfflineContent = offlineCtx.capabilities.manualPins;
  const luckyMixBase = useLuckyMixAvailable();
  const luckyMixAvailable = luckyMixBase && randomNavMode === 'separate';
  const navidromeSharingEnabled = useShareSettingsStore(s => s.navidromeSharingEnabled);

  const visibility = { localSourceActive, navidromeSharingEnabled, isServerOffline, offlineNav };
  const items = [
    ...getVisibleLibraryItems(sidebarItems, randomNavMode, luckyMixAvailable, visibility),
    ...getSystemItemsForReorder(sidebarItems).filter(item => isSidebarConfigAllowed(item, visibility)),
  ].map(cfg => ALL_NAV_ITEMS[cfg.id]).filter(item => !BOTTOM_NAV_ROUTES.has(item.to));

  return createPortal(
    <>
      <div className="mobile-more-backdrop" onClick={onClose} />
      <div className="mobile-more-sheet">
        <div className="mobile-more-handle" />
        <div className="mobile-more-grid">
          {items.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `mobile-more-item${isActive ? ' active' : ''}`}
              onClick={onClose}
            >
              <span className="mobile-more-icon"><item.icon size={24} /></span>
              <span className="mobile-more-label">{t(item.labelKey, { defaultValue: item.defaultLabel })}</span>
            </NavLink>
          ))}
          {hasOfflineContent && (
            <NavLink
              to="/offline"
              className={({ isActive }) => `mobile-more-item${isActive ? ' active' : ''}`}
              onClick={onClose}
            >
              <span className="mobile-more-icon"><HardDriveDownload size={24} /></span>
              <span className="mobile-more-label">{t('sidebar.offlineLibrary')}</span>
            </NavLink>
          )}
          <NavLink
            to="/settings"
            className={({ isActive }) => `mobile-more-item${isActive ? ' active' : ''}`}
            onClick={onClose}
          >
            <span className="mobile-more-icon"><Settings size={24} /></span>
            <span className="mobile-more-label">{t('sidebar.settings')}</span>
          </NavLink>
        </div>
      </div>
    </>,
    document.body
  );
}
