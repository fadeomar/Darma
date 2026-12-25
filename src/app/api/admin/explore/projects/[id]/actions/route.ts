import { NextRequest, NextResponse } from "next/server";

import { projectActionSchema, type ProjectAction } from "@/features/explore-projects/domain/schemas";
import type { ManagedProjectDetail } from "@/features/explore-projects/domain/types";
import { parseAdminJson, withAdmin } from "@/features/explore-projects/server/http";
import type { ExploreProjectService } from "@/features/explore-projects/server/projectService";
import { refreshPublishedProjects } from "@/features/explore-projects/server/publishedProjects";
import { getExploreProjectService } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function run(service: ExploreProjectService, id: string, action: ProjectAction, userId: number): Promise<ManagedProjectDetail> {
  switch (action.action) {
    case "publish":
      return service.publish(id, action.expectedVersion, userId);
    case "unpublish":
      return service.unpublish(id, action.expectedVersion, userId);
    case "archive":
      return service.archive(id, action.expectedVersion, userId);
    case "restore":
      return service.restore(id, action.expectedVersion, userId);
    case "restore-revision":
      return service.restoreRevision(id, action.expectedVersion, action.revisionId, userId);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(request, async (user) => {
    const { data, response } = await parseAdminJson(request, projectActionSchema);
    if (response) return response;
    // Commits before returning, so caches are never cleared for a change that failed.
    const project = await run(getExploreProjectService(), (await params).id, data as ProjectAction, user.id);
    refreshPublishedProjects();
    return NextResponse.json(project);
  });
}
