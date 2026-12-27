"use client";

import { AlertCircle, Calculator, Calendar, Check as CheckIcon, Ruler, Weight, type LucideIcon } from "lucide-react";
import { useId, type FormEvent, type ReactNode, type RefObject } from "react";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { UnitSystem } from "./bmi";
import { Disclosure } from "./Disclosure";
import { HeightHelp, WaistHelp } from "./MeasuringHelp";
import {
  editHeightCm,
  editHeightImperial,
  editQuantity,
  type FieldErrors,
  type FieldName,
  type FormState,
} from "./measurements";

const labelClass = "flex items-center gap-2 text-sm font-bold text-[var(--color-text-primary)]";

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-2 rounded-[var(--radius-sm)] bg-[var(--color-danger-bg)] px-2.5 py-1.5 text-sm font-semibold leading-5 text-[var(--color-danger-text)]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

/**
 * The unit is shown inside the box, so the visible label stays short. The full
 * label ("Height in centimetres") is still what a screen reader announces.
 */
function Field({
  name,
  label,
  labelDetail,
  hideLabel,
  icon: Icon,
  example,
  errorId,
  unit,
  value,
  error,
  hint,
  onChange,
}: {
  name: FieldName;
  label: string;
  labelDetail?: string;
  hideLabel?: boolean;
  icon?: LucideIcon;
  /** Shown as "e.g. 175" so it cannot be taken for an answer. */
  example?: string;
  /** Set when a parent shows the message, for example under feet and inches. */
  errorId?: string;
  unit?: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && (errorId ?? `${id}-error`)].filter(Boolean).join(" ");
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={hideLabel ? "sr-only" : labelClass}>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-[var(--color-accent-text)]" aria-hidden /> : null}
        <span>{label}{labelDetail ? <span className="sr-only"> {labelDetail}</span> : null}</span>
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-0.5 text-xs leading-5 text-[var(--color-text-secondary)]">{hint}</p>
      ) : null}
      <div className={cn("relative", !hideLabel && "mt-1.5")}>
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
          placeholder={example ? `e.g. ${example}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            "min-h-12 border-[var(--color-text-tertiary)] font-semibold tabular-nums placeholder:font-normal focus:![box-shadow:var(--focus-ring)]",
            unit && (unit.length > 2 ? "pr-14" : "pr-10"),
          )}
        />
        {unit ? (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-[var(--color-text-secondary)]">
            {unit}
          </span>
        ) : null}
      </div>
      {error && !errorId ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}

function Check({ name, label, detail, checked, onChange }: { name: "pregnant" | "highMuscle"; label: string; detail: ReactNode; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-3 py-2.5 text-sm leading-5 hover:bg-[var(--color-control-hover)] has-[:checked]:border-[var(--color-accent-text)] has-[:focus-visible]:[box-shadow:var(--focus-ring)] text-[var(--color-text-primary)]">
      <input
        type="checkbox"
        data-field={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-[var(--color-accent-text)] focus-visible:outline-none"
      />
      <span>
        <span className="block font-bold">{label}</span>{" "}
        <span className="block text-[var(--color-text-secondary)]">{detail}</span>
      </span>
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
  compareOpen,
  onCompareOpenChange,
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
  compareOpen: boolean;
  onCompareOpenChange: (open: boolean) => void;
  onChange: (patch: Partial<FormState>, edited?: FieldName[]) => void;
  onSystemChange: (system: UnitSystem) => void;
  onSubmit: () => void;
  onClear: () => void;
}) {
  const unitGroup = useId();
  const heightError = useId();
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
              <span className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5 rounded-[var(--radius-sm)] border border-transparent px-2 py-1 text-center text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-control-hover)] peer-checked:border-[var(--color-accent-text)] peer-checked:bg-[var(--color-surface-raised)] peer-checked:text-[var(--color-accent-text)] peer-checked:shadow-[var(--shadow-xs)] peer-checked:[&>svg]:block peer-focus:[box-shadow:var(--focus-ring)]">
                <CheckIcon className="hidden h-4 w-4 shrink-0" aria-hidden />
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
            label="Height"
            labelDetail="in centimetres"
            icon={Ruler}
            example="175"
            unit="cm"
            value={height.cm}
            error={errors.height}
            onChange={(text) => onChange({ height: editHeightCm(text) }, ["height"])}
          />
        ) : (
          <fieldset className="min-w-0">
            <legend className={labelClass}>
              <Ruler className="h-4 w-4 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
              Height
            </legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <Field
                name="feet"
                label="Height: feet"
                hideLabel
                example="5"
                errorId={`${heightError}-feet`}
                unit="ft"
                value={height.feet}
                error={errors.feet}
                onChange={(text) => onChange({ height: editHeightImperial(text, height.inches) }, ["feet", "inches"])}
              />
              <Field
                name="inches"
                label="Height: inches"
                hideLabel
                example="9"
                errorId={`${heightError}-inches`}
                unit="in"
                value={height.inches}
                error={errors.inches}
                onChange={(text) => onChange({ height: editHeightImperial(height.feet, text) }, ["feet", "inches"])}
              />
            </div>
            {errors.feet ? <FieldError id={`${heightError}-feet`}>{errors.feet}</FieldError> : null}
            {errors.inches ? <FieldError id={`${heightError}-inches`}>{errors.inches}</FieldError> : null}
          </fieldset>
        )}
        <Field {...quantity("weight")} label="Weight" labelDetail={metric ? "in kilograms" : "in pounds"} icon={Weight} example={metric ? "70" : "154"} unit={metric ? "kg" : "lb"} />
        <div className="-my-2 sm:col-span-2"><HeightHelp /></div>
      </div>

      <Disclosure
        title="Add more detail (optional)"
        hint="Age, waist, pregnancy or high muscle mass"
        open={optionalOpen}
        onOpenChange={onOptionalOpenChange}
      >
        <div className="space-y-4">
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
            Answer only what you want to. Your answers stay in your browser.
          </p>
          <Field
            name="age"
            label="Age"
            labelDetail="in years"
            icon={Calendar}
            example="35"
            unit="years"
            hint="Adult categories start at 20. If you leave this blank, the result assumes you are 20 or over."
            value={form.age}
            error={errors.age}
            onChange={(age) => onChange({ age }, ["age"])}
          />
          <div>
            <Field
              {...quantity("waist")}
              label="Waist"
              labelDetail={metric ? "in centimetres" : "in inches"}
              icon={Ruler}
              example={metric ? "84" : "33"}
              hint="Adds your waist-to-height ratio."
              unit={metric ? "cm" : "in"}
            />
            <WaistHelp />
          </div>
          <div className="grid gap-2">
            <Check
              name="pregnant"
              label="I am pregnant"
              detail="Adult categories will not be shown."
              checked={form.pregnant}
              onChange={(pregnant) => onChange({ pregnant })}
            />
            <Check
              name="highMuscle"
              label="I have a lot of muscle"
              detail="For example, from strength training."
              checked={form.highMuscle}
              onChange={(highMuscle) => onChange({ highMuscle })}
            />
          </div>
        </div>
      </Disclosure>

      <Disclosure
        className="!mt-2"
        title="Compare another weight (optional)"
        hint="See the BMI for a different weight at your height"
        open={compareOpen}
        onOpenChange={onCompareOpenChange}
      >
        <Field
          {...quantity("otherWeight")}
          label="Weight to compare"
          labelDetail={metric ? "in kilograms" : "in pounds"}
          icon={Weight}
          example={metric ? "76" : "168"}
          hint="This is only a calculation, not a target."
          unit={metric ? "kg" : "lb"}
        />
      </Disclosure>

      <div className="flex gap-2">
        <Button type="submit" size="lg" className="min-h-12 flex-1 px-3" leftIcon={<Calculator className="h-5 w-5" aria-hidden />}>Calculate BMI</Button>
        <Button variant="ghost" size="lg" className="min-h-12 px-3 sm:px-5" onClick={onClear}>Clear</Button>
      </div>
    </form>
  );
}
