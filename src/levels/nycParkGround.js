// New York's parks as surveyed: the ground of Central Park (and of the squares, gardens and piers that are drawn the same way),
// its rocks, walls, trees, benches and lamps, from assets/levels/nyc_parks.json (tools/build_nyc_parks.py, made from
// OpenStreetMap: ODbL 1.0). Every surface is a set of polygons that overlap no other, in its own colour on one of three maps
// (turf, asphalt, stone): three draws for all of it. What stands on it is trodden flat bit by bit, or falls as one of the
// city's buildings does. Units: .2 u a metre. +X east, -Z north.
import { Q_HIGH } from '../quality.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nycGround } from './nycMaterials.js';
import { Skin, skin, rnd } from './nycKit.js';
import { quads } from './museumCampus.js';
import { beast } from './nycParkKit.js';
import { hash } from './grantPark.js';

/** Ground of the parks lies here; the streets' pavements lie over it at .041, water at .08. */
export const PARK_Y = 0.036;
const TURF = 0, TAR = 1, STONE = 2;
/** Each surface: its map, its colour on it. */
const KINDS = {
  lawn: [TURF, 0.98, 1.0, 0.92], wood: [TURF, 0.56, 0.55, 0.4], bed: [TURF, 0.5, 0.52, 0.33], meadow: [TURF, 1.0, 0.94, 0.62], turf: [TURF, 0.72, 1.12, 0.74],
  path: [TAR, 1.5, 1.46, 1.38], drive: [TAR, 1.02, 1.02, 1.05], clay: [TAR, 2.7, 1.62, 0.86], rubber: [TAR, 1.3, 1.42, 1.62], sand: [TAR, 3.5, 3.1, 2.3], dirt: [TAR, 1.95, 1.55, 1.08], court: [TAR, 0.8, 1.55, 1.2],
  hex: [STONE, 0.6, 0.59, 0.57], line: [STONE, 1.7, 1.7, 1.66], gravel: [TAR, 3.5, 3.1, 2.5], stone: [STONE, 1.02, 0.99, 0.92], brick: [STONE, 0.9, 0.5, 0.37], sett: [STONE, 0.47, 0.47, 0.49], deck: [STONE, 0.68, 0.5, 0.35], pink: [STONE, 1.04, 0.76, 0.67],
};
const UV = [1 / 14, 1 / 2, 1 / 3];
let _mats = null;
/** The park's own turf on a geometry of one's own (a bank): f(material, its map's scale, its colour). */
export const turf = () => { const [m, r, g, b] = KINDS.lawn; return { mat: mats()[m], uv: UV[m], tint: [r, g, b] }; };
function mats() {
  return _mats ||= ['lawn', 'asphalt', 'pavement'].map((k) => {
    const m = nycGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), k);
    m.name = 'NYC park ' + k; m.userData.shared = true; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -3;
    return m;
  });
}
const ring = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 100, r[i + 1] / 100]); return o; };

/** What the survey of the parks changes in the city's layout: the Lake is water, the park's drives are no streets, and the old
 *  lawns, walks and trees inside the parks give way. */
export function parksInLayout(L, J, inside) {
  L.park = J;
  const R = [...J.regions, ...(J.regionsHigh || [])].map(ring).map((p) => ({ p, x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), z0: Math.min(...p.map((q) => q[1])), z1: Math.max(...p.map((q) => q[1])) }));
  L.inParks = (x, z) => R.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && inside(x, z, r.p));
  if (J.lake?.length) L.water.push({ id: 'the_lake', kind: 'pond', natural: true, polygon: ring(J.lake[0]), holes: J.lake.slice(1).map(ring) });
  const natural = new Set(J.naturalWater || []), dry = new Set(J.dry || []);
  L.water = L.water.filter((w) => !dry.has(w.id)); for (const w of L.water) { if (natural.has(w.id)) w.natural = true; if (J.shapes?.[w.id]) w.polygon = ring(J.shapes[w.id][0]); }
  const laid = new Set(J.laidPiers || []); for (const p of L.parks) if (laid.has(p.id)) p.laid = true; // (their decks are drawn here, their sides there)
  (J.piers || []).forEach((r, i) => L.parks.push({ id: 'pier_new_' + i, name: '', kind: 'pier', surface: 'pier', polygon: ring(r), laid: true }));
  const noroad = new Set(J.noroad), narrow = new Set(J.narrow), noparks = new Set(J.noparks);
  L.roads = L.roads.filter((r) => !noroad.has(r.id)); for (const r of L.roads) if (narrow.has(r.id)) r.width = 4.5;
  for (const e of L.netRoads) if (narrow.has(e.road)) e.width = 4.5;
  L.netRoads = L.netRoads.filter((e) => !noroad.has(e.road));
  L.centralPark = L.parks.find((p) => /^central park$/i.test(p.name || '')); // (the rest of the island is drawn round it)
  L.parks = L.parks.filter((p) => !noparks.has(p.id));
  for (const q of L.paths) { const n = q.points.filter(([x, z]) => L.inParks(x, z)).length; if (n > q.points.length * 0.55) q.laid = true; } // (they are drawn with the ground: the walkers still know them)
  if (L.trees) { const n = L.trees.length; L.trees = L.trees.filter((t) => !L.inParks(t[0], t[1])); L.treesGone = n - L.trees.length; }
}

/** Points about `step` apart along a line: f(x, z, dx, dz). */
export function along(pts, step, f, from = step / 2) {
  let acc = from;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-4) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; acc < l; acc += step) f(ax + dx * acc, az + dz * acc, dx, dz);
    acc -= l;
  }
}

/** The decks of the piers in the rivers. */
export const DECK_Y = 0.8;
/** The ground itself, and the piers' decks. */
export function layParkGround(c) {
  const { L, addBatch, polygonGeom } = c, J = L.park; if (!J) return;
  const by = [[], [], []], M = mats();
  for (const [Y, S] of [[PARK_Y, J.ground], [DECK_Y, J.deck || {}]]) for (const [kind, list] of Object.entries(S)) {
    const [m, r, g, b] = KINDS[kind];
    for (const p of list) {
      const q = polygonGeom(ring(p[0]), Y, UV[m], p.slice(1).map(ring)), n = q.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b; }
      q.setAttribute('color', new THREE.BufferAttribute(a, 3)); by[m].push(q);
    }
  }
  // (a hair of the turf's own green under it all: where two outlines do not meet to the last decimal, no grey shows through)
  for (const r of J.regions) addBatch(polygonGeom(ring(r), 0.0305, UV[0]), c.base);
  by.forEach((l, i) => { if (l.length) { addBatch(mergeGeometries(l, false), M[i]); l.forEach((q) => q.dispose()); } });
}

