import { useId, type ReactNode } from 'react';
import * as RadixSelect from 'radix-ui/select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../cn';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  /** Visible label; also the trigger's accessible name. */
  label: ReactNode;
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SelectOption<T>[];
  className?: string;
  disabled?: boolean;
}

/** Choose one option from a longer list (Radix Select: keyboard, typeahead, screen-reader support). */
export function Select<T extends string>({
  label,
  value,
  onValueChange,
  options,
  className,
  disabled,
}: SelectProps<T>) {
  const id = useId();
  const labelId = `${id}-label`;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <span id={labelId} className="font-semibold">
        {label}
      </span>
      <RadixSelect.Root value={value} onValueChange={(next) => onValueChange(next as T)} disabled={disabled}>
        <RadixSelect.Trigger
          id={id}
          aria-labelledby={`${labelId} ${id}`}
          className="inline-flex min-h-(--size-target) w-full items-center justify-between gap-2 rounded-md border-2 border-border-strong bg-surface-2 px-4 py-2 text-start disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RadixSelect.Value />
          <RadixSelect.Icon>
            <ChevronDown aria-hidden="true" size={20} />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            className="z-50 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) min-w-[12rem] overflow-hidden rounded-md border-2 border-border-strong bg-surface-2 text-text shadow-raised"
          >
            <RadixSelect.Viewport className="p-1">
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={option.value}
                  className="flex min-h-(--size-target) cursor-default items-center gap-2 rounded-sm px-3 py-2 outline-none select-none data-highlighted:outline-3 data-highlighted:-outline-offset-3 data-highlighted:outline-accent"
                >
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator className="ms-auto">
                    <Check aria-hidden="true" size={20} className="text-accent" />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </div>
  );
}
