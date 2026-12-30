// The rest of San Francisco's best known by hand: Grace Cathedral with its two towers and its gilded doors, the white spires of Saints Peter and Paul, the
// St. Francis on Union Square, the Phelan and Hobart buildings, the Main Library, Davies Hall. In a landmark's own frame, x and z along its lot.
import { rect, grow, smooth } from './sfPaint.js';
import { shop, band, crown } from './sfBlocks.js';

const PI = Math.PI, V = PI / 2, FR = 0x3c4644, ROOF = 0x8c8a84, SL = 0x646b6d;
const floors = (h, f, pitch, o = {}) => ({ k: 'grid', h, f, pitch, pier: 0.46, sp: 0.42, deep: 0.08, glass: 'glassD', mull: FR, bar: FR, ...o });
const G = { arch: 'gothic', glass: 'glassD', frame: FR };
/** A rose window: rings and spokes of stone over panes of three blues and a red. */
const rose = (b, c, r, x, y, z, n = 12) => b.at(x, y, z, 0, (a) => {
  const f = (k, ...q) => a.face(k, ...q.reverse()), P = (t, q, d = 0) => [Math.sin(t) * q, Math.cos(t) * q, d], S = [0x2c4a86, 0x7a2430, 0x3b6a9a, 0xb08a3a], ring = (p, q, d) => { const m = a.lite ? 12 : n * 2; for (let i = 0; i < m; i++) { const t = i * 2 * PI / m, u = (i + 1) * 2 * PI / m; f(c, P(u, p, d), P(t, p, d), P(t, q, d), P(u, q, d)); } };
  for (let i = 0; i < n; i++) { const t = i * 2 * PI / n, u = (i + 1) * 2 * PI / n; f(S[i % 2], P(u, r * 0.3), P(t, r * 0.3), P(t, r), P(u, r)); f(S[2 + i % 2], P(u, 0), P(t, 0), P(t, r * 0.3), P(u, r * 0.3)); }
  ring(r * 0.94, r * 1.16, 0.05); if (a.lite) return; ring(r * 0.27, r * 0.35, 0.03); ring(r * 0.62, r * 0.67, 0.025);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) * 2 * PI / n, d = 0.018, s = Math.cos(t) * d, q = -Math.sin(t) * d, p = P(t, r * 0.3, 0.03), e = P(t, r, 0.03); f(c, [p[0] + s, p[1] + q, 0.03], [p[0] - s, p[1] - q, 0.03], [e[0] - s, e[1] - q, 0.03], [e[0] + s, e[1] + q, 0.03]); }
});
const pinnacle = (a, c, w, h, x, y, z) => { a.box(c, w, h * 0.4, w, x, y, z).cyl(c, 0, w * 0.72, h * 0.6, 4, x, y + h * 0.4, z); };
const cross = (a, c, h, x, y, z, ry = 0) => a.at(x, y, z, ry, (b) => b.box(c, h * 0.09, h, h * 0.09).box(c, h * 0.55, h * 0.09, h * 0.09, 0, h * 0.62, 0));
/** Both slopes of a roof along x from x0 to x1, its eaves at ±w, and the gable ends. */
const roofX = (a, c, x0, x1, w, y, h, end) => { a.face(c, [x0, y, w], [x1, y, w], [x1, y + h, 0], [x0, y + h, 0]).face(c, [x1, y, -w], [x0, y, -w], [x0, y + h, 0], [x1, y + h, 0]); if (end !== undefined) a.face(end, [x1, y, w], [x1, y, -w], [x1, y + h, 0]).face(end, [x0, y, -w], [x0, y, w], [x0, y + h, 0]); };

/** Grace Cathedral on Nob Hill, 1928 to 1964: grey concrete after Notre-Dame, square towers of long lancets, the rose, the gilded doors of Paradise. */
function grace(a) {
  const c = 0xb3ada2, c2 = 0x9a948a, lite = a.lite, e = 4.7, rg = 6.3;
  // the aisles, a bay at a time between buttresses, the clerestory over them
  for (const s of [-1, 1]) a.at(1.0, 0, s * 2.7, s > 0 ? 0 : PI, (b) => {
    const l = 11.6, n = 8; b.wall(c, l, 0, 2.6, b.row(n, l, { ...G, w: 0.62, h: 1.6, y: 0.55, mv: 2, mh: 3, hood: 0.07 }), { deep: 0.14 }); b.lump(c2, l, 0.12, 0.1, 0, 2.56).face(SL, [-l / 2, 2.62, 0], [l / 2, 2.62, 0], [l / 2, 3.15, -1.36], [-l / 2, 3.15, -1.36]);
    for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * (l - 0.2); b.box(c, 0.24, 2.9, 0.46, u, 0, 0.16).box(c, 0.2, 1.2, 0.34, u, 2.5, -1.12); if (!lite) { b.limb(c, [u, 2.75, 0.2], [u, 3.9, -1.2], 0.08, 0.08, 4); pinnacle(b, c, 0.2, 0.6, u, 2.9, 0.16); } }
    b.at(0, 0, -1.36, 0, (q) => { q.wall(c, l, 3.1, e - 3.1, q.row(n, l, { ...G, w: 0.7, h: 1.25, y: 0.12, mv: 3, mh: 2 }), { deep: 0.1 }); q.lump(c2, l, 0.12, 0.1, 0, e - 0.06); });
  });
  roofX(a, SL, -7.2, 7.2, 1.42, e + 0.05, rg - e, c); a.box(c2, 14.4, 0.1, 0.1, 0, rg + 0.02, 0);
  // the transept across it, great windows in its gables; the choir, its five-sided end
  a.at(-2.75, 0, 0, V, (t) => { roofX(t, SL, -4.3, 4.3, 1.4, e + 0.05, rg - e - 0.06, c); }); for (const [x, z, r, l] of [[-2.75, 4.3, 0, 2.9], [-2.75, -4.3, PI, 2.9]]) a.at(x, 0, z, r, (b) => { b.wall(c, l, 0, e + 0.08, [{ ...G, u: 0, w: 1.5, h: 2.9, y: 1.5, mv: 4, mh: 3, hood: 0.09 }, ...[-1, 1].map((s) => ({ ...G, u: s * 0.8, w: 0.34, h: 0.9, y: 0.2 }))], { deep: 0.16 }); for (const s of [-1, 1]) { b.box(c, 0.36, e + 0.2, 0.4, s * 1.45, 0, 0.06); pinnacle(b, c, 0.3, 0.9, s * 1.45, e + 0.2, 0.06); } cross(b, c2, 0.5, 0, rg, -0.04); });
  for (const s of [-1, 1]) for (const [x, r] of [[-1.35, V], [-4.15, -V]]) a.at(x, 0, s * 3.5, r, (b) => b.wall(c, 1.65, 0, e + 0.08, [{ ...G, u: 0, w: 0.5, h: 2.6, y: 1.4 }]));
  const ap = [[-4.15, 1.42], [-7.2, 1.42], [-8.9, 0.75], [-9.45, 0], [-8.9, -0.75], [-7.2, -1.42], [-4.15, -1.42]];
  for (let i = 0; i + 1 < ap.length; i++) a.run(ap[i + 1], ap[i], (b, l) => { b.wall(c, l, 0, e + 0.08, b.row(Math.max(1, Math.round(l / 1.4)), l, { ...G, w: 0.5, h: 2.9, y: 1.3, mv: 2, mh: 4, hood: 0.06 }), { deep: 0.12 }); b.box(c, 0.22, e, 0.3, l / 2 - 0.1, 0, 0.1); });
  a.face(SL, [-7.2, e + 0.05, 1.42], [-7.2, rg, 0], [-8.9, e + 0.05, 0.75]).face(SL, [-8.9, e + 0.05, 0.75], [-7.2, rg, 0], [-9.45, e + 0.05, 0]).face(SL, [-9.45, e + 0.05, 0], [-7.2, rg, 0], [-8.9, e + 0.05, -0.75]).face(SL, [-8.9, e + 0.05, -0.75], [-7.2, rg, 0], [-7.2, e + 0.05, -1.42]);
  for (const s of [-1, 1]) { a.block(rect(4.4, 2.2, -7.0, s * 3.2), [{ k: 'plain', h: 0.5 }, { k: 'rect', h: 1.6, w: 0.4, oh: 0.8, pitch: 0.9, ...G }], { c, para: 0.1 }); }
  // the flèche over the crossing, gold and dark lead
  a.lathe(0x4c5650, [[0.42, 0], [0.34, 1.2], [0.4, 1.25], [0.22, 2.3], [0.26, 2.36], [0.02, 8.4]], lite ? 6 : 8, -2.75, rg - 0.2, 0, { flat: true }); if (!lite) for (let k = 0; k < 8; k++) { const t = k * PI / 4; a.limb(0x5d6a62, [-2.75 + Math.sin(t) * 0.44, rg, Math.cos(t) * 0.44], [-2.75 + Math.sin(t) * 0.2, rg + 3.2, Math.cos(t) * 0.2], 0.04, 0.02, 4); } cross(a, 'gold', 0.6, -2.75, 14.5, 0, V);
  // the towers
  for (const s of [-1, 1]) a.at(8.15, 0, s * 1.92, 0, (t) => {
    const w = 2.05, H = 10.3; t.sides(rect(w, w), (b, l, i) => {
      b.wall(c, l, 0, 3.5, i === 1 ? [{ ...G, u: 0, w: 0.72, h: 1.7, y: 0.1, glass: 0x5c4330, frame: 'bronze', hood: 0.1 }] : b.row(2, 1.4, { ...G, w: 0.28, h: 1.6, y: 1.2 }), { deep: 0.18 });
      b.wall(c, l, 3.5, 2.7, b.row(2, 1.5, { ...G, w: 0.3, h: 2.0, y: 0.35, mh: 3 }), { deep: 0.16 }).wall(c, l, 6.2, 3.7, b.row(2, 1.5, { ...G, w: 0.42, h: 3.1, y: 0.25, glass: 0x2a2c2c, frame: c2, mv: 2, mh: 7, bar: 0.05, hood: 0.06 }), { deep: 0.24 }).wall(c, l, 9.9, 0.4);
      for (const y of [3.45, 6.15, 9.86]) b.lump(c2, l + 0.1, 0.12, 0.1, 0, y); for (const e of [-1, 1]) b.lump(c, 0.3, 6.1, 0.2, e * (l / 2 - 0.15), 0).lump(c, 0.26, 3.7, 0.12, e * (l / 2 - 0.13), 6.1); if (!lite) { b.lump(c, 0.12, 6.4, 0.07, 0, 3.5); for (let k = 0; k < 6; k++) b.box(c, 0.16, 0.26, 0.1, (k - 2.5) * 0.31, H, -0.05); }
    });
    t.lid(ROOF, rect(w, w), H - 0.1); for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) pinnacle(t, c, 0.36, 1.1, p * 0.92, H - 0.1, q * 0.92);
  });
  // the front between them: the doors in their deep gable, the rose, the open arcade
  a.at(9.0, 0, 0, V, (b) => {
    const l = 1.82; b.wall(c, l, 0, 6.6, [], {}); for (const [d, h, r] of [[0.32, 2.35, 0.78], [0.22, 2.2, 0.66], [0.12, 2.05, 0.54]]) { for (const s of [-1, 1]) b.box(c, 0.13, h - 0.7, d, s * r, 0, d / 2); if (!lite) b.at(0, h - 0.7, 0, 0, (q) => { const m = 8, P = (k, R) => { const t = PI * (1 - k / m); return [Math.cos(t) * R, Math.sqrt(Math.max(0, 4 - (Math.abs(Math.cos(t)) + 1) ** 2)) * R]; }; for (let k = 0; k < m; k++) { const [x, y] = P(k, r - 0.065), [X, Y] = P(k + 1, r - 0.065), [p, u] = P(k, r + 0.065), [z, v] = P(k + 1, r + 0.065); q.face(c, [x, y, d], [X, Y, d], [z, v, d], [p, u, d]).face(c2, [X, Y, d], [x, y, d], [x, y, 0], [X, Y, 0]).face(c, [p, u, d], [z, v, d], [z, v, 0], [p, u, 0]); } }); }
    b.face('gold', [-0.48, 0.14, 0.03], [0.48, 0.14, 0.03], [0.48, 1.35, 0.03], [-0.48, 1.35, 0.03]).face(0x31456e, [-0.48, 1.35, 0.03], [0.48, 1.35, 0.03], [0, 2.1, 0.03]); if (!lite) for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) b.lump('gold', 0.36, 0.19, 0.025, (i - 0.5) * 0.46, 0.17 + j * 0.235, 0.03);
    for (const s of [-1, 1]) { b.limb(c, [s * 0.98, 2.2, 0.2], [0, 3.52, 0.2], 0.1, 0.1, 4); if (!lite) { pinnacle(b, c, 0.17, 0.8, s * 0.88, 2.2, 0.2); for (let k = 1; k < 5; k++) b.box(c2, 0.08, 0.1, 0.1, s * (0.98 - k * 0.2), 2.28 + k * 0.27, 0.2); } } cross(b, c2, 0.34, 0, 3.5, 0.2);
    rose(b, c, 0.72, 0, 4.42, 0.02, 12); b.lump(c2, l, 0.12, 0.12, 0, 5.36); for (let i = 0; i <= 6; i++) b.box(c, 0.07, 0.8, 0.12, (i / 6 - 0.5) * (l - 0.1), 5.48, 0.05); b.pane(0x33383a, l, 0.76, 0, 5.5, 0.014).lump(c2, l, 0.14, 0.16, 0, 6.26).wall(c, l, 6.4, 0.3);
    b.steps(0xa8a398, 5.6, 0.14, 0.75, 3, 0, 0.36);
  });
  a.box(c, 1.6, 0.1, 1.82, 8.2, 6.5, 0);
}

