import { parseWatchlist, serialiseWatchlist, WATCHLIST_STORAGE_KEY } from "./watchlist";

/**
 * Where the watchlist is kept. Today: the browser's localStorage.
 * Later a server-backed store (after login) can implement the same shape.
 */
export interface WatchlistStore {
  read(): string[];
  write(tickers: string[]): void;
  /** Call `onChange` when the list changes (this tab or another). Returns unsubscribe. */
  subscribe(onChange: () => void): () => void;
  /** False if the browser blocks storage (e.g. some private modes): changes then last only for this visit. */
  readonly persistent: boolean;
}

const SAME_TAB_EVENT = "pay-per-rupee:watchlist-change";
const EMPTY: string[] = [];

/** Storage may be missing or throw (Safari private mode, disabled cookies). */
function probe(storage: Storage | undefined): Storage | null {
  if (!storage) return null;
  try {
    const k = `${WATCHLIST_STORAGE_KEY}:probe`;
    storage.setItem(k, "1");
    storage.removeItem(k);
    return storage;
  } catch {
    return null;
  }
}

export function createLocalWatchlistStore(storage: Storage | undefined, target: EventTarget): WatchlistStore {
  const usable = probe(storage);
  let memory: string = serialiseWatchlist([]); // fallback when storage is blocked
  // read() must return the SAME array while nothing changed, or React's
  // useSyncExternalStore re-renders forever. Cache by the raw string.
  let cachedRaw: string | null | undefined;
  let cachedList: string[] = EMPTY;

  const raw = () => (usable ? usable.getItem(WATCHLIST_STORAGE_KEY) : memory);

  return {
    persistent: usable !== null,
    read() {
      const r = raw();
      if (r !== cachedRaw) {
        cachedRaw = r;
        cachedList = parseWatchlist(r);
      }
      return cachedList;
    },
    write(tickers) {
      const value = serialiseWatchlist(tickers);
      if (usable) {
        try {
          usable.setItem(WATCHLIST_STORAGE_KEY, value);
        } catch {
          memory = value; // e.g. storage full
        }
      } else {
        memory = value;
      }
      target.dispatchEvent(new Event(SAME_TAB_EVENT));
    },
    subscribe(onChange) {
      // "storage" fires in OTHER tabs; our own event covers this tab.
      // key is null when storage was cleared; ignore changes to other keys.
      const onStorage = (e: Event) => {
        const key = (e as Partial<StorageEvent>).key;
        if (key === undefined || key === null || key === WATCHLIST_STORAGE_KEY) onChange();
      };
      target.addEventListener("storage", onStorage);
      target.addEventListener(SAME_TAB_EVENT, onChange);
      return () => {
        target.removeEventListener("storage", onStorage);
        target.removeEventListener(SAME_TAB_EVENT, onChange);
      };
    },
  };
}
