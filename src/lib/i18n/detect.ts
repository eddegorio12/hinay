import { LANGUAGES, type Language } from '@/lib/preferences';

/** Device language subtags that map to a supported interface language other than by name. */
const LANGUAGE_ALIASES: Readonly<Record<string, Language>> = {
  // Tagalog is the base of Filipino; devices and browsers report either code.
  tl: 'fil',
};

/** Maps a BCP 47 tag such as "fil-PH", "tl" or "en-US" to a supported language, if any. */
export function matchLanguage(tag: string): Language | null {
  const primary = tag.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  const alias = LANGUAGE_ALIASES[primary];
  if (alias) return alias;
  return (LANGUAGES as readonly string[]).includes(primary) ? (primary as Language) : null;
}

/**
 * Chooses the interface language.
 *
 * An explicit choice stored in Settings always wins. Otherwise the first entry of the
 * device's preferred languages that Forma supports decides: Filipino when "fil" or "tl"
 * (with any region) comes before any "en*", English when English comes first. If no
 * supported language is listed, English is used.
 */
export function resolveLanguage(explicit: Language | null, deviceLanguages: readonly string[]): Language {
  if (explicit !== null) return explicit;
  for (const tag of deviceLanguages) {
    const match = matchLanguage(tag);
    if (match) return match;
  }
  return 'en';
}

/** The browser's preferred languages, most preferred first. Empty outside a browser. */
export function deviceLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  if (navigator.languages && navigator.languages.length > 0) return navigator.languages;
  return navigator.language ? [navigator.language] : [];
}

/** resolveLanguage() with the current device's preferred languages. */
export function initialLanguage(explicit: Language | null): Language {
  return resolveLanguage(explicit, deviceLanguages());
}
