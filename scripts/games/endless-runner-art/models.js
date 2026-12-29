// Original low-poly models for Endless Runner, rendered to sprites offline.
// Runs in a browser page opened by render.mjs. Nothing here ships to players.
//
// One unit is one world pixel. Every gameplay sprite shares one camera angle and
// one light from the upper left, so characters and obstacles belong together.
import * as THREE from "three";

const SCALE = 2; // exported pixels per world pixel
const SUPERSAMPLE = 2;
const TILE = 1024;

const C = {
  fox: 0xf0762e, foxDark: 0x4a2418, cream: 0xfff1dc, vest: 0x14748a, vestDark: 0x0d5163, scarf: 0xffc83d,
  leather: 0x8a5230, leatherDark: 0x5c3420, bedroll: 0xd9483b, boot: 0x5a3524, ink: 0x1d1512,
  stone: 0x8b8f99, stoneDark: 0x666b78, wood: 0xb9763c, woodDark: 0x6e4223, bark: 0x7a4b2c, endGrain: 0xf0c98e,
  gold: 0xffc02e, goldDark: 0xd98a12, leafDark: 0x2f6b3f, bird: 0xb82e4c, birdDark: 0x7d1c38,
};

let seed = 1;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const between = (a, b) => a + (b - a) * rnd();

const mat = (color, options = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, flatShading: true, ...options });

function mesh(geometry, color, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], options) {
  const item = new THREE.Mesh(geometry, mat(color, options));
  item.position.set(...position);
  item.rotation.set(...rotation);
  item.scale.set(...scale);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}
const ball = (r, color, p, s, detail = 2, o) => mesh(new THREE.IcosahedronGeometry(r, detail), color, p, [0, 0, 0], s, o);
const box = (w, h, d, color, p, r, o) => mesh(new THREE.BoxGeometry(w, h, d), color, p, r, undefined, o);
const cone = (r, h, color, p, r3, sides = 6) => mesh(new THREE.ConeGeometry(r, h, sides), color, p, r3);
const tube = (r1, r2, h, color, p, r, sides = 8) => mesh(new THREE.CylinderGeometry(r1, r2, h, sides), color, p, r);
const group = (...items) => {
  const g = new THREE.Group();
  g.add(...items);
  return g;
};

/** Moves vertices a little so repeated shapes do not look manufactured. Shared corners move together. */
function roughen(item, amount) {
  const p = item.geometry.attributes.position;
  const moved = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 100) + 0).join(); // + 0 turns -0 into 0
    if (!moved.has(key)) moved.set(key, [between(-amount, amount), between(-amount, amount), between(-amount, amount)]);
    const [x, y, z] = moved.get(key);
    p.setXYZ(i, p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
  }
  item.geometry.computeVertexNormals();
  return item;
}

// ---- Rendering ---------------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0, 0);

/** Draws a scene so that world point (0,0,0) lands at (anchorX, anchorY) in a w x h frame. */
function shoot(content, { w, h, anchorX, anchorY, pitch = 0.2, reach = 260 }) {
  const scene = new THREE.Scene();
  scene.add(content);
  scene.add(new THREE.HemisphereLight(0xe4f4ff, 0x9a7c50, 1.75));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
  const centre = w / 2 - anchorX;
  sun.position.set(centre - 260, 420, 330);
  sun.target.position.set(centre, 40, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(w > 600 ? 4096 : 1024, w > 600 ? 4096 : 1024);
  const span = Math.max(reach, w * 0.75);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 1600 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  const camera = new THREE.OrthographicCamera(-anchorX, w - anchorX, anchorY, anchorY - h, -2000, 2000);
  camera.position.set(0, Math.sin(pitch) * 600, Math.cos(pitch) * 600);
  camera.lookAt(0, 0, 0);
  renderer.setSize(w * SCALE * SUPERSAMPLE, h * SCALE * SUPERSAMPLE, false);
  renderer.render(scene, camera);

  const out = document.createElement("canvas");
  out.width = w * SCALE;
  out.height = h * SCALE;
  const ctx = out.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
  scene.traverse((item) => {
    item.geometry?.dispose();
    item.material?.dispose?.();
  });
  sun.shadow.map?.dispose();
  return out;
}

/** A thin dark edge keeps gameplay objects readable on any background. */
function outline(canvas, width = 3, colour = "#2a1a14") {
  const edge = document.createElement("canvas");
  edge.width = canvas.width;
  edge.height = canvas.height;
  const e = edge.getContext("2d");
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    e.drawImage(canvas, Math.cos(a) * width, Math.sin(a) * width);
  }
  e.globalCompositeOperation = "source-in";
  e.fillStyle = colour;
  e.fillRect(0, 0, edge.width, edge.height);
  e.globalCompositeOperation = "source-over";
  e.drawImage(canvas, 0, 0);
  return edge;
}

