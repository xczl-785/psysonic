import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useThemeStore } from '@/store/themeStore';
import ThemeToggle from './ThemeToggle';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

const initial = useThemeStore.getInitialState();

afterEach(() => {
  cleanup();
  useThemeStore.setState(initial, true);
  localStorage.removeItem('psysonic_theme');
});

describe('ThemeToggle', () => {
  it('switches the live appearance in both directions and persists the choice', () => {
    useThemeStore.setState({ theme: 'netease-dark', enableThemeScheduler: false });
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(useThemeStore.getState().theme).toBe('netease-light');
    expect(JSON.parse(localStorage.getItem('psysonic_theme') ?? '{}').state.theme).toBe('netease-light');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(useThemeStore.getState().theme).toBe('netease-dark');
  });

  it('allows an explicit choice without erasing the day/night theme slots', () => {
    useThemeStore.setState({
      theme: 'latte',
      themeDay: 'vision-dark',
      themeNight: 'mocha',
      enableThemeScheduler: true,
      followDesktopTheme: true,
    });
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(useThemeStore.getState()).toMatchObject({
      theme: 'netease-light',
      enableThemeScheduler: false,
      followDesktopTheme: false,
      themeDay: 'vision-dark',
      themeNight: 'mocha',
    });
  });
});
