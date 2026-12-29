// Renders the Endless Runner artwork to public/games/endless-runner/v2/.
//
// three.js is needed only to run this script, so it is not a project dependency:
//   npm install three@0.180 --prefix <any folder outside the repository>
//   THREE_DIR=<that folder>/node_modules/three node scripts/games/endless-runner-art/render.mjs
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const three = process.env.THREE_DIR && resolve(process.env.THREE_DIR);
if (!three) throw new Error("Set THREE_DIR to an installed copy of three.js. See the note at the top of this file.");
const out = process.argv[2] ? resolve(process.argv[2]) : join(here, "../../../public/games/endless-runner/v2");

const page = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module" src="/models.js"></script>`;
const server = createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/") return response.setHeader("content-type", "text/html").end(page);
  const root = path.startsWith("/three/") ? three : here;
  const file = resolve(root, `.${path.replace("/three/", "/")}`);
  if (!file.startsWith(root + sep) || extname(file) !== ".js") return response.writeHead(404).end();
  try {
    response.setHeader("content-type", "text/javascript").end(readFileSync(file));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const tab = await browser.newPage();
  tab.on("console", (message) => message.type() === "error" && console.error(message.text()));
  tab.on("pageerror", (error) => console.error(error.message));
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  await tab.waitForFunction(() => window.artReady, null, { timeout: 20_000 });
  const art = await tab.evaluate(() => window.renderArt());

  mkdirSync(out, { recursive: true });
  const save = (name, base64) => {
    const bytes = Buffer.from(base64, "base64");
    writeFileSync(join(out, name), bytes);
    console.log(`${name.padEnd(12)} ${(bytes.length / 1024).toFixed(0)} KB`);
  };
  save("sprites.webp", art.atlas.image);
  writeFileSync(join(out, "sprites.json"), `${JSON.stringify(art.atlas.data)}\n`);
  console.log(`atlas        ${JSON.stringify(art.atlas.data.meta.size)}, ${Object.keys(art.atlas.data.frames).length} frames`);
  for (const layer of art.layers) save(`${layer.name}.webp`, layer.image);
} finally {
  await browser.close();
  server.close();
}
