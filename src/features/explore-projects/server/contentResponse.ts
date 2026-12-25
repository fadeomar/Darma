import { prisma } from "@/server/db/prisma";
import { buildProjectCsp, PROJECT_SANDBOX } from "../preview/policy";

/** The origin the browser used, which can differ from Next's own idea of it behind a proxy. */
export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? url.protocol.replace(":", "");
  if (!/^[\w.:[\]-]+$/.test(host) || !/^https?$/.test(protocol)) return url.origin;
  return `${protocol}://${host}`;
}

/**
 * Project files are untrusted and share Darma's hostname. The `sandbox`
 * directive gives each response an opaque origin even when somebody opens it
 * directly in a tab, so an uploaded SVG or page can never act as Darma.
 */
function isolationHeaders(csp: string): Record<string, string> {
  return {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
  };
}

export function documentResponse(
  html: string,
  { contentBaseUrl, allowScripts = true, cacheControl = "private, no-store", policy }: {
    contentBaseUrl: string | null;
    allowScripts?: boolean;
    cacheControl?: string;
    /** Replaces the project policy for bundled projects, which predate it. */
    policy?: string;
  },
): Response {
  const directives = policy ?? buildProjectCsp(contentBaseUrl, { allowScripts });
  const sandbox = allowScripts ? `sandbox ${PROJECT_SANDBOX}` : "sandbox";
  return new Response(html, {
    headers: {
      ...isolationHeaders([directives, "frame-ancestors 'self'", sandbox].filter(Boolean).join("; ")),
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cacheControl,
    },
  });
}

export function notFoundResponse(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

/** Resolves a single `bytes=start-end` range. Safari needs these to play media. */
export function resolveRange(header: string | null, size: number): { start: number; end: number } | "invalid" | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}

export async function assetResponse(
  request: Request,
  key: { projectId: string; scope: string; path: string },
  cacheControl: string,
): Promise<Response> {
  const asset = await prisma.exploreProjectAsset.findUnique({
    where: { projectId_scope_path: key },
    select: { mimeType: true, sha256: true, size: true },
  });
  if (!asset) return notFoundResponse();

  const headers: Record<string, string> = {
    ...isolationHeaders("default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"),
    // The frame has an opaque origin, so fonts, modules and fetch need CORS.
    // These files are readable by URL anyway and no cookies are involved.
    "Access-Control-Allow-Origin": "*",
    "Content-Type": asset.mimeType,
    "Cache-Control": cacheControl,
    "Accept-Ranges": "bytes",
    ETag: `"${asset.sha256}"`,
  };
  if (request.headers.get("if-none-match") === headers.ETag) return new Response(null, { status: 304, headers });

  const range = resolveRange(request.headers.get("range"), asset.size);
  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${asset.size}` } });
  }

  const blob = await prisma.exploreAssetBlob.findUnique({ where: { sha256: asset.sha256 }, select: { data: true } });
  if (!blob) return notFoundResponse();
  if (range) {
    return new Response(new Uint8Array(blob.data.subarray(range.start, range.end + 1)), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${range.start}-${range.end}/${asset.size}` },
    });
  }
  return new Response(new Uint8Array(blob.data), { headers });
}
