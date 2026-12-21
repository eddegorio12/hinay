# Scenario-to-test map (task 9.3)

Every scenario in this change's specs and the test that covers it. Unit and component tests run with `pnpm test`; end-to-end tests with `pnpm e2e`.

| Spec | Scenario | Test |
|---|---|---|
| food-catalog | Valid ingredient | `content/schema/schemas.test.ts` › accepts a complete ingredient |
| food-catalog | Missing Filipino name | `content/schema/schemas.test.ts` › rejects a missing Filipino name; `scripts/validate-content.test.ts` › reports schema problems in data files |
| food-catalog | Unknown ingredient reference | `scripts/validate-content.test.ts` › names the recipe and the missing id |
| food-catalog | Coverage check | `scripts/validate-content.test.ts` › reports total coverage shortfalls; › reports coverage shortfalls under a single exclusion |
| food-catalog | Markup in a step | `src/features/meal-plan/screens.test.tsx` › Markup in a step |
| food-catalog | Version recorded | `src/engine/plan.test.ts` › New plan (contentVersion); `scripts/catalog.test.ts` › changes the content version |
| food-catalog | Viewing credits | `src/features/meal-plan/screens.test.tsx` › Viewing credits |
| food-catalog | Planning offline | `tests/e2e/meal-plan.spec.ts` › works offline: regenerate the plan with no network |
| food-prices | First plan with no user prices | `src/features/meal-plan/screens.test.tsx` › Viewing the total; `src/engine/prices.test.ts` › uses reference prices |
| food-prices | Override applies | `src/engine/prices.test.ts` › Override applies; `tests/e2e/meal-plan.spec.ts` (own price) |
| food-prices | Clearing an override | `src/engine/prices.test.ts` › Clearing an override; `src/features/meal-plan/screens.test.tsx` › Clearing an override from the prices screen |
| food-prices | Price raised mid-week | `src/features/meal-plan/screens.test.tsx` › Price raised mid-week |
| food-prices | Old price data | `src/features/meal-plan/screens.test.tsx` › Old price data |
| food-prices | Backup includes prices | `src/data/meal-plan-storage.test.tsx` › Backup includes the profile, plan, checks and prices |
| grocery-list | Shared ingredient | `src/engine/grocery.test.ts` › Shared ingredient |
| grocery-list | Rounding up | `src/engine/prices.test.ts` › Rounding up (both cases) |
| grocery-list | Part of a unit left over | `src/engine/prices.test.ts` › Part of a unit left over; `src/engine/grocery.test.ts` › Part of a unit left over |
| grocery-list | Viewing the total | `src/engine/grocery.test.ts` › Viewing the total; `src/features/meal-plan/screens.test.tsx` › Viewing the total |
| grocery-list | Shopping offline | `src/features/meal-plan/screens.test.tsx` › Shopping offline; `tests/e2e/meal-plan.spec.ts` (check-off survives reload) |
| grocery-list | New plan clears checks | `src/data/meal-plan-storage.test.tsx` › keeps checks per plan |
| grocery-list | Entering a price | `src/features/meal-plan/screens.test.tsx` › Entering a price |
| grocery-list | Sharing to a family member | `src/features/meal-plan/screens.test.tsx` › Sharing to a family member |
| meal-planning | New plan | `src/engine/plan.test.ts` › New plan |
| meal-planning | No pork | `src/engine/plan.test.ts` › No pork (and other exclusions); `src/engine/plan.grid.test.ts` |
| meal-planning | Too few recipes after exclusions | `src/engine/plan.test.ts` › Too few recipes after exclusions |
| meal-planning | Comfortable budget | `src/engine/plan.test.ts` › Comfortable budget; › Budget too low for protein (at the estimate) |
| meal-planning | Budget below the cheapest plan | `src/engine/plan.test.ts` › Budget below the cheapest plan; `src/features/meal-plan/screens.test.tsx` |
| meal-planning | Budget too low for protein | `src/engine/plan.test.ts` › Budget too low for protein; `src/features/meal-plan/screens.test.tsx` |
| meal-planning | Leftovers | `src/engine/plan.test.ts` › Leftovers; `src/engine/grocery.test.ts` › counts leftovers once |
| meal-planning | Same inputs | `src/engine/plan.test.ts` › Same inputs; `src/engine/plan.grid.test.ts` |
| meal-planning | Regenerate | `src/engine/plan.test.ts` › Regenerate; `src/features/meal-plan/screens.test.tsx` › Regenerate |
| meal-planning | Content updated | `src/features/meal-plan/screens.test.tsx` › Content updated |
| meal-planning | Asking why | `src/engine/plan.test.ts` › Asking why; `src/features/meal-plan/screens.test.tsx` › Asking why |
| meal-planning | Opening Today with a plan | `src/features/meal-plan/screens.test.tsx` › Opening Today with a plan |
| meal-planning | Plan has ended | `src/features/meal-plan/screens.test.tsx` › Plan has ended |
| meal-planning | Restore keeps the plan | `src/data/meal-plan-storage.test.tsx` › Backup includes the profile, plan, checks and prices |
| nutrition-targets | Weight-loss target | `src/engine/targets.test.ts` › Weight-loss target |
| nutrition-targets | Maintenance target | `src/engine/targets.test.ts` › Maintenance target |
| nutrition-targets | Prefer not to say | `src/engine/targets.test.ts` › Prefer not to say |
| nutrition-targets | Target raised to the floor | `src/engine/targets.test.ts` › Target raised to the floor |
| nutrition-targets | Protein for weight loss | `src/engine/targets.test.ts` › Protein for weight loss |
| nutrition-targets | Viewing why | `src/engine/targets.test.ts` › Viewing why; `src/features/meal-plan/screens.test.tsx` › Viewing why (targets) |
| nutrition-targets | Recomputing | `src/engine/targets.test.ts` › Recomputing |
| user-profile | Starting onboarding | `src/features/onboarding/OnboardingScreen.test.tsx` › Starting onboarding |
| user-profile | Completing onboarding | `src/features/onboarding/OnboardingScreen.test.tsx` › Completing onboarding; `tests/e2e/meal-plan.spec.ts` |
| user-profile | Leaving onboarding part-way | `src/features/onboarding/OnboardingScreen.test.tsx` › Leaving onboarding part-way |
| user-profile | Imperial entry | `src/features/onboarding/draft.test.ts` › stores 5 ft 4 in and 150 lb; `OnboardingScreen.test.tsx` › Imperial entry |
| user-profile | Out-of-range age | `src/features/onboarding/draft.test.ts` › Out-of-range age; `OnboardingScreen.test.tsx` |
| user-profile | Out-of-range budget | `src/features/onboarding/draft.test.ts` › Out-of-range budget; `OnboardingScreen.test.tsx` |
| user-profile | Choosing exclusions | `src/features/onboarding/OnboardingScreen.test.tsx` › Completing onboarding (saves `no-pork`) |
| user-profile | Allergy disclaimer | `src/features/onboarding/OnboardingScreen.test.tsx` › Allergy disclaimer |
| user-profile | Ineligible user | `src/features/onboarding/OnboardingScreen.test.tsx` › Ineligible user |
| user-profile | Changing the answer later | `src/features/meal-plan/screens.test.tsx` › Changing the answer later |
| user-profile | Budget changed | `src/features/meal-plan/screens.test.tsx` › Budget changed |
| user-profile | Declining regeneration | `src/features/meal-plan/screens.test.tsx` › Budget changed (declining keeps the plan and notes earlier settings) |
| user-profile | Backup includes the profile | `src/data/meal-plan-storage.test.tsx` › Backup includes the profile, plan, checks and prices |

Accessibility: `tests/e2e/a11y.spec.ts` › meal-plan screens with a plan (dark and light, Chromium, WebKit, mobile) checks onboarding, Today, Meals, a recipe, Plan, the grocery list, the settings pages and the "Why this?" sheet.
