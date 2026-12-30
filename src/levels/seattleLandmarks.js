// Seattle's landmark buildings that are built here and not loaded: which they are, which lots and models of the map they stand in
// for, and their raising. Each is a row of one of the lists below (seattleCenter.js, seattleHalls.js, seattleDowntown.js, seattleCore.js,
// seattleShore.js, seattleSouth.js, seattleNorth.js, seattleTown.js, seattleStone.js, seattleNamed.js, seattleHigh.js): { id, name, x, z, rot, w, d, h, make(a, o) }, where make puts it together about its own middle, its front to
// +z, in a Skin (seattleKit.js). Units: .2 u a metre. +X east, -Z north.
//   hp, tint (its rubble), rooms ('halls', 'hotel', 'offices': else it is hollow, unless greatRooms.js has a row for it)
//   minor: small, one draw with its neighbours, falls whole; soft: a step on it is enough; wet: over the water on purpose
//   moving: what turns on it (moves, below)
//   pull: { label, power }: pulled up whole and thrown; metal: its pieces ring; desk: not on phones; fixed: it stands to the inch (a rail runs into it): not drawn in from the streets; map: false: no place on the map (a canopy, a bridge); high: it hangs over the ground, trees may stand under it; is: a part of that landmark; site: [x, z, w, d]: the whole of one that is built in parts, for the map
import * as THREE from 'three';
import { OneMesh } from './oneMesh.js';
import { Skin, skin, clearGlass } from './seattleKit.js';
import { CENTER, CENTER_GROUND } from './seattleCenter.js';
import { DOWNTOWN } from './seattleDowntown.js';
import { CORE, MOVED } from './seattleCore.js';
import { HALLS, HALLS_GROUND, POOL } from './seattleHalls.js';
import { SHORE, SHORE_GROUND, SHORE_MOVED, DROP } from './seattleShore.js';
import { SOUTH, SOUTH_GROUND, SOUTH_DROP } from './seattleSouth.js';
import { NORTH, NORTH_GROUND } from './seattleNorth.js';
import { TOWN } from './seattleTown.js';
import { OLD } from './seattleStone.js';
import { NAMED } from './seattleNamed.js';
import { HIGH, HIGH_GROUND } from './seattleHigh.js';
import { CENTER_ART, SCULPTURE_ART } from './seattleMonuments.js';
import { WATERFRONT_WORKS, SCULPTURE_WORKS, FREIGHT, LAKE_WORKS } from './seattleParkWorks.js';
import { TERMINAL } from './seattleTerminal.js';
import { SPANS, SPANS_BEYOND } from './seattleSpans.js';
import { SHIPS } from './seattleBoats.js';
import { SQUARES, wedgeGround } from './seattleSquares.js';

const AREAS = [[CENTER, CENTER_GROUND], [HALLS, HALLS_GROUND], [DOWNTOWN], [CORE], [SHORE, SHORE_GROUND], [SOUTH, SOUTH_GROUND], [NORTH, NORTH_GROUND], [TOWN], [OLD], [NAMED], [HIGH, HIGH_GROUND], [CENTER_ART], [WATERFRONT_WORKS], [SCULPTURE_WORKS], [SCULPTURE_ART], [FREIGHT], [TERMINAL], [SPANS, SPANS_BEYOND], [LAKE_WORKS], [SHIPS], [SQUARES, wedgeGround]];
const PUT = { ...MOVED, ...SHORE_MOVED, calder_eagle: { x: -202.3, z: -174.9 } }; // (the Eagle on its lawn: Elliott Avenue is wider here)
const ALL = AREAS.flatMap((a) => a[0]);
/** The landmarks built here (the level's own loop leaves them out). */
export const OWN = new Set(ALL.map((o) => o.id));
// What makes room for them: landmarks of the map, one-offs with a model (seattle_heroes.js), plain lots
const GONE_LM = new Set(ALL.flatMap((o) => o.instead || [])), GONE_HERO = new Set(ALL.flatMap((o) => o.heroes || [])), GONE_LOT = new Set(ALL.flatMap((o) => o.lots || []));

/** Is this model of the map's (a landmark's, a one-off's) not wanted any more? */
export const stoodIn = (id) => OWN.has(id) || GONE_LM.has(id) || GONE_HERO.has(id);

