// San Francisco's landmarks between Market Street and Nob Hill, by hand: the Flood Building, the Emporium, the Palace, SFMOMA, the
// Fairmont, the Pacific-Union Club, the cable car barn. (sfPaint.js draws them, sf.js puts them down: +x the lot's east, +z its south)
import { rect, grow } from './sfPaint.js';

const V = Math.PI / 2, FR = 0x3f4648;
/** n sectors of a round tower, r out, only those whose middle lies between a0 and a1 (0: south, + east). */
export const sector = (a, x, z, r, n, a0, a1, fn) => { const w = 2 * r * Math.tan(Math.PI / n); for (let i = 0; i < n; i++) { let t = i * Math.PI * 2 / n; if (t > Math.PI + 1e-6) t -= Math.PI * 2; if (t >= a0 - 1e-6 && t <= a1 + 1e-6) a.at(x, 0, z, t, (b) => b.at(0, 0, r, 0, (c) => fn(c, w + 0.004, i))); } };

// ---- the Flood Building, 1904: twelve storeys of grey sandstone in a wedge between Powell and Market, a round tower at the point
function flood(a) {
  const lite = a.lite, c = 0xb7b3a4, c2 = 0xa8a495, G = { glass: 'glass', mull: FR, bar: FR };
  const R = [[-5.3, -8.2], [-5.3, 6.3], [-3.1, 7.6], [5.4, 1.9], [3.0, -1.1], [3.1, -8.2]];
  const S = (w) => [{ k: 'rect', h: 0.95, w: 0.84, oh: 0.76, oy: 0.1, glass: 'glassD', frame: 0x2c3230, mv: 3, mh: 1 }, { k: 'arch', h: 0.85, w: 0.62, oh: 0.72, oy: 0.1, frame: FR, hood: 0.05, key: true, glass: 'glass' }, { k: 'band', h: 0.1, out: 0.12 }, { k: 'grid', h: 0.7, f: 2, pier: 0.42, sp: 0.4, spc: c2, ...G, pitch: 0.6 }, { k: 'band', h: 0.12, out: 0.16, cor: 0.2 },
    { k: 'grid', h: 0.74, f: 2, pier: 0.46, sp: 0.34, ...G, col: { r: 0.075, kind: 'leaf', z: 0.0 }, every: w ? 1 : 2, pitch: 0.6 }, { k: 'band', h: 0.1, out: 0.14 }, { k: 'grid', h: 0.7, f: 3, pier: 0.44, sp: 0.38, ...G, sill: c2, pitch: 0.6 }, { k: 'band', h: 0.1, out: 0.14, cor: 0.2 }, { k: 'grid', h: 0.7, pier: 0.44, sp: 0.4, ...G, pitch: 0.6 }, { k: 'arch', h: 0.8, w: 0.5, oh: 0.72, oy: 0.12, frame: FR, hood: 0.05, pitch: 0.6 }];
  a.sides(R, (b, l, i) => { if (i === 1) return; const y = b.front(l, 0, S(0), { c, pitch: 1.2 }); b.entab(c, l, 0, y, 0.42, 0.42, lite ? 0 : 0.24).wall(c, l, y + 0.42, 0.2, []); });
  const top = 8.98; a.lid(0x8e8d86, R, top + 0.42); a.box(c2, 2.4, 0.5, 3, -1.5, top + 0.42, -4);
  // the tower: a storey more, arches and a parapet
  sector(a, -3.8, 6.5, 1.66, 16, -2.0, 1.25, (b, w) => { const y = b.front(w, 0, [...S(1), { k: 'band', h: 0.16, out: 0.22, cor: 0.2 }, { k: 'arch', h: 0.95, n: 1, w: 0.5, oh: 0.72, oy: 0.12, frame: FR, hood: 0.06, key: true }].map((g) => ({ ...g, n: 1 })), { c, ends: 0.7 }); b.entab(c, w + 0.02, 0, y, 0.36, 0.34, lite ? 0 : 0.2).wall(c, w, y + 0.36, 0.34, []); });
  a.cyl(c, 1.6, 1.6, 1.1, 16, -3.8, 9.3, 6.5, { open: 1 }); a.disc(0x8e8d86, 1.6, 16, -3.8, 10.42, 6.5);
  a.flag('us', 1.7, -3.8, 10.42, 6.5, 0.9, 1.3);
}

