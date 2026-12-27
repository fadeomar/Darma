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
const count = (key) => Object.entries(Object.groupBy(items, (entry) => String(entry[key]))).map(([value, group]) => `| ${value} | ${group.length} |`).sort().join("\n");
const runs = (path) => Object.entries(readJson(path, {})).filter(([run]) => run.startsWith(`batch-${batch}/`));
const manifest = readJson(MANIFEST_PATH);
const rejections = runs(REJECTIONS_PATH);
const duplicates = new Map(runs(DUPLICATES_PATH));

console.log(`# Batch ${batch}: ${items.length} items (catalog total ${catalog.length})\n`);
console.log("| Source and variant | Commit | Candidates | Imported | Duplicates | Rejected | Same subject | Variation | Excluded |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [run, data] of rejections) {
  console.log(`| ${run.split("/").slice(1).join(" ")} | ${data.commit} | ${data.candidates} | ${data.imported} | ${duplicates.get(run)?.duplicateCount ?? 0} | ${data.rejectedCount} | ${data.skipped["subject already in the library"].length} | ${data.skipped["variation of another icon"].length} | ${data.skipped["excluded name"].length + data.skipped.deprecated.length} |`);
}
for (const [title, key] of [["Licence", "license"], ["Category", "category"], ["Collection", "collection"], ["Variant", "variant"]]) console.log(`\n| ${title} | Items |\n| --- | --- |\n${count(key)}`);
const held = Object.entries(manifest.sources).filter(([, source]) => source.status !== "active");
if (held.length) console.log(`\nSources not imported: ${held.map(([name, source]) => `${name} (${source.notes})`).join(" ")}`);
