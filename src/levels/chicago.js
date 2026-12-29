// Chicago downtown level: the Loop, the river, Grant / Millennium Park and the
// lakefront, built from assets/levels/chicago_layout.json (game units, +X east,
// +Z south). Reuses Tokyo's systems through the kit city.js passes in
// (Building, instanced GLB buildings + LOD, debris, cars, pedestrians, props);
// everything Chicago-specific (roads from polylines, lake, river walk, the L,
// bascule bridges, landmark massing, props) lives here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chicagoGround, chicagoFacade, configureChicagoWear, tickChicagoMaterials } from './chicagoMaterials.js';
import { createChicagoTrees, planParkGroves } from './chicagoLandscape.js';
import { isMobile, Q_HIGH } from '../quality.js';

import { parkCars, lotStalls, STALL, STALL_LONG } from './parkedCars.js';
import { outskirtBlocks } from './outskirts.js';
import { layStreets, chainRoads, offFreeways } from './streets.js';
import { settleLots } from './lots.js';
import { Decks, waterCrossings, levelBridges } from './bridges.js';
import { PLAZA_BLOCKS, buildLoopLandmarks, layMedians } from './loopLandmarks.js';
import { Cuts, RIVER_Y, uprights, walkLengths } from './sunken.js';
import { OneMesh } from './oneMesh.js';
import { chicagoHall } from './chicagoHalls.js';
import { buildHarbor, splashPool } from './chicago_harbor.js';
import { bakeShoreField, makeWaterMaterial, waterUniforms, swellGrid, waterFX } from './chicago_water.js';
import { CHICAGO_HEROES, CHICAGO_HEROES_FAR } from './chicago_heroes.js';
import { loadFest, festBuildingGLBs, festClearFence, festCutRoads, festInside, festNoTree, buildFest } from './chicago_fest.js';
import { buildGrantPark } from './grantPark.js';
import { Paint, buildMuseumCampus, stone as campusStone } from './museumCampus.js';
import { buildYachtClub, isHull, CLUB_BOATS } from './columbiaYachtClub.js';
import { buildParkLandmarks, STANDINS } from './parkLandmarks.js';
import { buildMetraLine } from './metraLine.js';
import { buildArtInstitute } from './artInstitute.js';
import { buildNavyPier, PIER_LOTS } from './navyPier.js';
import { signalJunctions, mastFor, mirrored, driveBy, lightAt } from './signals.js';
import { buildArena, arenaDisplaces, arenaNoTree } from './chicago_arena.js';
import { setLookLayerKey } from '../look.js';
import { canonMaterialMaps } from '../assetCache.js';
import { WINTER_LOOK, makeSnowfall, snowBanks, christmasTree, bulbMaterial } from './chicagoWinter.js';

const LAYOUT_URL = './assets/levels/chicago_layout.json';
const SF_SITE_URL = './assets/levels/chicago_soldier_field_site.json';
// Millennium / Maggie Daley Parks and the harbours (cartographer's geometry)
const MILL_URL = './assets/levels/chicago_millennium.json';
// Grant Park surveyed: paths, beds, fields, courts, trees, monuments (tools/build_grant_park.py; built by grantPark.js)
const GRANT_URL = './assets/levels/chicago_grantpark.json';
const CAMPUS_URL = './assets/levels/chicago_museumcampus.json';
const PIER_URL = './assets/levels/chicago_navypier.json';
const FIRST_URL = './assets/levels/chicago_first.json'; // (the first visit's few blocks: tools/build_first_map.mjs)
const AIC_URL = './assets/levels/chicago_artinstitute.json';
const STATUES_URL = './assets/levels/chicago_statues.json';
const CAMPUS_OWN = new Set(['field_museum', 'shedd_aquarium', 'adler_planetarium']); // (museumCampus.js builds them)
const SIGNALS_URL = './assets/levels/chicago_signals.json';
// (landmarks grantPark.js makes itself)
const GRANT_OWN = new Set(['buckingham_fountain', 'pritzker_pavilion', 'mirrored_sculpture', 'crown_fountain']);

/** site_dressing.json -> { lawns, gardens, plazas, northPlaza: [[x, z]...] polygons,
 *  parking [{ polygon, surface }], paths [{ points, width }], water } */
function _normalizeSite(S) {
  const polys = (a) => (a || []).map((p) => (p.polygon || []).map(_pt)).filter((p) => p.length >= 3);
  return {
    lawns: polys(S.lawns), gardens: polys(S.gardens), plazas: polys(S.plazas), water: polys(S.water),
    northPlaza: S.northPlaza ? S.northPlaza.polygon.map(_pt) : null,
    // Underground (layer -1) garages and multi-storey decks get no surface
    parking: (S.parking || []).map((p) => ({ polygon: p.polygon.map(_pt), surface: p.parking !== 'underground' && p.parking !== 'multi-storey' && String(p.layer) !== '-1' }))
      .filter((p) => p.polygon.length >= 3),
    paths: (S.paths || []).map((q) => ({ points: q.points.map(_pt), width: +(q.width || 1) })).filter((q) => q.points.length >= 2),
  };
}
let _layout = null, _firstLayout = null;
/** The first visit's map: the blocks round the Willis Tower, cut out of the whole one. No park, lake or festival in it. */
export async function loadFirstLayout() {
  if (_firstLayout) return _firstLayout;
  const r = await fetch(FIRST_URL, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`first street: HTTP ${r.status}`);
  const J = await r.json(), L = _normalizeLayout(J, { freeway: 5, least: { side: 1.6, h: 1.1 } }), oneOff = new Set(_HEROES.map((h) => h.id));
  L.buildings = settleLots(L, { made: (lm) => !oneOff.has(lm.id), keep: (o) => o.podiumOf });
  L.first = true; L.play = J.play; L.signals = J.signals; L.fest = null; L.pier = null;
  return (_firstLayout = L);
}

/** Fetch the layout once (revalidated, so an updated JSON is picked up). */
export async function loadChicagoLayout() {
  if (_layout) return _layout;
  const r = await fetch(LAYOUT_URL, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`chicago layout: HTTP ${r.status}`);
  _layout = _normalizeLayout(await r.json(), { freeway: 5, least: { side: 1.6, h: 1.1 } });
  // (what stands in a landmark, or whole in another lot, is not built, and a lot a house wide gets a house: lots.js)
  const oneOff = new Set(_HEROES.map((h) => h.id));
  _layout.buildings = settleLots(_layout, { made: (lm) => !oneOff.has(lm.id), keep: (o) => o.podiumOf });
  // Optional Soldier Field site polygons (cartographer); the level builds without them
  try {
    const sr = await fetch(SF_SITE_URL, { cache: 'no-cache' });
    if (sr.ok) _layout.sfSite = _normalizeSite(await sr.json());
  } catch (e) { /* no site dressing */ }
  try {
    const mr = await fetch(MILL_URL, { cache: 'no-cache' });
    if (mr.ok) _layout.mill = await mr.json();
  } catch (e) { /* no park / harbour detail */ }
  try {
    const gr = await fetch(GRANT_URL, { cache: 'no-cache' });
    if (gr.ok) _surveyedPark(_layout, await gr.json());
  } catch (e) { /* the old park: a grid of paths */ }
  try {
    const cr = await fetch(CAMPUS_URL, { cache: 'no-cache' });
    if (cr.ok) _surveyedPark(_layout, await cr.json(), 'campus');
  } catch (e) { /* bare lawns */ }
  try {
    const ar = await fetch(AIC_URL, { cache: 'no-cache' });
    if (ar.ok) _layout.aic = await ar.json();
  } catch (e) { /* the museum as a model on a lawn */ }
  _layout.pier = { gardens: [], trees: [] };
  try {
    const pr = await fetch(PIER_URL, { cache: 'no-cache' });
    if (pr.ok) _layout.pier = await pr.json();
  } catch (e) { /* the pier without its trees and beds */ }
  try {
    const tr = await fetch(SIGNALS_URL, { cache: 'no-cache' });
    if (tr.ok) _layout.signals = (await tr.json()).signals;
  } catch (e) { /* no traffic lights */ }
  try {
    const st = await fetch(STATUES_URL, { cache: 'no-cache' });
    if (st.ok) _layout.statues = await st.json();
  } catch (e) { /* bare pedestals */ }
  // Kaijupalooza! in Grant Park (see festEnabled for the default)
  _layout.fest = await loadFest();
  return _layout;
}

/** Takes out of the layout what the survey of Grant Park has in its place: lawns, footpaths and pools inside it, and the BP
 *  Bridge, which the map data had as a street (asphalt, pavements and cars wound across the lawn under it). */
function _surveyedPark(L, J, as = 'grant') {
  const land = as === 'campus' && L.grant ? [...L.grant.park, ...J.park] : J.park; // (one old lawn ran under both)
  const inPark = (x, z) => land.some((p) => pointInPoly(x, z, p[0]) && !p.slice(1).some((h) => pointInPoly(x, z, h)));
  // (how much of a polygon is in the park: points of a grid over it)
  const share = (poly) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, n = 0, k = 0;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
      const x = x0 + (i + 0.5) * (x1 - x0) / 14, z = z0 + (j + 0.5) * (z1 - z0) / 14;
      if (pointInPoly(x, z, poly)) { n++; if (inPark(x, z)) k++; }
    }
    return n ? k / n : 0;
  };
  const mostly = (pts) => { let k = 0; for (const [x, z] of pts) if (inPark(x, z)) k++; return k > pts.length * 0.5; };
  L[as] = J;
  if (J.bridgeRoads) L.roads = L.roads.filter((r) => !J.bridgeRoads.includes(r.id));
  if (as === 'campus' && L.sfSite) L.sfSite = { ...L.sfSite, northPlaza: null, plazas: [], lawns: [], gardens: [], paths: [], water: [] }; // (its lots stay)
  L.parks = L.parks.filter((p) => share(p.polygon) < 0.5);
  L.paths = L.paths.filter((q) => !mostly(q.points));
  L.water = L.water.filter((w) => w.kind !== 'pond' || share(w.polygon) < 0.5);
}

// --------------- GLB assets (artist manifest) ---------------
// Mirrors SP/glb/manifest.json: id, file, trueHeightM, kind. Set ready: true
// only once the file is in assets/ and has passed preview, so missing files
// never 404; unready landmarks are built from the procedural massing below.
const CHI_BASE = './assets/buildings/chicago/';
// ids: the layout landmark ids the file stands in for (one model, several
// sites). trueHeightM is the model's bbox height incl. spires; the layout
// height is the roof, so the model is scaled by layoutH / heightMetres.
// clone: placed as its own scene graph (not instanced) so a node can animate.
// face: the world direction of the model's front (+Z, from the manifest's
// frontAxis). The layout rot comes from OSM outlines and is ambiguous by
// quarter turns, so the placement picks rot + k*90deg facing that way.
// pair: a second, mirrored copy this many units south facing the first.
// Rear blocks behind a front-only landmark GLB (fitted to the rest of the
// site, front = +Z toward the main model). pending until delivered: the
// procedural rear builder stands in.
const CHICAGO_REAR_GLBS = {
  // TRELLIS: 34.6 x 34.5 x 101 m, +Z north (toward the tower); uniform:
  // scaled to its height and centred in the annex site, no fit / stretch
  cbot_annex: { file: 'cbot_annex.glb', uniform: true, ready: true },
  // TRELLIS: +Z is the Modern Wing glass face and bridge, toward Millennium Park (north)
  art_institute_rear: { file: 'art_institute_rear.glb', face: 'north', ready: false },
};
const CHICAGO_LANDMARK_GLBS = [
  { id: 'willis_tower', file: 'willis_tower.glb', trueHeightM: 527.3, face: 'east', ready: true },
  { id: 'tower_401_n_wabash', file: 'tower_401_n_wabash.glb', trueHeightM: 423, face: 'south', ready: true },
  { id: 'st_regis', file: 'st_regis.glb', trueHeightM: 363, face: 'south', ready: true },
  { id: 'aon_center', file: 'aon_center.glb', trueHeightM: 347, face: 'east', ready: true },
  { id: 'two_prudential', file: 'two_prudential.glb', trueHeightM: 303, face: 'south', ready: true },
  { id: 'chase_tower', file: 'chase_tower.glb', trueHeightM: 262.6, face: 'east', ready: true },
  { id: 'aqua', file: 'aqua.glb', trueHeightM: 262, face: 'south', ready: true },
  { id: 'crain_150_n_michigan', file: 'crain_150_n_michigan.glb', trueHeightM: 177.6, face: 'west', ready: true },
  { id: 'marina_city', ids: ['marina_city_1', 'marina_city_2'], file: 'marina_city.glb', trueHeightM: 179, ready: true },
  { id: 'navy_pier_wheel', file: 'navy_pier_wheel.glb', trueHeightM: 59.3, clone: 'wheel_rotor', ready: true },
  { id: 'franklin_center', file: 'franklin_center.glb', trueHeightM: 307, face: 'south', ready: true },
  { id: 'wacker_311_s', file: 'wacker_311_s.glb', trueHeightM: 293, face: 'east', ready: true },
  { id: 'one_prudential', file: 'one_prudential.glb', trueHeightM: 278, face: 'south', ready: true },
  // Footprint says its long side runs N-S, so no face override
  { id: 'ama_plaza_330_n_wabash', file: 'ama_plaza_330_n_wabash.glb', trueHeightM: 212, ready: true },
  { id: 'daley_center', file: 'daley_center.glb', trueHeightM: 198, face: 'south', ready: true },
  { id: 'lake_point_tower', file: 'lake_point_tower.glb', trueHeightM: 197, face: 'south', ready: true },
  { id: 'carbide_carbon', file: 'carbide_carbon.glb', trueHeightM: 154, face: 'west', ready: true },
  { id: 'merchandise_mart', file: 'merchandise_mart.glb', trueHeightM: 103, face: 'south', ready: true },
  { id: 'union_station', file: 'union_station.glb', trueHeightM: 38.6, face: 'east', ready: true },
  // v2 at true size (136 x 162 x 25 m, glass oceanarium roof): portico +Z
  // west toward the Field Museum, oceanarium (-Z) on the lake
  { id: 'shedd_aquarium', file: 'shedd_aquarium.glb', trueHeightM: 25, face: 'west', ready: true },
  // v2 at true size (50 x 50 x 20 m): entrance stair (+Z) west toward the city
  { id: 'adler_planetarium', file: 'adler_planetarium.glb', trueHeightM: 20, face: 'west', ready: true },
  // The Beaux-Arts front block only (lions, +Z on Michigan Ave): placed at the
  // Michigan edge of the 246 m site, the procedural galleries and Modern
  // Wing (rear) fill the rest
  { id: 'art_institute', file: 'art_institute.glb', trueHeightM: 20, face: 'west', fit: 'footprint', maxH: 2.0, front: true, rearGLB: 'art_institute_rear', ready: false }, // (artInstitute.js builds it)
  { id: 'art_institute_lion_south', file: 'art_institute_lion_south.glb', trueHeightM: 4.77, lod1: false, ready: true },
  { id: 'art_institute_lion_north', file: 'art_institute_lion_north.glb', trueHeightM: 4.77, lod1: false, ready: true },
  // Scaled up to its site (the 180 x 146 m model vs the 348 x 208 m
  // layout outline, height up to 1.4x); colonnade sides (+Z) east and west,
  // open ends north-south
  // Built from the 2017 laser scan (tools/build_soldier_field.py), 46 m to the
  // tubes over the west stand: exact map scale and place, model +X = south /
  // +Z = west matching the layout rot (no face). Phones get the generator's
  // lighter pair as the assets/m/ variant (pinned in make_mobile_assets)
  { id: 'soldier_field', file: 'soldier_field.glb', trueHeightM: 46.43, exact: true, atOrigin: true, ready: true },
  // Portico (+Z) and grand steps face north
  { id: 'field_museum', file: 'field_museum.glb', trueHeightM: 30, face: 'north', ready: true },
  // Only the 1930 tower (57 x 60 m, statue at 184 m), clock face (+Z) north up
  // LaSalle; the layout outline includes the 1980 annex, built procedurally behind
  { id: 'board_of_trade', file: 'board_of_trade.glb', trueHeightM: 184, face: 'north', front: true, maxH: 1.0, frontDepthM: 60, rear: 'cbot_annex', rearGLB: 'cbot_annex', rearH: 0.55, ready: true },
  // Fountain at true size; the level adds the 85 m pool and the jets
  { id: 'buckingham_fountain', file: 'buckingham_fountain.glb', trueHeightM: 7.6, fountain: true, ready: true },
  // Gable end (+Z) on State St (east); lattice windows get a dark glass core
  { id: 'harold_washington_library', file: 'harold_washington_library.glb', trueHeightM: 70, face: 'east', fit: 'footprint', maxH: 1.0, core: true, ready: true },
  // Blender fallback: shell + trellis (+Z) over the Great Lawn (east). The
  // layout spot is the shell, so the model shifts that many metres along +Z
  { id: 'pritzker_pavilion', file: 'pritzker_pavilion.glb', trueHeightM: 41, face: 'east', shiftM: 24, ready: true },
  // State St facade (+Z); its marquee/blade are unlit, the CHICAGO sign overlay is fitted to it
  { id: 'chicago_theatre', file: 'chicago_theatre.glb', trueHeightM: 25, face: 'west', fit: 'footprint', maxH: 1.3, ready: true },
  // Entrance (+Z) on Michigan Ave
  // 333 S Wabash, the red one: Wabash side (+Z) west, long side along X.
  // (pending: true marks an entry whose GLB isn't delivered; smoke_test
  // lists those instead of failing on their procedural stand-in)
  { id: 'cna_center_333_s_wabash', file: 'cna_center_333_s_wabash.glb', trueHeightM: 183, face: 'west', ready: true },
  { id: 'tribune_tower', file: 'tribune_tower.glb', trueHeightM: 141, face: 'west', ready: true },
  // Long axis X fits the layout outline (E-W); +Z, both blocks and the
  // skybridge, faces the river
  { id: 'wrigley_building', file: 'wrigley_building.glb', trueHeightM: 134, ready: true },
  { id: 'cultural_center', file: 'cultural_center.glb', trueHeightM: 35.5, ready: true },
  { id: 'rookery', file: 'rookery.glb', trueHeightM: 59, ready: true },
  // The pier deck and halls run along glTF X, east end at +X
  { id: 'navy_pier_festival_hall', file: 'navy_pier_festival_hall.glb', trueHeightM: 41, faceX: 'east', ready: true },
  // Chrome: needs scene.environment (desktop HIGH); duller steel elsewhere
  { id: 'mirrored_sculpture', file: 'mirrored_sculpture.glb', trueHeightM: 10.4, chrome: true, ready: true },
  // One glass tower (the layout's is the south one); its twin stands 51 m
  // north across the reflecting pool, the two screens facing (cartographer)
  { id: 'crown_fountain', file: 'crown_fountain.glb', trueHeightM: 15.2, face: 'north', pair: -10.2, ready: true },
  // Tier A heroes (artist-3d, fitted to cartographer's tierA_notes). The
  // Thompson Center's curve (+Z front, +X side) goes on the Randolph / Clark
  // corner; its 113 x 99 m model is turned to face south and filled to the
  // block (stretch: per-axis fit, within that factor of the uniform scale)
  { id: 'thompson_center', file: 'thompson_center.glb', trueHeightM: 94, face: 'south', fit: 'footprint', maxH: 1.0, stretch: 1.3, ready: true },
  // Front (+Z, the podium side) west on Michigan Ave: 1255 is the avenue's
  // east side here (the notes' 'east' / Grant Park front is north of Roosevelt)
  { id: 'sky55_1255_s_michigan', file: 'sky55_1255_s_michigan.glb', trueHeightM: 129.4, face: 'west', ready: true },
  // Front (+Z) west on Michigan Ave; mirrored model, taller tower (-X) at the
  // north end on the river
  { id: 'michigan_333_n', file: 'michigan_333_n.glb', trueHeightM: 130, face: 'west', ready: true },
  // Native 56 x 25 m (cloud-3d refit to the layout outline), long axis
  // east-west at the layout rot; the crown bay on the narrow east end over LaSalle
  { id: 'lasalle_120_n', file: 'lasalle_120_n.glb', trueHeightM: 152.7, ready: true },
  // Tier A batches 2-3 (artist-3d, native to cartographer's footprints, +Z the
  // notes' FRONTS face). face: the street on the address's side (even numbers
  // west / north of the street). Corner lots whose +Z long face is on the cross
  // street face it (Century on Adams, Reliance on Washington, Crane on 9th,
  // Silversmith on Madison); no face: the model's front is its long side but
  // the street front is the narrow end (refits requested)
  { id: 'northern_trust_50_s_lasalle', file: 'northern_trust_50_s_lasalle.glb', trueHeightM: 53.2, face: 'east', ready: true },
  { id: 'manhattan_building', file: 'manhattan_building.glb', trueHeightM: 60.8, face: 'west', ready: true },
  { id: 'lakeview_building_116_s_michigan', file: 'lakeview_building_116_s_michigan.glb', trueHeightM: 64.6, face: 'east', ready: true }, // refit: +Z the 11 m Michigan end
  { id: 'johnson_publishing_820_s_michigan', file: 'johnson_publishing_820_s_michigan.glb', trueHeightM: 45.6, face: 'east', ready: true }, // refit: +Z the 21 m Michigan end
  { id: 'renelle_403_n_wabash', file: 'renelle_403_n_wabash.glb', trueHeightM: 68.4, face: 'west', ready: true },
  { id: 'chicago_motor_club', file: 'chicago_motor_club.glb', trueHeightM: 68.4, face: 'south', ready: true }, // refit: +Z the 14 m E Wacker Pl end
  { id: 'pontiac_building', file: 'pontiac_building.glb', trueHeightM: 53.2, face: 'east', ready: true },
  { id: 'silversmith_building', file: 'silversmith_building.glb', trueHeightM: 38, face: 'north', ready: true },
  // Michigan Ave front block of the club (b460's rear stays a kit block)
  { id: 'chicago_athletic_assoc', file: 'chicago_athletic_assoc.glb', trueHeightM: 68.4, face: 'east', ready: true },
  { id: 'lasalle_350_n', file: 'lasalle_350_n.glb', trueHeightM: 57, face: 'east', ready: true },
  { id: 'lsd_644_n_hotel', file: 'lsd_644_n_hotel.glb', trueHeightM: 90.8, face: 'east', ready: true },
  { id: 'century_building', file: 'century_building.glb', trueHeightM: 60.8, face: 'north', ready: true },
  { id: 'reliance_building', file: 'reliance_building.glb', trueHeightM: 53.2, face: 'north', ready: true },
  { id: 'crane_company_building', file: 'crane_company_building.glb', trueHeightM: 41.8, face: 'south', ready: true },
  // Relief front (+Z) is the narrow end, on Madison (110 W: north side)
  { id: 'st_peters_in_the_loop', file: 'st_peters_in_the_loop.glb', trueHeightM: 26.6, face: 'south', ready: true },
  { id: 'chicago_club', file: 'chicago_club.glb', trueHeightM: 32, face: 'north', ready: true },
];
// Real buildings from public data (tools/chicago_buildings: OSM 3D massing +
// a facade reviewed against photos), generated list. World axes at exact
// scale, one draw each, tiny meshes (no LOD1 twin). Phones keep the kit block
// for desktopOnly ones (draw budget).
const _HEROES = CHICAGO_HEROES.filter((h) => !(isMobile && h.desktopOnly));
for (const h of _HEROES) CHICAGO_LANDMARK_GLBS.push({ id: h.id, file: h.file, trueHeightM: h.trueHeightM, exact: true, atOrigin: true, lod1: false, ready: true, far: h.far });
// Generic downtown blocks, picked by height bucket like Tokyo's pools.
// share: fraction of that bucket's blocks that use it (the rest stay boxes),
// so one model doesn't repeat on every block.
// Buckets match the manifest's heightBucket: short < 18u (90 m), medium
// 18-40u, tall above.
const CHICAGO_GENERIC_GLBS = [
  // gen_low2_*: the 'low' bucket (blocks under 7u), +Z street face. Downtown
  // commercial types only: no greystones, walk-ups or courtyard flats in the Loop
  // brick_shop v2: 17 x 13.9 m, 13.7 m tall commercial (was an 8 x 20 m
  // row lot): only on blocks up to 4u so it isn't blown up to a giant shop
  { file: 'gen_low2_brick_shop.glb', bucket: 'low', hM: 13.7, maxH: 4, share: 0.7, ready: true },
  { file: 'gen_low2_terracotta_comm.glb', bucket: 'low', hM: 17.7, share: 0.7, ready: true },
  { file: 'gen_low2_warehouse.glb', bucket: 'low', hM: 41, share: 0.4, ready: true },
  { file: 'gen_low2_modern_mid.glb', bucket: 'low', hM: 23, share: 0.5, ready: true },
  // TRELLIS downtown commercial low-rise (artist-3d / cloud-3d). maxH (u):
  // only on blocks up to that height (a 5 m strip scaled up to a 30 m block
  // reads as a giant)
  { file: 'gen_low2_bank.glb', bucket: 'low', hM: 11, share: 0.6, ready: true },
  { file: 'gen_low2_loft.glb', bucket: 'low', hM: 22, share: 0.6, ready: true },
  { file: 'gen_low2_chicago_school.glb', bucket: 'low', hM: 30, share: 0.5, ready: true }, // cream Chicago School office, 30 m
  { file: 'gen_low2_garage_retail.glb', bucket: 'low', hM: 11, maxH: 4, share: 0.5, ready: true },
  { file: 'gen_low2_retail_strip.glb', bucket: 'low', hM: 5, maxH: 3, share: 0.6, ready: true },
  // gen_low3_*: tools/street_kit, street types of one to six storeys (hM: how tall it is in life, metres. Lots here
  // are mostly 5 to 15 m tall, and a 30 m model shrunk to one had doors a child's size: _fillPool goes by it). One to
  // three hundred triangles each: no far twins. The second lot of them (hot dog stand to Loop office) is for the heights
  // the city's own building footprints (data.cityofchicago.org, syp8-uezg) showed the most repeats at: under 13 m, and 22 to 50
  { file: 'gen_low3_corner_store.glb', bucket: 'low', hM: 6.2, maxH: 2, ready: true },
  { file: 'gen_low3_auto_garage.glb', bucket: 'low', hM: 6.5, maxH: 2, ready: true },
  { file: 'gen_low3_sawtooth.glb', bucket: 'low', hM: 8.4, maxH: 2.6, ready: true },
  { file: 'gen_low3_workshop.glb', bucket: 'low', hM: 10.4, maxH: 3.2, ready: true },
  { file: 'gen_low3_deco_shops.glb', bucket: 'low', hM: 10.6, maxH: 3.2, ready: true },
  { file: 'gen_low3_greystone_shop.glb', bucket: 'low', hM: 13, maxH: 4, ready: true },
  { file: 'gen_low3_fulton_market.glb', bucket: 'low', hM: 13, maxH: 4, ready: true },
  { file: 'gen_low3_italianate_row.glb', bucket: 'low', hM: 13.3, maxH: 4, ready: true },
  { file: 'gen_low3_glass_store.glb', bucket: 'low', hM: 13.6, maxH: 4, ready: true },
  { file: 'gen_low3_tavern.glb', bucket: 'low', hM: 13.9, maxH: 4, ready: true },
  { file: 'gen_low3_motor_row.glb', bucket: 'low', hM: 14.9, maxH: 4.5, ready: true },
  { file: 'gen_low3_infill_flats.glb', bucket: 'low', hM: 17.4, ready: true },
  { file: 'gen_low3_panel_office.glb', bucket: 'low', hM: 17.7, ready: true },
  { file: 'gen_low3_brutalist.glb', bucket: 'low', hM: 24.8, ready: true },
  { file: 'gen_low3_romanesque.glb', bucket: 'low', hM: 25, ready: true },
  { file: 'gen_low3_printers_loft.glb', bucket: 'low', hM: 30.3, ready: true },
  { file: 'gen_low3_hot_dog_stand.glb', bucket: 'low', hM: 5.1, maxH: 1.5, share: 0.2, desktopOnly: true, ready: true },
  { file: 'gen_low3_gas_station.glb', bucket: 'low', hM: 5.5, maxH: 1.6, share: 0.2, desktopOnly: true, ready: true },
  { file: 'gen_low3_bow_truss_garage.glb', bucket: 'low', hM: 7.2, maxH: 2.2, desktopOnly: true, ready: true },
  { file: 'gen_low3_coach_house.glb', bucket: 'low', hM: 7.8, maxH: 2.3, desktopOnly: true, ready: true },
  { file: 'gen_low3_workers_cottages.glb', bucket: 'low', hM: 8.6, maxH: 2.6, desktopOnly: true, ready: true },
  { file: 'gen_low3_storefront_flat.glb', bucket: 'low', hM: 8.8, maxH: 2.6, ready: true },
  { file: 'gen_low3_eighties_townhouses.glb', bucket: 'low', hM: 9.7, maxH: 2.9, desktopOnly: true, ready: true },
  { file: 'gen_low3_brick_two_flats.glb', bucket: 'low', hM: 10.2, maxH: 3.1, ready: true },
  { file: 'gen_low3_frame_two_flat.glb', bucket: 'low', hM: 10.5, maxH: 3.1, desktopOnly: true, ready: true },
  { file: 'gen_low3_substation.glb', bucket: 'low', hM: 10.9, maxH: 3.3, share: 0.3, desktopOnly: true, ready: true },
  { file: 'gen_low3_nineties_townhouses.glb', bucket: 'low', hM: 12, maxH: 3.6, desktopOnly: true, ready: true },
  { file: 'gen_low3_six_flat.glb', bucket: 'low', hM: 12.5, maxH: 3.8, ready: true },
  { file: 'gen_low3_greystone_flats.glb', bucket: 'low', hM: 12.9, maxH: 3.9, ready: true },
  { file: 'gen_low3_courtyard_building.glb', bucket: 'low', hM: 13.1, maxH: 3.9, share: 0.8, desktopOnly: true, ready: true },
  { file: 'gen_low3_engine_house.glb', bucket: 'low', hM: 13.6, maxH: 4.1, share: 0.35, desktopOnly: true, ready: true },
  { file: 'gen_low3_second_empire_row.glb', bucket: 'low', hM: 14.2, maxH: 4.3, desktopOnly: true, ready: true },
  { file: 'gen_low3_uptown_terracotta.glb', bucket: 'low', hM: 14.4, maxH: 4.3, share: 0.6, desktopOnly: true, ready: true },
  { file: 'gen_low3_neighborhood_theatre.glb', bucket: 'low', hM: 15.2, maxH: 4.6, share: 0.25, desktopOnly: true, ready: true },
  { file: 'gen_low3_board_school.glb', bucket: 'low', hM: 23.4, maxH: 7, share: 0.35, desktopOnly: true, ready: true },
  { file: 'gen_low3_concrete_flats.glb', bucket: 'low', hM: 34, maxH: 10.2, desktopOnly: true, ready: true },
  { file: 'gen_low3_chicago_school_block.glb', bucket: 'low', hM: 37.9, maxH: 11.4, ready: true },
  { file: 'gen_low3_residential_hotel.glb', bucket: 'low', hM: 41.2, maxH: 12.4, share: 0.8, desktopOnly: true, ready: true },
  { file: 'gen_low3_cold_storage.glb', bucket: 'low', hM: 41.4, maxH: 12.4, share: 0.35, desktopOnly: true, ready: true },
  { file: 'gen_low3_warehouse_tower.glb', bucket: 'low', hM: 46.9, maxH: 14.1, share: 0.4, desktopOnly: true, ready: true },
  { file: 'gen_low3_loop_office.glb', bucket: 'low', hM: 52, maxH: 15.6, ready: true },
  { file: 'gen_low_brick_loft.glb', bucket: 'short', hM: 24, ready: true },
  { file: 'gen_low_limestone_block.glb', bucket: 'short', hM: 25, ready: true },
  { file: 'gen_low_terracotta_office.glb', bucket: 'short', hM: 29, ready: true },
  { file: 'gen_short_brick_hotel.glb', bucket: 'short', hM: 67.5, ready: true },
  // trueM [w, h, d]: only on lots within +-25% of the deck's true size (it
  // was picked for big blocks and blown up 2.5-3x); bigger lots take others
  { file: 'parking_deck.glb', bucket: 'low', share: 0.4, trueM: [76, 20.3, 40], ready: true },
  { file: 'gen_mid_deco_setback.glb', bucket: 'medium', ready: true },
  { file: 'gen_mid_mies_box.glb', bucket: 'medium', ready: true },
  { file: 'gen_mid_glass_condo.glb', bucket: 'medium', ready: true },
  { file: 'gen_tall_pomo_granite.glb', bucket: 'tall', ready: true },
  { file: 'gen_tall_glass_office.glb', bucket: 'tall', ready: true },
  { file: 'gen_tall_concrete_resi.glb', bucket: 'tall', ready: true },
];
// Street props: name -> file (same folder as the buildings).
const CHI_PROP_BASE = CHI_BASE;
const CHICAGO_PROP_GLBS = [
  { name: 'chi_streetlamp', file: 'chicago_streetlamp.glb', ready: true },
  { name: 'chi_bus_shelter', file: 'cta_bus_shelter.glb', ready: true },
  // US mast-arm signal: origin at the pole base, lenses face +Z, arm along +X
  { name: 'chi_traffic_signal', file: 'traffic_signal.glb', ready: true },
  { name: 'chi_hot_dog_cart', file: 'hot_dog_cart.glb', ready: true },
];
// Extra traffic (front faces +Z, real-world metres like the Tokyo vehicles).
const CHICAGO_VEHICLE_GLBS = [
  // cloud-3d: 12.05 m along Z, front +Z, wheels on y = 0. albedo 0.69: its
  // white body (a quarter of the texture) sat over the noon bloom threshold;
  // pure white now lands at sRGB 0xd8
  { url: CHI_BASE + 'cta_bus.glb', len: 12.05, weight: 8, parked: false, albedo: 0.69, ready: true },
  { url: CHI_BASE + 'chicago_taxi.glb', len: 4.92, weight: 18, ready: true },
  // v2 has its own lightbar_red/_blue lens materials, which Car flashes
  // (lightBar adds a procedural bar only if a model has none)
  { url: CHI_BASE + 'police_suv.glb', len: 5.14, weight: 6, lightBar: true, parked: false, ready: true }, // its lightbar flashes: never parked in a lot
  { url: CHI_BASE + 'sedan_red.glb', len: 4.82, weight: 14, ready: true },
  { url: CHI_BASE + 'sedan_blue.glb', len: 4.82, weight: 12, ready: true },
  { url: CHI_BASE + 'sedan_silver.glb', len: 4.82, weight: 12, ready: true },
  // Plain white box truck (artist-3d): 7.56 m, a full 6u kerb slot, so never
  // parked; white body at the bus's 0.69 albedo for the noon bloom; major
  // streets only like the bus (2.1u wide: its kerb wheels rode the sidewalk)
  { url: CHI_BASE + 'box_truck.glb', len: 7.5, weight: 8, parked: false, albedo: 0.69, minRoadW: 6.5, ready: true },
];
// Kit pieces placed many times: the generic bascule bridge (scaled to each
// bridges[] entry, spans along its local X) and the L track segment (tiled
// along elevatedRail; length along local `axis`, `len` metres).
const CHICAGO_KIT_GLBS = {
  bascule_bridge: { file: 'bascule_bridge.glb', ready: true },
  l_track_segment: { file: 'l_track_segment.glb', axis: 'x', len: 40, ready: true },
  // 90-degree left curve from the origin heading +X to (30, 0, -30) heading -Z
  l_track_curve: { file: 'l_track_curve.glb', radius: 30, ready: true },
  // One car along glTF X, base at rail top; coupled every 14.9 m
  l_train: { file: 'l_train.glb', ready: true },
  // River boats (cloud-3d): bow +Z, y = 0 at the keel (sink ~1.1 m)
  tour_boat: { file: 'tour_boat.glb', len: 25, sinkM: 1.0, ready: true },
  water_taxi: { file: 'water_taxi.glb', len: 15, sinkM: 1.1, ready: true },
  // Hero Michigan Ave bridge, same node scheme as bascule_bridge
  dusable_bridge: { file: 'dusable_bridge.glb', ready: true },
  // Station: spans x = -60..60 m at the track's deck height (replaces 3 segments)
  l_station: { file: 'l_station.glb', len: 120, ready: true },
  // Riverwalk tile: 12 m along X, +Z = river side, y = 0 waterline, street at 6 m
  riverwalk: { file: 'riverwalk.glb', len: 12, street: 6, ready: true },
  // Street furniture placed in bulk (metres; scaled by FURNITURE_UPM)
  sailboat_moored: { file: 'sailboat_moored.glb', ready: true },
  // Harbour boats (artist-3d): bow +Z, keel at y 0, sunk sinkM to the waterline
  boat_cruiser_sail: { file: 'boat_cruiser_sail.glb', len: 11.1, sinkM: 1.9, ready: true },
  boat_motor_yacht: { file: 'boat_motor_yacht.glb', len: 12.9, sinkM: 1.1, ready: true },
  boat_center_console: { file: 'boat_center_console.glb', len: 7.0, sinkM: 0.6, ready: true },
  // BP Pedestrian Bridge (artist-3d v3): compass axes, metres, bbox centred on
  // the origin; placed at (7.17, -142.45) yaw 0, true scale (7.2 m tall)
  bp_bridge: { file: 'bp_bridge.glb', at: [7.17, -142.45], heightM: 7.2, ready: true },
  // Maggie Daley Park (artist-3d): front +Z, metres; placed in the park block
  // at cartographer's spots. heightM: the model's true height; fit: w x d (m)
  // it may stretch toward in plan (the climbing wall's 26 x 24 m site)
  maggie_climbing_wall: { file: 'maggie_climbing_wall.glb', at: [29.2, -163.3], heightM: 12, fit: [26, 24], ready: true },
  // (placements: artist-3d's manifest layoutCentre / rotRad)
  maggie_net_tower: { file: 'maggie_net_tower.glb', at: [44.1, -127.0], heightM: 13.3, rot: -1.565, ready: true }, // Slide Crater
  maggie_play_ship: { file: 'maggie_play_ship.glb', at: [34.7, -137.0], heightM: 9, rot: 1.198, ready: true }, // The Sea; +Z the boarding broadside
  maggie_fieldhouse: { file: 'maggie_fieldhouse.glb', at: [28.0, -176.1], heightM: 5, rot: 0.018, ready: true }, // model size (OSM's is an 84 x 5 m sliver); glass front +Z into the park
  planter_bollard: { file: 'planter_bollard.glb', ready: true },
  // Soldier Field north wing wall: 105 x 10 x 20 m limestone, length along X
  soldier_field_wing: { file: 'soldier_field_wing.glb', ready: true },
  // desktopOnly: phones neither download nor place them (draw budget)
  // (its model stands on two steps of the revetment, three metres of white block behind every bench on the grass: halfM keeps the bench)
  lakefront_trail_bench: { file: 'lakefront_trail_bench.glb', halfM: 1.2, lod1: false, desktopOnly: true, ready: true },
  newspaper_box_cluster: { file: 'newspaper_box_cluster.glb', desktopOnly: true, ready: true },
  // Divvy-style dock: 12.5 m row along X, bikes face +Z, kiosk at +X
  bike_share_rack: { file: 'bike_share_rack.glb', ready: true },
};
const _kit = (id) => (CHICAGO_KIT_GLBS[id]?.ready ? CHI_BASE + CHICAGO_KIT_GLBS[id].file : null);

