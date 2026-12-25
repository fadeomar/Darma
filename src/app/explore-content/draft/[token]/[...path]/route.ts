import { assetResponse, notFoundResponse } from "@/features/explore-projects/server/contentResponse";
import { verifyDraftContentToken } from "@/features/explore-projects/server/contentToken";
import { DRAFT_SCOPE } from "@/features/explore-projects/server/projectService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uploaded files of one draft, for its isolated preview. The draft's code is never served here. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string; path: string[] }> }) {
  const { token, path } = await params;
  const projectId = await verifyDraftContentToken(token);
  if (!projectId) return notFoundResponse();
  return assetResponse(
    request,
    { projectId, scope: DRAFT_SCOPE, path: path.join("/").normalize("NFC") },
    "private, no-cache",
  );
}
