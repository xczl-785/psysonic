import { useEffect } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DEFAULT_THEME_DARK, DEFAULT_THEME_LIGHT } from '@/config/startupSplashPalettes';
import { IS_MACOS } from '@/lib/util/platform';
import { refreshSystemPrefersDark } from '@/lib/hooks/useSystemPrefersDark';

export function useNativeWindowAppearance(effectiveTheme: string, followsSystem: boolean): void {
  // Tauri applies this to the whole macOS app. Leave the native preference
  // unforced in system mode so the scheduler still observes OS changes.
  const appearance = followsSystem ? null
    : effectiveTheme === DEFAULT_THEME_LIGHT ? 'light'
    : effectiveTheme === DEFAULT_THEME_DARK ? 'dark'
    : null;

  useEffect(() => {
    if (!IS_MACOS || !isTauri()) return;
    const window = getCurrentWindow();
    if (window.label !== 'main') return;
    let active = true;
    void window.setTheme(appearance).then(async () => {
      // Clearing an override need not emit Tauri's theme-changed event.
      // Re-read the native preference even if the watcher already started.
      if (appearance === null && active) {
        await refreshSystemPrefersDark(() => active);
      }
    }).catch(error => console.warn('Could not sync macOS window appearance', error));
    return () => { active = false; };
  }, [appearance]);
}
