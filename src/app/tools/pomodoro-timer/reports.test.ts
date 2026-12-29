import { describe, expect, it } from "vitest";
import { cycleLink, DEFAULT_FILTER, filterHistory, focusByDay, formatMinutes, parseCycleHash, resolveRange, summarize } from "./reports";
import { parseBackup } from "./storage";
import { createPomodoroStore } from "./store";
import type { PomodoroSessionEntry } from "./types";

const now = new Date(2026, 6, 13, 12);
const entry = (id: string, end: Date, extra: Partial<PomodoroSessionEntry> = {}): PomodoroSessionEntry => ({
  id, phase: "focus", task: "Essay", startedAt: new Date(end.getTime() - 1500_000).toISOString(), endedAt: end.toISOString(), plannedSeconds: 1500, elapsedSeconds: 1500, status: "completed", ...extra,
});
const history = [
  entry("a", new Date(2026, 6, 13, 9)),
  entry("b", new Date(2026, 6, 13, 0, 0)),
  entry("c", new Date(2026, 6, 12, 23, 59), { task: "Maths" }),
  entry("d", new Date(2026, 6, 7, 9), { status: "skipped", elapsedSeconds: 60 }),
  entry("e", new Date(2026, 6, 6, 9)),
  entry("f", new Date(2026, 6, 13, 9, 5), { phase: "shortBreak", task: "" }),
];

describe("pomodoro reports", () => {
  it("filters by local day, phase, result and task", () => {
    const ids = (filter: Partial<typeof DEFAULT_FILTER>) => filterHistory(history, { ...DEFAULT_FILTER, ...filter }, now).map(({ id }) => id);
    expect(ids({ range: "today" })).toEqual(["a", "b", "f"]);
    expect(ids({})).toEqual(["a", "b", "c", "d", "f"]);
    expect(ids({ range: "30", task: "maths" })).toEqual(["c"]);
    expect(ids({ status: "skipped" })).toEqual(["d"]);
    expect(ids({ range: "custom", from: "2026-07-06", to: "2026-07-07" })).toEqual(["d", "e"]);
    expect(ids({ range: "custom", from: "2026-07-07", to: "2026-07-06" })).toEqual([]);
    expect(resolveRange({ range: "custom", from: "2026-02-31", to: "2026-03-01" }, now)).toBeNull();
  });

  it("counts only completed focus time", () => {
    expect(summarize(history)).toEqual({ minutes: 100, sessions: 4, days: 3, skipped: 1 });
  });

  it("gives every day a total, across clock changes, and groups long ranges by week", () => {
    const march = focusByDay([], { from: "2026-03-20", to: "2026-04-10" });
    expect(new Set(march.totals.map(({ key }) => key)).size).toBe(22);
    const week = focusByDay(history, { from: "2026-07-07", to: "2026-07-13" });
    expect(week.totals.map(({ minutes }) => minutes)).toEqual([0, 0, 0, 0, 0, 25, 50]);
    const long = focusByDay(history, { from: "2026-05-01", to: "2026-07-13" });
    expect(long.unit).toBe("week");
    expect(long.totals.reduce((sum, { minutes }) => sum + minutes, 0)).toBe(100);
  });

  it("writes readable durations", () => {
    expect([0, 59, 60, 95].map(formatMinutes)).toEqual(["0 min", "59 min", "1 h", "1 h 35 min"]);
  });

  it("shares only cycle lengths in a link", () => {
    const cycle = { focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 25, sessionsBeforeLongBreak: 3 };
    const link = cycleLink("https://example.test", cycle);
    expect(link).toBe("https://example.test/tools/pomodoro-timer#cycle=50-10-25-3");
    expect(parseCycleHash(new URL(link).hash)).toEqual(cycle);
    for (const bad of ["", "#cycle=0-5-15-4", "#cycle=999-5-15-4", "#cycle=25-5-15-4x", "#cycle=25-5-15"]) expect(parseCycleHash(bad)).toBeNull();
  });
});

describe("backup and import", () => {
  const memory = () => {
    const map = new Map<string, string>();
    const limit = { bytes: Infinity };
    const storage = { getItem: (key: string) => map.get(key) ?? null, removeItem: (key: string) => void map.delete(key), setItem: (key: string, value: string) => { if (value.length > limit.bytes) throw new Error("full"); map.set(key, value); } };
    return { limit, store: createPomodoroStore({ storage, now: () => now.getTime() }) };
  };

  it("brings everything back on another browser", () => {
    const { store } = memory();
    store.importData({ history }, "merge");
    store.addTask("Essay", 3);
    store.savePreset({ name: "Mine", description: "", task: "", targetSessions: 2, config: { ...store.getState().settings.config, focusMinutes: 33 } });
    store.updateSettings({ theme: "night" });
    const parsed = parseBackup(store.backup());
    if (parsed.ok === false) throw new Error(parsed.error);
    const other = memory().store;
    expect(other.importData(parsed.data, "replace")).toBe(true);
    for (const key of ["history", "tasks", "presets", "settings"] as const) expect(other.getState()[key]).toEqual(store.getState()[key]);
    other.importData(parsed.data, "merge");
    expect(other.getState().history).toHaveLength(history.length);
    expect(other.getState().tasks).toHaveLength(1);
  });

  it("never touches a running session", () => {
    const { store } = memory();
    store.start();
    const before = store.getState().session;
    store.importData({ history }, "replace");
    expect(store.getState().session).toEqual(before);
  });

  it("puts everything back if part of an import cannot be saved", () => {
    const { store, limit } = memory();
    store.addTask("Keep me");
    limit.bytes = 700;
    expect(store.importData({ history, tasks: [] }, "replace")).toBe(false);
    expect(store.getState().tasks[0].title).toBe("Keep me");
    expect(store.getState().history).toEqual([]);
  });

  it("reads the report the previous version exported", () => {
    const parsed = parseBackup(JSON.stringify({ generatedAt: "2026-07-13T12:00:00.000Z", history, config: {} }));
    expect(parsed.ok && parsed.data.history).toHaveLength(history.length);
  });

  it.each(["", "{}", "[]", "12", '{"format":"darma-pomodoro-backup","version":2}', '{"format":"other","history":[]}'])("refuses %j with a clear reason", (text) => {
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(false);
  });

  it("drops unusable parts and keeps text as plain text", () => {
    const parsed = parseBackup(JSON.stringify({ format: "darma-pomodoro-backup", version: 1, history: [{ ...history[0], task: "<img src=x onerror=alert(1)>\u0000" }, { id: "../x" }], tasks: [{ id: "t", title: "" }] }));
    if (parsed.ok === false) throw new Error(parsed.error);
    expect(parsed.rejected).toBe(2);
    expect(parsed.data.history![0].task).toBe("<img src=x onerror=alert(1)>");
  });
});
