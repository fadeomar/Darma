import { beforeEach, describe, expect, it, vi } from "vitest";
import categoriesData from "@/data/category.json";
import { searchElementsDTO } from "@/server/services/search.service";
import CategoryPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({ notFound: vi.fn(() => { throw new Error("Not found"); }) }));
vi.mock("./CategoryClient", () => ({ default: () => null }));
vi.mock("@/server/services/search.service", () => ({
  searchElementsDTO: vi.fn(async () => ({ items: [], total: 0, page: 1 })),
  getPublicSecondaryCategories: vi.fn(async () => []),
}));

const props = (slug: string, searchParams = {}) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(searchParams) });

beforeEach(() => vi.clearAllMocks());

describe("category pages", () => {
  it.each(categoriesData.categories.map((category) => category.name))("gives %s its own canonical and sharing address", async (name) => {
    const metadata = await generateMetadata(props(name));
    expect(metadata.alternates?.canonical).toBe(`/categories/${name}`);
    expect(new URL(String(metadata.openGraph?.url)).pathname).toBe(`/categories/${name}`);
    expect(metadata.robots).toMatchObject({ index: true });
  });

  it("answers not found for a category that is not listed", async () => {
    await expect(generateMetadata(props("made-up"))).rejects.toThrow("Not found");
    await expect(CategoryPage(props("made-up"))).rejects.toThrow("Not found");
    expect(searchElementsDTO).not.toHaveBeenCalled();
  });

  it("keeps filtered views out of search results", async () => {
    expect((await generateMetadata(props("svg", { q: "wave" }))).robots).toMatchObject({ index: false, follow: true });
  });
});
