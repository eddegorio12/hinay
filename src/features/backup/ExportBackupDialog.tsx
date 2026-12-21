import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { readAllTables, readRawDatabase, setMeta } from '@/data';
import { MIN_PASSPHRASE_LENGTH, backupFileName, encodeBackup } from '@/lib/backup/format';
import { Button, Dialog, DialogContent, useToast } from '@/ui';
import { PassphraseField } from './PassphraseField';
import { saveTextFile } from './saveFile';

interface ExportBackupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * "current": the normal backup of validated data.
   * "raw": the stored data exactly as it is, for when an upgrade failed (local-storage spec).
   */
  source?: 'current' | 'raw';
}

export function ExportBackupDialog({ open, onOpenChange, source = 'current' }: ExportBackupDialogProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<{ field: 'passphrase' | 'confirm' | 'form'; message: string }>();
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setPassphrase('');
    setConfirm('');
    setError(undefined);
    setBusy(false);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
      setError({
        field: 'passphrase',
        message: t('backup.passphrase.tooShort', { count: MIN_PASSPHRASE_LENGTH }),
      });
      return;
    }
    if (passphrase !== confirm) {
      setError({ field: 'confirm', message: t('backup.passphrase.mismatch') });
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const payload = source === 'raw' ? await rawPayload() : await readAllTables();
      const now = new Date();
      const file = await encodeBackup(payload, passphrase, { createdAt: now });
      const result = await saveTextFile(file, backupFileName(now));
      if (result === 'cancelled') {
        setBusy(false);
        return;
      }
      if (source === 'current') await setMeta('lastBackupAt', now.toISOString());
      toast.show({ title: t('backup.created') });
      reset();
      onOpenChange(false);
    } catch {
      setBusy(false);
      setError({ field: 'form', message: t('backup.errors.incomplete') });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent
        title={t('backup.create')}
        description={t('backup.passphrase.warning')}
        closeLabel={t('actions.close')}
      >
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <PassphraseField
            label={t('backup.passphrase.label')}
            hint={t('backup.passphrase.rules', { count: MIN_PASSPHRASE_LENGTH })}
            error={error?.field === 'passphrase' ? error.message : undefined}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            disabled={busy}
          />
          <PassphraseField
            label={t('backup.passphrase.confirmLabel')}
            error={error?.field === 'confirm' ? error.message : undefined}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={busy}
          />
          {error?.field === 'form' ? (
            <p role="alert" className="font-semibold text-danger">
              {error.message}
            </p>
          ) : null}
          <Button type="submit" variant="primary" block disabled={busy} aria-busy={busy}>
            {busy ? t('backup.creating') : t('backup.create')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

async function rawPayload() {
  const raw = await readRawDatabase();
  return { appSchemaVersion: raw?.version ?? 0, tables: raw?.tables ?? {} };
}
