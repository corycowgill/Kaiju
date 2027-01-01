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
const _fresh = [], _stirs = [], _listeners = new Set(), _wide = new Set();
export const WEIGHT = 15;          // u/s2: what falls into a hole falls a little slower than it would (everything here is small, and seen from far up)

/** A new city, its ground made (game.js); null: none. */
export function standOn(ground) {
  _g = ground && ground.field ? ground : null; _f = _g && _g.field;
  _fresh.length = _stirs.length = 0; _loose.length = 0; _drapes.clear(); _beds.clear(); _sinking.clear();
  if (_f) { _f.onTile = _written; _version = _f.version; }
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
/** ...for all that was written since the last frame at once (who would go through everything he has for each square). */
export function onStirAll(fn) { _wide.add(fn); }
/** The blows still running out: [{ x0, z0, x1, z1, x, z, r, depth, hard, until }]. Empty nearly always. */
export const stirs = () => _stirs;
/** Is the ground at (x, z) moving just now? */
export function stirring(x, z, pad = 0) { for (const s of _stirs) if (x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad) return true; return false; }

/** Once a frame, before what stands on it is moved (game.js updateWorldEffects). */
export function tickStand(dt) {
  if (_f === null) return;
  if (_version !== _f.version) { _version = _f.version; _fresh.length = _stirs.length = 0; for (const fn of _wholes) fn(); } // (whole again)
  if (_fresh.length) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < _fresh.length; i += 2) { const x = _fresh[i], z = _fresh[i + 1]; x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + TILE); z1 = Math.max(z1, z + TILE); _drape(x, z); for (const fn of _listeners) fn(x, z, x + TILE, z + TILE); }
    _fresh.length = 0;
    for (const o of _beds) if (o.x + o.r > x0 && o.x - o.r < x1 && o.z + o.r > z0 && o.z - o.r < z1) _bed(o);
    for (const fn of _wide) fn(x0, z0, x1, z1);
  }
  if (_stirs.length) { const now = _g.world.time; for (let i = _stirs.length - 1; i >= 0; i--) if (now > _stirs[i].until || now < _stirs[i].born) _stirs.splice(i, 1); }
  if (_loose.length) _tickLoose(dt);
  if (_sinking.size) _tickBeds(dt);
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

// ------------------------------------------------------------------ what lies loose, by the hundred
// { x, z, g, pose(o) }: set down on the new ground one by one, as many at once as show; the rest lie there already.
const _loose = [];
const AT_ONCE = 260;
/** o lies on ground that is changing: it falls or rises with it. o: { x, z, g (the height it is posed at now), pose(o) (writes it) }.
 *  A thing already on its way is not taken twice. */
