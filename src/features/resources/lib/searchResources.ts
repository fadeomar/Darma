import type { Resource } from "../schema";

/** The fields the browser needs. The rest stays on the server, because this list is sent with the page. */
export type ExplorerResource = Pick<Resource, "id" | "name" | "url" | "domain" | "summary" | "categories" | "tags" | "resourceType" | "levels" | "pricing" | "publisherType" | "featured" | "publisher" | "audiences" | "license" | "maintenance" | "availability" | "related"> & {
  icon: Pick<Resource["icon"], "status" | "localPath">;
  review: Pick<Resource["review"], "status" | "lastChecked">;
};

export function toExplorerResource(resource: Resource): ExplorerResource {
  const { id, name, url, domain, summary, categories, tags, resourceType, levels, pricing, publisherType, featured, publisher, audiences, license, maintenance, availability, related, icon, review } = resource;
  return { id, name, url, domain, summary, categories, tags, resourceType, levels, pricing, publisherType, featured, publisher, audiences, license, maintenance, availability, related, icon: { status: icon.status, localPath: icon.localPath }, review: { status: review.status, lastChecked: review.lastChecked } };
}

const IGNORED = new Set(["a", "an", "and", "for", "how", "in", "of", "on", "or", "the", "to", "with"]);

/** British and American spellings match, and so do simple plurals. */
export function searchWords(text: string): string[] {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/colour/g, "color").replace(/grey/g, "gray").replace(/centre/g, "center").replace(/licence/g, "license").replace(/isation/g, "ization").replace(/ise(d|r|s)?\b/g, "ize$1")
    .split(/[^\p{L}\p{N}+#./]+/u).map((word) => word.replace(/^[./]+|[./]+$/g, "")).filter(Boolean).map((word) => (/^[a-z-]{3,}[^s.]s$/.test(word) ? word.slice(0, -1) : word));
}
const flat = (text: string) => searchWords(text).join(" ");

/** Every word must match somewhere. Returns -1 when one does not. */
export function scoreResource(resource: Pick<ExplorerResource, "name" | "domain" | "summary" | "categories" | "tags" | "publisher" | "resourceType" | "license" | "pricing" | "audiences">, query: string): number {
  const all = searchWords(query);
  const words = all.filter((word) => !IGNORED.has(word));
  const wanted = words.length ? words : all;
  if (!wanted.length) return 0;
  // Words people type for facts that are not written in the summary.
  const facts = [resource.resourceType.replace(/-/g, " "), resource.license, resource.pricing === "free" || resource.pricing === "freemium" ? "free" : resource.pricing === "paid" ? "paid" : "", resource.audiences?.includes("learners") || ["course", "tutorial"].includes(resource.resourceType) ? "learn learning lesson" : ""].filter(Boolean).join(" ");
  const fields: [string, number][] = [[flat(resource.name), 12], [resource.domain.toLowerCase(), 8], [flat(resource.tags.join(" ")), 6], [flat(resource.publisher ?? ""), 5], [flat(resource.categories.join(" ")), 4], [flat(facts), 3], [flat(resource.summary), 2]];
  let total = 0;
  for (const word of wanted) {
    const score = fields.reduce((sum, [text, weight]) => sum + (text.includes(word) ? weight : 0), 0);
    if (!score) return -1;
    total += score;
  }
  return total;
}
