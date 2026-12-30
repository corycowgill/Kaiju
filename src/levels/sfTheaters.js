// San Francisco's theatres and the old bank and church among them, by hand: the Curran and the Geary, the Golden Gate, the Warfield, the
// Orpheum, the Strand, the Great American Music Hall, the Hibernia Bank, St Patrick's. (sfPaint.js draws them; +x the lot's east, +z its south)
import * as THREE from 'three';
import { rect, oval, spot } from './sfPaint.js';

const V = Math.PI / 2, FR = 0x3c4644, IRON = 0x24302c, ROOF = 0x8c8a84;
const backs = (c, h, o = {}) => [{ k: 'grid', h: h / Math.max(1, Math.round(h / 0.8)), f: Math.max(1, Math.round(h / 0.8)), pier: 0.7, sp: 0.62, glass: 'glassD', pitch: 1.5, c, ...o }];

/** The Geary (the Toni Rembe Theater): giant columns before three arched windows, a plain attic, the scalloped canopy of iron and glass. */
function geary(a) {
  const lite = a.lite, c = 0xd8ceb6, br = 0xc9b48c, w = 6.8, d = 7.6, H = 4.2;
  a.run([w / 2, -d / 2], [-w / 2, -d / 2], (b) => {
    const m = 4.3, e = (w - m) / 2;
    for (const s of [-1, 1]) b.at(s * (w - e) / 2, 0, 0, 0, (q) => { q.wall(c, e, 0, 1.0, [{ u: 0, w: 0.7, h: 0.8, glass: 0xa98c56, frame: 0x6b5a38, mv: 2, mh: 1 }]).wall(br, e, 1.0, H - 1.0); for (const k of [-1, 1]) q.lump(c, 0.14, H - 1.0, 0.05, k * (e / 2 - 0.07), 1.0); q.lump(c, e, 0.12, 0.06, 0, 1.0); });
    b.wall(c, m, 0, 1.05, b.row(3, m, { w: 1.1, h: 0.86, glass: 'glassWarm', frame: 0x8a6c34, mv: 4, mh: 3 }), { deep: 0.2 });
    b.wall(c, m, 1.05, H - 1.05, b.row(3, m, { w: 0.86, h: 2.5, y: 0.3, arch: true, glass: 'glass', frame: FR, mv: 4, mh: 7, hood: 0.12, key: true }), { deep: 0.22 });
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * m / 3, l = i === 0 || i === 3 ? [0] : [-0.13, 0.13]; for (const k of l) b.lump(c, 0.26, 0.3, 0.26, u + k, 1.05).column(c, 0.105, H - 1.35, u + k, 1.35, 0.13, 'leaf', { n: 12 }); }
    for (let i = 0; i < 3; i++) b.balustrade(c, 0.9, 0.26, (i - 1) * m / 3, 1.1, 0.16, 0, 3);
    b.entab(c, w, 0, H, 0.42, 0.34, lite ? 0 : 0.2).front(w, H + 0.42, [{ k: 'rect', h: 0.85, n: 7, w: 0.22, oh: 0.5, oy: 0.2, c: br, frame: FR, hood: 0.05, hoodc: c }], { c: br }); b.entab(c, w, 0, H + 1.27, 0.3, 0.3, lite ? 0 : 0.18).wall(c, w, H + 1.57, 0.22);
    // the canopy: three waves
    for (let i = 0; i < 3; i++) b.at((i - 1) * m / 3, 1.12, 0.45, V, (q) => q.vault(IRON, 0.95, m / 3, 0.2, 0, 0, 0, 6)); b.box(IRON, w * 0.98, 0.07, 0.95, 0, 1.06, 0.48).pane('lit', 0.01, 0.01, 0, 0);
    for (const s of [-1, 0, 1]) b.limb(IRON, [s * 2.9, 1.15, 0.9], [s * 2.9, 2.2, 0.03], 0.012, 0.012, 4);
  });
  a.run([w / 2, d / 2], [w / 2, -d / 2], (b, l) => b.front(l, 0, [{ k: 'plain', h: 1.0, c }, ...backs(br, 4.99, { pier: 0.8 })], { c: br })); a.run([-w / 2, -d / 2], [-w / 2, d / 2], (b, l) => b.wall(br, l, 0, 5.99)); a.run([-w / 2, d / 2], [w / 2, d / 2], (b, l) => b.wall(br, l, 0, 5.99));
  a.lid(ROOF, rect(w, d), 5.85); a.box(br, 4.6, 1.3, 2.8, 0, 5.85, 1.9); // (the fly loft)
}
/** The Curran: three great arches, a slate roof with finials, the red blade sign. */
function curran(a) {
  const lite = a.lite, c = 0xd6cdba, br = 0xc4a878, sl = 0x5f7076, w = 7.0, d = 7.6, H = 3.5;
  a.run([w / 2, -d / 2], [-w / 2, -d / 2], (b) => {
    const m = 4.0, e = (w - m) / 2, z = 0.12;
    for (const s of [-1, 1]) b.at(s * (w - e) / 2, 0, z, 0, (q) => { q.wall(c, e, 0, H, [{ u: 0, w: 0.5, h: 0.86, y: 0.1, arch: true, glass: 'glassD', frame: IRON }], { rust: [0.22, 0xbfb6a2] }).lump(br, e * 0.6, 1.5, 0.02, 0, 1.5); q.jamb(c, -s * e / 2, -z, 0, 0, H, -s); });
    b.wall(c, m, 0, 1.2, b.row(5, m, { w: 0.6, h: 0.8, glass: 'glassWarm', frame: IRON, mv: 2, mh: 2 }), { deep: 0.2 }).wall(c, m, 1.2, H - 1.2, b.row(3, m, { w: 0.72, h: 1.75, y: 0.15, arch: true, glass: 'glass', frame: IRON, mv: 4, mh: 5, hood: 0.12, key: true }), { deep: 0.2 });
    if (!lite) for (let i = 0; i < 4; i++) b.lump(br, 0.24, 1.0, 0.02, (i - 1.5) * m / 3, 1.7);
    b.entab(c, w, 0, H, 0.34, 0.34, lite ? 0 : 0.18, z).wall(c, w, H + 0.34, 0.52, b.row(5, w, { w: 0.2, h: 0.2, y: 0.14, arch: true, glass: 'glassD' })); if (!lite) for (let i = 0; i < 4; i++) b.lump(br, 0.8, 0.26, 0.02, (i - 1.5) * w / 5, H + 0.46);
    b.lump(c, w, 0.09, 0.12, 0, H + 0.84); b.marquee(IRON, 5.0, 0.9, 0.2, 0, 1.06, { trim: 0x3a4a44 }).blade('CURRAN', 0xb8283c, 'neonW', 2.5, 0.42, -w / 2 + 0.5, 1.7, 0.16, { edge: 0xd8b0a8, cap: 0xb8283c });
    // the roof over the front
    b.at(0, H + 0.93, 0, 0, (q) => { q.face(sl, [-w / 2, 0, 0.05], [w / 2, 0, 0.05], [w / 2 - 0.5, 0.7, -0.6], [-w / 2 + 0.5, 0.7, -0.6]).face(sl, [w / 2, 0, 0.05], [w / 2, 0, -1.2], [w / 2 - 0.5, 0.7, -0.6]).face(sl, [-w / 2, 0, -1.2], [-w / 2, 0, 0.05], [-w / 2 + 0.5, 0.7, -0.6]).face(sl, [w / 2, 0, -1.2], [-w / 2, 0, -1.2], [-w / 2 + 0.5, 0.7, -0.6], [w / 2 - 0.5, 0.7, -0.6]); if (!lite) for (let i = 1; i < 16; i++) { const u = -w / 2 + i * w / 16, k = Math.max(-w / 2 + 0.5, Math.min(w / 2 - 0.5, u)); q.face(0x4c5b60, [u - 0.02, 0.02, 0.07], [u + 0.02, 0.02, 0.07], [k + 0.02, 0.72, -0.58], [k - 0.02, 0.72, -0.58]); } for (const s of [-1, 1]) q.lathe(sl, [[0.09, 0], [0.12, 0.12], [0.04, 0.26], [0.06, 0.34], [0, 0.5]], 6, s * (w / 2 - 0.5), 0.66, -0.6); });
  });
  const h = H + 0.93; a.run([w / 2, d / 2], [w / 2, -d / 2], (b, l) => b.wall(br, l, 0, h)); a.run([-w / 2, -d / 2], [-w / 2, d / 2], (b, l) => b.front(l, 0, backs(0xcfc6b4, h), { c })); a.run([-w / 2, d / 2], [w / 2, d / 2], (b, l) => b.wall(br, l, 0, h));
  a.lid(ROOF, rect(w, d), h - 0.1); a.box(c, 5.2, 1.7, 2.6, 0, h - 0.1, 2.2);
}
/** What is left of their block: the garage on O'Farrell and Mason, its decks open. */
function garage(a) {
  const c = 0xbdb5a4, D = { k: 'grid', h: 0.62, pier: 0.16, sp: 0.5, glass: 0x2a2c2c, deep: 0.3, pitch: 2.0 };
  a.block([[-8.2, -4.0], [-8.2, 4.3], [6.8, 4.4], [8.2, 3.2], [8.2, -4.0]], [{ k: 'rect', h: 0.9, w: 0.84, oh: 0.78, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 1, pitch: 2.0 }, { ...D, f: 6 }], { c, para: 0.5 });
  for (const [x, z] of [[-6.6, 2.6], [6.4, -2.6]]) a.box(0xa9a190, 1.6, 1.0, 1.6, x, 4.2, z); a.at(8.2, 0, -1, V, (b) => b.blade('PARK', 0x2456a0, 'neonW', 1.4, 0.4, 0, 1.5));
}
/** The Golden Gate Theatre: tan brick over a cream arcade, the domed tower at the corner of Taylor and Golden Gate, two red signs. */
function goldenGate(a) {
  const lite = a.lite, c = 0xd8c6b2, br = 0x9b8060, W = { glass: 'glass', mull: FR, bar: FR };
  const S = [{ k: 'arch', h: 1.15, w: 0.74, oh: 0.8, oy: 0.03, c, glass: 'glassD', frame: FR, mv: 3, mh: 3, hood: 0.07 }, { k: 'band', h: 0.12, out: 0.12, c }, { k: 'grid', h: 0.68, f: 4, pier: 0.34, sp: 0.4, ...W, mv: 3, pitch: 1.1 }, { k: 'band', h: 0.1, out: 0.1, c }, { k: 'arch', h: 0.8, w: 0.6, oh: 0.66, oy: 0.12, c, frame: FR, hood: 0.05, pitch: 0.42 }];
  const H = 4.99, R = [[-8.6, 0.3], [-8.7, 8.4], [4.6, 8.2], [7.3, 5.5], [7.3, -8.6], [1.7, -8.6], [1.7, 0.3]];
  a.sides(R, (b, l, i) => { b.front(l, 0, i === 0 || i > 3 ? [{ k: 'plain', h: 1.15 }, ...backs(br, H - 1.15)] : S, { c: br, pitch: 1.2 }); if (i > 0 && i < 4) b.entab(c, l, 0, H, 0.3, 0.32, lite ? 0 : 0.16).wall(c, l, H + 0.3, 0.12); });
  a.lid(ROOF, R, H - 0.06); a.box(br, 5.6, 1.6, 6, -4.8, H - 0.06, 4.2); // (over its stage)
  // the corner: a face of its own between two bays, the lantern on it
  a.run([4.6, 8.2], [7.3, 5.5], (b, l) => {
    b.marquee(0x1e4a34, l + 1.4, 1.0, 0.44, 0, 0.98, { trim: 0xc9a24a, board: 0x2f8a56, word: 'GOLDEN GATE', ink: 'neonW' });
    for (const s of [-1, 1]) b.blade('GOLDEN GATE', 0xb02a24, 'neonW', 3.0, 0.42, s * (l / 2 + 0.25), 1.75, 0.06, { edge: 0xd8a838, cap: 'gold' });
    b.at(0, 0, -1.5, 0, (q) => {
      const E = (r, y, h, n = 8) => q.prism(c, oval(r, r, n, 0, 0, Math.PI / 8, Math.PI / 8 + 2 * Math.PI), y, h, { top: c });
      E(1.75, H + 0.42, 0.34); q.lathe(c, [[1.72, 0], [1.5, 0.12], [1.42, 0.42]], 8, 0, H + 0.76, 0, { flat: true }); q.lid(c, oval(1.42, 1.42, 8), H + 1.18);
      q.sides(oval(1.25, 1.25, 8, 0, 0, Math.PI / 8, Math.PI / 8 + 2 * Math.PI), (f, m) => f.wall(c, m, H + 1.18, 0.72, [{ u: 0, w: m * 0.76, h: 0.54, y: 0.08, glass: 'lit', trim: c }], { deep: 0.06 }).lump(c, 0.09, 0.72, 0.09, -m / 2, H + 1.18));
      q.band(c, oval(1.25, 1.25, 8, 0, 0, Math.PI / 8, Math.PI / 8 + 2 * Math.PI), H + 1.9, 0.14, 0.2); q.lathe(c, [[1.4, 0], [1.05, 0.3], [0.6, 0.5], [0.24, 0.62], [0.16, 0.9], [0.07, 1.0]], lite ? 8 : 16, 0, H + 2.04, 0); q.ribs(c, [[1.4, 0], [1.05, 0.3], [0.6, 0.5], [0.24, 0.62]], 8, 0.09, 0.05, 0, H + 2.04, 0); q.limb(0x9aa0a0, [0, H + 3.0, 0], [0, H + 4.2, 0], 0.02, 0.012, 4);
    });
  });
  // the stair of little balconies on Taylor's blind wall
  if (!lite) a.run([7.3, -3], [7.3, -8.6], (b) => { for (let i = 0; i < 5; i++) b.lump(c, 0.42, 0.08, 0.2, -1.2 + i * 0.6, 1.6 + i * 0.45).lump(c, 0.34, 0.3, 0.05, -1.2 + i * 0.6, 1.72 + i * 0.45); });
}
/** The Warfield: nine storeys of white terracotta in a wedge between Market and Taylor, the marquee with its orange name. */
function warfield(a) {
  const lite = a.lite, c = 0xdcd7ca, H = 7.2, R = [[-4.4, -5.9], [-4.4, 5.5], [-2.5, 5.5], [5.2, 0.1], [1.3, -5.1], [1.3, -5.9]], G = { k: 'grid', pier: 0.34, sp: 0.36, glass: 'glass', mull: FR, bar: FR, mv: 2, pitch: 1.0 };
  const S = [{ k: 'rect', h: 0.9, w: 0.84, oh: 0.8, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 1 }, { k: 'arch', h: 0.5, w: 0.84, oh: 0.76, oy: 0.04, rise: 0.36, glass: 'glassD', hood: 0.05 }, { k: 'band', h: 0.12, out: 0.14 }, { ...G, h: 0.72, f: 2 }, { k: 'band', h: 0.1, out: 0.12 }, { ...G, h: 0.72, f: 4, out: 0.05 }, { k: 'arch', h: 0.8, w: 0.66, oh: 0.8, oy: 0.03, rise: 0.4, glass: 'glass', frame: FR, hood: 0.07, key: true, pitch: 1.0 }];
  let y = 0; for (const g of S) y += g.h * (g.f || 1);
  a.sides(R, (b, l, i) => { if (i > 3) b.wall(0xc9b79a, l, 0, y); else { b.front(l, 0, S, { c, pitch: 1.2 }); b.entab(c, l, 0, y, 0.4, 0.42, lite ? 0 : 0.2); } });
  a.lid(ROOF, R, y); a.sides(R, (b, l) => b.wall(c, l, y + 0.4, 0.22)); a.box(c, 1.8, 0.8, 2.4, -1.6, y, -2); a.flag('us', 1.8, 2.4, y + 0.4, 0.6, 0.6, 1.2);
  a.run([-2.5, 5.5], [5.2, 0.1], (b) => b.marquee(0x2a2422, 2.6, 0.95, 0.62, 2.2, 0.92, { trim: 0xc9862e, board: 'lit' }).text('neonY', 'WARFIELD', 0.34, 2.2, 1.62, 0.9, 0.06)); // (its name stands on the canopy)
}
/** The Orpheum: a front of grey stone lace on Market and Hyde, shops in arches, its name one letter over another. */
function orpheum(a) {
  const lite = a.lite, c = 0xb0aa9c, t = 0x8f5a42, R = [[-2.4, -8.5], [-9.5, 1.6], [-7.4, 3.1], [7.7, 3.0], [8.0, 2.5], [8.0, -3.1], [0.3, -8.4]];
  const S = [{ k: 'arch', h: 1.3, w: 0.84, oh: 0.86, oy: 0, glass: 'glassD', frame: FR, mv: 4, mh: 3, hood: 0.07, rise: 0.8 }, { k: 'band', h: 0.1, out: 0.1 }, { k: 'arch', h: 0.95, w: 0.7, oh: 0.8, oy: 0.06, glass: 'glass', frame: FR, hood: 0.05, pitch: 0.55, col: { r: 0.045, kind: 'leaf' } }, { k: 'band', h: 0.12, out: 0.1, cor: 0.16 }, { k: 'grid', h: 0.75, f: 2, pier: 0.16, sp: 0.3, glass: 'glass', mull: FR, bar: FR, mv: 3, pitch: 1.4, out: 0.05 }, { k: 'band', h: 0.12, out: 0.12 }], H = 4.09;
  a.sides(R, (b, l, i) => { if (i > 3) { b.wall(0xc3b9a3, l, 0, H); return; } b.front(l, 0, S, { c, pitch: 1.5 }); b.face(t, [-l / 2, H, 0.24], [l / 2, H, 0.24], [l / 2, H + 0.26, -0.3], [-l / 2, H + 0.26, -0.3]).face(c, [l / 2, H, 0.24], [-l / 2, H, 0.24], [-l / 2, H, 0], [l / 2, H, 0]); });
  a.lid(ROOF, R, H); a.box(0xc3b9a3, 7.5, 3.4, 5.0, 3.4, H, -1.2).box(0xc3b9a3, 4.6, 1.2, 4, -4.4, H, -0.6);
  a.run([-7.4, 3.1], [7.7, 3.0], (b) => b.at(-3.2, 0, 0, 0, (q) => { // the theatre's own bay, up to a scrolled gable
    const w = 3.0; for (const s of [-1, 1]) q.jamb(c, s * w / 2, 0, 0.24, 0, H + 0.5, s);
    q.at(0, 0, 0.24, 0, (f) => { f.wall(c, w, 0, 1.35, [{ u: 0, w: 2.3, h: 0.95, glass: 'glassWarm', frame: 0x6a4a2c, mv: 5, mh: 1 }], { deep: 0.3 }).wall(c, w, 1.35, 1.1, f.row(3, w, { w: 0.6, h: 0.9, y: 0.1, arch: true, glass: 'glass', frame: FR, hood: 0.07, key: true })).wall(c, w, 2.45, 2.14, [...f.row(3, w, { w: 0.5, h: 0.72, y: 0.2, glass: 'glass', frame: FR, hood: 'seg', sill: true })]);
      for (let i = 0; i < 4; i++) f.column(c, 0.075, 1.9, (i - 1.5) * w / 3.15, 2.45, 0.08, 'leaf', { half: true }); f.lump(c, w + 0.2, 0.14, 0.18, 0, 4.4); f.lump(c, w * 0.7, 0.5, 0.12, 0, 4.54, -0.1).lump(c, w * 0.36, 0.34, 0.12, 0, 5.04, -0.1); for (const s of [-1.3, -0.62, 0.62, 1.3]) f.lathe(c, [[0.09, 0], [0.11, 0.2], [0.03, 0.4], [0.05, 0.5], [0, 0.62]], 6, s, 4.54, 0);
      f.marquee(0x24302a, 3.2, 1.0, 0.36, 0, 1.0, { trim: 0xb89a54, word: 'ORPHEUM THEATRE', ink: 'neonW' }).blade('ORPHEUM', 0x33403a, 'neonW', 2.9, 0.46, 1.0, 1.75, 0.04, { edge: 0xb89a54, cap: 0xb89a54 }); }); }));
}
/** The Strand, painted red, and the old hotel beside it on Market Street. */
function strand(a) {
  const lite = a.lite, r = 0x9c4034, c = 0xc7bba4;
  a.at(1.55, 0, 0, 0, (b) => { b.block(rect(3.2, 9.7), backs(0x9a5848, 4.2), { c: 0x9a5848, sideOf: (i) => (i === 2 ? null : i === 1 ? backs(0x9a5848, 4.2) : undefined), para: 0.3 }); b.run([1.6, -4.85], [-1.6, -4.85], (q, w) => { q.front(w, 0, [{ k: 'rect', h: 1.0, n: 1, w: 0.8, oh: 0.8, oy: 0, glass: 'glassWarm', frame: IRON, mv: 5, mh: 1 }, { k: 'rect', h: 2.3, n: 3, w: 0.66, oh: 0.84, oy: 0.06, glass: 'glass', frame: 0x7c2a1e, mv: 2, mh: 5, hood: 0.05 }, { k: 'plain', h: 0.9 }], { c: r }); q.entab(r, w, 0, 3.6, 0.3, 0.26, lite ? 0 : 0.16).marquee(0x8e2c20, 2.7, 0.9, 0.42, 0, 1.0, { trim: 0xd8c6a0, board: 'white', word: 'STRAND', ink: 0x8e2c20 }); }); });
  a.at(-1.65, 0, 0, 0, (b) => b.block(rect(3.2, 9.7), [{ k: 'rect', h: 0.9, w: 0.8, oh: 0.8, oy: 0, glass: 'glassD', frame: FR, mv: 2, mh: 1 }, { k: 'band', h: 0.1, out: 0.1 }, { k: 'grid', h: 0.7, f: 7, pier: 0.5, sp: 0.46, glass: 'glass', mull: FR, pitch: 0.9 }, { k: 'band', h: 0.22, out: 0.2, cor: 0.16 }], { c, para: 0.2, sideOf: (i) => (i % 2 ? backs(0xa7664e, 6.12) : undefined) })).run([-0.05, -4.85], [-3.25, -4.85], (b) => { if (!lite) b.fireEscape(0x39403e, 6, 0.7, 1.0, 0, 1.6); b.blade('HOTEL', 0x2c3840, 'neon', 1.6, 0.36, 1.4, 1.5); });
}
/** The Great American Music Hall, dark red with its gable and the round-headed sign, and its neighbours along O'Farrell. */
function musicHall(a) {
  const lite = a.lite, r = 0x6e2a24, r2 = 0x58211d, H = 2.7;
  a.at(1.9, 0, 0, 0, (b) => { b.block(rect(5.0, 7.4), backs(0x94604c, H), { c: 0x94604c, sideOf: (i) => (i === 2 ? null : undefined), para: 0.2 }); b.run([2.5, -3.7], [-2.5, -3.7], (q, w) => {
    q.wall(r, w, 0, 1.15, [{ u: 0, w: 1.5, h: 0.86, glass: 'glassWarm', frame: 0x8a6c34, mv: 4, mh: 1 }, ...[-1.75, 1.75].map((u) => ({ u, w: 0.8, h: 0.8, y: 0.1, arch: true, glass: 'glassD', frame: 0xb89a54, hood: 0.08 }))]).lump(r2, w, 0.1, 0.12, 0, 1.15).wall(r, w, 1.25, 1.1, q.row(5, w, { w: 0.42, h: 0.8, y: 0.1, arch: true, glass: 'glass', frame: 0xb89a54, hood: 0.06, key: true }));
    for (let i = 0; i <= 5; i++) q.lump(r2, 0.12, 1.1, 0.07, (i - 2.5) * (w - 0.12) / 5, 1.25); q.entab(r2, w, 0, 2.35, 0.32, 0.32, lite ? 0 : 0.16).wall(r, w, 2.67, 0.2).pediment(r, 1.9, 0.5, 0.3, 0, 2.85, 0.02, r2, 0.08);
    q.box(0x1b02a24, 0.14, 0.95, 0.9, 1.0, 1.55, 0.56); for (const s of [-1, 1]) q.at(1.0, 1.55, 0.56, s * V, (f) => { f.add(0xb02a24, disk(), 0, 0.95, 0, 0, V, 0, 0.45, 0.14, 0.4); f.text('neonW', 'GREAT', 0.12, 0, 0.98, 0.085).text('neonY', 'AMERICAN', 0.13, 0, 0.78, 0.085).text('neonY', 'MUSIC HALL', 0.11, 0, 0.6, 0.085).pane('lit', 0.7, 0.44, 0, 0.1, 0.085); });
    q.marquee(0x4c1c18, 1.8, 0.7, 0.2, 0, 0.94, { trim: 0xb89a54 }); }); });
  for (const [x, w, c, f] of [[-7.0, 4.2, 0xcdbb98, 2], [-2.85, 4.1, 0xb9c4bc, 3], [6.8, 4.6, 0xc9a890, 3]]) a.at(x, 0, 0, 0, (b) => b.block(rect(w - 0.04, 7.4), [{ k: 'rect', h: 0.85, w: 0.8, oh: 0.78, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 1, pitch: 1.4 }, { k: 'band', h: 0.08, out: 0.08 }, { k: 'grid', h: 0.62, f: f - 1, pier: 0.44, sp: 0.42, glass: 'glass', mull: FR, pitch: 0.8 }, { k: 'band', h: 0.18, out: 0.16, cor: 0.14 }], { c, para: 0.18, sideOf: (i) => (i % 2 ? backs(c, 1.11 + (f - 1) * 0.62) : undefined) }));
}
let _disk = null;
function disk() { return _disk || (_disk = new THREE.CylinderGeometry(1, 1, 1, 14, 1)); }
/** The Hibernia Bank: grey granite, columns along McAllister and Jones, the round porch at the corner under a green dome. */
function hibernia(a) {
  const lite = a.lite, c = 0xcfc7b4, g = 0x5e9476, H = 2.35, X = 2.0, Z = 2.0, r = 1.62;
  const R = [[-3.75, -4], [-3.75, 4], [X, 4], [X + 0.1, Z + 0.1], [3.8, Z], [3.8, -4]];
  a.sides(R, (b, l, i) => {
    if (i === 0 || i === 5) { b.front(l, 0, [{ k: 'plain', h: 0.4 }, { k: 'rect', h: H - 0.4, pitch: 1.4, w: 0.3, oh: 0.5, oy: 0.2, glass: 'glassD', frame: FR, mh: 3 }], { c }); b.entab(c, l, 0, H, 0.3, 0.2); return; }
    if (i === 2 || i === 3) return;
    const n = 4; // colonnade between two end bays, one with a pediment
    b.wall(c, l, 0, 0.42, [], { rust: [0.2, 0xb5ad9b] }).wall(c, l, 0.42, H - 0.42, b.row(n + 2, l, { w: 0.42, h: 1.0, y: 0.3, arch: i === 1, glass: 'glassD', frame: FR, mh: 3, hood: i === 1 ? 0.07 : 'ped' }), { deep: 0.14 });
    for (let k = 0; k <= n; k++) b.box(c, 0.32, 0.42, 0.32, (k - n / 2) * l / (n + 2), 0, 0.18).column(c, 0.12, H - 0.42, (k - n / 2) * l / (n + 2), 0.42, 0.18, 'leaf', { n: 12 });
    b.box(c, l * 0.72, 0.03, 0.4, 0, H - 0.03, 0.18).entab(c, l, 0, H, 0.36, 0.42, lite ? 0 : 0.2); const e = i === 1 ? -1 : 1; b.pediment(c, 1.5, 0.42, 0.5, e * (l / 2 - 0.8), H + 0.36, 0.42, c, 0.07).balustrade(c, l * 0.7, 0.26, -e * 0.8, H + 0.36, 0.24, 0, 1.0)
  });
  a.lid(ROOF, R, H + 0.2); for (const q of [rect(5.2, 4.4, -0.8, -1.4)]) { a.prism(c, q, H + 0.2, 0.4, { top: 0x9aa39a }); a.hip('glassW', 3.6, 2.8, 0.5, -0.8, H + 0.6, -1.4, 1.0); }
  a.at(X, 0, Z, 0, (b) => { // the round porch
    b.cyl(c, r + 0.12, r + 0.16, 0.42, lite ? 12 : 28); for (let i = 0; i < 4; i++) b.cyl(0xbab29f, r + 0.62 - i * 0.12, r + 0.62 - i * 0.12, 0.1 * (i + 1), 20, 0, 0, 0, { a0: 0.1, a1: V - 0.1 });
    b.lathe(0x4c463c, [[r - 0.42, 0.42], [r - 0.42, H]], 20); for (let i = 0; i < 6; i++) { const t = -0.62 + i * 0.56; b.column(c, 0.15, H - 0.42, Math.sin(t) * (r - 0.05), 0.42, Math.cos(t) * (r - 0.05), 'leaf', { n: 12 }); }
    const w = (y, h, q, o = 0) => b.lathe(o || c, [[q, 0], [q, h]], lite ? 12 : 28, 0, y, 0); w(H, 0.1, r + 0.08); b.lathe(c, [[r + 0.08, 0.1], [r + 0.08, 0.34], [r + 0.34, 0.42], [r + 0.38, 0.5], [r + 0.02, 0.52]], lite ? 12 : 28, 0, H, 0); b.disc(0xd8d0be, r + 0.08, 20, 0, H + 0.02, 0);
    b.lathe(c, [[r - 0.02, 0.5], [r - 0.02, 0.72], [r - 0.12, 0.76], [r - 0.12, 1.36], [r + 0.02, 1.42], [r + 0.02, 1.5], [r - 0.1, 1.52]], lite ? 12 : 28, 0, H, 0); if (!lite) for (let i = 0; i < 8; i++) b.at(0, H + 0.8, 0, i * V / 2 + 0.39, (q) => { q.pane('glassD', 0.3, 0.42, 0, 0, r - 0.1).lump(c, 0.44, 0.06, 0.12, 0, 0.44, r - 0.12).lump(c, 0.4, 0.05, 0.1, 0, -0.05, r - 0.12); q.lump(c, 0.12, 0.6, 0.08, 0.62, -0.04, r - 0.17); });
    const D = [[r - 0.1, 0], [r - 0.16, 0.3], [r - 0.36, 0.66], [r - 0.72, 0.98], [0.42, 1.18], [0.3, 1.22]]; b.lathe(g, D, lite ? 12 : 28, 0, H + 1.5, 0).ribs(0x72a688, D, 16, 0.07, 0.03, 0, H + 1.5, 0); b.lathe(g, [[0.3, 0], [0.28, 0.24], [0.36, 0.28], [0.2, 0.44], [0.05, 0.56], [0, 0.9]], 10, 0, H + 2.7, 0);
  });
  const rail = (p, q) => a.run(p, q, (b, l) => { for (let k = 0; k <= l / 0.12; k++) if (!lite) b.pane(IRON, 0.02, 0.34, -l / 2 + k * 0.12, 0, 0); b.pane(IRON, l, 0.03, 0, 0.32, 0); }); rail([-3.75, 4.75], [1.6, 4.75]); rail([4.55, 1.6], [4.55, -4]);
}
/** St Patrick's: red brick Gothic, the square tower over the door of 1872, set back from Mission Street behind its cypresses. */
function stPatrick(a) {
  const lite = a.lite, c = 0x7c5a4c, s = 0xb49a82, sl = 0x565a5c, zf = 3.4, W = 5.2, nv = 2.7;
  const G = (u, w, h, y, o = {}) => ({ u, w, h, y, arch: 'gothic', glass: 'glassD', frame: s, mv: 2, mh: 2, hood: 0.05, hoodc: s, ...o });
  a.run([-W / 2, zf], [W / 2, zf], (b) => { // the front: aisles under slopes, the nave's gable behind the tower
    const ea = 1.55, sh = 2.35;
    for (const k of [-1, 1]) { const u = k * (W / 2 + nv / 2) / 2, w = (W - nv) / 2; b.at(u, 0, 0, 0, (q) => { q.wall(c, w, 0, ea, [G(0, 0.34, 0.72, 0, { glass: 0x40302a, mh: 1 }), ]).face(c, ...(k > 0 ? [[-w / 2, ea, 0], [w / 2, ea, 0], [-w / 2, sh, 0]] : [[-w / 2, ea, 0], [w / 2, ea, 0], [w / 2, sh, 0]])).pane('glassD', 0.26, 0.5, -k * 0.12, 1.06, 0.012).lump(s, 0.36, 0.04, 0.05, -k * 0.12, 1.02); q.at(0, 0.62, 0.02, 0, (f) => f.gable(c, 0.62, 0.36, 0.2, 0, 0, 0.1, 0, c)); }); b.box(c, 0.24, 2.1, 0.34, k * (W / 2 - 0.1), 0, 0.05).hip(s, 0.24, 0.34, 0.34, k * (W / 2 - 0.1), 2.1, 0.05); }
    b.wall(c, nv, 0, 3.2, []).face(c, [-nv / 2, 3.2, 0], [nv / 2, 3.2, 0], [0, 4.9, 0]); for (const k of [-1, 1]) b.box(c, 0.26, 3.5, 0.36, k * (nv / 2 - 0.02), 0, 0.04).hip(s, 0.26, 0.36, 0.46, k * (nv / 2 - 0.02), 3.5, 0.04);
  });
  a.at(0, 0, zf + 0.5, 0, (b) => { // the tower, 46 m to the pinnacles
    const w = 1.5, T = (y, h, ops, k = w, side) => b.sides(rect(k, k), (q, l, i) => { if (i === 2 && y < 4.4) return; q.wall(c, l, y, h, i === 0 ? ops : side || []); });
    T(0, 1.5, [G(0, 0.6, 1.0, 0, { glass: 0x33261f, frame: 0x5a4030, hood: 0.12, deep: 0.2, mh: 1 })], w); T(1.5, 2.2, [G(0, 0.62, 1.5, 0.1, { mv: 3, mh: 4, hood: 0.1, deep: 0.14 })]); b.band(s, rect(w, w), 1.42, 0.07, 0.06).band(s, rect(w, w), 3.7, 0.07, 0.06);
    T(3.77, 1.95, [G(0, 0.26, 0.9, 0.35, { glass: 0x7c4c3c, hoodc: s })], w - 0.06, [{ u: 0, w: 0.16, h: 0.4, y: 1.2, glass: 'glassD' }]); b.band(s, rect(w - 0.06, w - 0.06), 5.72, 0.08, 0.06);
    b.sides(rect(w - 0.12, w - 0.12), (q, l) => q.wall(c, l, 5.8, 1.75, [-0.27, 0.27].map((u) => G(u, 0.32, 1.35, 0.14, { glass: 0x241d1a, mv: 2, mh: 5, hood: 0.045 })), { deep: 0.12 })); b.band(s, rect(w - 0.12, w - 0.12), 7.55, 0.1, 0.09);
    b.sides(rect(w - 0.04, w - 0.04), (q, l) => { for (let i = 0; i < 4; i++) q.box(c, l / 7, 0.34, 0.12, (i - 1.5) * l * 2 / 7, 7.65, -0.06); q.wall(c, l, 7.65, 0.16); }); b.lid(ROOF, rect(w - 0.1, w - 0.1), 7.7);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(c, 0.24, 7.7, 0.24, x * (w / 2 - 0.02), 0, z * (w / 2 - 0.02)).box(s, 0.27, 0.07, 0.27, x * (w / 2 - 0.02), 7.66, z * (w / 2 - 0.02)).box(c, 0.2, 0.62, 0.2, x * (w / 2 - 0.02), 7.7, z * (w / 2 - 0.02)).hip(s, 0.26, 0.26, 0.5, x * (w / 2 - 0.02), 8.32, z * (w / 2 - 0.02)); }
    b.box(s, 0.07, 0.6, 0.07, 0, 7.98, w / 2 - 0.06).box(s, 0.34, 0.08, 0.07, 0, 8.3, w / 2 - 0.06); // (its cross. The saint in the niche over the window is not here: no figure is made of blocks)
  });
  for (const k of [-1, 1]) { a.at(k * W / 2, 0, -0.65, k * V, (b) => { b.wall(c, zf + 4.7, 0, 1.55, b.row(7, zf + 4.7, G(0, 0.34, 0.86, 0.4))); if (!lite) for (let i = 0; i <= 7; i++) b.lump(c, 0.18, 1.3, 0.2, (i - 3.5) * (zf + 4.6) / 7, 0).lump(s, 0.2, 0.05, 0.22, (i - 3.5) * (zf + 4.6) / 7, 1.3); });
    a.at(k * nv / 2, 0, -0.65, k * V, (b) => b.wall(c, zf + 4.7, 2.3, 0.9, b.row(7, zf + 4.7, G(0, 0.26, 0.6, 0.12, { mh: 1 })))); a.face(sl, ...(k > 0 ? [[W / 2 + 0.06, 1.52, zf], [W / 2 + 0.06, 1.52, -4.7], [nv / 2, 2.36, -4.7], [nv / 2, 2.36, zf]] : [[-W / 2 - 0.06, 1.52, -4.7], [-W / 2 - 0.06, 1.52, zf], [-nv / 2, 2.36, zf], [-nv / 2, 2.36, -4.7]]));
    a.face(sl, ...(k > 0 ? [[nv / 2 + 0.08, 3.12, zf], [nv / 2 + 0.08, 3.12, -4.7], [0, 4.86, -4.7], [0, 4.86, zf]] : [[-nv / 2 - 0.08, 3.12, -4.7], [-nv / 2 - 0.08, 3.12, zf], [0, 4.86, zf], [0, 4.86, -4.7]])); }
  a.run([W / 2, -4.7], [-W / 2, -4.7], (b) => b.wall(c, W, 0, 1.55).wall(c, nv, 1.55, 1.65, [G(0, 0.9, 1.3, 0.1, { mv: 3, mh: 3 })]).face(c, [-nv / 2, 3.2, 0], [nv / 2, 3.2, 0], [0, 4.86, 0]).face(c, [-W / 2, 1.55, 0], [-nv / 2, 1.55, 0], [-nv / 2, 2.36, 0]).face(c, [nv / 2, 1.55, 0], [W / 2, 1.55, 0], [nv / 2, 2.36, 0]));
  for (const [x, z] of [[-1.15, 4.4], [-1.75, 4.1], [1.15, 4.4], [1.75, 4.1], [-2.3, 4.2], [2.3, 4.2]]) a.lathe(0x2f4a2c, [[0.05, 0], [0.17, 0.25], [0.16, 0.8], [0, 1.5 + (x * 7 % 1) * 0.2]], 6, x, 0, z);
}

