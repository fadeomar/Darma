// Writes public/licenses/pdf-tools.txt from the installed packages.
// Run it again when a PDF library changes: node scripts/pdfjs/write-notices.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const modules = join(root, "node_modules");
const seen = new Map();

function add(name, from = modules) {
  let folder = join(from, name);
  if (!existsSync(folder)) folder = join(modules, name);
  if (seen.has(folder)) return;
  const info = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file)).map((file) => join(folder, file));
  seen.set(folder, { name, version: info.version, license: typeof info.license === "string" ? info.license : info.license?.type, author: info.author?.name ?? info.author, url: info.repository?.url ?? info.repository, files });
  for (const next of Object.keys(info.dependencies ?? {})) add(next, join(folder, "node_modules"));
}

for (const name of ["pdfjs-dist", "pdf-lib", "jszip", "fontkit", "harfbuzzjs", "bidi-js", "@neslinesli93/qpdf-wasm", "@embedpdf/pdfium", "tesseract.js", "@tesseract.js-data/eng", "@tesseract.js-data/ara", "dompurify"]) add(name);

const line = "=".repeat(72);
// For MIT packages published without the text itself.
const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const text = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim();
const parts = [
  "Open-source software and fonts used by Darma's PDF tools.",
  "Each part keeps its own licence. JSZip is used under the MIT licence.",
];
for (const { name, version, license, author, url, files } of [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  parts.push(`${line}\n${name} ${version}\nLicence: ${license ?? "see below"}${author ? `\nAuthor: ${author}` : ""}${url ? `\nSource: ${url}` : ""}\n`);
  if (!files.length && license !== "MIT") throw new Error(`${name} has no licence file. Add its text by hand.`);
  parts.push(files.length ? files.map(text).join("\n\n") : `The package has no separate licence file.\n\n${mit}`);
}
for (const folder of ["wasm", "standard_fonts", "cmaps"]) {
  for (const file of readdirSync(join(modules, "pdfjs-dist", folder)).filter((item) => /^LICENSE/.test(item) && !/quickjs/i.test(item))) {
    parts.push(`${line}\npdfjs-dist/${folder}/${file}\n`, text(join(modules, "pdfjs-dist", folder, file)));
  }
}
for (const file of readdirSync(join(root, "public/fonts/pdf")).filter((item) => /^OFL/.test(item))) {
  parts.push(`${line}\n${file.replace(/^OFL-|\.txt$/g, "")} font\n`, text(join(root, "public/fonts/pdf", file)));
}
writeFileSync(join(root, "public/licenses/pdf-tools.txt"), `${parts.join("\n\n")}\n`);
console.log(`Wrote notices for ${seen.size} packages.`);