/** Mixes a layer towards the sky colour to push it back. */
function haze(canvas, colour, top, bottom = top) {
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, `rgba(${colour},${top})`);
  g.addColorStop(1, `rgba(${colour},${bottom})`);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

// ---- Hero: an original fox explorer --------------------------------------------

const DEG = Math.PI / 180;
const THIGH = 15;
const SHIN = 14;

function limb(length1, length2, r, colour1, colour2, end) {
  const lower = group(tube(r * 0.9, r * 0.75, length2, colour2, [0, -length2 / 2, 0]), ball(r * 0.95, colour2, [0, 0, 0], undefined, 1), end);
  lower.position.y = -length1;
  const upper = group(tube(r * 1.15, r * 0.95, length1, colour1, [0, -length1 / 2, 0]), ball(r * 1.15, colour1, [0, 0, 0], undefined, 1), lower);
  return { upper, lower };
}

function buildHero() {
  const boot = () => group(box(13, 6, 8.5, C.boot, [3, -SHIN - 1, 0]), box(14, 2, 9, C.ink, [3, -SHIN - 4, 0]));
  const paw = () => ball(3.6, C.foxDark, [0, -10, 0], undefined, 1);
  const legL = limb(THIGH, SHIN, 4.6, C.vestDark, C.foxDark, boot());
  const legR = limb(THIGH, SHIN, 4.6, C.vestDark, C.foxDark, boot());
  legL.upper.position.set(0, 0, 5.5);
  legR.upper.position.set(0, 0, -5.5);

  const armL = limb(10, 9, 3.3, C.vest, C.fox, paw());
  const armR = limb(10, 9, 3.3, C.vest, C.fox, paw());
  armL.upper.position.set(1, 19, 11);
  armR.upper.position.set(1, 19, -11);

  // Head
  const eye = (z) => group(ball(2.7, C.ink, [11.5, 2.5, z], [0.7, 1.15, 0.8]), ball(0.9, 0xffffff, [13.2, 3.9, z + 0.5], undefined, 1));
  const ear = (z) =>
    group(cone(5.6, 15, C.fox, [-1, 17, z], [z > 0 ? 0.2 : -0.2, 0, 0.12], 5), cone(3, 7, C.foxDark, [-1.6, 22, z * 1.2], [z > 0 ? 0.2 : -0.2, 0, 0.12], 5));
  const earL = ear(7.5);
  const earR = ear(-7.5);
  const head = group(
    ball(14, C.fox, [0, 2, 0], [1.02, 0.94, 1.02]),
    ball(8.4, C.cream, [7.5, -3.4, 5.4], [0.9, 0.76, 0.85]),
    ball(8.4, C.cream, [7.5, -3.4, -5.4], [0.9, 0.76, 0.85]),
    mesh(new THREE.ConeGeometry(6, 13, 8), C.cream, [16, -3.2, 0], [0, 0, -Math.PI / 2]),
    ball(2.5, C.ink, [22, -2.4, 0], undefined, 1),
    eye(6.6), eye(-6.6), earL, earR,
  );
  head.position.set(2, 35, 0);

  // Tail: overlapping balls along a curve
  const tail = new THREE.Group();
  const tailParts = [];
  for (let i = 0; i < 7; i += 1) {
    const r = [4, 5.6, 7.2, 8.4, 8.2, 6.4, 3.6][i];
    const part = ball(r, i >= 5 ? C.cream : C.fox, [0, 0, 0], [1.15, 1, 1]);
    tailParts.push(part);
    tail.add(part);
  }
  tail.position.set(-7, 3, 0);

  const torso = group(
    tube(9.5, 11.5, 24, C.vest, [0, 11, 0], undefined, 10),
    ball(10, C.fox, [0, 0, 0], [1.05, 0.7, 1.05]),
    box(4, 16, 9, C.cream, [9, 10, 0]),
    tube(11.2, 11.2, 4, C.leatherDark, [0, 2, 0], undefined, 10),
    mesh(new THREE.TorusGeometry(9, 3.6, 6, 12), C.scarf, [1, 23, 0], [Math.PI / 2, 0, 0]),
    // Backpack and bedroll give a silhouette of their own.
    box(12, 19, 18, C.leather, [-15, 12, 0]), box(3, 9, 12, C.leatherDark, [-22, 8, 0]), box(13, 3, 19, C.leatherDark, [-15, 16, 0]),
    tube(4.6, 4.6, 24, C.bedroll, [-14, 25, 0], [Math.PI / 2, 0, 0], 9),
    armL.upper, armR.upper, head, tail,
  );
  const scarfTail = group(box(14, 5, 2.4, C.scarf, [-7, 0, 0]), box(7, 4, 2.2, C.goldDark, [-15, -1, 0]));
  scarfTail.position.set(-5, 23, 8.5);
  torso.add(scarfTail);

  const hips = group(torso, legL.upper, legR.upper);
  const root = group(hips);
  root.rotation.y = -0.42; // three-quarter view, facing right
  return { root, hips, torso, head, legL, legR, armL, armR, tail, tailParts, earL, earR, scarfTail };
}

