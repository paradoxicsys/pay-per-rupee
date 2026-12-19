/**
 * Unit conventions used across the whole app:
 *   - share price ............ ₹ (rupees per share)
 *   - shares outstanding ..... plain count (e.g. 42,40,000)
 *   - profit / revenue / mcap  ₹ crore
 *
 * Converting at the edges (input + display) keeps every formula in one unit.
 */

export const LAKH = 1e5;
export const CRORE = 1e7;
/** 1 lakh crore = 10^12 rupees = 10^5 crore. */
export const CRORE_PER_LAKH_CRORE = 1e5;

export type ShareUnit = "shares" | "lakh" | "crore";

export const SHARE_UNITS: { value: ShareUnit; label: string }[] = [
  { value: "shares", label: "shares" },
  { value: "lakh", label: "lakh shares" },
  { value: "crore", label: "crore shares" },
];

const MULTIPLIER: Record<ShareUnit, number> = {
  shares: 1,
  lakh: LAKH,
  crore: CRORE,
};

/** "42.4" + "lakh" → 4,240,000 shares. */
export function toShareCount(value: number, unit: ShareUnit): number {
  return value * MULTIPLIER[unit];
}

export function rupeesToCrore(rupees: number): number {
  return rupees / CRORE;
}

export function croreToRupees(crore: number): number {
  return crore * CRORE;
}
