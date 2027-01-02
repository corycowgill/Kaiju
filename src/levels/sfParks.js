// San Francisco's parks and squares: their ground, planting and furniture from the survey (assets/levels/sf_parks.json, made by
// tools/build_sf_parks.py from OpenStreetMap), and what stands in them, drawn by hand (sfSquares.js, sfLombard.js, sfShore.js,
// sfSculpture.js). Units: the layout's, .2 u a metre. +X east, -Z north.
//
// A draw for each kind of thing, not for each thing: the ground is one mesh a surface; walls, hedges, fences, courts and playgrounds
// are pieces of a few meshes, trodden flat one by one (Trample); flowers and shrubs likewise, in leaf cards (Growth); benches, lamps
// and flagpoles are props that tip over (propFall.js); a pavilion or a plinth is a building in a mesh shared by many (oneMesh.js);
// what a kaiju can pull up and throw has a mesh of its own (place with own).
import { Q_LOW } from '../quality.js';
import { mapFile } from '../assetCache.js';
import { drape } from '../groundStand.js';
import * as THREE from 'three';
import { Paint, sfStone, smooth, rect } from './sfPaint.js';
import { hash, slab } from './grantPark.js';
import { OneMesh } from './oneMesh.js';
import { sfGround } from './sfMaterials.js';
import { shrubLeaves } from './sfLandscape.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { furnitureUPM } from '../scale.js';
import { PIER_Y } from './piers.js';
import { squares } from './sfSquares.js';
import { harbor } from './sfHarbor.js';
import { lombard } from './sfLombard.js';
import { sculpture } from './sfSculpture.js';
import { gardens, SOUTH_PARK } from './sfGardens.js';
import { shore } from './sfShore.js';

const TAU = Math.PI * 2;
export const m = (v) => v * 0.2; // metres
let _survey = null, _mats = null;
/** The survey's file, once (null: the city goes without). */
export async function loadParks(url) {
  if (_survey) return _survey;
  try { const r = await mapFile(url); if (r.ok) _survey = await r.json(); } catch (e) { /* no parks */ }
  return _survey;
}
// (footprints that are no houses: the old market's arch in Walton Square, the pavilion of Woh Hei Yuen)
const NOT_HOUSES = new Set(['b1190', 'b1337']);
// where no tree of the survey's may stand: before the works of art, round the carousel
const OPEN = [[-294.4, -311.8, 3.3], [-291.4, -309.6, 2], [-171, 287.3, 1.8], [-168.5, 286.9, 1.8], [-166, 286.5, 1.8], [289.6, 267.6, 3.2], [41.8, 214.6, 3.4], [-63.9, -333.5, 1.7], [-100.6, -343.4, 2.4], [48.3, 238.55, 1.2], [9.2, 12.4, 2.4], [-23.5, -213.5, 3.2], [-29.5, -221.5, 3.4], [-25.5, -217.5, 3.0], [284.2, 67.9, 1.6]];
const open = (x, z) => !OPEN.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2]);
/** How far off the middle of the crooked block of Lombard Street a place is, along it: its beds have their own small trees (sfLombard.js); a redwood and three great crowns hid the bends. */
const lombardSide = (x, z) => (Math.abs((x + 252) * 0.986 - (z + 202.15) * 0.167) < 14.6 ? Math.abs((x + 252) * 0.167 + (z + 202.15) * 0.986) : 99);
/** The layout without what the survey takes the place of: its polygons, the stretches of its paths and the trees in the parks. */
export function clearForParks(L, J) {
  const gone = new Set(J.gone), key = (t) => t[0] + ',' + t[1], mine = new Set([...J.trees, ...J.noTrees].map(key));
  const H = J.harbor, afloat = new Set(H?.gone); // (the marinas' docks lie on the water: sfHarbor.js; of a pier drawn in one with its docks, the pier)
  L.parks = [...L.parks.filter((p) => !gone.has(p.id) && !afloat.has(p.id)), ...(H?.decks || []).map(([id, polygon]) => ({ ...L.parks.find((p) => p.id === id), polygon }))];
  const byHand = new Set([J.lombard?.road, SOUTH_PARK.road, 'road_447']); L.roads = L.roads.filter((r) => !byHand.has(r.id)); // (the crooked block, sfLombard.js, and the lane round South Park, sfGardens.js; Filbert Street is Levi's Plaza from Sansome to Battery)
  for (const k of ['blocks', 'buildings']) if (L[k]) L[k] = L[k].filter((b) => !NOT_HOUSES.has(b.id));
  L.paths = L.paths.flatMap((q, i) => (J.paths[i] ? J.paths[i].map((points) => ({ ...q, points })) : [q]));
  // (Salesforce Park is on the roof of the Transit Center: its lawns, its walks and its stairs lay on the ground under the building. There, paving)
  const hub = ([x, z]) => { const u = (x - 134.3) * 0.7102 - (z - 86.4) * 0.704, v = (x - 134.3) * 0.704 + (z - 86.4) * 0.7102; return Math.abs(u) < 44 && Math.abs(v) < 5.6; };
  L.parks = [...L.parks.filter((p) => !p.polygon.every(hub)), { id: 'transit_center_floor', name: 'Salesforce Transit Center', kind: 'plaza', surface: 'paved', paths: [], polygon: [[-43.5, -5.9], [43.5, -5.9], [43.5, 5.3], [-43.5, 5.3]].map(([u, v]) => [134.3 + u * 0.7102 + v * 0.704, 86.4 - u * 0.704 + v * 0.7102]) }];
  L.paths = L.paths.filter((p) => !p.points.every(hub));
  L.water = L.water.filter((w) => w.id !== 'water_21' && w.id !== 'water_19'); // (nor their basins: the one is up there, the other on the garage's deck at Maritime Plaza)
  if (L.trees) L.trees = L.trees.filter((t) => !mine.has(key(t)) && open(t[0], t[1]) && lombardSide(t[0], t[1]) > 3.3).map((t) => (lombardSide(t[0], t[1]) < 7 && /park|evergreen|plane/.test(t[2]) ? [t[0], t[1], 'street', 0.8] : t[2] === 'park' && t[0] > 172 && t[0] < 199 && t[1] > 240 && t[1] < 267 ? [t[0], t[1], 'plane', 0.8] : t)); // (South Park's are planes)
}

function mats() {
  if (_mats) return _mats;
  const G = (kind, r, g, b, name) => { const q = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), kind); q.color.setRGB(r, g, b); q.name = name; q.userData.shared = true; q.polygonOffset = true; q.polygonOffsetFactor = -1; q.polygonOffsetUnits = -2; return q; };
  _mats = {
    brick: G('plaza', 0.62, 0.36, 0.28, 'SF park brick'), bed: G('lawn', 0.52, 0.5, 0.34, 'SF planting'), sand: G('asphalt', 3.4, 2.75, 1.85, 'SF sand'), gravel: G('asphalt', 1.75, 1.6, 1.42, 'SF ballast'), hedge: G('lawn', 0.42, 0.56, 0.36, 'SF hedge'),
  };
  return _mats;
}

