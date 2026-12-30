// San Francisco's office towers by hand, those with a face of their own: 345 California's twin heads and their needles, Crown Zellerbach's green glass
// on its stilts, 580 California's round bays and mansard, 505 Montgomery's mast, the fins of 50 California, the bays of One Front, the Federal Reserve's
// loggia, the garages' open decks. A tower is a plan, a lobby, so many storeys alike and a crown. (sfPaint.js draws them; +x the lot's east, +z its south)
import { rect } from './sfPaint.js';

const PI = Math.PI, V = PI / 2, FR = 0x3c4644, ROOF = 0x8c8a84, MET = 0x6c7072;
const cham = (w, d, k, x = 0, z = 0) => [[w / 2, d / 2 - k], [w / 2, k - d / 2], [w / 2 - k, -d / 2], [k - w / 2, -d / 2], [-w / 2, k - d / 2], [-w / 2, d / 2 - k], [k - w / 2, d / 2], [w / 2 - k, d / 2]].map(([p, q]) => [p + x, q + z]);
/** The plant on a flat roof: a screened room, its louvres, the fans. */
const plant = (a, c, w, d, x, z, y, h = 0.75, fans = 3) => {
  a.box(c, w, h, d, x, y, z); if (a.lite) return;
  for (const s of [0, 1]) a.at(x, y, z, s * PI, (b) => b.pane(0x4c4f50, w * 0.8, h * 0.4, 0, h * 0.35, d / 2 + 0.012));
  for (let i = 0; i < fans; i++) a.cyl(MET, 0.2, 0.2, 0.12, 8, x + (i - (fans - 1) / 2) * w / (fans + 0.4), y + h, z, { top: 0x2c2e30 });
};
/** Storeys alike from o.y (then without a lobby) to H, under a plain band. g: the wall of a storey (grid's options). */
const tower = (a, R, H, o) => {
  const y = o.y || 0, y0 = y ? 0 : o.lobby ?? 1.7, t = o.top ?? 0.5, f = Math.max(1, Math.round((H - y - y0 - t) / (o.sh ?? 0.78))), p = o.pitch ?? 0.6, S = [];
  if (y0) S.push({ k: 'grid', h: y0, c: o.lc ?? o.c, pier: o.lp ?? 0.2, sp: 0.12, glass: 'glassD', mull: FR, bar: FR, mv: 3, pitch: o.lpitch ?? p * 3, deep: 0.2 });
  S.push({ pier: 0.3, sp: 0.4, glass: 'glass', deep: 0.06, ...o.g, k: 'grid', h: (H - y - y0 - t) / f, f, pitch: p }); if (t) S.push({ k: 'plain', h: t, c: o.tc ?? o.c });
  return a.block(R, S, { c: o.c, y, para: o.para ?? 0.22, roof: o.roof, sideOf: o.sideOf });
};
/** Half-round bays up a wall at the places us: dark glass, a stone band at each floor. */
const bays = (b, c, us, r, y0, h, f, k = 0.42, glass = 'glassD') => {
  const n = b.lite ? 4 : 7, o = { a0: -V, a1: V };
  for (const u of us) { b.lathe(glass, [[r, y0], [r, y0 + h * f]], n, u, 0, 0, o); for (let j = 0; j <= f; j++) b.lathe(c, [[r + 0.03, 0], [r + 0.03, h * k]], n, u, y0 + j * h - (j ? h * k * 0.5 : 0), 0, o); b.disc(c, r + 0.03, n, u, y0 + f * h + h * k * 0.5, 0, o); }
};

