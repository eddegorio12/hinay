# Proposal

## Why

The foundation gives Hinay an offline, private, translated shell with nothing to plan in it yet. This change delivers the first end-to-end user outcome and the core promise of the product in the Philippines: answer a few questions, get a week of familiar Filipino meals that fits a weekly peso budget, and leave with a grocery list and an honest estimated total. It is the vertical slice that proves the engine boundary, the content collection, the storage layer and the screens work together.

## What Changes

- Add onboarding that collects a profile: goal (lose, maintain or gain weight), sex, age, height, weight, activity level, weekly food budget in PHP, household size and dietary exclusions (no pork, no beef, no seafood, vegetarian-leaning). Allergy handling is out of scope.
- Add an eligibility check: adults only, and no targets for users who report pregnancy or a medical condition affecting diet; they are pointed to a health professional instead.
- Add daily energy and protein targets computed by the pure engine, with safety floors and a capped rate of weight change, each target carrying plain-language reasons.
- Add weekly meal planning: 3 slots per day (breakfast, lunch, dinner) with rice as a side, chosen deterministically from a seed so the same inputs give the same plan. Every pick has a "Why this?" explanation. When the budget cannot meet the targets, the plan says so honestly and shows how close it gets.
- Add a grocery list that combines the week's ingredients into purchasable units (for example one tray of eggs, one bundle of kangkong) with an estimated PHP total and the date of the price data.
- Add hybrid prices: sourced, dated reference prices ship in the Philippines content collection; users can override any item's price on their device, and overrides feed later plans and lists.
- Populate the Philippines content collection (CC BY-SA 4.0): about 30 recipes (about 8 breakfasts, 22 ulam) built from about 60 ingredients, with nutrition per 100 g, purchase units, reference prices, English and Filipino names, and sources. CI validates it.
- Replace the empty states of Today, Meals and Plan once a plan exists. Train and Progress keep their empty states.

Out of scope: merienda and snacks, allergies, recipe swapping by hand, pantry tracking, Fix My Week, workouts, progress tracking, live or crowd-sourced price feeds, collections for other countries, and any AI feature.

## Capabilities

### New Capabilities

- `user-profile`: Onboarding questions, eligibility checks, editing the profile later, and how profile changes affect the current plan.
- `nutrition-targets`: Daily energy and protein targets from the profile, safety floors, the maximum rate of change, and the reasons shown for each target.
- `meal-planning`: Generating, storing and regenerating a 7-day plan within a budget; determinism; dietary exclusions; budget-shortfall honesty; "Why this?"; how the plan appears in Today, Meals and Plan.
- `grocery-list`: Turning a plan into purchasable quantities, the estimated total, the price-date disclosure and checking items off.
- `food-prices`: Reference prices from the content collection, user price overrides kept on the device, and which price applies.
- `food-catalog`: The Philippines collection of ingredients and recipes, its validation, attribution, translations and versioning.

### Modified Capabilities

None. The foundation's requirements (empty states when a section has no content; backup, restore and delete covering all user data) already cover the new data and screens unchanged.

## Impact

- **Engine (`src/engine/`)**: first real code: `computeTargets`, `planWeek`, `buildGroceryList`, all pure, seeded and versioned through `ENGINE_VERSION`.
- **Data (`src/data/`)**: schema version 2 with new tables for the profile, plans, grocery check-offs and price overrides, plus a migration with a fixture test. The backup payload grows to include them.
- **Content (`content/ph/`, `content/schema/`)**: ingredients, recipes and prices files with Zod schemas and source requirements. The bundle and lazy-chunk budgets apply to the loaded catalog.
- **Features and screens**: new `features/onboarding`, `features/meal-plan`, `features/groceries`; Today, Meals and Plan get real content; profile and prices appear in settings.
- **Locales**: new interface namespaces in `en` and `fil`. Recipe and ingredient names and steps live in the content collection in both languages, not in `locales/`.
- **Dependencies**: none new expected.
- **Prerequisite work**: a spike on the public Philippine retail price sources (format, terms, coverage) before `prices.json` is written, and a chosen food composition source for nutrition values.
