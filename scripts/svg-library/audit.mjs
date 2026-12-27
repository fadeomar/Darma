import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { editableColors, filterEntries, fullHex, PAGE_SIZE, parseFavorites, previewPath, recolorSvg } from "../../src/app/tools/svg-library/catalog.ts";

const catalogDir = new URL("../../src/app/tools/svg-library/", import.meta.url);
const catalog = ["catalog.json", "catalog-tabler.json", "catalog-bioicons.json"].flatMap((name) =>
  JSON.parse(readFileSync(new URL(name, catalogDir), "utf8")),
);
const publicDir = new URL("../../public/", import.meta.url);
const ids = new Set();
const hashes = new Set();
const localPath = /^\/svg-library\/[a-z0-9-]+\/[a-z0-9.-]+\.(svg|txt|json)$/i;

function readLocal(path) {
  assert.match(path, localPath);
  assert(!path.includes(".."));
  return readFileSync(join(publicDir.pathname, path.slice(1)));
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
  assert.match(item.sourceBlobSha, /^[a-f0-9]{40}$/);
  assert.match(item.sourceUrl, /^https:\/\/github\.com\//);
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
assert.equal(PAGE_SIZE, 24);
assert.equal(filterEntries(catalog, "", "all", false, false, []).length, catalog.length);
assert(filterEntries(catalog, "car", "all", false, false, []).length > 0);
assert(filterEntries(catalog, "linearGradient", "all", false, false, []).length > 0);
assert(filterEntries(catalog, "", "Weather", true, false, []).every((x) => x.category === "Weather" && x.animated));
assert.equal(filterEntries(catalog, "", "all", false, true, [catalog[0].id]).length, 1);
assert.equal(filterEntries(catalog, "zzzz-no-such-artwork", "all", false, false, []).length, 0);
assert.deepEqual(parseFavorites('["one","one",1,"two"]'), ["one", "two"]);
assert.deepEqual(parseFavorites("invalid"), []);
const animated = catalog.find((x) => x.animated);
assert.equal(previewPath(animated, false), animated.stillPath);
assert.equal(previewPath(animated, true), animated.assetPath);
assert.equal(catalog.length, 2194);
const expansion = filterEntries(catalog, "", "all", false, false, [], "all", true);
assert.equal(expansion.length, 500);
assert(expansion.every((item) => item.collection === "bioicons" && item.batch === 9));
assert.equal(filterEntries(catalog, "", "Science & education", false, false, [], "bioicons").length, 500);
assert(filterEntries(catalog, "microscope", "Science & education", false, false, [], "bioicons").length > 0);
for (const item of expansion) {
  assert.equal(item.collectionName, "Bioicons");
  if (item.authorUrl) assert.match(item.authorUrl, /^https?:\/\//);
  const licenseDirectory = { "CC0-1.0": "cc-0", "CC BY 4.0": "cc-by-4.0" }[item.license];
  assert(licenseDirectory, item.license);
  const prefix = "https://github.com/duerrsimon/bioicons/blob/30f1dd71314bf99d22668318769e5f91834660ee/static/icons/";
  assert(item.sourceUrl.startsWith(prefix + licenseDirectory + "/"), item.sourceUrl);
}
assert.equal(filterEntries(catalog, "", "UI icons", false, false, [], "tabler-icons").length, 500);
assert(filterEntries(catalog, "accessibility", "UI icons", false, false, [], "tabler-icons").length > 0);
assert.equal(catalog.filter((x) => x.specPath).length, 54);
assert.equal(filterEntries(catalog, "", "Data visualization", false, false, []).length, 54);
assert(filterEntries(catalog, "donut", "Data visualization", false, false, []).some((x) => x.id === "vega-lite-arc-donut"));
assert.equal(filterEntries(catalog, "", "all", false, false, [], "pattern-monster").length, 150);
assert.equal(filterEntries(catalog, "waves", "Patterns", false, false, [], "pattern-monster").length > 0, true);
assert(filterEntries(catalog, "", "all", false, false, [], "all", false, "newest")[0].batch === 9);
assert.equal(new Set(filterEntries(catalog, "", "all", false, false, []).slice(0, 10).map((x) => x.collection)).size, 10);
const sample = '<svg><path fill="#fff" stroke="#123456" d="M0 0" id="hex"/><path fill="url(#fff)"/></svg>';
assert.deepEqual(editableColors(sample), ["#fff", "#123456"]);
assert.equal(fullHex("#fff"), "#ffffff");
assert.equal(recolorSvg(sample, { "#fff": "#abcdef" }), sample.replace('fill="#fff"', 'fill="#abcdef"'));
assert.equal(recolorSvg(sample, { "#fff": "url(https://bad.invalid)" }), sample);
assert.equal(recolorSvg(sample, {}), sample);
console.log(`SVG library: ${catalog.length} unique assets; checked ${checked.length} files, ${catalog.filter((x) => x.animated).length} motion previews, integrity/provenance/filter checks passed.`);