/** 345 California, 1986: pale granite, above the thirtieth floor two towers turned to each other, a glass bridge between them on every floor, their needles. */
function cal345(a) {
  const c = 0xaaa8a4, d = 0x6b6870, H = 35.4, lite = a.lite;
  for (const s of [-1, 1]) {
    tower(a, [[6.7, 4.1], [6.7, -4.1], [2.9, -4.1], [0.72, -1.95], [0.72, 1.95], [2.9, 4.1]].map(([x, z]) => [s * x, z]), H, { c, sh: 0.76, pitch: 0.48, lobby: 2.4, lpitch: 1.27, g: { pier: 0.5, sp: 0.5, glass: 'glass' } });
    a.box(c, 0.62, 2.2, 1.7, s * 1.03, H - 0.2, 0).box(c, 0.4, 2.1, 0.9, s * 0.95, H + 2.0, 0).limb('steel', [s * 0.86, H + 4.0, 0], [s * 0.86, H + 6.8, 0], 0.09, 0.03, 6); plant(a, c, 2.6, 3.4, s * 4.4, 0, H - 0.22, 0.7, 2);
  }
  // the middle of the shaft, darker, stepping up to the bridge
  for (const i of [0, 2]) a.at(0, 0, 0, i * V, (b) => b.at(0, 0, 4.1, 0, (q) => { q.wall(c, 5.8, 0, 3.0, [{ u: 0, w: 1.9, h: 2.5, arch: true, glass: 'glassWarm', frame: 'bronze', mv: 4, mh: 4, deep: 0.5, hood: 0.16 }, ...[-1, 1].map((s) => ({ u: s * 2.1, w: 0.9, h: 1.9, glass: 'glassD', frame: FR, mv: 2, mh: 3 }))]); q.grid(d, 5.8, 3.0, 0.76, 9, 27, { pier: 0.5, sp: 0.5, glass: 'glass' }); }));
  a.lid(ROOF, rect(5.8, 8.2), 23.52); tower(a, rect(4.4, 7.0), 24.9, { c: d, y: 23.5, pitch: 0.5, top: 0.62 }); tower(a, rect(3.0, 5.4), 26.1, { c: d, y: 24.6, pitch: 0.5, top: 0.72 });
  a.block(rect(1.5, 2.5), [{ k: 'grid', h: 0.74, f: 10, pier: 0.05, sp: 0.12, spc: 0xc8cccb, glass: 'glassW', pitch: 0.5, deep: 0.03 }], { c: 0xc8cccb, y: 25.9, para: 0 });
  if (!lite) for (const s of [-1, 1]) a.at(s * 3.6, 0, 4.12, 0, (b) => b.flag('us', 2.2, s * 0.9, 2.6, 0.2));
}
/** Crown Zellerbach's house of 1959: green glass on stilts in a sunken garden, its lifts and stairs in a tower of their own without a window. */
function crownZellerbach(a) {
  const c = 0xb9c2bf, g = 0x3d5e58, x = 0.15, z = -1.35, w = 12.7, d = 4.35, H = 19.8, gr = 0x4a5a58;
  a.block(rect(w - 1.3, d - 1.3, x, z), [{ k: 'grid', h: 1.8, pier: 0.05, sp: 0.04, glass: 'glassD', mull: 'steel', pitch: 1.1, deep: 0.03 }], { c: 'steel', roof: null });
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) a.box(gr, 0.34, 1.8, 0.34, x + (i / 6 - 0.5) * (w - 0.5), 0, z + s * (d / 2 - 0.3));
  a.lid(0xb4b6b0, rect(w, d, x, z), 1.8, true); tower(a, rect(w, d, x, z), H, { y: 1.8, c, sh: 0.72, pitch: 0.36, top: 0.3, tc: g, g: { pier: 0.1, sp: 0.36, spc: g, glass: 'glassG', out: 0.06, deep: 0.02 } });
  a.block(rect(4.7, 3.4, -0.6, 2.5), [{ k: 'plain', h: 20.9 }], { c: 0x8f8a80, para: 0.3 }); plant(a, 0x8f8a80, 4, 1.6, 1.5, -1.6, H - 0.22, 0.5, 4);
  a.at(-0.6, 0, 4.2, 0, (b) => b.box(0x8f8a80, 2.4, 0.08, 1.0, 0, 1.3, 0.5).pane('glassD', 1.6, 1.2, 0, 0.02, 0.014));
}
/** The round bank in its garden, under a roof folded like a fan. */
function roundBank(a) {
  const n = a.lite ? 10 : 20, c = 0xc9c6bb, P = (i, r, y) => { const t = i * PI / n; return [Math.sin(t) * r, y, Math.cos(t) * r]; };
  a.lathe(0x7d7a72, [[2.0, 0], [2.0, 0.12]], n, 0, 0, 0).disc(0x9a968c, 2.0, n, 0, 0.12, 0).lathe('glass', [[1.62, 0.12], [1.62, 1.02]], n, 0, 0, 0, { flat: true });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) * 2 * PI / n; a.box('bronze', 0.05, 0.9, 0.05, Math.sin(t) * 1.66, 0.12, Math.cos(t) * 1.66, t); }
  for (let i = 0; i < 2 * n; i++) { const p = P(i, 2.15, i % 2 ? 1.24 : 0.98), q = P(i + 1, 2.15, i % 2 ? 0.98 : 1.24); a.face(c, p, q, [0, 1.36, 0]).face(0x8f8c84, q, p, [0, 1.2, 0]); }
  a.cyl('bronze', 0.22, 0.3, 0.14, 8, 0, 1.3, 0);
}
/** The Federal Reserve Bank, 1983: rose granite and dark glass in long bands behind a loggia of square piers with gardens on it. */
function fedReserve(a) {
  const c = 0xb8a392, c2 = 0xa39486, lite = a.lite, w = 16.3;
  a.block(rect(w, 6.0, 0, 0.8), [{ k: 'grid', h: 2.0, pier: 0.16, sp: 0.1, glass: 'glassD', mull: FR, mv: 3, pitch: 1.36, deep: 0.16 }, { k: 'plain', h: 0.5 }, { k: 'grid', h: 1.01, f: 10, pier: 0, sp: 0.5, glass: 'glassB', mull: c2, mv: 4, pitch: 2.72, deep: 0.1 }, { k: 'plain', h: 0.6 }], { c, para: 0.4 }); plant(a, c2, 9, 2.6, 0, 1.2, 12.8, 0.8, 5);
  for (let i = 0; i <= 12; i++) a.box(c2, 0.34, 2.0, 0.34, (i / 12 - 0.5) * (w - 0.4), 0, -3.55).box(c2, 0.34, 0.5, 1.5, (i / 12 - 0.5) * (w - 0.4), 2.0, -2.95);
  a.box(c, w, 0.5, 0.42, 0, 2.0, -3.55).box(c, w, 0.16, 1.75, 0, 2.5, -2.95).box(c2, w, 0.2, 0.3, 0, 0, -3.65);
  if (!lite) for (let i = 0; i < 12; i++) for (const [z, y] of [[-3.45, 2.66], [-2.6, 2.95]]) a.box(c2, 1.05, 0.26, 0.46, (i / 11 - 0.5) * (w - 1.4), y - (y > 2.7 ? 0.29 : 0), z).box(i % 3 ? 0x4c6636 : 0x6a7a40, 0.95, 0.2, 0.36, (i / 11 - 0.5) * (w - 1.4), y + (y > 2.7 ? -0.03 : 0.26), z);
  a.run([w / 2, -3.76], [-w / 2, -3.76], (b) => { b.text(0x4a4038, 'FEDERAL RESERVE BANK OF SAN FRANCISCO', 0.25, 0, 2.13, 0.015); if (!lite) for (const s of [-1, 1]) b.flag('us', 3.2, s * 7.4, 0, 0.9); });
  a.block(rect(w, 9.8, 0, 8.85), [{ k: 'grid', h: 1.0, f: 2, pier: 0.4, sp: 0.4, glass: 'glassB', pitch: 1.36, deep: 0.12 }, { k: 'plain', h: 0.9 }], { c, para: 0.24 }); plant(a, c2, 5, 3, -3, 9, 2.66, 0.6, 3);
}
/** 580 California, 1984 (Johnson & Burgee): round bays between stone corners, a mansard with a crest; twelve hooded figures stood before it (wanted). */
function cal580(a) {
  const c = 0xcfcac0, sl = 0x46566a, R = rect(7.5, 7.8), f = 19, y0 = 2.5, h = 0.76, y1 = y0 + f * h, lite = a.lite;
  a.sides(R, (b, l) => {
    b.wall(c, l, 0, y0, b.row(5, l, { w: 0.98, h: 2.05, arch: true, glass: 'glassD', frame: FR, mv: 3, mh: 3, hood: 0.1, deep: 0.2 }), { rust: [0.3, 0xa9a49a] });
    b.pane('glassD', l - 3.6, y1 - y0, 0, y0, 0); for (const s of [-1, 1]) b.grid(c, 1.85, y0, h, 3, f, { x: s * (l / 2 - 0.925), pier: 0.46, sp: 0.42, glass: 'glassD', mull: FR, deep: 0.05 });
    const e = (l - 3.7) / 3, us = [-e, 0, e]; bays(b, c, us, e / 2 - 0.03, y0, h, f); b.entab(c, l, 0, y1, 0.46, 0.34, lite ? 0 : 0.3); for (const u of us) b.box(c, 0.42, 0.34, 0.42, u, y1 + 0.46, -0.02);
  });
  a.lid(ROOF, R, y1 + 0.45); a.prism(sl, rect(7.0, 7.3), y1 + 0.45, 2.1, { up: rect(5.4, 5.7), top: ROOF }); a.band(sl, rect(5.4, 5.7), y1 + 2.5, 0.16, 0.12);
  a.sides(rect(7.0, 7.3), (b, l) => { for (let i = -1; i <= 1; i++) b.at(i * 1.95, y1 + 0.5, -0.06, 0, (q) => { q.wall(sl, 1.1, 0, 1.45, [{ u: 0, w: 0.74, h: 1.25, arch: true, glass: 'glassB', frame: 'bronze', hood: 0.07 }]); q.jamb(sl, 0.55, -0.8, 0, 0, 1.45, 1).jamb(sl, -0.55, -0.8, 0, 0, 1.45, -1).face(sl, [-0.55, 1.45, 0], [0.55, 1.45, 0], [0.55, 1.45, -1.1], [-0.55, 1.45, -1.1]); }); });
  if (!lite) a.sides(rect(5.4, 5.7), (b, l) => { for (let i = 0; i < 18; i++) b.pane(0x35424f, 0.06, 0.34, (i + 0.5) * l / 18 - l / 2, y1 + 2.64, 0.05).pane(0x35424f, 0.06, 0.34, (i + 0.5) * l / 18 - l / 2, y1 + 2.64, 0.05); b.box(0x35424f, l, 0.05, 0.05, 0, y1 + 2.95, 0.04); });
}
/** 456 Montgomery, 1986: two little banks of 1908 kept at its foot (the Borel's and the Sutro's), the tower standing back behind them. */
function mont456(a) {
  const c = 0xbfb6aa, st = 0xc9c5b8, lite = a.lite, H = 22.8;
  tower(a, [[-1.7, 3.1], [1.1, 3.1], [1.2, 4.5], [2.8, 4.5], [2.8, -3.9], [-1.0, -3.9], [-1.7, -3.2]], H, { c, sh: 0.78, pitch: 0.56, top: 0.9, g: { pier: 0.42, sp: 0.46, glass: 'glass', deep: 0.08 } }); plant(a, c, 2.4, 4, 0.5, -0.4, H - 0.22, 0.8, 2);
  const bank = (z, l, ped) => {
    a.lid(ROOF, rect(1.4, l, -2.25, z), 2.72); a.at(-2.2, 0, z - l / 2, PI, (b) => b.wall(st, 1.4, 0, 3.0, b.row(1, 1.4, { w: 0.6, h: 1.7, y: 0.4, glass: 'glassD', frame: FR, mh: 4 })));
    a.run([-2.95, z - l / 2], [-2.95, z + l / 2], (b) => {
      b.wall(st, l, 0, 2.35, [{ u: 0, w: 0.72, h: 1.5, y: 0.14, glass: 'glassWarm', frame: 'bronze', mv: 2, mh: 3, hood: 0.1 }, ...[-1, 1].map((s) => ({ u: s * l * 0.32, w: 0.56, h: 1.5, y: 0.36, arch: !ped, glass: 'glassD', frame: 'bronze', mh: 4 }))], { deep: 0.14 }); b.steps(st, 1.0, 0.14, 0.24, 2, 0, 0.12);
      for (const u of [-1.5, -0.5, 0.5, 1.5]) b.column(st, 0.13, 1.95, u * (l - 0.5) / 3, 0.3, 0.16, ped ? 'ionic' : 'corinthian', { n: lite ? 6 : 10 }).box(st, 0.36, 0.3, 0.36, u * (l - 0.5) / 3, 0, 0.16);
      b.box(st, l, 0.3, 0.36, 0, 2.25, 0.16).entab(st, l, 0, 2.55, 0.2, 0.24, lite ? 0 : 0.14); if (ped) b.pediment(st, l * 0.94, 0.55, 0.36, 0, 2.75, 0.14); else { b.balustrade(st, l - 0.1, 0.26, 0, 2.75, 0.2); }
    });
  };
  bank(-2.1, 3.5, false); bank(1.4, 3.4, true);
}
/** The Avery, 2019: a slender tower of champagne metal and glass whose corners are cut away the higher it goes. */
function avery(a) {
  const c = 0xc6bba8, P = [[-4.1, 3.5], [3.7, 3.5], [3.8, -3.3], [-2.6, -3.2]], g = { pier: 0.12, sp: 0.2, glass: 'glassW', deep: 0.03, out: 0.03 }, o = { c, sh: 0.64, pitch: 0.56, g };
  const cut = (k) => P.flatMap((p, i) => { if (i % 2) return [p]; const q = P[(i + 3) % 4], r = P[(i + 1) % 4], to = (e) => { const l = Math.hypot(e[0] - p[0], e[1] - p[1]); return [p[0] + (e[0] - p[0]) * k / l, p[1] + (e[1] - p[1]) * k / l]; }; return [to(q), to(r)]; });
  tower(a, P, 12.4, { ...o, lobby: 1.9, top: 0, para: 0 }); tower(a, cut(1.0), 25.2, { ...o, y: 12.4, top: 0, para: 0 }); tower(a, cut(2.2), 37.6, { ...o, y: 25.2, top: 0.5, para: 0.4 }); plant(a, 0xa8a090, 2.6, 2.6, 0.6, 0, 37.2, 0.6, 2);
  tower(a, [[4.4, 0.6], [4.2, -7.9], [0.7, -5.7], [0.7, -3.35], [3.85, -3.35], [3.95, 0.6]], 4.7, { c: 0x9b8f80, sh: 0.66, pitch: 0.7, lobby: 1.1, g: { pier: 0.35, sp: 0.35, glass: 'glass', deep: 0.1 } });
}
/** 611 Folsom Street, the telephone company's: eighteen storeys of machines behind tan panels, hardly a window in them. */
function folsom611(a) {
  const c = 0xaaa291, c2 = 0x8e8778, R = rect(8, 11.5, 0, 0.05), H = 14.2, lite = a.lite;
  a.block(R, [{ k: 'grid', h: 1.5, pier: 0.3, sp: 0.2, glass: 'glassD', mull: FR, pitch: 1.6, deep: 0.2, c: c2 }, { k: 'plain', h: H - 1.5 }], { c, para: 0.3 });
  a.sides(R, (b, l) => { const n = Math.round(l / 0.8); for (let i = 1; i < n; i++) b.lump(c2, 0.05, H - 1.5, 0.05, (i / n - 0.5) * l, 1.5); if (!lite) for (let j = 1; j < 9; j++) b.pane(c2, l, 0.03, 0, 1.5 + j * 1.42, 0.011); b.pane('glassD', l * 0.8, 0.3, 0, H - 1.5, 0.056); for (const j of [2, 6]) for (let i = 0; i < n; i += 3) b.pane('glassD', 0.12, 0.6, (i + 0.5) * l / n - l / 2, 2.2 + j * 1.42, 0.02); });
  plant(a, c2, 5, 7, 0, 0, H - 0.3, 0.9, 3); a.limb('steel', [2.6, H, 3.6], [2.6, H + 3, 3.6], 0.06, 0.02, 5); if (!lite) for (const z of [-1.5, 1]) a.at(-2.2, H + 0.6, z, 0.6, (b) => b.lathe(0xd8d8d2, [[0, 0], [0.5, 0.2]], 10, 0, 0.3, 0).limb(MET, [0, 0, 0], [0, 0.32, 0], 0.05, 0.05, 5));
}
/** 505 Montgomery, 1988: pale granite in strips between dark windows, a stepped top, a hat of ribbed metal and a mast of a hundred feet. */
function mont505(a) {
  const c = 0xc9c9c5, m = 0x9da3a4, lite = a.lite, g = { pier: 0.46, sp: 0.3, spc: 0x8f9290, glass: 'glassD', deep: 0.07, spz: 0.03 }, o = { c, sh: 0.74, pitch: 0.65, g };
  a.sides(rect(7.8, 7.3), (b, l, i) => { b.wall(c, l, 0, 3.1, b.row(3, l, { w: 1.5, h: 2.1, y: 0.1, glass: 'glassD', frame: FR, mv: 3, mh: 3 }), { deep: 0.2, rust: [0.34, 0xa3a39e] }); if (!lite) for (const u of [-1, 0, 1]) b.lump(0xb0b0aa, 0.62, 0.62, 0.05, u * l / 3, 2.36).at(u * l / 3, 2.67, 0.056, 0, (q) => q.lathe(0x9a9a94, [[0.24, 0], [0, 0.05]], 10, 0, 0, 0)); if (i === 1 && !lite) b.flag('us', 2.4, 1.6, 2.3, 0.7); });
  a.band(c, rect(7.8, 7.3), 3.1, 0.16, 0.12, { in: 0.2 });
  tower(a, rect(7.8, 7.3), 15.6, { ...o, y: 3.1, top: 0.2 }); tower(a, rect(7.0, 6.5), 17.0, { ...o, y: 15.4, top: 0.2 }); tower(a, rect(6.0, 5.5), 18.3, { ...o, y: 16.8, top: 0.2 });
  a.prism(m, rect(5.5, 5.0), 18.1, 2.3, { up: rect(4.1, 3.6), top: ROOF }); a.box(m, 3.2, 0.8, 2.7, 0, 20.4, 0).box(m, 1.8, 0.6, 1.5, 0, 21.2, 0);
  if (!lite) for (const [w, d, r] of [[5.5, 5.0, 0], [5.0, 5.5, V]]) for (const s of [0, PI]) a.at(0, 0, 0, r + s, (b) => { for (let i = 0; i <= 14; i++) { const u = i / 14 - 0.5; b.limb(0xb9bfc0, [u * w, 18.1, d / 2 + 0.03], [u * (w - 1.4), 20.45, d / 2 - 0.67], 0.045, 0.045, 4); } });
  a.lathe('steel', [[0.34, 21.8], [0.26, 23], [0.2, 23.1], [0.15, 24.6], [0.08, 24.7], [0.02, 27.4]], lite ? 5 : 8, 0, 0, 0); if (!lite) for (const y of [23.05, 24.65]) a.lathe('steel', [[0.34, 0], [0.34, 0.08], [0, 0.1]], 8, 0, y, 0);
}
/** 123 Mission, 1986: warm stone, windows in twos and threes, its narrow flanks standing a step back. */
function mission123(a) {
  const c = 0xc4b8a2, g = { pier: 0.46, sp: 0.46, glass: 'glassB', deep: 0.09 }, o = { c, sh: 0.8, pitch: 0.56, g, lobby: 2.7, lpitch: 1.12, lp: 0.44, top: 0.7 };
  tower(a, [[-3.5, 2.6], [-2.7, 3.4], [3.25, 3.4], [3.25, -3.45], [-2.7, -3.45], [-3.5, -2.7]], 24.8, o); tower(a, rect(1.7, 4.4, 4.0, 0), 22.2, o); a.band(c, [[-3.5, 2.6], [-2.7, 3.4], [3.25, 3.4], [3.25, -3.45], [-2.7, -3.45], [-3.5, -2.7]], 2.7, 0.14, 0.08); plant(a, c, 3.4, 3.6, 0, 0, 24.5, 0.8, 3);
}
/** 535 Mission, 2014: a crystal of blue glass, one corner folded. */
function mission535(a) {
  const c = 0xaebcc4; tower(a, [[2.75, -3.1], [1.5, -4.5], [-2.75, -4.5], [-2.75, 3.4], [-1.9, 4.45], [2.85, 4.4]], 23, { c, sh: 0.82, pitch: 0.34, lobby: 1.9, lpitch: 1.4, lp: 0.06, top: 0.6, g: { pier: 0.07, sp: 0.07, glass: 'glass', deep: 0.02 }, tc: 'glass', para: 0.5 }); plant(a, 0x8a9296, 2.6, 4.4, 0, 0, 22.4, 0.5, 3);
}
/** 595 Market, 1979: long bands of pale metal and dark glass folded round six sides. */
function market595(a) {
  const c = 0xc7c2b7; a.block(cham(8.2, 8.2, 2.0), [{ k: 'grid', h: 1.9, pier: 0.16, sp: 0.1, glass: 'glassD', mull: FR, pitch: 1.4, deep: 0.3 }, { k: 'grid', h: 0.775, f: 27, pier: 0, sp: 0.46, glass: 'glassD', mull: 0x51575c, mv: 3, pitch: 1.3, deep: 0.05 }, { k: 'plain', h: 2.1 }], { c, para: 0.5 }); plant(a, c, 4, 4, 0, 0, 24.4, 0.5, 4);
}
/** One Front Street, 1979: its flank to Market a row of round bays, a white band and a dark one by turns from the street to the sky. */
function oneFront(a) {
  const c = 0xd6d4cc, H = 34.2, h = 0.8, f = 40, y0 = 1.7, R = [[-4.1, -5.2], [-4.1, 2.3], [-1.6, 5.2], [4.35, 1.3], [4.5, -5.2]];
  a.block(R, [{ k: 'grid', h: y0, pier: 0.14, sp: 0.1, glass: 'glassD', mull: FR, pitch: 1.5, deep: 0.3 }, { k: 'grid', h, f, pier: 0, sp: 0.44, glass: 'glassD', deep: 0.04 }, { k: 'plain', h: H - y0 - h * f }], { c, para: 0.4 }); plant(a, 0xb4b2aa, 4, 4, 0.2, -1.6, H - 0.4, 0.7, 4);
  a.run([-1.6, 5.2], [4.35, 1.3], (b, l) => { const e = l / 5; bays(b, c, [-2, -1, 0, 1, 2].map((i) => i * e), e / 2 - 0.02, y0, h, f, 0.44); }); a.run([-4.1, 2.3], [-1.6, 5.2], (b, l) => { const e = l / 3; bays(b, c, [-1, 0, 1].map((i) => i * e), e / 2 - 0.02, y0, h, f, 0.44); });
}
/** 50 California, 1972: fins of travertine from the plaza to a plain crown, thirty-seven storeys. */
function cal50(a) {
  const c = 0xc6bdad, H = 31.8, R = rect(6.3, 12.2, -0.85, -0.1), lite = a.lite;
  a.block(rect(5.0, 10.8, -0.85, -0.1), [{ k: 'grid', h: 2.1, pier: 0.04, sp: 0.04, glass: 'glassD', mull: 'bronze', pitch: 1, deep: 0.03 }], { c: 'bronze', roof: null }); a.lid(0xb9b1a2, R, 2.1, true);
  a.sides(R, (b, l) => { const n = Math.round(l / 1.5); for (let i = 0; i <= n; i++) b.box(c, 0.3, 2.1, 0.4, (i / n - 0.5) * (l - 0.3), 0, -0.2); });
  a.block(R, [{ k: 'grid', h: 0.77, f: 37, pier: 0.36, sp: 0.36, spc: 0x5d564c, glass: 'glassB', pitch: 0.4, deep: 0.04, out: lite ? 0 : 0.16 }, { k: 'plain', h: H - 2.1 - 37 * 0.77 }], { c, y: 2.1, para: 0.5 });
  a.block(rect(2.05, 7.2, 3.3, 0.8), [{ k: 'plain', h: 30.6 }], { c, para: 0.3 }); plant(a, c, 3.4, 7, -0.9, 0, H - 0.5, 0.6, 4);
}
/** 650 California, the Hartford Building of 1964: a white honeycomb of concrete, the open storey for its machines on top. */
function hartford(a) {
  const c = 0xd9d7cf, R = rect(7.75, 7.8, 0, 0), H = 28.4;
  a.block(rect(6.2, 6.2), [{ k: 'grid', h: 1.9, pier: 0.05, sp: 0.05, glass: 'glassD', mull: FR, pitch: 1.2, deep: 0.03 }], { c: 0x4a4c4c, roof: null }); a.lid(c, R, 1.9, true); a.sides(R, (b, l) => { for (let i = 0; i <= 5; i++) b.box(c, 0.34, 1.9, 0.34, (i / 5 - 0.5) * (l - 0.34), 0, -0.17); });
  a.block(R, [{ k: 'grid', h: 0.76, f: 32, pier: 0.26, sp: 0.34, glass: 'glassD', pitch: 0.71, deep: 0.17 }, { k: 'grid', h: H - 1.9 - 32 * 0.76, pier: 0.26, sp: 0.36, glass: 'glassB', pitch: 0.71, deep: 0.3 }], { c, y: 1.9, para: 0.4 }); plant(a, c, 4, 4, 0, 0, H - 0.4, 0.5, 4);
}
/** 333 Market, 1979: buff granite ribs with dark glass folded between them. */
function market333(a) {
  const c = 0xb3a48c; a.block(rect(9.4, 7.4, 0, -0.05), [{ k: 'grid', h: 2.3, pier: 0.3, sp: 0.06, glass: 'glassD', mull: 'bronze', pitch: 0.94, deep: 0.3, out: 0.12 }, { k: 'grid', h: 0.8, f: 33, pier: 0.3, sp: 0.36, spc: 0x34404a, glass: 'glass', pitch: 0.94, mull: 0x2c343a, mv: 2, deep: 0.03, out: 0.13 }, { k: 'plain', h: 0.9, c: 0x4b4a48 }], { c, para: 0.3 }); plant(a, c, 5, 3.4, 0, 0, 29.4, 0.7, 4);
}
/** 560 Mission, 2002 (Pelli): clear glass in a cage of dark steel, the beams doubled at every floor. */
function mission560(a) {
  const c = 0x363c3a, g = { pier: 0.1, sp: 0.1, glass: 'glassW', deep: 0.05, mull: c, mv: 2, out: 0.06 }, H = 25.6, lite = a.lite;
  tower(a, rect(11, 7.45, 0.05, 0.05), 6.6, { c, sh: 0.8, pitch: 0.92, lobby: 1.6, lpitch: 1.84, top: 0.3, g }); const R = rect(10.4, 6.85, 0.05, 0.05); tower(a, R, H - 0.5, { c, y: 6.4, sh: 0.8, pitch: 0.92, top: 0.3, g });
  a.sides(R, (b, l) => { const f = Math.round((H - 7) / 0.8); if (!lite) for (let j = 0; j < f; j++) b.box(c, l + 0.2, 0.05, 0.05, 0, 6.72 + j * (H - 7.2) / f, 0.12); for (let i = 0; i <= 11; i++) b.box(c, 0.05, 1.0, 0.05, (i / 11 - 0.5) * l, H - 0.6, -0.02); b.box(c, l, 0.06, 0.06, 0, H + 0.36, -0.02).box(c, l, 0.05, 0.05, 0, H, -0.02); }); plant(a, 0x7d8482, 6, 3.4, 0, 0, H - 0.7, 0.8, 4);
}
/** 388 Market, 1987: a flat-iron of dark red granite between Market and Pine, small square windows. */
function market388(a) {
  const c = 0x6c4740; tower(a, [[-0.7, -5.7], [-1.8, -5.9], [-3.2, -5.4], [-4.1, -4.6], [-7.6, 0.8], [-1.0, 0.9], [7.7, 0.2], [8.0, -0.6]], 23.6, { c, sh: 0.8, pitch: 0.62, lobby: 2.2, lpitch: 1.5, lp: 0.34, top: 1.1, g: { pier: 0.42, sp: 0.42, glass: 'glassG', deep: 0.08 } }); plant(a, 0x6a625c, 4, 2.4, -1.4, -1.4, 23.3, 0.7, 3);
}
/** The Hall of Justice, 1961: a grey slab along Bryant Street, thin ribs before its windows, the courts behind. */
function hallOfJustice(a) {
  const c = 0xb7b4ab, c2 = 0x8f8c84, H = 6.6, lite = a.lite, S = [{ k: 'grid', h: 1.0, pier: 0.2, sp: 0.16, glass: 'glassD', c: 0x55534f, mull: FR, pitch: 1.6, deep: 0.3 }, { k: 'grid', h: 0.78, f: 6, pier: 0.24, sp: 0.42, spc: c2, glass: 'glassD', pitch: 0.55, deep: 0.03, out: 0.09 }, { k: 'plain', h: H - 1.0 - 4.68 }];
  a.block(rect(31.4, 6.3, -3.05, 3.1), S, { c, para: 0.3 }); a.block(rect(11.2, 12.7, 7.0, -6.35), S, { c, para: 0.3, sideOf: (i) => (i === 0 ? null : undefined) }); plant(a, c2, 12, 2.6, -4, 3, H - 0.3, 0.8, 5); plant(a, c2, 5, 6, 7, -6, H - 0.3, 0.7, 3);
  a.run([-7, 6.25], [1, 6.25], (b) => { b.box(0x4c4a47, 8, 1.3, 0.5, 0, 0, 0.2).steps(0x9a968c, 7, 0.3, 0.8, 4, 0, 0.45); for (let i = 0; i < 6; i++) b.pane('glassWarm', 0.95, 0.9, (i - 2.5) * 1.15, 0.3, 0.464); b.text(0xe4e0d2, 'HALL OF JUSTICE', 0.42, 0, 1.38, 1.5, 0.05); b.box(0xa5a299, 8.4, 0.12, 1.5, 0, 1.24, 0.9); if (!lite) for (const s of [-1, 1]) b.flag('us', 3.4, s * 4.9, 0, 1.2); });
}
/** A garage: deck over deck, open all round behind a parapet each, shops along the pavement where it has them; a car or two on the roof. */
const garage = (R, H, o = {}) => (a) => {
  const c = o.c ?? 0xb3afa5, y0 = o.y0 ?? 0.9, f = Math.round((H - y0 - 0.3) / 0.6), h = (H - y0 - 0.3) / f;
  a.block(R, [{ k: 'grid', h: y0, pier: 0.12, sp: 0.16, glass: o.shops ? 'glass' : 'glassD', mull: FR, mv: 3, pitch: 1.7, deep: 0.16 }, { k: 'grid', h, f, pier: o.pier ?? 0.09, sp: 0.44, spc: o.spc ?? c, glass: 0x23262a, pitch: o.pitch ?? 1.7, deep: 0.34 }, { k: 'plain', h: 0.3 }], { c, para: 0.24, roof: 0x77766f });
  if (o.sign) a.run(...o.sign, (b) => b.box(0x2c4a66, 9.4, 0.62, 0.06, 0, y0 + h * 0.82, 0.03).text(0xf0ece0, o.name, 0.4, 0, y0 + h * 0.82 + 0.11, 0.07, 0.02)); if (a.lite) return;
  const xs = R.map((p) => p[0]), zs = R.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), inside = (x, z) => { let r = false; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + R.length - 1) % R.length]; if ((p[1] > z) !== (q[1] > z) && x < p[0] + (z - p[1]) * (q[0] - p[0]) / (q[1] - p[1])) r = !r; } return r; };
  let n = 0; for (let x = x0 + 1; x < Math.max(...xs) - 0.8; x += 0.62) for (const z of [z0 + 1.1, z0 + 3.6]) if (inside(x, z - 0.6) && inside(x, z + 0.6) && ++n % 3) { const k = [0xc8c8c6, 0x3a3f46, 0x7e2a26, 0x2f4a6a, 0xe2e0da, 0x5c6062][n * 7 % 6]; a.box(k, 0.36, 0.14, 0.86, x, H - 0.21, z).box(0x23282c, 0.32, 0.1, 0.46, x, H - 0.07, z - 0.04); }
  a.box(c, 1.6, 0.9, 1.6, (x0 + Math.max(...xs)) / 2 + 2.2, H - 0.24, z0 + 2.6 + 3);
};

