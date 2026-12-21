"use client";

import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

export interface Tab {
  id: string;
  label: string;
  panel: ReactNode;
}

/**
 * WAI-ARIA tabs: arrow keys move between tabs, Home/End jump to the ends,
 * and only the selected tab is in the Tab order. The selected tab is kept in
 * the URL hash (#valuation), so a link can open a specific tab.
 */
function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const readHash = () => window.location.hash.slice(1);

export function StockTabs({ tabs }: { tabs: Tab[] }) {
  const base = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  // The URL hash lives outside React, so read it as an external store
  // ("" during the build-time render, the real hash in the browser).
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => "");
  // A tab the user clicked wins over the hash the page was opened with.
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen ?? (tabs.some((t) => t.id === hash) ? hash : tabs[0].id);

  function select(id: string, focus = false) {
    setChosen(id);
    history.replaceState(null, "", `#${id}`);
    if (focus) refs.current[id]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : e.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    select(tabs[next].id, true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Stock details"
        className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
      >
        {tabs.map((t, i) => {
          const active = t.id === selected;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`-mb-px shrink-0 border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "border-accent text-accent-strong"
                  : "border-transparent text-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={t.id !== selected}
          tabIndex={0}
          className="focus-visible:outline-offset-4"
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
