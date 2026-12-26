import { z } from "zod";
import preservationData from "./resource-preservation.json";
import { ALL_RESOURCES, getResourceById } from "./catalog";
import { safeExternalHref, type ArchivedAlternative, type ArchivedResourceView } from "./lib/savedResources";

/**
 * Evidence for every resource whose original address stopped working.
 *
 * This sits beside the generated catalogue, keyed by resource id, so recording
 * a decision never changes an id or the catalogue build. A record is either
 * restored (its catalogue URL now points at the project's new address) or
 * archived with the closest alternatives we could check.
 */
const httpsUrl = z.string().url().refine((value) => safeExternalHref(value) !== null, "Must be a plain HTTPS address");
const coverageSchema = z.enum(["same-project", "equivalent", "partial"]);
const note = z.string().min(1).optional();

const alternativeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("catalog"), resourceId: z.string().min(1), coverage: coverageSchema, note }),
  z.object({ kind: z.literal("darma-tool"), toolId: z.string().regex(/^[a-z0-9-]+$/), anchor: z.string().regex(/^[a-z]+$/).optional(), label: z.string().min(1), coverage: coverageSchema, note }),
  z.object({ kind: z.literal("external"), url: httpsUrl, label: z.string().min(1), coverage: coverageSchema, note }),
]);

const upstreamSchema = z.object({
  repository: httpsUrl,
  revision: z.string().regex(/^[0-9a-f]{40}$/),
  /** SPDX identifier. Leave it out when the repository states no licence. */
  license: z.string().min(1).optional(),
  copyright: z.string().min(1).optional(),
  redistribution: z.enum(["permitted", "not-granted"]),
});

export const resourcePreservationSchema = z.array(
  z.object({
    resourceId: z.string().min(1),
    originalUrl: httpsUrl,
    sourceStatus: z.enum(["moved", "not-found", "no-dns", "parked", "unsafe", "retired", "replaced", "duplicate", "unreachable"]),
    decision: z.enum(["restored", "successor", "alternative", "partial-alternative"]),
    observation: z.string().min(1),
    /** Date of the last working copy in the Internet Archive, or why there is no date. */
    archiveCapture: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.enum(["none-found", "not-checked"])]),
    checkedAt: z.string().datetime(),
    restoredUrl: httpsUrl.optional(),
    note,
    upstream: upstreamSchema.optional(),
    alternatives: z.array(alternativeSchema),
  }),
);

export type ResourcePreservation = z.infer<typeof resourcePreservationSchema>[number];

export const RESOURCE_PRESERVATION: ResourcePreservation[] = resourcePreservationSchema.parse(preservationData);
const BY_RESOURCE_ID = new Map(RESOURCE_PRESERVATION.map((entry) => [entry.resourceId, entry]));

export const getResourcePreservation = (id: string) => BY_RESOURCE_ID.get(id);

const REASONS: Record<ResourcePreservation["sourceStatus"], string> = {
  moved: "This page has moved.",
  "not-found": "This page can no longer be found.",
  "no-dns": "This website no longer exists.",
  parked: "This web address is now for sale and no longer shows the resource.",
  unsafe: "This web address now belongs to someone else. Please do not open an old bookmark to it.",
  duplicate: "This was listed twice. The other entry is still here.",
  retired: "The publisher has closed this product.",
  replaced: "The publisher has replaced this with a newer version.",
  unreachable: "We could not reach this website when we last checked.",
};

function toAlternativeView(alternative: ResourcePreservation["alternatives"][number]): ArchivedAlternative | null {
  const shared = { coverage: alternative.coverage, ...(alternative.note ? { note: alternative.note } : {}) };
  if (alternative.kind === "darma-tool") return { label: alternative.label, href: `/tools/${alternative.toolId}${alternative.anchor ? `#${alternative.anchor}` : ""}`, external: false, ...shared };
  if (alternative.kind === "external") return { label: alternative.label, href: alternative.url, external: true, ...shared };
  // Discovery lookup, so an alternative that is itself archived later is never offered.
  const resource = getResourceById(alternative.resourceId);
  return resource ? { label: resource.name, href: resource.url, external: true, ...shared } : null;
}

/** Archived records in the small shape the saved view needs. They stay out of listings, search and the sitemap. */
export function getArchivedResourceViews(): ArchivedResourceView[] {
  return ALL_RESOURCES.filter((resource) => resource.review.status === "archived").map((resource) => {
    const entry = BY_RESOURCE_ID.get(resource.id);
    return {
      id: resource.id,
      name: resource.name,
      originalUrl: entry?.originalUrl ?? resource.url,
      reason: entry ? REASONS[entry.sourceStatus] : "This resource is no longer listed.",
      alternatives: (entry?.alternatives ?? []).map(toAlternativeView).filter((item): item is ArchivedAlternative => item !== null),
    };
  });
}
