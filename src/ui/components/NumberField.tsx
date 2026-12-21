import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '../cn';

export interface NumberFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'id' | 'value' | 'onChange' | 'inputMode'
> {
  label: string;
  /** The raw text the user typed; parsing happens in the caller, so partial input is never lost. */
  value: string;
  onValueChange: (value: string) => void;
  hint?: string | undefined;
  error?: string | undefined;
  /** Whole numbers only (numeric keypad) or decimals allowed. */
  decimal?: boolean;
}

/**
 * A labelled number input. Uses a text input with a numeric keypad rather than
 * type="number", which mangles partial input and ignores locale. The hint and
 * error are announced with the field.
 */
export function NumberField({
  label,
  value,
  onValueChange,
  hint,
  error,
  decimal = false,
  className,
  ...props
}: NumberFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={decimal ? 'decimal' : 'numeric'}
        autoComplete="off"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-[var(--size-target)] rounded-md border border-border-strong bg-surface px-3 text-base text-text',
          error && 'border-danger',
          className,
        )}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
