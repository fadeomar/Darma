export async function openPdfPreview(bytes: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  return {
    task: pdfjs.getDocument({
      data: new Uint8Array(bytes),
      enableXfa: false,
      useWasm: false,
    }),
  };
}
