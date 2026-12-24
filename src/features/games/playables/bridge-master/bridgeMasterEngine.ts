/**
 * Bridge Master - pure simulation. No DOM, no canvas, no storage.
 *
 * World units are independent of screen size: the scene is WORLD.height tall and
 * the play column is WORLD.column wide. The renderer scales and centres it.
 */

export const WORLD = {
  height: 720,
  column: 540,
  /** Screen position (within the column) of the current platform's right edge. */
  anchor: 90,
  deck: 470,
  /** Platforms ahead that always fit inside the column, on any screen. */
  visibleAhead: 3,
  /** Platforms kept ahead, so wider screens can show more. */
  lookAhead: 9,
} as const;

export const TUNING = {
  growSpeed: 190,
  maxBridge: 260,
  rotateSeconds: 0.32,
  walkSpeed: 210,
  shiftSpeed: 520,
  fallSeconds: 0.7,
  /** Distance the hero stands back from a platform's right edge. */
  heroInset: 18,
  /** Steps of difficulty stop changing after this score. */
  rampScore: 30,
} as const;

export type BridgePhase = "idle" | "growing" | "rotating" | "walking" | "shifting" | "falling" | "over";

export type Platform = { x: number; width: number };

export type BridgeModel = {
  phase: BridgePhase;
  score: number;
  /** platforms[0] is the one the hero stands on, platforms[1] is the target. */
  platforms: Platform[];
  /** Recently left platforms, still drawn while they scroll away. */
  passed: Platform[];
  bridge: number;
  /** Radians from vertical: 0 upright, PI/2 flat, PI hanging. */
  angle: number;
  heroX: number;
  heroDrop: number;
  camera: number;
  timer: number;
  perfect: boolean;
  lands: boolean;
};

export type BridgeEvent = "bridge-landed" | "perfect" | "crossed" | "miss" | "over";

type Random = () => number;

function difficulty(score: number) {
  return Math.min(1, Math.max(0, score / TUNING.rampScore));
}

export function perfectHalfWidth(score: number) {
  return 10 - 3 * difficulty(score);
}

export function createPlatform(previous: Platform, score: number, random: Random): Platform {
  const t = difficulty(score);
  const width = Math.round(62 - 24 * t + random() * 14);
  const minGap = 28;
  // Each step gets an equal share of the column, so the next few always fit.
  const step = Math.floor((WORLD.column - WORLD.anchor - 8) / WORLD.visibleAhead);
  const gap = Math.round(minGap + random() * Math.max(0, step - width - minGap));
  return { x: previous.x + previous.width + gap, width };
}

function extend(platforms: Platform[], score: number, random: Random): Platform[] {
  const next = [...platforms];
  while (next.length <= WORLD.lookAhead) next.push(createPlatform(next[next.length - 1], score, random));
  return next;
}

export function createModel(random: Random = Math.random): BridgeModel {
  const first: Platform = { x: 0, width: WORLD.anchor };
  return {
    phase: "idle",
    score: 0,
    platforms: extend([first], 0, random),
    passed: [],
    bridge: 0,
    angle: 0,
    heroX: first.width - TUNING.heroInset,
    heroDrop: 0,
    camera: first.x + first.width - WORLD.anchor,
    timer: 0,
    perfect: false,
    lands: false,
  };
}

export function startBridge(model: BridgeModel): boolean {
  if (model.phase !== "idle") return false;
  model.phase = "growing";
  model.bridge = 0;
  model.angle = 0;
  return true;
}

export function releaseBridge(model: BridgeModel): boolean {
  if (model.phase !== "growing") return false;
  model.phase = "rotating";
  model.timer = 0;
  return true;
}

/** Used when the game is paused or loses focus mid-press. */
export function cancelBridge(model: BridgeModel): void {
  if (model.phase !== "growing") return;
  model.phase = "idle";
  model.bridge = 0;
}

export function update(model: BridgeModel, dt: number, random: Random = Math.random): BridgeEvent[] {
  const events: BridgeEvent[] = [];
  const [current, target] = model.platforms;
  const hinge = current.x + current.width;

  switch (model.phase) {
    case "growing":
      model.bridge = Math.min(TUNING.maxBridge, model.bridge + TUNING.growSpeed * dt);
      break;

    case "rotating": {
      model.timer += dt;
      const t = Math.min(1, model.timer / TUNING.rotateSeconds);
      model.angle = (Math.PI / 2) * t * t;
      if (t < 1) break;
      const tip = hinge + model.bridge;
      model.lands = tip >= target.x && tip <= target.x + target.width;
      model.perfect = model.lands && Math.abs(tip - (target.x + target.width / 2)) <= perfectHalfWidth(model.score);
      events.push(model.lands ? (model.perfect ? "perfect" : "bridge-landed") : "miss");
      model.phase = "walking";
      break;
    }

    case "walking": {
      const goal = model.lands ? target.x + target.width - TUNING.heroInset : hinge + model.bridge;
      model.heroX = Math.min(goal, model.heroX + TUNING.walkSpeed * dt);
      if (model.heroX < goal) break;
      if (model.lands) {
        model.score += model.perfect ? 2 : 1;
        model.phase = "shifting";
        events.push("crossed");
      } else {
        model.phase = "falling";
        model.timer = 0;
      }
      break;
    }

    case "shifting": {
      const goal = target.x + target.width - WORLD.anchor;
      model.camera = Math.min(goal, model.camera + TUNING.shiftSpeed * dt);
      if (model.camera < goal) break;
      model.passed = [...model.passed, current].slice(-4);
      model.platforms = extend(model.platforms.slice(1), model.score, random);
      model.bridge = 0;
      model.angle = 0;
      model.perfect = false;
      model.lands = false;
      model.phase = "idle";
      break;
    }

    case "falling": {
      model.timer += dt;
      const t = Math.min(1, model.timer / TUNING.fallSeconds);
      model.angle = Math.PI / 2 + (Math.PI / 2) * 0.82 * t;
      model.heroDrop = 250 * t * t;
      if (t < 1) break;
      model.phase = "over";
      events.push("over");
      break;
    }

    default:
      break;
  }

  return events;
}
