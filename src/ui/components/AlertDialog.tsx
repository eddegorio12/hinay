import type { ReactNode } from 'react';
import * as RadixAlertDialog from 'radix-ui/alert-dialog';
import { cn } from '../cn';
import { buttonClasses } from './buttonStyles';
import { OVERLAY_CLASSES } from './Dialog';

export const AlertDialog = RadixAlertDialog.Root;
export const AlertDialogTrigger = RadixAlertDialog.Trigger;

export interface AlertDialogContentProps {
  title: ReactNode;
  description: ReactNode;
  cancelLabel: string;
  actionLabel: string;
  onAction: () => void;
  /** Style the confirming action as destructive. */
  destructive?: boolean;
  children?: ReactNode;
}

/**
 * A confirmation that interrupts the user. Focus starts on Cancel (the safe choice),
 * Escape cancels, and clicking outside does not dismiss it (Radix AlertDialog).
 */
export function AlertDialogContent({
  title,
  description,
  cancelLabel,
  actionLabel,
  onAction,
  destructive = false,
  children,
}: AlertDialogContentProps) {
  return (
    <RadixAlertDialog.Portal>
      <RadixAlertDialog.Overlay className={OVERLAY_CLASSES} />
      <RadixAlertDialog.Content
        className={cn(
          'fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-(--container-md) flex-col gap-4 overflow-y-auto rounded-xl bg-surface-2 p-5 text-text shadow-raised',
          'data-[state=closed]:animate-dialog-out data-[state=open]:animate-dialog-in',
        )}
      >
        <RadixAlertDialog.Title className="text-xl font-bold">{title}</RadixAlertDialog.Title>
        <RadixAlertDialog.Description className="text-text-muted">{description}</RadixAlertDialog.Description>
        {children}
        <div className="flex flex-wrap justify-end gap-3">
          <RadixAlertDialog.Cancel className={buttonClasses('secondary')}>
            {cancelLabel}
          </RadixAlertDialog.Cancel>
          <RadixAlertDialog.Action
            className={buttonClasses(destructive ? 'danger' : 'primary')}
            onClick={onAction}
          >
            {actionLabel}
          </RadixAlertDialog.Action>
        </div>
      </RadixAlertDialog.Content>
    </RadixAlertDialog.Portal>
  );
}
