"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { inchesToCm, lbToKg, type UnitSystem } from "./bmi";
import {
  entryWeightKg,
  isDuplicate,
  readHistory,
  toHistoryEntry,
  writeHistory,
  type HistoryEntry,
} from "./history";
import { MeasurementForm } from "./MeasurementForm";
import {
  emptyForm,
  formFromEarlyAnswers,
  formFromMeasurements,
  validateForm,
  type EarlyAnswers,
  type FieldErrors,
  type FieldName,
  type FormState,
  type Measurements,
} from "./measurements";
import { IMPORT_LIMIT_BYTES, assess, parseProject } from "./report";
import { ResultActions } from "./ResultActions";
import { ResultPanel } from "./ResultPanel";
import { SavedResults } from "./SavedResults";

const EXAMPLE_SIZE: Record<UnitSystem, { heightCm: number; weightKg: number }> = {
  metric: { heightCm: 175, weightKg: 70 },
  imperial: { heightCm: inchesToCm(69), weightKg: lbToKg(154) },
};
const FIELD_ORDER: FieldName[] = ["height", "feet", "inches", "weight", "age", "waist", "otherWeight"];
const OPTIONAL_FIELDS: FieldName[] = ["age", "waist", "otherWeight"];

/** Reads the server-rendered form, which people can use before scripts load. */
function readEarlyAnswers(): EarlyAnswers | null {
  if (typeof document === "undefined") return null;
  const root = document.querySelector("[data-bmi-form]");
  if (!root) return null;
  const input = (name: string) => root.querySelector<HTMLInputElement>(`[data-field="${name}"]`);
  return {
    text: Object.fromEntries(FIELD_ORDER.map((name) => [name, input(name)?.value ?? ""])),
    system: root.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value === "imperial" ? "imperial" : "metric",
    pregnant: input("pregnant")?.checked ?? false,
    highMuscle: input("highMuscle")?.checked ?? false,
  };
}

type Result = { measurements: Measurements; example: boolean; saved: boolean; run: number };

const cardClass =
  "min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] p-4 shadow-[var(--shadow-card)] sm:p-6";

