import { load } from "cheerio";
import { describe, expect, it } from "vitest";
import catalog from "../../../../content/explorer/catalog.json";
import { renderProjectDescription } from "./projectDescription";

const published = catalog.items.filter((item) => item.reviewed && !item.deleted);
const words = (html: string) => load(html, null, false).root().text().replace(/\s+/g, "");

describe("renderProjectDescription", () => {
  it.each([
    ["scripts", '<p>Hi</p><script>alert(1)</script><style>p{}</style><iframe src="https://a.example"></iframe>', "<p>Hi</p>"],
    ["handlers and styles", '<p onclick="alert(1)" style="color:red" class="x">Hi</p>', "<p>Hi</p>"],
    ["images with handlers", '<p>Hi<img src=x onerror="alert(1)"></p>', "<p>Hi</p>"],
    ["script links", '<p><a href="java\tscript:alert(1)">Read</a> <a href="data:text/html,x">me</a></p>', "<p>Read me</p>"],
    ["nested script tags", "<p>Hi</p><scr<script>ipt>alert(1)</scr</script>ipt>", "<p>Hi</p>"],
    ["unknown wrappers", "<div><section><p>Hi <span>there</span></p></section></div>", "<p>Hi there</p>"],
  ])("removes %s", (_, input, output) => {
    const html = renderProjectDescription(input);
    expect(html.startsWith(output)).toBe(true);
    expect(html).not.toMatch(/<script|<iframe|<img|on\w+=|style=|javascript:|data:/i);
  });

  it("keeps safe links and opens them in a new tab", () => {
    expect(renderProjectDescription('<p><a href="https://example.org/a?b=1&c=2">Source</a></p>'))
      .toBe('<p><a href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer nofollow">Source</a></p>');
  });

  it("fits headings under the page's own headings without skipping a level", () => {
    expect(renderProjectDescription("<h1>A</h1><h3>B</h3><h2>C</h2>")).toBe("<h3>A</h3><h5>B</h5><h4>C</h4>");
  });

  it("wraps plain text, escapes it and handles empty values", () => {
    expect(renderProjectDescription("Dots & lines, a < b")).toBe("<p>Dots &amp; lines, a &lt; b</p>");
    expect(renderProjectDescription(null)).toBe("");
    expect(renderProjectDescription("  ")).toBe("");
  });

  it("keeps every word of every published description", () => {
    expect(published.length).toBeGreaterThan(0);
    for (const item of published) expect(words(renderProjectDescription(item.description)), item.id).toBe(words(item.description ?? ""));
  });
});
