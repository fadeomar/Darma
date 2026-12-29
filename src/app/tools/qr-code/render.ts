import QRCode from "qrcode";
import { normalizeHexColor, type QROptions } from "./studio";

export type QRArtwork = {
  png: string;
  svg: string;
  modules: number;
  rasterError: string;
};

export function renderQR(payload: string, options: QROptions): QRArtwork {
  const { errorCorrectionLevel, margin, size, transparentBackground } = options;
  const { modules } = QRCode.create(payload, { errorCorrectionLevel });
  const width = modules.size + margin * 2;
  const foreground = normalizeHexColor(options.foreground, "#000000");
  const background = normalizeHexColor(options.background, "#ffffff");
  const pitch = Math.floor(size / width);
  const svgSize = Math.max(1, pitch) * width;
  const offset = Math.floor((size - pitch * width) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = pitch > 0 ? canvas.getContext("2d") : null;
  let path = "";

  if (ctx) {
    if (!transparentBackground) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.fillStyle = foreground;
  }

  // Both files use the same module matrix. The PNG centers a uniform integer
  // grid, and the SVG has a module-aligned intrinsic size for rasterizers.
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size;) {
      if (!modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      do col++; while (col < modules.size && modules.get(row, col));
      const x = margin + start;
      const y = margin + row;
      const run = col - start;
      path += `M${x} ${y}h${run}v1h-${run}z`;
      if (ctx) ctx.fillRect(offset + x * pitch, offset + y * pitch, run * pitch, pitch);
    }
  }

  const rect = transparentBackground ? "" : `<rect width="${width}" height="${width}" fill="${background}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}" viewBox="0 0 ${width} ${width}" shape-rendering="crispEdges">${rect}<path fill="${foreground}" d="${path}"/></svg>`;

  let png = "";
  try {
    png = ctx?.canvas.toDataURL("image/png") ?? "";
  } catch {
    // The SVG is still available if this browser cannot export a canvas.
  }

  return {
    png,
    svg,
    modules: modules.size,
    rasterError: pitch < 1
      ? `Increase the PNG size to at least ${width}px, or download the SVG.`
      : !png ? "This browser could not create the PNG. Download the SVG instead." : "",
  };
}
