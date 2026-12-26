// Pure BMI maths. Everything here works in kilograms and centimetres at full
// precision. Rounding happens only when a value is formatted for display.

export type UnitSystem = "metric" | "imperial";

/** Stable keys, also used in saved results and exported files. */
export type BmiCategory = "underweight" | "normal" | "overweight" | "obese";

export type WeightRange = { min: number; max: number };

const KG_PER_LB = 0.45359237;
const CM_PER_INCH = 2.54;

export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const inchesToCm = (inches: number) => inches * CM_PER_INCH;
export const cmToInches = (cm: number) => cm / CM_PER_INCH;

function isPositive(value: number) {
  return Number.isFinite(value) && value > 0;
}

/**
 * Weight in kilograms divided by height in metres squared.
 *
 * Imperial input is converted with the exact SI definitions above, not the
 * rounded factor 703, so the same body gives the same BMI in either system.
 * The last step removes binary floating point noise (about 1e-15), which could
 * otherwise put an exact boundary such as 30 in the wrong category.
 */
export function calculateBmi(weightKg: number, heightCm: number): number {
  if (!isPositive(weightKg) || !isPositive(heightCm)) return Number.NaN;
  const metres = heightCm / 100;
  return Math.round((weightKg / (metres * metres)) * 1e9) / 1e9;
}

/** CDC adult categories. Each upper limit is exclusive. */
export const BMI_CATEGORIES: ReadonlyArray<{
  id: BmiCategory;
  label: string;
  min: number;
  max: number;
  range: string;
}> = [
  { id: "underweight", label: "Underweight", min: 0, max: 18.5, range: "Below 18.5" },
  { id: "normal", label: "Healthy weight", min: 18.5, max: 25, range: "18.5 to below 25" },
  { id: "overweight", label: "Overweight", min: 25, max: 30, range: "25 to below 30" },
  { id: "obese", label: "Obesity", min: 30, max: Number.POSITIVE_INFINITY, range: "30 and above" },
];

export const CATEGORY_LABEL = Object.fromEntries(
  BMI_CATEGORIES.map(({ id, label }) => [id, label]),
) as Record<BmiCategory, string>;

export function bmiCategory(bmi: number): BmiCategory | null {
  if (!isPositive(bmi)) return null;
  return BMI_CATEGORIES.find(({ max }) => bmi < max)?.id ?? null;
}

export function obesityClass(bmi: number): 1 | 2 | 3 | null {
  if (!Number.isFinite(bmi) || bmi < 30) return null;
  if (bmi < 35) return 1;
  return bmi < 40 ? 2 : 3;
}

/**
 * One decimal place, as public health calculators show it. A value just under
 * a threshold would round up into the next category (24.96 to "25.0" while
 * still "Healthy weight"), so those are cut, not rounded, to two decimals.
 * Rounding to two would have the same problem: 24.999 would become "25.00".
 */
export function formatBmi(bmi: number): string {
  if (!Number.isFinite(bmi)) return "";
  const rounded = bmi.toFixed(1);
  const crosses = [18.5, 25, 30, 35, 40].some(
    (limit) => bmi < limit && Number(rounded) >= limit,
  );
  return crosses ? (Math.floor(bmi * 100 + 1e-8) / 100).toFixed(2) : rounded;
}

/**
 * Weights that give a BMI from 18.5 to below 25, in the display unit and
 * rounded inwards to 0.1, so both printed ends fall inside the category.
 */
export function referenceWeightRange(
  heightCm: number,
  system: UnitSystem,
): WeightRange | null {
  if (!isPositive(heightCm)) return null;
  const area = (heightCm / 100) ** 2;
  const toUnit = system === "metric" ? (kg: number) => kg : kgToLb;
  const lower = toUnit(18.5 * area) * 10;
  const upper = toUnit(25 * area) * 10;
  return {
    min: Math.ceil(lower - 1e-6) / 10,
    max: (Math.ceil(upper - 1e-6) - 1) / 10,
  };
}

export function waistToHeightRatio(waistCm: number, heightCm: number): number {
  if (!isPositive(waistCm) || !isPositive(heightCm)) return Number.NaN;
  return Math.round((waistCm / heightCm) * 1e9) / 1e9;
}

/** Two decimals, cut rather than rounded when rounding would reach 0.50. */
export function formatWaistRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return "";
  const rounded = ratio.toFixed(2);
  return ratio < 0.5 && Number(rounded) >= 0.5
    ? (Math.floor(ratio * 1000 + 1e-8) / 1000).toFixed(3)
    : rounded;
}

/** Drops trailing zeros: 70.0 becomes "70". */
export function formatNumber(value: number, digits = 1): string {
  return Number.isFinite(value) ? String(Number(value.toFixed(digits))) : "";
}

/** Rounds to 0.1 inch before splitting, so 182.8 cm is 6 ft 0 in, not 5 ft 12 in. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const tenths = Math.round(cmToInches(cm) * 10);
  return { feet: Math.floor(tenths / 120), inches: (tenths % 120) / 10 };
}

export function formatWeight(kg: number, system: UnitSystem): string {
  return system === "metric"
    ? `${formatNumber(kg, 2)} kg`
    : `${formatNumber(kgToLb(kg))} lb`;
}

export function formatHeight(cm: number, system: UnitSystem): string {
  if (system === "metric") return `${formatNumber(cm, 2)} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet} ft ${formatNumber(inches)} in`;
}

export function formatWaist(cm: number, system: UnitSystem): string {
  return system === "metric"
    ? `${formatNumber(cm, 2)} cm`
    : `${formatNumber(cmToInches(cm))} in`;
}
