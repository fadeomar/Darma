import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AMBIENCE_FILE, CUES } from "./bridgeMasterAudio";
import {
  cancelBridge,
  createModel,
  createPlatform,
  releaseBridge,
  startBridge,
  TUNING,
  update,
  WORLD,
  type BridgeEvent,
  type BridgeModel,
} from "./bridgeMasterEngine";
import { DEFAULT_SAVE, parseSave } from "./bridgeMasterStorage";

/** Build a bridge of an exact length and run until the model settles. */
function cross(model: BridgeModel, length: number) {
  startBridge(model);
  model.bridge = length;
  releaseBridge(model);
  const events: BridgeEvent[] = [];
  for (let i = 0; i < 1000 && model.phase !== "idle" && model.phase !== "over"; i += 1) {
    events.push(...update(model, 1 / 60));
  }
  return events;
}

function distances(model: BridgeModel) {
  const [current, target] = model.platforms;
  const near = target.x - (current.x + current.width);
  return { near, centre: near + target.width / 2, far: near + target.width };
}

describe("bridge master engine", () => {
  it("scores 2 for a bridge that ends on the centre mark", () => {
    const model = createModel(() => 0.5);
    const events = cross(model, distances(model).centre);
    expect(events).toContain("perfect");
    expect(model.score).toBe(2);
    expect(model.phase).toBe("idle");
    expect(model.bridge).toBe(0);
  });

  it("scores 1 for an off-centre landing", () => {
    const model = createModel(() => 0.5);
    expect(cross(model, distances(model).near + 2)).toContain("bridge-landed");
    expect(model.score).toBe(1);
  });

  it.each(["short", "long"])("ends the run when the bridge is too %s", (kind) => {
    const model = createModel(() => 0.5);
    const { near, far } = distances(model);
    const events = cross(model, kind === "short" ? near - 3 : far + 3);
    expect(events).toEqual(["miss", "over"]);
    expect(model.phase).toBe("over");
    expect(model.score).toBe(0);
  });

  it("stops growing at the maximum length", () => {
    const model = createModel();
    startBridge(model);
    update(model, 100);
    expect(model.bridge).toBe(TUNING.maxBridge);
  });

  it("ignores input while the hero is moving, and drops a press on pause", () => {
    const model = createModel();
    startBridge(model);
    update(model, 0.2);
    cancelBridge(model);
    expect(model.phase).toBe("idle");
    expect(model.bridge).toBe(0);
    expect(releaseBridge(model)).toBe(false);
    startBridge(model);
    releaseBridge(model);
    expect(startBridge(model)).toBe(false);
  });

  it("keeps at least three upcoming platforms inside the play column", () => {
    for (const roll of [0, 0.5, 0.999999]) {
      const model = createModel(() => roll);
      for (let turn = 0; turn < 40; turn += 1) {
        const [current, ...ahead] = model.platforms;
        const third = ahead[WORLD.visibleAhead - 1];
        expect(WORLD.anchor + third.x + third.width - (current.x + current.width)).toBeLessThanOrEqual(WORLD.column);
        cross(model, distances(model).centre);
      }
      expect(model.platforms).toHaveLength(WORLD.lookAhead + 1);
    }
  });

  it("always places a reachable platform inside the play column", () => {
    for (const roll of [0, 0.25, 0.5, 0.75, 0.999999]) {
      for (const score of [0, 5, 15, 30, 500]) {
        const previous = { x: 1000, width: 100 };
        const next = createPlatform(previous, score, () => roll);
        const gap = next.x - (previous.x + previous.width);
        expect(gap).toBeGreaterThan(0);
        expect(next.width).toBeGreaterThan(30);
        expect(WORLD.anchor + gap + next.width).toBeLessThan(WORLD.column);
        expect(gap + next.width / 2).toBeLessThan(TUNING.maxBridge);
      }
    }
  });
});

describe("bridge master storage", () => {
  it("falls back safely on missing or broken data", () => {
    expect(parseSave(null)).toEqual(DEFAULT_SAVE);
    expect(parseSave("{")).toEqual(DEFAULT_SAVE);
    expect(parseSave("null")).toEqual(DEFAULT_SAVE);
  });

  it("clamps stored values", () => {
    const save = parseSave(JSON.stringify({ best: 7.9, settings: { control: "x", effectsVolume: 9, ambienceVolume: -1 } }));
    expect(save).toEqual({ best: 7, settings: { control: "hold", effectsVolume: 1, ambienceVolume: 0 } });
  });
});

describe("bridge master audio files", () => {
  it("only lists files that exist", () => {
    const listed = [...Object.values(CUES).flatMap((cue) => cue.files), ...(AMBIENCE_FILE ? [AMBIENCE_FILE] : [])];
    const root = join(process.cwd(), "public/audio/games/bridge-master");
    expect(listed.filter((file) => !existsSync(join(root, file)))).toEqual([]);
  });
});
