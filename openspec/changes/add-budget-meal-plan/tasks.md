# Tasks

Group 1 comes first. Groups 2, 3 and 4 depend only on group 1 and can be built in parallel. Group 5 needs 3 and 4. Group 6 needs 2-5. Groups 7 and 8 need 6 and can run in parallel. Group 9 is integration only.

## 1. Sources and content schemas

- [ ] 1.1 Spike the public Philippine retail price sources: record their format, update frequency, regional coverage and terms of reuse in `docs/content-sources.md`. Then choose the reference price source, or the community-observation fallback from design.md Risks. Verify the doc names the chosen source and quotes the terms that allow CC BY-SA redistribution, or states why the fallback was chosen.
- [x] 1.2 Choose the food composition source for ingredient nutrition and record its citation and terms in `docs/content-sources.md`. Verify the doc lists the source, version and retrieval date.
- [ ] 1.3 Add Zod schemas `content/schema/ingredient.ts`, `recipe.ts` and `price.ts`, and extend the manifest per design decision 1 and the `food-catalog` spec. Verify with valid and invalid fixture tests, including a missing Filipino name, an unknown ingredient reference and a price without a source.
- [ ] 1.4 Extend `scripts/validate-content.ts` with cross-file checks: references resolve, every unit has a price, and the coverage counts from the `food-catalog` spec hold. Verify with fixture tests that each check fails with a message naming the entry, and that `pnpm validate:content` runs in CI.

## 2. Philippines collection and catalog module

- [ ] 2.1 Add the `virtual:catalog` Vite plugin: it validates the content files, derives per-serving nutrition and rolled-up diet tags, computes `contentVersion` from a hash of the normalized files, and emits one module. Verify with unit tests that changing any content byte changes the version and that invalid content fails the build.
- [ ] 2.2 Write `content/ph/ingredients.json`: about 60 ingredients with English and Filipino names, nutrition from the 1.2 source, categories, diet tags and purchasable units. Verify `pnpm validate:content` passes.
- [ ] 2.3 Write `content/ph/recipes.json`: at least 8 breakfasts and 22 main dishes with English and Filipino names and steps, servings and credits. Verify that `pnpm validate:content` passes, including the coverage rule for each single exclusion.
- [ ] 2.4 Write `content/ph/prices.json` from the 1.1 source, with observed dates and source ids, and update `manifest.json` sources and `lastUpdated`. Verify every unit has a price and validation passes.
- [ ] 2.5 Load the catalog as a lazy import from the Meals, Plan and onboarding routes and make sure it's precached. Verify `pnpm build` keeps the catalog chunk under the 60 KB gzip budget, and that a Playwright test loads it offline after one online visit.
- [ ] 2.6 Get a native-speaker review of the Filipino recipe and ingredient text, using `docs/translation.md`. Verify review notes are recorded in the pull request and the fixes are applied.

## 3. Engine

- [ ] 3.1 Add `src/engine/types.ts`, `random.ts` (seeded PRNG) and reason codes, and set `ENGINE_VERSION = 1`. Verify with a unit test that the same seed yields the same sequence, and that `pnpm lint` still enforces the engine boundary.
- [ ] 3.2 Implement `computeTargets` per the `nutrition-targets` spec: Mifflin-St Jeor, activity factors, goal adjustment, the "prefer not to say" midpoint, floors, protein, rounding and reasons. Verify every numbered spec scenario as a unit test, plus a test that identical input gives an identical result.
- [ ] 3.3 Implement `effectivePrices` and `cheapestUnits` with integer centavos. Verify unit tests for override precedence, clearing an override, the eggs piece-versus-tray scenario and the cabbage leftover scenario.
- [ ] 3.4 Implement `planWeek`: the scored greedy pass with marginal basket cost, exclusions, the 2-day variety limit with the low-variety fallback, leftovers, rice portions, the repair pass and reasons. Verify unit tests for every `meal-planning` scenario that doesn't involve the UI.
- [ ] 3.5 Add the cheapest-possible plan and the estimated-budget search to `planWeek` results (shortfall, cheapest cost, estimated budget needed). Verify unit tests for the "Budget too low for protein" and "Budget below the cheapest plan" scenarios.
- [ ] 3.6 Implement `buildGroceryList`: merge ingredients, count leftovers once, group by category, compute the estimated total, the oldest price date and the count of user-priced lines. Verify unit tests for the shared-ingredient, leftovers and total scenarios.
- [ ] 3.7 Add the property test over the fixture grid (goals x sexes x budgets x single exclusions) from design decision 9. Verify the invariants hold, and that planning one week takes under 100 ms in the test environment (the budget search included).

## 4. Storage

