/**
 * Persistent-storage request (design.md, decision 5). The UI calls
 * requestPersistentStorage() once the welcome screen is completed, because a
 * user gesture improves grant rates in some browsers.
 */
import { getMeta, setMeta } from './repositories';
import type { StoragePersistence } from './schemas';

/**
 * Asks the browser to make this site's storage persistent, records the outcome
 * in meta.storagePersistence and returns it.
 */
export async function requestPersistentStorage(): Promise<StoragePersistence> {
  const outcome = await askBrowser();
  await setMeta('storagePersistence', outcome);
  return outcome;
}

/** The last recorded outcome, or undefined if persistence was never requested. */
export function getStoragePersistence(): Promise<StoragePersistence | undefined> {
  return getMeta('storagePersistence');
}

async function askBrowser(): Promise<StoragePersistence> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (typeof storage?.persist !== 'function') return 'unsupported';
  try {
    if (typeof storage.persisted === 'function' && (await storage.persisted())) return 'granted';
    return (await storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