// ---- the Emporium (the San Francisco Centre): the sandstone front of 1896 on Market, giant columns over an arcade, the glass dome on
// the roof, the granite block of 1988 at the 5th Street corner, glass toward Mission
function emporium(a) {
  const lite = a.lite, c = 0xc6c1b2, c2 = 0xb3ad9d, g = 0xaeb0ae, g2 = 0x8b8e8d, H = 6.2;
  a.at(6.95, 0, -16.7, Math.PI, (d) => { // (x to the viewer's right: toward 5th Street)
    const w = 16.7, mid = 7.4, e = (w - mid) / 2, W = { glass: 'glass', frame: FR };
    for (const s of [-1, 1]) d.at(s * (w - e) / 2, 0, 0, 0, (f) => { f.front(e, 0, [{ k: 'rect', h: 1.0, n: 3, w: 0.8, oh: 0.8, oy: 0.06, glass: 'glassD', frame: 0x2c3230, mv: 3, mh: 1 }, { k: 'band', h: 0.1, out: 0.1 }, { k: 'arch', h: 1.5, n: 3, w: 0.66, oh: 0.82, oy: 0.06, ...W, mv: 3, mh: 4, hood: 0.08, key: true, pil: [0.22, 0.09] }, { k: 'band', h: 0.16, out: 0.14, cor: 0.2 }, { k: 'rect', h: 0.85, n: 6, w: 0.46, oh: 0.6, oy: 0.2, ...W, sill: true, hood: 1 }, { k: 'rect', h: 0.8, n: 6, w: 0.46, oh: 0.56, oy: 0.2, ...W, sill: true }, { k: 'band', h: 0.12, out: 0.16 }, { k: 'rect', h: 0.72, n: 6, w: 0.42, oh: 0.5, oy: 0.24, ...W }], { c }); f.entab(c, e, 0, 5.25, 0.42, 0.4, lite ? 0 : 0.22).wall(c, e, 5.67, H - 5.67, []); });
    d.at(0, 0, 0.3, 0, (f) => {
      for (const s of [-1, 1]) f.jamb(c, s * mid / 2, -0.3, 0, 0, H, s);
      f.wall(c, mid, 0, 1.55, [{ u: 0, w: 1.9, h: 1.45, arch: 0.7, glass: 'glassWarm', frame: 'bronze', mv: 6, mh: 3, hood: 0.12, key: true }, { u: -2.4, w: 1.4, h: 1.0, ...W, glass: 'glassD', mv: 3 }, { u: 2.4, w: 1.4, h: 1.0, ...W, glass: 'glassD', mv: 3 }], { deep: 0.4, rust: [0.24, c2] }).lump(c, mid + 0.2, 0.16, 0.24, 0, 1.55);
      f.face(c, [-mid / 2, 1.71, 0], [mid / 2, 1.71, 0], [mid / 2, 1.71, -0.42], [-mid / 2, 1.71, -0.42]);
      f.at(0, 0, -0.42, 0, (q) => q.wall(c, mid, 1.71, 1.75, q.row(5, mid, { w: 0.86, h: 1.5, y: 0.12, arch: true, ...W, mv: 3, mh: 5, hood: 0.07 }), { deep: 0.16 }).wall(c, mid, 3.46, 1.2, q.row(5, mid, { w: 0.7, h: 0.8, y: 0.2, ...W, mv: 2 }), { deep: 0.12 }));
      for (let i = 0; i <= 5; i++) { const u = (i - 2.5) * mid / 5; for (const k of i === 0 || i === 5 ? [0] : [-0.16, 0.16]) f.box(c, 0.34, 0.3, 0.34, u * 0.97 + k, 1.71, -0.18).column(c, 0.13, 2.6, u * 0.97 + k, 2.01, -0.18, 'leaf', { n: 12 }); }
      f.box(c, mid, 0.5, 0.5, 0, 4.6, -0.25).entab(c, mid, 0, 4.98, 0.42, 0.42, lite ? 0 : 0.22).wall(c, mid, 5.4, 0.8, []).text(c2, 'THE EMPORIUM', 0.24, 0, 5.66, 0.012, 0.02);
      f.at(0, H, 0, 0, (q) => { q.archivolt(c, 0.85, 0.16, 0, 0, 0.06).face(c, ...Array.from({ length: 11 }, (_, i) => { const t = Math.PI * i / 10; return [Math.cos(t) * 0.86, Math.sin(t) * 0.86, 0]; })).face(c2, ...Array.from({ length: 11 }, (_, i) => { const t = Math.PI * (10 - i) / 10; return [Math.cos(t) * 1.0, Math.sin(t) * 1.0, -0.1]; })); q.clock(0.42, 0, 0.42, 0.03); for (const s of [-1, 1]) q.lathe(c, [[0.16, 0], [0.24, 0.2], [0.1, 0.44], [0, 0.6]], 8, s * 1.7, 0, -0.2); });
      f.flag('us', 1.8, -2.6, H, -0.4, 0.4, 1.2).flag('ca', 1.8, 2.6, H, -0.4, 0.4, 1.2);
    });
  });
  // its other sides, and the mall behind
  const mall = [{ k: 'grid', h: 1.1, pier: 0.16, sp: 0.2, glass: 'glassD', pitch: 1.4 }, { k: 'band', h: 0.12, out: 0.2 }, { k: 'grid', h: 1.0, f: 4, pier: 0.2, sp: 0.36, glass: 'glass', pitch: 1.0, mull: FR }, { k: 'plain', h: H - 5.22 }], side = [{ k: 'grid', h: 1.24, f: 4, pier: 0.5, sp: 0.5, pitch: 1.3, glass: 'glass' }, { k: 'plain', h: H - 4.96 }];
  const R = [[-1.4, -16.7], [-1.4, -0.1], [-7.2, -0.1], [-7.2, 7.4], [-8.0, 7.4], [-8.0, 16.7], [18.2, 16.7], [18.2, 7.5], [15.3, 7.5], [15.3, -16.7]];
  a.block(R, side, { c: 0xb0aca2, roof: 0x96948d, sideOf: (i) => (i === 9 ? null : i === 5 ? mall : undefined) });
  if (!lite) { a.box(0x8d9294, 5, 0.7, 3, 11, H - 0.18, 3.5).box(0x8d9294, 4, 0.5, 4, 2, H - 0.18, 12); a.gable('glassG', 3, 0.8, 9, 6.9, H - 0.18, 6, 0, 0xc9cac6); }
  // the block of 1988: polished granite, a glazed bay up the corner, arches at the top
  a.block([[-18.2, -16.7], [-18.2, -0.1], [-1.4, -0.1], [-1.4, -16.7]], [{ k: 'rect', h: 1.1, pitch: 1.9, w: 0.74, oh: 0.8, oy: 0.04, glass: 'glassD', frame: 0x3a4040, mv: 4, mh: 1 }, { k: 'band', h: 0.14, out: 0.12, c: g2 }, { k: 'grid', h: 0.86, f: 2, pier: 0.34, sp: 0.34, mull: FR, pitch: 0.95 }, { k: 'band', h: 0.1, out: 0.08, c: g2 }, { k: 'grid', h: 0.86, f: 3, pier: 0.34, sp: 0.34, mull: FR, pitch: 0.95 }, { k: 'band', h: 0.1, out: 0.08, c: g2 }, { k: 'arch', h: 1.2, pitch: 1.9, w: 0.7, oh: 0.84, oy: 0.08, frame: FR, mv: 4, mh: 4, hood: 0.08 }, { k: 'band', h: 0.22, out: 0.2 }], { c: g, trim: g, roof: 0x96948d });
  a.cyl('glass', 1.55, 1.55, 7.3, lite ? 8 : 16, -16.9, 0.4, -15.4, { top: g2 }); for (let i = 0; i < 8; i++) a.cyl(g, 1.62, 1.62, 0.26, lite ? 8 : 16, -16.9, 0.3 + i * 0.98, -15.4); a.cyl(g2, 1.0, 1.3, 0.5, 12, -16.9, 7.7, -15.4);
  // the dome: a drum of round windows, eight broad ribs, panes between
  const x = 6.9, z = -6.4, n = lite ? 16 : 32; a.cyl(c2, 3.5, 3.5, 0.5, n, x, H - 0.18, z); a.lathe(c, [[3.15, 0], [3.15, 0.75], [3.35, 0.8], [3.35, 0.95], [3.1, 0.98]], n, x, H + 0.3, z);
  sector(a, x, z, 3.13, 16, -4, 4, (b, w) => b.lump(FR, w * 0.62, 0.42, 0.05, 0, H + 0.48).pane('glass', w * 0.54, 0.34, 0, H + 0.52, 0.06));
  const D = Array.from({ length: 7 }, (_, i) => { const t = i / 6 * 1.32; return [Math.cos(t) * 3.05, Math.sin(t) * 2.3]; }); a.lathe('glassW', D, n, x, H + 1.28, z); a.ribs(0x6f7b78, D, 8, 0.42, 0.05, x, H + 1.28, z); a.ribs(0xd8d6cc, D, lite ? 8 : 24, 0.06, 0.03, x, H + 1.28, z, 0.131);
  for (let i = 1; i < 6; i++) a.lathe(0xd8d6cc, [[D[i][0] + 0.03, D[i][1] - 0.03], [D[i][0] + 0.03, D[i][1] + 0.03]], n, x, H + 1.28, z); a.cyl('glassW', 0.62, 0.74, 0.3, 12, x, H + 1.28 + D[6][1] - 0.04, z, { top: 0x6f7b78 });
}

