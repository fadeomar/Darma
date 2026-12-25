import type { ReviewIssue } from "../domain/review";
import type { ProjectAction, ProjectCreateInput, ProjectUpdateInput } from "../domain/schemas";
import type { CatalogEntrySource, ManagedProjectDetail, ProjectAsset } from "../domain/types";
import type { ManagementPage } from "../server/managementList";

const BASE = "/api/admin/explore";
const TIMEOUT_MS = 60_000;

/** A failed request, with a message that can be shown as it is. */
export class ApiError extends Error {
  readonly name = "ApiError";
  constructor(
    message: string,
    /** 0 means the request never reached the server. */
    readonly status: number,
    readonly code: string = "",
    readonly issues: ReviewIssue[] = [],
    readonly fields: Array<{ path: string; message: string }> = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init?.signal ? init : { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError("Darma took too long to answer, so the change is not confirmed. You can try again safely.", 0, "timeout");
    }
    throw new ApiError("Darma could not be reached. Check your connection and try again.", 0, "network");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) {
      throw new ApiError("You have been signed out. Sign in again in another tab, then retry here.", 401);
    }
    if (response.status === 413 && !body?.error) throw new ApiError("This is too large to send. Move large images or data into Files.", 413, "too-large");
    throw new ApiError(body?.error ?? `The server returned an error (${response.status}).`, response.status, body?.code, body?.issues, body?.fields);
  }
  // A sign-in page or a cut-off answer is not proof that anything was saved.
  if (!body) throw new ApiError("Darma sent an answer that could not be read, so the change is not confirmed. You can try again safely.", response.status, "unreadable");
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

const project = (id: string) => `/projects/${encodeURIComponent(id)}`;

export const projectApi = {
  list: (query: string, signal?: AbortSignal) => request<ManagementPage>(`/projects?${query}`, { signal }),
  get: (id: string) => request<ManagedProjectDetail>(project(id)),
  status: () => request<{ ok: true }>("/status"),
  /** Reuse the id when retrying, so one project is never saved twice. */
  create: (input: ProjectCreateInput, id: string) => request<ManagedProjectDetail>("/projects", json("POST", { ...input, id })),
  update: (id: string, input: ProjectUpdateInput) => request<ManagedProjectDetail>(project(id), json("PUT", input)),
  act: (id: string, action: ProjectAction) => request<ManagedProjectDetail>(`${project(id)}/actions`, json("POST", action)),
  duplicate: (source: CatalogEntrySource, id: string) =>
    request<ManagedProjectDetail>("/projects/duplicate", json("POST", { source, id })),
  remove: (id: string, version: number) => request<{ ok: true }>(`${project(id)}?version=${version}`, { method: "DELETE" }),
  putAsset: (id: string, path: string, bytes: Uint8Array) =>
    request<ProjectAsset>(`${project(id)}/assets?path=${encodeURIComponent(path)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
      body: bytes as unknown as BodyInit,
    }),
  removeAsset: (id: string, path: string) =>
    request<{ ok: true }>(`${project(id)}/assets?path=${encodeURIComponent(path)}`, { method: "DELETE" }),
};

export function previewUrl(source: CatalogEntrySource, id: string, thumbnail = false): string {
  return `${BASE}/preview/${source}/${encodeURIComponent(id)}${thumbnail ? "?thumbnail=1" : ""}`;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
