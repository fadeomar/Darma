/** Pattern Monster keeps its tiles as path data in one JavaScript file. This draws them with its light preset at scale 2. */
import { openGit } from "./git.mjs";

const COLORS = ["#ffffff", "#805ad5", "#e91e63", "#03a9f4", "#ecc94b"];
export function drawPattern({ path, width, height, mode }) {
  const strokes = mode !== "fill";
  const extra = mode === "stroke-join" ? ' stroke-linecap="square"' : "";
  const paint = (color) => (strokes ? ` stroke-width="1" stroke="${color}" fill="none"${extra}` : ` stroke-width="1" stroke="none" fill="${color}"`);
  const shapes = path.split("~").map((part, index) => part.replaceAll("'", '"').replaceAll("/>", `${paint(COLORS[index + 1])}/>`)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 2}" height="${height * 2}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${COLORS[0]}"/>${shapes}</svg>\n`;
}

export async function openPatternMonster(source, options) {
  const opened = await openGit(source, options);
  const file = source.metadataPaths[0];
  const text = opened.read(file).toString("utf8");
  const patterns = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
  return {
    ...opened,
    list: () => patterns.map((pattern) => ({
      path: `${file}#${pattern.slug}`, sourceName: pattern.slug, title: pattern.title.replace(" - ", " "), tags: pattern.tags, pattern,
      sourceUrl: `${source.repository}/blob/${source.pinnedCommit}/${file}`, load: () => Buffer.from(drawPattern(pattern)),
    })),
  };
}
