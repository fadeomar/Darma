import { describe, expect, it } from "vitest";
import { getPublicTools, getToolRegistry } from "../registry";
import { buildToolBreadcrumbJsonLd, buildToolJsonLd, buildToolMetadata, getToolSocialImage } from "./toolMetadata";
import { buildCollectionMetadata } from "../collections";
import { resolveRelatedTools } from "../related/resolveRelatedTools";
import { toolSearchCopy } from "./toolSearchCopy";
import toolLastModified from "./toolLastModified.json";

describe("tool SEO metadata", () => {
  it("generates unique canonical, title, description and social images for all ready tools", () => {
    const tools = getPublicTools();
    const metadata = tools.map((tool) => buildToolMetadata(tool));
    expect(new Set(metadata.map((item) => item.title)).size).toBe(tools.length);
    expect(new Set(metadata.map((item) => item.description)).size).toBe(tools.length);
    expect(new Set(tools.map((tool) => getToolSocialImage(tool).url)).size).toBe(tools.length);
    for (const [index, tool] of tools.entries()) {
      const item = metadata[index];
      expect(String(item.alternates?.canonical)).toMatch(new RegExp(`${tool.href}$`));
      expect(item.openGraph?.url).toBe(item.alternates?.canonical);
      expect(item.twitter).toMatchObject({ card: "summary_large_image" });
      expect(buildToolJsonLd(tool)).toMatchObject({
        "@type": "WebApplication", url: item.alternates?.canonical, isAccessibleForFree: true,
        offers: { price: 0, priceCurrency: "USD" }, image: getToolSocialImage(tool).url,
      });
    }
  });

  it("keeps the special images and respects custom metadata", () => {
    const miniPaint = getToolRegistry().getById("mini-paint")!;
    const cssLoaders = getToolRegistry().getById("css-loaders")!;
    expect(getToolSocialImage(miniPaint).url).toContain("/minipaint/images/preview.jpg");
    expect(getToolSocialImage(cssLoaders).url).toContain("/tools/css-loaders/opengraph-image");
    const item = buildToolMetadata(miniPaint, { title: "Custom title", description: "Custom description", openGraph: { title: "Custom share" } });
    expect(item).toMatchObject({ title: "Custom title", description: "Custom description", openGraph: { title: "Custom share", images: [getToolSocialImage(miniPaint)] } });
  });

  it("covers every current tool with deliberate search copy or its existing custom metadata, and a verified route history date", () => {
    const tools = getToolRegistry().list();
    expect(tools.filter((tool) => !toolSearchCopy[tool.id]).map((tool) => tool.id).sort()).toEqual(["css-loaders", "mini-paint"]);
    expect(Object.keys(toolLastModified).sort()).toEqual(tools.map((tool) => tool.id).sort());
    for (const copy of Object.values(toolSearchCopy)) {
      expect(copy.title.length).toBeGreaterThan(10);
      expect(copy.description.length).toBeGreaterThan(60);
    }
  });

  it("places every tool under the tools list", () => {
    for (const tool of getPublicTools()) {
      const { itemListElement } = buildToolBreadcrumbJsonLd(tool);
      expect(itemListElement.map((item) => item.position)).toEqual([1, 2]);
      expect(itemListElement[1]).toMatchObject({ name: tool.title, item: String(buildToolMetadata(tool).alternates?.canonical) });
    }
  });

  it("links to every tool from at least one other tool page", () => {
    const linked = new Set(getPublicTools().flatMap((tool) => resolveRelatedTools(tool.id).map((item) => item.tool.id)));
    expect(getPublicTools().map((tool) => tool.id).filter((id) => !linked.has(id))).toEqual([]);
  });

  it("gives privacy lists that share the same tools one main address", () => {
    for (const slug of ["local", "local-storage"]) {
      expect(buildCollectionMetadata("privacy", slug, 1).alternates?.canonical).toBe("/tools/privacy/local-storage");
    }
  });
});