// (a bucket with no Chicago block GLB ready builds Chicago-coloured boxes)
const TOKYO_GENERIC = { tall: [], medium: [], short: [], low: [] };

// Front (+Z) direction of the procedural massing, where it matters
const PROC_FACE = { chicago_theatre: 'west' }; // faces State St
const _landmarkGLB = (id) => CHICAGO_LANDMARK_GLBS.find((g) => g.ready && (g.ids ? g.ids.includes(id) : g.id === id));
// desktopOnly on a generic entry: phones skip that template (the phone
// draw budget caps how many kit types a bucket can use; never boxes)
const _genericOK = (g) => g.ready && !(isMobile && g.desktopOnly) && (!_firstKit || FIRST_KIT.has(g.file));
// (the first visit's street makes do with these: each one is a file to wait for)
let _firstKit = false;
const FIRST_KIT = new Set(['gen_low3_deco_shops.glb', 'gen_low3_glass_store.glb', 'gen_low3_loop_office.glb', 'gen_low_brick_loft.glb', 'gen_low_terracotta_office.glb', 'gen_short_brick_hotel.glb', 'gen_mid_deco_setback.glb', 'gen_mid_mies_box.glb', 'gen_tall_glass_office.glb']);
const FIRST_PIECES = ['bascule_bridge', 'l_track_segment', 'l_track_curve', 'l_train', 'l_station', 'planter_bollard', 'newspaper_box_cluster', 'bike_share_rack'];
function _pool(bucket) {
  bucket = _ownBucket(bucket);
  const own = CHICAGO_GENERIC_GLBS.filter((g) => _genericOK(g) && g.bucket === bucket).map((g) => CHI_BASE + g.file);
  return own.length ? own : TOKYO_GENERIC[bucket].map((n) => `./assets/buildings/${n}.glb`);
}
// The kit pieces a merged townhouse run (src row_merge) may use
const ROW_BRICK = /gen_low2_(brick_shop|terracotta_comm|chicago_school|loft|retail_strip|warehouse)\.glb$|gen_low3_(italianate_row|greystone_shop|tavern|workshop|corner_store|deco_shops|romanesque|printers_loft|storefront_flat|brick_two_flats|frame_two_flat|workers_cottages|eighties_townhouses|nineties_townhouses|six_flat|greystone_flats|second_empire_row)\.glb$/;
/** Fill candidates for a lot of height h: its bucket's kit plus the wider
 *  low-rise commercial pieces (any whose maxH allows the height). Of those, the ones about that tall in life; of those,
 *  the ones that don't stand next door already (avoid); and of those a hand of FILL_HAND dealt for this lot: the piece that
 *  covers it best is taken (city.js _placeFillGLB), and out of them all that was the same few every time. A rare one
 *  (share: a gas station, a theatre) is thought of for that share of the lots only. sc: units a metre */
const FILL_HAND = 7;
function _fillPool(h, avoid = null, sc = 0.2) {
  const b = _ownBucket(_bucket(h));
  const all = CHICAGO_GENERIC_GLBS.filter((g) => _genericOK(g) && (g.bucket === b || g.bucket === 'low' || g.bucket === 'short') && (!g.maxH || h <= g.maxH * 1.5) && g.file !== 'parking_deck.glb');
  const least = (list, from, n) => (list.length >= n ? list : from);
  // (fewer than four of them: the five that come nearest. It took any then, and a thirteen-storey office stood pressed flat on a shed's lot)
  const off = (g) => (g.hM ? Math.abs(Math.log(h / (g.hM * sc))) : 0.4);
  const near = least(all.filter((g) => !g.hM || (h / (g.hM * sc) > 0.62 && h / (g.hM * sc) < 1.5)), all.slice().sort((a, b) => off(a) - off(b)).slice(0, 5), 4);
  const other = least(near.filter((g) => !avoid?.has(CHI_BASE + g.file)), near, 4);
  const hand = least(other.filter((g) => Math.random() < (g.share ?? 1)), other, 2).map((g) => CHI_BASE + g.file);
  for (let i = hand.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [hand[i], hand[k]] = [hand[k], hand[i]]; }
  return hand.slice(0, FILL_HAND);
}
/** A piece with trueM ([w, h, d] metres) fits a w x d x h lot (u; sc u/m)
 *  only within +-25% of that size, either way round in plan */
function _trueFit(g, w, d, h, sc) {
  if (!g.trueM) return true;
  const [tw, th, td] = g.trueM.map((v) => v * sc);
  const near = (a, b) => a >= b * 0.75 && a <= b * 1.25;
  return near(h, th) && ((near(w, tw) && near(d, td)) || (near(w, td) && near(d, tw)));
}
/** One url from the bucket's pool, weighted by share (default 1), avoiding
 *  `avoid` (the models already standing in the neighbouring cells). */
function _pickGeneric(bucket, avoid, h = 0, w = 0, d = 0, sc = 0.2) {
  bucket = _ownBucket(bucket);
  const all = CHICAGO_GENERIC_GLBS.filter((g) => _genericOK(g) && g.bucket === bucket && _trueFit(g, w, d, h, sc));
  const fit = all.filter((g) => !g.maxH || h <= g.maxH);
  const own = fit.length ? fit : all;
  if (!own.length) { const p = _pool(bucket); return p[Math.floor(Math.random() * p.length)]; }
  const ok = avoid ? own.filter((g) => !avoid.has(CHI_BASE + g.file)) : own;
  const list = ok.length ? ok : own;
  let r = Math.random() * list.reduce((a, g) => a + (g.share ?? 1), 0);
  for (const g of list) { r -= g.share ?? 1; if (r < 0) return CHI_BASE + g.file; }
  return CHI_BASE + list[list.length - 1].file;
}
// Layout buildings tiled with a specific kit model: a uniform-scale nx x nz
// grid of copies (each fitted to its cell, stretch <= 1.3) at the model's
// true height. The Waldron Parking Deck (169 x 165 m) south of Soldier
// Field from the 76 x 40 x 20 m parking deck.
const GENERIC_TILES = {
  b507: { file: 'parking_deck.glb', nx: 2, nz: 4, hM: 20.3 },
  // 120 N LaSalle's 5-level garage on the Wells side (36 x 18 m, ~16 m): the
  // deck shrunk to the lot, 5 levels at 16 m (stretch: per-axis, within that
  // x the uniform fit)
  gap_3: { file: 'parking_deck.glb', nx: 1, nz: 1, hM: 16, stretch: 2.2 },
  // Soldier Field's north wing walls (one wall model, length along X)
  b_soldier_field_wing_nw: { file: 'soldier_field_wing.glb', nx: 1, nz: 1, hM: 14.5 },
  b_soldier_field_wing_ne: { file: 'soldier_field_wing.glb', nx: 1, nz: 1, hM: 14.5 },
};
// Every block gets a kit GLB: 'low' (< 7u, the gen_low2_* kit) borrows the
// short kit until its own pieces are ready
const _bucket = (h) => (h >= 40 ? 'tall' : h >= 18 ? 'medium' : h >= 7 ? 'short' : 'low');
const _ownBucket = (bucket) => (bucket === 'low' && !CHICAGO_GENERIC_GLBS.some((g) => _genericOK(g) && g.bucket === 'low') ? 'short' : bucket);
const DIRS = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] };
/** rot + k*90deg whose local +Z (sin r, cos r) points closest to `face`
 *  (or whose local +X (cos r, -sin r) does, for faceX). */
function _faceRot(rot, face, alongX = false) {
  const d = DIRS[face];
  if (!d) return rot;
  let best = rot, bd = -2;
  for (let k = 0; k < 4; k++) {
    const r = rot + k * Math.PI / 2;
    const v = alongX ? [Math.cos(r), -Math.sin(r)] : [Math.sin(r), Math.cos(r)];
    const dot = v[0] * d[0] + v[1] * d[1];
    if (dot > bd) { bd = dot; best = r; }
  }
  return best;
}

/** Building GLB urls the first visit's street loads (its layout is in by then). */
export function firstBuildingGLBs() {
  const had = _firstKit; _firstKit = true;
  const kit = [..._pool('tall'), ..._pool('medium'), ..._pool('short'), ..._pool('low')]; _firstKit = had;
  return [..._firstLayout.landmarks.map((lm) => _landmarkGLB(lm.id)).filter(Boolean).map((g) => CHI_BASE + g.file), ...FIRST_PIECES.filter((id) => !(isMobile && CHICAGO_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean), ...kit];
}
/** Building GLB urls the Chicago level loads. */
export function chicagoBuildingGLBs() {
  return [
    ...CHICAGO_LANDMARK_GLBS.filter((g) => g.ready).map((g) => CHI_BASE + g.file),
    ...Object.keys(CHICAGO_KIT_GLBS).filter((id) => !(isMobile && CHICAGO_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean),
    ...Object.values(CHICAGO_REAR_GLBS).filter((g) => g.ready).map((g) => CHI_BASE + g.file),
    ..._pool('tall'), ..._pool('medium'), ..._pool('short'), ..._pool('low'),
    ...festBuildingGLBs(),
  ];
}
/** GLB urls with a <name>_lod1.glb twin on disk (every ready landmark/kit file). */
export function chicagoLod1GLBs() {
  return [...CHICAGO_LANDMARK_GLBS.filter((g) => g.ready && g.lod1 !== false).map((g) => CHI_BASE + g.file),
    ...Object.keys(CHICAGO_KIT_GLBS).filter((id) => CHICAGO_KIT_GLBS[id].lod1 !== false && !(isMobile && CHICAGO_KIT_GLBS[id].desktopOnly)).map(_kit).filter(Boolean),
    ...CHICAGO_PROP_GLBS.filter((p) => p.ready).map((p) => CHI_PROP_BASE + p.file),
    ...CHICAGO_GENERIC_GLBS.filter((g) => _genericOK(g) && !/^gen_low3_/.test(g.file)).map((g) => CHI_BASE + g.file),
    ...CHICAGO_VEHICLE_GLBS.filter((v) => v.ready).map((v) => v.url), ...festBuildingGLBs()];
}

/** Chicago-only street props as [{ name, url }]. */
export function chicagoPropGLBs() {
  return CHICAGO_PROP_GLBS.filter((p) => p.ready).map((p) => ({ name: p.name, url: CHI_PROP_BASE + p.file }));
}
/** Chicago-only vehicle defs for loadCarTemplates. */
export function chicagoVehicleGLBs() {
  return CHICAGO_VEHICLE_GLBS.filter((v) => v.ready).map((v) => ({ ...v, levels: ['chicago'] }));
}

// --------------- layout normalisation ---------------
const _pt = (p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.z]);
/** Footprint polygon or rect -> axis-aligned { x, z, w, d, rotY }. */
function _rect(o) {
  if (o.footprint && Array.isArray(o.footprint) && o.footprint.length >= 3 && o.w === undefined) {
    const pts = o.footprint.map(_pt);
    // Oriented box from the longest edge; w/d along that edge
    let best = 0, ang = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > best) { best = l; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); }
    }
    const c = Math.cos(-ang), s = Math.sin(-ang);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of pts) {
      const u = x * c - z * s, v = x * s + z * c;
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v);
    }
    const cu = (x0 + x1) / 2, cv = (z0 + z1) / 2;
    const ci = Math.cos(ang), si = Math.sin(ang);
    return { x: cu * ci - cv * si, z: cu * si + cv * ci, w: x1 - x0, d: z1 - z0, rotY: -ang };
  }
  const f = o.footprint && !Array.isArray(o.footprint) ? o.footprint : o;
  return { x: +(f.x ?? o.x), z: +(f.z ?? o.z), w: +(f.w ?? f.width ?? 10), d: +(f.d ?? f.depth ?? 10), rotY: +(o.rotY ?? f.rotY ?? 0) };
}

// Landmark entries that are asset-kit pieces (tiled / instanced elsewhere), not
// single placed landmarks: the L track and stations, generic bridges, riverwalk.
// art_institute_lions: the art_institute GLB carries its own lions on the steps
const KIT_IDS = new Set(['bascule_bridge', 'l_track_segment', 'l_track_curve', 'l_station', 'riverwalk', 'dusable_bridge', 'art_institute_lions']);

/** Accepts the cartographer's schema (meta, water[], roadGraph, cx/cz/rot
 *  buildings, spawn.player) and the older dev placeholder. opts (a level's
 *  own, optional): minMajor / minMinor, its gameplay minimum street widths
 *  in place of 7 / 4.5 (Seattle's narrower streets); freeway: how wide one way of
 *  a freeway is, each drawn by itself; least: how small a lot is still built on
 *  ({ side, h }); left out, nothing changes. */
function _normalizeLayout(L, opts = {}) {
  const out = {};
  // (only on Chicago's own layout: the other cities normalise theirs through here too)
  if (_HEROES.length && L.buildings && L.landmarks && /^Chicago/.test(L.meta?.name || '')) {
    const HEROES = L.heroes ? _HEROES.filter((h) => L.heroes.includes(h.id)) : _HEROES; // (a piece of the map has those that stand in it)
    // Each hero stands in for its kit blocks, as one more landmark
    const gone = new Set(HEROES.flatMap((h) => h.replaces));
    L = { ...L, buildings: L.buildings.filter((o) => !gone.has(o.id) && !STANDINS.has(o.id) && !PIER_LOTS.has(o.id) && !PLAZA_BLOCKS.includes(o.id)).map((o) => (o.id === 'gap_175' ? { ...o, height: 1.8, levels: 2 } : o)), // (gap_175: the Marine Safety Station, two storeys; the survey gave no height)
      landmarks: [...L.landmarks, ...(HEROES.map((h) => ({ id: h.id, name: h.name, x: h.x, z: h.z, rot: 0, w: h.w, d: h.d, height: h.height, heightMetres: h.heightMetres, kind: 'building', fromMap: true })))] };
  }
  // Real-scale map (0.2 u/m): street furniture and sidewalks shrink to match
  out.scale = L.meta?.scale || L.unitsPerMeter || 0;
  out.real = out.scale > 0 && out.scale < 0.5 && !L.devPlaceholder;
  const b = L.bounds || {};
  out.bounds = { minX: +b.minX, maxX: +b.maxX, minZ: +b.minZ, maxZ: +b.maxZ };
  const sp = L.spawn?.player || L.spawn || { x: 0, z: 0 };
  out.spawn = Array.isArray(sp) ? { x: sp[0], z: sp[1] } : { x: +sp.x, z: +sp.z, rot: sp.rot !== undefined ? +sp.rot : undefined };
  out.enemySpawns = (L.spawn?.enemies || []).map((e) => [+e.x, +e.z]);
  const kindOf = (r) => r.kind || (r.class === 'lsd' ? 'lsd' : r.class === 'minor' ? 'minor' : r.class === 'major' ? 'major' : 'street');
  // Gameplay widths: true-scale streets are only ~1.5 Tokyo cars wide, so
  // real-scale maps get minimum widths per class (landmarks stay exact;
  // ordinary buildings are trimmed back from the wider roads below)
  // Real scale: major streets two lanes each way at 3.5u (7u), minor ones a
  // lane each way (4.5u); the old 8.5 / 6 read ~3x a Loop street and cost
  // ~38% of the building footprints to the road trim
  const minW = (cls) => (out.real ? (cls === 'lsd' ? 12 : cls === 'minor' ? opts.minMinor ?? 4.5 : opts.minMajor ?? 7) : 0);
  out.roads = (L.roads || []).map((r) => ({
    id: r.id, name: r.name || '', kind: kindOf(r), expressway: !!r.expressway,
    width: Math.max(opts.freeway && r.expressway && r.class !== 'lsd' ? opts.freeway : minW(r.class), +(r.width || (r.kind === 'lsd' ? 16 : r.kind === 'arterial' ? 12 : r.kind === 'alley' ? 4 : 9))),
    points: (r.points || r.polyline || []).map(_pt),
  })).filter((r) => r.points.length >= 2);
  // Lake Shore Drive's other carriageway and its ramps are separate OSM ways
  // a few metres off the 'lsd' line: inside the widened 12u drive they drew
  // a second centre line and ran traffic across it. Drop any road running
  // along an LSD line (within 20 deg) that lies mostly inside its ribbon
  const swallowed = out.real ? _lsdSwallowed(out.roads) : new Set();
  out.roads = out.roads.filter((r) => !swallowed.has(r.id));
  // Divided roads (LSD, Michigan, Columbus...) are two one-way OSM ways a few
  // metres apart; widened to two-way gameplay roads they overlapped, each with
  // its own centre line, and traffic on one rode the other's double yellow.
  // Each overlapping parallel pair is pulled onto its shared midline (road
  // polylines and car graph alike, by vertex, so junctions stay joined) and
  // drawn once
  const expressway = new Set(out.roads.filter((r) => r.expressway).map((r) => r.id));
  const carriage = out.real ? _mergeCarriageways(opts.freeway ? out.roads.filter((r) => !r.expressway) : out.roads) : { dense: new Map(), moved: new Map(), dropped: new Set() };
  const onMid = (pts, id) => (carriage.dense.has(id) ? _onMidline(pts, carriage.dense.get(id), carriage.moved)
    : pts.map((p) => carriage.moved.get(_vkey(p)) || p));
  for (const r of out.roads) r.points = onMid(r.points, r.id);
  out.roads = out.roads.filter((r) => !carriage.dropped.has(r.id));
  // Car network: the explicit road graph when there is one. Minor roads are
  // left out, and so are expressways: planar noding makes false junctions
  // where they fly over the street grid.
  out.netRoads = L.roadGraph
    ? L.roadGraph.edges.filter((e) => e.class !== 'minor' && !expressway.has(e.road) && !swallowed.has(e.road))
      .map((e) => ({ width: Math.max(minW(e.class), +e.width), points: onMid(e.points.map(_pt), e.road) }))
    : out.roads.filter((r) => r.kind !== 'alley');
  const W = L.water || {};
  const waters = Array.isArray(W) ? W : [
    ...(W.lake || L.lake ? [{ kind: 'lake', polygon: (W.lake || L.lake).polygon || W.lake || L.lake }] : []),
    ...[].concat(W.river || W.rivers || L.river || []).filter((r) => r.polygon).map((r) => ({ kind: 'river', polygon: r.polygon })),
  ];
  // (Wolf Point's pool and Ogden Slip belong to the river, whatever the map calls them)
  out.water = waters.map((w) => ({ id: w.id, kind: ['lake_2', 'lake_4'].includes(w.id) ? 'river' : w.kind || 'lake', polygon: (w.polygon || []).map(_pt), holes: (w.holes || []).map((h) => h.map(_pt)).filter((h) => !isHull(h)) }))
    .filter((w) => w.polygon.length >= 3);
  const rivers = L.riverCenterlines || [].concat(Array.isArray(W) ? [] : (W.river || W.rivers || L.river || []));
  out.rivers = rivers.map((r) => ({
    width: +(r.width || 20),
    points: (r.centerline || r.points || []).map(_pt),
    polygon: r.polygon ? r.polygon.map(_pt) : null,
  })).filter((r) => r.points.length >= 2);
  out.riverwalk = (L.riverwalk || []).map((r) => ({ width: +(r.width || 2.4), points: r.points.map(_pt) })).filter((r) => r.points.length >= 2);
  out.parks = (L.parks || []).map((p) => ({
    id: p.id, name: p.name || '', kind: p.kind || 'park', surface: p.surface || '', fill: p.src === 'landuse_fill',
    polygon: (p.polygon || p.points || []).map(_pt),
    paths: (p.paths || []).map((q) => ({ width: +(q.width || 2.4), points: (q.points || q).map(_pt) })),
  })).filter((p) => p.polygon.length >= 3);
  // Standalone footpaths (cartographer's landuse fill: Lakefront Trail, harbour edge)
  out.paths = (L.paths || []).map((q) => ({ width: +(q.width || 1), points: (q.points || []).map(_pt) })).filter((q) => q.points.length >= 2);
  out.rail = [].concat(L.elevatedRail || L.rail || []).map((r) => ({
    // Real-scale L decks raised to 3.2u so a bus (~2.6u) clears them
    id: r.id, name: r.name || '', closed: !!r.closed, height: Math.max(out.real ? 3.2 : 0, +(r.height || 5.5)), width: +(r.width || 6.4),
    points: (r.points || r.polyline || []).map(_pt),
  })).filter((r) => r.points.length >= 2);
  out.stations = (L.railStations || []).map((st) => ({ x: +st.x, z: +st.z, rotY: +(st.rot || 0), length: +(st.length || 20) }));
  // Bridge length runs along the local X axis of rot (same convention as building w)
  out.bridges = (L.bridges || []).map((g) => ({
    id: g.id, name: g.name || '', x: +(g.x ?? g.pos?.[0]), z: +(g.z ?? g.pos?.[1]),
    rotY: g.rot !== undefined ? +g.rot + Math.PI / 2 : +(g.rotY || 0),
    length: +(g.length || 30), carries: g.carries || 'road',
    width: Math.max(out.real && g.carries !== 'rail' ? 9.5 : 0, +(g.width || 12)),
  }));
  const lmIds = new Set((L.landmarks || []).map((l) => l.id));
  out.buildings = (L.buildings || [])
    .filter((o) => !(o.landmark && lmIds.has(o.landmark))) // the landmark itself stands there
    .map((o) => {
      const r = o.cx !== undefined ? { x: +o.cx, z: +o.cz, w: +o.w, d: +o.d, rotY: +(o.rot || 0) } : _rect(o);
      return { ...r, id: o.id, podiumOf: o.podiumOf || null, h: +(o.h ?? o.height ?? 12), style: o.style || null, phoneSkip: !!o.phoneSkip, rowMerge: o.src === 'row_merge' };
    })
    // Soldier Field's north wing walls need their own wall GLB (requested);
    // a generic block kit piece can't stand in for a 105 m x 10 m wall
    .filter((o) => !(o.podiumOf === 'soldier_field' && !_kit('soldier_field_wing')))
    // (least: the map's sheds, vents and kiosks. A four-storey warehouse squeezed onto one stood on the pavement no bigger than a mailbox)
    .filter((o) => Math.min(o.w, o.d) > (o.podiumOf || !opts.least ? 0.5 : opts.least.side) && o.h > (opts.least && o.w * o.d < 25 ? opts.least.h : 0.5));
  // Facades stop at a real Loop sidewalk, 0.6u (3 m) past the kerb: the old
  // 1.2 + 0.3 setback on top of the gameplay-widened roads left only about
  // half the Loop's building area standing. Street furniture lives in that
  // strip. The L structure (and its stations) clears buildings the same way
  const SIDEWALK_REAL = 0.6;
  if (out.real) {
    const railRibbons = out.rail.map((r) => ({ width: r.width + 0.6 - 2 * SIDEWALK_REAL, points: r.points }));
    const stationRibbons = out.stations.map((st) => {
      const ux = Math.cos(st.rotY), uz = -Math.sin(st.rotY), hl = st.length / 2;
      return { width: 9 - 2 * SIDEWALK_REAL, points: [[st.x - ux * hl, st.z - uz * hl], [st.x + ux * hl, st.z + uz * hl]] };
    });
    _clearRoads(out.buildings, [...out.roads, ...railRibbons, ...stationRibbons], SIDEWALK_REAL, out.water.map((w) => w.polygon));
    // What the widened streets swallowed whole, and what is left of a lot once two of them have trimmed it, does not stand
    // in the lanes (Chicago's Stock Exchange closed Ida B. Wells Drive, a row of Tokyo houses stood on a centre line)
    const inLane = _roadIndex(out.roads, 0, 0);
    out.buildings = out.buildings.filter((o) => {
      const c = Math.cos(o.rotY || 0), s = Math.sin(o.rotY || 0); let n = 0;
      for (let i = 0; i < 25; i++) {
        const u = ((i % 5) - 2) / 5 * o.w, v = (Math.floor(i / 5) - 2) / 5 * o.d;
        if (inLane(o.x + u * c + v * s, o.z - u * s + v * c, -0.35)) n++;
      }
      if (opts.least && !o.podiumOf && Math.min(o.w, o.d) < opts.least.side * 0.85) return false; // (trimmed to a sliver: a tower two metres deep)
      return n < 9 || (n < 13 && o.w * o.d > 150); // (a third of it; a great hall only when it is half in the street)
    });
  }
  const dus = (L.landmarks || []).find((o) => o.id === 'dusable_bridge');
  out.dusable = dus ? [+dus.x, +dus.z] : null;
  out.landmarks = (L.landmarks || []).filter((o) => !KIT_IDS.has(o.id)).map((o) => ({
    ...(o.rot !== undefined ? { x: +o.x, z: +o.z, w: +o.w, d: +o.d, rotY: +o.rot } : _rect(o)),
    id: o.id, name: o.name || o.id, h: +(o.h ?? o.height ?? 30), hp: o.hp, kind: o.kind || 'building', fromMap: !!o.fromMap,
    heightM: o.heightMetres ? +o.heightMetres : 0,
  }));
  return out;
}

