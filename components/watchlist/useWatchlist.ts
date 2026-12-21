"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createLocalWatchlistStore, type WatchlistStore } from "@/lib/watchlist-store";
import { isWatched, removeTicker, toggleTicker } from "@/lib/watchlist";

let store: WatchlistStore | null = null;
/** One store per page, created only in the browser. */
function getStore(): WatchlistStore {
  if (!store) store = createLocalWatchlistStore(window.localStorage, window);
  return store;
}

const SERVER_EMPTY: string[] = [];
const noopSubscribe = () => () => {};

/**
 * The watchlist as React state. During the build-time render there is no
 * browser storage, so it starts empty; the saved list appears right after
 * the page loads (no hydration mismatch).
 */
export function useWatchlist() {
  const isBrowser = typeof window !== "undefined";
  const tickers = useSyncExternalStore(
    isBrowser ? (cb) => getStore().subscribe(cb) : noopSubscribe,
    () => getStore().read(),
    () => SERVER_EMPTY,
  );
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const toggle = useCallback((ticker: string) => {
    const s = getStore();
    s.write(toggleTicker(s.read(), ticker));
  }, []);
  const remove = useCallback((ticker: string) => {
    const s = getStore();
    s.write(removeTicker(s.read(), ticker));
  }, []);

  return {
    tickers,
    hydrated,
    persistent: hydrated ? getStore().persistent : true,
    has: (ticker: string) => isWatched(tickers, ticker),
    toggle,
    remove,
  };
}
