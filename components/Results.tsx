import {
  formatCrore,
  formatLakhCrore,
  formatMultiple,
  formatPayPerRupee,
  formatPercent,
  formatRupees,
  formatShareCount,
  formatSignedRupees,
} from "@/lib/format";
import type { Analysis, Metric, PriceOutcome } from "@/lib/valuation";
import { ResultCard } from "./ResultCard";

const LOSS_NOTE = "P/E not meaningful: company is loss-making";

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
      {children}
    </p>
  );
}

function Outcome({ label, o }: { label: string; o: PriceOutcome }) {
  const tone = o.gain >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400";
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-zinc-600 dark:text-zinc-400">
        {label} {formatRupees(o.atPrice)}
      </dt>
      <dd className={`m-0 text-lg font-semibold tabular-nums ${tone}`}>
        {formatSignedRupees(o.gain)}{" "}
        <span className="text-sm font-normal">
          ({o.gainPct >= 0 ? "+" : ""}
          {formatPercent(o.gainPct)})
        </span>
      </dd>
    </div>
  );
}

export function Results({ a }: { a: Analysis }) {
  const { price, shares, profitCr, adjustmentCr, revenueCr } = a.input;
  const mcap = a.marketCapCr;
  const core = a.coreProfitCr;
  const coreLabel = a.hasAdjustment ? "core profit" : "profit";

  if (!mcap.ok) {
    return (
      <EmptyState>
        {mcap.reason === "missing"
          ? "Enter the share price and total shares, or tap an example above, to see the results."
          : "Share price and total shares must be greater than zero."}
      </EmptyState>
    );
  }

  const sharesText = shares !== null ? `${formatShareCount(shares)} shares` : "";
  const cards: React.ReactNode[] = [];

  cards.push(
    <ResultCard
      key="mcap"
      label="Market cap"
      value={formatCrore(mcap.value)}
      secondary={mcap.value >= 10_000 ? formatLakhCrore(mcap.value) : undefined}
      formula="Share price × total shares ÷ 1,00,00,000"
      working={`${formatRupees(price!)} × ${sharesText} = ${formatCrore(mcap.value)}`}
      meaning="What the stock market says the whole company is worth today."
    />,
  );

  if (profitCr === null || !core.ok) {
    cards.push(
      <EmptyState key="need-profit">
        Enter the company&rsquo;s yearly profit to see the valuation: EPS, pay per ₹1 of profit, and the
        growth already priced in.
      </EmptyState>,
    );
    return <div className="grid gap-4 sm:grid-cols-2">{cards}</div>;
  }

  // --- Pay per ₹1 of profit: the hero card ---
  const pe = a.pe;
  cards.unshift(
    <div key="pe" className="sm:col-span-2">
      {pe.ok ? (
        <ResultCard
          highlight
          label="You pay for every ₹1 of yearly profit"
          value={formatPayPerRupee(pe.value)}
          secondary={`P/E ratio ${formatMultiple(pe.value)}${a.hasAdjustment ? " (on core profit)" : ""}`}
          formula="P/E = Share price ÷ EPS"
          working={
            a.coreEps.ok ? `${formatRupees(price!)} ÷ ${formatRupees(a.coreEps.value)} ≈ ${formatMultiple(pe.value)}` : undefined
          }
          meaning={`You pay ${formatPayPerRupee(pe.value)} for every ₹1 of yearly profit. If profit never grew, it would take about ${formatMultiple(pe.value).replace("x", "")} years of profit to equal the price.`}
        />
      ) : (
        <ResultCard
          highlight
          label="You pay for every ₹1 of yearly profit"
          note={LOSS_NOTE}
          formula="P/E = Share price ÷ EPS"
          meaning={`The company's ${coreLabel} is ${formatCrore(core.value)}. Dividing by zero or a loss gives a meaningless number, so the price is a bet on future profit.`}
        />
      )}
    </div>,
  );

  if (a.hasAdjustment && adjustmentCr !== null) {
    cards.push(
      <ResultCard
        key="core"
        label="Core profit"
        value={formatCrore(core.value)}
        secondary={`Reported: ${formatCrore(profitCr)}`}
        formula="Reported profit − one-off gains"
        working={`${formatCrore(profitCr)} − ${formatCrore(adjustmentCr)} = ${formatCrore(core.value)}`}
        meaning="Profit from the actual business, without one-time boosts that won't repeat."
      />,
    );
  }

  if (a.coreEps.ok) {
    cards.push(
      <ResultCard
        key="eps"
        label={a.hasAdjustment ? "Core EPS (earnings per share)" : "EPS (earnings per share)"}
        value={formatRupees(a.coreEps.value)}
        secondary={a.hasAdjustment && a.reportedEps.ok ? `Reported EPS: ${formatRupees(a.reportedEps.value)}` : undefined}
        formula="EPS = Profit ÷ total shares"
        working={`${formatCrore(core.value)} ÷ ${sharesText} = ${formatRupees(a.coreEps.value)}`}
        meaning={
          a.coreEps.value > 0
            ? `Each share earned ${formatRupees(a.coreEps.value)} of ${coreLabel} in a year.`
            : `Each share lost ${formatRupees(Math.abs(a.coreEps.value))} in a year.`
        }
      />,
    );
  }

  if (a.margin.ok && revenueCr !== null) {
    const per100 = a.margin.value * 100;
    cards.push(
      <ResultCard
        key="margin"
        label={a.hasAdjustment ? "Core profit margin" : "Profit margin"}
        value={formatPercent(a.margin.value)}
        formula="Profit ÷ revenue × 100"
        working={`${formatCrore(core.value)} ÷ ${formatCrore(revenueCr)} = ${formatPercent(a.margin.value)}`}
        meaning={
          per100 >= 0
            ? `Out of every ₹100 of sales, the company keeps ${formatRupees(per100)} as profit.`
            : `For every ₹100 of sales, the company loses ${formatRupees(Math.abs(per100))}.`
        }
      />,
    );
  }

  if (a.priceToSales.ok && revenueCr !== null) {
    cards.push(
      <ResultCard
        key="ps"
        label="Price-to-sales"
        value={formatMultiple(a.priceToSales.value)}
        formula="Market cap ÷ revenue"
        working={`${formatCrore(mcap.value)} ÷ ${formatCrore(revenueCr)} = ${formatMultiple(a.priceToSales.value)}`}
        meaning={`You pay ${formatRupees(a.priceToSales.value)} for every ₹1 of yearly sales.`}
      />,
    );
  }

  for (const b of a.benchmarks) {
    if (!b.requiredProfitCr.ok) continue;
    cards.push(
      <ResultCard
        key={`req-${b.multiple}`}
        label={`Profit needed to justify the price at ${b.multiple}x`}
        value={formatCrore(b.requiredProfitCr.value)}
        secondary={growthLine(b.growth)}
        formula={`Market cap ÷ ${b.multiple}`}
        working={`${formatCrore(mcap.value)} ÷ ${b.multiple} = ${formatCrore(b.requiredProfitCr.value)}`}
        meaning={growthMeaning(b.growth, b.multiple, core.value)}
      />,
    );
  }

  if (a.position) {
    const p = a.position;
    cards.push(
      <article
        key="position"
        className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:col-span-2 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <dl className="flex flex-col gap-1">
          <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Cost to buy {p.quantity.toLocaleString("en-IN")} shares
          </dt>
          <dd className="m-0 text-2xl font-semibold tabular-nums sm:text-3xl">{formatRupees(p.cost)}</dd>
        </dl>
        <p className="rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs text-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300">
          Quantity × share price = {p.quantity.toLocaleString("en-IN")} × {formatRupees(price!)}
        </p>
        {(p.lower || p.higher) && (
          <dl className="grid grid-cols-2 gap-3">
            {p.lower && <Outcome label="If it falls to" o={p.lower} />}
            {p.higher && <Outcome label="If it rises to" o={p.higher} />}
          </dl>
        )}
        <p className="text-sm">A lower share price doesn&rsquo;t mean less risk. What matters is how much profit you get for the money.</p>
      </article>,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">{cards}</div>
      {revenueCr === null && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Add revenue to see profit margin and price-to-sales.</p>
      )}
    </div>
  );
}

function growthLine(g: Metric): string | undefined {
  if (!g.ok) return g.reason === "loss-making" ? "Company must first become profitable" : undefined;
  return g.value > 1 ? `Profit must grow ${formatMultiple(g.value)}` : "Already earned";
}

function growthMeaning(g: Metric, multiple: number, coreCr: number): string {
  if (!g.ok) return `At ${multiple}x earnings, the company would need this much yearly profit. Today it isn't making a profit.`;
  if (g.value > 1) {
    return `To be worth today's price at a normal ${multiple}x P/E, yearly profit must grow from ${formatCrore(coreCr)} to this, about ${formatMultiple(g.value)}.`;
  }
  return `Current profit of ${formatCrore(coreCr)} already covers this, so the price doesn't depend on big growth at ${multiple}x.`;
}
