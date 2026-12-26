/**
 * Writes a machine-readable list of every Tech Atlas entry to docs/atlas/atlas-inventory.json.
 *
 *   npm run atlas:inventory
 *
 * Classifications come from the rules in `classify` below, plus the named exceptions in
 * docs/atlas/atlas-inventory-notes.json. The rules are a first sort, not a quality score:
 * a person still has to read an entry before changing its review status.
 */
import fs from "node:fs";
import path from "node:path";
import { getEditorialPages } from "../../src/features/editorial/catalog";
import { getResourceHubs } from "../../src/features/editorial/resource-hubs";
import { getLearningPaths } from "../../src/features/learning-paths";
import { ALL_RESOURCES } from "../../src/features/resources/catalog";
import { getTechCareers } from "../../src/features/tech-careers";
import { getGlossaryTerms } from "../../src/features/tech-glossary";
import { getDeliveryFlow, getTeamModels } from "../../src/features/tech-teams";
import { getTechnologies, getTechnologiesRelatedTo } from "../../src/features/technologies/catalog";
import { getWaysOfWorking } from "../../src/features/ways-of-working";

type Classification = "Excellent" | "Good but needs enrichment" | "Thin content" | "Outdated" | "Incorrect" | "Duplicate" | "Incomplete";
type Priority = "P0" | "P1" | "P2" | "none";
type Verdict = { classification: Classification; priority: Priority; reason: string };
type Row = { type: string; id: string; name: string; category: string; url: string; words: number; references: number; reviewed: string | null } & Verdict;

const root = path.resolve(__dirname, "../..");
const notes: Record<string, Verdict> = JSON.parse(fs.readFileSync(path.join(root, "docs/atlas/atlas-inventory-notes.json"), "utf8"));
const words = (value: unknown): number =>
  typeof value === "string" ? value.split(/\s+/).filter(Boolean).length : value && typeof value === "object" ? Object.values(value).reduce((sum: number, item) => sum + words(item), 0) : 0;
const good = (reason: string): Verdict => ({ classification: "Excellent", priority: "none", reason });
const enrich = (reason: string, priority: Priority = "P2"): Verdict => ({ classification: "Good but needs enrichment", priority, reason });
const linkedResources = new Set([
  ...getLearningPaths().flatMap((item) => item.stages.flatMap((stage) => stage.resourceIds)),
  ...[...getTechCareers(), ...getWaysOfWorking(), ...getEditorialPages()].flatMap((item) => item.resourceIds),
]);

const rows: Row[] = [];
const add = (type: string, id: string, name: string, category: string, url: string, content: unknown, references: number, reviewed: string | null, verdict: Verdict) =>
  rows.push({ type, id, name, category, url, words: words(content), references, reviewed, ...(notes[`${type}:${id}`] ?? verdict) });

for (const item of getTechnologies())
  add("technology", item.slug, item.name, item.category, `/technologies/${item.slug}`, item, item.references.length, item.review.lastReviewed,
    item.examples.every((example) => example.check.status === "ran") ? good("Complete, sources checked and every example run") : enrich("At least one example has not been run", item.review.priority === "P0" ? "P1" : "P2"));
for (const item of getEditorialPages())
  add(item.kind, item.slug, item.shortTitle, item.kind, `/${item.kind}s/${item.slug}`, item, item.references.length, item.updatedAt.slice(0, 10),
    !item.reviewer ? enrich("Sources checked, waiting for a second reviewer", "P1") : good("Complete and reviewed, with working official links"));
for (const item of getTechCareers())
  add("career", item.slug, item.title, item.category, `/tech-careers/${item.slug}`, item, item.references.length, null,
    item.learningPathSlugs.length ? good("Complete role guide with a learning path") : { classification: "Incomplete", priority: "P1", reason: "No learning path supports this role" });
for (const item of getWaysOfWorking())
  add("way-of-working", item.slug, item.title, item.kind, `/ways-of-working/${item.slug}`, item, item.references.length, null, good("Complete, with limits and primary references"));
for (const item of getLearningPaths())
  add("learning-path", item.slug, item.title, item.track, `/learning-paths/${item.slug}`, item, item.references.length, null, good("Complete stages, checkpoints and project"));
for (const item of getGlossaryTerms())
  add("glossary-term", item.slug, item.term, item.category, `/tech-glossary#${item.slug}`, item, 0, null,
    getTechnologiesRelatedTo("terms", item.slug).length || item.relatedMethodSlugs.length ? good("Definition, practice and example, linked to a page that uses it") : enrich("Clear definition, but no technology or way of working links to it"));
for (const item of getTeamModels()) add("team-model", item.slug, item.title, "teams", "/tech-teams#team-models", item, 0, null, enrich("Useful summary, but it lists no sources"));
for (const item of getDeliveryFlow()) add("delivery-stage", item.id, item.title, "teams", "/tech-teams#delivery-flow", item, 0, null, good("Complete stage within one page"));
for (const item of getResourceHubs()) add("resource-hub", item.slug, item.title, "resources", `/resources/${item.slug}`, item, 0, item.updatedAt.slice(0, 10), good("Substantial selection guidance"));
for (const item of ALL_RESOURCES) {
  const { status, lastChecked, notes: note } = item.review;
  const unknown = [item.pricing === "unknown" && "price", item.publisherType === "unknown" && "publisher", !item.levels.length && "level"].filter(Boolean).join(", ");
  add("resource", item.id, item.name, item.categories[0], item.url, item.summary, 1, lastChecked?.slice(0, 10) ?? null,
    status === "archived" ? { classification: "Outdated", priority: "none", reason: `Hidden from visitors. ${note ?? ""}`.trim() }
      : status === "review-needed" ? { classification: item.summary.length < 60 ? "Thin content" : "Incomplete", priority: item.featured ? "P1" : "P2", reason: `Never reviewed${unknown ? `; not known: ${unknown}` : ""}` }
        : status === "source-checked" ? (linkedResources.has(item.id) ? good("Sources checked and used by another page. Waiting for a second reviewer") : enrich("Sources checked, but no page points to it. Waiting for a second reviewer"))
        : linkedResources.has(item.id) ? good("Verified and used by another page") : enrich("Verified, but no page points to it"));
}

const unusedNotes = Object.keys(notes).filter((key) => !rows.some((row) => `${row.type}:${row.id}` === key));
if (unusedNotes.length) throw new Error(`Notes for entries that do not exist: ${unusedNotes.join(", ")}`);
const count = (key: "type" | "classification" | "priority", list = rows) => Object.fromEntries([...new Set(list.map((row) => row[key]))].sort().map((value) => [value, list.filter((row) => row[key] === value).length]));
const byType = Object.fromEntries([...new Set(rows.map((row) => row.type))].map((type) => [type, count("classification", rows.filter((row) => row.type === type))]));
fs.writeFileSync(path.join(root, "docs/atlas/atlas-inventory.json"), `${JSON.stringify({ about: "Generated by npm run atlas:inventory. Do not edit by hand.", total: rows.length, types: count("type"), classifications: count("classification"), priorities: count("priority"), byType, entries: rows }, null, 1)}\n`);

// Overdue checks are a warning, not a failure: a passing date should prompt a review, not break the build.
const today = new Date().toISOString().slice(0, 10);
const overdue = getTechnologies().filter((item) => item.review.nextReviewBy < today).map((item) => item.slug);
console.log(`Atlas inventory: ${rows.length} entries.`, count("classification"), count("priority"));
if (overdue.length) console.warn(`WARN: technology reviews overdue: ${overdue.join(", ")}`);
