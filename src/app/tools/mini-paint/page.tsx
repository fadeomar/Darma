import { getToolRegistry } from "@/features/tools";
import { buildToolMetadata } from "@/features/tools/seo";
import { RecentToolTracker } from "@/features/tools/components/RecentToolTracker";
import MiniPaintFrame from "./MiniPaintFrame";

const tool = getToolRegistry().getById("mini-paint")!;
export const metadata = buildToolMetadata(tool);
export default function MiniPaintPage() {
  return <><h1 className="sr-only">{tool.title}</h1><RecentToolTracker id={tool.id} title={tool.title} href={tool.href} /><MiniPaintFrame /></>;
}
