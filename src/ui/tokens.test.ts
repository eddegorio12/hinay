import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCENTS, type Accent, type ResolvedTheme } from '@/lib/preferences';
import { contrastRatio } from './contrast';
import { ACCENT_COLORS, BRAND, COLOR_TOKEN_NAMES, SCALE_TOKENS, THEME_COLORS, resolveColors } from './tokens';

const THEMES: ResolvedTheme[] = ['dark', 'light'];
const COMBOS = THEMES.flatMap((theme) => ACCENTS.map((accent) => ({ theme, accent })));

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const docs = readFileSync(resolve(process.cwd(), 'docs/design-system.md'), 'utf8');

/** Custom properties declared directly inside the first block whose header matches `header`. */
function declarations(header: RegExp): Record<string, string> {
  const start = css.search(header);
  if (start < 0) throw new Error(`No CSS block matching ${header}`);
  const open = css.indexOf('{', start);
  let depth = 0;
  let end = open;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}') depth--;
    if (depth === 0) {
      end = i;
      break;
    }
  }
  const body = css.slice(open + 1, end).replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const result: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    result[match[1] as string] = (match[2] as string).replace(/\s+/g, ' ').trim();
  }
  return result;
}

/** Resolves the cascade of src/index.css for one theme and accent, the same way the browser does. */
function cssColors(theme: ResolvedTheme, accent: Accent): Record<string, string> {
  const layers = [declarations(/@theme static\s*\{/)];
  if (accent !== 'lime') layers.push(declarations(new RegExp(`\\n\\s*\\[data-accent='${accent}'\\]\\s*\\{`)));
  if (theme === 'light') {
    layers.push(declarations(/\n\s*\[data-theme='light'\]\s*\{/));
    if (accent !== 'lime') {
      layers.push(declarations(new RegExp(`\\[data-theme='light'\\]\\[data-accent='${accent}'\\]\\s*\\{`)));
    }
  }
  return Object.assign({}, ...layers) as Record<string, string>;
}

describe('design tokens: contrast (WCAG 2.x)', () => {
  const TEXT = 4.5;
  const NON_TEXT = 3;

  describe.each(COMBOS)('$theme theme, $accent accent', ({ theme, accent }) => {
    const c = resolveColors(theme, accent);
    const backgrounds = { bg: c.bg, surface: c.surface, 'surface-2': c['surface-2'] };

    const textPairs: [string, string][] = [
      ['on-accent', 'accent'],
      ['on-danger', 'danger'],
    ];
    for (const fg of [
      'text',
      'text-muted',
      'accent',
      'danger',
      'category-secondary',
      'category-nutrition',
      'category-recovery',
    ] as const) {
      for (const bgName of Object.keys(backgrounds)) textPairs.push([fg, bgName]);
    }

    it.each(textPairs)('text %s on %s is at least 4.5:1', (fg, bgName) => {
      const ratio = contrastRatio(c[fg as keyof typeof c], c[bgName as keyof typeof c]);
      expect(ratio, `${fg} on ${bgName}`).toBeGreaterThanOrEqual(TEXT);
    });

    const nonTextPairs: [string, string][] = [];
    for (const fg of [
      'border-strong',
      'accent', // focus ring, progress marks, current navigation item, switch on
      'category-secondary',
      'category-nutrition',
      'category-recovery',
      'text-muted', // switch thumb when off
    ] as const) {
      for (const bgName of Object.keys(backgrounds)) nonTextPairs.push([fg, bgName]);
    }

    it.each(nonTextPairs)('non-text %s against %s is at least 3:1', (fg, bgName) => {
      const ratio = contrastRatio(c[fg as keyof typeof c], c[bgName as keyof typeof c]);
      expect(ratio, `${fg} against ${bgName}`).toBeGreaterThanOrEqual(NON_TEXT);
    });
  });

  it('fails a pair below the threshold (sanity check of the calculation)', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeLessThan(4.5);
    expect(contrastRatio(BRAND.midnight, ACCENT_COLORS.lime.light.accent)).toBeLessThan(4.5);
  });
});

describe('design tokens: spec palette', () => {
  it('uses the fixed dark palette', () => {
    const dark = resolveColors('dark', 'lime');
    expect(dark.bg).toBe('#0B0D10');
    expect(dark.surface).toBe('#171A20');
    expect(dark.text).toBe('#F5F7FA');
    expect(dark.accent).toBe('#C4F56A');
    expect(dark['category-secondary']).toBe('#70D6B1');
    expect(dark['category-nutrition']).toBe('#FFB86B');
    expect(dark['category-recovery']).toBe('#A79BFF');
  });

  it('defines a dark value, a light value and an on-accent color for every accent', () => {
    expect(Object.keys(ACCENT_COLORS).sort()).toEqual([...ACCENTS].sort());
    for (const accent of ACCENTS) {
      for (const theme of THEMES) {
        expect(ACCENT_COLORS[accent][theme].accent).toMatch(/^#[0-9A-F]{6}$/);
        expect(ACCENT_COLORS[accent][theme]['on-accent']).toMatch(/^#[0-9A-F]{6}$/);
      }
      expect(ACCENT_COLORS[accent].light.accent).not.toBe(ACCENT_COLORS[accent].dark.accent);
    }
  });

  it('darkens lime on light backgrounds', () => {
    const lime = ACCENT_COLORS.lime.light.accent;
    expect(contrastRatio(lime, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lime, THEME_COLORS.light.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('design tokens: src/index.css matches tokens.ts', () => {
  it.each(COMBOS)('$theme theme, $accent accent', ({ theme, accent }) => {
    const fromCss = cssColors(theme, accent);
    const expected = resolveColors(theme, accent);
    for (const name of COLOR_TOKEN_NAMES) {
      expect(fromCss[`--color-${name}`]?.toUpperCase(), `--color-${name}`).toBe(expected[name]);
    }
  });

  it('declares every scale token with the documented value', () => {
    const theme = declarations(/@theme static\s*\{/);
    for (const [name, value] of Object.entries(SCALE_TOKENS)) {
      expect(theme[name], name).toBe(value);
    }
  });
});

describe('docs/design-system.md matches the implemented tokens', () => {
  const documented = new Set([...docs.matchAll(/`(--[\w-]+)`/g)].map((m) => m[1]));
  const theme = declarations(/@theme static\s*\{/);

  it('documents every color and scale token', () => {
    for (const name of COLOR_TOKEN_NAMES) expect(documented, `--color-${name}`).toContain(`--color-${name}`);
    for (const name of Object.keys(SCALE_TOKENS)) expect(documented, name).toContain(name);
  });

  it('documents no token that does not exist', () => {
    for (const name of documented) {
      expect(Object.keys(theme), `${name} is documented but not declared in src/index.css`).toContain(name);
    }
  });

  it('documents the color values of both themes', () => {
    for (const theme of THEMES) {
      for (const accent of ACCENTS) {
        const colors = resolveColors(theme, accent);
        for (const value of Object.values(colors)) expect(docs.toUpperCase()).toContain(value);
      }
    }
  });
});