// ---- what is trodden down ----
/** The pieces of a mesh ({ x, z, r, y, at, n }: a run of its vertices, on ground y) go flat where a foot or a blast reaches them. */
function treadable(world, mesh, pieces) {
  const CELL = 6, key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL), cells = new Map(), pos = mesh.geometry.attributes.position; let far = 0;
  for (const p of pieces) { const k = key(p.x, p.z); far = Math.max(far, p.r); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p); }
  world?.fellHooks?.push((x, z, rad) => {
    const R = rad + far; let a = Infinity, b = 0;
    for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
      const c = cells.get(cx * 8192 + cz);
      if (!c) continue;
      for (let i = c.length - 1; i >= 0; i--) {
        const p = c[i];
        if (Math.hypot(p.x - x, p.z - z) > rad + p.r) continue;
        c[i] = c[c.length - 1]; c.pop();
        const A = pos.array, jx = (hash(p.x, p.z) - 0.5) * 0.12, jz = (hash(p.z, p.x) - 0.5) * 0.12;
        for (let v = p.at * 3; v < (p.at + p.n) * 3; v += 3) { A[v] += jx; A[v + 1] = p.y + 0.068 + Math.max(0, A[v + 1] - p.y - 0.05) * 0.1; A[v + 2] += jz; }
        drape(pos, p.at, p.n);
        a = Math.min(a, p.at); b = Math.max(b, p.at + p.n);
      }
    }
    if (b) { pos.addUpdateRange(a * 3, (b - a) * 3); pos.needsUpdate = true; }
  });
}
// (a merged mesh is an instanced mesh of one: it is drawn with the shader the landmarks and the trees have already)
function lay(scene, geometry, mat, name, cast = false) {
  geometry.userData.template = false; // (this run's own)
  const q = new THREE.InstancedMesh(geometry, mat, 1); q.setMatrixAt(0, new THREE.Matrix4());
  q.name = name; q.castShadow = cast; q.receiveShadow = true; q.matrixAutoUpdate = false; q.computeBoundingSphere(); scene.add(q);
  return q;
}
const quarter = (x, z) => (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2); // (the map in four, so that what is behind the player is not drawn)

/** Fixed things drawn with sfPaint, each trodden down for itself. */
export class Trample {
  constructor(lite) { this.lite = lite; this.q = new Map(); }
  piece(x, z, r, ry, draw, y = 0) {
    const k = quarter(x, z); let t = this.q.get(k); if (!t) this.q.set(k, t = { a: new Paint(this.lite), list: [] });
    const at = t.a.P.length / 3; t.a.at(x, y, z, ry, draw); t.list.push({ x, z, r, y, at, n: t.a.P.length / 3 - at });
  }
  // (the lists it was drawn into go with q: they are copied, and what outlives the building holds on to this)
  build(scene, world) { for (const t of this.q.values()) treadable(world, lay(scene, t.a.geometry(), sfStone(), 'park pieces', !this.lite), t.list); this.q.clear(); }
}
/** Shrubs and flowers: cards of leaves set round a dome, lit as the dome is. */
class Growth {
  constructor(lite) { this.lite = lite; this.q = new Map(); }
  /** r, h: its radius and height; tint: what the picture of the leaves is multiplied by; flower: blossom, not leaves; n cards. */
  bush(x, z, r, h, tint, o = {}) {
    const key = (o.flower ? 4 : 0) + (this.lite ? 0 : quarter(x, z)), y0 = o.y || 0, n = o.n || 8, s0 = hash(x, z), s1 = hash(z, x);
    let t = this.q.get(key); if (!t) this.q.set(key, t = { P: [], N: [], U: [], C: [], I: [], list: [], flower: !!o.flower });
    const at = t.P.length / 3, lift = o.flower ? 0.12 : 0;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + s0 * TAU, el = 0.25 + (i + 0.5) / n * 1.2, ce = Math.cos(el), se = Math.sin(el), ca = Math.cos(a), sa = Math.sin(a), nx = se * ca, nz = se * sa;
      const cx = x + nx * r * 0.62, cy = y0 + h * (0.3 + lift + 0.45 * ce), cz = z + nz * r * 0.62, w = r * (o.card || 0.62) * (0.85 + 0.3 * hash(i, s0)), e = 0.75 + 0.35 * ce;
      const ux = -sa, uz = ca, ly = 0.25 + ce * 0.75, ll = Math.hypot(nx, ly, nz) || 1, fx = nx / ll, fy = ly / ll, fz = nz / ll; // (its face out of the dome, leaning up)
      const vx = -uz * fy, vy = uz * fx - ux * fz, vz = ux * fy, v = t.P.length / 3, T = Math.floor(s1 * 4 + i) % 4;
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        t.P.push(cx + (ux * p + vx * q) * w, Math.max(y0 + 0.03, cy + vy * q * w), cz + (uz * p + vz * q) * w);
        t.N.push(nx * 0.7, 0.45 + ce * 0.55, nz * 0.7); t.C.push(tint[0] * e, tint[1] * e, tint[2] * e);
        t.U.push(((T % 2) * 0.5 + 0.007 + (p + 1) * 0.243) * 0.5, Math.floor(T / 2) * 0.5 + 0.007 + (q + 1) * 0.243);
      }
      t.I.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
    t.list.push({ x, z, r, y: y0 > 2 || o.roof ? 0 : y0, at, n: t.P.length / 3 - at }); // (from a roof it comes down to the street)
  }
  build(scene, world) {
    const M = shrubLeaves();
    for (const t of this.q.values()) {
      const g = new THREE.BufferGeometry();
      for (const [k, a, n] of [['position', t.P, 3], ['normal', t.N, 3], ['uv', t.U, 2], ['chiTint', t.C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      g.setIndex(t.I); treadable(world, lay(scene, g, t.flower ? M.bloom : M.leaf, t.flower ? 'park flowers' : 'park shrubs'), t.list);
    }
    this.q.clear();
  }
}
/** Running water: sheets off a lip, jets and arcs, all one mesh; one picture of streaks slides along it. What it runs from takes it along when it goes. */
class Flow {
  constructor() { this.P = []; this.N = []; this.U = []; this.I = []; this.list = []; }
  _strip(rows, k = 1) { // (rows of [left, right] from the top down; k: how fast it runs)
    const v = this.P.length / 3; let d = 0;
    rows.forEach(([a, b], i) => {
      if (i) d += Math.hypot(a[0] - rows[i - 1][0][0], a[1] - rows[i - 1][0][1], a[2] - rows[i - 1][0][2]);
      const w = Math.hypot(b[0] - a[0], b[2] - a[2], b[1] - a[1]);
      this.P.push(...a, ...b); this.N.push(0, 1, 0, 0, 1, 0); this.U.push(0, -d * k, Math.max(0.12, w * 0.7), -d * k);
      if (i) { const e = v + i * 2; this.I.push(e - 2, e, e + 1, e - 2, e + 1, e - 1); }
    });
  }
  _own(o, at) { if (o) this.list.push({ o, at, n: this.P.length / 3 - at }); return this; }
  /** Water over a lip from p to q ([x, z]) at height h0 down to h1, thrown `out` to the right of p..q. */
  sheet(o, p, q, h0, h1, out = 0.06, n = 4) {
    const at = this.P.length / 3, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
    this._strip(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, e = out * t, y = h0 - (h0 - h1) * t * t; return [[p[0] + nx * e, y, p[1] + nz * e], [q[0] + nx * e, y, q[1] + nz * e]]; }), 0.9);
    return this._own(o, at);
  }
  /** An arc from a to b ([x, y, z]), rising `up` over the straight line, w thick at its foot. */
  arc(o, a, b, up, w = 0.035, n = 7) {
    const at = this.P.length / 3, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, px = -(b[2] - a[2]) / l, pz = (b[0] - a[0]) / l;
    const c = (i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; };
    for (const v of [0, 1]) this._strip(Array.from({ length: n + 1 }, (_, i) => { const [x, y, z] = c(i), r = w * (0.5 + i / n); return v ? [[x, y - r, z], [x, y + r, z]] : [[x - px * r, y, z - pz * r], [x + px * r, y, z + pz * r]]; }), 1.4);
    return this._own(o, at);
  }
  /** A jet straight up, h high. */
  jet(o, x, y, z, h, w = 0.05) {
    const at = this.P.length / 3;
    for (const [c, s] of [[1, 0], [0.5, 0.87], [-0.5, 0.87]]) this._strip([[1, 2.6], [0.9, 1.9], [0.55, 1.15], [0, 0.6]].map(([t, r]) => [[x - c * w * r, y + h * t, z - s * w * r], [x + c * w * r, y + h * t, z + s * w * r]]), -1.2);
    return this._own(o, at);
  }
  build(scene, animators) {
    if (!this.I.length) return;
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    g.setIndex(this.I); const M = flowMat(), q = new THREE.Mesh(g, M); q.name = 'park water'; q.matrixAutoUpdate = false; q.receiveShadow = false; scene.add(q);
    const by = new Map(), pos = g.attributes.position; for (const e of this.list) { if (!by.has(e.o)) by.set(e.o, []); by.get(e.o).push(e); }
    const list = [...by]; let t = 0, i = 0;
    animators.push({ update(dt) { M.map.offset.y = (M.map.offset.y + dt * 1.1) % 1; t += dt; if (t < 0.05 || !list.length) return; t = 0; // (one of them a look: nobody counts the frames)
      i = (i + 1) % list.length; const [o, runs] = list[i]; if (!o.destroyed) return;
      for (const e of runs) { pos.array.fill(-50, e.at * 3, (e.at + e.n) * 3); pos.addUpdateRange(e.at * 3, e.n * 3); } pos.needsUpdate = true; list.splice(i, 1); } });
  }
}
let _flow = null;
function flowMat() {
  if (_flow) return _flow;
  const N = 64, D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // (streaks: noise drawn out along the fall)
    const s = 0.5 + 0.5 * Math.sin(x * 0.9 + 1.7 * Math.sin(x * 0.41) + 0.6 * Math.sin(y / N * TAU + x)), k = 0.55 + 0.45 * Math.sin(y / N * TAU * 2 + x * 1.9 + 2 * hash(x, 3)), a = 0.3 + 0.65 * s * k, i = (y * N + x) * 4;
    D.set([196 + 55 * a, 218 + 34 * a, 226 + 27 * a, 255 * Math.min(1, a)], i);
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.userData.shared = true;
  _flow = new THREE.MeshStandardMaterial({ name: 'running water', map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.35, metalness: 0, emissive: 0x56646c }); _flow.userData.shared = true;
  return _flow;
}
// what a bed is planted with: leaves' tints, flowers' tints (the blossom's picture is a pale pink)
export const LEAFS = { dark: [1.15, 1.2, 1], mid: [1.6, 1.6, 1.15], light: [2.2, 2, 1.1], grey: [2.3, 2, 2.1], olive: [2, 1.6, 1], red: [2.6, 0.8, 0.9], clip: [1.35, 1.45, 1] };
export const BLOOMS = { white: [1.02, 1.3, 1.12], red: [0.95, 0.16, 0.16], pink: [1.05, 0.62, 0.8], yellow: [1.05, 1.02, 0.2], orange: [1.05, 0.55, 0.12], blue: [0.42, 0.56, 1.08], violet: [0.56, 0.38, 0.95], magenta: [0.9, 0.24, 0.62] };

