import type { ReactNode } from "react";
import { formatDate } from "@/lib/data/fiscal";
import type { Badge, Freshness, FreshnessLevel } from "@/lib/data/freshness";
import type { SourcedField } from "@/lib/data/overrides";
import type { CompanyRecord, Source } from "@/lib/data/schema";
import { computeTtm } from "@/lib/data/ttm";
import { formatCrore, formatRupees, formatShareCount } from "@/lib/format";
import { EditedTag } from "./EditedTag";

interface ProvenancePanelProps {
  record: CompanyRecord;
  /** null until the browser knows today's date (avoids a server/client mismatch). */
  freshness: Freshness | null;
  edited: Set<SourcedField>;
  onReset: () => void;
}

const BADGE_STYLE: Record<Badge["kind"], string> = {
  stale: "bg-orange-100 text-orange-900 dark:bg-orange-900/50 dark:text-orange-200",
  unverified: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  unknown: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
};

const LEVEL_MARK: Record<FreshnessLevel, string> = { fresh: "", stale: "⚠ ", unknown: "? " };

function SourceText({ source }: { source: Source }) {
  return (
    <>
      {source.url ? (
        <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          {source.label}
        </a>
      ) : (
        source.label
      )}
      {!source.verified && <span className="font-medium"> (unverified)</span>}
      {source.note && <span className="block text-zinc-500 dark:text-zinc-400">{source.note}</span>}
    </>
  );
}

function Row({
  label,
  value,
  when,
  level,
  source,
  edited,
  children,
}: {
  label: string;
  value: string;
  when: string;
  level?: FreshnessLevel;
  source: Source;
  edited: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-0.5 border-t border-zinc-200 py-2.5 first:border-0 first:pt-0 dark:border-zinc-800">
      <p className="text-sm">
        <span className="font-semibold">{label}</span> <span className="tabular-nums">{value}</span>
        <span className={level === "stale" ? "font-medium text-orange-700 dark:text-orange-300" : ""}>
          {" · "}
          {level ? LEVEL_MARK[level] : ""}
          {when}
        </span>
        {edited && <EditedTag />}
      </p>
      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        <SourceText source={source} />
      </p>
      {edited && (
        <p className="text-xs text-amber-800 dark:text-amber-300">
          The calculator is using your number, not this sourced one.
        </p>
      )}
      {children}
    </li>
  );
}

export function ProvenancePanel({ record: r, freshness: f, edited, onReset }: ProvenancePanelProps) {
  const ttm = computeTtm(r.fundamentals);
  const ttmWhen = ttm.periodLabel ?? "TTM, period not stated";
  const anyStale = f?.badges.some((b) => b.kind === "stale") ?? false;

  return (
    <section
      aria-labelledby="provenance-heading"
      className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-col gap-2">
        <h2 id="provenance-heading" className="text-sm font-semibold">
          Where these numbers come from
          <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
            {r.name} · {r.exchange}: {r.ticker}
          </span>
        </h2>
        {f === null ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Checking how recent the data is…</p>
        ) : (
          f.badges.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Data warnings">
              {anyStale && (
                <li className="rounded-full bg-orange-600 px-2.5 py-1 text-xs font-bold text-white dark:bg-orange-500 dark:text-zinc-950">
                  Data may be stale
                </li>
              )}
              {f.badges.map((b) => (
                <li key={b.text} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE_STYLE[b.kind]}`}>
                  {b.text}
                </li>
              ))}
            </ul>
          )
        )}
      </div>

      <ul className="flex flex-col">
        <Row
          label="Price"
          value={formatRupees(r.price.value)}
          when={`close of ${formatDate(r.price.closeDate)}`}
          level={f?.price.level}
          source={r.price.source}
          edited={edited.has("price")}
        />
        <Row
          label="Shares"
          value={formatShareCount(r.sharesOutstanding.value)}
          when={r.sharesOutstanding.asOf ? `as of ${formatDate(r.sharesOutstanding.asOf)}` : "date not recorded"}
          level={f?.shares.level}
          source={r.sharesOutstanding.source}
          edited={edited.has("shares")}
        />
        <Row
          label="Profit"
          value={formatCrore(ttm.netProfitCr)}
          when={ttmWhen}
          level={f?.fundamentals.level}
          source={ttm.sources[0]}
          edited={edited.has("profit")}
        >
          {r.fundamentals.kind === "quarterly" && (
            <details className="text-xs">
              <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">TTM = sum of 4 quarters</summary>
              <table className="mt-1 w-full tabular-nums">
                <caption className="sr-only">Quarterly revenue and profit</caption>
                <thead>
                  <tr className="text-left text-zinc-500">
                    <th scope="col" className="font-medium">Quarter</th>
                    <th scope="col" className="text-right font-medium">Revenue</th>
                    <th scope="col" className="text-right font-medium">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {r.fundamentals.quarters.map((q) => (
                    <tr key={q.period}>
                      <th scope="row" className="text-left font-normal">
                        {q.period}
                        {!q.source.verified && " (unverified)"}
                      </th>
                      <td className="text-right">{formatCrore(q.revenueCr)}</td>
                      <td className="text-right">{formatCrore(q.netProfitCr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </Row>
        <Row
          label="Revenue"
          value={formatCrore(ttm.revenueCr)}
          when={ttmWhen}
          level={f?.fundamentals.level}
          source={ttm.sources[0]}
          edited={edited.has("revenue")}
        />
        {r.adjustment ? (
          <Row
            label="One-off adjustment"
            value={formatCrore(r.adjustment.amountCr)}
            when="analyst note"
            source={r.adjustment.source}
            edited={edited.has("adjustment")}
          >
            <p className="text-xs">
              <span className="font-medium">Why:</span> {r.adjustment.reason}
            </p>
          </Row>
        ) : (
          edited.has("adjustment") && (
            <li className="border-t border-zinc-200 py-2.5 text-sm dark:border-zinc-800">
              <span className="font-semibold">One-off adjustment</span> <EditedTag />
              <span className="block text-xs text-zinc-600 dark:text-zinc-400">Added by you; the dataset has none.</span>
            </li>
          )
        )}
      </ul>

      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        Last checked against filings: {r.lastVerified ? formatDate(r.lastVerified) : "never"}
      </p>
      {r.notes && r.notes.length > 0 && (
        <ul className="list-disc pl-4 text-xs text-zinc-600 dark:text-zinc-400" aria-label="Open questions about this data">
          {r.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {edited.size > 0 && (
        <button
          type="button"
          onClick={onReset}
          className="self-start rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:border-teal-600 dark:border-zinc-700 dark:hover:border-teal-400"
        >
          Reset to sourced values
        </button>
      )}
    </section>
  );
}
