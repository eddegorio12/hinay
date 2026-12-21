import type { HTMLAttributes } from 'react';
import { cn } from '../cn';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li';
}

/** A Graphite (dark) or white (light) surface that groups related content. */
export function Card({ as: Element = 'div', className, ...props }: CardProps) {
  return <Element className={cn('min-w-0 rounded-lg bg-surface p-5 text-text', className)} {...props} />;
}
