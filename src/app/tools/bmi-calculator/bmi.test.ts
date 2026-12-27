import { describe, expect, it } from "vitest";
import {
  bmiCategory,
  calculateBmi,
  cmToFeetInches,
  formatBmi,
  formatHeight,
  formatWaistRatio,
  inchesToCm,
  kgToLb,
  lbToKg,
  obesityClass,
  referenceWeightRange,
  waistToHeightRatio,
} from "./bmi";

describe("calculateBmi", () => {
  it.each([
    [175, 70, "22.9"],
    [180, 80, "24.7"],
    [160, 50, "19.5"],
    [170, 90, "31.1"],
    [200, 74, "18.5"],
    [200, 100, "25.0"],
    [200, 120, "30.0"],
    [200, 140, "35.0"],
    [200, 160, "40.0"],
  ])("%d cm and %d kg is %s", (cm, kg, expected) => {
    expect(formatBmi(calculateBmi(kg, cm))).toBe(expected);
  });

  it("matches the CDC pounds and inches formula within its rounding", () => {
    const bmi = calculateBmi(lbToKg(154), inchesToCm(69));
    expect(formatBmi(bmi)).toBe("22.7");
    expect(Math.abs(bmi - (703 * 154) / 69 ** 2)).toBeLessThan(0.01);
  });

  it.each([[0, 175], [70, 0], [-70, 175], [Number.NaN, 175], [70, Number.POSITIVE_INFINITY]])(
    "gives no result for %d kg and %d cm",
    (kg, cm) => expect(calculateBmi(kg, cm)).toBeNaN(),
  );
});

describe("categories", () => {
  it.each([
    [18.5, "underweight", "normal"],
    [25, "normal", "overweight"],
    [30, "overweight", "obese"],
  ] as const)("changes exactly at %d", (limit, below, at) => {
    expect(bmiCategory(limit - 1e-6)).toBe(below);
    expect(bmiCategory(limit)).toBe(at);
    expect(bmiCategory(limit + 1e-6)).toBe(at);
  });

  it("changes obesity class exactly at 30, 35 and 40", () => {
    expect([29.999999, 30, 34.999999, 35, 39.999999, 40].map(obesityClass)).toEqual([null, 1, 1, 2, 2, 3]);
  });

  it("puts exact boundary weights in the right category at any height, in both unit systems", () => {
    for (let cm = 120; cm <= 220; cm += 0.5) {
      const area = (cm / 100) ** 2;
      expect(bmiCategory(calculateBmi(18.5 * area, cm))).toBe("normal");
      expect(bmiCategory(calculateBmi(25 * area, cm))).toBe("overweight");
      expect(bmiCategory(calculateBmi(lbToKg(kgToLb(30 * area)), cm))).toBe("obese");
    }
  });
});

describe("display rounding", () => {
  it("never shows a number that belongs to another category", () => {
    // Collected first: tens of thousands of separate assertions are slow enough to time out.
    const contradictions: number[] = [];
    for (let bmi = 10; bmi < 45; bmi = Number((bmi + 0.001).toFixed(3))) {
      const shown = Number(formatBmi(bmi));
      if (bmiCategory(shown) !== bmiCategory(bmi) || obesityClass(shown) !== obesityClass(bmi)) contradictions.push(bmi);
    }
    expect(contradictions).toEqual([]);
  });

  it("cuts to two decimals only next to a threshold", () => {
    expect(formatBmi(24.96)).toBe("24.96");
    expect(formatBmi(24.99)).toBe("24.99");
    expect(formatBmi(24.999)).toBe("24.99");
    expect(formatBmi(18.4999)).toBe("18.49");
    expect(formatBmi(29.9951)).toBe("29.99");
    expect(formatBmi(24.999999999)).toBe("24.99");
    expect(formatBmi(24.94)).toBe("24.9");
    expect(formatBmi(25)).toBe("25.0");
  });

  it("does the same for the waist guide at 0.5", () => {
    expect(formatWaistRatio(0.48)).toBe("0.48");
    expect(formatWaistRatio(0.497)).toBe("0.497");
    expect(formatWaistRatio(0.4999)).toBe("0.499");
    expect(formatWaistRatio(waistToHeightRatio(87.5, 175))).toBe("0.50");
  });
});

describe("referenceWeightRange", () => {
  it("prints ends that are both inside the healthy weight category", () => {
    for (let cm = 120; cm <= 220; cm += 1) {
      const metric = referenceWeightRange(cm, "metric")!;
      const imperial = referenceWeightRange(cm, "imperial")!;
      const weights = [metric.min, metric.max, lbToKg(imperial.min), lbToKg(imperial.max)];
      for (const kg of weights) expect(bmiCategory(calculateBmi(kg, cm))).toBe("normal");
      expect(bmiCategory(calculateBmi(metric.min - 0.1, cm))).toBe("underweight");
      expect(bmiCategory(calculateBmi(metric.max + 0.1, cm))).toBe("overweight");
    }
  });

  it("excludes the weight that is exactly BMI 25", () => {
    expect(referenceWeightRange(200, "metric")).toEqual({ min: 74, max: 99.9 });
    expect(referenceWeightRange(175, "metric")).toEqual({ min: 56.7, max: 76.5 });
  });
});

describe("feet and inches", () => {
  it("never shows 12 inches", () => {
    expect(formatHeight(182.8, "imperial")).toBe("6 ft 0 in");
    for (let cm = 50; cm <= 300; cm += 0.1) expect(cmToFeetInches(cm).inches).toBeLessThan(12);
  });
});
