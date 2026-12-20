import { loadCuratedRecords } from "./data/curated";
import { shareCountToUnit } from "./data/inputs";
import type { CompanyRecord } from "./data/schema";
import { computeTtm } from "./data/ttm";
import type { ShareUnit } from "./units";
import { toShareCount } from "./units";
import type { ValuationInput } from "./valuation";

export const PRESET_AS_OF = "as of Fri 18 Dec 2026 close";
export const PRESET_ROUNDING_NOTE =
  "Preset figures are rounded; results may differ slightly from published values.";

export interface Preset {
  id: string;
  name: string;
  ticker: string;
  price: number; // ₹
  sharesValue: number;
  sharesUnit: ShareUnit;
  profitCr: number; // reported, TTM
  adjustmentCr?: number;
  adjustmentNote?: string;
  revenueCr: number;
  record: CompanyRecord;
}

/** Which dataset companies are featured as preset buttons (an app choice, not data). */
const FEATURED: { id: string; ticker: string }[] = [
  { id: "oyo", ticker: "PRISMOYO" },
  { id: "eternal", ticker: "ETERNAL" },
  { id: "mrf", ticker: "MRF" },
];

function recordToPreset(id: string, r: CompanyRecord): Preset {
  const ttm = computeTtm(r.fundamentals);
  const shares = shareCountToUnit(r.sharesOutstanding.value);
  return {
    id,
    name: r.name,
    ticker: r.ticker,
    price: r.price.value,
    sharesValue: shares.value,
    sharesUnit: shares.unit,
    profitCr: ttm.netProfitCr,
    adjustmentCr: r.adjustment?.amountCr,
    adjustmentNote: r.adjustment?.reason,
    revenueCr: ttm.revenueCr,
    record: r,
  };
}

const records = loadCuratedRecords(); // validated at import: a bad file fails the build

/** Presets now load from the curated dataset in data/companies/. */
export const PRESETS: Preset[] = FEATURED.map(({ id, ticker }) => {
  const r = records.find((x) => x.ticker === ticker);
  if (!r) throw new Error(`Featured preset ${ticker} is missing from data/companies/`);
  return recordToPreset(id, r);
});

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
