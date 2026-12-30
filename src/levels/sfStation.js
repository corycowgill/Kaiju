// The railway's end at Fourth and King: thirteen tracks side by side, the platforms between them under their long roofs on green posts, the
// wires and the frames that carry them, trains standing and trains that come and go (they run as sfTransit.js's other lines do). The
// tracks are OpenStreetMap's (assets/levels/sf_streets.json track.rail), at the city's true scale of .2 u a metre: here nothing had to
// be made wider. d runs from the buffers south-westward along the yard, o across it, to the right.
import { smooth } from './sfPaint.js';
import { LEVEL_KIT as LK } from './chicago.js';

const O = [168, 367], A = [-0.7, 0.7141], END = 88; // (at 88 the map ends)
const P = (d, o) => [O[0] + A[0] * d + A[1] * o, O[1] + A[1] * d - A[0] * o], RY = Math.atan2(A[0], A[1]);
const to = (x, z) => [(x - O[0]) * A[0] + (z - O[1]) * A[1], (x - O[0]) * A[1] - (z - O[1]) * A[0]];
const LEFT = (d) => -6.6 + Math.max(0, d - 42) * 0.05, RIGHT = (d) => 8.95 - Math.max(0, d - 40) * 0.09;
const GREEN = smooth(0x5d8a78), CONC = 0xa9a59b, YELLOW = smooth(0xdca62a), ROOF = smooth(0x565c5c), GREY = smooth(0x9aa09f), WOOD = smooth(0x4b453d);

export const inYard = (x, z, pad = 0) => { const [d, o] = to(x, z); return d > 1.5 - pad && d < END && o > LEFT(d) - pad && o < RIGHT(d) + pad; };
/** What the map did not have and a filler stood in for (houses, a lawn) taken off the tracks, before anything is made of the layout. */
export function clearYard(raw) {
  raw.buildings = raw.buildings.filter((b) => !/^fill_b([0-3]|16)$/.test(b.id || '')); // (16: on Willie Mays Plaza)
  const mid = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
  raw.parks = (raw.parks || []).filter((p) => { const R = p.polygon || p.points || []; if (R.length < 3) return true; const m = mid(R); return !(inYard(m[0], m[1], -0.3) && R.every((q) => inYard(q[0], q[1], 6))); });
}

/** Where each track lies at d: o's from left to right. */
function across(J, d) {
  const c = []; for (const r of J.track.rail) for (let i = 0; i + 1 < r.length; i++) { const a = to(...r[i]), b = to(...r[i + 1]); if ((a[0] - d) * (b[0] - d) <= 0 && a[0] !== b[0]) c.push(a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0])); }
  return c.sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 0.12);
}
/** A way from the buffers to the map's edge over the pieces of track, on from piece to piece where they meet; begin: the piece's first point, near. */
function wayOut(J, begin) {
  const S = J.track.rail.map((r) => (to(...r[0])[0] <= to(...r[r.length - 1])[0] ? r : r.slice().reverse())), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let cur = S.slice().sort((a, b) => far(a[0], begin) - far(b[0], begin))[0]; const pts = cur.slice();
  for (let g = 0; g < 8; g++) { const e = pts[pts.length - 1]; cur = S.filter((s) => s !== cur && far(s[0], e) < 0.3).sort((a, b) => far(b[0], b[b.length - 1]) - far(a[0], a[a.length - 1]))[0]; if (!cur) break; pts.push(...cur.slice(1)); }
  return pts;
}
const TRAIN = ['sf_train_cab', 'sf_train_car', 'sf_train_car', 'sf_train_car', 'sf_train_car', '-sf_train_cab'], SHORT = ['sf_train_cab', 'sf_train_car', '-sf_train_cab'];
/** The trains, as lines for sfTransit.js linesOf: [name, points out, how]. still: it only stands there, its head so far along. */
export function trainLines(J, lite) {
  if (!J.track.rail?.length) return []; const cut = (p) => { const o = []; p.forEach((q, i) => { const d = to(...q)[0]; if (d <= 3.2) return; if (i && !o.length) { const a = p[i - 1], e = to(...a)[0], t = (3.2 - e) / (d - e); o.push([a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]); } o.push(q); }); return o; };
  const out = [[168.7, 368.5], [167.6, 367.4], [165.5, 365.2]].slice(0, lite ? 1 : 3).map((b, i) => { const pts = cut(wayOut(J, b)); return { name: 'train' + i, out: pts, back: pts.slice().reverse(), cars: lite ? SHORT : TRAIN, wait: 24 + i * 13 }; });
  if (!lite) for (const [i, b] of [[173.6, 373.4], [170.8, 370.6]].entries()) out.push({ name: 'stand' + i, out: cut(wayOut(J, b)), cars: i ? SHORT : TRAIN, still: 32 - i * 11 });
  return out;
}

