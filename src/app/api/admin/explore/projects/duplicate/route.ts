import { NextRequest, NextResponse } from "next/server";

import { bundledToDraft } from "@/features/explore-projects/domain/bundledToDraft";
import { projectDuplicateSchema } from "@/features/explore-projects/domain/schemas";
import { ProjectError } from "@/features/explore-projects/server/errors";
import { parseAdminJson, withAdmin } from "@/features/explore-projects/server/http";
import { getExploreProjectService, loadAllBundledElements } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return withAdmin(request, async (user) => {
    const { data, response } = await parseAdminJson(request, projectDuplicateSchema);
    if (response) return response;

    const service = getExploreProjectService();
    if (data.source === "managed") {
      return NextResponse.json(await service.duplicate(data.id, user.id), { status: 201 });
    }
    const element = (await loadAllBundledElements()).find((item) => item.id === data.id);
    if (!element) throw new ProjectError("not-found", "This bundled project no longer exists.");
    return NextResponse.json(await service.create(bundledToDraft(element), user.id), { status: 201 });
  });
}