/** Saints Peter and Paul on Washington Square, 1924: a white front in the Romanesque of Lombardy, its two spires in five stages, the crosses gilt. */
function peterPaul(a) {
  const c = 0xd7d2c6, c2 = 0xbeb8aa, X = 0.9, lite = a.lite, e = 4.6, rt = 0x8f5f4c, R = { arch: true, glass: 'glassD', frame: FR };
  for (const s of [-1, 1]) a.run(s > 0 ? [4.2, 3.6] : [-2.4, -4.8], s > 0 ? [4.2, -4.8] : [-2.4, 3.6], (b, l) => {
    const n = 6; b.wall(c, l, 0, 2.9, b.row(n, l, { ...R, w: 0.5, h: 1.5, y: 0.7, mv: 2, mh: 3, hood: 0.07 }), { deep: 0.12 }); b.lump(c2, l, 0.12, 0.1, 0, 2.84).face(rt, [-l / 2, 2.96, 0], [l / 2, 2.96, 0], [l / 2, 3.4, -1.3], [-l / 2, 3.4, -1.3]); for (let i = 0; i <= n; i++) b.lump(c, 0.26, 2.9, 0.12, (i / n - 0.5) * (l - 0.26), 0);
    b.at(0, 0, -1.3, 0, (q) => { q.wall(c, l, 3.36, e - 3.36, q.row(n, l, { ...R, w: 0.42, h: 0.85, y: 0.15 })); q.entab(c, l, 0, e - 0.02, 0.16, 0.14, lite ? 0 : 0.2); });
  });
  a.at(X, 0, 0, V, (t) => roofX(t, rt, -3.6, 4.8, 2.05, e + 0.12, 1.45, c)); a.run([4.2, -4.8], [-2.4, -4.8], (b, l) => b.wall(c, l, 0, e, b.row(3, 4, { ...R, w: 0.5, h: 1.5, y: 1.6 }))); a.lid(ROOF, rect(6.6, 1.3, X, 4.1), e);
  // the front: a deep round porch, a gallery of little arches, the rose, gables with a hem of arches
  a.at(X, 0, 4.75, 0, (b) => {
    b.at(0, 0, 0, 0, (m) => {
      const w = 2.5, H = 4.7; m.wall(c, w, 0, H, []); for (const [r, d] of [[0.82, 0.3], [0.68, 0.2], [0.54, 0.1]]) { m.archivolt(c, r - 0.13, 0.14, 0, 1.45, d); for (const s of [-1, 1]) m.box(c, 0.14, 1.45, d, s * (r - 0.06), 0, d / 2).cyl(0xa39c92, 0.045, 0.045, 1.3, 6, s * (r - 0.13), 0.08, d); }
      m.pane(0x5a3c28, 0.8, 1.3, 0, 0.12, 0.02).pane('bronze', 0.03, 1.3, 0, 0.12, 0.032); m.face(0x4a5e86, ...Array.from({ length: 11 }, (_, k) => [Math.cos(k * PI / 10) * 0.42, 1.45 + Math.sin(k * PI / 10) * 0.42, 0.022])); if (!lite) m.face('gold', ...Array.from({ length: 9 }, (_, k) => [Math.cos(k * PI / 8) * 0.2, 1.5 + Math.sin(k * PI / 8) * 0.2, 0.034]));
      m.lump(c2, w, 0.1, 0.1, 0, 2.46); for (let i = 0; i < 9; i++) { const u = (i - 4) * 0.27; m.box(c, 0.07, 0.4, 0.1, u - 0.135, 2.58, 0.05).pane(0x4a4c4a, 0.18, 0.42, u, 2.58, 0.014); if (!lite) m.archivolt(c, 0.095, 0.04, u, 2.94, 0.09); } m.lump(c2, w, 0.12, 0.14, 0, 3.08); rose(m, c, 0.46, 0, 3.92, 0.02, 12);
      m.face(c, [-w / 2, H, 0], [w / 2, H, 0], [0, H + 1.35, 0]); for (const s of [-1, 1]) for (let i = 0; i < (lite ? 0 : 7); i++) { const u = s * (0.1 + i * 0.175); m.box(c2, 0.09, 0.16, 0.08, u, H + 1.02 - Math.abs(u) * 1.08, 0.04); } for (const s of [-1, 1]) m.limb(c2, [s * w * 0.52, H - 0.02, 0.06], [0, H + 1.42, 0.06], 0.075, 0.075, 4); cross(m, 'gold', 0.6, 0, H + 1.42, 0);
      m.steps(0xb1ada2, 6.4, 0.12, 0.6, 3, 0, 0.32);
    });
    for (const s of [-1, 1]) b.at(s * 2.27, 0, -0.95, 0, (t) => {
      const w = 2.0; t.sides(rect(w, 2.0), (q, l, i) => {
        q.wall(c, l, 0, 2.5, i === 0 ? [{ ...R, u: 0, w: 0.52, h: 1.25, y: 0.12, glass: 0x5a3c28, hood: 0.12 }] : []); q.lump(c2, l, 0.12, 0.12, 0, 2.46); q.wall(c, l, 2.5, 2.4, [...[-1, 1].map((k) => ({ ...R, u: k * 0.26, w: 0.2, h: 0.8, y: 0.9 }))]); if (i === 0 && !lite) for (let k = 0; k < 5; k++) q.pane(0x4a4c4a, 0.18, 0.34, (k - 2) * 0.32, 2.62, 0.014).archivolt(c, 0.09, 0.04, (k - 2) * 0.32, 2.94, 0.06);
        q.face(c, [-l / 2, 4.9, 0], [l / 2, 4.9, 0], [0, 5.75, 0]); for (const k of [-1, 1]) q.limb(c2, [k * l * 0.52, 4.86, 0.03], [0, 5.8, 0.03], 0.06, 0.06, 4).lump(c, 0.24, 4.9, 0.1, k * (l / 2 - 0.12), 0);
      }); t.hip(c, 1.95, 1.95, 0.8, 0, 4.9, 0, 0.1);
      // the spire: a stage of great arches between turrets, one of clocks, a lantern, the cone
      t.sides(rect(1.5, 1.5), (q, l) => { q.wall(c, l, 4.9, 2.35, [{ ...R, u: 0, w: 0.78, h: 1.35, y: 0.75, glass: 0x2d3032, frame: c2, mv: 3, mh: 2, bar: 0.05, hood: 0.1 }], { deep: 0.2 }); q.entab(c, l, 0, 7.2, 0.16, 0.12, lite ? 0 : 0.16); }); t.lid(c2, rect(1.5, 1.5), 7.36);
      for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) t.cyl(c, 0.15, 0.15, 2.3, 8, p * 0.76, 5.3, q * 0.76).cyl(c, 0.19, 0.19, 0.08, 8, p * 0.76, 7.6, q * 0.76).cyl(c, 0, 0.17, 0.62, 8, p * 0.76, 7.68, q * 0.76);
      t.sides(rect(1.06, 1.06), (q, l) => { q.wall(c, l, 7.3, 1.3); q.entab(c, l, 0, 8.55, 0.12, 0.1); if (!lite) q.clock(0.32, 0, 7.98, 0.03, c2); }); t.lid(c2, rect(1.06, 1.06), 8.66); for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) t.cyl(c, 0, 0.12, 0.7, 6, p * 0.52, 8.6, q * 0.52);
      t.cyl(0x3a3d3e, 0.26, 0.26, 1.0, 8, 0, 8.66, 0); for (let k = 0; k < 8; k++) { const r = (k + 0.5) * PI / 4; t.cyl(c, 0.06, 0.06, 1.0, 6, Math.sin(r) * 0.36, 8.66, Math.cos(r) * 0.36); } t.lathe(c, [[0.46, 9.62], [0.46, 9.76], [0.38, 9.8], [0.03, 11.6]], lite ? 6 : 10, 0, 0, 0, { flat: true }); cross(t, 'gold', 0.62, 0, 11.55, 0);
    });
  });
  a.block(rect(1.75, 3.7, -3.3, 2.9), [shop({ h: 1.0, w: 0.4, pitch: 0.9 }), floors(0.82, 3, 0.7), { k: 'plain', h: 0.2 }], { c: 0xcfc6b0, para: 0.1 }); a.hip(rt, 1.9, 3.9, 0.4, -3.3, 3.62, 2.9, 2);
}

