/**
 * Imports SVGs from sources listed in source-manifest.json.
 *
 *   node scripts/svg-library/import-source.mjs --source=tabler --variant=outline --limit=100 --batch=10 [--dry-run]
 *   node scripts/svg-library/import-source.mjs --plan=scripts/svg-library/batches/batch-11.json [--only=maki,temaki] [--dry-run]
 *
 * --cache   folder for downloads (default: the system temp folder).
 * --report  also writes the full result to a JSON file.
 *
 * Each limit counts what the batch already has from that source and variant. A repeated run adds nothing, and a run that
 * stopped half-way carries on: every source is saved as soon as it is finished.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { openSource } from "./adapters/index.mjs";
import { writeIndex } from "./build-catalog.mjs";
import { DUPLICATES_PATH, MANIFEST_PATH, PUBLIC_DIR, readAsset, readCatalog, readJson, readShard, REJECTIONS_PATH, sha256, writeJson, writeShard } from "./catalog-store.mjs";
import { DuplicateIndex, withSource } from "./dedupe-svg.mjs";
import { LICENSES, sourceProblems } from "./license-policy.mjs";
import { fixSpelling, READERS, slug } from "./metadata.mjs";
import { NORMALIZATION_VERSION, normalizeSvg, techniquesOf } from "./normalize-svg.mjs";
import { freezeSvg, hasMotion, repeats } from "./still.mjs";
import { aliasesFor, categoryFor, COLLECTIONS, derivedStyle, isVariation, lookOf, subjectKey } from "./taxonomy.mjs";
import { validateSvg } from "./validate-svg.mjs";
import { isBlank, VisualIndex } from "./visual.mjs";

const IMPORTER_VERSION = "2.0.0";
const MAX_BYTES = 20_000;
const stop = (message) => { throw new Error(message); };
const matches = (patterns, text) => patterns?.some((pattern) => new RegExp(pattern).test(text));

/** Game-icons draws in white on a black square. This keeps the drawing and lets it take the text colour. */
const TRANSFORMS = {
  "game-icons": (text) => {
    const bare = text.replace('<path d="M0 0h512v512H0z"/>', "");
    if (bare === text) stop("no black background to remove");
    return bare.replaceAll('fill="#fff"', 'fill="currentColor"');
  },
};

async function noticeFor(source, opened) {
  if (source.notice) return source.notice;
  if (source.licenseFile) return opened.read(source.licenseFile).toString("utf8");
  const response = await fetch(source.licenseText.url);
  return response.ok ? response.text() : stop(`Could not load ${source.licenseText.url}`);
}

/** Everything the runs of one batch share, so a plan loads the catalog once. */
export async function openLibrary(cache) {
  const catalog = withSource(readCatalog());
  const visual = new VisualIndex(join(cache, "drawings-v1.json"));
  for (const entry of catalog) await visual.add(entry, entry.stillPath === entry.assetPath ? entry.source : readAsset(entry.stillPath));
  visual.save();
  const subjects = new Map();
  const library = { catalog, visual, cache, subjects, index: new DuplicateIndex(catalog), subjectOf: (entry) => `${lookOf({ ...entry, ...derivedStyle(entry) })}:${subjectKey(entry.title)}` };
  for (const entry of catalog) subjects.set(library.subjectOf(entry), (subjects.get(library.subjectOf(entry)) ?? 0) + 1);
  return library;
}

