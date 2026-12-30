// What runs on Seattle's rails, each a car along z about its middle, its nose to +z, the rail at y 0: the streetcars in their bright
// colours, the light rail's long white cars with the wave of blue and green, the commuter trains with two decks, the low cars of the
// Portland train in green, white and brown, the freight with its containers two high. No drivers in them (no figures).
// Units: .2 u a metre, a little broader than true; the streetcars .28 (they go among the cars, scale.js).
import { METAL, SHINY, GLOW, hash } from './seattleParkKit.js';
import { container } from './seattleTerminal.js';

const DARK = 0x24282b, GLASS = SHINY + 0x1d2a33, ROOF = 0x9ba1a3, GREY = 0x6d7478;
const PI = Math.PI, two = [-1, 1];
const truck = (a, z, w, r = 0.085) => { a.box(DARK, w * 0.76, 0.1, 0.62, 0, 0.05, z); if (a.lite) return; for (const x of two) for (const q of [-0.2, 0.2]) a.at(x * w * 0.4, r, z + q, x * PI / 2, () => a.disc(0x55595b, r, 0, 0, 0.02, 0, 8)); };
/** Windows down both sides: from z0 to z1, n of them, their height h from y. */
const lights = (a, w, y, h, z0, z1, n, c = GLASS, gap = 0.16) => { for (const s of two) { if (a.lite) { a.quad(c, ...side(s, w, y, h, z0, z1)); continue; } const d = (z1 - z0) / n; for (let i = 0; i < n; i++) a.quad(c, ...side(s, w, y, h, z0 + (i + gap / 2) * d, z0 + (i + 1 - gap / 2) * d)); } };
const side = (s, w, y, h, z0, z1) => { const x = s * w / 2; return s > 0 ? [[x, y, z1], [x, y, z0], [x, y + h, z0], [x, y + h, z1]] : [[x, y, z0], [x, y, z1], [x, y + h, z1], [x, y + h, z0]]; };
/** A band of colour down both sides, its lower and upper edge as functions of t (0..1 along the car). */
const wave = (a, c, w, z0, z1, lo, hi, n = 10) => { const m = a.lite ? 4 : n; for (const s of two) for (let i = 0; i < m; i++) { const t = i / m, u = (i + 1) / m, p = z0 + (z1 - z0) * t, q = z0 + (z1 - z0) * u, x = s * w / 2; const A = [x, lo(t), p], B = [x, lo(u), q], C = [x, hi(u), q], D = [x, hi(t), p]; a.quad(c, ...(s > 0 ? [B, A, D, C] : [A, B, C, D])); } };
/** A nose: the front pushed out and leant back. */
const nose = (a, c, w, z, y0, y1, out, back = 0.1) => {
  const h = w / 2, f = w * 0.34, m = y0 + (y1 - y0) * 0.42, P = (y, x, k) => [x, y, z + k], F = (y0, y1, k0, k1, c) => { a.quad(c, P(y0, -f, k0), P(y0, f, k0), P(y1, f, k1), P(y1, -f, k1)); a.quad(c, P(y0, f, k0), P(y0, h, 0), P(y1, h, 0), P(y1, f, k1)); a.quad(c, P(y0, -h, 0), P(y0, -f, k0), P(y1, -f, k1), P(y1, -h, 0)); };
  F(y0, m, out, out, c); F(m, y1 - 0.06, out, out - back, GLASS); F(y1 - 0.06, y1, out - back, out - back - 0.02, c); a.quad(ROOF, P(y1, -h, 0), P(y1, -f, out - back - 0.02), P(y1, f, out - back - 0.02), P(y1, h, 0));
  a.quad(DARK, P(y0, -h, 0), P(y0, h, 0), P(y0, f, out), P(y0, -f, out)); for (const s of two) a.box(GLOW + 0xfff1cf, 0.07, 0.045, 0.012, s * f * 0.72, y0 + 0.1, z + out + 0.002).box(GLOW + 0xd0281c, 0.05, 0.03, 0.012, s * f * 0.72, y0 + 0.17, z + out + 0.002);
};

