// The larger pieces Washington's buildings are put together from (dcMason.js has the stones): porticoes, palace fronts, hipped tile
// roofs round their courts, domes, church towers, fronts of offices and hotels. Units: .2 u a metre.
import { grow, rect, tidy, turn, area } from './dcMason.js';

/** A portico facing +z, its back on z = 0: floor y up, n columns h high and r thick over w, d deep.
 *  o: { m, w, d, n, y, h, r, order, ent, ped (height of the pediment; 0: a flat top), back (its roof runs so far behind z = 0), side (columns behind each corner), rows, steps: { w, run, n, cheek }, roof, field } */
export function portico(m, o) {
  const st = o.m || 'marble', { w, d, n, h, r } = o, y = o.y || 0, ent = o.ent ?? h * 0.22, ord = o.order || 'corinthian', zc = d - r * 1.35, xc = w / 2 - r * 1.35, gap = 2 * xc / Math.max(1, n - 1);
  if (y > 0.01) m.box(st, w, y, d, 0, 0, d / 2, 'n');
  if (o.rows > 1) for (let k = 1; k < o.rows; k++) m.row(st, [-xc + (o.thin ? gap : 0), zc - gap * k], [xc - (o.thin ? gap : 0), zc - gap * k], n - (o.thin ? 2 : 0), y, h, r, ord);
  const side = o.side ?? Math.max(0, Math.round(zc / gap - 0.6) - 0); if (!(o.rows > 1 && !o.thin)) for (let k = 1; k <= side; k++) for (const s of [-1, 1]) if (zc - gap * k > r * 0.7) m.column(st, s * xc, y, zc - gap * k, h, r, ord);
  m.dusk(-w / 2 - 0.05, w / 2 + 0.05, y - 0.02, y + h + 0.02, -0.4, zc - r, 0.8); // (without this white columns are lost on a white wall)
  m.row(st, [-xc, zc], [xc, zc], n, y, h, r, ord);
  const e = r * 1.35 - r * 0.95, Y = y + h, B = -(o.back || 0), ring = [[-w / 2 + e, B], [-w / 2 + e, d - e], [w / 2 - e, d - e], [w / 2 - e, B]];
  m.entablature(st, [ring], Y, ent, ent * 0.42); m.cap(st, [ring], Y + 0.002, true);
  if (o.ped) m.pediment(st, w - 2 * e, o.ped, d - e - B, 0, Y + ent, d - e, o.roof || st, o.field || st); else m.cap(o.top || st, [grow(ring, ent * 0.4)], Y + ent);
  if (o.steps) m.steps(st, o.steps.w || w, y, o.steps.run, o.steps.n, 0, d, o.steps.cheek || 0);
  return Y + ent + (o.ped || 0);
}

/** A block w x h x d standing out from the wall z = 0, n openings (win: WIN's, or shares) in its face: the ground storey under a colonnade. */
export function base(m, st, w, h, d, n, win = 'arch', o = {}, y = 0) {
  const q = { ...(typeof win === 'string' ? WIN[win] : win), ...o }, step = w / Math.max(1, n), holes = []; for (let i = 0; i < n; i++) holes.push({ ...q, w: q.abs ?? step * q.w, x: -w / 2 + step * (i + 0.5), y: y + h * q.y, t: y + h * q.t });
  m.box(st, w, h, d, 0, y, d / 2, 'ns'); return m.at(0, d, 0, () => m.storey(st, -w / 2, w / 2, y, y + h, holes));
}

