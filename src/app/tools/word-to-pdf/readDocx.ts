import type JSZip from "jszip";
import { all, attribute, child, OfficeError, openOffice, readRelations, readXml } from "@/features/pdf/office";

export type WordBlock =
  | { kind: "text"; text: string; heading: 0 | 1 | 2 | 3; indent: number }
  | { kind: "image"; bytes: Uint8Array; type: "png" | "jpeg"; width: number; height: number }
  | { kind: "table"; rows: string[][]; rightToLeft: boolean }
  | { kind: "break" };
/** Things the new PDF will not have, in words people know. */
export type WordFile = { blocks: WordBlock[]; missing: string[] };

const EMU = 12700;

/** Text of one paragraph as Word shows it: no deleted text, no field codes. */
function paragraphText(node: Element): string {
  let text = "";
  for (const item of Array.from(node.children)) {
    switch (item.localName) {
      case "t": text += item.textContent ?? ""; break;
      case "tab": if (item.parentElement?.localName === "r") text += "    "; break;
      case "br": if (attribute(item, "type") !== "page") text += "\n"; break;
      case "cr": text += "\n"; break;
      case "noBreakHyphen": text += "-"; break;
      case "del": case "moveFrom": case "instrText": case "pPr": case "rPr": case "drawing": case "pict": case "object": case "Fallback": break;
      default: text += paragraphText(item);
    }
  }
  return text;
}

async function readStyles(zip: JSZip) {
  const styles = new Map<string, { level: number; based: string | null }>();
  const document = await readXml(zip, "word/styles.xml");
  for (const style of document ? all(document, "style") : []) {
    const outline = attribute(child(child(style, "pPr"), "outlineLvl"), "val");
    const name = attribute(child(style, "name"), "val") ?? "";
    const named = /^heading (\d)$/i.exec(name)?.[1] ?? (/^title$/i.test(name) ? "1" : null);
    styles.set(attribute(style, "styleId") ?? "", { level: named ? Number(named) : outline !== null ? Number(outline) + 1 : 0, based: attribute(child(style, "basedOn"), "val") });
  }
  return (id: string | null) => {
    for (let at = id, steps = 0; at && steps < 10; steps += 1) {
      const style = styles.get(at);
      if (style?.level) return style.level;
      at = style?.based ?? null;
    }
    return 0;
  };
}

type Level = { format: string; text: string; start: number };
async function readLists(zip: JSZip) {
  const document = await readXml(zip, "word/numbering.xml");
  const shapes = new Map<string, Level[]>();
  const lists = new Map<string, Level[]>();
  for (const item of document ? all(document, "abstractNum") : []) {
    shapes.set(attribute(item, "abstractNumId") ?? "", all(item, "lvl").map((level) => ({
      format: attribute(child(level, "numFmt"), "val") ?? "bullet", text: attribute(child(level, "lvlText"), "val") ?? "", start: Number(attribute(child(level, "start"), "val") ?? 1),
    })));
  }
  for (const item of document ? all(document, "num") : []) lists.set(attribute(item, "numId") ?? "", shapes.get(attribute(child(item, "abstractNumId"), "val") ?? "") ?? []);
  const counts = new Map<string, number[]>();
  const letters = (value: number) => String.fromCharCode(97 + (value - 1) % 26);
  const roman = (value: number) => [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]].reduce((text, [size, sign]) => { while (value >= Number(size)) { text += sign; value -= Number(size); } return text; }, "");
  const show = (value: number, format: string) => format === "lowerLetter" ? letters(value) : format === "upperLetter" ? letters(value).toUpperCase() : format === "lowerRoman" ? roman(value) : format === "upperRoman" ? roman(value).toUpperCase() : String(value);
  return (id: string, depth: number) => {
    const levels = lists.get(id);
    const level = levels?.[depth];
    if (!level || id === "0") return null;
    if (level.format === "bullet" || level.format === "none") return level.format === "none" ? "" : "•";
    const count = counts.get(id) ?? [];
    count[depth] = (count[depth] ?? level.start - 1) + 1;
    count.length = depth + 1;
    counts.set(id, count);
    return level.text.replace(/%(\d)/g, (_, at) => show(count[Number(at) - 1] ?? levels![Number(at) - 1]?.start ?? 1, levels![Number(at) - 1]?.format ?? "decimal"));
  };
}

