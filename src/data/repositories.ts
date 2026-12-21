/**
 * Repository functions: the only way the rest of the app reads or writes stored
 * data. Every read is validated. Malformed settings fall back to defaults and a
 * malformed meta value is treated as absent; either way the problem is recorded
 * in the in-memory diagnostics and all other data is left untouched.
 */
import { addDays } from '@/engine';
import { DEFAULT_SETTINGS, type Settings } from '@/lib/preferences';
import type { Profile } from '@/lib/profile';
import type { StorageBackend } from './backend';
import { requireBackend } from './db';
import { recordDiagnostic } from './diagnostics';
import {
  PROFILE_ROW_ID,
  SETTINGS_ROW_ID,
  groceryCheckId,
  metaValueSchemas,
  settingsSchema,
  validateMetaRecord,
  validateSettingsRecord,
  type MetaKey,
  type MetaValues,
  type PlanRecord,
  type PriceOverrideRecord,
} from './schemas';

export class InvalidDataError extends Error {
  override readonly name = 'InvalidDataError';
}

// ---- backend-level readers (also used by the hooks inside liveQuery) ----

export async function readSettingsFrom(backend: StorageBackend): Promise<Settings> {
  const raw = await backend.get('settings', SETTINGS_ROW_ID);
  if (raw === undefined) return { ...DEFAULT_SETTINGS };
  const result = validateSettingsRecord(raw);
  if (!result.ok) {
    recordDiagnostic(
      'invalid-settings',
      `Stored settings are malformed (${result.problem}); using defaults.`,
    );
    return { ...DEFAULT_SETTINGS };
  }
  const { id: _id, ...settings } = result.value;
  return settings;
}

export async function readMetaFrom<K extends MetaKey>(
  backend: StorageBackend,
  key: K,
): Promise<MetaValues[K] | undefined> {
  const raw = await backend.get('meta', key);
  if (raw === undefined) return undefined;
  const result = validateMetaRecord(raw);
  if (!result.ok || result.value.key !== key) {
    recordDiagnostic(
      'invalid-meta',
      `Stored meta "${key}" is malformed (${result.ok ? 'key mismatch' : result.problem}); ignoring it.`,
    );
    return undefined;
  }
  return result.value.value as MetaValues[K];
}

// ---- public repository API ----

export async function getSettings(): Promise<Settings> {
  return readSettingsFrom(await requireBackend());
}

/**
 * Merges `patch` into the current settings and saves the result.
 * Throws InvalidDataError (and writes nothing) if the result would be invalid.
 */
export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const backend = await requireBackend();
  const next = { ...(await readSettingsFrom(backend)), ...patch };
  const result = settingsSchema.safeParse(next);
  if (!result.success) throw new InvalidDataError('Settings update is invalid.');
  await backend.put('settings', { id: SETTINGS_ROW_ID, ...result.data });
  return result.data;
}

export async function getMeta<K extends MetaKey>(key: K): Promise<MetaValues[K] | undefined> {
  return readMetaFrom(await requireBackend(), key);
}

/** Saves a meta value. Throws InvalidDataError (and writes nothing) if it is invalid. */
export async function setMeta<K extends MetaKey>(key: K, value: MetaValues[K]): Promise<void> {
  const result = metaValueSchemas[key].safeParse(value);
  if (!result.success) throw new InvalidDataError(`Meta value for "${key}" is invalid.`);
  const backend = await requireBackend();
  await backend.put('meta', { key, value: result.data });
}

// ---------------------------------------------------------------------------
// Profile, plans, grocery checks and price overrides
// ---------------------------------------------------------------------------

const nowIso = () => new Date().toISOString();

/** The meal-plan validators, loaded on first use (kept out of the app shell's download). */
const mealPlanSchemas = () => import('./meal-plan-schemas');

export async function readProfileFrom(backend: StorageBackend): Promise<Profile | null> {
  const raw = await backend.get('profile', PROFILE_ROW_ID);
  if (raw === undefined) return null;
  const { validateProfileRecord } = await mealPlanSchemas();
  const result = validateProfileRecord(raw);
  if (!result.ok) {
    recordDiagnostic('invalid-profile', `Stored profile is malformed (${result.problem}); ignoring it.`);
    return null;
  }
  const { id: _id, ...profile } = result.value;
  return profile;
}

export async function getProfile(): Promise<Profile | null> {
  return readProfileFrom(await requireBackend());
}

/** Saves the profile. Throws InvalidDataError (and writes nothing) if it is invalid. */
export async function saveProfile(profile: Profile): Promise<Profile> {
  const { validateProfileRecord } = await mealPlanSchemas();
  const result = validateProfileRecord({ id: PROFILE_ROW_ID, ...profile });
  if (!result.ok) throw new InvalidDataError(`Profile is invalid: ${result.problem}`);
  await (await requireBackend()).put('profile', result.value);
  const { id: _id, ...saved } = result.value;
  return saved;
}

