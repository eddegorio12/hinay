import { useId, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../cn';

export interface CheckboxProps {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}

/** A full-width checkbox row at least 44 CSS px tall; the whole row is the target. */
export function Checkbox({ label, description, checked, onCheckedChange, className }: CheckboxProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-[var(--size-target)] cursor-pointer items-start gap-3 rounded-md px-1 py-2',
        className,
      )}
    >
      <span className="relative mt-0.5 flex size-6 shrink-0 items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className="peer absolute inset-0 size-6 cursor-pointer appearance-none rounded-sm border-2 border-border-strong bg-surface checked:border-accent checked:bg-accent"
        />
        <Check
          aria-hidden="true"
          className="pointer-events-none relative size-4 text-on-accent opacity-0 peer-checked:opacity-100"
          strokeWidth={3}
        />
      </span>
      <span className="flex flex-col">
        <span className="font-medium">{label}</span>
        {description ? <span className="text-sm text-text-muted">{description}</span> : null}
      </span>
    </label>
  );
}
