import { getToolRegistry } from "@/features/tools/registry";
import { isPublicReadyTool } from "@/features/tools/domain/publication";
import { createAtlasOgImage } from "@/features/visuals/og/createAtlasOgImage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tool = getToolRegistry().getById(id);
  if (!tool || !isPublicReadyTool(tool)) return new Response("Not found", { status: 404 });

  return createAtlasOgImage({
    eyebrow: "Browser tools",
    title: tool.title,
    description: tool.shortDescription ?? tool.description,
    labels: tool.tags.slice(0, 3),
    symbol: tool.icon === "code" ? "</>" : tool.icon === "paint" ? "Aa" : tool.icon === "image" ? "IMG" : tool.icon === "qrcode" ? "QR" : tool.icon === "palette" ? "#" : "D",
    accent: tool.secondaryCategory.includes("css") ? "orange" : "teal",
  });
}
