import type { PeBand } from "@/lib/verdict";

/** Colour for each P/E band label, shared by cards, headers and the verdict. */
export const BAND_STYLE: Record<PeBand, string> = {
  "cheap-ish": "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200",
  fair: "bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-200",
  expensive: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200",
  "expectations-heavy": "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200",
};
