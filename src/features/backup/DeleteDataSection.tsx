import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteAllData } from '@/data';
import { AlertDialog, AlertDialogContent, AlertDialogTrigger, Button } from '@/ui';
import { ExportBackupDialog } from './ExportBackupDialog';

/**
 * Settings section: permanently delete everything, after an explicit confirmation
 * that names the consequence and offers a backup first (data-backup spec).
 */
export function DeleteDataSection() {
  const { t } = useTranslation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const onDelete = async () => {
    await deleteAllData();
    // Full reload into the first-launch welcome screen, with no state left in memory.
    window.location.assign(`${import.meta.env.BASE_URL}welcome`);
  };

  return (
    <section aria-labelledby="delete-heading" className="flex flex-col gap-3">
      <h2 id="delete-heading" className="text-lg font-bold">
        {t('settings.deleteData.label')}
      </h2>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogTrigger asChild>
          <Button variant="danger">{t('settings.deleteData.label')}</Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          title={t('deleteData.title')}
          description={t('deleteData.body')}
          cancelLabel={t('actions.cancel')}
          actionLabel={t('deleteData.confirm')}
          destructive
          onAction={() => void onDelete()}
        >
          <Button
            variant="tertiary"
            className="self-start"
            onClick={() => {
              setConfirmOpen(false);
              setExportOpen(true);
            }}
          >
            {t('deleteData.offerBackup')}
          </Button>
        </AlertDialogContent>
      </AlertDialog>
      <ExportBackupDialog open={exportOpen} onOpenChange={setExportOpen} />
    </section>
  );
}
