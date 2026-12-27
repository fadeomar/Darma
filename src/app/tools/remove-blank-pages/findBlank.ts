/**
 * The share of a page that differs from its own background, from 0 to 1. The
 * edges are skipped, because scanners leave shadows there.
 */
export function inkShare(data: Uint8ClampedArray | Uint8Array, width: number, height: number) {
  const [edgeX, edgeY] = [Math.round(width * 0.03), Math.round(height * 0.03)];
  const counts = new Uint32Array(256);
  const light = (x: number, y: number) => { const at = (y * width + x) * 4; return Math.round(data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11); };
  let total = 0;
  for (let y = edgeY; y < height - edgeY; y += 1) for (let x = edgeX; x < width - edgeX; x += 1) { counts[light(x, y)] += 1; total += 1; }
  if (!total) return 0;
  // Paper in a scan is not pure white, so the most common shade is the paper.
  const paper = counts.reduce((best, count, shade) => count > counts[best] ? shade : best, 0);
  let ink = 0;
  counts.forEach((count, shade) => { if (Math.abs(shade - paper) > 28) ink += count; });
  return ink / total;
}

/** How much may be on a page that still counts as probably blank. */
export const SENSITIVITY = { strict: 0.00002, normal: 0.0006, loose: 0.004 } as const;
export type Sensitivity = keyof typeof SENSITIVITY;
