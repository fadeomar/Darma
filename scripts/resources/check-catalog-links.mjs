// Checks active catalogue links and keeps the results, so the next run only does what is left.
// Usage: npm run resources:links -- [--budget=55] [--max-age-days=30] [--limit=50]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyLink, needsCheck } from "./lib/link-evidence.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EVIDENCE = path.join(ROOT, "docs/atlas/resource-link-evidence.json");
const args = Object.fromEntries(process.argv.slice(2).map((arg) => arg.replace(/^--/, "").split("=")));
const number = (name, fallback) => (Number(args[name]) > 0 ? Number(args[name]) : fallback);
const deadline = Date.now() + number("budget", 55) * 1000;
const TIMEOUT_MS = 15_000;
const WORKERS = 10;
const PER_HOST = 2;

const catalog = ["resources.catalog.json", "curated-resources.json"].flatMap((file) => JSON.parse(fs.readFileSync(path.join(ROOT, "src/features/resources", file), "utf8")));
const active = catalog.filter((resource) => resource.review.status !== "archived");
const evidence = fs.existsSync(EVIDENCE) ? JSON.parse(fs.readFileSync(EVIDENCE, "utf8")) : {};
const queue = active
  .filter((resource) => needsCheck(evidence[resource.id], resource.url, Date.now(), number("max-age-days", 30)))
  .sort((a, b) => Number(b.featured) - Number(a.featured))
  .slice(0, number("limit", Infinity));
const planned = queue.length;

async function request(url) {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; link-check/1.0)", accept: "text/html,*/*;q=0.8" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { url, status: response.status, finalUrl: response.url, body: (await response.text().catch(() => "")).slice(0, 20_000) };
  } catch (error) {
    return { url, status: null, error: String(error?.cause?.code ?? error?.name ?? error) };
  }
}

const hosts = new Map();
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let checked = 0;

async function worker() {
  while (queue.length && Date.now() < deadline) {
    const index = queue.findIndex((resource) => (hosts.get(new URL(resource.url).host) ?? 0) < PER_HOST);
    if (index < 0) { await pause(100); continue; }
    const [resource] = queue.splice(index, 1);
    const host = new URL(resource.url).host;
    hosts.set(host, (hosts.get(host) ?? 0) + 1);
    let answer = await request(resource.url);
    if (answer.status === null || answer.status >= 500 || answer.status === 429) { await pause(1500); answer = await request(resource.url); }
    const result = classifyLink(answer);
    evidence[resource.id] = {
      url: resource.url, result, status: answer.status, checkedAt: new Date().toISOString(),
      ...(result === "redirected" || result === "parked" ? { finalUrl: answer.finalUrl } : {}),
      ...(answer.error ? { error: answer.error } : {}),
    };
    hosts.set(host, hosts.get(host) - 1);
    checked += 1;
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));

const activeIds = new Set(active.map((resource) => resource.id));
const sorted = Object.fromEntries(Object.entries(evidence).filter(([id]) => activeIds.has(id)).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(EVIDENCE, `${JSON.stringify(sorted, null, 2)}\n`);

const counts = {};
for (const entry of Object.values(sorted)) counts[entry.result] = (counts[entry.result] ?? 0) + 1;
console.log(`Checked ${checked} of ${planned} due links. ${queue.length} left for the next run.`);
console.log(`Evidence for ${Object.keys(sorted).length} of ${active.length} active resources: ${JSON.stringify(counts)}`);
for (const [id, entry] of Object.entries(sorted)) if (["broken", "parked", "insecure"].includes(entry.result)) console.log(`${entry.result.toUpperCase()}: ${id} ${entry.url}`);
