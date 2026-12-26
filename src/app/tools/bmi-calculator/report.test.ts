import { describe, expect, it } from "vitest";
import type { Measurements } from "./measurements";
import {
  AGE_ASSUMPTION,
  BMI_DISCLAIMER,
  assess,
  buildCsv,
  buildMarkdown,
  buildMethod,
  buildPack,
  buildProjectJson,
  buildSummary,
  csvCell,
  explainResult,
  explainWaist,
  parseProject,
} from "./report";

const base: Measurements = {
  system: "metric",
  heightCm: 175,
  weightKg: 70,
  waistCm: null,
  otherWeightKg: null,
  age: null,
  pregnant: false,
  highMuscle: false,
};
const now = new Date("2026-12-25T10:00:00.000Z");
const file = (config: unknown, extra = {}) =>
  JSON.stringify({ schema: "darma.bmi-screening", version: 1, config, ...extra });

describe("when adult categories apply", () => {
  it.each([[null, "normal"], [20, "normal"], [19.9, null], [19, null], [18, null], [12, null]])(
    "age %s gives category %s",
    (age, category) => expect(assess({ ...base, age }).category).toBe(category),
  );

  it.each([{ pregnant: true }, { age: 15 }, { pregnant: true, age: 15 }])(
    "withholds every adult interpretation for %o",
    (context) => {
      const a = assess({ ...base, waistCm: 90, otherWeightKg: 60, ...context });
      expect(a).toMatchObject({ category: null, range: null, waistRatio: null, otherWeight: null, waistGuideApplies: false, ageAssumed: false });
      for (const text of [buildSummary(a), buildMarkdown(a, now), buildCsv(a, now), buildProjectJson(a, now)]) {
        expect(text).not.toMatch(/healthy weight|overweight|underweight|obesity|"normal"/i);
        // 90 / 175 is 0.51. The number must not appear anywhere without its adult meaning.
        expect(text).not.toContain("0.51");
        expect(text).toContain("Waist-to-height ratio is not calculated here");
        expect(text).toContain(explainResult(a));
        expect(text).toContain("The other weight is not compared");
      }
    },
  );

  it("adds notes for muscle, older age and unlikely results only when relevant", () => {
    expect(assess(base).notes).toEqual([]);
    expect(assess({ ...base, highMuscle: true }).notes[0]).toContain("muscle");
    expect(assess({ ...base, age: 64 }).notes).toEqual([]);
    expect(assess({ ...base, age: 65 }).notes[0]).toContain("65");
    expect(assess({ ...base, weightKg: 300 }).notes[0]).toContain("Check your measurements");
  });

  it("applies the waist guide only below BMI 35", () => {
    expect(explainWaist(assess({ ...base, waistCm: 87 }))).toContain("less than half");
    expect(explainWaist(assess({ ...base, waistCm: 87.5 }))).toContain("half your height or more");
    expect(explainWaist(assess({ ...base, heightCm: 200, weightKg: 140, waistCm: 110 }))).toContain("not applied");
  });

  it("uses neutral wording", () => {
    for (const weightKg of [45, 70, 85, 100, 115, 140]) {
      expect(explainResult(assess({ ...base, weightKg }))).not.toMatch(/should|must|unhealthy|normal|ideal|risk|lose|gain/i);
    }
  });
});

describe("limits in every export", () => {
  const exportsOf = (a: ReturnType<typeof assess>) => [buildSummary(a), buildMarkdown(a, now), buildCsv(a, now), buildProjectJson(a, now)];

  it("says when adult age is only assumed", () => {
    for (const text of exportsOf(assess(base))) expect(text).toContain(AGE_ASSUMPTION);
    for (const text of exportsOf(assess({ ...base, age: 30 }))) expect(text).not.toContain(AGE_ASSUMPTION);
    expect(buildCsv(assess(base), now)).toMatch(/,assumed,\r\n$/);
    expect(buildCsv(assess({ ...base, age: 30, waistCm: 84 }), now)).toMatch(/,age_entered,yes\r\n$/);
    expect(JSON.parse(buildProjectJson(assess(base), now)).scope.adultAgeBasis).toBe("assumed");
    expect(buildMethod()).toContain("If no age is entered");
  });

  it("stops applying the waist guide at exactly BMI 35", () => {
    const at = (weightKg: number) => assess({ ...base, heightCm: 200, weightKg, waistCm: 110 });
    expect(at(139.999)).toMatchObject({ waistGuideApplies: true });
    expect(at(140)).toMatchObject({ bmi: 35, waistGuideApplies: false });
    for (const text of exportsOf(at(140))) expect(text).toContain("arithmetic only");
    for (const text of [...exportsOf(at(140)), buildMethod()]) expect(text).not.toMatch(/over 35|under 35/i);
  });
});

