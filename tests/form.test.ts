import { describe, expect, it } from "vitest";
import { EMPTY_FORM, formToInput, presetToForm } from "@/lib/form";
import { PRESETS, presetToInput } from "@/lib/presets";

describe("formToInput", () => {
  it("empty form → all null, no errors", () => {
    const { input, errors } = formToInput(EMPTY_FORM);
    expect(errors).toEqual({});
    expect(Object.values(input).every((v) => v === null)).toBe(true);
  });

  it("each preset round-trips through the form unchanged", () => {
    for (const p of PRESETS) {
      expect(formToInput(presetToForm(p)).input).toEqual(presetToInput(p));
    }
  });

  it("applies the share unit", () => {
    const { input } = formToInput({ ...EMPTY_FORM, sharesValue: "42.4", sharesUnit: "lakh" });
    expect(input.shares).toBe(4_240_000);
  });

  it("zero profit is kept as 0, not treated as empty", () => {
    expect(formToInput({ ...EMPTY_FORM, profit: "0" }).input.profitCr).toBe(0);
  });

  it("negative profit is allowed", () => {
    const r = formToInput({ ...EMPTY_FORM, profit: "-120" });
    expect(r.input.profitCr).toBe(-120);
    expect(r.errors.profit).toBeUndefined();
  });

  it("rejects bad values with a message and nulls them", () => {
    const { input, errors } = formToInput({
      ...EMPTY_FORM,
      price: "0",
      sharesValue: "abc",
      revenue: "-5",
      quantity: "2.5",
    });
    expect(input.price).toBeNull();
    expect(input.shares).toBeNull();
    expect(input.revenueCr).toBeNull();
    expect(input.quantity).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(["price", "quantity", "revenue", "sharesValue"]);
  });
});
