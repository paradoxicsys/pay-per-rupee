"use client";

import type { ReactNode } from "react";
import type { SourcedField } from "@/lib/data/overrides";
import type { FormErrors, FormState } from "@/lib/form";
import { formatShareCount, formatNumber } from "@/lib/format";
import { parseNumberInput } from "@/lib/parse";
import { PRESET_AS_OF, PRESET_ROUNDING_NOTE, PRESETS } from "@/lib/presets";
import { SHARE_UNITS, toShareCount, type ShareUnit } from "@/lib/units";
import { EditedTag } from "./EditedTag";
import { Field } from "./Field";

interface InputFormProps {
  form: FormState;
  errors: FormErrors;
  activePreset: string | null;
  onChange: <K extends keyof FormState>(field: K, value: FormState[K]) => void;
  onPreset: (id: string) => void;
  onClear: () => void;
  /** Fields changed from their sourced values. */
  edited?: Set<SourcedField>;
  /** Rendered above the examples (company search). */
  searchSlot?: ReactNode;
  /** Rendered under the filled-in figures (provenance panel). */
  provenanceSlot?: ReactNode;
}

/** "= 42,40,000 shares (42.4 lakh)" so lakh/crore mix-ups are visible immediately. */
function sharesHint(form: FormState): string {
  const parsed = parseNumberInput(form.sharesValue);
  if (parsed.kind !== "value" || parsed.value <= 0) {
    return "Find this on the company's exchange page or annual report.";
  }
  const count = toShareCount(parsed.value, form.sharesUnit);
  const words = form.sharesUnit === "shares" ? "" : ` (${formatShareCount(count)})`;
  return `= ${formatNumber(count, 0)} shares${words}`;
}

const inputGroup = "flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900";

export function InputForm({
  form,
  errors,
  activePreset,
  onChange,
  onPreset,
  onClear,
  edited,
  searchSlot,
  provenanceSlot,
}: InputFormProps) {
  const tag = (f: SourcedField) => (edited?.has(f) ? <EditedTag /> : undefined);
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => e.preventDefault()} aria-label="Company details">
      {searchSlot}
      <section aria-labelledby="examples-heading" className="flex flex-col gap-2">
        <h2 id="examples-heading" className="text-sm font-semibold">
          Or try an example <span className="font-normal text-zinc-500 dark:text-zinc-400">({PRESET_AS_OF})</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPreset(p.id)}
              aria-pressed={activePreset === p.id}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                activePreset === p.id
                  ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-zinc-950"
                  : "border-zinc-300 bg-white hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-teal-400"
              }`}
            >
              {p.name.split(" (")[0]}
            </button>
          ))}
          <button
            type="button"
            onClick={onClear}
            className="rounded-full px-4 py-2 text-sm font-medium text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
          >
            Clear
          </button>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{PRESET_ROUNDING_NOTE}</p>
        <a
          href="#results"
          className="self-start text-sm font-medium text-teal-700 underline underline-offset-4 lg:hidden dark:text-teal-400"
        >
          Jump to results ↓
        </a>
      </section>

      <fieldset className={inputGroup}>
        <legend className="sr-only">The company</legend>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="name" className="text-sm font-medium">
            Company name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="off"
            value={form.name}
            placeholder="e.g. Eternal"
            onChange={(e) => onChange("name", e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none placeholder:text-zinc-400 focus:border-teal-600 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:placeholder:text-zinc-500 dark:focus:border-teal-400"
          />
        </div>
        <Field
          id="price"
          label="Share price"
          prefix="₹"
          placeholder="410.25"
          value={form.price}
          onChange={(v) => onChange("price", v)}
          error={errors.price}
          tag={tag("price")}
        />
        <Field
          id="shares"
          label="Total shares outstanding"
          placeholder="965"
          value={form.sharesValue}
          onChange={(v) => onChange("sharesValue", v)}
          error={errors.sharesValue}
          hint={sharesHint(form)}
          tag={tag("shares")}
          addon={
            <>
              <label htmlFor="shares-unit" className="sr-only">
                Share count unit
              </label>
              <select
                id="shares-unit"
                value={form.sharesUnit}
                onChange={(e) => onChange("sharesUnit", e.target.value as ShareUnit)}
                className="rounded-lg border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                {SHARE_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </>
          }
        />
      </fieldset>

      <fieldset className={inputGroup}>
        <legend className="sr-only">Yearly results</legend>
        <Field
          id="profit"
          label="Yearly or TTM net profit"
          prefix="₹ cr"
          placeholder="493"
          value={form.profit}
          onChange={(v) => onChange("profit", v)}
          error={errors.profit}
          tag={tag("profit")}
          hint="TTM = last 12 months. Use a minus sign for a loss, e.g. -120."
        />
        <Field
          id="adjustment"
          label="One-off gains or tax credits to remove"
          optional
          prefix="₹ cr"
          placeholder="0"
          value={form.adjustment}
          onChange={(v) => onChange("adjustment", v)}
          error={errors.adjustment}
          tag={tag("adjustment")}
          hint="Subtracted from profit to get “core profit”, the profit the business really earns."
        />
        <Field
          id="revenue"
          label="Yearly or TTM revenue"
          optional
          prefix="₹ cr"
          placeholder="77956"
          value={form.revenue}
          onChange={(v) => onChange("revenue", v)}
          error={errors.revenue}
          tag={tag("revenue")}
        />
      </fieldset>

      {provenanceSlot}

      <fieldset className={inputGroup}>
        {/* float + w-full puts the legend inside the box instead of on its border */}
        <legend className="float-left w-full text-sm font-semibold">
          Thinking of buying? <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
        </legend>
        <Field
          id="quantity"
          label="Number of shares to buy"
          inputMode="numeric"
          placeholder="10"
          value={form.quantity}
          onChange={(v) => onChange("quantity", v)}
          error={errors.quantity}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            id="lower-price"
            label="If price falls to"
            prefix="₹"
            value={form.lowerPrice}
            onChange={(v) => onChange("lowerPrice", v)}
            error={errors.lowerPrice}
          />
          <Field
            id="higher-price"
            label="If price rises to"
            prefix="₹"
            value={form.higherPrice}
            onChange={(v) => onChange("higherPrice", v)}
            error={errors.higherPrice}
          />
        </div>
      </fieldset>
    </form>
  );
}