/** The St. Francis, 1904: four wings of grey Colusa stone on one rusticated foot, green copper along the cornices; behind it the tower of 1972. */
function stFrancis(a) {
  const c = 0x7a7468, c2 = 0x948e81, g = 0x5f8270, lite = a.lite, H = 11.4, x0 = -4.1, x1 = 9.1;
  a.block(rect(x1 - x0, 16.7, (x0 + x1) / 2, 0), [{ k: 'arch', h: 1.75, w: 0.62, oh: 0.86, oy: 0, glass: 'glassD', frame: 'bronze', mv: 3, mh: 3, hood: 0.12, key: true, pitch: 1.4, rust: [0.22, 0x5f5a51], deep: 0.18 }, { k: 'band', h: 0.16, out: 0.12, cor: 0.18, c: c2 }, floors(0.62, 1, 0.7, { c }), { k: 'band', h: 0.12, out: 0.1, c: c2 }], { c, para: 0 });
  for (let k = 0; k < 4; k++) { const z = -6.7 + k * 4.4667, w = 3.35, R = k === 3 || k === 0 ? rect(x1 - x0, w, (x0 + x1) / 2, z) : rect(11.2, w, x1 - 5.6, z);
    a.block(R, [floors(0.76, 9, 0.68, { pier: 0.52, sp: 0.42, sill: c2 }), { ...band(0.1, 0.09), c: c2 }, floors(0.78, 1, 0.68)], { c, y: 2.65, para: 0 }); a.sides(R, (b, l) => { b.entab(c2, l, 0, H - 1.03, 0.6, 0.5, lite ? 0 : 0.28).lump(g, l + 1.5, 0.14, 0.76, 0, H - 0.43).wall(c, l, H - 0.43, 0.5); if (!lite) for (const s of [-1, 1]) b.lump(c2, 0.24, 7.7, 0.05, s * (l / 2 - 0.12), 2.65); }); a.lid(ROOF, R, H - 0.1); if (!lite) a.at(x1 - 0.8, H - 0.1, z, 0, (b) => b.flag(['us', 'ca', 'us', 'ca'][k], 2.2, 0, 0, 0)); }
  a.box(c, 2.2, 9, 14, -3.0, 2.6, 0);
  // the entrance on Powell Street, between columns, red awnings either side
  a.run([x1, 8.35], [x1, -8.35], (b) => { for (const u of [-2.1, -0.7, 0.7, 2.1]) b.column(c2, 0.17, 1.5, u, 0.06, 0.3, 'doric', { n: lite ? 6 : 12 }); b.box(c2, 5.0, 0.2, 0.55, 0, 1.6, 0.24); b.balustrade(c2, 4.8, 0.32, 0, 1.8, 0.4); b.marquee(0x3a2f28, 2.6, 0.9, 0.24, 0, 1.18, { trim: 'gold', word: 'ST. FRANCIS', ink: 'gold' }); for (const u of [-6.3, -4.9, -3.5, 3.5, 4.9, 6.3]) b.awning(0x8a2028, 1.0, 0.34, 0.5, u, 1.3); });
  // the tower: ribs of buff concrete, bays between them, its top a row of round heads
  const t = 0xb3ab9a, T = rect(4.6, 13.2, -6.8, 0), Y = 23.2; a.block(T, [{ k: 'plain', h: 2.6 }, { k: 'grid', h: 0.64, f: 31, pier: 0.3, sp: 0.42, glass: 'glassD', pitch: 0.55, deep: 0.05 }, { k: 'plain', h: Y - 2.6 - 31 * 0.64 }], { c: t, para: 0.2 });
  a.sides(T, (b, l) => { const n = Math.round(l / 1.65); for (let i = 0; i <= n; i++) b.box(t, 0.42, Y - 0.8, 0.34, (i / n - 0.5) * (l - 0.42), 0, 0.12); for (let i = 0; i < n; i++) b.lathe(t, [[0.5, Y - 2.2], [0.5, Y + 0.6], [0.36, Y + 0.72], [0, Y + 0.74]], lite ? 4 : 8, ((i + 0.5) / n - 0.5) * (l - 0.42), 0, -0.1, { a0: -V, a1: V }); });
  if (!lite) a.run([-4.5, 6.6], [-4.5, -6.6], (b) => { for (const u of [-3.3, 0, 3.3]) { b.box(0x2f3438, 0.5, Y - 1, 0.1, u, 0.5, 0.14); b.lathe('lit', [[0.3, 0], [0.3, 0.62]], 8, u, 15 + u, 0.16, { a0: -V, a1: V }); } });
}

