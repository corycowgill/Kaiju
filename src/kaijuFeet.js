// The feet of the kaiju: what their soles look like, when and where one of them comes down, and how deep the body stands.
//
// The soles are read off the models themselves, once, when a kaiju is loaded: its walk is put where a foot carries the whole
// weight, and what lies lowest under that foot is written down from below as a small picture of heights. So every print has
// the pads, toes and claws of the kaiju that left it, and the left one is not the right one turned over.
//
// Feet follows the two feet of one body through whatever clip it plays: a foot that has been up and is down again, flat and
// still, has landed (groundPrints.js lays the print). The footfall timer of game.js knows nothing of the feet: it deals the
// damage and keeps its own beat.
import * as THREE from 'three';
import { isMobile } from './quality.js';

export const SOLE_PX = isMobile ? 128 : 256; // the picture of a sole, square
export const SOLE_REACH = 2.6;               // u (of a full-sized kaiju): how far out from the sole's edge its picture tells the distance
const MARGIN = 2.7;                          // u of street in the picture round the sole, for its cracks
const SCALE = 18;                            // (kaijuLoader.js KAIJU_SCALE: everything here is in the measure of a full-sized kaiju)
const SIDES = ['Left', 'Right'];
/** How much of a foot, from its lowest point up, goes into the street (u): flesh gives, steel does not. Ferrumaw treads on the outer edge. */
const GIVE = { mecha: 0.8, ferrumaw: 1.9, vesperax: 1.1, gorrak: 1.1, santa: 0.55 }, GIVES = 1.0;

