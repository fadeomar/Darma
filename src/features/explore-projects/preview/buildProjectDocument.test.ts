import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import { EMPTY_SOURCE } from "../domain/types";
import { buildProjectDocument } from "./buildProjectDocument";
import { buildProjectCsp, PROJECT_SANDBOX } from "./policy";
import { parsePreviewMessage, PREVIEW_MESSAGE_SOURCE, STORAGE_SHIM } from "./runtimeShim";

const BASE = "https://darma.test/explore-content/published/p1/2/";
const parse = (html: string) => new JSDOM(html).window.document;

describe("project isolation policy", () => {
  it("never grants a permission that would undo the sandbox", () => {
    const tokens = PROJECT_SANDBOX.split(" ");
    for (const banned of ["allow-same-origin", "allow-top-navigation", "allow-top-navigation-by-user-activation", "allow-popups", "allow-downloads", "allow-modals"]) {
      expect(tokens).not.toContain(banned);
    }
  });

  it("limits network access to the project's own files and approved libraries", () => {
    const connect = buildProjectCsp(BASE).split("; ").find((directive) => directive.startsWith("connect-src"));
    expect(connect).toContain(BASE);
    expect(connect).not.toMatch(/\shttps:(\s|$)|\*|'self'|https:\/\/darma\.test(\s|$)/);
    expect(buildProjectCsp(null)).toContain("base-uri 'none'");
    expect(buildProjectCsp(BASE, { allowScripts: false })).toContain("script-src 'none'");
  });
});

describe("buildProjectDocument", () => {
  it.each([
    ["a fragment", "<p id='x'>Hi</p>"],
    ["a full document", "<!DOCTYPE html><html lang='ar'><head><title>T</title></head><body class='b'><p id='x'>Hi</p></body></html>"],
    ["a document that opens with a decoy comment", "<!-- <head> --><!doctype html><html><body><p id='x'>Hi</p></body></html>"],
  ])("puts the policy first for %s", (_name, html) => {
    const document = parse(buildProjectDocument({ ...EMPTY_SOURCE, html }, { contentBaseUrl: BASE }));
    expect(document.querySelectorAll("head > meta")[1].getAttribute("http-equiv")).toBe("Content-Security-Policy");
    expect(document.querySelector("body #x")?.textContent).toBe("Hi");
  });

  it("keeps attributes from a full document and adds the code panes once", () => {
    const document = parse(buildProjectDocument({ html: "<!doctype html><html lang='ar'><head></head><body class='b'><i></i></body></html>", css: "i{color:red}", js: "window.a=1", scriptType: "module" }));
    expect(document.documentElement.lang).toBe("ar");
    expect(document.body.className).toBe("b");
    expect(document.querySelectorAll("style")).toHaveLength(1);
    expect(document.querySelectorAll('script[type="module"]')).toHaveLength(1);
  });

  it("does not let code close its own element early", () => {
    const document = parse(buildProjectDocument({ ...EMPTY_SOURCE, html: "<p></p>", js: 'const a = "</script><h1 id=escaped>";', css: "/* </style><h2 id=escaped> */" }));
    expect(document.querySelector("#escaped")).toBeNull();
  });

  it("only adds a base address when asked, and leaves scripts out of thumbnails", () => {
    const source = { ...EMPTY_SOURCE, html: "<p></p>", js: "boom()" };
    expect(buildProjectDocument(source, { contentBaseUrl: BASE })).not.toContain("<base");
    expect(buildProjectDocument(source, { contentBaseUrl: BASE, includeBase: true })).toContain(`<base href="${BASE}">`);
    const still = buildProjectDocument(source, { allowScripts: false });
    expect(still).not.toContain("<script");
    expect(still).toContain("script-src 'none'");
  });
});

describe("runtime shim", () => {
  it("supplies working storage where the sandbox has none", () => {
    // jsdom gives an opaque origin the same SecurityError a sandboxed frame gets.
    const { window } = new JSDOM(`<script>${STORAGE_SHIM}</script>`, { runScripts: "dangerously" });
    const result = window.eval("localStorage.setItem('a',1); localStorage.b='2'; JSON.stringify([localStorage.getItem('a'),localStorage.length,Object.keys(localStorage),localStorage.getItem('none')])");
    expect(JSON.parse(result)).toEqual(["1", 2, ["a", "b"], null]);
  });

  it("rejects messages with the wrong shape or run", () => {
    const good = { source: PREVIEW_MESSAGE_SOURCE, channel: "c1", kind: "error", text: "x".repeat(900) };
    expect(parsePreviewMessage(good, "c1")?.text).toHaveLength(500);
    expect(parsePreviewMessage(good, "c2")).toBeNull();
    expect(parsePreviewMessage({ ...good, kind: "navigate" }, "c1")).toBeNull();
    expect(parsePreviewMessage({ ...good, text: { html: "<b>" } }, "c1")).toBeNull();
    expect(parsePreviewMessage(null, "c1")).toBeNull();
  });
});
