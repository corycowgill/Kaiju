// The big blocks between Washington's monuments: departments, courts, banks, hotels and flats, each on the survey's outline at the height
// the District's lidar gives it. A few have a design of their own; the rest are one of the kinds below, told what they are made of.
import { area, arc, along, barrel, base, beam, box, canopy, flags, fl, grow, inside, mansard, office, palace, portico, rect, tidy, tower, turn, roofTone } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2, BLACK = 0x26292c;
const court = (x0, z0, x1, z1) => rect(x0, z0, x1, z1).reverse();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Storeys of about h between y and H: how many, and how high each. */
const split = (y, H, h) => { const n = Math.max(1, Math.round((H - y) / h)); return [n, (H - y) / n]; };
/** f(length, i) at the k longest walls of an outline. */
function fronts(m, R, k, f) { R.map((a, i) => [i, Math.hypot(R[(i + 1) % R.length][0] - a[0], R[(i + 1) % R.length][1] - a[1])]).sort((a, b) => b[1] - a[1]).slice(0, k).forEach(([i, L]) => along(m, R[i], R[(i + 1) % R.length], () => f(L, i))); }
/** A stone portal with glass or bronze doors. */
const portal = (m, st, w, h, pic = 'glassDoor', n = 3) => { m.box(st, w, h, 0.16, 0, 0, 0.08, 'nb'); const d = w * 0.8 / n; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * d * 1.08; m.pic(pic, [x - d * 0.44, 0.17], [x + d * 0.44, 0.17], 0, h * 0.8); } };

