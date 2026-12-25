import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, projectApi } from "./api";
import { EMPTY_DRAFT } from "./projectDraft";

const answer = (make: () => Response | Error) =>
  vi.stubGlobal("fetch", vi.fn(async () => { const result = make(); if (result instanceof Error) throw result; return result; }));
const failure = () => projectApi.create(EMPTY_DRAFT, "id").then(() => null, (error) => error as ApiError);

describe("save requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("never treats an unreadable answer as a save", async () => {
    answer(() => new Response("<html>Sign in</html>", { status: 200 }));
    expect(await failure()).toMatchObject({ code: "unreadable" });
  });

  it("tells the common failures apart", async () => {
    answer(() => new TypeError("Failed to fetch"));
    expect(await failure()).toMatchObject({ status: 0, code: "network" });
    answer(() => new DOMException("late", "TimeoutError"));
    expect(await failure()).toMatchObject({ code: "timeout", message: expect.stringMatching(/not confirmed/) });
    answer(() => Response.json({ error: "Unauthorized" }, { status: 401 }));
    expect((await failure())?.message).toMatch(/signed out/);
    answer(() => new Response("Request Entity Too Large", { status: 413 }));
    expect(await failure()).toMatchObject({ code: "too-large" });
    answer(() => Response.json({ error: "Not set up.", code: "storage-not-ready" }, { status: 503 }));
    expect(await failure()).toMatchObject({ status: 503, code: "storage-not-ready", message: "Not set up." });
  });

  it("sends the same id on a retry", async () => {
    answer(() => Response.json({ id: "id" }, { status: 201 }));
    await projectApi.create(EMPTY_DRAFT, "same");
    await projectApi.create(EMPTY_DRAFT, "same");
    const bodies = vi.mocked(fetch).mock.calls.map(([, init]) => JSON.parse(String(init?.body)).id);
    expect(bodies).toEqual(["same", "same"]);
  });
});
