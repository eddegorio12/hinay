import type { ComponentPropsWithRef, ReactNode } from 'react';
import * as RadixDialog from 'radix-ui/dialog';
import { cn } from '../cn';
import { DialogHeader, OVERLAY_CLASSES } from './Dialog';

export const Sheet = RadixDialog.Root;
export const SheetTrigger = RadixDialog.Trigger;
export const SheetClose = RadixDialog.Close;

export interface SheetContentProps extends Omit<ComponentPropsWithRef<typeof RadixDialog.Content>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  /** Accessible name of the close button, translated by the caller. */
  closeLabel: string;
  children?: ReactNode;
}

/** A bottom sheet: a modal dialog that rises from the bottom edge. Same focus rules as Dialog. */
export function SheetContent({
  title,
  description,
  closeLabel,
  children,
  className,
  ...props
}: SheetContentProps) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className={OVERLAY_CLASSES} />
      <RadixDialog.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-(--container-lg) flex-col gap-4 overflow-y-auto rounded-t-xl bg-surface-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-text shadow-raised',
          'data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in',
          className,
        )}
        {...props}
      >
        <div aria-hidden="true" className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-border-strong" />
        <DialogHeader title={title} description={description} closeLabel={closeLabel} />
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
