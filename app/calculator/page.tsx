import type { Metadata } from "next";
import { Suspense } from "react";
import { Calculator } from "@/components/Calculator";
import { CalculatorFromQuery } from "@/components/CalculatorFromQuery";
import { ComparisonTable } from "@/components/ComparisonTable";

export const metadata: Metadata = {
  title: "Calculator",
  description: "Type in any company's figures and see what you pay for ₹1 of its profit, step by step.",
};

export default function CalculatorPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Valuation calculator</h1>
        <p className="text-muted">Edit any figure, or type in a company that isn&rsquo;t in our dataset yet.</p>
      </header>
      {/* The URL's ?c= is only known in the browser; until then show the default calculator. */}
      <Suspense fallback={<Calculator />}>
        <CalculatorFromQuery />
      </Suspense>
      <ComparisonTable />
    </div>
  );
}
