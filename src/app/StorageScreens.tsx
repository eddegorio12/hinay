import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExportBackupDialog } from '@/features/backup/ExportBackupDialog';
import { Button } from '@/ui';

function FullScreenNotice({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      <p className="text-lg text-text-muted">{body}</p>
      {children}
    </main>
  );
}

/** Stored data is newer than this app version: never touch it, ask for an update. */
export function NeedsUpdateScreen() {
  const { t } = useTranslation();
  return (
    <FullScreenNotice title={t('notices.dataNeedsUpdate.title')} body={t('notices.dataNeedsUpdate.body')}>
      <Button variant="primary" onClick={() => window.location.reload()}>
        {t('notices.dataNeedsUpdate.action')}
      </Button>
    </FullScreenNotice>
  );
}

/** A migration failed: data is unchanged; offer an encrypted export of it as stored. */
export function MigrationFailedScreen() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <FullScreenNotice title={t('notices.upgradeFailed.title')} body={t('notices.upgradeFailed.body')}>
      <Button variant="primary" onClick={() => setOpen(true)}>
        {t('notices.upgradeFailed.action')}
      </Button>
      <ExportBackupDialog open={open} onOpenChange={setOpen} source="raw" />
    </FullScreenNotice>
  );
}
