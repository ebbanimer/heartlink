import { useEffect, useState } from 'react';
export type ThemePreference = 'system' | 'light' | 'dark';
const KEY = 'heartlink-theme',
  EVENT = 'heartlink:theme';
let fallback: ThemePreference = 'system';
let temporary: ThemePreference | null = null;
export function themePreference(): ThemePreference {
  if (temporary !== null) return temporary;
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return fallback;
  }
}
export function resolvedTheme(preference: ThemePreference): 'light' | 'dark' {
  return preference === 'system'
    ? typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
    : preference;
}
export function applyTheme(preference: ThemePreference) {
  const resolved = resolvedTheme(preference);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = preference;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolved === 'dark' ? '#141b18' : '#f7f7f2');
  }
  return resolved;
}
export function setThemePreference(value: ThemePreference) {
  fallback = value;
  try {
    localStorage.setItem(KEY, value);
    temporary = null;
  } catch {
    temporary = value;
  }
  applyTheme(value);
  if (typeof window !== 'undefined')
    window.dispatchEvent(new window.Event(EVENT));
}
export function useTheme() {
  const [theme, setTheme] = useState(() => ({
    preference: themePreference(),
    resolved: resolvedTheme(themePreference()),
  }));
  useEffect(() => {
    const sync = () => {
      const preference = themePreference();
      setTheme({ preference, resolved: applyTheme(preference) });
    };
    sync();
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', sync);
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      media?.removeEventListener?.('change', sync);
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return { ...theme, setPreference: setThemePreference };
}
