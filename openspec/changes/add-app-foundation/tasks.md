# Tasks

Groups 2, 3 and 4 depend only on group 1 and can be built in parallel. Group 5 needs 2-4. Groups 6 and 7 need 5 and can run in parallel. Group 8 is integration only.

## 1. Repository scaffold, tooling and CI skeleton

- [x] 1.1 Scaffold Vite + React + TypeScript (strict) with pnpm and Node 22, using the folder layout from design.md decision 1. Verify `pnpm install && pnpm build` succeeds and `pnpm dev` serves a placeholder page.
- [x] 1.2 Configure ESLint (TypeScript, React hooks, jsx-a11y), Prettier and the `src/engine/**` import restrictions from design decision 2, plus a ban on `dangerouslySetInnerHTML`. Verify with a deliberately violating fixture file that `pnpm lint` fails, then remove the fixture.
- [x] 1.3 Set up Vitest with jsdom and fake-indexeddb, and Playwright with Chromium, WebKit and a 360x780 mobile project. Verify one trivial unit test and one trivial E2E test pass via `pnpm test` and `pnpm e2e`.
- [ ] 1.4 Add the GitHub Actions workflow running typecheck, lint, unit and E2E on pull requests and pushes, with actions pinned to commit SHAs, plus Dependabot for npm and Actions and a `pnpm audit --audit-level high` step. Verify the workflow passes on a test branch.
- [x] 1.5 Add `LICENSE` (AGPL-3.0-only), `content/LICENSE` (CC BY-SA 4.0), `README.md` (purpose, privacy promise, local setup), `CONTRIBUTING.md` (license per folder, DCO sign-off, content sourcing rules) and `CODE_OF_CONDUCT.md`. Verify the README setup commands work on a clean clone.
- [x] 1.6 Add `content/schema/` with a Zod stub schema for a content-collection manifest (country, locale, currency, source, lastUpdated, license), a placeholder `content/ph/manifest.json`, and a `pnpm validate:content` script wired into CI. Verify the CI step fails on an intentionally invalid manifest and passes on the real one.

## 2. Design system

- [x] 2.1 Define the design tokens as CSS variables for the dark and light themes and four accents (lime, mint, apricot, lavender), each with a dark value, a light value and an on-accent text color, per design decision 4. Add a unit test that computes WCAG contrast for every text/background and on-accent pair and fails below 4.5:1 (3:1 for non-text tokens).
- [x] 2.2 Implement theme and accent application via `data-theme` and `data-accent`, System mode following `prefers-color-scheme` live, and the pre-paint inline theme script with its CSP hash. Verify with Playwright: emulated light and dark schemes, a live scheme change, and no flash of the wrong theme on reload with a stored dark choice.
- [x] 2.3 Self-host one OFL variable font subset to Latin and Latin Extended-A in WOFF2, set the rem-based type scale and spacing, radius and motion tokens. Verify no font request goes to another origin and that ñ renders in the font.
- [x] 2.4 Build the base components (Button, IconButton, Card, Dialog, AlertDialog, Sheet, Switch, RadioGroup, Select, Toast) on Radix primitives, with 44 px minimum targets and visible 3:1 focus rings. Verify with Testing Library tests for keyboard operation and accessible names, plus a Playwright target-size check.
- [x] 2.5 Add the motion setup (LazyMotion + `m`) and a reduced-motion wrapper limiting transitions to fades of 150 ms or less, and gate CSS transitions behind `prefers-reduced-motion`. Verify with a Playwright test using `reducedMotion: 'reduce'` that section changes do not translate or scale.
- [x] 2.6 Document tokens, components and the one-primary-action rule in `docs/design-system.md`, and verify the doc's examples match the implemented token names.

## 3. Localization

- [x] 3.1 Configure i18next and react-i18next with `en` bundled, `fil` lazy-loaded, English fallback, and `<html lang>` synced to the language. Verify with unit tests that switching language updates rendered text without reload, that a missing `fil` key renders English, and that `lang` changes.
- [x] 3.2 Implement initial-language detection (Filipino if `fil` or `tl` ranks before `en` in `navigator.languages`, otherwise English) with an explicit choice overriding it. Verify with unit tests over several `navigator.languages` orders.
- [x] 3.3 Implement `src/lib/format.ts` for currency (₱, whole pesos without decimals, otherwise 2 decimals), numbers, dates and weekdays via Intl with `en-PH` and `fil-PH`, plus metric/imperial conversion with metric canonical storage. Verify with unit tests including "₱1,500", "₱42.50", the Filipino weekday name for 2026-12-21, and the 70 kg <-> 154 lb round trip.
- [x] 3.4 Add the `pnpm check:i18n` key-parity script, wire it into CI, and verify it fails when a key exists in only one language.
- [x] 3.5 Write `docs/translation.md` (Filipino register, allowed Taglish loanwords, how to add a language) and verify a new contributor can add a test language by following it without touching code.

## 4. Local data layer

- [x] 4.1 Create the Dexie database `forma` at schema version 1 with `meta` and `settings` tables and Zod Mini schemas, exposed only through repository functions in `src/data/`. Verify with unit tests that settings persist across database reopen and that a malformed settings row falls back to defaults while other data is kept.
- [x] 4.2 Build the migration harness (forward-only `upgrade` steps and fixture-based migration tests) and add a sample v1->v2 migration in tests only. Verify a migration test transforms the old fixture correctly, and that a throwing migration leaves the original data unchanged.
- [x] 4.3 Handle the "newer data, older app" case (`VersionError`) and "storage unavailable" (in-memory fallback plus banner state). Verify with unit tests simulating both conditions so the app never writes to newer-version data.
- [x] 4.4 Implement the persistent-storage request after welcome completion, storing the result in `meta`. Verify with unit tests for the granted, denied and unsupported cases.
- [x] 4.5 Expose `liveQuery`-based React hooks for settings and meta, and keep Zustand limited to ephemeral UI state. Verify with a component test that a settings change re-renders consumers without a manual refresh.

