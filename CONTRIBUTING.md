# Contributing to Forma

Thank you for helping make Forma better. This guide explains how the project is organized, how contributions are licensed and what every change must pass.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Licensing: which license applies to what

| Folder                       | License                         | Covers                                                              |
| ---------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| everything except `content/` | [AGPL-3.0-only](LICENSE)        | application code, tests, tooling, documentation                     |
| `content/`                   | [CC BY-SA 4.0](content/LICENSE) | recipes, ingredients, prices, nutrition data, exercise descriptions |

By submitting a contribution, you agree that it is licensed under the license of the folder it lands in.

## Developer Certificate of Origin

Forma uses the [Developer Certificate of Origin](https://developercertificate.org/) instead of a contributor license agreement. Sign off every commit to confirm that you have the right to submit it:

```sh
git commit -s -m "Add Ilocano translation of the settings screen"
```

This adds a `Signed-off-by: Your Name <your-email>` line. Use a name and email you are comfortable making public.

## Content contributions (recipes, prices, nutrition, exercises)

People will plan meals and workouts from this data, so it must be trustworthy:

1. **Cite a source** for every nutrition value, price and safety-relevant instruction. Acceptable sources include national food-composition tables, USDA FoodData Central, supermarket or market price observations with a date, and reputable exercise-science references.
2. **Record a last-updated date** (`YYYY-MM-DD`) for every price and nutrition entry.
3. **Use compatible licenses only.** Do not copy recipes, photographs or text from websites or books unless their license is compatible with CC BY-SA 4.0. Write recipe steps in your own words.
4. **Mark every allergen** the recipe contains. Allergy information must never be guessed.
5. **No medical claims.** Do not describe foods or exercises as treating, curing or preventing conditions.
6. Content files are validated automatically. Run `pnpm validate:content` before opening a pull request.

Content changes are reviewed by at least one maintainer familiar with the country or cuisine.

## Code contributions

1. Discuss significant changes in an issue first. New behavior is planned as an OpenSpec change in `openspec/changes/`.
2. Keep pull requests focused on one change.
3. Every pull request must pass the CI checks: types, lint, formatting, unit tests, end-to-end tests, accessibility checks and the bundle-size budget.
4. Add or update tests for the behavior you change.
5. Every user-visible string goes into the translation files in `locales/`, never directly into components.

### Rules that keep Forma private, fast and accessible

- **No network calls with user data, no analytics and no third-party scripts, fonts or images.** Everything is served from Forma's own origin.
- **The planning engine (`src/engine/`) stays pure:** no React, storage, i18n or browser APIs, no `Date.now()` and no `Math.random()`. Pass time and seeded randomness in as arguments. ESLint enforces this.
- **Never render raw HTML** (`dangerouslySetInnerHTML`). Content is rendered as text.
- **Accessibility is not optional:** at least 4.5:1 text contrast, 44 × 44 px touch targets, full keyboard operation, visible focus and reduced-motion support.

## Translations

See `docs/translation.md` for the Filipino style guide and how to add a new language. Translation files are plain JSON and need no code changes.

## Reporting security or privacy issues

Please do not open a public issue for vulnerabilities. Use GitHub's private vulnerability reporting for this repository.
