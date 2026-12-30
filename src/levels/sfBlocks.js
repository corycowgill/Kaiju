// San Francisco's second row by hand: what gives the streets between the great landmarks their faces. The Hallidie Building's glass front,
// the bank temples of Pine and Sansome, the Ritz, the Mills and Hunter-Dulin buildings, 450 Sutter, the department stores of Union Square, the brick
// of the waterfront, the state's and the nation's offices at the Civic Center. (sfPaint.js draws them; +x the lot's east, +z its south)
import { rect, grow } from './sfPaint.js';

const V = Math.PI / 2, FR = 0x3c4644, IRON = 0x24302c, ROOF = 0x8c8a84, W = { glass: 'glass', mull: FR, bar: FR };
export const shop = (o = {}) => ({ k: 'rect', h: 0.9, w: 0.84, oh: 0.8, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 1, pitch: 1.3, ...o }), band = (h, out, cor) => ({ k: 'band', h, out, cor });
const plain = (h, f, c, o = {}) => [{ k: 'grid', h, f, pier: 0.62, sp: 0.56, glass: 'glassD', pitch: 1.2, c, ...o }];
/** A crowning cornice along the sides that face a street, a parapet over it. */
export const crown = (a, R, c, y, h, out, only = () => true, para = 0.18) => a.sides(R, (b, l, i) => { if (only(i)) b.entab(c, l, 0, y, h, out, a.lite ? 0 : Math.max(0.14, h * 0.5)); b.wall(c, l, y + (only(i) ? h : 0), para + (only(i) ? 0 : h)); });

