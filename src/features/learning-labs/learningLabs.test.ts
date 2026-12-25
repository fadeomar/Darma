import { describe, expect, it } from "vitest";

import { getEditorialPages } from "@/features/editorial/catalog";
import { getLearningPaths } from "@/features/learning-paths";
import { getToolRegistry } from "@/features/tools/registry";
import { PRACTICES, previewDocument, runChecks, showFocusStyles, type Practice, type StyleReader } from "./practice";
import { delayFor, EMPTY_SEARCH, receiveAnswer } from "./searchRace";
import { ACTION_CHOICES, auditTheme, START_TOKENS, tokensToCss, type PrimitiveName } from "./tokens";
import { WALKTHROUGHS, type Walkthrough } from "./walkthroughs";

const reader = (styles: Record<string, string>): StyleReader => (selector, property) => styles[`${selector} ${property}`] ?? "";
const passes = (practice: Practice, styles: Record<string, string>) => runChecks(practice, reader(styles)).every((item) => item.passed);

describe("walkthroughs", () => {
  it.each(Object.entries(WALKTHROUGHS) as [string, Walkthrough][])("%s can be compared and says what it leaves out", (_id, item) => {
    expect(item.scenarios.length).toBeGreaterThan(1);
    expect(item.leavesOut.length).toBeGreaterThan(30);
    expect(new Set(item.scenarios.map((scenario) => scenario.id)).size).toBe(item.scenarios.length);
    for (const scenario of item.scenarios) expect(scenario.steps.length).toBeGreaterThan(2);
  });
});

describe("CSS practice", () => {
  it("accepts any CSS that gives the right grid", () => {
    const good = { ".cards display": "grid", ".cards grid-template-columns": "146px 146px", ".cards row-gap": "12px", ".cards column-gap": "12px" };
    expect(passes(PRACTICES["grid-columns"], good)).toBe(true);
    expect(passes(PRACTICES["grid-columns"], { ...good, ".cards grid-template-columns": "200px 92px" })).toBe(false);
    expect(passes(PRACTICES["grid-columns"], { ...good, ".cards grid-template-columns": "none" })).toBe(false);
  });

  it("rejects a row that cannot wrap", () => {
    const good = { ".tags display": "flex", ".tags flex-direction": "row", ".tags flex-wrap": "wrap", ".tags row-gap": "8px", ".tags column-gap": "8px" };
    expect(passes(PRACTICES["flex-wrap"], good)).toBe(true);
    expect(passes(PRACTICES["flex-wrap"], { ...good, ".tags flex-wrap": "nowrap" })).toBe(false);
  });

  it("rejects a removed or thin outline", () => {
    const good = { "button outline-style": "solid", "button outline-width": "3px", "button outline-offset": "3px" };
    expect(passes(PRACTICES["visible-focus"], good)).toBe(true);
    expect(passes(PRACTICES["visible-focus"], { ...good, "button outline-style": "none" })).toBe(false);
    expect(passes(PRACTICES["visible-focus"], { ...good, "button outline-width": "2px" })).toBe(false);
    const zoomed = { ...good, "button outline-width": "2.4px", ":source screen-pixel": "0.8" };
    expect(passes(PRACTICES["visible-focus"], zoomed)).toBe(true);
    expect(passes(PRACTICES["visible-focus"], { ...zoomed, "button outline-width": "1.6px" })).toBe(false);
  });

  it("reads focus rules without needing real focus", () => {
    expect(showFocusStyles("a:focus-visible, a:focus { x: y } a:focus-within { x: y }")).toBe("a.lab-focused, a.lab-focused { x: y } a:focus-within { x: y }");
  });

  it("checks motion against the visitor's own setting", () => {
    const css = PRACTICES["less-motion"].solution;
    const shared = { ":source text": css, ".notice display": "block", ".notice visibility": "visible" };
    const moving = { ...shared, ".notice animation-name": "slide", ".notice animation-duration": "0.4s" };
    const still = { ...shared, ".notice animation-name": "none", ".notice animation-duration": "0s" };
    expect(passes(PRACTICES["less-motion"], { ...moving, ":source reduced": "false" })).toBe(true);
    expect(passes(PRACTICES["less-motion"], { ...still, ":source reduced": "true" })).toBe(true);
    expect(passes(PRACTICES["less-motion"], { ...moving, ":source reduced": "true" })).toBe(false);
  });

  it("previews without scripts or network access", () => {
    const html = previewDocument("<p>Sample</p>");
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script|unsafe-eval|https?:/);
  });
});

describe("search race", () => {
  const send = (id: number) => ({ ...EMPTY_SEARCH, latest: id });
  it("shows the old answer last without the guard, and ignores it with the guard", () => {
    expect(delayFor("da")).toBeGreaterThan(delayFor("data") + 250);
    const afterNew = receiveAnswer(send(2), { id: 2, query: "data" }, false);
    expect(receiveAnswer(afterNew, { id: 1, query: "da" }, false).shownFor).toBe("da");
    expect(receiveAnswer(afterNew, { id: 1, query: "da" }, true).shownFor).toBe("data");
  });
});

describe("token challenge", () => {
  const solvable = (theme: "light" | "dark") => ACTION_CHOICES.some((action) => (["white", "grey-900"] as PrimitiveName[]).some((onAction) => auditTheme(theme, { action, onAction }).every((row) => row.passed)));
  it("starts broken in both themes and can be solved in both", () => {
    for (const theme of ["light", "dark"] as const) {
      expect(auditTheme(theme, START_TOKENS[theme]).every((row) => row.passed), theme).toBe(false);
      expect(solvable(theme), theme).toBe(true);
    }
  });

  it("writes CSS whose roles all point at a defined colour", () => {
    const css = tokensToCss(START_TOKENS);
    for (const [, name] of css.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(css).toContain(`${name}: #`);
  });
});

describe("links into the labs", () => {
  it("point at a real section, tool or project from every learning path", () => {
    const sections = new Set(getEditorialPages().flatMap((page) => page.sections.map((section) => `/${page.kind === "guide" ? "guides" : "comparisons"}/${page.slug}#${section.id}`)));
    const tools = new Set(getToolRegistry().list().map((tool) => tool.href));
    const links = getLearningPaths().flatMap((path) => path.stages.flatMap((stage) => stage.practice ?? []));
    expect(links.length).toBeGreaterThan(0);
    expect(links.map((link) => link.href).filter((href) => !sections.has(href) && !tools.has(href) && !href.startsWith("/elements/"))).toEqual([]);
  });

  it("use every lab, so none is left without a page", () => {
    const used = new Set(getEditorialPages().flatMap((page) => page.sections.flatMap((section) => (section.lab && "id" in section.lab ? [section.lab.id] : []))));
    const unused = [...Object.keys(WALKTHROUGHS), ...Object.keys(PRACTICES)].filter((id) => !used.has(id as never));
    // Shown in the CSS Transform Generator article.
    expect(unused).toEqual(["less-motion"]);
  });
});
