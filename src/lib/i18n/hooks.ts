import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '@/lib/preferences';
import { initialLanguage } from './detect';
import { setLanguage, toLanguage } from './i18n';

/** The active interface language; re-renders when it changes. Pass it to src/lib/format.ts. */
export function useLanguage(): Language {
  const { i18n } = useTranslation();
  return toLanguage(i18n.resolvedLanguage ?? i18n.language);
}

/**
 * Keeps the interface language in step with Settings.language: an explicit choice wins,
 * and null (not chosen yet) follows the device's preferred languages.
 */
export function useSyncLanguage(explicit: Language | null): void {
  useEffect(() => {
    setLanguage(initialLanguage(explicit)).catch((error: unknown) => {
      console.error('[i18n] Could not switch language.', error);
    });
  }, [explicit]);
}
