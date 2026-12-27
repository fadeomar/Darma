import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  const workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  return { pdfjs, workerSrc };
}

/** Files that pdf.js fetches from this site only when a document needs them. See `scripts/pdfjs/copy-assets.mjs`. */
function documentOptions(bytes: Uint8Array): DocumentInitParameters {
  const asset = (folder: string) => new URL(`/pdfjs/${folder}/`, window.location.origin).toString();
  return {
    data: bytes,
    enableXfa: false,
    wasmUrl: asset("wasm"),
    cMapUrl: asset("cmaps"),
    standardFontDataUrl: asset("standard_fonts"),
  };
}

export async function openPdfPreview(bytes: ArrayBuffer) {
  const { pdfjs } = await loadPdfjs();
  return { task: pdfjs.getDocument(documentOptions(new Uint8Array(bytes))) };
}

/**
 * Opens a PDF in a worker of its own, so `close` can end it at any moment.
 * pdf.js finishes the page it is reading before it stops, which can take many
 * seconds for a damaged or hostile file.
 */
export async function openPdfInWorker(bytes: Uint8Array) {
  const { pdfjs, workerSrc } = await loadPdfjs();
  const thread = new Worker(workerSrc, { type: "module" });
  // Its published types say `port` can only be null.
  const worker = new pdfjs.PDFWorker({ port: thread as unknown as null });
  const task = pdfjs.getDocument({ ...documentOptions(bytes), worker });
  let closed = false;
  return {
    task,
    close() {
      if (closed) return;
      closed = true;
      // A short chance to release fonts, then the worker ends whatever it is doing.
      const released = task.destroy().catch(() => {});
      void Promise.race([released, new Promise((resolve) => setTimeout(resolve, 300))]).then(() => {
        worker.destroy();
        thread.terminate();
      });
    },
  };
}
