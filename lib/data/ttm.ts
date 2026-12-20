import { parseQuarterLabel, quarterLabel, quarterOf, type ISODate } from "./fiscal";
import type { Fundamentals, Source } from "./schema";

/** Trailing-twelve-months figures, always derived, never stored. */
export interface Ttm {
  revenueCr: number;
  netProfitCr: number;
  /** "TTM to Q2 FY27", or null when the period isn't known. */
  periodLabel: string | null;
  periodEnd: ISODate | null;
  /** True only when every quarter's source is verified. */
  verified: boolean;
  /** "quarterly" = summed from 4 quarters; "totals" = stored unverified totals. */
  from: "quarterly" | "totals";
  sources: Source[];
}

/** Figures in ₹ crore have at most 2 decimals; rounding removes float noise like 993.9999999. */
const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeTtm(f: Fundamentals): Ttm {
  if (f.kind === "quarterly") {
    const last = f.quarters[f.quarters.length - 1];
    const label = parseQuarterLabel(last.period);
    return {
      revenueCr: round2(f.quarters.reduce((sum, q) => sum + q.revenueCr, 0)),
      netProfitCr: round2(f.quarters.reduce((sum, q) => sum + q.netProfitCr, 0)),
      periodLabel: label ? `TTM to ${quarterLabel(label)}` : null,
      periodEnd: last.periodEnd,
      verified: f.quarters.every((q) => q.source.verified),
      from: "quarterly",
      sources: f.quarters.map((q) => q.source),
    };
  }
  return {
    revenueCr: f.revenueCr,
    netProfitCr: f.netProfitCr,
    periodLabel: f.periodEnd ? `TTM to ${quarterLabel(quarterOf(f.periodEnd))}` : null,
    periodEnd: f.periodEnd,
    verified: false,
    from: "totals",
    sources: [f.source],
  };
}
