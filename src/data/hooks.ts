/**
 * React hooks over the data layer. Reads go through Dexie liveQuery, so any
 * write re-renders consumers without a manual refresh. In the in-memory
 * fallback (storage unavailable) liveQuery cannot observe writes, so the hooks
 * also re-query whenever the data layer publishes a new revision.
 *
 * Persisted data must only be read through these hooks or the repositories;
 * never copy it into a Zustand store (Zustand is for ephemeral UI state only).
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS, type Settings } from '@/lib/preferences';
import {
  getDataLayerSnapshot,
  getOpenBackend,
  openDatabase,
  subscribeDataLayer,
  type DataLayerSnapshot,
  type StorageStatus,
} from './db';
import { readMetaFrom, readSettingsFrom } from './repositories';
import type { MetaKey, MetaValues } from './schemas';

function useDataLayer(): DataLayerSnapshot {
  const snapshot = useSyncExternalStore(subscribeDataLayer, getDataLayerSnapshot, getDataLayerSnapshot);
  useEffect(() => {
    if (snapshot.status === null) void openDatabase();
  }, [snapshot.status]);
  return snapshot;
}

function isUsable(status: StorageStatus | null): boolean {
  return status === null || status === 'ready' || status === 'unavailable';
}

/**
 * The storage status, or null while opening. Drives the "please update",
 * "could not upgrade" and "changes won't be saved" screens and banners.
 */
export function useStorageStatus(): StorageStatus | null {
  return useDataLayer().status;
}

export interface SettingsState {
  /** The stored settings, or DEFAULT_SETTINGS until loaded (or if unusable). */
  settings: Settings;
  isLoading: boolean;
}

export function useSettings(): SettingsState {
  const { status, revision } = useDataLayer();
  const loaded = useLiveQuery(async () => {
    const backend = getOpenBackend();
    return backend ? { settings: await readSettingsFrom(backend) } : undefined;
  }, [status, revision]);
  if (loaded) return { settings: loaded.settings, isLoading: false };
  return { settings: DEFAULT_SETTINGS, isLoading: isUsable(status) };
}

export interface MetaState<K extends MetaKey> {
  /** The stored value, or undefined if absent, malformed or not yet loaded. */
  value: MetaValues[K] | undefined;
  isLoading: boolean;
}

export function useMeta<K extends MetaKey>(key: K): MetaState<K> {
  const { status, revision } = useDataLayer();
  const loaded = useLiveQuery(async () => {
    const backend = getOpenBackend();
    return backend ? { value: await readMetaFrom(backend, key) } : undefined;
  }, [key, status, revision]);
  if (loaded) return { value: loaded.value, isLoading: false };
  return { value: undefined, isLoading: isUsable(status) };
}
