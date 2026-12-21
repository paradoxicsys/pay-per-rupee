"use client";

import { useSyncExternalStore } from "react";
import { localToday, type ISODate } from "@/lib/data/fiscal";

/**
 * Today's date only exists in the browser. Pages are pre-rendered at build
 * time, so during that render (and the first client render) this is null;
 * the real date arrives right after. Using new Date() directly would make the
 * server HTML and the browser disagree (a "hydration mismatch").
 */
export function useToday(): ISODate | null {
  return useSyncExternalStore(
    () => () => {},
    () => localToday(),
    () => null,
  );
}
