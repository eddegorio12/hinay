/**
 * Collection rules shared by content validation and the planning engine.
 * The engine owns them (it may only import from inside src/engine), so this
 * module re-exports them for content tooling.
 */
export {
  allowedUnder,
  COVERAGE,
  DIET_TAGS,
  EXCLUSION_TAGS,
  EXCLUSIONS,
  type DietTag as DietTagName,
  type Exclusion,
} from '../../src/engine/exclusions.ts';