/** Angles in degrees. Positive swings a limb forwards. `height` null means "stand on the lowest foot". */
function poseHero(rig, pose) {
  const p = {
    lean: 0, roll: 0, height: null, lift: 0, hipL: 0, kneeL: 0, hipR: 0, kneeR: 0,
    armL: 0, elbowL: 20, armR: 0, elbowR: 20, head: 0, tail: 0, tailCurl: 1, ears: 0, scarf: 0, ...pose,
  };
  rig.legL.upper.rotation.z = p.hipL * DEG;
  rig.legL.lower.rotation.z = p.kneeL * DEG;
  rig.legR.upper.rotation.z = p.hipR * DEG;
  rig.legR.lower.rotation.z = p.kneeR * DEG;
  rig.armL.upper.rotation.z = p.armL * DEG;
  rig.armL.lower.rotation.z = p.elbowL * DEG;
  rig.armR.upper.rotation.z = p.armR * DEG;
  rig.armR.lower.rotation.z = p.elbowR * DEG;
  rig.torso.rotation.z = -p.lean * DEG;
  rig.hips.rotation.z = -p.roll * DEG;
  rig.head.rotation.z = (p.lean * 0.7 + p.head) * DEG;
  rig.earL.rotation.z = rig.earR.rotation.z = p.ears * DEG;
  rig.scarfTail.rotation.z = -p.scarf * DEG;
  let x = 0;
  let y = 0;
  rig.tailParts.forEach((part, i) => {
    part.position.set(x, y, 0);
    const a = (190 + p.tail - i * 11 * p.tailCurl) * DEG;
    x += Math.cos(a) * 6.6;
    y += Math.sin(a) * 6.6;
  });
  rig.hips.position.y = 0;
  let lowest = 0;
  if (p.height === null) {
    rig.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    lowest = Math.min(...[rig.legL.lower, rig.legR.lower].map((leg) => bounds.setFromObject(leg, true).min.y));
  }
  rig.hips.position.y = (p.height ?? -lowest) + p.lift;
}

/** Smooth periodic interpolation through [phase, value] points. */
function cycle(points, phase) {
  const p = ((phase % 1) + 1) % 1;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, va] = points[i];
    const [b, vb] = points[i + 1];
    if (p >= a && p <= b) {
      const t = (p - a) / (b - a);
      return va + (vb - va) * t * t * (3 - 2 * t);
    }
  }
  return points[0][1];
}
const HIP = [[0, 40], [0.15, 20], [0.3, -8], [0.42, -36], [0.55, -30], [0.75, 30], [0.88, 52], [1, 40]];
const KNEE = [[0, -14], [0.15, -30], [0.3, -20], [0.42, -12], [0.55, -78], [0.7, -112], [0.85, -58], [1, -14]];

function runPose(phase) {
  const swing = Math.sin(phase * Math.PI * 2);
  const flight = Math.max(0, Math.cos(phase * Math.PI * 4 + 0.35));
  return {
    lean: 15, hipL: cycle(HIP, phase), kneeL: cycle(KNEE, phase), hipR: cycle(HIP, phase + 0.5), kneeR: cycle(KNEE, phase + 0.5),
    armL: -8 - 52 * Math.cos(phase * Math.PI * 2), elbowL: 82, armR: -8 + 52 * Math.cos(phase * Math.PI * 2), elbowR: 82,
    lift: flight * 4.5, tail: 8 + swing * 9, tailCurl: 0.75, head: -3 + swing * 2, ears: 12, scarf: 8 + swing * 14,
  };
}

