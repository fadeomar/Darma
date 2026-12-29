import { describe, expect, it } from "vitest";
import { baseName, DEFAULT_NAMING, outputFilename, uniqueNames, zipFilename } from "./filenameUtils";
import { changePercent, describeChange, limitBytes, limitLabel } from "./formatUtils";
import { searchForLimit } from "./imageProcessing";
import { inspectFile } from "./inspectFile";
import { ALL_PRESETS } from "./presets";
import { DEFAULT_SETTINGS, describeSettings, planSize, resolveFormat, sameOutput, settingsForGoal, validateSettings } from "./settings";
import type { Settings } from "./types";

const settings = (partial: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...partial });
const sizeOf = (width: number, height: number, partial: Partial<Settings>) => {
  const plan = planSize(width, height, settings(partial));
  return [plan.width, plan.height];
};

describe("planSize", () => {
  it("keeps the shape for width, height, percentage and fit inside", () => {
    expect(sizeOf(4000, 3000, { resize: "width", width: "1000" })).toEqual([1000, 750]);
    expect(sizeOf(4000, 3000, { resize: "height", height: "600" })).toEqual([800, 600]);
    expect(sizeOf(4000, 3000, { resize: "percent", percent: "25" })).toEqual([1000, 750]);
    expect(sizeOf(4000, 3000, { resize: "box", width: "1000", height: "300" })).toEqual([400, 300]);
    expect(sizeOf(4000, 3000, { resize: "box", width: "", height: "300" })).toEqual([400, 300]);
  });

  it("does not enlarge unless asked", () => {
    expect(planSize(400, 300, settings({ resize: "width", width: "1000" }))).toMatchObject({ width: 400, height: 300, heldBack: true });
    expect(sizeOf(400, 300, { resize: "width", width: "1000", noEnlarge: false })).toEqual([1000, 750]);
    expect(sizeOf(400, 300, { resize: "percent", percent: "200", noEnlarge: false })).toEqual([800, 600]);
  });

  it("crops instead of stretching", () => {
    const plan = planSize(1200, 1600, settings({ resize: "box", width: "1280", height: "720", fit: "crop" }));
    expect(plan).toMatchObject({ width: 1200, height: 675, cropped: true, stretched: false, heldBack: true });
    expect(plan.crop).toEqual({ x: 0, y: 462.5, width: 1200, height: 675 });
    expect(planSize(1200, 1600, settings({ resize: "box", width: "600", height: "600", fit: "crop", cropFrom: "top" })).crop.y).toBe(0);
    expect(planSize(1600, 1200, settings({ resize: "box", width: "600", height: "600", fit: "crop", cropFrom: "right" })).crop.x).toBe(400);
  });

  it("only distorts when stretch is chosen", () => {
    expect(planSize(400, 400, settings({ resize: "box", width: "200", height: "100", fit: "stretch" }))).toMatchObject({ width: 200, height: 100, stretched: true });
  });

  it("never rounds a side down to zero", () => {
    expect(sizeOf(5000, 3, { resize: "width", width: "10" })).toEqual([10, 1]);
  });
});

describe("presets", () => {
  it.each(ALL_PRESETS)("$id is valid and never changes the shape of a picture", ({ settings: preset }) => {
    expect(validateSettings(preset)).toEqual({});
    for (const [width, height] of [[4000, 3000], [3000, 4000], [300, 200], [5000, 500]]) {
      const plan = planSize(width, height, preset);
      expect(plan.stretched).toBe(false);
      expect(plan.width).toBeLessThanOrEqual(width);
      const expected = plan.crop.width / plan.crop.height;
      expect(Math.abs(plan.height - plan.width / expected)).toBeLessThanOrEqual(1);
    }
  });

  it("describes what a preset does from its settings", () => {
    const facts = (id: string) => describeSettings(ALL_PRESETS.find((preset) => preset.id === id)!.settings);
    expect(facts("youtube-thumbnail")).toEqual(["1280 × 720 px", "edges cut off to fit the shape", "JPG"]);
    expect(facts("document-upload")).toEqual(["Up to 1600 px wide", "JPG when possible", "under 500 KB"]);
  });
});

