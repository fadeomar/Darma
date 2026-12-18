import { describe, expect, it } from "vitest";
import { buildElementMetadata, buildNotFoundMetadata, getElementCanonicalPath } from "./elementPage";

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
});