const typeOf = (bytes: Uint8Array) => bytes[0] === 0x89 && bytes[1] === 0x50 ? "png" as const : bytes[0] === 0xff && bytes[1] === 0xd8 ? "jpeg" as const : null;

export async function readDocx(file: Blob): Promise<WordFile> {
  const zip = await openOffice(file);
  const path = "word/document.xml";
  const document = await readXml(zip, path);
  const body = document && all(document, "body")[0];
  if (!body) throw new OfficeError("not-office");
  const [relations, headingLevel, listMark] = await Promise.all([readRelations(zip, path), readStyles(zip), readLists(zip)]);
  const missing = new Set<string>();
  const blocks: WordBlock[] = [];

  async function images(node: Element) {
    for (const drawing of all(node, "drawing")) {
      const bytes = await zip.file(relations.get(attribute(all(drawing, "blip")[0], "embed") ?? "") ?? "")?.async("uint8array");
      const type = bytes && typeOf(bytes);
      const extent = all(drawing, "extent")[0];
      const [width, height] = [Number(attribute(extent, "cx")) / EMU, Number(attribute(extent, "cy")) / EMU];
      if (bytes && type && width > 0 && height > 0) blocks.push({ kind: "image", bytes, type, width, height });
      else missing.add("charts, shapes or pictures of some types");
    }
    if (all(node, "pict").length || all(node, "object").length) missing.add("charts, shapes or pictures of some types");
  }

  async function read(parent: Element) {
    for (const node of Array.from(parent.children)) {
      if (node.localName === "p") {
        const settings = child(node, "pPr");
        if (child(settings, "pageBreakBefore")) blocks.push({ kind: "break" });
        const level = Math.min(3, headingLevel(attribute(child(settings, "pStyle"), "val"))) as 0 | 1 | 2 | 3;
        const list = child(settings, "numPr");
        const depth = Number(attribute(child(list, "ilvl"), "val") ?? 0);
        const mark = list ? listMark(attribute(child(list, "numId"), "val") ?? "", depth) : null;
        const text = paragraphText(node).replace(/[ \t]+$/g, "");
        if (text.trim() || !all(node, "drawing").length) blocks.push({ kind: "text", text: mark ? `${mark} ${text}` : text, heading: level, indent: mark !== null ? 14 * (depth + 1) : 0 });
        await images(node);
        if (all(node, "br").some((item) => attribute(item, "type") === "page")) blocks.push({ kind: "break" });
      } else if (node.localName === "tbl") {
        const rows = Array.from(node.children).filter((item) => item.localName === "tr").map((row) => Array.from(row.children).filter((item) => item.localName === "tc").flatMap((cell) => {
          const span = Number(attribute(child(child(cell, "tcPr"), "gridSpan"), "val") ?? 1);
          return [all(cell, "p").map(paragraphText).join("\n").trim(), ...Array<string>(Math.max(0, Math.min(60, span) - 1)).fill("")];
        }));
        blocks.push({ kind: "table", rows, rightToLeft: Boolean(child(child(node, "tblPr"), "bidiVisual")) });
        if (all(node, "drawing").length) missing.add("pictures inside tables");
      } else if (node.localName === "sdt" || node.localName === "sdtContent" || node.localName === "ins") await read(node);
    }
  }
  await read(body);
  const names = Object.keys(zip.files);
  if (names.some((name) => /^word\/(header|footer)\d*\.xml$/.test(name))) missing.add("headers and footers");
  if (all(document, "footnoteReference").length || all(document, "endnoteReference").length) missing.add("footnotes");
  if (all(document, "commentReference").length) missing.add("comments");
  if (all(document, "txbxContent").length) missing.add("text boxes");
  if (!blocks.some((block) => block.kind !== "text" || block.text.trim())) throw new OfficeError("empty");
  return { blocks, missing: [...missing] };
}