/** The usual openings, as shares of a storey: what a floor of a palace has in each bay. */
export const WIN = {
  sash: { w: 0.34, y: 0.2, t: 0.84, pic: 'sash', sill: 1, deep: 0.09 }, small: { w: 0.32, y: 0.22, t: 0.74, pic: 'sash2', deep: 0.07 }, dark: { w: 0.4, y: 0.18, t: 0.86, pic: 'sashDark', deep: 0.1 },
  framed: { w: 0.32, y: 0.16, t: 0.78, pic: 'sash', sill: 1, deep: 0.09, frame: 0.045, hood: 1 }, ped: { w: 0.32, y: 0.12, t: 0.7, pic: 'sash', sill: 1, deep: 0.09, frame: 0.05, hood: 'ped' },
  arch: { w: 0.42, y: 0.1, t: 0.86, pic: 'tall', arch: 1, deep: 0.14 }, office: { w: 0.62, y: 0.2, t: 0.84, pic: 'office', deep: 0.08 }, tall: { w: 0.46, y: 0.06, t: 0.94, pic: 'tall', deep: 0.13 }, shop: { w: 0.78, y: 0.06, t: 0.8, pic: 'shop', deep: 0.1 },
};
/** One storey: h units high, with an opening of that kind (its shares changed by o). */
export const fl = (h, win, o = {}, s = {}) => ({ h, win: win ? { ...(typeof win === 'string' ? WIN[win] : win), ...o } : null, ...s });

/** What a flat roof is laid with, where nobody says: gravel grey, tan ballast, a white sheet, old tar; the same for a house every time. */
export const roofTone = (ring) => { let q = 0; for (const [x, z] of ring) q = (q * 31 + Math.round(x * 50) * 7 + Math.round(z * 50) * 13) >>> 0; return [0x9a9c98, 0xb8a47e, 0xd2d0c8, 0x7f8385, 0xa99572, 0xc4c2ba][((q ^ (q >>> 7)) >>> 0) % 6]; };
/** Walls, cornice, attic and roof over rings (the outline, then its courts). o: { m, bay, edge, floors, pier, only(i, a, b, L, ring) -> changes or null, ent, ek, attic: { h, win }, rail, roof: { m, inset, rise, flat, over }, flat, plinth, y0 } -> the height reached */
export function palace(m, rings, o) {
  const st = o.m || 'lime', y0 = o.y0 || 0, H = o.floors.reduce((s, f) => s + f.h, 0); let y = y0 + H;
  if (o.plinth) m.band(st, rings, y0, o.plinth, 0.07);
  m.faces(rings, y0, (i, a, b, L, k) => { const c = o.only ? o.only(i, a, b, L, k) : {}; return c === null ? null : { m: st, bay: o.bay || 1, edge: o.edge || 0, floors: o.floors, pier: o.pier && { ...o.pier, y: y0 + o.pier.y, t: y0 + o.pier.t }, least: o.least, flat: k > 0, ...(k > 0 ? { pier: null } : {}), ...c }; });
  for (const l of o.lines || []) m.band(st, rings, y0 + l, 0.09, 0.07);
  if (o.ent) { m.entablature(st, rings, y, o.ent, o.ek ?? o.ent * 0.5); y += o.ent; }
  let top = rings;
  if (o.attic) { top = rings.map((r) => grow(r, -(o.attic.in ?? 0.12))); m.faces(top, y, { m: st, bay: o.bay || 1, edge: o.edge || 0, floors: [fl(o.attic.h, o.attic.win === undefined ? 'small' : o.attic.win)] }); m.cap(st, rings, y - 0.004); y += o.attic.h; m.band(st, top, y - 0.1, 0.1, 0.09); }
  if (o.rail) for (const r of top.slice(0, 1)) m.railRing(st, grow(r, -0.06), y, o.rail, o.railEvery || 1.1);
  if (o.roof) { m.skirt(o.roof.m, top, y, o.roof.inset, o.roof.rise, o.roof.flat ?? 0x9a9c98, o.roof.over ?? 0); y += o.roof.rise; } else m.cap(o.flat ?? roofTone(top[0]), top, y - (o.parapet ? 0.12 : 0));
  return y;
}

