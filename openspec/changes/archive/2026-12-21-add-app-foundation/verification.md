# Verification: add-app-foundation

Maps every spec scenario to the automated test that verifies it (task 8.4). E2E tests run against the production build in Chromium, WebKit and a 360 px mobile profile unless noted.

Last full run, 2026-12-21: `pnpm test` 507 passed; `pnpm e2e` 160 passed, 5 skipped by design (Chromium-only checks); `openspec validate add-app-foundation --strict` valid.

## app-shell

| Scenario | Test |
| --- | --- |
| Navigating between sections | `tests/e2e/shell.spec.ts` › moves between all five sections |
| Default section | `shell.spec.ts` › shows the welcome screen once (reload lands on Today) |
| Phone-sized screen | `shell.spec.ts` › is a bottom bar on a phone-sized screen |
| Desktop-sized screen | `shell.spec.ts` › is a side rail on a desktop-sized screen |
| Reload keeps location | `shell.spec.ts` › keeps the screen on reload |
| Back navigation | `shell.spec.ts` › keeps the screen on reload and supports back navigation |
| Unknown address | `shell.spec.ts` › unknown addresses show not-found |
| Screen reader announces current section | `shell.spec.ts` › marks the current one (`aria-current="page"`); axe in `a11y.spec.ts` |
| Keyboard operation | `shell.spec.ts` › keyboard users can navigate and land on the new heading |
| First launch | `shell.spec.ts` › shows the welcome screen once, with the adult notice |
| Welcome is not repeated | same test (reload after Continue) |
| Section without content | `shell.spec.ts` › each section shows a one-sentence empty state |
| Opening settings | `settings.spec.ts` › settings are reachable from every primary section |

## design-system

| Scenario | Test |
| --- | --- |
| Default follows device | `design-theme.spec.ts` › light device / dark device |
| Device preference changes | `design-theme.spec.ts` › switches live; `src/ui/theme/theme.test.ts` |
| Explicit choice persists | `design-theme.spec.ts` › dark choice on a light device (no flash); `settings.spec.ts` |
| Dark theme surfaces | `design-theme.spec.ts` › palette |
| Changing accent | `design-theme.spec.ts` › a new accent applies immediately and after restart |
| Text on accent buttons | `src/ui/tokens.test.ts` (every theme × accent pair) |
| Automated contrast check | `a11y.spec.ts`, `design-a11y.spec.ts` (axe, both themes) |
| Visible keyboard focus | `design-targets.spec.ts` › keyboard focus shows a visible accent ring; `tokens.test.ts` |
| Small icon button | `design-targets.spec.ts` › every interactive element is at least 44 × 44 |
| Enlarged text on a small phone | `a11y.spec.ts` › 200% text at 320 px; `design-targets.spec.ts` |
| Reduced motion preference | `design-motion.spec.ts` › section changes fade without translating or scaling |
| Category identification | `src/ui/components/components.test.tsx` › CategoryTag names the category in text |
| Screen with several actions | `shell.spec.ts` › every screen has at most one primary action |

## localization

| Scenario | Test |
| --- | --- |
| Switching to Filipino | `src/lib/i18n/i18n.test.tsx`; `settings.spec.ts`; `shell.spec.ts` › in Filipino |
| Untranslated string detection | `scripts/check-i18n.test.ts`; `pnpm check:i18n` in CI |
| Device prefers Tagalog | `src/lib/i18n/detect.test.ts`; `shell.spec.ts` › preselects Filipino |
| Explicit choice remembered | `detect.test.ts`; `settings.spec.ts` (language persists after reload) |
| Missing Filipino string at runtime | `i18n.test.tsx` › missing key renders English |
| Peso amount in English | `src/lib/format.test.ts` › "₱1,500" |
| Amount with centavos | `format.test.ts` › "₱42.50" |
| Weekday in Filipino | `format.test.ts` › "Lunes" |
| Switching units | `format.test.ts` › 70 kg ↔ 154 lb |
| Screen reader language | `i18n.test.tsx` › `<html lang>`; `settings.spec.ts` |
| Correcting a translation | `check-i18n.test.ts`; procedure in `docs/translation.md`, followed during implementation |

