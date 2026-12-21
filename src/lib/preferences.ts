/**
 * Shared user-preference model.
 *
 * This is the contract between the design system (theme, accent), localization
 * (language, units, currency) and the data layer (which persists Settings).
 * Keep it free of React, Dexie and browser APIs.
 */

export const LANGUAGES = ['en', 'fil'] as const;
export type Language = (typeof LANGUAGES)[number];

export const THEME_PREFERENCES = ['system', 'dark', 'light'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
/** The theme actually applied once "system" is resolved. */
export type ResolvedTheme = Exclude<ThemePreference, 'system'>;

export const ACCENTS = ['lime', 'mint', 'apricot', 'lavender'] as const;
export type Accent = (typeof ACCENTS)[number];

export const UNIT_SYSTEMS = ['metric', 'imperial'] as const;
export type UnitSystem = (typeof UNIT_SYSTEMS)[number];

export interface Settings {
  /** null until the user has chosen; until then the language is detected from the device. */
  language: Language | null;
  theme: ThemePreference;
  accent: Accent;
  units: UnitSystem;
  /** ISO 4217 code. PHP for the Philippines launch. */
  currency: string;
  /** ISO 8601 timestamp of the last install-suggestion dismissal, or null. */
  installPromptDismissedAt: string | null;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  language: null,
  theme: 'system',
  accent: 'lime',
  units: 'metric',
  currency: 'PHP',
  installPromptDismissedAt: null,
});

/**
 * localStorage key mirroring theme and accent, so a tiny inline script can apply
 * them before first paint (design.md, decision 4). The database stays the source
 * of truth; delete-all-data must clear this key too.
 * Value: JSON of { theme: ThemePreference, accent: Accent }.
 */
export const THEME_MIRROR_KEY = 'forma.theme';