/** A dome on (x, z): drum (n columns round it, windows between), ribs of the shell, lantern. o: { r, y, drum, n, m, shell, rise, lantern, ord, base } -> its top */
export function dome(m, x, z, o) {
  const st = o.m || 'marble', { r, drum } = o, seg = m.far ? 14 : 36; let y = o.y;
  if (o.base) { m.lathe(st, [[r * 1.22, y], [r * 1.22, y + o.base]], seg, x, z); m.disc(st, r * 1.22, seg, x, y + o.base, z); y += o.base; }
  if (drum) {
    const rin = o.n ? r * 0.86 : r; m.lathe(st, [[rin, y], [rin, y + drum]], seg, x, z);
    if (o.n) for (let i = 0; i < o.n; i++) { const a = (i + 0.5) / o.n * Math.PI * 2; m.column(st, x + Math.cos(a) * r, y, z - Math.sin(a) * r, drum * 0.84, r * (o.cr || 0.05), o.ord || 'corinthian'); }
    const wn = o.win ?? o.n; if (wn) for (let i = 0; i < wn; i++) { const a = i / wn * Math.PI * 2; m.at(x + Math.cos(a) * rin, z - Math.sin(a) * rin, a + Math.PI / 2, () => { const w = rin * Math.PI * 2 / wn * 0.42; if (o.arch !== false) m.arch('tall', w, drum * 0.6, 0, y + drum * 0.12, 0.03); else m.pic('tall', [-w / 2, 0.03], [w / 2, 0.03], y + drum * 0.15, y + drum * 0.7); }); }
    if (o.n) m.lathe(st, [[r * 1.06, y + drum * 0.84], [r * 1.06, y + drum * 0.92], [r * 1.14, y + drum * 0.94], [r * 1.14, y + drum], [rin, y + drum]], seg, x, z); else m.lathe(st, [[r, y + drum * 0.86], [r * 1.05, y + drum * 0.9], [r * 1.08, y + drum], [r * 0.95, y + drum]], seg, x, z);
    y += drum;
  }
  if (o.attic) { m.lathe(st, [[r * 0.95, y], [r * 0.95, y + o.attic], [r * 0.99, y + o.attic], [r * 0.99, y + o.attic * 1.12], [r * 0.9, y + o.attic * 1.12]], seg, x, z); y += o.attic * 1.1; }
  const R = r * (o.k ?? 0.94), rise = o.rise ?? R, prof = [], k = m.far ? 4 : 10, end = o.lantern ? o.lantern.r / R : 0.001; for (let i = 0; i <= k; i++) { const a = (Math.PI / 2) * i / k * (1 - end * 0.6); prof.push([R * Math.cos(a), y + rise * Math.sin(a)]); }
  for (let i = 0; i < (o.stepped || 0); i++) { const q = R * (1.0 + (o.stepped - i) * 0.05); m.lathe(st, [[q, y + i * 0.12], [q, y + i * 0.12 + 0.12], [q - R * 0.05, y + i * 0.12 + 0.12]], seg, x, z); }
  m.lathe(o.shell || st, prof, seg, x, z, { lay: o.lay }); if (o.ribs && !m.far) for (let i = 0; i < o.ribs; i++) { const a = i / o.ribs * Math.PI * 2; m.at(x, z, a, () => { for (let j = 0; j < k; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], w = 0.035 * (R / 2) * (1 - j / k * 0.6); m.quad(o.rib || o.shell || st, [r0 + 0.05, y0 + 0.02, w], [r0 + 0.05, y0 + 0.02, -w], [r1 + 0.04, y1 + 0.03, -w], [r1 + 0.04, y1 + 0.03, w]); } }); }
  y = prof[k][1];
  if (o.lantern) { const L = o.lantern, lm = L.m || st; m.lathe(lm, [[L.r * 1.15, y - 0.05], [L.r * 1.15, y + 0.06], [L.r * 0.7, y + 0.06], [L.r * 0.7, y + L.h * 0.7]], m.far ? 6 : 12, x, z); if (!m.far) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; m.column(lm, x + Math.cos(a) * L.r * 0.95, y + 0.06, z - Math.sin(a) * L.r * 0.95, L.h * 0.62, L.r * 0.1, 'plain'); } m.lathe(L.roof || o.shell || st, [[L.r * 1.12, y + L.h * 0.66], [L.r * 1.12, y + L.h * 0.74], [L.r * 0.7, y + L.h * 0.9], [0.001, y + L.h]], m.far ? 6 : 12, x, z); y += L.h; }
  return y;
}