/** The Phelan Building, 1908: a wedge of ivory terra cotta to a round prow, dark shops below, two storeys of arches under the cornice, the little pergola on top. */
function phelan(a) {
  const c = 0xcdc7b8, k = 0x34332f, t = 0xb9b2a2, lite = a.lite, H = 9, C = [8.05, -5.3], r = 0.9;
  const R = [[-9.2, -6.2], ...Array.from({ length: 6 }, (_, i) => { const q = -V + i / 5 * (V + 0.966); return [C[0] + Math.cos(q) * r, C[1] + Math.sin(q) * r]; }), [-7.4, 6.35], [-7.4, -1.8], [-9.2, -2.6]];
  a.block(R, [{ k: 'grid', h: 1.35, c: k, pier: 0.14, sp: 0.2, glass: 'glassD', mull: 'bronze', bar: 'bronze', mv: 3, pitch: 1.3, deep: 0.16 }, { k: 'band', h: 0.14, out: 0.1, cor: 0.14 }, floors(0.64, 7, 0.64, { pier: 0.34, sp: 0.4, spc: t, spz: 0.03, sill: c, mull: FR }), { k: 'band', h: 0.1, out: 0.07 }, { k: 'arch', h: 1.35, w: 0.64, oh: 0.84, oy: 0.04, glass: 'glassD', frame: FR, mv: 2, mh: 3, hood: 0.08, key: true, pitch: 1.28, deep: 0.14 }, { k: 'band', h: 0.08, out: 0.06 }], { c, para: 0 });
  a.sides(R, (b, l) => { b.entab(c, l, 0, 7.5, 0.55, 0.42, lite ? 0 : 0.2).wall(c, l, 8.05, 0.28); if (l > 2 && !lite) { const n = Math.round(l / 1.28); for (let i = 0; i <= n; i++) b.lump(c, 0.2, 4.48, 0.06, (i / n - 0.5) * (l - 0.2), 1.49); } }); a.lid(ROOF, R, 8.12);
  a.at(3.2, 8.1, -3.6, 0, (b) => { b.box(c, 2.2, 0.5, 1.8, 0, 0, 0); for (const [x, z] of [[-0.9, -0.7], [0.9, -0.7], [0.9, 0.7], [-0.9, 0.7], [0, 0.7], [0, -0.7]]) b.column(c, 0.08, 0.8, x, 0.5, z, 'doric', { n: 8 }); b.box(c, 2.3, 0.14, 1.9, 0, 1.3, 0).hip(0x9a5f48, 2.4, 2.0, 0.4, 0, 1.44, 0, 0.6); if (!lite) b.flag('us', 1.6, 0, 1.8, 0); }); a.box(0xa9a59a, 3, 0.7, 2.6, -4, 8.1, -2); if (!lite) a.box(0xa9a59a, 1.6, 0.6, 1.6, -1, 8.1, 0);
}

/** The Hobart Building, 1914 (Willis Polk): cut stone in terra cotta on a crooked lot, its upper storeys round-ended, a tiled cap over the deep cornice. */
function hobart(a) {
  const c = 0xb0a692, t = 0xc2b9a6, lite = a.lite, P = [[-0.8, -4.85], [2.3, -4.9], [2.3, 1.7], [-2.3, 4.8], [-2.3, 1.0], [0.7, -1.1], [0.7, -2.1], [-0.8, -2.0]], y1 = 8.0;
  a.block(P, [{ k: 'arch', h: 1.5, w: 0.66, oh: 0.86, oy: 0, c: t, glass: 'glassD', frame: 'bronze', mv: 3, mh: 3, hood: 0.1, pitch: 1.35 }, { ...band(0.14, 0.1, 0.14), c: t }, floors(0.63, 9, 0.62, { pier: 0.5, sp: 0.42, sill: t }), { ...band(0.16, 0.12, 0.14), c: t }, floors(0.53, 1, 0.62)], { c, para: 0.1 });
  a.at(0.35, 0, -0.55, 0, (q) => { // (the round ends look north and south-west)
    const w = 1.95, L = 2.5, n = lite ? 4 : 8, E = []; for (let i = 0; i <= n; i++) { const u = i / n * PI; E.push([Math.cos(u) * w, L * 0.75 + Math.sin(u) * 1.35]); } for (let i = 0; i <= n; i++) { const u = PI + i / n * PI; E.push([Math.cos(u) * w, -L + Math.sin(u) * 1.35]); }
    q.block(E, [floors(0.63, 5, 0.56, { pier: 0.46, sp: 0.42 }), { ...band(0.16, 0.16, 0.16), c: t }, { k: 'arch', h: 0.95, w: 0.6, oh: 0.84, oy: 0.06, glass: 'glassD', frame: FR, mv: 2, hood: 0.06, hoodc: t, pitch: 0.56 }, { ...band(0.12, 0.08), c: t }, floors(0.6, 1, 0.56, { c: t })], { c, y: y1, para: 0 }); q.cornice(t, E, 12.98, 0.5, 0.42, { dentils: lite ? 0 : 0.22 }); q.prism(0x7f6555, grow(E, 0.34), 13.48, 0.72, { up: grow(E, -0.75), top: ROOF }); q.block(rect(1.6, 2.6, 0, -0.3), [floors(0.6, 1, 0.5)], { c: t, y: 14.3, para: 0.1 }); if (!lite) q.at(0.9, 14.3, 1.2, 0, (b) => b.flag('us', 2.2, 0, 0, 0));
  });
  a.run([-2.3, 1.0], [-2.3, 4.8], (b) => { if (!lite) b.text(0x4a4038, 'HOBART', 0.5, 0, 6.9, 0.03).text(0x4a4038, 'BUILDING', 0.28, 0, 6.5, 0.03); });
}

/** The Main Library, 1996: Sierra granite after City Hall's fashion to the Civic Center, steel and glass to the city, the round skylight of its atrium. */
function library(a) {
  const c = 0xbdbcb6, c2 = 0xa6a59f, lite = a.lite, R = rect(21.2, 11.4), y1 = 1.55;
  const S = [{ k: 'rect', h: y1, w: 0.42, oh: 0.52, oy: 0.26, glass: 'glassD', frame: FR, mv: 2, pitch: 1.32, rust: [0.26, 0x8f8e88], deep: 0.14 }, { k: 'band', h: 0.16, out: 0.12, c: c2 }, { k: 'rect', h: 2.65, w: 0.44, oh: 0.88, oy: 0.05, glass: 'glass', frame: 'steel', mv: 3, mh: 7, pitch: 1.32, deep: 0.2, pil: [0.34, 0.08] }], M = [{ k: 'grid', h: y1, pier: 0.2, sp: 0.2, glass: 'glassD', mull: 'steel', mv: 3, pitch: 1.32, deep: 0.2 }, { k: 'band', h: 0.16, out: 0.12, c: c2 }, { k: 'grid', h: 0.884, f: 3, pier: 0.12, sp: 0.18, spc: 'steel', glass: 'glass', mull: 'steel', bar: 'steel', mv: 4, pitch: 1.32, deep: 0.14 }];
  a.block(R, S, { c, para: 0, sideOf: (i) => (i === 1 ? M : undefined) }); a.sides(R, (b, l) => { b.entab(c, l, 0, 4.36, 0.5, 0.34, lite ? 0 : 0.26).wall(c, l, 4.86, 0.26); }); a.lid(ROOF, R, 4.95);
  a.block(rect(18.6, 8.8), [{ k: 'grid', h: 0.75, pier: 0.4, sp: 0.4, glass: 'glass', pitch: 0.7, deep: 0.08 }, { k: 'band', h: 0.14, out: 0.14 }], { c, y: 4.95, para: 0.2 }); a.cyl('steel', 1.75, 1.75, 0.34, lite ? 12 : 24, 1.2, 5.6, 0); a.lathe('glassW', [[1.7, 0], [1.3, 0.42], [0.7, 0.66], [0, 0.72]], lite ? 12 : 24, 1.2, 5.94, 0); if (!lite) a.ribs('steel', [[1.72, 0.02], [1.32, 0.44], [0.72, 0.68], [0.02, 0.74]], 12, 0.05, 0.03, 1.2, 5.94, 0); a.box(0xa9a8a2, 5, 0.5, 2, -5.5, 5.7, 1).box(0xa9a8a2, 3, 0.6, 3, 6.5, 5.7, -1.5);
  a.run([-10.6, -5.7], [-10.6, 5.7], (b) => { b.box(c, 4.4, 4.3, 0.34, 0, 0, 0.1); for (const u of [-1.3, 0, 1.3]) b.pane('glassWarm', 0.8, 1.5, u, 0.1, 0.284).pane('glass', 0.8, 2.1, u, 1.95, 0.284).box('bronze', 0.9, 0.08, 0.1, u, 1.6, 0.3).pane('bronze', 0.04, 1.5, u, 0.1, 0.296).pane('bronze', 0.8, 0.04, u, 1.1, 0.297).pane('steel', 0.03, 2.1, u - 0.2, 1.95, 0.296).pane('steel', 0.03, 2.1, u + 0.2, 1.95, 0.296).pane('steel', 0.8, 0.03, u, 2.7, 0.297).pane('steel', 0.8, 0.03, u, 3.4, 0.297); for (const u of [-1.95, -0.65, 0.65, 1.95]) b.lump(c2, 0.26, 2.5, 0.08, u, 1.7, 0.27); b.steps(c2, 4.6, 0.12, 0.5, 2, 0, 0.27); b.text(0x55534e, 'SAN FRANCISCO PUBLIC LIBRARY', 0.24, 0, 4.42, 0.36); if (!lite) for (const s of [-1, 1]) b.flag(s < 0 ? 'us' : 'ca', 3.4, s * 3.4, 0, 1.0); });
  a.run([-10.6, 5.7], [10.6, 5.7], (b) => b.box('steel', 3.4, 0.1, 1.0, 4, 1.5, 0.5).pane('glassWarm', 2.6, 1.3, 4, 0.05, 0.03));
}

