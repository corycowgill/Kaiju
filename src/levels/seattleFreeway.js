// Interstate 5 through downtown Seattle lies in a cut: one looks down into it from the bridges of Olive Way, Pine, Pike, Seneca, Spring
// and Madison, and the Convention Center and Freeway Park lie over it on a lid. assets/levels/seattle_i5.json (tools/build_seattle_i5.py,
// OpenStreetMap contributors, ODbL 1.0) has its carriageways with their heights, the cut's outline, where it is open to the sky, what
// goes over it and the green beside it; freeway.js lays the carriageways, this the walls with their ivy, the edges of the bridges, the
// undersides, the signs. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { Cuts, inRing } from './sunken.js';
import { Skin, skin, METAL } from './seattleKit.js';
import { Beds, groundOf, hash, shrub, fern, along } from './seattleParkKit.js';

const DECK = 0.42; // (how thick a street is where it goes over)

export function sinkFreeway(I5, lite) {
  const cuts = new Cuts(), S = I5.sky, [X0, Z0, X1, Z1] = I5.skip;
  for (const r of I5.open) cuts.add(r);
  const sky = (z) => { for (let i = 0; i + 1 < S.length; i++) if (z <= S[i + 1][0]) return S[i][1] + (S[i + 1][1] - S[i][1]) * Math.max(0, (z - S[i][0]) / (S[i + 1][0] - S[i][0])); return S[S.length - 1][1]; };
  const boxes = I5.cut.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
  /** The ground in the cut (0: at the level of the streets). */
  const bed = (x, z) => (I5.cut.some((r, i) => x > boxes[i][0] && x < boxes[i][2] && z > boxes[i][1] && z < boxes[i][3] && inRing(x, z, r)) ? Math.min(0, sky(z)) : 0);
  const segs = []; for (const l of I5.lines) for (let i = 0; i + 1 < l.p.length; i++) segs.push([l.p[i], l.p[i + 1], l.hw]);
  /** Does a carriageway come through here between the heights a and b? */
  const road = (x, z, a, b, pad = 0.3) => segs.some(([p, q, hw]) => { const dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))), h = p[2] + (q[2] - p[2]) * t; return h > a && h < b && Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < hw + pad; });
  const lines = I5.lines.map((l) => ({ pts: l.p.map((p) => [p[0], p[1]]), h: l.p.map((p) => p[2]), hw: l.hw, run: !!l.run }));

  function build({ scene, world, addBatch, polygonGeom, tree, clear }) {
    const a = new Skin(lite), beds = new Beds(lite), low = (z) => Math.min(-0.02, sky(z));
    // ---- the walls: poured in panels, ivy hanging down them ----
    for (const R of I5.cut) {
      const turn = R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
      const ring = turn ? R : [...R].reverse();
      along([...ring, ring[0]], 1.2, (p, q, x, z, l) => {
        const y0 = low(p[1]) - 0.24, y1 = low(q[1]) - 0.24; if (Math.max(low(p[1]), low(q[1])) > -0.06) return;
        a.quad('conc', [p[0], y0, p[1]], [q[0], y1, q[1]], [q[0], -0.012, q[1]], [p[0], -0.012, p[1]], (x + z) % 4);
        const nx = -(q[1] - p[1]) / l * 0.05, nz = (q[0] - p[0]) / l * 0.05, k = hash(Math.floor(x / 7), Math.floor(z / 7)); if (k < 0.3 || road(x, z, -3, -0.1, 0)) return;
        const d = (u, v) => 0.02 - (0.35 + 0.65 * hash(u * 3.7, v * 2.9)) * Math.min(1.9, -low(v)) * (k > 0.55 ? 0.98 : 0.6);
        a.quad('leaf', [p[0] + nx, d(...p), p[1] + nz], [q[0] + nx, d(...q), q[1] + nz], [q[0] + nx, 0.015, q[1] + nz], [p[0] + nx, 0.015, p[1] + nz]);
      });
    }
    // ---- the ground between the carriageways ----
    const lay = (c, P, y, down, f) => { const v = a.a.pos.length; a.cap(c, P[0], y, P.slice(1), down); if (f) for (let i = v; i < a.a.pos.length; i += 3) a.a.pos[i + 1] = f(a.a.pos[i + 2]); };
    for (const r of I5.cut) lay('gravel', [r], 0, false, (z) => low(z) - 0.02);
    // ---- what goes over it: undersides, edge beams, parapets with a rail ----
    for (const P of I5.roof) lay('conc', P, -DECK, true);
    for (const [x0, z0, x1, z1, over] of I5.edges) along([[x0, z0], [x1, z1]], over ? 2.4 : 1.6, (p, q, x, z, l) => {
      if (sky(z) > -0.14) return;
      const X = (q[0] - p[0]) / l, Z = (q[1] - p[1]) / l, ry = Math.atan2(-Z, X); // (the opening lies on the right of p to q)
      let s = 1; if (cuts.has(x + Z * 0.12, z - X * 0.12)) s = -1; const nx = -Z * s, nz = X * s;
      if (over) { const A = s > 0 ? [p, q] : [q, p]; a.quad('pale', [A[0][0], -DECK, A[0][1]], [A[1][0], -DECK, A[1][1]], [A[1][0], 0.02, A[1][1]], [A[0][0], 0.02, A[0][1]]); }
      if (road(x, z, -0.5, 0.6)) return; // (a slip road goes down here)
      const ox = x - nx * 0.05, oz = z - nz * 0.05;
      beds.piece(ox, oz, 0.7, (b) => b.at(ox, 0, oz, ry, () => {
        b.box(0xb7b3a8, l + 0.01, over ? 0.17 : 0.15, 0.1, 0, 0, 0); if (!over) return;
        for (let i = 0; i < 3; i++) b.box(METAL + 0x5b6f66, 0.022, 0.15, 0.022, (i - 1) * l / 3, 0.17, 0);
        for (const y of [0.23, 0.31]) b.box(METAL + 0x5b6f66, l, 0.018, 0.024, 0, y, 0);
      }));
    });
    // ---- signs over the lanes ----
    const board = (x, z, ry, w, rows, tab) => { // (a mast on each side of w, a truss, green boards)
      const y = bed(x, z); if (y > -1.2) return;
      beds.piece(x, z, 1.2, (b) => b.at(x, y, z, ry, () => {
        const c = METAL + 0x9aa1a4; for (const s of [-1, 1]) b.box(c, 0.1, 1.42, 0.1, s * w / 2, 0, 0);
        for (const [Y, d] of [[1.36, 0.06], [1.14, 0.06], [1.36, -0.06]]) b.box(c, w, 0.03, 0.03, 0, Y, d);
        for (let i = 0; i < Math.round(w / 0.5); i++) b.bar(c, [-w / 2 + i * 0.5, 1.15 + (i % 2) * 0.2, 0.06], [-w / 2 + (i + 1) * 0.5, 1.35 - (i % 2) * 0.2, 0.06], 0.016);
        rows.forEach(([u, t, m], i) => {
          const W = Math.min(w / rows.length - 0.12, Math.max(...t.map((s) => s.length)) * 0.115 + 0.16), h = t.length * 0.17 + 0.09;
          b.box(0xe6e8e4, W + 0.03, h + 0.03, 0.02, u * w, 1.0, 0.1).box(0x14663f, W, h, 0.02, u * w, 1.015, 0.105);
          t.forEach((s, k) => b.text(s, 0.105, u * w, 1.015 + h - 0.15 - k * 0.165, 0.115, 0, 0xf4f5f0, { deep: 0.004, thin: true }));
          if (m) b.box(0x14663f, 0.5, 0.13, 0.02, u * w + W / 2 - 0.25, 1.03 + h, 0.105).text(m, 0.07, u * w + W / 2 - 0.25, 1.06 + h, 0.115, 0, 0xf4f5f0, { deep: 0.004, thin: true });
        });
      }));
    };
    if (!lite) for (const [z, dir, w, rows] of SIGNS) { // (dir 1: read by those who go north)
      const R = I5.lines.filter((l) => l.hw > 1.8), at = R.flatMap((l) => { const o = []; for (let i = 0; i + 1 < l.p.length; i++) { const p = l.p[i], q = l.p[i + 1]; if ((p[1] - z) * (q[1] - z) <= 0 && p[1] !== q[1]) { const t = (z - p[1]) / (q[1] - p[1]); o.push([p[0] + (q[0] - p[0]) * t, Math.atan2(q[0] - p[0], q[1] - p[1])]); } } return o; }).sort((p, q) => p[0] - q[0]);
      if (!at.length) continue; const e = at[dir > 0 ? at.length - 1 : 0]; let ry = e[1]; if (Math.cos(ry) < 0) ry += Math.PI; board(e[0], z, ry + (dir > 0 ? 0 : Math.PI), w, rows);
    }
    const m = a.build().children[0]; m.name = 'I-5 cut'; m.castShadow = false; m.userData.sunk = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m);
    // ---- the green on its banks: ivy, ferns, firs and maples ----
    let n = 0;
    for (const R of I5.green) {
      addBatch(polygonGeom(R, 0.034, 1 / 14), groundOf('wood'));
      const xs = R.map((p) => p[0]), zs = R.map((p) => p[1]), step = lite ? 1.7 : 0.75;
      for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
        const k = hash(x, z), q = hash(z, x), X = x + (k - 0.5) * step, Z = z + (q - 0.5) * step; if (!inRing(X, Z, R) || !clear(X, Z)) continue;
        if (k < (lite ? 0.3 : 0.15)) { tree(X, Z, 0.75 + q * 0.4, q < 0.5 ? 'evergreen' : 'park'); n++; }
        beds.piece(X, Z, 0.4, (b) => (q < 0.6 ? shrub(b, X, Z, 0.32 + q * 0.4, 0.2 + k * 0.3, q < 0.35 ? 'leaf' : 'bush') : fern(b, X, Z, 0.34, 0x446b30)));
      }
    }
    beds.build(scene, world, 'I-5 banks');
    world.cut = (x, z) => cuts.has(x, z);
    world.cutDepth = (x, z) => (cuts.has(x, z) ? Math.max(0, -sky(z)) : 0); world.cutWide = true;
    return { open: I5.open.length, trees: n };
  }
  return { cuts, bed, lines, build, has: (x, z) => cuts.has(x, z), skip: (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1 };
}
// z, who reads it (1: going north), how wide, [where on it, its lines, its tab] (the exits as they are numbered)
const SIGNS = [
  [36, 1, 5, [[-0.25, ['MADISON ST', 'CONVENTION PL'], 'EXIT 164A'], [0.25, ['I-5 NORTH', 'VANCOUVER BC']]]],
  [-5, 1, 5, [[-0.25, ['I-5 NORTH', 'VANCOUVER BC']], [0.25, ['SENECA ST'], 'EXIT 165']]],
  [-109, 1, 5, [[-0.25, ['I-5 NORTH'], ''], [0.25, ['OLIVE WAY'], 'EXIT 166']]],
  [-148, 1, 5.2, [[-0.25, ['I-5 NORTH', 'VANCOUVER BC']], [0.25, ['MERCER ST', 'SEATTLE CENTER'], 'EXIT 167']]],
  [-155, -1, 5.2, [[-0.25, ['STEWART ST', 'DENNY WAY'], 'EXIT 166'], [0.25, ['I-5 SOUTH', 'PORTLAND']]]],
  [-113, -1, 5, [[-0.25, ['UNION ST'], 'EXIT 165B'], [0.25, ['I-5 SOUTH', 'PORTLAND']]]],
  [2, -1, 5, [[-0.25, ['JAMES ST', 'MADISON ST'], 'EXIT 165A'], [0.25, ['I-90 EAST', 'BELLEVUE'], 'EXIT 164B']]],
];