const _vkey = (p) => Math.round(p[0] * 20) + ':' + Math.round(p[1] * 20);
/** Nearest point on polyline pts to (x, z): { d, p, dir, end (past an end) }. */
function _nearestOn(x, z, pts) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const px = a[0] + t * dx, pz = a[1] + t * dz, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { d, p: [px, pz], dir: [dx / Math.sqrt(l2), dz / Math.sqrt(l2)], end: (t <= 0 && i === 1) || (t >= 1 && i === pts.length - 1) };
  }
  return best;
}
/** Overlapping parallel road pairs (same kind; sampled every 2u, 60%+ of the
 *  shorter beside the other within 20 deg with their ribbons overlapping).
 *  Each road of a pair becomes a dense polyline (its vertices plus a point
 *  every 3u) pulled to the midpoint with the other line where they overlap,
 *  the pull fading out over TAPER u of road past the overlap so the centre
 *  line bends back instead of kinking. Returns dense (id -> { pts, at: vertex
 *  _vkey -> index }), moved (every paired vertex's new place, by _vkey, so
 *  cross streets' junction vertices follow) and the ids not drawn (the
 *  shorter of each pair; the kept one takes the wider width). */
function _mergeCarriageways(roads) {
  const TAPER = 8;
  const len = (r) => r.points.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - r.points[i][0], p[1] - r.points[i][1]), 0);
  const along = (r, s) => {
    let n = 0, hit = 0;
    for (let i = 1; i < r.points.length; i++) {
      const [x0, z0] = r.points[i - 1], [x1, z1] = r.points[i], l = Math.hypot(x1 - x0, z1 - z0) || 1;
      const k = Math.max(1, Math.ceil(l / 2));
      for (let j = 0; j <= k; j++) {
        n++;
        const q = _nearestOn(x0 + (x1 - x0) * j / k, z0 + (z1 - z0) * j / k, s.points);
        if (q && !q.end && q.d < (r.width + s.width) / 2 - 0.5 && Math.abs(((x1 - x0) * q.dir[0] + (z1 - z0) * q.dir[1]) / l) > Math.cos(Math.PI / 9)) hit++;
      }
    }
    return hit / n;
  };
  // a's dense polyline on the midline with b (reach: how far apart they pair)
  const toMid = (a, b, reach) => {
    const pts = [], at = new Map(), s = [];
    let acc = 0;
    a.points.forEach((p, i) => {
      if (i > 0) {
        const o = a.points[i - 1], l = Math.hypot(p[0] - o[0], p[1] - o[1]), k = Math.floor(l / 3);
        for (let j = 1; j < k; j++) { pts.push([o[0] + (p[0] - o[0]) * j / k, o[1] + (p[1] - o[1]) * j / k]); s.push(acc + l * j / k); }
        acc += l;
      }
      at.set(_vkey(p), pts.length);
      pts.push(p.slice()); s.push(acc);
    });
    const off = pts.map(([x, z]) => { const q = _nearestOn(x, z, b.points); return q && q.d < reach ? [(q.p[0] - x) / 2, (q.p[1] - z) / 2] : null; });
    // Taper: an unpaired point takes the nearest paired point's pull, fading
    // to nothing TAPER u along the road
    const out = pts.map((p, i) => {
      if (off[i]) return [p[0] + off[i][0], p[1] + off[i][1]];
      let best = null, w = 0;
      for (let j = 0; j < pts.length; j++) {
        if (!off[j]) continue;
        const f = 1 - Math.abs(s[i] - s[j]) / TAPER;
        if (f > w) { w = f; best = off[j]; }
      }
      return best ? [p[0] + best[0] * w, p[1] + best[1] * w] : p;
    });
    return { pts: out, at };
  };
  const cand = roads.filter((r) => r.kind === 'lsd' || r.kind === 'major');
  const box = (r) => { const xs = r.points.map((p) => p[0]), zs = r.points.map((p) => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; };
  const bb = new Map(cand.map((r) => [r, box(r)]));
  const dense = new Map(), moved = new Map(), dropped = new Set(), done = new Set();
  for (const r of cand) {
    if (done.has(r)) continue;
    const [ax0, ax1, az0, az1] = bb.get(r);
    for (const s of cand) {
      if (s === r || done.has(s) || s.kind !== r.kind) continue;
      const [bx0, bx1, bz0, bz1] = bb.get(s), m = (r.width + s.width) / 2;
      if (bx0 > ax1 + m || bx1 < ax0 - m || bz0 > az1 + m || bz1 < az0 - m) continue;
      const [sh, lo] = len(r) <= len(s) ? [r, s] : [s, r];
      if (along(sh, lo) < 0.6) continue;
      for (const [a, b] of [[r, s], [s, r]]) {
        const d = toMid(a, b, m);
        dense.set(a.id, d);
        for (const [k, i] of d.at) if (!moved.has(k)) moved.set(k, d.pts[i]);
      }
      lo.width = Math.max(lo.width, sh.width);
      dropped.add(sh.id); done.add(r); done.add(s);
      break;
    }
  }
  return { dense, moved, dropped };
}
/** A paired road's points (original coordinates; the whole road or a graph
 *  edge along it) on its dense midline polyline: the slice between its end
 *  vertices, else vertex by vertex. */
function _onMidline(pts, d, moved) {
  const i0 = d.at.get(_vkey(pts[0])), i1 = d.at.get(_vkey(pts[pts.length - 1]));
  if (i0 !== undefined && i1 !== undefined && i0 !== i1) {
    return i0 < i1 ? d.pts.slice(i0, i1 + 1) : d.pts.slice(i1, i0 + 1).reverse();
  }
  return pts.map((p) => moved.get(_vkey(p)) || p);
}
/** Ids of non-LSD roads that run along an LSD road (within 20 deg) with
 *  at least 70% of their length inside its ribbon. */
function _lsdSwallowed(roads) {
  const lsd = roads.filter((r) => r.kind === 'lsd'), out = new Set();
  const segs = lsd.flatMap((l) => l.points.slice(1).map((b, i) => [l.points[i], b, l.width]));
  const near = (x, z, w) => {
    let best = null;
    for (const [a, b, lw] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
      if (d < lw / 2 + w / 2 - 1 && (!best || d < best.d)) best = { d, dx, dz, l: Math.sqrt(l2) };
    }
    return best;
  };
  for (const r of roads) {
    if (r.kind === 'lsd' || r.kind === 'minor') continue;
    let n = 0, hit = 0;
    for (let i = 1; i < r.points.length; i++) {
      const [x0, z0] = r.points[i - 1], [x1, z1] = r.points[i], len = Math.hypot(x1 - x0, z1 - z0);
      const k = Math.max(1, Math.ceil(len / 2));
      for (let j = 0; j <= k; j++) {
        n++;
        const s = near(x0 + (x1 - x0) * j / k, z0 + (z1 - z0) * j / k, r.width);
        if (s && Math.abs((x1 - x0) * s.dx + (z1 - z0) * s.dz) / (len * s.l || 1) > Math.cos(Math.PI / 9)) hit++;
      }
    }
    if (hit / n >= 0.7) out.add(r.id);
  }
  return out;
}

/** Trim (and nudge) building boxes back from the road ribbons: every road
 *  segment whose half width + `margin` reaches into a box pushes that face
 *  back; the box keeps at least 45% of each side. */
function _clearRoads(buildings, roads, margin, water = []) {
  // Bbox reject before the even-odd test: outside a polygon's z range no edge
  // straddles z, and more than 1u outside its x range every crossing lies on
  // one side (an even count): pointInPoly is false there either way
  const wbox = water.map((poly) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return [x0 - 1, x1 + 1, z0, z1];
  });
  const wet = (x, z) => water.some((poly, i) => {
    const b = wbox[i];
    return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && pointInPoly(x, z, poly);
  });
  const CELL = 24;
  const segs = new Map();
  for (const r of roads) {
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1];
      const seg = { a, b, hw: r.width / 2 };
      const x0 = Math.floor((Math.min(a[0], b[0]) - 20) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + 20) / CELL);
      const z0 = Math.floor((Math.min(a[1], b[1]) - 20) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + 20) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = cx + ':' + cz;
        if (!segs.has(k)) segs.set(k, []);
        segs.get(k).push(seg);
      }
    }
  }
  for (const o of buildings) {
    const w0 = o.w, d0 = o.d;
    const near = segs.get(Math.floor(o.x / CELL) + ':' + Math.floor(o.z / CELL)) || [];
    for (let pass = 0; pass < 2; pass++) {
      for (const sg of near) {
        const dx = sg.b[0] - sg.a[0], dz = sg.b[1] - sg.a[1], l = Math.hypot(dx, dz);
        if (l < 1e-3) continue;
        const ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
        // Box axes (local X -> (cos r, -sin r), local Z -> (sin r, cos r))
        const c = Math.cos(o.rotY), s = Math.sin(o.rotY);
        const ax = [c, -s], az = [s, c];
        const ex = Math.abs(ax[0] * nx + ax[1] * nz) * o.w / 2 + Math.abs(az[0] * nx + az[1] * nz) * o.d / 2;
        const el = Math.abs(ax[0] * ux + ax[1] * uz) * o.w / 2 + Math.abs(az[0] * ux + az[1] * uz) * o.d / 2;
        const rx = o.x - sg.a[0], rz = o.z - sg.a[1];
        const t = rx * ux + rz * uz;
        if (t < -el || t > l + el) continue; // box lies beyond this segment's ends
        const dist = rx * nx + rz * nz;
        const over = sg.hw + margin - (Math.abs(dist) - ex);
        if (over <= 0 || over > ex * 2) continue; // clear, or the road runs through it (layout's call)
        // Move the face away: shift the centre by over/2, shorten the side
        // most aligned with the road normal by `over`
        const sgn = dist >= 0 ? 1 : -1;
        const alongX = Math.abs(ax[0] * nx + ax[1] * nz) >= Math.abs(az[0] * nx + az[1] * nz);
        const cur = alongX ? o.w : o.d, min = (alongX ? w0 : d0) * 0.45;
        const cut = Math.max(0, Math.min(over, cur - min));
        if (alongX) o.w -= cut; else o.d -= cut;
        // At the 45% floor the rest of the overlap moves the box back off
        // the street instead (it stood in the kerb lane otherwise)
        let push = cut / 2 + Math.min(1, over - cut);
        // Riverside: never toward the water (4u clear past the far face)
        if (wet(o.x + nx * sgn * (push + ex + 4), o.z + nz * sgn * (push + ex + 4))) push = cut / 2;
        o.x += nx * sgn * push; o.z += nz * sgn * push;
      }
    }
  }
}

// --------------- geometry helpers ---------------
/** Ribbon along a polyline between lateral offsets o0..o1 (right of travel
 *  positive), top face up. UVs in world units * uvScale. */
function ribbon(points, o0, o1, y, uvScale = 1, closed = false) {
  const pts = closed ? [...points, points[0], points[1]] : points;
  const n = pts.length;
  const pos = [], uv = [], idx = [];
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    // Averaged (mitred) right vector at this vertex
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let rx = 0, rz = 0;
    for (const [p0, p1] of [[a, p], [p, b]]) {
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const l = Math.hypot(dx, dz);
      if (l > 1e-6) { rx += -dz / l; rz += dx / l; }
    }
    let rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    // Mitre length, capped so sharp corners don't spike
    if (i > 0 && i < n - 1) {
      const dx = b[0] - p[0], dz = b[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      const cosHalf = Math.abs(rx * (-dz / l) + rz * (dx / l));
      rl = 1 / Math.max(0.5, cosHalf);
    } else rl = 1;
    if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    pos.push(p[0] + rx * o0 * rl, y, p[1] + rz * o0 * rl, p[0] + rx * o1 * rl, y, p[1] + rz * o1 * rl);
    uv.push(dist * uvScale, o0 * uvScale, dist * uvScale, o1 * uvScale);
    if (i > 0) {
      const v = i * 2;
      idx.push(v - 2, v - 1, v, v - 1, v + 1, v);
    }
  }
  return _geom(pos, uv, idx);
}

function _geom(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Flat polygon at height y (world-unit UVs * uvScale). */
function polygonGeom(poly, y, uvScale = 1, holes = []) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * uvScale, p.getZ(i) * uvScale);
  return g;
}

/** Quad on the ground, centre (cx, cz), along unit (dx, dz): length l, width w. */
function quadAlong(pos, uv, idx, cx, cz, dx, dz, l, w, y) {
  const rx = -dz, rz = dx;
  const v = pos.length / 3;
  const hl = l / 2, hw = w / 2;
  for (const [a, b] of [[-hl, -hw], [-hl, hw], [hl, -hw], [hl, hw]]) {
    pos.push(cx + dx * a + rx * b, y, cz + dz * a + rz * b);
  }
  const u0 = Math.random() * 0.7, v0 = Math.random() * 0.7;
  uv.push(u0, v0, u0 + 0.2, v0, u0, v0 + 0.2, u0 + 0.2, v0 + 0.2);
  idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
}

function pointInPoly(x, z, poly) {
  let inside = false;
  // (asked a few million times while a city is put up: the corners are read by number, unpacked they took five times as long)
  for (let i = 0, n = poly.length, q = poly[n - 1]; i < n; i++) {
    const p = poly[i], zi = p[1], zj = q[1];
    if ((zi > z) !== (zj > z) && x < (q[0] - p[0]) * (z - zi) / (zj - zi) + p[0]) inside = !inside;
    q = p;
  }
  return inside;
}

function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** (x, z) => whether it is inside one of these lots ({ x, z, w, d, rotY }), or within pad of its walls. */
function _lotIndex(lots, pad) {
  const C = 16, cells = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const o of lots) {
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0)), hw = (o.w * c + o.d * s) / 2 + pad, hd = (o.w * s + o.d * c) / 2 + pad;
    for (let i = Math.floor((o.x - hw) / C); i <= Math.floor((o.x + hw) / C); i++) for (let j = Math.floor((o.z - hd) / C); j <= Math.floor((o.z + hd) / C); j++) {
      const k = key(i, j); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(o);
    }
  }
  return (x, z) => (cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []).some((o) => {
    const c = Math.cos(o.rotY || 0), s = Math.sin(o.rotY || 0), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c - dz * s) < o.w / 2 + pad && Math.abs(dx * s + dz * c) < o.d / 2 + pad;
  });
}

/** Spatial hash over road polyline segments: returns onRoad(x, z, pad), true
 *  when some road r has distToPolyline(x, z, r.points) < r.width / 2 + base + pad.
 *  Exactly that predicate (same per-segment distance math), but each query only
 *  tests segments whose bbox, grown by the largest possible threshold, covers
 *  the query cell, instead of every segment of every road. pad > maxPad falls
 *  back to the full scan. */
function _roadIndex(roads, base, maxPad) {
  const C = 16, cells = new Map();
  for (const r of roads) {
    const T = r.width / 2 + base + maxPad, pts = r.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const x0 = Math.floor((Math.min(ax, bx) - T) / C), x1 = Math.floor((Math.max(ax, bx) + T) / C);
      const z0 = Math.floor((Math.min(az, bz) - T) / C), z1 = Math.floor((Math.max(az, bz) + T) / C);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = cx * 73856093 ^ cz * 19349663;
          let list = cells.get(k);
          if (!list) cells.set(k, list = []);
          list.push(r, i);
        }
      }
    }
  }
  return (x, z, pad) => {
    if (pad > maxPad) return roads.some((r) => distToPolyline(x, z, r.points) < r.width / 2 + base + pad);
    const list = cells.get(Math.floor(x / C) * 73856093 ^ Math.floor(z / C) * 19349663);
    if (!list) return false;
    for (let j = 0; j < list.length; j += 2) {
      const r = list[j], i = list[j + 1], pts = r.points;
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.width / 2 + base + pad) return true;
    }
    return false;
  };
}

/** Accumulates transformed primitive geometries per material and merges them
 *  into one mesh per material (a landmark costs one draw per material). */
class Massing {
  constructor() { this.parts = new Map(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); }
  add(mat, geom, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    this._q.setFromEuler(this._e.set(rx, ry, rz, 'YXZ'));   // (tilted first, then turned: a sloping cable stays in its own line)
    geom.applyMatrix4(this._m.compose(new THREE.Vector3(x, y, z), this._q, new THREE.Vector3(sx, sy, sz)));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(geom);
    return this;
  }
  /** Box standing on y (its base), centred on x/z. */
  box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0) { return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry); }
  cyl(mat, rt, rb, h, seg, x = 0, y = 0, z = 0, ry = 0) { return this.add(mat, new THREE.CylinderGeometry(rt, rb, h, seg), x, y + h / 2, z, ry); }
  build(castShadow = true) {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) {
      // Every primitive used here is indexed with position/normal/uv
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (list.length > 1) for (const q of list) q.dispose();
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = castShadow; m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}

// --------------- materials (shared by every rebuilt Chicago city) ---------------
let _M = null;
function mats() {
  if (_M) return _M;
  const std = (color, roughness = 0.8, metalness = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  _M = {
    limestone: std(0xcbbd9f, 0.85), brick: std(0x8c4f3c, 0.9), terracotta: std(0xe2d6c2, 0.7),
    darkGlass: std(0x1d242c, 0.25, 0.75), blueGlass: std(0x5f7f99, 0.2, 0.8), silverGlass: std(0x9aa8b4, 0.22, 0.85),
    blackSteel: std(0x17191c, 0.45, 0.6), steel: std(0x8a9096, 0.4, 0.7), white: std(0xcfcdc7, 0.7), // kept under the noon bloom threshold
    concrete: std(0xb3ada3, 0.9), bronze: std(0x6e5432, 0.5, 0.6), copper: std(0x5f9c86, 0.6, 0.4),
    chrome: std(0xd8dde2, 0.05, 1.0), red: std(0xb3262a, 0.6), green: std(0x3d7a35, 0.95),
    beacon: std(0xff3344, 0.5, 0, { emissive: 0xff3344, emissiveIntensity: 2.4 }),
    warmLit: std(0x443322, 0.5, 0, { emissive: 0xffcc88, emissiveIntensity: 1.6 }),
    marquee: std(0xaa2222, 0.5, 0, { emissive: 0xff5533, emissiveIntensity: 1.8 }),
    water: new THREE.MeshStandardMaterial({ color: 0x1a5276, roughness: 0.08, metalness: 0.7, emissive: 0x0a2e42, emissiveIntensity: 0.25 }),
    lake: new THREE.MeshStandardMaterial({ color: 0x24607e, roughness: 0.1, metalness: 0.65, emissive: 0x0c3448, emissiveIntensity: 0.25 }),
    wall: std(0x6a6862, 0.9), path: std(0xb8ad92, 0.95),
    grass: std(0xffffff, 1, 0), lawn: std(0xffffff, 1, 0),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd7ae48, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }),
    whiteLine: new THREE.MeshStandardMaterial({ color: 0xcac7bd, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }),
    curb: std(0x3a3a3c, 1.0), lot: std(0x6c6a66, 0.95),
    ballast: std(0x8a8072, 1.0), gravel: std(0x9a8f7c, 1.0), trackBed: std(0x4a4038, 1.0),
    trainBody: std(0xb9bec4, 0.35, 0.8), trainWin: std(0x223344, 0.3, 0.2, { emissive: 0xffe2aa, emissiveIntensity: 0.9 }),
    trainStripe: std(0x2a4a9a, 0.5, 0.3), railSteel: std(0x3d3226, 0.8, 0.5), deck: std(0x4a4038, 0.85, 0.4),
    bridgeRed: std(0x7a2a24, 0.7, 0.3), bridgeGrey: std(0x5c6066, 0.6, 0.5),
    hull: std(0xf0f0ee, 0.5), hullDark: std(0x24384e, 0.6), canvas: std(0x2b4f7a, 0.8),
    fountain: std(0xd8b7a6, 0.7), fountainWater: std(0x9fd4ea, 0.38, 0, { emissive: 0x6fb8d8, emissiveIntensity: 0.12, transparent: true, opacity: 0.65 }),
    glassShelter: std(0x9fc2cc, 0.1, 0.4, { transparent: true, opacity: 0.45 }),
    cartYellow: std(0xf0b81e, 0.6), umbrella: std(0xd23a2a, 0.8),
    seawall: std(0x9a958a, 0.9), sand: std(0xd8c79a, 1.0),
    roofCap: std(0x2e2c2a, 0.95), cornice: std(0xb8ae9c, 0.85),
  };
  chicagoGround(_M.grass,'grass');chicagoGround(_M.lawn,'grass',.18);chicagoGround(_M.path,'pavement');
  chicagoGround(_M.curb,'pavement',1);chicagoGround(_M.seawall,'pavement',1);
  for (const m of Object.values(_M)) m.userData.shared = true;
  return _M;
}

let _paint = null;
/** The streets' paint in winter: the asphalt's own material in the paint's colours (one shader between them), so the slush lies
 *  over the lines and the asphalt alike. */
function winterPaint(M) {
  if (!_paint) {
    const mk = (src) => { const m = chicagoGround(new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -1 }), 'asphalt'); m.map = null; m.color.copy(src.color); m.name = 'winter paint'; m.userData.shared = true; canonMaterialMaps(m); return m; };
    _paint = { yellow: mk(M.yellow), whiteLine: mk(M.whiteLine) };
  }
  return { ...M, ..._paint };
}
let _ice = null;
/** The skating ribbon's ice (winter). */
function iceMat() {
  if (!_ice) { _ice = new THREE.MeshStandardMaterial({ name: 'rink ice', color: 0xb4d2e2, roughness: 0.16, metalness: 0.05 }); _ice.userData.shared = true; _ice.userData.snow = 0; }
  return _ice;
}

// Plain coloured ground surface (play-garden safety surfacing), shared
const _std2 = new Map();
function std2(color) {
  if (!_std2.has(color)) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 }); m.userData.shared = true; _std2.set(color, m); }
  return _std2.get(color);
}

/** Parks, lawns and plazas that lie over one another in the map's data, at one height (the paving and the lawn flickered
 *  through each other): the smaller one goes on top. park -> how many layers up (0: nothing larger under it) */
function parkLayers(parks) {
  const kind = (p) => p.kind + '|' + (p.surface || '');
  const area = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] - P[i][0]) * (P[j][1] + P[i][1]); return Math.abs(a / 2); };
  const L = parks.filter((p) => !p.fill && p.polygon?.length >= 3).map((p) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of p.polygon) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); }
    return { p, b, a: area(p.polygon) };
  }).sort((s, t) => t.a - s.a);
  const out = new Map();
  for (let i = 0; i < L.length; i++) {
    let n = 0;
    const s = L[i];
    for (let j = 0; j < i; j++) {
      const t = L[j];
      if (kind(t.p) === kind(s.p) || s.b[0] > t.b[2] || s.b[2] < t.b[0] || s.b[1] > t.b[3] || s.b[3] < t.b[1]) continue;
      if (s.p.polygon.some(([x, z]) => pointInPoly(x, z, t.p.polygon)) || t.p.polygon.some(([x, z]) => pointInPoly(x, z, s.p.polygon))) n = Math.max(n, (out.get(t.p) || 0) + 1);
    }
    if (n) out.set(s.p, Math.min(3, n));
  }
  return out;
}
// Ground decal layers that overlap at (almost) the same height: a copy of
// the material pulled toward the camera by n depth units, so the upper
// layer wins without lifting it over the roads
const _decals = new Map();
function decal(mat, n) {
  const k = mat.uuid + '|' + n;
  if (!_decals.has(k)) {
    const m = mat.clone();
    // clone() drops shader hooks (the shared water material is one)
    if (mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; }
    m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -n;
    m.userData.shared = true;
    _decals.set(k, m);
  }
  return _decals.get(k);
}

/** Principal axis (unit [x, z]) of a polygon's vertices. */
function _axis(poly) {
  let cx = 0, cz = 0;
  for (const [x, z] of poly) { cx += x; cz += z; }
  cx /= poly.length; cz /= poly.length;
  let a = 0, b = 0, c = 0;
  for (const [x, z] of poly) { a += (x - cx) ** 2; b += (x - cx) * (z - cz); c += (z - cz) ** 2; }
  const t = 0.5 * Math.atan2(2 * b, a - c);
  return [Math.cos(t), Math.sin(t)];
}