// ---- furniture, one drawing each ----
const proto = (draw) => { const a = new Paint(false); draw(a); const g = a.geometry(); g.userData.noTwin = true; return g; };
let _protos = null;
function protos() {
  return _protos ||= {
    // (the parks' lamp: a fluted green post, a frosted acorn under a finial)
    lamp: proto((a) => { const c = smooth(0x24382e); a.lathe(c, [[0.075, 0], [0.075, 0.05], [0.045, 0.12], [0.026, 0.2], [0.02, 0.95], [0.035, 0.98], [0.05, 1.02]], 8).lathe('lit', [[0.05, 0], [0.085, 0.07], [0.075, 0.15], [0.03, 0.21]], 8, 0, 1.02, 0).lathe(c, [[0.045, 0], [0.012, 0.05], [0, 0.1]], 6, 0, 1.22, 0); }),
    flagUS: proto((a) => a.cyl(smooth(0xb4b0a4), 0.06, 0.08, 0.05, 8).flag('us', 2.6, 0, 0, 0, 0.5, 1.15)),
    flagCA: proto((a) => a.cyl(smooth(0xb4b0a4), 0.06, 0.08, 0.05, 8).flag('ca', 2.6, 0, 0, 0, 0.5, 1.15)),
    flagSF: proto((a) => a.cyl(smooth(0xb4b0a4), 0.06, 0.08, 0.05, 8).flag('sf', 2.6, 0, 0, 0, 0.5, 1.15)),
    table: proto((a) => { const w = smooth(0x8a6a46), s = smooth(0x3c4442); a.box(w, 0.5, 0.025, 0.24, 0, 0.235).box(w, 0.5, 0.02, 0.08, 0, 0.14, 0.2).box(w, 0.5, 0.02, 0.08, 0, 0.14, -0.2); for (const x of [-0.16, 0.16]) a.box(s, 0.02, 0.235, 0.03, x, 0, 0).box(s, 0.02, 0.02, 0.42, x, 0.12, 0); }),
    // (a cafe table: a disc on a foot, two chairs)
    cafe: proto((a) => { const s = smooth(0x2f3a38), t = smooth(0xb9bdb8), g = smooth(0x3f6a4c); a.cyl(t, 0.13, 0.13, 0.012, 9, 0, 0.24).cyl(s, 0.012, 0.012, 0.24, 5, 0, 0, 0, { open: 1 }); for (const e of [-1, 1]) a.box(g, 0.13, 0.015, 0.13, e * 0.23, 0.14).box(g, 0.012, 0.15, 0.13, e * 0.295, 0.15).box(s, 0.012, 0.14, 0.012, e * 0.18, 0, 0.05).box(s, 0.012, 0.14, 0.012, e * 0.28, 0, -0.05); }),
    // (the same under a parasol, and one in the green of the cafes)
    shade: proto((a) => { const s = smooth(0x3a3f40); a.cyl(smooth(0xb9bdb8), 0.14, 0.14, 0.012, 9, 0, 0.24).cyl(s, 0.012, 0.012, 0.78, 5, 0, 0, 0, { open: 1 }).lathe(smooth(0xe6dfcc), [[0.46, 0], [0, 0.15]], 8, 0, 0.62, 0, { flat: 1 }).lathe(smooth(0xa89f88), [[0, 0.14], [0.46, -0.004]], 8, 0, 0.62, 0, { flat: 1 }); for (const e of [-1, 1]) a.box(s, 0.13, 0.015, 0.13, e * 0.25, 0.14).box(s, 0.012, 0.15, 0.13, e * 0.315, 0.15); }),
    tent: proto((a) => { const s = smooth(0x9aa0a0), w = smooth(0xe9e7de); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) a.box(s, 0.025, 0.52, 0.025, x, 0, z); a.hip(w, 1.1, 1.1, 0.26, 0, 0.6, 0).at(0, 0, 0, 0, (b) => b.sides(rect(1.1, 1.1), (d, l) => d.pane(w, l, 0.09, 0, 0.515, 0))); const t = smooth(0x6d5a44); a.box(t, 0.9, 0.17, 0.3, 0, 0, 0.32); [0xc85a2a, 0x5a8a3a, 0xd8b03a, 0xa8303a, 0x7a9a4a].forEach((c, i) => a.box(smooth(c), 0.16, 0.05, 0.26, -0.36 + i * 0.18, 0.17, 0.32)); }),
    // (Union Square's: blue tables and chairs)
    blue: proto((a) => { const s = smooth(0x3a68a8); a.cyl(s, 0.12, 0.12, 0.012, 9, 0, 0.24).cyl(s, 0.012, 0.012, 0.24, 5, 0, 0, 0, { open: 1 }); for (const [x, z, r] of [[-0.24, 0.02, 0], [0.2, -0.14, 2.4], [0.12, 0.2, 4.2]]) a.at(x, 0, z, r, (b) => { b.box(s, 0.12, 0.012, 0.12, 0, 0.14).box(s, 0.012, 0.14, 0.12, -0.055, 0.15); for (const e of [-1, 1]) b.box(s, 0.01, 0.14, 0.01, e * 0.05, 0, 0.05).box(s, 0.01, 0.14, 0.01, e * 0.05, 0, -0.05); }); }),
    chess: proto((a) => { const s = smooth(0x9a968a); a.box(s, 0.24, 0.02, 0.24, 0, 0.23).box(s, 0.07, 0.23, 0.07).box(smooth(0x3a3632), 0.15, 0.004, 0.15, 0, 0.25); for (const [x, z] of [[-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]]) a.cyl(s, 0.06, 0.05, 0.14, 7, x, 0, z); }),
    bollard: proto((a) => a.lathe(smooth(0x2c3230), [[0.05, 0], [0.036, 0.03], [0.034, 0.26], [0.045, 0.28], [0.03, 0.34], [0, 0.36]], 7)),
  };
}

