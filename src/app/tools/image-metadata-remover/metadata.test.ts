import { expect, it } from "vitest";
import { jpegSegments, parseMetadata, pngChunks, riffChunks, stripMetadata } from "./metadata";

function jpegMarker(marker: number, data: Uint8Array) {
  return Buffer.concat([Buffer.of(0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255), data]);
}

const orientation = Buffer.of(73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 18, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0);

it("cleans JPEG metadata across multiple scans while preserving their entropy bytes and orientation", () => {
  const entropy = Buffer.of(0x45, 0xff, 0, 0x31, 0xff, 0xd0, 0x23);
  const comment = jpegMarker(0xfe, Buffer.from("private note"));
  const scan = jpegMarker(0xda, Buffer.alloc(0));
  const exif = jpegMarker(0xe1, Buffer.concat([Buffer.from("Exif\0\0"), orientation]));
  const jpeg = Buffer.concat([Buffer.of(0xff, 0xd8), exif, scan, entropy, comment, scan, entropy, Buffer.of(0xff, 0xd9), Buffer.from("trailer")]);
  expect(parseMetadata(jpeg).orientation).toBe(6);
  const cleaned = stripMetadata(jpeg)!;
  expect(cleaned.removed).toEqual(["EXIF (APP1)", "Comment (COM)", "Trailing bytes"]);
  expect(parseMetadata(cleaned.data).orientation).toBe(6);
  expect(jpegSegments(cleaned.data).filter((segment) => segment.marker === 0xda)).toHaveLength(2);
  expect(Buffer.from(cleaned.data)).toEqual(Buffer.concat([Buffer.of(0xff, 0xd8), exif, scan, entropy, scan, entropy, Buffer.of(0xff, 0xd9)]));
  expect(() => stripMetadata(jpeg.subarray(0, jpeg.length - 9))).toThrow(/incomplete/);
  expect(() => stripMetadata(Buffer.concat([jpeg.subarray(0, 2), jpegMarker(0xe2, Buffer.from("MPF\0")), jpeg.subarray(2)]))).toThrow(/Multi-picture/);
});

function chunk(tag: string, data: Buffer, isRiff = false) {
  const len = Buffer.alloc(4);
  if (isRiff) {
    len.writeUInt32LE(data.length);
    return Buffer.concat([Buffer.from(tag), len, data, Buffer.alloc(data.length % 2)]);
  }
  len.writeUInt32BE(data.length);
  return Buffer.concat([len, Buffer.from(tag), data, Buffer.alloc(4)]);
}

it("strips PNG text and trailing bytes while preserving alpha-related chunks and optional ICC", () => {
  const png = Buffer.concat([
    Buffer.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", Buffer.alloc(13)),
    chunk("tEXt", Buffer.from("Author\0Example")), chunk("iCCP", Buffer.from("profile")),
    chunk("eXIf", orientation), chunk("tRNS", Buffer.of(0)), chunk("IDAT", Buffer.of(1, 2)),
    chunk("IEND", Buffer.alloc(0)), Buffer.from("trailer"),
  ]);
  expect(parseMetadata(png).entries.some((entry) => entry.detail === "Example")).toBe(true);
  const cleaned = stripMetadata(png, { keepColourProfile: false })!;
  expect(cleaned.removed).toEqual(["Text (tEXt)", "Colour profile (iCCP)", "EXIF (eXIf)", "Trailing bytes"]);
  expect(parseMetadata(cleaned.data).orientation).toBe(6);
  expect(pngChunks(cleaned.data).map((part) => part.type)).toEqual(["IHDR", "eXIf", "tRNS", "IDAT", "IEND"]);
  expect(pngChunks(stripMetadata(png)!.data).some((part) => part.type === "iCCP")).toBe(true);
});

