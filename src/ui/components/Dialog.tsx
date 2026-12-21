import type { ComponentPropsWithRef, ReactNode } from 'react';
import * as RadixDialog from 'radix-ui/dialog';
import { X } from 'lucide-react';
import { cn } from '../cn';
import { IconButton } from './IconButton';

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export interface DialogContentProps extends Omit<ComponentPropsWithRef<typeof RadixDialog.Content>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  /** Accessible name of the close button, translated by the caller. */
  closeLabel: string;
  children?: ReactNode;
}

export const OVERLAY_CLASSES =
  'fixed inset-0 z-40 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in';

/** Shared header for dialogs and sheets: title, optional description and a close button. */
export function DialogHeader({
  title,
  description,
  closeLabel,
}: Pick<DialogContentProps, 'title' | 'description' | 'closeLabel'>) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1 pt-2">
        <RadixDialog.Title className="text-xl font-bold">{title}</RadixDialog.Title>
        {description ? (
          <RadixDialog.Description className="mt-1 text-text-muted">{description}</RadixDialog.Description>
        ) : null}
      </div>
      <RadixDialog.Close asChild>
        <IconButton label={closeLabel} icon={X} className="-me-2 -mt-1" />
      </RadixDialog.Close>
    </div>
  );
}

/**
 * A modal dialog centered on screen. Focus moves into it on open, is trapped while
 * open, returns to the trigger on close, and Escape closes it (Radix Dialog).
 */
export function DialogContent({
  title,
  description,
  closeLabel,
  children,
  className,
  ...props
}: DialogContentProps) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className={OVERLAY_CLASSES} />
      <RadixDialog.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-(--container-md) flex-col gap-4 overflow-y-auto rounded-xl bg-surface-2 p-5 text-text shadow-raised',
          'data-[state=closed]:animate-dialog-out data-[state=open]:animate-dialog-in',
          className,
        )}
        {...props}
      >
        <DialogHeader title={title} description={description} closeLabel={closeLabel} />
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