/** Davies Hall, 1980: a round-fronted hall of white concrete and glass, a terrace about it on every floor, a low ribbed roof like a lid. */
function davies(a) {
  const c = 0xcfccc3, c2 = 0xb3b0a7, m = 0x8b9294, lite = a.lite, n = lite ? 7 : 14;
  const arc = (k) => { const P = [[10.9 + k, 8.2 + k * 0.4]]; for (let i = 0; i <= n; i++) { const t = i / n * 1.42; P.push([-1.2 + Math.cos(t) * (12.1 + k), 1.0 - Math.sin(t) * (8.3 + k)]); } P.push([-4.9, -7.2 - k], [-4.9, 1.7], [-6, 1.7], [-6, 8.2 + k * 0.4]); return P; };
  const A = arc(-0.55), B = arc(0.25), D = arc(0);
  a.block(A, [{ k: 'grid', h: 1.35, pier: 0.05, sp: 0.06, glass: 'glass', mull: 'steel', pitch: 0.9, deep: 0.03 }], { c: c2, roof: null }); a.prism(c, B, 1.3, 0.22, { top: c2, under: c2 }); a.sides(B, (b, l) => { b.pane('glassW', l, 0.24, 0, 1.52, -0.02).box('steel', l, 0.035, 0.035, 0, 1.76, -0.02); });
  a.block(A, [{ k: 'grid', h: 1.35, pier: 0.05, sp: 0.06, glass: 'glass', mull: 'steel', pitch: 0.9, deep: 0.03 }], { c: c2, y: 1.52, roof: null });
  a.sides(D, (b, l) => { const k = Math.max(1, Math.round(l / 0.85)); for (let i = 0; i < k; i++) b.box(c, 0.14, 1.35, 0.42, ((i + 0.5) / k - 0.5) * l, 1.5, -0.25).cyl(c, 0.12, 0.12, 1.3, lite ? 5 : 8, ((i + 0.5) / k - 0.5) * l, 0, -0.2); });
  a.prism(c, B, 2.85, 0.2, { under: c2 }); a.block(arc(0.12), [{ k: 'plain', h: 0.5 }, { k: 'grid', h: 0.36, pier: 0.4, sp: 0.1, glass: 'glassD', pitch: 0.4, deep: 0.08 }, { k: 'plain', h: 0.62 }], { c, y: 3.05, para: 0 }); a.prism(c, arc(0.3), 4.5, 0.16, { top: m, under: c2 });
  const top = arc(0.1), sh = (k) => top.map(([x, z]) => [1.8 + (x - 1.8) * k, 0.2 + (z - 0.2) * k]); a.prism(m, sh(1), 4.66, 0.75, { up: sh(0.8) }); a.prism(m, sh(0.8), 5.41, 0.42, { up: sh(0.5) }); a.prism(m, sh(0.5), 5.83, 0.17, { up: sh(0.16), top: m });
  if (!lite) for (let i = 1; i < n + 1; i++) { const p = sh(1)[i], q = sh(0.8)[i], r = sh(0.5)[i], e = sh(0.16)[i]; a.limb(0xa9afb0, [p[0], 4.68, p[1]], [q[0], 5.43, q[1]], 0.035, 0.035, 4).limb(0xa9afb0, [q[0], 5.43, q[1]], [r[0], 5.85, r[1]], 0.035, 0.035, 4).limb(0xa9afb0, [r[0], 5.85, r[1]], [e[0], 6.02, e[1]], 0.03, 0.03, 4); }
  a.block(rect(6.3, 6.6, -8.95, 4.95), [{ k: 'grid', h: 1.2, pier: 0.3, sp: 0.3, glass: 'glassD', pitch: 1.6, deep: 0.1 }, { k: 'plain', h: 4.2 }], { c, para: 0.2 }); a.box(c2, 3, 0.6, 3, -9, 5.2, 5); a.limb('steel', [3, 6, 0.2], [3, 8.4, 0.2], 0.05, 0.02, 5);
  a.run([10.95, 8.2], [10.95, 1.2], (b) => { b.box(c, 3.0, 0.16, 1.4, 0, 1.36, 0.5); b.text(0x55534e, 'DAVIES SYMPHONY HALL', 0.26, 0, 3.12, 0.16); });
}

/** A pipe of square section through pts, a path in the wall's plane ([along, up]), w across the plane and s thick in it (a number, or one a point), mitred at
 *  its bends; open: its last end is a dark hole with a lip. */
