// Draws Endless Runner with Phaser. All rules live in runnerSim.ts: this file
// steps that simulation and shows it. It imports Phaser, so load it only in the
// browser through a dynamic import (see EndlessRunnerGame.tsx).
import Phaser from "phaser";
import {
  createRunnerSim,
  createStepClock,
  GROUND_TOP,
  HAZARDS,
  isShielded,
  JUMP_CURVE,
  nextAction,
  MAX_COINS,
  MAX_HAZARDS,
  PLAYER_SLIDE,
  PLAYER_STAND,
  PLAYER_X,
  pressDown,
  pressJump,
  releaseDown,
  runnerScore,
  STEP_MS,
  stepRunner,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type Action,
  type HazardKind,
  type RunnerSim,
  type RunnerSimEvent,
} from "./runnerSim";
import { COIN_POINTS } from "./runnerScoring";

export type RunnerPhase = "ready" | "playing" | "paused" | "over";

export type RunnerStats = {
  score: number;
  metres: number;
  coins: number;
  milestonePoints: number;
  activeMs: number;
  /** Move needed for the nearest obstacle on screen. */
  next: Action | null;
};

export type RunnerCallbacks = {
  /** The scene is built and can be started. `simplified` means artwork failed to load. */
  onReady: (details: { simplified: boolean }) => void;
  onPhase: (phase: RunnerPhase, stats: RunnerStats) => void;
  onStats: (stats: RunnerStats) => void;
  onEvent: (event: RunnerSimEvent) => void;
};

export type RunnerOptions = { reducedMotion: boolean; highContrast: boolean };

export type RunnerControls = {
  start: () => void;
  pause: () => void;
  resume: () => void;
  jump: () => void;
  downStart: () => void;
  downEnd: () => void;
  setOptions: (options: RunnerOptions) => void;
  destroy: () => void;
};

const ART = "/games/endless-runner/v2/";
const ATLAS = "er-sprites";
const ART_SCALE = 0.5; // artwork is exported at twice world size
const STATS_MS = 100;
const EFFECTS = 40;
const BIRD_HEIGHT = HAZARDS.bird.bottom + HAZARDS.bird.height / 2;

/** Scroll speed against the ground, top edge in the world, and height. */
const LAYERS = [
  { key: "sky", speed: 0.02, top: 0, height: 450 },
  { key: "far", speed: 0.1, top: GROUND_TOP - 215, height: 230 },
  { key: "mid", speed: 0.24, top: GROUND_TOP - 195, height: 210 },
  { key: "near", speed: 0.5, top: GROUND_TOP - 274, height: 290 },
  { key: "ground", speed: 1, top: GROUND_TOP - 34, height: 112 },
] as const;
const TILE_WIDTH = 1024;

const HERO_FRAMES = { idle: 6, run: 12, jump: 4, fall: 3, land: 3, drop: 2, slide: 4, hurt: 3, over: 5 } as const;
type HeroPose = keyof typeof HERO_FRAMES;

type Effect = {
  image: Phaser.GameObjects.Image;
  life: number;
  total: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
};

