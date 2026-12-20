import { describe, expect, it } from "vitest";
import {
  addDays,
  filingDeadline,
  latestQuarterDue,
  parseQuarterLabel,
  quarterEnd,
  quarterLabel,
  quarterOf,
  tradingDaysBetween,
} from "@/lib/data/fiscal";
import { InvalidCompanyRecordError, parseCompanyRecord } from "@/lib/data/schema";
import { computeTtm } from "@/lib/data/ttm";
import { quarterlyRecord, TODAY, totalsRecord } from "./helpers/fixtures";

const parse = (raw: unknown) => parseCompanyRecord(raw, "test", TODAY);

/** Expect parsing to fail with a message mentioning `fragment`. */
function expectInvalid(raw: unknown, fragment: string) {
  try {
    parse(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(InvalidCompanyRecordError);
    expect((e as Error).message).toContain(fragment);
    return;
  }
  throw new Error(`expected record to be rejected (${fragment})`);
}

const withQuarters = (fn: (qs: Record<string, unknown>[]) => void) => {
  const r = quarterlyRecord();
  fn((r.fundamentals as { quarters: Record<string, unknown>[] }).quarters);
  return r;
};

describe("fiscal quarters", () => {
  it("parses and prints labels", () => {
    expect(parseQuarterLabel("Q2 FY27")).toEqual({ q: 2, fy: 2027 });
    expect(parseQuarterLabel("Q5 FY27")).toBeNull();
    expect(parseQuarterLabel("q2 fy27")).toBeNull();
    expect(quarterLabel({ q: 4, fy: 2030 })).toBe("Q4 FY30");
  });

  it("knows quarter end dates (FY27 = Apr 2026 – Mar 2027)", () => {
    expect(quarterEnd({ q: 1, fy: 2027 })).toBe("2026-06-30");
    expect(quarterEnd({ q: 2, fy: 2027 })).toBe("2026-09-30");
    expect(quarterEnd({ q: 3, fy: 2027 })).toBe("2026-12-31");
    expect(quarterEnd({ q: 4, fy: 2027 })).toBe("2027-03-31");
  });

  it("finds the quarter of a date", () => {
    expect(quarterOf("2026-12-20")).toEqual({ q: 3, fy: 2027 });
    expect(quarterOf("2027-01-01")).toEqual({ q: 4, fy: 2027 });
    expect(quarterOf("2026-04-01")).toEqual({ q: 1, fy: 2027 });
  });

  it("filing deadlines: 45 days, 60 for Q4, 21 for shareholding", () => {
    expect(filingDeadline({ q: 2, fy: 2027 }, "results")).toBe("2026-11-14");
    expect(filingDeadline({ q: 4, fy: 2026 }, "results")).toBe("2026-05-30");
    expect(filingDeadline({ q: 2, fy: 2027 }, "shareholding")).toBe("2026-10-21");
  });

  it("latest quarter due", () => {
    expect(latestQuarterDue("2026-12-20", "results")).toEqual({ q: 2, fy: 2027 });
    // On the deadline day itself the filing isn't late yet.
    expect(latestQuarterDue("2026-11-14", "results")).toEqual({ q: 1, fy: 2027 });
    expect(latestQuarterDue("2026-11-15", "results")).toEqual({ q: 2, fy: 2027 });
    // Q4 gets 60 days: on 15 May 2026 Q4 FY26 isn't due yet.
    expect(latestQuarterDue("2026-05-15", "results")).toEqual({ q: 3, fy: 2026 });
    expect(latestQuarterDue("2026-12-20", "shareholding")).toEqual({ q: 2, fy: 2027 });
    expect(latestQuarterDue("2027-01-22", "shareholding")).toEqual({ q: 3, fy: 2027 });
  });

  it("counts weekdays as trading days", () => {
    expect(tradingDaysBetween("2026-12-18", "2026-12-20")).toBe(0); // Fri → Sun
    expect(tradingDaysBetween("2026-12-18", "2026-12-25")).toBe(5);
    expect(tradingDaysBetween("2026-12-18", "2026-12-28")).toBe(6);
    expect(tradingDaysBetween("2026-12-18", "2026-12-18")).toBe(0);
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
  });
});

describe("schema: valid records", () => {
  it("accepts a quarterly record", () => {
    expect(parse(quarterlyRecord()).ticker).toBe("TESTCO");
  });

  it("accepts an unverified-totals record", () => {
    expect(parse(totalsRecord()).fundamentals.kind).toBe("ttmTotalsUnverified");
  });

  it("accepts negative quarterly profit", () => {
    expect(() => parse(quarterlyRecord())).not.toThrow(); // fixture has a −5 quarter
  });
});

describe("schema: rejects malformed records loudly", () => {
  it("wrong number of quarters", () => {
    expectInvalid(withQuarters((qs) => qs.pop()), "exactly the last 4 quarters");
  });

  it("label doesn't match period end", () => {
    expectInvalid(withQuarters((qs) => (qs[3].periodEnd = "2026-09-29")), "Q2 FY27 ends on 2026-09-30");
  });

  it("bad label", () => {
    expectInvalid(withQuarters((qs) => (qs[0].period = "Dec 2025")), 'should look like "Q2 FY27"');
  });

  it("gap between quarters", () => {
    const r = withQuarters((qs) => {
      qs[3].period = "Q3 FY27";
      qs[3].periodEnd = "2026-12-31";
    });
    expectInvalid({ ...r, price: { ...r.price, closeDate: "2026-12-18" } }, "consecutive");
  });

  it("quarters out of order", () => {
    expectInvalid(withQuarters((qs) => qs.reverse()), "oldest → newest");
  });

  it("unverified totals marked verified", () => {
    const r = totalsRecord();
    (r.fundamentals as unknown as { source: { verified: boolean } }).source.verified = true;
    expectInvalid(r, "can't be marked verified");
  });

  it("missing source", () => {
    const r = quarterlyRecord();
    delete (r.price as { source?: unknown }).source;
    expectInvalid(r, "price.source");
  });

  it("non-positive price, fractional shares, negative revenue", () => {
    expectInvalid(quarterlyRecord({ price: { value: 0, closeDate: TODAY, source: { label: "x", verified: false } } }), "greater than 0");
    expectInvalid(
      quarterlyRecord({ sharesOutstanding: { value: 10.5, asOf: TODAY, source: { label: "x", verified: false } } }),
      "whole number",
    );
    expectInvalid(withQuarters((qs) => (qs[0].revenueCr = -1)), "revenue can't be negative");
  });

  it("impossible or future dates", () => {
    expectInvalid(quarterlyRecord({ lastVerified: "2026-02-30" }), "YYYY-MM-DD");
    expectInvalid(quarterlyRecord({ lastVerified: "2027-01-01" }), "in the future");
  });

  it("adjustment without a real reason", () => {
    expectInvalid(
      quarterlyRecord({ adjustment: { amountCr: 5, reason: "tax", source: { label: "x", verified: false } } }),
      "full sentence",
    );
  });

  it("unknown fields (typos) are rejected", () => {
    expectInvalid(quarterlyRecord({ lastVerfied: "2026-12-01" }), "lastVerfied");
  });

  it("lower-case ticker", () => {
    expectInvalid(quarterlyRecord({ ticker: "testco" }), "upper-case");
  });

  it("lists every problem, not just the first", () => {
    try {
      parse(quarterlyRecord({ ticker: "x", exchange: "LSE" }));
    } catch (e) {
      expect((e as InvalidCompanyRecordError).problems.length).toBeGreaterThanOrEqual(2);
      return;
    }
    throw new Error("expected failure");
  });
});

describe("computeTtm", () => {
  it("sums the 4 quarters, including a loss quarter", () => {
    const ttm = computeTtm(parse(quarterlyRecord()).fundamentals);
    expect(ttm.revenueCr).toBe(401); // 100.1 + 100.2 + 100.3 + 100.4, no float noise
    expect(ttm.netProfitCr).toBe(25.7); // 10.1 + 10.2 − 5 + 10.4
    expect(ttm.periodLabel).toBe("TTM to Q2 FY27");
    expect(ttm.periodEnd).toBe("2026-09-30");
    expect(ttm.verified).toBe(true);
    expect(ttm.from).toBe("quarterly");
    expect(ttm.sources).toHaveLength(4);
  });

  it("is unverified if any quarter is unverified", () => {
    const r = withQuarters((qs) => ((qs[1].source as { verified: boolean }).verified = false));
    expect(computeTtm(parse(r).fundamentals).verified).toBe(false);
  });

  it("unverified totals pass through, never verified", () => {
    const ttm = computeTtm(parse(totalsRecord()).fundamentals);
    expect(ttm).toMatchObject({ revenueCr: 400, netProfitCr: 40, verified: false, from: "totals", periodLabel: null });
  });

  it("unverified totals with a known period get a label", () => {
    const r = totalsRecord();
    (r.fundamentals as unknown as { periodEnd: string | null }).periodEnd = "2026-09-30";
    expect(computeTtm(parse(r).fundamentals).periodLabel).toBe("TTM to Q2 FY27");
  });
});
