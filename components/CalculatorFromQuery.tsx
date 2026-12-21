"use client";

import { useSearchParams } from "next/navigation";
import { RECORDS } from "@/lib/data/catalog";
import { Calculator } from "./Calculator";

/**
 * Reads ?c=TICKER so a stock page can open the calculator pre-filled.
 * Unknown tickers fall back to the default. The key makes React start a
 * fresh calculator when the ticker in the URL changes.
 */
export function CalculatorFromQuery() {
  const ticker = useSearchParams().get("c")?.trim().toUpperCase() ?? "";
  const record = RECORDS.find((r) => r.ticker === ticker);
  return <Calculator key={record?.ticker ?? "default"} initialRecord={record} />;
}