export default function BmiCalculator() {
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState("");
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const run = useRef(0);

  useEffect(() => setHistory(readHistory()), []);

  // React resets inputs to their initial state when it takes over the page, so
  // read them during the first render, before that happens, and put them back.
  const [early] = useState(readEarlyAnswers);
  // A layout effect, so nobody can submit in between.
  useLayoutEffect(() => {
    const now = readEarlyAnswers();
    if (!early || !now) return;
    // Covers typing in the moment between that first render and this effect.
    const text = { ...early.text };
    for (const name of FIELD_ORDER) text[name] = now.text[name] || early.text[name];
    const restored = formFromEarlyAnswers({
      text,
      system: now.system === "imperial" ? "imperial" : early.system,
      pregnant: now.pregnant || early.pregnant,
      highMuscle: now.highMuscle || early.highMuscle,
    });
    if (restored) setForm(restored);
  }, [early]);

  const assessment = useMemo(() => (result ? assess(result.measurements) : null), [result]);
  const resultRun = result?.run;

  // Moving focus to the result reads it out and, on a phone, brings it into view.
  useEffect(() => {
    const heading = headingRef.current;
    if (!resultRun || !heading) return;
    heading.focus({ preventScroll: true });
    const { top } = heading.getBoundingClientRect();
    if (top < 90 || top > window.innerHeight * 0.55) heading.scrollIntoView({ block: "start" });
  }, [resultRun]);

  const field = (name: FieldName) =>
    formRef.current?.querySelector<HTMLInputElement>(`[data-field="${name}"]`);

  function show(measurements: Measurements, example = false) {
    setErrors({});
    setStatus("");
    setResult({ measurements, example, saved: false, run: ++run.current });
  }

  function fill(measurements: Measurements, example = false) {
    setForm(formFromMeasurements(measurements));
    show(measurements, example);
  }

  function change(patch: Partial<FormState>, edited: FieldName[] = []) {
    setForm((current) => ({ ...current, ...patch }));
    if (edited.some((name) => errors[name])) {
      setErrors((current) =>
        Object.fromEntries(Object.entries(current).filter(([name]) => !edited.includes(name as FieldName))),
      );
    }
    // An old result next to new measurements would be misleading.
    if (result) {
      setResult(null);
      setStatus("Your answers changed. Select Calculate BMI for an updated result.");
    }
  }

  function changeSystem(system: UnitSystem) {
    setForm((current) => ({ ...current, system }));
    setErrors({});
    // Same body, different units: the result stays valid.
    setResult((current) => current && { ...current, measurements: { ...current.measurements, system } });
  }

  function submit() {
    const checked = validateForm(form);
    if (checked.ok === true) {
      show(checked.value);
      return;
    }
    setResult(null);
    setErrors(checked.errors);
    setStatus("There is no result yet. Check the highlighted answers.");
    const first = FIELD_ORDER.find((name) => checked.errors[name]);
    if (!first) return;
    if (OPTIONAL_FIELDS.some((name) => checked.errors[name])) setOptionalOpen(true);
    // After the message is on the page, so it is read out with the field.
    window.setTimeout(() => field(first)?.focus());
  }

  function clear() {
    setForm(emptyForm(form.system));
    setErrors({});
    setResult(null);
    setStatus("Form cleared.");
    field(form.system === "metric" ? "height" : "feet")?.focus();
  }

  function showExample() {
    fill({
      ...EXAMPLE_SIZE[form.system],
      system: form.system,
      waistCm: null,
      otherWeightKg: null,
      age: null,
      pregnant: false,
      highMuscle: false,
    }, true);
  }

  /** Re-reads storage first, so results saved in another tab are kept. */
  function updateHistory(update: (entries: HistoryEntry[]) => HistoryEntry[]): boolean {
    const next = update(readHistory());
    const ok = writeHistory(next);
    setHistory(ok ? readHistory() : history);
    return ok;
  }

  function save(): string {
    const entry = assessment && toHistoryEntry(assessment);
    if (!entry) return "";
    const duplicate = isDuplicate(readHistory(), entry);
    if (!duplicate && !updateHistory((entries) => [entry, ...entries])) {
      return "Your browser would not save this. Storage may be full or turned off. You can download the result instead.";
    }
    setResult((current) => current && { ...current, saved: true });
    return duplicate ? "You already saved this result today." : "Saved in this browser only.";
  }

  function restore(entry: HistoryEntry) {
    // Age, pregnancy and muscle answers are not stored, so keep the current ones.
    const checked = validateForm({
      ...formFromMeasurements({
        system: entry.system,
        heightCm: entry.heightCm,
        weightKg: entryWeightKg(entry),
        waistCm: entry.waistCm ?? null,
        otherWeightKg: null,
        age: null,
        pregnant: form.pregnant,
        highMuscle: form.highMuscle,
      }),
      age: form.age,
    });
    if (checked.ok === true) fill(checked.value);
    else {
      setResult(null);
      setStatus("These saved measurements could not be used. Check the age you entered, or type them in again.");
    }
  }

  async function importFile(file: File): Promise<string> {
    if (file.size > IMPORT_LIMIT_BYTES) {
      return "This file is too large to be a measurements file. The limit is 100 KB.";
    }
    try {
      const measurements = parseProject(await file.text());
      fill(measurements);
      setOptionalOpen(
        measurements.age !== null || measurements.waistCm !== null ||
        measurements.otherWeightKg !== null || measurements.pregnant || measurements.highMuscle,
      );
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "This file could not be read.";
    }
  }

  return (
    // Source order is form, result, saved. On wide screens the last sits under the form.
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-6">
      <section className={cardClass} aria-label="Measurements">
          <MeasurementForm
            form={form}
            errors={errors}
            formRef={formRef}
            optionalOpen={optionalOpen}
            onOptionalOpenChange={setOptionalOpen}
            onChange={change}
            onSystemChange={changeSystem}
            onSubmit={submit}
            onClear={clear}
          />
        </section>

        <section className={cn(cardClass, "lg:row-span-2")} aria-label="Result" data-testid="bmi-result">
          {result && assessment ? (
            <div className="space-y-4">
              <ResultPanel assessment={assessment} example={result.example} headingRef={headingRef} />
              {result.example ? (
                <p className="border-t border-[var(--color-border-subtle)] pt-4 text-sm leading-6 text-[var(--color-text-secondary)]">
                  This is an example. Enter your own measurements to save, copy or download a result.
                </p>
              ) : (
                <ResultActions key={result.run} assessment={assessment} saved={result.saved} onSave={save} />
              )}
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-[var(--color-text-primary)]">Your result will appear here</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                Enter your height and weight, then select Calculate BMI. You will see your BMI, the adult category it falls in, and what it can and cannot tell you.
              </p>
              <Button className="mt-4" variant="outline" onClick={showExample}>See an example</Button>
            </div>
          )}
          <p role="status" className="mt-4 text-sm font-semibold text-[var(--color-text-primary)] empty:m-0">{status}</p>
        </section>

      <SavedResults
        entries={history}
        onRestore={restore}
        onDelete={(id) => updateHistory((entries) => entries.filter((entry) => entry.id !== id))}
        onClear={() => updateHistory(() => [])}
        onImport={importFile}
      />
    </div>
  );
}
