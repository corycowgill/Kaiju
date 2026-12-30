// Seattle's parks, squares and gardens as they are: the ground of each laid from the survey (assets/levels/seattle_parks.json, made by
// tools/build_seattle_parks.py from OpenStreetMap), its planting, trees, walls, benches and lamps. What stands there on a plinth is in
// seattleMonuments.js, the boats in seattleBoats.js. Units: the layout's, .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assetURL } from '../assetCache.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { Beds, F, LAMPS, PLANT, Waters, along, blades, groundOf, hash, inside, many, shrub, within, METAL, SHINY, ringOf } from './seattleParkKit.js';
import { onOwn } from './seattleLandmarks.js';
import { ART, fountainBowl } from './seattleMonuments.js';
import { SQUARES } from './seattleSquares.js';

const Y = 0.04; // (over the city's ground, a hair under the pavements; the forecourts of the landmarks, .05 and up, lie on it)
let _J = null;
/** The survey, once. */
export async function loadParks() { if (_J) return _J; const r = await fetch(assetURL('./assets/levels/seattle_parks.json'), { cache: 'no-cache' }); if (!r.ok) throw new Error(`seattle parks: HTTP ${r.status}`); _J = await r.json(); for (const z of _J.zones) z.box = z.rings.flat().reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]); return _J; }
const inZone = (z, x, k) => x >= z.box[0] && x <= z.box[2] && k >= z.box[1] && k <= z.box[3] && z.rings.some((r) => inside(x, k, r));
/** Is this place in one of them? */
/** The districts as surveyed (grounds, things). */
export const parkZones = () => _J?.zones || [];
export const inParks = (x, z) => !!_J && _J.zones.some((q) => inZone(q, x, z));
/** What the map had there makes room: its parks, its paths, the lots that stand on a lawn. */
export function settleParks(raw, J) {
  const parks = new Set(J.drop), lots = new Set(J.lots); raw.parks = raw.parks.filter((p) => !parks.has(p.id)); raw.buildings = raw.buildings.filter((b) => !lots.has(b.id)); raw.water = raw.water.filter((w) => !J.dry.includes(w.id));
  raw.paths = raw.paths.flatMap((q) => { const out = []; let run = []; for (const p of q.points) if (inParks(p[0], p[1])) { if (run.length > 1) out.push(run); run = []; } else run.push(p); if (run.length > 1) out.push(run); return out.length === 1 && out[0].length === q.points.length ? [q] : out.map((points) => ({ ...q, points })); });
}

// (a work of art is to be seen: no tree close before it)
const ROOM = [...ART, ...SQUARES].filter((a) => !a.trees && a.w < 6).map((a) => [a.x, a.z, Math.max(a.w, a.d) / 2 + (a.h > 0.6 ? 1.3 : 0.6)]);
export const crowded = (x, z) => ROOM.some(([X, Z, r]) => Math.abs(x - X) < r && Math.hypot(x - X, z - Z) < r);

// What a district has besides, that is trodden down piece by piece: (Beds, { lite, ok })
const EXTRA = {
  center: (B, { lite }) => {
    fountainBowl(B, lite); if (lite) return;
    for (let i = 0; i < 12; i++) { const q = i * 2.4, r = 0.7 + (i % 5) * 0.42, x = -139.1 + Math.cos(q) * r * 0.62, z = -288.9 + Math.sin(q) * r; B.piece(x, z, 0.25, (a) => F.boulder(a, 0.16 + hash(i, 1) * 0.16, 0x8f8a80, x, z, 0.03)); } // the Poetry Garden's stones
    for (let i = 1; i < 5; i++) B.piece(-97.5, -295.4 + i * 0.4, 0.4, (a) => { const r = i * 0.44; for (let k = 0; k < 18; k++) { if (k % 9 === i) continue; const p = k / 18 * 6.283, q = (k + 1) / 18 * 6.283; a.bar(0xf4ead8, [-97.5 + Math.cos(p) * r, 0.07, -295.4 + Math.sin(p) * r], [-97.5 + Math.cos(q) * r, 0.07, -295.4 + Math.sin(q) * r], 0.05, 0.03); } }); // the maze on the orange disc
  },
};

