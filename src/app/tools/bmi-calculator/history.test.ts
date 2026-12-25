import { describe, expect, it } from "vitest";
import {
  HISTORY_KEY,
  entryWeightKg,
  historyToCsv,
  isDuplicate,
  readHistory,
  toHistoryEntry,
  writeHistory,
  type HistoryEntry,
} from "./history";
import { assess } from "./report";

function memoryStore(initial?: string) {
  const data = new Map(initial === undefined ? [] : [[HISTORY_KEY, initial]]);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}
const measurements = {
  system: "metric" as const, heightCm: 175, weightKg: 70.25, waistCm: 84,
  otherWeightKg: 60, age: 41, pregnant: false, highMuscle: true,
};
const entry = (now = new Date(2026, 11, 25, 9)) => toHistoryEntry(assess(measurements), now)!;
/** Shape written by the first release. */
const legacy = {
  id: "1", createdAt: "2026-07-01T00:00:00.000Z", system: "imperial", bmi: 22.8, category: "normal",
  weight: 154.3, weightUnit: "lb", heightCm: 175, waistToHeightRatio: null, targetBmi: 23,
};

describe("saved results", () => {
  it("saves, reads back and removes", () => {
    const store = memoryStore();
    expect(readHistory(store)).toEqual([]);
    expect(writeHistory([entry()], store)).toBe(true);
    expect(readHistory(store)).toHaveLength(1);
    writeHistory([], store);
    expect(store.data.size).toBe(0);
  });

  it("does not store age, pregnancy, muscle or the comparison weight", () => {
    expect(Object.keys(entry()).join()).not.toMatch(/age|pregnan|muscle|athlete|other|target/i);
  });

  it("does not save a result that has no adult category", () => {
    expect(toHistoryEntry(assess({ ...measurements, pregnant: true }))).toBeNull();
  });

  it("still reads results from the first release", () => {
    const [saved] = readHistory(memoryStore(JSON.stringify([legacy])));
    expect(entryWeightKg(saved)).toBeCloseTo(69.99, 2);
  });

  it.each(["{", "null", '"x"', "{}", JSON.stringify([null, 1, { ...legacy, createdAt: "nope" }, { ...legacy, bmi: "22" }])])(
    "survives damaged storage: %s",
    (raw) => expect(readHistory(memoryStore(raw))).toEqual([]),
  );

  it("reports blocked or full storage instead of throwing", () => {
    const blocked = {
      getItem: () => { throw new Error("SecurityError"); },
      setItem: () => { throw new Error("QuotaExceededError"); },
      removeItem: () => { throw new Error("SecurityError"); },
    };
    expect(readHistory(blocked)).toEqual([]);
    expect(writeHistory([entry()], blocked)).toBe(false);
  });

  it("keeps the latest 20", () => {
    const store = memoryStore();
    writeHistory(Array.from({ length: 25 }, () => entry()), store);
    expect(readHistory(store)).toHaveLength(20);
  });

  it("spots the same result on the same day only", () => {
    expect(isDuplicate([entry()], entry(new Date(2026, 11, 25, 18)))).toBe(true);
    expect(isDuplicate([entry()], entry(new Date(2026, 11, 26, 9)))).toBe(false);
    expect(isDuplicate([entry()], { ...entry(), weightKg: 71 })).toBe(false);
  });

  it("exports a list without internal category names", () => {
    const csv = historyToCsv([legacy as HistoryEntry]);
    expect(csv).toContain("2026-07-01T00:00:00.000Z,22.8,Healthy weight,154.3,lb,175,");
    expect(csv).not.toContain("normal");
  });
});
