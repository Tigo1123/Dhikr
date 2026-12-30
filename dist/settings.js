// Display settings. The logic is separate from the page so it can be tested.
export const SETTINGS_KEY = 'dhikr-settings';
export const THEMES = ['auto', 'dark', 'light'];
export const SIZES = [100, 125, 150, 175];
export const THEME_COLORS = { home: '#0b6e69', other: '#1d4e89' };

export function restoreSettings(text) {
  let saved;
  try { saved = JSON.parse(text); } catch {}
  return {
    theme: THEMES.includes(saved?.theme) ? saved.theme : 'auto',
    size: SIZES.includes(saved?.size) ? saved.size : 100,
  };
}

export const resolveTheme = (theme, prefersLight) =>
  theme === 'auto' ? (prefersLight ? 'light' : 'dark') : theme;
