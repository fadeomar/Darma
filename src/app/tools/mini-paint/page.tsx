import { getToolRegistry } from "@/features/tools";
import { buildToolMetadata } from "@/features/tools/seo";
import { RecentToolTracker } from "@/features/tools/components/RecentToolTracker";
import MiniPaintFrame from "./MiniPaintFrame";
import { resolveMiniPaintAppUrl } from "./appUrl";

const tool = getToolRegistry().getById("mini-paint")!;

export const metadata = buildToolMetadata(tool);

export default function MiniPaintPage() {
  const appUrl = resolveMiniPaintAppUrl(process.env.MINIPAINT_APP_URL, process.env.NODE_ENV === "development");
  return (
    <>
      <h1 className="sr-only">{tool.title}</h1>
      <RecentToolTracker id={tool.id} title={tool.title} href={tool.href} />
      <MiniPaintFrame appUrl={appUrl} />
    </>
  );
}
