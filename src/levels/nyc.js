// New York City: Midtown Manhattan from the Hudson to the East River, about
// 30th to 72nd Street (Penn Station and the Empire State Building to the
// south end of Central Park), built from assets/levels/nyc_layout.json (DC's
// schema: game units, 0.2 u/m, +X east, +Z south; the street grid keeps its
// real ~29 deg turn from true north). Follows buildNyc and shares Chicago's
// helpers, materials, water and ring (chicago.js LEVEL_KIT, chicago_water.js,
// chicago_arena.js at the layout's ring site); the NYC specifics are the
// supertall massing, the avenue canyons' block kit, Central Park and the
// surround (the rest of Manhattan, New Jersey, Queens).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { nycGround, nycFacade, tickNycMaterials, createNycTrees, nycWater } from './nycMaterials.js';
import { configureChicagoWear } from './chicagoMaterials.js';
import { isMobile } from '../quality.js';
import { furnitureUPM } from '../scale.js';
import { parkCars } from './parkedCars.js';
import { cityLights } from './signals.js';
import { crown } from './outskirts.js';
import { assetURL, mapFile, mapFilesAhead, PictureLoader } from '../assetCache.js';
import { splashPool } from './chicago_harbor.js';
import { bakeShoreField, makeWaterMaterial, waterUniforms, waterFX, calmWater } from './chicago_water.js';
import { buildArena, arenaNoTree, setArenaSite } from './chicago_arena.js';
import { setLookLayerKey } from '../look.js';
import { NYC_LOOK } from './nycLook.js';
import { NYC_BASE, NYC_LANDMARK_GLBS, NYC_GENERIC_GLBS, NYC_PROP_GLBS, NYC_VEHICLE_GLBS, NYC_KIT_GLBS, NYC_PIER_GLBS, NYC_PIER_LOTS } from './nycManifest.js';
import { NYC_HEROES, NYC_HEROES_FAR } from './nyc_heroes.js';
import { settleLots } from './lots.js';
import { OWN, OWN_IDS, ADDED, MOVED, RETIRED, LOTS_OUT, HIGH_LINE_STRIPS, CLEAR, FITTED, fitted, leftOf, cutLots } from './nycOwn.js';
import { buildNycOwn } from './nycLandmarks.js';
import { parksInLayout, layParkGround } from './nycParkGround.js';
import { streetsInLayout, builtMap, walksOf } from './nycStreets.js';
import { dressStreets } from './nycFurniture.js';
import { buildTimesSquare } from './nycSquare.js';
import { buildMalls, buildGreenway } from './nycMalls.js';
import { buildYard, YARD_LOT } from './nycYard.js';
import { buildTunnels } from './nycDecks.js';
import { buildCuts, openCuts, sinkCars } from './nycCuts.js';
import { buildLots } from './nycLots.js';
import { buildPeople } from './nycPeople.js';
import { buildRiders, drivesOf } from './nycRiders.js';
import { loadFestivalPeople } from './festivalPeople.js';
const _TINT = { get() { return _stoneOf(this.glbUrl || this._pick); } };

let _parkTones = null;
/** A house of Central Park, w along x and d along z, h to its ridge: brick on a stone foot under a hipped slate roof. */
function parkHouse(w, d, h, kind) {
  const tone = (c) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.shared = true; return m; };
  const T = _parkTones ||= { brick: tone(0x8a5140), stone: tone(0xb3a890), buff: tone(0xa38f72), slate: tone(0x545d60), copper: tone(0x5f8a78), glass: tone(0x25323b), white: tone(0xd6d2c6) };
  const m = new LK.Massing(), wall = [T.brick, T.buff, T.stone][kind], trim = kind === 2 ? T.white : T.stone, H = h * 0.6;
  m.box(wall, w, H, d); m.box(trim, w + 0.08, 0.12, d + 0.08); m.box(trim, w + 0.1, 0.07, d + 0.1, 0, H - 0.07);
  for (const [len, across, turn] of [[w, d, 0], [d, w, 1]]) for (let i = 0, n = Math.max(1, Math.round(len / 0.85)); i < n; i++) for (const e of [-1, 1]) {
    const u = -len / 2 + (i + 0.5) * len / n, v = e * (across / 2 + 0.01), door = !turn && i === n >> 1, y = door ? 0.12 : H * 0.36, tall = door ? H * 0.62 : H * 0.42, wide = Math.min(door ? 0.42 : 0.34, len / n * 0.6);
    const put = (mat, a, b, y0, out) => m.box(mat, turn ? out : a, b, turn ? a : out, turn ? v : u, y0, turn ? u : v);
    put(trim, wide + 0.12, tall + 0.1, y - 0.05, 0.05); put(T.glass, wide, tall, y, 0.08);
  }
  // the roof: four slopes to a ridge along the longer side, over the walls a little
  const [L, W] = w >= d ? [w / 2 + 0.16, d / 2 + 0.16] : [d / 2 + 0.16, w / 2 + 0.16], r = Math.max(0, L - W), R = h - H;
  const pos = [], idx = [], face = (...p) => { const v = pos.length / 3; for (const q of p) pos.push(...q); for (let i = 2; i < p.length; i++) idx.push(v, v + i - 1, v + i); };
  face([-L, 0, W], [L, 0, W], [r, R, 0], [-r, R, 0]); face([L, 0, -W], [-L, 0, -W], [-r, R, 0], [r, R, 0]);
  face([L, 0, W], [L, 0, -W], [r, R, 0]); face([-L, 0, -W], [-L, 0, W], [-r, R, 0]); face([-L, 0, -W], [L, 0, -W], [L, 0, W], [-L, 0, W]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  m.add(kind === 2 ? T.copper : T.slate, g, 0, H, 0, w >= d ? 0 : Math.PI / 2);
  if (w * d > 12) m.box(wall, 0.34, R + 0.25, 0.34, w >= d ? r * 0.6 : 0, H, w >= d ? 0 : r * 0.6);
  return m.build();
}

/** A one-off model drawn in to a plot w by d, in the frame of the streets (r): in units, about its middle. */
function drawnIn(tpl, w, d, r, S, plain) {
  if (!tpl) return null; const out = new THREE.Group(), l = [], box = new THREE.Box3(), M = new THREE.Matrix4(); tpl.updateMatrixWorld(true);
  tpl.traverse((m) => { if (!m.isMesh) return; const g = plain(m.geometry).clone(); g.applyMatrix4(M.makeRotationY(-r).multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(m.matrixWorld)); g.computeBoundingBox(); box.union(g.boundingBox); l.push([g, m.material]); });
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  for (const [g, mat] of l) { g.translate(-c.x, 0, -c.z); g.applyMatrix4(M.makeRotationY(r).scale(new THREE.Vector3(w / s.x, 1, d / s.z))); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; out.add(m); }
  return out;
}

// Real buildings from tools/chicago_buildings (KAIJU_CITY=nyc): one-off models at true size on their
// own footprints, each replacing the layout's kit blocks it lists. Desktop only unless marked.
const _HEROES = NYC_HEROES.filter((h) => !(isMobile && h.desktopOnly) && !RETIRED.has(h.id)); // (RETIRED: nycOwn.js, built in code)
for (const h of _HEROES) NYC_LANDMARK_GLBS.push({ id: h.id, file: h.file, trueHeightM: h.trueHeightM, exact: true, atOrigin: true, lod1: false, ready: true, far: h.far, stone: parseInt(h.stone || 'a9a397', 16) });

for (const g of NYC_LANDMARK_GLBS) if (g.id && OWN_IDS.has(g.id)) g.ready = false; // (built in code: its old model is not loaded)

// The cartographer's layout once delivered; the integrator's placeholder until then
const LAYOUT_URL = './assets/levels/nyc_layout.json';
// The cartographer's tree survey ([x, z, kind, osm]: elm / plane / street; layout meta.trees: false when there is none)
const TREES_URL = './assets/levels/nyc_trees.json';
// Where the traffic lights are, from the survey (tools/build_chicago_signals.py): { signals: [[x, z], ...] }
const SIGNALS_URL = './assets/levels/nyc_signals.json';
// The city past the bounds from the footprint data (boxes, the rivers over the fetch area: cartographer)
const SURROUND_URL = './assets/levels/nyc_surround.json';
// Dressing detail: Times Square's sign faces, the High Line (cartographer)
const DETAIL_URL = './assets/levels/nyc_detail.json';
// The parks, squares and piers as surveyed: their ground, water, trees, walls (tools/build_nyc_parks.py)
const PARKS_URL = './assets/levels/nyc_parks.json';
// The streets: which way each runs, the stairs, stops, docks and boxes along them, the walls that face them (tools/build_nyc_streets.py)
const STREETS_URL = './assets/levels/nyc_streets.json';
/** The Title Match belt on NYC (mat, banners, HUD). */
export const NYC_TITLE = 'NEW YORK HEAVYWEIGHT CHAMPIONSHIP';

let _layout = null;
/** Fetch the layout once (revalidated, so an updated JSON is picked up). */
export async function loadNycLayout() {
  if (_layout) return _layout;
  mapFilesAhead(LAYOUT_URL, TREES_URL, SURROUND_URL, DETAIL_URL, SIGNALS_URL, PARKS_URL, STREETS_URL);
  const r = await mapFile(LAYOUT_URL);
  if (!r.ok) throw new Error(`nyc layout: HTTP ${r.status}`);
  const raw = await r.json();
  if (_HEROES.length) {
    const gone = new Set(_HEROES.flatMap((h) => h.replaces));
    raw.lots = raw.buildings; // (all of them: what the detail file says of a lot still holds where a model of its own stands on it)
    raw.buildings = [...raw.buildings.filter((o) => !gone.has(o.id)), ...leftOf(raw.lots)];
    raw.landmarks = [...raw.landmarks, ..._HEROES.map((h) => ({ id: h.id, name: h.name, x: h.x, z: h.z, rot: 0, w: h.w, d: h.d, height: h.height, heightMetres: h.heightMetres, kind: 'building', ...fitted(h) }))];
  }
  // (what is built in code stands as a landmark; nycOwn.js says too which lots of the map lie on open ground)
  raw.lots = raw.lots || raw.buildings;
  raw.buildings = cutLots(raw.buildings.filter((o) => !LOTS_OUT.has(o.id)));
  raw.landmarks = [...raw.landmarks.filter((lm) => !RETIRED.has(lm.id) && !OWN_IDS.has(lm.id)).map((lm) => (MOVED[lm.id] ? { ...lm, ...MOVED[lm.id] } : lm)), ...ADDED, ...OWN];
  _layout = LK.normalizeLayout(raw, { freeway: 5, least: { side: 1.5, h: 1 } });
  // (what stands in a landmark, or whole in another lot, is not built, and a lot a house wide gets a house: lots.js)
  const oneOff = new Set(_HEROES.map((h) => h.id));
  _layout.buildings = settleLots(_layout, { made: (lm) => !oneOff.has(lm.id), keep: (o) => o.podiumOf });
  const pt = (p) => (p ? { x: +p.x, z: +p.z, rot: p.rot !== undefined ? +p.rot : undefined } : null);
  // Layout extras (DC's): the ring site, VS spawns, the Lone Soldier start, wave entry points
  // (ring east / west: runway and west screens pulled in, u; gate: false drops the entrance gateway)
  _layout.ring = raw.ring ? { ...pt(raw.ring), east: +raw.ring.east || 0, west: +raw.ring.west || 0, gate: raw.ring.gate } : null;
  _layout.duel = raw.duel ? { a: pt({ ...raw.duel.a, x: -5.3, z: 174.1 }), /* (the open middle of Bryant Park's lawn, nine units from its fountain and its carousel) */ b: pt(raw.duel.b) } : null;
  _layout.soldier = pt(raw.soldier);
  _layout.gridRotationDeg = raw.meta?.gridRotationDeg ?? 29;
  _layout.onPier = new Set((raw.buildings || []).filter((o) => o.onPier).map((o) => o.id));
  _layout.rawBuildings = raw.lots || raw.buildings || []; // (the detail file's sign faces name layout rects)
  _layout.approaches = (raw.approaches || []).map((p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.z]));
  // Optional: the parks are scattered procedurally without it (meta.trees
  // false: no survey, no fetch and no 404)
  if (raw.meta?.trees !== false) {
    try {
      const tr = await mapFile(TREES_URL);
      if (tr.ok) _layout.trees = (await tr.json()).trees || null;
    } catch (e) { /* no tree survey */ }
  }
  // (meta.surround / meta.detail false: none shipped, nothing fetched)
  for (const [key, url] of [['surround', SURROUND_URL], ['detail', DETAIL_URL]]) {
    if (raw.meta?.[key] === false) continue;
    try {
      const r = await mapFile(url);
      if (r.ok) _layout[key] = await r.json();
    } catch (e) { /* optional */ }
  }
  try {
    const sg = await mapFile(SIGNALS_URL);
    if (sg.ok) _layout.signals = (await sg.json()).signals;
  } catch (e) { /* no traffic lights */ }
  try {
    const pk = await mapFile(PARKS_URL);
    if (pk.ok) parksInLayout(_layout, await pk.json(), LK.pointInPoly);
  } catch (e) { console.warn('[nyc] the parks as they were:', e.message); }
  try {
    const st = await mapFile(STREETS_URL);
    if (st.ok) streetsInLayout(_layout, await st.json());
  } catch (e) { console.warn('[nyc] the streets as they were:', e.message); }
  if (!isMobile) await loadFestivalPeople().catch((e) => console.info('[nyc] the crowd did not load:', e.message)); // (who walks its pavements: nycPeople.js)
  return _layout;
}

// --------------- GLB assets (dcManifest.js) ---------------
const _ok = (g) => g.ready && !(isMobile && g.desktopOnly);
const _landmarkGLB = (id) => NYC_LANDMARK_GLBS.find((g) => g.ready && (g.ids ? g.ids.includes(id) : g.id === id));
const _kit = (id) => (NYC_KIT_GLBS[id]?.ready ? NYC_BASE + NYC_KIT_GLBS[id].file : null);
// Until NYC's own block kit is ready: Chicago's whole generic kit (Midtown
// has its glass towers as well as its masonry blocks)
function _kitDefs() {
  const own = NYC_GENERIC_GLBS.filter(_ok).map((g) => ({ ...g, url: NYC_BASE + g.file }));
  if (own.length) return own;
  return LK.genericGLBs.filter(_ok).map((g) => ({ ...g, url: LK.base + g.file }));
}
// A bucket left empty by the kit folds into the next one down (tall into
// medium, medium into short)
function _bucketDefs(bucket) {
  const defs = _kitDefs();
  const order = ['tall', 'medium', 'short', 'low'];
  for (const b of [bucket, ...order.slice(Math.max(0, order.indexOf(bucket)))]) {
    const list = defs.filter((g) => g.bucket === b);
    if (list.length) return list;
  }
  return defs;
}
/** One kit url for a block of height h (rnd: the block's own seeded random, so a
 *  building gets the same piece every run; avoid: urls standing next door). */
