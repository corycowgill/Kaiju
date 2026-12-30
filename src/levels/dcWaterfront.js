// Washington on the water: the Wharf's three piers and the floating docks beside them with their yachts, the cruise ships, the water taxis, the
// fireboat, the pedal boats of the Tidal Basin; and the boats under way on the Channel and the Potomac. The decks and who lies where come
// from assets/levels/dc_parks.json (tools/dc_harbor.py: DC Open Data's docks, OpenStreetMap). What is hit goes down, and stays down.
import * as THREE from 'three';
import { tube, ball, WATER, Jets } from './dcSites.js';
import { smooth } from './dcMason.js';
import { THINGS, cut } from './dcParks.js';

const PI = Math.PI, SEA = 0.2, WHITE = 0xd9dad6, SHADE = 0xb9bcba, NIGHT = 0x1b252c, TEAK = 0x9a6f48, IRON = 0x23282a, NAVY = 0x23344f;
const DECK = [0.46, 0.35, 0.42], q01 = (a, b = 7) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- shapes ----
/** A cabin: x0..x1, w0 wide at y0; X0..X1, w1 wide at y1. */
function frus(m, mat, x0, x1, w0, X0, X1, w1, y0, y1, top = mat) {
  const a = w0 / 2, b = w1 / 2;
  m.quad(mat, [x0, y0, a], [x1, y0, a], [X1, y1, b], [X0, y1, b]).quad(mat, [x1, y0, a], [x1, y0, -a], [X1, y1, -b], [X1, y1, b]).quad(mat, [x1, y0, -a], [x0, y0, -a], [X0, y1, -b], [X1, y1, -b]).quad(mat, [x0, y0, -a], [x0, y0, a], [X0, y1, b], [X0, y1, -b]);
  return top == null ? m : m.quad(top, [X0, y1, b], [X1, y1, b], [X1, y1, -b], [X0, y1, -b]);
}
/** ...and its windows: a dark band round it from s to t of its height. */
function band(m, mat, x0, x1, w0, X0, X1, w1, y0, y1, s, t, e = 0.012) {
  const at = (k) => [x0 + (X0 - x0) * k - e, x1 + (X1 - x1) * k + e, w0 + (w1 - w0) * k + e * 2], p = at(s), q = at(t);
  return frus(m, mat, ...p, ...q, y0 + (y1 - y0) * s, y0 + (y1 - y0) * t, null);
}
/** A hull L long and B wide, its bow at +x, the water at y 0: f of freeboard, the sheer rising by `rise` toward the bow; bands [to, colour] up its side. Gives the deck's height and half its width at x. */
function hull(m, L, B, f, rise, bands, deck, o = {}) {
  const n = m.far ? 6 : o.n || 11, wide = (t) => B / 2 * (t < 0.5 ? 1 - (o.stern ?? 0.1) * (1 - t / 0.5) ** 2 : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** (o.full || 2.3)))), sheer = (t) => f * (1 + rise * Math.max(0, (t - 0.25) / 0.75) ** 2);
  const ts = Array.from({ length: n + 1 }, (_, i) => 1 - (1 - i / n) ** 1.35), at = (t, k, s) => { const y = -0.08 + (sheer(t) + 0.08) * k, r = 0.7 + 0.3 * k ** 0.8; return [-L / 2 + L * t - (1 - k) * L * 0.09 * t ** 6, y, s * Math.max(0.004, wide(t) * r)]; };
  let k0 = 0; for (const [k1, c] of bands) { for (let i = 0; i < n; i++) { const a = ts[i], b = ts[i + 1]; m.quad(c, at(a, k0, 1), at(b, k0, 1), at(b, k1, 1), at(a, k1, 1)).quad(c, at(b, k0, -1), at(a, k0, -1), at(a, k1, -1), at(b, k1, -1)); } m.quad(c, at(0, k0, -1), at(0, k0, 1), at(0, k1, 1), at(0, k1, -1)); k0 = k1; }
  for (let i = 0; i < n; i++) m.quad(deck, at(ts[i], 1, 1), at(ts[i + 1], 1, 1), at(ts[i + 1], 1, -1), at(ts[i], 1, -1));
  const T = (x) => Math.max(0, Math.min(1, x / L + 0.5)); return { y: (x) => sheer(T(x)), w: (x) => wide(T(x)) };
}
/** The rail round a foredeck, from x0 to the stem. */
function bowRail(m, H, L, x0, h, c = 0xc9cdce) {
  if (m.far) return;
  const x = [0, 0.3, 0.6, 0.82, 0.97].map((t) => x0 + (L * 0.49 - x0) * t); for (const s of [-1, 1]) { const p = x.map((u) => [u, H.y(u) + h, s * H.w(u) * 0.92]); tube(m, c, p, 0.009, 3); for (const q of p) m.box(c, 0.012, h, 0.012, q[0], q[1] - h, q[2], 'tb'); }
}

