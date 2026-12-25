import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findMany: vi.fn() },
  session: { findFirst: vi.fn(async (): Promise<unknown> => null) },
}));
vi.mock("@/server/db/prisma", () => ({ prisma: db }));

import { AUTH_COOKIE } from "@/lib/auth/constants";
import { signAuthToken } from "@/lib/auth/jwt";
import { GET } from "./route";

const request = (cookie = "") => new NextRequest("https://darma.test/api/users", { headers: { cookie } });

describe("GET /api/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findMany.mockResolvedValue([]);
    process.env.AUTH_SECRET = "unit-test-secret-that-is-not-used-anywhere";
  });

  it("needs an active administrator session", async () => {
    const token = await signAuthToken({ sid: "s", uid: 1, role: "admin" }, 60);
    for (const cookie of ["", "role=admin", `${AUTH_COOKIE}=${token}`]) {
      expect((await GET(request(cookie))).status).toBe(401);
    }
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("asks only for named fields", async () => {
    db.session.findFirst.mockResolvedValueOnce({ user: { id: 1, role: "admin" } });
    const token = await signAuthToken({ sid: "s", uid: 1, role: "admin" }, 60);
    expect((await GET(request(`${AUTH_COOKIE}=${token}`))).status).toBe(200);
    expect(Object.keys(db.user.findMany.mock.calls[0][0].select)).toEqual(["id", "email", "username", "role", "createdAt"]);
  });
});
