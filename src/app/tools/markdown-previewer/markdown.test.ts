// @vitest-environment jsdom
import DOMPurify from "dompurify";
import { afterEach, describe, expect, it } from "vitest";
import {
  analyzeMarkdown,
  embedMarkdownPreviewHtml,
  buildMarkdownProductionChecks,
  buildStandaloneHtml,
  extractMarkdownHeadings,
  renderEmbeddedPreviewHtml,
  renderMarkdownToHtml,
  sanitizeRenderedHtml,
} from "./markdown";
import { DEFAULT_MARKDOWN_OPTIONS, MARKDOWN_PRESETS } from "./presets";

describe("Markdown previewer", () => {
  it("renders headings, task lists, and safe links", () => {
    const result = renderMarkdownToHtml(
      "# Hello\n\n- [x] Done\n\n[Docs](https://example.org)",
      DEFAULT_MARKDOWN_OPTIONS,
    );

    expect(result.sanitizedHtml).toContain('id="hello"');
    expect(result.sanitizedHtml).toContain('type="checkbox"');
    expect(result.sanitizedHtml).toContain('rel="noopener noreferrer"');
  });

  it("creates stable unique heading slugs", () => {
    const headings = extractMarkdownHeadings("# Title\n## Setup\n## Setup");
    expect(headings.map((heading) => heading.slug)).toEqual(["title", "setup", "setup-2"]);
  });

  it("flags unclosed fences and unsafe links", () => {
    const checks = buildMarkdownProductionChecks(
      "# Security notes\n\n[Bad](javascript:alert(1))\n\n```js\nconst ready = true;",
    );

    expect(checks).toContainEqual(expect.objectContaining({ id: "fences", severity: "danger" }));
    expect(checks).toContainEqual(expect.objectContaining({ id: "unsafe-links", severity: "danger" }));
  });

  it("keeps every practical preset renderable", () => {
    for (const preset of MARKDOWN_PRESETS) {
      const analysis = analyzeMarkdown(preset.content);
      const result = renderMarkdownToHtml(preset.content, DEFAULT_MARKDOWN_OPTIONS);

      expect(analysis.stats.words).toBeGreaterThan(10);
      expect(analysis.stats.headings).toBeGreaterThan(0);
      expect(result.sanitizedHtml.length).toBeGreaterThan(50);
    }
  });

  it("demotes headings only in the embedded tool preview", () => {
    const html = '<h1 id="hello">Hello</h1><h2 id="next">Next</h2>';
    expect(embedMarkdownPreviewHtml(html)).toBe('<h2 data-preview-heading="1" id="hello">Hello</h2><h3 data-preview-heading="2" id="next">Next</h3>');
    expect(buildStandaloneHtml(html, "Hello")).toContain('<h1 id="hello">Hello</h1>');
  });

  it("builds a complete standalone HTML document", () => {
    const html = buildStandaloneHtml("<h1>Hello</h1>", "Hello");
    expect(html).toMatch(/^<!doctype html>/);
    expect(html).toContain('<meta name="viewport"');
    expect(html).toContain("<main>");
  });
});

/** Reads the HTML back the way the page does, then lists anything that could run. */
function findActiveContent(html: string): string[] {
  const host = document.createElement("div");
  host.innerHTML = html;
  return [...host.querySelectorAll("*")].flatMap((element) => [
    ...(/^(script|iframe|object|embed|style|svg|math|template|noscript)$/i.test(element.localName) ? [element.localName] : []),
    ...[...element.attributes]
      .filter(({ name, value }) => /^on/i.test(name) || name === "srcdoc" || /^(javascript|vbscript):/i.test(value.replace(/[\u0000-\u0020]/g, "")))
      .map(({ name }) => `${element.localName}[${name}]`),
  ]);
}

