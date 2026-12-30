// Seattle Center's halls of 1962 and after: the Science Center round its pools under five white arches, the glass garden, the arena
// under the old Coliseum roof, the Armory, the opera, the theatres and the low halls of the fair. Measured on the aerial photograph
// of 2025 and OpenStreetMap's outlines (OpenStreetMap contributors, ODbL 1.0), and written in the map's own units: `here` moves a
// building's makings to its middle. How the rows are read: seattleLandmarks.js.
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';
import { decks, cars, bridge } from './seattleDowntown.js';

const WHITE = 0xe9e7e0, STEEL = METAL + 0xb9bfc4, DARK = 0x2a2e31, IRON = METAL + 0x33383b, CONC = 0xb5b2a9, LAMP = GLOW + 0xffe9b0, PI = Math.PI;
/** A plan by its west, north, east and south sides. */
const plot = (x0, z0, x1, z1) => rect(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2);
/** A row whose maker works in the map's own places: its box is x0, z0, x1, z1. */
const here = (id, name, [x0, z0, x1, z1], h, make, o = {}) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; return { id, name, x, z, w: x1 - x0, d: z1 - z0, h, fixed: true, map: !!name && !o.minor, make: (a, c) => a.at(-x, 0, -z, 0, () => make(a, c)), ...o }; };

// ---- the Pacific Science Center (Yamasaki, 1962): walls of thin pointed ribs, white, round a court of water ----
/** One wall of it: ribs a foot apart that meet in points at the top and stand a little over the roof. */
function gothic(a, w, h, x, z, ry) {
  if (w < 0.5) return; const n = Math.max(2, Math.round(w / (a.lite ? 0.9 : 0.36))), s = w / n, o = 0.07, k = 0.05;
  a.at(x, 0, z, ry, () => { for (let i = 0; i <= n; i++) { const u = -w / 2 + i * s, top = h + 0.16; a.quad(0xf3f1ea, [u - k, 0, 0], [u, 0, o], [u, top, o], [u - k, top, 0]).quad(0xd3d0c6, [u, 0, o], [u + k, 0, 0], [u + k, top, 0], [u, top, o]); if (i < n && !a.lite) { const m = u + s / 2, y = h - s * 1.5; a.quad(0xdad7cd, [u + k, y, 0.012], [m, h - 0.12, 0.05], [m, h + 0.04, 0.05], [u + k * 0.6, y + 0.14, 0.03]).quad(0xefede6, [m, h - 0.12, 0.05], [u + s - k, y, 0.012], [u + s - k * 0.6, y + 0.14, 0.03], [m, h + 0.04, 0.05]); } } });
}
const ribbed = (a, R, h, o = {}) => { a.prism('white', R, 0, h, null); a.cap(o.roof || 'gravel', R, h - 0.06); a.rim('white', R, h - 0.06, 0.1, 0.08); const n = R.length; for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; if (!(o.skip && o.skip(i))) gothic(a, l - 0.1, h, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(nx, nz)); } };
function scienceEast(a) {
  ribbed(a, plot(-129.3, -245.3, -118.8, -231.7), 2.0); a.cap(METAL + 0x23303f, plot(-126.7, -244.6, -123.4, -237), 1.99); for (let i = 0; i < 9; i++) a.quad(0x8f9aa2, [-126.7, 1.996, -244.6 + i * 0.95], [-123.4, 1.996, -244.6 + i * 0.95], [-123.4, 1.996, -244.64 + i * 0.95], [-126.7, 1.996, -244.64 + i * 0.95]);
  a.box('cwG', 3.4, 1.3, 13.0, -120.4, 1.94, -238.4, 0, 'gravel'); a.plant(-122.6, 1.95, -233.6, 1.2, 1.6, 0.5); a.at(-129.4, 0, -239.6, -PI / 2, () => { a.box(DARK, 2.0, 0.12, 0.7, 0, 0.98, 0.35); a.pane('door', 0.8, 0.9, -0.45, 0, 0.1).pane('door', 0.8, 0.9, 0.45, 0, 0.1); });
  a.at(-124, 0, -231.6, 0, () => { a.box('white', 6.4, 0.5, 0.1, 0, 1.2, 0.1); a.text('PACIFIC SCIENCE CENTER', 0.32, 0, 1.3, 0.17, 0, 0x2f5f8f, { deep: 0.04 }); a.pane('door', 0.9, 0.95, 0, 0, 0.09); });
}
function scienceDome(a) {
  const X = -120.2, Z = -250.7; ribbed(a, plot(-125.2, -256.3, -118.7, -245.6), 1.35, { roof: 'sedum' }); a.lathe('white', [[4.2, 0], [4.2, 1.4]], 28, X, 0, Z); a.lathe('cwG', [[4.2, 1.4], [3.55, 1.85]], 28, X, 0, Z); a.lathe(WHITE, [[4.25, 1.34], [4.25, 1.46], [4.1, 1.46]], 28, X, 0, Z); a.dome('white', 3.55, 1.25, X, 1.85, Z, 28, 6);
  if (!a.lite) for (let i = 0; i < 14; i++) { const t = i * 0.4488, P = Array.from({ length: 6 }, (_, k) => { const b = k / 5 * 1.45; return [X + Math.sin(t) * Math.cos(b) * 3.57, 1.86 + Math.sin(b) * 1.26, Z + Math.cos(t) * Math.cos(b) * 3.57]; }); a.pipe(0xc9c8c2, P, 0.018, 3); }
  a.at(X + 2.98, 0.42, Z + 2.98, PI / 4, () => a.text('LASER DOME', 0.36, 0, 0, 0, 0, 0x8a2f7a, { deep: 0.05 }));
}
const scienceBox = (x0, z0, x1, z1, h, word, face = 0) => (a) => { ribbed(a, plot(x0, z0, x1, z1), h); a.plant((x0 + x1) / 2, h - 0.06, (z0 + z1) / 2, 1.6, 1.3, 0.4); if (word) a.at((x0 + x1) / 2, 0, face ? z0 - 0.02 : z1 + 0.02, face ? PI : 0, () => { a.box(0x1f3f6f, 2.2, 0.7, 0.12, 0, h * 0.52, 0.06); a.text(word, 0.42, 0, h * 0.52 + 0.14, 0.13, 0, GLOW + 0xf4f2ea, { deep: 0.03 }); a.pane('door', 0.9, 0.9, 0, 0, 0.08); }); };
/** One of the five: four stems of slender rods that branch into ribs and meet in a crown, round lamps hung in its net; 30 m. */
function spaceArch(a, { lite }) {
  const R = 1.08, Y = 3.5, H = 6.05, C = WHITE, P = (t, s) => { const r = R * Math.pow(1 - Math.pow(t, 1.9), 0.62), y = Y + (H - Y) * (1 - Math.pow(1 - t, 1.55)); return [Math.sin(s) * r, y, Math.cos(s) * r]; }, m = lite ? 1 : 2, N = lite ? 4 : 7, sp = PI / 4 / m;
  for (let k = 0; k < 4; k++) {
    const s0 = PI / 4 + k * PI / 2;
    for (let j = -m; j <= m; j++) { // the rods of a stem spread as they rise
      const f = [Math.sin(s0) * R + Math.cos(s0) * j * 0.045, 0, Math.cos(s0) * R - Math.sin(s0) * j * 0.045], L = [f, [f[0], 1.9, f[2]]]; for (let i = 0; i <= N; i++) { const t = i / N, q = P(t, s0 + j * sp * Math.min(1, 0.28 + t * 1.6)); L.push(q); } a.pipe(C, L, j ? 0.024 : 0.036, lite ? 3 : 4);
    }
    a.box(CONC, 0.34, 0.14, 0.34, Math.sin(s0) * R, 0, Math.cos(s0) * R, s0); for (const y of [0.9, 1.9, 2.8]) a.at(Math.sin(s0) * R, y, Math.cos(s0) * R, s0, () => a.box(C, 0.26, 0.05, 0.1, 0, 0, 0));
    if (lite) continue; // the net: pointed arches from stem to stem, a second row over them
    const s1 = s0 + PI / 2; for (const [t0, t1, q] of [[0.02, 0.34, 1], [0.24, 0.52, 1], [0.44, 0.7, 1]]) for (const e of [-1, 1]) { const A = []; for (let i = 0; i <= 4; i++) { const u = i / 4, mid = (s0 + s1) / 2; A.push(P(t0 + (t1 - t0) * Math.pow(u, 1.5) * q, mid + e * (PI / 4) * (1 - u) * 0.94)); } a.pipe(C, A, 0.018, 3); }
    for (let i = 0; i < 3; i++) { const q = P(0.2 + i * 0.2, s0 + PI / 4 + (i % 2 ? 0.16 : -0.16)); a.ball(GLOW + 0xfffbee, 0.065, q[0] * 0.94, q[1], q[2] * 0.94, 6); }
  }
  for (const t of lite ? [0.5] : [0.36, 0.66, 0.9]) { const L = Array.from({ length: 17 }, (_, i) => P(t, i * PI / 8)); a.pipe(C, L, 0.02, 3); } a.ball(C, 0.08, 0, H, 0, 6);
}
const ARCH = [[-135.1, -253.05], [-133.95, -250.4], [-136.4, -249.3], [-139.05, -248.1], [-137.7, -245.6]], BOWL = [[-140.4, -241.9], [-142.2, -240.0], [-139.2, -239.4], [-133.7, -240.65], [-132.1, -241.9], [-135.0, -246.6], [-138.1, -253.6], [-139.9, -252.1]];
/** A bowl of the pools: a shallow dish of concrete on a stem, a fountain standing in it. */
const bowl = (a) => { a.lathe(0xcfccc2, [[0.1, 0], [0.12, 0.28], [0.5, 0.42], [0.56, 0.5], [0.48, 0.5], [0.1, 0.42]], 12, 0, 0, 0); a.cap(SHINY + 0x86a8b4, ringOf(0.5, 12), 0.47); if (!a.lite) for (let i = 0; i < 6; i++) { const t = i * PI / 3; a.pipe(0xdfe9ee, [[Math.sin(t) * 0.05, 0.48, Math.cos(t) * 0.05], [Math.sin(t) * 0.2, 0.95, Math.cos(t) * 0.2], [Math.sin(t) * 0.38, 0.8, Math.cos(t) * 0.38], [Math.sin(t) * 0.46, 0.48, Math.cos(t) * 0.46]], 0.014, 3); } };