/** Everything of them. c: { scene, world, lite, high, animators, tree(x, z, s, kind), dry(x, z), clear(x, z) (no building there), free(x, z) (nor the Title Match) } */
export function buildParks(c) {
  const J = _J, { scene, world, lite, high, tree, dry, clear, free } = c, st = { ground: 0, beds: 0, trees: 0, things: 0 }; if (!J) return st;
  // ---- the ground, one mesh a surface ----
  const by = new Map(), flat = new Beds(true);
  for (const z of J.zones) for (const [k, list] of Object.entries(z.ground)) for (const P of list) {
    if (k === 'pool' || k[1] === ':') { const m = P[0], x = m[0][0], y = m[0][1]; flat.piece(x, y, 0.5, (a) => { if (k === 'pool') a.cap(SHINY + 0x35606c, P[0], 0.07, P.slice(1)).band(0xb9b4a8, P[0], 0, 0.14, 0.12); else a.cap(parseInt(k.slice(2), 16), P[0], Y + 0.012 + (z.y || 0), P.slice(1)); }); continue; }
    if (!by.has(k)) by.set(k, []); by.get(k).push(LK.polygonGeom(P[0], Y + (z.y || 0), 1, P.slice(1)));
  }
  for (const [k, list] of by) { const g = mergeGeometries(list), m = new THREE.Mesh(g, groundOf(k)); for (const q of list) q.dispose(); m.name = 'park ' + k; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.batch = true; scene.add(m); st.ground += (g.index ? g.index.count : g.attributes.position.count) / 3; }
  // (the piers: their sides down to the water, the slopes up to them)
  for (const z of J.zones) if (z.y > 0.5) { for (const R of z.rings) for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.2)); flat.piece(p[0], p[1], 0.5, (a) => { a.both(0xb4afa3, [p[0], z.y - 0.2, p[1]], [q[0], z.y - 0.2, q[1]], [q[0], z.y + Y, q[1]], [p[0], z.y + Y, p[1]]); a.both(0x35383a, [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], z.y - 0.2, q[1]], [p[0], z.y - 0.2, p[1]]); if (!lite) for (let k = 0; k < n; k++) a.cyl(0x7d7a72, 0.1, 0.1, z.y - 0.2, 6, p[0] + (q[0] - p[0]) * (k + 0.5) / n, 0, p[1] + (q[1] - p[1]) * (k + 0.5) / n, true); }); }
    for (const [x0, z0, x1, z1, x2, z2, x3, z3] of z.ramps) flat.piece(x0, z0, 1, (a) => { const t = z.y + Y, g = 0.05; a.both(0xc9c4b8, [x0, t, z0], [x1, t, z1], [x2, g, z2], [x3, g, z3]); for (const [p, q] of [[[x0, z0], [x3, z3]], [[x1, z1], [x2, z2]]]) a.both(0xa9a498, [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], g, q[1]], [p[0], t, p[1]]); }); }
  if (flat.list.length) { const m = flat.build(scene, null, 'park paint'); m.castShadow = false; }
  // ---- what grows and stands on it, a mesh a district ----
  const lamp = {}, ok = (x, z) => free(x, z) && clear(x, z) && !onOwn(x, z, 0.12);
  for (const z of J.zones) {
    const H = z.y || 0, B = new Beds(lite), scatter = (list, step, f) => { for (const P of list) { let a = Infinity, b = Infinity, e = -Infinity, g = -Infinity; for (const [x, y] of P[0]) { a = Math.min(a, x); b = Math.min(b, y); e = Math.max(e, x); g = Math.max(g, y); } for (let i = Math.floor(a / step); i * step < e; i++) for (let j = Math.floor(b / step); j * step < g; j++) { const h = hash(i, j), k = hash(j, i + 0.5), x = (i + 0.15 + h * 0.7) * step, y = (j + 0.15 + k * 0.7) * step; if (within(x, y, P) && ok(x, y)) f(x, y, hash(x, y)); } } };
    if (!lite || z.name === 'center') for (const [k, step] of [['bed', 0.62], ['wood', 0.78], ['meadow', 0.85], ['shore', 0.6]]) if (z.ground[k] || k === 'shore') scatter(z.ground[k] || [], (lite ? 2.2 : high ? 1 : 1.35) * step, (x, y, h) => { B.piece(x, y, 0.2, (a) => PLANT[k](a, x, y, h, H + 0.03)); st.beds++; });
    for (const [k, P] of z.walls) wallsOf(B, k, P, ok, lite, H);
    for (const [k, list] of Object.entries(z.things)) {
      if (k.startsWith('lamp:')) { const n = k.slice(5), put = lamp[n] ||= many(scene, LAMPS[n], lite); list.forEach(([x, y, ry], i) => { if ((!lite || i % 3 === 0) && ok(x, y) && (H || dry(x, y))) { put(x, y, ry, 1, H); st.things++; } }); continue; }
      if (lite && k !== 'flag') continue;
      for (const [x, y, ry, ...o] of list) { if (!ok(x, y)) continue; st.things++; B.piece(x, y, 0.3, (a) => (k === 'flag' ? a.flag(x, H, y, 1.9, 'us', hash(x, y)) : a.at(x, H + 0.03, y, ry, () => F[k](a, ...o)))); }
    }
    EXTRA[z.name]?.(B, { lite, ok });
    B.build(scene, world, 'park ' + z.name);
    // ---- trees ----
    for (const [kind, P] of Object.entries(z.trees)) for (let i = 0; i < P.length; i += 2) { const x = P[i], y = P[i + 1]; if ((lite && hash(x, y) > 0.45) || !(H || dry(x, y)) || !free(x, y) || !clear(x, y) || onOwn(x, y, 0.35) || crowded(x, y)) continue; tree(x, y, 0.88 + hash(y, x) * 0.24, kind, H); st.trees++; }
  }
  return st;
}

