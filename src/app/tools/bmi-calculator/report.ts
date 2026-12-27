import {
  CATEGORY_LABEL,
  bmiCategory,
  calculateBmi,
  formatBmi,
  formatHeight,
  formatNumber,
  formatWaist,
  formatWaistRatio,
  formatWeight,
  obesityClass,
  referenceWeightRange,
  waistToHeightRatio,
  type BmiCategory,
  type UnitSystem,
  type WeightRange,
} from "./bmi";
import { LIMITS, type Measurements } from "./measurements";
import { SOURCES } from "./sources";

export const BMI_DISCLAIMER =
  "BMI is a screening measure, not a diagnosis. It does not replace advice from a health professional who knows your circumstances.";

/** Why adult categories are withheld, if they are. */
export type NotApplicable = "pregnancy" | "under-20";

export type Assessment = {
  measurements: Measurements;
  bmi: number;
  notApplicable: NotApplicable | null;
  /** Null whenever adult categories are withheld. */
  category: BmiCategory | null;
  range: WeightRange | null;
  /** Null when no waist was entered, and whenever adult categories are withheld. */
  waistRatio: number | null;
  /** True when adult categories are shown without knowing the person's age. */
  ageAssumed: boolean;
  /** False when the half-of-height guide should not be applied. */
  waistGuideApplies: boolean;
  otherWeight: { bmi: number; category: BmiCategory | null } | null;
  notes: string[];
};

export function assess(measurements: Measurements): Assessment {
  const { heightCm, weightKg, waistCm, otherWeightKg, age, system } = measurements;
  const bmi = calculateBmi(weightKg, heightCm);
  const notApplicable: NotApplicable | null = measurements.pregnant
    ? "pregnancy"
    : age !== null && age < 20
      ? "under-20"
      : null;
  const applies = notApplicable === null;
  const waistRatio = waistCm === null || !applies ? null : waistToHeightRatio(waistCm, heightCm);

  const notes: string[] = [];
  if (bmi < 12 || bmi > 70) {
    notes.push("This is an unusual result. Check your measurements and units.");
  }
  if (applies && measurements.highMuscle) {
    notes.push(
      "BMI cannot tell muscle from fat. With a lot of muscle, your BMI can fall in a higher category even if you do not have much body fat.",
    );
  }
  if (applies && age !== null && age >= 65) {
    notes.push(
      "At 65 and over, UK guidance says to interpret BMI with caution. A slightly higher BMI may be protective at this age.",
    );
  }

  if (!applies && otherWeightKg !== null) {
    notes.push("The other weight is not compared, because adult categories do not apply.");
  }

  const otherBmi =
    applies && otherWeightKg !== null ? calculateBmi(otherWeightKg, heightCm) : null;

  return {
    measurements,
    bmi,
    notApplicable,
    category: applies ? bmiCategory(bmi) : null,
    range: applies ? referenceWeightRange(heightCm, system) : null,
    waistRatio,
    ageAssumed: applies && age === null,
    waistGuideApplies: applies && bmi < 35,
    otherWeight:
      otherBmi === null ? null : { bmi: otherBmi, category: bmiCategory(otherBmi) },
    notes,
  };
}

/** What the category does and does not mean, in neutral language. */
export function explainResult(a: Assessment): string {
  if (a.notApplicable === "pregnancy") {
    return "Adult BMI categories are not designed for use during pregnancy, so no category or weight range is shown. A midwife or doctor can talk through weight in pregnancy, usually starting from BMI before pregnancy.";
  }
  if (a.notApplicable === "under-20") {
    return "Adult BMI categories do not apply under the age of 20, so no category or weight range is shown. BMI for children and teenagers is read against age and sex.";
  }
  switch (a.category) {
    case "underweight":
      return "Your BMI is below the range CDC calls healthy weight for adults. BMI alone cannot say why, or what it means for you.";
    case "normal":
      return "Your BMI is in the range CDC calls healthy weight for adults. BMI alone does not describe your overall health.";
    case "overweight":
      return "Your BMI is in the range CDC calls overweight for adults. BMI does not measure body fat or your overall health.";
    case "obese":
      return `Your BMI is in the range CDC calls obesity for adults (class ${obesityClass(a.bmi)}). BMI does not measure body fat or your overall health.`;
    default:
      return "";
  }
}

export function explainWaist(a: Assessment): string {
  if (a.measurements.waistCm === null) return "";
  if (a.waistRatio === null) {
    return "Waist-to-height ratio is not calculated here, because the adult guide does not apply.";
  }
  if (!a.waistGuideApplies) {
    return "This ratio is arithmetic only. The guide for it is meant for adults with a BMI below 35, so it is not applied here.";
  }
  return a.waistRatio < 0.5
    ? "Your waist is less than half your height, which is what the NHS suggests aiming for. This is a guide, not a diagnosis."
    : "Your waist is half your height or more. The NHS suggests trying to keep it below half. This is a guide, not a diagnosis.";
}

export const AGE_ASSUMPTION =
  "Age was not entered, so this result assumes an adult aged 20 or over. That has not been checked.";
