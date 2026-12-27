/**
 * Imports SVGs from a source listed in source-manifest.json.
 *
 *   node scripts/svg-library/import-source.mjs --source=tabler --variant=outline --limit=100 --batch=10 [--dry-run]
 *
 * --commit      must match the pinned commit. Change the pin in the manifest to move to a new revision.
 * --collection  overrides the collection name.   --folder  overrides the source folder.
 * --cache       folder for the source checkouts (default: the system temp folder).
 * --report      also writes the full result of this run to a JSON file.
 * --limit counts what the batch already has from this source and variant, so a repeated run adds nothing.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { writeIndex } from "./build-catalog.mjs";
import { DUPLICATES_PATH, gitBlobSha, MANIFEST_PATH, PUBLIC_DIR, readCatalog, readJson, readShard, REJECTIONS_PATH, sha256, writeJson, writeShard } from "./catalog-store.mjs";
import { DuplicateIndex, withSource } from "./dedupe-svg.mjs";
import { NORMALIZATION_VERSION, normalizeSvg, techniquesOf } from "./normalize-svg.mjs";
import { aliasesFor, categoryFor, COLLECTIONS, isVariation, subjectKey } from "./taxonomy.mjs";
import { validateSvg } from "./validate-svg.mjs";

const IMPORTER_VERSION = "1.0.0";
const MAX_BYTES = 20_000;
// At most this many items per batch may start with the same word (hand-, arrow-, file- ...) in one category.
const FAMILY_LIMIT = 3;

const { values: options } = parseArgs({ options: {
  source: { type: "string" }, commit: { type: "string" }, variant: { type: "string" }, limit: { type: "string" }, batch: { type: "string" },
  collection: { type: "string" }, folder: { type: "string" }, cache: { type: "string", default: join(tmpdir(), "darma-svg-sources") },
  report: { type: "string" }, "dry-run": { type: "boolean", default: false },
} });
const stop = (message) => { console.error(message); process.exit(1); };
const manifest = readJson(MANIFEST_PATH);
const source = manifest.sources[options.source] ?? stop(`Unknown source. Listed sources: ${Object.keys(manifest.sources).join(", ")}`);
if (source.status !== "active") stop(`${options.source} is ${source.status}. ${source.notes}`);
const variant = source.expectedVariants[options.variant] ?? stop(`Unknown variant. ${options.source} has: ${Object.keys(source.expectedVariants).join(", ")}`);
const commit = source.pinnedCommit;
if (options.commit && options.commit !== commit) stop(`The manifest pins ${options.source} at ${commit}. Update it first.`);
const batch = Number(options.batch);
const limit = Number(options.limit);
if (!Number.isInteger(batch) || batch < 1 || !Number.isInteger(limit) || limit < 1) stop("--batch and --limit must be whole numbers above 0.");
const collection = options.collection ?? source.collection;
if (!/^[a-z0-9-]+$/.test(collection) || !COLLECTIONS[collection]) stop(`Add the collection ${collection} to taxonomy.mjs first.`);
const folder = options.folder ?? variant.sourceDirectory;

// Fetch only the folders in use, at the pinned commit.
const checkout = join(options.cache, options.source);
const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (!existsSync(join(checkout, ".git"))) {
  mkdirSync(checkout, { recursive: true });
  git("init", "-q");
  git("config", "core.autocrlf", "false");
  git("config", "core.longpaths", "true");
  git("remote", "add", "origin", source.repository);
}
const wanted = [...new Set([...Object.values(source.expectedVariants).map((item) => item.sourceDirectory), folder, ...source.metadataPaths, source.licenseFile])];
git("sparse-checkout", "set", "--no-cone", ...wanted.map((path) => `/${path}`));
try { git("cat-file", "-e", `${commit}^{commit}`); } catch { git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", commit); }
git("checkout", "-q", commit);
const fromSource = (path) => readFileSync(join(checkout, path));

const files = git("ls-tree", "-r", commit, "--", `${folder}/`).trim().split("\n").map((line) => {
  const [, blobSha, path] = line.match(/^\d+ blob ([a-f\d]{40})\t(.+)$/);
  return { blobSha, path };
}).filter(({ path }) => path.endsWith(".svg"));

const readers = {
  tabler() {
    const cleanList = (text = "") => text.replace(/["'[\]]/g, "").split(",").map((tag) => tag.trim()).filter(Boolean);
    return (name) => {
      const path = `icons/outline/${name}.svg`;
      const text = existsSync(join(checkout, path)) ? fromSource(path).toString("utf8") : "";
      return { tags: cleanList(text.match(/^tags: \[([^\]]*)\]/m)?.[1]), categories: cleanList(text.match(/^category: (.*)$/m)?.[1]) };
    };
  },
  lucide() {
    const load = (name) => (existsSync(join(checkout, `icons/${name}.json`)) ? JSON.parse(fromSource(`icons/${name}.json`)) : {});
    const categories = (name, seen = new Set()) => (seen.has(name) ? [] : (seen.add(name), (load(name).categories ?? []).flatMap((value) => (value.startsWith("$extends:") ? categories(value.slice(9), seen) : [value]))));
    return (name) => {
      const item = load(name);
      return { tags: item.tags ?? [], categories: categories(name), deprecated: item.deprecated === true, names: (item.aliases ?? []).map((alias) => alias.name ?? alias) };
    };
  },
  phosphor() {
    const items = new Map(fromSource("src/icons.ts").toString("utf8").split(/\n  \{\n/).slice(1).map((block) => [block.match(/name: "([^"]+)"/)?.[1], {
      tags: [...(block.match(/\n    tags: \[([^\]]*)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((match) => match[1]).filter((tag) => !tag.startsWith("*")),
      categories: [...block.matchAll(/IconCategory\.(\w+)/g)].map((match) => match[1].toLowerCase()),
    }]));
    return (name) => items.get(name) ?? { tags: [], categories: [] };
  },
};
const metadataOf = readers[source.metadata]();
const licenseText = fromSource(source.licenseFile).toString("utf8");
const licenseAsset = `/svg-library/licenses/${collection}-LICENSE.txt`;
const dualNames = new Set(source.dualLicense ? licenseText.split(source.dualLicense.namesAfter)[1].trim().split(/\n\s*\n/)[0].split(",").map((name) => name.trim()) : []);
if (source.dualLicense && dualNames.size < 2) stop("Could not read the list of icons under the second licence.");

const catalog = withSource(readCatalog());
const index = new DuplicateIndex(catalog);
const subjects = new Map(catalog.filter((entry) => entry.variant || ["heroicons", "tabler-icons"].includes(entry.collection)).map((entry) => [subjectKey(entry.title), entry.id]));
const inBatch = catalog.filter((entry) => entry.batch === batch);
const alreadyIn = inBatch.filter((entry) => entry.collection === collection && entry.variant === options.variant).length;

const rejected = {};
const duplicates = [];
const skipped = { "excluded name": [], deprecated: [], "variation of another icon": [], "subject already in the library": [] };
const candidates = [];
const titleOf = (name) => name.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase());
const nameOf = (path) => basename(path, ".svg").replace(new RegExp(`${variant.nameSuffix ?? ""}$`), "");
const names = new Set(files.map(({ path }) => nameOf(path)));
for (const { path, blobSha } of files) {
  const raw = fromSource(path);
  const name = nameOf(path);
  const reject = (reason) => (rejected[reason] ??= []).push(path);
  if (gitBlobSha(raw) !== blobSha) { reject("file does not match its Git hash"); continue; }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) { reject("unexpected file name"); continue; }
  if (raw.length > MAX_BYTES) { reject(`larger than ${MAX_BYTES} bytes`); continue; }
  const problems = validateSvg(raw.toString("utf8"));
  if (problems.length) { problems.forEach(reject); continue; }
  const metadata = metadataOf(name);
  if (source.excludeNames.some((pattern) => new RegExp(pattern).test(name))) { skipped["excluded name"].push(name); continue; }
  if (metadata.deprecated) { skipped.deprecated.push(name); continue; }

  const normalized = normalizeSvg(raw.toString("utf8"));
  const title = titleOf(name);
  const data = Buffer.from(normalized);
  const assetPath = `/svg-library/${collection}/${options.variant}-${name}.svg`;
  const tags = [...new Set([options.variant, ...metadata.tags.map((tag) => tag.toLowerCase())])];
  const category = categoryFor(name, metadata.categories);
  const entry = {
    id: `${source.idPrefix}-${options.variant}-${name}`, title,
    description: `${title} icon in the ${variant.style} style from ${COLLECTIONS[collection].name}.`,
    category, collection, author: source.author,
    license: [name, ...(metadata.names ?? [])].some((item) => dualNames.has(item)) ? source.dualLicense.license : source.license,
    licensePath: licenseAsset, sourceUrl: `${source.repository}/blob/${commit}/${path}`, sourceRepo: source.repository, sourceCommit: commit, sourcePath: path, sourceBlobSha: blobSha,
    rawSourceSha256: sha256(raw), assetSha256: sha256(data), assetPath, stillPath: assetPath, animated: false, variant: options.variant, style: variant.style,
    techniques: techniquesOf(normalized), tags, aliases: aliasesFor(title).filter((alias) => !tags.includes(alias)), bytes: data.length,
    adaptation: "Comments and spacing removed. Shapes unchanged.", homepage: source.homepage, batch, normalizationVersion: NORMALIZATION_VERSION,
  };
  const repeat = index.find(entry, normalized);
  if (repeat) { duplicates.push({ sourcePath: path, ...repeat }); continue; }
  if (isVariation(name, names)) { skipped["variation of another icon"].push(name); continue; }
  const subject = subjectKey(name);
  if (subjects.has(subject)) { skipped["subject already in the library"].push(name); continue; }
  candidates.push({ entry, normalized, subject, order: `${name.split("-").length}${sha256(name)}` });
}

// Fill the emptiest category first, taking plain subjects before qualified ones. The order is the same on every run.
candidates.sort((a, b) => (a.order < b.order ? -1 : 1));
const queues = Map.groupBy(candidates, ({ entry }) => entry.category);
const counts = Object.fromEntries([...queues.keys()].map((category) => [category, inBatch.filter((entry) => entry.category === category).length]));
const familyOf = (entry) => `${entry.category}:${entry.title.toLowerCase().split(" ")[0]}`;
const families = new Map();
for (const entry of inBatch) families.set(familyOf(entry), (families.get(familyOf(entry)) ?? 0) + 1);
const chosen = [];
while (alreadyIn + chosen.length < limit && queues.size) {
  const category = [...queues.keys()].sort((a, b) => counts[a] - counts[b] || (a < b ? -1 : 1))[0];
  const next = queues.get(category).shift();
  if (!next) { queues.delete(category); continue; }
  const family = familyOf(next.entry);
  if (subjects.has(next.subject)) { skipped["subject already in the library"].push(next.entry.title); continue; }
  if ((families.get(family) ?? 0) >= FAMILY_LIMIT) continue;
  const repeat = index.find(next.entry, next.normalized);
  if (repeat) { duplicates.push({ sourcePath: next.entry.sourcePath, ...repeat }); continue; }
  chosen.push(next);
  counts[category] += 1;
  families.set(family, (families.get(family) ?? 0) + 1);
  subjects.set(next.subject, next.entry.id);
  index.add(next.entry, next.normalized);
}

const summary = {
  source: options.source, variant: options.variant, batch, commit, candidates: files.length, imported: chosen.length,
  skipped: Object.fromEntries(Object.entries(skipped).map(([reason, names]) => [reason, names.length])),
  duplicates: duplicates.length, rejected: new Set(Object.values(rejected).flat()).size,
  licenses: Object.fromEntries(Object.entries(Object.groupBy(chosen, ({ entry }) => entry.license)).map(([license, items]) => [license, items.length])), counts,
};
console.log(JSON.stringify(summary, null, 2));
if (options.report) writeJson(options.report, { ...summary, importedItems: chosen.map(({ entry }) => entry), skippedItems: skipped, duplicateItems: duplicates, rejectedItems: rejected });
if (options["dry-run"]) { console.log(chosen.map(({ entry }) => `${entry.category}: ${entry.title}`).sort().join("\n")); process.exit(0); }
if (!chosen.length) { console.log("Nothing new to import."); process.exit(0); }

const writeAsset = (path, data) => {
  const target = join(PUBLIC_DIR, path.slice(1));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
};
for (const { entry, normalized } of chosen) writeAsset(entry.assetPath, normalized);
writeAsset(licenseAsset, licenseText);
writeShard(collection, [...readShard(collection), ...chosen.map(({ entry }) => entry).sort((a, b) => (a.id < b.id ? -1 : 1))]);
writeIndex();

const run = `batch-${batch}/${options.source}/${options.variant}`;
const record = { commit, candidates: files.length, imported: chosen.length };
writeJson(REJECTIONS_PATH, { ...readJson(REJECTIONS_PATH, {}), [run]: { ...record, rejectedCount: summary.rejected, rejected, skipped } });
writeJson(DUPLICATES_PATH, { ...readJson(DUPLICATES_PATH, {}), [run]: { ...record, duplicateCount: duplicates.length, duplicates } });
source.importerVersion = IMPORTER_VERSION;
source.importDate = new Date().toISOString().slice(0, 10);
writeJson(MANIFEST_PATH, manifest);
