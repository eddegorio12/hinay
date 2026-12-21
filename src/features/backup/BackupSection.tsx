import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMeta } from '@/data';
import { formatDate } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { Button } from '@/ui';
import { ExportBackupDialog } from './ExportBackupDialog';
import { RestoreBackup } from './RestoreBackup';

/** Settings section: last backup date, create a backup, restore one. */
export function BackupSection() {
  const { t } = useTranslation();
  const language = useLanguage();
  const lastBackup = useMeta('lastBackupAt');
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <section aria-labelledby="backup-heading" className="flex flex-col gap-3">
      <h2 id="backup-heading" className="text-lg font-bold">
        {t('settings.backup.label')}
      </h2>
      <p className="text-text-muted" data-testid="last-backup">
        {lastBackup.value
          ? t('backup.lastBackup', { date: formatDate(new Date(lastBackup.value), language) })
          : t('backup.noBackup')}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setExportOpen(true)}>{t('backup.create')}</Button>
        <RestoreBackup />
      </div>
      <ExportBackupDialog open={exportOpen} onOpenChange={setExportOpen} />
    </section>
  );
}
