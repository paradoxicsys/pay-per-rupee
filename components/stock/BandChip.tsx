import type { Summary } from "@/lib/verdict";
import { BAND_LABEL } from "@/lib/verdict";
import { BAND_STYLE } from "../bandStyle";

export function BandChip({ summary, size = "sm" }: { summary: Summary; size?: "sm" | "md" }) {
  const pad = size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs";
  if (summary.status === "ok") {
    return <span className={`rounded-full font-semibold ${pad} ${BAND_STYLE[summary.band]}`}>{BAND_LABEL[summary.band]}</span>;
  }
  if (summary.status === "loss-making") {
    return <span className={`rounded-full bg-surface-muted font-semibold text-foreground ${pad}`}>Loss-making</span>;
  }
  return null;
}
