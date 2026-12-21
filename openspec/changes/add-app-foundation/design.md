# Design

## Context

The repository is empty; this change creates the codebase. See proposal.md (Why) for motivation and the six capability specs for required behavior. Constraints that shape every decision below:

- **Zero running cost.** Static hosting on GitHub Pages, no backend, no paid service. GitHub Pages cannot set HTTP response headers and serves the site from a sub-path (`/<repo>/`) unless a custom domain is added.
- **Target device.** Budget Android phones (2-4 GB RAM, mid-range CPU) on prepaid mobile data, plus iPhone Safari and desktop browsers.
- **Safari storage behavior.** Safari may delete script-writable storage for sites not used for 7 days when not installed to the home screen. Installed web apps are treated separately.
- **Public contributors.** The code must be approachable: mainstream tools, few concepts, strong automated checks.
- **Next change.** The vertical slice (onboarding, plan engine, PH content) builds directly on this foundation. Decisions here must not need reversal for it.

## Goals / Non-Goals

**Goals:**
- A project skeleton in which offline use, privacy, accessibility, translation and performance are enforced automatically in CI, not by reviewer vigilance.
- A storage and backup layer the slice can extend by adding tables and migrations only.
- A protected boundary for the future planning engine, so it stays pure, deterministic and unit-testable.

**Non-Goals:**
- Any planning, fitness or nutrition logic, onboarding questions or real content.
- Sync, accounts, push notifications, native packaging (Capacitor), or machine-learning runtimes.
- A full component library; only the components the foundation screens need.

## Decisions

### 1. Single Vite application, not a monorepo

```
/
+-- src/
|   +-- app/          routes, layout, providers, error boundaries
|   +-- features/     settings, backup, welcome (one folder per feature)
|   +-- ui/           design-system components and tokens
|   +-- data/         Dexie database, schemas, migrations, repositories
|   +-- engine/       PURE TypeScript: no React, no Dexie, no DOM (empty now)
|   +-- lib/          i18n setup, formatting, crypto, small utilities
+-- locales/          en/*.json, fil/*.json
+-- content/          community collections (CC BY-SA 4.0)
|   +-- schema/       Zod schemas for content files
|   +-- ph/           Philippines collection (placeholder in this change)
+-- tests/e2e/        Playwright journeys
+-- scripts/          content validation, i18n key parity
```

*Alternative:* a pnpm workspace with `packages/engine`, `packages/content`, `apps/web`. It's cleaner in theory, but it adds build orchestration and confuses first-time contributors. The engine boundary is enforced by lint instead (decision 2). Extracting a package later costs little because the boundary already exists.

**Package manager:** pnpm with a committed lockfile. **Runtime:** Node 22 LTS for tooling only.

### 2. Engine boundary enforced by lint

ESLint `no-restricted-imports` in `src/engine/**` forbids `react`, `react-dom`, `dexie`, `i18next`, anything under `src/app|features|ui|data`, and DOM globals (via an `env` override with no browser globals). Engine functions take plain data in and return plain data out. Every result will carry a `reasons` array, the basis for "Why This?" in the slice. Determinism (seeded randomness, no `Date.now()` inside the engine) is a stated convention, checked by tests in the slice.

*Alternative:* a separate package with its own `tsconfig` references. That's deferred; lint gives the same guarantee with less setup.

### 3. Routing: React Router in data mode with a GitHub Pages fallback

- `createBrowserRouter` with `basename` taken from Vite's `BASE_URL`.
- Deep links on GitHub Pages: the build copies `index.html` to `404.html`, so unknown paths load the app and the router resolves them. This preserves real URLs, which matter for accessibility and sharing, instead of `#/` hash routes.
- Offline deep links: the service worker's `navigateFallback` serves the precached `index.html` for navigation requests.
- Sections are lazy-loaded route modules, so only the shell and the current section load on first visit.

*Alternative:* hash routing. It's simpler on Pages, but URLs are uglier and scroll and focus restoration is worse. It was rejected.

### 4. Styling and theming via CSS custom properties

