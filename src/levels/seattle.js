// Seattle: the city along Elliott Bay from the stadiums (T-Mobile Park, Lumen
// Field) north through Pioneer Square, the downtown core, Pike Place and
// Belltown to Seattle Center and the south shore of Lake Union, built from
// assets/levels/seattle_layout.json (NYC's schema: game units, 0.2 u/m, +X
// east, +Z south, true north up; downtown's three street grids keep their
// real angles through each lot's rot). Follows nyc.js and shares Chicago's
// helpers, materials, water and ring (chicago.js LEVEL_KIT, chicago_water.js,
// chicago_arena.js at the layout's ring site); the Seattle specifics are the
// landmark massing (the Space Needle, the stadiums, the piers), the bay with
// its ferries, the Monorail, and the surround (West Seattle across the bay,
// the hills east of I-5, Mount Rainier and the Olympics on the horizon).
// The ground is flat: Seattle's hills are not modelled.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { seattleGround, seattleFacade, tickSeattleMaterials, createSeattleTrees, seattleWater } from './seattleMaterials.js';
import { createSeattleHills, seattleHillHeight } from './seattleLandscape.js';
import { configureChicagoWear } from './chicagoMaterials.js';
import { isMobile, Q_HIGH } from '../quality.js';
import { furnitureUPM } from '../scale.js';
import { parkCars } from './parkedCars.js';
import { cityLights } from './signals.js';
import { outskirtBlocks, outskirtTrees } from './outskirts.js';
import { horizonMesh, outerGround } from './horizon.js';
import { settleLots, cellTaken, cellOffRoad, isNeedle } from './lots.js';
import { pierDecks, PIER_Y } from './piers.js';
import { raiseFreeways } from './freeway.js';
import { sinkFreeway } from './seattleFreeway.js';
import { layBlocks, flat as flatOf } from './seattleBlocks.js';
import { hood } from './seattleHoods.js';
import { hangFronts } from './seattleFronts.js';
import { cutPodium } from './seattleStone.js';
import { TownPeople, loadTownPeople, wallsOf } from './townPeople.js';
import { Skin, grow } from './seattleKit.js';
import { planCycle, layCycle, layBell, onBell, districtLamps, districtOf, alongKerbs, furnishKerbs, bicycle } from './seattleKerb.js';
import { hangSigns } from './seattleSigns.js';
import { gulls, dogs, steam } from './seattleAir.js';
import { layMarket, peopleTown, onPikePlace, marketStreet } from './seattleStreetLife.js';
import { digRails, layRails, amongCars, inlaid } from './seattleRails.js';
import { hangWires } from './seattleWires.js';
import { busVehicles, runBuses, dressBuses, inYard } from './seattleBuses.js';
import { clearTerminal, layTerminal, inTerminal, CRANES } from './seattleTerminal.js';
import { assetURL, mapFile, mapFilesAhead, PictureLoader } from '../assetCache.js';
import { splashPool } from './chicago_harbor.js';
import { bakeShoreField, makeWaterMaterial, waterUniforms, waterFX } from './chicago_water.js';
import { buildArena, arenaNoTree, setArenaSite } from './chicago_arena.js';
import { setLookLayerKey } from '../look.js';
import { SEATTLE_LOOK } from './seattleLook.js';
import { SEATTLE_BASE, SEATTLE_LANDMARK_GLBS, SEATTLE_GENERIC_GLBS, SEATTLE_PROP_GLBS, SEATTLE_VEHICLE_GLBS, SEATTLE_KIT_GLBS } from './seattleManifest.js';
import { SEATTLE_HEROES, SEATTLE_HEROES_FAR } from './seattle_heroes.js';
import { HERO_BOXES } from './seattle_hero_boxes.js';
import { MODELLED, loadHouses, houseTemplate } from './seattleHouses.js';
import { BERTHS, LAID_UP } from './seattleShore.js';
import { northShore } from './seattleNorth.js';
import { underEast } from './seattleSpans.js';
import { OWN, onOwn, stoodIn, settleLandmarks, raiseLandmarks } from './seattleLandmarks.js';
import { loadParks, settleParks, inParks, parkZones, buildParks, crowded } from './seattleParks.js';
import { WEDGES } from './seattleSquares.js';
import { Waters, Beds, within } from './seattleParkKit.js';
import { launchBoats } from './seattleBoats.js';
const _TINT = { get() { return _stoneOf(this.glbUrl || this._pick); } };

// Real buildings from tools/chicago_buildings (KAIJU_CITY=seattle): one-off models at true size on their
// own footprints, each replacing the layout's kit blocks it lists. Desktop only unless marked.
const _HEROES = SEATTLE_HEROES.filter((h) => !(isMobile && h.desktopOnly) && !isNeedle(h) && !stoodIn(h.id));
for (const g of SEATTLE_LANDMARK_GLBS) if (stoodIn(g.id)) g.ready = false; // (built in seattleLandmarks.js: not loaded)
// (their models are in world axes; the box a body meets is turned with the street grid: seattle_hero_boxes.js)
const _heroAt = new Map(_HEROES.map((h) => [h.id, h]));
const _heroBox = (h) => { const [w, d, rot, dx, dz] = HERO_BOXES[h.id] || [h.w, h.d, 0, 0, 0]; return { x: h.x + dx, z: h.z + dz, w, d, rot }; };
for (const h of _HEROES) if (MODELLED.has(h.id)) SEATTLE_LANDMARK_GLBS.push({ id: h.id, file: h.file, trueHeightM: h.trueHeightM, exact: true, atOrigin: { x: h.x, z: h.z }, lod1: false, ready: true, far: h.far, stone: parseInt(h.stone || 'a9a397', 16) });

// The cartographer's layout (the integrator's placeholder before it: seattle_layout_placeholder.json,
// devtools/seattle/integrator/make_placeholder.mjs)
const LAYOUT_URL = './assets/levels/seattle_layout.json';
const I5_URL = './assets/levels/seattle_i5.json', BLOCKS_URL = './assets/levels/seattle_blocks.json', FRONTS_URL = './assets/levels/seattle_fronts.json', RAILS_URL = './assets/levels/seattle_rails.json', BUSES_URL = './assets/levels/seattle_buses.json', CYCLE_URL = './assets/levels/seattle_cycle.json';
// The cartographer's tree survey ([x, z, kind, osm]; layout meta.trees: false when there is none)
const TREES_URL = './assets/levels/seattle_trees.json';
// Where the traffic lights are, from the survey (tools/build_chicago_signals.py): { signals: [[x, z], ...] }
const SIGNALS_URL = './assets/levels/seattle_signals.json';
// The city past the bounds from the footprint data (boxes, the bay and the lakes over the fetch area: cartographer)
const SURROUND_URL = './assets/levels/seattle_surround.json';
// Dressing detail: the Monorail, the ferry routes (cartographer)
const DETAIL_URL = './assets/levels/seattle_detail.json';
/** The Title Match belt on Seattle (mat, banners, HUD). */
export const SEATTLE_TITLE = 'SEATTLE HEAVYWEIGHT CHAMPIONSHIP';

// Gameplay minimum street widths (u): Seattle's real streets are narrow, and the shared
// 7 / 4.5 trims more of its blocks than NYC's. TRIAL (lead's decision pending): null keeps the
// shared minimums; { minMajor, minMinor } passes Seattle's own to normalizeLayout
const STREET_MIN = { minMajor: 6, minMinor: 4 };
let _layout = null;
/** Fetch the layout once (revalidated, so an updated JSON is picked up). */
export async function loadSeattleLayout() {
  if (_layout) return _layout;
  mapFilesAhead(LAYOUT_URL, RAILS_URL, BUSES_URL, TREES_URL, SURROUND_URL, DETAIL_URL, I5_URL, BLOCKS_URL, FRONTS_URL, CYCLE_URL, SIGNALS_URL);
  const r = await mapFile(LAYOUT_URL);
  if (!r.ok) throw new Error(`seattle layout: HTTP ${r.status}`);
  const raw = await r.json();
  settleLandmarks(raw, SEATTLE_HEROES);
  clearTerminal(raw);
  const rails = await mapFile(RAILS_URL).then((q) => (q.ok ? q.json() : null)).catch(() => null);
  if (rails) rails.buses = await mapFile(BUSES_URL).then((q) => (q.ok ? q.json() : null)).catch(() => null);
  if (rails) { const off = new Set([...rails.drop, ...(rails.buses?.drop || [])]); raw.buildings = raw.buildings.filter((o) => !off.has(o.id)); raw.parks = raw.parks.filter((o) => !off.has(o.id)); } // (what filled the railway's yard and the bus bases)
  await loadTownPeople();
  settleParks(raw, await loadParks()); // (the parks and squares as surveyed take the place of the map's: seattleParks.js)
  if (_HEROES.length) {
    const gone = new Set(_HEROES.flatMap((h) => h.replaces));
    raw.buildings = raw.buildings.filter((o) => !gone.has(o.id));
    const houses = await loadHouses(), high = (h) => (MODELLED.has(h.id) ? h.height : houses.get(h.id)?.h || h.height); // (the others are built on their plans: seattleHouses.js)
    raw.houses = houses; raw.landmarks = [...raw.landmarks, ..._HEROES.map((h) => ({ id: h.id, name: h.name, ..._heroBox(h), height: high(h), heightMetres: high(h) / 0.2, kind: 'building' }))];
  }
  // (Western Avenue goes on under the Market's back on the map's lower level; here it ends at a kerb a car's length short of it, and
  //  not in the wall)
  const stop = (pts) => pts.map((p) => (Math.hypot(p[0] - 22.4, p[1] - 5.6) < 0.3 ? [24.5, 9] : p));
  raw.roads = raw.roads.filter((r) => r.id !== 'road_822').map((r) => (r.id === 'road_185' ? { ...r, points: stop(r.points) } : r));
  if (raw.roadGraph) raw.roadGraph.edges = raw.roadGraph.edges.filter((e) => e.road !== 'road_822').map((e) => (e.road === 'road_185' ? { ...e, points: stop(e.points) } : e));
  // (least: the map's sheds, flues and slivers of lots. A block of flats squeezed onto one stood there as a doll's house)
  _layout = LK.normalizeLayout(raw, { ...STREET_MIN, least: { side: 1.6, h: 1.1 } });
  bend(_layout);
  { const layer = new Map(raw.roads.map((r) => [r.id, +r.layer || 1])); for (const r of _layout.roads) if (r.expressway) r.layer = layer.get(r.id); }
  const pt = (p) => (p ? { x: +p.x, z: +p.z, rot: p.rot !== undefined ? +p.rot : undefined } : null);
  // Layout extras (DC's): the ring site, VS spawns, the Lone Soldier start, wave entry points
  // (ring east / west: runway and west screens pulled in, u; gate: false drops the entrance gateway)
  _layout.ring = raw.ring ? { ...pt(raw.ring), east: +raw.ring.east || 0, west: +raw.ring.west || 0, gate: raw.ring.gate, place: raw.ring.place || null } : null;
  _layout.duel = raw.duel ? { a: pt(raw.duel.a), b: pt(raw.duel.b) } : null;
  _layout.soldier = pt(raw.soldier);
  // (the outer ground's street texture follows downtown's grid: meta.gridRotationDeg, degrees clockwise of north)
  _layout.gridRotationDeg = raw.meta?.gridRotationDeg ?? 0;
  _layout.onPier = new Set((raw.buildings || []).filter((o) => o.onPier).map((o) => o.id));
  _layout.monorail = raw.monorail || null; // (the Monorail's beams: seattle.js)
  // (what stands in a landmark, or whole in another lot, is not built: lots.js)
  const oneOff = new Set(_HEROES.map((h) => h.id));
  _layout.buildings = settleLots(_layout, { made: (lm) => !oneOff.has(lm.id), keep: (o) => o.podiumOf });
  _layout.houses = raw.houses || new Map();
  _layout.approaches = (raw.approaches || []).map((p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.z]));
  // Optional: the parks are scattered procedurally without it (meta.trees
  // false: no survey, no fetch and no 404)
  if (raw.meta?.trees !== false) {
    try {
      const tr = await mapFile(TREES_URL);
      if (tr.ok) _layout.trees = ((await tr.json()).trees || []).filter((t) => !inParks(t[0], t[1]) && !crowded(t[0], t[1]) && !(t[0] > 124.9 && t[0] < 131.5 && t[1] > 136 && t[1] < 148.2)); // (the last: those between First Avenue and the pergola, and of the avenue's middle, which move to its side here: one did not see it for them) // (the parks have their own)
    } catch (e) { /* no tree survey */ }
  }
  // (meta.surround / meta.detail false: none shipped, nothing fetched; the placeholder carries them inline)
  for (const [key, url] of [['surround', SURROUND_URL], ['detail', DETAIL_URL]]) {
    if (raw[key]) { _layout[key] = raw[key]; continue; }
    if (raw.meta?.[key] === false) continue;
    try {
      const r = await mapFile(url);
      if (r.ok) _layout[key] = await r.json();
    } catch (e) { /* optional */ }
  }
  // (the freeway's cut: seattleFreeway.js; the ground of the blocks: seattleBlocks.js; the shops: seattleFronts.js)
  _layout.rails = rails;
  for (const [k, u] of [['i5', I5_URL], ['blocks', BLOCKS_URL], ['fronts', FRONTS_URL], ['cycle', CYCLE_URL]]) { const q = await mapFile(u); if (q.ok) _layout[k] = await q.json(); }
  try {
    const sg = await mapFile(SIGNALS_URL);
    if (sg.ok) _layout.signals = (await sg.json()).signals;
  } catch (e) { /* no traffic lights */ }
  return _layout;
}