// ---- the kinds of boats: each at the origin, bow at +x; i: which of its kind ----
const canvas = (i) => [0x26436e, 0xd4d2c8, 0x7a2530, 0x2a2f33, 0x3f6f86, 0xc9b58c][Math.floor(q01(i, 3) * 6)], side = (i) => (q01(i, 5) < 0.76 ? WHITE : [NAVY, 0x2a2d31, 0x5b1f28, 0x3d5a52][Math.floor(q01(i, 9) * 4)]);
export const BOATS = {
  // the motor yacht with a flying bridge, most of what lies at the Wharf
  yacht(m, L, i) {
    const B = L * 0.3, f = L * 0.088, c = side(i), H = hull(m, L, B, f, 0.75, [[0.5, c === WHITE ? 0x8f9698 : c], [0.92, c], [1, WHITE]], TEAK), d = f, C = canvas(i);
    frus(m, WHITE, -L * 0.1, L * 0.36, B * 0.6, -L * 0.06, L * 0.25, B * 0.48, d, d + L * 0.075); m.box(NIGHT, L * 0.07, 0.008, B * 0.2, L * 0.17, d + L * 0.075, 0, 'b');
    const A = [-L * 0.3, L * 0.17, B * 0.82, -L * 0.3, L * 0.02, B * 0.74, d, d + L * 0.155]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.42, 0.86);
    m.box(WHITE, L * 0.48, L * 0.012, B * 0.84, -L * 0.18, d + L * 0.155, 0); const y = d + L * 0.167; frus(m, WHITE, -L * 0.3, 0, B * 0.7, -L * 0.3, -L * 0.05, B * 0.72, y, y + L * 0.055, 0xcfc7b2);
    const top = y + L * 0.13; m.box(q01(i, 11) < 0.5 ? WHITE : C, L * 0.24, L * 0.012, B * 0.66, -L * 0.17, top, 0); if (!m.far) for (const s of [-1, 1]) for (const x of [-0.27, -0.07]) tube(m, 0xc9cdce, [[L * x, y + L * 0.05, s * B * 0.31], [L * (x + 0.01), top, s * B * 0.3]], 0.012, 3);
    if (!m.far) { m.box(NIGHT, L * 0.03, L * 0.02, B * 0.56, -L * 0.035, y + L * 0.055, 0); tube(m, WHITE, [[-L * 0.24, top, 0], [-L * 0.27, top + L * 0.07, 0]], [0.03, 0.012], 4); ball(m, WHITE, L * 0.016, -L * 0.21, top + L * 0.025, 0, 6); m.box(0xb9ad94, L * 0.13, L * 0.03, B * 0.62, -L * 0.4, d, 0); m.box(C, L * 0.02, L * 0.05, B * 0.66, -L * 0.465, d, 0); }
    m.box(TEAK, L * 0.05, 0.02, B * 0.8, -L * 0.52, f * 0.3, 0); bowRail(m, H, L, L * 0.08, L * 0.035);
  },
  // the express cruiser: long bow, raked glass, canvas over the cockpit
  express(m, L, i) {
    const B = L * 0.31, f = L * 0.09, c = side(i + 40), H = hull(m, L, B, f, 0.6, [[0.42, WHITE], [0.78, c], [1, WHITE]], WHITE), C = canvas(i + 9);
    frus(m, WHITE, -L * 0.14, L * 0.36, B * 0.66, -L * 0.1, L * 0.2, B * 0.48, f, f + L * 0.062); frus(m, NIGHT, -L * 0.12, L * 0.06, B * 0.7, -L * 0.16, -L * 0.05, B * 0.62, f + L * 0.05, f + L * 0.13, WHITE);
    m.box(0xcdbf9f, L * 0.26, L * 0.035, B * 0.68, -L * 0.3, f, 0); if (!m.far) { m.box(0x8c7a58, L * 0.12, L * 0.012, B * 0.34, -L * 0.3, f + L * 0.035, 0, 'b'); for (const s of [-1, 1]) tube(m, WHITE, [[-L * 0.2, f, s * B * 0.42], [-L * 0.24, f + L * 0.17, s * B * 0.36], [-L * 0.24, f + L * 0.19, 0]], [0.03, 0.022, 0.022], 4); ball(m, WHITE, L * 0.02, -L * 0.24, f + L * 0.21, 0, 6); }
    if (q01(i, 2) < 0.7) frus(m, C, -L * 0.42, -L * 0.13, B * 0.66, -L * 0.38, -L * 0.16, B * 0.5, f + L * 0.12, f + L * 0.155); m.box(SHADE, L * 0.05, 0.02, B * 0.8, -L * 0.52, f * 0.3, 0); bowRail(m, H, L, L * 0.06, L * 0.03);
  },
  // the trawler: a tall house, a pilot's cabin and a steadying mast
  trawler(m, L, i) {
    const B = L * 0.31, f = L * 0.1, c = [WHITE, NAVY, 0x2f4a3e][i % 3], H = hull(m, L, B, f, 0.9, [[0.3, 0x5b2a26], [0.9, c], [1, TEAK]], TEAK, { full: 2.8 }), C = canvas(i + 4);
    const A = [-L * 0.32, L * 0.12, B * 0.74, -L * 0.32, L * 0.1, B * 0.72, f, f + L * 0.14]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.4, 0.8); m.box(WHITE, L * 0.5, 0.02, B * 0.84, -L * 0.13, f + L * 0.14, 0); frus(m, WHITE, L * 0.1, L * 0.34, B * 0.6, L * 0.1, L * 0.3, B * 0.52, f * 1.1, f + L * 0.07);
    const P = [-L * 0.06, L * 0.12, B * 0.6, -L * 0.05, L * 0.09, B * 0.56, f + L * 0.146, f + L * 0.25]; frus(m, WHITE, ...P); band(m, NIGHT, ...P, 0.45, 0.88); m.box(WHITE, L * 0.21, 0.02, B * 0.68, L * 0.02, f + L * 0.25, 0); if (!m.far) { tube(m, TEAK, [[-L * 0.1, f + L * 0.14, 0], [-L * 0.12, f + L * 0.42, 0]], [0.03, 0.014], 5); tube(m, TEAK, [[-L * 0.1, f + L * 0.2, 0], [-L * 0.32, f + L * 0.27, 0]], 0.014, 4); m.box(C, L * 0.14, L * 0.03, B * 0.3, -L * 0.24, f + L * 0.15, 0); } bowRail(m, H, L, L * 0.1, L * 0.04);
  },
  console(m, L, i) {
    const B = L * 0.33, f = L * 0.1, c = side(i + 7), H = hull(m, L, B, f, 0.5, [[0.5, c], [1, WHITE]], SHADE); m.box(WHITE, L * 0.14, L * 0.14, B * 0.32, -L * 0.03, f, 0); m.box(0xcdbf9f, L * 0.08, L * 0.1, B * 0.4, -L * 0.18, f, 0); m.box(canvas(i), L * 0.26, 0.018, B * 0.6, -L * 0.08, f + L * 0.27, 0); if (!m.far) for (const s of [-1, 1]) for (const x of [-0.18, 0.03]) m.box(0xc9cdce, 0.014, L * 0.27, 0.014, L * x, f, s * B * 0.24, 'tb'); m.box(IRON, L * 0.07, L * 0.12, B * 0.16, -L * 0.52, f * 0.4, 0); void H;
  },
  sail(m, L, i) {
    const B = L * 0.25, f = L * 0.085, c = side(i + 21), H = hull(m, L, B, f, 0.45, [[0.25, 0x7a2f2c], [0.9, c], [1, WHITE]], TEAK, { stern: 0.45, full: 1.9 }), h = L * 1.22, C = canvas(i + 2);
    frus(m, WHITE, -L * 0.14, L * 0.24, B * 0.52, -L * 0.12, L * 0.18, B * 0.44, f, f + L * 0.05); band(m, NIGHT, -L * 0.14, L * 0.24, B * 0.52, -L * 0.12, L * 0.18, B * 0.44, f, f + L * 0.05, 0.3, 0.75, 0.006); m.lathe(0xd2d5d6, [[0.032, f], [0.02, f + h]], m.far ? 3 : 5, L * 0.09, 0);
    tube(m, 0xd2d5d6, [[L * 0.09, f + L * 0.12, 0], [-L * 0.32, f + L * 0.12, 0]], 0.02, 3); tube(m, C, [[L * 0.08, f + L * 0.145, 0], [-L * 0.3, f + L * 0.14, 0]], [0.055, 0.035], 5);
    if (!m.far) { for (const s of [-1, 1]) tube(m, 0x8d9294, [[L * 0.07, H.y(L * 0.07), s * H.w(L * 0.07) * 0.95], [L * 0.09, f + h * 0.7, s * B * 0.28], [L * 0.09, f + h * 0.97, 0]], 0.005, 3); tube(m, WHITE, [[L * 0.485, f * 1.4, 0], [L * 0.1, f + h * 0.93, 0]], 0.016, 3); tube(m, 0x8d9294, [[-L * 0.48, f, 0], [L * 0.09, f + h, 0]], 0.005, 3); m.box(0x8c7a58, L * 0.2, 0.02, B * 0.44, -L * 0.28, f, 0, 'b'); bowRail(m, H, L, L * 0.2, L * 0.03); }
  },
  // the police's launch: grey, a cabin, a blue light
  police(m, L) {
    const B = L * 0.32, f = L * 0.1, H = hull(m, L, B, f, 0.5, [[0.55, 0x2f353a], [0.75, 0x2b4f92], [1, WHITE]], SHADE), A = [-L * 0.2, L * 0.16, B * 0.7, -L * 0.19, L * 0.08, B * 0.6, f, f + L * 0.22]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.42, 0.86); m.box(WHITE, L * 0.34, 0.016, B * 0.7, -L * 0.06, f + L * 0.22, 0); m.box(0x2f62d8, 0.05, 0.05, B * 0.34, -L * 0.04, f + L * 0.23, 0); for (const s of [-1, 1]) m.box(IRON, L * 0.08, L * 0.14, B * 0.16, -L * 0.52, f * 0.4, s * B * 0.18); bowRail(m, H, L, L * 0.12, L * 0.05);
  },
  // the fireboat: red, a white house, a monitor forward and one aloft
  fire(m, L) {
    const B = L * 0.27, f = L * 0.08, RED = 0xa8261f, H = hull(m, L, B, f, 0.9, [[0.22, IRON], [0.86, RED], [1, WHITE]], 0x6e7173, { full: 2.8 }), A = [-L * 0.24, L * 0.16, B * 0.66, -L * 0.24, L * 0.13, B * 0.62, f, f + L * 0.1]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.4, 0.78);
    const P = [-L * 0.06, L * 0.12, B * 0.54, -L * 0.05, L * 0.08, B * 0.48, f + L * 0.1, f + L * 0.19]; frus(m, WHITE, ...P); band(m, NIGHT, ...P, 0.4, 0.86); m.box(RED, L * 0.19, 0.03, B * 0.56, L * 0.02, f + L * 0.19, 0); for (const [x, y, k] of [[L * 0.3, H.y(L * 0.3), 1], [-L * 0.12, f + L * 0.1, 0.8], [-L * 0.36, f, 1]]) { m.cyl(RED, 0.07 * k, 0.05 * k, 0.16 * k, 6, x, y, 0); tube(m, RED, [[x, y + 0.16 * k, 0], [x + 0.26 * k, y + 0.27 * k, 0]], [0.05 * k, 0.03 * k], 5); }
    tube(m, WHITE, [[-L * 0.02, f + L * 0.19, 0], [-L * 0.03, f + L * 0.36, 0]], [0.035, 0.014], 5); m.box(WHITE, 0.03, 0.03, 0.5, -L * 0.025, f + L * 0.3, 0); bowRail(m, H, L, L * 0.18, L * 0.04);
  },
  // the water taxi: a low white cabin all window, benches on its roof
  taxi(m, L, i) {
    const B = L * 0.29, f = 0.24, H = hull(m, L, B, f, 0.4, [[0.45, 0x1f4f86], [0.7, 0xe0b32c], [1, WHITE]], SHADE, { full: 3.2 }), A = [-L * 0.42, L * 0.26, B * 0.84, -L * 0.42, L * 0.2, B * 0.82, f, f + 0.42]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.36, 0.84); if (!m.far) for (let k = 0; k < 7; k++) m.box(WHITE, 0.035, 0.24, B * 0.86, -L * 0.36 + k * L * 0.086, f + 0.13, 0, 'tb');
    m.box(WHITE, L * 0.68, 0.03, B * 0.92, -L * 0.1, f + 0.42, 0); const P = [L * 0.06, L * 0.2, B * 0.5, L * 0.06, L * 0.17, B * 0.46, f + 0.45, f + 0.78]; frus(m, WHITE, ...P); band(m, NIGHT, ...P, 0.4, 0.86); if (!m.far) for (let k = 0; k < 5; k++) m.box(0x2a5c96, 0.09, 0.12, B * 0.7, -L * 0.36 + k * L * 0.085, f + 0.45, 0);
    for (const s of [-1, 1]) { m.box(WHITE, L * 0.46, 0.02, 0.02, -L * 0.18, f + 0.63, s * B * 0.42); if (!m.far) for (let k = 0; k < 6; k++) m.box(WHITE, 0.016, 0.18, 0.016, -L * 0.41 + k * L * 0.092, f + 0.45, s * B * 0.42, 'tb'); } tube(m, WHITE, [[L * 0.1, f + 0.78, 0], [L * 0.08, f + 1.15, 0]], [0.025, 0.012], 4); void i; void H;
  },
  // the sightseeing boat, one open deck over the saloon under an awning
  tour(m, L) {
    const B = L * 0.3, f = 0.22, H = hull(m, L, B, f, 0.5, [[0.4, 0x7a2f2c], [0.75, WHITE], [1, 0x2f4a3e]], TEAK, { full: 2.8 }), A = [-L * 0.4, L * 0.2, B * 0.8, -L * 0.4, L * 0.15, B * 0.78, f, f + 0.4]; frus(m, WHITE, ...A); band(m, NIGHT, ...A, 0.36, 0.84); m.box(WHITE, L * 0.62, 0.03, B * 0.9, -L * 0.11, f + 0.4, 0); m.box(0x2f4a3e, L * 0.4, 0.03, B * 0.8, -L * 0.18, f + 0.8, 0); for (const s of [-1, 1]) for (const x of [-0.37, -0.18, 0.01]) m.box(WHITE, 0.02, 0.4, 0.02, L * x, f + 0.42, s * B * 0.36, 'tb'); if (!m.far) for (let k = 0; k < 4; k++) m.box(TEAK, 0.09, 0.12, B * 0.66, -L * 0.34 + k * L * 0.1, f + 0.43, 0); bowRail(m, H, L, L * 0.22, 0.14);
  },
  // five pedal boats side by side, blue plastic; in one group a swan
  pedals(m, L, i) {
    for (let k = 0; k < 5; k++) m.at(-L / 2 + (k + 0.5) * L / 5, 0, PI / 2, () => {
      const c = [0x2f7fc4, 0x2a6fb4, 0x3b8ccb][(i + k) % 3]; if (i % 4 === 1 && k === 2) { frus(m, WHITE, -0.24, 0.2, 0.2, -0.27, 0.24, 0.3, -0.04, 0.13); if (!m.far) tube(m, WHITE, [[0.2, 0.1, 0], [0.27, 0.26, 0], [0.22, 0.4, 0], [0.27, 0.47, 0], [0.33, 0.45, 0]], [0.05, 0.035, 0.03, 0.04, 0.02], 5); return; }
      frus(m, c, -0.24, 0.22, 0.24, -0.27, 0.27, 0.32, -0.04, 0.09); if (!m.far) { m.box(c, 0.07, 0.11, 0.26, -0.05, 0.09, 0, 'b').box(c, 0.06, 0.1, 0.26, -0.21, 0.09, 0, 'b').box(0x1f4f86, 0.1, 0.05, 0.05, 0.12, 0.09, 0, 'b'); }
    });
  },
  /** A cruise ship: hull, n decks of glass with a rounded front, an open one over them, the bridge forward. */
  cruise(m, L, i, n = 3, stripe = 0x1f4f86) {
    const B = Math.min(2.5, L * 0.2), f = 0.5, h = 0.56, H = hull(m, L, B, f, 0.55, [[0.25, stripe], [1, WHITE]], TEAK, { stern: 0.02, full: 3, n: 14 }), ring = (x0, x1, w, e = 0) => { const N = m.far ? 4 : 9; return [[x0 - e, w / 2 + e], ...Array.from({ length: N + 1 }, (_, k) => { const a = PI / 2 - PI * k / N; return [x1 - w * 0.4 + Math.cos(a) * (w * 0.4 + e), Math.sin(a) * (w / 2 + e)]; }), [x0 - e, -w / 2 - e]]; };
    let y = f; for (let k = 0; k < n; k++) { const x0 = -L * 0.48 + k * L * 0.025, x1 = L * (0.36 - k * 0.055), w = B * (0.96 - k * 0.03), R = ring(x0, x1, w); m.walls(WHITE, [R], y, y + h).walls(NIGHT, [ring(x0 + 0.2, x1, w, 0.012)], y + h * 0.26, y + h * 0.82); if (!m.far) for (let u = x0 + 0.8; u < x1 - w * 0.4; u += 0.72) m.box(WHITE, 0.05, h * 0.58, w + 0.05, u, y + h * 0.25, 0, 'tb'); m.walls(WHITE, [ring(x0 - 0.05, x1 + 0.08, w + 0.1)], y + h, y + h + 0.05).cap(k === n - 1 ? 0xa9aca8 : WHITE, [ring(x0 - 0.05, x1 + 0.08, w + 0.1)], y + h + 0.05); y += h + 0.05; }
    const x1 = L * (0.36 - (n - 1) * 0.055), w = B * 0.8; for (const s of [-1, 1]) { m.box(WHITE, x1 + L * 0.38, 0.025, 0.025, (x1 - L * 0.44) / 2 - L * 0.01, y + 0.24, s * B * 0.42); if (!m.far) for (let u = -L * 0.42; u < x1 - 0.4; u += 0.6) m.box(WHITE, 0.02, 0.24, 0.02, u, y, s * B * 0.42, 'tb'); }
    const P = [x1 - 2.1, x1 - 0.5, w, x1 - 2.1, x1 - 0.75, w * 0.94, y, y + 0.5]; frus(m, WHITE, ...P); band(m, NIGHT, ...P, 0.42, 0.88); m.box(WHITE, 1.7, 0.05, w * 1.06, x1 - 1.35, y + 0.5, 0); tube(m, WHITE, [[x1 - 1.7, y + 0.5, 0], [x1 - 1.9, y + 1.5, 0]], [0.06, 0.02], 5); m.box(WHITE, 0.05, 0.05, 0.9, x1 - 1.82, y + 1.15, 0); m.box(stripe, 1.1, 0.5, 0.7, -L * 0.28, y, 0).box(WHITE, 1.2, 0.05, 0.8, -L * 0.28, y + 0.5, 0); if (!m.far) for (let k = 0; k < 6; k++) m.box([0x2a5c96, 0xd4d2c8][k % 2], 0.42, 0.03, 0.42, -L * 0.16 + (k % 3) * 0.8, y + 0.4, (k < 3 ? -1 : 1) * 0.5).box(IRON, 0.02, 0.4, 0.02, -L * 0.16 + (k % 3) * 0.8, y, (k < 3 ? -1 : 1) * 0.5, 'tb');
    m.flag(-L * 0.49, f, 0, 1.1, 'flag', PI); bowRail(m, H, L, L * 0.3, 0.16);
  },
  cruise2(m, L, i) { BOATS.cruise(m, L, i, 2, 0x7a2530); },
  // the great private yacht that lies outside the Wharf's marina, 76 m: a clipper's bow, four tiers set back like steps
  yacht76(m, L) {
    const B = 2.4, f = 0.62, H = hull(m, L, B, f, 0.95, [[0.2, NAVY], [1, WHITE]], TEAK, { stern: 0.16, full: 2.1, n: 16 }), oval = (x0, x1, w, e = 0) => { const N = m.far ? 5 : 11, out = []; for (let k = 0; k <= N; k++) { const a = PI / 2 - PI * k / N; out.push([x1 - (x1 - x0) * 0.42 + Math.cos(a) * ((x1 - x0) * 0.42 + e), Math.sin(a) * (w / 2 + e)]); } for (let k = 0; k <= 4; k++) { const a = -PI / 2 - PI * k / 4; out.push([x0 + 0.5 + Math.cos(a) * (0.5 + e), Math.sin(a) * (w / 2 + e)]); } return out; };
    let y = f; [[-0.36, 0.24, 2.0, 0.52], [-0.3, 0.17, 1.8, 0.48], [-0.2, 0.09, 1.55, 0.44], [-0.1, 0.02, 1.1, 0.34]].forEach(([a, b, w, h], k) => { const O = oval(L * a, L * b, w); m.walls(WHITE, [O], y, y + h).walls(NIGHT, [oval(L * a + 0.3, L * b, w, 0.012)], y + h * 0.34, y + h * 0.82); const R = oval(L * (a - 0.045), L * b + 0.12, w + 0.16); m.walls(WHITE, [R], y + h, y + h + 0.05).cap(k < 3 ? (k === 1 ? TEAK : WHITE) : WHITE, [R], y + h + 0.05); y += h + 0.05; if (k === 1) m.box(0x3fa7b0, 0.9, 0.02, 0.6, L * -0.24, y, 0); });
    tube(m, WHITE, [[-L * 0.05, y, 0], [-L * 0.09, y + 1.2, 0]], [0.2, 0.03], 6); m.box(WHITE, 0.08, 0.06, 1.0, -L * 0.075, y + 0.6, 0); for (const s of [-1, 1]) ball(m, WHITE, 0.16, -L * 0.06, y + 0.3, s * 0.4, 8); m.disc(0x55605f, 0.7, 14, L * 0.3, H.y(L * 0.3) + 0.012, 0); m.box(TEAK, 0.6, 0.03, 1.8, -L * 0.515, 0.12, 0); m.flag(-L * 0.49, f, 0, 0.9, 'flag', PI); bowRail(m, H, L, L * 0.12, 0.14);
  },
};
const HIGH = { yacht: 0.42, express: 0.32, trawler: 0.5, console: 0.38, sail: 1.3, police: 0.4, fire: 0.45, taxi: 0.42, tour: 0.4, pedals: 0.2, cruise: 0.29, cruise2: 0.31, yacht76: 0.22 }, WIDE = { yacht: 0.3, express: 0.31, trawler: 0.31, console: 0.33, sail: 0.25, police: 0.32, fire: 0.27, taxi: 0.29, tour: 0.3, pedals: 0.29, cruise: 0.2, cruise2: 0.22, yacht76: 0.17 };
const NAME = { cruise: 'Potomac Cruise Ship', cruise2: 'Potomac Cruise Ship', taxi: 'Potomac Water Taxi', fire: 'DC Fireboat', police: 'Harbor Patrol' };

