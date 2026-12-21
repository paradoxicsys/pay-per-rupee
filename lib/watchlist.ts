/**
 * Watchlist logic: pure functions, no browser APIs, so it's easy to test
 * and the same rules can later run against a server-backed store.
 */

export const WATCHLIST_STORAGE_KEY = "pay-per-rupee:watchlist";
export const WATCHLIST_VERSION = 1;
/** A sanity limit so a corrupted or hand-edited value can't grow without bound. */
export const WATCHLIST_MAX = 200;

const TICKER_RE = /^[A-Z0-9&-]{1,20}$/;

const normalise = (t: string) => t.trim().toUpperCase();

/** Keep valid, unique tickers in their original order. */
function clean(tickers: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tickers) {
    if (typeof t !== "string") continue;
    const n = normalise(t);
    if (!TICKER_RE.test(n) || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
    if (out.length >= WATCHLIST_MAX) break;
  }
  return out;
}

/**
 * Read a stored value. Anything unexpected (null, bad JSON, wrong shape,
 * a newer version) gives an empty list instead of crashing the page.
 */
export function parseWatchlist(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return [];
    const { version, tickers } = data as { version?: unknown; tickers?: unknown };
    if (version !== WATCHLIST_VERSION || !Array.isArray(tickers)) return [];
    return clean(tickers);
  } catch {
    return [];
  }
}

export function serialiseWatchlist(tickers: string[]): string {
  return JSON.stringify({ version: WATCHLIST_VERSION, tickers: clean(tickers) });
}

export function isWatched(list: string[], ticker: string): boolean {
  return list.includes(normalise(ticker));
}

/** Newest first, like most watchlists. */
export function addTicker(list: string[], ticker: string): string[] {
  return clean([normalise(ticker), ...list]);
}

export function removeTicker(list: string[], ticker: string): string[] {
  const n = normalise(ticker);
  return list.filter((t) => t !== n);
}

export function toggleTicker(list: string[], ticker: string): string[] {
  return isWatched(list, ticker) ? removeTicker(list, ticker) : addTicker(list, ticker);
}