describe("resolveFormat", () => {
  const png = { type: "image/png", transparent: false } as const;
  const logo = { type: "image/png", transparent: true } as const;
  it("picks a format that keeps transparency and that the browser can save", () => {
    const auto = settingsForGoal("smaller");
    expect(resolveFormat(auto, { type: "image/jpeg", transparent: false }, true)).toBe("image/jpeg");
    expect(resolveFormat(auto, png, true)).toBe("image/webp");
    expect(resolveFormat(auto, png, false)).toBe("image/jpeg");
    expect(resolveFormat(auto, logo, false)).toBe("image/png");
    expect(resolveFormat(auto, { type: "image/webp", transparent: true }, false)).toBe("image/png");
  });
  it("prefers JPG under a limit, except for see-through pictures", () => {
    const limited = settingsForGoal("limit");
    expect(resolveFormat(limited, png, true)).toBe("image/jpeg");
    expect(resolveFormat(limited, logo, true)).toBe("image/webp");
  });
  it("respects an explicit choice", () => {
    expect(resolveFormat(settings({ format: "original" }), logo, true)).toBe("image/png");
    expect(resolveFormat(settings({ format: "image/jpeg" }), logo, true)).toBe("image/jpeg");
  });
});

describe("validateSettings", () => {
  it("explains missing or impossible values", () => {
    expect(validateSettings(settings({ resize: "width", width: "" })).width).toBeTruthy();
    expect(validateSettings(settings({ resize: "width", width: "20000" })).width).toBeTruthy();
    expect(validateSettings(settings({ resize: "width", width: "10.5" })).width).toBeTruthy();
    expect(validateSettings(settings({ resize: "percent", percent: "0" })).percent).toBeTruthy();
    expect(validateSettings(settings({ limitOn: true, limitKB: "" })).limitKB).toBeTruthy();
    expect(validateSettings(settings({ limitOn: false, limitKB: "" }))).toEqual({});
  });
  it("needs one side to fit inside a box, and both to crop", () => {
    expect(validateSettings(settings({ resize: "box" })).width).toBe("Enter a width, a height or both.");
    expect(validateSettings(settings({ resize: "box", height: "300" }))).toEqual({});
    expect(validateSettings(settings({ resize: "box", width: "300" }))).toEqual({});
    expect(Object.keys(validateSettings(settings({ resize: "box", width: "300", fit: "crop" })))).toEqual(["height"]);
    expect(Object.keys(validateSettings(settings({ resize: "box", height: "300", fit: "crop" })))).toEqual(["width"]);
  });
});

describe("sameOutput", () => {
  it("ignores choices that do not change the file", () => {
    expect(sameOutput(settings({ goal: "smaller", limitKB: "5" }), settings({ goal: "batch", limitKB: "9" }))).toBe(true);
    expect(sameOutput(settings({ quality: 70 }), settings({ quality: 71 }))).toBe(false);
  });
});

describe("sizes", () => {
  it("reports bigger files honestly", () => {
    expect(changePercent(100, 25)).toBe(75);
    expect(describeChange(100, 130)).toBe("30% bigger");
    expect(describeChange(1000, 999)).toBe("about the same size");
    expect(describeChange(1_000_000, 1)).toBe("99% smaller");
  });
  it("uses the stricter meaning of KB", () => {
    expect(limitBytes("500")).toBe(500_000);
    expect(limitLabel("500")).toBe("500 KB");
    expect(limitLabel("1500")).toBe("1.5 MB");
  });
});

describe("searchForLimit", () => {
  /** A stand-in encoder where size grows with pixels and quality. */
  const encoder = (full: number) => {
    const calls: number[] = [];
    return { calls, make: async (scale: number, quality: number | null) => { calls.push(scale); return { size: Math.round(full * scale * scale * (quality ?? 1)) }; } };
  };
  const options = { limit: 0, lossless: false, allowShrink: true, longestSide: 4000 };

  it("stops at once when the first try fits", async () => {
    const { make, calls } = encoder(1000);
    expect(await searchForLimit(make, { ...options, limit: 5000 })).toMatchObject({ reached: true, scale: 1, quality: 0.92 });
    expect(calls).toHaveLength(1);
  });
  it("uses most of the allowance instead of stopping far below it", async () => {
    const result = await searchForLimit(encoder(1000).make, { ...options, limit: 700 });
    expect(result).toMatchObject({ reached: true, scale: 1 });
    expect(result.file.size).toBeLessThanOrEqual(700);
    expect(result.file.size).toBeGreaterThan(670);
  });
  it("removes pixels only when allowed", async () => {
    const shrunk = await searchForLimit(encoder(1000).make, { ...options, limit: 100 });
    expect(shrunk.reached).toBe(true);
    expect(shrunk.scale).toBeLessThan(1);
    expect(shrunk.file.size).toBeLessThanOrEqual(100);
    expect(await searchForLimit(encoder(1000).make, { ...options, limit: 100, allowShrink: false })).toMatchObject({ reached: false, scale: 1, quality: 0.25 });
  });
  it("handles PNG, which has no quality setting", async () => {
    expect(await searchForLimit(encoder(1000).make, { ...options, lossless: true, limit: 300 })).toMatchObject({ reached: true, quality: null });
    expect(await searchForLimit(encoder(1000).make, { ...options, lossless: true, limit: 300, allowShrink: false })).toMatchObject({ reached: false, scale: 1 });
  });
  it("gives up when the picture cannot get any smaller", async () => {
    const result = await searchForLimit(async () => ({ size: 500 }), { ...options, limit: 100 });
    expect(result.reached).toBe(false);
  });
});

