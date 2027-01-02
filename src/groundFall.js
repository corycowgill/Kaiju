// What a falling building does to the street it comes down on.
//
// city.js says when a mass has really landed (the fall has landed, a tower lies along its street, a great piece of one has
// come off and hit); how big a mark that leaves is settled here, and groundDamage.js makes it. A house cracks its pavement,
// a block sinks its lot a little, a tower takes the street down with it for ten units round, in long slabs, one after
// another, outward from the lot (groundField.js sag). Dust and grit jump out of each crack as it opens.
//
// And what lies on the ground goes down with it: lie() gives the pose of a thing lying on broken ground. Nothing in the
// physics changes: pieces fall and rest on a flat street at 0, and are drawn as much lower as the ground there is.
//
// No seeded dice in here (rand(), pick()): a fall is the same with and without it.
import * as THREE from 'three';
import { emitGrit } from './grit.js';
import { addGroundCracks } from './groundCracks.js';
import { boxDist, isHard, planDist } from './groundField.js';
import { configureWeight, resetWeight, tickWeight, sinkDents, sagUnder, comesDown, crumb, comesToLie, boxPrint, WEIGHT } from './groundWeight.js';
import { isMobile, Q_LOW } from './quality.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const SPEED = 5.5;            // u/s: the breaks run outward from the lot at this

/** The ground under one that fell: how deep its lot goes (u) and how far past its walls the street goes with it. null: it only cracks. */
export function sagSize(W, D, H) {
  if (!(H >= 6)) return null;
  const lot = (Math.max(1, W * D) / 150) ** 0.15;
  return { depth: H < 15 ? (0.15 + 0.018 * (H - 6)) * Math.min(1.2, lot) : Math.min(1.5, 0.022 * H * lot), wide: Math.min(10, 1.5 + 0.2 * H) };
}

const _v = new THREE.Vector3();
const _shocks = [];           // streets giving way now: { x, z, hw, hd, c, s, t0, wide, size, color, next, k }
/** The world's ground if there is one that can break (a test's world may have anything there). */
export const groundOf = (world) => { const g = world && world.ground; return g && g.field && g.field.at instanceof Map ? g : null; };

/** A building has landed on its lot: o: { x, z, W, D, H, rot, size 0..1, color, b, share: how much of it has come down so far (0..1);
 *  plan: what of its lot it stood on (groundField.js planDist); again: it has sunk before, with less of it; quiet: it only settles; load: how heavy it is, 1: an ordinary one of concrete (groundWeight.js);
 *  past: it came down before anybody looked: the street lies as it would by now. */
