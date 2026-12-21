import { describe, expect, it } from 'vitest';
import {
  bundledResources,
  discoveredLanguages,
  listLocaleLanguages,
  loadLanguageResources,
  namespaces,
  parseLocalePath,
} from './resources';

describe('locale discovery', () => {
  it('finds every language folder under locales/, English first', () => {
    expect(discoveredLanguages[0]).toBe('en');
    expect(discoveredLanguages).toContain('fil');
    expect(namespaces).toContain('common');
  });

  it('bundles English only', () => {
    expect(Object.keys(bundledResources())).toEqual(['en']);
  });

  it('lazy-loads Filipino resources', async () => {
    const fil = await loadLanguageResources('fil');
    expect(fil.common?.nav).toMatchObject({ today: 'Ngayon' });
  });

  it('resolves to no resources for a language without files', async () => {
    expect(await loadLanguageResources('zz')).toEqual({});
  });

  it('parses locale paths', () => {
    expect(parseLocalePath('/locales/fil/common.json')).toEqual({ language: 'fil', namespace: 'common' });
    expect(parseLocalePath('/content/ph/manifest.json')).toBeNull();
    expect(
      listLocaleLanguages(['/locales/xx/common.json', '/locales/en/common.json', '/locales/fil/a.json']),
    ).toEqual(['en', 'fil', 'xx']);
  });
});