/** An outcrop of Manhattan schist: its skin of triangles in five greys. fine: each face broken up smaller, ridged along the rock's grain
 *  and streaked in its greys (a point is moved by where it is, so that neighbours keep together; the foot stays on the ground). */
function outcrop(S, V, I, cx, cz, seed, fine = 0) {
  const T = fine ? [0x6b6862, 0x716e68, 0x77746d, 0x7d7a73, 0x848078] : [0x74716a, 0x827e76, 0x625f5a, 0x8d8981, 0x6c6a64], tri = T.map(() => []);
  const wave = (x, z) => { const u = x * 0.8 + z * 0.6, v = z * 0.8 - x * 0.6; return Math.sin(u * 7.1 + Math.sin(v * 1.3 + seed) * 1.6) * 0.5 + Math.sin(u * 17.3 + v * 2.1) * 0.25 + (rnd(Math.round(x * 50) * 0.37 + Math.round(z * 50) * 1.91) - 0.5) * 0.7; };
  const lift = (p, l) => [p[0], p[1] < 0.06 ? p[1] : p[1] + wave(p[0], p[2]) * Math.min(0.17, l * 0.2), p[2]];
  const cut = (a, b, c, n, i) => {
    const l = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(a[0] - c[0], a[2] - c[2]));
    if (!n) { const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3, k = fine ? 0.5 + wave(x, z) * 0.34 + (rnd(seed + i * 2.3) - 0.5) * 0.3 : rnd(seed + i * 2.3); tri[Math.max(0, Math.min(T.length - 1, Math.floor(k * T.length)))].push(...a, ...b, ...c); return; }
    const m = (p, q) => lift([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], Math.hypot(p[0] - q[0], p[2] - q[2])), ab = m(a, b), bc = m(b, c), ca = m(c, a);
    cut(a, ab, ca, n - 1, i); cut(ab, b, bc, n - 1, i + 0.31); cut(ca, bc, c, n - 1, i + 0.57); cut(ab, bc, ca, n - 1, i + 0.83);
  };
  for (let i = 0; i < I.length; i += 3) cut(...[0, 1, 2].map((k) => { const j = I[i + k] * 3; return [V[j] / 100 - cx, V[j + 2] / 100, V[j + 1] / 100 - cz]; }), fine, i);
  tri.forEach((P, t) => {
    if (!P.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...Array(P.length / 3).keys()]); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    S.add(T[t], g);
  });
  return S;
}

/** Low domes of n sides, [x, y, z, r, h] each: bushes, flower heads, pebbles, one geometry. */
export function mounds(list, n = 5) {
  const P = [], N = [], U = [], I = [];
  for (const [x, y, z, r, h] of list) {
    const v = P.length / 3; P.push(x, y + h, z); N.push(0, 1, 0); U.push(0, 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + x * 7, c = Math.cos(a), s = Math.sin(a); P.push(x + c * r, y, z + s * r); N.push(c * 0.8, 0.6, s * 0.8); U.push(0, 0); I.push(v, v + 1 + (i + 1) % n, v + 1 + i); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
const BLOOMS = [[0xd8486a, 0xf0c0cc], [0xe8b23a, 0xf4e8c0], [0xb06ac0, 0xe4d0f0], [0xe06a34, 0xf2c23c], [0xf0ece2, 0xd6dce8], [0xc8323c, 0xe87a8a]], GREENS = [0x4c7034, 0x3a5a28, 0x5d7f3e, 0x6b7f45];
/** A bed of plants inside a ring of [x, z], drawn about (cx, cz): bushes, grasses, flowers in two colours. */
export function planting(S, R, cx, cz, y, thick, inside, blooms = null) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const st = 1 / Math.sqrt(thick), G4 = GREENS.map(() => []), F = [[], []], C = blooms || BLOOMS[Math.floor(rnd(Math.floor(cx / 7) * 3 + Math.floor(cz / 7)) * BLOOMS.length)];
  for (let i = 0; i * st < x1 - x0; i++) for (let j = 0; j * st < z1 - z0; j++) {
    const k = i * 31.7 + j * 17.3 + cx, x = x0 + (i + 0.1 + 0.8 * rnd(k)) * st, z = z0 + (j + 0.1 + 0.8 * rnd(k + 0.5)) * st; if (!inside(x, z, R)) continue;
    const r = st * (0.42 + 0.3 * rnd(k + 0.7)), h = 0.1 + 0.2 * rnd(k + 0.9); G4[Math.floor(rnd(k + 1.1) * 4)].push([x - cx, y, z - cz, r, h]);
    if (rnd(k + 1.3) < 0.6) { const f = F[rnd(k + 1.5) < 0.6 ? 0 : 1]; for (let q = 0; q < 3; q++) { const a = q * 2.1 + k; f.push([x - cx + Math.cos(a) * r * 0.55, y + h * 0.62, z - cz + Math.sin(a) * r * 0.55, 0.045 + 0.03 * rnd(k + q), 0.09]); } }
  }
  G4.forEach((l, i) => { if (l.length) S.add(GREENS[i], mounds(l)); }); F.forEach((l, i) => { if (l.length) S.add(C[i], mounds(l, 4)); });
  return S;
}

/** One length of a fence or a wall, w long about its middle, along x, standing on y. */
const FENCES = {
  park: { h: 0.27, step: 2.2, draw(S, w, y) { S.wall('ashlar', w, 0.27, 0, y, 0.065).wall('ashlar', w, 0.27, 0, y, -0.065, Math.PI).box(0xa59f92, w, 0.05, 0.18, 0, y + 0.27, 0); } },
  rubble: { h: 0.42, step: 2.2, draw(S, w, y) { S.wall('rubble', w, 0.42, 0, y, 0.1).wall('rubble', w, 0.42, 0, y, -0.1, Math.PI).box(0x7d7a72, w, 0.05, 0.25, 0, y + 0.42, 0); } },
  iron: { h: 0.38, step: 1.5, draw(S, w, y, lite) { for (const v of [0.07, 0.33]) S.box('iron', w, 0.022, 0.022, 0, y + v, 0); S.box('iron', 0.045, 0.42, 0.045, -w / 2, y, 0); const n = Math.max(1, Math.round(w / (lite ? 0.4 : 0.14))); for (let i = 1; i < n; i++) S.box('iron', 0.014, 0.37, 0.014, -w / 2 + w * i / n, y, 0); } },
  mesh: { h: 0.9, step: 1.6, draw(S, w, y, lite) { S.box(0x55605c, 0.045, 0.95, 0.045, -w / 2, y, 0); for (const v of lite ? [0.9] : [0.05, 0.27, 0.48, 0.69, 0.9]) S.box(0x6c7773, w, v === 0.9 ? 0.03 : 0.009, 0.01, 0, y + v, 0); if (!lite) { const n = Math.max(2, Math.round(w / 0.2)); for (let i = 1; i < n; i++) S.box(0x6c7773, 0.008, 0.85, 0.008, -w / 2 + w * i / n, y + 0.05, 0); } } },
  rail: { h: 0.36, step: 1.7, draw(S, w, y, lite) { S.box(0x8a9296, w, 0.03, 0.05, 0, y + 0.36, 0); for (const v of lite ? [0.18] : [0.08, 0.17, 0.26]) S.box(0x9aa3a7, w, 0.012, 0.012, 0, y + v, 0); const n = Math.max(1, Math.round(w / 0.85)); for (let i = 0; i < n; i++) S.box(0x8a9296, 0.035, 0.37, 0.05, -w / 2 + w * i / n, y, 0); } },
  curb: { h: 0.1, step: 2.4, draw(S, w, y) { S.box(0xa9a49a, w, 0.1, 0.1, 0, y, 0); } },
};
/** A fence along a line of [x, z]: each length is trodden down by itself. */
export function fence(Q, kind, P, y, c) {
  const f = FENCES[kind], lite = c.lite || !Q_HIGH; if (!f) return;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / (lite ? f.step * 1.8 : f.step))), ry = Math.atan2(-(bz - az), bx - ax);
    if (len > 0.05) for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = len / n; if (c.inRingBox(x, z)) continue;
      const S = new Skin(); f.draw(S, w + (kind === 'park' || kind === 'rubble' ? 0.02 : 0), y, lite); Q.small(S, x, z, ry, w / 2);
    }
  }
}