const ETHNICITY_LIMIT =
  "Health risks can start at a lower BMI for people from some ethnic backgrounds.";

/** Limits that belong next to the result, on screen and in every export. */
export function resultLimits(a: Assessment): string[] {
  return [
    ...(a.ageAssumed ? [AGE_ASSUMPTION] : []),
    ...(a.category ? [ETHNICITY_LIMIT] : []),
    BMI_DISCLAIMER,
  ];
}

export function formatRange(range: WeightRange, system: UnitSystem): string {
  const unit = system === "metric" ? "kg" : "lb";
  return `${formatNumber(range.min)} to ${formatNumber(range.max)} ${unit}`;
}

export function categoryText(a: Assessment): string {
  return a.category ? CATEGORY_LABEL[a.category] : "Adult categories do not apply";
}

/** Rows shared by the summary, the report and the printed page. */
export function resultRows(a: Assessment): Array<[label: string, value: string]> {
  const { measurements: m } = a;
  const rows: Array<[string, string]> = [
    ["BMI", formatBmi(a.bmi)],
    ["Adult category", categoryText(a)],
    ["Height", formatHeight(m.heightCm, m.system)],
    ["Weight", formatWeight(m.weightKg, m.system)],
  ];
  if (a.range) {
    rows.push(["Adult reference weight range for this height", formatRange(a.range, m.system)]);
  }
  if (m.waistCm !== null) rows.push(["Waist", formatWaist(m.waistCm, m.system)]);
  if (a.waistRatio !== null) {
    rows.push([
      "Waist-to-height ratio",
      `${formatWaistRatio(a.waistRatio)}${a.waistGuideApplies ? "" : " (arithmetic only)"}`,
    ]);
  }
  if (m.otherWeightKg !== null && a.otherWeight) {
    rows.push([
      "BMI at another weight",
      `${formatBmi(a.otherWeight.bmi)} at ${formatWeight(m.otherWeightKg, m.system)} (a calculation, not a target)`,
    ]);
  }
  rows.push(["Age", m.age === null ? "Not entered" : formatNumber(m.age)]);
  return rows;
}

/** Everything the result says in sentences, apart from the limits. */
export function explanations(a: Assessment): string[] {
  return [explainResult(a), explainWaist(a), ...a.notes].filter(Boolean);
}

export function buildSummary(a: Assessment): string {
  return [
    ...resultRows(a).map(([label, value]) => `${label}: ${value}`),
    "",
    ...explanations(a),
    ...resultLimits(a),
  ].join("\n");
}

export function buildMethod(): string {
  return [
    "How this result was calculated",
    "",
    "BMI = weight in kilograms / (height in metres x height in metres).",
    "Pounds, feet and inches are first converted exactly: 1 lb = 0.45359237 kg, 1 in = 2.54 cm.",
    "Calculations use full precision. BMI is shown to one decimal place. If that would reach the next category, it is cut (not rounded) to two decimals: 24.96 stays 24.96 and 24.999 is shown as 24.99.",
    "The category always comes from the full, unrounded BMI.",
    "",
    "Adult categories (CDC, age 20 and over): below 18.5 underweight, 18.5 to below 25 healthy weight, 25 to below 30 overweight, 30 and above obesity.",
    "If no age is entered, the result assumes an adult aged 20 or over. The calculator does not check this.",
    "Under 20 or during pregnancy, the category, reference weight range, waist-to-height ratio and weight comparison are not given.",
    "The reference weight range is every weight that gives a BMI from 18.5 to below 25 at this height. It is not a personal target.",
    "Waist-to-height ratio = waist / height, in the same unit. The NHS guide is to keep it below 0.5. It is applied only to adults with a BMI below 35 and not in pregnancy. At 35 or above the ratio is arithmetic only.",
    "",
    BMI_DISCLAIMER,
    "",
    "Sources",
    ...Object.values(SOURCES).map(({ label, href }) => `- ${label}: ${href}`),
    "",
  ].join("\n");
}

export function buildMarkdown(a: Assessment, now = new Date()): string {
  return [
    "# BMI result",
    "",
    `Created: ${now.toISOString()}`,
    "",
    ...resultRows(a).map(([label, value]) => `- **${label}:** ${value}`),
    "",
    "## What this means",
    "",
    ...explanations(a).flatMap((text) => [text, ""]),
    "## Limits of this result",
    "",
    ...resultLimits(a).map((text) => `- ${text}`),
    "",
    "This file contains personal measurements. Take care where you store or share it.",
    "",
  ].join("\n");
}

