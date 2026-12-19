import { formatMultiple, formatPayPerRupee, formatPercent, formatRupees } from "@/lib/format";
import { PRESET_AS_OF, PRESETS, presetToInput } from "@/lib/presets";
import { analyse, type Metric } from "@/lib/valuation";

const show = (m: Metric, f: (n: number) => string) => (m.ok ? f(m.value) : "n/a");

/** Pure data, so this renders on the server: no client JavaScript needed. */
export function ComparisonTable() {
  const rows = PRESETS.map((p) => ({ p, a: analyse(presetToInput(p)) }));
  const cheapestId = rows.reduce((best, r) =>
    r.a.pe.ok && (!best.a.pe.ok || r.a.pe.value < best.a.pe.value) ? r : best,
  ).p.id;

  const cols = [
    { key: "price", label: "Share price", get: (r: (typeof rows)[number]) => formatRupees(r.p.price) },
    { key: "eps", label: "EPS", get: (r: (typeof rows)[number]) => show(r.a.coreEps, formatRupees) },
    { key: "pe", label: "Pay per ₹1 profit", get: (r: (typeof rows)[number]) => show(r.a.pe, formatPayPerRupee) },
    { key: "margin", label: "Profit margin", get: (r: (typeof rows)[number]) => show(r.a.margin, formatPercent) },
    { key: "ps", label: "Price / sales", get: (r: (typeof rows)[number]) => show(r.a.priceToSales, formatMultiple) },
  ];

  return (
    <section aria-labelledby="compare-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="compare-heading" className="text-lg font-semibold">
          Same maths, three companies
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {PRESET_AS_OF}. Uses core profit where one-off gains were removed.
        </p>
      </div>

      {/* Small screens: one card per company, so no sideways scrolling or tiny text. */}
      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((r) => (
          <li
            key={r.p.id}
            className={`rounded-2xl border p-4 ${
              r.p.id === cheapestId
                ? "border-teal-600/50 bg-teal-50 dark:border-teal-400/40 dark:bg-teal-950/40"
                : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            }`}
          >
            <h3 className="font-semibold">
              {r.p.name}
              {r.p.id === cheapestId && <span className="ml-2 text-xs font-medium text-teal-700 dark:text-teal-300">Cheapest by profit</span>}
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
              {cols.map((c) => (
                <div key={c.key}>
                  <dt className="text-xs text-zinc-600 dark:text-zinc-400">{c.label}</dt>
                  <dd className={`m-0 tabular-nums ${c.key === "pe" ? "text-lg font-semibold" : ""}`}>{c.get(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Larger screens: a real table, inside a scroll container as a safety net. */}
      <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white md:block dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Valuation comparison of OYO, Eternal and MRF</caption>
          <thead className="border-b border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Company
              </th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className="px-4 py-3 text-right font-medium whitespace-nowrap">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.p.id}
                className={`border-b border-zinc-100 last:border-0 dark:border-zinc-800/60 ${
                  r.p.id === cheapestId ? "bg-teal-50 dark:bg-teal-950/40" : ""
                }`}
              >
                <th scope="row" className="px-4 py-3 font-semibold whitespace-nowrap">
                  {r.p.name}
                  {r.p.id === cheapestId && (
                    <span className="block text-xs font-medium text-teal-700 dark:text-teal-300">Cheapest by profit</span>
                  )}
                </th>
                {cols.map((c) => (
                  <td
                    key={c.key}
                    className={`px-4 py-3 text-right tabular-nums whitespace-nowrap ${c.key === "pe" ? "text-base font-semibold" : ""}`}
                  >
                    {c.get(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="rounded-2xl bg-zinc-900 p-4 text-base leading-relaxed text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900">
        <strong>The lesson:</strong> Share price alone tells you nothing. MRF at ₹1.3 lakh is the cheapest by profit,
        and OYO at ₹14 is expensive.
      </p>
    </section>
  );
}
