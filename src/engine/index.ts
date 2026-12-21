/**
 * Forma planning engine.
 *
 * This module is intentionally PURE TypeScript:
 * - no React, no Dexie, no i18next, no DOM or browser globals;
 * - plain data in, plain data out;
 * - deterministic: randomness must be seeded, and the current time is passed in.
 *
 * ESLint enforces these rules (see eslint.config.js). The planning engine
 * itself arrives with the vertical-slice change.
 */
export const ENGINE_VERSION = 0;
