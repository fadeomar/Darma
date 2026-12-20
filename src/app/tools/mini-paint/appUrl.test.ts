import { describe, expect, it } from "vitest";
import { isStandaloneToolRoute } from "@/components/layout/standaloneToolRoute";
import { existsSync } from "node:fs";
describe("miniPaint standalone document", () => {
  it("ships the editor assets", () => {
    for (const file of ["index.html", "runtime-config.js", "dist/bundle.js", "src/js/libs/gifjs/gif.worker.js"]) expect(existsSync("public/minipaint/" + file)).toBe(true);
  });
  it("removes site chrome only on the editor route", () => {
    expect(isStandaloneToolRoute("/tools/mini-paint")).toBe(true);
    expect(isStandaloneToolRoute("/tools/mini-paint/")).toBe(true);
    expect(isStandaloneToolRoute("/tools")).toBe(false);
  });
});
