# Forma design system

The design system lives in `src/ui/`. It gives every screen the same look in dark and light themes and builds in the accessibility rules from the design-system spec (`openspec/changes/add-app-foundation/specs/design-system/spec.md`).

- Tokens: CSS custom properties in `src/index.css`, mirrored in `src/ui/tokens.ts`.
- Theming: `src/ui/theme/`.
- Motion: `src/ui/motion/`.
- Components: `src/ui/components/`, all exported from `@/ui`.
- Gallery: `src/ui/gallery/Gallery.tsx` shows every component. It is the temporary root screen until the app shell replaces it.

`src/ui/tokens.test.ts` checks that this document, `src/index.css` and `src/ui/tokens.ts` agree, and that every color pair meets its contrast target. If you change a token, change all three files.

## Tokens

Tokens are declared in a Tailwind CSS v4 `@theme static` block, so each one is both a CSS variable and a Tailwind utility. A color token `--color-accent` gives `bg-accent`, `text-accent`, `border-accent` and so on. Tailwind's default palette, spacing names and radii are cleared: only the tokens below exist.

### Colors

| Token                        | Use                                                        | Dark      | Light     |
| ---------------------------- | ---------------------------------------------------------- | --------- | --------- |
| `--color-bg`                 | Page background (dark: Midnight)                           | `#0B0D10` | `#F5F7FA` |
| `--color-surface`            | Cards (dark: Graphite)                                     | `#171A20` | `#FFFFFF` |
| `--color-surface-2`          | Dialogs, sheets, secondary buttons, control fills          | `#20242C` | `#ECEFF3` |
| `--color-text`               | Primary text (dark: Soft white)                            | `#F5F7FA` | `#0B0D10` |
| `--color-text-muted`         | Secondary text                                             | `#A3ACB9` | `#4A5260` |
| `--color-border`             | Decorative separators only                                 | `#2A2F38` | `#DDE1E7` |
| `--color-border-strong`      | Form-control borders and other meaningful outlines         | `#7A8391` | `#6E7787` |
| `--color-danger`             | Destructive actions, error text                            | `#FF8A80` | `#B3261E` |
| `--color-on-danger`          | Text on a danger fill                                      | `#0B0D10` | `#FFFFFF` |
| `--color-category-secondary` | Secondary content (Mint)                                   | `#70D6B1` | `#0B6E53` |
| `--color-category-nutrition` | Nutrition (Apricot)                                        | `#FFB86B` | `#9A4A00` |
| `--color-category-recovery`  | Recovery (Lavender)                                        | `#A79BFF` | `#5646CC` |
| `--color-accent`             | Primary buttons, focus ring, current item, progress        | see below | see below |
| `--color-on-accent`          | Text on an accent fill                                     | `#0B0D10` | `#FFFFFF` |
| `--color-scrim`              | Backdrop behind dialogs and sheets (not a text background) | 72% black | 48% black |
| `--color-transparent`        | Transparent                                                |           |           |

Accents (`data-accent` on `<html>`):

| Accent           | Dark      | Light     |
| ---------------- | --------- | --------- |
| `lime` (default) | `#C4F56A` | `#4A7500` |
| `mint`           | `#70D6B1` | `#0B6E53` |
| `apricot`        | `#FFB86B` | `#9A4A00` |
| `lavender`       | `#A79BFF` | `#5646CC` |

On light backgrounds each accent is darkened so it reads as text on white (lime becomes `#4A7500`). Midnight text on those darker fills would fall below 4.5:1, so the light theme uses white for `--color-on-accent`.

### Typography

One self-hosted variable font: **Plus Jakarta Sans** (weights 200 to 800), SIL Open Font License 1.1. The WOFF2 files and the license text are in `src/ui/fonts/`. They cover Latin and Latin Extended-A, including ñ and ₱. Both faces use `font-display: swap`, and no font is loaded from another origin.

| Token                     | Value                                            |
| ------------------------- | ------------------------------------------------ |
| `--font-sans`             | Plus Jakarta Sans Variable, then system UI fonts |
| `--text-xs`               | 0.75rem                                          |
| `--text-sm`               | 0.875rem                                         |
| `--text-base`             | 1rem                                             |
| `--text-lg`               | 1.125rem                                         |
| `--text-xl`               | 1.25rem                                          |
| `--text-2xl`              | 1.5rem                                           |
| `--text-3xl`              | 1.875rem                                         |
| `--text-4xl`              | 2.25rem                                          |
| `--font-weight-normal`    | 400                                              |
| `--font-weight-medium`    | 500                                              |
| `--font-weight-semibold`  | 600                                              |
| `--font-weight-bold`      | 700                                              |
| `--font-weight-extrabold` | 800                                              |