/** A square tower on (x, z): w wide, floors up it, then a spire or belfry. o: { m, w, d, floors (each { h, win, m }), n (openings a side), cap: 'spire'|'pyramid'|'battlement'|'belfry'|'flat', rise, roof, y0, lines, turrets } */
export function tower(m, x, z, o) {
  const st = o.m || 'brick', w = o.w, d = o.d || w, R = rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2); let y = o.y0 || 0;
  m.faces([R], y, { m: st, n: o.n || 1, edge: o.edge ?? w * 0.12, least: 0.1, floors: o.floors }); for (const f of o.floors) { y += f.h; if (!m.far) m.band(o.trim || st, [R], y - 0.07, 0.07, 0.06); }
  if (o.butt && !m.far) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const H = y - (o.y0 || 0); m.box(o.trim2 || st, w * 0.2, H * 0.92, w * 0.2, x + sx * w * 0.5, o.y0 || 0, z + sz * d * 0.5); m.lathe(o.trim || st, [[w * 0.14, y - H * 0.08], [0.001, y + H * 0.02]], 4, x + sx * w * 0.5, z + sz * d * 0.5, { a0: Math.PI / 4, a1: Math.PI * 2.25 }); }
  const roof = o.roof || 'slate', c = o.cap || 'flat', rise = o.rise || w;
  if (c === 'spire') { const r = w * 0.5; m.cap(roof, [R], y); m.lathe(roof, [[r * 1.02, y], [r * 0.92, y + rise * 0.06], [0.015, y + rise]], 8, x, z, { a0: Math.PI / 8, a1: Math.PI * 2 + Math.PI / 8, lay: typeof roof === 'string' }); if (!m.far) for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.lathe(o.trim || st, [[w * 0.09, y], [w * 0.09, y + w * 0.3], [0.001, y + w * 0.75]], 4, x + sx * w * 0.42, z + sz * d * 0.42, { a0: Math.PI / 4, a1: Math.PI * 2.25 }); }
  else if (c === 'pyramid') { m.hip(roof, w, d, y, rise, x, z, 0.06); }
  else if (c === 'battlement') { m.cap(0x8c8c88, [R], y - 0.02); const n = Math.max(2, Math.round(w / 0.35)); for (let i = 0; i < n; i++) for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { const t = (i + 0.25) / n; m.box(o.trim || st, w / n * 0.55, 0.2, w / n * 0.55, x + (ax + (bx - ax) * t) * (w / 2 - 0.05), y, z + (az + (bz - az) * t) * (d / 2 - 0.05), 'b'); } }
  else m.cap(0x8c8c88, [R], y);
  if (o.cross) m.box(0xc9a24a, 0.03, 0.5, 0.03, x, y + rise, z).box(0xc9a24a, 0.24, 0.03, 0.03, x, y + rise + 0.32, z);
  return y + (c === 'spire' || c === 'pyramid' ? rise : 0.2);
}

