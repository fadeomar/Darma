/**
 * Finds repeated artwork by file hash, source file, ID and drawn geometry.
 *
 *   node scripts/svg-library/dedupe-svg.mjs      checks the whole catalog
 */
import { pathToFileURL } from "node:url";
import { readAsset, readCatalog, sha256 } from "./catalog-store.mjs";
import { parseSvg, walk } from "./validate-svg.mjs";

const GEOMETRY = ["d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "points", "transform", "href", "xlink:href"];

/** The same shapes give the same signature even when colours, order of attributes or spacing differ. */
export function geometrySignature(source) {
  const svg = parseSvg(source);
  const shapes = [...walk(svg)].slice(1).map((node) => {
    const values = GEOMETRY.filter((name) => node.attributes[name] !== undefined)
      .map((name) => `${name}:${(node.attributes[name].match(/[a-z#]+|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map((part) => (Number.isFinite(Number(part)) ? String(Number(part)) : part)).join(" ")}`);
    return values.length ? `${node.name}(${values.join("|")})` : "";
  }).filter(Boolean);
  const filled = [svg, ...svg.children].some((node) => node.attributes.stroke && node.attributes.stroke !== "none") ? "stroke" : "fill";
  return sha256(`${svg.attributes.viewBox ?? ""};${filled};${shapes.join(";")}`);
}

/**
 * The file on GitHub without its revision, so a newer pin of the same file still matches.
 * Null when the source is not an SVG: one Pattern Monster or HTML file can hold several drawings.
 */
export const sourceKey = (entry) => (entry.sourceUrl.endsWith(".svg") ? entry.sourceUrl.replace(/\/blob\/[^/]+\//, "/") : null);

export class DuplicateIndex {
  constructor(entries = []) {
    this.maps = { "normalized-hash": new Map(), "source-path": new Map(), id: new Map(), geometry: new Map() };
    this.repeats = [];
    for (const entry of entries) {
      const hit = this.find(entry, entry.source);
      if (hit) this.repeats.push({ id: entry.id, ...hit });
      this.add(entry, entry.source);
    }
  }
  keys(entry, source) {
    return { "normalized-hash": entry.assetSha256, "source-path": sourceKey(entry), id: entry.id, geometry: geometrySignature(source) };
  }
  find(entry, source) {
    for (const [reason, key] of Object.entries(this.keys(entry, source))) {
      const kept = key && this.maps[reason].get(key);
      if (kept) return { reason, kept };
    }
    return null;
  }
  add(entry, source) {
    for (const [reason, key] of Object.entries(this.keys(entry, source))) if (key && !this.maps[reason].has(key)) this.maps[reason].set(key, entry.id);
  }
}

export const withSource = (entries) => entries.map((entry) => ({ ...entry, source: readAsset(entry.assetPath).toString("utf8") }));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { repeats } = new DuplicateIndex(withSource(readCatalog()));
  for (const repeat of repeats) console.log(`${repeat.id} repeats ${repeat.kept} (${repeat.reason})`);
  console.log(`${repeats.length} repeated items`);
}
