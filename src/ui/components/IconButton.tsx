import type { ComponentPropsWithRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../cn';

export interface IconButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'aria-label' | 'aria-labelledby' | 'children'
> {
  /** Accessible name. Required: an icon alone has no name for assistive technology. */
  label: string;
  icon: LucideIcon;
  variant?: 'secondary' | 'tertiary';
}

/** An icon-only button. The visible icon is 24 px; the target is at least 44 x 44 CSS px. */
export function IconButton({
  label,
  icon: Icon,
  variant = 'tertiary',
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex size-(--size-target) shrink-0 items-center justify-center rounded-full text-text transition-[background-color] disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'secondary'
          ? 'border-2 border-border-strong bg-surface-2 hover:bg-border'
          : 'hover:bg-surface-2',
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" focusable="false" size={24} strokeWidth={2} />
    </button>
  );
}
