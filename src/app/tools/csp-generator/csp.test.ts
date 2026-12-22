import { describe, expect, it } from "vitest";
import {
  calculateCspRiskLevel,
  createCspDirective,
  createDefaultCspState,
  createSource,
  generateApacheHeader,
  generateCloudflareWorkerSnippet,
  generateCspHeader,
  generateCspMetaTag,
  generateExpressMiddleware,
  generateNextJsHeadersConfig,
  generateNextJsStrictSnippet,
  generateNginxHeader,
  generateVercelConfig,
  parseCspPolicy,
  validateCspSourceValue,
  validateCspState,
} from "./csp";
import {
  applyQuickPreset,
  buildCspState,
  createDefaultBuilderState,
  CSP_QUICK_PRESETS,
} from "./builder";
import { CSP_SERVICES } from "./services";

describe("CSP source validation", () => {
  it.each([
    ["'self'", "script-src"],
    ["'nonce-{RANDOM_NONCE}'", "script-src"],
    ["'nonce-aGVsbG93b3JsZA=='", "script-src"],
    ["'sha256-AbCdEf0123456789AbCdEf0123456789AbCdEf01234='", "script-src"],
    ["https://cdn.example.com/assets/app.js", "script-src"],
    ["wss://socket.example.com", "connect-src"],
    ["/csp-report", "report-uri"],
  ])("accepts %s for %s", (source, directive) => {
    expect(validateCspSourceValue(source, directive)).toBeNull();
  });

  it.each([
    ["'made-up-keyword'", "script-src"],
    ["'sha256-too-short'", "script-src"],
    ["https://example.com; script-src *", "img-src"],
    ["https://example.com/`bad", "img-src"],
    ["https://example.com/{tenant}", "connect-src"],
    ["/relative-path", "script-src"],
    ["https://example.com\nscript-src *", "connect-src"],
  ])("rejects unsafe or invalid token %s", (source, directive) => {
    expect(validateCspSourceValue(source, directive)).not.toBeNull();
  });
});

describe("CSP policy validation", () => {
  it("blocks 'none' combined with other sources", () => {
    const state = createDefaultCspState();
    state.directives = [
      createCspDirective({
        name: "script-src",
        sources: [createSource("'none'", "script-src"), createSource("'self'", "script-src")],
      }),
    ];
    expect(validateCspState(state)).toContainEqual(
      expect.objectContaining({ type: "error", directiveName: "script-src" }),
    );
    expect(calculateCspRiskLevel(state)).toBe("invalid");
  });

  it("blocks duplicate directives and source values", () => {
    const parsed = parseCspPolicy("default-src 'self'; script-src 'self'; script-src https://cdn.example.com");
    expect(parsed.warnings).toContainEqual(
      expect.objectContaining({ type: "error", directiveName: "script-src" }),
    );

    const state = createDefaultCspState();
    state.directives.push(createCspDirective({ name: "default-src", sources: [createSource("'self'", "default-src")] }));
    expect(validateCspState(state)).toContainEqual(
      expect.objectContaining({ type: "error", directiveName: "default-src" }),
    );
  });

  it("rejects unknown directives and invalid source tokens while parsing", () => {
    const parsed = parseCspPolicy("made-up-src 'self'; script-src 'unknown-token'");
    expect(parsed.warnings.filter((warning) => warning.type === "error")).toHaveLength(2);
  });

  it("keeps all shipped presets free of blocking validation errors", () => {
    for (const preset of CSP_QUICK_PRESETS) {
      const state = buildCspState(applyQuickPreset(preset));
      expect(
        validateCspState(state).filter((message) => message.type === "error"),
        preset.id,
      ).toEqual([]);
    }
  });

  it("keeps every service catalog entry syntactically valid", () => {
    for (const service of CSP_SERVICES) {
      const state = buildCspState({ ...createDefaultBuilderState(), services: [service.id] });
      expect(
        validateCspState(state).filter((message) => message.type === "error"),
        service.id,
      ).toEqual([]);
    }
  });
});

describe("Report-only and deployment exports", () => {
  it("adds a reporting endpoint and uses the report-only header", () => {
    const state = buildCspState({ ...createDefaultBuilderState(), reportOnly: true });
    expect(generateCspHeader(state)).toContain("Content-Security-Policy-Report-Only:");
    expect(generateCspHeader(state)).toContain("report-uri /csp-report");
    expect(validateCspState(state)).not.toContainEqual(
      expect.objectContaining({ type: "warning", severity: "high" }),
    );
  });

  it("omits directives unsupported by meta CSP and explains why", () => {
    const state = buildCspState(createDefaultBuilderState());
    const meta = generateCspMetaTag(state);
    expect(meta).toContain("require an HTTP header");
    expect(meta).not.toContain("frame-ancestors 'self'");
    expect(meta).not.toContain("report-uri");
  });

  it("emits parseable Vercel JSON and safely quoted server snippets", () => {
    const state = buildCspState(createDefaultBuilderState());
    expect(JSON.parse(generateVercelConfig(state)).headers[0].headers[0].key).toBe("Content-Security-Policy");
    expect(generateNextJsHeadersConfig(state)).toContain("value: \"default-src");
    expect(generateNginxHeader(state)).toContain("always;");
    expect(generateApacheHeader(state)).toContain("Header always set");
    expect(generateExpressMiddleware(state)).toContain("res.setHeader");
    expect(generateCloudflareWorkerSnippet(state)).toContain("newResponse.headers.set");
  });

  it("generates a per-request nonce pattern for strict Next.js policies", () => {
    const state = buildCspState({ ...createDefaultBuilderState(), mode: "strict" });
    const snippet = generateNextJsStrictSnippet(state);
    expect(snippet).toContain("crypto.randomUUID()");
    expect(snippet).toContain('.replace("{RANDOM_NONCE}", nonce)');
    expect(snippet).toContain('requestHeaders.set("x-nonce", nonce)');
  });
});