export function fellOnStreet(world, o) {
  const G = groundOf(world), b = o.b;
  if (!G || (b && (b.isBridge || b.onWater || b.hangs || b.fest || b.isFence)) || (world.isWater && world.isWater(o.x, o.z))) return;
  const S = sagSize(o.W, o.D, o.H), R = Math.hypot(o.W, o.D) / 2, rot = o.rot || 0, part = Math.min(1, 0.3 + 0.9 * (o.share ?? 1));
  if (S && o.load) Object.assign(S, sagUnder(S, o.load));
  if (S) { S.depth *= part; S.wide *= 0.55 + 0.45 * part; }
  if (!S) {
    // (at its walls' foot: under the middle of a flat roof nobody saw them)
    if (o.H > 2.2 && R > 1.5) for (let k = 0, n = isMobile ? 1 : 3, a0 = Math.random() * 6; k < n; k++) {
      const e = edgeOf(o.W / 2, o.D / 2, a0 + (k + 0.5 * Math.random()) / n * Math.PI * 2, 0.4), c = Math.cos(rot), s = Math.sin(rot);
      addGroundCracks(world.scene, o.x + c * e.u + s * e.v, o.z - s * e.u + c * e.v, 4 + R * 0.5);
    }
    return;
  }
  const heap = 0.5 + 0.05 * Math.max(o.W, o.D), seed = 1 + Math.abs(Math.round(o.x * 7 + o.z * 13)) % 96; // (its own, so that it sinks along the same cracks a second time)
  const lot = G.sag(o.x, o.z, o.W, o.D, rot, S.depth, S.wide, { heap, seed, speed: o.past ? 200 : SPEED, but: b || null, plan: o.plan || null, arms: clamp(Math.round(3 + R * 0.25 + S.wide * 0.3), 4, 11) });
  if (!lot) return;
  sinkDents(lot);
  const c = Math.cos(rot), s = Math.sin(rot), on = planDist(o.plan);
  // (the cracks go on into whole street: stars with their middles in the broken part, so that only their arms show)
  if (o.H >= 15 && !o.again) for (let k = 0, n = clamp(Math.round((o.W + o.D) / 9) + 2, 4, isMobile ? 4 : 9); k < n; k++) {
    const a = (k + Math.random() * 0.7) / n * Math.PI * 2, e = edgeOf(o.W / 2, o.D / 2, a, S.wide * 0.72, on), x = o.x + c * e.u + s * e.v, z = o.z - s * e.u + c * e.v;
    addGroundCracks(world.scene, x, z, 7 + Math.random() * 5);
  }
  if (o.past) return;
  // (one shake for the whole of it, by its mass and how near it is: pieces landing do not move the camera)
  const kp = world.kaijuPos, far = kp && Number.isFinite(kp.x) ? Math.hypot(kp.x - o.x, kp.z - o.z) : 60, mag = S.depth * 1.5 * clamp(1.25 - far / 170, 0, 1);
  if (S.depth > 0.55 && mag > 0.15 && !o.quiet) world.shake?.(mag, 0.45 + S.depth * 0.35);
  if (_shocks.length < (isMobile ? 2 : 5) && typeof world.time === 'number') _shocks.push({ x: o.x, z: o.z, hw: o.W / 2, hd: o.D / 2, on, c, s, t0: world.time, heap, wide: S.wide, deep: S.depth, size: o.size || 0, color: o.color || null, next: 0, k: Math.random() * 6 });
}
const _e = { u: 0, v: 0 };
/** The point `out` past the edge of a box of half sizes hw, hd, the way a; on: or past that of the building in it (planDist). */
function edgeOf(hw, hd, a, out, on = null) {
  const ca = Math.cos(a), sa = Math.sin(a); let r = Math.min((hw + out) / Math.max(1e-3, Math.abs(ca)), (hd + out) / Math.max(1e-3, Math.abs(sa)));
  if (on) while (r > 1 && on(ca * r, sa * r) > out) r--;
  _e.u = ca * r; _e.v = sa * r; return _e;
}
/** Once a frame: dust and grit out of the cracks as they open. */
export function tickFallGround(world, now) {
  tickWeight(groundOf(world), now);
  for (let i = _shocks.length - 1; i >= 0; i--) {
    const q = _shocks[i], t = now - q.t0, end = (q.heap + q.wide) / SPEED + 0.35;
    if (t > end || t < 0) { _shocks.splice(i, 1); continue; }
    if (now < q.next) continue;
    q.next = now + 0.07;
    const out = Math.max(0, t - 0.15) * SPEED;
    for (let n = 0; n < (isMobile ? 1 : q.deep > 0.8 ? 3 : 2); n++) {
      const a = (q.k += 2.39996), e = edgeOf(q.hw, q.hd, a, Math.min(q.heap + q.wide, out) * (0.75 + 0.3 * Math.random()), q.on), x = q.x + q.c * e.u + q.s * e.v, z = q.z - q.s * e.u + q.c * e.v;
      if (world.isWater && world.isWater(x, z)) continue;
      emitGrit(world.scene, _v.set(x, 0.1, z), 5 + Math.round(q.deep * 6), { spread: 1.4, speed: [0.5, 2.5], up: [3, 6 + 5 * q.deep], size: [0.08, 0.2 + 0.16 * q.deep], color: q.color || 0x77716a });
      if (n < 2) world.spawnDustBurst?.(new THREE.Vector3(x, 0, z), 1.3 + 1.4 * q.deep, 2);
    }
  }
}
/** A tower (or a good part of one) has come down along the street from (x0, z0) to (x1, z1), w wide, H tall: a trench, deeper toward
 *  its top; crown: its crown is at that end, and hit hardest: a pit there. */
