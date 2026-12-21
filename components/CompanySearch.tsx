"use client";

import { useEffect, useId, useState } from "react";
import type { CompanyDataProvider, CompanySummary } from "@/lib/data/provider";

interface CompanySearchProps {
  provider: CompanyDataProvider;
  onSelect: (ticker: string) => void;
  /** Top-bar style: label hidden visually (still read by screen readers), no hint. */
  compact?: boolean;
}

/**
 * Accessible combobox (WAI-ARIA 1.2 pattern): the input owns a listbox of
 * results, arrow keys move the highlighted option, Enter picks it, Escape
 * closes, and a live region announces how many results there are.
 */
export function CompanySearch({
  provider,
  onSelect,
  compact = false,
}: CompanySearchProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanySummary[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    let cancelled = false; // ignore answers to older queries that arrive late
    provider.search(query).then((r) => {
      if (cancelled) return;
      setResults(r);
      setActive(r.length > 0 ? 0 : -1);
    });
    return () => {
      cancelled = true;
    };
  }, [provider, query]);

  function choose(c: CompanySummary) {
    onSelect(c.ticker);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (results.length ? (a + 1) % results.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) =>
        results.length ? (a - 1 + results.length) % results.length : -1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && active >= 0 && results[active]) choose(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && query.trim() !== "";
  const status =
    query.trim() === ""
      ? ""
      : results.length === 0
        ? "No companies found"
        : `${results.length} result${results.length > 1 ? "s" : ""}`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={compact ? "sr-only" : "text-sm font-semibold"}
      >
        Find a company
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={
            showList && active >= 0 ? `${id}-opt-${active}` : undefined
          }
          aria-describedby={compact ? undefined : `${id}-hint`}
          autoComplete="off"
          placeholder="Name or ticker, e.g. MRF or Zomato"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className={`w-full rounded-lg border px-3 text-base outline-none placeholder:text-muted/70 focus-visible:outline-none ${
            compact
              ? "border-transparent bg-surface-muted py-2 focus:border-accent"
              : "border-zinc-300 bg-white py-2.5 focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-teal-400"
          }`}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching companies"
          hidden={!showList}
          className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
        >
          {results.map((c, i) => (
            <li
              key={c.ticker}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown + preventDefault: pick before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                choose(c);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 ${
                i === active ? "bg-teal-50 dark:bg-teal-950/60" : ""
              }`}
            >
              <span className="font-medium">{c.name}</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {c.exchange}: {c.ticker}
              </span>
            </li>
          ))}
          {results.length === 0 && (
            <li
              role="option"
              aria-selected={false}
              aria-disabled="true"
              className="px-3 py-2.5 text-sm text-zinc-600 dark:text-zinc-400"
            >
              No match in the dataset yet. You can still type figures in
              manually below.
            </li>
          )}
        </ul>
      </div>
      {!compact && (
        <p
          id={`${id}-hint`}
          className="text-xs text-zinc-500 dark:text-zinc-400"
        >
          Picks from our curated dataset and fills in the figures with their
          sources.
        </p>
      )}
      <span role="status" className="sr-only">
        {showList ? status : ""}
      </span>
    </div>
  );
}
