/**
 * Original procedural artwork for Bridge Master: a warm valley at sunset.
 * Static background layers are painted once per size into offscreen canvases
 * that repeat horizontally, so scrolling them costs one drawImage each.
 */

import { WORLD, perfectHalfWidth, type BridgeModel, type Platform } from "./bridgeMasterEngine";

// Wider than the widest view, so no landmark is ever on screen twice.
const TILE = 1600;
const H = WORLD.height;
const DECK = WORLD.deck;

export type Scenery = {
  /** World units added above the 720-unit scene on tall screens. */
  top: number;
  /** World y of the bottom edge of the view. */
  bottom: number;
  sky: HTMLCanvasElement;
  layers: { canvas: HTMLCanvasElement; depth: number }[];
};

export type Particle = { x: number; y: number; vx: number; vy: number; life: number };

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function surface(width: number, height: number, top: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, top * scale);
  return { canvas, ctx };
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function path(ctx: CanvasRenderingContext2D, points: [number, number][], fill: string) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Draw at x and at the wrapped positions so the tile has no seam. */
function wrapped(x: number, draw: (x: number) => void) {
  draw(x - TILE);
  draw(x);
  draw(x + TILE);
}

function ridge(ctx: CanvasRenderingContext2D, bottomY: number, base: number, amplitude: number, waves: number, phase: number, top: string, bottom: string) {
  const gradient = ctx.createLinearGradient(0, base - amplitude, 0, base + 190);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.beginPath();
  ctx.moveTo(0, bottomY);
  for (let x = 0; x <= TILE; x += 8) {
    const angle = (x / TILE) * Math.PI * 2;
    const y = base - amplitude * (0.65 * Math.sin(angle * waves + phase) + 0.35 * Math.sin(angle * (waves * 2 + 1) + phase * 2));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(TILE, bottomY);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
}

function pine(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string) {
  for (let tier = 0; tier < 4; tier += 1) {
    const top = y - size + tier * size * 0.2;
    const half = size * (0.14 + tier * 0.065);
    path(ctx, [[x, top], [x + half, top + size * 0.34], [x - half, top + size * 0.34]], fill);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(x - size * 0.025, y - size * 0.1, size * 0.05, size * 0.14);
}

function mist(ctx: CanvasRenderingContext2D, y: number, height: number, alpha: number) {
  const gradient = ctx.createLinearGradient(0, y - height, 0, y + height);
  gradient.addColorStop(0, "rgba(226,240,232,0)");
  gradient.addColorStop(0.5, `rgba(226,240,232,${alpha})`);
  gradient.addColorStop(1, "rgba(226,240,232,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, y - height, TILE, height * 2);
}

function waterfall(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, width: number) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + length);
  gradient.addColorStop(0, "rgba(255,255,255,0.95)");
  gradient.addColorStop(1, "rgba(255,255,255,0.1)");
  path(ctx, [[x - width / 2, y], [x + width / 2, y], [x + width * 0.8, y + length], [x - width * 0.8, y + length]], gradient as unknown as string);
  ellipse(ctx, x, y + length, width * 1.8, width * 0.6, "rgba(255,255,255,0.55)");
}

/** A broken stone arch standing on its own knoll, so it never reads as floating. */
function ruin(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(550, 470);
  ctx.quadraticCurveTo(610, 378, 662, 376);
  ctx.quadraticCurveTo(718, 378, 778, 470);
  ctx.closePath();
  ctx.fillStyle = "#5f8c79";
  ctx.fill();

  const stone = "#728c83";
  const light = "#a3b6a6";
  const block = (x: number, y: number, width: number, height: number) => {
    ctx.fillStyle = stone;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = light;
    ctx.fillRect(x, y, 4, height);
  };
  block(624, 372, 76, 10);
  block(632, 320, 18, 53);
  block(676, 320, 18, 53);
  block(628, 315, 26, 7);
  block(672, 315, 26, 7);
  // The arch springs from both pillars, with a gap where stones have fallen.
  ctx.lineWidth = 14;
  ctx.strokeStyle = stone;
  for (const [from, to] of [[Math.PI, Math.PI * 1.62], [Math.PI * 1.8, Math.PI * 2]]) {
    ctx.beginPath();
    ctx.arc(663, 316, 22, from, to);
    ctx.stroke();
  }
  block(704, 378, 13, 8);
}

export function createScenery(viewWidth: number, viewHeight: number, scale: number): Scenery {
  const random = seeded(24);
  const top = Math.round(Math.max(0, viewHeight - H) * 0.65);
  const bottom = Math.max(H, viewHeight - top);

  const sky = surface(viewWidth, viewHeight, top, scale);
  const gradient = sky.ctx.createLinearGradient(0, 0, 0, 560);
  gradient.addColorStop(0, "#a9cfd0");
  gradient.addColorStop(0.42, "#f6d9c6");
  gradient.addColorStop(0.62, "#fbe7b8");
  gradient.addColorStop(1, "#d5e8dc");
  sky.ctx.fillStyle = gradient;
  sky.ctx.fillRect(0, -top, viewWidth, viewHeight);
  const sunX = viewWidth / 2 + 55;
  const glow = sky.ctx.createRadialGradient(sunX, 300, 10, sunX, 300, 190);
  glow.addColorStop(0, "rgba(255,244,196,0.95)");
  glow.addColorStop(1, "rgba(255,244,196,0)");
  sky.ctx.fillStyle = glow;
  sky.ctx.fillRect(0, 100, viewWidth, 420);
  ellipse(sky.ctx, sunX, 300, 30, 30, "#fff3c4");
  for (let i = 0; i < 12; i += 1) {
    const x = random() * viewWidth;
    const y = 50 + random() * 200;
    for (let puff = 0; puff < 4; puff += 1) {
      ellipse(sky.ctx, x + puff * 22, y + random() * 6, 34, 9, "rgba(255,255,255,0.24)");
    }
  }

  const mountains = surface(TILE, viewHeight, top, scale);
  const peak = (x: number, y: number, half: number, fill: string) =>
    wrapped(x, (px) => {
      path(mountains.ctx, [[px - half, 470], [px - half * 0.22, y + 26], [px, y], [px + half * 0.18, y + 30], [px + half, 470]], fill);
      path(mountains.ctx, [[px, y], [px + half * 0.18, y + 30], [px + half, 470], [px + half * 0.12, 470]], "rgba(70,105,120,0.18)");
    });
  peak(130, 250, 190, "#9dbdbb");
  peak(610, 225, 210, "#93b4b6");
  peak(400, 330, 160, "#a9c7c0");
  peak(930, 290, 180, "#a3c2bd");
  peak(1330, 240, 200, "#98b8b8");
  mist(mountains.ctx, 420, 70, 0.85);

  const hills = surface(TILE, viewHeight, top, scale);
  ridge(hills.ctx, bottom, 400, 30, 4, 0.6, "#83ab9b", "#bcd6c8");
  ruin(hills.ctx);
  for (let i = 0; i < 92; i += 1) {
    const x = random() * TILE;
    wrapped(x, (px) => pine(hills.ctx, px, 420 + random() * 40, 34 + random() * 26, "#6f9a88"));
  }
  waterfall(hills.ctx, 540, 392, 92, 13);
  mist(hills.ctx, 485, 60, 0.9);

  const forest = surface(TILE, viewHeight, top, scale);
  ridge(forest.ctx, bottom, 520, 30, 6, 2.1, "#5d8f77", "#a8cbbd");
  for (let i = 0; i < 76; i += 1) {
    const x = random() * TILE;
    wrapped(x, (px) => pine(forest.ctx, px, 545 + random() * 45, 52 + random() * 46, i % 2 ? "#457761" : "#3d6a58"));
  }
  waterfall(forest.ctx, 215, 540, 105, 19);
  waterfall(forest.ctx, 1190, 560, 80, 11);
  mist(forest.ctx, 640, 75, 0.95);
  for (let i = 0; i < 40; i += 1) {
    const x = random() * TILE;
    wrapped(x, (px) => pine(forest.ctx, px, 735 + random() * 25, 70 + random() * 50, "#355f4c"));
  }

  forest.ctx.fillStyle = "#355f4c";
  forest.ctx.fillRect(0, 742, TILE, Math.max(0, bottom - 742));

  return {
    top,
    bottom,
    sky: sky.canvas,
    layers: [
      { canvas: mountains.canvas, depth: 0.08 },
      { canvas: hills.canvas, depth: 0.18 },
      { canvas: forest.canvas, depth: 0.34 },
    ],
  };
}

function leaves(ctx: CanvasRenderingContext2D, x: number, y: number, count: number, spread: number, seed: number, sway: number) {
  const random = seeded(seed);
  const tones = ["#3f6b34", "#5b8a3c", "#77a447", "#94b955"];
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * spread;
    ellipse(
      ctx,
      x + Math.cos(angle) * distance + sway * random(),
      y + Math.sin(angle) * distance * 0.6,
      11 + random() * 6,
      5 + random() * 3,
      tones[Math.floor(random() * tones.length)],
      random() * Math.PI,
    );
  }
}

