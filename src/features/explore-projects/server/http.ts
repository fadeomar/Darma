import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";

import { assertAdminApi } from "@/lib/auth/guards";
import { parseJsonBody } from "@/shared/http/validation";
import { ProjectError, toStorageError } from "./errors";

/** Room for the 1 MB source limit after JSON escaping. */
const MAX_JSON_BYTES = 4 * 1024 * 1024;

type AdminUser = Exclude<Awaited<ReturnType<typeof assertAdminApi>>, NextResponse>;

/**
 * Session cookies are SameSite=Lax, which already stops cross-site writes.
 * This second check also turns away sandboxed project frames ("null" origin).
 */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

/** Every management endpoint goes through here: authorisation first, then the work. */
export async function withAdmin(
  request: NextRequest,
  handle: (user: AdminUser) => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    if (request.method !== "GET" && !isSameOrigin(request)) {
      return NextResponse.json({ error: "This request came from another site." }, { status: 403 });
    }
    const user = await assertAdminApi(request);
    if (user instanceof NextResponse) return user;
    const response = await handle(user);
    if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof ProjectError) {
      return NextResponse.json({ error: error.message, code: error.code, issues: error.issues }, { status: error.status });
    }
    // The reference ties what the administrator sees to this log line.
    const reference = randomUUID().slice(0, 8);
    console.error(`[explore] Admin request failed (reference ${reference}):`, error);
    const storage = toStorageError(error);
    return NextResponse.json(
      {
        error: `${storage?.message ?? "Something unexpected went wrong on the server, so the change is not confirmed. You can try again safely."} Reference: ${reference}.`,
        code: storage?.code ?? "unexpected",
      },
      { status: storage?.status ?? 500 },
    );
  }
}

export async function readBody(request: NextRequest, maxBytes: number): Promise<Uint8Array | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export async function parseAdminJson<TSchema extends z.ZodTypeAny>(
  request: NextRequest,
  schema: TSchema,
): Promise<{ data: z.infer<TSchema>; response?: undefined } | { data?: undefined; response: NextResponse }> {
  const body = await readBody(request, MAX_JSON_BYTES);
  if (!body) return { response: NextResponse.json({ error: "The project is too large to save." }, { status: 413 }) };

  let json: unknown = null;
  try {
    json = JSON.parse(new TextDecoder().decode(body));
  } catch {
    // Falls through to the schema error below.
  }
  const parsed = parseJsonBody(schema, json);
  if (parsed.ok === false) {
    const first = parsed.error.issues[0];
    return {
      response: NextResponse.json(
        { error: first?.message ?? "Check the form and try again.", code: "validation", fields: parsed.error.issues },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}