// ---- the kinds: each (m, outline, height, o) ----
/** A department of the thirties: limestone, a rusticated ground storey, tall windows between flat piers, an attic. o: { m, bay, courts, roof, doors, arch } */
function fed(m, r, H, o = {}) {
  const st = o.m || 'lime', R = o.ring || tidy(r, o.t ?? 0.8), g = 0.98, e = 0.36, at = o.attic ?? 0.58, rf = o.roof ? 0.8 : 0, [n, h] = split(g, H - e - at - rf, 0.76), rings = [R, ...(o.courts || []).map((c) => court(...c))];
  const y = palace(m, rings, { m: st, bay: o.bay || 1.15, plinth: 0.26, floors: [fl(g, o.arch ? 'arch' : 'small', { w: o.arch ? 0.46 : 0.36, pic: 'sashDark' }), ...many(n, () => fl(h, 'dark', { w: 0.42, y: 0.12, t: 0.9 }))], lines: [g - 0.05], pier: { y: g, t: g + n * h, w: 0.2, d: 0.07 }, ent: e, ek: 0.22, attic: at ? { h: at, win: 'small' } : null, roof: o.roof ? { m: o.roof, inset: 1.1, rise: rf, flat: 0x8f938f, over: 0.05 } : null, flat: 0xaeada6 });
  fronts(m, R, o.doors ?? 2, (L) => { if (L > 4) { portal(m, st, Math.min(3, L * 0.3), g * 1.3, 'bronzeDoor'); if (!m.far && L > 9) for (const s of [-1, 1]) m.flag(s * L * 0.24, g + 0.2, 0.25, 1.5, s < 0 ? 'flag' : 'dcflag', 0.3); } });
  if (!o.roof) { const b = box(R), x = (b[0] + b[2]) / 2 + (o.px || 0), z = (b[1] + b[3]) / 2 + (o.pz || 0); if (inside(rings, x, z)) m.box(st, (b[2] - b[0]) * 0.36, 0.7, (b[3] - b[1]) * 0.3, x, y, z, 'b', 0x9b9c98); } return y;
}
/** Deep frames of precast stone, a pane in each: the seventies. */
const grid = (m, r, H, o = {}) => { const R = tidy(r, o.t ?? 0.8), g = o.g ?? 1.05, [n, h] = split(g, H, o.h || 0.76), y = office(m, [R, ...(o.courts || []).map((c) => court(...c))], { m: o.m || 'concrete', h, n, ground: g, bay: o.bay || 1.05, win: { w: o.w ?? 0.68, y: o.y ?? 0.16, t: o.top ?? 0.84, pic: o.pic || 'office', deep: o.deep ?? 0.18 }, line: o.line, pier: o.pier && { w: 0.18, d: 0.1, cap: false, ...(o.pier === 1 ? {} : o.pier) }, cor: o.cor, plant: o.plant, trim: o.trim, px: o.px, pz: o.pz }); if (o.doors !== 0) fronts(m, R, 1, (L) => canopy(m, { w: Math.min(3.4, L * 0.4), d: 0.55, y: g * 0.92 })); return y; };
/** Bands of wall and bands of glass, the sixties. */
function ribbon(m, r, H, o = {}) {
  const R = tidy(r, o.t ?? 0.8), st = o.m || 'concrete', g = o.g ?? 1.05, [n, h] = split(g, H, o.h || 0.72), rings = [R, ...(o.courts || []).map((c) => court(...c))], k = o.k ?? 0.5; m.faces(rings, 0, () => ({ m: st, bay: 1.35, floors: [{ h: g, win: { w: 0.8, y: 0.03, t: 0.86, pic: 'storefront', deep: 0.14 } }] }));
  const I = rings.map((q) => grow(q, m.far ? 0 : -0.09)); for (let i = 0; i < n; i++) { const y = g + i * h; m.walls(st, rings, y, y + h * (1 - k)); m.walls(o.glass || 'dark', I, y + h * (1 - k), y + h); if (!m.far) { m.cap(st, rings.length > 1 ? rings : [R], y + h * (1 - k)); m.cap(st, rings, y + h, true); if (o.fins) for (const [q] of [[R]]) q.forEach((a, j) => along(m, a, q[(j + 1) % q.length], (L) => { const c = Math.max(1, Math.round(L / o.fins)); for (let x = 0; x <= c; x++) m.box(st, 0.1, h * k, 0.1, -L / 2 + L * x / c, y + h * (1 - k), -0.04, 'tbn'); })); } }
  m.walls(st, rings, H, H + 0.3); m.cap(roofTone(R), rings, H + 0.28); const b = box(R), w = (b[2] - b[0]) * 0.4, d = (b[3] - b[1]) * 0.34, x = (b[0] + b[2]) / 2 + (o.px || 0), z = (b[1] + b[3]) / 2 + (o.pz || 0); if (inside(rings, x, z)) { m.box(0x9b9c98, w, 0.75, d, x, H + 0.28, z, 'b'); if (!m.far) for (const s of [-1, 1]) m.cyl(0x8a8d8b, 0.24, 0.24, 0.22, 10, x + s * w * 0.25, H + 1.03, z); }
  if (!m.far) fronts(m, R, 1, (L) => canopy(m, { w: Math.min(3.2, L * 0.4), d: 0.5, y: g * 0.9, m: o.m || 'concrete' })); return H + 0.3;
}
/** A skin of glass. */
const curtain = (m, r, H, o = {}) => grid(m, r, H, { m: o.m || 0x8f999d, w: 0.93, y: 0.12, top: 0.97, pic: 'grid', deep: 0.05, bay: 1.1, line: 0.05, ...o });
/** An office house of 1900 to 1925: shops, a shaft of brick or stone, arches under a heavy cornice. */
function old(m, r, H, o = {}) {
  const R = tidy(r, o.t ?? 0.6), st = o.m || 'cream', tr = o.trim || 'lime', g = 1.05, e = 0.36, top = H > 3 ? 0.86 : 0.6, [n, h] = split(g, H - e - top, o.h || 0.72); const y = palace(m, [R], { m: st, bay: o.bay || 1.0, least: 0.6, floors: [{ ...fl(g, 'shop', { w: 0.8, pic: ['shop', 'storefront'] }), m: tr }, ...many(n, () => fl(h, 'sash', { w: 0.46, sill: m.far ? 0 : n < 7 ? 1 : 0 })), fl(top, H > 3 ? 'arch' : 'sash', { w: 0.44, y: 0.12, t: 0.88, frame: 0.04, trim: tr })], ent: e, ek: 0.34, flat: 0x8d8c86, parapet: 1 });
  m.band(tr, [R], g - 0.05, 0.12, 0.1); if (H > 3) m.band(tr, [R], g + n * h - 0.04, 0.1, 0.1); const b = box(R); if (!m.far && b[2] - b[0] > 3 && b[3] - b[1] > 3) { m.box(0x8c7f74, 1.0, 0.8, 1.0, (b[0] + b[2]) / 2, y, (b[1] + b[3]) / 2, 'b'); m.box(0x9b9c98, 1.2, 0.35, 0.8, b[0] + 1.2, y, b[1] + 1.0, 'b'); } return y;
}
/** Flats: brick, sashes, stacks of balconies. */
function flats(m, r, H, o = {}) {
  const R = tidy(r, o.t ?? 0.8), st = o.m || 'brick', [n, h] = split(o.g ?? 0.7, H, 0.6), y = office(m, [R], { m: st, h, n, ground: o.g ?? 0.7, bay: 1.05, win: { w: 0.52, y: 0.18, t: 0.84, pic: o.pic || 'sash2', deep: 0.08 }, lobby: o.g ? undefined : fl(0.7, 'office', { w: 0.5 }), line: o.line, cor: 0.2, trim: o.trim, plant: 0.55 });
  if (!m.far) R.forEach((a, i) => along(m, a, R[(i + 1) % R.length], (L) => { const k = Math.floor(L / 3.4); for (let q = 0; q < k; q++) for (let f = 1; f < n; f++) { const yy = (o.g ?? 0.7) + f * h; m.box(o.bal ?? 0xd8d6cd, 1.2, 0.07, 0.42, -L / 2 + L * (q + 0.5) / k, yy, 0.21); m.box(o.rail ?? 0x55606a, 1.16, 0.2, 0.03, -L / 2 + L * (q + 0.5) / k, yy + 0.07, 0.4, 'b'); } })); return y;
}
/** One or two storeys: workshops, fire houses, halls. o: { m, garage: how many doors, pic, pitched } */
function low(m, r, H, o = {}) {
  const R = tidy(r, o.t ?? 0.5), st = o.m || 'brick', n = H > 1.55 ? 2 : 1, h = H / n; m.faces([R], 0, { m: st, bay: 1.25, least: 0.8, floors: many(n, () => fl(h, 'office', { w: 0.46, y: 0.3, t: 0.76 })) }); m.band(o.trim || 'lime', [R], H - 0.02, 0.1, 0.05);
  if (o.pitched && Math.abs(area(R)) < 0.84 * (box(R)[2] - box(R)[0]) * (box(R)[3] - box(R)[1])) m.skirt(o.roof || 'slate', [R], H + 0.08, 0.7, 0.5, 0x6b7074, 0.1); else if (o.pitched) { const b = box(R); m.cap(o.roof || 'slate', [R], H); m.hip(o.roof || 'slate', b[2] - b[0], b[3] - b[1], H + 0.08, Math.min(1.1, (b[3] - b[1]) * 0.22), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0.1); }
  else { m.cap(roofTone(R), [R], H); m.walls(st, [R], H, H + 0.12); m.walls(st, [[...R].reverse()], H, H + 0.12); const b = box(R); if (!m.far) for (let i = 0; i < 3; i++) { const x = b[0] + (b[2] - b[0]) * (0.25 + i * 0.25), z = (b[1] + b[3]) / 2; if (inside([R], x, z) && inside([R], x + 0.5, z + 0.5)) m.box(0xa9adab, 0.7, 0.32, 0.6, x, H, z, 'b'); } }
  fronts(m, R, 1, (L) => { const g = o.garage || 0; if (g) { const w = Math.min(1.05, L / g * 0.8), q = Math.min(1.0, H * 0.8); for (let i = 0; i < g; i++) { const x = (i - (g - 1) / 2) * L / g; m.box(o.trim || 'lime', w + 0.14, q + 0.07, 0.08, x, 0, 0.04, 'nb'); if (o.door) m.wall(o.door, [x - w / 2, 0.09], [x + w / 2, 0.09], 0, q); else m.pic('garage', [x - w / 2, 0.09], [x + w / 2, 0.09], 0, q); } } else { m.pic('aluDoor', [-0.5, 0.03], [0, 0.03], 0, 0.62); m.pic('aluDoor', [0, 0.03], [0.5, 0.03], 0, 0.62); m.box(0x3b4043, 1.6, 0.06, 0.5, 0, 0.68, 0.25); } }); return H;
}
/** A public school of the city's: brick, wide windows, a stone porch, a cupola. */
function school(m, r, H, o = {}) {
  const R = tidy(r, 0.8), st = o.m || 'brick', [n, h] = split(0, H - 0.3, 0.8), y = palace(m, [R], { m: st, bay: 1.5, plinth: 0.3, floors: many(n, (i) => fl(h, 'office', { w: 0.62, y: 0.22, t: 0.86, sill: 1, trim: 'lime' })), lines: [h], ent: 0.3, ek: 0.18, roof: o.hip ? { m: 'slate', inset: 1.2, rise: 0.8, flat: 0x777b7e, over: 0.05 } : null, flat: 0x9a9a95 }); fronts(m, R, 1, (L) => { m.box('lime', 2.6, H * 0.94, 0.24, 0, 0, 0.12, 'nb'); m.pic('door', [-0.8, 0.25], [0, 0.25], 0, 0.8); m.pic('door', [0, 0.25], [0.8, 0.25], 0, 0.8); for (let i = 1; i < n; i++) m.pic('tall', [-0.8, 0.25], [0.8, 0.25], i * h + 0.2, i * h + h * 0.86); });
  if (o.cupola) { const b = box(R), x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2; m.box('white', 1.3, 0.7, 1.3, x, y, z, 'b'); m.lathe('white', [[0.52, y + 0.7], [0.52, y + 1.5], [0.6, y + 1.52], [0.6, y + 1.62]], 8, x, z); if (!m.far) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; m.at(x + Math.cos(a) * 0.49, z - Math.sin(a) * 0.49, a + E, () => m.arch('louvre', 0.24, 0.6, 0, y + 0.8, 0.01)); } m.lathe('copper', [[0.6, y + 1.62], [0.42, y + 1.95], [0.06, y + 2.2], [0.001, y + 2.7]], 8, x, z); } return y;
}
/** Marcel Breuer's walls: a deep box of concrete round each window, the whole held off the ground on splayed piers. */
function breuer(m, R, H, o = {}) {
  const st = 'concrete', G = grow(R, -(o.under ?? 1.1)), g = 1.15, [n, h] = split(g, H, 0.74), T = grow(R, -0.18); m.faces([G], 0, { m: BLACK, bay: 1.3, floors: [{ h: g, win: { w: 0.93, y: 0.02, t: 0.96, pic: 'storefront', deep: 0.05 } }] }); m.cap(0x9c9a92, [R], g, true);
  m.faces([R], g, { m: st, bay: o.bay || 1.0, edge: 0.08, least: 0.6, floors: many(n, () => fl(h, { w: 0.62, y: 0.22, t: 0.78, pic: 'office', deep: 0.24 })) }); m.cap(0xd3d2cc, [R], H); m.walls(st, [T], H, H + 0.42); m.cap(0xb9b9b3, [T], H + 0.42);
  R.forEach((a, i) => along(m, a, R[(i + 1) % R.length], (L) => { if (L < 1.6) return; const k = Math.max(1, Math.round(L / 2.6)); for (let q = 0; q < k; q++) { const x = -L / 2 + L * (q + 0.5) / k; beam(m, st, [x, 0, -0.55], [x - 0.42, g, -0.3], 0.26, 0.5); beam(m, st, [x, 0, -0.55], [x + 0.42, g, -0.3], 0.26, 0.5); } })); return H + 0.42;
}