function flower(ctx: CanvasRenderingContext2D, x: number, y: number) {
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(angle) * 4, y + Math.sin(angle) * 4, 4, 3, "#fffaf0", angle);
  }
  ellipse(ctx, x, y, 2.6, 2.6, "#e9b33d");
}

function cliff(ctx: CanvasRenderingContext2D, platform: Platform, camera: number, origin: number, leftEdge: number, bottom: number) {
  const rawLeft = platform.x - camera + origin;
  const right = rawLeft + platform.width;
  // The starting platform reaches the edge of the screen, like a valley wall.
  const left = platform.x === 0 ? Math.min(rawLeft, leftEdge - 20) : rawLeft;
  if (right < leftEdge - 20) return;
  const random = seeded(Math.round(platform.x) + 7);

  const rock = ctx.createLinearGradient(0, DECK, 0, bottom);
  rock.addColorStop(0, "#8d8478");
  rock.addColorStop(0.55, "#6b6a63");
  rock.addColorStop(1, "#8fa89c");
  ctx.beginPath();
  ctx.moveTo(left, DECK);
  ctx.lineTo(right, DECK);
  for (let y = DECK + 34; y < bottom; y += 46) ctx.lineTo(right - 3 - random() * 9, y);
  ctx.lineTo(right - 6, bottom);
  ctx.lineTo(left + 6, bottom);
  for (let y = bottom - 40; y > DECK + 20; y -= 46) ctx.lineTo(left + 2 + random() * 9, y);
  ctx.closePath();
  ctx.fillStyle = rock;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const columns = Math.min(12, Math.ceil((right - left) / 30));
  for (let i = 0; i < columns * 5; i += 1) {
    const x = left + random() * (right - left);
    const y = DECK + 26 + random() * 200;
    ellipse(ctx, x, y, 12 + random() * 14, 8 + random() * 14, random() > 0.5 ? "rgba(255,244,214,0.13)" : "rgba(40,50,48,0.16)", random());
  }
  ctx.restore();

  // Moss cap with hanging tufts.
  ctx.fillStyle = "#7ea23c";
  ctx.fillRect(left, DECK, right - left, 15);
  for (let x = left + 6; x < right - 4; x += 11) ellipse(ctx, x, DECK + 14, 7, 5 + random() * 9, "#6d9137");
  ctx.fillStyle = "#c3d25a";
  ctx.fillRect(left, DECK, right - left, 5);
  for (let i = 0; i < 3; i += 1) flower(ctx, left + 8 + random() * Math.max(0, right - left - 16), DECK + 16 + random() * 20);
}

