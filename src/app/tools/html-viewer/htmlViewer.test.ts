import { describe, expect, it } from "vitest";
import { load } from "cheerio";
import { getExample, HTML_EXAMPLES } from "./examples";
import { buildDownload, decodeHtml, downloadName, htmlFileProblem, isCompleteDocument, MAX_HTML_BYTES } from "./htmlFile";
import { buildPreviewDocument, previewPolicy, previewSandbox, SAFE_PREVIEW } from "./previewDocument";

const on = { scripts: true, web: true };

describe("preview restrictions", () => {
  it("starts with no scripts and no outside requests", () => {
    expect(previewSandbox(SAFE_PREVIEW)).toBe("");
    expect(previewPolicy(SAFE_PREVIEW)).toContain("script-src 'none'");
    expect(previewPolicy(SAFE_PREVIEW)).not.toContain("https:");
  });

  it("never gives the page Darma's origin, navigation, pop-ups or connections", () => {
    for (const permissions of [SAFE_PREVIEW, on, { scripts: true, web: false }, { scripts: false, web: true }]) {
      expect(previewSandbox(permissions)).not.toMatch(/same-origin|top-navigation|popups|modals|downloads/);
      for (const rule of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "form-action 'none'"]) {
        expect(previewPolicy(permissions)).toContain(rule);
      }
    }
  });

  it("loads outside scripts only when both settings are on", () => {
    expect(previewPolicy({ scripts: false, web: true })).toContain("script-src 'none'");
    expect(previewPolicy({ scripts: true, web: false })).not.toContain("https:");
    expect(previewPolicy(on)).toMatch(/script-src [^;]*https:/);
  });

  it("puts any source in the inner frame without changing it or letting it out", () => {
    for (const source of [
      `<!DOCTYPE html><html dir="rtl"><body class='a'>مرحبا & "أهلا" &amp;</body></html>`,
      `"></iframe><script>alert(1)</script><iframe srcdoc="`,
      `&quot;><img src=x onerror=alert(1)>`,
      "<b><<<unclosed",
    ]) {
      const page = load(buildPreviewDocument(source, SAFE_PREVIEW));
      expect(page("iframe")).toHaveLength(1);
      expect(page("script, img")).toHaveLength(0);
      expect(page("iframe").attr("srcdoc")).toBe(source);
      expect(page("iframe").attr("sandbox")).toBe("");
    }
  });
});

describe("files", () => {
  it.each([
    ["notes.txt", 10, "not an HTML file"],
    ["page.html.exe", 10, "not an HTML file"],
    ["page.html", 0, "empty"],
    ["page.html", MAX_HTML_BYTES + 1, "limit is 5 MB"],
  ])("explains what is wrong with %s", (name, size, message) => expect(htmlFileProblem({ name, size })).toContain(message));

  it("accepts html and htm in any case", () => {
    for (const name of ["a.html", "a.HTM"]) expect(htmlFileProblem({ name, size: 5 })).toBeNull();
  });

  it("reads UTF-8, UTF-16 and older Arabic files", () => {
    expect(decodeHtml(new TextEncoder().encode("<p>مرحبا</p>"))).toBe("<p>مرحبا</p>");
    expect(decodeHtml(new Uint8Array([0xff, 0xfe, 0x3c, 0, 0x70, 0, 0x3e, 0]))).toBe("<p>");
    const start = new TextEncoder().encode('<meta charset="windows-1256">');
    expect(decodeHtml(new Uint8Array([...start, 0xe3, 0xd1]))).toContain("مر");
    expect(decodeHtml(new Uint8Array([0x89, 0x50, 0, 0x01]))).toBeNull();
  });
});

describe("downloads", () => {
  it("tells complete documents from fragments", () => {
    for (const source of ["<!doctype html><p>", "\n<!-- a --><!-- b -->\n<HTML>", "<body class=a>"]) expect(isCompleteDocument(source)).toBe(true);
    for (const source of ["<p>a</p>", "<header>x</header>", "<!-- <html> -->", "<!-- open", "text"]) expect(isCompleteDocument(source)).toBe(false);
  });

  it("keeps a complete document as written", () => {
    const source = '<!DOCTYPE html>\r\n<html><head><meta charset="utf-8"></head><body>\té</body></html>';
    expect(buildDownload(source)).toEqual({ wrapped: false, text: source });
  });

  it("marks the encoding when the page does not, so Arabic still reads correctly", () => {
    expect(buildDownload("<html><body>مرحبا</body></html>").text.startsWith("\uFEFF<html>")).toBe(true);
    expect(buildDownload('<html><meta charset="windows-1256"><body>مرحبا</body></html>').text.startsWith("\uFEFF")).toBe(true);
    expect(buildDownload("<html><body>hello</body></html>").text.startsWith("<html>")).toBe(true);
  });

  it("wraps a fragment in a full page with the source inside", () => {
    const { text, wrapped } = buildDownload("<p>مرحبا</p>");
    expect(wrapped).toBe(true);
    expect(text).toMatch(/^<!DOCTYPE html>/);
    expect(text).toContain('<meta charset="utf-8">');
    expect(text).toContain("<body>\n<p>مرحبا</p>\n</body>");
    expect(downloadName(null)).toBe("my-page.html");
    expect(downloadName("cv.htm")).toBe("cv.htm");
  });
});

describe("samples", () => {
  it("has six that work without any outside file", () => {
    expect(HTML_EXAMPLES).toHaveLength(6);
    for (const { html } of HTML_EXAMPLES) expect(html).not.toMatch(/https?:\/\/|\saction=|\ssrc=/);
    expect(HTML_EXAMPLES.filter(({ html }) => html.includes("<script")).map(({ id }) => id)).toEqual(["button"]);
    expect(getExample("svg")?.title).toBe("SVG picture");
    expect(getExample({})).toBeUndefined();
  });
});