// ---- a streetcar: two ends and the low middle between them; what is painted by itself, so that each has its colour ----
export const TRAM = { w: 0.7, end: 2.3, mid: 1.2, h: 0.96 };
export const tramEnd = {
  paint: (a) => { const L = TRAM.end - 0.35, z = -0.17; a.wall(0xffffff, L, 0.3, TRAM.w / 2, 0.14, z, PI / 2).wall(0xffffff, L, 0.3, -TRAM.w / 2, 0.14, z, -PI / 2).wall(0xffffff, L, 0.1, TRAM.w / 2, 0.78, z, PI / 2).wall(0xffffff, L, 0.1, -TRAM.w / 2, 0.78, z, -PI / 2); nose(a, 0xffffff, TRAM.w, z + L / 2, 0.14, 0.88, 0.33, 0.2); },
  rest: (a) => {
    const L = TRAM.end - 0.35, z = -0.17, w = TRAM.w; for (const s of two) { a.wall(DARK, L, 0.34, s * (w / 2 - 0.004), 0.44, z, s * PI / 2); a.quad(0xdfe2e2, ...side(s, w + 0.004, 0.41, 0.03, z - L / 2, z + L / 2)); } lights(a, w + 0.008, 0.47, 0.28, z - L / 2, z + L / 2 - 0.1, 5);
    for (const s of two) { a.quad(GLASS, ...side(s, w + 0.014, 0.18, 0.58, z - 0.62, z - 0.2)); if (!a.lite) for (const q of [-0.62, -0.41, -0.2]) a.box(0xd8dada, 0.01, 0.6, 0.016, s * (w / 2 + 0.008), 0.17, z + q); }
    a.quad(ROOF, [-w / 2, 0.88, z + L / 2], [w / 2, 0.88, z + L / 2], [w / 2, 0.88, z - L / 2], [-w / 2, 0.88, z - L / 2]).box(0xc6cacb, 0.46, 0.09, 1.1, 0, 0.88, z - 0.1).box(GREY, 0.4, 0.07, 0.4, 0, 0.88, z + 0.7); truck(a, z + 0.15, w); a.box(GLOW + 0xffb84a, 0.3, 0.055, 0.01, 0, 0.79, z + L / 2 + 0.135); a.box(DARK, w * 0.9, 0.06, L, 0, 0.08, z);
  },
};
export const tramMid = {
  paint: (a) => { for (const s of two) a.wall(0xffffff, TRAM.mid, 0.3, s * TRAM.w / 2, 0.14, 0, s * PI / 2).wall(0xffffff, TRAM.mid, 0.1, s * TRAM.w / 2, 0.78, 0, s * PI / 2); },
  rest: (a) => {
    const w = TRAM.w, L = TRAM.mid; for (const s of two) { a.wall(DARK, L, 0.34, s * (w / 2 - 0.004), 0.44, 0, s * PI / 2); a.quad(0xdfe2e2, ...side(s, w + 0.004, 0.41, 0.03, -L / 2, L / 2)); a.quad(GLASS, ...side(s, w + 0.014, 0.16, 0.6, -0.34, 0.34)); if (!a.lite) for (const q of [-0.34, 0, 0.34]) a.box(0xd8dada, 0.01, 0.62, 0.016, s * (w / 2 + 0.008), 0.15, q); }
    for (const z of two) a.box(0x3c4042, w * 0.9, 0.68, 0.1, 0, 0.16, z * (L / 2 + 0.03)); a.quad(ROOF, [-w / 2, 0.88, L / 2], [w / 2, 0.88, L / 2], [w / 2, 0.88, -L / 2], [-w / 2, 0.88, -L / 2]).box(0xc6cacb, 0.44, 0.07, 0.6, 0, 0.88, 0); a.box(DARK, w * 0.9, 0.06, L, 0, 0.08, 0);
    // (the arm that reaches up to the wire)
    if (!a.lite) { for (const s of [-0.12, 0.12]) a.bar(GREY, [s, 0.95, -0.2], [s, 1.3, 0.28], 0.014).bar(GREY, [s, 1.3, 0.28], [s * 0.7, 1.7, -0.06], 0.012); a.box(DARK, 0.5, 0.02, 0.05, 0, 1.7, -0.06); }
  },
};