const X = -103.1, Z = 141.6, r = 0.159, on = (x, z) => spot(X, Z, r, x, z);
export const THEATERS = {
  geary_theater: { draw: geary, stone: 0xd8ceb6, site: { name: 'Toni Rembe Theater', ...on(4.25, -4.5), rot: r, w: 6.8, d: 7.6, h: 6.0, desk: true, gone: ['mason_ofarrell_garage', 'b2180'] } },
  curran_theater: { draw: curran, stone: 0xd6cdba, site: { name: 'Curran Theatre', ...on(-2.7, -4.5), rot: r, w: 7.0, d: 7.6, h: 6.1, desk: true } },
  mason_garage: { draw: garage, stone: 0xbdb5a4, site: { name: "Mason O'Farrell Garage", ...on(-0.5, 3.9), rot: r, w: 16.4, d: 8.4, h: 4.7, desk: true } },
  golden_gate_theater: { draw: goldenGate, rotY: 0.161, stone: 0x9b8060 }, warfield_theatre: { draw: warfield, rotY: 0.158, stone: 0xdcd7ca }, orpheum_building: { draw: orpheum, rotY: 0.764, stone: 0xb0aa9c }, budget_inn: { draw: strand, rotY: 0.779, stone: 0x9c4034 },
  great_american_music_hall: { draw: musicHall, rotY: 0.157, stone: 0x6e2a24 }, the_hibernia_bank_building: { draw: hibernia, rotY: 0.156, stone: 0xcfc7b4 },
  st_patricks_church: { draw: stPatrick, stone: 0x7c5a4c, site: { name: "St Patrick's Church", x: 17, z: 165.1, rot: 0.779, w: 5.3, d: 9.8, h: 8.8, gone: ['b2270'] } },
};
