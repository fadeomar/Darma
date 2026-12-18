import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.argv[2] ?? ".next/static";
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  }));
  return files.flat();
}
const files = (await walk(root)).filter(path => /\.(js|css)$/.test(path));
if (!files.length) throw new Error("No built JS/CSS assets found");
const assets = await Promise.all(files.map(async path => {
  const bytes = await readFile(path);
  return { path, type: path.endsWith(".css") ? "css" : "js", bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
}));
assets.sort((a, b) => b.gzipBytes - a.gzipBytes || a.path.localeCompare(b.path));
const totals = Object.fromEntries(["js", "css"].map(type => [type, assets.filter(a => a.type === type).reduce((sum, a) => sum + a.gzipBytes, 0)]));
const budget = process.env.PERF_MAX_ASSET_GZIP_BYTES;
if (budget !== undefined && (!Number.isSafeInteger(Number(budget)) || Number(budget) <= 0)) throw new Error("Invalid PERF_MAX_ASSET_GZIP_BYTES");
const violations = budget === undefined ? [] : assets.filter(a => a.gzipBytes > Number(budget));
console.log(JSON.stringify({ root, totals, assets, violations }, null, 2));
if (violations.length) process.exitCode = 1;
