import { EMPTY_FORM, formToInput, type FormState } from "../form";
import type { ValuationInput } from "../valuation";
import { shareCountToUnit } from "./inputs";
import type { CompanyRecord } from "./schema";
import { computeTtm } from "./ttm";

/** Form fields that can be filled from a company record. */
export type SourcedField = "price" | "shares" | "profit" | "adjustment" | "revenue";

export const SOURCED_FIELDS: SourcedField[] = ["price", "shares", "profit", "adjustment", "revenue"];

/** Which calculator input each sourced field feeds. */
const INPUT_KEY: Record<SourcedField, keyof ValuationInput> = {
  price: "price",
  shares: "shares",
  profit: "profitCr",
  adjustment: "adjustmentCr",
  revenue: "revenueCr",
};

/** A record's figures as form text. TTM is computed here, never read from storage. */
export function recordToForm(r: CompanyRecord): FormState {
  const ttm = computeTtm(r.fundamentals);
  const shares = shareCountToUnit(r.sharesOutstanding.value);
  return {
    ...EMPTY_FORM,
    name: r.name,
    price: String(r.price.value),
    sharesValue: String(shares.value),
    sharesUnit: shares.unit,
    profit: String(ttm.netProfitCr),
    adjustment: r.adjustment ? String(r.adjustment.amountCr) : "",
    revenue: String(ttm.revenueCr),
  };
}

const sameNumber = (a: number | null, b: number | null) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));

/**
 * Fields whose current value differs from the sourced value.
 * Derived by comparing parsed numbers, so:
 *  - typing the original value back clears the "edited" mark
 *  - "1766" crore and "17660000000" shares count as the same
 *  - an invalid entry counts as edited (it isn't the sourced value)
 */
export function editedFields(form: FormState, sourced: FormState): Set<SourcedField> {
  const now = formToInput(form).input;
  const src = formToInput(sourced).input;
  return new Set(SOURCED_FIELDS.filter((f) => !sameNumber(now[INPUT_KEY[f]], src[INPUT_KEY[f]])));
}

/** Restore sourced figures (and name); keep the user's own buying-plan fields. */
export function resetToSourced(form: FormState, sourced: FormState): FormState {
  return {
    ...sourced,
    quantity: form.quantity,
    lowerPrice: form.lowerPrice,
    higherPrice: form.higherPrice,
  };
}
