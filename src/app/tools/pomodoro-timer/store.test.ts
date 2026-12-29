import { describe, expect, it } from "vitest";
import { POMODORO_PRESETS } from "./presets";
import { createPomodoroStore, LEGACY_HISTORY_KEY, LEGACY_SETTINGS_KEY, RECOVERY_KEY, sliceKey } from "./store";
import { DEFAULT_CONFIG } from "./timer";
import type { PomodoroConfig, PomodoroSessionEntry } from "./types";

const MIN = 60_000;
const START = new Date(2026, 6, 13, 10, 0, 0).getTime();

class FakeStorage {
  map = new Map<string, string>();
  full = false;
  getItem = (key: string) => this.map.get(key) ?? null;
  setItem = (key: string, value: string) => {
    if (this.full) throw new DOMException("full", "QuotaExceededError");
    this.map.set(key, value);
  };
  removeItem = (key: string) => void this.map.delete(key);
}

function setup(storage: FakeStorage | null = new FakeStorage(), at = START) {
  const clock = { now: at };
  let count = 0;
  const open = () => {
    const tab = ++count;
    let id = 0;
    return createPomodoroStore({ storage, now: () => clock.now, newId: () => `tab${tab}-${++id}` });
  };
  return { storage: storage as FakeStorage, clock, open, store: open() };
}

const oldEntry = (i: number, extra: Partial<PomodoroSessionEntry> = {}): PomodoroSessionEntry => ({
  id: `old-${i}`, phase: "focus", task: `Task ${i}`, startedAt: new Date(START - (i + 1) * 30 * MIN).toISOString(), endedAt: new Date(START - (i + 1) * 30 * MIN + 25 * MIN).toISOString(),
  plannedSeconds: 1500, elapsedSeconds: 1500, status: "completed", ...extra,
});

describe("running a session", () => {
  it("counts down from a deadline and records the session once", () => {
    const { store, clock } = setup();
    store.start();
    clock.now += 25 * MIN - 1;
    expect(store.finish()).toBeNull();
    clock.now += 1;
    expect(store.finish()).toMatchObject({ finished: "focus", next: "shortBreak", late: false, started: false });
    expect(store.finish()).toBeNull();
    expect(store.getState().history).toHaveLength(1);
    expect(store.getState().session).toMatchObject({ phase: "shortBreak", status: "idle", remainingMs: 5 * MIN, cycleDone: 1 });
  });

  it("does not count paused time as focus", () => {
    const { store, clock } = setup();
    store.start();
    clock.now += 10 * MIN;
    store.pause();
    clock.now += 60 * MIN;
    expect(store.finish()).toBeNull();
    store.start();
    clock.now += 5 * MIN;
    store.skip(store.getState().session.sessionId);
    expect(store.getState().history[0]).toMatchObject({ status: "skipped", elapsedSeconds: 15 * 60 });
    expect(store.getState().session.cycleDone).toBe(0);
  });

  it.each([[1], [3], [4], [12]])("gives a long break after %i sessions, then starts a new cycle", (rounds) => {
    const { store, clock } = setup();
    store.updateConfig({ sessionsBeforeLongBreak: rounds });
    const phases: string[] = [];
    for (let i = 0; i < rounds * 2; i++) {
      store.start();
      clock.now = store.getState().session.dueAt!;
      phases.push(store.finish()!.next);
    }
    expect(phases.filter((phase) => phase === "longBreak")).toHaveLength(1);
    expect(phases[rounds * 2 - 2]).toBe("longBreak");
    expect(store.getState().session).toMatchObject({ phase: "focus", cycleDone: 0 });
  });

  it.each([[false, false], [true, false], [false, true], [true, true]])("respects auto-start breaks=%s focus=%s", (autoStartBreaks, autoStartFocus) => {
    const { store, clock } = setup();
    store.updateConfig({ autoStartBreaks, autoStartFocus });
    store.start();
    clock.now = store.getState().session.dueAt!;
    expect(store.finish()!.started).toBe(autoStartBreaks);
    store.start();
    clock.now = store.getState().session.dueAt!;
    expect(store.finish()!.started).toBe(autoStartFocus);
    expect(store.getState().history).toHaveLength(2);
  });

  it.each(POMODORO_PRESETS.map((preset) => [preset.id, preset] as const))("runs a full focus session with %s", (_id, preset) => {
    const { store, clock } = setup();
    store.applyDurations(preset.config, preset.id);
    store.start();
    clock.now += preset.config.focusMinutes * MIN;
    expect(store.finish()!.finished).toBe("focus");
    expect(store.getState().history[0].elapsedSeconds).toBe(preset.config.focusMinutes * 60);
  });

  it("starts a new cycle after a long gap, and keeps it over a short one", () => {
    const { store, clock } = setup();
    store.start();
    clock.now = store.getState().session.dueAt!;
    store.finish();
    store.skip(null);
    clock.now += 60 * MIN;
    store.start();
    expect(store.getState().session.cycleDone).toBe(1);
    store.reset(store.getState().session.sessionId);
    clock.now += 10 * 60 * MIN;
    store.start();
    expect(store.getState().session.cycleDone).toBe(0);
  });
});

