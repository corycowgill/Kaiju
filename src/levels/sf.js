// San Francisco: downtown and the northern waterfront, from Oracle Park and the Caltrain depot north
// through SoMa, the Financial District, Union Square, Chinatown, Nob Hill and North Beach to Fisherman's
// Wharf, west to Van Ness and Civic Center, east into the Bay past the Embarcadero piers, built from
// assets/levels/sf_layout.json (Seattle's schema: game units, 0.2 u/m, +X east, +Z south, true north up;
// the two street grids either side of Market Street keep their real angles through each lot's rot).
// Follows seattle.js and shares Chicago's helpers, materials, water and ring (chicago.js LEVEL_KIT,
// chicago_water.js, chicago_arena.js at the layout's ring site); the San Francisco specifics are the
// landmark massing, the cable cars and the F-line streetcars on their real lines, the Bay with its
// ferries, the Bay Bridge's western span out to Yerba Buena Island, Alcatraz, and the surround (the
// hills to the west and south with Sutro Tower, the Golden Gate Bridge, Marin and the East Bay hills
// on the horizon). The ground is flat: the hills inside the play box are not modelled.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { sfGround, sfFacade, tickSfMaterials, createSfTrees, sfWater } from './sfMaterials.js';
import { createSfHills, sfHillHeight } from './sfLandscape.js';
import { configureChicagoWear } from './chicagoMaterials.js';
import { isMobile, Q_HIGH, GLB_CONTENT } from '../quality.js';
import { furnitureUPM, CAR_UPM } from '../scale.js';
import { parkCars } from './parkedCars.js';
import { cityLights } from './signals.js';
import { outskirtBlocks, outskirtTrees, treeClump } from './outskirts.js';
import { horizonMesh, outerGround } from './horizon.js';
import { settleLots, cellTaken, cellOffRoad, isNeedle } from './lots.js';
import { pierDecks, PIER_Y } from './piers.js';
import { raiseFreeways } from './freeway.js';
import { raiseLongBridge, cutAlongX } from './longBridge.js';
import { assetURL, mapFile, mapFilesAhead, PictureLoader } from '../assetCache.js';
import { splashPool } from './chicago_harbor.js';
import { bakeShoreField, makeWaterMaterial, waterUniforms, waterFX } from './chicago_water.js';
import { buildArena, arenaNoTree, setArenaSite } from './chicago_arena.js';
import { setLookLayerKey } from '../look.js';
import { SF_LOOK } from './sfLook.js';
import { SF_BASE, SF_LANDMARK_GLBS, SF_GENERIC_GLBS, SF_PROP_GLBS, SF_VEHICLE_GLBS, SF_KIT_GLBS } from './sfManifest.js';
import { SF_HEROES, SF_HEROES_FAR } from './sf_heroes.js';
import { sfModel, smooth } from './sfPaint.js';
import { FAMOUS } from './sfFamous.js';
import { MARKET } from './sfMarket.js';
import { TOWERS } from './sfTowers.js';
import { OLDER } from './sfOlder.js';
import { CENTER } from './sfCenter.js';
import { PLACES } from './sfPlaces.js';
import { BALLPARK } from './sfBallpark.js';
import { ALCATRAZ } from './sfAlcatraz.js';
import { WHARF } from './sfWharf.js';
import { BLOCKS } from './sfBlocks.js';
import { THEATERS } from './sfTheaters.js';
import { WATERFRONT } from './sfWaterfront.js';
import { DOWNTOWN } from './sfDowntown.js';
import { CIVIC } from './sfCivic.js';
import { PIER39 } from './sfShore.js';
import { TownPeople, loadTownPeople, wallsOf } from './townPeople.js';
import { peopleTown } from './sfPeople.js';
import { loadParks, clearForParks, buildSfParks, Trample } from './sfParks.js';
import { SOUTH_PARK } from './sfGardens.js';
import { sfTown } from './sfFronts.js';
import { sfFleet } from './sfVehicles.js';
import { alignWaterfront, joinNet, stopMarks, medians, mendWays, openWays, lookOfRoads, slantedLots, reserveRuns, reservePalms, roadFinder, keepClear, offReserve, builtOut, crossings, stopSigns } from './sfStreets.js';
import { layTransit, runTransit } from './sfTransit.js';
import { dressQuarters } from './sfQuarters.js';
import { sfLife } from './sfLife.js';
import { clearYard, inYard } from './sfStation.js';
import { setTown } from '../roofKit.js';
const _TINT = { get() { return _stoneOf(this.glbUrl || this._pick); } };

// Real San Francisco buildings from public data (tools/chicago_buildings/, KAIJU_CITY=sf): each
// replaces the layout's kit blocks in `replaces` with its own model, in world axes at exact
// scale, as Chicago's (chicago.js). Desktop only unless the spec says otherwise: a draw call each.
const _HEROES = SF_HEROES.filter((h) => !(isMobile && h.desktopOnly) && !isNeedle(h));
for (const h of _HEROES) SF_LANDMARK_GLBS.push({ id: h.id, file: h.file, trueHeightM: h.trueHeightM, exact: true, atOrigin: true, lod1: false, ready: true, far: h.far, stone: parseInt(h.stone || 'a9a397', 16) });
// The landmarks that are drawn in code (id: { draw(paint), rotY, y0, stone }), and the models that are still needed beside them
const OWN = { ...FAMOUS, ...MARKET, ...TOWERS, ...OLDER, ...CENTER, ...BALLPARK, ...ALCATRAZ, ...WHARF, ...BLOCKS, ...THEATERS, ...WATERFRONT, ...DOWNTOWN, ...CIVIC, ...PIER39, ...PLACES }, LM_GLBS = SF_LANDMARK_GLBS.filter((g) => !(g.ids || [g.id]).every((id) => OWN[id])), _ownModels = new Map();

// The cartographer's layout (the integrator's placeholder before it: sf_layout_placeholder.json,
// devtools/sf/integrator/make_placeholder.mjs)
const LAYOUT_URL = './assets/levels/sf_layout.json';
// The cartographer's tree survey ([x, z, kind, osm]; layout meta.trees: false when there is none)
const TREES_URL = './assets/levels/sf_trees.json';
// Where the traffic lights are, from the survey (tools/build_chicago_signals.py): { signals: [[x, z], ...] }
const SIGNALS_URL = './assets/levels/sf_signals.json';
const PARKS_URL = './assets/levels/sf_parks.json'; // (tools/build_sf_parks.py)
const STREETS_URL = './assets/levels/sf_streets.json'; // (tools/build_sf_streets.py: one-way streets, lanes, rails, wires, shops, street furniture)
// The city past the bounds from the footprint data (boxes, the bay and the lakes over the fetch area: cartographer)
const SURROUND_URL = './assets/levels/sf_surround.json';
// Dressing detail: the cable-car and streetcar lines, the ferry routes, the Bay Bridge, Alcatraz (cartographer)
const DETAIL_URL = './assets/levels/sf_detail.json';
/** The Title Match belt on San Francisco (mat, banners, HUD). */
export const SF_TITLE = 'SAN FRANCISCO HEAVYWEIGHT CHAMPIONSHIP';

// Gameplay minimum street widths (u): San Francisco's real streets are narrow, and the shared
// 7 / 4.5 trims more of its blocks than NYC's. TRIAL (lead's decision pending): null keeps the
// shared minimums; { minMajor, minMinor } passes San Francisco's own to normalizeLayout
const STREET_MIN = { minMajor: 6, minMinor: 4 };
// Broadway at the tunnel's east end: the tunnel's own lanes in the middle, one lane up each side of the two houses that stand on
// top of it. At the widths of the other streets all three ran on under the houses' walls, the yellow line into a front door:
// { road: [[width, points], ...] }, and the mouth itself (built with the freeways below)
const BROADWAY = {
  road_659: [[4, [[-110.3, -97.1], [-115, -94.75], [-119.3, -93.87]]]],
  road_284: [[1.9, [[-111.9, -97.6], [-114.5, -98.2], [-120.6, -97.4], [-128.9, -96.1], [-130.8, -94.8]]]],
  road_114: [[2, [[-129.9, -89], [-128.2, -88.7], [-118.6, -90.2], [-114.6, -91.1], [-107.2, -94.3], [-106.8, -94.7]]]],
  road_115: [[2.2, [[-130.8, -94.8], [-132.6, -95], [-146, -92.9], [-152.1, -91.4]]], [0, [[-152.1, -91.4], [-153.5, -90.7], [-158.2, -90], [-159.6, -89.4]]]],
  road_395: [[2, [[-129.9, -89], [-132.5, -88], [-143.8, -86.2]]]],
};
const TUNNEL_ENDS = new Set(['road_659', 'road_288']);
const TUNNEL_MOUTH = { x: -119.35, z: -93.87, ry: 1.732 };
/** A road tunnel's mouth into m: a headwall with two bores, and the low walls that part its lanes from those beside them.
 *  (x, z): the middle of the wall's back; it looks along local +Z. */
function tunnelMouth(m, wall, dark, { x, z, ry }) {
  const W = 4.6, H = 1.75, D = 0.5, c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const box = (mat, w, h, d, u, y, v) => { const [X, Z] = at(u, v); m.box(mat, w, h, d, X, y, Z, ry); };
  const face = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]].map((p) => new THREE.Vector2(...p)));
  for (const u of [-1.02, 1.02]) { const p = new THREE.Path(); p.moveTo(u - 0.8, 0.001); p.lineTo(u + 0.8, 0.001); p.lineTo(u + 0.8, 0.6); p.absarc(u, 0.6, 0.8, 0, Math.PI, false); p.lineTo(u - 0.8, 0.001); face.holes.push(p); }
  m.add(wall, new THREE.ShapeGeometry(face, 10), ...(([X, Z]) => [X, 0, Z])(at(0, D)), ry);
  box(wall, W, H, 0.08, 0, 0, 0.04); box(dark, W - 0.1, 1.5, 0.04, 0, 0.02, 0.12);
  for (const sd of [-1, 1]) {
    box(wall, 0.12, H, D - 0.02, sd * (W / 2 - 0.06), 0, D / 2);
    box(wall, 0.2, 0.62, 2.4, sd * (W / 2 - 0.1), 0, D + 1.2); box(wall, 0.2, 0.36, 2.4, sd * (W / 2 - 0.1), 0, D + 3.6);
  }
  box(wall, W + 0.2, 0.16, D + 0.16, 0, H, D / 2 + 0.04);
}
/** The lot, at its own angle, of a model that is drawn to the map's axes (sf_heroes.js: its w x d is the box round it, which in the
 *  slanting streets holds twice the ground, and half a park). From the footprints it takes the place of; null: the box will do. */