// ---- the Palace Hotel, 1909: buff brick over an arcade of terra cotta, arches under the great cornice; the Garden Court's glass roof
// at the bottom of the court in the middle. Market Street west, New Montgomery north
function palace(a) {
  const lite = a.lite, br = 0xcdb48a, t = 0xd6cfc0, t2 = 0xbdb6a6, R = rect(20.5, 15.8), y0 = 6.18;
  const S = [{ k: 'arch', h: 1.35, c: t, pitch: 1.36, w: 0.66, oh: 0.8, oy: 0.04, glass: 'glassWarm', frame: 'bronze', mv: 3, mh: 4, hood: 0.08, key: true, rust: [0.2, t2], deep: 0.2 }, { k: 'band', h: 0.14, out: 0.14, c: t }, { k: 'rect', h: 0.72, c: t, pitch: 0.68, w: 0.44, oh: 0.6, oy: 0.18, frame: FR, sill: true }, { k: 'band', h: 0.12, out: 0.12, c: t, cor: 0.16 }, { k: 'grid', h: 0.7, f: 4, pitch: 0.68, pier: 0.5, sp: 0.42, deep: 0.08, sill: t, mull: FR, bar: FR }, { k: 'band', h: 0.1, out: 0.1, c: t }, { k: 'arch', h: 0.95, c: br, pitch: 1.36, w: 0.6, oh: 0.78, oy: 0.1, frame: FR, mv: 4, mh: 3, hood: 0.07, hoodc: t, key: t, pil: [0.16, 0.06], pc: t }];
  a.sides(R, (b, l, i) => { b.front(l, 0, S, { c: br }); b.entab(t, l, 0, y0, 0.46, 0.5, lite ? 0 : 0.22).wall(br, l, y0 + 0.46, 0.66, b.row(Math.round(l / 0.68), l, { w: 0.3, h: 0.36, y: 0.14, glass: 'glass' })).lump(t, l, 0.08, 0.06, 0, y0 + 1.12);
    if (i === 2 || i === 3) { const w = 3.6; b.box(0x3b3a36, w, 0.14, 1.0, 0, 1.18, 0.55).box('gold', w + 0.04, 0.04, 1.04, 0, 1.3, 0.55); b.text('gold', 'PALACE HOTEL', 0.13, 0, 1.185, 1.056, 0.01); for (const s of [-1, 1]) b.limb('bronze', [s * w * 0.4, 1.34, 1.0], [s * w * 0.4, 1.8, 0.02], 0.016, 0.016, 4); if (!lite) for (let k = 0; k < 5; k++) b.flag(k % 2 ? 'ca' : 'us', 0.9, (k - 2) * 0.9, 1.33, 0.7, 0.3, 0.75); } });
  const top = y0 + 1.1, c0 = rect(8.2, 6.4); // (the roof round the court)
  for (const [x0, x1, z0, z1] of [[-10.25, 10.25, -7.9, -3.2], [-10.25, 10.25, 3.2, 7.9], [-10.25, -4.1, -3.2, 3.2], [4.1, 10.25, -3.2, 3.2]]) a.face(0x928f87, [x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]);
  a.court(c0, (b, l) => b.front(l, 1.9, [{ k: 'grid', h: (top - 1.9) / 7, f: 7, pitch: 0.8, pier: 0.5, sp: 0.42 }], { c: 0xcfc6b4 }));
  a.vault('glassW', 7.4, 6.0, 1.1, 0, 1.97, 0, lite ? 5 : 10, 0xe6dfcc); a.face(0xcfc6b4, [-4.1, 1.95, 3.2], [4.1, 1.95, 3.2], [4.1, 1.95, -3.2], [-4.1, 1.95, -3.2]); if (!lite) for (let i = 0; i < 9; i++) a.vault(0xb89a50, 0.07, 6.06, 1.13, -3.4 + i * 0.85, 1.97, 0, 10, null);
  for (const x of [-7, 7]) a.box(br, 2.0, 0.7, 2.4, x, top, 0).box(t, 2.1, 0.08, 2.5, x, top + 0.7, 0);
  a.flag('us', 1.9, -8.8, top, -6.6, 0.8, 1.3).flag('ca', 1.9, -8.8, top, 6.6, 0.8, 1.3);
}

