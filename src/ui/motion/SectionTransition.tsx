import type { ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { SECTION_TRANSITION, usePresetTransition, type MotionPreset } from './presets';

interface SectionTransitionProps {
  /** Changing the key animates the old content out and the new content in. */
  sectionKey: string;
  children: ReactNode;
  preset?: MotionPreset;
  className?: string;
}

/** Animates between sections. With reduced motion it only fades (150 ms or less). */
export function SectionTransition({
  sectionKey,
  children,
  preset = SECTION_TRANSITION,
  className,
}: SectionTransitionProps) {
  const { initial, animate, exit, transition } = usePresetTransition(preset);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={sectionKey}
        className={className}
        data-section={sectionKey}
        initial={initial}
        animate={animate}
        exit={exit}
        transition={transition}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}
