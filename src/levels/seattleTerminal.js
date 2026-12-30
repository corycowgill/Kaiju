// Terminal 46, the Port of Seattle's container yard between the stadiums and the bay: open concrete with its slots painted on it, stacks of
// containers (each stack a thing of its own: it topples, and its boxes can be carried off), blue chassis piled up, top handlers and yard
// tractors, light masts, the gate on the Alaskan Way side; the three cranes at the quay are the level's own model (seattle.js). Where the
// Title Match has its ring (seattle_layout.json ring) nothing of this stands. Units: .2 u a metre; boxes and vehicles larger (scale.js).
// +X east, -Z north.
import { METAL, GLOW, SHINY, hash } from './seattleParkKit.js';

const QX = 36.5, QZ = 210.2, SX = -0.25, SZ = 0.968, ROT = Math.atan2(SX, SZ); // (the quay's north corner, and its way south)
/** u from the quay's edge inland, v along it from its north corner. */
const at = (u, v) => [QX + SX * v + SZ * u, QZ + SZ * v - SX * u];
export const inTerminal = (x, z) => x > -14 && x < 95 && z > 210 && z < 395;
/** Before the map is worked out: the streets and houses that filled the yard are taken off it. */
export function clearTerminal(raw) {
  const mid = (P) => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  raw.roads = raw.roads.filter((r) => !(/^fill_r/.test(r.id) && inTerminal(...r.points[0]) && inTerminal(...r.points[r.points.length - 1])) && !/^fill_r[0-3]$/.test(r.id));
  raw.buildings = raw.buildings.filter((b) => !(/^fill_/.test(b.id) && inTerminal(b.x ?? b.cx ?? mid(b.polygon || [[0, 0]])[0], b.z ?? b.cz ?? mid(b.polygon || [[0, 0]])[1])));
  raw.parks = raw.parks.filter((p) => { const [x, z] = mid(p.polygon); return !(inTerminal(x, z) && p.name === '' && p.surface !== 'pier' && !(p.surface === 'parking' && (z > 376 || z < 228))); });
}