/** The distance from every spot of an n x n picture to the nearest one where on[] is set (pixels), exactly. */
function distances(on, n) {
  const far = 1e6, d = new Float32Array(n * n), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : far;
  const line = (at, step) => {
    for (let i = 0; i < n; i++) f[i] = d[at + i * step];
    let k = 0; v[0] = 0; z[0] = -far; z[1] = far;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = far;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[at + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let i = 0; i < n; i++) line(i, n);
  for (let j = 0; j < n; j++) line(j * n, 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);
  return d;
}
function blur(a, n, r) {
  const b = new Float32Array(a.length), w = r * 2 + 1;
  for (const [s, t, from, to] of [[1, n, a, b], [n, 1, b, a]]) for (let j = 0; j < n; j++) {
    let sum = 0;
    const at = (i) => from[j * t + Math.max(0, Math.min(n - 1, i)) * s];
    for (let i = -r; i <= r; i++) sum += at(i);
    for (let i = 0; i < n; i++) { to[j * t + i * s] = sum / w; sum += at(i + r + 1) - at(i - r); }
  }
  return a;
}

/** The soles of a model just loaded, [left, right], in its walk (a clip) or as it stands. rest: kaijuLoader.js _captureRest. Leaves
 *  the model in its bind pose. Each: { cu, cv: from under the ankle to the sole's middle, across and along the way the toes
 *  point; L, W; half: of the picture, u; plant, toe: how high the ankle and the ball of the foot are when it stands; press:
 *  the picture, 0 street .. 1 the deepest }. Null without the bones. */
export function readSoles(key, root, rest, walk = null) {
  if (!rest || SIDES.some((s) => rest.index[s + 'Foot'] === undefined || rest.index[s + 'ToeBase'] === undefined)) return null;
  const mesh = rest.mesh, g = mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight, ix = g.index, n = ix ? ix.count : P.count;
  const mixer = walk ? new THREE.AnimationMixer(root) : null, a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), out = [];
  if (mixer) mixer.clipAction(walk).play();
  const ground = root.position.y, N = SOLE_PX;
  for (let s = 0; s < 2; s++) {
    // (the left foot strikes as the clip begins and the right one half way: a quarter on, it stands flat under the body)
    if (mixer) mixer.setTime(walk.duration * (0.24 + s * 0.5));
    root.updateMatrixWorld(true);
    const foot = rest.index[SIDES[s] + 'Foot'], ball = rest.index[SIDES[s] + 'ToeBase'], leg = new Set([foot, ball, rest.index[SIDES[s] + 'Leg'], rest.index[SIDES[s] + 'Toe_End']]);
    rest.bones[foot].getWorldPosition(a); rest.bones[ball].getWorldPosition(b);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z), sn = Math.sin(yaw), cs = Math.cos(yaw), T = GIVE[key] ?? GIVES;
    // its skin, seen from below: across, height, along
    const at = new Float32Array(P.count * 3), own = new Uint8Array(P.count);
    let low = Infinity;
    for (let i = 0; i < P.count; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (leg.has(J.getComponent(i, c))) w += Wt.getComponent(i, c);
      if (w < 0.4) continue;
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      const x = v.x - a.x, z = v.z - a.z, y = v.y - ground;
      if (y > a.y - ground + 0.5) continue;
      own[i] = 1; at[i * 3] = x * cs - z * sn; at[i * 3 + 1] = y; at[i * 3 + 2] = x * sn + z * cs; if (y < low) low = y;
    }
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let i = 0; i < P.count; i++) if (own[i] && at[i * 3 + 1] < low + T * 0.8) { u0 = Math.min(u0, at[i * 3]); u1 = Math.max(u1, at[i * 3]); v0 = Math.min(v0, at[i * 3 + 2]); v1 = Math.max(v1, at[i * 3 + 2]); }
    if (!(u1 > u0)) { out.length = 0; break; }
    const W = u1 - u0, L = v1 - v0, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, half = Math.max(W, L) / 2 + MARGIN, px = N / (half * 2), h = new Float32Array(N * N).fill(1e3);
    for (let t = 0; t < n; t += 3) {
      const i = (ix ? ix.getX(t) : t), j = (ix ? ix.getX(t + 1) : t + 1), k = (ix ? ix.getX(t + 2) : t + 2);
      if (!own[i] || !own[j] || !own[k]) continue;
      const ax = (at[i * 3] - cu + half) * px - 0.5, az = (at[i * 3 + 2] - cv + half) * px - 0.5, bx = (at[j * 3] - cu + half) * px - 0.5, bz = (at[j * 3 + 2] - cv + half) * px - 0.5, cx = (at[k * 3] - cu + half) * px - 0.5, cz = (at[k * 3 + 2] - cv + half) * px - 0.5;
      const ya = at[i * 3 + 1], yb = at[j * 3 + 1], yc = at[k * 3 + 1], den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (!den || Math.min(ya, yb, yc) > low + T * 1.3) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), y1 = Math.min(N - 1, Math.ceil(Math.max(az, bz, cz)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const p = ((bz - cz) * (x - cx) + (cx - bx) * (y - cz)) / den, q = ((cz - az) * (x - cx) + (ax - cx) * (y - cz)) / den;
        if (p < -0.01 || q < -0.01 || p + q > 1.01) continue;
        const e = p * ya + q * yb + (1 - p - q) * yc, o = y * N + x;
        if (e < h[o]) h[o] = e;
      }
    }
    // pressed in: all of what bears the weight, less where the foot arches up off it
    const press = h;
    for (let o = 0; o < press.length; o++) { const k = Math.max(0, Math.min(1, 1 - (press[o] - low) / T)); press[o] = Math.min(1, k * 1.9) * (0.62 + 0.38 * k); }
    blur(press, N, isMobile ? 1 : 2);
    out.push({ key, side: s, cu, cv, L, W, half, plant: a.y - ground, toe: b.y - ground, press });
  }
  if (mixer) { mixer.stopAllAction(); mixer.uncacheRoot(root); for (let i = 0; i < rest.bones.length; i++) { rest.bones[i].position.copy(rest.lp[i]); rest.bones[i].quaternion.copy(rest.lq[i]); } root.updateMatrixWorld(true); }
  return out.length === 2 ? out : null;
}
/** What the shader of the prints reads of a sole (made when the first print is laid, or behind the loading screen): r how deep it
 *  presses, g how far from its edge (0.5: on it), b and a: two sets of the cracks that run out from it. SOLE_PX square, 4 bytes each. */
