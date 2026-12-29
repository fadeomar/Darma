import { diffPixels, type DiffStats } from "./engine";

export type Request = { a: ImageData; b: ImageData; threshold: number };
export type Reply = DiffStats & { heatmap: ImageData };

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { a, b, threshold } = data;
  const heatmap = new ImageData(a.width, a.height);
  const stats = diffPixels(a.data, b.data, a.width, threshold, heatmap.data);
  self.postMessage({ ...stats, heatmap } satisfies Reply, { transfer: [heatmap.data.buffer] });
};
