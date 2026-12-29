"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canPlaySound, notify, playSound } from "./alerts";
import { formatMinutes } from "./reports";
import { remainingMsAt } from "./session";
import { createPomodoroStore, SERVER_STATE, sliceKey, type PomodoroState, type PomodoroStore } from "./store";
import { formatTime, PHASE_LABEL } from "./timer";
import type { TimerSession } from "./types";

let shared: PomodoroStore | null = null;

export function getPomodoroStore(): PomodoroStore {
  if (shared) return shared;
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // Blocked by the browser's privacy settings. The timer runs from memory.
  }
  const newId = () => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  shared = createPomodoroStore({ storage, newId });
  return shared;
}

export function usePomodoroState(): PomodoroState {
  return useSyncExternalStore((listener) => getPomodoroStore().subscribe(listener), () => getPomodoroStore().getState(), () => SERVER_STATE);
}

/** Whole seconds left. Only the component that shows the time re-renders each second. */
export function useSecondsLeft(session: TimerSession): number {
  const [now, setNow] = useState(0);
  const running = session.status === "running";
  useEffect(() => {
    if (!running) return;
    const update = () => setNow(Math.floor(Date.now() / 250) * 250);
    update();
    const timer = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [running, session.dueAt]);
  return Math.ceil(remainingMsAt(session, running ? now || Date.now() : 0) / 1000);
}

export function displayTime(seconds: number, showSeconds: boolean): string {
  return showSeconds ? formatTime(seconds) : formatMinutes(Math.ceil(seconds / 60));
}

/**
 * A timer inside a worker keeps its time in a background tab, where browsers
 * slow page timers to as little as once a minute.
 */
function createAlarm(onDue: () => void) {
  let worker: Worker | null = null;
  try {
    const url = URL.createObjectURL(new Blob(["let t;onmessage=e=>{clearTimeout(t);if(e.data!==null)t=setTimeout(()=>postMessage(0),e.data)}"], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = onDue;
    worker.onerror = () => { worker = null; };
    URL.revokeObjectURL(url);
  } catch {
    // The page timer below still finishes the session.
  }
  return { set: (ms: number | null) => worker?.postMessage(ms), stop: () => worker?.terminate() };
}

/** Finishes sessions, sounds alerts, follows other tabs and guards against clock changes. */
export function usePomodoroEngine(announce: (message: string) => void) {
  const announceRef = useRef(announce);
  useEffect(() => { announceRef.current = announce; }, [announce]);

  useEffect(() => {
    const store = getPomodoroStore();
    let busy = false;
    let steady = { key: "", dueAt: 0 };

    const finish = () => {
      const { settings, session } = store.getState();
      const task = session.taskTitle;
      const result = store.finish();
      if (!result) return;
      const next = `${PHASE_LABEL[result.next]} ${result.started ? "has started" : "is ready"}.`;
      announceRef.current(`${PHASE_LABEL[result.finished]} finished. ${result.goalReached ? "You reached today's goal. " : ""}${next}`);
      if (result.late) return;
      if (settings.config.soundEnabled) playSound(settings.sound, settings.config.volume);
      if (settings.config.notificationsEnabled) notify(`${PHASE_LABEL[result.finished]} finished`, `${next}${result.finished === "focus" && task ? ` You worked on: ${task}` : ""}`);
    };

    const settle = async () => {
      if (busy) return;
      busy = true;
      try {
        // Let the tab that is allowed to play sound go first.
        if (!canPlaySound()) await new Promise((done) => setTimeout(done, 700));
        if (!navigator.locks) finish();
        else await navigator.locks.request("darma-pomodoro-finish", async () => {
          finish();
          // Hold on briefly so other tabs see the saved result before they check.
          await new Promise((done) => setTimeout(done, 150));
        });
      } catch {
        finish();
      } finally {
        busy = false;
      }
    };

    const tick = () => {
      const { session } = store.getState();
      if (session.status !== "running" || session.dueAt === null) return;
      const now = Date.now();
      const key = `${session.sessionId}:${session.dueAt}`;
      const steadyNow = performance.now();
      if (steady.key !== key) steady = { key, dueAt: steadyNow + session.dueAt - now };
      const drift = session.dueAt - (now + steady.dueAt - steadyNow);
      if (drift > 5_000) {
        store.correctClock(session.sessionId!, now + steady.dueAt - steadyNow);
        return;
      }
      if (drift < -5_000) steady = { key, dueAt: steadyNow + session.dueAt - now };
      if (now >= session.dueAt) void settle();
    };

    const alarm = createAlarm(tick);
    const schedule = () => {
      const { session } = store.getState();
      alarm.set(session.status === "running" && session.dueAt !== null ? Math.max(0, session.dueAt - Date.now()) + 5 : null);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage) store.onExternalChange(event.key);
    };
    const onReturn = () => {
      store.onExternalChange(sliceKey("session"));
      tick();
    };

    onReturn();
    schedule();
    const unsubscribe = store.subscribe(schedule);
    const interval = window.setInterval(tick, 500);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      unsubscribe();
      alarm.stop();
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);
}

/** The countdown in the browser tab. The page's own title comes back when the timer is not running. */
export function useTimerTitle(session: TimerSession, showSeconds: boolean) {
  const seconds = useSecondsLeft(session);
  const original = useRef("");
  useEffect(() => {
    original.current = document.title;
    return () => { document.title = original.current; };
  }, []);
  const text = session.status === "running"
    ? `${displayTime(seconds, showSeconds)} · ${PHASE_LABEL[session.phase]} | Darma`
    : session.last ? `${PHASE_LABEL[session.last.phase]} finished | Darma` : "";
  useEffect(() => {
    if (original.current) document.title = text || original.current;
  }, [text]);
}

/** Keeps the screen on while `active`. Browsers drop the lock when the page is hidden, so it is asked for again. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const request = async () => {
      if (stopped || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Refused, for example on low battery. The timer does not depend on it.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}
