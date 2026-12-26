import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { filterEntries, PAGE_SIZE, parseFavorites, previewPath } from "../../src/app/tools/svg-library/catalog.ts";

const catalog = JSON.parse(readFileSync(new URL("../../src/app/tools/svg-library/catalog.json", import.meta.url), "utf8"));
const publicDir = new URL("../../public/", import.meta.url);
const ids = new Set();
const hashes = new Set();
const localPath = /^\/svg-library\/[a-z0-9-]+\/[a-z0-9.-]+\.(svg|txt)$/i;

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

for (const item of catalog) {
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
console.log(`SVG library: ${catalog.length} unique assets, ${catalog.filter((x) => x.animated).length} motion previews, integrity/provenance/filter checks passed.`);