// ---- those with a design of their own ----
/** The Marshall Judiciary Building beside Union Station: its neighbour's arches again in pale granite, a garden under glass, roofs of green copper. */
function marshall(m, r) {
  const st = 'granite', R = [[-6.3, -13.4], [-6.3, -7.6], [1.6, -7.6], [1.6, 0.4], [-6.2, 0.4], [-8.3, 4.7], [9.1, 13.2], [9.0, -13.4]]; const F = [fl(1.15, 'arch', { w: 0.56, y: 0, t: 0.92, pic: 'sashDark', deep: 0.2 }), ...many(5, () => fl(0.72, 'dark', { w: 0.42 }))]; palace(m, [R], { m: st, bay: 1.15, plinth: 0.2, floors: F, lines: [1.1], ent: 0.36, ek: 0.26, roof: { m: 'copper', inset: 1.15, rise: 0.85, flat: 0xb7bab6, over: 0.12 } }); m.box(0xb1b4b0, 3, 0.7, 14, 5.2, 5.96, -1.5, 'b');
  m.at(-6.3, -3.6, W, () => { m.box(st, 8, 0.5, 0.4, 0, 4.7, -0.2, 'n'); for (let i = 0; i <= 5; i++) m.box(st, 0.36, 4.7, 0.4, -3.8 + 7.6 * i / 5, 0, -0.2, 'tbn'); m.walls('pale', [rect(-3.9, -0.4, 3.9, -0.16)], 0, 4.7); if (!m.far) for (let k = 1; k < 6; k++) m.box(0xdfe3e0, 7.8, 0.06, 0.08, 0, k * 0.78, -0.13, 'n'); m.pic('glassDoor', [-0.8, -0.13], [0.8, -0.13], 0, 1.0); }); m.cap('pale', [rect(-6.3, -7.6, 1.6, 0.4)], 5.2);
  if (!m.far) { for (let i = 0; i <= 8; i++) m.box(0x5f7f78, 0.07, 0.07, 8, -6.3 + i * 0.98, 5.2, -3.6, 'b'); for (let i = 0; i <= 8; i++) m.box(0x5f7f78, 7.9, 0.07, 0.07, -2.35, 5.2, -7.6 + i, 'b'); m.lathe('granite', [[1.7, 0], [1.7, 0.5], [1.4, 0.5], [1.4, 0.3]], 24, -7.2, 1.6); m.disc(0x6f8f4a, 1.4, 24, -7.2, 0.3, 1.6); } fronts(m, R, 1, () => portal(m, st, 2.4, 1.3));
}
/** The Auditors' Building of 1880: dark red brick, pavilions under steep slates, a tower. */
function yates(m) {
  const st = 'brick', H = 3.9, F = [fl(0.9, 'arch', { w: 0.4, y: 0.16, t: 0.86, pic: 'sashDark', frame: 0.04 }), fl(0.95, 'sash', { w: 0.36, frame: 0.03 }), fl(0.95, 'sash', { w: 0.36, frame: 0.03 }), fl(0.85, 'arch', { w: 0.34, y: 0.14, t: 0.84, pic: 'sash', frame: 0.03 })], body = (R, rise, pav) => { palace(m, [R], { m: st, bay: 0.92, plinth: 0.25, floors: F, lines: [0.88, 1.84, 2.8], ent: 0.25, ek: 0.22, ...(rise ? {} : { flat: 0xd9d8d2 }) }); if (rise) { const b = box(R); if (pav) mansard(m, R, H, { inset: 0.6, rise, every: 1.3, crest: 1, pic: 'sash2', trim: st }); else m.hip('slate', b[2] - b[0], b[3] - b[1], H, rise, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0.08); } };
  body(rect(-9.2, -6.7, -4.6, -1.1), 1.3, 1); body(rect(-8.4, 0.0, -5.4, 5.3), 1.2, 1); body(rect(-6.6, -1.9, 6.8, 2.55)); body(rect(6.6, -2.0, 9.25, 6.0), 1.2, 1); body(rect(-0.6, 2.4, 3.4, 6.85)); m.hip('tile', 4, 4.4, H, 1.2, 1.4, 4.65, 0.1);
  tower(m, 2.2, -0.9, { m: st, trim: 'lime', w: 2.0, floors: [{ h: 3.95 }, fl(1.1, 'arch', { w: 0.42, pic: 'sash' }), fl(1.1, 'arch', { w: 0.44, pic: 'louvre' }, { per: 2 })], cap: 'pyramid', rise: 1.6 }); m.at(2.2, -1.95, N, () => portal(m, 'lime', 1.7, 1.3, 'door', 2)); if (!m.far) for (const [x, z] of [[-7.8, -5.6], [-6, 4.4], [8.2, 5], [-3.5, 0.2], [4.6, 0.2]]) m.box(st, 0.42, 1.5, 0.7, x, H, z, 'b').box('lime', 0.52, 0.08, 0.8, x, H + 1.5, z);
}
/** The Pan American Health Organization: a slab of glass and fins bent round a drum in a net of concrete. */
function paho(m) {
  const n = m.far ? 6 : 14, O = arc(-14.2, 11.6, 21.9, -63, -26, n), I = arc(-14.2, 11.6, 19.0, -26, -63, n), R = turn([...O, ...I]).map(([x, z]) => [x, z]), H = 7.4; m.faces([grow(R, -0.35)], 0, { m: BLACK, bay: 1.1, least: 0.3, floors: [{ h: 1.1, win: { w: 0.92, y: 0.02, t: 0.96, pic: 'storefront', deep: 0.04 } }] }); m.cap(0xb9b7ae, [R], 1.1, true);
  for (let i = 0; i < 9; i++) { const y = 1.1 + i * 0.7; m.walls('white', [R], y, y + 0.2); m.walls('blue', [R], y + 0.2, y + 0.7); } m.walls('white', [R], H, H + 0.3); m.cap(0xc6c5be, [R], H + 0.28); if (!m.far) R.forEach((a, i) => along(m, a, R[(i + 1) % R.length], (L) => { const k = Math.max(1, Math.round(L / 0.55)); for (let q = 0; q < k; q++) m.box('white', 0.07, H - 1.1, 0.26, -L / 2 + L * (q + 0.5) / k, 1.1, 0.12, 'tbn'); })); m.at(0.6, -3.4, -0.75, () => m.box(0xc9c8c1, 5, 0.6, 1.4, 0, H + 0.28, 0, 'b'));
  m.at(-3.4, 0.8, 0, () => { const s = m.far ? 14 : 36; m.lathe(BLACK, [[2.6, 0], [2.6, 0.75]], s); m.lathe('white', [[3.05, 0.75], [3.2, 0.9], [3.2, 2.5], [3.05, 2.62], [2.8, 2.62]], s); m.disc(0x9c9a92, 3.05, s, 0, 0.75, 0, true); m.disc(0xe3e2dc, 2.85, s, 0, 2.62, 0); if (!m.far) { for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; for (const [q, d] of [[0.95, 1], [1.7, -1]]) m.at(Math.cos(a) * 3.21, -Math.sin(a) * 3.21, a + E, () => { m.wall(0x4c5458, [-0.15, 0.012], [0.15, 0.012], q + 0.1, q + 0.6); beam(m, 'white', [-0.24 * d, q, 0.03], [0.24 * d, q + 0.75, 0.03], 0.08, 0.06); }); } for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; m.box('white', 0.2, 0.75, 0.2, Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9, 'tb'); } } }); m.box('white', 1.6, 0.9, 2.6, -1.0, 0.2, -1.6, 'b'); flags(m, [[-5.4, -4.6, 'flagRed'], [-4.7, -4.9, 'flag'], [-4.0, -5.1, 'flagGreen']], 0, 2);
}
/** The World Bank's block: a white frame of 1996 round a hall of light thirteen storeys high. */
function worldBank(m, r) {
  const R = tidy(r, 1.0), H = 9.2; grid(m, R, H, { m: 'white', w: 0.8, y: 0.1, top: 0.9, pic: 'grid', deep: 0.2, bay: 1.25, courts: [[-4.6, -7.6, 5.4, 3.4]], doors: 0, plant: 0 }); m.cap('pale', [rect(-4.6, -7.6, 5.4, 3.4)], H + 0.25); if (!m.far) for (let i = 0; i <= 10; i++) { m.box(0xe6e8e4, 0.1, 0.24, 11, -4.6 + i, H + 0.26, -2.1, 'b'); m.box(0xe6e8e4, 10, 0.1, 0.08, 0.4, H + 0.4, -7.6 + i * 1.1, 'b'); }
  for (const [x, z, w, d] of [[-8.6, -1, 2, 8], [9.4, -2, 3, 8], [0, 7.4, 9, 2.4]]) m.box(0xc4c6c2, w, 0.9, d, x, H + 0.26, z, 'b'); m.at(12.2, 0, E, () => { m.box('pale', 4.4, 4.2, 0.4, 0, 0, 0.1, 'nb'); if (!m.far) for (let i = 0; i <= 5; i++) m.box('white', 0.12, 4.3, 0.16, -2.2 + i * 0.88, 0, 0.32, 'nb'); m.box('white', 6.4, 0.16, 0.9, 0, 1.4, 0.45); for (const s of [-1, 1]) m.cyl('white', 0.1, 0.1, 1.4, 10, s * 2.9, 0, 0.5, false); m.pic('glassDoor', [-0.9, 0.32], [0.9, 0.32], 0, 1.0); for (const s of [-1, 1]) m.flag(s * 3.8, 0, 0.35, 2.4, s < 0 ? 'flag' : 'flagGreen'); });
}
/** The Monetary Fund's first house, bands of pale stone round a court, and the second across the street, a wedge with a garden on it. */
const imf1 = (m, r) => { ribbon(m, r, 9.0, { m: 'cream', courts: [[-3.6, -6.6, 3.8, 6.6]], t: 1.2, k: 0.46, glass: 'bronze', fins: 1.2 }); m.cap('pale', [rect(-3.6, -1.5, 3.8, 6.6)], 7.6); m.at(0, 11, 0, () => { m.box('cream', 5, 1.1, 0.5, 0, 0, 0.25, 'nb'); m.pic('glassDoor', [-1, 0.52], [1, 0.52], 0, 0.9); for (let i = 0; i < 5; i++) m.flag(-4 + i * 2, 1.1, 0.35, 1.5, ['flag', 'flagRed', 'flagGreen', 'flag', 'flagRed'][i]); }); };
const imf2 = (m, r) => { grid(m, r, 8.8, { m: 'lime', w: 0.78, pic: 'grid', bay: 1.1, line: 0.06, t: 1.2, plant: 0 }); if (!m.far) { m.box(0x5b7f45, 5, 0.12, 5, 3.6, 8.96, 4.6, 'b'); m.box('pale', 5, 0.8, 4, -4.8, 8.96, 4.2, 'b', 0xb8c6c6); } };
/** The Interior Department, 1936: two blocks long, a spine and six wings of limestone with grass courts between. */
function interior(m) {
  const st = 'lime', R = []; const w = 1.95, sp = 1.8, X = 11.65, zs = [-15.85, -9.5, -3.17, 3.17, 9.5, 15.85]; R.push([-X, zs[0] - w]); zs.forEach((z, i) => { R.push([-X, z + w]); if (i < 5) R.push([-sp, z + w], [-sp, zs[i + 1] - w], [-X, zs[i + 1] - w]); }); [...zs].reverse().forEach((z, i) => { R.push([X, z + w], [X, z - w]); if (i < 5) R.push([sp, z - w], [sp, zs[4 - i] + w], [X, zs[4 - i] + w]); });
  fed(m, R, 5.7, { ring: R.filter((p, i) => i === 0 || p[0] !== R[i - 1][0] || p[1] !== R[i - 1][1]), doors: 0, bay: 1.2 }); m.box(st, 2.6, 1.7, 9, 0, 5.4, 0, 'b', 0xa3a29b); for (const s of [-1, 1]) m.at(0, s * 17.8, s > 0 ? 0 : N, () => { portal(m, st, 6, 1.9, 'bronzeDoor', 5); if (!m.far) for (const q of [-1, 1]) m.flag(q * 5, 0, 0.8, 3, q < 0 ? 'flag' : 'dcflag'); }); for (const z of [-12.7, -6.3, 0, 6.3, 12.7]) for (const s of [-1, 1]) { m.box(st, 0.3, 0.7, 2.4, s * 11.5, 0, z, 'b'); m.box(0x6e8c46, 8, 0.05, 2.3, s * 6.6, 0, z, 'b'); }
}
/** Housing and Urban Development, 1968: Breuer's great curved X, and the white rings that shade its plaza. */
function hud(m, r) { breuer(m, tidy(r, 0.55), 7.6, { bay: 1.0 }); m.box(0xc7c6bf, 4.6, 0.8, 11, -0.6, 8.02, -0.5, 'b'); if (!m.far) for (const [x, z] of [[9.6, -7], [7.7, -3.6], [10.4, -1.6], [7.8, 1.6], [10, 4.6], [8.4, 7.8]]) { m.lathe('white', [[1.25, 1.02], [1.25, 1.12], [0.6, 1.12], [0.6, 1.02], [1.25, 1.02]], 18, x, z); m.cyl(0xb9bdbd, 0.05, 0.05, 1.05, 6, x + 0.9, 0, z, false); m.cyl(0xb9bdbd, 0.05, 0.05, 1.05, 6, x - 0.9, 0, z, false); m.lathe('granite', [[0.62, 0], [0.62, 0.2]], 14, x, z); m.disc(0x5b7f45, 0.62, 14, x, 0.2, z); } }
/** Health and Human Services, 1977, Breuer again: a square crown overhanging its floors on great pylons. */
function humphrey(m) {
  const st = 'concrete', H = 6.2, R = rect(-8.6, -8.0, 8.6, 7.9), T = rect(-10.2, -9.4, 10.2, 9.3); breuer(m, R, H, { bay: 1.02 }); m.cap(0x9c9a92, [T], H + 0.1, true); m.faces([T], H + 0.1, { m: st, bay: 0.95, floors: [fl(0.9, { w: 0.6, y: 0.2, t: 0.8, pic: 'office', deep: 0.2 })] }); m.cap(0xd8d7d0, [T], H + 1.0); m.walls(st, [grow(T, -0.05)], H + 1.0, H + 1.16); m.box(0xaaa9a2, 8, 0.8, 9, 0, H + 1.0, 0, 'b');
  for (const [a, b] of [[[-10.2, 9.3], [10.2, 9.3]], [[10.2, 9.3], [10.2, -9.4]], [[10.2, -9.4], [-10.2, -9.4]], [[-10.2, -9.4], [-10.2, 9.3]]]) along(m, a, b, (L) => { const k = 5; for (let i = 0; i < k; i++) beam(m, st, [-L / 2 + 1.6 + (L - 3.2) * i / (k - 1), 0, -0.5], [-L / 2 + 1.6 + (L - 3.2) * i / (k - 1), H + 0.15, -0.35], 0.5, 0.9); });
}
/** The Prettyman Courthouse, 1952: smooth limestone, tall windows between flat piers; its annexe of 2005 with barrel roofs and a rotunda of glass. */
function prettyman(m) {
  const R = rect(-14.4, -9.4, 6.3, 5.5); fed(m, R, 6.4, { ring: R, courts: [[-9.4, -5.2, 1.2, 1.4]], doors: 0 }); m.at(-4, 5.5, 0, () => { portal(m, 'lime', 5, 1.7, 'glassDoor', 4); m.flag(-4, 0, 1, 3); m.flag(4, 0, 1, 3, 'dcflag'); }); const A = rect(6.3, -10.4, 14.4, 7.4); m.faces([A], 0, (i) => (i === 3 ? null : { m: 'lime', bay: 1.3, floors: [fl(1.1, 'office', { w: 0.7 }), ...many(6, () => fl(0.8, 'office', { w: 0.6 }))] })); m.cap(0xb5b4ad, [A], 5.9); for (let i = 0; i < 4; i++) barrel(m, 8.6, 14.2, -8.2 + i * 4.4, 1.7, 5.9, 1.0, { m: 'lime', roof: 'lead', ribs: 4 });
  const s = m.far ? 12 : 28; m.lathe('lime', [[2.9, 0], [2.9, 1.2]], s, 11.2, 9.9); m.lathe('pale', [[2.7, 1.2], [2.7, 5.0]], s, 11.2, 9.9); m.lathe('lime', [[2.95, 5.0], [3.05, 5.35], [2.6, 5.35]], s, 11.2, 9.9); m.lathe('lead', [[2.75, 5.35], [1.4, 5.75], [0.001, 5.85]], s, 11.2, 9.9, { lay: 1 }); if (!m.far) for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; m.box('lime', 0.22, 3.8, 0.22, 11.2 + Math.cos(a) * 2.75, 1.2, 9.9 + Math.sin(a) * 2.75, 'tb'); }
}
/** The Superior Court's great house of 1978: long bands of buff concrete stepping back over the plaza. */
const moultrie = (m, r) => { ribbon(m, r, 6.0, { m: 'buff', k: 0.42, h: 0.86, t: 1.2, g: 1.3, fins: 1.4 }); m.at(-5.6, 7.1, 0, () => { m.box('buff', 7, 1.4, 0.8, 0, 0, 0.1, 'nb'); for (let i = 0; i < 4; i++) m.pic('glassDoor', [-2.6 + i * 1.35, 0.51], [-1.5 + i * 1.35, 0.51], 0, 1.05); for (const s of [-1, 1]) m.flag(s * 4.4, 0, 0.8, 2.8, s < 0 ? 'flag' : 'dcflag'); }); };
/** The old Naval Observatory of 1844: cream stucco, two wings, a silver dome where Neptune's distance was reckoned, a red-roofed rotunda behind. */
function observatory(m) {
  const st = 'cream', w = (R, h, roof) => { palace(m, [R], { m: st, bay: 0.95, plinth: 0.16, floors: [fl(h * 0.5, 'sash', { w: 0.36 }), fl(h * 0.5, 'sash', { w: 0.36 })], ent: 0.2, ek: 0.14, roof: { m: roof, inset: 0.7, rise: 0.4, flat: 0xb9bcbb, over: 0.05 } }); }; w(rect(-6.5, -5.0, -3.6, -1.1), 1.4, 'lead'); w(rect(-3.6, -4.2, 3.6, -2.5), 1.3, 'lead'); w(rect(3.5, -5.0, 6.4, -1.2), 1.4, 'lead'); w(rect(-2.4, -5.1, 0.7, -2.0), 2.0, 'lead'); w(rect(-1.6, -2.0, -0.1, 2.2), 1.2, 'tile');
  const s = m.far ? 12 : 26; m.lathe(st, [[1.25, 2.4], [1.25, 2.75], [1.32, 2.78], [1.32, 2.86]], s, -0.85, -3.55); m.lathe(0xc8cccd, many(9, (i) => { const a = i / 8 * PI / 2; return [1.24 * Math.cos(a) + 0.001, 2.86 + 1.2 * Math.sin(a)]; }), s, -0.85, -3.55); m.box(0x9da3a5, 0.3, 0.06, 1.1, -0.85, 3.98, -3.2, 'b'); m.lathe(st, [[1.5, 0], [1.5, 1.4], [1.6, 1.42], [1.6, 1.52]], s, -0.85, 3.6); m.lathe('tile', [[1.62, 1.52], [0.4, 2.2], [0.001, 2.6]], s, -0.85, 3.6, { lay: 1 }); if (!m.far) for (let i = 1; i < 9; i++) { const a = PI + i / 9 * PI; m.at(-0.85 + Math.cos(a) * 1.5, 3.6 - Math.sin(a) * 1.5, a + E, () => m.pic('sash', [-0.17, 0.03], [0.17, 0.03], 0.35, 1.05)); } m.at(-0.85, -5.1, N, () => portal(m, 'lime', 1.2, 1.0, 'door', 1));
}
/** The Court of Appeals of 1910, a temple's front in grey-white stone on Judiciary Square. */
function appeals(m) { const R = rect(-3.0, -3.4, 3.2, 4.1); palace(m, [R], { m: 'lime', bay: 1.05, plinth: 0.3, floors: [fl(0.9, 'small', { w: 0.36 }), fl(1.0, 'framed', { w: 0.34 }), fl(0.7, 'small', { w: 0.34 })], lines: [0.86], ent: 0.4, ek: 0.24, rail: 0.22, flat: 0xb5b4ad }); m.at(0.1, 4.1, 0, () => { base(m, 'lime', 4, 0.9, 0.7, 3, 'arch', { pic: 'door', y: 0 }); m.at(0, 0, 0, () => portico(m, { m: 'lime', w: 4, d: 0.7, n: 4, y: 0, h: 1.7, r: 0.14, order: 'ionic', ent: 0.4, ped: 0.6, side: 0 }), 0.9); }); }
/** The Southwest Library, 2021: glass on slender timber, a deep roof folded like a page. */
function swLibrary(m) { const R = rect(-4.2, -2.6, 4.2, 2.6), T = grow(R, 0.5); m.faces([R], 0, { m: 0xb98f5c, bay: 1.05, floors: [{ h: 1.0, win: { w: 0.88, y: 0.03, t: 0.93, pic: 'pane', deep: 0.08 } }, { h: 0.95, win: { w: 0.88, y: 0.08, t: 0.93, pic: 'pane', deep: 0.08 } }] }); const y = 1.95; m.cap(0xc9a878, [T], y, true); m.cap(0xe4e3dd, [T], y + 0.06); m.walls('white', [T], y, y + 0.34); m.cap(0xdcdbd5, [T], y + 0.34); if (!m.far) for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) m.box(0x2b3038, 1.1, 0.04, 1.1, -3.2 + i * 1.28, y + 0.36, -1.5 + k * 1.4, 'b'); m.at(0, 2.6, 0, () => { m.pic('glassDoor', [-0.6, 0.02], [0.6, 0.02], 0, 0.85); m.text('library', 0.26, 0, 1.0, 0.1, 2.6); }); }
/** 2000 Penn: the brick town houses of Red Lion Row, an office block of 1983 rising behind them. */
function redLion(m) { const F = ['brick', 'cream', 'brick', 'brown', 'brick', 0x8f4e40, 'buff', 'brick', 'brown', 'brick']; F.forEach((st, i) => { const x0 = -12.4 + i * 2.48, h = 2.3 + (i * 7 % 4) * 0.16, R = rect(x0, -4.0, x0 + 2.46, -1.5); m.faces([R], 0, (k) => (k === 2 ? { m: st, n: 3, floors: [{ h: 0.85, win: { w: 0.8, y: 0.06, t: 0.86, pic: 'shop', deep: 0.08 } }, fl(0.75, 'sash', { w: 0.5, frame: 0.03, trim: 'lime' }), fl(h - 1.6, 'sash', { w: 0.5, frame: 0.03, trim: 'lime' })] } : { m: st, n: 0, floors: [{ h }] })); m.band('lime', [R], h - 0.12, 0.16, 0.12); if (i % 3 === 1) mansard(m, R, h, { inset: 0.4, rise: 0.7, every: 1.2 }); else m.cap(0x7b7b77, [R], h + 0.02); }); ribbon(m, rect(-12.4, -1.5, 12.2, 3.9), 7.0, { m: 'tanbrick', glass: 'bronze', k: 0.5 }); }
/** The Shakespeare Theatre's Harman Hall: a bay window of glass seven storeys high hung over F Street. */
const harman = (m, r) => { grid(m, r, 7.6, { m: 'buff', w: 0.7, bay: 1.1, pic: 'office', doors: 0 }); m.at(2.2, 1.6, 0, () => { m.box('pale', 3.4, 4.6, 1.4, 0, 1.2, 0.6, ''); if (!m.far) { for (let i = 0; i <= 4; i++) m.box(0xdfe2df, 0.08, 4.6, 0.08, -1.7 + i * 0.85, 1.2, 1.32, 'b'); for (let k = 0; k <= 5; k++) m.box(0xdfe2df, 3.44, 0.07, 1.44, 0, 1.2 + k * 0.92, 0.6); } m.text('harman', 0.34, 0, 0.8, 1.32, 3); }); };
/** The glass porch of L'Enfant Plaza's food hall. */
const porch = (m, r) => { const b = box(r), R = rect(b[0], b[1], b[2], b[3]); m.faces([R], 0, { m: 0xdadcd8, bay: 1.0, floors: [{ h: 1.0, win: { w: 0.94, y: 0.02, t: 0.98, pic: 'pane', deep: 0.03 } }] }); m.skirt('pale', [R], 1.0, 0.7, 0.55, 0xc9d2d2, 0.1); m.at(0, b[3], 0, () => m.pic('glassDoor', [-0.7, 0.03], [0.7, 0.03], 0, 0.8)); };
/** The Ellipse's visitor pavilion: a low square lodge under a hipped roof. */
const lodge = (m, r) => { const b = box(r), w = b[2] - b[0], d = b[3] - b[1]; low(m, r, 0.72, { m: 'white' }); m.hip('slate', w, d, 0.82, 0.5, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0.3); };
/** A pavilion of glass and timber at the water's edge. */
const quay = (m, r, H = 2.1) => { const R = tidy(r, 0.5); m.faces([R], 0, { m: 0x6b5a48, bay: 1.1, floors: [{ h: H / 2, win: { w: 0.9, y: 0.03, t: 0.92, pic: 'storefront', deep: 0.08 } }, { h: H / 2, win: { w: 0.9, y: 0.12, t: 0.94, pic: 'pane', deep: 0.08 } }] }); m.cap(0xb08f62, [grow(R, 0.35)], H, true); m.walls(0x3a3f42, [grow(R, 0.35)], H, H + 0.14); m.cap(0xa9aba6, [grow(R, 0.35)], H + 0.14); fronts(m, R, 2, (L) => { m.box(0xb23a34, Math.min(4, L * 0.6), 0.05, 0.7, 0, H * 0.46, 0.35); }); };
/** The Union Station garage: decks of concrete open to the air, cars at their edge. */
function garage(m, r, H) { const R = tidy(r, 1.0), n = 5, h = (H - 0.2) / n, st = 'concrete'; m.walls(0x2f3133, [grow(R, -1.2)], 0, H - 0.4); for (let i = 0; i <= n; i++) { const y = i * h; if (i) { m.cap(st, [R], y - 0.12, true); m.walls(st, [R], y - 0.12, y + 0.24); m.cap(i === n ? 0x8c8c88 : 0x77787a, [R], y); } if (!m.far && i && i < n) R.forEach((a, j) => along(m, a, R[(j + 1) % R.length], (L) => { const k = Math.floor(L / 1.1); for (let q = 0; q < k; q++) if ((q * 5 + i * 3 + j) % 7 > 1) { const c = [0x7d2f2c, 0xc9ccce, 0x2b3a55, 0x3b3f42, 0x9aa0a3, 0x51606a][(q * 3 + i + j) % 6], x = -L / 2 + L * (q + 0.5) / k; m.box(c, 0.36, 0.17, 0.8, x, y + 0.04, -0.62, 'b'); m.box(0x23282c, 0.32, 0.11, 0.42, x, y + 0.21, -0.66, 'b'); } })); } R.forEach((a, j) => along(m, a, R[(j + 1) % R.length], (L) => { const k = Math.max(1, Math.round(L / 3.2)); for (let q = 0; q <= k; q++) m.box(st, 0.4, H - 0.1, 0.5, -L / 2 + 0.2 + (L - 0.4) * q / k, 0, -0.2, 'tb'); })); m.box(st, 2.2, 1.2, 2.2, 0, H - 0.2, 0, 'b'); }
/** Two pairs of red-brick towers by Lafayette Square, 1967, kept behind the old houses: bays stacked in brick, a flat hat. */
const warnecke = (m, r, H) => { const R = tidy(r, 0.9); grid(m, R, H, { m: 'brick', w: 0.42, y: 0.06, top: 0.96, pic: 'tall', bay: 0.92, deep: 0.14, pier: { w: 0.26, d: 0.14 }, cor: 0.3, plant: 0.9 }); };

