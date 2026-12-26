import DOMPurify from "dompurify";
import { expect, it } from "vitest";
import { sanitizeRenderedHtml } from "./markdown";

it("never returns live markup on the server, where DOMPurify has no DOM to work with", () => {
  expect(typeof window).toBe("undefined");
  expect(DOMPurify.isSupported).toBe(false);
  expect(sanitizeRenderedHtml("<img src=x onerror=alert(1)>")).toBe("&lt;img src=x onerror=alert(1)&gt;");
});
