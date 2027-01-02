// Washington DC: the National Mall from the Lincoln Memorial to the Capitol,
// the White House and the Ellipse, the Tidal Basin and the Potomac edge,
// built from assets/levels/dc_layout.json (Chicago's schema: game units,
// 0.2 u/m, +X east, +Z south). Follows buildChicago's structure and shares
// its helpers, materials, water and ring (chicago.js LEVEL_KIT,
// chicago_water.js, chicago_arena.js at the layout's ring site); the DC
// specifics are the Mall's elm rows and gravel walks, the federal-stone
// block kit, the monuments' massing and the low skyline backdrop.
import * as THREE from 'three';
import { LEVEL_KIT as LK } from './chicago.js';
import { dcGround, dcFacade, tickDcMaterials, createDcTrees, dcWater } from './dcMaterials.js';
import { configureChicagoWear } from './chicagoMaterials.js';
import { isMobile, Q_HIGH, Q_LOW } from '../quality.js';
import { mapFile, mapFilesAhead } from '../assetCache.js';
import { furnitureUPM } from '../scale.js';
import { parkCars } from './parkedCars.js';
import { apart, driven, keepClear, lanesInLayout, lookAhead } from './dcLanes.js';
import { cityLights } from './signals.js';
import { crown } from './outskirts.js';
import { nycGround } from './nycMaterials.js';
import { splashPool } from './chicago_harbor.js';
import { bakeShoreField, makeWaterMaterial, waterUniforms, waterFX } from './chicago_water.js';
import { buildArena, arenaNoTree, setArenaSite } from './chicago_arena.js';
import { setLookLayerKey } from '../look.js';
import { DC_LOOK } from './dcLook.js';
import { DC_BASE, DC_LANDMARK_GLBS, DC_GENERIC_GLBS, DC_TOWN_GLBS, DC_PROP_GLBS, DC_VEHICLE_GLBS, DC_KIT_GLBS } from './dcManifest.js';
import { DC_MEMORIALS } from './dcMemorials.js';
import { DC_HEROES, DC_HEROES_FAR } from './dc_heroes.js';
import { settleLots } from './lots.js';
import { siteBuilt, builtOf, builtModel, madeProp, TAKEN } from './dcBuildings.js';
import { clearTheLine, buildRail, inYard } from './dcRail.js';
import { buildFreeways, tunnelMouths } from './dcFreeways.js';
import { buildChinatown } from './dcChinatown.js';
import { layStreetThings } from './dcStreets.js';
import { layGreens } from './dcGreens.js';
import { edgeRoads, buildEdge } from './dcEdge.js';
import { sky } from './dcSky.js';
import { GONE, buildYards, markLots } from './dcYards.js';
import { hangFronts } from './dcFronts.js';
import { layGrounds } from './dcGrounds.js';
import { houseOn } from './dcLots.js';
import { PARKS_URL, survey, layParks, grounds } from './dcParks.js';
import { sites } from './dcSites.js';
import { HERE, OPEN, buildMonuments } from './dcMonuments.js';
import { buildSquares, onTheKerb } from './dcSquares.js';
import { standVehicles } from './dcStanding.js';
import { buildWaterfront } from './dcWaterfront.js';
import { buildHonor } from './dcHonor.js';
import { TownPeople, loadTownPeople, wallsOf } from './townPeople.js';
import { loadStatues } from './dcStatues.js';
import { peopleTown } from './dcPeople.js';
const _TINT = { get() { return _stoneOf(this.glbUrl || this._pick); } };

// Real buildings from tools/chicago_buildings (KAIJU_CITY=dc): one-off models at true size on their
// own footprints, each replacing the layout's kit blocks it lists. Desktop only unless marked.
// (what dcBuildings.js makes in code has no model to fetch)
const _HEROES = DC_HEROES.filter((h) => !(isMobile && h.desktopOnly) && !h.replaces.some((id) => TAKEN.has(id)));
for (let i = DC_LANDMARK_GLBS.length - 1; i >= 0; i--) if (builtOf(DC_LANDMARK_GLBS[i].id)) DC_LANDMARK_GLBS.splice(i, 1);
for (const h of _HEROES) DC_LANDMARK_GLBS.push({ id: h.id, file: h.file, trueHeightM: h.trueHeightM, exact: true, atOrigin: true, lod1: false, ready: true, far: h.far, stone: parseInt(h.stone || 'd8d2c2', 16) });

// The cartographer's layout once delivered; the integrator's placeholder until then
const LAYOUT_URL = './assets/levels/dc_layout.json';
// The cartographer's tree survey ([x, z, kind, osm]: elm / cherry / park / street)
const TREES_URL = './assets/levels/dc_trees.json';
// Where the traffic lights are, from the survey (tools/build_chicago_signals.py): { signals: [[x, z], ...] }
const SIGNALS_URL = './assets/levels/dc_signals.json';
// (Columbus Circle: three corners between its lanes were left as splinters of pavement out in the carriageway; asphalt over them)
const CIRCLE = [[[387.4, -200.9], [393, -200.9]], [[423.6, -190.9], [430.6, -191.1]], [[412.2, -177.8], [417.8, -178.2]], [[381.6, -195.9], [385.8, -198.1]]];
// (the feet of the Agriculture's two bridges over Independence Avenue, a traffic light on the corner of 12th Street: no lane is driven through them)
const IN_THE_WAY = [{ x: -21.7, z: 9.7 }, { x: 21.4, z: 9.55 }, { x: 36.18, z: -150.92 }];
// (five signals that found no kerb within reach stood out in the junction, or on a ramp: they look for another corner)
const NO_POST = [[288.1, 94], [360.8, 189.1], [-302.6, -174.9], [345, -87]];
const WAYS = { rail: './assets/levels/dc_rail.json', freeways: './assets/levels/dc_freeways.json', lanes: './assets/levels/dc_lanes.json', streets: './assets/levels/dc_streets.json', fronts: './assets/levels/dc_fronts.json', grounds: './assets/levels/dc_grounds.json', greens: './assets/levels/dc_greens.json', edge: './assets/levels/dc_edge.json' };
// Dressing detail (the Monument's flag circle; the WWII Memorial is its GLB)
const DETAIL_URL = './assets/levels/dc_mall_detail.json';
/** The Title Match belt on DC (mat, banners, HUD). */
export const DC_TITLE = 'NATIONAL MALL HEAVYWEIGHT CHAMPIONSHIP';

let _layout = null;
/** Fetch the layout once (revalidated, so an updated JSON is picked up). */
export async function loadDcLayout() {
  if (_layout) return _layout;
  mapFilesAhead(LAYOUT_URL, TREES_URL, PARKS_URL, DETAIL_URL, SIGNALS_URL, ...Object.keys(WAYS).filter((k) => !(isMobile && k === 'grounds')).map((k) => WAYS[k]));
  const r = await mapFile(LAYOUT_URL);
  if (!r.ok) throw new Error(`dc layout: HTTP ${r.status}`);
  const raw = await r.json();
  siteBuilt(raw, isMobile);
  if (_HEROES.length) {
    const gone = new Set(_HEROES.flatMap((h) => h.replaces));
    raw.buildings = raw.buildings.filter((o) => !gone.has(o.id));
    raw.landmarks = [...raw.landmarks, ..._HEROES.map((h) => ({ id: h.id, name: h.name, x: h.x, z: h.z, rot: 0, w: h.w, d: h.d, height: h.height, heightMetres: h.heightMetres, kind: 'building' }))];
  }
  // (the tunnel under the Mall's east end is not a road on the grass over it, and each way of a freeway is as wide as it is:
  //  widened like the avenues the Southwest Freeway and its ramps ran together into one sheet of asphalt)
  raw.roads = raw.roads.filter((r) => !/tunnel/i.test(r.name || ''));
  // (the park service's yard on the golf course: rows of sheds askew to the grid, two or three units apart. Filled with houses that
  // stand square they were one huddle, wall in wall: the two outer rows are left)
  const yard = new Set(['b1864', 'b1865', 'b1878', 'b1880']);
  raw.buildings = raw.buildings.filter((o) => !yard.has(o.id));
  // (the two circles below the Capitol: their lanes, drawn as wide as an avenue's, ran under the monuments; they go round further out, as in
  //  life, and the monuments stand on islands of five yards' paving)
  for (const [x, z, id] of [[306.4, -58.6, 'road_1658'], [306.4, -21.9, 'road_1663']]) {
    const out = (p) => { const d = Math.hypot(p[0] - x, p[1] - z); return d > 3 && d < 4 ? [x + (p[0] - x) * 4.25 / d, z + (p[1] - z) * 4.25 / d] : p; };
    for (const r of raw.roads) if (r.points.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4)) { r.points = r.points.map(out); if (r.id === id) r.width = 3.2; }
    if (raw.roadGraph) { raw.roadGraph.nodes = raw.roadGraph.nodes.map(out); for (const e of raw.roadGraph.edges) if (e.points.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4)) { e.points = e.points.map(out); if (e.road === id) e.width = 3.2; } }
  }
  _layout = LK.normalizeLayout(raw, { freeway: 5, least: { side: 1.3, h: 1.1 } });
  if (!isMobile) _layout.plain = _HEROES.map((h) => ({ id: h.id, name: h.name, hm: h.heightMetres, stone: parseInt(h.stone || 'd8d2c2', 16), x: h.x, z: h.z, file: h.file })); // (the blocks whose ground floors dcGrounds.js lays)
  clearTheLine(_layout); _layout.buildings = _layout.buildings.filter((b) => !GONE.has(b.id)); // (the railway's bed: dcRail.js; the filling station: dcYards.js)
  // (what stands in a landmark, or whole in another lot, is not built, and a lot a house wide gets a house: lots.js)
  const oneOff = new Set(_HEROES.map((h) => h.id));
  _layout.buildings = settleLots(_layout, { made: (lm) => !oneOff.has(lm.id) && !(builtOf(lm.id) && lm.kind === 'building' && builtOf(lm.id).name), keep: (o) => o.podiumOf });
  const pt = (p) => (p ? { x: +p.x, z: +p.z, rot: p.rot !== undefined ? +p.rot : undefined } : null);
  // DC extras: the ring site, VS spawns, the Lone Soldier start, wave entry points
  _layout.ring = pt(raw.ring);
  _layout.duel = raw.duel ? { a: pt(raw.duel.a), b: pt(raw.duel.b) } : null;
  _layout.soldier = pt(raw.soldier);
  _layout.approaches = (raw.approaches || []).map((p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.z]));
  // Optional: the parks are scattered procedurally without it
  try {
    const tr = await mapFile(TREES_URL);
    if (tr.ok) _layout.trees = (await tr.json()).trees || null;
  } catch (e) { /* no tree survey */ }
  try { // (the parks as surveyed: their ground, trees and furniture; without it, plain lawns)
    const pk = await mapFile(PARKS_URL);
    if (pk.ok) _layout.survey = await pk.json();
  } catch (e) { /* plain lawns */ }
  try {
    const dr = await mapFile(DETAIL_URL);
    if (dr.ok) _layout.detail = await dr.json();
  } catch (e) { /* no detail */ }
  try {
    const sg = await mapFile(SIGNALS_URL);
    if (sg.ok) _layout.signals = (await sg.json()).signals;
  } catch (e) { /* no traffic lights */ }
  const folk = Promise.all([loadTownPeople(), loadStatues()]); // (the people of the streets: dcPeople.js; the figures of the monuments)
  for (const k in WAYS) if (!(isMobile && k === 'grounds')) try { // (the railway; the freeways as they stand on their piers: without the file they lie on the ground)
    const f = await mapFile(WAYS[k]);
    if (f.ok) _layout[k] = await f.json();
  } catch (e) { /* none */ }
  if (_layout.edge) edgeRoads(_layout);
  if (_layout.lanes) lanesInLayout(_layout, _layout.lanes);
  await folk;
  return _layout;
}

