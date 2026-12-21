import { cn } from '../cn';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';

const BASE =
  'inline-flex min-h-(--size-target) min-w-(--size-target) items-center justify-center gap-2 rounded-full px-5 py-2 text-center text-base font-semibold transition-[filter,background-color] disabled:cursor-not-allowed disabled:opacity-50';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:brightness-110 active:brightness-95',
  secondary: 'border-2 border-border-strong bg-surface-2 text-text hover:bg-border',
  tertiary: 'bg-transparent text-accent underline-offset-4 hover:underline',
  danger: 'bg-danger text-on-danger hover:brightness-110 active:brightness-95',
};

/** Button classes, for elements that must look like a button (for example a Radix Close). */
export function buttonClasses(variant: ButtonVariant = 'secondary', block = false): string {
  return cn(BASE, VARIANT[variant], block && 'w-full');
}