function marker(ctx: CanvasRenderingContext2D, centre: number, halfWidth: number) {
  ellipse(ctx, centre, DECK - 2, halfWidth * 3, 12, "rgba(255,224,110,0.35)");
  ctx.fillStyle = "#f2bd3b";
  ctx.fillRect(centre - halfWidth, DECK - 6, halfWidth * 2, 9);
  ctx.fillStyle = "#ffe9a3";
  ctx.fillRect(centre - halfWidth, DECK - 6, halfWidth * 2, 3);
}

function bridge(ctx: CanvasRenderingContext2D, x: number, length: number, angle: number) {
  ctx.save();
  ctx.translate(x, DECK - 3);
  ctx.rotate(angle);
  // Drawn upward from the hinge; rotating by angle lays it to the right.
  ctx.fillStyle = "#6f4a24";
  ctx.fillRect(-4.5, -length, 9, length);
  ctx.fillStyle = "#b07b3c";
  ctx.fillRect(-3, -length, 6, length);
  ctx.fillStyle = "#d8a864";
  ctx.fillRect(-3, -length, 2, length);
  ctx.restore();
  ellipse(ctx, x, DECK - 3, 8, 8, "#c99a4e");
  ellipse(ctx, x, DECK - 3, 3.5, 3.5, "#6f4a24");
}

