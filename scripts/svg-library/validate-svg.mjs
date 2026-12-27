/**
 * Strict SVG checks with no dependencies: a small well-formedness parser, then an allowlist.
 *
 *   node scripts/svg-library/validate-svg.mjs file.svg [...]
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const ELEMENTS = new Set("svg g path circle rect ellipse line polyline polygon defs clipPath mask linearGradient radialGradient stop title desc use symbol pattern marker text tspan image style animate animateTransform animateMotion mpath set filter feGaussianBlur feOffset feBlend feFlood feComposite feMerge feMergeNode feColorMatrix feMorphology feTurbulence feDisplacementMap feDropShadow feComponentTransfer feFuncR feFuncG feFuncB feFuncA".split(" "));
const DRAWN = new Set(["path", "circle", "rect", "ellipse", "line", "polyline", "polygon", "text", "use", "image"]);
const NAME = /[A-Za-z_][\w.:-]*/y;
const ENTITY = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i;

/** Returns a tree of { name, attributes, children, text }. Throws on malformed XML. */
export function parseSvg(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/^<\?xml\s[^?]*\?>/, "");
  const root = { name: "#document", attributes: {}, children: [], text: "" };
  const stack = [root];
  let at = 0;
  const fail = (why) => { throw new Error(`invalid XML: ${why} at ${at}`); };
  const read = (pattern) => { pattern.lastIndex = at; const match = pattern.exec(text); if (match) at = pattern.lastIndex; return match?.[0]; };
  while (at < text.length) {
    const top = stack.at(-1);
    if (text[at] !== "<") {
      const end = text.indexOf("<", at);
      const chunk = text.slice(at, end < 0 ? undefined : end);
      if (ENTITY.test(chunk)) fail("bad entity");
      if (top === root && chunk.trim()) fail("text outside the root");
      top.text += chunk;
      at += chunk.length;
    } else if (text.startsWith("<!--", at)) {
      const end = text.indexOf("-->", at + 4);
      if (end < 0) fail("open comment");
      at = end + 3;
    } else if (text.startsWith("<![CDATA[", at)) {
      const end = text.indexOf("]]>", at);
      if (end < 0 || top === root) fail("bad CDATA");
      top.text += text.slice(at + 9, end);
      at = end + 3;
    } else if (text.startsWith("<!", at) || text.startsWith("<?", at)) {
      fail("doctype or processing instruction");
    } else if (text.startsWith("</", at)) {
      at += 2;
      const name = read(NAME);
      read(/\s*/y);
      if (text[at] !== ">" || name !== top.name) fail(`unexpected closing tag ${name}`);
      at += 1;
      stack.pop();
    } else {
      at += 1;
      const node = { name: read(NAME) ?? fail("bad tag"), attributes: {}, children: [], text: "" };
      for (;;) {
        const space = read(/\s+/y);
        if (text.startsWith("/>", at)) { at += 2; top.children.push(node); break; }
        if (text[at] === ">") { at += 1; top.children.push(node); stack.push(node); break; }
        if (!space) fail("missing space before attribute");
        const name = read(NAME) ?? fail("bad attribute");
        if (Object.hasOwn(node.attributes, name)) fail(`repeated attribute ${name}`);
        if (!read(/\s*=\s*/y)) fail("attribute without a value");
        const quoted = read(/"[^"<]*"|'[^'<]*'/y) ?? fail("unquoted attribute");
        if (ENTITY.test(quoted)) fail("bad entity");
        node.attributes[name] = quoted.slice(1, -1);
      }
    }
  }
  if (stack.length > 1) fail(`unclosed ${stack.at(-1).name}`);
  if (root.children.length !== 1) fail("expected one root element");
  return root.children[0];
}

export function* walk(node) {
  yield node;
  for (const child of node.children) yield* walk(child);
}
const decode = (value) => value.replace(/&#(x?)([\da-f]+);/gi, (_, hex, digits) => String.fromCodePoint(parseInt(digits, hex ? 16 : 10)));
const isNumber = (value) => value.trim() !== "" && Number.isFinite(Number(value));

/** Returns a list of reasons to reject the file. An empty list means it is safe to import. */
export function validateSvg(source) {
  let svg;
  try { svg = parseSvg(source); } catch (error) { return [error.message]; }
  if (svg.name !== "svg") return ["missing svg root"];
  const problems = new Set();
  const nodes = [...walk(svg)];
  const ids = nodes.map((node) => node.attributes.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) problems.add("repeated element id");
  const localIds = new Set(ids);

  const box = (svg.attributes.viewBox ?? "").trim().split(/[\s,]+/);
  if (!svg.attributes.viewBox) problems.add("missing viewBox");
  else if (box.length !== 4 || !box.every(isNumber) || Number(box[2]) <= 0 || Number(box[3]) <= 0) problems.add("broken viewBox");
  for (const side of ["width", "height"]) {
    const value = svg.attributes[side];
    if (value !== undefined && !(/^[\d.]+(px|em|rem|%)?$/.test(value) && parseFloat(value) > 0)) problems.add("broken dimensions");
  }
  if (svg.attributes.xmlns !== "http://www.w3.org/2000/svg") problems.add("missing SVG namespace");
  if (!nodes.some((node) => DRAWN.has(node.name))) problems.add("nothing is drawn");

  const checkCss = (css) => {
    if (/@import|expression\s*\(|javascript\s*:|-moz-binding|behavior\s*:|\\/i.test(css)) problems.add("unsafe CSS");
    for (const [, target] of css.matchAll(/url\(\s*["']?([^"')]*)/gi)) {
      if (!target.startsWith("#")) problems.add("external url() reference");
      else if (!localIds.has(target.slice(1).trim())) problems.add("reference to a missing id");
    }
  };
  for (const node of nodes) {
    if (!ELEMENTS.has(node.name)) problems.add(`element not allowed: ${node.name}`);
    if (node.name === "style") checkCss(node.text);
    if (node.name === "path") {
      const d = node.attributes.d && decode(node.attributes.d).trim();
      if (!d) problems.add("empty path data");
      else if (!/^[Mm][MmZzLlHhVvCcSsQqTtAa\d\s.,eE+-]*$/.test(d)) problems.add("invalid path data");
    }
    for (const [name, raw] of Object.entries(node.attributes)) {
      const value = decode(raw);
      if (/^on/i.test(name)) problems.add("event handler");
      if (/javascript\s*:/i.test(value.replace(/[\u0000-\u0020]/g, ""))) problems.add("javascript: URL");
      if (/^(xlink:)?href$/i.test(name) || name === "src") {
        const image = node.name === "image" && /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=\s]+$/i.test(value);
        if (!image && !value.startsWith("#")) problems.add("external reference");
        else if (!image && !localIds.has(value.slice(1))) problems.add("reference to a missing id");
      } else if (/^attributeName$/.test(name) && /^(on|(xlink:)?href$)/i.test(value)) problems.add("animated reference");
      else checkCss(value);
    }
  }
  return [...problems];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let failed = false;
  for (const file of process.argv.slice(2)) {
    const problems = validateSvg(readFileSync(file, "utf8"));
    if (problems.length) failed = true;
    console.log(`${problems.length ? "reject" : "ok"} ${file}${problems.length ? `: ${problems.join("; ")}` : ""}`);
  }
  process.exitCode = failed ? 1 : 0;
}
