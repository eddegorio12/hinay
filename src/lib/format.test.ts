import { describe, expect, it } from 'vitest';
import {
  cmToFeetInches,
  feetInchesToCm,
  formatCurrency,
  formatDate,
  formatFoodMass,
  formatFoodVolume,
  formatHeight,
  formatMonth,
  formatNumber,
  formatTime,
  formatWeekday,
  formatWeight,
  fromDisplayFoodMass,
  fromDisplayFoodVolume,
  fromDisplayWeight,
  kgToLb,
  lbToKg,
  localeFor,
  toDisplayWeight,
} from './format';

// Browsers and ICU versions differ in the space before AM/PM (U+0020, U+00A0 or U+202F).
const normalizeSpaces = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

// Monday, 21 December 2026, 6:30 PM in Manila.
const MONDAY = new Date('2026-12-21T10:30:00Z');
const manila = { timeZone: 'Asia/Manila' };

describe('localeFor', () => {
  it('uses the Philippine region', () => {
    expect(localeFor('en')).toBe('en-PH');
    expect(localeFor('fil')).toBe('fil-PH');
  });
});

describe('formatCurrency', () => {
  it('shows whole pesos without decimals', () => {
    expect(formatCurrency(1500, 'en')).toBe('₱1,500');
    expect(formatCurrency(1500, 'fil')).toBe('₱1,500');
    expect(formatCurrency(1_250_000, 'en')).toBe('₱1,250,000');
  });

  it('shows centavos with 2 decimals', () => {
    expect(formatCurrency(42.5, 'en')).toBe('₱42.50');
    expect(formatCurrency(42.5, 'fil')).toBe('₱42.50');
    expect(formatCurrency(0.05, 'en')).toBe('₱0.05');
  });

  it('treats amounts that round to whole pesos as whole', () => {
    expect(formatCurrency(99.999, 'en')).toBe('₱100');
    expect(formatCurrency(-0.001, 'en')).toBe('₱0');
  });

  it('respects the currency setting and its minor units', () => {
    expect(formatCurrency(1500, 'en', 'JPY')).toBe('¥1,500');
    expect(formatCurrency(9.99, 'en', 'USD')).toBe('$9.99');
  });
});

describe('formatNumber', () => {
  it('groups digits for the locale', () => {
    expect(formatNumber(1234567.891, 'en')).toBe('1,234,567.89');
    expect(formatNumber(1234.5, 'fil')).toBe('1,234.5');
    expect(formatNumber(2.5, 'en', { minimumFractionDigits: 2 })).toBe('2.50');
  });
});

describe('dates and times', () => {
  it('names the weekday and month in Filipino', () => {
    expect(formatWeekday(MONDAY, 'fil', manila)).toBe('Lunes');
    expect(formatMonth(MONDAY, 'fil', manila)).toBe('Disyembre');
    expect(formatDate(MONDAY, 'fil', { ...manila, style: 'full' })).toBe('Lunes, Disyembre 21, 2026');
  });

  it('names the weekday and month in English', () => {
    expect(formatWeekday(MONDAY, 'en', manila)).toBe('Monday');
    expect(formatMonth(MONDAY, 'en', manila)).toBe('December');
    expect(formatDate(MONDAY, 'en', manila)).toBe('December 21, 2026');
  });

  it('formats times in the given time zone', () => {
    expect(normalizeSpaces(formatTime(MONDAY, 'en', manila))).toBe('6:30 PM');
    expect(normalizeSpaces(formatTime(MONDAY, 'en', { timeZone: 'UTC' }))).toBe('10:30 AM');
  });

  it('uses the time zone to decide the calendar day', () => {
    const lateSundayUtc = new Date('2026-12-20T20:00:00Z');
    expect(formatWeekday(lateSundayUtc, 'en', { timeZone: 'UTC' })).toBe('Sunday');
    expect(formatWeekday(lateSundayUtc, 'en', manila)).toBe('Monday');
  });
});

describe('units', () => {
  it('shows 70 kg as about 154 lb and back as 70 kg, without changing stored data', () => {
    const stored = Object.freeze({ weightKg: 70 });

    expect(formatWeight(stored.weightKg, 'imperial', 'en')).toBe('154.3 lb');
    const shown = toDisplayWeight(stored.weightKg, 'imperial');
    expect(Math.round(shown)).toBe(154);

    // Re-entering the displayed value converts back to (almost exactly) 70 kg.
    const entered = fromDisplayWeight(shown, 'imperial');
    expect(entered).toBeCloseTo(70, 1);
    expect(formatWeight(entered, 'metric', 'en')).toBe('70 kg');

    // Switching back to metric shows the untouched stored value.
    expect(formatWeight(stored.weightKg, 'metric', 'fil')).toBe('70 kg');
    expect(stored.weightKg).toBe(70);
  });

  it('converts exactly in both directions', () => {
    expect(lbToKg(kgToLb(70))).toBeCloseTo(70, 10);
    expect(feetInchesToCm(5, 9)).toBeCloseTo(175.26, 10);
    expect(cmToFeetInches(175)).toEqual({ feet: 5, inches: 9 });
    expect(cmToFeetInches(182.5)).toEqual({ feet: 6, inches: 0 });
    expect(fromDisplayFoodMass(1, 'imperial')).toBeCloseTo(28.35, 2);
    expect(fromDisplayFoodVolume(8, 'imperial')).toBeCloseTo(236.59, 2);
    expect(fromDisplayWeight(70, 'metric')).toBe(70);
  });

  it('formats height and food quantities in either unit system', () => {
    expect(formatHeight(175, 'metric', 'en')).toBe('175 cm');
    expect(formatHeight(175, 'imperial', 'en')).toBe('5 ft 9 in');
    expect(formatFoodMass(150, 'metric', 'fil')).toBe('150 g');
    expect(formatFoodMass(150, 'imperial', 'en')).toBe('5.3 oz');
    expect(formatFoodVolume(250, 'metric', 'en')).toBe('250 mL');
    expect(formatFoodVolume(250, 'imperial', 'en')).toBe('8.5 fl oz');
  });
});