/** The Hallidie Building of 1918: a wall of glass hung before the floors, blue and gilt cornices of iron lace, balconies for the fire stairs. */
function hallidie(a) {
  const lite = a.lite, c = 0xb9b4a6, b1 = 0x3f5a7c, w = 13.0, x0 = -10.4, h = 0.78, f = 6, y0 = 1.05, H = y0 + h * f;
  a.block([[-10.4, -3.3], [-10.4, 3.9], [10.3, 3.9], [10.3, -2.7], [-0.5, -2.7], [-0.5, -3.3]], [...plain(h, 7, c), { k: 'plain', h: 0.28 }], { c, sideOf: (i) => (i === 1 ? null : undefined) });
  a.run([x0, 4.2], [x0 + w, 4.2], (b) => {
    b.wall(0x4c4a44, w, 0, y0, b.row(7, w, { w: 1.5, h: 0.86, glass: 'glassD', frame: IRON, mv: 4, mh: 2 })); for (let i = 0; i <= 7; i++) b.lump(0x2f4668, 0.2, y0, 0.06, (i - 3.5) * (w - 0.2) / 7, 0);
    b.grid(0xc9ccc4, w, y0, h, 7, f, { pier: 0.06, sp: 0.1, glass: 'glass', mull: 0xd5d6cc, bar: 0xd5d6cc, mv: 6, deep: 0.03 });
    for (const [y, d, t] of [[y0 - 0.02, 0.24, 0.2], [y0 + h * 2, 0.16, 0.12], [y0 + h * 5, 0.24, 0.2], [H, 0.34, 0.34]]) { b.box(b1, w + 0.1, t * 0.4, d, 0, y, d / 2); const n = lite ? 12 : 42; for (let i = 0; i < n; i++) { const u = (i + 0.5) * w / n - w / 2; b.pane('gold', w / n * 0.72, t * 0.8, u, y - t * 0.7, d); if (!lite) b.face('gold', [u - w / n * 0.3, y + t * 0.4, d], [u + w / n * 0.3, y + t * 0.4, d], [u, y + t * 0.95, d]); } }
    for (const s of [-1, 1]) for (let j = 0; j < f; j++) { const y = y0 + h * j + 0.06, u = s * (w / 2 - 0.85); b.box(b1, 1.5, 0.04, 0.34, u, y, 0.17).pane('gold', 1.5, 0.05, u, y + 0.3, 0.34); if (!lite) { for (let k = 0; k < 11; k++) b.pane(k % 2 ? 'gold' : b1, 0.03, 0.28, u - 0.7 + k * 0.14, y + 0.04, 0.34); if (j < f - 1) b.limb(b1, [u - 0.55, y, 0.22], [u + 0.55, y + h, 0.22], 0.025, 0.025, 4); } }
    b.jamb(0xb9b4a6, w / 2, -0.3, 0.03, 0, H, 1).jamb(0xb9b4a6, -w / 2, -0.3, 0.03, 0, H, -1).face(ROOF, [-w / 2, H, 0], [w / 2, H, 0], [w / 2, H, -0.3], [-w / 2, H, -0.3]);
  });
  a.run([x0 + w, 3.9], [10.3, 3.9], (b, l) => { b.front(l, 0, [shop(), band(0.1, 0.1), { k: 'grid', h: 0.76, f: 5, pier: 0.4, sp: 0.4, ...W, pitch: 1.0 }, { k: 'plain', h: 0.3 }], { c: 0xc9c2ae }); b.entab(0xc9c2ae, l, 0, 5.1, 0.3, 0.3, lite ? 0 : 0.18); });
}
/** The Pacific Exchange on Pine Street, 1915: a temple front of ten Tuscan columns over broad steps between two great blocks (its groups of figures are wanted). */
function exchange(a) {
  const c = 0xb9b6ac, c2 = 0xaaa79d;
  a.block(rect(8.1, 4.9, 0, 0.05), [{ k: 'rect', h: 2.5, w: 0.4, oh: 0.7, oy: 0.1, glass: 'glassD', frame: FR, mh: 6, pitch: 1.4 }, band(0.24, 0.12), { k: 'plain', h: 0.7 }], { c, para: 0.3, sideOf: (i) => (i === 2 ? null : undefined) });
  a.run([4.05, -2.4], [-4.05, -2.4], (b, w) => {
    b.wall(c, w, 0, 3.44, b.row(5, 5.4, { w: 0.6, h: 1.7, y: 0.4, glass: 'glassD', frame: 'bronze', mv: 2, mh: 6 }), { deep: 0.15 }).steps(c2, 6.0, 0.4, 0.8, 5, 0, 0.35, 0);
    for (const s of [-1, 1]) b.box(c, 0.95, 1.15, 0.95, s * 3.5, 0, 0.55).box(c2, 1.05, 0.1, 1.05, s * 3.5, 1.15, 0.55); // (Stackpole's Agriculture and Industry stood carved over these)
    b.box(c, 6.1, 0.4, 0.4, 0, 0, 0.2); for (let i = 0; i < 10; i++) b.column(c, 0.15, 2.05, (i - 4.5) * 0.6, 0.4, 0.24, 'doric', { n: 12 }); b.box(c, 6.0, 0.05, 0.42, 0, 2.42, 0.22).entab(c, 6.0, 0, 2.45, 0.42, 0.62, a.lite ? 0 : 0.18).wall(c, 6.0, 2.87, 0.72, [], { z: 0.4 });
    b.face(c, [-3, 3.59, 0.4], [3, 3.59, 0.4], [3, 3.44, 0], [-3, 3.44, 0]); for (const s of [-1, 1]) b.jamb(c, s * 3, 0, 0.4, 2.87, 0.6, s); b.at(0, 0, 0.4, 0, (q) => q.text(c2, 'STOCK EXCHANGE', 0.24, 0, 3.1, 0.012, 0.02));
  });
}
/** The old Federal Reserve Bank on Sansome, 1924: eight Ionic columns, eagles' blocks over them, the attic storeys set back. */
function oldFed(a) {
  const c = 0xc6c2b6, H = 3.0, R = [[-7.15, -3.8], [-7.15, 3.6], [5.7, 3.6], [5.7, 2.9], [7.35, 2.9], [7.35, -3.1], [5.7, -3.1], [5.7, -3.8]];
  a.block(R, [{ k: 'rect', h: 0.62, w: 0.3, oh: 0.5, oy: 0.25, glass: 'glassD' }, { k: 'rect', h: 2.0, w: 0.4, oh: 0.8, oy: 0.08, glass: 'glass', frame: 'bronze', mv: 2, mh: 5, hood: 1 }, band(0.38, 0.2, 0.2)], { c, pitch: 1.35, sideOf: (i) => (i ? undefined : [{ k: 'plain', h: H }]) });
  a.run([-7.15, -3.8], [-7.15, 3.6], (b, w) => { b.steps(c, 6.6, 0.42, 0.7, 6, 0, 0.5).box(c, w, 0.42, 0.5, 0, 0, 0.25); b.at(0, 0, 0.02, 0, (q) => { for (const u of q.row(7, 6.2, {})) q.pane('glassD', 0.52, 1.7, u.u, 0.46).pane('bronze', 0.52, 0.05, u.u, 1.4, 0.02); }); for (let i = 0; i < 8; i++) b.column(c, 0.17, 2.15, (i - 3.5) * 0.9, 0.42, 0.28, 'ionic', { n: 14 }); b.box(c, w, 0.05, 0.5, 0, 2.55, 0.25); b.at(0, 0, 0.3, 0, (q) => { q.entab(c, w, 0, 2.58, 0.42, 0.3, a.lite ? 0 : 0.2); for (let i = 0; i < 8; i++) q.box(c, 0.24, 0.3, 0.3, (i - 3.5) * 0.9, 3.0, -0.05); }); b.face(c, [-w / 2, 3.0, 0.3], [w / 2, 3.0, 0.3], [w / 2, 3.0, 0], [-w / 2, 3.0, 0]); });
  const U = rect(10.6, 6.4, -1.4, 0); a.at(0, H - 0.18, 0, 0, (b) => { b.block(U, [{ k: 'grid', h: 0.62, f: 2, pier: 0.4, sp: 0.3, glass: 'glass', mull: 'bronze', pitch: 0.75, out: 0.05 }], { c, para: 0.1 }); b.band(c, U, 1.24, 0.24, 0.22); b.hip(0x6f9482, 10.6, 6.4, 0.6, -1.4, 1.46, 0, 4.6, 0.55, ROOF); });
}
/** The Ritz-Carlton, once the Metropolitan Life: white terracotta on Stockton Street, a temple front of Ionic columns between long colonnades. */
function ritz(a) {
  const c = 0xdedacd, lite = a.lite, H = 4.6;
  a.block([[-7.4, -7.9], [-7.2, 8.2], [7.4, 8.9], [7.4, -7.9]], [{ k: 'rect', h: 0.75, w: 0.4, oh: 0.6, glass: 'glassD', frame: FR }, band(0.1, 0.12), { k: 'grid', h: 0.62, f: 5, pier: 0.5, sp: 0.46, ...W, pitch: 0.85 }, { k: 'plain', h: 0.65 }], { c, sideOf: (i) => (i ? undefined : [{ k: 'plain', h: 0.85 }, { k: 'rect', h: 0.62, f: 5, w: 0.44, oh: 0.62, glass: 'glass', frame: FR, pitch: 0.85, mv: 2 }, { k: 'plain', h: 0.65 }]) });
  a.run([-7.4, -7.9], [-7.2, 8.2], (b, w) => {
    b.at(0, 0, 0.02, 0, (q) => { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) q.column(c, 0.14, 2.7, s * (2.2 + i * 0.85), 0.85, 0.02, 'ionic', { half: true, n: 12 }); q.entab(c, w, 0, 3.55, 0.36, 0.3, lite ? 0 : 0.18); });
    b.box(c, 3.9, 0.85, 1.3, 0, 0, 0.65).box(c, 3.9, 0.1, 1.3, 0, 3.5, 0.65); for (let i = 0; i < 6; i++) b.column(c, 0.16, 2.65, (i - 2.5) * 0.7, 0.85, 1.05, 'ionic', { n: 14 }); b.at(0, 0, 1.25, 0, (q) => { q.entab(c, 4.0, 0, 3.55, 0.34, 0.24, lite ? 0 : 0.18).pediment(c, 4.2, 0.86, 1.4, 0, 3.89, -1.2, 0xd3cebf); }); for (const s of [-1, 1]) b.at(s * 2, 0, 0.65, s * V, (q) => q.entab(c, 1.3, 0, 3.55, 0.34, 0.1));
    b.marquee(c, 2.6, 1.0, 0.3, 0, 0.95, { trim: 'gold' }); b.at(0, 0, 1.3, 0, (q) => q.balustrade(c, 9, 0.24, 0, 0, 0.8, 0, 1.4)); for (const [s, k] of [[-1.6, 'us'], [0, 'sf'], [1.6, 'ca']]) b.flag(k, 1.1, s, 4.6, -0.3, 0.5, 0.9);
  });
  crown(a, [[-7.4, -7.9], [-7.2, 8.2], [7.4, 8.9], [7.4, -7.9]], c, H, 0.24, 0.26); a.block(rect(11, 13, 0.2, 0.4), [{ k: 'plain', h: 0.8 }], { c, y: H - 0.1 });
}
/** The Mills Building of 1892, Burnham and Root: buff brick and white marble, tall Romanesque arches, the carved arch on Montgomery. */
function mills(a) {
  const c = 0xbfb29b, s = 0xd8d1c0, R = [[-8.5, -5.2], [-8.5, 4.3], [8.6, 4.3], [8.7, -4.3], [-4.0, -4.3], [-4.0, -5.2]], G = { k: 'grid', h: 0.78, sp: 0.36, ...W, pitch: 0.72 };
  const S = [shop({ c: s, h: 0.95 }), { k: 'grid', h: 0.75, pier: 0.4, sp: 0.36, ...W, c: s, pitch: 0.72 }, band(0.12, 0.14), { ...G, f: 5, pier: 0.44, out: 0.07 }, { k: 'arch', h: 0.85, w: 0.62, oh: 0.8, oy: 0.04, glass: 'glass', frame: FR, hood: 0.09, pitch: 0.72 }, band(0.12, 0.12), { ...G, f: 1, pier: 0.5 }, { k: 'arch', h: 0.8, w: 0.5, oh: 0.66, oy: 0.12, glass: 'glass', frame: FR, hood: 0.05, pitch: 0.36 }];
  let y = 0; for (const g of S) y += g.h * (g.f || 1); const front = (i) => i < 2;
  a.sides(R, (b, l, i) => b.front(l, 0, front(i) || i === 5 ? S : plain(y / 10, 10, c), { c, pitch: 1.4 })); a.lid(ROOF, R, y - 0.02); crown(a, R, s, y, 0.36, 0.42, front);
  a.run([-8.5, -5.2], [-8.5, 4.3], (b) => b.at(0, 0, 0.18, 0, (q) => { const w = 2.5, h = 1.75; q.wall(s, w, 0, h, [{ u: 0, w: 1.4, h: 1.35, arch: true, glass: 'glassWarm', frame: 'bronze', mv: 4, mh: 3, hood: 0.26, key: true }], { deep: 0.4 }).lump(s, w + 0.2, 0.12, 0.12, 0, h); for (const k of [-1, 1]) q.jamb(s, k * w / 2, -0.18, 0, 0, h, k); q.face(s, [-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -0.2], [-w / 2, h, -0.2]); if (!a.lite) q.archivolt(0xcac1ab, 0.98, 0.1, 0, 0.65, 0.09); q.text(FR, 'MILLS BUILDING', 0.13, 0, 1.58, 0.014); }));
}
/** The Hunter-Dulin Building of 1927: terracotta the colour of sand, arches at its foot and head, the steep chateau's roof with green copper cresting. */
function hunterDulin(a) {
  const c = 0xbca98a, c2 = 0xc9b99c, r = 0x6a4d40, g = 0x6fa08c, R = rect(9.9, 6.6), T = rect(7.2, 5.2), h = 0.74, G = { k: 'grid', h, pier: 0.42, sp: 0.42, ...W, pitch: 0.78 };
  a.block(R, [{ k: 'arch', h: 1.5, w: 0.7, oh: 0.84, oy: 0.02, glass: 'glassD', frame: FR, mv: 3, mh: 4, hood: 0.1, key: true, c: c2, pitch: 1.3 }, band(0.14, 0.14, 0.16), { ...G, f: 2, c: c2 }, band(0.1, 0.1), { ...G, f: 14, out: 0.05 }, { k: 'arch', h: 0.9, w: 0.6, oh: 0.78, oy: 0.06, glass: 'glass', frame: FR, hood: 0.07, c: c2 }, band(0.24, 0.24, 0.16)], { c, para: 0.24 });
  const y1 = 1.5 + 0.14 + 1.48 + 0.1 + h * 14 + 0.9 + 0.24; for (const x of [-1, 1]) for (const z of [-1, 1]) a.box(c2, 0.5, 0.7, 0.5, x * 4.6, y1, z * 3.0).hip(g, 0.5, 0.5, 0.4, x * 4.6, y1 + 0.7, z * 3.0);
  a.at(0, y1 - 0.24, 0, 0, (b) => { b.block(T, [{ ...G, f: 2 }, { k: 'arch', h: 0.9, w: 0.56, oh: 0.8, oy: 0.05, glass: 'glass', frame: FR, hood: 0.07 }, band(0.16, 0.2, 0.16)], { c: c2, para: 0.1 }); const y = 2.54; b.hip(r, 7.2, 5.2, 3.0, 0, y, 0, 2.6, 0.72, r); // (its roof is cut off flat, with a crest)
    for (const s of [-1, 1]) { b.at(0, y - 0.1, s * 2.6, s > 0 ? 0 : Math.PI, (q) => { for (const u of [-2, 0, 2]) q.box(c2, 0.9, 1.0, 0.7, u, 0, -0.3).pane('glass', 0.4, 0.6, u, 0.2, 0.06).gable(r, 1.0, 0.7, 0.9, u, 1.0, -0.4, 0, c2); }); b.at(s * 3.6, y - 0.1, 0, s * V, (q) => q.box(c2, 1.0, 1.1, 0.7, 0, 0, -0.3).pane('glass', 0.44, 0.66, 0, 0.2, 0.06).gable(r, 1.1, 0.8, 0.9, 0, 1.1, -0.4, 0, c2)); }
    const w = 3.9, d = 1.5; b.at(0, y + 2.14, 0, 0, (q) => { q.band(g, rect(w, d), 0, 0.12, 0.06); if (!a.lite) q.sides(rect(w, d), (e, l) => { for (let i = 0; i < l / 0.22; i++) e.face(g, [-l / 2 + i * 0.22, 0.12, 0], [-l / 2 + i * 0.22 + 0.2, 0.12, 0], [-l / 2 + i * 0.22 + 0.1, 0.42, 0]); }); for (const x of [-1, 1]) q.lathe(g, [[0.1, 0], [0.12, 0.3], [0.03, 0.5], [0, 1.1]], 6, x * w / 2, 0, 0); }); });
}
/** 450 Sutter of 1929: twenty-six storeys that fold in and out, terracotta covered in signs of the Maya, a bronze porch. */
function sutter450(a) {
  const c = 0xb7a496, c2 = 0xa39083, lite = a.lite, H = 20.6, zig = (R, p, o) => R.flatMap((q, i) => { const e = R[(i + 1) % R.length], L = Math.hypot(e[0] - q[0], e[1] - q[1]), n = Math.max(1, Math.round(L / p)), nx = -(e[1] - q[1]) / L, nz = (e[0] - q[0]) / L; return Array.from({ length: n }, (_, k) => [[q[0] + (e[0] - q[0]) * k / n, q[1] + (e[1] - q[1]) * k / n], [q[0] + (e[0] - q[0]) * (k + 0.5) / n + nx * o, q[1] + (e[1] - q[1]) * (k + 0.5) / n + nz * o]]).flat(); });
  const base = [[-3.7, -0.1], [-3.7, 4.0], [3.4, 4.0], [3.4, -0.1], [1.2, -0.1], [1.2, -4.5], [-2.1, -4.5], [-2.1, -0.1]], ground = 1.7, n = 24, h = (H - ground - 0.4) / n;
  const R = zig(base, 1.45, 0.24); a.sides(base, (b, l) => b.front(l, 0, [shop({ glass: 0x33284e, c: c2, h: 0.95 }), { k: 'plain', h: 0.75, c: c2 }], { c: c2 })); a.lid(c2, R, ground, true).lid(c2, base, ground);
  a.sides(R, (b, l) => { b.grid(c, l, ground, h, 1, n, { pier: 0.42, sp: 0.5, spc: c2, glass: 'glass', mull: FR, deep: 0.05 }); if (!lite) for (let j = 2; j < n; j += 3) b.lump(c2, l * 0.3, 0.14, 0.03, 0, ground + j * h - 0.07); b.wall(c2, l, H - 0.4, 0.4); }); a.lid(ROOF, R, H - 0.12); a.box(c2, 3, 0.9, 2.4, 0, H - 0.12, 1.8);
  a.run([-3.7, 4.0], [3.4, 4.0], (b) => { b.at(0, 0, 0.03, 0, (q) => { q.wall('bronze', 1.7, 0, 1.7, [{ u: 0, w: 1.2, h: 0.86, glass: 'glassWarm', frame: 'gold', mv: 4, mh: 1 }]); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) q.lump(i % 2 === j % 2 ? 'gold' : 0x4a3820, 0.26, 0.2, 0.02, (i - 2) * 0.3, 0.98 + j * 0.23); }); b.box('bronze', 1.9, 0.12, 0.9, 0, 0.92, 0.45).gable('bronze', 1.9, 0.26, 0.9, 0, 1.04, 0.45); });
}
/** The Masonic on Nob Hill, 1958: a plain box of white marble on a glass storey (the great relief of figures on its corner is wanted). */
function masonic(a) {
  const c = 0xdedbd2, R = [[-8.6, -4.7], [-8.6, 2.3], [-1.8, 2.3], [-1.8, 6.4], [8.1, 6.4], [8.1, -5.8], [-1.2, -5.8], [-1.2, -4.7]];
  a.prism(0x55585a, grow(R, -0.5), 0, 1.1); a.sides(grow(R, -0.48), (b, l) => b.grid(0x55585a, l, 0, 1.1, Math.max(1, Math.round(l / 1.1)), 1, { pier: 0.1, sp: 0.1, glass: 'glass', deep: 0.03 })); a.lid(0xc9c6bd, R, 1.1, true); a.sides(R, (b, l) => { const n = Math.max(1, Math.round(l / 2.2)); for (let i = 0; i <= n; i++) b.box(c, 0.2, 1.1, 0.2, (i / n - 0.5) * (l - 0.4), 0, -0.2); b.wall(c, l, 1.1, 3.6, []); if (!a.lite) for (let i = 1; i < l / 1.05; i++) b.pane(0xc8c5bb, 0.02, 3.6, -l / 2 + i * 1.05, 1.1, 0.011); b.lump(c, l, 0.16, 0.07, 0, 4.54); }); a.lid(ROOF, R, 4.5); a.box(c, 7, 1.2, 6, 3.2, 4.5, 0.4);
  a.run([8.1, -5.8], [-1.2, -5.8], (b) => b.text(0x5a5a58, 'THE MASONIC', 0.36, -2, 1.5, 0.014, 0.04).pane(0xcfcbbf, 3.4, 2.6, 2.4, 1.55, 0.015));
}
/** The Longshoremen's hall of 1959: six sides under a dome of folded concrete. */
function longshore(a) {
  const c = 0xcac6bb, n = 6, r = 4.15, P = (k, q, y) => { const t = Math.PI * k / n + Math.PI / 6; return [Math.sin(t) * q, y, Math.cos(t) * q]; }, top = [0, 3.7, 0];
  for (let k = 0; k < 2 * n; k += 2) { const l = P(k, r, 0.95), m = P(k + 1, r * 0.98, 2.35), q = P(k + 2, r, 0.95), i0 = P(k, 1.1, 3.1), i1 = P(k + 1, 1.0, 3.5), i2 = P(k + 2, 1.1, 3.1); a.face(c, l, m, i1, i0).face(0xbdb9ae, m, q, i2, i1).face(c, i0, i1, top).face(c, i1, i2, top); const L = P(k, r * 0.94, 0), Q = P(k + 2, r * 0.94, 0), M = P(k + 1, r * 0.93, 2.3);
    a.face('glassD', [L[0], 0.9, L[2]], [Q[0], 0.9, Q[2]], M); a.run([L[0], L[2]], [Q[0], Q[2]], (b, w) => { b.wall(0xb7a98f, w, 0, 0.95, k % 4 ? [] : [{ u: 0, w: 1.6, h: 0.7, glass: 'glassD', frame: IRON, mv: 4, mh: 1 }]); for (let i = 1; i < 6; i++) b.limb(0xe3dfd2, [(i / 6 - 0.5) * w, 0.95, 0.02], [(i / 6 - 0.5) * w * 0.75, 0.95 + 1.2 * (1 - Math.abs(i / 3 - 1)), -0.3], 0.02, 0.02, 4); }); a.limb(c, [l[0], 0, l[2]], l, 0.12, 0.12, 5); }
}
/** The Cannery of 1907: red brick with rows of arches round a court, bridges over it, iron stairs. */
function cannery(a) {
  const c = 0x7f4c3c, c2 = 0x95604c, S = [{ k: 'arch', h: 1.05, w: 0.6, oh: 0.8, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 3, hood: 0.08, hoodc: c2, pitch: 1.0 }, band(0.08, 0.06), { k: 'arch', h: 0.85, f: 2, w: 0.5, oh: 0.72, oy: 0.1, glass: 'glass', frame: FR, mv: 3, mh: 3, hood: 0.06, hoodc: c2, pitch: 1.0 }, band(0.12, 0.1, 0.12)];
  a.block([[-4.3, 0], [-4.4, 8.3], [5.4, 8.3], [5.7, 1.6], [0.8, 1.6], [0.8, 0]], S, { c, trim: c2, para: 0.22 }); a.block([[-5.4, -8.1], [-5.4, -3.2], [-4.2, -3.2], [-4.2, -1.3], [2.7, -1.3], [2.7, 0.1], [5.6, 0.1], [5.7, -8.1]], S, { c, trim: c2, para: 0.22 });
  a.box(c2, 0.9, 0.16, 1.6, 3.6, 1.95, 0.85).box(c2, 0.9, 0.16, 1.4, -2.6, 1.95, -0.65); for (const [x, z, h] of [[3.4, -4.5, 1.6], [-2.6, 5, 1.4]]) a.box(c, 1.5, h, 1.5, x, 2.9, z).hip(0x5d5a58, 1.7, 1.7, 0.5, x, 2.9 + h, z);
  a.run([5.7, -8.1], [-5.4, -8.1], (b) => { b.text(0xe6dcc4, 'THE CANNERY', 0.5, 0, 3.0, -0.05, 0.05, 0.17, true); for (const u of [-3.4, 3.4]) b.awning(0x2f5a48, 1.5, 0.3, 0.5, u, 0.86); }); a.at(5.7, 0, -4, V, (b) => { if (!a.lite) b.fireEscape(IRON, 2, 0.85, 1.6, 0, 1.2); });
}
/** The Clock Tower Building of 1907 beside the bridge ramp: a lithographer's works of concrete and brick, its square tower with four dials. */
function clockTower(a) {
  const c = 0xb9ae98, c2 = 0xa3977f, S = [{ k: 'grid', h: 0.95, f: 4, pier: 0.2, sp: 0.3, spc: c2, glass: 'glass', mull: FR, bar: FR, mv: 4, pitch: 1.5 }, band(0.16, 0.14), { k: 'plain', h: 0.2 }];
  a.block(rect(15.2, 13.7), S, { c, trim: c2, para: 0.3 }); a.block(rect(9, 8, 1.6, 0.4), [{ k: 'grid', h: 0.7, pier: 0.2, sp: 0.3, glass: 'glass', pitch: 1.1 }], { c: c2, y: 3.86, para: 0.1 });
  const x = -5.4, z = -4.6, T = rect(3.2, 3.2, x, z); a.block(T, [{ k: 'grid', h: 0.95, f: 3, pier: 0.34, sp: 0.4, glass: 'glass', mull: FR, bar: FR, pitch: 1.0 }, band(0.12, 0.12), { k: 'plain', h: 1.7 }, band(0.16, 0.18, 0.16)], { c, y: 3.86, para: 0.2 }); a.sides(T, (b) => { b.clock(0.62, 0, 7.75, 0.04, 0xd8cdb4, IRON, 'dial', 4.3); for (const s of [-1, 1]) b.lump(c2, 0.3, 4.9, 0.08, s * 1.42, 3.86); });
  a.hip(0x7b4a3c, 3.7, 3.7, 1.0, x, 8.68, z); a.flag('us', 1.3, x, 9.6, z, 0.6, 1);
}
/** The Chronicle at Fifth and Mission: three cream storeys, tall windows, the corner tower with its clock. */
function chronicle(a) {
  const c = 0xcdc6b5, c2 = 0xb5ad9b, S = [shop({ h: 0.95 }), band(0.1, 0.12), { k: 'grid', h: 0.95, f: 2, pier: 0.3, sp: 0.34, spc: c2, ...W, mv: 3, pitch: 1.35, out: 0.05 }, band(0.22, 0.2, 0.18)], R = [[-9, -7.9], [-9, 1.8], [-5.2, 1.8], [-5.2, 9.6], [7.1, 9.6], [7, -7.9]];
  a.block(R, S, { c, para: 0.24 }); const T = rect(2.6, 2.6, 5.55, -6.5); a.block(T, [{ k: 'grid', h: 0.95, pier: 0.4, sp: 0.4, ...W, pitch: 0.9 }, { k: 'plain', h: 1.35 }, band(0.16, 0.16, 0.14), { k: 'plain', h: 0.3 }], { c, y: 3.17, para: 0.2 });
  a.sides(T, (b, l, i) => { if (i === 0 || i === 3) return; b.clock(0.5, 0, 4.78, 0.04, 0xd8cdb4, IRON, 'dial', 3.6).lump(c2, 0.2, 2.8, 0.06, -1.2, 3.17).lump(c2, 0.2, 2.8, 0.06, 1.2, 3.17); }); a.run([7, -7.9], [-9, -7.9], (b) => b.text(0x3a3226, 'SAN FRANCISCO CHRONICLE', 0.34, 1.6, 0.98, 0.14, 0.04)); a.flag('us', 1.6, 5.55, 5.9, -6.5, 0.7, 1.1);
}
/** Where Mission Street meets the Embarcadero: the Audiffred Building of 1889, red brick and white quoins under a black mansard, and its later neighbours. */
function audiffred(a) {
  const c = 0x7a463c, t = 0xd9d4c6, m = 0x34383c, lite = a.lite, R = rect(8.4, 4.2, 0, -6.3);
  a.block(rect(8.4, 12.3, 0, 2.05), [shop(), band(0.1, 0.1), { k: 'grid', h: 0.72, f: 4, pier: 0.34, sp: 0.4, ...W, pitch: 1.0 }, { k: 'plain', h: 0.3 }], { c: 0xb9a68e, sideOf: (i) => (i === 2 ? null : undefined) }); a.run([4.2, -4.1], [-4.2, -4.1], (b, l) => b.wall(0xb9a68e, l, 2.4, 1.78));
  a.block(R, [{ k: 'rect', h: 0.92, w: 0.86, oh: 0.8, oy: 0, glass: 'glassD', frame: t, mv: 3, mh: 1, c: 0x2c3634, pitch: 1.05 }, { ...band(0.08, 0.1), c: t }, { k: 'arch', h: 0.85, w: 0.5, oh: 0.72, oy: 0.12, rise: 0.4, glass: 'glass', frame: t, mv: 2, mh: 2, hood: 0.07, hoodc: t, pitch: 1.05 }], { c, roof: null, sideOf: (i) => (i === 0 ? null : undefined) });
  const y = 1.85, k = 0.36, Q = grow(R, -k); a.sides(R, (b, l, i) => { b.entab(t, l, 0, y, 0.16, 0.2, lite ? 0 : 0.16); if (i === 0) return; b.face(m, [-l / 2, y + 0.16, 0], [l / 2, y + 0.16, 0], [l / 2 - k, y + 1.0, -k], [-l / 2 + k, y + 1.0, -k]); const n = Math.round(l / 1.05); for (let j = 0; j < n; j++) { const u = (j + 0.5) * l / n - l / 2; b.box(t, 0.52, 0.62, 0.3, u, y + 0.2, -0.16).pane('glass', 0.34, 0.46, u, y + 0.27, 0.002).lump(t, 0.64, 0.08, 0.06, u, y + 0.82, -0.02); } if (!lite) for (const s of [-1, 1]) for (let j = 0; j < 5; j++) b.lump(t, 0.2, 0.09, 0.03, s * (l / 2 - 0.1), 1.02 + j * 0.17); });
  a.prism(m, Q, y + 1.0, 0.05, { top: ROOF }); a.band(t, Q, y + 1.0, 0.07, 0.05); a.run([4.2, -4.2], [-4.2, -4.2], (b, l) => b.wall(c, l, 0, y + 0.9)); for (const x of [-3, 2.6]) a.box(c, 0.4, 0.7, 0.4, x, y + 1.0, -5.4);
}
/** The Rincon Annex, a post office of 1939 in the style of the liners: long piers and black glass, dolphins in the frieze, the new court behind it. */
function rincon(a) {
  const c = 0xd2cdbf, c2 = 0xb5afa0, d = 0x2c3034, lite = a.lite, F = rect(16.3, 7.2, 0, -5.4), B = rect(16.3, 10.8, 0, 3.6);
  a.block(B, [{ k: 'grid', h: 0.66, f: 9, pier: 0.3, sp: 0.42, ...W, pitch: 1.0 }, { k: 'plain', h: 0.5 }], { c: 0xc9c0ae }); a.vault('glassW', 9, 5, 1.2, 0, 6.3, 3.6, lite ? 6 : 12, 'glassW'); if (!lite) for (let i = 0; i <= 9; i++) a.at(-4.5 + i, 6.3, 3.6, V, (b) => b.archivolt(0xd8dad6, 2.5, 0.05, 0, 0, 0.04, 0.48));
  a.block(F, [{ k: 'plain', h: 0.45, c: d }, { k: 'grid', h: 1.85, pier: 0.46, sp: 0.02, glass: 'glassD', mull: d, bar: d, pitch: 1.15, deep: 0.14 }, { k: 'plain', h: 0.7 }], { c, para: 0.24, sideOf: (i) => (i === 0 ? null : undefined) });
  a.sides(F, (b, l, i) => { if (i === 0) return; b.lump(c2, l, 0.05, 0.04, 0, 2.34).lump(c2, l, 0.05, 0.04, 0, 2.78); const n = Math.round(l / 1.15); if (!lite) for (let j = 0; j < n; j++) b.lump(c2, 0.5, 0.12, 0.03, (j + 0.5) * l / n - l / 2, 2.52); }); // (each a dolphin)
  a.run([8.15, -9], [-8.15, -9], (b) => { for (const s of [-1, 1]) b.at(s * 4.8, 0, 0.12, 0, (q) => q.wall(c, 1.9, 0, 3.0, [{ u: 0, w: 0.95, h: 1.9, y: 0.1, glass: 'glassWarm', frame: 'steel', mv: 2, mh: 5 }]).jamb(c, 0.95, -0.12, 0, 0, 3, 1).jamb(c, -0.95, -0.12, 0, 0, 3, -1).face(c, [-0.95, 3, 0], [0.95, 3, 0], [0.95, 3, -0.2], [-0.95, 3, -0.2]).lump(c2, 0.7, 0.4, 0.04, 0, 2.3)); b.text(d, 'UNITED STATES POST OFFICE', 0.26, 0, 2.44, 0.045, 0.02); });
}
/** Hills Brothers' coffee works of 1926: red brick arches of a Lombard palace along the Embarcadero, the square tower, the great letters on the roof. */
function hillsBros(a) {
  const c = 0x8a5442, t = 0xc9b79a, R = [[1.3, -8.0], [1.3, 7.0], [10.1, 7.1], [10.2, -7.8]], S = [{ k: 'arch', h: 1.15, w: 0.62, oh: 0.84, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 3, hood: 0.09, hoodc: t, pitch: 1.25 }, { ...band(0.08, 0.08), c: t }, { k: 'grid', h: 0.8, f: 2, pier: 0.4, sp: 0.36, ...W, mv: 3, pitch: 1.25 }, { k: 'arch', h: 0.95, w: 0.56, oh: 0.8, oy: 0.04, glass: 'glass', frame: FR, mv: 3, hood: 0.07, hoodc: t, pitch: 1.25 }, band(0.24, 0.18, 0.13)];
  a.block(R, S, { c, para: 0.24 }); a.block(rect(2.6, 3.05, 0, 0), [{ k: 'grid', h: 0.85, f: 7, pier: 0.55, sp: 0.5, ...W, pitch: 0.85 }, { ...band(0.1, 0.1), c: t }, { k: 'arch', h: 1.3, w: 0.5, oh: 0.78, oy: 0.08, glass: 'glassD', hood: 0.07, hoodc: t, pitch: 0.85 }, band(0.2, 0.18, 0.13)], { c, para: 0.1 }); a.hip(0x9a5f48, 3.0, 3.4, 0.7, 0, 7.5, 0, 0.4);
  const frame = (b, w) => { for (let i = 0; i <= 6; i++) b.limb(IRON, [(i / 6 - 0.5) * w, 4.1, -0.3], [(i / 6 - 0.5) * w, 5.4, 0], 0.03, 0.03, 4); b.box(IRON, w, 0.05, 0.05, 0, 4.7, 0).box(IRON, w, 0.05, 0.05, 0, 5.35, 0); }; a.at(5.8, 0, -7.2, Math.PI, (b) => { frame(b, 8); b.text('neon', 'HILLS BROS COFFEE', 0.62, 0, 4.72, 0.06, 0.06, 0.2, true); });
}
/** The Earl Warren Building of 1922, the state's Supreme Court: grey granite over McAllister Street, three great arches, tall round-headed windows. */
function supreme(a) {
  const c = 0xc9c6bc, c2 = 0xb9b5aa, lite = a.lite, R = [[-11.8, -0.3], [-11.8, 3.0], [11.4, 3.0], [11.4, -0.3], [10.4, -0.3], [10.4, -3.2], [7.6, -3.2], [7.6, -1.3], [2.4, -1.3], [2.4, -3.2], [-2.9, -3.2], [-2.9, -1.3], [-7.8, -1.3], [-7.8, -3.1], [-10.7, -3.1], [-10.7, -0.3]];
  a.block(R, [{ k: 'rect', h: 0.62, w: 0.36, oh: 0.56, oy: 0.2, glass: 'glassD', frame: FR, rust: [0.2, c2] }, { k: 'rect', h: 0.8, w: 0.4, oh: 0.62, glass: 'glass', frame: FR, sill: true, rust: [0.2, c2] }, band(0.12, 0.12), { k: 'arch', h: 1.5, w: 0.52, oh: 0.8, oy: 0.08, glass: 'glass', frame: FR, mv: 3, mh: 4, hood: 0.09, key: true, sill: true }, band(0.1, 0.1), { k: 'rect', h: 0.62, w: 0.34, oh: 0.5, oy: 0.2, glass: 'glass', frame: FR }], { c, pitch: 1.45, para: 0.1 });
  crown(a, R, c, 3.76, 0.36, 0.42, (i) => i < 3 || i === 15, 0.1); a.at(0, 0, 0, 0, (b) => { b.block(rect(20.6, 2.4, -0.2, 1.1), [{ k: 'grid', h: 0.6, f: 2, pier: 0.4, sp: 0.4, ...W, pitch: 0.8 }, band(0.16, 0.16)], { c, y: 4.05, para: 0.1 }); });
  a.run([-11.8, 3.0], [11.4, 3.0], (b) => { b.at(0, 0, 0.22, 0, (q) => { const w = 5.6; q.wall(c, w, 0, 1.54, q.row(3, w - 0.4, { w: 1.12, h: 1.36, arch: true, glass: 'glassWarm', frame: 'bronze', mv: 4, mh: 3, hood: 0.14, key: true }), { deep: 0.6, rust: [0.2, c2] }).lump(c, w + 0.1, 0.12, 0.12, 0, 1.54); for (const s of [-1, 1]) q.jamb(c, s * w / 2, -0.22, 0, 0, 1.6, s); q.face(c, [-w / 2, 1.6, 0.1], [w / 2, 1.6, 0.1], [w / 2, 1.6, -0.24], [-w / 2, 1.6, -0.24]).balustrade(c, w, 0.2, 0, 1.62, 0, 0, 1.8); for (const u of [-0.88, 0.88]) q.ball('lit', 0.09, u, 1.1, 0.16, 1, 1.4, 1, 6); }); for (const [u, k] of [[-4, 'us'], [4, 'ca']]) b.flag(k, 1.4, u, 4.3, -0.2, 0.5, 1); });
}
/** 50 United Nations Plaza, 1936: granite round a court, corners that bend inward behind Ionic columns, balustrades. */
function unPlaza(a) {
  const c = 0xc4c0b4, c2 = 0xb2ada0, lite = a.lite, R = [[-11.3, -6.6], [-11.3, 5.3], [-10.4, 5.8], [-9.9, 6.7], [9.9, 6.7], [10.4, 5.8], [11.3, 5.3], [11.3, -6.6]], C = rect(13.5, 5.8, 0, 0), S = [{ k: 'arch', h: 1.0, w: 0.5, oh: 0.78, oy: 0.04, glass: 'glassD', frame: FR, mv: 2, mh: 3, rust: [0.18, c2], pitch: 1.05 }, band(0.1, 0.12), { k: 'rect', h: 0.72, f: 3, w: 0.42, oh: 0.62, glass: 'glass', frame: FR, sill: true, pitch: 1.05 }, band(0.3, 0.34, 0.2), { k: 'rect', h: 0.62, w: 0.42, oh: 0.56, glass: 'glass', frame: FR, pitch: 1.05 }], H = 4.18;
  a.sides(R, (b, l, i) => b.front(l, 0, S, { c })); a.court(C, (b, l) => b.front(l, 0, plain(H / 5, 5, c2), { c: c2 })); a.at(0, 0, 0, 0, (b) => { const r = (x0, x1, z0, z1) => b.face(ROOF, [x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0]); r(-11.2, 11.2, -6.6, -2.9); r(-11.2, 11.2, 2.9, 5.3); r(-9.9, 9.9, 5.3, 6.7); r(-11.2, -6.75, -2.9, 2.9); r(6.75, 11.2, -2.9, 2.9); }); a.sides(R, (b, l) => b.balustrade(c, l, 0.28, 0, H, -0.05, 0, 1.6));
  for (const s of [-1, 1]) a.at(s * 10.55, 0, 6.0, s * V / 2, (b) => { for (const u of [-0.62, 0.62]) b.column(c, 0.15, 2.15, u, 1.1, 0.12, 'ionic', { n: 12 }); b.box(c, 1.9, 0.3, 0.6, 0, 3.2, 0.05); });
  a.run([-9.9, 6.7], [9.9, 6.7], (b) => { for (let i = 0; i < 8; i++) b.column(c, 0.13, 2.15, (i - 3.5) * 1.05, 1.1, 0.06, 'ionic', { half: true, n: 12 }); b.flag('us', 1.6, 0, H, -0.5, 0.5, 1.2); }); if (!lite) for (const [x, z] of [[-4, 0], [0, 0], [4, 0]]) a.lathe(0x41602f, [[0.06, 0], [0.06, 0.5], [0.6, 0.8], [0.5, 1.3], [0, 1.6]], 7, x, 0, z);
}
/** Macy's on Union Square: the wall of glass with its name in white, the stone of the old store beside it. */
function macys(a) {
  const c = 0xc9c5b8, H = 7.6, R = [[-10.2, -8.3], [-10.2, 8.3], [10.2, 8.3], [10.2, -8.3]], S = [shop({ h: 1.05, pitch: 1.6 }), band(0.12, 0.16), { k: 'grid', h: 0.9, f: 7, pier: 0.5, sp: 0.5, ...W, pitch: 1.2 }, { k: 'plain', h: 0.13 }];
  a.block(R, S, { c, para: 0.3, sideOf: (i) => (i === 2 ? null : undefined) }); a.run([10.2, -8.3], [-10.2, -8.3], (b) => {
    b.at(-4.4, 0, 0, 0, (q) => { q.front(11.6, 0, S, { c }); q.entab(c, 11.6, 0, 7.2, 0.4, 0.3, a.lite ? 0 : 0.2); }); b.at(5.8, 0, 0.12, 0, (q) => { q.wall(0x33393c, 8.8, 0, 1.1, q.row(4, 8.8, { w: 1.9, h: 0.9, glass: 'glassWarm', frame: 'steel', mv: 3, mh: 1 })).grid(0xcdd1d0, 8.8, 1.1, 0.95, 7, 6, { pier: 0.05, sp: 0.08, glass: 'glass', mull: 0xb9c0c0, mv: 2, deep: 0.03 }).wall(0xcdd1d0, 8.8, 6.8, 0.8).jamb(0xcdd1d0, 4.4, -0.12, 0, 0, H, 1).jamb(0xcdd1d0, -4.4, -0.12, 0, 0, H, -1).text('white', 'MACYS', 1.0, 0, 5.2, 0.05, 0.08, 0.2); q.box(0x33393c, 8.8, 0.1, 0.7, 0, 1.06, 0.35); }); });
  a.box(c, 6, 0.9, 5, 2, H - 0.3, 1);
  if (!a.lite) { // (what stands on a department store: air plant, stair heads, skylights)
    for (const [x, z, w, d, h] of [[-7.2, -5, 2.2, 1.4, 0.5], [-7, 4.6, 2.6, 1.6, 0.42], [7.6, 5.4, 2.0, 2.4, 0.55], [7.4, -5.2, 1.4, 1.8, 0.7], [-3.4, 6.6, 1.2, 1.0, 0.6]]) { a.box(0xa9a7a0, w, h, d, x, H - 0.3, z); for (let i = 0; i < 2; i++) a.cyl(0x5a5e60, 0.26, 0.26, 0.05, 10, x + (i - 0.5) * w * 0.5, H - 0.3 + h, z); }
    for (let i = 0; i < 4; i++) a.box('glassW', 0.9, 0.16, 1.6, -3.6 + i * 1.5 - (i > 1 ? 0 : 1.4), H - 0.3, -5.2); a.box(0x8f9290, 7, 0.14, 0.3, -5.5, H - 0.12, 0.4).box(0x8f9290, 0.3, 0.14, 5, -7, H - 0.12, 2.2);
  }
}
/** Neiman Marcus at Geary and Stockton: walls of granite set in lozenges, the glass drum at the corner that holds the old dome of the City of Paris. */
function neiman(a) {
  const c = 0xb5ada0, c2 = 0x85786b, H = 5.4, lite = a.lite, R = [[-6.0, -8.1], [-8.55, -5.6], [-8.55, 8.4], [7, 8.4], [7, 0.1], [9.9, 0.1], [9.9, -8.1]];
  a.sides(R, (b, l, i) => { b.front(l, 0, [shop({ h: 1.0, pitch: 1.6, c: 0x5a5048 }), { k: 'plain', h: H - 1.0 }], { c }); if (i === 1 || i === 6 || i === 5) { const n = Math.round(l / 0.9), w = l / n; if (!lite) for (let j = 0; j < 4; j++) for (let k = 0; k < n; k++) { const u = (k + 0.5) * w - l / 2, y = 1.05 + (j + 0.5) * 1.08; b.face(c2, [u, y - 0.52, 0.012], [u + w * 0.46, y, 0.012], [u, y + 0.52, 0.012], [u - w * 0.46, y, 0.012]); } } });
  a.lid(ROOF, R, H - 0.15); a.at(-6.0, 0, -5.55, 0, (b) => { const r = 2.55, n = lite ? 10 : 24; b.lathe('glass', [[r, 0], [r, H + 0.1]], n, 0, 0, 0, { flat: true }); for (let j = 1; j <= 5; j++) b.lathe(0xd8d4c8, [[r + 0.02, 0], [r + 0.04, 0.1], [r + 0.02, 0.12]], n, 0, j * 1.06, 0); if (!lite) for (let i = 0; i < n; i++) b.at(0, 0, 0, i * 2 * Math.PI / n, (q) => q.pane(0xd8d4c8, 0.05, H, 0, 0, r + 0.012)); b.disc(ROOF, r, n, 0, H + 0.2, 0); b.lathe('glassW', [[1.7, 0], [1.4, 0.5], [0.8, 0.8], [0, 0.9]], n, 0, H + 0.2, 0); });
  a.run([9.9, -8.1], [-6, -8.1], (b) => b.text(0x3c342c, 'NEIMAN MARCUS', 0.4, -1, 4.7, 0.02, 0.05));
}
/** The Metreon: great plain halls of 1999 about a glass front to the gardens and to Fourth Street. */
function metreon(a) {
  const c = 0xa9adb0, c2 = 0x7f878c, R = [[-8.1, -13.7], [-8.1, 12.2], [-4.2, 12.4], [-4.2, 17.9], [3.6, 18.2], [4.0, 5.3], [3.4, 5.3], [3.4, -4.0], [6.9, -10.4], [7.0, -14.8], [-7.1, -14.8]], H = 6;
  a.block(R, [shop({ h: 1.2, pitch: 2.2 }), { k: 'grid', h: 1.2, pier: 0.05, sp: 0.12, spc: c2, glass: 'glass', pitch: 1.1, deep: 0.03 }, { k: 'plain', h: 3.6 }], { c, para: 0.3 }); a.sides(R, (b, l) => { if (l > 4 && !a.lite) for (let i = 1; i < l / 1.1; i++) b.pane(c2, 0.03, 3.6, -l / 2 + i * 1.1, 2.4, 0.012); });
  a.run([-8.1, -13.7], [-8.1, 12.2], (b) => { b.at(-5, 0, 0.3, 0, (q) => q.sides(rect(5, 0.6, 0, -0.3), (f, l, i) => { if (i !== 2) f.grid('steel', l, 0, 1.2, Math.max(1, Math.round(l / 0.9)), 6, { pier: 0.06, sp: 0.08, glass: 'glassW', deep: 0.03 }); }).text('neonW', 'METREON', 0.7, 0, 5.0, 0.06, 0.06)); b.box(c2, 9, 0.12, 1.2, 4, 1.24, 0.6); }); a.box(c2, 6, 1.0, 9, -1.5, H - 0.3, -6).box(c, 5, 0.7, 5, -2, H - 0.3, 8);
}
/** SFJAZZ, 2013: a glass storey under a lattice of pale stone. */
function sfjazz(a) {
  const c = 0xd3d1ca, R = rect(11.1, 7.2); a.block(R, [{ k: 'grid', h: 0.95, pier: 0.08, sp: 0.06, glass: 'glass', mull: 0x5a6062, pitch: 0.9, deep: 0.2, c: 0x8a8f90 }, { k: 'plain', h: 0.12 }, { k: 'grid', h: 0.75, f: 2, pier: 0.4, sp: 0.14, glass: 'glass', pitch: 0.62, deep: 0.08 }, { k: 'plain', h: 0.16 }], { c, para: 0.1 }); a.box(c, 5, 0.6, 4, -1, 2.6, 0); a.run([5.55, 3.6], [5.55, -3.6], (b) => b.text(0x33383a, 'SFJAZZ', 0.5, -1.4, 1.0, 0.03, 0.05)); a.run([-5.55, 3.6], [5.55, 3.6], (b) => b.text(0x33383a, 'SFJAZZ CENTER', 0.34, 2.6, 0.98, 0.03, 0.04));
}

