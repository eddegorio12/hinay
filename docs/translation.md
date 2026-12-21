# Translating Hinay

Hinay's interface is available in English (`en`) and Filipino (`fil`). All interface text lives in plain
JSON files under `locales/`, one folder per language. You can correct a string, or add a whole new
language, by editing those files and nothing else.

> **Native-speaker review required.** The Filipino strings were written for the first release and have
> not yet been reviewed by a native speaker. A native Filipino speaker must review every string in
> `locales/fil/` before a public release. Reviewers: please open a pull request with corrections or
> mark the review done in the release checklist.

## How the files are organized

```
locales/
  en/common.json    English: the source of truth, always bundled with the app
  fil/common.json   Filipino: loaded only when Filipino is selected
```

- Each file is a **namespace** (`common` holds everything shared by the app shell). More namespaces can
  be added later, for example `meals.json`; every language then needs the same file.
- Keys are nested objects. In code, `nav.today` means `{ "nav": { "today": "Today" } }`.
- **Never translate keys**, only values. Keep the same nesting as English.
- If a string is missing in a translation, the app shows the English text. It never shows a key name or a
  blank. Missing strings still fail the automated check, so they are caught before release.

## Correcting a string

1. Find the text in `locales/<language>/common.json` (search for the words you see in the app).
2. Change the value between the quotes. Keep any `{{placeholders}}` exactly as they are.
3. Run the check: `pnpm check:i18n`.
4. Run the app (`pnpm dev`) and look at the screen to see the corrected text in context.

No other file needs to change.

## Placeholders and plurals

**Placeholders** are names in double braces that the app fills in: `"Last backup: {{date}}"`. Keep the
name exactly as in English (do not translate `date` to `petsa`). You may move it anywhere in the sentence:
`"Huling backup: {{date}}"`. The check fails if a placeholder is missing, renamed or added. Dates, money
and numbers are formatted by the app for the selected language before they are inserted, so do not add
currency symbols or date words around them.

**Plurals** use one key per plural form, with a suffix: `_one`, `_other` (and `_zero`, `_two`, `_few`,
`_many` for languages that need them). The app picks the form using the language's plural rules
(`Intl.PluralRules`), always with a `{{count}}` placeholder:

```json
"snoozed_one": "We won't suggest this again for {{count}} day.",
"snoozed_other": "We won't suggest this again for {{count}} days."
```

Your language must provide every form its plural rules use; the check tells you which are missing or
unused. Note for Filipino: CLDR's rules put 1, 2, 3, 5, 7, 8, 10 and so on in `one` and numbers ending in
4, 6 or 9 in `other`. Filipino nouns usually do not change for number ("30 araw", "8 character"), so both
forms are normally the same sentence. Write both anyway.

## Filipino style guide

### Register and tone

- **Conversational and warm**, like a friendly coach or a helpful kaibigan, not a government form. Address
  the user with **"mo / ka / iyo"**, not "ninyo / kayo / po". Hinay is personal and used daily; "po" in
  every line feels stiff on a phone screen.
- **Short and direct.** Prefer everyday words over deep or formal Tagalog: "Puwede", not "Maaari" in casual
  lines (either is fine in warnings); "Subukan ulit", not "Muling subukan".