function heroFrames() {
  const frames = [];
  const add = (name, count, make) => {
    for (let i = 0; i < count; i += 1) frames.push([`hero-${name}-${i}`, make(count === 1 ? 0 : i / (count - 1), i / count)]);
  };
  const mix = (a, b, t) => {
    const out = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[key] === null || b[key] === null) {
        out[key] = null; // stand on the lowest foot
        continue;
      }
      const va = a[key] ?? 0;
      const vb = b[key] ?? 0;
      out[key] = va + (vb - va) * t;
    }
    return out;
  };
  add("idle", 6, (_, loop) => {
    const s = Math.sin(loop * Math.PI * 2);
    return { hipL: 7, kneeL: -9 - s * 2, hipR: -5, kneeR: -5 - s * 2, armL: 6 + s * 4, armR: -6 - s * 4, elbowL: 26, elbowR: 26, lean: 2 + s, tail: -6 + s * 10, head: s * 2, scarf: s * 6 };
  });
  add("run", 12, (_, loop) => runPose(loop));

  const push = { lean: 10, height: 33, hipL: 62, kneeL: -78, hipR: -34, kneeR: -8, armL: -40, elbowL: 40, armR: 95, elbowR: 40, tail: -26, ears: 18, scarf: -20 };
  const rise = { lean: 6, height: 33, hipL: 80, kneeL: -92, hipR: -26, kneeR: -40, armL: 40, elbowL: 50, armR: 140, elbowR: 25, tail: -34, ears: 24, scarf: -34 };
  const apex = { lean: 12, height: 33, hipL: 72, kneeL: -98, hipR: 12, kneeR: -88, armL: 70, elbowL: 35, armR: 105, elbowR: 25, tail: 2, ears: 4, scarf: 6 };
  add("jump", 4, (t) => (t < 0.5 ? mix(push, rise, t * 2) : mix(rise, apex, t * 2 - 1)));
  const reach = { lean: 4, height: 33, hipL: 34, kneeL: -26, hipR: -6, kneeR: -22, armL: 118, elbowL: 22, armR: -96, elbowR: -10, tail: 44, ears: -26, scarf: 44 };
  add("fall", 3, (t) => mix(apex, reach, 0.35 + t * 0.65));
  const crouch = { lean: 26, height: null, hipL: 58, kneeL: -88, hipR: 34, kneeR: -92, armL: -46, elbowL: 24, armR: 40, elbowR: 40, tail: 26, ears: 16, scarf: 22 };
  add("land", 3, (t) => mix(crouch, { ...runPose(0.12), height: null }, t));
  const dive = { lean: 30, height: 34, hipL: 92, kneeL: -120, hipR: 76, kneeR: -124, armL: 168, elbowL: 8, armR: 160, elbowR: 8, tail: 62, tailCurl: 0.3, ears: -40, scarf: 66 };
  add("drop", 2, (t) => ({ ...dive, hipL: 92 - t * 8, armL: 168 - t * 10, tail: 62 - t * 10 }));

  // Feet-first slide: the whole body leans back and stays under the slide hitbox.
  const slide = { roll: -80, height: 15, hipL: 6, kneeL: -6, hipR: 44, kneeR: -84, armL: -118, elbowL: 10, armR: 24, elbowR: 40, head: -52, tail: -72, tailCurl: -0.35, ears: 40, scarf: -40 };
  add("slide", 4, (t, loop) => ({ ...slide, roll: -62 - Math.min(1, t * 3) * 18, height: 17 - Math.min(1, t * 3) * 2, tail: -72 + Math.sin(loop * 9) * 6, scarf: -40 + Math.sin(loop * 9) * 14 }));

  const hurt = { lean: -24, height: null, hipL: 40, kneeL: -30, hipR: -16, kneeR: -40, armL: 120, elbowL: 40, armR: 98, elbowR: 50, head: 16, tail: -30, ears: 44, scarf: -30 };
  add("hurt", 3, (t) => mix(hurt, { ...hurt, lean: -8, armL: 70, armR: 50, head: 6 }, t));
  const sit = { roll: 0, lean: -10, height: 13, hipL: 84, kneeL: -14, hipR: 72, kneeR: -4, armL: -44, elbowL: 12, armR: 26, elbowR: 30, head: 14, tail: -14, tailCurl: 0.5, ears: 30, scarf: 6 };
  add("over", 5, (t) => (t < 0.6 ? mix({ ...hurt, height: 35 }, sit, t / 0.6) : { ...sit, head: 14 + (t - 0.6) * 24, ears: 30 + (t - 0.6) * 30 }));

  const rig = buildHero();
  return frames.map(([name, pose]) => {
    poseHero(rig, pose);
    // Drawn from a clone, because each shot disposes of what it drew.
    const view = { w: 170, h: 150, anchorX: 88, anchorY: 128 };
    return { name, canvas: outline(shoot(rig.root.clone(true), view)), ...view };
  });
}

// ---- Obstacles, token and particles ---------------------------------------------

function rock(variant) {
  seed = 40 + variant * 13;
  const main = roughen(ball(24, C.stone, [0, 13, 0], [1.02, variant ? 1.02 : 0.95, 0.85], 1), 2.6);
  const g = group(main, roughen(ball(11, C.stoneDark, [variant ? -17 : 18, 6, 9], [1, 0.9, 1], 1), 1.4), roughen(ball(7, C.stone, [variant ? 19 : -20, 4, 10], undefined, 1), 1));
  g.add(ball(6, C.leafDark, [variant ? 8 : -8, 32, 6], [1.7, 0.4, 1.2], 1));
  return g;
}

