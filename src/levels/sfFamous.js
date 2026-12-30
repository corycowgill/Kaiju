// The rest of San Francisco's best known by hand: Grace Cathedral with its two towers and its gilded doors, the white spires of Saints Peter and Paul, the
// St. Francis on Union Square, the Phelan and Hobart buildings, the Main Library, Davies Hall. In a landmark's own frame, x and z along its lot.
import { rect, grow } from './sfPaint.js';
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

const at = (draw, stone, o = {}) => ({ draw, stone, ...o });
export const FAMOUS = {
  grace_cathedral: at(grace, 0xb3ada2), sts_peter_and_paul: at(peterPaul, 0xd7d2c6), westin_st_francis: at(stFrancis, 0x7a7468), phelan_building: at(phelan, 0xcdc7b8), hobart_building: at(hobart, 0xb0a692), sf_main_library: at(library, 0xbdbcb6), davies_symphony_hall: at(davies, 0xcfccc3),
};