function tube(a, c, pts, w, s, open = null) {
  const n = pts.length, dir = (i) => { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, z = w / 2;
  const off = pts.map((p, i) => { const e = dir(Math.max(0, i - 1)), f = dir(Math.min(n - 2, i)), d = 1 + e[0] * f[0] + e[1] * f[1], t = (Array.isArray(s) ? s[i] : s) / 2 / Math.max(0.35, d); return [-(e[1] + f[1]) * t, (e[0] + f[0]) * t]; });
  const P = (i, k, u) => [pts[i][0] + off[i][0] * k, pts[i][1] + off[i][1] * k, u];
  for (let i = 0; i + 1 < n; i++) a.face(c, P(i, -1, z), P(i + 1, -1, z), P(i + 1, 1, z), P(i, 1, z)).face(c, P(i + 1, -1, -z), P(i, -1, -z), P(i, 1, -z), P(i + 1, 1, -z)).face(c, P(i, 1, z), P(i + 1, 1, z), P(i + 1, 1, -z), P(i, 1, -z)).face(c, P(i, -1, -z), P(i + 1, -1, -z), P(i + 1, -1, z), P(i, -1, z));
  a.face(c, P(0, -1, -z), P(0, -1, z), P(0, 1, z), P(0, 1, -z)).face(c, P(n - 1, -1, z), P(n - 1, -1, -z), P(n - 1, 1, -z), P(n - 1, 1, z));
  if (open !== null) { const e = dir(n - 2), k = 0.62, h = z * k, m = [pts[n - 1][0] + e[0] * 0.012, pts[n - 1][1] + e[1] * 0.012], O = off[n - 1], Q = (t, u) => [m[0] + O[0] * t * k, m[1] + O[1] * t * k, u]; a.face(open, Q(-1, h), Q(-1, -h), Q(1, -h), Q(1, h)); }
}

/** The Vaillancourt Fountain, 1971: a jumble of square concrete pipes, forty feet high, thrown up along the two landward sides of a five-cornered pool; their open
 *  ends pour into it, square slabs lead out over the water. */
function vaillancourt(a) {
  const c = 0xa39d92, c2 = 0x8b857a, d = smooth(0x2b2925), w = smooth(0xb9cdd2), pool = [[-4.7, -0.4], [-3.7, 3.6], [0.3, 4.8], [3.1, 3.7], [0.5, -0.95]], lite = a.lite, S = 0.42;
  a.prism(c, grow(pool, 0.16), 0, 0.2, { top: c }); a.prism(c2, grow(pool, 0), 0.2, 0.06, { top: 'glassG' });
  for (const [x, z, r] of [[-2.6, 2.6, 0.2], [-1.7, 2.1, 0.2], [-0.9, 2.7, 0.2], [-0.2, 1.9, 0.2], [0.6, 2.5, 0.2], [1.2, 3.2, 0.2], [-0.5, 3.6, 0.2], [-2.7, 1.5, 0.2]]) a.at(x, 0, z, r, (b) => b.box(c, 0.62, 0.36, 0.62, 0, 0, 0));
  // the walks behind, a wall on the pool and a rail, two flights up
  a.run([-3.6, -1.35], [0.7, -1.75], (b, l) => { b.box(c, l, 0.85, 0.8, 0, 0, -0.4); b.pane(d, 0.5, 0.5, -1.2, 0.2, 0.01).pane(d, 0.5, 0.5, 0.9, 0.2, 0.01); for (let i = 0; i < 6; i++) b.box(c2, 0.2, 0.85 - i * 0.14, 0.7, -l / 2 - 0.1 - i * 0.2, 0, -0.42); if (!lite) for (const y of [1.0, 1.14]) b.box('steel', l, 0.025, 0.025, 0, y, -0.04); });
  a.run([0.7, -1.75], [3.75, 3.2], (b, l) => { b.box(c, l, 0.85, 0.8, 0, 0, -0.4); for (const u of [-1.8, 0.2, 2.0]) b.pane(d, 0.5, 0.5, u, 0.2, 0.01); for (let i = 0; i < 6; i++) b.box(c2, 0.2, 0.85 - i * 0.14, 0.7, l / 2 + 0.1 + i * 0.2, 0, -0.42); if (!lite) for (const y of [1.0, 1.14]) b.box('steel', l, 0.025, 0.025, 0, y, -0.04); });
  // the pipes along either wall: [turn, how far out, path, open]; water falls from the open ends
  const pour = (b, p, s) => { const [x, y] = p[p.length - 1]; if (y > 0.3) for (const r of [0, PI]) b.at(x, 0, 0, r, (q) => q.pane(w, 0.2, y - 0.3, 0, 0.27, 0.05)); };
  const N = [[0.0, 0.25, [[-2.3, 0], [-2.2, 1.35], [-1.5, 1.95], [-0.5, 1.75], [-0.1, 1.05]], 1], [0.25, 0.9, [[-2.0, 0], [-1.9, 0.75], [-1.2, 0.85], [-0.8, 0.5]], 1], [-0.12, -0.3, [[-0.9, 0.6], [-0.2, 2.2], [0.5, 2.0], [0.7, 1.5]], 1], [0.1, 0.55, [[1.7, 0], [1.6, 2.4]], 0], [0.1, 0.9, [[1.65, 1.5], [0.9, 1.2], [0.55, 0.75]], 1]];
  const E = [[0.1, 0.2, [[-2.3, 0], [-2.4, 2.1], [-1.6, 2.4], [-1.2, 1.85]], 1], [-0.2, 0.8, [[-1.9, 0.05], [-0.2, 1.45]], 0], [0.0, 0.3, [[-0.5, 0], [-0.55, 1.5], [0.2, 2.15], [0.75, 1.6]], 1], [0.15, 1.0, [[0.3, 0], [0.45, 0.8], [1.1, 0.85], [1.4, 0.45]], 1], [-0.1, 0.1, [[1.2, 0], [1.2, 2.4]], 0], [-0.1, 0.5, [[1.2, 1.35], [1.9, 1.75], [2.35, 1.3]], 1], [0.1, 0.0, [[2.6, 0], [2.6, 1.95], [3.3, 1.95], [3.5, 1.35]], 1]];
  for (const [p, q, L] of [[[-3.6, -1.35], [0.7, -1.75], N], [[0.7, -1.75], [3.75, 3.2], E]]) a.run(p, q, (b) => { for (const [r, z, P, o] of L) b.at(0, 0, z, r, (t) => { tube(t, c, P, S, S, o ? d : null); if (o) pour(t, P, S); }); });
}

/** Cupid's Span in Rincon Park (Oldenburg and van Bruggen, 2002): a drawn bow of ochre, half sunk in the ground, sixty feet high, its silver arrow shot
 *  into the lawn, the feathers red, the string a blue cable. */
function cupid(a) {
  const o = smooth(0xd08a2c), o2 = smooth(0xb8741e), red = smooth(0xc42a26), lite = a.lite;
  a.at(0, 0, 0, V, (b) => { // (as it is seen from the bay: along the wall to the right is north)
    const T = [[1.0, -0.25], [1.5, 0.55], [2.0, 1.4], [2.6, 2.25], [3.2, 2.85], [3.75, 3.1], [4.25, 3.12]], L = [[-1.6, -0.25], [-2.1, 0.35], [-2.7, 0.85], [-3.3, 1.08], [-3.9, 0.95], [-4.4, 0.6]];
    tube(b, o, T, 0.62, [0.56, 0.54, 0.48, 0.4, 0.33, 0.26, 0.2]); tube(b, o, L, 0.62, [0.54, 0.52, 0.45, 0.37, 0.28, 0.2]);
    if (!lite) for (const P of [T, L]) for (const s of [-1, 1]) b.at(0, 0, s * 0.32, 0, (q) => tube(q, o2, P, 0.06, 0.1));
    // the arrow
    const f = [0.75, -0.1], n = [-0.75, 3.75], d = [(n[0] - f[0]), (n[1] - f[1])], l = Math.hypot(...d), e = [d[0] / l, d[1] / l], at = (k, u = 0) => [f[0] + e[0] * k - e[1] * u, f[1] + e[1] * k + e[0] * u];
    b.limb('steel', [...f, 0], [...at(l * 0.99), 0], 0.1, 0.085, lite ? 6 : 10);
    for (const t of [0, 2.094, 4.189]) { const S = Math.sin(t + 0.5), C = Math.cos(t + 0.5), W = (k, u, z = 0) => { const p = at(l * k, u * C); return [p[0], p[1], u * S + z]; }, m = lite ? 3 : 9;
      for (let i = 0; i < m; i++) { const k = 0.62 + i / m * 0.36, q = 0.62 + (i + 1) / m * 0.36, u = (r) => 0.52 * Math.min(1, (r - 0.6) * 9) , z = i % 2 ? 0.03 : -0.03, A = [W(k, 0.08), W(q, 0.08), W(q + 0.035, u(q), z), W(k + 0.035, u(k), z)]; b.face(red, ...A).face(red, ...[...A].reverse()); } }
    const s = [...at(l * 0.965), 0], c = smooth(0x2f7fa0); b.limb(c, s, [4.05, 3.18, 0], 0.022, 0.022, 4).limb(c, s, [-4.2, 0.82, 0], 0.022, 0.022, 4);
  });
}

/** The Contemporary Jewish Museum: the Jessie Street substation of 1907 (Willis Polk), red brick with a cream arch and an ornate little door, and through it
 *  Daniel Libeskind's blue steel of 2008: a cube on its corner at the west end, a long skewed box along the roof. */
function jewish(a) {
  const c = 0x84503f, t = 0xd8d1c2, b2 = 'blueSteel', lite = a.lite, y = 2.45, P = [[-6.2, 2.0], [8.4, 2.05], [8.4, -2.75], [-7.6, -2.8], [-7.7, 0.9]];
  a.run([-6.2, 2.0], [8.4, 2.05], (b, l) => {
    b.wall(c, l, 0, y, [{ u: -5.0, w: 0.72, h: 1.0, y: 0.05, glass: 'glassD', frame: FR }, { arch: true, u: -1.6, w: 1.5, h: 2.05, y: 0.02, glass: 'glassD', frame: FR, mv: 5, mh: 6, hood: 0.2, hoodc: t, jamb: 0.2, key: t }, { u: 2.4, w: 0.95, h: 0.95, y: 0.1, glass: 'glassD', frame: FR }, { u: 4.0, w: 0.95, h: 0.95, y: 0.1, glass: 'glassD', frame: FR }], { deep: 0.16 });
    b.lump(t, 1.4, 0.16, 0.1, -1.6, 0.86).pane('glass', 0.9, 0.8, -1.6, 0.04, -0.12).lump(t, 0.16, 1.05, 0.08, -5.45, 0).lump(t, 0.16, 1.05, 0.08, -4.55, 0).lump(t, 1.2, 0.16, 0.12, -5.0, 1.05).box(t, 0.5, 0.42, 0.12, -5.0, 1.21, 0.06);
    b.entab(t, l, 0, 2.08, 0.2, 0.16, lite ? 0 : 0.16).lump(c, l, 0.34, 0.02, 0, 2.28); b.text(0x26282a, 'CONTEMPORARY', 0.13, -3.3, 0.98, 0.02, 0.02).text(0x26282a, 'JEWISH MUSEUM', 0.13, -3.3, 0.8, 0.02, 0.02); b.lump(0x9a9892, l, 0.1, 0.03, 0, 0);
    for (const u of [-2.9, -0.3]) if (!lite) b.lump(0x2a2c2c, 0.08, 0.2, 0.1, u, 1.25);
  });
  a.sides(P, (b, l, i) => { if (i) { b.wall(c, l, 0, y, i === 1 ? b.row(3, 3.6, { arch: true, w: 0.7, h: 1.6, y: 0.3, glass: 'glassD', frame: FR, hood: 0.1, hoodc: t }) : []); b.lump(t, l, 0.14, 0.1, 0, 2.3); } }); a.lid(ROOF, P, y - 0.04);
  const blue = (o, X, Y, Z, R, W) => { const [p, q, r] = R, r3 = (v) => { let [x, y, z] = v; [x, y] = [x * Math.cos(p) - y * Math.sin(p), x * Math.sin(p) + y * Math.cos(p)]; [y, z] = [y * Math.cos(q) - z * Math.sin(q), y * Math.sin(q) + z * Math.cos(q)]; [x, z] = [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)]; return [X + x, Y + y, Z + z]; };
    const H = W.map((v) => v / 2), F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]];
    F.forEach((f, i) => { const V4 = f.map((v) => v.map((e, k) => e * H[k])); a.face(b2, ...V4.map(r3)); if (i > 4 || lite) return; // (its panes: small lozenges)
      const M = (u, v, e) => { const m = [0, 1, 2].map((k) => (V4[0][k] * (1 - u) + V4[1][k] * u) * (1 - v) + (V4[3][k] * (1 - u) + V4[2][k] * u) * v), n = [0, 1, 2].map((k) => (V4[0][k] + V4[2][k]) / 2), l = Math.hypot(...n) || 1; return r3(m.map((x, k) => x + n[k] / l * e)); };
      for (const [u, v] of [[0.26, 0.7], [0.62, 0.8], [0.45, 0.42], [0.8, 0.45], [0.22, 0.24], [0.66, 0.16]]) { const d = 0.055, k = Math.hypot(...[0, 1, 2].map((q) => V4[1][q] - V4[0][q])) / Math.hypot(...[0, 1, 2].map((q) => V4[3][q] - V4[0][q])); a.face('lit', M(u, v - d * 1.4, 0.012), M(u + d / k, v, 0.012), M(u, v + d * 1.4, 0.012), M(u - d / k, v, 0.012)); } }); };
  blue(0, -7.9, 1.82, 0.9, [0.62, 0.5, 0.35], [2.4, 2.4, 2.4]); blue(0, 1.2, 2.75, -1.5, [0.05, 0.16, 0.04], [9.6, 1.5, 1.9]);
}

