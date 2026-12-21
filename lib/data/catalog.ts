import { analyse, type Analysis } from "../valuation";
import { buildSummary, type Summary } from "../verdict";
import { loadCuratedRecords } from "./curated";
import { recordToInput } from "./inputs";
import type { CompanyRecord } from "./schema";
import { tickerToSlug } from "./slug";

/**
 * Every company in the bundled dataset, validated once at import.
 * Used by the Explore page and the static stock pages.
 */
export const RECORDS: CompanyRecord[] = loadCuratedRecords();

export function findBySlug(slug: string): CompanyRecord | null {
  return RECORDS.find((r) => tickerToSlug(r.ticker) === slug.toLowerCase()) ?? null;
}

export interface StockOverview {
  record: CompanyRecord;
  analysis: Analysis;
  summary: Summary;
}

export function overviewOf(record: CompanyRecord): StockOverview {
  const analysis = analyse(recordToInput(record));
  return { record, analysis, summary: buildSummary(record.name, analysis) };
}

/**
 * All companies, cheapest by profit first. Loss-making companies (no
 * meaningful P/E) go last, sorted by name.
 */
export function explore(records: CompanyRecord[] = RECORDS): StockOverview[] {
  return records.map(overviewOf).sort((a, b) => {
    const pa = a.analysis.pe, pb = b.analysis.pe;
    if (pa.ok && pb.ok) return pa.value - pb.value;
    if (pa.ok) return -1;
    if (pb.ok) return 1;
    return a.record.name.localeCompare(b.record.name);
  });
}