export function towerLies(world, x0, z0, x1, z1, w, H, b = null, crown = true) {
  const G = groundOf(world), long = Math.hypot(x1 - x0, z1 - z0);
  if (!G || long < 4) return;
  const ux = (x1 - x0) / long, uz = (z1 - z0) / long, depth = clamp(0.016 * H, 0.3, 1), r = clamp(w * 0.5, 1.5, 9);
  // (only where there is street: a tower on the river, or over its bank, leaves it where the land is)
  const dry = (k) => !(world.isWater && world.isWater(x0 + ux * long * k, z0 + uz * long * k));
  let a = 0, e = 1;
  while (a < 0.9 && !dry(a)) a += 0.1;
  while (e > a + 0.1 && !dry(e)) e -= 0.1;
  if ((e - a) * long < 4) return;
  const len = long * (e - a), X0 = x0 + ux * long * a, Z0 = z0 + uz * long * a, X1 = x0 + ux * long * e, Z1 = z0 + uz * long * e;
  G.trench(X0, Z0, X1, Z1, r, depth, { grow: 0.75, wall: 0.4, mill: 0.55, rim: 0.22, speed: 60, but: b });
  if (crown && e > 0.95) G.crater(X1 - ux * w * 0.35, Z1 - uz * w * 0.35, clamp(w * 0.72, 2.2, 9), depth * 1.15, { rim: 0.3, mill: 0.7, now: false, speed: 60, but: b });
  for (let k = 0, n = clamp(Math.round(len / 9), 1, 5); k < n; k++) addGroundCracks(world.scene, X0 + (X1 - X0) * (k + 0.6) / n, Z0 + (Z1 - Z0) * (k + 0.6) / n, r + 6);
}
// ------------------------------------------------------------------ what falls off a building, by its weight (groundWeight.js)
let _marks = null; // (the scene the cracks are laid in)
const _SOD = [0x5a4a35, 0x6b5a40, 0x8a8378, 0x77716a];
configureWeight({ mobile: isMobile, low: Q_LOW, fx: {
  cracks: (x, z, r) => { if (_marks) addGroundCracks(_marks, x, z, r); },
  // (clods, or bits of paving, out of the hole's edge)
  clods: (m, gain) => {
    if (!_marks) return;
    const hard = isHard(m.kind), n = Math.round((isMobile ? 3 : 7) + gain * (isMobile ? 8 : 26));
    emitGrit(_marks, _v.set(m.x + m.tx * m.len * 0.8, 0.15, m.z + m.tz * m.len * 0.8), n, { spread: Math.max(m.hw, m.hd) + 0.4, speed: [1, 3 + 4 * m.own], up: [3, 6 + 7 * m.own], size: [0.07, 0.16 + 0.22 * m.own], color: _SOD[hard ? 2 + (n & 1) : n & 1] });
  } } });
/** A piece of a building comes down on the street: p: groundWeight.js comesDown; who: the building (its share of what a collapse may cost). True: it leaves a hole. */
export function pieceFalls(world, p, who = null) {
  const G = groundOf(world); if (!G || !G.dent || (world.isWater && world.isWater(p.x, p.z))) return false;
  _marks = world.scene; return comesDown(G, p, who, world.time);
}
const _h = [0, 0, 0], _pr = { x: 0, z: 0, hw: 0, hd: 0, c: 1, s: 0, vx: 0, vz: 0, e: 0, loose: true };
const _lot = [0, 0, 1, 0, 0, 0];
/** Does (x, z) lie on the lot of b, which has come down? (What falls there is the heap's: fellOnStreet.) */
function onLotOf(b, x, z) {
  if (!b || !b.destroyed) return false;
  const o = b.obb; _lot[0] = b.x; _lot[1] = b.z; _lot[2] = o ? o.c : 1; _lot[3] = o ? o.s : 0; _lot[4] = o ? o.hw : b.w / 2; _lot[5] = o ? o.hd : b.d / 2;
  if (boxDist(_lot, x, z) >= 0.8) return false;
  const st = b._st, on = st && planDist(st.plan); if (!on) return true;
  const dx = x - st.x, dz = z - st.z; return on(st.c * dx - st.s * dz, st.s * dx + st.c * dz) < 0.8;
}
/** A lump (a slab, a block of rubble, a chunk of wall) lands: size: its sides [x, y, z] (u), or how many u3 it is; q: how it is turned (x, y, z, w; or
 *  an array), if that is known; v: how fast it is going (u/s); heavy: what a unit cube of it weighs (groundWeight.js); who: the building it is of. */
