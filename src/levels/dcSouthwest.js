// The south-west and the water: the Energy Department on its stilts, the Spy Museum, the Museum of the Bible, Arena Stage, the Anthem and
// the Wharf's blocks, the fish market on its barges, the Capitol's power plant; and the small places the map had as office boxes: the
// REACH beside the Kennedy Center, Taft's tower, the police museum's two pavilions (dcMason.js: the stones; dcOrders.js: the larger pieces).
import { arc, along, bollards, box, canopy, decks, flags, fl, grow, office, palace, rect, tidy, tower, barrel, base, beam, loft, roofTone } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2, BLACK = 0x25282b, STEEL = 0x6f757a;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const court = (x0, z0, x1, z1) => rect(x0, z0, x1, z1).reverse();
/** A rectangle's near corners a -> b round an outline, as walls want them. */
const ends = (r, f) => r.forEach((p, i) => f(p, r[(i + 1) % r.length], i));

/** The Energy Department's long block of 1969: four floors of concrete frames on piers eleven metres high, Tenth Street passing under it. */
function forrestal(m) {
  const st = 'concrete', U = 2.15, R = rect(-22, -14, 18.3, -6.5), F = [0, 1, 2, 3].map(() => fl(0.98, { w: 0.7, y: 0.14, t: 0.86, pic: 'office', deep: 0.16 }));
  m.cap(0x9c9a92, [R], U, true); m.faces([R], U, { m: st, bay: 0.92, edge: 0.2, floors: F, pier: { y: U, t: U + 3.92, w: 0.13, d: 0.06, cap: false } }); m.band(st, [R], U - 0.02, 0.3, 0.07); m.band(st, [R], U + 3.86, 0.34, 0.1); m.cap(0xd2d1cc, [R], U + 4.2);
  m.box(0xb9b9b4, 32, 0.6, 2.8, -1.8, U + 4.2, -10.4, 'b', 0x9b9c98); if (!m.far) for (let i = 0; i < 9; i++) { m.box(0x5d646b, 2.2, 0.05, 1.0, -14 + i * 2.9, U + 4.82, -10.4, 'b'); m.pic('vent', [-15 + i * 3.4, -8.99], [-13.6 + i * 3.4, -8.99], U + 4.28, U + 4.7); }
  for (const x of [-21, -17.8, -14.6, -11.4, -0.4, 2.8, 6, 9.2, 12.4, 15.6, 17.4]) for (const z of [-13.1, -7.4]) { m.box(st, 0.62, U, 0.72, x, 0, z, 'tb'); }
  // (two glazed halls under it, either side of the street)
  for (const [x0, x1] of [[-20.2, -12.2], [1, 16.4]]) { const G = rect(x0, -12.2, x1, -8.2); m.faces([G], 0, { m: BLACK, bay: 1.3, floors: [{ h: U, win: { w: 0.92, y: 0.02, t: 0.94, pic: 'storefront', deep: 0.05 } }] }); }
  // the square block to the south about its court, joined by a bridge
  const S = rect(3.6, -3, 22, 14.1), C = court(7.8, 2.4, 17.8, 10.2), H = 1.35 + 5 * 0.86; m.faces([S, C], 0, (i, a, b, L, k) => ({ m: st, bay: 0.92, edge: 0.2, flat: k > 0, floors: [{ h: 1.35, win: { w: 0.66, y: 0.03, t: 0.86, pic: 'storefront', deep: 0.2 } }, ...F.slice(0, 1), ...[0, 1, 2, 3].map(() => fl(0.83, { w: 0.7, y: 0.14, t: 0.86, pic: 'office', deep: 0.16 }))] }));
  m.band(st, [S], 1.3, 0.16, 0.12); m.band(st, [S, C], H - 0.05, 0.36, 0.1); m.cap(0xd2d1cc, [S, C], H + 0.3); m.box(0xb9b9b4, 5, 0.7, 1.8, 13, H + 0.3, -0.6, 'b'); m.box(0xb9b9b4, 1.8, 0.7, 6, 19.9, H + 0.3, 6, 'b');
  m.box(st, 2.7, 1.9, 3.8, 9.1, U + 0.2, -4.75, 'ns'); if (!m.far) for (const x of [7.74, 10.46]) m.at(x, -4.75, x < 9 ? W : E, () => { for (let i = 0; i < 3; i++) for (const y of [0.35, 1.25]) m.pic('office', [-1.5 + i * 1.05, 0.02], [-0.6 + i * 1.05, 0.02], U + y, U + y + 0.55); });
  m.at(-22, -10.2, W, () => m.text('energy', 0.32, 0, U + 4.0, 0.12, 4)); m.at(6, -6.5, 0, () => m.pic('seal', [-0.5, 0.09], [0.5, 0.09], U + 0.1, U + 1.1)); flags(m, [[-19, -15.4], [-17.8, -15.4, 'dcflag']], 0, 3.2);
}
/** Its canteen across the street: one tall storey under a deep concrete fringe. */
function canteen(m) {
  const st = 'concrete', R = rect(-4.6, -8.5, 4.6, 8.4), I = grow(R, -1.0); m.faces([I], 0, { m: BLACK, bay: 1.5, floors: [{ h: 1.15, win: { w: 0.92, y: 0.02, t: 0.96, pic: 'storefront', deep: 0.05 } }] }); m.cap(st, [R], 1.05, true); m.walls(st, [R], 1.05, 1.62); m.cap(0xd8d6cf, [R], 1.62); m.box(0x9b9c98, 2.6, 0.5, 3.4, 0.2, 1.62, 1.4, 'b');
  ends(R, (a, b) => along(m, a, b, (L) => { const n = Math.round(L / 1.3); for (let i = 0; i <= n; i++) m.box(st, 0.18, 1.1, 0.34, -L / 2 + 0.12 + (L - 0.24) * i / n, 0, -0.2, 'tb'); if (!m.far) for (let i = 0; i < n * 2; i++) m.box(st, 0.12, 0.5, 0.1, -L / 2 + L * (i + 0.5) / (n * 2), 1.08, 0.04, 'n'); }));
}

