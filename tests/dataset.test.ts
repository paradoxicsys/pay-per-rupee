import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPANY_FILES } from "@/data/companies";
import { localToday } from "@/lib/data/fiscal";
import { InvalidCompanyRecordError, parseCompanyRecord } from "@/lib/data/schema";
import { computeTtm } from "@/lib/data/ttm";

const DIR = join(__dirname, "..", "data", "companies");
const jsonFiles = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const today = localToday();

describe("bundled dataset", () => {
  it("has files", () => expect(jsonFiles.length).toBeGreaterThan(0));

  it.each(jsonFiles)("%s is a valid record named after its ticker", (file) => {
    const raw = JSON.parse(readFileSync(join(DIR, file), "utf8"));
    const record = parseCompanyRecord(raw, file, today); // throws with every problem listed
    expect(`${record.ticker}.json`).toBe(file);
  });

  it("every file is registered in data/companies/index.ts, and nothing extra", () => {
    expect(COMPANY_FILES.map((f) => f.file).sort()).toEqual([...jsonFiles].sort());
  });

  it("tickers are unique", () => {
    const tickers = COMPANY_FILES.map((f) => (f.data as { ticker: string }).ticker);
    expect(new Set(tickers).size).toBe(tickers.length);
  });

  it("unverified seed records say so everywhere", () => {
    for (const { file, data } of COMPANY_FILES) {
      const r = parseCompanyRecord(data, file, today);
      if (r.lastVerified !== null) continue;
      expect(computeTtm(r.fundamentals).verified, file).toBe(false);
      expect(r.price.source.verified, file).toBe(false);
    }
  });

  it("the template is NOT a valid record (so it can't be shipped by accident)", () => {
    const raw = JSON.parse(readFileSync(join(__dirname, "..", "data", "company-template.json"), "utf8"));
    expect(() => parseCompanyRecord(raw, "template", today)).toThrow(InvalidCompanyRecordError);
  });

  it("a malformed record fails loudly with file name and field path", () => {
    const broken = { ...(COMPANY_FILES[0].data as object), price: { value: -1 } };
    expect(() => parseCompanyRecord(broken, "BROKEN.json", today)).toThrow(/BROKEN\.json[\s\S]*price/);
  });
});
