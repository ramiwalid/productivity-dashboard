"use client";

/** A small either/or switch, such as Month and List. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex h-11 rounded-xl border bg-surface p-1">
      {(Object.entries(options) as [T, string][]).map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="rounded-lg px-4 font-medium text-muted hover:text-ink aria-pressed:bg-brand aria-pressed:text-white"
        >
          {text}
        </button>
      ))}
    </div>
  );
}
