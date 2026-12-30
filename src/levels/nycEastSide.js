// The East River's side of Midtown on the ground nycParkGround.js lays: the sculptures of the United Nations' garden, Franklin D.
// Roosevelt Four Freedoms Park at the point of Roosevelt Island (Louis Kahn, 1974; built 2012), the gantries of Long Island City;
// and the sculptures that stand alone in the streets of Midtown. Statues of people stand on the wants list, not here. Places:
// OpenStreetMap contributors, ODbL 1.0, and the city's list of its monuments (NYC Open Data 6rrm-vxj9).
import * as THREE from 'three';
import { Skin, parkQuarter, GRID, rnd, world } from './nycKit.js';
import { quads } from './museumCampus.js';
import { props, mounds } from './nycParkGround.js';
import { TAU, frame, hip, ngon, cone, basin, balustrade, plinth, beast } from './nycParkKit.js';

const BRONZE = 0x5a4a36, GRANITE = 0xc9c4b8, GREY = 0x9a938a, STEEL = 'chrome', WEST = GRID - Math.PI / 2, LIFT = { label: 'BRONZE', power: 0.8 };
/** A tube along points, r thick. */
const tube = (S, c, pts, r, n = 24, k = 7, closed = false) => S.add(c, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), n, r, k, closed));
/** A flat shape stood up: [x, y] outline (and holes), d thick, facing z. */
const slabOf = (S, c, pts, d, x = 0, y = 0, z = 0, ry = 0, holes = []) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -d / 2); const i = g.index ? g : (() => { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, k) => k)); return g; })(); S.add(c, i, x, y, z, ry); return S; };

