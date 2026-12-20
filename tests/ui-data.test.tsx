import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Calculator } from "@/components/Calculator";
import { CompanySearch } from "@/components/CompanySearch";
import { InputForm } from "@/components/InputForm";
import { ProvenancePanel } from "@/components/ProvenancePanel";
import { CuratedDatasetProvider } from "@/lib/data/curated";
import { assessFreshness } from "@/lib/data/freshness";
import { editedFields, recordToForm, type SourcedField } from "@/lib/data/overrides";
import { dataLine } from "@/lib/data/provenance";
import { parseCompanyRecord, type CompanyRecord } from "@/lib/data/schema";
import { formToInput } from "@/lib/form";
import { quarterlyRecord } from "./helpers/fixtures";

const provider = new CuratedDatasetProvider();
const get = async (t: string) => (await provider.getCompany(t))!;
const noop = () => {};

function panel(r: CompanyRecord, today: string | null, edited: SourcedField[] = []) {
  return renderToStaticMarkup(
    <ProvenancePanel record={r} freshness={today ? assessFreshness(r, today) : null} edited={new Set(edited)} onReset={noop} />,
  );
}

describe("ProvenancePanel", () => {
  it("shows each figure with its date and source", async () => {
    const html = panel(await get("PRISMOYO"), "2026-12-20");
    expect(html).toContain("₹14.68");
    expect(html).toContain("close of 18 Dec 2026");
    expect(html).toContain("1,766 crore");
    expect(html).toContain("date not recorded");
    expect(html).toContain("₹994 crore");
    expect(html).toContain("TTM, period not stated");
    expect(html).toContain("₹678 crore");
    expect(html).toContain("One-off tax credit");
    expect(html).toContain("(unverified)");
    expect(html).toContain("Last checked against filings: never");
    expect(html).toContain("Ticker and exchange listing to be verified.");
  });

  it("badges: unverified + unknown period today; 'Data may be stale' once the price is old", async () => {
    const r = await get("MRF");
    const today = panel(r, "2026-12-20");
    expect(today).toContain("Unverified: not yet checked against exchange filings");
    expect(today).toContain("TTM period not stated");
    expect(today).not.toContain("Data may be stale");

    const later = panel(r, "2026-12-28");
    expect(later).toContain("Data may be stale");
    expect(later).toContain("Price may be stale");
  });

  it("says it's checking while today's date isn't known yet (server render)", async () => {
    expect(panel(await get("MRF"), null)).toContain("Checking how recent the data is");
  });

  it("marks edited figures and offers a reset only when something is edited", async () => {
    const r = await get("ETERNAL");
    expect(panel(r, "2026-12-20")).not.toContain("Reset to sourced values");
    const html = panel(r, "2026-12-20", ["price"]);
    expect(html).toContain("Edited by you");
    expect(html).toContain("using your number, not this sourced one");
    expect(html).toContain("Reset to sourced values");
  });

  it("an adjustment added by the user is labelled as theirs", async () => {
    expect(panel(await get("MRF"), "2026-12-20", ["adjustment"])).toContain("Added by you; the dataset has none.");
  });

  it("quarterly records show the 4-quarter breakdown", () => {
    const r = parseCompanyRecord(quarterlyRecord(), "t", "2030-01-01");
    const html = panel(r, "2026-12-20");
    expect(html).toContain("TTM = sum of 4 quarters");
    expect(html).toContain("Q1 FY27");
    expect(html).toContain("TTM to Q2 FY27");
  });
});

describe("InputForm edited tags", () => {
  it("only edited fields get the tag", async () => {
    const src = recordToForm(await get("MRF"));
    const form = { ...src, price: "140000" };
    const html = renderToStaticMarkup(
      <InputForm
        form={form}
        errors={formToInput(form).errors}
        activePreset="mrf"
        edited={editedFields(form, src)}
        onChange={noop}
        onPreset={noop}
        onClear={noop}
      />,
    );
    expect(html.match(/Edited by you/g)).toHaveLength(1);
  });
});

describe("dataLine (added to the copied summary)", () => {
  it("names the source date and caveats", async () => {
    const r = await get("PRISMOYO");
    const line = dataLine(r, new Set(["price"]), assessFreshness(r, "2026-12-28"));
    expect(line).toBe(
      "Data: OYO (Oravel Stays) (NSE: PRISMOYO) · price at close of 18 Dec 2026 · TTM period not stated · price may be stale · not yet verified against exchange filings · edited by you: share price.",
    );
  });
});

describe("CompanySearch", () => {
  it("renders an accessible combobox", () => {
    const html = renderToStaticMarkup(<CompanySearch provider={provider} onSelect={noop} />);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('role="listbox"');
    expect(html).toMatch(/<label[^>]*>Find a company<\/label>/);
  });
});

describe("Calculator first render", () => {
  it("starts with OYO from the dataset, provenance shown, freshness pending", () => {
    const html = renderToStaticMarkup(<Calculator />);
    expect(html).toContain("Where these numbers come from");
    expect(html).toContain("₹82.04");
    expect(html).toContain("Checking how recent the data is");
    expect(html).not.toMatch(/NaN|Infinity/);
  });
});