/** The Spy Museum: a black box of louvres that widens as it rises over a glass hall, red fins at its slant, a folded veil of glass to the street. */
function spy(m) {
  const A = rect(-2.5, -6.3, 2.6, 6.2), B = rect(-3.55, -7.05, 2.75, 7.15), y0 = 1.65, y1 = 6.3, red = 0xc62a30; m.faces([grow(A, -0.35)], 0, { m: BLACK, bay: 1.35, floors: [{ h: y0, win: { w: 0.93, y: 0.02, t: 0.96, pic: 'storefront', deep: 0.05 } }] });
  m.cap(0x3a3e42, [A], y0, true); loft(m, 0x34383c, A, y0, B, y1); m.cap(0x84888a, [B], y1); m.walls(0x34383c, [B], y1, y1 + 0.12); const P = (i, t, out = 0) => { const a = A[i], b = B[i], s = [Math.sign(b[0]), Math.sign(b[1])]; return [a[0] + (b[0] - a[0]) * t + s[0] * out, y0 + (y1 - y0) * t, a[1] + (b[1] - a[1]) * t + s[1] * out]; };
  const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k); if (!m.far) for (let k = 0; k < 17; k++) { const t = (k + 0.5) / 17; for (const [i, j, n] of [[0, 1, [0, 0.05]], [2, 3, [0, -0.05]], [3, 0, [-0.05, 0]]]) { const a = P(i, t), b = P(j, t); beam(m, 0x565c61, [a[0] + n[0], a[1], a[2] + n[1]], [b[0] + n[0], b[1], b[2] + n[1]], 0.1, 0.05); } }
  // (corner 0: south-west, 1: south-east, 2: north-east, 3: north-west)
  for (const i of [0, 1, 2, 3]) beam(m, red, P(i, -0.02, 0.05), P(i, 1.02, 0.05), 0.24, 0.2); for (const [i, j, n] of [[0, 1, 0.1], [3, 2, -0.1]]) for (const k of [0.27, 0.52, 0.77]) { const a = mix(P(i, 0), P(j, 0), k), b = mix(P(i, 1), P(j, 1), k * 1.02); a[2] += n; b[2] += n; beam(m, red, a, b, 0.2, 0.12); }
  if (!m.far) for (const k of [0.12, 0.34, 0.56, 0.78]) { const a = mix(P(3, 0), P(0, 0), k), b = mix(P(3, 1), P(0, 1), k + 0.05); a[0] -= 0.1; b[0] -= 0.1; beam(m, red, a, b, 0.2, 0.12); }
  for (const [x, z] of [[-2.9, 6.6], [-0.7, 6.7], [1.5, 6.6], [-2.9, -6.7], [-0.7, -6.8], [1.5, -6.7], [-3.1, 3.4], [-3.1, 0], [-3.1, -3.4]]) beam(m, STEEL, [x, 0, z], [x * 0.99 + 0.1, y0 + 0.5, z * 0.965], 0.17);
  // the veil: panes folded like a screen, out from the west wall
  const n = m.far ? 6 : 14; for (let i = 0; i < n; i++) { const z0 = -6.2 + 11.6 * i / n, z1 = z0 + 11.6 / n, d = i % 2 ? 0.16 : 0; m.quad(i % 2 ? 'pale' : 0x9fb6c0, [-3.62 - d, 1.5, z0], [-3.78 + d, 1.5, z1], [-3.78 + d, 6.0, z1], [-3.62 - d, 6.0, z0]); m.quad(0x7f929b, [-3.74 + d, 1.5, z1], [-3.58 - d, 1.5, z0], [-3.58 - d, 6.0, z0], [-3.74 + d, 6.0, z1]); if (!m.far) m.box(0x9aa3a8, 0.06, 4.6, 0.06, -3.68, 1.45, z0, 'b'); }
  // the hall for parties on the roof, set back, and the sign
  m.box('pale', 3.2, 1.0, 9.6, -0.1, y1, -0.3, 'b', 0xb7bcbd); m.box(0xe4e6e4, 3.7, 0.12, 10.2, -0.1, y1 + 1.0, -0.3); m.box(0x3c4145, 2.2, 1.1, 5.2, 1.3, y1 + 0.1, 1.4, 'b'); m.at(-0.4, 5.9, 0, () => { m.box(red, 3.0, 0.95, 0.16, 0, y1 + 0.1, 0, 'b'); m.text('spy', 0.8, 0, y1 + 0.17, 0.09, 2.6); });
  m.box(0x33383c, 2.6, 5.6, 6.4, 2.4, 1.0, -0.4, 'b'); m.box('pale', 0.9, 1.1, 1.9, 3.35, 4.2, 1.4, ''); m.box('pale', 1.2, 1.05, 3.4, 3.1, 0, -0.4, 'b', 0xb7bcbd); m.at(3.72, -0.4, E, () => m.pic('glassDoor', [-0.5, 0.01], [0.5, 0.01], 0, 0.8));
}

/** The Museum of the Bible: a cold store of 1922 in red brick banded with stone, bronze gates twelve metres high, a wing of glass along its roof. */
function bible(m) {
  const st = 'brick', H = 5.5, B = [[-10.5, -6.2], [-10.5, -1.1], [5.2, 4.3], [5.2, -6.2]], X = [[5.2, -6.2], [5.2, 4.3], [10.55, 6.15], [10.5, -6.2]];
  const F = [fl(1.0, 'dark', { w: 0.44, y: 0.2, t: 0.9 }), { h: 0.9 }, { h: 0.9 }, fl(0.9, 'small', { w: 0.26, pic: 'sashDark', arch: 0 }), { h: 0.9 }, fl(0.9, 'small', { w: 0.26, pic: 'sashDark' })]; m.faces([B], 0, (i) => (i === 2 ? { m: st, bay: 30, floors: [{ h: H }] } : { m: st, bay: 1.55, edge: 0.4, floors: F, pier: { y: 1.05, t: H - 0.35, w: 0.26, d: 0.09 } })); m.band('lime', [B], 0, 0.22, 0.05); m.band('lime', [B], 1.0, 0.1, 0.11); m.band('lime', [B], H - 0.42, 0.12, 0.12); m.band('lime', [B], H - 0.06, 0.14, 0.14); m.cap(0x8f9088, [B], H);
  m.faces([X], 0, (i) => (i === 0 ? null : { m: 'lime', bay: 1.2, edge: 0.2, floors: [{ h: 1.0, win: { w: 0.7, y: 0.04, t: 0.86, pic: 'storefront', deep: 0.12 } }, ...Array.from({ length: 6 }, () => fl(0.86, 'office', { w: 0.6 }))] })); m.band('lime', [X], 6.1, 0.16, 0.08); m.cap(0x8f9088, [X], 6.2); m.box(0xb1b3b0, 3, 0.7, 6, 7.9, 6.2, -1, 'b'); if (!m.far) for (const z of [-3, -1, 1]) m.cyl(0x8a8d8b, 0.5, 0.5, 0.24, 10, 7.9, 6.9, z);
  // the galleria: glass leaning out over the street, a hull of metal behind it
  const C = [[-10.5, -6.2], [-10.5, -3.0], [5.2, -3.0], [5.2, -6.2]], D = [[-11.1, -6.85], [-10.9, -3.0], [5.2, -3.0], [5.2, -6.85]]; loft(m, 'pale', C, H + 0.06, D, H + 1.35); m.cap('pale', [D], (x, z) => H + 1.35 + 0.001 * z); loft(m, 'pale', D, H + 1.35, [[-9.6, -5.6], [-9.6, -3.4], [5.2, -3.4], [5.2, -5.6]], H + 1.85); m.cap(0xb7c3c4, [[[-9.6, -5.6], [-9.6, -3.4], [5.2, -3.4], [5.2, -5.6]]], H + 1.85);
  if (!m.far) { for (let i = 0; i <= 13; i++) { const x = -10.5 + 15.7 * i / 13; beam(m, 0xe3e6e4, [x, H, -6.22], [x - 0.3 + 0.3 * i / 13, H + 1.35, -6.9], 0.07); beam(m, 0xe3e6e4, [x - 0.3 + 0.3 * i / 13, H + 1.36, -6.9], [Math.max(-9.6, x), H + 1.87, -5.6], 0.07); } for (const t of [0.35, 0.7]) beam(m, 0xe3e6e4, [-10.5 - 0.6 * t, H + 1.35 * t, -6.24 - 0.65 * t], [5.2, H + 1.35 * t, -6.24 - 0.65 * t], 0.05); }
  barrel(m, -8.6, 5.2, -1.3, 1.75, H, 1.5, { m: 0xb9bdbe, roof: 'lead', ribs: 7 });
  m.at(-10.5, -3.65, W, () => { m.box('lime', 3.0, 2.7, 0.16, 0, 0, 0.06, 'n'); for (const s of [-1, 1]) { m.box(0x6b4a2b, 0.98, 2.42, 0.1, s * 0.86, 0, 0.16, 'n'); m.pic('bronzeDoor', [s * 0.86 - 0.44, 0.215], [s * 0.86 + 0.44, 0.215], 0.05, 2.36); } m.pic('glassDoor', [-0.34, 0.15], [0.34, 0.15], 0, 1.0); m.pic('stained', [-0.34, 0.15], [0.34, 0.15], 1.05, 2.3); m.box('lime', 3.5, 0.34, 0.2, 0, 2.8, 0.06, 'n'); m.text('bible', 0.24, 0, 2.85, 0.175, 3.3); });
  m.at(-2, -6.2, N, () => { canopy(m, { w: 4.4, d: 0.5, y: 0.98, m: 0xcfd3d2 }); if (!m.far) for (let i = 0; i < 4; i++) m.pic(['pennant', 'art0', 'pennant', 'art1'][i], [-6 + i * 3.1, 0.12], [-5.4 + i * 3.1, 0.12], 1.5, 3.4); });
}

