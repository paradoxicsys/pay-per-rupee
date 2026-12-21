import Link from "next/link";
import type { StockOverview } from "@/lib/data/catalog";
import { stockPath } from "@/lib/data/slug";
import { formatPayPerRupee, formatRupees } from "@/lib/format";
import { StarButton } from "../watchlist/StarButton";
import { BandChip } from "./BandChip";

/**
 * One company card. The name is the link, stretched over the whole card with
 * an ::after overlay, so the card is clickable while the star button (above
 * the overlay) stays a separate control. A button inside a link is invalid HTML.
 */
export function StockCard({ stock }: { stock: StockOverview }) {
  const { record: r, analysis: a, summary } = stock;
  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors focus-within:border-accent hover:border-accent">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-sm font-bold text-accent-strong"
          >
            {r.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h3 className="font-semibold group-hover:text-accent">
              <Link href={stockPath(r.ticker)} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
                {r.name}
              </Link>
            </h3>
            <p className="text-xs text-muted">
              {r.exchange}: {r.ticker}
            </p>
          </div>
        </div>
        <StarButton ticker={r.ticker} name={r.name} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <p>
          <span className="block text-xs text-muted">You pay per ₹1 of profit</span>
          <span className="block text-2xl font-semibold tabular-nums">
            {a.pe.ok ? formatPayPerRupee(a.pe.value) : "n/a"}
          </span>
        </p>
        <div className="flex flex-col items-end gap-1 text-right">
          <span className="font-semibold tabular-nums">{formatRupees(r.price.value)}</span>
          <BandChip summary={summary} />
          {r.lastVerified === null && <span className="text-xs text-muted">Unverified data</span>}
        </div>
      </div>
    </article>
  );
}
