import { afterEach, describe, expect, it, vi } from "vitest";
import { createLocalStore } from "./createLocalStore";
import { createLocalJsonStore } from "../../features/games/engine/gameStorageAdapter";
import { readGameExperienceStore, DEFAULT_GAME_EXPERIENCE_STORE } from "../../features/games/engine/gameExperienceStorage";

const core = () => createLocalStore({ key: "core", version: 1, fallback: 0 });
const game = () => createLocalJsonStore({ key: "game", version: 1, defaultState: 0 });
afterEach(() => vi.unstubAllGlobals());

describe("local storage resilience", () => {
  it("handles unavailable window", () => {
    vi.stubGlobal("window", undefined);
    expect(core().read()).toBe(0);
    expect(() => core().write(1)).not.toThrow();
    expect(() => core().reset()).not.toThrow();
    expect(game().read()).toBe(0);
    expect(game().write(1)).toBe(false);
    expect(game().reset()).toBe(false);
  });
  it("handles a throwing localStorage getter", () => {
    vi.stubGlobal("window", { get localStorage() { throw new DOMException("Blocked", "SecurityError"); } });
    expect(core().read()).toBe(0);
    expect(() => core().write(1)).not.toThrow();
    expect(() => core().reset()).not.toThrow();
    expect(game().read()).toBe(0);
    expect(game().write(1)).toBe(false);
    expect(game().reset()).toBe(false);
    expect(readGameExperienceStore()).toEqual(DEFAULT_GAME_EXPERIENCE_STORE);
  });
  it("reads existing data even when writes exceed quota", () => {
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => key === "core" ? '{"version":1,"value":7}' : "7",
      setItem: () => { throw new DOMException("Full", "QuotaExceededError"); },
      removeItem: vi.fn(),
    } });
    expect(core().read()).toBe(7);
    expect(game().read()).toBe(7);
    expect(() => core().write(1)).not.toThrow();
    expect(game().write(1)).toBe(false);
  });
  it.each(["{", "null", '{"version":1}', '{"version":2,"value":7}'])("rejects invalid core payload %s", (raw) => {
    vi.stubGlobal("window", { localStorage: { getItem: () => raw } });
    expect(core().read()).toBe(0);
  });
  it("preserves normal round trips and resets only the requested key", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    } });
    core().write(4);
    expect(game().write(8)).toBe(true);
    expect(core().read()).toBe(4);
    expect(game().read()).toBe(8);
    core().reset();
    expect(core().read()).toBe(0);
    expect(game().read()).toBe(8);
    expect(game().reset()).toBe(true);
    expect(game().read()).toBe(0);
  });
});
