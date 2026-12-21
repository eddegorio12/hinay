import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RouterProvider } from 'react-router';
import { useSettings, useStorageStatus } from '@/data';
import { UpdatePrompt } from '@/features/pwa/UpdatePrompt';
import { useSyncLanguage } from '@/lib/i18n';
import type { Settings } from '@/lib/preferences';
import { MotionProvider, ToastProvider, useApplyTheme } from '@/ui';
import { createAppRouter } from './routes';
// Rarely needed, so kept out of the first download.
const NeedsUpdateScreen = lazy(async () => ({
  default: (await import('./StorageScreens')).NeedsUpdateScreen,
}));
const MigrationFailedScreen = lazy(async () => ({
  default: (await import('./StorageScreens')).MigrationFailedScreen,
}));

/** Applies global preferences and decides what the app can show given the storage state. */
export function Root({ initialSettings }: { initialSettings: Settings }) {
  const { t } = useTranslation();
  const live = useSettings();
  // Until the live query answers, use the settings loaded before the first render;
  // the defaults would briefly apply the wrong theme (a visible flash).
  const settings = live.isLoading ? initialSettings : live.settings;
  useApplyTheme(settings.theme, settings.accent);
  useSyncLanguage(settings.language);
  const status = useStorageStatus();
  const [router] = useState(createAppRouter);

  return (
    <MotionProvider>
      <ToastProvider
        announceLabel={t('a11y.notification')}
        regionLabel={t('a11y.notificationsRegion')}
        closeLabel={t('actions.close')}
      >
        <UpdatePrompt />
        <Suspense fallback={null}>
          {status === 'needs-update' ? (
            <NeedsUpdateScreen />
          ) : status === 'migration-failed' ? (
            <MigrationFailedScreen />
          ) : (
            <RouterProvider router={router} />
          )}
        </Suspense>
      </ToastProvider>
    </MotionProvider>
  );
}