const at = (draw, rotY, stone) => ({ draw, rotY, stone });
export const BLOCKS = {
  hallidie_building: at(hallidie, 0.161, 0xb9b4a6), san_francisco_pacific_exchange_building: at(exchange, 0.15, 0xb9b6ac), old_federal_reserve_bank: at(oldFed, 0.149, 0xc6c2b6), the_ritz_carlton: at(ritz, 0.162, 0xdedacd), mills_building: at(mills, 0.156, 0xc9b896),
  hunter_dulin_building: at(hunterDulin, 0.159, 0xbca98a), four_fifty_sutter_building: at(sutter450, 0.151, 0xb7a496), the_masonic: at(masonic, 0.167, 0xdedbd2), longshoremens_memorial_building: at(longshore, 0.142, 0xcac6bb), the_cannery: at(cannery, 0.164, 0x7f4c3c),
  clock_tower_building: at(clockTower, 0.784, 0xb9ae98), san_francisco_chronicle_building: at(chronicle, 0.779, 0xcfc3a6), steuart_place: at(audiffred, 0.785, 0x7a463c), rincon_annex: at(rincon, 0.774, 0xd2cdbf), hills_brothers_building: at(hillsBros, -0.766, 0x8a5442),
  earl_warren_building: at(supreme, 0.152, 0xc9c6bc), united_nations_building: at(unPlaza, 0.158, 0xc4c0b4), macys: at(macys, 0.163, 0xc9c5b8), neiman_marcus: at(neiman, 0.156, 0xb8aa94), metreon: at(metreon, 0.783, 0xa9adb0), sfjazz_center: at(sfjazz, 0.16, 0xd3d1ca),
};
