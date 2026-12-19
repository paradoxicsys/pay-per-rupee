/**
 * Turns raw text from an input box into a number — keeping "empty" separate
 * from "zero", because they mean different things:
 *   ""   → the user hasn't entered it yet (hide the result)
 *   "0"  → the user says it is zero (e.g. break-even profit)
 */
export type ParsedInput =
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "value"; value: number };

export function parseNumberInput(raw: string): ParsedInput {
  // Allow Indian-style commas ("1,31,825"), spaces and a leading ₹.
  const cleaned = raw.replace(/[,\s₹]/g, "");
  if (cleaned === "") return { kind: "empty" };
  // Only plain decimals: no "1e5", no "0x10", no trailing junk.
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return { kind: "invalid" };
  const value = Number(cleaned);
  return Number.isFinite(value) ? { kind: "value", value } : { kind: "invalid" };
}

/** Convenience: value or null (empty and invalid both become null). */
export function valueOrNull(p: ParsedInput): number | null {
  return p.kind === "value" ? p.value : null;
}
