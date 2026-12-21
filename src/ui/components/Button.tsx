import type { ComponentPropsWithRef } from 'react';
import { cn } from '../cn';
import { buttonClasses, type ButtonVariant } from './buttonStyles';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /**
   * primary: the one main action of a screen (at most one per screen).
   * secondary: alternative actions. tertiary: low-emphasis actions.
   * danger: confirming a destructive action, usually inside an AlertDialog.
   */
  variant?: ButtonVariant;
  /** Stretch to the width of the container. */
  block?: boolean;
}

export function Button({
  variant = 'secondary',
  block = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={cn(buttonClasses(variant, block), className)}
      {...props}
    />
  );
}
