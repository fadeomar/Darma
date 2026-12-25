import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => {
  const session = { findFirst: vi.fn(async (): Promise<unknown> => null) };
  // Any other query means a handler did work before checking who was asking.
  const prisma = new Proxy({ session } as Record<string, unknown>, {
    get: (target, name: string) => {
      if (name in target) return target[name];
      throw new Error(`Database used before authorisation: ${name}`);
    },
  });
  return { prisma, session };
});
vi.mock("@/server/db/prisma", () => ({ prisma: database.prisma }));

import * as preview from "@/app/api/admin/explore/preview/[source]/[id]/route";
import * as project from "@/app/api/admin/explore/projects/[id]/route";
import * as actions from "@/app/api/admin/explore/projects/[id]/actions/route";
import * as assets from "@/app/api/admin/explore/projects/[id]/assets/route";
import * as duplicate from "@/app/api/admin/explore/projects/duplicate/route";
import * as projects from "@/app/api/admin/explore/projects/route";
import * as status from "@/app/api/admin/explore/status/route";
import * as users from "@/app/api/users/route";
import { AUTH_COOKIE } from "@/lib/auth/constants";
import { signAuthToken, verifyAuthToken } from "@/lib/auth/jwt";
import { getRequestOrigin, resolveRange } from "./contentResponse";
import { signDraftContentToken, verifyDraftContentToken } from "./contentToken";
import { isSameOrigin, readBody } from "./http";

beforeAll(() => {
  process.env.AUTH_SECRET = "unit-test-secret-that-is-not-used-anywhere";
});

const request = (method: string, headers: Record<string, string> = {}) =>
  new NextRequest("https://darma.test/api", { method, headers: { host: "darma.test", ...headers } });

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
const endpoints = Object.entries({ projects, project, actions, assets, duplicate, preview, status, users }).flatMap(([name, module]) =>
  Object.entries(module as Record<string, unknown>)
    .filter(([method]) => ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method))
    .map(([method, handler]) => [`${method} ${name}`, method, handler as Handler] as const),
);

describe("management endpoints", () => {
  it("covers every endpoint", () => expect(endpoints).toHaveLength(12));

  it.each(endpoints)("%s turns away visitors, members and forged sessions", async (_name, method, handler) => {
    const token = (role: string) => signAuthToken({ sid: "s", uid: 1, role }, 60);
    const draft = await signDraftContentToken("p1");
    for (const cookie of ["", `${AUTH_COOKIE}=${await token("user")}`, `${AUTH_COOKIE}=${await token("admin")}`, `${AUTH_COOKIE}=${draft}`, "role=admin"]) {
      const response = await handler(request(method, { cookie }), { params: Promise.resolve({ id: "p1", source: "managed" }) });
      expect(response.status, cookie.slice(0, 20)).toBe(401);
    }
  });

  it("rejects an administrator token after the account loses the role", async () => {
    database.session.findFirst.mockResolvedValueOnce({ user: { id: 1, role: "user" } });
    const cookie = `${AUTH_COOKIE}=${await signAuthToken({ sid: "s", uid: 1, role: "admin" }, 60)}`;
    expect((await projects.GET(request("GET", { cookie }))).status).toBe(401);
  });

  it("rejects writes from other sites and from sandboxed projects", async () => {
    for (const origin of ["https://evil.test", "null", "https://darma.test.evil.test"]) {
      expect((await projects.POST(request("POST", { origin }))).status).toBe(403);
    }
    expect(isSameOrigin(request("POST", { origin: "https://darma.test" }))).toBe(true);
    expect(isSameOrigin(request("POST", { "sec-fetch-site": "cross-site" }))).toBe(false);
  });
});

describe("draft file links", () => {
  it("open one draft and cannot be used to sign in", async () => {
    const token = await signDraftContentToken("p1");
    expect(await verifyDraftContentToken(token)).toBe("p1");
    await expect(verifyAuthToken(token)).rejects.toThrow();
  });

  it("reject a login token, a changed token and an expired token", async () => {
    expect(await verifyDraftContentToken(await signAuthToken({ sid: "s", uid: 1, role: "admin" }, 60))).toBeNull();
    const token = await signDraftContentToken("p1");
    const [head, , signature] = token.split(".");
    const payload = Buffer.from(JSON.stringify({ pid: "p2", aud: "explore-draft-content", exp: 9999999999 })).toString("base64url");
    expect(await verifyDraftContentToken(`${head}.${payload}.${signature}`)).toBeNull();
    vi.useFakeTimers({ now: Date.now() + 5 * 60 * 60 * 1000 });
    try {
      expect(await verifyDraftContentToken(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("content requests", () => {
  it("resolves byte ranges", () => {
    expect(resolveRange(null, 10)).toBeNull();
    expect(resolveRange("bytes=0-3", 10)).toEqual({ start: 0, end: 3 });
    expect(resolveRange("bytes=4-", 10)).toEqual({ start: 4, end: 9 });
    expect(resolveRange("bytes=-3", 10)).toEqual({ start: 7, end: 9 });
    expect(resolveRange("bytes=0-99", 10)).toEqual({ start: 0, end: 9 });
    expect(resolveRange("bytes=10-", 10)).toBe("invalid");
    expect(resolveRange("bytes=0-1,3-4", 10)).toBeNull();
  });

  it("does not let a host header add to the content policy", () => {
    const origin = getRequestOrigin(new Request("https://darma.test/x", { headers: { "x-forwarded-host": "a.test; script-src *" } }));
    expect(origin).toBe("https://darma.test");
  });

  it("stops reading an upload once it passes the limit", async () => {
    const upload = (size: number) => new NextRequest("https://darma.test/x", { method: "PUT", body: new Uint8Array(size) });
    expect(await readBody(upload(11), 10)).toBeNull();
    expect(await readBody(upload(10), 10)).toHaveLength(10);
  });
});
