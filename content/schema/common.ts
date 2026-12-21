import { z } from 'zod';

/** ISO 8601 calendar date, for example 2026-12-21. */
export const isoDate = z.iso.date();

/** Stable id for a content entry: lowercase words joined by hyphens, for example "egg-tray-30". */
export const contentId = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single hyphens');

/** Text in every language the Philippines collection provides. */
export const localizedText = z.strictObject({
  en: z.string().trim().min(1, 'English text is required'),
  fil: z.string().trim().min(1, 'Filipino text is required'),
});

export type LocalizedText = z.infer<typeof localizedText>;

/** Optional free-text note explaining an assumption, conversion or substitute. */
export const note = z.string().trim().min(1).optional();