// ---- going down ----
/** What takes hulls and floats to the bottom: each lists, rolls over and slides under; one animator for all. */
function sinker(c) {
  const list = [], add = (mesh, big, x, z) => { mesh.rotation.order = 'YXZ'; mesh.updateMatrixWorld(true); list.push({ mesh, big, t: 0, y: mesh.position.y, s: q01(x, z) < 0.5 ? -1 : 1, x, z }); c.splash?.burst(x, z, c.lite ? 10 : big ? 40 : 20, big ? 1.5 : 1); c.world?.onBoatSunk?.(x, z); };
  c.animators.push({ update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i], A = o.big ? 2.4 : 1.1, D = o.big ? 5 : 2.2; o.t += dt; const r = Math.min(1, o.t / A), k = Math.max(0, (o.t - A) / D), e = 1 - (1 - r) * (1 - r);
      o.mesh.rotation.x = o.s * e * (o.big ? 0.55 : 1.3); o.mesh.rotation.z = (o.big ? 0.16 : 0.1) * e + (o.big ? 0.3 : 0.2) * k; o.mesh.position.y = o.y - Math.min(1, k) ** 1.5 * (o.big ? 6 : 2.6); o.mesh.updateMatrix(); o.mesh.updateMatrixWorld();
      if (o.t - dt < A && o.t >= A) c.splash?.burst(o.x, o.z, c.lite ? 4 : 9, o.big ? 1.1 : 0.6, false);
      if (k >= 1) { o.mesh.parent?.remove(o.mesh); o.mesh.geometry.dispose(); list.splice(i, 1); }
    }
  } });
  /** b, one of a draw of many, sinks when it is destroyed. */
  add.for = (b, big = false) => { if (!b) return; b.sinks = b.onWater = true; const down = b.collapse; b.collapse = (world) => { if (b.destroyed) return; b.leaveMesh?.(); const own = b.customMesh; b.customMesh = new THREE.Object3D(); b.leaveMesh = () => {}; const r = down.call(b, world); if (own?.isMesh) add(own, big, b.x, b.z); return r; }; };
  return add;
}

