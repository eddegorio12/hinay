import { useId, type ReactNode } from 'react';
import * as RadixRadioGroup from 'radix-ui/radio-group';
import { cn } from '../cn';

export interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
}

export interface RadioGroupProps<T extends string> {
  /** Visible group label; also the group's accessible name. */
  label: ReactNode;
  value: T;
  onValueChange: (value: T) => void;
  options: readonly RadioOption<T>[];
  name?: string;
  className?: string;
}

/**
 * One choice from a short list. Arrow keys move and select (Radix RadioGroup). Each
 * option is a full-width row at least 44 CSS px tall, so the whole row is the target.
 */
export function RadioGroup<T extends string>({
  label,
  value,
  onValueChange,
  options,
  name,
  className,
}: RadioGroupProps<T>) {
  const labelId = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <div id={labelId} className="mb-2 font-semibold">
        {label}
      </div>
      <RadixRadioGroup.Root
        aria-labelledby={labelId}
        value={value}
        onValueChange={(next) => onValueChange(next as T)}
        name={name}
        className="flex flex-col gap-1"
      >
        {options.map((option) => (
          <RadixRadioGroup.Item
            key={option.value}
            value={option.value}
            className="flex min-h-(--size-target) w-full items-center gap-3 rounded-md px-3 py-2 text-start hover:bg-surface-2 data-[state=checked]:bg-surface-2"
          >
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-border-strong in-data-[state=checked]:border-accent"
            >
              <RadixRadioGroup.Indicator className="block size-2.5 rounded-full bg-accent" />
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{option.label}</span>
              {option.description ? (
                <span className="block text-sm text-text-muted">{option.description}</span>
              ) : null}
            </span>
          </RadixRadioGroup.Item>
        ))}
      </RadixRadioGroup.Root>
    </div>
  );
}
