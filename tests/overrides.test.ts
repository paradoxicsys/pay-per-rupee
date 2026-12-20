import { describe, expect, it } from "vitest";
import { CuratedDatasetProvider } from "@/lib/data/curated";
import { editedFields, recordToForm, resetToSourced } from "@/lib/data/overrides";
import { parseCompanyRecord } from "@/lib/data/schema";
import { formToInput, presetToForm } from "@/lib/form";
import { PRESETS } from "@/lib/presets";
import { quarterlyRecord } from "./helpers/fixtures";

const provider = new CuratedDatasetProvider();
const oyo = async () => recordToForm((await provider.getCompany("PRISMOYO"))!);

describe("recordToForm", () => {
  it("fills every sourced field, buying-plan fields stay empty", async () => {
    const f = await oyo();
    expect(f).toMatchObject({
      name: "OYO (Oravel Stays)",
      price: "14.68",
      sharesValue: "1766",
      sharesUnit: "crore",
      profit: "994",
      adjustment: "678",
      revenue: "9358",
      quantity: "",
    });
  });

  it("matches the old preset form exactly", () => {
    for (const p of PRESETS) expect(recordToForm(p.record)).toEqual(presetToForm(p));
  });

  it("uses TTM summed from quarters", () => {
    const f = recordToForm(parseCompanyRecord(quarterlyRecord(), "t", "2030-01-01"));
    expect(f.profit).toBe("25.7");
    expect(f.revenue).toBe("401");
    expect(f.adjustment).toBe("");
    expect(f.sharesValue).toBe("1");
    expect(f.sharesUnit).toBe("crore");
  });
});

describe("editedFields", () => {
  it("nothing is edited right after loading", async () => {
    const f = await oyo();
    expect(editedFields(f, f).size).toBe(0);
  });

  it("marks only the fields the user changed", async () => {
    const src = await oyo();
    expect([...editedFields({ ...src, price: "15" }, src)]).toEqual(["price"]);
    expect([...editedFields({ ...src, adjustment: "" }, src)]).toEqual(["adjustment"]);
  });

  it("typing the original value back clears the mark", async () => {
    const src = await oyo();
    expect(editedFields({ ...src, price: "14.680" }, src).size).toBe(0);
    expect(editedFields({ ...src, revenue: "9,358" }, src).size).toBe(0);
  });

  it("same share count in a different unit is not an edit", async () => {
    const src = await oyo();
    expect(editedFields({ ...src, sharesValue: "17660000000", sharesUnit: "shares" }, src).size).toBe(0);
    expect([...editedFields({ ...src, sharesUnit: "lakh" }, src)]).toEqual(["shares"]);
  });

  it("an invalid entry counts as edited", async () => {
    const src = await oyo();
    expect([...editedFields({ ...src, profit: "abc" }, src)]).toEqual(["profit"]);
  });

  it("the name and buying-plan fields are never 'edited figures'", async () => {
    const src = await oyo();
    expect(editedFields({ ...src, name: "Mine", quantity: "10" }, src).size).toBe(0);
  });
});

describe("resetToSourced", () => {
  it("restores sourced figures and keeps the buying plan", async () => {
    const src = await oyo();
    const edited = { ...src, price: "20", profit: "1", name: "x", quantity: "10", higherPrice: "18" };
    const reset = resetToSourced(edited, src);
    expect(editedFields(reset, src).size).toBe(0);
    expect(reset).toMatchObject({ name: src.name, quantity: "10", higherPrice: "18" });
    expect(formToInput(reset).input.price).toBe(14.68);
  });
});