// The layout's style per lot (from its era and height: cartographer) -> the
// kit styles that suit it (nyc-design's `style` field); a lot keeps the whole
// bucket when none of them is in it
const STYLE_OK = {
  tenement: /tenement|brownstone|whitebrick/, prewar: /prewar|limestone|deco/, whitebrick: /whitebrick|prewar/,
  glassslab: /glassslab|glasstower/, glasstower: /glasstower|glassslab/,
};
function _styled(defs, style) {
  const re = STYLE_OK[style];
  if (!re) return defs;
  const own = defs.filter((g) => g.style && re.test(g.style));
  return own.length ? own : defs;
}
/** The kit pieces for a lot h tall: its bucket, cut to the pieces whose true
 *  height is within ~35% of h (a piece is scaled to the lot height, so a 50 m
 *  piece on a 90 m lot draws storeys 1.8x tall; else the nearest heights),
 *  then to the lot's style where any of those suit it. */
function _sizedDefs(h, style) {
  const all = _bucketDefs(LK.bucket(h));
  const off = (g) => (g.trueM ? Math.abs(Math.log(h / (g.trueM[1] * 0.2))) : 0);
  const near = all.filter((g) => off(g) < 0.3);
  const best = Math.min(...all.map(off));
  return _styled(near.length ? near : all.filter((g) => off(g) <= best + 0.15), style);
}
function _pickGeneric(h, avoid, rnd = Math.random, style = null) {
  const all = _sizedDefs(h, style);
  const fit = all.filter((g) => !g.maxH || h <= g.maxH);
  const own = fit.length ? fit : all;
  const ok = avoid ? own.filter((g) => !avoid.has(g.url)) : own;
  const list = ok.length ? ok : own;
  const share = (g) => g.share ?? 1;
  let r = rnd() * list.reduce((a, g) => a + share(g), 0);
  for (const g of list) { r -= share(g); if (r < 0) return g.url; }
  return list[list.length - 1]?.url || null;
}
/** What a lot h tall may be filled with: a hand of HAND pieces dealt for it by its own stream out of those of its height
 *  and style, the ones next door (avoid) left out where there are others, and the ones of the other kind of street
 *  (`on`: row houses stand on the side streets, shops and theatres on the avenues). A rare one (`share`) is thought of
 *  for that share of the lots only: a city has few theatres, however well one would fill the lot. */