/** Arena Stage: one white roof on leaning masts of timber round two theatres, a wall of glass that winds under it, its point flung out over the avenue. */
function arenaStage(m) {
  const R = [[-11.6, -11.7], [-9.6, -8.6], [-7.4, -5.3], [-5.2, -1.9], [-3.4, 0.2], [-1.8, 1.7], [-0.8, 3.3], [-0.2, 5.2], [0.8, 7.5], [2.3, 9.4], [4.1, 10.8], [6.2, 11.5], [8.3, 11.35], [10.1, 10.2], [11.25, 8.3], [11.6, 6.0], [11.3, 3.0], [11.0, 0.2], [10.9, -4.5], [10.5, -11.4], [3, -11.3], [-4.6, -11.25]];
  const pin = [[-11.6, -11.7, 4.25], [-7, -6, 3.75], [-2, 1.5, 3.3], [1.5, 8.5, 4.05], [6.5, 11.6, 4.3], [11.4, 7, 4.15], [11, 0, 3.6], [10.5, -11, 3.35], [2, -11, 3.35], [4, 0, 3.75]], H = (x, z) => { let s = 0, w = 0; for (const [a, b, h] of pin) { const q = 1 / (0.05 + (x - a) ** 2 + (z - b) ** 2) ** 1.4; s += q * h; w += q; } return s / w; };
  const G = grow(R, -1.35), S = grow(R, -0.75), rim = grow(R, -1.5), low = (x, z) => H(x, z) - 0.85; G[0] = [-6.9, -8.9]; G[1] = [-6.1, -7.4]; G[2] = [-5.0, -5.7]; G[G.length - 1] = [-3.6, -9.9];
  m.walls('dark', [G], 0, 0.12); ends(G, (a, b, i) => { const y = Math.min(low(...a), low(...b)), k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8)); if (i > 17) { m.quad('white', [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], low(...b), b[1]], [a[0], low(...a), a[1]]); if (!m.far && i === 18) along(m, a, b, (L) => { m.pic('garage', [-L / 2 + 0.5, 0.03], [-L / 2 + 1.7, 0.03], 0, 1.1); m.pic('garage', [-L / 2 + 2.1, 0.03], [-L / 2 + 3.3, 0.03], 0, 1.1); }); return; }
    m.quad('pale', [a[0], 0.1, a[1]], [b[0], 0.1, b[1]], [b[0], low(...b), b[1]], [a[0], low(...a), a[1]]); if (!m.far) along(m, a, b, (L) => { for (let j = 0; j < k; j++) m.box(0x9fa7a9, 0.05, y - 0.1, 0.06, -L / 2 + L * (j + 0.5) / k, 0.1, 0.01, 'tbn'); for (const h of [0.8, 1.55, 2.3]) if (h < y - 0.2) m.box(0x9fa7a9, L, 0.04, 0.06, 0, h, 0.01, 'n'); }); });
  // the masts, leaning out to the edge of the roof
  const C = grow(G, 0.32), T = grow(R, -0.95); G.forEach((p, i) => { if (i < 1 || i > 17 || (m.far && i % 2)) return; const a = C[i], b = T[i], k = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.9 ? 0.4 : 1; beam(m, 0xb8874a, [a[0], 0, a[1]], [a[0] + (b[0] - a[0]) * k, low(...b) + 0.05, a[1] + (b[1] - a[1]) * k], 0.2); });
  // the roof: its thick white edge drawn in underneath, the white rim, the dark field with its panels
  m.cap(0xd9d8d2, [S], low, true); loft(m, 'white', S, low, R, H); loft(m, 'white', R, H, rim, (x, z) => H(x, z) + 0.1); m.cap(0x70767a, [rim], (x, z) => H(x, z) + 0.1);
  if (!m.far) for (const [x0, z0, n, k] of [[-3.6, -7.6, 8, 4], [2.4, 2.4, 6, 6]]) for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const x = x0 + i * 0.95, z = z0 + j * 1.05, y = H(x, z) + 0.16; m.quad(0x2b3038, [x - 0.4, y, z + 0.42], [x + 0.4, y, z + 0.42], [x + 0.4, y + 0.14, z - 0.42], [x - 0.4, y + 0.14, z - 0.42]); }
  m.at(7.2, -4.9, 0, () => { const y = H(7.2, -4.9) - 0.1; m.lathe('white', [[2.7, y], [2.7, y + 0.5], [2.5, y + 0.5], [2.5, y + 0.2]], m.far ? 10 : 28, 0, 0); m.disc(0x4c5256, 2.5, m.far ? 10 : 28, 0, y + 0.22, 0); m.cyl('white', 1.05, 1.05, 0.95, m.far ? 8 : 18, 0.5, y, -0.5); });
  along(m, [-8.4, -10.2], [-5.6, -6.5], (L) => { m.box('white', L, 1.05, 0.3, 0, 0, 0, 'b'); m.box('white', 1.0, 2.9, 1.2, L * 0.1, 0, -1.2, 'b'); }); along(m, G[4], G[5], () => m.pic('glassDoor', [-0.7, 0.05], [0.7, 0.05], 0, 1.0)); along(m, G[15], G[16], () => { m.pic('glassDoor', [-0.6, 0.05], [0.6, 0.05], 0, 1.0); m.text('arena', 0.34, 0, 1.12, 0.06, 2.6); });
}

