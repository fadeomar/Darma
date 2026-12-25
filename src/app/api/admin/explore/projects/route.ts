import { NextRequest, NextResponse } from "next/server";

import { projectCreateRequestSchema, type ProjectCreateRequest } from "@/features/explore-projects/domain/schemas";
import { parseAdminJson, withAdmin } from "@/features/explore-projects/server/http";
import { bundledToEntry, managedToEntry, parseManagementQuery, queryEntries } from "@/features/explore-projects/server/managementList";
import { parseMetadata } from "@/features/explore-projects/server/projectService";
import { prisma } from "@/server/db/prisma";
import { getExploreProjectService, loadAllBundledElements } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return withAdmin(request, async () => {
    const [managed, bundled] = await Promise.all([
      prisma.exploreProject.findMany({
        select: {
          id: true, slug: true, title: true, status: true, metadata: true,
          hasUnpublishedChanges: true, updatedAt: true, version: true,
        },
      }),
      loadAllBundledElements(),
    ]);
    const entries = [
      ...managed.map((project) => managedToEntry({ ...project, metadata: parseMetadata(project.metadata) })),
      ...bundled.map(bundledToEntry),
    ];
    return NextResponse.json(queryEntries(entries, parseManagementQuery(request.nextUrl.searchParams)));
  });
}

export async function POST(request: NextRequest) {
  return withAdmin(request, async (user) => {
    const { data, response } = await parseAdminJson(request, projectCreateRequestSchema);
    if (response) return response;
    const { id, ...input } = data as ProjectCreateRequest;
    const project = await getExploreProjectService().create(input, user.id, id);
    return NextResponse.json(project, { status: 201 });
  });
}
