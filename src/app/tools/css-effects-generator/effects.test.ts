import { describe, expect, it } from "vitest";
import { buildCss, cleanValues, EFFECTS, getEffect, initialValues } from "./effects";

const css = (id: string, changes = {}) => { const effect = getEffect(id); return buildCss(effect, { ...initialValues(effect), ...changes }, ".demo"); };

describe("CSS effects", () => {
  it.each(EFFECTS.map((effect) => [effect.id] as const))("%s writes balanced CSS for every choice", (id) => {
    const effect = getEffect(id);
    const choices = effect.controls.flatMap((control) => control.type === "choice" ? control.options.map(([value]) => ({ [control.key]: value })) : []);
    for (const change of [{}, ...choices]) {
      const text = css(id, change);
      expect(text).toContain(".demo");
      expect((text.match(/{/g) ?? []).length).toBe((text.match(/}/g) ?? []).length);
      expect(text).not.toMatch(/undefined|NaN|\[object/);
    }
    expect(effect.html("demo")).toContain('class="demo"');
  });

  it("never lets a typed value add other CSS", () => {
    for (const effect of EFFECTS) {
      const attack = Object.fromEntries(effect.controls.map((control) => [control.key, "red;} body{display:none} </style><script>"]));
      expect(cleanValues(effect, attack)).toEqual(initialValues(effect));
    }
  });

  it("keeps numbers in range", () => {
    expect(css("border", { width: 9999 })).toContain("border: 20px");
    expect(css("border", { width: -5 })).toContain("border: 1px");
  });

  it("makes real noise and joins the tiles", () => {
    expect(css("noise")).toContain("feTurbulence");
    expect(css("noise")).toContain("stitchTiles='stitch'");
    expect(css("noise")).not.toMatch(/url\("[^"]*[#<>][^"]*"\)/);
  });

  it("starts and ends each wave at the same height, so it repeats", () => {
    expect(css("wave", { height: 100, length: 400 })).toMatch(/M0 50Q100 [\d.]+ 200 50T400 50V100H0Z/);
  });

  it("respects reduced motion and forced colours", () => {
    expect(css("transition")).toContain("prefers-reduced-motion: reduce");
    expect(css("transition")).toContain(":focus-visible");
    expect(css("wave")).toContain("prefers-reduced-motion: no-preference");
    expect(css("text", { style: "gradient" })).toContain("forced-colors: active");
  });
});
