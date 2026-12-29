import { DEFAULT_SETTINGS } from "./settings";
import type { Settings } from "./types";

export type Preset = { id: string; label: string; use: string; settings: Settings };

const make = (id: string, label: string, use: string, settings: Partial<Settings>): Preset => ({
  id,
  label,
  use,
  settings: { ...DEFAULT_SETTINGS, ...settings, goal: "platform", presetId: id },
});

/** An exact shape. The edges are cut off instead of stretching the picture. */
const exact = (width: number, height: number, quality = 82): Partial<Settings> => ({
  resize: "box", width: String(width), height: String(height), fit: "crop", format: "image/jpeg", quality,
});
const wide = (width: number, settings: Partial<Settings> = {}): Partial<Settings> => ({
  resize: "width", width: String(width), format: "image/webp", ...settings,
});
const limit = (limitKB: string): Partial<Settings> => ({ limitOn: true, limitKB });

export const MAIN_PRESETS: Preset[] = [
  make("youtube-thumbnail", "YouTube thumbnail", "The picture people see before a video plays", exact(1280, 720)),
  make("instagram-square", "Instagram square", "A square post", exact(1080, 1080)),
  make("profile-picture", "Profile picture", "For accounts, chat and staff pages", exact(512, 512, 85)),
  make("web-image", "Website image", "For articles and landing pages", wide(1600)),
  make("document-upload", "Document upload", "For application forms and portals", wide(1600, { format: "auto", ...limit("500") })),
  make("general-web", "General web image", "For sharing and everyday use", wide(1200, { format: "auto" })),
];

export const MORE_PRESETS: Preset[] = [
  make("blog-cover", "Blog cover", "The wide picture above an article", exact(1200, 675)),
  make("og-card", "Link preview", "The picture shown when a link is shared", exact(1200, 630, 84)),
  make("story-cover", "Story", "A tall phone-sized post", exact(1080, 1920)),
  make("chat-sharing", "Chat sharing", "Quick to send in messages", wide(1200, { format: "auto", ...limit("300") })),
  make("email-attachment", "Email attachment", "Small enough to send reliably", wide(1200, { format: "image/jpeg", ...limit("750") })),
  make("support-ticket", "Support ticket", "A screenshot that stays readable", wide(1600, { format: "image/jpeg", ...limit("1000") })),
  make("form-200kb", "Strict 200 KB form", "For forms with a very low limit", wide(1200, { format: "auto", ...limit("200") })),
  make("product-card", "Product card", "For shops and catalogues", wide(900, limit("250"))),
  make("portfolio-full", "Portfolio image", "Large, with higher quality", wide(1920, { quality: 86 })),
  make("mobile-web", "Mobile web", "For small screens", wide(960, limit("220"))),
  make("cms-thumbnail", "Small thumbnail", "For lists and media libraries", wide(640, limit("150"))),
  make("tiny-preview", "Tiny preview", "For placeholders", wide(480, limit("100"))),
  make("archive-quality", "Archive quality", "Full size, with very light compression", { format: "image/jpeg", quality: 92 }),
];

export const ALL_PRESETS = [...MAIN_PRESETS, ...MORE_PRESETS];