/** Plain shapes in the same positions and sizes, used only if the artwork cannot load. */
function drawSimpleArtwork(scene: Phaser.Scene) {
  if (scene.textures.exists(ATLAS)) return;
  const boxes: Array<[string, number, number, string, number, number]> = [];
  for (const [pose, count] of Object.entries(HERO_FRAMES)) {
    const box = pose === "slide" || pose === "over" ? PLAYER_SLIDE : PLAYER_STAND;
    for (let i = 0; i < count; i += 1) boxes.push([`hero-${pose}-${i}`, box.width, box.height, "#e8590c", 0.5, 1]);
  }
  const colours: Record<HazardKind, string> = { rock: "#495057", crate: "#7f4f24", spikes: "#862e2e", log: "#5c3d2e", bird: "#a61e4d", branch: "#9c3d10" };
  for (const kind of Object.keys(HAZARDS) as HazardKind[]) {
    const { width, height } = HAZARDS[kind];
    if (kind === "bird") for (let i = 0; i < 6; i += 1) boxes.push([`bird-${i}`, width, height, colours.bird, 0.5, 0.5]);
    else for (const i of [0, 1]) boxes.push([`${kind}-${i}`, width, height, colours[kind], 0.5, 1]);
  }
  for (let i = 0; i < 8; i += 1) boxes.push([`token-${i}`, 22, 22, "#f59f00", 0.5, 0.5]);
  boxes.push(["shadow", 60, 8, "#00000055", 0.5, 0.5], ["dust", 8, 8, "#ffe8cc", 0.5, 0.5], ["spark", 8, 8, "#fff3bf", 0.5, 0.5], ["shield", 100, 4, "#a5d8ff", 0.5, 0.5]);

  const canvas = scene.textures.createCanvas(ATLAS, 1024, 1024);
  if (!canvas) return;
  const context = canvas.getContext();
  let x = 0;
  let y = 0;
  let row = 0;
  for (const [name, width, height, colour, ax, ay] of boxes) {
    const w = width * 2;
    const h = height * 2;
    if (x + w > 1024) {
      x = 0;
      y += row + 2;
      row = 0;
    }
    context.fillStyle = "#1b1b1b";
    context.fillRect(x, y, w, h);
    context.fillStyle = colour;
    context.fillRect(x + 4, y + 4, Math.max(1, w - 8), Math.max(1, h - 8));
    const frame = canvas.add(name, 0, x, y, w, h);
    if (frame) {
      frame.customPivot = true;
      frame.pivotX = ax;
      frame.pivotY = ay;
    }
    x += w + 2;
    row = Math.max(row, h);
  }
  canvas.refresh();
}

class RunnerScene extends Phaser.Scene {
  private readonly callbacks: RunnerCallbacks;
  private options: RunnerOptions;
  private phase: RunnerPhase = "ready";
  private built = false;
  private failed = new Set<string>();

  private sim: RunnerSim = createRunnerSim(1);
  private readonly clock = createStepClock();
  private travelled = 0;
  private previousTravelled = 0;
  private runCycle = 0;
  private poseMs = 0;
  private landedMs = Number.POSITIVE_INFINITY;
  private ambientMs = 0;
  private statsMs = 0;
  private shakeMs = 0;
  private maxResolution = 2;
  private slowFrames = 0;
  private watchedFrames = 0;
  private watchedMs = 0;

  private layers: Array<{ sprite: Phaser.GameObjects.TileSprite; speed: number }> = [];
  private veil!: Phaser.GameObjects.Rectangle;
  private hero!: Phaser.GameObjects.Image;
  private heroShadow!: Phaser.GameObjects.Image;
  private shield!: Phaser.GameObjects.Image;
  private hazardImages: Phaser.GameObjects.Image[] = [];
  private hazardShadows: Phaser.GameObjects.Image[] = [];
  private coinImages: Phaser.GameObjects.Image[] = [];
  private effects: Effect[] = [];
  private nextEffect = 0;
  private popup!: Phaser.GameObjects.Text;
  private popupMs = 0;

  /** Development and QA builds only: plays the game for long performance runs. */
  autopilot: ((sim: RunnerSim, emit: (event: RunnerSimEvent) => void) => void) | null = null;
  qaStepsPerFrame = 1;
  qaSeed: number | null = null;
  readonly frameTimes: number[] = [];

  constructor(callbacks: RunnerCallbacks, options: RunnerOptions) {
    super("runner");
    this.callbacks = callbacks;
    this.options = options;
  }