// --------------- GLB assets (dcManifest.js) ---------------
const _ok = (g) => g.ready && !(isMobile && g.desktopOnly);
const _landmarkGLB = (id) => DC_LANDMARK_GLBS.find((g) => g.ready && (g.ids ? g.ids.includes(id) : g.id === id));
const _kit = (id) => (DC_KIT_GLBS[id]?.ready ? DC_BASE + DC_KIT_GLBS[id].file : null);
// Until DC's own block kit is ready: Chicago's stone and brick commercial
// pieces (no glass towers: DC is limestone under a height limit)
const CHI_STONE = /gen_low_limestone_block|gen_low2_bank|gen_low2_chicago_school|gen_low_terracotta_office|gen_low2_terracotta_comm|gen_mid_deco_setback|gen_low2_modern_mid|gen_short_brick_hotel|gen_low_brick_loft/;
function _kitDefs() {
  const own = DC_GENERIC_GLBS.filter(_ok).map((g) => ({ ...g, url: DC_BASE + g.file }));
  if (own.length) return own;
  return LK.genericGLBs.filter((g) => _ok(g) && CHI_STONE.test(g.file)).map((g) => ({ ...g, url: LK.base + g.file }));
}
// DC's ceiling (~40 m above the street on most blocks): the kit's tall
// bucket folds into medium, medium into short where a bucket is empty
// fedTri: the red-tile Federal Triangle family (dcManifest fedTri: true), only
// on the blocks between Constitution and Pennsylvania Aves, 15th to 6th St
function _bucketDefs(bucket, fedTri = false) {
  const all = _kitDefs(), tri = all.filter((g) => g.fedTri);
  if (fedTri && tri.length) return tri;
  const defs = all.filter((g) => !g.fedTri);
  for (const b of [bucket, 'medium', 'short', 'low']) {
    const list = defs.filter((g) => g.bucket === b);
    if (list.length) return list;
  }
  return defs;
}
const _town = DC_TOWN_GLBS.filter((g) => !(isMobile && g.desktopOnly));
/** What a low lot may be filled with: the pieces about as tall in life as the lot (a kit office is no smaller than 27 m:
 *  below that it is a shrunken palace), seven of them dealt by the lot's own stream, the ones next door left out. */
