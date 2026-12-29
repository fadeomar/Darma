import type { OutputMimeType } from "./types";

export type FileFacts = {
  type: OutputMimeType;
  /** The file can hold see-through areas. The pixels still have to be checked. */
  mayBeTransparent: boolean;
  animated: boolean;
};

const text = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const UNSUPPORTED = "This file type is not supported. Use a JPG, PNG or WebP image.";

/** Reads the start of a file, because the name and the reported type can both be wrong. */
export function inspectFile(bytes: Uint8Array): FileFacts {
  if (!bytes.length) throw new Error("This file is empty.");

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { type: "image/jpeg", mayBeTransparent: false, animated: false };
  }

  if (text(bytes, 1, 3) === "PNG" && bytes[0] === 0x89) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const colourType = bytes[25];
    let mayBeTransparent = colourType === 4 || colourType === 6;
    let animated = false;
    for (let offset = 8; offset + 8 <= bytes.length; ) {
      const chunk = text(bytes, offset + 4, 4);
      if (chunk === "IDAT") break;
      if (chunk === "tRNS") mayBeTransparent = true;
      if (chunk === "acTL") animated = true;
      offset += 12 + view.getUint32(offset);
    }
    return { type: "image/png", mayBeTransparent, animated };
  }

  if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 4) === "WEBP") {
    const extended = text(bytes, 12, 4) === "VP8X";
    return {
      type: "image/webp",
      mayBeTransparent: text(bytes, 12, 4) !== "VP8 ",
      animated: extended && (bytes[20] & 0x02) !== 0,
    };
  }

  if (text(bytes, 4, 4) === "ftyp") {
    const brand = text(bytes, 8, 4);
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(brand)) {
      throw new Error("This is a HEIC photo, which many iPhones use. Save or share it as a JPG first, then add it here.");
    }
    if (/^avi[fs]$/.test(brand)) throw new Error("AVIF images are not supported. Use a JPG, PNG or WebP image.");
  }
  if (text(bytes, 0, 3) === "GIF") throw new Error("GIF images are not supported. Use a JPG, PNG or WebP image.");
  throw new Error(UNSUPPORTED);
}