const BOX = ['boxR', 'boxO', 'boxB', 'boxG', 'rib', 'ribG', 'boxR', 'boxB'], TOP = { boxR: 0x8f3026, boxO: 0xad5b28, boxB: 0x264f7f, boxG: 0x28624b, rib: 0xc9c9c4, ribG: 0x8d9395 };
const L = 3.4, W = 0.68, H = 0.7;
/** One container along z, its foot at y. */
export const container = (a, k, x, y, z, ry = 0, L = 3.4, W = 0.68, H = 0.7) => a.at(x, y, z, ry, () => {
  const c = BOX[Math.floor(k * BOX.length) % BOX.length], t = TOP[c]; a.wall(c, L, H, W / 2, 0, 0, Math.PI / 2).wall(c, L, H, -W / 2, 0, 0, -Math.PI / 2).wall(c, W, H, 0, 0, L / 2).wall(c, W, H, 0, 0, -L / 2, Math.PI).quad(t, [-W / 2, H, L / 2], [W / 2, H, L / 2], [W / 2, H, -L / 2], [-W / 2, H, -L / 2]);
  if (a.lite) return; for (const e of [-1, 1]) { a.box(t, 0.05, H, 0.04, e * (W / 2 - 0.02), 0, L / 2 + 0.004); a.box(METAL + 0xb9bcbc, 0.02, H * 0.9, 0.015, e * 0.09, 0.03, L / 2 + 0.01); }
});
const stack = (k, n) => (a) => { for (let i = 0; i < n; i++) { const h = 1 + Math.floor(hash(k * 3.7, i) * 4); for (let j = 0; j < h; j++) container(a, hash(k + i * 0.31, j * 2.3), (i - (n - 1) / 2) * 0.74, j * (H + 0.012), (hash(i, j + k) - 0.5) * 0.06); } };
const wheel = (a, x, y, z, r, w = 0.12, plain = false) => { const s = x > 0 ? 1 : -1; if (plain) { a.at(x, y, z, s * Math.PI / 2, () => a.disc(0x1c1d1f, r, 0, 0, w / 2, 0, 7).disc(METAL + 0x9aa0a4, r * 0.5, 0, 0, w / 2 + 0.004, 0, 5)); return; } a.at(x, y, z, s * Math.PI / 2, () => { a.disc(0x1c1d1f, r, 0, 0, w / 2, 0, 10).disc(METAL + 0x9aa0a4, r * 0.5, 0, 0, w / 2 + 0.004, 0, 8); for (let i = 0; i < 10; i++) { const p = i * 0.62832, q = p + 0.62832; a.quad(0x232426, [Math.cos(p) * r, Math.sin(p) * r, -w / 2], [Math.cos(p) * r, Math.sin(p) * r, w / 2], [Math.cos(q) * r, Math.sin(q) * r, w / 2], [Math.cos(q) * r, Math.sin(q) * r, -w / 2]); } }); };
const chassis = (a, y, c = 0x2f62a8, plain = false) => { for (const x of [-0.16, 0.16]) a.box(c, 0.06, 0.09, L + 0.1, x, y, 0); for (const z of [-1.6, -0.6, 0.5, 1.6]) a.box(c, 0.64, 0.07, 0.09, 0, y + 0.01, z); for (const z of [-1.2, -0.85]) for (const x of [-0.3, 0.3]) wheel(a, x, y - 0.02, z, 0.15, 0.12, plain); };
const chassisPile = (n) => (a) => { for (const x of [-0.9, 0, 0.9]) for (let j = 0; j < n; j++) a.at(x, 0.17 + j * 0.27, j % 2 ? 0.12 : 0, 0, () => chassis(a, 0, 0x2f62a8, true)); };
/** A tractor of the yard with a box behind it, nose to +z. */
const truck = (k, load = true) => (a) => {
  a.at(0, 0.3, -0.9, 0, () => chassis(a, 0, load ? 0x2f62a8 : 0x8a3a2a)); if (load) container(a, k, 0, 0.4, -0.9);
  const c = [0xe8e6de, 0xb8342a, 0x2f6a9a, 0xd8a22e][Math.floor(k * 3.99)], z = 1.72; a.box(0x26282a, 0.5, 0.1, 1.5, 0, 0.22, z - 0.1);
  a.quad(c, [-0.36, 0.3, z + 0.52], [0.36, 0.3, z + 0.52], [0.36, 0.74, z + 0.5], [-0.36, 0.74, z + 0.5]).box(c, 0.72, 0.5, 0.72, 0, 0.3, z + 0.14).box(c, 0.7, 0.36, 0.6, 0, 0.8, z + 0.08); a.quad(SHINY + 0x20303a, [-0.32, 0.82, z + 0.39], [0.32, 0.82, z + 0.39], [0.3, 1.1, z + 0.385], [-0.3, 1.1, z + 0.385]);
  for (const s of [-1, 1]) { a.box(SHINY + 0x20303a, 0.01, 0.24, 0.32, s * 0.352, 0.84, z + 0.16).cyl(METAL + 0xc4c8ca, 0.03, 0.03, 0.95, 6, s * 0.32, 0.4, z - 0.32).box(0x1c1d1f, 0.02, 0.18, 0.05, s * 0.42, 0.85, z + 0.42).box(GLOW + 0xfff2cc, 0.09, 0.06, 0.02, s * 0.26, 0.36, z + 0.52); for (const q of [z + 0.3, z - 0.55, z - 0.88]) wheel(a, s * 0.31, 0.17, q, 0.17, 0.13); }
  a.box(METAL + 0x8a9094, 0.4, 0.26, 0.02, 0, 0.36, z + 0.52).box(0x3a3d40, 0.74, 0.08, 0.08, 0, 0.2, z + 0.52);
};
/** A top handler: the mast in front that lifts a container by its roof. */
const handler = (k) => (a) => {
  const c = [0xe0a020, 0xd84a22][k & 1]; a.box(c, 0.95, 0.42, 1.9, 0, 0.4, -0.5).box(0x2a2c2e, 0.9, 0.2, 1.7, 0, 0.24, -0.5).box(c, 0.8, 0.3, 0.7, 0, 0.82, -1.1); a.box(c, 0.5, 0.06, 0.6, 0.1, 1.42, -0.2); for (const x of [-0.13, 0.33]) for (const z of [-0.47, 0.07]) a.box(0x2a2c2e, 0.03, 0.6, 0.03, x, 0.82, z); a.box(SHINY + 0x20303a, 0.46, 0.46, 0.5, 0.1, 0.86, -0.2);
  for (const s of [-1, 1]) { wheel(a, s * 0.55, 0.36, 0.35, 0.36, 0.34); wheel(a, s * 0.5, 0.3, -1.2, 0.3, 0.24); a.box(0x2f3234, 0.1, 3.0, 0.14, s * 0.3, 0.3, 0.75).limb(METAL + 0xc4c8ca, [s * 0.2, 0.8, 0.1], [s * 0.28, 2.0, 0.7], 0.035, 0.035, 5); }
  for (const y of [0.9, 1.9, 3.2]) a.box(0x2f3234, 0.7, 0.08, 0.1, 0, y, 0.75); a.box(c, 0.6, 0.12, 0.5, 0, 1.92, 1.05).box(c, L, 0.1, 0.14, 0, 1.86, 1.2); if (k > 0) container(a, 0.13 + k * 0.29, 0, 1.12, 1.2, Math.PI / 2);
};
const mast = (a) => { a.cyl(0x9a968c, 0.22, 0.26, 0.3, 8).limb(METAL + 0x9aa1a5, [0, 0.3, 0], [0, 6.2, 0], 0.08, 0.04, 6).cyl(METAL + 0x70777c, 0.36, 0.36, 0.05, 8, 0, 6.1, 0); for (let i = 0; i < 6; i++) { const t = i * 1.0472; a.box(METAL + 0x5a6064, 0.16, 0.12, 0.08, Math.cos(t) * 0.4, 6.0, Math.sin(t) * 0.4, -t + 1.57).box(GLOW + 0xfff4d8, 0.12, 0.02, 0.06, Math.cos(t) * 0.42, 5.98, Math.sin(t) * 0.42, -t + 1.57); } };
const gate = (a) => {
  a.box('ribG', 4.6, 0.26, 11, 0, 1.75, 0, 0, 0x8f9694); for (const z of [-5, -2.5, 0, 2.5, 5]) { for (const x of [-1.6, 1.6]) a.box(METAL + 0x8a9094, 0.1, 1.75, 0.1, x, 0, z); if (Math.abs(z) > 4) continue; a.box(0xc8c4b8, 3.4, 0.12, 0.7, 0, 0, z).box('white', 0.9, 0.95, 0.52, 0, 0.12, z, 0, 0x7a7f82).pane('office', 0.7, 0.4, 0, 0.5, z + 0.264).pane('office', 0.7, 0.4, 0, 0.5, z - 0.264, Math.PI).pane('office', 0.4, 0.4, 0.454, 0.5, z, Math.PI / 2).bar(0xd8342a, [1.3, 0.62, z - 0.2], [1.3, 0.62, z - 1.7], 0.04).box(0xd8a22e, 0.12, 0.62, 0.12, 1.3, 0.1, z - 0.2); }
  a.text('TERMINAL 46', 0.42, 2.32, 1.78, 0, Math.PI / 2, 0xf4f4ee, { deep: 0.03 }).text('TERMINAL 46', 0.42, -2.32, 1.78, 0, -Math.PI / 2, 0xf4f4ee, { deep: 0.03 });
};
const vault = (a) => { a.surf(0xeceae2, (s, t) => { const q = s * Math.PI; return [-Math.cos(q) * 2.7, 0.8 + Math.sin(q) * 1.7, (0.5 - t) * 8]; }, 12, 4, 8, 8); for (const x of [-2.7, 2.7]) a.box(0xd8d6ce, 0.06, 0.8, 8, x, 0, 0); for (const z of [-1, 1]) { const P = [[-2.7, 0], [2.7, 0]]; for (let i = 0; i <= 12; i++) P.push([Math.cos(i / 12 * Math.PI) * 2.7, 0.8 + Math.sin(i / 12 * Math.PI) * 1.7]); for (let i = 1; i + 1 < P.length; i++) { const T = [P[0], P[i], P[i + 1]].map((p) => [p[0], p[1], z * 4]); a.quad(0xdedcd2, ...(z > 0 ? T : [T[0], T[2], T[1]]), z > 0 ? T[2] : T[1]); } a.box(0x3a4045, 2.2, 1.7, 0.03, 0, 0, z * 4.01); } };