/** All valid stored plans; malformed ones are skipped and reported in diagnostics. */
export async function readPlansFrom(backend: StorageBackend): Promise<PlanRecord[]> {
  const { validatePlanRecord } = await mealPlanSchemas();
  const rows = await backend.toArray('plans');
  const plans: PlanRecord[] = [];
  rows.forEach((row, index) => {
    const result = validatePlanRecord(row);
    if (result.ok) plans.push(result.value);
    else recordDiagnostic('invalid-plan', `plans[${index}] is malformed (${result.problem}); skipping it.`);
  });
  return plans;
}

const byStartThenCreated = (a: PlanRecord, b: PlanRecord) =>
  a.plan.startDate === b.plan.startDate
    ? a.createdAt.localeCompare(b.createdAt)
    : a.plan.startDate.localeCompare(b.plan.startDate);

/**
 * The plan to show (design.md, decision 6): the latest-starting plan whose 7
 * days include `today`, or otherwise the most recent plan. Null if none.
 */
export function selectCurrentPlan(plans: readonly PlanRecord[], today: string): PlanRecord | null {
  const sorted = [...plans].sort(byStartThenCreated);
  const covering = sorted.filter((p) => p.plan.startDate <= today && today <= addDays(p.plan.startDate, 6));
  return covering.at(-1) ?? sorted.at(-1) ?? null;
}

export async function getCurrentPlan(today: string): Promise<PlanRecord | null> {
  return selectCurrentPlan(await readPlansFrom(await requireBackend()), today);
}

/** Saves a plan. Throws InvalidDataError (and writes nothing) if it is invalid. */
export async function savePlan(record: PlanRecord): Promise<PlanRecord> {
  const { validatePlanRecord } = await mealPlanSchemas();
  const result = validatePlanRecord(record);
  if (!result.ok) throw new InvalidDataError(`Plan is invalid: ${result.problem}`);
  await (await requireBackend()).put('plans', result.value);
  return result.value;
}

/** Checked state per ingredient id for one plan. */
export async function readGroceryChecksFrom(
  backend: StorageBackend,
  planId: string,
): Promise<Record<string, boolean>> {
  const { validateGroceryCheckRecord } = await mealPlanSchemas();
  const checks: Record<string, boolean> = {};
  for (const row of await backend.toArray('groceryChecks')) {
    const result = validateGroceryCheckRecord(row);
    if (!result.ok) {
      recordDiagnostic(
        'invalid-grocery-check',
        `A grocery check is malformed (${result.problem}); skipping it.`,
      );
      continue;
    }
    if (result.value.planId === planId) checks[result.value.ingredientId] = result.value.checked;
  }
  return checks;
}

export async function getGroceryChecks(planId: string): Promise<Record<string, boolean>> {
  return readGroceryChecksFrom(await requireBackend(), planId);
}

export async function setGroceryCheck(
  planId: string,
  ingredientId: string,
  checked: boolean,
  updatedAt: string = nowIso(),
): Promise<void> {
  const record = { id: groceryCheckId(planId, ingredientId), planId, ingredientId, checked, updatedAt };
  const { validateGroceryCheckRecord } = await mealPlanSchemas();
  const result = validateGroceryCheckRecord(record);
  if (!result.ok) throw new InvalidDataError(`Grocery check is invalid: ${result.problem}`);
  await (await requireBackend()).put('groceryChecks', result.value);
}

export async function readPriceOverridesFrom(backend: StorageBackend): Promise<PriceOverrideRecord[]> {
  const { validatePriceOverrideRecord } = await mealPlanSchemas();
  const overrides: PriceOverrideRecord[] = [];
  for (const row of await backend.toArray('priceOverrides')) {
    const result = validatePriceOverrideRecord(row);
    if (result.ok) overrides.push(result.value);
    else recordDiagnostic('invalid-price', `A price override is malformed (${result.problem}); skipping it.`);
  }
  return overrides.sort((a, b) => a.unit.localeCompare(b.unit));
}

export async function getPriceOverrides(): Promise<PriceOverrideRecord[]> {
  return readPriceOverridesFrom(await requireBackend());
}

/** Sets the user's price for a purchasable unit, in centavos. */
export async function setPriceOverride(
  unit: string,
  centavos: number,
  updatedAt: string = nowIso(),
): Promise<void> {
  const { validatePriceOverrideRecord } = await mealPlanSchemas();
  const result = validatePriceOverrideRecord({ unit, centavos, updatedAt });
  if (!result.ok) throw new InvalidDataError(`Price is invalid: ${result.problem}`);
  await (await requireBackend()).put('priceOverrides', result.value);
}

/** Clears the user's price, so the reference price applies again. */
export async function clearPriceOverride(unit: string): Promise<void> {
  await (await requireBackend()).delete('priceOverrides', unit);
}
