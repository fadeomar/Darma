import type { Metadata } from "next";
import { describe, expect, it, vi } from "vitest";
import { getTechCareers } from "@/features/tech-careers";
import { toolWorkflows } from "@/features/tools/workflows";
import { getWaysOfWorking } from "@/features/ways-of-working";
import { generateMetadata as careerMetadata } from "./tech-careers/[slug]/page";
import { generateMetadata as wayMetadata } from "./ways-of-working/[slug]/page";
import { generateMetadata as workflowMetadata } from "./workflows/[slug]/page";

vi.mock("server-only", () => ({}));

type Page = { path: string; load: () => Promise<Metadata> };
const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const pages: Page[] = [
  ...getTechCareers().map(({ slug }) => ({ path: `/tech-careers/${slug}`, load: () => careerMetadata(params(slug)) })),
  ...getWaysOfWorking().map(({ slug }) => ({ path: `/ways-of-working/${slug}`, load: () => wayMetadata(params(slug)) })),
  ...toolWorkflows.map(({ id }) => ({ path: `/workflows/${id}`, load: () => workflowMetadata(params(id)) })),
];

describe("sharing details", () => {
  it.each(pages)("$path is shared under its own address and title", async ({ path, load }) => {
    const metadata = await load();
    expect(new URL(String(metadata.openGraph?.url)).pathname).toBe(path);
    expect(metadata.alternates?.canonical).toBe(path);
    expect(metadata.twitter?.title).toBe(metadata.openGraph?.title);
  });
});