describe("nothing ends a session by accident", () => {
  it("keeps a running session when a preset or a length changes", () => {
    const { store, clock } = setup();
    store.addTask("My own task");
    store.updateSettings({ targetSessions: 7 });
    store.start();
    const before = store.getState().session;
    clock.now += 5 * MIN;
    const deep = POMODORO_PRESETS.find(({ id }) => id === "deep-work")!;
    store.applyDurations(deep.config, deep.id);
    store.updateConfig({ focusMinutes: 40 });
    expect(store.getState().session).toEqual(before);
    expect(store.getState().settings.targetSessions).toBe(7);
    expect(store.getState().session.taskTitle).toBe("My own task");
    clock.now = before.dueAt!;
    store.finish();
    expect(store.getState().session.durationMs).toBe(deep.config.shortBreakMinutes * MIN);
  });

  it("ignores a confirmation given for a session that has since ended", () => {
    const { store, clock } = setup();
    store.start();
    const old = store.getState().session.sessionId;
    clock.now = store.getState().session.dueAt!;
    store.finish();
    store.start();
    const running = store.getState().session;
    store.reset(old);
    store.skip(old);
    store.selectPhase("focus", old);
    expect(store.getState().session).toEqual(running);
  });

  it("only changes the goal and task when asked for the whole template", () => {
    const { store } = setup();
    const deep = POMODORO_PRESETS.find(({ id }) => id === "deep-work")!;
    store.applyDurations(deep.config, deep.id);
    expect(store.getState().tasks).toHaveLength(0);
    expect(store.getState().settings.targetSessions).toBe(4);
    store.applyTemplateExtras(deep);
    expect(store.getState().settings.targetSessions).toBe(deep.targetSessions);
    expect(store.getState().tasks[0].title).toBe(deep.task);
  });
});

describe("coming back", () => {
  it("restores a running and a paused session after a reload", () => {
    const { store, clock, open } = setup();
    store.start();
    clock.now += 10 * MIN;
    expect(open().getState().session).toEqual(store.getState().session);
    store.pause();
    clock.now += 3 * 60 * MIN;
    expect(open().getState().session).toMatchObject({ status: "paused", remainingMs: 15 * MIN });
  });

  it.each([[30_000, false], [5 * MIN, true], [2 * 60 * MIN, true]])("records a session missed by %i ms at its real end, and only that one", (away, late) => {
    const { store, clock, open } = setup();
    store.updateConfig({ autoStartBreaks: true, autoStartFocus: true });
    store.start();
    const due = store.getState().session.dueAt!;
    clock.now = due + away;
    const reopened = open();
    expect(reopened.finish()).toMatchObject({ late, started: !late });
    expect(reopened.finish()).toBeNull();
    expect(reopened.getState().history.map((entry) => entry.endedAt)).toEqual([new Date(due).toISOString()]);
  });

  it("counts a session on the day it ended, even when noticed the next day", () => {
    const { store, clock } = setup(undefined, new Date(2026, 6, 13, 23, 30).getTime());
    store.start();
    clock.now += 9 * 60 * MIN;
    store.finish();
    expect(new Date(store.getState().history[0].endedAt).getDate()).toBe(13);
  });

  it("does not add time when the device clock moves backwards", () => {
    const { store, clock, open } = setup();
    store.start();
    clock.now += 10 * MIN;
    clock.now -= 60 * MIN;
    const id = store.getState().session.sessionId!;
    const expected = clock.now + 15 * MIN;
    store.correctClock(id, expected);
    store.correctClock(id, expected);
    expect(store.getState().session.dueAt).toBe(expected);
    clock.now -= 24 * 60 * MIN;
    const restored = open().getState().session;
    expect(restored.dueAt! - clock.now).toBe(25 * MIN);
  });
});

