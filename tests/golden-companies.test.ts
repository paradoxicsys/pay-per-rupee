/**
 * Shared company golden cases: fixtures/company-cases.json, also read by the
 * Rust API (api/tests/golden_companies.rs). Covers record validation, TTM,
 * freshness, the valuation of each record, and search ranking.
 *
 * Real companies are referenced by ticker (their data stays in data/companies);
 * the fictional TESTCO records are written into the file.
 *
 * Regenerate (only after an intended change, and review the diff):
 *   UPDATE_GOLDEN=1 npx vitest run tests/golden-companies.test.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPANY_FILES } from "@/data/companies";
import { CuratedDatasetProvider, loadCuratedRecords } from "@/lib/data/curated";
import { assessFreshness } from "@/lib/data/freshness";
import { recordToInput } from "@/lib/data/inputs";
import { parseCompanyRecord } from "@/lib/data/schema";
import { computeTtm } from "@/lib/data/ttm";
import { analyse } from "@/lib/valuation";
import { quarterlyRecord, totalsRecord } from "./helpers/fixtures";
import { expectAllFinite, expectClose, valuationJson } from "./helpers/golden";

const FILE = join(__dirname, "..", "fixtures", "company-cases.json");

/** Dates to judge freshness on: same day, a week later, after Q3 results are due, months later. */
const TODAYS = ["2026-12-19", "2026-12-28", "2027-02-20", "2027-06-01"];
/** Validation's "not in the future" check uses this date for the invalid cases. */
const VALIDATION_TODAY = "2026-12-22";

type RecordRef = { label: string; bundled: string } | { label: string; data: unknown };

const fictionalQuarter = (period: string, periodEnd: string, verified = true) => ({
  period,
  periodEnd,
  revenueCr: 50.25,
  netProfitCr: 5.1,
  source: { label: "Test fixture (fictional)", verified },
});

const RECORDS: RecordRef[] = [
  ...COMPANY_FILES.map((f) => ({ label: `bundled ${f.file}`, bundled: f.file.replace(/\.json$/, "") })),
  { label: "TESTCO quarterly, verified, shares from Q2", data: quarterlyRecord() },
  { label: "TESTCO totals (unverified, period unknown)", data: totalsRecord() },
  {
    label: "TESTCO totals with a known period",
    data: totalsRecord({
      fundamentals: { kind: "ttmTotalsUnverified", revenueCr: 400, netProfitCr: 40, periodEnd: "2026-06-30", source: { label: "Test fixture (fictional)", verified: false } },
    }),
  },
  {
    label: "TESTCO quarterly with an adjustment and one unverified quarter",
    data: quarterlyRecord({
      sharesOutstanding: { value: 12_345_678, asOf: "2026-03-31", source: { label: "Test fixture (fictional)", verified: false } },
      fundamentals: {
        kind: "quarterly",
        quarters: [
          fictionalQuarter("Q2 FY26", "2025-09-30"),
          fictionalQuarter("Q3 FY26", "2025-12-31"),
          fictionalQuarter("Q4 FY26", "2026-03-31", false),
          fictionalQuarter("Q1 FY27", "2026-06-30"),
        ],
      },
      adjustment: { amountCr: 3.3, reason: "A fictional one-off gain, removed for testing.", source: { label: "Test fixture (fictional)", verified: true, url: "https://example.com/filing" } },
    }),
  },
  {
    label: "TESTCO loss-making quarterly",
    data: quarterlyRecord({
      fundamentals: {
        kind: "quarterly",
        quarters: [
          { ...fictionalQuarter("Q3 FY26", "2025-12-31"), netProfitCr: -10 },
          { ...fictionalQuarter("Q4 FY26", "2026-03-31"), netProfitCr: -10 },
          { ...fictionalQuarter("Q1 FY27", "2026-06-30"), netProfitCr: -10 },
          { ...fictionalQuarter("Q2 FY27", "2026-09-30"), netProfitCr: 2 },
        ],
      },
    }),
  },
];

