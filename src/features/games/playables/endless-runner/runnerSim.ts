/**
 * Endless Runner V2 rules: movement, timers, spawning, collisions and score.
 *
 * This is the only source of truth for gameplay. It has no Phaser, DOM, clock or
 * Math.random dependency: it advances in fixed 60 Hz steps from a seed. Pausing
 * is simply not stepping, so no timer can expire and no speed can be lost while
 * paused. The Phaser scene only draws this state.
 *
 * Units are world pixels (900 x 450). Heights are measured up from the ground.
 */
import { MILESTONE_METRES, scoreRun } from "./runnerScoring";

export const WORLD_WIDTH = 900;
export const WORLD_HEIGHT = 450;
export const GROUND_TOP = 372;
export const PLAYER_X = 165;

export const STEP_MS = 1000 / 60;
const STEP_S = 1 / 60;
/** After a stall the game slows down instead of jumping ahead. */
export const MAX_STEPS_PER_FRAME = 4;

export const MAX_LIVES = 3;
export const START_SPEED = 300;
export const MAX_SPEED = 600;
const METRES_PER_PX = 0.03;

const JUMP_VELOCITY = 700;
const RISE_GRAVITY = 2400;
const APEX_GRAVITY = 1400;
const FALL_GRAVITY = 3200;
const APEX_VELOCITY = 120;
const FAST_FALL_VELOCITY = 180;
const FAST_FALL_GRAVITY = 4800;
const HARD_LANDING_VELOCITY = 900;

export const JUMP_BUFFER_MS = 140;
/** A tap gives a complete short slide. Holding extends it up to the maximum. */
export const SLIDE_MIN_MS = 480;
export const SLIDE_MAX_MS = 900;
/** The first part of a slide cannot be cancelled. A jump pressed then is kept, not lost. */
export const SLIDE_LOCK_MS = 160;
export const SHIELD_MS = 1500;
export const HURT_MS = 320;
/** No new hazard is released for this long after a hit. */
const HIT_RECOVERY_MS = 1100;

export const PLAYER_STAND = { width: 30, height: 74 } as const;
export const PLAYER_SLIDE = { width: 48, height: 34 } as const;

export type Action = "jump" | "slide";
export type HazardKind = "rock" | "crate" | "spikes" | "log" | "bird" | "branch";

/** Collision boxes, always a little smaller than the artwork. */
export const HAZARDS: Record<HazardKind, { action: Action; width: number; height: number; bottom: number }> = {
  rock: { action: "jump", width: 42, height: 36, bottom: 0 },
  crate: { action: "jump", width: 42, height: 42, bottom: 0 },
  spikes: { action: "jump", width: 54, height: 28, bottom: 0 },
  log: { action: "jump", width: 54, height: 32, bottom: 0 },
  bird: { action: "slide", width: 40, height: 30, bottom: 46 },
  // Hangs from above the screen, so it can only be passed underneath.
  branch: { action: "slide", width: 54, height: 400, bottom: 46 },
};

export const COIN_RADIUS = 13;
export const MAX_HAZARDS = 8;
export const MAX_COINS = 30;
const SPAWN_X = WORLD_WIDTH + 70;

export type Hazard = {
  active: boolean;
  id: number;
  kind: HazardKind;
  variant: number;
  x: number;
  prevX: number;
  hit: boolean;
  passed: boolean;
};

export type Coin = { active: boolean; id: number; x: number; prevX: number; height: number };

export type RunnerSimEvent =
  | { type: "jump" }
  | { type: "slide" }
  | { type: "fast-fall" }
  | { type: "land"; hard: boolean }
  | { type: "coin"; x: number; height: number }
  | { type: "hit"; lives: number }
  | { type: "shield-end" }
  | { type: "milestone"; metres: number }
  | { type: "cleared"; action: Action }
  | { type: "over" };

export type RunnerSim = {
  timeMs: number;
  metres: number;
  speed: number;
  lives: number;
  coins: number;
  over: boolean;
  height: number;
  prevHeight: number;
  velocity: number;
  grounded: boolean;
  sliding: boolean;
  slideStartedAt: number;
  slideReleased: boolean;
  downHeld: boolean;
  fastFalling: boolean;
  jumpBufferUntil: number;
  shieldUntil: number;
  hurtUntil: number;
  hazards: Hazard[];
  coinPool: Coin[];
  nextSpawnAt: number;
  queue: HazardKind[];
  opening: number;
  last: HazardKind | null;
  milestones: number;
  nextId: number;
  rng: number;
};