/** Everything. c: sf.js's own helpers and what it is building. */
export function buildSfParks(c) {
  const { K, scene, world, J, L, M, D, S, lite, glb, buildings, grid, animators, addBatch, polygonGeom, pointInPoly, tree, piers, blocked, water, onBoat } = c;
  const P = mats(), Y = 0.045, hard = new Trample(lite), green = new Growth(lite), one = new Map(), flat = new Paint(lite), PR = protos(), flow = new Flow();
  const deckY = (x, z) => (piers?.on(x, z) ? PIER_Y : 0);
  const names = new Map(L.landmarks.map((l) => [l.id, l.name]));

  // ---- making things ----
  /** Something that stands and falls: draw(paint) about its own middle, its front +z before the turn ry. o: hp, name, y0 (its floor; a pier's by itself),
   *  own (a mesh of its own: what moves with it), uproot ({ label, power }: it can be pulled up), soft (goes under a foot), tint (its rubble's). */
  const place = (id, x, z, ry, [w, d, h], draw, o = {}) => {
    if (!o.wet && blocked(x, z)) return null; // (wet: it stands in the water)
    const y0 = o.y0 ?? deckY(x, z), cr = Math.abs(Math.cos(ry)), sr = Math.abs(Math.sin(ry)), b = new K.Building(x, z, w * cr + d * sr, w * sr + d * cr, h + y0, { skipWindows: true });
    if (Math.abs(Math.sin(2 * ry)) > 0.05) b.obb = { hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry) };
    b._skipBodyIM = true; b.maxHp = b.hp = o.hp || Math.max(40, Math.round(20 + w * d * h * 6)); b.landmarkId = id; const name = o.name || names.get(id); if (name) b.landmarkName = name;
    b.pendingGLB = id + ' (drawn)'; b.debrisTint = o.tint ?? 0xb3ada3; if (y0 || o.onWater) b.onWater = true;
    if (o.soft ?? h < 1.3) b.crushOnContact = true;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
    const a = new Paint(lite); a.at(0, y0, 0, 0, draw); const g = a.geometry(); g.userData.template = false;
    if (o.uproot) b.uproot = o.uproot;
    if (o.own) {
      const q = new THREE.Mesh(g, sfStone()); q.castShadow = q.receiveShadow = true; q.position.set(x, 0, z); q.rotation.y = ry; q.name = id; q.matrixAutoUpdate = false; q.updateMatrix(); q.userData.procedural = true;
      if (typeof o.own === 'function') { q.matrixAutoUpdate = true; o.own(q, b); }
      scene.add(q); b.customMesh = q;
    } else { const k = quarter(x, z); let q = one.get(k); if (!q) one.set(k, q = new OneMesh(sfStone())); q.add(b, g, x, z, ry); }
    return b;
  };
  /** One of many alike, that tips over: a drawing of sfPaint's, or (name) a model. */
  const put = (geometry, x, z, ry = 0, s = 1, tile = Infinity) => {
    if (blocked(x, z)) return false;
    const y = deckY(x, z); let g;
    if (typeof geometry === 'string') {
      if (!K.hasProp(geometry)) return false;
      g = K.cloneProp(geometry, s); tile = lite ? Infinity : 420;
    } else { g = new THREE.Group(); const q = new THREE.Mesh(geometry, sfStone()); q.receiveShadow = true; g.add(q); g.scale.setScalar(s); }
    g.position.set(x, y, z); g.rotation.y = ry; g.userData.instance = true; g.userData.instanceTile = tile; if (y) g.userData.floor = y;
    scene.add(g); return true;
  };
  const bush = (x, z, r, h, tint, o) => { if (!blocked(x, z)) green.bush(x, z, r, h, tint, { y: deckY(x, z), n: lite ? 5 : 8, ...o }); };
  /** A flowering shrub: leaves, and blossom over them. */
  const bloom = (x, z, r, h, leaf, flower, n = 6) => { bush(x, z, r, h, leaf); bush(x, z, r * 0.98, h, flower, { flower: 1, n: lite ? 3 : n, card: 0.5 }); };
  const boundsOf = (R) => R.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
  const inside = (p, x, z) => pointInPoly(x, z, p[0]) && !p.slice(1).some((h) => pointInPoly(x, z, h));
  /** Points about `step` apart in polygons ([ring, hole..]), jittered; the same ones every time. */
  const scatter = (list, step, f) => {
    for (const p of list) {
      const b = boundsOf(p[0]);
      for (let x = Math.floor(b[0] / step) * step; x < b[2]; x += step) for (let z = Math.floor(b[1] / step) * step; z < b[3]; z += step) {
        const px = x + hash(x, z) * step, pz = z + hash(z, x) * step;
        if (inside(p, px, pz)) f(px, pz, hash(px, pz));
      }
    }
  };
  /** A flat shape in a plain colour (palette): [ring, hole..] at y. */
  const paint = (col, p, y) => flat.add(col, polygonGeom(p[0], y, 1, p.slice(1)));
  const line = (col, pts, w, y) => flat.add(col, LK.ribbon(pts, -w / 2, w / 2, y));
  /** Along a polyline: fn(x, z, ry (its +x along the line), length) for pieces about `step` long. */
  const along = (pts, step, fn) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / step)); if (l < 0.02) continue; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; fn(ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(-(bz - az), bx - ax), l / n); } } };
  /** A low wall along pts, h high, t thick. */
  const wall = (pts, h, t, col, cap = null) => along(pts, 1.6, (x, z, ry, l) => { if (!blocked(x, z)) hard.piece(x, z, l / 2, ry, (a) => { a.box(col, l + 0.01, h, t); if (cap !== null) a.box(cap, l + 0.02, 0.03, t + 0.05, 0, h); }, deckY(x, z)); });
  const railing = (pts, h, col, o = {}) => along(pts, o.bay || 0.9, (x, z, ry, l) => { if (blocked(x, z)) return; hard.piece(x, z, l / 2, ry, (a) => {
    const k = smooth(col); a.box(k, l, 0.022, 0.03, 0, h - 0.022).box(k, l, 0.012, 0.012, 0, h * 0.14).box(k, 0.03, h, 0.03, -l / 2);
    if (o.bars !== 0 && !lite && !Q_LOW) { const n = Math.round(l / (o.bars || 0.1)); for (let i = 1; i < n; i++) a.picket(k, 0.009, h * 0.84, -l / 2 + l * i / n, h * 0.14); } else a.box(k, l, 0.012, 0.012, 0, h * 0.55); }, deckY(x, z)); });
  const steps = (w, pts, y = 0.05) => { // (the hill is not there: a flight lies on the ground, tread by tread)
    along(pts, 0.13, (x, z, ry, l) => flat.at(x, y + 0.004 + deckY(x, z), z, ry, (a) => a.face(smooth(0xb9b5aa), [-l * 0.5, 0, w / 2], [l * 0.24, 0, w / 2], [l * 0.24, 0, -w / 2], [-l * 0.5, 0, -w / 2]).face(smooth(0x77736a), [l * 0.24, 0, w / 2], [l * 0.5, 0, w / 2], [l * 0.5, 0, -w / 2], [l * 0.24, 0, -w / 2])));
  };
  const furn = (h) => h * furnitureUPM(h);
  const bench = (x, z, ry, plain = false) => (plain || !K.hasProp('sf_bench') ? !blocked(x, z) && hard.piece(x, z, 0.3, ry, (a) => a.box(0xb8b2a4, 0.6, 0.13, 0.17), deckY(x, z)) : put('sf_bench', x, z, ry, furn(0.9)));
  const lamp = (x, z) => put(PR.lamp, x, z, hash(x, z) * 3), bin = (x, z) => put('sf_trash_can', x, z, 0, furn(1.1));

  /** A place with axes of its own: u along ry, v to the right of it (south, unturned). What stands there is given in them. */
  const frame = (x0, z0, r) => {
    const C = Math.cos(r), S = Math.sin(r), w = (u, v) => [x0 + u * C + v * S, z0 - u * S + v * C], W = (l) => l.map(([u, v]) => w(u, v));
    const F = { w, W, r, x0, z0,
      hard: (u, v, rad, ry, draw, y) => { const [x, z] = w(u, v); if (!blocked(x, z)) hard.piece(x, z, rad, r + ry, draw, y ?? deckY(x, z)); return F; },
      place: (id, u, v, ry, size, draw, o) => place(id, ...w(u, v), r + ry, size, draw, o), put: (g, u, v, ry = 0, s = 1) => put(g, ...w(u, v), r + ry, s),
      bush: (u, v, ...o) => { bush(...w(u, v), ...o); return F; }, bloom: (u, v, ...o) => { bloom(...w(u, v), ...o); return F; }, lamp: (u, v) => { lamp(...w(u, v)); return F; }, bench: (u, v, ry, plain) => { bench(...w(u, v), r + ry, plain); return F; },
      tree: (u, v, s, kind) => { const [x, z] = w(u, v); if (!blocked(x, z)) tree(x, z, s, kind); return F; },
      poly: (col, l, y = 0.053) => { const [x, z] = w(l[0][0], l[0][1]); paint(col, [W(l)], y + deckY(x, z)); return F; }, rect: (col, u, v, a, b, y, ry = 0) => { const c1 = Math.cos(ry), s1 = Math.sin(ry); return F.poly(col, rect(a, b).map(([p, q]) => [u + p * c1 + q * s1, v - p * s1 + q * c1]), y); },
      disc: (col, u, v, rad, y, n = 20) => F.poly(col, Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * TAU) * rad, v + Math.sin(i / n * TAU) * rad]), y),
      ring: (col, u, v, rad, t, y = 0.053, n = 28, a0 = 0, a1 = TAU) => { line(col, W(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [u + Math.cos(a) * rad, v + Math.sin(a) * rad]; })), t, y); return F; },
      line: (col, l, t, y = 0.053) => { const p = W(l); line(col, p, t, y + deckY(...p[0])); return F; }, wall: (l, ...o) => { wall(W(l), ...o); return F; }, railing: (l, ...o) => { railing(W(l), ...o); return F; }, steps: (t, l) => { steps(t, W(l)); return F; },
      ground: (mat, l, y = Y) => { addBatch(polygonGeom(W(l), y + deckY(...w(...l[0])), 1 / 3), mat); return F; },
      hedge: (u0, v0, u1, v1, h, t) => { const l = Math.hypot(u1 - u0, v1 - v0), nx = -(v1 - v0) / l * t / 2, nz = (u1 - u0) / l * t / 2; hedge(h, [W([[u0 + nx, v0 + nz], [u1 + nx, v1 + nz], [u1 - nx, v1 - nz], [u0 - nx, v0 - nz]])]); return F; },
    };
    return F;
  };
  const hedge = (h, rings) => { const b = boundsOf(rings[0]), x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2; if (!blocked(x, z)) (kit.hedges ||= []).push({ x, z, r: Math.hypot(b[2] - b[0], b[3] - b[1]) / 2, g: slab(rings, deckY(x, z), h, polygonGeom) }); };

  /** What stands on a roof goes down with what is under it: b, a building, or a spot [x, z] whose pieces are trodden. */
  const riders = [], rides = (b, id) => { const on = buildings.find((q) => q.landmarkId === id || q.id === id); if (on) riders.push({ b, on }); };
  animators.push({ update(dt) { if (!riders.length || (riders.t = (riders.t || 0) + dt) < 0.2) return; riders.t = 0; for (let i = riders.length - 1; i >= 0; i--) { const { b, on } = riders[i]; if (!on.destroyed) continue; riders.splice(i, 1); if (b.damage) { if (!b.destroyed) b.damage(Infinity, { x: b.x, y: 1, z: b.z }, world); } else for (const f of world.fellHooks) f(b[0], b[1], 3); } } });
  const kit = { ...c, rides, P, Y, SF: surfaces(c, P), frame, flow, hedge, protoOf: proto, playground, court, diamond, placeWet: (id, x, z, ry, size, draw, o) => place(id, x, z, ry, size, draw, { ...o, wet: true }), hard, green, flat, place, put, bush, bloom, scatter, inside, paint, line, along, wall, railing, steps, bench, lamp, bin, tree, deckY, PR, boundsOf, smooth, rect };

  // ---- ground ----
  const surf = kit.SF;
  const plain = { water: 'pool', turf: smooth(0x4f8a45), court: smooth(0x4a5a58), play: smooth(0x9a5a3e) };
  const ponds = L.water.filter((w) => w.kind === 'pond').map((w) => w.polygon);
  for (const [set, y] of [[J.base, 0.031], [J.ground, Y]]) for (const [k, v] of Object.entries(set)) for (const [list, y0] of [[v.g, 0], [v.d, PIER_Y]]) for (const p of list) {
    if (k === 'water' && ponds.some((q) => pointInPoly(...p[0][0], q) || pointInPoly(...q[0], p[0]))) continue;
    if (surf[k]) addBatch(polygonGeom(p[0], y + y0, 1 / 3, p.slice(1)), surf[k]); else paint(plain[k] ?? plain.play, p, y + y0 + 0.002);
  }
  for (const [w, pts] of J.steps) steps(w, pts);

  // (is there anything but grass within r of here: a grid of the shapes laid on the lawns)
  const HARD = new Map(), hk = (x, z) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  for (const [k, v] of Object.entries(J.ground)) if (k !== 'lawn') for (const p of [...v.g, ...v.d]) { const b = boundsOf(p[0]); for (let x = Math.floor(b[0] / 10 - 0.1); x <= Math.floor(b[2] / 10 + 0.1); x++) for (let z = Math.floor(b[1] / 10 - 0.1); z <= Math.floor(b[3] / 10 + 0.1); z++) { const q = x * 4096 + z; if (!HARD.has(q)) HARD.set(q, []); HARD.get(q).push(p); } }
  const paved = kit.paved = (x, z, r = 0) => (HARD.get(hk(x, z)) || []).some((p) => (r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]).some(([a, b]) => inside(p, x + a, z + b)));

  // ---- what grows ----
  for (const [x, z, kind, s] of J.trees) if (!blocked(x, z) && open(x, z)) tree(x, z, s, kind);
  const beds = [...J.ground.bed?.g || [], ...J.ground.bed?.d || []], rough = J.base.rough?.g || [], BL = Object.values(BLOOMS), LF = [LEAFS.mid, LEAFS.dark, LEAFS.light, LEAFS.mid, LEAFS.grey];
  // (each bed keeps to a few kinds: which, by where it lies)
  scatter(beds, lite ? 1.2 : 0.62, (x, z, q) => {
    const e = hash(Math.floor(x / 5), Math.floor(z / 5)), r = 0.24 + q * 0.2, f = hash(z * 3, x);
    if (f < 0.4) bloom(x, z, r * 0.85, 0.16 + q * 0.16, LF[Math.floor(e * 5)], BL[Math.floor((e * 7 + (f < 0.12 ? 3 : 0)) % 8)]); else bush(x, z, r, 0.2 + q * 0.34, LF[Math.floor(e * 5 + (f > 0.8 ? 2 : 0)) % 5]);
  });
  scatter(rough, lite ? 3.4 : 1.7, (x, z, q) => { if (!paved(x, z, 0.4)) bush(x, z, 0.35 + q * 0.35, 0.28 + q * 0.4, q > 0.7 ? LEAFS.olive : q > 0.35 ? LEAFS.mid : LEAFS.dark); });
  for (const [h, rings] of J.hedges) hedge(h, rings);

  // ---- walls, fences, courts, playgrounds ----
  for (const [h, kind, pts] of J.walls) wall(pts, h, kind === 1 ? 0.02 : 0.07, kind === 1 ? 'glassW' : kind === 2 ? 0x8f5a44 : 0xa8a498);
  for (const [kind, h, pts] of J.fences) {
    if (kind === 'w') along(pts, 0.9, (x, z, ry, l) => { if (!blocked(x, z)) hard.piece(x, z, l / 2, ry, (a) => a.box(smooth(0x7a5f45), l, h, 0.03), deckY(x, z)); });
    else railing(pts, h, kind === 'c' ? 0x7f8886 : 0x20282a, kind === 'c' ? { bay: 1.1, bars: 0.22 } : { bars: 0.11 });
  }
  for (const [sp, x, z, ry, l, w, d] of J.courts) if (!blocked(x, z)) court(kit, sp, x, z, ry, l, w, d ? PIER_Y : 0);
  for (const p of [...J.ground.play?.g || [], ...J.ground.play?.d || []]) playground(kit, p);

  // ---- furniture ----
  for (const [x, z, ry, plain] of inRows(J.bench, L.paths)) bench(x, z, ry, plain);
  for (const [x, z] of J.lamp) lamp(x, z);
  if (!lite) for (const [x, z] of J.bin) bin(x, z);
  if (!lite) for (const [x, z] of J.bollard) put(PR.bollard, x, z);
  for (const [x, z, h] of J.flag) put(PR[hash(x, z) < 0.72 ? 'flagUS' : 'flagCA'], x, z, 0, h / 2.65);
  for (const [x, z] of J.drink) if (!blocked(x, z)) hard.piece(x, z, 0.12, 0, (a) => a.cyl(0x9a968a, 0.05, 0.07, 0.26, 7).cyl('steel', 0.09, 0.06, 0.04, 8, 0, 0.26), deckY(x, z));

  squares(kit); gardens(kit);
  harbor(kit); lombard(kit); sculpture(kit); shore(kit);
  for (const f of c.more || []) f(kit); // (what else stands about, in the same meshes: the streets', sf.js)

  // ---- all of it into the scene ----
  hard.build(scene, world); green.build(scene, world);
  for (const q of one.values()) q.build(scene);
  if (flat.I.length) { const g = flat.geometry(); g.userData.template = false; lay(scene, g, sfStone(), 'park paint'); flat.P = flat.N = flat.U = flat.I = []; }
  if (kit.hedges) hedges(scene, world, kit.hedges, P.hedge);
  flow.build(scene, animators);
  return kit;
}