export function lumpFalls(world, x, z, size, q, v, heavy = WEIGHT.solid, who = null) {
  const G = groundOf(world); if (!G || !G.dent || !v || (world.isWater && world.isWater(x, z))) return false;
  const vol = typeof size === 'number' ? size : size[0] * size[1] * size[2], e = 0.5 * vol * heavy * (v.x * v.x + v.y * v.y + v.z * v.z);
  if (!(e > 20) || onLotOf(who, x, z)) return false; // (gravel)
  _marks = world.scene;
  if (e < 1500) return crumb(G, x, z, e, who, world.time);
  if (q && size.length) { _h[0] = size[0] / 2; _h[1] = size[1] / 2; _h[2] = size[2] / 2; boxPrint(_h, q.length ? q : [q.x, q.y, q.z, q.w], _pr); } else { _pr.hw = _pr.hd = 0.55 * Math.cbrt(vol); _pr.c = 1; _pr.s = 0; }
  _pr.x = x; _pr.z = z; _pr.vx = v.x; _pr.vz = v.z; _pr.e = e; _pr.spot = null;
  return comesDown(G, _pr, who, world.time);
}
/** A piece of weight w has come to lie on the patch p (x, z, hw, hd, c, s): it settles. */
export function pieceLies(world, p, w, who = null) {
  const G = groundOf(world); if (!G || !G.dent || (world.isWater && world.isWater(p.x, p.z))) return false;
  _marks = world.scene; return comesToLie(G, p, w, who, world.time);
}
// ------------------------------------------------------------------ what comes out of the sky, and the rest that strikes the street
// r, depth (u), burnt (0..1), and the purse it is paid from. A long battle rains shells: each kind has so many holes at hand, and
// gets one back every so often; what comes when its purse is empty cracks the street and no more.
const BLOWS = {
  shell: { r: 3, d: 0.7, burnt: 0.75, purse: 'small' }, bomb: { r: 4.5, d: 1.1, burnt: 0.9, purse: 'bomb' },
  crash: { r: 3.2, d: 0.6, burnt: 0.7, purse: 'small' }, boom: { r: 3, d: 0.5, burnt: 0.8, purse: 'small' }, giant: { r: 4, d: 0.8, burnt: 0.75, purse: 'bomb' },
  thrown: { r: 2.6, d: 0.5, burnt: 0.35, purse: 'small' }, slam: { r: 5, d: 0.7, burnt: 0, purse: 'slam' }, atomic: { r: 7.5, d: 1.5, burnt: 1, purse: 'bomb' },
};
const PURSES = { small: [isMobile ? 3 : 6, 6], bomb: [5, 8], slam: [4, 5], skid: [3, 6] }; // (how many at hand; s until one is back)
const _purse = {};
/** May this kind make a hole now? */
function pays(kind, now) {
  const [most, back] = PURSES[kind], p = _purse[kind] || (_purse[kind] = { n: most, t: now });
  if (now < p.t) { p.n = most; p.t = now; } // (another run's clock, or a replay's)
  p.n = Math.min(most, p.n + (now - p.t) / back); p.t = now;
  if (p.n < 1) return false;
  p.n--; return true;
}
/** Something of a kind (BLOWS) strikes the street at (x, z). k: times its size. What stands there takes it instead. */
export function groundBlow(world, kind, x, z, k = 1) {
  const G = groundOf(world), B = BLOWS[kind];
  if (!G || !B || !Number.isFinite(x + z) || (world.isWater && world.isWater(x, z)) || !G.solid(x, z, 0.5)) return null;
  const r = B.r * k;
  for (const w of G.walls(x, z, r + 1)) if (boxDist(w, x, z) < 0.4) return null;
  if (!pays(B.purse, world.time)) { if (r > 1) addGroundCracks(world.scene, x, z, r * 1.3 + 1); return null; }
  return _hole(G, kind, x, z, k);
}
const _hole = (G, kind, x, z, k, o) => G.crater(x, z, BLOWS[kind].r * k, BLOWS[kind].d * k, { burnt: BLOWS[kind].burnt, now: kind === 'slam', speed: 35, mill: BLOWS[kind].burnt ? 0.9 : 0.6, ...o });
/** The same hole as on the host's side (online/world.js), whatever this side has paid for: o: { t, seed }. */
export function sameBlow(world, kind, x, z, k, o) { const G = groundOf(world); return G && Object.hasOwn(BLOWS, kind) ? _hole(G, kind, x, z, k, o) : null; } // (hasOwn: the word came over the line, and 'toString' is no blow)
/** Two heels dragged along the street from (x0, z0) to (x1, z1), deeper toward the end: a charge that stops. k: the kaiju's size. */
export function groundSkid(world, x0, z0, x1, z1, k = 1) {
  const G = groundOf(world), long = Math.hypot(x1 - x0, z1 - z0);
  if (!G || long < 5 * k || (world.isWater && world.isWater(x1, z1)) || !G.solid(x1, z1, 0.5) || !pays('skid', world.time)) return;
  const ux = (x1 - x0) / long, uz = (z1 - z0) / long, l = Math.min(long, 15 * k);
  for (const s of [-1, 1]) {
    const ox = -uz * s * 4.2 * k, oz = ux * s * 4.2 * k, a = l * (s > 0 ? 0.85 : 1), lead = (s > 0 ? 2.5 : 0) * k;
    G.trench(x1 + ox - ux * (a - lead), z1 + oz - uz * (a - lead), x1 + ox + ux * lead, z1 + oz + uz * lead, 2.3 * k, 0.5 * k, { grow: 0.85, rim: 0.3 * k, mill: 0.55, speed: 60 });
  }
}
/** A body as tall as `tall` falls its length from its feet at (x0, z0) to its head at (x1, z1): a shallow hollow, body-long. hard: 1 as
 *  it drops dead; less when it is knocked off its feet, more when it is thrown down. True: the ground gives. */