// ---- the light rail: 29 m, a cab at each end ----
export const LINK = { len: 5.8, w: 0.6, h: 0.86 };
export const linkCar = (a) => {
  const L = LINK.len - 0.5, w = LINK.w; a.box(0xf1f2ef, w, 0.2, L, 0, 0.6, 0).box(0xf1f2ef, w, 0.28, L, 0, 0.12, 0).box(DARK, w - 0.01, 0.24, L, 0, 0.38, 0); lights(a, w + 0.008, 0.4, 0.2, -L / 2 + 0.05, L / 2 - 0.05, 13, GLASS, 0.12);
  wave(a, 0x1f5fa8, w + 0.008, -L / 2, L / 2, () => 0.12, (t) => 0.24 + 0.08 * Math.sin(t * 6.28 * 1.5)); wave(a, 0x2f9a8a, w + 0.012, -L / 2, L / 2, (t) => 0.2 + 0.075 * Math.sin(t * 6.28 * 1.5 + 0.35), (t) => 0.25 + 0.08 * Math.sin(t * 6.28 * 1.5 + 0.15)); wave(a, 0x79b84a, w + 0.014, -L / 2, L / 2, (t) => 0.25 + 0.08 * Math.sin(t * 6.28 * 1.5 + 0.15), (t) => 0.275 + 0.08 * Math.sin(t * 6.28 * 1.5 + 0.05));
  for (const s of two) { for (const z of [-1.75, -0.72, 0.72, 1.75]) { a.quad(GLASS, ...side(s, w + 0.02, 0.15, 0.5, z - 0.17, z + 0.17)); if (!a.lite) for (const q of [-0.17, 0, 0.17]) a.box(0xc9cdce, 0.008, 0.52, 0.012, s * (w / 2 + 0.011), 0.14, z + q); } for (const z of [-0.36, 0.36]) a.box(0x2c3032, w + 0.012, 0.7, 0.07, 0, 0.11, z); }
  for (const s of two) a.at(0, 0, 0, s > 0 ? 0 : PI, () => nose(a, 0xf1f2ef, w, L / 2, 0.1, 0.8, 0.24, 0.12)); a.quad(ROOF, [-w / 2, 0.801, L / 2], [w / 2, 0.801, L / 2], [w / 2, 0.801, -L / 2], [-w / 2, 0.801, -L / 2]); for (const z of [-1.7, -0.9, 0.9, 1.7]) a.box(0xc3c8c9, 0.36, 0.07, 0.56, 0, 0.8, z);
  truck(a, -1.9, w); truck(a, 0, w); truck(a, 1.9, w); if (!a.lite) { for (const s of [-0.12, 0.12]) a.bar(GREY, [s, 0.82, -0.3], [s, 1.02, 0.12], 0.012).bar(GREY, [s, 1.02, 0.12], [s * 0.7, 1.24, -0.14], 0.012); a.box(DARK, 0.42, 0.02, 0.04, 0, 1.24, -0.14); }
};

