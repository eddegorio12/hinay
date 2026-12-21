import { render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeTargets, planWeek } from '@/engine';
import { fixtureCatalog, fixturePrices, PROFILES } from '@/engine/test-fixtures';
import { planningProfileOf, type Profile } from '@/lib/profile';
import { deleteAllData, readAllTables, replaceAllTables } from './backup';
import { closeDatabase, getActiveDexie } from './db';
import { getDiagnostics } from './diagnostics';
import { useCurrentPlan, useGroceryChecks, usePriceOverrides, useProfile } from './hooks';
import {
  InvalidDataError,
  clearPriceOverride,
  getCurrentPlan,
  getGroceryChecks,
  getPriceOverrides,
  getProfile,
  savePlan,
  saveProfile,
  selectCurrentPlan,
  setGroceryCheck,
  setPriceOverride,
} from './repositories';
import type { PlanRecord } from './schemas';
import { resetDataLayer } from './test-helpers';

beforeEach(resetDataLayer);
afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDatabase();
});

const PROFILE: Profile = {
  ...PROFILES.activeMaintainer,
  goal: 'maintain',
  budgetPhp: 2500,
  householdSize: 2,
  exclusions: ['no-pork'],
  eligibility: 'eligible',
  completedAt: '2026-12-21T09:00:00.000Z',
  updatedAt: '2026-12-21T09:00:00.000Z',
};

const catalog = fixtureCatalog();

function planRecord(id: string, startDate: string, createdAt = `${startDate}T08:00:00.000Z`): PlanRecord {
  const targets = computeTargets(PROFILE);
  const plan = planWeek({
    targets,
    householdSize: PROFILE.householdSize,
    exclusions: PROFILE.exclusions,
    budgetCentavos: PROFILE.budgetPhp * 100,
    catalog,
    prices: fixturePrices(),
    startDate,
    seed: 99,
  });
  const text = {
    recipes: Object.fromEntries(
      catalog.recipes.map((r) => [
        r.id,
        { name: { en: r.id, fil: r.id }, steps: { en: ['Cook.'], fil: ['Lutuin.'] }, credit: 'Test' },
      ]),
    ),
    ingredients: Object.fromEntries(
      Object.values(catalog.ingredients).map((i) => [
        i.id,
        {
          name: { en: i.id, fil: i.id },
          units: Object.fromEntries(i.units.map((u) => [u.id, { en: u.id, fil: u.id }])),
        },
      ]),
    ),
  };
  return {
    id,
    createdAt,
    plan,
    targets,
    profileSnapshot: planningProfileOf(PROFILE),
    catalog,
    text,
    prices: fixturePrices(),
  };
}

describe('profile repository', () => {
  it('saves and reads the profile', async () => {
    expect(await getProfile()).toBeNull();
    await saveProfile(PROFILE);
    expect(await getProfile()).toEqual(PROFILE);
  });

  it('rejects an out-of-range profile and writes nothing', async () => {
    await expect(saveProfile({ ...PROFILE, ageYears: 16 })).rejects.toBeInstanceOf(InvalidDataError);
    await expect(saveProfile({ ...PROFILE, budgetPhp: 0 })).rejects.toBeInstanceOf(InvalidDataError);
    expect(await getProfile()).toBeNull();
  });

  it('ignores a malformed stored profile and records a diagnostic', async () => {
    await saveProfile(PROFILE);
    await getActiveDexie()?.table('profile').put({ id: 'profile', goal: 'bulk' });
    expect(await getProfile()).toBeNull();
    expect(getDiagnostics()).toEqual([expect.objectContaining({ code: 'invalid-profile' })]);
  });
});

describe('plans repository', () => {
  it('saves a plan record and reads it back unchanged', async () => {
    const record = planRecord('p1', '2026-12-21');
    await savePlan(record);
    expect(await getCurrentPlan('2026-12-22')).toEqual(record);
  });

  it('skips a malformed stored plan and records a diagnostic', async () => {
    await savePlan(planRecord('good', '2026-12-21'));
    await getActiveDexie()
      ?.table('plans')
      .put({ id: 'bad', plan: { meals: 'none' } });
    expect((await getCurrentPlan('2026-12-21'))?.id).toBe('good');
    expect(getDiagnostics()).toEqual([expect.objectContaining({ code: 'invalid-plan' })]);
  });

  it('rejects an invalid plan record', async () => {
    const record = planRecord('p1', '2026-12-21');
    await expect(savePlan({ ...record, plan: { ...record.plan, startDate: 'soon' } })).rejects.toBeInstanceOf(
      InvalidDataError,
    );
  });

  it('selects the current plan across date boundaries', () => {
    const a = planRecord('a', '2026-12-14');
    const b = planRecord('b', '2026-12-21');
    const c = planRecord('c', '2026-12-28');
    const plans = [c, a, b];
    expect(selectCurrentPlan(plans, '2026-12-20')?.id).toBe('a'); // last day of a
    expect(selectCurrentPlan(plans, '2026-12-21')?.id).toBe('b'); // first day of b
    expect(selectCurrentPlan(plans, '2026-12-27')?.id).toBe('b');
    expect(selectCurrentPlan(plans, '2027-01-03')?.id).toBe('c'); // last day of c
    expect(selectCurrentPlan(plans, '2027-02-01')?.id).toBe('c'); // all ended: most recent
    expect(selectCurrentPlan(plans, '2026-12-01')?.id).toBe('c'); // none started: most recent
    expect(selectCurrentPlan([], '2026-12-21')).toBeNull();
  });

  it('prefers the newer of two plans starting the same day (a regenerated plan)', () => {
    const first = planRecord('first', '2026-12-21', '2026-12-21T08:00:00.000Z');
    const second = planRecord('second', '2026-12-21', '2026-12-21T09:30:00.000Z');
    expect(selectCurrentPlan([second, first], '2026-12-23')?.id).toBe('second');
  });
});