const surfaces = ({ S, D }, P) => ({ lawn: S.lawn, rough: S.grass, slab: S.walk, path: S.walk, plaza: S.plaza, brick: P.brick, bed: P.bed, gravel: D.gravel, deck: S.deck || D.gravel, sand: P.sand, asphalt: S.asphalt });
/** The benches of a row stand side by side. Where the map's bearings put one behind the other's back, across the path like rungs, they are
 *  turned to face the path they stand at, and one that would then stand in its neighbour is left out. */
export function inRows(list, paths) {
  const rung = list.map(([x, z, ry], i) => list.some(([X, Z, r], k) => { const d = Math.hypot(X - x, Z - z); return k !== i && d < 0.62 && d > 0.02 && Math.abs(Math.cos(r - ry)) > 0.9 && Math.abs((X - x) * Math.sin(ry) + (Z - z) * Math.cos(ry)) / d > 0.75; })), out = [], set = [];
  list.forEach((b, i) => {
    if (!rung[i]) { out.push(b); return; }
    const [x, z, ry, ...rest] = b; if (set.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.72)) return; set.push(b);
    let best = 9, to = null; for (const { points: P } of paths) for (let k = 0; k + 1 < P.length; k++) { const [ax, az] = P[k], dx = P[k + 1][0] - ax, dz = P[k + 1][1] - az, l = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), ex = ax + dx * t - x, ez = az + dz * t - z, d = Math.hypot(ex, ez); if (d < best && d > 0.1) { best = d; to = [ex, ez]; } }
    const q = ry + Math.PI / 2; out.push([x, z, to && Math.sin(q) * to[0] + Math.cos(q) * to[1] < 0 ? q + Math.PI : q, ...rest]);
  });
  return out;
}

