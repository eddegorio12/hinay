/**
 * Locale-aware formatting and unit conversion for display and input boundaries.
 *
 * - Locales are "<language>-PH" (en-PH, fil-PH) for the Philippines launch.
 * - Dates and times use the device time zone unless `timeZone` is passed (tests pass
 *   one so results do not depend on the machine running them).
 * - Stored quantities are always metric (kg, cm, g, ml). Convert only when showing a
 *   value or reading user input; never write a converted value back to storage.
 *
 * Intl caveats (Node ICU vs browsers): Node 22+ ships full ICU, and the outputs tested
 * here ("₱1,500", "Lunes", "Disyembre", "154.3 lb") match current Chrome, Firefox and
 * Safari. Older Safari/WebKit and Android WebViews may ship older CLDR data, so short
 * Filipino month abbreviations, the AM/PM marker and the space before units can differ
 * (some versions use a narrow no-break space U+202F before AM/PM). Never compare
 * formatted strings in app logic; tests normalize whitespace where it matters.
 */
import type { Language, UnitSystem } from '@/lib/preferences';

/** BCP 47 locale for a language, e.g. "fil" -> "fil-PH". */
export function localeFor(language: Language): string {
  return `${language}-PH`;
}

export interface DateOptions {
  /** IANA time zone, e.g. "Asia/Manila". Defaults to the device time zone. */
  timeZone?: string;
}

// Intl formatters are relatively expensive to build; cache them by locale and options.
const numberFormats = new Map<string, Intl.NumberFormat>();
function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, format);
  }
  return format;
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, format);
  }
  return format;
}

// ---------------------------------------------------------------------------
// Money and numbers

/**
 * Formats money in the user's currency (Settings.currency, PHP by default).
 * Whole amounts drop the decimals ("₱1,500"); otherwise the currency's minor units are
 * shown ("₱42.50").
 */
