// Removes text and picture parts from marked areas with PDFium. The page ends
// this worker when the job is done, so nothing stays in memory. Nothing is logged.
import { init } from "./pdfium.js";
import { redact } from "./redact.js";

self.onmessage = async ({ data: { input, areas } }) => {
  try {
    const wasm = await fetch(new URL("./pdfium.wasm", self.location.href));
    if (!wasm.ok) throw new Error("engine");
    const output = redact(await init({ wasmBinary: await wasm.arrayBuffer() }), input, areas);
    self.postMessage({ output }, [output.buffer]);
  } catch {
    self.postMessage({ failed: true });
  }
};
