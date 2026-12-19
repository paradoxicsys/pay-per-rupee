import type { ShareUnit } from "./units";
import { toShareCount } from "./units";
import type { ValuationInput } from "./valuation";

export const PRESET_AS_OF = "as of Fri 18 Dec 2026 close";
export const PRESET_ROUNDING_NOTE =
  "Preset figures are rounded; results may differ slightly from published values.";

export interface Preset {
  id: string;
  name: string;
  ticker?: string;
  price: number; // ₹
  sharesValue: number;
  sharesUnit: ShareUnit;
  profitCr: number; // reported, TTM
  adjustmentCr?: number;
  adjustmentNote?: string;
  revenueCr: number;
}

/** Inputs exactly as given in the brief. Results are always calculated, never hard-coded. */
export const PRESETS: Preset[] = [
  {
    id: "oyo",
    name: "OYO (Oravel Stays)",
    ticker: "PRISMOYO",
    price: 14.68,
    sharesValue: 1766,
    sharesUnit: "crore",
    profitCr: 994,
    adjustmentCr: 678,
    adjustmentNote: "one-off tax credit",
    revenueCr: 9358,
  },
  {
    id: "eternal",
    name: "Eternal",
    price: 410.25,
    sharesValue: 965,
    sharesUnit: "crore",
    profitCr: 493,
    revenueCr: 77956,
  },
  {
    id: "mrf",
    name: "MRF",
    price: 131825,
    sharesValue: 42.4,
    sharesUnit: "lakh",
    profitCr: 2276,
    revenueCr: 33170,
  },
];

export function presetToInput(p: Preset): ValuationInput {
  return {
    price: p.price,
    shares: toShareCount(p.sharesValue, p.sharesUnit),
    profitCr: p.profitCr,
    adjustmentCr: p.adjustmentCr ?? null,
    revenueCr: p.revenueCr,
    quantity: null,
    lowerPrice: null,
    higherPrice: null,
  };
}
