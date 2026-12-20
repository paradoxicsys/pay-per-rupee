"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { CuratedDatasetProvider } from "@/lib/data/curated";
import { localToday, type ISODate } from "@/lib/data/fiscal";
import { assessFreshness } from "@/lib/data/freshness";
import { editedFields, recordToForm, resetToSourced } from "@/lib/data/overrides";
import { dataLine } from "@/lib/data/provenance";
import type { CompanyRecord } from "@/lib/data/schema";
import { EMPTY_FORM, formToInput, type FormState } from "@/lib/form";
import { PRESETS } from "@/lib/presets";
import { analyse } from "@/lib/valuation";
import { buildSummary } from "@/lib/verdict";
import { CompanySearch } from "./CompanySearch";
import { InputForm } from "./InputForm";
import { ProvenancePanel } from "./ProvenancePanel";
import { Results } from "./Results";
import { ScenarioSimulator } from "./ScenarioSimulator";
import { Verdict } from "./Verdict";

const provider = new CuratedDatasetProvider();
const START = PRESETS[0].record;

/** What was loaded from the dataset: kept so edits can be compared and reset. */
interface Sourced {
  record: CompanyRecord;
  form: FormState;
}

/**
 * Today's date only exists in the browser. The page is pre-rendered on the
 * server, so during that render (and the first client render) this is null;
 * the freshness check runs right after. Using new Date() directly would make
 * server and browser HTML disagree (a "hydration mismatch").
 */
function useToday(): ISODate | null {
  return useSyncExternalStore(
    () => () => {},
    () => localToday(),
    () => null,
  );
}

/**
 * The only stateful component. It keeps the raw form text plus the sourced
 * record, and derives everything else (results, edited fields, freshness)
 * on each render, so nothing can get out of sync.
 */
export function Calculator() {
  const [sourced, setSourced] = useState<Sourced | null>(() => ({ record: START, form: recordToForm(START) }));
  const [form, setForm] = useState<FormState>(() => recordToForm(START));
  const today = useToday();

  const { input, errors } = formToInput(form);
  const analysis = analyse(input);
  const summary = buildSummary(form.name, analysis);
  const edited = useMemo(() => (sourced ? editedFields(form, sourced.form) : new Set<never>()), [form, sourced]);
  const freshness = sourced && today ? assessFreshness(sourced.record, today) : null;

  function load(record: CompanyRecord) {
    const filled = recordToForm(record);
    setSourced({ record, form: filled });
    setForm(filled);
  }

  async function selectTicker(ticker: string) {
    const record = await provider.getCompany(ticker);
    if (record) load(record);
  }

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  const activePreset = sourced ? (PRESETS.find((p) => p.ticker === sourced.record.ticker)?.id ?? null) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-6">
        <InputForm
          form={form}
          errors={errors}
          activePreset={activePreset}
          edited={edited}
          onChange={update}
          onPreset={(id) => {
            const p = PRESETS.find((x) => x.id === id);
            if (p) load(p.record);
          }}
          onClear={() => {
            setSourced(null);
            setForm(EMPTY_FORM);
          }}
          searchSlot={<CompanySearch provider={provider} onSelect={selectTicker} />}
          provenanceSlot={
            sourced ? (
              <ProvenancePanel
                record={sourced.record}
                freshness={freshness}
                edited={edited}
                onReset={() => setForm((f) => resetToSourced(f, sourced.form))}
              />
            ) : (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Manual entry: all figures are typed by you, with no source attached.
              </p>
            )
          }
        />
      </div>
      <section id="results" aria-label="Results" className="flex min-w-0 scroll-mt-4 flex-col gap-6">
        <Verdict summary={summary} dataLine={sourced ? dataLine(sourced.record, edited, freshness) : undefined} />
        <Results a={analysis} />
        <ScenarioSimulator a={analysis} />
      </section>
    </div>
  );
}
