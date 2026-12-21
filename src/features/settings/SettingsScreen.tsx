import { useTranslation } from 'react-i18next';
import { ChevronRight, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { updateSettings, useMeta, useSettings } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { BackupSection } from '@/features/backup/BackupSection';
import { DeleteDataSection } from '@/features/backup/DeleteDataSection';
import { InstallSection } from '@/features/install/InstallSection';
import {
  ACCENTS,
  LANGUAGES,
  THEME_PREFERENCES,
  UNIT_SYSTEMS,
  type Accent,
  type Language,
  type ThemePreference,
  type UnitSystem,
} from '@/lib/preferences';
import { useLanguage } from '@/lib/i18n';
import { Card, RadioGroup } from '@/ui';

function MealPlanLinks() {
  const { t } = useTranslation('plan');
  const links = [
    { to: '/settings/profile', label: t('settings.profileLink') },
    { to: '/settings/prices', label: t('settings.pricesLink') },
    { to: '/settings/about-data', label: t('settings.aboutLink') },
  ];
  return (
    <Card as="section" aria-label={t('settings.profileLink')} className="flex flex-col p-2">
      {links.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          className="flex min-h-[var(--size-target)] items-center justify-between rounded-md px-3 font-semibold hover:bg-surface-2"
        >
          {link.label}
          <ChevronRight aria-hidden="true" className="size-5 text-text-muted" />
        </Link>
      ))}
    </Card>
  );
}

export function SettingsScreen() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const language = useLanguage();
  const persistence = useMeta('storagePersistence');
  const protectedStorage = persistence.value === 'granted';

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t('settings.title')}</ScreenHeading>

      <Card className="flex flex-col gap-6">
        <RadioGroup<Language>
          label={t('settings.language.label')}
          value={settings.language ?? language}
          onValueChange={(value) => void updateSettings({ language: value })}
          options={LANGUAGES.map((value) => ({ value, label: t(`languages.${value}`) }))}
        />
        <RadioGroup<ThemePreference>
          label={t('settings.theme.label')}
          value={settings.theme}
          onValueChange={(value) => void updateSettings({ theme: value })}
          options={THEME_PREFERENCES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
        />
        <RadioGroup<Accent>
          label={t('settings.accent.label')}
          value={settings.accent}
          onValueChange={(value) => void updateSettings({ accent: value })}
          options={ACCENTS.map((value) => ({ value, label: t(`settings.accent.${value}`) }))}
        />
        <RadioGroup<UnitSystem>
          label={t('settings.units.label')}
          value={settings.units}
          onValueChange={(value) => void updateSettings({ units: value })}
          options={UNIT_SYSTEMS.map((value) => ({ value, label: t(`settings.units.${value}`) }))}
        />
      </Card>

      <Card as="section" aria-labelledby="storage-heading" className="flex flex-col gap-3">
        <h2 id="storage-heading" className="text-lg font-bold">
          {t('settings.storage.label')}
        </h2>
        <p className="flex items-start gap-3" data-testid="storage-status">
          {protectedStorage ? (
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-accent" />
          ) : (
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-text-muted" />
          )}
          <span>{protectedStorage ? t('settings.storage.granted') : t('settings.storage.notGranted')}</span>
        </p>
      </Card>

      <MealPlanLinks />

      <Card>
        <InstallSection />
      </Card>

      <Card>
        <BackupSection />
      </Card>

      <Card>
        <DeleteDataSection />
      </Card>
    </div>
  );
}