describe("several tabs", () => {
  it("shares one session, and records and announces it once", () => {
    const { store: a, clock, open } = setup();
    const b = open();
    a.start();
    b.onExternalChange(sliceKey("session"));
    expect(b.getState().session).toEqual(a.getState().session);
    b.start();
    expect(b.getState().session.sessionId).toBe(a.getState().session.sessionId);
    clock.now = a.getState().session.dueAt!;
    expect([a.finish(), b.finish()].filter(Boolean)).toHaveLength(1);
    expect(b.getState().history).toHaveLength(1);
  });

  it("does not lose a change made in another tab", () => {
    const { store: a, open } = setup();
    const b = open();
    a.addTask("From A");
    b.addTask("From B");
    b.updateSettings({ theme: "ocean" });
    a.updateConfig({ volume: 0.2 });
    expect(a.getState().tasks.map(({ title }) => title)).toEqual(["From A", "From B"]);
    expect(a.getState().settings).toMatchObject({ theme: "ocean", config: { volume: 0.2 } });
  });

  it("uses one id if two tabs finish at exactly the same moment", () => {
    const { store: a, storage, clock, open } = setup();
    a.start();
    const session = storage.map.get(sliceKey("session"))!;
    clock.now = a.getState().session.dueAt!;
    a.finish();
    storage.map.set(sliceKey("session"), session);
    open().finish();
    expect(open().getState().history).toHaveLength(1);
  });
});

