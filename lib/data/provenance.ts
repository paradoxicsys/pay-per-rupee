import { formatDate } from "./fiscal";
import type { Freshness } from "./freshness";
import type { SourcedField } from "./overrides";
import type { CompanyRecord } from "./schema";
import { computeTtm } from "./ttm";

export const FIELD_LABEL: Record<SourcedField, string> = {
  price: "share price",
  shares: "total shares",
  profit: "profit",
  adjustment: "one-off adjustment",
  revenue: "revenue",
};

/**
 * One line saying where the numbers came from, appended to the copied
 * summary so a pasted verdict never loses its date or its caveats.
 */
export function dataLine(r: CompanyRecord, edited: Set<SourcedField>, freshness: Freshness | null): string {
  const ttm = computeTtm(r.fundamentals);
  const parts = [
    `${r.name} (${r.exchange}: ${r.ticker})`,
    `price at close of ${formatDate(r.price.closeDate)}`,
    ttm.periodLabel ?? "TTM period not stated",
  ];
  if (freshness) {
    for (const b of freshness.badges) if (b.kind === "stale") parts.push(b.text.toLowerCase());
    if (freshness.unverified.length > 0) parts.push("not yet verified against exchange filings");
  }
  if (edited.size > 0) parts.push(`edited by you: ${[...edited].map((f) => FIELD_LABEL[f]).join(", ")}`);
  return `Data: ${parts.join(" · ")}.`;
}