// ---- the cable car barn and powerhouse, 1887 and 1907: brick, tall round-headed windows upstairs, a parapet, the stack at the back.
// Mason Street east, Washington Street south
function cableBarn(a) {
  const br = 0x8e5646, b2 = 0x744236, lite = a.lite, R = [[-5.05, -0.7], [-5.05, 8.35], [6.3, 8.35], [6.3, -2.65], [-2.4, -2.65], [-2.4, -3.55], [-3.9, -3.55], [-3.9, -8.4], [-6.3, -8.4], [-6.3, -0.7]];
  a.sides(R, (b, l, i) => {
    const n = Math.max(1, Math.round(l / 1.5));
    b.wall(br, l, 0, 1.0, b.row(n, l, { w: Math.min(0.62, l * 0.5), h: 0.66, y: 0.1, glass: 'glassD', frame: 0xc9c2b2, mv: 3 }), { deep: 0.12 }).lump(b2, l + 0.1, 0.07, 0.06, 0, 1.0).lump(b2, l + 0.1, 0.05, 0.04, 0, 1.2);
    b.wall(br, l, 1.0, 1.65, b.row(n, l, { w: Math.min(0.68, l * 0.5), h: 1.16, y: 0.3, arch: true, glass: 'glass', frame: 0xcac4b6, mv: 3, mh: 4, bar: 0.026, hood: 0.09, hoodc: b2, sill: 0xb9ab95 }), { deep: 0.13 });
    if (l > 3 && !lite) { const m = Math.round(l / 0.26); for (let k = 0; k < m; k++) b.lump(b2, 0.12, 0.12, 0.07, -l / 2 + (k + 0.5) * l / m, 2.6); } // (the corbels)
    b.lump(b2, l + 0.12, 0.08, 0.1, 0, 2.72).wall(br, l, 2.65, 0.45, []).lump(0xb9ab95, l + 0.06, 0.05, 0.05, 0, 3.05);
    if (i === 1 || i === 2) b.text(b2, 'FERRIES & CLIFF HOUSE RAILWAY CO 1887', 0.15, 0, 2.85, 0.01, 0.02);
    if (i === 1) { b.lump(0x2e4a3c, 1.5, 0.86, 0.05, -0.8, 0.0).lump(0x2e4a3c, 1.3, 0.78, 0.05, 2.1, 0); b.text('gold', 'CABLE CAR MUSEUM', 0.12, 2.1, 0.83, 0.03, 0.02); }
  });
  a.court(grow(R, -0.12), (b, l) => b.wall(b2, l, 2.7, 0.4, [])); a.lid(0x7c7a76, R, 2.72); // the roof: tar, and a long monitor of glass
  a.gable(0x8a8984, 3.4, 0.6, 9.0, 0.6, 2.74, 2.9, 0, br); a.box(b2, 1.2, 0.5, 7.4, 0.6, 3.1, 2.9).gable('glassG', 1.3, 0.3, 7.5, 0.6, 3.6, 2.9, 0, b2); a.gable(0x8a8984, 2.0, 0.4, 4.4, -5.1, 2.74, -5.9, 0, br);
  a.box(br, 1.7, 3.5, 1.7, 5.2, 0, -1.6); a.prism(br, rect(1.7, 1.7, 5.2, -1.6), 3.5, 0.7, { up: rect(1.1, 1.1, 5.2, -1.6) }); a.lathe(br, [[0.62, 3.9], [0.54, 6.2], [0.62, 6.24], [0.62, 6.5], [0.5, 6.52]], lite ? 8 : 16, 5.2, 0, -1.6).disc(0x201c1a, 0.5, lite ? 8 : 16, 5.2, 6.5, -1.6); a.cyl(b2, 0.6, 0.6, 0.1, 16, 5.2, 5.7, -1.6);
}