export async function importRun({ source: sourceName, variant: variantName, limit, batch, family: familyLimit = 3, perSubject = 1 }, library, { dryRun = false } = {}) {
  const manifest = readJson(MANIFEST_PATH);
  const source = manifest.sources[sourceName] ?? stop(`Unknown source ${sourceName}. Listed: ${Object.keys(manifest.sources).join(", ")}`);
  const problems = sourceProblems(source);
  if (problems.length) stop(`${sourceName}: ${problems.join("; ")}`);
  if (source.status !== "active") stop(`${sourceName} is ${source.status}. ${source.reason}`);
  const variant = source.expectedVariants[variantName] ?? stop(`${sourceName} has these variants: ${Object.keys(source.expectedVariants).join(", ")}`);
  if (!Number.isInteger(batch) || batch < 1 || !Number.isInteger(limit) || limit < 1) stop("Batch and limit must be whole numbers above 0.");
  const { collection } = source;
  if (!COLLECTIONS[collection]) stop(`Add the collection ${collection} to taxonomy.mjs first.`);
  const variantField = variantName === "default" ? undefined : variantName;
  const { catalog, index, visual, subjects, subjectOf } = library;
  const inBatch = catalog.filter((entry) => entry.batch === batch);
  const inRun = inBatch.filter((entry) => entry.collection === collection && entry.variant === variantField);
  if (inRun.length >= limit) return { source: sourceName, variant: variantName, imported: 0, note: "already complete" };

  const opened = await openSource(source, { cache: library.cache, name: sourceName, maxBytes: source.maxBytes ?? MAX_BYTES });
  const metadataOf = READERS[source.metadata ?? "none"](opened);
  const notice = await noticeFor(source, opened);
  const licensePath = `/svg-library/licenses/${source.licenseName ?? collection}-LICENSE.txt`;
  const dualNames = new Set(source.dualLicense ? notice.split(source.dualLicense.namesAfter)[1].trim().split(/\n\s*\n/)[0].split(",").map((name) => name.trim()) : []);
  if (source.dualLicense && dualNames.size < 2) stop("Could not read the list of icons under the second licence.");

  const rejected = {};
  const duplicates = [];
  const skipped = {};
  const skip = (reason) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  const candidates = [];
  const folders = [variant.sourceDirectory ?? ""].flat();
  const files = opened.list(variant).map((item) => {
    const file = item.sourceName ?? basename(item.path, ".svg");
    const kept = variant.nameSuffix ? file.replace(new RegExp(`${variant.nameSuffix}$`), "") : file;
    const named = variant.namePattern ? kept.match(new RegExp(variant.namePattern))?.[1] : kept;
    const folder = folders.find((path) => path && item.path.startsWith(`${path}/`));
    return { ...item, file, folder, relative: folder ? item.path.slice(folder.length + 1) : item.path, name: named && slug(named) };
  });
  const names = new Set(files.map((item) => item.name));
  for (const item of files) {
    const { path, name, file } = item;
    if (!name || matches([variant.skipPattern].filter(Boolean), file)) { skip("another size or variant"); continue; }
    const metadata = metadataOf(item);
    const categories = metadata.categories ?? item.categories ?? [];
    if (matches(source.excludeNames, name) || matches(source.excludeNames, item.relative) || source.excludeCategories?.some((category) => categories.some((value) => value.toLowerCase().startsWith(category)))) { skip("excluded name or category"); continue; }
    if (metadata.deprecated) { skip("deprecated or not usable alone"); continue; }

    const reject = (reason) => (rejected[reason] ??= []).push(path);
    let raw;
    let text;
    try { raw = item.load(); text = raw.toString("utf8"); if (source.transform) text = TRANSFORMS[source.transform](text); } catch (error) { reject(error.message); continue; }
    if (raw.length > (source.maxBytes ?? MAX_BYTES)) { reject(`larger than ${source.maxBytes ?? MAX_BYTES} bytes`); continue; }
    const unsafe = validateSvg(text);
    if (unsafe.length) { unsafe.forEach(reject); continue; }
    const animated = hasMotion(text);
    if (source.requireMotion && !(animated && (source.requireMotion === "any" || repeats(text)))) { skip("no lasting motion"); continue; }

    // Numbers such as "-1" at the end tell files apart and mean nothing to a reader.
    const plain = source.numbered ? name : name.replace(new RegExp(source.titleStrip ?? "$^"), "").replace(/(-\d+)+$|(?<=[a-z]{3})\d+$/, "") || name;
    const category = categoryFor(plain, categories, source.category);
    if (!category) { skip("no category fits"); continue; }
    let normalized;
    let still;
    try {
      normalized = normalizeSvg(text);
      if (animated) still = item.loadStill ? normalizeSvg(item.loadStill().toString("utf8")) : freezeSvg(normalized);
    } catch (error) { reject(error.message); continue; }
    if (still && (validateSvg(still).length || hasMotion(still))) { reject("no safe still version"); continue; }

    const title = fixSpelling((item.title ?? metadata.title ?? plain.replace(/-/g, " ")).replace(/ \d+$/, source.numbered ? "$&" : "")).replace(/^./, (letter) => letter.toUpperCase());
    const slugged = item.folder && folders.length > 1 && !source.authors ? `${item.folder.split("/").at(-1)}-${name}` : name;
    const fileName = `${variantField ? `${variantField}-` : collection === "meteocons" ? "motion-" : ""}${slugged}`;
    const assetPath = `/svg-library/${collection}/${fileName}.svg`;
    const creator = source.authors?.[item.folder] ?? { name: source.author, url: source.repository };
    const key = [name, ...(metadata.names ?? [])].some((alias) => dualNames.has(alias)) ? source.dualLicense.license : source.license;
    const license = LICENSES[key];
    const tags = [...new Set([variantField, ...(metadata.tags ?? item.tags ?? []), ...(item.categories ?? []).map((value) => value.replace(/([a-z])([A-Z])/g, "$1 $2"))].filter(Boolean).map((tag) => tag.toLowerCase()))];
    const data = Buffer.from(normalized);
    const entry = {
      id: `${source.idPrefix}-${variantField ? `${variantField}-` : ""}${slugged}`, title,
      description: `${title} in the ${variant.style} style from ${COLLECTIONS[collection].name}.`,
      category, collection, author: creator.name, authorUrl: creator.url,
      license: license.label, licensePath, licenseUrl: source.licenseUrl,
      attribution: license.attribution ? `"${title}" by ${creator.name}, licensed under ${license.label}. Source: ${source.homepage}` : undefined,
      sourceUrl: item.sourceUrl, sourceRepo: source.repository, ...opened.provenance, sourcePath: path, sourceBlobSha: item.blobSha,
      rawSourceSha256: sha256(raw), assetSha256: sha256(data), assetPath, stillPath: still ? assetPath.replace(/\.svg$/, "-still.svg") : assetPath, animated,
      variant: variantField, style: variant.style, techniques: techniquesOf(normalized), tags, aliases: aliasesFor(title).filter((alias) => !tags.includes(alias)),
      bytes: data.length, adaptation: source.adaptation ?? "Comments and spacing removed. Shapes unchanged.", homepage: source.homepage,
      batch, importedAt: new Date().toISOString(), provenance: "verified", normalizationVersion: NORMALIZATION_VERSION,
    };
    const repeat = index.find(entry, normalized);
    if (repeat) { duplicates.push({ sourcePath: path, ...repeat }); continue; }
    if (!source.numbered && isVariation(plain, names)) { skip("variation of another icon"); continue; }
    if ((subjects.get(subjectOf(entry)) ?? 0) >= perSubject) { skip("subject already in the library"); continue; }
    candidates.push({ entry, normalized, still, order: `${plain.split("-").length}${sha256(slugged)}` });
  }

  // Fill the emptiest category first, taking plain subjects before qualified ones. The order is the same on every run.
  candidates.sort((a, b) => (a.order < b.order ? -1 : 1));
  const queues = Map.groupBy(candidates, ({ entry }) => entry.category);
  const counts = Object.fromEntries([...queues.keys()].map((category) => [category, inRun.filter((entry) => entry.category === category).length]));
  const familyOf = (entry) => `${entry.category}:${entry.title.toLowerCase().split(" ")[0]}`;
  const families = new Map();
  for (const entry of inRun) families.set(familyOf(entry), (families.get(familyOf(entry)) ?? 0) + 1);
  const chosen = [];
  while (inRun.length + chosen.length < limit && queues.size) {
    const category = [...queues.keys()].sort((a, b) => counts[a] - counts[b] || (a < b ? -1 : 1))[0];
    const next = queues.get(category).shift();
    if (!next) { queues.delete(category); continue; }
    const { entry, normalized, still } = next;
    const subject = subjectOf(entry);
    if ((subjects.get(subject) ?? 0) >= perSubject) { skip("subject already in the library"); continue; }
    if ((families.get(familyOf(entry)) ?? 0) >= familyLimit) { skip("enough of this family"); continue; }
    const repeat = index.find(entry, normalized);
    if (repeat) { duplicates.push({ sourcePath: entry.sourcePath, ...repeat }); continue; }
    let pixels;
    try { pixels = await visual.pixels(entry, still ?? normalized); } catch { (rejected["could not be drawn"] ??= []).push(entry.sourcePath); continue; }
    if (isBlank(pixels)) { (rejected["draws nothing visible"] ??= []).push(entry.sourcePath); continue; }
    const twin = visual.find(pixels);
    if (twin) { duplicates.push({ sourcePath: entry.sourcePath, ...twin }); continue; }
    chosen.push(next);
    counts[category] += 1;
    families.set(familyOf(entry), (families.get(familyOf(entry)) ?? 0) + 1);
    subjects.set(subject, (subjects.get(subject) ?? 0) + 1);
    index.add(entry, normalized);
    visual.items.push({ id: entry.id, pixels });
    catalog.push(entry);
  }

  const result = {
    source: sourceName, variant: variantName, version: opened.provenance.sourceVersion, candidates: files.length, imported: chosen.length,
    duplicates: duplicates.length, rejected: new Set(Object.values(rejected).flat()).size, skipped, counts,
  };
  if (dryRun || !chosen.length) return { ...result, items: chosen.map(({ entry }) => entry), duplicateItems: duplicates, rejectedItems: rejected };

  const writeAsset = (path, data) => {
    const target = join(PUBLIC_DIR, path.slice(1));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  };
  for (const { entry, normalized, still } of chosen) {
    writeAsset(entry.assetPath, normalized);
    if (still) writeAsset(entry.stillPath, still);
  }
  // Older items may already point at a notice with this name. It keeps its wording.
  if (![...catalog].some((entry) => entry.licensePath === licensePath && entry.batch !== batch)) writeAsset(licensePath, notice);
  writeShard(collection, [...readShard(collection), ...chosen.map(({ entry }) => entry).sort((a, b) => (a.id < b.id ? -1 : 1))]);
  const run = `batch-${batch}/${sourceName}/${variantName}`;
  const record = { version: result.version, candidates: files.length };
  const add = (path, field, extra) => {
    const all = readJson(path, {});
    writeJson(path, { ...all, [run]: { ...record, imported: inRun.length + chosen.length, [field]: result[field === "rejectedCount" ? "rejected" : "duplicates"], ...extra } });
  };
  add(REJECTIONS_PATH, "rejectedCount", { rejected, skipped });
  add(DUPLICATES_PATH, "duplicateCount", { duplicates });
  source.importerVersion = IMPORTER_VERSION;
  source.importDate = new Date().toISOString().slice(0, 10);
  writeJson(MANIFEST_PATH, manifest);
  visual.save();
  return { ...result, items: chosen.map(({ entry }) => entry) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: options } = parseArgs({ options: {
    source: { type: "string" }, variant: { type: "string" }, limit: { type: "string" }, batch: { type: "string" }, plan: { type: "string" }, only: { type: "string" },
    cache: { type: "string", default: join(tmpdir(), "darma-svg-sources") }, report: { type: "string" }, "dry-run": { type: "boolean", default: false },
  } });
  const plan = options.plan ? readJson(options.plan) : { batch: Number(options.batch), runs: [{ source: options.source, variant: options.variant, limit: Number(options.limit) }] };
  const only = options.only?.split(",");
  const runs = plan.runs.filter((run) => !only || only.includes(run.source));
  mkdirSync(options.cache, { recursive: true });
  const library = await openLibrary(options.cache);
  const results = [];
  for (const run of runs) {
    try {
      const result = await importRun({ ...run, batch: plan.batch }, library, { dryRun: options["dry-run"] });
      results.push(result);
      console.log(`${run.source} ${run.variant}: ${result.imported} of ${run.limit} imported${result.note ? ` (${result.note})` : `, ${result.duplicates} duplicates, ${result.rejected} rejected`}`);
    } catch (error) {
      // One source that is down must not stop the others.
      process.exitCode = 1;
      results.push({ source: run.source, variant: run.variant, error: error.message });
      console.error(`${run.source} ${run.variant}: failed. ${error.message}`);
    }
  }
  if (!options["dry-run"]) writeIndex();
  if (options.report) writeJson(options.report, results);
  console.log(`${options["dry-run"] ? "Would add" : "Added"} ${results.reduce((sum, result) => sum + (result.imported ?? 0), 0)}. The library has ${library.catalog.length} items${options["dry-run"] ? " with them" : ""}.`);
}
