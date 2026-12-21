import { useRef, type ReactNode } from 'react';
import { useFocusHeadingOnNavigate } from './focus';

/** A screen's single h1. Receives focus after in-app navigation. */
export function ScreenHeading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useFocusHeadingOnNavigate(ref);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-3xl font-extrabold tracking-tight text-text outline-offset-4">
      {children}
    </h1>
  );
}
