// What stands on the street when the street gives way: how high the ground is under a thing, how it leans there, and who
// has to be set down anew when a blow has changed it.
//
// Nothing here moves while the streets are whole: groundY() is one comparison then, and nobody is asked to look. A blow
// writes tiles of the field (groundField.js); each comes by here once (onTile), and what stands in it is told:
//   onStir(fn)      fn(x0, z0, x1, z1): what stands in that square and would not look by itself (felled trees, rubble)
//   stirs()         the blows still running out: who stands still in one (a crowd) is set down again while it lasts
// What moves by itself (a car, a tank, a man) asks groundY() where it goes, or stance() for how it leans.
//
// The height is the field's, as it is drawn: it drops in a sixth of a second as the front passes. A thing falls after it
// by its own weight, and is thrown up a little where the rim comes up under it.
import * as THREE from 'three';
import { TILE, GroundField } from './groundField.js';

let _g = null, _f = null;          // (this city's ground, and its field)
let _version = 0;
const _fresh = [], _healed = [], _stirs = [], _listeners = new Set(), _wide = new Set();
export const WEIGHT = 15;          // u/s2: what falls into a hole falls a little slower than it would (everything here is small, and seen from far up)

/** A new city, its ground made (game.js); null: none. */
export function standOn(ground) {
  _g = ground && ground.field ? ground : null; _f = _g && _g.field;
  _fresh.length = _healed.length = _stirs.length = 0; _drapes.clear(); _seen.clear(); _low = null;
  if (_f) { _f.onTile = _written; _f.onDrop = (tx, tz) => { _healed.push(tx * TILE, tz * TILE); }; _version = _f.version; }
}
/** Is the ground broken anywhere at all? */
export const broken = () => _f !== null && _f.count > 0;
/** How far the ground at (x, z) lies above (+) or below (-) the street, as it is drawn now. */
export function groundY(x, z) { return _f !== null && _f.count ? _g.heightAt(x, z) : 0; }
/** ...and as it will lie once the blow under way is done. */
export function restY(x, z) { return _f !== null && _f.count ? _f.restAt(x, z) : 0; }
/** Does the step from (x, z) to (X, Z) go down into a hole? (Who runs or strolls goes round it; who is in it may come out.) */
export function intoHole(x, z, X, Z) { if (_f === null || !_f.count) return false; const h = _f.restAt(X, Z); return h < -0.7 && h < _f.restAt(x, z) - 0.02; }
/** 0 whole, 1 broken plates, 2 gravel. */
export function brokenY(x, z) { return _f !== null && _f.count ? _f.brokenAt(x, z) : 0; }
/** Is the tile (x, z) lies in written at all? (One look: where it is not, the ground within it is whole.) */
const _tileAt = (x, z) => _f.at.has(GroundField.key(Math.floor(x / TILE), Math.floor(z / TILE)));

function _written(tx, tz, job) {
  let s = job.stir;
  const x0 = tx * TILE, z0 = tz * TILE, P = job.shape;
  if (!s) {
    s = job.stir = { x0, z0, x1: x0, z1: z0, x: P.x, z: P.z, r: Math.min(P.x1 - P.x0, P.z1 - P.z0) / 2, depth: P.depth || 0, hard: !P.soft, until: 0, born: _g.world.time, fresh: true };
    _stirs.push(s);
  }
  s.x0 = Math.min(s.x0, x0); s.z0 = Math.min(s.z0, z0); s.x1 = Math.max(s.x1, x0 + TILE); s.z1 = Math.max(s.z1, z0 + TILE);
  const far = Math.hypot(Math.max(P.x1 - P.x, P.x - P.x0), Math.max(P.z1 - P.z, P.z - P.z0));
  s.until = Math.max(s.until, Math.max(job.t + far / job.speed, _g.world.time) + 0.3);
  _fresh.push(x0, z0);
}
/** fn(x0, z0, x1, z1, stir) for every square that a blow has written. */
export function onStir(fn) { _listeners.add(fn); }
/** ...for all that was written since the last frame at once (who would go through everything he has for each square). A fifth argument, true:
 *  that one square is whole again. */
export function onStirAll(fn) { _wide.add(fn); }
/** The blows still running out: [{ x0, z0, x1, z1, x, z, r, depth, hard, until }]. Empty nearly always. */
export const stirs = () => _stirs;
/** Is the ground at (x, z) moving just now? */
export function stirring(x, z, pad = 0) { for (const s of _stirs) if (x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad) return true; return false; }

