import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

// Explore projects can be published at any time. Publishing refreshes this route
// (see refreshPublishedProjects); the timer is the fallback.
export const dynamic = "force-static";
export const revalidate = 300;

/** The full search index, requested when the command palette opens. */
export async function GET() {
  return Response.json(await getUnifiedSearchEntities(), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