// Chicago facade palette for procedural blocks: limestone, brick, dark glass, art-deco
// Red brick, limestone, dark glass, terracotta and art-deco tan, with a
// little per-block jitter so neighbours never match exactly
const FACADE = [
  0x8c4f3c, 0x7a4636, 0x9b5a40, 0x6e3b2e,  // red / brown brick
  0xcbbd9f, 0xb9a98a, 0xd9cdb4,            // limestone
  0x2c333b, 0x3a4652, 0x252b33,            // dark glass / steel
  0xc98f6a, 0xd8a47f,                      // terracotta
  0xb79b6c, 0x9a8f80,                      // deco tan, grey granite
];
const _facade = () => new THREE.Color(FACADE[Math.floor(Math.random() * FACADE.length)]).offsetHSL((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.06).getHex();
// Window palette (procedural blocks): warm office light, no synthwave neon
const CHI_WINDOWS = [
  // Unlit glass reads as blue-grey sky reflection against brick and stone
  { name: 'off',   color: 0x46576a, emissive: 0x0e141c, intensity: 1.0, weight: 0.40 },
  { name: 'warm',  color: 0x332818, emissive: 0xffc070, intensity: 1.6, weight: 0.22 },
  { name: 'white', color: 0x2a2a28, emissive: 0xfff2dd, intensity: 1.4, weight: 0.18 },
  { name: 'cool',  color: 0x1c2630, emissive: 0xbfd8ff, intensity: 1.2, weight: 0.10 },
  { name: 'gold',  color: 0x3a2a14, emissive: 0xffaa44, intensity: 1.8, weight: 0.05 },
];

// --------------- procedural landmark massing ---------------
// Each builder returns a Group centred on (0, 0) with its base at y = 0,
// sized to h (tallest point) inside roughly w x d. Used when the landmark's
// GLB isn't ready, and on the procedural-only (phone LOW) path.
const LANDMARK_BUILDERS = {
  willis(h, w, d, M) {
    // 3x3 bundled tubes stepping down, black glass, twin antennas
    const m = new Massing();
    const roofH = h * 0.79;
    const tw = w / 3, td = d / 3;
    const hs = [[0.55, 0.79, 0.55], [0.82, 1.0, 0.82], [0.62, 1.0, 0.88]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      m.box(M.darkGlass, tw * 0.98, roofH * hs[i][j] / 1.0, td * 0.98, (i - 1) * tw, 0, (j - 1) * td);
    }
    m.cyl(M.blackSteel, 0.35, 0.5, h - roofH, 6, -tw * 0.3, roofH, 0);
    m.cyl(M.blackSteel, 0.35, 0.5, (h - roofH) * 0.9, 6, tw * 0.3, roofH, 0);
    m.add(M.beacon, new THREE.SphereGeometry(0.6, 6, 4), -tw * 0.3, h, 0);
    return m.build();
  },
  hancock(h, w, d, M) {
    // Tapered obelisk with X-braced faces (dark bands), two antennas
    const m = new Massing();
    const roofH = h * 0.75;
    m.add(M.blackSteel, new THREE.CylinderGeometry(Math.SQRT1_2 * w * 0.62, Math.SQRT1_2 * w, roofH, 4, 1), 0, roofH / 2, 0, Math.PI / 4, 0, 0, 1, 1, d / w);
    for (let k = 1; k < 5; k++) {
      const y = roofH * k / 5, s = 1 - 0.38 * (k / 5);
      m.box(M.steel, w * s * 1.02, 0.5, d * s * 1.02, 0, y, 0);
    }
    m.cyl(M.white, 0.35, 0.45, h - roofH, 6, -w * 0.18, roofH, 0);
    m.cyl(M.white, 0.35, 0.45, (h - roofH) * 0.95, 6, w * 0.18, roofH, 0);
    m.add(M.beacon, new THREE.SphereGeometry(0.5, 6, 4), -w * 0.18, h, 0);
    return m.build();
  },
  trump(h, w, d, M) {
    // Silver-glass setbacks and a spire
    const m = new Massing();
    const roofH = h * 0.85;
    const tiers = [[1.0, 0.45], [0.8, 0.75], [0.62, 1.0]];
    let y = 0;
    for (const [s, f] of tiers) {
      const th = roofH * f - y;
      m.box(M.silverGlass, w * s, th, d * s * 0.7, 0, y, 0);
      y += th;
    }
    m.cyl(M.steel, 0.25, 0.7, h - roofH, 8, 0, roofH, 0);
    return m.build();
  },
  aon(h, w, d, M) {
    const m = new Massing();
    m.box(M.white, w, h, d);
    for (let k = 0; k < 4; k++) m.box(M.concrete, w * 1.01, h, 0.4, 0, 0, (k - 1.5) * d * 0.25);
    return m.build();
  },
  st_regis(h, w, d, M) {
    // Three stacked, offset blue-glass frustums
    const m = new Massing();
    const seg = [[0.4, 1.0, 0], [0.32, 0.9, w * 0.08], [0.28, 0.7, -w * 0.05]];
    let y = 0;
    for (const [f, s, off] of seg) {
      const sh = h * f;
      m.add(M.blueGlass, new THREE.CylinderGeometry(w * s * 0.45, w * s * 0.55, sh, 8), off, y + sh / 2, 0, 0, 0, 0, 1, 1, d / w);
      y += sh;
    }
    return m.build();
  },
  marina_city(h, w, d, M) {
    // Twin corn-cob towers: scalloped cylinders with balcony rings
    const m = new Massing();
    const r = Math.min(w / 4.4, d / 2.2);
    for (const sx of [-1, 1]) {
      const x = sx * r * 1.15;
      m.add(M.concrete, new THREE.CylinderGeometry(r, r, h, 16, 1), x, h / 2, 0);
      for (let k = 1; k < 10; k++) m.add(M.white, new THREE.TorusGeometry(r * 1.02, r * 0.05, 3, 16), x, h * k / 10, 0, 0, Math.PI / 2);
    }
    return m.build();
  },
  wrigley(h, w, d, M) {
    const m = new Massing();
    m.box(M.terracotta, w, h * 0.45, d);
    m.box(M.terracotta, w * 0.45, h * 0.3, d * 0.45, -w * 0.2, h * 0.45, 0);
    m.box(M.terracotta, w * 0.32, h * 0.12, d * 0.32, -w * 0.2, h * 0.75, 0);
    m.add(M.warmLit, new THREE.BoxGeometry(w * 0.2, w * 0.2, d * 0.34), -w * 0.2, h * 0.68, 0);
    m.cyl(M.terracotta, 0.2, w * 0.14, h * 0.13, 8, -w * 0.2, h * 0.87, 0);
    return m.build();
  },
  tribune(h, w, d, M) {
    // Gothic shaft with a buttressed crown
    const m = new Massing();
    m.box(M.limestone, w, h * 0.78, d);
    m.add(M.limestone, new THREE.CylinderGeometry(w * 0.32, w * 0.4, h * 0.12, 8), 0, h * 0.84, 0, Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      m.add(M.limestone, new THREE.ConeGeometry(w * 0.06, h * 0.12, 4), Math.cos(a) * w * 0.38, h * 0.84, Math.sin(a) * w * 0.38);
    }
    m.add(M.limestone, new THREE.ConeGeometry(w * 0.2, h * 0.1, 8), 0, h * 0.95, 0);
    return m.build();
  },
  board_of_trade(h, w, d, M) {
    const m = new Massing();
    m.box(M.limestone, w, h * 0.55, d);
    m.box(M.limestone, w * 0.7, h * 0.3, d * 0.7, 0, h * 0.55, 0);
    m.add(M.copper, new THREE.ConeGeometry(w * 0.45, h * 0.1, 4), 0, h * 0.9, 0, Math.PI / 4);
    m.cyl(M.bronze, 0.3, 0.5, h * 0.05, 6, 0, h * 0.95, 0);
    return m.build();
  },
  merchandise_mart(h, w, d, M) {
    const m = new Massing();
    m.box(M.limestone, w, h * 0.72, d);
    m.box(M.limestone, w * 0.3, h * 0.28, d * 0.4, 0, h * 0.72, 0);
    for (const sx of [-1, 1]) m.box(M.limestone, w * 0.12, h * 0.12, d * 0.5, sx * w * 0.36, h * 0.72, 0);
    m.box(M.darkGlass, w * 1.005, h * 0.5, d * 1.005, 0, h * 0.1, 0);
    return m.build();
  },
  centennial_wheel(h, w, d, M) {
    // Navy Pier Ferris wheel: rim + spokes + gondolas on an A-frame. The
    // wheel part spins (userData.spin, driven by the level animator).
    const g = new THREE.Group();
    const R = h * 0.46;
    const hub = h - R - 0.4;
    const frame = new Massing();
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      const len = Math.hypot(R * 0.55, hub);
      frame.add(M.steel, new THREE.CylinderGeometry(0.35, 0.5, len, 6), sx * R * 0.275, hub / 2, sz * d * 0.18, 0, 0, sx * Math.atan2(R * 0.55, hub));
    }
    g.add(frame.build());
    const wheel = new Massing();
    wheel.add(M.white, new THREE.TorusGeometry(R, 0.35, 6, 40), 0, 0, 0);
    wheel.add(M.white, new THREE.TorusGeometry(R * 0.96, 0.18, 4, 40), 0, 0, 0, 0, 0, 0, 1, 1, 1);
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * Math.PI * 2;
      wheel.add(M.steel, new THREE.BoxGeometry(0.12, R, 0.12), Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0, 0, 0, a - Math.PI / 2);
    }
    const spin = wheel.build();
    spin.position.y = hub;
    const gondolas = new Massing();
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * Math.PI * 2;
      gondolas.add(M.red, new THREE.BoxGeometry(1.2, 1.4, 1.6), Math.cos(a) * R, Math.sin(a) * R - 0.9, 0);
    }
    spin.add(gondolas.build());
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, d * 0.4, 10).rotateX(Math.PI / 2), M.steel));
    g.add(spin);
    g.userData.spin = spin;
    return g;
  },
  soldier_field(h, w, d, M) {
    // Oval bowl (modern glass/steel insert) inside the classical colonnades
    const m = new Massing();
    const rx = w / 2, rz = d / 2;
    m.add(M.green, new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), 0, 0.15, 0, 0, 0, 0, rx * 0.55, 1, rz * 0.62);
    m.add(M.steel, new THREE.CylinderGeometry(1, 0.8, h * 0.8, 24, 1, true), 0, h * 0.4, 0, 0, 0, 0, rx * 0.9, 1, rz * 0.92);
    m.add(M.silverGlass, new THREE.CylinderGeometry(1.02, 1.0, h * 0.25, 24, 1, true), 0, h * 0.875, 0, 0, 0, 0, rx * 0.9, 1, rz * 0.92);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 9; k++) m.cyl(M.limestone, 0.7, 0.8, h * 0.55, 8, sx * rx * 0.97, 0, (k - 4) * rz * 0.18);
      m.box(M.limestone, 2.2, h * 0.08, rz * 1.7, sx * rx * 0.97, h * 0.55, 0);
    }
    return m.build();
  },
  field_museum(h, w, d, M) {
    const m = new Massing();
    m.box(M.white, w, h * 0.7, d * 0.8);
    m.box(M.white, w * 0.3, h * 0.25, d * 0.3, 0, h * 0.7, 0);
    for (let k = 0; k < 8; k++) m.cyl(M.white, 0.6, 0.6, h * 0.6, 8, (k - 3.5) * w * 0.06, 0, d * 0.45);
    m.box(M.white, w * 0.55, h * 0.1, 2, 0, h * 0.6, d * 0.46);
    m.box(M.concrete, w * 0.6, 0.8, 4, 0, 0, d * 0.5);
    return m.build();
  },
  shedd_aquarium(h, w, d, M) {
    const m = new Massing();
    m.add(M.white, new THREE.CylinderGeometry(w * 0.5, w * 0.5, h * 0.6, 8), 0, h * 0.3, 0, Math.PI / 8, 0, 0, 1, 1, d / w);
    m.add(M.white, new THREE.CylinderGeometry(w * 0.12, w * 0.2, h * 0.3, 8), 0, h * 0.75, 0, Math.PI / 8);
    m.add(M.white, new THREE.ConeGeometry(w * 0.14, h * 0.12, 8), 0, h * 0.94, 0);
    return m.build();
  },
  adler_planetarium(h, w, d, M) {
    const m = new Massing();
    m.add(M.brick, new THREE.CylinderGeometry(w * 0.45, w * 0.5, h * 0.55, 12), 0, h * 0.275, 0);
    m.add(M.copper, new THREE.SphereGeometry(w * 0.32, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, h * 0.55, 0, 0, 0, 0, 1, (h * 0.45) / (w * 0.32), 1);
    return m.build();
  },
  buckingham_fountain(h, w, d, M) {
    const m = new Massing();
    m.cyl(M.fountain, w * 0.5, w * 0.5, 0.6, 24);
    m.cyl(M.fountain, w * 0.22, w * 0.26, h * 0.3, 16, 0, 0.6, 0);
    m.cyl(M.fountain, w * 0.14, w * 0.16, h * 0.25, 12, 0, 0.6 + h * 0.3, 0);
    m.cyl(M.fountain, w * 0.07, w * 0.08, h * 0.2, 10, 0, 0.6 + h * 0.55, 0);
    m.add(M.fountainWater, new THREE.CircleGeometry(w * 0.47, 24).rotateX(-Math.PI / 2), 0, 0.62, 0);
    m.add(M.fountainWater, new THREE.ConeGeometry(w * 0.06, h * 0.25, 8, 1, true), 0, h * 0.875, 0);
    return m.build(false);
  },
  cloud_gate(h, w, d, M) {
    const m = new Massing();
    m.add(M.chrome, new THREE.SphereGeometry(1, 20, 12), 0, h * 0.5, 0, 0, 0, 0, w / 2, h / 2, d / 2);
    return m.build();
  },
  pritzker_pavilion(h, w, d, M) {
    const m = new Massing();
    for (let k = 0; k < 6; k++) {
      const r = h * (0.35 + k * 0.08);
      m.add(M.steel, new THREE.TorusGeometry(r, 0.25, 4, 12, Math.PI * 0.7), (k - 2.5) * 1.2, 0, -d * 0.3, Math.PI / 2 + (k - 2.5) * 0.15, 0, Math.PI * 0.15);
    }
    m.box(M.concrete, w * 0.5, h * 0.25, d * 0.25, 0, 0, -d * 0.35);
    // Trellis over the lawn
    for (let k = -2; k <= 2; k++) m.box(M.steel, 0.3, 0.3, d * 0.9, k * w * 0.2, h * 0.6, d * 0.05);
    return m.build();
  },
  art_institute(h, w, d, M) {
    // Beaux-Arts front block on Michigan Ave (local -X): rusticated base,
    // engaged columns, cornice + attic, a three-arch entrance pavilion with
    // a pediment, grand steps and the two lions. Behind it the lower
    // galleries, and the white Modern Wing (NE) under its floating
    // "flying carpet" canopy.
    const m = new Massing();
    const fw = w * 0.30, fd = d * 0.62, fx = -w / 2 + fw / 2; // front block
    m.box(M.concrete, fw, h * 0.22, fd, fx, 0, 0);                       // rusticated base
    m.box(M.limestone, fw * 0.96, h * 0.56, fd * 0.98, fx, h * 0.22, 0); // piano nobile
    m.box(M.limestone, fw * 1.04, h * 0.06, fd * 1.03, fx, h * 0.78, 0); // cornice
    m.box(M.terracotta, fw * 0.9, h * 0.14, fd * 0.94, fx, h * 0.84, 0); // attic
    // Engaged columns along the Michigan face
    const face = -w / 2 - 0.05;
    for (let k = 0; k < 14; k++) {
      const z = -fd * 0.46 + k * fd * 0.92 / 13;
      if (Math.abs(z) < fd * 0.16) continue; // pavilion in the middle
      m.cyl(M.white, 0.16, 0.18, h * 0.54, 6, face + 0.1, h * 0.23, z);
    }
    // Entrance pavilion: projecting bay, three dark arches, pediment
    const pw = fd * 0.32, px = face - 0.6;
    m.box(M.limestone, 1.4, h * 0.8, pw, px + 0.7, 0, 0);
    for (let k = -1; k <= 1; k++) {
      m.box(M.darkGlass, 0.12, h * 0.42, pw * 0.2, px - 0.02, h * 0.12, k * pw * 0.3);
      m.add(M.darkGlass, new THREE.CylinderGeometry(pw * 0.1, pw * 0.1, 0.12, 10, 1, false, 0, Math.PI), px - 0.02, h * 0.54, k * pw * 0.3, 0, 0, Math.PI / 2);
    }
    m.add(M.limestone, new THREE.CylinderGeometry(h * 0.16, h * 0.16, pw * 1.05, 3), px + 0.5, h * 0.86, 0, 0, Math.PI / 2, Math.PI / 2, 1.8, 1, 1);
    // Grand steps and the lions on their plinths
    for (let k = 0; k < 3; k++) m.box(M.concrete, 1.0 + k * 0.7, 0.12, pw * (1.3 - k * 0.1), face - 0.9 - k * 0.35, k * 0.12, 0);
    for (const sz of [-1, 1]) {
      m.box(M.limestone, 1.0, 0.55, 1.0, face - 2.6, 0, sz * pw * 0.75);
      m.box(M.bronze, 0.5, 0.45, 1.1, face - 2.6, 0.55, sz * pw * 0.75);
    }
    // Lower gallery wings behind
    m.box(M.limestone, w * 0.34, h * 0.6, d * 0.8, -w * 0.02, 0, -d * 0.05);
    m.box(M.terracotta, w * 0.30, h * 0.08, d * 0.76, -w * 0.02, h * 0.6, -d * 0.05);
    // Modern Wing: white flat-roofed block, glass ground floor, canopy on posts
    const mx = w * 0.3, mz = -d * 0.18;
    m.box(M.darkGlass, w * 0.36, h * 0.3, d * 0.5, mx, 0, mz);
    m.box(M.white, w * 0.36, h * 0.55, d * 0.5, mx, h * 0.3, mz);
    m.box(M.steel, w * 0.42, 0.08, d * 0.56, mx, h * 1.08, mz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(M.steel, 0.12, h * 0.23, 0.12, mx + sx * w * 0.2, h * 0.85, mz + sz * d * 0.27);
    return m.build();
  },
  cbot_annex(h, w, d, M) {
    // The 1980 Board of Trade annex: a glass-and-granite slab echoing the
    // tower's setbacks, with a stepped pyramidal crown (front = +Z, the tower)
    const m = new Massing();
    m.box(M.limestone, w * 0.9, h * 0.14, d * 0.9);
    m.box(M.blueGlass, w * 0.78, h * 0.62, d * 0.8, 0, h * 0.14, -d * 0.04);
    m.box(M.limestone, w * 0.6, h * 0.1, d * 0.62, 0, h * 0.76, -d * 0.04);
    m.add(M.blueGlass, new THREE.CylinderGeometry(0.2, w * 0.38, h * 0.14, 4), 0, h * 0.93, -d * 0.04, Math.PI / 4, 0, 0, 1, 1, d / w);
    return m.build();
  },
  art_institute_rear(h, w, d, M) {
    // What stands behind the GLB front block: the lower galleries and the
    // white Modern Wing under its floating canopy (front = +Z, toward the GLB)
    const m = new Massing();
    m.box(M.limestone, w * 0.55, h * 0.6, d * 0.7, -w * 0.18, 0, d * 0.1);
    m.box(M.terracotta, w * 0.5, h * 0.08, d * 0.66, -w * 0.18, h * 0.6, d * 0.1);
    const mx = w * 0.22, mz = -d * 0.12;
    m.box(M.darkGlass, w * 0.45, h * 0.3, d * 0.6, mx, 0, mz);
    m.box(M.white, w * 0.45, h * 0.55, d * 0.6, mx, h * 0.3, mz);
    m.box(M.steel, w * 0.52, 0.08, d * 0.66, mx, h * 1.08, mz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(M.steel, 0.12, h * 0.23, 0.12, mx + sx * w * 0.24, h * 0.85, mz + sz * d * 0.32);
    return m.build();
  },
  chicago_theatre(h, w, d, M) {
    // Terracotta front with the arch window; the blade sign and lit marquee
    // are added by addTheatreSign (they carry the CHICAGO lettering)
    const m = new Massing();
    m.box(M.terracotta, w, h * 0.85, d);
    m.box(M.limestone, w * 0.4, h * 0.45, 0.2, 0, h * 0.28, d * 0.5);
    m.box(M.darkGlass, w * 0.3, h * 0.36, 0.25, 0, h * 0.32, d * 0.5);
    return m.build();
  },
  generic(h, w, d, M) {
    // Art-deco setback tower
    const m = new Massing();
    const mat = [M.limestone, M.darkGlass, M.terracotta, M.blueGlass][Math.floor(Math.random() * 4)];
    m.box(mat, w, h * 0.6, d);
    m.box(mat, w * 0.78, h * 0.25, d * 0.78, 0, h * 0.6, 0);
    m.box(mat, w * 0.5, h * 0.15, d * 0.5, 0, h * 0.85, 0);
    return m.build();
  },
};
/** The Chicago Theatre's vertical blade sign (CHICAGO stacked, lit both
 *  sides) over a bulb-lit marquee, on the front (+Z) of a landmark w x d
 *  wide and h tall. Returned as a Group in the landmark's local frame. */
function makeTheatreSign(h, w, d, K, bladeX = 0) {
  const g = new THREE.Group(), red = 0xff3a2a, a = new Paint(), bulbs = [], boards = [], z0 = d / 2;
  const RED = 0x8f1d16, GOLD = 0xc79a45, DARK = 0x2a0d0a;
  // The marquee: a shallow canopy, its three faces white letter boards in a red and gold frame, a scrolled crest in the middle
  const mw = w * 0.62, mh = h * 0.1, md = h * 0.2, my = h * 0.17;
  a.box(DARK, mw, mh * 0.16, md, 0, my - mh * 0.1, z0 + md / 2); a.box(RED, mw, mh, md, 0, my, z0 + md / 2);
  for (const y of [my - mh * 0.06, my + mh]) a.box(GOLD, mw + 0.06, mh * 0.12, md + 0.03, 0, y, z0 + md / 2);
  const crest = new THREE.Shape(); crest.moveTo(-mw * 0.24, 0); crest.quadraticCurveTo(-mw * 0.17, mh * 0.35, -mw * 0.13, mh * 0.75); crest.quadraticCurveTo(0, mh * 1.5, mw * 0.13, mh * 0.75); crest.quadraticCurveTo(mw * 0.17, mh * 0.35, mw * 0.24, 0);
  const cg = (k, t) => { const e = new THREE.ExtrudeGeometry(crest, { depth: t, bevelEnabled: false, curveSegments: 8 }).scale(k, k, 1); e.clearGroups(); e.setIndex([...Array(e.attributes.position.count).keys()]); return e; };
  a.add(GOLD, cg(1.08, 0.06), 0, my + mh, z0 + md - 0.05); a.add(RED, cg(1, 0.06), 0, my + mh, z0 + md - 0.03);
  for (const s of [-1, 1]) a.limb(DARK, [s * mw * 0.36, my + mh, z0 + md * 0.8], [s * mw * 0.36, my + mh * 3.6, z0], 0.02, 0.02, 4); // (the chains it hangs by)
  const board = (bw, bh) => new THREE.PlaneGeometry(bw, bh);
  boards.push(board(mw * 0.9, mh * 0.62).translate(0, my + mh * 0.53, z0 + md + 0.012)); for (const s of [-1, 1]) boards.push(board(md * 0.86, mh * 0.62).rotateY(s * Math.PI / 2).translate(s * (mw / 2 + 0.012), my + mh * 0.53, z0 + md / 2));
  const bulb = (x, y, z) => bulbs.push(new THREE.OctahedronGeometry(0.028).translate(x, y, z));
  for (let i = 0, n = Math.round(mw / 0.16); i <= n; i++) for (const y of [my, my + mh + 0.03]) bulb(-mw / 2 + mw * i / n, y, z0 + md + 0.03);
  for (const s of [-1, 1]) for (let i = 1, n = Math.round(md / 0.16); i < n; i++) for (const y of [my, my + mh + 0.03]) bulb(s * (mw / 2 + 0.03), y, z0 + md * i / n);
  // The blade: seven letters down it, a border of bulbs, a crest at its head
  const bh = h * 0.92, bw = bh / 7 * 0.98, by = h * 0.31 + bh / 2, bz = z0 + bw / 2 + 0.16;
  a.box(RED, bw * 0.22, bh, bw, bladeX, by - bh / 2, bz); a.box(GOLD, bw * 0.26, bh * 0.012, bw * 1.08, bladeX, by - bh / 2, bz); a.box(GOLD, bw * 0.26, bh * 0.012, bw * 1.08, bladeX, by + bh / 2, bz);
  a.add(RED, new THREE.CylinderGeometry(bw * 0.42, bw * 0.42, bw * 0.2, 14), bladeX, by + bh / 2 + bw * 0.18, bz, 0, 0, Math.PI / 2); a.add(GOLD, new THREE.TorusGeometry(bw * 0.42, 0.03, 4, 16), bladeX, by + bh / 2 + bw * 0.18, bz, Math.PI / 2);
  for (let i = 0; i < 4; i++) a.limb(DARK, [bladeX, by - bh / 2 + bh * (i + 0.5) / 4, z0 - 0.1], [bladeX, by - bh / 2 + bh * (i + 0.5) / 4, bz - bw / 2], 0.03, 0.03, 4);
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (let i = 0, n = Math.round(bh / 0.17); i <= n; i++) bulb(bladeX + s * bw * 0.115, by - bh / 2 + bh * i / n, bz + e * bw * 0.47);
  g.add(a.build().children[0]);
  const warm = new THREE.Mesh(mergeGeometries(bulbs), new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffd08a, emissiveIntensity: 1.7 })); g.add(warm);
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  if (x) { x.fillStyle = '#f4eee0'; x.fillRect(0, 0, 512, 64); x.fillStyle = 'rgba(60,50,40,.35)'; x.fillRect(0, 31, 512, 1.5); x.fillStyle = '#1b1513'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 25px Arial, sans-serif'; x.fillText('KAIJUPALOOZA  AFTER PARTY', 256, 16); x.fillText('TONIGHT 8 PM  SOLD OUT', 256, 48); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  g.add(new THREE.Mesh(mergeGeometries(boards), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.6 })));
  const letters = K.signTex('CHICAGO', red, true), sides = [-1, 1].map((s) => new THREE.PlaneGeometry(bw * 0.86, bh * 0.97).rotateY(s * Math.PI / 2).translate(bladeX + s * (bw * 0.11 + 0.02), by, bz)); // (a plane a side, each facing outward, so neither reads mirrored)
  g.add(new THREE.Mesh(mergeGeometries(sides), new THREE.MeshStandardMaterial({ map: letters, emissiveMap: letters, emissive: 0xffffff, emissiveIntensity: 1.6 })));
  return g;
}

// Layout / manifest ids -> builder (substring match, so 'willis_tower' finds willis)
const BUILDER_ALIASES = [
  ['willis', 'willis'], ['sears', 'willis'], ['hancock', 'hancock'], ['875', 'hancock'], ['trump', 'trump'],
  ['aon', 'aon'], ['regis', 'st_regis'], ['vista', 'st_regis'], ['marina', 'marina_city'], ['wrigley', 'wrigley'],
  ['tribune', 'tribune'], ['trade', 'board_of_trade'], ['cbot', 'board_of_trade'], ['merch', 'merchandise_mart'],
  ['wheel', 'centennial_wheel'], ['navy', 'centennial_wheel'], ['soldier', 'soldier_field'], ['field_museum', 'field_museum'],
  ['shedd', 'shedd_aquarium'], ['adler', 'adler_planetarium'], ['buckingham', 'buckingham_fountain'], ['fountain', 'buckingham_fountain'],
  ['cloud', 'cloud_gate'], ['bean', 'cloud_gate'], ['pritzker', 'pritzker_pavilion'], ['art_inst', 'art_institute'],
  ['theatre', 'chicago_theatre'], ['theater', 'chicago_theatre'],
];
function _builderFor(id) {
  const s = String(id || '').toLowerCase();
  for (const [k, b] of BUILDER_ALIASES) if (s.includes(k)) return LANDMARK_BUILDERS[b];
  return LANDMARK_BUILDERS.generic;
}

// --------------- procedural props (instanced via userData.instance) ---------------
let _P = null;
function propKit() {
  if (_P) return _P;
  const M = mats();
  const G = (geom) => { geom.userData.shared = true; return geom; };
  _P = {
    shelterRoof: G(new THREE.BoxGeometry(3.6, 0.15, 1.6)), shelterGlass: G(new THREE.BoxGeometry(3.4, 2.2, 0.06)),
    shelterSide: G(new THREE.BoxGeometry(0.06, 2.2, 1.4)), post: G(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5)),
    cartBody: G(new THREE.BoxGeometry(1.8, 1.0, 0.9)), wheel: G(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 8)),
    umbrella: G(new THREE.ConeGeometry(1.3, 0.5, 8)), pole: G(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 4)),
    hull: G(new THREE.BoxGeometry(2.6, 1.0, 8.0)), bow: G(new THREE.ConeGeometry(1.3, 2.4, 4)),
    cabin: G(new THREE.BoxGeometry(2.0, 1.2, 3.2)), canopy: G(new THREE.BoxGeometry(2.4, 0.12, 4.0)),
    lampPole: G(new THREE.CylinderGeometry(0.12, 0.16, 5.4, 6)), lampHead: G(new THREE.BoxGeometry(0.5, 0.25, 1.2)),
    M,
  };
  return _P;
}
function makeBusShelter() {
  const P = propKit();
  const g = new THREE.Group();
  const roof = new THREE.Mesh(P.shelterRoof, P.M.blackSteel); roof.position.y = 2.45; g.add(roof);
  const back = new THREE.Mesh(P.shelterGlass, P.M.glassShelter); back.position.set(0, 1.3, -0.7); g.add(back);
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(P.shelterSide, P.M.glassShelter); s.position.set(sx * 1.7, 1.3, 0); g.add(s);
    const p = new THREE.Mesh(P.post, P.M.blackSteel); p.position.set(sx * 1.75, 1.2, 0.7); g.add(p);
  }
  return g;
}
function makeHotDogCart() {
  const P = propKit();
  const g = new THREE.Group();
  const body = new THREE.Mesh(P.cartBody, P.M.cartYellow); body.position.y = 0.9; g.add(body);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(P.wheel, P.M.blackSteel); w.rotation.x = Math.PI / 2; w.position.set(sx * 0.6, 0.3, 0.5); g.add(w);
  }
  const pole = new THREE.Mesh(P.pole, P.M.steel); pole.position.y = 2.1; g.add(pole);
  const um = new THREE.Mesh(P.umbrella, P.M.umbrella); um.position.y = 3.2; g.add(um);
  return g;
}
function makeBoat(big) {
  const P = propKit();
  const g = new THREE.Group();
  const s = big ? 1.8 : 1;
  const hull = new THREE.Mesh(P.hull, big ? P.M.hullDark : P.M.hull); hull.position.y = 0.4; hull.scale.setScalar(s); g.add(hull);
  const bow = new THREE.Mesh(P.bow, big ? P.M.hullDark : P.M.hull);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(s, s, s * 0.5); bow.position.set(0, 0.4, 4.0 * s + 1.0 * s); g.add(bow);
  const cab = new THREE.Mesh(big ? P.canopy : P.cabin, big ? P.M.canvas : P.M.white);
  cab.position.y = big ? 2.6 : 1.5; cab.scale.setScalar(s); g.add(cab);
  return g;
}
function makeChiLamp() {
  // Procedural fallback lamp: cobra-head on a dark pole
  const P = propKit();
  const g = new THREE.Group();
  const pole = new THREE.Mesh(P.lampPole, P.M.blackSteel); pole.position.y = 2.7; g.add(pole);
  const head = new THREE.Mesh(P.lampHead, P.M.warmLit); head.position.set(0, 5.4, 0.5); g.add(head);
  return g;
}

