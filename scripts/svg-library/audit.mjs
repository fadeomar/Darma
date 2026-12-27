import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { indexIsCurrent } from "./build-catalog.mjs";
import { DUPLICATES_PATH, gitBlobSha, MANIFEST_PATH, readCatalog, readJson, REJECTIONS_PATH, shardPath, sha256 } from "./catalog-store.mjs";
import { DuplicateIndex, withSource } from "./dedupe-svg.mjs";
import { LICENSES, sourceProblems } from "./license-policy.mjs";
import { NORMALIZATION_VERSION, normalizeSvg } from "./normalize-svg.mjs";
import { freezeSvg, hasMotion } from "./still.mjs";
import { lookOf, subjectKey } from "./taxonomy.mjs";
import { validateSvg } from "./validate-svg.mjs";
import { buildFacets, editableColors, filterEntries, fullHex, PAGE_SIZE, parseFavorites, previewPath, recolorSvg } from "../../src/app/tools/svg-library/catalog.ts";

// Older items keep the checks they were imported under. Items from this batch on also need the pipeline's fields.
const PIPELINE_BATCH = 10;
const MULTI_SOURCE_BATCH = 11;
const catalog = readCatalog();
const TOTAL = 5045;
const index = readJson(shardPath("index"));
const list = index.entries;
const latest = index.latestBatch;
const search = (filters, favorites) => filterEntries(list, filters, favorites, latest);
const publicDir = new URL("../../public/", import.meta.url);
const ids = new Set();
const hashes = new Set();
const localPath = /^\/svg-library\/[a-z0-9-]+\/[a-z0-9.-]+\.(svg|txt|json)$/i;

function readLocal(path) {
  assert.match(path, localPath);
  assert(!path.includes(".."));
  return readFileSync(join(fileURLToPath(publicDir), path.slice(1)));
}

