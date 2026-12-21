import { useTranslation } from 'react-i18next';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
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
