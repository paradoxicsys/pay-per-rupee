import type { ShareUnit } from "../units";
import { CRORE, LAKH } from "../units";
import type { ValuationInput } from "../valuation";
import type { CompanyRecord } from "./schema";
import { computeTtm } from "./ttm";

/** Pick a readable unit for a share count: 17,66,00,00,000 → 1766 crore. */
export function shareCountToUnit(count: number): { value: number; unit: ShareUnit } {
  if (count >= CRORE) return { value: count / CRORE, unit: "crore" };
  if (count >= LAKH) return { value: count / LAKH, unit: "lakh" };
  return { value: count, unit: "shares" };
}

/** A record's sourced figures as calculator input (TTM computed, never stored). */
export function recordToInput(r: CompanyRecord): ValuationInput {
  const ttm = computeTtm(r.fundamentals);
  return {
    price: r.price.value,
    shares: r.sharesOutstanding.value,
    profitCr: ttm.netProfitCr,
    adjustmentCr: r.adjustment?.amountCr ?? null,
    revenueCr: ttm.revenueCr,
    quantity: null,
    lowerPrice: null,
    higherPrice: null,
  };
}
