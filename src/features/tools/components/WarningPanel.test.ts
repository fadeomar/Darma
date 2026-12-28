import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WarningPanel } from "./WarningPanel";

const styles = path.join(__dirname, "../../../styles");
const light = readFileSync(path.join(styles, "tokens.css"), "utf8");
const dark = readFileSync(path.join(styles, "themes.css"), "utf8");

type Colour = [number, number, number, number];
function token(css: string, name: string): Colour {
  const value = css.match(new RegExp(`--color-${name}:\\s*([^;]+);`))![1].trim();
  if (value.startsWith("#")) return [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16)).concat(1) as Colour;
  return value.match(/[\d.]+/g)!.map(Number) as Colour;
}
const over = (top: Colour, below: Colour): Colour => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1) as Colour;
function luminance(colour: Colour) {
  const [r, g, b] = colour.slice(0, 3).map((part) => { const c = part / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: Colour, b: Colour) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe("WarningPanel", () => {
  const severities = ["info", "success", "warning", "danger"] as const;

  it("does not fade any text", () => {
    const html = renderToStaticMarkup(createElement(WarningPanel, { messages: severities.map((severity) => ({ id: severity, severity, title: severity, message: "Details" })) }));
    expect(html).toContain("Warning");
    expect(html).not.toMatch(/opacity-/);
  });

  it.each([["light", light], ["dark", dark]])("keeps text at 4.5:1 or more in %s mode", (_mode, css) => {
    for (const severity of severities) {
      for (const surface of ["surface-base", "surface-raised", "surface-subtle", "page-bg"]) {
        const background = over(token(css, `${severity}-bg`), token(css, surface));
        expect(contrast(token(css, `${severity}-text`), background), `${severity} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
