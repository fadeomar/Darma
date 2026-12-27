import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const CATALOG_DIR = join(ROOT, "src/app/tools/svg-library/catalog");
export const PUBLIC_DIR = join(ROOT, "public");
export const MANIFEST_PATH = join(ROOT, "scripts/svg-library/source-manifest.json");
export const REJECTIONS_PATH = join(ROOT, "docs/tools/svg-library-import-rejections.json");
export const DUPLICATES_PATH = join(ROOT, "docs/tools/svg-library-duplicates.json");

export const readJson = (path, fallback) => (fallback !== undefined && !existsSync(path) ? fallback : JSON.parse(readFileSync(path, "utf8")));
export const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const gitBlobSha = (data) => createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");

/** One entry per line keeps shards small and their diffs readable. */
export const toLines = (entries) => (entries.length ? `[\n${entries.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n` : "[]\n");
export const shardPath = (collection) => join(CATALOG_DIR, `${collection}.json`);
export const shardNames = () => readdirSync(CATALOG_DIR).filter((name) => name.endsWith(".json") && name !== "index.json").map((name) => name.slice(0, -5)).sort();
export const readShard = (collection) => readJson(shardPath(collection), []);
export const writeShard = (collection, entries) => writeFileSync(shardPath(collection), toLines(entries));
export const readCatalog = () => shardNames().flatMap(readShard);
export const readAsset = (assetPath) => readFileSync(join(PUBLIC_DIR, assetPath.slice(1)));
