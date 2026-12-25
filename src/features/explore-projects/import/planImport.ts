import { ASSET_LIMITS, checkAsset, formatBytes } from "../domain/assets";
import { getAttribute, toLocalPath } from "../domain/references";
import { EMPTY_ATTRIBUTION, type ProjectAttribution, type ProjectSource } from "../domain/types";
import { ImportError, type ImportFile, type ImportFileSet, type SkippedFile } from "./readZip";

export type ImportPlan = {
  entryPath: string;
  title: string;
  source: ProjectSource;
  assets: ImportFile[];
  skipped: SkippedFile[];
  /** Plain-language explanations of anything the import decided. */
  notes: string[];
  attribution: ProjectAttribution;
};

const decodeText = (bytes: Uint8Array) => new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
const directoryOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

/** Pages that could be the project, best guess first. */
export function findEntryPages(files: readonly ImportFile[]): string[] {
  const score = (path: string) => {
    const depth = path.split("/").length;
    const isIndex = /(?:^|\/)index\.html?$/i.test(path) ? 0 : 100;
    // CodePen exports hold editable parts in src/ and the working page in dist/.
    const folder = /(?:^|\/)(?:dist|build|docs)\//i.test(path) ? -5 : /(?:^|\/)src\//i.test(path) ? 5 : 0;
    return isIndex + depth + folder;
  };
  return files
    .map((file) => file.path)
    .filter((path) => /\.html?$/i.test(path))
    .sort((a, b) => score(a) - score(b) || a.localeCompare(b));
}

/** Resolves "." and ".." against a folder. Returns null if it climbs out of the project. */
function resolvePath(folder: string, reference: string): string | null {
  const parts = folder.split("/").filter(Boolean);
  for (const part of reference.split("/")) {
    if (part === "..") {
      if (parts.length === 0) return null;
      parts.pop();
    } else if (part && part !== ".") {
      parts.push(part);
    }
  }
  return parts.join("/");
}