/** The things on a playground (about 3 to 1 against a person of .76: 0.34 u to the metre). */
const PLAY = {
  tower(S, y) { const A = 0x2f6f9e, B = 0xd8a02c, C = 0xc0392b; for (const [u, v] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) S.box(A, 0.06, 1.25, 0.06, u, y, v); S.box(0x8a6d50, 0.66, 0.05, 0.66, 0, y + 0.55, 0); S.add(C, new THREE.ConeGeometry(0.56, 0.35, 4, 1, true), 0, y + 1.42, 0, Math.PI / 4);
    for (const s of [-1, 1]) S.box(B, 0.6, 0.22, 0.03, 0, y + 0.6, s * 0.31); S.add(B, new THREE.BoxGeometry(1.25, 0.03, 0.3), 0.85, y + 0.31, 0, 0, 0, -0.45); for (const s of [-1, 1]) S.add(C, new THREE.BoxGeometry(1.25, 0.1, 0.03), 0.85, y + 0.36, s * 0.16, 0, 0, -0.45); for (let i = 0; i < 4; i++) S.box(A, 0.26, 0.03, 0.05, -0.36 - i * 0.05, y + 0.44 - i * 0.12, 0); },
  swings(S, y) { for (const u of [-0.75, 0.75]) for (const s of [-1, 1]) S.limb(0x3f7a52, [u, y, s * 0.32], [u, y + 0.95, 0], 0.03, 0.03, 5); S.limb(0x3f7a52, [-0.78, y + 0.95, 0], [0.78, y + 0.95, 0], 0.03, 0.03, 5); for (const u of [-0.5, -0.17, 0.17, 0.5]) { const a = 0.12 * Math.sin(u * 9); S.box('iron', 0.18, 0.02, 0.09, u, y + 0.2, a); for (const e of [-0.08, 0.08]) S.limb('steel', [u + e, y + 0.21, a], [u + e, y + 0.95, 0], 0.005, 0.005, 3); } },
  dome(S, y) { const c = 0xc65a2e, P = (a, b) => [Math.cos(a) * Math.cos(b) * 0.72, y + Math.sin(b) * 0.72, Math.sin(a) * Math.cos(b) * 0.72]; for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = j * 0.52; S.limb(c, P(a, b), P(a, b + 0.52), 0.016, 0.016, 4); if (j) S.limb(c, P(a, b), P(a + Math.PI / 4, b), 0.016, 0.016, 4); } },
  springs(S, y) { for (const [u, v, c, r] of [[-0.4, 0, 0xd8a02c, 0.3], [0.35, 0.25, 0x2f8f6a, 1.2], [0.2, -0.4, 0xb23a6a, 2.4]]) { S.cyl('steel', 0.05, 0.05, 0.13, 6, u, y, v); S.box(c, 0.36, 0.14, 0.12, u, y + 0.13, v, r); S.box(c, 0.1, 0.2, 0.09, u + Math.cos(r) * 0.17, y + 0.2, v - Math.sin(r) * 0.17, r); } },
  slide(S, y) { S.add(0xb4bbc0, new THREE.BoxGeometry(1.5, 0.03, 0.32), 0.1, y + 0.36, 0, 0, 0, -0.48); for (const s of [-1, 1]) { S.add(0x2f6f9e, new THREE.BoxGeometry(1.5, 0.1, 0.03), 0.1, y + 0.42, s * 0.17, 0, 0, -0.48); S.limb(0x2f6f9e, [-0.95, y, s * 0.15], [-0.6, y + 0.95, s * 0.15], 0.02, 0.02, 4); } for (let i = 0; i < 5; i++) S.box(0x2f6f9e, 0.05, 0.02, 0.3, -0.92 + i * 0.075, y + 0.1 + i * 0.16, 0); },
  seesaw(S, y) { for (const v of [-0.3, 0.3]) { S.box(0x55605c, 0.08, 0.24, 0.12, 0, y, v); S.add(v < 0 ? 0xc0392b : 0x2f6f9e, new THREE.BoxGeometry(1.5, 0.04, 0.12), 0, y + 0.25, v, 0, 0, v < 0 ? 0.2 : -0.2); } },
  sandbox(S, y) { S.lid(0xd8c69a, 1.5, 1.2, 0, y + 0.02, 0); for (const s of [-1, 1]) { S.box(0x8a6d50, 1.6, 0.1, 0.08, 0, y, s * 0.62); S.box(0x8a6d50, 0.08, 0.1, 1.2, s * 0.77, y, 0); } S.add(0xd8c69a, new THREE.ConeGeometry(0.16, 0.13, 6), 0.3, y + 0.07, 0.2); },
  spinner(S, y) { S.cyl(0xc0392b, 0.5, 0.5, 0.06, 12, 0, y + 0.06, 0); S.cyl('steel', 0.03, 0.03, 0.45, 6, 0, y, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a) * 0.42, s = Math.sin(a) * 0.42; S.limb('steel', [c, y + 0.1, s], [c, y + 0.42, s], 0.014, 0.014, 4); S.limb('steel', [c, y + 0.42, s], [0, y + 0.42, 0], 0.014, 0.014, 4); } },
};

