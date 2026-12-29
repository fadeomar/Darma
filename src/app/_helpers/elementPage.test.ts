import { describe, expect, it } from "vitest";
import { buildElementJsonLd, buildElementMetadata, buildNotFoundMetadata, getElementCanonicalPath } from "./elementPage";

describe("element SEO", () => {
  it("prefers normalized slug over legacy ID", () => {
    expect(getElementCanonicalPath({ id: "123", slug: " flower " })).toBe("/elements/flower");
  });
  it("preserves legacy canonical without a usable slug", () => {
    expect(getElementCanonicalPath({ id: "123", slug: " " })).toBe("/element/123");
  });
  it("aligns canonical and Open Graph URL and falls back to description", () => {
    const metadata = buildElementMetadata({ id: "123", slug: "flower", shortDescription: " ", description: "Flower animation" });
    expect(metadata.alternates?.canonical).toBe("/elements/flower");
    expect(metadata.openGraph?.url).toBe("/elements/flower");
    expect(metadata.description).toBe("Flower animation");
  });
  it("excludes missing elements from indexing", () => {
    expect(buildNotFoundMetadata().robots).toEqual({ index: false, follow: false });
  });
  it("describes a bundled project with only what its record holds", () => {
    const data = JSON.parse(buildElementJsonLd({ id: "1", slug: "flower", title: "Flower </script>", shortDescription: "A flower", createdAt: "2025-01-01", updatedAt: "2025-02-01", tags: ["css"], html: "<b></b>", css: "b{}", js: " " }));
    expect(data).toMatchObject({ "@type": "SoftwareSourceCode", name: "Flower </script>", description: "A flower", programmingLanguage: ["HTML", "CSS"], keywords: "css", dateModified: "2025-02-01" });
    expect(new URL(data.url).pathname).toBe("/elements/flower");
    expect(data).not.toHaveProperty("author");
    expect(data).not.toHaveProperty("license");
    expect(buildElementJsonLd({ title: "</script>" })).not.toContain("</script>");
  });
});
