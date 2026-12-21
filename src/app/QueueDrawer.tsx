import { type ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Props = { open: boolean; onClose: () => void; label: string; children: ReactNode };

const focusables = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]';

export default function QueueDrawer({ open, onClose, label, children }: Props) {
  const { t } = useTranslation();
  const drawer = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus({ preventScroll: true });
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  return <div className="queue-drawer-layer" data-open={open} inert={!open}>
    <div className="queue-drawer-scrim" aria-hidden="true" onClick={onClose} />
    <div id="queue-drawer" className="queue-drawer" role="dialog" aria-modal="true" aria-label={label} ref={drawer}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        } else if (event.key === 'Tab') {
          const items = Array.from(drawer.current?.querySelectorAll<HTMLElement>(focusables) ?? [])
            .filter(item => item.getClientRects().length > 0);
          if (items.length < 2) { event.preventDefault(); return; }
          if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
            event.preventDefault();
            items[0].focus({ preventScroll: true });
          } else if (event.shiftKey && document.activeElement === items[0]) {
            event.preventDefault();
            items[items.length - 1]?.focus({ preventScroll: true });
          }
        }
      }}>
      <button type="button" className="queue-drawer-close queue-action-btn" ref={close}
        onClick={onClose} aria-label={t('common.close')}>
        <X size={18} />
      </button>
      {children}
    </div>
  </div>;
}
