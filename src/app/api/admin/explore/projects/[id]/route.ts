import { NextRequest, NextResponse } from "next/server";

import { projectUpdateSchema, type ProjectUpdateInput } from "@/features/explore-projects/domain/schemas";
import { parseAdminJson, withAdmin } from "@/features/explore-projects/server/http";
import { getExploreProjectService } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  return withAdmin(request, async () => NextResponse.json(await getExploreProjectService().get((await params).id)));
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  return withAdmin(request, async (user) => {
    const { data, response } = await parseAdminJson(request, projectUpdateSchema);
    if (response) return response;
    return NextResponse.json(
      await getExploreProjectService().update((await params).id, data as ProjectUpdateInput, user.id),
    );
  });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  return withAdmin(request, async () => {
    const expectedVersion = Number(request.nextUrl.searchParams.get("version"));
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
      return NextResponse.json({ error: "Reload the list and try again." }, { status: 400 });
    }
    await getExploreProjectService().remove((await params).id, expectedVersion);
    return NextResponse.json({ ok: true });
  });
}
