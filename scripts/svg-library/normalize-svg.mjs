/**
 * Writes one canonical form of an SVG. Comments, spacing, root ids and unused class names go, and
 * coordinates keep three decimals. Nothing moves by more than a thousandth of a unit.
 *
 *   node scripts/svg-library/normalize-svg.mjs file.svg
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseSvg, walk } from "./validate-svg.mjs";

/** Raise this when the output changes, so older assets can be told apart. */
export const NORMALIZATION_VERSION = 2;

/** Cuts digits off instead of rounding up, so packed numbers such as "011.2345" (two arc flags and a value) stay valid. */
const shorten = (text) => text.replace(/\.(\d{4,})(?![\d]*e)/gi, (_, digits) => `.${digits.slice(0, 3).replace(/0+$/, "") || "0"}`);

function print(node) {
  const attributes = Object.entries(node.attributes).map(([name, value]) => ` ${name}="${(name === "d" || name === "points" ? shorten(value.replace(/&#(xA|xD|x9|10|13|9);/gi, " ")) : value).replace(/\s+/g, " ").trim().replace(/"/g, "&quot;")}"`).join("");
  const text = ["title", "desc", "text", "tspan", "style"].includes(node.name) ? node.text.trim() : "";
  if (node.name === "text" || node.name === "tspan") {
    if (node.children.length) throw new Error("mixed text content is not supported");
  }
  const inside = text + node.children.map(print).join("");
  return inside ? `<${node.name}${attributes}>${inside}</${node.name}>` : `<${node.name}${attributes}/>`;
}

export const printSvg = print;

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
