import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getCurrentPlan, getProfile, updateSettings } from '@/data';
import { todayIso } from '@/features/meal-plan/today';
import { freshApp, renderApp } from '@/test-utils/app';
import { useOnboardingDraft } from './store';

beforeEach(async () => {
  await freshApp();
  useOnboardingDraft.getState().reset();
});

async function next(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Next' }));
}

async function answerAll(user: ReturnType<typeof userEvent.setup>, options: { pregnant?: boolean } = {}) {
  await user.click(await screen.findByRole('radio', { name: 'Keep my weight' }));
  await next(user);
  await user.click(await screen.findByRole('radio', { name: 'Female' }));
  await user.type(screen.getByLabelText('Age (years)'), '30');
  await user.type(screen.getByLabelText('Height (cm)'), '160');
  await user.type(screen.getByLabelText('Weight (kg)'), '60');
  await next(user);
  await user.click(await screen.findByRole('radio', { name: /Lightly active/ }));
  await next(user);
  await user.click(await screen.findByRole('radio', { name: options.pregnant ? 'Yes' : 'No' }));
  await next(user);
  await user.type(await screen.findByLabelText('Weekly food budget (₱)'), '2000');
  await next(user);
  await user.click(await screen.findByRole('checkbox', { name: 'No pork' }));
  await next(user);
}

describe('onboarding (user-profile spec)', () => {
  it('Starting onboarding: Today offers one primary action that starts it', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');
    await user.click(await screen.findByRole('link', { name: 'Set up my meal plan' }));
    expect(router.state.location.pathname).toBe('/onboarding/goal');
    expect(await screen.findByText('Step 1 of 7')).toBeInTheDocument();
  });

  it('Completing onboarding: saves the profile and generates the first plan', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/onboarding/goal');
    await answerAll(user);
    expect(await screen.findByText('Check your answers')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Make my plan' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'), { timeout: 5000 });
    const profile = await getProfile();
    expect(profile).toMatchObject({
      goal: 'maintain',
      sex: 'female',
      ageYears: 30,
      budgetPhp: 2000,
      exclusions: ['no-pork'],
    });
    const record = await getCurrentPlan(todayIso());
    expect(record?.plan.startDate).toBe(todayIso());
    // The snapshot holds every recipe (with its text) the plan uses.
    for (const meal of record!.plan.meals) {
      expect(record!.catalog.recipes.some((r) => r.id === meal.recipeId)).toBe(true);
      expect(record!.text.recipes[meal.recipeId]).toBeDefined();
    }
    expect(
      await screen.findByRole('heading', { name: "Today's meals" }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it('Out-of-range values are explained next to the field and block the step', async () => {
    const user = userEvent.setup();
    renderApp('/onboarding/body');
    await user.click(await screen.findByRole('radio', { name: 'Male' }));
    await user.type(screen.getByLabelText('Age (years)'), '16');
    await next(user);
    expect(screen.getByLabelText('Age (years)')).toHaveAccessibleDescription(
      'Hinay is for adults aged 18 and over.',
    );
    expect(screen.getByText('Step 2 of 7')).toBeInTheDocument();
  });

  it('Out-of-range budget: 0 states the accepted range', async () => {
    const user = userEvent.setup();
    renderApp('/onboarding/budget');
    await user.type(await screen.findByLabelText('Weekly food budget (₱)'), '0');
    await next(user);
    expect(screen.getByText('Enter a number from 1 to 100000.')).toBeInTheDocument();
  });

  it('Imperial entry: asks for feet, inches and pounds', async () => {
    await updateSettings({ units: 'imperial' });
    renderApp('/onboarding/body');
    expect(await screen.findByLabelText('Height (feet)')).toBeInTheDocument();
    expect(screen.getByLabelText('and inches')).toBeInTheDocument();
    expect(screen.getByLabelText('Weight (lb)')).toBeInTheDocument();
  });

  it('Allergy disclaimer and exclusions are offered, with no allergy option', async () => {
    renderApp('/onboarding/exclusions');
    expect(await screen.findByTestId('allergy-disclaimer')).toHaveTextContent(
      "Hinay doesn't handle food allergies",
    );
    expect(screen.getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual([
      'No pork',
      'No beef',
      'No fish or seafood',
      'No meat or seafood (eggs and milk are fine)',
    ]);
  });

  it('Leaving onboarding part-way saves nothing, and Today offers onboarding again', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/onboarding/goal');
    await user.click(await screen.findByRole('radio', { name: 'Lose weight' }));
    await next(user);
    await router.navigate('/');
    expect(await screen.findByRole('link', { name: 'Set up my meal plan' })).toBeInTheDocument();
    expect(await getProfile()).toBeNull();
  });

  it('Ineligible user: no targets or plan, a recommendation, and the app stays usable', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/onboarding/goal');
    await answerAll(user, { pregnant: true });
    await user.click(await screen.findByRole('button', { name: 'Make my plan' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect((await getProfile())?.eligibility).toBe('ineligible');
    expect(await getCurrentPlan(todayIso())).toBeNull();
    expect(await screen.findByTestId('today-ineligible')).toHaveTextContent(
      'Please ask a health professional',
    );
    await router.navigate('/meals');
    expect(await screen.findByRole('heading', { name: 'Meals' })).toBeInTheDocument();
  });

  it('shows the ineligible notice as soon as the user answers yes', async () => {
    const user = userEvent.setup();
    renderApp('/onboarding/eligibility');
    await user.click(await screen.findByRole('radio', { name: 'Yes' }));
    expect(screen.getByTestId('ineligible-notice')).toHaveTextContent(
      'Please talk to a health professional first',
    );
  });
});