// ---- the commuter train: cars with two decks, their ends lower, and its engine ----
export const SOUND = { len: 5.1, w: 0.62 };
export const sounderCar = (a) => {
  const w = SOUND.w, W = 0xeeefec, B = 0x24568f, T = 0x2f9490; a.box(W, w, 0.86, 3.3, 0, 0.1, 0); for (const s of two) { a.box(W, w, 0.72, 0.62, 0, 0.17, s * 1.93); a.quad(W, [-w / 2, 0.96, s * 1.65], [-w / 2, 0.89, s * 2.24], [w / 2, 0.89, s * 2.24], [w / 2, 0.96, s * 1.65]).quad(W, [w / 2, 0.96, s * 1.65], [w / 2, 0.89, s * 2.24], [-w / 2, 0.89, s * 2.24], [-w / 2, 0.96, s * 1.65]); a.box(W, w, 0.72, 0.26, 0, 0.17, s * 2.37); truck(a, s * 1.95, w); a.box(DARK, 0.3, 0.62, 0.1, 0, 0.18, s * 2.52); }
  for (const s of two) { for (const z of [-1.92, 1.92]) { a.quad(0x9aa4aa, ...side(s, w + 0.008, 0.18, 0.56, z - 0.2, z + 0.2)); a.quad(GLASS, ...side(s, w + 0.012, 0.46, 0.22, z - 0.15, z - 0.03)).quad(GLASS, ...side(s, w + 0.012, 0.46, 0.22, z + 0.03, z + 0.15)); } a.quad(B, ...side(s, w + 0.006, 0.44, 0.13, -1.64, 1.64)); a.quad(T, ...side(s, w + 0.008, 0.4, 0.05, -1.64, 1.64)); }
  lights(a, w + 0.008, 0.21, 0.17, -1.6, 1.6, 9); lights(a, w + 0.008, 0.64, 0.17, -1.6, 1.6, 9); a.box(0xb9bfc1, 0.4, 0.03, 3, 0, 0.955, 0); a.box(DARK, w - 0.12, 0.05, 2.6, 0, 0.06, 0);
};
const cabNose = (a, c, w, z, top, s = 1) => { const P = (y, k) => [y, k]; const pts = [P(0.18, 0.42), P(0.46, 0.4), P(0.66, 0.26), P(top, 0.02)]; for (let i = 0; i < 3; i++) { const [y0, k0] = pts[i], [y1, k1] = pts[i + 1]; a.quad(i === 2 ? GLASS : c, [-w / 2, y0, z + k0], [w / 2, y0, z + k0], [w / 2, y1, z + k1], [-w / 2, y1, z + k1]); for (const x of two) { const A = [x * w / 2, y0, z], B = [x * w / 2, y0, z + k0], C = [x * w / 2, y1, z + k1], D = [x * w / 2, y1, z]; a.quad(c, ...(x > 0 ? [B, A, D, C] : [A, B, C, D])); } } for (const x of two) a.box(GLOW + 0xfff1cf, 0.07, 0.07, 0.02, x * 0.14, 0.34, z + 0.415); a.box(DARK, w * 0.8, 0.1, 0.1, 0, 0.09, z + 0.36); };
export const LOCO = { len: 4.2, w: 0.6 };
export const sounderLoco = (a) => {
  const w = LOCO.w, W = 0xe9ebe8, B = 0x24568f, T = 0x2f9490; a.box(W, w, 0.66, 3.6, 0, 0.18, -0.24); cabNose(a, W, w, 1.56, 0.84); a.quad(B, ...side(1, w + 0.008, 0.18, 0.2, -2.04, 1.56)).quad(B, ...side(-1, w + 0.008, 0.18, 0.2, -2.04, 1.56)); wave(a, T, w + 0.01, -2.04, 1.56, () => 0.38, (t) => 0.42 + 0.1 * t); lights(a, w + 0.012, 0.58, 0.16, 1.02, 1.4, 1); for (const z of [-1.5, -0.9, 0.1]) a.box(GREY, 0.42, 0.06, 0.4, 0, 0.84, z); for (const s of two) for (const z of [-1.6, -1.05, -0.5]) a.quad(0x596066, ...side(s, w + 0.012, 0.6, 0.16, z, z + 0.42)); a.box(DARK, w - 0.08, 0.14, 1.1, 0, 0.05, -0.2); truck(a, -1.45, w, 0.1); truck(a, 1.05, w, 0.1);
};

