import { z } from "zod";

export const resourceTypeSchema = z.enum([
  "documentation",
  "course",
  "tutorial",
  "tool",
  "generator",
  "community",
  "reference",
  "asset-library",
]);
export const resourceLevelSchema = z.enum(["beginner", "intermediate", "advanced"]);
export const resourcePricingSchema = z.enum(["free", "freemium", "paid", "unknown"]);
export const publisherTypeSchema = z.enum(["official", "community", "unknown"]);
export const resourceReviewStatusSchema = z.enum(["verified", "source-checked", "review-needed", "archived"]);
export const resourceMaintenanceSchema = z.enum(["active", "quiet", "dormant", "archived"]);
export const resourceAudienceSchema = z.enum(["developers", "designers", "testers", "learners", "teams", "content-editors"]);

export const resourceIconSchema = z.object({
  logoUrl: z.string().url().optional(),
  faviconUrl: z.string().url().optional(),
  localPath: z.string().startsWith("/").optional(),
  status: z.enum(["local", "remote-candidate", "fallback-only", "review-needed"]),
});

export const resourceSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
  domain: z.string().min(1),
  summary: z.string().min(20),
  categories: z.array(z.string().min(1)).min(1),
  tags: z.array(z.string().min(1)),
  resourceType: resourceTypeSchema,
  levels: z.array(resourceLevelSchema),
  pricing: resourcePricingSchema,
  publisherType: publisherTypeSchema,
  featured: z.boolean(),
  /** The next fields are left out when we found no evidence, never guessed. */
  publisher: z.string().min(1).optional(),
  audiences: z.array(resourceAudienceSchema).optional(),
  repository: z.string().url().optional(),
  license: z.string().min(1).optional(),
  maintenance: resourceMaintenanceSchema.optional(),
  lastCodeChange: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  availability: z.enum(["unreachable", "insecure"]).optional(),
  related: z.object({ title: z.string().min(1), href: z.string().startsWith("/") }).optional(),
  icon: resourceIconSchema,
  review: z.object({
    status: resourceReviewStatusSchema,
    lastChecked: z.string().datetime().nullable(),
    notes: z.string().optional(),
  }),
  source: z.object({
    importedFrom: z.string().min(1),
    originalUrls: z.array(z.string().min(1)).min(1),
  }),
});

export const resourceCatalogSchema = z.array(resourceSchema);
export type Resource = z.infer<typeof resourceSchema>;
export type ResourceType = z.infer<typeof resourceTypeSchema>;
export type ResourceLevel = z.infer<typeof resourceLevelSchema>;
export type ResourcePricing = z.infer<typeof resourcePricingSchema>;
export type ResourceMaintenance = z.infer<typeof resourceMaintenanceSchema>;
export type ResourceAudience = z.infer<typeof resourceAudienceSchema>;
export type PublisherType = z.infer<typeof publisherTypeSchema>;