/**
 * Quotes cells and neutralises text a spreadsheet would run as a formula.
 * Numbers are left alone, so negative values would stay numeric.
 */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(rows: Array<Array<string | number | null>>): string {
  return `${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

/** How we know the adult categories are the right ones. */
const adultAgeBasis = (a: Assessment) =>
  a.notApplicable ? "not_applicable" : a.ageAssumed ? "assumed" : "age_entered";

const to2 = (value: number) => Number(value.toFixed(2));

export function buildCsv(a: Assessment, now = new Date()): string {
  const { measurements: m } = a;
  const metricRange = a.range && referenceWeightRange(m.heightCm, "metric");
  return toCsv([
    [
      "created", "weight_kg", "height_cm", "waist_cm", "age", "bmi",
      "adult_category", "adult_categories_apply", "reference_min_kg",
      "reference_max_kg", "waist_to_height_ratio", "other_weight_kg",
      "other_weight_bmi", "note",
      // New columns go last, so existing spreadsheets keep working.
      "adult_age_basis", "waist_guide_applies",
    ],
    [
      now.toISOString(), to2(m.weightKg), to2(m.heightCm),
      m.waistCm === null ? null : to2(m.waistCm), m.age, Number(formatBmi(a.bmi)),
      a.category ? CATEGORY_LABEL[a.category] : null,
      a.notApplicable ? "no" : "yes",
      metricRange?.min ?? null, metricRange?.max ?? null,
      a.waistRatio === null ? null : Number(formatWaistRatio(a.waistRatio)),
      a.otherWeight && m.otherWeightKg !== null ? to2(m.otherWeightKg) : null,
      a.otherWeight ? Number(formatBmi(a.otherWeight.bmi)) : null,
      [...(a.notApplicable ? [explainResult(a)] : []), explainWaist(a), ...a.notes, ...resultLimits(a)]
        .filter(Boolean).join(" "),
      adultAgeBasis(a),
      m.waistCm === null ? null : a.waistGuideApplies ? "yes" : "no",
    ],
  ]);
}

/**
 * Version 1 of the file format is unchanged, so files saved by earlier
 * versions of this tool still open here, and new files still open there.
 * `scope` was added later. Readers ignore properties they do not know.
 */
export function buildProjectJson(a: Assessment, now = new Date()): string {
  const { measurements: m } = a;
  return JSON.stringify(
    {
      schema: "darma.bmi-screening",
      version: 1,
      exportedAt: now.toISOString(),
      config: {
        system: m.system,
        weightKg: m.weightKg,
        heightCm: m.heightCm,
        waistCm: m.waistCm,
        targetWeightKg: m.otherWeightKg,
        age: m.age,
        pregnant: m.pregnant,
        athlete: m.highMuscle,
      },
      snapshot: {
        bmi: Number(formatBmi(a.bmi)),
        category: a.category,
        healthyRangeKg: a.range && referenceWeightRange(m.heightCm, "metric"),
        waistToHeightRatio:
          a.waistRatio === null ? null : Number(formatWaistRatio(a.waistRatio)),
        targetBmi: a.otherWeight ? Number(formatBmi(a.otherWeight.bmi)) : null,
      },
      scope: {
        adultCategoriesApply: a.notApplicable === null,
        adultAgeBasis: adultAgeBasis(a),
        waistGuideApplies: m.waistCm === null ? null : a.waistGuideApplies,
        notes: [explainWaist(a), ...a.notes].filter(Boolean),
      },
      disclaimer: [...(a.notApplicable ? [explainResult(a)] : []), ...resultLimits(a)].join(" "),
    },
    null,
    2,
  );
}

export function buildPack(a: Assessment, now = new Date()): Record<string, string> {
  return {
    "bmi-result.md": buildMarkdown(a, now),
    "bmi-result.csv": buildCsv(a, now),
    "bmi-measurements.json": buildProjectJson(a, now),
    "method-and-sources.txt": buildMethod(),
  };
}

export const IMPORT_LIMIT_BYTES = 100_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Reads a measurements file. Anything missing or out of range is refused with
 * a reason: filling gaps with defaults would show someone else's numbers as
 * their own. Unknown properties are ignored and never rendered.
 */
export function parseProject(text: string): Measurements {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\ufeff/, ""));
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (!isRecord(data) || data.schema !== "darma.bmi-screening") {
    throw new Error("This is not a Darma BMI measurements file.");
  }
  if (data.version !== 1) {
    throw new Error("This file was made by a version of the calculator that is not supported here.");
  }
  if (!isRecord(data.config)) throw new Error("This file does not contain any measurements.");
  const { config } = data;

  const number = (key: string, name: string, limits: { min: number; max: number }) => {
    const value = config[key];
    if (typeof value !== "number" || !(value >= limits.min && value <= limits.max)) {
      throw new Error(`The ${name} in this file is missing or outside the supported range.`);
    }
    return value;
  };
  const optional = (key: string, name: string, limits: { min: number; max: number }) =>
    config[key] === null || config[key] === undefined ? null : number(key, name, limits);
  const flag = (key: string) => {
    const value = config[key];
    if (value !== undefined && typeof value !== "boolean") {
      throw new Error("This file contains an answer that cannot be read.");
    }
    return value === true;
  };

  return {
    system: config.system === "imperial" ? "imperial" : "metric",
    heightCm: number("heightCm", "height", LIMITS.heightCm),
    weightKg: number("weightKg", "weight", LIMITS.weightKg),
    waistCm: optional("waistCm", "waist measurement", LIMITS.waistCm),
    otherWeightKg: optional("targetWeightKg", "other weight", LIMITS.weightKg),
    age: optional("age", "age", LIMITS.age),
    pregnant: flag("pregnant"),
    highMuscle: flag("athlete"),
  };
}
