import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES } from "./storage";

const css = readFileSync(path.join(__dirname, "pomodoro.css"), "utf8");

/** The colours a card ends up with, applying the rules in the order the browser would. */
function colours(theme: string, dark: boolean): Record<string, string> {
  const result: Record<string, string> = {};
  const matching = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) =>
    selectors.replace(/\/\*[\s\S]*?\*\//g, "").split(",").map((selector) => selector.trim()).filter((selector) => {
      const target = /^(:root\[data-mode="dark"\] )?\.pomo(?:\[data-pomo-theme="(\w+)"\])?$/.exec(selector);
      return target && (!target[1] || dark) && (!target[2] || target[2] === theme);
    }).map((selector) => ({ weight: (selector.match(/\[|:|\./g) ?? []).length, body })));
  matching.map((rule, order) => ({ ...rule, order })).sort((a, b) => a.weight - b.weight || a.order - b.order)
    .forEach(({ body }) => { for (const [, name, value] of body.matchAll(/--pomo-([\w-]+):\s*(#[0-9a-f]{6})/g)) result[name] = value; });
  return result;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(THEMES.flatMap((theme) => [[theme, "light"], [theme, "dark"]]))("%s theme, %s", (theme, mode) => {
  const c = colours(theme, mode === "dark");
  it("keeps text readable and controls visible in every phase", () => {
    for (const surface of [c.top, c.bottom, c.control]) {
      expect(contrast(c.ink, surface)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.muted, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.line, surface)).toBeGreaterThanOrEqual(3);
      for (const phase of [c.focus, c.short, c.long]) expect(contrast(phase, surface)).toBeGreaterThanOrEqual(4.5);
    }
    for (const phase of [c.focus, c.short, c.long]) expect(contrast(c["on-accent"], phase)).toBeGreaterThanOrEqual(4.5);
  });
});