/** A church, its front toward +z on z = d / 2: nave with aisles under one gable, windows between buttresses, a tower. o: { m, trim, w, d, eave, rise, bays, roof, win, tower: { x: -1|0|1, z, w, floors, cap, rise }, rose, porch, apse } */
export function church(m, o) {
  const st = o.m || 'brick', tr = o.trim || 'lime', { w, d, eave, rise } = o, n = o.bays || Math.max(3, Math.round(d / 1.1)), R = rect(-w / 2, -d / 2, w / 2, d / 2), pic = o.pic || 'stained';
  const win = o.win || { w: 0.36, y: 0.22, t: 0.86, arch: 1, pic, deep: 0.1, frame: 0.04, trim: tr };
  m.faces([R], 0, (i) => (i === 1 || i === 3 ? { m: st, n, floors: [fl(eave, win)] } : { m: st, n: 1, floors: [fl(eave, null)] }));
  if (!m.far) for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const z = -d / 2 + d * i / n; m.box(st, 0.16, eave * 0.86, 0.16, s * (w / 2 + 0.07), 0, Math.max(-d / 2 + 0.08, Math.min(d / 2 - 0.08, z)), 'b'); }
  m.band(tr, [R], eave - 0.08, 0.08, 0.05); m.gable(o.roof || 'slate', w, rise, d, 0, eave, 0, st, 0.08);
  m.at(0, d / 2, 0, () => { // the west front: doors, a rose or a tall window, a coped gable
    const k = o.door || 3, dw = w / (k + 1.4); for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * dw * 1.25, hh = eave * (i === (k - 1) / 2 ? 0.5 : 0.4); m.box(tr, dw * 0.86, hh * 1.06, 0.1, x, 0, 0.05, 'n'); m.arch('door', dw * 0.6, hh * 0.9, x, 0, 0.112); }
    if (o.rose !== false) { const r = w * 0.17, y = eave * 0.86; m.at(0, 0.03, 0, () => { const N = m.far ? 8 : 16, P = (a, q, z) => [Math.cos(a) * q, y + Math.sin(a) * q, z]; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2; m.quad(tr, P(a, r, 0.05), P(a, r * 1.2, 0.05), P(b, r * 1.2, 0.05), P(b, r, 0.05)); } }); m.pic('rose', [-r, 0.05], [r, 0.05], y - r, y + r); }
    else m.arch(pic, w * 0.24, eave * 0.7, 0, eave * 0.55, 0.03);
    if (!m.far) for (const s of [-1, 1]) { const A = [s * (w / 2 + 0.1), eave - 0.02], T = [0, eave + rise + 0.1], q = (a, b, c, e) => (s < 0 ? m.quad(tr, a, b, c, e) : m.quad(tr, b, a, e, c)); q([A[0], A[1], 0.1], [T[0], T[1], 0.1], [T[0], T[1] + 0.14, 0.1], [A[0], A[1] + 0.14, 0.1]); q([A[0], A[1] + 0.14, 0.1], [T[0], T[1] + 0.14, 0.1], [T[0], T[1] + 0.14, -0.1], [A[0], A[1] + 0.14, -0.1]); }
    m.box(tr, 0.05, 0.5, 0.05, 0, eave + rise + 0.2, 0).box(tr, 0.26, 0.05, 0.05, 0, eave + rise + 0.48, 0);
  });
  if (o.apse) { m.lathe(st, [[w * 0.32, 0], [w * 0.32, eave * 0.9]], m.far ? 6 : 10, 0, -d / 2, { a0: 0, a1: Math.PI }); m.lathe(o.roof || 'slate', [[w * 0.34, eave * 0.9], [0.001, eave * 0.9 + rise * 0.6]], m.far ? 6 : 10, 0, -d / 2, { a0: 0, a1: Math.PI, lay: true }); }
  for (const t of [].concat(o.tower || [])) tower(m, t.x * (w / 2 + (t.out || 0) - (t.in ?? t.w / 2 * 0.6) * Math.sign(t.x || 0) * Math.sign(t.x || 1)), d / 2 - t.w / 2 + (t.z ?? 0.12), { m: st, trim: tr, butt: 1, ...t });
}

