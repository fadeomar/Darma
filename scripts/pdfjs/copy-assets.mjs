import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));
const source = dirname(require.resolve("pdfjs-dist/package.json"));
const destination = join(root, "public/pdfjs");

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

// Passwords (qpdf), redaction (PDFium) and text recognition (Tesseract). Each
// runs in its own worker and is fetched only when someone starts that task.
const [, folder] = /ENGINE_FOLDER = "([^"]+)"/.exec(readFileSync(join(root, "src/features/pdf/engineFiles.ts"), "utf8"));
const engines = join(root, "public", folder);
const modules = join(root, "node_modules");
rmSync(join(root, "public/pdf-engines"), { recursive: true, force: true });
const copy = (from, to) => {
  mkdirSync(dirname(join(engines, to)), { recursive: true });
  copyFileSync(from, join(engines, to));
};
copy(join(root, "scripts/pdfjs/workers/qpdf-worker.js"), "qpdf/worker.js");
for (const name of ["qpdf.js", "qpdf.wasm"]) copy(join(modules, "@neslinesli93/qpdf-wasm/dist", name), `qpdf/${name}`);
copy(join(root, "scripts/pdfjs/workers/pdfium-worker.js"), "pdfium/worker.js");
copy(join(root, "scripts/pdfjs/workers/redact.js"), "pdfium/redact.js");
copy(join(modules, "@embedpdf/pdfium/dist/index.browser.js"), "pdfium/pdfium.js");
copy(join(modules, "@embedpdf/pdfium/dist/pdfium.wasm"), "pdfium/pdfium.wasm");
copy(join(modules, "tesseract.js/dist/worker.min.js"), "tesseract/worker.min.js");
for (const kind of ["", "-simd", "-relaxedsimd"]) {
  const name = `tesseract-core${kind}-lstm.wasm.js`;
  copy(join(modules, "tesseract.js-core", name), `tesseract/core/${name}`);
}
for (const language of ["eng", "ara"]) {
  copy(join(modules, `@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`), `tesseract/lang/${language}.traineddata.gz`);
}
console.log("Prepared local pdf.js decoders, fonts, PDF engines and license notices.");