/** Is this place on one of them, or within k of its walls? (trees, lamps) */
const BOXES = ALL.filter((o) => !o.high).map((o) => [o.x, o.z, o.w / 2, o.d / 2, Math.cos(o.rot || 0), Math.sin(o.rot || 0)]);
export const onOwn = (x, z, k = 0.6) => BOXES.some(([X, Z, w, d, c, s]) => { const p = x - X, q = z - Z; return Math.abs(p) < 60 && Math.abs(q) < 60 && Math.abs(p * c - q * s) < w + k && Math.abs(p * s + q * c) < d + k; });

/** Before the map is worked out: their places on it, and what they replace taken off. heroes: every one-off there is. */
export function settleLandmarks(raw, heroes) {
  const was = new Map(raw.landmarks.map((l) => [l.id, l]));
  // (the Monorail as it runs, through the museum and into its station: the map broke it off at the wall)
  if (raw.monorail?.beams) {
    const long = raw.monorail.beams.filter((b) => b.length > 5), join = [[[-83.18, -280.43], [-84.31, -281.4], [-85.53, -282.26], [-86.82, -283], [-88.17, -283.61], [-89.58, -284.1], [-91.02, -284.45], [-92.5, -284.67], [-103.85, -284.45], [-111.51, -284.25]], [[-83.73, -279.86], [-84.8, -280.77], [-85.95, -281.59], [-87.18, -282.29], [-88.46, -282.88], [-89.8, -283.34], [-91.17, -283.67], [-92.44, -283.9], [-96.19, -283.84], [-103.79, -283.03], [-111.37, -282.28]]];
    if (long.length === 2 && long.every((b) => b[0][1] < -279)) raw.monorail = { ...raw.monorail, beams: long.map((b, i) => [...join[i].slice().reverse(), ...b]), stations: [] };
  }
  raw.water = raw.water.map((w) => (POOL[w.id] ? { ...w, polygon: POOL[w.id] } : w));
  raw.parks = raw.parks.filter((p) => !DROP.has(p.id) && p.id !== 'park_400' && p.id !== 'park_453' && !SOUTH_DROP.includes(p.id));
  raw.landmarks = [...raw.landmarks.filter((l) => !OWN.has(l.id) && !GONE_LM.has(l.id)).map((l) => (PUT[l.id] ? { ...l, ...PUT[l.id] } : l)),
    ...ALL.filter((o) => o.map !== false).map((o) => ({ id: o.id, name: o.name || was.get(o.id)?.name || o.id, ...(o.site ? { x: o.site[0], z: o.site[1], rot: 0, w: o.site[2], d: o.site[3] } : { x: o.x, z: o.z, rot: o.rot || 0, w: o.w, d: o.d }), height: o.h, heightMetres: o.h / 0.2, kind: 'building' }))];
  // (a one-off that is not built any more leaves its lots to what is built here)
  const gone = new Set([...GONE_LOT, ...heroes.filter((h) => stoodIn(h.id)).flatMap((h) => h.replaces)]);
  raw.buildings = raw.buildings.filter((o) => !gone.has(o.id));
}

/** How far each side of a building ([-x, +x, -z, +z] in its own frame) has to draw in to leave a pavement along the streets, which are a little
 *  wider here than on the ground. Half the way at most of `most`. */
const PAVE = 0.45;
export function drawIn(o, roads, most = 1.7) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), reach = Math.hypot(o.w, o.d) / 2 + 6, near = [], cut = [0, 0, 0, 0];
  for (const r of roads) { if (r.expressway || r.kind === 'alley' || r.kind === 'path') continue; for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < reach) near.push([ax, az, dx, dz, r.width / 2 + PAVE]); } }
  const hit = (u, v) => { const x = o.x + u * c + v * s, z = o.z - u * s + v * c; return near.some(([ax, az, dx, dz, w]) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z) < w; }); };
  for (let k = 0; k < 4; k++) { const g = k % 2 ? 1 : -1, along = k < 2 ? o.d : o.w, half = (k < 2 ? o.w : o.d) / 2; let q = 0; for (; q < most; q += 0.1) { let n = 0; for (let i = 0; i <= 12; i++) { const a = (i / 12 - 0.5) * along * 0.74; if (k < 2 ? hit(g * (half - q), a) : hit(a, g * (half - q))) n++; } if (n < 2) break; } cut[k] = q; }
  return cut;
}