/** A bazaar of old Chinatown, rebuilt after 1906 for the visitors: brick with green tiled eaves turned up at the corners, a pagoda over the street corner. */
const eave = (a, c, R, y, out, h) => { const G = grow(R, out), n = R.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = R[i], q = R[j], P = G[i], Q = G[j], m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], k = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], up = h * 0.42; a.face(c, [P[0], y + up, P[1]], [m[0], y, m[1]], [k[0], y + h, k[1]], [p[0], y + h, p[1]]).face(c, [m[0], y, m[1]], [Q[0], y + up, Q[1]], [q[0], y + h, q[1]], [k[0], y + h, k[1]]).face(0x8a3a2c, [m[0], y - 0.01, m[1]], [P[0], y + up - 0.01, P[1]], [p[0], y + h * 0.5, p[1]], [k[0], y + h * 0.4, k[1]]).face(0x8a3a2c, [Q[0], y + up - 0.01, Q[1]], [m[0], y - 0.01, m[1]], [k[0], y + h * 0.4, k[1]], [q[0], y + h * 0.5, q[1]]); } };
function singFat(a) {
  const c = 0xb08a64, g = 0x3f7a5c, r = smooth(0x9a2c22), lite = a.lite, R = rect(6.4, 11.8, 0.2, 0), y = 3.1;
  a.block(R, [shop({ h: 0.78, w: 0.8, pitch: 1.0, c: 0x7a3a2c }), { ...band(0.1, 0.08), c: g }, { k: 'rect', h: 0.72, f: 2, w: 0.44, oh: 0.62, oy: 0.2, glass: 'glassD', frame: g, sill: true, pitch: 0.86 }, { ...band(0.07, 0.06), c: g }, { k: 'arch', h: 0.71, w: 0.5, oh: 0.8, oy: 0.08, glass: 'glassD', frame: g, hood: 0.05, hoodc: g, pitch: 0.86 }], { c, para: 0 }); a.lid(ROOF, R, y); eave(a, g, R, y - 0.08, 0.34, 0.3); eave(a, g, grow(R, 0.02), 0.84, 0.2, 0.14);
  a.sides(R, (b, l, i) => { if (i === 1 || i === 2) { const n = i === 1 ? 3 : 2; for (let k = 0; k < n; k++) { const u = ((k + 0.5) / n - 0.5) * (l - 1.6); b.box(r, 1.5, 0.05, 0.34, u, 2.32, 0.17); if (!lite) b.balustrade(g, 1.5, 0.2, u, 2.37, 0.3); } } });
  a.at(2.35, 0, -4.85, 0, (t) => { // the pagoda on the corner of Grant and California
    let Y = y; for (const [w, h] of [[2.0, 0.85], [1.5, 0.62], [1.05, 0.5]]) { const q = rect(w, w); t.block(q, [{ k: 'grid', h, pier: 0.3, sp: 0.3, c: r, glass: 'glassD', mull: smooth(0xc9a03c), pitch: 0.5, deep: 0.06 }], { c: r, y: Y, roof: null }); eave(t, g, q, Y + h - 0.12, 0.3, 0.3); if (!lite) t.sides(grow(q, 0.05), (b, l) => b.balustrade(smooth(0xc9a03c), l, 0.15, 0, Y + 0.02, 0)); Y += h + 0.1; } t.hip(g, 1.1, 1.1, 0.55, 0, Y - 0.02, 0, 0.1); t.lathe('gold', [[0.05, 0], [0.09, 0.1], [0.03, 0.2], [0.06, 0.3], [0, 0.5]], 6, 0, Y + 0.45, 0);
  });
  a.run([3.4, 5.9], [3.4, -5.9], (b) => { b.lump(r, 2.6, 0.3, 0.07, 0.6, 1.0).text(smooth(0xe0b848), 'SING FAT', 0.2, 0.6, 1.05, 0.08); });
}

/** The Malloch Building at the head of the Filbert Steps, 1937: white, round at the corner where the glass bricks are, ship's rails along the decks, silvery
 *  panels scratched into its stucco (their figures are Meshy's to make: here are the bridge and the rays behind them). */
function malloch(a) {
  const c = smooth(0xe4e2da), c2 = smooth(0xc3c6c4), p = smooth(0xb4bcbf), gb = smooth(0xa8c0c4), lite = a.lite, H = 2.9, r = 0.7, X0 = -4.75, Z0 = -2.15, n = lite ? 3 : 6, W = { glass: 'glassD', frame: c2, mv: 3 };
  const corner = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * V; return [X0 + r - Math.sin(t) * r, Z0 + r - Math.cos(t) * r]; }), R = [[X0, 2.2], [0.45, 2.2], [0.45, 1.1], [1.9, 1.1], [3.5, 0.6], [4.85, 0.1], [4.85, Z0], ...corner];
  const F = { k: 'rect', h: 0.7, w: 0.62, oh: 0.52, oy: 0.3, pitch: 1.15, ...W }; a.block(R, [{ k: 'plain', h: 0.1 }, { ...F, f: 4 }], { c, para: 0, sideOf: (i, l) => (l < 0.6 ? [{ k: 'plain', h: 2.2 }, { k: 'grid', h: 0.48, pier: 0, sp: 0.1, glass: gb, mull: c2, bar: c2, mv: 3, pitch: 0.3, deep: 0.01 }, { k: 'plain', h: 0.22 }] : undefined) });
  a.sides(R, (b, l) => { b.wall(c, l, H, 0.12).lump(c2, l, 0.04, 0.05, 0, H + 0.08); if (!lite) { for (const y of [0.13, 0.21]) b.box('steel', l, 0.016, 0.016, 0, H + y, -0.04); for (const y of [0.76, 1.46, 2.16]) b.lump(c2, l, 0.025, 0.015, 0, y + 0.02); } }); a.lid(ROOF, R, H); a.box(c, 0.8, 0.7, 0.8, 0.6, H, 0.2).box(c, 1.6, 0.5, 1.2, -1.2, H, 0.7);
  const panel = (b, u, k) => { b.pane(p, 0.62, 1.55, u, 0.75, 0.014); if (lite) return; for (let i = 0; i < 5; i++) b.face(c2, [u - 0.3 + i * 0.12, 0.76, 0.022], [u - 0.26 + i * 0.12, 0.76, 0.022], [u + (i - 2) * 0.05 + 0.01, 1.35, 0.022], [u + (i - 2) * 0.05, 1.35, 0.022]); b.pane(c, 0.05, 0.62, u - 0.12, 1.5, 0.022).pane(c, 0.05, 0.62, u + 0.02, 1.5, 0.022).pane(c, 0.19, 0.03, u - 0.05, 1.7, 0.024).pane(c, 0.19, 0.03, u - 0.05, 1.92, 0.024).pane(c, 0.58, 0.03, u, 1.52, 0.024); };
  a.run([X0, Z0 + r], [X0, 2.2], (b) => { panel(b, -1.32); b.box(smooth(0x2c2e30), 1.1, 2.5, 0.04, 1.0, 0.1, 0.0).pane('glass', 0.5, 2.5, 1.0, 0.12, 0.04); for (let i = 1; i < 4; i++) b.box(c, 1.1, 0.05, 0.12, 1.0, 0.1 + i * 0.62, 0.05); b.box(c, 1.5, 0.08, 0.5, 1.0, 2.62, 0.2); });
  a.run([4.85, Z0], [X0 + r, Z0], (b, l) => { panel(b, l / 2 - 0.4); });
  a.at(4.0, 0, Z0 + 1.0, 0, (b) => { for (const [i, w] of [[1, 1.5], [2, 1.2], [3, 0.8]]) { const G = rect(w, 2.1, 0.85 + w / 2 - 0.05, 0); b.prism(c, G, 0.66 + (i - 1) * 0.7, 0.1, { under: c2 }); if (!lite) b.sides(G, (q, l, s) => { if (s !== 3) for (const y of [0.18, 0.28]) q.box('steel', l, 0.016, 0.016, 0, 0.66 + (i - 1) * 0.7 + y, -0.02); }); } });
}