- **Clear about consequences.** Warnings (deleting data, forgotten passphrase) must be unmistakable:
  "Hindi na ito maibabalik." (It can't be undone.)
- Buttons are verbs in the infinitive or the "I-" form: "Magpatuloy", "I-save", "I-install",
  "Burahin lahat".

### Taglish loanwords

Use the English word when that is what Filipino speakers actually say, and Tagalog when the Tagalog word is
just as natural. Do not coin Tagalog terms for tech words. Spell loanwords in English (not "wórkawt"), and
attach Tagalog affixes with a hyphen: **i-save, i-tap, i-install, i-update, i-restore, mag-backup,
na-save, nire-restore**.

| Use                                                      | Example                                        |
| -------------------------------------------------------- | ---------------------------------------------- |
| workout                                                  | "Lalabas dito ang workout plan mo."            |
| meal prep                                                | "Planuhin ang meal prep para sa linggo."       |
| grocery list                                             | "Idinagdag sa grocery list mo."                |
| backup, i-restore                                        | "Gumawa ng backup", "I-restore mula sa backup" |
| passphrase                                               | "Ilagay ulit ang passphrase"                   |
| app, device, browser, storage, settings, offline, update | "Offline ka.", "I-update ang Hinay"            |
| goals, budget, schedule                                  | "...swak sa goals, budget at schedule mo."     |

### Glossary

| English                    | Filipino                   | Notes                                                               |
| -------------------------- | -------------------------- | ------------------------------------------------------------------- |
| Today                      | Ngayon                     | Section name. "Back to Today" -> "Bumalik sa Ngayon".               |
| Train / training           | Ensayo                     | Section name. "training session" stays in English inside sentences. |
| Meals                      | Pagkain                    | Section name.                                                       |
| Plan                       | Plano                      | Section name and noun. Verb: "magplano", "planuhin".                |
| Progress                   | Progreso                   | Section name.                                                       |
| Settings                   | Settings                   | Kept in English, as on most Filipino phones.                        |
| workout                    | workout                    | Plural with "mga": "mga workout".                                   |
| meal prep                  | meal prep                  |                                                                     |
| grocery list               | grocery list               |                                                                     |
| pantry                     | pantry                     | Kept in English; "paminggalan" is understood but old-fashioned.     |
| recipe                     | recipe                     |                                                                     |
| backup / to back up        | backup / mag-backup        |                                                                     |
| restore                    | i-restore / pag-restore    |                                                                     |
| passphrase                 | passphrase                 | Not "password": it is longer and cannot be recovered.               |
| data                       | data                       |                                                                     |
| delete                     | burahin                    | "Burahin ang lahat ng data".                                        |
| language                   | wika                       |                                                                     |
| theme (dark / light)       | tema (madilim / maliwanag) |                                                                     |
| units (metric / imperial)  | mga unit ng sukat          | Unit names stay as is: kg, lb, cm.                                  |
| weight / body measurements | timbang / sukat ng katawan |                                                                     |
| install                    | i-install                  |                                                                     |
| offline                    | offline                    |                                                                     |

### Things not to translate

- The app name **Hinay**.
- Language names in the language picker are shown in their own language: "English", "Filipino".
- Labels of other apps' buttons that the user must find on screen. iPhone and iPad do not offer a Filipino
  system language, so the Safari buttons are always "Share" and "Add to Home Screen": keep them in English.

## Adding a new language

Example: adding Cebuano (`ceb`). Use the language's ISO 639 code as the folder name.

1. Create the folder `locales/ceb/`.
2. Copy every file from `locales/en/` into it (`common.json`, and any other namespace).
3. Translate every value. Keep keys, nesting and `{{placeholders}}` unchanged. Provide every plural form
   your language uses (the check lists them).
4. Run `pnpm check:i18n` until it prints "All translations match". It fails on any missing or extra key,
   missing plural form, changed placeholder or empty string.
5. Open a pull request. Ask a native speaker to review it.

With these steps the app already finds the new files: they are discovered automatically at build time
(`import.meta.glob('/locales/*/*.json')` in `src/lib/i18n/resources.ts`) and loaded only when that language
is selected. Dates, numbers and money are formatted by the browser for `<code>-PH` (for example `ceb-PH`).

**One line of code is needed to offer the language in the language picker.** The list of selectable
languages is the `LANGUAGES` constant in `src/lib/preferences.ts`, because the saved setting is validated
against it. Add the code there:

```ts
export const LANGUAGES = ['en', 'fil', 'ceb'] as const;
```

and add the language's own name under `languages` in every `common.json` (for example
`"ceb": "Cebuano"`). A maintainer can make that change for you if you only send the translation files.

### Choosing the initial language

On first launch Hinay uses the first language in the device's preferred-language list that it supports
(`tl` counts as Filipino), and English if none match. Once the user picks a language in the welcome screen
or Settings, that choice always wins.

## Checks

- `pnpm check:i18n` (also run in CI) compares every language with English.
- `pnpm test` includes tests that switching language updates the screen without a reload, that a missing
  translation shows English, and that `<html lang>` follows the selected language.
