import { useId } from 'react';

/** A labelled meter of a value against its target (today's energy or protein). */
export function TargetMeter({
  label,
  value,
  target,
  text,
}: {
  label: string;
  value: number;
  target: number;
  text: string;
}) {
  const id = useId();
  const pct = Math.min(100, Math.round((value / target) * 100));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-3 text-sm">
        <span id={id} className="font-semibold">
          {label}
        </span>
        <span className="text-text-muted">{text}</span>
      </div>
      <meter
        aria-labelledby={id}
        min={0}
        max={target}
        value={Math.min(value, target)}
        className="h-2 w-full"
        title={`${pct}%`}
      />
    </div>
  );
}
