/**
 * Writes one canonical form of an SVG. Only comments, spacing, root ids and class names go; geometry is untouched.
 *
 *   node scripts/svg-library/normalize-svg.mjs file.svg
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseSvg, walk } from "./validate-svg.mjs";

/** Raise this when the output changes, so older assets can be told apart. */
export const NORMALIZATION_VERSION = 1;

function print(node) {
  const attributes = Object.entries(node.attributes).map(([name, value]) => ` ${name}="${value.replace(/\s+/g, " ").trim().replace(/"/g, "&quot;")}"`).join("");
  const text = ["title", "desc", "text", "tspan", "style"].includes(node.name) ? node.text.trim() : "";
  if (node.name === "text" || node.name === "tspan") {
    if (node.children.length) throw new Error("mixed text content is not supported");
  }
  const inside = text + node.children.map(print).join("");
  return inside ? `<${node.name}${attributes}>${inside}</${node.name}>` : `<${node.name}${attributes}/>`;
}

export function normalizeSvg(source) {
  const svg = parseSvg(source);
  const styled = [...walk(svg)].some((node) => node.name === "style");
  if (!styled) {
    for (const node of walk(svg)) delete node.attributes.class;
    delete svg.attributes.id;
  }
  return print(svg) + "\n";
}

export function techniquesOf(source) {
  const nodes = [...walk(parseSvg(source))];
  const found = new Set(nodes.map((node) => node.name).filter((name) => name !== "svg"));
  if (nodes.some((node) => node.attributes.stroke && node.attributes.stroke !== "none")) found.add("stroke");
  return [...found].sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(normalizeSvg(readFileSync(process.argv[2], "utf8")));