// ---- the Fairmont, 1907: white terra cotta on grey granite, a colonnade of giant columns over the porch on Mason Street (west), the
// tower of 1961 behind with the lift that ran up its outside
function fairmont(a) {
  const lite = a.lite, c = 0xe4ddcd, c2 = 0xd2cab8, g = 0xb3b0a8, gd = 0x8f8c85, W = { frame: FR, glass: 'glass', sill: true };
  const S = (n) => [{ k: 'rect', h: 0.95, c: g, n, w: 0.42, oh: 0.62, oy: 0.16, ...W, rust: [0.19, gd] }, { k: 'band', h: 0.1, out: 0.1, c: g }, { k: 'rect', h: 0.86, n, w: 0.36, oh: 0.6, oy: 0.2, ...W, rust: [0.29, c2] }, { k: 'rect', h: 0.86, n, w: 0.36, oh: 0.62, oy: 0.2, ...W, hood: 'ped', rust: [0.43, c2] }, { k: 'band', h: 0.1, out: 0.1 }, { k: 'rect', h: 0.86, f: 2, n, w: 0.36, oh: 0.6, oy: 0.2, ...W, hood: 1 }, { k: 'band', h: 0.08, out: 0.08 }, { k: 'rect', h: 0.8, n, w: 0.36, oh: 0.56, oy: 0.2, ...W }], y = 5.47;
  const R = [[-10.5, -8.4], [-10.5, 8.4], [11.7, 8.4], [11.7, -4.4], [3.6, -4.4], [3.6, -8.4]];
  const crown = (b, l) => { b.entab(c, l, 0, y, 0.44, 0.5, lite ? 0 : 0.22).wall(c, l, y + 0.44, 0.12, []); if (!lite) { const m = Math.round(l / 0.32); for (let k = 0; k < m; k++) b.lump(c, 0.12, 0.08, 0.05, -l / 2 + (k + 0.5) * l / m, y + 0.44, 0.48); } };
  a.sides(R, (b, l, i) => {
    if (i !== 0) { b.front(l, 0, S(Math.round(l / 1.0)), { c }); crown(b, l); return; }
    // Mason Street: pavilions at the ends, the middle with its columns, the porch
    const mid = 7.2, e = (l - mid) / 2;
    for (const s of [-1, 1]) b.at(s * (l - e) / 2, 0, 0, 0, (d) => { d.front(e, 0, S(5), { c }); crown(d, e); });
    b.at(0, 0, 0.45, 0, (d) => {
      const y0 = 2.01, T = [-2.46, -1.23, 0, 1.23, 2.46]; for (const s of [-1, 1]) d.jamb(c, s * mid / 2, -0.45, 0, 0, y + 0.56, s);
      d.front(mid, 0, S(7).slice(0, 3), { c }); d.lump(c, mid, 0.1, 0.1, 0, y0 - 0.1);
      d.face(c, [-mid / 2, y0, 0], [mid / 2, y0, 0], [mid / 2, y0, -0.16], [-mid / 2, y0, -0.16]);
      d.at(0, 0, -0.16, 0, (f) => f.wall(c, mid, y0 - 0.1, 1.06, T.map((u) => ({ u, w: 0.42, h: 0.58, y: 0.32, ...W, hood: 'ped' }))).wall(c, mid, y0 + 0.96, 1.0, T.map((u) => ({ u, w: 0.42, h: 0.6, y: 0.2, ...W }))).wall(c, mid, y0 + 1.96, y - y0 - 1.96, T.map((u) => ({ u, w: 0.42, h: 0.56, y: 0.24, ...W }))));
      for (const u of [-3.35, -3.05, -1.85, -0.62, 0.62, 1.85, 3.05, 3.35]) d.lump(c, 0.34, 0.24, 0.32, u, y0, -0.16).column(c, 0.135, y - y0 - 0.24, u, y0 + 0.24, -0.02, 'leaf', { half: true, n: 12 });
      crown(d, mid);
      // the porch of grey granite, its awning, the flags over it
      d.at(0, 0, 1.55, 0, (p) => {
        const w = 5.4, h = 1.75; p.wall(g, w, 0, h, [{ u: 0, w: 1.3, h: 1.35, arch: true, glass: 'glassWarm', frame: 'bronze', mv: 4, mh: 4, hood: 0.12, key: true }, { u: -1.95, w: 0.9, h: 1.0, glass: 'glassD', frame: 0x2c3230, mv: 2 }, { u: 1.95, w: 0.9, h: 1.0, glass: 'glassD', frame: 0x2c3230, mv: 2 }], { deep: 0.5, rust: [0.2, gd] });
        for (const s of [-1, 1]) { p.jamb(g, s * w / 2, -1.55, 0, 0, h + 0.5, s); for (const u of [0.86, 1.18]) p.column(g, 0.1, h - 0.1, s * u, 0, 0.12, 'ionic', { n: 12 }); }
        p.entab(g, w, 0, h, 0.32, 0.28, lite ? 0 : 0.18).face(g, [-w / 2, h + 0.32, 0.02], [w / 2, h + 0.32, 0.02], [w / 2, h + 0.32, -1.6], [-w / 2, h + 0.32, -1.6]).balustrade(g, w, 0.28, 0, h + 0.32, 0.06, 0, 1.35);
        p.awning(0x1c1e22, 2.2, 0.28, 0.9, 0, 0.95); p.text(0xe8e4da, 'FAIRMONT', 0.11, 0, 0.9, 0.905);
        const F = [[0xa8323a, 0x2f3c6e], [0xe8e4da, 0xa8323a], [0xe8e4da, 0xc9a03c], [0x2c5a8c, 0xe8e4da], [0xa8323a, 0xe8e4da], [0x2f7a58, 0xe8e4da], [0xe0b040, 0x2c5a8c]]; for (let i = 0; i < (lite ? 7 : 19); i++) p.at(-2.4 + 4.8 * i / (lite ? 6 : 18), h + 0.4, 0, 0, (q) => {
          q.limb('steel', [0, 0, 0], [0, 0.95, 0.42], 0.012, 0.008, 4); const [k, k2] = F[i % F.length]; q.at(0, 0.6, 0.3, -1.1, (r) => { r.face(k, [0, 0, 0], [0.42, -0.05, 0], [0.42, 0.24, 0], [0, 0.3, 0]).face(k, [0.42, -0.05, -0.004], [0, 0, -0.004], [0, 0.3, -0.004], [0.42, 0.24, -0.004]).face(k2, [0, 0.12, 0.012], [0.2, 0.1, 0.012], [0.2, 0.26, 0.012], [0, 0.3, 0.012]).face(k2, [0.2, 0.1, -0.016], [0, 0.12, -0.016], [0, 0.3, -0.016], [0.2, 0.26, -0.016]); });
        });
      });
    });
  });
  a.lid(0x98958c, R, y + 0.45); a.box(c2, 5, 0.9, 3.4, -2, y + 0.45, 0).box(0x98958c, 1.6, 0.6, 1.6, 4, y + 0.45, 3); for (const z of [-3, 3]) a.flag(z < 0 ? 'us' : 'ca', 2.2, -9.0, y + 0.45, z, 1.3, 1.2);
  // the tower: a thin slab of 29 floors
  const t = 0xd9d3c6, bl = 0x6b7680; a.block(rect(7.8, 3.9, 7.8, -6.55), [{ k: 'grid', h: 1.1, pier: 0.3, sp: 0.2, glass: 'glassD', pitch: 1.3 }, { k: 'grid', h: 0.6, f: 28, pier: 0.34, sp: 0.42, pitch: 1.3, sill: t, mull: FR }, { k: 'plain', h: 0.7 }], { c: t, roof: 0x98958c, sideOf: (i, l) => (l < 5 ? [{ k: 'plain', h: 18.6, c: bl }] : undefined) });
  a.box(t, 2.6, 1.0, 2.2, 7.8, 18.5, -6.5); a.box(0x7d868c, 0.35, 19.0, 1.0, 11.85, 0, -6.55).box('glass', 0.7, 0.8, 0.8, 12.1, 11, -6.55);
}

