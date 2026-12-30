// New York's parks as surveyed: the ground of Central Park (and of the squares, gardens and piers that are drawn the same way),
// its rocks, walls, trees, benches and lamps, from assets/levels/nyc_parks.json (tools/build_nyc_parks.py, made from
// OpenStreetMap: ODbL 1.0). Every surface is a set of polygons that overlap no other, in its own colour on one of three maps
// (turf, asphalt, stone): three draws for all of it. What stands on it is trodden flat bit by bit, or falls as one of the
// city's buildings does. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nycGround } from './nycMaterials.js';
import { Skin, skin, rnd } from './nycKit.js';
import { hash } from './grantPark.js';

/** Ground of the parks lies here; the streets' pavements lie over it at .041, water at .08. */
export const PARK_Y = 0.036;
const TURF = 0, TAR = 1, STONE = 2;
/** Each surface: its map, its colour on it. */
const KINDS = {
  lawn: [TURF, 0.98, 1.0, 0.92], wood: [TURF, 0.56, 0.55, 0.4], bed: [TURF, 0.5, 0.52, 0.33], meadow: [TURF, 1.0, 0.94, 0.62], turf: [TURF, 0.72, 1.12, 0.74],
  path: [TAR, 1.5, 1.46, 1.38], drive: [TAR, 1.02, 1.02, 1.05], clay: [TAR, 2.7, 1.62, 0.86], rubber: [TAR, 1.3, 1.42, 1.62], sand: [TAR, 3.5, 3.1, 2.3], dirt: [TAR, 1.95, 1.55, 1.08], court: [TAR, 0.8, 1.55, 1.2],
  hex: [STONE, 0.6, 0.59, 0.57], stone: [STONE, 1.02, 0.99, 0.92], brick: [STONE, 0.9, 0.5, 0.37], sett: [STONE, 0.47, 0.47, 0.49], deck: [STONE, 0.68, 0.5, 0.35], pink: [STONE, 1.04, 0.76, 0.67],
};
const UV = [1 / 14, 1 / 2, 1 / 3];
let _mats = null;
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
  const R = J.regions.map(ring).map((p) => ({ p, x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), z0: Math.min(...p.map((q) => q[1])), z1: Math.max(...p.map((q) => q[1])) }));
  L.inParks = (x, z) => R.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && inside(x, z, r.p));
  if (J.lake?.length) L.water.push({ id: 'the_lake', kind: 'pond', natural: true, polygon: ring(J.lake[0]), holes: J.lake.slice(1).map(ring) });
  const natural = new Set(J.naturalWater || []), dry = new Set(J.dry || []);
  L.water = L.water.filter((w) => !dry.has(w.id)); for (const w of L.water) if (natural.has(w.id)) w.natural = true;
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

/** The ground itself. */
export function layParkGround(c) {
  const { L, addBatch, polygonGeom } = c, J = L.park; if (!J) return;
  const by = [[], [], []], M = mats();
  for (const [kind, list] of Object.entries(J.ground)) {
    const [m, r, g, b] = KINDS[kind];
    for (const p of list) {
      const q = polygonGeom(ring(p[0]), PARK_Y, UV[m], p.slice(1).map(ring)), n = q.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b; }
      q.setAttribute('color', new THREE.BufferAttribute(a, 3)); by[m].push(q);
    }
  }
  // (a hair of the turf's own green under it all: where two outlines do not meet to the last decimal, no grey shows through)
  for (const r of J.regions) addBatch(polygonGeom(ring(r), 0.0305, UV[0]), c.base);
  by.forEach((l, i) => { if (l.length) { addBatch(mergeGeometries(l, false), M[i]); l.forEach((q) => q.dispose()); } });
}

/** An outcrop of Manhattan schist: its skin of triangles in five greys. */
function outcrop(S, V, I, cx, cz, seed) {
  const T = [0x74716a, 0x827e76, 0x625f5a, 0x8d8981, 0x6c6a64], tri = T.map(() => []);
  for (let i = 0; i < I.length; i += 3) { const l = tri[Math.floor(rnd(seed + i * 2.3) * T.length)]; for (let k = 0; k < 3; k++) { const j = I[i + k] * 3; l.push(V[j] / 100 - cx, V[j + 2] / 100, V[j + 1] / 100 - cz); } }
  tri.forEach((P, t) => {
    if (!P.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...Array(P.length / 3).keys()]); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    S.add(T[t], g);
  });
  return S;
}

