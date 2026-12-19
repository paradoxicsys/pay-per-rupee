import { describe, expect, it } from "vitest";
import {
  formatCrore,
  formatLakhCrore,
  formatMultiple,
  formatNumber,
  formatPayPerRupee,
  formatPercent,
  formatRupees,
  formatShareCount,
  formatSignedRupees,
} from "@/lib/format";
import { parseNumberInput } from "@/lib/parse";

describe("Indian formatting", () => {
  it("rupees use lakh/crore digit groups", () => {
    expect(formatRupees(131_825)).toBe("₹1,31,825");
    expect(formatRupees(410.25)).toBe("₹410.25");
    expect(formatRupees(14.68)).toBe("₹14.68");
    expect(formatRupees(-500)).toBe("−₹500");
    expect(formatRupees(0.004)).toBe("₹0.004");
  });

  it("signed rupees", () => {
    expect(formatSignedRupees(897.5)).toBe("+₹897.5");
    expect(formatSignedRupees(-1102.5)).toBe("−₹1,102.5");
  });

  it("crore and lakh crore", () => {
    expect(formatCrore(395_891.25)).toBe("₹3,95,891 crore");
    expect(formatCrore(25_924.88)).toBe("₹25,925 crore");
    expect(formatCrore(0.5)).toBe("₹0.5 crore");
    expect(formatCrore(-50)).toBe("−₹50 crore");
    expect(formatLakhCrore(395_891.25)).toBe("₹3.96 lakh crore");
  });

  it("multiples, P/E and percent read like the brief", () => {
    expect(formatMultiple(82.04)).toBe("82x");
    expect(formatMultiple(803.02)).toBe("803x");
    expect(formatMultiple(24.558)).toBe("24.6x");
    expect(formatMultiple(3.2816)).toBe("3.3x");
    expect(formatPayPerRupee(24.558)).toBe("₹24.56");
    expect(formatPayPerRupee(803.02)).toBe("₹803");
    expect(formatPercent(0.03377)).toBe("3.4%");
    expect(formatPercent(0.00632)).toBe("0.6%");
    expect(formatPercent(0.0004)).toBe("0.04%");
    expect(formatPercent(-0.05)).toBe("−5%");
  });

  it("small EPS keeps meaningful digits", () => {
    expect(formatRupees(0.17894)).toBe("₹0.18");
    expect(formatNumber(0.0042)).toBe("0.0042");
    expect(formatNumber(5367.9)).toBe("5,368");
  });

  it("share counts in words", () => {
    expect(formatShareCount(17_660_000_000)).toBe("1,766 crore");
    expect(formatShareCount(4_240_000)).toBe("42.4 lakh");
    expect(formatShareCount(5000)).toBe("5,000");
  });

  it("never prints negative zero", () => {
    expect(formatNumber(-0)).toBe("0");
  });
});

describe("parseNumberInput", () => {
  it("empty is not zero", () => {
    expect(parseNumberInput("")).toEqual({ kind: "empty" });
    expect(parseNumberInput("   ")).toEqual({ kind: "empty" });
    expect(parseNumberInput("0")).toEqual({ kind: "value", value: 0 });
  });

  it("accepts Indian commas and ₹", () => {
    expect(parseNumberInput("1,31,825")).toEqual({ kind: "value", value: 131_825 });
    expect(parseNumberInput("₹ 14.68")).toEqual({ kind: "value", value: 14.68 });
    expect(parseNumberInput("-50")).toEqual({ kind: "value", value: -50 });
    expect(parseNumberInput(".5")).toEqual({ kind: "value", value: 0.5 });
  });

  it("rejects junk", () => {
    for (const s of ["abc", "1e5", "12abc", "Infinity", "NaN", "1.2.3", "--5"]) {
      expect(parseNumberInput(s)).toEqual({ kind: "invalid" });
    }
  });
});