/** A modern block of offices: rings, floors of glass or of windows in stone, a setback plant room. o: { m, h (storey), n, ground, glass, win, bay, pier, top, roofMat } -> its height */
export function office(m, rings, o) {
  const st = o.m || 'lime', g = o.ground || 1.1, F = [o.lobby || { h: g, glass: null, win: { w: 0.8, y: 0.04, t: 0.86, pic: o.shop || 'storefront', deep: 0.16 } }]; for (let i = 0; i < o.n; i++) F.push(o.glass ? { h: o.h, glass: o.glass } : fl(o.h, o.win || 'office', o.over || {}, { line: o.line, m: o.m2 && i % 2 ? o.m2 : undefined }));
  const H = F.reduce((s, f) => s + f.h, 0); m.faces(rings, 0, (i, a, b, L, k) => ({ m: st, bay: o.bay || 1.1, edge: o.edge || 0, floors: F, pier: o.pier ? { y: g, t: H, ...o.pier } : null, ...(o.only ? o.only(i, a, b, L, k) : {}) }));
  if (o.pier || o.cor) m.band(o.trim || st, rings, H - 0.02, o.cor || 0.16, o.ck ?? 0.1); const Y = H + (o.pier || o.cor ? (o.cor || 0.16) - 0.02 : 0); m.cap(o.flat ?? roofTone(rings[0]), rings, Y);
  if (o.par !== 0) { const p = o.par || 0.16; m.walls(o.trim || st, rings, Y, Y + p); const inr = rings.map((r) => [...grow(r, -0.07)].reverse()); m.walls(o.trim || st, inr, Y, Y + p); for (let k = 0; k < rings.length; k++) { const r = rings[k], q = grow(r, -0.07); r.forEach((a, i) => { const j = (i + 1) % r.length; m.quad(o.trim || st, [a[0], Y + p, a[1]], [r[j][0], Y + p, r[j][1]], [q[j][0], Y + p, q[j][1]], [q[i][0], Y + p, q[i][1]]); }); } }
  if (o.plant !== 0) { const b = box(rings[0]), w = (b[2] - b[0]) * 0.42, d = (b[3] - b[1]) * 0.36, ph = o.plant || 0.8, cx = (b[0] + b[2]) / 2 + (o.px || 0), cz = (b[1] + b[3]) / 2 + (o.pz || 0); if (inside(rings, cx, cz)) { m.at(cx, cz, 0, () => { m.box(o.pm ?? 0x9b9c98, w, ph, d, 0, 0, 0, 'b'); if (!m.far) { m.pic('vent', [-w * 0.4, d / 2 + 0.01], [-w * 0.1, d / 2 + 0.01], 0.15, ph - 0.12); m.pic('vent', [w * 0.1, d / 2 + 0.01], [w * 0.4, d / 2 + 0.01], 0.15, ph - 0.12); for (const s of [-1, 1]) m.cyl(0x8a8d8b, 0.22, 0.22, 0.2, 10, s * w * 0.25, ph, 0); } }, Y); } }
  return Y;
}
/** f(L) in the frame of a wall from a to b, x along it from its middle, +z out of it. */
export const along = (m, a, b, f) => m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => f(Math.hypot(b[0] - a[0], b[1] - a[1])));
/** Points of an arc about (x, z), from angle a to b (degrees, +z a quarter turn from +x). */
export const arc = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
/** A barrel roof along x: L long from x0, over z = zc -+ r, springing at y; its two ends closed by win (a picture under the arch) in stone. */
export function barrel(m, x0, x1, zc, r, y, rise, o = {}) {
  const n = m.far ? 6 : 14, st = o.m || 'granite', p = (k) => { const a = Math.PI * k / n; return [zc + Math.cos(a) * r, y + Math.sin(a) * rise]; };
  for (let k = 0; k < n; k++) { const [z0, y0] = p(k), [z1, y1] = p(k + 1), mat = o.sky && o.sky.includes(k) && !m.far ? 'pale' : o.roof || 'lead'; m.quad(mat, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], true); if (!m.far && o.ribs) for (let i = 0; i <= o.ribs; i++) { const x = x0 + (x1 - x0) * i / o.ribs; m.quad(st, [x - 0.06, y0 + 0.03, z0], [x + 0.06, y0 + 0.03, z0], [x + 0.06, y1 + 0.03, z1], [x - 0.06, y1 + 0.03, z1]); } }
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const [z0, y0] = p(k), [z1, y1] = p(k + 1), X = s > 0 ? x1 : x0; if (s > 0) m.quad(st, [X, y, z0], [X, y, z1], [X, y1, z1], [X, y0, z0]); else m.quad(st, [X, y, z1], [X, y, z0], [X, y0, z0], [X, y1, z1]); }
  if (o.win) for (const s of [-1, 1]) m.at(s > 0 ? x1 : x0, zc, s * Math.PI / 2, () => m.arch(o.win, r * 1.5, rise * 0.86, 0, y, 0.03, m.far ? 5 : 12));
}