function inspectSvg(data) {
  const text = data.toString("utf8");
  assert.match(text, /<svg\b/);
  assert(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|<\s*(script|foreignObject|iframe|object|embed|a)\b|\son[a-z]+\s*=|@import|javascript\s*:/i.test(text));
  for (const match of text.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    assert(/^(#|data:image\/(png|jpeg|webp);)/i.test(match[1]), "Non-local SVG reference");
  }
  for (const match of text.matchAll(/url\(\s*["']?([^"')]+)/gi)) assert(match[1].startsWith("#"), "Non-local CSS URL");
  return text;
}

const requestedBatch = process.argv.find((arg) => /^--batch=\d+$/.test(arg));
const selectedBatch = requestedBatch ? Number(requestedBatch.split("=")[1]) : null;
const checked = catalog.filter((item) => selectedBatch === null || (item.batch ?? 1) === selectedBatch);
assert(checked.length > 0, "Unknown batch");
function hasUrl(value) {
  if (Array.isArray(value)) return value.some(hasUrl);
  return value !== null && typeof value === "object" && Object.entries(value).some(([key, child]) => key === "url" || hasUrl(child));
}
assert.equal(new Set(catalog.map((x) => x.id)).size, catalog.length);
assert.equal(new Set(catalog.map((x) => x.assetSha256)).size, catalog.length);
for (const item of checked) {
  assert(!ids.has(item.id), item.id); ids.add(item.id);
  const file = readLocal(item.assetPath);
  assert.equal(file.length, item.bytes);
  const hash = createHash("sha256").update(file).digest("hex");
  assert.equal(hash, item.assetSha256);
  assert(!hashes.has(hash)); hashes.add(hash);
  // Items from npm packages are pinned by version and integrity hash, not by a Git hash.
  if (item.sourceBlobSha || (item.batch ?? 1) < MULTI_SOURCE_BATCH) assert.match(item.sourceBlobSha, /^[a-f0-9]{40}$/);
  assert.match(item.sourceUrl, item.sourceBlobSha ? /^https:\/\/github\.com\// : /^https:\/\/(github\.com|unpkg\.com|icon-sets\.iconify\.design)\//);
  assert(item.author && item.license && item.techniques.length);
  assert(readLocal(item.licensePath).length);
  inspectSvg(file);
  if (item.specPath) {
    const spec = readLocal(item.specPath);
    assert.equal(createHash("sha256").update(spec).digest("hex"), item.specSha256);
    assert.match(item.specSourceBlobSha, /^[a-f0-9]{40}$/);
    assert.match(item.specSourceUrl, /^https:\/\/github\.com\/vega\/vega-lite\/blob\//);
    assert.equal(hasUrl(JSON.parse(spec.toString("utf8"))), false, "External chart data");
    assert.equal(item.animated, false);
  }
  const still = inspectSvg(readLocal(item.stillPath));
  if (item.animated) {
    assert.notEqual(item.stillPath, item.assetPath);
    assert(!/<\s*(animate|animateTransform|animateMotion|set)\b/i.test(still));
  } else assert.equal(item.stillPath, item.assetPath);
}

// Items imported before the pipeline keep their IDs, because saved favorites point at them.
const legacyIds = catalog.filter((item) => (item.batch ?? 1) < PIPELINE_BATCH).map((item) => item.id).sort();
assert.equal(legacyIds.length, 2194);
assert.equal(sha256(legacyIds.join("\n")), "fbab4fdf99096117087f977e1d5029a225ff6210d6db77fb2e3cffca09cbb980");

const manifest = readJson(MANIFEST_PATH);
for (const [name, source] of Object.entries(manifest.sources)) assert.deepEqual(sourceProblems(source), [], name);
const REQUIRED = "id title description category collection author license licensePath sourceUrl sourceRepo sourcePath rawSourceSha256 assetSha256 assetPath stillPath style techniques tags bytes adaptation homepage batch normalizationVersion".split(" ");
const REQUIRED_SINCE_11 = "authorUrl licenseUrl sourceVersion importedAt".split(" ");
const piped = catalog.filter((item) => (item.batch ?? 1) >= PIPELINE_BATCH);
const active = Object.values(manifest.sources).filter((source) => source.status === "active");
for (const item of piped) {
  const recent = item.batch >= MULTI_SOURCE_BATCH;
  for (const field of recent ? [...REQUIRED, ...REQUIRED_SINCE_11] : REQUIRED) assert(item[field] !== undefined && item[field] !== "", `${item.id}: ${field}`);
  assert(Array.isArray(item.aliases) && typeof item.animated === "boolean", item.id);
  const source = active.find((entry) => entry.collection === item.collection && entry.repository === item.sourceRepo);
  assert(source, `${item.id}: source is not active in the manifest`);
  assert(source.expectedVariants[item.variant ?? "default"], `${item.id}: ${item.variant}`);
  assert(item.id.startsWith(`${source.idPrefix}-${item.variant ? `${item.variant}-` : ""}`), item.id);
  assert.match(item.rawSourceSha256, /^[a-f0-9]{64}$/);
  if (item.sourceCommit) assert(decodeURIComponent(item.sourceUrl).startsWith(`${item.sourceRepo}/blob/${item.sourceCommit}/${item.sourcePath.split("#")[0]}`), item.id);
  if (recent) {
    assert.equal(item.provenance, "verified");
    assert.equal(item.sourceVersion, source.pinnedCommit ?? `${source.package}@${source.version}`, item.id);
    const license = LICENSES[source.license];
    assert.equal(item.license, license.label, item.id);
    assert.equal(item.licenseUrl, source.licenseUrl, item.id);
    assert.equal(Boolean(item.attribution), license.attribution, `${item.id}: attribution`);
  }
  const svg = readLocal(item.assetPath).toString("utf8");
  assert.deepEqual(validateSvg(svg), [], item.id);
  assert.equal(hasMotion(svg), item.animated, `${item.id}: animated`);
  if (item.animated) {
    const still = readLocal(item.stillPath).toString("utf8");
    assert.deepEqual(validateSvg(still), [], item.stillPath);
    assert.equal(hasMotion(still), false, item.stillPath);
  }
  if (item.normalizationVersion === NORMALIZATION_VERSION) assert.equal(normalizeSvg(svg), svg, `${item.id} is not normalized`);
}
// The reports must describe what is in the catalog.
for (const path of [REJECTIONS_PATH, DUPLICATES_PATH]) {
  for (const [run, record] of Object.entries(readJson(path))) {
    const [batch, name, variant] = run.split("/");
    const found = piped.filter((item) => `batch-${item.batch}` === batch && item.collection === manifest.sources[name].collection && (item.variant ?? "default") === variant);
    assert.equal(found.length, record.imported, `${run} in ${path}`);
  }
}
const { repeats } = new DuplicateIndex(withSource(catalog));
assert.deepEqual(repeats.filter(({ id }) => piped.some((item) => item.id === id)), [], "Repeated artwork");
assert(indexIsCurrent(), "catalog/index.json is out of date. Run npm run svg-library:build.");

// The validator has to refuse unsafe or broken files, not only pass good ones.
const wrap = (body, attributes = 'viewBox="0 0 24 24"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;
const shape = '<path d="M0 0h4"/>';
assert.deepEqual(validateSvg(wrap(`<defs><clipPath id="a">${shape}</clipPath></defs><g clip-path="url(#a)">${shape}</g>`)), []);
const UNSAFE = {
  script: wrap(`<script>alert(1)</script>${shape}`), foreignObject: wrap(`<foreignObject/>${shape}`), iframe: wrap(`<iframe/>${shape}`), object: wrap(`<object/>${shape}`), embed: wrap(`<embed/>${shape}`),
  link: wrap(`<a href="#x">${shape}</a>`), event: wrap('<path d="M0 0h4" onclick="x()"/>'), "root event": wrap(shape, 'viewBox="0 0 24 24" onload="x()"'),
  javascript: wrap('<use href="java&#115;cript:x()"/>'), "remote use": wrap('<use href="https://example.com/a.svg#b"/>'), "remote image": wrap('<image href="//example.com/a.png"/>'), "SVG data image": wrap('<image href="data:image/svg+xml;base64,AAAA"/>'),
  "remote fill": wrap('<path d="M0 0h4" fill="url(https://example.com/a#b)"/>'), "remote filter": wrap('<path d="M0 0h4" style="filter:url(//example.com/a#b)"/>'), "missing id": wrap('<path d="M0 0h4" fill="url(#gone)"/>'),
  "CSS import": wrap(`<style>@import "https://example.com/a.css";</style>${shape}`), "escaped CSS": wrap(`<style>@\\69mport "a";</style>${shape}`), "stylesheet instruction": `<?xml-stylesheet href="a.css"?>${wrap(shape)}`, entity: `<!DOCTYPE svg [<!ENTITY a "b">]>${wrap(shape)}`,
  "animated link": wrap('<use id="a" href="#a"><set attributeName="href" to="javascript:x()"/></use>'),
  "bad XML": wrap("<g>"), "two roots": wrap(shape) + wrap(shape), "no root": "<g/>", "no viewBox": wrap(shape, ""), "broken viewBox": wrap(shape, 'viewBox="0 0 0 24"'), "broken size": wrap(shape, 'viewBox="0 0 24 24" width="-4"'),
  "empty path": wrap('<path d=""/>'), "broken path": wrap('<path d="M0 0 <"/>'), "nothing drawn": wrap("<g/>"),
};
for (const [name, svg] of Object.entries(UNSAFE)) assert(validateSvg(svg).length > 0, `Validator accepted: ${name}`);
assert.equal(gitBlobSha(Buffer.from("hello\n")), "ce013625030ba8dba906f756967f9e9ca394464a");

assert.equal(PAGE_SIZE, 24);
assert.equal(index.total, catalog.length);
assert.equal(list.length, catalog.length);
assert.equal(catalog.length, TOTAL);
assert.equal(search().length, catalog.length);
assert.equal(search({ query: "car" })[0].title.toLowerCase().split(" ").includes("car"), true);
assert(search({ query: "linearGradient" }).length > 0);
for (const [query, title] of [["automobile", "car"], ["residence", "home"], ["envelope", "mail"], ["statistics", "chart"], ["magnifier", "magnifying"], ["gear", "cog"], ["profile", "user"], ["remove", "trash"]]) {
  assert(search({ query }).some((item) => item.title.toLowerCase().split(" ").includes(title)), `${query} should find ${title}`);
}
assert(search({ category: "Weather", motionOnly: true }).every((x) => x.category === "Weather" && x.animated));
assert.equal(search({ favoritesOnly: true }, [list[0].id]).length, 1);
assert.equal(search({ query: "zzzz-no-such-artwork" }).length, 0);
assert.deepEqual(parseFavorites('["one","one",1,"two"]'), ["one", "two"]);
assert.deepEqual(parseFavorites("invalid"), []);
const animated = list.find((x) => x.animated);
assert.equal(previewPath(animated, false), animated.stillPath);
assert.equal(previewPath(animated, true), animated.assetPath);
const still = list.find((x) => !x.animated);
assert.equal(previewPath(still, true), still.assetPath);

const added = search({ newOnly: true });
assert.equal(latest, 11);
assert.equal(added.length, catalog.filter((item) => item.batch === latest).length);
assert(new Set(added.map((item) => item.collection)).size >= 10, "The batch leans on too few sources");
const perSubject = new Map();
for (const item of catalog.filter((entry) => entry.batch === latest && !["pattern", "motion", "illustration"].includes(entry.style))) {
  const key = `${lookOf(item)}:${subjectKey(item.title)}`;
  perSubject.set(key, (perSubject.get(key) ?? 0) + 1);
}
assert.deepEqual([...perSubject].filter(([, count]) => count > 1), [], "One subject was imported twice in the same look");
// The gallery files Heroicons by subject. The older records keep the category they were imported with.
assert.equal(search({ collection: "heroicons", category: "Color icons" }).length, 0);
assert(list.find((item) => item.id === "heroicons-outline-home").mono);
assert(!list.find((item) => item.collection === "fluent-emoji").mono);
assert.equal(freezeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><path d="M0 0h2" opacity="0"><animate attributeName="opacity" fill="freeze" values="0;1"/></path></svg>'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><path d="M0 0h2" opacity="1"/></svg>\n');
assert(search({ sort: "newest" })[0].batch === latest);
const facets = buildFacets(index);
for (const [facet, filter] of [["categories", "category"], ["collections", "collection"], ["variants", "variant"], ["styles", "style"], ["licenses", "license"]]) {
  assert(facets[facet].length > 1, facet);
  for (const { value, count } of facets[facet]) assert.equal(search({ [filter]: value }).length, count, `${facet}: ${value}`);
}
assert.equal(search({ collection: "bioicons", category: "Science & education" }).length, 500);
assert(search({ query: "microscope", collection: "bioicons" }).length > 0);
for (const item of catalog.filter((entry) => entry.collection === "bioicons")) {
  assert.equal(item.collectionName, "Bioicons");
  if (item.authorUrl) assert.match(item.authorUrl, /^https?:\/\//);
  const licenseDirectory = { "CC0-1.0": "cc-0", "CC BY 4.0": "cc-by-4.0" }[item.license];
  assert(licenseDirectory, item.license);
  const prefix = "https://github.com/duerrsimon/bioicons/blob/30f1dd71314bf99d22668318769e5f91834660ee/static/icons/";
  assert(item.sourceUrl.startsWith(prefix + licenseDirectory + "/"), item.sourceUrl);
}
assert.equal(search({ collection: "tabler-icons", category: "UI icons" }).length, 500);
assert(search({ query: "accessibility", collection: "tabler-icons" }).length > 0);
assert.equal(catalog.filter((x) => x.specPath).length, 54);
assert.equal(search({ category: "Data visualization", collection: "vega-lite" }).length, 54);
assert(search({ query: "donut", category: "Data visualization" }).some((x) => x.id === "vega-lite-arc-donut"));
assert.equal(catalog.filter((item) => item.collection === "pattern-monster" && item.batch === 2).length, 150);
assert(search({ query: "waves", category: "Patterns", collection: "pattern-monster" }).length > 0);
assert.equal(new Set(search().slice(0, 10).map((x) => x.collection)).size, 10);
const sample = '<svg><path fill="#fff" stroke="#123456" d="M0 0" id="hex"/><path fill="url(#fff)"/></svg>';
assert.deepEqual(editableColors(sample), ["#fff", "#123456"]);
assert.equal(fullHex("#fff"), "#ffffff");
assert.equal(recolorSvg(sample, { "#fff": "#abcdef" }), sample.replace('fill="#fff"', 'fill="#abcdef"'));
assert.equal(recolorSvg(sample, { "#fff": "url(https://bad.invalid)" }), sample);
assert.equal(recolorSvg(sample, {}), sample);
console.log(`SVG library: ${catalog.length} unique assets; checked ${checked.length} files, ${catalog.filter((x) => x.animated).length} motion previews, ${Object.keys(UNSAFE).length} unsafe samples refused, integrity/provenance/filter checks passed.`);
