import { buildProjectDocument } from "@/features/explore-projects/preview/buildProjectDocument";
import { assetResponse, documentResponse, getRequestOrigin, notFoundResponse } from "@/features/explore-projects/server/contentResponse";
import { getPublishedContentBasePath } from "@/features/explore-projects/server/contentToken";
import { getRevisionSource, listPublishedProjects } from "@/features/explore-projects/server/publishedProjects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Short, and never shared, so unpublishing takes effect within minutes everywhere. */
const CACHE_CONTROL = "private, max-age=120";

/** Files of the version that is live right now. Drafts and older versions answer 404. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string; revision: string; path: string[] }> },
) {
  const { projectId, revision, path } = await params;
  const project = (await listPublishedProjects()).find(
    (item) => item.id === projectId && String(item.revisionNumber) === revision,
  );
  if (!project) return notFoundResponse();

  const file = path.join("/");
  if (file !== "index.html") {
    return assetResponse(request, { projectId, scope: project.revisionId, path: file.normalize("NFC") }, CACHE_CONTROL);
  }

  const source = await getRevisionSource(project.revisionId);
  if (!source) return notFoundResponse();
  const contentBaseUrl = `${getRequestOrigin(request)}${getPublishedContentBasePath(projectId, project.revisionNumber)}`;
  return documentResponse(buildProjectDocument(source, { contentBaseUrl }), { contentBaseUrl, cacheControl: CACHE_CONTROL });
}
