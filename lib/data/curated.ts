import { COMPANY_FILES, type RawCompanyFile } from "@/data/companies";
import { localToday, type ISODate } from "./fiscal";
import type { CompanyDataProvider, CompanySummary } from "./provider";
import { parseCompanyRecord, type CompanyRecord } from "./schema";

/**
 * Validate every bundled file. Throws InvalidCompanyRecordError on the first
 * bad file, so a broken record breaks the build and tests, never the UI.
 */
export function loadCuratedRecords(files: RawCompanyFile[] = COMPANY_FILES, today: ISODate = localToday()): CompanyRecord[] {
  return files.map((f) => parseCompanyRecord(f.data, `data/companies/${f.file}`, today));
}

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9&]/g, "");

/**
 * Lower score = better match:
 * 0 exact ticker · 1 ticker prefix · 2 name/alias prefix · 3 name/alias contains
 */
function matchScore(r: CompanyRecord, q: string): number | null {
  const ticker = normalise(r.ticker);
  if (ticker === q) return 0;
  if (ticker.startsWith(q)) return 1;
  const names = [r.name, ...(r.aliases ?? [])].map(normalise);
  if (names.some((n) => n.startsWith(q))) return 2;
  if (names.some((n) => n.includes(q))) return 3;
  return null;
}

export const toSummary = (r: CompanyRecord): CompanySummary => ({ ticker: r.ticker, name: r.name, exchange: r.exchange });

export class CuratedDatasetProvider implements CompanyDataProvider {
  private readonly byTicker: Map<string, CompanyRecord>;

  constructor(records: CompanyRecord[] = loadCuratedRecords()) {
    this.byTicker = new Map(records.map((r) => [r.ticker, r]));
  }

  async search(query: string, limit = 8): Promise<CompanySummary[]> {
    const q = normalise(query);
    if (q === "") return [];
    return [...this.byTicker.values()]
      .map((r) => ({ r, score: matchScore(r, q) }))
      .filter((m): m is { r: CompanyRecord; score: number } => m.score !== null)
      .sort((a, b) => a.score - b.score || a.r.name.localeCompare(b.r.name))
      .slice(0, limit)
      .map((m) => toSummary(m.r));
  }

  async getCompany(ticker: string): Promise<CompanyRecord | null> {
    return this.byTicker.get(ticker.trim().toUpperCase()) ?? null;
  }
}
