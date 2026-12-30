// Midtown's small open places: the Museum of Modern Art's garden on 54th Street with its wall and its portico, Greenacre Park under its
// waterfall, the tunnel of water beside the McGraw-Hill Building, the fountains of Sixth Avenue. Places: OpenStreetMap contributors, ODbL 1.0;
// the rest from photographs where there were any. The garden's bronzes of people are on the wants list: what stands here is no person.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Skin, parkQuarter, GRID, rnd } from './nycKit.js';
import { props } from './nycParkGround.js';
import { parkJets, pergola, frame } from './nycParkKit.js';
import { onGrid } from './nycCuts.js';
import { E, face } from './nycAvenue.js';

const GREY = 0xb3b2ae, SLATE = 0x3b3c3e, BROWN = [0x6a5650, 0x5c4a45, 0x77625a, 0x64504a], LEAF = [0x4c7034, 0x5d7f3e, 0x6f8b45, 0x3f6030];

/** Broken Obelisk (Barnett Newman, 1967), 7.5 m of rusted steel: a pyramid, and on its point the point of an obelisk upside down. */
function obelisk() {
  const q = new Skin(), R = 0x7a4a34; q.box(0x55524e, 0.75, 0.05, 0.75, 0, 0, 0); q.add(R, new THREE.ConeGeometry(0.44, 0.6, 4), 0, 0.35, 0, Math.PI / 4); q.add(R, new THREE.ConeGeometry(0.13, 0.17, 4), 0, 0.7, 0, Math.PI / 4, 0, Math.PI);
  q.add(R, new THREE.CylinderGeometry(0.15, 0.125, 0.76, 4), 0, 1.16, 0, Math.PI / 4); q.add(0x633a28, new THREE.ConeGeometry(0.15, 0.09, 4), 0.02, 1.57, 0, Math.PI / 4, 0, 0.18); return q;
}
/** A stabile of Alexander Calder's: black plates that stand on their points. */
function stabile() {
  const q = new Skin(), K = 0x1c1c1e, p = (l) => q.add(K, quads([l, [...l].reverse()]));
  p([[-0.42, 0, 0.1], [-0.3, 0, 0.1], [0.05, 0.62, 0], [-0.1, 0.74, 0]]); p([[0.34, 0, 0.18], [0.44, 0, 0.16], [0.08, 0.72, 0], [-0.08, 0.6, 0]]); p([[0.02, 0, -0.42], [0.08, 0, -0.32], [0.06, 0.66, 0.02], [-0.06, 0.56, -0.02]]);
  p([[-0.1, 0.5, 0], [0.12, 0.5, 0], [0.34, 0.95, -0.04], [-0.02, 0.8, 0]]); p([[-0.12, 0.6, 0], [0.04, 0.6, 0], [-0.2, 1.1, 0.06], [-0.36, 0.82, 0.04]]); q.box(0x55524e, 1.05, 0.03, 0.8, 0, 0, -0.08); return q;
}
/** Hector Guimard's gate to a station of the Paris Metro (about 1900): green iron grown like stalks, two amber lamps, the name between them. */
function metro() {
  const q = new Skin(), G = 0x4a6b4c;
  for (const s of [-1, 1]) { q.box(G, 0.1, 0.14, 0.1, s * 0.42, 0, 0); q.limb(G, [s * 0.42, 0.1, 0], [s * 0.47, 0.55, 0], 0.035, 0.025, 5).limb(G, [s * 0.47, 0.55, 0], [s * 0.42, 0.78, 0.02], 0.025, 0.018, 5).limb(G, [s * 0.42, 0.78, 0.02], [s * 0.3, 0.86, 0.06], 0.018, 0.014, 5); q.ball(0xd98a2a, 0.045, s * 0.27, 0.84, 0.07, 1, 0.8, 1, 6); for (let i = 0; i < 4; i++) { q.box(G, 0.02, 0.2, 0.32, s * 0.44, 0.02, -0.2 - i * 0.36); q.box(G, 0.03, 0.03, 0.36, s * 0.44, 0.23, -0.2 - i * 0.36); } }
  q.limb(G, [-0.42, 0.62, 0], [0.42, 0.62, 0], 0.014, 0.014, 4).limb(G, [-0.42, 0.78, 0], [0.42, 0.78, 0], 0.014, 0.014, 4); q.box(0xd9c98f, 0.76, 0.13, 0.02, 0, 0.635, 0); q.sign('METROPOLITAIN', 'dark', 0.075, 0, 0.665, 0.02, 0, { w: 0.66 }); return q;
}
/** One length of the garden's wall to the street: grey slabs, a slit between two and two. */
function slabs(l) { const q = new Skin(), n = Math.round(l / 0.6); for (let i = 0; i < n; i++) q.box(i % 2 ? 0x8f8f8c : 0x989894, l / n - 0.03, 0.84, 0.1, -l / 2 + (i + 0.5) * l / n, 0, 0); q.box(0x7d7d7a, l, 0.03, 0.13, 0, 0.84, 0); return q; }
/** What the museum shows to the garden: a wall of glass behind a white frame five storeys high (Yoshio Taniguchi, 2004). +x: the garden. */
function portico() {
  const q = new Skin(), w = 5.0, h = 5.6, A = 0xd3d5d4;
  face(q, E, (s) => { s.wall('curtaindk', w - 0.2, h - 0.3, 0, 0.05, 0.05, 0, {}); s.wall('lobby', w - 0.4, 0.8, 0, 0.05, 0.07, 0, { n: 5 }); s.box(A, w, 0.2, 1.5, 0, h - 0.2, 0.75); for (const e of [-1, 1]) s.box(A, 0.12, h - 0.2, 1.5, e * (w / 2 - 0.06), 0, 0.75); s.box('warm', w - 0.4, 0.02, 1.3, 0, h - 0.22, 0.75); });
  return q;
}
/** Its fronts on 53rd Street: black glass and the way in, then the house of 1939 (Goodwin and Stone): marble, two bands of milky glass, a roof
 *  with round holes, the name up its corner. +z: the street; x from 0. */