// --------------- the builder ---------------
export function buildChicago(scene, world, opts, K) {
  const L = opts.first ? _firstLayout : _layout, FIRST = !!opts.first;
  _firstKit = FIRST;
  if (!L) throw new Error('buildChicago: layout not loaded (call loadLevelData first)');
  const M = mats();
  const buildings = [];
  const grid = new K.BuildingGrid(60);
  const lite = !!opts.lite;
  // Winter Chicago (game.js LEVELS chicago_winter): the same city without its summer festival, boats and leaves; snow lies on
  // it (winterSnow.js) and falls, the water is ice. FEST: the festival's own things. CLOSED: the streets shut inside its
  // fence, which a title match needs shut in winter as well: Columbus Drive and Balbo run through the ring
  const winter = !!opts.winter, FEST = winter ? null : L.fest, CLOSED = winter && opts.mode !== 'wrestling' ? null : L.fest;
  if (winter) {
    setLookLayerKey('chicago_winter', WINTER_LOOK.key, WINTER_LOOK.az);
    for (const k of ['beacon', 'warmLit', 'marquee', 'trainWin']) M[k].userData.snow = 0;
  }
  // glb: the GLB kit pieces (track, boats, furniture); buildings are GLB on
  // every tier, procedural massing / boxes only as a load-failure fallback
  const glb = opts.glb !== undefined ? !!opts.glb : !lite;
  const bldgGLB = true;
  K.setBuildingLite(lite);
  // Static props/kit pieces: phones batch into 240u tiles (fewer draws: the
  // festival's parts need the headroom) and drop to LOD1 from 185u, just
  // past a tile's half-diagonal so the tile you stand in stays LOD0
  // (desktop: 120u tiles, LOD1 from 150u)
  // (phone LOW: its lamps/trees are procedural, a few dozen tris each, so one
  // tile spans the whole map: one draw per part)
  // Phones also hide a tile of small props (under 2u: signs, planters,
  // racks, hydrants...) once its nearest one is under ~3 px tall; trees,
  // lamps, the L and the riverwalk carry the far view and stay
  const smallCull = glb && lite ? { px: 3, maxH: 2, keep: /tree|lamp|l_track|l_station|riverwalk/i } : null;
  // (4000 used to mean one tile, but tiles split at the map's axes: four quadrant draws per part. Infinity is one.)
  const instance = () => K.instanceStaticClones(scene, !glb ? Infinity : lite ? 240 : 120, lite ? 185 : 150, smallCull, lite ? /traffic_signal|bike_share|planter_bollard|newspaper|bus_shelter|hot_dog|trail_bench/ : /streetlamp|traffic_signal|bike_share|planter_bollard|newspaper|bus_shelter|hot_dog|trail_bench/);
  // GLB buildings: the generic kit is a dozen tiny (<300 tri) templates, so
  // big batch tiles keep their draws down at almost no triangle cost
  // (perf) phone LOW: one tile for the whole map, one draw per kit part (the quadrants cost ~90 of its 450-draw
  // budget; every generic building is drawn when any is in view, a few hundred thousand tris at most)
  // (phone MED too: its 440 tiles split the same four ways, ~100 of its 450 draws for the kit)
  K.setBuildingTile(!glb || lite ? Infinity : 400, !glb || lite ? 0 : 50, !glb || lite ? 0 : Infinity); // desktop 400 since the street-wall split
  const B = L.bounds;
  const animators = [];
  const makeParkTree=createChicagoTrees(K,lite,glb,winter);
  K.onTemplatesReady((sc,get)=>{
    for(const def of CHICAGO_GENERIC_GLBS)if(_genericOK(def))get(CHI_BASE+def.file)?.traverse(o=>{
      if(o.isMesh)for(const material of [].concat(o.material))chicagoFacade(material,def.file);
    });
  });
  const surfaceWear=configureChicagoWear(FEST,L.paths,lite);
  if(world)world.chicagoSurfaceWear=surfaceWear;
  animators.push({update(dt,time){tickChicagoMaterials(time);}});
  const STREET_TILE = K.TILE.STREET, SW_TILE = K.TILE.SIDEWALK;
  const ASPHALT_TILE = L.real ? 2 : STREET_TILE;
  // Real-scale map: narrower sidewalks, smaller markings and street furniture
  const REAL = L.real;
  const MAJOR_W = 6.9; // real-scale major street width (7u) for markings and furniture
  const SIDEWALK_W = REAL ? 1.2 : 3.0;
  const PS = REAL ? 0.8 : 1; // street-prop scale (the old map's; on the real one what stands in the street goes by scale.js)
  const TREE = REAL ? 0.5 : 1; // a park elm is 18 m tall, as tall as a six-storey house

  const addBatch = (geom, mat, shadow = true) => {
    const m = new THREE.Mesh(geom, mat);
    m.receiveShadow = shadow;
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.userData.batch = true; // merged per material by mergeStaticMeshes
    scene.add(m);
    return m;
  };

  // ---- ground ----
  {
    // Paving, not the Tokyo dirt maps: unmapped downtown ground (rail
    // yards, lots, campus edges) read as big brown dirt fields at noon
    const rep = 1600 / 6;
    const groundGeom = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    const ground = new THREE.Mesh(groundGeom, new THREE.MeshStandardMaterial({
      map: K.loadTileTex('sidewalk_color.jpg', rep, rep), normalMap: K.loadDataTex('sidewalk_normal.jpg', rep, rep),
      normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: K.loadDataTex('sidewalk_roughness.jpg', rep, rep),
      roughness: 0.95, color: 0x9c9a94,
    }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((B.minX + B.maxX) / 2 - 200, 0, (B.minZ + B.maxZ) / 2);
    ground.receiveShadow = true;
    ground.userData.ground = true;
    ground.renderOrder = 1; // after the city: depth test rejects most of it
    ground.matrixAutoUpdate = false; ground.updateMatrix();
    scene.add(ground);
  }

  // What is open below the streets (sunken.js): the river's bed and its Riverwalk, the Metra line's cut
  const cuts = new Cuts(), sunk = REAL, RIVER = sunk ? RIVER_Y : 0.2, sink = (m) => { m.userData.sunk = true; return m; };
  let waterSplash = null; // the level's pooled water spray (water block below)
  // ---- water: lake, river, ponds ----
  const rivers = L.rivers;
  // Water lookup grid (4u cells), scanline-filled from the polygons; holes
  // (piers) are cleared afterwards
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
  // Dev layout rivers are centrelines only
  for (const r of rivers) {
    if (r.polygon || L.water.some((w) => w.kind === 'river')) continue;
    for (let i = 0; i < wcx; i++) for (let j = 0; j < wcz; j++) {
      if (distToPolyline(wx0 + (i + 0.5) * waterCell, wz0 + (j + 0.5) * waterCell, r.points) < r.width / 2 + 1) waterGrid[i * wcz + j] = 1;
    }
  }
  const lakes = L.water.filter((w) => w.kind === 'lake');
  const isWater = (x, z) => {
    const i = Math.floor((x - wx0) / waterCell), j = Math.floor((z - wz0) / waterCell);
    if (i < 0 || j < 0 || i >= wcx || j >= wcz) return lakes.length > 0 && x > B.maxX; // beyond the map: the lake side is water
    return waterGrid[i * wcz + j] === 1;
  };
  {
    let east = -Infinity;
    const shore = [[], [], []], banks = [], lows = sunk ? L.water.filter((w) => w.kind === 'river').map((w) => w.polygon) : [], low = (x, z) => lows.some((p) => pointInPoly(x, z, p));
    for (const p of lows) cuts.add(p);
    if (sunk && L.riverwalk.length) {
      // The Riverwalk lies down at the water: its strip of the bank is taken out, and walled off at its ends
      const strips = walkLengths(L.riverwalk, isWater, (x, z) => L.bridges.some((br) => { const c = Math.cos(br.rotY), s = Math.sin(br.rotY), dx = x - br.x, dz = z - br.z; return Math.abs(dx * s + dz * c) < br.length / 2 + 0.6 && Math.abs(dx * c - dz * s) < br.width / 2 + 0.4; }));
      L.walkStrips = strips;
      const floor = [[], [], []];
      for (const q of strips) { // (how far out the river begins: the bank between goes too)
        const x = (q.a[0] + q.b[0]) / 2, z = (q.a[1] + q.b[1]) / 2; let r = q.w / 2 + 0.4; while (r < 9 && !low(x - q.dz * q.side * r, z + q.dx * q.side * r)) r += 0.4; q.out = (r < 9 ? r : q.w / 2) + 1.6;
      }
      for (const [i, q] of strips.entries()) { // (the wedge outside each bend)
        const o = strips[i + 1]; if (!o || o.side !== q.side || Math.hypot(o.a[0] - q.b[0], o.a[1] - q.b[1]) > 0.4) continue;
        for (const [w, v] of [[q.out, o.out], [-q.w / 2, -o.w / 2]]) cuts.add([q.b, [q.b[0] - q.dz * q.side * w, q.b[1] + q.dx * q.side * w], [o.a[0] - o.dz * o.side * v, o.a[1] + o.dx * o.side * v]]);
      }
      for (const q of strips) {
        const rx = -q.dz * q.side, rz = q.dx * q.side, h = q.w / 2, at = (p, o) => [p[0] + rx * o, p[1] + rz * o];
        cuts.add([at(q.a, -h), at(q.b, -h), at(q.b, q.out), at(q.a, q.out)]);
        banks.push([at(q.a, -h), at(q.b, -h), RIVER - 0.4, 0.09]);
        for (const [p, k] of [[q.a, 'a'], [q.b, 'b']]) if (!strips.some((o) => o !== q && (Math.hypot(o.a[0] - p[0], o.a[1] - p[1]) < 0.4 || Math.hypot(o.b[0] - p[0], o.b[1] - p[1]) < 0.4))) banks.push([at(p, -h), at(p, h), RIVER - 0.4, 0.09]);
        quadAlong(floor[0], floor[1], floor[2], (q.a[0] + q.b[0]) / 2 + rx * (q.out - h) / 2, (q.a[1] + q.b[1]) / 2 + rz * (q.out - h) / 2, q.dx, q.dz, q.l + 1.6, h + q.out, RIVER - 0.03);
      }
      sink(addBatch(_geom(...floor), M.seawall));
    }
    // Every water surface gets the shared water material once the shore
    // field is baked (below), from the polygons plus the horizon planes
    const waterMeshes = [], waterRects = [];
    // On or past the map edge (the lake is clipped to the bounds + 60u): no seawall there
    const onEdge = (p) => p[0] >= B.maxX - 0.5 || p[0] <= B.minX + 0.5 || p[1] <= B.minZ + 0.5 || p[1] >= B.maxZ - 0.5;
    for (const w of L.water) {
      // Lake holes are thin breakwaters that touch the outer ring; cutting
      // them out made the triangulator drop big wedges of water, so the lake
      // is drawn whole and the breakwaters sit on top as concrete strips
      const holes = w.kind === 'lake' ? [] : w.holes;
      const wm = new THREE.Mesh(polygonGeom(w.polygon, w.kind === 'pond' ? 0.08 : w.kind === 'river' ? RIVER : 0.2, 1, holes), w.kind === 'lake' ? M.lake : M.water);
      if (w.kind === 'lake') for (const h of w.holes) addBatch(polygonGeom(h, 0.22, 1), M.seawall);
      wm.receiveShadow = true;
      wm.matrixAutoUpdate = false; wm.updateMatrix();
      wm.userData.batch = true;
      scene.add(wm);
      waterMeshes.push(wm);
      if (w.kind === 'lake') for (const [x] of w.polygon) east = Math.max(east, x);
      if (w.kind === 'pond') continue;
      // Seawall / embankment along every shore edge that isn't a map edge
      for (const ring of [w.polygon, ...w.holes]) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          if (onEdge(a) && onEdge(b)) continue;
          const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          if (sunk && w.kind === 'river') { // (an upright bank, a length at a time: none where the water runs on, nor along the Riverwalk)
            const n = Math.max(1, Math.round(l / 1.5)), nx = -dz / l * 0.35, nz = dx / l * 0.35;
            for (let k = 0; k < n; k++) {
              const p = [a[0] + dx * k / n, a[1] + dz * k / n], q = [a[0] + dx * (k + 1) / n, a[1] + dz * (k + 1) / n], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
              if (cuts.has(x + nx, z + nz) && cuts.has(x - nx, z - nz)) continue;
              banks.push([p, q, RIVER - 0.4, 0.35]); quadAlong(shore[0], shore[1], shore[2], x, z, dx / l, dz / l, l / n + 0.1, 0.6, 0.35);
            }
            continue;
          }
          quadAlong(shore[0], shore[1], shore[2], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx / l, dz / l, l + 0.3, REAL ? 0.6 : 1.6, 0.35);
        }
      }
    }
    if (shore[0].length) addBatch(_geom(...shore), M.seawall);
    if (banks.length) sink(addBatch(uprights(banks), M.seawall));
    if (sunk) { const bed = new THREE.PlaneGeometry(1000, 1100); bed.rotateX(-Math.PI / 2); bed.translate(0, -1.75, 0); sink(addBatch(bed, M.seawall)); } // (under it all, so that no seam shows the sky)
    if (lakes.length) {
      // Open water out to the horizon past the east edge of the map
      const far = new THREE.Mesh(new THREE.PlaneGeometry(1800, 3000), M.lake);
      far.rotation.x = -Math.PI / 2;
      far.position.set(Math.max(east, B.maxX) + 900 - 0.5, 0.19, (B.minZ + B.maxZ) / 2);
      far.matrixAutoUpdate = false; far.updateMatrix();
      scene.add(far);
      waterMeshes.push(far);
      waterRects.push([far.position.x - 900, far.position.z - 1500, far.position.x + 900, far.position.z + 1500]);
      // ...and north and south past the clipped lake: from the westmost
      // shoreline of any lake polygon (harbours too) at the clipped edge
      // eastward, out to the horizon
      const big = lakes.reduce((a, w) => (w.polygon.length > a.polygon.length ? w : a));
      let z0 = Infinity, z1 = -Infinity;
      for (const [, z] of big.polygon) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (const [edge, dir] of [[z1, 1], [z0, -1]]) {
        let xs = Infinity;
        for (const w of lakes) for (const [x, z] of w.polygon) if (Math.abs(z - edge) < 3) xs = Math.min(xs, x);
        if (!isFinite(xs)) continue;
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1500), M.lake);
        pl.rotation.x = -Math.PI / 2;
        pl.position.set(xs + 1500, 0.19, edge + dir * 750 - dir * 0.5);
        pl.matrixAutoUpdate = false; pl.updateMatrix();
        scene.add(pl);
        waterMeshes.push(pl);
        waterRects.push([pl.position.x - 1500, pl.position.z - 750, pl.position.x + 1500, pl.position.z + 750]);
      }
    }
    // Shore-distance field over the map (+100u), 2u texels: depth colour,
    // shallow band and shore / breakwater foam in the shared water material.
    // Lake holes (breakwaters) are land here, so they get foam too.
    const field = bakeShoreField(L.water, waterRects, { x0: B.minX - 100, z0: B.minZ - 100, x1: B.maxX + 100, z1: B.maxZ + 100 });
    const waterMat = makeWaterMaterial(field, winter ? { ice: true } : undefined);
    for (const wm of waterMeshes) wm.material = waterMat;
    // Waves: the normal maps and foam scroll with time; on desktop HIGH a
    // camera-following grid adds a low swell on the open lake (one draw,
    // same program); phones keep flat geometry
    const WU = waterUniforms(waterMat);
    animators.push({ update(dt, time) { WU.uTime.value = time; } });
    if (Q_HIGH && !isMobile && lakes.length && !winter) { // (ice does not swell)
      const grid = swellGrid(scene, waterMat);
      K.onCamera(scene, (cam) => grid.update(0, 0, cam));
    }
    // Kaiju interaction (gameplay calls world.water: ripple / wake / surge /
    // splash / depthAt, see waterPlay.js). One splash pool for the whole
    // level, shared with the harbours (their boat smashes burst into it)
    waterSplash = splashPool(scene, lite ? 200 : 600, lite ? 12 : 32);
    if (sunk) waterSplash.level = (x, z) => (x < 217 && isWater(x, z) && low(x, z) ? RIVER : 0.2);
    animators.push(waterSplash);
    const wfx = waterFX(waterMat, field, waterSplash, lite);
    animators.push(wfx);
    if (world) { world.water = wfx; if (sunk) { world.drop = (x, z) => (x < 217 && low(x, z) ? 0.2 - RIVER : 0); world.cut = (x, z) => cuts.has(x, z); } } // (how much lower than the lake; what soldiers walk round)
    // Later water (fountain pools, dev-layout river ribbons) shares it too
    M.water = M.lake = waterMat;
  }
  const sidewalkMat = (rep) => new THREE.MeshStandardMaterial({
    map: K.loadTileTex('sidewalk_color.jpg', rep, rep), normalMap: K.loadDataTex('sidewalk_normal.jpg', rep, rep),
    normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: K.loadDataTex('sidewalk_roughness.jpg', rep, rep),
    aoMap: K.loadDataTex('sidewalk_ao.jpg', rep, rep), aoMapIntensity: 0.8, roughness: 0.9, color: 0xc4bfb6,
  });
  const swMat = M.path;
  const riverwalkGLB = glb ? _kit('riverwalk') : null;
  if (L.riverwalk.length && riverwalkGLB) {
    // Tiled promenade: river side (+Z) toward the water; vertically squashed
    // so its street-level wall top sits a kerb above our flat ground
    K.onTemplatesReady((sc, get) => {
      const tpl = get(riverwalkGLB);
      if (!tpl) {
        for (const r of L.riverwalk) sink(addBatch(ribbon(r.points, -r.width / 2, r.width / 2, RIVER + 0.25, 1 / SW_TILE), swMat));
        K.mergeStaticMeshes(scene);
        return;
      }
      const def = CHICAGO_KIT_GLBS.riverwalk;
      const S = L.scale || 0.2;
      const tiles = (L.walkStrips || []).map((q) => ({ x: (q.a[0] + q.b[0]) / 2, z: (q.a[1] + q.b[1]) / 2, ry: Math.atan2(-q.dz, q.dx) + (q.side > 0 ? 0 : Math.PI), sl: q.l / (def.len * S) })), sy = (0.07 - RIVER) / def.street; // (its wall reaches the street)
      placeStatic(scene, tpl, true, tiles, (t) => new THREE.Vector3(S * t.sl, sy, S), RIVER);
      instance();
    });
  } else if (L.riverwalk.length) {
    for (const q of L.walkStrips || []) sink(addBatch(ribbon([q.a, q.b], -q.w / 2, q.w / 2, RIVER + 0.25, 1 / SW_TILE), swMat));
  } else {
    for (const r of rivers) {
      // Dev layout: water ribbon, embankment walls and a Riverwalk on both banks
      const hw = r.width / 2;
      const wm = new THREE.Mesh(ribbon(r.points, -hw - 0.5, hw + 0.5, 0.2), M.water);
      wm.receiveShadow = true;
      wm.matrixAutoUpdate = false; wm.updateMatrix();
      scene.add(wm);
      for (const s of [-1, 1]) {
        addBatch(ribbon(r.points, s > 0 ? hw : -hw - 0.8, s > 0 ? hw + 0.8 : -hw, 0.5), M.wall);
        addBatch(ribbon(r.points, s > 0 ? hw + 0.8 : -hw - 4.8, s > 0 ? hw + 4.8 : -hw - 0.8, 0.12, 1 / SW_TILE), swMat);
      }
    }
  }

  // ---- roads ----
  const lanes = []; // (where a median stands: { pts, barrier })
  let roadMat = null, streets = null; // the asphalt, shared with the Soldier Field lots
  // (past the west edge the expressways' many carriageways were one sheet of asphalt a hundred units deep: they end there)
  const westCut = (list) => (!REAL ? list : list.flatMap((r) => {
    const X = L.bounds.minX - 9, runs = []; let run = [];
    for (let i = 0; i < r.points.length; i++) {
      const p = r.points[i], q = r.points[i - 1], cut = q && (p[0] < X) !== (q[0] < X) ? [X, q[1] + (p[1] - q[1]) * (X - q[0]) / (p[0] - q[0])] : null;
      if (p[0] >= X) { if (cut) run.push(cut); run.push(p); } else if (cut) { run.push(cut); runs.push(run); run = []; }
    }
    if (run.length) runs.push(run);
    return runs.length === 1 && runs[0].length === r.points.length ? [r] : runs.filter((q) => q.length >= 2).map((points) => ({ ...r, points }));
  }));
  const roads = westCut(L.roads).filter((r) => !(lite && r.kind === 'alley'));
  // Traffic stays inside the play area (+ a margin): polylines are cut where
  // they leave it
  const inB = ([x, z]) => x > B.minX - 10 && x < B.maxX + 10 && z > B.minZ - 10 && z < B.maxZ + 10;
  const netRoads = [];
  for (const r of westCut(L.netRoads)) {
    let run = [];
    for (const p of r.points) {
      if (inB(p)) run.push(p);
      else { if (run.length >= 2) netRoads.push({ width: r.width, points: run }); run = []; }
    }
    if (run.length >= 2) netRoads.push({ width: r.width, points: run });
  }
  const net = K.buildRoadNet(netRoads, REAL ? 0.3 : 1.5);
  // Festival on: traffic keeps off the roads inside its fence (the streets
  // themselves, sidewalks and lamps stay)
  if (CLOSED) festClearFence(CLOSED, roads);
  const carNet = CLOSED ? K.buildRoadNet(festCutRoads(netRoads, CLOSED), REAL ? 0.3 : 1.5) : net;
  {
    const asphalt = roadMat = new THREE.MeshStandardMaterial({roughness:1,metalness:0});
    chicagoGround(asphalt,'asphalt');
    // (streets.js: pavements, kerbs, carriageways and paint, the same for every city.) Festival on: the closed streets inside
    // its fence are paved promenade, no asphalt and no paint
    streets = layStreets({ K, scene, roads, addBatch, swMat, asphalt, M: winter ? winterPaint(M) : M, swTile: SW_TILE, sw: SIDEWALK_W, majorW: REAL ? MAJOR_W : 11, freeways: 'dressed',
      paved: CLOSED ? (x, z) => festInside(CLOSED, x, z) : null,
      median: REAL ? (r, pts) => { const lsd = r.kind === 'lsd', z = pts[0][1]; if (!lsd && !(/Michigan Avenue/.test(r.name) && z < 150)) return false; lanes.push({ pts, barrier: lsd }); return true; } : null });
    for (const n of new Set([net, carNet])) for (const e of n.edges) { // (the lanes beside a median stand off it; and no lorry may use the Drive)
      const x = n.nodes[e.a].x + e.dx * e.len / 2, z = n.nodes[e.a].z + e.dz * e.len / 2;
      if (e.laneOff * 4 > 11.5) e.noTrucks = true;
      if (lanes.some((l) => l.pts.some((p, i) => { const q = l.pts[i + 1]; if (!q) return false; const ux = q[0] - p[0], uz = q[1] - p[1], len = Math.hypot(ux, uz) || 1, t = ((x - p[0]) * ux + (z - p[1]) * uz) / len; return t > -3 && t < len + 3 && Math.abs((x - p[0]) * uz - (z - p[1]) * ux) / len < 1.5 && Math.abs(ux * e.dx + uz * e.dz) / len > 0.9; }))) e.median = 0.3;
    }
  }
  levelBridges(carNet, L.bridges.filter((br) => br.carries !== 'rail'));
  K.setCarNet(carNet);

  // ---- parks ----
  // Lawns: mottled grass texture (world-unit UVs). Grant Park also gets its
  // formal path grid lined with allees of trees; other parks a loose scatter.
  // Spatial-hashed: was a scan of every road segment per call (~half of gen time)
  const onRoad = _roadIndex(roads, SIDEWALK_W, 2);
  // Park trees keep off landmark sites (the Art Institute, the fountain pool...)
  const lmBoxes = L.landmarks.map((lm) => {
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    return [lm.x, lm.z, (lm.w * c + lm.d * s) / 2 + 2, (lm.w * s + lm.d * c) / 2 + 2];
  });
  // ...and off the Soldier Field site's paving and parking
  const noTree = L.sfSite ? [L.sfSite.northPlaza, ...L.sfSite.plazas, ...L.sfSite.parking.map((p) => p.polygon)].filter(Boolean) : [];
  // ...and off the festival's stages, tents and crowd lawns
  const festPolys = FEST ? festNoTree(FEST) : [];
  noTree.push(...festPolys);
  const ringPoly = opts.mode === 'wrestling' ? arenaNoTree() : null; // nothing planted or stood in the ring or at ringside
  if (ringPoly) noTree.push(ringPoly);
  if (winter) noTree.push([[-54.3, -163], [-46.3, -163], [-46.3, -155.2], [-54.3, -155.2]]); // (the Christmas tree's own ground)
  // Maggie Daley Park: no trees on the skating ribbon or the play garden
  const MD = REAL && L.mill?.maggieDaley, GP = REAL ? L.grant : null;
  if (MD) noTree.push(MD.skatingRibbon.surfacePolygon, ...MD.playGarden.map((g) => g.polygon));
  // ...nor on the park's pieces (climbing wall, net tower, ship, fieldhouse)
  const MD_PIECES = ['maggie_climbing_wall', 'maggie_net_tower', 'maggie_play_ship', 'maggie_fieldhouse'];
  if (MD) {
    for (const id of MD_PIECES) {
      const d = CHICAGO_KIT_GLBS[id], hw = id === 'maggie_fieldhouse' ? 8 : 3.5, hd = id === 'maggie_fieldhouse' ? 3 : 3.5;
      if (d) noTree.push([[d.at[0] - hw, d.at[1] - hd], [d.at[0] + hw, d.at[1] - hd], [d.at[0] + hw, d.at[1] + hd], [d.at[0] - hw, d.at[1] + hd]]);
    }
  }
  // (street lamps, kerb trees and furniture keep off the festival's pieces and, in wrestling mode, the ring)
  const onFest = (x, z) => festPolys.some((poly) => pointInPoly(x, z, poly)) || (!!ringPoly && pointInPoly(x, z, ringPoly));
  const onLandmark = (x, z) => lmBoxes.some(([lx, lz, hw, hd]) => Math.abs(x - lx) < hw && Math.abs(z - lz) < hd)
    || noTree.some((poly) => pointInPoly(x, z, poly));
  // ...nor inside a building (a park's outline runs on under the ones that stand in it: crowns came up through the roofs of
  // the Willis Tower's hall and of the water plant)
  const inBuilding = _lotIndex(L.buildings, 0.7);
  const onFoot = offFreeways(roads);
  for (const q of L.paths) for (const pts of onFoot(q.points)) addBatch(ribbon(pts, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.04), M.path);
  // Ground under a stadium bowl is cut out: the GLB's turf sits only 0.06u
  // above the lawns and shimmered through them
  const bowlHoles = L.landmarks.filter((lm) => lm.id === 'soldier_field').map((lm) => {
    const c = Math.cos(lm.rotY || 0), s = Math.sin(lm.rotY || 0), hw = lm.w * 0.42, hd = lm.d * 0.42;
    return [[-hw, -hd], [-hw, hd], [hw, hd], [hw, -hd]].map(([u, v]) => [lm.x + c * u + s * v, lm.z - s * u + c * v]);
  });
  const holesIn = (poly) => bowlHoles.filter((h) => h.every(([x, z]) => pointInPoly(x, z, poly)));
  // Surface lots (landuse fill, the Soldier Field site, gap-fill lots):
  // painted stall lines, parked cars in about 70% of the stalls and
  // planters on the corners. Stalls run along the lot's long side on a
  // grid of the traffic's own size (parkedCars.js: two rows back to back, an
  // aisle); a stall needs all four corners inside the polygon. Cars: one shared cap (phones
  // fewer, LOW none); stripes are one batch
  const lotCars = { n: 0, cap: !glb ? 0 : lite ? 140 : 1100 };
  const stripes = [[], [], []], lotPlanters = [];
  const parkLot = (poly) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    lotStalls(poly, pointInPoly, (x, z, yaw, along) => {
      if (streets.on(x, z, 0.3)) return; // (a street runs through this end of the lot)
      // Stall line on the stall's left edge, the length of the car
      quadAlong(stripes[0], stripes[1], stripes[2], along ? x - STALL / 2 : x, along ? z : z - STALL / 2, along ? 0 : 1, along ? 1 : 0, STALL_LONG * 0.94, 0.045, 0.045);
      if (lotCars.n >= lotCars.cap || Math.random() < 0.3) return;
      const car = K.makeParkedCar(x, z, yaw + (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.08);
      if (car) { car.userData.instanceTile = 960; car.userData.instanceLight = true; scene.add(car); lotCars.n++; }
    });
    // Planters just inside the corners of the lot's bounding box
    for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      const px = cx + Math.sign((x0 + x1) / 2 - cx) * 1.2, pz = cz + Math.sign((z0 + z1) / 2 - cz) * 1.2;
      if (pointInPoly(px, pz, poly)) lotPlanters.push({ x: px, z: pz, ry: 0 });
    }
  };
  let alleeTrees = 0, railTracks = 0;
  const RAIL_CAP = lite ? 60 : 240;
  const ALLEE_CAP = lite ? 90 : 480;
  const layers = parkLayers(L.parks);
  for (const p of L.parks) {
    // Under the road layer (0.05): streets crossing a park stay on top
    // Plazas by surface (landuse fill): lots are asphalt, rail yards ballast
    // Ballast and gravel: the asphalt grain at world-unit UVs, tinted
    if (!M.ballast.map) {
      M.ballast.map = M.gravel.map = K.loadTileTex('asphalt_color.jpg', 1, 1);
      M.ballast.needsUpdate = M.gravel.needsUpdate = true;
    }
    const plaza = { parking: roadMat, railyard: M.ballast, gravel: M.gravel, paved: swMat }[p.surface] || M.lot;
    const uv = p.kind === 'plaza' && p.surface === 'parking' ? 1 / ASPHALT_TILE : p.kind === 'plaza' && ['railyard', 'gravel'].includes(p.surface) ? 1 / STREET_TILE : p.surface === 'paved' ? 1 / SW_TILE : 1 / 14;
    const base = p.kind === 'plaza' ? plaza : p.kind === 'beach' ? M.sand : p.kind === 'lawn' ? M.lawn : M.grass;
    // Landuse fill overlaps the older park polygons at the same height: its
    // own draw order (yards, lawns, gardens, then lots and paving) by depth offset
    const lay = !p.fill ? (layers.get(p) || 0) : p.surface === 'railyard' || p.surface === 'gravel' ? 1 : p.kind === 'plaza' ? 3 : 2;
    addBatch(polygonGeom(p.polygon, 0.03 + lay * 0.0009, uv, holesIn(p.polygon)), lay ? decal(base, lay) : base);
    for (const q of p.paths) for (const pts of onFoot(q.points)) addBatch(ribbon(pts, -q.width / 2, q.width / 2, 0.04), M.path);
    if (REAL && p.kind === 'plaza' && p.surface === 'parking' && !onFest(p.polygon[0][0], p.polygon[0][1])) parkLot(p.polygon);
    // Rail yards (landuse fill: the Metra / IC corridor): track pairs along
    // the yard's long axis every ~4.6 m, clipped to the polygon
    if (REAL && p.surface === 'railyard') {
      const [ux, uz] = _axis(p.polygon), vx = -uz, vz = ux;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, z] of p.polygon) {
        const u = x * ux + z * uz, v = x * vx + z * vz;
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      const gauge = 1.435 * (L.scale || 0.2) / 2, step = 0.6;
      for (let v = v0 + 0.6; v < v1 - 0.4 && railTracks < RAIL_CAP; v += 0.92) {
        let run = [];
        const flush = () => {
          if (run.length >= 2) {
            const pts = [run[0], run[run.length - 1]];
            addBatch(ribbon(pts, -gauge - 0.16, gauge + 0.16, 0.042), decal(M.trackBed, 1), false);
            for (const sd of [-1, 1]) addBatch(ribbon(pts, sd * gauge - 0.025, sd * gauge + 0.025, 0.045), M.railSteel, false);
            railTracks++;
          }
          run = [];
        };
        for (let u = u0; u <= u1; u += step) {
          const x = ux * u + vx * v, z = uz * u + vz * v;
          if (pointInPoly(x, z, p.polygon) && !onRoad(x, z, 0)) run.push([x, z]);
          else flush();
        }
        flush();
      }
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p.polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (p.kind === 'plaza' || p.kind === 'beach') continue;
    const formal = REAL && !GP && /grant park/i.test(p.name) && (x1 - x0) * (z1 - z0) > 400;
    if (formal) {
      // Paths every 36u both ways, cut where they leave the lawn or meet a road
      const runs = [];
      const GRID = 36, STEP = 1.5;
      for (let gx = Math.ceil(x0 / GRID) * GRID; gx < x1; gx += GRID) runs.push([[gx, z0], [gx, z1]]);
      for (let gz = Math.ceil(z0 / GRID) * GRID; gz < z1; gz += GRID) runs.push([[x0, gz], [x1, gz]]);
      for (const [[ax, az], [bx, bz]] of runs) {
        const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
        let run = [];
        const flush = () => {
          if (run.length >= 2 && Math.hypot(run[run.length - 1][0] - run[0][0], run[run.length - 1][1] - run[0][1]) > 6) {
            const pts = [run[0], run[run.length - 1]];
            addBatch(ribbon(pts, -0.8, 0.8, 0.04), M.path);
            // Allee: a tree row each side of the path
            const rl = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
            for (let t = 3; t < rl - 2 && alleeTrees < ALLEE_CAP; t += REAL ? 4.6 : 7) {
              for (const sd of [-1, 1]) {
                const tx = pts[0][0] + dx * t - dz * 2.4 * sd, tz = pts[0][1] + dz * t + dx * 2.4 * sd;
                if (!pointInPoly(tx, tz, p.polygon) || isWater(tx, tz) || onRoad(tx, tz, 1) || onLandmark(tx, tz)) continue;
                scene.add(makeParkTree(tx, tz, (0.95 + Math.random() * 0.15) * TREE, winter && alleeTrees % 3 === 0));
                alleeTrees++;
              }
            }
          }
          run = [];
        };
        for (let t = 0; t <= l; t += STEP) {
          const x = ax + dx * t, z = az + dz * t;
          if (pointInPoly(x, z, p.polygon) && !isWater(x, z) && !onRoad(x, z, 0.5)) run.push([x, z]);
          else flush();
        }
        flush();
      }
      continue;
    }
    // Trees: jittered grid inside the polygon, away from paths and water
    const step = (lite ? 16 : 11) * (REAL ? 0.52 : 1);
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      if (Math.random() < (p.kind === 'lawn' ? 0.8 : 0.55)) continue;
      const tx = x + (Math.random() - 0.5) * step * 0.7, tz = z + (Math.random() - 0.5) * step * 0.7;
      if (!pointInPoly(tx, tz, p.polygon) || isWater(tx, tz)) continue;
      if (p.paths.some((q) => distToPolyline(tx, tz, q.points) < q.width / 2 + 2)) continue;
      if (onRoad(tx, tz, 1.5) || onLandmark(tx, tz) || inBuilding(tx, tz)) continue;
      scene.add(makeParkTree(tx, tz, (0.8 + Math.random() * 0.5) * TREE));
    }
  }

  const groves=glb?planParkGroves(L.parks,(x,z,p)=>pointInPoly(x,z,p.polygon)
    && !isWater(x,z) && !onRoad(x,z,1.5) && !onLandmark(x,z) && !inBuilding(x,z)
    && !L.paths.some(q=>distToPolyline(x,z,q.points)<q.width/2+1.6),lite):[];
  for(const tree of groves)scene.add(makeParkTree(tree.x,tree.z,tree.scale*TREE));
  if(world)world.chicagoLandscape={groveTrees:groves.length,treeLods:2};

  // ---- Maggie Daley Park (cartographer's geometry): the green roof over
  // the Lakeside Garage. Mounded lawns, the hill inside the skating ribbon,
  // the ribbon itself raised on low kerb walls, the play-garden zones in
  // safety-surface colours, and its 180 footpaths ----
  if (MD) {
    if (!GP) for (const lw of MD.lawns || []) if (lw.polygon?.length >= 3) addBatch(polygonGeom(lw.polygon, 0.034, 1 / 14), decal(M.lawn, 2));
    const R = MD.skatingRibbon;
    const cl = R.centerline || [];
    if (cl.length > 3) {
      // The hill the ribbon loops around: a flattened dome, 4-5 m (1u) tall
      let cx = 0, cz = 0;
      for (const [x, z] of cl) { cx += x; cz += z; }
      cx /= cl.length; cz /= cl.length;
      // Radius: inside the loop's nearest point, less the ribbon's half width
      let rmin = Infinity;
      for (const [x, z] of cl) rmin = Math.min(rmin, Math.hypot(x - cx, z - cz));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), GP ? M.grass : M.lawn);
      const rr = Math.max(2, rmin - 1.2);
      dome.scale.set(rr, 1.0, rr);
      dome.position.set(cx, 0.02, cz);
      dome.receiveShadow = true;
      dome.matrixAutoUpdate = false; dome.updateMatrix();
      dome.userData.batch = true;
      scene.add(dome);
      // Ribbon surface 0.12u up, low kerb walls along both edges
      const hw = (R.width_m?.median || 6.6) * (L.scale || 0.2) / 2;
      addBatch(ribbon(cl, -hw, hw, 0.12, 1 / SW_TILE, true), winter ? decal(iceMat(), 3) : decal(swMat, 3)); // (an ice rink in winter, as in life)
      for (const sd of [-1, 1]) addBatch(ribbon(cl, sd * hw - 0.08, sd * hw + 0.08, 0.2, 1, true), M.curb);
    }
    const rubber = GP ? [std2(0x4a7370), std2(0x6a5c78), std2(0x5f8768)] : [std2(0x2f7fc1), std2(0xe07a2e), std2(0x3aa37a)]; // (teal, violet and green, as laid)
    (MD.playGarden || []).forEach((g, i) => { if (g.polygon?.length >= 3) addBatch(polygonGeom(g.polygon, 0.036, 1 / 6), decal(rubber[i % 3], 3)); });
    if (!GP) for (const q of MD.paths || []) {
      if ((q.points || []).length < 2) continue;
      const w = Math.max(0.25, (q.width || 0.6) / 2);
      addBatch(ribbon(q.points, -w, w, 0.04, 1 / SW_TILE), decal(M.path, 4));
    }
    // The park's GLB pieces: true height, destructible small buildings whose
    // collision box is the placed model's footprint
    const Sc = L.scale || 0.2;
    for (const id of MD_PIECES) {
      const d = CHICAGO_KIT_GLBS[id];
      if (!_kit(id)) continue;
      const fw = d.fit ? d.fit[0] * Sc : 0, fd = d.fit ? d.fit[1] * Sc : 0;
      const b = new K.Building(d.at[0], d.at[1], fw || 3, fd || 3, d.heightM * Sc, { skipWindows: true });
      b._skipBodyIM = true;
      b.landmarkId = id;
      b.maxHp = b.hp = id === 'maggie_fieldhouse' ? 120 : 60;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      K.queueGLB({ url: _kit(id), h: d.heightM * Sc, building: b, maxW: fw, maxD: fd, rotY: d.rot || 0, landmark: true, stretch: d.fit ? 1.3 : 1 });
    }
  }

  // ---- BP Pedestrian Bridge over Columbus Dr (Columbus traffic runs under
  // its 5 m clearance) and the path ends it lands on ----
  if (REAL && !FIRST && _kit('bp_bridge')) {
    const d = CHICAGO_KIT_GLBS.bp_bridge, Sc = L.scale || 0.2;
    const b = new K.Building(d.at[0], d.at[1], 4, 4, d.heightM * Sc, { skipWindows: true });
    b._skipBodyIM = true;
    b.landmarkId = 'bp_bridge';
    b.maxHp = b.hp = 160;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    K.queueGLB({ url: _kit('bp_bridge'), h: d.heightM * Sc, building: b, maxW: 0, maxD: 0, rotY: 0, landmark: true });
    // The kaiju walks over a 7 m deck: its collision box is the central span
    // only, not the 32 x 20u bounding box of the S-curves
    K.onTemplatesReady(() => { b.w = 6; b.d = 4; });
    // West: a path from the Great Lawn edge to the landing; east: the mapped
    // stub carried on to where the ramp touches down, ~2u past it
    if (!GP) addBatch(ribbon([[-10.9, -132.7], [-8.6, -133.0]], -0.4, 0.4, 0.045, 1 / SW_TILE), decal(M.path, 4));
    if (!GP) addBatch(ribbon([[21.0, -143.1], [22.97, -141.94], [23.9, -141.4]], -0.35, 0.35, 0.045, 1 / SW_TILE), decal(M.path, 4));
  }

  // ---- buildings ----
  // Box buildings: real-scale window grid on two faces, plus a roof cap and
  // cornice band (instanced below, zeroed with the building on collapse)
  const boxes = [];
  const BOX_WIN = REAL ? { scale: 0.65, faces: lite ? 2 : 4, minH: 2.5 } : undefined;
  const picked = new Map(); // 24u cell -> generic urls placed there
  const halls = OneMesh.palette();
  const placeBlock = (o) => {
    const color = _facade();
    // AABB of the (possibly rotated) footprint: collision and AOE use axis-aligned w/d
    const c = Math.abs(Math.cos(o.rotY || 0)), s = Math.abs(Math.sin(o.rotY || 0));
    const aw = o.w * c + o.d * s, ad = o.w * s + o.d * c;
    // A windowed box only when no generic GLB exists at all (failure
    // fallback; flushPendingGLBBuildings also boxes a block whose template
    // failed to load)
    const pool = _pool(_bucket(o.h));
    if (!bldgGLB || !pool.length) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { color, noDecor: true, noRoofProps: REAL, windows: BOX_WIN });
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      boxes.push(b);
      return;
    }
    // The glass halls round the feet of the Willis Tower and Aqua, which have no model of their own (they were a ring of brick
    // walk-ups and shops, as on any other lot)
    if (o.podiumOf === 'willis_tower' || o.podiumOf === 'aqua') {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true });
      b.layoutId = o.id; b._skipBodyIM = true;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      const dark = o.podiumOf === 'willis_tower', g = new Massing(), F = dark ? M.blackSteel : M.white, G = dark ? M.darkGlass : M.blueGlass;
      g.box(G, o.w * 0.985, o.h * 0.94, o.d * 0.985); g.box(F, o.w, o.h * 0.09, o.d); g.box(F, o.w * 1.012, o.h * 0.1, o.d * 1.012, 0, o.h * 0.9); g.box(F, o.w * 1.004, o.h * 0.05, o.d * 1.004, 0, o.h * 0.5);
      for (const [len, across, turn] of [[o.w, o.d, 0], [o.d, o.w, 1]]) for (let i = 0, n = Math.round(len / 1.5); i <= n; i++) for (const e of [-1, 1]) {
        const u = -len / 2 + i * len / n, v = e * across / 2; g.box(F, turn ? 0.12 : 0.14, o.h * 0.92, turn ? 0.14 : 0.12, turn ? v : u, 0, turn ? u : v);
      }
      if (!dark) g.box(M.lawn, o.w * 0.9, 0.06, o.d * 0.9, 0, o.h);
      const mesh = g.build();
      mesh.position.set(o.x, 0, o.z); mesh.rotation.y = o.rotY || 0; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.userData.procedural = true;
      scene.add(mesh); b.customMesh = mesh;
      b.pendingGLB = o.podiumOf + '_podium (procedural)';
      return;
    }
    const hall = chicagoHall(o);
    if (hall) {
      const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true });
      b.layoutId = o.id; b._skipBodyIM = true; b.debrisTint = 0xb3ada3; b.pendingGLB = o.id + '_hall (procedural)';
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      halls.add(b, halls.flatten(hall), o.x, o.z, o.rotY || 0);
      return;
    }
    const tile = GENERIC_TILES[o.id];
    if (tile) {
      const cw = o.w / tile.nx, cd = o.d / tile.nz;
      const ax = [Math.cos(o.rotY || 0), -Math.sin(o.rotY || 0)], az = [Math.sin(o.rotY || 0), Math.cos(o.rotY || 0)];
      for (let i = 0; i < tile.nx; i++) for (let j = 0; j < tile.nz; j++) {
        const u = (i + 0.5) * cw - o.w / 2, v = (j + 0.5) * cd - o.d / 2;
        const tx = o.x + ax[0] * u + az[0] * v, tz = o.z + ax[1] * u + az[1] * v;
        const tb = new K.Building(tx, tz, cw * c + cd * s, cw * s + cd * c, tile.hM * (L.scale || 0.2), { skipWindows: true, color });
        tb._skipBodyIM = true;
        tb.group.matrixAutoUpdate = false; tb.group.updateMatrix();
        scene.add(tb.group); buildings.push(tb); grid.add(tb);
        K.queueGLB({ url: CHI_BASE + tile.file, h: tile.hM * (L.scale || 0.2), building: tb, maxW: tb.w, maxD: tb.d, rotY: o.rotY || 0, pool, stretch: tile.stretch || 1.3 });
      }
      return;
    }
    // Street wall: a low block much wider than a kit piece scaled to its
    // height (a 30u lot at 3u tall held one 4u building on a bare pad) is
    // split into a grid of lots ~1.5x its height, each its own kit pick at a
    // slightly varied height; on 3x3 and up the interior cells stay open
    // (light courts, alleys)
    // Mid-rises (18-40u) split the same way into up to 3 x 3 towers of their
    // own picks: a single tower model scaled to the block height stood on a
    // fraction of a Palmer House / Block 37 sized footprint
    if (!o.cell && REAL && (o.h < 7 || (o.h >= 18 && o.h < 40))) {
      const mid = o.h >= 18;
      const cell = mid ? Math.max(o.h * 0.75, 8) : Math.max(o.h * 1.5, 6);
      const cap = mid ? 3 : 4;
      const nx = Math.min(cap, Math.max(1, Math.round(o.w / cell))), nz = Math.min(cap, Math.max(1, Math.round(o.d / cell)));
      if (nx * nz > 1) {
        const r = o.rotY || 0, cw = o.w / nx, cd = o.d / nz;
        const ax = [Math.cos(r), -Math.sin(r)], az = [Math.sin(r), Math.cos(r)];
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          if (nx >= 3 && nz >= 3 && i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
          const u = (i + 0.5) * cw - o.w / 2, v = (j + 0.5) * cd - o.d / 2;
          const hv = o.h * (0.85 + Math.random() * 0.3);
          placeBlock({ ...o, cell: true, x: o.x + ax[0] * u + az[0] * v, z: o.z + ax[1] * u + az[1] * v, w: cw, d: cd,
            h: mid ? Math.min(39.9, Math.max(18, hv)) : Math.min(6.9, hv) });
        }
        return;
      }
    }
    const b = new K.Building(o.x, o.z, aw, ad, o.h, { skipWindows: true, color });
    b.layoutId = o.id; // the layout footprint it stands on (cells share it)
    b._skipBodyIM = true;
    // Low / short lots pick the kit piece that best covers them, or a row of
    // mixed pieces butted along the frontage (city.js _placeFillGLB); towers
    // stay single (a twin of a mid-rise reads as a copy-paste)
    const fill = REAL && o.h < 18;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    // Neighbours differ: skip models already used in this or the adjacent 24u cells
    const cx = Math.floor(o.x / 24), cz = Math.floor(o.z / 24);
    const avoid = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const u of picked.get((cx + i) + ':' + (cz + j)) || []) avoid.add(u);
    let url = _pickGeneric(_bucket(o.h), avoid, o.h, o.w, o.d, L.scale || 0.2);
    // Merged townhouse runs (row_merge) take only the brick / terracotta
    // commercial pieces: the garage and parking-deck roofs made the river
    // banks a field of pale garages
    let fillPool = fill ? _fillPool(o.h, avoid, L.scale || 0.2) : pool;
    if (fill && !fillPool.includes(url)) url = fillPool[0]; // (it is one of the hand too: city.js looks at both)
    if (o.rowMerge) {
      const brick = fillPool.filter((u) => ROW_BRICK.test(u));
      if (brick.length) {
        fillPool = brick;
        if (!ROW_BRICK.test(url)) url = brick[Math.floor(Math.random() * brick.length)];
      }
    }
    const k = cx + ':' + cz;
    if (!picked.has(k)) picked.set(k, []);
    picked.get(k).push(url);
    // Kit pieces stretch up to 1.3x per axis to fill the footprint (artist-
    // approved); low / short fill pieces up to 1.6x in plan (never taller
    // than the block), then repeat across what's left
    K.queueGLB({ url, h: o.h, building: b, maxW: aw, maxD: ad, rotY: o.rotY || 0, pool: fillPool, stretch: 1.3, fill, vary: true, split: o.h > 4.4 ? 0.65 : 0.3 });
  };
  // Every block on every tier: phones used to skip 40% of the blocks under
  // 16u (~110 empty grey lots in the Loop), but the kit is instanced per
  // template and tile, so the infill costs triangles (~0.3M), not draws
  // (phoneSkip: West Loop sheds and kiosks under 2u, desktop only)
  for (const o of L.buildings) if (!(lite && o.phoneSkip)) placeBlock(o);
  halls.build(scene);

  // ---- landmarks ----
  // The theatre's lettered blade sign + marquee ride on the building's group,
  // so they go when it collapses
  const addTheatreSign = (b, lm, ry, bladeX = 0) => {
    const sg = makeTheatreSign(lm.h, lm.w, lm.d, K, bladeX);
    sg.rotation.y = ry;
    b.group.add(sg);
  };
  // Buckingham: the 85 m pool (the model's own basin is small), granite rim
  // and animated jets, all on the landmark's group (gone when it collapses)
  const addFountainPool = (b, lm) => {
    const R = Math.max(lm.w, lm.d) / 2;
    const g = new THREE.Group();
    g.name='Buckingham Fountain plaza and gardens';
    const plazaMat=chicagoGround(new THREE.MeshStandardMaterial(),'pavement');
    plazaMat.color.setHex(0xd6b9a8);plazaMat.name='Buckingham rose granite plaza';
    const plaza=new THREE.Mesh(new THREE.CircleGeometry(R*1.68,64).rotateX(-Math.PI/2),plazaMat);
    plaza.position.y=.061;plaza.receiveShadow=true;g.add(plaza);
    const edging=new THREE.Mesh(new THREE.RingGeometry(R*1.63,R*1.69,64).rotateX(-Math.PI/2),M.fountain);
    edging.position.y=.069;g.add(edging);
    // Formal planting rooms at the diagonal corners leave four generous
    // access axes open. Merge repeated beds/hedges rather than adding draws.
    const beds=[],hedges=[],flowers=[],benchSlats=[],benchFrames=[];
    for(let i=0;i<4;i++) {
      const a=Math.PI/4+i*Math.PI/2,cx=Math.cos(a)*R*1.37,cz=Math.sin(a)*R*1.37;
      const bed=new THREE.BoxGeometry(3.5,.12,1.3).rotateY(-a).translate(cx,.13,cz);beds.push(bed);
      for(const side of [-1,1])hedges.push(new THREE.BoxGeometry(3.6,.43,.26).rotateY(-a).translate(cx-Math.sin(a)*side*.62,.3,cz+Math.cos(a)*side*.62));
      for(let f=0;f<7;f++) {
        const t=(f-3)*.44;
        if(!winter)flowers.push(new THREE.SphereGeometry(.20,6,4).scale(1,.65,1).translate(cx+Math.cos(a)*t,.28,cz+Math.sin(a)*t));
      }
      // Benches face the fountain, offset from the principal walking axes.
      const bx=Math.cos(a+.35)*R*1.52,bz=Math.sin(a+.35)*R*1.52,ry=Math.atan2(-bx,-bz); // (seat side, +Z, to the water)
      for(let slat=0;slat<4;slat++) {
        benchSlats.push(new THREE.BoxGeometry(1.65,.055,.10).translate(0,.53,(slat-1.5)*.12).rotateY(ry).translate(bx,0,bz));
        benchSlats.push(new THREE.BoxGeometry(1.65,.09,.045).translate(0,.69+slat*.10,-.25).rotateY(ry).translate(bx,0,bz));
      }
      for(const side of [-1,1])benchFrames.push(new THREE.BoxGeometry(.065,.52,.53).translate(side*.65,.26,0).rotateY(ry).translate(bx,0,bz));
    }
    for(const [parts,color,name] of [[beds,0x50402d,'Fountain planting beds'],[hedges,0x335b35,'Fountain clipped hedges'],[flowers,0xdbb594,'Fountain summer flower borders'],[benchSlats,0x6c766a,'Fountain park bench slats'],[benchFrames,0x303b36,'Fountain park bench frames']]) {
      if(!glb||!parts.length){for(const part of parts)part.dispose();continue;}
      const geometry=mergeGeometries(parts);for(const part of parts)part.dispose();
      const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:1}));mesh.name=name;mesh.receiveShadow=true;g.add(mesh);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), M.water);
    pool.position.y = 0.12;
    pool.receiveShadow = true;
    g.add(pool);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 4, 48).rotateX(Math.PI / 2), M.fountain);
    rim.position.y = 0.2;
    g.add(rim);
    if (winter) { b.group.add(g); return; } // (turned off, its basin frozen)
    // Central jet plus a ring of arcing side jets, breathing up and down
    const jets = [];
    const jetGeom = new THREE.CylinderGeometry(0.06, 0.16, 1, 8, 1, true).translate(0, 0.5, 0);
    const main = new THREE.Mesh(jetGeom, M.fountainWater);
    main.position.y = lm.h * 0.6;
    g.add(main); jets.push({ m: main, base: lm.h * 5.4, ph: 0 });
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      const point=(r,y)=>new THREE.Vector3(Math.cos(a)*R*r,y,Math.sin(a)*R*r);
      const arc=new THREE.QuadraticBezierCurve3(point(.55,.15),point(.38,lm.h*2.5),point(.18,.3));
      const j = new THREE.Mesh(new THREE.TubeGeometry(arc,12,.045,5,false), M.fountainWater);
      g.add(j); jets.push({ m: j, base: 1, ph: k * 0.7 });
    }
    b.group.add(g);
    animators.push({
      update(dt, time) {
        if (b.destroyed) return;
        for (const jt of jets) jt.m.scale.set(1, jt.base * (0.85 + 0.15 * Math.sin(time * 1.7 + jt.ph)), 1);
      },
    });
  };
  for (const lm of L.landmarks) {
    if ((GP && GRANT_OWN.has(lm.id)) || (REAL && L.campus && CAMPUS_OWN.has(lm.id)) || (REAL && L.pier && lm.id === 'navy_pier_festival_hall') || (REAL && L.aic && lm.id === 'art_institute') || (REAL && GP && (lm.id === 'cultural_center' || lm.id === 'thompson_center'))) continue;
    const c = Math.abs(Math.cos(lm.rotY || 0)), s = Math.abs(Math.sin(lm.rotY || 0));
    const aw = lm.w * c + lm.d * s, ad = lm.w * s + lm.d * c;
    const hp = lm.hp || Math.max(120, Math.round(lm.h * 3 + lm.w * lm.d * 0.05));
    const b = new K.Building(lm.x, lm.z, aw, ad, lm.h, { skipWindows: true });
    b._skipBodyIM = true;
    b.maxHp = hp; b.hp = hp;
    b.landmarkId = lm.id;
    b.landmarkName = lm.name; // "THROUGH THE WILLIS TOWER!" (wrestling callouts)
    if (lm.fromMap) b.fromMap = true; // (a building of the public map data, not one of the city's own landmarks: game.js isLandmark)
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    const def = bldgGLB ? _landmarkGLB(lm.id) : null;
    if (def) {
      // Layout height is the roof; the model's bbox includes spires/antennas
      const h = lm.heightM ? lm.h * def.trueHeightM / lm.heightM : lm.h;
      const url = CHI_BASE + def.file;
      const rotY = def.face ? _faceRot(lm.rotY || 0, def.face) : def.faceX ? _faceRot(lm.rotY || 0, def.faceX, true) : (lm.rotY || 0);
      if (/theat/.test(lm.id)) {
        // The GLB's sign is blank: fit the CHICAGO blade + marquee to the
        // placed model once its size is known (its +Z face is the front)
        K.onTemplatesReady(() => {
          if (b.destroyed) return;
          const quarter = Math.abs(Math.sin(rotY)) > Math.SQRT1_2;
          const w = quarter ? b.d : b.w;
          // The GLB's blade sits on the +X side of the arch
          addTheatreSign(b, { h: b.h, w, d: quarter ? b.w : b.d }, rotY, w * 0.22);
        });
      }
      if (def.fountain) addFountainPool(b, lm);
      if (def.shiftM) {
        // Move the site centre along the model's front so its anchor part
        // (Pritzker's shell) stands on the layout spot
        const sm = def.shiftM * (lm.heightM ? lm.h / lm.heightM : (L.scale || 0.2));
        grid.remove(b);
        b.x += Math.sin(rotY) * sm; b.z += Math.cos(rotY) * sm;
        b.group.position.set(b.x, 0, b.z); b.group.updateMatrix();
        grid.add(b);
      }
      if (def.core) {
        // Dark glass box inside open lattice windows, sized to the placed model
        K.onTemplatesReady(() => {
          if (b.destroyed) return;
          const core = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.86, b.h * 0.82, b.d * 0.86), M.darkGlass);
          core.position.set(0, b.h * 0.41, 0);
          b.group.add(core);
        });
      }
      if (def.clone) {
        // Own scene graph so its node can move (the wheel's rotor)
        K.onTemplatesReady((sc, get) => {
          const tpl = get(url);
          if (!tpl || b.destroyed) return;
          // twin: two copies spread along the layout's w axis, the second mirrored
          const copies = def.twin ? [-1, 1] : [0];
          const holder = new THREE.Group();
          const ax = Math.cos(lm.rotY || 0), az = -Math.sin(lm.rotY || 0);
          for (const side of copies) {
            const root = tpl.clone(true);
            root.rotation.y = rotY;
            const box = new THREE.Box3().setFromObject(root);
            const k = h / Math.max(1e-3, box.max.y - box.min.y);
            root.scale.set(side > 0 ? -k : k, k, k);
            box.setFromObject(root);
            const spread = side ? side * Math.max(0, lm.w / 2 - Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2) : 0;
            root.position.set(lm.x + ax * spread - (box.min.x + box.max.x) / 2, -box.min.y, lm.z + az * spread - (box.min.z + box.max.z) / 2);
            holder.add(root);
          }
          scene.add(holder);
          b.customMesh = holder;
          b.glbUrl = url;
          b.h = h;
          const node = typeof def.clone === 'string' ? holder.getObjectByName(def.clone) : null;
          if (node) animators.push({ update(dt) { if (!b.destroyed) node.rotation.z += dt * 0.12; } });
        });
        b.customMesh = new THREE.Object3D(); // AABB hit-test marker until placed
        continue;
      }
      if (def.chrome && !scene.environment) {
        // No env map off desktop HIGH: metal 1 would render black
        K.onTemplatesReady((sc, get) => {
          get(url)?.traverse((o) => {
            if (o.isMesh && o.material.metalness > 0.9) { o.material.metalness = 0.55; o.material.roughness = Math.max(0.25, o.material.roughness); }
          });
        });
      }
      if (def.exact) {
        // Hero model at exact map scale (uniform L.scale u/m, no fit or
        // stretch); phones draw its LOD1 twin only (def.phoneLod1)
        const sc = L.scale || 0.2;
        if (def.phoneLod1 && isMobile) b.lod1Only = true;
        if (def.far && !isMobile) {
          // Its column in the heroes' far atlas: merged with its neighbours beyond FAR_HERO_DIST
          b.farSlot = { u: (def.far[0] + 0.5) / CHICAGO_HEROES_FAR.cols, v0: def.far[1] / CHICAGO_HEROES_FAR.bands, vs: 1 / CHICAGO_HEROES_FAR.bands };
          if (!FIRST) K.setFarAtlas(CHI_BASE + CHICAGO_HEROES_FAR.file); // (nothing there is that far)
        }
        K.queueGLB({ url, h: def.trueHeightM * sc, building: b, maxW: 0, maxD: 0, rotY, landmark: true, atOrigin: !!def.atOrigin });
      } else if (def.front) {
        // Front block on the street edge (+Z side of the site), a separate
        // destructible landmark; the procedural rear fills the remainder
        const s = lm.h * def.maxH / def.trueHeightM;
        const fd = Math.min(lm.d * 0.6, (def.frontDepthM || 42) * s * 1.15); // its depth, front to back (approx.)
        const fx = Math.sin(rotY), fz = Math.cos(rotY); // front direction
        // Depth of the site along the front direction
        const siteDepth = Math.abs(fx * Math.cos(lm.rotY || 0) - fz * Math.sin(lm.rotY || 0)) > Math.SQRT1_2 ? lm.w : lm.d;
        const off = siteDepth / 2 - fd / 2;
        grid.remove(b);
        b.x = lm.x + fx * off; b.z = lm.z + fz * off;
        b.group.position.set(b.x, 0, b.z); b.group.updateMatrix();
        grid.add(b);
        const fw = siteDepth === lm.w ? lm.d : lm.w;
        K.queueGLB({ url, h: lm.h * def.maxH, building: b, maxW: Math.abs(fz) > Math.SQRT1_2 ? fw : fd, maxD: Math.abs(fz) > Math.SQRT1_2 ? fd : fw, rotY, landmark: true, stretch: 1.3 });
        // Rear: procedural massing behind it (def.rear builder, def.rearH x height)
        const rd = siteDepth - fd;
        const rh = lm.h * (def.rearH || 1);
        const rx = lm.x - fx * (fd / 2), rz = lm.z - fz * (fd / 2);
        const rw = Math.abs(fz) > Math.SQRT1_2 ? fw : rd, rdd = Math.abs(fz) > Math.SQRT1_2 ? rd : fw;
        const rb = new K.Building(rx, rz, rw, rdd, rh, { skipWindows: true });
        rb._skipBodyIM = true;
        rb.maxHp = rb.hp = Math.round(hp * 0.6);
        rb.landmarkId = lm.id + '_rear';
        rb.group.matrixAutoUpdate = false; rb.group.updateMatrix();
        scene.add(rb.group); buildings.push(rb); grid.add(rb);
        const rg = CHICAGO_REAR_GLBS[def.rearGLB];
        if (rg && rg.ready) {
          // rg.face: the rear model's own front direction (else it faces the front block)
          const rry = rg.face ? _faceRot(lm.rotY || 0, rg.face) : rotY;
          K.queueGLB(rg.uniform
            ? { url: CHI_BASE + rg.file, h: rh, building: rb, maxW: 0, maxD: 0, rotY: rry, landmark: true }
            : { url: CHI_BASE + rg.file, h: rh, building: rb, maxW: rw, maxD: rdd, rotY: rry, landmark: true, stretch: 1.3 });
        } else {
          const rear = LANDMARK_BUILDERS[def.rear || 'art_institute_rear'](rh, fw, rd, M);
          rear.position.set(rx, 0, rz);
          rear.rotation.y = rotY;
          rear.matrixAutoUpdate = false; rear.updateMatrix();
          rear.userData.procedural = true;
          scene.add(rear);
          rb.customMesh = rear;
          if (rg && rg.pending) rb.pendingGLB = rg.file;
        }
      } else if (def.fit === 'footprint') {
        // Model's plan is undersized for the site (AI proportions run tall):
        // fill the layout outline instead, height capped at maxH x layout
        K.queueGLB({ url, h: lm.h * (def.maxH || 1.6), building: b, maxW: aw, maxD: ad, rotY, landmark: true, stretch: def.stretch || 1.3 });
      } else {
        // Exact layout height: no footprint clamp (maxW/maxD 0)
        K.queueGLB({ url, h, building: b, maxW: 0, maxD: 0, rotY, landmark: true });
      }
      if (def.pair) {
        // The mirrored twin, turned to face the first across the plaza
        const b2 = new K.Building(lm.x, lm.z + def.pair, aw, ad, lm.h, { skipWindows: true });
        b2._skipBodyIM = true;
        b2.maxHp = hp; b2.hp = hp;
        b2.landmarkId = lm.id + '_twin';
        b2.group.matrixAutoUpdate = false; b2.group.updateMatrix();
        scene.add(b2.group); buildings.push(b2); grid.add(b2);
        K.queueGLB({ url, h, building: b2, maxW: 0, maxD: 0, rotY: rotY + Math.PI, landmark: true });
      }
      continue;
    }
    // Procedural massing: only a fallback (GLB not listed / not ready)
    const mesh = _builderFor(lm.id)(lm.h, lm.w, lm.d, M);
    mesh.userData.procedural = true;
    const pend = CHICAGO_LANDMARK_GLBS.find((g) => g.pending && (g.ids ? g.ids.includes(lm.id) : g.id === lm.id));
    if (pend) b.pendingGLB = pend.file;
    mesh.position.set(lm.x, 0, lm.z);
    mesh.rotation.y = PROC_FACE[lm.id] ? _faceRot(lm.rotY || 0, PROC_FACE[lm.id]) : (lm.rotY || 0);
    if (/theat/.test(lm.id)) addTheatreSign(b, lm, mesh.rotation.y);
    if (mesh.userData.spin) {
      const spin = mesh.userData.spin;
      animators.push({ update(dt) { if (!b.destroyed) spin.rotation.z += dt * 0.12; } });
    } else {
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    }
    scene.add(mesh);
    b.customMesh = mesh;
  }

  // ---- bascule bridges (destructible, like Tokyo's GLB bridges) ----
  // One template (22u span, 15u deck) instanced per material and scaled to
  // each bridge, so every bridge together costs one draw per material;
  // collapse() zeroes the bridge's slots like an instanced GLB building.
  // Phones keep the procedural bridges: one draw per material for all of them,
  // where the GLB costs 3 per 120u tile
  const bridgeGLB = glb && !lite ? _kit('bascule_bridge') : null;
  if (bridgeGLB) {
    // Instanced GLB bridges: fitted inside each bridge's footprint (uniform
    // scale), destructible like any instanced GLB building
    for (const br of L.bridges) {
      const c = Math.abs(Math.cos(br.rotY)), s = Math.abs(Math.sin(br.rotY));
      const aw = br.width * c + br.length * s, ad = br.width * s + br.length * c;
      const b = new K.Building(br.x, br.z, aw, ad, 3, { skipWindows: true });
      b._skipBodyIM = true;
      b.maxHp = b.hp = 120;
      b.isBridge = true; br.building = b;
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
      // The Michigan Ave crossing gets the hero DuSable model
      const hero = L.dusable && _kit('dusable_bridge') && Math.hypot(br.x - L.dusable[0], br.z - L.dusable[1]) < 15;
      // The GLB spans along local X; rotY here is the template-Z convention
      K.queueGLB({ url: hero ? _kit('dusable_bridge') : bridgeGLB, h: 50, building: b, maxW: aw, maxD: ad, rotY: br.rotY - Math.PI / 2, landmark: true, y0: 0 }); // (y0: its leaves' feet go under the street, bridges.js tipLeaves)
      br.url = hero ? _kit('dusable_bridge') : bridgeGLB;
    }
  } else if (L.bridges.length) {
    const L0 = 22, W0 = 15;
    const g = new Massing();
    g.box(M.bridgeGrey, W0, 0.6, L0, 0, 0.5, 0);
    g.box(M.deck, W0 - 3, 0.05, L0, 0, 1.1, 0);
    for (const sx of [-1, 1]) {
      // Through-truss sides (the bascule leaves) and the four tender houses
      g.box(M.bridgeRed, 0.4, 0.4, L0, sx * (W0 / 2 - 0.2), 2.6, 0);
      for (let k = 0; k <= 6; k++) g.box(M.bridgeRed, 0.3, 1.5, 0.3, sx * (W0 / 2 - 0.2), 1.1, -L0 / 2 + k * L0 / 6);
      for (const sz of [-1, 1]) {
        g.box(M.limestone, 2.6, 3.2, 2.6, sx * (W0 / 2 + 1.6), 0.5, sz * (L0 / 2 - 1.5));
        g.add(M.copper, new THREE.ConeGeometry(1.9, 1.2, 4), sx * (W0 / 2 + 1.6), 4.3, sz * (L0 / 2 - 1.5), Math.PI / 4);
      }
    }
    const tpl = g.build();
    const ims = tpl.children.map((m) => {
      const im = new THREE.InstancedMesh(m.geometry, m.material, L.bridges.length);
      im.castShadow = true; im.receiveShadow = true;
      return im;
    });
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    L.bridges.forEach((br, i) => {
      mtx.compose(new THREE.Vector3(br.x, sunk ? -1.09 : 0, br.z), q.setFromAxisAngle(up, br.rotY), new THREE.Vector3(br.width / W0, 1, br.length / L0));
      for (const im of ims) im.setMatrixAt(i, mtx);
      const c = Math.abs(Math.cos(br.rotY)), s = Math.abs(Math.sin(br.rotY));
      const b = new K.Building(br.x, br.z, br.width * c + br.length * s, br.width * s + br.length * c, 3, { skipWindows: true });
      b._skipBodyIM = true;
      b.maxHp = b.hp = 120;
      b.isBridge = true; br.building = b;
      b.customMesh = new THREE.Object3D(); // scene-less marker: hit-tested by its AABB
      b._glbSlots = ims.map((im) => ({ im, idx: i }));
      b.group.matrixAutoUpdate = false; b.group.updateMatrix();
      scene.add(b.group); buildings.push(b); grid.add(b);
    });
    for (const im of ims) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); }
  }

  if (boxes.length && REAL) {
    // Dark roof cap (tar / gravel) and a lighter parapet cornice band: two
    // InstancedMeshes for every box in the city
    const capIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.roofCap, boxes.length);
    const corIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.cornice, boxes.length);
    const dm = new THREE.Object3D();
    boxes.forEach((b, i) => {
      dm.position.set(b.x, b.h + 0.03, b.z); dm.scale.set(b.w * 0.94, 0.08, b.d * 0.94); dm.updateMatrix();
      capIM.setMatrixAt(i, dm.matrix);
      const band = Math.min(0.35, b.h * 0.06);
      dm.position.set(b.x, b.h - band / 2 + 0.05, b.z); dm.scale.set(b.w + 0.16, band, b.d + 0.16); dm.updateMatrix();
      corIM.setMatrixAt(i, dm.matrix);
      b._glbSlots = [{ im: capIM, idx: i }, { im: corIM, idx: i }];
    });
    for (const im of [capIM, corIM]) { im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  }

  // ---- Kaijupalooza! (Grant Park festival): buildings too, so before the bodies ----
  // Wrestling mode (opts.mode, from game.js): the ring takes Hutchinson Field,
  // so the stalls and stages standing there are left out, and the ring and
  // its ringside crowd go in after the festival (they share its crowdHit).
  const ring = opts.mode === 'wrestling';
  const festF = FEST && ring ? { ...FEST, items: FEST.items.filter((it) => !arenaDisplaces(it)) } : FEST;
  if (festF && L.aic) festF.railGap = [-40, -35.6, -40]; // (across the Metra line, at Jackson Drive)
  if (festF) buildFest(scene, festF, { K, buildings, grid, animators, world, lite, glb, addBatch, polygonGeom, M, isWater, bounds: B, S: L.scale || 0.2, ring });
  if (ring) buildArena(scene, world, { lite, glb, animators, grid, inside: CLOSED ? (x, z) => festInside(CLOSED, x, z) : null });

  // ---- Grant Park, from the survey: before the bodies too ----
  const parkCtx = { K, scene, world, M, lite, high: Q_HIGH, glb, winter, fest: !!FEST, ring: ringPoly, buildings, grid, animators, addBatch, polygonGeom, ribbon, quadAlong, geom: _geom, Massing, pointInPoly, decal,
    makeParkTree, TREE, ice: winter ? iceMat() : null, festItems: festF ? festF.items : [], names: new Map(L.landmarks.map((lm) => [lm.id, lm.name])),
    clear: { fest: onFest, tree: (x, z) => !noTree.some((poly) => pointInPoly(x, z, poly)) && !onRoad(x, z, 0.3) && !inBuilding(x, z) } };
  parkCtx.cuts = cuts; parkCtx.lines = [...(GP?.rails || []), ...(L.aic?.rails || [])]; parkCtx.beds = [...(L.aic?.ground.ballast || []), ...(GP?.ground.ballast || [])].map((p) => p[0]); parkCtx.sink = sink;
  parkCtx.whole = lite && REAL ? new OneMesh(campusStone()) : null; // (phones: the museums' and the yacht club's buildings, one mesh)
  parkCtx.minor = !lite && REAL ? new OneMesh(campusStone()) : null; // (elsewhere: the sheds, kiosks and boats of the lakefront, one mesh)
  if (GP) buildGrantPark({ ...parkCtx, J: GP, small: (trod) => layMedians(trod, parkCtx, lanes) });
  if (REAL && L.campus) buildMuseumCampus({ ...parkCtx, J: L.campus });
  if (REAL && L.aic) buildArtInstitute({ ...parkCtx, J: L.aic });
  if (REAL && !FIRST) buildYachtClub(parkCtx);
  if (REAL && L.pier) buildNavyPier({ ...parkCtx, J: L.pier });
  if (REAL && GP) { buildParkLandmarks({ ...parkCtx, statues: L.statues }); buildMetraLine(parkCtx, carNet); buildLoopLandmarks(parkCtx, { thompson: L.landmarks.find((lm) => lm.id === 'thompson_center') }); }
  parkCtx.whole?.build(scene); parkCtx.minor?.build(scene);

  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const windowPulse = K.buildGlobalWindows(scene, CHI_WINDOWS);
  if (windowPulse) animators.push(windowPulse);

  // ---- the L: elevated tracks on steel bents, plus trains ----
  // Procedural deck, girders, rails and columns sized from each line's width,
  // or the l_track_segment GLB tiled along the lines once its template is
  // parsed (flush hook; the procedural deck is the fallback if it failed).
  const railPts = (r) => (r.closed ? [...r.points, r.points[0]] : r.points);
  const proceduralRail = () => {
    const cols = [];
    for (const r of L.rail) {
      const pts = railPts(r);
      const H = r.height, hw = r.width / 2;
      addBatch(ribbon(pts, -hw, hw, H, 0.1), M.deck, true).castShadow = true;
      // Girder sides, then two tracks
      for (const s of [-1, 1]) addBatch(ribbon(pts, s * hw - 0.06, s * hw + 0.06, H + 0.25 * r.width / 6.4 + 0.05), M.bridgeGrey, false);
      for (const o of [-0.36, -0.14, 0.14, 0.36]) addBatch(ribbon(pts, o * r.width - 0.04, o * r.width + 0.04, H + 0.06, 1), M.railSteel, false);
      // Bents: a column at each kerb every `step` u along the line
      const step = Math.max(3, r.width * 2.2);
      let carry = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 1e-3) continue;
        const dx = (bx - ax) / l, dz = (bz - az) / l;
        let t = carry;
        for (; t < l; t += step) {
          const x = ax + dx * t, z = az + dz * t;
          if (isWater(x, z)) continue;
          for (const s of [-1, 1]) cols.push([x - dz * hw * 0.9 * s, z + dx * hw * 0.9 * s, H]);
        }
        carry = t - l;
      }
    }
    if (cols.length) {
      const cw = Math.max(0.18, (L.rail[0]?.width || 6.4) * 0.08);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(cw, 1, cw), M.bridgeGrey, cols.length);
      const dm = new THREE.Object3D();
      cols.forEach(([x, z, h], i) => { dm.position.set(x, h / 2, z); dm.scale.set(1, h, 1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); });
      im.receiveShadow = true;
      im.computeBoundingSphere();
      scene.add(im);
    }
  };
  const tiledRail = (tpl, curveTpl, stationTpl) => {
    // Straight runs tile the 40 m segment (stretched to divide each run
    // exactly); ~90-degree corners get the curve piece, with the straights
    // trimmed back by its radius. Map scale in plan, stretched in height so
    // the rail top sits at the (raised) line height.
    const def = CHICAGO_KIT_GLBS.l_track_segment;
    const S = L.scale || 0.2;
    tpl.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tpl);
    const size = box.getSize(new THREE.Vector3());
    const rawLen = size.x;
    const R = (CHICAGO_KIT_GLBS.l_track_curve?.radius || 30) * S;
    const tiles = [], curves = [];
    for (const r of L.rail) {
      const pts = railPts(r);
      const sy = r.height / size.y;
      const n = pts.length;
      const dir = (k) => {
        const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) || 1;
        return [(pts[k + 1][0] - pts[k][0]) / l, (pts[k + 1][1] - pts[k][1]) / l, l];
      };
      const trimA = new Float32Array(n), trimB = new Float32Array(n); // per segment start/end
      if (curveTpl) {
        for (let k = 1; k + 1 < n; k++) {
          const d1 = dir(k - 1), d2 = dir(k);
          const dot = d1[0] * d2[0] + d1[1] * d2[1];
          if (Math.abs(dot) > 0.35 || d1[2] - trimA[k - 1] < R + 1 || d2[2] < R + 1) continue;
          trimB[k - 1] = R; trimA[k] = R;
          const P = pts[k];
          const left = d1[0] * d2[1] - d1[1] * d2[0] < 0;
          // A right turn is the left-turn piece run backwards from the exit
          curves.push(left
            ? { x: P[0] - d1[0] * R, z: P[1] - d1[1] * R, ry: Math.atan2(-d1[1], d1[0]), sy }
            : { x: P[0] + d2[0] * R, z: P[1] + d2[1] * R, ry: Math.atan2(d2[1], -d2[0]), sy });
        }
      }
      for (let k = 0; k + 1 < n; k++) {
        const [dx, dz, l0] = dir(k);
        const l = l0 - trimA[k] - trimB[k];
        if (l < 0.2) continue;
        const cnt = Math.max(1, Math.round(l / (def.len * S)));
        const ry = Math.atan2(-dz, dx); // local X -> segment direction
        for (let q = 0; q < cnt; q++) {
          const t = trimA[k] + (q + 0.5) * l / cnt;
          tiles.push({ x: pts[k][0] + dx * t, z: pts[k][1] + dz * t, ry, sl: l / cnt / rawLen, sy });
        }
      }
    }
    // Stations replace the straight tiles they cover (120 m of deck)
    const stHalf = (CHICAGO_KIT_GLBS.l_station.len * S) / 2;
    const covered = (t) => stationTpl && L.stations.some((st) => Math.hypot(t.x - st.x, t.z - st.z) < stHalf - 1);
    placeStatic(scene, tpl, true, tiles.filter((t) => !covered(t)), (t) => new THREE.Vector3(t.sl, t.sy, S));
    // The curve piece is authored from its own origin (not recentred)
    if (curveTpl && curves.length) placeStatic(scene, curveTpl, false, curves, (t) => new THREE.Vector3(S, t.sy, S));
    if (stationTpl) {
      const sy = (L.rail[0]?.height || 3.2) / size.y;
      placeStatic(scene, stationTpl, true, L.stations.map((st) => ({ x: st.x, z: st.z, ry: st.rotY, sy })), (t) => new THREE.Vector3(S, t.sy, S));
    }
    instance();
  };
  const trackGLB = glb ? _kit('l_track_segment') : null;
  const curveGLB = glb ? _kit('l_track_curve') : null;
  const trainGLB = glb ? _kit('l_train') : null;
  const stationGLB = glb ? _kit('l_station') : null;
  if (trackGLB) {
    K.onTemplatesReady((sc, get) => {
      const tpl = get(trackGLB);
      if (tpl) tiledRail(tpl, curveGLB ? get(curveGLB) : null, stationGLB ? get(stationGLB) : null);
      else { proceduralRail(); K.mergeStaticMeshes(scene); }
    });
  } else {
    proceduralRail();
  }
  {
    // Trains on the longest lines (two on phones): the l_train GLB once its
    // template is parsed, else procedural cars right away
    const lines = [];
    for (const r of L.rail) {
      const pts = railPts(r);
      const len = pts.reduce((a, p, k) => (k ? a + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0);
      if (len > 60 && lines.length < (lite ? 2 : 5)) lines.push([pts, r]);
    }
    const startTrains = (car) => {
      for (const [pts, r] of lines) animators.push(makeTrain(scene, world, pts, r.height + 0.05, M, r.width, car));
    };
    if (trainGLB) {
      K.onTemplatesReady((sc, get) => {
        const tpl = get(trainGLB);
        if (!tpl) { startTrains(null); return; }
        // Car runs along glTF X, base at rail top: turn X onto the travel
        // direction (+Z in the fleet's local frame), map scale
        const S = L.scale || 0.2;
        tpl.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(tpl);
        const fix = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), new THREE.Vector3(S, S, S))
          .multiply(new THREE.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2));
        const parts = [];
        tpl.traverse((o) => { if (o.isMesh) parts.push({ geom: o.geometry, mat: o.material, m: new THREE.Matrix4().multiplyMatrices(fix, o.matrixWorld) }); });
        startTrains({ parts, len: 14.9 * S, lane: 2.0 * S });
      });
    } else {
      startTrains(null);
    }
    // Stations: platform slabs with a canopy either side of the deck
    if (L.stations.length && !stationGLB) {
      const sw = L.rail[0]?.width || 6.4, H = L.rail[0]?.height || 5.5;
      const g = new Massing();
      g.box(M.concrete, sw * 0.35, 0.12, 1, sw * 0.68, H - 0.05, 0);
      g.box(M.concrete, sw * 0.35, 0.12, 1, -sw * 0.68, H - 0.05, 0);
      g.box(M.copper, sw * 0.45, 0.06, 1, sw * 0.68, H + sw * 0.45, 0);
      g.box(M.copper, sw * 0.45, 0.06, 1, -sw * 0.68, H + sw * 0.45, 0);
      const tpl = g.build(false);
      const ims = tpl.children.map((m) => new THREE.InstancedMesh(m.geometry, m.material, L.stations.length));
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      L.stations.forEach((st, i) => {
        // Station length runs along local X (layout convention): template's Z axis
        mtx.compose(new THREE.Vector3(st.x, 0, st.z), q.setFromAxisAngle(up, st.rotY + Math.PI / 2), new THREE.Vector3(1, 1, st.length));
        for (const im of ims) im.setMatrixAt(i, mtx);
      });
      for (const im of ims) { im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
    }
  }

  // ---- street dressing: lamps, signals, trees, shelters, carts ----
  {
    // High noon: the lamp globes and shelter light boxes are off (their
    // full emissive palettes bloomed into white halos in daylight)
    for (const n of ['chi_streetlamp', 'chi_bus_shelter']) {
      K.propScene(n)?.traverse((o) => { if (o.isMesh && o.material.emissiveMap) o.material.emissiveIntensity = 0.08; });
    }
    // Washington-style acorn lamp GLB, else the Tokyo kit lamp, else procedural
    const lampName = K.hasProp('chi_streetlamp') ? 'chi_streetlamp' : 'street_lamp';
    const hasLamp = K.hasProp(lampName);
    // Lamps along the wider streets only (each GLB lamp is ~1k tris)
    const lampEvery = REAL ? (lite ? 40 : 18) : lite ? 56 : 34;
    const lampMinW = REAL ? MAJOR_W : 0;
    let n = 0;
    for (const e of net.edges) {
      const w = e.laneOff * 4;
      if (w < lampMinW) continue;
      for (let t = Math.min(6, e.len / 2); t < e.len - 3; t += lampEvery) {
        // in the 0.6u strip: one side, then the other; where that side is another street's lanes, the one across from it
        let s = (n++ % 2) ? 1 : -1, off = s * (w / 2 + (REAL ? 0.25 : SIDEWALK_W * 0.25));
        const at = (o) => [net.nodes[e.a].x + e.dx * t - e.dz * o, net.nodes[e.a].z + e.dz * t + e.dx * o];
        if (streets.on(...at(off))) { s = -s; off = -off; }
        const [x, z] = at(off);
        if (isWater(x, z) || onFest(x, z) || streets.on(x, z)) continue;
        const lamp = hasLamp ? K.cloneProp(lampName, REAL ? 2 : 5.6) : makeChiLamp();
        if (!hasLamp) lamp.scale.setScalar(PS);
        lamp.position.set(x, 0, z);
        lamp.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
        lamp.matrixAutoUpdate = false; lamp.updateMatrix();
        lamp.userData.instance = true;
        scene.add(lamp);
        // Sidewalk trees on the other side, sparser
        if (!lite && Math.random() < 0.45) {
          const tx = net.nodes[e.a].x + e.dx * (t + lampEvery / 2) + e.dz * off, tz = net.nodes[e.a].z + e.dz * (t + lampEvery / 2) - e.dx * off;
          if (t + lampEvery / 2 < e.len - 6 && !isWater(tx, tz) && !onFest(tx, tz) && !streets.on(tx, tz)) scene.add(makeParkTree(tx, tz, (0.62 + Math.random() * 0.28) * TREE, winter));
        }
      }
    }
    // Traffic signals (signals.js): a mast for each way in, at the junctions that have lights in the survey
    if (K.hasProp('chi_traffic_signal')) {
      const list = signalJunctions(net, L.signals || [], { minHalf: 1.2 });
      if (carNet === net) driveBy(net, list); else driveBy(carNet, signalJunctions(carNet, L.signals || [], { minHalf: 1.2 }));
      const stand = new Map(); // (the walls as they were built: a landmark's outline on the map runs out over the pavement)
      for (const b of buildings) for (let i = Math.floor((b.x - b.w / 2) / 16); i <= Math.floor((b.x + b.w / 2) / 16); i++) for (let k = Math.floor((b.z - b.d / 2) / 16); k <= Math.floor((b.z + b.d / 2) / 16); k++) {
        const c = i * 4096 + k, l = stand.get(c); if (l) l.push(b); else stand.set(c, [b]);
      }
      const walls = (x, z) => (stand.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || []).some((b) => {
        const o = b.obb, dx = x - b.x, dz = z - b.z;
        return o ? Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd : Math.abs(dx) < b.w / 2 && Math.abs(dz) < b.d / 2;
      });
      const flip = new Map(), masts = []; // (LOD0 geometry -> its mirror image, with the coarse one's)
      const mirror = (g) => { let m = flip.get(g); if (!m) { flip.set(g, m = mirrored(g)); const far = K.lod1Of(g); if (far) K.registerLod1(m, mirrored(far)); } return m; };
      for (const j of list) {
        if (lite && !j.ways.some((w) => w.half * 2 >= lampMinW)) continue; // (phones: the avenues' only, two masts each)
        let k = 0;
        for (const w of j.ways) {
          if (lite && ++k > 2) break;
          const m = mastFor(net, j, w, (x, z, pad) => streets.on(x, z, pad), (x, z) => !isWater(x, z) && !onFest(x, z) && !walls(x, z) && !(REAL && x > -53 && x < -30 && z > -3 && z < 14) /* (Congress Plaza: no lights stand in it) */ && !(ringPoly && pointInPoly(x, z, ringPoly)) && !masts.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5));
          if (!m) continue;
          masts.push({ ...m, dx: w.dx, dz: w.dz });
          const sig = K.cloneProp('chi_traffic_signal', REAL ? 1.7 : 6.4);
          if (m.mirror) sig.traverse((o) => { if (o.isMesh) { o.geometry = mirror(o.geometry); o.position.x *= -1; o.updateMatrix(); } });
          sig.position.set(m.x, 0, m.z);
          sig.rotation.y = m.ry;
          sig.matrixAutoUpdate = false; sig.updateMatrix();
          sig.userData.instance = true; sig.userData.instanceLight = true; // (the light model alone: the heads and lenses are the same)
          scene.add(sig);
        }
      }
      if (world) world.trafficSignals = { junctions: list, masts };
      animators.push({ update(dt, time) { if (carNet.signals) carNet.signals.time = time; } });
      // One city-wide cycle on the shared lens materials: green 7 s, amber 2 s, red 7 s
      const lens = {};
      K.propScene('chi_traffic_signal')?.traverse((o) => {
        if (o.isMesh && /lens_(red|yellow|green)/.test(o.material.name)) lens[o.material.name.match(/lens_(\w+)/)[1]] = o.material;
      });
      const col = { red: 0xff2a1a, yellow: 0xffaa22, green: 0x33ff88 };
      for (const [k, m] of Object.entries(lens)) m.emissive.setHex(col[k]);
      if (Object.keys(lens).length) {
        let lit = '';
        animators.push({
          update(dt, time) {
            const on = lightAt(time, false);
            if (on === lit) return;
            lit = on;
            for (const [k, m] of Object.entries(lens)) m.emissiveIntensity = k === on ? 1.6 : 0.04;
          },
        });
      } else {
        // Merged signal (one material, ~4x fewer draws): its emissive map is a
        // lens MASK (R red, G green, B amber lens faces, black elsewhere); a
        // shader hook turns it into the lit lens colour per a 3-float uniform
        // driven by the same city-wide cycle
        let pal = null;
        K.propScene('chi_traffic_signal')?.traverse((o) => { if (o.isMesh && o.material.emissiveMap && /traffic_signal/.test(o.material.name)) pal = o.material; });
        if (pal) {
          const uLens = { value: new THREE.Vector3(0, 0, 0) }, uCross = { value: new THREE.Vector3(0, 0, 0) }; // red, amber, green: for traffic along z, and along x
          pal.emissive.setRGB(1, 1, 1); pal.emissiveIntensity = 1.6;
          pal.onBeforeCompile = (sh) => {
            sh.uniforms.uLens = uLens; sh.uniforms.uCross = uCross;
            // (which of the two a mast shows: the way its lenses, the model's +Z, look)
            sh.vertexShader = 'uniform vec3 uLens;\nuniform vec3 uCross;\nflat varying vec3 vLens;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
              vec3 lookTo = vec3( 0.0, 0.0, 1.0 );
              #ifdef USE_INSTANCING
                lookTo = mat3( instanceMatrix ) * lookTo;
              #endif
              lookTo = mat3( modelMatrix ) * lookTo;
              vLens = abs( lookTo.x ) > abs( lookTo.z ) ? uCross : uLens;`);
            // Off lenses: base colour x0.25 so they read unlit, not half-lit
            sh.fragmentShader = 'flat varying vec3 vLens;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
            #ifdef USE_EMISSIVEMAP
              vec3 lensOff = texture2D( emissiveMap, vEmissiveMapUv ).rbg * ( 1.0 - step( 0.5, vLens ) );
              diffuseColor.rgb *= 1.0 - 0.75 * clamp( lensOff.x + lensOff.y + lensOff.z, 0.0, 1.0 );
            #endif`).replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
              vec4 lensMask = texture2D( emissiveMap, vEmissiveMapUv );
              totalEmissiveRadiance *= vec3( 1.0, 0.024, 0.01 ) * lensMask.r * vLens.x + vec3( 1.0, 0.4, 0.016 ) * lensMask.b * vLens.y + vec3( 0.02, 0.62, 0.16 ) * lensMask.g * vLens.z;
            #endif`);
          };
          pal.customProgramCacheKey = () => 'chi-signal-lens-2';
          pal.needsUpdate = true;
          animators.push({
            update(dt, time) {
              for (const [u, across] of [[uLens, false], [uCross, true]]) { const c = lightAt(time, across); u.value.set(c === 'red' ? 1 : 0.025, c === 'yellow' ? 1 : 0.025, c === 'green' ? 1 : 0.025); }
            },
          });
        }
      }
    }
    // Parked cars along the kerbs (parkedCars.js; the surface lots have theirs) (a title match draws its crowd: fewer cars far from the ring)
    if (REAL && glb) parkCars({ K, scene, rng: Math.random, net, roads, inside: pointInPoly, lite, majorW: lampMinW, blocked: (x, z) => (!!ringPoly && Math.hypot(x, z) > 260 && Math.random() < 0.4) || isWater(x, z) || onFest(x, z) || onLandmark(x, z) || (!!(winter ? CLOSED : festF) && festInside(winter ? CLOSED : festF, x, z)) });
    // Bus shelters and hot-dog carts on arterial sidewalks
    const art = net.edges.filter((e) => e.laneOff * 4 >= (REAL ? MAJOR_W : 11) && e.len > (REAL ? 15 : 30));
    const shelterN = lite ? 8 : 18, cartN = lite ? 6 : 14;
    for (let i = 0; i < shelterN + cartN && art.length; i++) {
      const e = art[Math.floor(Math.random() * art.length)];
      const w = e.laneOff * 4;
      const t = e.len * (0.2 + Math.random() * 0.6);
      const s = Math.random() < 0.5 ? 1 : -1;
      const off = s * (w / 2 + (REAL ? 0.3 : SIDEWALK_W * 0.55)); // shelters and carts at the kerb
      const x = net.nodes[e.a].x + e.dx * t - e.dz * off, z = net.nodes[e.a].z + e.dz * t + e.dx * off;
      if (isWater(x, z) || onFest(x, z) || streets.on(x, z)) continue;
      const shelter = i < shelterN;
      const glbName = shelter ? 'chi_bus_shelter' : 'chi_hot_dog_cart';
      // 2.6 m shelter, 2.2 m cart
      const p = K.hasProp(glbName) ? K.cloneProp(glbName, (shelter ? 2.6 : 2.2) * (REAL ? 0.34 : 1)) : (shelter ? makeBusShelter() : makeHotDogCart());
      if (!K.hasProp(glbName)) p.scale.setScalar(PS);
      p.position.set(x, 0, z);
      // Face the street
      p.rotation.y = Math.atan2(e.dx, e.dz) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
      p.matrixAutoUpdate = false; p.updateMatrix();
      p.userData.instance = true;
      scene.add(p);
    }
  }

  // ---- boats: tour boats cruising the river, sailboats on the lake ----
  // (winter: laid up, and the river is ice)
  const boatGLBs = glb ? ['tour_boat', 'water_taxi'].filter((k) => _kit(k)) : [];
  if (winter) { /* none */ } else if (boatGLBs.length) {
    // Tour boats and water taxis from the GLBs once parsed (procedural if not)
    K.onTemplatesReady((sc, get) => {
      const BOAT_UPM = 0.3; // a 25 m tour boat ~7.5u on the ~13u river
      const kinds = boatGLBs.map((k) => {
        const tpl = get(_kit(k));
        if (!tpl) return null;
        tpl.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(tpl);
        const fix = new THREE.Matrix4().makeScale(BOAT_UPM, BOAT_UPM, BOAT_UPM)
          .multiply(new THREE.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y - CHICAGO_KIT_GLBS[k].sinkM, -(b.min.z + b.max.z) / 2));
        const parts = [];
        tpl.traverse((o) => { if (o.isMesh) parts.push({ geom: o.geometry, mat: o.material, m: new THREE.Matrix4().multiplyMatrices(fix, o.matrixWorld) }); });
        return parts;
      }).filter(Boolean);
      for (const r of rivers) {
        const n = lite ? 2 : 4;
        if (!kinds.length) { animators.push(makeRiverBoats(scene, r, n, PS, null, 0, world, waterSplash, RIVER)); continue; }
        kinds.forEach((parts, ki) => animators.push(makeRiverBoats(scene, r, Math.max(1, Math.round(n / kinds.length)), PS, parts, ki * 0.37, world, waterSplash, RIVER)));
      }
    });
  } else {
    for (const r of rivers) animators.push(makeRiverBoats(scene, r, lite ? 2 : 4, PS, null, 0, world, waterSplash, RIVER));
  }
  const sailGLB = glb ? _kit('sailboat_moored') : null;
  const moorings = [];
  // Real harbours: Monroe's mooring field and DuSable's slips (instanced,
  // smashable); the random scatter below is the fallback without that data
  const harbor = !!(sailGLB && L.mill?.harbors) && !winter;
  if (harbor) buildHarbor(L.campus ? { ...L.mill.harbors, burnham: { docks: L.campus.docks.map((points) => ({ points })), slipFingers: L.campus.fingers.map((points) => ({ points })) } } : L.mill.harbors, { club: ring ? null : CLUB_BOATS, K, world, scene, lite, spawn: L.spawn, animators, splash: waterSplash, kit: { sail: sailGLB, extra: ['boat_cruiser_sail', 'boat_motor_yacht', 'boat_center_console'].filter((k) => _kit(k)).map((k) => [k, _kit(k), CHICAGO_KIT_GLBS[k].len, CHICAGO_KIT_GLBS[k].sinkM]) }, S: L.scale || 0.2 });
  if (lakes.length && !harbor && !winter) {
    for (let i = 0; i < (lite ? 5 : 12) * (sailGLB ? 2 : 1); i++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = B.minX + Math.random() * (B.maxX - B.minX), z = B.minZ + Math.random() * (B.maxZ - B.minZ);
        // Open water at least 8u from any shore
        if (!isWater(x, z) || !isWater(x + 8, z) || !isWater(x - 8, z) || !isWater(x, z + 8) || !isWater(x, z - 8)) continue;
        if (!lakes.some((w) => pointInPoly(x, z, w.polygon))) continue;
        if (Math.hypot(x - L.spawn.x, z - L.spawn.z) < 20) continue; // the kaiju wades in here
        if (sailGLB) { moorings.push({ x, z, ry: Math.random() * Math.PI * 2 }); break; }
        // Moored: static, folded into the prop InstancedMeshes
        const bt = makeBoat(false);
        bt.scale.setScalar(PS);
        bt.position.set(x, 0.1, z);
        bt.rotation.y = Math.random() * Math.PI * 2;
        bt.matrixAutoUpdate = false; bt.updateMatrix();
        bt.userData.instance = true;
        scene.add(bt);
        break;
      }
    }
  }

  // ---- GLB street furniture and moored sailboats (placed once parsed) ----
  {
    // (by the people who use it, not at the map's 0.2 u/m: scale.js)
    const FURNITURE_UPM = REAL ? 0.34 : 1.2;
    const S = L.scale || 0.2;
    const spots = { planter_bollard: [], newspaper_box_cluster: [], lakefront_trail_bench: [], bike_share_rack: [] };
    // Bike-share docks along major-street kerbs, the ones near L stations
    // first: row along the kerb (+X along the street), bikes (+Z) facing it
    {
      const cap = lite ? 10 : 30;
      const major = net.edges.filter((e) => e.laneOff * 4 >= (REAL ? MAJOR_W : 0) && e.len > 14);
      const mid = (e) => [net.nodes[e.a].x + e.dx * e.len / 2, net.nodes[e.a].z + e.dz * e.len / 2];
      const nearSt = (e) => { const [x, z] = mid(e); return L.stations.some((st) => Math.hypot(st.x - x, st.z - z) < 30); };
      const order = [...major.filter(nearSt), ...major.filter((e) => !nearSt(e)).sort(() => Math.random() - 0.5)];
      const used = [];
      for (const e of order) {
        if (spots.bike_share_rack.length >= cap) break;
        const [mx, mz] = mid(e);
        if (used.some(([x, z]) => Math.abs(x - mx) < 40 && Math.abs(z - mz) < 40)) continue;
        const side = Math.random() < 0.5 ? 1 : -1;
        const off = side * (e.laneOff * 2 + (REAL ? 0.35 : SIDEWALK_W * 0.55));
        const x = mx - e.dz * off, z = mz + e.dx * off;
        if (isWater(x, z) || onLandmark(x, z) || streets.on(x, z) || streets.on(x + e.dx * 2, z + e.dz * 2) || streets.on(x - e.dx * 2, z - e.dz * 2)) continue;
        used.push([mx, mz]);
        // Local X along the street; +Z (sin r, cos r) points back toward the road
        const ry = Math.atan2(-e.dz, e.dx) + (side > 0 ? Math.PI : 0);
        spots.bike_share_rack.push({ x, z, ry });
      }
    }
    // Planters in pairs and newspaper boxes on major-street corners
    let corner = 0;
    for (const node of net.nodes) {
      if (node.edges.length < 4) continue;
      const e = net.edges[node.edges[0]];
      const w = e.laneOff * 4;
      if (w < (REAL ? MAJOR_W : 0)) continue;
      corner++;
      const co = w / 2 + (REAL ? 0.35 : SIDEWALK_W * 0.5);
      const ry = Math.atan2(e.dx, e.dz);
      if (corner % 2 === 0 && spots.planter_bollard.length < (lite ? 40 : 120)) {
        for (const sgn of [-1, 1]) {
          spots.planter_bollard.push({ x: node.x + (-e.dx * sgn - e.dz) * co, z: node.z + (-e.dz * sgn + e.dx) * co, ry: 0 });
        }
      }
      if (corner % 3 === 1 && spots.newspaper_box_cluster.length < (lite ? 15 : 45)) {
        const nk = REAL ? 1 : 1.4; // real scale: on the corner, not inside the corner building
        spots.newspaper_box_cluster.push({ x: node.x + (e.dx + e.dz) * co * nk, z: node.z + (e.dz - e.dx) * co * nk, ry: ry + Math.PI / 2 });
      }
    }
    // Lakefront Trail benches: every ~25u along the shore, on the land side, facing the water
    for (const w of lakes) {
      const ring = w.polygon;
      let carry = 0;
      for (let i = 0; i < ring.length && spots.lakefront_trail_bench.length < (lite ? 20 : 60); i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-3) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        let t = carry;
        for (; t < l; t += 25) {
          const x = a[0] + dx * t, z = a[1] + dz * t;
          // Land side: the normal whose end is dry
          const side = !isWater(x - dz * 3, z + dx * 3) ? 1 : !isWater(x + dz * 3, z - dx * 3) ? -1 : 0;
          if (!side || [5, 7.5].some((q) => isWater(x - dz * q * side, z + dx * q * side))) continue; // (nor out on a breakwater, water on both sides of it)
          // beside the trail, not in the middle of it (some of its length is a line on the map, some a long thin plaza)
          const clear = (q) => !L.paths.some((p) => distToPolyline(x - dz * q * side, z + dx * q * side, p.points) < Math.max(0.3, p.width / 2) + 0.3);
          const paved = (q) => L.parks.some((p) => p.kind === 'plaza' && pointInPoly(x - dz * q * side, z + dx * q * side, p.polygon));
          const at = [2.2, 2.9, 3.6, 4.3, 5, 5.7, 6.4], off = at.find((q) => clear(q) && !paved(q - 0.35) && !paved(q + 0.35)) || at.find(clear);
          if (!off) continue;
          const px = x - dz * off * side, pz = z + dx * off * side;
          if (px < B.minX || px > B.maxX || pz < B.minZ || pz > B.maxZ) continue;
          // Seat side (+Z) toward the water: (sin r, cos r) = -normal
          spots.lakefront_trail_bench.push({ x: px, z: pz, ry: Math.atan2(dz * side, -dx * side) });
        }
        carry = t - l;
      }
    }
    spots.planter_bollard.push(...lotPlanters);
    for (const k of Object.keys(spots)) spots[k] = spots[k].filter((p) => !onFest(p.x, p.z) && !streets.on(p.x, p.z));
    // Phones: planters only (each kind costs a draw per 120u tile it reaches)
    const kinds = Object.keys(spots).filter((k) => glb && _kit(k) && spots[k].length && !(lite && CHICAGO_KIT_GLBS[k].desktopOnly));
    if (kinds.length || (sailGLB && moorings.length)) {
      K.onTemplatesReady((sc, get) => {
        for (const k of kinds) {
          const tpl = get(_kit(k));
          if (tpl && CHICAGO_KIT_GLBS[k].halfM) _narrow(tpl, CHICAGO_KIT_GLBS[k].halfM);
          if (tpl) placeStatic(scene, tpl, true, spots[k], () => new THREE.Vector3(FURNITURE_UPM, FURNITURE_UPM, FURNITURE_UPM));
        }
        const boat = sailGLB && get(sailGLB);
        // Hull bottom at y = 0: sunk ~0.6 m below the lake surface (0.2)
        if (boat) placeStatic(scene, boat, true, moorings, () => new THREE.Vector3(S * 1.5, S * 1.5, S * 1.5), 0.2 - 0.6 * S * 1.5);
        instance();
      });
    }
  }

  // ---- Soldier Field site (cartographer's site_dressing.json, OSM polygons) ----
  // Drawn over the layout parks, under the road layer: lawns, gardens,
  // plazas (the North Plaza is the North Garage roof), surface parking with
  // stall rows of parked cars, footpaths and the memorial fountain. The
  // underground garage and the Waldron multi-storey deck (a GLB building)
  // get no surface.
  if (REAL && L.sfSite) {
    const S = L.sfSite;
    const flat = (polys, y, mat, uvTile) => {
      for (const poly of polys) {
        if (poly.length < 3) continue;
        addBatch(polygonGeom(poly, y, 1 / uvTile), mat);
      }
    };
    // Layered by depth offset as well as height: lawn < garden < plaza /
    // lots < paths < water (the North Plaza lawn, paving and garage roof
    // striped where they overlapped at nearly the same y). A lawn mostly
    // under paving is dropped.
    const paved = [S.northPlaza, ...S.plazas].filter(Boolean);
    const lots = S.parking.filter((p) => p.surface);
    const covered = (poly) => {
      let n = 0, hit = 0;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const x = x0 + (i + 0.5) * (x1 - x0) / 8, z = z0 + (j + 0.5) * (z1 - z0) / 8;
        if (!pointInPoly(x, z, poly)) continue;
        n++;
        if (paved.some((q) => pointInPoly(x, z, q)) || lots.some((q) => pointInPoly(x, z, q.polygon))) hit++;
      }
      return n > 0 && hit / n > 0.5;
    };
    for (const poly of S.lawns) if (poly.length >= 3 && !covered(poly)) addBatch(polygonGeom(poly, 0.031, 1 / 14, holesIn(poly)), decal(M.lawn, 1));
    flat(S.gardens, 0.032, decal(M.grass, 2), 14);
    flat(paved, 0.033, decal(swMat, 3), SW_TILE);
    flat(lots.map((p) => p.polygon), 0.034, decal(roadMat, 3), ASPHALT_TILE);
    for (const q of S.paths) addBatch(ribbon(q.points, -Math.max(0.3, q.width / 2), Math.max(0.3, q.width / 2), 0.036), decal(M.path, 4));
    flat(S.water, 0.04, decal(M.water, 5), 14);
    for (const p of lots) parkLot(p.polygon);
  }

  // ---- distant backdrop: neighbourhoods west/north/south (nothing over the lake) ----
  // Beyond the play bounds, 470-730u out. One merged, UNLIT mesh: towers
  // with setbacks and crowns, mid-rise slabs and low blocks, each with a
  // tint (limestone, brick, glass, granite) times a baked sun shade per
  // face, over a small procedural facade texture (floor bands, window
  // rows, mullions) mapped in world units so it doesn't stretch. At this
  // range the window grid mip-filters to a tone; what reads is the floor
  // banding, light/shade sides, colour variety and the stepped massing,
  // under the scene fog. MeshBasicMaterial adds no lit shader program (the
  // old flat-grey instanced boxes were a lit MeshStandard variant).
  // Massing is at the map's real scale (0.2 u/m): towers 8-16u wide (40-80 m),
  // nothing over ~85u (Willis is 88u).
  {
    const N = lite ? 90 : 220;
    const cx = (B.minX + B.maxX) / 2, cz = (B.minZ + B.maxZ) / 2;
    const BAY = 6, STOREYS = 8; // world units per facade-texture repeat (u, v)
    // Sun direction baked into the face shading (the noon look's sunOffset)
    const L = new THREE.Vector3(6, 140, 50).normalize();
    const TINTS = [0xc9c1b2, 0xb7b0a6, 0xd6d4ce, 0x8f6656, 0x7e93a6, 0x5f6c78, 0x75706c, 0xa9a297];
    const pos = [], uv = [], col = [], idx = [];
    const c = new THREE.Color(), cTop = new THREE.Color(), SNOWY = new THREE.Color(1.0, 1.06, 1.16);
    const n = new THREE.Vector3();
    // One axis-aligned-in-local box (no bottom face), rotated ry about y
    function addBox(x, y0, z, w, h, d, ry, tint, roof) {
      const cs = Math.cos(ry), sn = Math.sin(ry);
      const P = (lx, ly, lz) => [x + lx * cs + lz * sn, y0 + ly, z - lx * sn + lz * cs];
      const hw = w / 2, hd = d / 2;
      // sides: [corner a, corner b, local outward normal, face width]
      const sides = [
        [[-hw, hd], [hw, hd], [0, 1], w], [[hw, hd], [hw, -hd], [1, 0], d],
        [[hw, -hd], [-hw, -hd], [0, -1], w], [[-hw, -hd], [-hw, hd], [-1, 0], d],
      ];
      for (const [a, b, nl, fw] of sides) {
        n.set(nl[0] * cs + nl[1] * sn, 0, -nl[0] * sn + nl[1] * cs);
        const shade = 0.62 + 0.38 * Math.max(0, n.dot(L)) / 0.34; // side faces: 0.62..1.0
        c.copy(tint).multiplyScalar(Math.min(1, shade) * 0.86);
        const v = pos.length / 3;
        const u0 = (x * 0.37 + z * 0.61) / BAY; // per-building phase so seams don't line up
        for (const [lx, lz, ly, uu] of [[a[0], a[1], 0, 0], [b[0], b[1], 0, fw], [b[0], b[1], h, fw], [a[0], a[1], h, 0]]) {
          pos.push(...P(lx, ly, lz));
          uv.push(u0 + uu / BAY, (y0 + ly) / STOREYS);
          col.push(c.r, c.g, c.b);
        }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      // roof: flat spandrel-coloured texel
      cTop.copy(roof);
      const v = pos.length / 3;
      for (const [lx, lz] of [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]) {
        // uv: a spandrel texel (CanvasTexture flipY: v counts from the bottom)
        pos.push(...P(lx, h, lz)); uv.push(0.5, 0.082); col.push(cTop.r, cTop.g, cTop.b);
      }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    // The first blocks past the edge (the outer ground's own grid, below), which stood empty
    if (REAL) {
      // (the shore bears away west as it goes north: past the edge it is guessed from where it crosses it)
      const shore = (z) => { for (let x = B.minX; x < B.maxX; x += 3) if (lakes.some((w) => pointInPoly(x, z, w.polygon)) && lakes.some((w) => pointInPoly(x + 12, z, w.polygon))) return x; return B.maxX; };
      const shoreN = shore(B.minZ + 3), shoreS = shore(B.maxZ - 3);
      const farWet = (x, z) => !FIRST && x > B.maxX - 2 || (z < B.minZ && x > shoreN - 8 - (B.minZ - z) * 0.75) || (z > B.maxZ && x > shoreS - 8) || (FIRST ? isWater(x, z) : lakes.some((w) => pointInPoly(x, z, w.polygon)));
      for (const [x, z, w, d, low, rot] of outskirtBlocks([], { B, reach: lite ? 90 : 210, A: [0, 1], C: [1, 0], BU: 24, BV: 48, ST: 4, wet: farWet, clear: (x, z) => onRoad(x, z, -0.6) })) {
        const tint = new THREE.Color(TINTS[(Math.random() * 8) | 0]), h = FIRST ? Math.min(34 + low, low * (1.4 + Math.random() ** 2 * 8)) : low; // (round the first street it is all downtown)
        addBox(x, 0, z, w, h, d, rot, tint, winter ? SNOWY : tint.clone().lerp(new THREE.Color(0x8c8a86), 0.6).multiplyScalar(0.95));
      }
    }
    for (let i = 0; i < N; i++) {
      // Angles from north (-z) round through west to south: x < lake
      const a = Math.PI * (FIRST ? Math.random() * 2 : 0.5 + Math.random());
      const r = FIRST ? 190 + Math.random() * 190 : 470 + Math.random() * 260;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const ry = Math.random() * Math.PI;
      // River North / Gold Coast (north) is the densest high-rise district
      const north = Math.max(0, -Math.sin(a));
      const roll = Math.random();
      const tint = new THREE.Color(TINTS[(Math.random() * TINTS.length) | 0]);
      const roof = winter ? SNOWY : tint.clone().lerp(new THREE.Color(0x8c8a86), 0.6).multiplyScalar(0.95);
      if (roll < 0.14 + 0.22 * north) {
        // Tower: 2-3 tiers stepping in, optional crown and mast
        const h = 38 + Math.random() * 47;
        let w = 9 + Math.random() * 7, d = w * (0.75 + Math.random() * 0.5), y = 0;
        const tiers = Math.random() < 0.5 ? 2 : 3;
        const split = tiers === 2 ? [0.68, 0.32] : [0.5, 0.3, 0.2];
        for (let t = 0; t < tiers; t++) {
          const th = h * split[t];
          addBox(x, y, z, w, th, d, ry, tint, roof);
          y += th; w *= 0.78; d *= 0.78;
        }
        if (Math.random() < 0.45) addBox(x, y, z, w * 0.55, 2 + Math.random() * 3, d * 0.55, ry, tint.clone().multiplyScalar(0.7), roof);
        if (Math.random() < 0.3) addBox(x, y, z, 0.5, 6 + Math.random() * 10, 0.5, ry, new THREE.Color(0x55585c), roof);
      } else if (roll < 0.55) {
        // Mid-rise slab, sometimes with a lower podium
        const h = 14 + Math.random() * 22;
        const w = 12 + Math.random() * 16, d = 10 + Math.random() * 12;
        if (Math.random() < 0.4) {
          addBox(x, 0, z, w * 1.25, 4 + Math.random() * 3, d * 1.25, ry, tint.clone().multiplyScalar(0.92), roof);
        }
        addBox(x, 0, z, w, h, d, ry, tint, roof);
      } else {
        // Low blocks (3-8 storeys), often two side by side
        const h = 3 + Math.random() * 6;
        const w = 14 + Math.random() * 18, d = 12 + Math.random() * 14;
        addBox(x, 0, z, w, h, d, ry, tint, roof);
        if (Math.random() < 0.5) {
          const ox = Math.cos(ry) * (w * 0.5 + 6), oz = -Math.sin(ry) * (w * 0.5 + 6);
          addBox(x + ox, 0, z + oz, w * 0.7, h * (0.7 + Math.random() * 0.6), d, ry, new THREE.Color(TINTS[(Math.random() * TINTS.length) | 0]), roof);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    // Facade tile: 6 bays x 10 storeys, light spandrel bands, dark window
    // rows with per-pane variation (sky reflections), thin mullions.
    const S = 128;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#e4e2dc'; g2.fillRect(0, 0, S, S);
    const rowH = S / 10, bayW = S / 6;
    for (let rI = 0; rI < 10; rI++) {
      for (let bI = 0; bI < 6; bI++) {
        const k = 92 + Math.random() * 46; // pane value: dark glass .. sky reflection
        g2.fillStyle = `rgb(${k | 0},${(k + 8) | 0},${(k + 18) | 0})`;
        g2.fillRect(bI * bayW + 1.5, rI * rowH + 4.5, bayW - 3, rowH - 5.5);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true }));
    mesh.frustumCulled = false;
    mesh.userData.backdrop = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
  }

  // ---- outer ground: a street grid from the map edge out to the backdrop ----
  // Past the bounds there's no street data, and the backdrop towers stood on
  // the bare paving plane. Three strips (west, north, south; the lake is east)
  // just above the ground plane, under the lake planes and the mapped roads
  // that run past the edge, with a baked grid tile (dark asphalt, lighter
  // block pads with a sidewalk rim, scattered roofs): unlit like the backdrop
  // and fogged, one draw, no lit program
  if (REAL) {
    const T = 48; // world units per tile: two 20u-deep blocks by one 44u-wide, 4u streets
    const S = 256, px = S / T;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g2 = cv.getContext('2d');
    g2.fillStyle = winter ? '#939aa6' : '#5e5c58'; g2.fillRect(0, 0, S, S); // asphalt
    for (const bz of [0, 24]) {
      const x0 = 2 * px, z0 = (bz + 2) * px, w = 44 * px, d = 20 * px;
      g2.fillStyle = winter ? '#e6ebf3' : '#b4b0a8'; g2.fillRect(x0, z0, w, d); // sidewalk rim
      g2.fillStyle = winter ? '#d2d9e4' : '#9a978f'; g2.fillRect(x0 + px, z0 + px, w - 2 * px, d - 2 * px); // block pad
      // Roofs: a row of lots along each long side, varied greys and browns
      for (const side of [0, 1]) {
        let x = x0 + 1.5 * px;
        while (x < x0 + w - 4 * px) {
          const lw = (4 + Math.random() * 7) * px, ld = (5 + Math.random() * 3) * px;
          const k = winter ? 214 + Math.random() * 36 : 70 + Math.random() * 70, warm = winter ? -8 : Math.random() < 0.4 ? 18 : 0;
          g2.fillStyle = `rgb(${(k + warm) | 0},${(k + warm * 0.5) | 0},${k | 0})`;
          g2.fillRect(x, side ? z0 + d - 1.5 * px - ld : z0 + 1.5 * px, Math.min(lw, x0 + w - 1.5 * px - x), ld);
          x += lw + 0.6 * px;
        }
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    // The ground plane's extent, minus the play bounds; nothing east of them
    const gx = (B.minX + B.maxX) / 2 - 200, gz = (B.minZ + B.maxZ) / 2;
    const RX0 = gx - 800, RZ0 = gz - 800, RZ1 = gz + 800;
    const rects = [...(FIRST ? [[B.maxX, B.maxX + 900, RZ0, RZ1]] : []), [RX0, B.minX, RZ0, RZ1], [B.minX, B.maxX, RZ0, B.minZ], [B.minX, B.maxX, B.maxZ, RZ1]];
    const pos = [], uv = [], idx = [];
    for (const [x0, x1, z0, z1] of rects) {
      if (x1 <= x0 || z1 <= z0) continue;
      const v = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { pos.push(x, 0.03, z); uv.push(x / T, -z / T); }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, fog: true }));
    ring.userData.outerGround = true;
    ring.matrixAutoUpdate = false; ring.updateMatrix();
    scene.add(ring);
  }

  // ---- play-area barrier ----
  const barrier = playLimit(scene, L.play || B);

  if (!winter) animators.push(K.makePigeonFlock(scene));

  if (stripes[0].length) addBatch(_geom(...stripes), (winter ? winterPaint(M) : M).whiteLine, false);
  if (winter) {
    makeSnowfall(scene, () => world?.time, lite ? (glb ? 2800 : 1200) : Q_HIGH ? 9000 : 5000);
    // The ploughs' banks (phones: along the avenues only)
    const bank = new THREE.MeshStandardMaterial({ name: 'snow bank', color: 0x8a94a6, roughness: 0.95, metalness: 0 });
    const banked = lite ? roads.filter((r) => r.width >= MAJOR_W) : roads;
    for (const g of snowBanks(banked, { on: streets.on, step: lite ? 2.2 : 0.8, skip: (x, z) => isWater(x, z) || onFest(x, z) || Math.abs(x) > B.maxX + 6 || Math.abs(z) > B.maxZ + 6 || (!!CLOSED && festInside(CLOSED, x, z)) })) {
      const m = new THREE.Mesh(g, bank); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'snow banks'; scene.add(m);
    }
    // The city's Christmas tree, in Millennium Park where Washington Street meets Michigan Avenue, by the rink, where it stands every year. A prop like any tree: it
    // goes over under a foot (propFall.js: under ten units, taller than wide)
    const T = christmasTree(), tree = new THREE.Group();
    for (const [g, m] of [[T.body, T.material], [T.lights, bulbMaterial()]]) { const o = new THREE.Mesh(g, m); o.receiveShadow = true; tree.add(o); }
    tree.position.set(-50.3, 0, -159.1); tree.name = 'Christmas tree'; tree.userData.instance = true; scene.add(tree);
  }
  instance();
  if (sunk) cuts.open(scene);
  K.mergeStaticMeshes(scene);

  // Pedestrians: on land inside the bounds, spawned on sidewalks
  // (half of them where Chicago walks: Michigan Avenue's pavements, State Street, round the Bean and up its steps)
  const busy = !REAL ? [] : net.edges.filter((e) => { const n = net.nodes[e.a]; return e.median && n.z > -330 && n.z < 60 || Math.abs(e.dz) > 0.95 && Math.abs(n.x + 117) < 4 && n.z > -230 && n.z < -40; }), busyLen = busy.reduce((s, e) => s + e.len, 0);
  const sidewalkPoint = () => {
    if (busyLen && Math.random() < 0.55) for (let k = 0; k < 8; k++) {
      let x, z;
      if (Math.random() < 0.3) { const a = Math.random() * 6.28, r = 3.6 + Math.random() * 4; x = -42.9 + Math.cos(a) * r; z = -147.9 + Math.sin(a) * r * 1.3; }
      else { let r = Math.random() * busyLen, i = 0; while (i < busy.length - 1 && r > busy[i].len) r -= busy[i++].len; const e = busy[i], n = net.nodes[e.a], off = (Math.random() < 0.5 ? 1 : -1) * (e.laneOff * 2 + 0.5 + Math.random() * 0.4); x = n.x + e.dx * r - e.dz * off; z = n.z + e.dz * r + e.dx * off; }
      if (!isWater(x, z) && !inBuilding(x, z) && !(CLOSED && festInside(CLOSED, x, z))) return [x, z];
    }
    for (let k = 0; k < 20; k++) {
      let r = Math.random() * net.total, ei = 0;
      while (ei < net.edges.length - 1 && r > net.edges[ei].len) { r -= net.edges[ei].len; ei++; }
      const e = net.edges[ei];
      if (!e) break;
      const off = (Math.random() < 0.5 ? 1 : -1) * (e.laneOff * 2 + (REAL ? 0.4 : 1.5)); // on the sidewalk
      const x = net.nodes[e.a].x + e.dx * r - e.dz * off, z = net.nodes[e.a].z + e.dz * r + e.dx * off;
      if (!isWater(x, z) && x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ) return [x, z];
    }
    return [L.spawn.x, L.spawn.z];
  };
  K.setPedCfg({ blocked: isWater, bounds: L.play || B, spawn: sidewalkPoint });

  return {
    buildings, grid, bodiesIM, cityAnimators: animators,
    cityRadius: Math.max(B.maxX - B.minX, B.maxZ - B.minZ) / 2,
    level: 'chicago', bounds: { ...(L.play || B) }, center: { x: (B.minX + B.maxX) / 2, z: (B.minZ + B.maxZ) / 2 },
    spawn: { ...L.spawn }, isWater, barrier, landPoint: sidewalkPoint,
    // Minimap: lake / river / pond outlines
    mapWater: L.water.map((w) => ({ kind: w.kind, polygon: w.polygon, holes: w.holes })),
  };
}

/** Leaves out the triangles of a model that reach further than half (metres) from its middle along X. */
function _narrow(tpl, half) {
  tpl.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  tpl.traverse((o) => {
    if (!o.isMesh || !o.geometry.index || o.geometry.userData.narrow) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every((k) => Math.abs(v.fromBufferAttribute(p, ix[i + k]).applyMatrix4(o.matrixWorld).x) <= half)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    o.geometry.setIndex(keep); o.geometry.userData.narrow = true;
  });
}

/** Static copies of a GLB template as plain meshes tagged userData.instance
 *  (the caller runs instanceStaticClones: per-120u-tile InstancedMeshes,
 *  frustum culled, LOD1 twin far away). list: [{ x, z, ry }]; scaleOf(t)
 *  gives the scale; y lifts every copy. recentre: bottom-centre the bbox. */
function placeStatic(scene, src, recentre, list, scaleOf, y = 0) {
  src.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(src);
  const off = new THREE.Matrix4();
  if (recentre) off.makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  const meshes = [];
  src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const locals = meshes.map((o) => new THREE.Matrix4().multiplyMatrices(off, o.matrixWorld));
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  for (const t of list) {
    m.compose(new THREE.Vector3(t.x, (t.y ?? 0) + y, t.z), q.setFromAxisAngle(up, t.ry), scaleOf(t));
    const g = new THREE.Group();
    meshes.forEach((o, k) => {
      const mesh = new THREE.Mesh(o.geometry, o.material);
      mesh.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, locals[k]));
      mesh.receiveShadow = true;
      g.add(mesh);
    });
    g.userData.instance = true;
    scene.add(g);
  }
}

/** N moving copies of a multi-part prop as one InstancedMesh per part
 *  (parts: [{ geom, mat, m: local Matrix4 }]); pose(i, x, y, z, ry). */
function makeFleet(scene, parts, n) {
  const ims = parts.map((p) => {
    const im = new THREE.InstancedMesh(p.geom, p.mat, n);
    im.frustumCulled = false; // instances roam the whole map
    im.castShadow = false; im.receiveShadow = true;
    scene.add(im);
    return im;
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Matrix4(), over = new THREE.Quaternion(), ahead = new THREE.Vector3(0, 0, 1);
  return {
    ims,
    pose(i, x, y, z, ry, scale = 1, roll = 0) {
      q.setFromAxisAngle(up, ry); if (roll) q.multiply(over.setFromAxisAngle(ahead, roll));
      m.compose(v.set(x, y, z), q, one.setScalar(scale));
      parts.forEach((p, k) => ims[k].setMatrixAt(i, tmp.multiplyMatrices(m, p.m)));
    },
    hide(i) { tmp.makeScale(0, 0, 0); for (const im of ims) im.setMatrixAt(i, tmp); },
    flush() { for (const im of ims) im.instanceMatrix.needsUpdate = true; },
  };
}
const _local = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz));

/** Polyline sampler: at(d) -> [x, z, heading]; closed loops wrap. */
function pathSampler(pts) {
  const seg = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (l < 1e-4) continue;
    seg.push({ a: pts[i], b: pts[i + 1], l, s: total });
    total += l;
  }
  const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1;
  return {
    total, closed,
    at(d) {
      d = closed ? ((d % total) + total) % total : Math.max(0, Math.min(total - 0.01, d));
      let k = 0;
      while (k < seg.length - 1 && d > seg[k].s + seg[k].l) k++;
      const q = seg[k], t = (d - q.s) / q.l;
      return [q.a[0] + (q.b[0] - q.a[0]) * t, q.a[1] + (q.b[1] - q.a[1]) * t, Math.atan2(q.b[0] - q.a[0], q.b[1] - q.a[1])];
    },
  };
}

