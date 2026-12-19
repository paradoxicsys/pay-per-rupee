import { describe, expect, it } from "vitest";
import { PRESETS, presetToInput } from "@/lib/presets";
import { analyse, type ValuationInput } from "@/lib/valuation";
import { buildSummary, CAUTION, peBand } from "@/lib/verdict";

const summaryFor = (id: string) => {
  const p = PRESETS.find((x) => x.id === id)!;
  return buildSummary(p.name, analyse(presetToInput(p)));
};

const EMPTY: ValuationInput = {
  price: null,
  shares: null,
  profitCr: null,
  adjustmentCr: null,
  revenueCr: null,
  quantity: null,
  lowerPrice: null,
  higherPrice: null,
};

describe("peBand", () => {
  it.each([
    [5, "cheap-ish"],
    [19.99, "cheap-ish"],
    [20, "fair"],
    [34.9, "fair"],
    [35, "expensive"],
    [80, "expensive"],
    [80.1, "expectations-heavy"],
    [803, "expectations-heavy"],
  ])("P/E %s → %s", (pe, band) => expect(peBand(pe)).toBe(band));
});

describe("buildSummary", () => {
  it("Eternal is expectations-heavy and needs ~32x growth", () => {
    const s = summaryFor("eternal");
    expect(s.status).toBe("ok");
    if (s.status !== "ok") return;
    expect(s.band).toBe("expectations-heavy");
    expect(s.text).toContain("At ₹410.25, Eternal costs ₹803 for every ₹1 of yearly profit");
    expect(s.text).toContain("grow about 32.1x");
    expect(s.text).toContain(CAUTION);
  });

  it("OYO explains the core-profit adjustment", () => {
    const s = summaryFor("oyo");
    expect(s.status === "ok" && s.band).toBe("expectations-heavy");
    expect(s.text).toContain("core profit of ₹316 crore");
    expect(s.text).toContain("₹678 crore of one-off items");
    expect(s.text).toContain("grow about 3.3x");
  });

  it("MRF is fair and already earns the 25x profit", () => {
    const s = summaryFor("mrf");
    expect(s.status === "ok" && s.band).toBe("fair");
    expect(s.text).toContain("already earns enough profit");
  });

  it("asks for what is missing", () => {
    expect(buildSummary("X", analyse(EMPTY)).text).toBe(
      "Enter share price, total shares and yearly profit to see the summary.",
    );
    expect(buildSummary("X", analyse({ ...EMPTY, price: 10, shares: 100 })).text).toBe(
      "Enter yearly profit to see the summary.",
    );
  });

  it("explains loss-making companies without a P/E", () => {
    const s = buildSummary("Startup", analyse({ ...EMPTY, price: 50, shares: 1e8, profitCr: -20 }));
    expect(s.status).toBe("loss-making");
    expect(s.text).toContain("P/E is not meaningful");
    expect(s.text).not.toMatch(/NaN|Infinity/);
  });

  it("falls back to 'this company' when name is blank", () => {
    const s = buildSummary("  ", analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: 1 }));
    expect(s.text).toContain("this company costs");
  });

  it("flags invalid inputs", () => {
    expect(buildSummary("X", analyse({ ...EMPTY, price: 0, shares: 1, profitCr: 1 })).status).toBe("invalid");
  });
});