describe("exports", () => {
  const a = assess({ ...base, waistCm: 84, otherWeightKg: 76, age: 30 });

  it("matches the result on screen", () => {
    expect(buildSummary(a)).toContain("BMI: 22.9\nAdult category: Healthy weight\nHeight: 175 cm\nWeight: 70 kg");
    expect(buildMarkdown(a, now)).toContain("- **Adult reference weight range for this height:** 56.7 to 76.5 kg");
    const [header, row] = buildCsv(a, now).trim().split("\r\n");
    expect(header.split(",")).toHaveLength(16);
    expect(row).toMatch(/^2026-12-25T10:00:00\.000Z,70,175,84,30,22\.9,Healthy weight,yes,56\.7,76\.5,0\.48,76,24\.8,/);
  });

  it("keeps the units the person chose", () => {
    const text = buildSummary(assess({ ...base, system: "imperial" }));
    expect(text).toContain("Height: 5 ft 8.9 in");
    expect(text).toContain("Weight: 154.3 lb");
  });

  it("does not contradict the category near a threshold", () => {
    const edge = assess({ ...base, heightCm: 200, weightKg: 99.85 });
    expect(buildSummary(edge)).toContain("BMI: 24.96\nAdult category: Healthy weight");
    expect(JSON.parse(buildProjectJson(edge, now)).snapshot).toMatchObject({ bmi: 24.96, category: "normal" });
  });

  it("puts limits and sources in the pack, and no developer wording", () => {
    const pack = buildPack(a, now);
    expect(Object.keys(pack)).toHaveLength(4);
    expect(pack["bmi-result.md"]).toContain(BMI_DISCLAIMER);
    expect(pack["method-and-sources.txt"]).toContain("https://www.cdc.gov/");
    expect(Object.values(pack).join("\n")).not.toMatch(/phase \d|screening ready|applicability|audit|undefined|\bnan\b/i);
  });

  it("stops spreadsheet formulas", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell('+a,"b"')).toBe('"\'+a,""b"""');
    expect(csvCell(-1)).toBe("-1");
  });
});

describe("opening a file", () => {
  it("restores exactly what was exported", () => {
    const m: Measurements = { ...base, system: "imperial", weightKg: 69.853225, waistCm: 80.5, age: 33, highMuscle: true };
    expect(parseProject(buildProjectJson(assess(m), now))).toEqual(m);
  });

  it("opens a file made by the previous version", () => {
    expect(parseProject(file({
      system: "metric", weightKg: 70, heightCm: 175, waistCm: 84,
      targetWeightKg: 76, age: 28, pregnant: false, athlete: true,
    }, { exportedAt: "2026-07-14T10:00:00.000Z", snapshot: {}, disclaimer: "..." }))).toEqual({
      system: "metric", weightKg: 70, heightCm: 175, waistCm: 84,
      otherWeightKg: 76, age: 28, pregnant: false, highMuscle: true,
    });
  });

  it.each([
    ["not json", "not valid JSON"],
    ["[]", "not a Darma"],
    ['"text"', "not a Darma"],
    [JSON.stringify({ schema: "other", version: 1 }), "not a Darma"],
    [file({}, { version: 2 }), "not supported"],
    [file(null), "does not contain any"],
    [file({ heightCm: 175 }), "weight in this file is missing"],
    [file({ weightKg: 70 }), "height in this file is missing"],
    [file({ weightKg: "70", heightCm: 175 }), "weight in this file"],
    [file({ weightKg: 1e9, heightCm: 175 }), "outside the supported range"],
    [file({ weightKg: 70, heightCm: 175, waistCm: "<img src=x onerror=alert(1)>" }), "waist"],
    [file({ weightKg: 70, heightCm: 175, age: -1 }), "age"],
    [file({ weightKg: 70, heightCm: 175, pregnant: "yes" }), "cannot be read"],
  ])("refuses %s", (text, message) => expect(() => parseProject(text)).toThrow(message));

  it("ignores unexpected properties", () => {
    const text = `{"schema":"darma.bmi-screening","version":1,"config":{"weightKg":70,"heightCm":175,"note":"<script>","__proto__":{"pregnant":true}}}`;
    const parsed = parseProject(text);
    expect(parsed).toEqual(base);
    expect(({} as Record<string, unknown>).pregnant).toBeUndefined();
  });
});
