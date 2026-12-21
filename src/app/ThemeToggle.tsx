import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_THEME_DARK, DEFAULT_THEME_LIGHT } from '@/config/startupSplashPalettes';
import { useInstalledThemesStore } from '@/store/installedThemesStore';
import { useThemeStore } from '@/store/themeStore';
import { useThemeScheduler } from './hooks/useThemeScheduler';

/** An explicit manual choice takes over from automatic theme selection. */
export default function ThemeToggle() {
  const { t } = useTranslation();
  const effective = useThemeScheduler();
  const installedMode = useInstalledThemesStore(s => s.themes.find(theme => theme.id === effective)?.mode);
  const isLight = effective === DEFAULT_THEME_LIGHT || effective === 'latte' || installedMode === 'light';
  const label = isLight
    ? t('settings.quickThemeDark', 'Switch to dark theme')
    : t('settings.quickThemeLight', 'Switch to light theme');

  return (
    <button
      className="btn btn-ghost btn-ghost--flat app-theme-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => useThemeStore.setState({
        theme: isLight ? DEFAULT_THEME_DARK : DEFAULT_THEME_LIGHT,
        followDesktopTheme: false,
        enableThemeScheduler: false,
      })}
    >
      {isLight ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
    </button>
  );
}
