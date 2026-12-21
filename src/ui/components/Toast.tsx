import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import * as RadixToast from 'radix-ui/toast';
import { X } from 'lucide-react';
import { buttonClasses } from './buttonStyles';
import { IconButton } from './IconButton';
import { ToastContext, type ToastApi, type ToastOptions } from './toastContext';

interface ToastProviderProps {
  children: ReactNode;
  /** Spoken before each toast's text, e.g. "Notification". */
  announceLabel: string;
  /** Accessible name of the toast region; {hotkey} is replaced by the shortcut, e.g. "Notifications ({hotkey})". */
  regionLabel: string;
  /** Accessible name of each toast's close button. */
  closeLabel: string;
}

interface ActiveToast extends ToastOptions {
  id: number;
  open: boolean;
}

/**
 * Hosts toasts (Radix Toast): announced politely to screen readers, paused on hover
 * and focus, dismissible by swipe, Escape or the close button. F8 moves focus to them.
 */
export function ToastProvider({ children, announceLabel, regionLabel, closeLabel }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const nextId = useRef(0);

  const show = useCallback((toast: ToastOptions) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((current) => [...current, { ...toast, id, open: true }]);
  }, []);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  const setOpen = (id: number, open: boolean) => {
    setToasts((current) =>
      open ? current : current.map((toast) => (toast.id === id ? { ...toast, open: false } : toast)),
    );
    // Drop it after the exit animation.
    if (!open) window.setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 400);
  };

  return (
    <ToastContext value={api}>
      <RadixToast.Provider swipeDirection="down" label={announceLabel}>
        {children}
        {toasts.map((toast) => (
          <RadixToast.Root
            key={toast.id}
            open={toast.open}
            onOpenChange={(open) => setOpen(toast.id, open)}
            duration={toast.duration ?? 6000}
            className="flex items-start gap-3 rounded-lg bg-surface-2 p-4 text-text shadow-raised data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
          >
            <div className="min-w-0 flex-1 pt-2">
              <RadixToast.Title className="font-semibold">{toast.title}</RadixToast.Title>
              {toast.description ? (
                <RadixToast.Description className="text-sm text-text-muted">
                  {toast.description}
                </RadixToast.Description>
              ) : null}
              {toast.action ? (
                <RadixToast.Action asChild altText={toast.action.altText}>
                  <button type="button" className={buttonClasses('tertiary')} onClick={toast.action.onAction}>
                    {toast.action.label}
                  </button>
                </RadixToast.Action>
              ) : null}
            </div>
            <RadixToast.Close asChild>
              <IconButton label={closeLabel} icon={X} />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport
          label={regionLabel}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-(--container-md) flex-col gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none"
        />
      </RadixToast.Provider>
    </ToastContext>
  );
}
