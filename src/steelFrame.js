// The steel inside a tower: what holds it up once its concrete is gone, and how it bends, leans and goes.
//
// structure.js answers "does this cell hold or not" and nothing in between. Here the building's cells are gathered
// into a few hundred nodes (points with a weight), tied to their neighbours by links:
//   column  up and down      girder  sideways      brace  corner to corner (what keeps a frame square)
// A link pushes or pulls as hard as it has to, up to its limit. Past that it gives, and stays at its new length: bent.
// Given too much, it tears. Part of its strength is concrete, which a blow strips off (the health of the structure's
// cells), and part is steel, which has to be bent and broken. So a tower cut at the foot stands on bare bars, sags
// over the hole, leans a little further with every blow, and goes over the way it leans.
//
// The game (city.js, _steel*) draws the building through the bend of these nodes until it goes; then its lengths are
// handed to the rigid-body world as they are, where they are, going as they were.
//
// Between the columns lie the floors, a few to a node (F.fl). They do not hold the tower up, but they hold its columns
// straight: with its floors gone a column buckles sooner. A floor is carried by the girders round it. With those torn on one
// side it sags, then hangs, then drops: onto the floor below, which carries so many and no more, and goes with them when it
// has too much. So one lost floor can empty a bay down to the ground, and take the columns with it.
//
// No three.js, no randomness, no clock. Coordinates: the structure's own grid, with x and z from the middle of the plan.

export const STEEL_TUNE = {
  max: [6, 16],        // most nodes across, and up
  steel: 0.25,         // share of a link's strength that is left when its concrete is gone
  stretch: 0.42,       // how far a link gives, as a share of its length, before it tears (a squashed column: half as much again)
  // (by what it is, x stretch: a column buckles and folds; a girder goes at its joint, long before the beam itself would)
  joint: [1.12, 0.78, 0.9],
  // a tower of reinforced concrete: stiff walls round its lifts, brittle everywhere, thin bars that hold little once it has cracked
  concrete: { joint: [0.62, 0.42, 0.45], steel: 0.17, core: 2.4, rim: 0.94, holds: 0.75 },
  margin: 7,         // a column carries its load this many times over (structure.js safety)
  spring: 0.02,        // the give, as a share of its length, at which a link is at its limit
  bars: 2,           // what a plain blow does to the bars of a node that has no concrete left, at its middle
  push: 3,             // u/s a plain blow gives the nodes it lands on
  shove: 4,            // how much harder a shove pushes than a punch
  sway: 0.15,           // u/s it gives the top of the building
  doomed: 0.24,        // strength left once the building's health is spent
  hinge: 0,          // of that loss, what the far side of the building feels
  tilt: 0.8,           // pull toward its wound, against gravity, on the top of a frame with nothing left about it: which way it goes is never in doubt
  soft: 0.8,           // strength steel loses in a fire
  go: 0.2,             // its top this far out of place, as a share of its height: it is falling
  floor: 0.1,          // what a floor weighs, against all of its node
  holds: 1.5,          // fallen floors a sound floor carries before it goes with them
  braced: 0.7,         // share of its strength a column keeps with no floor left to hold it straight
  sub: 8,              // steps of the sum in a sixtieth of a second
};
const T = STEEL_TUNE, COLUMN = 0, GIRDER = 1, BRACE = 2;

