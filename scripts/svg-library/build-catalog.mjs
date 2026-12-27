/**
 * Builds catalog/index.json, the light list that the gallery loads, from the per-collection files.
 *
 *   node scripts/svg-library/build-catalog.mjs            writes the index
 *   node scripts/svg-library/build-catalog.mjs --check    fails when the index is out of date
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readAsset, readCatalog, shardPath } from "./catalog-store.mjs";
import { aliasesFor, categoryFor, COLLECTIONS, derivedStyle, words } from "./taxonomy.mjs";
import { parseSvg, walk } from "./validate-svg.mjs";

const INDEX_PATH = shardPath("index");

/** From this batch on, descriptions are built from fields the index already has. */
const PIPELINE_BATCH = 10;

/** True when everything is drawn in black, a near black such as #0F172A, or the current text colour, so the preview can lighten it on a dark background. */
export function isMonochrome(source) {
  const isDark = (paint) => {
    const hex = paint.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
    return Boolean(hex) && (hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g)).every((part) => parseInt(part, 16) < 0x38);
  };
  const plain = { test: (paint) => /^(none|currentcolor|inherit|transparent|black)$/i.test(paint) || isDark(paint) };
  for (const node of walk(parseSvg(source.replace(/<!DOCTYPE[^>]*>/i, "")))) {
    if (["image", "style", "filter", "linearGradient", "radialGradient", "pattern"].includes(node.name)) return false;
    const inline = [...(node.attributes.style ?? "").matchAll(/(?:^|;)\s*(?:fill|stroke)\s*:\s*([^;]+)/gi)].map((match) => match[1]);
    for (const paint of [node.attributes.fill, node.attributes.stroke, node.attributes.color, ...inline]) if (paint && !plain.test(paint.trim()) && !(node.name.startsWith("animate") || node.name === "set")) return false;
  }
  return true;
}

/**
 * Batches 5 to 7 put most Heroicons under "Color icons", though they have no colour, and some under unrelated subjects
 * ("Command line" was in science fiction). The records stay as they were; the gallery files these icons by name.
 */
const categoryOf = (entry) => (entry.collection === "heroicons" ? categoryFor(entry.id.replace(/^heroicons-((outline|solid|mini|micro)-)?/, "")) : entry.category);

function indexEntry(entry) {
  const category = categoryOf(entry);
  const { variant, style } = derivedStyle(entry);
  const aliases = [...new Set([...(entry.aliases ?? []), ...aliasesFor(entry.title)])];
  const known = new Set(words([entry.title, category, entry.author, entry.license, ...(entry.tags ?? []), ...aliases].join(" ")));
  // Words from fields the index leaves out, so search still finds them. Technique names keep their case.
  const prose = (entry.batch ?? 1) < PIPELINE_BATCH ? words(`${entry.description ?? ""} ${entry.learningTopic ?? ""}`) : [];
  const extra = [...new Set([...entry.techniques, ...prose])]
    .filter((word) => word.length > 2 && !known.has(word.toLowerCase()));
  return {
    id: entry.id, title: entry.title, category, collection: entry.collection, author: entry.author, license: entry.license,
    variant, style, tags: entry.tags?.length ? entry.tags : undefined, aliases: aliases.length ? aliases : undefined, extra: extra.length ? extra.join(" ") : undefined,
    assetPath: entry.assetPath, stillPath: entry.stillPath === entry.assetPath ? undefined : entry.stillPath, animated: entry.animated || undefined, mono: isMonochrome(readAsset(entry.assetPath).toString("utf8")) || undefined, batch: entry.batch,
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
