import { getSearchRouteRefs } from "@/features/search/lib/searchRouteRefs";
import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

// Explore projects can be published at any time. Publishing refreshes this route
// (see refreshPublishedProjects); the timer is the fallback.
export const dynamic = "force-static";
export const revalidate = 300;

/** Page references used to record recent activity without the full index. */
export async function GET() {
  return Response.json(getSearchRouteRefs(await getUnifiedSearchEntities()), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
