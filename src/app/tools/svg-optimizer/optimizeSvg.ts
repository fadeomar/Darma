import { optimize } from "svgo/browser";
import { validateStaticSvg } from "./staticSvg";

// Browser SVGO integration and byte comparison adapted from Delphi Tools (0BSD).
export function optimizeSvg(input: string, precision: number, pretty: boolean) {
  const original = validateStaticSvg(input);
  const { data } = optimize(original, {
    floatPrecision: precision,
    plugins: [
      "removeComments",
      "removeMetadata",
      "removeEmptyAttrs",
      { name: "cleanupNumericValues", params: { floatPrecision: precision } },
      { name: "convertPathData", params: { floatPrecision: precision, applyTransforms: false } },
    ],
    js2svg: { pretty, indent: 2 },
  });
  validateStaticSvg(data);
  return {
    original,
    optimized: data,
    before: new Blob([input]).size,
    after: new Blob([data]).size,
  };
}
