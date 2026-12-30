// Which way through the streets leads to the kaiju. Units steer by sight (militaryMotion.js): straight at it, round a
// corner if need be. In a dense city that ended at the first wall: tanks and howitzers stood behind a block for the whole
// wave. So: a grid of the open ground, and on it the distance on foot to the kaiju, filled outward from where it stands
// every second or two, a slice of the grid a frame. A unit that gets nowhere asks it for the way.
// No three.js: plain numbers, so node can test it.
// (a side street is four units from wall to wall, and lies at an angle to the grid)
const CELL = 1.9, PAD = 0.3, EVERY = 1.6, SLICE = 9000, FAR = 65535;

export function createStreetFlow(world) {
  const B = world.bounds;
  if (!B || !Array.isArray(world.buildings)) return null;
  const x0 = B.minX, z0 = B.minZ, nx = Math.ceil((B.maxX - x0) / CELL), nz = Math.ceil((B.maxZ - z0) / CELL), n = nx * nz;
  const solid = new Uint8Array(n), wet = new Uint8Array(n);       // (how many buildings stand on a cell; water)
  const at = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  const cellsOf = new Map();
  for (const b of world.buildings) {
    if (b.destroyed || b.isBridge || b.overhead || b.h < 1) continue;
    const o = b.obb, hw = (o ? o.hw : b.w / 2) + PAD, hd = (o ? o.hd : b.d / 2) + PAD, c = o ? o.c : 1, s = o ? o.s : 0;
    const rx = Math.abs(hw * c) + Math.abs(hd * s), rz = Math.abs(hw * s) + Math.abs(hd * c), mine = [];
    for (let j = Math.max(0, Math.floor((b.z - rz - z0) / CELL)); j <= Math.min(nz - 1, Math.floor((b.z + rz - z0) / CELL)); j++) for (let i = Math.max(0, Math.floor((b.x - rx - x0) / CELL)); i <= Math.min(nx - 1, Math.floor((b.x + rx - x0) / CELL)); i++) {
      const dx = x0 + (i + 0.5) * CELL - b.x, dz = z0 + (j + 0.5) * CELL - b.z;
      if (Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd) { const k = j * nx + i; if (solid[k] < 255) { solid[k]++; mine.push(k); } }
    }
    cellsOf.set(b, mine);
  }
  if (world.isWater) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (world.isWater(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL)) wet[j * nx + i] = 1;
  if (world.cut) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (world.cut(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL)) wet[j * nx + i] = 1;
  const open = (k) => !solid[k] && !wet[k];
  // The streets proper: the largest stretch of open ground that hangs together (a pier or a courtyard is an island, and
  // with the kaiju in the river beside a pier the way led nowhere)
  const main = new Uint8Array(n);
  {
    const seen = new Uint8Array(n), q = new Int32Array(n);
    let best = [], most = 0;
    for (let k0 = 0; k0 < n; k0 += 7) {
      if (seen[k0] || !open(k0)) continue;
      let h = 0, t = 0;
      q[t++] = k0; seen[k0] = 1;
      while (h < t) { const k = q[h++], i = k % nx; for (const m of [i + 1 < nx ? k + 1 : -1, i > 0 ? k - 1 : -1, k + nx, k - nx]) if (m >= 0 && m < n && !seen[m] && open(m)) { seen[m] = 1; q[t++] = m; } }
      if (t > most) { most = t; best = q.slice(0, t); }
      if (most > n / 2) break;
    }
    for (const k of best) main[k] = 1;
  }
  let dist = new Uint16Array(n).fill(FAR), next = new Uint16Array(n), ready = false;
  const queue = new Int32Array(n);
  let head = 0, tail = 0, busy = false, wait = 0, lx = 1e9, lz = 1e9;
  const STEP = [1, 0, 5, -1, 0, 5, 0, 1, 5, 0, -1, 5, 1, 1, 7, 1, -1, 7, -1, 1, 7, -1, -1, 7];
  function start(x, z) {
    for (const [b, cells] of cellsOf) if (b.destroyed) { for (const k of cells) { solid[k]--; if (open(k)) main[k] = 1; } cellsOf.delete(b); }
    next.fill(FAR); head = tail = 0;
    // (from the open ground round its feet: it may stand in the ruins of a block, or in the river)
    const ci = Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / CELL))), cj = Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / CELL)));
    for (let r = 0; r < 160 && !tail; r += 4) for (let j = Math.max(0, cj - r - 3); j <= Math.min(nz - 1, cj + r + 3); j++) for (let i = Math.max(0, ci - r - 3); i <= Math.min(nx - 1, ci + r + 3); i++) { const k = j * nx + i; if (main[k] && open(k) && next[k] === FAR) { next[k] = 0; queue[tail++] = k; } }
    lx = x; lz = z; busy = tail > 0;
  }
  function fill(budget) {
    while (head < tail && budget-- > 0) {
      const k = queue[head++], i = k % nx, j = (k / nx) | 0, d = next[k];
      for (let q = 0; q < 24; q += 3) {
        const a = i + STEP[q], b = j + STEP[q + 1];
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const m = b * nx + a, e = d + STEP[q + 2];
        // (first come, all but nearest: a queue and no heap; good to a cell or two)
        if (next[m] !== FAR || !open(m)) continue;
        // (not through the crack between two corners)
        if (STEP[q + 2] === 7 && !open(j * nx + a) && !open(b * nx + i)) continue;
        next[m] = Math.min(FAR - 1, e); queue[tail++] = m;
      }
    }
    if (head >= tail) { const t = dist; dist = next; next = t; busy = false; ready = true; }
  }
  return {
    cells: n,
    /** Once a frame. (x, z): the kaiju. */
    update(dt, x, z) {
      wait -= dt;
      if (busy) fill(SLICE);
      else if (wait <= 0 && (!ready || Math.hypot(x - lx, z - lz) > 5 || wait < -6)) { wait = EVERY; start(x, z); }
    },
    /** The way on from (x, z): writes out.x, out.z (a unit vector); false where there is none. */
    way(x, z, out) {
      if (!ready) return false;
      let k = at(x, z);
      if (k < 0) return false;
      let best = dist[k], bi = 0, bj = 0;
      const i = k % nx, j = (k / nx) | 0, reach = best === FAR ? 3 : 2; // (standing on a closed cell: the nearest open one)
      if (best === 0) return false;
      for (let b = Math.max(0, j - reach); b <= Math.min(nz - 1, j + reach); b++) for (let a = Math.max(0, i - reach); a <= Math.min(nx - 1, i + reach); a++) {
        const m = b * nx + a, v = dist[m];
        if (v === FAR) continue;
        // (two cells off only when the one between is open)
        if (best !== FAR && (Math.abs(a - i) > 1 || Math.abs(b - j) > 1) && dist[((b + j) >> 1) * nx + ((a + i) >> 1)] === FAR) continue;
        const cost = dist[k] === FAR ? v + 40 * Math.hypot(a - i, b - j) : v;
        if (cost < best) { best = cost; bi = a - i; bj = b - j; }
      }
      if (!bi && !bj) return false;
      const tx = x0 + (i + bi + 0.5) * CELL - x, tz = z0 + (j + bj + 0.5) * CELL - z, l = Math.hypot(tx, tz) || 1;
      out.x = tx / l; out.z = tz / l;
      return true;
    },
    /** (tests, and looking for what is wrong) */
    stats() { let o = 0, m = 0, f = 0; for (let k = 0; k < n; k++) { if (open(k)) o++; if (main[k]) m++; if (dist[k] !== FAR) f++; } return { cells: n, open: o, main: m, reached: f, ready }; },
    distance(x, z) { const k = at(x, z); return !ready || k < 0 || dist[k] === FAR ? Infinity : dist[k] / 5 * CELL; },
  };
}