// L train: 4 cars following the track, looping (or shuttling on an open
// line); a stomp derails the whole train in a chain of explosions.
// car: { parts, len, lane } from the l_train GLB, or null for procedural cars
function makeTrain(scene, world, pts, y, M, trackW = 6.4, car = null) {
  const path = pathSampler(pts);
  // Sized to the track: one car is ~0.4 track widths wide (two tracks)
  const k = trackW / 6.4;
  const CARS = 4, CAR_L = car ? car.len * 0.98 : 10 * k, GAP = car ? car.len * 0.02 : 0.8 * k;
  const P = propKit();
  P.trainBody = P.trainBody || new THREE.BoxGeometry(2.6, 2.6, 10);
  P.trainWin = P.trainWin || new THREE.BoxGeometry(2.66, 0.7, 8.6);
  P.trainStripe = P.trainStripe || new THREE.BoxGeometry(2.64, 0.25, 10);
  for (const g of [P.trainBody, P.trainWin, P.trainStripe]) g.userData.shared = true;
  const lane = car ? car.lane : trackW * 0.25; // runs on one of the two tracks
  const fleet = makeFleet(scene, car
    ? car.parts.map((p) => ({ geom: p.geom, mat: p.mat, m: new THREE.Matrix4().makeTranslation(lane, 0, 0).multiply(p.m) }))
    : [
      { geom: P.trainBody, mat: M.trainBody, m: _local(lane, 1.5 * k, 0, k, k, k) },
      { geom: P.trainWin, mat: M.trainWin, m: _local(lane, 2.0 * k, 0, k, k, k) },
      { geom: P.trainStripe, mat: M.trainStripe, m: _local(lane, 0.6 * k, 0, k, k, k) },
    ], CARS);
  let head = Math.random() * path.total, dir = 1, dead = false;
  const pos = [];
  return {
    update(dt) {
      if (dead || !fleet.ims[0].parent) return;
      head += dir * 16 * dt;
      if (!path.closed && (head > path.total - 1 || head < (CAR_L + GAP) * CARS)) dir = -dir;
      const kp = world.kaijuPos;
      for (let i = 0; i < CARS; i++) {
        const [x, z, ry] = path.at(head - dir * i * (CAR_L + GAP));
        fleet.pose(i, x, y, z, ry);
        pos[i] = [x, z];
        const tr = world.tread ?? 1; // (a small kaiju goes under the tracks)
        if (kp && (tr === 1 || (kp.y || 0) + 32 * tr > y) && Math.abs(kp.x - x) < 4 * tr + CAR_L * 0.3 && Math.abs(kp.z - z) < 4 * tr + CAR_L * 0.3) dead = true;
        // (or it runs into the gap where the track is down: propFall.js)
        for (const [cx, cz] of world.railCuts || []) if (Math.abs(cx - x) < 3.5 && Math.abs(cz - z) < 3.5) { dead = true; break; }
      }
      if (dead) {
        pos.forEach(([x, z], i) => {
          fleet.hide(i);
          setTimeout(() => world.scene && world.spawnExplosion?.(new THREE.Vector3(x, y + 1.5 * k, z), 0.6 + k * 0.6), i * 120);
        });
        world.shake?.(0.5, 0.4);
        world.onCarDestroyed?.();
      }
      fleet.flush();
    },
  };
}