## 5. App shell, welcome and settings

- [x] 5.1 Implement routing with `createBrowserRouter`, `basename` from `BASE_URL`, lazy section routes (Today, Train, Meals, Plan, Progress, Settings), a not-found route, and the build step copying `index.html` to `404.html`. Verify with Playwright: reload on /plan stays on Plan, back navigation works, and an unknown path shows not-found with a "Back to Today" action.
- [x] 5.2 Build the responsive navigation (bottom bar under 768 px, side rail at 1024 px and up), with nav landmark semantics, `aria-current="page"`, visible labels, and focus moving to the section heading on navigation. Verify with Playwright at both widths and with a keyboard-only journey.
- [x] 5.3 Build the first-launch welcome screen (language choice, adults 18+ and not-medical-advice notice, one primary action) that is shown once only. Verify with Playwright on fresh and returning profiles.
- [x] 5.4 Build the empty states for all five sections (one-sentence explanation, at most one primary action) with English and Filipino copy. Verify with Playwright that each section renders its empty state in both languages.
- [x] 5.5 Build the settings screen with language, theme, accent, units, storage-protection status, backup and delete-data entries, reachable from every section. Verify with a Playwright journey changing each setting and confirming it persists after reload.
- [x] 5.6 Add axe checks for every route in both themes and both languages, and a 200%-text, 320 px-wide layout check, to the E2E suite. Verify there are zero serious or critical violations and no horizontal scroll.

## 6. Backup, restore and delete all data

- [x] 6.1 Implement the backup format and crypto per design decision 6 (header as AAD, PBKDF2-SHA-256 at 600k iterations, AES-GCM-256, optional gzip). Verify with unit tests: export/import round trip, a wrong passphrase fails, a tampered header fails, a non-Forma file is rejected, and the ciphertext contains no plaintext setting values.
- [x] 6.2 Build the export flow (passphrase at least 8 characters entered twice, unrecoverable-passphrase warning, progress indicator, Web Share with download fallback, `lastBackupAt` recorded). Verify with Playwright: mismatch and too-short errors, and a successful download with "last backup" updated in settings.
- [x] 6.3 Build the restore flow (file pick, replacement confirmation, passphrase, in-memory migration, single-transaction write). Verify with Playwright and unit tests: a successful restore, unchanged data after a wrong passphrase, and unchanged data after injecting a failing record mid-restore.
- [x] 6.4 Build delete-all-data (offer backup first, confirmation naming the consequence, close and delete the DB, clear the theme mirror and user caches, reload to welcome). Verify with Playwright that after deletion the welcome screen appears and IndexedDB holds no `forma` database, and that cancelling changes nothing.
- [x] 6.5 Measure PBKDF2 duration under Playwright 4x CPU throttling and record the result in `docs/backup-format.md` along with the file format spec. Verify the documented format matches a real exported file's header.

## 7. Offline PWA

- [x] 7.1 Configure vite-plugin-pwa (generateSW, `registerType: 'prompt'`, precache of shell, routes, font and icons, `navigateFallback`) and the manifest (name, icons including maskable, standalone, colors, scope and start_url at the base path), plus iOS meta tags and the Apple touch icon. Verify Lighthouse reports the app as installable.
- [x] 7.2 Verify the offline journey with Playwright: visit once, go offline, reload, then navigate every section and open settings, backup and delete-data screens successfully.
- [x] 7.3 Implement the update toast via `onNeedRefresh` (update now, or apply on next launch) with no forced reload. Verify with a Playwright test deploying two builds in sequence, and check that user settings survive the update.
- [x] 7.4 Implement install guidance (Chromium `beforeinstallprompt`, iOS Safari instructions sheet, 30-day dismissal, always available in settings). Verify with unit tests for the dismissal timing and Playwright for the settings entry.
- [x] 7.5 Add the meta CSP from design decision 10 and a Playwright check that all requests during first load target the app's own origin and no CSP violations are logged.

## 8. Performance gates, deploy and integration

- [x] 8.1 Add size-limit (initial JS 200 KB gzip or less, each route chunk 60 KB gzip or less) and Lighthouse CI (slow 4G, 4x CPU, Time to Interactive 4 s or less, PWA installable) to CI. Verify both gates pass, and fail when a large dependency is temporarily imported.
- [ ] 8.2 Add the GitHub Pages deploy job on `main`, gated on all checks. Verify the deployed site loads at the Pages URL, deep links work, and offline reload works on the deployed build.
- [ ] 8.3 Run the full integration pass on a real budget Android phone and an iPhone (install, offline, language switch, theme, backup on one device and restore on the other, delete all). Record the results and any issues in the pull request.
- [ ] 8.4 Run `openspec validate add-app-foundation --strict` and confirm every spec scenario is covered by at least one unit or E2E test, listing the mapping in the pull request.

## Workflow follow-up

- Archive the change after review once all tasks are complete.
- Start exploring the `add-vertical-slice` change (onboarding, plan engine, PH content) on top of this foundation.
