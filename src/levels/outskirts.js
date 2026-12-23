// The streets just past a city's edge. The surround's buildings come from open data too, and where it has none - wharves,
// yards, a suburb nobody drew - the first blocks past the edge were empty lots, in plain sight from the last street of the
// map. Each such block gets a few plain buildings, to be drawn with the rest of the surround (its one unlit mesh).

/** A tree far off, in the surround's one unlit mesh: a crown of eighteen facets, light on top and dark beneath, its foot at y0.
 *  pos, uv, col, idx: the mesh's arrays; at (x, z), r across, h tall; k: a number of its own (its turn, its shade); tex: a plain texel. */
export function crown({ pos, uv, col, idx }, x, y0, z, r, h, k, tex = [0.5, 0.03], tint = [0.105, 0.2, 0.055]) {
  const rnd = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const i0 = pos.length / 3, base = 0.62 + rnd(k) * 0.2, turn = rnd(k * 3.1) * 6.28;
  const put = (a, q, y, l) => { pos.push(x + Math.cos(a) * q, y0 + y, z + Math.sin(a) * q); uv.push(tex[0], tex[1]); const g = base * l; col.push(tint[0] * g, tint[1] * g, tint[2] * g); };
  put(0, 0, h, 1.5);
  for (let i = 0; i < 6; i++) put(turn + i * Math.PI / 3, r * (0.85 + rnd(k + i) * 0.3), h * 0.66, 1.15 + 0.3 * Math.sin(turn + i * Math.PI / 3 + 0.8));
  for (let i = 0; i < 6; i++) put(turn + i * Math.PI / 3 + 0.4, r * 0.62, h * 0.24, 0.5);
  for (let i = 0; i < 6; i++) { const a = i0 + 1 + i, b = i0 + 1 + (i + 1) % 6, c = a + 6, d = b + 6; idx.push(i0, b, a, a, b, d, a, d, c); }
}

/**
 * boxes: what stands there already ([x, z, w, d, h, rot, ...]). o: B (the play bounds), reach (how far out), A and C (unit
 * vectors [x, z] of the street grid: along the avenues, across them), BU, BV (a block with its street, along A and C), ST
 * (the street's width), wet(x, z), clear(x, z) (optional: nothing may stand here). Returns boxes of the same kind.
 */
export function outskirtBlocks(boxes, { B, reach = 190, A, C, BU, BV, ST, wet, clear = null }) {
  const out = [], CELL = 4, taken = new Set(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  for (const [x, z, w, d, , rot = 0] of boxes) {
    if (x < B.minX - reach - 40 || x > B.maxX + reach + 40 || z < B.minZ - reach - 40 || z > B.maxZ + reach + 40) continue;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let u = -w / 2; u <= w / 2; u += 3) for (let v = -d / 2; v <= d / 2; v += 3) taken.add(key(x + u * c + v * s, z - u * s + v * c));
  }
  let seed = 7919; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const at = (u, v) => [u * A[0] + v * C[0], u * A[1] + v * C[1]], rot = Math.atan2(-C[1], C[0]);
  const corners = [[B.minX - reach, B.minZ - reach], [B.maxX + reach, B.minZ - reach], [B.minX - reach, B.maxZ + reach], [B.maxX + reach, B.maxZ + reach]];
  const us = corners.map(([x, z]) => x * A[0] + z * A[1]), vs = corners.map(([x, z]) => x * C[0] + z * C[1]);
  const inside = (x, z, pad) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  for (let i = Math.floor(Math.min(...us) / BU); i <= Math.max(...us) / BU; i++) for (let j = Math.floor(Math.min(...vs) / BV); j <= Math.max(...vs) / BV; j++) {
    const u0 = i * BU + ST / 2 + 1, u1 = (i + 1) * BU - ST / 2 - 1, v0 = j * BV + ST / 2 + 1, v1 = (j + 1) * BV - ST / 2 - 1;
    let full = 0, n = 0;
    for (let a = 0; a <= 3; a++) for (let b = 0; b <= 4; b++) { n++; if (taken.has(key(...at(u0 + (u1 - u0) * a / 3, v0 + (v1 - v0) * b / 4)))) full++; }
    if (full > n * 0.12) continue;
    // one to four lots along the block's long side; now and then one left open
    const lots = Math.max(Math.ceil((v1 - v0) / 13), 1 + Math.floor(rnd() * Math.max(2, Math.round((v1 - v0) / 7)))), wide = (v1 - v0) / lots, low = 2.1 + rnd() * 2.2;
    for (let k = 0; k < lots; k++) {
      if (rnd() < 0.1) continue;
      const D = u1 - u0, deep0 = D * (D > 14 ? 0.42 + rnd() * 0.4 : 0.62 + rnd() * 0.38), h = rnd() < 0.06 ? 8 + rnd() * 9 : low * (0.7 + rnd() * 0.8), end = rnd() < 0.5;
      // (each lot stands or falls by itself, and tries the other end of its ground, and a shallower house, before it falls: a
      //  road or a shore across one corner leaves the rest of the block built)
      let x = 0, z = 0, deep = 0, ok = false;
      for (const [front, share] of [[end, 1], [!end, 1], [end, 0.55], [!end, 0.55]]) {
        deep = deep0 * share;
        const um = front ? u0 + deep / 2 : u1 - deep / 2, vm = v0 + wide * (k + 0.5);
        [x, z] = at(um, vm); ok = true;
        for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
          const [px, pz] = at(um + a * deep / 2, vm + b * wide / 2);
          if (inside(px, pz, 1.5) || !inside(px, pz, reach) || wet(px, pz) || (clear && clear(px, pz)) || taken.has(key(px, pz))) { ok = false; break; }
        }
        if (ok) break;
      }
      if (!ok) continue;
      out.push([+x.toFixed(1), +z.toFixed(1), +(wide - 0.7 - rnd() * 0.8).toFixed(1), +deep.toFixed(1), +h.toFixed(1), rot, 0]);
    }
  }
  return out;
}

