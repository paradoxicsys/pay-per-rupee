"use client";

import { useState } from "react";
import { formatCrore, formatMultiple, formatPercent, formatRupees } from "@/lib/format";
import { scenarioPrice, type Analysis } from "@/lib/valuation";

interface SliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  hint: string;
}

function Slider({ id, label, value, min, max, step, onChange, hint }: SliderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <output htmlFor={id} className="text-lg font-semibold tabular-nums">
          {formatMultiple(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${formatMultiple(value)}`}
        aria-describedby={`${id}-hint`}
        className="w-full"
      />
      <p id={`${id}-hint`} className="text-xs text-zinc-500 dark:text-zinc-400">
        {hint}
      </p>
    </div>
  );
}

export function ScenarioSimulator({ a }: { a: Analysis }) {
  const [growth, setGrowth] = useState(2);
  const [futurePe, setFuturePe] = useState(25);

  const price = a.input.price;

  let body: React.ReactNode;
  // Written as one condition so TypeScript narrows pe and coreProfitCr to "ok" below.
  if (price === null || !a.pe.ok || !a.coreProfitCr.ok) {
    const why =
      !a.pe.ok && a.pe.reason === "loss-making"
        ? "The simulator is off because this company is loss-making. With zero or negative profit there is no P/E to start from, so “profit growth × P/E” would give nonsense numbers."
        : "Enter share price, total shares and a positive profit to use the simulator.";
    body = (
      <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        {why}
      </p>
    );
  } else {
    const currentPe = a.pe.value;
    const future = scenarioPrice(price, growth, futurePe, a.pe);
    const futureProfit = a.coreProfitCr.value * growth;
    const change = future.ok ? (future.value - price) / price : 0;
    const tone = change >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400";

    body = (
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Slider
            id="growth"
            label="Profit grows by"
            value={growth}
            min={0.5}
            max={50}
            step={0.1}
            onChange={setGrowth}
            hint={`Yearly profit becomes ${formatCrore(futureProfit)}.`}
          />
          <Slider
            id="future-pe"
            label="Future P/E"
            value={futurePe}
            min={5}
            max={150}
            step={1}
            onChange={setFuturePe}
            hint={`Today's P/E is ${formatMultiple(currentPe)}. Market P/Es often drift towards 20–30x as companies mature.`}
          />
        </div>
        {future.ok && (
          <div className="flex flex-col gap-2 rounded-xl bg-zinc-100 p-4 dark:bg-zinc-800/70">
            <dl className="flex flex-col gap-1">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Implied future share price</dt>
              <dd className="m-0">
                <span className="block text-3xl font-semibold tabular-nums">{formatRupees(future.value)}</span>
                <span className={`block text-sm font-medium tabular-nums ${tone}`}>
                  {change >= 0 ? "+" : ""}
                  {formatPercent(change)} vs today&rsquo;s {formatRupees(price)}
                </span>
              </dd>
            </dl>
            <p className="font-mono text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
              Future price = price × profit growth × (future P/E ÷ current P/E)
              <br />
              <span className="text-zinc-500 dark:text-zinc-400">
                = {formatRupees(price)} × {growth.toFixed(1)} × ({futurePe} ÷ {formatMultiple(currentPe).replace("x", "")})
              </span>
            </p>
            <p className="text-sm">
              {change >= 0
                ? "If both of these happen, the share price would rise this much."
                : "Even with this growth, a lower P/E would pull the price down. Profit growth can be cancelled out by the market paying less per ₹1."}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-labelledby="scenario-heading"
      className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div>
        <h2 id="scenario-heading" className="text-lg font-semibold">
          Scenario simulator
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          A share price can rise for two reasons: profit grows, or the market pays more per ₹1 of profit. Move both.
        </p>
      </div>
      {body}
    </section>
  );
}
