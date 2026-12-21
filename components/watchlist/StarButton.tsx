"use client";

import { useWatchlist } from "./useWatchlist";

interface StarButtonProps {
  ticker: string;
  name: string;
  /** "icon" for cards, "full" (icon + text) for the stock page header. */
  variant?: "icon" | "full";
}

/** Add/remove a company from the watchlist. aria-pressed tells screen readers the state. */
export function StarButton({
  ticker,
  name,
  variant = "icon",
}: StarButtonProps) {
  const { has, toggle } = useWatchlist();
  const on = has(ticker);
  const label = on
    ? `Remove ${name} from watchlist`
    : `Add ${name} to watchlist`;

  return (
    <button
      type="button"
      onClick={() => toggle(ticker)}
      aria-pressed={on}
      aria-label={variant === "icon" ? label : undefined}
      title={label}
      className={`relative z-10 inline-flex items-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors ${
        variant === "icon" ? "h-9 w-9 justify-center" : "px-3 py-2"
      } ${
        on
          ? "border-accent bg-accent-soft text-accent-strong"
          : "border-line bg-surface text-muted hover:border-accent hover:text-foreground"
      }`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      >
        <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" />
      </svg>
      {variant === "full" && (on ? "In watchlist" : "Add to watchlist")}
    </button>
  );
}
