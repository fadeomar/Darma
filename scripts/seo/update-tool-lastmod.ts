import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { getToolRegistry } from "../../src/features/tools/registry";

// Use a full checkout. Route-level history is a conservative lower bound;
// do not advance every tool when shared infrastructure changes.
const ref = process.argv[2] ?? "HEAD";
const shallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { encoding: "utf8" }).trim();
if (shallow === "true") throw new Error("Fetch full Git history before refreshing tool lastmod.");

const dates = Object.fromEntries(getToolRegistry().list().map((tool) => {
  const date = execFileSync("git", ["log", "-1", "--no-merges", "--format=%cs", ref, "--", `src/app/tools/${tool.id}`], { encoding: "utf8" }).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`No verified route history for ${tool.id}`);
  return [tool.id, date];
}).sort(([left], [right]) => left.localeCompare(right)));

writeFileSync("src/features/tools/seo/toolLastModified.json", JSON.stringify(dates, null, 2) + "\n");
console.log(`Recorded ${Object.keys(dates).length} route history dates from ${ref}.`);
