// Trees, lamp posts, signals, benches and parked cars go down under a blow: they are the city's static props, thousands
// of them drawn as instanced tiles (city.js _instanceStaticClones), and nothing in the game could touch them. The kaiju
// stamped on a row of trees, laid the block round it flat, and the trees stood there green.
//
// Each prop knows its places in the tiles it is drawn by. Felled, it tips away from the blow about its foot in half a
// second (a parked car is stamped flat where it stands) and stays so: no draw more, no object more.
import * as THREE from 'three';

const CELL = 14, SHOW = 90, TIP = 0.55;   // (SHOW: this many tip over at once to be seen; the rest of a big blast lie down at once)
let _grid = new Map(), _tipping = [], _n = 0, _world = null, _longest = 0;
const _M = new THREE.Matrix4(), _T = new THREE.Matrix4(), _R = new THREE.Matrix4(), _ax = new THREE.Vector3();
const _key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);

/** A new city: nothing stands yet. */
export function resetFallingProps(world = null) { _grid = new Map(); _tipping = []; _n = 0; _longest = 0; _world = world; if (world) { world.railCuts = []; world.fellHooks = []; } }
/** parts: [{ ims: [InstancedMesh...], i }]; (x, z): its foot; h: how tall; long: its longer side on the ground; y: the floor it stands on. */
export function addFallingProp(x, z, h, long, parts, car = null, y = 0) {
  const k = _key(x, z);
  let c = _grid.get(k);
  if (!c) _grid.set(k, c = []);
  // Taller than it is wide, it tips over (a tree, a lamp). Low and long, it is stamped flat (a car, a bench). Long and
  // man-high or more, it comes down where it is (the elevated railway, its stations, a kiosk)
  const how = long <= h * 1.25 ? 'tip' : h < 1.1 ? 'flat' : 'drop', near = how === 'drop' ? long * 0.34 : 0;
  _longest = Math.max(_longest, near);
  c.push({ x, y, z, h, how, near, parts, car, was: null, t: 0, ax: 0, az: 0, to: 0, sink: 0 });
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
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
  for (const { ims, i } of p.parts) {
    const m = new THREE.Mesh(ims[0].geometry, ims[0].material); m.matrixAutoUpdate = false; m.receiveShadow = true;
    ims[0].getMatrixAt(i, _M); m.matrix.makeTranslation(-p.x, 0, -p.z).multiply(_M); g.add(m);
    for (const im of ims) { im.setMatrixAt(i, _T.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; }
  }
  return g;
}
export function fallingPropCount() { return _n; }

function _pose(p, k) {
  if (p.how === 'tip') _R.makeRotationAxis(_ax.set(p.ax, 0, p.az), p.to * k);
  else {
    _R.makeRotationAxis(_ax.set(p.ax, 0, p.az), p.how === 'drop' ? p.to * k : 0);
    _R.multiply(_M.makeScale(1 + 0.05 * k, 1 - (p.how === 'drop' ? 0.74 : 0.66) * k, 1 + 0.05 * k));
  }
  _T.makeTranslation(p.x, p.y - p.sink * k, p.z).multiply(_R).multiply(_M.makeTranslation(-p.x, -p.y, -p.z));
  let n = 0;
  for (const { ims, i } of p.parts) {
    _M.multiplyMatrices(_T, p.was[n++]);
    for (const im of ims) { im.setMatrixAt(i, _M); im.instanceMatrix.needsUpdate = true; }
  }
}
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
      p.ax = Math.sin(a); p.az = -Math.cos(a);           // (the way it falls is across this)
      p.to = p.how === 'drop' ? (Math.random() - 0.5) * 0.22 : -(1.42 + Math.random() * 0.13);
      if (!p.y && _world?.isWater?.(p.x, p.z)) p.sink = p.h * 1.3; // (a moored boat goes down)
      if (p.how === 'drop' && p.h > 2) { _world?.railCuts?.push([p.x, p.z]); _world?.spawnDustBurst?.(new THREE.Vector3(p.x, 1, p.z), 4, 4); }
      p.was = p.parts.map(({ ims, i }) => { const m = new THREE.Matrix4(); ims[0].getMatrixAt(i, m); return m; });
      if (_tipping.length < SHOW) { p.t = -Math.min(0.25, d * 0.006); _tipping.push(p); } else { _pose(p, 1); p.was = null; }
    }
  }
  return n;
}
export function tickFallingProps(dt) {
  for (let q = _tipping.length - 1; q >= 0; q--) {
    const p = _tipping[q];
    p.t += dt;
    if (p.t < 0) continue;
    const u = Math.min(1, p.t / (p.how === 'flat' ? 0.14 : TIP * (0.7 + p.h * 0.12)));
    // (slow to go, and it bounces once off the ground)
    const k = p.how !== 'tip' ? u * u : u < 0.8 ? (u / 0.8) ** 2.2 : 1 - 0.05 * Math.sin((u - 0.8) / 0.2 * Math.PI);
    _pose(p, k);
    if (u >= 1) { p.was = null; _tipping[q] = _tipping[_tipping.length - 1]; _tipping.pop(); }
  }
}
