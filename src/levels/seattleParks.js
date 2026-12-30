// Seattle's parks, squares and gardens as they are: the ground of each laid from the survey (assets/levels/seattle_parks.json, made by
// tools/build_seattle_parks.py from OpenStreetMap), its planting, trees, walls, benches and lamps. What stands there on a plinth is in
// seattleMonuments.js, the boats in seattleBoats.js. Units: the layout's, .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assetURL } from '../assetCache.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { Beds, F, LAMPS, PLANT, Waters, along, blades, groundOf, hash, inside, many, shrub, within, METAL, SHINY, ringOf } from './seattleParkKit.js';
import { onOwn } from './seattleLandmarks.js';

const Y = 0.04; // (over the city's ground, a hair under the pavements; the forecourts of the landmarks, .05 and up, lie on it)
let _J = null;
/** The survey, once. */
export async function loadParks() { if (_J) return _J; const r = await fetch(assetURL('./assets/levels/seattle_parks.json'), { cache: 'no-cache' }); if (!r.ok) throw new Error(`seattle parks: HTTP ${r.status}`); _J = await r.json(); for (const z of _J.zones) z.box = z.rings.flat().reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]); return _J; }
const inZone = (z, x, k) => x >= z.box[0] && x <= z.box[2] && k >= z.box[1] && k <= z.box[3] && z.rings.some((r) => inside(x, k, r));
/** Is this place in one of them? */
export const inParks = (x, z) => !!_J && _J.zones.some((q) => inZone(q, x, z));
/** What the map had there makes room: its parks, its paths, the lots that stand on a lawn. */
export function settleParks(raw, J) {
  const parks = new Set(J.drop), lots = new Set(J.lots); raw.parks = raw.parks.filter((p) => !parks.has(p.id)); raw.buildings = raw.buildings.filter((b) => !lots.has(b.id));
  raw.paths = raw.paths.flatMap((q) => { const out = []; let run = []; for (const p of q.points) if (inParks(p[0], p[1])) { if (run.length > 1) out.push(run); run = []; } else run.push(p); if (run.length > 1) out.push(run); return out.length === 1 && out[0].length === q.points.length ? [q] : out.map((points) => ({ ...q, points })); });
}

