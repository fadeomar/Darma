/**
 * Summarises one batch from the catalog and the import reports.
 *
 *   node scripts/svg-library/report-import.mjs --batch=10
 */
import { parseArgs } from "node:util";
import { DUPLICATES_PATH, MANIFEST_PATH, readCatalog, readJson, REJECTIONS_PATH } from "./catalog-store.mjs";

const { values } = parseArgs({ options: { batch: { type: "string" } } });
const catalog = readCatalog();
const batch = Number(values.batch ?? Math.max(...catalog.map((entry) => entry.batch ?? 1)));
const items = catalog.filter((entry) => (entry.batch ?? 1) === batch);
const count = (key) => Object.entries(Object.groupBy(items, (entry) => String(entry[key] ?? "none"))).map(([value, group]) => `| ${value} | ${group.length} |`).sort().join("\n");
const runs = (path) => Object.entries(readJson(path, {})).filter(([run]) => run.startsWith(`batch-${batch}/`));
const manifest = readJson(MANIFEST_PATH);
const rejections = runs(REJECTIONS_PATH);
const duplicates = new Map(runs(DUPLICATES_PATH));

console.log(`# Batch ${batch}: ${items.length} items (catalog total ${catalog.length})\n`);
console.log("| Source and variant | Version | Candidates | Imported | Duplicates | Rejected | Not chosen by rule |\n| --- | --- | --- | --- | --- | --- | --- |");
const size = (value) => (Array.isArray(value) ? value.length : value);
for (const [run, data] of rejections) {
  const skipped = Object.values(data.skipped).reduce((sum, value) => sum + size(value), 0);
  console.log(`| ${run.split("/").slice(1).join(" ").replace(" default", "")} | ${data.version ?? data.commit} | ${data.candidates} | ${data.imported} | ${duplicates.get(run)?.duplicateCount ?? 0} | ${data.rejectedCount} | ${skipped} |`);
}
for (const [title, key] of [["Licence", "license"], ["Category", "category"], ["Collection", "collection"], ["Variant", "variant"], ["Style", "style"]]) console.log(`\n| ${title} | Items |\n| --- | --- |\n${count(key)}`);
const reasons = new Map();
for (const [, data] of rejections) for (const [reason, paths] of Object.entries(data.rejected)) reasons.set(reason, (reasons.get(reason) ?? 0) + paths.length);
if (reasons.size) console.log(`\n| Reason for rejection | Files |\n| --- | --- |\n${[...reasons].sort((a, b) => b[1] - a[1]).map(([reason, total]) => `| ${reason} | ${total} |`).join("\n")}`);
console.log(`\nItems that need a credit line: ${items.filter((entry) => entry.attribution).length}`);
console.log(`\n| Source not imported | Status | Reason |\n| --- | --- | --- |\n${Object.values(manifest.sources).filter((source) => source.status !== "active").map((source) => `| ${source.name} | ${source.status} | ${source.reason} |`).join("\n")}`);
