import { STYLE_HOSTS } from "../preview/policy";
import { isImageMimeType } from "./assets";
import { findReferences } from "./references";
import type { ProjectAsset, ProjectMetadata, ProjectSource } from "./types";

export type ReviewIssue = {
  severity: "error" | "warning";
  /** Editor section to open: details, code, assets or attribution. */
  area: "details" | "code" | "assets" | "attribution";
  message: string;
};

/** Licences that allow redistribution. Anything else needs a person to confirm. */
export const REDISTRIBUTABLE_LICENSES = [
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "0BSD",
  "Unlicense",
  "CC0-1.0",
  "CC-BY-4.0",
  "CC-BY-SA-4.0",
  "MPL-2.0",
  "GPL-3.0",
  "LGPL-3.0",
  "AGPL-3.0",
] as const;

const NO_NOTICE_NEEDED = new Set(["Unlicense", "CC0-1.0", "0BSD"]);

export function isClearLicense(license: string): boolean {
  return (REDISTRIBUTABLE_LICENSES as readonly string[]).includes(license);
}

export type ReviewInput = {
  title: string;
  slug: string;
  metadata: ProjectMetadata;
  source: ProjectSource;
  assets: readonly ProjectAsset[];
};

/** Publishing rules. Runs in the editor for early feedback and on the server as the gate. */
export function reviewProject({ title, slug, metadata, source, assets }: ReviewInput): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  const error = (area: ReviewIssue["area"], message: string) => issues.push({ severity: "error", area, message });
  const warn = (area: ReviewIssue["area"], message: string) => issues.push({ severity: "warning", area, message });

  if (!title.trim()) error("details", "Add a title.");
  if (!slug.trim()) error("details", "Add a web address (slug).");
  if (!metadata.shortDescription.trim()) error("details", "Add a short description. Search engines and project lists show it.");
  if (metadata.mainCategory.length === 0) error("details", "Choose at least one category, so visitors can find the project.");

  if (!source.html.trim() && !source.js.trim()) error("code", "Add some HTML or JavaScript. The project is empty.");

  const files = new Map(assets.map((asset) => [asset.path, asset]));
  if (metadata.thumbnail) {
    const thumbnail = files.get(metadata.thumbnail);
    if (!thumbnail || !isImageMimeType(thumbnail.mimeType)) {
      error("details", "The chosen thumbnail is no longer in the project files. Choose another or remove it.");
    }
  }

  const references = findReferences(source);
  for (const path of references.local) {
    if (/\.(?:tsx?|jsx|vue|svelte|s[ac]ss|less)$/i.test(path)) {
      error("code", `"${path}" needs a build step, which Explore does not run. Use the built HTML, CSS and JavaScript.`);
    } else if (/\.\w+$/.test(path) && !files.has(path)) {
      warn("assets", `The code refers to "${path}", but that file has not been uploaded.`);
    }
  }
  for (const url of references.externalCode) {
    if (/^http:/i.test(url) || !isAllowedLibrary(url)) {
      warn("code", `"${url}" will be blocked. Upload the file, or use an approved library host over https.`);
    }
  }
  for (const url of references.insecure) warn("code", `"${url}" will be blocked because it does not use https.`);
  if (/\b(?:alert|confirm|prompt)\s*\(/.test(source.js)) {
    warn("code", "alert(), confirm() and prompt() do nothing in Explore projects. Show messages in the page instead.");
  }

  const { attribution } = metadata;
  if (attribution.origin === "third-party") {
    if (!attribution.sourceUrl) error("attribution", "Add the link to the original project.");
    if (!attribution.author) error("attribution", "Name the original author.");
    if (!attribution.license) {
      error("attribution", 'Record the licence, or choose "Unknown".');
    } else if (!isClearLicense(attribution.license)) {
      if (attribution.rightsConfirmed) warn("attribution", "The licence is unclear. You have confirmed Darma may republish this code.");
      else error("attribution", "The licence is unclear. Confirm that Darma has permission to republish this code.");
    } else if (!NO_NOTICE_NEEDED.has(attribution.license) && !attribution.notice) {
      warn("attribution", `${attribution.license} asks for the copyright notice to stay with the code. Add it under "Copyright notice".`);
    }
  }

  return issues;
}

function isAllowedLibrary(url: string): boolean {
  try {
    return STYLE_HOSTS.includes(new URL(url, "https://example.test").hostname);
  } catch {
    return false;
  }
}

export function hasBlockingIssue(issues: readonly ReviewIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}