/** What grows and stands all over the parks. Q: the quarter that carries the low stone and the rocks. */
export function dressParks(c, Q) {
  const { L, scene, lite, tree, inRingBox, pointInPoly } = c, J = L.park; if (!J) return {};
  const out = { trees: 0, benches: 0, lamps: 0 };
  // trees (a phone: one in three; a desktop on LOW: a good half)
  for (let i = 0; i < J.trees.length; i += 4) {
    const x = J.trees[i] / 10, z = J.trees[i + 1] / 10, k = J.trees[i + 2], kind = J.kinds[k % 100];
    if (hash(x * 1.3, z) > (lite ? 0.32 : Q_HIGH ? 1 : 0.55) || inRingBox(x, z) || (kind === 'ornamental' && Math.hypot(x - 232.2, z - 115.1) < 3)) continue; // (the second: before Greenacre Park's waterfall)
    tree(x, z, J.trees[i + 3] / 100, kind, k > 99 ? DECK_Y : 0); out.trees++;
  }
  // rocks
  J.rocks.forEach(([area, V, I], i) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
    for (let k = 0; k < V.length; k += 3) { x0 = Math.min(x0, V[k] / 100); x1 = Math.max(x1, V[k] / 100); z0 = Math.min(z0, V[k + 1] / 100); z1 = Math.max(z1, V[k + 1] / 100); h = Math.max(h, V[k + 2] / 100); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    if (inRingBox(cx, cz, w / 2, d / 2)) return;
    const S = outcrop(new Skin(), V, I, cx, cz, i * 37 + 5, Q_HIGH ? (area > 9 ? 2 : 1) : 0);
    if (area > 9 && h > 0.35) Q.put('schist_' + i, cx, cz, 0, [w * 0.7, d * 0.7, h], S, { one: true, land: null, hp: 60 + area, tint: 0x6d6a64 });
    else Q.small(S, cx, cz, 0, Math.min(1.5, Math.hypot(w, d) / 3));
  });
  // walls and fences: the park's own of cut stone with a coping, the rubble that holds the sunk road's banks, iron round the playgrounds, the piers' rails
  for (const [kind, hi, l] of J.walls) fence(Q, kind, ring(l), hi ? DECK_Y : 0, c);
  // hedges, and beds in flower
  for (const [h, hi, r] of J.hedges || []) {
    const P = ring(r), [cx, cz] = middle(P); if (inRingBox(cx, cz)) continue;
    const S = new Skin(), y = hi ? DECK_Y : 0; S.ring('hedge', P.map(([x, z]) => [x - cx, z - cz]), y, y + h, { top: 0x46682f }); Q.small(S, cx, cz, 0, 0.9);
  }
  for (const [hi, r] of J.beds || []) {
    const P = ring(r), [cx, cz] = middle(P); if (inRingBox(cx, cz)) continue;
    const S = planting(new Skin(), P, cx, cz, hi ? DECK_Y : 0.03, lite ? 1.6 : Q_HIGH ? 5.5 : 2.6, pointInPoly); if (S.list.length) Q.small(S, cx, cz, 0, 1.2);
  }
  // playgrounds and courts
  for (const [thing, x, z, r, hi] of J.play || []) { if (inRingBox(x, z, 1, 1)) continue; const S = new Skin(); PLAY[thing](S, hi ? DECK_Y : 0.03); Q.small(S, x, z, r, 0.7); }
  for (const [sport, x, z, r, l, w, hi] of J.courts || []) {
    const y = hi ? DECK_Y : 0.03, at = (u, v) => [x + u * Math.cos(r) + v * Math.sin(r), z - u * Math.sin(r) + v * Math.cos(r)], item = (u, v, ry, f, reach = 0.4) => { const [X, Z] = at(u, v); if (inRingBox(X, Z)) return; const S = new Skin(); f(S); Q.small(S, X, Z, r + ry, reach); };
    if (sport === 'basketball') for (const s of [-1, 1]) item(s * (l / 2 - 0.05), 0, s > 0 ? Math.PI : 0, (S) => { S.limb(0x55605c, [-0.1, y, 0], [-0.1, y + 1.0, 0], 0.04, 0.035, 6); S.limb(0x55605c, [-0.1, y + 1.0, 0], [0.24, y + 1.16, 0], 0.03, 0.03, 5); S.box(0xe8e6df, 0.03, 0.36, 0.6, 0.26, y + 0.98, 0); S.box(0xc0392b, 0.035, 0.03, 0.2, 0.262, y + 1.06, 0); S.add(0xe0602a, new THREE.TorusGeometry(0.085, 0.012, 4, 10), 0.37, y + 1.04, 0, 0, Math.PI / 2); });
    else if (sport === 'tennis' || sport === 'pickleball' || sport === 'padel' || sport === 'volleyball') item(0, 0, Math.PI / 2, (S) => { const n = Math.min(1.25, w / 2 - 0.1), h = sport === 'volleyball' ? 0.8 : 0.34; for (const s of [-1, 1]) S.box('iron', 0.04, h + 0.03, 0.04, s * n, y, 0); S.box(0xf0eee8, n * 2, 0.035, 0.014, 0, y + h - 0.02, 0); for (let i = 1; i < 4; i++) S.box(0x3a4044, n * 2, 0.007, 0.007, 0, y + h * (sport === 'volleyball' ? 0.6 + i * 0.1 : i * 0.25), 0); }, 1);
    else if (sport === 'soccer') for (const s of [-1, 1]) item(s * (l / 2 - 0.2), 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, (S) => { const n = Math.min(0.75, w * 0.2); for (const e of [-1, 1]) { S.limb('white', [e * n, y, 0], [e * n, y + 0.6, 0], 0.025, 0.025, 5); S.limb('white', [e * n, y + 0.6, 0], [e * n, y, -0.4], 0.012, 0.012, 4); } S.limb('white', [-n, y + 0.6, 0], [n, y + 0.6, 0], 0.025, 0.025, 5); }, 0.7);
    else if (sport === 'handball') item(-l / 2 + 0.1, 0, Math.PI / 2, (S) => { S.box(0xa9a69c, w, 1.1, 0.12, 0, y, 0); S.box(0x3f6f8a, w * 0.96, 0.6, 0.13, 0, y + 0.08, 0); }, 1);
    else if (sport === 'table_tennis') for (const u of [-0.7, 0.7]) item(u, 0, 0, (S) => { S.box(0x2a5a86, 0.85, 0.03, 0.46, 0, y + 0.25, 0); S.box('iron', 0.5, 0.25, 0.05, 0, y, 0); S.box(0xf0eee8, 0.012, 0.06, 0.5, 0, y + 0.28, 0); });
    else if (sport === 'baseball' && l > 8) item(-l / 2 + 0.7, -w / 2 + 0.7, -Math.PI / 4, (S) => backstop(S, y), 1);
  }
  const prop = props(c);
  const benches = (l, y) => { for (let i = 0; i < (l || []).length; i += 3) { const x = l[i] / 100, z = l[i + 1] / 100; if (inRingBox(x, z) || (lite && hash(x, z) > 0.27)) continue; prop('bench', x, z, l[i + 2] / 100, y); out.benches++; } };
  const lamps = (l, y) => { for (let i = 0; i < (l || []).length; i += 2) { const x = l[i] / 100, z = l[i + 1] / 100; if (inRingBox(x, z) || (lite && hash(x, z) > 0.4)) continue; prop('lamp', x, z, 0, y); out.lamps++; } };
  benches(J.benches, 0); benches(J.benchesHigh, DECK_Y); lamps(J.lamps, 0); lamps(J.lampsHigh, DECK_Y);
  return out;
}
const middle = (P) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [(x0 + x1) / 2, (z0 + z1) / 2]; };
/** Chain-link behind home plate and down each line; the field toward +x +z. */
export function backstop(S, y = 0) {
  for (const [a, b, h] of [[[-0.5, 0.6], [0.6, -0.5], 1.5], [[-0.5, 0.6], [-0.5, 2.2], 0.9], [[0.6, -0.5], [2.2, -0.5], 0.9]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.5), P = (t, v) => [a[0] + (b[0] - a[0]) * t, y + v, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i <= n; i++) S.limb(0x6c7773, P(i / n, 0), P(i / n, h), 0.02, 0.02, 4); for (let v = 0.2; v <= h + 0.01; v += h > 1 ? 0.26 : 0.23) S.limb(0x7d8884, P(0, v), P(1, v), 0.007, 0.007, 3); for (let i = 0; i < n * 3; i++) S.limb(0x7d8884, P(i / n / 3, 0.02), P(i / n / 3, h), 0.005, 0.005, 3);
  }
  for (const [u, v] of [[-0.2, 1.7], [1.7, -0.2]]) S.box(0x8a6d50, u > 0 ? 0.9 : 0.12, 0.13, u > 0 ? 0.12 : 0.9, u, y, v);
}

