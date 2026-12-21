# Design

## Context

See proposal.md (Why) for motivation and the six capability specs for required behavior. What exists from `add-app-foundation`:

- `src/engine/` is empty (`ENGINE_VERSION = 0`) and lint-fenced: no React, Dexie, i18next or DOM. The current time and any randomness must be passed in.
- `src/data/migrations.ts` holds an append-only `SCHEMA_VERSIONS` list (version 1: `meta`, `settings`). The same `migrate` transform upgrades the on-disk database and older backups in memory. Every repository read is validated with Zod Mini.
- `content/ph/manifest.json` and `content/schema/manifest.ts` exist, and `scripts/validate-content.ts` runs in CI.
- Bundle budgets: 200 KB gzip initial JS and 60 KB gzip per lazy chunk.
- The Today, Train, Meals, Plan and Progress routes are lazy-loaded section modules with empty states.

## Goals / Non-Goals

**Goals:**
- Keep the engine a pure function of its inputs, so plans are reproducible, testable from fixtures and explainable.
- Make a stored plan self-contained, so content and price updates never change a plan the user already has.
- Keep the collection small enough to precache and load as one lazy chunk.

**Non-Goals:**
- Optimal planning. A good plan, explained honestly, beats an optimal one nobody can explain.
- A general recipe-authoring tool. Contributors edit JSON files, and CI validates them.
- Plan history screens. Old plans are kept, but no UI lists them yet.

## Decisions

### 1. Content as JSON validated at build time, loaded as one lazy chunk

```
content/
+-- schema/   manifest.ts, ingredient.ts, recipe.ts, price.ts  (Zod)
+-- ph/
    +-- manifest.json     (+ sources[], lastUpdated)
    +-- ingredients.json  id, names{en,fil}, per100g{kcal,protein,carbs,fat},
    |                     category, tags[pork|beef|meat|seafood],
    |                     units[{id, names, grams, pieces?}], nutritionSource
    +-- recipes.json      id, names{en,fil}, steps{en[],fil[]}, slot
    |                     breakfast|main, servings, ingredients[{id, grams}], credit
    +-- prices.json       [{unitId, php, observed, sourceId}]
```

- A small Vite plugin (`virtual:catalog`) reads the files, validates them with the full Zod schemas, adds derived fields (recipe nutrition per serving, diet tags rolled up from ingredients), and emits one module. The plugin computes `contentVersion` as a short SHA-256 hash of the normalized files, so contributors can't forget to bump it. `manifest.lastUpdated` stays a human-maintained date.
- The app imports `virtual:catalog` dynamically from the Meals, Plan and onboarding routes. The service worker precaches it with the other route chunks, which makes it work offline.
- Recipe and ingredient text lives in the content files in both languages, not in `locales/`. Content keeps its own license (CC BY-SA), contributors can edit one file per recipe change, and `validate-content` enforces the Filipino text instead of the i18n parity script.
- Estimated size: about 30 recipes and 60 ingredients in two languages come to roughly 60-90 KB raw, or 12-20 KB gzip, well under the 60 KB lazy-chunk budget.

*Alternative:* store the catalog in IndexedDB on first run. That's extra code and a sync problem with no benefit, because the precache already makes it available offline.

### 2. Engine modules and data flow

```
src/engine/
+-- types.ts      Profile, Targets, Catalog, PriceTable, Plan, GroceryList, Reason
+-- random.ts     seeded PRNG (mulberry32), deterministic tie-breaks
+-- targets.ts    computeTargets(profile)                 -> Targets
+-- prices.ts     effectivePrices(reference, overrides)   -> PriceTable
+-- basket.ts     cheapestUnits(needGrams, units, prices) -> purchase lines
+-- plan.ts       planWeek(input)                         -> PlanResult
+-- grocery.ts    buildGroceryList(plan, catalog, prices) -> GroceryList
+-- index.ts      ENGINE_VERSION = 1, public exports
```

`planWeek` input: `{ profile, targets, catalog, prices, startDate, seed, budgetPhp }`. `startDate` is an ISO date chosen by the caller. The engine never reads the clock.

### 3. Reasons are codes, not sentences

