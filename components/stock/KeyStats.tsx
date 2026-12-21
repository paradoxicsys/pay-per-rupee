import { formatCrore, formatLakhCrore, formatMultiple, formatPercent, formatRupees } from "@/lib/format";
import type { Analysis, Metric } from "@/lib/valuation";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-surface-muted p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="m-0 text-lg font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="m-0 text-xs text-muted">{hint}</dd>}
    </div>
  );
}

const show = (m: Metric, f: (n: number) => string, fallback = "n/a") => (m.ok ? f(m.value) : fallback);

/** The headline numbers, in a compact grid like an investing app's stock page. */
export function KeyStats({ a }: { a: Analysis }) {
  const at25 = a.benchmarks[0];
  const growth = at25.growth;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Stat
        label="Market cap"
        value={show(a.marketCapCr, formatCrore)}
        hint={a.marketCapCr.ok && a.marketCapCr.value >= 10_000 ? formatLakhCrore(a.marketCapCr.value) : undefined}
      />
      <Stat label="P/E ratio" value={show(a.pe, formatMultiple, "Not meaningful")} hint={a.hasAdjustment ? "on core profit" : undefined} />
      <Stat label={a.hasAdjustment ? "Core EPS" : "EPS"} value={show(a.coreEps, formatRupees)} hint="profit per share" />
      <Stat label={a.hasAdjustment ? "Core profit margin" : "Profit margin"} value={show(a.margin, formatPercent)} />
      <Stat label="Price-to-sales" value={show(a.priceToSales, formatMultiple)} />
      <Stat
        label="Growth priced in (25x)"
        value={growth.ok ? (growth.value > 1 ? formatMultiple(growth.value) : "Already earned") : "Needs profit first"}
        hint={growth.ok && growth.value > 1 ? "profit must grow" : undefined}
      />
    </dl>
  );
}
