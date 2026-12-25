import { z } from "zod";

import categoriesData from "@/data/category.json";
import { DIFFICULTIES, type ProjectMetadata, type ProjectSource } from "./types";

/** Bytes across HTML, CSS and JavaScript. Also keeps a source inside Next's 2 MB cache entry limit. */
export const MAX_SOURCE_BYTES = 1024 * 1024;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const knownCategories = new Set(categoriesData.categories.map((category) => category.name));

const label = z.string().trim().min(1).max(50);
const uniqueLabels = (max: number) =>
  z.array(label).max(max).transform((values) => [...new Set(values)]);

/** Blank, or a plain http(s) URL. Keeps javascript: and data: out of public links. */
const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (!value) return true;
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Enter a full http or https address.");

export const projectMetadataSchema = z
  .object({
    shortDescription: z.string().trim().max(300),
    description: z.string().max(50_000),
    mainCategory: z
      .array(z.string())
      .max(5)
      .refine((values) => values.every((value) => knownCategories.has(value)), "Choose a category from the list."),
    secondaryCategory: uniqueLabels(20),
    tags: uniqueLabels(20),
    technologies: uniqueLabels(20),
    difficulty: z.enum(DIFFICULTIES).nullable(),
    thumbnail: z.string().max(200).nullable(),
    attribution: z
      .object({
        origin: z.enum(["original", "third-party"]),
        sourceUrl: optionalHttpUrl,
        author: z.string().trim().max(200),
        license: z.string().trim().max(100),
        notice: z.string().trim().max(5_000),
        rightsConfirmed: z.boolean(),
      })
      .strict(),
  })
  .strict();

export const projectSourceSchema = z
  .object({
    html: z.string(),
    css: z.string(),
    js: z.string(),
    scriptType: z.enum(["classic", "module"]),
  })
  .strict()
  .refine(
    ({ html, css, js }) => new TextEncoder().encode(html + css + js).byteLength <= MAX_SOURCE_BYTES,
    "The code is larger than 1 MB. Move large data or images into asset files.",
  );

const titleSchema = z.string().trim().min(1, "Enter a title.").max(200);
const slugSchema = z
  .string()
  .trim()
  .max(80, "Use 80 characters or fewer.")
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens.");

export const projectCreateSchema = z
  .object({
    title: titleSchema,
    /** Blank means "generate one from the title". */
    slug: slugSchema.or(z.literal("")),
    metadata: projectMetadataSchema,
    source: projectSourceSchema,
  })
  .strict();

/*
 * Declared rather than inferred: this repository compiles with `strict: false`,
 * under which Zod infers nullable and transformed keys as optional.
 */
export type ProjectCreateInput = {
  title: string;
  slug: string;
  metadata: ProjectMetadata;
  source: ProjectSource;
};

/** The browser picks the id, so sending the same new project twice cannot make two. */
export const projectCreateRequestSchema = projectCreateSchema.extend({ id: z.string().uuid().optional() });
export type ProjectCreateRequest = ProjectCreateInput & { id?: string };

export const projectUpdateSchema = projectCreateSchema.extend({
  expectedVersion: z.number().int().positive(),
});
export type ProjectUpdateInput = ProjectCreateInput & { expectedVersion: number };

export const projectActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish"), expectedVersion: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("unpublish"), expectedVersion: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("archive"), expectedVersion: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("restore"), expectedVersion: z.number().int().positive() }).strict(),
  z
    .object({
      action: z.literal("restore-revision"),
      expectedVersion: z.number().int().positive(),
      revisionId: z.string().min(1).max(100),
    })
    .strict(),
]);
export type ProjectAction = z.infer<typeof projectActionSchema>;

export const projectDuplicateSchema = z
  .object({ source: z.enum(["managed", "bundled"]), id: z.string().min(1).max(200) })
  .strict();