- Tailwind CSS v4 with tokens declared as CSS variables (`--color-bg`, `--color-surface`, `--color-text`, `--color-accent`, `--color-on-accent`, category colors, radii, spacing, motion durations).
- The theme is applied with `data-theme="dark|light"` on `<html>`, and the accent with `data-accent="lime|mint|apricot|lavender"`. Each accent defines a dark and a light value plus an `on-accent` text color. Lime on light backgrounds uses the darkened `#4A7500`, which reaches at least 4.5:1 on white, the light page background and `surface-2`. Text on accent fills is Midnight #0B0D10 in the dark theme and white in the light theme, because Midnight on the darkened light-theme accents falls below 4.5:1. A unit test checks every pair.
- **Avoiding a flash of the wrong theme:** a tiny inline script in `index.html` reads the stored theme from `localStorage` (a mirror of the Dexie setting, written on change) before first paint. Its hash is listed in the CSP (decision 10).
- Motion uses the Motion library's `LazyMotion` + `m` components, loading the feature bundle only once. A `useReducedMotion` wrapper swaps transitions for fades of 150 ms or less. CSS transitions are also gated by `@media (prefers-reduced-motion: reduce)`.
- **Typography:** one self-hosted variable font family under the SIL Open Font License, subset to Latin plus Latin Extended-A (covers ñ and Filipino needs), served as WOFF2 with `font-display: swap`. Sizes use `rem` so system text scaling works.
- **Base components** (built on Radix primitives where interaction semantics are non-trivial): Button, IconButton (44 px minimum target), Card, Dialog/AlertDialog, Switch, RadioGroup, Select, Toast, Sheet, plus layout primitives. No component library beyond Radix.

### 5. Local data layer: Dexie with Zod at the boundary

- One IndexedDB database, `hinay`, accessed only through `src/data/`. Foundation tables:
  - `meta`: key/value, including `appSchemaVersion`, `createdAt`, `lastBackupAt`, `welcomeCompletedAt`
  - `settings`: a single row holding language, theme, accent, units and installPromptDismissedAt
