/**
 * Design tokens: the TypeScript mirror of the CSS custom properties in src/index.css.
 *
 * The CSS is what the browser uses (it must apply before any JavaScript runs).
 * This module exists so tests can check every color pair for WCAG contrast and
 * check that src/index.css and docs/design-system.md use exactly these names and
 * values (see tokens.test.ts). Change both files together.
 */
import type { Accent, ResolvedTheme } from '@/lib/preferences';

/** Hex colors (#RRGGBB) for every theme-dependent, accent-independent token. */
export interface ThemeColors {
  /** Page background. */
  bg: string;
  /** Cards. */
  surface: string;
  /** Raised or filled areas on top of cards: dialogs, sheets, secondary buttons, switch tracks. */
  'surface-2': string;
  /** Primary text. */
  text: string;
  /** Secondary text (descriptions, hints). Still meets 4.5:1. */
  'text-muted': string;
  /** Decorative separators only. Not used for anything that conveys meaning. */
  border: string;
  /** Borders of form controls and other meaningful outlines (>= 3:1). */
  'border-strong': string;
  /** Destructive actions and error text. */
  danger: string;
  /** Text on a danger fill. */
  'on-danger': string;
  /** Category: secondary content. */
  'category-secondary': string;
  /** Category: nutrition. */
  'category-nutrition': string;
  /** Category: recovery. */
  'category-recovery': string;
}

export interface AccentColors {
  /** Accent fill and accent foreground (focus ring, current item, progress). */
  accent: string;
  /** Text on an accent fill. */
  'on-accent': string;
}

/** Brand reference colors named in the design-system spec. */
export const BRAND = {
  midnight: '#0B0D10',
  graphite: '#171A20',
  softWhite: '#F5F7FA',
  electricLime: '#C4F56A',
  mint: '#70D6B1',
  apricot: '#FFB86B',
  lavender: '#A79BFF',
} as const;

export const THEME_COLORS: Readonly<Record<ResolvedTheme, ThemeColors>> = {
  dark: {
    bg: BRAND.midnight,
    surface: BRAND.graphite,
    'surface-2': '#20242C',
    text: BRAND.softWhite,
    'text-muted': '#A3ACB9',
    border: '#2A2F38',
    'border-strong': '#7A8391',
    danger: '#FF8A80',
    'on-danger': BRAND.midnight,
    'category-secondary': BRAND.mint,
    'category-nutrition': BRAND.apricot,
    'category-recovery': BRAND.lavender,
  },
  light: {
    bg: BRAND.softWhite,
    surface: '#FFFFFF',
    'surface-2': '#ECEFF3',
    text: BRAND.midnight,
    'text-muted': '#4A5260',
    border: '#DDE1E7',
    'border-strong': '#6E7787',
    danger: '#B3261E',
    'on-danger': '#FFFFFF',
    'category-secondary': '#0B6E53',
    'category-nutrition': '#9A4A00',
    'category-recovery': '#5646CC',
  },
};

/**
 * Accent values per theme. On dark surfaces the accent is bright and its label is
 * Midnight. On light surfaces the accent is darkened so it reads as text on white,
 * which means the label on an accent fill is white there.
 */
export const ACCENT_COLORS: Readonly<Record<Accent, Readonly<Record<ResolvedTheme, AccentColors>>>> = {
  lime: {
    dark: { accent: BRAND.electricLime, 'on-accent': BRAND.midnight },
    light: { accent: '#4A7500', 'on-accent': '#FFFFFF' },
  },
  mint: {
    dark: { accent: BRAND.mint, 'on-accent': BRAND.midnight },
    light: { accent: '#0B6E53', 'on-accent': '#FFFFFF' },
  },
  apricot: {
    dark: { accent: BRAND.apricot, 'on-accent': BRAND.midnight },
    light: { accent: '#9A4A00', 'on-accent': '#FFFFFF' },
  },
  lavender: {
    dark: { accent: BRAND.lavender, 'on-accent': BRAND.midnight },
    light: { accent: '#5646CC', 'on-accent': '#FFFFFF' },
  },
};

/** Every color token name, as used in CSS (`--color-<name>`) and Tailwind (`bg-<name>`, `text-<name>`). */
export const COLOR_TOKEN_NAMES = [
  ...(Object.keys(THEME_COLORS.dark) as (keyof ThemeColors)[]),
  'accent',
  'on-accent',
] as const;

/** The resolved color set for one theme and accent. */
export function resolveColors(theme: ResolvedTheme, accent: Accent): ThemeColors & AccentColors {
  return { ...THEME_COLORS[theme], ...ACCENT_COLORS[accent][theme] };
}

/** Non-color tokens. Values are exactly as written in src/index.css. */
export const SCALE_TOKENS = {
  '--font-sans':
    "'Plus Jakarta Sans Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  '--text-xs': '0.75rem',
  '--text-sm': '0.875rem',
  '--text-base': '1rem',
  '--text-lg': '1.125rem',
  '--text-xl': '1.25rem',
  '--text-2xl': '1.5rem',
  '--text-3xl': '1.875rem',
  '--text-4xl': '2.25rem',
  '--font-weight-normal': '400',
  '--font-weight-medium': '500',
  '--font-weight-semibold': '600',
  '--font-weight-bold': '700',
  '--font-weight-extrabold': '800',
  '--spacing': '0.25rem',
  '--radius-sm': '0.5rem',
  '--radius-md': '0.75rem',
  '--radius-lg': '1rem',
  '--radius-xl': '1.5rem',
  '--radius-full': '9999px',
  '--size-target': 'max(2.75rem, 44px)',
  '--duration-fast': '120ms',
  '--duration-base': '200ms',
  '--duration-slow': '320ms',
  '--ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
  '--ease-emphasized': 'cubic-bezier(0.05, 0.7, 0.1, 1)',
} as const;

/** Motion durations in milliseconds, for Motion (JS) transitions. Keep equal to the CSS tokens. */
export const DURATION_MS = { fast: 120, base: 200, slow: 320 } as const;

/** The longest fade allowed when the user asks for reduced motion (spec: 150 ms or less). */
export const REDUCED_MOTION_FADE_MS = DURATION_MS.fast;