/** Single Form (Barbara Hepworth, 1964): 6.4 m of bronze like a worn leaf, a round opening near its top. */
function singleForm() {
  const S = new Skin(), h = 1.62, O = [[-0.2, 0], [0.24, 0], [0.4, 0.4], [0.47, 0.8], [0.44, 1.15], [0.32, 1.42], [0.1, 1.58], [-0.14, h], [-0.34, 1.5], [-0.45, 1.24], [-0.44, 0.9], [-0.34, 0.45]], c = [0.0, 1.22], H = ngon(14, 0.15).map(([a, b]) => [c[0] + a, c[1] + b]);
  S.cyl(GREY, 0.55, 0.6, 0.18, 16, 0, 0, 0); slabOf(S, 0x57564a, O, 0.16, 0, 0.18, 0, 0, [H]); S.add(0x8a7a50, new THREE.TorusGeometry(0.15, 0.022, 5, 16), c[0], c[1] + 0.18, 0.075); S.add(0x8a7a50, new THREE.TorusGeometry(0.15, 0.022, 5, 16), c[0], c[1] + 0.18, -0.075); return S;
}
/** Sphere Within Sphere (Arnaldo Pomodoro, 1996): a ball of polished bronze, split, and the works of another in the cracks. */
function sphereInSphere() {
  const S = new Skin(), R = 0.44, y = R + 0.12, B = 'gold', P = (r, p0, pl, t0, tl, c, n = 12) => S.add(c, new THREE.SphereGeometry(r, n, 8, p0, pl, t0, tl), 0, y, 0);
  S.cyl(GREY, 0.42, 0.46, 0.12, 18, 0, 0, 0); S.ball(BRONZE, R * 0.84, 0, y, 0, 1, 1, 1, 14); P(R, 0.35, 2.3, 0.2, 2.75, B); P(R, 3.0, 1.35, 0.3, 1.1, B, 8); P(R, 3.05, 1.5, 1.62, 1.2, B, 8); P(R, 4.75, 1.6, 0.45, 2.2, B, 9);
  for (let i = 0; i < 26; i++) { const a = [2.82, 4.6, 6.36][i % 3], t = 0.5 + rnd(i) * 2.1; S.box(i % 2 ? 0x8a6a34 : 0x3d3226, 0.03, 0.03 + 0.05 * rnd(i * 3), 0.1, -Math.cos(a) * Math.sin(t) * R * 0.9, y + Math.cos(t) * R * 0.9, Math.sin(a) * Math.sin(t) * R * 0.9, -a); }
  S.add(0x3d3226, new THREE.CylinderGeometry(R * 0.93, R * 0.93, 0.03, 20, 1, true), 0, y - 0.05, 0, 0.4, 0.25); return S;
}
/** Non-Violence (Carl Fredrik Reuterswärd, 1985): a revolver, its barrel tied in a knot. */
function knottedGun() {
  const S = new Skin(), c = 0x3f3d38, y = 0.62; S.box(GREY, 1.5, 0.16, 0.7, 0, 0, 0); S.limb(c, [-0.42, 0.2, 0], [-0.24, y, 0], 0.13, 0.1, 8); S.box(c, 0.5, 0.2, 0.14, -0.02, y - 0.06, 0); S.add(c, new THREE.CylinderGeometry(0.15, 0.15, 0.26, 12), 0.02, y + 0.04, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.limb(0x2b2a27, [-0.1, y + 0.04 + Math.sin(a) * 0.14, Math.cos(a) * 0.14], [0.14, y + 0.04 + Math.sin(a) * 0.14, Math.cos(a) * 0.14], 0.03, 0.03, 5); }
  S.limb(c, [-0.3, y + 0.12, 0], [-0.4, y + 0.24, 0], 0.03, 0.04, 5); S.add(c, new THREE.TorusGeometry(0.09, 0.016, 5, 10, Math.PI * 1.2), -0.12, y - 0.1, 0, 0, 0, Math.PI);
  tube(S, c, [[0.12, y + 0.08, 0], [0.3, y + 0.08, 0], [0.42, y + 0.2, 0.09], [0.36, y + 0.36, 0.03], [0.22, y + 0.3, -0.09], [0.3, y + 0.14, -0.1], [0.46, y + 0.16, 0], [0.5, y + 0.34, 0.03], [0.42, y + 0.52, 0], [0.36, y + 0.62, 0]], 0.052, 36, 8); S.limb(0x1d1c1a, [0.36, y + 0.615, 0], [0.352, y + 0.63, 0], 0.056, 0.056, 8); return S;
}
/** The Japanese Peace Bell (1954): cast of the coins of sixty nations, in a shrine of cypress. */
function peaceBell() {
  const S = new Skin(), w = 0x8a5a3c; S.box(GREY, 1.7, 0.14, 1.7, 0, 0, 0).box(0xb9b3a4, 1.4, 0.06, 1.4, 0, 0.14, 0); for (const u of [-0.46, 0.46]) for (const v of [-0.46, 0.46]) S.cyl(w, 0.04, 0.045, 0.86, 8, u, 0.2, v, true); for (const y of [0.92, 1.04]) for (const s of [-1, 1]) { S.box(w, 1.16, 0.05, 0.06, 0, y, s * 0.46); S.box(w, 0.06, 0.05, 1.16, s * 0.46, y, 0); }
  hip(S, 'copper', 1.0, 1.0, 0.4, 0, 1.08, 0, 0, { eave: 0.32, flat: 0.1 }); hip(S, 'copper', 0.2, 0.2, 0.2, 0, 1.46, 0, 0, { eave: 0.06 }); S.limb(w, [-0.5, 0.96, 0], [0.5, 0.96, 0], 0.035, 0.035, 6); S.cyl(0x55624f, 0.1, 0.16, 0.34, 12, 0, 0.5, 0, true); S.ball(0x55624f, 0.1, 0, 0.84, 0, 1, 0.6, 1, 10); S.limb(0xb08d5a, [0.34, 0.6, 0.1], [0.34, 0.6, -0.4], 0.03, 0.03, 6); return S;
}
/** The Ark of Return (Rodney Leon, 2015): a vessel of white marble, folded in triangles, open at both ends. */
function ark() {
  const S = new Skin(), W = 0xe9e6de, w = 1.1, l = 1.6, h = 1.05, F = []; S.box(0x4a4a4a, 2.4, 0.06, 2.0, 0, 0, 0);
  for (const s of [-1, 1]) { const A = [-l, 0.06, s * w * 0.35], B = [l, 0.06, s * w * 0.35], C = [0, 0.06, s * w], D = [-l * 0.8, h, s * w * 0.28], E = [l * 0.8, h, s * w * 0.28], G = [0, h * 0.86, s * w * 0.16]; for (const t of [[A, C, D], [C, G, D], [C, E, G], [C, B, E]]) { F.push(t, [...t].reverse()); } }
  S.add(W, quads(F)); for (const s of [-1, 1]) S.limb(W, [-l * 0.8, h, s * w * 0.28], [l * 0.8, h, s * w * 0.28], 0.03, 0.03, 4); S.lid('water', 0.9, 0.34, 0, 0.075, 0); return S;
}
/** Peace Form One (Daniel Larue Johnson, 1980): fifty feet of stainless steel on a base of bronze, for Ralph Bunche. */
function peaceForm() { const S = new Skin(); S.cyl(0x6f6a5e, 0.75, 0.85, 0.12, 5, 0, 0, 0); S.cyl(BRONZE, 0.42, 0.55, 0.2, 5, 0, 0.12, 0); for (let i = 0; i < 9; i++) S.cyl(i % 2 ? 'steel' : STEEL, 0.17 - i * 0.012, 0.18 - i * 0.012, 0.3, 4, 0, 0.32 + i * 0.3, 0); S.cyl(STEEL, 0.0, 0.07, 0.2, 4, 0, 3.02, 0); return S; }
/** The memorial to Raoul Wallenberg (Gustav Kraitz, 1998): five columns of black diabase, on one of them a ball of blue. */
function wallenberg() { const S = new Skin(); S.box(0x8a857a, 1.7, 0.06, 1.7, 0, 0, 0); [[0.5, 0.45, 0.9, 0], [-0.45, 0.5, 1.04, 1], [0.05, -0.05, 0.84, 0], [-0.5, -0.4, 1.04, 0], [0.45, -0.5, 1.1, 0]].forEach(([x, z, h, b], i) => { S.box(i % 2 ? 0x2a2a2c : 0x343437, 0.24, h, 0.24, x, 0.06, z, i * 0.4); if (b) S.ball(0x2456a8, 0.15, x, h + 0.2, z, 1, 1, 1, 12); }); return S; }
/** An armillary sphere of bronze on a round pedestal. */
function armillary() { const S = new Skin(); S.cyl(GRANITE, 0.16, 0.22, 0.08, 10, 0, 0, 0).cyl(GRANITE, 0.1, 0.13, 0.42, 10, 0, 0.08, 0, true).cyl(GRANITE, 0.17, 0.11, 0.06, 10, 0, 0.5, 0); for (const [ry, rx] of [[0, 0], [Math.PI / 2, 0], [0.4, Math.PI / 2], [0.4, 1.15]]) S.add('gold', new THREE.TorusGeometry(0.2, 0.012, 4, 22), 0, 0.78, 0, ry, rx); S.limb('gold', [-0.2, 0.62, 0], [0.22, 0.96, 0], 0.008, 0.008, 4); return S; }
/** East River Roundabout (Alice Aycock, 1995): a spiral of aluminium round the bare frame of an old transfer station's roof. */
function roundaboutSpiral() {
  const S = new Skin(), w = 3.4, d = 2.3, h = 1.7; for (const u of [-1, -0.33, 0.33, 1]) for (const v of [-1, 1]) S.box(0x7d8884, 0.09, h, 0.09, u * w / 2, 0, v * d / 2); for (const y of [h, h + 0.5]) { for (const v of [-1, 1]) S.box(0x7d8884, w, 0.08, 0.06, 0, y, v * d / 2); for (const u of [-1, -0.33, 0.33, 1]) S.box(0x7d8884, 0.06, 0.06, d, u * w / 2, y, 0); } for (let i = 0; i < 9; i++) for (const v of [-1, 1]) S.limb(0x7d8884, [-w / 2 + i * w / 9, h + (i % 2) * 0.5, v * d / 2], [-w / 2 + (i + 1) * w / 9, h + ((i + 1) % 2) * 0.5, v * d / 2], 0.02, 0.02, 4);
  const q = [], n = 64; for (let i = 0; i < n; i++) { const P = (k, s) => { const t = k / n, a = t * TAU * 3.2, r = 0.95 - 0.55 * t; return [Math.cos(a) * r + (s ? Math.cos(a) * 0.22 : 0), h + 0.25 + t * 1.75 + (s ? 0.05 : 0), Math.sin(a) * r + (s ? Math.sin(a) * 0.22 : 0)]; }, f = [P(i, 0), P(i, 1), P(i + 1, 1), P(i + 1, 0)]; q.push(f, [...f].reverse()); } S.add(STEEL, quads(q)); S.cyl(STEEL, 0.02, 0.03, 2.4, 6, 0, h + 0.2, 0, true); return S;
}
/** HOPE (Robert Indiana, 2008): four letters, two on two, the O leaning; red before, green and blue within. */
function hope() {
  const S = new Skin(), R = 0xc8202c, B = 0x1f4f9e, d = 0.3, f = (pts, x, y, r = 0, holes = []) => { const T = new Skin(); slabOf(T, B, pts, d, 0, 0, 0, 0, holes); slabOf(T, R, pts, 0.02, 0, 0, d / 2 + 0.01, 0, holes); slabOf(T, R, pts, 0.02, 0, 0, -d / 2 - 0.01, 0, holes); for (const g of T.list) { g.rotateZ(r); g.translate(x, y, 0); S.list.push(g); } }, h = 0.46;
  const H = [[-0.2, 0], [-0.07, 0], [-0.07, 0.17], [0.07, 0.17], [0.07, 0], [0.2, 0], [0.2, h], [0.07, h], [0.07, 0.29], [-0.07, 0.29], [-0.07, h], [-0.2, h]], P = [[-0.2, 0], [-0.06, 0], [-0.06, 0.15], [0.1, 0.15], [0.2, 0.24], [0.2, 0.38], [0.1, h], [-0.2, h]], E = [[-0.2, 0], [0.2, 0], [0.2, 0.12], [-0.06, 0.12], [-0.06, 0.18], [0.13, 0.18], [0.13, 0.29], [-0.06, 0.29], [-0.06, 0.35], [0.2, 0.35], [0.2, h], [-0.2, h]], O = ngon(16, 0.23).map(([a, b]) => [a * 0.94, b]), I = ngon(12, 0.1).map(([a, b]) => [a * 0.6, b * 1.25]);
  S.box(GREY, 1.0, 0.1, 0.5, 0, 0, 0); f(P, -0.22, 0.1, 0, [[[-0.05, 0.24], [0.06, 0.24], [0.06, 0.36], [-0.05, 0.36]]]); f(E, 0.22, 0.1); f(H, -0.22, 0.57); f(O, 0.23, 0.8, -0.35, [I]); return S;
}
/** The red 9 of 9 West 57th Street (Ivan Chermayeff, 1972): of steel, three metres high. */
function nine() { const S = new Skin(), R = 0xc4231f, d = 0.3, f = (g, x, y) => { const n = g.attributes.position.count; if (!g.index) g.setIndex(Array.from({ length: n }, (_, k) => k)); S.add(R, g, x, y, 0); }; const o = new THREE.Shape(); o.absarc(0, 0, 0.36, 0, TAU); const i = new THREE.Path(); i.absarc(0, 0, 0.19, 0, TAU); o.holes.push(i); f(new THREE.ExtrudeGeometry(o, { depth: d, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -d / 2), 0, 0.72); const t = new THREE.Shape(); t.moveTo(0.36, 0.74); t.quadraticCurveTo(0.37, 0.2, -0.12, 0); t.lineTo(-0.2, 0.14); t.quadraticCurveTo(0.12, 0.3, 0.17, 0.66); t.closePath(); f(new THREE.ExtrudeGeometry(t, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2), 0, 0); return S; }
/** The needle that threads a button, on the avenue of the garment trade. */
function needle() {
  const S = new Skin(); S.box(0x3a4a5a, 0.9, 0.62, 0.7, 0, 0, 0); S.wall('shops', 0.76, 0.44, 0, 0.1, 0.36, 0, { n: 2 }); S.box(0x2b3134, 1.0, 0.08, 0.8, 0, 0.62, 0); S.add(0x2f6fae, new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24), -0.05, 1.28, 0, 0.3, Math.PI / 2 - 0.2); S.add(0x2f6fae, new THREE.TorusGeometry(0.56, 0.08, 6, 24), -0.05, 1.28, 0, 0.3, -0.2); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; S.ball(0x10151a, 0.075, -0.05 + Math.cos(a) * 0.19 * Math.cos(0.3), 1.28 + Math.sin(a) * 0.19, 0.075 - Math.cos(a) * 0.19 * Math.sin(0.3), 1, 1, 0.6, 7); }
  S.limb(STEEL, [-0.62, 0.7, 0.42], [0.62, 2.6, -0.42], 0.012, 0.045, 7); S.add(STEEL, new THREE.TorusGeometry(0.07, 0.02, 4, 10), 0.64, 2.64, -0.43, 0, 0, -0.57, 0.6, 1.4, 1); tube(S, 0xe8b23a, [[0.64, 2.64, -0.43], [0.95, 2.2, -0.2], [0.6, 1.7, 0.2], [0.05, 1.36, 0.12], [-0.4, 1.1, -0.1], [-0.7, 0.75, 0.1]], 0.014, 24, 4); return S;
}
/** A gantry of the car floats (1925): two towers of black steel, the lifting works between them, LONG ISLAND over the water. */
function gantry(word) {
  const S = new Skin(), c = 0x24282b, W = 2.1, h = 2.5;
  for (const s of [-1, 1]) {
    const x = s * W; for (const u of [-0.42, 0.42]) for (const v of [-0.34, 0.34]) S.box(c, 0.09, h, 0.09, x + u, 0, v); for (let k = 0; k < 4; k++) { const y = k * h / 4, t = h / 4; for (const v of [-0.34, 0.34]) { S.limb(c, [x - 0.42, y, v], [x + 0.42, y + t, v], 0.018, 0.018, 4); S.limb(c, [x + 0.42, y, v], [x - 0.42, y + t, v], 0.018, 0.018, 4); S.box(c, 0.9, 0.05, 0.05, x, y + t - 0.03, v); } for (const u of [-0.42, 0.42]) { S.limb(c, [x + u, y, -0.34], [x + u, y + t, 0.34], 0.018, 0.018, 4); S.box(c, 0.05, 0.05, 0.7, x + u, y + t - 0.03, 0); } }
    for (const v of [-0.12, 0.12]) S.add(0x3a3f42, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), x, h + 0.16, v, 0, Math.PI / 2); S.box(0x54483c, 0.36, 0.5, 0.36, x, 0.5, 0);
  }
  for (const v of [-0.34, 0.34]) { S.box(c, W * 2 + 1, 0.12, 0.08, 0, h, v).box(c, W * 2 + 1, 0.08, 0.08, 0, h + 0.62, v); for (let i = 0; i < 12; i++) S.limb(c, [-W - 0.5 + i * (W * 2 + 1) / 12, h + (i % 2) * 0.62, v], [-W - 0.5 + (i + 1) * (W * 2 + 1) / 12, h + ((i + 1) % 2) * 0.62, v], 0.022, 0.022, 4); } S.box(0x5a4b3c, W * 2 + 0.9, 0.05, 0.66, 0, h + 0.08, 0);
  const g = [[-1.9, h + 0.16], [1.9, h + 0.16], [1.9, h + 0.62], [0, h + 1.12], [-1.9, h + 0.62]]; slabOf(S, c, g, 0.05, 0, 0, 0.4); S.sign(word, 'dark', 0.36, 0, h + 0.38, 0.435, 0, { w: 3.3 }); S.rail(c, [-W - 0.5, -0.36], [W + 0.5, -0.36], h + 0.12, 0.3, 0.2, { t: 0.014 }); return S;
}