const at = (draw, rotY, stone) => ({ draw, rotY, stone });
export const TOWERS = {
  california_345: { draw: cal345, stone: 0xaaa8a4 }, crown_zellerbach_building: at(crownZellerbach, 0.161, 0x8f8a80), federal_reserve_bank_of_san_francisco: at(fedReserve, 0.775, 0xb8a392), block_b110: at(cal580, 0.169, 0xcfcac0), block_b76: at(mont456, 0.153, 0xbfb6aa),
  one_bush_bank: { draw: roundBank, y0: 0, rotY: 0.238, stone: 0x9a968c, site: { name: 'the round bank at One Bush Plaza', x: 73.6, z: 53.3, rot: 0.238, w: 4.2, d: 4.2, h: 1.3, gone: ['b1800'] } },
  block_b6: at(avery, -0.77, 0x9b8f80), block_b191: at(folsom611, 0.783, 0xaaa291), block_b41: at(mont505, 0.157, 0xc9c9c5), block_b45: at(mission123, -0.778, 0xc4b8a2), block_b75: at(mission535, 0.776, 0x9aa4aa), block_b58: at(market595, 0.783, 0xc7c2b7),
  one_front_street: at(oneFront, 0.153, 0xd6d4cc), '50_california_street': at(cal50, 0.156, 0xc6bdad), '650_california_street': at(hartford, 0.156, 0xd9d7cf), '333_market': at(market333, 0.782, 0xb3a48c), jpmorgan_chase_building: at(mission560, -0.775, 0x6a706e), '388_market_building': at(market388, 0.714, 0x6c4740),
  hall_of_justice: at(hallOfJustice, 0.784, 0xb7b4ab),
  '5th_and_mission_garage': at(garage([[-24.5, -4.7], [-24.5, 4.5], [24.6, 4.5], [24.6, -4.6]], 7.2, { shops: 1, y0: 1.1, name: 'FIFTH AND MISSION PARKING', sign: [[7, -4.7], [-7, -4.7]] }), 0.783, 0xb3afa5),
  sutter_stockton_garage: at(garage([[4.9, -8.6], [-11.8, -8.5], [-11.7, 7.6], [5.1, 7.6], [5.1, 8.4], [11.8, 8.3], [11.8, 0.4], [3.7, 0.6], [3.6, -4.0], [5.0, -4.1]], 6.0, { shops: 1, c: 0xa8a296 }), 0.154, 0xa8a296),
  ellis_ofarrell_garage: at(garage([[8.8, -1.7], [8.8, -6.8], [7.9, -8.2], [-6.0, -8.4], [-6.0, -0.5], [-8.4, -0.5], [-8.5, 8.1], [0.4, 8.0], [0.5, -1.8]], 5.4, { shops: 1, c: 0xbab5a8 }), 0.158, 0xbab5a8),
  mason_ofarrell_garage: at(garage([[7.8, -8.4], [-6.3, -8.4], [-6.4, -2.2], [-7.0, -2.2], [-7.0, -0.2], [-8.8, -0.1], [-8.8, 8.2], [6.2, 8.3], [7.6, 7.1]], 5.0, { c: 0xa9a7a0 }), 0.159, 0xa9a7a0),
};