/** The Anthem: a hall for six thousand between two blocks of flats, one of brown brick in deep frames, one a cage of black steel; four fins of concrete over its marquee. */
function anthem(m) {
  const A = [[-11.1, -6.15], [-6, 7.35], [-4.6, 7.0], [-4.6, -3.2], [-4.9, -7.1]], K = [[-3.6, -7.75], [-3.6, -3.6], [5.4, -3.6], [5.4, 7.6], [9.0, 7.7], [11.15, 5], [11.25, -7.75]], st = 'brown';
  m.faces([A], 0, { m: st, bay: 1.05, edge: 0.15, floors: [{ h: 1.0, win: { w: 0.86, y: 0.03, t: 0.86, pic: 'storefront', deep: 0.1 }, m: BLACK }, ...Array.from({ length: 9 }, () => fl(0.88, { w: 0.76, y: 0.1, t: 0.86, pic: 'office', deep: 0.16 }))] }); m.band(st, [A], 8.86, 0.2, 0.05); m.cap(0x8b8d88, [A], 9.06); m.box(0x6b625b, 1.8, 0.8, 4.2, -7.3, 9.06, -2.4, 'b'); m.box('pale', 1.7, 0.7, 2.4, -6.3, 9.06, 3.2, 'b', 0x3a3e42);
  m.faces([K], 0, (i, a, b, L) => ({ m: BLACK, bay: 1.0, edge: 0.1, floors: [{ h: 1.0, win: { w: 0.9, y: 0.03, t: 0.88, pic: 'storefront', deep: 0.08 } }, ...Array.from({ length: 5 }, () => fl(0.84, { w: 0.88, y: 0.1, t: 0.95, pic: 'grid', deep: 0.06 })), ...Array.from({ length: 4 }, () => fl(0.84, { w: 0.78, y: 0.12, t: 0.88, pic: 'office', deep: 0.12 }, { m: 'concrete' }))] })); m.band(BLACK, [K], 5.1, 0.14, 0.1); m.band('concrete', [K], 8.5, 0.18, 0.06); m.cap(0x8b8d88, [K], 8.68); m.box(0x8f938f, 3.2, 0.8, 7.6, 8.4, 8.68, -1.4, 'b'); m.box(0x44494c, 7.4, 0.12, 2.6, 1, 8.68, -5.7, 'b');
  // the hall itself, terraces of planting on its lid
  const M = rect(-4.6, -3.6, 5.4, 6.4); m.faces([M], 0, (i) => (i === 0 ? { m: 'concrete', n: 5, floors: [{ h: 1.5, win: { w: 0.86, y: 0.02, t: 0.9, pic: 'storefront', deep: 0.4 } }, { h: 2.4, glass: 'dark' }] } : null)); m.cap(0xb5ab96, [M], 3.9); if (!m.far) { m.box(0x4f7138, 6.4, 0.22, 1.2, 0.4, 3.9, 4.6, 'b'); m.box(0x4f7138, 1.1, 0.22, 5, -3.8, 3.9, -0.5, 'b'); m.box(0x4a8fb0, 3.4, 0.06, 1.5, 0.8, 3.93, 1.2, 'b'); } m.box(0x55595b, 6.8, 0.8, 2.8, 0.6, 3.9, -1.9, 'b');
  m.at(0.2, 6.4, 0, () => { for (const x of [-3.6, -1.2, 1.2, 3.6]) { m.box('concrete', 0.42, 5.0, 1.1, x, 0, 0.35, 'b'); m.box('concrete', 0.42, 0.34, 2.2, x, 4.4, 0.7); } m.box(BLACK, 6.4, 0.26, 1.8, 0, 1.55, 0.85); m.box(BLACK, 5.6, 0.62, 0.3, 0, 1.8, 1.55); m.pic('marquee', [-2.6, 1.71], [2.6, 1.71], 1.84, 2.38); m.text('anthem', 0.7, 0, 2.5, 1.6, 4.2); if (!m.far) { m.at(-2.8, 1.5, W, () => m.pic('marquee', [-0.6, 0.02], [0.2, 0.02], 1.84, 2.38)); m.at(2.8, 1.5, E, () => m.pic('marquee', [-0.2, 0.02], [0.6, 0.02], 1.84, 2.38)); } });
}

