/**
 * In-memory diagnostics for the data layer.
 *
 * Problems found while reading stored data (malformed records, failed opens) are
 * appended here so they can be shown on a local debug screen. The list lives only
 * in memory: it is never persisted and never sent anywhere (privacy-first).
 */

export interface DataDiagnostic {
  /** ISO 8601 timestamp of when the problem was noticed. */
  at: string;
  /** Short machine-readable code, e.g. 'invalid-settings'. */
  code: string;
  /** Human-readable description for developers. Never contains record values. */
  message: string;
}

const MAX_ENTRIES = 100;
const entries: DataDiagnostic[] = [];

export function recordDiagnostic(code: string, message: string): void {
  // Reactive queries may re-read the same bad record many times; log it once.
  const last = entries.at(-1);
  if (last?.code === code && last.message === message) return;
  entries.push({ at: new Date().toISOString(), code, message });
  if (entries.length > MAX_ENTRIES) entries.shift();
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
    console.warn(`[forma/data] ${code}: ${message}`);
  }
}

/** A copy of the recorded diagnostics, oldest first. */
export function getDiagnostics(): readonly DataDiagnostic[] {
  return [...entries];
}

export function clearDiagnostics(): void {
  entries.length = 0;
}