/** A mansard on ring from y up: its slope, dormers every so far, a rail of iron on top. o: { m, inset, rise, flat, every, pic, trim, crest, least, over } -> its top */
export function mansard(m, ring, y, o = {}) {
  const inset = o.inset ?? 0.45, rise = o.rise ?? 1.1, tr = o.trim || 'lime'; m.skirt(o.m || 'slate', [ring], y, inset, rise, o.flat ?? 0x8a8f8e, o.over ?? 0); if (m.far) return y + rise;
  const top = grow(ring, -inset); ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; along(m, a, b, (L) => { if (L < (o.least ?? 1.2)) return; const n = Math.max(1, Math.round(L / (o.every || 1.1))), h = rise * (o.dh ?? 0.52), w = Math.min(0.46, L / n * 0.55), y0 = y + rise * 0.14; for (let k = 0; k < n; k++) { const x = -L / 2 + L * (k + 0.5) / n; m.box(tr, w, h, inset * 0.85, x, y0, -inset * 0.42, 'nb', o.m && typeof o.m === 'string' ? o.m : 'slate'); m.pic(o.pic || 'sash2', [x - w * 0.36, 0.012], [x + w * 0.36, 0.012], y0 + 0.03, y0 + h * 0.86); m.quad(tr, [x - w * 0.62, y0 + h, 0.04], [x + w * 0.62, y0 + h, 0.04], [x, y0 + h + w * 0.36, 0.04], null); } }); });
  if (o.crest) top.forEach((a, i) => along(m, a, top[(i + 1) % top.length], (L) => { const n = Math.max(1, Math.round(L / 0.34)); m.box(0x2a2c2e, L, 0.03, 0.03, 0, y + rise + 0.18, 0, 'b'); for (let k = 0; k <= n; k++) m.box(0x2a2c2e, 0.03, k % 2 ? 0.2 : 0.3, 0.03, -L / 2 + L * k / n, y + rise, 0, 'b'); }));
  return y + rise;
}
/** The box round a ring: [x0, z0, x1, z1]. */
export const box = (r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
const _in = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
export const inside = (rings, x, z) => rings.reduce((s, r) => s !== _in(r, x, z), false);
/** Flags along a roof's edge or before a door. */
export const flags = (m, list, y, h, pic = 'flag') => list.forEach(([x, z, p], i) => m.flag(x, y, z, h, p || pic, 0.4 + (i % 3) * 0.15));
/** A row of trees is a later builder's: here only the walls, benches and lamps that belong to a door. Bollards in a line. */
export const bollards = (m, a, b, n, c = 0x4a4c4c) => { if (!m.far) for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; m.cyl(c, 0.05, 0.05, 0.2, 6, a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t); } };
/** A glazed canopy or awning from the wall z = 0 out to d, w wide, at y. */
export function canopy(m, o) { const { w, d, y, x = 0 } = o; m.box(o.m ?? 0x2f3335, w, o.t || 0.08, d, x, y, d / 2, 'n'); if (o.posts) for (const s of [-1, 1]) m.box(o.m ?? 0x2f3335, 0.06, y, 0.06, x + s * (w / 2 - 0.1), 0, d - 0.1, 'tb'); if (o.glass && !m.far) m.strip('pale', [x - w / 2, d + 0.005], [x + w / 2, d + 0.005], y - 0.1, y); }
/** A beam from p to q ([x, y, z]), w x d thick: leaning columns, braces, fins. */
export function beam(m, st, p, q, w = 0.1, d = w) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, D = [0, 1, 2].map((i) => (q[i] - p[i]) / l), h = Math.hypot(D[0], D[2]), u = h < 1e-3 ? [1, 0, 0] : [-D[2] / h, 0, D[0] / h], v = [u[1] * D[2] - u[2] * D[1], u[2] * D[0] - u[0] * D[2], u[0] * D[1] - u[1] * D[0]];
  const P = (o, s, t) => [0, 1, 2].map((i) => o[i] + u[i] * s * w / 2 + v[i] * t * d / 2), f = (A, B) => m.quad(st, P(p, ...A), P(p, ...B), P(q, ...B), P(q, ...A)); f([-1, 1], [1, 1]); f([1, -1], [-1, -1]); f([1, 1], [1, -1]); f([-1, -1], [-1, 1]);
  m.quad(st, P(q, -1, 1), P(q, 1, 1), P(q, 1, -1), P(q, -1, -1)); return m;
}
/** Walls that lean: from ring a at height ya up to ring b (as many points) at yb; heights may be f(x, z). */
export function loft(m, st, a, ya, b, yb, only) {
  const Y = (y, p) => (typeof y === 'function' ? y(p[0], p[1]) : y); let u = 0; a.forEach((p, i) => { const j = (i + 1) % a.length, q = a[j]; if (!only || only(i)) m.quad(st, [p[0], Y(ya, p), p[1]], [q[0], Y(ya, q), q[1]], [b[j][0], Y(yb, b[j]), b[j][1]], [b[i][0], Y(yb, b[i]), b[i][1]], false, u); u += Math.hypot(q[0] - p[0], q[1] - p[1]); });
}
/** Storeys of glass between slabs that run out past it: flats with balconies. o: { m, n, h, y0, glass, slab, out, rail, ground, only, roof } -> its top */
export function decks(m, ring, o) {
  const st = o.m || 'white', g = o.ground ?? 1.1, G = grow(ring, -(o.out ?? 0.32)); let y = o.y0 || 0; if (g) { m.faces([G], y, { m: o.gm || st, bay: 1.3, floors: [{ h: g, win: { w: 0.8, y: 0.03, t: 0.84, pic: 'storefront', deep: 0.12 } }] }); y += g; }
  for (let i = 0; i < o.n; i++) {
    m.walls(o.glass || 'blue', [G], y + 0.1, y + o.h); if (o.solid && !m.far) m.faces([G], y + 0.1, { m: st, bay: o.solid, floors: [{ h: o.h - 0.1, win: { w: 0.62, y: 0.02, t: 0.96, pic: 'pane', deep: 0.03 } }] });
    if (m.far) m.walls(st, [ring], y, y + 0.2); else { const R = typeof o.wave === 'function' ? o.wave(ring, i) : ring; m.walls(st, [R], y - 0.05, y + 0.12); m.cap(st, [R], y - 0.05, true); m.cap(st, [R], y + 0.12); if (o.rail !== 0) { m.walls(o.rail || 'pale', [grow(R, -0.05)], y + 0.12, y + 0.32); m.walls(o.rail || 'pale', [[...grow(R, -0.06)].reverse()], y + 0.12, y + 0.32); } }
    y += o.h;
  }
  m.walls(st, [ring], y - 0.05, y + 0.16); m.cap(st, [ring], y - 0.05, true); m.cap(o.flat ?? roofTone(ring), [ring], y + 0.16); return y + 0.16;
}
export { grow, rect, tidy, turn, area };
