"use client";

import { assessFreshness, type Badge } from "@/lib/data/freshness";
import { dataLine } from "@/lib/data/provenance";
import type { CompanyRecord } from "@/lib/data/schema";
import type { Summary } from "@/lib/verdict";
import { ProvenancePanel } from "../ProvenancePanel";
import { useToday } from "../useToday";
import { Verdict } from "../Verdict";

/** Client pieces that need today's date, which only the browser knows. */

const BADGE_STYLE: Record<Badge["kind"], string> = {
  stale: "bg-orange-100 text-orange-900 dark:bg-orange-900/50 dark:text-orange-200",
  unverified: "bg-surface-muted text-foreground",
  unknown: "bg-surface-muted text-foreground",
};

export function DataBadges({ record }: { record: CompanyRecord }) {
  const today = useToday();
  if (!today) return <p className="text-xs text-muted">Checking how recent the data is…</p>;
  const f = assessFreshness(record, today);
  if (f.badges.length === 0) return null;
  const anyStale = f.badges.some((b) => b.kind === "stale");
  return (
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
  );
}

export function StockVerdict({ record, summary }: { record: CompanyRecord; summary: Summary }) {
  const today = useToday();
  const freshness = today ? assessFreshness(record, today) : null;
  return <Verdict summary={summary} dataLine={dataLine(record, new Set(), freshness)} />;
}

export function StockProvenance({ record }: { record: CompanyRecord }) {
  const today = useToday();
  return (
    <ProvenancePanel
      record={record}
      freshness={today ? assessFreshness(record, today) : null}
      edited={new Set()}
      onReset={() => {}}
    />
  );
}
