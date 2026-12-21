/**
 * Discovers translation files under locales/<language>/<namespace>.json.
 *
 * English is the base language and the fallback for any missing string. Its `common`
 * namespace is bundled with the app so the first screen never waits for a download.
 * Every other file (other English namespaces, and every other language) is found by
 * the glob below and code-split into its own chunk: a language is loaded when it is
 * selected, and a feature namespace such as `plan` when a screen that needs it opens
 * (see loadNamespaces in i18n.ts). Adding or correcting a language is therefore a
 * change to locales/ only; no list in code has to be updated for the files to load.
 */

/** Nested translation messages, as stored in one namespace file. */
export interface Messages {
  [key: string]: string | Messages;
}

/** namespace -> messages for one language. */
export type LanguageResources = Record<string, Messages>;

export const BASE_LANGUAGE = 'en';
export const DEFAULT_NAMESPACE = 'common';

const bundledModules = import.meta.glob<Messages>('/locales/en/common.json', {
  eager: true,
  import: 'default',
});
const lazyModules = import.meta.glob<Messages>(['/locales/*/*.json', '!/locales/en/common.json'], {
  import: 'default',
});

const LOCALE_PATH = /\/locales\/([^/]+)\/([^/]+)\.json$/;

/** Splits "/locales/fil/common.json" into its language and namespace. */
export function parseLocalePath(path: string): { language: string; namespace: string } | null {
  const match = LOCALE_PATH.exec(path);
  if (!match?.[1] || !match[2]) return null;
  return { language: match[1], namespace: match[2] };
}

/** Every language folder found under locales/, base language first. */
export function listLocaleLanguages(paths: readonly string[]): string[] {
  const found = new Set<string>();
  for (const path of paths) {
    const parsed = parseLocalePath(path);
    if (parsed) found.add(parsed.language);
  }
  const others = [...found].filter((language) => language !== BASE_LANGUAGE).sort();
  return found.has(BASE_LANGUAGE) ? [BASE_LANGUAGE, ...others] : others;
}

/** Languages that have translation files, discovered at build time. */
export const discoveredLanguages: readonly string[] = listLocaleLanguages([
  ...Object.keys(bundledModules),
  ...Object.keys(lazyModules),
]);

function bundledLanguage(): LanguageResources {
  const resources: LanguageResources = {};
  for (const [path, messages] of Object.entries(bundledModules)) {
    const parsed = parseLocalePath(path);
    if (parsed) resources[parsed.namespace] = messages;
  }
  return resources;
}

const base = bundledLanguage();

/** Namespaces defined by the base language (bundled or lazy). */
export const namespaces: readonly string[] = [
  ...new Set([
    ...Object.keys(base),
    ...Object.keys(lazyModules)
      .map(parseLocalePath)
      .filter((parsed) => parsed?.language === BASE_LANGUAGE)
      .map((parsed) => parsed!.namespace),
  ]),
].sort();

/** Loads one namespace file of a language, or undefined if it does not exist. */
export async function loadNamespace(language: string, namespace: string): Promise<Messages | undefined> {
  if (language === BASE_LANGUAGE && namespace === DEFAULT_NAMESPACE) return base[namespace];
  const load = lazyModules[`/locales/${language}/${namespace}.json`];
  return load ? load() : undefined;
}

/** Resources available synchronously at startup: the base language only. */
export function bundledResources(): Record<string, LanguageResources> {
  return { [BASE_LANGUAGE]: base };
}

/**
 * Loads every namespace file of a language. Resolves to an empty object for a language
 * without files, so i18next falls back to English instead of failing.
 */
export async function loadLanguageResources(language: string): Promise<LanguageResources> {
  const entries = Object.entries(lazyModules).filter(
    ([path]) => parseLocalePath(path)?.language === language,
  );
  const loaded = await Promise.all(
    entries.map(async ([path, load]) => [parseLocalePath(path)?.namespace ?? '', await load()] as const),
  );
  return language === BASE_LANGUAGE ? { ...Object.fromEntries(loaded), ...base } : Object.fromEntries(loaded);
}