/** Once a frame, before what stands on it is moved (game.js updateWorldEffects). */
export function tickStand() {
  if (_f === null) return;
  if (_version !== _f.version) { _version = _f.version; _fresh.length = _healed.length = _stirs.length = 0; for (const fn of _wholes) fn(); } // (whole again)
  if (_fresh.length) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < _fresh.length; i += 2) { const x = _fresh[i], z = _fresh[i + 1]; x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + TILE); z1 = Math.max(z1, z + TILE); _drape(x, z); for (const fn of _listeners) fn(x, z, x + TILE, z + TILE); }
    _fresh.length = 0;
    for (const fn of _wide) fn(x0, z0, x1, z1);
  }
  // (a square that has made room for another is whole again: each by itself, they lie far apart)
  if (_healed.length) {
    for (let i = 0; i < _healed.length; i += 2) { const x = _healed[i], z = _healed[i + 1]; _drape(x, z); for (const fn of _listeners) fn(x, z, x + TILE, z + TILE); for (const fn of _wide) fn(x, z, x + TILE, z + TILE, true); _g.stir?.push({ x0: x, x1: x + TILE, z0: z, z1: z + TILE, until: _g.world.time + 0.6, job: { i: 0, tiles: [] } }); }
    _healed.length = 0;
  }
  if (_stirs.length) { const now = _g.world.time; for (let i = _stirs.length - 1; i >= 0; i--) if (now > _stirs[i].until || now < _stirs[i].born - 1) _stirs.splice(i, 1); } // (before its time: a clock that began anew. An online guest's is put back by some ms now and then, and the blow is still running)
}
const _wholes = new Set();
/** fn(): the ground is whole again all at once (a run that begins anew in the same city). */
export function onWhole(fn) { _wholes.add(fn); }

// ------------------------------------------------------------------ one thing, by its own weight
/** o.g: the height of the ground it rests on, o.v: how fast it goes up. Takes it to h, the ground now under it: falling if that is
 *  deeper, pushed (and a little thrown) if it is higher. True while it is in the air. */
export function settleTo(o, h, dt) {
  if (o.g > h + 0.004) {
    o.v -= WEIGHT * dt; o.g += o.v * dt;
    if (o.g > h) return true;
    o.g = h; o.v = o.v < -2.4 ? -o.v * 0.2 : 0;
    return o.v > 0;
  }
  if (o.v > 0) { o.g = Math.max(h, o.g + o.v * dt); o.v -= WEIGHT * dt; return true; }
  const up = dt > 0 ? (h - o.g) / dt : 0;
  o.g = h; o.v = up > 1.5 ? Math.min(2.4, up * 0.32) : 0;
  return o.v > 0;
}

const _MAX = 0.62;  // rad: nothing leans more than this by the ground's slope alone
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const newStance = () => ({ g: 0, v: 0, pitch: 0, roll: 0, on: false });
/** How something on four corners stands at (x, z) facing yaw (half as long hl, half as wide hw): o.g (height), o.pitch (rotation.x),
 *  o.roll (rotation.z; order YXZ). It lies on what holds it up: over the crest of a rim, or on its two ends across a ditch.
 *  False (and o.on false) where the ground is whole: nothing to write then. */
export function stance(o, x, z, yaw, hl, hw, dt) {
  if (_f === null || !_f.count || !(_tileAt(x, z) || _tileAt(x + hl, z + hl) || _tileAt(x - hl, z - hl))) { if (!o.on) return false; if (Math.abs(o.g) + Math.abs(o.pitch) + Math.abs(o.roll) < 0.01) { o.g = o.v = o.pitch = o.roll = 0; o.on = false; return true; } settleTo(o, 0, dt); o.pitch *= 0.8; o.roll *= 0.8; return true; }
  const s = Math.sin(yaw), c = Math.cos(yaw), G = _g, mid = G.heightAt(x, z);
  const f = G.heightAt(x + s * hl, z + c * hl), b = G.heightAt(x - s * hl, z - c * hl), l = G.heightAt(x + c * hw, z - s * hw), r = G.heightAt(x - c * hw, z + s * hw);
  const h = Math.max((f + b) / 2, (l + r) / 2, mid);
  if (!o.on) { if (h === 0 && f === b && l === r) return false; o.on = true; o.g = 0; o.v = 0; }
  const up = settleTo(o, h, dt), k = up ? Math.min(1, dt * 4) : 1 - Math.exp(-dt * 13);
  o.pitch += (clamp(Math.atan2(b - f, hl * 2), -_MAX, _MAX) - o.pitch) * k;
  o.roll += (clamp(Math.atan2(l - r, hw * 2), -_MAX, _MAX) - o.roll) * k;
  return true;
}
/** Which way is down at (x, z), once the blow is done: out.x, out.z (the way), out.k (how steep: u a u). */
export function downhill(x, z, out, e = 0.7) {
  if (_f === null || !_f.count) { out.x = out.z = out.k = 0; return out; }
  const gx = (_f.restAt(x + e, z) - _f.restAt(x - e, z)) / (2 * e), gz = (_f.restAt(x, z + e) - _f.restAt(x, z - e)) / (2 * e), k = Math.hypot(gx, gz);
  out.k = k; out.x = k > 1e-4 ? -gx / k : 0; out.z = k > 1e-4 ? -gz / k : 0;
  return out;
}
/** Is the track at (x, z) torn up? (Rails bridge a crack, not a hole.) */
export function trackGone(x, z) { if (_f === null || !_f.count) return false; const h = Math.abs(_f.restAt(x, z)); return h > 0.45 || (h > 0.14 && _f.brokenAt(x, z) > 0.5); }
/** How far a train whose nose is d along its line can go before the track is torn up: `reach` if it is whole that far. at(d, out): a place of the
 *  line, [x, z, ..]; dir: 1 or -1, the way it goes; high: the third is its height, and up there no hole matters. */
