import type { CompanyRecord } from "@/lib/data/schema";
import { computeTtm } from "@/lib/data/ttm";
import { formatCrore } from "@/lib/format";

/**
 * Quarterly results. The chart comes later; it needs verified 4-quarter data,
 * and until a record has it we say so plainly instead of drawing guesses.
 */
export function FinancialsPanel({ record: r }: { record: CompanyRecord }) {
  const ttm = computeTtm(r.fundamentals);
  return (
    <section aria-labelledby="fin-heading" className="flex flex-col gap-4">
      <h2 id="fin-heading" className="text-lg font-semibold">
        Financials
      </h2>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-muted p-4">
          <dt className="text-xs text-muted">Revenue · {ttm.periodLabel ?? "TTM, period not stated"}</dt>
          <dd className="m-0 text-lg font-semibold tabular-nums">{formatCrore(ttm.revenueCr)}</dd>
        </div>
        <div className="rounded-xl bg-surface-muted p-4">
          <dt className="text-xs text-muted">Net profit · {ttm.periodLabel ?? "TTM, period not stated"}</dt>
          <dd className="m-0 text-lg font-semibold tabular-nums">{formatCrore(ttm.netProfitCr)}</dd>
        </div>
      </dl>
      {r.fundamentals.kind === "quarterly" ? (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">Quarterly revenue and net profit, ₹ crore</caption>
            <thead className="bg-surface-muted text-left text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Quarter</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Revenue</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Net profit</th>
              </tr>
            </thead>
            <tbody>
              {r.fundamentals.quarters.map((q) => (
                <tr key={q.period} className="border-t border-line">
                  <th scope="row" className="px-4 py-2.5 text-left font-medium">
                    {q.period}
                    {!q.source.verified && <span className="ml-1 text-xs font-normal text-muted">(unverified)</span>}
                  </th>
                  <td className="px-4 py-2.5 text-right">{formatCrore(q.revenueCr)}</td>
                  <td className="px-4 py-2.5 text-right">{formatCrore(q.netProfitCr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">
          <strong className="text-foreground">Quarterly data not yet added.</strong> We only have unverified yearly totals for{" "}
          {r.name}. The quarter-by-quarter breakdown (and a chart of it) will appear once the figures are copied from the
          company&rsquo;s exchange filings and checked.
        </p>
      )}
    </section>
  );
}