// ---- Chihuly Garden and Glass (2012): the Glasshouse with its garland, the garden, the gallery with the white roof ----
const HOT = [0xd8301c, 0xf0641c, 0xf59a20, 0xf7c93a, 0xc8202c, 0xe8481c];
function glasshouse(a, { lite }) {
  const w = 1.36, d = 3.05, H = 2.42, S = (t) => { const u = Math.max(-1, Math.min(1, t)); return [u * w * (1 - 0.05 * (1 - Math.abs(u))), 0.85 + (H - 0.85) * Math.pow(1 - Math.abs(u) ** 1.9, 0.72)]; }, n = lite ? 6 : 12, m = 8;
  a.prism(0x6f7a72, rect(w * 2, d * 2), 0, 0.12, null); a.cap('pave', rect(w * 2, d * 2), 0.13);
  for (let j = 0; j <= n; j++) { const z = -d + 2 * d * j / n, L = [[-w, 0.1, z]]; for (let i = 0; i <= m; i++) { const p = S(i / m * 2 - 1); L.push([p[0], p[1], z]); } L.push([w, 0.1, z]); a.pipe(0x9fb4a8, L, j % 3 ? 0.02 : 0.04, 4); }
  for (let i = 0; i <= m; i++) { const p = S(i / m * 2 - 1); a.limb(0x9fb4a8, [p[0], p[1], -d], [p[0], p[1], d], 0.018, 0.018, 3); } a.box(WHITE, 0.26, 0.07, d * 2, 0, H - 0.04, 0);
  for (const s of [-1, 1]) { a.box(0x9fb4a8, 0.05, 0.05, d * 2, s * w, 0.45, 0); for (let i = 1; i < m; i++) { const p = S(i / m * 2 - 1); a.limb(0x9fb4a8, [p[0], 0.1, s * d], [p[0], p[1], s * d], 0.018, 0.018, 3); } }
  if (lite) { for (let i = 0; i < m; i++) { const p = S(i / m * 2 - 1), q = S((i + 1) / m * 2 - 1); a.quad(METAL + 0x7da59a, [p[0], p[1], d], [q[0], q[1], d], [q[0], q[1], -d], [p[0], p[1], -d]); } for (const s of [-1, 1]) a.wall(METAL + 0x7da59a, d * 2, 0.75, s * w, 0.1, 0, s * PI / 2); }
  a.clear(() => { for (let i = 0; i < m; i++) { const p = S(i / m * 2 - 1), q = S((i + 1) / m * 2 - 1); a.quad(0, [p[0], p[1], d], [q[0], q[1], d], [q[0], q[1], -d], [p[0], p[1], -d]); for (const s of [-1, 1]) a.quad(0, [s * p[0], 0.1, s * d], [s * q[0], 0.1, s * d], [s * q[0], q[1], s * d], [s * p[0], p[1], s * d]); } for (const s of [-1, 1]) a.wall(0, d * 2, 0.75, s * w, 0.1, 0, s * PI / 2); });
  for (let i = 0; i < (lite ? 16 : 64); i++) { const k = i * (lite ? 4 : 1), z = -2.75 + (k * 0.0862), c = HOT[(k * 7) % 6], r = 0.13 + (k * 13 % 7) * 0.022, x = Math.sin(k * 2.4) * 0.34, y = 1.95 - Math.abs(x) * 0.7 - (k * 5 % 9) * 0.035; a.at(x, y, z, k * 1.7, () => { a.surf(SHINY + c, (s, t) => { const q = s * 6.28318, e = r * (0.25 + t * 0.75) * (1 + 0.12 * Math.sin(q * 5)); return [Math.sin(q) * e, -t * t * r * 0.8 + 0.04 * Math.cos(q * 5) * t, Math.cos(q) * e]; }, lite ? 5 : 10, 1); a.surf(SHINY + c, (s, t) => { const q = s * 6.28318, e = r * (0.25 + t * 0.75) * (1 + 0.12 * Math.sin(q * 5)); return [Math.sin(q) * e, -t * t * r * 0.8 + 0.04 * Math.cos(q * 5) * t, Math.cos(q) * e]; }, lite ? 5 : 10, 1, 4, 1, true); }); }
}
/** The gallery: a low hall, its long roof white, vines on its garden side, a planted roof at its south end. */
function gallery(a) {
  const y = 1.55; a.mass('ribD', plot(-122.2, -275.8, -116.6, -260.8), 0, [{ h: y }], { min: 99, roof: 'white', parapet: 0.12 }); a.prism('ribD', plot(-122.2, -260.8, -116.1, -258.9), 0, 1.0, 'sedum'); for (let i = 0; i < 12; i++) a.ball('jungle', 0.44, -116.5, 0.5 + (i * 7 % 5) * 0.14, -274.6 + i * 1.12, 6, 0.4, 1.3, 1.3);
  a.box('cwC', 2.4, 1.3, 1.8, -114.8, 0, -274.4, 0, 'white'); a.at(-114.8, 0, -275.3, PI, () => { a.pane('door', 0.9, 0.95, 0, 0, 0.03); a.box(DARK, 3, 0.1, 0.8, 0, 1.06, 0.3); a.text('CHIHULY GARDEN AND GLASS', 0.24, 0, 1.34, 0.02, 0, 0xeae6da, { deep: 0.04, back: 1 }); }); a.plant(-121, y, -261.8, 1, 0.9, 0.35);
}
/** The mosaic of the Mural Amphitheatre (Horiuchi, 1962): a bent wall 18 m long, its glass in oranges, blues, white and gold. */
function mural(a) {
  const n = 26, m = 8, V = (i, k = 0) => { const t = (i / n - 0.5) * 1.1; return [-123.4 + (1 - Math.cos(t)) * 3.6 * -0.55 + k, -266.1 + Math.sin(t) * 3.6]; }, hue = [0xe8e2d2, 0xd8a83c, 0xd8662c, 0x8a3424, 0x3a3f48, 0x2f5f8f, 0x5f8fae, 0xc9b79a];
  a.prism('conc', [[-126.1, -268.4], [-123.6, -268.6], [-123.6, -263.6], [-126.1, -263.8]], 0, 0.2, 'deck');
  for (let i = 0; i < n; i++) { const p = V(i), q = V(i + 1), h = 1.04 / m; a.quad(CONC, [q[0] + 0.14, 0.2, q[1]], [p[0] + 0.14, 0.2, p[1]], [p[0] + 0.14, 1.26, p[1]], [q[0] + 0.14, 1.26, q[1]]); for (let j = 0; j < m; j++) { const u = 0.2 + j * h, e = Math.sin(i * 0.37 + 1) * 2.2 + Math.cos(j * 0.8 + i * 0.21) * 1.9 + (i * 7 + j * 5) % 3 * 0.7; a.quad(hue[Math.floor(e + 20) % 8], [p[0], u, p[1]], [q[0], u, q[1]], [q[0], u + h, q[1]], [p[0], u + h, p[1]]); } a.quad(CONC, [p[0], 1.24, p[1]], [q[0], 1.24, q[1]], [q[0] + 0.14, 1.24, q[1]], [p[0] + 0.14, 1.24, p[1]]); }
}
/** The garden's glass: a sun, reeds, spires, balls. */
const sun = (a) => { a.cyl(0x6a5a48, 1.25, 1.3, 0.14, 20, 0, 0, 0); a.cap('jungle', ringOf(1.2, 20), 0.15); a.limb(DARK, [0, 0, 0], [0, 1.0, 0], 0.05, 0.05, 5); for (let i = 0; i < (a.lite ? 24 : 80); i++) { const u = (i + 0.5) / (a.lite ? 24 : 80), y = 1 - 2 * u, r = Math.sqrt(1 - y * y), t = i * 2.39996, k = 0.62, D = [Math.cos(t) * r, y, Math.sin(t) * r], c = SHINY + [0xf7c21c, 0xf5a81c, 0xfad85a][i % 3], b = 0.22; a.limb(c, [0, 1.1, 0], [D[0] * k * 0.7, 1.1 + D[1] * k * 0.7, D[2] * k * 0.7], 0.035, 0.035, 3).limb(c, [D[0] * k * 0.7, 1.1 + D[1] * k * 0.7, D[2] * k * 0.7], [D[0] * k + D[2] * b, 1.1 + D[1] * k + 0.06, D[2] * k - D[0] * b], 0.035, 0.01, 3); } };
const reeds = (c, n, h, r) => (a) => { a.ball('jungle', r, 0, 0.02, 0, 7, 1, 0.4, 1); for (let i = 0; i < (a.lite ? n / 3 : n); i++) { const t = i * 2.4, q = Math.sqrt((i + 0.5) / n) * r * 0.85, k = h * (0.7 + (i * 7 % 5) * 0.08); a.limb(SHINY + c[i % c.length], [Math.cos(t) * q, 0, Math.sin(t) * q], [Math.cos(t) * q * 1.12, k, Math.sin(t) * q * 1.12], 0.028, 0.006, 4); } };
const orbs = (a) => { a.ball('jungle', 0.8, 0, 0.02, 0, 7, 1, 0.35, 1); for (const [c, r, x, z] of [[0x1c4fc8, 0.24, 0, 0], [0x8a2fb0, 0.17, 0.42, 0.2], [0xe8481c, 0.15, -0.4, 0.24], [0x1f9a78, 0.18, -0.1, -0.44], [0xf0b01c, 0.12, 0.3, -0.36]]) a.ball(SHINY + c, r, x, r + 0.14, z, 10); };
/** The covered walk of pale green glass that goes round the garden. */
function glassWalk(a) { const L = [[-122.6, -258.35], [-117.7, -258.5], [-113.8, -259.0], [-111.1, -259.4], [-107.6, -259.1], [-105.2, -258.4]]; for (let i = 0; i + 1 < L.length; i++) { const [p, q] = [L[i], L[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * 0.32, nz = (q[0] - p[0]) / l * 0.32; a.both(METAL + 0x9fc8bc, [p[0] + nx, 0.86, p[1] + nz], [q[0] + nx, 0.86, q[1] + nz], [q[0] - nx, 0.98, q[1] - nz], [p[0] - nx, 0.98, p[1] - nz]); const n = Math.round(l / 1.1); for (let k = 0; k < n; k++) { const t = k / n; a.limb(STEEL, [p[0] + (q[0] - p[0]) * t - nx * 0.7, 0, p[1] + (q[1] - p[1]) * t - nz * 0.7], [p[0] + (q[0] - p[0]) * t, 0.92, p[1] + (q[1] - p[1]) * t], 0.028, 0.02, 4); a.bar(STEEL, [p[0] + (q[0] - p[0]) * t + nx, 0.85, p[1] + (q[1] - p[1]) * t + nz], [p[0] + (q[0] - p[0]) * t - nx, 0.97, p[1] + (q[1] - p[1]) * t - nz], 0.03); } } }

// ---- Climate Pledge Arena: Paul Thiry's roof of 1962 kept in the air while a new house was dug under it (2021) ----
function arena(a, { lite }) {
  const X = -172.55, Z = -302.1, w = 12.35, i0 = 10.5, y0 = 1.72, y1 = 2.16, H = 6.3;
  a.at(X, 0, Z, 0, () => {
    const O = rect(w * 2, w * 2), I = rect(i0 * 2, i0 * 2), G = rect(21.4, 21.4); a.prism('cwC', G, 0, 1.78, null); a.prism(0x8d8a82, G, 0, 0.12, null);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, [p, q, r, s, u, v] = [O[j], O[i], I[i], I[j], G[i], G[j]]; a.quad('white', [p[0], y0 + 0.34, p[1]], [q[0], y0 + 0.34, q[1]], [r[0], y1, r[1]], [s[0], y1, s[1]]); a.quad(WHITE, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y0 + 0.34, q[1]], [p[0], y0 + 0.34, p[1]]); a.quad(0xc9c6bc, [q[0], y0, q[1]], [p[0], y0, p[1]], [v[0], y0 + 0.06, v[1]], [u[0], y0 + 0.06, u[1]]); }
    // four saddles, level at their edges, that climb to one crown; the ribs between them
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) a.surf('seamP', (s, t) => [sx * i0 * s, y1 + (H - y1) * (1 - s) * (1 - t), sz * i0 * t], lite ? 6 : 14, lite ? 6 : 12, 10.5, 12, sx * sz > 0);
    for (let k = 0; k < 4; k++) a.at(0, 0, 0, k * PI / 2, () => { a.quad(0x7f938c, [-0.42, H + 0.02, 0], [-0.42, y1 + 0.04, i0], [0.42, y1 + 0.04, i0], [0.42, H + 0.02, 0]); for (const s of [-1, 1]) { const f = [[s * 0.42, y1 - 0.4, i0], [s * 0.42, H - 0.4, 0], [s * 0.42, H + 0.02, 0], [s * 0.42, y1 + 0.04, i0]]; a.quad(0xb9beb8, ...(s > 0 ? f : [f[1], f[0], f[3], f[2]])); } });
    a.box(IRON, 1.3, 0.3, 1.3, 0, H - 0.05, 0); for (let k = 0; k < 4; k++) a.at(0, 0, 0, k * PI / 2, () => { a.box(0x5b6064, 0.5, 0.34, 0.9, 0, H, 0.95); a.box(IRON, 0.9, 0.5, 0.06, 0, H + 0.1, 1.42); });
    // the buttresses at the middle of each side, white legs that lean out to the ground
    for (let k = 0; k < 4; k++) if (k !== 0) a.at(0, 0, 0, k * PI / 2, () => { for (const s of [-1, 1]) { const e = s * 0.5; a.quad(WHITE, [e, 0, s > 0 ? 15.2 : 11.4], [e, 0, s > 0 ? 11.4 : 15.2], [e, s > 0 ? 2.0 : 2.3, s > 0 ? 11.0 : 12.4], [e, s > 0 ? 2.3 : 2.0, s > 0 ? 12.4 : 11.0]); } a.quad('white', [-0.5, 0, 15.2], [0.5, 0, 15.2], [0.5, 2.3, 12.4], [-0.5, 2.3, 12.4]); a.quad(WHITE, [-0.5, 2.3, 12.4], [0.5, 2.3, 12.4], [0.5, 2.0, 11], [-0.5, 2.0, 11]); });
    for (let k = 1; k < 4; k++) a.at(0, 0, 0, k * PI / 2, () => { for (let i = 0; i < 9; i++) a.box(WHITE, 0.1, 1.76, 0.24, -9.6 + i * 2.4 + (Math.abs(i - 4) < 1 ? 1.2 : 0), 0, 10.76); for (const u of [-6, 6]) for (const e of [-0.4, 0.4]) a.pane('door', 0.74, 0.9, u + e, 0, 10.73); });
  });
  // the glass hall before it on the south: a roof of solar panels that comes to a point over the doors
  const P = [[-183.6, -289.9], [-161.6, -289.9], [-161.6, -285.9], [-172.5, -284.3], [-183.6, -285.9]]; a.prism('cwC', grow(P, -0.25), 0, 1.9, null); a.cap(0xc9cac4, P, 2.1); a.prism(WHITE, P, 1.9, 0.2, null); a.cap(WHITE, P, 1.9, [], true);
  a.cap(METAL + 0x7aa6ba, [[-183, -286.0], [-172.5, -288], [-162.2, -286.0], [-172.5, -284.5]], 2.115); for (const [x0, x1] of [[-183.2, -174.4], [-170.6, -162]]) for (let i = 0; i < 4; i++) a.cap(METAL + 0x23303f, plot(x0 + (x0 < -175 ? 0 : i * 0.9), -289.6 + i * 0.62, x1 - (x0 < -175 ? i * 0.9 : 0), -289.1 + i * 0.62), 2.12);
  a.at(-167, 0, -285.12, 0.146, () => a.text('CLIMATE PLEDGE ARENA', 0.5, 0, 2.12, 0, 0, 0x1f5a48, { deep: 0.08, back: 1 })); for (const [x, ry] of [[-174.2, -0.146], [-175.3, -0.146], [-170.8, 0.146], [-169.7, 0.146]]) a.pane('door', 0.9, 1.0, x, 0, -284.36 - Math.abs(x + 172.5) * 0.147, ry);
}
/** The Northwest Rooms: KEXP on the corner of First and Republican, the Vera Project, SIFF: one white roof on brick and glass. */
const lowHall = (R, h, stuff, o = {}) => (a) => { a.mass(stuff, R, 0, [{ h, pane: 'shop', pw: 0.82, ph: 0.62, foot: 0.12, ...o.win }], { bay: o.bay || 1.5, pier: [WHITE, 0.16, 0.1, 0], parapet: 0.1, roof: 'white', cornice: [0xe3e0d6, 0.2, 0.34], ...o.mass }); if (o.more) o.more(a, h); };
const kexp = lowHall([[-191.4, -326.5], [-156.8, -326.5], [-156.8, -321.9], [-186.9, -321.9], [-186.9, -321.8], [-191.4, -321.8]], 1.35, 'brown', { more: (a, h) => { a.at(-184.4, 0, -326.62, PI, () => { a.text('KEXP', 0.72, 0, h + 0.16, 0.2, 0, 0xe8a020, { deep: 0.1, back: 1, bold: 0.14 }); }); a.at(-191.52, 0, -324, -PI / 2, () => a.text('KEXP', 0.6, 0, h + 0.16, 0.2, 0, 0xe8a020, { deep: 0.1, back: 1, bold: 0.14 })); a.text('VERA PROJECT', 0.32, -168, h + 0.14, -321.6, 0, 0x7a2f8a, { deep: 0.05, back: 1 }); for (const x of [-180.4, -179.2, -178]) a.hip('cwC', 0.8, 1.9, 0.3, x, h + 0.02, -325, 0, 0); a.plant(-165, h, -324.6, 1.2, 0.8, 0.35); } });
// ---- the Armory (1939): a drill hall of white concrete, a food hall since the fair ----
function armory(a) {
  const X = -125.3, w = [{ h: 1.0, pane: 'shop', pw: 0.7, ph: 0.66, foot: 0.1, line: WHITE, lh: 0.1 }, { h: 0.95, n: 2, pane: 'sashDk', pw: 0.5, ph: 0.46 }, { h: 0.95, n: 2, pane: 'sashDk', pw: 0.5, ph: 0.46, line: WHITE }];
  for (const s of [-1, 1]) { a.mass('white', plot(X + s * 6.2 - 1.3, -299.2, X + s * 6.2 + 1.3, -278.3), 0, w, { bay: 1.5, parapet: 0.16 }); a.plant(X + s * 6.2, 2.9, -285 + s * 5, 1.3, 1.6, 0.5); }
  a.mass('white', plot(X - 4.9, -299.4, X + 4.9, -278.1), 0, [...w, { h: 1.0, pane: 'factory', pw: 0.72, ph: 0.6 }], { bay: 1.6, pier: [WHITE, 0.24, 0.1, 0], parapet: 0.0 }); a.gable('seamW', 9.8, 21.3, 0.62, X, 3.92, -288.75, 0, 0.05, 'white');
  for (const [x, z] of [[-128.6, -289.2], [-127.4, -287], [-127.3, -283.2], [-123.2, -285.2], [-123.2, -283.1], [-123.2, -281.1], [-127.4, -293], [-123.2, -293], [-123.2, -296]]) a.at(x, 3.92 + 0.62 * (1 - Math.abs(x - X) / 4.9), z, 0, () => a.box(METAL + 0x3f5058, 0.9, 0.1, 0.9, 0, 0, 0));
  for (const [z, ry] of [[-278.0, 0], [-299.5, PI]]) a.at(X, 0, z, ry, () => { a.box('white', 5.4, 4.5, 0.4, 0, 0, 0.1); for (const u of [-1.5, 0, 1.5]) { a.box(METAL + 0x4a5a62, 0.7, 2.0, 0.06, u, 1.7, 0.31); a.pane('tall', 0.66, 1.9, u, 1.74, 0.35); } a.box(IRON, 5.0, 0.14, 1.2, 0, 1.08, 0.8); for (const u of [-1.2, -0.4, 0.4, 1.2]) a.pane('door', 0.7, 0.95, u, 0, 0.32); a.text('ARMORY', 0.42, 0, 1.26, 1.3, 0, 0x33383b, { deep: 0.08, back: 1 }); a.flag(0, 4.5, 0.1, 1.5, 'us'); });
}
// ---- McCaw Hall (2003): the serpent of glass on the promenade, the house, the fly tower ----
function mccaw(a, { lite }) {
  const F = (t) => [-127.7 + Math.sin(t * 5.2 + 0.7) * 0.55 + t * 0.4 + (1 - t) * 1.0, -353.4 + t * 18.6], n = lite ? 10 : 22, W = Array.from({ length: n + 1 }, (_, i) => F(i / n)), H = 3.3;
  a.prism('white', [[-122.9, -353.4], [-110.3, -354.7], [-110.3, -334.2], [-122.9, -334.8]], 0, 3.0, 'white'); for (let i = 0; i < n; i++) { const p = W[i], q = W[i + 1]; a.quad('cwC', [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [p[0], H, p[1]]); if (i % 2 === 0) a.bar(STEEL, [p[0] - 0.05, 0, p[1]], [p[0] - 0.05, H + 0.05, p[1]], 0.06); }
  const top = [...W, [-122.9, -334.8], [-122.9, -353.4]]; a.slab(WHITE, [...W.map((p) => [p[0] - 0.5, p[1]]), [-122.9, -334.5], [-122.9, -353.7]], H, 0.16); a.quad('cwC', [W[n][0], 0, W[n][1]], [-122.9, 0, -334.8], [-122.9, H, -334.8], [W[n][0], H, W[n][1]]).quad('cwC', [-122.9, 0, -353.4], [W[0][0], 0, W[0][1]], [W[0][0], H, W[0][1]], [-122.9, H, -353.4]);
  a.prism('ribG', plot(-123.9, -348.5, -115.1, -339.1), 2.9, 1.7, 0x9a9c9a); a.prism('white', plot(-115.1, -350.6, -110.3, -339.8), 2.9, 4.2, 'white'); a.box('cwC', 1.4, 0.3, 3.4, -112.7, 7.1, -344); a.rim('white', plot(-115.1, -350.6, -110.3, -339.8), 7.1, 0.16);
  for (const [x, z] of [[-120, -351.6], [-118, -336.6], [-113, -336.4]]) a.plant(x, 3.0, z, 1.6, 1.2, 0.5); a.text('MCCAW HALL', 0.62, -118.5, 2.2, -334.42, 0.03, 0x8a2030, { deep: 0.07 }); for (const u of [-125.8, -124.9, -124]) a.pane('door', 0.8, 0.95, u, 0, -334.74);
}
const operaCenter = (a) => { const R = plot(-110.2, -353.8, -99.4, -339); a.mass('white', R, 0, [{ h: 1.1, pane: 'shop', pw: 0.84, ph: 0.7, foot: 0.08, line: WHITE }, ...Array(3).fill({ h: 0.85, pane: 'office', pw: 0.86, ph: 0.56 })], { bay: 1.35, parapet: 0.18 }); for (const [x, z, w, d] of [[-105, -346.5, 3.2, 6], [-107.4, -342, 1.6, 1.6]]) a.plant(x, 3.66, z, w, d, 0.6); a.at(-104.6, 0, -353.9, PI, () => a.text('SEATTLE OPERA', 0.5, 0, 1.12, 0.05, 0, 0x8a2030, { deep: 0.06 })); };
/** The promenade's screens of metal mesh, each lit in its own colour after dark. */
const scrim = (c) => (a) => { const n = a.lite ? 6 : 22, w = 2.7; for (let i = 0; i < n; i++) a.both(METAL + c, [-w / 2 + (i + 0.12) * w / n, 1.1, 0], [-w / 2 + (i + 0.72) * w / n, 1.1, 0], [-w / 2 + (i + 0.72) * w / n, 3.7, 0], [-w / 2 + (i + 0.12) * w / n, 3.7, 0]); for (const y of [1.08, 2.4, 3.72]) a.limb(STEEL, [-w / 2 - 0.1, y, 0], [w / 2 + 0.1, y, 0], 0.022, 0.022, 4); for (const s of [-1, 1]) a.limb(STEEL, [s * (w / 2 + 0.06), 0, 0], [s * (w / 2 + 0.06), 3.8, 0], 0.04, 0.03, 5); };
// ---- the rest of the fair's halls along Mercer Street ----
function exhibitionHall(a) {
  const x0 = -139.9, x1 = -130.7, z0 = -350.1, n = 11, s = 12.8 / n, h = 1.9; a.prism(CONC, plot(x0 + 0.5, z0 + 0.1, x1 - 0.5, z0 + 12.7), 0, h, null); a.facade(plot(x0 + 0.5, z0 + 0.1, x1 - 0.5, z0 + 12.7), 0, 1.164, [{ h, pane: 'tall', pw: 0.72, ph: 0.8, foot: 0.06 }], { pier: [WHITE, 0.14, 0.12, 0] });
  for (let i = 0; i < n; i++) { const a0 = z0 + i * s, m = a0 + s / 2, b = a0 + s, y = h, t = h + 0.46; a.quad('white', [x0, y, m], [x1, y, m], [x1, t, a0], [x0, t, a0]).quad('pale', [x0, t, b], [x1, t, b], [x1, y, m], [x0, y, m]); for (const [x, e] of [[x0, -1], [x1, 1]]) a.both(WHITE, [x, y, a0], [x, y, b], [x, t, b], [x, y, m]).both(WHITE, [x, y, a0], [x, y, m], [x, t, a0], [x, t, a0]); }
  a.quad(0xa8a59b, [x0, h - 0.02, z0], [x1, h - 0.02, z0], [x1, h - 0.02, z0 + 12.8], [x0, h - 0.02, z0 + 12.8]); a.text('EXHIBITION HALL', 0.36, -135.3, h - 0.5, z0 + 12.82, 0, 0x3a3f42, { deep: 0.05 });
}
/** The Cornish Playhouse and the Phelps Center: pale concrete, a court with a fountain, arcades to the Exhibition Hall. */
function playhouse(a) {
  a.mass('pale', plot(-153.1, -353.9, -145.7, -335.5), 0, [{ h: 1.6, pane: 'tall', pw: 0.6, ph: 0.78, foot: 0.08, arch: 1 }], { bay: 1.15, pier: [WHITE, 0.16, 0.1, 0], parapet: 0.14, cornice: [WHITE, 0.16, 0.3] }); a.cap('pave', plot(-151.8, -352.8, -147, -349.2), 1.64); a.mass('pale', plot(-152.4, -345.6, -146.8, -337), 1.6, [{ h: 1.6 }], { min: 99, parapet: 0.14 }); a.box('pale', 5, 0.7, 2.8, -149.6, 3.2, -339.2); a.box('pale', 3.2, 1.2, 3.6, -150.4, 0, -333.8);
  for (const z of [-351.0, -336.1]) { a.slab(WHITE, plot(-145.7, z - 0.6, -140.0, z + 0.6), 1.2, 0.12); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) a.box(WHITE, 0.12, 1.2, 0.12, -145 + i * 1.1, 0, z + s * 0.45); } a.at(-145.66, 0, -343, PI / 2, () => a.text('CORNISH PLAYHOUSE', 0.34, 0, 1.12, 0.12, 0, 0x4a4438, { deep: 0.05 }));
}
/** The Bagley Wright Theatre (1983): curving walls of green, brick, a line of neon round them. */
function rep(a) {
  const wave = [[-171, -336.2], [-171, -331], [-169.6, -330.3], [-167.9, -330.9], [-166.4, -330.5], [-165.6, -332], [-166.2, -333.6], [-165.4, -336.2]]; a.mass('mint', plot(-171.8, -351, -164.1, -345.2), 0, [{ h: 1.0, pane: 'office', pw: 0.5, ph: 0.4 }, { h: 0.9, pane: 'office', pw: 0.5, ph: 0.4 }], { bay: 1.6, parapet: 0.16 });
  a.mass('buff', plot(-170.2, -345.2, -162.8, -336.2), 0, [{ h: 1.4 }], { h: 1.9, min: 99, parapet: 0.16 }); a.mass('mint', plot(-169.8, -344.8, -166, -338.9), 1.9, [{ h: 1.9 }], { min: 99, parapet: 0.16 }); a.mass('mint', wave.slice().reverse(), 0, [{ h: 1.7, pane: 'tall', pw: 0.7, ph: 0.7, foot: 0.08 }], { bay: 1.0, min: 0.8, parapet: 0.12 }); a.cyl('mint', 1.55, 1.55, 2.0, 20, -162.5, 0, -333.7); a.cap('white', plot(-162.8, -354.8, -161, -335.4), 1.6); a.prism('cwG', plot(-162.7, -354.7, -161.1, -335.5), 0, 1.6, null);
  for (const y of [1.45, 1.62]) { a.lathe(GLOW + 0xf08aa0, [[1.58, y], [1.58, y + 0.04]], 20, -162.5, 0, -333.7); a.band(GLOW + 0xf08aa0, wave, y, 0.04, 0.03); a.box(GLOW + 0xf08aa0, 0.03, 0.04, 18, -161.04, y - 0.1, -345); } a.at(-161.05, 0, -341, PI / 2, () => { a.text('SEATTLE REP', 0.5, 0, 1.66, 0.05, 0, LAMP, { deep: 0.06, back: 1 }); a.pane('door', 0.9, 0.95, 0, 0, 0.04).pane('door', 0.9, 0.95, 1, 0, 0.04); });
}
/** Seattle Children's Theatre (1993): brick and coloured panels, barrels of blue metal over the doors. */
function childrens(a) {
  const pan = [0xc8543a, 0x3f7f9a, 0xe0a83a, 0x5a8a5a]; a.mass('buff', plot(-151.8, -273.6, -143.6, -263.9), 0, [{ h: 1.2, pane: 'shop', pw: 0.66, ph: 0.6 }, { h: 0.9, pane: 'factory', pw: 0.5, ph: 0.6 }], { bay: 1.5, parapet: 0.16 }); a.mass('ribG', plot(-151.4, -266.6, -145.4, -263.9), 2.1, [{ h: 1.5 }], { min: 99, parapet: 0.14 }); a.lathe('buff', [[2.75, 2.1], [2.75, 2.8]], 14, -148.7, 0, -268.6, PI / 2, PI * 1.5); a.cap('gravel', [...Array.from({ length: 15 }, (_, i) => { const t = PI / 2 + i / 14 * PI; return [-148.7 + Math.sin(t) * 2.75, -268.6 + Math.cos(t) * 2.75]; }), [-151.45, -266.6], [-145.95, -266.6]], 2.8); a.box('buff', 5.5, 0.7, 2.0, -148.7, 2.1, -267.6);
  a.mass('buff', plot(-143.6, -273.7, -138.4, -268.9), 0, [{ h: 1.5, pane: 'shop', pw: 0.74, ph: 0.62 }], { bay: 1.3, parapet: 0 }); for (let i = 0; i < 5; i++) a.quad('seamW', [-143.6 + i * 1.04, 1.5, -268.8], [-142.56 + i * 1.04, 1.5, -268.8], [-142.56 + i * 1.04, 1.5, -273.8], [-143.6 + i * 1.04, 1.5, -273.8]); a.mass('buff', plot(-144.8, -268.9, -141.2, -263.8), 0, [{ h: 1.3, pane: 'shop', pw: 0.7, ph: 0.62 }], { bay: 1.4, parapet: 0.12 });
  for (const [x, w] of [[-150.2, 1.5], [-148.4, 1.7], [-145.5, 1.7]]) a.surf('slate', (s, t) => { const g = PI * (1 - s); return [x + Math.cos(g) * w / 2, 1.5 + Math.sin(g) * 0.6, -272.6 - t * 1.9]; }, 8, 1, 2.6, 1.9, true).box('cwC', w, 1.5, 1.7, x, 0, -273.5); for (let i = 0; i < 8; i++) a.box(pan[i % 4], 0.62, 0.62, 0.06, -151.2 + i * 1.02, 1.35, -273.66);
  a.mass('brown', plot(-151.7, -262.9, -141.9, -258.3), 0, [{ h: 1.0, pane: 'factory', pw: 0.5, ph: 0.5 }, { h: 0.9 }], { bay: 1.6, parapet: 0.16, roof: 'white' }); a.box('white', 6, 0.5, 3, -145.6, 1.9, -260.5); a.at(-143.9, 0, -274.6, PI, () => a.text('CHILDREN\'S THEATRE', 0.36, 0.2, 1.62, -0.9, 0, 0x2f5f8f, { deep: 0.06, back: 1 }));
}
/** The Fisher Pavilion (2002): a hall whose roof is a terrace, its long side open to the lawn. */
const fisher = (a) => { a.prism('conc', plot(-153.2, -284.2, -137.8, -278.2), 0, 0.92, 'pave'); a.at(-145.5, 0, -284.2, PI, () => { for (let i = 0; i < 11; i++) a.box('cwC', 1.3, 0.8, 0.04, -7 + i * 1.4, 0.04, 0.02).box(CONC, 0.12, 0.9, 0.3, -7.7 + i * 1.4, 0, 0.1); a.box(CONC, 15.6, 0.14, 0.7, 0, 0.84, 0.3); }); a.rail(STEEL, [[-153.1, -284.1], [-137.9, -284.1]], 0.92, 0.24, 1.2, 0.012); for (const [x, z] of [[-152.3, -281], [-139, -283]]) a.box('cwC', 1.7, 0.6, 1.2, x, 0.92, z, 0, 0xb9b6ad); };
/** The Mercer Street Garage (1962), half of its roof a garden of small plots. */
function mercerGarage(a, { lite }) {
  decks(a, plot(-132.9, -374.4, -99.9, -360.1), 4, 0.62, 0xc3bfb3, null, lite); for (let i = 0; i < 17; i++) for (const z of [-374.42, -360.08]) a.box(0xd6d2c6, 0.22, 2.5, 0.1, -132.2 + i * 1.96, 0, z); const y = 2.49, L = [];
  for (let i = 0; i < 27; i++) if (i % 5 - 3) L.push([-131.6 + i * 0.56, -364.0, 0, [0xc9ccd0, 0x2f4a6a, 0x9c2f2a, 0x3a3d40, 0xd8d4c8, 0x6a6f74][i % 6]]); for (let i = 0; i < 22; i++) if (i % 4 - 1) L.push([-131.4 + i * 1.3, -360.9, 0, [0x3a3d40, 0xc9ccd0, 0x4a5a4a, 0xd8d4c8, 0x7a2f2a][i % 5]]); cars(a, lite ? L.filter((_, i) => i % 4 === 0) : L, y);
  a.box(0x8a7a62, 13.8, 0.06, 7.0, -108.7, y, -367.4); for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) { const x = -114.9 + i * 1.12, z = -370.2 + j * 1.38; a.box(0x7a5c3e, 0.9, 0.14, 0.98, x, y + 0.05, z, 0, ['leaf', 'sedum', 'jungle', 'flower'][(i * 3 + j) % 4]); } a.box('cedar', 0.8, 0.5, 0.6, -108.6, y, -368.9).box(0x55595c, 1.2, 0.9, 1.0, -121.9, y, -360.8); a.text('PARKING', 0.4, -128, 1.3, -360.02, 0, SHINY + 0x2f5f8f, { deep: 0.06 });
}
const kiosk = (w, d, word) => (a) => { a.box('cwG', w, 0.62, d, 0, 0, 0, 0, 'white'); a.slab(WHITE, rect(w + 0.4, d + 0.4), 0.62, 0.1); if (word) a.text(word, 0.26, 0, 0.74, d / 2, 0, DARK, { deep: 0.04, back: 1 }); };

