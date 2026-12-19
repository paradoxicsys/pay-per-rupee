import { formatCrore, formatMultiple, formatPayPerRupee, formatRupees } from "./format";
import type { Analysis } from "./valuation";

export type PeBand = "cheap-ish" | "fair" | "expensive" | "expectations-heavy";

/**
 * P/E bands (lower bound inclusive):
 *   < 20 cheap-ish · 20–35 fair · 35–80 expensive · > 80 expectations-heavy
 */
export function peBand(pe: number): PeBand {
  if (pe < 20) return "cheap-ish";
  if (pe < 35) return "fair";
  if (pe <= 80) return "expensive";
  return "expectations-heavy";
}

export const BAND_LABEL: Record<PeBand, string> = {
  "cheap-ish": "Cheap-ish",
  fair: "Fair",
  expensive: "Expensive",
  "expectations-heavy": "Expectations-heavy",
};

const BAND_SENTENCE: Record<PeBand, string> = {
  "cheap-ish":
    "By profit, this looks cheap-ish, but always check why the market is pricing it low.",
  fair: "By profit, this looks fairly valued.",
  expensive: "This is an expensive stock: the price assumes strong future growth.",
  "expectations-heavy":
    "This is an expectations-heavy stock: most of the price is a bet on future growth.",
};

export const CAUTION =
  "Remember: P/E alone is not a buy or sell signal. Growth, debt and business quality matter too.";

export type Summary =
  | { status: "incomplete"; text: string }
  | { status: "invalid"; text: string }
  | { status: "loss-making"; text: string }
  | { status: "ok"; band: PeBand; text: string };

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function buildSummary(companyName: string, a: Analysis): Summary {
  const name = companyName.trim() || "this company";
  const { price, shares, profitCr, adjustmentCr } = a.input;

  const missing: string[] = [];
  if (price === null) missing.push("share price");
  if (shares === null) missing.push("total shares");
  if (profitCr === null) missing.push("yearly profit");
  if (missing.length > 0) {
    return { status: "incomplete", text: `Enter ${joinList(missing)} to see the summary.` };
  }

  if (!a.marketCapCr.ok || !a.coreProfitCr.ok || price === null) {
    return {
      status: "invalid",
      text: "Check your inputs: share price and total shares must be greater than zero.",
    };
  }

  const coreNote =
    a.hasAdjustment && adjustmentCr !== null
      ? ` This uses core profit of ${formatCrore(a.coreProfitCr.value)}, after removing ${formatCrore(adjustmentCr)} of one-off items.`
      : "";

  if (!a.pe.ok) {
    return {
      status: "loss-making",
      text:
        `At ${formatRupees(price)}, ${name} is valued at ${formatCrore(a.marketCapCr.value)} but its ` +
        `${a.hasAdjustment ? "core " : ""}profit is ${formatCrore(a.coreProfitCr.value)}, so P/E is not meaningful.` +
        `${coreNote} The price is a bet on future profits, not today's earnings. ${CAUTION}`,
    };
  }

  const pe = a.pe.value;
  const band = peBand(pe);
  const normal = a.benchmarks[0]; // 25x
  let growthSentence = "";
  if (normal.growth.ok && normal.requiredProfitCr.ok) {
    growthSentence =
      normal.growth.value > 1
        ? ` To justify a normal ${normal.multiple}x valuation, profit would need to grow about ${formatMultiple(normal.growth.value)}, from ${formatCrore(a.coreProfitCr.value)} to ${formatCrore(normal.requiredProfitCr.value)}.`
        : ` It already earns enough profit (${formatCrore(a.coreProfitCr.value)}) to justify a normal ${normal.multiple}x valuation (${formatCrore(normal.requiredProfitCr.value)} needed).`;
  }

  return {
    status: "ok",
    band,
    text:
      `At ${formatRupees(price)}, ${name} costs ${formatPayPerRupee(pe)} for every ₹1 of yearly profit (P/E ${formatMultiple(pe)}).` +
      `${coreNote}${growthSentence} ${BAND_SENTENCE[band]} ${CAUTION}`,
  };
}