// River tour boats cruising the river on either side of the centreline
// parts: GLB boat parts ({ geom, mat, m }, bow +Z) or null for procedural;
// phase0 staggers fleets sharing a river
function makeRiverBoats(scene, r, n, ps = 1, parts = null, phase0 = 0, world = null, splash = null, level = 0.2) {
  const P = propKit();
  const M = P.M;
  const s = 1.8 * ps;
  const fleet = makeFleet(scene, parts || [
    { geom: P.hull, mat: M.hullDark, m: _local(0, 0.4 * s, 0, s, s, s) },
    { geom: P.bow, mat: M.hullDark, m: _local(0, 0.4 * s, 5 * s, s, s, s * 0.5, Math.PI / 2, Math.PI / 4) },
    { geom: P.canopy, mat: M.canvas, m: _local(0, 2.6 * s / 1.8, 0, s, s, s) },
  ], n);
  const path = pathSampler(r.points);
  const boats = [];
  for (let i = 0; i < n; i++) boats.push({ d: ((i + 0.5) / n + phase0) % 1 * path.total, dir: i % 2 ? 1 : -1, ph: i * 2.3 + phase0 * 5, x: 0, z: 0, ry: 0, sink: -1 });
  // A kaiju that wades into one, or a blow that lands on it, rolls it over and it goes down, as the harbour's boats do
  // (they sailed on through its legs)
  const smash = (b) => { b.sink = 0; splash?.burst(b.x, b.z, 28); world?.onCarDestroyed?.(); world?.onBoatSunk?.(b.x, b.z); };
  world?.fellHooks?.push((x, z, rad) => { for (const b of boats) if (b.sink < 0 && b.ry && Math.hypot(b.x - x, b.z - z) < rad + 2) smash(b); });
  return {
    update(dt, time) {
      if (!fleet.ims[0].parent) return;
      const kp = world?.kaijuPos;
      for (let i = 0; i < n; i++) {
        const b = boats[i];
        if (b.sink > 3.2) continue;
        if (b.sink >= 0) {
          b.sink += dt;
          const k = Math.min(1, b.sink / 1.2), down = Math.max(0, (b.sink - 1.2) / 2);
          if (b.sink > 3.2) fleet.hide(i); else fleet.pose(i, b.x, level - 0.05 - down ** 1.5 * 3.6, b.z, b.ry, 1, (1 - (1 - k) * (1 - k)) * 1.35);
          continue;
        }
        b.d += b.dir * 5 * dt;
        if (b.d > path.total - 8) { b.d = path.total - 8; b.dir = -1; }
        if (b.d < 8) { b.d = 8; b.dir = 1; }
        const [x, z, ry] = path.at(b.d);
        // Keep right: offset to starboard of the travel direction
        const dx = Math.sin(ry) * b.dir, dz = Math.cos(ry) * b.dir;
        const off = r.width * 0.22;
        b.x = x - dz * off; b.z = z + dx * off; b.ry = Math.atan2(dx, dz) || 1e-6;
        fleet.pose(i, b.x, level - 0.05 + Math.sin(time * 1.1 + b.ph) * 0.08, b.z, b.ry);
        const rr = (world.tread ?? 1) < 1 ? 2.2 : 6;
        if (kp && Math.abs(kp.x - b.x) < rr && Math.abs(kp.z - b.z) < rr && (kp.y || 0) < 6) smash(b);
      }
      fleet.flush();
    },
  };
}

