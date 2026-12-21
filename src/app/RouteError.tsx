import { useTranslation } from 'react-i18next';
import { Button } from '@/ui';

/** Shown if a screen fails to load or render, for example a chunk missing after an update. */
export function RouteError() {
  const { t } = useTranslation();
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">{t('errors.title')}</h1>
      <p className="text-lg text-text-muted">{t('errors.body')}</p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        {t('actions.tryAgain')}
      </Button>
    </main>
  );
}
