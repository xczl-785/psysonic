import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import QueueDrawer from './QueueDrawer';

function Fixture() {
  const [open, setOpen] = useState(false);
  return <>
    <button onClick={() => setOpen(true)}>Open queue</button>
    <QueueDrawer open={open} onClose={() => setOpen(false)} label="Queue">
      <button>Remove song</button>
    </QueueDrawer>
  </>;
}

describe('QueueDrawer', () => {
  it('keeps the closed queue inert and restores focus after Escape', () => {
    const { container } = render(<Fixture />);
    expect(container.querySelector('[inert]')).toBeTruthy();
    const trigger = screen.getByRole('button', { name: 'Open queue' });
    trigger.focus();
    fireEvent.click(trigger);
    const drawer = screen.getByRole('dialog', { name: 'Queue' });
    expect(drawer.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(container.querySelector('[inert]')).toBeTruthy();
    expect(document.activeElement).toBe(trigger);
  });

  it('moves focus without scrolling to an offscreen transition element', () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'focus');
    try {
      render(<Fixture />);
      fireEvent.click(screen.getByRole('button', { name: 'Open queue' }));
      expect(spy).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      spy.mockRestore();
    }
  });

  it('dismisses through the scrim without changing queue children', () => {
    const { container } = render(<Fixture />);
    fireEvent.click(screen.getByRole('button', { name: 'Open queue' }));
    fireEvent.click(container.querySelector('.queue-drawer-scrim')!);
    expect(container.querySelector('[inert]')).toBeTruthy();
    expect(screen.getByText('Remove song')).toBeTruthy();
  });
});
