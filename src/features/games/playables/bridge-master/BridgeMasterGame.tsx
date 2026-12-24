"use client";

/**
 * Bridge Master - hold to extend the bridge, release to cross.
 *
 * The simulation is pure (bridgeMasterEngine) and lives in a ref. One animation
 * loop advances and paints it; React state changes only on discrete events.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Settings, Volume2, VolumeX, X } from "lucide-react";
import { ownsGameKey } from "@/lib/keyboard-ownership";
import type { GameDefinition } from "../../domain/game";
import { useGameExperience, useGameExperienceControls } from "../../engine/GameExperienceProvider";
import { createBridgeAudio, HAS_AMBIENCE, HAS_EFFECTS, type BridgeAudio } from "./bridgeMasterAudio";
import { cancelBridge, createModel, releaseBridge, startBridge, update, WORLD } from "./bridgeMasterEngine";
import { createScenery, drawFrame, type Particle, type Scenery } from "./bridgeMasterScenery";
import { DEFAULT_SAVE, readSave, writeSave, type BridgeSave, type BridgeSettings } from "./bridgeMasterStorage";
import "./bridgeMaster.css";

type Screen = "start" | "playing" | "paused" | "over";

export function BridgeMasterGame({ game }: { game: GameDefinition }) {
  const {
    preferences,
    updatePreference,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    abandonSession,
    announce,
  } = useGameExperience();

  const [screen, setScreen] = useState<Screen>("start");
  const [score, setScore] = useState(0);
  const [save, setSave] = useState<BridgeSave>(DEFAULT_SAVE);
  const [isRecord, setIsRecord] = useState(false);
  const [perfectCount, setPerfectCount] = useState(0);
  const [showPerfect, setShowPerfect] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const modelRef = useRef(createModel());
  const screenRef = useRef<Screen>("start");
  const saveRef = useRef<BridgeSave>(DEFAULT_SAVE);
  const audioRef = useRef<BridgeAudio | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const keyHeldRef = useRef(false);

  const reducedMotion = preferences.reducedMotion || systemReducedMotion;
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);
  const muted = preferences.muted;
  const { control, effectsVolume, ambienceVolume } = save.settings;

  const show = useCallback((next: Screen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  useEffect(() => {
    const stored = readSave();
    saveRef.current = stored;
    setSave(stored);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setSystemReducedMotion(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const audio = createBridgeAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setLevels(effectsVolume, ambienceVolume, muted);
  }, [effectsVolume, ambienceVolume, muted]);

  useEffect(() => {
    audioRef.current?.setActive(screen !== "paused");
  }, [screen]);

  const persist = useCallback((next: BridgeSave) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next);
  }, []);

  const changeSettings = (patch: Partial<BridgeSettings>) =>
    persist({ ...saveRef.current, settings: { ...saveRef.current.settings, ...patch } });

  const begin = useCallback(() => {
    modelRef.current = createModel();
    particlesRef.current = [];
    setScore(0);
    setPerfectCount(0);
    setShowPerfect(false);
    setIsRecord(false);
    setSettingsOpen(false);
    abandonSession();
    startSession();
    audioRef.current?.unlock();
    audioRef.current?.setActive(true);
    audioRef.current?.play("click");
    show("playing");
  }, [abandonSession, show, startSession]);

  const goHome = useCallback(() => {
    modelRef.current = createModel();
    particlesRef.current = [];
    setScore(0);
    setSettingsOpen(false);
    abandonSession();
    show("start");
  }, [abandonSession, show]);

  const pause = useCallback(() => {
    if (screenRef.current !== "playing") return;
    cancelBridge(modelRef.current);
    keyHeldRef.current = false;
    pauseSession();
    show("paused");
  }, [pauseSession, show]);

  const resume = useCallback(() => {
    if (screenRef.current !== "paused") return;
    setSettingsOpen(false);
    resumeSession();
    audioRef.current?.unlock();
    show("playing");
  }, [resumeSession, show]);

  useGameExperienceControls({ pause, resume, restart: begin });

  const press = useCallback(() => {
    if (screenRef.current !== "playing") return;
    audioRef.current?.unlock();
    const model = modelRef.current;
    if (saveRef.current.settings.control === "tap" && model.phase === "growing") {
      if (releaseBridge(model)) audioRef.current?.play("release");
      return;
    }
    if (startBridge(model)) audioRef.current?.play("grow");
  }, []);

  const release = useCallback(() => {
    if (screenRef.current !== "playing" || saveRef.current.settings.control === "tap") return;
    if (releaseBridge(modelRef.current)) audioRef.current?.play("release");
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!ownsGameKey(event)) return;
      if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();
        if (screenRef.current === "start" || screenRef.current === "over") {
          if (!event.repeat) begin();
          return;
        }
        if (!event.repeat) {
          keyHeldRef.current = true;
          press();
        }
      } else if (event.code === "Enter") {
        event.preventDefault();
        if (screenRef.current === "start" || screenRef.current === "over") begin();
      } else if (event.code === "KeyP") {
        event.preventDefault();
        if (screenRef.current === "paused") resume();
        else pause();
      }
    };
    // Releasing is never filtered: a press must not get stuck if focus moves.
    const onKeyUp = (event: KeyboardEvent) => {
      if ((event.code !== "Space" && event.code !== "ArrowUp") || !keyHeldRef.current) return;
      keyHeldRef.current = false;
      release();
    };
    const onPointerUp = () => release();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", pause);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", pause);
    };
  }, [begin, pause, press, release, resume]);

  useEffect(() => {
    if (screen === "paused" || screen === "over") primaryRef.current?.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    if (!showPerfect) return;
    const timer = window.setTimeout(() => setShowPerfect(false), 1100);
    return () => window.clearTimeout(timer);
  }, [showPerfect, perfectCount]);

  const finish = useCallback(() => {
    const finalScore = modelRef.current.score;
    const record = finalScore > saveRef.current.best;
    if (record) persist({ ...saveRef.current, best: finalScore });
    setIsRecord(record);
    completeSession({ score: finalScore, scoreLabel: `Score ${finalScore}`, summary: `Game over. Score ${finalScore}.` });
    audioRef.current?.play("over");
    show("over");
  }, [completeSession, persist, show]);

  // One loop: advance the simulation, then paint it.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let scenery: Scenery | null = null;
    let viewWidth: number = WORLD.column;
    let scale = 1;
    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewWidth = Math.max(WORLD.column, (WORLD.height * width) / height);
      canvas.width = Math.round(width * dpr);
      scale = canvas.width / viewWidth;
      canvas.height = Math.round(height * dpr);
      scenery = createScenery(viewWidth, canvas.height / scale, scale);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let frame = 0;
    let last: number | null = null;
    let time = 0;
    const tick = (now: number) => {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
      last = now;
      const playing = screenRef.current === "playing";
      if (screenRef.current !== "paused") time += dt;

      if (playing) {
        const model = modelRef.current;
        for (const event of update(model, dt)) {
          if (event === "bridge-landed") audioRef.current?.play("land");
          if (event === "miss") audioRef.current?.play("fall");
          if (event === "perfect") {
            audioRef.current?.play("perfect");
            setPerfectCount((count) => count + 1);
            setShowPerfect(true);
            if (!reducedMotionRef.current) {
              const target = model.platforms[1];
              const x = target.x + target.width / 2 - model.camera + (viewWidth - WORLD.column) / 2;
              particlesRef.current = Array.from({ length: 14 }, (_, i) => ({
                x,
                y: WORLD.deck - 8,
                vx: Math.cos((i / 13) * Math.PI) * (40 + (i % 3) * 25),
                vy: -Math.sin((i / 13) * Math.PI) * (70 + (i % 4) * 25),
                life: 1,
              }));            }
          }
          if (event === "crossed") {
            setScore(model.score);
            announce(`Crossed. Score ${model.score}.`);
          }
          if (event === "over") finish();
        }
      }

      if (dt > 0 && screenRef.current !== "paused") {
        particlesRef.current = particlesRef.current
          .map((p) => ({ x: p.x + p.vx * dt, y: p.y + p.vy * dt, vx: p.vx, vy: p.vy + 160 * dt, life: p.life - dt }))
          .filter((p) => p.life > 0);
      }

      if (scenery) {
        drawFrame({
          ctx,
          scenery,
          model: modelRef.current,
          viewWidth,
          scale,
          time,
          particles: particlesRef.current,
          reducedMotion: reducedMotionRef.current,
        });
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [announce, finish]);

  const controlHint = control === "tap" ? "Tap to extend. Tap again to cross." : "Hold to extend. Release to cross.";
  const soundAvailable = HAS_EFFECTS || HAS_AMBIENCE;

  const soundButton = soundAvailable ? (
    <button
      type="button"
      className="dbm-round"
      aria-label="Mute sound"
      aria-pressed={muted}
      onClick={() => {
        audioRef.current?.unlock();
        updatePreference("muted", !muted);
      }}
    >
      {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
    </button>
  ) : null;

  const settingsPanel = (
    <div className="dbm-card" role="group" aria-labelledby="dbm-settings-title">
      <div className="dbm-card-head">
        <h3 id="dbm-settings-title">Settings</h3>
        <button type="button" className="dbm-round" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
          <X aria-hidden />
        </button>
      </div>
      <fieldset className="dbm-fieldset">
        <legend>Control</legend>
        <label>
          <input type="radio" name="dbm-control" checked={control === "hold"} onChange={() => changeSettings({ control: "hold" })} />
          Press and hold
        </label>
        <label>
          <input type="radio" name="dbm-control" checked={control === "tap"} onChange={() => changeSettings({ control: "tap" })} />
          Tap to start, tap to stop
        </label>
      </fieldset>
      {HAS_EFFECTS ? (
        <label className="dbm-slider">
          Sound effects
          <input type="range" min={0} max={100} value={Math.round(effectsVolume * 100)} onChange={(e) => changeSettings({ effectsVolume: Number(e.target.value) / 100 })} />
        </label>
      ) : null}
      {HAS_AMBIENCE ? (
        <label className="dbm-slider">
          Background sound
          <input type="range" min={0} max={100} value={Math.round(ambienceVolume * 100)} onChange={(e) => changeSettings({ ambienceVolume: Number(e.target.value) / 100 })} />
        </label>
      ) : null}
    </div>
  );

  return (
    <div className="dbm" data-screen={screen} data-reduced-motion={reducedMotion || undefined}>
      <div className="dbm-stage">
        <canvas
          ref={canvasRef}
          className="dbm-canvas"
          role="img"
          aria-label={`${game.title}: an explorer on a cliff, facing a gap with a gold landing mark on the far side. ${controlHint}`}
          onPointerDown={(event) => {
            if (event.button !== 0 || !event.isPrimary) return;
            press();
          }}
          onContextMenu={(event) => event.preventDefault()}
        />

        {screen === "playing" || screen === "paused" ? (
          <>
            <div className="dbm-hud">
              <p className="dbm-score">
                <span className="sr-only">Score </span>
                {score}
              </p>
              <p className="dbm-pill">
                Best <strong>{Math.max(save.best, score)}</strong>
              </p>
            </div>
            {screen === "playing" ? (
              <div className="dbm-corner">
                <button type="button" className="dbm-round" aria-label="Pause game" onClick={pause}>
                  <Pause aria-hidden />
                </button>
                {soundButton}
              </div>
            ) : null}
            {screen === "playing" && score === 0 ? <p className="dbm-hint">{controlHint}</p> : null}
            {showPerfect ? (
              <p key={perfectCount} className="dbm-perfect" role="status">
                Perfect +2
              </p>
            ) : null}
          </>
        ) : null}

        {screen === "start" ? (
          <div className="dbm-overlay dbm-overlay--start">
            <div className="dbm-corner dbm-corner--split">
              {soundButton ?? <span />}
              <button type="button" className="dbm-round" aria-label="Settings" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((open) => !open)}>
                <Settings aria-hidden />
              </button>
            </div>
            {settingsOpen ? (
              settingsPanel
            ) : (
              <>
                <div className="dbm-brand">
                  <h3 className="dbm-title">
                    Bridge <span>Master</span>
                  </h3>
                  <p className="dbm-pill">
                    Best <strong>{save.best}</strong>
                  </p>
                </div>
                <div className="dbm-start">
                  <button type="button" className="dbm-button dbm-button--big" onClick={begin}>
                    Play <Play aria-hidden fill="currentColor" />
                  </button>
                  <p className="dbm-caption">{controlHint}</p>
                </div>
              </>
            )}
          </div>
        ) : null}

        {screen === "paused" ? (
          <div className="dbm-overlay dbm-overlay--shade">
            {settingsOpen ? (
              settingsPanel
            ) : (
              <div className="dbm-card">
                <h3>Paused</h3>
                <button ref={primaryRef} type="button" className="dbm-button" onClick={resume}>
                  Resume
                </button>
                <button type="button" className="dbm-button dbm-button--quiet" onClick={() => setSettingsOpen(true)}>
                  Settings
                </button>
                <button type="button" className="dbm-button dbm-button--quiet" onClick={goHome}>
                  Home
                </button>
              </div>
            )}
          </div>
        ) : null}

        {screen === "over" ? (
          <div className="dbm-overlay dbm-overlay--shade">
            <div className="dbm-card">
              <h3>Game over</h3>
              {isRecord ? <p className="dbm-record">New best score</p> : null}
              <dl className="dbm-results">
                <div>
                  <dt>Score</dt>
                  <dd>{score}</dd>
                </div>
                <div>
                  <dt>Best</dt>
                  <dd>{save.best}</dd>
                </div>
              </dl>
              <button ref={primaryRef} type="button" className="dbm-button" onClick={begin}>
                Play again <Play aria-hidden fill="currentColor" />
              </button>
              <button type="button" className="dbm-button dbm-button--quiet" onClick={goHome}>
                Home
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
