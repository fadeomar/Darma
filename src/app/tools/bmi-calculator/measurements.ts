import {
  cmToFeetInches,
  cmToInches,
  formatNumber,
  inchesToCm,
  kgToLb,
  lbToKg,
  type UnitSystem,
} from "./bmi";

/**
 * Supported input limits. They exist to catch slips and unit mix-ups, so they
 * sit outside the recorded extremes for adults instead of at "typical" values.
 */
export const LIMITS = {
  heightCm: { min: 50, max: 300 },
  weightKg: { min: 10, max: 700 },
  waistCm: { min: 20, max: 400 },
  age: { min: 1, max: 120 },
} as const;

export type Measurements = {
  system: UnitSystem;
  heightCm: number;
  weightKg: number;
  waistCm: number | null;
  /** Another weight to compare, never a recommended target. */
  otherWeightKg: number | null;
  age: number | null;
  pregnant: boolean;
  highMuscle: boolean;
};

export type FieldName =
  | "height"
  | "feet"
  | "inches"
  | "weight"
  | "waist"
  | "otherWeight"
  | "age";

/** Text for both unit systems, plus the exact value the last edit stood for. */
type Quantity = { exact: number | null; metric: string; imperial: string };

export type FormState = {
  system: UnitSystem;
  height: { exact: number | null; cm: string; feet: string; inches: string };
  weight: Quantity;
  waist: Quantity;
  otherWeight: Quantity;
  age: string;
  pregnant: boolean;
  highMuscle: boolean;
};

export type FieldErrors = Partial<Record<FieldName, string>>;

const EMPTY: Quantity = { exact: null, metric: "", imperial: "" };

export function emptyForm(system: UnitSystem = "metric"): FormState {
  return {
    system,
    height: { exact: null, cm: "", feet: "", inches: "" },
    weight: EMPTY,
    waist: EMPTY,
    otherWeight: EMPTY,
    age: "",
    pregnant: false,
    highMuscle: false,
  };
}

/**
 * Accepts plain decimal numbers with a point or comma, and Arabic or Persian
 * digits from localised keyboards. Returns NaN for anything else, including
 * "70kg", "1e3", signs and Infinity, so partial matches are never calculated.
 */
export function parseNumber(text: string): number {
  const normal = text
    .trim()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[,\u066b]/, ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(normal) ? Number(normal) : Number.NaN;
}

const isWeight = (name: "weight" | "waist" | "otherWeight") => name !== "waist";

/**
 * Applies an edit and mirrors it into the other unit system. The exact value
 * always comes from what was typed, so switching units back and forth only
 * changes which text is visible and can never drift.
 */
export function editQuantity(
  name: "weight" | "waist" | "otherWeight",
  text: string,
  system: UnitSystem,
): Quantity {
  const value = parseNumber(text);
  if (Number.isNaN(value)) return { exact: null, metric: text, imperial: text };
  const [toSi, fromSi] = isWeight(name) ? [lbToKg, kgToLb] : [inchesToCm, cmToInches];
  const exact = system === "metric" ? value : toSi(value);
  return system === "metric"
    ? { exact, metric: text, imperial: formatNumber(fromSi(exact)) }
    : { exact, metric: formatNumber(exact), imperial: text };
}

export function editHeightCm(text: string): FormState["height"] {
  const value = parseNumber(text);
  if (Number.isNaN(value)) return { exact: null, cm: text, feet: text, inches: "" };
  const { feet, inches } = cmToFeetInches(value);
  return { exact: value, cm: text, feet: String(feet), inches: formatNumber(inches) };
}

export function editHeightImperial(feet: string, inches: string): FormState["height"] {
  const f = parseNumber(feet);
  // Blank inches means a whole number of feet.
  const i = inches.trim() ? parseNumber(inches) : 0;
  if (!Number.isInteger(f) || Number.isNaN(i) || i >= 12) {
    // Nothing to convert yet. Keep any text visible rather than losing it.
    return { exact: null, cm: [feet, inches].filter((t) => t.trim()).join(" "), feet, inches };
  }
  const exact = inchesToCm(f * 12 + i);
  return { exact, cm: formatNumber(exact), feet, inches };
}

function check(
  text: string,
  value: number | null,
  limits: { min: number; max: number },
  messages: { empty?: string; range: string },
): string | undefined {
  if (!text.trim()) return messages.empty;
  if (value === null || Number.isNaN(value)) return "Use numbers only, for example 70.5.";
  return value < limits.min || value > limits.max ? messages.range : undefined;
}

const WEIGHT_RANGE = {
  metric: "Enter a weight between 10 and 700 kg.",
  imperial: "Enter a weight between 23 and 1,543 lb.",
};