- [ ] 4.1 Add Zod Mini schemas and validators for `profile`, `plans`, `groceryChecks` and `priceOverrides` to `src/data/schemas.ts` and `recordValidators`. Verify invalid records fall back and log a diagnostic, using the existing test pattern.
- [ ] 4.2 Append schema version 2 to `SCHEMA_VERSIONS`. Verify with a fixture test that a version-1 database and a version-1 backup both upgrade to version 2 with settings intact and the new tables empty.
- [ ] 4.3 Add repositories and `liveQuery` hooks for the profile, the current plan (per design decision 6), grocery checks and price overrides. Verify repository unit tests, including selecting the current plan across date boundaries.
- [ ] 4.4 Verify that backup, restore and delete-all cover the new tables, by extending the backup round-trip and delete-all tests with a profile, a plan, checks and overrides.

## 5. Onboarding and profile

- [ ] 5.1 Build the `/onboarding/:step` flow with a Zustand draft store: goal, body (with the unit system), activity, eligibility, budget and household, exclusions with the allergy disclaimer, review. The profile is saved only on confirm. Verify component tests for the validation ranges and for the "leaving part-way" scenario.
- [ ] 5.2 Add the ineligible path: no targets or plan, a recommendation to consult a professional, and the rest of the app still usable. Verify with a component test and the "Changing the answer later" scenario.
- [ ] 5.3 On confirm, compute targets, generate the first plan with a fresh seed and today's date, and store the plan snapshot. Verify with an integration test (fake-indexeddb) that onboarding leaves a profile and a plan whose snapshot contains every recipe it uses.
- [ ] 5.4 Add the `/settings/profile` editor, which asks to regenerate after a plan-affecting change, plus the "made with earlier settings" note when the user declines. Verify component tests for both "Editing the profile" scenarios.
- [ ] 5.5 Add `en` and `fil` strings for onboarding, the profile and the target reasons. Verify `pnpm check:i18n` passes.

## 6. Plan in Today, Meals and Plan

- [ ] 6.1 Today: the start-onboarding empty state, today's three meals with rice portions, energy and protein against the targets, and the "plan the next week" state after the plan ends. Verify component tests for each `meal-planning` and `user-profile` scenario about Today.
- [ ] 6.2 Meals: the week's recipe list and the `/meals/:id` detail with ingredients, steps, servings and nutrition per person, all rendered as plain text. Verify component tests, including the "Markup in a step" scenario.
- [ ] 6.3 Plan: the 7-day view, cost against budget, shortfall and cheapest-plan cards, the over-budget note after a price change, the stale-data and earlier-settings notes, and regenerate with confirmation. Verify component tests for each related scenario.
- [ ] 6.4 Add the "Why this?" sheet for meals and targets, rendering reason codes through i18n. Verify that every reason code has `en` and `fil` messages (the parity check) and that a component test shows a specific reason.
- [ ] 6.5 Add `en` and `fil` strings for Today, Meals and Plan. Verify `pnpm check:i18n` passes and axe reports no serious or critical issues on these routes in both themes.

## 7. Grocery list and prices

- [ ] 7.1 Build `/plan/groceries`: grouped lines with the needed amount against the amount bought, leftover notes, the estimated total, the price date, the user-priced count and the stale notice. Verify component tests for the `grocery-list` total scenario and the `food-prices` stale scenario.
- [ ] 7.2 Add check-off saved per plan, cleared for a new plan. Verify component tests for both "Checking off items" scenarios.
- [ ] 7.3 Add the price-entry sheet on each line, plus `/settings/prices` to view, change and clear overrides. Verify component tests for the "Entering a price", "Override applies" and "Clearing an override" scenarios.
- [ ] 7.4 Add plain-text sharing through the Web Share API with clipboard as the fallback. Verify a unit test that the text contains only names, quantities and prices, and a Playwright test of the clipboard fallback.

## 8. Settings additions

- [ ] 8.1 Add `/settings/about-data`, listing the collection's sources with retrieval dates and the CC BY-SA 4.0 license. Verify a component test for the "Viewing credits" scenario.
- [ ] 8.2 Link profile, prices and about-data from the settings screen, with `en` and `fil` strings. Verify `pnpm check:i18n` and axe on the settings routes.

## 9. Integration

- [ ] 9.1 Write a Playwright journey in `en` and `fil`, on a 360x780 viewport in Chromium and WebKit: welcome, onboarding, plan, recipe, grocery list, price override, then going offline and regenerating, with the plan still present after a reload. Verify it passes in CI.
- [ ] 9.2 Verify the bundle gate passes (initial JS at most 200 KB gzip, each lazy chunk at most 60 KB gzip) and that the performance test still meets the 4 s slow-4G budget with the catalog loaded.
- [ ] 9.3 Run `openspec validate add-budget-meal-plan --strict` and map every spec scenario to at least one test, listing the mapping in the pull request.

## Workflow follow-up

- Archive `add-app-foundation` before archiving this change, so `openspec/specs/` holds the foundation capabilities first.
- Archive this change after review, and verify the six new capabilities appear under `openspec/specs/`.
