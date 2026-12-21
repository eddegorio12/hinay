import { describe, expect, it } from 'vitest';
import { INSTALL_SNOOZE_DAYS, isIos, shouldSuggestInstall } from './installPrompt';

const now = new Date('2026-12-21T09:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

describe('shouldSuggestInstall', () => {
  it('suggests when installation is possible and never dismissed', () => {
    expect(shouldSuggestInstall('prompt', null, now)).toBe(true);
    expect(shouldSuggestInstall('ios', null, now)).toBe(true);
  });

  it('never suggests when already installed or impossible', () => {
    expect(shouldSuggestInstall('installed', null, now)).toBe(false);
    expect(shouldSuggestInstall('none', null, now)).toBe(false);
  });

  it(`stays quiet for ${INSTALL_SNOOZE_DAYS} days after a dismissal`, () => {
    expect(shouldSuggestInstall('prompt', daysAgo(0), now)).toBe(false);
    expect(shouldSuggestInstall('prompt', daysAgo(29.9), now)).toBe(false);
    expect(shouldSuggestInstall('prompt', daysAgo(30), now)).toBe(true);
    expect(shouldSuggestInstall('ios', daysAgo(45), now)).toBe(true);
  });

  it('treats an unreadable dismissal date as never dismissed', () => {
    expect(shouldSuggestInstall('prompt', 'not a date', now)).toBe(true);
  });
});

describe('isIos', () => {
  it('detects iPhone and iPadOS desktop-class Safari', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isIos('Mozilla/5.0 (Linux; Android 15; Pixel 7)', 5)).toBe(false);
  });
});