export function bodyFalls(world, x0, z0, x1, z1, tall, t = world.time, hard = 1) {
  const G = groundOf(world), long = Math.hypot(x1 - x0, z1 - z0);
  if (!G || long < tall * 0.3 || (world.isWater && world.isWater((x0 + x1) / 2, (z0 + z1) / 2)) || !G.solid((x0 + x1) / 2, (z0 + z1) / 2, 0.5)) return false;
  const k = tall / 27, ux = (x1 - x0) / long, uz = (z1 - z0) / long;
  G.trench(x0 + ux * 3 * k, z0 + uz * 3 * k, x1, z1, 5.2 * k, 0.75 * k * hard, { grow: 0.35, rim: 0.4 * k * hard, mill: 0.5, speed: 60, t });
  for (const q of hard < 0.8 ? [0.5] : [0.3, 0.63, 0.96]) addGroundCracks(world.scene, x0 + (x1 - x0) * q, z0 + (z1 - z0) * q, 10 * k);
  return true;
}
export function resetFallGround() { _marks = null; _shocks.length = 0; for (const k in _purse) delete _purse[k]; resetWeight(); }

// ------------------------------------------------------------------ what lies on it
const _N = new THREE.Vector3(), _Q = new THREE.Quaternion(), _UP = new THREE.Vector3(0, 1, 0), _A = new THREE.Matrix4();
/** How a thing that lay flat at (x, z), half as long as hw and hd, turned by (c, s), lies on the ground as it is now: M: what to put
 *  before its old pose. Returns how far it went down (u); 0: nothing moved, M is not written. most: how far it may tip (rad). */
export function lie(G, x, z, hw, hd, c, s, M, most = 0.3) {
  const a = hw * 0.8, b = hd * 0.8, at = (u, v) => G.heightAt(x + c * u + s * v, z - s * u + c * v);
  const h0 = at(0, 0), e = at(a, 0), w = at(-a, 0), n = at(0, b), o = at(0, -b), h = (h0 * 2 + e + w + n + o) / 6;
  if (Math.abs(h) < 0.004 && Math.abs(e - w) + Math.abs(n - o) < 0.01) return 0;
  const su = clamp((e - w) / (2 * Math.max(0.5, a)), -most, most), sv = clamp((n - o) / (2 * Math.max(0.5, b)), -most, most);
  _N.set(-(c * su + s * sv), 1, s * su - c * sv).normalize();
  _Q.setFromUnitVectors(_UP, _N);
  M.makeTranslation(x, h, z).multiply(_A.makeRotationFromQuaternion(_Q)).multiply(_A.makeTranslation(-x, 0, -z));
  return h;
}
/** Does a thing at (x, z) of radius r lie where the ground is moving? boxes: GroundDamage.stirring(). */
export function inBoxes(boxes, x, z, r) {
  for (const q of boxes) if (x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r) return true;
  return false;
}
