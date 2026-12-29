// The Columbia Yacht Club, at the foot of Randolph Street: its clubhouse is a ship, the MV Abegweit of 1947, once the railway
// ferry to Prince Edward Island, 113 m long, lying bow to the shore along the south wall of DuSable Harbor. Her outline, the two
// gangways and the club's long dock are from the survey (OpenStreetMap), the ship from photographs.
// Units: .2 u a metre. +X east, -Z north. The lake stands at y .2.
//
// She goes down in three lengths (each a Building, bulkheads where they part), the docks length by length.
import * as THREE from 'three';
import { geo } from './grantPark.js';
import { Paint, quads, stone, makers } from './museumCampus.js';

const NAVY = 0x27324f, RUB = 0x2f3b5a, WHITE = 0xe2e2dc, CREAM = 0xd2d1c8, DECK = 0x8d8577, RED = 0xb3262a, BLACK = 0x23262a, DARK = 0x1d242b, INK = 0x1c2030;
const STEEL = 0x9a9d9c, PLANK = 0x9b9384, POST = 0x5a5148, RUST = 0x6f4a35, GREEN = 0x3f6b4c, ROPE = 0xcabf9f;
const X0 = 133.9, L = 22.9, ZC = -175.5; // her stem, her length, her middle line
const CUTS = [0, 8.4, 15.8, L];

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const along = (table, u) => { for (let i = 1; i < table.length; i++) if (u <= table[i][0]) { const [a, p] = table[i - 1], [b, q] = table[i]; return lerp(p, q, (u - a) / (b - a)); } return table[table.length - 1][1]; };
/** Half her beam at the deck, u from the stem. */
const BEAM = [[0, 0.05], [0.3, 0.42], [0.8, 0.8], [1.7, 1.18], [2.9, 1.52], [4.3, 1.74], [6, 1.8], [18.6, 1.8], [20.4, 1.62], [21.6, 1.3], [22.4, 0.85], [22.8, 0.4], [L, 0.12]];
const NAVY_TOP = [[0, 1.98], [2, 1.8], [5, 1.62], [9, 1.52], [L, 1.5]], SHEER = [[0, 2.62], [1.3, 2.5], [1.55, 2.22], [4, 2.12], [L, 2.12]];
/** ...and at a height: the stem rakes and the bow flares, the stern is cut under. s: her station; hull(s, y) = [where it is, half her beam there]. */
const _t = (y) => clamp((y - 0.1) / 1.9, 0, 1), _a = (y) => 1.05 * (1 - _t(y)) - Math.max(0, y - 2) * 0.12, _b = (y) => 0.5 * (1 - _t(y));
const wide = (s, y) => along(BEAM, s) * (s < 7 ? lerp(lerp(0.62, 1, _t(y)), 1, s / 7) : 1);
const hull = (s, y) => [s < 6 ? s + _a(y) * (1 - s / 6) : s > 18 ? s - _b(y) * (s - 18) / (L - 18) : s, wide(s, y)];
function half(u, y) { const a = _a(y), b = _b(y); return wide(clamp(u < 6 ? (u - a) / (1 - a / 6) : u > 18 ? 18 + (u - 18) / (1 - b / (L - 18)) : u, 0, L), y); }
/** A surface in rows, at(i, j) -> [x, y, z] for i along and j up, smooth, its outside to the south (or, turned, to the north). */
function sheet(n, m, at, turn) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { pos.push(...at(i, j)); uv.push(0, 0); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + 1, r = p + n + 1, t = r + 1; if (turn) idx.push(p, r, q, q, r, t); else idx.push(p, q, r, q, t, r); }
  const g = geo(pos, new Array(pos.length).fill(0), uv, idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) < 0.5) N.setXYZ(i, 0, 0, turn ? -1 : 1);
  return g;
}