/** The Wharf's hotel by the water: blue glass folded like paper, a bar under white sails on its roof. */
function intercontinental(m, r) {
  const R = tidy(r, 0.7), y = office(m, [R], { m: 'pale', h: 0.78, n: 9, bay: 1.05, ground: 1.1, win: { w: 0.9, y: 0.1, t: 0.94, pic: 'grid', deep: 0.12 }, line: 0.07, plant: 0.6, pm: 0xb9bcba }); const b = box(R); if (!m.far) for (let i = 0; i < 9; i++) for (let k = 0; k < 8; k++) if ((i + k) % 3 === 0) { const x = b[0] + 0.8 + (b[2] - b[0] - 1.6) * i / 8; m.quad('blue', [x - 0.42, 1.2 + k * 0.78, b[3] + 0.02], [x + 0.42, 1.2 + k * 0.78, b[3] + 0.24], [x + 0.42, 1.9 + k * 0.78, b[3] + 0.24], [x - 0.42, 1.9 + k * 0.78, b[3] + 0.02]); }
  for (let i = 0; i < 3; i++) { const x = b[0] + 2 + i * 2.2; m.quad(0xf2f1ec, [x - 1, y + 0.7, b[3] - 0.4], [x + 1, y + 1.1, b[3] - 0.4], [x + 1, y + 0.8, b[3] - 2.2], [x - 1, y + 1.2, b[3] - 2.2]); }
}
/** Two hotels in one block: dark brick to one side, pale stone to the other, steps in the skyline. */
function hyatt(m, r) {
  const b = box(r), xm = (b[0] + b[2]) / 2, A = rect(b[0] + 0.1, b[1] + 0.1, xm, b[3] - 0.1), B = rect(xm, b[1] + 0.1, b[2] - 0.1, b[3] - 0.1); office(m, [A], { m: 'brown', h: 0.8, n: 9, bay: 1.15, win: { w: 0.66, y: 0.14, t: 0.86, pic: 'office', deep: 0.14 }, pier: { w: 0.24, d: 0.1 }, cor: 0.26, plant: 0.7 }); office(m, [B], { m: 'cream', h: 0.8, n: 8, bay: 1.0, win: { w: 0.7, y: 0.1, t: 0.9, pic: 'grid', deep: 0.12 }, line: 0.08, plant: 0.7 });
  if (!m.far) for (const x of [xm - 2.4, xm + 2.6]) m.at(x, b[3] - 0.1, 0, () => { for (let k = 0; k < 7; k++) { const y = 1.9 + k * 0.8; m.box(0xd9d8d2, 1.5, 0.08, 0.5, 0, y, 0.25); m.box('pale', 1.46, 0.24, 0.03, 0, y + 0.08, 0.48, 'b'); } }); m.at(xm, b[3] - 0.1, 0, () => canopy(m, { w: 4.2, d: 0.9, y: 0.95, m: 0x3b3f42 }));
}
/** Flats behind white balconies that swell and ebb from floor to floor. */
const waves = (n, h, glass, amp, k) => (m, r) => decks(m, tidy(r, 0.7), { m: 'white', n, h, glass, out: 0.55, ground: 1.15, flat: 0xb5b5af, wave: (R, i) => { const O = []; R.forEach((p, a) => { const q = R[(a + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), s = Math.max(1, Math.round(L / 1.5)); for (let j = 0; j < s; j++) { const t = j / s, u = j ? Math.sin((p[0] + (q[0] - p[0]) * t) * 0.9 + (p[1] + (q[1] - p[1]) * t) * 0.7 + i * k) * amp - amp : 0, nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; O.push([p[0] + (q[0] - p[0]) * t - nx * -u, p[1] + (q[1] - p[1]) * t - nz * -u]); } }); return O; } });
/** An office block of the Wharf in a white frame. */
const wharfOffice = (st, n, h, glass) => (m, r) => { const R = tidy(r, 0.8), y = office(m, [R], { m: st, h, n, bay: 1.25, win: { w: 0.8, y: 0.08, t: 0.92, pic: glass, deep: 0.16 }, line: 0.09, plant: 0.8, cor: 0.24 }), b = box(R); m.box('pale', (b[2] - b[0]) * 0.5, 0.7, (b[3] - b[1]) * 0.24, (b[0] + b[2]) / 2 + 1, y, b[1] + (b[3] - b[1]) * 0.8, 'b', 0xdadad4); };

/** The fish market, trading since 1805: three rows of stalls on barges round a yard of planks, awnings, painted boards, ice. */
function fishMarket(m) {
  const hull = 0x35424a; m.box(0x8a7a62, 5.4, 0.3, 8.4, 0.3, -0.15, -0.1, 'b'); if (!m.far) for (let i = 0; i < 9; i++) m.box(0x74664f, 5.3, 0.012, 0.03, 0.3, 0.15, -3.9 + i * 0.95, 'bnsew');
  const stall = (x, z, ry, L, D, wall, roof, awn, sign, h = 1.05) => m.at(x, z, ry, () => {
    m.box(hull, L + 0.3, 0.42, D + 0.5, 0, -0.22, -D / 2 + 0.1, 'b'); m.box(wall, L, h, D, 0, 0.2, -D / 2, 'sb', 0xc4c7c5); const n = Math.max(2, Math.round(L / 1.15)); m.storey(wall, -L / 2, L / 2, 0.2, 0.2 + h, Array.from({ length: n }, (_, i) => ({ x: -L / 2 + L * (i + 0.5) / n, w: L / n * 0.86, y: 0.42, t: 0.2 + h * 0.86, pic: 'shop', deep: 0.3 })));
    for (let i = 0; i < n; i++) { const x0 = -L / 2 + L * (i + 0.5) / n; m.box(0xdfeaee, L / n * 0.84, 0.3, 0.42, x0, 0.2, 0.2, 'nb', 0xeef6f8); if (!m.far) for (let k = 0; k < 5; k++) m.box([0xd66a4a, 0x8fa3ad, 0xb9c4c8, 0x8a4a44, 0xc9b27a][(k + i) % 5], L / n * 0.13, 0.05, 0.3, x0 + (k - 2) * L / n * 0.16, 0.5, 0.2, 'b'); }
    m.quad(awn, [-L / 2, 0.98, 0.95], [L / 2, 0.98, 0.95], [L / 2, 0.2 + h, 0], [-L / 2, 0.2 + h, 0]); m.quad(awn, [L / 2, 0.96, 0.95], [-L / 2, 0.96, 0.95], [-L / 2, 0.18 + h, 0], [L / 2, 0.18 + h, 0]); m.wall(awn, [-L / 2, 0.95], [L / 2, 0.95], 0.86, 0.98);
    if (!m.far) m.at(0, -D, PI, () => { // the side to the channel: windows, a door to the boats, a board in the colour of the roof
      m.box(roof, L, 0.13, 0.04, 0, h + 0.05, 0.02, 'b'); m.text('fish', 0.26, 0, h * 0.62, 0.02, L * 0.46); for (const s of [-1, 1]) { for (const k of [0.19, 0.31]) m.pic('sash', [s * L * k - 0.24, 0.02], [s * L * k + 0.24, 0.02], 0.62, 0.62 + h * 0.4); m.pic('aluDoor', [s * L * 0.43 - 0.2, 0.02], [s * L * 0.43 + 0.2, 0.02], 0.22, 0.95); }
    });
    m.box(roof, L, 0.5, 0.14, 0, 0.2 + h, -0.05, 'b'); m.text('fish', 0.34, 0, 0.29 + h, 0.03, L * 0.55); if (!m.far) { for (const s of [-1, 1]) { m.box(0xd7dbd9, 0.03, 0.7, 0.03, s * L * 0.38, 0.7 + h, -0.1, 'b'); m.box(0xf6f0d8, 0.22, 0.12, 0.08, s * L * 0.38, 1.38 + h, -0.05); } for (const s of [-1, 1]) m.at(s * L / 2, -D / 2, s * PI / 2, () => { m.pic('sign', [-0.7, 0.02], [0.1, 0.02], 0.72, 1.1); m.pic('aluDoor', [0.4, 0.02], [0.8, 0.02], 0.22, 0.95); }); m.box(0xa9adab, 0.7, 0.4, 0.6, -L * 0.2, 0.2 + h, -D * 0.6, 'b'); m.box(0x9aa09f, 0.5, 0.3, 0.5, L * 0.22, 0.2 + h, -D * 0.6, 'b'); }
  });
  stall(-2.5, -0.2, E, 7.4, 2.4, 0xe9e6dd, 0xb0302c, 0xb23a34); stall(3.1, 0.2, W, 7.0, 2.4, 0xe9e6dd, 0xd9ad3a, 0x9a2c30); stall(0.3, 4.1, N, 5.0, 2.2, 0xdfe5e6, 0x2f6aa0, 0x2f6aa0, 0, 1.25); m.flag(-0.6, 1.9, 5.0, 1.2); m.flag(1.2, 1.9, 5.0, 1.2, 'dcflag');
}

/** One of the REACH's three pavilions: white concrete drawn up into a hollow curve, its roof climbing toward a wall of glass. */
const reach = (L, D, h0, h1, o = {}) => (m) => {
  const st = 'white', n = m.far ? 3 : 8, y = (x) => h0 + (h1 - h0) * (x + L / 2) / L, bow = (x) => Math.sin(PI * (x + L / 2) / L) * (o.bow ?? 0.35), side = (s, k) => Array.from({ length: n + 1 }, (_, i) => { const x = -L / 2 + L * i / n; return [x, s * (D / 2 - bow(x) * k)]; });
  const S = side(1, 1), T = side(-1, 1); for (let i = 0; i < n; i++) { const [a, b] = [S[i], S[i + 1]], [c, d] = [T[i + 1], T[i]], k = 0.45; for (const [p, q, s] of [[a, b, 1], [c, d, -1]]) { const mid = (v, t) => [v[0], y(v[0]) * t, v[1] - s * (t < 0.5 ? 0.3 : 0.12)]; m.quad(st, [p[0], 0, p[1]], [q[0], 0, q[1]], mid(q, k), mid(p, k)); m.quad(st, mid(p, k), mid(q, k), [q[0], y(q[0]), q[1] - s * 0.02], [p[0], y(p[0]), p[1] - s * 0.02]); } }
  const O = [...S, ...[...T].reverse()]; m.cap(0xdcdad4, [O], (x) => y(x)); m.at(L / 2, 0, E, () => { m.wall(st, [-D / 2, 0], [D / 2, 0], 0, h1); m.strip('pale', [-D * 0.42, 0.03], [D * 0.42, 0.03], 0.02, h1 * 0.88); if (!m.far) { for (let i = 1; i < 5; i++) m.box(0xb7bdbd, 0.05, h1 * 0.86, 0.06, -D * 0.42 + D * 0.84 * i / 5, 0, 0.04, 'bn'); m.pic('glassDoor', [-0.35, 0.05], [0.35, 0.05], 0, 0.72); } }); m.at(-L / 2, 0, W, () => m.wall(st, [-D / 2, 0], [D / 2, 0], 0, h0)); m.box(0x54606a, L * 0.3, 0.05, D * 0.3, L * 0.18, h0 + (h1 - h0) * 0.68, 0, 'b', 'pale'); if (o.sign) m.at(-L * 0.12, D / 2 + 0.02, 0, () => m.text('reach', 0.34, 0, 0.55, 0.05, 2));
  if (o.pool) { m.box('granite', 6.8, 0.1, 1.9, -0.8, 0, -D / 2 - 1.5, 'b', 0x3f7d92); m.box(0xb9b4a6, 7.4, 0.05, 2.5, -0.8, 0, -D / 2 - 1.5, 'b'); }
};

/** Taft's tower: a plain shaft of Tennessee marble with twenty-seven bells at its head, rising out of a basin. */
function taft(m) {
  const st = 'pink', w = 0.7, d = 1.98, H = 6; m.box(0xa79f92, 4.6, 0.06, 5.4, 0, 0, 0, 'b'); m.box(st, 2.76, 0.42, 3.38, 0, 0, 0, 'b', 0x4c8093); m.box(st, 1.7, 0.62, 2.7, 0, 0, 0, 'b'); const R = rect(-w / 2, -d / 2, w / 2, d / 2);
  m.box(st, w + 0.36, 0.5, d + 0.36, 0, 0.62, 0, 'b'); m.walls(st, [R], 1.12, H); m.cap(st, [R], H); m.band(st, [R], H - 0.18, 0.14, 0.04); m.band(st, [R], 1.12, 0.08, 0.05);
  for (const [x, z, ry, n] of [[w / 2, 0, E, 5], [-w / 2, 0, W, 5], [0, d / 2, 0, 1], [0, -d / 2, N, 1]]) m.at(x, z, ry, () => { for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 0.32; m.wall(0x2c2a28, [X - 0.06, 0.012], [X + 0.06, 0.012], H - 1.35, H - 0.35); } if (n > 1) for (const q of [-0.62, 0.62]) m.box(st, 0.1, H - 1.5, 0.05, q, 1.2, 0.02, 'nb'); });
  m.box(st, 0.62, 0.5, 0.7, -w / 2 - 0.5, 0.62, 0, 'b'); if (!m.far) for (const z of [-1, 0, 1]) for (const s of [-1, 1]) m.cyl(0xe4eef0, 0.03, 0.1, 0.16, 6, s * 1.12, 0.42, z); // (his statue's plinth; the jets)
}