const HAND = 7;
function _dealt(h, style, avoid, rnd, frontage) {
  const least = (list, from, n = 4) => (list.length >= n ? list : from);
  let l = _sizedDefs(h, style);
  l = least(l.filter((g) => !g.maxH || h <= g.maxH), l);
  l = least(l.filter((g) => !g.on || !frontage || g.on === frontage), l);
  l = least(l.filter((g) => !avoid.has(g.url)), l);
  l = least(l.filter((g) => rnd() < (g.share ?? 1)), l, 2);
  return l.map((g) => [g, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, HAND).map(([g]) => g.url);
}
// The stone a fallen building's debris and rubble take (city.js tints a
// level kit's chunks with it): a manifest entry's `stone` (0xRRGGBB) when
// given, else by the model's name
const STONE = { limestone: 0xcdbfa4, brownstone: 0x6e4a3a, brick: 0x8a4a3a, concrete: 0xa9a397, glass: 0x8f9aa4, granite: 0x9a948c };
function _stoneOf(file) { // (asked at every collapse: found once per file)
  let stone = _stones.get(file);
  if (stone === undefined) _stones.set(file, (stone = _findStone(file)));
  return stone;
}
const _stones = new Map();
function _findStone(file) {
  const all = [...NYC_LANDMARK_GLBS, ...NYC_GENERIC_GLBS, ...Object.values(NYC_KIT_GLBS)];
  const def = all.find((g) => g.file === file || NYC_BASE + g.file === file);
  if (def && def.stone != null) return def.stone;
  const f = String(file);
  return /brownstone/.test(f) ? STONE.brownstone : /brick|tenement|loft|walkup|empire_state/.test(f) ? STONE.brick
    : /glass|curtain|tower|vanderbilt|hudson_yards|bank_of_america|times_building|432|central_park_tower|one57|steinway|111_west|secretariat|lever|seagram|citigroup|deutsche/.test(f) ? STONE.glass
    : /concrete|brutal|garden/.test(f) ? STONE.concrete
    : /granite|cathedral|patrick/.test(f) ? STONE.granite : STONE.limestone;
}
/** poly ([[x, z], ...]) clipped to the convex region of the half-planes [[nx, nz, c], ...] (nx*x + nz*z <= c). */
function clipPoly(poly, planes) {
  for (const [nx, nz, c] of planes) {
    const out = [], f = (p) => nx * p[0] + nz * p[1] - c;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
      if (fa <= 0) out.push(a);
      if ((fa <= 0) !== (fb <= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}
/** A small seeded random from a string (mulberry32 on its hash). */
function _seeded(key) {
  let t = 2166136261;
  for (let i = 0; i < key.length; i++) t = Math.imul(t ^ key.charCodeAt(i), 16777619);
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Building GLB urls the NYC level loads. */
export function nycBuildingGLBs() {
  return [...new Set([
    ...NYC_LANDMARK_GLBS.filter((g) => g.ready).map((g) => NYC_BASE + g.file),
    ...Object.keys(NYC_KIT_GLBS).filter((id) => !(isMobile && NYC_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean),
    ..._kitDefs().map((g) => g.url),
    ...Object.values(NYC_PIER_GLBS).map((g) => g.url),
  ])];
}
/** GLB urls with a <name>_lod1.glb twin on disk. */
export function nycLod1GLBs() {
  return [...NYC_LANDMARK_GLBS.filter((g) => g.ready && g.lod1 !== false).map((g) => NYC_BASE + g.file),
    ...Object.keys(NYC_KIT_GLBS).filter((id) => NYC_KIT_GLBS[id].lod1 !== false).map(_kit).filter(Boolean),
    ...NYC_GENERIC_GLBS.filter((g) => _ok(g) && g.lod1 !== false).map((g) => NYC_BASE + g.file),
    ...Object.values(NYC_PIER_GLBS).map((g) => g.url),
    ...NYC_PROP_GLBS.filter((p) => p.ready && p.lod1 !== false).map((p) => NYC_BASE + p.file),
    ...NYC_VEHICLE_GLBS.filter((v) => v.ready && v.lod1 !== false).map((v) => v.url)];
}
/** NYC-only street props as [{ name, url }]. */
export function nycPropGLBs() {
  return NYC_PROP_GLBS.filter((p) => p.ready).map((p) => ({ name: p.name, url: NYC_BASE + p.file }));
}
/** NYC-only vehicle defs for loadCarTemplates. */
export function nycVehicleGLBs() {
  return NYC_VEHICLE_GLBS.filter((v) => v.ready).map((v) => ({ ...v, levels: ['nyc'] }));
}

// --------------- materials ---------------
let _D = null;
/** NYC's own massing surfaces on top of the shared (Chicago) set. */
function nycMats(M) {
  if (_D) return _D;
  const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  _D = {
    limestone: std(0xd2c6ae, 0.85), limeShade: std(0xb8ab94, 0.88), brick: std(0x9a6a52, 0.9), granite: std(0x8f8a82, 0.8),
    glass: std(0x3e5366, 0.3, 0.1), glassLight: std(0x8ea4b6, 0.32, 0.1), steel: std(0xb6bcc2, 0.35, 0.1),
    steelDark: std(0x37403c, 0.6, 0.2),
    copper: std(0x6c9c86, 0.7), roofDark: std(0x4a4c50, 0.85), slate: std(0x5c6066, 0.8),
    gravel: nycGround(new THREE.MeshStandardMaterial(), 'gravel'),
  };
  // nyc-design's tiling fallback facades (assets/textures/nyc_fallback_*): glass curtain wall,
  // limestone ashlar, tan brick; UVs are world-tiled per face by _tileUVs (tile in u)
  const tl = new PictureLoader(), tex = (f, srgb) => {
    const t = tl.load(assetURL('./assets/textures/' + f));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  for (const [kind, mats, tint, tile] of [['glass', ['glass', 'glassLight'], [0xffffff, 0xdfe8f0], [9.12, 17.08]], ['stone', ['limestone', 'limeShade', 'granite'], [0xffffff, 0xe0d8cc, 0xb8b4ae], [8, 8]], ['brick', ['brick'], [0xffffff], [9.6, 13.4]]]) {
    const map = tex(`nyc_fallback_${kind}_color.jpg`, true), normalMap = tex(`nyc_fallback_${kind}_normal.jpg`, false);
    mats.forEach((k, i) => { Object.assign(_D[k], { map, normalMap }); _D[k].color.setHex(tint[i]); _D[k].userData.tile = [tile[0] * 0.2, tile[1] * 0.2]; });
  }
  for (const m of Object.values(_D)) m.userData.shared = true;
  return _D;
}
/** World-tiled UVs on a procedural massing group (a box projection per vertex
 *  by its normal: the side faces run u along the wall, v up; tops in plan),
 *  each mesh at its material's tile size (userData.tile, u). */
function _tileUVs(group) {
  group.traverse((o) => {
    const t = o.isMesh && o.material.userData.tile;
    if (!t) return;
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    if (!p || !n || !uv) return;
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      if (ny > nx && ny > nz) uv.setXY(i, p.getX(i) / t[0], p.getZ(i) / t[0]);
      else uv.setXY(i, (nx > nz ? p.getZ(i) : p.getX(i)) / t[0], p.getY(i) / t[1]);
    }
    uv.needsUpdate = true;
  });
}

// --------------- procedural landmark massing ---------------
// Each returns a Group centred on (0, 0), base at y = 0, h the tallest
// point (spire included), inside roughly w (x) by d (z). Stand-ins until a
// GLB is ready; hm: the layout's roof height (h is the true height incl. spire).
const BUILDERS = {
  deco(h, w, d, M, D, hm = h) {
    // Art Deco setback tower (the Empire State): a five-storey base on the
    // whole lot, setbacks stepping in to a long shaft, a mast above the roof
    const m = new LK.Massing();
    const roof = Math.min(hm, h), base = roof * 0.07;
    m.box(D.limestone, w, base, d);
    let y = base, sw = w * 0.82, sd = d * 0.72;
    for (const [k, f] of [[0.12, 1], [0.6, 0.86], [0.12, 0.74], [0.09, 0.6]]) {
      const th = (roof - base) * k;
      m.box(D.limestone, sw * f, th, sd * f, 0, y);
      y += th;
    }
    if (h > roof + 1) {
      m.cyl(D.steel, w * 0.06, w * 0.09, (h - roof) * 0.45, 8, 0, y);
      m.cyl(D.steel, w * 0.012, w * 0.03, h - y - (h - roof) * 0.45, 6, 0, y + (h - roof) * 0.45);
    }
    return m.build();
  },
  crown(h, w, d, M, D, hm = h) {
    // The Chrysler: brick shaft with setbacks, the terraced stainless crown and needle
    const m = new LK.Massing();
    const shaft = h * 0.72;
    m.box(D.brick, w, shaft * 0.2, d);
    m.box(D.brick, w * 0.8, shaft * 0.5, d * 0.8, 0, shaft * 0.2);
    m.box(D.brick, w * 0.62, shaft * 0.3, d * 0.62, 0, shaft * 0.7);
    for (let i = 0; i < 5; i++) {
      const r = w * 0.36 * (1 - i * 0.17), th = (h - shaft) * 0.12;
      m.cyl(D.steel, r * 0.84, r, th, 4, 0, shaft + i * th, 0, Math.PI / 4);
    }
    m.cyl(D.steel, 0.02, w * 0.05, (h - shaft) * 0.4, 6, 0, shaft + (h - shaft) * 0.6);
    return m.build();
  },
  glass(h, w, d, M, D, hm = h) {
    // Glass office tower: a stone podium, the shaft, a set-back crown and a mast where it has one
    const m = new LK.Massing();
    const roof = Math.min(hm, h), pod = Math.min(roof * 0.08, 6);
    m.box(D.granite, w, pod, d);
    m.box(D.glass, w * 0.9, roof * 0.78 - pod, d * 0.9, 0, pod);
    m.box(D.glassLight, w * 0.78, roof * 0.22, d * 0.78, 0, roof * 0.78);
    if (h > roof + 1) m.cyl(D.steel, w * 0.015, w * 0.04, h - roof, 6, 0, roof);
    return m.build();
  },
  pencil(h, w, d, M, D) {
    // Supertall pencil tower (432 Park, 111 West 57th, Central Park Tower): a
    // slender shaft with open mechanical bands every ~12 storeys
    const m = new LK.Massing();
    const bands = Math.max(3, Math.round(h / 9));
    for (let i = 0; i < bands; i++) {
      const y = h * i / bands, th = h / bands;
      m.box(D.glass, w, th * 0.86, d, 0, y);
      m.box(D.limeShade, w * 0.92, th * 0.14, d * 0.92, 0, y + th * 0.86);
    }
    return m.build();
  },
  slab(h, w, d, M, D) {
    // Modernist slab (the UN Secretariat, Lever House): glass faces, stone ends
    const m = new LK.Massing();
    m.box(D.glassLight, w, h * 0.97, d);
    m.box(D.limestone, w * 1.02, h * 0.03, d * 1.02, 0, h * 0.97);
    return m.build();
  },
  terminal(h, w, d, M, D) {
    // Grand Central: the Beaux-Arts limestone hall, its three great windows, the copper roof
    const m = new LK.Massing();
    m.box(D.limestone, w, h * 0.55, d);
    m.box(D.limestone, w * 0.6, h * 0.3, d * 0.86, 0, h * 0.55);
    m.box(D.copper, w * 0.56, h * 0.15, d * 0.82, 0, h * 0.85);
    return m.build();
  },
  cathedral(h, w, d, M, D, hm = h) {
    // St. Patrick's: the marble nave (long axis d), transepts and the two west spires (+Z)
    const m = new LK.Massing();
    const nave = Math.min(hm, h * 0.35);
    m.box(D.limestone, w * 0.55, nave, d * 0.92);
    m.box(D.slate, w * 0.5, nave * 0.3, d * 0.9, 0, nave);
    m.box(D.limestone, w, nave * 0.9, d * 0.2, 0, 0, d * 0.05);
    for (const s of [-1, 1]) {
      m.box(D.limestone, w * 0.18, h * 0.55, w * 0.18, s * w * 0.2, 0, d * 0.42);
      m.add(D.limestone, new THREE.ConeGeometry(w * 0.11, h * 0.45, 8), s * w * 0.2, h * 0.775, d * 0.42);
    }
    return m.build();
  },
  arena(h, w, d, M, D) {
    // Madison Square Garden: the drum on the Penn Station block
    const m = new LK.Massing();
    const r = Math.min(w, d) / 2;
    m.cyl(D.limeShade, r * 0.98, r, h * 0.85, 32);
    m.cyl(D.roofDark, r * 0.6, r * 0.98, h * 0.15, 32, 0, h * 0.85);
    return m.build();
  },
  hotel(h, w, d, M, D) {
    // The Plaza: white brick and marble with the green copper mansard
    const m = new LK.Massing();
    m.box(D.limestone, w, h * 0.78, d);
    m.box(D.copper, w * 0.94, h * 0.22, d * 0.94, 0, h * 0.78);
    return m.build();
  },
  civic(h, w, d, M, D) {
    // Beaux-Arts civic block (the Public Library, Carnegie Hall, Radio City)
    const m = new LK.Massing();
    m.box(D.granite, w, h * 0.12, d);
    m.box(D.limestone, w * 0.98, h * 0.76, d * 0.98, 0, h * 0.12);
    m.box(D.limeShade, w, h * 0.12, d, 0, h * 0.88);
    return m.build();
  },
  vessel(h, w, d, M, D) {
    // The Vessel: a copper honeycomb bowl widening upward
    const m = new LK.Massing();
    const r = Math.min(w, d) / 2;
    m.add(M.bronze, new THREE.CylinderGeometry(r, r * 0.55, h, 12, 1, true), 0, h / 2, 0);
    return m.build();
  },
  rink(h, w, d, M, D) {
    // A sunken rink or plaza (Wollman, Rockefeller): a granite rim round a pale floor
    const m = new LK.Massing();
    m.box(D.granite, w, h, d);
    m.box(M.white, w * 0.86, h * 1.04, d * 0.86);
    return m.build();
  },
  monument(h, w, d, M, D) {
    // A statue, fountain or small kiosk: a granite plinth and a bronze piece
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.45, 1), d);
    m.box(M.bronze, Math.min(w, d) * 0.4, h - Math.min(h * 0.45, 1), Math.min(w, d) * 0.4, 0, Math.min(h * 0.45, 1));
    return m.build();
  },
  steps(h, w, d, M, D) {
    // The TKTS red steps: a glowing red stair rising toward the back (+Z)
    const m = new LK.Massing();
    for (let i = 0; i < 6; i++) m.box(M.red, w, h * (i + 1) / 6, d / 6, 0, 0, -d / 2 + d * (i + 0.5) / 6);
    return m.build();
  },
  ship(h, w, d, M, D) {
    // The Intrepid: a grey hull, the flight deck overhanging it, the island on the starboard side (long axis w)
    const m = new LK.Massing();
    m.box(D.slate, w * 0.92, h * 0.5, d * 0.7);
    m.box(D.roofDark, w, h * 0.06, d, 0, h * 0.5);
    m.box(D.slate, w * 0.12, h * 0.44, d * 0.16, w * 0.05, h * 0.56, d * 0.38);
    return m.build();
  },
  lattice(h, w, d, M, D) {
    // A steel lattice tower (the Roosevelt Island Tramway): four legs and a head frame
    const m = new LK.Massing();
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(D.steel, w * 0.12, h * 0.9, d * 0.12, sx * w * 0.38, 0, sz * d * 0.38);
    m.box(D.steel, w, h * 0.1, d, 0, h * 0.9);
    return m.build();
  },
  sign(h, w, d, M, D) {
    // A rooftop sign on its frame (Pepsi-Cola): legs and a red board
    const m = new LK.Massing();
    for (const s of [-0.4, 0, 0.4]) m.box(D.steel, w * 0.03, h * 0.5, d * 0.5, s * w, 0);
    m.box(M.red, w, h * 0.5, d * 0.4, 0, h * 0.5);
    return m.build();
  },
  bridge(h, w, d, M, D) {
    // The Queensboro: a road deck along w with cantilever truss towers rising to h over its piers
    const m = new LK.Massing();
    const deck = h * 0.36;
    m.box(D.slate, w, h * 0.06, d, 0, deck);
    for (const t of [-0.32, 0.18]) {
      m.box(D.granite, d * 0.6, deck, d * 0.9, t * w, 0);
      m.add(D.slate, new THREE.ConeGeometry(d * 0.5, h - deck, 4), t * w, deck + (h - deck) / 2, 0, Math.PI / 4);
    }
    return m.build();
  },
  block(h, w, d, M, D) {
    // Pre-war masonry block: a base, the body, a cornice
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.1, 1.2), d);
    m.box(D.brick, w * 0.98, h * 0.86, d * 0.98, 0, Math.min(h * 0.1, 1.2));
    m.box(D.limeShade, w, h * 0.04, d, 0, h * 0.96);
    return m.build();
  },
};
const BUILDER_ALIASES = [
  ['empire_state', 'deco'], ['chrysler', 'crown'], ['rockefeller', 'deco'], ['30_rock', 'deco'], ['comcast', 'deco'],
  ['432_park', 'pencil'], ['111_west_57', 'pencil'], ['steinway', 'pencil'], ['central_park_tower', 'pencil'],
  ['secretariat', 'slab'], ['lever', 'slab'], ['general_assembly', 'civic'], ['grand_central', 'terminal'],
  ['patrick', 'cathedral'], ['cathedral', 'cathedral'], ['madison_square_garden', 'arena'], ['msg', 'arena'],
  ['plaza_hotel', 'hotel'], ['waldorf', 'deco'], ['library', 'civic'], ['carnegie', 'civic'], ['radio_city', 'civic'],
  ['vessel', 'vessel'], ['penn_station', 'civic'], ['moynihan', 'civic'], ['farley', 'civic'],
  ['rink', 'rink'], ['tkts', 'steps'], ['intrepid', 'ship'], ['tramway', 'lattice'], ['sign', 'sign'], ['queensboro', 'bridge'],
  ['bethesda', 'civic'], ['tavern', 'block'], ['zoo', 'block'], ['fountain', 'monument'], ['monument', 'monument'], ['apple_cube', 'monument'],
  ['clock', 'monument'], ['gapstow', 'monument'], ['columbus_circle', 'monument'],
  ['macys', 'block'], ['daily_news', 'deco'], ['port_authority', 'block'], ['javits', 'slab'], ['the_shed', 'slab'],
  ['met_opera', 'civic'], ['lincoln_center', 'civic'], ['synagogue', 'cathedral'], ['bartholomew', 'cathedral'],
];
/** The massing builder for a landmark: by id, else by its height (a tower above ~60 m). */
function _builderFor(id, h = 0) {
  const s = String(id || '').toLowerCase();
  for (const [k, b] of BUILDER_ALIASES) if (s.includes(k)) return BUILDERS[b];
  return h > 12 ? BUILDERS.glass : null;
}

// --------------- the builder ---------------
export function buildNyc(scene, world, opts, K) {
  const L = _layout;
  if (!L) throw new Error('buildNyc: layout not loaded (call loadLevelData first)');
  const M = LK.mats(), D = nycMats(M);
  const { ribbon, polygonGeom, quadAlong, pointInPoly, distToPolyline } = LK;
  const buildings = [];
  const grid = new K.BuildingGrid(60);
  const lite = !!opts.lite;
  const glb = opts.glb !== undefined ? !!opts.glb : !lite;
  K.setBuildingLite(lite);
  setLookLayerKey('nyc', NYC_LOOK.key, NYC_LOOK.az); // (nyc-design's light: nycLook.js)
  const smallCull = glb && lite ? { px: 3, maxH: 2, keep: /tree|lamp/i } : null;
  // (instancing tiles four times DC's: Midtown's street furniture is ten kinds on every corner, and a draw each a tile)
  const instance = () => K.instanceStaticClones(scene, !glb ? Infinity : lite ? 480 : 600, lite ? 185 : 150, smallCull);
  K.setBuildingTile(!glb || lite ? Infinity : 400, 0, !glb || lite ? 0 : Infinity);
  const B = L.bounds;
  const S = L.scale || 0.2;
  const cxB = (B.minX + B.maxX) / 2, czB = (B.minZ + B.maxZ) / 2;
  // The Manhattan grid frame: u uptown along the avenues (~29 deg east of
  // true north), v crosstown toward the East River, both in game units
  const RG = (L.gridRotationDeg ?? 29) * Math.PI / 180;
  const AX = [Math.sin(RG), -Math.cos(RG)], CX = [Math.cos(RG), Math.sin(RG)];
  const toV = (x, z) => x * CX[0] + z * CX[1], toU = (x, z) => x * AX[0] + z * AX[1];
  const fromVU = (v, u) => [v * CX[0] + u * AX[0], v * CX[1] + u * AX[1]];
  const FAR = 3000;
  // The outside of the play rectangle as four convex regions (half-plane lists [nx, nz, c]: nx*x + nz*z <= c)
  const OUTSIDE = [[[1, 0, B.minX]], [[-1, 0, -B.maxX]], [[-1, 0, -B.minX], [1, 0, B.maxX], [0, 1, B.minZ]], [[-1, 0, -B.minX], [1, 0, B.maxX], [0, -1, -B.maxZ]]];
  // Shorelines in v: the Hudson's east bank and the East River's west bank
  // (from the layout's river polygons: the median v of their vertices inside
  // the bounds), each river's width to the far shore (New Jersey, Queens)
  const SHORE = (() => {
    const inner = (p) => p[0] > B.minX + 1 && p[0] < B.maxX - 1 && p[1] > B.minZ + 1 && p[1] < B.maxZ - 1;
    const med = (re) => {
      const vs = L.water.filter((w) => re.test(w.name || w.id || '')).flatMap((w) => w.polygon.filter(inner).map((p) => toV(p[0], p[1]))).sort((a, b) => a - b);
      return vs.length ? vs[vs.length >> 1] : null;
    };
    const corners = [[B.minX, B.minZ], [B.maxX, B.minZ], [B.minX, B.maxZ], [B.maxX, B.maxZ]].map(([x, z]) => toV(x, z));
    return { hudson: med(/hudson/i) ?? Math.min(...corners) - 40, east: med(/east.?river/i) ?? Math.max(...corners) + 40, hudsonW: 250, eastW: 130 };
  })();
  const animators = [];
  const makeParkTree = createNycTrees(K, lite, glb);
  K.onTemplatesReady((sc, get) => {
    for (const g of [..._kitDefs(), ...NYC_LANDMARK_GLBS.filter((d) => d.ready).map((d) => ({ ...d, url: NYC_BASE + d.file }))]) {
      get(g.url)?.traverse((o) => {
        if (!o.isMesh) return;
        // A model's own pool surface (material 'water'): the layout's water stands there
        // (hidden on the material, which the placed instances share with the template)
        if (/^water$/i.test(o.material?.name || '')) { o.material.visible = false; return; }
        for (const m of [].concat(o.material)) nycFacade(m, g.file);
      });
    }
  });
  const surfaceWear = configureChicagoWear(null, L.paths, lite);
  if (world) world.chicagoSurfaceWear = surfaceWear;
  animators.push({ update(dt, time) { tickNycMaterials(time); } });
  const SW_TILE = K.TILE.SIDEWALK, ASPHALT_TILE = 2;
  const MAJOR_W = L.streets ? 3.1 : 6.9, SIDEWALK_W = 1.2, PS = 0.8;
  const ring = opts.mode === 'wrestling' && L.ring ? L.ring : null;
  // Landmarks that stand: a district or an area with no structure of its own
  // (Times Square, Bryant Park) is a name on the map, nothing is built there
  const LMS = L.landmarks.filter((lm) => lm.kind !== 'district' && lm.h > 0.05);
  // A grandstand that would stand on a landmark is left out; standing room
  // takes that side (chicago_arena.js)
  const lmBox = (lm) => {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    return [lm.x, lm.z, (lm.w * c + lm.d * s) / 2, (lm.w * s + lm.d * c) / 2];
  };
  const STAND_REL = { n: [-42, 14, -76, -50], s: [-42, 42, 50, 76] }; // x0, x1, z0, z1 from the ring centre
  const standsFree = (id) => {
    const [x0, x1, z0, z1] = STAND_REL[id];
    return !LMS.some((lm) => {
      if (lm.kind === 'prop' && lm.h < 4) return false; // small memorials and markers give way
      const [x, z, hw, hd] = lmBox(lm);
      return x + hw > ring.x + x0 && x - hw < ring.x + x1 && z + hd > ring.z + z0 && z - hd < ring.z + z1;
    });
  };
  // (Central Park: the layout's ring entry may trim the runway (east) and the west screens (west) or drop the gateway)
  if (ring) setArenaSite({ x: ring.x, z: ring.z, title: NYC_TITLE, place: 'CENTRAL PARK', fountain: false, stands: ['n', 's'].filter(standsFree).join(''), east: ring.east || 0, west: ring.west || 0, gate: ring.gate ?? true, flag: 'nyc' });
  const ringPoly = ring ? arenaNoTree() : null;
  // Landmarks only give way to the venue's structures: the mat, the entrance
  // gate's legs, the big screens, the grandstands built (from the ring centre,
  // chicago_arena.js; a corner clipped by under 1.5u stays), and small props inside the venue
  const VENUE_REL = [[-47.5, 47.5, -47.5, 47.5], [-51, -47, -46, -18], [-51, -47, 18, 46]];
  const onMat = (x, z, hw, hd) => !!ring && [...VENUE_REL, ...['n', 's'].filter(standsFree).map((id) => STAND_REL[id])].some(([x0, x1, z0, z1]) =>
    x + hw - 1.5 > ring.x + x0 && x - hw + 1.5 < ring.x + x1 && z + hd - 1.5 > ring.z + z0 && z - hd + 1.5 < ring.z + z1);
  // The venue's bounding box: blocks standing in it are not built for the match
  const ringBox = ringPoly && ringPoly.reduce((a, [x, z]) => [Math.min(a[0], x), Math.max(a[1], x), Math.min(a[2], z), Math.max(a[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
  const inRingBox = (x, z, hw = 0, hd = 0) => !!ringBox && x + hw > ringBox[0] && x - hw < ringBox[1] && z + hd > ringBox[2] && z - hd < ringBox[3];

  const addBatch = (geom, mat, shadow = true) => {
    const m = new THREE.Mesh(geom, mat);
    m.receiveShadow = shadow;
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.userData.batch = true;
    scene.add(m);
    return m;
  };

  // ---- ground ----
  const GROUND = Math.max(B.maxX - B.minX, B.maxZ - B.minZ) + 1000;
  {
    // (what lies open between the houses, and round a tower's foot: New York's flagstones, laid with the grid, a shade under the pavements'.
    //  The city kit's herringbone was here, at six units to the picture: each brick of it seven metres long)
    const flags = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pavement'), plane = new THREE.PlaneGeometry(GROUND, GROUND, 1, 1);
    flags.color.setHex(0xc9c6be); plane.rotateX(-Math.PI / 2); // (lying flat in its own frame: the ground's shader reads the normal there)
    const ground = new THREE.Mesh(plane, flags);
    ground.position.set(cxB, 0, czB);
    ground.receiveShadow = true;
    ground.renderOrder = 1; ground.userData.ground = true;
    ground.matrixAutoUpdate = false; ground.updateMatrix();
    scene.add(ground);
  }

  // ---- water: the Hudson, the East River, the Central Park ponds ----
  const waterCell = 4;
  const wx0 = B.minX - 100, wz0 = B.minZ - 100;
  const wcx = Math.ceil((B.maxX - B.minX + 200) / waterCell), wcz = Math.ceil((B.maxZ - B.minZ + 200) / waterCell);
  const waterGrid = new Uint8Array(wcx * wcz);
  const fill = (poly, v) => {
    for (let j = 0; j < wcz; j++) {
      const z = wz0 + (j + 0.5) * waterCell;
      const xs = [];
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [xa, za] = poly[a], [xb, zb] = poly[b];
        if ((za > z) !== (zb > z)) xs.push(xa + (z - za) * (xb - xa) / (zb - za));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.round((xs[k] - wx0) / waterCell)), i1 = Math.min(wcx - 1, Math.round((xs[k + 1] - wx0) / waterCell) - 1);
        for (let i = i0; i <= i1; i++) waterGrid[i * wcz + j] = v;
      }
    }
  };
  for (const w of L.water) fill(w.polygon, 1);
  for (const w of L.water) for (const h of w.holes) fill(h, 0);
  const isWater = (x, z) => {
    const i = Math.floor((x - wx0) / waterCell), j = Math.floor((z - wz0) / waterCell);
    if (i < 0 || j < 0 || i >= wcx || j >= wcz) return false;
    return waterGrid[i * wcz + j] === 1;
  };
  let waterSplash = null;
  // The rivers carry on past the bounds: the surround file's Hudson and East
  // River over the whole fetch area (else a strip along the grid from each
  // bank), clipped to the outside of the play rectangle in four pieces, so
  // they never overlap the layout's water
  // (surround water: { name, polygon, holes } with Roosevelt Island and the
  // piers as holes, the lakes past the box too; an older bare-ring list works)
  const farWater = []; // { polygon, holes }
  const farRivers = L.surround?.water?.length ? L.surround.water.map((w) => (Array.isArray(w) ? { polygon: w, holes: [] } : { polygon: w.polygon, holes: w.holes || [] }))
    : [[SHORE.hudson - SHORE.hudsonW, SHORE.hudson], [SHORE.east, SHORE.east + SHORE.eastW]].map(([v0, v1]) => ({ polygon: [fromVU(v0, -FAR), fromVU(v1, -FAR), fromVU(v1, FAR), fromVU(v0, FAR)], holes: [] }));
  for (const river of farRivers) {
    for (const region of OUTSIDE) {
      const piece = clipPoly(river.polygon, region);
      if (piece.length < 3) continue;
      farWater.push({ polygon: piece, holes: river.holes.map((h) => clipPoly(h, region)).filter((h) => h.length >= 3) });
    }
  }
  if (L.water.length) {
    const shore = [[], [], []], waterMeshes = [];
    if (farWater.length) {
      const fm = new THREE.Mesh(mergeGeometries(farWater.map((p) => polygonGeom(p.polygon, 0.19, 1, p.holes)), false), M.water);
      fm.matrixAutoUpdate = false; fm.updateMatrix();
      scene.add(fm);
      waterMeshes.push(fm);
    }
    const onEdge = (p) => p[0] >= B.maxX - 0.5 || p[0] <= B.minX + 0.5 || p[1] <= B.minZ + 0.5 || p[1] >= B.maxZ - 0.5;
    for (const w of L.water) {
      const wm = new THREE.Mesh(polygonGeom(w.polygon, w.kind === 'pond' ? 0.08 : 0.2, 1, w.holes), M.water);
      wm.receiveShadow = true;
      wm.matrixAutoUpdate = false; wm.updateMatrix();
      wm.userData.batch = true; wm.userData.pond = w.kind === 'pond';
      scene.add(wm);
      waterMeshes.push(wm);
      if (w.natural) continue; // (a lake's own shore: reeds and stones, nycCentralPark.js)
      // Granite coping round the pools and the basin, a seawall on the river
      for (const ring of [w.polygon, ...w.holes]) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          if (onEdge(a) && onEdge(b)) continue;
          const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          quadAlong(shore[0], shore[1], shore[2], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx / l, dz / l, l + 0.3, w.kind === 'pond' ? 0.4 : 0.6, w.kind === 'pond' ? 0.16 : 0.35);
        }
      }
    }
    if (shore[0].length) addBatch(LK.geom(...shore), M.seawall);
    // (the same rivers past the edge of the map: as a lake they turned another colour there, in a dead straight line)
    const field = bakeShoreField([...L.water, ...farWater.map((p) => ({ kind: 'river', polygon: p.polygon, holes: p.holes }))], [], { x0: B.minX - 100, z0: B.minZ - 100, x1: B.maxX + 100, z1: B.maxZ + 100 });
    const waterMat = makeWaterMaterial(field);
    const ponds = calmWater(waterMat, { uRiver: 0x2c3a2e, uRiverEdge: 0x46523a }); // (the parks' lakes and basins: green, and no surf on their shores)
    for (const wm of waterMeshes) wm.material = wm.userData.pond ? ponds : waterMat;
    const WU = waterUniforms(waterMat);
    nycWater(WU); // (nyc-design's river colours)
    animators.push({ update(dt, time) { WU.uTime.value = time; } });
    waterSplash = splashPool(scene, lite ? 200 : 600, lite ? 12 : 32);
    animators.push(waterSplash);
    const wfx = waterFX(waterMat, field, waterSplash, lite);
    animators.push(wfx);
    if (world) world.water = wfx;
  }
  // NYC's own ground maps (nycMaterials.js): sidewalks, lawns, plazas, park paths
  const swMat = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pavement');
  const lawnMat = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'lawn');
  const grassMat = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'grass');
  const plazaMat = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'plaza');
  for (const m of [swMat, lawnMat, grassMat, plazaMat]) m.userData.shared = true;

  // ---- roads ----
  // Title Match: the streets through the venue (Constitution Ave, 15th and
  // 17th St) are closed under it: polylines are cut where they enter the
  // venue box (+ their half width), so no asphalt, markings or traffic there
  const clipVenue = (pts, hw) => {
    if (!ringBox) return [pts];
    const runs = [];
    let run = [];
    const visit = (p) => {
      if (inRingBox(p[0], p[1], hw + 1, hw + 1)) { if (run.length >= 2) runs.push(run); run = []; } else run.push(p);
    };
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        // (sampled every 2u only where the segment comes near the venue: elsewhere the road keeps its
        // own points, so the car graph's edges stay block-long and the lamps / shelters / carts get placed)
        const a = pts[i - 1], b = pts[i], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
        if (inRingBox((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2 + hw + 1, Math.abs(b[1] - a[1]) / 2 + hw + 1)) {
          for (let k = 1; k < n; k++) visit([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
        }
      }
      visit(pts[i]);
    }
    if (run.length >= 2) runs.push(run);
    return runs;
  };
  const roads = L.roads.filter((r) => !(lite && r.kind === 'alley')).flatMap((r) => (ringBox ? clipVenue(r.points, r.width / 2).map((points) => ({ ...r, points })) : [r]));
  const inB = ([x, z]) => x > B.minX - 10 && x < B.maxX + 10 && z > B.minZ - 10 && z < B.maxZ + 10;
  const netRoads = [];
  for (const r0 of L.netRoads) for (const points of clipVenue(r0.points, r0.width / 2)) {
    const r = { ...r0, points };
    let run = [];
    for (const p of r.points) {
      if (inB(p)) run.push(p);
      else { if (run.length >= 2) netRoads.push({ ...r, points: run }); run = []; }
    }
    if (run.length >= 2) netRoads.push({ ...r, points: run });
  }
  const net = K.buildRoadNet(netRoads, 0.3);
  if (L.streets) net.gather = { near: 130, share: 0.62, far: 150 }; // (New York's streets are full)
  // ---- the Queensboro Bridge's road: up its approach from Second Avenue and over the river on the model's lower deck ----
  // (it lay on the river bed, and at the Manhattan end three lanes ran into the anchor pier's bare wall, eight units under the deck)
  const qb = LMS.find((lm) => lm.id === 'queensboro_bridge'), qbRoad = roads.find((r) => r.id === 'road_qb');
  let decks = null; const spans = (L.raised || []).map((p) => (p.pts.some(([x, z]) => inRingBox(x, z, 2, 2)) ? null : p)).filter(Boolean); // (and the city's other raised roads: nycDecks.js)
  if (qb && qbRoad && _landmarkGLB(qb.id)) {
    const c = Math.cos(qb.rotY), s = -Math.sin(qb.rotY), at = (m) => [qb.x + c * m * S, qb.z + s * m * S];
    // the model's lower roadway: metres along it from its middle, metres up
    const DECK = [[-267, 26.6], [-250, 30], [-200, 33.8], [-100, 37.3], [0, 40.6], [100, 41.4], [262, 37.1], [267, 36.9]];
    const foot = qbRoad.points[3], top = at(-266), len = Math.hypot(top[0] - foot[0], top[1] - foot[1]), N = Math.round(len / 0.75), up = { pts: [], h: [], open: [], hw: 3.68, style: 'arcade', road: qbRoad };
    const crossing = LK.roadIndex(roads.filter((r) => r !== qbRoad), 1.4, 0);
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = foot[0] + (top[0] - foot[0]) * t, z = foot[1] + (top[1] - foot[1]) * t, h = DECK[0][1] * S;
      const rise = t < 0.18 ? t * t / 0.36 : t > 0.86 ? 0.84 - (1 - t) ** 2 / 0.28 : t - 0.09; // (an eased foot and head, one slope between)
      up.pts.push([x, z]); up.h.push(h * rise / 0.84); up.open.push(up.h[i] > 2 && crossing(x, z, 0)); // (First Avenue goes under it)
    }
    spans.push(up, { pts: DECK.map(([m]) => at(m)), h: DECK.map(([, y]) => y * S), open: DECK.map(() => true), hw: 3.6, drawn: true, road: qbRoad });
  }
  if (spans.length) {
    decks = new LK.Decks(spans, nycGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'asphalt'),
      { walk: [0.334, 0.329, 0.309], kerb: [0.19, 0.165, 0.13], stone: [0.2, 0.18, 0.137] });
    decks.mark(net);
  }
  if (L.trenches) sinkCars(L, net, { lt_n: 'lt_n', lt_s: 'lt_s', lt_x: 'lt_x', transverse: 'transverse' });
  const onDeck = (x, z, pad = 0) => !!decks && !!decks.at(x, z, null, pad);
  let roadMat = null, streets = null; const malls = []; // (the stretches down whose middle something is planted: nycMalls.js)
  {
    const asphalt = roadMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    nycGround(asphalt, 'asphalt');
    // (streets.js: pavements, kerbs, carriageways and paint, the same for every city)
    const twice = new Set(L.streets?.double), laid = roads.filter((r) => !twice.has(r.id)).map((r) => (r.rule && r.kind === 'minor' ? { ...r, kind: 'major' } : r)); // (every crossing has its zebras, a side street's too)
    const tint = nycGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'asphalt');
    if (L.streets) { asphalt.color.setRGB(1.5, 1.45, 1.36); tint.color.copy(asphalt.color); } // (the grey of tar that has been driven on for years, not of a road made yesterday)
    streets = LK.layStreets({ K, scene, roads: laid, addBatch, swMat, asphalt, M, swTile: SW_TILE, sw: L.streets ? 1.7 : SIDEWALK_W, majorW: 6.9, freeways: 'dressed', decks, ...(L.streets ? { tint, wear: !lite, minorW: 2, walk: 0.8, bar: 0.36, bend: 0.5, median: (r, pts) => { if (!r.rule?.median) return false; malls.push([r, pts]); return true; } } : null) });
  }
  K.setCarNet(net);
  // (dressing counts for the smoke test's summary: world.levelStats)
  const dstats = { netEdges: net.edges.length, lamps: 0, avenueEdges: 0 };
  if (world) world.levelStats = dstats;

  // ---- parks: Central Park, Bryant Park, the plazas ----
  const onRoad = LK.roadIndex(roads, SIDEWALK_W, 2);
  const built = builtMap(L); // (the buildings by their own outlines; the boxes round the turned ones took in half the pavement)
  const lmBoxes = LMS.filter((lm) => !L.streets || !/building|district/.test(lm.kind)).map((lm) => {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    return [lm.x, lm.z, (lm.w * c + lm.d * s) / 2 + 2, (lm.w * s + lm.d * c) / 2 + 2];
  });
  const noTree = [...(ringPoly ? [ringPoly] : []), ...HIGH_LINE_STRIPS, ...CLEAR];
  const onRing = (x, z) => !!ringPoly && pointInPoly(x, z, ringPoly);
  const onLandmark = (x, z) => built(x, z, 0.35) || lmBoxes.some(([lx, lz, hw, hd]) => Math.abs(x - lx) < hw && Math.abs(z - lz) < hd)
    || noTree.some((poly) => pointInPoly(x, z, poly));
  const onFoot = LK.offFreeways(roads);
  for (const q of L.paths) if (!q.laid) for (const way of onFoot(q.points)) for (const pts of clipVenue(way, 0)) addBatch(ribbon(pts, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.04), D.gravel);
  const inBuilding = LK.lotIndex(L.buildings, 0.25); // (the survey's trees and the map's outlines do not agree everywhere: crowns came up through the roofs)
  // (the parks' own trees, benches and lamps: not in a house or on the rink's ice either, and none where the ground is kept open. The Library's terrace and the
  //  old hospital's shell have trees standing in them)
  const inLandmark = LK.lotIndex(L.landmarks.filter((lm) => Math.abs(Math.sin(2 * (lm.rotY || 0))) > 0.05 && !/^(nypl|smallpox_hospital)$/.test(lm.id)), 0.15);
  const taken = (x, z) => inBuilding(x, z) || inLandmark(x, z) || CLEAR.some((poly) => pointInPoly(x, z, poly));
  const treeOK = (x, z, poly) => (!poly || pointInPoly(x, z, poly)) && !isWater(x, z) && !onRoad(x, z, 1.2) && !onLandmark(x, z) && !inBuilding(x, z);
  let trees = 0;
  // The surveyed trees, in order until the cap: every elm (the Mall), Central
  // Park's woodland, the plane trees, then the street trees thinned evenly.
  // Instanced (draws by template, not by tree); phone LOW keeps the park.
  const TREE_CAP = L.trees ? (!glb ? 1400 : lite ? 2800 : 7500) - (L.treesGone || 0) : lite ? 260 : 900; // (the parks' own come with their ground: nycParkGround.js)
  const tree = (x, z, s, kind) => { if (trees < TREE_CAP && !onDeck(x, z, 0.4)) { scene.add(makeParkTree(x, z, s * PS, kind)); trees++; } };
  if (L.trees) {
    // (open lawns stay open: Sheep Meadow, the Great Lawn, the ring box)
    const meadows = L.parks.filter((p) => /meadow|great lawn/i.test(p.name)).map((p) => p.polygon);
    const ok = ([x, z]) => !isWater(x, z) && !onRoad(x, z, L.streets ? 0.15 - SIDEWALK_W : 0.3) && !onLandmark(x, z) && !inRingBox(x, z) && !meadows.some((q) => pointInPoly(x, z, q));
    const list = [];
    for (const kinds of [['elm'], ['park'], ['plane'], ['street', null]]) {
      const tier = L.trees.filter((t) => kinds.includes(t[2]) || (kinds.includes(null) && !['elm', 'park', 'plane', 'street'].includes(t[2]))).filter(ok);
      const room = TREE_CAP - list.length;
      if (room <= 0) break;
      const step = tier.length > room ? tier.length / room : 1;
      for (let i = 0; i < tier.length && list.length < TREE_CAP; i += step) list.push(tier[Math.floor(i)]);
    }
    // (nycLandscape.js sizes each layout kind to its species' true height at s = 1)
    for (const [x, z, kind] of list) tree(x, z, 0.9 + Math.random() * 0.2, kind);
  }
  // Hudson / East River piers (parks with surface 'pier'): a concrete deck
  // 0.8u over the water on a dark pile edge, under their sheds
  const PIER_Y = 0.8, pierDecks = [], pierEdge = [[], [], []];
  const pierPolys = L.parks.filter((p) => p.surface === 'pier').map((p) => p.polygon);
  for (const p of L.parks) {
    if (p.surface !== 'pier') continue;
    if (!p.laid) pierDecks.push(polygonGeom(p.polygon, PIER_Y, 1 / SW_TILE));
    const [pos, , idx] = pierEdge;
    for (let i = 0; i < p.polygon.length; i++) {
      const a = p.polygon[i], b = p.polygon[(i + 1) % p.polygon.length], i0 = pos.length / 3;
      // (both faces, own vertices each: rings come in either winding)
      for (let k = 0; k < 2; k++) pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], PIER_Y, b[1], a[0], PIER_Y, a[1]);
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0 + 4, i0 + 6, i0 + 5, i0 + 4, i0 + 7, i0 + 6);
    }
  }
  if (pierDecks.length) {
    addBatch(mergeGeometries(pierDecks, false), swMat);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pierEdge[0], 3));
    g.setIndex(pierEdge[2]);
    g.computeVertexNormals();
    addBatch(g, D.steelDark);
  }
  layParkGround({ L, addBatch, polygonGeom, base: lawnMat });
  const cpPoly = L.parks.find((q) => /^central park$/i.test(q.name))?.polygon || null;
  const layers = LK.parkLayers(L.parks);
  for (const p of L.parks) {
    if (p.surface === 'pier') continue;
    // (in Central Park: ballfields are grass, playgrounds and nameless paved bits park asphalt, not white plaza stone)
    const inCP = cpPoly && pointInPoly(p.polygon[0][0], p.polygon[0][1], cpPoly);
    if (inCP && /ballfield/i.test(p.name)) p.kind = 'lawn';
    const plaza = { parking: roadMat, gravel: D.gravel, paved: inCP ? D.gravel : plazaMat }[p.surface] || plazaMat;
    const uv = p.kind === 'plaza' && p.surface === 'parking' ? 1 / ASPHALT_TILE : p.surface === 'paved' ? 1 / SW_TILE : 1 / 14;
    const base = p.kind === 'plaza' ? plaza : p.kind === 'lawn' ? lawnMat : grassMat;
    const lay = !p.fill ? (layers.get(p) || 0) * 2 : p.kind === 'plaza' ? 3 : 2;
    addBatch(polygonGeom(p.polygon, 0.03 + lay * 0.0009, uv), lay ? LK.decal(base, lay) : base); // (a hair higher for each layer: at one height the paving of a plaza still broke through its lawn in bars)
    for (const q of p.paths) for (const pts of onFoot(q.points)) addBatch(ribbon(pts, -q.width / 2, q.width / 2, 0.04), D.gravel);
    if (p.kind === 'plaza' || p.kind === 'beach' || L.trees) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p.polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    // A loose scatter, denser where it is woodland (open lawns: Sheep Meadow, the Great Lawn, stay open)
    if (/meadow|great lawn/i.test(p.name)) continue;
    const step = (lite ? 16 : 11) * 0.7;
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      if (Math.random() < (p.kind === 'lawn' ? 0.8 : 0.55)) continue;
      const tx = x + (Math.random() - 0.5) * step * 0.7, tz = z + (Math.random() - 0.5) * step * 0.7;
      if (p.paths.some((q) => distToPolyline(tx, tz, q.points) < q.width / 2 + 2)) continue;
      if (treeOK(tx, tz, p.polygon)) tree(tx, tz, 0.9 + Math.random() * 0.2, 'park');
    }
  }

  // ---- buildings: Midtown's blocks from the kit ----
  const picked = new Map();
  // Turned lots (the grid's ~29 deg): the building keeps its axis box (w, d)
  // for the broad phase and carries its own footprint (obb) for contact,
  // camera rays and the look map; kit pieces are fitted to the lot itself
  const turned = (r) => Math.abs(Math.sin(2 * (r || 0))) > 0.05;
  const orient = (b, w, d, r) => { if (turned(r)) b.obb = { hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r) }; };
  const lotOf = (w, d, r) => (turned(r) ? { w, d } : null);
  // Rooftop kit (city.js entry.roof, falls with the building): a wooden water
  // tank on most pre-war, tenement and white-brick roofs (one or two), a plant
  // room on the glass slabs; true size. Off on phone LOW (the procedural tier).
  const TANK = glb && _kit('nyc_water_tank'), MECH = glb && _kit('nyc_rooftop_mech');
  const roofFor = (o, rnd) => {
    if (o.h < 3 || o.h > 60 || Math.min(o.w, o.d) < 3) return null;
    const out = [], spot = () => [(rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.1];
    const low = o.h < 7; // (some of the street kit's have a tank of their own)
    if (TANK && /tenement|prewar|whitebrick/.test(o.style || 'prewar') && rnd() < (low ? 0.3 : 0.62)) {
      out.push({ url: TANK, fx: spot()[0], fz: spot()[1], ry: rnd() * 6.28, s: low ? S * 0.75 : S });
      if (!low && o.w * o.d > 32 && rnd() < 0.5) out.push({ url: TANK, fx: spot()[0], fz: spot()[1], ry: rnd() * 6.28, s: S });
    }
    if (MECH && (/glass/.test(o.style || '') || rnd() < 0.25) && rnd() < 0.7) out.push({ url: MECH, fx: spot()[0] * 0.6, fz: spot()[1] * 0.6, ry: Math.round(rnd() * 4) * Math.PI / 2, s: S });
    return out.length ? out : null;
  };
  const frontage = new Map((L.rawBuildings || []).map((b) => [b.id, b.frontage]));
  // A piece on a pier (nycManifest NYC_PIER_LOTS): `length` out along the pier, whose landward end is the lot's own +X
  const placePier = (o, [kind, x, z, length, width, h]) => {
    const def = NYC_PIER_GLBS[kind], rot = (o.rotY || 0) + (def.along === 'z' ? Math.PI / 2 : 0);
    const [w, d] = def.along === 'z' ? [width, length] : [length, width], c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const aw = w * c + d * s, ad = w * s + d * c;
    if (inRingBox(x, z, aw / 2, ad / 2)) return;
    const b = new K.Building(x, z, aw, ad, h, { skipWindows: true });
    b.layoutId = o.id; b._skipBodyIM = true; b.onWater = true; b.debrisTint = 0xc4bfb2;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    orient(b, w, d, rot);
    K.queueGLB({ url: def.url, h, building: b, maxW: aw, maxD: ad, rotY: rot, stretch: def.stretch, lot: lotOf(w, d, rot) });
  };
  // Central Park's own houses (one draw with the bridge's decks), where the kit had city buildings for them: diners by the rink, row
  // houses at the head of the Mall
  const one = decks ? new LK.OneMesh(decks.material) : null, centralPark = L.centralPark ? [L.centralPark] : L.parks.filter((p) => /^central park$/i.test(p.name || ''));
  const placeBlock = (o) => {
    if (one && !o.cell && o.h < 2.4 && centralPark.some((p) => pointInPoly(o.x, o.z, p.polygon))) {
      const b = new K.Building(o.x, o.z, o.w, o.d, o.h, { skipWindows: true });
      b.layoutId = o.id; b._skipBodyIM = true; b.debrisTint = 0x8a5a48; b.pendingGLB = o.id + '_park_house (procedural)';
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      orient(b, o.w, o.d, o.rotY);
      one.add(b, one.flatten(parkHouse(o.w, o.d, o.h, o.id.charCodeAt(o.id.length - 1) % 3)), o.x, o.z, o.rotY || 0);
      return;
    }
    const onPier = glb && NYC_PIER_LOTS[o.id];
    if (onPier) {
      for (const p of onPier) {
        if (p[0]) placePier(o, p);
        else placeBlock({ ...o, id: o.id + '_head', x: p[1], z: p[2], w: p[3], d: p[4], h: p[5] });
      }
      return;
    }
    const color = LK.facadeColor();
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0));
    const aw = o.w * c + o.d * s, ad = o.w * s + o.d * c;
    if (inRingBox(o.x, o.z, aw / 2, ad / 2)) return; // the Title Match venue stands here
    if (o.x < B.minX || o.x > B.maxX || o.z < B.minZ || o.z > B.maxZ) return; // (a lot whose centre lies past the edge)
    // a split lot's cell out over the river (a lot's rect overhanging the bulkhead): left out
    if (o.cell && isWater(o.x, o.z) && !L.onPier.has(o.id) && !pierPolys.some((q) => pointInPoly(o.x, o.z, q))) return;
    // A kit piece made for this very footprint (nycManifest layoutIds)
    const own = Object.values(NYC_KIT_GLBS).find((d) => d.ready && d.layoutIds && d.layoutIds.includes(o.id));
    if (own) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
      b.layoutId = o.id; b._skipBodyIM = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      b.debrisTint = _stoneOf(own.file);
      orient(b, o.w, o.d, o.rotY);
      K.queueGLB({ url: NYC_BASE + own.file, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, stretch: 1.6, lot: lotOf(o.w, o.d, o.rotY) });
      return;
    }
    const rnd = _seeded(o.id + ':' + Math.round(o.x) + ':' + Math.round(o.z));
    const url = _pickGeneric(o.h, null, rnd, o.style);
    if (!url) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { color, noDecor: true, noRoofProps: true, windows: { scale: 0.65, faces: lite ? 2 : 4, minH: 2.5 } });
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      return;
    }
    // Long low blocks split into lots ~1.5x their height
    if (!o.cell && o.h < 18) {
      const cell = Math.max(o.h * 1.5, 6);
      const nx = Math.min(4, Math.max(1, Math.round(o.w / cell))), nz = Math.min(4, Math.max(1, Math.round(o.d / cell)));
      if (nx * nz > 1) {
        const r = o.rotY || 0, cw = o.w / nx, cd = o.d / nz;
        const ax = [Math.cos(r), -Math.sin(r)], az = [Math.sin(r), Math.cos(r)];
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          if (nx >= 3 && nz >= 3 && i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
          const u = (i + 0.5) * cw - o.w / 2, v = (j + 0.5) * cd - o.d / 2;
          placeBlock({ ...o, cell: true, x: o.x + ax[0] * u + az[0] * v, z: o.z + ax[1] * u + az[1] * v, w: cw, d: cd, h: o.h * (0.9 + rnd() * 0.2) });
        }
        return;
      }
    }
    const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
    b.layoutId = o.id;
    b._skipBodyIM = true;
    // a shed on a pier deck, or hanging over its edge: there on purpose (the
    // water grid is 4u, the decks are notches in the river)
    if (L.onPier.has(o.id) || (isWater(o.x, o.z) && pierPolys.some((q) => pointInPoly(o.x, o.z, q) || distToPolyline(o.x, o.z, q) < 4))) b.onWater = true;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    const cx = Math.floor(o.x / 24), cz = Math.floor(o.z / 24);
    const avoid = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const u of picked.get((cx + i) + ':' + (cz + j)) || []) avoid.add(u);
    const low = o.h < 18, hand = low ? _dealt(o.h, o.style, avoid, rnd, frontage.get(o.id)) : null;
    const pick = (low ? hand[0] : _pickGeneric(o.h, avoid, rnd, o.style)) || url;
    const k = cx + ':' + cz;
    if (!picked.has(k)) picked.set(k, []);
    picked.get(k).push(pick);
    const fill = low;
    // (read at the collapse: a fill row may have placed another kit piece than the pick)
    b._pick = pick; Object.defineProperty(b, 'debrisTint', _TINT);
    orient(b, o.w, o.d, o.rotY);
    K.queueGLB({ url: pick, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, pool: hand || _sizedDefs(o.h, o.style).map((g) => g.url), stretch: 1.3, fill, vary: low, split: low ? 0.4 : 0, lot: lotOf(o.w, o.d, o.rotY), roof: roofFor(o, rnd) });
  };
  for (const o of L.buildings) if (!(lite && o.phoneSkip) && !(/^fill_/.test(o.id) && inRingBox(o.x, o.z, 12, 12))) placeBlock(o); // (what tools/infill_layout.mjs put on bare ground gives way to the Title Match's ring)

  // ---- landmarks ----
  for (const lm of LMS) {
    if (OWN_IDS.has(lm.id)) continue; // (nycLandmarks.js, below)
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    const aw = lm.w * c + lm.d * s, ad = lm.w * s + lm.d * c;
    if (onMat(lm.x, lm.z, aw / 2, ad / 2) || (lm.kind === 'prop' && lm.h < 4 && inRingBox(lm.x, lm.z))) { console.info('[nyc] landmark inside the ring venue, left out:', lm.id); continue; }
    const hp = lm.hp || Math.max(120, Math.round(lm.h * 3 + lm.w * lm.d * 0.05));
    const b = new K.Building(lm.x, lm.z, aw, ad, lm.h, { skipWindows: true });
    orient(b, lm.w, lm.d, lm.rotY);
    b._skipBodyIM = true;
    b.maxHp = hp; b.hp = hp;
    b.landmarkId = lm.id;
    b.landmarkName = lm.name; // "THROUGH THE CHRYSLER BUILDING!" (wrestling callouts)
    if (lm.kind === 'bridge' || /intrepid/.test(lm.id)) b.onWater = true; // (over or moored on the river on purpose)
    b.debrisTint = _stoneOf(_landmarkGLB(lm.id)?.file || lm.id);
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    const def = _landmarkGLB(lm.id);
    if (def) {
      // nyc-design's models are built at true size: uniform 0.2 u/m (a spire
      // makes the layout's roof height a poor scale reference)
      const h = def.trueHeightM * S;
      const url = NYC_BASE + def.file;
      const rotY = def.face ? LK.faceRot(lm.rotY || 0, def.face) : def.faceX ? LK.faceRot(lm.rotY || 0, def.faceX, true) : (lm.rotY || 0);
      if (def.shiftM || def.offsetM) {
        // A model whose origin is not its building's centre: the site moves
        // shiftM metres along the model's front (+Z), and/or offsetM [east, south] metres on the map
        grid.remove(b);
        b.x += Math.sin(rotY) * (def.shiftM || 0) * S + (def.offsetM?.[0] || 0) * S; b.z += Math.cos(rotY) * (def.shiftM || 0) * S + (def.offsetM?.[1] || 0) * S;
        b.group.position.set(b.x, 0, b.z); b.group.updateMatrix();
        grid.add(b);
      }
      // (models whose z0 is the waterline or a bank: intrepid, gapstow_bridge sit at the water surface, not lifted to their keel)
      const y0 = /^(intrepid|gapstow_bridge)$/.test(lm.id) ? 0.2 : def.y0 != null ? def.y0 * S : undefined;
      if (def.far && !isMobile) {
        // Its column in the heroes' far atlas: merged with its neighbours at a distance (city.js _buildFarHeroProxies)
        b.farSlot = { u: (def.far[0] + 0.5) / NYC_HEROES_FAR.cols, v0: def.far[1] / NYC_HEROES_FAR.bands, vs: 1 / NYC_HEROES_FAR.bands };
        K.setFarAtlas(NYC_BASE + NYC_HEROES_FAR.file);
      }
      if (FITTED[lm.id]) K.queueGLB({ url: url + '#' + lm.id, make: (get) => drawnIn(get(url), lm.w, lm.d, lm.rotY, S, K.floatGeom), h: 1, building: b, maxW: 0, maxD: 0, rotY: 0, landmark: true, atOrigin: true, y0: 0 });
      else if (def.exact) K.queueGLB({ url, h: def.trueHeightM * S, building: b, maxW: 0, maxD: 0, rotY, landmark: true, atOrigin: !!def.atOrigin, y0 });
      else if (def.fit === 'footprint') K.queueGLB({ url, h: lm.h * (def.maxH || 1.6), building: b, maxW: aw, maxD: ad, rotY, landmark: true, stretch: def.stretch || 1.3, lot: lotOf(lm.w, lm.d, lm.rotY) });
      else K.queueGLB({ url, h, building: b, maxW: 0, maxD: 0, rotY, landmark: true, y0 });
      continue;
    }
    // Procedural massing until the GLB is ready, at true height (spire
    // included) over the layout's roof height
    const hTrue = Math.max(lm.h, (lm.heightM || 0) * S);
    const bld = _builderFor(lm.id, lm.h);
    const mesh = (bld || BUILDERS.block)(hTrue, lm.w, lm.d, M, D, lm.h);
    mesh.userData.procedural = true;
    _tileUVs(mesh);
    const pend = NYC_LANDMARK_GLBS.find((g) => !g.ready && (g.ids ? g.ids.includes(lm.id) : g.id === lm.id));
    // (listed by the smoke test as pending, not failed)
    b.pendingGLB = pend ? pend.file : lm.id + ' (procedural)';
    mesh.position.set(lm.x, 0, lm.z);
    mesh.rotation.y = lm.rotY || 0;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    b.customMesh = mesh;
  }

  if (decks) {
    const main = decks.paths.find((p) => p.drawn); if (main) main.building = buildings.find((b) => b.landmarkId === 'queensboro_bridge');
    decks.raise({ K, scene, buildings, grid, one, hp: 60, tint: 0x9a948c, bounds: B });
    one.build(scene);
  }
  // ---- the landmarks built in code ----
  const own = { K, scene, world, L, M, D, lite, glb, ring, buildings, grid, animators, addBatch, lawnMat, ribbon, polygonGeom, pointInPoly, distToPolyline, isWater, inRingBox, onRoad, taken, splash: waterSplash,
    names: new Map(L.landmarks.map((lm) => [lm.id, lm.name])), tree: (x, z, s, kind, y = 0) => { if (y < 0.5 && onDeck(x, z, 0.4)) return; const t = makeParkTree(x, z, s * PS, kind); if (y) t.position.y += y; scene.add(t); } };
  buildNycOwn(own);

  // ---- Times Square: stacked LED screens and billboards on the faces round the bow-tie ----
  // (nyc_detail.json timesSquare.signs: a layout building and the faces of its
  // rect that look onto the square). One mesh per sign building, a child of
  // its group so the screens come down with it; one shared unlit atlas whose
  // offset steps every few seconds (the screens change together)
  const signs = (L.detail?.timesSquare?.signs || []).filter((s) => !['b1494', 'b127', 'b78', 'b148', 'b2017', 'b2135', 'b653', 'b91', 'b2514'].includes(s.id)); // (20 Times Square has its own: nycHouses.js; and nycSquare.js hangs those that stand on frames)
  if (signs.length) {
    const TS = 512, cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const g2 = cv.getContext('2d');
    const WORDS = ['KAIJU HAVOC', 'LIVE', 'BREAKING', 'FIGHT NIGHT', 'TONIGHT', 'NEWS 24', 'SALE', '怪獣', 'TITLE MATCH', 'NOW SHOWING', 'EVACUATE', 'MIDTOWN'];
    const HUES = ['#e8202a', '#1c6cf2', '#f2c41c', '#18c27a', '#ff6a1a', '#c8242e', '#ffffff', '#0fd2e6'];
    // 4 x 4 cells, each an ad: a gradient ground, a slogan, bars
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 128, y = Math.floor(i / 4) * 128, a = HUES[i % HUES.length], b = HUES[(i * 5 + 3) % HUES.length];
      const gr = g2.createLinearGradient(x, y, x + 128, y + 128); gr.addColorStop(0, a); gr.addColorStop(1, '#101018');
      g2.fillStyle = gr; g2.fillRect(x, y, 128, 128);
      g2.fillStyle = b; g2.fillRect(x + 6, y + 92, 116, 10);
      g2.font = '900 26px Impact, "Arial Black", sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillStyle = '#ffffff'; g2.fillText(WORDS[i % WORDS.length], x + 64, y + 52, 116);
      g2.strokeStyle = '#05050a'; g2.lineWidth = 4; g2.strokeRect(x + 2, y + 2, 124, 124);
    }
    // nyc-design's 4 x 4 billboard atlas (assets/textures/nyc_billboards.jpg) once it loads; the canvas until then
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
    const led = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true });
    new PictureLoader().load(assetURL('./assets/textures/nyc_billboards.jpg'), (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      t.offset.copy(tex.offset); tex.dispose(); tex.image = t.image; tex.needsUpdate = true; t.dispose(); tsTex.dispose(); tsTex.needsUpdate = true; // (dispose: the canvas was on the card already, in storage of its size)
    }, undefined, () => { /* the canvas stays */ });
    // One Times Square's own screens (its GLB's 'nyc_ts_screens' material) step with them, and show the same ads: its
    // model's copy of the sheet is an old one (a glTF's v runs down: the picture not flipped)
    const tsTex = tex.clone(); tsTex.flipY = false;
    const tsScreens = [tsTex];
    K.onTemplatesReady((sc, get) => {
      const def = NYC_LANDMARK_GLBS.find((g) => g.ready && g.id === 'one_times_square');
      get(def ? NYC_BASE + def.file : '')?.traverse((o) => {
        if (o.isMesh && o.material?.name === 'nyc_ts_screens' && o.material.map) {
          // (lit from within, like the ones hung round it: they were as dark as the wall in the square's own shadow)
          o.material.map = o.material.emissiveMap = tsTex; o.material.emissive.setScalar(0.62); o.material.emissiveIntensity = 1;
          o.material.needsUpdate = true;
        }
      });
    });
    led.userData.shared = true;
    const raw = new Map((L.rawBuildings || []).map((o) => [o.id, o]));
    // (the lots a model of its own replaced: eleven of the eighteen, and the square had lost their screens)
    const heroOf = new Map(_HEROES.flatMap((h) => h.replaces.map((id) => [id, h])));
    // The model's own wall seen square on from a face of its lot (it is seldom where the lot's is, and steps back as it
    // climbs): how far out it stands at each point of a grid of half units, u along the face from the lot's middle, y up
    const wallMap = (tpl, hero, o, off, N, T, half, top) => {
      const Q = 0.5, nu = Math.ceil(half * 2 / Q) + 1, ny = Math.ceil(top / Q) + 2, D = new Float32Array(nu * ny).fill(-99), v = [0, 1, 2].map(() => new THREE.Vector3()), q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      tpl.traverse((m) => {
        if (!m.isMesh) return;
        const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
        for (let i = 0; i < n; i += 3) {
          for (let k = 0; k < 3; k++) {
            v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld).multiplyScalar(S);
            const x = v[k].x + hero.x - o.cx, z = v[k].z + hero.z - o.cz;
            q[k][0] = (x * T[0] + z * T[1] + half) / Q; q[k][1] = v[k].y / Q; q[k][2] = x * N[0] + z * N[1] - off;
          }
          const [a, b, c] = q, den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
          if (Math.abs(den) < 1e-6) continue;
          const u0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), u1 = Math.min(nu - 1, Math.floor(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), y1 = Math.min(ny - 1, Math.floor(Math.max(a[1], b[1], c[1])));
          for (let u = u0; u <= u1; u++) for (let y = y0; y <= y1; y++) {
            const r = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, t = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
            if (r < 0 || t < 0 || r + t > 1) continue;
            const d = r * a[2] + t * b[2] + (1 - r - t) * c[2];
            if (d > D[u * ny + y]) D[u * ny + y] = d;
          }
        }
      });
      // how far out a cw x rh board hangs with its left end at a and its foot at y: null where the wall behind it is not one flat piece
      return (a, cw, y, rh) => {
        let lo = 99, hi = -99;
        for (let u = Math.round((a + half) / Q); u <= Math.round((a + cw + half) / Q); u++) for (let h = Math.round(y / Q); h <= Math.round((y + rh) / Q); h++) {
          const d = u < 0 || u >= nu || h >= ny ? -99 : D[u * ny + h];
          if (d < lo) lo = d; if (d > hi) hi = d;
          if (hi - lo > 0.4 || lo < -7) return null;
        }
        return hi + 0.1;
      };
    };
    const hang = (sg, o, owners, hero, model) => {
      const r = +o.rot || 0, c = Math.cos(r), s = Math.sin(r), hw = o.w / 2, hd = o.d / 2;
      const top = Math.min(sg.signTopMetres * S, (o.height || 10) * 0.92), y0 = 1.2;
      if (top < y0 + 1.5) return;
      const parts = new Map(); // owner -> [pos, uv, col, idx]
      const rng = _seeded('ts:' + sg.id);
      for (const f of sg.faces) {
        // face frame: n the outward normal (local), t along the face, its half length
        const ax = f[1] === 'x', sg1 = f[0] === '+' ? 1 : -1;
        const nl = ax ? [sg1, 0] : [0, sg1], tl = ax ? [0, 1] : [1, 0], half = (ax ? hd : hw) + 0.6; // (wraps 0.6u round the corners)
        const off = (ax ? hw : hd) + 0.14;
        const N = [nl[0] * c + nl[1] * s, -nl[0] * s + nl[1] * c], T = [tl[0] * c + tl[1] * s, -tl[0] * s + tl[1] * c];
        const emit = (mid, y, cw, rh, out, thick = 0.12) => {
          const px = o.cx + N[0] * (off + out) + T[0] * mid, pz = o.cz + N[1] * (off + out) + T[1] * mid;
          let best = owners[0], bd = Infinity;
          for (const b of owners) { const d = Math.hypot(b.x - px, b.z - pz); if (d < bd) { bd = d; best = b; } }
          if (!parts.has(best)) parts.set(best, [[], [], [], []]);
          const [pos, uv, col, idx] = parts.get(best);
          const i0 = pos.length / 3, cell = Math.floor(rng() * 16), u0 = (cell % 4) / 4, v0 = 1 - (Math.floor(cell / 4) + 1) / 4, k = 0.88 + rng() * 0.12;
          for (const [ta, yy, uu, vv] of [[-cw / 2 + 0.08, y + 0.08, 0, 0], [cw / 2 - 0.08, y + 0.08, 1, 0], [cw / 2 - 0.08, y + rh - 0.08, 1, 1], [-cw / 2 + 0.08, y + rh - 0.08, 0, 1]]) {
            // (wound so the face looks out along N)
            const tt = sg1 * (ax ? -1 : 1) * ta;
            pos.push(px + T[0] * tt - best.x, yy, pz + T[1] * tt - best.z); uv.push(u0 + uu / 4, v0 + vv / 4); col.push(k, k, k);
          }
          idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
          // (its case: four dark sides back to the wall)
          for (let e = 0; e < 4; e++) {
            const a = i0 + e, b = i0 + (e + 1) % 4, j = pos.length / 3;
            for (const [q, back] of [[b, 0], [a, 0], [a, thick], [b, thick]]) { pos.push(pos[q * 3] - N[0] * back, pos[q * 3 + 1], pos[q * 3 + 2] - N[1] * back); uv.push(u0 + 0.125, v0 + 0.125); col.push(0.05, 0.05, 0.06); }
            idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
          }
        };
        if (model) { // (packed onto the walls the model has: a little past the lot's ends too)
          const H = half + 2.5, fits = wallMap(model, hero, o, off, N, T, H, top);
          for (let a = -H; a < H - 2;) {
            const want = 2.5 + rng() * 3.5; let used = 0;
            for (let y = y0; y < top - 1.8;) {
              let got = null;
              for (const [cw, rh] of [[want, 2.2 + rng() * 2.8], [want, 2], [2.5, 2]]) { if (a + cw > H || y + rh > top + 0.1) continue; const out = fits(a, cw, y, rh); if (out !== null) { got = [cw, rh, out]; break; } }
              if (!got) { y += 0.5; continue; }
              if (rng() > 0.07) emit(a + got[0] / 2, y, ...got);
              used = Math.max(used, got[0]); y += got[1];
            }
            a += used || 0.5;
          }
          continue;
        }
        // the screens: columns 2.5-6u wide, rows 2-5u tall, the odd gap
        for (let a = -half; a < half - 0.5;) {
          const cw = Math.min(half - a, 2.5 + rng() * 3.5);
          for (let y = y0; y < top - 0.8;) {
            const rh = Math.min(top - y, 2 + rng() * 3);
            if (rng() > 0.12) emit(a + cw / 2, y, cw, rh, 0);
            y += rh;
          }
          a += cw;
        }
      }
      for (const [b, [pos, uv, col, idx]] of parts) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, led);
        m.matrixAutoUpdate = false; m.updateMatrix();
        m.name = 'nyc_times_square_screens';
        m.userData.tears = true; // (a screen goes with the wall it hangs on: city.js _stTearSigns)
        b.group.add(m);
      }
    };
    for (const sg of signs) {
      const o = raw.get(sg.id), hero = heroOf.get(sg.id);
      if (!o) continue;
      // the Buildings standing on that lot (a long low lot is several), or the landmark, or the model that replaced it
      const id = hero ? hero.id : sg.landmark, owners = buildings.filter((b) => !b.destroyed && (id ? b.landmarkId === id : b.layoutId === sg.id));
      if (!owners.length) continue;
      if (!hero) { hang(sg, o, owners, null, null); continue; }
      K.onTemplatesReady((sc, get) => { // (its walls are known once it has been read)
        const tpl = get(NYC_BASE + hero.file);
        if (!tpl || owners[0].destroyed) return;
        tpl.updateMatrixWorld(true);
        hang(sg, o, owners, hero, tpl);
      });
    }
    buildTimesSquare(own, { led, built, gravel: D.gravel, decal: LK.decal });
    let shown = 0;
    animators.push({ update(dt, time) { const n = Math.floor(time / 3.5); if (n !== shown) { shown = n; tex.offset.set((n % 4) / 4, Math.floor(n / 4) % 4 / 4); for (const m of tsScreens) m.offset.copy(tex.offset); } } });
  }

  if (L.streets) { // the avenues' malls and the greenway by the Hudson
    const path = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'asphalt'); path.color.setRGB(1.05, 1.12, 1.02);
    dstats.yard = buildYard(own); dstats.tunnels = buildTunnels(own, decks); dstats.cuts = buildCuts(own); dstats.lots = buildLots(own); own.lateQ?.finish();
    dstats.malls = buildMalls(own, malls, { onDeck }); dstats.greenway = buildGreenway(own, L.streets.greenway, { mat: path, yellow: M.yellow, streets, built, onDeck });
  }

  // ---- the Title Match venue (wrestling mode only) ----
  if (ring) buildArena(scene, world, { lite, glb, animators, grid, inside: null });

  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const windowPulse = K.buildGlobalWindows(scene, LK.windows);
  if (windowPulse) animators.push(windowPulse);

  // ---- street dressing: lamps, signals, shelters, corner furniture, the park ----
  {
    // NYC props at true size (manifest heightM x 0.2), Chicago's at their kit height
    const propH = (name, chi) => { const d = NYC_PROP_GLBS.find((p) => p.name === name); return d && d.heightM ? d.heightM * (/_(scaffold|rock)/.test(name) ? S : furnitureUPM(d.heightM)) : chi; };
    for (const n of ['chi_streetlamp', 'chi_bus_shelter']) {
      K.propScene(n)?.traverse((o) => { if (o.isMesh && o.material.emissiveMap) o.material.emissiveIntensity = 0.08; });
    }
    // NYC's own lamp when nyc-design ships one, else Chicago's, else the Tokyo kit lamp, else procedural
    const lampName = K.hasProp('nyc_streetlamp') ? 'nyc_streetlamp' : K.hasProp('chi_streetlamp') ? 'chi_streetlamp' : 'street_lamp';
    const hasLamp = K.hasProp(lampName);
    // (NYC's cobra-heads ~35 m apart on each side; Chicago's lamps sparser)
    const lampEvery = lampName === 'nyc_streetlamp' ? (lite ? 26 : 14) : lite ? 56 : 34;
    let n = 0;
    for (const e of net.edges) {
      const w = e.laneOff * 4;
      if (w < MAJOR_W) continue;
      for (let t = Math.min(6, e.len / 2); t < e.len - 3; t += lampEvery) {
        // (one side, then the other; where that side is another street's lanes, the one across from it)
        let s = (n++ % 2) ? 1 : -1, off = s * (w / 2 + 0.25);
        const at = (o) => [net.nodes[e.a].x + e.dx * t - e.dz * o, net.nodes[e.a].z + e.dz * t + e.dx * o];
        if (streets.on(...at(off))) { s = -s; off = -off; }
        const [x, z] = at(off);
        if (isWater(x, z) || onRing(x, z) || streets.on(x, z) || onDeck(x, z, 0.5)) continue;
        const lamp = hasLamp ? K.cloneProp(lampName, propH(lampName, 2)) : LK.makeLamp();
        if (!hasLamp) lamp.scale.setScalar(PS);
        lamp.position.set(x, 0, z);
        lamp.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
        lamp.matrixAutoUpdate = false; lamp.updateMatrix();
        lamp.userData.instance = true; if (!lite) lamp.userData.instanceReach = 300;
        scene.add(lamp);
        dstats.lamps++;
      }
    }
    // Traffic lights (signals.js: what to say there to add one or refuse one): arms out over the avenues, posts at the side streets
    cityLights({ K, scene, world, animators, buildings, lite, roads, points: L.signals, traffic: net, prop: 'nyc_traffic_signal', reach: lite ? 0 : 300, height: propH('nyc_traffic_signal', 1.6), tile: lite ? Infinity : 480,
      post: { c: { pole: [0, 15], head: [1, 15], red: [3, 15], amber: [4, 15], green: [5, 15] } }, arm: (w) => w.half > (L.streets ? 1.55 : 2.5),
      on: (x, z, pad) => streets.on(x, z, pad), free: (x, z) => !isWater(x, z) && !onDeck(x, z, 0.5) && !onRing(x, z) && !inRingBox(x, z) && !(L.mouths || []).some(([mx, mz, to, w]) => { const dx = x - mx, dz = z - mz, c = Math.cos(to), s = Math.sin(to), f = dx * c + dz * s; return f > -2 && f < 7 && Math.abs(dz * c - dx * s) < w / 2 + 0.8; }) }); // (nor in a tunnel's portal)
    // One prop at true size, instanced (seeded so a run looks the same each time)
    const rng = _seeded('nyc-dressing');
    const put = (name, x, z, ry, inLane = false) => {
      if (!K.hasProp(name) || isWater(x, z) || onRing(x, z) || inRingBox(x, z) || onDeck(x, z, 0.5) || (!inLane && streets.on(x, z))) return false;
      const p = K.cloneProp(name, propH(name, 1));
      p.position.set(x, 0, z); p.rotation.y = ry;
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      if (!lite && !/rock|lamp/.test(name)) p.userData.instanceReach = /hydrant|trash|mailbox/.test(name) ? 130 : 220;
      scene.add(p);
      return true;
    };
    // What stands on the pavements, at its surveyed places (nycFurniture.js), and who walks there (nycPeople.js)
    const count = {}, sunk = (x, z) => !!L.sunk?.near(x, z, 0.3), walks = walksOf(roads, (x, z) => !sunk(x, z) && !streets.on(x, z, 0.02) && !isWater(x, z) && !onRing(x, z) && !inRingBox(x, z) && !built(x, z));
    const steam = net.edges.filter((e) => e.rule?.big && e.len > 14 && Math.hypot(net.nodes[e.a].x - 30, net.nodes[e.a].z - 40) < 330).filter((_, i) => i % 23 === 4).slice(0, lite ? 8 : 26).map((e) => { const t = e.len * 0.4, o = (e.rule.hi - 0.35) * 0.5; return [net.nodes[e.a].x + e.dx * t - e.dz * o, net.nodes[e.a].z + e.dz * t + e.dx * o]; });
    const dressed = dressStreets(own, { put, walks, rng, steam });
    if (world) world.nycStreets = dressed.n;
    if (!ring) buildRiders(own);
    if (!lite && !ring) buildPeople(own, { walks: walks.map((w) => [w.x0, w.z0, w.x1, w.z1]), runs: drivesOf(L), places: own.places || [], built: (x, z, pad) => sunk(x, z) || built(x, z, pad) || dressed.taken(x, z, 0.2) });
    // Parked cars along the kerbs and in the surface lots (parkedCars.js): Manhattan parks bumper to bumper
    {
      const { kerb, lot } = parkCars({ K, scene, rng, net, roads, lots: [...L.parks.filter((p) => p.surface === 'parking' && !p.coaches).map((p) => p.polygon), YARD_LOT], inside: pointInPoly, lite, majorW: MAJOR_W, busy: 0.62, ...(lite ? {} : { kerbCap: 3000, reach: 240 }),
        blocked: (x, z) => isWater(x, z) || sunk(x, z) || onDeck(x, z) || onRing(x, z) || inRingBox(x, z, 1.5, 1.5) || onLandmark(x, z) });
      count.parkedKerb = kerb; count.parkedLots = lot;
    }
    // Central Park: bishop-crook lamps and benches along the walks, schist outcrops on the wooded lawns
    if (cpPoly) {
      let lamps = 0, benches = 0;
      const lampCap = lite ? 60 : 260, benchCap = lite ? 0 : 200;
      for (const q of L.paths) {
        let acc = 0;
        for (let i = 0; i + 1 < q.points.length && lamps < lampCap; i++) {
          const [ax, az] = q.points[i], [bx, bz] = q.points[i + 1], l = Math.hypot(bx - ax, bz - az);
          if (l < 0.01) continue;
          const dx = (bx - ax) / l, dz = (bz - az) / l;
          for (; acc < l; acc += 9) {
            const x = ax + dx * acc + dz * 0.9, z = az + dz * acc - dx * 0.9;
            if (!pointInPoly(x, z, cpPoly)) continue;
            if (put('nyc_park_lamp', x, z, Math.atan2(dx, dz))) lamps++;
            if (benches < benchCap && rng() < 0.5 && put('nyc_bench', x - dz * 1.6 + dx * 2, z + dx * 1.6 + dz * 2, Math.atan2(-dz, dx))) benches++;
          }
          acc -= l;
        }
      }
      const wooded = L.parks.filter((p) => p.kind === 'lawn' && p.surface === 'trees' && pointInPoly(p.polygon[0][0], p.polygon[0][1], cpPoly));
      const rocks = ['nyc_rock_umpire', 'nyc_rock_hump', 'nyc_rock_ledge'];
      for (let i = 0, n = 0; i < 400 && n < (lite ? 12 : 40) && wooded.length; i++) {
        const p = wooded[Math.floor(rng() * wooded.length)];
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const [x, z] of p.polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0);
        if (!pointInPoly(x, z, p.polygon) || onRoad(x, z, 1) || L.paths.some((q) => distToPolyline(x, z, q.points) < 2.5)) continue;
        if (put(rocks[n % 3], x, z, rng() * 6.28)) n++;
      }
    }
  }

  // ---- the surround: the rest of Manhattan, New Jersey, Queens and Brooklyn ----
  // Out to the ground plane's edge (where the look layer's world-edge fade
  // takes everything into the haze): the cartographer's surround boxes from
  // the footprint data (cls 0: a tax block of low fabric as one mass, 1: a
  // building of 40 m or more, One World Trade Center 5.5 km south among them,
  // 2: New Jersey), and Central Park carried north past the bounds. One merged
  // UNLIT mesh with baked sun shading (one draw) plus the outer ground (one draw).
  const G = GROUND / 2, RX0 = cxB - G, RX1 = cxB + G, RZ0 = czB - G, RZ1 = czB + G;
  const BU = 16, BV = 44, ST = 3.6; // a Manhattan block (~80 x 220 m) with its streets, in u (the outer ground's tile)
  const inPlay = (x, z, pad) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  // Central Park past the bounds: the v range of the layout's park polygon, from its south edge north
  const cpark = (() => {
    const p = L.centralPark || L.parks.find((q) => /^central park$/i.test(q.name));
    if (!p) return null;
    const vs = p.polygon.map(([x, z]) => toV(x, z)), us = p.polygon.map(([x, z]) => toU(x, z));
    return { v0: Math.min(...vs), v1: Math.max(...vs), u0: Math.min(...us) };
  })();
  if (L.surround?.boxes?.length || cpark) {
    const sunL = new THREE.Vector3(0.55, 1.2, 0.65).normalize();
    const pos = [], uv = [], col = [], idx = [];
    const cc = new THREE.Color(), nn = new THREE.Vector3();
    // A box centred on (x, z), w along its local X, d along local Z, turned
    // by rot (three.js rotation.y: local X along (c, -s), local Z along (s, c))
    const addBox = (x, z, w, h, d, rot, tint, roof, y0 = 0) => {
      const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2;
      const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      for (const [a, b, nl, fw] of [[[-hw, hd], [hw, hd], [0, 1], w], [[hw, hd], [hw, -hd], [1, 0], d], [[hw, -hd], [-hw, -hd], [0, -1], w], [[-hw, -hd], [-hw, hd], [-1, 0], d]]) {
        nn.set(nl[0] * c + nl[1] * s, 0, -nl[0] * s + nl[1] * c);
        cc.copy(tint).multiplyScalar(Math.min(1, 0.6 + 0.5 * Math.max(0, nn.dot(sunL))) * 0.9);
        const i0 = pos.length / 3, u0 = (x * 0.37 + z * 0.61) / 6;
        const pa = P(a[0], a[1]), pb = P(b[0], b[1]);
        for (const [p, ly, uu] of [[pa, 0, 0], [pb, 0, fw], [pb, h, fw], [pa, h, 0]]) {
          pos.push(p[0], y0 + ly, p[1]); uv.push(u0 + uu / 6, ly / 3.2); col.push(cc.r, cc.g, cc.b);
        }
        idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      }
      const i0 = pos.length / 3;
      for (const [lx, lz] of [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]) { const p = P(lx, lz); pos.push(p[0], y0 + h, p[1]); uv.push(0.5, 0.03); col.push(roof.r, roof.g, roof.b); }
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    };
    // A flat patch on the grid (park lawn), just over the outer ground
    const addFlat = (v0, v1, u0, u1, tint) => {
      const i0 = pos.length / 3;
      for (const [vv, uu] of [[v0, u0], [v1, u0], [v1, u1], [v0, u1]]) { const p = fromVU(vv, uu); pos.push(p[0], 0.06, p[1]); uv.push(0.5, 0.03); col.push(tint.r, tint.g, tint.b); }
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    };
    const rnd = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const STONE = [0xd8cfbd, 0xcbbfa8, 0xe0dacd, 0xb9ae9a], BRICK = [0x9a6452, 0x8c5c4c, 0xa87660, 0x7c5a4e, 0xb08a6e], GLASSY = [0x7f93a6, 0x6a7c8e, 0x9eabb6, 0x8a98a2];
    const pick = (arr, k) => new THREE.Color(arr[Math.floor(rnd(k) * arr.length) % arr.length]);
    const ROOFS = [new THREE.Color(0x6e6a66), new THREE.Color(0x5b5f63), new THREE.Color(0x7d848a)];
    const GREEN = new THREE.Color(0x757e4a); // (the park's own lawn as it looks under the sun)
    const onGround = (x, z) => x > RX0 && x < RX1 && z > RZ0 && z < RZ1;
    // The Palisades: the New Jersey bluff rising from its foot line (surround
    // palisades.footLine, 'west': land rises west of it) to ~55 m in a short
    // wooded scarp, a plateau behind it; New Jersey's boxes behind the foot stand on top
    const PAL = L.surround?.palisades, palH = PAL ? (PAL.heightMetres || 55) * S : 0, palRun = 14, palDeep = 400;
    const palSide = PAL && PAL.side === 'east' ? -1 : 1;
    // signed distance behind the foot line (+ = up on the bluff), or -1e9 off its ends
    const behindFoot = (x, z) => {
      let best = -1e9, bd = Infinity;
      const fl = PAL.footLine;
      for (let i = 0; i + 1 < fl.length; i++) {
        const [ax, az] = fl[i], [bx, bz] = fl[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t - x, pz = az + dz * t - z, d = Math.hypot(px, pz);
        // (west of a north-going line is its left: (dz, -dx) points west when dz < 0)
        if (d < bd) { bd = d; const l = Math.sqrt(l2), wx = dz / l, wz = -dx / l, sgn = (wx < 0 ? 1 : -1) * palSide; best = ((x - ax) * wx + (z - az) * wz) * sgn; }
      }
      return best;
    };
    if (PAL?.footLine?.length >= 2) {
      const ROCK = new THREE.Color(0x6a6450), WOOD = new THREE.Color(0x4f6a3c), TOP = new THREE.Color(0x77745f);
      const fl = PAL.footLine;
      for (let i = 0; i + 1 < fl.length; i++) {
        const [ax, az] = fl[i], [bx, bz] = fl[i + 1], l = Math.hypot(bx - ax, bz - az);
        let wx = (bz - az) / l, wz = -(bx - ax) / l;
        if ((wx < 0 ? 1 : -1) * palSide < 0) { wx = -wx; wz = -wz; } // (toward the high side)
        const rows = [[0, 0, ROCK], [palRun * 0.5, palH * 0.75, WOOD], [palRun, palH, TOP], [palDeep, palH, TOP]];
        for (let r = 0; r + 1 < rows.length; r++) {
          const [o0, y0, c0] = rows[r], [o1, y1, c1] = rows[r + 1], i0 = pos.length / 3;
          for (const [px, pz, py, c] of [[ax + wx * o0, az + wz * o0, y0, c0], [bx + wx * o0, bz + wz * o0, y0, c0], [bx + wx * o1, bz + wz * o1, y1, c1], [ax + wx * o1, az + wz * o1, y1, c1]]) {
            pos.push(px, py, pz); uv.push(0.5, 0.03); col.push(c.r, c.g, c.b);
          }
          idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); // (both windings: either way the line runs)
        }
      }
    }
    // (phone LOW keeps the towers and the nearer low fabric)
    let k = 0;
    for (const [x, z, w, d, h, rot, cls] of L.surround?.boxes || []) {
      k++;
      if (!onGround(x, z) || inPlay(x, z, 1)) continue;
      const dEdge = Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ, 0);
      if (lite && cls !== 1 && dEdge > 200 && rnd(k * 1.7) < 0.5) continue;
      // towers glass or stone by height, low fabric brick or stone, New Jersey mixed
      // (inside Central Park: the Met, the Arsenal, the boathouses: pale stone, not brick)
      const inPark = cpark && toV(x, z) > cpark.v0 && toV(x, z) < cpark.v1 && toU(x, z) > cpark.u0;
      const tint = inPark ? pick(STONE, k) : cls === 1 ? pick(h > 30 ? GLASSY : rnd(k * 2.3) < 0.5 ? STONE : GLASSY, k) : pick(rnd(k * 6.7) < 0.55 ? BRICK : STONE, k * 3);
      addBox(x, z, w, h, d, rot || 0, tint, ROOFS[k % 3], PAL && cls === 2 && behindFoot(x, z) > palRun * 0.6 ? palH : 0);
    }
    // New Jersey as it is: apartment houses along the water under the bluff, Weehawken, Union City and West New York
    // packed on top of it, a tower here and there. (The data has some two hundred boxes for all of it: the far shore of
    // the Hudson was a lawn with a few brown slabs.)
    if (PAL?.footLine?.length >= 2) {
      const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
      const wet = (x, z) => farWater.some((w) => inRing(x, z, w.polygon) && !w.holes.some((h) => inRing(x, z, h)));
      const own = (L.surround.boxes || []).filter((b) => b[6] === 2), taken = (x, z, r) => own.some((b) => Math.hypot(b[0] - x, b[1] - z) < r + Math.max(b[2], b[3]) / 2);
      const fl = PAL.footLine, STEP = 15;
      let q = 7000;
      for (let i = 0; i + 1 < fl.length; i++) {
        const [ax, az] = fl[i], [bx, bz] = fl[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
        let wx = tz, wz = -tx;
        if ((wx < 0 ? 1 : -1) * palSide < 0) { wx = -wx; wz = -wz; }
        const rot = Math.atan2(-tz, tx);
        for (let s = STEP / 2; s < l; s += STEP) for (let o = -52; o <= (lite ? 60 : 170); o += STEP) {
          q++;
          if (o > -9 && o < palRun + 7) continue; // (the scarp itself is woods)
          const x = ax + tx * (s + (rnd(q) - 0.5) * 3) + wx * (o + (rnd(q * 1.3) - 0.5) * 3), z = az + tz * (s + (rnd(q) - 0.5) * 3) + wz * (o + (rnd(q * 1.3) - 0.5) * 3);
          if (!onGround(x, z) || inPlay(x, z, 6) || taken(x, z, 7)) continue;
          const top = o > 0, r = rnd(q * 2.9);
          if (!top && (wet(x, z) || wet(x - wx * 7, z - wz * 7) || wet(x + tx * 7, z + tz * 7) || wet(x - tx * 7, z - tz * 7))) continue;
          if (r > (top ? 0.9 : 0.8)) continue;
          const tall = rnd(q * 4.1) < (top ? 0.045 : 0.14), w = tall ? 6 + 3 * rnd(q * 5.3) : 9 + 4 * rnd(q * 5.3), d = tall ? 6 + 2 * rnd(q * 6.1) : 8 + 4 * rnd(q * 6.1);
          const h = tall ? 13 + 12 * rnd(q * 7.7) : top ? 1.7 + 1.9 * rnd(q * 7.7) : 3 + 4.5 * rnd(q * 7.7);
          addBox(x, z, w, h, d, rot, pick(tall ? (r < 0.4 ? GLASSY : STONE) : r < 0.48 ? BRICK : STONE, q), ROOFS[q % 3], top ? palH : 0);
        }
      }
    }
    // Central Park on north past the bounds (the blocks either side are in the boxes)
    if (cpark) {
      // (the lawn from the map's edge on, mottled, and the woods on it. It was a row of plain green sheets that began wherever
      //  a whole one fitted, with the street grid showing in the park before the first)
      const uTop = Math.max(...[[RX0, RZ0], [RX1, RZ0], [RX0, RZ1], [RX1, RZ1]].map(([x, z]) => toU(x, z))), CU = 16, CV = 14, shade = new THREE.Color();
      const uEnd = Math.min(uTop, cpark.u0 + 4000 * S); // (110th Street)
      const tone = (x, z) => shade.copy(GREEN).multiplyScalar(0.9 + 0.13 * Math.sin(x * 0.061 + 1.3) * Math.cos(z * 0.047) + 0.07 * Math.sin(x * 0.21 + z * 0.17));
      const wetPark = (L.surround?.water || []).filter((w) => w.polygon).map((w) => w.polygon), park = (x, z) => { const v = toV(x, z), u = toU(x, z); return v > cpark.v0 + 2 && v < cpark.v1 - 2 && u > cpark.u0 && u < uEnd; };
      for (let u = cpark.u0; u < uEnd; u += CU) for (let v = cpark.v0; v < cpark.v1; v += CV) {
        const v1 = Math.min(cpark.v1, v + CV), [mx, mz] = fromVU(v + CV / 2, u + CU / 2);
        if (!onGround(mx, mz)) continue;
        for (const region of OUTSIDE) {
          const piece = clipPoly([[v, u], [v1, u], [v1, u + CU], [v, u + CU]].map(([a, b]) => fromVU(a, b)), region);
          if (piece.length < 3) continue;
          const i0 = pos.length / 3;
          for (const [x, z] of piece) { const c = tone(x, z); pos.push(x, 0.06, z); uv.push(0.5, 0.03); col.push(c.r, c.g, c.b); }
          for (let i = 1; i + 1 < piece.length; i++) idx.push(i0, i0 + i, i0 + i + 1);
        }
      }
      // Trees: the city's own near the edge, further on a crown of a few facets each
      const boxes = (L.surround?.boxes || []).filter(([x, z]) => park(x, z)), free = (x, z) => park(x, z) && !inPlay(x, z, 1.5) && !wetPark.some((q) => pointInPoly(x, z, q)) && !boxes.some((b) => Math.hypot(b[0] - x, b[1] - z) < Math.max(b[2], b[3]) * 0.6 + 1.5);
      let k = 31000;
      for (let u = cpark.u0; u < uEnd; u += 7.5) for (let v = cpark.v0; v < cpark.v1; v += 7.5) {
        k++;
        const [x, z] = fromVU(v + rnd(k) * 7, u + rnd(k * 1.7) * 7);
        if (!onGround(x, z) || !free(x, z)) continue;
        const open = Math.sin(x * 0.034 + 0.7) * Math.cos(z * 0.029 + 0.4); // (glades: the Great Lawn, the ballfields)
        if (rnd(k * 2.3) > (open > 0.45 ? 0.08 : 0.72)) continue;
        if (!lite && inPlay(x, z, 45)) scene.add(makeParkTree(x, z, (0.9 + rnd(k * 4.1) * 0.25) * PS, 'park'));
        else for (let q = 0; q < (lite ? 1 : 2); q++) crown({ pos, uv, col, idx }, x + (rnd(k * 5 + q) - 0.5) * 5 * q, 0, z + (rnd(k * 6 + q) - 0.5) * 5 * q, 1.5 + rnd(k * 7 + q) * 1.1, 2.9 + rnd(k * 8 + q) * 1.3, k * 9 + q * 77, [0.5, 0.03], [0.064, 0.122, 0.033]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    // Facade tile: three storeys of windows a repeat (v: 3.2u), a plain roof texel at (0.5, 0.03)
    const TS = 128, cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#ece8e0'; g2.fillRect(0, 0, TS, TS);
    for (let r = 0; r < 3; r++) for (let b = 0; b < 6; b++) {
      const val = 90 + Math.random() * 50;
      g2.fillStyle = `rgb(${val | 0},${(val + 8) | 0},${(val + 16) | 0})`;
      g2.fillRect(b * TS / 6 + 4, r * TS / 3 + 9, TS / 6 - 8, TS / 3 - 18);
    }
    g2.fillStyle = '#ffffff'; g2.fillRect(48, TS - 8, 32, 8);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true }));
    mesh.frustumCulled = false;
    mesh.userData.backdrop = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
  }

  // ---- outer ground: the street grid, pavement and street trees under the surround ----
  {
    // one tile: 2 blocks crosstown by 4 uptown, mapped on the rotated grid
    const TV = BV * 2, TU = BU * 4, TS = 512, pv = TS / TV, pu = TS / TU;
    const cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#5e5d5a'; g2.fillRect(0, 0, TS, TS); // asphalt
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      const x0 = (i * BV + ST * 0.5) * pv, y0 = (j * BU + ST * 0.5) * pu, w = (BV - ST) * pv, h = (BU - ST) * pu;
      g2.fillStyle = '#b4afa6'; g2.fillRect(x0, y0, w, h);                         // sidewalk
      g2.fillStyle = '#8f8a82'; g2.fillRect(x0 + 1.0 * pv, y0 + 1.0 * pu, w - 2 * pv, h - 2 * pu); // the block
      g2.fillStyle = '#56703f';                                                      // street trees on the kerbs
      for (let t = 0; t < w; t += 3 * pv) for (const ty of [y0 + 0.5 * pu, y0 + h - 0.5 * pu]) {
        if (Math.random() < 0.5) { g2.beginPath(); g2.arc(x0 + t, ty, 0.8 * pv, 0, Math.PI * 2); g2.fill(); }
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    const rects = [[RX0, B.minX, RZ0, RZ1], [B.maxX, RX1, RZ0, RZ1], [B.minX, B.maxX, RZ0, B.minZ], [B.minX, B.maxX, B.maxZ, RZ1]];
    const pos = [], uv = [], idx = [];
    for (const [x0, x1, z0, z1] of rects) {
      if (x1 <= x0 || z1 <= z0) continue;
      const i0 = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { pos.push(x, 0.03, z); uv.push(toV(x, z) / TV, -toU(x, z) / TU); }
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const outer = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, fog: true }));
    outer.userData.outerGround = true;
    outer.matrixAutoUpdate = false; outer.updateMatrix();
    scene.add(outer);
  }

  // ---- play-area barrier ----
  const barrier = LK.playLimit(scene, B);

  animators.push(K.makePigeonFlock(scene));
  instance();
  dstats.opened = openCuts(L, scene, world); // (the ground opens over the cuttings: nycCuts.js)
  K.mergeStaticMeshes(scene);

  // Pedestrians: on land inside the bounds, spawned on sidewalks
  const sidewalkPoint = () => {
    for (let k = 0; k < 20; k++) {
      let r = Math.random() * net.total, ei = 0;
      while (ei < net.edges.length - 1 && r > net.edges[ei].len) { r -= net.edges[ei].len; ei++; }
      const e = net.edges[ei];
      if (!e) break;
      const off = (Math.random() < 0.5 ? 1 : -1) * (e.laneOff * 2 + 0.4);
      const x = net.nodes[e.a].x + e.dx * r - e.dz * off, z = net.nodes[e.a].z + e.dz * r + e.dx * off;
      if (!isWater(x, z) && !onRing(x, z) && !onDeck(x, z, 0.5) && x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ) return [x, z];
    }
    return [L.spawn.x, L.spawn.z];
  };
  K.setPedCfg({ blocked: (x, z) => isWater(x, z) || onRing(x, z), bounds: B, spawn: sidewalkPoint });

  return {
    buildings, grid, bodiesIM, cityAnimators: animators,
    cityRadius: Math.max(B.maxX - B.minX, B.maxZ - B.minZ) / 2,
    level: 'nyc', bounds: { ...B }, center: { x: cxB, z: czB },
    spawn: { ...L.spawn }, isWater, barrier, landPoint: sidewalkPoint,
    mapWater: L.water.map((w) => ({ kind: w.kind, polygon: w.polygon, holes: w.holes })),
    enemySpawns: L.enemySpawns, duelSpawns: L.duel, soldierSpawn: L.soldier, ringSite: L.ring,
  };
}