/** Letters of strokes, on a grid 4 wide and 6 high. */
const FONT = { A: '0024 2440 1232', B: '0006 0626 2636 3634 3433 3303 3342 4240 4000', C: '4606 0600 0040', E: '4606 0600 0040 0333', G: '4606 0600 0040 4043 4323', H: '0006 4046 0343', I: '2026', L: '0600 0040', M: '0006 0623 2346 4640', O: '0006 0646 4640 4000', T: '0646 2620', U: '0600 0040 4046', W: '0610 1023 2330 3046', Y: '0623 4623 2320' };
FONT.A = '0026 2640 1232';
/** Writes along a side of her: from u0 toward u1, h high, its foot at y; out(u): how far out the wall stands there. side: -1 north, 1 south. */
function write(a, color, text, uMid, y, h, side, out) {
  const step = h * 0.92, w = h * 0.62, W = (text.length - 1) * step + w, dir = side; // (read from outside: eastward on the south side, westward on the north)
  const list = [], th = h * 0.085;
  [...text].forEach((ch, i) => {
    const at = (p) => { const s = -W / 2 + i * step + p[0] / 4 * w, u = uMid + dir * s; return [u, y + p[1] / 6 * h, side * (out(u) + 0.018)]; };
    for (const s of (FONT[ch] || '').split(' ')) {
      if (!s) continue;
      const p = [+s[0], +s[1]], q = [+s[2], +s[3]], A = at(p), B = at(q), dx = (q[0] - p[0]) / 4 * w, dy = (q[1] - p[1]) / 6 * h, l = Math.hypot(dx, dy) || 1, nx = -dy / l * th, ny = dx / l * th, ex = dx / l * th * 0.9, ey = dy / l * th * 0.9;
      const c = (P, m, e) => [P[0] + dir * (nx * m + ex * e), P[1] + ny * m + ey * e, P[2]];
      list.push([c(A, -1, -1), c(B, -1, 1), c(B, 1, 1), c(A, 1, -1)]);
    }
  });
  a.add(color, quads(list));
}

