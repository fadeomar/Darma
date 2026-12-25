import { describe, expect, it } from "vitest";
import {
  editHeightCm,
  editHeightImperial,
  editQuantity,
  emptyForm,
  formFromEarlyAnswers,
  formFromMeasurements,
  parseNumber,
  validateForm,
  type FormState,
} from "./measurements";

const metric = (cm: string, kg: string, extra: Partial<FormState> = {}): FormState => ({
  ...emptyForm(),
  height: editHeightCm(cm),
  weight: editQuantity("weight", kg, "metric"),
  ...extra,
});
const imperial = (ft: string, inches: string, lb: string): FormState => ({
  ...emptyForm("imperial"),
  height: editHeightImperial(ft, inches),
  weight: editQuantity("weight", lb, "imperial"),
});
const errorsOf = (form: FormState) => {
  const checked = validateForm(form);
  return checked.ok === false ? checked.errors : {};
};

describe("parseNumber", () => {
  it.each([
    ["70", 70], [" 70.5 ", 70.5], ["70,5", 70.5], [".5", 0.5], ["70.", 70],
    ["٧٠٫٥", 70.5], ["۱۷۵", 175], ["0", 0],
  ])("reads %j", (text, value) => expect(parseNumber(text)).toBe(value));

  it.each(["", " ", "abc", "70kg", "7 0", "1e3", "-70", "+70", "NaN", "Infinity", "0x46", "1,234.5", "1.2.3"])(
    "refuses %j",
    (text) => expect(parseNumber(text)).toBeNaN(),
  );
});

describe("validateForm", () => {
  it("asks for both measurements when empty", () => {
    expect(errorsOf(emptyForm())).toEqual({
      height: "Enter your height in centimetres.",
      weight: "Enter your weight in kilograms.",
    });
  });

  it("explains a height typed in metres", () => {
    expect(errorsOf(metric("1.75", "70")).height).toContain("1.75 m is 175 cm");
  });

  it.each(["0", "-1", "9.9", "701", "99999999", "abc", "1e2"])("refuses a weight of %j", (kg) => {
    expect(errorsOf(metric("175", kg)).weight).toBeTruthy();
  });

  it("accepts the limits themselves", () => {
    expect(validateForm(metric("50", "10")).ok).toBe(true);
    expect(validateForm(metric("300", "700")).ok).toBe(true);
  });

  it("handles missing and out-of-range feet and inches", () => {
    expect(validateForm(imperial("5", "", "154")).ok).toBe(true);
    expect(errorsOf(imperial("", "9", "154")).feet).toBe("Enter feet as well as inches.");
    expect(errorsOf(imperial("", "", "154")).feet).toBe("Enter your height in feet and inches.");
    expect(errorsOf(imperial("5.9", "", "154")).feet).toContain("whole number");
    expect(errorsOf(imperial("5", "12", "154")).inches).toContain("less than 12");
    expect(errorsOf(imperial("5", "x", "154")).inches).toContain("numbers only");
    expect(errorsOf(imperial("1", "2", "154")).feet).toContain("1 ft 8 in");
  });

  it("checks optional answers without needing them", () => {
    expect(errorsOf(metric("175", "70", { waist: editQuantity("waist", "5", "metric") })).waist).toBeTruthy();
    expect(errorsOf(metric("175", "70", { age: "0" })).age).toBeTruthy();
    expect(errorsOf(metric("175", "70", { age: "121" })).age).toBeTruthy();
    expect(validateForm(metric("175", "70", { age: "  " })).ok).toBe(true);
  });

  it("accepts the limits its own imperial messages promise", () => {
    expect(validateForm(imperial("1", "8", "23")).ok).toBe(true);
    expect(validateForm(imperial("9", "10", "1543")).ok).toBe(true);
  });
});

describe("switching units", () => {
  it("never changes the measurement, however often it happens", () => {
    let form = metric("173.3", "68.45");
    for (let i = 0; i < 50; i += 1) form = { ...form, system: i % 2 ? "metric" : "imperial" };
    expect(form.height.cm).toBe("173.3");
    expect(form.weight.metric).toBe("68.45");
    const checked = validateForm({ ...form, system: "imperial" });
    expect(checked.ok && checked.value).toMatchObject({ heightCm: 173.3, weightKg: 68.45 });
  });

  it("does not bring back old numbers when a field is emptied", () => {
    let form = metric("175", "70");
    form = { ...form, weight: editQuantity("weight", "", "metric"), system: "imperial" };
    expect(form.weight.imperial).toBe("");
    expect(errorsOf(form).weight).toBeTruthy();
  });

  it("keeps partly completed and invalid text visible", () => {
    expect(editQuantity("weight", "7x", "metric").imperial).toBe("7x");
    expect(editHeightImperial("", "9").cm).toBe("9");
    expect(errorsOf({ ...imperial("", "9", "154"), system: "metric" }).height).toBeTruthy();
  });

  it("gives equivalent text in both systems", () => {
    expect(editHeightCm("182.8")).toMatchObject({ feet: "6", inches: "0" });
    expect(editQuantity("weight", "154", "imperial").metric).toBe("69.9");
    expect(editQuantity("waist", "33", "imperial").metric).toBe("83.8");
  });
});

describe("answers given before the page is interactive", () => {
  const nothing = { text: {}, system: "metric" as const, pregnant: false, highMuscle: false };
  it("are ignored when empty and rebuilt otherwise", () => {
    expect(formFromEarlyAnswers(nothing)).toBeNull();
    expect(formFromEarlyAnswers({ ...nothing, text: { height: "175", weight: "70" } })).toEqual(metric("175", "70"));
    expect(formFromEarlyAnswers({ ...nothing, pregnant: true })?.pregnant).toBe(true);
    expect(formFromEarlyAnswers({ ...nothing, text: { height: "175" }, system: "imperial" })).toMatchObject({
      system: "imperial", height: { feet: "5", inches: "8.9" },
    });
  });
});

it("fills the form without losing precision", () => {
  const checked = validateForm(metric("175.25", "70.123", { age: "40", pregnant: true }));
  if (checked.ok === false) throw new Error("expected valid measurements");
  expect(validateForm(formFromMeasurements(checked.value))).toEqual(checked);
});