/** The Capitol's power plant: a boiler house of 1910 in red brick under a tile roof, steel round its newer boilers, two chimneys of buff brick. */
function powerPlant(m) {
  const st = 'brick', A = rect(-5.4, -7.2, 1.6, -0.2); palace(m, [A], { m: st, bay: 1.35, plinth: 0.3, floors: [fl(2.3, 'arch', { w: 0.6, y: 0.12, t: 0.92, pic: 'tall' }), fl(0.7, 'small', { w: 0.4 })], lines: [2.3], pier: { y: 0.2, t: 2.9, w: 0.26, d: 0.1 }, ent: 0.36, ek: 0.2, roof: { m: 'tile', inset: 2.4, rise: 1.1, flat: 0x6c4640, over: 0.15 } }); m.box(st, 2.2, 0.7, 2.4, -1.9, 4.2, -3.7, 'b', 0x6c4640);
  m.faces([rect(1.6, -6.6, 7.4, -1.2)], 0, { m: 'white', bay: 1.4, floors: [fl(0.9, 'office', { w: 0.5 }), fl(0.8, 'office', { w: 0.5 })] }); m.cap(0xe2e2dc, [rect(1.6, -6.6, 7.4, -1.2)], 1.7); m.box(0x9da3a2, 1.6, 0.4, 1.4, 4.4, 1.7, -4, 'b');
  m.box(0x9aa19f, 3.4, 4.4, 4.2, -3.4, 0, 2.6, 'b', 0x7f8583); m.box(0x868d8c, 3.0, 5.2, 3.4, 1.2, 0, 3.4, 'b', 0x767c7b); m.faces([rect(-2.1, 4.1, 0.3, 7.1)], 0, { m: st, bay: 1.1, floors: [fl(1.2, 'dark', { w: 0.5 }), fl(1.2, 'dark', { w: 0.5 }), fl(1.2, 'dark', { w: 0.5 })] }); m.cap(0x8c8c88, [rect(-2.1, 4.1, 0.3, 7.1)], 3.6); m.band('lime', [rect(-2.1, 4.1, 0.3, 7.1)], 3.46, 0.16, 0.06); if (!m.far) { for (const [x, z, w, d, h] of [[-3.4, 2.6, 3.4, 4.2, 4.4], [1.2, 3.4, 3.0, 3.4, 5.2]]) { for (let k = 1; k < 5; k++) m.band(0x5e6462, [rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2)], h * k / 5, 0.07, 0.16); for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0x5e6462, 0.1, h + 0.5, 0.1, x + sx * (w / 2 + 0.12), 0, z + sz * (d / 2 + 0.12), 'b'); } beam(m, 0x8d9492, [-3.4, 4.1, 0.6], [-5.9, 4.9, 1.9], 0.7); beam(m, 0x8d9492, [1.2, 4.7, 1.9], [-0.3, 5.0, 2.2], 0.7); beam(m, 0x7c8280, [3, 2.2, 4], [6.4, 1.2, 4], 0.3); m.cyl(0xb9bdb9, 0.8, 0.8, 1.9, 14, 5.6, 0, 4.4); }
  for (const [x, z] of [[-6.4, 1.6], [-0.7, 1.4]]) { const n = m.far ? 8 : 16; m.lathe('tanbrick', [[0.72, 0], [0.62, 1.2], [0.5, 7.6], [0.6, 7.75], [0.6, 8.1], [0.42, 8.1]], n, x, z); m.disc(0x2a2726, 0.43, n, x, 8.09, z); if (!m.far) for (const y of [2.4, 4.2, 6]) m.lathe(0x5a5450, [[0.6, y], [0.6, y + 0.07]], n, x, z); }
}
/** Its cooling towers: louvred sides, eight wide fans on the roof. */
function cooling(m) {
  const st = 0xc9ccc8, A = rect(-3.6, -1.9, 4.6, 8.4), B = rect(-3.0, -8.4, 4.9, -1.9); m.walls('concrete', [A], 0, 1.4); m.walls(st, [A], 1.4, 4.0); m.cap(0xd6d8d4, [A], 4.0); m.walls('concrete', [B], 0, 1.3); m.walls(st, [B], 1.3, 3.0); m.cap(0xd6d8d4, [B], 3.0); m.box('concrete', 1.2, 1.1, 8, -4.3, 0, 3.6, 'b');
  const fan = (x, y, z, r) => { m.lathe(st, [[r, y], [r * 0.9, y + 0.45], [r * 0.82, y + 0.45], [r * 0.82, y + 0.2]], m.far ? 8 : 18, x, z); m.disc(0x3d4244, r * 0.82, m.far ? 8 : 18, x, y + 0.21, z); if (!m.far) for (let i = 0; i < 6; i++) m.at(x, z, i * PI / 3, () => m.box(0xe6e8e4, r * 0.74, 0.03, r * 0.24, r * 0.4, y + 0.3, 0, 'b')); }; for (let i = 0; i < 3; i++) for (const x of [-1.5, 2.4]) fan(x, 4.0, 0 + i * 3.25, 1.45); for (const x of [-0.9, 2.8]) for (const z of [-6.7, -3.6]) fan(x, 3.0, z, 1.15);
  for (const [R, y0, y1] of [[A, 1.6, 3.7], [B, 1.5, 2.8]]) ends(R, (a, b) => along(m, a, b, (L) => { const n = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < n; i++) m.pic('louvre', [-L / 2 + L * (i + 0.08) / n, 0.02], [-L / 2 + L * (i + 0.92) / n, 0.02], y0, y1); if (!m.far) for (let i = 0; i <= n; i++) m.box(0x9da3a0, 0.12, y1 + 0.2, 0.1, -L / 2 + L * i / n, 0, 0.05, 'n'); }));
}

