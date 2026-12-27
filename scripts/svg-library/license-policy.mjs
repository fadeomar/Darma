/** Licences the library may redistribute. Anything that is not listed here cannot be imported. */
export const LICENSES = {
  MIT: { label: "MIT", attribution: false },
  ISC: { label: "ISC", attribution: false },
  "ISC + MIT": { label: "ISC + MIT", attribution: false },
  "BSD-2-Clause": { label: "BSD-2-Clause", attribution: false },
  "BSD-3-Clause": { label: "BSD-3-Clause", attribution: false },
  "Apache-2.0": { label: "Apache-2.0", attribution: false },
  "CC0-1.0": { label: "CC0-1.0", attribution: false },
  "CC-BY-3.0": { label: "CC BY 3.0", attribution: true, legalCode: "https://creativecommons.org/licenses/by/3.0/legalcode" },
  "CC-BY-4.0": { label: "CC BY 4.0", attribution: true, legalCode: "https://creativecommons.org/licenses/by/4.0/legalcode" },
};
export const STATUSES = ["active", "paused", "excluded"];

/** Returns what is wrong with a manifest record. An empty list means it can be used as its status says. */
export function sourceProblems(source) {
  const problems = [];
  for (const field of ["name", "status", "repository", "homepage", "sourceType", "license", "licenseUrl", "redistribution", "attribution", "notes"]) if (!source[field]) problems.push(`missing ${field}`);
  if (!STATUSES.includes(source.status)) problems.push(`unknown status ${source.status}`);
  if (source.status !== "active") return source.reason ? problems : [...problems, "missing reason"];
  if (!LICENSES[source.license]) problems.push(`licence ${source.license} is not allowed`);
  if (source.sourceType === "git" ? !/^[a-f0-9]{40}$/.test(source.pinnedCommit ?? "") : !(/^\d+\.\d+\.\d+$/.test(source.version ?? "") && source.integrity?.startsWith("sha512-"))) problems.push("not pinned");
  if (!source.licenseFile && !source.licenseText && !source.notice) problems.push("no licence notice");
  if (!Object.keys(source.expectedVariants ?? {}).length) problems.push("no variants");
  return problems;
}
