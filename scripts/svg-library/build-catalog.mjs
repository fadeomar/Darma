/**
 * Builds catalog/index.json, the light list that the gallery loads, from the per-collection files.
 *
 *   node scripts/svg-library/build-catalog.mjs            writes the index
 *   node scripts/svg-library/build-catalog.mjs --check    fails when the index is out of date
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readCatalog, shardPath } from "./catalog-store.mjs";
import { aliasesFor, COLLECTIONS, derivedStyle, words } from "./taxonomy.mjs";

const INDEX_PATH = shardPath("index");

function indexEntry(entry) {
  const { variant, style } = derivedStyle(entry);
  const aliases = [...new Set([...(entry.aliases ?? []), ...aliasesFor(entry.title)])];
  const known = new Set(words([entry.title, entry.category, entry.author, entry.license, ...(entry.tags ?? []), ...aliases].join(" ")));
  // Words from fields the index leaves out, so search still finds them. Technique names keep their case.
  const extra = [...new Set([...entry.techniques, ...words(`${entry.description ?? ""} ${entry.learningTopic ?? ""}`)])]
    .filter((word) => word.length > 2 && !known.has(word.toLowerCase()));
  return {
    id: entry.id, title: entry.title, category: entry.category, collection: entry.collection, author: entry.author, license: entry.license,
    variant, style, tags: entry.tags?.length ? entry.tags : undefined, aliases: aliases.length ? aliases : undefined, extra: extra.length ? extra.join(" ") : undefined,
    assetPath: entry.assetPath, stillPath: entry.stillPath === entry.assetPath ? undefined : entry.stillPath, animated: entry.animated || undefined, batch: entry.batch,
  };
}

export function buildIndex(entries = readCatalog()) {
  const ids = [...new Set(entries.map((entry) => entry.collection))];
  const unknown = ids.filter((id) => !COLLECTIONS[id]);
  if (unknown.length) throw new Error(`Add these collections to taxonomy.mjs: ${unknown.join(", ")}`);
  const collections = Object.fromEntries(ids.map((id) => [id, COLLECTIONS[id].name]));
  const head = JSON.stringify({ total: entries.length, latestBatch: Math.max(...entries.map((entry) => entry.batch ?? 1)), collections });
  return `${head.slice(0, -1)},"entries":[\n${entries.map((entry) => JSON.stringify(indexEntry(entry))).join(",\n")}\n]}\n`;
}
export const writeIndex = () => writeFileSync(INDEX_PATH, buildIndex());
export const indexIsCurrent = () => readFileSync(INDEX_PATH, "utf8").replace(/\r\n/g, "\n") === buildIndex();

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    if (!indexIsCurrent()) { console.error("catalog/index.json is out of date. Run npm run svg-library:build."); process.exitCode = 1; }
    else console.log("catalog/index.json is up to date.");
  } else { writeIndex(); console.log(`Wrote ${INDEX_PATH}`); }
}