The engine cannot depend on i18next, so each reason is `{ code: 'shares-ingredient', params: { ingredientId: 'egg' } }`. The UI maps codes to translated messages (`locales/*/reasons.json`) and resolves ids to names from the catalog. Tests assert on codes, which keeps them independent of wording. The i18n parity script covers the reason messages too.

### 4. Planning algorithm: scored greedy pass, rice as the energy lever, then repair

```
for day in 1..7, slot in [breakfast, lunch, dinner]:
    if slot == lunch and yesterday's dinner was cooked double:
        place leftovers; continue
    candidates = recipes(slot) - excluded - used on 2 days already
    for each candidate c:
        marginal = basketCost(basket + c) - basketCost(basket)    (unit-rounded)
        score = w1 * proteinFit + w2 * energyFit
              - w3 * marginal / remainingBudgetShare
              + w4 * (leftover potential, dinner only)
    pick max score (seeded tie-break); record reasons from the top terms
then per day: choose rice portion per meal (0.5-2 cups cooked, in 0.5 steps)
    so daily energy lands closest to the target
repair: while cost > budget:
    swap the pick with the largest (cost saved / nutrition lost) ratio
    for the cheapest eligible alternative; if no swap helps, stop
```

- **Marginal basket cost** gives the reuse bonus without extra code. A recipe that uses the remaining 21 eggs of an already-bought tray adds almost nothing to the cost, and the reason code `shares-ingredient` comes straight from that term.
- **Rice** is cheap and dense in energy, so adjusting it per day closes most of the energy gap without changing recipes. That keeps plans familiar: "kanin + ulam".
- **Estimated budget needed** (shortfall messages): binary-search the budget, between the cheapest plan's cost and 5 times the user's budget, running the planner with the same seed until the aims are met. That's at most about 12 runs. The result is rounded up to the nearest ₱50 and reported as approximate.
- **Cheapest possible plan**: the planner with weights that score cost only. Its cost is the floor used in the "Budget below the cheapest plan" scenario.
- **Weights** are constants in `plan.ts`, tuned against fixture profiles (decision 9) and versioned by `ENGINE_VERSION`.
- **Performance:** 21 slots times 30 candidates, with basket costing over about 60 ingredients, takes milliseconds. Even with the budget search it stays well under 100 ms with a 4x CPU slowdown, so it runs on the main thread. Moving it to a worker is cheap later, because the engine is pure.

*Alternatives:* integer linear programming (optimal, but needs a solver dependency and has no natural "why"), or random sampling plus scoring (simple, but noisier and harder to explain). Rejected for this slice.

### 5. Plans are stored as self-contained snapshots

A plan row stores `{ id, createdAt, startDate, seed, engineVersion, contentVersion, budgetPhp, profileSnapshot, targets, meals[21], recipeSnapshots{}, priceSnapshot, costPhp, shortfall?, reasons }`. `recipeSnapshots` contains only the recipes and ingredient data the plan uses, which comes to about 5-10 KB. That's why "Stored plans are stable" holds even if a later collection removes or edits a recipe.

The **grocery list is derived**, not stored. It's computed from the plan snapshot and the *current* effective prices on each render. That gives the specified behavior: price changes update the estimate right away while the meals stay the same. Check-offs are stored separately, keyed by plan and ingredient.

"Plan made with earlier settings or data" is detected by comparing `profileSnapshot`, `contentVersion` and `engineVersion` with the current values.

### 6. Storage schema version 2

| Table | Key | Contents |
|---|---|---|
| `profile` | `id` (single row `'profile'`) | goal, sex, ageYears, heightCm, weightKg, activity, budgetPhp, householdSize, exclusions[], eligibility, completedAt, updatedAt |
| `plans` | `id`, index `startDate` | snapshot from decision 5 |
| `groceryChecks` | `id` (`planId:ingredientId`), index `planId` | planId, ingredientId, checked, updatedAt |
| `priceOverrides` | `unit` | centavos, updatedAt |

- Append `{ version: 2, stores: { profile, plans, groceryChecks, priceOverrides } }` to `SCHEMA_VERSIONS`. The migration from 1 to 2 only adds tables. Its fixture test checks that a version-1 backup restores into version 2 with empty new tables.
- Each table gets a Zod Mini validator in `recordValidators`, so reads and restores validate it automatically. The existing backup and delete-all code iterate over `TABLE_NAMES`, so they need no changes beyond the new entries.
- The current plan is the one with the latest `startDate` whose 7 days include today, or the most recent one if none do. Old plans are kept. They're small and will feed Progress later.
- Age is stored as entered, with the entry date. Computing it from a birth date would ask for more personal data than the slice needs.