/** Walls, hedges, fences and rows of posts, in lengths that go down one by one. */
function wallsOf(B, k, P, ok, lite, y0 = 0) {
  if (k === 'riprap') { along(P, 0.55, (p, q, x, z) => { for (let i = 0; i < (lite ? 1 : 3); i++) { const X = x + (hash(x + i, z) - 0.5) * 0.7, Z = z + (hash(z, x + i) - 0.5) * 0.7; B.piece(X, Z, 0.25, (a) => F.boulder(a, 0.17 + 0.16 * hash(X, Z), i ? 0x77756e : 0x8a867c, X, Z, 0)); } }); return; }
  if (k === 'track') { along(P, 1.3, (p, q, x, z, l, ry) => { if (!ok(x, z)) return; B.piece(x, z, 0.6, (a) => a.at(x, y0 + 0.02, z, ry, () => { for (const s of [-0.144, 0.144]) a.box(METAL + 0x8a7f76, l + 0.02, 0.07, 0.028, 0, 0.02, s); if (!lite) for (let i = 0; i < 4; i++) a.box(0x5a4a3c, 0.055, 0.035, 0.5, (i - 1.5) * l / 4, 0, 0); })); }); return; }
  if (lite && (k === 'fence' || k === 'rail' || k === 'bollards')) return;
  if (k === 'bollards') { along(P, 0.42, (p) => { if (ok(p[0], p[1])) B.piece(p[0], p[1], 0.05, (a) => a.at(p[0], y0 + 0.03, p[1], 0, () => F.bollard(a))); }); return; }
  const H = { ret: 0.2, wall: 0.34, hedge: 0.24, low: 0.13 }[k];
  along(P, k === 'fence' || k === 'rail' ? 1.6 : 1.1, (p, q, x, z, l, ry) => {
    if (!ok(x, z)) return;
    B.piece(x, z, l / 2, (a) => {
      if (k === 'rail') a.rail(METAL + 0x5b6368, [p, q], y0 + 0.03, 0.3, 0.4, 0.012);
      else if (k === 'fence') a.rail(METAL + 0x3a4045, [p, q], y0 + 0.03, 0.42, 0.27, 0.01);
      else if (k === 'hedge') a.box('bush', l + 0.04, H + 0.08 * hash(x, z), 0.24, x, y0, z, ry);
      else a.box(k === 'wall' ? 'conc' : 0xb2ada1, l + 0.02, H, k === 'low' ? 0.2 : 0.12, x, y0, z, ry, 0xc4c0b4);
    });
  });
}
