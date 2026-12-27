/** Makes a motionless copy of an animated SVG, for previews and for people who prefer less motion. */
import { parseSvg, walk } from "./validate-svg.mjs";
import { printSvg } from "./normalize-svg.mjs";

const isMotion = (node) => /^(animate|animateTransform|animateMotion|set)$/.test(node.name);
export const hasMotion = (source) => [...walk(parseSvg(source))].some((node) => isMotion(node) || (node.name === "style" && /@keyframes/.test(node.text)));
export const repeats = (source) => [...walk(parseSvg(source))].some((node) => node.attributes.repeatCount === "indefinite");

/** The value an animation rests on, or a representative one when it never rests. */
function restingValue({ attributes }) {
  const values = (attributes.values?.split(";") ?? [attributes.from, attributes.to]).map((value) => value?.trim()).filter(Boolean);
  if (attributes.fill === "freeze" || values.length < 2) return values.at(-1);
  if (/opacity/.test(attributes.attributeName)) return String(Math.max(...values.map(Number)));
  return values.length === 2 ? values[1] : values[Math.floor(values.length / 2)];
}

export function freezeSvg(source) {
  const svg = parseSvg(source);
  for (const node of [...walk(svg)]) {
    for (const child of node.children) {
      if (!/^(animate|set)$/.test(child.name)) continue;
      // The endless part of an icon only decorates the shape that its first part draws.
      const settled = node.children.some((other) => other !== child && other.attributes.attributeName === child.attributes.attributeName && other.attributes.fill === "freeze");
      if (settled && child.attributes.fill !== "freeze") continue;
      const value = restingValue(child);
      if (value !== undefined) node.attributes[child.attributes.attributeName] = value;
    }
    node.children = node.children.filter((child) => !isMotion(child) && !(child.name === "style" && /@keyframes/.test(child.text)));
  }
  return printSvg(svg) + "\n";
}