// --------------- GLB assets (seattleManifest.js) ---------------
const _ok = (g) => g.ready && !(isMobile && g.desktopOnly);
const _landmarkGLB = (id) => SEATTLE_LANDMARK_GLBS.find((g) => g.ready && (g.ids ? g.ids.includes(id) : g.id === id));
const _kit = (id) => (SEATTLE_KIT_GLBS[id]?.ready ? SEATTLE_BASE + SEATTLE_KIT_GLBS[id].file : null);
// Until Seattle's own block kit is ready: Chicago's whole generic kit (glass
// towers downtown, brick and masonry in Pioneer Square and Belltown)
function _kitDefs() {
  const own = SEATTLE_GENERIC_GLBS.filter(_ok).map((g) => ({ ...g, url: SEATTLE_BASE + g.file }));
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
// kit styles that suit it (seattle-design's `style` field); a lot keeps the
// whole bucket when none of them is in it
const STYLE_OK = {
  brick: /brick|masonry|pioneer|warehouse/, warehouse: /warehouse|brick/, lowrise: /lowrise|brick|warehouse|apartment/,
  midrise: /midrise|concrete|apartment/, apartment: /apartment|midrise/,
  glassslab: /glassslab|glasstower|glass/, glasstower: /glasstower|glassslab|glass/,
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
// Where a piece of the kit does not belong: the motor shop and the marine supply sheds outside SoDo, bungalows downtown, glass in Pioneer Square
const NOT_IN = [
  [/low_[gh]\./, /^(?!sodo|port|stadium)/], [/house_[abc]\./, /^(?!hill|uptown)/], [/house_d\./, /pioneer|core|retail|market|id|denny|sodo/], [/pioneer_/, /slu|denny|uptown/],
  [/warehouse_/, /core|retail|denny|uptown|hill/], [/podium_|glasstower|officeslab|belltown_b/, /pioneer|market/], [/podium_|glasstower/, /^id|sodo|port/], [/garage_/, /market/], [/low_d\./, /pioneer|core|retail|denny/],
];
const _suits = (g, q) => !q || !NOT_IN.some(([f, w]) => f.test(g.file) && w.test(q));
function _sizedDefs(h, style, q = null) {
  let all = _bucketDefs(LK.bucket(h)); { const own = all.filter((g) => _suits(g, q)); if (own.length) all = own; }
  const off = (g) => (g.trueM ? Math.abs(Math.log(h / (g.trueM[1] * 0.2))) : 0);
  const near = all.filter((g) => off(g) < 0.3);
  const best = Math.min(...all.map(off));
  return _styled(near.length ? near : all.filter((g) => off(g) <= best + 0.15), style);
}
function _pickGeneric(h, avoid, rnd = Math.random, style = null, q = null) {
  const all = _sizedDefs(h, style, q);
  const fit = all.filter((g) => !g.maxH || h <= g.maxH);
  const own = fit.length ? fit : all;
  const ok = avoid ? own.filter((g) => !avoid.has(g.url)) : own;
  const list = ok.length ? ok : own;
  const share = (g) => g.share ?? 1;
  let r = rnd() * list.reduce((a, g) => a + share(g), 0);
  for (const g of list) { r -= share(g); if (r < 0) return g.url; }
  return list[list.length - 1]?.url || null;
}
// The stone a fallen building's debris and rubble take (city.js tints a
// level kit's chunks with it): a manifest entry's `stone` (0xRRGGBB) when
// given, else by the model's name
const STONE = { terra: 0xe2dccc, brick: 0x8a4a3a, concrete: 0xa9a397, glass: 0x8f9aa4, granite: 0x9a948c, steel: 0xc8ccd0 };
function _stoneOf(file) { // (asked at every collapse: found once per file)
  let stone = _stones.get(file);
  if (stone === undefined) _stones.set(file, (stone = _findStone(file)));
  return stone;
}
const _stones = new Map();
function _findStone(file) {
  const all = [...SEATTLE_LANDMARK_GLBS, ...SEATTLE_GENERIC_GLBS, ...Object.values(SEATTLE_KIT_GLBS)];
  const def = all.find((g) => g.file === file || SEATTLE_BASE + g.file === file);
  if (def && def.stone != null) return def.stone;
  const f = String(file);
  return /brick|pioneer|warehouse|loft|pike_place|king_street|union_station|masonry/.test(f) ? STONE.brick
    : /smith_tower|terra/.test(f) ? STONE.terra
    : /needle|wheel|monorail|arches|science/.test(f) ? STONE.steel
    : /glass|curtain|tower|columbia|rainier|union_square|f5|municipal|russell|bank|library|doppler|day_1|spheres|1201/.test(f) ? STONE.glass
    : /concrete|stadium|field|park|arena|dock|pier|garage/.test(f) ? STONE.concrete : STONE.granite;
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

/** Building GLB urls the Seattle level loads. */
export function seattleBuildingGLBs() {
  return [...new Set([
    ...SEATTLE_LANDMARK_GLBS.filter((g) => g.ready).map((g) => SEATTLE_BASE + g.file),
    ...Object.keys(SEATTLE_KIT_GLBS).filter((id) => !(isMobile && SEATTLE_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean),
    ..._kitDefs().map((g) => g.url),
  ])];
}
/** GLB urls with a <name>_lod1.glb twin on disk. */
export function seattleLod1GLBs() {
  return [...SEATTLE_LANDMARK_GLBS.filter((g) => g.ready && g.lod1 !== false).map((g) => SEATTLE_BASE + g.file),
    ...Object.keys(SEATTLE_KIT_GLBS).filter((id) => SEATTLE_KIT_GLBS[id].lod1 !== false).map(_kit).filter(Boolean),
    ...SEATTLE_GENERIC_GLBS.filter((g) => _ok(g) && g.lod1 !== false).map((g) => SEATTLE_BASE + g.file),
    ...SEATTLE_PROP_GLBS.filter((p) => p.ready && p.lod1 !== false).map((p) => SEATTLE_BASE + p.file),
    ...SEATTLE_VEHICLE_GLBS.filter((v) => v.ready && v.lod1 !== false).map((v) => v.url)];
}
/** Seattle-only street props as [{ name, url }]. */
export function seattlePropGLBs() {
  return SEATTLE_PROP_GLBS.filter((p) => p.ready).map((p) => ({ name: p.name, url: SEATTLE_BASE + p.file }));
}
/** Seattle-only vehicle defs for loadCarTemplates. */
export function seattleVehicleGLBs() {
  return [...SEATTLE_VEHICLE_GLBS.filter((v) => v.ready), ...busVehicles(isMobile)].map((v) => ({ ...v, levels: ['seattle'] }));
}

// --------------- materials ---------------
const FALLBACK_TEX = 'seattle_fallback_';
let _D = null;
/** Seattle's own massing surfaces on top of the shared (Chicago) set. */
function seattleMats(M) {
  if (_D) return _D;
  const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  _D = {
    limestone: std(0xd2c6ae, 0.85), limeShade: std(0xb8ab94, 0.88), brick: std(0x9a6a52, 0.9), granite: std(0x8f8a82, 0.8),
    glass: std(0x3e5366, 0.3, 0.1), glassLight: std(0x8ea4b6, 0.32, 0.1), steel: std(0xb6bcc2, 0.35, 0.1),
    steelDark: std(0x37403c, 0.6, 0.2), // (pier piles, the Monorail's pylons)
    needleHalo: std(0xd8a040, 0.55, 0.2), // (the Space Needle's Galaxy Gold halo, MoPOP's gold)
    ferryGreen: std(0x1f6e4a, 0.6), // (the Washington State ferries' green stripe)
    copper: std(0x6c9c86, 0.7), roofDark: std(0x4a4c50, 0.85), slate: std(0x5c6066, 0.8),
    gravel: seattleGround(new THREE.MeshStandardMaterial(), 'gravel'),
  };
  // Tiling fallback facades for the procedural massing (FALLBACK_TEX:
  // seattle-design's seattle_fallback_*): glass curtain wall, stone, brick;
  // UVs are world-tiled per face by _tileUVs (tile in u)
  const tl = new PictureLoader(), tex = (f, srgb) => {
    const t = tl.load(assetURL('./assets/textures/' + f));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  for (const [kind, mats, tint, tile] of [['glass', ['glass', 'glassLight'], [0xffffff, 0xdfe8f0], [9.12, 17.08]], ['stone', ['limestone', 'limeShade', 'granite'], [0xffffff, 0xe0d8cc, 0xb8b4ae], [8, 8]], ['brick', ['brick'], [0xffffff], [9.6, 13.4]]]) {
    const map = tex(`${FALLBACK_TEX}${kind}_color.jpg`, true), normalMap = tex(`${FALLBACK_TEX}${kind}_normal.jpg`, false);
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
  needle(h, w, d, M, D) {
    // The Space Needle: three pairs of white legs pinched at the waist (~1/3 up)
    // round the core, flaring out under the saucer (the halo and the
    // restaurant / observation decks at ~150-160 m), the spire above
    const m = new LK.Massing();
    const r = Math.min(w, d) / 2, top = h * 0.84, waist = h * 0.33, rb = r * 0.55, rw = r * 0.16, rs = r * 0.42;
    m.cyl(M.concrete, r * 0.2, r * 0.24, top, 10); // the core (lifts, stairs)
    const leg = (x0, z0, y0, x1, z1, y1, t) => {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz);
      const g = new THREE.CylinderGeometry(t, t, l, 5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, dy / l, dz / l)));
      m.add(M.white, g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    };
    for (let i = 0; i < 6; i++) {
      const a = (i >> 1) * Math.PI * 2 / 3 + (i & 1 ? 0.22 : -0.22), aw = (i >> 1) * Math.PI * 2 / 3 + (i & 1 ? 0.12 : -0.12);
      const p0 = [Math.sin(a) * rb, Math.cos(a) * rb], p1 = [Math.sin(aw) * rw, Math.cos(aw) * rw], p2 = [Math.sin(a) * rs, Math.cos(a) * rs];
      leg(p0[0], p0[1], 0, p1[0], p1[1], waist, r * 0.05);
      leg(p1[0], p1[1], waist, p2[0], p2[1], top - h * 0.03, r * 0.045);
    }
    m.cyl(D.needleHalo, r * 0.9, r * 0.5, h * 0.03, 24, 0, top - h * 0.03); // the halo under the saucer
    m.cyl(M.darkGlass, r, r * 0.92, h * 0.035, 24, 0, top);                  // restaurant level (glass)
    m.cyl(M.white, r * 0.86, r, h * 0.02, 24, 0, top + h * 0.035);            // observation deck
    m.cyl(M.white, r * 0.3, r * 0.82, h * 0.03, 24, 0, top + h * 0.055);      // the roof cone
    m.cyl(M.steel, r * 0.02, r * 0.08, h - top - h * 0.085, 6, 0, top + h * 0.085); // the spire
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
  stepped(h, w, d, M, D) {
    // Columbia Center: three dark glass lobes stepping back at about 1/2 and 3/4 of its height
    const m = new LK.Massing();
    for (const [y0, y1, k] of [[0, 0.5, 1], [0.5, 0.76, 0.84], [0.76, 1, 0.64]]) {
      for (const [ox, oz, f] of [[0, 0, 1], [w * 0.16 * k, -d * 0.16 * k, 0.72], [-w * 0.16 * k, d * 0.16 * k, 0.72]]) m.box(M.darkGlass, w * k * f, h * (y1 - y0), d * k * f, ox, h * y0, oz);
    }
    return m.build();
  },
  pyramid(h, w, d, M, D, hm = h) {
    // Smith Tower: a white terra-cotta office block, the slim tower and its pyramid cap
    const m = new LK.Massing();
    const base = Math.min(hm, h) * 0.2, shaft = h * 0.62;
    m.box(D.limestone, w, base, d * 1.5);
    m.box(D.limestone, w * 0.66, shaft - base, d * 0.66, 0, base);
    m.add(D.copper, new THREE.ConeGeometry(w * 0.47, h - shaft, 4), 0, shaft + (h - shaft) / 2, 0, Math.PI / 4);
    return m.build();
  },
  pedestal(h, w, d, M, D) {
    // Rainier Tower: the tower on its tapering 11-storey concrete pedestal
    const m = new LK.Massing();
    const ped = h * 0.25;
    m.cyl(D.limeShade, w * 0.6, w * 0.24, ped, 4, 0, 0, 0, Math.PI / 4);
    m.box(D.glass, w * 0.98, h - ped, d * 0.98, 0, ped);
    return m.build();
  },
  library(h, w, d, M, D) {
    // Seattle Central Library: glass-and-diamond-steel volumes stacked off-centre
    const m = new LK.Massing();
    m.box(D.glassLight, w * 0.9, h * 0.22, d * 0.86);
    m.box(D.glassLight, w, h * 0.28, d * 0.7, w * 0.04, h * 0.22, -d * 0.1);
    m.box(D.glassLight, w * 0.76, h * 0.3, d * 0.9, -w * 0.08, h * 0.5, d * 0.04);
    m.box(D.glassLight, w * 0.6, h * 0.2, d * 0.62, w * 0.1, h * 0.8);
    return m.build();
  },
  market(h, w, d, M, D) {
    // Pike Place Market: the long low arcade along Pike Place, its roofline and the clock and sign at the corner
    const m = new LK.Massing();
    m.box(D.brick, w, h * 0.7, d);
    m.box(D.roofDark, w * 1.02, h * 0.1, d * 1.04, 0, h * 0.7);
    m.box(M.red, w * 0.12, h * 0.25, d * 0.08, -w * 0.4, h * 0.75, d * 0.5);
    return m.build();
  },
  wheel(h, w, d, M, D) {
    // The Great Wheel: the white rim on its A-frame legs (rim in the local X-Y plane)
    const m = new LK.Massing();
    const R = h * 0.47;
    m.add(M.white, new THREE.TorusGeometry(R, Math.max(0.1, R * 0.03), 6, 36), 0, h - R - 0.2, 0);
    for (const s of [-1, 1]) m.add(M.white, new THREE.CylinderGeometry(R * 0.03, R * 0.05, (h - R) * 1.05, 5), s * R * 0.3, (h - R) / 2, 0, 0, 0, s * 0.3);
    return m.build();
  },
  shed(h, w, d, M, D) {
    // A pier shed or ferry terminal: a long low hall with a shallow gabled roof
    const m = new LK.Massing();
    m.box(M.concrete, w, h * 0.75, d);
    m.add(D.roofDark, new THREE.CylinderGeometry(d * 0.6, d * 0.6, w, 3, 1), 0, h * 0.75, 0, 0, 0, Math.PI / 2, 1, 0.4, 1);
    return m.build();
  },
  stadium(h, w, d, M, D) {
    // Lumen Field / T-Mobile Park: the stands round the field, roofs over the long sides
    const m = new LK.Massing();
    const t = Math.min(w, d) * 0.18;
    for (const s of [-1, 1]) {
      m.box(M.concrete, w, h * 0.55, t, 0, 0, s * (d / 2 - t / 2));
      m.box(M.concrete, t, h * 0.45, d - 2 * t, s * (w / 2 - t / 2), 0, 0);
      m.box(D.steel, w * 0.92, h * 0.06, t * 1.2, 0, h * 0.85, s * (d / 2 - t * 0.7));
    }
    m.box(M.green, w - 2 * t, 0.12, d - 2 * t);
    return m.build();
  },
  station(h, w, d, M, D, hm = h) {
    // King Street Station: the brick depot and its clock tower (after Venice's campanile)
    const m = new LK.Massing();
    const roof = Math.min(hm, h * 0.3);
    m.box(D.brick, w, roof, d);
    m.box(D.brick, w * 0.18, h * 0.85, w * 0.18, w * 0.38, 0, 0);
    m.add(D.copper, new THREE.ConeGeometry(w * 0.12, h * 0.15, 4), w * 0.38, h * 0.925, 0, Math.PI / 4);
    return m.build();
  },
  spheres(h, w, d, M, D) {
    // The Amazon Spheres: three glass domes of diamond steel
    const m = new LK.Massing();
    // (each cap runs from r down to r cos(0.6 pi) = -0.309 r: scaled to h k tall, its rim on the ground)
    for (const [ox, oz, k] of [[0, 0, 1], [w * 0.3, d * 0.15, 0.8], [-w * 0.3, -d * 0.1, 0.8]]) {
      const r = Math.min(w, d) * 0.32 * k, sy = h * k / (1.309 * r);
      m.add(D.glassLight, new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), ox, 0.309 * r * sy, oz, 0, 0, 0, 1, sy, 1);
    }
    return m.build();
  },
  arena(h, w, d, M, D) {
    // Climate Pledge Arena: the glass walls under the old Coliseum's sweeping roof
    const m = new LK.Massing();
    m.box(D.glassLight, w * 0.92, h * 0.6, d * 0.92);
    m.add(D.roofDark, new THREE.CylinderGeometry(Math.max(w, d) * 0.7, Math.max(w, d) * 0.7, Math.min(w, d), 4, 1), 0, h * 0.62, 0, Math.PI / 4, 0, 0, 1, 0.1, 1);
    return m.build();
  },
  blob(h, w, d, M, D) {
    // MoPOP: Gehry's crumpled metal lumps in red, blue, gold and silver
    const m = new LK.Massing();
    const cols = [M.red, M.blueGlass, D.needleHalo, M.chrome];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3, r = Math.min(w, d) * (0.22 + (i % 3) * 0.05);
      m.add(cols[i % 4], new THREE.SphereGeometry(r, 10, 7), Math.cos(a) * w * 0.25, h * 0.35, Math.sin(a) * d * 0.25, a, 0, 0.3, 1.2, h * 0.6 / r, 0.9);
    }
    return m.build();
  },
  arches(h, w, d, M, D) {
    // Pacific Science Center: the white Gothic arches over the pools, the low courts round them
    const m = new LK.Massing();
    m.box(M.white, w, h * 0.35, d * 0.2, 0, 0, -d * 0.4);
    m.box(M.white, w, h * 0.35, d * 0.2, 0, 0, d * 0.4);
    for (let i = 0; i < 5; i++) m.box(M.white, w * 0.03, h, w * 0.03, (i - 2) * w * 0.12, 0, 0);
    return m.build();
  },
  civic(h, w, d, M, D) {
    // A civic block (Union Station, the art museum, the convention centre)
    const m = new LK.Massing();
    m.box(D.granite, w, h * 0.12, d);
    m.box(D.limestone, w * 0.98, h * 0.76, d * 0.98, 0, h * 0.12);
    m.box(D.limeShade, w, h * 0.12, d, 0, h * 0.88);
    return m.build();
  },
  monument(h, w, d, M, D) {
    // A sculpture, fountain or small kiosk: a plinth and a bronze piece
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.45, 1), d);
    m.box(M.bronze, Math.min(w, d) * 0.4, h - Math.min(h * 0.45, 1), Math.min(w, d) * 0.4, 0, Math.min(h * 0.45, 1));
    return m.build();
  },
  overlook(h, w, d, M) {
    // Overlook Walk: a planted deck on columns over Alaskan Way, broad steps down to the ground on the market's side (+X).
    // (It stood there as a brick warehouse, and both streets ran into its walls)
    const m = new LK.Massing(), W = 8.4, y = 1.85;
    m.box(M.concrete, W + 4.2, 0.3, d, (4.2 - W) / 2, y);
    m.box(M.concrete, 0.14, 0.28, d, 0.07 - W, y + 0.3);
    for (const s of [-1, 1]) m.box(M.concrete, W + 4.2, 0.28, 0.14, (4.2 - W) / 2, y + 0.3, s * (d / 2 - 0.07));
    for (const v of [-11.2, -7.3, 7.4]) m.box(M.concrete, 0.45, y, 0.45, 0.45 - W, 0, v); // (clear of the junction under it)
    for (const v of [-11.2, -7.5, -3.75, 0, 3.75, 7.5, 11.2]) m.box(M.concrete, 0.45, y, 0.45, 1.1, 0, v);
    for (let i = 0; i < 7; i++) m.box(M.concrete, 0.6, y + 0.3 - (i + 1) * 0.27, d, 4.5 + i * 0.6, 0, 0);
    for (const [u, v, a, b] of [[-5.6, -8, 2.4, 6], [-5.6, 0, 2.4, 6.4], [-1.2, -4.4, 2.2, 7], [-1.2, 5, 2.2, 7.4], [2.6, -8.4, 1.8, 5], [2.6, 0.6, 1.8, 5.4], [2.6, 9, 1.8, 4]]) {
      m.box(M.concrete, a, 0.2, b, u, y + 0.3, v); m.box(M.green, a - 0.24, 0.1, b - 0.24, u, y + 0.48, v);
    }
    return m.build();
  },
  block(h, w, d, M, D) {
    // Brick block (Pioneer Square, Belltown): a base, the body, a cornice
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.1, 1.2), d);
    m.box(D.brick, w * 0.98, h * 0.86, d * 0.98, 0, Math.min(h * 0.1, 1.2));
    m.box(D.limeShade, w, h * 0.04, d, 0, h * 0.96);
    return m.build();
  },
};
const BUILDER_ALIASES = [
  ['overlook', 'overlook'],
  ['space_needle', 'needle'], ['needle', 'needle'], ['columbia', 'stepped'], ['smith_tower', 'pyramid'],
  ['rainier_tower', 'pedestal'], ['library', 'library'], ['pike_place', 'market'], ['market', 'market'],
  ['wheel', 'wheel'], ['pier', 'shed'], ['colman', 'shed'], ['ferry', 'shed'], ['terminal', 'shed'], ['aquarium', 'shed'],
  ['lumen', 'stadium'], ['t_mobile', 'stadium'], ['stadium', 'stadium'], ['field', 'stadium'],
  ['king_street', 'station'], ['union_station', 'civic'], ['spheres', 'spheres'], ['climate_pledge', 'arena'], ['arena', 'arena'],
  ['mopop', 'blob'], ['emp', 'blob'], ['science_center', 'arches'], ['chihuly', 'civic'], ['art_museum', 'civic'], ['convention', 'civic'],
  ['westlake', 'civic'], ['gate', 'monument'], ['pergola', 'monument'], ['hammering', 'monument'], ['sculpture', 'monument'], ['fountain', 'monument'], ['statue', 'monument'], ['sign', 'monument'],
];
/** The massing builder for a landmark: by id, else by its height (a tower above ~60 m). */
function _builderFor(id, h = 0) {
  const s = String(id || '').toLowerCase();
  for (const [k, b] of BUILDER_ALIASES) if (s.includes(k)) return BUILDERS[b];
  return h > 12 ? BUILDERS.glass : null;
}

