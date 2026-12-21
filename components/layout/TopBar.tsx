"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CuratedDatasetProvider } from "@/lib/data/curated";
import { stockPath } from "@/lib/data/slug";
import { CompanySearch } from "../CompanySearch";
import { isActive, NAV_ITEMS } from "./nav";
import { Wordmark } from "./Wordmark";

const provider = new CuratedDatasetProvider();

export function TopBar() {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Wordmark />
        <div className="max-w-md flex-1">
          <CompanySearch compact provider={provider} onSelect={(ticker) => router.push(stockPath(ticker))} />
        </div>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "bg-accent-soft text-accent-strong" : "text-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
