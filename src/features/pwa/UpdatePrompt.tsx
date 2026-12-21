import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useToast } from '@/ui';

let reloading = false;
function reloadOnce() {
  if (reloading) return;
  reloading = true;
  window.location.reload();
}

/**
 * Registers the service worker and, when a new version has been downloaded,
 * offers it in a non-blocking toast. Nothing reloads unless the user chooses
 * "Update now"; otherwise the new version starts on the next launch
 * (offline-pwa spec: user-controlled updates).
 */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const toast = useToast();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!needRefresh) return;
    toast.show({
      title: t('pwa.updateAvailable'),
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: t('pwa.updateNow'),
        altText: t('pwa.updateNow'),
        onAction: () => {
          // vite-plugin-pwa reloads only when the session started with a worker already
          // installed; also reload when the new worker takes control in a first session.
          navigator.serviceWorker?.addEventListener('controllerchange', reloadOnce, { once: true });
          void updateServiceWorker(true);
        },
      },
    });
  }, [needRefresh, t, toast, updateServiceWorker]);

  return null;
}
