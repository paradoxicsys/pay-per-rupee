import { CRORE, CRORE_PER_LAKH_CRORE, LAKH } from "./units";

/** Indian digit grouping: 3,95,891 rather than 395,891. */
function grouped(n: number, maxDecimals: number, minDecimals = 0): string {
  const clean = Object.is(n, -0) ? 0 : n;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(clean);
}

/**
 * Sensible decimals for a number of any size:
 * 5,368 · 82.0 → 82 · 3.28 · 0.18 · 0.0040
 */
export function autoDecimals(n: number): number {
  const abs = Math.abs(n);
  if (abs === 0 || abs >= 100) return 0;
  if (abs >= 10) return 1;
  if (abs >= 1) return 2;
  return Math.min(6, Math.max(2, -Math.floor(Math.log10(abs)) + 1));
}

export function formatNumber(n: number, decimals = autoDecimals(n)): string {
  return grouped(n, decimals);
}

/** ₹ amount, up to 2 decimals: ₹1,31,825 · ₹410.25 · ₹0.18 */
export function formatRupees(n: number, maxDecimals = 2): string {
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  const decimals = abs > 0 && abs < 0.01 ? autoDecimals(abs) : maxDecimals;
  return `${sign}₹${grouped(abs, decimals)}`;
}

/** Gains/losses always show a sign: +₹1,200 · −₹500 */
export function formatSignedRupees(n: number): string {
  return n > 0 ? `+${formatRupees(n)}` : formatRupees(n);
}

/** ₹ crore amount: ₹25,925 crore · ₹0.5 crore */
export function formatCrore(cr: number): string {
  const sign = cr < 0 ? "−" : "";
  const abs = Math.abs(cr);
  return `${sign}₹${grouped(abs, abs >= 100 ? 0 : 2)} crore`;
}

/** ₹ lakh crore: ₹3.96 lakh crore */
export function formatLakhCrore(cr: number): string {
  const sign = cr < 0 ? "−" : "";
  return `${sign}₹${grouped(Math.abs(cr) / CRORE_PER_LAKH_CRORE, 2)} lakh crore`;
}

/** Multiples (P/E, growth): 803x · 82x · 24.6x · 3.3x */
export function formatMultiple(x: number): string {
  return `${grouped(x, Math.abs(x) >= 100 ? 0 : 1)}x`;
}

/** "Pay per ₹1 of profit": ₹803 · ₹82.04 · ₹24.56 */
export function formatPayPerRupee(pe: number): string {
  return `₹${grouped(pe, pe >= 100 ? 0 : 2, pe >= 100 ? 0 : 2)}`;
}

/** Fractions as percent: 0.0338 → 3.4% · 0.00632 → 0.6% · 0.0004 → 0.04% */
export function formatPercent(fraction: number): string {
  const pct = fraction * 100;
  const decimals = pct !== 0 && Math.abs(pct) < 0.1 ? 2 : 1;
  const sign = pct < 0 ? "−" : "";
  return `${sign}${grouped(Math.abs(pct), decimals)}%`;
}

/** Share counts in words: 1,766 crore · 42.4 lakh · 5,000 */
export function formatShareCount(count: number): string {
  if (count >= CRORE) return `${formatNumber(count / CRORE)} crore`;
  if (count >= LAKH) return `${formatNumber(count / LAKH)} lakh`;
  return grouped(count, 0);
}
