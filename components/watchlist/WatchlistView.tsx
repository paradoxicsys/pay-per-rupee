"use client";

import Link from "next/link";
import { overviewOf, RECORDS } from "@/lib/data/catalog";
import { StockCard } from "../stock/StockCard";
import { useWatchlist } from "./useWatchlist";

export function WatchlistView() {
  const { tickers, hydrated, persistent, remove } = useWatchlist();

  if (!hydrated) {
    return <p className="text-sm text-muted">Loading your watchlist…</p>;
  }

  const known = tickers.flatMap((t) => {
    const r = RECORDS.find((x) => x.ticker === t);
    return r ? [overviewOf(r)] : [];
  });
  const missing = tickers.filter((t) => !RECORDS.some((r) => r.ticker === t));

  return (
    <div className="flex flex-col gap-4">
      {!persistent && (
        <p role="status" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          Your browser is blocking storage (often in private mode), so this watchlist will be lost when you close the tab.
        </p>
      )}

      {tickers.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line p-6">
          <p className="font-semibold">Your watchlist is empty</p>
          <p className="text-sm text-muted">Tap the ☆ on any company to keep it here.</p>
          <Link href="/" className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-strong dark:text-zinc-950">
            Explore companies
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={`${tickers.length} companies in your watchlist`}>
          {known.map((s) => (
            <li key={s.record.ticker}>
              <StockCard stock={s} />
            </li>
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <ul className="flex flex-col gap-2">
          {missing.map((t) => (
            <li key={t} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
              <span>
                <strong>{t}</strong> is no longer in our dataset.
              </span>
              <button type="button" onClick={() => remove(t)} className="font-semibold text-accent hover:underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted">
        Saved in this browser only. There&rsquo;s no account, so it won&rsquo;t follow you to another device.
      </p>
    </div>
  );
}
