// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { validateStaticSvg } from "./staticSvg";

const NS = 'xmlns="http://www.w3.org/2000/svg"';

describe("validateStaticSvg", () => {
  it("accepts the version attributes that most design tools write", () => {
    expect(validateStaticSvg(`<svg ${NS} version="1.1" baseProfile="full" viewBox="0 0 4 4"><path d="M0 0h4"/></svg>`)).toContain("<path");
  });

  it("accepts the inline styles Figma writes for masks and blend modes", () => {
    const svg = `<svg ${NS} viewBox="0 0 4 4"><mask id="m" style="mask-type:luminance"><rect width="4" height="4" fill="#fff"/></mask><g mask="url(#m)" style="mix-blend-mode:multiply"><rect width="4" height="4"/></g></svg>`;
    expect(validateStaticSvg(svg)).toContain("mix-blend-mode:multiply");
  });

  it("drops Inkscape editor data and keeps the artwork", () => {
    const svg = `<svg ${NS} xmlns:svg="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" inkscape:version="1.3" sodipodi:docname="a.svg" viewBox="0 0 4 4"><sodipodi:namedview id="base" inkscape:zoom="1"/><g inkscape:label="Layer 1" inkscape:groupmode="layer"><path d="M0 0h4" sodipodi:nodetypes="cc"/></g></svg>`;
    const cleaned = validateStaticSvg(svg);
    expect(cleaned).toContain('d="M0 0h4"');
    expect(cleaned).not.toMatch(/inkscape|sodipodi/);
  });

  it.each([
    ["scripts", `<svg ${NS}><script>alert(1)</script></svg>`],
    ["event handlers", `<svg ${NS} onload="alert(1)"/>`],
    ["remote links", `<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="https://example.com/a.svg#b"/></svg>`],
    ["remote paint", `<svg ${NS}><rect fill="url(https://example.com/a)"/></svg>`],
    ["remote inline styles", `<svg ${NS}><rect style="fill:url(//example.com/a)"/></svg>`],
    ["embedded HTML", `<svg ${NS}><foreignObject><p xmlns="http://www.w3.org/1999/xhtml">x</p></foreignObject></svg>`],
    ["entities", `<!DOCTYPE svg [<!ENTITY a "b">]><svg ${NS}/>`],
  ])("rejects %s", (_label, svg) => {
    expect(() => validateStaticSvg(svg)).toThrow();
  });
});
