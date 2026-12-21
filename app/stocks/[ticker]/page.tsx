import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Results } from "@/components/Results";
import { ScenarioSimulator } from "@/components/ScenarioSimulator";
import { BandChip } from "@/components/stock/BandChip";
import { FinancialsPanel } from "@/components/stock/FinancialsPanel";
import { KeyStats } from "@/components/stock/KeyStats";
import { DataBadges, StockProvenance, StockVerdict } from "@/components/stock/LiveData";
import { StockTabs } from "@/components/stock/StockTabs";
import { StarButton } from "@/components/watchlist/StarButton";
import { findBySlug, overviewOf, RECORDS } from "@/lib/data/catalog";
import { formatDate } from "@/lib/data/fiscal";
import { tickerToSlug } from "@/lib/data/slug";
import { formatPayPerRupee, formatRupees } from "@/lib/format";

/** One static page per company in data/companies/; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return RECORDS.map((r) => ({ ticker: tickerToSlug(r.ticker) }));
}

export async function generateMetadata({ params }: PageProps<"/stocks/[ticker]">): Promise<Metadata> {
  const record = findBySlug((await params).ticker);
  if (!record) return {};
  return {
    title: `${record.name} valuation`,
    description: `What you pay for ₹1 of ${record.name}'s profit, explained step by step.`,
  };
}

export default async function StockPage({ params }: PageProps<"/stocks/[ticker]">) {
  const record = findBySlug((await params).ticker);
  if (!record) notFound();
  const { analysis: a, summary } = overviewOf(record);

  const overview = (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <section aria-labelledby="pe-heading" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
          <h2 id="pe-heading" className="text-sm font-medium text-muted">
            You pay for every ₹1 of yearly profit
          </h2>
          {a.pe.ok ? (
            <>
              <p className="text-5xl font-semibold tracking-tight tabular-nums">{formatPayPerRupee(a.pe.value)}</p>
              <p className="text-sm text-muted">
                If profit never grew, it would take about {Math.round(a.pe.value)} years of profit to equal the price.
              </p>
            </>
          ) : (
            <p className="text-lg font-medium text-amber-700 dark:text-amber-400">
              P/E not meaningful: company is loss-making
            </p>
          )}
        </section>
        <KeyStats a={a} />
        <Link
          href={`/calculator?c=${encodeURIComponent(record.ticker)}`}
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          Change these numbers in the calculator →
        </Link>
      </div>
      <StockVerdict record={record} summary={summary} />
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="hover:text-foreground">
          Explore
        </Link>{" "}
        / <span aria-current="page">{record.name}</span>
      </nav>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft font-bold text-accent-strong"
            >
              {record.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{record.name}</h1>
              <p className="text-sm text-muted">
                {record.exchange}: {record.ticker}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-semibold tabular-nums">{formatRupees(record.price.value)}</p>
            <p className="text-xs text-muted">Close of {formatDate(record.price.closeDate)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StarButton ticker={record.ticker} name={record.name} variant="full" />
          <BandChip summary={summary} size="md" />
          <DataBadges record={record} />
        </div>
      </header>

      <StockTabs
        tabs={[
          { id: "overview", label: "Overview", panel: overview },
          {
            id: "valuation",
            label: "Valuation",
            panel: (
              <div className="flex flex-col gap-6">
                <Results a={a} />
                <ScenarioSimulator a={a} />
              </div>
            ),
          },
          { id: "financials", label: "Financials", panel: <FinancialsPanel record={record} /> },
          { id: "sources", label: "Data sources", panel: <StockProvenance record={record} /> },
        ]}
      />
    </div>
  );
}