export function buildEastSide(c) {
  const { lite, inRingBox } = c, Q = parkQuarter(c), prop = props(c);
  const put = (id, name, x, z, r, box, S, o = {}) => Q.put(id, x, z, r, box, S, { one: true, name, ...o }), small = (S, x, z, r = 0, reach = 0.4) => { if (!inRingBox(x, z, reach, reach)) Q.small(S, x, z, r, reach); };
  const art = (id, name, x, z, r, box, S, o = {}) => put(id, name, x, z, r, box, S, { soft: true, hp: 12, tint: BRONZE, uproot: LIFT, ...o });
  /** The nearest place to (x, z) that keeps out of the lanes and of the houses by k. */
  const spot = (x, z, k) => { for (let i = 0; i < 1100; i++) { const a = i * 2.39996, r = 0.34 * Math.sqrt(i), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (c.onRoad(X, Z, k - 1.2) || c.isWater(X, Z) || inRingBox(X, Z)) continue; let hit = false; c.grid.forEachNear(X, Z, 14, (b) => { if (hit || b.destroyed) return; const o = b.obb, dx = X - b.x, dz = Z - b.z, u = o ? Math.abs(dx * o.c - dz * o.s) - o.hw : Math.abs(dx) - b.w / 2, v = o ? Math.abs(dx * o.s + dz * o.c) - o.hd : Math.abs(dz) - b.d / 2; if (u < k && v < k) hit = true; }); if (!hit) return [X, Z]; } return null; };
  const street = (id, name, x, z, r, box, S, o) => { const p = spot(x, z, (o && o.k) || Math.min(box[0], box[1]) / 2); if (p) art(id, name, ...p, r, box, S, o); else for (const g of S.list) g.dispose(); };

  // ---- the United Nations ----
  put('single_form', 'Single Form', 241.5, 272.2, WEST, [1, 0.5, 1.9], singleForm(), { tint: BRONZE, hp: 20, soft: true, onWater: true, uproot: LIFT });
  art('sphere_within_sphere', 'Sphere Within Sphere', 261, 236, 0.6, [0.9, 0.9, 1], sphereInSphere()); art('non_violence', 'Non-Violence', 260, 240, -0.9, [1.4, 0.6, 1.2], knottedGun()); art('japanese_peace_bell', 'Japanese Peace Bell', 257.8, 268.2, GRID, [1.6, 1.6, 1.7], peaceBell(), { uproot: undefined, tint: 0x8a5a3c });
  art('ark_of_return', 'The Ark of Return', 272, 245, GRID, [2.4, 1.6, 1.1], ark(), { uproot: undefined, tint: 0xe9e6de }); street('peace_form_one', 'Peace Form One', 226.2, 266.5, GRID, [1.2, 1.2, 3.2], peaceForm(), { tint: 0xb4bbc0 }); street('raoul_wallenberg', 'Raoul Wallenberg Monument', 258.8, 215.2, GRID, [1.4, 1.4, 1.2], wallenberg(), { uproot: undefined, tint: 0x2a2a2c });
  { const S = new Skin(), y = plinth(S, 0xb9b3a4, 1.7, 1.1, 0.5, '', { step: 0.1 }); put('good_defeats_evil', 'Good Defeats Evil', 271, 220, WEST, [1.8, 1.2, y], S, { tint: 0xb9b3a4, soft: true, hp: 10 }); }
  { const S = new Skin(), n = 9; for (let i = 0; i < n; i++) { const a = (-0.5 + (i + 0.5) / n) * 0.7, x = Math.sin(a) * 4.4, z = (1 - Math.cos(a)) * 4.4; S.box(0xb0aba0, 0.36, 1.1, 0.16, x, 0, z, -a); } for (let i = 0; i < 7; i++) S.box(0xa49f94, 0.5, 0.12 * (i + 1), 0.17, 1.75, 0, 0.9 - i * 0.17); S.sign('THEY SHALL BEAT THEIR SWORDS', 'stone', 0.1, 0, 0.72, 0.155, 0, { w: 1.6 }).sign('INTO PLOWSHARES', 'stone', 0.1, 0, 0.58, 0.13, 0, { w: 0.95 }); const p = spot(227.2, 262.6, 1); if (p) put('isaiah_wall', 'The Isaiah Wall', ...p, GRID, [3.2, 0.8, 1.1], S, { tint: 0xb0aba0, hp: 14 }); }

  // ---- Four Freedoms Park ----
  {
    const F = frame(365.65, 261.1, -0.633), r = F.r, B = (S, u, v, w, d, h) => { S.box(GRANITE, w, h, d, u, 0, v); };
    { const S = new Skin(); S.lid('paving', 4.5, 4.7, 0, 0.052, 0.1); for (const [u, v, w, d] of [[0, 2.55, 4.9, 0.3], [-2.4, 0.1, 0.2, 5], [2.4, 0.1, 0.2, 5]]) S.box(GRANITE, w, 0.13, d, u, 0, v); Q.ground(S, F.x, F.z, r); }
    for (const s of [-1, 1]) { // twenty-eight blocks of granite, 36 tons each, an inch between them
      const S = new Skin(), N = new Skin(); for (let i = 0; i < 11; i++) B(S, 0, -2.3 + i * 0.46, 0.43, 0.43, 0.88); const [x, z] = F(s * 2.02, 0.1); put('four_freedoms_room_' + (s + 1), 'Four Freedoms Park', x, z, r, [0.45, 5.0, 0.88], S, { tint: GRANITE, hp: 40 });
      for (let i = 0; i < 3; i++) B(N, (i - 1) * 0.46, 0, 0.43, 0.43, 0.88); const [a, b] = F(s * 1.33, -2.2); put('four_freedoms_north_' + (s + 1), 'Four Freedoms Park', a, b, r, [1.36, 0.45, 0.88], N, { tint: GRANITE, hp: 20 });
    }
    { const S = new Skin(); S.box(GRANITE, 1.3, 1.1, 0.22, 0, 0, 0.2); for (const s of [-1, 1]) S.box(GRANITE, 0.24, 1.1, 0.42, s * 0.53, 0, -0.1); S.box(GRANITE, 1.3, 0.18, 0.42, 0, 0.98, -0.1); S.box(GRANITE, 0.86, 0.3, 0.4, 0, 0, -0.1); ['WE LOOK FORWARD TO A WORLD', 'FOUNDED UPON FOUR ESSENTIAL', 'HUMAN FREEDOMS'].forEach((t, i) => S.sign(t, 'stone', 0.075, 0, 0.82 - i * 0.12, 0.315, 0, { w: 1.1 })); const [x, z] = F(0, -2.95); put('four_freedoms_niche', 'Franklin D. Roosevelt Four Freedoms Park', x, z, r, [1.3, 0.7, 1.16], S, { tint: GRANITE, hp: 24 }); }
    { const S = new Skin(), n = 6; for (let i = 0; i < n; i++) S.box(GRANITE, 6.4, 0.075 * (i + 1), 0.3, 0, 0, -1.2 + i * 0.28); for (const s of [-1, 1]) S.box(GRANITE, 0.24, 0.56, 2.0, s * 3.3, 0, -0.35); const y = 0.45; S.box(GRANITE, 6.4, y, 0.6, 0, 0, 0.62); const [x, z] = F(0, -36.6);
      const bank = quads([[[-3.2, y, 0.92], [-3.2, 0.03, 5.2], [3.2, 0.03, 5.2], [3.2, y, 0.92]], [[-3.2, 0, 0.92], [-3.2, 0.03, 5.2], [-3.2, y, 0.92]], [[3.2, 0, 0.92], [3.2, y, 0.92], [3.2, 0.03, 5.2]], [[3.2, 0, 0.92], [-3.2, 0, 0.92], [-3.2, y, 0.92], [3.2, y, 0.92]]]);
      if (lite) S.add(0x5f8a3f, bank); else { bank.rotateY(r); bank.translate(x, 0, z); const P = bank.attributes.position, uv = bank.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 14, P.getZ(i) / 14); c.addBatch(bank, c.lawnMat); } // (the lawn slopes down from the top step: a bank of earth, turf like the rest)
      put('four_freedoms_stair', 'Four Freedoms Park', x, z, r, [6.6, 2.4, 0.5], S, { tint: GRANITE, soft: true, hp: 18 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const at = (t) => F(s * (3.1 + 3.6 * t), -5.6 - 27.6 * t), [x0, z0] = at(i / 18), [x1, z1] = at((i + 1) / 18), S = new Skin(), l = Math.hypot(x1 - x0, z1 - z0); S.box(GRANITE, l, 0.24, 0.16, 0, 0, 0); const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (!c.isWater(x, z)) small(S, x, z, Math.atan2(-(z1 - z0), x1 - x0), l / 2); }
  }

  // ---- Long Island City ----
  put('gantry_north', 'Gantry Plaza', 414.6, 347.2, WEST, [5.2, 0.9, 3.5], gantry('LONG ISLAND'), { tint: 0x24282b, hp: 40, one: lite }); put('gantry_south', 'Gantry Plaza', 414.6, 362.4, WEST, [5.2, 0.9, 3.5], gantry('LONG ISLAND'), { tint: 0x24282b, hp: 40, one: lite });
  { const S = new Skin(); for (const u of [-1.2, 0, 1.2]) for (const v of [-0.45, 0.45]) S.box('steel', 0.05, 0.95, 0.05, u, 0, v); S.box(0x2f5f9a, 2.9, 0.07, 1.3, 0, 0.95, 0); S.box('glasslt', 2.4, 0.5, 0.02, 0, 0.18, -0.45); S.sign('FERRY', 'blue', 0.18, 0, 1.07, 0.62, 0, { board: 0.03 }); put('long_island_city_landing', 'Ferry landing', 427, 290, WEST, [2.8, 1.3, 1.2], S, { onWater: true, soft: true, tint: 0xb4bbc0, hp: 10 }); }

  { const S = new Skin(), l = 3.9, y = (t) => 0.28 + 0.08 * Math.sin(t * Math.PI); for (let i = 0; i < 6; i++) S.add('steel', new THREE.BoxGeometry(0.62, 0.05, l / 6 + 0.03), 0, (y(i / 6) + y((i + 1) / 6)) / 2 - 0.02, l / 2 - (i + 0.5) * l / 6, 0, -Math.atan2(y(i / 6) - y((i + 1) / 6), l / 6)); for (const u of [-0.3, 0.3]) { for (let i = 0; i < 6; i++) S.limb('steel', [u, y(i / 6) + 0.28, l / 2 - i * l / 6], [u, y((i + 1) / 6) + 0.28, l / 2 - (i + 1) * l / 6], 0.018, 0.018, 4); for (let i = 0; i <= 6; i++) S.limb('steel', [u, y(i / 6), l / 2 - i * l / 6], [u, y(i / 6) + 0.28, l / 2 - i * l / 6], 0.014, 0.014, 4); } put('long_island_city_gangway', 'Ferry landing', ...world(427, 290, WEST, 0, -2.5), WEST, [0.7, 3.9, 0.55], S, { onWater: true, soft: true, tint: 0xb4bbc0, hp: 6 }); }

  // ---- alone in the streets and the little parks ----
  { const S = new Skin(), y = plinth(S, GREY, 1.0, 0.7, 0.32, '', { step: 0 }); S.lid('water', 0.8, 0.5, 0, y + 0.004, 0); beast(S, BRONZE, 'boar', 0.72, 0, y, 0, 0, { stride: 0.05 }); street('the_boar', 'Boar', 386.8, 97.4, 0.5, [1, 0.7, 1.0], S); }
  street('armillary_sphere', 'Armillary Sphere', 352.5, 139.3, 0.5, [0.5, 0.5, 1.0], armillary()); put('east_river_roundabout', 'East River Roundabout', 423.6, 50.7, GRID, [3.5, 2.4, 3.6], roundaboutSpiral(), { tint: 0xb4bbc0, hp: 30 });
  street('hope', 'HOPE', 15, -33, GRID + 0.4, [1, 0.5, 1.1], hope(), { tint: 0xc8202c }); street('the_red_nine', '9', 144.4, -55.6, GRID + Math.PI, [0.8, 0.4, 1.1], nine(), { tint: 0xc4231f }); street('needle_threading_a_button', 'Needle Threading a Button', -86, 162, WEST, [1, 0.8, 2.7], needle(), { k: 0.34, tint: 0x2f6fae });
  return Q.done();
}
