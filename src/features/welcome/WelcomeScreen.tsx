import { Navigate, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { requestPersistentStorage, setMeta, updateSettings, useMeta } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { LANGUAGES, type Language } from '@/lib/preferences';
import { setLanguage, useLanguage } from '@/lib/i18n';
import { Button, Card, RadioGroup } from '@/ui';

/**
 * First launch: choose a language and read the adult-audience notice
 * (app-shell spec: first-launch welcome). Shown once.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useLanguage();
  const welcome = useMeta('welcomeCompletedAt');

  if (welcome.isLoading) return null;
  if (welcome.value) return <Navigate to="/" replace />;

  const onContinue = async () => {
    await updateSettings({ language });
    await setMeta('welcomeCompletedAt', new Date().toISOString());
    // Asked after a user action, which improves the chance it is granted.
    void requestPersistentStorage();
    navigate('/', { replace: true });
  };

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-4 py-10">
      <p className="text-2xl font-extrabold tracking-tight text-accent italic">{t('app.name')}</p>
      <ScreenHeading>{t('welcome.title')}</ScreenHeading>
      <p className="text-lg text-text-muted">{t('welcome.intro')}</p>
      <Card>
        <RadioGroup<Language>
          label={t('welcome.languageLabel')}
          value={language}
          onValueChange={(value) => void setLanguage(value)}
          options={LANGUAGES.map((value) => ({ value, label: t(`languages.${value}`) }))}
        />
      </Card>
      <p className="rounded-lg border border-border-strong p-4 text-base" data-testid="adult-notice">
        {t('welcome.notice')}
      </p>
      <Button variant="primary" block onClick={() => void onContinue()}>
        {t('welcome.continue')}
      </Button>
    </main>
  );
}