function hedges(scene, world, list, mat) {
  const pos = [], nor = [], uv = [], idx = [], pieces = [];
  for (const q of list) { const g = q.g, at = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(at + i); pieces.push({ x: q.x, z: q.z, r: q.r, y: 0, at, n: pos.length / 3 - at }); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const q = new THREE.Mesh(g, mat); q.receiveShadow = true; q.matrixAutoUpdate = false; q.name = 'park hedges'; scene.add(q); treadable(world, q, pieces);
}

/** A court with its lines, l long (x before the turn) and w wide, on ground y0: its nets, hoops and goals stand on it. */
function court(k, sp, x, z, ry, l, w, y0) {
  const { flat, hard } = k, W = smooth(0xe9e7de), y = y0 + 0.052, T = 0.022;
  const F = (fn) => flat.at(x, 0, z, ry, fn), at = (u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)];
  const quad = (a, c, x0, z0, x1, z1, h = y) => a.face(c, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]);
  const box = (a, X, Z) => { quad(a, W, -X, -Z - T / 2, X, -Z + T / 2, y + 0.01); quad(a, W, -X, Z - T / 2, X, Z + T / 2, y + 0.01); quad(a, W, -X - T / 2, -Z, -X + T / 2, Z, y + 0.01); quad(a, W, X - T / 2, -Z, X + T / 2, Z, y + 0.01); };
  const net = (u, half, h) => { const [px, pz] = at(u, 0); hard.piece(px, pz, half, ry + Math.PI / 2, (a) => { a.box(smooth(0x2a3230), half * 2, h * 0.86, 0.008, 0, h * 0.06).box(W, half * 2, 0.022, 0.012, 0, h * 0.92); for (const s of [-1, 1]) a.box(smooth(0x2c4438), 0.03, h * 1.04, 0.03, s * half); }, y0); };
  const hoop = (u, s) => { const [px, pz] = at(u, 0); hard.piece(px, pz, 0.35, ry + (s > 0 ? 0 : Math.PI), (a) => a.box(smooth(0x4a5254), 0.05, 0.62, 0.05).limb(smooth(0x4a5254), [0, 0.6, 0], [-0.24, 0.68, 0], 0.02, 0.02, 4).box(W, 0.015, 0.21, 0.36, -0.25, 0.58).box(smooth(0xb04a28), 0.09, 0.01, 0.09, -0.31, 0.61), y0); };
  const tone = hash(x, z);
  if (sp === 'tennis' || sp.startsWith('tennis;')) {
    const X = Math.min(l / 2 - 0.05, 2.38), Z = Math.min(w / 2 - 0.05, 1.1), S = Z * 0.75;
    F((a) => { quad(a, smooth(0x3b6a58), -l / 2, -w / 2, l / 2, w / 2, y); quad(a, smooth(0x35608a), -X, -Z, X, Z, y + 0.005); box(a, X, Z); for (const s of [-1, 1]) { quad(a, W, -X, s * S - T / 2, X, s * S + T / 2, y + 0.01); quad(a, W, s * X * 0.54 - T / 2, -S, s * X * 0.54 + T / 2, S, y + 0.01); } quad(a, W, -X * 0.54, -T / 2, X * 0.54, T / 2, y + 0.01); }); net(0, Z + 0.12, 0.3);
  } else if (sp === 'pickleball') {
    const X = Math.min(l / 2 - 0.04, 1.34), Z = Math.min(w / 2 - 0.04, 0.61);
    F((a) => { quad(a, smooth(0x3f7a63), -l / 2, -w / 2, l / 2, w / 2, y); quad(a, smooth(0x3a5f94), -X, -Z, X, Z, y + 0.005); box(a, X, Z); for (const s of [-1, 1]) { quad(a, W, s * X * 0.318 - T / 2, -Z, s * X * 0.318 + T / 2, Z, y + 0.01); quad(a, W, s > 0 ? X * 0.318 : -X, -T / 2, s > 0 ? X : -X * 0.318, T / 2, y + 0.01); } }); net(0, Z + 0.06, 0.26);
  } else if (/basketball|multi/.test(sp)) {
    const X = l / 2 - 0.06, Z = w / 2 - 0.06, half = l < w * 1.25; // (a half court has one hoop)
    F((a) => { quad(a, smooth([0x4a6a78, 0x6a4a44, 0x3e6a58][Math.floor(tone * 3)]), -l / 2, -w / 2, l / 2, w / 2, y); box(a, X, Z); if (!half) quad(a, W, -T / 2, -Z, T / 2, Z, y + 0.01);
      for (const s of half ? [1] : [-1, 1]) { const k0 = Math.min(1.16, X * 0.42), kz = Math.min(0.49, Z * 0.35); quad(a, smooth(0x9a5a3a), s > 0 ? X - k0 : -X, -kz, s > 0 ? X : -X + k0, kz, y + 0.005); for (const e of [-1, 1]) quad(a, W, s > 0 ? X - k0 : -X, e * kz - T / 2, s > 0 ? X : -X + k0, e * kz + T / 2, y + 0.01); quad(a, W, s * (X - k0) - T / 2, -kz, s * (X - k0) + T / 2, kz, y + 0.01); }
      if (!half) for (let i = 0; i < 16; i++) { const p = i / 16 * TAU, q = p + TAU / 16, r = 0.36; a.face(W, [Math.cos(p) * r, y + 0.01, -Math.sin(p) * r], [Math.cos(q) * r, y + 0.01, -Math.sin(q) * r], [Math.cos(q) * (r - T), y + 0.01, -Math.sin(q) * (r - T)], [Math.cos(p) * (r - T), y + 0.01, -Math.sin(p) * (r - T)]); } });
    for (const s of half ? [1] : [-1, 1]) hoop(s * (X + 0.02), s);
  } else if (sp === 'volleyball') { F((a) => { box(a, l / 2 - 0.05, w / 2 - 0.05); }); net(0, w / 2, 0.55); } else if (sp === 'four_square') F((a) => { quad(a, smooth(0x5a6e78), -l / 2, -w / 2, l / 2, w / 2, y); box(a, l / 2 - 0.02, w / 2 - 0.02); quad(a, W, -T / 2, -w / 2, T / 2, w / 2, y + 0.01); quad(a, W, -l / 2, -T / 2, l / 2, T / 2, y + 0.01); });
  else if (/soccer|rugby/.test(sp)) { const X = l / 2 - 0.25, Z = w / 2 - 0.25; F((a) => { box(a, X, Z); quad(a, W, -T / 2, -Z, T / 2, Z, y + 0.01); }); for (const s of [-1, 1]) { const [px, pz] = at(s * X, 0); hard.piece(px, pz, 0.5, ry + Math.PI / 2, (a) => a.box(W, 1, 0.025, 0.025, 0, 0.44).box(W, 0.025, 0.45, 0.025, -0.5).box(W, 0.025, 0.45, 0.025, 0.5), y0); } } else if (sp === 'boules') { for (const s of [-1, 1]) { k.wall([at(-l / 2, s * w / 2), at(l / 2, s * w / 2)], 0.06, 0.05, smooth(0x7a5f45)); } } else if (sp === 'skateboard') {
    // (UN Plaza's skate park of 2023: ledges, a kicker, rails)
    F((a) => quad(a, smooth(0x8d9294), -l / 2, -w / 2, l / 2, w / 2, y)); const C = 0xa7a9a6;
    for (const [u, v, r, fn] of [[-l * 0.32, 0, 0.6, (a) => a.box(C, 1, 0.09, 0.3)], [-l * 0.1, w * 0.2, 0.5, (a) => a.box('steel', 0.9, 0.02, 0.02, 0, 0.12).box('steel', 0.02, 0.12, 0.02, -0.4).box('steel', 0.02, 0.12, 0.02, 0.4)], [l * 0.12, -w * 0.1, 0.5, (a) => a.box(C, 0.6, 0.13, 0.4).face(C, [-0.7, 0.005, 0.2], [-0.3, 0.13, 0.2], [-0.3, 0.13, -0.2], [-0.7, 0.005, -0.2]).face(C, [0.3, 0.13, 0.2], [0.7, 0.005, 0.2], [0.7, 0.005, -0.2], [0.3, 0.13, -0.2])], [l * 0.36, 0, 0.6, (a) => a.box(C, 0.24, 0.16, 0.9).box(C, 0.4, 0.08, 0.9, -0.2)]]) { const [px, pz] = at(u, v); hard.piece(px, pz, r, ry, fn, y0); }
  } else if (sp.includes('baseball')) diamond(k, x, z, ry, l, w, y0);
}
/** A baseball field in a box: home in the corner away from the field's middle; its skin, bases, lines and backstop. */
function diamond(k, x, z, ry, l, w, y0, corner = null) {
  const { flat, hard } = k, y = y0 + 0.05, B = Math.min(l, w) * 0.42, W = smooth(0xece9e0), q = corner ?? [[-1, 1], [1, 1], [1, -1], [-1, -1]][Math.floor(hash(x, z) * 4)];
  const [sx, sz] = q, hx = sx * (l / 2 - 0.5), hz = sz * (w / 2 - 0.5), P = (u, v) => [hx - sx * u, y + 0.006, hz - sz * v], quad = (a, c, ...p) => (sx * sz < 0 ? a.face(c, ...p) : a.face(c, ...p.slice().reverse()));
  flat.at(x, 0, z, ry, (a) => {
    const n = 10, R = B * 1.32, arc = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI / 2; return [Math.cos(t) * R, Math.sin(t) * R]; });
    for (let i = 0; i < n; i++) quad(a, smooth(0xa87a52), P(-0.25, -0.25), P(...arc[i]), P(...arc[i + 1]));
    const G = (p) => [p[0], p[1] + 0.006, p[2]], O = (p) => [p[0], p[1] + 0.012, p[2]];
    quad(a, smooth(0x55843e), G(P(0.25, 0.25)), G(P(B * 0.86, 0.25)), G(P(B * 0.86, B * 0.86)), G(P(0.25, B * 0.86)));
    for (const [u, v] of [[0, 0], [B, 0], [B, B], [0, B]]) quad(a, W, O(P(u - 0.06, v - 0.06)), O(P(u + 0.06, v - 0.06)), O(P(u + 0.06, v + 0.06)), O(P(u - 0.06, v + 0.06)));
    quad(a, smooth(0xa87a52), O(P(B * 0.42, B * 0.42)), O(P(B * 0.58, B * 0.42)), O(P(B * 0.58, B * 0.58)), O(P(B * 0.42, B * 0.58)));
    for (const s of [0, 1]) { const E = (u, v) => O(s ? P(v, u) : P(u, v)); (s ? (p) => quad(a, W, ...p.reverse()) : (p) => quad(a, W, ...p))([E(0.05, -0.012), E(l * 0.9, -0.012), E(l * 0.9, 0.012), E(0.05, 0.012)]); }
  });
  // (the backstop, chain link on posts, round home)
  const T = (u, v) => { const p = P(u, v); return [x + p[0] * Math.cos(ry) + p[2] * Math.sin(ry), z - p[0] * Math.sin(ry) + p[2] * Math.cos(ry)]; };
  k.railing([T(1.4, -0.4), T(-0.2, -0.4), T(-0.4, -0.2), T(-0.4, 1.4)], 0.8, 0x7f8886, { bay: 0.8, bars: 0.16 });
  hard.piece(...T(1.6, -0.36), 0.5, ry, (a) => a.box(smooth(0x6a7a70), 0.9, 0.12, 0.12), y0);
}
/** A playground in a polygon: a tower with slides, swings, a net to climb, riders on springs, as many as there is room for. */
function playground(k, p) {
  const { hard, boundsOf, inside, deckY, blocked } = k, b = boundsOf(p[0]), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, at = [];
  const area = (b[2] - b[0]) * (b[3] - b[1]); if (area < 1.2) return;
  const C = [[0xd8442f, 0xf0b63a, 0x2f6fae], [0x3f8a5a, 0xe08a2c, 0x4a4f52], [0x2f8fa0, 0xd94f7c, 0xf2d24a]][Math.floor(hash(cx, cz) * 3)].map(smooth), POST = smooth(0x5b6266);
  const KIT = [
    [1.15, (a) => { for (const [u, h] of [[-0.34, 0.42], [0.34, 0.6]]) { for (const s of [-1, 1]) for (const e of [-1, 1]) a.box(POST, 0.035, h + 0.42, 0.035, u + s * 0.2, 0, e * 0.2); a.box(C[2], 0.44, 0.03, 0.44, u, h).hip(C[0], 0.56, 0.56, 0.2, u, h + 0.42, 0); for (const e of [-1, 1]) a.box(C[1], 0.4, 0.12, 0.015, u, h + 0.04, e * 0.2); }
      a.at(0, 0, 0, 0, (d) => d.box(C[1], 0.32, 0.03, 0.2, 0, 0.44)); a.face(C[1], [0.56, 0.6, 0.12], [1.3, 0.06, 0.12], [1.3, 0.06, -0.12], [0.56, 0.6, -0.12]).face(C[1], [1.3, 0.055, 0.12], [0.56, 0.59, 0.12], [0.56, 0.59, -0.12], [1.3, 0.055, -0.12]); for (const s of [-1, 1]) a.face(C[0], [0.56, 0.6, s * 0.12], [1.3, 0.06, s * 0.12], [1.3, 0.13, s * 0.12], [0.56, 0.69, s * 0.12]).face(C[0], [1.3, 0.06, s * 0.12], [0.56, 0.6, s * 0.12], [0.56, 0.69, s * 0.12], [1.3, 0.13, s * 0.12]);
      for (let i = 0; i < 5; i++) a.box(POST, 0.05, 0.015, 0.3, -0.6 - i * 0.05, 0.38 - i * 0.075); }],
    [0.8, (a) => { for (const s of [-1, 1]) for (const e of [-1, 1]) a.limb(C[0], [s * 0.62, 0.62, 0], [s * 0.7, 0, e * 0.26], 0.018, 0.018, 5); a.limb(C[0], [-0.64, 0.62, 0], [0.64, 0.62, 0], 0.02, 0.02, 5); for (const u of [-0.32, 0, 0.32]) { for (const e of [-1, 1]) a.box(POST, 0.006, 0.44, 0.006, u + e * 0.055, 0.18, 0.02); a.box(smooth(0x26292b), 0.13, 0.015, 0.06, u, 0.17, 0.02); } }],
    [0.75, (a) => { a.cyl(POST, 0.02, 0.025, 0.95, 6); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, u = t + TAU / 8; a.limb(C[0], [0, 0.94, 0], [Math.cos(t) * 0.6, 0.02, Math.sin(t) * 0.6], 0.009, 0.009, 3); for (const f of [0.3, 0.55, 0.78]) a.limb(C[0], [Math.cos(t) * 0.6 * f, 0.94 - 0.92 * f, Math.sin(t) * 0.6 * f], [Math.cos(u) * 0.6 * f, 0.94 - 0.92 * f, Math.sin(u) * 0.6 * f], 0.007, 0.007, 3); } }],
    [0.4, (a) => a.lathe(POST, [[0.05, 0], [0.035, 0.03], [0.05, 0.06], [0.035, 0.09], [0.05, 0.12]], 6).box(C[1], 0.34, 0.12, 0.07, 0, 0.12).box(C[0], 0.09, 0.13, 0.07, 0.15, 0.22).box(POST, 0.015, 0.015, 0.18, 0.08, 0.27)],
    [0.55, (a) => a.cyl(C[2], 0.34, 0.34, 0.03, 12, 0, 0.05).cyl(POST, 0.03, 0.03, 0.22, 6).cyl(C[1], 0.12, 0.12, 0.02, 10, 0, 0.21)],
  ];
  const free = (x, z, r) => !blocked(x, z) && at.every(([a, c, q]) => Math.hypot(a - x, c - z) > r + q) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([u, v]) => inside(p, x + u * 0.8, z + v * 0.8));
  let n = 0; const most = Math.min(14, Math.max(2, Math.round(area / 5)));
  for (let i = 0; i < 90 && n < most; i++) {
    const [r, draw] = KIT[n === 0 ? 0 : i % 3 === 0 ? 3 : 1 + (n + i) % 4], x = b[0] + hash(i, cx) * (b[2] - b[0]), z = b[1] + hash(cz, i) * (b[3] - b[1]);
    if (!free(x, z, r)) continue;
    at.push([x, z, r]); n++; hard.piece(x, z, r, hash(x, z) * TAU, draw, deckY(x, z));
  }
}
/** A geometry in more than one colour: col(x, y, z) of a triangle's middle. */
export function tinted(a, g, col, x = 0, y = 0, z = 0, ry = 0) {
  const G = g.index ? g.toNonIndexed() : g, P = G.attributes.position, N = G.attributes.normal, by = new Map();
  for (let i = 0; i < P.count; i += 3) { const c = col((P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3); let l = by.get(c); if (!l) by.set(c, l = { p: [], n: [] }); for (let k = i; k < i + 3; k++) { l.p.push(P.getX(k), P.getY(k), P.getZ(k)); l.n.push(N.getX(k), N.getY(k), N.getZ(k)); } }
  for (const [c, l] of by) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3)); a.add(c, q, x, y, z, ry); }
  g.dispose(); if (G !== g) G.dispose(); return a;
}
/** A pedestal in the old manner: steps, a foot, its die and a cap; h in all. */
export function pedestal(a, c, w, h, d = w, o = {}) {
  let y = 0; const n = o.steps ?? 1; for (let i = 0; i < n; i++) { const k = 0.24 * (n - i); a.box(o.sc ?? c, w * 1.2 + k, 0.05, d * 1.2 + k, 0, y); y += 0.05; }
  const H = h - y; a.box(c, w * 1.2, H * 0.12, d * 1.2, 0, y).box(c, w * 1.08, H * 0.06, d * 1.08, 0, y + H * 0.12).box(c, w, H * 0.68, d, 0, y + H * 0.18).box(c, w * 1.08, H * 0.05, d * 1.08, 0, y + H * 0.86).box(c, w * 1.18, H * 0.09, d * 1.18, 0, y + H * 0.91);
  if (o.plate) a.pane('bronze', w * 0.5, H * 0.24, 0, y + H * 0.42, d / 2 + 0.012); return a;
}
export { court, diamond, playground };
