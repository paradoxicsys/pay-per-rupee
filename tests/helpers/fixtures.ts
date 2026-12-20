/**
 * FICTIONAL test fixtures. "TESTCO" is not a real company and these numbers
 * are made up purely to exercise the code. Never copy them into data/.
 */

const source = (verified = true) => ({ label: "Test fixture (fictional)", verified });

export function quarterlyRecord(overrides: Record<string, unknown> = {}) {
  return {
    ticker: "TESTCO",
    name: "Test Company Ltd (fictional)",
    exchange: "NSE",
    aliases: ["Testy"],
    basis: "consolidated",
    price: { value: 100, closeDate: "2026-12-18", source: source() },
    sharesOutstanding: { value: 10_000_000, asOf: "2026-09-30", source: source() },
    fundamentals: {
      kind: "quarterly",
      quarters: [
        { period: "Q3 FY26", periodEnd: "2025-12-31", revenueCr: 100.1, netProfitCr: 10.1, source: source() },
        { period: "Q4 FY26", periodEnd: "2026-03-31", revenueCr: 100.2, netProfitCr: 10.2, source: source() },
        { period: "Q1 FY27", periodEnd: "2026-06-30", revenueCr: 100.3, netProfitCr: -5, source: source() },
        { period: "Q2 FY27", periodEnd: "2026-09-30", revenueCr: 100.4, netProfitCr: 10.4, source: source() },
      ],
    },
    lastVerified: "2026-12-19",
    ...overrides,
  };
}

export function totalsRecord(overrides: Record<string, unknown> = {}) {
  return quarterlyRecord({
    fundamentals: {
      kind: "ttmTotalsUnverified",
      revenueCr: 400,
      netProfitCr: 40,
      periodEnd: null,
      source: source(false),
    },
    lastVerified: null,
    ...overrides,
  });
}

export const TODAY = "2026-12-20";