- **Migrations:** Dexie `version(n).stores(...).upgrade(tx => ...)` with forward-only steps. Each migration has a fixture-based unit test (old shape in, new shape out). Dexie runs upgrades in one transaction, so a failure leaves the data untouched, which satisfies the failed-migration scenario. On failure the app shows a recovery screen offering a raw encrypted export of the unmigrated data.
- **Newer data from an older client:** Dexie 4 does not reliably raise `VersionError` here (it can open a database whose stored version is higher than the code's). `openDatabase()` therefore reads the native IndexedDB version right after opening and closes before any read or write when it is newer, also handling `VersionError` where it does occur. The app then shows the "please update" screen without touching the data.
- **Restore and device state:** a restore keeps this device's `storagePersistence` value, since it describes the browser, not the user's data.
- **Validation:** every repository read is parsed with a Zod schema (Zod Mini, for bundle size). Invalid records fall back to defaults, and the problem is logged to an in-memory diagnostics list (never sent anywhere).
- **Reactivity:** UI reads through Dexie `liveQuery` hooks. Zustand holds only ephemeral UI state (open sheets, in-progress forms), never a second copy of persisted data. This avoids sync bugs between stores.
- **Persistence request:** `navigator.storage.persist()` is called after the welcome screen is completed (a user gesture improves grant rates in some browsers). The result is stored in `meta` and shown in settings.
- **Storage unavailable:** if opening the database fails with `InvalidStateError` or `SecurityError`, or `indexedDB` is undefined, the app runs on an in-memory fallback and shows a persistent "changes won't be saved" banner.

*Alternative:* `localStorage` or OPFS. `localStorage` is synchronous and too small for later plans and logs. OPFS is excellent for files but weak for indexed queries. IndexedDB via Dexie is the mainstream, well-documented choice.

### 6. Backup file format and cryptography

Only the native WebCrypto API is used, with no crypto dependency.

```
+-------------------------------------------------------------+
| line 1: JSON header (plain text, no user data)              |
|   { "format": "hinay-backup", "version": 1,                 |
|     "createdAt": "2026-12-21T09:00:00Z",                    |
|     "kdf": { "name": "PBKDF2", "hash": "SHA-256",           |
|              "iterations": 600000, "salt": "<b64 16B>" },   |
|     "cipher": { "name": "AES-GCM", "iv": "<b64 12B>" } }    |
| line 2: base64( AES-GCM( gzip( JSON payload ) ) )           |
+-------------------------------------------------------------+
payload = { appSchemaVersion, exportedAt, tables: { meta, settings, ... } }
```

- **Key derivation:** PBKDF2-SHA-256 with 600,000 iterations (current OWASP guidance for PBKDF2-SHA-256) and a random 16-byte salt per backup. **Encryption:** AES-GCM-256 with a random 96-bit IV, and the header serialized as additional authenticated data, so header tampering is detected.
- **Compression:** `CompressionStream('gzip')` where available, recorded in the header (`"compression": "gzip"|"none"`).
- **File name:** `hinay-backup-YYYY-MM-DD.hinay`. Export uses the Web Share API with files where supported (the best path on mobile), falling back to a download link.
- **Restore:** parse the header, check the format and version, derive the key, decrypt, gunzip, validate with Zod, run schema migrations in memory, then write all tables in one Dexie transaction (`db.transaction('rw', allTables, ...)`, clear then bulkPut). Any failure aborts the transaction, so the restore is all-or-nothing.
- **Wrong passphrase:** AES-GCM authentication fails. This is reported as "incorrect passphrase or damaged file". The two cases can't be told apart, and the message says so honestly.
- **Encrypted only:** there's no unencrypted export option in this change. A plain JSON export for data portability can be added later as a separate requirement.

*Alternatives:* Argon2id, which is stronger against GPU attacks but needs a WebAssembly dependency of about 30-100 KB. PBKDF2 is native and adequate for a user-held file. The KDF is recorded in the header, so it can be upgraded later without breaking old backups.

### 7. Delete all data

The sequence: close the database, call `Dexie.delete('hinay')`, clear the `localStorage` theme mirror, remove any runtime caches holding user files (none yet, but the code path exists for later progress photos), then navigate to the welcome route with a full reload. The precached application shell is kept, since it holds no user data, so the app still works offline afterwards.

### 8. Localization

- i18next + react-i18next. Resources are JSON namespaces under `locales/{en,fil}/`. English is bundled. Filipino is code-split and loaded on selection (both are small now, but this keeps the pattern ready for more languages).
- Fallback language is `en`. Missing keys log in development and fail CI via a key-parity script.
- **Formatting:** a `src/lib/format.ts` layer over `Intl.NumberFormat` and `Intl.DateTimeFormat` with locales `en-PH` and `fil-PH`. Currency comes from the user setting (PHP by default). `minimumFractionDigits: 0` applies when the value is whole, and 2 otherwise.
- **Units:** canonical storage is metric (kg, cm, g, ml). Conversion happens only at display and input boundaries.
- `<html lang>` updates on language change.
- **Translation quality:** Filipino strings use a conversational register. English loanwords familiar in Taglish (e.g. "workout", "meal prep") are allowed where they read more naturally than coined Tagalog terms. A short style guide goes in `docs/translation.md`.

### 9. Progressive web app

- `vite-plugin-pwa` (Workbox) in `generateSW` mode with `registerType: 'prompt'`. The precache covers the app shell, route chunks, the font and icons. The `navigateFallback` is `index.html`.
- `clientsClaim: true` is safe in prompt mode, because a new worker only activates after the user chooses "Update now". The app also reloads on `controllerchange`, since vite-plugin-pwa reloads only when the session started with a worker already installed (an update arriving during a first visit would otherwise not reload).
- Updates: the `onNeedRefresh` callback shows a non-blocking toast ("Update available - Update now"). The new worker activates only on user acceptance or on the next cold launch.
- The manifest has a name, short_name, maskable and standard icons, `display: standalone`, theme and background colors from tokens, and `start_url` and `scope` set to the base path. Apple touch icon and `apple-mobile-web-app-*` meta tags are included for iOS.
- **Install guidance:** capture `beforeinstallprompt` on Chromium. On iOS Safari, show an illustrated "Share, then Add to Home Screen" sheet. Dismissal is stored in settings, and the suggestion is suppressed for 30 days.

### 10. Security posture without response headers

- A Content Security Policy is injected at build time as a `<meta http-equiv>` tag by a small Vite plugin, which hashes the final inline script so the policy cannot drift: `default-src 'self'; script-src 'self' 'sha256-<theme-script>'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`. `style-src` allows inline styles because Radix injects `<style>` elements (dialog scroll lock, select); scripts stay hash-locked and no user HTML is rendered. The policy is not applied in development, where Vite injects its own inline scripts. Meta CSP can't set `frame-ancestors`; that limitation is documented and accepted, since there's no authenticated state to clickjack.
- There's no `dangerouslySetInnerHTML`, which is enforced by lint. Content files are rendered as text, never HTML.
- Dependabot is enabled for npm and GitHub Actions. The app's own modules are declared side-effect-free (`"sideEffects"` in package.json, except CSS and the entry), so unused design-system components never reach the initial bundle. Actions are pinned to commit SHAs. `pnpm audit` runs in CI at high severity.

### 11. Quality gates in CI (GitHub Actions, free for public repositories)

| Gate | Tool | Fails when |
|---|---|---|
| Types | `tsc --noEmit` (strict) | any type error |
| Lint | ESLint + Prettier check | engine boundary or other rule violation |
| Unit | Vitest (+ fake-indexeddb) | any failure; migration, backup round-trip and formatting are covered |
| i18n | key-parity script | a key missing in `en` or `fil` |
| Content | Zod validation script | any `content/**` file is invalid |
| E2E | Playwright: Chromium, WebKit, mobile viewports | welcome, navigation, settings, backup/restore, delete or offline journey fails |
| Accessibility | `@axe-core/playwright` on every route, both themes | any serious or critical violation |
| Bundle | `scripts/check-bundle.ts` (reads Vite's build manifest) | initial JS (entry plus static imports) over 200 KB gzip, or any lazy chunk over 60 KB gzip |
| Performance and installability | Playwright with the Chrome DevTools Protocol (`tests/e2e/perf.spec.ts`) | first visit not usable within 4 s on slow 4G with 4x CPU slowdown, or `Page.getInstallabilityErrors` reports any error. Lighthouse 12 no longer audits installability or Time to Interactive, so Lighthouse CI was not used. |

On push to `main`, after all gates pass, the build is deployed to GitHub Pages via `actions/deploy-pages`.

### 12. Licensing layout

`LICENSE` (AGPL-3.0-only) at the root applies to code. `content/LICENSE` (CC BY-SA 4.0) applies to community data collections. `CONTRIBUTING.md` explains which license applies to which folder and requires a source and last-updated date for every content contribution. A Developer Certificate of Origin sign-off is used instead of a CLA, to keep contributing simple.

## Risks / Trade-offs

- [Safari deletes data for sites that aren't installed] → Request persistence, explain installation early, show the last-backup date prominently, and in the slice add a gentle reminder once meaningful data exists.
- [A forgotten passphrase makes a backup unrecoverable] → Warn clearly before export. There's no recovery mechanism by design, since one would weaken the privacy promise.
- [PBKDF2 at 600k iterations may take 1-3 s on budget phones] → Show progress and run it off the main thread where possible. Measure on a low-end profile and record the result in the PR. The iteration count is stored in the header, so it can be tuned later.
- [GitHub Pages sub-path and no headers] → Derive the base path from config, use the `404.html` fallback and meta CSP. Moving to a custom domain later only changes `base`.
- [Filipino translation quality] → Have a native-speaker review before release. Add the translation style guide. Treat "fil" strings as community-improvable data.
- [Bundle budget pressure from Radix, Motion, Dexie and i18next] → Use LazyMotion, import Radix per primitive, use Zod Mini, lazy-load route modules and the Filipino locale. The size-limit gate catches regressions early.
- [Single-repo layout may need extraction later] → The engine boundary lint rule makes extracting `src/engine` into a package a mechanical move.
- [IndexedDB unavailable in some private modes] → Use an in-memory fallback with a clear banner, so the app never crashes or silently loses input.

## Migration Plan

This is the project's first release, so there's no existing data or users. Deployment is a push to `main`, which runs CI and then GitHub Pages. To roll back, revert the commit and redeploy. The service-worker update prompt makes sure clients move to the reverted build. The database starts at schema version 1. Every later schema change ships a forward migration with a fixture test.

## Open Questions

- **Final typeface.** Any OFL variable sans with Latin Extended-A coverage fits the design. The choice can be made during implementation without affecting the specs.
- **Final product name and domain.** "Hinay" replaced the working name "Forma" (which conflicted with Autodesk Forma) before any release. It still needs an IPOPHL trademark search and domain registration. Stored identifiers (database name, backup format, theme key) use the name, so it must be settled before public launch.
- **Who reviews the Filipino translation before the first public release.**