function fifty3rd() {
  const q = new Skin(), M = 0xdedcd4, f = 0.06;
  q.wall('curtaindk', 4.4, 6.2, 2.3, 1.35, f); q.box(SLATE, 4.5, 6.4, 0.06, 2.3, 1.3, 0); q.wall('lobby', 4.2, 1.2, 2.3, 0.05, f + 0.02, 0, { n: 5 }); q.wall('doors', 1.2, 0.8, 2.6, 0.05, f + 0.04, 0, { n: 4 }); q.box(0xd3d5d4, 3.4, 0.09, 1.1, 2.4, 1.24, 0.55); q.box('warm', 3.2, 0.02, 1.0, 2.4, 1.225, 0.55);
  q.box(M, 5.6, 6.3, 0.12, 7.6, 0, 0); for (const y of [2.1, 3.5]) { q.box('frit', 4.6, 1.05, 0.03, 7.75, y, 0.07); for (let i = 0; i <= 8; i++) q.box('steel', 0.02, 1.05, 0.02, 5.45 + i * 0.575, y, 0.08); } q.wall('ribwin', 4.6, 0.6, 7.75, 4.9, 0.075, 0, { n: 12, m: 1 }); q.wall('lobby', 4.8, 1.05, 7.6, 0.06, 0.08, 0, { n: 6 });
  q.box(M, 5.6, 0.1, 0.9, 7.6, 6.3, 0.35); for (let i = 0; i < 9; i++) q.cyl(0x33383c, 0.17, 0.17, 0.112, 10, 5.2 + i * 0.6, 6.294, 0.5); q.cyl(0xe9e7df, 0.75, 0.75, 0.07, 14, 6.4, 1.2, 0.3); // (a canopy bent like a painter's palette)
  'MUSEUM OF MODERN ART'.split(' ').forEach((t, i) => q.sign(t, 'stone', 0.145, 6.3, 1.92 - i * 0.2, 0.075, 0, { w: 1.6, back: M })); return q;
}
/** The fall of Greenacre Park (Sasaki, Dawson, DeMay, 1971): seven and a half metres of water over rough brown granite, a step, a shelf, a basin. */
function fall() {
  const q = new Skin(), b = (i, w, h, d, x, y, z) => q.box(BROWN[i % 4], w, h, d, x, y, z);
  b(0, 1.0, 1.52, 0.4, 0.15, 0, -0.42); b(1, 0.5, 1.28, 0.42, -0.6, 0, -0.4); b(2, 0.46, 0.98, 0.5, -1.06, 0, -0.36); b(3, 0.4, 1.62, 0.46, 0.85, 0, -0.42); b(1, 0.5, 1.1, 0.4, 1.3, 0, -0.44); b(2, 0.4, 1.66, 0.2, -0.3, 0, -0.56); b(0, 0.5, 0.2, 0.3, 0.2, 1.52, -0.46);
  for (let i = 0; i < 16; i++) { const y = rnd(i * 3.3) * 1.2, x = i % 2 ? 0.7 + rnd(i) * 0.75 : -1.25 + rnd(i) * 0.8; b(i, 0.2 + rnd(i * 7) * 0.2, 0.14 + rnd(i * 5) * 0.12, 0.1, x, y, (x < -0.8 ? -0.11 : -0.2) + rnd(i * 2) * 0.03); }
  b(2, 1.7, 0.62, 0.42, 0.15, 0, -0.05); b(3, 0.5, 0.44, 0.4, 1.1, 0, -0.02); b(1, 2.7, 0.2, 0.62, 0, 0, 0.26); q.lid('water', 2.6, 0.52, 0, 0.205, 0.26); q.box(0x8d8077, 2.95, 0.06, 0.9, 0, 0, 0.36); q.lid('water', 2.8, 0.3, 0, 0.066, 0.66);
  // what runs down the stone: strips of it, wet rock between them
  for (const [w, h, x, y, z, n] of [[0.86, 0.9, 0.18, 0.62, -0.205, 13], [0.36, 0.66, -0.6, 0.6, -0.175, 5], [1.6, 0.42, 0.15, 0.2, 0.175, 22], [0.4, 0.24, 1.1, 0.2, 0.195, 5], [2.5, 0.14, 0, 0.06, 0.585, 30]]) for (let i = 0; i < n; i++) { const k = rnd(i * 2.9 + w), t = rnd(i * 5.1 + h); q.box(['frit', 0xb9ced4, 0x9fb8c0][Math.floor(k * 3)], w / n * (0.45 + 0.6 * t), h * (0.8 + 0.2 * k), 0.012 + 0.012 * t, x - w / 2 + (i + 0.5) * w / n, y + h * 0.2 * (1 - k) * (i % 3 ? 0 : 1), z); }
  for (let i = 0; i < 26; i++) q.ball('frit', 0.025 + 0.03 * rnd(i), -0.6 + rnd(i * 3.3) * 1.5, i % 2 ? 0.63 : 0.22, i % 2 ? -0.13 + rnd(i) * 0.1 : 0.25 + rnd(i) * 0.12, 1, 0.5, 1, 4); return q; // (foam)
}
const fallWater = (j) => {
  const run = (x0, x1, n, y0, z0, y1, z1) => { for (let i = 0; i < n; i++) { const x = x0 + (i + 0.3 + 0.4 * rnd(i * 3.7 + x0)) * (x1 - x0) / n; j.arc([x, y0, z0], [x + (rnd(i) - 0.5) * 0.05, y1, z1], 0.012, 0.007); } };
  run(-0.28, 0.6, 15, 1.52, -0.21, 0.62, -0.13); run(-0.8, -0.42, 5, 1.28, -0.18, 0.4, -0.06); run(-0.66, 0.96, 20, 0.62, 0.16, 0.21, 0.3); run(0.9, 1.3, 5, 0.44, 0.18, 0.21, 0.3); run(-1.25, 1.25, 22, 0.2, 0.57, 0.07, 0.66);
};
/** A way through under water beside the McGraw-Hill Building: a tunnel of clear plastic, water over it and down both its sides. +z: 49th Street's side. */
function tunnel() {
  const q = new Skin(), w = 1.7, d = 0.9, h = 1.15; for (const s of [-1, 1]) { q.box(0x6f6b64, 0.42, h, d, s * (w / 2 - 0.21), 0, 0); q.box(0x8a857c, 0.46, 0.08, d + 0.1, s * (w / 2 - 0.21), h, 0); q.box(0x55524c, 0.5, 0.12, d + 0.3, s * (w / 2 - 0.25), 0, 0); }
  const n = 8, r = 0.43; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, l = [[Math.cos(a) * r, 0.45 + Math.sin(a) * r, d / 2], [Math.cos(a) * r, 0.45 + Math.sin(a) * r, -d / 2], [Math.cos(b) * r, 0.45 + Math.sin(b) * r, -d / 2], [Math.cos(b) * r, 0.45 + Math.sin(b) * r, d / 2]]; q.add(0xa9c6cc, quads([l, [...l].reverse()])); }
  q.box(0x6f6b64, w - 0.8, 0.12, d, 0, h - 0.12, 0); q.lid('water', w - 0.86, d - 0.1, 0, h + 0.002, 0); return q;
}
const tunnelWater = (j) => { for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const x = -0.41 + i * 0.82 / 25; j.arc([x, 1.15, s * 0.44], [x, Math.abs(x) > 0.3 ? 0.12 : 0.8, s * (0.56 + 0.07 * rnd(i))], 0.02, 0.0045); } };