// --------------- the builder ---------------
// Park lawns kept open of the tree scatter (and of the survey's trees)
// The ballpark's plate: the tree survey has some where its grass is
const BALLPARK = [[129.4, 362.6], [186, 362.6], [186, 401.2], [129.4, 401.2]];
// I-5 past the map's edge, as it runs on: round the foot of Yesler Terrace, by Dearborn Street, along Beacon Hill. (Each of its carriageways
// ended there on a sawn-off deck, and two scraps of a ramp by Airport Way, each going straight on both ways, made a freeway that is not)
const I5_SOUTH = [[293, 180], [303, 193], [314, 209], [324, 228], [332, 250], [336, 274], [337, 300], [335, 335], [331, 380], [329, 430], [328, 500], [329, 600], [331, 700]];
// Pieces of the map's lots that stood inside another house (one lot drawn over another, or over a house with its own plan): id@x,z
const TWICE = new Set('b340@94,413 b887@217,-43 b889@228,-35 b889@231,-29 b889@234,-39 b889@237,-33 b890@232,-38 b890@236,-32 b890@237,-41 b890@241,-35 b1268@-10,-390 b1478@231,-377 b1731@-285,-321 b1732@229,-377 b1890@86,-281 b2055@-2,-143'.split(' '));
const STUBS = new Set(['road_832', 'road_1336']);
// The houses that the streets, wider here than they are, reach under (their outlines on the ground): a pavement goes round them, and past
// them there is one lane a side: the Times Square Building between its two streets, the Smith Tower, the Pioneer Building, One Convention
// Place, Two Union Square, the library, the Westin (its podium's corner: seattleStone.js cutPodium)
const SKIRTED = [
  [[60.35, -85.83], [60.55, -86.5], [63.88, -90.1], [68.82, -95.61], [69.03, -95.6], [72.06, -92.37], [72.04, -92.16], [65.73, -88.13], [61.54, -85.32], [60.85, -85.24]],
  [[155.02, 141.86], [161.9, 137.66], [165.38, 143.34], [158.5, 147.54], [157, 145.37]],
  [[130.5, 138.9], [136.4, 135.04], [140.44, 141.48], [138.1, 143.42], [134.38, 145.27], [133.9, 145]],
  [[141.81, -65.66], [143.53, -67.45], [149.31, -70.39], [151.68, -71.12], [154.43, -64.6], [145.77, -59.29], [143.81, -61.19], [142.65, -63.06]],
  [[152.04, -42.46], [152.52, -44.38], [153.77, -45.82], [156.17, -47.25], [158.03, -47.67], [159.95, -47.19], [163.24, -41.67], [162.76, -39.75], [157.25, -36.46], [155.32, -36.95]],
  [[140.92, 38.86], [151.4, 32.42], [157.74, 42.73], [147.26, 49.17]],
  [[53.96, -118.38], [62.87, -127.64], [73.75, -117.15], [73.75, -107.15], [69.86, -103.09]],
];
// ...and streets that were drawn straight, or in the middle of two, through such a house's corner go round it, as they do: what is between their ends
const BENT = { road_352: [[66.9, -96.9], [59, -87.7]], road_779: [[60.9, -82.9], [65.6, -85.7]], road_658: [[76, -116.5]], road_953: [[141.1, -62.8], [141.9, -61.1], [143, -59.7]], road_138: [[77.6, -91.8], [84.3, -81.9], [88.6, -74.2], [88.8, -72.8]] };
const BENT_NODE = [[75, -110.9], [76.1, -110.9]];
function bend(L) {
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05, was = Object.entries(BENT).map(([id, mid]) => [L.roads.find((r) => r.id === id), mid]).filter(([r]) => r).map(([r, mid]) => [r.points[0], r.points[r.points.length - 1], mid]);
  for (const r of new Set([...L.roads, ...L.netRoads])) {
    const P = r.points, w = r.expressway ? null : was.find(([a, b]) => same(P[0], a) && same(P[P.length - 1], b)); if (w) r.points = [P[0], ...w[2], P[P.length - 1]];
    r.points = r.points.map((p) => (!r.expressway && same(p, BENT_NODE[0]) ? BENT_NODE[1] : p));
  }
}
const onward = (P) => {
  for (const e of [0, 1]) {
    const p = P[e ? P.length - 1 : 0]; if (p[0] < 291 || p[1] < 168 || p[1] > 192) continue;
    const on = I5_SOUTH.map((c, i) => { const a = I5_SOUTH[Math.max(0, i - 1)], b = I5_SOUTH[Math.min(I5_SOUTH.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [c, [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]]; });
    const [[c, n]] = on, off = (p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1], more = on.slice(1).map(([q, m]) => [q[0] + m[0] * off, q[1] + m[1] * off]).filter((q) => q[1] > p[1] + 3);
    P = e ? [...P, ...more] : [...more.reverse(), ...P];
  }
  return P;
};
const OPEN_LAWN = /fountain|lawn|meadow|mural|field|ballfield/i;
export function buildSeattle(scene, world, opts, K) {
  const L = _layout;
  if (!L) throw new Error('buildSeattle: layout not loaded (call loadLevelData first)');
  const M = LK.mats(), D = seattleMats(M);
  const { ribbon, polygonGeom, quadAlong, pointInPoly, distToPolyline } = LK;
  const buildings = [];
  // (what the dressing placed, per kind: world.levelStats, read by the QA scripts)
  const stats = { trees: 0 };
  if (world) world.levelStats = stats;
  const grid = new K.BuildingGrid(60);
  const lite = !!opts.lite, lean = !lite && !Q_HIGH; // (lean: a desktop on LOW or MED, with fewer trees, parked cars, tufts and people)
  const glb = opts.glb !== undefined ? !!opts.glb : !lite;
  K.setBuildingLite(lite);
  setLookLayerKey('seattle', SEATTLE_LOOK.key, SEATTLE_LOOK.az); // (seattle-design's light: seattleLook.js)
  const smallCull = glb && lite ? { px: 3, maxH: 2, keep: /tree|lamp/i } : null;
  // (instancing tiles as NYC's)
  const instance = () => K.instanceStaticClones(scene, !glb ? Infinity : lite ? 480 : 300, lite ? 185 : 150, smallCull);
  K.setBuildingTile(!glb || lite ? Infinity : 400);
  const B = L.bounds;
  const S = L.scale || 0.2;
  const cxB = (B.minX + B.maxX) / 2, czB = (B.minZ + B.maxZ) / 2;
  // Downtown's grid frame for the outer ground's street texture: u along the
  // avenues (meta.gridRotationDeg clockwise of true north), v across them
  const RG = (L.gridRotationDeg ?? 0) * Math.PI / 180;
  const AX = [Math.sin(RG), -Math.cos(RG)], CX = [Math.cos(RG), Math.sin(RG)];
  const toV = (x, z) => x * CX[0] + z * CX[1], toU = (x, z) => x * AX[0] + z * AX[1];
  const FAR = 3000;
  // The outside of the play rectangle as four convex regions (half-plane lists [nx, nz, c]: nx*x + nz*z <= c)
  const OUTSIDE = [[[1, 0, B.minX]], [[-1, 0, -B.maxX]], [[-1, 0, -B.minX], [1, 0, B.maxX], [0, 1, B.minZ]], [[-1, 0, -B.minX], [1, 0, B.maxX], [0, -1, -B.maxZ]]];
  const animators = [];
  const forest = [], growTree = createSeattleTrees(K, lite, glb), makeParkTree = (...a) => { const o = growTree(...a); forest.push(o); return o; };
  K.onTemplatesReady((sc, get) => {
    for (const g of [..._kitDefs(), ...SEATTLE_LANDMARK_GLBS.filter((d) => d.ready).map((d) => ({ ...d, url: SEATTLE_BASE + d.file }))]) {
      get(g.url)?.traverse((o) => {
        if (!o.isMesh) return;
        // A model's own pool surface (material 'water'): the layout's water stands there
        // (hidden on the material, which the placed instances share with the template)
        if (/^water$/i.test(o.material?.name || '')) { o.material.visible = false; return; }
        for (const m of [].concat(o.material)) seattleFacade(m, g.file);
      });
    }
  });
  const surfaceWear = configureChicagoWear(null, L.paths, lite);
  if (world) world.chicagoSurfaceWear = surfaceWear;
  animators.push({ update(dt, time) { tickSeattleMaterials(time); } });
  const SW_TILE = K.TILE.SIDEWALK, ASPHALT_TILE = 2;
  // (an avenue: a road at the major minimum or wider)
  const MAJOR_W = (STREET_MIN?.minMajor ?? 7) - 0.1, SIDEWALK_W = 1.2, PS = 0.8;
  const ring = opts.mode === 'wrestling' && L.ring ? L.ring : null;
  // Landmarks that stand: a district or an area with no structure of its own
  // (Times Square, Bryant Park) is a name on the map, nothing is built there
  // (and a line or a moving thing the level animates itself: the Monorail and its trains, the ferries)
  const ANIMATED = /^(monorail_train|wsf_ferry|ferry_in_bay)$/;
  const LMS = L.landmarks.filter((lm) => lm.kind !== 'district' && lm.kind !== 'line' && !ANIMATED.test(lm.id) && lm.h > 0.05);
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
  // (the layout's ring entry may trim the runway (east) and the west screens (west) or drop the gateway)
  if (ring) setArenaSite({ x: ring.x, z: ring.z, title: SEATTLE_TITLE, place: ring.place || 'SEATTLE CENTER', fountain: false, stands: ['n', 's'].filter(standsFree).join(''), east: ring.east || 0, west: ring.west || 0, gate: ring.gate ?? true, flag: 'seattle',
    // (the fight camera settles south-west of the pair, looking north-east: the downtown skyline and Lumen Field behind them)
    hardAz: ring.hardAz ?? -0.785 });
  const ringPoly = ring ? arenaNoTree() : null;
  // Landmarks only give way to the venue's structures: the mat, the entrance
  // gate's legs, the big screens, the grandstands built (from the ring centre,
  // chicago_arena.js; a corner clipped by under 1.5u stays), and small props inside the venue
  const VENUE_REL = [[-47.5, 47.5, -47.5, 47.5], [-51, -47, -46, -18], [-51, -47, 18, 46]];
  const onMat = (x, z, hw, hd) => !!ring && [...VENUE_REL, ...['n', 's'].filter(standsFree).map((id) => STAND_REL[id])].some(([x0, x1, z0, z1]) =>
    x + hw - 1.5 > ring.x + x0 && x - hw + 1.5 < ring.x + x1 && z + hd - 1.5 > ring.z + z0 && z - hd + 1.5 < ring.z + z1);
  // The venue's bounding box: blocks standing in it are not built for the match
  const ringBox = ringPoly && ringPoly.reduce((a, [x, z]) => [Math.min(a[0], x), Math.max(a[1], x), Math.min(a[2], z), Math.max(a[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
  const inPlayBox = (x, z) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ;
  const inRingBox = (x, z, hw = 0, hd = 0) => !!ringBox && x + hw > ringBox[0] && x - hw < ringBox[1] && z + hd > ringBox[2] && z - hd < ringBox[3];

  const addBatch = (geom, mat, shadow = true) => {
    const m = new THREE.Mesh(geom, mat);
    m.receiveShadow = shadow;
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.userData.batch = true;
    scene.add(m);
    return m;
  };

  const i5 = L.i5 ? sinkFreeway(L.i5, lite) : null, dug = i5 && L.rails ? digRails(L.rails, i5.cuts) : null;
  // ---- ground ----
  const GROUND = Math.max(B.maxX - B.minX, B.maxZ - B.minZ) + 1000;
  {
    // (light concrete everywhere; what else a block is laid with lies on it: seattleBlocks.js)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND, 1, 1), seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pavement'));
    ground.material.color.setRGB(0.9, 0.88, 0.84);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cxB, 0, czB);
    ground.receiveShadow = true;
    ground.renderOrder = 1; ground.userData.ground = true;
    ground.matrixAutoUpdate = false; ground.updateMatrix();
    scene.add(ground);
  }

  // ---- water: Elliott Bay, Lake Union, the fountains and pools ----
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
  // (the largest first, each with its holes: a canal through an island lies in a hole of the bay, and was dry land to all but
  //  the eye: no waves on it, no splash, letterboxes set down in it)
  const wide = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
  for (const w of [...L.water].sort((a, b) => wide(b.polygon) - wide(a.polygon))) { fill(w.polygon, 1); for (const h of w.holes) fill(h, 0); }
  const isWater = (x, z) => {
    const i = Math.floor((x - wx0) / waterCell), j = Math.floor((z - wz0) / waterCell);
    if (i < 0 || j < 0 || i >= wcx || j >= wcz) return false;
    return waterGrid[i * wcz + j] === 1;
  };
  // (isWater goes by squares of 4 u: along a shore that is up to 4 u out. For what stands at the water's edge, the shore itself)
  const inWater = (x, z) => {
    if (![[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => isWater(x + a, z + b))) return false;
    return L.water.some((w) => pointInPoly(x, z, w.polygon) && !w.holes.some((h) => pointInPoly(x, z, h)));
  };
  // (and the stone along a quay, a man's knee high: a letterbox or a hydrant on it was buried to the lid)
  const onQuay = (x, z) => [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => isWater(x + a, z + b))
    && L.water.some((w) => w.kind !== 'pond' && [w.polygon, ...w.holes].some((q) => LK.distToPolyline(x, z, [...q, q[0]]) < 0.8));
  let waterSplash = null;
  // The bay and the lake carry on past the bounds: the surround file's water
  // over the whole fetch area ({ name, polygon, holes }; else Elliott Bay as
  // everything west of the bounds), clipped to the outside of the play
  // rectangle in four pieces, so they never overlap the layout's water
  const farWater = []; // { polygon, holes }
  const farRivers = L.surround?.water?.length ? L.surround.water.map((w) => (Array.isArray(w) ? { polygon: w, holes: [] } : { polygon: w.polygon, holes: w.holes || [] }))
    : [{ polygon: [[B.minX - FAR, B.minZ - FAR], [B.minX, B.minZ - FAR], [B.minX, B.maxZ + FAR], [B.minX - FAR, B.maxZ + FAR]], holes: [] }];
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
      wm.userData.batch = true;
      scene.add(wm);
      waterMeshes.push(wm);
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
    const field = bakeShoreField([...L.water, ...farWater.map((p) => ({ kind: 'lake', polygon: p.polygon, holes: p.holes }))], [], { x0: B.minX - 100, z0: B.minZ - 100, x1: B.maxX + 100, z1: B.maxZ + 100 });
    const waterMat = makeWaterMaterial(field);
    for (const wm of waterMeshes) wm.material = waterMat;
    const WU = waterUniforms(waterMat);
    seattleWater(WU); // (seattle-design's Sound colours)
    animators.push({ update(dt, time) { WU.uTime.value = time; } });
    waterSplash = splashPool(scene, lite ? 200 : 600, lite ? 12 : 32);
    animators.push(waterSplash);
    const wfx = waterFX(waterMat, field, waterSplash, lite);
    animators.push(wfx);
    if (world) world.water = wfx;
  }
  // Seattle's own ground maps (seattleMaterials.js): sidewalks, lawns, plazas, park paths
  const swMat = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pavement');
  const lawnMat = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'lawn');
  const grassMat = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'grass');
  const plazaMat = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'plaza');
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
        // own points, so the car graph's edges stay block-long, lamps and parking get their spacing)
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
    const r = { width: r0.width, points };
    let run = [];
    for (const p of r.points) {
      if (run.length && marketStreet(run[run.length - 1], p)) { if (run.length >= 2) netRoads.push({ width: r.width, points: run }); run = []; } // (Pike Place is for those on foot)
      if (inB(p)) run.push(p);
      else { if (run.length >= 2) netRoads.push({ width: r.width, points: run }); run = []; }
    }
    if (run.length >= 2) netRoads.push({ width: r.width, points: run });
  }
  const net = K.buildRoadNet(netRoads, 0.3);
  if (L.rails?.buses) { // (Third Avenue is the buses' own, from Stewart Street to Yesler Way)
    const T = roads.filter((r) => r.name === '3rd Avenue'), on = (x, z) => T.some((r) => r.points.some((p, i) => { if (!i) return false; const q = r.points[i - 1], X = p[0] - q[0], Z = p[1] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * X + (z - q[1]) * Z) / (X * X + Z * Z || 1))); return Math.hypot(x - q[0] - X * t, z - q[1] - Z * t) < 0.5; }));
    for (const e of net.edges) { const a = net.nodes[e.a], b = net.nodes[e.b], z = (a.z + b.z) / 2; if (z > -86 && z < 146 && [0.1, 0.5, 0.9].every((k) => on(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k))) e.busOnly = net.busOnly = true; }
  }
  let roadMat = null, streets = null;
  {
    const asphalt = roadMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    seattleGround(asphalt, 'asphalt');
    // (streets.js: pavements, kerbs, carriageways and paint, the same for every city)
    // (the freeways stand on their piers: below, freeway.js)
    streets = LK.layStreets({ K, scene, roads, addBatch, swMat, asphalt, M, swTile: SW_TILE, sw: SIDEWALK_W, majorW: MAJOR_W, freeways: 'none', paved: (x, z) => onPikePlace(x, z, 0.4) || onBell(x, z) });
  }
  for (const e of net.edges) { const a = net.nodes[e.a], b = net.nodes[e.b], w = e.laneOff * 2 + 0.1; if ([...SKIRTED, ...WEDGES.map((q) => q.ring)].some((R) => R.some((p, i) => { const q = R[(i + 1) % R.length]; return [0, 0.25, 0.5, 0.75].some((t) => distToPolyline(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, [[a.x, a.z], [b.x, b.z]]) < w); }))) e.most = 1; }
  for (const [k, y, mat] of [[0.42, 0.088, M.curb], [0.34, 0.1, swMat]]) addBatch(mergeGeometries(SKIRTED.map((R) => polygonGeom(grow(R, k), y, 1 / SW_TILE)), false), mat);
  K.setCarNet(net);
  stats.netEdges = net.edges.length; stats.netMajor = net.edges.filter((e) => e.laneOff * 4 >= MAJOR_W).length;

  const people = new TownPeople({ world, lite, walls: null }); // (the town's: told below where they are)

  // ---- parks: Seattle Center, the Olympic Sculpture Park, Occidental and Victor Steinbrueck, the plazas ----
  const onRoad = LK.roadIndex(roads, SIDEWALK_W, 2);
  const noTree = [...(ringPoly ? [ringPoly] : []), BALLPARK];
  const onRing = (x, z) => !!ringPoly && pointInPoly(x, z, ringPoly);
  // (each as it stands, turned with its street: the upright box round a turned tower took the trees of its pavements)
  const heroBoxes = LMS.filter((lm) => !OWN.has(lm.id)).map((lm) => [lm.x, lm.z, lm.w / 2 + 0.3, lm.d / 2 + 0.3, Math.cos(lm.rotY || 0), Math.sin(lm.rotY || 0)]);
  const onHero = (x, z) => heroBoxes.some(([X, Z, w, d, c, s]) => { const p = x - X, q = z - Z; return Math.abs(p) < 60 && Math.abs(q) < 60 && Math.abs(p * c - q * s) < w && Math.abs(p * s + q * c) < d; });
  const onLandmark = (x, z) => onOwn(x, z) || onHero(x, z)
    || noTree.some((poly) => pointInPoly(x, z, poly)) || !!i5?.has(x, z) || !!dug?.has(x, z);
  for (const q of L.paths) for (const pts of clipVenue(q.points, 0)) addBatch(ribbon(pts, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.04), D.gravel);
  const inBuilding = LK.lotIndex(L.buildings, 0.25); // (the survey's trees and the map's outlines do not agree everywhere: crowns came up through the roofs)
  const treeOK = (x, z, poly) => (!poly || pointInPoly(x, z, poly)) && !isWater(x, z) && !onRoad(x, z, 1.2) && !onLandmark(x, z) && !inBuilding(x, z);
  let trees = 0, kerbAt = null;
  // The surveyed trees, in order until the cap: the park trees and conifers,
  // then the street trees thinned evenly.
  // Instanced (draws by template, not by tree); phone LOW keeps the park.
  // (phones with GLB trees: 2000, the survey's park and evergreen trees first; the VS walk view sat over the 2M budget)
  const TREE_CAP = L.trees ? (!glb ? 1400 : lite ? 2000 : lean ? 3800 : 7500) : lite ? 260 : 900;
  const onMap = (x, z) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ; // (past the edge there is no telling land from water: a row of them stood in Lake Union)
  const tree = (x, z, s, kind) => { if (trees < TREE_CAP && onMap(x, z) && !inWater(x, z) && !onQuay(x, z)) { scene.add(makeParkTree(x, z, s * PS, kind)); trees++; } };
  // The parks and squares as surveyed (seattleParks.js): ground, beds, trees, benches, lamps; and the water of the fountains
  const waters = new Waters();
  stats.parks = buildParks({ scene, world, lite, high: Q_HIGH, animators, tree: (x, z, s, kind, y = 0) => { if (trees >= TREE_CAP || !onMap(x, z) || dug?.has(x, z)) return; const o = makeParkTree(x, z, s * PS, kind); if (y) { o.position.y += y; o.updateMatrix(); } scene.add(o); trees++; }, dry: (x, z) => !inWater(x, z) && !dug?.has(x, z), clear: (x, z) => !inBuilding(x, z) && !onHero(x, z), free: (x, z) => !onRing(x, z) && !inRingBox(x, z) });
  for (const w of WEDGES) for (const [x, z, s, kind] of w.trees) tree(x, z, s, kind); // (the small squares between the widened streets)
  // (the blocks go on 2 u past the map's edge, and so does the lake: benches and parasols stood on it)
  if (L.blocks) stats.blocks = layBlocks({ scene, world, lite, lean, data: L.blocks, tree, ok: (x, z) => !inWater(Math.max(B.minX + 0.5, Math.min(B.maxX - 0.5, x)), Math.max(B.minZ + 0.5, Math.min(B.maxZ - 0.5, z))) && !inRingBox(x, z, 0.6, 0.6) && !onLandmark(x, z) && !(L.rails?.buses && inYard(x, z)) });
  {
    const beds = new Beds(lite);
    layTerminal({ beds, ok: (x, z) => !inRingBox(x, z), addFlat: (T, y, c) => { const g = flatOf(T, y); const m = new THREE.Mesh(g, LK.decal(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), 2)); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'terminal paint'; scene.add(m); } });
    beds.build(scene, world, 'terminal quay');
  }
  if (L.trees) {
    // (open lawns stay open: the International Fountain lawn, the Mural Amphitheatre, the ring box)
    const meadows = L.parks.filter((p) => OPEN_LAWN.test(p.name)).map((p) => p.polygon);
    // (street trees stand on the sidewalk: only the carriageway itself is off limits for them; the
    // rest keep the sidewalk-wide margin)
    const carriage = LK.roadIndex(roads, 0, 2);
    // The survey's street trees stand on the real (narrower) sidewalks, so the widened game
    // streets (7u avenues, 4.5u side streets) swallow most of them: a street / plane tree inside
    // a carriageway moves out square to the nearest road's edge, onto the sidewalk (+0.5u)
    const segs = new Map(), SC = 12;
    for (const r of roads) for (let i = 0; i + 1 < r.points.length; i++) {
      const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], T = r.width / 2 + 1;
      for (let cx = Math.floor((Math.min(ax, bx) - T) / SC); cx <= Math.floor((Math.max(ax, bx) + T) / SC); cx++) {
        for (let cz = Math.floor((Math.min(az, bz) - T) / SC); cz <= Math.floor((Math.max(az, bz) + T) / SC); cz++) {
          const k = cx + ':' + cz;
          if (!segs.has(k)) segs.set(k, []);
          segs.get(k).push(r, i);
        }
      }
    }
    // (nearest carriageway edge: its foot, the way out from it, its direction and half width)
    const edgeAt = kerbAt = (x, z, within) => {
      const list = segs.get(Math.floor(x / SC) + ':' + Math.floor(z / SC));
      let best = null, bd = within;
      for (let j = 0; list && j < list.length; j += 2) {
        const r = list[j], i = list[j + 1], [ax, az] = r.points[i], [bx, bz] = r.points[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz), over = d - r.width / 2;
        if (over < bd) { bd = over; const l = Math.sqrt(l2); best = [px, pz, d > 1e-3 ? (x - px) / d : -dz / l, d > 1e-3 ? (z - pz) / d : dx / l, dx / l, dz / l, r.width / 2]; }
      }
      return best;
    };
    const inLot = LK.lotIndex(L.buildings, 0.12), dry = (x, z) => !isWater(x, z) && !inRingBox(x, z) && !meadows.some((q) => pointInPoly(x, z, q));
    const walk = (x, z) => dry(x, z) && !carriage(x, z, 0.12) && !onLandmark(x, z) && !inLot(x, z);
    // (one at a time: none within a tree's width of another, now that some have moved over)
    const stood = new Map(), apart = (x, z, r) => { for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++) for (let k = Math.floor((z - r) / 4); k <= Math.floor((z + r) / 4); k++) for (const q of stood.get(i + ':' + k) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) return false; return true; };
    const stand = (x, z) => { const k = Math.floor(x / 4) + ':' + Math.floor(z / 4); if (!stood.has(k)) stood.set(k, []); stood.get(k).push([x, z]); };
    // A street tree stands at the kerb where the pavement has room for it: as near its own place as the walls let it
    const settle = ([x, z, kind, ...rest]) => {
      if (kind !== 'street' && kind !== 'plane') { if (!dry(x, z) || onRoad(x, z, 0.3) || onLandmark(x, z) || inLot(x, z)) return null; stand(x, z); return [x, z, kind, ...rest]; }
      const e = edgeAt(x, z, 0.4);
      if (!e) { if (!walk(x, z) || !apart(x, z, 1.1)) return null; stand(x, z); return [x, z, kind, ...rest]; }
      const [px, pz, nx, nz, dx, dz, hw] = e;
      for (const along of [0, 0.8, -0.8, 1.6, -1.6]) for (const side of [1, -1]) for (const out of [0.45, 0.22]) {
        const X = px + dx * along + nx * side * (hw + out), Z = pz + dz * along + nz * side * (hw + out);
        if (walk(X, Z) && apart(X, Z, 1.3)) { stand(X, Z); return [X, Z, kind, ...rest]; }
      }
      return null;
    };
    const settled = L.trees.filter((t) => onMap(t[0], t[1]) && !inTerminal(t[0], t[1]) && !(L.rails?.buses && inYard(t[0], t[1]))).map(settle).filter(Boolean); // (L itself is kept from run to run)
    stats.treesSurvey = L.trees.length; stats.treesDropped = L.trees.length - settled.length;
    const list = [];
    for (const kinds of [['park', 'evergreen'], ['plane'], ['street', null]]) {
      const tier = settled.filter((t) => kinds.includes(t[2]) || (kinds.includes(null) && !['park', 'evergreen', 'plane', 'street'].includes(t[2])));
      const room = TREE_CAP - trees - list.length;
      if (room <= 0) break;
      const step = tier.length > room ? tier.length / room : 1;
      for (let i = 0; i < tier.length && trees + list.length < TREE_CAP; i += step) list.push(tier[Math.floor(i)]);
    }
    // (seattleLandscape.js sizes each layout kind to its species' true height at s = 1)
    for (const [x, z, kind] of list) tree(x, z, 0.9 + Math.random() * 0.2, kind);
  }
  stats.trees = trees;
  // The waterfront piers (parks with surface 'pier'; piers.js): decks over the water under their sheds, ending at the
  // pavement of the shore road
  const pierPolys = L.parks.filter((p) => p.surface === 'pier').map((p) => p.polygon);
  const piers = pierDecks({ parks: L.parks, roads: roads.filter((r) => !r.expressway), sw: SIDEWALK_W, tile: 1 / SW_TILE });
  if (piers) {
    // (seattle-design's timber deck)
    const deckMat = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pier');
    deckMat.userData.shared = true;
    addBatch(piers.deck, deckMat);
    addBatch(piers.wall, D.steelDark);
  }
  // (the height a building of w x d stands at: on the boards if most of it is over a deck)
  const deckUnder = (x, z, w, d, r = 0) => {
    if (!piers) return undefined;
    const c = Math.cos(r), sn = Math.sin(r); let n = 0;
    for (let i = 0; i < 9; i++) { const u = (i % 3 - 1) * w * 0.4, v = (Math.floor(i / 3) - 1) * d * 0.4; if (piers.on(x + u * c + v * sn, z - u * sn + v * c)) n++; }
    return n >= 5 ? PIER_Y : undefined;
  };
  const layers = LK.parkLayers(L.parks);
  for (const p of L.parks) {
    if (p.surface === 'pier') continue;
    const plaza = { parking: roadMat, gravel: D.gravel, paved: plazaMat }[p.surface] || plazaMat;
    const uv = p.kind === 'plaza' && p.surface === 'parking' ? 1 / ASPHALT_TILE : p.surface === 'paved' ? 1 / SW_TILE : 1 / 14;
    const base = p.kind === 'plaza' ? plaza : p.kind === 'lawn' ? lawnMat : grassMat;
    const lay = !p.fill ? (layers.get(p) || 0) * 2 : p.kind === 'plaza' ? 3 : 2;
    addBatch(polygonGeom(p.polygon, 0.03 + lay * 0.0009, uv), lay ? LK.decal(base, lay) : base); // (a hair higher for each layer: at one height the paving of a plaza still broke through its lawn in bars)
    for (const q of p.paths) addBatch(ribbon(q.points, -q.width / 2, q.width / 2, 0.04), D.gravel);
    if (p.kind === 'plaza' || p.kind === 'beach' || L.trees) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p.polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    // A loose scatter, denser where it is woodland (open lawns stay open)
    if (OPEN_LAWN.test(p.name)) continue;
    const step = (lite ? 16 : 11) * 0.7;
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      if (Math.random() < (p.kind === 'lawn' ? 0.8 : 0.55)) continue;
      const tx = x + (Math.random() - 0.5) * step * 0.7, tz = z + (Math.random() - 0.5) * step * 0.7;
      if (p.paths.some((q) => distToPolyline(tx, tz, q.points) < q.width / 2 + 2)) continue;
      if (treeOK(tx, tz, p.polygon)) tree(tx, tz, 0.9 + Math.random() * 0.2, 'park');
    }
  }

  // ---- buildings: the city's blocks from the kit ----
  const picked = new Map();
  // Turned lots (the grid's ~29 deg): the building keeps its axis box (w, d)
  // for the broad phase and carries its own footprint (obb) for contact,
  // camera rays and the look map; kit pieces are fitted to the lot itself
  const turned = (r) => Math.abs(Math.sin(2 * (r || 0))) > 0.05;
  const orient = (b, w, d, r) => { if (turned(r)) b.obb = { hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r) }; };
  const lotOf = (w, d, r) => (turned(r) ? { w, d } : null);
  // Rooftop kit (city.js entry.roof, falls with the building): a plant room
  // on the flat roofs (seattle-design's seattle_rooftop_mech when shipped);
  // true size. Off on phone LOW (the procedural tier).
  const MECH = glb && _kit('seattle_rooftop_mech');
  const roofFor = (o, rnd) => {
    if (!MECH || o.h < 3 || o.h > 60 || Math.min(o.w, o.d) < 3) return null;
    const spot = () => [(rnd() - 0.5) * 0.66, (rnd() - 0.5) * 0.66];
    return rnd() < 0.55 ? [{ url: MECH, fx: spot()[0], fz: spot()[1], ry: Math.round(rnd() * 4) * Math.PI / 2, s: S }] : null;
  };
  const offRoad = cellOffRoad(L);
  const inLandmark = cellTaken(L, (lm) => !_HEROES.some((h) => h.id === lm.id));
  const placeBlock = (o) => {
    if (TWICE.has(`${o.id}@${Math.round(o.x)},${Math.round(o.z)}`)) return;
    const color = LK.facadeColor();
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0));
    const aw = o.w * c + o.d * s, ad = o.w * s + o.d * c;
    if (inRingBox(o.x, o.z, aw / 2, ad / 2)) return; // the Title Match venue stands here
    if (o.x < B.minX || o.x > B.maxX || o.z < B.minZ || o.z > B.maxZ) return; // (a lot whose centre lies past the edge)
    // a split lot's cell out over the river (a lot's rect overhanging the bulkhead): left out
    if (o.cell && isWater(o.x, o.z) && !L.onPier.has(o.id) && !pierPolys.some((q) => pointInPoly(o.x, o.z, q))) return;
    // A kit piece made for this very footprint (seattleManifest layoutIds)
    const own = Object.values(SEATTLE_KIT_GLBS).find((d) => d.ready && d.layoutIds && d.layoutIds.includes(o.id));
    if (own) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
      b.layoutId = o.id; b._skipBodyIM = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      b.debrisTint = _stoneOf(own.file);
      orient(b, o.w, o.d, o.rotY);
      K.queueGLB({ url: SEATTLE_BASE + own.file, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, stretch: 1.6, lot: lotOf(o.w, o.d, o.rotY), y0: deckUnder(o.x, o.z, o.w, o.d, o.rotY) });
      return;
    }
    const rnd = _seeded(o.id + ':' + Math.round(o.x) + ':' + Math.round(o.z));
    const quarter = hood(o.x, o.z), url = _pickGeneric(o.h, null, rnd, o.style, quarter);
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
          const part = { ...o, cell: true, x: o.x + ax[0] * u + az[0] * v, z: o.z + ax[1] * u + az[1] * v, w: cw, d: cd, h: o.h * (0.9 + rnd() * 0.2) };
          if (o.podiumOf || !inLandmark(part)) { const p = offRoad(part); if (p) placeBlock(p); }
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
    const pick = _pickGeneric(o.h, avoid, rnd, o.style, quarter) || url;
    const k = cx + ':' + cz;
    if (!picked.has(k)) picked.set(k, []);
    picked.get(k).push(pick);
    const fill = o.h < 18;
    // (read at the collapse: a fill row may have placed another kit piece than the pick)
    b._pick = pick; Object.defineProperty(b, 'debrisTint', _TINT);
    orient(b, o.w, o.d, o.rotY);
    K.queueGLB({ url: pick, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, pool: _sizedDefs(o.h, o.style, quarter).map((g) => g.url), stretch: 1.3, fill, lot: lotOf(o.w, o.d, o.rotY), y0: deckUnder(o.x, o.z, o.w, o.d, o.rotY), roof: roofFor(o, rnd) });
  };
  for (const o of L.buildings) if (!(lite && o.phoneSkip) && !(/^fill_/.test(o.id) && inRingBox(o.x, o.z, 12, 12))) placeBlock(o); // (what tools/infill_layout.mjs put on bare ground gives way to the Title Match's ring)

  // ---- landmarks ----
  stats.landmarkTris = raiseLandmarks({ waters, animators, world, K, scene, buildings, grid, lite, roads, high: glb && !lite, plain: ring && ((x, z) => Math.hypot(x - ring.x, z - ring.z) > 130), names: new Map(L.landmarks.map((lm) => [lm.id, lm.name])), free: (x, z, hw, hd) => !onMat(x, z, hw, hd), cityW: world });
  waters.build(scene, world, animators, lite);
  stats.boats = launchBoats({ scene, world, animators, lite, splash: waterSplash, wet: (x, z) => isWater(x, z) && !pierPolys.some((p) => pointInPoly(x, z, p)) }).boats;
  for (const lm of LMS) {
    if (OWN.has(lm.id)) continue;
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    const aw = lm.w * c + lm.d * s, ad = lm.w * s + lm.d * c;
    if (onMat(lm.x, lm.z, aw / 2, ad / 2) || (lm.kind === 'prop' && lm.h < 4 && inRingBox(lm.x, lm.z))) { console.info('[seattle] landmark inside the ring venue, left out:', lm.id); continue; }
    const hp = lm.hp || Math.max(120, Math.round(lm.h * 3 + lm.w * lm.d * 0.05));
    const b = new K.Building(lm.x, lm.z, aw, ad, lm.h, { skipWindows: true });
    orient(b, lm.w, lm.d, lm.rotY);
    b._skipBodyIM = true;
    b.maxHp = hp; b.hp = hp;
    b.landmarkId = lm.id;
    b.landmarkName = lm.name; // "THROUGH THE SPACE NEEDLE!" (wrestling callouts)
    if (lm.kind === 'bridge' || lm.onPier || lm.onWater || /pier|wheel|aquarium|colman|ferry/.test(lm.id)) b.onWater = true; // (on a pier or over the bay on purpose)
    // (a model whose own footprint holds layout water, e.g. the Pacific Science Center's pools: manifest onWater)
    if (_landmarkGLB(lm.id)?.onWater) b.onWater = true;
    b.debrisTint = _stoneOf(_landmarkGLB(lm.id)?.file || lm.id);
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    const house = MODELLED.has(lm.id) ? null : L.houses.get(lm.id);
    if (house) { // (one of the side streets' houses: everything on it where there is room for it; in the Title Match only near the ring)
      const at = _heroAt.get(lm.id), t = houseTemplate(K, house, at, opts.mode === 'wrestling' && !(L.ring && Math.hypot(lm.x - L.ring.x, lm.z - L.ring.z) < 80) ? 0 : glb && !lite ? 2 : 1);
      b.farLean = t.far; b.undressed = true; b.pendingGLB = lm.id + ' (procedural)'; b.debrisTint = t.tint; stats.houseTris = (stats.houseTris || 0) + t.tris;
      K.queueGLB({ url: t.url, h: t.h, building: b, maxW: 0, maxD: 0, rotY: 0, landmark: true, atOrigin: { x: at.x, z: at.z }, y0: deckUnder(lm.x, lm.z, lm.w, lm.d, lm.rotY) });
      continue;
    }
    const def = _landmarkGLB(lm.id);
    if (def) {
      if (def.pull) b.uproot = def.pull; if (def.metal) b.destructionMaterial = 'metal'; // (a sculpture: it comes up whole, and can be thrown)
      // seattle-design's models are built at true size: uniform 0.2 u/m (a spire
      // makes the layout's roof height a poor scale reference)
      const h = def.trueHeightM * S;
      const url = SEATTLE_BASE + def.file;
      const rotY = def.atOrigin?.x !== undefined ? 0 : def.face ? LK.faceRot(lm.rotY || 0, def.face) : def.faceX ? LK.faceRot(lm.rotY || 0, def.faceX, true) : (lm.rotY || 0);
      b.placedRotY = rotY; // (Colman Dock's ferry berths are placed in the model's frame)
      if (def.shiftM || def.offsetM) {
        // A model whose origin is not its building's centre: the site moves
        // shiftM metres along the model's front (+Z), and/or offsetM [east, south] metres on the map
        grid.remove(b);
        b.x += Math.sin(rotY) * (def.shiftM || 0) * S + (def.offsetM?.[0] || 0) * S; b.z += Math.cos(rotY) * (def.shiftM || 0) * S + (def.offsetM?.[1] || 0) * S;
        b.group.position.set(b.x, 0, b.z); b.group.updateMatrix();
        grid.add(b);
      }
      // (a model whose z0 is the waterline sets waterline: true: it sits at the water surface, not lifted to its keel)
      const y0 = def.waterline ? 0.2 : def.y0 != null ? def.y0 * S : deckUnder(lm.x, lm.z, lm.w, lm.d, lm.rotY);
      if (def.clone) {
        // Own scene graph so its node can turn (the Great Wheel's 'wheel_rotor', about
        // its local spinAxis through the hub: 'x' by default), as Chicago's Navy Pier wheel
        K.onTemplatesReady((sc, get) => {
          const tpl = get(url);
          if (!tpl || b.destroyed) return;
          const root = tpl.clone(true);
          root.rotation.y = rotY;
          root.scale.setScalar(S);
          const box = new THREE.Box3().setFromObject(root);
          root.position.set(b.x - (box.min.x + box.max.x) / 2, y0 ?? -box.min.y, b.z - (box.min.z + box.max.z) / 2);
          scene.add(root);
          b.customMesh = root; b.glbUrl = url; b.h = box.max.y - box.min.y;
          const node = typeof def.clone === 'string' ? root.getObjectByName(def.clone) : null;
          const ax = def.spinAxis || 'x';
          if (node) animators.push({ update(dt) { if (!b.destroyed) node.rotation[ax] += dt * 0.12; } });
        });
        b.customMesh = new THREE.Object3D(); // (AABB hit-test marker until placed)
        continue;
      }
      if (def.far && !isMobile) {
        // Its column in the heroes' far atlas: merged with its neighbours at a distance (city.js _buildFarHeroProxies)
        b.farSlot = { u: (def.far[0] + 0.5) / SEATTLE_HEROES_FAR.cols, v0: def.far[1] / SEATTLE_HEROES_FAR.bands, vs: 1 / SEATTLE_HEROES_FAR.bands };
        K.setFarAtlas(SEATTLE_BASE + SEATTLE_HEROES_FAR.file);
      }
      // (a model turned a quarter to face its street has its length along the lot's width: fitted the wrong way round, a pier's
      //  shed as long as a block came out as a hut in the middle of its deck)
      const across = Math.abs(Math.sin(rotY - (lm.rotY || 0))) > 0.7;
      if (def.exact) K.queueGLB({ url, h: def.trueHeightM * S, building: b, maxW: 0, maxD: 0, rotY, landmark: true, atOrigin: def.atOrigin || false, y0 });
      else if (def.fit === 'footprint') K.queueGLB({ url, h: lm.h * (def.maxH || 1.6), building: b, maxW: aw, maxD: ad, rotY, landmark: true, stretch: def.stretch || 1.3, lot: across ? lotOf(lm.d, lm.w, lm.rotY) : lotOf(lm.w, lm.d, lm.rotY), y0 });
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
    const pend = SEATTLE_LANDMARK_GLBS.find((g) => !g.ready && (g.ids ? g.ids.includes(lm.id) : g.id === lm.id));
    // (listed by the smoke test as pending, not failed)
    b.pendingGLB = pend ? pend.file : lm.id + ' (procedural)';
    // The massing goes through the GLB path as its own template (instance
    // slots: a kaiju can lift it, or tear chunks off a tower, as from a model)
    const url = 'proc:seattle/' + lm.id;
    K.registerTemplate(url, mesh);
    K.queueGLB({ url, h: hTrue, building: b, maxW: 0, maxD: 0, rotY: lm.rotY || 0, landmark: true });
  }
  { const w = buildings.find((b) => b.landmarkId === 'westin_seattle'); let on = !!w; if (on) animators.push({ update() { if (on && w._glbSlots?.length && (w.destroyed || cutPodium(w, 73.75, 2))) on = false; } }); }
  // (the shops, on the named houses' walls too)
  if (L.fronts && glb) stats.fronts = hangFronts({ scene, world, animators, buildings, lite, data: L.fronts });

  // ---- the Monorail: twin beams on T-pylons from Westlake Center up Fifth Avenue to Seattle Center ----
  // (seattle_detail.json monorail: polyline, deckHeightMetres, widthMetres,
  // stations). Spans and pylons are two InstancedMeshes (2 draws): a span the
  // kaiju walks into drops to the street; the two trains (seattle-design's
  // seattle_monorail_train when ready, else a procedural Alweg set) shuttle
  // end to end, one per beam, and fall off a broken span or a kaiju's shin.
  // (layout monorail: beams = the two beams' polylines and the station spurs,
  // beamHeightMetres, beamGapMetres, stations [{ name, x, z }]; the
  // placeholder's detail.monorail: one centreline, its beams either side)
  const offsetLine = (pts, o) => pts.map((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] + (b[1] - a[1]) / l * o, p[1] - (b[0] - a[0]) / l * o];
  });
  const mono = (() => {
    const m0 = L.monorail;
    // (only the line itself: polylines within 15u of the longest one's network; strays elsewhere are left out)
    const near = (a, b) => a.some((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 15));
    if (m0?.beams?.length) {
      const all = m0.beams.filter((b) => b.length >= 2), keep = [all.reduce((a, b) => (b.length > a.length ? b : a))];
      for (let grew = true; grew;) { grew = false; for (const b of all) if (!keep.includes(b) && keep.some((k) => near(k, b))) { keep.push(b); grew = true; } }
      m0.beams = keep;
    }
    if (m0?.beams?.length) return { beams: m0.beams, y: (m0.beamHeightMetres || 7.5) * S, gap: (m0.beamGapMetres || 4.5) * S, stations: m0.stations || [] };
    const d = L.detail?.monorail;
    if (!(d?.polyline?.length >= 2)) return null;
    const g = (d.widthMetres || 4.6) * S;
    return { beams: [-1, 1].map((sd) => offsetLine(d.polyline, sd * g / 2)), y: (d.deckHeightMetres || 8) * S, gap: g, stations: d.stations || [] };
  })();
  if (mono) {
    const yD = mono.y, half = mono.gap / 2;
    const BW = 0.24, BH = 0.42, PY = yD - BH; // beam width / depth (u), pylon top
    // each beam resampled to spans of <= 6u
    const resample = (pts) => {
      const out = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
        for (let k = i ? 1 : 0; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
      }
      return out;
    };
    const lenOf = (l) => l.reduce((a, p, k) => a + (k ? Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0), 0);
    const beams = mono.beams.filter((b) => b.length >= 2).map(resample).sort((a, b) => lenOf(b) - lenOf(a));
    // (the stretch under the Title Match venue is left out)
    const spans = [], pyl = [];
    for (const line of beams) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      if (inRingBox((ax + bx) / 2, (az + bz) / 2, 2, 2)) continue;
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.05) continue;
      spans.push({ x: (ax + bx) / 2, z: (az + bz) / 2, l, ry: Math.atan2(bx - ax, bz - az), t: -1 });
    }
    // T-pylons along the main beam, centred between it and its twin
    const A = beams[0], B2 = beams[1] || null;
    const nearOn = (x, z, line) => {
      let best = null, bd = Infinity;
      for (let i = 0; i + 1 < line.length; i++) {
        const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z);
        if (d < bd) { bd = d; best = { x: px, z: pz, d, ry: Math.atan2(dx, dz) }; }
      }
      return best;
    };
    for (let i = 0; i < A.length; i++) {
      const [x, z] = A[i], o = B2 && nearOn(x, z, B2), [qx, qz] = A[Math.min(A.length - 1, i + 1)], [px, pz] = A[Math.max(0, i - 1)];
      const cx = o && o.d < mono.gap * 2 ? (x + o.x) / 2 : x, cz = o && o.d < mono.gap * 2 ? (z + o.z) / 2 : z;
      if (isWater(cx, cz) || inRingBox(cx, cz, 2, 2)) continue;
      pyl.push({ x: cx, z: cz, ry: Math.atan2(qx - px, qz - pz) });
    }
    const spanIM = new THREE.InstancedMesh(new THREE.BoxGeometry(BW, BH, 1), M.concrete, spans.length);
    // a pylon: the column and its T head (one geometry, the head across both beams)
    const pg = mergeGeometries([new THREE.BoxGeometry(0.34, PY, 0.34).translate(0, PY / 2, 0), new THREE.BoxGeometry(half * 2 + BW * 2, 0.3, 0.42).translate(0, PY - 0.15, 0)], false);
    const pylIM = new THREE.InstancedMesh(pg, M.concrete, Math.max(1, pyl.length));
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
    const spanPose = (s, k) => {
      // k 0: on its pylons; 1: down on the street, rolled on its side
      q.setFromAxisAngle(up, s.ry).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), k * 1.4));
      mtx.compose(v3.set(s.x, (yD - BH / 2) * (1 - k) + BW / 2 * k, s.z), q, sc.set(1, 1, s.l * (1 - 0.04 * k)));
      spanIM.setMatrixAt(spans.indexOf(s), mtx);
    };
    spans.forEach((s) => spanPose(s, 0));
    pyl.forEach((p, i) => { pylIM.setMatrixAt(i, mtx.compose(v3.set(p.x, 0, p.z), q.setFromAxisAngle(up, p.ry), sc.set(1, 1, 1))); });
    for (const im of [spanIM, pylIM]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.computeBoundingSphere(); scene.add(im); }
    if (!pyl.length) pylIM.count = 0;
    // Stations: a platform deck and canopy beside the beams (merged into one batch)
    const st = [];
    for (const s of mono.stations) {
      if (inRingBox(s.x, s.z, 6, 6)) continue;
      const r = s.rot ?? nearOn(s.x, s.z, A).ry;
      st.push(new THREE.BoxGeometry(half * 2 + 3.2, 0.3, 9).rotateY(r).translate(s.x, PY - 0.5, s.z));
      st.push(new THREE.BoxGeometry(half * 2 + 3.6, 0.16, 9.4).rotateY(r).translate(s.x, yD + 1.1, s.z));
    }
    if (st.length) addBatch(mergeGeometries(st, false), M.concrete).castShadow = true;
    // The trains: one per beam, red and blue
    const trainGeo = (color) => {
      const m = new LK.Massing(), Lt = 7.4, Wt = 0.62, Ht = 0.66;
      m.box(color, Wt, Ht * 0.62, Lt * 0.86, 0, 0);
      m.box(M.darkGlass, Wt * 1.02, Ht * 0.24, Lt * 0.84, 0, Ht * 0.34);
      m.box(color, Wt * 0.9, Ht * 0.12, Lt * 0.8, 0, Ht * 0.58);
      for (const e of [-1, 1]) m.add(color, new THREE.SphereGeometry(Wt * 0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI), 0, Ht * 0.36, e * Lt * 0.43, 0, e * Math.PI / 2, 0, 1, 1.1, 1.6);
      m.box(M.concrete, Wt * 0.7, BH * 0.9, Lt * 0.8, 0, -BH * 0.8); // the skirt that straddles the beam
      return m.build(true);
    };
    // (seattle-design's trains: red and blue; the body straddles the beam, the beam top 1.6 m above the model's y 0)
    const kitTrain = _kit('seattle_monorail_train'), kitTrainB = _kit('seattle_monorail_train_blue') || kitTrain;
    const trains = [M.red, M.blueGlass].map((color, i) => {
      const g = new THREE.Group();
      g.add(trainGeo(color));
      scene.add(g);
      // (one per beam: the main beam and its twin, starting at opposite ends)
      const line = i && B2 ? B2 : A, cum = [0];
      for (let k = 1; k < line.length; k++) cum.push(cum[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
      return { g, line, cum, total: cum[cum.length - 1], s: i ? 0.999 : 0, end: 4 / cum[cum.length - 1], dir: i ? -1 : 1, wait: i * 4, fall: -1, base: new THREE.Vector3(), ry: 0, side: i ? 1 : -1 };
    });
    if (kitTrain) K.onTemplatesReady((sc0, get) => {
      trains.forEach((tr, i) => {
        const t = get(i ? kitTrainB : kitTrain);
        if (!t) return;
        tr.g.clear();
        const c = t.clone(true);
        c.scale.setScalar(S); c.position.y = -1.6 * S;
        tr.g.add(c);
      });
    });
    // a train's point d along its beam (u), on the beam top
    const at = (tr, d, out) => {
      const { line, cum } = tr;
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const [ax, az] = line[i - 1], [bx, bz] = line[i], f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      out.set(ax + (bx - ax) * f, yD + 0.02, az + (bz - az) * f);
      return Math.atan2(bx - ax, bz - az);
    };
    const SPEED = 4, DWELL = 8, RT = 0.9;
    const broken = (x, z, r) => spans.some((s) => s.t >= 0 && Math.hypot(s.x - x, s.z - z) < r);
    let acc = 0;
    animators.push({
      update(dt) {
        const kp = world && world.kaijuPos;
        acc += dt;
        // spans the kaiju wades into come down (checked ten times a second)
        if (kp && acc > 0.1) {
          for (const s of spans) if (s.t < 0 && Math.hypot(kp.x - s.x, kp.z - s.z) < 2.6 * (world.tread ?? 1) + s.l / 2) {
            s.t = 0;
            if (waterSplash && isWater(s.x, s.z)) waterSplash.burst(s.x, s.z, lite ? 6 : 14);
            world.onCarDestroyed?.();
          }
        }
        let dirty = false;
        for (const s of spans) if (s.t >= 0 && s.t < RT) { s.t = Math.min(RT, s.t + dt); const k = s.t / RT; spanPose(s, k * k); dirty = true; }
        if (dirty) spanIM.instanceMatrix.needsUpdate = true;
        for (const tr of trains) {
          if (tr.fall >= 0) {
            // off the beam: tip over and drop to the street (or into the water) in a second, then lie there
            if (tr.fall < 1) {
              tr.fall = Math.min(1, tr.fall + dt);
              const k = tr.fall * tr.fall;
              tr.g.position.set(tr.base.x, tr.base.y * (1 - k) + 0.3 * k, tr.base.z);
              tr.g.rotation.set(0, tr.ry, k * 1.45 * tr.side);
              if (tr.fall === 1 && waterSplash && isWater(tr.base.x, tr.base.z)) waterSplash.burst(tr.base.x, tr.base.z, lite ? 10 : 24);
            }
            continue;
          }
          if (tr.wait > 0) tr.wait -= dt;
          else {
            const d = tr.s * tr.total + tr.dir * SPEED * dt;
            tr.s = Math.max(tr.end, Math.min(1 - tr.end, d / tr.total)); // (its middle: half a train short of the beam's end)
            if (tr.s === tr.end || tr.s === 1 - tr.end) { tr.dir = -tr.dir; tr.wait = DWELL; }
          }
          tr.ry = at(tr, tr.s * tr.total, tr.base);
          tr.g.position.copy(tr.base);
          tr.g.rotation.set(0, tr.ry, 0);
          // a kaiju's leg or a fallen span ahead knocks it off the beam
          if ((kp && acc > 0.1 && Math.hypot(kp.x - tr.base.x, kp.z - tr.base.z) < 4.5) || broken(tr.base.x, tr.base.z, 3.4)) {
            tr.fall = 0;
            world.onCarDestroyed?.();
          }
        }
        if (acc > 0.1) acc = 0;
      },
    });
  }

  // ---- the freeways on their piers: I-5 down the east side, SR 99 and its ramps, Aurora Avenue ----
  let freeway = null;
  {
    freeway = raiseFreeways({ K, scene, world, buildings, grid, animators, ways: roads.filter((r) => r.expressway && !STUBS.has(r.id)).map((r) => ({ points: onward(r.points), width: r.width, layer: r.layer })), streets: roads.filter((r) => !r.expressway), H: 13 * S, ...(i5 && { lines: i5.lines, skip: i5.skip, bed: i5.bed }), isWater, splash: waterSplash, bounds: B, lite, taper: true,
      wetFar: (x, z) => isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon)), mats: { concrete: M.concrete, asphalt: roadMat, white: M.whiteLine, yellow: M.yellow } });
    // (the ground under them is asphalt: yards and car parks)
    for (const D of freeway.decks) {
      let run = [];
      const lay = () => { if (run.length > 1) addBatch(ribbon(run, -D.hw, D.hw, 0.036), roadMat); run = []; };
      D.P.forEach((p, i) => { if (D.h[i] > 0.12 && !D.g[i] && inPlayBox(p[0], p[1]) && !isWater(p[0], p[1])) run.push(p); else lay(); });
      lay();
    }
    stats.freeways = freeway.stats;
    { // (no tree up through a ramp)
      const over = (x, z) => { let t = 0; for (const D of freeway.decks) for (let i = 1; i < D.P.length; i++) { const a = D.P[i - 1], b = D.P[i], X = b[0] - a[0], Z = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1))), h = D.h[i - 1] + (D.h[i] - D.h[i - 1]) * u; if (h > 0.2 && h < 3.4 && Math.hypot(x - a[0] - X * u, z - a[1] - Z * u) < D.hw + 0.35) t = h; } return t; };
      const near = freeway.decks.map((D) => D.P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9])); let cut = 0;
      for (const o of forest) { const { x, z } = o.position; if (o.parent && near.some((b) => x > b[0] - 4 && x < b[2] + 4 && z > b[1] - 4 && z < b[3] + 4) && over(x, z)) { scene.remove(o); cut++; } } forest.length = 0; stats.treesUnderRamps = cut;
    }
    if (i5) stats.i5 = i5.build({ scene, world, addBatch, polygonGeom, tree: (x, z, s, kind) => { scene.add(makeParkTree(x, z, s * PS, kind)); trees++; }, clear: (x, z) => !inBuilding(x, z) && !onRoad(x, z, 0.4) });
    if (dug) {
      const deep = world.cutDepth, beds = new Beds(lite); world.cutDepth = (x, z) => (dug.pit(x, z) ? Math.max(0, -dug.y(x, z)) : deep(x, z));
      const { stock, ...n } = layRails({ scene, world, lite, animators, net, data: L.rails, dig: dug, addBatch, polygonGeom, onRoad, decal: LK.decal, beds, more: (stock) => { if (L.rails.buses) stats.buses = runBuses({ stock, net, data: L.rails.buses, lite, among: amongCars }); } });
      stats.rails = { ...n, wires: hangWires({ beds, lite, streets: roads.filter((q) => !q.expressway), tracks: [...L.rails.paths.slu, ...L.rails.paths.fh].map((P) => P.filter((p) => p[0] < 292 && p[1] > -441)), onRoad, ok: (x, z) => !inBuilding(x, z) }) };
      beds.build(scene, world, 'stops and wires'); world.rails = stock;
    }
  }

  // ---- Elliott Bay: the Washington State ferries out of Colman Dock, a container ship, Harbor Island's cranes ----
  // (seattle_detail.json ferries: [{ name, dock: { x, z, rot }, route: [[x, z], ...] }]: each ferry
  // waits in its slip, crosses out along its route past the bounds and back.
  // A kaiju that wades into one rolls it over and sinks it, like Chicago's boats.)
  // (the layout's routes as points; the Washington State ferries only, one boat per route name: Bainbridge, Bremerton)
  const ferryRoutes = (L.detail?.ferries || []).map((f) => ({ ...f, route: f.route || f.points }))
    .filter((f, i, all) => f.route?.length >= 2 && /ferry/i.test(f.name || 'ferry') && !/fast/i.test(f.name || '') && all.findIndex((g) => g.name === f.name) === i);
  const procFerry = () => {
    // Jumbo Mark II class: ~140 x 27 m; white hull and cabins, the green stripe, the black-topped stack; front +Z
    const m = new LK.Massing(), Lf = 140 * S, Wf = 27 * S;
    m.box(M.white, Wf * 0.86, 1.0, Lf, 0, -0.5);
    m.box(D.ferryGreen, Wf * 0.88, 0.22, Lf * 1.002, 0, 0.3);
    m.box(M.white, Wf, 0.9, Lf * 0.96, 0, 0.52);
    m.box(M.white, Wf * 0.82, 1.1, Lf * 0.7, 0, 1.42);
    m.box(M.darkGlass, Wf * 0.84, 0.36, Lf * 0.68, 0, 1.8);
    m.box(M.white, Wf * 0.5, 0.6, Lf * 0.16, 0, 2.52);
    m.box(M.green, Wf * 0.2, 1.3, Wf * 0.3, 0, 2.52);
    return m.build(true);
  };
  const ferries = [];
  if (ferryRoutes.length) {
    const kitFerry = _kit('seattle_ferry');
    for (const f of ferryRoutes) {
      const g = new THREE.Group();
      g.add(procFerry());
      scene.add(g);
      const pts = f.route, cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      ferries.push({ g, pts, cum, s: 0, dir: 1, wait: 6 + ferries.length * 25, sink: -1, ry: f.dock?.rot ?? 0 });
    }
    // Docked at Colman Dock's slips: each route starts from the berth nearest its own first point (one ferry a slip)
    // (Colman Dock is built in seattleShore.js, which knows its slips)
    const free = BERTHS.slice();
    for (const fe of ferries) {
      if (!free.length) break;
      let bi = 0, bd = Infinity;
      free.forEach(([x, z], i) => { const d = Math.hypot(x - fe.pts[0][0], z - fe.pts[0][1]); if (d < bd) { bd = d; bi = i; } });
      const [bx, bz, ry] = free.splice(bi, 1)[0];
      fe.pts = [[bx, bz], [bx + Math.sin(ry) * 25, bz + Math.cos(ry) * 25], ...fe.pts.slice(1).filter((p) => Math.hypot(p[0] - bx, p[1] - bz) > 30)];
      fe.cum = [0];
      for (let i = 1; i < fe.pts.length; i++) fe.cum.push(fe.cum[i - 1] + Math.hypot(fe.pts[i][0] - fe.pts[i - 1][0], fe.pts[i][1] - fe.pts[i - 1][1]));
      fe.s = 0; fe.ry = ry;
    }
    // (and a third laid up in the middle slip: with both of them out the dock was empty for minutes on end)
    if (!lite) { const [bx, bz, ry] = LAID_UP, g = new THREE.Group(); g.add(procFerry()); scene.add(g); ferries.push({ g, pts: [[bx, bz], [bx + Math.sin(ry), bz + Math.cos(ry)]], cum: [0, 1], s: 0, dir: 1, wait: Infinity, sink: -1, ry }); }
    if (kitFerry) K.onTemplatesReady((sc0, get) => {
      const t = get(kitFerry);
      if (!t) return;
      for (const fe of ferries) { fe.g.clear(); const c = t.clone(true); c.scale.setScalar(S); fe.g.add(c); }
    });
    const SPEED = 3.2, OUT_WAIT = 12, DOCK_WAIT = 30, P = new THREE.Vector3();
    const pose = (fe) => {
      const d = fe.s * fe.cum[fe.cum.length - 1];
      let i = 1;
      while (i < fe.cum.length - 1 && fe.cum[i] < d) i++;
      const [ax, az] = fe.pts[i - 1], [bx, bz] = fe.pts[i], f = (d - fe.cum[i - 1]) / Math.max(1e-6, fe.cum[i] - fe.cum[i - 1]);
      P.set(ax + (bx - ax) * f, 0.2, az + (bz - az) * f);
      // bow along the way it is going; it turns on the spot at either end
      const want = Math.atan2(bx - ax, bz - az) + (fe.dir < 0 ? Math.PI : 0);
      fe.ry += Math.atan2(Math.sin(want - fe.ry), Math.cos(want - fe.ry)) * Math.min(1, 0.02 * SPEED);
    };
    let acc = 0;
    animators.push({
      update(dt) {
        const kp = world && world.kaijuPos;
        acc += dt;
        for (const fe of ferries) {
          if (fe.sink >= 0) {
            if (fe.sink < 6) {
              fe.sink += dt;
              const r = Math.min(1, fe.sink / 2), k = Math.max(0, (fe.sink - 2) / 4);
              fe.g.rotation.set(0, fe.ry, (1 - (1 - r) * (1 - r)) * 1.2);
              fe.g.position.y = 0.2 - Math.min(1, k) ** 1.5 * 6;
              if (fe.sink >= 6) fe.g.visible = false;
            }
            continue;
          }
          if (fe.wait > 0) fe.wait -= dt;
          else {
            const T = fe.cum[fe.cum.length - 1];
            fe.s = Math.max(0, Math.min(1, fe.s + fe.dir * SPEED * dt / T));
            if (fe.s === 1) { fe.dir = -1; fe.wait = OUT_WAIT; } else if (fe.s === 0) { fe.dir = 1; fe.wait = DOCK_WAIT; }
          }
          pose(fe);
          fe.g.position.copy(P);
          fe.g.rotation.set(0, fe.ry, 0);
          if (kp && acc > 0.1) {
            // in the ferry's own frame: along its length, across its beam
            const dx = kp.x - P.x, dz = kp.z - P.z, c = Math.cos(fe.ry), s = Math.sin(fe.ry);
            if (Math.abs(dx * s + dz * c) < 15 && Math.abs(dx * c - dz * s) < 4.5) {
              fe.sink = 0;
              waterSplash?.burst(P.x, P.z, lite ? 16 : 40, 1.4);
              world.onCarDestroyed?.();
              world.onBoatSunk?.(P.x, P.z);
            }
          }
        }
        if (acc > 0.1) acc = 0;
      },
    });
  }
  // The container ship at anchor and Harbor Island's cranes (detail containerShip / harborCranes;
  // seattle-design's kit models when ready, else a procedural hull and A-frame cranes): one batch each
  {
    // (defaults when the detail file has none: a ship at anchor off the stadiums clear of the ferry lanes, and
    // the ship-to-shore cranes along Harbor Island's Terminal 18 apron, ~1.2 km south-west of the box; phones: three)
    const ship = L.detail?.containerShip || { x: -480, z: 430, rot: 0.35 };
    // (the surround's Harbor Island / T5 container cranes from the cartographer when present)
    const cranes = L.detail?.harborCranes || (L.surround?.cranes?.length && L.surround.cranes.slice(0, lite ? 6 : 17)) || [[-215, 690], [-205, 722], [-195, 754], [-185, 786], [-175, 818]].slice(0, lite ? 3 : 5).map(([x, z]) => ({ x, z, rot: 1.75, land: true }));
    const kShip = _kit('seattle_container_ship'), kCrane = _kit('seattle_container_crane') || _kit('seattle_harbor_crane');
    const placeKit = (url, x, z, ry, y = 0.2) => K.onTemplatesReady((sc0, get) => {
      const t = get(url);
      if (!t) return;
      const c = t.clone(true);
      c.scale.setScalar(S); c.position.set(x, y, z); c.rotation.y = ry;
      c.updateMatrixWorld(true);
      c.traverse((o) => { o.matrixAutoUpdate = false; });
      scene.add(c);
    });
    if (ship && kShip) placeKit(kShip, ship.x, ship.z, ship.rot || 0);
    else if (ship) {
      const m = new LK.Massing(), Ls = 300 * S, Ws = 45 * S;
      m.box(M.red, Ws, 2.4, Ls * 0.94, 0, -1.4);
      m.box(D.slate, Ws, 0.5, Ls, 0, 1.0);
      const boxes = [M.red, M.blueGlass, D.ferryGreen, M.white, D.needleHalo];
      for (let i = 0; i < 14; i++) m.box(boxes[i % 5], Ws * 0.92, 1.6 + (i % 3) * 0.5, Ls * 0.055, 0, 1.5, -Ls * 0.4 + i * Ls * 0.058);
      m.box(M.white, Ws * 0.9, 4, Ls * 0.06, 0, 1.5, Ls * 0.42);
      const g = m.build(false);
      g.position.set(ship.x, 0.2, ship.z); g.rotation.y = ship.rot || 0;
      g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
      scene.add(g);
    }
    // Terminal 46: the three at its quay, which come down like any building
    if (kCrane) for (const [x, z, ry] of CRANES) {
      if (inRingBox(x, z, 5, 5)) continue;
      const b = new K.Building(x, z, 12, 6, 20.8, { skipWindows: true }); orient(b, 4.4, 11, ry); b._skipBodyIM = true; b.maxHp = b.hp = 170; b.landmarkId = 't46_crane'; b.debrisTint = 0xb8483a; b.destructionMaterial = 'metal';
      b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
      K.queueGLB({ url: kCrane, h: 103.9 * S, building: b, maxW: 0, maxD: 0, rotY: ry, landmark: true });
    }
    if (cranes.length && kCrane) for (const c of cranes) placeKit(kCrane, c.x, c.z, c.rot || 0, 0);
    else if (cranes.length) {
      const m = new LK.Massing();
      for (const c of cranes) {
        const r = c.rot || 0, cs = Math.cos(r), sn = Math.sin(r), P2 = (lx, lz) => [c.x + lx * cs + lz * sn, c.z - lx * sn + lz * cs];
        for (const [lx, lz] of [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4]]) { const [x, z] = P2(lx, lz); m.box(M.red, 0.5, 9, 0.5, x, 0, z, r); }
        const [bx, bz] = P2(0, 2); m.box(M.red, 6.6, 0.7, 26, bx, 9, bz, r);
        const [hx, hz] = P2(0, -1); m.box(M.red, 4, 2.2, 3, hx, 9.7, hz, r);
      }
      addBatch(m.build(true).children[0].geometry, M.red).castShadow = true;
    }
    // The Queen Anne TV masts (surround masts: true height on seattle-design's hill), steel lattice as
    // one tapered red-and-white column each, a single batch
    const masts = L.surround?.masts || [];
    if (masts.length) {
      const m = new LK.Massing();
      for (const ms of masts) {
        const h = (ms.heightMetres || 150) * S, y0 = seattleHillHeight(ms.x, ms.z, B);
        for (let k = 0; k < 6; k++) m.cyl(k % 2 ? M.white : M.red, 0.25 + (5 - k) * 0.12, 0.25 + (6 - k) * 0.12, h / 6, 4, ms.x, y0 + k * h / 6, ms.z);
      }
      const g = m.build(false);
      g.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.userData.backdrop = false; } });
      scene.add(g);
    }
  }

  // ---- the Title Match venue (wrestling mode only) ----
  if (ring) buildArena(scene, world, { lite, glb, animators, grid, inside: null });

  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const windowPulse = K.buildGlobalWindows(scene, LK.windows);
  if (windowPulse) animators.push(windowPulse);

  // ---- street dressing: lamps, signals, shelters, corner furniture, the park ----
  {
    // Seattle props at true size (manifest heightM x 0.2), Chicago's at their kit height
    const propH = (name, chi) => { const d = SEATTLE_PROP_GLBS.find((p) => p.name === name); return d && d.heightM ? d.heightM * furnitureUPM(d.heightM) : chi; };
    for (const n of ['chi_streetlamp', 'chi_bus_shelter']) {
      K.propScene(n)?.traverse((o) => { if (o.isMesh && o.material.emissiveMap) o.material.emissiveIntensity = 0.08; });
    }
    // Seattle's own lamp when seattle-design ships one, else Chicago's, else the Tokyo kit lamp, else procedural
    const lampName = K.hasProp('seattle_streetlamp') ? 'seattle_streetlamp' : K.hasProp('chi_streetlamp') ? 'chi_streetlamp' : 'street_lamp';
    const hasLamp = K.hasProp(lampName);
    // Seattle's lamps ~40 m apart on both sides of the avenues (staggered), every ~60 m on one side of
    // the side streets; phones: the avenues only, sparser. Chicago's / Tokyo's stand-ins sparser still
    const own = lampName === 'seattle_streetlamp';
    const lampEvery = own ? (lite ? 20 : 8) : lite ? 40 : 24;
    const districtLamps_ = districtLamps(scene, lite);
    const putLamp = (x, z, ry) => {
      if (inWater(x, z) || onRing(x, z) || inRingBox(x, z) || streets.on(x, z)) return; // (a lamp of one street stood in the lanes of the next)
      if (dug?.has(x, z) || i5?.has(x, z)) return;
      if (glb && districtLamps_(x, z, ry)) { stats.lamps = (stats.lamps || 0) + 1; return; }
      const lamp = hasLamp ? K.cloneProp(lampName, propH(lampName, 2)) : LK.makeLamp();
      if (!hasLamp) lamp.scale.setScalar(PS);
      lamp.position.set(x, 0, z);
      lamp.rotation.y = ry;
      lamp.matrixAutoUpdate = false; lamp.updateMatrix();
      lamp.userData.instance = true;
      scene.add(lamp);
      stats.lamps = (stats.lamps || 0) + 1;
    };
    for (const e of net.edges) {
      const w = e.laneOff * 4;
      if (w < MAJOR_W) continue;
      for (const s of lite ? [1] : [-1, 1]) {
        for (let t = Math.min(lite ? 4 : 6, e.len / 2) + (!lite && s > 0 ? lampEvery / 2 : 0); t < e.len - 3; t += lampEvery) {
          const ss = lite ? ((Math.floor(t / lampEvery) % 2) ? 1 : -1) : s, off = ss * (w / 2 + 0.25);
          putLamp(net.nodes[e.a].x + e.dx * t - e.dz * off, net.nodes[e.a].z + e.dz * t + e.dx * off, Math.atan2(e.dx, e.dz) + (ss > 0 ? -Math.PI / 2 : Math.PI / 2));
        }
      }
    }
    if (!lite) {
      for (const r of roads) {
        if (r.kind !== 'minor') continue;
        let acc = 6;
        for (let i = 0; i + 1 < r.points.length; i++) {
          const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = Math.hypot(bx - ax, bz - az);
          if (l < 0.01) continue;
          const dx = (bx - ax) / l, dz = (bz - az) / l, off = r.width / 2 + 0.25;
          for (; acc < l; acc += own ? 12 : 30) putLamp(ax + dx * acc - dz * off, az + dz * acc + dx * off, Math.atan2(dx, dz) - Math.PI / 2);
          acc -= l;
        }
      }
    }
    // (where an avenue is cut small by its crossings the districts' own lamps stood too far apart)
    if (glb && !lite) { const lit = []; for (const l of Object.values(districtLamps.at || {})) lit.push(...l); alongKerbs(LK.chainRoads(roads), 7, (x, z, ry) => { const X = x + Math.sin(ry) * 0.25, Z = z + Math.cos(ry) * 0.25; if (districtOf(X, Z) && !lit.some((p) => Math.abs(p[0] - X) < 5.5 && Math.hypot(p[0] - X, p[1] - Z) < 5.5) && !inBuilding(X, Z)) { putLamp(X, Z, ry + Math.PI); lit.push([X, Z]); } }); }
    // Traffic lights (signals.js: what to say there to add one or refuse one)
    cityLights({ K, scene, world, animators, buildings, lite, roads, points: L.signals, traffic: net, prop: 'seattle_traffic_signal', height: propH('seattle_traffic_signal', 1.6), tile: lite ? Infinity : 480,
      on: (x, z, pad) => streets.on(x, z, pad), free: (x, z) => !isWater(x, z) && !inWater(x, z) && !onRing(x, z) && !inRingBox(x, z) });
    const art = net.edges.filter((e) => e.laneOff * 4 >= MAJOR_W && e.len > 15);
    // The bus lanes, the stops with their flags and shelters (seattleBuses.js)
    if (L.rails?.buses && kerbAt) {
      const name = K.hasProp('seattle_bus_shelter') ? 'seattle_bus_shelter' : null, beds = new Beds(lite), free = (x, z) => !isWater(x, z) && !inRingBox(x, z) && !streets.on(x, z) && !inBuilding(x, z) && !onLandmark(x, z);
      Object.assign(stats.buses ||= {}, dressBuses({ scene, world, lite, net, data: L.rails.buses, beds, inlaid: inlaid(LK.decal), edgeAt: kerbAt, free,
        shelter: (x, z, ry) => { if (!name) return false; const p = K.cloneProp(name, propH(name, 0.9)); p.position.set(x, 0, z); p.rotation.y = ry; p.matrixAutoUpdate = false; p.updateMatrix(); p.userData.instance = true; scene.add(p); return true; } }));
      beds.build(scene, world, 'bus stops');
    }
    // The cycle tracks and who rides there, Bell Street, clocks, letter boxes and the rest of the kerb (seattleKerb.js)
    let cycle = null;
    if (glb && kerbAt) {
      const beds = new Beds(lite), ok = (x, z) => !isWater(x, z) && !inRingBox(x, z) && !onRing(x, z) && !dug?.has(x, z) && !i5?.has(x, z), free = (x, z) => ok(x, z) && !streets.on(x, z) && !inBuilding(x, z) && !onLandmark(x, z), knots = net.nodes.filter((n) => n.edges.length > 2);
      if (L.cycle) { cycle = planCycle({ data: L.cycle, edgeAt: kerbAt, clear: (x, z) => ok(x, z) && !inBuilding(x, z) }); stats.cycle = layCycle({ scene, world, lite, plan: cycle, inlaid: inlaid(LK.decal), big: (x, z) => knots.some((n) => Math.abs(n.x - x) < 4.3 && Math.abs(n.z - z) < 4.3 && Math.hypot(n.x - x, n.z - z) < 4.3), people }); }
      layBell({ beds, addBatch, ribbon, free: (x, z) => ok(x, z) && !inBuilding(x, z), people, lite });
      stats.kerb = furnishKerbs({ scene, world, beds, lite, chains: LK.chainRoads(roads), racks: L.blocks?.things.racks || [], free, ok, edgeAt: kerbAt }); beds.build(scene, world, 'kerb things'); stats.kerb.lampsAt = districtLamps.at;
    }
    // One prop at true size, instanced (seeded so a run looks the same each time)
    const rng = _seeded('seattle-dressing');
    const put = (name, x, z, ry) => {
      if (!K.hasProp(name) || inWater(x, z) || onQuay(x, z) || onRing(x, z) || inRingBox(x, z) || streets.on(x, z) || inBuilding(x, z)) return false; // (nor out in some other street's lanes)
      const p = K.cloneProp(name, propH(name, 1));
      p.position.set(x, 0, z); p.rotation.y = ry;
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      scene.add(p);
      return true;
    };
    // Corners: hydrants, trash cans, newspaper boxes; coffee carts mid-block (seattle-design's props, as shipped)
    const corners = net.nodes.map((nd, i) => [nd, i]).filter(([nd]) => nd.edges.length >= 3);
    const caps = { seattle_hydrant: lite ? 0 : 220, seattle_trash_can: lite ? 0 : 220, seattle_newspaper_box: lite ? 0 : 60 };
    const count = {};
    for (const [nd, ni] of corners) {
      const e = net.edges[nd.edges[0]], w = e.laneOff * 4, ux = e.a === ni ? e.dx : -e.dx, uz = e.a === ni ? e.dz : -e.dz;
      for (const [name, chance, back, side] of [['seattle_hydrant', 0.5, 1.6, 0.4], ['seattle_trash_can', 0.5, 1.2, -0.4], ['seattle_newspaper_box', 0.15, 2.2, 0.5]]) {
        if ((count[name] || 0) >= caps[name] || rng() > chance) continue;
        const o = w / 2 + SIDEWALK_W * side + 0.6, x = nd.x + ux * (w / 2 + back) - uz * o, z = nd.z + uz * (w / 2 + back) + ux * o;
        if (put(name, x, z, Math.atan2(ux, uz))) count[name] = (count[name] || 0) + 1;
      }
    }
    for (let i = 0; i < (lite ? 6 : 24) && art.length; i++) {
      const e = art[Math.floor(rng() * art.length)], w = e.laneOff * 4, t = e.len * (0.2 + rng() * 0.6), sd = rng() < 0.5 ? 1 : -1;
      const x0 = net.nodes[e.a].x + e.dx * t, z0 = net.nodes[e.a].z + e.dz * t;
      put('seattle_coffee_cart', x0 - e.dz * sd * (w / 2 + 0.5), z0 + e.dx * sd * (w / 2 + 0.5), Math.atan2(e.dx, e.dz) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    // Parked cars along the kerbs and in the surface lots (parkedCars.js)
    {
      const { kerb, lot } = parkCars({ K, scene, rng, net: { ...net, edges: net.edges.filter((e) => !e.busOnly) }, roads, lots: L.parks.filter((p) => p.surface === 'parking').map((p) => p.polygon), inside: pointInPoly, lite, majorW: MAJOR_W, ...(lean && { kerbCap: 1400, lotCap: 620 }),
        blocked: (x, z) => isWater(x, z) || onRing(x, z) || inRingBox(x, z, 1.5, 1.5) || onLandmark(x, z) || inBuilding(x, z) || onPikePlace(x, z, 3) || onBell(x, z) || !!cycle?.on(x, z) });
      stats.parkedKerb = kerb; stats.parkedLots = lot;
      Object.assign(stats, count);
    }
    // Park lamps and benches along the park walks (Seattle Center, the sculpture park, the waterfront promenade)
    {
      let lamps = 0, benches = 0;
      const lampCap = lite ? 40 : 160, benchCap = lite ? 0 : 140;
      const inPark = (x, z) => L.parks.some((p) => p.kind !== 'plaza' && p.surface !== 'pier' && pointInPoly(x, z, p.polygon));
      for (const q of L.paths) {
        let acc = 0;
        for (let i = 0; i + 1 < q.points.length && lamps < lampCap; i++) {
          const [ax, az] = q.points[i], [bx, bz] = q.points[i + 1], l = Math.hypot(bx - ax, bz - az);
          if (l < 0.01) continue;
          const dx = (bx - ax) / l, dz = (bz - az) / l;
          for (; acc < l; acc += 9) {
            const x = ax + dx * acc + dz * 0.9, z = az + dz * acc - dx * 0.9;
            if (!inPark(x, z)) continue;
            if (put('seattle_park_lamp', x, z, Math.atan2(dx, dz))) lamps++;
            if (benches < benchCap && rng() < 0.5 && put('seattle_bench', x - dz * 1.6 + dx * 2, z + dx * 1.6 + dz * 2, Math.atan2(-dz, dx))) benches++;
          }
          acc -= l;
        }
      }
    }
  }

  // ---- the surround: the city past the bounds, West Seattle and Magnolia across the water ----
  // Out to the ground plane's edge (where the look layer's world-edge fade
  // takes everything into the haze): the cartographer's surround boxes from
  // the footprint data (cls 0: low fabric, 1: a building of 40 m or more,
  // 2: across the water). One merged UNLIT mesh with baked sun shading (one
  // draw) plus the outer ground (one draw).
  const G = GROUND / 2, RX0 = cxB - G, RX1 = cxB + G, RZ0 = czB - G, RZ1 = czB + G;
  const BU = 16, BV = 22, ST = 3.6; // a downtown block (~80 x 110 m) with its streets, in u (the outer ground's tile)
  const inPlay = (x, z, pad) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  if (L.surround?.boxes?.length) {
    const sunL = new THREE.Vector3(-0.55, 1.2, 0.65).normalize();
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
    const rnd = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const STONE = [0xd8cfbd, 0xcbbfa8, 0xe0dacd, 0xb9ae9a], BRICK = [0x9a6452, 0x8c5c4c, 0xa87660, 0x7c5a4e, 0xb08a6e], GLASSY = [0x7f93a6, 0x6a7c8e, 0x9eabb6, 0x8a98a2];
    // (the hill neighbourhoods and West Seattle: painted clapboard houses and low apartments in greys, tans and greens)
    const WOOD = [0xb8b2a4, 0x9aa4a0, 0xc4b496, 0x8c9a8a, 0xd0ccc0, 0x7e8a94];
    const pick = (arr, k) => new THREE.Color(arr[Math.floor(rnd(k) * arr.length) % arr.length]);
    const ROOFS = [new THREE.Color(0x6e6a66), new THREE.Color(0x5b5f63), new THREE.Color(0x7d848a)];
    const onGround = (x, z) => x > RX0 && x < RX1 && z > RZ0 && z < RZ1;
    // (phone LOW keeps the towers and the nearer low fabric)
    let k = 0;
    // (and plain buildings on the blocks by the edge that the data leaves empty: outskirts.js)
    const farWet = (x, z) => isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon) && !p.holes.some((h) => pointInPoly(x, z, h)));
    const extra = outskirtBlocks(L.surround.boxes, { B, reach: lite ? 90 : 190, A: AX, C: CX, BU, BV, ST, wet: farWet });
    // (and the shores of Lake Union on past the data: Eastlake, the back of Queen Anne, Wallingford over the water. The lake ran out to an empty horizon)
    const lake = lite ? [] : outskirtBlocks([...L.surround.boxes, ...extra], { B: { minX: -100, maxX: 195, minZ: -793, maxZ: -455 }, reach: 150, A: [0, 1], C: [1, 0], BU: 15, BV: 24, ST, wet: farWet, clear: (x, z) => z > -470 || (x > 62 && x < 152 && z > -866) }).filter((b) => b[4] < 8);
    for (const [x, z, w, d, h, rot, cls] of [...L.surround.boxes, ...extra, ...lake]) {
      k++;
      if (!onGround(x, z) || inPlay(x, z, 1) || freeway.crosses(x, z, w, d, rot || 0, h) || underEast(x, z, Math.hypot(w, d) / 2)) continue;
      const dEdge = Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ, 0);
      if (lite && cls !== 1 && dEdge > 200 && rnd(k * 1.7) < 0.5) continue;
      const tint = cls === 1 ? pick(h > 30 ? GLASSY : rnd(k * 2.3) < 0.5 ? STONE : GLASSY, k) : cls === 2 ? pick(WOOD, k) : pick(rnd(k * 6.7) < 0.4 ? BRICK : rnd(k * 3.1) < 0.5 ? STONE : WOOD, k * 3);
      addBox(x, z, w, h, d, rot || 0, tint, ROOFS[k % 3], seattleHillHeight(x, z, B)); // (on seattle-design's hills)
    }
    northShore({ addBox, lite, into: { pos, uv, col, idx } });
    outskirtTrees([...L.surround.boxes, ...extra], { B, reach: lite ? 45 : 80, A: AX, C: CX, BU, BV, ST, wet: (x, z) => freeway.crosses(x, z, 1.5, 1.5, 0, 9) || isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon)), y0: (x, z) => seattleHillHeight(x, z, B), green: [0x6f8f58, 0x48693d, 0x2f4029].map((h) => new THREE.Color(h)), into: { pos, uv, col, idx } });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    // Facade tile: five storeys of eight bays a repeat (6 x 3.2 u), sashes in frames with sills under them, a plain roof texel at (0.5, 0.03)
    const TS = isMobile ? 256 : 512, cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const g2 = cv.getContext('2d'), q2 = TS / 512, r2 = (c, x, y, w, h) => { g2.fillStyle = c; g2.fillRect(x * q2, y * q2, w * q2, h * q2); };
    r2('#ece8e0', 0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) r2(`rgba(90,80,70,${0.03 + rnd(y) * 0.05})`, 0, y, 512, 2);
    for (let r = 0; r < 5; r++) for (let b = 0; b < 8; b++) {
      const x = b * 64, y = r * 102.4, k2 = r * 8 + b, two = b % 4 !== 1, w = two ? 44 : 26, X = x + 32 - w / 2;
      r2('#c9c4ba', X - 4, y + 12, w + 8, 6); r2('#fbf9f4', X - 3, y + 17, w + 6, 58);
      const v = 66 + rnd(k2 * 7.3) * 34, n = two ? 2 : 1, pw = (w - 2 - (n - 1) * 3) / n;
      for (let i = 0; i < n; i++) { const px = X + 1 + i * (pw + 3); r2(`rgb(${v | 0},${(v + 10) | 0},${(v + 20) | 0})`, px, y + 20, pw, 52); r2(`rgba(196,214,228,.34)`, px, y + 20, pw, 14); if (rnd(k2 * 3.1 + i) < 0.4) r2('#d9d2c2', px, y + 20, pw, 10 + rnd(k2 + i * 5) * 26); r2('#efece4', px, y + 45, pw, 2.5); }
      r2('#ffffff', X - 6, y + 75, w + 12, 4); r2('rgba(70,62,56,.35)', X - 6, y + 79, w + 12, 3);
    }
    r2('#ffffff', 192, 493, 128, 19);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true }));
    mesh.frustumCulled = false;
    mesh.userData.backdrop = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
  }

  // ---- the hills past the bounds (seattle-design: Queen Anne, Capitol / First / Beacon Hill, Magnolia,
  // West Seattle), one unlit mesh to the shore; the surround boxes stand on them (seattleHillHeight).
  // Tagged as outer ground for the look layer (unlit shading, no painted windows on the slopes)
  {
    const hills = createSeattleHills(B, L.surround?.water || [], { lite });
    hills.userData.backdrop = false; hills.userData.outerGround = true;
    scene.add(hills);
  }

  // ---- the horizon: Mount Rainier to the south-south-east, the Olympics across the Sound, the Cascades ----
  // (horizon.js; each at about 1.6x its true angular height)
  scene.add(horizonMesh('seattle_horizon', [
    // Rainier (4,392 m, ~88 km): a broad snow cone, Little Tahoma on its left flank, the foothills round it
    { from: 124, to: 178, base: 9, rough: 0.28, clear: 0.56, ends: 12, snow: 50, cone: { at: 150, h: 112, half: 13.5, flat: 0.1 }, peaks: [[136, 20, 9], [145.4, 60, 1.6], [165, 22, 10]] },
    // the Olympics (~2,400 m, 60-90 km)
    { from: 236, to: 336, base: 34, rough: 0.5, clear: 0.46, ends: 14, snow: 58, peaks: [[256, 50, 9], [268, 64, 9], [279, 74, 8], [289, 62, 8], [300, 68, 9], [312, 54, 10], [323, 44, 9]] },
    // the Cascades (~1,800 m, 80 km)
    { from: 12, to: 124, base: 24, rough: 0.46, clear: 0.36, ends: 14, snow: 42, peaks: [[38, 36, 9], [56, 42, 10], [74, 38, 9], [92, 44, 11], [108, 34, 9]] },
  ], { rock: 0x5e6a78, forest: 0x3f5146, az: SEATTLE_LOOK.az }));

  // ---- outer ground: the street grid under the surround (horizon.js) ----
  scene.add(outerGround({ rects: [[RX0, B.minX, RZ0, RZ1], [B.maxX, RX1, RZ0, RZ1], [B.minX, B.maxX, RZ0, B.minZ], [B.minX, B.maxX, B.maxZ, RZ1]], toU, toV, BU, BV, ST, lawn: '#4f6b3c' }));

  // ---- play-area barrier ----
  const barrier = LK.playLimit(scene, B);

  animators.push(K.makePigeonFlock(scene));
  instance();
  i5?.cuts.open(scene);
  K.mergeStaticMeshes(scene);

  // The Market's street, and the people of the town (seattleStreetLife.js, townPeople.js)
  if (glb) {
    const houses = wallsOf(buildings), piers = parkZones().filter((z) => z.y > 0.3).flatMap((z) => Object.values(z.ground).flat().map((P) => [z.y + 0.045, P])); people.walls = (x, z) => houses(x, z) || isWater(x, z); people.ground = (x, z) => piers.find(([, P]) => within(x, z, P))?.[0] ?? 0.045; const beds = new Beds(lite), clear = (x, z) => !isWater(x, z) && !onRing(x, z) && !inRingBox(x, z, 1, 1) && !dug?.has(x, z) && !i5?.has(x, z);
    if (kerbAt) stats.signs = hangSigns({ scene, world, lite, animators, edgeAt: kerbAt, walls: people.walls, houseAt: wallsOf(buildings, true), ok: clear, free: (x, z) => clear(x, z) && !streets?.on(x, z) && !people.walls(x, z), people,
      park: (x, z, ry, only) => { const c = K.makeParkedCar(x, z, ry, only); if (c) scene.add(c); return !!c; } });
    layMarket({ beds, addBatch, ribbon, lite, ok: clear }); beds.build(scene, world, 'market street');
    stats.people = peopleTown({ people, zones: parkZones(), roads, lite, lean, edgeAt: kerbAt, buildings, seats: stats.fronts?.seats, free: (x, z) => clear(x, z) && !streets?.on(x, z, 0.1) && !people.walls(x, z) }); { const a = new Skin(lite); bicycle(a); people.bike = a.build().children[0]; } if (stats.fronts) delete stats.fronts.seats; people.build(scene);
    // Gulls on the lamps and timbers of the piers, dogs in their parks, steam from the mains (seattleAir.js)
    if (!lite) {
      const spots = parkZones().filter((z) => /waterfront|pier|greenway|sculpture|lake_union/.test(z.name)).flatMap((z) => [...(z.things['lamp:mast'] || []).map(([x, q]) => [x, (z.y || 0) + 2.33, q]), ...(z.things.timber || []).map(([x, q]) => [x, (z.y || 0) + 0.19, q])]).filter(([x, , q]) => clear(x, q));
      stats.air = { gulls: gulls({ scene, world, animators, lite, spots }), dogs: dogs({ scene, world, animators, lite, parks: [[-33.9, -129.6, 2.6, 5], [21.2, -242.6, 4, 6], [39.4, -160.8, 2.6, 5], [202.6, -130.5, 2.4, 4], [147.9, -236, 3, 4], [-110, -300, 6, 4]], walk: (x, z) => clear(x, z) && !streets?.on(x, z, 0.2) && !houses(x, z) }),
        steam: steam({ scene, world, animators, lids: net.nodes.filter((n) => n.edges.length > 2 && n.x > 40 && n.x < 172 && n.z > -60 && n.z < 150 && clear(n.x, n.z)).filter((n, i, l) => i % Math.ceil(l.length / 14) === 0).map((n) => [n.x + 1.3, n.z + 0.9]) }) };
    }
    animators.push(people); world.people = people; { const prev = world.crowdHit; world.crowdHit = (x, z, r2) => people.hit(x, z, r2) + (prev ? prev(x, z, r2) : 0); } // (the ring has its own audience)
  }

  // Pedestrians: on land inside the bounds, spawned on sidewalks
  const sidewalkPoint = () => {
    for (let k = 0; k < 20; k++) {
      let r = Math.random() * net.total, ei = 0;
      while (ei < net.edges.length - 1 && r > net.edges[ei].len) { r -= net.edges[ei].len; ei++; }
      const e = net.edges[ei];
      if (!e) break;
      const off = (Math.random() < 0.5 ? 1 : -1) * (e.laneOff * 2 + 0.4);
      const x = net.nodes[e.a].x + e.dx * r - e.dz * off, z = net.nodes[e.a].z + e.dz * r + e.dx * off;
      if (!isWater(x, z) && !onRing(x, z) && x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ) return [x, z];
    }
    return [L.spawn.x, L.spawn.z];
  };
  const track = new Set(); // (nobody strolls along the railway by the shore: across it where a street or a path is, no more)
  for (const P of [...(L.rails?.paths.north || []), ...(L.rails?.paths.main1 || [])]) for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.4)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (!onRoad(x, z, 1.2)) track.add(Math.round(x) * 4096 + Math.round(z)); } }
  K.setPedCfg({ blocked: (x, z) => isWater(x, z) || onRing(x, z) || track.has(Math.round(x) * 4096 + Math.round(z)), bounds: B, spawn: sidewalkPoint });
  if (world.people?.group) world.pedShare = 0.45; // (the town has people of its own; each of the walkers is a draw)

  return {
    buildings, grid, bodiesIM, cityAnimators: animators,
    cityRadius: Math.max(B.maxX - B.minX, B.maxZ - B.minZ) / 2,
    level: 'seattle', bounds: { ...B }, center: { x: cxB, z: czB },
    spawn: { ...L.spawn }, isWater, barrier, landPoint: sidewalkPoint,
    mapWater: L.water.map((w) => ({ kind: w.kind, polygon: w.polygon, holes: w.holes })),
    enemySpawns: L.enemySpawns, duelSpawns: L.duel, soldierSpawn: L.soldier, ringSite: L.ring,
  };
}