describe('grocery checks and price overrides', () => {
  it('keeps checks per plan, so a new plan starts unchecked', async () => {
    await setGroceryCheck('p1', 'egg', true);
    await setGroceryCheck('p1', 'onion', true);
    await setGroceryCheck('p1', 'onion', false);
    expect(await getGroceryChecks('p1')).toEqual({ egg: true, onion: false });
    expect(await getGroceryChecks('p2')).toEqual({});
  });

  it('sets, lists and clears user prices', async () => {
    await setPriceOverride('egg-tray-30', 22_500, '2026-12-21T10:00:00.000Z');
    await setPriceOverride('chicken-kg', 19_000, '2026-12-21T10:00:00.000Z');
    expect((await getPriceOverrides()).map((o) => [o.unit, o.centavos])).toEqual([
      ['chicken-kg', 19_000],
      ['egg-tray-30', 22_500],
    ]);
    await clearPriceOverride('egg-tray-30');
    expect((await getPriceOverrides()).map((o) => o.unit)).toEqual(['chicken-kg']);
  });

  it('rejects a price that is not a positive whole number of centavos', async () => {
    await expect(setPriceOverride('egg-tray-30', 0)).rejects.toBeInstanceOf(InvalidDataError);
    await expect(setPriceOverride('egg-tray-30', 12.5)).rejects.toBeInstanceOf(InvalidDataError);
  });

  it('works on the in-memory fallback, including clearing a price', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await setPriceOverride('egg-tray-30', 22_500);
    await setGroceryCheck('p1', 'egg', true);
    await clearPriceOverride('egg-tray-30');
    expect(await getPriceOverrides()).toEqual([]);
    expect(await getGroceryChecks('p1')).toEqual({ egg: true });
  });
});

describe('backup, restore and delete-all cover the meal-plan tables (task 4.4)', () => {
  async function seedMealPlanData() {
    await saveProfile(PROFILE);
    await savePlan(planRecord('p1', '2026-12-21'));
    await setGroceryCheck('p1', 'egg', true, '2026-12-21T10:00:00.000Z');
    await setPriceOverride('egg-tray-30', 22_500, '2026-12-21T10:00:00.000Z');
  }

  it('Backup includes the profile, plan, checks and prices, and restores them on another device', async () => {
    await seedMealPlanData();
    const snapshot = JSON.parse(JSON.stringify(await readAllTables()));
    expect(snapshot.tables.profile).toHaveLength(1);
    expect(snapshot.tables.plans).toHaveLength(1);
    expect(snapshot.tables.groceryChecks).toHaveLength(1);
    expect(snapshot.tables.priceOverrides).toHaveLength(1);

    await deleteAllData(); // "another device"
    await replaceAllTables(snapshot);

    expect(await getProfile()).toEqual(PROFILE);
    expect(await getCurrentPlan('2026-12-22')).toEqual(planRecord('p1', '2026-12-21'));
    expect(await getGroceryChecks('p1')).toEqual({ egg: true });
    expect((await getPriceOverrides())[0]).toMatchObject({ unit: 'egg-tray-30', centavos: 22_500 });
  });

  it('restoring an older backup replaces every table, including plans made since', async () => {
    const v1Backup = {
      appSchemaVersion: 1,
      tables: { meta: [], settings: [] },
    };
    await seedMealPlanData();
    await replaceAllTables(v1Backup);
    expect(await getProfile()).toBeNull();
    expect(await getCurrentPlan('2026-12-22')).toBeNull();
    expect(await getPriceOverrides()).toEqual([]);
  });

  it('rejects a backup with two profiles', async () => {
    const snapshot = await readAllTables();
    const profileRow = { id: 'profile', ...PROFILE };
    await expect(
      replaceAllTables({ ...snapshot, tables: { ...snapshot.tables, profile: [profileRow, profileRow] } }),
    ).rejects.toMatchObject({ name: 'RestoreValidationError', table: 'profile' });
  });

  it('delete-all removes the meal-plan data', async () => {
    await seedMealPlanData();
    await deleteAllData();
    expect(await getProfile()).toBeNull();
    expect(await getCurrentPlan('2026-12-22')).toBeNull();
    expect(await getGroceryChecks('p1')).toEqual({});
    expect(await getPriceOverrides()).toEqual([]);
  });
});

describe('meal-plan hooks', () => {
  function Consumer() {
    const profile = useProfile();
    const plan = useCurrentPlan('2026-12-22');
    const checks = useGroceryChecks(plan.value?.id);
    const prices = usePriceOverrides();
    if (profile.isLoading || plan.isLoading) return <p>loading</p>;
    return (
      <p data-testid="state">
        {[
          profile.value?.goal ?? 'no-profile',
          plan.value?.id ?? 'no-plan',
          Object.keys(checks.value).length,
          prices.value.length,
        ].join('|')}
      </p>
    );
  }

  it('re-render when the stored data changes', async () => {
    render(<Consumer />);
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('no-profile|no-plan|0|0'));
    await act(async () => {
      await saveProfile(PROFILE);
      await savePlan(planRecord('p1', '2026-12-21'));
      await setGroceryCheck('p1', 'egg', true);
      await setPriceOverride('egg-tray-30', 22_500);
    });
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('maintain|p1|1|1'));
  });
});
