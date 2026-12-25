import { ASSET_LIMITS, formatBytes } from "../domain/assets";
import { ImportError, isIgnoredPath, isReadableImportPath, ZIP_LIMITS, type ImportFileSet } from "./readZip";

export type GitHubReference = { owner: string; repo: string; ref: string | null; folder: string };

const NAME = /^[\w.-]{1,100}$/;

/** Accepts a repository link, or a link to one branch and folder inside it. */
export function parseGitHubUrl(input: string): GitHubReference | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !/^(?:www\.)?github\.com$/.test(url.hostname)) return null;
  const [owner, rawRepo, view, ref, ...folder] = url.pathname.split("/").filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return "";
    }
  });
  const repo = rawRepo?.replace(/\.git$/, "");
  if (!owner || !repo || !NAME.test(owner) || !NAME.test(repo) || (view && view !== "tree")) return null;
  if (folder.some((part) => !part || part === "..")) return null;
  return { owner, repo, ref: ref ?? null, folder: folder.length ? `${folder.join("/")}/` : "" };
}

export type GitHubImport = ImportFileSet & {
  repositoryUrl: string;
  owner: string;
  name: string;
  /** SPDX id reported by GitHub, or "unknown". */
  license: string;
};

type Fetch = typeof fetch;

async function getJson(fetcher: Fetch, url: string): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetcher(url, { headers: { Accept: "application/vnd.github+json" }, credentials: "omit" });
  } catch {
    throw new ImportError("GitHub could not be reached. Check your connection and try again.");
  }
  if (response.status === 404) throw new ImportError("GitHub has no public repository, branch or folder at that link.");
  if (response.status === 403 || response.status === 429) {
    throw new ImportError("GitHub has paused requests from your network for up to an hour. Download the repository as a ZIP and import that instead.");
  }
  if (!response.ok) throw new ImportError(`GitHub returned an error (${response.status}). Try again, or import a ZIP.`);
  return response.json();
}

/**
 * Reads a public repository straight from the administrator's browser, with no
 * credentials. Darma's server makes no request, so a link cannot be used to
 * reach anything inside its network. No repository script is run.
 */
export async function readGitHubProject(reference: GitHubReference, fetcher: Fetch = fetch): Promise<GitHubImport> {
  const api = `https://api.github.com/repos/${reference.owner}/${reference.repo}`;
  const repository = await getJson(fetcher, api);
  const ref = reference.ref ?? String(repository.default_branch);
  const tree = await getJson(fetcher, `${api}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
  if (tree.truncated === true) throw new ImportError("This repository is too large to import. Download the folder you need and import it as a ZIP.");

  const entries = (Array.isArray(tree.tree) ? tree.tree : []) as Array<{ path?: unknown; type?: unknown; size?: unknown; mode?: unknown }>;
  const wanted: Array<{ path: string; size: number }> = [];
  const skipped: ImportFileSet["skipped"] = [];
  for (const entry of entries) {
    if (entry.type !== "blob" || entry.mode === "120000" || typeof entry.path !== "string") continue;
    const isLicense = /^(?:licen[cs]e|copying)(?:\.(?:md|txt))?$/i.test(entry.path);
    if (isIgnoredPath(entry.path) || (!entry.path.startsWith(reference.folder) && !isLicense)) continue;
    const size = Number(entry.size) || 0;
    if (!isReadableImportPath(entry.path)) skipped.push({ path: entry.path, reason: "This file type is not supported." });
    else if (size > ASSET_LIMITS.maxFileBytes) skipped.push({ path: entry.path, reason: `Larger than ${formatBytes(ASSET_LIMITS.maxFileBytes)}.` });
    else wanted.push({ path: entry.path, size });
  }

  if (wanted.length === 0) throw new ImportError("No HTML, CSS, JavaScript or media files were found at that link.");
  if (wanted.length > ASSET_LIMITS.maxFiles * 2) {
    throw new ImportError(`That link covers ${wanted.length} files. Link to the project's own folder instead, for example …/tree/main/my-project.`);
  }
  if (wanted.reduce((sum, file) => sum + file.size, 0) > ZIP_LIMITS.maxExtractedBytes) {
    throw new ImportError(`Those files total more than ${formatBytes(ZIP_LIMITS.maxExtractedBytes)}.`);
  }

  const files: ImportFileSet["files"] = [];
  for (let start = 0; start < wanted.length; start += 6) {
    files.push(
      ...(await Promise.all(
        wanted.slice(start, start + 6).map(async ({ path }) => {
          const encoded = path.split("/").map(encodeURIComponent).join("/");
          const url = `https://raw.githubusercontent.com/${reference.owner}/${reference.repo}/${encodeURIComponent(ref)}/${encoded}`;
          const response = await fetcher(url, { credentials: "omit" }).catch(() => null);
          if (!response?.ok) throw new ImportError(`"${path}" could not be downloaded from GitHub. Try again.`);
          return { path, bytes: new Uint8Array(await response.arrayBuffer()) };
        }),
      )),
    );
  }

  const spdx = (repository.license as { spdx_id?: unknown } | null)?.spdx_id;
  return {
    files,
    skipped,
    repositoryUrl: `https://github.com/${reference.owner}/${reference.repo}${reference.folder ? `/tree/${ref}/${reference.folder.slice(0, -1)}` : ""}`,
    owner: reference.owner,
    name: (reference.folder ? reference.folder.slice(0, -1).split("/").at(-1) : reference.repo) ?? reference.repo,
    license: typeof spdx === "string" && spdx !== "NOASSERTION" ? spdx.replace(/-(?:only|or-later)$/, "") : "unknown",
  };
}