/** The frame of structure S (structure.js, whole or damaged). g: the gravity it stands in. concrete: it is of that, not of steel. */
export function createSteel(S, g, concrete = false) {
  const { nx, ny, nz, sx, sy, sz } = S, across = (k) => (k <= T.max[0] ? k : Math.ceil(k / 2)), fx = across(nx), fy = Math.min(T.max[1], ny), fz = across(nz), L = nx * nz;
  const W = nx * sx, D = nz * sz, H = ny * sy, G = fx * fy * fz;
  const of = new Int32Array(S.N).fill(-1);          // cell -> node
  const nodeAt = new Int32Array(G).fill(-1), sum = [];
  for (let i = 0; i < S.N; i++) {
    if (!S.solid[i]) continue;
    const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0;
    const gx = (ix * fx / nx) | 0, gy = (iy * fy / ny) | 0, gz = (iz * fz / nz) | 0, k = gx + fx * (gz + fz * gy);
    let n = nodeAt[k];
    if (n < 0) { n = nodeAt[k] = sum.length; sum.push({ gx, gy, gz, n: 0, x: 0, y: 0, z: 0, cells: [] }); }
    const q = sum[n]; q.n++; q.x += (ix + 0.5) * sx - W / 2; q.y += (iy + 0.5) * sy; q.z += (iz + 0.5) * sz - D / 2; q.cells.push(i); of[i] = n;
  }
  const n = sum.length, base = sum.filter((q) => q.gy === 0), all = n + base.length;
  const M = concrete ? T.concrete : null, J = (M || T).joint;
  const F = { concrete, give0: J.map((k) => k * T.stretch), bone: M ? M.steel : T.steel, holds: T.holds * (M ? M.holds : 1), core: new Uint8Array(n), S, n, all, fx, fy, fz, W, D, H, g, of, nodeAt, cells: sum.map((q) => q.cells), lv: Uint8Array.from(sum.concat(base), (q) => q.gy), at: sum.map((q) => [q.gx, q.gy, q.gz]),
    x: new Float64Array(all * 3), p: new Float64Array(all * 3), v: new Float64Array(all * 3), x0: null, w: new Float64Array(all), con: new Float32Array(all).fill(1), heat: new Float32Array(all), bare: new Uint8Array(n),
    m: 0, bent: 0, torn: 0, hold: 1, wear: new Float32Array(all), tilt: [0, 0], side: [0, 0], t: 0, calm: 0, asleep: false, burn: null, events: [], events2: [], hanging: false, loose: null, dirty: false };
  const mean = S.solidCount / n;                    // cells in a node: what "one block's weight" is here
  sum.forEach((q, i) => { F.x[i * 3] = q.x / q.n; F.x[i * 3 + 1] = q.y / q.n; F.x[i * 3 + 2] = q.z / q.n; F.w[i] = mean / q.n; });
  base.forEach((q, k) => { const i = n + k, j = nodeAt[q.gx + fx * q.gz]; F.x[i * 3] = F.x[j * 3]; F.x[i * 3 + 1] = -F.x[j * 3 + 1]; F.x[i * 3 + 2] = F.x[j * 3 + 2]; });   // (the foundation: it never moves)
  // What each node's columns were built to carry: everything above, as the structure's own design has it (S.cap, S.str)
  const carry = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let lo = ny; for (const c of F.cells[i]) lo = Math.min(lo, (c / L) | 0);
    for (const c of F.cells[i]) if (((c / L) | 0) === lo) carry[i] += S.cap[c] / S.str[c] / 2.7;
    carry[i] /= mean;
    { let q = 0; for (const c of F.cells[i]) if (S.str[c] > 1.5) q++; F.core[i] = q > F.cells[i].length * 0.4 ? 1 : 0; }
  }
  const A = [], B = [], K = [], node = (x, y, z) => (x < 0 || z < 0 || x >= fx || z >= fz || y >= fy ? -1 : y < 0 ? -1 : nodeAt[x + fx * (z + fz * y)]);
  const link = (a, b, k) => { if (a >= 0 && b >= 0) { A.push(a); B.push(b); K.push(k); } };
  base.forEach((q, k) => {
    const i = n + k; link(i, node(q.gx, 0, q.gz), COLUMN);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) link(i, node(q.gx + dx, 0, q.gz + dz), BRACE);
  });
  for (let i = 0; i < n; i++) {
    const [x, y, z] = F.at[i];
    link(i, node(x, y + 1, z), COLUMN); link(i, node(x + 1, y, z), GIRDER); link(i, node(x, y, z + 1), GIRDER);
    for (const [dx, dy, dz] of [[1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1]]) link(i, node(x + dx, y + dy, z + dz), BRACE);
  }
  const m = F.m = A.length;
  F.a = Int32Array.from(A); F.b = Int32Array.from(B); F.kind = Uint8Array.from(K);
  F.L0 = new Float64Array(m); F.rest = new Float64Array(m); F.lim = new Float64Array(m); F.k = new Float64Array(m); F.give = new Float32Array(m); F.force = new Float32Array(m); F.dead = new Uint8Array(m); F.isBent = new Uint8Array(m);
  // (a low tower's bars are as slight as its load: with a tall one's it would never have come down)
  const least = 0.45 * fy, reach = 3 + 0.2 * fy;
  for (let i = 0; i < m; i++) {
    const a = F.a[i], b = F.b[i], up = Math.max(a < n ? F.lv[a] : -1, F.lv[b]) === (a < n ? F.lv[a] : -1) ? a : b, load = K[i] === COLUMN ? carry[up] : 0;
    F.L0[i] = Math.hypot(F.x[a * 3] - F.x[b * 3], F.x[a * 3 + 1] - F.x[b * 3 + 1], F.x[a * 3 + 2] - F.x[b * 3 + 2]) || 1;
    F.lim[i] = (K[i] === COLUMN ? T.margin * Math.max(least, load) : K[i] === GIRDER ? reach : reach * 0.8) * g * (M ? ((a >= n || F.core[a]) && F.core[b] ? M.core : M.rim) : 1);
    F.k[i] = F.lim[i] / (T.spring * F.L0[i]);
    F.rest[i] = F.L0[i] + load * g / F.k[i];        // (built to the right height with its load on)
  }
  // (settled before anyone sees it)
  F.floors = Math.max(1, Math.min(3, Math.round(H / fy / 1.1)));
  F.fl = new Uint8Array(n).fill(F.floors); F.pile = new Float32Array(n); F.sag = new Float32Array(n); F.sagT = new Float32Array(n); F.drops = []; F.brace = new Float32Array(m).fill(1);
  F.gird = Array.from({ length: n }, () => []); F.post = Array.from({ length: n }, () => []);
  for (let i = 0; i < m; i++) { const to = K[i] === GIRDER ? F.gird : K[i] === COLUMN ? F.post : null; if (to) for (const j of [F.a[i], F.b[i]]) if (j < n) to[j].push(i); }
  F.p.set(F.x);
  F.quiet = true;
  for (let i = 0; i < 80; i++) { _sub(F, 1 / 480, i & 1); for (let j = 0; j < F.v.length; j++) F.v[j] *= 0.88; }
  F.quiet = false;
  F.v.fill(0); F.x0 = F.x.slice();
  return F;
}