/** One length of her, u from..to, about its own middle. */
function length(u0, u1, lite, winter) {
  const a = new Paint(), first = u0 === 0, last = u1 === L, has = (u) => u >= u0 && u < u1, mid = (u0 + u1) / 2;
  const us = [u0]; { const s = lite ? 1.1 : 0.55; for (let u = u0; u < u1 - 1e-3;) { u += u < 2.2 || u > 20 ? s * 0.5 : u > 6.2 && u < 18 ? s * 2.4 : s; us.push(Math.min(u, u1)); } if (us.length > 2 && us[us.length - 1] - us[us.length - 2] < 0.05) us.splice(us.length - 2, 1); }
  // ---- walls that follow a plan: w(u, y) half wide, from lo(u) to hi(u) ----
  const skin = (color, w, lo, hi, list = us) => { for (const s of [-1, 1]) a.add(color, sheet(list.length - 1, 1, (i, j) => { const u = list[i], y = j ? hi(u) : lo(u); return [u, y, s * w(u, y)]; }, s < 0)); };
  const plate = (color, ...rows) => { for (const s of [-1, 1]) a.add(color, sheet(us.length - 1, rows.length - 1, (i, j) => { const y = rows[j](us[i]), [u, w] = hull(us[i], y); return [u, y, s * w]; }, s < 0)); };
  const deck = (color, w, y, list = us) => { const q = []; for (let i = 1; i < list.length; i++) { const p = list[i - 1], r = list[i]; q.push([[p, y(p), w(p)], [r, y(r), w(r)], [r, y(r), -w(r)], [p, y(p), -w(p)]]); } a.add(color, quads(q)); };
  const top = (u) => along(NAVY_TOP, u), rail = (u) => along(SHEER, u), k = (v) => () => v;
  plate(RUST, k(-0.4), k(0.26)); plate(NAVY, k(0.26), k(0.7), k(1.15), top); plate(WHITE, top, rail);
  if (first) for (const [c, lo, hi] of [[NAVY, 0.26, 1.98], [WHITE, 1.98, 2.62]]) a.add(c, quads([[[hull(0, lo)[0], lo, -0.05], [hull(0, lo)[0], lo, 0.05], [hull(0, hi)[0], hi, 0.05], [hull(0, hi)[0], hi, -0.05]]]));
  if (last) for (const [c, lo, hi] of [[RUST, -0.4, 0.26], [NAVY, 0.26, 1.5], [WHITE, 1.5, 2.12]]) { const [p, w] = hull(L, lo), [r, v] = hull(L, hi); a.add(c, quads([[[p, lo, w], [p, lo, -w], [r, hi, -v], [r, hi, v]]])); }
  if (first) deck(CREAM, (u) => half(u, 2.5) - 0.01, k(2.46), us.filter((u) => u < 1.3)); // (the forecastle's head)
  deck(DECK, (u) => half(u, 2.1) - 0.02, k(2.1));
  for (const [end, u, s] of [[first, u0, -1], [last, u1, 1]]) if (!end) { // a bulkhead where she parts
    const y = [-0.4, 0.95, 2.1], q = [];
    for (let i = 1; i < 3; i++) { const h0 = half(u, y[i - 1]), h1 = half(u, y[i]), Q = [[u, y[i - 1], h0], [u, y[i - 1], -h0], [u, y[i], -h1], [u, y[i], h1]]; q.push(s > 0 ? Q : Q.reverse()); }
    a.add(DARK, quads(q));
  }
  // ---- a storey: from a to b, W half wide (never past the hull), its front rounded over f, windows along it ----
  const storey = (A, B, y0, y1, W, f, o = {}) => {
    const p0 = Math.max(A, u0), p1 = Math.min(B, u1); if (p1 - p0 < 0.05) return null;
    const w = (u) => Math.min(half(u, 2.1) - (o.inset || 0), W) * (u < A + f ? Math.sqrt(Math.max(0.0004, 1 - ((A + f - u) / f) ** 2)) : 1);
    const list = []; { const n = lite ? 5 : 10; for (let i = 0; i <= n; i++) { const u = A + f * (1 - Math.cos(i / n * Math.PI / 2)); if (u >= p0 - 1e-6 && u <= p1) list.push(u); } if (!list.length) list.push(p0); for (let u = Math.max(A + f, p0) + 0.8; u < p1 - 0.1; u += 0.8) list.push(u); list.push(p1); }
    skin(o.color || WHITE, w, k(y0), k(y1), list); deck(o.roof || CREAM, w, k(y1), list);
    if (o.eave) { const e = (u) => w(u) + o.eave; skin(WHITE, e, k(y1), k(y1 + 0.05), list); deck(o.roof || CREAM, e, k(y1 + 0.05), list); const q = []; for (let i = 1; i < list.length; i++) for (const s of [-1, 1]) { const r = list[i - 1], t = list[i], Q = [[r, y1, s * w(r)], [t, y1, s * w(t)], [t, y1, s * e(t)], [r, y1, s * e(r)]]; q.push(s < 0 ? Q : Q.reverse()); } a.add(CREAM, quads(q)); }
    for (const [u, s] of [[p0, -1], [p1, 1]]) if (s > 0 || p0 > A + 0.01) { const h = w(u), Q = [[u, y0, h], [u, y0, -h], [u, y1, -h], [u, y1, h]]; a.add(s > 0 && p1 === B ? WHITE : DARK, quads([s > 0 ? Q : Q.reverse()])); }
    return w;
  };
  /** Panes along a wall, each pw long with a gap between, both sides, from A to B. */
  const panes = (w, A, B, y0, y1, pw, gap, color = DARK, slant = 0) => {
    if (!w) return; const q = []; let u = Math.max(A, u0 + 0.05); const E = Math.min(B, u1 - 0.05);
    const go = (from, d) => { let v = from; for (let i = 0; i < 6; i++) { const dw = w(Math.min(v + 0.01, E)) - w(v); v += d / 6 / Math.hypot(1, dw / 0.01); } return v; };
    while (u < E - 0.02) {
      const v = Math.min(E, go(u, pw));
      for (const s of [-1, 1]) { const [p, r] = s > 0 ? [u, v] : [v, u], c = (t, y) => [t - (t < A + 1.5 ? 0.02 : 0) - (y > y0 ? slant : 0), y, s * (w(t) + 0.016)]; q.push([c(p, y0), c(r, y0), c(r, y1), c(p, y1)]); }
      u = go(v, gap);
    }
    if (q.length) a.add(color, quads(q));
  };
  const ports = (A, B, step, y, r = 0.045) => { if (lite) step *= 2; for (let u = A; u < B; u += step) if (has(u)) for (const s of [-1, 1]) a.add(DARK, new THREE.CircleGeometry(r, 7), u, y, s * (half(u, y) + 0.014), s > 0 ? 0 : Math.PI); };
  const fence = (w, A, B, y, h = 0.2) => { // a railing, both sides
    const p = Math.max(A, u0), r = Math.min(B, u1); if (r - p < 0.1) return; const n = Math.max(1, Math.round((r - p) / (lite ? 1.4 : 0.55)));
    for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const u = lerp(p, r, i / n), z = s * w(u); a.box(WHITE, 0.018, h, 0.018, u, y, z); if (i < n) { const v = lerp(p, r, (i + 1) / n), z1 = s * w(v); for (const t of lite ? [1] : [0.5, 1]) a.limb(WHITE, [u, y + h * t, z], [v, y + h * t, z1], 0.009, 0.009, 3); } }
  };

  // ---- the hull's own: portholes, rubbing strakes, the anchors' pockets, her name ----
  ports(4.6, 21.5, 0.62, 1.86); ports(6, 14, 0.95, 1.28, 0.04);
  for (const [A, B, y] of [[3.0, 9.4, 1.18], [3.8, 8.6, 0.86], [17, 21, 1.0]]) { const p = Math.max(A, u0), r = Math.min(B, u1); if (r - p > 0.2) { const n = Math.ceil((r - p) / 1.2); for (let i = 0; i < n; i++) { const u = lerp(p, r, i / n), v = lerp(p, r, (i + 1) / n); for (const s of [-1, 1]) a.limb(RUB, [u, y, s * half(u, y)], [v, y, s * half(v, y)], 0.045, 0.045, 5); } } }
  if (first) {
    const side = (u, y) => half(u, y), tilt = (u) => Math.atan2(half(u + 0.2, 1.4) - half(u - 0.2, 1.4), 0.4);
    for (const s of [-1, 1]) {
      a.add(DARK, new THREE.BoxGeometry(0.5, 0.26, 0.08), 1.55, 1.32, s * side(1.55, 1.32), -s * tilt(1.55)); a.limb(RUB, [1.3, 1.24, s * (side(1.3, 1.24) + 0.02)], [1.85, 1.24, s * (side(1.85, 1.24) + 0.02)], 0.09, 0.09, 6);
      for (const u of [0.75, 2.1, 3.3]) a.add(BLACK, new THREE.BoxGeometry(0.2, 0.07, 0.03), u, u < 1 ? 2.3 : 2.02, s * side(u, 2.1), -s * tilt(u));
      write(a, INK, 'ABEGWEIT', 2.95, 1.86, 0.15, s, (u) => half(u, 1.95));
    }
    // the fore deck: windlass, bitts, the flag on its staff, the little crane like a crook
    a.box(STEEL, 0.4, 0.16, 0.7, 2.1, 2.1, 0); a.cyl(BLACK, 0.09, 0.09, 0.2, 8, 1.75, 2.1, 0.32); a.cyl(BLACK, 0.09, 0.09, 0.2, 8, 1.75, 2.1, -0.32); a.box(WHITE, 0.5, 0.22, 0.4, 3.0, 2.1, 0);
    a.cyl(WHITE, 0.012, 0.022, 1.25, 5, 0.16, 2.6, 0); a.add(RED, new THREE.BoxGeometry(0.42, 0.26, 0.015), 0.38, 3.68, 0.03, 0.25); a.box(WHITE, 0.1, 0.1, 0.03, 0.36, 3.63, 0.03, 0.25);
    a.cyl(WHITE, 0.03, 0.035, 0.6, 6, 1.35, 2.2, 0.3); a.add(WHITE, new THREE.TorusGeometry(0.2, 0.028, 5, lite ? 6 : 10, Math.PI), 1.15, 2.8, 0.3);
    fence((u) => half(u, 2.2) - 0.03, 1.65, 4.1, 2.2, 0.16);
  }
  // ---- the lounge deck: swept windows forward, then a plain white side with doors and portholes ----
  const w1 = storey(3.9, 21.9, 2.12, 2.66, 1.8, 1.5, { inset: 0.03 });
  if (first) panes(w1, 3.96, 7.9, 2.24, 2.52, 0.42, 0.045);
  ports(9, 15.6, 0.7, 2.4, 0.05); if (last || u1 > 15) panes(w1, 16.2, 21.6, 2.28, 2.5, 0.16, 0.2);
  // ---- the promenade: the long row of big windows under the boats ----
  const w2 = storey(4.35, 18.8, 2.7, 3.16, 1.66, 1.4, { eave: 0.13 });
  if (first) { panes(w2, 4.5, 8.3, 2.84, 3.04, 0.26, 0.05); const e = (u) => Math.min(half(u, 2.1), 1.8) * Math.sqrt(Math.max(0.02, 1 - clamp((5.3 - u) / 1.42, 0, 1) ** 2)); const list = [3.9, 4.0, 4.2, 4.5, 4.9, 5.4, 6.4, 7.4]; skin(WHITE, e, k(2.6), k(2.84), list); }
  panes(w2, 8.4, 18.6, 2.82, 3.05, 0.4, 0.09);
  // ---- the bridge: as wide as she is, its front one long curve of windows ----
  if (first) {
    const B0 = 4.75, B1 = 8.05, w3 = storey(B0, B1, 3.2, 3.98, 1.84, 1.35, { eave: 0.05 });
    panes(w3, B0 + 0.004, B1 - 0.15, 3.64, 3.86, 0.17, 0.05);
    skin(CREAM, (u) => w3(u) + 0.03, k(3.58), k(3.61), [B0, 4.78, 4.87, 5.02, 5.25, 5.6, 6.1, B1]);
    for (const s of [-1, 1]) { write(a, RED, 'COLUMBIA YACHT CLUB', 6.62, 3.34, 0.115, s, () => 1.85); a.add(RED, new THREE.ConeGeometry(0.07, 0.24, 3), 6.7 + s * 1.26, 3.4, s * 1.862, 0, 0, -s * Math.PI / 2, 1, 1, 0.12); }
    fence((u) => w3(clamp(u, B0 + 0.05, B1)) + 0.02, B0 + 0.1, B1 - 0.05, 4.03, 0.2); for (const x of [B0 + 0.1, B1 - 0.05]) a.limb(WHITE, [x, 4.23, -w3(x)], [x, 4.23, w3(x)], 0.009, 0.009, 3);
    // the mast, the red radars on their posts, the red ring of the direction finder, aerials
    a.cyl(WHITE, 0.03, 0.07, 2.5, 7, 6.5, 4.03, 0); a.limb(WHITE, [6.5, 5.95, -0.42], [6.5, 5.95, 0.42], 0.018, 0.018, 4); a.limb(WHITE, [6.5, 5.5, -0.24], [6.5, 5.5, 0.24], 0.018, 0.018, 4); a.cyl(WHITE, 0.008, 0.012, 0.5, 4, 6.5, 6.5, 0);
    for (const s of [-1, 1]) a.limb(STEEL, [6.5, 5.95, 0], [7.9, 4.1, s * 1.5], 0.007, 0.007, 3);
    for (const [x, z, r] of [[5.6, 0.85, 0.4], [5.6, -0.85, -0.3], [6.85, 0.15, 1.1]]) { a.cyl(RED, 0.05, 0.09, 0.42, 6, x, 4.03, z); a.box(RED, 0.16, 0.13, 0.16, x, 4.45, z); a.box(WHITE, 0.06, 0.05, 0.62, x, 4.6, z, r); }
    a.add(RED, new THREE.TorusGeometry(0.13, 0.016, 5, lite ? 8 : 14), 5.35, 4.42, 0, Math.PI / 2); a.cyl(RED, 0.02, 0.02, 0.27, 4, 5.35, 4.03, 0);
    for (const [x, z] of [[7.6, 1.4], [7.7, -1.4], [7.8, 0.6]]) a.cyl(STEEL, 0.006, 0.01, 0.7, 3, x, 4.03, z);
    a.box(WHITE, 0.7, 0.2, 0.8, 7.4, 4.03, -0.2);
  }
  // ---- the boat deck: lifeboats in their davits, vents, the lift's glass tower, the red funnel, the black mast ----
  fence(() => 1.72, 8.3, 18.7, 3.21, 0.17);
  if (last) { a.limb(WHITE, [18.7, 3.38, -1.72], [18.7, 3.38, 1.72], 0.009, 0.009, 3); fence((u) => half(u, 2.1) - 0.08, 18.9, 22.5, 2.66, 0.18); }
  for (const u of [9.5, 11.6]) if (has(u)) for (const s of [-1, 1]) {
    const z = s * 1.42;
    a.add(WHITE, new THREE.SphereGeometry(0.25, lite ? 8 : 14, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), u, 3.72, z, 0, 0, 0, 2.6, 1.15, 1.0); a.add(CREAM, new THREE.SphereGeometry(0.25, lite ? 8 : 14, 3, 0, Math.PI * 2, 0, Math.PI / 2), u, 3.72, z, 0, 0, 0, 2.55, 0.36, 0.96); a.limb(RED, [u - 0.45, 3.7, z + s * 0.2], [u + 0.45, 3.7, z + s * 0.2], 0.012, 0.012, 3); a.box(STEEL, 0.06, 0.2, 0.3, u - 0.45, 3.2, z); a.box(STEEL, 0.06, 0.2, 0.3, u + 0.45, 3.2, z);
    for (const d of [-0.68, 0.68]) { a.limb(WHITE, [u + d, 3.2, s * 1.0], [u + d, 3.85, s * 1.12], 0.035, 0.03, 5); a.limb(WHITE, [u + d, 3.85, s * 1.12], [u + d * 0.95, 4.12, s * 1.42], 0.03, 0.022, 5); a.limb(STEEL, [u + d * 0.95, 4.12, s * 1.42], [u + d * 0.8, 3.72, z], 0.007, 0.007, 3); }
  }
  if (has(14)) {
    // (the funnel leans a little aft; on each side of it the club's C, white)
    a.add(RED, new THREE.CylinderGeometry(0.42, 0.5, 1.0, lite ? 9 : 14), 14.1, 3.7, 0.1, 0, 0, -0.07, 1.25, 1, 0.8); a.add(BLACK, new THREE.CylinderGeometry(0.43, 0.43, 0.13, lite ? 9 : 14), 14.14, 4.25, 0.1, 0, 0, -0.07, 1.25, 1, 0.8);
    for (const s of [-1, 1]) a.add(WHITE, new THREE.TorusGeometry(0.17, 0.035, 4, lite ? 8 : 14, Math.PI * 1.5), 14.1, 3.72, 0.1 + s * 0.385, s > 0 ? 0 : Math.PI, 0, Math.PI / 4);
    a.box('glass', 0.5, 1.02, 0.5, 14.95, 3.2, -0.72); for (const d of [-0.25, 0.25]) for (const e of [-0.25, 0.25]) a.box(WHITE, 0.04, 1.08, 0.04, 14.95 + d, 3.2, -0.72 + e); a.box(WHITE, 0.58, 0.07, 0.58, 14.95, 4.24, -0.72); for (const y of [3.52, 3.88]) a.box(WHITE, 0.53, 0.025, 0.53, 14.95, y, -0.72);
    a.box(WHITE, 1.5, 0.34, 1.1, 12.9, 3.2, 0); a.box(CREAM, 0.6, 0.2, 0.5, 12.8, 3.54, 0);
    a.cyl(BLACK, 0.018, 0.04, 2.2, 6, 13.1, 3.5, 0); a.limb(BLACK, [13.1, 5.1, -0.22], [13.1, 5.1, 0.22], 0.012, 0.012, 4);
  }
  for (const [u, z] of [[8.8, 0.35], [10.6, -0.3], [12, 0.45], [16.6, 0.7], [17.4, -0.6]]) if (has(u)) { a.cyl(WHITE, 0.07, 0.07, 0.4, 7, u, 3.2, z); a.ball(WHITE, 0.12, u - 0.03, 3.66, z, 1, 1, 1, 7); a.add(DARK, new THREE.CircleGeometry(0.08, 7), u - 0.155, 3.66, z, -Math.PI / 2); }
  if (has(16.9)) { a.box(WHITE, 0.9, 0.26, 1.2, 16.3, 3.2, -0.1); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { a.cyl(CREAM, 0.13, 0.13, 0.02, 7, 17.5 + i * 0.42, 3.36, s * 0.95); a.cyl(STEEL, 0.012, 0.012, 0.16, 4, 17.5 + i * 0.42, 3.2, s * 0.95); } }
  if (last) {
    // the after deck, under its white awnings (put away in the winter), and the open mouth the trains went in by
    if (!winter) for (const [x, w] of [[19.7, 1.25], [21.0, 1.0]]) { a.add(WHITE, new THREE.ConeGeometry(0.92, 0.42, 4, 1, true), x, 3.4, 0, Math.PI / 4, 0, 0, w * 0.75, 1, w * 1.15); for (const d of [-1, 1]) for (const e of [-1, 1]) a.cyl(STEEL, 0.014, 0.014, 0.55, 4, x + d * w * 0.46, 2.66, e * w * 0.7); }
    for (const s of [-1, 1]) { a.add(DARK, new THREE.BoxGeometry(0.62, 0.44, 0.05), 21.5, 2.38, s * (w1(21.5) - 0.005), s * 0.2); a.add(BLACK, new THREE.BoxGeometry(0.2, 0.07, 0.03), 21.9, 1.8, s * half(21.9, 1.8), s * 0.45); }
    a.cyl(WHITE, 0.012, 0.02, 0.8, 5, 22.3, 2.66, 0); a.box(RED, 0.4, 0.24, 0.015, 22.5, 3.18, 0, 0.2); a.box(0x2a3560, 0.17, 0.12, 0.02, 22.4, 3.3, 0, 0.2);
  }
  // (the shell door the gangway comes to, on the north side; the ladder on the south)
  for (const u of [7.1, 14.0]) if (has(u)) { a.box(CREAM, 0.42, 0.5, 0.04, u, 1.62, -(half(u, 1.8) + 0.005)); a.box(DARK, 0.3, 0.4, 0.05, u, 1.66, -(half(u, 1.8) + 0.008)); }
  if (has(11)) { a.box(WHITE, 0.4, 0.5, 0.03, 10.6, 0.95, half(10.6, 1.2) + 0.01); for (const d of [-0.07, 0.07]) a.box(CREAM, 0.02, 1.7, 0.02, 11.2 + d, 0.95, half(11.2, 1.6) + 0.03); }
  for (const g of a.list) g.translate(-mid, 0, 0);
  return a;
}