type HeroPose = "stand" | "walk" | "brace" | "fall";

/** The explorer. Built from parts so each one can move on its own. */
function hero(ctx: CanvasRenderingContext2D, x: number, y: number, pose: HeroPose, time: number, reducedMotion: boolean) {
  const stride = pose === "walk" ? Math.sin(time * 13) : 0;
  const bob = pose === "walk" ? Math.abs(Math.cos(time * 13)) * 2 : reducedMotion ? 0 : Math.sin(time * 2.4) * 0.8;
  ctx.save();
  ctx.translate(x, y - 3);
  if (pose === "fall") ctx.rotate(reducedMotion ? 0.2 : Math.sin(time * 6) * 0.25 + 0.2);

  const leg = (offset: number, swing: number) => {
    ctx.save();
    ctx.translate(offset, -13);
    ctx.rotate(swing * 0.55);
    ctx.fillStyle = "#59452f";
    ctx.fillRect(-3.5, 0, 7, 9);
    ellipse(ctx, 1.5, 11, 6, 3.6, "#3f2e1f");
    ctx.restore();
  };
  leg(-4.5, stride);
  leg(4.5, -stride);

  ctx.translate(0, -bob + (pose === "brace" ? 1.5 : 0));
  // Backpack and bed roll.
  ellipse(ctx, -11, -23, 8, 11, "#7a5531");
  ellipse(ctx, -13, -33, 7, 5, "#c29560");
  ellipse(ctx, -13, -33, 3, 2.2, "#7a5531");
  // Coat.
  path(ctx, [[-9, -31], [9, -31], [12, -11], [-12, -11]], "#66703f");
  ctx.fillStyle = "#d9b77d";
  ctx.fillRect(-3, -30, 8, 18);
  ctx.fillStyle = "#59452f";
  ctx.fillRect(-12, -18, 24, 3.5);
  // Arm.
  ctx.save();
  ctx.translate(2, -27);
  ctx.rotate(pose === "fall" ? -2.4 : pose === "brace" ? -0.9 : -stride * 0.6);
  ellipse(ctx, 0, 7, 3.6, 8, "#55613a");
  ellipse(ctx, 0, 15, 3.2, 3.2, "#e9b483");
  ctx.restore();
  // Hood, face and scarf.
  ellipse(ctx, -1, -45, 16, 15, "#2f6b55");
  path(ctx, [[-12, -53], [-19, -41], [-9, -40]], "#2f6b55");
  ellipse(ctx, 3, -43, 11, 11, "#f1c092");
  ellipse(ctx, 1, -54, 12, 5, "#2f6b55");
  ellipse(ctx, -7, -54, 2.4, 5, "#cfd66a", 0.7);
  if (pose === "fall") {
    ellipse(ctx, 4, -45, 2, 2.6, "#33261c");
    ellipse(ctx, 10, -45, 2, 2.6, "#33261c");
    ellipse(ctx, 7, -38, 2, 2.6, "#7c3b2a");
  } else {
    ellipse(ctx, 4, -44, 1.7, 2.2, "#33261c");
    ellipse(ctx, 10, -44, 1.7, 2.2, "#33261c");
    ctx.beginPath();
    ctx.arc(7, -40, 2.8, 0.2, Math.PI - 0.2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#7c3b2a";
    ctx.stroke();
  }
  ellipse(ctx, 1, -31, 11, 4.5, "#c2502f");
  const flutter = reducedMotion ? 0 : Math.sin(time * 9) * (pose === "walk" || pose === "fall" ? 4 : 1);
  path(ctx, [[-6, -33], [-23, -34 + flutter], [-20, -27 + flutter], [-6, -28]], "#c2502f");
  ctx.restore();
}

export type FrameOptions = {
  ctx: CanvasRenderingContext2D;
  scenery: Scenery;
  model: BridgeModel;
  viewWidth: number;
  scale: number;
  time: number;
  particles: Particle[];
  reducedMotion: boolean;
};

export function drawFrame({ ctx, scenery, model, viewWidth, scale, time, particles, reducedMotion }: FrameOptions) {
  const origin = (viewWidth - WORLD.column) / 2;
  const sway = reducedMotion ? 0 : Math.sin(time * 1.3) * 3;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scenery.sky, 0, 0);
  for (const layer of scenery.layers) {
    const shift = -(((reducedMotion ? 0 : model.camera * layer.depth) % TILE) * scale);
    const width = layer.canvas.width;
    for (let x = shift - width; x < viewWidth * scale; x += width) {
      if (x + width > 0) ctx.drawImage(layer.canvas, Math.floor(x), 0);
    }
  }
  const { top, bottom } = scenery;
  ctx.setTransform(scale, 0, 0, scale, 0, top * scale);

  const [current, target] = model.platforms;
  for (const platform of [...model.passed, ...model.platforms]) {
    if (platform.x - model.camera + origin < viewWidth) cliff(ctx, platform, model.camera, origin, 0, bottom);
  }
  if (model.phase !== "shifting") {
    marker(ctx, target.x + target.width / 2 - model.camera + origin, perfectHalfWidth(model.score));
  }

  const hinge = current.x + current.width - model.camera + origin;
  if (model.bridge > 0) bridge(ctx, hinge, model.bridge, model.angle);

  const pose: HeroPose =
    model.phase === "walking" ? "walk" : model.phase === "growing" ? "brace" : model.phase === "falling" || model.phase === "over" ? "fall" : "stand";
  hero(ctx, model.heroX - model.camera + origin, DECK + model.heroDrop, pose, time, reducedMotion);

  for (const particle of particles) {
    ellipse(ctx, particle.x, particle.y, 3, 3, `rgba(255,226,120,${Math.max(0, particle.life)})`);
  }

  // Framing foliage: branch top left, flowering shrubs in the lower corners.
  ctx.save();
  ctx.translate(0, -top);
  ctx.beginPath();
  ctx.moveTo(-10, 150);
  ctx.quadraticCurveTo(55, 110, 62, -10);
  ctx.lineWidth = 17;
  ctx.strokeStyle = "#5d4228";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(40, 80);
  ctx.quadraticCurveTo(105, 52, 150, 22);
  ctx.lineWidth = 7;
  ctx.stroke();
  leaves(ctx, 18, 30, 60, 64, 3, sway);
  leaves(ctx, 120, 24, 34, 48, 5, sway);
  leaves(ctx, viewWidth - 6, 6, 40, 60, 11, -sway);
  ctx.restore();
  leaves(ctx, 4, bottom - 14, 55, 76, 17, sway);
  leaves(ctx, viewWidth - 6, bottom - 8, 55, 76, 19, -sway);
  flower(ctx, 36, bottom - 46);
  flower(ctx, 62, bottom - 20);
  flower(ctx, viewWidth - 44, bottom - 34);
}
