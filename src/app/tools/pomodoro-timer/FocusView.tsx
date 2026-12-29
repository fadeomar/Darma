"use client";

import { useEffect, useRef, useState } from "react";
import { Expand, Shrink, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { PomodoroState } from "./store";
import { TimerCard, type TimerActions } from "./TimerCard";
import { useWakeLock } from "./usePomodoro";

/** Just the timer. It fills the page, and can also fill the screen where the browser allows it. */
export function FocusView({ state, announcement, actions, onClose }: { state: PomodoroState; announcement: string; actions: TimerActions; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [problem, setProblem] = useState("");
  const supported = typeof document.documentElement.requestFullscreen === "function" && document.fullscreenEnabled;
  useWakeLock(state.settings.keepAwake && state.session.status === "running");

  useEffect(() => {
    const element = panel.current;
    const update = () => setFull(document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      if (element && document.fullscreenElement === element) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  async function toggleFull() {
    setProblem("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await panel.current?.requestFullscreen();
    } catch {
      setProblem("Your browser did not allow full screen. The timer still fills this page.");
    }
  }

  return (
    <ModalDialog aria-label="Focus view" onDismiss={onClose} initialFocus="[data-pomo-start]" className="pomo pomo-focus-view" data-pomo-theme={state.settings.theme} data-pomo-phase={state.session.phase} data-pomo-focus-view>
      <div ref={panel} className="pomo pomo-focus-panel" data-pomo-theme={state.settings.theme} data-pomo-phase={state.session.phase}>
        <TimerCard state={state} actions={actions} large toolbar={(
          <>
            {supported ? <button type="button" className="pomo-button" onClick={toggleFull}>{full ? <Shrink className="h-4 w-4" aria-hidden /> : <Expand className="h-4 w-4" aria-hidden />}{full ? "Leave full screen" : "Full screen"}</button> : null}
            <button type="button" className="pomo-button" onClick={onClose}><X className="h-4 w-4" aria-hidden />Close</button>
          </>
        )} />
        <p role="status" className="sr-only">{announcement}</p>
        <p role="status" className="text-center text-sm">{problem}</p>
      </div>
    </ModalDialog>
  );
}
