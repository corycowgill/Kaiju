// San Francisco's old houses of business and of justice by hand, most of them along Market Street: the Court of Appeals' white granite palace, the
// Southern Pacific's brick over its arcade, the Matson and the Gas and Electric side by side, the Standard Oil tower, the Hearst, the Whitcomb, the
// Furniture Mart's piers, the Masons' and the Odd Fellows' halls. (sfPaint.js draws them; +x the lot's east, +z its south)
import { rect } from './sfPaint.js';
import { shop, band, crown } from './sfBlocks.js';

const PI = Math.PI, FR = 0x3c4644, ROOF = 0x8c8a84, W = { glass: 'glassD', mull: FR, bar: FR };
/** Storeys of windows in a plain wall. */
const floors = (h, f, pitch, o = {}) => ({ k: 'grid', h, f, pitch, pier: 0.46, sp: 0.42, deep: 0.08, ...W, ...o });
const arch = (h, pitch, o = {}) => ({ k: 'arch', h, pitch, w: 0.66, oh: 0.84, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 3, hood: 0.09, deep: 0.14, ...o });
const house = (a, c, w, d, x, z, y, h = 0.7) => { a.box(c, w, h, d, x, y, z); if (!a.lite) a.cyl(0x6c7072, 0.2, 0.2, 0.12, 8, x, y + h, z, { top: 0x2c2e30 }); };