export function trackAhead(at, d, dir, reach = 12, high = false) {
  if (_f === null || !_f.count) return reach;
  for (let s = 0; s < reach; s += 0.9) { const p = at(d + dir * s, _way); if (!(high && p[2] > 0.6) && trackGone(p[0], p[1])) return Math.max(0, s - 1); }
  return reach;
}
const _way = [0, 0, 0], _lay = { y: 0, a: 0 };
/** A railway car (L long, its nose to (fx, fz)) lies beside its track at (x, z): out.y, the ground under its middle, out.a its slope (+ nose up). */
export function layCar(x, z, fx, fz, L, out = _lay) {
  const h = L * 0.44; lieOn(x - fx * h, z - fz * h, fx, fz, h * 2, out); out.y += Math.tan(out.a) * h; return out;
}
/** Has the ground at (x, z) moved lately? (Who is set down only when something happens to him is set down again.) */
export const moving = (x, z, r = 3) => _stirs.length > 0 && stirring(x, z, r);
const _L = new Float64Array(6);
/** Something long lies from (x, z) along (dx, dz), len long: out.y (the ground under its foot end) and out.a (rad, + up) as it comes to
 *  rest on the two highest places that hold it, its middle between them. */
export function lieOn(x, z, dx, dz, len, out, rest = false) {
  const n = 5;
  if (_f === null || !_f.count) { out.y = out.a = 0; return out; }
  for (let i = 0; i <= n; i++) { const X = x + dx * len * i / n, Z = z + dz * len * i / n; _L[i] = rest ? _f.restAt(X, Z) : _g.heightAt(X, Z); }
  let top = -1e9, a = 0, y = 0;
  for (let i = 0; i < 3; i++) for (let j = 3; j <= n; j++) {
    const k = (_L[j] - _L[i]) / (j - i), m = _L[i] + k * (2.3 - i);
    if (m > top) { top = m; a = k; y = _L[i] - k * i; }
  }
  out.a = len > 0 ? clamp(Math.atan2(a * n, len), -_MAX, _MAX) : 0; out.y = y;
  return out;
}