function crate(variant) {
  const g = new THREE.Group();
  const s = 44;
  g.add(box(s, s, s, C.wood, [0, s / 2, 0]));
  for (const y of [3, s - 3]) g.add(box(s + 4, 7, s + 4, C.woodDark, [0, y, 0]));
  for (const x of [-1, 1]) g.add(box(7, s, 5, C.woodDark, [x * (s / 2 - 3), s / 2, s / 2]));
  for (const x of [-9, 0, 9]) g.add(box(0.8, s - 12, 1, C.leatherDark, [x, s / 2, s / 2 + 0.3]));
  if (variant) g.add(box(7, 48, 3, C.woodDark, [0, s / 2, s / 2 + 1], [0, 0, 0.78]));
  else g.add(box(30, 7, 3, C.woodDark, [0, s / 2, s / 2 + 1]));
  g.rotation.y = -0.3;
  return g;
}

function spikes(variant) {
  seed = 90 + variant * 7;
  const g = group(tube(5, 5, 62, C.woodDark, [0, 6, 6], [0, 0, Math.PI / 2], 7));
  for (let i = 0; i < 5; i += 1) {
    const stake = group(tube(4, 4.6, 20, C.wood, [0, 9, 0], undefined, 6), cone(4.4, 15, C.cream, [0, 26, 0], undefined, 6), tube(4.7, 4.7, 3, C.bedroll, [0, 15, 0], undefined, 6));
    stake.position.set(-24 + i * 12, 0, i % 2 ? 4 : -3);
    stake.rotation.z = between(-0.2, 0.2) + (variant ? -0.08 : 0.08);
    g.add(stake);
  }
  return g;
}

function log(variant) {
  const g = group(
    tube(16, 16, 60, C.bark, [0, 16, 0], [0, 0, Math.PI / 2], 10),
    tube(13.2, 13.2, 1.6, C.endGrain, [30.2, 16, 0], [0, 0, Math.PI / 2], 14),
    tube(8.6, 8.6, 1, C.wood, [31, 16, 0], [0, 0, Math.PI / 2], 14),
    tube(5, 5, 1, C.endGrain, [31.6, 16, 0], [0, 0, Math.PI / 2], 12),
  );
  for (let i = 0; i < 4; i += 1) g.add(box(between(20, 36), 1.6, 2, C.leatherDark, [between(-12, 8), 9 + i * 5, 15.4 - Math.abs(i - 1.5) * 1.6]));
  g.add(variant ? tube(4, 5, 14, C.bark, [-10, 35, 2], [0, 0, 0.35], 7) : ball(8, C.leafDark, [-10, 31, 4], [1.6, 0.45, 1], 1));
  g.rotation.y = -0.5;
  return g;
}

function bird(phase) {
  const flap = Math.sin(phase * Math.PI * 2);
  const wing = (side) => {
    const g = group(
      mesh(new THREE.ConeGeometry(10, 30, 4), C.birdDark, [2, 0, side * 15], [side * Math.PI / 2, 0, 0], [1, 1, 0.22]),
      mesh(new THREE.ConeGeometry(6, 18, 4), C.scarf, [5, -0.6, side * 13], [side * Math.PI / 2, 0, 0], [1, 1, 0.22]),
    );
    g.position.set(2, 5, side * 5);
    g.rotation.x = -side * flap * 0.95;
    return g;
  };
  const g = group(
    ball(15, C.bird, [0, 0, 0], [1.25, 0.95, 0.95]), ball(10, C.cream, [-5, -5, 0], [1.2, 0.8, 0.9]), ball(10, C.bird, [-15, 7, 0]),
    cone(4.4, 13, C.scarf, [-28, 5, 0], [0, 0, Math.PI / 2]), ball(3.4, 0xffffff, [-20, 10, 6]), ball(1.9, C.ink, [-22.4, 10, 7.6], undefined, 1),
    box(6, 2, 2, C.ink, [-20, 13.6, 7], [0, 0, 0.45]), cone(7, 20, C.birdDark, [23, 3, 0], [0, 0, -Math.PI / 2 + 0.25], 4), wing(1), wing(-1),
  );
  g.rotation.y = 0.35;
  g.position.y = -flap * 2.5;
  return g;
}

function branch(variant) {
  seed = 210 + variant * 31;
  // Hangs from off screen. The leaves are autumn red so it never reads as scenery.
  const g = group(
    tube(8, 9, 62, C.bark, [0, 57, 0], [0, 0, Math.PI / 2 + (variant ? 0.07 : -0.07)], 9),
    tube(7, 7, 1.5, C.endGrain, [31.5, variant ? 59 : 55, 0], [0, 0, Math.PI / 2], 12),
    tube(2.2, 2.2, 330, C.woodDark, [-18, 222, 0], undefined, 5), tube(2.2, 2.2, 330, C.woodDark, [18, 222, 0], undefined, 5),
  );
  const leaf = [0xd9552b, 0xc23f2f, 0xe88a2e];
  for (let i = 0; i < 150; i += 1) {
    // Thick at the bottom, thinning towards the top of the screen.
    const y = 48 + 322 * Math.pow(rnd(), 1.5);
    const spread = y < 90 ? 30 : 25;
    g.add(mesh(new THREE.OctahedronGeometry(between(6.5, 10), 0), leaf[i % 3], [between(-spread, spread), y, between(-10, 14)], [between(-0.5, 0.5), rnd() * 3, between(-1.1, 1.1)], [0.75, 1.25, 0.4]));
  }
  return g;
}