export function formatCurrency(amount: number, language: Language, currency = 'PHP'): string {
  const locale = localeFor(language);
  const minorDigits =
    numberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const factor = 10 ** minorDigits;
  const isWhole = Math.round(amount * factor) % factor === 0;
  const digits = isWhole ? 0 : minorDigits;
  return numberFormat(locale, {
    style: 'currency',
    currency,
    // Avoid '-₱0' when a tiny negative amount rounds to zero.
    signDisplay: 'negative',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

/** Formats a plain number with the locale's digit grouping (up to 2 decimals by default). */
export function formatNumber(
  value: number,
  language: Language,
  options: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {},
): string {
  return numberFormat(localeFor(language), { maximumFractionDigits: 2, ...options }).format(value);
}

// ---------------------------------------------------------------------------
// Dates and times

export type DateStyle = 'full' | 'long' | 'medium' | 'short';

/** A calendar date, e.g. "Disyembre 21, 2026" (long, default), "Lunes, Disyembre 21, 2026" (full) or "Dis 21, 2026" (medium). */
export function formatDate(
  date: Date,
  language: Language,
  options: DateOptions & { style?: DateStyle } = {},
): string {
  return dateFormat(localeFor(language), {
    dateStyle: options.style ?? 'long',
    timeZone: options.timeZone,
  }).format(date);
}

/** A weekday name, e.g. "Lunes" / "Monday" (long) or "Lun" / "Mon" (short). */
export function formatWeekday(
  date: Date,
  language: Language,
  options: DateOptions & { width?: 'long' | 'short' | 'narrow' } = {},
): string {
  return dateFormat(localeFor(language), {
    weekday: options.width ?? 'long',
    timeZone: options.timeZone,
  }).format(date);
}

/** A month name, e.g. "Disyembre" / "December" (long) or "Dis" / "Dec" (short). */
export function formatMonth(
  date: Date,
  language: Language,
  options: DateOptions & { width?: 'long' | 'short' | 'narrow' } = {},
): string {
  return dateFormat(localeFor(language), {
    month: options.width ?? 'long',
    timeZone: options.timeZone,
  }).format(date);
}

/** A time of day, e.g. "6:30 PM". */
export function formatTime(date: Date, language: Language, options: DateOptions = {}): string {
  return dateFormat(localeFor(language), { timeStyle: 'short', timeZone: options.timeZone }).format(date);
}

// ---------------------------------------------------------------------------
// Unit conversion (exact international definitions)

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const G_PER_OZ = 28.349523125;
/** US customary fluid ounce. */
export const ML_PER_FL_OZ = 29.5735295625;

export const kgToLb = (kg: number): number => kg / KG_PER_LB;
export const lbToKg = (lb: number): number => lb * KG_PER_LB;
export const gToOz = (g: number): number => g / G_PER_OZ;
export const ozToG = (oz: number): number => oz * G_PER_OZ;
export const mlToFlOz = (ml: number): number => ml / ML_PER_FL_OZ;
export const flOzToMl = (flOz: number): number => flOz * ML_PER_FL_OZ;

/** Splits a height into whole feet and rounded inches, carrying 12 in to the next foot. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / INCHES_PER_FOOT), inches: totalInches % INCHES_PER_FOOT };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * INCHES_PER_FOOT + inches) * CM_PER_INCH;
}

const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

// ---------------------------------------------------------------------------
// Display <-> storage boundaries. Storage is always metric.

/** Body weight to show in an input, in the user's unit (kg or lb), to 0.1. */
export function toDisplayWeight(kg: number, units: UnitSystem): number {
  return round(units === 'imperial' ? kgToLb(kg) : kg, 1);
}

/** Body weight entered by the user, in the user's unit, converted to kg for storage. */
export function fromDisplayWeight(value: number, units: UnitSystem): number {
  return units === 'imperial' ? lbToKg(value) : value;
}

/** Food mass to show in an input (g or oz). Grams to whole numbers, ounces to 0.1. */
export function toDisplayFoodMass(g: number, units: UnitSystem): number {
  return units === 'imperial' ? round(gToOz(g), 1) : round(g, 0);
}

export function fromDisplayFoodMass(value: number, units: UnitSystem): number {
  return units === 'imperial' ? ozToG(value) : value;
}

/** Food volume to show in an input (ml or fl oz). */
export function toDisplayFoodVolume(ml: number, units: UnitSystem): number {
  return units === 'imperial' ? round(mlToFlOz(ml), 1) : round(ml, 0);
}

export function fromDisplayFoodVolume(value: number, units: UnitSystem): number {
  return units === 'imperial' ? flOzToMl(value) : value;
}

function formatUnit(value: number, unit: string, language: Language, maximumFractionDigits: number): string {
  return numberFormat(localeFor(language), {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits,
  }).format(value);
}

/** "70 kg" or "154.3 lb". */
export function formatWeight(kg: number, units: UnitSystem, language: Language): string {
  return formatUnit(toDisplayWeight(kg, units), units === 'imperial' ? 'pound' : 'kilogram', language, 1);
}

/** "175 cm" or "5 ft 9 in". */
export function formatHeight(cm: number, units: UnitSystem, language: Language): string {
  if (units === 'metric') return formatUnit(cm, 'centimeter', language, 0);
  const { feet, inches } = cmToFeetInches(cm);
  return `${formatUnit(feet, 'foot', language, 0)} ${formatUnit(inches, 'inch', language, 0)}`;
}

/** "150 g" or "5.3 oz". */
export function formatFoodMass(g: number, units: UnitSystem, language: Language): string {
  return formatUnit(toDisplayFoodMass(g, units), units === 'imperial' ? 'ounce' : 'gram', language, 1);
}

/** "250 ml" or "8.5 fl oz". */
export function formatFoodVolume(ml: number, units: UnitSystem, language: Language): string {
  return formatUnit(
    toDisplayFoodVolume(ml, units),
    units === 'imperial' ? 'fluid-ounce' : 'milliliter',
    language,
    1,
  );
}