/** A part that turns on its own (moving: [{ at, ry, make(a), turn(mesh, t) }]): a mesh of its own on the building's, still while nobody looks at it. */
function moves(p, m, b, c) {
  const a = new Skin(); p.make(a); const q = a.build().children[0], g = new THREE.Group(); let t = 40, seen = true; g.position.set(...p.at); g.rotation.y = p.ry || 0; g.add(q); m.add(g);
  q.onBeforeRender = () => { seen = true; };
  c.animators.push({ update(dt) { if (!seen || b.destroyed || b._st) return; seen = false; t += dt; p.turn(q, t); } });
}

/** Puts them up. c: { K, scene, buildings, grid, lite, high, winter, names, roads, free(x, z, hw, hd): is the ground clear of the Title Match } */
export function raiseLandmarks(c) {
  const { K, scene, buildings, grid, lite, names, free, roads } = c;
  let tris = 0; const warm = new Set(), c1 = { ...c, lite: true }; // (plain(x, z): so far from the Title Match, which nobody leaves, that what phones have will do)
  for (const [list, ground] of AREAS) {
    const one = new OneMesh(skin());
    for (const o0 of list) {
      let o = o0; if (lite && o.desk) continue;
      let fx = 1, fz = 1; const r = o.rot || 0;
      if (!o.fixed && !o.bridge) { const [a, b, e, f] = drawIn(o, roads); if (a + b + e + f > 0) { const u = (a - b) / 2, v = (e - f) / 2; fx = 1 - (a + b) / o.w; fz = 1 - (e + f) / o.d; o = { ...o, x: o.x + u * Math.cos(r) + v * Math.sin(r), z: o.z - u * Math.sin(r) + v * Math.cos(r), w: o.w * fx, d: o.d * fz, cut: [a, b, e, f] }; } }
      const k = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), aw = o.w * k + o.d * s, ad = o.w * s + o.d * k;
      if (!free(o.x, o.z, aw / 2, ad / 2)) continue;
      const far = !lite && !!c.plain && c.plain(o.x, o.z), a = new Skin(lite || far); o.make(a, far ? c1 : c); if (lite && o.moving) for (const p of o.moving) a.at(...p.at, p.ry || 0, p.make); tris += a.tris; // (what moves stands still on phones)
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true });
      if (s > 0.02 && k > 0.02) b.obb = { hw: o.w / 2, hd: o.d / 2, c: Math.cos(r), s: Math.sin(r) };
      b._skipBodyIM = true; b.maxHp = b.hp = o.hp || Math.max(o.minor ? 24 : 100, Math.round(o.h * 3 + o.w * o.d * 0.05)); b.landmarkId = o.is || o.id;
      const name = names.get(o.id) || o.name; if (name) b.landmarkName = name;
      b.pendingGLB = o.id + ' (procedural)'; b.debrisTint = o.tint || 0xb8b2a4;
      if (o.soft) b.crushOnContact = true; if (o.rooms) b.furnished = o.rooms; if (o.wet) b.onWater = true; if (o.pull) b.uproot = o.pull; if (o.metal) b.destructionMaterial = 'metal'; if (o.bridge) b.isBridge = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b); if (o.run) o.run(b, c, o);
      const m = a.build(); if (fx !== 1 || fz !== 1) for (const q of m.children) q.geometry.scale(fx, 1, fz);
      b.drawnIn = o.cut;
      if (lite || (o.minor && !o.moving && m.children.length === 1)) { one.add(b, m.children[0].geometry, o.x, o.z, r); continue; }
      m.position.set(o.x, 0, o.z); m.rotation.y = r; m.name = o.id; m.userData.procedural = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); b.customMesh = m;
      if (o.moving) for (const p of o.moving) moves(p, m, b, c);
      // (the pieces such a building breaks into are drawn with copies of its materials: one of each shown to the loading screen's warm-up)
      if (o.h >= 5) for (const q of m.children) if (!warm.has(q.material)) { warm.add(q.material); const im = new THREE.InstancedMesh(q.geometry, q.material, 1); im.setMatrixAt(0, m.matrix); im.castShadow = im.receiveShadow = q.castShadow; (b._warmSlots ||= []).push({ im, idx: 0 }); }
    }
    one.build(scene);
    if (ground) { const a = new Skin(lite); ground(a, c); const m = a.build(); if (m.children.length) { const q = m.children[0]; q.castShadow = false; q.receiveShadow = true; q.matrixAutoUpdate = false; q.updateMatrix(); q.name = 'forecourts'; scene.add(q); } }
  }
  return tris;
}
