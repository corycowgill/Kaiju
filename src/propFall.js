// Trees, lamp posts, signals, benches and parked cars go down under a blow: they are the city's static props, thousands
// of them drawn as instanced tiles (city.js _instanceStaticClones), and nothing in the game could touch them. The kaiju
// stamped on a row of trees, laid the block round it flat, and the trees stood there green.
//
// Each prop knows its places in the tiles it is drawn by. Felled, it tips away from the blow about its foot in half a
// second (a parked car is stamped flat where it stands) and stays so: no draw more, no object more.
//
// The ground under them may go too (groundStand.js): what lies or stands where a blow has broken it is set down anew, on what
// holds it up now. A tree at the edge of a hole goes over into it; a bench or a parked car sinks and tips with its pavement.
import * as THREE from 'three';
import { onStir, onWhole, broken, groundY, restY, brokenY, stirring, settleTo, lieOn, downhill, slopeQuat, bedAt } from './groundStand.js';

const CELL = 14, SHOW = 90, TIP = 0.55;   // (SHOW: this many tip over at once to be seen; the rest of a big blast lie down at once)
let _grid = new Map(), _down = new Map(), _tipping = [], _n = 0, _world = null, _longest = 0, _tallest = 0;
const _Q = new THREE.Quaternion(), _I = new THREE.Matrix4(), _L = { y: 0, a: 0 }, _D = { x: 0, z: 0, k: 0 };
const _M = new THREE.Matrix4(), _T = new THREE.Matrix4(), _R = new THREE.Matrix4(), _ax = new THREE.Vector3();
const _key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);

