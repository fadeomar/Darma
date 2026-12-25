import { NextRequest, NextResponse } from "next/server";

import { buildIframeDoc } from "@/features/elements/utils/buildIframeDoc";
import { buildProjectDocument } from "@/features/explore-projects/preview/buildProjectDocument";
import { documentResponse, getRequestOrigin, notFoundResponse } from "@/features/explore-projects/server/contentResponse";
import { withAdmin } from "@/features/explore-projects/server/http";
import { getExploreProjectService, loadAllBundledElements } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Only images and styles: enough for a still thumbnail, with nothing executed. */
const BUNDLED_THUMBNAIL_POLICY =
  "default-src 'none'; style-src 'unsafe-inline' https:; font-src https: data:; img-src https: data:";

/**
 * The saved working copy as an isolated page. `?thumbnail=1` leaves scripts out
 * so a list of projects never runs any of them.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ source: string; id: string }> }) {
  return withAdmin(request, async () => {
    const { source, id } = await params;
    const allowScripts = request.nextUrl.searchParams.get("thumbnail") !== "1";

    if (source === "managed") {
      const project = await getExploreProjectService().get(id);
      const contentBaseUrl = `${getRequestOrigin(request)}${project.draftAssetBasePath}`;
      const html = buildProjectDocument(project.source, { contentBaseUrl, includeBase: true, allowScripts });
      return documentResponse(html, { contentBaseUrl, allowScripts }) as NextResponse;
    }

    const element = (await loadAllBundledElements()).find((item) => item.id === id);
    if (source !== "bundled" || !element) return notFoundResponse() as NextResponse;
    return documentResponse(buildIframeDoc({ html: element.html, css: element.css, js: allowScripts ? element.js : "" }), {
      contentBaseUrl: null,
      allowScripts,
      policy: allowScripts ? "" : BUNDLED_THUMBNAIL_POLICY,
    }) as NextResponse;
  });
}
