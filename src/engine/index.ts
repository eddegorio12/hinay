/**
 * Hinay planning engine.
 *
 * This module is intentionally PURE TypeScript:
 * - no React, no Dexie, no i18next, no DOM or browser globals;
 * - plain data in, plain data out;
 * - deterministic: randomness must be seeded, and the current time is passed in.
 *
 * ESLint enforces these rules (see eslint.config.js).
 */
export { ENGINE_VERSION } from './version.ts';
export * from './basket.ts';
export * from './catalog.ts';
export * from './categories.ts';
export * from './dates.ts';
export * from './exclusions.ts';
export * from './grocery.ts';
export {
  planWeek,
  PlanError,
  PLAN_DAYS,
  MEAL_SLOTS,
  MAX_DAYS_PER_RECIPE,
  AIM_TOLERANCE,
  RICE_CHOICES,
} from './plan.ts';
export * from './prices.ts';
export * from './random.ts';
export * from './reasons.ts';
export * from './targets.ts';
export type * from './types.ts';
