import { KEYS, read, write } from './storage';

/** 'system' | 'light' | 'dark' — design.md §13: prefers-color-scheme + manual switch. */
export const getTheme = () => read(KEYS.theme, 'system');
export function applyTheme(theme = getTheme()) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}
export function setTheme(theme) {
  write(KEYS.theme, theme === 'system' ? null : theme);
  applyTheme(theme);
}