// ---- the Pacific-Union Club, the Flood mansion of 1886: brown sandstone, quoins, segment heads, the columned porch to California
// Street (south), curved wings, balustrades
function pacificUnion(a) {
  const c = 0x8c6450, c2 = 0x7a5443, W = { glass: 'glass', frame: 0xd8d2c4, mv: 2, mh: 2, sill: true }, lite = a.lite, Y0 = 0.42, H1 = 1.12, H2 = 1.42, Y = Y0 + H1 + H2;
  const R = [[-3.3, -3.9], [-3.3, 3.85], [-1.45, 3.85], [-1.45, 4.15], [1.6, 4.15], [1.6, 3.85], [3.3, 3.85], [3.3, -3.9], [1.9, -3.9], [1.9, -5.5], [-1.0, -5.5], [-1.0, -3.9]];
  const quoin = (b, l, y, h) => { if (lite) return; const n = Math.round(h / 0.17); for (const s of [-1, 1]) for (let i = 0; i < n; i += 2) b.lump(c2, 0.2, h / n, 0.035, s * (l / 2 - 0.1), y + i * h / n); };
  a.sides(R, (b, l) => {
    const n = Math.max(1, Math.round(l / 0.95)), k = l > 1.2;
    b.wall(c, l, 0, Y0, k ? b.row(n, l, { w: 0.3, h: 0.18, y: 0.14, glass: 'glassD' }) : []).lump(c, l, 0.07, 0.05, 0, Y0 - 0.05);
    b.wall(c, l, Y0, H1, k ? b.row(n, l, { w: 0.34, h: 0.76, y: 0.16, arch: 0.6, ...W, mv: 1, jamb: 0.08, hood: 0.06, key: true }) : [], { deep: 0.1 }).lump(c, l + 0.1, 0.1, 0.08, 0, Y0 + H1);
    b.wall(c, l, Y0 + H1, H2, k ? b.row(n, l, { w: 0.34, h: 0.66, y: 0.24, ...W, mv: 1, jamb: 0.08, hood: 'seg' }) : [], { deep: 0.1 }); if (k) for (const o of b.row(n, l, {})) b.lump(c2, 0.36, 0.2, 0.02, o.u, Y0 + H1 + 1.18).pane('glass', 0.28, 0.15, o.u, Y0 + H1 + 1.2, 0.03);
    quoin(b, l, Y0, H1); quoin(b, l, Y0 + H1 + 0.1, H2 - 0.1); b.entab(c, l, 0, Y, 0.3, 0.3, lite ? 0 : 0.14);
  });
  a.lid(0x6e6a64, R, Y + 0.28); a.sides(R, (b, l) => b.balustrade(c, l, 0.32, 0, Y + 0.3, -0.05, 0, 0.95));
  for (const [x, z] of [[-2.6, 1.6], [2.6, 1.6], [-2.6, -2.4], [2.6, -2.4]]) a.box(c, 0.6, 1.0, 0.5, x, Y + 0.28, z).box(c2, 0.74, 0.12, 0.64, x, Y + 1.28, z).box(c, 0.5, 0.16, 0.4, x, Y + 1.4, z);
  for (const s of [-1, 1]) { // the round-ended wings, one storey
    const o = { w: 0.34, h: 0.76, y: 0.58, arch: 0.6, ...W, mv: 1, jamb: 0.08, hood: 0.06 }; a.at(s * 4.1, 0, 2.05, 0, (b) => b.wall(c, 1.6, 0, 1.7, b.row(1, 1.6, o)).entab(c, 1.6, 0, 1.5, 0.22, 0.18).balustrade(c, 1.6, 0.26, 0, 1.7, -0.04, 0, 0.8)); a.at(s * 4.1, 0, -0.55, Math.PI, (b) => b.wall(c, 1.6, 0, 1.7, b.row(1, 1.6, o)).entab(c, 1.6, 0, 1.5, 0.22, 0.18));
    a.at(s * 4.9, 0, 0.75, s > 0 ? 0 : Math.PI, (d) => sector(d, 0, 0, 1.3, 12, -0.01, Math.PI + 0.01, (b, w) => b.wall(c, w, 0, 1.7, [{ ...o, u: 0, w: 0.3, jamb: 0 }]).entab(c, w + 0.02, 0, 1.5, 0.22, 0.18).balustrade(c, w, 0.26, 0, 1.7, -0.04, 0, 0.7))); a.lid(0x6e6a64, rect(1.6, 2.6, s * 4.1, 0.75), 1.7); a.disc(0x6e6a64, 1.3, 12, s * 4.9, 1.699, 0.75);
  }
  a.at(0, 0, 4.15, 0, (b) => { // the porch
    const t = Y0 + H1; b.box(c, 3.5, Y0, 1.2, 0, 0, 0.6); for (const u of [-1.6, -1.36, -0.62, -0.38, 0.38, 0.62, 1.36, 1.6]) b.box(c, 0.22, 0.2, 0.22, u, Y0, 1.04).column(c, 0.085, H1 - 0.24, u, Y0 + 0.2, 1.04, 'doric', { n: 10 }); for (const s of [-1, 1]) b.column(c, 0.085, H1 - 0.04, s * 1.6, Y0, 0.2, 'doric', { n: 10 });
    b.box(c, 3.5, 0.24, 1.2, 0, t - 0.04, 0.62).entab(c, 3.5, 0, t + 0.1, 0.16, 0.12, 0, 1.22).face(c2, [-1.75, t + 0.26, 1.3], [1.75, t + 0.26, 1.3], [1.75, t + 0.26, 0], [-1.75, t + 0.26, 0]).balustrade(c, 3.4, 0.26, 0, t + 0.26, 1.18, 0, 1.13);
    b.steps(c, 1.3, Y0, 0.7, 5, 0, 1.2, 0.26); for (const s of [-1, 1]) b.at(s * 0.82, Y0, 1.5, 0, (d) => d.cyl(0x3a4a42, 0.025, 0.045, 0.36, 6).ball('neonW', 0.07, 0, 0.42, 0, 1, 1, 1, 8));
  });
  a.flag('us', 2.4, 0, Y + 0.3, 0, 0.7, 1.4);
}

