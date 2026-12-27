/**
 * Lists the sources in source-manifest.json and checks each record against the licence policy.
 *
 *   node scripts/svg-library/discover-sources.mjs            offline check
 *   node scripts/svg-library/discover-sources.mjs --online   also reports newer npm versions
 */
import { MANIFEST_PATH, readCatalog, readJson } from "./catalog-store.mjs";
import { sourceProblems } from "./license-policy.mjs";

const online = process.argv.includes("--online");
const sources = Object.entries(readJson(MANIFEST_PATH).sources);
const counts = Map.groupBy(readCatalog(), (entry) => entry.collection);
const rows = await Promise.all(sources.map(async ([key, source]) => {
  const problems = sourceProblems(source);
  let latest = "";
  if (online && source.package) {
    const response = await fetch(`https://registry.npmjs.org/${source.package}/latest`).catch(() => null);
    const version = response?.ok ? (await response.json()).version : "unknown";
    latest = version === source.version ? "current" : `newer: ${version}. Read its licence again before moving the pin`;
  }
  if (problems.length) process.exitCode = 1;
  return { source: key, status: source.status, licence: source.license, items: counts.get(source.collection)?.length ?? 0, problems: problems.join("; "), ...(online ? { latest } : {}) };
}));
console.table(rows);