function _lowHand(h, avoid, rnd) {
  const all = [..._bucketDefs('low').map((g) => ({ ...g, hM: g.trueM?.[1] || 25 })), ..._town];
  const near = all.filter((g) => h / (g.hM * 0.2) > 0.66 && h / (g.hM * 0.2) < 1.5 && (!g.maxH || h <= g.maxH));
  const own = near.length >= 3 ? near : _town;
  const other = own.filter((g) => !avoid.has(g.url)), list = (other.length >= 3 ? other : own).filter((g) => rnd() < (g.share ?? 1));
  return (list.length ? list : own).map((g) => [g.url, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 7).map((e) => e[0]);
}
/** One kit url for a block of height h (rnd: the block's own seeded random, so a
 *  building gets the same piece every run; avoid: urls standing next door). */
function _pickGeneric(h, avoid, rnd = Math.random, fedTri = false) {
  const all = _bucketDefs(LK.bucket(h), fedTri);
  const fit = all.filter((g) => !g.maxH || h <= g.maxH);
  const own = fit.length ? fit : all;
  const ok = avoid ? own.filter((g) => !avoid.has(g.url)) : own;
  const list = ok.length ? ok : own;
  const share = (g) => (fedTri ? 1 : g.share ?? 1);
  let r = rnd() * list.reduce((a, g) => a + share(g), 0);
  for (const g of list) { r -= share(g); if (r < 0) return g.url; }
  return list[list.length - 1]?.url || null;
}
// The stone a fallen building's debris and rubble take (city.js tints DC's
// marble chunks with it): a manifest entry's `stone` (0xRRGGBB) when given,
// else by the model's name
const STONE = { marble: 0xd6d0c4, limestone: 0xcdbfa4, sandstone: 0x86493e, brick: 0x8a4a3a, concrete: 0xa9a397 };
function _stoneOf(file) { // (asked at every collapse: found once per file)
  let stone = _stones.get(file);
  if (stone === undefined) _stones.set(file, (stone = _findStone(file)));
  return stone;
}
const _stones = new Map();
const _spot = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
function _findStone(file) {
  const all = [...DC_LANDMARK_GLBS, ...DC_GENERIC_GLBS, ...DC_TOWN_GLBS, ...Object.values(DC_KIT_GLBS)];
  const def = all.find((g) => g.file === file || g.url === file || DC_BASE + g.file === file);
  if (def && def.stone != null) return def.stone;
  const f = String(file);
  return /castle|arts_industries/.test(f) ? STONE.sandstone : /brick|holocaust/.test(f) ? STONE.brick
    : /brutal|office|hoover|labor|hirshhorn/.test(f) ? STONE.concrete
    : /fedtri|fed_plain|beaux|archives|treasury|limestone|interior|state|commerce|epa|irs|doj|union|library|eeob|post_office/.test(f) ? STONE.limestone : STONE.marble;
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

/** Building GLB urls the DC level loads. */
export function dcBuildingGLBs() {
  return [...new Set([
    ...DC_LANDMARK_GLBS.filter((g) => g.ready).map((g) => DC_BASE + g.file),
    ...Object.keys(DC_KIT_GLBS).filter((id) => !(isMobile && DC_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean),
    ..._kitDefs().map((g) => g.url), ..._town.map((g) => g.url),
  ])];
}
/** GLB urls with a <name>_lod1.glb twin on disk. */
export function dcLod1GLBs() {
  return [...DC_LANDMARK_GLBS.filter((g) => g.ready && g.lod1 !== false).map((g) => DC_BASE + g.file),
    ...Object.keys(DC_KIT_GLBS).filter((id) => DC_KIT_GLBS[id].lod1 !== false).map(_kit).filter(Boolean),
    ...DC_GENERIC_GLBS.filter((g) => _ok(g) && g.lod1 !== false).map((g) => DC_BASE + g.file),
    ...DC_PROP_GLBS.filter((p) => p.ready && p.lod1 !== false).map((p) => DC_BASE + p.file),
    ...DC_VEHICLE_GLBS.filter((v) => v.ready && v.lod1 !== false).map((v) => v.url)];
}
/** DC-only street props as [{ name, url }]. */
export function dcPropGLBs() {
  return DC_PROP_GLBS.filter((p) => p.ready).map((p) => ({ name: p.name, url: DC_BASE + p.file }));
}
/** DC-only vehicle defs for loadCarTemplates. */
export function dcVehicleGLBs() {
  return DC_VEHICLE_GLBS.filter((v) => v.ready).map((v) => ({ ...v, levels: ['dc'] }));
}

// --------------- materials ---------------
let _D = null;
/** DC's own surfaces on top of the shared (Chicago) set: marble, the Mall's gravel walks. */
function dcMats(M) {
  if (_D) return _D;
  const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  _D = {
    marble: std(0xe4e0d6, 0.62), marbleShade: std(0xc9c4b8, 0.7), sandstone: std(0x8e4b3c, 0.9),
    roofLead: std(0x5c6168, 0.7, 0.2), domeWhite: std(0xe9e6de, 0.55), bronzeDark: std(0x3c3428, 0.5, 0.5),
    limestone: std(0xd6cdb8, 0.85), roofTile: std(0x8a5446, 0.88), granite: std(0x8f8a82, 0.8),
    flag: std(0xb8323c, 0.8),
    gravel: dcGround(new THREE.MeshStandardMaterial(), 'gravel'),
  };
  for (const m of Object.values(_D)) m.userData.shared = true;
  return _D;
}

// --------------- procedural landmark massing ---------------
// Each returns a Group centred on (0, 0), base at y = 0, h the tallest
// point, inside roughly w (x) by d (z). Stand-ins until a GLB is ready.
const BUILDERS = {
  monument(h, w, d, M, D) {
    // Marble obelisk: a square shaft tapering to 0.63 of its base, pyramidion on top
    const m = new LK.Massing();
    const r0 = w / Math.SQRT2, shaft = h * 0.9;
    m.add(D.marble, new THREE.CylinderGeometry(r0 * 0.63, r0, shaft, 4, 1), 0, shaft / 2, 0, Math.PI / 4);
    m.add(D.marble, new THREE.ConeGeometry(r0 * 0.63, h - shaft, 4), 0, shaft + (h - shaft) / 2, 0, Math.PI / 4);
    m.box(D.marbleShade, w * 2.4, 0.2, d * 2.4); // the plaza step
    return m.build();
  },
  capitol(h, w, d, M, D) {
    // Long axis north-south (d): the central block, the two wings, the
    // cast-iron dome on its colonnaded drum, the lantern and the statue
    const m = new LK.Massing();
    const roof = h * 0.24;
    m.box(D.marble, w * 0.55, roof, d * 0.34);
    for (const s of [-1, 1]) {
      m.box(D.marble, w * 0.62, roof * 0.92, d * 0.27, 0, 0, s * d * 0.36);
      m.box(D.marbleShade, w * 0.3, roof * 0.7, d * 0.12, w * 0.12, 0, s * d * 0.19); // connecting corridors
    }
    // East portico (+X)
    m.box(D.marble, w * 0.18, roof * 0.95, d * 0.16, w * 0.33, 0);
    m.add(D.marble, new THREE.ConeGeometry(w * 0.12, roof * 0.25, 3), w * 0.33, roof + roof * 0.12, 0, Math.PI / 2, 0, Math.PI / 2, 1, 1, d * 0.6 / w);
    const rd = Math.min(w, d) * 0.3;
    m.cyl(D.marble, rd * 1.05, rd * 1.1, roof * 0.35, 24, 0, roof);
    m.cyl(D.domeWhite, rd * 0.9, rd * 0.95, h * 0.16, 24, 0, roof + roof * 0.35);
    const yd = roof + roof * 0.35 + h * 0.16;
    m.add(D.domeWhite, new THREE.SphereGeometry(rd * 0.92, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, yd, 0, 0, 0, 0, 1, 1.15, 1);
    m.cyl(D.domeWhite, rd * 0.18, rd * 0.2, h * 0.08, 12, 0, yd + rd * 1.0);
    m.cyl(D.bronzeDark, rd * 0.04, rd * 0.07, h - (yd + rd * 1.0 + h * 0.08), 6, 0, yd + rd * 1.0 + h * 0.08);
    return m.build();
  },
  lincoln(h, w, d, M, D) {
    // Doric temple: a stepped podium, 36 columns round the cella, the attic
    const m = new LK.Massing();
    const pod = h * 0.18, col = h * 0.55, att = h - pod - col;
    m.box(D.marbleShade, w * 1.08, pod * 0.5, d * 1.08);
    m.box(D.marble, w, pod, d);
    m.box(D.marbleShade, w * 0.72, col, d * 0.8, 0, pod);
    const nx = 6, nz = 12, r = Math.min(w, d) * 0.035;
    for (let i = 0; i < nz; i++) for (const s of [-1, 1]) m.cyl(D.marble, r, r * 1.1, col, 8, s * w * 0.44, pod, -d * 0.45 + i * d * 0.9 / (nz - 1));
    for (let i = 1; i < nx - 1; i++) for (const s of [-1, 1]) m.cyl(D.marble, r, r * 1.1, col, 8, -w * 0.44 + i * w * 0.88 / (nx - 1), pod, s * d * 0.45);
    m.box(D.marble, w * 0.96, att * 0.55, d * 0.97, 0, pod + col);
    m.box(D.marble, w * 0.8, att * 0.45, d * 0.85, 0, pod + col + att * 0.55);
    return m.build();
  },
  jefferson(h, w, d, M, D) {
    // Round Pantheon temple: circular podium, peristyle, low dome, a north portico
    const m = new LK.Massing();
    const R = Math.min(w, d) / 2, pod = h * 0.2, col = h * 0.38;
    m.cyl(D.marbleShade, R, R * 1.04, pod, 32);
    m.cyl(D.marbleShade, R * 0.62, R * 0.64, col, 24, 0, pod);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      m.cyl(D.marble, R * 0.03, R * 0.034, col, 8, Math.cos(a) * R * 0.82, pod, Math.sin(a) * R * 0.82);
    }
    m.cyl(D.marble, R * 0.86, R * 0.86, col * 0.18, 32, 0, pod + col);
    m.add(D.domeWhite, new THREE.SphereGeometry(R * 0.66, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, pod + col * 1.18, 0, 0, 0, 0, 1, (h - pod - col * 1.18) / (R * 0.66), 1);
    m.box(D.marble, R * 0.7, col * 1.1, R * 0.5, 0, pod, -R * 0.95);
    return m.build();
  },
  white_house(h, w, d, M, D) {
    // Aquia sandstone painted white: the residence, the south portico (+Z), the north portico
    const m = new LK.Massing();
    const body = h * 0.82;
    m.box(D.domeWhite, w, body, d);
    m.box(D.roofLead, w * 0.96, h - body, d * 0.9, 0, body);
    m.cyl(D.domeWhite, d * 0.42, d * 0.42, body * 0.95, 20, 0, 0, d * 0.5);
    m.box(D.domeWhite, w * 0.2, body * 0.95, d * 0.25, 0, 0, -d * 0.6);
    return m.build();
  },
  castle(h, w, d, M, D) {
    // Red Seneca sandstone, Norman towers
    const m = new LK.Massing();
    const body = h * 0.45;
    m.box(D.sandstone, w, body, d * 0.6);
    m.box(D.sandstone, w * 0.25, body * 1.15, d * 0.95, -w * 0.2);
    m.box(D.sandstone, w * 0.06, h, w * 0.06, -w * 0.02, 0, -d * 0.25);
    m.box(D.sandstone, w * 0.08, h * 0.8, w * 0.08, w * 0.12, 0, d * 0.22);
    m.box(D.sandstone, w * 0.07, h * 0.7, w * 0.07, -w * 0.38, 0, 0);
    for (const s of [-1, 1]) m.add(D.roofLead, new THREE.ConeGeometry(w * 0.05, h * 0.18, 4), s * w * 0.46, body + h * 0.09, 0, Math.PI / 4);
    return m.build();
  },
  federal(h, w, d, M, D) {
    // Federal Triangle / Southwest block: a limestone body on a granite base,
    // a cornice, and (on the big ones) a red tile hipped roof
    const m = new LK.Massing();
    const roof = w * d > 300 ? h * 0.16 : 0, body = h - roof;
    m.box(D.granite, w, body * 0.12, d);
    m.box(D.limestone, w * 0.98, body * 0.88, d * 0.98, 0, body * 0.12);
    m.box(D.marbleShade, w * 1.01, body * 0.05, d * 1.01, 0, body * 0.95);
    // (a 4-sided frustum turned to the axes, then stretched to the block)
    if (roof) m.add(D.roofTile, new THREE.CylinderGeometry(Math.SQRT1_2 * 0.55, Math.SQRT1_2, roof, 4, 1).rotateY(Math.PI / 4), 0, body + roof / 2, 0, 0, 0, 0, w * 0.98, 1, d * 0.98);
    return m.build();
  },
  memorial(h, w, d, M, D) {
    // A small memorial or statue group: a granite plinth and a marble or bronze piece
    const m = new LK.Massing();
    m.box(D.granite, w, Math.min(h, 0.3), d);
    if (h > 0.6) m.box(h > 2 ? D.bronzeDark : D.marble, Math.min(w, d) * 0.35, h - 0.3, Math.min(w, d) * 0.35, 0, 0.3);
    return m.build();
  },
  museum(h, w, d, M, D) {
    // Beaux-Arts museum block: base, colonnade face, attic, a central dome where it is big
    const m = new LK.Massing();
    m.box(D.marble, w, h * 0.75, d);
    m.box(D.marbleShade, w * 0.92, h * 0.12, d * 0.92, 0, h * 0.75);
    if (w * d > 400) m.add(D.domeWhite, new THREE.SphereGeometry(Math.min(w, d) * 0.18, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, h * 0.87, 0, 0, 0, 0, 1, 0.7, 1);
    return m.build();
  },
};
const BUILDER_ALIASES = [
  ['monument', 'monument'], ['capitol', 'capitol'], ['lincoln', 'lincoln'], ['jefferson', 'jefferson'],
  ['white_house', 'white_house'], ['whitehouse', 'white_house'], ['castle', 'castle'], ['smithsonian_institution', 'castle'],
  ['museum', 'museum'], ['gallery', 'museum'], ['archives', 'museum'], ['nmah', 'museum'], ['nmai', 'museum'], ['nmnh', 'museum'],
  ['nasm', 'museum'], ['hirshhorn', 'museum'], ['arts_industries', 'castle'], ['freer', 'museum'], ['loc_', 'museum'], ['union_station', 'museum'],
  ['eeob', 'federal'], ['kennedy', 'federal'],
];
function _builderFor(id) {
  const s = String(id || '').toLowerCase();
  for (const [k, b] of BUILDER_ALIASES) if (s.includes(k)) return BUILDERS[b];
  return null;
}

// --------------- the builder ---------------
export function buildDc(scene, world, opts, K) {
  const L = _layout;
  if (!L) throw new Error('buildDc: layout not loaded (call loadLevelData first)');
  const M = LK.mats(), D = dcMats(M);
  const { ribbon, polygonGeom, quadAlong, pointInPoly, distToPolyline } = LK;
  const buildings = [];
  const grid = new K.BuildingGrid(60);
  const lite = !!opts.lite;
  const glb = opts.glb !== undefined ? !!opts.glb : !lite;
  K.setBuildingLite(lite);
  setLookLayerKey('dc', DC_LOOK.key, DC_LOOK.az); // (dc-design's light: dcLook.js)
  const smallCull = glb && lite ? { px: 3, maxH: 2, keep: /tree|lamp|flagpole/i } : null;
  const instance = () => K.instanceStaticClones(scene, !glb ? Infinity : lite ? 240 : 120, lite ? 185 : 150, smallCull);
  K.setBuildingTile(!glb || lite ? Infinity : 400, 0, !glb || lite ? 0 : Infinity); // (the street kit's light pieces: one draw each for the whole map)
  const B = L.bounds;
  const S = L.scale || 0.2;
  const cxB = (B.minX + B.maxX) / 2, czB = (B.minZ + B.maxZ) / 2;
  const animators = [];
  const makeParkTree = createDcTrees(K, lite, glb);
  K.onTemplatesReady((sc, get) => {
    for (const g of [..._kitDefs(), ..._town.map((t) => ({ ...t, file: t.url })), ...DC_LANDMARK_GLBS.filter((d) => d.ready).map((d) => ({ ...d, url: DC_BASE + d.file }))]) {
      get(g.url)?.traverse((o) => {
        if (!o.isMesh) return;
        // A model's own pool surface (the WWII Memorial's Rainbow Pool): the layout's water stands
        // there (hidden on the material, which the placed instances share with the template)
        if (/^water$/i.test(o.material?.name || '')) { o.material.visible = false; return; }
        for (const m of [].concat(o.material)) dcFacade(m, g.file);
      });
    }
  });
  const surfaceWear = configureChicagoWear(null, L.paths, lite);
  if (world) world.chicagoSurfaceWear = surfaceWear;
  animators.push({ update(dt, time) { tickDcMaterials(time); } });
  const SW_TILE = K.TILE.SIDEWALK, ASPHALT_TILE = 2;
  const MAJOR_W = 6.9, SIDEWALK_W = 1.2, PS = 0.8;
  const ring = opts.mode === 'wrestling' && L.ring ? L.ring : null;
  // A grandstand that would stand on a landmark (the Monument south of the
  // ring site) is left out; standing room takes that side (chicago_arena.js)
  const lmBox = (lm) => {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    return [lm.x, lm.z, (lm.w * c + lm.d * s) / 2, (lm.w * s + lm.d * c) / 2];
  };
  const STAND_REL = { n: [-42, 14, -76, -50], s: [-42, 42, 50, 76] }; // x0, x1, z0, z1 from the ring centre
  const standsFree = (id) => {
    const [x0, x1, z0, z1] = STAND_REL[id];
    return !L.landmarks.some((lm) => {
      if (lm.kind === 'prop' && lm.h < 4) return false; // small memorials and markers give way
      const [x, z, hw, hd] = lmBox(lm);
      return x + hw > ring.x + x0 && x - hw < ring.x + x1 && z + hd > ring.z + z0 && z - hd < ring.z + z1;
    });
  };
  if (ring) setArenaSite({ x: ring.x, z: ring.z, title: DC_TITLE, place: 'THE NATIONAL MALL', fountain: false, stands: ['n', 's'].filter(standsFree).join(''), east: 17, west: 5, gate: false, flag: 'dc' });
  const ringPoly = ring ? arenaNoTree() : null;
  // Landmarks only give way to the venue's structures: the mat, the entrance
  // gate's legs, the big screens, the grandstands built (from the ring centre,
  // chicago_arena.js; a corner clipped by under 1.5u stays), and small props inside the venue
  // (setArenaSite above: the runway shortened 17u (its end clear of Commerce's west face), the west screens pulled in 5u and no entrance
  // gateway, which stood where the chase camera sits at the bell: the site is 106u between DAR Hall and Commerce)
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
    const rep = GROUND / (L.greens ? 2.4 : 6);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND, 1, 1), new THREE.MeshStandardMaterial({
      map: K.loadTileTex('sidewalk_color.jpg', rep, rep), normalMap: K.loadDataTex('sidewalk_normal.jpg', rep, rep),
      normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: K.loadDataTex('sidewalk_roughness.jpg', rep, rep),
      roughness: 0.95, color: L.greens ? 0xb2aea4 : 0x9c9a94,
    }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cxB, 0, czB);
    ground.receiveShadow = true;
    ground.renderOrder = 1;
    ground.matrixAutoUpdate = false; ground.updateMatrix();
    scene.add(ground);
  }

  // ---- water: the Potomac edge, the Tidal Basin, the reflecting pools ----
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
  // Rivers that run off the map (the Potomac, the Washington Channel) carry on
  // past the bounds: where a polygon lies along an edge, a plane runs out
  // from that stretch of the edge to the horizon ([x0, z0, x1, z1] rects)
  const farWater = [];
  for (const w of L.water) {
    if (w.kind === 'pond') continue;
    const ring = w.polygon, n = ring.length;
    for (const [side, on, along] of [
      ['w', (p) => p[0] <= B.minX + 1.5, 1], ['e', (p) => p[0] >= B.maxX - 1.5, 1],
      ['n', (p) => p[1] <= B.minZ + 1.5, 0], ['s', (p) => p[1] >= B.maxZ - 1.5, 0]]) {
      // contiguous runs of vertices on this edge
      const start = ring.findIndex((p) => !on(p));
      if (start < 0) continue;
      let run = [];
      for (let k = 1; k <= n; k++) {
        const p = ring[(start + k) % n];
        if (on(p)) { run.push(p[along]); continue; }
        if (run.length >= 2) {
          // (the river runs north-south: on a side edge only the rest of its width, ~80u, lies past the map)
          const a = Math.min(...run), b = Math.max(...run), F = 1000, Fw = 80;
          farWater.push(side === 'w' ? [B.minX - Fw, a, B.minX + 0.5, b] : side === 'e' ? [B.maxX - 0.5, a, B.maxX + Fw, b]
            : side === 'n' ? [a, B.minZ - F, b, B.minZ + 0.5] : [a, B.maxZ - 0.5, b, B.maxZ + F]);
        }
        run = [];
      }
    }
  }
  if (L.edge?.south) farWater.push([426, L.edge.south[3] + 0.6, B.maxX + 300, L.edge.south[3] + 76]); // (the Anacostia, behind the ballpark)
  if (L.water.length) {
    const shore = [[], [], []], waterMeshes = [];
    for (const [x0, z0, x1, z1] of farWater) {
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M.water);
      fm.rotation.x = -Math.PI / 2;
      fm.position.set((x0 + x1) / 2, 0.19, (z0 + z1) / 2);
      fm.matrixAutoUpdate = false; fm.updateMatrix();
      scene.add(fm);
      waterMeshes.push(fm);
    }
    const inStreet = LK.roadIndex(L.roads, SIDEWALK_W, 0);
    const onEdge = (p) => p[0] >= B.maxX - 0.5 || p[0] <= B.minX + 0.5 || p[1] <= B.minZ + 0.5 || p[1] >= B.maxZ - 0.5;
    for (const w of L.water) {
      if (L.survey && w.kind === 'pond') continue; // (still water, with the parks' ground: dcParks.js)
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
          // (not across the mouth of a bridge: the wall stood in the carriageway there)
          const n = Math.ceil(l / 0.8), dry = Array.from({ length: n }, (_, k) => !inStreet(a[0] + dx * (k + 0.5) / n, a[1] + dz * (k + 0.5) / n, 0));
          for (let k = 0; k < n; k++) if (dry[k]) {
            let e = k; while (e + 1 < n && dry[e + 1]) e++;
            const t = (k + e + 1) / 2 / n; quadAlong(shore[0], shore[1], shore[2], a[0] + dx * t, a[1] + dz * t, dx / l, dz / l, l * (e + 1 - k) / n + (e + 1 - k === n ? 0.3 : 0), w.kind === 'pond' ? 0.4 : 0.6, w.kind === 'pond' ? 0.16 : 0.35); k = e;
          }
        }
      }
    }
    if (shore[0].length) addBatch(LK.geom(...shore), M.seawall);
    // (the same river past the edge of the map: as open water it turned another colour there, in a dead straight line)
    const field = bakeShoreField([...L.water, ...farWater.map(([x0, z0, x1, z1]) => ({ kind: 'river', polygon: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] }))], [], { x0: B.minX - 100, z0: B.minZ - 100, x1: B.maxX + 100, z1: B.maxZ + 100 });
    const waterMat = makeWaterMaterial(field);
    for (const wm of waterMeshes) wm.material = waterMat;
    const WU = waterUniforms(waterMat);
    dcWater(WU); // (dc-design: grey-green river, darker glassy pools)
    animators.push({ update(dt, time) { WU.uTime.value = time; } });
    waterSplash = splashPool(scene, lite ? 200 : 600, lite ? 12 : 32);
    animators.push(waterSplash);
    const wfx = waterFX(waterMat, field, waterSplash, lite);
    animators.push(wfx);
    if (world) world.water = wfx;
  }
  const swMat = M.path;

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
  const roads = L.roads.filter((r) => !(lite && r.kind === 'alley') && !(L.freeways && r.expressway)).flatMap((r) => (ringBox ? clipVenue(r.points, r.width / 2).map((points) => ({ ...r, points })) : [r]));
  const inB = ([x, z]) => x > B.minX - 10 && x < B.maxX + 10 && z > B.minZ - 10 && z < B.maxZ + 10;
  const netRoads = [];
  for (const r0 of L.netRoads) for (const points of clipVenue(r0.points, r0.width / 2)) {
    const { road: _id, ...r } = { ...r0, points };
    let run = [];
    for (const p of r.points) {
      if (inB(p)) run.push(p);
      else { if (run.length >= 2) netRoads.push({ ...r, points: run }); run = []; }
    }
    if (run.length >= 2) netRoads.push({ ...r, points: run });
  }
  const net = K.buildRoadNet(netRoads, 0.3);
  if (L.lanes) apart(net);
  const onLane = L.lanes ? driven(net) : () => false, circle = ringBox ? [] : CIRCLE;
  const inLane = (x, z) => circle.some((l) => distToPolyline(x, z, l) < 2.3) || onLane(x, z); // (nor in that asphalt)
  circle.forEach((points, i) => roads.push({ id: 'circle_' + i, name: '', kind: 'alley', expressway: false, width: i === 2 ? 3.2 : 3.6, points })); // (after the net: nobody drives by it)
  // ---- the bridges: a street that crosses water rides over it on a deck of its own (bridges.js) ----
  // (they were laid on the river bed with the rest, and the traffic drove over the open Potomac)
  const pools = L.water.map((w) => ({ w, x0: Math.min(...w.polygon.map((p) => p[0])), x1: Math.max(...w.polygon.map((p) => p[0])), z0: Math.min(...w.polygon.map((p) => p[1])), z1: Math.max(...w.polygon.map((p) => p[1])) }));
  const inWater = (x, z) => pools.some(({ w, x0, x1, z0, z1 }) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && pointInPoly(x, z, w.polygon) && !w.holes.some((h) => pointInPoly(x, z, h)));
  const farWet = (x, z) => farWater.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const banks = L.water.flatMap((w) => [w.polygon, ...w.holes]).flatMap((ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]))
    .filter(([a, b]) => ![a, b].every((p) => p[0] >= B.maxX - 1 || p[0] <= B.minX + 1 || p[1] <= B.minZ + 1 || p[1] >= B.maxZ - 1));
  // (a bridge that leaves the map goes on to the other bank)
  for (let i = 0; i < roads.length; i++) for (const end of [0, 1]) {
    const P = roads[i].points, p = P[end ? P.length - 1 : 0], q = P[end ? P.length - 2 : 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l];
    if (p[0] > B.minX + 2 && p[0] < B.maxX - 2 && p[1] > B.minZ + 2 && p[1] < B.maxZ - 2) continue;
    if (!inWater(p[0] - d[0] * 1.5, p[1] - d[1] * 1.5)) continue;
    let t = 2; while (t < 170 && farWet(p[0] + d[0] * t, p[1] + d[1] * t)) t += 2;
    const on = [p[0] + d[0] * (t + 14), p[1] + d[1] * (t + 14)];
    roads[i] = { ...roads[i], points: end ? [...P, on] : [on, ...P] };
  }
  const chains = LK.chainRoads(L.lanes ? roads.map((r) => (r.rule && r.kind === 'minor' ? { ...r, kind: 'major' } : r)) : roads); // (every crossing has its ladder, a side street's too)
  // (H Street's hump over the tracks behind Union Station: open under it from curb to curb)
  const hump = L.rail && !lite ? LK.waterCrossings(chains.filter((c) => /^H Street Northeast/.test(c.road.name) && c.pts.some(([x, z]) => inYard(x, z, 1))), { wet: (x) => x > 409 && x < 452, sw: SIDEWALK_W, H: 2.1, shore: (x) => Math.min(x - 407, (453.5 - x) * 2), style: () => 'beam' }) : [];
  const crossings = LK.waterCrossings(chains, { wet: (x, z) => inWater(x, z) || farWet(x, z), sw: SIDEWALK_W,
    shore: (x, z) => Math.min(...banks.map((b) => distToPolyline(x, z, b)), ...farWater.map(([x0, z0, x1, z1]) => (x < x0 || x > x1 || z < z0 || z > z1 ? Infinity : x < B.minX ? x - x0 : z > B.maxZ ? Math.min(x - x0, x1 - x) : Infinity))),
    style: (c) => (/Arlington Memorial/.test(c.road.name) ? 'arch' : 'beam') });
  for (const p of crossings) if (p.style === 'arch') { p.stone = [0.42, 0.405, 0.37]; p.balusters = !lite; } // (the Memorial Bridge: pale granite, a balustrade)
  // (and none under the river's own level at its ends: a strip of water lay across the carriageway)
  for (const p of crossings) p.h = p.h.map((h, i) => {
    const [ax, az] = p.pts[Math.max(0, i - 1)], [bx, bz] = p.pts[Math.min(p.pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, [x, z] = p.pts[i], wet = (f, o) => { const u = x + (bx - ax) / l * f - (bz - az) / l * o * p.hw, v = z + (bz - az) / l * f + (bx - ax) / l * o * p.hw; return inWater(u, v); };
    return h < 0.26 && [-1, 0, 1].some((o) => wet(-0.8, o) || wet(0, o) || wet(0.8, o)) ? 0.26 : h;
  });
  crossings.push(...hump);
  const decks = new LK.Decks(crossings, nycGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'asphalt'),
    { road: [0.039, 0.0376, 0.035], walk: [0.195, 0.168, 0.128], kerb: [0.18, 0.155, 0.118], stone: [0.28, 0.245, 0.19] });
  decks.mark(net);
  let roadMat = null, streets = null, freewayMats = null;
  {
    const asphalt = roadMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    dcGround(asphalt, 'asphalt');
    // (streets.js: pavements, kerbs, carriageways and paint, the same for every city)
    const tint = L.lanes ? dcGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'asphalt') : null;
    if (tint) tint.color.copy(asphalt.color);
    streets = LK.layStreets({ K, scene, roads, ...(L.lanes ? { tint, wear: !lite, minorW: 2, walk: 1.1, bar: 0.42, rails: 0.09, walks: grounds(M, D), guides: 6 } : null), addBatch, swMat, asphalt, M, swTile: SW_TILE, sw: SIDEWALK_W, bend: 0.55 /* (cut back further, a signal at the corner stood in the gutter) */, majorW: MAJOR_W, freeways: 'dressed', chains, decks });
    freewayMats = { concrete: M.concrete, asphalt, white: M.whiteLine, yellow: M.yellow, under: asphalt };
  }
  K.setCarNet(net);
  // (dressing counts for the smoke test's summary: world.levelStats)
  const dstats = { netEdges: net.edges.length, lamps: 0, avenueEdges: 0 };
  if (world) world.levelStats = dstats;

  // ---- parks: the Mall's lawn panels and elm rows, the memorial parks ----
  const onRoad = LK.roadIndex(roads, SIDEWALK_W, 2);
  const lmBoxes = L.landmarks.map((lm) => {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    return [lm.x, lm.z, (lm.w * c + lm.d * s) / 2 + 2, (lm.w * s + lm.d * c) / 2 + 2];
  });
  const noTree = ringPoly ? [ringPoly] : [];
  const onRing = (x, z) => !!ringPoly && pointInPoly(x, z, ringPoly);
  const onLandmark = (x, z) => lmBoxes.some(([lx, lz, hw, hd]) => Math.abs(x - lx) < hw && Math.abs(z - lz) < hd)
    || noTree.some((poly) => pointInPoly(x, z, poly));
  const onFoot = LK.offFreeways(roads);
  if (!L.survey) for (const q of L.paths) for (const way of onFoot(q.points)) for (const pts of clipVenue(way, 0)) addBatch(ribbon(pts, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.04), D.gravel);
  const inBuilding = LK.lotIndex(L.buildings, 0.25); // (the survey's trees and the map's outlines do not agree everywhere: crowns came up through the roofs)
  const treeOK = (x, z, poly) => (!poly || pointInPoly(x, z, poly)) && !isWater(x, z) && !onRoad(x, z, 1.2) && !onLandmark(x, z) && !inBuilding(x, z);
  let trees = 0;
  // (the surveyed trees: every elm and cherry, the rest thinned to the cap)
  const TREE_CAP = L.trees ? (!glb ? 2000 : lite ? 3000 : Q_HIGH ? 20000 : 6000) : lite ? 260 : 900;
  const tree = (x, z, s, kind) => { if (trees < TREE_CAP) { scene.add(makeParkTree(x, z, s * PS, kind)); trees++; } };
  const standing = L.survey ? survey(L.survey).trees : (L.trees || []).map(([x, z, kind]) => [x, z, kind === 'park' ? 'oak' : kind === 'street' ? 'linden' : kind]);
  {
    // (all of them; a phone every cherry and of the rest every few, the same ones each time)
    const pink = standing.filter((t) => t[2] === 'cherry').length, share = Math.min(1, (TREE_CAP - pink) / Math.max(1, standing.length - pink));
    const small = (x, z) => { for (const [x0, z0, x1, z1, k] of L.survey?.small || []) if (x > x0 && x < x1 && z > z0 && z < z1) return k; return 1; }; // (the young and the clipped trees of the small gardens)
    for (const [x, z, kind] of standing) {
      if (OPEN.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r)) continue;
      if (share < 1 && kind !== 'cherry' && _spot(x, z) > share) continue;
      if (isWater(x, z) && !L.survey || !L.survey && onRoad(x, z, 0.3) || onLandmark(x, z) && !L.survey || inRingBox(x, z) || inLane(x, z) || streets.bare(x, z, 0.05) || decks.at(x, z, null, 0.6)) continue;
      scene.add(makeParkTree(x, z, (0.84 + _spot(z, x) * 0.3) * small(x, z), kind)); trees++;
    }
  }
  const layers = LK.parkLayers(L.parks);
  for (const p of L.parks) {
    if (L.survey && p.surface !== 'parking') continue;
    const plaza = { parking: roadMat, gravel: D.gravel, paved: swMat }[p.surface] || M.lot;
    const uv = p.kind === 'plaza' && p.surface === 'parking' ? 1 / ASPHALT_TILE : p.surface === 'paved' ? 1 / SW_TILE : 1 / 14;
    const base = p.kind === 'plaza' ? plaza : p.kind === 'lawn' ? M.lawn : M.grass;
    const lay = !p.fill ? (layers.get(p) || 0) * 2 : p.kind === 'plaza' ? 3 : 2;
    addBatch(polygonGeom(p.polygon, 0.03 + lay * 0.0009, uv), lay ? LK.decal(base, lay) : base); // (a hair higher for each layer: at one height the paving of a plaza still broke through its lawn in bars)
    for (const q of p.paths) for (const pts of onFoot(q.points)) addBatch(ribbon(pts, -q.width / 2, q.width / 2, 0.04), D.gravel);
    if (p.kind === 'plaza' || p.kind === 'beach' || L.trees) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p.polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (/national mall|^the mall/i.test(p.name) && x1 - x0 > z1 - z0) {
      // The Mall: an open lawn between two double rows of American elms and
      // the gravel walks under them, along both long edges
      for (const [edge, dir] of [[z0, 1], [z1, -1]]) {
        addBatch(ribbon([[x0 + 1, edge + dir * 4.2], [x1 - 1, edge + dir * 4.2]], -1.1, 1.1, 0.04), LK.decal(D.gravel, 1));
        for (const off of [2.2, 6.2]) {
          for (let x = x0 + 3; x < x1 - 2; x += lite ? 9 : 6) {
            const tx = x + (Math.random() - 0.5) * 0.6, tz = edge + dir * off;
            if (treeOK(tx, tz, p.polygon)) tree(tx, tz, 0.95 + Math.random() * 0.15);
          }
        }
      }
      continue;
    }
    // Other parks: a loose scatter, denser where it is woodland
    const step = (lite ? 16 : 11) * 0.7;
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      if (Math.random() < (p.kind === 'lawn' ? 0.8 : 0.55)) continue;
      const tx = x + (Math.random() - 0.5) * step * 0.7, tz = z + (Math.random() - 0.5) * step * 0.7;
      if (p.paths.some((q) => distToPolyline(tx, tz, q.points) < q.width / 2 + 2)) continue;
      if (treeOK(tx, tz, p.polygon)) tree(tx, tz, 0.9 + Math.random() * 0.5);
    }
  }

  const park = L.survey ? layParks({ K, scene, world, J: L.survey, M, D, lite, glb, addBatch, polygonGeom, pointInPoly, shut: (x, z) => inRingBox(x, z) }) : null;

  // ---- buildings: federal and museum blocks from the kit ----
  const picked = new Map();
  // The Federal Triangle: between Constitution Ave (south), Pennsylvania Ave
  // (north-east diagonal), 15th St (west) and 6th St (east), from the road lines
  const fedTriAt = (() => {
    const pts = (re) => L.roads.filter((r) => re.test(r.name)).flatMap((r) => r.points);
    const penn = pts(/^Pennsylvania Avenue Northwest$/), cons = pts(/^Constitution Avenue Northwest$/);
    const xOf = (re) => { const p = pts(re); return p.length ? p.reduce((a, q) => a + q[0], 0) / p.length : NaN; };
    const x15 = xOf(/^15th Street Northwest$/), x6 = xOf(/^6th Street Northwest$/);
    if (!penn.length || !cons.length || !(x15 < x6)) return () => false;
    const nearZ = (list, x) => { let best = null; for (const p of list) if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; return best[1]; };
    return (x, z) => x > x15 + 2 && x < x6 - 2 && z < nearZ(cons, x) - 2 && z > nearZ(penn, x) + 2;
  })();
  const way = (x, z) => { let best = Infinity; for (const r of roads) if (r.kind !== 'alley' && !r.expressway) for (let i = 1; i < r.points.length; i++) { const [a, b] = r.points[i - 1], [c, d] = r.points[i]; if (Math.abs(a - x) > 60 && Math.abs(c - x) > 60) continue; const ux = c - a, uz = d - b, t = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz || 1))); best = Math.min(best, Math.hypot(a + ux * t - x, b + uz * t - z) - r.width / 2); } return best; };
  const placeBlock = (o) => {
    const color = LK.facadeColor();
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0));
    const aw = o.w * c + o.d * s, ad = o.w * s + o.d * c;
    if (inRingBox(o.x, o.z, aw / 2, ad / 2)) return; // the Title Match venue stands here
    // A kit piece made for this very footprint (dcManifest layoutIds: the White House West Wing)
    const own = Object.values(DC_KIT_GLBS).find((d) => d.ready && d.layoutIds && d.layoutIds.includes(o.id));
    if (own) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
      b.layoutId = o.id; b._skipBodyIM = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      b.debrisTint = _stoneOf(own.file);
      K.queueGLB({ url: DC_BASE + own.file, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, stretch: 1.6 });
      return;
    }
    if (!lite) { // (a house of its own in the city's masonry: dcLots.js)
      const e = houseOn(o, way), b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color }), { url, make, far } = builtModel(e, false);
      b.layoutId = o.id; b._skipBodyIM = true; b.debrisTint = e.stone; b.farModel = far;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      K.queueGLB({ url, make, building: b, h: o.h, maxW: 0, maxD: 0, rotY: e.rot, landmark: true, atOrigin: true });
      return;
    }
    const rnd = _seeded(o.id + ':' + Math.round(o.x) + ':' + Math.round(o.z)), tri = fedTriAt(o.x, o.z);
    const url = _pickGeneric(o.h, null, rnd, tri);
    if (!url) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { color, noDecor: true, noRoofProps: true, windows: { scale: 0.65, faces: lite ? 2 : 4, minH: 2.5 } });
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      return;
    }
    // Long low blocks (the federal stretch) split into lots ~1.5x their height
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
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    const cx = Math.floor(o.x / 24), cz = Math.floor(o.z / 24);
    const avoid = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const u of picked.get((cx + i) + ':' + (cz + j)) || []) avoid.add(u);
    const hand = o.h < 7 && !tri ? _lowHand(o.h, avoid, rnd) : null;
    const pick = (hand ? hand[0] : _pickGeneric(o.h, avoid, rnd, tri)) || url;
    const k = cx + ':' + cz;
    if (!picked.has(k)) picked.set(k, []);
    picked.get(k).push(pick);
    const fill = o.h < 18;
    // (read at the collapse: a fill row may have placed another kit piece than the pick)
    b._pick = pick; Object.defineProperty(b, 'debrisTint', _TINT);
    K.queueGLB({ url: pick, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, pool: hand || _bucketDefs(LK.bucket(o.h), tri).map((g) => g.url), stretch: 1.3, fill, vary: !!hand, split: hand ? 0.35 : 0 });
  };
  for (const o of L.buildings) if (!(lite && o.phoneSkip) && !(/^fill_/.test(o.id) && inRingBox(o.x, o.z, 12, 12))) placeBlock(o); // (what tools/infill_layout.mjs put on bare ground gives way to the Title Match's ring)

  // ---- landmarks ----
  // (the small memorials and the bridges, one of a kind each, in one draw: oneMesh.js)
  const one = new LK.OneMesh(decks.material);
  for (const lm of L.landmarks) {
    if (park && HERE.has(lm.id)) continue;
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    const aw = lm.w * c + lm.d * s, ad = lm.w * s + lm.d * c;
    if (onMat(lm.x, lm.z, aw / 2, ad / 2) || (lm.kind === 'prop' && lm.h < 4 && inRingBox(lm.x, lm.z))) { console.info('[dc] landmark inside the ring venue, left out:', lm.id); continue; }
    const hp = lm.hp || Math.max(120, Math.round(lm.h * 3 + lm.w * lm.d * 0.05));
    const b = new K.Building(lm.x, lm.z, aw, ad, lm.h, { skipWindows: true });
    b._skipBodyIM = true;
    b.maxHp = hp; b.hp = hp;
    b.landmarkId = lm.id;
    b.landmarkName = lm.name; // "THROUGH THE LINCOLN MEMORIAL!" (wrestling callouts)
    const own = builtOf(lm.id);
    b.debrisTint = own?.stone || (own ? 0xd8d4c8 : _stoneOf(_landmarkGLB(lm.id)?.file || lm.id));
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    if (own) {
      const { url, make, far } = builtModel(own, lite);
      b.farModel = far; // (merged with its neighbours' at a distance: city.js _buildFarHeroProxies)
      K.queueGLB({ url, make, building: b, h: lm.h, maxW: 0, maxD: 0, rotY: lm.rotY || 0, landmark: true, atOrigin: true });
      continue;
    }
    const def = _landmarkGLB(lm.id);
    if (def) {
      // dc-design's models are built at true size: uniform 0.2 u/m (a dome or a
      // spire makes the layout's roof height a poor scale reference)
      const h = def.trueHeightM * S;
      const url = DC_BASE + def.file;
      const rotY = def.face ? LK.faceRot(lm.rotY || 0, def.face) : def.faceX ? LK.faceRot(lm.rotY || 0, def.faceX, true) : (lm.rotY || 0);
      if (def.shiftM) {
        // A model whose origin is not its building's centre (the Capitol's west
        // terraces and stair): the site moves shiftM metres along the model's front (+Z)
        grid.remove(b);
        b.x += Math.sin(rotY) * def.shiftM * S; b.z += Math.cos(rotY) * def.shiftM * S;
        b.group.position.set(b.x, 0, b.z); b.group.updateMatrix();
        grid.add(b);
      }
      if (def.far && !isMobile) {
        // Its column in the heroes' far atlas: merged with its neighbours at a distance (city.js _buildFarHeroProxies)
        b.farSlot = { u: (def.far[0] + 0.5) / DC_HEROES_FAR.cols, v0: def.far[1] / DC_HEROES_FAR.bands, vs: 1 / DC_HEROES_FAR.bands };
        K.setFarAtlas(DC_BASE + DC_HEROES_FAR.file);
      }
      if (def.exact) K.queueGLB({ url, h: def.trueHeightM * S, building: b, maxW: 0, maxD: 0, rotY, landmark: true, atOrigin: !!def.atOrigin });
      else if (def.fit === 'footprint') K.queueGLB({ url, h: lm.h * (def.maxH || 1.6), building: b, maxW: aw, maxD: ad, rotY, landmark: true, stretch: def.stretch || 1.3 });
      else K.queueGLB({ url, h, building: b, maxW: 0, maxD: 0, rotY, landmark: true });
      continue;
    }
    // Procedural massing until the GLB is ready
    const bld = _builderFor(lm.id);
    // (no alias: a memorial when the layout calls it a prop, else a federal block)
    const mesh = (DC_MEMORIALS[lm.id] || bld || (lm.kind === 'prop' ? BUILDERS.memorial : BUILDERS.federal))(lm.h, lm.w, lm.d, M, D);
    if (DC_MEMORIALS[lm.id]) {
      b.pendingGLB = lm.id + ' (procedural)';
      one.add(b, one.flatten(mesh, new Map([[M.lawn, [0.1, 0.135, 0.045]]])), lm.x, lm.z, lm.rotY || 0);
      continue;
    }
    mesh.userData.procedural = true;
    const pend = DC_LANDMARK_GLBS.find((g) => !g.ready && (g.ids ? g.ids.includes(lm.id) : g.id === lm.id));
    // (listed by the smoke test as pending, not failed: no DC landmark GLB is delivered yet)
    b.pendingGLB = pend ? pend.file : lm.id + ' (procedural)';
    mesh.position.set(lm.x, 0, lm.z);
    mesh.rotation.y = lm.rotY || 0;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    b.customMesh = mesh;
  }

  // ---- the bridges' walls, arches and piers, each length a structure of its own ----
  decks.raise({ K, scene, buildings, grid, one, bounds: B });
  one.build(scene);

  // ---- the freeways on their piers ----
  const freeway = L.freeways ? buildFreeways({ K, scene, world, buildings, grid, animators, roads, isWater, splash: waterSplash, bounds: B, lite, addBatch, mats: freewayMats, wetFar: (x, z) => isWater(x, z) || farWet(x, z) }, L.freeways) : null;

  // ---- the monuments, the squares' and gardens' things, the water that runs ----
  if (park) {
    const S = sites({ K, scene, world, splash: waterSplash, buildings, grid, lite, L, J: L.survey, animators, prop: park.prop, trod: park.trod, isWater, shut: (x, z, r = 0) => inRingBox(x, z, r, r), tree: (x, z, s, kind) => scene.add(makeParkTree(x, z, s, kind)) });
    S.c.onStreet = (x, z, pad = 0) => streets.on(x, z, pad);
    buildMonuments(S); buildSquares(S); buildWaterfront(S); buildHonor(S); if (L.rail) buildRail(S, L.rail); if (L.freeways) tunnelMouths(S); if (L.streets) { buildChinatown(S); buildYards(S); } S.build();
  }

  // ---- the Washington Monument's circle of 50 flags, and the marble benches inside it ----
  // (props like the lamps: a blow lays them down. Not where the Title Match venue reaches the circle)
  const mon = L.landmarks.find((lm) => lm.id === 'washington_monument');
  if (mon) {
    K.onTemplatesReady(() => {
      const round = (r, list, turn) => list.map((a) => ({ x: mon.x + Math.cos(a) * r, z: mon.z - Math.sin(a) * r, ry: turn ? a + Math.PI / 2 : 0 })).filter((q) => !inRingBox(q.x, q.z)), one = () => new THREE.Vector3(1, 1, 1);
      LK.placeStatic(scene, madeProp('flagpole', lite), false, round(7.1, Array.from({ length: 50 }, (_, i) => (i + 0.5) / 25 * Math.PI)), one);
      const seat = []; for (const [c, n] of [[90, 4], [270, 4], [0, 2], [180, 2], [32, 2], [148, 2], [212, 2], [328, 2]]) for (let i = 0; i < n; i++) seat.push((c + (i - (n - 1) / 2) * 11.6) * Math.PI / 180);
      LK.placeStatic(scene, madeProp('bench', lite), false, round(6.15, seat, true), one); instance();
    });
  }

  if (park && L.streets) layStreetThings({ K, scene, world, lite, shut: (x, z) => inRingBox(x, z) || inLane(x, z), tar: (x, z) => streets.bare(x, z), trod: park.trod, prop: park.prop }, L.streets);
  if (park && L.greens) layGreens({ shut: (x, z) => inRingBox(x, z) || inLane(x, z), tar: (x, z) => streets.bare(x, z, 0.05), trod: park.trod, prop: park.prop, tree: (x, z, s, kind) => scene.add(makeParkTree(x, z, s, kind)), lawn: (rings, y) => addBatch(polygonGeom(rings[0], y, 1, rings.slice(1)), grounds(M, D).green) }, L.greens, lite);
  if (park && L.streets) { const lane = LK.roadIndex(roads, 0, 1); markLots({ lots: L.parks.filter((p) => p.surface === 'parking').map((p) => p.polygon), inside: pointInPoly, onRoad: lane, shut: (x, z) => inRingBox(x, z) || isWater(x, z), lite, paint: (g) => addBatch(g, LK.decal(M.whiteLine, 1)), prop: park.prop, trod: park.trod, near: (x, z) => { let d = 99; for (const r of roads) d = Math.min(d, distToPolyline(x, z, r.points) - r.width / 2); return d; } }); }
  if (L.streets) sky({ scene, world, animators, lite });
  if (L.edge) buildEdge({ scene, lite, K: LK, Building: K.Building, grid, tree: (x, z, s, kind) => scene.add(makeParkTree(x, z, s, kind)), lawn: (ring, y) => addBatch(polygonGeom(ring, y, 1), grounds(M, D).green) }, L.edge);
  park?.trod.build(scene, world);
  if (L.fronts) hangFronts({ scene, world, animators, buildings, lite, shut: (x, z) => inRingBox(x, z) }, L.fronts); // ---- the shops ----
  if (L.plain && L.grounds) layGrounds({ scene, world, animators, buildings, shut: (x, z) => inRingBox(x, z) }, L.plain, L.grounds.walls);

  // ---- the Title Match venue (wrestling mode only) ----
  if (ring) buildArena(scene, world, { lite, glb, animators, grid, inside: null });

  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const windowPulse = K.buildGlobalWindows(scene, LK.windows);
  if (windowPulse) animators.push(windowPulse);

  // ---- street dressing: acorn lamps, signals, shelters ----
  {
    for (const n of ['chi_streetlamp', 'chi_bus_shelter']) {
      K.propScene(n)?.traverse((o) => { if (o.isMesh && o.material.emissiveMap) o.material.emissiveIntensity = 0.08; });
    }
    // The Washington globe lamp (Chicago's acorn GLB is that design), else the Tokyo kit lamp, else procedural
    const lampName = K.hasProp('dc_streetlamp') ? 'dc_streetlamp' : K.hasProp('chi_streetlamp') ? 'chi_streetlamp' : 'street_lamp';
    const hasLamp = K.hasProp(lampName);
    const lampEvery = lite ? 40 : 18;
    let n = 0;
    for (const e of L.streets ? [] : net.edges) { // (the District's own list knows better: dcStreets.js)
      const w = e.laneOff * 4;
      if (w < MAJOR_W) continue;
      for (let t = Math.min(6, e.len / 2); t < e.len - 3; t += lampEvery) {
        // (one side, then the other; where that side is another street's lanes, the one across from it)
        let s = (n++ % 2) ? 1 : -1, off = s * (w / 2 + 0.25);
        const at = (o) => [net.nodes[e.a].x + e.dx * t - e.dz * o, net.nodes[e.a].z + e.dz * t + e.dx * o];
        if (streets.on(...at(off))) { s = -s; off = -off; }
        const [x, z] = at(off);
        if (isWater(x, z) || onRing(x, z) || streets.on(x, z) || decks.at(x, z, null, 0.5)) continue;
        const lamp = hasLamp ? K.cloneProp(lampName, 2) : LK.makeLamp();
        if (!hasLamp) lamp.scale.setScalar(PS);
        lamp.position.set(x, 0, z);
        lamp.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
        lamp.matrixAutoUpdate = false; lamp.updateMatrix();
        lamp.userData.instance = true;
        scene.add(lamp);
        dstats.lamps++;
        if (!lite && Math.random() < 0.3) {
          const tx = net.nodes[e.a].x + e.dx * (t + lampEvery / 2) + e.dz * off, tz = net.nodes[e.a].z + e.dz * (t + lampEvery / 2) - e.dx * off;
          if (t + lampEvery / 2 < e.len - 6 && !isWater(tx, tz) && !onRing(tx, tz) && !streets.on(tx, tz)) tree(tx, tz, 0.75 + Math.random() * 0.3);
        }
      }
    }
    // Traffic lights (signals.js: what to say there to add one or refuse one): on posts at the kerb, as Washington has them
    cityLights({ K, scene, world, animators, buildings, lite, roads, points: L.signals, traffic: net, prop: 'chi_traffic_signal', height: 1.7, tile: lite ? Infinity : 480,
      post: { c: { pole: [0, 15], head: [1, 15], red: [2, 15], amber: [3, 15], green: [4, 15] }, H: 4.4, two: true, walk: !Q_LOW }, arm: () => false,
      on: (x, z, pad) => streets.bare(x, z, Math.max(pad, -0.2)) /* (on the kerbstone at most, not out in the lane beside it: rather another corner) */, free: (x, z) => !isWater(x, z) && !onRing(x, z) && !inRingBox(x, z) && !decks.at(x, z, null, 0.5) && !NO_POST.some(([a, b]) => Math.hypot(x - a, z - b) < 2.2) });
    if (L.lanes) lookAhead(net);
    // Parked cars along the kerbs and in the surface lots (parkedCars.js)
    {
      const wet = (x, z) => isWater(x, z) || onRing(x, z) || inRingBox(x, z, 1.5, 1.5), rows = lite || !L.lanes ? null : standVehicles({ K, scene, roads, extra: onTheKerb(), free: (x, z) => !wet(x, z) && !decks.at(x, z) });
      if (rows) { dstats.standing = rows.count; keepClear(net, [...rows.at, ...IN_THE_WAY]); }
      const { kerb, lot } = parkCars({ K, scene, rng: Math.random, net, roads, lots: L.parks.filter((p) => p.surface === 'parking').map((p) => p.polygon), inside: pointInPoly, lite, majorW: MAJOR_W,
        blocked: (x, z) => rows?.stood(x, z, 0.5) || isWater(x, z) || !!decks.at(x, z) || onRing(x, z) || inRingBox(x, z, 1.5, 1.5) || onLandmark(x, z) });
      dstats.parkedKerb = kerb; dstats.parkedLots = lot;
    }
    // Bus shelters on the avenues
    const art = net.edges.filter((e) => e.laneOff * 4 >= MAJOR_W && e.len > 15);
    dstats.avenueEdges = art.length;
    const shelterName = K.hasProp('dc_bus_shelter') ? 'dc_bus_shelter' : 'chi_bus_shelter';
    for (let i = 0; i < (L.streets ? 0 : lite ? 6 : 14) && art.length; i++) {
      const e = art[Math.floor(Math.random() * art.length)];
      const w = e.laneOff * 4, t = e.len * (0.2 + Math.random() * 0.6), s = Math.random() < 0.5 ? 1 : -1;
      const off = s * (w / 2 + 0.3);
      const x = net.nodes[e.a].x + e.dx * t - e.dz * off, z = net.nodes[e.a].z + e.dz * t + e.dx * off;
      if (isWater(x, z) || onRing(x, z) || streets.on(x, z) || decks.at(x, z, null, 0.5)) continue;
      const p = K.hasProp(shelterName) ? K.cloneProp(shelterName, 0.9) : LK.makeShelter();
      if (!K.hasProp(shelterName)) p.scale.setScalar(PS);
      p.position.set(x, 0, z);
      p.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      scene.add(p);
    }
  }

  // ---- the surround: the city past the bounds, the Virginia shore ----
  // Out to the ground plane's edge (where the look layer's world-edge fade
  // takes everything into the haze): a street-grid ground and, on its blocks,
  // a dense low fabric of rowhouse and office blocks under DC's height limit,
  // denser near the map; Rosslyn's towers and the Arlington ridge across the
  // river to the west, the downtown offices north. One merged UNLIT mesh with
  // baked sun shading (no lit program, one draw) plus the ground (one draw).
  const G = GROUND / 2, RX0 = cxB - G, RX1 = cxB + G, RZ0 = czB - G, RZ1 = czB + G;
  const BLOCK = 24, STREET = 3.5; // a DC block (~105 m) with its streets, in u
  const OUT = L.edge ? { n: Math.floor(B.minZ / BLOCK) * BLOCK - L.edge.north, e: L.edge.east - Math.ceil(B.maxX / BLOCK) * BLOCK, x0: -456, x1: 360, z0: Math.floor(B.minZ / BLOCK) * BLOCK, z1: 264, s: L.edge.south ? L.edge.south[3] - 288 : 0 } : null;
  const wetFar = (x, z, pad = 0) => farWater.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
  {
    const sunL = new THREE.Vector3(0.55, 1.2, 0.65).normalize();
    const pos = [], uv = [], col = [], idx = [];
    const cc = new THREE.Color(), nn = new THREE.Vector3();
    const addBox = (x, z, w, h, d, tint, roof) => {
      const hw = w / 2, hd = d / 2;
      for (const [a, b, nl, fw] of [[[-hw, hd], [hw, hd], [0, 1], w], [[hw, hd], [hw, -hd], [1, 0], d], [[hw, -hd], [-hw, -hd], [0, -1], w], [[-hw, -hd], [-hw, hd], [-1, 0], d]]) {
        nn.set(nl[0], 0, nl[1]);
        cc.copy(tint).multiplyScalar(Math.min(1, 0.6 + 0.5 * Math.max(0, nn.dot(sunL))) * 0.9);
        const v = pos.length / 3, u0 = (x * 0.37 + z * 0.61) / 6;
        for (const [lx, lz, ly, uu] of [[a[0], a[1], 0, 0], [b[0], b[1], 0, fw], [b[0], b[1], h, fw], [a[0], a[1], h, 0]]) {
          pos.push(x + lx, ly, z + lz); uv.push(u0 + uu / 6, ly / 3.2); col.push(cc.r, cc.g, cc.b);
        }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      const v = pos.length / 3;
      for (const [lx, lz] of [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]) { pos.push(x + lx, h, z + lz); uv.push(0.5, 0.03); col.push(roof.r, roof.g, roof.b); }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    };
    // The rises west of the river (x and z from the map's west edge and middle, half sizes, height), and how high the ground lies on them
    const RISES = [[-260, 40, 200, 150, 10], [-300, 170, 170, 130, 8], [-230, -80, 150, 110, 6]].filter(([ox, oz]) => !wetFar(B.minX + ox, czB + oz));
    const riseAt = (x, z) => Math.max(0, ...RISES.map(([ox, oz, rx, rz, h]) => { const t = Math.hypot((x - B.minX - ox) / rx, (z - czB - oz) / rz); return t < 1 ? h * Math.cos(t * Math.PI / 2) : 0; }));
    // Hains Point: between the river and the Washington Channel the map's south edge runs on into a golf course, not into streets
    const south = farWater.filter(([, z0, , z1]) => z0 > B.maxZ - 2 && z0 < B.maxZ + 2 && z1 > B.maxZ + 100).sort((a, b) => a[0] - b[0]), HP = south.length >= 2 ? { x0: south[south.length - 2][2], x1: south[south.length - 1][0], z0: B.maxZ, z1: B.maxZ + 620 } : null;
    const inHains = (x, z) => !!HP && x > HP.x0 - 2 && x < HP.x1 + 2 && z > HP.z0 && z < HP.z1;
    // A low wooded rise (the Arlington ridge): rings of quads on the roof texel, shaded by slope
    const addMound = (x, z, rx, rz, h, tint) => {
      const R = 10, A = 24, base = pos.length / 3;
      for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
        const t = r / R, ang = a / A * Math.PI * 2;
        pos.push(x + Math.cos(ang) * rx * t, h * Math.cos(t * Math.PI / 2), z + Math.sin(ang) * rz * t);
        uv.push(0.5, 0.03);
        nn.set(Math.cos(ang) * t * h / rx * 1.6, 1, Math.sin(ang) * t * h / rz * 1.6).normalize();
        cc.copy(tint).multiplyScalar(0.72 + 0.35 * Math.max(0, nn.dot(sunL)) + Math.sin(ang * 7 + r) * 0.04);
        col.push(cc.r, cc.g, cc.b);
      }
      for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) {
        const i0 = base + r * (A + 1) + a, i1 = i0 + A + 1;
        idx.push(i0, i0 + 1, i1, i0 + 1, i1 + 1, i1);
      }
    };
    const rnd = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const STONE = [0xe6dfd0, 0xddd4c2, 0xeee9de, 0xd2cab9], BRICK = [0xc08a76, 0xb27c6a, 0xcb9c86, 0xb98f7e], GLASSY = [0xa3b4c2, 0x93a4b2, 0xc0c9ce]; // (lighter than they are to look: the look layer takes the brick down to near black)
    const pick = (arr, k) => new THREE.Color(arr[Math.floor(rnd(k) * arr.length) % arr.length]);
    const ROOFS = [new THREE.Color(0xa8a5a0), new THREE.Color(0x8d9093), new THREE.Color(0x9aa0a4), new THREE.Color(0xd4d2cb)];
    const rosslyn = { x: B.minX - 240, z: B.minZ + 10 }; // across the Key Bridge, north-west: far back in the haze
    const keep = lite ? 0.45 : 1, inner = BLOCK - STREET * 2;
    let k = 0;
    for (let gx = Math.floor(RX0 / BLOCK) * BLOCK; gx < RX1; gx += BLOCK) for (let gz = Math.floor(RZ0 / BLOCK) * BLOCK; gz < RZ1; gz += BLOCK) {
      k++;
      // (behind the row that is built there, dcEdge.js, the blocks stand so much further out)
      const x = gx + BLOCK / 2 + (OUT && gx >= B.maxX && gz + BLOCK > B.minZ && gz < OUT.z1 ? OUT.e : 0), z = gz + BLOCK / 2 - (OUT && gz + BLOCK < B.minZ && gx >= OUT.x0 && gx + BLOCK <= OUT.x1 ? OUT.n : 0) + (OUT && gz > B.maxZ && gx + BLOCK > L.edge.south?.[0] && gx < B.maxX ? OUT.s : 0);
      // outside the play rectangle (+ a street), off the far water
      if (x > B.minX - BLOCK / 2 - 2 && x < B.maxX + BLOCK / 2 + 2 && z > B.minZ - BLOCK / 2 - 2 && z < B.maxZ + BLOCK / 2 + 2) continue;
      if (wetFar(x, z, BLOCK / 2)) continue;
      if (inHains(x, z)) continue;
      if (riseAt(x, z) > 0.8) continue; // (open ground, the Cemetery: its hill stood over these blocks to their roofs)
      const dEdge = Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ, 0);
      if (rnd(k * 1.7) > keep * (dEdge < 250 ? 0.95 : 0.7)) continue;
      const west = x < B.minX, north = z < B.minZ;
      const dr = Math.hypot(x - rosslyn.x, z - rosslyn.z);
      if (west && dr < 80) {
        // Rosslyn: a cluster of 12-24u glass and concrete towers, each a shaft with a set-back
        // upper block and a plant room, so the tops step instead of ending flat
        if (rnd(k * 2.9) < 0.55) continue; // a loose cluster of a dozen or so, not a wall
        const h = 10 + rnd(k * 3.1) * 12 * (1 - dr / 110), w = inner * (0.45 + rnd(k * 4.1) * 0.25), d = inner * (0.4 + rnd(k * 5.3) * 0.25);
        const tint = pick(GLASSY, k), h1 = h * (0.68 + rnd(k * 6.1) * 0.15);
        addBox(x, z, w, h1, d, tint, ROOFS[2]);
        addBox(x + (rnd(k * 7.1) - 0.5) * w * 0.2, z, w * 0.72, h, d * 0.7, tint.clone().multiplyScalar(0.93), ROOFS[2]);
        addBox(x, z, w * 0.3, h + 1 + rnd(k * 8.3) * 1.5, d * 0.3, new THREE.Color(0x8a8e92), ROOFS[0]);
        continue;
      }
      if (north && !west && rnd(k * 2.3) < 0.35) {
        // downtown offices: whole-block boxes up to the height limit (~8u)
        addBox(x, z, inner, 6.5 + rnd(k * 5.7) * 2.5, inner, pick(rnd(k * 9.1) < 0.6 ? STONE : GLASSY, k + 3), ROOFS[0]);
        continue;
      }
      // rowhouse and walk-up blocks: four strips round an open court, varied heights
      const ht = 2.2 + rnd(k * 4.3) * (dEdge < 120 ? 3 : 2), dep = inner * 0.3;
      const tint = pick(rnd(k * 6.7) < 0.55 ? BRICK : STONE, k + 7), roof = ROOFS[rnd(k * 8.9) < 0.5 ? 0 : 1];
      [[0, -(inner - dep) / 2, inner, dep], [0, (inner - dep) / 2, inner, dep], [-(inner - dep) / 2, 0, dep, inner - dep * 2], [(inner - dep) / 2, 0, dep, inner - dep * 2]]
        .forEach(([ox, oz, w, d], q) => {
          if (rnd(k * 11.3 + q) < 0.12) return;
          if (dEdge > 90 || lite) { addBox(x + ox, z + oz, w, ht * (0.85 + rnd(k + q * 7.7) * 0.3), d, tint, roof); return; }
          // (near the edge of the map a strip is a row of houses: runs of them, each its own height, brick and roof)
          const long = Math.max(w, d), n = Math.round(long / 2.6), st = long / n;
          for (let i = 0; i < n; i++) { const e = k * 5.1 + q * 31.7 + Math.floor(i * 0.6) * 3.3, o = -long / 2 + st * (i + 0.5); addBox(x + ox + (w > d ? o : 0), z + oz + (w > d ? 0 : o), w > d ? st : w, ht * (0.72 + rnd(e) * 0.42), w > d ? d : st, rnd(e * 1.9) < 0.6 ? pick(BRICK, e + 1) : pick(STONE, e + 2), ROOFS[Math.floor(rnd(e * 2.3) * 4) % 4]); }
        });
    }
    // The Arlington ridge and the Cemetery west of the river, the shore to its south
    // (three overlapping rises, so its skyline undulates)
    for (const [ox, oz, rx, rz, h] of RISES) addMound(B.minX + ox, czB + oz, rx, rz, h, new THREE.Color(0x5b7044));
    if (HP) {
      const lawn = new THREE.Color(0x646d3f);
      for (let x = HP.x0; x < HP.x1; x += 18) for (let z = HP.z0; z < HP.z1; z += 18) {
        const v = pos.length / 3, x1 = Math.min(HP.x1, x + 18), z1 = Math.min(HP.z1, z + 18);
        for (const [px, pz] of [[x, z], [x, z1], [x1, z1], [x1, z]]) { const near = pz <= HP.z0; cc.copy(lawn).multiplyScalar(0.92 + 0.12 * Math.sin(px * 0.07 + 1) * Math.cos(pz * 0.05)); pos.push(px, 0.06, near ? pz - 0.8 : pz); /* (a step in over the edge of the map: a strip of bare paving ran between the two lawns) */ uv.push(0.5, 0.03); col.push(cc.r, cc.g, cc.b); }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      for (let x = HP.x0 + 3, q = 9000; x < HP.x1 - 3; x += 9) for (let z = HP.z0 + 5; z < HP.z1; z += 9) {
        q++; // (trees along the fairways and thick on both shores)
        const shore = Math.min(x - HP.x0, HP.x1 - x) < 14;
        if (rnd(q * 3.7) > (shore ? 0.7 : Math.sin(x * 0.09) > 0.35 ? 0.5 : 0.07) * (lite ? 0.55 : 1)) continue;
        crown({ pos, uv, col, idx }, x + rnd(q) * 6 - 3, 0, z + rnd(q * 2.1) * 8, 1.6 + rnd(q * 5.5) * 1.1, 4 + rnd(q * 6.1) * 1.6, q * 7, [0.5, 0.03], [0.1, 0.17, 0.06]);
      }
    }
    // ...under its trees: woods along the ridge, thinner on the lawns between
    for (let x = B.minX - 470, q = 0; x < B.minX - 60; x += 8.5) for (let z = czB - 200; z < czB + 310; z += 8.5) {
      q++;
      const px = x + rnd(q * 3.3) * 8, pz = z + rnd(q * 4.9) * 8, y = riseAt(px, pz);
      if (y < 0.35 || wetFar(px, pz, 3)) continue;
      const glade = Math.sin(px * 0.045 + 1.1) * Math.cos(pz * 0.038);
      if (rnd(q * 7.7) > (glade > 0.35 ? 0.14 : 0.8) * (lite ? 0.55 : 1)) continue;
      crown({ pos, uv, col, idx }, px, y - 0.2, pz, 1.9 + rnd(q * 5.5) * 1.5, 3 + rnd(q * 6.1) * 1.6, q * 11, [0.5, 0.03], [0.1, 0.17, 0.06]);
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
      const v = 90 + Math.random() * 50;
      g2.fillStyle = `rgb(${v | 0},${(v + 8) | 0},${(v + 16) | 0})`;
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

  // ---- outer ground: streets, pavement and street trees under the surround ----
  {
    const T = BLOCK * 4, TS = 512, px = TS / T;
    const cv = document.createElement('canvas'); cv.width = cv.height = TS;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#6a6863'; g2.fillRect(0, 0, TS, TS); // asphalt
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x0 = (i * BLOCK + STREET * 0.5) * px, z0 = (j * BLOCK + STREET * 0.5) * px, w = (BLOCK - STREET) * px;
      g2.fillStyle = '#bdb8ae'; g2.fillRect(x0, z0, w, w);                       // sidewalk
      g2.fillStyle = Math.random() < 0.35 ? '#7f8a5e' : '#a59f93';                 // court: garden or paving
      g2.fillRect(x0 + 1.4 * px, z0 + 1.4 * px, w - 2.8 * px, w - 2.8 * px);
      g2.fillStyle = '#56703f';                                                    // street trees on the kerbs
      for (let t = 0; t < w; t += 3 * px) for (const [tx, tz] of [[x0 + t, z0 + 0.5 * px], [x0 + t, z0 + w - 0.5 * px], [x0 + 0.5 * px, z0 + t], [x0 + w - 0.5 * px, z0 + t]]) {
        if (Math.random() < 0.6) { g2.beginPath(); g2.arc(tx, tz, 0.9 * px, 0, Math.PI * 2); g2.fill(); }
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    const rects = [[RX0, B.minX, RZ0, RZ1], ...(OUT ? [[B.maxX, RX1, RZ0, OUT.z0], [L.edge.east, RX1, OUT.z0, OUT.z1, OUT.e, 0], [B.maxX, RX1, OUT.z1, RZ1], [B.minX, OUT.x0, RZ0, B.minZ], [OUT.x0, OUT.x1, RZ0, L.edge.north, 0, -OUT.n], [OUT.x1, B.maxX, RZ0, B.minZ]] : [[B.maxX, RX1, RZ0, RZ1], [B.minX, B.maxX, RZ0, B.minZ]]), ...(L.edge?.south ? [[B.minX, L.edge.south[0], B.maxZ, RZ1], [L.edge.south[0], B.maxX, L.edge.south[3], RZ1, 0, OUT.s]] : [[B.minX, B.maxX, B.maxZ, RZ1]])];
    const pos = [], uv = [], idx = [];
    for (const [x0, x1, z0, z1, sx = 0, sz = 0] of rects) {
      if (x1 <= x0 || z1 <= z0) continue;
      const v = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { pos.push(x, 0.03, z); uv.push((x - sx) / T, -(z - sz) / T); }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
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
  K.mergeStaticMeshes(scene);

  // The people of the Mall, the squares and the pavements (dcPeople.js, townPeople.js)
  if (park) {
    const people = new TownPeople({ world, lite, walls: null }), houses = wallsOf(buildings); people.walls = (x, z) => houses(x, z) || isWater(x, z);
    const flat = buildings.filter((b) => b.h < 0.4 && !b.isBridge && b.landmarkId), low = (x, z) => flat.some((b) => { const X = x - b.x, Z = z - b.z, o = b.obb; return o ? Math.abs(X * o.c - Z * o.s) < o.hw + 0.12 && Math.abs(X * o.s + Z * o.c) < o.hd + 0.12 : Math.abs(X) < b.w / 2 + 0.12 && Math.abs(Z) < b.d / 2 + 0.12; });
    const free = (x, z) => x > B.minX + 1 && x < B.maxX - 1 && z > B.minZ + 1 && z < B.maxZ - 1 && !onRing(x, z) && !inRingBox(x, z, 1, 1) && !people.walls(x, z) && !streets.on(x, z, 0.1) && !decks.at(x, z, null, 0.5);
    dstats.people = peopleTown({ people, J: park.J, roads, landmarks: L.landmarks, buildings, lite, lean: !Q_HIGH, free, low, inside: pointInPoly }); people.build(scene);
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
  // (a third of them where the visitors go, a third in the parks, by a bench: this city's crowds are on the Mall, not in its office streets)
  const SIGHTS = [[-331, -28, 9], [-196, -33, 14], [-91, -33, 16], [70, -56, 9], [176, -14, 9], [332, -40, 12], [-114, -237, 9], [149, -262, 5], [398, -186, 12], [104, 224, 9], [-247, 40, 6], [-114, 128, 9], [36, -30, 12], [123, -92, 7]];
  const seats = L.survey?.benches || [], walled = (x, z) => buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3);
  const strollPoint = () => {
    const q = Math.random();
    if (q < 0.67) for (let k = 0; k < 8; k++) {
      let x, z, r = 1.4; if (q < 0.34 || !seats.length) [x, z, r] = SIGHTS[Math.floor(Math.random() * SIGHTS.length)]; else { const i = Math.floor(Math.random() * (seats.length / 3)) * 3; x = seats[i] / 100; z = seats[i + 1] / 100; }
      const a = Math.random() * 6.283, d = r * Math.sqrt(Math.random()); x += Math.sin(a) * d; z += Math.cos(a) * d;
      if (!isWater(x, z) && !onRing(x, z) && !walled(x, z) && x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ) return [x, z];
    }
    return sidewalkPoint();
  };
  K.setPedCfg({ blocked: (x, z) => isWater(x, z) || onRing(x, z), bounds: B, spawn: strollPoint });

  return {
    buildings, grid, bodiesIM, cityAnimators: animators,
    cityRadius: Math.max(B.maxX - B.minX, B.maxZ - B.minZ) / 2,
    level: 'dc', bounds: { ...B }, center: { x: cxB, z: czB },
    spawn: { ...L.spawn }, isWater, barrier, landPoint: sidewalkPoint,
    mapWater: L.water.map((w) => ({ kind: w.kind, polygon: w.polygon, holes: w.holes })),
    enemySpawns: L.enemySpawns, duelSpawns: L.duel, soldierSpawn: L.soldier, ringSite: L.ring,
  };
}