// ---- Deterministic random numbers (mulberry32) -----------------------------

function random(sim: RunnerSim) {
  sim.rng = (sim.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(sim.rng ^ (sim.rng >>> 15), 1 | sim.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick<T>(sim: RunnerSim, items: readonly T[]): T {
  return items[Math.floor(random(sim) * items.length)];
}

// ---- Jump curve -------------------------------------------------------------

function gravityFor(velocity: number, fastFalling: boolean) {
  if (fastFalling) return FAST_FALL_GRAVITY;
  if (velocity > APEX_VELOCITY) return RISE_GRAVITY;
  if (velocity < -APEX_VELOCITY) return FALL_GRAVITY;
  return APEX_GRAVITY;
}

/** Height after each step of an uninterrupted jump, produced by the real movement rules. */
export const JUMP_CURVE: readonly number[] = (() => {
  const heights = [0];
  let height = 0;
  let velocity = JUMP_VELOCITY;
  do {
    velocity -= gravityFor(velocity, false) * STEP_S;
    height = Math.max(0, height + velocity * STEP_S);
    heights.push(height);
  } while (height > 0);
  return heights;
})();
export const JUMP_AIR_MS = (JUMP_CURVE.length - 1) * STEP_MS;
export const JUMP_APEX_MS = JUMP_CURVE.indexOf(Math.max(...JUMP_CURVE)) * STEP_MS;

// ---- Difficulty -------------------------------------------------------------

/** Speed by active run time: gentle steps, then a fixed ceiling. */
const SPEED_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, START_SPEED],
  [15_000, START_SPEED],
  [45_000, 400],
  [90_000, 500],
  [150_000, MAX_SPEED],
];

export function speedAt(timeMs: number) {
  for (let i = 1; i < SPEED_POINTS.length; i += 1) {
    const [endTime, endSpeed] = SPEED_POINTS[i];
    if (timeMs < endTime) {
      const [startTime, startSpeed] = SPEED_POINTS[i - 1];
      return startSpeed + ((endSpeed - startSpeed) * (timeMs - startTime)) / (endTime - startTime);
    }
  }
  return MAX_SPEED;
}

/** The first hazards are always the same, so each move is introduced on its own. */
const OPENING: ReadonlyArray<{ at: number; kind: HazardKind }> = [
  { at: 1_000, kind: "rock" },
  { at: 4_000, kind: "crate" },
  { at: 7_200, kind: "branch" },
  { at: 10_200, kind: "bird" },
  { at: 13_000, kind: "log" },
];

type Tier = { from: number; slackMs: number; spreadMs: number; patterns: readonly (readonly HazardKind[])[] };

const EASY: readonly (readonly HazardKind[])[] = [
  ["rock"], ["crate"], ["spikes"], ["log"], ["bird"], ["branch"], ["rock", "log"], ["crate", "bird"],
];
const MIXED: readonly (readonly HazardKind[])[] = [
  ...EASY, ["rock", "crate"], ["crate", "spikes"], ["rock", "bird"], ["crate", "branch"], ["spikes", "rock"], ["bird", "log"],
];
const EXPERT: readonly (readonly HazardKind[])[] = [
  ...MIXED, ["rock", "bird", "crate"], ["branch", "rock", "bird"], ["log", "branch"], ["spikes", "bird", "log"], ["crate", "log", "rock"],
];

export const TIERS: readonly Tier[] = [
  { from: 0, slackMs: 750, spreadMs: 500, patterns: EASY },
  { from: 45_000, slackMs: 520, spreadMs: 450, patterns: MIXED },
  { from: 90_000, slackMs: 340, spreadMs: 420, patterns: EXPERT },
];

function tierAt(timeMs: number) {
  let tier = TIERS[0];
  for (const candidate of TIERS) if (timeMs >= candidate.from) tier = candidate;
  return tier;
}

/** Time the player needs either side of a hazard's centre to perform its move. */
const LEAD_MS: Record<Action, number> = { jump: JUMP_APEX_MS, slide: 180 };
const TRAIL_MS: Record<Action, number> = { jump: JUMP_AIR_MS - JUMP_APEX_MS, slide: 180 };

/** Smallest centre-to-centre time that lets the player finish one move and start the next. */
export function minimumGapMs(previous: HazardKind, next: HazardKind, speed: number) {
  const widthMs = ((HAZARDS[previous].width + HAZARDS[next].width) / 2 / speed) * 1000;
  return TRAIL_MS[HAZARDS[previous].action] + LEAD_MS[HAZARDS[next].action] + widthMs;
}

// ---- Setup ------------------------------------------------------------------

export function createRunnerSim(seed: number): RunnerSim {
  return {
    timeMs: 0,
    metres: 0,
    speed: START_SPEED,
    lives: MAX_LIVES,
    coins: 0,
    over: false,
    height: 0,
    prevHeight: 0,
    velocity: 0,
    grounded: true,
    sliding: false,
    slideStartedAt: 0,
    slideReleased: false,
    downHeld: false,
    fastFalling: false,
    jumpBufferUntil: -1,
    shieldUntil: 0,
    hurtUntil: 0,
    hazards: Array.from({ length: MAX_HAZARDS }, () => ({
      active: false, id: 0, kind: "rock" as HazardKind, variant: 0, x: 0, prevX: 0, hit: false, passed: false,
    })),
    coinPool: Array.from({ length: MAX_COINS }, () => ({ active: false, id: 0, x: 0, prevX: 0, height: 0 })),
    nextSpawnAt: OPENING[0].at,
    queue: [],
    opening: 0,
    last: null,
    milestones: 0,
    nextId: 1,
    rng: seed | 0,
  };
}

export function runnerScore(sim: RunnerSim) {
  return scoreRun(sim.metres, sim.coins);
}

/** The move needed for the nearest obstacle on screen, used for first-run hints. */
export function nextAction(sim: RunnerSim): Action | null {
  let nearest: Hazard | null = null;
  for (const hazard of sim.hazards) {
    if (!hazard.active || hazard.passed || hazard.hit || hazard.x > WORLD_WIDTH) continue;
    if (!nearest || hazard.x < nearest.x) nearest = hazard;
  }
  return nearest ? HAZARDS[nearest.kind].action : null;
}

export function isShielded(sim: RunnerSim) {
  return sim.timeMs < sim.shieldUntil;
}

// ---- Input ------------------------------------------------------------------

export function pressJump(sim: RunnerSim) {
  if (sim.over) return;
  const lockedUntil = sim.sliding ? sim.slideStartedAt + SLIDE_LOCK_MS : 0;
  // Every jump goes through the buffer, so it always starts on a step boundary.
  sim.jumpBufferUntil = Math.max(sim.timeMs + JUMP_BUFFER_MS, lockedUntil + STEP_MS * 2);
}

export function pressDown(sim: RunnerSim, emit: (event: RunnerSimEvent) => void) {
  if (sim.over || sim.downHeld) return;
  sim.downHeld = true;
  if (sim.grounded) startSlide(sim, emit);
  else if (!sim.fastFalling) {
    sim.fastFalling = true;
    sim.velocity = Math.min(sim.velocity, -FAST_FALL_VELOCITY);
    emit({ type: "fast-fall" });
  }
}

export function releaseDown(sim: RunnerSim) {
  sim.downHeld = false;
  sim.fastFalling = false;
  if (sim.sliding) sim.slideReleased = true;
}

function startSlide(sim: RunnerSim, emit: (event: RunnerSimEvent) => void) {
  if (sim.sliding) {
    // Pressing again during a slide extends it.
    sim.slideReleased = false;
    return;
  }
  sim.sliding = true;
  sim.slideStartedAt = sim.timeMs;
  sim.slideReleased = false;
  emit({ type: "slide" });
}

// ---- Spawning ---------------------------------------------------------------

function addCoin(sim: RunnerSim, x: number, height: number) {
  const coin = sim.coinPool.find((candidate) => !candidate.active);
  if (!coin) return;
  coin.active = true;
  coin.id = sim.nextId++;
  coin.x = x;
  coin.prevX = x;
  coin.height = height;
}

/** Coins trace the move that clears the hazard, so following them is always safe. */
function addCoinRoute(sim: RunnerSim, action: Action) {
  const pxPerMs = sim.speed / 1000;
  if (action === "jump") {
    const apexStep = Math.round(JUMP_APEX_MS / STEP_MS);
    for (const offset of [-12, -6, 0, 6, 12]) {
      const step = Math.min(JUMP_CURVE.length - 1, Math.max(0, apexStep + offset));
      addCoin(sim, SPAWN_X + offset * STEP_MS * pxPerMs, JUMP_CURVE[step] + PLAYER_STAND.height / 2);
    }
    return;
  }
  for (const offsetMs of [-130, 0, 130]) addCoin(sim, SPAWN_X + offsetMs * pxPerMs, PLAYER_SLIDE.height / 2);
}

function spawnHazard(sim: RunnerSim, kind: HazardKind) {
  const hazard = sim.hazards.find((candidate) => !candidate.active);
  if (!hazard) return false;
  hazard.active = true;
  hazard.id = sim.nextId++;
  hazard.kind = kind;
  hazard.variant = Math.floor(random(sim) * 2);
  hazard.x = SPAWN_X;
  hazard.prevX = SPAWN_X;
  hazard.hit = false;
  hazard.passed = false;
  sim.last = kind;
  return true;
}

function updateSpawner(sim: RunnerSim) {
  if (sim.timeMs < sim.nextSpawnAt) return;

  if (sim.opening < OPENING.length) {
    const { kind } = OPENING[sim.opening];
    if (!spawnHazard(sim, kind)) return;
    addCoinRoute(sim, HAZARDS[kind].action);
    sim.opening += 1;
    if (sim.opening < OPENING.length) {
      sim.nextSpawnAt = sim.timeMs + OPENING[sim.opening].at - OPENING[sim.opening - 1].at;
      return;
    }
  } else {
    const kind = sim.queue.shift() ?? "rock";
    if (!spawnHazard(sim, kind)) return;
    if (random(sim) < 0.55) addCoinRoute(sim, HAZARDS[kind].action);
  }

  const tier = tierAt(sim.timeMs);
  const endOfPattern = sim.queue.length === 0;
  if (endOfPattern) sim.queue = [...pick(sim, tier.patterns)];
  const gap =
    minimumGapMs(sim.last as HazardKind, sim.queue[0], sim.speed) +
    tier.slackMs +
    random(sim) * tier.spreadMs +
    // A short breather separates one pattern from the next.
    (endOfPattern ? 260 : 0);
  sim.nextSpawnAt = sim.timeMs + gap;
}

// ---- Step -------------------------------------------------------------------

function updatePlayer(sim: RunnerSim, emit: (event: RunnerSimEvent) => void) {
  sim.prevHeight = sim.height;

  if (sim.sliding) {
    const age = sim.timeMs - sim.slideStartedAt;
    if (age >= SLIDE_MAX_MS) {
      sim.sliding = false;
      sim.downHeld = false;
    } else if (age >= SLIDE_MIN_MS && sim.slideReleased) {
      sim.sliding = false;
    }
  }

  const slideLocked = sim.sliding && sim.timeMs < sim.slideStartedAt + SLIDE_LOCK_MS;
  if (sim.grounded && !slideLocked && sim.timeMs <= sim.jumpBufferUntil) {
    sim.jumpBufferUntil = -1;
    sim.sliding = false;
    sim.grounded = false;
    sim.velocity = JUMP_VELOCITY;
    emit({ type: "jump" });
  }

  if (sim.grounded) return;
  sim.velocity -= gravityFor(sim.velocity, sim.fastFalling) * STEP_S;
  sim.height += sim.velocity * STEP_S;
  if (sim.height > 0) return;

  const hard = sim.fastFalling || sim.velocity <= -HARD_LANDING_VELOCITY;
  sim.height = 0;
  sim.velocity = 0;
  sim.grounded = true;
  sim.fastFalling = false;
  emit({ type: "land", hard });
  // A buffered jump wins over a held Down key.
  if (sim.downHeld && sim.timeMs > sim.jumpBufferUntil) startSlide(sim, emit);
}

function overlaps(sim: RunnerSim, x: number, width: number, bottom: number, height: number) {
  const box = sim.sliding ? PLAYER_SLIDE : PLAYER_STAND;
  return (
    Math.abs(x - PLAYER_X) < (width + box.width) / 2 &&
    sim.height < bottom + height &&
    sim.height + box.height > bottom
  );
}

function updateHazards(sim: RunnerSim, dx: number, emit: (event: RunnerSimEvent) => void) {
  for (const hazard of sim.hazards) {
    if (!hazard.active) continue;
    hazard.prevX = hazard.x;
    hazard.x -= dx;
    if (hazard.x < -140) {
      hazard.active = false;
      continue;
    }
    const spec = HAZARDS[hazard.kind];
    if (!hazard.hit && !sim.over && !isShielded(sim) && overlaps(sim, hazard.x, spec.width, spec.bottom, spec.height)) {
      hazard.hit = true;
      sim.lives -= 1;
      sim.hurtUntil = sim.timeMs + HURT_MS;
      if (sim.lives <= 0) {
        sim.over = true;
        emit({ type: "hit", lives: 0 });
        emit({ type: "over" });
        return;
      }
      sim.shieldUntil = sim.timeMs + SHIELD_MS;
      sim.nextSpawnAt = Math.max(sim.nextSpawnAt, sim.timeMs + HIT_RECOVERY_MS);
      emit({ type: "hit", lives: sim.lives });
    }
    if (!hazard.passed && hazard.x + spec.width / 2 < PLAYER_X - PLAYER_SLIDE.width / 2) {
      hazard.passed = true;
      if (!hazard.hit && !isShielded(sim)) emit({ type: "cleared", action: spec.action });
    }
  }
}

function updateCoins(sim: RunnerSim, dx: number, emit: (event: RunnerSimEvent) => void) {
  for (const coin of sim.coinPool) {
    if (!coin.active) continue;
    coin.prevX = coin.x;
    coin.x -= dx;
    if (coin.x < -60) {
      coin.active = false;
    } else if (overlaps(sim, coin.x, COIN_RADIUS * 2, coin.height - COIN_RADIUS, COIN_RADIUS * 2)) {
      coin.active = false;
      sim.coins += 1;
      emit({ type: "coin", x: coin.x, height: coin.height });
    }
  }
}

/** Advances the game by exactly one 60 Hz step. */
export function stepRunner(sim: RunnerSim, emit: (event: RunnerSimEvent) => void) {
  if (sim.over) return;
  const wasShielded = isShielded(sim);
  sim.timeMs += STEP_MS;
  sim.speed = speedAt(sim.timeMs);
  const dx = sim.speed * STEP_S;

  updatePlayer(sim, emit);
  updateHazards(sim, dx, emit);
  if (sim.over) return;
  updateCoins(sim, dx, emit);
  updateSpawner(sim);

  sim.metres += dx * METRES_PER_PX;
  const milestones = Math.floor(sim.metres / MILESTONE_METRES);
  if (milestones > sim.milestones) {
    sim.milestones = milestones;
    emit({ type: "milestone", metres: milestones * MILESTONE_METRES });
  }
  if (wasShielded && !isShielded(sim)) emit({ type: "shield-end" });
}

/**
 * Turns rendered frame times into whole steps. The same steps drive score,
 * movement, collisions and spawning, so they cannot drift apart at any refresh rate.
 */
export function createStepClock() {
  let accumulator = 0;
  let dropped = 0;
  return {
    advance(deltaMs: number) {
      accumulator += Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
      let steps = Math.floor(accumulator / STEP_MS + 1e-6);
      accumulator = Math.max(0, accumulator - steps * STEP_MS);
      if (steps > MAX_STEPS_PER_FRAME) {
        dropped += steps - MAX_STEPS_PER_FRAME;
        steps = MAX_STEPS_PER_FRAME;
      }
      return steps;
    },
    /** How far the display is between the previous step and the current one. */
    alpha: () => Math.min(1, accumulator / STEP_MS),
    reset() {
      accumulator = 0;
    },
    dropped: () => dropped,
  };
}
