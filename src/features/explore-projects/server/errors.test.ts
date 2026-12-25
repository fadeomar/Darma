import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const guard = vi.hoisted(() => ({ assertAdminApi: vi.fn(async (): Promise<unknown> => ({ id: 1 })) }));
vi.mock("@/lib/auth/guards", () => guard);

import { toStorageError } from "./errors";
import { withAdmin } from "./http";

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError("secret-host.example relation ExploreProject", { code, clientVersion: "test", meta });

describe("storage failures", () => {
  it("tells a missing setup apart from an outage", () => {
    expect(toStorageError(known("P2021"))?.code).toBe("storage-not-ready");
    expect(toStorageError(known("P2010", { code: "42P01" }))?.code).toBe("storage-not-ready");
    expect(toStorageError(new Prisma.PrismaClientInitializationError("x", "test", "P1012"))?.code).toBe("storage-not-ready");
    expect(toStorageError(new Prisma.PrismaClientInitializationError("x", "test", "P1001"))?.code).toBe("storage-unavailable");
    expect(toStorageError(known("P1017"))?.code).toBe("storage-unavailable");
    expect(toStorageError(known("P2034"))?.code).toBe("storage-busy");
    expect(toStorageError(known("P2010", { code: "42601" }))).toBeNull();
    expect(toStorageError(new Error("x"))).toBeNull();
  });
});

describe("withAdmin", () => {
  afterEach(() => vi.restoreAllMocks());
  const call = async (handle: () => Promise<NextResponse>) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await withAdmin(new NextRequest("https://darma.test/api"), handle);
    return { status: response.status, body: await response.json(), log };
  };

  it("answers with safe wording and a reference that is also in the log", async () => {
    const { status, body, log } = await call(async () => { throw known("P2021"); });
    expect(status).toBe(503);
    expect(body.code).toBe("storage-not-ready");
    expect(JSON.stringify(body)).not.toMatch(/secret-host|ExploreProject|P2021/);
    const reference = /Reference: ([0-9a-f]{8})\./.exec(body.error)?.[1];
    expect(reference && String(log.mock.calls[0][0]).includes(reference)).toBe(true);
  });

  it("does not claim that nothing changed when it cannot know", async () => {
    const { status, body } = await call(async () => { throw new Error("boom"); });
    expect(status).toBe(500);
    expect(body).toMatchObject({ code: "unexpected" });
    expect(body.error).toMatch(/not confirmed/);
    expect(body.error).not.toMatch(/nothing was changed|boom/i);
  });
});