/** S: dcSites.js sites(). */
export function buildWaterfront(S) {
  const { c, put, lite } = S, J = c.J; if (!J?.piers) return;
  const sink = c.dry ? null : sinker(c), down = (b, big) => { if (sink) S.later.push(() => sink.for(b, big)); return b; };
  // ---- the decks, a length at a time ----
  const lengths = J.piers.map(([k, r]) => { const p = []; for (let i = 0; i < r.length; i += 2) p.push([r[i] / 100, r[i + 1] / 100]); const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), b = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; let s = 0; for (let i = 0; i < p.length; i++) { const [x, z] = p[i], [u, v] = p[(i + 1) % p.length]; s += u * z - x * v; } return { k, p: s > 0 ? p : p.reverse(), b, x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2 }; });
  const inside = (x, z, p) => { let q = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) q = !q; return q; };
  const on = (x, z, not) => lengths.find((l) => l !== not && x > l.b[0] && x < l.b[2] && z > l.b[1] && z < l.b[3] && inside(x, z, l.p));
  // (lamps, benches and tables are part of the length they stand on, and go with it)
  const LAMP = (m) => m.box(IRON, 0.09, 0.05, 0.09).box(IRON, 0.035, 0.95, 0.035, 0, 0.05, 0, 'b').box(IRON, 0.26, 0.03, 0.06, 0.1, 0.98, 0).box(0xf6ecd0, 0.16, 0.02, 0.05, 0.13, 0.96, 0), stand = [];
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const t = 0.06 + i * 0.1; stand.push([LAMP, 73.2 - 15.6 * t + 1.5 * s, 186.2 + 14.8 * t + 1.4 * s, s > 0 ? 2.3 : -0.8]); }
  for (let i = 0; i < 8; i++) { const s = i % 2 ? 0.9 : -0.9; stand.push([THINGS.bench, 71.6 - i * 1.75 + s, 187.8 + i * 1.66 + s, i % 2 ? 2.3 : -0.8]); }
  for (let i = 0; i < 6; i++) stand.push([THINGS.table, 42.2 + (i % 3) * 1.15 - Math.floor(i / 3) * 1.1, 163.6 - (i % 3) * 1.2 - Math.floor(i / 3) * 1.1, 0.8]);
  for (const [x, z, ry] of [[104.4, 222.9, 2.4], [100.8, 226.2, 2.4], [98, 228.6, 2.4], [95.2, 231.8, 2.5], [92.8, 235.2, 2.8]]) stand.push([LAMP, x, z, ry]);
  for (const l of lengths) {
    const { k, p, x, z, b } = l, y = DECK[k], local = p.map(([u, v]) => [u - x, v - z]); l.y = y;
    const e = p.map((a, i) => { const q = p[(i + 1) % p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, n = [-(q[1] - a[1]) / L, (q[0] - a[0]) / L], m = [(a[0] + q[0]) / 2 - n[0] * -0.2, (a[1] + q[1]) / 2 + n[1] * 0.2]; return { a: local[i], q: local[(i + 1) % p.length], L, out: !on(m[0], m[1], l) && (!c.isWater || c.isWater(m[0], m[1])) }; });
    l.b = b; l.of = put(k === 1 ? 'wharf_dock' : 'dc_pier', '', x, z, [b[2] - b[0], b[3] - b[1], y], (m) => {
      m.cap(k ? (k === 1 ? 0xb4b1a5 : 'concrete') : 0x725541, [local], y);
      for (const { a, q, L, out } of e) {
        m.wall(k ? 0x8d8c84 : 0x5a4330, a, q, k === 1 ? 0.12 : 0.24, y); if (!out || m.far || L < 0.5) continue;
        if (k === 1) { if (L > 1.1) m.wall(0x5c5d58, a, q, 0.21, 0.24); continue; }
        // (piles under the edge, a timber curb over it, posts with a wire between)
        const n = Math.max(1, Math.round(L / 1.6)), at = (t, i) => [a[0] + (q[0] - a[0]) * t + (q[1] - a[1]) / L * i, a[1] + (q[1] - a[1]) * t - (q[0] - a[0]) / L * i];
        for (let i = 0; i <= n; i++) { const [u, v] = at(Math.min(0.97, Math.max(0.03, i / n)), -0.03); m.cyl(0x4c3d30, 0.07, 0.07, 0.36, 5, u, -0.1, v, false); const [r, s] = at(Math.min(0.97, Math.max(0.03, i / n)), 0.07); m.box(IRON, 0.03, 0.22, 0.03, r, y, s, 'b'); }
        tube(m, 0x6d5138, [[at(0, 0.07)[0], y + 0.23, at(0, 0.07)[1]], [at(1, 0.07)[0], y + 0.23, at(1, 0.07)[1]]], 0.022, 4); tube(m, IRON, [[at(0, 0.07)[0], y + 0.12, at(0, 0.07)[1]], [at(1, 0.07)[0], y + 0.12, at(1, 0.07)[1]]], 0.007, 3);
      }
      for (const [f, u, v, ry] of stand) if ((!m.far || f === LAMP) && u > b[0] && u < b[2] && v > b[1] && v < b[3] && inside(u, v, p)) m.at(u - x, v - z, ry, () => f(m), y);
      if (k === 1 && !m.far) for (let i = 0; i < p.length; i += 3) m.cyl(0x6a5a48, 0.045, 0.045, 0.62, 5, local[i][0] * 0.985, 0, local[i][1] * 0.985); // (the piles a float rides on)
    }, { hp: k === 1 ? 7 : 22, soft: true, afloat: 1, phone: 1, H: 1, tint: k ? 0x9c9a90 : 0x6d5138, tile: 'piers' });
    if (l.of) l.of.onWater = true; if (k === 1) down(l.of);
  }
  /** Something on a deck: it goes with the length it stands on. */
  const upon = (id, name, x, z, size, make, o = {}) => { const l = on(x, z), y = l ? l.y : 0.05, b = put(id, name, x, z, [size[0], size[1], size[2] + y], (m) => m.at(0, 0, 0, () => make(m), y), { afloat: 1, tile: 'piers', ...o }); if (b) { b.onWater = true; if (l?.of) S.later.push(() => { const fall = l.of.collapse; l.of.collapse = (w) => { const r = fall.call(l.of, w); if (!b.destroyed) b.collapse(w); return r; }; }); } return b; };
  const shed = (m, w, d, h, wall, roof, rise) => { m.box(wall, w, h, d, 0, 0, 0, 'tb'); m.gable(roof, w * 1.08, rise, d * 1.12, 0, h, 0, wall, 0.06); };
  // District Pier: the dockmaster's house at its end, two kiosks, two rows of lamps
  upon('district_pier', 'District Pier', 56.4, 202.6, [5.2, 3.6, 2.6], (m) => { shed(m, 5, 3.3, 1.35, 'dark', 'slate', 1.15); for (const s of [-1, 1]) { for (let i = 0; i <= 6; i++) m.box(0x3a3f42, 0.08, 1.35, 0.08, -2.5 + i * 5 / 6, 0, s * 1.68, 'tb'); m.box(0x3a3f42, 5.3, 0.08, 0.3, 0, 1.33, s * 1.72); } }, { ry: 0.79, hp: 60, tint: 0x5a5f62, phone: 1 });
  for (const [x, z, w, k] of [[60.8, 198.2, 1.4, WHITE], [69.0, 191.4, 0.9, 0x39525c]]) upon('district_pier_kiosk', '', x, z, [w, w * 0.75, 0.8], (m) => { m.box(k, w, 0.62, w * 0.72, 0, 0, 0, 'b').box(NIGHT, w * 0.7, 0.28, w * 0.74, 0, 0.24, 0).box(SHADE, w * 1.16, 0.05, w * 0.94, 0, 0.62, 0); }, { ry: 0.79, hp: 12, soft: true });
  // Transit Pier: the lawn that is a rink in winter, a white bar of two floors, sails for shade; the taxi's blue-roofed landing
  upon('transit_pier', 'Transit Pier', 54.0, 181, [6, 3.5, 0.35], (m) => { m.box(0x3f7a3c, 5.4, 0.03, 2.9, 0, 0, 0, 'b'); for (const s of [-1, 1]) { m.box(WHITE, 5.8, 0.24, 0.05, 0, 0, s * 1.6, 'b').box(0x9fb4bc, 5.8, 0.14, 0.03, 0, 0.24, s * 1.6, 'b').box(WHITE, 0.05, 0.24, 3.2, s * 2.9, 0, 0, 'b').box(0x9fb4bc, 0.03, 0.14, 3.2, s * 2.9, 0.24, 0, 'b'); } }, { ry: 0.17, hp: 16, soft: true });
  upon('transit_pier_bar', 'Transit Pier', 61.4, 178.8, [2.6, 1.5, 1.7], (m) => { m.box(WHITE, 2.4, 0.75, 1.3, 0, 0, 0, 'tb').box(NIGHT, 2.0, 0.4, 1.32, 0, 0.2, 0, 'tb').box(TEAK, 2.6, 0.06, 1.5, 0, 0.75, 0); for (const s of [-1, 1]) { m.box(WHITE, 2.6, 0.02, 0.02, 0, 1.0, s * 0.73); for (let i = 0; i < 6; i++) m.box(WHITE, 0.02, 0.22, 0.02, -1.28 + i * 0.51, 0.8, s * 0.73, 'tb'); for (const x of [-1, 1]) m.box(WHITE, 0.05, 0.85, 0.05, x * 1.1, 0.8, s * 0.55, 'tb'); } m.box(0xc7502e, 2.5, 0.05, 1.4, 0, 1.62, 0).box(TEAK, 1.0, 0.3, 0.3, -0.3, 0.81, 0); }, { ry: 0.17, hp: 26, tint: WHITE });
  for (const [x, z] of [[58.6, 181.2], [64.6, 180.6]]) upon('transit_pier_sail', '', x, z, [2, 1.6, 0.9], (m) => { for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(IRON, 0.04, 0.6 + (s === t ? 0.24 : 0), 0.04, s * 0.95, 0, t * 0.75, 'tb'); m.quad(WHITE, [-0.95, 0.6, 0.75], [0.95, 0.84, 0.75], [0.95, 0.6, -0.75], [-0.95, 0.84, -0.75]).quad(SHADE, [-0.95, 0.83, -0.75], [0.95, 0.59, -0.75], [0.95, 0.83, 0.75], [-0.95, 0.59, 0.75]); }, { ry: 0.17, hp: 6, soft: true });
  down(put('taxi_landing', 'Potomac Water Taxi', 57.1, 174.7, [2.4, 1.3, 0.95], (m) => { m.box(0xb4b1a5, 2.4, 0.22, 1.3, 0, 0.12, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(WHITE, 0.05, 0.5, 0.05, s * 1.0, 0.34, t * 0.5, 'tb'); m.hip(0x2a5c96, 2.3, 1.25, 0.84, 0.16, 0, 0, 0.04); }, { ry: 1.2, hp: 10, soft: true, afloat: 1, tile: 'piers' }));
  // Recreation Pier: the white canopy where one comes onto it, swings, a beacon at the end; the kayaks' float
  for (const [x, z, w, ry] of [[105.4, 221.9, 4.4, 0.62], [109.6, 223.8, 5.2, -0.8]]) upon('recreation_pier', 'Recreation Pier', x, z, [w, 1.7, 1.25], (m) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.box(WHITE, 0.07, 1.05, 0.07, -w / 2 + 0.2 + i * (w - 0.4) / 3, 0, s * 0.7, 'tb'); m.box(WHITE, w, 0.09, 1.7, 0, 1.05, 0); if (!m.far) for (let i = 0; i < w / 0.5; i++) m.box(SHADE, 0.04, 0.05, 1.74, -w / 2 + 0.25 + i * 0.5, 1.13, 0, 'b'); }, { ry, hp: 20, phone: 1, tint: WHITE });
  for (const [x, z, ry] of [[102.2, 223.8, 0.75], [99.4, 226.3, 0.75], [96.6, 229.1, 0.85], [94.2, 232.2, 0.95]]) upon('pier_swing', '', x, z, [1, 0.5, 0.75], (m) => { for (const s of [-1, 1]) { for (const t of [-1, 1]) tube(m, 0x5a5f62, [[s * 0.46, 0, t * 0.2], [s * 0.46, 0.72, 0]], 0.02, 4); tube(m, IRON, [[s * 0.3, 0.72, 0], [s * 0.3, 0.2, 0]], 0.008, 3); } tube(m, 0x5a5f62, [[-0.48, 0.72, 0], [0.48, 0.72, 0]], 0.022, 4); m.box(TEAK, 0.66, 0.025, 0.2, 0, 0.18, 0).box(TEAK, 0.66, 0.16, 0.02, 0, 0.22, -0.1); }, { ry, hp: 4, soft: true });
  upon('recreation_pier_beacon', 'Recreation Pier', 91.0, 236.8, [1.4, 1.4, 1.9], (m) => { m.lathe(0x6d5138, [[0.7, 0], [0.7, 0.16], [0.46, 0.16], [0.46, 0.05]], m.far ? 8 : 16, 0, 0).lathe(WHITE, [[0.2, 0], [0.13, 1.3], [0.24, 1.36], [0.24, 1.42]], m.far ? 6 : 10, 0, 0).lathe(0xf6ecd0, [[0.12, 1.42], [0.12, 1.66]], 8, 0, 0).lathe(0xa8261f, [[0.2, 1.66], [0.001, 1.86]], 8, 0, 0); }, { hp: 10, phone: 1 });
  // the floating gardens beside it: four mats of reed and pickerel weed that ride with the tide
  for (const [x, z, a, b, ry] of [[103.9, 227.7, 1.95, 1.25, 1.2], [105.85, 229.05, 1.9, 1.3, -0.95], [104.15, 229.95, 1.15, 0.65, 1.15], [103, 230.8, 2.05, 1.1, 0]]) down(put('wharf_garden', '', x, z, [a, b, 0.5], (m) => {
    const ring = Array.from({ length: 14 }, (_, i) => [Math.cos(i * Math.PI / 7) * a / 2, -Math.sin(i * Math.PI / 7) * b / 2]); m.walls(0x4a4030, [ring], 0.12, 0.27).cap(0x57602f, [ring], 0.27);
    for (let i = 0; i < (m.far ? 14 : 150); i++) { const g = i * 2.39996, r = Math.sqrt((i + 0.5) / (m.far ? 14 : 150)) * 0.46, u = Math.cos(g) * r * a, v = Math.sin(g) * r * b, h = 0.38 + ((i * 37) % 11) * 0.026, w = m.far ? 0.12 : 0.02, t = i * 1.3, dx = Math.cos(t) * w, dz = Math.sin(t) * w, c = [0x6d7d3a, 0x55702f, 0x8a7d48, 0x4d6a3a][i % 4]; for (const e of [1, -1]) m.quad(c, [u - dx * e, 0.26, v - dz * e], [u + dx * e, 0.26, v + dz * e], [u + dz * 2, h, v - dx * 2], null); }
  }, { ry, hp: 6, soft: true, afloat: 1, tile: 'piers' }));
  down(put('kayak_float', '', 97.4, 233.2, [2.2, 1.7, 0.6], (m) => { m.box(0xc9cac2, 2.2, 0.2, 1.7, 0, 0.12, 0); for (let i = 0; i < 9; i++) { const y = 0.38 + (i % 3) * 0.13, z = -0.55 + Math.floor(i / 3) * 0.5; tube(m, [0xc62f26, 0xe0b32c, 0xd8642a][i % 3], [[-0.42, y + 0.02, z], [-0.2, y, z], [0.2, y, z], [0.42, y + 0.02, z]], [0.012, 0.055, 0.055, 0.012], 5); } }, { ry: 0.95, hp: 8, soft: true, afloat: 1, tile: 'piers' }));
  // the pedal boats' round house on the Tidal Basin
  upon('tidal_basin_boathouse', '', -82.35, 74.7, [2.6, 2.6, 1.5], (m) => { m.lathe(0x3f4a45, [[0.85, 0], [0.85, 0.72]], 8, 0, 0).lathe(NIGHT, [[0.862, 0.3], [0.862, 0.6]], 8, 0, 0).lathe(0xc08a45, [[1.42, 0.7], [1.42, 0.76], [0.3, 1.3], [0.3, 1.38], [0.001, 1.5]], 8, 0, 0); }, { ry: 0.5, hp: 18, phone: 1, tint: 0xc08a45 });

  // ---- who lies at them ----
  const kept = lite ? J.boats.filter((b, i) => b[4] > 4 || i % 4 === 0 || b[0] === 'pedals') : J.boats;
  kept.forEach(([kind, x, z, ry, L], i) => {
    const big = L > 8, h = L * HIGH[kind] + (kind === 'sail' ? 0.1 : 0);
    down(put(big || NAME[kind] ? 'wharf_' + kind : 'wharf_boat', NAME[kind] || (kind === 'yacht76' ? 'The Wharf Marina' : ''), x, z, [L, L * WIDE[kind], h], (m) => m.at(0, 0, 0, () => BOATS[kind](m, L, i), SEA), { ry, hp: big ? 70 : L > 4 ? 20 : 8, soft: !big, afloat: 1, phone: 1, tint: 0xc9cbc7, H: 1, tile: 'boats' + Math.floor((z + 280) / 46) + (x < 0 ? 'w' : '') }), big);
  });
  if (c.dry) return;

  // ---- under way: a taxi and a launch on the Channel, others on the Potomac, each on a round of its own; not in the Title Match's few minutes of water ----
  const CHANNEL = [[30, 192], [48, 213], [66, 232], [84, 254], [90, 270], [85, 271], [76, 254], [57, 233], [38, 213], [25, 197]], RIVER = [[-428, 32], [-395, 64], [-350, 112], [-300, 167], [-264, 216], [-276, 231], [-322, 190], [-374, 138], [-422, 92], [-455, 58]], NORTH = [[-428, -28], [-442, -58], [-463, -80], [-469, -50], [-464, -12], [-442, -8]];
  const under = [['taxi', 4.4, CHANNEL, 0, 1.5], ['police', 2.6, CHANNEL, 0.5, 2.1], ['tour', 4.6, RIVER, 0, 1.3], ['yacht', 3.6, RIVER, 0.55, 1.8], ['taxi', 4.4, NORTH, 0.2, 1.4]].slice(0, lite ? 3 : 5).map(([kind, L, path, t, v], i) => {
    const line = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)), true), N = 240, P = line.getSpacedPoints(N), mesh = new THREE.Mesh(cut((m) => m.at(0, 0, 0, () => BOATS[kind](m, L, i + 60), SEA), lite, 1), smooth()); mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'dc boat'; c.scene.add(mesh);
    if (!lite) { const j = new Jets(), B = L * WIDE[kind]; for (const s of [-1, 1]) j._strip([[L * 0.36, SEA + 0.03, s * B * 0.2], [-L * 0.2, SEA + 0.03, s * B * 0.62], [-L * 1.5, SEA + 0.025, s * B * 1.5]], [B * 0.1, B * 0.3, B * 0.55]); j._strip([[-L * 0.48, SEA + 0.028, 0], [-L * 1.9, SEA + 0.022, 0]], [B * 0.7, B * 1.1]); const w = j.mesh(); mesh.add(w); }
    return { kind, mesh, P, N, len: line.getLength(), t, v, L, x: 0, z: 0, gone: false };
  });
  let acc = 0;
  c.animators.push({ update(dt) {
    const kp = c.world?.kaijuPos, near = kp && (acc += dt) > 0.1, reach = near ? 6 * (c.world.tread ?? 1) : 0; if (near) acc = 0;
    for (const u of under) {
      if (u.gone) continue;
      u.t = (u.t + u.v * dt / u.len) % 1; const f = u.t * u.N, i = Math.floor(f), k = f - i, a = u.P[i], b = u.P[(i + 1) % u.N], d = u.P[(i + 6) % u.N]; u.x = a.x + (b.x - a.x) * k; u.z = a.z + (b.z - a.z) * k;
      u.mesh.position.set(u.x, 0, u.z); u.mesh.rotation.set(0, Math.atan2(-(d.z - u.z), d.x - u.x), 0);
      if (near && Math.abs(kp.x - u.x) < reach + u.L / 2 && Math.abs(kp.z - u.z) < reach + u.L / 2) { u.gone = true; for (const w of [...u.mesh.children]) { u.mesh.remove(w); w.geometry.dispose(); } c.world.onCarDestroyed?.(); sink(u.mesh, false, u.x, u.z); }
    }
  } });
  void WATER;
}