export function validateForm(
  form: FormState,
): { ok: true; value: Measurements } | { ok: false; errors: FieldErrors } {
  const { system, height } = form;
  const metric = system === "metric";
  const errors: FieldErrors = {};
  const set = (name: FieldName, message?: string) => {
    if (message) errors[name] = message;
  };

  if (metric) {
    set("height", check(height.cm, height.exact, LIMITS.heightCm, {
      empty: "Enter your height in centimetres.",
      range: "Enter a height between 50 and 300 cm. For example, 1.75 m is 175 cm.",
    }));
  } else {
    const feet = parseNumber(height.feet);
    const inches = height.inches.trim() ? parseNumber(height.inches) : 0;
    if (!height.feet.trim()) {
      set("feet", height.inches.trim()
        ? "Enter feet as well as inches."
        : "Enter your height in feet and inches.");
    } else if (!Number.isInteger(feet)) {
      set("feet", "Enter feet as a whole number, then add inches.");
    }
    if (Number.isNaN(inches)) set("inches", "Use numbers only, for example 9.5.");
    else if (inches >= 12) set("inches", "Inches must be less than 12. 12 inches is 1 foot.");
    if (!errors.feet && !errors.inches) {
      set("feet", check(height.feet, height.exact, LIMITS.heightCm, {
        range: "Enter a height between 1 ft 8 in and 9 ft 10 in.",
      }));
    }
  }

  set("weight", check(form.weight[system], form.weight.exact, LIMITS.weightKg, {
    empty: `Enter your weight in ${metric ? "kilograms" : "pounds"}.`,
    range: WEIGHT_RANGE[system],
  }));
  set("waist", check(form.waist[system], form.waist.exact, LIMITS.waistCm, {
    range: metric
      ? "Enter a waist between 20 and 400 cm, or leave it blank."
      : "Enter a waist between 8 and 157 in, or leave it blank.",
  }));
  set("otherWeight", check(form.otherWeight[system], form.otherWeight.exact, LIMITS.weightKg, {
    range: WEIGHT_RANGE[system],
  }));
  const age = form.age.trim() ? parseNumber(form.age) : null;
  set("age", check(form.age, age, LIMITS.age, {
    range: "Enter an age between 1 and 120, or leave it blank.",
  }));

  if (Object.keys(errors).length || height.exact === null || form.weight.exact === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      system,
      heightCm: height.exact,
      weightKg: form.weight.exact,
      waistCm: form.waist.exact,
      otherWeightKg: form.otherWeight.exact,
      age,
      pregnant: form.pregnant,
      highMuscle: form.highMuscle,
    },
  };
}

/** Answers read from the page itself, keyed by `data-field`. */
export type EarlyAnswers = {
  text: Partial<Record<FieldName, string>>;
  system: UnitSystem;
  pregnant: boolean;
  highMuscle: boolean;
};

/**
 * Rebuilds the form from answers given before the page became interactive.
 * The server always sends metric fields, so the text is metric. Returns null
 * when nothing was entered.
 */
export function formFromEarlyAnswers({ text, system, pregnant, highMuscle }: EarlyAnswers): FormState | null {
  const typed = Object.values(text).some((value) => value);
  if (!typed && system === "metric" && !pregnant && !highMuscle) return null;
  return {
    system,
    height: editHeightCm(text.height ?? ""),
    weight: editQuantity("weight", text.weight ?? "", "metric"),
    waist: editQuantity("waist", text.waist ?? "", "metric"),
    otherWeight: editQuantity("otherWeight", text.otherWeight ?? "", "metric"),
    age: text.age ?? "",
    pregnant,
    highMuscle,
  };
}

/** Fills the form from saved, imported or example measurements. */
export function formFromMeasurements(m: Measurements): FormState {
  const quantity = (value: number | null, fromSi: (n: number) => number): Quantity =>
    value === null
      ? EMPTY
      : {
          exact: value,
          metric: formatNumber(value, 2),
          imperial: formatNumber(fromSi(value)),
        };
  const { feet, inches } = cmToFeetInches(m.heightCm);
  return {
    system: m.system,
    height: {
      exact: m.heightCm,
      cm: formatNumber(m.heightCm, 2),
      feet: String(feet),
      inches: formatNumber(inches),
    },
    weight: quantity(m.weightKg, kgToLb),
    waist: quantity(m.waistCm, cmToInches),
    otherWeight: quantity(m.otherWeightKg, kgToLb),
    age: m.age === null ? "" : formatNumber(m.age),
    pregnant: m.pregnant,
    highMuscle: m.highMuscle,
  };
}
