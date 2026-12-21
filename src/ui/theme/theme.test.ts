import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_MIRROR_KEY } from '@/lib/preferences';
import { applyTheme, clearThemeMirror, readThemeMirror, resolveTheme, writeThemeMirror } from './theme';
import { THEME_SCRIPT_CSP_HASH, inlineScripts } from './themeScript';
import { useApplyTheme } from './useApplyTheme';

const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

/** A controllable stand-in for window.matchMedia('(prefers-color-scheme: dark)'). */
function stubColorScheme(initial: 'dark' | 'light') {
  let dark = initial === 'dark';
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return query === '(prefers-color-scheme: dark)' ? dark : false;
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  return {
    set(scheme: 'dark' | 'light') {
      dark = scheme === 'dark';
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
}

function runInlineScript() {
  const [script] = inlineScripts(indexHtml);
  // Executes the exact pre-paint script shipped in index.html.
  new Function(script ?? '')();
}

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute('data-theme');
  root.removeAttribute('data-accent');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pre-paint theme script', () => {
  it('has the CSP hash recorded in themeScript.ts', () => {
    const scripts = inlineScripts(indexHtml);
    expect(scripts).toHaveLength(1);
    const hash = `sha256-${createHash('sha256')
      .update(scripts[0] ?? '', 'utf8')
      .digest('base64')}`;
    expect(hash, 'index.html changed: update THEME_SCRIPT_CSP_HASH (see docs/design-system.md)').toBe(
      THEME_SCRIPT_CSP_HASH,
    );
  });

  it('reads the mirror key from the shared contract', () => {
    expect(inlineScripts(indexHtml)[0]).toContain(`'${THEME_MIRROR_KEY}'`);
  });

  const cases: [string, string | null, 'dark' | 'light', string, string][] = [
    ['no mirror, light device', null, 'light', 'light', 'lime'],
    ['no mirror, dark device', null, 'dark', 'dark', 'lime'],
    ['stored dark on a light device', '{"theme":"dark","accent":"mint"}', 'light', 'dark', 'mint'],
    ['stored light on a dark device', '{"theme":"light","accent":"apricot"}', 'dark', 'light', 'apricot'],
    ['stored system', '{"theme":"system","accent":"lavender"}', 'dark', 'dark', 'lavender'],
    ['garbage JSON', '{not json', 'light', 'light', 'lime'],
    ['JSON null', 'null', 'dark', 'dark', 'lime'],
    ['unknown values', '{"theme":"neon","accent":"pink"}', 'light', 'light', 'lime'],
    ['wrong types', '{"theme":["dark"],"accent":42}', 'light', 'light', 'lime'],
  ];

  it.each(cases)('%s', (_name, stored, device, theme, accent) => {
    stubColorScheme(device);
    if (stored !== null) localStorage.setItem(THEME_MIRROR_KEY, stored);
    runInlineScript();
    expect(root.dataset.theme).toBe(theme);
    expect(root.dataset.accent).toBe(accent);

    // The React-side API resolves the same mirror to the same result.
    const mirror = readThemeMirror();
    applyTheme(mirror.theme ?? 'system', mirror.accent ?? 'lime');
    expect(root.dataset.theme).toBe(theme);
    expect(root.dataset.accent).toBe(accent);
  });

  it('survives storage that throws', () => {
    stubColorScheme('dark');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    runInlineScript();
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.accent).toBe('lime');
  });
});

describe('theme API', () => {
  it('resolves system from the device and explicit choices as given', () => {
    stubColorScheme('light');
    expect(resolveTheme('system')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
    stubColorScheme('dark');
    expect(resolveTheme('system')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
  });

  it('falls back to light when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(resolveTheme('system')).toBe('light');
  });

  it('writes, reads and clears the mirror', () => {
    writeThemeMirror('dark', 'lavender');
    expect(JSON.parse(localStorage.getItem(THEME_MIRROR_KEY) ?? '')).toEqual({
      theme: 'dark',
      accent: 'lavender',
    });
    expect(readThemeMirror()).toEqual({ theme: 'dark', accent: 'lavender' });
    clearThemeMirror();
    expect(localStorage.getItem(THEME_MIRROR_KEY)).toBeNull();
    expect(readThemeMirror()).toEqual({});
  });

  it('does not throw when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => writeThemeMirror('dark', 'lime')).not.toThrow();
  });
});

describe('useApplyTheme', () => {
  it('follows the device scheme live while set to system', () => {
    const scheme = stubColorScheme('light');
    const { result } = renderHook(() => useApplyTheme('system', 'lime'));
    expect(result.current).toBe('light');
    expect(root.dataset.theme).toBe('light');

    act(() => scheme.set('dark'));
    expect(result.current).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('keeps an explicit choice when the device scheme changes, and mirrors it', () => {
    const scheme = stubColorScheme('light');
    const { result, rerender } = renderHook(({ theme, accent }) => useApplyTheme(theme, accent), {
      initialProps: { theme: 'dark' as const, accent: 'mint' as const } as {
        theme: 'dark' | 'system';
        accent: 'mint' | 'apricot';
      },
    });
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.accent).toBe('mint');
    expect(readThemeMirror()).toEqual({ theme: 'dark', accent: 'mint' });

    act(() => scheme.set('dark'));
    act(() => scheme.set('light'));
    expect(result.current).toBe('dark');

    rerender({ theme: 'system', accent: 'apricot' });
    expect(result.current).toBe('light');
    expect(root.dataset.accent).toBe('apricot');
    expect(readThemeMirror()).toEqual({ theme: 'system', accent: 'apricot' });
  });

  it('removes its scheme listener on unmount', () => {
    const scheme = stubColorScheme('dark');
    const { unmount } = renderHook(() => useApplyTheme('system', 'lime'));
    expect(scheme.listenerCount()).toBeGreaterThan(0);
    unmount();
    expect(scheme.listenerCount()).toBe(0);
  });
});