/** A new city: nothing stands yet. */
export function resetFallingProps(world = null) { _grid = new Map(); _down = new Map(); _tipping = []; _n = 0; _longest = _tallest = 0; _world = world; if (world) { world.railCuts = []; world.fellHooks = []; } }
/** parts: [{ ims: [InstancedMesh...], i }]; (x, z): its foot; h: how tall; long: its longer side on the ground; y: the floor it stands on. */
export function addFallingProp(x, z, h, long, parts, car = null, y = 0) {
  const k = _key(x, z);
  let c = _grid.get(k);
  if (!c) _grid.set(k, c = []);
  // Taller than it is wide, it tips over (a tree, a lamp). Low and long, it is stamped flat (a car, a bench). Long and
  // man-high or more, it comes down where it is (the elevated railway, its stations, a kiosk)
  const how = long <= h * 1.25 ? 'tip' : h < 1.1 ? 'flat' : 'drop', near = how === 'drop' ? long * 0.34 : 0;
  _longest = Math.max(_longest, near); _tallest = Math.max(_tallest, how === 'tip' ? h : near);
  // (k: 0 it stands, 1 it lies; g: the height of the ground it is posed at, a: how that slopes along it, q: across it, ox, oz: how far it has slid)
  c.push({ x, y, z, h, how, near, parts, car, was: null, t: 0, ax: 0, az: 0, to: 0, sink: 0, k: 0, g: 0, v: 0, a: 0, q: null, ox: 0, oz: 0, slid: 0 });
  _n++;
}
/** The parked car nearest (x, z) that still stands, within reach, or null: { x, z, r, label, len, take() -> a Group standing where it stood }. */
export function nearestParked(x, z, reach) {
  let best = null, bd = reach * reach, bc = null;
  for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
    const c = _grid.get(cx * 8192 + cz);
    if (c) for (const p of c) { if (!p.car) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; bc = c; } }
  }
  return best && { x: best.x, z: best.z, r: 1.5, label: best.car.label, len: best.car.len, take: () => _lift(best, bc) };
}
/** Out of its tiles and into a Group of its own. */
function _lift(p, cell) {
  const q = cell.indexOf(p);
  if (q < 0) return null; // (flattened meanwhile)
  cell[q] = cell[cell.length - 1]; cell.pop(); _n--;
  const t = _tipping.indexOf(p); if (t >= 0) _tipping.splice(t, 1); // (it was sinking with its pavement)
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
  for (const { ims, i } of p.parts) {
    const m = new THREE.Mesh(ims[0].geometry, ims[0].material); m.matrixAutoUpdate = false; m.receiveShadow = true;
    ims[0].getMatrixAt(i, _M); m.matrix.makeTranslation(-p.x, 0, -p.z).multiply(_M); g.add(m);
    for (const im of ims) { im.setMatrixAt(i, _T.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; }
  }
  return g;
}
export function fallingPropCount() { return _n; }

/** How p, as it was built, is turned and moved to lie (k: 1), stand (0) or go over (between) where it is now: into _T. */
function _turn(p, k) {
  _T.makeTranslation(p.x + p.ox, p.y - p.sink * k + p.g, p.z + p.oz);
  if (p.q) _T.multiply(_R.makeRotationFromQuaternion(p.how === 'tip' && k > 0 ? _Q.identity().slerp(p.q, 1 - k) : p.q));
  if (p.how === 'tip') _T.multiply(_R.makeRotationAxis(_ax.set(p.ax, 0, p.az), (p.to + p.a) * k));
  else {
    if (p.how === 'drop' && k > 0) _T.multiply(_R.makeRotationAxis(_ax.set(p.ax, 0, p.az), p.to * k));
    _T.multiply(_M.makeScale(1 + 0.05 * k, 1 - (p.how === 'drop' ? 0.74 : 0.66) * k, 1 + 0.05 * k));
  }
  return _T.multiply(_M.makeTranslation(-p.x, -p.y, -p.z));
}
function _pose(p, k) {
  p.k = k; _turn(p, k);
  let n = 0;
  for (const { ims, i } of p.parts) {
    _M.multiplyMatrices(_T, p.was[n++]);
    for (const im of ims) { im.setMatrixAt(i, _M); im.instanceMatrix.needsUpdate = true; }
  }
}
/** Its parts as they were built: read back from how they are drawn now, and not kept (there are thousands of them). */
function _recall(p) {
  if (p.was) return;
  _I.copy(_turn(p, p.k)).invert();
  p.was = p.parts.map(({ ims, i }) => { const m = new THREE.Matrix4(); ims[0].getMatrixAt(i, m); return m.premultiply(_I); });
}
function _lies(p) {
  p.was = null;
  if (!p.k) return;
  const k = _key(p.x + p.ox, p.z + p.oz); let c = _down.get(k); if (!c) _down.set(k, c = []); c.push(p);
}
/** Out of the list of what is moving: nothing may stand in it twice. */
function _still(p) { const q = _tipping.indexOf(p); if (q >= 0) { _tipping[q] = _tipping[_tipping.length - 1]; _tipping.pop(); } }
/** Down it goes, its top toward (dx, dz), after `wait` s. */
function _over(p, dx, dz, wait) {
  _still(p); // (it was sinking with its pavement)
  p.ax = -dz; p.az = dx;
  p.to = p.how === 'drop' ? (Math.random() - 0.5) * 0.22 : -(1.42 + Math.random() * 0.13);
  if (!p.y && _world?.isWater?.(p.x, p.z)) p.sink = p.h * 1.3; // (a moored boat goes down)
  if (p.how === 'drop' && p.h > 2) { _world?.railCuts?.push([p.x, p.z]); _world?.spawnDustBurst?.(new THREE.Vector3(p.x, 1, p.z), 4, 4); }
  _recall(p); p.v = 0;
  if (_tipping.length < SHOW) { p.t = -wait; _tipping.push(p); } else { _ground(p, 1, 0, true); _pose(p, 1); _lies(p); }
}
/** The ground under p, standing or lying (k): on the way there (dt), or there at once (rest). True while it still moves. */
function _ground(p, k, dt, rest = false) {
  if (!broken() && !p.g && !p.q && !p.a) return false;
  const x = p.x + p.ox, z = p.z + p.oz;
  if (p.how === 'tip' && k > 0) {
    lieOn(x, z, p.az, -p.ax, p.h * 0.92, _L, rest);
    if (rest) { p.g = _L.y; p.a = _L.a; return false; }
    const a = p.a; p.a += (_L.a - p.a) * (1 - Math.exp(-dt * 8));
    return settleTo(p, _L.y, dt) || Math.abs(p.a - a) > 0.002;
  }
  if (p.how === 'drop') bedAt(x, z, Math.max(0.6, p.near * 1.3), _L, _Q, 0.3, 0.25, rest); // (a platform, a kiosk: into the hole with it, its far end under the pavement)
  else { slopeQuat(x, z, _Q, p.how === 'tip' ? 0.3 : 0.6, 0.5, rest); _L.y = rest ? restY(x, z) : groundY(x, z); }
  const q = p.q || (p.q = new THREE.Quaternion());
  if (rest) { p.g = _L.y; q.copy(_Q); return false; }
  const w = Math.abs(q.dot(_Q)); q.slerp(_Q, 1 - Math.exp(-dt * 10));
  return settleTo(p, _L.y, dt) || w < 0.99999;
}
/** What lies on a steep side slides down it, a few paces. */
function _slide(p, dt) {
  if (p.how === 'drop' || p.slid > 2.6 || !broken()) return false;
  downhill(p.x + p.ox, p.z + p.oz, _D);
  if (_D.k < 0.5) return false;
  const v = Math.min(3.4, 1.2 + p.slid * 2) * dt; p.slid += v; p.ox += _D.x * v; p.oz += _D.z * v;
  return true;
}
/** A blow has broken the ground between (x0, z0) and (x1, z1). */
function _stir(x0, z0, x1, z1) {
  // (what is drawn in one piece with others has no place of its own here: it goes down by the same call a foot makes)
  if (_world?.fellHooks?.length) for (let i = 0; i < 4; i++) { const x = x0 + (i & 1 ? 6 : 2), z = z0 + (i & 2 ? 6 : 2); if (Math.abs(restY(x, z)) > 0.3 && brokenY(x, z) > 0.5) for (const f of _world.fellHooks) f(x, z, 2.4); }
  const c0 = Math.floor(x0 / CELL), c1 = Math.floor(x1 / CELL), d0 = Math.floor(z0 / CELL), d1 = Math.floor(z1 / CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
    const c = _grid.get(cx * 8192 + cz);
    if (c) for (let q = c.length - 1; q >= 0; q--) {
      const p = c[q];
      if (p.x < x0 || p.x >= x1 || p.z < z0 || p.z >= z1) continue;
      const h = restY(p.x, p.z), b = brokenY(p.x, p.z);
      if (b < 0.5 && Math.abs(h) < 0.04 && !p.g && !p.q) continue;
      downhill(p.x, p.z, _D, 0.8);
      if (p.how === 'tip' ? h < -0.45 || b > 1.3 || (b > 0.5 && _D.k > 0.42) : p.how === 'drop' && p.h > 1.5 && h < -0.9) {
        c[q] = c[c.length - 1]; c.pop(); _n--;
        const a = Math.random() * 6.283, w = _D.k > 0.12; // (into the hole: that way its foot gives)
        _over(p, w ? _D.x : Math.cos(a), w ? _D.z : Math.sin(a), 0.1 + Math.random() * 0.3);
      } else _again(p);
    }
  }
  const R = _tallest;
  for (let cx = Math.floor((x0 - R) / CELL); cx <= Math.floor((x1 + R) / CELL); cx++) for (let cz = Math.floor((z0 - R) / CELL); cz <= Math.floor((z1 + R) / CELL); cz++) {
    const c = _down.get(cx * 8192 + cz);
    if (c) for (let q = c.length - 1; q >= 0; q--) {
      const p = c[q], r = p.how === 'tip' ? p.h : p.near + 0.6, x = p.x + p.ox, z = p.z + p.oz;
      if (x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) continue;
      c[q] = c[c.length - 1]; c.pop(); _again(p);
    }
  }
}
/** Where it stands or lies already, on other ground. */
function _again(p) {
  if (p.was) return; // (on its way down: it sees to the ground itself)
  _recall(p);
  if (_tipping.length < SHOW * 2) { p.t = 9; p.v = 0; _tipping.push(p); } else { _ground(p, p.k, 0, true); _pose(p, p.k); _lies(p); }
}
onStir(_stir);
onWhole(() => { for (const G of [_grid, _down]) for (const c of G.values()) for (const p of c) if (p.g || p.q || p.a || p.was) { _still(p); _recall(p); p.g = p.a = p.v = 0; p.q = null; _pose(p, p.k); p.was = null; } });
/** Everything within r of (x, z) goes down, away from it. Returns how many did. */
export function fellProps(x, z, r) {
  for (const f of _world?.fellHooks || []) f(x, z, r); // (what moves by itself and is no prop: the river's boats)
  if (!_n || !(r > 0)) return 0;
  let n = 0;
  const R = r + _longest;
  for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
    const c = _grid.get(cx * 8192 + cz);
    if (!c) continue;
    for (let q = c.length - 1; q >= 0; q--) {
      const p = c[q], dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > r + p.near) continue;
      c[q] = c[c.length - 1]; c.pop(); _n--; n++;
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * (d < 1 ? 6 : 0.9);
      _over(p, -Math.cos(a), -Math.sin(a), Math.min(0.25, d * 0.006));
    }
  }
  return n;
}
export function tickFallingProps(dt) {
  if (!(dt > 0)) return;
  for (let q = _tipping.length - 1; q >= 0; q--) {
    const p = _tipping[q];
    p.t += dt;
    if (p.t < 0) continue;
    const u = !p.k && p.t >= 9 ? 0 : Math.min(1, p.t / (p.how === 'flat' ? 0.14 : TIP * (0.7 + p.h * 0.12))); // (0: it only sinks with the ground it stands on)
    // (slow to go, and it bounces once off the ground)
    const k = p.how !== 'tip' ? u * u : u < 0.8 ? (u / 0.8) ** 2.2 : 1 - 0.05 * Math.sin((u - 0.8) / 0.2 * Math.PI);
    // (it lies, or stands, and nothing moves it just now: it is kept while the ground round it may still go, and asked now and then)
    if (p.calm && k === p.k && (p.calm = (p.calm + 1) % 5)) continue;
    const g0 = p.g, a0 = p.a, qx = p.q ? p.q.x : 0, qz = p.q ? p.q.z : 0; // (ground that gives by a hair moves it without a fall)
    const moves = _ground(p, k, dt), slides = u >= 1 && _slide(p, dt);
    if (moves || slides || k !== p.k || p.moved || p.g !== g0 || p.a !== a0 || (p.q && (p.q.x !== qx || p.q.z !== qz))) _pose(p, k); // (each pose sends its mesh's places to the card)
    p.moved = moves || slides; p.calm = p.moved || k !== p.k ? 0 : 1;
    if ((u >= 1 || !u) && !moves && !slides && !(broken() && stirring(p.x + p.ox, p.z + p.oz, 2))) { _lies(p); _tipping[q] = _tipping[_tipping.length - 1]; _tipping.pop(); }
  }
}