it("retains WebP animation and orientation flags while rewriting container length and removing XMP", () => {
  const flags = Buffer.alloc(10);
  flags[0] = 0x0e;
  const body = Buffer.concat([chunk("VP8X", flags, true), chunk("ANMF", Buffer.alloc(16), true), chunk("EXIF", orientation, true), chunk("XMP ", Buffer.from("xmp"), true)]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length + 4);
  const webp = Buffer.concat([Buffer.from("RIFF"), size, Buffer.from("WEBP"), body]);
  const cleaned = stripMetadata(webp)!;
  expect(cleaned.removed).toEqual(["EXIF", "XMP"]);
  expect(cleaned.data[20]).toBe(0x0a);
  expect(Buffer.from(cleaned.data).readUInt32LE(4)).toBe(cleaned.data.length - 8);
  expect(riffChunks(cleaned.data).map((part) => part.fourcc)).toEqual(["VP8X", "ANMF", "EXIF"]);
  expect(parseMetadata(cleaned.data).orientation).toBe(6);
});

it("removes a GIF comment after image data and preserves the original graphics bytes", () => {
  const gif = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  const tagged = Buffer.concat([gif.subarray(0, -1), Buffer.of(0x21, 0xfe, 3, 97, 98, 99, 0, 0x3b)]);
  expect(parseMetadata(tagged).entries[0]?.detail).toBe("abc");
  expect(Buffer.from(stripMetadata(tagged)!.data)).toEqual(gif);
});


it("reads standard GPS latitude and longitude tags, then removes them from JPEG", () => {
  const tiff = Buffer.alloc(128);
  tiff.write("II");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  function tag(at: number, id: number, type: number, count: number, value: number) {
    tiff.writeUInt16LE(id, at);
    tiff.writeUInt16LE(type, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    tiff.writeUInt32LE(value, at + 8);
  }
  tag(10, 0x8825, 4, 1, 26);
  tiff.writeUInt16LE(4, 26);
  tag(28, 1, 2, 2, 83);
  tag(40, 2, 5, 3, 80);
  tag(52, 3, 2, 2, 87);
  tag(64, 4, 5, 3, 104);
  for (const [i, value] of [31, 30, 0, 34, 15, 0].entries()) {
    tiff.writeUInt32LE(value, 80 + 8 * i);
    tiff.writeUInt32LE(1, 84 + 8 * i);
  }
  const jpeg = Buffer.concat([Buffer.of(0xff, 0xd8), jpegMarker(0xe1, Buffer.concat([Buffer.from("Exif\0\0"), tiff])), jpegMarker(0xda, Buffer.alloc(0)), Buffer.of(0xff, 0xd9)]);
  expect(parseMetadata(jpeg).gps).toEqual({ lat: -31.5, lon: -34.25 });
  expect(parseMetadata(stripMetadata(jpeg)!.data).gps).toBeNull();
});

it("removes Content Credentials from PNG, WebP and GIF, as it does from JPEG", () => {
  const png = Buffer.concat([
    Buffer.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", Buffer.alloc(13)),
    chunk("caBX", Buffer.from("jumb c2pa author")), chunk("IDAT", Buffer.of(1, 2)), chunk("IEND", Buffer.alloc(0)),
  ]);
  const body = Buffer.concat([chunk("VP8L", Buffer.alloc(4), true), chunk("C2PA", Buffer.from("jumb c2pa author"), true)]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length + 4);
  const webp = Buffer.concat([Buffer.from("RIFF"), size, Buffer.from("WEBP"), body]);
  const plain = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  const gif = Buffer.concat([plain.subarray(0, -1), Buffer.of(0x21, 0xff, 11), Buffer.from("C2PA_GIF"), Buffer.of(1, 0, 0, 9), Buffer.from("jumb c2pa"), Buffer.of(0, 0x3b)]);
  for (const image of [png, webp, gif]) {
    expect(parseMetadata(image).c2pa).toBe(true);
    const cleaned = stripMetadata(image)!;
    expect(cleaned.removed).toEqual(["Content Credentials (C2PA)"]);
    expect(parseMetadata(cleaned.data).c2pa).toBe(false);
  }
});