export function loosen(o) {
  if (o.loose) return;
  if (_loose.length < AT_ONCE) { o.loose = true; o.v = 0; o.lt = 0; _loose.push(o); return; }
  o.g = restY(o.x, o.z); o.pose(o);
}
function _tickLoose(dt) {
  for (let i = _loose.length - 1; i >= 0; i--) {
    const o = _loose[i], was = o.g;
    o.lt += dt;
    const air = settleTo(o, _g.heightAt(o.x, o.z), dt);
    if (o.g !== was) o.pose(o);
    if (!air && o.lt > 0.25 && !stirring(o.x, o.z)) { o.loose = false; _loose[i] = _loose[_loose.length - 1]; _loose.pop(); }
  }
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
// A house pressed flat, the merged wreckage of a tower, a boat on a lawn: too broad for one height. It lies on the plane that fits
// the new ground best, low enough that little of it is left in the air.
const _beds = new Set(), _sinking = new Set(), _gap = new Float64Array(25), _hs = new Float64Array(25), _M = new THREE.Matrix4();
/** o: { x, z, rot, hw, hd (its footprint), gap (how far it may hang free), pose(M) (M: what has become of where it lay; once a frame while it
 *  sinks) }. From now on it goes down with the ground. */
export function bedDown(o) {
  if (_f === null) return;
  o.g = o.v = o.gx = o.gz = 0; o.tg = o.tx = o.tz = 0;
  o.r = Math.hypot(o.hw, o.hd); _beds.add(o);
  if (_f.count) _bed(o);
}
export function unbed(o) { _beds.delete(o); _sinking.delete(o); }
function _bed(o) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  let m = 0, a = 0, b = 0, q = 0;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const u = (i / 2 - 1) * 0.92, v = (j / 2 - 1) * 0.92, h = _f.restAt(o.x + c * u * o.hw + s * v * o.hd, o.z - s * u * o.hw + c * v * o.hd);
    _hs[i * 5 + j] = h; m += h; a += h * u; b += h * v; q += u * u;
  }
  m /= 25; a = clamp(a / q / o.hw, -0.34, 0.34); b = clamp(b / q / o.hd, -0.34, 0.34); // (the slope along its own two sides)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) _gap[i * 5 + j] = m + a * (i / 2 - 1) * 0.92 * o.hw + b * (j / 2 - 1) * 0.92 * o.hd - _hs[i * 5 + j];
  _gap.sort();
  const tg = m - Math.max(0, _gap[22] - (o.gap ?? 0.4)), tx = a * c + b * s, tz = b * c - a * s;
  if (Math.abs(tg - o.tg) + Math.abs(tx - o.tx) * o.r + Math.abs(tz - o.tz) * o.r < 0.02) return;
  o.tg = tg; o.tx = tx; o.tz = tz; _sinking.add(o);
}
const _P = new Float64Array(13), _RX = [0, 1, .707, 0, -.707, -1, -.707, 0, .707, .5, 0, -.5, 0], _RZ = [0, 0, .707, 1, .707, 0, -.707, -1, -.707, 0, .5, 0, -.5];
/** The same for a round thing of radius r, asked for where it is now: out.y (its middle), and the turn that lays it on the slope in q. */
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
function _tickBeds(dt) {
  for (const o of _sinking) {
    const air = settleTo(o, o.tg, dt), k = 1 - Math.exp(-dt * 8);
    o.gx += (o.tx - o.gx) * k; o.gz += (o.tz - o.gz) * k;
    const rest = !air && Math.abs(o.tx - o.gx) + Math.abs(o.tz - o.gz) < 0.002;
    if (rest) { o.gx = o.tx; o.gz = o.tz; _sinking.delete(o); }
    _q.setFromUnitVectors(_up, _n.set(-o.gx, 1, -o.gz).normalize());
    o.pose(_M.makeTranslation(o.x, o.g, o.z).multiply(_R.makeRotationFromQuaternion(_q)).multiply(_T.makeTranslation(-o.x, 0, -o.z)));
  }
}

// ------------------------------------------------------------------ small help for the matrices
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _T = new THREE.Matrix4(), _R = new THREE.Matrix4();
/** The turn that takes "up" to the slope of the ground at (x, z), at most `max` rad; rest: as it will lie. Into out (a Quaternion). */
export function slopeQuat(x, z, out, max = 0.5, e = 0.6, rest = false) {
  if (_f === null || !_f.count) return out.identity();
  const H = rest ? _f : _g, at = rest ? 'restAt' : 'heightAt';
  const gx = (H[at](x + e, z) - H[at](x - e, z)) / (2 * e), gz = (H[at](x, z + e) - H[at](x, z - e)) / (2 * e), k = Math.hypot(gx, gz), m = Math.tan(max);
  const f = k > m ? m / k : 1;
  return out.setFromUnitVectors(_up, _n.set(-gx * f, 1, -gz * f).normalize());
}
/** What a blow has done to the square (x, z) lies in: out[0] the deepest, out[1] the highest place of it. False: it is whole. */
export function squareOf(x, z, out) {
  const p = _f === null ? -1 : _f.page(Math.floor(x / TILE), Math.floor(z / TILE));
  if (p < 0) { out[0] = out[1] = 0; return false; }
  out[0] = _f.lo[p]; out[1] = _f.hi[p]; return true;
}
/** Is the square whole, and those its neighbours that are nearer than r? (What stands there need not ask further.) */
export const wholeAt = (x, z, r = 1) => _f === null || !_f.count || !(_tileAt(x - r, z - r) || _tileAt(x + r, z - r) || _tileAt(x - r, z + r) || _tileAt(x + r, z + r));

