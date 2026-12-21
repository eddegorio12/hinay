import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCurrentPlan,
  getGroceryChecks,
  getPriceOverrides,
  getProfile,
  savePlan,
  setGroceryCheck,
  setPriceOverride,
} from '@/data';
import { REASON_CODES } from '@/engine';
import { i18n } from '@/lib/i18n';
import { freshApp, PROFILE, renderApp, seedPlan } from '@/test-utils/app';
import { todayIso } from './today';

beforeEach(() => freshApp());
afterEach(() => vi.unstubAllGlobals());

describe('Today (meal-planning spec, "Plan shown across sections")', () => {
  it("Opening Today with a plan: today's three meals with rice, and energy and protein against targets", async () => {
    await seedPlan();
    renderApp('/');
    for (const slot of ['breakfast', 'lunch', 'dinner']) {
      const card = await screen.findByTestId(`meal-${slot}`);
      expect(within(card).getByRole('link')).toBeInTheDocument();
      expect(card.textContent).toMatch(/cups? of rice|No rice/);
    }
    expect(screen.getByRole('meter', { name: 'Energy' })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Protein' })).toBeInTheDocument();
  });

  it('Plan has ended: Today offers one primary action to plan the next week', async () => {
    const user = userEvent.setup();
    const { record } = await seedPlan({}, { daysAgo: 8 });
    renderApp('/');
    const ended = await screen.findByTestId('plan-ended');
    await user.click(within(ended).getByRole('button', { name: 'Plan this week' }));
    await waitFor(async () => expect((await getCurrentPlan(todayIso()))?.id).not.toBe(record.id), {
      timeout: 5000,
    });
    expect(
      await screen.findByRole('heading', { name: "Today's meals" }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it('Asking why: a meal shows at least one specific reason', async () => {
    const user = userEvent.setup();
    await seedPlan();
    renderApp('/');
    const card = await screen.findByTestId('meal-dinner');
    await user.click(within(card).getByRole('button', { name: 'Why this?' }));
    const reasons = await screen.findByTestId('why-reasons');
    expect(within(reasons).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(reasons.textContent).not.toMatch(/\{\{|undefined/);
  });

  it('Viewing why (targets): names the goal and activity, and says it is an estimate', async () => {
    const user = userEvent.setup();
    await seedPlan();
    renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Why these targets?' }));
    const reasons = await screen.findByTestId('why-reasons');
    expect(reasons).toHaveTextContent('Your goal changes it by 0%.');
    expect(reasons).toHaveTextContent('Your activity level raises that by a factor of 1.55.');
    expect(reasons).toHaveTextContent('These are estimates, not medical advice.');
  });
});

describe('reason messages', () => {
  it('every reason code has an English and a Filipino message', async () => {
    await i18n.loadLanguages('fil');
    const { setLanguage } = await import('@/lib/i18n');
    await setLanguage('fil');
    for (const code of REASON_CODES) {
      expect(i18n.exists(`reasons:${code}`, { lng: 'en' })).toBe(true);
      expect(i18n.getResource('fil', 'reasons', code)).toEqual(expect.any(String));
    }
    await setLanguage('en');
  });
});

describe('Meals (meal-planning and food-catalog specs)', () => {
  it("lists the week's recipes and opens a recipe with ingredients, steps and nutrition", async () => {
    const user = userEvent.setup();
    await seedPlan({ householdSize: 3 });
    renderApp('/meals');
    const links = await screen.findAllByRole('link', { name: /day(s)? this week/ });
    await user.click(links[0]!);
    expect(await screen.findByText('For 3 people, one serving each')).toBeInTheDocument();
    expect(within(screen.getByTestId('recipe-ingredients')).getAllByRole('listitem').length).toBeGreaterThan(
      1,
    );
    expect(within(screen.getByTestId('recipe-steps')).getAllByRole('listitem').length).toBeGreaterThan(1);
    expect(screen.getByText(/g protein$/)).toBeInTheDocument();
  });

  it('Markup in a step: is displayed literally, never as HTML', async () => {
    const { record } = await seedPlan();
    const recipeId = record.plan.meals[0]!.recipeId;
    const text = record.text.recipes[recipeId]!;
    await savePlan({
      ...record,
      text: {
        ...record.text,
        recipes: {
          ...record.text.recipes,
          [recipeId]: { ...text, steps: { en: ['Stir <b>well</b>.'], fil: ['Haluin <b>mabuti</b>.'] } },
        },
      },
    });
    renderApp(`/meals/${recipeId}`);
    const steps = await screen.findByTestId('recipe-steps');
    expect(steps).toHaveTextContent('Stir <b>well</b>.');
    expect(steps.querySelector('b')).toBeNull();
  });
});

describe('Plan (meal-planning and food-prices specs)', () => {
  it('shows 7 days, the cost against the budget and a link to the grocery list', async () => {
    await seedPlan();
    renderApp('/plan');
    expect(await screen.findAllByTestId('plan-day')).toHaveLength(7);
    expect(screen.getByTestId('plan-cost')).toHaveTextContent(/About ₱[\d,.]+ of your ₱2,500 budget/);
    expect(screen.getByRole('link', { name: 'Open grocery list' })).toBeInTheDocument();
  });

  it('Budget below the cheapest plan: states the cheapest cost', async () => {
    await seedPlan({ budgetPhp: 200 });
    renderApp('/plan');
    expect(await screen.findByTestId('notice-below-cheapest')).toHaveTextContent(
      /The cheapest week Hinay can plan with the current recipes costs about ₱[\d,.]+/,
    );
  });

  it('Budget too low for protein: states the protein reached and an estimate or its absence', async () => {
    await seedPlan({
      goal: 'lose',
      sex: 'female',
      weightKg: 62,
      heightCm: 157,
      ageYears: 30,
      activity: 'light',
      budgetPhp: 1500,
    });
    renderApp('/plan');
    const notice = await screen.findByTestId('notice-shortfall');
    expect(notice).toHaveTextContent(/about \d+% of your protein target/);
    expect(notice.textContent).toMatch(/A weekly budget of about ₱|more than five times/);
  });

  it('Price raised mid-week: meals stay, the estimate updates and the plan notes it is over budget', async () => {
    const { record } = await seedPlan({ budgetPhp: 1500 });
    // Every unit of every ingredient becomes expensive, whichever unit the list would buy.
    for (const unit of Object.keys(record.prices)) await setPriceOverride(unit, 1_000_000);
    renderApp('/plan');
    expect(await screen.findByTestId('notice-over-budget')).toBeInTheDocument();
    expect((await getCurrentPlan(todayIso()))?.plan.meals).toEqual(record.plan.meals);
  });

  it('Regenerate: replaces the plan only after confirmation', async () => {
    const user = userEvent.setup();
    const { record } = await seedPlan();
    renderApp('/plan');
    await user.click(await screen.findByRole('button', { name: 'Make a new plan' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect((await getCurrentPlan(todayIso()))?.id).toBe(record.id);

    await user.click(screen.getByRole('button', { name: 'Make a new plan' }));
    await user.click(await screen.findByRole('button', { name: 'Replace plan' }));
    await waitFor(async () => expect((await getCurrentPlan(todayIso()))?.id).not.toBe(record.id), {
      timeout: 5000,
    });
    const next = (await getCurrentPlan(todayIso()))!;
    expect(next.plan.meals.map((m) => m.recipeId)).not.toEqual(record.plan.meals.map((m) => m.recipeId));
  });

  it('Content updated: an older plan is unchanged and the Plan section offers regeneration', async () => {
    const { record } = await seedPlan();
    await savePlan({ ...record, plan: { ...record.plan, contentVersion: 'older' } });
    renderApp('/plan');
    const notice = await screen.findByTestId('notice-outdated');
    expect(notice).toHaveTextContent('This plan was made with older recipes or prices.');
    expect(
      within(notice).getByRole('button', { name: 'Make a new plan with the latest' }),
    ).toBeInTheDocument();
  });
});

describe('Grocery list (grocery-list and food-prices specs)', () => {
  it('Viewing the total: an estimate with the price date and the user-priced count', async () => {
    const { record } = await seedPlan();
    await setPriceOverride(Object.keys(record.prices)[0]!, 5000);
    renderApp('/plan/groceries');
    const total = await screen.findByTestId('grocery-total');
    expect(total).toHaveTextContent(/^About ₱[\d,.]+/);
    expect(total).toHaveTextContent(/Prices as of \w+ \d+, \d{4}/);
    expect(total).toHaveTextContent(/1 item uses your own price/);
  });

  it('Old price data: the total carries a notice when a reference price is over 180 days old', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-08-01T09:00:00'));
    try {
      await seedPlan();
      renderApp('/plan/groceries');
      expect(await screen.findByTestId('stale-prices')).toHaveTextContent(
        'Prices may have changed since then.',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('Shopping offline: checked items stay checked; a new plan starts unchecked', async () => {
    const user = userEvent.setup();
    const { record } = await seedPlan();
    renderApp('/plan/groceries');
    const first = (await screen.findAllByTestId('grocery-line'))[0]!;
    await user.click(within(first).getByRole('checkbox'));
    await waitFor(async () => expect(Object.values(await getGroceryChecks(record.id))).toContain(true));
    expect(await getGroceryChecks('another-plan')).toEqual({});
  });

  it('Entering a price: saves the user price for that unit and updates the total', async () => {
    const user = userEvent.setup();
    await seedPlan();
    renderApp('/plan/groceries');
    const before = (await screen.findByTestId('grocery-total')).textContent;
    const line = (await screen.findAllByTestId('grocery-line'))[0]!;
    await user.click(within(line).getAllByRole('button', { name: 'Set price' })[0]!);
    const field = await screen.findByLabelText('Price you pay (₱)');
    await user.type(field, '1');
    await user.click(screen.getByRole('button', { name: 'Save price' }));
    await waitFor(async () => expect(await getPriceOverrides()).toHaveLength(1));
    expect((await getPriceOverrides())[0]!.centavos).toBe(100);
    await waitFor(() => expect(screen.getByTestId('grocery-total').textContent).not.toBe(before));
  });

  it('Sharing to a family member: falls back to copying plain text', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText } });
    await seedPlan();
    renderApp('/plan/groceries');
    await user.click(await screen.findByRole('button', { name: 'Share list' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text.startsWith('Hinay grocery list')).toBe(true);
    expect(text).toMatch(/^- .+: \d+ × .+ \(₱[\d,.]+\)$/m);
    expect(text).not.toMatch(/maintain|male|68|2,500/);
  });
});

describe('Settings pages', () => {
  it('Budget changed: asks to regenerate; declining keeps the plan and notes earlier settings', async () => {
    const user = userEvent.setup();
    const { record } = await seedPlan();
    const { router } = renderApp('/settings/profile');
    const budget = await screen.findByLabelText('Weekly food budget (₱)');
    await user.clear(budget);
    await user.type(budget, '1800');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await user.click(await screen.findByRole('button', { name: 'Keep my plan' }));
    expect((await getProfile())?.budgetPhp).toBe(1800);
    expect((await getCurrentPlan(todayIso()))?.id).toBe(record.id);
    await router.navigate('/plan');
    expect(await screen.findByTestId('notice-outdated')).toHaveTextContent(
      'This plan was made with your earlier settings.',
    );
  });

  it('Changing the answer later: an ineligible user who answers no gets targets and a plan', async () => {
    const user = userEvent.setup();
    const { saveProfile } = await import('@/data');
    await saveProfile({ ...PROFILE, eligibility: 'ineligible' });
    renderApp('/settings/profile');
    await user.click(await screen.findByRole('radio', { name: 'No' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(async () => expect(await getCurrentPlan(todayIso())).not.toBeNull(), { timeout: 5000 });
  });

  it('Viewing credits: lists every source with its retrieval date and names the license', async () => {
    renderApp('/settings/about-data');
    const sources = await screen.findByTestId('data-sources');
    await waitFor(() => expect(within(sources).getAllByRole('listitem')).toHaveLength(3));
    expect(sources).toHaveTextContent('FoodData Central');
    expect(sources).toHaveTextContent('Department of Agriculture');
    expect(sources).toHaveTextContent('Department of Trade and Industry');
    expect(sources).toHaveTextContent('Retrieved December 21, 2026');
    expect(screen.getByText(/CC BY-SA 4.0/)).toBeInTheDocument();
  });

  it('Clearing an override from the prices screen', async () => {
    const user = userEvent.setup();
    await setPriceOverride('egg-tray-30', 23_000);
    renderApp('/settings/prices');
    const row = await screen.findByTestId('price-override');
    expect(row).toHaveTextContent('Egg (tray of 30)');
    await user.click(within(row).getByRole('button', { name: 'Clear' }));
    await waitFor(async () => expect(await getPriceOverrides()).toEqual([]));
  });

  it('links to the meal-plan settings from the settings screen', async () => {
    renderApp('/settings');
    expect(await screen.findByRole('link', { name: 'Profile and budget' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Your prices' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About the data' })).toBeInTheDocument();
  });

  it('grocery checks set elsewhere are shown checked', async () => {
    const { record } = await seedPlan();
    const firstIngredient = Object.keys(record.text.ingredients)[0]!;
    await setGroceryCheck(record.id, firstIngredient, true);
    renderApp('/plan/groceries');
    await screen.findAllByTestId('grocery-line');
    await waitFor(() =>
      expect(screen.getAllByRole('checkbox').some((c) => (c as HTMLInputElement).checked)).toBe(true),
    );
  });
});
