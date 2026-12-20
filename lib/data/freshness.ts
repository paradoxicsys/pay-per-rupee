import {
  compareQuarters,
  formatDate,
  latestQuarterDue,
  quarterLabel,
  quarterOf,
  tradingDaysBetween,
  type ISODate,
} from "./fiscal";
import type { CompanyRecord } from "./schema";
import { computeTtm } from "./ttm";

/** Price is stale after this many trading days. */
export const PRICE_STALE_AFTER_TRADING_DAYS = 5;

/**
 * fresh   = checked and up to date
 * stale   = checked and out of date: warn
 * unknown = the date isn't recorded, so we can't tell: say so, never assume fresh
 */
export type FreshnessLevel = "fresh" | "stale" | "unknown";

export interface FigureFreshness {
  level: FreshnessLevel;
  /** Short line for the provenance panel. */
  message: string;
}

export interface Badge {
  kind: "stale" | "unknown" | "unverified";
  text: string;
}

export interface Freshness {
  price: FigureFreshness & { tradingDaysOld: number };
  fundamentals: FigureFreshness;
  shares: FigureFreshness;
  /** Names of figures not yet checked against filings, e.g. ["price", "profit & revenue"]. */
  unverified: string[];
  badges: Badge[];
}

/** Pure: `today` is passed in, so results are repeatable and testable. */
export function assessFreshness(r: CompanyRecord, today: ISODate): Freshness {
  // --- Price ---
  const tradingDaysOld = tradingDaysBetween(r.price.closeDate, today);
  const closeText = `close of ${formatDate(r.price.closeDate)}`;
  const price =
    tradingDaysOld > PRICE_STALE_AFTER_TRADING_DAYS
      ? { level: "stale" as const, tradingDaysOld, message: `Price may be stale: ${closeText} (${tradingDaysOld} trading days ago)` }
      : { level: "fresh" as const, tradingDaysOld, message: `Price is the ${closeText}` };

  // --- Profit & revenue ---
  const ttm = computeTtm(r.fundamentals);
  const expectedResults = latestQuarterDue(today, "results");
  let fundamentals: FigureFreshness;
  if (ttm.periodEnd === null) {
    fundamentals = { level: "unknown", message: "TTM period not stated, so we can't tell how recent the results are" };
  } else {
    const latest = quarterOf(ttm.periodEnd);
    fundamentals =
      compareQuarters(latest, expectedResults) < 0
        ? {
            level: "stale",
            message: `Results may be stale: latest is ${quarterLabel(latest)}; ${quarterLabel(expectedResults)} should be out`,
          }
        : { level: "fresh", message: `Results up to ${quarterLabel(latest)}, the latest due` };
  }

  // --- Shares outstanding ---
  const expectedHolding = latestQuarterDue(today, "shareholding");
  let shares: FigureFreshness;
  if (r.sharesOutstanding.asOf === null) {
    shares = { level: "unknown", message: "Date of the share count not recorded" };
  } else {
    const asOfQuarter = quarterOf(r.sharesOutstanding.asOf);
    shares =
      compareQuarters(asOfQuarter, expectedHolding) < 0
        ? {
            level: "stale",
            message: `Share count may be out of date: from ${quarterLabel(asOfQuarter)}; ${quarterLabel(expectedHolding)} pattern should be out`,
          }
        : { level: "fresh", message: `Share count as of ${formatDate(r.sharesOutstanding.asOf)}` };
  }

  // --- Verification ---
  const unverified: string[] = [];
  if (!r.price.source.verified) unverified.push("price");
  if (!r.sharesOutstanding.source.verified) unverified.push("shares");
  if (!ttm.verified) unverified.push("profit & revenue");
  if (r.adjustment && !r.adjustment.source.verified) unverified.push("adjustment");

  // --- Badges: most serious first ---
  const badges: Badge[] = [];
  if (price.level === "stale") badges.push({ kind: "stale", text: "Price may be stale" });
  if (fundamentals.level === "stale") badges.push({ kind: "stale", text: "Results may be stale" });
  if (shares.level === "stale") badges.push({ kind: "stale", text: "Share count may be stale" });
  if (unverified.length > 0 || r.lastVerified === null) {
    badges.push({ kind: "unverified", text: "Unverified: not yet checked against exchange filings" });
  }
  if (fundamentals.level === "unknown") badges.push({ kind: "unknown", text: "TTM period not stated" });
  if (shares.level === "unknown") badges.push({ kind: "unknown", text: "Share count date unknown" });

  return { price, fundamentals, shares, unverified, badges };
}

/** True if anything is stale or can't be judged: the UI then says "data may be stale". */
export function needsCaution(f: Freshness): boolean {
  return f.badges.length > 0;
}
