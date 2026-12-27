/** Collections published by Iconify as @iconify-json/<prefix>. Each icon is stored as markup inside icons.json. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fetchPackage } from "./npm.mjs";

export async function openIconify(source, { cache }) {
  const root = await fetchPackage(source, cache);
  const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const set = json("icons.json");
  const { categories = {} } = json("metadata.json");
  const categoriesOf = new Map();
  for (const [category, names] of Object.entries(categories)) for (const name of names) categoriesOf.set(name, [...(categoriesOf.get(name) ?? []), category]);
  return {
    read: (path) => readFileSync(join(root, path)),
    provenance: { sourceVersion: `${source.package}@${source.version}` },
    list: () => Object.entries(set.icons).filter(([, icon]) => !icon.hidden).map(([name, icon]) => ({
      path: `icons.json#${name}`, sourceName: name, categories: categoriesOf.get(name) ?? [],
      sourceUrl: `https://icon-sets.iconify.design/${set.prefix}/${name}/`,
      load() {
        const [left, top, width, height] = [icon.left ?? set.left ?? 0, icon.top ?? set.top ?? 0, icon.width ?? set.width ?? 16, icon.height ?? set.height ?? 16];
        const xlink = icon.body.includes("xlink:") ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : "";
        return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"${xlink} width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">${icon.body}</svg>`);
      },
    })),
  };
}