// ---- SFMOMA: Botta's stepped brick of 1995 on 3rd Street (west), in courses that stand out, a slot of glass up its middle and the
// cylinder of black and white bands cut off on the slant; the white rippled wall of 2016 behind, 60 m tall
function sfmoma(a) {
  const lite = a.lite, br = 0xa4664c, b2 = 0x8b5039, bk = 0x3a3b3c, wh = 0xe9e7e0, W0 = 13.1, Z = -4.35;
  const tier = (x0, x1, w, y, h, z = Z) => { // (a block of brick with a ledge every few courses)
    const R = rect(x1 - x0, w, (x0 + x1) / 2, z), n = Math.round(h / (lite ? 0.5 : 0.17)); a.prism(br, R, y, h, { top: 0x7d6a60, under: b2 }); for (let i = 1; i < n; i++) a.band(i % 2 ? br : b2, R, y + i * h / n, h / n * 0.32, 0.028); a.band(0x4a3a34, R, y + h - 0.05, 0.06, 0.05);
  };
  a.at(-8.3, 0, Z, -V, (b) => { // the street floor: glass between columns banded in grey
    b.at(0, 0, -0.52, 0, (d) => d.grid(b2, W0, 0, 1.05, 14, 1, { pier: 0.06, sp: 0.12, glass: 'glassWarm', mull: bk })); for (const u of [-5.4, -3.3, -1.3, 1.3, 3.3, 5.4]) for (let i = 0; i < 7; i++) b.cyl(i % 2 ? 0xc9c6be : 0x4b4c4d, 0.17, 0.17, 0.15, lite ? 6 : 12, u, i * 0.15, -0.25, { open: 1 });
    b.lump(bk, 0.34, 1.7, 0.06, 0, 1.3).pane('glass', 0.2, 1.6, 0, 1.35, 0.07); b.text(0xf2f0ea, 'SFMOMA', 0.42, -4.4, 3.6, -0.5, 0.05); b.text(0xf2f0ea, 'SFMOMA', 0.2, 0, 0.8, -0.44, 0.02);
  });
  a.sides([[-7.8, -10.9], [-7.8, 2.2], [1.4, 2.2], [1.4, -10.9]], (b, l, i) => { if (i % 2) b.wall(b2, l, 0, 1.05, b.row(6, l, { w: 1.0, h: 0.75, y: 0.1, glass: 'glassD' })); });
  tier(-8.3, 1.4, W0, 1.05, 2.0); tier(-7.75, 1.4, W0 - 0.1, 3.05, 1.35); for (const s of [-1, 1]) tier(-5.2, 1.4, 2.6, 4.4, 0.95, Z + s * 3.2);
  { // the cylinder, 1.75 across from its middle, bands of black and white granite, its top sloping to the street
    const x = -4.9, r = 1.75, n = lite ? 16 : 32, m = lite ? 10 : 20, y0 = 3.4, lo = 5.2, hi = 7.0, topAt = (X) => lo + (hi - lo) * (X - x + r) / (2 * r), P = (t, f) => { const X = x + Math.sin(t) * r; return [X, y0 + (topAt(X) - y0) * f, Z + Math.cos(t) * r]; };
    for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) { const t = j / n * 6.28319, u = (j + 1) / n * 6.28319; a.face(k % 2 ? wh : bk, P(t, k / m), P(u, k / m), P(u, (k + 1) / m), P(t, (k + 1) / m)); }
    const ring = (q, o) => Array.from({ length: n }, (_, j) => { const t = j / n * 6.28319, X = x + Math.sin(t) * q; return [X, topAt(X) + o, Z + Math.cos(t) * q]; }); a.face(wh, ...ring(r, 0)); a.face('glassW', ...ring(r * 0.8, 0.02)); if (!lite) for (let i = -3; i <= 3; i++) { const q = i * 0.36, h = Math.sqrt(Math.max(0, (r * 0.8) ** 2 - q * q)); a.limb(0xb9bdbc, [x - h, topAt(x - h) + 0.04, Z + q], [x + h, topAt(x + h) + 0.04, Z + q], 0.03, 0.03, 4); }
  }
  // the extension: a wall of white ripples, long and thin, bands of glass where its terraces are
  const N = lite ? 8 : 26, M = lite ? 10 : 36, X1 = 8.3, T = 11.8, hu = 0xe3e4e2, hull = (t, k) => { const z = -10.8 + 21.6 * t, y = 1.2 + (T - 1.2) * k, belly = Math.sin(Math.PI * Math.min(1, k * 1.25)) * Math.sin(Math.PI * t); return [1.45 - belly * 0.3 + (lite ? 0 : 0.045 * Math.sin(k * M * 1.57 + Math.sin(z * 0.9) * 1.4)), y, z]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const u = j / M, v = i / N, win = (u > 0.55 && u < 0.62 && v > 0.3 && v < 0.8) || (u > 0.82 && u < 0.88 && v > 0.1 && v < 0.6); a.face(win ? 'glass' : hu, hull(i / N, j / M), hull((i + 1) / N, j / M), hull((i + 1) / N, (j + 1) / M), hull(i / N, (j + 1) / M)); }
  for (const [z0, z1, x] of [[-10.8, -1, X1], [-1, 3, 7.5], [3, 10.8, 6.75]]) a.at(x, 0, (z0 + z1) / 2, V, (b) => b.front(z1 - z0, 0, [{ k: 'grid', h: 1.2, pier: 0.2, sp: 0.2, glass: 'glassD', pitch: 1.6 }, { k: 'grid', h: 1.06, f: 10, pier: 0.62, sp: 0.6, pitch: 1.7, glass: 'glass' }], { c: 0xdddedb }));
  for (const [x0, x1, z] of [[7.5, X1, -1], [6.75, 7.5, 3]]) a.face(hu, [x0, 0, z], [x1, 0, z], [x1, T, z], [x0, T, z]);
  for (const s of [0, 1]) { const z = s ? 10.8 : -10.8, x = s ? 6.75 : X1; for (let j = 0; j < M; j++) { const u = hull(s, j / M), v = hull(s, (j + 1) / M); if (s) a.face(hu, u, [x, u[1], z], [x, v[1], z], v); else a.face(hu, [x, u[1], z], u, v, [x, v[1], z]); } a.at((1.45 + x) / 2, 0, z, s ? 0 : Math.PI, (b) => b.pane(wh, x - 1.45, 1.2, 0, 0, 0).pane('glassD', x - 1.7, 1.0, 0, 0.08, 0.014)); }
  a.at(1.45, 0, 6.5, -V, (b) => b.grid(wh, 8.6, 0, 1.2, 8, 1, { pier: 0.12, sp: 0.2, glass: 'glassD' }));
  a.lid(0xc9c9c4, [[1.45, -10.8], [1.45, 10.8], [6.75, 10.8], [6.75, 3], [7.5, 3], [7.5, -1], [X1, -1], [X1, -10.8]], T); a.box(0xd8d9d6, 4, 0.7, 9, 4.6, T, -3);
}

export const DOWNTOWN = {
  flood_building: { draw: flood, stone: 0xb0ac9f }, westfield_dome: { draw: emporium, stone: 0xb8b2a3 }, palace_hotel: { draw: palace, stone: 0xc0a880 }, cable_car_barn: { draw: cableBarn, stone: 0x8a4a3a },
  fairmont_sf: { draw: fairmont, stone: 0xdcd6c8 }, pacific_union_club: { draw: pacificUnion, rotY: 0.157, stone: 0x7d5a49 }, sfmoma: { draw: sfmoma, stone: 0x9a5a44 },
};