const row = (id, x, z, w, d, h, make, o = {}) => ({ id, x, z, w, d, h, make, rot: ROT, minor: true, metal: true, map: false, fixed: true, hp: 26, tint: 0x8a4a3a, ...o });
const LABEL = { label: 'CONTAINERS', power: 1.3 }, R = [];
// (blocks of stacks with the handlers' lanes between them; from the quay inland)
let n = 0;
for (const [us, vs] of [[[14, 18, 22, 26, 30], [14, 17.8, 21.6, 30, 33.8, 37.6]], [[12.5, 16.5, 20.5, 24.5], [92, 95.8, 104, 107.8]], [[50, 54], [60, 63.8, 72, 75.8, 84, 87.8]], [[44, 48], [138, 141.8]]]) for (const v of vs) for (const u of us) {
  n++; if (hash(n, 4) < 0.14) continue; const [x, z] = at(u, v); R.push(row('t46_stack_' + n, x, z, 2.2, L, 2.8, stack(n, 3), { uproot: true, pull: LABEL }));
}
for (let i = 0; i < 9; i++) { const [x, z] = at(34, 117 + i * 2.6); R.push(row('t46_chassis_' + i, x, z, 2.6, 3.5, 1.4, chassisPile(4 + (i * 5) % 2), { rot: ROT + Math.PI / 2, tint: 0x2f62a8, pull: { label: 'CHASSIS', power: 1.2 } })); }
[[10, 26, 0], [40, 24, 1], [9, 99, 1], [30, 100, 2], [59, 74, 0]].forEach(([u, v, k], i) => { const [x, z] = at(u, v); R.push(row('t46_handler_' + i, x, z, 1.4, 3.2, 3.4, handler(k), { rot: ROT + [0, 1.57, 3.14, -1.57, 0.4][i], tint: 0xd8a020, pull: { label: 'TOP HANDLER', power: 1.2 } })); });
[[36, 20, 0], [36, 34, 3.14], [44, 52, 0.2], [8, 104, 0], [28, 110, 1.57], [62, 92, 1.4], [56, 100, 1.4], [70, 86, 1.45], [40, 70, 3.1], [24, 60, 1.57]].forEach(([u, v, r], i) => { const [x, z] = at(u, v); R.push(row('t46_truck_' + i, x, z, 0.8, 5.2, 1.2, truck(hash(i, 9), i % 4 !== 3), { rot: ROT + r, soft: true, hp: 12, tint: 0x5a5a5a, pull: { label: 'TRUCK', power: 1 } })); });
[[46.3, 244.4], [69.4, 207.8 + 6], [63.8, 229.7], [57.5, 253.9], [51.2, 276], [78.5, 275.5], [72.8, 297.6], [44.8, 304.7], [69, 321], [55.4, 343], [25, 322], [91, 326], [49, 366], [71, 369], [27, 373.5]].forEach(([x, z], i) => R.push(row('t46_mast_' + i, x, z, 0.6, 0.6, 6.2, mast, { soft: true, hp: 10, tint: 0x9aa1a5 })));
R.push(row('t46_gate', 85, 300, 4.6, 11, 2.1, gate, { rot: 0, hp: 60, tint: 0xa8aca8 }), row('t46_shed', 54, 384, 5.5, 8, 2.6, vault, { rot: Math.PI / 2, hp: 50, tint: 0xe0ded4 }));
export const TERMINAL = R;