function rebaseCssUrls(css: string, folder: string): string {
  if (!folder) return css;
  const rebase = (reference: string) => {
    const local = toLocalPath(reference);
    if (!local || local.startsWith("/")) return reference;
    const suffix = reference.match(/[?#].*$/)?.[0] ?? "";
    const path = resolvePath(folder, local);
    return path === null ? reference : path + suffix;
  };
  return css
    .replace(/url\(\s*(["']?)([^)"']+)\1\s*\)/gi, (_match, quote: string, value: string) => `url(${quote}${rebase(value.trim())}${quote})`)
    .replace(/(@import\s+)(["'])([^"']+)\2/gi, (_match, start: string, quote: string, value: string) => `${start}${quote}${rebase(value)}${quote}`);
}

function readAttribution(files: readonly ImportFile[]): ProjectAttribution {
  const byDepth = [...files].sort((a, b) => a.path.split("/").length - b.path.split("/").length);
  const text = (pattern: RegExp) => {
    const file = byDepth.find((item) => pattern.test(item.path));
    return file ? decodeText(file.bytes) : "";
  };
  const license = text(/(?:^|\/)(?:licen[cs]e|copying)(?:\.(?:md|txt))?$/i);
  const readme = text(/(?:^|\/)readme\.(?:md|txt)$/i);
  const pen = `${readme}\n${license}`.match(/https:\/\/codepen\.io\/([\w-]+)\/(?:pen|details|full)\/\w+/i);

  return {
    ...EMPTY_ATTRIBUTION,
    origin: pen || license ? "third-party" : "original",
    sourceUrl: pen?.[0] ?? "",
    author: pen?.[1] ?? "",
    license: detectLicense(license),
    notice: license.trim().slice(0, 5_000),
  };
}

export function detectLicense(text: string): string {
  if (!text.trim()) return "";
  if (/Permission is hereby granted, free of charge/i.test(text)) return "MIT";
  if (/Apache License[\s\S]{0,40}Version 2\.0/i.test(text)) return "Apache-2.0";
  if (/Mozilla Public License[\s\S]{0,20}2\.0/i.test(text)) return "MPL-2.0";
  if (/Redistribution and use in source and binary forms/i.test(text)) {
    return /Neither the name/i.test(text) ? "BSD-3-Clause" : "BSD-2-Clause";
  }
  if (/CC0 1\.0/i.test(text)) return "CC0-1.0";
  if (/This is free and unencumbered software/i.test(text)) return "Unlicense";
  if (/Permission to use, copy, modify, and\/or distribute/i.test(text)) return "ISC";
  return "unknown";
}

/**
 * Turns loose files into an editable project. One local stylesheet and one
 * local script move into the editor; anything more stays as separate files, so
 * load order and relative imports keep working.
 */
export function planImport({ files, skipped }: ImportFileSet, entryPath: string, fallbackTitle: string): ImportPlan {
  const entry = files.find((file) => file.path === entryPath);
  if (!entry) throw new ImportError("Choose which HTML page starts the project.");

  const root = directoryOf(entryPath);
  const notes: string[] = [];
  const allSkipped: SkippedFile[] = [...skipped];
  const attribution = readAttribution(files);

  const inside = new Map<string, ImportFile>();
  for (const file of files) {
    if (file === entry) continue;
    if (/\.md$/i.test(file.path) || /(?:^|\/)(?:licen[cs]e|copying)(?:\.txt)?$/i.test(file.path)) continue;
    if (!file.path.startsWith(root)) {
      allSkipped.push({ path: file.path, reason: `Outside the "${root}" folder that holds the chosen page.` });
    } else {
      inside.set(file.path.slice(root.length), { path: file.path.slice(root.length), bytes: file.bytes });
    }
  }

  let html = decodeText(entry.bytes);

  if (/<script[^>]+src\s*=\s*["'][^"']+\.(?:tsx?|jsx|vue|svelte)["']/i.test(html)) {
    throw new ImportError(
      "This project needs a build step (for example npm run build), which Explore does not run. Build it on your computer, then import the finished dist or build folder.",
    );
  }

  // "/images/a.png" would point at Darma itself, so make it project-relative.
  html = html.replace(/(\s(?:src|href|poster)\s*=\s*["'])\/(?!\/)([^"']*)/gi, (match, start: string, rest: string) => {
    const path = toLocalPath(rest);
    return path && inside.has(path) ? start + rest : match;
  });

  let css = "";
  const styles = [...html.matchAll(/<link\b[^>]*>/gi)].flatMap(([tag]) => {
    const path = toLocalPath(getAttribute(tag, "href") ?? "");
    return /stylesheet/i.test(getAttribute(tag, "rel") ?? "") && path && inside.has(path) ? [{ tag, path }] : [];
  });
  if (styles.length === 1 && !getAttribute(styles[0].tag, "media")) {
    const [{ tag, path }] = styles;
    css = rebaseCssUrls(decodeText(inside.get(path).bytes), directoryOf(path));
    html = html.replace(tag, () => "");
    inside.delete(path);
    notes.push(`"${path}" is now in the CSS tab.`);
  } else if (styles.length > 1) {
    notes.push(`${styles.length} stylesheets stay as separate files so they keep loading in order.`);
  }

  let js = "";
  let scriptType: ProjectSource["scriptType"] = "classic";
  const scripts = [...html.matchAll(/<script\b[^>]*>\s*<\/script\s*>/gi)].flatMap(([tag]) => {
    const path = toLocalPath(getAttribute(tag, "src") ?? "");
    return path && inside.has(path) ? [{ tag, path }] : [];
  });
  const isModule = scripts.length === 1 && getAttribute(scripts[0].tag, "type") === "module";
  if (scripts.length === 1 && !(isModule && directoryOf(scripts[0].path))) {
    const [{ tag, path }] = scripts;
    js = decodeText(inside.get(path).bytes);
    scriptType = isModule ? "module" : "classic";
    html = html.replace(tag, () => "");
    inside.delete(path);
    notes.push(`"${path}" is now in the JavaScript tab.`);
  } else if (scripts.length > 0) {
    notes.push(`${scripts.length === 1 ? "The module script stays as a separate file" : `${scripts.length} scripts stay as separate files`} so imports and load order keep working.`);
  }

  const assets: ImportFile[] = [];
  let total = 0;
  for (const file of inside.values()) {
    const check = checkAsset(file.path, file.bytes);
    if (check.ok === false) {
      allSkipped.push({ path: file.path, reason: /\.html?$/i.test(file.path) ? "Only one page is imported." : check.error });
    } else if (assets.length >= ASSET_LIMITS.maxFiles) {
      allSkipped.push({ path: file.path, reason: `A project can have up to ${ASSET_LIMITS.maxFiles} files.` });
    } else if (total + file.bytes.byteLength > ASSET_LIMITS.maxTotalBytes) {
      allSkipped.push({ path: file.path, reason: `Files can total up to ${formatBytes(ASSET_LIMITS.maxTotalBytes)}.` });
    } else {
      total += file.bytes.byteLength;
      assets.push({ path: check.path, bytes: file.bytes });
    }
  }

  const pageTitle = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1].replace(/&amp;/g, "&").trim();
  const title = (pageTitle && !/^(?:document|untitled|codepen\b.*)$/i.test(pageTitle) ? pageTitle : fallbackTitle).slice(0, 200);

  return {
    entryPath,
    title,
    source: { html: html.trim(), css: css.trim(), js: js.trim(), scriptType },
    assets,
    skipped: allSkipped,
    notes,
    attribution,
  };
}
