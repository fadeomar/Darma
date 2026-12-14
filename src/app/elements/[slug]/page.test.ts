import { beforeEach, describe, expect, it, vi } from "vitest";
import { notFound, redirect } from "next/navigation";
import { getPublicElementByIdDTO, getPublicElementBySlugDTO } from "@/server/services/element.service";
import type { ElementDTO } from "@/features/elements/dto/element.dto";
import ElementBySlugPage from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => { throw new Error("Not found"); }),
  redirect: vi.fn(() => { throw new Error("Redirect"); }),
}));
vi.mock("@/components/element/ElementPreviewShell", () => ({ default: () => null }));
vi.mock("@/server/services/element.service", () => ({
  getPublicElementBySlugDTO: vi.fn(),
  getPublicElementByIdDTO: vi.fn(),
}));

const bySlug = vi.mocked(getPublicElementBySlugDTO);
const byId = vi.mocked(getPublicElementByIdDTO);
const openSlug = (slug: string) => ElementBySlugPage({ params: Promise.resolve({ slug }) });

beforeEach(() => {
  vi.clearAllMocks();
  bySlug.mockResolvedValue(null);
  byId.mockResolvedValue(null);
});

describe("Explore slug routes", () => {
  it.each([
    ["animated-geometric-grid-background", "1741964588082", "animated-geometric-grid-with-color-transitions"],
    ["animated-svg-gradient-text-fill", "1741980955190", "seamless-animated-gradient-text-fill-with-svg"],
  ])("redirects %s to the current slug from the public source", async (oldSlug, id, currentSlug) => {
    byId.mockResolvedValue({ id, slug: currentSlug } as ElementDTO);

    await expect(openSlug(oldSlug)).rejects.toThrow("Redirect");
    expect(byId).toHaveBeenCalledWith(id);
    expect(redirect).toHaveBeenCalledWith(`/elements/${currentSlug}`);
  });

  it("keeps an existing canonical match ahead of the historical alias", async () => {
    const slug = "animated-geometric-grid-background";
    bySlug.mockResolvedValue({ id: "1741964588082", slug } as ElementDTO);

    await expect(openSlug(slug)).resolves.toBeDefined();
    expect(byId).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("returns not-found when the alias no longer resolves to a public record", async () => {
    await expect(openSlug("animated-geometric-grid-background")).rejects.toThrow("Not found");
    expect(byId).toHaveBeenCalledWith("1741964588082");
    expect(redirect).not.toHaveBeenCalled();
    expect(notFound).toHaveBeenCalledOnce();
  });
});
