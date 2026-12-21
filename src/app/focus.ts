import { useEffect, type RefObject } from 'react';

/**
 * Moves focus to a screen's main heading after in-app navigation, so keyboard and
 * screen-reader users land on the new content (app-shell spec: keyboard operation).
 * The first screen after load is left alone, so the browser's default focus applies.
 */
let hasNavigated = false;

export function markInAppNavigation(): void {
  hasNavigated = true;
}

/** For tests. */
export function resetNavigationFocus(): void {
  hasNavigated = false;
}

export function useFocusHeadingOnNavigate(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (hasNavigated) ref.current?.focus({ preventScroll: false });
  }, [ref]);
}