/** Everything of them. c: { scene, world, lite, high, animators, tree(x, z, s, kind), dry(x, z), clear(x, z) (no building there), free(x, z) (nor the Title Match) } */
export function buildParks(c) {
  const J = _J, { scene, world, lite, high, tree, dry, clear, free } = c, st = { ground: 0, beds: 0, trees: 0, things: 0 }; if (!J) return st;
  // ---- the ground, one mesh a surface ----
  const by = new Map(), flat = new Beds(true);
  for (const z of J.zones) for (const [k, list] of Object.entries(z.ground)) for (const P of list) {
    if (k === 'pool' || k[1] === ':') { const m = P[0], x = m[0][0], y = m[0][1]; flat.piece(x, y, 0.5, (a) => { if (k === 'pool') a.cap(SHINY + 0x35606c, P[0], 0.07, P.slice(1)).band(0xb9b4a8, P[0], 0, 0.14, 0.12); else a.cap(parseInt(k.slice(2), 16), P[0], Y + 0.012, P.slice(1)); }); continue; }
    if (!by.has(k)) by.set(k, []); by.get(k).push(LK.polygonGeom(P[0], Y, 1, P.slice(1)));
  }
  for (const [k, list] of by) { const g = mergeGeometries(list), m = new THREE.Mesh(g, groundOf(k)); for (const q of list) q.dispose(); m.name = 'park ' + k; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.batch = true; scene.add(m); st.ground += (g.index ? g.index.count : g.attributes.position.count) / 3; }
  if (flat.list.length) { const m = flat.build(scene, null, 'park paint'); m.castShadow = false; }
  // ---- what grows and stands on it, a mesh a district ----
  const lamp = {}, ok = (x, z) => free(x, z) && clear(x, z) && !onOwn(x, z, 0.12);
  for (const z of J.zones) {
    const B = new Beds(lite), scatter = (list, step, f) => { for (const P of list) { let a = Infinity, b = Infinity, e = -Infinity, g = -Infinity; for (const [x, y] of P[0]) { a = Math.min(a, x); b = Math.min(b, y); e = Math.max(e, x); g = Math.max(g, y); } for (let i = Math.floor(a / step); i * step < e; i++) for (let j = Math.floor(b / step); j * step < g; j++) { const h = hash(i, j), k = hash(j, i + 0.5), x = (i + 0.15 + h * 0.7) * step, y = (j + 0.15 + k * 0.7) * step; if (within(x, y, P) && ok(x, y)) f(x, y, hash(x, y)); } } };
    if (!lite || z.name === 'center') for (const [k, step] of [['bed', 0.62], ['wood', 0.78], ['meadow', 0.85], ['shore', 0.6]]) if (z.ground[k] || k === 'shore') scatter(z.ground[k] || [], (lite ? 2.2 : high ? 1 : 1.35) * step, (x, y, h) => { B.piece(x, y, 0.2, (a) => PLANT[k](a, x, y, h, 0.03)); st.beds++; });
    for (const [k, P] of z.walls) wallsOf(B, k, P, ok, lite);
    for (const [k, list] of Object.entries(z.things)) {
      if (k.startsWith('lamp:')) { const n = k.slice(5), put = lamp[n] ||= many(scene, LAMPS[n], lite); list.forEach(([x, y, ry], i) => { if ((!lite || i % 3 === 0) && ok(x, y) && dry(x, y)) { put(x, y, ry); st.things++; } }); continue; }
      if (lite && k !== 'flag') continue;
      for (const [x, y, ry, ...o] of list) { if (!ok(x, y)) continue; st.things++; B.piece(x, y, 0.3, (a) => (k === 'flag' ? a.flag(x, 0, y, 1.9, 'us', hash(x, y)) : a.at(x, 0.03, y, ry, (q) => F[k](q, ...o)))); }
    }
    B.build(scene, world, 'park ' + z.name);
    // ---- trees ----
    for (const [kind, P] of Object.entries(z.trees)) for (let i = 0; i < P.length; i += 2) { const x = P[i], y = P[i + 1]; if ((lite && hash(x, y) > 0.45) || !dry(x, y) || !free(x, y) || !clear(x, y) || onOwn(x, y, 0.35)) continue; tree(x, y, 0.88 + hash(y, x) * 0.24, kind); st.trees++; }
  }
  return st;
}

/** Walls, hedges, fences and rows of posts, in lengths that go down one by one. */
function wallsOf(B, k, P, ok, lite) {
  if (lite && (k === 'fence' || k === 'rail' || k === 'bollards')) return;
  if (k === 'bollards') { along(P, 0.42, (p) => { if (ok(p[0], p[1])) B.piece(p[0], p[1], 0.05, (a) => a.at(p[0], 0.03, p[1], 0, F.bollard)); }); return; }
  const H = { ret: 0.2, wall: 0.34, hedge: 0.24, low: 0.13 }[k];
  along(P, k === 'fence' || k === 'rail' ? 1.6 : 1.1, (p, q, x, z, l, ry) => {
    if (!ok(x, z)) return;
    B.piece(x, z, l / 2, (a) => {
      if (k === 'rail') a.rail(METAL + 0x5b6368, [p, q], 0.03, 0.3, 0.4, 0.012);
      else if (k === 'fence') a.rail(METAL + 0x3a4045, [p, q], 0.03, 0.42, 0.27, 0.01);
      else if (k === 'hedge') a.box('bush', l + 0.04, H + 0.08 * hash(x, z), 0.24, x, 0, z, ry);
      else a.box(k === 'wall' ? 'conc' : 0xb2ada1, l + 0.02, H, k === 'low' ? 0.2 : 0.12, x, 0, z, ry, 0xc4c0b4);
    });
  });
}
