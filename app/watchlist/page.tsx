import type { Metadata } from "next";
import { WatchlistView } from "@/components/watchlist/WatchlistView";

export const metadata: Metadata = {
  title: "Watchlist",
  description: "Companies you're keeping an eye on, saved in your browser.",
};

export default function WatchlistPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Watchlist</h1>
        <p className="text-muted">Companies you&rsquo;re keeping an eye on.</p>
      </header>
      <WatchlistView />
    </div>
  );
}
