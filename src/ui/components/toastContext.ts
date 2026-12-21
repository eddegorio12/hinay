import { createContext, useContext } from 'react';

export interface ToastOptions {
  title: string;
  description?: string;
  /** An optional action. altText tells screen-reader users how to reach it another way. */
  action?: { label: string; altText: string; onAction: () => void };
  /** Milliseconds before it hides. Defaults to 6000; Infinity keeps it until dismissed. */
  duration?: number;
}

export interface ToastApi {
  show: (toast: ToastOptions) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

/** Shows non-blocking messages. Must be used inside <ToastProvider>. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