// ---- the Portland train: short low cars on single wheels, a tail with a fin, its engine ----
export const TALGO = { len: 2.66, w: 0.58 };
const EVER = 0x1f4b3f, CREAM = 0xece6d6, MOCHA = 0x7a5136;
export const talgoCar = (a) => { const w = TALGO.w; a.box(CREAM, w, 0.56, 2.56, 0, 0.1, 0).box(0xc9c6bb, w - 0.1, 0.05, 2.5, 0, 0.66, 0); for (const s of two) { a.quad(EVER, ...side(s, w + 0.006, 0.34, 0.24, -1.28, 1.28)); a.quad(MOCHA, ...side(s, w + 0.006, 0.18, 0.08, -1.28, 1.28)); a.box(DARK, 0.42, 0.52, 0.06, 0, 0.12, s * 1.3); } lights(a, w + 0.012, 0.37, 0.16, -1.1, 1.1, 6); a.quad(GLASS, ...side(1, w + 0.014, 0.14, 0.44, -1.24, -1.12)); truck(a, -1.25, w, 0.075); };
export const talgoLoco = (a) => { const w = LOCO.w; a.box(EVER, w, 0.64, 3.6, 0, 0.18, -0.24); cabNose(a, EVER, w, 1.56, 0.82); wave(a, CREAM, w + 0.008, -2.04, 1.56, (t) => 0.3 - 0.1 * t, (t) => 0.5 - 0.2 * t); wave(a, MOCHA, w + 0.01, -2.04, 1.56, (t) => 0.22 - 0.04 * t, (t) => 0.3 - 0.1 * t); lights(a, w + 0.012, 0.58, 0.16, 1.02, 1.4, 1); for (const z of [-1.6, -1, -0.2, 0.5]) a.box(GREY, 0.42, 0.06, 0.42, 0, 0.82, z); a.box(DARK, w - 0.08, 0.14, 1.1, 0, 0.05, -0.2); truck(a, -1.45, w, 0.1); truck(a, 1.05, w, 0.1); };

// ---- the freight: orange engines, wells with containers two high ----
export const FREIGHT = { len: 4.5, w: 0.62 };
export const freightLoco = (a) => { const O = 0xd86a24, K = 0x26282a, w = 0.6; a.box(K, w, 0.08, 4.3, 0, 0.2, 0).box(O, 0.4, 0.5, 2.7, 0, 0.28, -0.5, 0, K).box(O, w, 0.62, 0.62, 0, 0.28, 1.16, 0, K).box(O, 0.44, 0.36, 0.5, 0, 0.28, 1.72, 0, K); for (const s of two) { a.quad(0xe8c23a, ...side(s, 0.408, 0.42, 0.05, -1.85, 0.85)); a.quad(GLASS, ...side(s, w + 0.008, 0.64, 0.16, 0.95, 1.36)); for (let i = 0; i < 5; i++) a.quad(K, ...side(s, 0.41, 0.54, 0.16, -1.8 + i * 0.5, -1.45 + i * 0.5)); if (!a.lite) a.rail(METAL + 0xd8dadb, [[s * 0.28, -2.1], [s * 0.28, 0.8]], 0.28, 0.2, 0.4, 0.008); a.box(GLOW + 0xfff1cf, 0.05, 0.05, 0.012, s * 0.06, 0.55, 1.975); } a.quad(GLASS, [-0.26, 0.66, 1.476], [0.26, 0.66, 1.476], [0.26, 0.84, 1.476], [-0.26, 0.84, 1.476]); for (const z of [-1.5, -1.0, -0.2]) a.box(0x3a3d40, 0.44, 0.08, 0.34, 0, 0.78, z); a.box(K, 0.46, 0.14, 1.2, 0, 0.06, 0); truck(a, -1.4, w, 0.1); truck(a, 1.35, w, 0.1); };
export const wellCar = (k) => (a) => { const c = [0xb4502c, 0xd8b03a][k & 1], w = 0.62; for (const s of two) { a.box(c, 0.04, 0.24, 3.6, s * (w / 2 - 0.02), 0.1, 0).box(c, w, 0.1, 0.5, 0, 0.22, s * 2.0); truck(a, s * 1.95, w); } a.box(DARK, w - 0.06, 0.03, 3.5, 0, 0.09, 0); for (const j of [0, 1]) container(a, hash(k * 2.3 + 1.7, j * 5.1 + k), 0, 0.12 + j * 0.44, 0, 0, 3.3, 0.52, 0.43); };