  preload() {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => this.failed.add(file.key));
    this.load.atlas(ATLAS, `${ART}sprites.webp`, `${ART}sprites.json`);
    for (const { key } of LAYERS) this.load.image(`er-${key}`, `${ART}${key}.webp`);
  }

  create() {
    drawSimpleArtwork(this);

    this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0xa9dbe6).setOrigin(0, 0).setDepth(0);
    LAYERS.forEach(({ key, speed, top, height }, index) => {
      const texture = `er-${key}`;
      if (!this.textures.exists(texture)) {
        if (key === "ground") this.add.rectangle(0, GROUND_TOP - 10, WORLD_WIDTH, 100, 0xd9b77c).setOrigin(0, 0).setDepth(6);
        return;
      }
      const sprite = this.add
        // Half a pixel inside the texture, so its bottom edge cannot bleed into its top.
        .tileSprite(0, top + 0.5, WORLD_WIDTH, height - 1, texture)
        .setOrigin(0, 0)
        .setTilePosition(0, 1)
        .setTileScale(ART_SCALE)
        .setDepth(key === "ground" ? 6 : index + 1);
      this.layers.push({ sprite, speed });
    });
    // High contrast fades the scenery behind the path, never the obstacles.
    this.veil = this.add.rectangle(0, 0, WORLD_WIDTH, GROUND_TOP - 12, 0xf4fbff, 0.68).setOrigin(0, 0).setDepth(5);

    const image = (frame: string, depth: number) => this.add.image(0, 0, ATLAS, frame).setScale(ART_SCALE).setDepth(depth).setVisible(false);
    this.hazardShadows = Array.from({ length: MAX_HAZARDS }, () => image("shadow", 7));
    this.coinImages = Array.from({ length: MAX_COINS }, () => image("token-0", 8));
    this.hazardImages = Array.from({ length: MAX_HAZARDS }, () => image("rock-0", 9));
    this.heroShadow = image("shadow", 7).setVisible(true);
    this.shield = image("shield", 11);
    this.hero = image("hero-idle-0", 10).setVisible(true);
    this.effects = Array.from({ length: EFFECTS }, () => ({ image: image("dust", 12), life: 0, total: 1, vx: 0, vy: 0, gravity: 0, size: 1 }));
    this.popup = this.add
      .text(0, 0, `+${COIN_POINTS}`, { fontFamily: "system-ui, sans-serif", fontSize: "20px", fontStyle: "bold", color: "#fff8db", stroke: "#4a2418", strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(13)
      .setVisible(false);

    this.applyOptions();
    this.fitResolution();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.centreCamera, this);
    this.built = true;
    this.draw(1);
    this.callbacks.onReady({ simplified: this.failed.size > 0 });
    this.callbacks.onPhase(this.phase, this.stats());
  }

  // ---- Controls ---------------------------------------------------------------

  start() {
    if (!this.built || this.phase === "playing") return;
    this.sim = createRunnerSim(this.qaSeed ?? Math.floor(Math.random() * 2 ** 31));
    this.clock.reset();
    this.travelled = 0;
    this.previousTravelled = 0;
    this.runCycle = 0;
    this.poseMs = 0;
    this.landedMs = Number.POSITIVE_INFINITY;
    this.statsMs = 0;
    this.shakeMs = 0;
    this.popupMs = 0;
    this.popup.setVisible(false);
    for (const effect of this.effects) {
      effect.life = 0;
      effect.image.setVisible(false);
    }
    this.setPhase("playing");
  }

  pause() {
    if (this.phase !== "playing") return;
    releaseDown(this.sim);
    this.setPhase("paused");
  }

  resume() {
    if (this.phase !== "paused") return;
    this.clock.reset();
    this.setPhase("playing");
  }

  jump() {
    if (this.phase === "playing") pressJump(this.sim);
  }

  downStart() {
    if (this.phase === "playing") pressDown(this.sim, this.handle);
  }

  downEnd() {
    if (this.phase === "playing") releaseDown(this.sim);
  }

  setOptions(options: RunnerOptions) {
    this.options = options;
    if (this.built) this.applyOptions();
  }

  /** Draws at the size actually shown, up to twice world size, so it stays sharp without wasted work. */
  fitResolution() {
    const shown = (this.scale.parentSize.width / WORLD_WIDTH) * Math.min(window.devicePixelRatio || 1, 2);
    const resolution = Math.min(this.maxResolution, shown <= 1 ? 1 : shown <= 1.5 ? 1.5 : 2);
    if (this.scale.gameSize.width !== WORLD_WIDTH * resolution) this.scale.setGameSize(WORLD_WIDTH * resolution, WORLD_HEIGHT * resolution);
    this.centreCamera();
  }

  /** On a device that cannot keep up, draw fewer pixels. The rules and speed do not change. */
  private watchFrameRate(delta: number) {
    if (this.scale.gameSize.width <= WORLD_WIDTH) return;
    this.watchedFrames += 1;
    this.watchedMs += delta;
    if (delta > 24) this.slowFrames += 1;
    if (this.watchedMs < 1500 || this.watchedFrames < 5) return;
    if (this.slowFrames > this.watchedFrames / 2) {
      this.maxResolution = this.scale.gameSize.width / WORLD_WIDTH > 1.5 ? 1.5 : 1;
      this.fitResolution();
    }
    this.watchedFrames = 0;
    this.watchedMs = 0;
    this.slowFrames = 0;
  }

  private centreCamera() {
    this.cameras.main.setZoom(this.scale.gameSize.width / WORLD_WIDTH);
    this.cameras.main.centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
  }

  private applyOptions() {
    this.veil.setVisible(this.options.highContrast);
    if (this.options.reducedMotion) this.shakeMs = 0;
  }

  private setPhase(phase: RunnerPhase) {
    this.phase = phase;
    this.callbacks.onPhase(phase, this.stats());
  }

  stats(): RunnerStats {
    const score = runnerScore(this.sim);
    return { score: score.total, metres: score.distancePoints, coins: this.sim.coins, milestonePoints: score.milestonePoints, activeMs: this.sim.timeMs, next: nextAction(this.sim) };
  }

  inspect() {
    return {
      phase: this.phase,
      stats: this.stats(),
      lives: this.sim.lives,
      speed: this.sim.speed,
      height: this.sim.height,
      velocity: this.sim.velocity,
      sliding: this.sim.sliding,
      shieldLeftMs: Math.max(0, this.sim.shieldUntil - this.sim.timeMs),
      hazards: this.sim.hazards.filter((hazard) => hazard.active).length,
      effects: this.effects.filter((effect) => effect.life > 0).length,
      objects: this.children.length,
      tweens: this.tweens.getTweens().length,
      droppedSteps: this.clock.dropped(),
    };
  }

  // ---- Feedback -----------------------------------------------------------------

  private readonly handle = (event: RunnerSimEvent) => {
    const reduced = this.options.reducedMotion;
    if (event.type === "jump") this.burst("dust", PLAYER_X - 8, GROUND_TOP, reduced ? 2 : 5);
    else if (event.type === "land") {
      this.landedMs = 0;
      this.burst("dust", PLAYER_X, GROUND_TOP, reduced ? 2 : event.hard ? 9 : 5);
    } else if (event.type === "slide") this.burst("dust", PLAYER_X + 14, GROUND_TOP, reduced ? 1 : 4);
    else if (event.type === "coin") {
      const y = GROUND_TOP - event.height;
      this.burst("spark", event.x, y, reduced ? 1 : 4);
      this.popup.setPosition(event.x + 8, y - 20).setVisible(true).setAlpha(1);
      this.popupMs = 420;
    } else if (event.type === "hit") {
      this.burst("spark", PLAYER_X + 14, GROUND_TOP - this.sim.height - 36, reduced ? 3 : 8);
      if (!reduced) this.shakeMs = 170;
    } else if (event.type === "over") this.poseMs = 0;
    this.callbacks.onEvent(event);
  };

  private burst(frame: "dust" | "spark", x: number, y: number, count: number) {
    const dust = frame === "dust";
    for (let i = 0; i < count; i += 1) {
      const effect = this.effects[this.nextEffect];
      this.nextEffect = (this.nextEffect + 1) % EFFECTS;
      const angle = dust ? Math.PI * (1.05 + Math.random() * 0.5) : Math.random() * Math.PI * 2;
      const force = dust ? 30 + Math.random() * 70 : 60 + Math.random() * 90;
      effect.total = effect.life = dust ? 260 + Math.random() * 160 : 240 + Math.random() * 140;
      effect.vx = Math.cos(angle) * force - (dust ? 60 : 0);
      effect.vy = Math.sin(angle) * force * (dust ? 0.6 : 1);
      effect.gravity = dust ? 60 : 240;
      effect.size = dust ? 0.5 + Math.random() * 0.5 : 0.4 + Math.random() * 0.4;
      effect.image.setFrame(frame).setPosition(x + (Math.random() - 0.5) * 18, y).setVisible(true);
    }
  }

  private updateFeedback(ms: number) {
    const seconds = ms / 1000;
    for (const effect of this.effects) {
      if (effect.life <= 0) continue;
      effect.life -= ms;
      if (effect.life <= 0) {
        effect.image.setVisible(false);
        continue;
      }
      const left = effect.life / effect.total;
      effect.vy += effect.gravity * seconds;
      effect.image.x += effect.vx * seconds;
      effect.image.y += effect.vy * seconds;
      effect.image.setAlpha(left).setScale(effect.size * (0.6 + 0.4 * left));
    }
    if (this.popupMs > 0) {
      this.popupMs -= ms;
      if (!this.options.reducedMotion) this.popup.y -= 40 * seconds;
      this.popup.setAlpha(Math.max(0, Math.min(1, this.popupMs / 200))).setVisible(this.popupMs > 0);
    }
    this.shakeMs = Math.max(0, this.shakeMs - ms);
    const shake = this.shakeMs > 0 ? Math.sin(this.shakeMs * 0.09) * 3.5 * (this.shakeMs / 170) : 0;
    this.cameras.main.setScroll(this.cameras.main.scrollX, WORLD_HEIGHT / 2 - this.scale.gameSize.height / 2 + shake);
  }

  // ---- Frame --------------------------------------------------------------------

  update() {
    // Phaser's own delta is smoothed. Use the real one, so time is never invented.
    const delta = this.game.loop.rawDelta;
    if (process.env.NEXT_PUBLIC_RUNNER_QA === "1") {
      this.frameTimes.push(delta);
      if (this.frameTimes.length > 20_000) this.frameTimes.shift();
    }
    const visualMs = Math.min(delta, 50);

    if (this.phase === "playing") {
      this.watchFrameRate(delta);
      for (let steps = this.clock.advance(delta) * this.qaStepsPerFrame; steps > 0 && this.phase === "playing"; steps -= 1) this.step();
      this.updateFeedback(visualMs);
    } else if (this.phase === "over") {
      this.poseMs += visualMs;
      this.updateFeedback(visualMs);
    } else if (this.phase === "ready" && !this.options.reducedMotion) {
      this.ambientMs += visualMs;
    }
    // While paused nothing above runs, so every position, timer and effect holds still.
    this.draw(this.phase === "playing" ? this.clock.alpha() : 1);
  }

  private step() {
    this.autopilot?.(this.sim, this.handle);
    this.previousTravelled = this.travelled;
    stepRunner(this.sim, this.handle);
    if (this.sim.over) {
      this.setPhase("over");
      return;
    }
    this.travelled += (this.sim.speed * STEP_MS) / 1000;
    this.landedMs += STEP_MS;
    this.ambientMs += STEP_MS;
    // Stride rate rises with speed, but less than the ground does, to stay readable.
    this.runCycle = (this.runCycle + ((1.9 + ((this.sim.speed - 300) / 300) * 0.8) * STEP_MS) / 1000) % 1;
    this.statsMs += STEP_MS;
    if (this.statsMs >= STATS_MS) {
      this.statsMs = 0;
      this.callbacks.onStats(this.stats());
    }
  }

  private heroFrame(): string {
    const { sim } = this;
    const at = (pose: HeroPose, position: number) => `hero-${pose}-${Math.min(HERO_FRAMES[pose] - 1, Math.max(0, Math.floor(position)))}`;
    if (this.phase === "ready") return at("idle", (this.ambientMs / 170) % 6);
    if (sim.over) return at("over", this.poseMs / 110);
    if (sim.sliding) return at("slide", (sim.timeMs - sim.slideStartedAt) / 70 < 1 ? 0 : 1 + ((this.ambientMs / 90) % 3));
    if (sim.timeMs < sim.hurtUntil) return at("hurt", (1 - (sim.hurtUntil - sim.timeMs) / 320) * 3);
    if (!sim.grounded) {
      if (sim.fastFalling) return at("drop", (this.ambientMs / 80) % 2);
      return sim.velocity > 0 ? at("jump", (1 - sim.velocity / 700) * 4) : at("fall", (-sim.velocity / 800) * 3);
    }
    // Landing is a pose only. It never delays the next jump.
    if (this.landedMs < 110) return at("land", (this.landedMs / 110) * 3);
    return at("run", this.runCycle * 12);
  }

  private draw(alpha: number) {
    const { sim } = this;
    const between = (from: number, to: number) => from + (to - from) * alpha;

    const travelled = between(this.previousTravelled, this.travelled);
    for (const { sprite, speed } of this.layers) sprite.tilePositionX = (travelled * speed) % TILE_WIDTH / ART_SCALE;

    const height = between(sim.prevHeight, sim.height);
    this.hero.setFrame(this.heroFrame()).setPosition(PLAYER_X, GROUND_TOP + 2 - height);
    const lift = Math.max(0.35, 1 - height / 170);
    this.heroShadow.setPosition(PLAYER_X, GROUND_TOP + 3).setScale(ART_SCALE * (sim.sliding ? 1.25 : 0.95) * lift, ART_SCALE * lift).setAlpha(lift);

    const shieldLeft = sim.shieldUntil - sim.timeMs;
    const shielded = isShielded(sim) && !sim.over && this.phase !== "ready";
    this.shield.setVisible(shielded);
    if (shielded) {
      this.shield
        .setPosition(PLAYER_X, GROUND_TOP - height - (sim.sliding ? 20 : 44))
        .setScale(ART_SCALE * (sim.sliding ? 0.8 : 1))
        // Fades out gently to show it is ending. It never flashes.
        .setAlpha(Math.min(1, shieldLeft / 500));
    }

    for (let i = 0; i < MAX_HAZARDS; i += 1) {
      const hazard = sim.hazards[i];
      const image = this.hazardImages[i];
      const shadow = this.hazardShadows[i];
      image.setVisible(hazard.active);
      const overhead = HAZARDS[hazard.kind].action === "slide";
      shadow.setVisible(hazard.active);
      if (!hazard.active) continue;
      const x = between(hazard.prevX, hazard.x);
      if (hazard.kind === "bird") image.setFrame(`bird-${Math.floor((this.ambientMs / 75 + hazard.id) % 6)}`).setPosition(x, GROUND_TOP - BIRD_HEIGHT);
      else if (hazard.kind === "branch") image.setFrame(`branch-${hazard.variant}`).setPosition(x, GROUND_TOP);
      else image.setFrame(`${hazard.kind}-${hazard.variant}`).setPosition(x, GROUND_TOP + 2);
      image.setAlpha(hazard.hit ? 0.4 : 1);
      shadow.setPosition(x, GROUND_TOP + 4).setScale(ART_SCALE * (overhead ? 0.9 : 1.05), ART_SCALE).setAlpha((overhead ? 0.4 : 0.85) * (hazard.hit ? 0.4 : 1));
    }

    for (let i = 0; i < MAX_COINS; i += 1) {
      const coin = sim.coinPool[i];
      const image = this.coinImages[i];
      image.setVisible(coin.active);
      if (!coin.active) continue;
      image
        .setFrame(this.options.reducedMotion ? "token-0" : `token-${Math.floor((this.ambientMs / 85 + coin.id) % 8)}`)
        .setPosition(between(coin.prevX, coin.x), GROUND_TOP - coin.height);
    }
  }
}

