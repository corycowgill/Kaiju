// Breaking a building into pieces for the first visit's street (firstTaste.js): pure geometry, no three.js, tested in Node.
// The game's own way (structure.js, city.js) needs the game; a handful of buildings of a few hundred triangles can simply be
// cut along a grid when they arrive. Each cell is a piece: the skin that lies in it, and a block of floors behind the skin.

/** Cut a convex polygon (vertices: arrays, x y z first) at plane axis = d: [the part below, the part above]. */
export function splitPoly(poly, axis, d) {
  const lo = [], hi = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = a[axis] - d, db = b[axis] - d;
    if (da <= 0) lo.push(a);
    if (da >= 0) hi.push(a);
    if (da * db < 0) { const t = da / (da - db), m = a.map((v, k) => v + (b[k] - v) * t); m[axis] = d; lo.push(m); hi.push(m); }
  }
  return [lo.length > 2 ? lo : null, hi.length > 2 ? hi : null];
}

/** The grid for a box of this size: cells of about `cell` units, at most `max` of them. */
export function gridFor(w, h, d, cell = 4.4, max = 64) {
  let n;
  do { n = [w, h, d].map((s) => Math.max(1, Math.round(s / cell))); n[1] = Math.max(2, n[1]); cell *= 1.05; } while (n[0] * n[1] * n[2] > max);
  return n;
}

/**
 * tris: [{ mat, v: [a, b, c] }], a vertex = [x, y, z, nx, ny, nz, u, v], the building standing on y = 0 round (0, 0).
 * Returns { n, size, cells: [{ i, j, k, c: [x, y, z], skin: Map(mat -> flat vertex numbers, relative to c), core: [x0, y0, z0, x1, y1, z1] | null }] }.
 */
export function cutBuilding(tris, { cell, max } = {}) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t.v) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); }
  lo[1] = Math.min(lo[1], 0);
  const n = gridFor(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], cell, max), s = [0, 1, 2].map((a) => (hi[a] - lo[a]) / n[a]);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k), skins = new Map();
  for (const t of tris) {
    let parts = [t.v];
    for (let a = 0; a < 3; a++) {
      const out = [];
      for (let p of parts) {
        let m0 = Infinity, m1 = -Infinity; for (const v of p) { m0 = Math.min(m0, v[a]); m1 = Math.max(m1, v[a]); }
        for (let g = 1; g < n[a] && p; g++) { const d = lo[a] + g * s[a]; if (d <= m0 + 1e-5) continue; if (d >= m1 - 1e-5) break; const [l, h] = splitPoly(p, a, d); if (l) out.push(l); p = h; }
        if (p) out.push(p);
      }
      parts = out;
    }
    for (const p of parts) {
      // (the middle of the piece, a hair inside the wall: a wall on the line between two cells belongs to the one behind it)
      const c = [0, 1, 2].map((a) => { let q = 0; for (const v of p) q += v[a] / p.length; return Math.min(n[a] - 1, Math.max(0, Math.floor((q - p[0][3 + a] * 0.02 - lo[a]) / s[a]))); });
      const id = at(...c); let m = skins.get(id); if (!m) skins.set(id, m = new Map());
      let l = m.get(t.mat); if (!l) m.set(t.mat, l = []);
      for (let i = 1; i + 1 < p.length; i++) l.push(p[0], p[i], p[i + 1]);
    }
  }
  // Inside: a wall is met in all four directions, and the block of floors ends at it
  const reach = (o, a, dir) => {
    const b = 2 - a, d = [0, 0, 0]; d[a] = dir; let best = Infinity;
    for (const t of tris) {
      const [A, B, C] = t.v; // (a ray along x or z: the triangle in the plane of the other two)
      const y1 = B[1] - A[1], y2 = C[1] - A[1], b1 = B[b] - A[b], b2 = C[b] - A[b], det = b1 * y2 - b2 * y1; if (Math.abs(det) < 1e-9) continue;
      const pb = o[b] - A[b], py = o[1] - A[1], u = (pb * y2 - b2 * py) / det, v = (b1 * py - pb * y1) / det; if (u < 0 || v < 0 || u + v > 1) continue;
      const q = (A[a] + u * (B[a] - A[a]) + v * (C[a] - A[a]) - o[a]) * dir; if (q > 0 && q < best) best = q;
    }
    return best;
  };
  const cells = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const c = [lo[0] + (i + 0.5) * s[0], lo[1] + (j + 0.5) * s[1], lo[2] + (k + 0.5) * s[2]], skin = skins.get(at(i, j, k));
    const r = [reach(c, 0, -1), reach(c, 0, 1), reach(c, 2, -1), reach(c, 2, 1)];
    let core = null;
    if (r.every(Number.isFinite)) { const e = 0.06, f = (half, w) => Math.max(0.05, Math.min(half, w - e)); core = [-f(s[0] / 2, r[0]), -s[1] / 2, -f(s[2] / 2, r[2]), f(s[0] / 2, r[1]), s[1] / 2 - (j === n[1] - 1 ? e : 0), f(s[2] / 2, r[3])]; }
    if (!skin && !core) continue;
    const out = new Map();
    if (skin) for (const [mat, l] of skin) { const f = []; for (const p of l) f.push(p[0] - c[0], p[1] - c[1], p[2] - c[2], p[3], p[4], p[5], p[6], p[7]); out.set(mat, f); }
    cells.push({ i, j, k, c, skin: out, core });
  }
  return { n, size: s, cells };
}

/** Which of the standing cells have lost their way down to the street (standing: (index) => bool): their indices. */
export function unsupported(cells, standing) {
  const key = (i, j, k) => `${i},${j},${k}`, at = new Map(); cells.forEach((c, q) => { if (standing(q)) at.set(key(c.i, c.j, c.k), q); });
  const seen = new Set(), go = []; for (const [, q] of at) if (cells[q].j === 0) { seen.add(q); go.push(q); }
  while (go.length) { const c = cells[go.pop()]; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const q = at.get(key(c.i + x, c.j + y, c.k + z)); if (q !== undefined && !seen.has(q)) { seen.add(q); go.push(q); } } }
  return [...at.values()].filter((q) => !seen.has(q));
}
/** Does what is left still stand? Not with under half of any storey left below something. */
export function standsOn(cells, standing) {
  const all = [], up = []; cells.forEach((c, q) => { all[c.j] = (all[c.j] || 0) + 1; if (standing(q)) up[c.j] = (up[c.j] || 0) + 1; });
  let top = -1; for (let j = 0; j < all.length; j++) if (up[j]) top = j;
  for (let j = 0; j < top; j++) if ((up[j] || 0) < all[j] * 0.5) return false;
  return top >= 0;
}