function _limit(F, i) {
  const a = F.a[i], b = F.b[i], c = F.con[a] < F.con[b] ? F.con[a] : F.con[b], h = F.heat[a] > F.heat[b] ? F.heat[a] : F.heat[b], u = F.give[i] / F.give0[F.kind[i]];
  // (hold: what is left of the frame about its wound as the building's health goes; above that it is as strong as ever, so it
  // goes over from where it was cut, and not to its knees everywhere at once)
  const held = 1 - (1 - F.hold) * (F.wear[a] > F.wear[b] ? F.wear[a] : F.wear[b]);
  return F.lim[i] * F.brace[i] * held * (F.bone * (1 - T.soft * h) + (1 - F.bone) * c * (1 - 0.6 * h)) * (1 - 0.45 * (u < 1 ? u : 1));
}
function _tear(F, i) {
  if (F.dead[i]) return;
  F.dead[i] = 1; F.torn++; F.dirty = true;
  if (F.kind[i] !== BRACE && F.events.length < 40) F.events.push({ type: 'tear', a: F.a[i], b: F.b[i] });
}
function _sub(F, h, back) {
  const { x, p, v, w, n, m, a: A, b: B, rest, dead, L0, give, force, kind, k: K, con, quiet, g } = F, hh = h * h, tx = F.tilt[0], tz = F.tilt[1];
  for (let i = 0; i < n; i++) {
    const k = i * 3; v[k + 1] -= g * h;
    if (tx || tz) { const u = x[k + 1] / F.H * h; v[k] += tx * u; v[k + 2] += tz * u; }
    p[k] = x[k]; p[k + 1] = x[k + 1]; p[k + 2] = x[k + 2];
    x[k] += v[k] * h; x[k + 1] += v[k + 1] * h; x[k + 2] += v[k + 2] * h;
  }
  for (let q = 0; q < m; q++) {
    const i = back ? m - 1 - q : q; if (dead[i]) continue;
    const a = A[i], b = B[i], wa = w[a], wb = w[b], ws = wa + wb, ka = a * 3, kb = b * 3;
    const dx = x[ka] - x[kb], dy = x[ka + 1] - x[kb + 1], dz = x[ka + 2] - x[kb + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = K[i];
    let c = d - rest[i], f = k * (c < 0 ? -c : c);  // (c over 0: pulled; under: squashed)
    if (!quiet) {
      const most = _limit(F, i);
      if (f > most) {
        // past its limit: it holds with what it has, and the rest of the change is for good
        const over = (f - most) / k, s = c < 0 ? -1 : 1; rest[i] += s * over; c = s * most / k; f = most; give[i] += over / L0[i];
        if (a < n) con[a] = Math.max(0, con[a] - over * 0.25); if (b < n) con[b] = Math.max(0, con[b] - over * 0.25);
        if (!F.isBent[i] && give[i] > 0.03) { F.isBent[i] = 1; F.bent++; if (kind[i] !== BRACE && F.events.length < 40) F.events.push({ type: 'bend', a, b }); }
        if (give[i] > F.give0[kind[i]] * (d < L0[i] ? 1.5 : 1) || d < L0[i] * 0.5) { _tear(F, i); continue; }
      }
      force[i] += (f / most - force[i]) * 0.03;
    }
    const e = c * k * hh / (1 + k * hh * ws) / d;
    x[ka] -= dx * e * wa; x[ka + 1] -= dy * e * wa; x[ka + 2] -= dz * e * wa; x[kb] += dx * e * wb; x[kb + 1] += dy * e * wb; x[kb + 2] += dz * e * wb;
  }
  const keep = 1 - 0.3 * h;
  for (let i = 0; i < n; i++) {
    const k = i * 3; let drag = 1;
    if (x[k + 1] < 1) { x[k + 1] = 1; if (p[k + 1] < 1) p[k + 1] = 1; drag = 1 - 9 * h; }
    v[k] = (x[k] - p[k]) / h * keep * drag; v[k + 1] = (x[k + 1] - p[k + 1]) / h * keep; v[k + 2] = (x[k + 2] - p[k + 2]) / h * keep * drag;
  }
}

/** One sixtieth of a second. Returns false once it stands still (nothing to draw anew, nothing to work out). */
export function stepSteel(F) {
  if (F.asleep) return false;
  const dt = 1 / 60, h = dt / T.sub;
  F.t += dt;
  if (F.burn) _burning(F, dt);
  _floors(F, dt);
  for (let s = 0; s < T.sub; s++) _sub(F, h, s & 1);
  if (F.dirty) { F.dirty = false; _islands(F); }
  let most = 0; for (let j = 0; j < F.n * 3; j++) { const q = F.v[j] < 0 ? -F.v[j] : F.v[j]; if (q > most) most = q; }
  F.calm = most < 0.12 && !F.burn && !F.hanging ? F.calm + dt : 0;
  if (F.calm > 0.6) { F.asleep = true; F.v.fill(0); }
  return true;
}
/** How well the floors of node i are held (0: by nothing), and from which side: out = [x, z], toward what holds them. */
export function floorHold(F, i, out) {
  let h = 0; out[0] = out[1] = 0;
  for (const e of F.gird[i]) {
    if (F.dead[e]) continue;
    const j = F.a[e] === i ? F.b[e] : F.a[e]; if (!F.w[j]) continue;
    const u = F.bare[j] ? 0.5 : 1, dx = F.x0[j * 3] - F.x0[i * 3], dz = F.x0[j * 3 + 2] - F.x0[i * 3 + 2], l = Math.hypot(dx, dz) || 1;
    h += u; out[0] += dx / l * u; out[1] += dz / l * u;
  }
  return h;
}
function _straight(F, i) { for (const e of F.post[i]) { const a = F.a[e], b = F.b[e], s = (j) => (j < F.n ? F.fl[j] / F.floors : 1); F.brace[e] = T.braced + (1 - T.braced) * (s(a) + s(b)) / 2; } }
/** k floors of node i, and what lay on them, are on their way to the one below. */
function _drop(F, i, k, type) {
  const load = k + F.pile[i], [x, y, z] = F.at[i]; F.fl[i] -= k; F.pile[i] = 0; _straight(F, i);
  F.w[i] = 1 / Math.max(0.4, 1 / F.w[i] - T.floor * load);
  F.drops.push({ x, z, y, load, t: Math.sqrt(2 * F.H / F.fy / F.g) });
  if (F.events2.length < 40) F.events2.push({ type, i, n: k, load });
}
const _fh = [0, 0];
function _floors(F, dt) {
  F.hanging = false;
  for (let i = 0; i < F.n; i++) {
    if (!F.fl[i] || !F.w[i]) continue;
    if (!F.bare[i]) {
      // (its walls stand: it goes only under what has come down on it)
      if (F.pile[i] > F.holds * Math.max(0.3, F.con[i])) { F.con[i] = Math.max(0.1, F.con[i] - 0.35); _drop(F, i, F.fl[i], 'pancake'); }
      else if (F.lv[i] > 0 && F.post[i].some((e) => F.dead[e] && F.b[e] === i) && F.con[i] < 0.97) {
        // (the column under it has gone: it hangs from its neighbours, and not for long)
        F.hanging = true; F.sagT[i] += dt; if (F.sagT[i] > 0.7 + 0.9 * ((i * 0.377) % 1)) { F.sagT[i] = 0; F.con[i] = Math.max(0.1, F.con[i] - 0.2); _drop(F, i, 1, 'pancake'); }
      }
      continue;
    }
    const held = floorHold(F, i, _fh), most = held >= 2 ? 0.22 : held >= 0.9 ? 0.85 : 1, was = F.sag[i];
    F.sag[i] += (most * (1 + 0.3 * ((i * 0.618) % 1)) - was) * Math.min(1, dt * 1.6);
    if (Math.abs(F.sag[i] - was) > 2e-4) F.hanging = true;
    if (held < 0.9 || F.pile[i] > F.holds * 0.5 || (held < 1.6 && F.floors - F.fl[i] < 1)) {
      F.hanging = true; F.sagT[i] += dt;
      if (F.sagT[i] > 0.3 + 0.5 * ((i * 0.377 + F.fl[i] * 0.29) % 1)) { F.sagT[i] = 0; _drop(F, i, 1, 'floor'); }
    }
  }
  for (let k = F.drops.length - 1; k >= 0; k--) {
    const d = F.drops[k]; F.hanging = true;
    if ((d.t -= dt) > 0) continue;
    const j = d.y > 0 ? F.nodeAt[d.x + F.fx * (d.z + F.fz * (d.y - 1))] : -1;
    if (j < 0 && d.y <= 0) { F.drops.splice(k, 1); continue; }
    if (j < 0 || !F.w[j] || !F.fl[j]) { d.y--; d.t = 0.12; continue; }     // (no floor there either: further down)
    // (it lands: a jolt, more weight, and less concrete to carry it)
    F.drops.splice(k, 1); F.pile[j] += d.load; F.con[j] = Math.max(0.05, F.con[j] - 0.05 * d.load); F.v[j * 3 + 1] -= Math.min(4, 1.1 * d.load);
    F.w[j] = 1 / (1 / F.w[j] + T.floor * d.load);
    if (F.events2.length < 40) F.events2.push({ type: 'land', i: j, n: 0, load: d.load });
  }
}
/** How hard node i is being bent, 0..1 and over: the worst of its columns and girders, by what each can take. */
export function strainOf(F, i) { let s = 0; for (const l of [F.post[i], F.gird[i]]) for (const e of l) { const u = F.dead[e] ? 1 : F.give[e] / F.give0[F.kind[e]]; if (u > s) s = u; } return s; }
export function wakeSteel(F) { F.asleep = false; F.calm = 0; }

/** What is left of its strength about its wound (1: all). As a tree is felled: what stands beside the notch gives, what is
 *  on the far side of it is the hinge. (No wound: its foot, all round.) */
export function weaken(F, hold) {
  if (Math.abs(hold - F.hold) < 0.004) return;
  const cut = []; for (let i = 0; i < F.n; i++) if (F.bare[i]) cut.push(F.at[i]);
  F.wear.fill(0);
  for (let i = 0; i < F.n; i++) {
    const [x, y, z] = F.at[i]; let near = cut.length ? 0 : y < 2 ? 1 : 0;
    for (const [cx, cy, cz] of cut) { const dy = Math.abs(cy - y); if (dy > 1) continue; const d = Math.max(Math.abs(cx - x), Math.abs(cz - z)); near = Math.max(near, d <= 1 ? 1 : d <= 2 ? 0.6 : T.hinge); }
    F.wear[i] = near;
  }
  F.hold = hold; _aim(F); wakeSteel(F);
}
/** Which way it goes: F.side, the sum of the blows. Cut, it goes over its wound, toward whoever cut it; shoved, away from them. */
function _aim(F) {
  const [x, z] = F.side, l = Math.hypot(x, z), k = T.tilt * (F.shoved || 1) * (1 - F.hold) * F.g * Math.min(1, l / 0.6);
  F.tilt = l > 1e-3 ? [x / l * k, z / l * k] : [0, 0];
}
/** The nodes that no link ties to the ground any more: F.loose (a list), or null. */
function _islands(F) {
  const { n, all, m, a, b, dead } = F, seen = new Uint8Array(all), next = F._next || (F._next = Array.from({ length: all }, () => [])), q = [];
  for (const l of next) l.length = 0;
  for (let i = 0; i < m; i++) if (!dead[i]) { next[a[i]].push(b[i]); next[b[i]].push(a[i]); }
  for (let i = n; i < all; i++) { seen[i] = 1; q.push(i); }
  while (q.length) for (const j of next[q.pop()]) if (!seen[j]) { seen[j] = 1; q.push(j); }
  F.loose = null;
  for (let i = 0; i < n; i++) if (!seen[i] && F.w[i] > 0) (F.loose || (F.loose = [])).push(i);
}
/** Nodes that have left (they are pieces now, or dust): they weigh on nothing and nothing is tied to them. */
export function dropNodes(F, list) {
  const gone = new Set(list);
  for (let i = 0; i < F.m; i++) if (!F.dead[i] && (gone.has(F.a[i]) || gone.has(F.b[i]))) F.dead[i] = 1;
  for (const i of list) { F.w[i] = 0; F.x[i * 3] = F.x0[i * 3]; F.x[i * 3 + 1] = F.x0[i * 3 + 1]; F.x[i * 3 + 2] = F.x0[i * 3 + 2]; F.v[i * 3] = F.v[i * 3 + 1] = F.v[i * 3 + 2] = 0; F.x[i * 3 + 1] = Math.max(1, F.x[i * 3 + 1]); }
  F.loose = null;
}

/** The structure has lost health or cells: the concrete round each node is what its cells have left. Returns the nodes just stripped. */
export function stripSteel(F) {
  const S = F.S, out = [];
  for (let i = 0; i < F.n; i++) {
    const l = F.cells[i]; let c = 0, up = 0;
    for (const j of l) if (S.id[j] === 1) { up++; c += S.hp0[j] > 0 ? S.hp[j] / S.hp0[j] : 0; }
    c /= l.length; if (c < F.con[i] - 1e-4) { F.con[i] = c; wakeSteel(F); }
    if (!F.bare[i] && up <= l.length * 0.5) { F.bare[i] = 1; F.con[i] = 0; out.push(i); wakeSteel(F); }
  }
  return out;
}
/** A blow at (x, y, z) of radius r going (dx, dz); power: against a plain blow (1). The bars it finds bare it bends and
 *  breaks, and all of it is pushed. bareWas: which nodes were bare before it landed. shove: it pushes more than it cuts
 *  (a charge, a falling neighbour). */
export function strikeSteel(F, x, y, z, r, dx, dz, power, bareWas, shove = false) {
  const R = r + 0.5 * Math.max(F.W / F.fx, F.H / F.fy, F.D / F.fz), hit = Math.min(3, power) * (shove ? T.shove : 1);
  { const k = shove ? 3 * power : -power; F.shoved = shove && power > 0.5 ? 2 : power > 0.5 ? 1 : F.shoved || 1; F.side[0] += dx * k; F.side[1] += dz * k; _aim(F); }
  let worst = null;
  for (let i = 0; i < F.n; i++) {
    if (!F.w[i]) continue;
    const k = i * 3, d = Math.hypot(F.x[k] - x, F.x[k + 1] - y, F.x[k + 2] - z), u = F.x0[k + 1] / F.H;
    F.v[k] += dx * T.sway * hit * u; F.v[k + 2] += dz * T.sway * hit * u;
    if (d >= R) continue;
    const q = (1 - d / R) ** 2;
    F.v[k] += dx * T.push * hit * q; F.v[k + 2] += dz * T.push * hit * q;
    if (bareWas[i] && q > 0.04) (worst || (worst = new Map())).set(i, q);
  }
  // (and it knocks out the floors it finds there, one a blow, the lowest first)
  if (worst) for (const [i, q] of worst) if (q > 0.12 && F.fl[i] && power > 0.4) _drop(F, i, 1, 'floor');
  if (worst) for (let e = 0; e < F.m; e++) {
    if (F.dead[e]) continue;
    const q = Math.max(worst.get(F.a[e]) || 0, worst.get(F.b[e]) || 0);
    if (!q) continue;
    F.give[e] += q * T.bars * F.give0[F.kind[e]] * power; F.isBent[e] = 1;
    if (F.give[e] > F.give0[F.kind[e]]) _tear(F, e);
  }
  wakeSteel(F);
}
/** A fire on the levels about y: the steel there softens over `secs`. */
export function burnSteel(F, y, secs) { if (!F.burn) { F.burn = { y, secs }; wakeSteel(F); } }
function _burning(F, dt) {
  const { y, secs } = F.burn, R = Math.max(5, F.H * 0.16);
  for (let i = 0; i < F.n; i++) { const d = Math.abs(F.x0[i * 3 + 1] - y); if (d < R) F.heat[i] = Math.min(1, F.heat[i] + dt / secs * (1.2 - 0.5 * d / R)); }
}

/** How it stands: { top (how far its top is out of place), lean: [x, z] (which way), drop (share of it that has come
 *  down by most of a storey), sag, speed (of its top) }. */
export function steelState(F) {
  const { x, x0, v, n, fy } = F, step = F.H / fy; let k = 0, lx = 0, lz = 0, drop = 0, live = 0, sag = 0, sp = 0;
  let hi = 0; for (let i = 0; i < n; i++) if (F.w[i] && F.lv[i] > hi) hi = F.lv[i];
  for (let i = 0; i < n; i++) {
    if (!F.w[i]) continue;
    const q = i * 3, dy = x0[q + 1] - x[q + 1]; live++;
    if (dy > step * 0.7) drop++; if (dy > sag) sag = dy;
    if (F.lv[i] >= hi - 1) { k++; lx += x[q] - x0[q]; lz += x[q + 2] - x0[q + 2]; sp += Math.hypot(v[q], v[q + 1], v[q + 2]); }
  }
  k = k || 1; lx /= k; lz /= k;
  return { top: Math.hypot(lx, lz), lean: [lx, lz], drop: live ? drop / live : 1, sag, speed: sp / k, live };
}
/** Is it past saving: over by a good part of its height, or a good part of it coming down? */
export function steelGoing(F, s = steelState(F)) { return s.top > T.go * F.H || s.drop > 0.45 || (s.speed > 9 && s.top > 0.08 * F.H) || s.live < F.n * 0.4; }
/** The level its fall starts from: the lowest whose nodes are, on the whole, most of a unit out of place, or cut through. */
export function steelBreak(F) {
  const off = new Float64Array(F.fy), cnt = new Float64Array(F.fy);
  for (let i = 0; i < F.n; i++) if (F.w[i]) { const q = i * 3, l = F.lv[i]; cnt[l]++; off[l] += Math.hypot(F.x[q] - F.x0[q], F.x[q + 1] - F.x0[q + 1], F.x[q + 2] - F.x0[q + 2]); }
  const far = Math.max(0.8, 0.3 * F.H / F.fy);
  for (let l = 1; l < F.fy; l++) if (cnt[l] && off[l] / cnt[l] > far) return Math.min(l, F.fy - 2);
  return 1;
}

/** Where a set of nodes is now against where it was built, as one rigid thing: { from: its middle then, to: its middle
 *  now, q: how it has turned [x, y, z, w], v: how it is going, spin }. */
export function poseOf(F, nodes) {
  const { x, x0, v, w } = F, a = [0, 0, 0], b = [0, 0, 0], u = [0, 0, 0]; let M = 0;
  for (const i of nodes) { const m = w[i] > 0 ? 1 / w[i] : 1; M += m; for (let e = 0; e < 3; e++) { a[e] += x0[i * 3 + e] * m; b[e] += x[i * 3 + e] * m; u[e] += v[i * 3 + e] * m; } }
  M = M || 1; for (let e = 0; e < 3; e++) { a[e] /= M; b[e] /= M; u[e] /= M; }
  // (the turn that best carries the one onto the other: a few rounds of small turns toward it)
  const q = [0, 0, 0, 1]; let I = 0, s = [0, 0, 0];
  for (let r = 0; r < 24; r++) {
    let cx = 0, cy = 0, cz = 0, dot = 0;
    for (const i of nodes) {
      const k = i * 3, [px, py, pz] = _turn(q, x0[k] - a[0], x0[k + 1] - a[1], x0[k + 2] - a[2]), rx = x[k] - b[0], ry = x[k + 1] - b[1], rz = x[k + 2] - b[2];
      cx += py * rz - pz * ry; cy += pz * rx - px * rz; cz += px * ry - py * rx; dot += px * rx + py * ry + pz * rz;
    }
    const f = 1 / (Math.abs(dot) + 1e-6), ox = cx * f, oy = cy * f, oz = cz * f, an = Math.hypot(ox, oy, oz);
    if (an < 1e-6) break;
    const c = Math.min(an, 0.8), sn = Math.sin(c / 2) / an, tx = ox * sn, ty = oy * sn, tz = oz * sn, tw = Math.cos(c / 2), [qx, qy, qz, qw] = q;
    q[0] = tw * qx + tx * qw + ty * qz - tz * qy; q[1] = tw * qy - tx * qz + ty * qw + tz * qx; q[2] = tw * qz + tx * qy - ty * qx + tz * qw; q[3] = tw * qw - tx * qx - ty * qy - tz * qz;
    const l = Math.hypot(...q); for (let e = 0; e < 4; e++) q[e] /= l;
  }
  for (const i of nodes) {
    const k = i * 3, rx = x[k] - b[0], ry = x[k + 1] - b[1], rz = x[k + 2] - b[2], vx = v[k] - u[0], vy = v[k + 1] - u[1], vz = v[k + 2] - u[2];
    s[0] += ry * vz - rz * vy; s[1] += rz * vx - rx * vz; s[2] += rx * vy - ry * vx; I += rx * rx + ry * ry + rz * rz;
  }
  return { from: a, to: b, q, v: u, spin: I > 1e-6 ? s.map((e) => Math.max(-2, Math.min(2, e / I))) : [0, 0, 0] };
}
function _turn(q, x, y, z) {
  const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x);
  return [x + q[3] * tx + q[1] * tz - q[2] * ty, y + q[3] * ty + q[2] * tx - q[0] * tz, z + q[3] * tz + q[0] * ty - q[1] * tx];
}