## local-storage

| Scenario | Test |
| --- | --- |
| Network traffic contains no personal data | `privacy.spec.ts` › only the app origin is contacted |
| Restart | `settings.spec.ts` (changes persist after reload); `src/data/repositories.test.ts` |
| Application update | `src/data/migrations.test.ts`; `update.spec.ts` › keeps user data |
| Successful migration | `migrations.test.ts` |
| Failed migration | `migrations.test.ts` (data unchanged, `readRawDatabase`); raw export via `MigrationFailedScreen` |
| Older cached version opened | `src/data/db.test.ts` (`needs-update`, writes rejected) |
| Persistence granted / not granted | `src/data/persistence.test.ts`; `settings.spec.ts` (status shown) |
| Storage blocked | `db.test.ts` (four unavailable cases, in-memory fallback) |
| Corrupted record | `repositories.test.ts` (defaults, diagnostics, other data kept) |

## data-backup

| Scenario | Test |
| --- | --- |
| Exporting a backup | `backup.spec.ts` › export saves an encrypted file |
| Contents are protected | `src/lib/backup/format.test.ts`; `backup.spec.ts` |
| Mismatched passphrase / Too short | `backup.spec.ts` › export validates the passphrase |
| Non-Hinay file selected for restore | `backup.spec.ts`; `format.test.ts` |
| Successful restore | `backup.spec.ts` › restore replaces current data after confirmation |
| Wrong passphrase | `backup.spec.ts` › a wrong passphrase leaves data unchanged |
| Backup from an older version | `src/data/backup.test.ts` / `migrations.test.ts` (`migrateSnapshot`) |
| Interrupted restore | `src/data/backup.test.ts` (invalid record mid-snapshot, injected `bulkPut` failure) |
| No backup yet | `settings.spec.ts` › shows storage protection status and backup state |
| Confirmed deletion | `backup.spec.ts` › delete all data erases everything; `src/data/backup.test.ts` (database deleted) |
| Cancelled deletion | `backup.spec.ts` › delete all data can be cancelled |

## offline-pwa

| Scenario | Test |
| --- | --- |
| Install on Android | `perf.spec.ts` › meets Chromium installability criteria (Chromium only) |
| Add to home screen on iPhone | **Manual** (task 8.3). Apple meta tags and touch icon are present in `index.html`. |
| Dismissing install guidance | `src/features/install/installPrompt.test.ts`; `settings.spec.ts` (settings entry) |
| Launch in airplane mode | `offline.spec.ts` (Chromium and mobile; WebKit's Playwright build lacks service-worker support) |
| Going offline | `offline.spec.ts` (app keeps working, no error dialog) |
| Update available | `update.spec.ts` (Chromium only) |
| Update postponed | `update.spec.ts` (nothing reloads until chosen). "New version on next launch" is standard service-worker behavior and is not separately automated. |
| First visit on a slow connection | `perf.spec.ts` (measured 2.85–3.0 s; limit 4 s) |
| Repeat visit | `offline.spec.ts` › a repeat visit loads the app from the device |
| Asset origin check | `privacy.spec.ts`; `design-font.spec.ts` |

## Not automated

- **Add to home screen on iPhone**, real-device behavior, and Safari's storage behavior: task 8.3.
- **Update postponed → next launch:** relies on standard service-worker lifecycle.

## Device integration pass (task 8.3)

2026-12-21: the project owner ran the integration pass on a real Android phone and an iPhone (install, offline, language switch, theme, backup on one device and restore on the other, delete all) against the deployed build, and reported no issues. Device models were not recorded.

Re-run on 2026-12-21 with the budget meal plan change in place: `pnpm test` 744 passed; `pnpm e2e` all passed (WebKit offline cases skipped by design).
