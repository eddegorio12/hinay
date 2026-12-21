import { useTranslation } from 'react-i18next';
import { Button } from '@/ui';
import { promptInstall, useInstallMethod } from './installPrompt';

/** Settings section: installation guidance is always available here. */
export function InstallSection() {
  const { t } = useTranslation();
  const method = useInstallMethod();

  return (
    <section aria-labelledby="install-heading" className="flex flex-col gap-3" data-testid="install-section">
      <h2 id="install-heading" className="text-lg font-bold">
        {t('settings.install.label')}
      </h2>
      <p className="text-text-muted">{t('pwa.install.why')}</p>
      {method === 'prompt' ? (
        <>
          <p>{t('pwa.install.android')}</p>
          <Button className="self-start" onClick={() => void promptInstall()}>
            {t('pwa.install.action')}
          </Button>
        </>
      ) : null}
      {method === 'ios' ? <p>{t('pwa.install.ios')}</p> : null}
    </section>
  );
}