/** A plain pavilion of glass, the way down to the police museum. */
function pavilion(m) {
  const R = rect(-2.2, -1.5, 2.2, 1.5); m.box('granite', 4.7, 0.05, 3.3, 0, 0, 0, 'b'); m.faces([R], 0.05, { m: 0x5b6266, bay: 0.62, floors: [{ h: 0.86, win: { w: 0.94, y: 0.02, t: 0.98, pic: 'pane', deep: 0.03 } }] }); m.cap(0xd8d6cf, [grow(R, 0.12)], 0.9, true); m.walls(0x7c8387, [grow(R, 0.12)], 0.9, 1.0); m.cap('pale', [grow(R, 0.12)], 1.0); m.at(0, 1.5, 0, () => m.pic('glassDoor', [-0.3, 0.015], [0.3, 0.015], 0.05, 0.75));
}
/** The Randall School of 1906, now a museum of art: red brick, white stone, tall sashes. */
function rubell(m) {
  const st = 'brick', R = rect(-2.6, -1.95, 2.6, 1.95), h = palace(m, [R], { m: st, bay: 0.74, plinth: 0.24, floors: [fl(0.5, 'small', { w: 0.44 }), fl(0.95, 'sash', { w: 0.5, frame: 0.03, trim: 'lime' }), fl(0.95, 'sash', { w: 0.5, frame: 0.03, trim: 'lime' })], lines: [0.5], ent: 0.3, ek: 0.2 }); m.hip('slate', 5.2, 3.9, h, 0.9, 0, 0, 0.1);
  m.at(0, 1.95, 0, () => { m.box(st, 1.7, 2.4, 0.3, 0, 0, 0.15, 'nb'); m.at(0, 0.3, 0, () => { m.steps('lime', 1.1, 0.42, 0.42, 4, 0, 0.14, 0.14); m.box('lime', 1.0, 1.3, 0.14, 0, 0.42, 0.07, 'nb'); m.arch('door', 0.6, 1.0, 0, 0.42, 0.15); m.pic('sash', [-0.4, 0.03], [0.4, 0.03], 1.75, 2.3); }); m.pediment('lime', 1.9, 0.5, 1, 0, 2.7, 0.34, 'slate', st); m.text('rubell', 0.2, 0, 2.44, 0.31, 1.6); });
}

/** The towers of the new Southwest, 1959 to 1967: slabs of flats on a glazed ground floor behind concrete columns, tan brick between the lines of the
 *  floors, every other bay a balcony let in behind a screen of pierced tile. o: { n: floors, st, bay } */