/** A floating dock from a to b, w wide, about its middle: planks, a pale edge, piles, and a pedestal lamp here and there. */
function dock(a, b, w, piles, lite) {
  const p = new Paint(), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(l / 0.9));
  p.box(STEEL, l, 0.16, w, 0, 0.14, 0); p.box(PLANK, l - 0.04, 0.03, w - 0.1, 0, 0.3, 0);
  if (!lite) for (let i = 1; i < n * 2; i++) p.box(POST, 0.015, 0.004, w - 0.1, -l / 2 + l * i / n / 2, 0.329, 0);
  if (piles) for (let i = 0; i <= n; i += lite ? 6 : 3) for (const s of [-1, 1]) if ((i / 3 + (s > 0 ? 1 : 0)) % 2 < 1) p.cyl(POST, 0.055, 0.055, 1.1, 6, clamp(-l / 2 + l * i / n, -l / 2 + 0.1, l / 2 - 0.1), -0.2, s * (w / 2 + 0.03));
  if (piles) for (let i = 1; i < n; i += 4) { p.cyl(WHITE, 0.05, 0.05, 0.24, 6, -l / 2 + l * i / n, 0.33, w / 2 - 0.14); p.cyl(GREEN, 0.06, 0.05, 0.05, 6, -l / 2 + l * i / n, 0.57, w / 2 - 0.14); }
  return { p, l, ry };
}