function token(turn) {
  const face = (side) => group(
    mesh(new THREE.OctahedronGeometry(7.2, 1), 0xfff3b8, [0.6, 0.6, side * 2.2], [0, 0, -0.6], [0.62, 1.12, 0.22]),
    box(1.3, 12, 1, C.goldDark, [-0.6, -1, side * 3.8], [0, 0, -0.6]),
  );
  const g = group(tube(12.5, 12.5, 4, C.gold, [0, 0, 0], [Math.PI / 2, 0, 0], 20), mesh(new THREE.TorusGeometry(11.4, 1.9, 6, 20), C.goldDark), face(1), face(-1));
  g.traverse((item) => item.material && Object.assign(item.material, { roughness: 0.5, emissive: new THREE.Color(0x5a3500) }));
  g.rotation.y = turn * Math.PI;
  return g;
}

function paint(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w * SCALE;
  canvas.height = h * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  draw(ctx);
  return { canvas, w, h, anchorX: w / 2, anchorY: h / 2 };
}

function propFrames() {
  const out = [];
  const add = (name, content, view) => out.push({ name, canvas: outline(shoot(content, view), view.edge ?? 3), ...view });
  const ground = { w: 100, h: 84, anchorX: 50, anchorY: 72 };
  for (const variant of [0, 1]) {
    add(`rock-${variant}`, rock(variant), ground);
    add(`crate-${variant}`, crate(variant), ground);
    add(`spikes-${variant}`, spikes(variant), ground);
    add(`log-${variant}`, log(variant), ground);
    add(`branch-${variant}`, branch(variant), { w: 100, h: 380, anchorX: 50, anchorY: 380, pitch: 0.05 });
  }
  for (let i = 0; i < 6; i += 1) add(`bird-${i}`, bird(i / 6), { w: 90, h: 90, anchorX: 45, anchorY: 45 });
  for (let i = 0; i < 8; i += 1) add(`token-${i}`, token(i / 8), { w: 34, h: 34, anchorX: 17, anchorY: 17, pitch: 0.08, edge: 2 });
  out.push({ name: "shadow", ...paint(80, 20, (c) => {
    c.scale(1, 0.25);
    const g = c.createRadialGradient(40, 40, 4, 40, 40, 38);
    g.addColorStop(0, "rgba(40,24,14,0.62)");
    g.addColorStop(0.55, "rgba(40,24,14,0.36)");
    g.addColorStop(1, "rgba(40,24,14,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 80, 80);
  }) });
  out.push({ name: "dust", ...paint(20, 20, (c) => {
    const g = c.createRadialGradient(10, 10, 1, 10, 10, 9);
    g.addColorStop(0, "rgba(255,240,210,0.95)");
    g.addColorStop(0.6, "rgba(240,214,170,0.6)");
    g.addColorStop(1, "rgba(240,214,170,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 20, 20);
  }) });
  out.push({ name: "spark", ...paint(18, 18, (c) => {
    c.translate(9, 9);
    c.fillStyle = "#fffbe6";
    c.beginPath();
    for (let i = 0; i < 8; i += 1) c.lineTo(Math.cos((i * Math.PI) / 4) * (i % 2 ? 2.6 : 8.4), Math.sin((i * Math.PI) / 4) * (i % 2 ? 2.6 : 8.4));
    c.fill();
  }) });
  out.push({ name: "shield", ...paint(120, 120, (c) => {
    const g = c.createRadialGradient(60, 60, 34, 60, 60, 57);
    g.addColorStop(0, "rgba(160,236,255,0)");
    g.addColorStop(0.82, "rgba(150,232,255,0.28)");
    g.addColorStop(0.94, "rgba(235,252,255,0.9)");
    g.addColorStop(1, "rgba(150,232,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 120, 120);
  }) });
  return out;
}

// ---- Scenery ----------------------------------------------------------------------

/** Repeats objects one tile to each side, so the strip joins without a seam. */
function tiled(build) {
  const g = new THREE.Group();
  for (const shift of [-1, 0, 1]) {
    const copy = build();
    copy.position.x = shift * TILE;
    g.add(copy);
  }
  return g;
}

/** A ridge whose height repeats every tile. */
function ridge(colour, base, waves, z, depth = 60) {
  const shape = new THREE.Shape();
  const steps = 48;
  shape.moveTo(0, -80);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    shape.lineTo(t * TILE, base + waves.reduce((sum, [amp, freq, offset]) => sum + amp * Math.sin((t * freq + offset) * Math.PI * 2), 0));
  }
  shape.lineTo(TILE, -80);
  return mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), colour, [0, 0, z]);
}
const ridgeHeight = (x, base, waves) => base + waves.reduce((sum, [amp, freq, offset]) => sum + amp * Math.sin(((x / TILE) * freq + offset) * Math.PI * 2), 0);

