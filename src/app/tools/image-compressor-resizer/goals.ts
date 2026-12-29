import { FileDown, Images, RefreshCw, Scaling, Target, type LucideIcon } from "lucide-react";
import type { Goal } from "./types";

export const GOALS: Array<{ id: Goal; title: string; hint: string; icon: LucideIcon }> = [
  { id: "smaller", title: "Make an image smaller", hint: "A lighter file that looks nearly the same.", icon: FileDown },
  { id: "limit", title: "Fit an upload size limit", hint: "For forms that say “maximum 500 KB”.", icon: Target },
  { id: "platform", title: "Resize for a platform", hint: "YouTube, Instagram, profile pictures or your own size.", icon: Scaling },
  { id: "convert", title: "Convert image format", hint: "Switch between JPG, PNG and WebP.", icon: RefreshCw },
  { id: "batch", title: "Optimize multiple images", hint: "Up to 20 at once, saved together as a ZIP.", icon: Images },
];