export function launchRunner(parent: HTMLElement, callbacks: RunnerCallbacks, options: RunnerOptions): RunnerControls {
  const scene = new RunnerScene(callbacks, options);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    backgroundColor: 0xa9dbe6,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    loader: { timeout: 20_000 },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    banner: false,
    scene,
  });
  // React owns the canvas description and all input.
  game.canvas?.setAttribute("aria-hidden", "true");

  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!scene.scene?.isActive()) return;
      game.scale.refresh();
      scene.fitResolution();
    });
  });
  observer.observe(parent);

  if (process.env.NEXT_PUBLIC_RUNNER_QA === "1") {
    void import("./runnerAutopilot").then(({ createAutopilot }) => {
      (window as unknown as Record<string, unknown>).__runnerQa = {
        inspect: () => scene.inspect(),
        frameTimes: scene.frameTimes,
        jumpSteps: JUMP_CURVE.length,
        autopilot: (on: boolean) => {
          scene.autopilot = on ? createAutopilot() : null;
        },
        speedUp: (steps: number) => {
          scene.qaStepsPerFrame = steps;
        },
        seed: (seed: number | null) => {
          scene.qaSeed = seed;
        },
        end: () => {
          const { sim } = scene as unknown as { sim: RunnerSim };
          sim.lives = 1;
          sim.shieldUntil = 0;
        },
        loseContext: () => {
          const gl = (game.renderer as unknown as { gl?: WebGLRenderingContext }).gl;
          return gl?.getExtension("WEBGL_lose_context") ?? null;
        },
      };
    });
  }

  return {
    start: () => scene.start(),
    pause: () => scene.pause(),
    resume: () => scene.resume(),
    jump: () => scene.jump(),
    downStart: () => scene.downStart(),
    downEnd: () => scene.downEnd(),
    setOptions: (next) => scene.setOptions(next),
    destroy: () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      if (process.env.NEXT_PUBLIC_RUNNER_QA === "1") delete (window as unknown as Record<string, unknown>).__runnerQa;
      game.destroy(true);
    },
  };
}