describe("inspectFile", () => {
  const ascii = (value: string) => [...value].map((letter) => letter.charCodeAt(0));
  const pngHeader = (colourType: number) => [0x89, ...ascii("PNG"), 13, 10, 26, 10, 0, 0, 0, 13, ...ascii("IHDR"), 0, 0, 0, 1, 0, 0, 0, 1, 8, colourType, 0, 0, 0, 0, 0, 0, 0];
  const read = (bytes: number[]) => inspectFile(new Uint8Array(bytes));

  it("recognises the supported formats from their contents", () => {
    expect(read([0xff, 0xd8, 0xff, 0xe0])).toEqual({ type: "image/jpeg", mayBeTransparent: false, animated: false });
    expect(read(pngHeader(2))).toEqual({ type: "image/png", mayBeTransparent: false, animated: false });
    expect(read(pngHeader(6)).mayBeTransparent).toBe(true);
    expect(read([...pngHeader(3), 0, 0, 0, 0, ...ascii("tRNS"), 0, 0, 0, 0]).mayBeTransparent).toBe(true);
    expect(read([...pngHeader(2), 0, 0, 0, 0, ...ascii("acTL"), 0, 0, 0, 0]).animated).toBe(true);
    expect(read([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBPVP8X"), 10, 0, 0, 0, 0x02]).animated).toBe(true);
  });
  it("names the problem for files it cannot open", () => {
    expect(() => read([])).toThrow("empty");
    expect(() => read([0, 0, 0, 24, ...ascii("ftypheic")])).toThrow("HEIC");
    expect(() => read(ascii("GIF89a"))).toThrow("GIF");
    expect(() => read(ascii("%PDF-1.7"))).toThrow("not supported");
  });
});

describe("file names", () => {
  const source = { name: "My Photo.JPG", width: 100, height: 100, type: "image/jpeg" } as const;
  const output = { type: "image/webp", width: 100, height: 100, shrunkToFit: false, settings: DEFAULT_SETTINGS } as const;

  it("keeps readable names in any script", () => {
    expect(baseName("صورة العائلة.png")).toBe("صورة العائلة");
    expect(baseName("Łódź v1.2.jpeg")).toBe("Łódź v1.2");
  });
  it("removes unsafe characters and repeated extensions", () => {
    expect(baseName("a/b:c?.jpg")).toBe("abc");
    expect(baseName("photo.jpg.png")).toBe("photo");
    expect(baseName("invoice\u202egnp.jpg")).toBe("invoicegnp");
    expect(baseName(".png")).toBe("image");
    expect(baseName("CON.png")).toBe("CON-image");
    expect([...baseName("😀".repeat(300))]).toHaveLength(100);
  });
  it("adds a suffix that says what happened", () => {
    expect(outputFilename(source, output, DEFAULT_NAMING)).toBe("My Photo-compressed.webp");
    expect(outputFilename(source, { ...output, width: 50 }, DEFAULT_NAMING)).toBe("My Photo-resized.webp");
    expect(outputFilename(source, { ...output, width: 50, shrunkToFit: true }, DEFAULT_NAMING)).toBe("My Photo-compressed.webp");
    expect(outputFilename(source, { ...output, settings: settingsForGoal("convert") }, DEFAULT_NAMING)).toBe("My Photo-webp.webp");
    expect(outputFilename(source, output, { mode: "keep", suffix: "" })).toBe("My Photo.webp");
    expect(outputFilename(source, output, { mode: "custom", suffix: "/../x" })).toBe("My Photo..x.webp");
  });
  it("numbers repeated names without creating a new clash", () => {
    expect(uniqueNames(["a.jpg", "A.jpg", "a-2.jpg", "a.jpg"])).toEqual(["a.jpg", "A-2.jpg", "a-2-2.jpg", "a-3.jpg"]);
  });
  it("dates the ZIP file", () => {
    expect(zipFilename(new Date(2027, 0, 5))).toBe("darma-images-2027-01-05.zip");
  });
});
