import { Calculator } from "@/components/Calculator";
import { ComparisonTable } from "@/components/ComparisonTable";

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase dark:text-teal-400">Pay Per Rupee</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
          Don&rsquo;t ask the share price. Ask what you pay for ₹1 of profit.
        </h1>
        <p className="max-w-2xl text-base text-zinc-600 sm:text-lg dark:text-zinc-400">
          A ₹14 share can be expensive and a ₹1,31,825 share can be cheap. Enter a few numbers and see why, with every
          formula shown step by step.
        </p>
      </header>

      <main className="flex flex-col gap-12">
        <Calculator />
        <ComparisonTable />
      </main>

      <footer className="border-t border-zinc-200 pt-6 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <p>
          <strong className="text-zinc-900 dark:text-zinc-100">For learning only, not investment advice.</strong> Numbers
          are only as good as the inputs. Always check the company&rsquo;s latest filings.
        </p>
      </footer>
    </div>
  );
}
