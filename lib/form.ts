import { parseNumberInput } from "./parse";
import type { Preset } from "./presets";
import { toShareCount, type ShareUnit } from "./units";
import type { ValuationInput } from "./valuation";

/** Form fields are kept as raw strings so "" (not entered) never becomes 0. */
export interface FormState {
  name: string;
  price: string;
  sharesValue: string;
  sharesUnit: ShareUnit;
  profit: string;
  adjustment: string;
  revenue: string;
  quantity: string;
  lowerPrice: string;
  higherPrice: string;
}

export type NumericField = Exclude<keyof FormState, "name" | "sharesUnit">;
export type FormErrors = Partial<Record<NumericField, string>>;

export const EMPTY_FORM: FormState = {
  name: "",
  price: "",
  sharesValue: "",
  sharesUnit: "crore",
  profit: "",
  adjustment: "",
  revenue: "",
  quantity: "",
  lowerPrice: "",
  higherPrice: "",
};

type Rule = "positive" | "nonNegative" | "any" | "positiveWhole";

const RULES: Record<NumericField, Rule> = {
  price: "positive",
  sharesValue: "positive",
  profit: "any",
  adjustment: "any",
  revenue: "nonNegative",
  quantity: "positiveWhole",
  lowerPrice: "positive",
  higherPrice: "positive",
};

const RULE_MESSAGE: Record<Rule, string> = {
  positive: "Enter a number greater than 0.",
  nonNegative: "Enter 0 or a positive number.",
  any: "Enter a number (use a minus sign for a loss).",
  positiveWhole: "Enter a whole number of shares, like 10.",
};

function passes(rule: Rule, n: number): boolean {
  switch (rule) {
    case "positive":
      return n > 0;
    case "nonNegative":
      return n >= 0;
    case "positiveWhole":
      return n > 0 && Number.isInteger(n);
    case "any":
      return true;
  }
}

/**
 * Validate every field. Invalid or empty fields become null, so the maths
 * treats them as "not entered" and the UI shows the error message instead.
 */
export function formToInput(form: FormState): { input: ValuationInput; errors: FormErrors } {
  const errors: FormErrors = {};
  const values = {} as Record<NumericField, number | null>;

  for (const field of Object.keys(RULES) as NumericField[]) {
    const parsed = parseNumberInput(form[field]);
    if (parsed.kind === "empty") {
      values[field] = null;
    } else if (parsed.kind === "invalid" || !passes(RULES[field], parsed.value)) {
      errors[field] =
        parsed.kind === "invalid" ? "That doesn't look like a number." : RULE_MESSAGE[RULES[field]];
      values[field] = null;
    } else {
      values[field] = parsed.value;
    }
  }

  return {
    errors,
    input: {
      price: values.price,
      shares: values.sharesValue === null ? null : toShareCount(values.sharesValue, form.sharesUnit),
      profitCr: values.profit,
      adjustmentCr: values.adjustment,
      revenueCr: values.revenue,
      quantity: values.quantity,
      lowerPrice: values.lowerPrice,
      higherPrice: values.higherPrice,
    },
  };
}

export function presetToForm(p: Preset): FormState {
  return {
    ...EMPTY_FORM,
    name: p.name,
    price: String(p.price),
    sharesValue: String(p.sharesValue),
    sharesUnit: p.sharesUnit,
    profit: String(p.profitCr),
    adjustment: p.adjustmentCr === undefined ? "" : String(p.adjustmentCr),
    revenue: String(p.revenueCr),
  };
}
