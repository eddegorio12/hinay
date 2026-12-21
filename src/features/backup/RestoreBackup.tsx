import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { replaceAllTables, SnapshotVersionError, type UnvalidatedSnapshot } from '@/data';
import { BackupError, decodeBackup, readBackupHeader } from '@/lib/backup/format';
import { formatDate } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { AlertDialog, AlertDialogContent, Button, Dialog, DialogContent, useToast } from '@/ui';
import { PassphraseField } from './PassphraseField';

type Step =
  | { kind: 'idle' }
  | { kind: 'confirm'; fileText: string; createdAt: Date }
  | { kind: 'passphrase'; fileText: string; busy: boolean; error?: string };

/**
 * Restore: pick a file, confirm that it replaces all data, enter the passphrase.
 * The data layer writes everything in one transaction, so a failure changes nothing
 * (data-backup spec: restore is all-or-nothing).
 */
export function RestoreBackup() {
  const { t } = useTranslation();
  const language = useLanguage();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string>();

  const close = () => {
    setStep({ kind: 'idle' });
    setPassphrase('');
  };

  const onFile = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    setError(undefined);
    const fileText = await file.text();
    try {
      const { header } = readBackupHeader(fileText);
      setStep({ kind: 'confirm', fileText, createdAt: new Date(header.createdAt) });
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };

  const onRestore = async (event: FormEvent) => {
    event.preventDefault();
    if (step.kind !== 'passphrase') return;
    setStep({ ...step, busy: true, error: undefined });
    try {
      const snapshot = (await decodeBackup(step.fileText, passphrase)) as UnvalidatedSnapshot;
      await replaceAllTables(snapshot);
      close();
      toast.show({ title: t('backup.restoreFlow.restored') });
    } catch (e) {
      // A wrong passphrase keeps the dialog open so the user can try again.
      if (e instanceof BackupError && e.code === 'wrong-passphrase-or-damaged') {
        setStep({ ...step, busy: false, error: t('backup.errors.wrongPassphrase') });
        return;
      }
      close();
      setError(errorMessage(e, t));
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".hinay,text/plain,application/octet-stream"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void onFile(e.target.files?.[0])}
        data-testid="restore-file-input"
      />
      <Button onClick={() => input.current?.click()}>{t('backup.restore')}</Button>
      {error ? (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      ) : null}

      <AlertDialog
        open={step.kind === 'confirm'}
        // Radix closes the dialog after the action runs; only a cancel should reset the flow.
        onOpenChange={(open) =>
          !open && setStep((current) => (current.kind === 'confirm' ? { kind: 'idle' } : current))
        }
      >
        {step.kind === 'confirm' ? (
          <AlertDialogContent
            title={t('backup.restoreFlow.replaceTitle')}
            description={t('backup.restoreFlow.replaceBody', { date: formatDate(step.createdAt, language) })}
            cancelLabel={t('actions.cancel')}
            actionLabel={t('backup.restoreFlow.replaceConfirm')}
            destructive
            onAction={() => setStep({ kind: 'passphrase', fileText: step.fileText, busy: false })}
          />
        ) : null}
      </AlertDialog>

      <Dialog
        open={step.kind === 'passphrase'}
        onOpenChange={(open) => !open && step.kind === 'passphrase' && !step.busy && close()}
      >
        {step.kind === 'passphrase' ? (
          <DialogContent title={t('backup.restore')} closeLabel={t('actions.close')}>
            <form noValidate onSubmit={onRestore} className="flex flex-col gap-4">
              <PassphraseField
                label={t('backup.restoreFlow.enterPassphrase')}
                autoComplete="current-password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                error={step.error}
                disabled={step.busy}
              />
              <Button
                type="submit"
                variant="primary"
                block
                disabled={step.busy || passphrase.length === 0}
                aria-busy={step.busy}
              >
                {step.busy ? t('backup.restoreFlow.restoring') : t('backup.restore')}
              </Button>
            </form>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}

function errorMessage(error: unknown, t: ReturnType<typeof useTranslation>['t']): string {
  if (error instanceof BackupError) {
    if (error.code === 'not-hinay-backup') return t('backup.errors.notHinayBackup');
    if (error.code === 'unsupported-version') return t('backup.errors.newerVersion');
    return t('backup.errors.wrongPassphrase');
  }
  if (error instanceof SnapshotVersionError) return t('backup.errors.newerVersion');
  return t('backup.errors.incomplete');
}