const newTown = (o) => (m, r) => {
  const R = tidy(r, 0.75), n = o.n, g = 0.78, h = o.h || 0.58, H = g + n * h, st = o.st || 'tanbrick', B = o.bay || 1.5; m.faces([grow(R, -0.42)], 0, { m: BLACK, bay: 1.2, floors: [{ h: g, win: { w: 0.9, y: 0.03, t: 0.92, pic: 'storefront', deep: 0.03 } }] }); m.cap(0xb9b5aa, [R], g, true);
  m.faces([R], g, { m: st, bay: B / 2, least: 0.6, floors: many(n, () => ({ h, win: { w: 0.56, y: 0.26, t: 0.86, pic: 'sash2', deep: 0.06 }, line: m.far ? 0 : 0.05, lm: 0xd6d1c4, lk: 0.03 })) });
  R.forEach((a, i) => along(m, a, R[(i + 1) % R.length], (L) => { const k = Math.floor(L / B); if (k < 1 || L < 2) return; for (let q = 0; q < k; q++) { const x = -L / 2 + (q + 0.5) * L / k; m.box('concrete', 0.18, g, 0.18, x, 0, -0.14, 'tb'); if (q % 2 && k > 2) continue; if (m.far) { m.wall(0x4a4d4c, [x - 0.4, 0.012], [x + 0.4, 0.012], g, H); continue; }
    m.wall(0x3c4041, [x - 0.42, 0.014], [x + 0.42, 0.014], g, H); for (let f = 0; f < n; f++) { const y = g + f * h; m.box(0xd6d1c4, 0.94, 0.06, 0.34, x, y, 0.17, 'n'); if (o.screen && (f + q / 2) % 2 < 1) m.pic('louvre', [x + 0.02, 0.33], [x + 0.42, 0.33], y + 0.06, y + h); m.box(o.rail || 0x5b6468, 0.9, 0.2, 0.025, x, y + 0.06, 0.32, 'b'); } } }));
  m.band(0xd6d1c4, [R], H - 0.04, 0.18, 0.05); m.cap(roofTone(R), [R], H + 0.1); const b = box(R); m.box(st, Math.max(1.3, (b[2] - b[0]) * 0.24), 0.7, Math.max(1.3, (b[3] - b[1]) * 0.2), (b[0] + b[2]) / 2, H + 0.1, (b[1] + b[3]) / 2, 'b');
};

const R0 = -0.78;
export const SOUTHWEST = [
  { id: 'tiber_island', of: 'b475', name: 'Tiber Island', make: newTown({ n: 8, st: 'tanbrick', bay: 1.35 }), hm: 28 }, { id: 'tiber_island_west', of: 'b618', name: 'Tiber Island', make: newTown({ n: 8, st: 'tanbrick', bay: 1.35 }), hm: 28 },
  { id: 'capitol_park', of: 'b323', name: 'Capitol Park', make: newTown({ n: 9, st: 'sand', screen: 1 }), hm: 30 }, { id: 'town_square_towers', of: 'b301', name: 'Town Square Towers', make: newTown({ n: 9, st: 'tanbrick', screen: 1 }), hm: 30 },
  { id: 'james_forrestal_energy_department_buildi', of: 'b370', name: 'James Forrestal Building', make: forrestal, phone: 1 }, { id: 'u_s_department_of_energy', of: 'b508', name: 'U.S. Department of Energy', make: canteen, phone: 1 }, { id: 'international_spy_museum', of: 'b185', make: spy, phone: 1 }, { id: 'museum_of_the_bible', of: 'b379', make: bible, phone: 1, stone: 0x8b4a3b },
  { id: 'arena_stage_mead_center_for_american_the', of: 'b305', name: 'Arena Stage', make: arenaStage, phone: 1 }, { id: 'the_anthem_and_channel_apartments', of: 'b593', name: 'The Anthem', make: anthem, phone: 1, rot: -0.772, stone: 0x6b5548 }, { id: 'intercontinental_washington_d_c_the_whar', of: 'b182', name: 'InterContinental', make: intercontinental, rot: R0 }, { id: 'hyatt_house_and_canopy_by_hilton', of: 'b138', name: 'Hyatt House and Canopy', make: hyatt, rot: R0 },
  { id: 'vio_condominium_and_incanto_apartments', of: 'b92', name: 'VIO', make: waves(10, 0.8, 'blue', 0.3, 0.9), rot: R0 }, { id: 'amaris', of: 'b94', name: 'Amaris', make: waves(10, 0.82, 'dark', 0.16, 0.4), rot: -0.803 }, { id: 'the_tides', of: 'b186', name: 'The Tides', make: wharfOffice('tanbrick', 8, 0.8, 'grid'), rot: R0 }, { id: '1000_maine', of: 'b275', name: '1000 Maine', make: wharfOffice('white', 7, 0.84, 'grid'), rot: -0.419 },
  { id: 'the_banks', of: 'b139', name: 'The Banks', make: wharfOffice('brick', 5, 0.8, 'office'), rot: R0, stone: 0x8b4a3b }, { id: 'jessie_taylor_seafood', of: 'b583', name: 'Fish Market', make: fishMarket, rot: R0, x: 32.4, z: 151.3, w: 10.5, d: 10.5, h: 2, phone: 1 },
  { id: 'capitol_power_plant', of: 'b1802', make: powerPlant, phone: 1, stone: 0x8b4a3b }, { id: 'block_b576', of: 'b576', name: 'Capitol Power Plant', make: cooling },
  { id: 'reach_welcome_pavilion', of: 'b560', name: 'The REACH', x: -445.2, z: -136.8, w: 8.4, d: 3.2, h: 1.6, make: reach(8.2, 3.0, 0.7, 1.55, { sign: 1 }), phone: 1, rot: 0.04 }, { id: 'reach_skylight_pavilion', name: 'The REACH', x: -436.8, z: -143.3, w: 10, d: 3, h: 1.8, make: reach(9.8, 2.5, 0.35, 1.7, { bow: 0.3 }), rot: 0.16 }, { id: 'reach_river_pavilion', name: 'The REACH', x: -443.7, z: -125.4, w: 4.6, d: 6.8, h: 1.5, make: reach(5.6, 3.4, 0.9, 1.5, { bow: 0.25, pool: 1 }), rot: -1.12 },
  { id: 'robert_a_taft_memorial', of: 'b494', name: 'Robert A. Taft Memorial', make: taft, phone: 1, h: 6 }, { id: 'national_law_enforcement_museum_west', of: 'b1710', make: pavilion }, { id: 'national_law_enforcement_musuem_east', of: 'b1711', make: pavilion }, { id: 'rubell_museum_dc', of: 'b471', make: rubell, stone: 0x8b4a3b },
];