All sizes are in `rem`, so browser and system text-size settings apply. Each size has a matching line height (for example `--text-base--line-height`).

### Spacing, size, radius and shadow

| Token             | Value              | Notes                                                                       |
| ----------------- | ------------------ | --------------------------------------------------------------------------- |
| `--spacing`       | 0.25rem            | Tailwind spacing unit: `p-4` is 1rem, `gap-3` is 0.75rem                    |
| `--size-target`   | max(2.75rem, 44px) | Minimum touch target. Use `min-h-(--size-target)` or `size-(--size-target)` |
| `--radius-sm`     | 0.5rem             |                                                                             |
| `--radius-md`     | 0.75rem            | Inputs, list rows                                                           |
| `--radius-lg`     | 1rem               | Cards                                                                       |
| `--radius-xl`     | 1.5rem             | Dialogs, sheets                                                             |
| `--radius-full`   | 9999px             | Buttons, switches                                                           |
| `--shadow-raised` | soft drop shadow   | Dialogs, sheets, toasts, menus                                              |

Layout widths: `--container-sm` (24rem) to `--container-2xl` (42rem). Breakpoints: `--breakpoint-sm` (40rem), `--breakpoint-md` (48rem), `--breakpoint-lg` (64rem). Breakpoints are in `rem`, so enlarged text moves a layout to its narrower form.

### Motion

| Token               | Value                           |
| ------------------- | ------------------------------- |
| `--duration-fast`   | 120ms                           |
| `--duration-base`   | 200ms                           |
| `--duration-slow`   | 320ms                           |
| `--ease-standard`   | cubic-bezier(0.2, 0, 0, 1)      |
| `--ease-emphasized` | cubic-bezier(0.05, 0.7, 0.1, 1) |

`DURATION_MS` in `src/ui/tokens.ts` holds the same durations for Motion (JavaScript) animations.

## Theming API

The theme is set by two attributes on `<html>`: `data-theme="dark|light"` and `data-accent="lime|mint|apricot|lavender"`. The functions take plain values, so they don't depend on the data layer: the caller reads the setting and passes it in.

```tsx
import { useApplyTheme } from '@/ui';

function Root({ settings }: { settings: Settings }) {
  // Applies the attributes, follows the device scheme live while the theme is "system",
  // and writes the localStorage mirror. Returns 'dark' or 'light'.
  const resolved = useApplyTheme(settings.theme, settings.accent);
  // ...
}
```

Other exports from `src/ui/theme/theme.ts`:

- `applyTheme(preference, accent)` sets the attributes once and returns the resolved theme.
- `resolveTheme(preference)` and `systemTheme()` turn `system` into `dark` or `light`. Light is assumed when the browser can't report a preference, because that is the browser default.
- `readThemeMirror()`, `writeThemeMirror(preference, accent)` and `clearThemeMirror()` manage the localStorage mirror at `THEME_MIRROR_KEY` (`forma.theme`, JSON `{ "theme": ..., "accent": ... }`). The database stays the source of truth. Delete-all-data must call `clearThemeMirror()`.

### No flash of the wrong theme

A small inline script in `index.html` reads the mirror and sets both attributes before the first paint, resolving `system` with `matchMedia`. Missing, malformed or unknown values fall back to `system` and `lime`. `src/ui/theme/theme.test.ts` runs this exact script against the same cases as the TypeScript API, so the two can't drift apart.

### CSP hash of the theme script

The Content Security Policy (added in task 7.5) allows this one inline script by its hash. The hash is `THEME_SCRIPT_CSP_HASH` in `src/ui/theme/themeScript.ts`. Any edit to the script, even whitespace, changes it. `pnpm test` then fails and prints the new value.

To recompute it by hand, from the repository root:

```sh
node -e "const h=require('fs').readFileSync('index.html','utf8');const s=/<script>([\s\S]*?)<\/script>/.exec(h)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(s,'utf8').digest('base64'))"
```

Update `THEME_SCRIPT_CSP_HASH` and the CSP `script-src` together. The hash covers the exact bytes, so `index.html` must keep LF line endings.

## Motion

