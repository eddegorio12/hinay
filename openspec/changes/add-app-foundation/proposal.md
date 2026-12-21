# Proposal

## Why

Hinay is a free, open-source, offline-first fitness, nutrition and grocery planner, launching first in the Philippines in English and Filipino. Before any planning features exist, the project needs a foundation that already guarantees the product's non-negotiables: it works offline, keeps personal data on the device, can be backed up and erased, is accessible, is translated, and stays fast on low-end Android phones on prepaid data. Building these guarantees in first means later feature work (starting with the vertical-slice change that follows) inherits them instead of retrofitting them.

## What Changes

- Create the application: a React + TypeScript progressive web app built with Vite, deployable to GitHub Pages at no cost.
- Add the app shell with five primary sections (Today, Train, Meals, Plan, Progress), bottom navigation, deep-linkable routes and purposeful empty states.
- Add a design system: color, type, spacing, radius and motion tokens for dark and light themes, an accent choice, reduced-motion support and a small set of accessible base components.
- Add localization for English (`en`) and Filipino (`fil`), with locale-aware formatting of numbers, Philippine peso amounts, dates and measurement units.
- Add on-device storage with a versioned schema and forward-only migrations, and request persistent storage from the browser.
- Add data ownership controls: passphrase-encrypted backup export, restore, and delete-all-data.
- Add offline support: installable manifest, precached app shell, offline launch and a user-controlled update prompt.
- Add repository and quality foundations: AGPL-3.0 license for code, CC BY-SA 4.0 license for the `content/` collections, contribution guide, a validated content-collection schema stub, and CI gates for type-checking, unit tests, end-to-end smoke tests, automated accessibility checks and a JavaScript bundle-size budget.
- Establish an architectural boundary: the future planning engine lives in a pure TypeScript module with no dependency on UI or storage code, enforced by lint rules.

Out of scope for this change (covered by the vertical-slice change or later): onboarding questions, the planning engine, workouts, recipes, groceries, pantry, Fix My Week, progress tracking, any AI or machine-learning feature, accounts or sync, and native app-store packaging.

## Capabilities

### New Capabilities

- `app-shell`: Primary navigation between the five sections, routing, first-launch state, empty states and the adult-audience notice.
- `design-system`: Visual tokens, dark and light themes, accent colors, typography scale, motion and reduced-motion behavior, contrast and touch-target rules.
- `localization`: Language selection between English and Filipino, translated interface text, fallback behavior and locale-aware formatting of currency, numbers, dates and units.
- `local-storage`: On-device persistence of user data, schema versioning and migrations, persistent-storage requests and storage-health messaging.
- `data-backup`: Encrypted backup export, backup restore with validation, and permanent deletion of all user data.
- `offline-pwa`: Installability, offline launch, caching of application assets and the application update flow.

### Modified Capabilities

None. This is the project's first change.

## Impact

- **New codebase**: Vite + React + TypeScript application at the repository root, with `src/` for the app, `src/engine/` reserved for the pure planning engine, `content/` for community data collections and `locales/` for translations.
- **Dependencies (all free and open source)**: React, React Router, Tailwind CSS, Radix UI primitives, Lucide icons, Motion, Zustand, Dexie, i18next, Zod, vite-plugin-pwa (Workbox); development: Vitest, Testing Library, Playwright, axe-core, ESLint, Prettier, size-limit.
- **Infrastructure**: a public GitHub repository, GitHub Actions for CI and GitHub Pages for hosting. No backend, database service or paid API.
- **Data**: all user data stays on the device. No analytics, trackers or network calls containing personal data.
- **Licensing**: dual licensing (code under AGPL-3.0, content under CC BY-SA 4.0) affects all future contributions.