function conifer(size, colour) {
  const g = group(tube(size * 0.07, size * 0.09, size * 0.3, C.bark, [0, size * 0.12, 0], undefined, 6));
  for (let i = 0; i < 4; i += 1) g.add(roughen(cone(size * (0.3 - i * 0.055), size * 0.36, colour, [0, size * (0.34 + i * 0.19), 0], [0, i, 0], 8), size * 0.012));
  return g;
}
function roundTree(size, colour) {
  const g = group(tube(size * 0.05, size * 0.085, size * 0.55, C.bark, [0, size * 0.27, 0], undefined, 7));
  for (const [x, y, z, r] of [[0, 0.72, 0, 0.26], [-0.17, 0.6, 0.06, 0.19], [0.18, 0.62, 0.05, 0.2], [0.04, 0.88, 0, 0.17]]) {
    g.add(roughen(ball(size * r, colour, [x * size, y * size, z * size], undefined, 1), size * 0.018));
  }
  return g;
}
function bush(size, colour) {
  const g = new THREE.Group();
  for (const [x, r] of [[-0.5, 0.42], [0, 0.58], [0.5, 0.4]]) g.add(roughen(ball(size * r, colour, [x * size, size * r * 0.55, 0], undefined, 1), size * 0.04));
  return g;
}

const HAZE = "205,232,226";

function skyLayer() {
  const { canvas } = paint(TILE, 450, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 400);
    g.addColorStop(0, "#6fc0e0");
    g.addColorStop(0.5, "#b4e0e6");
    g.addColorStop(0.85, "#fbeed2");
    g.addColorStop(1, "#fbe6bd");
    c.fillStyle = g;
    c.fillRect(0, 0, TILE, 450);
  });
  seed = 300;
  const clouds = shoot(tiled(() => {
    seed = 300;
    const g = new THREE.Group();
    for (const [x, y, s] of [[130, 330, 1], [410, 375, 0.7], [640, 300, 1.15], [890, 360, 0.85]]) {
      for (let i = 0; i < 7; i += 1) g.add(roughen(ball(between(16, 30) * s, 0xffffff, [x + (i - 3) * 24 * s, y + between(-4, 12) * s, between(-10, 10)], [1.3, 0.62, 1], 1), 1.5));
    }
    return g;
  }), { w: TILE, h: 450, anchorX: 0, anchorY: 450, pitch: 0 });
  const c = canvas.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 0.8;
  c.drawImage(haze(clouds, "255,250,238", 0.45), 0, 0);
  return { name: "sky", canvas };
}

function farLayer() {
  const waves = [[16, 2, 0.1], [9, 5, 0.4]];
  const canvas = shoot(tiled(() => {
    seed = 510;
    const g = group(ridge(0x7fae8e, 62, waves, -40));
    for (const [x, h, r] of [[90, 168, 120], [265, 128, 105], [470, 196, 140], [690, 140, 115], [880, 178, 130]]) {
      g.add(roughen(cone(r, h, 0x7e9db0, [x, h / 2 + 10, -260], [0, x, 0], 7), 7));
      g.add(cone(r * 0.27, h * 0.27, 0xffffff, [x, h * 0.88 + 11, -258], [0, x, 0], 7));
    }
    for (let i = 0; i < 34; i += 1) {
      const x = (i / 34) * TILE + between(-8, 8);
      const tree = conifer(between(26, 42), 0x5c9478);
      tree.position.set(x, ridgeHeight(x, 58, waves), 30);
      g.add(tree);
    }
    return g;
  }), { w: TILE, h: 230, anchorX: 0, anchorY: 215, pitch: 0 });
  return { name: "far", canvas: haze(canvas, HAZE, 0.34, 0.6) };
}

function midLayer() {
  const waves = [[14, 1, 0.3], [8, 3, 0.7]];
  const canvas = shoot(tiled(() => {
    seed = 620;
    const g = group(ridge(0x6fae62, 40, waves, -40));
    for (let i = 0; i < 24; i += 1) {
      const x = (i / 24) * TILE + between(-14, 14);
      const tree = rnd() < 0.6 ? conifer(between(80, 132), [0x3f8f63, 0x4b9c62, 0x358064][i % 3]) : roundTree(between(76, 108), [0x7cb84f, 0x5fa653][i % 2]);
      tree.position.set(x, ridgeHeight(x, 32, waves), between(24, 60));
      g.add(tree);
    }
    return g;
  }), { w: TILE, h: 210, anchorX: 0, anchorY: 195, pitch: 0 });
  return { name: "mid", canvas: haze(canvas, HAZE, 0.2, 0.42) };
}

