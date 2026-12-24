import { NextRequest, NextResponse } from "next/server";

import { ASSET_LIMITS, formatBytes } from "@/features/explore-projects/domain/assets";
import { readBody, withAdmin } from "@/features/explore-projects/server/http";
import { getExploreProjectService } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** One file per request, sent as the raw body with its project path in `?path=`. */
export async function PUT(request: NextRequest, { params }: RouteContext) {
  return withAdmin(request, async () => {
    const path = request.nextUrl.searchParams.get("path") ?? "";
    const bytes = await readBody(request, ASSET_LIMITS.maxFileBytes);
    if (!bytes) {
      return NextResponse.json(
        { error: `"${path.slice(0, 120)}" is larger than ${formatBytes(ASSET_LIMITS.maxFileBytes)}.` },
        { status: 413 },
      );
    }
    return NextResponse.json(await getExploreProjectService().putAsset((await params).id, path, bytes));
  });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  return withAdmin(request, async () => {
    await getExploreProjectService().removeAsset((await params).id, request.nextUrl.searchParams.get("path") ?? "");
    return NextResponse.json({ ok: true });
  });
}