/** What grows and stands all over the parks. Q: the quarter that carries the low stone and the rocks. */
export function dressParks(c, Q) {
  const { L, K, scene, lite, tree, inRingBox, wild } = c, J = L.park; if (!J) return {};
  const out = { trees: 0, benches: 0, lamps: 0 };
  // trees (a phone: one in three)
  for (let i = 0; i < J.trees.length; i += 4) {
    const x = J.trees[i] / 10, z = J.trees[i + 1] / 10, kind = J.kinds[J.trees[i + 2]];
    if ((lite && hash(x * 1.3, z) > 0.36) || inRingBox(x, z)) continue;
    tree(x, z, J.trees[i + 3] / 100, kind); out.trees++;
  }
  // rocks
  J.rocks.forEach(([area, V, I], i) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
    for (let k = 0; k < V.length; k += 3) { x0 = Math.min(x0, V[k] / 100); x1 = Math.max(x1, V[k] / 100); z0 = Math.min(z0, V[k + 1] / 100); z1 = Math.max(z1, V[k + 1] / 100); h = Math.max(h, V[k + 2] / 100); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    if (inRingBox(cx, cz, w / 2, d / 2)) return;
    const S = outcrop(new Skin(), V, I, cx, cz, i * 37 + 5);
    if (area > 9 && h > 0.35) Q.put('schist_' + i, cx, cz, 0, [w * 0.7, d * 0.7, h], S, { one: true, land: null, hp: 60 + area, tint: 0x6d6a64 });
    else Q.small(S, cx, cz, 0, Math.min(1.5, Math.hypot(w, d) / 3));
  });
  // walls: the park's own, of cut stone with a coping, and the rubble that holds the sunk road's banks
  for (const [kind, l] of J.walls) {
    const P = ring(l), H = { park: 0.27, rubble: 0.42 }[kind] || 0.3, T = kind === 'park' ? 0.13 : 0.2;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / (lite ? 4 : 2.2))), ry = Math.atan2(-(bz - az), bx - ax);
      if (len > 0.05) for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = len / n + 0.02; if (inRingBox(x, z)) continue;
        const S = new Skin(), pat = kind === 'park' ? 'ashlar' : 'rubble';
        S.wall(pat, w, H, 0, 0, T / 2, 0).wall(pat, w, H, 0, 0, -T / 2, Math.PI).box(kind === 'park' ? 0xa59f92 : 0x7d7a72, w, 0.05, T + 0.05, 0, H, 0);
        if (kind === 'park') { S.list.slice(0, 2); }
        Q.small(S, x, z, ry, w / 2);
      }
    }
  }
  // benches and lamps: each a prop that tips over
  const seat = new Skin();
  for (const e of [-1, 1]) seat.box(0x2b2f2c, 0.035, 0.14, 0.16, e * 0.24, 0, 0).box(0x2b2f2c, 0.035, 0.16, 0.03, e * 0.24, 0.14, -0.075);
  for (const [y, z] of [[0.14, 0.05], [0.14, -0.005]]) seat.box(0x4d5a3d, 0.62, 0.018, 0.048, 0, y, z);
  for (const y of [0.2, 0.265]) seat.box(0x4d5a3d, 0.62, 0.045, 0.016, 0, y, -0.085);
  const bg = seat.geometry(), post = new Skin();
  post.cyl('iron', 0.028, 0.055, 0.16, 6, 0, 0, 0, true).cyl('iron', 0.016, 0.026, 0.86, 6, 0, 0.16, 0, true).cyl('iron', 0.05, 0.03, 0.05, 6, 0, 1.02, 0, true).cyl('cream', 0.075, 0.045, 0.17, 6, 0, 1.07, 0, true).cyl('iron', 0.012, 0.08, 0.07, 6, 0, 1.24, 0, true);
  const lg = post.geometry(); bg.userData.noTwin = lg.userData.noTwin = true;
  const prop = (g, x, z, ry) => { const q = new THREE.Group(), m = new THREE.Mesh(g, skin()); m.receiveShadow = true; q.add(m); q.position.set(x, 0, z); q.rotation.y = ry; q.userData.instance = true; q.userData.instanceTile = Infinity; scene.add(q); };
  for (let i = 0; i < J.benches.length; i += 3) {
    const x = J.benches[i] / 100, z = J.benches[i + 1] / 100; if (inRingBox(x, z) || (lite && hash(x, z) > 0.3)) continue;
    prop(bg, x, z, J.benches[i + 2] / 100); out.benches++;
  }
  for (let i = 0; i < J.lamps.length; i += 2) {
    const x = J.lamps[i] / 100, z = J.lamps[i + 1] / 100; if (inRingBox(x, z) || (lite && hash(x, z) > 0.4)) continue;
    prop(lg, x, z, 0); out.lamps++;
  }
  return out;
}
export { ring as parkRing };
