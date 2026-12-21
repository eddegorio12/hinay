# Hinay

**Your goals. Your lifestyle. Your pace.**

Hinay is a free, open-source fitness, nutrition and lifestyle planner that adapts to real life: your schedule, your budget, your kitchen and the food you actually eat. It is launching first in the Philippines, in English and Filipino.

> _Hinay-hinay_ is Filipino for "slowly, step by step, at your own pace". The name still needs a Philippine (IPOPHL) trademark search before public launch. The project is at an early stage: this release is the application foundation, and planning features come next.

## Promises

- **Free.** No subscription, no paid tier, no advertisements.
- **Private.** Your data stays on your device. There is no account, no analytics and no tracking. Nothing about you is sent to a server.
- **Yours.** You can export an encrypted backup, restore it on another device, or delete everything at any time.
- **Offline.** After your first visit, Hinay works without an internet connection.
- **Inclusive.** Built to meet WCAG 2.2 AA, with dark and light themes, large-text support and reduced motion.
- **Open.** Code is licensed under AGPL-3.0 and community content under CC BY-SA 4.0.

Hinay is intended for adults aged 18 and over, and it does not replace professional medical advice.

## Use it

Open the published site in a modern browser and choose **Install** (Android or desktop) or **Share → Add to Home Screen** (iPhone). Installing helps protect your on-device data from being cleared by the browser.

## Develop

Requirements: [Node.js](https://nodejs.org/) 22 or newer. The project uses [pnpm](https://pnpm.io/) through Corepack, which ships with Node.js.

```sh
corepack enable          # once per machine; or prefix commands with "corepack"
pnpm install
pnpm dev                 # start the development server
```

| Command          | What it does                                                                 |
| ---------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`       | Development server with hot reload                                           |
| `pnpm build`     | Production build into `dist/`                                                |
| `pnpm preview`   | Serve the production build locally                                           |
| `pnpm typecheck` | TypeScript type checking                                                     |
| `pnpm lint`      | ESLint, including the planning-engine purity rules                           |
| `pnpm format`    | Format all files with Prettier                                               |
| `pnpm test`      | Unit and component tests (Vitest)                                            |
| `pnpm e2e`       | End-to-end tests (Playwright); run `pnpm exec playwright install` once first |

## Project layout

```
src/app/        routes, layout and providers
src/features/   user-facing features (settings, backup, welcome)
src/ui/         design-system components and tokens
src/data/       on-device database, schemas and migrations
src/engine/     pure planning engine: no UI, storage or browser APIs
src/lib/        i18n, formatting, crypto and small utilities
locales/        interface translations (en, fil)
content/        community food and exercise collections (CC BY-SA 4.0)
tests/          shared test setup and end-to-end journeys
openspec/       specifications and change proposals
```

## Contributing

Contributions are welcome: code, translations, recipes, local grocery prices, exercise illustrations, accessibility improvements and bug reports. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first.

## License

- Code: [GNU Affero General Public License v3.0 only](LICENSE)
- Content in `content/`: [Creative Commons Attribution-ShareAlike 4.0 International](content/LICENSE)