export function solePicture(sole) {
  if (sole.data) return sole.data;
  const N = SOLE_PX, px = N / (sole.half * 2), P = sole.press, on = new Uint8Array(N * N), off = new Uint8Array(N * N), data = new Uint8Array(N * N * 4);
  for (let o = 0; o < on.length; o++) { on[o] = P[o] > 0.4 ? 1 : 0; off[o] = 1 - on[o]; }
  const dOut = distances(on, N), dIn = distances(off, N);
  for (let o = 0; o < on.length; o++) {
    data[o * 4] = Math.round(P[o] * 255);
    data[o * 4 + 1] = Math.round(Math.max(0, Math.min(1, 0.5 + (on[o] ? -dIn[o] + 0.5 : dOut[o] - 0.5) / px / (SOLE_REACH * 2))) * 255);
  }
  for (let set = 0; set < 2; set++) {
    let seed = 11 + set * 77 + sole.side * 13 + sole.key.length * 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, W = N - 2;
    const dot = (x, y, w, v) => { // (w: half its width, pixels)
      for (let j = Math.max(1, Math.floor(y - w - 1)); j <= Math.min(W, y + w + 1); j++) for (let i = Math.max(1, Math.floor(x - w - 1)); i <= Math.min(W, x + w + 1); i++) {
        const c = Math.max(0, Math.min(1, w + 0.5 - Math.hypot(i - x, j - y))) * v * 255, o = (j * N + i) * 4 + 2 + set;
        if (c > data[o]) data[o] = c;
      }
    };
    // out from the edge: each bends where it likes, throws a branch or two, and thins out
    const run = (x, y, way, len, wide, branch) => {
      let turn = 0;
      for (let t = 0; t < len; t += 0.5) {
        if (rnd() < 0.5 * 5 / px) turn = (rnd() - 0.5) * 1.5;
        x += Math.cos(way + turn) * 0.5; y += Math.sin(way + turn) * 0.5;
        const k = 1 - t / len; dot(x, y, wide * (0.35 + 0.65 * k), 0.35 + 0.65 * Math.min(1, k * 2.5));
        if (branch && rnd() < 0.5 * 0.55 / px) run(x, y, way + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), (len - t) * (0.4 + rnd() * 0.4), wide * 0.7, 0);
      }
    };
    const n = 8 + Math.floor(rnd() * 2), from = rnd() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = from + (k + (rnd() - 0.5) * 0.7) / n * 6.2832, c = Math.cos(a), s = Math.sin(a);
      let t = sole.half * 1.3 * px;
      while (t > 0) { const i = Math.round(N / 2 + c * t), j = Math.round(N / 2 + s * t); if (i >= 0 && j >= 0 && i < N && j < N && on[j * N + i]) break; t--; }
      run(N / 2 + c * (t - px * 0.2), N / 2 + s * (t - px * 0.2), a + (rnd() - 0.5) * 0.6, (1.0 + rnd() * 1.5) * px, 0.03 * px, 1);
    }
    // and across them, a broken ring: where the street bent
    const wob = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    for (let j = 1, o; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      o = j * N + i; if (on[o]) continue;
      const a = Math.atan2(j - N / 2, i - N / 2), at = (0.95 + 0.28 * Math.sin(a * 3 + wob[0]) + 0.16 * Math.sin(a * 7 + wob[1])) * px, gap = Math.sin(a * 2 + wob[2]) + 0.6 * Math.sin(a * 5 + wob[0]);
      const v = Math.max(0, Math.min(1, 0.012 * px + 0.5 - Math.abs(dOut[o] - at))) * Math.max(0, Math.min(1, gap * 2 - 0.5)) * 0.7 * 255;
      if (v > data[o * 4 + 2 + set]) data[o * 4 + 2 + set] = v;
    }
  }
  return sole.data = data;
}
/** How far out from the sole's middle its edge lies, along (c, s) = (across, along): u. */
export function soleEdge(sole, c, s) {
  const N = SOLE_PX, px = N / (sole.half * 2);
  let t = Math.hypot(sole.W, sole.L) / 2 * px;
  while (t > 1) { const i = Math.round(N / 2 + c * t), j = Math.round(N / 2 + s * t); if (i >= 0 && j >= 0 && i < N && j < N && sole.press[j * N + i] > 0.35) break; t--; }
  return t / px;
}
/** How deep a sole presses at (across, along), each -1..1 over its width and length: for groundField.js press(). FAINT of the
 *  whole at the most (press it so much deeper), and less than nothing between the toes and just outside: press() tears the
 *  ground as far round a spot as it finds the sole there, and with the plain picture every foot left the same round hole, a
 *  metre of mud wider than itself. */
