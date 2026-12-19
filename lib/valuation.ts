import { CRORE } from "./units";

/**
 * Every calculation returns a Metric instead of a bare number.
 * A Metric is either a finite value, or a reason why there is no value.
 * The UI is forced (by TypeScript) to handle the "no value" case, so
 * NaN / Infinity can never reach the screen.
 */
export type Reason =
  | "missing" // a required input is empty
  | "loss-making" // profit is zero or negative, so P/E has no meaning
  | "zero-revenue" // can't divide by zero revenue
  | "invalid"; // inputs out of range (e.g. price ≤ 0)

export type Metric =
  | { ok: true; value: number }
  | { ok: false; reason: Reason };

const ok = (value: number): Metric =>
  Number.isFinite(value) ? { ok: true, value } : { ok: false, reason: "invalid" };
const fail = (reason: Reason): Metric => ({ ok: false, reason });

/** Normal P/E multiples we compare against. */
export const BENCHMARK_MULTIPLES = [25, 50] as const;

// ---------------------------------------------------------------------------
// Building blocks — each one is a single formula, easy to test on its own.
// ---------------------------------------------------------------------------

/** Market cap (₹ crore) = price (₹) × shares (count) ÷ 10^7. */
export function marketCapCr(price: number | null, shares: number | null): Metric {
  if (price === null || shares === null) return fail("missing");
  if (price <= 0 || shares <= 0) return fail("invalid");
  return ok((price * shares) / CRORE);
}

/** Core profit (₹ crore) = reported profit − one-off gains. */
export function coreProfitCr(profitCr: number | null, adjustmentCr: number | null): Metric {
  if (profitCr === null) return fail("missing");
  return ok(profitCr - (adjustmentCr ?? 0));
}

/** EPS (₹ per share) = profit (₹ crore) × 10^7 ÷ shares. */
export function eps(profitCr: number | null, shares: number | null): Metric {
  if (profitCr === null || shares === null) return fail("missing");
  if (shares <= 0) return fail("invalid");
  return ok((profitCr * CRORE) / shares);
}

/**
 * P/E = price ÷ EPS (same as market cap ÷ profit).
 * Only meaningful when profit is positive.
 */
export function peRatio(price: number | null, epsValue: Metric): Metric {
  if (price === null) return fail("missing");
  if (!epsValue.ok) return epsValue;
  if (price <= 0) return fail("invalid");
  if (epsValue.value <= 0) return fail("loss-making");
  return ok(price / epsValue.value);
}

/** Profit margin (fraction, 0.034 = 3.4%) = profit ÷ revenue. */
export function profitMargin(profitCr: Metric, revenueCr: number | null): Metric {
  if (revenueCr === null) return fail("missing");
  if (!profitCr.ok) return profitCr;
  if (revenueCr < 0) return fail("invalid");
  if (revenueCr === 0) return fail("zero-revenue");
  return ok(profitCr.value / revenueCr);
}

/** Price-to-sales = market cap ÷ revenue. */
export function priceToSales(mcapCr: Metric, revenueCr: number | null): Metric {
  if (revenueCr === null) return fail("missing");
  if (!mcapCr.ok) return mcapCr;
  if (revenueCr < 0) return fail("invalid");
  if (revenueCr === 0) return fail("zero-revenue");
  return ok(mcapCr.value / revenueCr);
}

/** Profit needed to justify today's price at a given P/E = market cap ÷ multiple. */
export function requiredProfitCr(mcapCr: Metric, multiple: number): Metric {
  if (!mcapCr.ok) return mcapCr;
  if (multiple <= 0) return fail("invalid");
  return ok(mcapCr.value / multiple);
}

/** Growth already priced in = required profit ÷ current profit. */
export function growthNeeded(required: Metric, currentProfitCr: Metric): Metric {
  if (!required.ok) return required;
  if (!currentProfitCr.ok) return currentProfitCr;
  if (currentProfitCr.value <= 0) return fail("loss-making");
  return ok(required.value / currentProfitCr.value);
}

/**
 * Scenario: future price = current price × profit growth × (future P/E ÷ current P/E).
 * (Because price = P/E × EPS, and EPS grows with profit.)
 */
export function scenarioPrice(
  price: number,
  profitGrowth: number,
  futurePe: number,
  currentPe: Metric,
): Metric {
  if (!currentPe.ok) return currentPe;
  if (price <= 0 || profitGrowth < 0 || futurePe <= 0) return fail("invalid");
  return ok(price * profitGrowth * (futurePe / currentPe.value));
}

// ---------------------------------------------------------------------------
// Position: what buying N shares costs, and gain/loss at other prices.
// ---------------------------------------------------------------------------

export interface PriceOutcome {
  atPrice: number;
  value: number; // ₹ total value at that price
  gain: number; // ₹ (negative = loss)
  gainPct: number; // fraction
}

export interface Position {
  quantity: number;
  cost: number; // ₹
  lower: PriceOutcome | null;
  higher: PriceOutcome | null;
}

export function position(
  price: number | null,
  quantity: number | null,
  lowerPrice: number | null,
  higherPrice: number | null,
): Position | null {
  if (price === null || quantity === null || price <= 0 || quantity <= 0) return null;
  const cost = price * quantity;
  const outcome = (p: number | null): PriceOutcome | null => {
    if (p === null || p <= 0) return null;
    const value = p * quantity;
    return { atPrice: p, value, gain: value - cost, gainPct: (p - price) / price };
  };
  return { quantity, cost, lower: outcome(lowerPrice), higher: outcome(higherPrice) };
}

// ---------------------------------------------------------------------------
// Full analysis — what the UI renders.
// ---------------------------------------------------------------------------

export interface ValuationInput {
  price: number | null; // ₹
  shares: number | null; // plain count
  profitCr: number | null; // reported, ₹ crore
  adjustmentCr: number | null; // one-off gains to remove, ₹ crore
  revenueCr: number | null; // ₹ crore
  quantity: number | null;
  lowerPrice: number | null;
  higherPrice: number | null;
}

export interface Benchmark {
  multiple: number;
  requiredProfitCr: Metric;
  growth: Metric;
}

export interface Analysis {
  input: ValuationInput;
  marketCapCr: Metric;
  /** True when a non-zero adjustment turns reported profit into core profit. */
  hasAdjustment: boolean;
  coreProfitCr: Metric;
  reportedEps: Metric;
  coreEps: Metric;
  /** P/E on core profit (equals reported when there is no adjustment). */
  pe: Metric;
  margin: Metric;
  priceToSales: Metric;
  benchmarks: Benchmark[];
  position: Position | null;
}

export function analyse(input: ValuationInput): Analysis {
  const { price, shares, profitCr, adjustmentCr, revenueCr } = input;
  const mcap = marketCapCr(price, shares);
  const core = coreProfitCr(profitCr, adjustmentCr);
  const coreEps = eps(core.ok ? core.value : null, shares);

  return {
    input,
    marketCapCr: mcap,
    hasAdjustment: adjustmentCr !== null && adjustmentCr !== 0,
    coreProfitCr: core,
    reportedEps: eps(profitCr, shares),
    coreEps,
    pe: peRatio(price, coreEps),
    margin: profitMargin(core, revenueCr),
    priceToSales: priceToSales(mcap, revenueCr),
    benchmarks: BENCHMARK_MULTIPLES.map((multiple) => {
      const required = requiredProfitCr(mcap, multiple);
      return { multiple, requiredProfitCr: required, growth: growthNeeded(required, core) };
    }),
    position: position(price, input.quantity, input.lowerPrice, input.higherPrice),
  };
}
