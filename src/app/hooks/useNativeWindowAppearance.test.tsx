import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useNativeWindowAppearance } from './useNativeWindowAppearance';

const native = vi.hoisted(() => ({
  window: { label: 'main', setTheme: vi.fn(async () => {}) },
  isTauri: vi.fn(() => true),
  refresh: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/core', () => ({ isTauri: native.isTauri }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => native.window }));
vi.mock('@/lib/hooks/useSystemPrefersDark', () => ({ refreshSystemPrefersDark: native.refresh }));
vi.mock('@/lib/util/platform', () => ({ IS_MACOS: true }));

describe('macOS appearance', () => {
  beforeEach(() => {
    native.window.label = 'main';
    native.window.setTheme.mockClear();
    native.refresh.mockClear();
    native.isTauri.mockReturnValue(true);
  });

  it('follows the effective NetEase palette, and releases the override when following the OS or choosing another palette', () => {
    const { rerender } = renderHook(({ theme, system }) => useNativeWindowAppearance(theme, system), {
      initialProps: { theme: 'netease-dark', system: false },
    });
    rerender({ theme: 'netease-light', system: false });
    rerender({ theme: 'netease-light', system: true });
    rerender({ theme: 'netease-light', system: false });
    rerender({ theme: 'mocha', system: false });
    expect(native.window.setTheme.mock.calls).toEqual([['dark'], ['light'], [null], ['light'], [null]]);
  });

  it('re-reads the restored system appearance without depending on a native change event', async () => {
    const { rerender } = renderHook(({ system }) => useNativeWindowAppearance('netease-light', system), {
      initialProps: { system: false },
    });
    rerender({ system: true });
    await waitFor(() => expect(native.refresh).toHaveBeenCalledTimes(1));
    expect(native.window.setTheme).toHaveBeenLastCalledWith(null);
  });

  it('does not write from the mini window or browser', () => {
    native.window.label = 'mini';
    renderHook(() => useNativeWindowAppearance('netease-light', false));
    native.window.label = 'main';
    native.isTauri.mockReturnValue(false);
    renderHook(() => useNativeWindowAppearance('netease-light', false));
    expect(native.window.setTheme).not.toHaveBeenCalled();
  });
});
