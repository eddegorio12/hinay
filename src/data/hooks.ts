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
import type { Profile } from '@/lib/profile';
import {
  readGroceryChecksFrom,
  readMetaFrom,
  readPlansFrom,
  readPriceOverridesFrom,
  readProfileFrom,
  readSettingsFrom,
  selectCurrentPlan,
} from './repositories';
import type { MetaKey, MetaValues, PlanRecord, PriceOverrideRecord } from './schemas';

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

export interface LoadedState<T> {
  /** The stored value, or the empty value until loaded (or if storage is unusable). */
  value: T;
  isLoading: boolean;
}

/** Shared shape of the read hooks: a live query over the open backend with an empty value until loaded. */
function useStored<T>(
  read: (backend: NonNullable<ReturnType<typeof getOpenBackend>>) => Promise<T>,
  empty: T,
  deps: unknown[],
): LoadedState<T> {
  const { status, revision } = useDataLayer();
  const loaded = useLiveQuery(async () => {
    const backend = getOpenBackend();
    return backend ? { value: await read(backend) } : undefined;
  }, [status, revision, ...deps]);
  if (loaded) return { value: loaded.value, isLoading: false };
  return { value: empty, isLoading: isUsable(status) };
}

/** The planning profile, or null if onboarding has not been completed. */
export function useProfile(): LoadedState<Profile | null> {
  return useStored(readProfileFrom, null, []);
}

/** The plan to show for `today` (an ISO date), or null if there is none. */
export function useCurrentPlan(today: string): LoadedState<PlanRecord | null> {
  return useStored(async (backend) => selectCurrentPlan(await readPlansFrom(backend), today), null, [today]);
}

const NO_CHECKS: Record<string, boolean> = {};

/** Checked state per ingredient id for a plan's grocery list. */
export function useGroceryChecks(planId: string | undefined): LoadedState<Record<string, boolean>> {
  return useStored(
    async (backend) => (planId ? readGroceryChecksFrom(backend, planId) : NO_CHECKS),
    NO_CHECKS,
    [planId],
  );
}

const NO_OVERRIDES: PriceOverrideRecord[] = [];

/** The user's own prices, sorted by unit id. */
export function usePriceOverrides(): LoadedState<PriceOverrideRecord[]> {
  return useStored(readPriceOverridesFrom, NO_OVERRIDES, []);
}
