import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LANGUAGES, type Language } from '@/lib/preferences';
import {
  BASE_LANGUAGE,
  DEFAULT_NAMESPACE,
  bundledResources,
  loadLanguageResources,
  loadNamespace,
  namespaces,
} from './resources';

/**
 * The app's single i18next instance. initReactI18next registers it with react-i18next,
 * so useTranslation() works without a provider (I18nProvider is available for tests
 * or explicit wiring).
 */
export const i18n: I18n = i18next.createInstance();
i18n.use(initReactI18next);

/** Sets <html lang> so screen readers use the right pronunciation. */
export function syncDocumentLanguage(language: string): void {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

function ensureInitialized(): void {
  if (i18n.isInitialized) return;
  void i18n.init({
    resources: bundledResources(),
    // Other languages are added at runtime by setLanguage().
    partialBundledLanguages: true,
    lng: BASE_LANGUAGE,
    fallbackLng: BASE_LANGUAGE,
    ns: [...namespaces],
    defaultNS: DEFAULT_NAMESPACE,
    // Resources are in memory, so init completes synchronously.
    initAsync: false,
    // React already escapes rendered text.
    interpolation: { escapeValue: false },
    // Bundled English is always ready; no Suspense boundary is needed.
    react: { useSuspense: false },
    // A key missing in every language (including English) is a bug: report it while developing.
    // Keys missing only in a translation are caught by `pnpm check:i18n` and fall back to English.
    saveMissing: import.meta.env.DEV,
    missingKeyHandler: (_languages, namespace, key) => {
      console.warn(`[i18n] Missing translation key "${namespace}:${key}"`);
    },
  });
  i18n.on('languageChanged', syncDocumentLanguage);
  syncDocumentLanguage(i18n.language);
}

let latestRequest = 0;

/**
 * Switches the interface language without a reload. Loads the language's files first
 * (code-split, cached after the first load), then re-renders every useTranslation()
 * consumer and updates <html lang>. If calls overlap, the last one wins.
 * Rejects if the language files cannot be loaded; the current language is kept.
 */
export async function setLanguage(language: Language): Promise<void> {
  ensureInitialized();
  const request = ++latestRequest;
  if (language !== BASE_LANGUAGE && !i18n.hasResourceBundle(language, DEFAULT_NAMESPACE)) {
    const resources = await loadLanguageResources(language);
    for (const [namespace, messages] of Object.entries(resources)) {
      i18n.addResourceBundle(language, namespace, messages, true, true);
    }
  }
  if (request !== latestRequest) return;
  await i18n.changeLanguage(language);
  syncDocumentLanguage(language);
}

/**
 * Initializes i18n and activates `language` (usually initialLanguage(settings.language)).
 * Never rejects: if the language files fail to load, English stays active and the error
 * is logged, so the app can always start.
 */
export async function initI18n(language: Language): Promise<I18n> {
  ensureInitialized();
  try {
    await setLanguage(language);
  } catch (error) {
    console.error(`[i18n] Could not load language "${language}"; using English.`, error);
  }
  return i18n;
}

/**
 * Makes feature namespaces (for example `plan`) available in English (the fallback)
 * and the current language. Screens that need them await this in their route loader,
 * so their text is ready before they render. Cached after the first load.
 */
export async function loadNamespaces(names: readonly string[]): Promise<void> {
  ensureInitialized();
  const languages = [...new Set([BASE_LANGUAGE, i18n.language])];
  await Promise.all(
    languages.flatMap((language) =>
      names.map(async (namespace) => {
        if (i18n.hasResourceBundle(language, namespace)) return;
        const messages = await loadNamespace(language, namespace);
        if (messages) i18n.addResourceBundle(language, namespace, messages, true, true);
      }),
    ),
  );
}

/** Narrows an i18next language code to a supported Language (English if unknown). */
export function toLanguage(code: string | undefined): Language {
  return (LANGUAGES as readonly string[]).includes(code ?? '') ? (code as Language) : 'en';
}
