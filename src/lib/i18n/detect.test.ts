import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialLanguage, matchLanguage, resolveLanguage } from './detect';

describe('resolveLanguage', () => {
  it.each([
    [['tl'], 'fil'],
    [['tl', 'en-US'], 'fil'],
    [['fil-PH', 'en-PH'], 'fil'],
    [['en-PH', 'fil'], 'en'],
    [['en-US', 'tl-PH'], 'en'],
    [['ja', 'fil-PH', 'en'], 'fil'],
    [['ja', 'en-GB', 'fil'], 'en'],
    [['FIL_ph'], 'fil'],
    [[], 'en'],
    [['fr'], 'en'],
    [['fr', 'de'], 'en'],
  ] as const)('device languages %j -> %s', (device, expected) => {
    expect(resolveLanguage(null, device)).toBe(expected);
  });

  it('lets an explicit choice win over the device languages', () => {
    expect(resolveLanguage('en', ['fil'])).toBe('en');
    expect(resolveLanguage('en', ['tl', 'fil-PH'])).toBe('en');
    expect(resolveLanguage('fil', ['en-US'])).toBe('fil');
  });

  it('does not treat lookalike codes as English or Filipino', () => {
    expect(matchLanguage('eng')).toBeNull();
    expect(matchLanguage('fi')).toBeNull();
    expect(matchLanguage('tlh')).toBeNull();
  });
});

describe('initialLanguage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads navigator.languages', () => {
    vi.stubGlobal('navigator', { languages: ['tl', 'en-US'], language: 'tl' });
    expect(initialLanguage(null)).toBe('fil');
    expect(initialLanguage('en')).toBe('en');
  });

  it('falls back to navigator.language when languages is empty', () => {
    vi.stubGlobal('navigator', { languages: [], language: 'fil-PH' });
    expect(initialLanguage(null)).toBe('fil');
  });
});