function nearLayer() {
  const canvas = shoot(tiled(() => {
    seed = 730;
    const g = new THREE.Group();
    for (const [x, size, kind] of [[70, 236, 0], [300, 190, 1], [560, 256, 0], [745, 176, 1], [930, 210, 0]]) {
      const tree = kind ? conifer(size, 0x3c8a5c) : roundTree(size, 0x68aa4c);
      tree.position.set(x, -6, -20);
      g.add(tree);
    }
    for (let i = 0; i < 17; i += 1) {
      const shrub = bush(between(26, 44), [0x5da34c, 0x4a9353, 0x74b352][i % 3]);
      shrub.position.set((i / 17) * TILE + between(-16, 16), -8, 30);
      g.add(shrub);
    }
    return g;
  }), { w: TILE, h: 290, anchorX: 0, anchorY: 274, pitch: 0 });
  return { name: "near", canvas: haze(canvas, HAZE, 0.18, 0.32) };
}

function groundLayer() {
  const canvas = shoot(tiled(() => {
    seed = 840;
    const g = group(
      box(TILE, 90, 100, 0x9c6a3f, [TILE / 2, -45.5, 8]),
      box(TILE, 3, 74, 0xe9c78d, [TILE / 2, -1, 8]),
      box(TILE, 5, 16, 0x7fbf4d, [TILE / 2, 0, -42]),
      box(TILE, 9, 12, 0x6fb046, [TILE / 2, -2, 54]),
    );
    for (let i = 0; i < 46; i += 1) g.add(roughen(ball(between(1.6, 4), [0xcba36b, 0xf5dcae, 0xb9925f][i % 3], [rnd() * TILE, 0.6, between(-28, 44)], [1.3, 0.5, 1], 0), 0.4));
    for (let i = 0; i < 26; i += 1) g.add(roughen(ball(between(5, 12), [0x7d5231, 0xb98a58, 0x8b8f99][i % 3], [rnd() * TILE, between(-52, -16), 57], [1.2, 0.9, 0.5], 0), 1));
    for (let i = 0; i < 70; i += 1) {
      const front = i % 2 === 0;
      const x = (i / 70) * TILE + between(-5, 5);
      for (let b = 0; b < 3; b += 1) g.add(cone(1.9, between(7, front ? 12 : 15), [0x8fcf58, 0x6bae43, 0xa5d968][b], [x + b * 3 - 3, front ? 3 : 6, front ? 58 : -44], [0, 0, between(-0.35, 0.35)], 4));
    }
    return g;
  }), { w: TILE, h: 112, anchorX: 0, anchorY: 34, pitch: 0.42 });
  return { name: "ground", canvas };
}

// ---- Export -------------------------------------------------------------------------

function trim(canvas) {
  const { width, height } = canvas;
  const data = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (data[(y * width + x) * 4 + 3] > 3) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function pack(frames, width = 2048, gap = 4) {
  const items = frames.map((frame) => ({ ...frame, box: trim(frame.canvas) })).sort((a, b) => b.box.h - a.box.h);
  let [x, y, row] = [gap, gap, 0];
  for (const item of items) {
    if (x + item.box.w + gap > width) {
      x = gap;
      y += row + gap;
      row = 0;
    }
    Object.assign(item, { px: x, py: y });
    x += item.box.w + gap;
    row = Math.max(row, item.box.h);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.ceil((y + row + gap) / 4) * 4;
  const ctx = canvas.getContext("2d");
  const data = { frames: {}, meta: { scale: String(SCALE), size: { w: width, h: canvas.height } } };
  for (const { name, box: b, px, py, canvas: source, anchorX, anchorY } of items) {
    ctx.drawImage(source, b.x, b.y, b.w, b.h, px, py, b.w, b.h);
    data.frames[name] = {
      frame: { x: px, y: py, w: b.w, h: b.h }, rotated: false, trimmed: true,
      spriteSourceSize: b, sourceSize: { w: source.width, h: source.height },
      anchor: { x: (anchorX * SCALE) / source.width, y: (anchorY * SCALE) / source.height },
    };
  }
  return { canvas, data };
}

const encode = (canvas, quality) => canvas.toDataURL("image/webp", quality).split(",")[1];

window.renderArt = () => {
  const atlas = pack([...heroFrames(), ...propFrames()]);
  const layers = [skyLayer(), farLayer(), midLayer(), nearLayer(), groundLayer()];
  return {
    atlas: { image: encode(atlas.canvas, 0.9), data: atlas.data },
    layers: layers.map(({ name, canvas }) => ({ name, width: canvas.width, height: canvas.height, image: encode(canvas, name === "sky" ? 0.86 : 0.84) })),
  };
};
window.artReady = true;
