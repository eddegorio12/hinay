import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import * as RadixSwitch from 'radix-ui/switch';
import { cn } from '../cn';

export interface SwitchProps extends Omit<ComponentPropsWithRef<typeof RadixSwitch.Root>, 'children' | 'id'> {
  /** Visible label; also the switch's accessible name. */
  label: ReactNode;
  description?: ReactNode;
}

/** An on/off setting that applies immediately. The whole control is at least 44 x 44 CSS px. */
export function Switch({ label, description, className, ...props }: SwitchProps) {
  const id = useId();
  const descriptionId = `${id}-description`;
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {description ? (
          <p id={descriptionId} className="text-sm text-text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <RadixSwitch.Root
        id={id}
        aria-describedby={description ? descriptionId : undefined}
        className="group relative inline-flex h-(--size-target) w-[max(3.5rem,44px)] shrink-0 items-center rounded-full disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0.5 top-1/2 h-7 -translate-y-1/2 rounded-full border-2 border-border-strong bg-surface-2 group-data-[state=checked]:border-accent group-data-[state=checked]:bg-accent"
        />
        <RadixSwitch.Thumb className="relative block size-5 translate-x-2 rounded-full bg-text-muted motion-safe:transition-transform data-[state=checked]:translate-x-[1.75rem] data-[state=checked]:bg-on-accent" />
      </RadixSwitch.Root>
    </div>
  );
}
