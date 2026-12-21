import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">We don&rsquo;t have that page</h1>
      <p className="max-w-xl text-muted">
        The company may not be in our dataset yet. You can still type its figures into the calculator.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-white hover:bg-accent-strong dark:text-zinc-950">
          Explore companies
        </Link>
        <Link href="/calculator" className="rounded-xl border border-line px-5 py-2.5 font-semibold hover:border-accent">
          Open calculator
        </Link>
      </div>
    </div>
  );
}
