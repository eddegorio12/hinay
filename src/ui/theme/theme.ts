/**
 * Theme and accent application. Takes plain values, so it does not depend on the
 * data layer: the caller reads the setting and passes it in.
 *
 * The same rules run before first paint in the inline script in index.html.
 * Keep the two in step (theme.test.ts runs the inline script against this module).
 */
import {
  ACCENTS,
  THEME_MIRROR_KEY,
  THEME_PREFERENCES,
  type Accent,
  type ResolvedTheme,
  type ThemePreference,
} from '@/lib/preferences';

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export interface ThemeMirror {
  theme: ThemePreference;
  accent: Accent;
}

/** The device's preferred scheme. Light when it cannot be determined (the browser default). */
export function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia(DARK_SCHEME_QUERY).matches ? 'dark' : 'light';
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? systemTheme() : preference;
}

/** Sets data-theme and data-accent on <html> and returns the theme actually applied. */
export function applyTheme(
  preference: ThemePreference,
  accent: Accent,
  root: HTMLElement = document.documentElement,
): ResolvedTheme {
  const resolved = resolveTheme(preference);
  setThemeAttributes(resolved, accent, root);
  return resolved;
}

export function setThemeAttributes(
  theme: ResolvedTheme,
  accent: Accent,
  root: HTMLElement = document.documentElement,
): void {
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-accent', accent);
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function isAccent(value: unknown): value is Accent {
  return typeof value === 'string' && (ACCENTS as readonly string[]).includes(value);
}

/** Writes the localStorage mirror read by the pre-paint script. Never throws. */
export function writeThemeMirror(preference: ThemePreference, accent: Accent): void {
  try {
    const value: ThemeMirror = { theme: preference, accent };
    localStorage.setItem(THEME_MIRROR_KEY, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode, quota). The theme still applies for this session.
  }
}

/** Reads the mirror, ignoring anything missing or malformed. */
export function readThemeMirror(): Partial<ThemeMirror> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(THEME_MIRROR_KEY) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return {};
    const { theme, accent } = parsed as Record<string, unknown>;
    return {
      ...(isThemePreference(theme) ? { theme } : {}),
      ...(isAccent(accent) ? { accent } : {}),
    };
  } catch {
    return {};
  }
}

/** Removes the mirror (used by delete-all-data). Never throws. */
export function clearThemeMirror(): void {
  try {
    localStorage.removeItem(THEME_MIRROR_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
