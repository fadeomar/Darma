import { getSearchRouteRefs } from "@/features/search/lib/searchRouteRefs";
import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

export const dynamic = "force-static";

/** Page references used to record recent activity without the full index. */
export function GET() {
  return Response.json(getSearchRouteRefs(getUnifiedSearchEntities()), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
