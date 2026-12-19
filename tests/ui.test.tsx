import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ComparisonTable } from "@/components/ComparisonTable";
import { Results } from "@/components/Results";
import { ScenarioSimulator } from "@/components/ScenarioSimulator";
import { EMPTY_FORM, formToInput, presetToForm, type FormState } from "@/lib/form";
import { PRESETS } from "@/lib/presets";
import { analyse } from "@/lib/valuation";

/** Render the results panel + simulator for a form, as plain HTML text. */
function render(form: FormState): string {
  const a = analyse(formToInput(form).input);
  return renderToStaticMarkup(
    <>
      <Results a={a} />
      <ScenarioSimulator a={a} />
    </>,
  );
}

const noBrokenNumbers = (html: string) => expect(html).not.toMatch(/NaN|Infinity|undefined/);

describe("UI states", () => {
  it("every preset renders without broken numbers", () => {
    for (const p of PRESETS) noBrokenNumbers(render(presetToForm(p)));
  });

  it("empty form asks for price and shares", () => {
    const html = render(EMPTY_FORM);
    expect(html).toContain("Enter the share price and total shares");
    noBrokenNumbers(html);
  });

  it("empty profit shows a friendly prompt, not a zero valuation", () => {
    const html = render({ ...EMPTY_FORM, price: "100", sharesValue: "10" });
    expect(html).toContain("Market cap");
    expect(html).toContain("Enter the company’s yearly profit");
    expect(html).not.toContain("loss-making");
  });

  it("zero profit says P/E not meaningful and disables the simulator", () => {
    const html = render({ ...EMPTY_FORM, price: "100", sharesValue: "10", profit: "0" });
    expect(html).toContain("P/E not meaningful: company is loss-making");
    expect(html).toContain("The simulator is off because this company is loss-making");
    expect(html).not.toContain('type="range"');
    noBrokenNumbers(html);
  });

  it("negative profit renders a loss margin, no P/E", () => {
    const html = render({ ...EMPTY_FORM, price: "50", sharesValue: "10", profit: "-20", revenue: "400" });
    expect(html).toContain("the company loses");
    noBrokenNumbers(html);
  });

  it("empty revenue hides margin and price-to-sales", () => {
    const html = render({ ...EMPTY_FORM, price: "100", sharesValue: "10", profit: "50" });
    expect(html).not.toContain("Price-to-sales");
    expect(html).not.toContain("Profit margin");
    expect(html).toContain("Add revenue to see");
  });

  it("quantity shows cost and gain/loss", () => {
    const html = render({ ...presetToForm(PRESETS[2]), quantity: "2", lowerPrice: "120000", higherPrice: "140000" });
    expect(html).toContain("Cost to buy 2 shares");
    expect(html).toContain("₹2,63,650");
    expect(html).toContain("−₹23,650");
    expect(html).toContain("+₹16,350");
  });

  it("comparison table marks MRF as cheapest by profit", () => {
    const html = renderToStaticMarkup(<ComparisonTable />);
    expect(html).toMatch(/MRF.*?Cheapest by profit/);
    noBrokenNumbers(html);
  });
});