### 7. Screens and routes

```
/onboarding/:step   goal -> body -> activity -> eligibility -> budget+household
                    -> exclusions -> review   (state in Zustand until confirm)
/                   Today: today's 3 meals, rice portions, energy/protein bars
/meals, /meals/:id  week's recipes; recipe detail with steps and nutrition
/plan               7-day view, cost vs. budget, shortfall card, regenerate
/plan/groceries     grouped list, check-off, price entry sheet, share
/settings/profile, /settings/prices, /settings/about-data
```

- Onboarding state stays in a Zustand store until "Confirm", and only then is the profile written. That's how "leaving part-way saves nothing" is met.
- "Why this?" uses the existing Sheet component and renders reason codes through i18n.
- The grocery list is shared as plain text through the Web Share API's `text` field, with clipboard copy as the fallback. The text comes from the list only, never from the profile.

### 8. Money and quantities

- All PHP amounts in the engine are integer centavos, which avoids floating-point drift in totals. Display goes through the existing `format.ts` currency formatter.
- All quantities in the engine are grams (or pieces for count units, converted through `unit.grams`). Imperial units apply only to body measurements at input and display. Food quantities stay metric, which is how Philippine markets sell.

### 9. Testing strategy

- **Engine, unit tests with fixtures:** each spec scenario with numbers (targets, rounding, cheapest units, exclusions, leftovers, determinism) becomes a test. Plus a property test over a grid of fixture profiles (3 goals, 2 sexes, 3 budgets, each single exclusion) that asserts the invariants: exclusions are never violated, at most 2 days per recipe, cost at or below budget unless below the floor, and identical output for an identical seed.
- **Content:** `validate-content` grows schema, reference and coverage checks, each with a failing-fixture test.
- **E2E:** onboarding to plan to grocery list to price override to offline regeneration, in both languages. Axe checks run on the new routes in both themes.

## Risks / Trade-offs

- [Reference prices go stale, or don't fit regions outside NCR] → Every estimate is labeled "About", the price date is always shown, there's a notice after 180 days, and price entry is one tap away from each grocery line. Prices get refreshed in later content updates.
- [Price source terms may not allow redistribution under CC BY-SA] → The spike (task 1) checks the terms before any price is committed. Fallback: prices the contributors observe themselves, with source "community observation" and a date.
- [Nutrition values for Filipino dishes are approximate] → Recipe nutrition is computed from ingredient values in the cited food composition source, not invented per dish. Every target and meal says it's an estimate.
- [Mifflin-St Jeor may misestimate for some populations] → It's the mainstream, documented choice. The reasons name it, targets are labeled as estimates, and the safety floors bound the harm.
- [Greedy planning may miss a better plan] → The spec only promises what the engine can check. The fixture grid catches regressions, and weight changes bump `ENGINE_VERSION`.
- [Filipino translation of 30 recipes is real work] → Recipes use common names already familiar in Filipino (adobong manok, ginisang monggo). Native-speaker review is tracked like the foundation's translation review.
- [Health and safety perception] → Adults only, an eligibility gate, energy floors, no medical claims, and a clear allergy disclaimer.

## Migration Plan

The database goes from schema version 1 to 2, adding tables only. Existing users (testers of the foundation build) keep their settings, and backups made on version 1 restore into version 2. Rollback: an older build that meets a version-2 database shows the existing "please update" screen without touching the data, which is the foundation's newer-data rule. Deployment follows the foundation's process (CI, then GitHub Pages, then the update prompt).

## Open Questions

- Exact scoring weights and the rice portion step. These are tuned during implementation against the fixture grid, without changing specs or tasks.
- Which food composition source (for example the Philippine Food Composition Tables) and which retail price source to cite. Tasks 1.1 and 1.2 decide them before the content is written. Either choice fits the schemas above.
- Final recipe list. Contributors pick within the coverage rules in the `food-catalog` spec.