/** One tree at (x, g, z), 30-odd triangles, written to into ({ pos, uv, col, idx }): plain colour (a surround's roof texel). */
export function treeClump(into, x, g, z, green, rnd) {
  // (a crown of two rings between a foot and a tip, no two sides alike: with one ring it was a green diamond on its point)
  const { pos, uv, col, idx } = into, h = 2.2 + rnd() * 1.4, r = 0.8 + rnd() * 0.5, a0 = rnd() * 6, i0 = pos.length / 3, SIDES = 7, tone = 0.82 + rnd() * 0.36;
  const put = (px, py, pz, c, k = 1) => { pos.push(px, py, pz); uv.push(0.5, 0.03); col.push(c.r * tone * k, c.g * tone * k, c.b * tone * k); };
  const lx = (rnd() - 0.5) * 0.4, lz = (rnd() - 0.5) * 0.4;
  put(x + lx, g + h, z + lz, green[0], 1.12); put(x, g + h * 0.05, z, green[2]);
  for (const [at, wide, c, k0] of [[0.42, 1, 1, 0.7], [0.76, 0.78, 0, 0.92]]) for (let k = 0; k < SIDES; k++) {
    const a = a0 + (k + (at > 0.5 ? 0.5 : 0)) * Math.PI * 2 / SIDES, q = r * wide * (0.74 + rnd() * 0.5);
    put(x + Math.cos(a) * q, g + h * (at + (rnd() - 0.5) * 0.14), z + Math.sin(a) * q, green[c], k0 * (0.84 + rnd() * 0.34));
  }
  for (let k = 0; k < SIDES; k++) {
    const n1 = (k + 1) % SIDES, p = i0 + 2 + k, q = i0 + 2 + n1, u2 = i0 + 2 + SIDES + k, v2 = i0 + 2 + SIDES + n1;
    idx.push(i0, v2, u2, u2, q, p, u2, v2, q, i0 + 1, p, q);
  }
}

/**
 * The trees along the kerbs of those blocks, as a few triangles each in the surround's own mesh. o as above, with taken (the
 * boxes, those just made among them) and green (three colours: the crown's top, its sides, its foot). into: { pos, uv, col,
 * idx }, the lists the boxes are written to; y0(x, z): how high the ground lies there. Returns how many.
 * (They were ovals of green paint on the ground.)
 */
export function outskirtTrees(boxes, { B, reach = 70, A, C, BU, BV, ST, wet, clear = null, y0 = null, green, into, share = 0.5 }) {
  const CELL = 2, taken = new Set(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  for (const [x, z, w, d, , rot = 0] of boxes) {
    if (x < B.minX - reach - 40 || x > B.maxX + reach + 40 || z < B.minZ - reach - 40 || z > B.maxZ + reach + 40) continue;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let u = -w / 2; u <= w / 2 + 1.4; u += 1.5) for (let v = -d / 2; v <= d / 2 + 1.4; v += 1.5) { const a = Math.min(u, w / 2), b = Math.min(v, d / 2); taken.add(key(x + a * c + b * s, z - a * s + b * c)); }
  }
  let seed = 104729; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const inside = (x, z, pad) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  const corners = [[B.minX - reach, B.minZ - reach], [B.maxX + reach, B.minZ - reach], [B.minX - reach, B.maxZ + reach], [B.maxX + reach, B.maxZ + reach]];
  const us = corners.map(([x, z]) => x * A[0] + z * A[1]), vs = corners.map(([x, z]) => x * C[0] + z * C[1]);
  let n = 0;
  const plant = (u, v) => {
    const x = u * A[0] + v * C[0], z = u * A[1] + v * C[1];
    if (rnd() > share || inside(x, z, 2) || !inside(x, z, reach) || taken.has(key(x, z)) || wet(x, z) || (clear && clear(x, z))) return;
    treeClump(into, x, y0 ? y0(x, z) : 0, z, green, rnd);
    n++;
  };
  for (let i = Math.floor(Math.min(...us) / BU); i <= Math.max(...us) / BU; i++) for (let j = Math.floor(Math.min(...vs) / BV); j <= Math.max(...vs) / BV; j++) {
    const u0 = i * BU + ST / 2 + 0.5, u1 = (i + 1) * BU - ST / 2 - 0.5, v0 = j * BV + ST / 2 + 0.5, v1 = (j + 1) * BV - ST / 2 - 0.5;
    for (let v = v0 + rnd() * 2; v < v1; v += 2.6 + rnd() * 1.6) { plant(u0, v); plant(u1, v + 1); }
    for (let u = u0 + 2; u < u1 - 1; u += 3 + rnd() * 2) { plant(u, v0); plant(u + 1, v1); }
  }
  return n;
}