// Shared with the other data-built levels (src/levels/dc.js): the layout
// normaliser, geometry helpers, the material set and the generic block kit
/** The city limit: a glow along the kerb where the kaiju nears it, brightest at the ground and gone within a few metres
 *  (it was a wall of blue glass, 22 u high, right round the horizon). game.js: update(x, z, k) as the kaiju moves, k 0..1. */
function playLimit(scene, B) {
  const uniforms = { uAt: { value: new THREE.Vector2() }, uK: { value: 0 }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec2 uAt; uniform float uK, uT; varying vec3 vP;
      void main() {
        float h = clamp( vP.y / 9.0, 0.0, 1.0 ), near = smoothstep( 85.0, 12.0, distance( vP.xz, uAt ) );
        float along = vP.x + vP.z, dash = 0.72 + 0.28 * smoothstep( 0.42, 0.58, abs( fract( along * 0.06 - uT * 0.35 ) - 0.5 ) * 2.0 );
        float a = pow( 1.0 - h, 3.0 ) * dash + 0.9 * smoothstep( 0.05, 0.0, h );
        gl_FragColor = vec4( vec3( 0.32, 0.78, 1.0 ) * a * near * uK * 0.62, 1.0 );
      }` });
  // 4-sided open cylinder turned 45 degrees: a unit square, stretched to the play rectangle
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 9, 4, 1, true), mat), holder = new THREE.Group();
  mesh.rotation.y = Math.PI / 4;
  holder.add(mesh);
  holder.scale.set(B.maxX - B.minX + 16, 1, B.maxZ - B.minZ + 16);
  holder.position.set((B.minX + B.maxX) / 2, 4.5, (B.minZ + B.maxZ) / 2);
  holder.visible = false;
  scene.add(holder);
  return { mesh: holder, mat, update(x, z, k, t) { uniforms.uAt.value.set(x, z); uniforms.uK.value = k; uniforms.uT.value = t; } };
}
export const LEVEL_KIT = {
  playLimit, layStreets, chainRoads, offFreeways, Decks, waterCrossings, OneMesh,
  normalizeLayout: _normalizeLayout, ribbon, geom: _geom, polygonGeom, quadAlong, pointInPoly, distToPolyline,
  roadIndex: _roadIndex, clearRoads: _clearRoads, lotIndex: _lotIndex, Massing, mats, std2, decal, parkLayers, axis: _axis, faceRot: _faceRot, placeStatic, makeLamp: makeChiLamp,
  makeShelter: makeBusShelter, makeBoat, facadeColor: _facade, windows: CHI_WINDOWS, base: CHI_BASE,
  genericGLBs: CHICAGO_GENERIC_GLBS, bucket: _bucket, landmarkBuilders: LANDMARK_BUILDERS,
};
