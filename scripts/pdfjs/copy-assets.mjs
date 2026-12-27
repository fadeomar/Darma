import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = dirname(require.resolve("pdfjs-dist/package.json"));
const destination = fileURLToPath(new URL("../../public/pdfjs/", import.meta.url));

// Image decoders (JPEG 2000, JBIG2, fax), character maps and standard fonts.
// Without them pdf.js leaves many scanned pages blank. The browser fetches one
// only when a document needs it.
rmSync(destination, { recursive: true, force: true });
mkdirSync(join(destination, "wasm"), { recursive: true });
for (const name of ["cmaps", "standard_fonts"]) cpSync(join(source, name), join(destination, name), { recursive: true });
for (const name of readdirSync(join(source, "wasm"))) {
  // QuickJS runs scripts inside PDFs, which Darma never does.
  if (!/quickjs/i.test(name)) cpSync(join(source, "wasm", name), join(destination, "wasm", name));
}
cpSync(join(source, "LICENSE"), join(destination, "LICENSE"));
console.log("Prepared local pdf.js decoders, fonts and license notices.");
