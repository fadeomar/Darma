import type { Font } from "fontkit";
import type { FontKey, TextFont, TextFonts } from "./textLayout";

/** Noto fonts served from this site, under the SIL Open Font License. */
export const FONT_FILES: Record<FontKey, string> = {
  latin: "/fonts/pdf/NotoSans-Regular.ttf",
  arabic: "/fonts/pdf/NotoSansArabic-Regular.ttf",
};

export type LoadedFonts = { fonts: TextFonts; bytes: Record<FontKey, Uint8Array> };

let loaded: LoadedFonts | null = null;
let loading: Promise<LoadedFonts> | null = null;

export async function createFonts(bytes: Record<FontKey, Uint8Array>): Promise<LoadedFonts> {
  const [fontkit, hb] = await Promise.all([import("fontkit"), import("harfbuzzjs")]);
  const open = (data: Uint8Array): TextFont => {
    const font = new hb.Font(new hb.Face(new hb.Blob(data.slice().buffer), 0));
    const paths = new Map<number, string>();
    return {
      kit: fontkit.create(data as Buffer) as Font,
      shape(text, rtl) {
        const buffer = new hb.Buffer();
        buffer.addText(text);
        buffer.guessSegmentProperties();
        buffer.setDirection(rtl ? hb.Direction.RTL : hb.Direction.LTR);
        hb.shape(font, buffer);
        const positions = buffer.getGlyphPositions();
        return buffer.getGlyphInfos().map(({ codepoint, cluster }, index) => ({
          id: codepoint, cluster,
          xAdvance: positions[index].xAdvance, xOffset: positions[index].xOffset, yOffset: positions[index].yOffset,
        }));
      },
      path(id) {
        let path = paths.get(id);
        if (path === undefined) paths.set(id, path = font.glyphToPath(id));
        return path;
      },
    };
  };
  return { bytes, fonts: { latin: open(bytes.latin), arabic: open(bytes.arabic) } };
}

export function loadTextFonts(): Promise<LoadedFonts> {
  loading ??= (async () => {
    const read = async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("The text fonts could not be loaded.");
      return new Uint8Array(await response.arrayBuffer());
    };
    const [latin, arabic] = await Promise.all([read(FONT_FILES.latin), read(FONT_FILES.arabic)]);
    loaded = await createFonts({ latin, arabic });
    return loaded;
  })().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** The fonts, once `loadTextFonts` has finished. */
export function textFonts(): TextFonts | null {
  return loaded?.fonts ?? null;
}
