import { useSyncExternalStore } from 'react';

/** Chromium's install prompt event (not in the standard DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const INSTALL_SNOOZE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/**
 * Call once at startup, before React renders: Chromium fires beforeinstallprompt
 * early, and the event must be kept so the app can offer installation later.
 */
export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    installed ||
    nav.standalone === true ||
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches)
  );
}

/** iPhone and iPad, where installation is manual: Share, then Add to Home Screen. */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export type InstallMethod = 'prompt' | 'ios' | 'none' | 'installed';

function currentMethod(): InstallMethod {
  if (isStandalone()) return 'installed';
  if (deferred) return 'prompt';
  if (isIos(navigator.userAgent, navigator.maxTouchPoints ?? 0)) return 'ios';
  return 'none';
}

export function useInstallMethod(): InstallMethod {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    currentMethod,
    () => 'none',
  );
}

/** Shows the browser's install dialog. Resolves true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  notify();
  return outcome === 'accepted';
}

/**
 * Whether to suggest installation unprompted: only when it is possible, and not
 * within INSTALL_SNOOZE_DAYS of the user dismissing the suggestion (offline-pwa spec).
 */
export function shouldSuggestInstall(method: InstallMethod, dismissedAt: string | null, now: Date): boolean {
  if (method !== 'prompt' && method !== 'ios') return false;
  if (!dismissedAt) return true;
  const dismissed = Date.parse(dismissedAt);
  if (Number.isNaN(dismissed)) return true;
  return now.getTime() - dismissed >= INSTALL_SNOOZE_DAYS * DAY_MS;
}
