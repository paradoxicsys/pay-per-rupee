import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ExplorePage from "@/app/page";
import StockPage, { generateStaticParams } from "@/app/stocks/[ticker]/page";
import { StockTabs } from "@/components/stock/StockTabs";
import { explore, findBySlug } from "@/lib/data/catalog";
import { parseCompanyRecord } from "@/lib/data/schema";
import { stockPath, tickerToSlug } from "@/lib/data/slug";
import { quarterlyRecord } from "./helpers/fixtures";

const noBroken = (html: string) => expect(html).not.toMatch(/NaN|Infinity|undefined/);

describe("slugs", () => {
  it("are lower-case and URL-safe", () => {
    expect(tickerToSlug("MRF")).toBe("mrf");
    expect(tickerToSlug("M&M")).toBe("m-and-m");
    expect(stockPath("PRISMOYO")).toBe("/stocks/prismoyo");
  });

  it("find records case-insensitively", () => {
    expect(findBySlug("ETERNAL")?.ticker).toBe("ETERNAL");
    expect(findBySlug("nope")).toBeNull();
  });
});

describe("explore()", () => {
  it("sorts cheapest by profit first", () => {
    expect(explore().map((s) => s.record.ticker)).toEqual(["MRF", "PRISMOYO", "ETERNAL"]);
  });

  it("puts loss-making companies last", () => {
    const loss = parseCompanyRecord(
      quarterlyRecord({
        ticker: "LOSSCO",
        name: "Loss Co (fictional)",
        fundamentals: {
          kind: "ttmTotalsUnverified",
          revenueCr: 100,
          netProfitCr: -10,
          periodEnd: null,
          source: { label: "fixture", verified: false },
        },
      }),
      "t",
      "2030-01-01",
    );
    const ok = parseCompanyRecord(quarterlyRecord(), "t", "2030-01-01");
    expect(explore([loss, ok]).map((s) => s.record.ticker)).toEqual(["TESTCO", "LOSSCO"]);
  });
});

describe("Explore page", () => {
  it("lists every company with its pay-per-₹1 figure and links", () => {
    const html = renderToStaticMarkup(<ExplorePage />);
    expect(html).toContain("₹24.56");
    expect(html).toContain("₹82.04");
    expect(html).toContain("₹803");
    expect(html).toContain('href="/stocks/mrf"');
    expect(html.indexOf("MRF")).toBeLessThan(html.indexOf("Eternal"));
    noBroken(html);
  });
});

describe("stock pages", () => {
  it("one static page per company", () => {
    expect(generateStaticParams()).toEqual([{ ticker: "prismoyo" }, { ticker: "eternal" }, { ticker: "mrf" }]);
  });

  it.each([
    ["mrf", "MRF", "₹24.56"],
    ["prismoyo", "OYO (Oravel Stays)", "₹82.04"],
    ["eternal", "Eternal", "₹803"],
  ])("/stocks/%s renders header, tabs and the headline number", async (slug, name, pe) => {
    const html = renderToStaticMarkup(await StockPage({ params: Promise.resolve({ ticker: slug }) } as never));
    expect(html).toContain(`<h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">${name.replace("(", "(")}</h1>`);
    expect(html).toContain(pe);
    expect(html).toContain('role="tablist"');
    for (const tab of ["Overview", "Valuation", "Financials", "Data sources"]) expect(html).toContain(`>${tab}</button>`);
    expect(html).toContain("Quarterly data not yet added");
    expect(html).toContain(`/calculator?c=`);
    noBroken(html);
  });
});

describe("StockTabs", () => {
  it("renders accessible tabs with only the first panel visible", () => {
    const html = renderToStaticMarkup(
      <StockTabs
        tabs={[
          { id: "a", label: "A", panel: <p>panel A</p> },
          { id: "b", label: "B", panel: <p>panel B</p> },
        ]}
      />,
    );
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-selected="true"[^>]*>A<\/button>/);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(1); // only the selected tab is tabbable
    expect(html).toMatch(/hidden=""[^>]*><p>panel B/);
  });
});
