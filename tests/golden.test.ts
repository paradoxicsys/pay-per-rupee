/**
 * Shared "golden" cases: fixtures/valuation-cases.json holds inputs and the
 * expected analysis. The Rust API's tests read the SAME file, so if either
 * implementation changes behaviour, its tests fail.
 *
 * Regenerate (only after an intended behaviour change, and review the diff):
 *   UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRESETS, presetToInput } from "@/lib/presets";
import { analyse, type Analysis, type ValuationInput } from "@/lib/valuation";
import { peBand } from "@/lib/verdict";

const FILE = join(__dirname, "..", "fixtures", "valuation-cases.json");

const E: ValuationInput = {
  price: null,
  shares: null,
  profitCr: null,
  adjustmentCr: null,
  revenueCr: null,
  quantity: null,
  lowerPrice: null,
  higherPrice: null,
};
const c = (name: string, input: Partial<ValuationInput>) => ({ name, input: { ...E, ...input } });
const preset = (id: string) => presetToInput(PRESETS.find((p) => p.id === id)!);

/** The case list. Add cases here, then regenerate. */
const CASES: { name: string; input: ValuationInput }[] = [
  { name: "preset: OYO (with tax-credit adjustment)", input: preset("oyo") },
  { name: "preset: Eternal", input: preset("eternal") },
  { name: "preset: MRF", input: preset("mrf") },
  { name: "MRF with a buying plan", input: { ...preset("mrf"), quantity: 2, lowerPrice: 120000, higherPrice: 140000 } },
  c("everything empty", {}),
  c("price only", { price: 100 }),
  c("price and shares, no profit yet", { price: 100, shares: 1e8 }),
  c("zero profit is loss-making", { price: 100, shares: 1e8, profitCr: 0, revenueCr: 500 }),
  c("negative profit", { price: 50, shares: 1e8, profitCr: -20, revenueCr: 400 }),
  c("adjustment bigger than profit", { price: 100, shares: 1e7, profitCr: 10, adjustmentCr: 20 }),
  c("negative adjustment adds back a one-off loss", { price: 100, shares: 1e7, profitCr: 10, adjustmentCr: -5 }),
  c("zero adjustment counts as none", { price: 100, shares: 1e7, profitCr: 10, adjustmentCr: 0 }),
  c("zero revenue", { price: 100, shares: 1e7, profitCr: 10, revenueCr: 0 }),
  c("revenue missing", { price: 100, shares: 1e7, profitCr: 10 }),
  c("negative revenue is invalid", { price: 100, shares: 1e7, profitCr: 10, revenueCr: -1 }),
  c("zero price is invalid", { price: 0, shares: 1e7, profitCr: 10 }),
  c("negative shares is invalid", { price: 10, shares: -5, profitCr: 10 }),
  c("zero shares is invalid", { price: 10, shares: 0, profitCr: 10 }),
  c("P/E exactly 20", { price: 20, shares: 1e7, profitCr: 1 }),
  c("P/E exactly 35", { price: 35, shares: 1e7, profitCr: 1 }),
  c("P/E exactly 80", { price: 80, shares: 1e7, profitCr: 1 }),
  c("P/E 10 (cheap-ish)", { price: 10, shares: 1e7, profitCr: 1, revenueCr: 20 }),
  c("growth needed exactly 1 at 25x", { price: 25, shares: 1e7, profitCr: 1 }),
  c("tiny profit, huge P/E", { price: 500, shares: 1e9, profitCr: 0.01 }),
  c("fractional share count", { price: 12.5, shares: 1234567.5, profitCr: 3.3, revenueCr: 40.7 }),
  c("overflow becomes invalid, never Infinity", { price: 1e300, shares: 1e300, profitCr: 1 }),
  c("buying plan with both prices", { price: 410.25, shares: 9.65e9, profitCr: 493, quantity: 10, lowerPrice: 300, higherPrice: 500 }),
  c("buying plan with only a higher price", { price: 100, quantity: 5, higherPrice: 120 }),
  c("buying plan ignores zero or negative prices", { price: 100, quantity: 5, lowerPrice: 0, higherPrice: -3 }),
  c("quantity without price", { quantity: 10 }),
];

/**
 * Plain JSON view of an analysis (drops the echoed input) plus the P/E band,
 * which is what the Rust API's POST /v1/valuation returns.
 */
function expected(a: Analysis) {
  const { input: _input, ...rest } = a;
  void _input;
  return { ...rest, band: a.pe.ok ? peBand(a.pe.value) : null };
}

/** Equal within a relative 1e-12, the same tolerance the Rust tests use. */
function closeTo(actual: unknown, want: unknown, path: string) {
  if (typeof want === "number" && typeof actual === "number") {
    const scale = Math.max(1, Math.abs(want));
    expect(Math.abs(actual - want) / scale, path).toBeLessThanOrEqual(1e-12);
  } else if (want && typeof want === "object") {
    expect(actual, path).toBeTypeOf("object");
    expect(actual === null, path).toBe(want === null);
    if (actual === null) return;
    expect(Object.keys(actual as object).sort(), path).toEqual(Object.keys(want).sort());
    for (const k of Object.keys(want)) closeTo((actual as never)[k], (want as never)[k], `${path}.${k}`);
  } else {
    expect(actual, path).toEqual(want);
  }
}

if (process.env.UPDATE_GOLDEN) {
  const file = {
    $comment:
      "Shared golden cases for the TypeScript site (tests/golden.test.ts) and the Rust API (api/tests/golden.rs). Generated from lib/valuation.ts, whose results are checked against hand-worked figures in tests/valuation.test.ts. Regenerate only after an intended change: UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts",
    version: 1,
    cases: CASES.map(({ name, input }) => ({ name, input, expected: expected(analyse(input)) })),
  };
  writeFileSync(FILE, JSON.stringify(file, null, 2) + "\n");
}

const golden = JSON.parse(readFileSync(FILE, "utf8")) as {
  cases: { name: string; input: ValuationInput; expected: ReturnType<typeof expected> }[];
};

describe("golden cases (shared with the Rust API)", () => {
  it("the file has every case in the list, in order", () => {
    expect(golden.cases.map((g) => g.name)).toEqual(CASES.map((x) => x.name));
  });

  it.each(golden.cases.map((g) => [g.name, g] as const))("%s", (_name, g) => {
    closeTo(expected(analyse(g.input)), g.expected, "analysis");
  });

  it("never stores NaN or Infinity (JSON can't hold them anyway)", () => {
    const walk = (v: unknown): void => {
      if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(golden);
  });
});