export function buildPlazas(c) {
  const { lite, inRingBox, tree } = c, Q = parkQuarter(c), prop = props(c), jets = parkJets(c), world = c.world;
  const at = (u, v) => { const [x, z] = onGrid(u, v); return frame(x, z, GRID); }, stand = (kind, [x, z], r = 0) => { if (!inRingBox(x, z)) prop(kind, x, z, r); };
  const put = (id, name, F, u, v, box, S, o = {}) => { const [x, z] = F(u, v); return Q.put(id, x, z, GRID + (o.turn || 0), box, S, { one: true, name, ...o }); }, small = (S, F, u, v, reach) => Q.small(S, ...F(u, v), GRID, reach);
  const table = (F, u, v, k) => { stand('table', F(u, v), rnd(k)); const n = 2 + Math.floor(rnd(k + 0.4) * 2); for (let i = 0; i < n; i++) { const a = GRID + rnd(k + 0.7) * 6 + i * Math.PI * 2 / n, [x, z] = F(u, v); stand('chair', [x + Math.sin(a) * 0.29, z + Math.cos(a) * 0.29], a + Math.PI); } };

  // ---- the Museum of Modern Art's garden (Philip Johnson, 1953): grey marble, two pools, birches; the wall to 54th Street. u: east, v: down town ----
  {
    const F = at(93.25, -49.1), S = new Skin(), w = 10.2, d = 4.7; S.lid(GREY, w, d, 0, 0.034, 0); for (let i = 1; i < 9; i++) S.lid(0x9c9b97, 0.025, d, -w / 2 + i * w / 9, 0.046, 0); for (let i = 1; i < 5; i++) S.lid(0x9c9b97, w, 0.025, 0, 0.046, -d / 2 + i * d / 5);
    for (const [x0, x1, z0, z1] of [[-3.25, 1.15, -1.1, -0.42], [1.65, 4.85, 0, 0.85]]) { const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, a = x1 - x0, b = z1 - z0; S.lid('water', a, b, X, 0.06, Z); for (const s of [-1, 1]) S.box(0xcfcdc8, a + 0.12, 0.05, 0.06, X, 0.034, Z + s * (b / 2 + 0.03)).box(0xcfcdc8, 0.06, 0.05, b, X + s * (a / 2 + 0.03), 0.034, Z); S.box(GREY, 0.62, 0.04, b + 0.2, X - a * 0.18, 0.05, Z); }
    for (const [x, z, a, b] of [[-1.2, 0.5, 2.6, 0.7], [3.2, -1.3, 2.2, 0.7], [-4.3, -0.7, 0.8, 1.6]]) { S.lid(0x4a3a2a, a, b, x, 0.058, z); for (let i = 0, n = Math.round(a * b * 9); i < n; i++) S.ball(LEAF[i % 4], 0.1 + 0.07 * rnd(i), x + (rnd(i * 3.1) - 0.5) * (a - 0.2), 0.09, z + (rnd(i * 5.3) - 0.5) * (b - 0.2), 1, 0.7, 1, 5); }
    Q.ground(S, F.x, F.z, GRID);
    for (const [u, l] of [[-3.9, 2.4], [-1.4, 2.4], [2.0, 2.4], [4.4, 1.2]]) small(slabs(l), F, u, -2.2, l / 2); { const g = new Skin(); for (let i = 0; i < 9; i++) g.box('iron', 0.02, 0.8, 0.02, -0.4 + i * 0.1, 0, 0); for (const y of [0.05, 0.42, 0.78]) g.box('iron', 0.84, 0.03, 0.03, 0, y, 0); small(g, F, 0.28, -2.2, 0.45); }
    for (const [u, v, h] of [[-1.9, 0.5, 0.62], [-0.6, 0.6, 0.7], [2.6, -1.35, 0.66], [3.8, -1.2, 0.58], [-4.3, -0.4, 0.55]]) { const [x, z] = F(u, v); tree(x, z, h, 'ornamental'); }
    for (let i = 0; i < (lite ? 4 : 11); i++) table(F, -4.4 + rnd(i * 3.7) * 9, 1.35 + rnd(i * 5.1) * 0.75, 300 + i);
    const art = (id, name, u, v, box, S2, power, tint, turn = 0) => put(id, name, F, u, v, box, S2, { land: null, turn, soft: true, tint, hp: 10, uproot: { label: 'STEEL', power } });
    art('broken_obelisk', 'Broken Obelisk', 1.4, 1.4, [0.75, 0.75, 1.6], obelisk(), 0.9, 0x7a4a34); art('calder_stabile', 'Calder stabile', -2.6, 1.5, [1, 0.8, 1.1], stabile(), 0.8, 0x1c1c1e, 0.5); art('guimard_gate', 'Metro entrance', 4.5, -1.2, [1, 1.6, 0.9], metro(), 0.7, 0x4a6b4c, Math.PI);
    { const [x, z] = onGrid(87.95, -49.15); Q.hang('moma', portico(), GRID, { x, z, cast: true }); } { const [x, z] = onGrid(72.4, -39.3); Q.hang('moma', fifty3rd(), GRID, { x, z }); }
  }

  // ---- Greenacre Park, 51st Street: honey locusts, chairs, a trellis along the west side, ivy on the neighbours' walls ----
  {
    const F = at(258.9, -10.85), S = new Skin(); S.lid(0x7f6a5c, 3.5, 6.6, 0, 0.034, 0.25); for (let i = 1; i < 8; i++) S.lid(0x6c594d, 3.5, 0.03, 0, 0.046, -3 + i * 0.82); Q.ground(S, F.x, F.z, GRID);
    const b = put('greenacre_park', 'Greenacre Park', F, 0.1, -2.35, [2.9, 1.5, 1.7], fall(), { tint: BROWN[0], hp: 18 }); if (b) jets.of(b, ...F(0.1, -2.35), fallWater, GRID);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const h = new Skin(), l = 0.9; for (let k = 0; k < 22; k++) h.ball(LEAF[(k + i) % 4], 0.09 + 0.07 * rnd(k + i), (rnd(k * 1.7 + i) - 0.5) * 0.12, 0.12 + rnd(k * 3.1 + i) * 0.7, -l / 2 + rnd(k * 2.3 + i) * l, 0.6, 1, 1, 5); h.box(0x6d5a4e, 0.2, 0.14, l, 0, 0, 0); small(h, F, s * 1.66, -1.4 + i * 0.95, 0.5); }
    { const p = new Skin(); pergola(p, [0, -1.5], [0, 1.5], 0.7, 0.8, { post: 0x4a3b32, wood: 0x4a3b32, thick: 0.06, step: 0.5 }); small(p, F, -1.1, 0.4, 1.4); }
    for (let i = 0; i < (lite ? 4 : 10); i++) table(F, -0.5 + rnd(i * 4.1) * 1.7, -1.1 + i * 0.36, 340 + i); for (const u of [-1.2, 1.2]) stand('planter', F(u, 3.2));
  }

  // ---- McGraw-Hill Park, between 48th and 49th Streets ----
  { const F = at(20.35, 36.75), b = put('mcgraw_hill_waterfall', 'McGraw-Hill Waterfall', F, 0, 0, [1.7, 1.1, 1.2], tunnel(), { tint: 0x6f6b64, hp: 14 }); if (b) jets.of(b, F.x, F.z, tunnelWater, GRID); for (const v of [-2.4, 2.2]) for (const u of [-0.5, 0.45]) table(F, u, v, 380 + v * 3 + u); }

  // ---- the pools of Sixth Avenue, before the towers of 1959 and 1971: rows of jets, till something lands among them ----
  const pool = (u, v, list, h) => { const F = at(u, v), o = { destroyed: false }; if (inRingBox(F.x, F.z)) return; jets.of(o, F.x, F.z, (j) => { for (const [a, b] of list) j.up(a, b, 0.05, h * (0.8 + 0.4 * rnd(b * 3 + a)), 0.015); }, GRID); world?.fellHooks?.push((x, z, r) => { if (Math.hypot(x - F.x, z - F.z) < r + 1.8) o.destroyed = true; }); };
  pool(48.95, 3.4, Array.from({ length: 8 }, (_, i) => [0, -2.9 + i * 0.83]), 0.62); pool(49.1, 18.05, Array.from({ length: 10 }, (_, i) => [i % 2 ? 1.2 : -1.2, -2.6 + (i >> 1) * 1.3]), 0.8);

  jets.build(c.scene, c.animators); return Q.done();
}
