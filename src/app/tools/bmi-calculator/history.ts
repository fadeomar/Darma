import {
  CATEGORY_LABEL,
  bmiCategory,
  formatBmi,
  formatWaistRatio,
  kgToLb,
  lbToKg,
  type BmiCategory,
  type UnitSystem,
} from "./bmi";
import { LIMITS } from "./measurements";
import { toCsv, type Assessment } from "./report";

/** Unchanged since the first release, so existing saved results still load. */
export const HISTORY_KEY = "darma:bmi-calculator:v1:history";
export const HISTORY_LIMIT = 20;

/**
 * Age, pregnancy and muscle answers are deliberately not stored. `weightKg`
 * and `waistCm` are absent from results saved by earlier versions.
 */
export type HistoryEntry = {
  id: string;
  createdAt: string;
  system: UnitSystem;
  bmi: number;
  category: BmiCategory;
  weight: number;
  weightUnit: "kg" | "lb";
  heightCm: number;
  weightKg?: number;
  waistCm?: number | null;
  waistToHeightRatio?: number | null;
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const inRange = (value: unknown, { min, max }: { min: number; max: number }) =>
  typeof value === "number" && value >= min && value <= max;
const optional = (value: unknown, limits: { min: number; max: number }) =>
  value === undefined || value === null || inRange(value, limits);

export function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.createdAt === "string" &&
    !Number.isNaN(Date.parse(entry.createdAt)) &&
    (entry.system === "metric" || entry.system === "imperial") &&
    inRange(entry.bmi, { min: 0.01, max: 10_000 }) &&
    typeof entry.weight === "number" &&
    (entry.weightUnit === "kg" || entry.weightUnit === "lb") &&
    typeof entry.heightCm === "number" &&
    optional(entry.weightKg, LIMITS.weightKg) &&
    optional(entry.waistCm, LIMITS.waistCm) &&
    optional(entry.waistToHeightRatio, { min: 0, max: 10 })
  );
}

/** Damaged or blocked storage reads as "nothing saved" instead of crashing. */
export function readHistory(store?: Store): HistoryEntry[] {
  try {
    const data: unknown = JSON.parse((store ?? window.localStorage).getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(data) ? data.filter(isHistoryEntry).slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses, for example when storage is full. */
export function writeHistory(entries: HistoryEntry[], store?: Store): boolean {
  try {
    const target = store ?? window.localStorage;
    if (entries.length) {
      target.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
    } else {
      target.removeItem(HISTORY_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function entryWeightKg(entry: HistoryEntry): number {
  return entry.weightKg ?? (entry.weightUnit === "lb" ? lbToKg(entry.weight) : entry.weight);
}

export function toHistoryEntry(a: Assessment, now = new Date()): HistoryEntry | null {
  if (!a.category) return null;
  const { system, weightKg, heightCm, waistCm } = a.measurements;
  const metric = system === "metric";
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: now.toISOString(),
    system,
    bmi: a.bmi,
    category: a.category,
    weight: Number((metric ? weightKg : kgToLb(weightKg)).toFixed(1)),
    weightUnit: metric ? "kg" : "lb",
    heightCm,
    weightKg,
    waistCm,
    waistToHeightRatio: a.waistRatio,
  };
}

/** The same measurements saved again on the same day count as a duplicate. */
export function isDuplicate(entries: HistoryEntry[], entry: HistoryEntry): boolean {
  const day = new Date(entry.createdAt).toDateString();
  return entries.some(
    (saved) =>
      new Date(saved.createdAt).toDateString() === day &&
      Math.abs(saved.heightCm - entry.heightCm) < 0.01 &&
      Math.abs(entryWeightKg(saved) - entryWeightKg(entry)) < 0.01 &&
      (saved.waistCm ?? null) === (entry.waistCm ?? null),
  );
}

/** The label comes from the saved BMI, never from stored text. */
export function entryCategory(entry: HistoryEntry): string {
  const category = bmiCategory(entry.bmi);
  return category ? CATEGORY_LABEL[category] : "";
}

export function historyToCsv(entries: HistoryEntry[]): string {
  return toCsv([
    ["date", "bmi", "adult_category", "weight", "weight_unit", "height_cm", "waist_to_height_ratio", "note"],
    ...entries.map((entry) => [
      entry.createdAt,
      Number(formatBmi(entry.bmi)),
      entryCategory(entry),
      entry.weight,
      entry.weightUnit,
      Number(entry.heightCm.toFixed(1)),
      typeof entry.waistToHeightRatio === "number"
        ? Number(formatWaistRatio(entry.waistToHeightRatio))
        : null,
      "Adult categories assume age 20 or over. Age is not stored with saved results.",
    ]),
  ]);
}