/** What is painted on it and what lies along the quay. beds: seattleParkKit's Beds; ok(x, z): not the Title Match's ground. */
export function layTerminal({ beds, addFlat, ok }) {
  const Y = [], G = [], strip = (T, u0, v0, u1, v1, w) => { const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1); if (!ok((ax + bx) / 2, (az + bz) / 2)) return; const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2; T.push(ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, ax - nx, az - nz, bx + nx, bz + nz, bx - nx, bz - nz); };
  for (const u of [2.2, 7.6]) for (let v = 4; v < 176; v += 6) strip(G, u, v, u, Math.min(177, v + 6), 0.1); // (the cranes' rails)
  // (rows of slots for boxes on wheels, a lane between two rows)
  for (let u = 12; u < 62; u += 8.4) for (let v = 44; v < 176; v += 1.05) { const [x, z] = at(u + 3, v); if (x > 84 - Math.max(0, z - 320) * 0.4 || (v > 90 && v < 111 && u < 28) || (v > 114 && v < 142 && u > 27 && u < 40)) continue; if (Math.floor(v / 1.05) % 22 > 18) continue; strip(Y, u + 0.4, v, u + 4.0, v, 0.05); }
  for (let u = 11.4; u < 62; u += 8.4) for (let v = 44; v < 170; v += 12) { const [x, z] = at(u, v + 6); if (x < 80 && z < 380) strip(Y, u, v, u, v + 8, 0.07); }
  addFlat(Y, 0.02, 0xd9d6c8); addFlat(G, 0.022, 0x4a4643);
  // (the timber rail and the bollards at the edge)
  for (let v = 2; v < 178; v += 2.4) { const [x, z] = at(0.55, v + 1.2); if (!ok(x, z)) continue; beds.piece(x, z, 0.8, (b) => b.at(x, 0, z, ROT, () => { b.box(0xc9a23a, 0.16, 0.13, 2.1, 0, 0.05, 0); for (const q of [-0.8, 0.8]) b.box(0x4a4038, 0.16, 0.05, 0.2, 0, 0, q); if (Math.floor(v / 2.4) % 4 === 0) b.cyl(0x26282a, 0.13, 0.11, 0.26, 8, 0.5, 0, 0).cyl(0x26282a, 0.17, 0.17, 0.06, 8, 0.5, 0.22, 0); })); }
  // (the fence along Alaskan Way)
  const F = [[78, 212], [92.5, 236], [93, 294]], F2 = [[93, 307], [86.5, 346], [74, 380], [71, 392]];
  for (const P of [F, F2]) for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(l / 2); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (!ok(x, z)) continue; beds.piece(x, z, 0.8, (q) => q.at(x, 0, z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => { q.rail(METAL + 0x9aa1a4, [[-l / m / 2, 0], [l / m / 2, 0]], 0.02, 0.62, 0.25, 0.008); q.box(0xb8b4aa, l / m, 0.05, 0.08, 0, 0, 0); })); } }
}
/** Where the three cranes stand: [x, z, turn] (their booms out over the water). */
export const CRANES = [59, 68.5, 78].map((v) => [...at(5, v), ROT - Math.PI / 2]);
