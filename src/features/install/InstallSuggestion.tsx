import { useTranslation } from 'react-i18next';
import { Smartphone } from 'lucide-react';
import { updateSettings, useSettings } from '@/data';
import { Button, Card, useToast } from '@/ui';
import { INSTALL_SNOOZE_DAYS, promptInstall, shouldSuggestInstall, useInstallMethod } from './installPrompt';

/**
 * A dismissible suggestion on Today. It never blocks the screen, and after
 * "Not now" it stays away for INSTALL_SNOOZE_DAYS days.
 */
export function InstallSuggestion() {
  const { t } = useTranslation();
  const toast = useToast();
  const method = useInstallMethod();
  const { settings, isLoading } = useSettings();

  if (isLoading || !shouldSuggestInstall(method, settings.installPromptDismissedAt, new Date())) return null;

  const dismiss = async () => {
    await updateSettings({ installPromptDismissedAt: new Date().toISOString() });
    toast.show({ title: t('pwa.install.snoozed', { count: INSTALL_SNOOZE_DAYS }) });
  };

  return (
    <Card as="section" aria-labelledby="install-suggestion-heading" className="mb-6 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Smartphone aria-hidden="true" className="size-6 shrink-0 text-accent" />
        <h2 id="install-suggestion-heading" className="text-lg font-bold">
          {t('pwa.install.title')}
        </h2>
      </div>
      <p className="text-text-muted">{t('pwa.install.why')}</p>
      {method === 'ios' ? <p>{t('pwa.install.ios')}</p> : null}
      <div className="flex flex-wrap gap-3">
        {method === 'prompt' ? (
          <Button onClick={() => void promptInstall()}>{t('pwa.install.action')}</Button>
        ) : null}
        <Button variant="tertiary" onClick={() => void dismiss()}>
          {t('pwa.install.notNow')}
        </Button>
      </div>
    </Card>
  );
}
