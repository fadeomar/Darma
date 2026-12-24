import { getUnifiedSearchEntities } from "@/features/search/lib/unifiedSearchRegistry";

// Built once per deployment. The catalogue only changes with a deployment too.
export const dynamic = "force-static";

/** The full search index, requested when the command palette opens. */
export function GET() {
  return Response.json(getUnifiedSearchEntities(), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