/** How far each corner of the grid of nodes is from where it was built, into out (4 numbers a corner; (fx+1) * (fz+1)
 *  to a level, fy+1 levels): what a wall is drawn through. A corner goes where the nodes round it carry it. */
export function bendOf(F, out) {
  const { fx, fy, fz, nodeAt, x, x0, w } = F, cx = fx + 1, cz = fz + 1, sx = F.W / fx, sy = F.H / fy, sz = F.D / fz, J = F._J || (F._J = new Float64Array(F.n * 9));
  // each node's own bend: how its neighbours stand to it now, against how they did (three columns)
  for (let i = 0; i < F.n; i++) {
    const [gx, gy, gz] = F.at[i], k = i * 3;
    for (let e = 0; e < 3; e++) {
      let c = 0, ux = 0, uy = 0, uz = 0;
      for (const s of [-1, 1]) {
        const X = gx + (e === 0 ? s : 0), Y = gy + (e === 1 ? s : 0), Z = gz + (e === 2 ? s : 0);
        if (X < 0 || Y < 0 || Z < 0 || X >= fx || Y >= fy || Z >= fz) continue;
        const j = nodeAt[X + fx * (Z + fz * Y)]; if (j < 0 || !w[j]) continue;
        const q = j * 3, l = (x0[q + e] - x0[k + e]) || 1; ux += (x[q] - x0[q] - x[k] + x0[k]) / l; uy += (x[q + 1] - x0[q + 1] - x[k + 1] + x0[k + 1]) / l; uz += (x[q + 2] - x0[q + 2] - x[k + 2] + x0[k + 2]) / l; c++;
      }
      c = c || 1; const o = i * 9 + e * 3, lim = (a) => (a > 1.2 ? 1.2 : a < -1.2 ? -1.2 : a); J[o] = lim(ux / c); J[o + 1] = lim(uy / c); J[o + 2] = lim(uz / c);
    }
  }
  for (let y = 0; y <= fy; y++) for (let z = 0; z <= fz; z++) for (let X = 0; X <= fx; X++) {
    const o = (X + cx * (z + cz * y)) * 4; let c = 0, ax = 0, ay = 0, az = 0;
    if (y > 0 || true) for (let dy = -1; dy <= 0; dy++) for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) {
      const gx = X + dx, gy = y + dy, gz = z + dz;
      if (gx < 0 || gy < 0 || gz < 0 || gx >= fx || gy >= fy || gz >= fz) continue;
      const i = nodeAt[gx + fx * (gz + fz * gy)]; if (i < 0 || !w[i]) continue;
      const k = i * 3, j = i * 9, rx = X * sx - F.W / 2 - x0[k], ry = y * sy - x0[k + 1], rz = z * sz - F.D / 2 - x0[k + 2];
      ax += x[k] - x0[k] + J[j] * rx + J[j + 3] * ry + J[j + 6] * rz; ay += x[k + 1] - x0[k + 1] + J[j + 1] * rx + J[j + 4] * ry + J[j + 7] * rz; az += x[k + 2] - x0[k + 2] + J[j + 2] * rx + J[j + 5] * ry + J[j + 8] * rz; c++;
    }
    c = c || 1; const foot = y === 0 ? 0 : 1;       // (its foot is in the ground)
    out[o] = ax / c * foot; out[o + 1] = ay / c * foot; out[o + 2] = az / c * foot; out[o + 3] = 1;
  }
  return out;
}
