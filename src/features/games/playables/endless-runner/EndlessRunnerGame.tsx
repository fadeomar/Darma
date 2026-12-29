"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from "react";
import { ArrowDown, ArrowUp, Coins, Heart, Pause, Play, RotateCcw, Settings2, Share2, Volume2, VolumeX } from "lucide-react";
import { ownsGameKey } from "@/lib/keyboard-ownership";
import type { GameDefinition } from "../../domain/game";
import { useGameExperience, useGameExperienceControls } from "../../engine/GameExperienceProvider";
import { createRunnerAudio, type Cue, type RunnerAudio } from "./runnerAudio";
import type { RunnerControls, RunnerPhase, RunnerStats } from "./runnerScene";
import { MAX_LIVES, type Action, type RunnerSimEvent } from "./runnerSim";
import { DEFAULT_SAVE, readSave, recordRun, resetRecords, writeSave, type RunnerSave } from "./runnerStorage";
import "./endlessRunner.css";

type Phase = "loading" | "failed" | RunnerPhase;
type Result = RunnerStats & { newBest: boolean; previousBest: number };

const NUMBER = new Intl.NumberFormat("en-GB");
const HINTS: Record<Action, string> = { jump: "Jump over it", slide: "Slide under it" };
const EVENT_CUES: Partial<Record<RunnerSimEvent["type"], Cue>> = {
  jump: "jump", slide: "slide", "fast-fall": "drop", land: "land", coin: "coin", hit: "hit", "shield-end": "shield", milestone: "milestone",
};

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function EndlessRunnerGame({ game }: { game: GameDefinition }) {
  const { hydrated, preferences, updatePreference, startSession, pauseSession, resumeSession, completeSession, abandonSession, announce, isFullscreen } =
    useGameExperience();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scoreRef = useRef<HTMLSpanElement | null>(null);
  const coinsRef = useRef<HTMLSpanElement | null>(null);
  const controlsRef = useRef<RunnerControls | null>(null);
  const audioRef = useRef<RunnerAudio | null>(null);
  const slidePointerRef = useRef<number | null>(null);
  const phaseRef = useRef<Phase>("loading");
  const saveRef = useRef<RunnerSave>(DEFAULT_SAVE);
  const recordShownRef = useRef(false);
  const learnedRef = useRef<Set<Action>>(new Set());

  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [simplified, setSimplified] = useState(false);
  const [save, setSave] = useState<RunnerSave>(DEFAULT_SAVE);
  const [saveFailed, setSaveFailed] = useState(false);
  const [lives, setLives] = useState(MAX_LIVES);
  const [result, setResult] = useState<Result | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hint, setHint] = useState<Action | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const muted = save.muted || preferences.muted;
  const options = useRef({ reducedMotion: false, highContrast: false });

  const persist = useCallback((next: RunnerSave) => {
    saveRef.current = next;
    setSave(next);
    setSaveFailed(!writeSave(next));
  }, []);

  const showStats = useCallback((stats: RunnerStats) => {
    // Written straight to the page: these change ten times a second.
    if (scoreRef.current) scoreRef.current.textContent = NUMBER.format(stats.score);
    if (coinsRef.current) coinsRef.current.textContent = String(stats.coins);
    setHint(saveRef.current.learned ? null : stats.next);
    if (!recordShownRef.current && saveRef.current.best > 0 && stats.score > saveRef.current.best) {
      recordShownRef.current = true;
      setToast("New personal best");
      audioRef.current?.play("milestone");
    }
  }, []);

  const onEvent = useCallback((event: RunnerSimEvent) => {
    const cue = EVENT_CUES[event.type];
    if (cue) audioRef.current?.play(cue);
    if (event.type === "hit") {
      setLives(event.lives);
      if (event.lives > 0) announce(event.lives === 1 ? "Hit. 1 life left." : `Hit. ${event.lives} lives left.`);
    } else if (event.type === "milestone") {
      setToast(`${NUMBER.format(event.metres)} m`);
    } else if (event.type === "over") {
      audioRef.current?.play("over");
    } else if (event.type === "cleared" && !saveRef.current.learned) {
      learnedRef.current.add(event.action);
      if (learnedRef.current.size === 2) persist({ ...saveRef.current, learned: true });
    }
  }, [announce, persist]);

  const onPhase = useCallback((next: RunnerPhase, stats: RunnerStats) => {
    phaseRef.current = next;
    setPhase(next);
    showStats(stats);
    if (next !== "over") return;
    slidePointerRef.current = null;
    const previousBest = saveRef.current.best;
    const recorded = recordRun(saveRef.current, {
      score: stats.score, distance: stats.metres, coins: stats.coins, milestonePoints: stats.milestonePoints, activeMs: Math.round(stats.activeMs),
    });
    persist(recorded.save);
    setResult({ ...stats, newBest: recorded.newBest, previousBest });
    setToast(null);
    setHint(null);
    completeSession({
      score: stats.score,
      scoreLabel: `Score ${stats.score}`,
      summary: `Run over. ${NUMBER.format(stats.score)} points${recorded.newBest ? ", a new personal best" : ""}.`,
    });
  }, [completeSession, persist, showStats]);

  // The scene outlives React renders, so it always calls the latest handlers.
  const handlersRef = useRef({ onEvent, onPhase, showStats });
  useEffect(() => {
    handlersRef.current = { onEvent, onPhase, showStats };
  }, [onEvent, onPhase, showStats]);

  useEffect(() => {
    const loaded = readSave();
    saveRef.current = loaded;
    setSave(loaded);
    const audio = createRunnerAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setLevels(save.effectsVolume, save.ambienceVolume, muted);
  }, [muted, save.ambienceVolume, save.effectsVolume]);

  // The system setting and Darma's own preference both reduce motion.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      options.current = { reducedMotion: query.matches || preferences.reducedMotion, highContrast: preferences.highContrast };
      controlsRef.current?.setOptions(options.current);
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [preferences.highContrast, preferences.reducedMotion]);

  // Load the engine. Play appears only when the scene reports that it is ready.
  useEffect(() => {
    let cancelled = false;
    let controls: RunnerControls | null = null;
    phaseRef.current = "loading";
    setPhase("loading");
    const fail = () => {
      if (cancelled || phaseRef.current !== "loading") return;
      phaseRef.current = "failed";
      setPhase("failed");
      controls?.destroy();
      controls = null;
      controlsRef.current = null;
    };
    const timer = window.setTimeout(fail, 90_000);
    import("./runnerScene")
      .then(({ launchRunner }) => {
        if (cancelled || !stageRef.current || phaseRef.current === "failed") return;
        controls = launchRunner(
          stageRef.current,
          {
            onReady: ({ simplified: plain }) => {
              window.clearTimeout(timer);
              setSimplified(plain);
              audioRef.current?.preload();
            },
            onPhase: (next, stats) => handlersRef.current.onPhase(next, stats),
            onStats: (stats) => handlersRef.current.showStats(stats),
            onEvent: (event) => handlersRef.current.onEvent(event),
          },
          options.current,
        );
        controlsRef.current = controls;
      })
      .catch(fail);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controls?.destroy();
      controlsRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // ---- Actions ------------------------------------------------------------------

  const begin = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls || !["ready", "paused", "over"].includes(phaseRef.current)) return;
    if (phaseRef.current === "paused") abandonSession();
    audioRef.current?.unlock();
    audioRef.current?.setActive(true);
    recordShownRef.current = false;
    learnedRef.current.clear();
    setLives(MAX_LIVES);
    setResult(null);
    setToast(null);
    setShareNote(null);
    setSettingsOpen(false);
    setHint(null);
    startSession();
    controls.start();
    audioRef.current?.play("start");
    // Hearts, stage and controls must all be on screen before the first obstacle.
    const shell = shellRef.current;
    if (!shell) return;
    const box = shell.getBoundingClientRect();
    const covered = Number.parseFloat(getComputedStyle(shell).scrollMarginTop) || 0; // the sticky site header
    if (box.top < covered || box.bottom > window.innerHeight) shell.scrollIntoView({ block: "start", behavior: "instant" });
  }, [abandonSession, startSession]);

  const pause = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    slidePointerRef.current = null;
    controlsRef.current?.pause();
    audioRef.current?.setActive(false);
    pauseSession();
  }, [pauseSession]);

  const resume = useCallback(() => {
    if (phaseRef.current !== "paused") return;
    setSettingsOpen(false);
    audioRef.current?.unlock();
    audioRef.current?.setActive(true);
    controlsRef.current?.resume();
    resumeSession();
  }, [resumeSession]);

  useGameExperienceControls({ pause, resume, restart: begin });

  const toggleMute = useCallback(() => {
    const next = !muted;
    persist({ ...saveRef.current, muted: next });
    if (!next && preferences.muted) updatePreference("muted", false);
  }, [muted, persist, preferences.muted, updatePreference]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!ownsGameKey(event)) return;
      const playing = phaseRef.current === "playing";
      if (["Space", "ArrowUp", "KeyW"].includes(event.code)) {
        event.preventDefault();
        if (event.repeat) return;
        if (playing) controlsRef.current?.jump();
        else if (event.code === "Space" && phaseRef.current === "ready") begin();
      } else if (["ArrowDown", "KeyS"].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) controlsRef.current?.downStart();
      } else if (["KeyP", "Escape"].includes(event.code)) {
        if (!playing && phaseRef.current !== "paused") return;
        event.preventDefault();
        if (event.repeat) return;
        if (playing) pause();
        else resume();
      } else if (event.code === "KeyR" && !event.repeat && !playing) {
        // Only from pause or results, so a stray key cannot throw away a run.
        begin();
      } else if (event.code === "Enter" && !event.repeat && !playing) {
        event.preventDefault();
        if (phaseRef.current === "paused") resume();
        else begin();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (["ArrowDown", "KeyS"].includes(event.code)) controlsRef.current?.downEnd();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        pause();
        audioRef.current?.setActive(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [begin, pause, resume]);

  // Leaving fullscreen (often with Esc) moves everything, so stop for it.
  const wasFullscreenRef = useRef(false);
  useEffect(() => {
    if (wasFullscreenRef.current && !isFullscreen) pause();
    wasFullscreenRef.current = isFullscreen;
  }, [isFullscreen, pause]);

  // ---- Touch and mouse -------------------------------------------------------------

  const jumpPointer = (event: ReactPointerEvent) => {
    if (event.button !== 0 || phaseRef.current !== "playing") return;
    controlsRef.current?.jump();
  };
  /** Keyboard and assistive technology send a click with no pointer. Real taps were handled on press. */
  const isVirtualClick = (event: ReactMouseEvent) => event.detail === 0;

  const slideDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || slidePointerRef.current !== null) return;
    slidePointerRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer had already gone. The end events below still release the slide.
    }
    controlsRef.current?.downStart();
  };
  const slideUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (slidePointerRef.current !== event.pointerId) return;
    slidePointerRef.current = null;
    controlsRef.current?.downEnd();
  };

  const share = async () => {
    if (!result) return;
    const url = `${window.location.origin}/games/endless-runner`;
    const text = `I scored ${NUMBER.format(result.score)} in Endless Runner on Darma.`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setShareNote("Copied to your clipboard.");
      }
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") setShareNote("Sharing is not available in this browser.");
    }
  };

  const playing = phase === "playing";
  const canPlay = hydrated && phase !== "loading" && phase !== "failed";

  return (
    <div ref={shellRef} className="er" data-phase={phase}>
      <div className="er-bar">
        <dl className="er-stats" aria-label="Run stats">
          <div>
            <dt>Score</dt>
            <dd><span ref={scoreRef}>0</span></dd>
          </div>
          <div className="er-best">
            <dt>Best</dt>
            <dd>{NUMBER.format(save.best)}</dd>
          </div>
          <div>
            <dt><Coins aria-hidden /><span className="sr-only">Coins</span></dt>
            <dd><span ref={coinsRef}>0</span></dd>
          </div>
          <div>
            <dt className="sr-only">Lives</dt>
            <dd className="er-lives">
              <span className="sr-only">{lives} of {MAX_LIVES}</span>
              {Array.from({ length: MAX_LIVES }, (_, index) => <Heart key={index} aria-hidden data-lost={index >= lives || undefined} />)}
            </dd>
          </div>
        </dl>
        <div className="er-tools">
          <button type="button" className="er-icon" onClick={toggleMute} aria-label="Sound" aria-pressed={!muted}>
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </button>
          <button
            type="button"
            className="er-icon"
            onClick={() => {
              pause();
              setConfirmReset(false);
              setSettingsOpen((open) => !open);
            }}
            aria-label="Sound levels and records"
            aria-expanded={settingsOpen}
            aria-controls="er-settings"
          >
            <Settings2 aria-hidden />
          </button>
          <button type="button" className="er-icon" onClick={pause} disabled={!playing} aria-label="Pause">
            <Pause aria-hidden />
          </button>
        </div>
      </div>

      <div className="er-stage">
        <div
          ref={stageRef}
          className="er-canvas"
          role="img"
          aria-label="A fox explorer running along a forest trail"
          onPointerDown={jumpPointer}
          onContextMenu={(event) => event.preventDefault()}
        />

        {playing && hint ? <p className="er-hint">{HINTS[hint]}</p> : null}
        {playing && toast ? <p className="er-toast" role="status">{toast}</p> : null}

        {!playing ? (
          <div className="er-overlay">
            <div className="er-card">
              {phase === "loading" ? <p className="er-title" role="status">Loading the trail…</p> : null}

              {phase === "failed" ? (
                <>
                  <p className="er-title" role="alert">The game could not load</p>
                  <p className="er-text">Check your connection, then try again.</p>
                  <button type="button" className="er-primary" onClick={() => setAttempt((count) => count + 1)}>
                    <RotateCcw aria-hidden /> Try again
                  </button>
                </>
              ) : null}

              {phase === "ready" ? (
                <>
                  <p className="er-title">Run the forest trail</p>
                  <p className="er-text er-intro">Jump what is on the ground. Slide under what hangs or flies. You have three lives.</p>
                  <button type="button" className="er-primary" onClick={begin} disabled={!canPlay}><Play aria-hidden /> Play</button>
                </>
              ) : null}

              {phase === "paused" ? (
                <>
                  <p className="er-title">Paused</p>
                  <div className="er-actions">
                    <button type="button" className="er-primary" onClick={resume}><Play aria-hidden /> Resume</button>
                    <button type="button" className="er-secondary" onClick={begin}><RotateCcw aria-hidden /> Restart</button>
                  </div>
                </>
              ) : null}

              {phase === "over" && result ? (
                <>
                  <p className="er-title">{NUMBER.format(result.score)} points</p>
                  <p className="er-text">
                    {result.newBest
                      ? result.previousBest > 0
                        ? `New personal best. ${NUMBER.format(result.score - result.previousBest)} more than before.`
                        : "Your first score on this device."
                      : `Your best is ${NUMBER.format(save.best)}.`}
                  </p>
                  <div className="er-actions">
                    <button type="button" className="er-primary" onClick={begin}><RotateCcw aria-hidden /> Run again</button>
                    <button type="button" className="er-secondary" onClick={() => void share()}><Share2 aria-hidden /> Share</button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {phase === "over" && result ? (
        <dl className="er-result" aria-label="How your score adds up">
          <div><dt>Distance</dt><dd>{NUMBER.format(result.metres)} m</dd><dd className="er-points">+{NUMBER.format(result.metres)}</dd></div>
          <div><dt>Coins</dt><dd>{result.coins}</dd><dd className="er-points">+{NUMBER.format(result.score - result.metres - result.milestonePoints)}</dd></div>
          <div><dt>Milestones</dt><dd>{result.milestonePoints / 50}</dd><dd className="er-points">+{result.milestonePoints}</dd></div>
          <div><dt>Time</dt><dd>{formatTime(result.activeMs)}</dd></div>
        </dl>
      ) : (
        <div className="er-pads">
          <button
            type="button"
            className="er-pad er-pad--jump"
            aria-keyshortcuts="Space"
            onPointerDown={jumpPointer}
            onClick={(event) => isVirtualClick(event) && controlsRef.current?.jump()}
            onContextMenu={(event) => event.preventDefault()}
            disabled={!playing}
          >
            <ArrowUp aria-hidden /> Jump <kbd aria-hidden>Space</kbd>
          </button>
          <button
            type="button"
            className="er-pad er-pad--slide"
            aria-keyshortcuts="ArrowDown"
            onPointerDown={slideDown}
            onPointerUp={slideUp}
            onPointerCancel={slideUp}
            onLostPointerCapture={slideUp}
            onClick={(event) => {
              if (!isVirtualClick(event)) return;
              controlsRef.current?.downStart();
              controlsRef.current?.downEnd();
            }}
            onContextMenu={(event) => event.preventDefault()}
            disabled={!playing}
          >
            <ArrowDown aria-hidden /> Slide <kbd aria-hidden>↓</kbd>
          </button>
        </div>
      )}

      {shareNote ? <p className="er-note" role="status">{shareNote}</p> : null}
      {simplified ? (
        <p className="er-note" role="status">
          Some artwork did not load, so the game is using plain shapes.{" "}
          {!playing && phase !== "paused" ? <button type="button" className="er-link" onClick={() => setAttempt((count) => count + 1)}>Load it again</button> : null}
        </p>
      ) : null}
      {saveFailed ? <p className="er-note" role="status">This browser is not saving scores, so they will be lost when you leave.</p> : null}

      <section id="er-settings" className="er-settings" hidden={!settingsOpen} aria-label="Sound levels and records">
        <label>
          <span>Effects volume</span>
          <input
            type="range" min={0} max={100} step={5} value={Math.round(save.effectsVolume * 100)}
            aria-valuetext={`${Math.round(save.effectsVolume * 100)}%`}
            onChange={(event) => persist({ ...saveRef.current, effectsVolume: Number(event.target.value) / 100 })}
          />
        </label>
        <label>
          <span>Forest wind (off by default)</span>
          <input
            type="range" min={0} max={100} step={5} value={Math.round(save.ambienceVolume * 100)}
            aria-valuetext={save.ambienceVolume > 0 ? `${Math.round(save.ambienceVolume * 100)}%` : "Off"}
            onChange={(event) => persist({ ...saveRef.current, ambienceVolume: Number(event.target.value) / 100 })}
          />
        </label>
        <div className="er-records">
          <p>
            Best: <strong>{NUMBER.format(save.best)}</strong>
            {save.legacyBest ? <> · Old scoring: <strong>{NUMBER.format(save.legacyBest)}</strong> (scored differently, so not compared)</> : null}
          </p>
          {save.recent.length > 0 ? <p>Last runs: {save.recent.map((run) => NUMBER.format(run.score)).join(", ")}</p> : null}
          {save.best > 0 || save.recent.length > 0 ? (
            confirmReset ? (
              <p className="er-actions">
                <button type="button" className="er-secondary" onClick={() => { persist(resetRecords(saveRef.current)); setConfirmReset(false); }}>Yes, clear them</button>
                <button type="button" className="er-secondary" onClick={() => setConfirmReset(false)}>Keep them</button>
              </p>
            ) : (
              <button type="button" className="er-secondary" onClick={() => setConfirmReset(true)}>Clear best and last runs</button>
            )
          ) : null}
        </div>
      </section>
      <span className="sr-only">{game.title} is a visual reaction game. The menus work with a keyboard and screen reader, but playing relies on seeing the obstacles.</span>
    </div>
  );
}