// ------------------------------------------------------------------ what has a body in the physics
// The bodies' floor is flat and stays so: a collider of the broken ground would have to be made anew with every blow, under
// hundreds of sleeping bodies. What lies there is only drawn lower (or higher), and turned with the slope, by the time it has come
// down to the street: a heap goes down with the ground under it, each piece by what holds it up.
/** rec: { gr } a piece about r in size whose body is at (x, y, z). True: it has moved, draw it again (drawnPiece). */
export function sinkPiece(rec, x, y, z, r, rests, dt) {
  let o = rec.gr;
  const whole = wholeAt(x, z, r * 0.5);
  if (!o) { if (whole) return false; o = rec.gr = { g: 0, v: 0, q: new THREE.Quaternion(), x, z }; }
  else if (whole && !o.g && o.q.w > 0.99999) { rec.gr = null; return true; }
  const k = 1 - clamp((y - r - 2) / 7, 0, 1), e = r * 0.5;
  let h = groundY(x, z);
  if (r > 0.9) h = Math.max(h, (groundY(x + e, z) + groundY(x - e, z)) / 2, (groundY(x, z + e) + groundY(x, z - e)) / 2);
  h *= k;
  const g = o.g, w = o.q.w;
  if (rests) settleTo(o, h, dt); else { o.g += (h - o.g) * Math.min(1, dt * 12); o.v = 0; }
  slopeQuat(x, z, _q, r < 7 ? 0.36 * k : 0, Math.max(0.6, e)); o.q.slerp(_q, 1 - Math.exp(-dt * 7));
  const moved = Math.abs(o.g - g) > 0.002 || Math.abs(o.q.w - w) > 1e-6 || o.x !== x || o.z !== z;
  o.x = x; o.z = z;
  return moved;
}
/** Its matrix M as it is to be drawn (into out), or M itself. */
export function drawnPiece(rec, M, out) {
  const o = rec.gr;
  if (!o) return M;
  return out.makeTranslation(o.x, o.g, o.z).multiply(_R.makeRotationFromQuaternion(o.q)).multiply(_T.makeTranslation(-o.x, 0, -o.z)).multiply(M);
}

// ------------------------------------------------------------------ what lies there as one instance of many
/** A set of matrices lying about: { mats: [arrays of 16 numbers each, the parts of one thing at the same place in each], g: the height of the
 *  ground each was laid on, n: how many, moved(i, dy) }. Those in the square are set down on the ground as it is now. */
export function stirMany(S, x0, z0, x1, z1) {
  const m = S.mats[0];
  if (!m) return;
  for (let i = 0, o = 0; i < S.n; i++, o += 16) {
    const x = m[o + 12], z = m[o + 14];
    if (x < x0 || x >= x1 || z < z0 || z >= z1 || (m[o] === 0 && m[o + 5] === 0 && m[o + 10] === 0)) continue;
    if (Math.abs(restY(x, z) - S.g[i]) < 0.01) continue;
    loosen({ x, z, g: S.g[i], v: 0, lt: 0, loose: false, S, i, pose: _poseOne });
  }
}
function _poseOne(t) {
  const { S, i } = t, o = i * 16, m = S.mats[0];
  if (Math.abs(m[o + 12] - t.x) > 0.01 || Math.abs(m[o + 14] - t.z) > 0.01) return; // (another lies in its place by now)
  const dy = t.g - S.g[i];
  for (const a of S.mats) a[o + 13] += dy;
  S.g[i] = t.g; S.moved(i, dy);
}
