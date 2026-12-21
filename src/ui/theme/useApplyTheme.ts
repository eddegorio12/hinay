import { useEffect, useSyncExternalStore } from 'react';
import type { Accent, ResolvedTheme, ThemePreference } from '@/lib/preferences';
import { DARK_SCHEME_QUERY, setThemeAttributes, systemTheme, writeThemeMirror } from './theme';

function subscribeToScheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const query = window.matchMedia(DARK_SCHEME_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** The device's color scheme, updated live when it changes. */
export function useSystemTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeToScheme, systemTheme, () => 'light');
}

/**
 * Applies the theme and accent to <html>, follows the device scheme live while the
 * preference is "system", and keeps the localStorage mirror for the pre-paint script.
 * Returns the theme currently applied.
 */
export function useApplyTheme(preference: ThemePreference, accent: Accent): ResolvedTheme {
  const system = useSystemTheme();
  const resolved = preference === 'system' ? system : preference;

  useEffect(() => {
    setThemeAttributes(resolved, accent);
  }, [resolved, accent]);

  useEffect(() => {
    writeThemeMirror(preference, accent);
  }, [preference, accent]);

  return resolved;
}
