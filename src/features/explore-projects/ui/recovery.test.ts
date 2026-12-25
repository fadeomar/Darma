import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_DRAFT, type ProjectDraft } from "./projectDraft";
import { NEW_PROJECT_SCOPE, recovery } from "./recovery";

const draft = (title: string): ProjectDraft => ({
  ...EMPTY_DRAFT,
  title,
  metadata: { ...EMPTY_DRAFT.metadata, description: "<p>About</p>", tags: ["svg"], mainCategory: ["games"], attribution: { ...EMPTY_DRAFT.metadata.attribution, author: "A. Author" } },
  source: { html: "<svg></svg>", css: "svg{}", js: "let a", scriptType: "module" },
});

describe("recovery copies", () => {
  let store: Map<string, string>;
  let full = false;
  beforeEach(() => {
    store = new Map();
    full = false;
    vi.stubGlobal("localStorage", {
      get length() { return store.size; },
      key: (index: number) => [...store.keys()][index] ?? null,
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { if (full) throw new Error("QuotaExceededError"); store.set(key, value); },
      removeItem: (key: string) => store.delete(key),
    });
    vi.useFakeTimers({ now: new Date("2026-01-01T10:00:00Z") });
    return () => { vi.useRealTimers(); vi.unstubAllGlobals(); };
  });

  it("keeps every field, the title and the time", () => {
    expect(recovery.write(NEW_PROJECT_SCOPE, "a", draft("Sine wave"))).toBe(true);
    expect(recovery.list(NEW_PROJECT_SCOPE)).toMatchObject([{ workId: "a", savedAt: "2026-01-01T10:00:00.000Z", draft: draft("Sine wave") }]);
  });

  it("keeps separate work apart, newest first", () => {
    recovery.write(NEW_PROJECT_SCOPE, "a", draft(""));
    vi.advanceTimersByTime(1000);
    recovery.write(NEW_PROJECT_SCOPE, "b", draft("Sine wave"));
    recovery.write("project-1", "c", draft("Saved project"));
    const [newest, older] = recovery.list(NEW_PROJECT_SCOPE);
    expect([newest.draft.title, older.draft.title]).toEqual(["Sine wave", ""]);
    recovery.remove(older.key);
    expect(recovery.list(NEW_PROJECT_SCOPE).map((item) => item.workId)).toEqual(["b"]);
    recovery.clear(NEW_PROJECT_SCOPE, "b");
    expect(recovery.list(NEW_PROJECT_SCOPE)).toEqual([]);
    expect(recovery.list("project-1")).toHaveLength(1);
  });

  it("still offers copies made before this version", () => {
    store.set("darma.explore.recovery.v1.new", JSON.stringify({ draft: draft("Old"), savedAt: "2025-12-25T15:30:00.000Z" }));
    expect(recovery.list(NEW_PROJECT_SCOPE)).toMatchObject([{ workId: null, draft: { title: "Old" } }]);
  });

  it("reports when the browser will not keep a copy, and skips damaged ones", () => {
    full = true;
    expect(recovery.write(NEW_PROJECT_SCOPE, "a", draft("x"))).toBe(false);
    store.set("darma.explore.recovery.v2.new.z", "{broken");
    expect(recovery.list(NEW_PROJECT_SCOPE)).toEqual([]);
  });
});