/** The slab in the lake that the survey has for her: she floats, so it is water. */
export const isHull = (ring) => { const n = ring.length, x = ring.reduce((s, p) => s + p[0], 0) / n, z = ring.reduce((s, p) => s + p[1], 0) / n; return Math.hypot(x - 145.4, z - ZC) < 4 && ring.every((p) => p[0] > X0 - 1 && p[0] < X0 + L + 1); };
/** Where the club's own boats lie, [x, z, heading, kind]: along the long dock and its fingers. */
export const CLUB_BOATS = [[142.0, -168.6, 1.57, 'power'], [142.05, -164.2, 1.57, 'sail'], [138.5, -166.6, -1.57, 'sail'], [138.55, -162.0, 1.57, 'power'], [136.6, -157.6, 0.42, 'sail'], [135.2, -152.3, 0.42, 'power'], [140.0, -153.2, -1.17, 'sail']];

/** Builds it all. c: what chicago.js hands buildGrantPark; c.whole: the phones' one mesh. */
export function buildYachtClub(c) {
  const { lite, winter, ring } = c, few = !!ring, NAME = 'Columbia Yacht Club'; stone();
  const { place } = makers(c, c.whole);
  for (let i = 0; i < 3; i++) {
    const u0 = CUTS[i], u1 = CUTS[i + 1];
    const b = place('columbia_yacht_club_' + ['bow', 'midships', 'stern'][i], X0 + (u0 + u1) / 2, ZC, u1 - u0, 3.6, [4.1, 3.6, 3.1][i], length(u0, u1, lite || !!ring, winter), [95, 90, 80][i], { landmark: 'columbia_yacht_club', name: NAME, tint: 0xb9bcc4 });
    b.onWater = true; // (afloat, on purpose)
  }
  if (few) return; // (a title match, half a mile off, has its crowd to draw: the ship alone)

  // ---- the two gangways from the harbour wall, with their landings, and the mooring block off her bow ----
  const g = new Paint();
  const G = 144, H = -178.6; // (their middle)
  for (const [x0, z0, x1, z1, y1] of [[139.6, -179.2, 141.0, -177.32, 1.72], [146.7, -179.2, 147.9, -177.32, 1.72]]) {
    const A = [x0 - G, 0.5, z0 - H], B = [x1 - G, y1, z1 - H], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz), nx = -dz / l * 0.16, nz = dx / l * 0.16;
    g.add(STEEL, quads([[[A[0] - nx, A[1], A[2] - nz], [A[0] + nx, A[1], A[2] + nz], [B[0] + nx, B[1], B[2] + nz], [B[0] - nx, B[1], B[2] - nz]], [[A[0] + nx, A[1] - 0.03, A[2] + nz], [A[0] - nx, A[1] - 0.03, A[2] - nz], [B[0] - nx, B[1] - 0.03, B[2] - nz], [B[0] + nx, B[1] - 0.03, B[2] + nz]]]));
    for (const s of [-1, 1]) {
      const at = (t, h) => [lerp(A[0], B[0], t) + nx * s, lerp(A[1], B[1], t) + h, lerp(A[2], B[2], t) + nz * s];
      for (const h of [0, 0.1, 0.22]) g.limb(WHITE, at(0, h), at(1, h), 0.014, 0.014, 4);
      for (let i = 0; i <= 6; i++) { g.limb(WHITE, at(i / 6, 0), at(i / 6, 0.22), 0.01, 0.01, 3); if (i < 6 && !lite) g.limb(WHITE, at(i / 6, i % 2 ? 0.22 : 0), at((i + 1) / 6, i % 2 ? 0 : 0.22), 0.008, 0.008, 3); }
    }
    g.box(STEEL, 0.6, 0.3, 0.6, A[0], 0.2, A[2]); g.box(CREAM, 0.34, 0.42, 0.24, A[0] - 0.65, 0.22, A[2]);
  }
  // globe lamps along the wall
  for (const x of [134.2, 137.4, 143.6, 150.6, 154.6]) { g.cyl(STEEL, 0.03, 0.05, 1.0, 6, x - G, 0.2, -179.55 - H); g.ball(WHITE, 0.09, x - G, 1.28, -179.55 - H, 1, 1.15, 1, 7); }
  place('yacht_club_gangways', 143.7, -178.5, 8.6, 2.2, 1.6, g, 10, { landmark: 'yacht_club_gangway', name: NAME, at: [G, H], tint: 0xc3c8ca });
  const m = new Paint(); // lines from her bow: to the block in the water, and to the shore
  m.box(RUST, 1.0, 0.4, 0.7, 0, -0.1, 0); m.box(PLANK, 1.05, 0.06, 0.75, 0, 0.3, 0); m.cyl(WHITE, 0.13, 0.11, 0.3, 8, 0, 0.36, 0); m.cyl(WHITE, 0.18, 0.18, 0.07, 8, 0, 0.62, 0);
  for (const u of [2.1, 3.3]) m.limb(ROPE, [0, 0.58, 0], [X0 + u - 135.2, 2.0, ZC + half(u, 2.0) + 173.0], 0.018, 0.018, 4);
  place('yacht_club_mooring', 135.2, -173.0, 1.1, 0.9, 0.7, m, 3, { name: NAME, soft: true });

  // ---- the club's long dock, from her south side round to the west, its fingers, and the rubber boats drawn up on it ----
  const runs = [[[140.1, -173.0], [140.35, -158.8], 1.3, true], [[140.35, -158.6], [136.2, -148.9], 1.2, true], [[136.2, -148.9], [129.6, -151.6], 1.0, true], [[139.0, -155.4], [134.5, -157.4], 0.6, false], [[137.6, -152.2], [133.0, -154.1], 0.6, false]];
  for (const [A, B, w, piles] of runs) {
    const d = dock(A, B, w, piles, lite), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2, k0 = Math.abs(Math.cos(d.ry)), s0 = Math.abs(Math.sin(d.ry));
    if (piles && w > 1.25) for (let i = 0; i < 6; i++) { const u = -d.l / 2 + 0.75 + i * 0.62; d.p.ball(CREAM, 0.13, u, 0.4, 0.36, 1.1, 0.7, 2.1, lite ? 5 : 7); d.p.box(STEEL, 0.13, 0.05, 0.36, u, 0.42, 0.36); }
    place('yacht_club_dock', x, z, d.l * k0 + w * s0, d.l * s0 + w * k0, 0.45, d.p, 4, { name: NAME, at: [x, z], ry: d.ry, soft: true, tint: PLANK });
  }
}