/** A carriage of Central Park and its horse, looking +x (its driver is on the wants list). */
function carriage(S, body, trim, horse) {
  const wheel = (u, r) => { for (const s of [-1, 1]) { S.add('iron', new THREE.TorusGeometry(r, 0.012, 3, 12), u, r, s * 0.25); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; S.limb(trim, [u - Math.cos(a) * r, r - Math.sin(a) * r, s * 0.25], [u + Math.cos(a) * r, r + Math.sin(a) * r, s * 0.25], 0.007, 0.007, 3); } } };
  beast(S, horse, 'horse', 0.78, 0.72, 0, 0); wheel(-0.72, 0.2); wheel(-0.12, 0.16); S.box(body, 0.66, 0.16, 0.4, -0.45, 0.2, 0); S.box(body, 0.1, 0.34, 0.4, -0.78, 0.26, 0); S.box(body, 0.06, 0.24, 0.4, -0.16, 0.3, 0); S.box(trim, 0.16, 0.07, 0.36, -0.67, 0.36, 0).box(trim, 0.14, 0.06, 0.36, -0.26, 0.36, 0).box(trim, 0.16, 0.05, 0.38, -0.02, 0.44, 0); S.box(body, 0.2, 0.1, 0.36, 0, 0.32, 0);
  for (let i = 0; i < 3; i++) S.add(trim, new THREE.TorusGeometry(0.2, 0.02, 3, 6, Math.PI), -0.88 - i * 0.05, 0.52, 0, Math.PI / 2, 0, 0, 1, 0.7, 1); for (const s of [-1, 1]) { S.limb(trim, [0.05, 0.26, s * 0.12], [0.86, 0.36, s * 0.12], 0.011, 0.011, 4); S.ball('cream', 0.035, 0.06, 0.52, s * 0.24, 1, 1.3, 1, 5); }
}
/** A cart that sells things to eat, under its umbrella. */
function cart(S, a, b) {
  S.box('steel', 0.62, 0.26, 0.34, 0, 0.12, 0); S.box(a, 0.6, 0.16, 0.012, 0, 0.17, 0.176); S.box('chrome', 0.66, 0.02, 0.38, 0, 0.38, 0); for (const s of [-1, 1]) S.add('iron', new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), s * 0.2, 0.09, 0.16, 0, Math.PI / 2); S.cyl('steel', 0.01, 0.01, 0.62, 4, 0, 0.4, 0, true);
  for (let i = 0; i < 8; i++) { const p = i / 8 * Math.PI * 2, q = (i + 1) / 8 * Math.PI * 2, f = [[Math.cos(q) * 0.46, 0.86, Math.sin(q) * 0.46], [Math.cos(p) * 0.46, 0.86, Math.sin(p) * 0.46], [0, 1.04, 0]]; S.add(i % 2 ? a : b, quads([f, [...f].reverse()])); }
}
const _kinds = new Map(), REACH = { chair: 130, table: 150, bin: 120, bags: 130, racks: 140, bollards: 130, umbrella: 240, parasol: 240, rowboat: 260, carriage: 220, carriage2: 220, lamp: 230, pierlamp: 260, mall: 460, mallturf: 460, mallgrass: 460 }; // (how far off each is still drawn)
/** Things of the parks that there are many of: each kind one instanced draw, each tips over by itself. prop(kind, x, z, turn, y). */
export function props({ scene, lite }) {
  const LITE = { chair: 0, table: 'umbrella', urn: 0, planter: 0, bin: 0, modelboat: 0, cart2: 'cart', carriage2: 'carriage', pierlamp: 'lamp', dock: 0, kiosk: 0, clock: 0, bags: 0, racks: 0, redset: 'umbrella', bollards: 0, block: 0, trough: 0, parasol: 0, globes: 0 }; // (a phone draws fewer kinds)
  const DRAW = {
    bench(S) { for (const e of [-1, 1]) S.add(0x2b2f2c, new THREE.BoxGeometry(0.035, 0.3, 0.16), e * 0.24, 0.13, -0.01, 0, -0.18); S.box(0x4d5a3d, 0.62, 0.02, 0.15, 0, 0.14, 0.01); for (const y of [0.2, 0.265]) S.box(0x4d5a3d, 0.62, 0.045, 0.016, 0, y, -0.085); },
    lamp(S) { S.cyl('iron', 0.028, 0.055, 0.16, 6, 0, 0, 0, true).cyl('iron', 0.016, 0.026, 0.86, 6, 0, 0.16, 0, true).cyl('iron', 0.05, 0.03, 0.05, 6, 0, 1.02, 0, true).cyl('cream', 0.075, 0.045, 0.17, 6, 0, 1.07, 0, true).cyl('iron', 0.012, 0.08, 0.07, 6, 0, 1.24, 0, true); },
    chair(S) { const c = 0x2f5a3a; S.box(c, 0.15, 0.014, 0.15, 0, 0.15, 0); for (const y of [0.24, 0.3]) S.box(c, 0.15, 0.035, 0.012, 0, y, -0.08); for (const s of [-1, 1]) { S.limb(c, [s * 0.07, 0, 0.08], [s * 0.07, 0.33, -0.085], 0.007, 0.007, 3); S.limb(c, [s * 0.07, 0, -0.08], [s * 0.07, 0.15, 0.07], 0.007, 0.007, 3); } },
    table(S) { S.cyl(0x2f5a3a, 0.14, 0.14, 0.014, 10, 0, 0.245, 0); S.cyl(0x2f5a3a, 0.012, 0.012, 0.24, 4, 0, 0, 0, true); S.box(0x2f5a3a, 0.18, 0.012, 0.03, 0, 0, 0, 0.8); S.box(0x2f5a3a, 0.18, 0.012, 0.03, 0, 0, 0, -0.8); },
    umbrella(S) { S.cyl('steel', 0.012, 0.012, 0.8, 5, 0, 0, 0, true); S.add(0x2f6a48, new THREE.ConeGeometry(0.46, 0.16, 8, 1, true), 0, 0.8, 0); S.add(0x24523a, new THREE.CircleGeometry(0.455, 8), 0, 0.723, 0, 0, Math.PI / 2); S.cyl(0x2f5a3a, 0.2, 0.2, 0.014, 10, 0, 0.26, 0); },
    pierlamp(S) { S.cyl(0x7e9a94, 0.03, 0.045, 1.5, 6, 0, 0, 0, true); S.limb(0x7e9a94, [0, 1.42, 0], [0.34, 1.52, 0], 0.018, 0.014, 5); S.add(0x7e9a94, new THREE.ConeGeometry(0.1, 0.07, 8, 1, true), 0.34, 1.52, 0); S.cyl('cream', 0.07, 0.07, 0.012, 8, 0.34, 1.475, 0); },
    urn(S) { S.box(0xb9b0a0, 0.2, 0.04, 0.2, 0, 0, 0); S.cyl(0xb9b0a0, 0.05, 0.08, 0.06, 8, 0, 0.04, 0, true); S.cyl(0xb9b0a0, 0.15, 0.06, 0.14, 8, 0, 0.1, 0, true); S.add(0x4c7034, mounds([[0, 0.23, 0, 0.14, 0.12]], 7)); S.add(0xd8486a, mounds([[0.07, 0.3, 0.02, 0.04, 0.05], [-0.05, 0.31, 0.05, 0.04, 0.05], [0, 0.31, -0.07, 0.04, 0.05]], 4)); },
    planter(S) { S.cyl(0x8a857a, 0.3, 0.22, 0.24, 10, 0, 0, 0, true); S.add(0x4c7034, mounds([[0, 0.22, 0, 0.28, 0.16], [0.1, 0.24, 0.08, 0.14, 0.22]], 8)); S.add(0xe8b23a, mounds([[0.12, 0.36, -0.05, 0.05, 0.06], [-0.12, 0.33, 0.06, 0.05, 0.06], [0, 0.36, 0.12, 0.05, 0.06]], 4)); },
    rowboat(S) { // (4.6 m, with its oars shipped)
      const L = 0.78, st = [[-1, 0.2, 0.2], [-0.7, 0.25, 0.17], [-0.2, 0.29, 0.155], [0.35, 0.25, 0.165], [0.75, 0.13, 0.19], [1, 0.012, 0.23]], q = [], r = [];
      for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) { const [a, wa, ha] = st[i], [b, wb, hb] = st[i + 1], P = [[a * L * 0.93, 0, s * wa * 0.5], [b * L * 0.93, 0, s * wb * 0.5], [b * L, hb, s * wb], [a * L, ha, s * wa]]; q.push(s > 0 ? P : [...P].reverse()); r.push(s > 0 ? [...P].reverse() : P); }
      q.push([[-L * 0.93, 0, -0.1], [-L * 0.93, 0, 0.1], [-L, 0.2, 0.2], [-L, 0.2, -0.2]]); S.add(0x3f6b52, quads(q)); S.add(0xb79a72, quads(r)); S.box(0x9b7f58, L * 1.6, 0.012, 0.24, -0.04, 0.05, 0);
      for (const u of [-0.5, -0.05, 0.36]) S.box(0xc9ab7e, 0.1, 0.016, 0.42 - Math.abs(u) * 0.12, u, 0.115, 0); for (const s of [-1, 1]) S.limb(0xc9ab7e, [-0.6, 0.18, s * 0.12], [0.35, 0.17, s * 0.27], 0.011, 0.011, 3);
    },
    modelboat(S) { const m = [[[0.01, 0.09, 0], [-0.17, 0.1, 0.03], [0.01, 0.46, 0]], [[0.03, 0.09, 0], [0.18, 0.08, 0.02], [0.03, 0.4, 0]]]; S.ball(0xa8462e, 0.12, 0, 0.03, 0, 1.5, 0.35, 0.42, 6); S.cyl(0xc9ab7e, 0.005, 0.007, 0.46, 4, 0.02, 0.05, 0, true); S.add('white', quads([...m, ...m.map((t) => [...t].reverse())])); },
    carriage(S) { carriage(S, 0xf0ece2, 0x7a2430, 0xe4ded2); },
    carriage2(S) { carriage(S, 0x5a1d26, 0x1d1b1a, 0x5a4230); },
    cart(S) { cart(S, 0x2f5f9a, 0xe8b23a); },
    cart2(S) { cart(S, 0xc0392b, 0xf0ece2); },
    // ---- the pavements' own (nycFurniture.js) ----
    dock(S) { // (a rack of blue bicycles, seven of its places taken, and the post that hires them out)
      const B = 0x1f4f9c, G = 0x8d9396; S.box(G, 2.3, 0.02, 0.3, 0, 0, 0.12); const wheel = quads([0, 1].flatMap((s) => [0, 1, 2].map((k) => { const P = (j) => { const a = j * Math.PI / 4; return [s ? -0.008 : 0.008, Math.sin(a) * 0.115, Math.cos(a) * 0.115 * (s ? 1 : -1)]; }; return [P(0), P(k * 2 + 1), P(k * 2 + 2), P(k * 2 + 3)]; }))); for (let i = 0; i < 9; i++) { const u = -1.06 + i * 0.23; S.box(0x54595c, 0.05, 0.27, 0.06, u, 0.02, 0.2); if (i === 3 || i === 7) continue; for (const z of [0.08, -0.31]) S.add(0x202224, wheel.clone(), u, 0.12, z); S.box(B, 0.03, 0.05, 0.36, u, 0.14, -0.12).box(B, 0.045, 0.1, 0.17, u, 0.17, -0.33).box(0x17181a, 0.05, 0.02, 0.1, u, 0.33, -0.2).box(0x9aa0a3, 0.12, 0.08, 0.07, u, 0.29, 0.08); }
      S.box(0x2a3036, 0.13, 0.75, 0.09, 1.25, 0, 0.12).box(B, 0.14, 0.12, 0.1, 1.25, 0.75, 0.12).wall('screen2', 0.1, 0.14, 1.25, 0.5, 0.17); },
    globes(S) { for (const s of [-1, 1]) { S.box(0x274d3a, 0.05, 0.62, 0.05, s * 0.3, 0, 0).box(0x274d3a, 0.09, 0.06, 0.09, s * 0.3, 0, 0).ball(0x4fae6a, 0.075, s * 0.3, 0.69, 0, 1, 1, 1, 8).ball('white', 0.077, s * 0.3, 0.672, 0, 0.98, 0.72, 0.98, 8); } S.box(0x17181a, 0.6, 0.13, 0.025, 0, 0.47, 0).box(0xf2f0ea, 0.6, 0.012, 0.03, 0, 0.585, 0); for (const [u, k] of [[-0.18, 0xd8b020], [-0.08, 0xc8202a], [0.02, 0x1f7a3a]]) S.add(k, new THREE.CylinderGeometry(0.036, 0.036, 0.034, 8), u, 0.53, 0, 0, Math.PI / 2); },
    kiosk(S) { S.box(0x2a2d30, 0.2, 1.05, 0.12, 0, 0, 0).box(0x8d9396, 0.22, 0.03, 0.14, 0, 1.05, 0); for (const a of [Math.PI / 2, -Math.PI / 2]) S.wall('screen1', 0.1, 0.55, Math.sin(a) * 0.102, 0.42, 0, a); S.wall('screen3', 0.17, 0.6, 0, 0.38, 0.062).wall('screen3', 0.17, 0.6, 0, 0.38, -0.062, Math.PI); },
    clock(S) { const G = 0xb08d3a, K = 0x23302a; S.box(K, 0.26, 0.16, 0.26, 0, 0, 0).cyl(K, 0.06, 0.09, 0.2, 8, 0, 0.16, 0, true).cyl(K, 0.035, 0.05, 1.0, 8, 0, 0.36, 0, true).cyl(G, 0.07, 0.04, 0.08, 8, 0, 1.36, 0, true); S.add(K, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), 0, 1.66, 0, 0, Math.PI / 2).add(G, new THREE.CylinderGeometry(0.215, 0.215, 0.13, 14), 0, 1.66, 0, 0, Math.PI / 2).add('white', new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14), 0, 1.66, 0, 0, Math.PI / 2); for (const s of [-1, 1]) S.box(0x17181a, 0.014, 0.13, 0.006, 0, 1.66, s * 0.073).box(0x17181a, 0.1, 0.014, 0.006, 0.04, 1.655, s * 0.073); S.add(G, new THREE.ConeGeometry(0.1, 0.16, 6), 0, 1.98, 0); },
    bags(S) { for (const [u, v, r] of [[-0.24, 0, 0.13], [-0.04, 0.05, 0.15], [0.18, -0.02, 0.13], [0.36, 0.05, 0.11], [0.07, 0.1, 0.12]]) S.ball(0x17181b, r, u, r * 0.68, v, 1, 0.8, 0.9, 5); S.ball(0x1d1e22, 0.12, 0.06, 0.24, 0.02, 1, 0.8, 1, 5).box(0xa8865a, 0.26, 0.05, 0.2, -0.45, 0, 0.02).box(0x9a784c, 0.22, 0.05, 0.18, -0.44, 0.05, 0.03); },
    racks(S) { [0xc8202a, 0x1f5aa8, 0xe8b020, 0x2a7a4a].forEach((k, i) => { const u = -0.33 + i * 0.22; S.box(k, 0.17, 0.24, 0.15, u, 0.1, 0).box(0x2a2d30, 0.05, 0.1, 0.05, u, 0, 0).box(0xe8e4d8, 0.13, 0.1, 0.005, u, 0.2, 0.078); }); },
    parasol(S) { const n = 8; S.cyl(0x8d9396, 0.014, 0.014, 0.86, 5, 0, 0, 0, true); for (let i = 0; i < n; i++) S.add(i % 2 ? 0xe8b020 : 0x1f5aa8, new THREE.CylinderGeometry(0.02, 0.5, 0.18, 1, 1, true, i / n * Math.PI * 2, Math.PI * 2 / n), 0, 0.94, 0); S.add(0x3a3428, new THREE.CircleGeometry(0.49, 8), 0, 0.852, 0, 0, Math.PI / 2); },
    redset(S) { const R = 0xb5231f; S.cyl(R, 0.15, 0.15, 0.014, 10, 0, 0.27, 0).cyl(0x8d9396, 0.012, 0.012, 0.27, 4, 0, 0, 0, true).box(0x8d9396, 0.18, 0.012, 0.03, 0, 0, 0); for (const [a, d, t] of [[0.2, 0.33, 0.2], [2.4, 0.36, -0.3], [4.4, 0.34, 0.15]]) { const C = new Skin(); C.box(R, 0.16, 0.014, 0.16, 0, 0.17, 0).box(R, 0.16, 0.11, 0.012, 0, 0.23, -0.085); for (const s of [-1, 1]) C.limb(0x8d9396, [s * 0.07, 0, 0.08], [s * 0.07, 0.34, -0.09], 0.007, 0.007, 3).limb(0x8d9396, [s * 0.07, 0, -0.08], [s * 0.07, 0.17, 0.08], 0.007, 0.007, 3); S.take(C, a + Math.PI + t, Math.sin(a) * d, 0, Math.cos(a) * d); } },
    bollards(S) { for (let i = 0; i < 4; i++) S.cyl('steel', 0.045, 0.045, 0.3, 8, -0.75 + i * 0.5, 0, 0); },
    block(S) { S.box(0x77736c, 1.5, 0.17, 0.32, 0, 0, 0).box(0x8a867e, 1.5, 0.03, 0.32, 0, 0.17, 0).box(0x4c4a46, 1.44, 0.03, 0.27, 0, 0, 0); }, // (Times Square's benches: a length of granite)
    trough(S) { S.box(0x8a857a, 0.95, 0.26, 0.4, 0, 0, 0).box(0x3f342a, 0.87, 0.012, 0.32, 0, 0.25, 0); S.add(0x4c7034, mounds([[-0.25, 0.24, 0, 0.2, 0.16], [0.05, 0.24, 0.03, 0.22, 0.2], [0.3, 0.24, 0, 0.17, 0.15]], 6)); S.add(0xc8405a, mounds([[-0.2, 0.36, 0.07, 0.05, 0.06], [0.1, 0.4, -0.05, 0.06, 0.06], [0.32, 0.35, 0.05, 0.05, 0.05]], 4)); },
    // ---- the middle of the avenues (nycMalls.js): 2.4 long, along x ----
    mall(S) { S.box(0xb9b4a8, 2.42, 0.08, 0.96, 0, 0, 0).floor('hedge', 2.4, 0.84, 0, 0.0815, 0).box(0x3f342a, 2.1, 0.1, 0.44, 0, 0.04, 0).floor('flowers', 2.06, 0.4, 0, 0.1415, 0); for (const s of [-1, 1]) S.block('hedge', 2.16, 0.17, 0.09, 0, 0.06, s * 0.27, 0, { top: 0x46682f }); S.add(0xe8486a, mounds([-0.8, -0.3, 0.25, 0.75].map((u, i) => [u, 0.13, i % 2 ? 0.07 : -0.07, 0.14, 0.09]), 5)); S.add(0xf2c14a, mounds([-0.55, 0, 0.5].map((u, i) => [u, 0.13, i % 2 ? -0.06 : 0.07, 0.12, 0.08]), 5)); },
    mallturf(S) { S.box(0xb9b4a8, 2.42, 0.08, 0.96, 0, 0, 0).floor('hedge', 2.4, 0.84, 0, 0.0815, 0); for (const s of [-1, 1]) S.block('hedge', 0.7, 0.2, 0.5, s * 0.75, 0.06, 0, 0, { top: 0x46682f }); },
    mallgrass(S) { S.box(0x9d9a92, 2.42, 0.1, 0.88, 0, 0, 0).floor('hedge', 2.4, 0.74, 0, 0.1015, 0); S.add(0x5b7a3c, mounds([[-0.7, 0.09, 0.05, 0.25, 0.16], [0.2, 0.09, -0.08, 0.3, 0.2], [0.85, 0.09, 0.08, 0.2, 0.14]], 6)); S.add(0x8f9450, mounds([[-0.25, 0.09, 0.12, 0.16, 0.22], [0.6, 0.09, 0.1, 0.15, 0.24]], 5)); },
    bin(S) { S.cyl(0x2c3a30, 0.075, 0.065, 0.22, 8, 0, 0, 0, true); S.cyl(0x1c2420, 0.075, 0.075, 0.01, 8, 0, 0.2, 0); },
  };
  return (kind, x, z, ry = 0, y = 0) => {
    if (lite && kind in LITE) { kind = LITE[kind]; if (!kind) return null; }
    let g = _kinds.get(kind); if (!g) { const S = new Skin(); DRAW[kind](S); g = S.geometry(); g.userData.noTwin = true; g.userData.shared = true; _kinds.set(kind, g); }
    const q = new THREE.Group(), m = new THREE.Mesh(g, skin()); m.receiveShadow = true; q.add(m); q.position.set(x, y, z); q.rotation.y = ry; q.userData.instance = true; if (lite) q.userData.instanceTile = Infinity; else q.userData.instanceReach = REACH[kind] || 190; scene.add(q); return q;
  };
}
export { ring as parkRing };