describe("saved data", () => {
  const oldSettings = { config: { ...DEFAULT_CONFIG, focusMinutes: 50, shortBreakMinutes: 10, volume: 0.3 }, task: "Write chapter two", targetSessions: 6 };

  it("moves all 200 old records, settings and the task across, and leaves the originals", () => {
    const storage = new FakeStorage();
    const oldHistory = JSON.stringify(Array.from({ length: 200 }, (_, i) => oldEntry(i)));
    storage.map.set(LEGACY_HISTORY_KEY, oldHistory);
    storage.map.set(LEGACY_SETTINGS_KEY, JSON.stringify(oldSettings));
    const { store, open } = setup(storage);
    const state = store.getState();
    expect(state.history).toHaveLength(200);
    expect(state.settings).toMatchObject({ targetSessions: 6, sound: "classic", config: { focusMinutes: 50, volume: 0.3 } });
    expect(state.tasks[0].title).toBe("Write chapter two");
    expect(state.session.durationMs).toBe(50 * MIN);
    expect(state).toMatchObject({ saved: true, damaged: false });
    expect(storage.map.get(LEGACY_HISTORY_KEY)).toBe(oldHistory);
    expect(open().getState().history).toEqual(state.history);
    expect(open().getState().tasks).toHaveLength(1);
  });

  it("does not turn a preset's sample task into a real one", () => {
    const storage = new FakeStorage();
    storage.map.set(LEGACY_SETTINGS_KEY, JSON.stringify({ ...oldSettings, task: POMODORO_PRESETS[0].task }));
    expect(setup(storage).store.getState().tasks).toEqual([]);
  });

  it("keeps good records and a copy when some are damaged", () => {
    const storage = new FakeStorage();
    storage.map.set(LEGACY_HISTORY_KEY, JSON.stringify([null, 4, oldEntry(1), oldEntry(2, { endedAt: "nope" }), oldEntry(3, { elapsedSeconds: -5 }), { ...oldEntry(4), phase: "party" }, oldEntry(1)]));
    const state = setup(storage).store.getState();
    expect(state.history.map(({ id }) => id)).toEqual(["old-1"]);
    expect(state.damaged).toBe(true);
    expect(storage.map.get(RECOVERY_KEY)).toContain("party");
  });

  it.each(["{", "null", "[]", '"x"', '{"version":3}', '{"version":3,"data":{"phase":"focus","status":"running","durationMs":1500000,"remainingMs":1500000,"sessionId":"a","startedAt":1,"dueAt":"soon"}}', '{"version":3,"data":{"phase":"focus","status":"paused","durationMs":-1,"remainingMs":5}}'])("starts safely from a damaged timer: %s", (raw) => {
    const storage = new FakeStorage();
    for (const name of ["session", "settings", "history", "tasks", "presets"] as const) storage.map.set(sliceKey(name), raw);
    const { store } = setup(storage);
    expect(store.getState().session).toMatchObject({ status: "idle", phase: "focus" });
    store.start();
    expect(store.getState().session.status).toBe("running");
  });

  it("never overwrites data from a newer version", () => {
    const storage = new FakeStorage();
    const raw = JSON.stringify({ version: 9, data: [{ future: true }] });
    storage.map.set(sliceKey("history"), raw);
    const { store, clock } = setup(storage);
    store.start();
    clock.now = store.getState().session.dueAt!;
    store.finish();
    expect(store.getState().history).toHaveLength(1);
    expect(store.getState().saved).toBe(false);
    expect(storage.map.get(sliceKey("history"))).toBe(raw);
  });

  it("keeps working when storage is full or missing", () => {
    const { store, storage, clock } = setup();
    storage.full = true;
    store.start();
    expect(store.getState().saved).toBe(false);
    clock.now += 25 * MIN;
    expect(store.finish()?.finished).toBe("focus");
    expect(store.getState().history).toHaveLength(1);
    storage.full = false;
    const memory = setup(null).store;
    memory.start();
    expect(memory.getState()).toMatchObject({ saved: false, session: { status: "running" } });
  });

  it("deletes from the old copy as well", () => {
    const storage = new FakeStorage();
    storage.map.set(LEGACY_HISTORY_KEY, JSON.stringify([oldEntry(1), oldEntry(2)]));
    const { store, open } = setup(storage);
    store.deleteEntries(["old-1"]);
    expect(storage.map.get(LEGACY_HISTORY_KEY)).not.toContain("old-1");
    store.clearHistory();
    expect(storage.map.has(LEGACY_HISTORY_KEY)).toBe(false);
    expect(open().getState().history).toEqual([]);
    store.eraseAll();
    expect([...storage.map.keys()]).toEqual([]);
  });

  it("clamps zero, missing and invalid lengths", () => {
    const { store } = setup();
    store.updateConfig({ focusMinutes: 0, shortBreakMinutes: NaN, sessionsBeforeLongBreak: 99 } as Partial<PomodoroConfig>);
    expect(store.getState().settings.config).toMatchObject({ focusMinutes: 1, shortBreakMinutes: 5, sessionsBeforeLongBreak: 12 });
  });
});

describe("tasks", () => {
  it("keeps the name a session was recorded under when the task is renamed", () => {
    const { store, clock } = setup();
    store.addTask("Draft");
    const id = store.getState().tasks[0].id;
    store.start();
    clock.now = store.getState().session.dueAt!;
    store.finish();
    store.updateTask(id, { title: "Final" });
    expect(store.getState().history[0]).toMatchObject({ task: "Draft", taskId: id });
    expect(store.getState().tasks[0].title).toBe("Final");
  });

  it("moves a running session to another task without stopping it", () => {
    const { store } = setup();
    store.addTask("One");
    store.addTask("Two");
    store.start();
    const due = store.getState().session.dueAt;
    store.selectTask(store.getState().tasks[1].id);
    expect(store.getState().session).toMatchObject({ status: "running", dueAt: due, taskTitle: "Two" });
    store.updateTask(store.getState().tasks[1].id, { done: true });
    expect(store.getState().session).toMatchObject({ status: "running", taskTitle: "Two" });
    expect(store.getState().settings.activeTaskId).toBeNull();
  });
});