function turnedLot(list, h) {
  const big = list.filter((o) => o.footprint?.length > 2).sort((a, b) => b.w * b.d - a.w * a.d)[0];
  if (!big) return null;
  const r = big.rot || 0, c = Math.cos(r), s = Math.sin(r); let w = 0, d = 0;
  for (const o of list) for (const [x, z] of o.footprint || []) { const dx = x - h.x, dz = z - h.z; w = Math.max(w, Math.abs(dx * c - dz * s)); d = Math.max(d, Math.abs(dx * s + dz * c)); }
  return w > 0.5 && d > 0.5 && w * d * 4 < h.w * h.d * 0.86 ? { w: w * 2, d: d * 2, rotY: r } : null;
}
let _layout = null;
/** Fetch the layout once (revalidated, so an updated JSON is picked up). */
export async function loadSfLayout() {
  if (_layout) return _layout;
  mapFilesAhead(LAYOUT_URL, STREETS_URL, TREES_URL, SURROUND_URL, DETAIL_URL, SIGNALS_URL, PARKS_URL);
  const r = await mapFile(LAYOUT_URL);
  if (!r.ok) throw new Error(`sf layout: HTTP ${r.status}`);
  const raw = await r.json();
  let town = null;
  try { const s = await mapFile(STREETS_URL); if (s.ok) town = await s.json(); } catch (e) { /* bare streets */ }
  if (town) { alignWaterfront(raw, town); if (town.track.rail?.length) clearYard(raw); slantedLots(raw, town); }
  // (First and Fremont Streets run through under the Transit Center at the level of the street: the map calls that a tunnel)
  // (the station of 2022 and the mission beside it are one house on the map: the station is drawn by hand, sfPlaces.js)
  { const b = raw.buildings.find((o) => o.id === 'b1440'); if (b) Object.assign(b, { footprint: [[-69, -32.3], [-68.4, -28.4], [-63.2, -29.2], [-63.8, -33.1]], cx: -66.1, cz: -30.75, w: 5.3, d: 3.95, aabb: [-69, -33.1, -63.2, -28.4] }); }
  for (const r of raw.roads || []) if (r.tunnel && /^(1st|Fremont) Street$/.test(r.name || '')) r.tunnel = false;
  // (the Broadway and Stockton tunnels, and the bus ramps under the Transit Center, are below the street: not drawn. Broadway's
  // ran on as an avenue through the blocks above it, into the front of a hospital; the streets up there are roads of their own)
  const under = new Set((raw.roads || []).filter((r) => r.tunnel).map((r) => r.id));
  raw.roads = (raw.roads || []).filter((r) => !under.has(r.id) && r.id !== SOUTH_PARK.road); // (South Park's lane is drawn by hand, sfGardens.js, narrower than a street: the houses round it are not cut back from one)
  // (nor do cars drive up to a tunnel's mouth, to turn round in front of it)
  if (raw.roadGraph) raw.roadGraph.edges = raw.roadGraph.edges.filter((e) => !under.has(e.road) && !TUNNEL_ENDS.has(e.road));
  raw.roads = raw.roads.flatMap((r) => (BROADWAY[r.id] ? BROADWAY[r.id].map(([, points], i) => ({ ...r, id: i ? r.id + ':' + i : r.id, points })) : [r]));
  // (and those of them that the map has no landmark for: site: { name, x, z, rot, w, d, h, gone: the blocks and landmarks they take the place of })
  const mine = Object.entries(OWN).filter(([, o]) => o.site && !(isMobile && o.site.desk));
  if (_HEROES.length) {
    const gone = new Set(_HEROES.flatMap((h) => h.replaces));
    for (const h of _HEROES) h.lot = turnedLot(raw.buildings.filter((o) => h.replaces.includes(o.id)), h);
    raw.buildings = raw.buildings.filter((o) => !gone.has(o.id));
    raw.landmarks = [...raw.landmarks, ..._HEROES.map((h) => ({ id: h.id, name: h.name, x: h.x, z: h.z, rot: 0, w: h.w, d: h.d, height: h.height, heightMetres: h.heightMetres, kind: 'building' }))];
  }
  if (mine.length) {
    const gone = new Set(mine.flatMap(([, o]) => o.site.gone || []));
    raw.buildings = raw.buildings.filter((o) => !gone.has(o.id));
    raw.landmarks = [...raw.landmarks.filter((o) => !gone.has(o.id)).map((o) => (OWN[o.id]?.size ? { ...o, w: OWN[o.id].size[0], d: OWN[o.id].size[1] } : o)), ...mine.map(([id, { site: q }]) => ({ id, name: q.name, x: q.x, z: q.z, rot: q.rot || 0, w: q.w, d: q.d, height: q.h, heightMetres: q.h * 5, kind: 'building' }))];
  }
  // (least: the map's sheds, flues and slivers of lots. A block of flats squeezed onto one stood there as a doll's house)
  _layout = LK.normalizeLayout(raw, { ...STREET_MIN, least: { side: 1.6, h: 1.1 } });
  for (const r of _layout.roads) { const [id, i] = r.id.split(':'), w = BROADWAY[id]?.[+i || 0][0]; if (w) r.width = w; if (id === 'road_659') r.noZebra = true; }
  { const layer = new Map(raw.roads.map((r) => [r.id, +r.layer || 1])); for (const r of _layout.roads) if (r.expressway) r.layer = layer.get(r.id); }
  _layout.town = town; if (town) lookOfRoads(_layout, town);
  const pt = (p) => (p ? { x: +p.x, z: +p.z, rot: p.rot !== undefined ? +p.rot : undefined } : null);
  // Layout extras (DC's): the ring site, VS spawns, the Lone Soldier start, wave entry points
  // (ring east / west: runway and west screens pulled in, u; gate: false drops the entrance gateway)
  _layout.ring = raw.ring ? { ...pt(raw.ring), east: +raw.ring.east || 0, west: +raw.ring.west || 0, gate: raw.ring.gate, place: raw.ring.place || null } : null;
  _layout.duel = raw.duel ? { a: pt(raw.duel.a), b: pt(raw.duel.b) } : null;
  _layout.soldier = pt(raw.soldier);
  // (the outer ground's street texture follows downtown's grid: meta.gridRotationDeg, degrees clockwise of north)
  _layout.gridRotationDeg = raw.meta?.gridRotationDeg ?? 0;
  _layout.onPier = new Set((raw.buildings || []).filter((o) => o.onPier).map((o) => o.id));
  // (what normalizeLayout leaves out: a landmark's front and whether it stands on a pier or afloat)
  const rawLm = new Map((raw.landmarks || []).map((l) => [l.id, l]));
  for (const lm of _layout.landmarks) {
    const r = rawLm.get(lm.id) || {};
    lm.frontDir = Array.isArray(r.frontDir) ? [+r.frontDir[0], +r.frontDir[1]] : null;
    lm.onPier = !!r.onPier; lm.onWater = !!r.onWater;
    lm.lot = _HEROES.find((h) => h.id === lm.id)?.lot || null;
  }
  // (what stands in a landmark, or whole in another lot, is not built: lots.js)
  const oneOff = new Set(_HEROES.map((h) => h.id));
  // (a one-off's own box lies square to the map, twice its size where the streets run aslant: south of Market Street its empty corners took the neighbours away)
  _layout.buildings = settleLots({ ..._layout, landmarks: _layout.landmarks.map((lm) => (lm.lot ? { ...lm, ...lm.lot } : lm)) }, { made: (lm) => !oneOff.has(lm.id), keep: (o) => o.podiumOf });
  _layout.approaches = (raw.approaches || []).map((p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.z]));
  // Optional: the parks are scattered procedurally without it (meta.trees
  // false: no survey, no fetch and no 404)
  if (raw.meta?.trees !== false) {
    try {
      const tr = await mapFile(TREES_URL);
      if (tr.ok) _layout.trees = (await tr.json()).trees || null;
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
  try {
    const sg = await mapFile(SIGNALS_URL);
    if (sg.ok) _layout.signals = (await sg.json()).signals;
  } catch (e) { /* no traffic lights */ }
  [_layout.survey] = await Promise.all([loadParks(PARKS_URL), GLB_CONTENT ? loadTownPeople() : null]); // (a phone on LOW draws none of them: not fetched there)
  if (_layout.survey) clearForParks(_layout, _layout.survey);
  return _layout;
}

// --------------- GLB assets (sfManifest.js) ---------------
const _ok = (g) => g.ready && !(isMobile && g.desktopOnly);
const _landmarkGLB = (id) => SF_LANDMARK_GLBS.find((g) => g.ready && (g.ids ? g.ids.includes(id) : g.id === id));
const _kit = (id) => (SF_KIT_GLBS[id]?.ready ? SF_BASE + SF_KIT_GLBS[id].file : null);
// Until San Francisco's own block kit is ready: Chicago's whole generic kit (glass
// towers downtown, brick and masonry elsewhere)
function _kitDefs() {
  const own = SF_GENERIC_GLBS.filter(_ok).map((g) => ({ ...g, url: SF_BASE + g.file }));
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
// kit styles that suit it (sf-design's `style` field); a lot keeps the
// whole bucket when none of them is in it
const STYLE_OK = {
  // (a kit piece's first style word is its family: sf_victorian_* 'victorian lowrise', sf_brick_d 'brick apartment midrise')
  victorian: /^victorian/, brick: /^brick/, warehouse: /^warehouse|^brick lowrise warehouse/, lowrise: /^lowrise/,
  midrise: /^midrise|^brick masonry|^warehouse midrise|^apartment midrise brick/, apartment: /^apartment|^brick apartment/,
  glassslab: /^glassslab/, glasstower: /^glasstower/,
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
  return _styled(near._alonggth ? near : all.filter((g) => off(g) <= best + 0.15), style);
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
// The stone a fallen building's debris and rubble take (city.js tints a
// level kit's chunks with it): a manifest entry's `stone` (0xRRGGBB) when
// given, else by the model's name
const STONE = { wood: 0xd8cdb8, terra: 0xe2dccc, brick: 0x8a4a3a, concrete: 0xa9a397, glass: 0x8f9aa4, granite: 0x9a948c, steel: 0xc8ccd0 };
function _stoneOf(file) { // (asked at every collapse: found once per file)
  let stone = _stones.get(file);
  if (stone === undefined) _stones.set(file, (stone = _findStone(file)));
  return stone;
}
const _stones = new Map();
function _findStone(file) {
  const all = [...LM_GLBS, ...SF_GENERIC_GLBS, ...Object.values(SF_KIT_GLBS)];
  const def = all.find((g) => g.file === file || SF_BASE + g.file === file);
  if (def && def.stone != null) return def.stone;
  const f = String(file);
  return /brick|ghirardelli|warehouse|cable_car_barn|oracle|old_st_marys|sfmoma|jewish/.test(f) ? STONE.brick
    : /victorian|wood|pier_39/.test(f) ? STONE.wood
    : /transamerica|coit|terra|russ|pacbell|shell|hobart|peter_and_paul|phelan/.test(f) ? STONE.terra
    : /bridge|sutro|dewey|cupid|wheel/.test(f) ? STONE.steel
    : /glass|curtain|tower|salesforce|fremont|millennium|rincon|california|mission|market|infinity|lumina|marriott|regis|seasons/.test(f) ? STONE.glass
    : /concrete|embarcadero|hyatt|hilton|stadium|pier|garage|federal|plaza|transit/.test(f) ? STONE.concrete : STONE.granite;
}
// Compass words (and the 45-degree ones: SoMa's grid runs north-east / south-east) as (x, z) unit vectors
const DIR8 = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], northeast: [0.707, -0.707], northwest: [-0.707, -0.707], southeast: [0.707, 0.707], southwest: [-0.707, 0.707] };
/** rot + k * 90 deg whose local +Z (sin r, cos r) points closest to `face` (a compass word or an [x, z] vector). */
function _faceRot(rot, face) {
  const d = Array.isArray(face) ? face : DIR8[face];
  if (!d) return rot;
  let best = rot, bd = -2;
  for (let k = 0; k < 4; k++) {
    const r = rot + k * Math.PI / 2, dot = Math.sin(r) * d[0] + Math.cos(r) * d[1];
    if (dot > bd + 1e-6) { bd = dot; best = r; }
  }
  return best;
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

/** Building GLB urls the San Francisco level loads. */
export function sfBuildingGLBs() {
  return [...new Set([
    ...LM_GLBS.filter((g) => g.ready).map((g) => SF_BASE + g.file),
    ...Object.keys(SF_KIT_GLBS).filter((id) => id !== 'yerba_buena_island' && !(isMobile && SF_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean), // (the island is the landscape's own: below, the surround)
    ..._kitDefs().map((g) => g.url),
  ])];
}
/** GLB urls with a <name>_lod1.glb twin on disk. */
export function sfLod1GLBs() {
  return [...LM_GLBS.filter((g) => g.ready && g.lod1 !== false).map((g) => SF_BASE + g.file),
    ...Object.keys(SF_KIT_GLBS).filter((id) => SF_KIT_GLBS[id].lod1 !== false).map(_kit).filter(Boolean),
    ...SF_GENERIC_GLBS.filter((g) => _ok(g) && g.lod1 !== false).map((g) => SF_BASE + g.file),
    ...SF_PROP_GLBS.filter((p) => p.ready && p.lod1 !== false).map((p) => SF_BASE + p.file),
    ...SF_VEHICLE_GLBS.filter((v) => v.ready && v.lod1 !== false).map((v) => v.url)];
}
/** San Francisco-only street props as [{ name, url }]. */
export function sfPropGLBs() {
  return SF_PROP_GLBS.filter((p) => p.ready).map((p) => ({ name: p.name, url: SF_BASE + p.file }));
}
/** San Francisco-only vehicle defs for loadCarTemplates. */
export function sfVehicleGLBs() {
  return [...SF_VEHICLE_GLBS.filter((v) => v.ready).map((v) => ({ ...v, levels: ['sf'] })), ...sfFleet()];
}

// --------------- materials ---------------
const FALLBACK_TEX = 'seattle_fallback_'; // (the shared tiling fallback facades)
let _D = null;
/** San Francisco's own massing surfaces on top of the shared (Chicago) set. */
function sfMats(M) {
  if (_D) return _D;
  const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  _D = {
    limestone: std(0xd2c6ae, 0.85), limeShade: std(0xb8ab94, 0.88), brick: std(0x9a6a52, 0.9), granite: std(0x8f8a82, 0.8),
    glass: std(0x3e5366, 0.3, 0.1), glassLight: std(0x8ea4b6, 0.32, 0.1), steel: std(0xb6bcc2, 0.35, 0.1),
    steelDark: std(0x37403c, 0.6, 0.2), // (rails)
    quay: std(0x6d6a63, 0.95), // (the skirts of the piers, the sea wall: concrete)
    gold: std(0xc8a040, 0.5, 0.2), // (City Hall's gilding)
    ferryBlue: std(0x2a5a8c, 0.6), // (the Bay ferries' band)
    copper: std(0x6c9c86, 0.7), roofDark: std(0x4a4c50, 0.85), slate: std(0x5c6066, 0.8),
    gravel: sfGround(new THREE.MeshStandardMaterial(), 'gravel'),
  };
  // Tiling fallback facades for the procedural massing (FALLBACK_TEX:
  // the shared seattle_fallback_* maps): glass curtain wall, stone, brick;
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
  pyramid(h, w, d, M, D) {
    // The Transamerica Pyramid: the white tapering shaft on its crossed base truss, the two wings high up, the spire
    const m = new LK.Massing();
    const r = Math.min(w, d) / 2 * Math.SQRT2, shaft = h * 0.8, base = h * 0.06;
    m.cyl(D.limeShade, r * 0.94, r, base, 4, 0, 0, 0, Math.PI / 4);
    m.cyl(D.limestone, r * 0.1, r * 0.94, shaft - base, 4, 0, base, 0, Math.PI / 4);
    for (const s of [-1, 1]) m.box(D.limestone, w * 0.07, h * 0.36, d * 0.2, s * w * 0.2, h * 0.42);
    m.cyl(D.steel, r * 0.005, r * 0.1, h - shaft, 4, 0, shaft, 0, Math.PI / 4);
    return m.build();
  },
  obelisk(h, w, d, M, D) {
    // Salesforce Tower: a rounded square shaft tapering into the hollow crown
    const m = new LK.Massing();
    const r = Math.min(w, d) / 2;
    m.cyl(D.glassLight, r * 0.94, r, h * 0.55, 12);
    m.cyl(D.glassLight, r * 0.62, r * 0.94, h * 0.35, 12, 0, h * 0.55);
    m.cyl(D.steel, r * 0.5, r * 0.62, h * 0.1, 12, 0, h * 0.9);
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
  slab(h, w, d, M, D) {
    // Embarcadero Center: a thin stepped concrete slab on its podium
    const m = new LK.Massing();
    m.box(D.limeShade, w, h * 0.08, d);
    for (const [k, y0, y1] of [[1, 0.08, 0.7], [0.82, 0.7, 0.88], [0.6, 0.88, 1]]) m.box(D.limestone, w * 0.9 * k, h * (y1 - y0), d * 0.6, 0, h * y0);
    return m.build();
  },
  masonry(h, w, d, M, D, hm = h) {
    // A 1920s tower (the Russ, PacBell and Shell buildings, the Nob Hill hotels): a base, the shaft, stepped crown
    const m = new LK.Massing();
    const roof = Math.min(hm, h);
    m.box(D.limeShade, w, roof * 0.12, d);
    m.box(D.limestone, w * 0.94, roof * 0.6, d * 0.94, 0, roof * 0.12);
    m.box(D.limestone, w * 0.7, roof * 0.18, d * 0.7, 0, roof * 0.72);
    m.box(D.limeShade, w * 0.46, h - roof * 0.9, d * 0.46, 0, roof * 0.9);
    return m.build();
  },
  ferry(h, w, d, M, D, hm = h) {
    // The Ferry Building: the long arcaded hall and its clock tower in the middle of the front
    const m = new LK.Massing();
    const roof = Math.min(hm, h * 0.3), L = Math.max(w, d), T = Math.min(w, d), along = w >= d;
    m.box(D.limestone, along ? L : T, roof, along ? T : L);
    m.box(D.roofDark, along ? L * 0.96 : T * 0.4, roof * 0.2, along ? T * 0.4 : L * 0.96, 0, roof);
    const t = T * 0.2;
    m.box(D.limestone, t, h * 0.62, t, 0, 0);
    m.box(D.limeShade, t * 0.8, h * 0.2, t * 0.8, 0, h * 0.62);
    m.cyl(D.limestone, t * 0.12, t * 0.36, h * 0.18, 8, 0, h * 0.82);
    return m.build();
  },
  coit(h, w, d, M, D) {
    // Coit Tower: the fluted white shaft, the arcade and the open ring at the top, on its low base
    const m = new LK.Massing();
    const r = Math.min(w, d) * 0.2;
    m.box(D.limestone, w * 0.7, h * 0.1, d * 0.7);
    m.cyl(D.limestone, r * 0.86, r, h * 0.72, 16, 0, h * 0.1);
    m.cyl(D.limeShade, r * 0.9, r * 0.9, h * 0.1, 16, 0, h * 0.82);
    m.cyl(D.limestone, r * 0.72, r * 0.76, h * 0.08, 16, 0, h * 0.92);
    return m.build();
  },
  dome(h, w, d, M, D, hm = h) {
    // City Hall: the long granite block, the pedimented centre, the drum and the gilded dome
    const m = new LK.Massing();
    const roof = Math.min(hm, h * 0.34), r = Math.min(w, d) * 0.2;
    m.box(D.limestone, w, roof, d * 0.8);
    m.box(D.limeShade, w * 0.3, roof * 1.1, d, 0, 0);
    m.cyl(D.limestone, r, r, h * 0.26, 20, 0, roof);
    m.add(D.slate, new THREE.SphereGeometry(r * 0.96, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, roof + h * 0.26, 0, 0, 0, 0, 1, (h * 0.3) / (r * 0.96), 1);
    m.cyl(D.gold, r * 0.04, r * 0.18, h - roof - h * 0.56, 8, 0, roof + h * 0.56);
    return m.build();
  },
  church(h, w, d, M, D, hm = h) {
    // A twin-towered church (Grace Cathedral, Saints Peter and Paul): the nave and the two west towers
    const m = new LK.Massing();
    const nave = Math.min(hm, h * 0.5), t = Math.min(w, d) * 0.28;
    m.box(D.limestone, w * 0.8, nave, d);
    m.add(D.roofDark, new THREE.CylinderGeometry(w * 0.46, w * 0.46, d * 0.98, 3, 1), 0, nave, 0, 0, Math.PI / 2, 0, 1, 1, 0.5);
    for (const s of [-1, 1]) {
      m.box(D.limestone, t, h * 0.74, t, s * (w / 2 - t / 2), 0, d / 2 - t / 2);
      m.add(D.limeShade, new THREE.ConeGeometry(t * 0.6, h * 0.26, 4), s * (w / 2 - t / 2), h * 0.87, d / 2 - t / 2, Math.PI / 4);
    }
    return m.build();
  },
  shed(h, w, d, M, D) {
    // A pier shed: the arched bulkhead front and a long low hall with a shallow gabled roof
    const m = new LK.Massing();
    m.box(M.concrete, w, h * 0.75, d);
    m.add(D.roofDark, new THREE.CylinderGeometry(Math.min(w, d) * 0.6, Math.min(w, d) * 0.6, Math.max(w, d), 3, 1), 0, h * 0.75, 0, w >= d ? 0 : Math.PI / 2, 0, Math.PI / 2, 1, 0.4, 1);
    return m.build();
  },
  stadium(h, w, d, M, D) {
    // Oracle Park: the stands round three sides of the field, open to the cove
    const m = new LK.Massing();
    const t = Math.min(w, d) * 0.2;
    m.box(D.brick, w, h * 0.55, t, 0, 0, -(d / 2 - t / 2));
    for (const s of [-1, 1]) m.box(D.brick, t, h * (s < 0 ? 0.55 : 0.3), d - t, s * (w / 2 - t / 2), 0, t / 2);
    m.box(M.green, w - 2 * t, 0.12, d - t, 0, 0, t / 2);
    for (const s of [-1, 1]) m.cyl(D.steel, 0.12, 0.2, h, 5, s * w * 0.42, 0, -d * 0.42);
    return m.build();
  },
  ship(h, w, d, M, D) {
    // A moored ship (the Balclutha, the Liberty ship): the hull, a deckhouse and masts; long axis = the lot's long side
    const m = new LK.Massing();
    const L = Math.max(w, d), Bm = Math.min(w, d), ry = w >= d ? Math.PI / 2 : 0;
    m.box(D.steelDark, Bm * 0.8, h * 0.14, L, 0, 0, 0, ry);
    m.box(M.white, Bm * 0.5, h * 0.08, L * 0.3, 0, h * 0.14, 0, ry);
    for (const k of [-0.3, 0, 0.3]) m.cyl(M.bronze, 0.04, 0.08, h * 0.86, 5, ry ? k * L : 0, h * 0.14, ry ? 0 : k * L);
    return m.build();
  },
  gate(h, w, d, M, D) {
    // The Dragon Gate: stone piers, three green-tiled roofs
    const m = new LK.Massing();
    for (const s of [-1, 1]) m.box(D.granite, w * 0.12, h * 0.6, d * 0.6, s * w * 0.3);
    m.box(D.copper, w, h * 0.14, d, 0, h * 0.6);
    m.box(D.copper, w * 0.5, h * 0.14, d * 0.9, 0, h * 0.8);
    return m.build();
  },
  civic(h, w, d, M, D) {
    // A civic block (the Opera House, the library, the museums, the Old Mint)
    const m = new LK.Massing();
    m.box(D.granite, w, h * 0.12, d);
    m.box(D.limestone, w * 0.98, h * 0.76, d * 0.98, 0, h * 0.12);
    m.box(D.limeShade, w, h * 0.12, d, 0, h * 0.88);
    return m.build();
  },
  monument(h, w, d, M, D) {
    // A sculpture, fountain, column or sign: a plinth and a bronze piece
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.3, 1), d);
    m.cyl(M.bronze, Math.min(w, d) * 0.12, Math.min(w, d) * 0.16, h - Math.min(h * 0.3, 1), 8, 0, Math.min(h * 0.3, 1));
    return m.build();
  },
  block(h, w, d, M, D) {
    // Brick block (Ghirardelli Square, the car barn, Chinatown): a base, the body, a cornice
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h * 0.1, 1.2), d);
    m.box(D.brick, w * 0.98, h * 0.86, d * 0.98, 0, Math.min(h * 0.1, 1.2));
    m.box(D.limeShade, w, h * 0.04, d, 0, h * 0.96);
    return m.build();
  },
};
const BUILDER_ALIASES = [
  ['transamerica', 'pyramid'], ['salesforce_tower', 'obelisk'], ['embarcadero_center', 'slab'],
  ['russ_building', 'masonry'], ['pacbell', 'masonry'], ['shell_building', 'masonry'], ['hobart', 'masonry'], ['fairmont', 'masonry'], ['mark_hopkins', 'masonry'], ['st_francis', 'masonry'],
  ['ferry_building', 'ferry'], ['coit', 'coit'], ['city_hall', 'dome'], ['grace_cathedral', 'church'], ['peter_and_paul', 'church'], ['st_marys', 'church'],
  ['pier_45_ships', 'ship'], ['balclutha', 'ship'], ['pier', 'shed'], ['exploratorium', 'shed'], ['cruise_terminal', 'shed'], ['aquarium', 'shed'], ['caltrain', 'shed'], ['moscone', 'shed'], ['transit_center', 'shed'],
  ['oracle_park', 'stadium'], ['stadium', 'stadium'],
  ['dragon_gate', 'gate'], ['bridge', 'gate'],
  ['ghirardelli', 'block'], ['cable_car_barn', 'block'], ['sing_chong', 'block'], ['pagoda', 'block'], ['sentinel', 'block'], ['pacific_union', 'block'], ['jewish_museum', 'block'], ['sfmoma', 'block'],
  ['war_memorial', 'civic'], ['symphony', 'civic'], ['asian_art', 'civic'], ['library', 'civic'], ['auditorium', 'civic'], ['mint', 'civic'], ['flood', 'civic'], ['phelan', 'civic'], ['palace', 'civic'], ['westfield', 'civic'],
  ['cupids_span', 'monument'], ['fountain', 'monument'], ['monument', 'monument'], ['sign', 'monument'], ['statue', 'monument'],
];
/** The massing builder for a landmark: by id, else by its height (a tower above ~60 m). */
function _builderFor(id, h = 0) {
  const s = String(id || '').toLowerCase();
  for (const [k, b] of BUILDER_ALIASES) if (s.includes(k)) return BUILDERS[b];
  return h > 12 ? BUILDERS.glass : null;
}

// --------------- the builder ---------------
// The road off the Golden Gate: from the Fort Point arch round to the west and down past the edge of the map (where Doyle Drive
// ran on its own piers), short of the Aquatic Park cove; north, level into the headland. The bridge ended in the air at both ends. u: [x, z, deck height]
const GG_ROAD = [[[-340, -389, 13.4], [-341, -379, 13.2], [-345.5, -370, 12.7], [-353, -363, 11.8], [-365, -357, 10.6], [-383, -351, 8.6], [-422, -337, 4.2], [-466, -320, 0]], [[-340, -871, 13.4], [-340, -940, 13.4]]]
  .map((l) => ({ pts: l.map(([x, z]) => [x, z]), h: l.map((p) => p[2]), hw: 2.74 }));
const nearGGRoad = (x, z, r) => GG_ROAD.some((l) => LK.distToPolyline(x, z, l.pts) < r);
// Park lawns kept open of the tree scatter (and of the survey's trees)
const OPEN_LAWN = /fountain|lawn|meadow|mural|field|ballfield/i;
export function buildSf(scene, world, opts, K) {
  const L = _layout;
  if (!L) throw new Error('buildSf: layout not loaded (call loadLevelData first)');
  const M = LK.mats(), D = sfMats(M);
  const { ribbon, polygonGeom, quadAlong, pointInPoly, distToPolyline } = LK;
  const buildings = [];
  // (what the dressing placed, per kind: world.levelStats, read by the QA scripts)
  const stats = { trees: 0 };
  if (world) world.levelStats = stats;
  const grid = new K.BuildingGrid(60);
  const lite = !!opts.lite;
  const glb = opts.glb !== undefined ? !!opts.glb : !lite;
  K.setBuildingLite(lite);
  setLookLayerKey('sf', SF_LOOK.key, SF_LOOK.az); // (sf-design's light: sfLook.js)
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
  const makeParkTree = createSfTrees(K, lite, glb);
  K.onTemplatesReady((sc, get) => {
    for (const g of [..._kitDefs(), ...LM_GLBS.filter((d) => d.ready).map((d) => ({ ...d, url: SF_BASE + d.file }))]) {
      get(g.url)?.traverse((o) => {
        if (!o.isMesh) return;
        // A model's own pool surface (material 'water'): the layout's water stands there
        // (hidden on the material, which the placed instances share with the template)
        if (/^water$/i.test(o.material?.name || '')) { o.material.visible = false; return; }
        for (const m of [].concat(o.material)) sfFacade(m, g.file, !lite);
      });
    }
  });
  // (Pier 39's model has the sea lions' floats and the marina's fingers at the height of its deck, and the deck stands over the
  // water: the floats go down to it, the fingers under it. The marina is the map's own, beside it)
  K.onTemplatesReady((sc, get) => {
    const v = new THREE.Vector3(), inv = new THREE.Matrix4(), t = get(SF_BASE + 'pier_39.glb');
    t?.updateMatrixWorld(true);
    t?.traverse((o) => {
      const p = o.isMesh && o.geometry.attributes.position;
      if (!p) return;
      inv.copy(o.matrixWorld).invert();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (Math.abs(v.x) < 34.6 || v.y > 2.2) continue;
        v.y -= v.x > 0 ? 9 : 2.9; v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z);
      }
      p.needsUpdate = true;
    });
  });
  const surfaceWear = configureChicagoWear(null, L.paths, lite);
  if (world) world.chicagoSurfaceWear = surfaceWear;
  animators.push({ update(dt, time) { tickSfMaterials(time); } });
  const SW_TILE = K.TILE.SIDEWALK, ASPHALT_TILE = 2;
  // (an avenue: a road at the major minimum or wider)
  const MAJOR_W = (STREET_MIN?.minMajor ?? 7) - 0.1, SIDEWALK_W = 1.2, PS = 0.8;
  const ring = opts.mode === 'wrestling' && L.ring ? L.ring : null;
  // Landmarks that stand: a district or an area with no structure of its own
  // (Times Square, Bryant Park) is a name on the map, nothing is built there
  // (and a line or a moving thing the level animates itself: the cable cars, the ferries)
  const ANIMATED = /^(cable_car|streetcar|ferry_in_bay)$/;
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
  if (ring) setArenaSite({ x: ring.x, z: ring.z, title: SF_TITLE, place: ring.place || 'SOUTH OF MARKET', fountain: false, stands: ['n', 's'].filter(standsFree).join(''), east: ring.east || 0, west: ring.west || 0, gate: ring.gate ?? true, flag: 'sf',
    // (the fight camera settles south-west of the pair, looking north-east: the Financial District skyline behind them)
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

  // ---- ground ----
  const GROUND = Math.max(B.maxX - B.minX, B.maxZ - B.minZ) + 1000;
  {
    // (the lots behind and between the houses: old asphalt and concrete, a little paler than the streets; the pavers that lay here were three metres long)
    // (made lying down: the shader reads from the normal which way its picture goes)
    const g = new THREE.PlaneGeometry(GROUND, GROUND, 1, 1).rotateX(-Math.PI / 2), lots = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'asphalt');
    lots.color.setRGB(1.3, 1.26, 1.18); lots.name = 'SF lots'; const ground = new THREE.Mesh(g, lots);
    ground.position.set(cxB, 0, czB);
    ground.receiveShadow = true;
    ground.renderOrder = 1;
    ground.matrixAutoUpdate = false; ground.updateMatrix();
    scene.add(ground);
  }

  // ---- water: the Bay, McCovey Cove and Mission Creek, the fountains and pools ----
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
  // over the whole fetch area ({ name, polygon, holes }; else the Bay as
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
    sfWater(WU); // (sf-design's Sound colours)
    animators.push({ update(dt, time) { WU.uTime.value = time; } });
    waterSplash = splashPool(scene, lite ? 200 : 600, lite ? 12 : 32);
    animators.push(waterSplash);
    const wfx = waterFX(waterMat, field, waterSplash, lite);
    animators.push(wfx);
    if (world) world.water = wfx;
  }
  // San Francisco's own ground maps (sfMaterials.js): sidewalks, lawns, plazas, park paths
  const swMat = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pavement');
  const lawnMat = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'lawn');
  const grassMat = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'grass');
  const plazaMat = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'plaza');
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
    const r = { width: r0.width, points, net: r0.net };
    let run = [];
    for (const p of r.points) {
      if (inB(p)) run.push(p);
      else { if (run.length >= 2) netRoads.push({ width: r.width, points: run, net: r.net }); run = []; }
    }
    if (run.length >= 2) netRoads.push({ width: r.width, points: run, net: r.net });
  }
  const mainWay = /^(The Embarcadero|King Street)$/, runs = L.town ? reserveRuns(L.town, LK.roadIndex(roads.filter((r) => !L.town.waterfront.has(r.id) && !mainWay.test(r.name || '')), 0, 2), (x, z) => inRingBox(x, z, 3, 3) || !inB([x, z])) : [];
  // (a ramp without a name is joined at its ends only: it may pass over; and none cuts across the tracks where their bed is whole)
  const net = K.buildRoadNet(L.town ? mendWays(joinNet(offReserve(netRoads, L.town, runs), (a, b) => !a.net?.name || !b.net?.name)) : netRoads, 0.3); if (L.town) stats.shutWays = openWays(net, (x, z) => x < B.minX + 4 || x > B.maxX - 4 || z > B.maxZ - 4);
  let roadMat = null, streets = null, stopPosts = [];
  {
    const asphalt = roadMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    sfGround(asphalt, 'asphalt');
    // (streets.js: pavements, kerbs, carriageways and paint, the same for every city)
    // (the freeways stand on their piers: below, freeway.js)
    streets = LK.layStreets({ K, scene, roads, addBatch, swMat, asphalt, M, swTile: SW_TILE, sw: SIDEWALK_W, majorW: MAJOR_W, freeways: 'none' });
  }
  net.keepClear = true; K.setCarNet(net); if (L.town) keepClear(net, L.town); // (its crossings are kept clear in its own way: city.js Car._keepClear)
  stats.net = net; stats.reserveRuns = runs; stats.netEdges = net.edges.length; stats.netMajor = net.edges.filter((e) => e.laneOff * 4 >= MAJOR_W).length;

  // ---- parks: Union Square, Washington Square, Yerba Buena Gardens, Civic Center Plaza, the piers and plazas ----
  const onRoad = LK.roadIndex(roads, SIDEWALK_W, 2);
  const town = L.town ? sfTown(L.town, onRoad) : null;
  setTown('sf', town); stats.town = town;
  // (by the lot as it lies: the boxes round the slanting ones took five thousand trees)
  const lmLots = LMS.map((lm) => { const q = lm.lot || lm, r = q.rotY || 0; return { x: lm.x, z: lm.z, c: Math.cos(r), s: Math.sin(r), hw: q.w / 2 + 0.7, hd: q.d / 2 + 0.7, r: Math.hypot(q.w, q.d) / 2 + 1 }; });
  const noTree = ringPoly ? [ringPoly] : [];
  const onRing = (x, z) => !!ringPoly && pointInPoly(x, z, ringPoly);
  const onLandmark = (x, z) => lmLots.some((q) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx) < q.r && Math.abs(dz) < q.r && Math.abs(dx * q.c - dz * q.s) < q.hw && Math.abs(dx * q.s + dz * q.c) < q.hd; })
    || noTree.some((poly) => pointInPoly(x, z, poly));
  for (const q of L.paths) for (const pts of clipVenue(q.points, 0)) addBatch(ribbon(pts, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.04), D.gravel);
  const inBuilding = LK.lotIndex(L.buildings, 0.25); // (the survey's trees and the map's outlines do not agree everywhere: crowns came up through the roofs)
  const treeOK = (x, z, poly) => (!poly || pointInPoly(x, z, poly)) && !isWater(x, z) && !onRoad(x, z, 1.2) && !onLandmark(x, z) && !inBuilding(x, z);
  let trees = 0;
  // The surveyed trees, in order until the cap: the park trees and conifers,
  // then the street trees thinned evenly.
  // Instanced (draws by template, not by tree); phone LOW keeps the park.
  // (phones with GLB trees: 2000, the survey's park and evergreen trees first; the VS walk view sat over the 2M budget)
  const TREE_CAP = L.trees ? (!glb ? 1400 : lite ? 2000 : 7500) : lite ? 260 : 900;
  const tree = (x, z, s, kind) => { if (trees < TREE_CAP && !inWater(x, z) && !onQuay(x, z)) { scene.add(makeParkTree(x, z, s * PS, kind)); trees++; } };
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
    const toKerb = (t) => {
      if (t[2] !== 'street' && t[2] !== 'plane' && t[2] !== 'palm') return t;
      const [x, z] = t, list = segs.get(Math.floor(x / SC) + ':' + Math.floor(z / SC));
      if (!list) return t;
      let best = null, bd = Infinity;
      for (let j = 0; j < list.length; j += 2) {
        const r = list[j], i = list[j + 1], [ax, az] = r.points[i], [bx, bz] = r.points[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz), over = d - r.width / 2;
        if (over < 0.4 && over - 0.4 < bd) { bd = over - 0.4; best = [px, pz, d, r.width / 2 + 0.5, dx, dz]; }
      }
      if (!best) return t;
      const [px, pz, d, to, dx, dz] = best;
      // (a tree on the centre line: off to the side square to the road)
      const nx = d > 1e-3 ? (x - px) / d : -dz / Math.hypot(dx, dz), nz = d > 1e-3 ? (z - pz) / d : dx / Math.hypot(dx, dz);
      return [px + nx * to, pz + nz * to, t[2], t[3]];
    };
    if (L.town && !L.palms) { const q = reservePalms(L.town, L.trees); L.trees = q.rest; L.palms = q.palms; } // (the reserve's own: below, when its stops are known)
    L.trees = L.trees.map(toKerb); if (L.town) L.trees = L.trees.filter((t) => !inYard(t[0], t[1], 0.4)); // (none between the rails)
    const ok = ([x, z, kind]) => !isWater(x, z) && (kind === 'street' || kind === 'plane' || kind === 'palm' ? !carriage(x, z, 0.15) : !onRoad(x, z, 0.3)) && !onLandmark(x, z) && !inRingBox(x, z) && !meadows.some((q) => pointInPoly(x, z, q));
    const list = [];
    for (const kinds of [['park', 'evergreen'], ['plane'], ['street', null]]) {
      const tier = L.trees.filter((t) => kinds.includes(t[2]) || (kinds.includes(null) && !['park', 'evergreen', 'plane', 'street'].includes(t[2]))).filter(ok);
      const room = TREE_CAP - list.length;
      if (room <= 0) break;
      const step = tier.length > room ? tier.length / room : 1;
      for (let i = 0; i < tier.length && list.length < TREE_CAP; i += step) list.push(tier[Math.floor(i)]);
    }
    // (sfLandscape.js sizes each layout kind to its species' true height at s = 1)
    for (const [x, z, kind] of list) tree(x, z, 0.9 + Math.random() * 0.2, kind);
    stats.treesSurvey = L.trees.length; stats.treesOk = L.trees.filter(ok).length;
    // (why the rest were left out: the first test each fails)
    const why = { water: 0, road: 0, landmark: 0, ring: 0, lawn: 0 };
    for (const [x, z, kind] of L.trees) {
      if (isWater(x, z)) why.water++;
      else if (kind === 'street' || kind === 'plane' || kind === 'palm' ? carriage(x, z, 0.15) : onRoad(x, z, 0.3)) why.road++;
      else if (onLandmark(x, z)) why.landmark++;
      else if (inRingBox(x, z)) why.ring++;
      else if (meadows.some((q) => pointInPoly(x, z, q))) why.lawn++;
    }
    stats.treesDropped = why;
  }
  stats.trees = trees;
  // The waterfront piers (parks with surface 'pier'; piers.js): decks over the water under their sheds, ending at the
  // pavement of the shore road
  const pierPolys = L.parks.filter((p) => p.surface === 'pier').map((p) => p.polygon);
  // (a pier that the edge of the map cuts goes on past it as far as there is no water: Pier 30-32 ended in a piece of street)
  const beyond = L.parks.filter((p) => p.surface === 'pier').flatMap((p) => p.polygon.flatMap((a, i) => {
    const b = p.polygon[(i + 1) % p.polygon.length], z = (a[1] + b[1]) / 2;
    if (a[0] < B.maxX - 0.3 || b[0] < B.maxX - 0.3 || Math.abs(a[1] - b[1]) < 6) return [];
    let l = 0; while (l < 60 && !farWater.some((w) => pointInPoly(B.maxX + l + 1, z, w.polygon) && !w.holes.some((h) => pointInPoly(B.maxX + l + 1, z, h)))) l++;
    return l > 1 && l < 60 ? [{ surface: 'pier', polygon: [[B.maxX - 0.1, a[1]], [B.maxX - 0.1, b[1]], [B.maxX + l + 1.5, b[1]], [B.maxX + l + 1.5, a[1]]] }] : [];
  }));
  // (and the Municipal Pier, of which the map holds the round head only: the rest of it, back to the foot of Van Ness Avenue. OpenStreetMap contributors, ODbL)
  beyond.push({ surface: 'pier', polygon: [[-352.2, -394.1], [-355.8, -395.1], [-359.6, -395.3], [-363.7, -394.9], [-367.0, -394.1], [-371.0, -392.6], [-374.5, -390.8], [-377.6, -388.8], [-381.1, -385.8], [-384.3, -382.2], [-386.4, -379.3], [-388.5, -375.6], [-390.9, -370.4], [-392.3, -366.2], [-393.3, -361.3], [-393.7, -358.7], [-393.9, -353.0], [-393.6, -348.5], [-391.8, -336.4], [-388.0, -336.8], [-390.1, -349.8], [-390.2, -354.7], [-389.9, -359.3], [-389.1, -363.5], [-387.5, -369.0], [-385.0, -374.3], [-382.2, -378.9], [-378.5, -383.2], [-375.0, -386.1], [-370.4, -388.9], [-364.7, -390.9], [-360.3, -391.6], [-357.0, -391.4], [-356.2, -390.5], [-355.8, -388.5], [-355.1, -387.4], [-353.7, -386.5], [-352.2, -386.3]] });
  const piers = pierDecks({ parks: [...L.parks, ...beyond], roads: roads.filter((r) => !r.expressway), sw: SIDEWALK_W, tile: 1 / SW_TILE });
  let deckMat = null;
  if (piers) {
    // (sf-design's timber deck)
    deckMat = sfGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'pier');
    deckMat.userData.shared = true;
    addBatch(piers.deck, deckMat);
    addBatch(piers.wall, D.quay);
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
  // on the flat roofs (sf-design's sf_rooftop_mech when shipped);
  // true size. Off on phone LOW (the procedural tier).
  const MECH = glb && _kit('sf_rooftop_mech');
  const roofFor = (o, rnd) => {
    if (!MECH || o.h < 3 || o.h > 60 || Math.min(o.w, o.d) < 3) return null;
    const spot = () => [(rnd() - 0.5) * 0.66, (rnd() - 0.5) * 0.66];
    return rnd() < 0.55 ? [{ url: MECH, fx: spot()[0], fz: spot()[1], ry: Math.round(rnd() * 4) * Math.PI / 2, s: S }] : null;
  };
  const offRoad = cellOffRoad(L);
  const inLandmark = cellTaken(L, (lm) => !_HEROES.some((h) => h.id === lm.id));
  const placeBlock = (o) => {
    const color = LK.facadeColor();
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0));
    const aw = o.w * c + o.d * s, ad = o.w * s + o.d * c;
    if (inRingBox(o.x, o.z, aw / 2, ad / 2)) return; // the Title Match venue stands here
    if (o.x < B.minX || o.x > B.maxX || o.z < B.minZ || o.z > B.maxZ) return; // (a lot whose centre lies past the edge)
    // a split lot's cell out over the river (a lot's rect overhanging the bulkhead): left out
    if (o.cell && isWater(o.x, o.z) && !L.onPier.has(o.id) && !pierPolys.some((q) => pointInPoly(o.x, o.z, q))) return;
    // A kit piece made for this very footprint (sfManifest layoutIds)
    const own = Object.values(SF_KIT_GLBS).find((d) => d.ready && d.layoutIds && d.layoutIds.includes(o.id));
    if (own) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
      b.layoutId = o.id; b._skipBodyIM = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      b.debrisTint = _stoneOf(own.file);
      orient(b, o.w, o.d, o.rotY);
      K.queueGLB({ url: SF_BASE + own.file, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, stretch: 1.6, lot: lotOf(o.w, o.d, o.rotY), y0: deckUnder(o.x, o.z, o.w, o.d, o.rotY) });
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
    const pick = _pickGeneric(o.h, avoid, rnd, o.style) || url;
    const k = cx + ':' + cz;
    if (!picked.has(k)) picked.set(k, []);
    picked.get(k).push(pick);
    const fill = o.h < 18;
    // (read at the collapse: a fill row may have placed another kit piece than the pick)
    b._pick = pick; Object.defineProperty(b, 'debrisTint', _TINT);
    orient(b, o.w, o.d, o.rotY);
    K.queueGLB({ url: pick, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, pool: _sizedDefs(o.h, o.style).map((g) => g.url), stretch: 1.3, fill, lot: lotOf(o.w, o.d, o.rotY), y0: deckUnder(o.x, o.z, o.w, o.d, o.rotY), roof: roofFor(o, rnd) });
  };
  // (the map has a Bay Bridge pier down as a building 160 m tall, and it was built as an office block round the bridge's tower)
  const onBridge = (o) => { const b = L.detail?.bayBridge; return !!b && [...(b.towers || []), b.centreAnchorage].some((t) => t && Math.hypot(o.x - t.x, o.z - t.z) < 9); };
  for (const o of L.buildings) if (!(lite && o.phoneSkip) && !onBridge(o) && !(/^fill_/.test(o.id) && inRingBox(o.x, o.z, 12, 12))) placeBlock(o); // (what tools/infill_layout.mjs put on bare ground gives way to the Title Match's ring)

  // ---- landmarks ----
  for (const lm of LMS) {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    const aw = lm.w * c + lm.d * s, ad = lm.w * s + lm.d * c;
    if (/^block_/.test(lm.id) && onBridge(lm)) continue;
    if (lm.id === 'golden_gate_bridge' && _landmarkGLB(lm.id)) {
      // By its lengths, x along the model from San Francisco to Marin (longBridge.js). The approaches' bents are modelled down
      // to a hillside that is not there: they go on down to the water
      const L0 = [/* (from -1423 the model's southern viaduct: it would stand in the cove) */ [-1110, -945, 220], [-945, -690, 70, 3], [-690, -590, 330], [-590, -300, 70, 3, 8], [-300, 0, 70, 3, 8], [0, 300, 70, 3, 8], [300, 590, 70, 3, 8], [590, 690, 330], [690, 945, 70, 8], [945, 1031, 160], [1031, 1314, 60]];
      const hill = (x) => (x < -1100 ? 16.3 - (x + 1137) * 0.1443 : x > 1031 ? 21.1 + (x - 1049) * 0.138 : -9);
      raiseLongBridge({ K, scene, world, buildings, grid, animators, at: { x: lm.x, z: lm.z, rotY: lm.rotY || 0 }, url: SF_BASE + _landmarkGLB(lm.id).file, key: 'sf/golden_gate', S, middle: -54.5, name: lm.name, id: lm.id, stone: 0xb0452e,
        foot: (x, y) => (y < Math.min(50.6, hill(x) + 1.3) ? 0 : y),
        lengths: L0.map(([from, to, hp, ...hangs], i) => ({ from, to, hp, tower: i === 2 || i === 7, hangs })) });
      continue;
    }
    if (onMat(lm.x, lm.z, aw / 2, ad / 2) || (lm.kind === 'prop' && lm.h < 4 && inRingBox(lm.x, lm.z))) { console.info('[sf] landmark inside the ring venue, left out:', lm.id); continue; }
    const hp = lm.hp || Math.max(120, Math.round(lm.h * 3 + lm.w * lm.d * 0.05));
    const b = new K.Building(lm.x, lm.z, aw, ad, OWN[lm.id]?.h ?? lm.h, { skipWindows: true }); // (h: where the map is wrong about it)
    if (lm.lot) orient(b, lm.lot.w, lm.lot.d, lm.lot.rotY); else orient(b, lm.w, lm.d, lm.rotY);
    b._skipBodyIM = true;
    b.maxHp = hp; b.hp = hp;
    b.landmarkId = lm.id;
    b.landmarkName = lm.name; // "THROUGH THE SPACE NEEDLE!" (wrestling callouts)
    if (lm.kind === 'bridge' || lm.onPier || lm.onWater || /^pier_|ferry_building|aquarium|balclutha|exploratorium|cruise_terminal|third_street_bridge/.test(lm.id)) b.onWater = true; // (on a pier or over the bay on purpose)
    // (a model whose own footprint holds layout water, e.g. the Pacific Science Center's pools: manifest onWater)
    if (_landmarkGLB(lm.id)?.onWater || OWN[lm.id]?.onWater) b.onWater = true;
    b.debrisTint = _stoneOf(_landmarkGLB(lm.id)?.file || lm.id);
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    // The best known are drawn here, not modelled: stone cut to their own measures (sfCivic.js, sfPaint.js), as a template of
    // their own, so they can be lifted, torn open and brought down as a model can
    const own = OWN[lm.id];
    if (own) {
      const url = 'proc:sf/' + lm.id + (lite ? ':l' : '');
      let h = _ownModels.get(url); // (drawn once a visit)
      if (!K.hasTemplate(url)) {
        const m = sfModel(own.draw, lite), g = m.geometry;
        if (m.lod) K.registerLod1(g, m.lod);
        g.computeBoundingBox(); _ownModels.set(url, h = g.boundingBox.max.y - g.boundingBox.min.y); K.registerTemplate(url, m.group);
      }
      b.pendingGLB = lm.id + ' (drawn)'; b.debrisTint = own.stone || 0xd6d2c8; b.placedRotY = own.rotY ?? lm.rotY ?? 0;
      K.queueGLB({ url, h, building: b, maxW: 0, maxD: 0, rotY: b.placedRotY, landmark: true, atOrigin: true, y0: own.y0 ?? deckUnder(lm.x, lm.z, lm.w, lm.d, lm.rotY) ?? 0 });
      own.more?.({ K, scene, world, animators, lite, rotY: b.placedRotY }, b); // (what moves on it)
      continue;
    }
    const def = _landmarkGLB(lm.id);
    if (def) {
      // sf-design's models are built at true size: uniform 0.2 u/m (a spire
      // makes the layout's roof height a poor scale reference)
      const h = def.trueHeightM * S;
      const url = SF_BASE + def.file;
      // (the model's +Z front: the manifest's compass word, else the layout's own frontDir for the landmark)
      const rotY = _faceRot(lm.rotY || 0, def.face && def.face !== 'layout' ? def.face : lm.frontDir);
      b.placedRotY = rotY;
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
        b.farSlot = { u: (def.far[0] + 0.5) / SF_HEROES_FAR.cols, v0: def.far[1] / SF_HEROES_FAR.bands, vs: 1 / SF_HEROES_FAR.bands };
        K.setFarAtlas(SF_BASE + SF_HEROES_FAR.file);
      }
      // (a model turned a quarter to face its street has its length along the lot's width: fitted the wrong way round, a pier's
      //  shed as long as a block came out as a hut in the middle of its deck)
      const across = Math.abs(Math.sin(rotY - (lm.rotY || 0))) > 0.7;
      if (def.exact) K.queueGLB({ url, h: def.trueHeightM * S, building: b, maxW: 0, maxD: 0, rotY, landmark: true, atOrigin: !!def.atOrigin, y0 });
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
    const pend = SF_LANDMARK_GLBS.find((g) => !g.ready && (g.ids ? g.ids.includes(lm.id) : g.id === lm.id));
    // (listed by the smoke test as pending, not failed)
    b.pendingGLB = pend ? pend.file : lm.id + ' (procedural)';
    // The massing goes through the GLB path as its own template (instance
    // slots: a kaiju can lift it, or tear chunks off a tower, as from a model)
    const url = 'proc:sf/' + lm.id;
    K.registerTemplate(url, mesh);
    K.queueGLB({ url, h: hTrue, building: b, maxW: 0, maxD: 0, rotY: lm.rotY || 0, landmark: true });
  }

  // ---- the Bay: ferries out of the Ferry Building, the Bay Bridge, Alcatraz, ships and sailboats ----
  // (sf_detail.json ferries: [{ name, points: [[x, z], ...] }]: each ferry waits at its dock,
  // crosses out along its route past the bounds and back.
  // A kaiju that wades into one rolls it over and sinks it, like Chicago's boats.)
  const placeKit = (url, x, z, ry, y = 0.2, k = S) => K.onTemplatesReady((sc0, get) => {
    const t = get(url);
    if (!t) return;
    const c = t.clone(true);
    c.scale.setScalar(k); c.position.set(x, y, z); c.rotation.y = ry;
    c.updateMatrixWorld(true);
    c.traverse((o) => { o.matrixAutoUpdate = false; });
    scene.add(c);
  });
  const ferryRoutes = (L.detail?.ferries || []).map((f) => ({ ...f, route: f.route || f.points }))
    .filter((f, i, all) => f.route?.length >= 2 && all.findIndex((g) => g.name === f.name) === i).slice(0, lite ? 2 : 5);
  // (a Bay catamaran: 41 x 11 m; every third boat the big white double-ender when the kit has it)
  const FERRY_L = 41 * S, FERRY_W = 11 * S;
  const procFerry = () => {
    const m = new LK.Massing();
    for (const s of [-1, 1]) m.box(M.white, FERRY_W * 0.26, 0.5, FERRY_L, s * FERRY_W * 0.36, -0.1);
    m.box(M.white, FERRY_W, 0.5, FERRY_L * 0.9, 0, 0.36);
    m.box(M.darkGlass, FERRY_W * 0.94, 0.3, FERRY_L * 0.74, 0, 0.86);
    m.box(D.ferryBlue, FERRY_W * 1.01, 0.12, FERRY_L * 0.9, 0, 0.6);
    m.box(M.white, FERRY_W * 0.8, 0.4, FERRY_L * 0.5, 0, 1.16);
    m.box(M.white, FERRY_W * 0.4, 0.4, FERRY_L * 0.14, 0, 1.56, FERRY_L * 0.2);
    return m.build(true);
  };
  const ferries = [];
  if (ferryRoutes.length) {
    const kitFerry = _kit('sf_ferry'), kitClassic = _kit('sf_ferry_classic');
    for (const f of ferryRoutes) {
      const g = new THREE.Group();
      g.add(procFerry());
      scene.add(g);
      const pts = f.route, cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const big = !!kitClassic && ferries.length % 3 === 2;
      ferries.push({ g, pts, cum, s: 0, dir: 1, wait: 6 + ferries.length * 25, sink: -1, ry: Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), kit: big ? kitClassic : kitFerry, hl: (big ? 75 : 41) * S / 2 + 2.5, hw: (big ? 18 : 11) * S / 2 + 2.6 });
    }
    K.onTemplatesReady((sc0, get) => {
      for (const fe of ferries) {
        const t = fe.kit && get(fe.kit);
        if (!t) continue;
        fe.g.clear(); const c = t.clone(true); c.scale.setScalar(S); fe.g.add(c);
      }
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
            if (Math.abs(dx * s + dz * c) < fe.hl && Math.abs(dx * c - dz * s) < fe.hw) {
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
  // The Bay Bridge's western span (sf_detail.json bayBridge: the deck centreline from the Rincon Hill
  // anchorage out to Yerba Buena Island, the four suspension towers, the centre anchorage): the
  // double deck as 60 m segments (one InstancedMesh: sf-design's bay_bridge_deck_segment when ready,
  // else a truss box), the towers and the anchorage (kit models, else procedural legs and braces),
  // the main cables and suspenders (one batch). A deck segment the kaiju wades into drops into the Bay.
  const bb = L.detail?.bayBridge;
  let bridgeHead = null;
  if (bb?.points?.length >= 2) {
    const DECK_TOP = 67 * S, DECK_LOW = (bb.deckHeightMetres || 58) * S, HALF = (bb.widthMetres || 20) * S / 2, SEG = 60 * S;
    const G0 = GROUND / 2 - 20, onPlane = ([x, z]) => Math.abs(x - cxB) < G0 && Math.abs(z - czB) < G0;
    // the centreline by arc length
    const P0 = bb.points.filter(onPlane), cum = [0];
    for (let i = 1; i < P0.length; i++) cum.push(cum[i - 1] + Math.hypot(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1]));
    const total = cum[cum.length - 1];
    const atLen = (d) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const [ax, az] = P0[i - 1], [bx, bz] = P0[i], f = Math.max(0, Math.min(1, (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])));
      return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, ry: Math.atan2(bx - ax, bz - az) };
    };
    const lenOf = (x, z) => {
      let best = 0, bd = Infinity;
      for (let i = 1; i < P0.length; i++) {
        const [ax, az] = P0[i - 1], [bx, bz] = P0[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (d < bd) { bd = d; best = cum[i - 1] + Math.sqrt(l2) * t; }
      }
      return best;
    };
    if (total > SEG) {
      // (over land the approach is the layout's freeway: the deck starts where the line leaves the shore)
      let d0 = 0;
      while (d0 < total - SEG && !isWater(atLen(d0 + SEG / 2).x, atLen(d0 + SEG / 2).z) && inPlayBox(atLen(d0).x, atLen(d0).z)) d0 += SEG / 2;
      d0 = Math.max(0, d0 - SEG * 1.5);
      // (its anchorage, a block of concrete 7 by 6, has to stand clear of the streets: back along the line to where there is room.
      //  The truss crosses the Embarcadero, as it does)
      const lanes = roads.filter((r) => !r.expressway), onLane = LK.roadIndex(lanes, 0.25, 0), room = (d) => {
        const p = atLen(d), c = Math.cos(p.ry), sn = Math.sin(p.ry);
        for (const u of [-3.7, -1.8, 0, 1.8, 3.7]) for (const v of [0.4, 2.2, 4, 5.9]) if (onLane(p.x + c * u - sn * v, p.z - sn * u - c * v, 0)) return false;
        return true;
      };
      for (let back = 0; back <= 24; back += 1.5) if (d0 - back > 8 && room(d0 - back)) { d0 -= back; break; }
      // (from there back the freeway climbs to it, both ways one over the other)
      bridgeHead = { ...atLen(d0), over: (x, z) => { const l = lenOf(x, z), p = atLen(l); return l > d0 + 0.3 && Math.hypot(p.x - x, p.z - z) < 7; }, top: DECK_TOP, low: DECK_LOW };
      const n = Math.floor((total - d0) / SEG), segs = [];
      for (let i = 0; i < n; i++) { const p = atLen(d0 + (i + 0.5) * SEG); segs.push({ ...p, t: -1 }); }
      const kDeck = _kit('bay_bridge_deck_segment'), kTower = _kit('bay_bridge_tower'), kAnch = _kit('bay_bridge_anchorage');
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), roll = new THREE.Quaternion(), zAx = new THREE.Vector3(0, 0, 1);
      let deckIM = null, deckK = 1, deckY = 0, topIMs = [];
      const deckPose = (s, i, k) => {
        // k 0: in place; 1: down in the water, rolled over
        q.setFromAxisAngle(up, s.ry).multiply(roll.setFromAxisAngle(zAx, k * 1.1));
        mtx.compose(v3.set(s.x, deckY * (1 - k) + (0.2 - (deckY ? DECK_LOW * 0.6 : 0)) * k, s.z), q, sc.set(deckK, deckK, deckK));
        deckIM.setMatrixAt(i, mtx);
      };
      const setDeck = (geom, mat, k, y) => {
        if (deckIM) { scene.remove(deckIM); deckIM.dispose(); }
        deckIM = new THREE.InstancedMesh(geom, mat, segs.length);
        deckK = k; deckY = y;
        segs.forEach((s, i) => deckPose(s, i, s.t < 0 ? 0 : 1));
        deckIM.castShadow = true; deckIM.receiveShadow = true; deckIM.frustumCulled = false;
        deckIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(deckIM);
        // (its upper roadway: the city's asphalt with five lanes on it, and what falls takes it along: one list of places for all
        //  three. The model's was a bare violet strip)
        for (const im of topIMs) { scene.remove(im); im.dispose(); }
        topIMs = [];
        const u = 1 / k, w = HALF * 0.9 * u, l = SEG / 2 * u, h = (DECK_TOP + 0.015) * u, flat = (x0, x1, z0, z1, h1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, h1, (z0 + z1) / 2); return g; };
        const paint = [-1, 1].map((e) => flat(e * w * 0.95 - 0.035 * u, e * w * 0.95 + 0.035 * u, -l, l, h + 0.012 * u));
        for (let q = 1; q < 5; q++) for (let t = -l; t < l - 0.01; t += SEG * u / 3) paint.push(flat(w * (q * 0.38 - 0.95) - 0.035 * u, w * (q * 0.38 - 0.95) + 0.035 * u, t, t + 1.5 * u, h + 0.012 * u));
        for (const [g, m] of [[flat(-w, w, -l, l, h), roadMat], [mergeGeometries(paint, false), M.whiteLine]]) {
          const im = new THREE.InstancedMesh(g, m, segs.length);
          im.instanceMatrix = deckIM.instanceMatrix; im.frustumCulled = false; im.receiveShadow = true;
          scene.add(im); topIMs.push(im);
        }
      };
      // (procedural: the two decks and the truss between them as one box set, 60 m long)
      setDeck(mergeGeometries([
        new THREE.BoxGeometry(HALF * 2, 0.3, SEG).translate(0, DECK_TOP - 0.15, 0), new THREE.BoxGeometry(HALF * 2, 0.3, SEG).translate(0, DECK_LOW - 0.15, 0),
        new THREE.BoxGeometry(0.16, DECK_TOP - DECK_LOW, SEG).translate(-HALF, (DECK_TOP + DECK_LOW) / 2 - 0.15, 0), new THREE.BoxGeometry(0.16, DECK_TOP - DECK_LOW, SEG).translate(HALF, (DECK_TOP + DECK_LOW) / 2 - 0.15, 0),
      ], false), M.bridgeGrey, 1, 0.2);
      if (kDeck) K.onTemplatesReady((sc0, get) => {
        const t = get(kDeck);
        let mesh = null;
        t?.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
        if (!mesh) return;
        // (the model's own node transform baked in: quantized GLBs carry their scale on the node)
        t.updateMatrixWorld(true);
        // (as plain floats: baked into the packed numbers the metres overflowed, and the roadway was a few slivers in the air)
        setDeck(K.floatGeom(mesh.geometry).applyMatrix4(mesh.matrixWorld), mesh.material, S, 0.2);
      });
      // towers and the centre anchorage, in order along the bridge
      const towers = (bb.towers || []).filter((t) => onPlane([t.x, t.z])).map((t) => ({ ...t, len: lenOf(t.x, t.z), top: (t.heightMetres || 158) * S }));
      const anch = bb.centreAnchorage && onPlane([bb.centreAnchorage.x, bb.centreAnchorage.z]) ? { ...bb.centreAnchorage, len: lenOf(bb.centreAnchorage.x, bb.centreAnchorage.z), top: (bb.centreAnchorage.heightMetres || 85) * S, low: true } : null;
      const proc = new LK.Massing(), slung = new LK.Massing(); let near = null; // (slung: the cables of the tower within reach)
      for (const t of towers) {
        const ry = atLen(t.len).ry;
        if (kTower && inPlayBox(t.x, t.z)) { // (the first of them stands within reach: a structure, and what hangs from it goes with it)
          const w = HALF * 2 + 3, d = 17.6 * S, c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), b = near = new K.Building(t.x, t.z, w * c + d * s, w * s + d * c, t.top, { skipWindows: true });
          orient(b, w, d, ry); b._skipBodyIM = true; b.isBridge = true; b.onWater = true; b.comesDownWhole = true; b.maxHp = b.hp = 330; b.debrisTint = 0x9aa3a8; b.landmarkId = 'bay_bridge'; b.landmarkName = 'Bay Bridge';
          b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b); near._along = t.len;
          K.queueGLB({ url: 'proc:sf/bay_bridge_tower', h: 1, building: b, maxW: 0, maxD: 0, rotY: ry, landmark: true, atOrigin: true, y0: 0.2, make: (get) => { const src = get(kTower); return src ? cutAlongX(src, -1000, 1000, S) : null; } });
          continue;
        }
        if (kTower) { placeKit(kTower, t.x, t.z, ry, 0.2); continue; }
        const c = Math.cos(ry), s = Math.sin(ry);
        for (const sd of [-1, 1]) proc.box(M.bridgeGrey, 0.9, t.top, 1.1, t.x + c * sd * (HALF + 0.3), 0.2, t.z - s * sd * (HALF + 0.3), ry);
        for (const f of [0.18, 0.5, 0.64, 0.8, 0.97]) proc.box(M.bridgeGrey, HALF * 2 + 0.6, 0.5, 0.8, t.x, 0.2 + t.top * f, t.z, ry);
      }
      if (anch) {
        const ry = atLen(anch.len).ry;
        if (kAnch) placeKit(kAnch, anch.x, anch.z, ry, 0.2);
        else proc.box(M.concrete, HALF * 2 + 2, anch.top, 10, anch.x, 0.2, anch.z, ry);
      }
      // the main cables: over each tower top, down to the deck at the ends and to the centre anchorage's top
      const sup = [{ len: d0, y: DECK_TOP + 0.2, low: true }, ...towers.map((t) => ({ len: t.len, y: t.top + 0.2 })), ...(anch ? [{ len: anch.len, y: anch.top + 0.2, low: true }] : []), { len: d0 + n * SEG, y: DECK_TOP + 0.2, low: true }]
        .filter((p) => p.len >= d0 - 1 && p.len <= d0 + n * SEG + 1).sort((a, b) => a.len - b.len);
      for (let i = 0; i + 1 < sup.length && towers.length; i++) {
        const a = sup[i], b = sup[i + 1], span = b.len - a.len;
        if (span < 4) continue;
        const into = near && (Math.abs(a.len - near._along) < 0.1 || Math.abs(b.len - near._along) < 0.1) ? slung : proc;
        const N = Math.max(6, Math.round(span / 8)), sag = a.low || b.low ? 0.12 : Math.min(a.y, b.y) - DECK_TOP - 0.8;
        const yAt = (f) => a.y + (b.y - a.y) * f - sag * 4 * f * (1 - f) * (a.low || b.low ? Math.abs(b.y - a.y) : 1);
        for (let k = 0; k < N; k++) {
          const f0 = k / N, f1 = (k + 1) / N, p0 = atLen(a.len + span * f0), p1 = atLen(a.len + span * f1), y0 = yAt(f0), y1 = yAt(f1);
          const dx = p1.x - p0.x, dz = p1.z - p0.z, dy = y1 - y0, l = Math.hypot(dx, dy, dz), ry = Math.atan2(dx, dz), c = Math.cos(ry), s = Math.sin(ry);
          for (const sd of [-1, 1]) {
            const ox = c * sd * (HALF + 0.3), oz = -s * sd * (HALF + 0.3);
            into.add(M.bridgeGrey, new THREE.BoxGeometry(0.14, 0.14, l), (p0.x + p1.x) / 2 + ox, (y0 + y1) / 2, (p0.z + p1.z) / 2 + oz, ry, -Math.atan2(dy, Math.hypot(dx, dz)));
            // suspenders down to the upper deck (every other panel; none on phones)
            if (!lite && k % 2 === 0 && y0 > DECK_TOP + 1) into.box(M.bridgeGrey, 0.04, y0 - DECK_TOP, 0.04, p0.x + ox, DECK_TOP, p0.z + oz);
          }
        }
      }
      const pg = proc.build(true);
      pg.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.frustumCulled = false; } });
      scene.add(pg);
      let ropes = null; if (near) { ropes = slung.build(true); ropes.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.frustumCulled = false; } }); scene.add(ropes); }
      stats.bridgeSegs = segs.length; stats.bridgeTowers = towers.length;
      // segments inside reach come down when the kaiju wades into them
      const RT = 1.2, falls = [];
      let acc = 0;
      animators.push({
        update(dt) {
          const kp = world && world.kaijuPos;
          acc += dt;
          if (kp && acc > 0.1) {
            acc = 0;
            segs.forEach((s) => {
              if (s.t < 0 && Math.hypot(kp.x - s.x, kp.z - s.z) < 3.5 * (world.tread ?? 1) + SEG / 2) {
                s.t = 0;
                waterSplash?.burst(s.x, s.z, lite ? 10 : 30, 1.6);
                world.onCarDestroyed?.();
              }
            });
          }
          if (ropes && near.destroyed) { // (the deck between its neighbours follows it down, the nearest first)
            ropes.visible = false; ropes = null; const reach = Math.max(...towers.map((q) => q.len).filter((l) => l > near._along).slice(0, 1), near._along + SEG);
            segs.forEach((s, i) => { const l = d0 + (i + 0.5) * SEG; if (s.t < 0 && l < reach) falls.push([Math.abs(l - near._along) / SEG * 0.12, s]); });
          }
          for (let i = falls.length - 1; i >= 0; i--) if ((falls[i][0] -= dt) <= 0) { const s = falls.splice(i, 1)[0][1]; if (s.t < 0) { s.t = 0; waterSplash?.burst(s.x, s.z, lite ? 6 : 16, 1.4); } }
          let dirty = false;
          segs.forEach((s, i) => { if (s.t >= 0 && s.t < RT) { s.t = Math.min(RT, s.t + dt); const k = s.t / RT; deckPose(s, i, k * k); dirty = true; } });
          if (dirty) deckIM.instanceMatrix.needsUpdate = true;
        },
      });
    }
  }
  // ---- the freeways: I-80 and US 101 through SoMa on their piers, up to the Bay Bridge; the road off the Golden Gate ----
  let freeway = null;
  {
    const lines = [], land = bridgeHead && { x: bridgeHead.x - Math.sin(bridgeHead.ry) * 3.1, z: bridgeHead.z - Math.cos(bridgeHead.ry) * 3.1 };
    if (GG_ROAD.length && LMS.some((lm) => lm.id === 'golden_gate_bridge')) lines.push(...GG_ROAD);
    const ways = roads.filter((r) => r.expressway).map((r) => ({ points: r.points, width: r.width, layer: r.layer }));
    const fw = raiseFreeways({ K, scene, world, buildings, grid, animators, ways, streets: roads.filter((r) => !r.expressway), H: 15 * S, lines, isWater, splash: waterSplash, bounds: B, lite,
      wetFar: (x, z) => isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon)),
      pins: bridgeHead ? [{ x: bridgeHead.x, z: bridgeHead.z, h: bridgeHead.top + 0.15 }, { x: bridgeHead.x, z: bridgeHead.z, h: bridgeHead.low + 0.15 }] : [], skip: bridgeHead?.over,
      mats: { concrete: M.concrete, asphalt: roadMat, white: M.whiteLine, yellow: M.yellow } });
    // (the ground under them is asphalt: yards and car parks)
    for (const D of fw.decks) if (!D.own) {
      let run = [];
      const lay = () => { if (run.length > 1) addBatch(ribbon(run, -D.hw, D.hw, 0.036), roadMat); run = []; };
      D.P.forEach((p, i) => { if (D.h[i] > 0.12 && inPlayBox(p[0], p[1]) && !isWater(p[0], p[1])) run.push(p); else lay(); });
      lay();
    }
    const m = new LK.Massing();
    if (land) { // the bridge's anchorage: a block of concrete the cables run into, the decks through it
      const c = Math.cos(bridgeHead.ry), sn = Math.sin(bridgeHead.ry);
      m.box(M.concrete, 5.8, bridgeHead.low - 0.45, 5.4, land.x, 0, land.z, bridgeHead.ry);
      for (const sd of [-1, 1]) {
        const at = (u, y, w, h, d) => m.box(M.concrete, w, h, d, land.x + c * sd * u, y, land.z - sn * sd * u, bridgeHead.ry);
        at(3.45, 0, 1.1, 1.3, 6); at(3.4, 1.3, 0.8, bridgeHead.top - 0.9, 5.4); at(3.4, bridgeHead.top + 0.4, 1.05, 0.34, 5.8); // plinth, wall, cap
        for (const k of [-2, 0, 2]) m.box(M.concrete, 1.15, bridgeHead.top - 2.4, 0.7, land.x + c * sd * 3.45 + sn * k, 1.3, land.z - sn * sd * 3.45 + c * k, bridgeHead.ry); // buttresses
      }
    }
    if (roads.some((r) => r.id === 'road_659') && !inRingBox(TUNNEL_MOUTH.x, TUNNEL_MOUTH.z, 8, 8)) tunnelMouth(m, M.concrete, M.blackSteel, TUNNEL_MOUTH);
    { const g = m.build(true); g.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); scene.add(g); }
    stats.freeways = fw.stats; freeway = fw;
  }
  // Alcatraz, a container ship at anchor, sailboats and a tug on the Bay; Sutro Tower on its hill; the
  // far shore's container cranes when the surround has them (sf-design's kit models when ready)
  {
    const alc = L.detail?.alcatraz, kAlc = _kit('alcatraz');
    // (Alcatraz and the Golden Gate Bridge are layout landmarks, in play: tools/sf/extend_bay.py; as kit pieces only on a layout without them)
    if (alc && kAlc && !alc.inPlay) placeKit(kAlc, alc.x, alc.z, alc.rot || 0, 0.2);
    const ship = L.detail?.containerShip, kShip = _kit('sf_container_ship');
    if (ship && kShip) placeKit(kShip, ship.x, ship.z, ship.rot || 0);
    else if (ship) {
      const m = new LK.Massing(), Ls = 300 * S, Ws = 45 * S;
      m.box(M.red, Ws, 2.4, Ls * 0.94, 0, -1.4);
      m.box(D.slate, Ws, 0.5, Ls, 0, 1.0);
      const boxes = [M.red, M.blueGlass, D.ferryBlue, M.white, D.gold];
      for (let i = 0; i < 14; i++) m.box(boxes[i % 5], Ws * 0.92, 1.6 + (i % 3) * 0.5, Ls * 0.055, 0, 1.5, -Ls * 0.4 + i * Ls * 0.058);
      m.box(M.white, Ws * 0.9, 4, Ls * 0.06, 0, 1.5, Ls * 0.42);
      const g = m.build(false);
      g.position.set(ship.x, 0.2, ship.z); g.rotation.y = ship.rot || 0;
      g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
      scene.add(g);
    }
    const cranes = (L.surround?.cranes || []).slice(0, lite ? 4 : 10), kCrane = _kit('sf_container_crane');
    if (kCrane) for (const c of cranes) placeKit(kCrane, c.x, c.z, c.rot || 0, 0);
    // Small craft in open water clear of the piers and the ferry lanes (seeded: the same every run)
    const kSail = _kit('sf_sailboat'), kTug = _kit('sf_tug'), kFish = _kit('sf_fishing_boat');
    if (!L.survey && (kSail || kTug || kFish)) { // (with the survey: sfHarbor.js)
      const rnd = _seeded('sf-bay-craft');
      const nearFerry = (x, z) => ferryRoutes.some((f) => distToPolyline(x, z, f.route) < 12);
      const open = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => isWater(x + dx, z + dz) || x + dx < B.minX || x + dx > B.maxX || z + dz < B.minZ) && !nearFerry(x, z);
      let placed = 0;
      for (let i = 0; i < 400 && placed < (lite ? 3 : 9); i++) {
        const x = B.minX - 60 + rnd() * (B.maxX - B.minX + 140), z = B.minZ - 80 + rnd() * (B.maxZ - B.minZ + 80);
        if (!(inPlayBox(x, z) ? isWater(x, z) && open(x, z, 14) : (x > B.maxX || z < B.minZ) && L.surround?.water?.some((w) => pointInPoly(x, z, w.polygon || w)))) continue;
        const kind = placed % 7 === 3 ? kTug : placed % 5 === 4 ? kFish : kSail;
        if (kind) placeKit(kind, x, z, rnd() * Math.PI * 2);
        placed++;
      }
      stats.bayCraft = placed;
    }
    // Sutro Tower (surround masts; sf-design's sutro_tower at true size on the landscape's hill, else
    // a tapered red-and-white column)
    const masts = L.surround?.masts || [], kSutro = _kit('sutro_tower');
    if (masts.length) {
      const m = new LK.Massing();
      let any = false;
      for (const ms of masts) {
        const h = (ms.heightMetres || 298) * S, y0 = sfHillHeight(ms.x, ms.z, B);
        if (kSutro && /sutro/i.test(ms.name || 'sutro')) { placeKit(kSutro, ms.x, ms.z, 0, y0); continue; }
        any = true;
        for (let k = 0; k < 6; k++) m.cyl(k % 2 ? M.white : M.red, 0.25 + (5 - k) * 0.12, 0.25 + (6 - k) * 0.12, h / 6, 4, ms.x, y0 + k * h / 6, ms.z);
      }
      if (any) {
        const g = m.build(false);
        g.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.userData.backdrop = false; } });
        scene.add(g);
      }
    }
  }

  // ---- the parks, squares and shores, from the survey ----
  // (what stands in the streets shares the parks' meshes: sfTransit.js)
  let transit = null; const inStreets = !L.town ? null : (kit) => {
    const shut = (x, z) => onRing(x, z) || inRingBox(x, z, 1, 1);
    transit = layTransit({ K, scene, world, J: L.town, roads, streets, addBatch, D, M, lite, animators, runs, inB: ([x, z]) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ, shut, roadAt: roadFinder(roads) }, kit);
    for (const [x, z, kind, i] of L.palms || []) if (runs.some(([a, b]) => i >= a && i < b) && !transit.near(x, z, 2.7) && !shut(x, z)) tree(x, z, 0.92 + ((x * 7.3 + z * 3.1) % 1 + 1) % 1 * 0.2, kind);
    { // Van Ness Avenue's planted islands, between the red lanes in the middle and the cars'
      const north = ({ points: p }) => Math.abs(p[p.length - 1][0] - p[0][0]) < 0.4 * Math.abs(p[p.length - 1][1] - p[0][1]); // (joined stretches have no name; Market Street, the other with such lanes, runs at 45 degrees)
      const mine = roads.filter((r) => r.look?.bus === 'c' && (/Van Ness/.test(r.name || '') || (north(r) && r.points[0][0] < -240))), lane = /^(Elm|Fern|Larch|Myrtle|Olive|Redwood|Willow|Cedar|Hemlock|Austin) Street$|Place$/, others = LK.roadIndex(roads.filter((r) => !mine.includes(r) && !r.expressway && !lane.test(r.name || '')), 0, 0); // (the islands run on past the alleys)
      const { kerb, bed, spots, runs: n } = medians(LK.chainRoads(mine).map((c) => c.pts), { tile: SW_TILE, open: (x, z) => !others(x, z, 1.75) && !shut(x, z) && !transit.near(x, z, 0.6) && x > B.minX && z < B.maxZ });
      if (kerb.idx.length) { addBatch(LK.geom(kerb.pos, kerb.uv, kerb.idx), swMat); addBatch(LK.geom(bed.pos, bed.uv, bed.idx), lawnMat); stats.medians = n; }
      for (const [x, z, i, k] of spots) { if (i % (lite ? 8 : 4) === 2) tree(x, z, 0.52 + (k * 7 % 5) * 0.03, 'street'); else if (!lite) kit.bush(x, z, 0.15, 0.17 + (k * 3 % 4) * 0.03, [1.3, 1.4, 1], { y: 0.1, n: Q_HIGH ? 5 : 3 }); }
    }
    stats.quarters = dressQuarters({ roads, streets, net, sw: SIDEWALK_W, buildings, J: L.town, lite, thin: !lite && !Q_HIGH, shut, addBatch, geom: LK.geom, pointInPoly, grounds: L.parks.map((p) => p.polygon), free: (x, z) => !isWater(x, z) && !inWater(x, z) && !onQuay(x, z) && !onLandmark(x, z) && !inYard(x, z, 1), inB: ([x, z]) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ }, kit);
  };
  if (L.survey) buildSfParks({ K, scene, world, J: L.survey, L, M, D, S: { lawn: lawnMat, grass: grassMat, walk: swMat, plaza: plazaMat, asphalt: roadMat, deck: deckMat }, lite, glb, buildings, grid, animators, addBatch, polygonGeom, pointInPoly, tree, piers, isWater, splash: waterSplash, placeKit, kit: _kit, B,
    blocked: (x, z) => onRing(x, z) || inRingBox(x, z) || (inWater(x, z) && !piers?.on(x, z)), more: [inStreets].filter(Boolean) });

  // ---- the Title Match venue (wrestling mode only) ----
  if (ring) buildArena(scene, world, { lite, glb, animators, grid, inside: null });

  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const windowPulse = K.buildGlobalWindows(scene, LK.windows);
  if (windowPulse) animators.push(windowPulse);

  // ---- street dressing: lamps, signals, shelters, corner furniture, the park ----
  {
    // San Francisco props at true size (manifest heightM x 0.2), Chicago's at their kit height
    const propH = (name, chi) => { const d = SF_PROP_GLBS.find((p) => p.name === name); return d && d.heightM ? d.heightM * furnitureUPM(d.heightM) : chi; };
    for (const n of ['chi_streetlamp', 'chi_bus_shelter']) {
      K.propScene(n)?.traverse((o) => { if (o.isMesh && o.material.emissiveMap) o.material.emissiveIntensity = 0.08; });
    }
    // The city's own lamps when shipped (the plain cobra-head on most streets, the three-globe 'Path of Gold'
    // standards along Market Street), else Chicago's, else the Tokyo kit lamp, else procedural
    const lampName = K.hasProp('sf_streetlamp_cobra') ? 'sf_streetlamp_cobra' : K.hasProp('sf_streetlamp') ? 'sf_streetlamp' : K.hasProp('chi_streetlamp') ? 'chi_streetlamp' : 'street_lamp';
    const hasLamp = K.hasProp(lampName);
    const market = K.hasProp('sf_streetlamp') ? roads.filter((r) => /^market st/i.test(r.name || '')) : [];
    const onMarket = (x, z) => market.some((r) => distToPolyline(x, z, r.points) < r.width / 2 + 1.2);
    // Lamps ~40 m apart on both sides of the avenues (staggered), every ~60 m on one side of
    // the side streets; phones: the avenues only, sparser. Chicago's / Tokyo's stand-ins sparser still
    const own = /^sf_/.test(lampName);
    const lampEvery = own ? (lite ? 20 : 8) : lite ? 40 : 24;
    const putLamp = (x, z, ry, gold = false) => {
      if (!gold && market.length && onMarket(x, z)) return; // (Market Street has its own, below)
      if (inWater(x, z) || onRing(x, z) || inRingBox(x, z) || streets.on(x, z)) return; // (a lamp of one street stood in the lanes of the next)
      if (L.town?.ownLamps?.(x, z)) return; // (Grant Avenue's: sfQuarters.js)
      const name = gold ? 'sf_streetlamp' : lampName;
      const lamp = hasLamp ? K.cloneProp(name, propH(name, 2)) : LK.makeLamp();
      if (!hasLamp) lamp.scale.setScalar(propH('sf_streetlamp_cobra', 2) / 5.5); // (a phone's plain one, as high as the others and no thicker: it stood there 22 m high)
      lamp.position.set(x, 0, z);
      lamp.rotation.y = ry;
      lamp.matrixAutoUpdate = false; lamp.updateMatrix();
      lamp.userData.instance = true;
      scene.add(lamp);
      stats.lamps = (stats.lamps || 0) + 1;
    };
    // the Path of Gold: three globes on a cast post, one against another along both kerbs from the Ferry Building to Castro. (Along the whole
    // street, not piece by piece: the map has it in sixty pieces, most of them too short for a lamp)
    for (const { pts, hw } of LK.chainRoads(market)) { let left = 3; const step = lite ? 13 : 6.4; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (; left < l; left += step) for (const s of [-1, 1]) putLamp(ax + dx * left - dz * s * (hw + 0.28), az + dz * left + dx * s * (hw + 0.28), Math.atan2(dx, dz) + Math.PI / 2, true); left -= l; } }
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
    // Traffic lights (signals.js: what to say there to add one or refuse one): on posts at the corners, two dark heads each, and arms
    // only over the widest streets (the model's yellow heads painted as they are there)
    cityLights({ K, scene, world, animators, buildings, lite, roads, points: L.signals, traffic: net, prop: 'sf_traffic_signal', height: propH('sf_traffic_signal', 1.6), tile: lite ? Infinity : 480,
      post: { c: { pole: [4, 0], base: [5, 0], head: [8, 0], red: [9, 0], amber: [10, 0], green: [11, 0] }, two: true }, paint: { '7,0': [8, 0] }, lit: true,
      arm: (w) => /^(van ness|the embarcadero|king st|3rd st|bryant st|harrison st|lombard st)/i.test(w.name),
      on: (x, z, pad) => streets.on(x, z, pad), free: (x, z) => !isWater(x, z) && !inWater(x, z) && !onRing(x, z) && !inRingBox(x, z) && !(!lite && L.town?.decked?.(x, z)) });
    // (where the walls come up to the street the post is in the parking lane: the corner is built out round it, as the city does it)
    const bulbs = { pos: [], uv: [], idx: [] };
    for (const m of world?.trafficSignals?.masts || []) {
      const lone = !(m.inset > 0.1); if (lone && !streets.on(m.x, m.z, -0.1)) continue; // (lone: on the roadway of a third street that comes in there: a small island)
      const { pos, uv, idx } = bulbs, fx = m.dx, fz = m.dz, rx = -fz, rz = fx, at = (f, s) => [m.x + fx * f + rx * s, m.z + fz * f + rz * s], a = -0.3, b = lone ? 0.3 : m.inset + 0.12, c = lone ? 0.34 : m.inset + 0.75, Y = 0.075;
      const face = (...q) => { const v = pos.length / 3; for (const [x, y, z, u, w] of q) { pos.push(x, y, z); uv.push(u, w); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
      const P = [at(a, a + 0.14), at(a + 0.14, a), at(c, a), at(c, b), at(a, b)], T = P.map(([x, z]) => [x, Y, z, x / SW_TILE, z / SW_TILE]);
      face(T[3], T[2], T[1], T[0]); face(T[4], T[3], T[0], T[0]);
      for (const [p, q] of [[P[0], P[1]], [P[1], P[2]], [P[2], P[3]], [P[4], P[0]]]) face([p[0], 0.01, p[1], p[0] / 3, p[1] / 3], [p[0], Y, p[1], p[0] / 3, p[1] / 3 + 0.02], [q[0], Y, q[1], q[0] / 3, q[1] / 3 + 0.02], [q[0], 0.01, q[1], q[0] / 3, q[1] / 3]);
    }
    if (bulbs.idx.length) addBatch(LK.geom(bulbs.pos, bulbs.uv, bulbs.idx), swMat);
    stats.bulbs = bulbs.idx.length / 36;
    if (L.town) { const lights = world?.trafficSignals?.junctions || [], side = K.buildRoadNet(joinNet(roads.filter((r) => r.kind === 'minor' && !r.expressway).map((r) => ({ width: r.width, points: r.points, net: { way: r.look?.way || 0 } }))), 0.3); // (the side streets are not in the cars' net)
      const s = stopMarks(side, { ave: LK.roadIndex(roads.filter((r) => r.kind !== 'minor' && r.kind !== 'alley'), 0, 0), words: !lite && Q_HIGH, lit: (x, z) => lights.some((j) => Math.hypot(j.x - x, j.z - z) < 5) }); stats.stopMarks = s.corners; stopPosts = s.posts; if (s.idx.length) addBatch(LK.geom(s.pos, s.uv, s.idx), M.whiteLine, false);
      const x = crossings(LK.chainRoads(roads), [...streets.zebras, ...s.at], { side: !lite, skip: (x, z) => isWater(x, z) || x < B.minX + 2 || x > B.maxX - 2 || z > B.maxZ - 2 }); stats.crossings = x.added.length; if (x.idx.length) addBatch(LK.geom(x.pos, x.uv, x.idx), M.whiteLine, false);
      const { top, side: edge } = builtOut(L.town, (r) => THREE.ShapeUtils.triangulateShape(Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1])), []), SW_TILE); if (top[2].length) { addBatch(LK.geom(...top), swMat); addBatch(LK.geom(...edge), M.curb); } }
    if (transit) stats.transit = runTransit({ K, world, J: L.town, lite, ...transit, net, animators }).trains;
    // Bus shelters on the avenues
    const art = net.edges.filter((e) => e.laneOff * 4 >= MAJOR_W && e.len > 15);
    const shelterRng = _seeded('sf-shelters'); // (the same for everyone who plays)
    const shelterName = K.hasProp('sf_bus_shelter') ? 'sf_bus_shelter' : 'chi_bus_shelter';
    // (Market, Mission, Van Ness, Stockton: shelters on many avenue blocks; phones a handful)
    for (let i = 0; i < (lite ? 8 : 60) && art.length; i++) {
      const e = art[Math.floor(shelterRng() * art.length)];
      const w = e.laneOff * 4, t = e.len * (0.2 + shelterRng() * 0.6), s = shelterRng() < 0.5 ? 1 : -1;
      const off = s * (w / 2 + 0.3);
      const x = net.nodes[e.a].x + e.dx * t - e.dz * off, z = net.nodes[e.a].z + e.dz * t + e.dx * off;
      if (isWater(x, z) || onRing(x, z) || streets.on(x, z)) continue;
      const p = K.hasProp(shelterName) ? K.cloneProp(shelterName, propH(shelterName, 0.9)) : LK.makeShelter();
      if (!K.hasProp(shelterName)) p.scale.setScalar(PS);
      p.position.set(x, 0, z);
      p.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      scene.add(p);
    }
    // One prop at true size, instanced (seeded so a run looks the same each time)
    const rng = _seeded('sf-dressing');
    const put = (name, x, z, ry) => {
      if (!K.hasProp(name) || inWater(x, z) || onQuay(x, z) || onRing(x, z) || inRingBox(x, z) || streets.on(x, z)) return false; // (nor out in some other street's lanes)
      const p = K.cloneProp(name, propH(name, 1));
      p.position.set(x, 0, z); p.rotation.y = ry;
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      scene.add(p);
      return true;
    };
    // Corners: hydrants, trash cans, newspaper boxes; coffee carts mid-block (sf-design's props, as shipped)
    const corners = net.nodes.map((nd, i) => [nd, i]).filter(([nd]) => nd.edges.length >= 3);
    const caps = { sf_hydrant: lite ? 0 : Q_HIGH ? 420 : 220, sf_trash_can: lite ? 0 : Q_HIGH ? 380 : 220, sf_newspaper_box: lite ? 0 : 60 };
    const count = {};
    for (const [nd, ni] of corners) {
      const e = net.edges[nd.edges[0]], w = e.laneOff * 4, ux = e.a === ni ? e.dx : -e.dx, uz = e.a === ni ? e.dz : -e.dz;
      for (const [name, chance, back, side] of [['sf_hydrant', 0.5, 1.6, 0.4], ['sf_trash_can', 0.5, 1.2, -0.4], ['sf_newspaper_box', 0.15, 2.2, 0.5]]) {
        if ((count[name] || 0) >= caps[name] || rng() > chance) continue;
        const o = w / 2 + SIDEWALK_W * side + 0.6, x = nd.x + ux * (w / 2 + back) - uz * o, z = nd.z + uz * (w / 2 + back) + ux * o;
        if (put(name, x, z, Math.atan2(ux, uz))) count[name] = (count[name] || 0) + 1;
      }
    }
    // Fisherman's Wharf: crab stands on the sidewalks of the northern waterfront blocks; cable-car stop signs at the stops
    const wharf = art.filter((e) => net.nodes[e.a].z < B.minZ + 70 && net.nodes[e.a].x < cxB + 60);
    for (let i = 0; i < (lite ? 3 : 12) && wharf.length; i++) {
      const e = wharf[Math.floor(rng() * wharf.length)], w = e.laneOff * 4, t = e.len * (0.2 + rng() * 0.6), sd = rng() < 0.5 ? 1 : -1;
      const x0 = net.nodes[e.a].x + e.dx * t, z0 = net.nodes[e.a].z + e.dz * t;
      put('sf_crab_stand', x0 - e.dz * sd * (w / 2 + 0.6), z0 + e.dx * sd * (w / 2 + 0.6), Math.atan2(e.dx, e.dz) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    // Parked cars along the kerbs and in the surface lots (parkedCars.js)
    {
      const oneLane = LK.roadIndex(roads.filter((r) => r.width < 3), 0, 0); // (a car at the kerb there shuts the street)
      const { kerb, lot } = parkCars({ K, scene, rng, net, roads, chain: !lite, busy: !lite && Q_HIGH ? 0.85 : 0.5, kerbCap: lite ? 110 : Q_HIGH ? 3600 : 1300, // (a kerb here is full by day and by night)
        lots: L.parks.filter((p) => p.surface === 'parking').map((p) => p.polygon), inside: pointInPoly, lite, majorW: MAJOR_W,
        blocked: (x, z) => isWater(x, z) || onRing(x, z) || inRingBox(x, z, 1.5, 1.5) || onLandmark(x, z) || oneLane(x, z, 0) || !!L.town?.noPark?.(x, z) });
      stats.parkedKerb = kerb; stats.parkedLots = lot;
      Object.assign(stats, count);
    }
    // Park lamps and benches along the park walks (Yerba Buena Gardens, Washington Square, the Embarcadero promenade)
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
            if (put('sf_park_lamp', x, z, Math.atan2(dx, dz))) lamps++;
            if (benches < benchCap && rng() < 0.5 && put('sf_bench', x - dz * 1.6 + dx * 2, z + dx * 1.6 + dz * 2, Math.atan2(-dz, dx))) benches++;
          }
          acc -= l;
        }
      }
    }
  }

  // Treasure Island (a surround island: a polygon standing in the far water; Alcatraz's rock is its model): ground like the rest
  // out there, with its streets on it. (An olive plate, bare but for one box.)
  const shoals = (L.surround?.islands || []).filter((i) => i.polygon?.length >= 3 && !/alcatraz|yerba|marin/i.test(i.name || '')).flatMap((i) => OUTSIDE.map((region) => clipPoly(i.polygon, region))).filter((q) => q.length >= 3);

  // ---- the surround: the city past the bounds (the Western Addition, the Mission, Potrero, Mission Bay) ----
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
    // (the hill neighbourhoods and West San Francisco: painted clapboard houses and low apartments in greys, tans and greens)
    const WOOD = [0xb8b2a4, 0x9aa4a0, 0xc4b496, 0x8c9a8a, 0xd0ccc0, 0x7e8a94];
    const pick = (arr, k) => new THREE.Color(arr[Math.floor(rnd(k) * arr.length) % arr.length]);
    const ROOFS = [new THREE.Color(0x6e6a66), new THREE.Color(0x5b5f63), new THREE.Color(0x7d848a)];
    const onGround = (x, z) => x > RX0 && x < RX1 && z > RZ0 && z < RZ1;
    // (phone LOW keeps the towers and the nearer low fabric)
    let k = 0;
    // (and plain buildings on the blocks by the edge that the data leaves empty: outskirts.js)
    const farWet = (x, z) => isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon) && !p.holes.some((h) => pointInPoly(x, z, h)));
    // Fort Mason, over the cove from Aquatic Park: the Army's low white houses with red roofs under the trees of Black Point, the Great
    // Meadow behind them (its blocks were filled like any other, with a brown tower of ten storeys on the beach)
    const fort = (x, z) => x < B.minX - 1 && x > -500 && z < -262, tall = (x, z) => Math.abs(x + 358.6) < 1 && Math.abs(z + 275.1) < 1; // (the west one of the Fontana towers is there indeed)
    const extra = outskirtBlocks(L.surround.boxes, { B, reach: lite ? 90 : 190, A: AX, C: CX, BU, BV, ST, wet: farWet, clear: (x, z) => z < B.minZ || onBridge({ x, z }) || nearGGRoad(x, z, 5) || fort(x, z) }); // (the headland across the Golden Gate is bare hill)
    for (const [x, z, w, d, h, rot, cls] of [...L.surround.boxes, ...extra]) {
      k++;
      if (!onGround(x, z) || inPlay(x, z, 1) || onBridge({ x, z }) || (freeway && freeway.crosses(x, z, w, d, rot || 0, h))) continue;
      const dEdge = Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ, 0);
      if (lite && cls !== 1 && dEdge > 200 && rnd(k * 1.7) < 0.5) continue;
      const tint = cls === 1 ? pick(h > 30 ? GLASSY : rnd(k * 2.3) < 0.5 ? STONE : GLASSY, k) : cls === 2 ? pick(WOOD, k) : pick(rnd(k * 6.7) < 0.4 ? BRICK : rnd(k * 3.1) < 0.5 ? STONE : WOOD, k * 3);
      if (fort(x, z) && !tall(x, z)) addBox(x, z, w, Math.min(h, 2), d, rot || 0, new THREE.Color(0xe2dccb), new THREE.Color(0x96523c), sfHillHeight(x, z, B));
      else addBox(x, z, w, h, d, rot || 0, tint, ROOFS[k % 3], sfHillHeight(x, z, B)); // (on sf-design's hills)
    }
    { // its grass, on the streets' ground, and its trees: a wood on the point, a few round the meadow
      const G4 = 4, g0 = new THREE.Color(0x66803f), rnd4 = _seeded('fort-mason'), green = [0x6f7f4e, 0x4a5c38, 0x2b331f].map((h) => new THREE.Color(h)), dry = (x, z) => !farWet(x, z) && !(freeway && freeway.crosses(x, z, 2, 2, 0, 9));
      for (let x = -500; x < B.minX - G4 - 1; x += G4) for (let z = -350; z < -262; z += G4) {
        if (![[0, 0], [G4, 0], [0, G4], [G4, G4]].every(([a, b]) => dry(x + a, z + b))) continue;
        const i0 = pos.length / 3; for (const [a, b] of [[0, 0], [0, G4], [G4, G4], [G4, 0]]) { const s = 0.88 + 0.12 * Math.sin((x + a) * 0.21) * Math.cos((z + b) * 0.17); pos.push(x + a, Math.max(0, sfHillHeight(x + a, z + b, B)) + 0.16, z + b); uv.push(0.5, 0.03); col.push(g0.r * s, g0.g * s, g0.b * s); }
        idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
        const tx = x + rnd4() * G4, tz = z + rnd4() * G4, wood = x > -432 ? 0.6 : 0.14;
        if (rnd4() < (lite ? wood * 0.4 : wood) && !nearGGRoad(tx, tz, 3) && ![...L.surround.boxes].some(([bx, bz, w, d]) => Math.abs(bx - tx) < w / 2 + 1 && Math.abs(bz - tz) < d / 2 + 1)) treeClump({ pos, uv, col, idx }, tx, Math.max(0, sfHillHeight(tx, tz, B) - 0.2), tz, green, rnd4);
      }
    }
    outskirtTrees([...L.surround.boxes, ...extra], { B, reach: lite ? 45 : 80, A: AX, C: CX, BU, BV, ST, wet: (x, z) => z < B.minZ || (x > B.maxX && z < B.maxZ - 30) || nearGGRoad(x, z, 4.5) || (freeway && freeway.crosses(x, z, 1.5, 1.5, 0, 9)) || isWater(x, z) || farWater.some((p) => pointInPoly(x, z, p.polygon)), y0: (x, z) => sfHillHeight(x, z, B), green: [0x6f7f4e, 0x4a5c38, 0x2b331f].map((h) => new THREE.Color(h)), into: { pos, uv, col, idx } });
    // Yerba Buena, where the Bay Bridge goes ashore: the landscape's hill (sfHillHeight) under woods, on scrub down to the
    // rocks. (A model's green dome stood beside the hill, two hills for one island, on a bare plate)
    const ybi = (L.surround.islands || []).find((i) => /yerba/i.test(i.name || '') && i.polygon?.length >= 3);
    if (ybi) {
      // (and the headland the Golden Gate lands on, whose rim had the city's street tile on it)
      const marin = (L.surround.islands || []).find((i) => /marin/i.test(i.name || '') && i.polygon?.length >= 3);
      for (const [isle, hue] of [[ybi, 0x565a3c], [marin, 0x9d9566]]) {
        if (!isle) continue;
        const g = polygonGeom(isle.polygon, 0.26, 1), p = g.attributes.position, i0 = pos.length / 3, scrub = new THREE.Color(hue);
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), 0.26, p.getZ(i)); uv.push(0.5, 0.03); col.push(scrub.r, scrub.g, scrub.b); }
        for (const i of g.index.array) idx.push(i + i0);
        g.dispose();
      }
      const green = [0x5f7044, 0x3d5232, 0x252e20].map((h) => new THREE.Color(h));
      /** Trees `step` apart in a polygon, where(x, z) of them. */
      const woods = (key, poly, step, where) => {
        const rnd = _seeded(key), xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]);
        for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
          const tx = x + (rnd() - 0.5) * step, tz = z + (rnd() - 0.5) * step;
          if (rnd() < where(tx, tz) && pointInPoly(tx, tz, poly)) treeClump({ pos, uv, col, idx }, tx, Math.max(0.2, sfHillHeight(tx, tz, B) - 0.3), tz, green, rnd);
        }
      };
      woods('yerba-buena', ybi.polygon, lite ? 8 : 4, (x, z) => (bridgeHead && bridgeHead.over(x, z) ? 0 : 0.72));
      // (on the headland scrub oak, in the folds of the hill; the top bare)
      if (marin) woods('marin', marin.polygon, lite ? 12 : 5.5, (x, z) => (nearGGRoad(x, z, 6) || sfHillHeight(x, z, B) < 0.5 ? 0 : Math.max(0, Math.sin(x * 0.055 + Math.sin(z * 0.03) * 2) * Math.cos(z * 0.06 - Math.sin(x * 0.02) * 2) * 1.3 - 0.1)));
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

  // ---- the hills past the bounds (sfLandscape.js: Pacific Heights, Twin Peaks and Mount Sutro, Potrero Hill,
  // Yerba Buena Island), one unlit mesh to the shore; the surround boxes stand on them (sfHillHeight).
  // Tagged as outer ground for the look layer (unlit shading, no painted windows on the slopes)
  {
    const hills = createSfHills(B, L.surround?.water || [], { lite });
    hills.userData.backdrop = false; hills.userData.outerGround = true;
    scene.add(hills);
  }

  // ---- the horizon: the Marin Headlands and Mount Tamalpais past the Golden Gate, Angel Island, the East Bay
  // hills with Mount Diablo behind, San Bruno Mountain to the south ----
  // (horizon.js; each at about 1.6x its true angular height)
  scene.add(horizonMesh('sf_horizon', [
    // the Marin Headlands (~280 m, 9 km), Mount Tamalpais behind (784 m, 20 km)
    { from: 274, to: 340, base: 14, rough: 0.3, clear: 0.42, peaks: [[290, 44, 10], [303, 54, 10], [316, 82, 11], [327, 56, 10]] },
    // Angel Island (240 m, 7 km) and Tiburon
    { from: 346, to: 378, base: 3, rough: 0.26, clear: 0.46, ends: 5, peaks: [[358, 52, 10], [369, 30, 8]] },
    // the Berkeley and Oakland hills (~500 m, 19 km), one long ridge, Mount Diablo over it
    { from: 10, to: 138, base: 24, rough: 0.26, clear: 0.36, ends: 14, peaks: [[30, 36, 14], [48, 45, 14], [62, 50, 14], [76.5, 62, 8], [90, 48, 14], [105, 42, 13], [120, 32, 12]] },
    // San Bruno Mountain (400 m, 11 km)
    { from: 172, to: 220, base: 8, rough: 0.24, clear: 0.42, ends: 10, peaks: [[190, 48, 12], [201, 62, 11]] },
  ], { rock: 0x7d7a60, forest: 0x47543f, az: SF_LOOK.az }));

  // The Golden Gate Bridge (sf-design's golden_gate_bridge at true proportions): too far for the world (6.5 km
  // west-north-west, past the ground plane), so it rides with the camera on the horizon ring like the hills, at its
  // true bearing from the middle of the map and 1.5x its true angular size, unlit in International Orange under the haze
  {
    const gg = L.detail?.goldenGateBridge || {}, kGG = _kit('golden_gate_bridge');
    if (kGG && !gg.inPlay) K.onTemplatesReady((sc0, get) => {
      const t = get(kGG);
      if (!t) return;
      const R1 = 1380, bearing = (gg.bearingDeg ?? 294) * Math.PI / 180, dist = (gg.distanceKm ?? 6.6) * 1000 * S;
      const c = t.clone(true);
      c.scale.setScalar(S * (R1 / dist) * 1.5);
      c.position.set(Math.sin(bearing) * R1, -2, -Math.cos(bearing) * R1);
      c.rotation.y = gg.rot ?? 1.4; // (the model's long axis is local X: the bridge runs a little east of north)
      c.updateMatrixWorld(true);
      const paint = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb8452c).lerp(new THREE.Color(SF_LOOK.statics.bg), 0.42), fog: false });
      c.traverse((o) => {
        if (!o.isMesh) return;
        const base = o.matrixWorld.clone();
        o.material = paint; o.frustumCulled = false; o.renderOrder = -1; o.castShadow = false; o.matrixAutoUpdate = false;
        o.onBeforeRender = (r, sc1, cam) => { o.matrixWorld.copy(base); o.matrixWorld.elements[12] += cam.matrixWorld.elements[12]; o.matrixWorld.elements[14] += cam.matrixWorld.elements[14]; };
      });
      c.matrixAutoUpdate = false;
      c.name = 'sf_golden_gate';
      scene.add(c);
    });
  }

  // ---- outer ground: the street grid under the surround (horizon.js) ----
  scene.add(outerGround({ rects: [[RX0, B.minX, RZ0, RZ1], [B.maxX, RX1, RZ0, RZ1], [B.minX, B.maxX, RZ0, B.minZ], [B.minX, B.maxX, B.maxZ, RZ1]], islands: shoals, polygonGeom, toU, toV, BU, BV, ST, lawn: '#5f6640' }));

  // ---- play-area barrier ----
  const barrier = LK.playLimit(scene, B);

  animators.push(K.makePigeonFlock(scene));
  instance();
  K.mergeStaticMeshes(scene);
  if (!lite) { let eye = null; K.onCamera(scene, (q) => { eye = q.position; }); stats.life = sfLife({ scene, world, animators, lite, camera: () => eye, steam: stats.quarters?.vents || [], gate: LMS.some((lm) => lm.id === 'golden_gate_bridge') ? { x: -340, z0: -395, z1: -850 } : null }); }

  // The people of the squares and pavements (sfPeople.js, townPeople.js)
  if (glb && L.survey && L.town) {
    const people = new TownPeople({ world, lite, walls: null }), houses = wallsOf(buildings), pier = (x, z) => piers?.on(x, z); people.walls = (x, z) => houses(x, z) || (isWater(x, z) && !pier(x, z)); people.ground = (x, z) => 0.045 + (pier(x, z) ? PIER_Y : 0);
    const free = (x, z) => x > B.minX + 1 && x < B.maxX - 1 && z < B.maxZ - 1 && !onRing(x, z) && !inRingBox(x, z, 1, 1) && !people.walls(x, z) && (!streets.on(x, z, 0.1) || !!L.town.onKerb?.(x, z)) && !(transit?.near?.(x, z, 0.5));
    stats.people = peopleTown({ people, J: L.survey, roads: L.roads, parks: L.parks, lite, lean: !Q_HIGH, free, deck: (x, z) => (pier(x, z) ? PIER_Y : 0), buildings, inside: pointInPoly }); people.build(scene);
    if (!lite) { const hard = new Trample(false); stats.stopSigns = stopSigns(stopPosts, hard, smooth, free); hard.build(scene, world); }
    animators.push(people); if (world) { world.people = people; const prev = world.crowdHit; world.crowdHit = (x, z, r2) => people.hit(x, z, r2) + (prev ? prev(x, z, r2) : 0); }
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
  K.setPedCfg({ blocked: (x, z) => isWater(x, z) || onRing(x, z), bounds: B, spawn: sidewalkPoint });

  return {
    buildings, grid, bodiesIM, cityAnimators: animators,
    cityRadius: Math.max(B.maxX - B.minX, B.maxZ - B.minZ) / 2,
    level: 'sf', bounds: { ...B }, center: { x: cxB, z: czB },
    spawn: { ...L.spawn }, isWater, barrier, landPoint: sidewalkPoint,
    mapWater: L.water.map((w) => ({ kind: w.kind, polygon: w.polygon, holes: w.holes })),
    enemySpawns: L.enemySpawns, duelSpawns: L.duel, soldierSpawn: L.soldier, ringSite: L.ring,
  };
}
