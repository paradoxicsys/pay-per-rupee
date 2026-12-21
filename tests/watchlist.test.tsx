import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { StarButton } from "@/components/watchlist/StarButton";
import { WatchlistView } from "@/components/watchlist/WatchlistView";
import {
  addTicker,
  isWatched,
  parseWatchlist,
  removeTicker,
  serialiseWatchlist,
  toggleTicker,
  WATCHLIST_MAX,
  WATCHLIST_STORAGE_KEY,
} from "@/lib/watchlist";
import { createLocalWatchlistStore } from "@/lib/watchlist-store";

/** A minimal in-memory stand-in for the browser's localStorage. */
class FakeStorage {
  map = new Map<string, string>();
  failWrites = false;
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}
const asStorage = (s: FakeStorage) => s as unknown as Storage;

describe("watchlist logic", () => {
  it("adds newest first, without duplicates, case-insensitive", () => {
    let list: string[] = [];
    list = addTicker(list, "mrf");
    list = addTicker(list, "ETERNAL");
    list = addTicker(list, "Mrf");
    expect(list).toEqual(["MRF", "ETERNAL"]);
  });

  it("removes and toggles", () => {
    expect(removeTicker(["MRF", "ETERNAL"], "mrf")).toEqual(["ETERNAL"]);
    expect(toggleTicker(["MRF"], "MRF")).toEqual([]);
    expect(toggleTicker([], "MRF")).toEqual(["MRF"]);
    expect(isWatched(["MRF"], " mrf ")).toBe(true);
  });

  it("round-trips through storage format", () => {
    expect(parseWatchlist(serialiseWatchlist(["MRF", "ETERNAL"]))).toEqual(["MRF", "ETERNAL"]);
  });

  it("treats bad stored data as an empty list, never a crash", () => {
    for (const raw of [null, "", "not json", "[]", "null", '{"version":2,"tickers":["MRF"]}', '{"version":1,"tickers":"MRF"}']) {
      expect(parseWatchlist(raw)).toEqual([]);
    }
  });

  it("drops invalid entries from hand-edited data", () => {
    const raw = JSON.stringify({ version: 1, tickers: ["MRF", 42, "<script>", "mrf", "", "ETERNAL"] });
    expect(parseWatchlist(raw)).toEqual(["MRF", "ETERNAL"]);
  });

  it("caps the list length", () => {
    const many = Array.from({ length: WATCHLIST_MAX + 50 }, (_, i) => `T${i}`);
    expect(parseWatchlist(serialiseWatchlist(many))).toHaveLength(WATCHLIST_MAX);
  });
});

describe("local watchlist store", () => {
  it("persists to storage and notifies subscribers in this tab", () => {
    const storage = new FakeStorage();
    const target = new EventTarget();
    const store = createLocalWatchlistStore(asStorage(storage), target);
    const onChange = vi.fn();
    const unsubscribe = store.subscribe(onChange);

    store.write(["MRF"]);
    expect(store.read()).toEqual(["MRF"]);
    expect(parseWatchlist(storage.getItem(WATCHLIST_STORAGE_KEY))).toEqual(["MRF"]);
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.write([]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(store.persistent).toBe(true);
  });

  it("returns the same array while nothing changed (needed by useSyncExternalStore)", () => {
    const store = createLocalWatchlistStore(asStorage(new FakeStorage()), new EventTarget());
    store.write(["MRF"]);
    expect(store.read()).toBe(store.read());
  });

  it("reacts to changes made in another tab", () => {
    const storage = new FakeStorage();
    const target = new EventTarget();
    const store = createLocalWatchlistStore(asStorage(storage), target);
    const onChange = vi.fn();
    store.subscribe(onChange);

    storage.setItem(WATCHLIST_STORAGE_KEY, serialiseWatchlist(["ETERNAL"])); // the other tab's write
    const event = Object.assign(new Event("storage"), { key: WATCHLIST_STORAGE_KEY });
    target.dispatchEvent(event);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(store.read()).toEqual(["ETERNAL"]);

    target.dispatchEvent(Object.assign(new Event("storage"), { key: "something-else" }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("falls back to memory when storage is blocked", () => {
    const blocked = new FakeStorage();
    blocked.failWrites = true;
    const store = createLocalWatchlistStore(asStorage(blocked), new EventTarget());
    expect(store.persistent).toBe(false);
    store.write(["MRF"]);
    expect(store.read()).toEqual(["MRF"]);
  });

  it("works with no storage at all", () => {
    const store = createLocalWatchlistStore(undefined, new EventTarget());
    expect(store.persistent).toBe(false);
    expect(store.read()).toEqual([]);
  });
});

describe("watchlist UI (build-time render)", () => {
  it("star button starts un-pressed with a clear label", () => {
    const html = renderToStaticMarkup(<StarButton ticker="MRF" name="MRF" />);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label="Add MRF to watchlist"');
  });

  it("full variant shows text instead of an aria-label", () => {
    const html = renderToStaticMarkup(<StarButton ticker="MRF" name="MRF" variant="full" />);
    expect(html).toContain("Add to watchlist");
    expect(html).not.toContain("aria-label");
  });

  it("watchlist page waits for the browser before showing saved items", () => {
    expect(renderToStaticMarkup(<WatchlistView />)).toContain("Loading your watchlist");
  });
});
