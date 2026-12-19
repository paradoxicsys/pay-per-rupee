"use client";

import { useState } from "react";
import { EMPTY_FORM, formToInput, presetToForm, type FormState } from "@/lib/form";
import { PRESETS } from "@/lib/presets";
import { analyse } from "@/lib/valuation";
import { buildSummary } from "@/lib/verdict";
import { InputForm } from "./InputForm";
import { Results } from "./Results";
import { ScenarioSimulator } from "./ScenarioSimulator";
import { Verdict } from "./Verdict";

const START = PRESETS[0];

/**
 * The only stateful component. It keeps the raw form text and derives
 * everything else on each render. Derived values are never stored in state,
 * so results can't get out of sync with the inputs.
 */
export function Calculator() {
  const [form, setForm] = useState<FormState>(() => presetToForm(START));
  const [activePreset, setActivePreset] = useState<string | null>(START.id);

  const { input, errors } = formToInput(form);
  const analysis = analyse(input);
  const summary = buildSummary(form.name, analysis);

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [field]: value }));
    setActivePreset(null);
  }

  function loadPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setForm(presetToForm(p));
    setActivePreset(id);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-6">
        <InputForm
          form={form}
          errors={errors}
          activePreset={activePreset}
          onChange={update}
          onPreset={loadPreset}
          onClear={() => {
            setForm(EMPTY_FORM);
            setActivePreset(null);
          }}
        />
      </div>
      <section id="results" aria-label="Results" className="flex min-w-0 scroll-mt-4 flex-col gap-6">
        <Verdict summary={summary} />
        <Results a={analysis} />
        <ScenarioSimulator a={analysis} />
      </section>
    </div>
  );
}
