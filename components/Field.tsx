import type { ReactNode } from "react";

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Short unit shown inside the box, e.g. "₹" or "₹ cr". */
  prefix?: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  placeholder?: string;
  inputMode?: "decimal" | "numeric" | "text";
  /** Extra control on the right, e.g. a unit selector. */
  addon?: ReactNode;
  /** Small tag after the label, e.g. "Edited by you". Part of the label for screen readers. */
  tag?: ReactNode;
}

/**
 * A labelled text input. We use type="text" + inputMode="decimal" instead of
 * type="number" so users can type Indian commas (1,31,825) and so the scroll
 * wheel can't silently change values.
 */
export function Field({
  id,
  label,
  value,
  onChange,
  prefix,
  hint,
  error,
  optional,
  placeholder,
  inputMode = "decimal",
  addon,
  tag,
}: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="ml-1 font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>}
        {tag}
      </label>
      <div className="flex gap-2">
        <div
          className={`flex flex-1 items-center rounded-lg border bg-white px-3 dark:bg-zinc-900 ${
            error
              ? "border-red-500 dark:border-red-400"
              : "border-zinc-300 focus-within:border-teal-600 dark:border-zinc-700 dark:focus-within:border-teal-400"
          }`}
        >
          {prefix && (
            <span className="mr-2 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true">
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode={inputMode}
            autoComplete="off"
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="w-full min-w-0 bg-transparent py-2.5 text-base tabular-nums outline-none placeholder:text-zinc-400 focus-visible:outline-none dark:placeholder:text-zinc-500"
          />
        </div>
        {addon}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-xs text-zinc-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
    </div>
  );
}
