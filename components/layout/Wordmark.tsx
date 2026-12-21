import Link from "next/link";

/** Pay Per Rupee's own mark: a ₹ inside a rounded square. */
export function Wordmark() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight" aria-label="Pay Per Rupee, home">
      <span
        aria-hidden="true"
        className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-base font-bold text-white dark:text-zinc-950"
      >
        ₹
      </span>
      <span className="hidden text-lg sm:inline">Pay Per Rupee</span>
    </Link>
  );
}
