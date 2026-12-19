import type { ReactNode } from "react";

interface ResultCardProps {
  label: string;
  /** Main number. Omit when there is a `note` instead (e.g. loss-making). */
  value?: string;
  /** Smaller line under the value, e.g. "₹2.6 lakh crore" or "P/E 82x". */
  secondary?: string;
  /** General formula, e.g. "Share price ÷ EPS". */
  formula: string;
  /** The formula with this company's numbers plugged in. */
  working?: string;
  /** One line of plain English. */
  meaning: ReactNode;
  /** Shown instead of a value when the metric can't be calculated. */
  note?: string;
  highlight?: boolean;
}

export function ResultCard({
  label,
  value,
  secondary,
  formula,
  working,
  meaning,
  note,
  highlight,
}: ResultCardProps) {
  return (
    <article
      className={`flex flex-col gap-2 rounded-2xl border p-4 sm:p-5 ${
        highlight
          ? "border-teal-600/40 bg-teal-50 dark:border-teal-400/30 dark:bg-teal-950/40"
          : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      }`}
    >
      {/* A <dl> pairs label and value so screen readers read them together. */}
      <dl className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">{label}</dt>
        <dd className="m-0">
          {value !== undefined ? (
            <span
              className={`block font-semibold tabular-nums tracking-tight break-words ${
                highlight ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"
              }`}
            >
              {value}
            </span>
          ) : (
            <span className="block text-base font-medium text-amber-700 dark:text-amber-400">{note}</span>
          )}
          {secondary && (
            <span className="mt-0.5 block text-sm tabular-nums text-zinc-600 dark:text-zinc-400">{secondary}</span>
          )}
        </dd>
      </dl>
      <div className="rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs leading-relaxed text-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300">
        <p>
          <span className="sr-only">Formula: </span>
          {formula}
        </p>
        {working && (
          <p className="text-zinc-500 dark:text-zinc-400">
            <span className="sr-only">With these numbers: </span>
            {working}
          </p>
        )}
      </div>
      <p className="text-sm leading-relaxed">{meaning}</p>
    </article>
  );
}
