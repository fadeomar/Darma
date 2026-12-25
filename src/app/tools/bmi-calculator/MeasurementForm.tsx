"use client";

import { AlertCircle } from "lucide-react";
import { useId, type FormEvent, type ReactNode, type RefObject } from "react";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { UnitSystem } from "./bmi";
import { Disclosure } from "./Disclosure";
import {
  editHeightCm,
  editHeightImperial,
  editQuantity,
  type FieldErrors,
  type FieldName,
  type FormState,
} from "./measurements";

function Field({
  name,
  label,
  unit,
  value,
  error,
  hint,
  onChange,
}: {
  name: FieldName;
  label: string;
  unit?: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-bold text-[var(--color-text-primary)]">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-0.5 text-xs leading-5 text-[var(--color-text-secondary)]">{hint}</p>
      ) : null}
      <div className="relative mt-1.5">
        <Input
          id={id}
          size="lg"
          data-field={name}
          // Left without a name attribute on purpose: a form submitted before
          // the page is ready then cannot put measurements in the address bar.
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            "border-[var(--color-text-tertiary)] focus:![box-shadow:var(--focus-ring)]",
            unit && "pr-12",
          )}
        />
        {unit ? (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-[var(--color-text-secondary)]">
            {unit}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold leading-5 text-[var(--color-danger-text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Check({ name, checked, onChange, children }: { name: "pregnant" | "highMuscle"; checked: boolean; onChange: (value: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] text-sm has-[:focus-visible]:[box-shadow:var(--focus-ring)] text-[var(--color-text-primary)]">
      <input
        type="checkbox"
        data-field={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
      />
      {children}
    </label>
  );
}

const UNITS: Array<{ value: UnitSystem; label: string; detail: string }> = [
  { value: "metric", label: "Metric", detail: "cm, kg" },
  { value: "imperial", label: "Imperial", detail: "ft, in, lb" },
];

export function MeasurementForm({
  form,
  errors,
  formRef,
  optionalOpen,
  onOptionalOpenChange,
  onChange,
  onSystemChange,
  onSubmit,
  onClear,
}: {
  form: FormState;
  errors: FieldErrors;
  formRef: RefObject<HTMLFormElement | null>;
  optionalOpen: boolean;
  onOptionalOpenChange: (open: boolean) => void;
  onChange: (patch: Partial<FormState>, edited?: FieldName[]) => void;
  onSystemChange: (system: UnitSystem) => void;
  onSubmit: () => void;
  onClear: () => void;
}) {
  const unitGroup = useId();
  const { system, height } = form;
  const metric = system === "metric";

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  const quantity = (name: "weight" | "waist" | "otherWeight") => ({
    name,
    value: form[name][system],
    error: errors[name],
    onChange: (text: string) => onChange({ [name]: editQuantity(name, text, system) }, [name]),
  });

  return (
    <form ref={formRef} data-bmi-form noValidate onSubmit={submit} aria-label="Your measurements" className="space-y-5">
      <fieldset>
        <legend className="text-sm font-bold text-[var(--color-text-primary)]">Units</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-control-track)] p-1">
          {UNITS.map(({ value, label, detail }) => (
            <label key={value} className="relative cursor-pointer">
              <input
                type="radio"
                name={unitGroup}
                value={value}
                checked={system === value}
                onChange={() => onSystemChange(value)}
                className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5 rounded-[var(--radius-sm)] border border-transparent px-2 py-1 text-center text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] peer-checked:border-[var(--color-text-tertiary)] peer-checked:bg-[var(--color-surface-raised)] peer-checked:text-[var(--color-text-primary)] peer-focus:[box-shadow:var(--focus-ring)]">
                <span className="font-bold">{label}</span>
                <span className="text-xs">({detail})</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {metric ? (
          <Field
            name="height"
            label="Height in centimetres"
            unit="cm"
            value={height.cm}
            error={errors.height}
            onChange={(text) => onChange({ height: editHeightCm(text) }, ["height"])}
          />
        ) : (
          <fieldset className="min-w-0">
            <legend className="sr-only">Height</legend>
            <div className="grid grid-cols-2 gap-3">
              <Field
                name="feet"
                label="Height: feet"
                unit="ft"
                value={height.feet}
                error={errors.feet}
                onChange={(text) => onChange({ height: editHeightImperial(text, height.inches) }, ["feet", "inches"])}
              />
              <Field
                name="inches"
                label="Inches"
                unit="in"
                value={height.inches}
                error={errors.inches}
                onChange={(text) => onChange({ height: editHeightImperial(height.feet, text) }, ["feet", "inches"])}
              />
            </div>
          </fieldset>
        )}
        <Field {...quantity("weight")} label={metric ? "Weight in kilograms" : "Weight in pounds"} unit={metric ? "kg" : "lb"} />
      </div>

      <Disclosure
        title="Add more detail (optional)"
        hint="Age, pregnancy, muscle, waist, or another weight"
        open={optionalOpen}
        onOpenChange={onOptionalOpenChange}
      >
        <div className="space-y-4">
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <Field
              name="age"
              label="Age in years"
              hint="Adult categories start at age 20."
              value={form.age}
              error={errors.age}
              onChange={(age) => onChange({ age }, ["age"])}
            />
            <Field
              {...quantity("waist")}
              label={metric ? "Waist in centimetres" : "Waist in inches"}
              hint="Measure midway between your lowest rib and hip bone, after breathing out."
              unit={metric ? "cm" : "in"}
            />
          </div>
          <div>
            <Check name="pregnant" checked={form.pregnant} onChange={(pregnant) => onChange({ pregnant })}>
              I am pregnant
            </Check>
            <Check name="highMuscle" checked={form.highMuscle} onChange={(highMuscle) => onChange({ highMuscle })}>
              I have a lot of muscle, for example from strength training
            </Check>
          </div>
          <Field
            {...quantity("otherWeight")}
            label={`Compare another weight in ${metric ? "kilograms" : "pounds"}`}
            hint="Shows the BMI for a different weight at the same height. It is only a calculation, not a target."
            unit={metric ? "kg" : "lb"}
          />
        </div>
      </Disclosure>

      <div className="flex gap-3">
        <Button type="submit" size="lg" className="flex-1">Calculate BMI</Button>
        <Button variant="outline" size="lg" onClick={onClear}>Clear</Button>
      </div>
    </form>
  );
}
