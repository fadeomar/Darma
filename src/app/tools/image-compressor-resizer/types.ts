export type OutputMimeType = "image/jpeg" | "image/png" | "image/webp";

/** "auto" picks a format that suits the picture. "original" keeps the format of the file. */
export type OutputFormat = "auto" | "original" | OutputMimeType;

export type Goal = "smaller" | "limit" | "platform" | "convert" | "batch";

export type ResizeMode = "none" | "width" | "height" | "box" | "percent";

/** What to do when a width and a height are both given. Only "stretch" changes the shape of the picture. */
export type FitMode = "inside" | "crop" | "stretch";

export type CropFrom = "center" | "top" | "bottom" | "left" | "right";

export type Settings = {
  goal: Goal;
  /** 1 to 100. Used for JPG and WebP. */
  quality: number;
  format: OutputFormat;
  limitOn: boolean;
  /** The size limit in KB, as typed. */
  limitKB: string;
  /** Allows fewer pixels when lower quality alone cannot reach the limit. */
  allowShrink: boolean;
  resize: ResizeMode;
  width: string;
  height: string;
  percent: string;
  fit: FitMode;
  cropFrom: CropFrom;
  noEnlarge: boolean;
  /** Fills see-through areas when the output is JPG. */
  background: string;
  presetId: string | null;
};

export type SourceImage = {
  id: string;
  file: File;
  name: string;
  size: number;
  type: OutputMimeType;
  width: number;
  height: number;
  /** The original file, for display. */
  url: string;
  /** A small copy for lists, so twenty large photos are not all held in memory. */
  thumbUrl: string;
  transparent: boolean;
  animated: boolean;
};

export type OutputImage = {
  blob: Blob;
  url: string;
  size: number;
  type: OutputMimeType;
  width: number;
  height: number;
  /** The quality used, or null for PNG. */
  quality: number | null;
  /** Null when no limit was set. */
  limit: { bytes: number; reached: boolean } | null;
  /** True when pixels were removed only to reach the limit. */
  shrunkToFit: boolean;
  cropped: boolean;
  stretched: boolean;
  filledBackground: string | null;
  /** The settings that made this file. */
  settings: Settings;
};

export type ItemStatus = "ready" | "processing" | "done" | "failed";

export type ImageItem = {
  source: SourceImage;
  status: ItemStatus;
  error?: string;
  output?: OutputImage;
};
