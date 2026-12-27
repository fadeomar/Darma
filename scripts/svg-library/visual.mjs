/**
 * Compares how SVGs look. Each one is drawn at 24 by 24 pixels on grey, so black, white and coloured art all show.
 * sharp comes with Next.js, so this adds no dependency.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

const SIZE = 24;
const GREY = 200;
export const LOOKS_THE_SAME = 0.03;

export async function draw(source) {
  const { data } = await sharp(Buffer.from(source), { density: 96, limitInputPixels: false }).resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .flatten({ background: { r: GREY, g: GREY, b: GREY } }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return data;
}
export const isBlank = (pixels) => Math.max(...pixels) - Math.min(...pixels) < 12;

/** 0 means identical and 1 means nothing in common. Stops early once the answer is above the limit. */
export function difference(a, b) {
  let apart = 0;
  let drawn = 0;
  for (let i = 0; i < a.length; i += 1) {
    apart += Math.abs(a[i] - b[i]);
    drawn += Math.max(Math.abs(a[i] - GREY), Math.abs(b[i] - GREY));
  }
  return drawn ? apart / drawn : 0;
}

export class VisualIndex {
  constructor(cacheFile) {
    this.cacheFile = cacheFile;
    this.cache = cacheFile && existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
    this.items = [];
  }
  async pixels(entry, source) {
    const key = entry.stillPath === entry.assetPath ? entry.assetSha256 : `${entry.assetSha256}-still`;
    this.cache[key] ??= (await draw(source)).toString("base64");
    return Buffer.from(this.cache[key], "base64");
  }
  async add(entry, source) { this.items.push({ id: entry.id, pixels: await this.pixels(entry, source) }); }
  find(pixels) {
    let sum = 0;
    for (const value of pixels) sum += value;
    for (const item of this.items) {
      // Pictures with very different overall brightness cannot be the same, and this is far cheaper to check.
      if (item.sum === undefined) { item.sum = 0; for (const value of item.pixels) item.sum += value; }
      if (Math.abs(item.sum - sum) > pixels.length * 4) continue;
      const apart = difference(pixels, item.pixels);
      if (apart < LOOKS_THE_SAME) return { reason: "looks the same", kept: item.id, difference: Number(apart.toFixed(3)) };
    }
    return null;
  }
  save() {
    if (!this.cacheFile) return;
    mkdirSync(dirname(this.cacheFile), { recursive: true });
    writeFileSync(this.cacheFile, JSON.stringify(this.cache));
  }
}
