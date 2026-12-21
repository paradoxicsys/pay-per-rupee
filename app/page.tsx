import Link from "next/link";
import { StockCard } from "@/components/stock/StockCard";
import { explore } from "@/lib/data/catalog";

export default function ExplorePage() {
  const stocks = explore();
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4 rounded-3xl bg-accent-soft px-6 py-8 sm:px-10 sm:py-12">
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
          Don&rsquo;t ask the share price. Ask what you pay for ₹1 of profit.
        </h1>
        <p className="max-w-2xl text-base text-muted sm:text-lg">
          A ₹14 share can be expensive and a ₹1,31,825 share can be cheap. Pick a company to see why, with every
          formula explained.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/calculator"
            className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-white hover:bg-accent-strong dark:text-zinc-950"
          >
            Open calculator
          </Link>
          <a href="#companies" className="rounded-xl border border-line bg-surface px-5 py-2.5 font-semibold hover:border-accent">
            Explore companies
          </a>
        </div>
      </section>

      <section id="companies" aria-labelledby="companies-heading" className="flex scroll-mt-20 flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="companies-heading" className="text-xl font-semibold">
            Companies
          </h2>
          <p className="text-sm text-muted">Cheapest by profit first</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stocks.map((s) => (
            <li key={s.record.ticker}>
              <StockCard stock={s} />
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">
          Each stock page shows where its figures come from and how recent they are. Current figures are author-supplied
          presets, not yet checked against exchange filings.
        </p>
      </section>

      <p className="rounded-2xl bg-foreground p-5 text-base leading-relaxed text-background">
        <strong>The lesson:</strong> share price alone tells you nothing. MRF at ₹1.3 lakh is the cheapest by profit, and
        OYO at ₹14 is expensive.
      </p>
    </div>
  );
}