const SC = 0xe9e8e2, soft = { minor: true, soft: true, map: false };
export const HALLS = [
  here('pacific_science_center', 'Pacific Science Center', [-129.4, -245.4, -118.7, -231.6], 3.3, scienceEast, { tint: SC }),
  here('science_center_dome', 'Pacific Science Center', [-125.3, -256.4, -116, -245.5], 3.1, scienceDome, { is: 'pacific_science_center', minor: true, tint: SC }),
  here('science_center_imax', 'Pacific Science Center', [-132, -252.8, -125.3, -245.5], 3.0, scienceBox(-132, -252.7, -125.3, -245.6, 2.8, 'IMAX', 1), { is: 'pacific_science_center', minor: true, tint: SC }),
  here('science_center_nw', 'Pacific Science Center', [-148.2, -256.3, -141.5, -245.5], 3.0, (a) => { scienceBox(-148.1, -252.8, -141.6, -245.5, 2.8)(a); ribbed(a, plot(-148, -256.3, -142.3, -252.9), 1.2, { roof: 'sedum' }); }, { is: 'pacific_science_center', minor: true, tint: SC }),
  here('science_center_w', 'Pacific Science Center', [-150.3, -245.4, -144.6, -235.1], 2.2, (a) => { ribbed(a, plot(-150.2, -245.4, -145.2, -235.1), 2); a.box('cwG', 0.6, 1.0, 9, -144.9, 0, -240.6); }, { is: 'pacific_science_center', minor: true, tint: SC }),
  here('science_center_sw', 'Pacific Science Center', [-143.7, -236.8, -137.1, -230.5], 3.0, scienceBox(-143.7, -236.8, -137.1, -230.5, 2.8), { is: 'pacific_science_center', minor: true, tint: SC }),
  here('science_center_s', 'Pacific Science Center', [-137, -233.5, -129.4, -229.6], 2.2, (a) => { ribbed(a, plot(-136.9, -233.4, -129.4, -229.6), 2); a.box('white', 2.6, 0.8, 2.8, -134.4, 0, -237.4); a.box(WHITE, 2.9, 0.08, 3.1, -134.4, 0.8, -237.4); }, { is: 'pacific_science_center', minor: true, tint: SC }),
  ...ARCH.map(([x, z], i) => ({ id: 'science_center_arch_' + (i + 1), name: 'Pacific Science Center', is: 'pacific_science_center', x, z, w: 1.7, d: 1.7, h: 6.1, make: spaceArch, fixed: true, minor: true, soft: true, wet: true, map: false, metal: true, tint: SC })),
  ...BOWL.map(([x, z], i) => ({ id: 'science_center_bowl_' + (i + 1), x, z, w: 1.1, d: 1.1, h: 0.95, make: bowl, fixed: true, ...soft, wet: true, desk: i > 4, tint: 0xcfccc2 })),
  { id: 'chihuly_garden_glass', name: 'Chihuly Garden and Glass', x: -112.75, z: -269.3, rot: 0.305, w: 2.8, d: 6.2, h: 2.45, make: glasshouse, fixed: true, metal: true, tint: 0xc8d8d0 },
  here('chihuly_gallery', 'Chihuly Garden and Glass', [-122.3, -275.9, -113.5, -258.8], 1.7, gallery, { is: 'chihuly_garden_glass', minor: true, heroes: ['galleries'], lots: ['b1801', 'b1803', 'b1849'], tint: 0x55595c }),
  here('horiuchi_mural', '', [-126.1, -268.6, -123.1, -263.6], 1.3, mural, { ...soft, tint: 0xc9b79a }),
  here('chihuly_walk', '', [-122.7, -259.8, -105.1, -258.0], 1.0, glassWalk, { ...soft, desk: true, metal: true, tint: 0xb8cfc6 }),
  { id: 'chihuly_sun', x: -111.2, z: -264.8, w: 2.4, d: 2.4, h: 1.9, make: sun, fixed: true, ...soft, tint: 0xf5b41c }, { id: 'chihuly_reeds', x: -114.2, z: -262.6, w: 1.6, d: 1.6, h: 1.5, make: reeds([0xc8202c, 0xe0301c], 26, 1.4, 0.8), fixed: true, ...soft, tint: 0xc8202c }, { id: 'chihuly_spires', x: -109.0, z: -268.2, w: 1.5, d: 1.5, h: 1.5, make: reeds([0x2f6fd8, 0x6fb8e8, 0xe8ecf0], 24, 1.5, 0.75), fixed: true, ...soft, tint: 0x5f9ad8 }, { id: 'chihuly_lilac', x: -109.4, z: -273.2, w: 1.5, d: 1.5, h: 1.4, make: reeds([0x8a3fc0, 0xc88ae0], 22, 1.3, 0.75), fixed: true, ...soft, tint: 0x9a5ac8 }, { id: 'chihuly_orbs', x: -111.6, z: -261.4, w: 1.6, d: 1.6, h: 0.6, make: orbs, fixed: true, ...soft, tint: 0x1c4fc8 },
  here('climate_pledge_arena', 'Climate Pledge Arena', [-184.9, -314.5, -160.2, -284.3], 6.9, arena, { hp: 260, lots: ['b1447'], tint: 0xd6d4cc }),
  here('kexp_northwest_rooms', 'KEXP and the Northwest Rooms', [-191.5, -326.6, -156.7, -321.8], 1.6, kexp, { minor: true, tint: 0x8a6a58, map: true }),
  here('northwest_rooms_w', 'KEXP and the Northwest Rooms', [-191.5, -321.7, -186.8, -309.9], 1.6, lowHall(plot(-191.4, -321.7, -186.9, -310), 1.35, 'brown'), { minor: true, tint: 0x8a6a58 }), here('northwest_rooms_e', 'KEXP and the Northwest Rooms', [-158.7, -321.7, -156.4, -311.3], 1.6, lowHall(plot(-158.6, -321.7, -156.5, -311.4), 1.35, 'brown'), { minor: true, tint: 0x8a6a58 }),
  { id: 'arena_box_office', x: -183.7, z: -281.6, w: 2.8, d: 1.9, h: 1, make: kiosk(2.6, 1.7, 'TICKETS'), fixed: true, minor: true, map: false, lots: ['b2214'], tint: 0xb9c4c2 }, { id: 'arena_stairs_e', x: -157.6, z: -288.2, w: 1.6, d: 3.6, h: 0.9, make: kiosk(1.4, 3.4), fixed: true, minor: true, map: false, tint: 0xb9c4c2 },
  here('seattle_center_armory', 'Seattle Center Armory', [-132.8, -299.5, -117.8, -278], 4.7, armory, { tint: SC }),
  here('mccaw_hall', 'McCaw Hall', [-127.6, -354.7, -110.3, -334.2], 7.3, mccaw, { tint: 0xd6d8d6 }),
  here('seattle_opera_center', 'Seattle Opera at the Center', [-110.2, -353.9, -99.3, -338.9], 4.3, operaCenter, { rooms: 'offices', heroes: ['seattle_opera_at_the_center'], tint: SC }),
  here('mercer_street_garage', 'Mercer Street Garage', [-133, -374.5, -99.8, -360], 3.1, mercerGarage, { tint: 0xb1aea5 }), bridge('mccaw_footbridge', -122.1, -357.4, PI / 2, 5.4, 0.7, 1.7, 0.5, 'cwG'),
  ...[[-351, 0xb8a8e0], [-348, 0xa8c8f0], [-345, 0xa0e0d0], [-342, 0xf0d890], [-339, 0xf0a8b8], [-336.4, 0xc0a0e8]].map(([z, c], i) => ({ id: 'mccaw_scrim_' + (i + 1), x: -129.3, z, w: 2.9, d: 0.3, h: 3.8, make: scrim(c), fixed: true, ...soft, metal: true, tint: 0xb9bfc4 })),
  here('exhibition_hall', 'Exhibition Hall', [-139.9, -350.1, -130.7, -337.3], 2.4, exhibitionHall, { minor: true, heroes: ['seattle_center_exhibition_hall'], tint: SC }), here('cornish_playhouse', 'Cornish Playhouse', [-153.1, -353.9, -145.7, -332.0], 3.35, playhouse, { minor: true, tint: 0xd6cfbd }),
  here('seattle_repertory_theatre', 'Seattle Repertory Theatre', [-171.8, -354.8, -160.9, -330.3], 4.0, rep, { heroes: ['seattle_repertory_theatre'], tint: 0xa8bfae }),
  here('seattle_childrens_theater', 'Seattle Children\'s Theatre', [-151.8, -274.6, -138.3, -258.3], 3.8, childrens, { heroes: ['seattle_childrens_theater'], tint: 0xb99a72 }),
  here('fisher_pavilion', 'Fisher Pavilion', [-153.3, -284.6, -137.7, -278.1], 1.6, fisher, { minor: true, tint: 0xb1aea5 }),
];
const LOTS = ['b1848', 'b1900', 'b1901']; HALLS[0].lots = LOTS;
/** The court of the Science Center is one sheet of water, the decks stand in it. */
export const POOL = { water_3: [[-145.1, -244.9], [-141.5, -244.9], [-141.5, -255.6], [-131.9, -255.6], [-131.9, -243.7], [-130.0, -243.7], [-130.0, -237.6], [-145.1, -237.6]] };
/** What is paved. */
export function HALLS_GROUND(a) {
  const y = 0.13, D = (x, z, w, d = w, t = y, c = 0xc6c2b6) => a.prism(c, rect(w, d, x, z), 0, t, c); let k = 0;
  for (const [x, z] of ARCH) D(x, z, 3.0, 3.0, y + (k++ % 2) * 0.02); D(-134.3, -255.1, 1.6, 3.2, 0.12); D(-137.5, -243.6, 0.8, 2.4, 0.12); a.prism(0xc6c2b6, [[-138.7, -241.2], [-137.1, -243.2], [-135.7, -241.2], [-136.4, -239.6], [-137.8, -239.6]], 0, 0.15, 0xc6c2b6); D(-136.9, -238.6, 0.8, 2.4, 0.12);
  a.cap('pave', plot(-145, -237.5, -129.4, -233.5), 0.052); a.cap('pave', plot(-153, -257.6, -117, -256.4), 0.052);
  // the arena's plaza: pale paving with darker bands across it
  a.cap(0xbdb8ab, plot(-190.4, -309.8, -156.6, -281), 0.052); for (let z = -309.2; z < -281; z += 1.38) a.cap(0x9f9a8d, plot(-190.4, z, -156.6, z + 0.3), 0.062); a.cap('pave', plot(-186.8, -321.7, -158.8, -309.9), 0.05); a.cap('pave', plot(-130.7, -354.4, -127.2, -334), 0.052); a.cap('pave', plot(-145.6, -350.3, -140, -336.8), 0.05);
}
