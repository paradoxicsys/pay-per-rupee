"use client";

import { useState } from "react";
import { BAND_LABEL, type PeBand, type Summary } from "@/lib/verdict";

const BAND_STYLE: Record<PeBand, string> = {
  "cheap-ish": "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200",
  fair: "bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-200",
  expensive: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200",
  "expectations-heavy": "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200",
};

interface VerdictProps {
  summary: Summary;
  /** Where the numbers came from; shown under the summary and included when copying. */
  dataLine?: string;
}

export function Verdict({ summary, dataLine }: VerdictProps) {
  const [copyStatus, setCopyStatus] = useState("");
  const canCopy = summary.status === "ok" || summary.status === "loss-making";

  async function copy() {
    try {
      await navigator.clipboard.writeText(dataLine ? `${summary.text}\n\n${dataLine}` : summary.text);
      setCopyStatus("Copied!");
    } catch {
      setCopyStatus("Couldn't copy. Select the text and copy it manually.");
    }
    setTimeout(() => setCopyStatus(""), 2500);
  }

  return (
    <section
      aria-labelledby="verdict-heading"
      className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="verdict-heading" className="text-base font-semibold">
          In plain English
        </h2>
        {summary.status === "ok" && (
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${BAND_STYLE[summary.band]}`}>
            {BAND_LABEL[summary.band]}
          </span>
        )}
        {summary.status === "loss-making" && (
          <span className="rounded-full bg-zinc-200 px-3 py-1 text-sm font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            Loss-making
          </span>
        )}
      </div>
      <p className="text-base leading-relaxed sm:text-lg">{summary.text}</p>
      {dataLine && <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{dataLine}</p>}
      {canCopy && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={copy}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:border-teal-600 dark:border-zinc-700 dark:hover:border-teal-400"
          >
            Copy summary
          </button>
          {/* role="status" makes screen readers announce the copy result. */}
          <span role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {copyStatus}
          </span>
        </div>
      )}
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        P/E bands used: under 20 cheap-ish · 20–35 fair · 35–80 expensive · over 80 expectations-heavy.
      </p>
    </section>
  );
}
