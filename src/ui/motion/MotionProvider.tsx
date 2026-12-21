import type { ReactNode } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';

const loadFeatures = () => import('./features').then((module) => module.default);

/**
 * Wrap the app once. `m` components render immediately and start animating when the
 * feature bundle has loaded. `reducedMotion="user"` makes Motion drop transform and
 * layout animations when the device asks for reduced motion; usePresetTransition
 * additionally swaps movement for short fades.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