/** The Court of Appeals and Post Office of 1905: white granite, rusticated below, tall pedimented windows above, balustrade and urns, porches on 7th Street. */
function courthouse(a) {
  const c = 0xcbc8be, c2 = 0xb2aea3, j = [0.2, 0xa6a297], lite = a.lite, H = 7.6, q = { glass: 'glassD', frame: FR };
  const R = [[9.4, 7.7], [9.4, 6.2], [10.2, 6.2], [10.2, 3.3], [9.4, 3.3], [9.4, -1.5], [10.2, -1.5], [10.2, -4.3], [9.4, -4.3], [9.4, -5.6], [-9.8, -5.6], [-9.8, -4.6], [-10.5, -4.6], [-10.5, -1.6], [-9.8, -1.6], [-9.8, 3.0], [-10.5, 3.0], [-10.5, 5.8], [-9.8, 5.8], [-9.8, 7.7]];
  const top = (b, l) => { b.entab(c, l, 0, 6.72, 0.78, 0.3, lite ? 0 : 0.24); if (l > 1) b.balustrade(c, l, 0.5, 0, 7.5, -0.05, 0, 1.3); else b.wall(c, l, 7.5, 0.5); if (l > 2 && !lite) for (const s of [-1, 1]) b.ball(c, 0.13, s * (l / 2 - 0.1), 8.2, -0.05, 1, 1.2, 1, 6); };
  a.sides(R, (b, l) => {
    const n = Math.round(l / 1.24), row = (o) => (l < 1 ? [] : b.row(n, l, { ...q, ...o }));
    b.wall(c, l, 0, 2.3, row({ w: 0.62, h: 1.66, y: 0.3, arch: true, mv: 2, mh: 3, hood: 0.14, key: true }), { rust: j, deep: 0.16 }).wall(c, l, 2.3, 1.12, row({ w: 0.48, h: 0.56, y: 0.24 }), { rust: j, deep: 0.12 }).lump(c2, l, 0.16, 0.1, 0, 3.4);
    b.wall(c, l, 3.42, 3.3, row({ w: 0.52, h: 1.72, y: 0.56, mh: 3, hood: 0.09, hoodc: c2, jamb: 0.11, sill: c2 }), { deep: 0.14 }); if (!lite && l > 1) for (const { u } of row({})) b.lump(c2, 0.98, 0.07, 0.17, u, 5.84).face(0xa8a398, [u - 0.47, 5.91, 0.13], [u + 0.47, 5.91, 0.13], [u, 6.2, 0.13]).face(c, [u - 0.47, 5.91, 0.13], [u, 6.2, 0.13], [u, 6.2, 0], [u - 0.47, 5.91, 0]).face(c, [u + 0.47, 5.91, 0.13], [u + 0.47, 5.91, 0], [u, 6.2, 0], [u, 6.2, 0.13]);
    top(b, l);
  });
  a.lid(ROOF, R, 7.5); a.block(rect(16.2, 3.6, 0.25, -7.4), [floors(1.0, 6, 1.0, { c: 0xd4d1c7 }), { k: 'plain', h: 0.5 }], { c: 0xd4d1c7 }); a.block(rect(7, 4.4, 0, 0.4), [{ k: 'plain', h: 0.7 }], { c, y: 7.4, para: 0 }); a.hip('glassW', 6.6, 4, 0.7, 0, 8.1, 0.4, 2.6);
  // the porches at the ends of the front
  for (const s of [-1, 1]) a.at(s * 7.0, 0, 7.7, 0, (p) => p.sides(rect(4.2, 0.55, 0, 0.1), (b, l, i) => {
    if (i === 2) return; if (i) { b.wall(c, l, 0, 6.72); top(b, l); return; }
    b.wall(c, l, 0, 3.42, [{ u: 0, w: 0.9, h: 1.55, y: 0.24, glass: 'glassWarm', frame: 'bronze', mv: 2, mh: 3 }, ...[-1, 1].map((k) => ({ u: k * 1.45, w: 0.44, h: 1.3, y: 0.5, arch: true, ...q, hood: 0.1 }))], { rust: j, deep: 0.2 });
    b.at(0, 2.2, 0.03, 0, (e) => e.archivolt(c, 0.5, 0.2, 0, 0.42, 0.04).pane('glassD', 0.9, 0.42, 0, 0, 0.01).face('glassD', ...Array.from({ length: 9 }, (_, k) => [Math.cos(k * PI / 8) * 0.48, 0.42 + Math.sin(k * PI / 8) * 0.48, 0.012])));
    for (const k of [-1, 1]) b.column(c, 0.12, 1.6, k * 0.66, 0.24, 0.26, 'doric').box(c, 0.36, 0.24, 0.4, k * 0.66, 0, 0.24); b.pediment(c, 1.6, 0.34, 0.4, 0, 1.94, 0.42).steps(c2, 1.0, 0.24, 0.4, 3, 0, 0.42);
    b.lump(c2, l, 0.16, 0.1, 0, 3.4).wall(c, l, 3.42, 3.3, [{ u: 0, w: 0.72, h: 1.9, y: 0.5, ...q, mv: 2, mh: 3, hood: 0.1 }, ...[-1, 1].map((k) => ({ u: k * 1.4, w: 0.44, h: 1.6, y: 0.56, ...q, mh: 3, hood: 0.08 }))], { deep: 0.16 }); for (const k of [-1, 1]) for (const e of [0.62, 1.88]) b.lump(c, 0.24, 3.0, 0.1, k * e, 3.6);
    b.entab(c, l, 0, 6.72, 0.78, 0.3, lite ? 0 : 0.24); b.pediment(c, 4.3, 0.95, 0.55, 0, 7.5, 0.2); if (!lite) for (const k of [-1, 1]) b.box(0x3f5a4c, 0.05, 0.5, 0.05, k * 1.06, 1.3, 0.2).ball('lit', 0.1, k * 1.06, 1.86, 0.2);
  }));
  a.limb(0xd8d8d4, [0, 7.5, 6.8], [0, 11.2, 6.8], 0.05, 0.03, 5); if (!lite) a.at(0, 8.8, 6.8, 0, (b) => b.flag('us', 2.3, 0, 0, 0));
}
/** The Southern Pacific's house of 1916: brown brick over a buff arcade, the railway's name and clock over the porch, an arcade again under the cornice. */
function southernPacific(a) {
  const br = 0x84594a, t = 0xb8ad99, lite = a.lite, R = rect(16.5, 13.55);
  a.block(R, [arch(2.4, 1.65, { c: t, w: 0.74, oh: 0.88, key: true, hood: 0.13, deep: 0.3 }), { ...band(0.22, 0.16, 0.18), c: t }, floors(0.9, 7, 0.75, { sill: t }), { ...band(0.16, 0.12), c: t }, arch(1.75, 1.03, { w: 0.6, c: br, hoodc: t, hood: 0.1, mh: 4 }), { ...band(0.1, 0.06), c: t }], { c: br, para: 0 }); crown(a, R, t, 10.9, 0.5, 0.55, () => true, 0.5); a.lid(ROOF, R, 10.95); house(a, 0xa39a88, 5, 4, 0, 1, 11, 1.1);
  a.run([8.25, -6.78], [-8.25, -6.78], (b) => {
    const e = 16.5 / 10; for (let i = -2; i <= 2; i++) b.column(t, 0.17, 1.55, i * e, 0, 0.12, 'ionic', { n: lite ? 6 : 12 }).box(t, 0.5, 0.2, 0.36, i * e, 1.55, 0.12); for (const s of [-1, 1]) b.box(t, 0.62, 2.42, 0.34, s * 2.5 * e, 0, 0.12);
    b.box(t, 9.4, 0.24, 0.5, 0, 2.42, 0.2); b.balustrade(t, 9.2, 0.42, 0, 2.66, 0.36, 0, 1.6); b.box(t, 4.2, 0.46, 0.16, 0, 2.66, 0.42).text(0x5a5146, 'SOUTHERN PACIFIC COMPANY', 0.2, 0, 2.8, 0.515); b.box(t, 1.0, 0.8, 0.2, 0, 3.1, 0.36).clock(0.34, 0, 3.52, 0.48, t);
    if (!lite) b.flag('us', 3.0, 0, 3.9, 0.3);
  });
}
/** Four storeys of a giant order with an arch in the middle: the foot of the Matson Building and of its neighbour. */
const order = (b, c, l, n, h, lite) => {
  const e = l / n; b.wall(c, l, 0, h, Array.from({ length: n }, (_, i) => i === (n - 1) / 2 ? { u: 0, w: e * 0.78, h: h * 0.93, arch: true, glass: 'glassG', frame: 'bronze', mv: 3, mh: 4, hood: 0.18, key: true } : { u: (i - (n - 1) / 2) * e, w: e * 0.74, h: h * 0.72, y: 0.1, glass: 'glassG', frame: 'bronze', mv: 3, mh: 4 }), { deep: 0.3 });
  for (let i = 1; i < n; i++) b.column(c, 0.17, h * 0.76, (i - n / 2) * e, 0.05, 0.14, 'ionic', { n: lite ? 6 : 12 }).box(c, 0.48, 0.24, 0.4, (i - n / 2) * e, h * 0.76 + 0.05, 0.14); for (const s of [-1, 1]) b.box(c, 0.44, h, 0.24, s * (l / 2 - 0.22), 0, 0.08);
};
/** The Matson Building, 1924: cream terra cotta, a giant order at the street, pairs of arches under the cornice, a little loggia on the roof. */
function matson(a) {
  const c = 0xc6bfb1, lite = a.lite, H = 16.6, f = 11, h = 0.88, y0 = 3.5, R = [[-5.7, -3.0], [-5.7, 0.4], [-0.2, 0.6], [-0.2, 5.9], [2.8, 5.9], [2.85, -3.0]], T = [{ ...band(0.2, 0.14, 0.16) }, floors(h, f, 0.62, { sill: 0xb3ac9e }), band(0.16, 0.12, 0.14), arch(1.55, 0.62, { w: 0.76, hood: 0.05, glass: 'glass', mv: 1, mh: 3, col: { r: 0.05, z: 0.04, kind: 'leaf' } }), band(0.1, 0.06), floors(0.55, 1, 0.62)];
  a.block(R, [floors(y0 / 3, 3, 0.9), ...T], { c, para: 0, sideOf: (i, l) => (Math.abs(l - 8.55) < 0.03 ? null : undefined) }); a.run([2.85, -3.0], [-5.7, -3.0], (b, l) => { order(b, c, l, 5, 2.75, lite); b.wall(c, l, 2.75, y0 - 2.75, b.row(10, l, { w: 0.42, h: 0.5, y: 0.14, glass: 'glassD', frame: FR })); b.front(l, y0, T, { c }); b.text(0x6a6458, 'MATSON BUILDING', 0.15, 0, 3.53, 0.17); });
  crown(a, R, c, 15.75, 0.45, 0.5, () => true, 0.1); a.lid(ROOF, R, 16.1); a.block(rect(3.0, 1.6, -1.4, -1.6), [arch(1.15, 0.75, { hood: 0.05 }), band(0.12, 0.12)], { c, y: 16.1, para: 0 }); a.hip(0x9a6a50, 3.2, 1.8, 0.35, -1.4, 17.37, -1.6, 1.4);
  a.block([[-5.6, 0.4], [-5.6, 5.8], [-0.2, 5.9], [-0.2, 0.7]], [shop({ h: 1.0 }), { k: 'plain', h: 0.3 }], { c });
}
/** The Gas and Electric's house, 1925 (Bakewell and Brown): the same foot, great arches between columns at the top, statues' plinths and an attic behind. */
function gasElectric(a) {
  const c = 0xc3bdb1, lite = a.lite, f = 9, h = 0.86, y0 = 3.5, R = [[-0.8, 3.0], [-0.9, 1.4], [4.7, 1.4], [4.7, -2.2], [-3.8, -2.2], [-3.8, 3.05]], T = [band(0.2, 0.14, 0.16), floors(h, f, 0.6, { sill: 0xb0aa9d }), band(0.2, 0.16, 0.16), arch(2.3, 1.2, { w: 0.68, oh: 0.8, oy: 0.1, glass: 'glass', hood: 0.08, col: { r: 0.1, z: 0.08, kind: 'leaf' }, deep: 0.24, mh: 4 })];
  a.block(R, [floors(y0 / 3, 3, 0.9), ...T], { c, para: 0, sideOf: (i, l) => (Math.abs(l - 8.5) < 0.03 ? null : undefined) }); a.run([4.7, -2.2], [-3.8, -2.2], (b, l) => { order(b, c, l, 5, 2.75, lite); b.wall(c, l, 2.75, y0 - 2.75, b.row(10, l, { w: 0.42, h: 0.5, y: 0.14, glass: 'glassD', frame: FR })); b.front(l, y0, T, { c }); for (let i = 0; i <= 7; i++) b.box(c, 0.24, 0.5, 0.24, (i / 7 - 0.5) * (l - 0.3), 14.35, 0.14).ball(c, 0.13, (i / 7 - 0.5) * (l - 0.3), 14.96, 0.14, 1, 1.3, 1, 6); });
  crown(a, R, c, 13.94, 0.4, 0.44, () => true, 0.16); a.lid(ROOF, R, 14.4); a.block(rect(7.4, 2.7, 0.45, -0.4), [floors(0.85, 2, 0.6), band(0.14, 0.14), { k: 'plain', h: 0.3 }], { c, y: 14.35 }); a.limb(0xd8d8d4, [-2.4, 16, -0.4], [-2.4, 18.6, -0.4], 0.04, 0.02, 5);
}
/** Its annex on Beale Street, twenty years younger: the same stone, plainer. */
function gasAnnex(a) {
  const c = 0xc3bdb1; a.block(rect(8.2, 3.35), [arch(1.9, 1.36, { hood: 0.1 }), floors(0.8, 2, 0.68), band(0.16, 0.1), floors(0.84, 12, 0.68), band(0.16, 0.12), arch(1.7, 0.82, { hood: 0.05, mv: 2 })], { c, para: 0 }); crown(a, rect(8.2, 3.35), c, 15.68, 0.4, 0.4, () => true, 0.5); a.lid(ROOF, rect(8.2, 3.35), 16.1); house(a, c, 3, 1.6, 0, 0, 16.1, 0.8);
  a.block([[4.1, -1.7], [4.1, -6.8], [-1.05, -6.7], [-1.0, -15.2], [-3.95, -15.2], [-4.0, -6.8], [-9.05, -6.8], [-9.1, -1.35], [-7.45, -1.35], [-7.5, 1.65], [-4.12, 1.65], [-4.12, -1.7]], [shop({ h: 1.0, pitch: 1.5 }), floors(0.95, 3, 0.8), { k: 'plain', h: 0.45 }], { c });
}
/** The Standard Oil Building, 1922 (George Kelham): grey-white, rusticated arches at the street, a crown of corbels and columns under a heavy cornice. */
function standardOil(a) {
  const c = 0xcac6ba, lite = a.lite, R = rect(16.85, 8.7, 0.55, 0.05), ru = { rust: [0.24, 0xa9a498] };
  a.block(R, [arch(2.1, 1.7, { ...ru, w: 0.62, oh: 0.86, hood: 0.2, key: true, deep: 0.2 }), { k: 'rect', h: 0.95, w: 0.5, oh: 0.62, oy: 0.18, glass: 'glassD', frame: FR, pitch: 0.85, ...ru }, band(0.24, 0.16, 0.16), floors(0.86, 1, 0.72), band(0.1, 0.06), floors(0.8, 15, 0.72, { pier: 0.52, sp: 0.44, sill: 0xb5b0a3 }), band(0.14, 0.14), arch(0.62, 0.42, { w: 0.62, oh: 0.8, hood: 0.03, mv: 1, mh: 1, glass: 0x8f8a7e }), band(0.16, 0.34)], { c, para: 0 });
  a.block(R, [{ k: 'grid', h: 1.35, pier: 0.34, sp: 0.1, pitch: 0.84, deep: 0.4, ...W }], { c, y: 17.31, para: 0, roof: null }); crown(a, R, c, 18.66, 0.7, 0.72, () => true, 0.4); a.lid(ROOF, R, 18.9);
  house(a, c, 5, 3, 0, 0, 18.9, 1.1); if (!lite) a.limb(0xd8d8d4, [6, 19, -3], [6, 22, -3], 0.04, 0.02, 5);
}
/** The Hearst Building: white glazed terra cotta with bands of colour, Julia Morgan's gilt doorway of 1938 towards Market Street. */
function hearst(a) {
  const c = 0xd6d2c5, g = 'gold', b1 = 0x3f6486, lite = a.lite, R = [[6.1, 4.9], [6.1, -4.75], [-6.4, -4.75], [-8.8, -0.8], [-8.8, 2.1], [-5.3, 2.1], [-5.3, 4.9]];
  a.block(R, [{ k: 'rect', h: 1.35, w: 0.8, oh: 0.84, oy: 0, glass: 'glassD', frame: 'bronze', mv: 3, mh: 3, pitch: 1.5, pil: [0.26, 0.07] }, band(0.16, 0.12, 0.14), floors(0.7, 6, 0.74, { pier: 0.42 }), band(0.1, 0.08), arch(1.0, 0.74, { w: 0.58, hood: 0.06, hoodc: b1, mv: 2 })], { c, para: 0 }); crown(a, R, c, 6.81, 0.44, 0.5, (i, l) => l > 2.5, 0.24); a.lid(ROOF, R, 6.98); house(a, 0xa9a59a, 3, 2, 0, 0, 6.98, 0.7);
  a.sides(R, (b, l) => { if (l < 2.6) return; const n = Math.round(l / 0.74); if (!lite) for (let i = 0; i < n; i++) { const u = (i + 0.5) * l / n - l / 2; b.pane(i % 2 ? b1 : 0x4d7a58, 0.3, 0.12, u, 5.66, 0.02).pane(g, 0.1, 0.12, u + 0.25, 5.66, 0.02).pane(b1, 0.22, 0.2, u, 1.58 - 0.02, 0.13).pane(g, 0.06, 0.2, u + 0.2, 1.56, 0.13); } });
  a.run([6.1, -4.75], [-6.4, -4.75], (b) => { b.box(0xcfc6ae, 2.7, 2.2, 0.16, 0, 0, 0.08); b.wall(0xcfc6ae, 2.7, 0, 2.2, [{ u: 0, w: 1.3, h: 1.7, glass: 'glassWarm', frame: g, mv: 4, mh: 4, bar: 0.04, hood: 0.12, hoodc: g }], { z: 0.17, deep: 0.05 }); for (const s of [-1, 1]) for (const e of [0.86, 1.18]) b.column(c, 0.07, 1.7, s * e, 0.12, 0.28, 'leaf', { cap: g, n: 8 }); b.box(c, 2.9, 0.2, 0.5, 0, 1.86, 0.2).box(g, 2.6, 0.05, 0.46, 0, 2.06, 0.2).archivolt(c, 0.42, 0.14, 0, 2.2, 0.2).text(g, 'HEARST BUILDING', 0.18, 0, 1.9, 0.465); if (!lite) for (const s of [-1, 1]) b.flag('us', 2.0, s * 3.4, 1.7, 0.6); });
}
/** The Whitcomb, 1912, the City Hall for three years after the fire: white, shops between piers, arched windows and dark cornice, its name down the wall. */
function whitcomb(a) {
  const c = 0xd9d6cc, k = 0x47423c, t = 0xb89f6a, lite = a.lite, R = [[-6.1, 6.5], [-6.1, -6.5], [4.5, -6.5], [4.5, -1.7], [6.4, -1.7], [6.4, -3.2], [8.75, -3.2], [8.75, -1.6], [11.1, -1.6], [11.1, 1.1], [8.75, 1.1], [8.75, 3.8], [6.3, 3.8], [6.3, 1.1], [4.55, 1.1], [4.55, 5.8], [-2.5, 5.8], [-2.5, 6.5]];
  a.block(R, [{ k: 'rect', h: 1.45, w: 0.82, oh: 0.88, oy: 0, glass: 'glassD', frame: FR, mv: 5, mh: 3, pitch: 1.45 }, { ...band(0.12, 0.1), c: t }, floors(0.76, 5, 0.74, { pier: 0.5, sp: 0.42 }), { ...band(0.06, 0.05), c: t }, arch(0.92, 0.74, { w: 0.5, oh: 0.72, oy: 0.12, mv: 2, hood: 0.04 })], { c, para: 0 });
  a.sides(R, (b, l) => { if (l > 9) b.entab(k, l, 0, 6.35, 0.4, 0.55, lite ? 0 : 0.3).wall(c, l, 6.75, 0.2); else b.wall(c, l, 6.35, 0.6); }); a.lid(ROOF, R, 6.5); a.at(-5.4, 6.6, 0, -PI / 2, (b) => b.box(c, 4.4, 0.8, 0.5, 0, 0, 0).archivolt(c, 0.5, 0.14, 0, 0.8, 0.26)); house(a, 0xa9a59a, 3, 2, 1, -2, 6.5);
  a.run([-6.1, -6.5], [-6.1, 6.5], (b) => { b.blade('HOTEL WHITCOMB', 0x4a2420, 'neonY', 4.0, 0.42, 1.6, 1.9, 0.1); b.marquee(0x5a2a24, 2.6, 0.8, 0.26, 0, 1.12, { trim: 'gold' }); if (!lite) for (const s of [-1, 1]) b.flag(s < 0 ? 'us' : 'ca', 1.8, s * 2.2, 1.7, 0.6); });
}
/** The Sir Francis Drake, 1928, the Beacon Grand of today: buff brick between piers of stone, stepping back to the room on the twenty-first floor. */
function drake(a) {
  const c = 0xb39a7e, t = 0xcbc1ad, lite = a.lite, R = [[-3.1, -4.2], [-3.1, 4.3], [0.35, 4.3], [0.35, -0.9], [3.9, -0.9], [3.9, -4.2]], g = floors(0.62, 14, 0.62, { pier: 0.5, sp: 0.4 });
  a.block(R, [{ k: 'rect', h: 1.2, c: t, w: 0.74, oh: 0.84, oy: 0, glass: 'glassD', frame: 'bronze', mv: 3, mh: 2, pitch: 1.4 }, { k: 'arch', rise: 'gothic', h: 0.9, c: t, w: 0.6, oh: 0.84, oy: 0.05, glass: 'glassD', frame: FR, mv: 2, mh: 2, pitch: 0.95 }, { ...band(0.14, 0.12), c: t }], { c, para: 0 }); a.block(R, [{ ...g, f: 12 }, { ...band(0.1, 0.06), c: t }, { ...g, f: 1, c: t }], { c, y: 2.24, para: 0 });
  a.sides(R, (b, l) => { const n = Math.max(1, Math.round(l / 1.24)); for (let i = 0; i <= n; i++) b.lump(t, 0.12, 8.1, 0.06, (i / n - 0.5) * (l - 0.12), 2.24).box(t, 0.14, 0.4, 0.14, (i / n - 0.5) * (l - 0.14), 10.34, 0.02); });
  a.block([[-2.7, -3.8], [-2.7, 3.0], [-0.1, 3.0], [-0.1, -1.3], [3.2, -1.3], [3.2, -3.8]], [{ ...g, f: 2 }, { ...band(0.1, 0.08), c: t }], { c, y: 10.4, para: 0.24 }); a.block(rect(4.4, 2.2, 0.1, -2.6), [{ k: 'grid', h: 0.95, pier: 0.12, sp: 0.1, glass: 'glassW', pitch: 0.7, c: t }, { ...band(0.12, 0.12), c: t }], { c, y: 11.65, para: 0.1 }); a.box(c, 2, 0.7, 1.4, 0.2, 12.7, -2.6);
  a.run([-3.1, -4.2], [-3.1, 4.3], (b) => { b.marquee(0xb9a064, 2.6, 0.7, 0.32, 0, 1.0, { board: 0x20242a, word: 'BEACON GRAND', ink: 0xe8d9a8, trim: 'gold' }); b.blade('SIR FRANCIS DRAKE', 0x5c1f1c, 'neonW', 4.6, 0.42, -3.6, 4.2, 0.1); });
}
/** 300 Montgomery, the Bank of America's house from 1941: granite, a giant order of engaged columns along the street. */
function mont300(a) {
  const c = 0xbdb9ae, R = rect(11.4, 16.8, 2, -0.3), lite = a.lite;
  a.block(R, [{ k: 'plain', h: 0.4 }, { k: 'rect', h: 3.0, w: 0.52, oh: 0.88, oy: 0.03, glass: 'glassD', frame: 'bronze', mv: 3, mh: 6, pitch: 1.42, deep: 0.26, col: { r: 0.21, z: 0.03, kind: 'ionic' } }, { k: 'band', h: 0.42, out: 0.24, cor: 0.2 }, floors(0.78, 7, 0.71, { pier: 0.5 }), band(0.16, 0.12), floors(0.82, 1, 0.71)], { c, para: 0 }); crown(a, R, c, 10.26, 0.5, 0.45, () => true, 0.4); a.lid(ROOF, R, 10.5); house(a, c, 6, 5, 2, 0, 10.5, 1.0);
  a.run([-3.7, -8.7], [-3.7, 8.1], (b) => b.box(c, 1.5, 2.2, 0.3, 0, 0, 0.12).pane('glassWarm', 0.9, 1.7, 0, 0.1, 0.29).box('bronze', 1.0, 0.06, 0.06, 0, 1.2, 0.29)); if (!lite) a.at(-4.0, 0, -0.3, -PI / 2, (b) => b.flag('us', 3.0, 1.4, 3.6, 0.2));
}
/** The Pickwick, 1926: buff brick, Gothic piers and pinnacles, the great blade at the corner of Fifth and Mission. */
function pickwick(a) {
  const c = 0xb59a78, t = 0xccc2ac, lite = a.lite, R = rect(7.15, 9.8, 0.1, 0);
  a.block(R, [shop({ h: 1.05, pitch: 1.4, c: t }), { ...band(0.12, 0.1), c: t }, floors(0.78, 7, 0.7), { ...band(0.08, 0.06), c: t }, arch(1.0, 0.7, { arch: 'gothic', rise: 'gothic', w: 0.56, hood: 0.05, hoodc: t, mv: 2 })], { c, para: 0.3 });
  a.sides(R, (b, l) => { const n = Math.round(l / 1.4); for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * (l - 0.16); b.lump(t, 0.16, 6.6, 0.08, u, 1.17); if (!lite) b.box(t, 0.2, 0.46, 0.2, u, 7.7, 0).cyl(t, 0, 0.12, 0.3, 4, u, 8.16, 0); } b.wall(t, l, 7.7, 0.24); });
  a.at(-3.4, 0, 4.85, -PI / 4, (b) => b.blade('PICKWICK HOTEL', 0x23344a, 'neonW', 5.6, 0.66, 0, 2.4, 0.1, { edge: 'gold' })); a.run([-3.47, -4.9], [-3.47, 4.9], (b) => b.marquee(0x2c3a48, 2.0, 0.7, 0.24, 1.2, 0.98, { trim: 'gold' }));
}
/** The Western Furniture Exchange, 1937: tan terra cotta in tall piers with dark spandrels, pylons at the corners, the tower over Market Street. */
function furniture(a) {
  const c = 0xaa9f94, d = 0x6f5344, lite = a.lite, R = [[10.1, -7.3], [-15.0, -7.3], [-14.9, 2.5], [5.0, 2.6], [5.1, 12.2], [10.1, 12.2]], P = 0.95;
  a.block(R, [{ k: 'grid', h: 1.65, pier: 0.2, sp: 0.16, spc: 0x4a5a54, spz: 0.05, glass: 'glassD', mull: 'bronze', bar: 'bronze', mv: 3, pitch: P * 2, deep: 0.18, out: lite ? 0 : 0.06 }, { k: 'plain', h: 0.2 }, { k: 'grid', h: 0.74, f: 8, pier: 0.4, sp: 0.36, spc: d, spz: 0.05, glass: 'glassD', mull: FR, bar: FR, pitch: P, deep: 0.09, out: lite ? 0 : 0.05 }, { k: 'plain', h: 0.7 }], { c, para: 0.24 });
  a.sides(R, (b, l) => { const n = Math.round(l / P); if (!lite) for (let i = 0; i <= n; i++) b.lump(c, 0.2, 0.5, 0.1, (i / n - 0.5) * (l - 0.2), 7.85).box(c, 0.22, 0.2, 0.16, (i / n - 0.5) * (l - 0.2), 8.42, -0.04); });
  for (const [x, z] of [[9.6, -6.8], [-14.5, -6.8], [9.6, 11.7]]) a.block(rect(1.7, 1.7, x, z), [{ k: 'plain', h: 9.2 }, band(0.16, 0.06)], { c, para: 0.1 });
  a.block(rect(4.2, 3.4, -4, -5.75), [{ k: 'grid', h: 1.2, pier: 0.3, sp: 0.2, glass: 'glass', pitch: 0.7, deep: 0.1 }, band(0.14, 0.1), { k: 'plain', h: 0.4 }], { c, y: 8.6 }); a.box(c, 3.0, 0.4, 2.4, -4, 10.2, -5.75).limb(0xd8d8d4, [-4, 10.6, -5.75], [-4, 13.4, -5.75], 0.05, 0.03, 5); if (!lite) a.at(-4, 11.2, -5.75, 0, (b) => b.flag('us', 2.1, 0, 0, 0));
  a.run([10.1, -7.3], [-15, -7.3], (b) => { b.box(c, 3.0, 2.6, 0.24, 1.55, 0, 0.1).pane('glassWarm', 2.0, 1.7, 1.55, 0.05, 0.23).box('bronze', 2.4, 0.12, 0.8, 1.55, 1.8, 0.5); if (!lite) for (let i = 0; i < 7; i++) b.lump(d, 0.08, 0.5, 0.04, 1.55 + (i - 3) * 0.3, 2.0, 0.22); }); house(a, 0x9a8f80, 6, 3, 2, -2.5, 8.6);
}
/** The Masonic Temple of 1913 on Van Ness: a palace out of Tuscany, the halls behind tall arched windows, corbels, a canopied corner (its king is wanted). */
function masonicTemple(a) {
  const c = 0xc9c5b9, t = 0xb5b0a3, lite = a.lite, R = rect(19.15, 7.5);
  a.block(R, [arch(1.6, 1.45, { w: 0.6, oh: 0.86, deep: 0.18 }), band(0.12, 0.08), floors(0.62, 1, 0.72, { pier: 0.54 }), band(0.1, 0.07, 0.12), arch(2.35, 1.2, { w: 0.5, oh: 0.8, oy: 0.08, mv: 2, mh: 4, hood: 0.1, deep: 0.2 }), floors(0.55, 1, 0.6, { pier: 0.6 }), band(0.08, 0.1), arch(0.36, 0.36, { w: 0.6, oh: 0.8, hood: 0, frame: undefined, glass: t }), band(0.14, 0.3)], { c, para: 0 });
  crown(a, R, c, 5.92, 0.3, 0.34, () => true, 0.1); a.lid(ROOF, R, 6.1); a.hip(0x93604a, 18.6, 6.9, 0.7, 0, 6.12, 0, 12);
  a.at(9.55, 0, 3.75, PI / 4, (b) => { b.box(t, 0.5, 0.36, 0.5, 0, 2.5, 0.12).cyl(t, 0.25, 0.05, 0.4, 8, 0, 2.1, 0.12); for (const s of [-1, 1]) b.column(c, 0.05, 1.2, s * 0.24, 2.86, 0.3, 'leaf', { n: 6 }); b.box(c, 0.62, 0.12, 0.5, 0, 4.06, 0.12).cyl(c, 0, 0.3, 0.9, 4, 0, 4.18, 0.14); });
  a.run([9.58, 3.75], [9.58, -3.75], (b) => b.box(t, 1.6, 2.0, 0.2, 0, 0, 0.08).pane('glassWarm', 0.9, 1.5, 0, 0.06, 0.19).archivolt(c, 0.5, 0.12, 0, 1.5, 0.2));
}
/** The Odd Fellows' house at Seventh and Market, 1909: shops, offices, the lodge halls' tall windows on top. */
function oddFellows(a) {
  const c = 0xa98a70, t = 0xcbc0aa, lite = a.lite, R = [[3.8, 3.9], [3.8, -4.6], [-3.1, -4.6], [-3.1, 5.25], [-0.5, 5.3], [-0.5, 3.9]];
  a.block(R, [shop({ h: 1.1, pitch: 1.4, c: t }), { ...band(0.14, 0.12), c: t }, floors(0.95, 3, 0.7), { ...band(0.12, 0.1), c: t }, arch(2.1, 1.4, { w: 0.62, oh: 0.86, oy: 0.06, hood: 0.12, hoodc: t, mv: 3, mh: 4, pil: [0.2, 0.08], pc: t }), floors(0.85, 1, 0.7)], { c, para: 0 }); crown(a, R, t, 7.16, 0.5, 0.5, (i, l) => l > 6, 0.5); a.lid(ROOF, R, 7.6); house(a, 0xa39a88, 2.4, 2, 0, 0, 7.6);
  a.run([3.8, -4.6], [-3.1, -4.6], (b) => { b.box(t, 2.4, 0.9, 0.2, 0, 7.66, -0.12).text(0x5a4a38, 'I.O.O.F.', 0.42, 0, 7.86, 0.0, 0.03); if (!lite) b.flag('us', 1.8, 0, 8.5, -0.1); });
}
/** The Army and Navy Y.M.C.A. of 1926 on the Embarcadero: red brick with stone trim, arches below, a loggia under the tiles. */
function ymca(a) {
  const c = 0x8a5644, t = 0xc7bca6, lite = a.lite, R = [[0.1, 1.6], [-3.1, 1.6], [-3.2, 8.9], [-2.4, 9.7], [0.7, 9.4], [1.6, 8.2], [4.1, 1.5], [5.4, 1.5], [5.4, -6.9], [3.3, -6.9], [3.3, -6.0], [1.15, -6.05], [1.15, -6.9], [-3.2, -6.9], [-3.2, -1.2], [0.1, -1.1]];
  a.block(R, [arch(1.35, 1.3, { c: t, w: 0.6, hood: 0.09 }), { ...band(0.1, 0.08), c: t }, floors(0.68, 5, 0.66, { sill: t }), { ...band(0.08, 0.06), c: t }, arch(0.72, 0.66, { w: 0.56, hood: 0.05, hoodc: t, mv: 2 })], { c, para: 0 }); a.sides(R, (b, l) => { b.entab(t, l, 0, 5.65, 0.22, 0.24, lite || l < 2 ? 0 : 0.2).wall(c, l, 5.87, 0.2); if (l > 3) b.face(0x9a5f48, [-l / 2, 5.88, 0.3], [l / 2, 5.88, 0.3], [l / 2, 6.35, -0.35], [-l / 2, 6.35, -0.35]).face(0x9a5f48, [l / 2, 5.88, -0.36], [-l / 2, 5.88, -0.36], [-l / 2, 6.35, -0.36], [l / 2, 6.35, -0.36]); }); a.lid(ROOF, R, 5.86);
  a.run([5.4, 1.5], [5.4, -6.9], (b) => { b.box(t, 1.9, 1.9, 0.18, 0, 0, 0.06).pane('glassWarm', 1.0, 1.3, 0, 0.06, 0.16).archivolt(t, 0.5, 0.16, 0, 1.3, 0.2); b.text('gold', 'YMCA', 0.4, 0, 1.94, 0.1, 0.04); });
}
/** 1000 Van Ness: Don Lee's palace for Cadillacs of 1921 at the corner, bears over its door, the plain new house behind it. */
function donLee(a) {
  const c = 0xbab2a6, t = 0xcdc7bb, lite = a.lite, R = rect(8.6, 7.2, -7.35, 0);
  a.block(R, [{ k: 'arch', h: 1.75, w: 0.74, oh: 0.88, oy: 0, glass: 'glass', frame: FR, mv: 4, mh: 3, hood: 0.1, hoodc: t, pitch: 1.75, deep: 0.16 }, { ...band(0.14, 0.12, 0.14), c: t }, floors(0.8, 2, 0.86, { pier: 0.4 }), { ...band(0.1, 0.08), c: t }], { c, para: 0 }); crown(a, R, t, 3.59, 0.4, 0.42, (i) => i !== 1, 0.3); a.lid(ROOF, R, 3.9);
  a.run([-11.65, -3.6], [-11.65, 3.6], (b) => { b.box(t, 2.4, 3.5, 0.3, 0, 0, 0.12).pane('glassWarm', 1.1, 1.7, 0, 0.05, 0.28); for (const s of [-1, 1]) { b.column(t, 0.11, 1.75, s * 0.78, 0.1, 0.42, 'leaf', { n: 8 }).box(t, 0.36, 0.1, 0.36, s * 0.78, 0, 0.42).box(t, 0.4, 0.22, 0.4, s * 0.78, 1.86, 0.4); if (!lite) b.ball(t, 0.16, s * 0.78, 2.24, 0.4, 1, 1.3, 1, 6).limb(t, [s * 0.5, 2.7, 0.3], [s * 0.2, 3.1, 0.3], 0.06, 0.04, 5); } b.box(t, 2.1, 0.16, 0.4, 0, 2.08, 0.32).ball(t, 0.34, 0, 2.74, 0.28, 1, 1.15, 0.35, 10); b.pediment(t, 2.4, 0.5, 0.3, 0, 3.5, 0.2); });
  a.block(rect(14.7, 7.2, 4.3, 0), [shop({ h: 1.0, pitch: 1.5 }), floors(0.66, 9, 0.84, { pier: 0.36, sp: 0.36, glass: 'glass' }), { k: 'plain', h: 0.46 }], { c: 0xc6bfae, para: 0.24 }); house(a, 0xa9a59a, 4, 2, 5, 0, 7.2);
}