- Wrap the app once in `<MotionProvider>`. It uses `LazyMotion` with `strict`, and the animation features (`domAnimation`) load in a separate chunk on first use. Use the `m` components (`import * as m from 'motion/react-m'`), never `motion.*`.
- `MotionConfig reducedMotion="user"` turns off transform animations when the device asks for reduced motion.
- `usePresetTransition(preset)` returns the preset, or a plain fade of 120 ms (`REDUCED_TRANSITION`) under reduced motion. `SectionTransition` uses it for section changes.
- CSS: under `prefers-reduced-motion: reduce`, transitions are removed and the sheet and dialog keyframe animations become 120 ms fades. Use the `motion-safe:` variant for any new CSS movement.
- Don't auto-play decorative motion.

## Components

All components are in `src/ui/components/` and exported from `@/ui`. Every visible string is a prop, so callers pass translated text.

| Component                                                 | Built on          | Notes                                                                                                                                      |
| --------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button`                                                  | `<button>`        | `variant`: `primary`, `secondary` (default), `tertiary`, `danger`. `block` stretches it to full width.                                     |
| `IconButton`                                              | `<button>`        | `label` is required and becomes the accessible name. 24 px icon, 44 x 44 px target.                                                        |
| `Card`                                                    | `<div>`           | `as` = `div`, `section`, `article` or `li`.                                                                                                |
| `CategoryTag`                                             | -                 | Icon and text label for `secondary`, `nutrition` or `recovery`. Pair with `CATEGORY_BORDER` on a card.                                     |
| `Dialog`, `DialogTrigger`, `DialogContent`, `DialogClose` | Radix Dialog      | `DialogContent` needs `title` and `closeLabel`. Focus moves in, is trapped, and returns to the trigger.                                    |
| `Sheet`, `SheetTrigger`, `SheetContent`, `SheetClose`     | Radix Dialog      | Bottom sheet with the same props and focus rules as `DialogContent`.                                                                       |
| `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent` | Radix AlertDialog | Confirmation. Focus starts on Cancel. Set `destructive` for a danger-styled action.                                                        |
| `Switch`                                                  | Radix Switch      | `label` (and optional `description`). For settings that apply immediately.                                                                 |
| `RadioGroup`                                              | Radix RadioGroup  | `label`, `value`, `onValueChange`, `options`. Each option is a full-width 44 px row.                                                       |
| `Select`                                                  | Radix Select      | `label`, `value`, `onValueChange`, `options`. Use for longer lists; prefer `RadioGroup` for up to 5 options.                               |
| `ToastProvider`, `useToast`                               | Radix Toast       | Provider takes `announceLabel`, `regionLabel`, `closeLabel`. `useToast().show({ title, description?, action?, duration? })`. Non-blocking. |

```tsx
<Button variant="primary" onClick={start}>{t('today.start')}</Button>
<Button onClick={swap}>{t('today.swap')}</Button>
<IconButton label={t('common.settings')} icon={Settings} />
```

### One primary action per screen

Each screen shows at most one `variant="primary"` button: its main action. Every other action is `secondary` or `tertiary`. A dialog or sheet is its own layer and may have its own single primary (or `danger`) action. Reviewers check this rule; there is no automated check yet.

## Accessibility rules

- **Contrast.** Text is at least 4.5:1 against its background, in both themes and with every accent. Focus rings, control borders, meaningful icons and progress marks are at least 3:1. `src/ui/tokens.test.ts` checks every token pair. Use only token colors, and only on the backgrounds they are tested against (`--color-bg`, `--color-surface`, `--color-surface-2`; on-colors on their fills). `--color-border` is decorative and must not be the only edge of a control.
- **Focus.** Every focusable element shows a 3 px accent outline with a 2 px offset (`:focus-visible` in `src/index.css`). Don't remove it. If you restyle it, keep 3:1 against the surroundings.
- **Touch targets.** Every interactive element is at least 44 x 44 CSS px. Use `--size-target`. `tests/e2e/design-targets.spec.ts` measures the gallery.
- **Text scaling.** Use `rem` for sizes and let rows wrap (`flex-wrap`, `min-w-0`). Nothing may scroll horizontally at 320 px wide with 200% text.
- **Reduced motion.** Movement becomes a fade of 150 ms or less, or an instant change. See [Motion](#motion).
- **Not color alone.** Categories, status and state always have a text label or icon as well as color. Use `CategoryTag` for categories.
- **Names.** Icon-only buttons need `label`. Dialogs and sheets need `title`. Form controls take a visible `label`.

## Known constraints for the Content Security Policy

Radix Dialog's scroll lock and Radix Select inject small `<style>` elements at runtime. Under `style-src 'self'` the browser blocks them: the page behind an open dialog can still scroll, and the select list may show a scrollbar. Nothing else breaks. Decide in task 7.5 whether to accept this or allow those styles.