/** The yard and its platforms. c: sfTransit.js's hand-over; wires: its Wires. */
export function layStation(c, kit, wires) {
  const { J, addBatch, D, lite } = c, { hard, flat, place } = kit; if (!J.track.rail?.length) return;
  const inside = (d, o) => { const q = P(d, o); return c.inB(q) && !c.shut(...q); };
  // the bed of broken stone, between the two streets
  { const pos = [], uv = [], idx = []; for (let d = 1.6, i = 0; d <= END; d += 3.6, i++) { const a = P(d, LEFT(d)), b = P(d, RIGHT(d)); if (!c.inB(a) || !c.inB(b)) break; pos.push(a[0], 0.052, a[1], b[0], 0.052, b[1]); uv.push(d / 1.6, LEFT(d) / 1.6, d / 1.6, RIGHT(d) / 1.6); if (i) { const v = i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); } }
    addBatch(LK.geom(pos, uv, idx), kit.P.gravel); }
  // rails on their sleepers
  for (const r of J.track.rail) {
    const pts = r.filter((p) => c.inB(p)); if (pts.length < 2) continue; for (const o of [-0.146, 0.146]) addBatch(LK.ribbon(pts, o - 0.014, o + 0.014, 0.084), D.steelDark, false);
    if (!lite) for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az); for (let s = 0.1; s < l; s += 0.24) flat.at(ax + (bx - ax) * s / l, 0.066, az + (bz - az) * s / l, ry, (a) => a.face(WOOD, [-0.25, 0, 0.042], [0.25, 0, 0.042], [0.25, 0, -0.042], [-0.25, 0, -0.042])); }
    else flat.add(WOOD, LK.ribbon(pts, -0.2, 0.2, 0.066));
  }
  // the platforms lie in the wider gaps between two tracks; roofs over the first part of each
  const BAY = 3, gaps = (d) => { const t = across(J, d), g = []; for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > 1.35) g.push([t[i - 1], t[i]]); return g; };
  for (let d = 4.6; d < 50; d += BAY) for (const [a, b] of gaps(d)) {
    const o = (a + b) / 2, w = Math.min(1.12, b - a - 0.68), [x, z] = P(d, o); if (w < 0.5 || !inside(d, o)) continue; const n = Math.round((d - 4.6) / BAY);
    hard.piece(x, z, 1.4, RY, (s) => { // (local z along the yard, x across it)
      s.box(CONC, w, 0.075, BAY, 0, 0.045); for (const e of [-1, 1]) s.box(YELLOW, 0.12, 0.004, BAY, e * (w / 2 - 0.08), 0.12).box(smooth(0xd9d4c6), 0.018, 0.0045, BAY, e * (w / 2 - 0.2), 0.12);
      if (d < 38) {
        s.box(GREEN, 0.055, 0.72, 0.055, 0, 0.12, 0).box(GREEN, 0.075, 0.05, 0.075, 0, 0.12, 0); for (const e of [-1, 1]) s.limb(GREEN, [0, 0.66, 0], [e * 0.24, 0.84, 0], 0.014, 0.014, 4).box(GREEN, w * 0.5, 0.03, 0.03, e * w * 0.25, 0.835, 0).face(ROOF, [0, 0.86, BAY / 2], [e * (w / 2 + 0.06), 0.93, BAY / 2], [e * (w / 2 + 0.06), 0.93, -BAY / 2], [0, 0.86, -BAY / 2]).face(ROOF, [e * (w / 2 + 0.06), 0.93, BAY / 2], [0, 0.86, BAY / 2], [0, 0.86, -BAY / 2], [e * (w / 2 + 0.06), 0.93, -BAY / 2]).box(GREEN, 0.02, 0.045, BAY, e * (w / 2 + 0.06), 0.9);
        s.box('lit', 0.022, 0.014, 0.9, -0.16, 0.828, 0.75).box('lit', 0.022, 0.014, 0.9, 0.16, 0.828, -0.75);
        if (n % 4 === 1) s.box(smooth(0x15181a), 0.56, 0.13, 0.05, 0, 0.66, 0.5).slab('neonY', 0.36, 0.03, 0, 0.71, 0.527); if (n % 3 === 2) s.box(smooth(0x6a5038), 0.13, 0.05, 0.5, 0, 0.17, -0.8).box(smooth(0x3a4144), 0.1, 0.05, 0.03, 0, 0.12, -0.95).box(smooth(0x3a4144), 0.1, 0.05, 0.03, 0, 0.12, -0.65);
      } else if (n % 2) s.cyl(GREY, 0.012, 0.018, 0.85, 6, 0, 0.12, 0, { open: 1 }).box(GREY, 0.3, 0.02, 0.05, 0, 0.96).box('lit', 0.08, 0.012, 0.05, -0.11, 0.95).box('lit', 0.08, 0.012, 0.05, 0.11, 0.95);
    });
  }
  // the buffers at the head of each track
  for (const o of across(J, 6)) { const [x, z] = P(2.7, o); if (inside(2.7, o)) hard.piece(x, z, 0.28, RY, (s) => { s.box(smooth(0xb0392c), 0.42, 0.07, 0.05, 0, 0.17).box(smooth(0xeae6da), 0.1, 0.071, 0.051, -0.1, 0.17).box(smooth(0xeae6da), 0.1, 0.071, 0.051, 0.12, 0.17); for (const e of [-0.146, 0.146]) s.box(GREY, 0.035, 0.18, 0.05, e, 0.05).limb(GREY, [e, 0.2, 0], [e, 0.06, -0.24], 0.014, 0.014, 4); }); }
  // frames over all the tracks, and the wires they carry
  const frames = []; for (let d = 9; d < 84; d += lite ? 18 : 9.2) {
    const t = across(J, d); if (t.length < 2) continue; const l = Math.max(t[0] - 0.55, LEFT(d) + 0.1), r = Math.min(t[t.length - 1] + 0.55, RIGHT(d) - 0.1), m = (l + r) / 2, w = r - l; if (!inside(d, l) || !inside(d, r)) continue; const [x, z] = P(d, m); frames.push(d);
    place('wire frame', x, z, RY, [w, 0.16, 1.62], (s) => { for (const e of [-1, 1]) s.box(GREY, 0.07, 1.62, 0.09, e * w / 2); for (const y of [1.42, 1.56]) s.box(GREY, w, 0.025, 0.05, 0, y); const n = Math.round(w / 0.42); for (let i = 0; i < n; i++) s.limb(GREY, [(i / n - 0.5) * w, i % 2 ? 1.44 : 1.57, 0], [((i + 1) / n - 0.5) * w, i % 2 ? 1.57 : 1.44, 0], 0.009, 0.009, 3); for (const o of t) s.box(GREY, 0.014, 0.15, 0.014, o - m, 1.28).box(smooth(0x6a4a34), 0.03, 0.05, 0.03, o - m, 1.33); }, { hp: 40, soft: true, name: 'Railway Wires', tint: 0x9aa09f });
  }
  for (const r of J.track.rail) for (let i = 0; i + 1 < r.length; i++) { const a = r[i], b = r[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 6)); for (let k = 0; k < n; k++) { const p = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t], q = p(k / n, 1.25), e = p((k + 1) / n, 1.25); if (c.inB([q[0], q[2]]) && c.inB([e[0], e[2]]) && to(q[0], q[2])[0] > 5) { wires.add([q, e], 0.005); if (!lite) wires.add([p(k / n, 1.4), p((k + 0.5) / n, 1.33), p((k + 1) / n, 1.4)], 0.004); } } }
  // a fence of wire along both streets
  for (const side of [LEFT, RIGHT]) for (let d = 3; d < 80; d += 1.5) { const o = side(d), [x, z] = P(d + 0.75, o); if (!inside(d + 0.75, o) || c.streets.on(x, z, 0.05)) continue; hard.piece(x, z, 0.75, RY, (s) => { s.box(GREY, 0.02, 0.46, 0.02, 0, 0.04, -0.75).box(GREY, 0.014, 0.014, 1.5, 0, 0.48).box(GREY, 0.01, 0.01, 1.5, 0, 0.1); if (!lite) for (let i = 0; i < 10; i++) for (const u of [0, 1]) s.limb(GREY, [0, 0.1 + u * 0.38, -0.75 + i * 0.15], [0, 0.48 - u * 0.38, -0.6 + i * 0.15], 0.003, 0.003, 3); }, 0); }
}
