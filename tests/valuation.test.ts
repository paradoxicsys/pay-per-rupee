import { describe, expect, it } from "vitest";
import { PRESETS, presetToInput } from "@/lib/presets";
import { toShareCount } from "@/lib/units";
import {
  analyse,
  eps,
  marketCapCr,
  peRatio,
  position,
  scenarioPrice,
  type Metric,
  type ValuationInput,
} from "@/lib/valuation";

/** Published figures are rounded, so compare within ±0.5%. */
function expectClose(m: Metric, expected: number, tolerance = 0.005) {
  expect(m.ok, `expected a value, got ${JSON.stringify(m)}`).toBe(true);
  if (!m.ok) return;
  expect(Math.abs(m.value - expected) / Math.abs(expected)).toBeLessThanOrEqual(tolerance);
}

function presetAnalysis(id: string) {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`no preset ${id}`);
  return analyse(presetToInput(preset));
}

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

describe("market cap unit conversion (₹ × shares ÷ 10^7 = ₹ crore)", () => {
  it("MRF: ₹1,31,825 × 42.4 lakh shares ≈ ₹55,894 crore", () => {
    const shares = toShareCount(42.4, "lakh");
    expect(shares).toBe(4_240_000);
    const mcap = marketCapCr(131_825, shares);
    expectClose(mcap, 55_894);
    // Guard against the classic mistakes: forgetting ÷10^7, or treating lakh as crore.
    if (mcap.ok) {
      expect(mcap.value).not.toBeCloseTo(131_825 * 4_240_000, -3); // forgot ÷10^7
      expect(mcap.value).not.toBeCloseTo(5_589_380, -3); // lakh read as crore
    }
  });

  it("1 crore shares at ₹1 is ₹1 crore", () => {
    expect(marketCapCr(1, toShareCount(1, "crore"))).toEqual({ ok: true, value: 1 });
  });

  it("converts each share unit", () => {
    expect(toShareCount(5000, "shares")).toBe(5000);
    expect(toShareCount(1, "lakh")).toBe(100_000);
    expect(toShareCount(1766, "crore")).toBe(17_660_000_000);
  });
});

describe("preset: OYO (with tax-credit adjustment)", () => {
  const a = presetAnalysis("oyo");
  it("market cap ≈ ₹25,924 crore", () => expectClose(a.marketCapCr, 25_924));
  it("core profit = 994 − 678 = ₹316 crore", () => expectClose(a.coreProfitCr, 316));
  it("flags the adjustment", () => expect(a.hasAdjustment).toBe(true));
  it("reported EPS ≈ ₹0.563", () => expectClose(a.reportedEps, 0.563));
  it("core EPS ≈ ₹0.179 (shown as ₹0.18)", () => expectClose(a.coreEps, 0.179));
  it("P/E on core profit ≈ 82x", () => expectClose(a.pe, 82));
  it("core margin ≈ 3.38%", () => expectClose(a.margin, 0.0338));
  it("price/sales ≈ 2.77", () => expectClose(a.priceToSales, 2.77));
  it("profit needed at 25x ≈ ₹1,037 crore", () => expectClose(a.benchmarks[0].requiredProfitCr, 1037));
  it("growth needed at 25x ≈ 3.28x", () => expectClose(a.benchmarks[0].growth, 3.28));
  it("profit needed at 50x ≈ ₹518.5 crore", () => expectClose(a.benchmarks[1].requiredProfitCr, 518.5));
});

describe("preset: Eternal", () => {
  const a = presetAnalysis("eternal");
  it("market cap ≈ ₹3,95,891 crore", () => expectClose(a.marketCapCr, 395_891));
  it("no adjustment", () => expect(a.hasAdjustment).toBe(false));
  it("EPS ≈ ₹0.511", () => expectClose(a.coreEps, 0.511));
  it("P/E ≈ 803x", () => expectClose(a.pe, 803));
  it("margin ≈ 0.632%", () => expectClose(a.margin, 0.00632));
  it("price/sales ≈ 5.08", () => expectClose(a.priceToSales, 5.08));
  it("profit needed at 25x ≈ ₹15,836 crore", () => expectClose(a.benchmarks[0].requiredProfitCr, 15_836));
  it("growth needed at 25x ≈ 32x", () => expectClose(a.benchmarks[0].growth, 32.1));
});