describe("Markdown previewer sanitizing", () => {
  it("runs against the real sanitizer, not the unsupported-browser path", () => {
    expect(DOMPurify.isSupported).toBe(true);
  });

  it.each([
    ["script tag", "<script>alert(1)</script>"],
    ["script tag split by nesting", "<scr<script></script>ipt><script>alert(1)</script>"],
    ["image error handler", "<img src=x onerror=alert(1)>"],
    ["mixed-case handler", '<p OnMouseOver="alert(1)">x</p>'],
    ["handler after a slash", '<img src="x"/onerror=alert(1)>'],
    ["javascript link", '<a href="javascript:alert(1)">x</a>'],
    ["javascript link with an encoded tab", '<a href="java&#9;script:alert(1)">x</a>'],
    ["javascript link with a leading control character", '<a href="&#1;javascript:alert(1)">x</a>'],
    ["javascript form action", '<form action="javascript:alert(1)"><button formaction="javascript:alert(1)">x</button></form>'],
    ["iframe srcdoc", '<iframe srcdoc="<script>alert(1)</script>"></iframe>'],
    ["SVG load handler", "<svg onload=alert(1)></svg>"],
    ["SVG script", "<svg><script>alert(1)</script></svg>"],
    ["SVG animated link", '<svg><a><animate attributeName="href" values="javascript:alert(1)"/><text>x</text></a></svg>'],
    ["SVG foreignObject", "<svg><foreignObject><img src=x onerror=alert(1)></foreignObject></svg>"],
    ["MathML link", '<math href="javascript:alert(1)"><mi>x</mi></math>'],
    ["MathML and style mutation", "<math><mtext><table><mglyph><style><!--</style><img title=\"--&gt;&lt;img src=x onerror=alert(1)&gt;\">"],
    ["SVG and style mutation", '<svg></p><style><a id="</style><img src=x onerror=alert(1)>">'],
  ])("removes active content: %s", (_name, payload) => {
    const html = `<p>before</p>${payload}<p>after</p>`;
    expect(findActiveContent(html)).not.toEqual([]);
    expect(findActiveContent(sanitizeRenderedHtml(html))).toEqual([]);
    expect(findActiveContent(renderEmbeddedPreviewHtml(html))).toEqual([]);
    expect(sanitizeRenderedHtml(html)).toContain("before");
  });

  it.each([
    ["raw HTML", "<script>alert(1)</script> <svg onload=alert(1)>"],
    ["javascript link", "[x](javascript:alert(1)) ![x](JavaScript:alert(1))"],
    ["entity-encoded link", "[x](java&#115;cript:alert(1))"],
    ["quote in a code label", '```js" onclick="alert(1)\ncode\n```'],
    ["heading markup in a link title", '[x](https://example.org "<h1 onmouseover=alert(1) x=")'],
    ["heading markup in image alt text", "![<h1 onmouseover=alert(1) x=](https://example.org/a.png)"],
  ])("keeps Markdown input inert: %s", (_name, markdown) => {
    const result = renderMarkdownToHtml(markdown, DEFAULT_MARKDOWN_OPTIONS);
    expect(findActiveContent(result.sanitizedHtml)).toEqual([]);
    expect(findActiveContent(renderEmbeddedPreviewHtml(result.html))).toEqual([]);
  });

  it("keeps the markup the preview relies on", () => {
    const { html } = renderMarkdownToHtml("# Guide\n\n- [x] Done\n\n| A | B |\n| :---: | ---: |\n| 1 | 2 |\n\n[Docs](https://example.org)", DEFAULT_MARKDOWN_OPTIONS);
    const host = document.createElement("div");
    host.innerHTML = renderEmbeddedPreviewHtml(html);

    expect(host.querySelector("h2#guide")?.getAttribute("data-preview-heading")).toBe("1");
    expect(host.querySelector(".markdown-task input[type=checkbox][checked][disabled]")).not.toBeNull();
    expect(host.querySelector("th")?.getAttribute("style")).toContain("center");
    expect(host.querySelector("a")?.getAttribute("target")).toBe("_blank");
    expect(host.querySelector("a")?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  describe("when the sanitizer is unavailable", () => {
    afterEach(() => {
      DOMPurify.isSupported = true;
    });

    it("shows the markup as text instead of passing it through", () => {
      DOMPurify.isSupported = false;
      const output = sanitizeRenderedHtml("<img src=x onerror=alert(1)>");
      expect(output).toBe("&lt;img src=x onerror=alert(1)&gt;");
      expect(findActiveContent(output)).toEqual([]);
    });
  });
});
