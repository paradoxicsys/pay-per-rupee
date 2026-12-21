/** Shared helpers for the golden-file tests (fixtures/*.json, also read by the Rust API). */
import { expect } from "vitest";
import type { Analysis } from "@/lib/valuation";
import { peBand } from "@/lib/verdict";

/**
 * Plain JSON view of an analysis (drops the echoed input) plus the P/E band,
 * which is what the Rust API returns for a valuation.
 */
export function valuationJson(a: Analysis) {
  const { input: _input, ...rest } = a;
  void _input;
  return { ...rest, band: a.pe.ok ? peBand(a.pe.value) : null };
}

/** Deep-equal, but numbers only need to match within a relative 1e-12 (same as the Rust tests). */
export function expectClose(actual: unknown, want: unknown, path: string): void {
  if (typeof want === "number" && typeof actual === "number") {
    const scale = Math.max(1, Math.abs(want));
    expect(Math.abs(actual - want) / scale, path).toBeLessThanOrEqual(1e-12);
  } else if (Array.isArray(want)) {
    expect(Array.isArray(actual), path).toBe(true);
    expect((actual as unknown[]).length, path).toBe(want.length);
    want.forEach((w, i) => expectClose((actual as unknown[])[i], w, `${path}[${i}]`));
  } else if (want && typeof want === "object") {
    expect(actual, path).toBeTypeOf("object");
    expect(actual === null, path).toBe(false);
    expect(Object.keys(actual as object).sort(), path).toEqual(Object.keys(want).sort());
    for (const k of Object.keys(want)) expectClose((actual as never)[k], (want as never)[k], `${path}.${k}`);
  } else {
    expect(actual, path).toEqual(want);
  }
}

/** JSON can't hold NaN or Infinity; make sure nothing tried to. */
export function expectAllFinite(v: unknown): void {
  if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
  else if (v && typeof v === "object") Object.values(v).forEach(expectAllFinite);
}
