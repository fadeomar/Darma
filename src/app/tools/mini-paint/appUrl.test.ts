import { describe, expect, it } from "vitest";
import { isSeparateEditorOrigin, resolveMiniPaintAppUrl } from "./appUrl";
import { isStandaloneToolRoute } from "@/components/layout/standaloneToolRoute";

describe("miniPaint standalone document", () => {
  it("uses an isolated local origin only in development", () => {
    expect(resolveMiniPaintAppUrl(undefined, true)).toBe("http://127.0.0.1:4174/index.html");
    expect(resolveMiniPaintAppUrl(undefined, false)).toBeNull();
  });
  it("requires HTTPS outside loopback development and rejects credentials or URL parameters", () => {
    expect(resolveMiniPaintAppUrl("https://editor.example/index.html", false)).toBe("https://editor.example/index.html");
    for (const value of ["http://editor.example/", "http://127.0.0.1:4174/", "javascript:alert(1)", "https://user@example.com/", "https://example.com/?key=x", "https://example.com/#x"]) {
      expect(resolveMiniPaintAppUrl(value, false)).toBeNull();
    }
  });
  it("rejects the actual parent origin, but allows a separate port or host", () => {
    expect(isSeparateEditorOrigin("https://darma.example/editor", "https://darma.example")).toBe(false);
    expect(isSeparateEditorOrigin("http://127.0.0.1:4174/index.html", "http://127.0.0.1:3000")).toBe(true);
    expect(isSeparateEditorOrigin("https://editor.example/index.html", "https://darma.example")).toBe(true);
  });
  it("removes site chrome from this exact route only", () => {
    expect(isStandaloneToolRoute("/tools/mini-paint")).toBe(true);
    expect(isStandaloneToolRoute("/tools/mini-paint/")).toBe(true);
    for (const path of [null, "/tools", "/tools/paint-canvas", "/tools/mini-paint-other", "/tools/mini-paint/help"]) {
      expect(isStandaloneToolRoute(path)).toBe(false);
    }
  });
});
