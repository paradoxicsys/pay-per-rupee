import { describe, expect, it } from "vitest";
import { CuratedDatasetProvider, loadCuratedRecords } from "@/lib/data/curated";
import { recordToInput, shareCountToUnit } from "@/lib/data/inputs";
import { InvalidCompanyRecordError, parseCompanyRecord } from "@/lib/data/schema";
import { formatPayPerRupee } from "@/lib/format";
import { analyse } from "@/lib/valuation";
import { quarterlyRecord, TODAY } from "./helpers/fixtures";

const provider = new CuratedDatasetProvider();

describe("CuratedDatasetProvider.search", () => {
  it("finds by exact ticker, any case", async () => {
    expect((await provider.search("mrf"))[0]?.ticker).toBe("MRF");
  });

  it("finds by name and by alias (former name)", async () => {
    expect((await provider.search("Eternal"))[0]?.ticker).toBe("ETERNAL");
    expect((await provider.search("zomato"))[0]?.ticker).toBe("ETERNAL");
    expect((await provider.search("oravel"))[0]?.ticker).toBe("PRISMOYO");
    expect((await provider.search("oyo"))[0]?.ticker).toBe("PRISMOYO");
  });

  it("ignores spaces and punctuation", async () => {
    expect((await provider.search("  Oravel-Stays "))[0]?.ticker).toBe("PRISMOYO");
  });

  it("empty query or no match returns nothing", async () => {
    expect(await provider.search("")).toEqual([]);
    expect(await provider.search("   ")).toEqual([]);
    expect(await provider.search("reliance")).toEqual([]);
  });

  it("ranks exact ticker above prefix above name match", async () => {
    const recs = [
      parseCompanyRecord(quarterlyRecord({ ticker: "ABCX", name: "Zeta Ltd" }), "a", TODAY),
      parseCompanyRecord(quarterlyRecord({ ticker: "ABC", name: "Yota Ltd" }), "b", TODAY),
      parseCompanyRecord(quarterlyRecord({ ticker: "QQQ", name: "Abc Foods", aliases: [] }), "c", TODAY),
      parseCompanyRecord(quarterlyRecord({ ticker: "RRR", name: "Big Abc", aliases: [] }), "d", TODAY),
    ];
    const results = await new CuratedDatasetProvider(recs).search("abc");
    expect(results.map((r) => r.ticker)).toEqual(["ABC", "ABCX", "QQQ", "RRR"]);
  });

  it("returns summaries only (ticker, name, exchange)", async () => {
    expect(await provider.search("MRF")).toEqual([{ ticker: "MRF", name: "MRF", exchange: "NSE" }]);
  });
});

describe("CuratedDatasetProvider.getCompany", () => {
  it("gets a full record, case-insensitive", async () => {
    const r = await provider.getCompany(" eternal ");
    expect(r?.name).toBe("Eternal");
    expect(r?.price.source.label).toMatch(/author-supplied/);
  });

  it("returns null for unknown tickers", async () => {
    expect(await provider.getCompany("NOPE")).toBeNull();
  });
});

describe("loading", () => {
  it("a malformed bundled file throws instead of loading", () => {
    expect(() => loadCuratedRecords([{ file: "BAD.json", data: { ticker: "BAD" } }])).toThrow(InvalidCompanyRecordError);
  });
});

describe("seeded companies still give the same answers", () => {
  const cases: [string, number, string][] = [
    ["PRISMOYO", 82.04, "₹82.04"],
    ["ETERNAL", 803, "₹803"],
    ["MRF", 24.56, "₹24.56"],
  ];
  it.each(cases)("%s → %s per ₹1 of profit", async (ticker, expected, shown) => {
    const r = await provider.getCompany(ticker);
    const pe = analyse(recordToInput(r!)).pe;
    expect(pe.ok).toBe(true);
    if (!pe.ok) return;
    expect(Math.abs(pe.value - expected) / expected).toBeLessThanOrEqual(0.005);
    expect(formatPayPerRupee(pe.value)).toBe(shown);
  });
});

describe("shareCountToUnit", () => {
  it("picks crore, lakh or shares", () => {
    expect(shareCountToUnit(17_660_000_000)).toEqual({ value: 1766, unit: "crore" });
    expect(shareCountToUnit(4_240_000)).toEqual({ value: 42.4, unit: "lakh" });
    expect(shareCountToUnit(5000)).toEqual({ value: 5000, unit: "shares" });
  });
});
