import { PdfError } from "./pdfFile";

/** Runs one job in a worker of its own. Cancelling ends it at once, and its memory goes with it. */
export function runInWorker<Result>(url: string, message: unknown, signal: AbortSignal, options?: WorkerOptions, onMessage?: (data: Result) => boolean): Promise<Result> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Cancelled", "AbortError"));
    const worker = new Worker(url, options);
    const finish = (action: () => void) => {
      signal.removeEventListener("abort", abort);
      worker.terminate();
      action();
    };
    const abort = () => finish(() => reject(new DOMException("Cancelled", "AbortError")));
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = (event) => { event.preventDefault(); finish(() => reject(new PdfError("engine-failed"))); };
    worker.onmessage = ({ data }: MessageEvent<Result & { failed?: boolean }>) => {
      if (data.failed) finish(() => reject(new PdfError("engine-failed")));
      else if (!onMessage || onMessage(data)) finish(() => resolve(data));
    };
    worker.postMessage(message);
  });
}