describe("preset: MRF", () => {
  const a = presetAnalysis("mrf");
  it("market cap ≈ ₹55,894 crore", () => expectClose(a.marketCapCr, 55_894));
  it("EPS ≈ ₹5,368", () => expectClose(a.coreEps, 5_368));
  it("P/E ≈ 24.6x", () => expectClose(a.pe, 24.6));
  it("margin ≈ 6.86%", () => expectClose(a.margin, 0.0686));
  it("price/sales ≈ 1.69", () => expectClose(a.priceToSales, 1.685));
  it("profit needed at 25x ≈ ₹2,236 crore", () => expectClose(a.benchmarks[0].requiredProfitCr, 2_236));
  it("already earns it: growth needed < 1", () => {
    const g = a.benchmarks[0].growth;
    expect(g.ok && g.value < 1).toBe(true);
  });
});

describe("edge cases", () => {
  it("empty inputs give 'missing', never NaN", () => {
    const a = analyse(EMPTY);
    for (const m of [a.marketCapCr, a.coreProfitCr, a.coreEps, a.pe, a.margin, a.priceToSales]) {
      expect(m).toEqual({ ok: false, reason: "missing" });
    }
    expect(a.position).toBeNull();
  });

  it("zero profit is loss-making, not missing", () => {
    const a = analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: 0 });
    expect(a.pe).toEqual({ ok: false, reason: "loss-making" });
    expect(a.coreEps).toEqual({ ok: true, value: 0 });
  });

  it("negative profit is loss-making", () => {
    const a = analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: -50 });
    expect(a.pe).toEqual({ ok: false, reason: "loss-making" });
    expect(a.benchmarks[0].growth).toEqual({ ok: false, reason: "loss-making" });
  });

  it("adjustment larger than profit makes core profit negative → loss-making", () => {
    const a = analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: 10, adjustmentCr: 20 });
    expectClose(a.coreProfitCr, -10);
    expect(a.pe).toEqual({ ok: false, reason: "loss-making" });
  });

  it("zero revenue hides margin and P/S with a reason", () => {
    const a = analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: 10, revenueCr: 0 });
    expect(a.margin).toEqual({ ok: false, reason: "zero-revenue" });
    expect(a.priceToSales).toEqual({ ok: false, reason: "zero-revenue" });
  });

  it("empty revenue is 'missing', so rows can be hidden", () => {
    const a = analyse({ ...EMPTY, price: 100, shares: 1e7, profitCr: 10 });
    expect(a.margin).toEqual({ ok: false, reason: "missing" });
  });

  it("zero or negative price/shares is invalid", () => {
    expect(marketCapCr(0, 100)).toEqual({ ok: false, reason: "invalid" });
    expect(marketCapCr(10, -1)).toEqual({ ok: false, reason: "invalid" });
    expect(eps(10, 0)).toEqual({ ok: false, reason: "invalid" });
  });

  it("huge numbers stay finite", () => {
    const a = analyse({ ...EMPTY, price: 1e12, shares: 1e15, profitCr: 1e-9 });
    for (const m of [a.marketCapCr, a.pe]) {
      if (m.ok) expect(Number.isFinite(m.value)).toBe(true);
    }
  });

  it("P/E passes through EPS errors", () => {
    expect(peRatio(100, { ok: false, reason: "missing" })).toEqual({ ok: false, reason: "missing" });
  });
});

describe("position", () => {
  it("cost and gain/loss at lower and higher prices", () => {
    const p = position(410.25, 10, 300, 500);
    expect(p?.cost).toBeCloseTo(4102.5);
    expect(p?.lower?.gain).toBeCloseTo(-1102.5);
    expect(p?.higher?.gain).toBeCloseTo(897.5);
    expect(p?.higher?.gainPct).toBeCloseTo(0.21877, 4);
  });

  it("is null without quantity", () => {
    expect(position(100, null, null, null)).toBeNull();
  });

  it("omits outcomes that were not entered", () => {
    const p = position(100, 5, null, 120);
    expect(p?.lower).toBeNull();
    expect(p?.higher?.value).toBe(600);
  });
});

describe("scenario simulator", () => {
  it("no growth, same P/E → same price", () => {
    expectClose(scenarioPrice(410.25, 1, 803, { ok: true, value: 803 }), 410.25);
  });

  it("Eternal: 32x profit growth with P/E falling to 25x ≈ today's price", () => {
    const a = presetAnalysis("eternal");
    const g = a.benchmarks[0].growth;
    if (!g.ok) throw new Error("expected growth");
    expectClose(scenarioPrice(410.25, g.value, 25, a.pe), 410.25);
  });

  it("MRF: 2x profit at the same P/E doubles the price", () => {
    const a = presetAnalysis("mrf");
    if (!a.pe.ok) throw new Error("expected P/E");
    expectClose(scenarioPrice(131_825, 2, a.pe.value, a.pe), 263_650);
  });

  it("refuses to run when P/E is not meaningful", () => {
    expect(scenarioPrice(100, 2, 25, { ok: false, reason: "loss-making" })).toEqual({
      ok: false,
      reason: "loss-making",
    });
  });
});