const at = (draw, rotY, stone, o = {}) => ({ draw, rotY, stone, ...o });
export const MARKET = {
  us_court_of_appeals_9_circuit: at(courthouse, -0.769, 0xcbc8be), southern_pacific_building: at(southernPacific, 0.779, 0x84594a), matson_building: at(matson, 0.777, 0xc6bfb1), pacific_gas_and_electric_company_general: at(gasElectric, 0.777, 0xc3bdb1), pacific_gas_and_electric_company_general_b153: at(gasAnnex, -0.782, 0xc3bdb1),
  '225_bush_street': at(standardOil, 0.155, 0xcac6ba), hearst_building: at(hearst, 0.779, 0xd6d2c5), hotel_whitcomb: at(whitcomb, -0.783, 0xd9d6cc, { h: 7.0 }), beacon_grand: at(drake, 0.157, 0xb39a7e), block_b1662: at(mont300, 0.16, 0xbdb9ae), block_b2469: at(pickwick, 0.782, 0xb59a78),
  market_square: at(furniture, 0.775, 0xaa9f94), new_conservatory_theatre_center: at(masonicTemple, 0.154, 0xc9c5b9), odd_fellows_temple: at(oddFellows, 0.782, 0xa98a70), army_and_navy_y_m_c_a_building: at(ymca, 0.782, 0x8a5644), block_b2302: at(donLee, 0.158, 0xbab2a6),
};
