import { z } from "zod";

export const technologyCategorySchema = z.enum([
  "languages",
  "frontend",
  "backend",
  "data",
  "apis-formats",
  "ai",
  "delivery",
  "quality",
]);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/**
 * `ran` means a maintainer executed the example and saw the described result.
 * `not-run` must say why, and the page shows the difference to the reader.
 */
export const exampleSchema = z.object({
  id: slug,
  title: z.string().min(8),
  explanation: z.string().min(60),
  language: z.enum(["typescript", "javascript", "tsx", "python", "sql", "bash", "yaml", "dockerfile", "json", "graphql", "http", "html"]),
  code: z.string().min(20),
  check: z.object({
    status: z.enum(["ran", "not-run"]),
    note: z.string().min(12),
  }),
});

export const technologySchema = z.object({
  slug,
  name: z.string().min(2),
  category: technologyCategorySchema,
  /** What it is, in two or three words: "Relational database". */
  kind: z.string().min(4),
  summary: z.string().min(80).max(200),
  overview: z.array(z.string().min(100)).min(1),
  problem: z.string().min(100),
  howItWorks: z.object({
    intro: z.string().min(60),
    /** Rendered as the architecture diagram, so order matters. */
    steps: z.array(z.object({ title: z.string().min(3), text: z.string().min(40) })).min(3).max(6),
  }),
  useCases: z.array(z.string().min(20)).min(3),
  strengths: z.array(z.string().min(25)).min(3),
  limitations: z.array(z.string().min(25)).min(3),
  useWhen: z.array(z.string().min(20)).min(3),
  avoidWhen: z.array(z.string().min(20)).min(2),
  gettingStarted: z.array(z.object({ title: z.string().min(4), text: z.string().min(30), command: z.string().optional() })).min(3),
  examples: z.array(exampleSchema).min(1),
  mistakes: z.array(z.object({ mistake: z.string().min(15), fix: z.string().min(40) })).min(3),
  alternatives: z.array(z.object({ name: z.string().min(1), slug: slug.optional(), when: z.string().min(30) })).min(2),
  worksWith: z.array(slug),
  checklist: z.array(z.string().min(15)).min(4),
  faqs: z.array(z.object({ question: z.string().min(10), answer: z.string().min(60) })).min(2),
  /** Version-sensitive facts live here, apart from the stable explanation above. */
  version: z.object({ checked: z.string().min(2), text: z.string().min(40), sourceUrl: z.string().url() }),
  references: z.array(z.object({
    name: z.string().min(3),
    url: z.string().url().startsWith("https://"),
    type: z.enum(["official", "standards", "research", "community"]),
  })).min(3),
  related: z.object({
    tools: z.array(z.object({ slug, why: z.string().min(20) })),
    paths: z.array(slug),
    careers: z.array(slug),
    terms: z.array(slug),
    editorial: z.array(slug),
  }),
  seo: z.object({ title: z.string().min(20).max(60), keywords: z.array(z.string()).min(3) }),
  review: z.object({
    /** `source-checked`: claims checked against the references. `maintainer-reviewed`: a named second person has also reviewed it. */
    status: z.enum(["draft", "source-checked", "maintainer-reviewed"]),
    lastReviewed: isoDate,
    nextReviewBy: isoDate,
    priority: z.enum(["P0", "P1", "P2"]),
  }),
  publishedAt: isoDate,
  updatedAt: isoDate,
  featured: z.boolean(),
});

export type Technology = z.infer<typeof technologySchema>;
export type TechnologyCategory = z.infer<typeof technologyCategorySchema>;
export type TechnologyExample = Technology["examples"][number];

/** Fields that are the same for every entry in a batch reviewed on the same day. */
export const reviewedOn = (lastReviewed: string, nextReviewBy: string, priority: "P0" | "P1" | "P2") => ({
  review: { status: "source-checked" as const, lastReviewed, nextReviewBy, priority },
  publishedAt: lastReviewed,
  updatedAt: lastReviewed,
});
