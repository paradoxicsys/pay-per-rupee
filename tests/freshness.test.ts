import { describe, expect, it } from "vitest";
import { CuratedDatasetProvider } from "@/lib/data/curated";
import { assessFreshness } from "@/lib/data/freshness";
import { parseCompanyRecord } from "@/lib/data/schema";
import { quarterlyRecord, totalsRecord } from "./helpers/fixtures";

const rec = (raw: unknown) => parseCompanyRecord(raw, "test", "2030-01-01");
const fresh = rec(quarterlyRecord()); // price 18 Dec 2026, Q2 FY27 results, shares as of 30 Sep 2026, verified

describe("price staleness (5 trading days)", () => {
  it("fresh within 5 trading days, weekends don't count", () => {
    expect(assessFreshness(fresh, "2026-12-20").price).toMatchObject({ level: "fresh", tradingDaysOld: 0 });
    expect(assessFreshness(fresh, "2026-12-25").price).toMatchObject({ level: "fresh", tradingDaysOld: 5 });
  });

  it("stale on the 6th trading day", () => {
    const p = assessFreshness(fresh, "2026-12-28").price;
    expect(p.level).toBe("stale");
    expect(p.message).toBe("Price may be stale: close of 18 Dec 2026 (6 trading days ago)");
  });
});

describe("results staleness (filing deadlines)", () => {
  it("Q2 FY27 is current until Q3 FY27 is due (31 Dec + 45 days = 14 Feb 2027)", () => {
    expect(assessFreshness(fresh, "2027-02-14").fundamentals.level).toBe("fresh");
    const f = assessFreshness(fresh, "2027-02-15").fundamentals;
    expect(f.level).toBe("stale");
    expect(f.message).toBe("Results may be stale: latest is Q2 FY27; Q3 FY27 should be out");
  });

  it("unknown TTM period is 'unknown', never 'fresh'", () => {
    const f = assessFreshness(rec(totalsRecord()), "2026-12-20");
    expect(f.fundamentals.level).toBe("unknown");
    expect(f.badges.map((b) => b.text)).toContain("TTM period not stated");
  });

  it("unverified totals with a known period are still judged", () => {
    const raw = totalsRecord();
    (raw.fundamentals as unknown as { periodEnd: string }).periodEnd = "2026-06-30";
    expect(assessFreshness(rec(raw), "2026-12-20").fundamentals.level).toBe("stale");
  });
});

describe("share-count staleness (21 days after quarter end)", () => {
  it("fresh, then stale once the next pattern is due", () => {
    expect(assessFreshness(fresh, "2027-01-21").shares.level).toBe("fresh");
    expect(assessFreshness(fresh, "2027-01-22").shares.level).toBe("stale");
  });

  it("unknown date is 'unknown'", () => {
    const raw = quarterlyRecord();
    (raw.sharesOutstanding as { asOf: string | null }).asOf = null;
    expect(assessFreshness(rec(raw), "2026-12-20").shares.level).toBe("unknown");
  });
});

describe("verification and badges", () => {
  it("a fully verified, current record has no badges", () => {
    const f = assessFreshness(fresh, "2026-12-20");
    expect(f.unverified).toEqual([]);
    expect(f.badges).toEqual([]);
  });

  it("lists unverified figures", () => {
    const raw = quarterlyRecord();
    (raw.price.source as { verified: boolean }).verified = false;
    const f = assessFreshness(rec(raw), "2026-12-20");
    expect(f.unverified).toEqual(["price"]);
    expect(f.badges[0]).toMatchObject({ kind: "unverified" });
  });

  it("stale badges come before unverified ones", () => {
    const f = assessFreshness(rec(totalsRecord()), "2027-03-01");
    expect(f.badges[0].kind).toBe("stale");
  });
});

describe("seeded companies today", () => {
  it("on 20 Dec 2026: price fresh, but unverified and TTM period unknown", async () => {
    const r = await new CuratedDatasetProvider().getCompany("MRF");
    const f = assessFreshness(r!, "2026-12-20");
    expect(f.price.level).toBe("fresh");
    expect(f.fundamentals.level).toBe("unknown");
    expect(f.shares.level).toBe("unknown");
    expect(f.unverified).toEqual(["price", "shares", "profit & revenue"]);
  });

  it("from 28 Dec 2026 the price is flagged stale", async () => {
    const r = await new CuratedDatasetProvider().getCompany("PRISMOYO");
    const f = assessFreshness(r!, "2026-12-28");
    expect(f.price.level).toBe("stale");
    expect(f.unverified).toContain("adjustment");
  });
});
