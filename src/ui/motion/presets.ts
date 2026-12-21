import { useReducedMotion, type Transition } from 'motion/react';
import { DURATION_MS, REDUCED_MOTION_FADE_MS } from '../tokens';

export interface MotionPreset {
  initial: Record<string, number>;
  animate: Record<string, number>;
  exit: Record<string, number>;
  transition: Transition;
}

const EASE_EMPHASIZED = [0.05, 0.7, 0.1, 1] as const;

/** Section and page changes: a short rise with a fade. */
export const SECTION_TRANSITION: MotionPreset = {
  initial: { opacity: 0, y: 24, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: DURATION_MS.slow / 1000, ease: EASE_EMPHASIZED },
};

/** What every preset becomes when the user asks for reduced motion: a fade of at most 150 ms. */
export const REDUCED_TRANSITION: MotionPreset = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: REDUCED_MOTION_FADE_MS / 1000, ease: 'linear' },
};

/** Returns the preset, or a plain fade when the device requests reduced motion. */
export function usePresetTransition(preset: MotionPreset = SECTION_TRANSITION): MotionPreset {
  const reduce = useReducedMotion();
  return reduce ? REDUCED_TRANSITION : preset;
}
