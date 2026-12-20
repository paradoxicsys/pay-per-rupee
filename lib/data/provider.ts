import type { CompanyRecord } from "./schema";

/**
 * Where company data comes from. The UI only talks to this interface, so the
 * curated dataset can later be swapped for a server API or database.
 * Methods are async even though today's data is bundled, for that reason.
 */
export interface CompanySummary {
  ticker: string;
  name: string;
  exchange: CompanyRecord["exchange"];
}

export interface CompanyDataProvider {
  search(query: string): Promise<CompanySummary[]>;
  getCompany(ticker: string): Promise<CompanyRecord | null>;
}

/**
 * A source that only knows prices (e.g. a broker API). Fundamentals still come
 * from curated filings. See lib/data/providers/broker-api.ts (notes only).
 */
export interface PriceProvider {
  getLatestClose(ticker: string, exchange: CompanyRecord["exchange"]): Promise<CompanyRecord["price"] | null>;
}