const K = { fed, grid, ribbon, curtain, old, flats, low, school, breuer, garage, warnecke };
/** A block of one of the kinds: outline of, its id, kind, height in metres, what it is made of. */
const b = (of, id, name, kind, H, o = {}, e = {}) => ({ id, of, name, hm: H, make: (m, r) => K[kind](m, r, H * 0.2, o), ...(/brick/.test(o.m || '') || (kind === 'flats' && !o.m) ? { stone: 0x8b4a3b } : {}), ...e });
const own = (of, id, name, make, e = {}) => ({ id, of, name, make: (m, r) => make(m, r), ...e });
export const BLOCKS = [
  own('b1846', 'thurgood_marshall_federal_judiciary_buil', 'Thurgood Marshall Federal Judiciary Building', marshall, { phone: 1 }),
  own('b591', 'sidney_r_yates_federal_building', 'Sidney R. Yates Federal Building', yates, { phone: 1 }),
  own('b131', 'pan_american_health_organization', 'Pan American Health Organization', paho, { phone: 1 }),
  own('b63', 'world_bank_mc_building', 'World Bank (MC Building)', worldBank, { phone: 1 }),
  own('b89', 'international_monetary_fund', 'International Monetary Fund', imf1, { phone: 1 }),
  own('b84', 'international_monetary_fund_b84', 'International Monetary Fund', imf2),
  own('b20', 'interior_main', undefined, interior, { phone: 1 }),
  own('b242', 'u_s_department_of_housing_and_urban_deve', 'U.S. Department of Housing and Urban Development', hud, { phone: 1 }),
  own('b324', 'u_s_department_of_health_and_human_servi', 'U.S. Department of Health and Human Services', humphrey, { phone: 1 }),
  own('b402', 'e_barrett_prettyman_federal_courthouse', 'E. Barrett Prettyman Federal Courthouse', prettyman, { phone: 1 }),
  own('b527', 'h_carl_moultrie_courthouse', 'H. Carl Moultrie Courthouse', moultrie, { phone: 1 }),
  own('b407', 'old_naval_observatory', 'Old Naval Observatory', observatory, { phone: 1 }),
  own('b534', 'united_states_court_of_military_appeals', 'United States Court of Military Appeals', appeals),
  own('b463', 'southwest_neighborhood_library', 'Southwest Neighborhood Library', swLibrary),
  own('b640', '2000_penn', '2000 Penn', redLion),
  own('b190', 'shakespeare_theatre_company', 'Shakespeare Theatre Company', harman),
  own('b413', 'lenfant_plaza_food_court_entrance', 'L\'Enfant Plaza Food Court Entrance', porch),
  own('b568', 'ellipse_visitor_pavilion', 'Ellipse Visitor Pavilion', lodge),
  own('b414', 'wharf_pavilion_south', 'The Wharf', quay),
  own('b415', 'wharf_pavilion_north', 'The Wharf', quay),
  b('b603', 'block_b603', '1200 New Jersey Avenue Southeast', 'grid', 37, { m: 'lime', w: 0.74, pic: 'grid', line: 0.06 }),
  b('b552', 'block_b552', '1100 New Jersey Avenue Southeast', 'grid', 37.5, { m: 'tanbrick', w: 0.7, line: 0.06 }),
  b('b553', 'courtyard', 'Courtyard', 'flats', 38.5, { m: 'tanbrick' }),
  b('b543', 'general_services_administration', 'General Services Administration', 'fed', 32.3, { courts: [[-8.5,-8.7,-1.7,8.4],[1.4,-8.7,9,8.4]], arch: 1 }),
  b('b794', 'jefferson_middle_school', 'Jefferson Middle School', 'school', 12.5, { cupola: 1 }),
  b('b201', 'united_states_capitol_police_vehicle_mai', 'United States Capitol Police: Vehicle Maintenance Division', 'low', 5.5, { m: 'tanbrick', garage: 5 }),
  b('b498', 'the_portals_i', 'The Portals I', 'grid', 34, { m: 'cream', w: 0.66, pier: 1, cor: 0.3 }),
  b('b501', 'the_portals_ii', 'The Portals II', 'grid', 38, { m: 'cream', w: 0.66, pier: 1, cor: 0.3 }),
  b('b589', 'university_student_center', 'University Student Center', 'grid', 28, { m: 'tanbrick', w: 0.7, pic: 'grid' }),
  b('b621', 'mary_e_switzer_building', 'Mary E. Switzer Building', 'fed', 24, { t: 1.4 }),
  b('b581', 'wilbur_j_cohen_building', 'Wilbur J. Cohen Building', 'fed', 24, { m: 'lime', pz: 0, arch: 1 }),
  b('b580', 'ford_house_office_building', 'Ford House Office Building', 'fed', 25, { m: 'tanbrick' }),
  b('b526', 'oneill_house_office_building', 'O\'Neill House Office Building', 'grid', 28, { m: 'lime', w: 0.56, pier: 1 }),
  b('b265', 'block_b265', '425 2nd Street Northwest', 'grid', 14, { m: 'tanbrick', w: 0.6 }),
  b('b469', 'block_b469', '', 'low', 6, { m: 'brick', pitched: 1 }),
  b('b464', 'block_b464', '', 'low', 6, { m: 'brick', pitched: 1 }),
  b('b467', 'block_b467', '', 'low', 7.4, { m: 'brick', pitched: 1 }),
  b('b470', 'block_b470', '', 'low', 6, { m: 'brick', pitched: 1 }),
  b('b465', 'block_b465', '', 'low', 8.6, { m: 'brick', pitched: 1 }),
  b('b456', 'block_b456', '', 'low', 10, { m: 'tanbrick' }),
  b('b536', 'block_b536', '', 'ribbon', 32, { m: 'cream', glass: 'bronze' }),
  b('b538', 'consumer_finance_protection_bureau', 'Consumer Finance Protection Bureau', 'grid', 27, { m: 'concrete', deep: 0.26, w: 0.72, line: 0.1 }),
  b('b572', 'dc_fire_department_engine_company_7', 'DC Fire Department Engine Company 7', 'low', 8.6, { m: 'brick', garage: 3 }),
  b('b334', 'bernard_p_mcdonough_hall', 'Bernard P. McDonough Hall', 'grid', 16, { m: 'tanbrick', w: 0.44, y: 0.05, top: 0.95, pic: 'tall', pier: 1, cor: 0.3 }),
  b('b335', 'georgetown_university_capitol_campus', 'Georgetown University Capitol Campus', 'grid', 35, { m: 'tanbrick', w: 0.6 }),
  b('b516', 'ross_hall', 'Ross Hall', 'ribbon', 32, { m: 'concrete', fins: 1.4 }),
  b('b550', 'district_of_columbia_department_of_foren', 'District of Columbia Department of Forensic Sciences', 'curtain', 34),
  b('b677', 'federal_reserve', 'Federal Reserve', 'fed', 25, { m: 'white' }),
  b('b346', 'federal_reserve_board', 'Federal Reserve Board', 'fed', 32, { m: 'lime' }),
  b('b200', 'capitol_skyline', 'Capitol Skyline', 'grid', 25, { m: 'white', w: 0.6, y: 0.1, top: 0.9, pic: 'grid' }),
  b('b637', 'gelman_library', 'Gelman Library', 'grid', 27, { m: 'concrete', w: 0.36, y: 0.06, top: 0.94, pic: 'tall', pier: 1, deep: 0.24 }),
  b('b337', 'block_b337', '715 North Capitol Street Northeast', 'old', 19, { m: 'brick' }),
  b('b571', 'district_of_columbia_motor_vehicle_inspe', 'District of Columbia Motor Vehicle Inspection Station', 'low', 6, { m: 'concrete', garage: 6 }),
  b('b545', 'marriott_hospitality_primary_charter_hig', 'Marriott Hospitality Primary Charter High School', 'old', 39, { m: 'lime' }),
  b('b51', 'block_b51', '2401 E Street Northwest', 'ribbon', 48, { m: 'concrete', fins: 1.2 }),
  b('b574', 'block_b574', '201 I Street Southwest', 'grid', 27, { m: 'brick', w: 0.74, pic: 'grid' }),
  b('b433', 'dc_fire_department_engine_company_2', 'DC Fire Department Engine Company 2', 'low', 9.8, { m: 'white', garage: 3, door: 0xa8322b }),
  b('b115', '600_5th', '600 5th', 'curtain', 33),
  b('b499', 'washington_marina', 'Washington Marina', 'low', 6.5, { m: 'white', pitched: 1, roof: 0x4f7f94 }),
  b('b569', 'block_b569', '', 'low', 5.6, { m: 'brick', garage: 2 }),
  b('b478', 'splash_car_wash', 'Splash Car Wash', 'low', 4.8, { m: 0xe6e6e0, garage: 3 }),
  b('b810', 'block_b810', '480 K Street Southwest', 'flats', 26, { m: 'brick' }),
  b('b371', 'bond_building', 'Bond Building', 'old', 40, { m: 'white', trim: 'white' }),
  b('b173', 'block_b173', '10 G Street Northeast', 'old', 28, { m: 'brick' }),
  b('b1561', 'securities_building', 'Securities Building', 'old', 40, { m: 'lime' }),
  b('b1560', 'swartzell_rheem_and_hensey_building', 'Swartzell, Rheem and Hensey Building', 'old', 39, { m: 'brick' }),
  b('b451', 'w_b_hibbs_and_company_building', 'W. B. Hibbs and Company Building', 'old', 40, { m: 'white', trim: 'white' }),
  b('b443', 'block_b443', '', 'old', 40, { m: 'lime' }),
  b('b448', 'block_b448', '1100 G Street Northwest', 'old', 38, { m: 'cream' }),
  b('b445', 'block_b445', '1120 G Street, NW', 'old', 36, { m: 'brick' }),
  b('b453', 'block_b453', '', 'old', 40, { m: 'lime' }),
  b('b441', 'block_b441', '', 'old', 39, { m: 'cream' }),
  b('b426', 'block_b426', '1200 H Street Northwest', 'old', 35, { m: 'buff' }),
  b('b434', 'block_b434', '1330 New York Avenue Northwest', 'old', 28, { m: 'cream' }),
  b('b815', 'block_b815', '', 'old', 27, { m: 'brick' }),
  b('b245', '500_lenfant_plaza', '500 L\'Enfant Plaza', 'curtain', 46, { m: 0x5f7f97 }),
  b('b341', 'block_b341', '', 'ribbon', 38, { m: 'white', glass: 'blue' }),
  b('b53', 'meridian_on_first', 'Meridian on First', 'flats', 41, { m: 'brown' }),
  b('b859', 'superior_court_of_the_district_of_columb_b859', 'Superior Court of the District of Columbia - Building B', 'fed', 20.4, { attic: 0 }),
  b('b857', 'superior_court_of_the_district_of_columb', 'Superior Court of the District of Columbia - Building A', 'fed', 20.4, { attic: 0 }),
  b('b339', '99m', '99M', 'curtain', 41),
  b('b547', 'block_b547', '', 'old', 32, { m: 'cream' }),
  b('b618', 'block_b618', '490 M Street Southwest', 'flats', 28, { m: 'tanbrick' }),
  b('b604', 'block_b604', '', 'grid', 34, { m: 'brick', w: 0.7, pic: 'grid' }),
  b('b662', 'pepco_substation_117', 'PEPCO Substation 117', 'old', 16, { m: 'brick' }),
  b('b406', 'block_b406', '', 'fed', 13, { m: 'cream', attic: 0, roof: 'tile' }),
  b('b650', 'navy_medical_command_building', 'Navy Medical Command Building', 'fed', 16.5, { m: 'cream', attic: 0 }),
  b('b570', 'metropolitan_police_department_first_dis', 'Metropolitan Police Department First District Headquarters', 'school', 11, { m: 'brick', hip: 1 }),
  b('b812', 'block_b812', '406 7th Street Northwest', 'old', 18, { m: 'buff' }),
  b('b796', 'waterfront_centre', 'Waterfront Centre', 'ribbon', 15, { m: 'concrete', glass: 'dark' }),
  b('b133', 'block_b133', '2301 E Street Northwest', 'ribbon', 30, { m: 'concrete', fins: 1.2 }),
  b('b619', 'dcx', 'DCX', 'flats', 20, { m: 'cream', bal: 0xe8e6de }),
  b('b577', 'department_of_motor_vehicles', 'Department of Motor Vehicles', 'low', 10.5, { m: 'brick' }),
  b('b417', 'block_b417', '', 'school', 16.5, { m: 'granite', hip: 1 }),
  b('b578', 'block_b578', '1201 South Capitol Street Southwest', 'low', 5.6, { m: 'brick', garage: 2 }),
  b('b329', 'public_storage', 'Public Storage', 'old', 17, { m: 'brick' }),
  b('b420', 'block_b420', '', 'old', 16, { m: 'buff' }),
  b('b292', 'philip_amsterdam_hall', 'Philip Amsterdam Hall', 'flats', 25, { m: 'brick' }),
  b('b431', 'block_b431', '', 'old', 17.5, { m: 'brick' }),
  b('b432', 'block_b432', '', 'old', 18, { m: 'brick' }),
  b('b484', 'block_b484', '', 'school', 12, { m: 'brick' }),
  b('b422', 'block_b422', '', 'low', 11, { m: 'brick' }),
  b('b485', 'casa_italiana', 'Casa Italiana', 'low', 8.5, { m: 'lime', pitched: 1, roof: 'tile' }),
  b('b599', 'block_b599', '600 F Street Northwest', 'old', 20, { m: 'brick' }),
  b('b563', 'block_b563', '', 'low', 8, { m: 'tanbrick', pitched: 1 }),
  b('b562', 'block_b562', '', 'low', 7, { m: 'white', pitched: 1 }),
  b('b427', 'block_b427', '', 'old', 16, { m: 'brick' }),
  b('b477', 'block_b477', '37 L Street Southeast', 'flats', 35, { m: 'tanbrick' }),
  b('b646', 'block_b646', '', 'fed', 19, { m: 'cream', attic: 0, roof: 'tile' }),
  b('b656', 'block_b656', '', 'old', 14, { m: 'brick' }),
  b('b490', 'block_b490', '', 'old', 18.5, { m: 'brick' }),
  b('b627', 'stockton_hall', 'Stockton Hall', 'fed', 20.6, { m: 'brick', attic: 0 }),
  b('b633', 'lerner_hall', 'Lerner Hall', 'fed', 20, { m: 'brick', attic: 0 }),
  b('b866', 'central_union_mission', 'Central Union Mission', 'school', 17, { m: 'brick' }),
  b('b487', 'block_b487', '', 'low', 8, { m: 'brick' }),
  b('b813', 'block_b813', '', 'old', 15, { m: 'brick' }),
  b('b584', 'block_b584', '', 'low', 6.8, { m: 'brick', garage: 3, pitched: 1 }),
  b('b594', 'block_b594', '', 'low', 11, { m: 'brick', garage: 3 }),
  b('b814', 'block_b814', '940 H Street Northwest', 'old', 17.5, { m: 'brick' }),
  b('b660', 'block_b660', '525 School Street Southwest', 'old', 18.5, { m: 'brick' }),
  b('b616', 'block_b616', '221 Constitution Avenue Northeast', 'low', 8.2, { m: 'brick' }),
  b('b458', 'randall_recreation_center', 'Randall Recreation Center', 'low', 5.6, { m: 'tanbrick' }),
  b('b459', 'block_b459', '', 'low', 4.4, { m: 0x4e86a4 }),
  b('b711', 'block_b711', '518 22nd Street Northwest', 'old', 10, { m: 'brick' }),
  b('b1871', 'block_b1871', '', 'grid', 23, { m: 'tanbrick', w: 0.7, pic: 'grid' }),
  b('b1867', 'block_b1867', '', 'low', 8.4, { m: 'tanbrick', pitched: 1 }),
  b('b1770', 'block_b1770', '', 'low', 14, { m: 'brick' }),
  b('b225', 'union_station_parking_garage', 'Union Station Parking Garage', 'garage', 22),
  b('b388', 'government_accountability_office', 'Government Accountability Office', 'ribbon', 32, { m: 'lime', k: 0.34, h: 0.9 }),
  b('b176', 'constitution_center', 'Constitution Center', 'grid', 42.6, { m: 'lime', w: 0.6, deep: 0.2, courts: [[-5.8,-4.6,5.8,5]], pier: 1, plant: 0 }),
  b('b325', 'mary_w_jackson_nasa_headquarters', 'Mary W. Jackson NASA Headquarters', 'ribbon', 34, { m: 'cream', glass: 'blue' }),
  b('b519', 'lyndon_baines_johnson_u_s_department_of', 'Lyndon Baines Johnson U.S. Department of Education Building', 'grid', 28, { m: 'lime', w: 0.6, pier: 1 }),
  b('b241', 'federal_aviation_administration', 'Federal Aviation Administration', 'grid', 39.5, { m: 'lime', w: 0.6, pier: 1, cor: 0.4 }),
  b('b544', 'federal_aviation_administration_usa', 'Federal Aviation Administration (USA)', 'grid', 24.5, { m: 'lime', w: 0.6, pier: 1 }),
  b('b349', 'office_of_personnel_management', 'Office of Personnel Management', 'grid', 34, { m: 'white', w: 0.44, y: 0.06, top: 0.94, pic: 'tall', pier: 1, courts: [[-3.4,-7,3.4,7]], plant: 0 }),
  b('b368', 'u_s_bureau_of_engraving_and_printing', 'U.S. Bureau of Engraving and Printing', 'fed', 26, { m: 'lime', attic: 0 }),
  b('b369', 'general_service_administration_regional', 'General Service Administration Regional Office', 'fed', 32, { m: 'tanbrick', bay: 1.3 }),
  b('b317', 'howard_t_markey_national_courts_building', 'Howard T. Markey National Courts Building', 'warnecke', 34),
  b('b316', 'new_executive_office_building', 'New Executive Office Building', 'warnecke', 38),
  b('b130', 'world_bank_j_building', 'World Bank (J building)', 'grid', 43, { m: 'white', w: 0.7, pic: 'grid' }),
  b('b366', 'world_bank_g_building', 'World Bank (G Building)', 'curtain', 34),
  b('b533', 'henry_j_daly_building', 'Henry J. Daly Building', 'fed', 30, { m: 'lime' }),
  b('b308', 'us_secret_service_headquarters', 'US Secret Service Headquarters', 'grid', 38, { m: 'tanbrick', w: 0.56, deep: 0.16, cor: 0.3 }),
  b('b509', 'american_institute_of_architects', 'American Institute of Architects', 'ribbon', 28, { m: 'concrete', k: 0.56, g: 1.3 }),
  b('b510', 'federal_deposit_insurance_corporation', 'Federal Deposit Insurance Corporation', 'ribbon', 38, { m: 'lime', fins: 1.0 }),
  b('b175', 'national_press_building', 'National Press Building', 'grid', 48, { m: 'cream', w: 0.56, cor: 0.4 }),
  b('b154', 'the_homer_building', 'The Homer Building', 'old', 43, { m: 'cream', trim: 'cream' }),
  b('b279', 'woodward_and_lothrop_building', 'Woodward and Lothrop Building', 'old', 36, { m: 'cream' }),
  b('b158', 'union_trust_building', 'Union Trust Building', 'old', 40, { m: 'lime' }),
  b('b164', 'woodward_building', 'Woodward Building', 'old', 40, { m: 'brick' }),
  b('b309', 'the_washington_building', 'The Washington Building', 'old', 36, { m: 'lime' }),
  b('b277', 'atlantic_building', 'Atlantic Building', 'old', 36, { m: 'brown' }),
  b('b338', 'the_victor_building', 'The Victor Building', 'old', 36, { m: 'lime' }),
  b('b143', 'clara_barton', 'Clara Barton', 'old', 38, { m: 'brick' }),
  b('b91', 'us_postal_service_headquarters', 'US Postal Service Headquarters', 'grid', 45, { m: 'concrete', w: 0.62, deep: 0.24 }),
  b('b517', 'embassy_of_saudi_arabia', 'Embassy of Saudi Arabia', 'grid', 21, { m: 'white', w: 0.5, bay: 1.3 }),
  b('b350', 'pan_american_health_organization_b350', 'Pan-American Health Organization', 'fed', 26, { m: 'lime' }),
  b('b592', 'bureau_of_the_fiscal_service', 'Bureau of the Fiscal Service', 'grid', 24, { m: 'lime', w: 0.56 }),
  b('b830', 'amidon_bowen_elementary_school', 'Amidon-Bowen Elementary School', 'school', 11, { m: 'tanbrick' }),
  b('b554', 'eric_e_hotung_international_law_building', 'Eric E. Hotung International Law Building', 'old', 21.6, { m: 'tanbrick' }),
  b('b561', 'block_b561', '', 'low', 5, { m: 'tanbrick', garage: 2 }),
  b('b565', 'block_b565', '', 'low', 5, { m: 'tanbrick', garage: 2 }),
  b('b566', 'block_b566', '', 'low', 4.6, { m: 'concrete', garage: 3 }),
  b('b567', 'block_b567', '', 'low', 4.6, { m: 'tanbrick' }),
  b('b1510', 'block_b1510', '', 'low', 4.4, { m: 'concrete', garage: 2 }),
  b('b1512', 'block_b1512', '', 'low', 4.4, { m: 'tanbrick', garage: 2 }),
  b('b1866', 'block_b1866', '', 'low', 4.4, { m: 'concrete', garage: 2 }),
  b('b1868', 'block_b1868', '', 'low', 4.4, { m: 'tanbrick' }),
];
/** Its hands, for what is built beyond the edge of the map (dcEdge.js). */
export const STYLES = { grid, ribbon, curtain, old, flats };