export const FAINT = 0.5;
export function soleMask(sole) {
  const N = SOLE_PX, k = N / (sole.half * 2), P = sole.press, D = solePicture(sole);
  return (u, v) => {
    const i = Math.round((u * sole.W / 2 + sole.half) * k - 0.5), j = Math.round((v * sole.L / 2 + sole.half) * k - 0.5), o = j * N + i;
    if (i < 0 || j < 0 || i >= N || j >= N) return 0;
    const d = (D[o * 4 + 1] / 255 - 0.5) * 2 * SOLE_REACH; // (from its edge, outward)
    return FAINT * (1 - sm(-0.2, 0.3, d)) * (0.7 + 0.3 * P[o]) - 0.12 * sm(0.3, 0.6, d) * (1 - sm(0.9, 1.6, d));
  };
}

// ------------------------------------------------------------------ the feet as they go
const UP = 1.1, DOWN = 0.5;    // u over where the ankle is when the foot stands: it is in the air; it is down
const SINK = 2.05, RISE = 0.7; // u: the deepest a full-sized body goes down into the ground it stands on (stomped four times in one place, a hole is that deep: groundPrints.js LAND, groundDamage.js AGAIN), and the highest up onto it
const DRAWN = 1.4, LET = 0.5;  // u: how far a leg draws its foot up to ground that lies higher than the body stands, and lets it down to lower
const TILT = 0.26;             // rad: how far a sole lies down on a slope
const SETTLE = 0.06;           // s: from a foot in the air to one that stands, and back
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The two feet of one kaiju (a model of kaijuLoader.js), read off its bones once a frame. */
export class Feet {
  constructor(glb) {
    const R = glb.rest, bone = (n) => R.bones[R.index[n]];
    this.glb = glb; this.root = glb.root; this.soles = glb.soles; this.k = 1;
    this.hips = bone('Hips'); this.hipH = R.wp[R.index.Hips].y;
    /** x, z, yaw: under the ankle, and the way the toes point; lift: u over where it stands, at full size; speed: along the
     *  ground, u/s at full size; up: it has been in the air; stands: 0..1; mud: so many muddy prints it has still in it (groundPrints.js) */
    this.foot = SIDES.map((s, i) => ({ side: i, sole: this.soles[i], ankle: bone(s + 'Foot'), ball: bone(s + 'ToeBase'), x: 0, z: 0, yaw: 0, lift: 0, speed: 0, up: false, stands: 1,
      mud: 0, low: 0, h: 0, gx: 0, gz: 0, rests: 1 })); // (low: u from its lowest part to where it would stand; the ground under it: how high, and how it slopes; rests: stands, by and by: plant)
    // the legs, where thigh, shin and foot hang on each other: as the clip has them (was), and as they were bent here (now)
    this.legs = this.foot.map((f, i) => [bone(SIDES[i] + 'UpLeg'), bone(SIDES[i] + 'Leg'), f.ankle]);
    if (this.legs.every(([u, l, a]) => u && l && l.parent === u && a.parent === l)) for (const L of this.legs) { L.was = L.map(() => new THREE.Quaternion()); L.now = L.map(() => new THREE.Quaternion()); L.bent = false; }
    else this.legs = null;
    this.hold = 0;       // 0..1: how far the legs are let find their ground
    this.y = 0;          // how far over (+) or under (-) the street the body stands now
    this.at = 0;         // ...and in the picture about to be drawn (groundPrints.js)
    this.goal = 0; this.fell = 0; this.seen = false; this.tall = 1; this.upright = true; this.bodySpeed = 0; this.bx = this.bz = 0;
    this.struck = -9; this.gave = false; // (world.time of its last stomp, and whether the ground gave way: groundPrints.js)
  }
  /** Where they are in the pose the body has now (it may be asked at any moment). dt: s since it was last, 0: only where. */
  read(dt = 0) {
    const root = this.root, k = this.k = root.scale.x / SCALE || 1, y0 = root.position.y;
    this._unbend();
    for (const f of this.foot) {
      f.ball.updateWorldMatrix(true, false); // (and so the ankle, the hips, the root)
      const A = f.ankle.matrixWorld.elements, B = f.ball.matrixWorld.elements;
      if (dt > 0) f.speed = this.seen ? Math.hypot(A[12] - f.x, A[14] - f.z) / dt / k : 0;
      f.x = A[12]; f.z = A[14]; f.yaw = Math.atan2(B[12] - A[12], B[14] - A[14]);
      const heel = (A[13] - y0) / k - f.sole.plant, toes = (B[13] - y0) / k - f.sole.toe - 0.1;
      f.lift = Math.max(heel, toes); f.low = Math.max(0, Math.min(heel, toes));
    }
    // (which of them bears it: against the lower one, for a stance that holds both ankles high is a stance too)
    const low = Math.max(0, Math.min(2.5, Math.min(this.foot[0].lift, this.foot[1].lift)));
    for (const f of this.foot) f.stands = 1 - sm(0.25, 1.2, f.lift - low);
    this.tall = (this.hips.matrixWorld.elements[13] - y0) / k / this.hipH; this.upright = this.tall > 0.5;
    if (dt > 0) { this.bodySpeed = this.seen ? Math.hypot(root.position.x - this.bx, root.position.z - this.bz) / dt / k : 0; this.bx = root.position.x; this.bz = root.position.z; this.seen = true; }
    return this;
  }
  /** One sole on the ground: its middle, the way it points, its size. */
  soleOf(s, out = {}) {
    const f = this.foot[s], S = f.sole, k = this.k, sn = Math.sin(f.yaw), cs = Math.cos(f.yaw);
    out.x = f.x + (S.cu * cs + S.cv * sn) * k; out.z = f.z + (S.cv * cs - S.cu * sn) * k; out.yaw = f.yaw; out.L = S.L * k; out.W = S.W * k;
    return out;
  }
  /** Once a frame. lands(side) for a foot that has come down; drops(from) for a body that has come down on its feet out of the air, `from` u up. */
  step(dt, lands, drops = null) {
    if (!(dt > 0)) return;
    this.read(dt);
    const y = this.root.position.y / this.k;
    if (y > 5) { this.fell = Math.max(this.fell, y); for (const f of this.foot) f.up = true; return; }
    if (this.fell && y < 1) { const from = this.fell; this.fell = 0; if (this.upright && drops) { drops(from); this.hush(); } }
    for (const f of this.foot) {
      if (f.lift > UP) f.up = true;
      // (still: a planted foot stays where it is while the body goes on over it. One that slides leaves no print)
      else if (f.up && f.lift < DOWN && this.upright && f.speed < Math.max(6, this.bodySpeed * 0.35)) { f.up = false; lands(f.side); }
    }
  }
  /** What they stand on now has been dealt with (a stomp's crater): no prints until they are lifted again. */
  hush() { for (const f of this.foot) f.up = false; this.fell = 0; }
  /** The body comes down with the ground under its soles, and up with it: the foot that bears the weight says how far. ground: a
   *  GroundDamage, or null; air: it is off the ground. */
  stand(ground, dt, air = false) {
    const k = this.k;
    if (air || !ground || !ground.field || !ground.field.count) { this.goal = 0; if (!air) for (const f of this.foot) f.h = f.gx = f.gz = 0; }
    else {
      let sum = 0, w = 0, top = null, low = null, loose = false;
      for (const f of this.foot) {
        const o = this.soleOf(f.side, _at), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), s = sn * o.L * 0.3, c = cs * o.L * 0.3, a = cs * o.W * 0.25, b = sn * o.W * 0.25;
        const h1 = ground.heightAt(o.x + s, o.z + c), h2 = ground.heightAt(o.x - s, o.z - c), h3 = ground.heightAt(o.x + a, o.z - b), h4 = ground.heightAt(o.x - a, o.z + b);
        const h = (ground.heightAt(o.x, o.z) * 2 + h1 + h2 + h3 + h4) / 6, along = (h1 - h2) / (o.L * 0.6), over = (h3 - h4) / (o.W * 0.5), e = f.stands < 0.02 ? 1 : 1 - Math.exp(-dt / 0.05);
        if (e === 1) f.h = h; else f.h += (h - f.h) * e;
        f.gx += (along * sn + over * cs - f.gx) * e; f.gz += (along * cs - over * sn - f.gz) * e; f.now = h;
        if (f.stands < 0.02) continue;
        sum += h * f.stands; w += f.stands; if (!top || h > top.now) { low = top; top = f; } else low = f;
        if (f === top) loose = ground.field.brokenAt(o.x, o.z) > 0.5;
      }
      if (w > 0.05) {
        let y = sum / w;
        // (two feet at two heights. Legs that can be bent: down to the lower one, and the other is drawn up under it (plant). What is
        // more than a leg is drawn up, and all of it on a rig without: nearer to the higher one on whole ground; rubble gives way
        // under it, and the other does not hang over its hole. Both in the air: as it was)
        if (this.legs) { if (low) { const d = (top.now - low.now) * Math.min(1, low.stands / top.stands); y = top.now - d + Math.max(0, d - DRAWN * k) * (loose ? 0.375 : 0.675); } }
        else if (top.stands > 0.5) y += (top.now - y) * (loose ? -0.25 : 0.35);
        this.goal = Math.max(-Math.max(SINK * k, SINK * 0.8), Math.min(RISE * k, y));
      }
    }
    if (this.y !== this.goal) { this.y += (this.goal - this.y) * (1 - Math.exp(-dt / 0.1)); if (Math.abs(this.y - this.goal) < 1e-3) this.y = this.goal; }
    return this.y;
  }
  /** Each leg finds its own ground: the foot that stands higher or lower than the body does is drawn up or let down to it by the
   *  knee, and lies down on its slope. After stand(): prints and the body's height are read off the pose as the clip has it. on: it
   *  goes on its own feet; y: how far the body is down in the picture about to be drawn. On whole ground no bone is touched. */
  plant(dt, on, y) {
    if (!this.legs) return;
    this.hold = Math.max(0, Math.min(1, this.hold + (on ? dt : -dt) / 0.12));
    const k = this.k, held = sm(0, 1, this.hold) * sm(0.3, 0.5, this.tall); // (one that falls down dead is let go as its hips come down)
    if (!held) return;
    for (const f of this.foot) {
      // (one that does not stand, or only on its toes, is drawn up no further than out of the ground. At a run a foot is down from one
      // picture to the next: it comes to its height and its slope in a few, or it jumped up by all of it on its way down)
      f.rests += Math.max(-dt / SETTLE, Math.min(dt / SETTLE, f.stands - f.rests));
      const w = f.rests * held, off = Math.max(-LET * k, Math.min(DRAWN * k, f.h - y)), up = Math.max(off * w, (off - f.low * k) * held), g = Math.hypot(f.gx, f.gz), tilt = Math.min(TILT, Math.atan(g)) * w;
      if (Math.abs(up) > 0.01 * k || tilt > 0.01) this._bend(f, up, g, tilt);
    }
  }
  /** One foot up by `up`, tilted about the middle of its sole; the hip stays, the knee goes on bending the way the clip bends it. */
  _bend(f, up, g, tilt) {
    const L = this.legs[f.side], [thigh, shin, foot] = L, o = this.soleOf(f.side, _at);
    _H.setFromMatrixPosition(thigh.matrixWorld); _K.setFromMatrixPosition(shin.matrixWorld); _A.setFromMatrixPosition(foot.matrixWorld);
    if (tilt > 0) _tilt.setFromAxisAngle(_v.set(-f.gz / g, 0, f.gx / g), tilt); else _tilt.identity();
    _v.set(o.x, _A.y - f.sole.plant * this.k, o.z); _T.copy(_A).sub(_v).applyQuaternion(_tilt).add(_v); _T.y += up;
    const l1 = _u.subVectors(_K, _H).length(), l2 = _l.subVectors(_A, _K).length(), d0 = _v.subVectors(_A, _H).length();
    if (!(l1 > 0 && l2 > 0 && d0 > 0)) return;
    // (the way the knee points off the line from hip to ankle; out over the toes where the leg is all but straight)
    _p.copy(_u).addScaledVector(_v, -_u.dot(_v) / (d0 * d0));
    const off = _p.length() / (l1 + l2); if (off < 0.04) { _p.x += Math.sin(f.yaw) * (0.04 - off) * (l1 + l2); _p.z += Math.cos(f.yaw) * (0.04 - off) * (l1 + l2); }
    _T.sub(_H); let d = _T.length(); _T.multiplyScalar(1 / d);
    d = Math.max(Math.abs(l1 - l2) * 1.02, Math.min(d, Math.max(d0, (l1 + l2) * 0.985)));
    _p.addScaledVector(_T, -_p.dot(_T)).normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    _v.copy(_T).multiplyScalar(a).addScaledVector(_p, Math.sqrt(Math.max(0, l1 * l1 - a * a))); // (the knee, from the hip)
    _T.multiplyScalar(d).sub(_v);
    _q0.setFromUnitVectors(_u.multiplyScalar(1 / l1), _v.multiplyScalar(1 / l1)).multiply(turn(thigh, _q3)); _q1.setFromUnitVectors(_l.multiplyScalar(1 / l2), _T.normalize()).multiply(turn(shin, _q3)); _tilt.multiply(turn(foot, _q3));
    for (let i = 0; i < 3; i++) L.was[i].copy(L[i].quaternion);
    thigh.quaternion.copy(turn(thigh.parent, _q3).invert()).multiply(_q0); shin.quaternion.copy(_q0.invert()).multiply(_q1); foot.quaternion.copy(_q1.invert()).multiply(_tilt);
    for (let i = 0; i < 3; i++) L.now[i].copy(L[i].quaternion);
    L.bent = true;
  }
  /** The legs as the clips have them. (The mixer writes a bone only when its value changes: one it has written since is left as it is) */
  _unbend() {
    if (this.legs) for (const L of this.legs) if (L.bent) { L.bent = false; for (let i = 0; i < 3; i++) if (L[i].quaternion.equals(L.now[i])) L[i].quaternion.copy(L.was[i]); }
  }
}
const _H = new THREE.Vector3(), _K = new THREE.Vector3(), _A = new THREE.Vector3(), _T = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();
const _tilt = new THREE.Quaternion(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
/** How a bone is turned in the world (its matrix is up to date). */
const turn = (bone, out) => out.setFromRotationMatrix(_m.extractRotation(bone.matrixWorld));
const _at = {};
/** A Feet for a kaiju's model, kept with it; null for one without the bones. */
const _feet = new WeakMap();
export function feetOf(glb) {
  if (!glb || !glb.soles || !glb.rest) return null;
  let f = _feet.get(glb);
  if (!f) _feet.set(glb, f = new Feet(glb));
  return f;
}