/** Each must be rejected by BOTH validators (messages may differ). */
const q = quarterlyRecord() as { fundamentals: { quarters: Record<string, unknown>[] } };
const quarters = q.fundamentals.quarters;
const withQuarters = (qs: unknown[]) => quarterlyRecord({ fundamentals: { kind: "quarterly", quarters: qs } });
const INVALID: { label: string; data: unknown }[] = [
  { label: "unknown top-level field", data: { ...quarterlyRecord(), pric: 1 } },
  { label: "unknown field in a source", data: quarterlyRecord({ price: { value: 1, closeDate: "2026-12-18", source: { label: "x", verified: true, extra: 1 } } }) },
  { label: "missing lastVerified (must be present, may be null)", data: (() => { const r: Record<string, unknown> = quarterlyRecord(); delete r.lastVerified; return r; })() },
  { label: "lower-case ticker", data: quarterlyRecord({ ticker: "testco" }) },
  { label: "blank name", data: quarterlyRecord({ name: "   " }) },
  { label: "unknown exchange", data: quarterlyRecord({ exchange: "NYSE" }) },
  { label: "zero price", data: quarterlyRecord({ price: { value: 0, closeDate: "2026-12-18", source: { label: "x", verified: true } } }) },
  { label: "fractional shares", data: quarterlyRecord({ sharesOutstanding: { value: 10.5, asOf: null, source: { label: "x", verified: true } } }) },
  { label: "impossible date", data: quarterlyRecord({ lastVerified: "2026-02-30" }) },
  { label: "badly written date", data: quarterlyRecord({ lastVerified: "2026-1-5" }) },
  { label: "date in the future", data: quarterlyRecord({ lastVerified: "2027-01-01" }) },
  { label: "only 3 quarters", data: withQuarters(quarters.slice(1)) },
  { label: "quarters out of order", data: withQuarters([quarters[1], quarters[0], quarters[2], quarters[3]]) },
  { label: "a gap between quarters", data: withQuarters([quarters[0], quarters[1], quarters[2], fictionalQuarter("Q3 FY27", "2026-12-31")]) },
  { label: "malformed quarter label", data: withQuarters([{ ...quarters[0], period: "Q5 FY26" }, ...quarters.slice(1)]) },
  { label: "periodEnd doesn't match the quarter", data: withQuarters([{ ...quarters[0], periodEnd: "2025-12-30" }, ...quarters.slice(1)]) },
  { label: "negative revenue", data: withQuarters([{ ...quarters[0], revenueCr: -1 }, ...quarters.slice(1)]) },
  { label: "totals marked verified", data: totalsRecord({ fundamentals: { kind: "ttmTotalsUnverified", revenueCr: 1, netProfitCr: 1, periodEnd: null, source: { label: "x", verified: true } } }) },
  { label: "unknown fundamentals kind", data: totalsRecord({ fundamentals: { kind: "annual", revenueCr: 1 } }) },
  { label: "adjustment reason too short", data: quarterlyRecord({ adjustment: { amountCr: 1, reason: "one-off", source: { label: "x", verified: true } } }) },
  { label: "number given as text", data: quarterlyRecord({ price: { value: "100", closeDate: "2026-12-18", source: { label: "x", verified: true } } }) },
];

const SEARCH_QUERIES = ["mrf", "MRF", "zomato", "oyo", "e", "m", "r", "Oravel Stays", "rubber", "blink", "xyz", "", "  ", "&"];

// ---------------------------------------------------------------------------

const bundled = new Map(COMPANY_FILES.map((f) => [f.file.replace(/\.json$/, ""), f.data]));
const rawOf = (r: RecordRef) => ("bundled" in r ? bundled.get(r.bundled) : r.data);

function expectedFor(raw: unknown, today: string) {
  const record = parseCompanyRecord(raw, "golden", today);
  return {
    ttm: computeTtm(record.fundamentals),
    freshness: assessFreshness(record, today),
    valuation: valuationJson(analyse(recordToInput(record))),
  };
}

async function searchResults() {
  const provider = new CuratedDatasetProvider(loadCuratedRecords(COMPANY_FILES, VALIDATION_TODAY));
  const out = [];
  for (const query of SEARCH_QUERIES) out.push({ query, limit: 8, tickers: (await provider.search(query)).map((s) => s.ticker) });
  out.push({ query: "r", limit: 1, tickers: (await provider.search("r", 1)).map((s) => s.ticker) });
  return out;
}

if (process.env.UPDATE_GOLDEN) {
  const file = {
    $comment:
      "Shared company cases for the TypeScript site (tests/golden-companies.test.ts) and the Rust API (api/tests/golden_companies.rs). TESTCO is fictional. Regenerate only after an intended change: UPDATE_GOLDEN=1 npx vitest run tests/golden-companies.test.ts",
    version: 1,
    validationToday: VALIDATION_TODAY,
    records: RECORDS,
    cases: RECORDS.flatMap((r, record) => TODAYS.map((today) => ({ record, today, expected: expectedFor(rawOf(r), today) }))),
    search: await searchResults(),
    invalid: INVALID,
  };
  writeFileSync(FILE, JSON.stringify(file, null, 2) + "\n");
}

const golden = JSON.parse(readFileSync(FILE, "utf8")) as {
  records: RecordRef[];
  cases: { record: number; today: string; expected: unknown }[];
  search: { query: string; limit: number; tickers: string[] }[];
  invalid: { label: string; data: unknown }[];
};

const STALE_HINT = "fixtures/company-cases.json is out of date: regenerate with UPDATE_GOLDEN=1 (see the top of this file)";

describe("company golden cases (shared with the Rust API)", () => {
  it("the file lists the current records and invalid cases", () => {
    expect(golden.records.map((r) => r.label), STALE_HINT).toEqual(RECORDS.map((r) => r.label));
    expect(golden.invalid.map((r) => r.label), STALE_HINT).toEqual(INVALID.map((r) => r.label));
    expect(golden.cases).toHaveLength(RECORDS.length * TODAYS.length);
  });

  it.each(golden.cases.map((c) => [`${golden.records[c.record].label} on ${c.today}`, c] as const))("%s", (_n, c) => {
    expectClose(expectedFor(rawOf(golden.records[c.record]), c.today), c.expected, "company");
  });

  it("search ranks the same way", async () => {
    expect(golden.search, STALE_HINT).toEqual(await searchResults());
  });

  it.each(golden.invalid.map((r) => [r.label, r.data] as const))("rejects: %s", (_n, data) => {
    expect(() => parseCompanyRecord(data, "golden", VALIDATION_TODAY)).toThrow();
  });

  it("never stores NaN or Infinity", () => {
    expectAllFinite(golden);
  });
});
