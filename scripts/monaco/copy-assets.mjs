import { cpSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = dirname(require.resolve("monaco-editor/package.json"));
const destination = fileURLToPath(new URL("../../public/monaco/", import.meta.url));

// The lockfile already pins Monaco. Serve that exact runtime without a CDN.
rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });
cpSync(join(source, "min", "vs"), join(destination, "vs"), { recursive: true });
for (const name of ["LICENSE", "ThirdPartyNotices.txt"]) {
  cpSync(join(source, name), join(destination, name));
}
console.log("Prepared local Monaco Editor runtime and license notices.");