/** Taylor Street at the Wharf: the crab stands under their awnings, kettles steaming on the pavement, and where Alioto's stood (gone in 2026) the open deck of
 *  Alioto's Plaza, with picnic tables and steps to sit on over the lagoon. */
function taylorStands(a) {
  const c = 0xdedad0, wood = smooth(0x8b7a62), lite = a.lite, P = [[-4.4, 5.5], [3.5, 5.6], [3.5, -1.3], [-0.6, -1.25], [-0.7, -0.2], [-3.7, -0.2], [-3.6, 3.2], [-4.8, 3.2], [-4.8, 4.8], [-4.4, 4.8]], blue = smooth(0x2f5f9a), red = smooth(0xb03028);
  a.block(P, [{ k: 'rect', h: 1.0, w: 0.8, oh: 0.74, oy: 0.06, glass: 'glassD', frame: 'white', mv: 3, pitch: 1.35 }, { ...band(0.08, 0.07), c: 0xc9c4b8 }, floors(0.62, 1, 0.9, { pier: 0.5 })], { c, para: 0.14 });
  a.hip(0x9a5a44, 2.6, 2.8, 0.5, 2.0, 1.82, 4.0, 0.8); a.box(0xa9a59a, 1.4, 0.5, 1.4, -1.6, 1.7, 2.6);
  a.run([3.5, 5.6], [3.5, -1.3], (b) => {
    [["NICK'S LIGHTHOUSE", blue], ['GUARDINO\'S', red], ['SABELLA & LA TORRE', smooth(0x2f6a50)]].forEach(([w, k], i) => { const u = (i - 1) * 2.25; b.awning(k, 2.05, 0.26, 0.62, u, 0.8, 0xe8e4da).box(k, 2.05, 0.3, 0.08, u, 1.12, 0.05).text('white', w, 0.15, u, 1.19, 0.1); b.box('white', 1.9, 0.42, 0.34, u, 0, 0.36).box('steel', 1.8, 0.04, 0.3, u, 0.42, 0.36);
      for (let j = 0; j < (lite ? 2 : 6); j++) b.ball(smooth(j % 3 ? 0xc4502c : 0xd8d2c2), 0.055, u + (j - 2.5) * 0.28, 0.47, 0.36, 1.3, 0.6, 1, 6); if (!lite) b.cyl('steel', 0.13, 0.13, 0.34, 10, u + 0.95, 0.1, 0.72).cyl('chrome', 0.14, 0.12, 0.05, 10, u + 0.95, 0.44, 0.72); });
  });
  const D = [[-1.2, -1.4], [3.4, -1.4], [3.4, -5.6], [-0.4, -6.2]]; a.prism(wood, D, 0, 0.16, { top: wood }); if (!lite) a.run([-0.4, -6.2], [-1.2, -1.4], (b, l) => { for (let i = 1; i < 16; i++) b.pane(smooth(0x6f6150), 0.02, 0.16, (i / 16 - 0.5) * l, 0, 0.012); });
  a.run([3.4, -5.6], [-0.4, -6.2], (b, l) => { for (let i = 0; i <= 6; i++) b.box('steel', 0.03, 0.24, 0.03, (i / 6 - 0.5) * l, 0.16, -0.04); b.box('steel', l, 0.03, 0.03, 0, 0.39, -0.04).box('steel', l, 0.015, 0.015, 0, 0.28, -0.04); }); a.run([-0.4, -6.2], [-1.2, -1.4], (b, l) => { for (let i = 0; i < 3; i++) b.box(wood, l * 0.8, 0.3 - i * 0.09, 0.22, 0, 0.1, -0.7 + i * 0.22); b.box('steel', l, 0.03, 0.03, 0, 0.39, -0.03); for (let i = 0; i <= 7; i++) b.box('steel', 0.03, 0.24, 0.03, (i / 7 - 0.5) * l, 0.16, -0.03); });
  for (const [x, z, r] of [[0.6, -2.2, 0.1], [1.9, -2.3, -0.1], [2.7, -3.3, V], [1.3, -3.6, 0.05], [0.5, -4.9, 0.2], [2.0, -4.9, 0]]) a.at(x, 0.16, z, r, (b) => { b.box(0xa8906c, 0.62, 0.025, 0.26, 0, 0.15, 0); for (const s of [-1, 1]) { b.box(0xa8906c, 0.62, 0.02, 0.09, 0, 0.085, s * 0.24); b.box(0x6f6150, 0.03, 0.15, 0.5, s * 0.22, 0, 0); } });
}

/** The Ferry Plaza farmers' market before the Ferry Building: white canopies in a row, crates of fruit beneath. */
const market = (n) => (a) => {
  const w = smooth(0xf0eee6), F = [0xc8402c, 0xd88a2a, 0x6f9a3c, 0xd8c24a, 0x7a3a5c, 0xe0a058].map(smooth), t = 0.62, p = 0.76;
  for (let i = 0; i < n; i++) a.at((i - (n - 1) / 2) * p, 0, 0, 0, (b) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('steel', 0.018, 0.46, 0.018, x * t * 0.47, 0, z * t * 0.47); b.hip(w, t, t, 0.2, 0, 0.46, 0, 0.05); b.sides(rect(t, t), (q, l) => q.pane(w, l, 0.06, 0, 0.42, 0).face(w, [l / 2, 0.42, -0.002], [-l / 2, 0.42, -0.002], [-l / 2, 0.48, -0.002], [l / 2, 0.48, -0.002]));
    b.box(smooth(0x8b7a62), 0.5, 0.15, 0.2, 0, 0, 0.12); for (let j = 0; j < (b.lite ? 1 : 3); j++) b.box(F[(i * 5 + j * 2) % 6], 0.13, 0.05, 0.16, (j - 1) * 0.165, 0.15, 0.12); if (!b.lite && i % 3 === 1) b.box(F[(i + 2) % 6], 0.4, 0.09, 0.012, 0, 0.35, 0.3);
  });
};
const ferry = (x, z) => ({ x: 194.3 + x * Math.cos(0.634) + z * Math.sin(0.634), z: -55.8 - x * Math.sin(0.634) + z * Math.cos(0.634) });

const at = (draw, stone, o = {}) => ({ draw, stone, ...o });
export const FAMOUS = {
  grace_cathedral: at(grace, 0xb3ada2), sts_peter_and_paul: at(peterPaul, 0xd7d2c6), westin_st_francis: at(stFrancis, 0x7a7468), phelan_building: at(phelan, 0xcdc7b8), hobart_building: at(hobart, 0xb0a692), sf_main_library: at(library, 0xbdbcb6), davies_symphony_hall: at(davies, 0xcfccc3),
  vaillancourt_fountain: at(vaillancourt, 0xa39d92), cupids_span: at(cupid, 0xd08a2c, { size: [0.9, 5.6], h: 3.8 }), contemporary_jewish_museum: at(jewish, 0x84503f),
  block_b280: at(taylorStands, 0xdedad0, { rotY: 0.148 }),
  ferry_market_n: at(market(16), 0xe4e2da, { rotY: 0.634 - V, y0: 0, site: { name: "Ferry Plaza farmers' market", ...ferry(-6.3, -12.2), rot: 0.634 - V, w: 12.2, d: 0.7, h: 0.66, desk: true } }),
  ferry_market_s: at(market(16), 0xe4e2da, { rotY: 0.634 - V, y0: 0, site: { name: "Ferry Plaza farmers' market", ...ferry(-6.3, 12.2), rot: 0.634 - V, w: 12.2, d: 0.7, h: 0.66, desk: true } }),
  sing_fat_building: at(singFat, 0xb08a64, { rotY: 0.163, site: { name: 'Sing Fat Building', x: -29, z: 21.2, rot: 0.163, w: 6.6, d: 11.8, h: 3.2, gone: ['b1680'] } }),
  malloch_building: at(malloch, 0xe4e2da, { rotY: 0.16, site: { name: 'Malloch Building', x: 5.14, z: -196.2, rot: 0.16, w: 9.6, d: 4.4, h: 2.9, gone: ['b735'] } }),
};
