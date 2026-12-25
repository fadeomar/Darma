import { NextRequest, NextResponse } from "next/server";

import { withAdmin } from "@/features/explore-projects/server/http";
import { getExploreProjectService } from "@/server/repositories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the editor say up front when projects cannot be saved. */
export async function GET(request: NextRequest) {
  return withAdmin(request, async () => {
    await getExploreProjectService().checkStorage();
    return NextResponse.json({ ok: true });
  });
}
