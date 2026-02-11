/**
 * Theme Creation System
 * Provides pre-built themes and custom theme creation
 */

import { ThemeConfig, DEFAULT_THEME } from '@grosh/types';

export type ThemeName = 'cyberpunk' | 'dark' | 'light' | 'hacker' | 'neon';

const THEMES: Record<ThemeName, ThemeConfig> = {
  cyberpunk: {
    colors: {
      primary: '#00ff00',
      secondary: '#00ccff',
      accent: '#ff00ff',
      background: '#000000',
      foreground: '#00ff00',
      error: '#ff0000',
      warning: '#ffaa00',
      success: '#00ff00',
    },
  },
  dark: {
    colors: {
      primary: '#4a9eff',
      secondary: '#00d9ff',
      accent: '#ff006e',
      background: '#0a0e27',
      foreground: '#e4e4e7',
      error: '#ff4757',
      warning: '#ffa502',
      success: '#2ed573',
    },
  },
  light: {
    colors: {
      primary: '#0066cc',
      secondary: '#0099ff',
      accent: '#ff0066',
      background: '#ffffff',
      foreground: '#333333',
      error: '#ff0000',
      warning: '#ffaa00',
      success: '#00aa00',
    },
  },
  hacker: {
    colors: {
      primary: '#00ff00',
      secondary: '#00ff00',
      accent: '#ffff00',
      background: '#000000',
      foreground: '#00ff00',
      error: '#ff0000',
      warning: '#ffff00',
      success: '#00ff00',
    },
  },
  neon: {
    colors: {
      primary: '#ff006e',
      secondary: '#00f5ff',
      accent: '#ffbe0b',
      background: '#000000',
      foreground: '#ff006e',
      error: '#ff0055',
      warning: '#ffbe0b',
      success: '#00f5ff',
    },
  },
};

/**
 * Get a built-in theme by name
 */
export function createTheme(name: ThemeName): ThemeConfig {
  return THEMES[name] || THEMES.cyberpunk;
}

/**
 * Create a custom theme by extending a base theme
 */
export function extendTheme(
  base: ThemeName,
  overrides: Partial<ThemeConfig>
): ThemeConfig {
  const baseTheme = THEMES[base];
  return {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      ...(overrides.colors || {}),
    },
  };
}

/**
 * List available theme names
 */
export function listThemes(): ThemeName[] {
  return Object.keys(THEMES) as ThemeName[];
}