// ------------------------------------------------------------------ pressed flat in a mesh of many
// Seats, hedges, flower beds and shop fronts that a foot has pressed flat are runs of vertices in a merged mesh, left at the height
// of the street. They are laid over the ground that is there: now, and again after every blow that reaches them.
const _drapes = new Map(), CELL = 8;
const _dkey = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);
/** The corners of pos that the ground's own reader takes down itself (groundSurface.js, what stands low in a mesh of many): not ours to move. */
let _low = null; const _seen = new Map();
function _taken(pos) {
  const low = (_g && _g.surface && _g.surface.low) || null;
  if (low !== _low) { _low = low; _seen.clear(); }
  if (!low || !low.pos || !low.mesh || !low.vert) return null;
  let t = _seen.get(pos);
  if (t === undefined) { t = null; const m = low.pos.findIndex((q) => q.P === pos); if (m >= 0) { t = new Uint8Array(pos.count); for (let i = 0; i < low.vert.length; i++) if (low.mesh[i] === m) t[low.vert[i]] = 1; } _seen.set(pos, t); }
  return t;
}
/** n vertices from `at` on of a position attribute (world coordinates) lie on the ground. */
export function drape(pos, at, n) {
  if (_f === null || !(n > 0)) return;
  const A = pos.array, k = _dkey(A[at * 3], A[at * 3 + 2]), d = { pos, at, n, had: null, a: 0, b: 0 };
  // (its two ends, if it is a long one: a strip of hedge with no corner between them would bridge the hole)
  for (const e of ['a', 'b']) { const p = (at + d.a) * 3; let far = 5; for (let v = 0, o = at * 3; v < n; v++, o += 3) { const l = (A[o] - A[p]) ** 2 + (A[o + 2] - A[p + 2]) ** 2; if (l > far) { far = l; d[e] = v; } } }
  let l = _drapes.get(k); if (!l) _drapes.set(k, l = []);
  l.push(d); _laid(d);
}
function _laid(d) {
  const A = d.pos.array, taken = _taken(d.pos);
  let moved = false, sag = 0;
  if (d.a !== d.b) {
    const p = (d.at + d.a) * 3, q = (d.at + d.b) * 3, hp = restY(A[p], A[p + 2]), hq = restY(A[q], A[q + 2]);
    for (let i = 1; i < 8; i++) { const t = i / 8; sag = Math.max(sag, hp + (hq - hp) * t - restY(A[p] + (A[q] - A[p]) * t, A[p + 2] + (A[q + 2] - A[p + 2]) * t)); }
    if (sag < 0.25) sag = 0;
  }
  for (let v = 0, o = d.at * 3; v < d.n; v++, o += 3) {
    if (taken && taken[d.at + v]) continue;
    const h = restY(A[o], A[o + 2]) - sag, was = d.had ? d.had[v] : 0;
    if (Math.abs(h - was) < 0.01) continue;
    if (!d.had) d.had = new Float32Array(d.n);
    A[o + 1] += h - was; d.had[v] = h; moved = true;
  }
  if (moved) { d.pos.addUpdateRange(d.at * 3, d.n * 3); d.pos.needsUpdate = true; }
}
// (a run belongs to the square its first corner is in; one that reaches over from the next is found from there)
function _drape(x0, z0) {
  if (!_drapes.size) return;
  const cx = Math.floor(x0 / CELL), cz = Math.floor(z0 / CELL);
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const l = _drapes.get(i * 8192 + j); if (l) for (const d of l) _laid(d); }
}

// ------------------------------------------------------------------ what lies there as one broad thing
// A kiosk, a platform: too broad for one height. It lies on the plane that fits the ground best, low enough that little of it is
// left in the air.
const _P = new Float64Array(13), _RX = [0, 1, .707, 0, -.707, -1, -.707, 0, .707, .5, 0, -.5, 0], _RZ = [0, 0, .707, 1, .707, 0, -.707, -1, -.707, 0, .5, 0, -.5];
/** How a round thing of radius r lies at (x, z): out.y (its middle), and the turn that lays it on the slope in q. */
export function bedAt(x, z, r, out, q, max = 0.34, gap = 0.3, rest = false) {
  if (_f === null || !_f.count) { out.y = 0; q.identity(); return out; }
  let m = 0, a = 0, b = 0;
  for (let i = 0; i < 13; i++) { const X = x + _RX[i] * r, Z = z + _RZ[i] * r, h = rest ? _f.restAt(X, Z) : _g.heightAt(X, Z); _P[i] = h; m += h; a += h * _RX[i]; b += h * _RZ[i]; }
  m /= 13; a /= 4.5; b /= 4.5; // (the sum of the squares along either way)
  const k = Math.hypot(a, b) / r, f = k > max ? max / k : 1; a *= f; b *= f;
  let hang = 0; for (let i = 0; i < 13; i++) hang = Math.max(hang, m + a * _RX[i] + b * _RZ[i] - _P[i]);
  out.y = m - Math.max(0, hang - gap); q.setFromUnitVectors(_up, _n.set(-a / r, 1, -b / r).normalize());
  return out;
}

// ------------------------------------------------------------------ the slope of it
const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();
/** The turn that takes "up" to the slope of the ground at (x, z), at most `max` rad; rest: as it will lie. Into out (a Quaternion). */
export function slopeQuat(x, z, out, max = 0.5, e = 0.6, rest = false) {
  if (_f === null || !_f.count) return out.identity();
  const H = rest ? _f : _g, at = rest ? 'restAt' : 'heightAt';
  const gx = (H[at](x + e, z) - H[at](x - e, z)) / (2 * e), gz = (H[at](x, z + e) - H[at](x, z - e)) / (2 * e), k = Math.hypot(gx, gz), m = Math.tan(max);
  const f = k > m ? m / k : 1;
  return out.setFromUnitVectors(_up, _n.set(-gx * f, 1, -gz * f).normalize());
}
/** Is the square whole, and those its neighbours that are nearer than r? (What stands there need not ask further.) */
export const wholeAt = (x, z, r = 1) => _f === null || !_f.count || !(_tileAt(x - r, z - r) || _tileAt(x + r, z - r) || _tileAt(x - r, z + r) || _tileAt(x + r, z + r));
