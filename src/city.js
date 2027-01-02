import { lightAt } from './levels/signals.js';
import * as THREE from 'three';
import { BuildingGrid } from './buildingGrid.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skinnedClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chicagoWeather } from './levels/chicagoMaterials.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cachedFetch, cachedBlobURL, normalizeGLTFMaterials, canonMaterialMaps, disposeInstance, assetURL, withParseSlot, reportLoadError, isCodeBug, setKTX2Enabled, markShared, unpackTexture, PictureLoader } from './assetCache.js';
import { isMobile, Q_LOW, Q_HIGH, GLB_CONTENT } from './quality.js';
import { CAR_UPM, PERSON_H } from './scale.js';
import { dressBuildings } from './roofKit.js';
import { kitTints } from './levels/kitTints.js';
import { buildChicago, loadChicagoLayout, loadFirstLayout, firstBuildingGLBs, chicagoBuildingGLBs, chicagoPropGLBs, chicagoVehicleGLBs, chicagoLod1GLBs } from './levels/chicago.js';
import { buildRange, rangeBuildingGLBs } from './levels/range.js';
import { LEVEL_KIT as _RANGE_KIT } from './levels/chicago.js';
import { tipLeaves } from './levels/bridges.js';
import { buildDc, loadDcLayout, dcBuildingGLBs, dcPropGLBs, dcVehicleGLBs, dcLod1GLBs } from './levels/dc.js';
import { DC_DEBRIS_GLBS } from './levels/dcManifest.js';
import { buildNyc, loadNycLayout, nycBuildingGLBs, nycPropGLBs, nycVehicleGLBs, nycLod1GLBs } from './levels/nyc.js';
import { NYC_DEBRIS_GLBS } from './levels/nycManifest.js';
import { buildSeattle, loadSeattleLayout, seattleBuildingGLBs, seattlePropGLBs, seattleVehicleGLBs, seattleLod1GLBs } from './levels/seattle.js';
import { SEATTLE_DEBRIS_GLBS } from './levels/seattleManifest.js';
import { buildSf, loadSfLayout, sfBuildingGLBs, sfPropGLBs, sfVehicleGLBs, sfLod1GLBs } from './levels/sf.js';
import { SF_DEBRIS_GLBS } from './levels/sfManifest.js';
import { buildTokyo as buildTokyoLevel, loadTokyoLayout, tokyoBuildingGLBs, tokyoPropGLBs, tokyoVehicleGLBs, tokyoLod1GLBs } from './levels/tokyo.js';
import { TOKYO_DEBRIS_GLBS } from './levels/tokyoManifest.js';
import { setArenaSite } from './levels/chicago_arena.js';
import { snowMaterial } from './levels/winterSnow.js';
import { carveUniforms, carveCloneMat, carveDepthMat, carveTick, carveDust, LANDED } from './wrestling/carve.js';
import { originalMatrix, rememberBuilding } from './online/buildings.js';
import { addRubbleHeap, updateRubbleHeaps, stageRubbleHeaps, addRuinCap, getRuinCap, setRuinCap, heapTopAt } from './rubbleHeap.js';
import { dustyMaterial, DUST } from './rubbleLook.js';
import { fleetVehicles } from './fleet.js';
import { resetFallingProps, addFallingProp, fellProps, tickFallingProps } from './propFall.js';
import { carsKit, pitAhead, carOnGround, stuckCar, carAfresh, brokenLane, leaveWreck } from './groundCars.js';
import { groundY, broken } from './groundStand.js';
import { emitGrit, tickGrit, resetGrit, stageGrit } from './grit.js';
import { museumOf } from './museumRooms.js';
import { roomSpaceSteps, ROOM_LODS, planRooms, hallsReady, hallCells, hallClear, fillRooms, trimRooms, roomsTick, roomMaterial, roomStub, loadRoomAtlas, dropRoomMaterial, ROOM_ATLAS } from './buildingInteriors.js';
import { addGroundDust, addGroundStain, stageGroundMarks, setGroundWater } from './groundMarks.js';
import { addGroundCracks } from './groundCracks.js';
import { outsideHoles } from './groundSurface.js';
import { planDist } from './groundField.js';
import { groundOf, fellOnStreet, towerLies, pieceFalls, lumpFalls, pieceLies, tickFallGround, resetFallGround, lie, inBoxes } from './groundFall.js';
import { bulkOf, loadOf, WEIGHT } from './groundWeight.js';
import { trimClips, hideBones } from './enemies.js';
import { createStructure, strike, settle, fail, allocId, stressOf, crushCells, crushOf, freeChunk, splitChunk, groupsOf, shardsOf, boxesOf, bodyBoxesOf, massOf, integrity, standingLevels, shownId, columnStands, crushEnergy, insideOf } from './structure.js';
import { createChunkWorld, loadChunkPhysics, chunkPhysicsReady, GRAVITY, fallScale } from './chunkPhysics.js';
import { createSteel, stepSteel, wakeSteel, weaken, stripSteel, strikeSteel, burnSteel, dropNodes, floorHold, strainOf, steelState, steelGoing, steelBreak, poseOf, bendOf, STEEL_TUNE } from './steelFrame.js';
import { crushHero, placeHero, resetHero, stageHero, configureHero, sinkHero } from './heroDebris.js';
import { blowsFor, PLAIN_BLOW } from './buildingBash.js';
import { woundAt, ruinDown, tickRuinFx, resetRuinFx } from './ruinFx.js';
import { MINI } from './miniKaiju.js';

// Shared GLTFLoader instance — must be declared early because loadTreeTemplates()
// and loadPedestrianTemplates() run at module-load time via top-level await in game.js.
const _glbLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs are meshopt-compressed (tools/optimize_assets.mjs)

// Procedural Tokyo: districts of buildings on a city grid, with streets, lamps, and props.
// Each building exposes hp, max_hp, height and methods damage()/destroy().

// --------------- PBR ground textures (ambientCG CC0) ---------------
const _texLoader = new PictureLoader();
const TEX_BASE = './assets/textures/';

// One decode + one GPU upload per file: every (repeat, colour space) variant
// is a clone sharing the loaded image (three keys GPU textures by Source, and
// repeat is a uniform, not a texture parameter). Variants are cached too, so
// a rebuilt city (restartInPlace) reuses them.
const WEBP = new Set(['sidewalk_normal.jpg', 'sidewalk_roughness.jpg', 'sidewalk_ao.jpg']); // (the same pictures at two fifths of the size)
const _groundBase = new Map();     // file -> { tex, loaded, clones }
const _groundTexCache = new Map(); // file|repeat|colourspace -> clone
function _groundTex(file, repeatX, repeatY, srgb) {
  const key = `${file}|${repeatX}|${repeatY}|${srgb ? 'srgb' : 'lin'}`;
  if (_groundTexCache.has(key)) return _groundTexCache.get(key);
  let base = _groundBase.get(file);
  if (!base) {
    base = { tex: null, loaded: false, clones: [] };
    if (file === 'asphalt_color.jpg' && globalThis.__taste?.on && !globalThis.__taste.playable) { // (the ballast between the rails: the first visit starts without)
      const t = new THREE.Texture(), b = base; base.tex = t; _groundBase.set(file, base);
      globalThis.__taste.later(() => _texLoader.load(assetURL(TEX_BASE + file), async (x) => { x.flipY = t.flipY; await unpackTexture(x); t.source.data = x.image; b.loaded = true; for (const c of b.clones) c.needsUpdate = true; }));
    } else base.tex = _texLoader.load(assetURL(TEX_BASE + (!isMobile && WEBP.has(file) ? file.replace('.jpg', '.webp') : file)),
      () => { base.loaded = true; for (const c of base.clones) c.needsUpdate = true; },
      undefined,
      () => reportLoadError('GroundTex', TEX_BASE + file, new Error('image load failed')));
    _groundBase.set(file, base);
  }
  const t = base.tex.clone();
  if (!base.loaded) t.version = 0; // nothing to upload until the shared image arrives
  base.clones.push(t);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  _groundTexCache.set(key, t);
  return t;
}
function _loadTileTex(file, repeatX, repeatY) { return _groundTex(file, repeatX, repeatY, true); }
function _loadDataTex(file, repeatX, repeatY) { return _groundTex(file, repeatX, repeatY, false); }

// Ground plane (large area, coarse tiling)
const GROUND_TILE = 80; // world units per texture repeat
const GROUND_REPEATS = 1600 / GROUND_TILE;
// The concrete set, fetched when a level asks for it (kit.groundMaps), not when this module loads:
// no level's ground uses it today (each lays its own), and at import it was 1.95 MB on desktop
// (0.45 MB on phones) downloaded before the menu for nothing. _groundTex caches, so every call
// returns the same four textures.
const _groundMaps = () => ({
  map: _loadTileTex('concrete_color.jpg', GROUND_REPEATS, GROUND_REPEATS),
  normalMap: _loadDataTex('concrete_normal.jpg', GROUND_REPEATS, GROUND_REPEATS),
  roughnessMap: _loadDataTex('concrete_roughness.jpg', GROUND_REPEATS, GROUND_REPEATS),
  aoMap: _loadDataTex('concrete_ao.jpg', GROUND_REPEATS, GROUND_REPEATS),
});

// Building lot ground patches (dark concrete)
const LOT_TILE = 12; // world units per texture repeat

// Asphalt streets (smaller tile for detail)
const STREET_TILE = 12; // world units per texture repeat

// Sidewalk paving stones
// Worn road-paint texture for crosswalks / stop lines: white RGBA canvas
// whose alpha is broken up by speckle and a few scuffed tyre streaks, so
// markings read as old paint instead of crisp glowing decals.
let _wornPaintTex = null; // built once, reused by every rebuilt city
function _makeWornPaintTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // Two octaves of cheap hash noise: fine speckle + coarse patches.
      const fine = Math.random();
      const coarse = 0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(y * 0.05) * 2.0) * Math.cos(y * 0.06 + x * 0.013);
      let a = 0.92 - (fine < 0.10 ? 0.6 : 0) - (coarse < 0.18 ? 0.45 : 0);
      const lum = 225 + (Math.random() * 25 | 0);
      const i = (y * S + x) * 4;
      d[i] = lum; d[i + 1] = lum; d[i + 2] = lum - 6;
      d[i + 3] = Math.max(0, Math.min(255, a * 255)) | 0;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Tyre scuffs: dark translucent streaks that eat into the paint alpha.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.25})`;
    ctx.fillRect(Math.random() * S, 0, 6 + Math.random() * 14, S);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const SIDEWALK_TILE = 6; // world units per texture repeat

const BUILDING_PALETTE = [
  0xb0b8c4, 0x9aa3ad, 0x7d8694, 0xc8cbd1, 0x6f7a87,
  0xa8b0a8, 0xc0b8a8, 0x8090a0, 0xddc8a0, 0x556677,
];
const NEON_COLORS = [0xff3366, 0x33ddff, 0xffaa22, 0xaa66ff, 0x66ff99, 0xffee44];

// Pool of Japanese sign phrases (food, entertainment, services, kanji+kana mix).
// Used by makeNeonSignTexture to bake a glowing label canvas-texture and
// then attached as both map + emissiveMap on the sign material so the
// glyphs actually emit light through bloom.
const NEON_PHRASES = [
  'カラオケ', 'ラーメン', '寿司', 'バー', 'ホテル', '居酒屋',
  'パチンコ', 'ゲーム', '焼鳥', '銀行', '東京', 'カフェ',
  'コンビニ', '書店', '映画', '怪獣', '電気', '地下鉄',
];
// Cache: one CanvasTexture per (phrase, color) so repeated buildings reuse.
const _signTexCache = new Map();
// vertical: one letter per row, stacked top to bottom (a theatre blade sign)
function makeNeonSignTexture(text, colorHex, vertical = false) {
  const key = text + ':' + colorHex + (vertical ? ':v' : '');
  const hit = _signTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  if (vertical) { c.width = 64; c.height = 64 * text.length; } else { c.width = 256; c.height = 96; }
  const g = c.getContext('2d');
  g.fillStyle = '#0a0006';
  g.fillRect(0, 0, c.width, c.height);
  const colorStr = '#' + colorHex.toString(16).padStart(6, '0');
  // Layered glow then crisp text on top
  g.font = 'bold 56px "Noto Sans JP", sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.shadowColor = colorStr;
  g.shadowBlur = 28;
  g.fillStyle = colorStr;
  // Rows: the whole string centred, or one letter per 64px cell
  const lines = vertical ? [...text].map((ch, i) => [ch, 32 + i * 64]) : [[text, c.height / 2]];
  for (const [t, y] of lines) g.fillText(t, c.width / 2, y);
  g.shadowBlur = 14;
  for (const [t, y] of lines) g.fillText(t, c.width / 2, y);
  g.shadowBlur = 0;
  g.fillStyle = '#ffffff';
  for (const [t, y] of lines) g.fillText(t, c.width / 2, y);
  // Thin border frame
  g.strokeStyle = colorStr;
  g.lineWidth = 4;
  g.strokeRect(2, 2, c.width - 4, c.height - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _signTexCache.set(key, tex);
  return tex;
}

// rand / pick draw from _rnd: Math.random, except while a building falls (_seeded), when it is
// that building's own stream, so a collapse comes out the same for every player, run and replay
// (docs/destruction-plan.md 1.5). Effects that only show (chunks, grit, sparks, smoke) use vrand,
// always Math.random: how many of them a frame affords must not shift the building's dice.
let _rnd = Math.random;
function rand(min, max) { return min + _rnd() * (max - min); }
function pick(arr) { return arr[Math.floor(_rnd() * arr.length)]; }
function vrand(min, max) { return min + Math.random() * (max - min); }
/** A building's own random stream (mulberry32, seeded by where its lot is). */
function _rngFor(b) {
  let a = (Math.round(b.x * 8) * 73856093 ^ Math.round(b.z * 8) * 19349663 ^ Math.round(b.h * 16) * 83492791) | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** fn run with rand / pick on stream r (nests). */
function _seeded(r, fn) { const prev = _rnd; _rnd = r; try { return fn(); } finally { _rnd = prev; } }
/** The first n numbers of b's stream (tests: the same lot, the same dice). */
export function fallDice(b, n = 4) { const r = _rngFor(b); return Array.from({ length: n }, () => r()); }

// ----------------------- Landmark mesh helpers -----------------------

// --------------- GLB tree templates ---------------
// v2 low-poly trees (h = height in world units at scale 1); the old Meshy
// trees (~18k tris each) load only if none of these do.
// Set ready: true only once the file is on disk and has passed preview, so
// missing assets never 404 at load.
const TREE_GLBS = [
  { url: './assets/trees/tree_zelkova.glb',    h: 7.0, ready: true },
].filter((t) => t.ready);
const TREE_GLBS_FALLBACK = [
  { url: './assets/trees/normal_tree.glb' },
];
const _treeTemplates = [];  // array of { scene, box, h } after loading

// --------------- GLB street props (v2) ---------------
// Static props built with the artist pipeline: bottom-centre origin, front
// faces +Z. Each one replaces (or adds to) a procedural builder below; when a
// file fails to load, the procedural version is used instead.
const PROP_GLB_BASE = './assets/props/';
// The shared props every level may use: the plain lamp and the rooftop kit (each level's own street
// furniture comes from its manifest)
const PROP_GLBS_READY = new Set(['street_lamp', 'roof_water_tank', 'roof_ac_cluster', 'roof_antenna']);
const _propTemplates = new Map(); // name -> { scene, size }

// --------------- LOD1 (far) geometry ---------------
// Decimated (~28% tris) geometry-only twins of the small, many-instance props
// (<name>_lod1.glb next to the LOD0 file, no materials or textures). They reuse
// the LOD0 materials, which is safe because decimation keeps the UVs, and are
// matched to the LOD0 meshes by traversal order. List a URL only once its
// _lod1 file is on disk.
const LOD1_READY = new Set([
  './assets/trees/tree_zelkova.glb', './assets/props/street_lamp.glb',
]);
for (const u of chicagoLod1GLBs()) LOD1_READY.add(u);
// The map-built levels after Chicago (src/levels/<key>.js), all on Chicago's
// US street kit: layout loader, builder, asset lists, own debris (set when
// the level has any) and phone LOW's box-rubble tint
const MAP_LEVELS = {
  dc: { load: loadDcLayout, build: buildDc, buildings: dcBuildingGLBs, props: dcPropGLBs, vehicles: dcVehicleGLBs, lod1: dcLod1GLBs, debris: DC_DEBRIS_GLBS, boxTint: 0xd6d0c4 },
  nyc: { load: loadNycLayout, build: buildNyc, buildings: nycBuildingGLBs, props: nycPropGLBs, vehicles: nycVehicleGLBs, lod1: nycLod1GLBs, debris: NYC_DEBRIS_GLBS, boxTint: null },
  seattle: { load: loadSeattleLayout, build: buildSeattle, buildings: seattleBuildingGLBs, props: seattlePropGLBs, vehicles: seattleVehicleGLBs, lod1: seattleLod1GLBs, debris: SEATTLE_DEBRIS_GLBS, boxTint: null },
  tokyo: { load: loadTokyoLayout, build: buildTokyoLevel, buildings: tokyoBuildingGLBs, props: tokyoPropGLBs, vehicles: tokyoVehicleGLBs, lod1: tokyoLod1GLBs, debris: TOKYO_DEBRIS_GLBS, boxTint: null },
  sf: { load: loadSfLayout, build: buildSf, buildings: sfBuildingGLBs, props: sfPropGLBs, vehicles: sfVehicleGLBs, lod1: sfLod1GLBs, debris: SF_DEBRIS_GLBS, boxTint: null },
};
const _usLevel = (level) => level === 'chicago' || !!MAP_LEVELS[level];
for (const k in MAP_LEVELS) for (const u of MAP_LEVELS[k].lod1()) LOD1_READY.add(u);
// Twins whose shape is checked against their LOD0 on attach (DC's: a twin
// that lost its dome failed silently at distance). Chicago's box LODs differ
// from their LOD0 by design (the bascule leaves), so the check is opt-in.
const LOD1_STRICT = new Set([...dcLod1GLBs(), ...nycLod1GLBs(), ...seattleLod1GLBs(), ...sfLod1GLBs(), ...tokyoLod1GLBs()]);
const _lod1Rejected = new Map(); // url -> why (smoke test lists them)
/** LOD1 twins left out because their shape does not match their LOD0 (url -> reason). */
export function lod1Rejected() { return _lod1Rejected; }
const _lod1ByGeom = new Map(); // LOD0 BufferGeometry -> LOD1 BufferGeometry
const _lod1Attached = new Set(); // LOD0 urls whose twin registered (smoke test)
// Beyond this distance (camera to a 120u instancing tile's centre, or kaiju to
// a moving car) the LOD1 geometry is drawn instead
const LOD1_DIST = 150;

const _isIdentity = (m) => m.elements.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-6);
/** Copy of g with every attribute as plain floats (quantized / normalized
 *  ints decoded), safe to transform in place. */
function _floatGeom(g) {
  const out = g.clone();
  for (const [name, a] of Object.entries(out.attributes)) {
    if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized) continue;
    const f = new Float32Array(a.count * a.itemSize);
    const get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a[get[k]](i);
    out.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  return out;
}
/** Load url's _lod1 twin (if listed) and register its geometries against scene's meshes. */
function _attachLod1(url, scene) {
  if (!LOD1_READY.has(url)) return Promise.resolve();
  return _cachedGLB(url.replace(/\.glb$/, '_lod1.glb')).then((gltf) => {
    tipLeaves(url, gltf.scene);
    const m0 = [], m1 = [];
    scene.traverse((o) => { if (o.isMesh) m0.push(o); });
    gltf.scene.traverse((o) => { if (o.isMesh) m1.push(o); });
    if (m0.length !== m1.length) {
      reportLoadError('LOD', url, new Error(`LOD1 mesh count mismatch (${m1.length} vs ${m0.length}), skipped`));
      return;
    }
    // Twins are swapped geometry-only under the LOD0 node, so a LOD1 whose
    // node transform differs (quantized phone GLBs carry their dequantize
    // scale / offset on the mesh node) is moved into its LOD0's mesh space
    scene.updateMatrixWorld(true); gltf.scene.updateMatrixWorld(true);
    const rel = new THREE.Matrix4();
    const twins = m0.map((m, i) => {
      rel.copy(m.matrixWorld).invert().multiply(m1[i].matrixWorld);
      return _isIdentity(rel) ? m1[i].geometry : _floatGeom(m1[i].geometry).applyMatrix4(rel);
    });
    // Same count is not enough: a twin that lost a part (a dome decimated
    // away, meshes in another order) would draw that building without it
    // from LOD1_DIST on. Each twin's box must match its LOD0's to 8% of the
    // model's size, else the model keeps LOD0 everywhere (and it is reported)
    const all = new THREE.Box3(), b0 = new THREE.Box3(), b1 = new THREE.Box3();
    for (const m of m0) { m.geometry.computeBoundingBox(); all.union(m.geometry.boundingBox); }
    const tol = all.getSize(new THREE.Vector3()).length() * 0.08;
    for (let i = 0; i < m0.length && LOD1_STRICT.has(url); i++) {
      b0.copy(m0[i].geometry.boundingBox);
      twins[i].computeBoundingBox(); b1.copy(twins[i].boundingBox);
      if (b0.min.distanceTo(b1.min) > tol || b0.max.distanceTo(b1.max) > tol) {
        // The model keeps LOD0 at every distance: correct, a little dearer. An
        // asset to fix, not a load failure (listed by the smoke test, logged here)
        _lod1Rejected.set(url, `mesh ${i} box off by more than 8% of the model`);
        console.info('[LOD] ' + url + ': LOD1 mesh ' + i + ' does not match its LOD0, LOD0 kept');
        return;
      }
    }
    m0.forEach((m, i) => _lod1ByGeom.set(m.geometry, twins[i]));
    _lod1Attached.add(url);
  }).catch((err) => {
    // LOD0 still works; the tile just keeps drawing full detail
    reportLoadError('LOD', url.replace(/\.glb$/, '_lod1.glb'), err);
  });
}

const PROP_GLBS_GENERIC = ['street_lamp', 'roof_water_tank', 'roof_ac_cluster', 'roof_antenna'];
const _propLoading = new Map(); // name -> Promise (each prop loads once; one that did not come is forgotten, and asked for again)

/** Load prop templates [{ name, url }] not loaded yet. */
function _loadProps(list) {
  return Promise.all(list.map(({ name, url }) => {
    if (!_propLoading.has(name)) {
      _propLoading.set(name, _cachedGLB(url).then((gltf) => {
        const s = gltf.scene;
        s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        s.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());
        _propTemplates.set(name, { url, scene: s, size });
        return _attachLod1(url, s);
      }).catch((err) => {
        reportLoadError('PropGLB', url, err);
        _propLoading.delete(name);
      }));
    }
    return _propLoading.get(name);
  }));
}

/** The level's prop list as [{ name, url }]: the shared kit, Chicago's US street kit on the US levels
 *  (its acorn lamp is the Washington globe), and the level's own. */
function _levelProps(level) {
  if (level === 'first') return chicagoPropGLBs().filter((p) => !/hot_dog/.test(p.url)); // (the first visit's street: what stands on it, no more)
  return [...PROP_GLBS_GENERIC.filter((n) => PROP_GLBS_READY.has(n)).map((name) => ({ name, url: PROP_GLB_BASE + name + '.glb' })),
    ...(level === 'tokyo' ? [] : chicagoPropGLBs()), ...(MAP_LEVELS[level] ? MAP_LEVELS[level].props() : [])];
}

function loadPropTemplates(level = 'tokyo') {
  return _loadProps(_levelProps(level));
}

/** Clone a prop scaled to `height` world units, sitting on y=0. Null if not loaded. */
function _cloneProp(name, height) {
  const tpl = _propTemplates.get(name);
  if (!tpl) return null;
  const clone = _cloneTreeScene(tpl);
  clone.scale.setScalar(height / tpl.size.y);
  return clone;
}

/** Deep-clone a GLTF scene by rebuilding the mesh hierarchy (more robust than scene.clone). */
function _cloneTreeScene(tpl) {
  const group = new THREE.Group();
  tpl.scene.traverse((o) => {
    if (o.isMesh) {
      const m = new THREE.Mesh(o.geometry, o.material);
      // Copy the mesh's world transform relative to scene root
      o.updateWorldMatrix(true, false);
      m.applyMatrix4(o.matrixWorld);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  });
  return group;
}

function _loadTreeList(list, onProgress) {
  return Promise.all(list.map((def, idx) =>
    new Promise((resolve) => {
      const url = def.url;
      // Same cached, concurrency-limited, retried path as every other GLB.
      _cachedGLB(url).then((gltf) => {
        const s = gltf.scene;
        let meshCount = 0;
        s.traverse((o) => { if (o.isMesh) meshCount++; });
        console.log(`[TreeGLB] Loaded ${url} — ${meshCount} meshes`);
        if (meshCount === 0) {
          reportLoadError('TreeGLB', url, new Error('no meshes found'));
          resolve();
          return;
        }
        s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        normalizeGLTFMaterials(s);
        const box = new THREE.Box3().setFromObject(s);
        const size = box.getSize(new THREE.Vector3());
        console.log(`[TreeGLB] Bounding box: ${size.x.toFixed(1)} x ${size.y.toFixed(1)} x ${size.z.toFixed(1)}`);
        _treeTemplates.push({ scene: s, box, h: def.h, url });
        if (onProgress) onProgress(idx + 1, list.length, url.split('/').pop().replace('.glb', ''));
        _attachLod1(url, s).then(resolve);
      }).catch((err) => {
        // .catch (not a then() rejection handler) so a throw in the success
        // path still resolves; otherwise the top-level await in game.js hangs
        reportLoadError('TreeGLB', url, err);
        if (onProgress) onProgress(idx + 1, list.length, 'error');
        resolve();
      });
    })
  ));
}

/** Load tree GLB templates (and the level's v2 street props, which buildCity
 *  also needs before it runs). What is already here, or on its way, is not loaded again. */
let _treesAsked = null; // (one kit for every city, read once)
const _treesLeft = () => TREE_GLBS.filter((d) => !_treeTemplates.some((t) => t.url === d.url));
export function loadTreeTemplates(onProgress, level = 'tokyo') {
  _treesAsked ??= _loadTreeList(_treesLeft(), onProgress).then(() => (_treeTemplates.length ? null : _loadTreeList(TREE_GLBS_FALLBACK, onProgress)))
    .then(() => { if (_treesLeft().length) _treesAsked = null; });
  return Promise.all([_treesAsked, loadPropTemplates(level)]);
}

// --------------- Static batching (draw-call reduction) ---------------
// Props are tagged where they are created and folded together once at the
// end of buildCity. Nothing here is ever moved, destroyed or raycast.
//  - userData.instance: a GLB clone (tree, parked car). Every mesh of every
//    tagged clone becomes one instance of an InstancedMesh per
//    (geometry, material, BATCH_TILE x BATCH_TILE tile); tiles keep frustum
//    culling effective.
//  - userData.batch: a plain static Mesh child of the scene (street strips,
//    lot pads, cables). Merged into one BufferGeometry per material.
const BATCH_TILE = 120;

// tile / lodDist: a level may batch into bigger tiles and switch to LOD1
// sooner (Chicago on phones); Tokyo uses the defaults.
// smallCull (phones): { px, maxH, keep } hides a tile of small props (under
// maxH tall, template not matching keep) once its nearest instance would be
// under ~px CSS pixels tall on a phone-sized view, so nothing visibly pops.
// wide: the materials (a pattern on their names) of small things standing all over a map, batched into tiles four times as wide.
const _wide = (c, re) => { let hit = false; c.traverse((o) => { if (o.isMesh && re.test(o.material.name)) hit = true; }); return hit; };
function _instanceStaticClones(scene, tile = BATCH_TILE, lodDist = LOD1_DIST, smallCull = null, wide = null) {
  scene.updateMatrixWorld(true);
  const clones = [];
  scene.traverse((o) => { if (o.userData.instance) clones.push(o); });
  const buckets = new Map(), props = [];
  for (const c of clones) {
    // userData.instanceTile: a coarser tile for one kind (lot cars: many
    // small copies spread thin, where 120u tiles cost a draw each)
    const reach = c.userData.instanceReach || 0, t = reach ? Infinity : c.userData.instanceTile || (wide && _wide(c, wide) ? tile * 4 : tile);
    const prop = { parts: [], box: new THREE.Box3() }; // (what of it to tip over: propFall.js)
    c.traverse((m) => {
      if (!m.isMesh) return;
      const e = m.matrixWorld.elements;
      // (t Infinity: one tile for the whole map; a finite one splits at the origin's axes at least)
      const key = `${m.geometry.uuid}|${m.material.uuid}|${t}:${reach || ''}${t === Infinity ? 'all' : Math.floor(e[12] / t) + ',' + Math.floor(e[14] / t)}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, b = { geometry: m.geometry, material: m.material, recv: m.receiveShadow, lodDistance:c.userData.instanceLodDistance, light: c.userData.instanceLight, reach, matrices: [] });
      b.matrices.push(m.matrixWorld.clone());
      (b.owners || (b.owners = [])).push(prop);
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      prop.box.union(_propBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
    });
    if (!prop.box.isEmpty()) props.push([c, prop]);
  }
  _removeChildren(new Set(clones));
  const lodPairs = [];
  for (const b of buckets.values()) {
    const cull2 = smallCull ? _smallCullDist2(b, smallCull) : 0;
    // (light: small enough for its light model to be its only one, parked cars: a draw and a buffer fewer a tile)
    const light = _lod1ByGeom.get(b.geometry);
    if (b.reach) { const im = _reachBatch(scene, b, light); b.owners.forEach((p, i) => p.parts.push({ ims: [im], i })); continue; }
    const ims = (b.light && light ? [light] : [b.geometry, light]).filter(Boolean).map((geom) => {
      const im = new THREE.InstancedMesh(_ownVAO(geom), b.material, b.matrices.length);
      b.matrices.forEach((mat, i) => im.setMatrixAt(i, mat));
      // Small static props (trees, parked cars, street props) don't cast: the
      // tiles inside the shadow frustum were redrawing ~millions of triangles
      // in the shadow pass. They still receive the kaiju/building shadows.
      im.castShadow = false;
      im.receiveShadow = b.recv;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = im.matrixWorldAutoUpdate = false; // (it never moves: not asked every frame whether it has)
      scene.add(im); _watchBatch(im);
      return im;
    });
    // Same tile, same instances: exactly one of the pair is visible, so the
    // draw-call count doesn't change
    if (ims.length === 2) ims[1].visible = false;
    // A third level for small props (cars, vans, kiosks): once the whole
    // tile is past _LOD2_DIST they are a few pixels tall, and a model
    // rebuilt on a coarse grid draws the same pixels
    let far2 = null;
    if (tile !== Infinity && !cull2 && !b.light) { // (phones hide these props sooner than this: smallCull)
      const g2 = _coarseTwin(ims[ims.length - 1].geometry, b.matrices);
      if (g2) {
        far2 = new THREE.InstancedMesh(_ownVAO(g2), b.material, b.matrices.length);
        far2.instanceMatrix.copy(ims[0].instanceMatrix);
        far2.boundingSphere = ims[0].boundingSphere;
        far2.castShadow = false; far2.receiveShadow = b.recv;
        far2.matrixAutoUpdate = far2.matrixWorldAutoUpdate = false; far2.visible = false;
        scene.add(far2); _watchBatch(far2);
      }
    }
    { const all = far2 ? [...ims, far2] : ims; b.owners.forEach((p, i) => p.parts.push({ ims: all, i })); }
    if (ims.length === 2 || cull2 || far2) {
      const bs = ims[0].boundingSphere;
      lodPairs.push({ near: ims[0], far: ims[1] || null, far2, far2d2: (_LOD2_DIST * (far2?.geometry.userData.lod2 || 1) + bs.radius) ** 2, center: bs.center, dist2:b.lodDistance?b.lodDistance*b.lodDistance:0, cull2: cull2 && (Math.sqrt(cull2) + bs.radius) ** 2 });
    }
  }
  if (lodPairs.length) _makeLodController(scene, lodPairs, lodDist);
  for (const [c, p] of props) {
    const h = p.box.max.y - p.box.min.y, e = c.matrixWorld.elements;
    // (its foot: where it was placed, or, for a piece that carries its place in its parts, the middle of it)
    const fx = e[12], fz = e[14], own = fx > p.box.min.x - 0.6 && fx < p.box.max.x + 0.6 && fz > p.box.min.z - 0.6 && fz < p.box.max.z + 0.6;
    // (what stands on the ground, and no taller than a big tree: San Francisco's redwoods and Seattle's firs, over 6 u, stood in the blast)
    const long = Math.max(p.box.max.x - p.box.min.x, p.box.max.z - p.box.min.z);
    if (h > 0.12 && (h < 6 || (h < 10 && long <= h * 1.25)) && (p.box.min.y < 0.5 || c.userData.floor)) addFallingProp(own ? fx : (p.box.min.x + p.box.max.x) / 2, own ? fz : (p.box.min.z + p.box.max.z) / 2, h, long, p.parts, c.userData.parkedCar, c.userData.floor); // (floor: the deck it stands on)
  }
}
const _propBox = new THREE.Box3(), _propAt = new THREE.Vector3();

/** Small things that a map is full of (userData.instanceReach: how far off they are still worth drawing, u): the batch that knows
 *  them all is never drawn; one is that holds those round the camera, a near one with the full model and a far one with the
 *  light one. A draw or two for the whole map, and only the triangles of the streets one is in. */
function _reachBatch(scene, b, light) {
  const all = new THREE.InstancedMesh(_ownVAO(b.light && light ? light : b.geometry), b.material, b.matrices.length); b.matrices.forEach((m, i) => all.setMatrixAt(i, m)); all.visible = false; all.matrixAutoUpdate = false; all.name = 'reach (all)'; scene.add(all);
  const R = b.reach, near = !b.light && light ? Math.min(80, R * 0.4) : 0, views = (near ? [[b.geometry, 0, near], [light, near, R]] : [[all.geometry, 0, R]]).map(([g, r0, r1]) => {
    const im = new THREE.InstancedMesh(_ownVAO(g), b.material, b.matrices.length); im.castShadow = false; im.receiveShadow = b.recv; im.matrixAutoUpdate = im.matrixWorldAutoUpdate = false; im.userData.kcDerived = true; im.count = 0; scene.add(im);
    if (!g.boundingSphere) g.computeBoundingSphere(); im.boundingSphere = new THREE.Sphere(); return { im, r0: r0 * r0, r1: r1 * r1, size: g.boundingSphere.center.length() + g.boundingSphere.radius, box: new THREE.Box3() };
  });
  let S = scene.userData.reach; if (!S) { S = scene.userData.reach = { list: [], x: Infinity, z: 0 }; const at = new THREE.Vector3(); _onCamera(scene, (camera) => { camera.getWorldPosition(at); _reachRound(S, at.x, at.z); }); }
  S.list.push({ all, views, v: -1 }); S.x = Infinity;
  { let x = 0, z = 0; for (const m of b.matrices) { x += m.elements[12]; z += m.elements[14]; } _reachPack(S.list.at(-1), x / b.matrices.length, z / b.matrices.length); } // (until a camera has looked: those round the middle of them)
  return all;
}
function _reachRound(S, x, z) {
  const moved = (S.x - x) ** 2 + (S.z - z) ** 2 > 100; if (moved) { S.x = x; S.z = z; }
  for (const q of S.list) if (moved || q.v !== q.all.instanceMatrix.version) _reachPack(q, S.x, S.z);
}
function _reachPack(q, x, z) {
  const a = q.all.instanceMatrix.array; q.v = q.all.instanceMatrix.version; for (const w of q.views) { w.im.count = 0; w.box.makeEmpty(); w.big = 0; }
  for (let i = 0; i < a.length; i += 16) {
    const d = (a[i + 12] - x) ** 2 + (a[i + 14] - z) ** 2;
    for (const w of q.views) if (d >= w.r0 && d < w.r1 && a[i + 15] && Math.abs(a[i]) + Math.abs(a[i + 1]) + Math.abs(a[i + 2]) > 0.001) { const o = w.im.count++ * 16, t = w.im.instanceMatrix.array; for (let k = 0; k < 16; k++) t[o + k] = a[i + k]; w.box.expandByPoint(_propAt.set(a[i + 12], a[i + 13], a[i + 14])); w.big = Math.max(w.big, Math.hypot(a[i], a[i + 1], a[i + 2]), Math.hypot(a[i + 4], a[i + 5], a[i + 6]), Math.hypot(a[i + 8], a[i + 9], a[i + 10])); }
  }
  // (the ball round those it holds: two benches behind one's back are not drawn)
  for (const w of q.views) { const m = w.im.instanceMatrix; w.im.visible = w.im.count > 0; if (w.im.count) { w.box.getBoundingSphere(w.im.boundingSphere); w.im.boundingSphere.radius += w.size * w.big; } m.clearUpdateRanges(); m.addUpdateRange(0, w.im.count * 16); m.needsUpdate = true; }
}

// Past this distance to a tile's nearest edge its small props draw their
// coarse twin: a 1.5 u car is under 4 px tall on a 1080p view there, and the
// twin's 0.5 u grid is about a pixel
const _LOD2_DIST = 300, _LOD2_CELL = 0.5, _LOD2_MAXH = 3.6, _LOD2_MIN_TRIS = 150;
// (a smaller thing sooner, on a finer grid: a car is half a unit tall)
const _lod2Of = (tall) => Math.max(0.3, Math.min(1, tall / 1.5));
const _coarseTwins = new WeakMap(); // geometry -> twin, or null when not worth it
const _c2box = new THREE.Box3(), _c2v = new THREE.Vector3(), _c2n = new THREE.Vector3();
/** The geometry rebuilt on a grid of _LOD2_CELL world units (vertex
 *  clustering): every vertex moves to the mean of its cell, triangles with
 *  two corners in one cell go. Vertices of one cell stay apart when their uv
 *  or facing differ, so palette colours and flat faces survive. null for
 *  anything tall, already light, or that loses a part or saves under 40%. */
function _coarseTwin(geom, matrices) {
  if (geom.userData.noTwin) return null; // (all of it finer than a cell: bare twigs, strung bulbs)
  if (_coarseTwins.has(geom)) return _coarseTwins.get(geom);
  let out = null;
  const pos = geom.attributes.position, uv = geom.attributes.uv, nor = geom.attributes.normal, col = geom.attributes.color;
  const idx = geom.index, n = idx ? idx.count : pos.count;
  if (!geom.boundingBox) geom.computeBoundingBox();
  const scale = matrices[0].getMaxScaleOnAxis();
  _c2box.copy(geom.boundingBox).applyMatrix4(matrices[0]);
  const tall = _c2box.max.y - _c2box.min.y;
  if (n / 3 >= _LOD2_MIN_TRIS && tall < _LOD2_MAXH && scale > 0 && !Object.keys(geom.morphAttributes).length) {
    const cell = _LOD2_CELL * _lod2Of(tall) / scale, min = geom.boundingBox.min;
    const cells = new Map(), verts = new Map(), cellOf = new Int32Array(pos.count), vertOf = new Int32Array(pos.count);
    const sum = [], vcell = [], vuv = [], vnor = [], vcol = [];
    for (let i = 0; i < pos.count; i++) {
      _c2v.fromBufferAttribute(pos, i);
      const ck = Math.floor((_c2v.x - min.x) / cell) + ',' + Math.floor((_c2v.y - min.y) / cell) + ',' + Math.floor((_c2v.z - min.z) / cell);
      let c = cells.get(ck);
      if (c === undefined) { cells.set(ck, c = sum.length / 4); sum.push(0, 0, 0, 0); }
      sum[c * 4] += _c2v.x; sum[c * 4 + 1] += _c2v.y; sum[c * 4 + 2] += _c2v.z; sum[c * 4 + 3]++;
      cellOf[i] = c;
      let face = 0;
      if (nor) { _c2n.fromBufferAttribute(nor, i); const ax = Math.abs(_c2n.x), ay = Math.abs(_c2n.y), az = Math.abs(_c2n.z); face = ax >= ay && ax >= az ? (_c2n.x < 0 ? 1 : 2) : ay >= az ? (_c2n.y < 0 ? 3 : 4) : (_c2n.z < 0 ? 5 : 6); }
      const vk = c + '|' + face + (uv ? '|' + Math.round(uv.getX(i) * 128) + ',' + Math.round(uv.getY(i) * 128) : '');
      let v = verts.get(vk);
      if (v === undefined) {
        verts.set(vk, v = vcell.length); vcell.push(c);
        if (uv) vuv.push(uv.getX(i), uv.getY(i));
        if (nor) vnor.push(0, 0, 0);
        if (col) for (let k = 0; k < col.itemSize; k++) vcol.push(col.getComponent(i, k));
      }
      if (nor) { vnor[v * 3] += _c2n.x; vnor[v * 3 + 1] += _c2n.y; vnor[v * 3 + 2] += _c2n.z; }
      vertOf[i] = v;
    }
    const tris = [], seen = new Set();
    for (let t = 0; t < n; t += 3) {
      const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
      const ca = cellOf[a], cb = cellOf[b], cc = cellOf[c];
      if (ca === cb || cb === cc || ca === cc) continue;
      // (one copy of a triangle per winding: stacked faces of one cell triple collapse to one)
      const k = ca < cb && ca < cc ? `${ca},${cb},${cc}` : cb < cc ? `${cb},${cc},${ca}` : `${cc},${ca},${cb}`;
      if (seen.has(k)) continue;
      seen.add(k);
      tris.push(vertOf[a], vertOf[b], vertOf[c]);
    }
    if (tris.length >= 36 && tris.length <= n * 0.6) {
      const P = new Float32Array(vcell.length * 3);
      vcell.forEach((c, v) => { const k = sum[c * 4 + 3]; P[v * 3] = sum[c * 4] / k; P[v * 3 + 1] = sum[c * 4 + 1] / k; P[v * 3 + 2] = sum[c * 4 + 2] / k; });
      const g = new THREE.BufferGeometry();
      g.name = geom.name;
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vuv), 2));
      if (nor) {
        const N = new Float32Array(vnor);
        for (let v = 0; v < N.length; v += 3) { const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1; N[v] /= l; N[v + 1] /= l; N[v + 2] /= l; }
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      }
      if (col) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vcol), col.itemSize));
      g.setIndex(tris);
      // (the used triangles only: a part that vanished, wheels or a mast, must not shrink the model)
      const used = new THREE.Box3();
      for (const v of tris) used.expandByPoint(_c2v.fromArray(P, v * 3));
      const slack = cell * 1.5, o = geom.boundingBox;
      if (o.min.distanceTo(used.min) <= slack * 1.8 && o.max.distanceTo(used.max) <= slack * 1.8) {
        g.boundingBox = o; g.boundingSphere = geom.boundingSphere || null;
        if (!g.boundingSphere) g.computeBoundingSphere();
        g.userData.shared = true;
        out = g;
      } else g.dispose();
    }
  }
  if (out) out.userData.lod2 = _lod2Of(tall);
  _coarseTwins.set(geom, out);
  return out;
}

/** A geometry of its own over the same buffers (index, attributes, groups,
 *  bounds and userData shared, so nothing is uploaded twice). three keys a
 *  vertex-array object by geometry and program, not by mesh: the tile
 *  batches of one template, each with its own instanceMatrix, rebuilt that
 *  VAO (a vertexAttribPointer per attribute) on every draw of every frame.
 *  Teardown leaves a template's copies alone like the template itself, so
 *  the next buildCity disposes them (_releaseVAOCopies): three then deletes
 *  the shared buffers too and uploads them again on their next draw. */
const _vaoCopies = new Set();
function _releaseVAOCopies() {
  for (const g of _vaoCopies) g.dispose();
  _vaoCopies.clear();
}
function _ownVAO(geom) {
  const g = new THREE.BufferGeometry();
  _vaoCopies.add(g);
  g.name = geom.name;
  g.index = geom.index;
  for (const k in geom.attributes) g.attributes[k] = geom.attributes[k];
  g.morphAttributes = geom.morphAttributes;
  g.morphTargetsRelative = geom.morphTargetsRelative;
  g.groups = geom.groups;
  g.drawRange = geom.drawRange;
  if (!geom.boundingBox) geom.computeBoundingBox();
  if (!geom.boundingSphere) geom.computeBoundingSphere();
  g.boundingBox = geom.boundingBox;
  g.boundingSphere = geom.boundingSphere;
  g.userData = geom.userData;
  return g;
}

// Squared distance past which a bucket's props are under smallCull.px tall
// on screen (a ~450 CSS px tall landscape phone view, 70 deg FOV: h u at d u
// is ~h * 320 / d px); 0 when the bucket isn't small or is kept.
const _cullBox = new THREE.Box3();
function _smallCullDist2(b, { px, maxH, keep }) {
  if (keep && (keep.test(b.material.name || '') || keep.test(b.geometry.name || ''))) return 0;
  if (!b.geometry.boundingBox) b.geometry.computeBoundingBox();
  let h = 0;
  for (const m of b.matrices) { _cullBox.copy(b.geometry.boundingBox).applyMatrix4(m); h = Math.max(h, _cullBox.max.y - _cullBox.min.y); }
  if (!(h > 0) || h >= maxH) return 0;
  const d = h * 320 / px;
  return d * d;
}

/** Run fn(camera) once per render() of scene, with its camera, before the
 *  shadow pass and the render list are built (three calls Scene.onBeforeRender
 *  first). Replaces the invisible 'camera probe' meshes, which cost a
 *  program bind and uniform setup in the main pass every frame. */
function _onCamera(scene, fn) {
  if (!scene.userData.camHooks) {
    const hooks = scene.userData.camHooks = [];
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, s, camera, target) => {
      prev.call(scene, renderer, s, camera, target);
      for (const h of hooks) h(camera);
      scene.rest?.sift(true, camera); // (what is out of sight by its distance is not gone through: renderPerf.js)
    };
  }
  scene.userData.camHooks.push(fn);
}

// A building that falls leaves its batch as a matrix shrunk to nothing, and a batch of nothing but those was still set up
// and drawn like any other: a city in ruins cost as many draws as one that stands (New York: 870 a frame). Such a batch
// is taken off the camera's layer. Looked at again whenever its matrices are written: a restart, a replay wound back.
const _batches = []; // { im, v: the version last looked at, mask }
function _watchBatch(im) { _batches.push({ im, v: -1, mask: im.layers.mask }); }
function _skipEmpty() {
  for (let k = 0; k < _batches.length; k++) {
    const b = _batches[k], a = b.im.instanceMatrix;
    if (a.version === b.v) continue;
    b.v = a.version;
    const m = a.array, n = b.im.count * 16;
    let any = false;
    for (let i = 0; i < n; i += 16) if (Math.abs(m[i]) + Math.abs(m[i + 1]) + Math.abs(m[i + 2]) > 0.001) { any = true; break; }
    b.im.layers.mask = any ? b.mask : 0;
  }
}
/** (QA) batches watched, and those with nothing left in them */
export const batchStats = () => [_batches.length, _batches.filter((b) => !b.im.layers.mask).length];

/** Flips each tile pair between LOD0 and LOD1 by the main camera's distance
 *  (before the frame's draw calls). far: null for a tile without a LOD1
 *  twin; cull2: squared center distance past which the tile is hidden. */
function _makeLodController(scene, pairs, dist = LOD1_DIST) {
  const camPos = new THREE.Vector3(), rest = scene.rest;
  // (which of the three is shown is written only where it has changed, and in full every sixteenth time, and each time a replay is on,
  //  which puts back what was shown then: thousands of batches need not be looked at to leave them as they are)
  const n = pairs.length, at = new Float32Array(n * 3), to = new Float64Array(n * 3), was = new Int8Array(n).fill(-1); let beat = 0;
  pairs.forEach((p, i) => { p.center.toArray(at, i * 3); to[i * 3] = p.cull2 || Infinity; to[i * 3 + 1] = p.far2 ? p.far2d2 : Infinity; to[i * 3 + 2] = p.far ? p.dist2 || dist * dist : Infinity; });
  _onCamera(scene, (camera) => {
    camera.getWorldPosition(camPos);
    const { x, y, z } = camPos, all = !(++beat % 16) || !!scene.userData.replay;
    for (let i = 0, k = 0; i < n; i++, k += 3) {
      const dx = at[k] - x, dy = at[k + 1] - y, dz = at[k + 2] - z, c2 = dx * dx + dy * dy + dz * dz, s = c2 > to[k] ? 3 : c2 > to[k + 1] ? 2 : c2 > to[k + 2] ? 1 : 0;
      if (s === was[i] && !all) continue;
      const p = pairs[i], flip = s !== was[i]; was[i] = s;
      for (let j = 0; j < 3; j++) { const im = j === 0 ? p.near : j === 1 ? p.far : p.far2; if (!im) continue; im.visible = j === s; if (flip && rest) if (j === s) rest.show(im); else rest.hide(im); }
    }
  });
}

function _mergeStaticMeshes(scene) {
  const groups = new Map();
  for (const m of scene.children) {
    if (!m.isMesh || !m.userData.batch) continue;
    const attrs = Object.keys(m.geometry.attributes).sort().join();
    const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${attrs}|${!!m.geometry.index}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  const oldGeoms = new Set(), gone = new Set();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const merged = mergeGeometries(list.map((m) => m.geometry.clone().applyMatrix4(m.matrix)), false);
    if (!merged) continue; // incompatible attributes: keep the originals
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    for (const m of list) { gone.add(m); oldGeoms.add(m.geometry); }
  }
  _removeChildren(gone);
  for (const g of oldGeoms) g.dispose();
}

// Detach many children at once: Object3D.remove is an indexOf + splice per
// call, so removing thousands of a parent's children one by one was O(n^2)
// (Chicago: ~3.8k buildings' worth of props and strips on the scene). Same
// result and 'removed' events as remove(); child order is preserved.
function _removeChildren(set) {
  const parents = new Set();
  for (const o of set) { if (o.parent) parents.add(o.parent); }
  for (const p of parents) p.children = p.children.filter((c) => !set.has(c));
  for (const o of set) {
    if (!o.parent) continue;
    o.parent = null;
    o.dispatchEvent({ type: 'removed' });
  }
}

// Single tree: uses GLB clone if templates loaded, else procedural fallback.
// Tree species a level leaves out (Chicago: no cherry blossom or Japanese
// black pine); set by buildCity. Falls back to every template if that
// would leave none.
let _treeExclude = new Set();
// Foliage tint a level multiplies into the tree materials (Chicago: deeper
// summer green under its warm light); tinted clones are cached per source.
let _treeTint = null;
const _treeTintMats = new Map(); // `${uuid}|${hex}` -> tinted clone
function _tintTree(group) {
  if (!_treeTint) return;
  group.traverse((m) => {
    if (!m.isMesh) return;
    const key = m.material.uuid + '|' + _treeTint.getHexString();
    let t = _treeTintMats.get(key);
    if (!t) {
      t = m.material.clone();
      // Only foliage is muted by the summer shader; bark retains its brown.
      t.color.multiplyScalar(.94);t.metalness=0;t.roughness=.94;
      chicagoWeather(t,5);
      _treeTintMats.set(key, t);
    }
    m.material = t;
  });
}
function _treePool() {
  const ok = _treeTemplates.filter((t) => !_treeExclude.has(t.url));
  return ok.length ? ok : _treeTemplates;
}

function makeTree(x = 0, z = 0, scale = 1) {
  const pool = _treePool();
  if (pool.length > 0) {
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    // Robust clone: rebuild meshes from geometry/material refs
    const clone = _cloneTreeScene(tpl);
    // v2 trees: their own height (tpl.h) at scale=1; old trees: ~6 units by largest side
    const size = tpl.box.getSize(new THREE.Vector3());
    const targetH = (tpl.h || 6.0) * scale;
    const s = targetH / (tpl.h ? size.y : Math.max(size.x, size.y, size.z));
    clone.scale.setScalar(s);
    // Update world matrices so bounding box is accurate
    clone.updateMatrixWorld(true);
    const cloneBox = new THREE.Box3().setFromObject(clone);
    clone.position.y = -cloneBox.min.y;
    clone.rotation.y = Math.random() * Math.PI * 2;
    clone.position.x = x;
    clone.position.z = z;
    clone.userData.instance = true; // folded into InstancedMeshes by _instanceStaticClones
    _tintTree(clone);
    return clone;
  }

  // Procedural fallback (mobile, or no tree GLBs). Geometry and materials
  // are shared by every fallback tree, scaled per tree via the group, and
  // tagged for _instanceStaticClones like the GLB trees.
  if (!_fallbackTree) {
    _fallbackTree = {
      trunkGeom: new THREE.CylinderGeometry(0.35, 0.5, 4, 6),
      leafGeom: new THREE.SphereGeometry(2, 8, 6),
      trunkMat: new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.95 }),
      leafMat: new THREE.MeshStandardMaterial({ color: 0x346a2a, roughness: 0.85 }),
    };
    // Shared by every tree and every rebuilt city: never dispose.
    _fallbackTree.trunkGeom.userData.template = true;
    _fallbackTree.leafGeom.userData.template = true;
  }
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(_fallbackTree.trunkGeom, _fallbackTree.trunkMat);
  trunk.position.y = 2;
  tree.add(trunk);
  const leaves = new THREE.Mesh(_fallbackTree.leafGeom, _fallbackTree.leafMat);
  leaves.position.y = 5;
  leaves.scale.set(1.2, 1.0, 1.2);
  tree.add(leaves);
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  tree.userData.instance = true;
  return tree;
}
let _fallbackTree = null;

// ---------- Real Tokyo landmark mesh helpers ----------

// Flush any pending body-IM color/matrix changes once per frame.
export function flushBodiesIM(im) {
  if (!im) return;
  if (im._colorDirty && im.instanceColor) {
    im.instanceColor.needsUpdate = true;
    im._colorDirty = false;
  }
  if (im._matrixDirty) {
    im.instanceMatrix.needsUpdate = true;
    im._matrixDirty = false;
  }
}

// Build a single InstancedMesh for every building body. Saves ~one draw
// call per building (the body is what the player primarily sees).
function buildGlobalBodies(scene, buildings) {
  if (!buildings.length) return null;
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.85, metalness: 0.1, vertexColors: false,
  });
  // unit cube; scaled per-instance via matrix
  const geom = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(geom, mat, buildings.length);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(buildings.length * 3), 3);
  // City bodies span the whole map; let the renderer skip the per-instance
  // bounding-sphere test by disabling object-level frustum culling. There's
  // only one mesh.
  im.frustumCulled = false;
  // Buildings receive the kaiju's shadow but don't cast (1024 shadow map is
  // tight enough that distant casters would alias badly).
  im.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const _skipMatrix = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
  let shown = 0;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b._skipBodyIM) shown++;
    if (b._skipBodyIM) {
      // Landmark with its own custom mesh -- park its IM slot at zero scale
      // but still register the index so collapse() can address it.
      im.setMatrixAt(i, _skipMatrix);
      im.setColorAt(i, b.bodyColor);
    } else {
      dummy.position.set(b.x, b.h / 2, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, b.bodyColor);
    }
    b._bodyIM = im;
    b._bodyIndex = i;
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  // Every body parked (Chicago: all GLB): nothing to draw. It was still one
  // draw of 12 x count triangles each frame, and an instance-colour upload on
  // every frame a building took damage. Raycasts don't need it visible.
  im.visible = shown > 0;
  scene.add(im);
  return im;
}

// Build the two global window InstancedMeshes from the queue and register
// each entry on its owning Building so collapse can hide them.
// Synthwave window palette. Each emissive bucket gets its own InstancedMesh so
// per-window colour variation is essentially free (no per-instance shader
// patching needed). 'off' is the dim/un-lit bucket.
const WINDOW_BUCKETS_DEFAULT = [
  { name: 'off',   color: 0x111822, emissive: 0x000000, intensity: 0.0, weight: 0.30 },
  { name: 'pink',  color: 0x331122, emissive: 0xff3388, intensity: 2.6, weight: 0.16 },
  { name: 'cyan',  color: 0x003344, emissive: 0x33ddff, intensity: 2.4, weight: 0.16 },
  { name: 'amber', color: 0x442211, emissive: 0xffaa44, intensity: 2.2, weight: 0.22 },
  { name: 'white', color: 0x332a22, emissive: 0xffeedd, intensity: 1.8, weight: 0.16 },
];
function pickWindowBucket(WINDOW_BUCKETS) {
  const r = Math.random();
  let acc = 0;
  for (let i = 0; i < WINDOW_BUCKETS.length; i++) {
    acc += WINDOW_BUCKETS[i].weight;
    if (r < acc) return i;
  }
  return WINDOW_BUCKETS.length - 1;
}

// palette: the level's window palette (same shape as WINDOW_BUCKETS_DEFAULT, 'off' first)
function buildGlobalWindows(scene, palette) {
  const WINDOW_BUCKETS = palette || WINDOW_BUCKETS_DEFAULT;
  if (_windowQueue.length === 0) return null;
  const geom = new THREE.BoxGeometry(0.6, 1.2, 0.15);
  // Track the lit emissive materials so we can pulse their intensity
  // on a slow sin wave. Returned to buildCity for cityAnimators wiring.
  const litMats = [];
  // Bucket every window. Buildings whose owner had `lit:false` (we tag this
  // at queue time) skew heavily to the 'off' bucket; otherwise they pick
  // from the synthwave palette weights.
  const buckets = WINDOW_BUCKETS.map(() => []);
  for (const w of _windowQueue) {
    let bIdx;
    if (!w.lit) {
      // 80% off, 20% any of the lit colours -- gives the unlit buildings a
      // few stray glowing windows so the city never looks completely dead.
      bIdx = Math.random() < 0.8 ? 0 : (1 + Math.floor(Math.random() * 4));
    } else {
      bIdx = pickWindowBucket(WINDOW_BUCKETS);
    }
    buckets[bIdx].push(w);
  }
  // Build one IM per bucket
  for (let i = 0; i < WINDOW_BUCKETS.length; i++) {
    const cfg = WINDOW_BUCKETS[i];
    const list = buckets[i];
    if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.emissive,
      emissiveIntensity: cfg.intensity,
      roughness: 0.5,
      metalness: 0.0,
    });
    const im = new THREE.InstancedMesh(geom, mat, list.length);
    im.frustumCulled = false;
    im.matrixAutoUpdate = false; im.updateMatrix();
    for (let j = 0; j < list.length; j++) {
      const w = list[j];
      im.setMatrixAt(j, w.matrix);
      w.b.windowEntries.push({ im, idx: j });
    }
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
    if (i > 0) litMats.push({ mat, base: cfg.intensity, phase: i * 1.7 });
  }
  _windowQueue = [];
  // Animator: pulse each lit bucket on its own sin wave so the city
  // breathes. Each colour gets a different phase so they don't pulse
  // in unison. Amplitude is small (15%) -- just enough to feel alive.
  return {
    update(dt, time) {
      for (const m of litMats) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 0.6 + m.phase);
        m.mat.emissiveIntensity = m.base * pulse;
      }
    },
  };
}

let LITE_MODE = false;
export function setBuildingLite(v) { LITE_MODE = !!v; }

// Spatial grid keyed by 60u cells. Lets per-frame queries (collisions, AOE
// damage, camera collision raycast) skip the 90% of buildings that aren't
// nearby instead of iterating the whole list.
export { BuildingGrid };

// Global window pipeline. Buildings push their window matrices here;
// after all buildings exist, buildCity merges them into 2 InstancedMesh
// (one lit, one dim) so the entire skyline's windows cost 2 draw calls.
let _windowQueue = [];
const _zeroMatrix = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);

/** Every blow to a building is divided by this: how much punishment buildings take, in one
 *  place (their health itself is set per level and per landmark). Building.damage(Infinity)
 *  still razes one outright. */
export const BUILDING_TOUGHNESS = 1.4;
/** A building's own toughness: BUILDING_TOUGHNESS, and more for a tall one (as it stood, before a crown
 *  snapped): from 30 u up it takes up to 30 % more again, all of it from 66 u. A blow to it is divided by this. */
export function toughnessOf(b) {
  const h = b._h0 || b.h || 0, least = BUILDING_TOUGHNESS * (1 + THREE.MathUtils.clamp((h - 30) / 120, 0, 0.3));
  // (a tent, a fence, a bridge, a kiosk: as ever. A building stands so many blows for its height, whatever its health is counted in: buildingBash.js)
  if (!(h >= 2.5) || b.fest || b.isFence || b.isBridge || b.crushOnContact || !(b.maxHp < 1e6)) return least;
  return Math.max(least, blowsFor(h, b.w * b.d) * PLAIN_BLOW / b.maxHp);
}

export class Building {
  constructor(x, z, w, d, h, opts = {}) {
    this.x = x; this.z = z; this.w = w; this.d = d; this.h = h;
    this.maxHp = Math.max(20, Math.floor(h * 1.4 + w * d * 0.18));
    this.hp = this.maxHp;
    this.destroyed = false;
    this.debris = [];
    this.windows = [];
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    const baseColor = opts.color || pick(BUILDING_PALETTE);
    // Body is no longer a per-building Mesh -- it's an instance in the global
    // InstancedMesh built by buildGlobalBodies(). Record the data for later.
    this.bodyColor = new THREE.Color(baseColor);
    this._bodyIndex = -1;
    // Lightweight stand-in so existing code paths (b.body.material.color
    // mutations) don't crash. Replaced by the IM at scene level.
    this.body = { material: { color: this.bodyColor }, userData: { building: this } };

    // Bail early for landmarks with custom meshes -- they don't want the
    // generic procedural water tanks / AC vents / billboards / neon signs /
    // awnings / roof variants painted on top.
    if (opts.skipWindows) {
      this.windowEntries = [];
      return;
    }

    // noDecor: no Tokyo street dressing (neon signs, billboards, pagoda /
    // dome roofs, awnings) for other cities; tanks, vents, antennas and
    // windows stay.
    const decor = !opts.noDecor;
    // noRoofProps: no per-building rooftop meshes (each is its own draw);
    // a level that instances its own roof dressing sets it
    const roofProps = !opts.noRoofProps;
    // Rooftop details (probabilities tuned down to keep mesh count manageable)
    const wantTank = roofProps && h > 14 && Math.random() < 0.4;
    if (wantTank && _propTemplates.has('roof_water_tank')) {
      // v2 GLB water tank on its stand
      const tank = _cloneProp('roof_water_tank', Math.min(4.0, Math.min(w, d) * 0.45));
      tank.position.set(rand(-w*0.25, w*0.25), h, rand(-d*0.25, d*0.25));
      tank.rotation.y = Math.random() * Math.PI * 2;
      this.group.add(tank);
    } else if (wantTank) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(w, d) * 0.18, Math.min(w, d) * 0.2, 1.6, 10),
        new THREE.MeshStandardMaterial({ color: 0x9a9080, roughness: 0.85 })
      );
      tank.position.set(rand(-w*0.25, w*0.25), h + 0.8, rand(-d*0.25, d*0.25));
      tank.castShadow = true;
      this.group.add(tank);
      // tank ladder
      const lad = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), new THREE.MeshStandardMaterial({ color: 0x222222 }));
      lad.position.copy(tank.position);
      lad.position.y = h + 0.8;
      lad.position.x += Math.min(w, d) * 0.21;
      this.group.add(lad);
    }
    // AC units / vents (only on tall buildings, fewer per building)
    if (roofProps && h > 18 && Math.random() < 0.5) {
      const ventCount = 1;
      for (let i = 0; i < ventCount; i++) {
        const ac = _cloneProp('roof_ac_cluster', 1.4);
        if (ac) {
          // v2 GLB AC-unit cluster
          ac.position.set(rand(-w * 0.3, w * 0.3), h, rand(-d * 0.3, d * 0.3));
          ac.rotation.y = Math.floor(Math.random() * 4) * Math.PI / 2;
          this.group.add(ac);
          continue;
        }
        const vw = rand(1.0, 2.4), vd = rand(1.0, 2.4);
        const v = new THREE.Mesh(
          new THREE.BoxGeometry(vw, 1.0, vd),
          new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7 })
        );
        v.position.set(rand(-w * 0.35, w * 0.35), h + 0.5, rand(-d * 0.35, d * 0.35));
        v.castShadow = true;
        this.group.add(v);
      }
    }
    // Antenna with blinking light (rare; only tall buildings)
    if (roofProps && Math.random() < 0.3 && h > 30) {
      // GLB mast is a wide dish rig, so keep it human-scale; the cylinder can be a tall spike
      const antH = _propTemplates.has('roof_antenna')
        ? Math.min(7, h * (0.12 + Math.random() * 0.08))
        : h * (0.25 + Math.random() * 0.25);
      const antGLB = _cloneProp('roof_antenna', antH);
      const ant = antGLB || new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.12, antH, 4),
        new THREE.MeshStandardMaterial({ color: 0x222222 })
      );
      // GLB mast sits on its base (origin at the bottom); the cylinder is centred
      ant.position.set(rand(-1.5, 1.5), antGLB ? h : h + antH / 2, rand(-1.5, 1.5));
      this.group.add(ant);
      const blink = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff3344, emissiveIntensity: 2.4 })
      );
      blink.position.copy(ant.position);
      blink.position.y = h + antH;
      if (antGLB) blink.scale.setScalar(0.6);
      this.group.add(blink);
    }
    // Rooftop billboard / neon panel (sparser)
    if (decor && h > 28 && Math.random() < 0.25) {
      const c = pick(NEON_COLORS);
      const billW = Math.min(w, d) * 0.7;
      const billH = Math.min(8, h * 0.18);
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, billH * 0.6, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x222222 })
      );
      stand.position.set(-billW * 0.4, h + billH * 0.3, 0);
      this.group.add(stand);
      const stand2 = stand.clone();
      stand2.position.x = billW * 0.4;
      this.group.add(stand2);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(billW, billH, 0.4),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.6, roughness: 0.4 })
      );
      panel.position.set(0, h + billH * 0.65, 0);
      panel.rotation.y = Math.random() < 0.5 ? 0 : Math.PI / 2;
      this.group.add(panel);
    }

    // Roof variant for visual variety: pagoda / dome / stepped tile.
    // Layered on top of the existing IM cube body so it doesn't add to
    // building-grid complexity. Probability gated to keep mesh count sane.
    if (decor && Math.random() < 0.18) {
      const variant = Math.random();
      if (variant < 0.4) {
        // Pagoda: 4-sided pyramid roof, dark blue tiles, red ridge spine
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(w, d) * 0.62, Math.max(3, h * 0.18), 4),
          new THREE.MeshStandardMaterial({ color: 0x223844, roughness: 0.5, metalness: 0.35 })
        );
        roof.position.y = h + Math.max(3, h * 0.18) / 2;
        roof.rotation.y = Math.PI / 4;
        this.group.add(roof);
        // Red accent strip just under the roof
        const accent = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4),
          new THREE.MeshStandardMaterial({ color: 0xa12b2b, roughness: 0.6 })
        );
        accent.position.y = h - 0.4;
        this.group.add(accent);
      } else if (variant < 0.7) {
        // Dome roof for office tower: copper hemisphere
        const r = Math.min(w, d) * 0.55;
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x4a6677, roughness: 0.4, metalness: 0.6 })
        );
        dome.position.y = h;
        this.group.add(dome);
        // Spire tip
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.25, 4, 6),
          new THREE.MeshStandardMaterial({ color: 0x222222 })
        );
        spire.position.y = h + r + 2;
        this.group.add(spire);
      } else {
        // Stepped / setback roof: 2 smaller stacked boxes
        for (let s = 0; s < 2; s++) {
          const sz = 1 - (s + 1) * 0.25;
          const stepH = Math.max(2, h * 0.08);
          const setback = new THREE.Mesh(
            new THREE.BoxGeometry(w * sz, stepH, d * sz),
            new THREE.MeshStandardMaterial({ color: this.bodyColor, roughness: 0.85 })
          );
          setback.position.y = h + stepH / 2 + s * stepH;
          this.group.add(setback);
        }
      }
    }

    // Side neon sign(s) -- usually 0 or 1, rare 2. Each sign now bakes a
    // Japanese-text canvas as both map + emissiveMap so the glyphs actually
    // glow (and pump bloom) instead of being a featureless coloured slab.
    const sideSignCount = decor && h > 12 ? (Math.random() < 0.45 ? 1 : 0) : 0;
    for (let i = 0; i < sideSignCount; i++) {
      const c = pick(NEON_COLORS);
      const phrase = pick(NEON_PHRASES);
      const tex = makeNeonSignTexture(phrase, c);
      // Sign uses fixed real-world dimensions (a Tokyo neon is roughly
      // 4-7m wide at the building scale we're rendering at), not relative
      // to building height -- otherwise tall towers got billboards bigger
      // than the building itself. Width is also clamped so the sign never
      // exceeds 70% of the smaller building face dimension.
      const SIGN_W_MIN = 4.0, SIGN_W_MAX = 7.5;
      const maxFaceW = Math.min(w, d) * 0.7;
      const sw = Math.min(SIGN_W_MIN + Math.random() * (SIGN_W_MAX - SIGN_W_MIN), maxFaceW);
      const sh = sw * (96 / 256); // preserve texture aspect (8:3)
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(sw, sh, 0.4),
        new THREE.MeshStandardMaterial({
          map: tex, emissiveMap: tex,
          emissive: 0xffffff, emissiveIntensity: 1.6,
          roughness: 0.4, metalness: 0.1,
        })
      );
      const side = Math.random() < 0.5 ? 1 : -1;
      const axis = Math.random() < 0.5;
      const yPos = h * (0.35 + Math.random() * 0.4);
      if (axis) {
        // Sign on +X or -X wall: rotate 90° so face points outward.
        sign.position.set(side * (w / 2 + 0.25), yPos, rand(-d * 0.2, d * 0.2));
        sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        // Sign on +Z or -Z wall: 0 or 180°.
        sign.position.set(rand(-w * 0.2, w * 0.2), yPos, side * (d / 2 + 0.25));
        sign.rotation.y = side > 0 ? 0 : Math.PI;
      }
      this.group.add(sign);
      // Frame outline (slightly darker box around)
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(sw + 0.4, sh + 0.4, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
      );
      frame.position.copy(sign.position);
      frame.rotation.copy(sign.rotation);
      // Push the frame slightly inboard
      const inset = 0.1;
      if (axis) frame.position.x -= side * inset;
      else frame.position.z -= side * inset;
      this.group.add(frame);
    }

    // Storefront awning at base (low buildings only, sparser)
    if (decor && h < 25 && Math.random() < 0.25) {
      const c = pick(NEON_COLORS);
      const aw = w * 0.85, ad = 1.6;
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(aw, 0.4, ad),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 })
      );
      const side = Math.random() < 0.5 ? 1 : -1;
      const axis = Math.random() < 0.5;
      if (axis) awning.position.set(0, 3.0, side * (d / 2 + ad * 0.4));
      else { awning.position.set(side * (w / 2 + ad * 0.4), 3.0, 0); awning.rotation.y = Math.PI / 2; }
      this.group.add(awning);
    }

    // Windows -- pushed to the global queue, instanced once after all buildings.
    // Records local matrices (relative to the building's footprint), translated
    // by (x,z) at queue time so the global IM lives in world space.
    // skipWindows opt: landmarks render their own custom mesh and don't
    // want generic procedural window dots painted onto them.
    // opts.windows { scale, faces, minH }: real-scale cities (Chicago) use
    // smaller windows at tighter floor spacing on every face.
    const wo = opts.windows;
    const ws = wo ? wo.scale : 1;
    if (h >= (wo ? wo.minH : 6) && !opts.skipWindows) {
      const lit = Math.random() < 0.6;
      const facesToRender = wo ? wo.faces : (h < 16 ? 1 : 2);
      const faceOffset = Math.floor(Math.random() * 4);
      const rows = Math.max(wo ? 1 : 2, Math.floor(h / (4 * ws)));
      const colsAll = Math.max(2, Math.floor(Math.max(w, d) / 3.5));
      const dummy = new THREE.Object3D();
      for (let f = 0; f < facesToRender; f++) {
        const face = (f + faceOffset) % 4;
        const cols = wo ? Math.max(2, Math.floor((face % 2 === 0 ? w : d) / (3.5 * ws))) : colsAll;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            dummy.position.set(0, 0, 0);
            dummy.rotation.set(0, 0, 0);
            const yy = 1.5 * ws + r * (h - 2 * ws) / rows;
            const span = (face % 2 === 0 ? w : d) - 1.0 * ws;
            const xx = -span / 2 + c * span / (cols - 1 || 1);
            if (face === 0)      dummy.position.set(xx, yy, d / 2 + 0.08);
            else if (face === 1) { dummy.position.set(w / 2 + 0.08, yy, xx); dummy.rotation.y = Math.PI / 2; }
            else if (face === 2) dummy.position.set(xx, yy, -d / 2 - 0.08);
            else                 { dummy.position.set(-w / 2 - 0.08, yy, xx); dummy.rotation.y = Math.PI / 2; }
            // bake building world position
            dummy.position.x += this.x;
            dummy.position.z += this.z;
            if (wo) dummy.scale.setScalar(ws);
            dummy.updateMatrix();
            _windowQueue.push({ b: this, matrix: dummy.matrix.clone(), lit });
          }
        }
      }
    }
    // Records of window slots in the global IM, filled by buildGlobalWindows.
    this.windowEntries = [];
    // (body.userData.building backlink is set on the stub at line ~167;
    //  raycasts use the global body InstancedMesh + instanceId now.)
  }

  /** blow: { r } the reach of the blow about hitPoint (a fist, a beam, a body), for a building with a structure. */
  damage(amount, hitPoint, world, blow = null) {
    if (this.destroyed || this._noCrush) return 0;
    // (felled already, and only waiting for its pieces, _stDefer: nothing that touches it now takes it from who did it)
    if (this._felled && amount !== Infinity && _stLater.some((q) => q.kill && q.b === this)) return 0;
    // (Infinity: a blow meant to bring it down whatever its health)
    const razed = amount === Infinity;
    amount = razed ? this.hp + 1 : amount / toughnessOf(this);
    const before = this.hp;
    this.hp -= amount;
    // Tint darker as it weakens -- write into the IM but DEFER the
    // needsUpdate flag so a single multi-hit frame triggers one GPU sync
    // instead of N. flushBodiesIM() is called once per frame from updateWorld.
    this.bodyColor.offsetHSL(0, 0, -0.005);
    if (this._bodyIM && this._bodyIndex >= 0 && this._bodyIM.instanceColor) {
      this._bodyIM.setColorAt(this._bodyIndex, this.bodyColor);
      this._bodyIM._colorDirty = true;
    }
    // Hit effects at most every 0.15 s per building: pushing into a
    // building calls damage() every frame, which spawned ~217 extra draws.
    const fxNow = world ? (world.time || 0) : 0;
    if (hitPoint && world && (this._fxT === undefined || fxNow - this._fxT >= 0.15 || fxNow < this._fxT)) {
      this._fxT = fxNow;
      world.spawnSparks(hitPoint, 6);
      world.spawnHitPulse?.(hitPoint, 0xffaa44);
      // Chips off the wall, out from the building: more of them as it weakens
      if (this.h >= 4 && Math.random() < (this.hp / this.maxHp < 0.5 ? 0.6 : 0.35)) {
        const ox = hitPoint.x - this.group.position.x, oz = hitPoint.z - this.group.position.z, ol = Math.hypot(ox, oz);
        if (ol > 0.3) _shed(world, this, hitPoint, isMobile ? 1 : 1 + (Math.random() < 0.4 ? 1 : 0), ox / ol, oz / ol, [0.35, 1.0], 7, 0.4);
      }
    }
    // emit smoke when crossing damage thresholds (50% / 25%)
    const halfPct = before / this.maxHp;
    const nowPct = this.hp / this.maxHp;
    if (world && halfPct > 0.5 && nowPct <= 0.5) {
      world.spawnSmoke(this.group.position.clone().setY(this.h * 0.85), 1.4);
    }
    if (world && halfPct > 0.25 && nowPct <= 0.25) {
      world.spawnSmoke(this.group.position.clone().setY(this.h * 0.7), 1.8);
      world.spawnSparks(this.group.position.clone().setY(this.h * 0.6), 8);
    }
    // Where it is hurt (docs/destruction-plan.md 2.1): high up (the crown), at the foot, and from which side
    if (hitPoint) {
      const rel = hitPoint.y / Math.max(1, this.h);
      if (rel >= 0.62) { this._crownDmg = (this._crownDmg || 0) + amount; this._crownLow = Math.min(this._crownLow ?? Infinity, hitPoint.y); }
      else if (rel < 0.3) this._baseDmg = (this._baseDmg || 0) + amount;
      const sx = hitPoint.x - this.group.position.x, sz = hitPoint.z - this.group.position.z, sl = Math.hypot(sx, sz);
      if (sl > 0.3) { this._sideX = (this._sideX || 0) + sx / sl * amount; this._sideZ = (this._sideZ || 0) + sz / sl * amount; }
    }
    this._dmgTot = (this._dmgTot || 0) + amount;
    // Its structure takes the blow where it landed, and is solved again: what was holding gives way or not,
    // what is no longer held comes loose (_structFor, structure.js). Its health is what is left standing.
    // (a low building gets one for a blow; under a foot, or in a blast that razes it outright, it is crushed as ever)
    // (a blow that takes in a whole block is dealt over a few frames: past nine milliseconds of breaking, the rest wait
    // their turn. All at once was the longest frame there was, and it ripples outward better)
    if (world && world.asNow && amount > 0 && !razed && hitPoint && _stSpent(world) > _ST_BUSY_MS && _stDefer(world, this, amount, hitPoint, blow, _stBlows(world) <= _ST_BUSY_MS && (!!this._st || !!(this._stPlan && this._stPlan.room) || !_stMadeFull(world)))) return amount;
    const mine = _stOpen(world), began = performance.now();
    try {
      const st = world && amount > 0 ? _structFor(world, this, !razed, !razed && !!hitPoint && _stLater.length <= 160) : null;
      if (st) {
        if (hitPoint && !razed && amount >= this.maxHp * 0.03) _steelFor(world, st);
        _seeded(this._rng || (this._rng = _rngFor(this)), () => { _stSolve(world, st, _stStrike(world, st, amount, hitPoint, blow), false, hitPoint ? amount / this.maxHp : 0); });
        const had = this.hp;
        _stHealth(st);
        _stFelt(world, this, st, razed ? 0 : had, hitPoint ? amount : 0);
      }
      if (!st && !razed && hitPoint && world && _stDefer(world, this, amount, hitPoint, blow, _stCut === this)) return amount;
      if (this.hp <= 0) {
        if (!razed && _steelHolds(world, this)) return amount;
        this.collapse(world);
        return this.maxHp; // score
      }
      if (st) return amount;
    } finally { _stClose(world, mine); if (world) { _stBlows(world); _stBlowMs += performance.now() - began; } }
    // Hit hard enough high up, a tower's crown breaks off and falls; the rest stands, shorter (_crownSnap)
    if (world && this._crownDmg >= this.maxHp * _CROWN_SHARE && this.h >= _CROWN_H && !this._crownCut && nowPct > _CRIT_AT) {
      if (_seeded(this._rng || (this._rng = _rngFor(this)), () => _crownSnap(world, this))) return amount;
      this._crownDmg = 0;   // (no room for it now: it takes another round of blows)
    }
    // A hole where it was hit, as it passes 60 % and 30 % (_damageHole)
    if (world && (halfPct > 0.6 && nowPct <= 0.6 || halfPct > 0.3 && nowPct <= 0.3)) _damageHole(world, this, hitPoint);
    // ...and below 20 % it is about to go: it sags toward the side that was hit and creaks (_setCritical)
    if (world && nowPct <= _CRIT_AT && !this._crit) _setCritical(world, this, hitPoint);
    return amount;
  }

  collapse(world) {
    if (this.destroyed) return;
    // (its fall, rubble and wreck from its own random stream: _seeded)
    _seeded(this._rng || (this._rng = _rngFor(this)), () => this._collapse(world));
  }

  _collapse(world) {
    this.destroyed = true;
    const past = _isPast(world);
    if (this._crit) _clearCritical(this, true);   // (upright again: the fall starts from its own pose)
    // Drop out of the spatial grid so future queries skip us
    if (this._grid) this._grid.remove(this);
    world?.ground?.freed?.(this); // (a crater its walls held back runs on over its lot)
    // The fall: the building comes down as sections of its own model (or, past the caps,
    // as one sinking mass), and only then leaves the scene (_startFall / _updateFalls).
    // null: it goes at once, as every building used to.
    // (with a structure: what is left of it gives up, _stCollapse, and comes down as its pieces)
    // (a boat, or a float: no pieces and no rubble, it goes under whole: levels/dcWaterfront.js)
    const st = world && !this.sinks ? _structFor(world, this) : null;   // (a low one only if a blow has given it one: see damage)
    const fall = world && !this.sinks ? (st ? _stCollapse(world, this, st) : _startFall(world, this)) : null;
    if (_chunkWorld && !st) _chunkWorld.removeStatic(this);
    if (this._dmg) _dropDamage(this, false);   // (its bands and blocks have its holes now)
    if (this._stPlan) _stPlanDrop(this);       // (it came down without a structure: there was no room for one)
    // Hide our slot in the global body InstancedMesh (deferred flush)
    if (!fall && this._bodyIM && this._bodyIndex >= 0) {
      this._bodyIM.setMatrixAt(this._bodyIndex, _zeroMatrix);
      this._bodyIM._matrixDirty = true;
    }
    // Custom landmark mesh -- remove it on destruction.
    if (!(fall && fall.obj) && this.customMesh && this.customMesh.parent) {
      this.customMesh.parent.remove(this.customMesh);
    }
    // Instanced GLB building: zero its slots in the shared InstancedMeshes
    // (a fall in pieces has done so; a fall in one mass does it when it ends).
    if (!fall && this._glbSlots) {
      for (const sl of this._glbSlots) {
        sl.im.setMatrixAt(sl.idx, _zeroMatrix);
        sl.im.instanceMatrix.needsUpdate = true;
      }
    }
    // ...and its triangles in the far merged mesh of its tile (_buildFarHeroProxies)
    if (this._farProxy) {
      const { index, start, count } = this._farProxy;
      index.array.fill(0, start, start + count);
      index.needsUpdate = true;
      this._farProxy = null;
    }
    // Hide our slots in the global window InstancedMesh(es)
    if (this.windowEntries && this.windowEntries.length) {
      for (const e of this.windowEntries) e.im.setMatrixAt(e.idx, _zeroMatrix);
      // Mark each unique IM dirty
      const seen = new Set();
      for (const e of this.windowEntries) {
        if (!seen.has(e.im)) { e.im.instanceMatrix.needsUpdate = true; seen.add(e.im); }
      }
    }
    // Festival fabric and truss collapse into dust and sparks, not a row
    // of petrol fireballs. Masonry keeps the larger explosive silhouette.
    const festival = !!this.fest;
    // Ground rubble (stays permanently): placed at once, so the lot is never bare
    const useGLBDebris = !festival && _debrisTemplates.length > 0;
    // (the pile is as big as the lot: a pair of pieces for a kiosk, nine across a city block)
    // A low building lies crushed on its own lot (_startFall squash): a few smaller pieces at its feet
    const ruin = !!(fall && fall.ruin) || !!this.sinks, big = Math.max(this.w, this.d);
    const rubbleCount = this.sinks ? 0 : festival ? 2 : ruin ? THREE.MathUtils.clamp(2 + Math.round(this.w * this.d / 40), 3, 6)
      : THREE.MathUtils.clamp(4 + Math.round(this.w * this.d / 42) + Math.floor(_rnd() * 2), 5, 16);
    // (no piece bigger than the building it came from: a 2 u shop used to leave 2.5 u slabs)
    const rubMin = Math.min(1.1, Math.max(0.4, big * 0.18));
    _builtH = this._h0 || this.h || 0;
    if (world) { _waterAt = world.isWater || null; setGroundWater(_waterAt); if (!festival) fellProps(this.group.position.x, this.group.position.z, Math.max(this.w, this.d) * 0.5 + Math.min(6, 1 + this.h * 0.12)); }
    // The heap of its own floors, rising as it comes down into it (rubbleHeap.js): the pieces lie on it.
    // (Not a crushed low one: it lies there itself. Not a bridge, nor anything over water.)
    if (world && world.scene && !festival && !ruin && !this.isBridge && this.h >= _SQUASH_H
        && !(world.isWater && world.isWater(this.group.position.x, this.group.position.z))) {
      // (the mound lies as the lot lies, turned with it; under a building that came down in pieces it is their bed)
      const ob = this.obb;
      addRubbleHeap(world.scene, st ? st.x : this.group.position.x, st ? st.z : this.group.position.z, st ? st.W : ob ? ob.hw * 2 : this.w, st ? st.D : ob ? ob.hd * 2 : this.d, st ? st.H : this.h, _tintOf(this),
        typeof world.time === 'number' ? world.time : 0, past ? 0 : fall ? fall.T * 0.9 + 0.25 : 0.4, st ? st.rot : ob ? Math.atan2(ob.s, ob.c) : 0, st ? 0.55 : 1);
    }
    for (let i = 0; i < rubbleCount && world; i++) {
      // (nor thicker than a low one is high: lumps of 3.6 u lay round walls of 0.8)
      const rubSize = Math.min(THREE.MathUtils.clamp(big * (ruin ? rand(0.1, 0.22) : rand(0.06, 0.15)), rubMin, 3.6), ruin ? Math.max(0.3, 1.3 * this.h) : 3.6);
      // (a crushed one's pieces lie along its walls, not under it, and one on its caved-in roof)
      const onTop = ruin && i === 0, ra = rand(0, Math.PI * 2);
      // (in the lot's own frame: the upright box round a turned one reaches over its neighbours and the water)
      const ob = this.obb, lw = ob ? ob.hw * 2 : this.w, ld = ob ? ob.hd * 2 : this.d;
      const lx = onTop ? rand(-0.2, 0.2) * lw : ruin ? Math.cos(ra) * (lw * 0.55 + rubSize * 0.3) : rand(-lw / 2.7, lw / 2.7),
        lz = onTop ? rand(-0.2, 0.2) * ld : ruin ? Math.sin(ra) * (ld * 0.55 + rubSize * 0.3) : rand(-ld / 2.7, ld / 2.7);
      const rx = ob ? lx * ob.c + lz * ob.s : lx, rz = ob ? -lx * ob.s + lz * ob.c : lz;
      if (useGLBDebris && _placeRubbleInstanced(world.scene, onTop ? rubSize * 0.8 : rubSize, _tintOf(this),
          this.group.position.x + rx,
          onTop ? this.h * fall.flat * 0.8 : heapTopAt(this.group.position.x + rx, this.group.position.z + rz),
          this.group.position.z + rz,
          rand(-0.2, 0.2), rand(0, Math.PI), rand(-0.2, 0.2))) {
        continue;
      }
      // Fallback (no debris GLBs, e.g. mobile LOW; festival pieces): procedural box, instanced
      const rw = festival ? rand(.3, 1.1) : this.w * rand(0.3, 0.7);
      const rd = festival ? rand(.2, .7) : this.d * rand(0.3, 0.7);
      const rh = festival ? rand(.06, .18) : rand(1.2, 2.6);
      const own = _tintOf(this) != null ? new THREE.Color(_tintOf(this)) : _boxDebrisTint || this.body.material.color;
      _placeBoxRubble(world.scene, festival ? _stallCol(own) : own, rw, rh, rd,
        this.group.position.x + rand(-this.w / 4, this.w / 4),
        festival ? rh / 2 : rubSize * 0.15,
        this.group.position.z + rand(-this.d / 4, this.d / 4),
        rand(-0.2, 0.2), rand(0, Math.PI), rand(-0.2, 0.2));
    }

    if (world && !past) _setPieces(world, this);
    if (world) {
      if (past) { if (!fall && !this.sinks) _fellOn(world, { b: this, x: this.group.position.x, z: this.group.position.z, w: this.w, d: this.d, h: this.h, size: 0, color: null }); }
      else if (fall && fall.struct) {
        // (the blow that breaks it; the rest of its show is its pieces')
        world.spawnExplosion(new THREE.Vector3(st.x - st.blowX * this.w * 0.3, Math.min(st.H * 0.3, 9), st.z - st.blowZ * this.d * 0.3), 0.9 + fall.size * 1.3);
        world.tremble?.(0.5 + fall.size * 0.7, 0.5);
        world.onBuildingFalling?.(this, fall.size);
        if (st.undermined && !st.low) world.onStructStyle?.('undermined', this, st.undermined);
      } else if (fall && !fall.squash) _fallBegin(world, fall);   // (its effects come in stages, as each section goes)
      else {
        world.tremble?.(festival ? .16 : ruin ? .2 + Math.min(.35, this.h * .06) : .9 + Math.min(.7, this.h / 40), festival ? .18 : ruin ? .25 : .7);
        // Fireballs, flying debris, the dust plume and ring, the burning column:
        // queued, and built a few buildings per frame (_drainCollapseFx). A crushed
        // low building gets a show its own size (_squashFx).
        _queueCollapseFx(world, this, ruin);
      }
      world.onBuildingDestroyed?.(this);
      world.onFall?.(this, fall); // (an online host tells the guest how)
    }
    if (fall && fall.obj) return;   // (a landmark built as its own meshes: removed and freed when its fall ends)

    // remove building from scene
    this.group.parent && this.group.parent.remove(this.group);
    // ...and free its own geometry (procedural bodies, landmark parts: the
    // fountain's jets, basins, rims), as _teardownScene would have. Removed
    // here, teardown never saw them: ~10-30 geometries leaked per restart
    // after a finisher's collapses. Template / shared geometry stays.
    this.group.traverse((n) => {
      const g = n.geometry;
      if (g && !g.userData.template && !g.userData.shared) g.dispose();
    });
  }
}

// ---- Collapse effects queue ----
// A collapse used to build its whole show inside collapse(): 3 explosions (two
// on setTimeout), 16-25 flying chunks, 8 dust puffs, a shock ring and a smoke
// column. One building is fine; an ultimate, a finisher or a body thrown
// through a block brings down 5-300 in the same frame, and that frame (and the
// two timer bursts after it) was the game's worst spike: 39 ms on a desktop,
// 130-440 ms at 4x CPU slowdown. Now collapse() does the structural part at
// once (instances hidden, grid, rubble, score) and queues the show:
//  - the first _FX_INLINE collapses of a frame still get theirs in the same
//    call, so one or two buildings behave exactly as before;
//  - the rest are built by the city animator, oldest first, for at most
//    _FX_BUDGET_MS per frame (always at least one);
//  - when a burst leaves a backlog, the buildings at its head get a cheaper
//    show: the effect and debris caps kept only ~15 buildings' worth on screen
//    anyway, and dropped the rest after they had been paid for.
// The follow-up explosions run on game time (world.time), so they hold during
// hit-stop and pause and stretch with slow motion, and a restart drops them.
const _FX_INLINE = isMobile ? 1 : 2;           // collapses per frame that get their effects inside collapse()
const _FX_BUDGET_MS = isMobile ? 2.5 : 1.5;    // per frame, for the queued ones
const _FX_FULL_BACKLOG = isMobile ? 3 : 8;     // jobs waiting behind this one: up to here the full show,
const _FX_MID_BACKLOG = isMobile ? 8 : 24;     // up to here a reduced one, beyond it a fireball and (below) a ring
const _FX_RING_BACKLOG = isMobile ? 30 : 80;
const _FX_STALE = 0.6;                         // s of game time in the queue after which a job is only worth the cheap show
const _fxJobs = [];       // waiting for their main burst: { x, z, w, d, h, color, t }
const _fxLater = [];      // follow-up explosions: { x, y, z, scale, at }
let _fxHead = 0;
let _fxInlineT = -1, _fxInlineN = 0;
const _fxV = new THREE.Vector3();

/** A building's stone (0xRRGGBB, or null). On most levels a getter that looks the model up in a list; a collapse asks a dozen times. */
function _tintOf(b) {
  if (b._tint === undefined || b._tintFor !== b.glbUrl) { b._tintFor = b.glbUrl; b._tint = b.debrisTint ?? null; }
  return b._tint;
}
/** What a stall is in pieces: canvas, boards and poles, with some of its colour left in one of three. (It was all of it slabs of
 *  the stall's own paint: bright purple blocks on the grass.) */
const _STALL = [0xa89f8c, 0x7d6a50, 0x4d5054, 0x8f8878]; const _stallCol = (c) => { const g = new THREE.Color(_STALL[Math.floor(Math.random() * _STALL.length)]); return Math.random() < 0.33 ? g.lerp(c, 0.2) : g; };
function _queueCollapseFx(world, b, squash = false) {
  const t = typeof world.time === 'number' ? world.time : 0;
  const kp = world.kaijuPos; // chunks fly away from the kaiju
  _fxJobs.push({ x: b.group.position.x, z: b.group.position.z, w: b.w, d: b.d, h: b.h, color: _tintOf(b) != null ? new THREE.Color(_tintOf(b)) : _boxDebrisTint || b.body.material.color, tint: _tintOf(b), t,
    b, fest: !!b.fest, fence: !!b.isFence, metal: b.destructionMaterial === 'metal', squash, kx: kp ? kp.x : NaN, kz: kp ? kp.z : NaN });
  if (_fxInlineT !== t) { _fxInlineT = t; _fxInlineN = 0; }
  if (_fxJobs.length - _fxHead === 1 && _fxInlineN < _FX_INLINE) {
    _fxInlineN++;
    _collapseFx(world, _fxJobs[_fxHead++], 2);
    _fxJobs.length = 0; _fxHead = 0;
  }
}

/** The queued collapses' effects, within the frame's budget, and the
 *  follow-up explosions that have come due. Called once per frame. */
function _drainCollapseFx(world) {
  const now = typeof world.time === 'number' ? world.time : 0;
  for (let i = _fxLater.length - 1; i >= 0; i--) {
    const e = _fxLater[i];
    if (e.at > now) continue;
    _fxLater[i] = _fxLater[_fxLater.length - 1]; _fxLater.pop();
    world.spawnExplosion(new THREE.Vector3(e.x, e.y, e.z), e.scale);
  }
  if (_fxHead >= _fxJobs.length) return;
  const t0 = performance.now();
  do {
    const backlog = _fxJobs.length - _fxHead - 1;
    const j = _fxJobs[_fxHead++];
    const stale = now - j.t > _FX_STALE;
    _collapseFx(world, j, backlog > _FX_MID_BACKLOG || stale ? (backlog > _FX_RING_BACKLOG ? -1 : 0) : (backlog > _FX_FULL_BACKLOG ? 1 : 2));
  } while (_fxHead < _fxJobs.length && performance.now() - t0 < _FX_BUDGET_MS);
  if (_fxHead >= _fxJobs.length) { _fxJobs.length = 0; _fxHead = 0; }
}

/** A new city (restart, level switch): nothing of the old one is owed. */
function _resetCollapseFx() {
  _fxJobs.length = 0; _fxLater.length = 0; _fxHead = 0; _fxInlineT = -1; _fxInlineN = 0;
  _resetFalls();
}

/** One collapsed building's show. level 2: all of it (what collapse() always
 *  built). 1: one follow-up explosion, half the chunks and dust puffs.
 *  0: the fireball and the dust ring. -1: the fireball. */
function _collapseFx(world, j, level) {
  if (j.squash) { _squashFx(world, j, level); return; }
  const now = typeof world.time === 'number' ? world.time : 0;
  // Festival fabric and truss collapse into dust and sparks, not a row of
  // petrol fireballs. Masonry keeps the larger explosive silhouette (one
  // fireball; the staggered follow-ups are gone).
  const festival = j.fest;
  if (!festival) world.spawnExplosion(new THREE.Vector3(j.x, j.h / 2, j.z), 1.6 + Math.min(2.0, j.h / 30));
  else if (j.metal) world.spawnSparks(new THREE.Vector3(j.x, j.h / 2, j.z), 12);
  const spread = Math.max(1.5, Math.min(24, Math.hypot(j.w, j.d) * .65));
  if (level >= 0) {
    // Ground dust ring
    world.spawnShockwave(new THREE.Vector3(j.x, 0, j.z), festival ? 0xc4b18a : 0xaa8866, spread * 1.6);
  }
  if (level < 1) return;

  // Lots of debris chunks for satisfying spray
  const useGLBDebris = !festival && _debrisTemplates.length > 0;
  // More, smaller pieces with the v2 kit (facade panels, rebar, beams, glass)
  let chunks = 10 + Math.floor(Math.random() * 4) + Math.min(6, Math.floor(j.h / 15)) + (useGLBDebris ? 6 : 0);
  if (festival) chunks = j.fence ? 3 : 6;
  if (level < 2) chunks = Math.ceil(chunks / 2);
  let awayX = j.x - j.kx, awayZ = j.z - j.kz;
  if (!(awayX === awayX)) { awayX = 0; awayZ = 0; } // no kaiju position (NaN)
  const awayL = Math.hypot(awayX, awayZ) || 1;
  // A frame's flying debris is capped (world.debrisRoom: the world keeps
  // only that many anyway); a lone collapse still gets every chunk
  const room = typeof world.debrisRoom === 'function' ? world.debrisRoom(chunks) : chunks;
  if (Number.isFinite(room)) chunks = room;
  _throwChunks(world, j, chunks, j.h * 0.2, j.h * 0.7, festival ? 5.5 : 16, awayX / awayL, awayZ / awayL);

  // Dust plume spreading from the base
  world.spawnDustBurst?.(new THREE.Vector3(j.x, 0, j.z), spread, festival ? 5 : (level >= 2 ? 9 : 5));
  if (!festival) _gritAt(world, j.x, j.h * 0.4, j.z, level >= 2 ? 24 : 10, Math.max(j.w, j.d) * 0.5, 8, [0.12, 0.45], j.color, level >= 2 ? 2 : 0);
  // Lingering smoke column visible from afar
  if (!festival) world.spawnSmokeColumn?.(_fxV.set(j.x, 0, j.z).clone(), j.h);
}

/** A low building crushed where it stands (_startFall squash): no fireball the size of a block,
 *  but its own: a puff of its dust, crumbs and tiles thrown off its walls the size of its
 *  storeys, a spark or two, and now and then a gas main going up. Same levels as _collapseFx. */
function _squashFx(world, j, level) {
  const big = Math.max(j.w, j.d);
  if (level >= 1 && Math.random() < 0.2) world.spawnExplosion(new THREE.Vector3(j.x, j.h * 0.6, j.z), 0.35 + Math.min(0.45, big / 28));
  if (level >= 0) world.spawnDustBurst?.(new THREE.Vector3(j.x, 0, j.z), Math.max(2.5, big * 0.9 + 1.5), level >= 2 ? 6 : 3);
  if (level < 1) return;
  if (level >= 2) world.spawnSparks(new THREE.Vector3(j.x, j.h * 0.5, j.z), 4);
  _gritAt(world, j.x, j.h * 0.7, j.z, level >= 2 ? 10 + Math.min(14, Math.round(big)) : 5, big * 0.45, 4 + j.h, [0.08, Math.min(0.3, 0.1 + big * 0.02)], j.color, level >= 2 ? 1 : 0);
  let awayX = j.x - j.kx, awayZ = j.z - j.kz;
  if (!(awayX === awayX)) { awayX = 0; awayZ = 0; }
  const awayL = Math.hypot(awayX, awayZ) || 1;
  let chunks = level >= 2 ? 4 + Math.min(6, Math.round(big / 3.5)) : 2;
  const room = typeof world.debrisRoom === 'function' ? world.debrisRoom(chunks) : chunks;
  if (Number.isFinite(room)) chunks = room;
  _throwChunks(world, j, chunks, j.h * 0.35, j.h * 1.05, 5 + j.h * 1.5, awayX / awayL * 0.6, awayZ / awayL * 0.6, 0.7, [0.22, THREE.MathUtils.clamp(0.25 + big * 0.1, 0.45, 1.6)]);
  if (level >= 2) world.spawnSmoke?.(new THREE.Vector3(j.x, j.h * 0.5 + 0.5, j.z), 0.5 + Math.min(0.9, big * 0.07));
}

/** n small pieces of b's wall break off at `at` and fly out along (ox, oz), a unit vector: the
 *  chips of a blow, the burst of a hole opening, the crumbs of a hole that keeps crumbling.
 *  size: [min, max] u; speed: how hard they leave; spread: how far along the wall (and up
 *  and down it) they start. Counts against the frame's debris room like every flying chunk. */
function _shed(world, b, at, n, ox, oz, size, speed, spread = 0) {
  if (!world.scene || !world.debris || b.fest || b.isFence) return 0;
  const room = typeof world.debrisRoom === 'function' ? world.debrisRoom(n) : n;
  if (Number.isFinite(room)) n = room;
  const color = _tintOf(b) != null ? _shedCol.set(_tintOf(b)) : _boxDebrisTint || (b.body && b.body.material.color) || _coreWhite;
  for (let i = 0; i < n; i++) {
    const sz = vrand(size[0], size[1]);
    const m = (_debrisTemplates.length ? _cloneDebris(sz, _pickDebrisTemplate(_tintOf(b), true)) : null)
      || _boxDebris(color, sz, sz * vrand(0.3, 0.7), sz * vrand(0.5, 1));
    _ofIt(m, b);
    const along = vrand(-spread, spread);
    m.position.set(at.x - oz * along + ox * 0.2, Math.max(0.3, at.y + vrand(-spread, spread) * 0.8), at.z + ox * along + oz * 0.2);
    m.rotation.set(vrand(0, Math.PI), vrand(0, Math.PI), vrand(0, Math.PI));
    const u = m.userData, v = speed * vrand(0.45, 1.1);
    (u.vel || (u.vel = new THREE.Vector3())).set(ox * v + vrand(-1.5, 1.5), speed * vrand(0.05, 0.55), oz * v + vrand(-1.5, 1.5));
    (u.angVel || (u.angVel = new THREE.Vector3())).set(vrand(-6, 6), vrand(-6, 6), vrand(-6, 6));
    u.life = 4.5;
    u.landed = false; u.sunk = false; u.rest = false; u.dusted = false; u.s0 = null;
    world.scene.add(m);
    world.debris.push(m);
  }
  return n;
}
const _shedCol = new THREE.Color();
/** Grit (grit.js) and glass (the shared glowing particles, world.spawnGlass) off a break: n grit
 *  shards round `at` within `spread`, `glass` glints from the facade. color: the stone. */
const _gV = new THREE.Vector3();
function _gritAt(world, x, y, z, n, spread, speed, size, color, glass = 0, dir = null) {
  if (!world.scene) return;
  emitGrit(world.scene, _gV.set(x, y, z), n, { spread, speed: [speed * 0.3, speed], up: [-0.5, speed * 0.6], size, color, dir });
  for (let k = 0; k < glass; k++) {
    const a = vrand(0, Math.PI * 2);
    world.spawnGlass?.(new THREE.Vector3(x + Math.cos(a) * spread, y + vrand(-0.5, 1.5), z + Math.sin(a) * spread), 5);
  }
}

/** Throw n chunks of the building j (a collapse job: x, z, w, d, h, color, tint, fest) from
 *  heights y0..y1, up at about `up` u/s and away along (ax, az). A chunk's size follows the
 *  building's (a tower sheds slabs, a shop bricks) and, where the kit allows, its stone. */
function _throwChunks(world, j, n, y0, y1, up, ax, az, out = 1, sizes = null) {
  const festival = j.fest, useGLBDebris = !festival && _debrisTemplates.length > 0;
  const big = Math.max(j.w, j.d), tall = Math.min(1.5, 0.85 + j.h / 90);
  for (let i = 0; i < n; i++) {
    // Capped in world units so wide GLB footprints don't throw kaiju-sized chunks
    // (sizes: [min, max] u, for a low building's crumbs)
    const targetSize = sizes ? vrand(sizes[0], sizes[1]) : useGLBDebris
      ? THREE.MathUtils.clamp(big * vrand(0.04, 0.12) * tall, 0.8, 4.5)
      : big * vrand(0.25, 0.65);
    let m;
    if (useGLBDebris) m = _cloneDebris(targetSize, _pickDebrisTemplate(j.tint, true));
    if (!m) {
      // Fallback to a procedural box if GLBs not loaded (pooled, see _boxDebris)
      m = festival ? _boxDebris(_stallCol(j.color), vrand(.12, .4) * (Math.random() < 0.4 ? 0.4 : 1), vrand(.03, .09), vrand(.4, 1.3))
        : sizes ? _boxDebris(j.color, targetSize, targetSize * vrand(0.3, 0.7), targetSize * vrand(0.5, 1))
        : _boxDebris(j.color, j.w * vrand(0.18, 0.55), j.h * vrand(0.08, 0.32), j.d * vrand(0.18, 0.55));
    }
    _ofIt(m, j.b);
    // (from the walls, not the middle: the faces are what breaks off)
    const edge = Math.random() < 0.5, sx = Math.random() < 0.5 ? -1 : 1, sz = Math.random() < 0.5 ? -1 : 1;
    const px = edge ? sx * j.w * 0.46 : vrand(-j.w / 2.2, j.w / 2.2), pz = edge ? vrand(-j.d / 2.2, j.d / 2.2) : sz * j.d * 0.46;
    m.position.set(j.x + px, vrand(y0, y1), j.z + pz);
    m.rotation.set(vrand(0, Math.PI), vrand(0, Math.PI), vrand(0, Math.PI));
    const u = m.userData, ol = Math.hypot(px, pz) || 1;
    (u.vel || (u.vel = new THREE.Vector3())).set(vrand(-4, 4) + ax * 7 + px / ol * 6 * out, up * vrand(0.6, 1.35), vrand(-4, 4) + az * 7 + pz / ol * 6 * out);
    (u.angVel || (u.angVel = new THREE.Vector3())).set(vrand(-5, 5), vrand(-5, 5), vrand(-5, 5));
    u.life = 6.5; u.big = targetSize >= 2.2;
    u.landed = false; u.sunk = false; u.rest = false; u.dusted = false; u.s0 = null; // a reused chunk's last flight
    world.scene.add(m);
    world.debris.push(m);
  }
}

// ---- The fall ----
// A destroyed building used to vanish in a fireball. Now it comes down: its own model is
// drawn as up to five storey-bands (the carve shader's boxes: one-instance copies of its
// meshes, each seen through its own band, the break jogged and charred), and the bands give
// way from the bottom: each is crushed flat in turn while the stack above rides down on it
// and leans away from whatever hit it. Dust, chunks and a kick of the camera come with every
// band, the ring, plume and smoke column when the last one lands; the flattened stack then
// settles into the rubble. Time, dust, chunks and shake all follow the building's size.
// Caps: a handful of buildings fall in pieces at once (each band is a draw per mesh); the
// rest of a burst sink and flatten as one mass (their instance matrices: no extra draws);
// past that they are squashed (below). Fences and festival kit go at once.
const _FALL_PIECE_MESHES = isMobile ? 14 : 110;  // band and block meshes in the scene at once
const _FALL_MAX = isMobile ? 12 : 44;            // buildings falling at once, either way
// Low buildings (houses, shops, garages: under _SQUASH_H, most of a city) and the falls past
// _FALL_MAX are squashed: crushed in place on their own instance matrices (no draws of their
// own, so a stomp can flatten a street of them at once) and, the low ones, left lying flattened.
const _SQUASH_H = 5;                             // u: lower than this is a squash, not a fall in bands
const _SQUASH_MAX = isMobile ? 70 : 240;         // squashes animating at once (past it a low one is crushed flat in the same frame)
let _squashN = 0;
const _FALL_HOLD = 1.5, _FALL_SETTLE = 1.4;      // s the wreckage lies, then sinks away
const _falls = [];
let _fallMeshes = 0;
const _fallVAO = new Map();   // a building mesh's geometry -> our spare copies (each its own vertex array object)
const _fM = new THREE.Matrix4(), _fM2 = new THREE.Matrix4(), _fQ = new THREE.Quaternion();
const _fAx = new THREE.Vector3(), _fV = new THREE.Vector3(), _fS = new THREE.Vector3();
const _FBIG = 1e5;
const _FALL_TOPPLE = 0.45;
/** How far past its footprint a building's pieces reach: a model may hold parts far off (some San Francisco
 *  heroes), which must not fall with it or end up in its wreckage. */
const _reach = (f) => Math.max(2, 0.15 * Math.max(f.w, f.d));
const _STUMP_H = 36;                              // u: a tower this tall leaves its foot standing (2.3)                       // of slender towers go over sideways rather than straight down
const _FALL_CORES = isMobile ? 260 : 3000;        // boxes of blocks' insides at once (one instanced mesh: one draw)
let _core = null;   // { im, free: [slot, ...], scene, hi: one past the highest slot ever in use }
/** The inside of a block: a box of bare floors and columns, a little within the walls, so a
 *  block lying in the street is solid and not a shell to see through. All of them are one
 *  instanced mesh. Returns a slot, or -1 when they are all out. */
function _coreSlot(world) {
  _makeCores(world.scene);
  if (!_core.free.length) return -1;
  const slot = _core.free.pop();
  if (slot >= _core.hi) _core.im.count = _core.hi = slot + 1;
  _core.im.visible = true;
  return slot;
}
/** A slot's box is gone. The last one out takes the mesh with it: nothing to draw until the next. */
function _freeCore(slot) {
  _core.im.setMatrixAt(slot, _zeroMatrix);
  _core.free.push(slot);
  if (_core.free.length >= _FALL_CORES) { _core.im.count = _core.hi = 0; _core.im.visible = false; }
}
/** Some slots' matrices changed: only the part of the buffer ever in use goes up (a falling tower
 *  moves its boxes every frame, and the whole of it is 190 KB). */
function _coresMoved() {
  const a = _core.im.instanceMatrix;
  a.clearUpdateRanges(); a.addUpdateRange(0, _core.hi * 16);
  a.needsUpdate = true;
}
function _makeCores(scene) {
  if (_core && _core.scene !== scene) _dropCores();
  if (!_core) {
    const W = 16, H = 64, px = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      // (dark rooms, a pale slab every eighth row, a column every eighth pixel)
      const slab = y % 8 < 2, col = x % 8 === 0, v = (slab ? 132 : col ? 96 : 34) + ((x * 7 + y * 13) % 5) * 4, o = (y * W + x) * 4;
      px[o] = v; px[o + 1] = v * 0.97; px[o + 2] = v * 0.93; px[o + 3] = 255;
    }
    const map = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map }), _FALL_CORES);
    for (let i = 0; i < _FALL_CORES; i++) { im.setMatrixAt(i, _zeroMatrix); im.setColorAt(i, _coreWhite); }
    im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = true; im.userData.fallCore = true;
    im.count = 0; im.visible = false;
    scene.add(im);
    _core = { im, free: Array.from({ length: _FALL_CORES }, (_, i) => _FALL_CORES - 1 - i), scene, hi: 0 };
  }
}
const _coreWhite = new THREE.Color(1, 1, 1), _coreCol = new THREE.Color();
function _dropCores() {
  if (!_core) return;
  const im = _core.im;
  im.parent && im.parent.remove(im);
  im.material.map.dispose(); im.material.dispose(); im.geometry.dispose(); im.dispose();
  _core = null;
}
// ---- Pieces: a building's mesh seen through the boxes of the tear shader (a band, a block, a
// damaged wall). A finished one waits in a pool for the next building of such a material:
// a fresh material each cost three 0.1 ms on its first draw (its uniforms copied, its program
// looked up) on top of the copy itself, and the first frame of an ultimate makes a hundred.
// All the pieces of one building's mesh share one vertex array and one instance matrix.
const _pieces = new Map();   // _pieceKey of a building's material -> its spares
let _pieceKeys = new WeakMap();
/** The building materials' defines have changed (winterSnow.js): their keys are read again. (The spares of a building's pieces,
 *  _stMats, go from one city to the next by these: a wall in summer came back with snow on it.) */
export function forgetPieceKeys() { _pieceKeys = new WeakMap(); }
/** What decides a material's shader program: pieces of two materials that agree in all of this can stand in for each
 *  other (everything else is a uniform, and _takePiece copies those). Every flag, text and texture slot it has, and
 *  which of its numbers are not 0: more than three looks at, never less. */
function _pieceKey(mat) {
  let key = _pieceKeys.get(mat);
  if (key !== undefined) return key;
  const { uuid, name, userData, version, defines, ...rest } = mat, exact = /^(side|blending|blend|depthFunc|normalMapType|combine|depthPacking|stencil|precision)/;
  // (a shader hook may bring uniforms of its own: only with itself)
  key = mat.type + '|' + (mat.onBeforeCompile === THREE.Material.prototype.onBeforeCompile ? '' : mat.uuid) + '|' + JSON.stringify(defines || null);
  for (const k of Object.keys(rest).sort()) {
    const v = rest[k];
    if (v && v.isTexture) key += `|${k}:${v.mapping},${v.channel},${v.colorSpace},${v.isVideoTexture === true},${v.type},${v.format}`;
    else if (typeof v === 'number') { if (exact.test(k)) key += `|${k}=${v}`; else if (v !== 0) key += '|' + k; }
    else if (typeof v === 'boolean' || typeof v === 'string') key += `|${k}=${v}`;
  }
  _pieceKeys.set(mat, key);
  return key;
}
/** A building's meshes (near: [{ im, m0 }, ...]) about to be drawn as pieces. */
function _readyNear(near) {
  for (const s of near) {
    const g = s.im.geometry;
    let spare = _fallVAO.get(g);
    if (!spare) _fallVAO.set(g, spare = []);
    s.g = spare.pop() || _ownVAO(g);
    s.at = new THREE.InstancedBufferAttribute(new Float32Array(16), 16);
    s.m0.toArray(s.at.array);
  }
}
function _doneNear(near) {
  for (const s of near) {
    // (what stood on its roof, roofKit.js: one mesh made for this building alone. Nobody else can use a copy of it)
    if (s.im.isKit) { if (s.g) { _fallVAO.delete(s.im.geometry); _vaoCopies.delete(s.g); s.g.dispose(); s.im.release(); } } else if (s.g) _fallVAO.get(s.im.geometry)?.push(s.g);
    s.g = null;
  }
}
/** One piece of building mesh s (after _readyNear): an InstancedMesh, its boxes in userData.carve (all of them empty). */
function _takePiece(s, both = false) {
  const src = s.im.material, key = (both ? '2' : '1') + _pieceKey(src);
  let spare = _pieces.get(key);
  if (!spare) _pieces.set(key, spare = []);
  let im = spare.pop();
  if (im) {
    const U = im.userData.carve, defines = im.material.defines;
    im.material.copy(src);   // (as it is now: the light may have changed. Its defines are the piece's own: copy() resets them)
    im.material.defines = defines;
    im.geometry = s.g;
    for (let i = 0; i < 3; i++) { U.uCarveMin.at[i].setScalar(_FBIG); U.uCarveMax.at[i].setScalar(-_FBIG); }
    U.uCarveG0.value.w = 0; // (it has power: _stFoot)
    im.matrix.identity(); im.matrixWorld.identity();
  } else {
    const U = carveUniforms();
    im = new THREE.InstancedMesh(s.g, carveCloneMat(src, U), 1);
    im.matrixAutoUpdate = false;
    im.userData.carve = U; im.userData.spare = spare;
  }
  im.material.side = both ? THREE.DoubleSide : src.side;   // (both: through a hole the far wall is seen from within, dark; see the tear shader)
  im.instanceMatrix = s.at;
  im.receiveShadow = s.im.receiveShadow;
  im.castShadow = false;
  return im;
}
/** It casts a shadow with the same boxes. */
function _castPiece(im) {
  im.castShadow = true;
  if (!im.customDepthMaterial) im.customDepthMaterial = carveDepthMat(im.userData.carve);
}
function _givePiece(im) {
  im.removeFromParent();
  im.userData.fallBand = im.userData.fallDamage = false;
  im.userData.spare.push(im);
}
function _dropPieces() {
  for (const spare of _pieces.values()) for (const im of spare) { im.material.dispose(); im.customDepthMaterial?.dispose(); im.dispose(); }
  _pieces.clear();
}
/** The triangles of f's own meshes in world space, as they stood (once a fall; null: too many to be worth it). */
function _fallTris(f) {
  if (f.tris === undefined) f.tris = _nearTris(f.near);
  return f.tris;
}
function _nearTris(near) { return _tooDetailed(near) ? null : near.map(_meshTris); }
/** (a very detailed one is a frame's work on its own: _structFor) */
function _tooDetailed(near) {
  let n = 0;
  for (const s of near) { const g = s.im.geometry; n += (g.index ? g.index.count : g.attributes.position.count); }
  return n > (isMobile ? 36000 : 175000);
}
// (one mesh's: V, its vertices; ix, the triangles' corners in it, or null: in order. An ultimate asks this of
// a dozen buildings in one frame, so nothing is copied out per triangle)
function _meshTris(s) {
  const g = s.im.geometry, pos = g.attributes.position, m = pos.count, V = new Float32Array(m * 3);
  const il = pos.isInterleavedBufferAttribute, a = il ? pos.data.array : pos.array, st = il ? pos.data.stride : pos.itemSize, o0 = il ? pos.offset : 0;
  const e = s.m0.elements, div = !pos.normalized || a instanceof Float32Array ? 1 : a instanceof Int16Array ? 32767 : a instanceof Int8Array ? 127 : a instanceof Uint16Array ? 65535 : a instanceof Uint8Array ? 255 : 0;
  if (div) for (let i = 0, v = 0, p = o0, least = div > 1 ? -1 : -Infinity; i < m; i++, p += st) {
    const x = Math.max(a[p] / div, least), y = Math.max(a[p + 1] / div, least), z = Math.max(a[p + 2] / div, least);
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    V[v++] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; V[v++] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; V[v++] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  } else for (let i = 0, v = 0; i < m; i++) {
    _fV.fromBufferAttribute(pos, i).applyMatrix4(s.m0);
    V[v++] = _fV.x; V[v++] = _fV.y; V[v++] = _fV.z;
  }
  return { V, ix: g.index ? g.index.array : null, n: g.index ? g.index.count : m };
}
/** Where the line z = c (alongX) or x = c crosses the outline: the places along it, in order. */
function _crossings(segs, alongX, c) {
  const out = [];
  for (let i = 0; i < segs.length; i += 4) {
    const a0 = alongX ? segs[i + 1] : segs[i], b0 = alongX ? segs[i + 3] : segs[i + 2];
    if ((a0 > c) === (b0 > c)) continue;
    const a1 = alongX ? segs[i] : segs[i + 1], b1 = alongX ? segs[i + 2] : segs[i + 3];
    out.push(a1 + (c - a0) / (b0 - a0) * (b1 - a1));
  }
  return out.sort((p, q) => p - q);
}
/** The building's outline at height y: where its triangles cross that level, as plan segments (x, z, x, z ...). */
function _outlineAt(tris, y) {
  const out = [], c = [0, 0, 0];
  for (const { V, ix, n: count } of tris) for (let i = 0; i + 2 < count; i += 3) {
    const c0 = (ix ? ix[i] : i) * 3, c1 = (ix ? ix[i + 1] : i + 1) * 3, c2 = (ix ? ix[i + 2] : i + 2) * 3;
    const up = V[c0 + 1] > y;
    if (up === V[c1 + 1] > y && up === V[c2 + 1] > y) continue;   // (nearly all: they do not cross it)
    c[0] = c0; c[1] = c1; c[2] = c2;
    let n = 0, px = 0, pz = 0;
    for (let e = 0; e < 3; e++) {
      const a = c[e], b = c[(e + 1) % 3], ya = V[a + 1], yb = V[b + 1];
      if ((ya > y) === (yb > y)) continue;
      const t = (y - ya) / (yb - ya), x = V[a] + (V[b] - V[a]) * t, z = V[a + 2] + (V[b + 2] - V[a + 2]) * t;
      if (n++) out.push(px, pz, x, z); else { px = x; pz = z; }
    }
  }
  return out;
}
/** The longest stretch of the line z = const, between x0 and x1, that is inside the outline
 *  (its walls crossed in pairs), into _iv; false: none. */
const _iv = [0, 0], _xs = [];
function _scanIn(segs, z, x0, x1) {
  _xs.length = 0;
  for (let i = 0; i < segs.length; i += 4) {
    const az = segs[i + 1], bz = segs[i + 3];
    if ((az > z) !== (bz > z)) _xs.push(segs[i] + (z - az) / (bz - az) * (segs[i + 2] - segs[i]));
  }
  _xs.sort((a, b) => a - b);
  // (a model made of several closed parts side by side has their shared walls twice: stretches that touch are one)
  let best = 0;
  for (let i = 0; i + 1 < _xs.length;) {
    let a = _xs[i], b = _xs[i + 1];
    i += 2;
    while (i + 1 < _xs.length && _xs[i] <= b + 0.06) { b = Math.max(b, _xs[i + 1]); i += 2; }
    a = Math.max(x0, a); b = Math.min(x1, b);
    if (b - a > best) { best = b - a; _iv[0] = a; _iv[1] = b; }
  }
  return best > 0;
}
/** The inside of the cell lo..hi as a few boxes: the cell in rows along x, each row as long as
 *  the building's outline (at two levels of the band) lets it be, so a plan that is turned,
 *  round, notched or stepped back is filled in steps that stay within its walls.
 *  Returns [x0, x1, z0, z1, ...]. */
function _coreRows(outA, outB, lo, hi, fine = false) {
  const out = [], cd = hi[2] - lo[2], R = fine ? THREE.MathUtils.clamp(Math.round(cd / 1.5), 2, 8) : THREE.MathUtils.clamp(Math.round(cd / 2.5), 2, 5), rd = cd / R;
  for (let r = 0; r < R; r++) {
    const z0 = lo[2] + r * rd, z1 = z0 + rd;
    let xa = lo[0], xb = hi[0], ok = true;
    for (const segs of [outA, outB]) for (const u of fine ? [0.25, 0.75] : [0.1, 0.5, 0.9]) {
      if (!ok) break;
      if (!_scanIn(segs, z0 + rd * u, xa, xb)) ok = false; else { xa = _iv[0]; xb = _iv[1]; }
    }
    if (ok && xb - xa > 0.8) out.push(xa, xb, z0, z1);
  }
  return out;
}
/** Falls in progress: { all, pieces (in bands), meshes (band meshes in the scene), bands (most in one fall), blocks } (tests). */
/** b's fall in progress, for tests: { ax, az, topple, crown, t0, lean } or null. */
export function fallOf(b) { const f = _falls.find((q) => q.b === b && !q.done); return f ? { ax: f.ax, az: f.az, topple: !!f.topple, crown: f.crown || 0, t0: f.t0, lean: f.lean } : null; }
export function getFallStats() { return { mains: _mains.length, burning: _burning.length, crowns: _falls.filter((f) => f.crown).length, critical: _crits.length, all: _falls.length, squashing: _falls.filter((f) => f.squash).length, ruins: _falls.filter((f) => f.ruin).length, pieces: _falls.filter((f) => f.bands).length, toppling: _falls.filter((f) => f.topple).length, cores: _falls.reduce((n, f) => n + (f.bands || []).reduce((k, b) => k + (b.blocks || []).reduce((c, q) => c + q.cores.length, 0), 0), 0), wrecks: _wrecks.length, scorched: _scorch ? _scorch.im.count - _scorch.free.length : 0, baking: _bakes.length, fading: _wrecks.filter((w) => w.fade >= 0).length, damaged: _dmgs.length, holes: _dmgs.reduce((n, d) => n + d.holes.length, 0), dmgMeshes: _dmgMeshes, dmgFill: _dmgs.reduce((n, d) => n + d.fill.length, 0), fires: _fires.length, wreckTris: _wrecks.reduce((n, w) => n + w.meshes.reduce((k, im) => k + im.geometry.attributes.position.count / 3, 0), 0), wreckCores: _wrecks.reduce((n, w) => n + w.cores.length, 0), coreSlots: _core ? _FALL_CORES - _core.free.length : 0, solid: _falls.reduce((n, f) => n + (f.bands || []).reduce((k, b) => k + (b.blocks ? b.blocks.filter((q) => q.cores.length).length : 0), 0), 0), meshes: _fallMeshes, bands: _falls.reduce((n, f) => Math.max(n, f.bands ? f.bands.length : 0), 0), blocks: _falls.reduce((n, f) => n + (f.bands || []).reduce((k, b) => k + (b.blocks ? b.blocks.length : 0), 0), 0) }; }

/** An online guest puts down what fell while he was not there (online/world.js): at once, with no show. */
const _isPast = (world) => world?.fallAs?.past === true;
function _startFall(world, b) {
  if (!world.scene || typeof world.time !== 'number' || b.fest || b.isFence || b._wound || !(b.h > 0)) return null;
  // (an online guest's falls as the host's did: the same way, over or down, begun at the same moment: online/world.js)
  const as = Number.isFinite(world.fallAs?.ax) ? world.fallAs : null;
  if (as && as.gone) return null;
  // (low, or a fall past the cap: squashed on its instance matrices, under a cap of its own)
  const squash = b.h < _SQUASH_H || _falls.length - _squashN >= _FALL_MAX;
  // (past the squash cap a low one is crushed flat in this frame, with no animation to run;
  // a tall one goes at once, as every building used to)
  const lowRuin = b.h < _SQUASH_H && !b.isBridge;
  const flatNow = squash && _squashN >= _SQUASH_MAX || _isPast(world);
  if (flatNow && !lowRuin) return null;
  const real = b.customMesh && b.customMesh !== _GLB_MARKER && b.customMesh.parent ? b.customMesh : null;
  const orig = (im, idx) => { const m = new THREE.Matrix4(); originalMatrix(b, im, idx, m); return m; };
  const slots = (b._glbSlots || []).map((s) => ({ im: s.im, idx: s.idx, m0: orig(s.im, s.idx) }));
  // (a stump whose crown has gone: as one mass it is its whole model squeezed to the stump's height)
  if (b._crownCut && b._h0) { const k = b._crownCut / b._h0; for (const s of slots) s.m0.premultiply(_fM2.makeScale(1, k, 1)); }
  const body = !slots.length && !real && b._bodyIM && b._bodyIndex >= 0 ? { im: b._bodyIM, idx: b._bodyIndex, m0: orig(b._bodyIM, b._bodyIndex) } : null;
  if (!slots.length && !real && !body) return null;
  const kp = world.kaijuPos, x = b.group.position.x, z = b.group.position.z;
  let ax = as ? as.ax : kp ? x - kp.x : NaN, az = as ? as.az : kp ? z - kp.z : NaN;
  if (!Number.isFinite(ax) || !Number.isFinite(az) || !(ax || az)) { ax = rand(-1, 1); az = rand(-1, 1) || 1; }
  const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
  // Undercut: most of its damage at the foot, from one side: it goes over toward that side (2.1)
  const tot = b._dmgTot || 0, sideL = Math.hypot(b._sideX || 0, b._sideZ || 0);
  const baseKick = tot > 0 && (b._baseDmg || 0) >= tot * 0.5 && sideL >= tot * 0.35;
  if (baseKick) { ax = b._sideX / sideL; az = b._sideZ / sideL; }
  if (as) { ax = as.ax; az = as.az; }
  const dm = b._dmg || null;
  const f = { b, scene: world.scene, world, holes: dm ? dm.holes : [], tris: dm && dm.tris ? dm.tris : undefined, x, z, w: b.w, d: b.d, h: b.h, t0: as ? as.t0 : world.time, ax, az, slots, body, obj: real, bands: null, stage: 0, landed: false, done: false,
    color: _tintOf(b) != null ? new THREE.Color(_tintOf(b)) : _boxDebrisTint || b.body.material.color, tint: _tintOf(b), fest: false,
    rng: _rnd, lean: rand(0.14, 0.3) * (_rnd() < 0.85 ? 1 : -0.5), twist: rand(-0.16, 0.16),
    flat: THREE.MathUtils.clamp(3.2 / b.h, 0.03, 0.16) };
  if (real) real.matrixAutoUpdate = true; // (a level may have frozen what never moves: it moves now, or it is razed and stands there whole)
  // In bands, if it is in view as its own meshes and the budget allows two or more
  const near = slots.filter((s) => !s.im.userData.lodFar);
  const shown = !squash && near.length && near.length <= 8 && near.every((s) => s.im.visible !== false && s.im.parent);
  // (a tower, over ~180 m, goes in more and shorter bands: up to nine, so it comes down floor group by floor group)
  let K = b.h >= 36 && !isMobile ? THREE.MathUtils.clamp(Math.round(b.h / 8.5), 5, 9) : THREE.MathUtils.clamp(Math.round(b.h / 11), 2, 5);
  if (shown) K = Math.min(K, Math.floor((_FALL_PIECE_MESHES - _fallMeshes) / near.length));
  if (shown && K >= 2) {
    f.bands = []; f.near = near;
    _readyNear(near);
    // A tower leaves its foot standing (docs/destruction-plan.md 2.3): band 0 is its lowest 10-22 %, it is never
    // crushed or broken, it stands through the fall and stays for good as wreckage (_endFall, _bakeWreck)
    // (a span of a bridge has none: the heap on its stump hung over the bay, as long as the span)
    const stumpH = b.h >= _STUMP_H && !b.hangs && K >= 4 && (!isMobile || b.h >= 50) && _rnd() < 0.75 && _fallTris(f) ? b.h * rand(0.1, 0.22) : 0;
    const cutAt = (i) => (i <= 0 ? 0 : i >= K ? b.h : stumpH ? stumpH + (b.h - stumpH) * (i - 1) / (K - 1) : b.h * i / K);
    for (let i = 0; i < K; i++) {
      const y0 = cutAt(i), y1 = cutAt(i + 1);
      const band = { y0, y1, i, hgt: y1 - y0, meshes: [], blocks: null, broke: !!(stumpH && !i), stub: !!(stumpH && !i), standing: !!(stumpH && !i), wob: rand(-1, 1), slip: rand(-1, 1) * Math.min(2.5, Math.min(b.w, b.d) * 0.07) };
      for (const s of near) {
        const im = _takePiece(s), U = im.userData.carve;
        U.uCarveMode.value = 2; U.uCarveGlow.value = 0.7;
        const m = _reach(f);
        U.uCarveMin.at[0].set(f.x - f.w / 2 - m, i ? y0 : -_FBIG, f.z - f.d / 2 - m); U.uCarveMax.at[0].set(f.x + f.w / 2 + m, i < K - 1 ? y1 : (b._crownCut ?? _FBIG), f.z + f.d / 2 + m);
        f.holes.forEach((h, j) => { U.uCarveMin.at[j + 1].copy(h.min); U.uCarveMax.at[j + 1].copy(h.max); });
        im.frustumCulled = false; im.userData.fallBand = true;
        if (!isMobile && s.im.castShadow) _castPiece(im);
        world.scene.add(im);
        band.meshes.push(im);
        _fallMeshes++;
      }
      f.bands.push(band);
    }
    // (out of the city's shared instanced meshes, near and far twins: it is its bands now)
    for (const s of slots) { s.im.setMatrixAt(s.idx, _zeroMatrix); s.im.instanceMatrix.needsUpdate = true; }
  }
  if (real) f.obj0 = { y: real.position.y, sy: real.scale.y, rx: real.rotation.x, rz: real.rotation.z };
  // Each band takes `crush` s to flatten and the next starts `step` s after it: a tower takes longer
  const n = f.bands ? f.bands.length : 3;
  f.step = 0.2 + Math.min(0.22, b.h / 260); f.crush = 0.42 + Math.min(0.5, b.h / 110);
  f.n = n; f.T = (n - 1) * f.step + f.crush;
  f.size = Math.min(1, (b.h + Math.max(b.w, b.d)) / 110);   // 0..1: a shop .. a skyscraper
  if (squash) {
    // Crushed where it stands: a jolt, then the roof caves and the walls burst out, it lists away
    // from the blow and settles a little into its own rubble. A low one stays like that (ruin);
    // a tall one past the cap, or a bridge, sinks away into its dust (the river) as before.
    f.squash = true; f.ruin = lowRuin;
    f.n = 2; f.step = 0.08;
    f.T = f.ruin ? 0.42 + Math.min(0.45, b.h * 0.07) : 0.9 + Math.min(1.1, b.h / 45);
    // (a ruin keeps ~1.5 u of itself above its foot, at most 70 % of it: the lot under it may be
    // raised, a curb or a pier deck 0.8 u up, and a 2.8 u shed crushed to a quarter went under the deck)
    // (on the ground a very low one goes further down: a cottage of 1.2 u kept its walls, windows and roof)
    f.flat = f.ruin ? b.ruinFlat ?? Math.max(rand(0.2, 0.32), Math.min(0.7, 1.5 / b.h, b.onWater ? 1 : 0.15 + 0.2 * b.h)) : THREE.MathUtils.clamp(3.2 / b.h, 0.03, 0.16);
    f.splay = f.ruin ? rand(1.05, 1.14) : 1.03;
    f.lean = rand(0.08, 0.26) * (_rnd() < 0.8 ? 1 : -1);
    f.roll = rand(0.04, 0.14) * (_rnd() < 0.5 ? 1 : -1);   // (and a little about the other axis: crumpled, not tipped as a block)
    if (f.ruin) {
      // (no further than lifts its edge by some of its own height: the walls of the FDR Memorial, 45 u long and 0.8 high,
      // stood up on end, five units into the sky)
      // (a broad low hall hardly at all: the Art Institute's front went down at one end as a ship does)
      const wide = Math.max(b.w, b.d, 0.1), most = (wide > b.h * 3 ? 0.22 : 0.8) * b.h / wide;
      f.lean = THREE.MathUtils.clamp(f.lean, -most, most); f.roll = THREE.MathUtils.clamp(f.roll, -most, most);
    }
    f.twist = rand(-0.12, 0.12);
    f.bed = f.ruin ? rand(0.03, 0.12) : 0;
    if (flatNow) {
      // Its last pose now (the landing's dust and fire come with it); it never joins the falls
      f.stage = f.n;
      _updateSquash(world, f, f.T + 1);
      _ruinCap(f); _ruinLies(f); _fellOn(world, f);
      f.done = true;
      return f;
    }
    f.counted = true;
    _squashN++;
  }
  // A slender tower in bands may go over sideways instead: its foot is crushed, the rest
  // turns about the far edge of the foot as one piece, away from the blow, and breaks into
  // blocks along the street where it lands (on whatever stands there: world.onTowerCrush).
  const over = f.bands && n >= 3 && b.h >= 28 && b.h >= Math.max(b.w, b.d) * 1.8 && (world.fallTopple ?? _rnd() < (baseKick ? 0.8 : _FALL_TOPPLE));
  if (as && f.bands ? as.topple : over) {
    f.topple = { e: (Math.abs(ax) * b.w + Math.abs(az) * b.d) * 0.42, t0: 0.3, D: 1.5 + Math.min(1.3, b.h / 55) };
    f.T = f.topple.t0 + f.topple.D; f.step = f.T / n;
  }
  _falls.push(f);
  _updateFall(world, f, 0);
  return f;
}

/** The first moment: the blow that breaks it (on the side it was hit from), then stage 0. */
function _fallBegin(world, f) {
  world.spawnExplosion(new THREE.Vector3(f.x - f.ax * f.w * 0.35, Math.min(f.h * 0.3, 9), f.z - f.az * f.d * 0.35), 0.9 + f.size * 1.3);
  _fallStage(world, f, 0);
  world.onBuildingFalling?.(f.b, f.size);
}
/** Band i has started to go (i = n: the last one is down). */
function _fallStage(world, f, i) {
  f.stage = i;
  if (f.squash) {
    // (its dust, chunks and flash came with the collapse, in the queued show: here only the landing)
    if (i < f.n) return;
    f.landed = true;
    if (f.ruin) {
      _ruinCap(f); _ruinLies(f); _fellOn(world, f);
      const big = Math.max(f.w, f.d);
      if (!(world.isWater && world.isWater(f.x, f.z))) addGroundDust(f.scene, f.x, f.z, big * 0.9 + 2, f.color);
      world.spawnDustBurst?.(_fV.set(f.x, 0, f.z).clone(), Math.max(2, big * 0.7 + 1), _falls.length > 30 ? 2 : 4);
      // Some of the crushed houses and shops catch fire (the fires' own cap keeps a street of them sane)
      if (Math.random() < 0.3) _addFire(world, f.x + vrand(-0.25, 0.25) * f.w, f.h * f.flat * 0.6, f.z + vrand(-0.25, 0.25) * f.d, THREE.MathUtils.clamp(big * 0.22, 0.7, 2.2), vrand(7, 13));
    }
    world.onBuildingFell?.(f.b, f.size);
    return;
  }
  const spread = Math.max(1.5, Math.min(24, Math.hypot(f.w, f.d) * .65));
  const busy = _falls.length > 10, at = _fV.set(f.x, 0, f.z);
  if (i >= f.n && f.topple) {
    // It has landed along the street: dust and sparks down its length, a harder kick, and what it fell on
    f.landed = true;
    const len = f.h - f.bands[0].hgt, wide = Math.max(f.w, f.d), e = f.topple.e, k = Math.max(2, Math.min(6, Math.round(len / Math.max(8, wide))));
    const pts = [];
    for (let j = 0; j < k; j++) pts.push(new THREE.Vector3(f.x + f.ax * (e + len * (j + 0.5) / k), 0, f.z + f.az * (e + len * (j + 0.5) / k)));
    for (const p of pts) {
      world.spawnDustBurst?.(p.clone(), wide * 0.9 + 4, busy ? 4 : 7);
      _gritAt(world, p.x, 1.5, p.z, busy ? 8 : 20, wide * 0.5, 7, [0.15, 0.5], f.color, busy ? 0 : 1, { x: f.ax * 0.4, z: f.az * 0.4 });
      if (!busy) world.spawnSparks(p.clone().setY(2), 6);
    }
    const mid = pts[pts.length >> 1];
    // (the street it fell along: split where it hit, coated in its dust)
    for (const p of pts) if (!(world.isWater && world.isWater(p.x, p.z))) addGroundDust(f.scene, p.x, p.z, wide * 1.4 + 6, f.color);
    { const ax = Math.abs(f.ax), az = Math.abs(f.az); towerLies(world, f.x + f.ax * (e + 1), f.z + f.az * (e + 1), f.x + f.ax * (e + len), f.z + f.az * (e + len), ax * f.d + az * f.w, len * Math.sqrt(loadOf(_bulkOf(f.b))), f.b); }
    if (!f.crown) _fellOn(world, f, 0.6);
    world.spawnShockwave(mid.clone(), 0xaa8866, Math.max(spread, len * 0.55) * 1.4);
    world.spawnSmokeColumn?.(mid.clone(), Math.max(10, wide * 1.2));
    world.spawnDustHaze?.(mid.clone(), Math.max(14, len * 0.45 + wide), 8 + f.size * 2);
    world.spawnSmokeColumn?.(at.clone(), Math.max(8, wide));
    world.tremble?.(1.0 + f.size * 1.1, 0.6 + f.size * 0.4);
    world.onBuildingFell?.(f.b, f.size);
    _crushNow = true;
    // (a crown lands on the street, not on the stump it broke from)
    if (f.crown) f.b._noCrush = true;
    try { world.onTowerCrush?.(f.b, pts, wide * 0.55 + 2, 90 + f.h * 3); } finally { _crushNow = false; f.b._noCrush = false; }
    return;
  }
  if (f.topple && i > 0) {
    // (going over: the foot grinds)
    if (!busy) world.spawnDustBurst?.(at.clone(), spread * 0.6, 3);
    world.tremble?.(0.15 + f.size * 0.2, 0.2);
    return;
  }
  if (i >= f.n) {
    f.landed = true;
    world.spawnShockwave(at.clone(), 0xaa8866, spread * (1.5 + f.size * 0.6));
    world.spawnDustBurst?.(at.clone(), spread * (1.1 + f.size * 0.5), busy ? 6 : 9 + Math.round(f.size * 5));
    world.spawnSmokeColumn?.(at.clone(), Math.max(10, f.h * 0.6));
    // (a block or a tower: its dust hangs over the street for a while, and settles on it)
    if (f.size >= 0.3) world.spawnDustHaze?.(at.clone(), spread * (1.2 + f.size), 7 + f.size * 2);
    if (!(world.isWater && world.isWater(f.x, f.z))) {
      if (f.size >= 0.2) addGroundDust(f.scene, f.x, f.z, spread * (1.4 + f.size) + 3, f.color);
      _fellOn(world, f);
    }
    world.tremble?.(0.7 + f.size * 0.9, 0.5 + f.size * 0.4);
    world.onBuildingFell?.(f.b, f.size);
    return;
  }
  // (a band going: dust rolls out along the street, chunks burst from the walls at the crush line)
  if (!busy || i === 0) world.spawnDustBurst?.(at.clone(), spread * (0.55 + 0.45 * i / f.n), 4 + Math.round(f.size * 4));
  const pileTop = f.h * f.flat * i / f.n + 1;
  let chunks = Math.round((5 + f.size * 9 + (_debrisTemplates.length ? 3 : 0)) * (busy ? 0.5 : 1));
  const room = typeof world.debrisRoom === 'function' ? world.debrisRoom(chunks) : chunks;
  if (Number.isFinite(room)) chunks = room;
  _throwChunks(world, f, chunks, pileTop, pileTop + Math.max(3, f.h / f.n * 0.6), 9 + f.size * 10, f.ax, f.az, 1.5);
  // Grit raining from the crush line, glass bursting from the storeys above it
  _gritAt(world, f.x, pileTop + 0.6, f.z, (busy ? 8 : 18) + Math.round(f.size * 34), Math.max(f.w, f.d) * 0.5, 4 + f.size * 7,
    [0.12, 0.22 + f.size * 0.4], f.color, busy ? 1 : 2 + Math.round(f.size * 3));
  if (!busy) {
    world.spawnSparks(new THREE.Vector3(f.x + vrand(-f.w, f.w) * 0.4, pileTop + 2, f.z + vrand(-f.d, f.d) * 0.4), 6 + Math.round(f.size * 8));
    world.spawnSmoke?.(new THREE.Vector3(f.x + vrand(-f.w, f.w) * 0.3, pileTop + f.h / f.n * 0.5, f.z + vrand(-f.d, f.d) * 0.3), 1.4 + f.size * 1.6);
    // The floor giving way blows its dust out of every side at the crush line, not only at the
    // street: puffs just outside the walls at that height, out from the side away from the blow first
    const puffs = 2 + Math.round(f.size * 2), a0 = Math.atan2(f.az, f.ax);
    for (let k = 0; k < puffs; k++) {
      const a = a0 + (k / puffs) * Math.PI * 2 + vrand(-0.4, 0.4), ca = Math.cos(a), sa = Math.sin(a);
      world.spawnSmoke?.(new THREE.Vector3(f.x + ca * (f.w * 0.5 + 1.2), pileTop + vrand(0.3, 1.5), f.z + sa * (f.d * 0.5 + 1.2)), 1.1 + f.size * 1.3);
    }
  }
  if (i) world.tremble?.(0.22 + f.size * 0.4, 0.22);
}
/** The ground under a fall that has landed on its lot (groundFall.js). k: a share of its height (most of it lies down the street). */
function _fellOn(world, f, k = 1) {
  const ob = f.b && f.b.obb;
  fellOnStreet(world, { x: f.x, z: f.z, W: ob ? ob.hw * 2 : f.w, D: ob ? ob.hd * 2 : f.d, H: f.h * k, rot: ob ? Math.atan2(ob.s, ob.c) : 0, size: f.size, color: f.color, b: f.b, load: loadOf(_bulkOf(f.b)), past: _isPast(world) });
}
/** What a unit cube of building b weighs (groundWeight.js): by its name and its stone. */
function _bulkOf(b) {
  if (!b) return 1;
  return b._bulk ?? (b._bulk = bulkOf(String(b.glbUrl || '').split('/').pop() + ' ' + (b.landmarkId || ''), b._h0 || b.h || 1, _isConcrete(b), _tintOf(b)));
}
/** A block of a broken band lands in the street: as heavy as the building it is a part of. (On its own lot it is the lot's business: _fellOn.) */
function _blockWeighs(world, f, k) {
  if (!_G || !k.size || (Math.abs(k.p.x - f.x) < f.w / 2 + 1.5 && Math.abs(k.p.z - f.z) < f.d / 2 + 1.5)) return;
  lumpFalls(world, k.p.x, k.p.z, k.size, k.q, k.v, 0.6 * _bulkOf(f.b), f.b);
}
/** Flying debris m is broken off b: as heavy as what b is made of (game.js, as it lands). */
function _ofIt(m, b) { m._of = b || null; if (b) m.userData.lump *= _bulkOf(b); }
/** The building that a loose slab or beam lying at (x, z) fell out of: of those with a structure the one whose lot is nearest. */
function _whose(x, z) {
  let best = null, bd = Infinity;
  for (const st of _structs) { const l = _stLocal(st, x, 0, z, _stL), u = Math.max(-l[0], l[0] - st.W, 0), v = Math.max(-l[2], l[2] - st.D, 0), d = u * u + v * v; if (d < bd) { bd = d; best = st; } }
  return best && best.b;
}
const _fallEase = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u) * (0.35 + 0.65 * u));   // (slow to give, then gone)
/** The transform of a band (or of the whole mass) of f: its foot at height `base`, flattened to
 *  `s` of its height, leaning `lean` rad away from the blow, into out. (cx, y0, cz): its foot in
 *  the building's original space. */
function _fallMatrix(f, out, y0, base, s, lean, twist, drift) {
  _fQ.setFromAxisAngle(_fAx.set(f.az, 0, -f.ax), lean);
  out.makeTranslation(f.x + f.ax * drift, base, f.z + f.az * drift);
  out.multiply(_fM2.makeRotationFromQuaternion(_fQ));
  if (twist) out.multiply(_fM2.makeRotationY(twist));
  out.multiply(_fM2.makeScale(1, s, 1));
  out.multiply(_fM2.makeTranslation(-f.x, -y0, -f.z));
  return out;
}
/** A squashed building's transform: crushed to s of its height about its foot, its walls
 *  splayed out by `splay`, listing `lean` away from the blow and `roll` across it, turned by
 *  `twist`, bedded `bed` into the ground. */
function _squashMatrix(f, out, s, splay, lean, roll, twist, drift, bed) {
  out.makeTranslation(f.x + f.ax * drift, -bed, f.z + f.az * drift);
  out.multiply(_fM2.makeRotationAxis(_fAx.set(f.az, 0, -f.ax), lean));
  out.multiply(_fM2.makeRotationAxis(_fAx.set(f.ax, 0, f.az), roll));
  if (twist) out.multiply(_fM2.makeRotationY(twist));
  out.multiply(_fM2.makeScale(splay, s, splay));
  out.multiply(_fM2.makeTranslation(-f.x, 0, -f.z));
  return out;
}
/** The sooty rubble lying on a crushed low building, laid with its final pose (rubbleHeap.js). */
function _ruinCap(f) {
  if (f.capped || !f.scene) return;
  f.capped = true;
  // (a statue on its pedestal has no roof to fall in: the slabs lay in the air round Garfield's waist)
  if (f.b && f.b.landmarkId && Math.max(f.w, f.d) < 2) return;
  _squashMatrix(f, _fM, f.flat, f.splay, f.lean, f.roll, f.twist, Math.min(0.6, f.w * 0.04), f.bed);
  // (as the lot lies, turned with it, in sheets of a dozen units: one stretched over the upright box round a turned pier
  // shed lay half across the Hudson, its slabs as long as a street is wide)
  const ob = f.b && f.b.obb, W = ob ? ob.hw * 2 : f.w, D = ob ? ob.hd * 2 : f.d, rot = ob ? Math.atan2(ob.s, ob.c) : 0, pose = _capPose.copy(_fM);
  const nx = THREE.MathUtils.clamp(Math.round(W / 12), 1, 5), nz = THREE.MathUtils.clamp(Math.round(D / 12), 1, 5), wet = _waterAt && f.b && !f.b.onWater ? _waterAt : null;
  // (the unit mound on its roof: the pose squashes y by flat, so the cap is made that much taller first)
  // (well under the top of the model: that is the tip of its sign or its chimney, and the slabs hung in the air there)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = ((i + 0.5) / nx - 0.5) * W, v = ((j + 0.5) / nz - 0.5) * D, c = Math.cos(rot), s = Math.sin(rot), x = f.x + c * u + s * v, z = f.z - s * u + c * v;
    if (wet && wet(x, z)) continue;
    const capH = THREE.MathUtils.clamp(Math.min(W, D) * 0.09, 0.3, 0.8) * rand(0.8, 1.2);
    _fM.copy(pose).multiply(_fM2.makeTranslation(x, f.h * 0.8, z)).multiply(_fM2.makeRotationY(rot + (_rnd() < 0.5 ? 0 : Math.PI)))
      .multiply(_fM2.makeScale(W / nx * rand(0.7, 0.82), capH / Math.max(0.05, f.flat), D / nz * rand(0.7, 0.82)));
    (f.caps || (f.caps = [])).push(addRuinCap(f.scene, _fM, f.tint));
  }
}
const _capPose = new THREE.Matrix4();
function _updateSquash(world, f, t) {
  const u = Math.min(1, t / f.T);
  // A jolt (the first 15 %), the roof gives and the walls go, then a small over-squash as it lands and comes back
  const c = _fallEase((u - 0.15) / 0.85), over = u > 0.78 && u < 1 ? Math.sin((u - 0.78) / 0.22 * Math.PI) * 0.1 : 0;
  const s = Math.max(f.flat * 0.8, 1 - (1 - f.flat) * (c + over));
  const jolt = u < 0.2 ? Math.sin(t * 70) * Math.min(0.25, 0.03 * Math.max(f.w, f.d)) * (1 - u / 0.2) : 0;
  const splay = 1 + (f.splay - 1) * c, lean = f.lean * c * c, drift = jolt + c * Math.min(0.6, f.w * 0.04);
  _squashMatrix(f, _fM, s, splay, lean, f.roll * c, f.twist * c, drift, f.bed * c);
  for (const sl of f.slots) { sl.im.setMatrixAt(sl.idx, _fM2.multiplyMatrices(_fM, sl.m0)); sl.im.instanceMatrix.needsUpdate = true; }
  if (f.body) { f.body.im.setMatrixAt(f.body.idx, _fM2.multiplyMatrices(_fM, f.body.m0)); f.body.im._matrixDirty = true; }
  if (f.obj) { const o = f.obj, o0 = f.obj0; o.scale.y = o0.sy * s; o.position.y = o0.y * s - f.bed * c; o.rotation.x = o0.rx + f.az * lean; o.rotation.z = o0.rz - f.ax * lean; }
  if (t >= f.T && f.stage < f.n) _fallStage(world, f, f.n);
  if (t >= f.T + 0.05) _endFall(f);
}
function _updateFall(world, f, t) {
  if (f.ruin) { _updateSquash(world, f, t); return; }
  const n = f.n, end = f.T + _FALL_HOLD + _FALL_SETTLE;
  for (let i = f.stage + 1; i <= n; i++) if (t >= (i < n ? i * f.step : f.T)) _fallStage(world, f, i); else break;
  // (settling: the flattened stack sinks into the rubble that was laid when it broke)
  const sink = t > f.T + _FALL_HOLD ? ((t - f.T - _FALL_HOLD) / _FALL_SETTLE) ** 2 * (f.bands ? Math.max(f.h * f.flat, f.h / f.n) + 4 : f.h * f.flat + 2.5) : 0;
  if (sink > 0 && !f.kept) { f.kept = true; _pickKeepers(f); }
  const g = Math.min(1, t / f.T), shudder = t < f.T ? Math.sin(t * 47) * 0.05 * (1 - g) : 0;
  const dt = Math.min(0.05, Math.max(0, t - (f.lastT || 0))); f.lastT = t;
  if (f.landed && _G) f.low = (f.low || 0) + ((_G.heightAt(f.x, f.z) || 0) - (f.low || 0)) * Math.min(1, dt * 12);
  if (f.bands) {
    let base = -sink;
    for (let i = 0; i < n; i++) {
      const band = f.bands[i], c = band.stub ? 0 : _fallEase((t - i * f.step) / f.crush), s = 1 - (1 - f.flat) * c;
      const up = i / Math.max(1, n - 1);   // (the higher the band, the further it leans and slides)
      if (band.blocks) _moveBlocks(world, f, band, dt, sink);
      else if (f.topple && i) {
        // Going over: everything above the foot is one piece until it lands, then breaks band by band
        const tp = f.topple, u = THREE.MathUtils.clamp((t - tp.t0) / tp.D, 0, 1);
        const th = 0.03 * Math.min(1, t / tp.t0) + (Math.PI / 2 - 0.07) * u ** 2.4 + shudder * 0.2;
        const px = f.x + f.ax * tp.e, pz = f.z + f.az * tp.e;
        _fQ.setFromAxisAngle(_fAx.set(f.az, 0, -f.ax), th);
        _fM.makeTranslation(px, f.toppleBase, pz).multiply(_fM2.makeRotationFromQuaternion(_fQ)).multiply(_fM2.makeTranslation(-px, -f.bands[1].y0, -pz));
        if (!band.broke && t >= f.T + (i - 1) * 0.035) { band.broke = true; _breakBand(world, f, band, _fM, true); }
        if (band.blocks) _moveBlocks(world, f, band, 0, sink);
        else for (const im of band.meshes) { im.matrix.copy(_fM); im.matrixWorld.copy(_fM); }
      } else {
        if (band.standing) _fM.identity();   // (the foot that stays: where it stood)
        else _fallMatrix(f, _fM, band.y0, base, s, f.lean * up * g * g * (1.2 - 0.5 * c) + band.wob * 0.035 * c, f.twist * up * g + band.wob * 0.05 * c, up * g * g * Math.min(5, f.h * 0.07) + band.slip * c + shudder);
        // Its turn: it breaks into blocks of its own walls (if the budget has room; else it is crushed flat)
        if (!band.broke && t >= i * f.step) { band.broke = true; _breakBand(world, f, band, _fM); }
        if (band.blocks) _moveBlocks(world, f, band, 0, sink);
        else for (const im of band.meshes) { im.matrix.copy(_fM); im.matrixWorld.copy(_fM); }
      }
      base += band.hgt * s;
      if (band.standing && f.low) for (const im of band.meshes) { im.matrix.elements[13] += f.low; im.matrixWorld.copy(im.matrix); } // (the lot has gone down with it)
      if (band.standing) base = band.hgt - sink;   // (what is above lands on it and settles with the rest)
      if (!i) f.toppleBase = band.standing ? band.hgt : base;
    }
  } else {
    // One mass: it sinks into its own dust as its storeys go, a little askew
    const s = 1 - (1 - f.flat) * _fallEase(g);
    _fallMatrix(f, _fM, 0, -sink, s, f.lean * 0.45 * g * g, f.twist * 0.5 * g, shudder);
    for (const sl of f.slots) { sl.im.setMatrixAt(sl.idx, _fM2.multiplyMatrices(_fM, sl.m0)); sl.im.instanceMatrix.needsUpdate = true; }
    if (f.body) { f.body.im.setMatrixAt(f.body.idx, _fM2.multiplyMatrices(_fM, f.body.m0)); f.body.im._matrixDirty = true; }
    if (f.obj) { const o = f.obj, o0 = f.obj0; o.scale.y = o0.sy * s; o.position.y = o0.y * s - sink; o.rotation.x = o0.rx + f.az * f.lean * 0.3 * g * g; o.rotation.z = o0.rz - f.ax * f.lean * 0.3 * g * g; }
  }
  if (t >= end) _endFall(f);
}
/** A band of f, at M now, becomes blocks: its plan cut into a grid of up to 3 x 3 cells (the
 *  inner cell of a lower band is empty air: skipped), each cell the building's meshes seen
 *  through its own box, thrown outward as a body of its own. */
function _breakBand(world, f, band, M, lying = false) {
  let nx = THREE.MathUtils.clamp(Math.round(f.w / 9), 1, 3), nz = THREE.MathUtils.clamp(Math.round(f.d / 9), 1, 3);
  if (f.h >= 36) { if (f.w >= 6) nx = Math.max(nx, 2); if (f.d >= 6) nz = Math.max(nz, 2); }   // a tower's band: four corners at least
  if (nx * nz < 2) { if (f.w >= f.d) nx = 2; else nz = 2; }
  const top = band.i === f.bands.length - 1, cells = [];
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) if (top || ix === 0 || iz === 0 || ix === nx - 1 || iz === nz - 1) cells.push([ix, iz]);
  const per = f.near.length;
  if (_fallMeshes - band.meshes.length + cells.length * per > _FALL_PIECE_MESHES) return;
  const K = f.bands.length, x0 = f.x - f.w / 2, z0 = f.z - f.d / 2, cw = f.w / nx, cd = f.d / nz;
  band.blocks = [];
  for (const [ix, iz] of cells) {
    const m = _reach(f);
    const bmin = new THREE.Vector3(ix ? x0 + ix * cw : x0 - m, band.i ? band.y0 : -_FBIG, iz ? z0 + iz * cd : z0 - m);
    const bmax = new THREE.Vector3(ix < nx - 1 ? x0 + (ix + 1) * cw : x0 + f.w + m, band.i < K - 1 ? band.y1 : (f.crown ? _FBIG : f.b._crownCut ?? _FBIG), iz < nz - 1 ? z0 + (iz + 1) * cd : z0 + f.d + m);
    const c0 = new THREE.Vector3(x0 + (ix + 0.5) * cw, band.y0 + band.hgt / 2, z0 + (iz + 0.5) * cd);
    const pc = c0.clone().applyMatrix4(M);
    // (out from the middle of the building, and away from the blow; the higher bands are thrown wider)
    let ox = c0.x - f.x, oz = c0.z - f.z;
    const ol = Math.hypot(ox, oz);
    if (ol > 0.5) { ox /= ol; oz /= ol; } else { const a = rand(0, Math.PI * 2); ox = Math.cos(a) * 0.4; oz = Math.sin(a) * 0.4; }
    // (each a little off the straight line out, or a tower's blocks land as a neat star)
    { const ja = rand(-0.7, 0.7), jc = Math.cos(ja), js = Math.sin(ja), tx = ox * jc - oz * js; oz = ox * js + oz * jc; ox = tx; }
    const sp = (rand(3.5, 7.5) + f.size * 4 + Math.min(7, band.i * 1.2)) * rand(0.7, 1.25);
    // (a toppled tower's blocks: on along the way it fell and out to the sides, not far)
    const side = lying ? rand(-1, 1) * (4 + f.size * 3) : 0, on = lying ? rand(1, 5.5) : 0;
    const blk = { meshes: [], cores: [], keep: false, keepSink: 0, bmin, bmax, p: pc.clone(), v: lying ? new THREE.Vector3(f.ax * on + f.az * side, rand(1.5, 6), f.az * on - f.ax * side) : new THREE.Vector3(ox * sp + f.ax * 3.5 + rand(-1.5, 1.5), rand(-1, 4.5), oz * sp + f.az * 3.5 + rand(-1.5, 1.5)),
      q: new THREE.Quaternion(), w: new THREE.Vector3(oz, rand(-0.4, 0.4), -ox).normalize(), spin: rand(0.9, 2.6) * (lying ? 0.5 : top ? 1.5 : 1) * (Math.random() < 0.85 ? 1 : -1),
      size: [cw, band.hgt, cd], A: new THREE.Matrix4().makeTranslation(-pc.x, -pc.y, -pc.z).multiply(M), rest: Math.max(0.8, Math.min(band.hgt, cw, cd) * rand(0.28, 0.42)), hits: 0 };
    for (const s of f.near) {
      const im = _takePiece(s), U = im.userData.carve;
      U.uCarveMode.value = 2.25; U.uCarveGlow.value = 0.9; // (a block of a storey or two: soot five units deep left it black all through)
      U.uCarveMin.at[0].copy(bmin); U.uCarveMax.at[0].copy(bmax);
      f.holes.forEach((h, j) => { U.uCarveMin.at[j + 1].copy(h.min); U.uCarveMax.at[j + 1].copy(h.max); });
      im.frustumCulled = false; im.userData.fallBand = true;
      world.scene.add(im);
      blk.meshes.push(im);
      _fallMeshes++;
    }
    // Its inside: a box of bare floors, as much of the cell as lies within the building's walls
    const tris = _fallTris(f);
    if (tris) {
      // (the top band: its lower part only; what is above is roof, plant and spire)
      const topB = band.i === K - 1, ya = band.y0 + band.hgt * (topB ? 0.12 : 0.2), yb = band.y0 + band.hgt * (topB ? 0.5 : 0.8);
      const outA = band.outA || (band.outA = _outlineAt(tris, ya)), outB = band.outB || (band.outB = _outlineAt(tris, yb));
      const lo = [x0 + ix * cw, band.y0, z0 + iz * cd], hi = [lo[0] + cw, topB ? band.y0 + band.hgt * 0.6 : band.y1, lo[2] + cd];
      const rows = _coreRows(outA, outB, lo, hi), tint = _coreCol.copy(f.color).lerp(_coreWhite, 0.55);
      for (let r = 0; r < rows.length; r += 4) {
        // (a little within the walls; flush where the block was cut from its neighbours)
        let xa = rows[r], xb = rows[r + 1], za = rows[r + 2], zb = rows[r + 3];
        if (!(ix > 0 && xa < lo[0] + 0.02)) xa += 0.22;
        if (!(ix < nx - 1 && xb > hi[0] - 0.02)) xb -= 0.22;
        if (iz === 0 && za < lo[2] + 0.02) za += 0.22;
        if (iz === nz - 1 && zb > hi[2] - 0.02) zb -= 0.22;
        if (xb - xa < 0.5 || zb - za < 0.5) continue;
        const slot = _coreSlot(world);
        if (slot < 0) break;
        blk.cores.push({ slot, C0: new THREE.Matrix4().makeTranslation((xa + xb) / 2, (lo[1] + hi[1]) / 2, (za + zb) / 2).multiply(_fM2.makeScale(xb - xa, hi[1] - lo[1], zb - za)) });
        _core.im.setColorAt(slot, tint);
        _core.im.instanceColor.needsUpdate = true;
      }
    }
    band.blocks.push(blk);
  }
  for (const im of band.meshes) { _givePiece(im); _fallMeshes--; }
  band.meshes.length = 0;
}
/** A block of a broken band has hit the ground (docs/destruction-plan.md 2.2): it lands on things. A low building
 *  under it is crushed (a few a fall, so a tower cannot flatten a district); the ground units, cars and people
 *  under it are the game's to crush (world.onBlockLanded). Not online, where each client throws its own blocks. */
const _BLOCK_SQUASH = 4;
function _blockLands(world, f, k) {
  if (world.noCrownSnap === true) return;
  const r = k.rest * 1.4 + 0.8, grid = f.b._grid || world.buildingGrid;
  if ((f.blockSquash || 0) < _BLOCK_SQUASH && grid && typeof grid.forEachNear === 'function') {
    grid.forEachNear(k.p.x, k.p.z, r + 8, (n) => {
      if ((f.blockSquash || 0) >= _BLOCK_SQUASH || n.destroyed || n === f.b || !(n.h < _SQUASH_H) || n.fest || n.isFence || n.isBridge) return;
      if (Math.abs(n.x - k.p.x) > n.w / 2 + r * 0.6 || Math.abs(n.z - k.p.z) > n.d / 2 + r * 0.6) return;
      f.blockSquash = (f.blockSquash || 0) + 1;
      n.damage(Infinity, new THREE.Vector3(k.p.x, n.h, k.p.z), world);
    });
  }
  world.onBlockLanded?.(f.b, k.p.x, k.p.z, r, k.rest);
}

/** The blocks of a broken band: thrown, falling, turning; each bounces once and lies where it stops. */
function _moveBlocks(world, f, band, dt, sink) {
  for (const k of band.blocks) {
    if (dt > 0 && k.hits < 2) {
      k.v.y -= 30 * dt;
      k.p.addScaledVector(k.v, dt);
      _fQ.setFromAxisAngle(k.w, k.spin * dt); k.q.premultiply(_fQ);
      if (k.p.y < k.rest) {
        k.p.y = k.rest; k.hits++;
        if (k.hits === 1) {
          if (k.v.y < -9 && _falls.length <= 10) world.spawnDustBurst?.(new THREE.Vector3(k.p.x, 0, k.p.z), 2.5 + k.rest * 1.5, 3);
          _blockWeighs(world, f, k); _blockLands(world, f, k);
          k.v.set(k.v.x * 0.35, -k.v.y * 0.22, k.v.z * 0.35); k.spin *= 0.3;
        } else k.v.set(0, 0, 0);
      }
    }
    if (k.hits && _G) { const h = _G.heightAt(k.p.x, k.p.z) || 0; k.low = dt > 0 && k.low !== undefined ? k.low + (h - k.low) * Math.min(1, dt * 12) : k.low || 0; }
    _fM2.makeRotationFromQuaternion(k.q).setPosition(k.p.x, k.p.y + (k.low || 0) - (k.keep ? Math.min(sink, k.keepSink) : sink), k.p.z);
    _fM2.multiply(k.A);
    for (const im of k.meshes) { im.matrix.copy(_fM2); im.matrixWorld.copy(_fM2); }
    if (k.cores.length && _core) { for (const c of k.cores) _core.im.setMatrixAt(c.slot, _fM.multiplyMatrices(_fM2, c.C0)); _coresMoved(); }
  }
}
// ---- Damage that shows before the fall. A building does not stand whole until the moment it
// goes: as its health passes 60 % and 30 % a hole is broken into it where it was hit, on the
// wall that faces the blow. It is the tear shader again: the building leaves the city's
// shared instanced meshes and is drawn as one-instance copies of its own meshes that discard
// what lies inside the holes' boxes (jogged, charred, glowing at the edge), and behind each
// hole the bare floors show (boxes of the block insides' mesh, fitted within the walls). Some
// holes burn. When it falls, its bands and blocks keep the holes. A few buildings at once;
// the one hit longest ago is made whole again when another needs the room.
const _DMG_MESHES = isMobile ? 8 : 40;   // meshes of damaged buildings standing at once
const _dmgs = [];     // { b, slots, near, meshes, depth, U, holes, fill, tris, smokeT, drop }
let _dmgMeshes = 0, _crushNow = false;
function _damageHole(world, b, hit) {
  if (!world.scene || typeof world.time !== 'number' || b.destroyed || b.fest || b.isFence || b.isBridge || b._wound || !(b.h >= 8) || !b._glbSlots || !b._glbSlots.length) return;
  let d = b._dmg, fresh = false;
  if (d && (d.holes.length >= 2 || !d.tris)) return;
  if (!d) {
    const near = b._glbSlots.filter((s) => !s.im.userData.lodFar);
    if (!near.length || near.length > 6 || near.length > _DMG_MESHES || !near.every((s) => s.im.visible !== false && s.im.parent)) return;
    rememberBuilding(b);
    const slots = b._glbSlots.map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, idx: s.idx, m0 }; });
    d = { b, slots, near: slots.filter((s) => !s.im.userData.lodFar), meshes: [], holes: [], fill: [], tris: null, smokeT: 0, drop: () => _dropDamage(b, false) };
    d.tris = _nearTris(d.near);
    if (!d.tris) return;
    fresh = true;
  }
  // Where: on the wall toward the blow (the hit itself, else the kaiju), at the height of the hit
  const x = b.group.position.x, z = b.group.position.z, kp = world.kaijuPos;
  const kp0 = kp && Number.isFinite(kp.x) && Number.isFinite(kp.z) ? kp : null;
  let dx = hit ? hit.x - x : 0, dz = hit ? hit.z - z : 0;
  if (Math.abs(dx) < 0.3 && Math.abs(dz) < 0.3 && kp && Number.isFinite(kp.x) && Number.isFinite(kp.z)) { dx = kp.x - x; dz = kp.z - z; }
  if (!(Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01)) { dx = rand(-1, 1); dz = rand(-1, 1) || 1; }
  const onX = Math.abs(dx) / b.w > Math.abs(dz) / b.d, sign = (onX ? dx : dz) >= 0 ? 1 : -1, side = onX ? b.d : b.w;
  const half = THREE.MathUtils.clamp(side * 0.2, 1.6, 3.8) * rand(0.8, 1.2), hh = THREE.MathUtils.clamp(b.h * 0.14, 1.6, 3.8) * rand(0.8, 1.2);
  const room = Math.max(0, side / 2 - half * 0.7);
  let cl = THREE.MathUtils.clamp((onX ? dz : dx) * 0.6 + rand(-1, 1) * side * 0.12, -room, room);
  const yLo = hh + 0.8, yHi = Math.max(yLo, b.h * 0.88 - hh);
  let cy = THREE.MathUtils.clamp(hit && hit.y > 1 && (Math.abs(hit.x - x) > 0.3 || Math.abs(hit.z - z) > 0.3) ? hit.y : b.h * rand(0.3, 0.6), yLo, yHi);
  const prev = d.holes[0];
  if (prev && prev.onX === onX && prev.sign === sign && Math.abs(cy - prev.cy) < (hh + prev.hh) * 0.9 && Math.abs(cl - prev.cl) < (half + prev.half) * 0.9) {
    // (not on top of the first one: above or below it, or along the wall)
    const up = prev.cy + prev.hh + hh + 1, dn = prev.cy - prev.hh - hh - 1;
    if (up <= yHi) cy = up; else if (dn >= yLo) cy = dn; else cl = THREE.MathUtils.clamp(prev.cl + (prev.cl > 0 ? -1 : 1) * (prev.half + half + 1), -room, room);
  }
  // (the wall there: where the line in from the blow meets the building's outline. A tower on a
  // wider base, or a plan that is not a block, may have no wall at that spot: try the middle, then lower)
  let lc = 0, xs = [];
  for (const [ty, tl] of [[cy, cl], [cy, 0], [Math.min(cy, Math.max(yLo, b.h * 0.25)), cl], [Math.min(cy, Math.max(yLo, b.h * 0.25)), 0]]) {
    lc = (onX ? z : x) + tl; xs = _crossings(_outlineAt(d.tris, ty), onX, lc);
    if (xs.length >= 2 && xs[xs.length - 1] - xs[0] > 1.5) { cy = ty; cl = tl; break; }
    xs = [];
  }
  // (a crane's or a mast's lattice: wherever it has something to break)
  if (xs.length < 2) for (let i = 0; i < 25 && xs.length < 2; i++) { cy = THREE.MathUtils.clamp(b.h * (0.2 + (i % 5) * 0.16), yLo, yHi); cl = ((i / 5 | 0) - 2) / 2 * room; lc = (onX ? z : x) + cl; xs = _crossings(_outlineAt(d.tris, cy), onX, lc); if (xs.length > 1 && !(xs[xs.length - 1] - xs[0] > 0.6)) xs = []; }
  if (xs.length < 2) return;
  const face = sign > 0 ? xs[xs.length - 1] : xs[0], depth = THREE.MathUtils.clamp((xs[xs.length - 1] - xs[0]) * 0.3, 1.5, 4.5);
  const a0 = sign > 0 ? face - depth : face - 3, a1 = sign > 0 ? face + 3 : face + depth;
  const hole = { cy, hh, cl, half, onX, sign, face,
    min: onX ? new THREE.Vector3(a0, cy - hh, lc - half) : new THREE.Vector3(lc - half, cy - hh, a0),
    max: onX ? new THREE.Vector3(a1, cy + hh, lc + half) : new THREE.Vector3(lc + half, cy + hh, a1) };
  if (fresh) {
    // (room for it: the building damaged longest ago is whole again)
    if (!_dmgRoom(d.near.length, kp0)) return;
    _readyNear(d.near);
    for (const s of d.near) {
      const im = _takePiece(s, true), U = im.userData.carve;
      U.uCarveMode.value = 1; U.uCarveGlow.value = 0.85;
      im.frustumCulled = true; im.userData.fallDamage = true;
      if (!isMobile && s.im.castShadow) _castPiece(im);
      im.computeBoundingSphere();
      world.scene.add(im);
      d.meshes.push(im);
      _dmgMeshes++;
    }
    for (const s of d.slots) { s.im.setMatrixAt(s.idx, _zeroMatrix); s.im.instanceMatrix.needsUpdate = true; }
    b._dmg = d;
    _dmgs.push(d);
  }
  const hi = d.holes.length;
  d.holes.push(hole);
  for (const im of d.meshes) { const U = im.userData.carve; U.uCarveMin.at[hi].copy(hole.min); U.uCarveMax.at[hi].copy(hole.max); }
  // Behind it, the bare floors: boxes within the walls, a little wider than the hole (its edge is jogged)
  const g = 1.5, lo = [hole.min.x - (onX ? 0 : g), Math.max(0.3, cy - hh - g), hole.min.z - (onX ? g : 0)], hiB = [hole.max.x + (onX ? 0 : g), Math.min(b.h * 0.97, cy + hh + g), hole.max.z + (onX ? g : 0)];
  if (onX) { if (sign > 0) { lo[0] -= g; hiB[0] = face; } else { lo[0] = face; hiB[0] += g; } } else if (sign > 0) { lo[2] -= g; hiB[2] = face - 0.3; } else { lo[2] = face + 0.3; hiB[2] += g; }
  const rows = _coreRows(_outlineAt(d.tris, Math.max(0.4, cy - hh * 0.5)), _outlineAt(d.tris, cy + hh * 0.5), lo, hiB, true), tint = _coreCol.copy(_tintOf(b) != null ? _coreCol.set(_tintOf(b)) : _coreWhite).lerp(_coreWhite, 0.55).multiplyScalar(0.8);
  for (let r = 0; r < rows.length; r += 4) {
    let xa = rows[r], xb = rows[r + 1];
    if (xa > lo[0] + 0.02 || (onX && sign < 0)) xa += 0.28;
    if (xb < hiB[0] - 0.02 || (onX && sign > 0)) xb -= 0.28;
    if (xb - xa < 0.4) continue;
    const slot = _coreSlot(world);
    if (slot < 0) break;
    _core.im.setMatrixAt(slot, _fM.makeTranslation((xa + xb) / 2, (lo[1] + hiB[1]) / 2, (rows[r + 2] + rows[r + 3]) / 2).multiply(_fM2.makeScale(xb - xa, hiB[1] - lo[1], rows[r + 3] - rows[r + 2])));
    _core.im.setColorAt(slot, tint);
    _core.im.instanceColor.needsUpdate = true; _coresMoved();
    d.fill.push(slot);
  }
  // The blow: sparks and a puff from the wall; a hole a falling tower made, and some others, catch fire
  const mouth = onX ? new THREE.Vector3(face + sign * 0.4, cy, lc) : new THREE.Vector3(lc, cy, face + sign * 0.4);
  world.spawnSparks?.(mouth.clone(), 8);
  world.spawnSmoke?.(mouth.clone(), 1.2 + hh * 0.3);
  hole.mouth = mouth;
  // ...and the wall that was there, thrown out into the street, with its dust
  hole.ox = onX ? sign : 0; hole.oz = onX ? 0 : sign;
  _shed(world, b, mouth, isMobile ? 3 : 6 + Math.floor(rand(0, 3)), hole.ox, hole.oz, [0.6, Math.min(2.4, 0.9 + hh * 0.4)], 11, Math.min(half, hh) * 0.8);
  world.spawnDustBurst?.(mouth.clone(), Math.max(half, hh) * 0.9, isMobile ? 2 : 4);
  _gritAt(world, mouth.x, mouth.y, mouth.z, 14, Math.min(half, hh) * 0.6, 7, [0.08, 0.28], _tintOf(b), 1, { x: hole.ox, z: hole.oz });
  if (_crushNow || Math.random() < 0.4) { _addFire(world, mouth.x, cy - hh * 0.7, mouth.z, THREE.MathUtils.clamp(hh * 0.8, 1.2, 3.2), rand(9, 15), d); if (Math.random() < 0.5) _ignite(world, b); }
}
/** Room for n more meshes of damaged buildings: the one farthest from the kaiju (no kaiju: the oldest) is made
 *  whole again, never a crowned stump (it would grow its crown back). false: there is no room. */
function _dmgRoom(n, kp0) {
  while (_dmgMeshes + n > _DMG_MESHES) {
    let far = null, best = -1;
    for (const q of _dmgs) {
      if (q.keep) continue;
      const r = kp0 ? (q.b.group.position.x - kp0.x) ** 2 + (q.b.group.position.z - kp0.z) ** 2 : 0;
      if (!far || r > best) { best = r; far = q; }
    }
    if (!far) return false;
    _dropDamage(far.b, true);
  }
  return true;
}
/** b drawn as one-instance copies of its own meshes through the tear shader (as _damageHole makes them), out of
 *  the shared meshes; null when it cannot be (too many meshes, not in view as its own meshes, no room). */
function _ensureDamaged(world, b, needTris = true) {
  if (b._dmg) return (!needTris || b._dmg.tris) ? b._dmg : null;
  if (!world.scene || b.destroyed || b.fest || b.isFence || b.isBridge || b._wound || !(b.h >= 8) || !b._glbSlots || !b._glbSlots.length) return null;
  const near0 = b._glbSlots.filter((s) => !s.im.userData.lodFar);
  if (!near0.length || near0.length > 6 || near0.length > _DMG_MESHES || !near0.every((s) => s.im.visible !== false && s.im.parent)) return null;
  const kp = world.kaijuPos, kp0 = kp && Number.isFinite(kp.x) && Number.isFinite(kp.z) ? kp : null;
  if (!_dmgRoom(near0.length, kp0)) return null;
  rememberBuilding(b);
  const slots = b._glbSlots.map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, idx: s.idx, m0 }; });
  const d = { b, slots, near: slots.filter((s) => !s.im.userData.lodFar), meshes: [], holes: [], fill: [], tris: null, smokeT: 0, drop: () => _dropDamage(b, false) };
  // (its triangles, for the holes' outlines and floors; a detailed tower has too many to be worth it: no holes then)
  d.tris = _nearTris(d.near);
  if (!d.tris && needTris) return null;
  _readyNear(d.near);
  for (const s of d.near) {
    const im = _takePiece(s, true), U = im.userData.carve;
    U.uCarveMode.value = 1; U.uCarveGlow.value = 0.85;
    im.frustumCulled = true; im.userData.fallDamage = true;
    if (!isMobile && s.im.castShadow) _castPiece(im);
    im.computeBoundingSphere();
    world.scene.add(im);
    d.meshes.push(im);
    _dmgMeshes++;
  }
  for (const s of d.slots) { s.im.setMatrixAt(s.idx, _zeroMatrix); s.im.instanceMatrix.needsUpdate = true; }
  b._dmg = d;
  _dmgs.push(d);
  return d;
}

// ---- The crown snaps (docs/destruction-plan.md 2.1). A tower (_CROWN_H and up) that takes _CROWN_SHARE of its
// health in blows high up (the top 38 %) loses its top: from a little below the lowest of those blows it breaks
// off, tips over away from them as one piece, and breaks into blocks of its own walls that tumble into the street
// (and onto whatever is there: onTowerCrush). The rest stands, shorter, burning at the break, drawn as damaged
// copies of its own meshes with everything above the cut carved away (the carve's third box) and kept that way
// for good; its health is capped. When it falls later its bands and wreckage stop at the cut.
const _CROWN_H = 34, _CROWN_SHARE = 0.3;
function _crownSnap(world, b) {
  if (b._crownCut || b.destroyed || world.noCrownSnap === true || typeof world.time !== 'number' || _falls.length >= _FALL_MAX) return false;
  // (the break: well below the lowest of the blows, so it is a good part of the tower that goes)
  const h0 = b.h, cut = THREE.MathUtils.clamp((Number.isFinite(b._crownLow) ? b._crownLow : h0 * 0.7) - h0 * 0.14, h0 * 0.42, h0 * 0.7);
  const near0 = (b._glbSlots || []).filter((s) => !s.im.userData.lodFar);
  const K = THREE.MathUtils.clamp(Math.round((h0 - cut) / 8.5), 2, isMobile ? 2 : 4);
  if (!near0.length || _fallMeshes + (K + 1) * near0.length > _FALL_PIECE_MESHES) return false;
  const d = _ensureDamaged(world, b, false);
  if (!d) return false;
  // The stump: everything above the cut carved away, for good
  for (const im of d.meshes) { const U = im.userData.carve; U.uCarveMin.at[2].set(-_FBIG, cut, -_FBIG); U.uCarveMax.at[2].set(_FBIG, _FBIG, _FBIG); }
  d.keep = true;
  // The crown: bands of its own meshes above the cut, over the far edge, away from the blows
  const x = b.group.position.x, z = b.group.position.z;
  let ax = -(b._sideX || 0), az = -(b._sideZ || 0);
  const kp = world.kaijuPos;
  if (Math.hypot(ax, az) < 1e-3 && kp) { ax = x - kp.x; az = z - kp.z; }
  if (Math.hypot(ax, az) < 1e-3) { ax = rand(-1, 1); az = rand(-1, 1) || 1; }
  const al = Math.hypot(ax, az); ax /= al; az /= al;
  const slots = b._glbSlots.map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, idx: s.idx, m0 }; });
  const near = slots.filter((s) => !s.im.userData.lodFar);
  _readyNear(near);
  const f = { b, scene: world.scene, world, holes: [], tris: undefined, x, z, w: b.w, d: b.d, h: h0, t0: world.time, ax, az, slots: [], body: null, obj: null, bands: [], near,
    stage: 0, landed: false, done: false, color: _tintOf(b) != null ? new THREE.Color(_tintOf(b)) : _boxDebrisTint || b.body.material.color, tint: _tintOf(b), fest: false,
    rng: _rnd, lean: 0.2, twist: rand(-0.1, 0.1), flat: 0.12, crown: cut };
  // (band 0 is the stump: no meshes of its own, never crushed; the crown turns about its top)
  f.bands.push({ y0: 0, y1: cut, i: 0, hgt: cut, meshes: [], blocks: null, broke: true, stub: true, wob: 0, slip: 0 });
  for (let i = 1; i <= K; i++) {
    const y0 = cut + (h0 - cut) * (i - 1) / K, y1 = cut + (h0 - cut) * i / K;
    const band = { y0, y1, i, hgt: y1 - y0, meshes: [], blocks: null, broke: false, wob: rand(-1, 1), slip: rand(-1, 1) * Math.min(2, Math.min(b.w, b.d) * 0.07) };
    for (const s of near) {
      const im = _takePiece(s), U = im.userData.carve;
      U.uCarveMode.value = 2; U.uCarveGlow.value = 0.8;
      const m = _reach(f);
      U.uCarveMin.at[0].set(x - b.w / 2 - m, y0, z - b.d / 2 - m); U.uCarveMax.at[0].set(x + b.w / 2 + m, i < K ? y1 : _FBIG, z + b.d / 2 + m);
      im.frustumCulled = false; im.userData.fallBand = true;
      if (!isMobile && s.im.castShadow) _castPiece(im);
      world.scene.add(im);
      band.meshes.push(im);
      _fallMeshes++;
    }
    f.bands.push(band);
  }
  f.n = f.bands.length;
  f.size = Math.min(1, (h0 - cut + Math.max(b.w, b.d)) / 110);
  f.topple = { e: (Math.abs(ax) * b.w + Math.abs(az) * b.d) * 0.42, t0: 0.12, D: 1.0 + Math.min(1, (h0 - cut) / 45) };
  f.T = f.topple.t0 + f.topple.D; f.step = f.T / f.n; f.crush = 0.4;
  _falls.push(f);
  _updateFall(world, f, 0);
  // It stands shorter now, its health capped
  b._h0 = h0; b._crownCut = cut; b.h = cut;
  b.hp = Math.min(b.hp, b.maxHp * 0.55);
  // The break: a blast, sparks and grit at the cut, dust off it, and a fire in the stump's top
  const at = new THREE.Vector3(x - ax * b.w * 0.2, cut, z - az * b.d * 0.2);
  world.spawnExplosion(at.clone(), 1.0 + f.size);
  world.spawnSparks?.(at.clone(), 14);
  _gritAt(world, x, cut, z, 30, Math.max(b.w, b.d) * 0.5, 8, [0.15, 0.5], f.color, 3);
  for (let k = 0; k < 4; k++) { const a = vrand(0, Math.PI * 2); world.spawnSmoke?.(new THREE.Vector3(x + Math.cos(a) * b.w * 0.55, cut + vrand(0, 2), z + Math.sin(a) * b.d * 0.55), 1.4 + f.size); }
  _addFire(world, x + rand(-0.25, 0.25) * b.w, cut - 1.2, z + rand(-0.25, 0.25) * b.d, THREE.MathUtils.clamp(Math.min(b.w, b.d) * 0.25, 1.5, 3.5), rand(14, 22), d);
  if (Math.random() < 0.5) _ignite(world, b);   // (b.h is the stump's by the time it burns: see below)
  world.tremble?.(0.6 + f.size * 0.8, 0.5);
  world.onCrownSnap?.(b, f.size);
  return true;
}

/** b is no longer drawn as a damaged building (it fell, was torn, or made room): its copies
 *  and the floors behind its holes go; restore: it stands whole in the shared meshes again. */
function _dropDamage(b, restore) {
  const d = b._dmg;
  if (!d) return;
  b._dmg = null;
  const i = _dmgs.indexOf(d);
  if (i >= 0) _dmgs.splice(i, 1);
  for (const im of d.meshes) { _givePiece(im); _dmgMeshes--; }
  _doneNear(d.near);
  if (_core && d.fill.length) { for (const slot of d.fill) _freeCore(slot); _coresMoved(); }
  for (let k = _fires.length - 1; k >= 0; k--) if (_fires[k].owner === d) _fires.splice(k, 1);
  if (restore) for (const s of d.slots) { s.im.setMatrixAt(s.idx, s.m0); s.im.instanceMatrix.needsUpdate = true; }
}
/** Holes smoke now and then while the building stands. */
function _updateDamage(world, now) {
  for (const d of _dmgs) {
    if (now < d.smokeT && now > d.smokeT - 5) continue;
    d.smokeT = now + rand(1.3, 2.2) * (_dmgs.length > 6 ? 1.6 : 1);
    const h = d.holes[d.holes.length - 1];
    if (h && h.mouth) world.spawnSmoke?.(_fV.copy(h.mouth).setY(h.cy + h.hh * 0.5).clone(), 0.9 + h.hh * 0.25);
    // (and a hole keeps crumbling: a piece off its lip now and then)
    const c = d.holes[Math.floor(Math.random() * d.holes.length)];
    if (c && c.mouth && Math.random() < 0.45) _shed(world, d.b, _fV.copy(c.mouth).setY(c.cy - c.hh * rand(0.5, 1)), 1, c.ox, c.oz, [0.3, 0.8], 2.2, c.half * 0.7);
  }
}

// ---- Set pieces (docs/destruction-plan.md 3.2): what a fall breaks under the street. A power plant or a fuel
// site that comes down goes up a moment later in a blast of its own that hurts everything round it and sets its
// neighbours alight; any collapse may rupture a gas main (a fireball, then a burning pillar by the lot that may
// light the next building) or burst a water main (a white geyser over the street for a few seconds). Each from
// the building's own dice; the game deals the blast's damage (world.onSetPiece). Not online.
const _PLANT_RE = /power|plant|thermal|substation|refiner|fuel|gas_station|depot|generator/i;
const _mains = [];   // { kind, x, z, at, until, b, r }
let _burst = 0;
/** A stomp has broken a street: may the main under it burst? The first time in a run always, then one time in four, three at once at the
 *  most. find(): where it comes up, [x, z], asked once the hole is there (null: nowhere). */
export function breakMain(world, find) {
  if (world.noCrownSnap === true || typeof world.time !== 'number' || _mains.filter((m) => m.kind === 'water').length >= 3) return false;
  if (_burst > 0 && Math.random() >= 0.25) return false;
  _burst++; _mains.push({ kind: 'water', x: 0, z: 0, at: world.time + 0.35, until: 0, b: null, find });
  return true;
}
function _setPieces(world, b) {
  if (world.noCrownSnap === true || typeof world.time !== 'number' || b.fest || b.isFence || b.isBridge) return;
  const now = world.time, x = b.group.position.x, z = b.group.position.z, big = Math.max(b.w, b.d);
  if (_PLANT_RE.test(String(b.glbUrl || '') + ' ' + String(b.landmarkId || ''))) {
    _mains.push({ kind: 'plant', x, z, at: now + rand(0.6, 1.1), b, r: Math.max(26, big * 1.4) });
    return;
  }
  const low = b.h < _SQUASH_H, roll = _rnd();
  // (a side of the lot, on the street)
  const a = rand(0, Math.PI * 2), sx = x + Math.cos(a) * (b.w / 2 + 2.5), sz = z + Math.sin(a) * (b.d / 2 + 2.5);
  if (world.isWater && world.isWater(sx, sz)) return;
  if (roll < (low ? 0.03 : 0.06)) _mains.push({ kind: 'gas', x: sx, z: sz, at: now + rand(1.0, 2.4), b, r: 12 });
  else if (roll < (low ? 0.06 : 0.12)) _mains.push({ kind: 'water', x: sx, z: sz, at: now + rand(0.4, 1.2), until: 0, b });
}
function _updateMains(world, now) {
  for (let i = _mains.length - 1; i >= 0; i--) {
    const m = _mains[i];
    if (now < m.at) continue;
    if (m.kind === 'water') {
      if (m.find) { const p = m.find(); if (!p) { if (now > m.at + 1) { _mains.splice(i, 1); _burst--; } continue; } [m.x, m.z] = p; m.find = null; }
      if (!m.until) { const runs = m.b ? rand(5, 8) : vrand(7, 9); m.until = now + runs; world.onSetPiece?.('water', m.b, m.x, m.z, runs); }
      if (now >= m.until) { _mains.splice(i, 1); continue; }
      // (a spray a few times a second: the shared glowing particles, pale)
      if (now >= (m.next || 0)) { m.next = now + 0.12; world.spawnWater?.(new THREE.Vector3(m.x, 0.4, m.z), 10); }
      continue;
    }
    _mains.splice(i, 1);
    const at = new THREE.Vector3(m.x, 1.5, m.z);
    if (m.kind === 'plant') {
      world.spawnExplosion(at.clone().setY(6), 3.4);
      world.spawnExplosion(at.clone().add(new THREE.Vector3(vrand(-6, 6), 3, vrand(-6, 6))), 2.2);
      world.spawnShockwave(at.clone().setY(0), 0xffaa55, m.r * 1.6);
      world.spawnDustHaze?.(at.clone().setY(0), m.r, 9);
      world.spawnSparks?.(at.clone().setY(4), 24);
      world.tremble?.(1.4, 0.8);
    } else {
      world.spawnExplosion(at.clone(), 1.5);
      _addFire(world, m.x, 0.2, m.z, 3.2, rand(10, 16));
      world.tremble?.(0.5, 0.35);
    }
    world.onSetPiece?.(m.kind, m.b, m.x, m.z, m.r);
    // (what is next to it catches)
    const grid = m.b._grid || world.buildingGrid;
    if (grid && typeof grid.forEachNear === 'function') {
      const near = [];
      grid.forEachNear(m.x, m.z, m.r, (n) => { if (!n.destroyed && Math.hypot(n.x - m.x, n.z - m.z) < m.r) near.push(n); });
      near.sort((p, q) => Math.hypot(p.x - m.x, p.z - m.z) - Math.hypot(q.x - m.x, q.z - m.z));
      for (const n of near.slice(0, m.kind === 'plant' ? 3 : 1)) _ignite(world, n, 1);
    }
  }
}

// ---- Fire spreads (docs/destruction-plan.md 2.4). A building that catches burns down: a fire on its roof, it
// loses its health over 20-34 s and falls (or is crushed, a low one) when it runs out, to the credit of whoever
// set it going. Every few seconds the fire may jump to a neighbour close enough (Far Cry's cell model, on the
// building grid), never across water. What lights one: a hole that catches, the fire at a crown's break, and the
// fires on wreckage, next to which a standing building may catch. A few at once; not online.
const _BURN_MAX = isMobile ? 4 : 12;
const _burning = [];   // { b, t1, next, dps, fire }
let _burnLastNow = null;
// (gen: how many jumps from where it started; a fire jumps at most once, and not past _BURN_GEN: it dies out)
const _BURN_GEN = 2;
function _ignite(world, b, gen = 0, force = false) {
  if (!b || b.destroyed || b._burn || b.fest || b.isFence || b.isBridge || b._wound || !(b.h > 0.5) || _burning.length >= _BURN_MAX
      || world.noCrownSnap === true || (world.noFireSpread === true && !force) || typeof world.time !== 'number') return false;
  const now = world.time;
  // (its flames when there is a fire slot free; it burns all the same when there is not, and takes one later)
  const fire = _addFire(world, b.x + rand(-0.25, 0.25) * b.w, b.h * 0.92, b.z + rand(-0.25, 0.25) * b.d, THREE.MathUtils.clamp(Math.min(b.w, b.d) * 0.3, 1.2, 3.8), 40);
  const c = { b, t1: now + rand(20, 34), next: now + rand(3, 6), fire, gen, jumped: false };
  c.dps = b.hp / (c.t1 - now);
  b._burn = c;
  _burning.push(c);
  world.onBuildingIgnited?.(b);
  return true;
}
/** Set b alight (tests, and the game's own fire sources). */
export function igniteBuilding(world, b) { return _ignite(world, b, 0, true); }
function _updateBurning(world, now) {
  const dt = _burnLastNow === null ? 0 : Math.min(0.1, Math.max(0, now - _burnLastNow));
  _burnLastNow = now;
  for (let i = _burning.length - 1; i >= 0; i--) {
    const c = _burning[i], b = c.b;
    if (b.destroyed) { _burning.splice(i, 1); b._burn = null; if (c.fire) c.fire.t1 = Math.min(c.fire.t1, now + 3); continue; }
    // (its fire stays on what is left of its roof)
    if (!c.fire && now >= c.next - 2) c.fire = _addFire(world, b.x, b.h * 0.92, b.z, THREE.MathUtils.clamp(Math.min(b.w, b.d) * 0.3, 1.2, 3.8), 40);
    if (c.fire) { c.fire.y = b.h * 0.92; if (c.fire.t1 < now + 1) c.fire.t1 = now + 5; }
    if (dt > 0) b.damage(c.dps * dt * toughnessOf(b), null, world);
    if (b.destroyed) continue;
    if (now >= c.next && !c.jumped && c.gen < _BURN_GEN && world.noFireSpread !== true) {
      c.next = now + rand(3.5, 6.5) * (_burning.length > 6 ? 1.5 : 1);
      const grid = b._grid || world.buildingGrid;
      if (grid && typeof grid.forEachNear === 'function' && Math.random() < 0.4) {
        // (the nearest neighbour whose wall is within 6 u of its own, not across water)
        let best = null, bd = Infinity;
        grid.forEachNear(b.x, b.z, Math.max(b.w, b.d) * 0.5 + 18, (n) => {
          if (n === b || n.destroyed || n._burn || n.fest || n.isBridge) return;
          const gx = Math.max(0, Math.abs(n.x - b.x) - (n.w + b.w) / 2), gz = Math.max(0, Math.abs(n.z - b.z) - (n.d + b.d) / 2), gap = Math.hypot(gx, gz);
          if (gap > 6 || gap >= bd) return;
          if (world.isWater && world.isWater((n.x + b.x) / 2, (n.z + b.z) / 2)) return;
          best = n; bd = gap;
        });
        if (best && _ignite(world, best, c.gen + 1)) c.jumped = true;
      }
    }
  }
}
/** Fires on wreckage now and then set the building next to them alight. */
function _wreckFiresSpread(world, now) {
  if (!_fires.length || _burning.length >= _BURN_MAX || world.noFireSpread === true) return;
  if (now < (_wreckFiresSpread.t || 0)) return;
  _wreckFiresSpread.t = now + 2.5;
  for (const fr of _fires) {
    if (fr.owner || fr.burnTried || Math.random() > 0.3) continue;
    fr.burnTried = true;
    const grid = world.buildingGrid;
    if (!grid || typeof grid.forEachNear !== 'function') return;
    let best = null, bd = Infinity;
    grid.forEachNear(fr.x, fr.z, 20, (n) => {
      if (n.destroyed || n._burn || n.fest || n.isBridge) return;
      const gx = Math.max(0, Math.abs(n.x - fr.x) - n.w / 2), gz = Math.max(0, Math.abs(n.z - fr.z) - n.d / 2), gap = Math.hypot(gx, gz);
      if (gap < 5 && gap < bd) { best = n; bd = gap; }
    });
    if (best) _ignite(world, best, 1);
  }
}

// ---- About to go (docs/destruction-plan.md 1.1). Below _CRIT_AT of its health a building
// shows that one more blow will bring it down: it sags a few degrees toward the side it was hit
// from, pivoting on that side's foot, settles a little and sways; dust trickles from its upper
// floors on that side, a piece falls now and then, and it creaks (world.onBuildingCritical).
// On its instance matrices (or on its damaged copies' object matrices), no draws of its own; a
// few at once, the one farthest from the kaiju made still again for room. Upright again the
// moment it falls.
const _CRIT_AT = 0.2;
const _CRIT_MAX = isMobile ? 8 : 24;
const _crits = [];   // { b, t0, ax, az, px, pz, ang, slots, dripT, creakT }
function _setCritical(world, b, hit) {
  if (!world.scene || typeof world.time !== 'number' || b.destroyed || b._crit || b.fest || b.isFence || b.isBridge || b._wound || !(b.h >= 2.5)) return;
  const slots = (b._glbSlots || []).map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, idx: s.idx, m0 }; });
  if (!slots.length) return;
  if (_crits.length >= _CRIT_MAX) {
    // (room: the one farthest from the kaiju stands still again)
    const kp = world.kaijuPos;
    let far = 0, best = -1;
    if (kp) _crits.forEach((c, i) => { const r = (c.b.x - kp.x) ** 2 + (c.b.z - kp.z) ** 2; if (r > best) { best = r; far = i; } });
    _clearCritical(_crits[far].b, true);
  }
  const x = b.group.position.x, z = b.group.position.z;
  let dx = hit ? hit.x - x : 0, dz = hit ? hit.z - z : 0;
  const kp = world.kaijuPos;
  if (Math.abs(dx) + Math.abs(dz) < 0.3 && kp && Number.isFinite(kp.x) && Number.isFinite(kp.z)) { dx = kp.x - x; dz = kp.z - z; }
  const dl = Math.hypot(dx, dz);
  if (!(dl >= 1e-3)) { const a = rand(0, Math.PI * 2); dx = Math.cos(a); dz = Math.sin(a); } else { dx /= dl; dz /= dl; }
  // (the pivot: the foot of the wall on the hit side; a tall one leans less but its top travels further)
  const half = Math.abs(dx) * b.w / 2 + Math.abs(dz) * b.d / 2;
  const c = { b, t0: world.time, ax: dx, az: dz, px: x + dx * half, pz: z + dz * half, ang: THREE.MathUtils.clamp(1.3 / b.h, 0.018, 0.07) * rand(0.8, 1.15),
    slots, dripT: world.time + rand(0.2, 0.5), creakT: world.time + rand(0.05, 0.3), phase: rand(0, 6.28), world };
  b._crit = c;
  _crits.push(c);
}
function _critMatrix(c, k, out) {
  _fQ.setFromAxisAngle(_fAx.set(c.az, 0, -c.ax), c.ang * k);
  out.makeTranslation(c.px, -Math.min(0.25, c.b.h * 0.01) * k, c.pz).multiply(_fM2.makeRotationFromQuaternion(_fQ)).multiply(_fM2.makeTranslation(-c.px, 0, -c.pz));
  return out;
}
function _applyCrit(c, M) {
  const d = c.b._dmg;
  if (d) { for (const im of d.meshes) { im.matrix.copy(M); im.matrixWorld.copy(M); } return; }
  for (const s of c.slots) { s.im.setMatrixAt(s.idx, _fM2.multiplyMatrices(M, s.m0)); s.im.instanceMatrix.needsUpdate = true; }
}
/** b stands still again (it fell, or made room); restore: upright, where it was. */
function _clearCritical(b, restore) {
  const c = b._crit;
  if (!c) return;
  b._crit = null;
  const i = _crits.indexOf(c);
  if (i >= 0) _crits.splice(i, 1);
  if (!restore) return;
  const d = b._dmg;
  if (d) for (const im of d.meshes) { im.matrix.identity(); im.matrixWorld.identity(); }
  else for (const s of c.slots) { s.im.setMatrixAt(s.idx, s.m0); s.im.instanceMatrix.needsUpdate = true; }
}
function _updateCriticals(world, now) {
  for (let i = _crits.length - 1; i >= 0; i--) {
    const c = _crits[i], b = c.b;
    if (b.destroyed) { _clearCritical(b, false); continue; }
    // (it gives over a second and a half, then sways a little, as if each gust could finish it)
    const g = Math.min(1, Math.max(0, now - c.t0) / 1.6), k = g * g * (3 - 2 * g) * (1 + 0.12 * Math.sin(now * 1.9 + c.phase));
    _applyCrit(c, _critMatrix(c, k, _fM));
    if (now >= c.dripT && _falls.length <= 20) {
      c.dripT = now + rand(0.7, 1.4) * (_crits.length > 8 ? 1.8 : 1);
      // Dust and a piece off the upper floors of the side it leans to
      const y = b.h * rand(0.55, 0.95), along = rand(-0.4, 0.4), half = Math.abs(c.ax) * b.w / 2 + Math.abs(c.az) * b.d / 2 + 0.3;
      const at = _fV.set(b.x + c.ax * half - c.az * along * b.w, y, b.z + c.az * half + c.ax * along * b.d);
      world.spawnSmoke?.(at.clone(), 0.45 + Math.min(1, b.h * 0.02));
      if (Math.random() < 0.6) _shed(world, b, at, 1, c.ax, c.az, [0.3, Math.min(1.4, 0.4 + b.h * 0.02)], 2.5, 0.5);
      _gritAt(world, at.x, at.y, at.z, 4, 0.8, 1.5, [0.06, 0.16], _tintOf(b), 0, { x: c.ax * 0.5, z: c.az * 0.5 });
    }
    if (now >= c.creakT) { c.creakT = now + rand(1.6, 3.2); world.onBuildingCritical?.(b, Math.min(1, (b.h + Math.max(b.w, b.d)) / 110)); }
  }
}

// ---- Fire. Wreckage and some holes burn for a while: flames (all of them one instanced
// mesh of two cones each, additive, so they glow at night), smoke now and then, embers.
const _FIRE_MAX = isMobile ? 6 : 24;
const _fires = [];   // { x, y, z, s, t0, t1, seed, smokeT, owner }
let _fireIM = null;
function _addFire(world, x, y, z, size, dur, owner = null) {
  if (_fires.length >= _FIRE_MAX || typeof world.time !== 'number') return null;
  const f = { x, y, z, s: size, t0: world.time, t1: world.time + dur, seed: rand(0, 100), smokeT: world.time + rand(0.2, 0.8), owner };
  _fires.push(f);
  return f;
}
/** The fires in st whose wall is gone: down to the rubble with some, out with the rest. (They burned on in mid-air.) */
function _stFires(world, st) {
  if (!st.lit) return;
  const S = st.S;
  for (const f of _fires) {
    if (f.owner !== st || f.y < 1.2) continue;
    const l = _stLocal(st, f.x, f.y, f.z, _stL), ix = Math.floor(l[0] / st.sx), iz = Math.floor(l[2] / st.sz), iy = Math.floor(f.y / st.sy);
    let held = false;
    if (!st.down) for (let y = Math.max(0, iy - 1); y <= Math.min(st.ny - 1, iy + 1) && !held; y++) for (let z = Math.max(0, iz - 1); z <= Math.min(st.nz - 1, iz + 1) && !held; z++) for (let x = Math.max(0, ix - 1); x <= Math.min(st.nx - 1, ix + 1); x++) {
      const i = x + st.nx * (z + st.nz * y);
      if (S.solid[i] && S.id[i] === 1) { held = true; break; }
    }
    if (held) continue;
    if (Math.random() < 0.5 && !(world.isWater && world.isWater(f.x, f.z))) f.y = Math.max(0.2, heapTopAt(f.x, f.z) * 0.9); else f.t1 = Math.min(f.t1, world.time + 0.35);
  }
}
function _dropFires() {
  _fires.length = 0;
  if (_fireIM) { _fireIM.parent && _fireIM.parent.remove(_fireIM); _fireIM.geometry.dispose(); _fireIM.material.dispose(); _fireIM.dispose(); _fireIM = null; }
}
const _fireOuter = new THREE.Color(1.0, 0.36, 0.06), _fireInner = new THREE.Color(1.0, 0.78, 0.25);
function _makeFires(scene) {
  if (_fireIM && _fireIM.parent !== scene) _dropFiresMesh();
  if (!_fireIM && scene) {
    // A flame: a card that turns to the camera about its foot, its shape eaten out of rising noise, so it licks,
    // splits and loses its tips. (It was a cone, and beside rooms with lamps in them looked it.)
    const geo = new THREE.PlaneGeometry(2, 1.25);
    geo.translate(0, 0.625, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vF;
        varying vec3 vCol;
        varying float vPh;
        void main() {
          vF = vec2( position.x, position.y / 1.25 );
          vec3 at = vec3( 0.0 );
          float sx = 1.0, sy = 1.0;
          vCol = vec3( 1.0, 0.4, 0.08 );
          #ifdef USE_INSTANCING
            at = instanceMatrix[ 3 ].xyz;
            sx = length( instanceMatrix[ 0 ].xyz );
            sy = length( instanceMatrix[ 1 ].xyz );
          #endif
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #endif
          vPh = at.x * 1.7 + at.z * 2.3 + vCol.g * 9.0;
          vec3 to = cameraPosition - at;
          vec3 side = normalize( vec3( to.z, 0.0, - to.x ) + vec3( 1e-4, 0.0, 0.0 ) );
          vec3 wp = at + side * position.x * sx * 0.75 + vec3( 0.0, position.y * sy, 0.0 ) + normalize( to ) * sx * 0.3;
          gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vF;
        varying vec3 vCol;
        varying float vPh;
        float fh( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
        float fn( vec2 p ) {
          vec2 i = floor( p ), f = fract( p );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( fh( i ), fh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( fh( i + vec2( 0.0, 1.0 ) ), fh( i + 1.0 ), f.x ), f.y );
        }
        void main() {
          float y = clamp( vF.y, 0.0, 1.0 ), t = uTime * 2.1;
          vec2 p = vec2( vF.x * 2.1 + vPh, y * 2.3 - t );
          float n = fn( p ) * 0.55 + fn( p * 2.3 + vec2( 3.1, - t * 0.7 ) ) * 0.3 + fn( p * 4.9 + vec2( 7.7, - t * 1.6 ) ) * 0.15;
          float x = vF.x + ( fn( vec2( vPh, y * 1.7 - t * 0.8 ) ) - 0.5 ) * 1.1 * y;
          float body = 1.0 - abs( x ) / ( 0.62 * pow( 1.0 - y, 0.75 ) + 0.05 );
          float f = body + ( n - 0.62 ) * ( 0.9 + 2.0 * y );
          float a = smoothstep( 0.02, 0.4, f ) * smoothstep( 0.0, 0.05, y + body * 0.05 ) * ( 1.0 - smoothstep( 0.8, 1.0, y ) );
          if ( a < 0.01 ) discard;
          float hot = clamp( f * 0.9 - y * 0.45, 0.0, 1.0 );
          vec3 c = mix( vec3( 0.62, 0.09, 0.01 ), vCol, smoothstep( 0.0, 0.35, hot ) );
          c = mix( c, vec3( 1.0, 0.8, 0.38 ), smoothstep( 0.35, 0.85, hot ) );
          gl_FragColor = vec4( c * a * 1.15, a * 0.72 );
        }`,
      // (laid over what is behind it as well as added to it: added alone it went white on a pale wall)
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
    });
    _fireIM = new THREE.InstancedMesh(geo, mat, _FIRE_MAX * 2);
    for (let i = 0; i < _FIRE_MAX * 2; i++) { _fireIM.setMatrixAt(i, _zeroMatrix); _fireIM.setColorAt(i, i & 1 ? _fireInner : _fireOuter); }
    _fireIM.frustumCulled = false; _fireIM.matrixAutoUpdate = false; _fireIM.castShadow = false; _fireIM.receiveShadow = false; _fireIM.renderOrder = 5; _fireIM.userData.fallFire = true; _fireIM.visible = false;
    scene.add(_fireIM);
  }
}
function _updateFires(world, now) {
  if (!_fires.length && !(_fireIM && _fireIM.visible)) return;
  _makeFires(world.scene);
  if (!_fireIM) return;
  for (let i = _fires.length - 1; i >= 0; i--) if (now >= _fires[i].t1 || now < _fires[i].t0 - 0.01) _fires.splice(i, 1);
  _fireIM.visible = _fires.length > 0;
  if (!_fires.length) return;
  for (let i = 0; i < _FIRE_MAX; i++) {
    const f = _fires[i];
    if (!f) { _fireIM.setMatrixAt(i * 2, _zeroMatrix); _fireIM.setMatrixAt(i * 2 + 1, _zeroMatrix); continue; }
    // (it catches, burns unevenly, and dies down)
    const low = _G && f.y < 5 ? _lowAt(f.x, f.z) : 0; // (it lies in the pit with what burns)
    const k = Math.min(1, (now - f.t0) / 0.6, (f.t1 - now) / 2.5), a = now * 9 + f.seed, w = f.s * k * (0.85 + 0.15 * Math.sin(a * 1.7)), h = f.s * k * (2.1 + 0.55 * Math.sin(a) + 0.3 * Math.sin(a * 2.3 + 1));
    _fireIM.setMatrixAt(i * 2, _fM.makeTranslation(f.x + Math.sin(a * 0.7) * f.s * 0.08, f.y + low, f.z + Math.cos(a * 0.9) * f.s * 0.08).multiply(_fM2.makeScale(w, h, w)));
    _fireIM.setMatrixAt(i * 2 + 1, _fM.makeTranslation(f.x, f.y + low, f.z).multiply(_fM2.makeScale(w * 0.5, h * 0.62, w * 0.5)));
    if (now >= f.smokeT) {
      f.smokeT = now + rand(0.55, 1.0) * (_fires.length > 10 ? 1.7 : 1);
      world.spawnSmoke?.(new THREE.Vector3(f.x + rand(-0.3, 0.3) * f.s, f.y + low + h * 0.9, f.z + rand(-0.3, 0.3) * f.s), 0.8 + f.s * 0.35);
      if (Math.random() < 0.3) world.spawnSparks?.(new THREE.Vector3(f.x, f.y + low + h * 0.5, f.z), 3);
    }
  }
  _fireIM.instanceMatrix.needsUpdate = true;
  _fireIM.material.uniforms.uTime.value = now;
}
function _dropFiresMesh() { const keep = _fires.splice(0); _dropFires(); _fires.push(...keep); }

// ---- Wreckage that stays. A few blocks of each building that fell in bands do not sink away
// with the rest: they bed a little into the rubble and stay for the rest of the round, so a
// flattened district is still the buildings that stood there and a toppled tower lies along
// its street. When the fall ends they stop being live pieces (a draw per mesh per block, each
// with its own material): the building's triangles inside each block's box are cut out on the
// CPU, moved to where the block lies and merged, one mesh per building mesh with the
// building's own shared material. The oldest wrecks go when there are too many.
const _WRECK_MAX = isMobile ? 10 : 70;             // buildings with wreckage lying at once
const _WRECK_MESHES = isMobile ? 16 : 120;          // meshes (draws) of wreckage in all
const _WRECK_BLOCKS = isMobile ? 4 : 12;           // blocks kept of one building
const _WRECK_VERTS = isMobile ? 12000 : 60000;     // vertices of one building's wreckage
const _wrecks = [];   // { meshes, cores: [{ slot, m }, ...], fade: -1 | the time it began to sink away }
function _pickKeepers(f) {
  if (!f.bands || !f.scene) return;
  // About half of them, taken band by band in turn (so a toppled tower's lie all along it), the solid ones first
  const per = [];
  let all = 0;
  for (const band of f.bands) {
    const ks = (band.blocks || []).filter((k) => k.hits >= 1).sort((p, q) => (q.cores.length ? 1 : 0) - (p.cores.length ? 1 : 0) || _rnd() - 0.5);
    if (ks.length) { per.push(ks); all += ks.length; }
  }
  let n = Math.min(all, _WRECK_BLOCKS, Math.max(2, Math.ceil(all * 0.5)));
  const kept = [];
  for (let r = 0; n > 0 && r < 9; r++) for (const ks of per) if (n > 0 && ks[r]) { ks[r].keep = true; ks[r].keepSink = ks[r].rest * rand(0.45, 0.85) + 0.2; kept.push(ks[r]); n--; }
  // Some of it burns for a while: more of a tower's than of a shop's, less when the whole street is coming down
  let fires = f.size >= 0.7 ? 3 : f.size >= 0.3 ? 2 : _rnd() < 0.5 ? 1 : 0;
  if (_falls.length > 10) fires = Math.min(fires, 1);
  for (let i = 0; i < kept.length && fires > 0; i += Math.max(1, Math.floor(kept.length / fires))) {
    const k = kept[i];
    if (_addFire(f.world, k.p.x + rand(-0.4, 0.4) * k.rest, Math.max(0.2, k.p.y - k.keepSink + k.rest * 0.4), k.p.z + rand(-0.4, 0.4) * k.rest, THREE.MathUtils.clamp(k.rest * 0.9, 1.2, 3.6), rand(12, 20))) fires--; else break;
  }
}
const _wN = new THREE.Matrix3(), _wX = new THREE.Matrix4();
// The polygons of one triangle being cut up: { n: vertices, a: their numbers, place first }, all from one stack
// emptied at the next triangle (arrays grown a number at a time were half the merge's time and most of a rampage's garbage)
const _PST = 11, _polyStack = [];
let _polyN = 0;
function _newPoly() { return _polyStack[_polyN] ? _polyStack[_polyN++] : (_polyStack[_polyN++] = { n: 0, a: new Float64Array(_PST * 48) }); }
/** Polygon p cut to the half-space axis >= v (sign 1) or <= v (sign -1). (p itself when all of it is.) */
function _clipPoly(p, axis, sign, v) {
  const n = p.n, a = p.a;
  let inside = 0;
  for (let i = 0, o = axis; i < n; i++, o += _PST) if ((a[o] - v) * sign >= 0) inside++;
  if (inside === n) return p;
  if (!inside) return _noPoly;
  const q = _newPoly(), out = q.a;
  let w = 0;
  for (let i = 0; i < n; i++) {
    const o = i * _PST, e = (i + 1 === n ? 0 : i + 1) * _PST, da = (a[o + axis] - v) * sign, db = (a[e + axis] - v) * sign;
    if (da >= 0) for (let c = 0; c < _PST; c++) out[w++] = a[o + c];
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); for (let c = 0; c < _PST; c++) out[w++] = a[o + c] + (a[e + c] - a[o + c]) * t; }
  }
  q.n = w / _PST;
  return q;
}
const _noPoly = { n: 0, a: new Float64Array(0) };
const _WRECK_CHAR = 0.9;   // u from a break over which the wreckage is charred
const _wreckMats = new Map();   // a building material -> its copy that takes the wreckage's vertex colours (the char)
const _wreckOff = carveUniforms();
_wreckOff.uCarveMode.value = 3; _wreckOff.uCarveGlow.value = 0.7;   // (the tear shader's wreckage look: sooted, greyed, a few embers)
// Burnt ground under a wreck: a dark stain, soft at its edge (all of them one instanced mesh)
let _scorch = null;   // { im, free, scene }
function _makeScorches(scene) {
  if (_scorch && _scorch.scene !== scene) _dropScorch();
  if (!_scorch) {
    const W = 32, px = new Uint8Array(W * W * 4);
    for (let y = 0; y < W; y++) for (let x2 = 0; x2 < W; x2++) {
      const dx = (x2 + 0.5) / W * 2 - 1, dy = (y + 0.5) / W * 2 - 1, rr = Math.hypot(dx, dy), n = ((x2 * 13 + y * 7) % 5) / 5;
      const a = Math.max(0, 1 - rr) ** 0.8 * (0.75 + 0.25 * n), o = (y * W + x2) * 4;
      px[o] = px[o + 1] = px[o + 2] = 14; px[o + 3] = Math.round(Math.min(1, a * 1.25) * 215);
    }
    const map = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    const geo = new THREE.CircleGeometry(1, 20);
    geo.rotateX(-Math.PI / 2);
    const cap = _WRECK_MAX + 6;
    const im = new THREE.InstancedMesh(geo, outsideHoles(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true })), cap);
    for (let i = 0; i < cap; i++) im.setMatrixAt(i, _zeroMatrix);
    im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = -0.75; im.userData.fallScorch = true; im.visible = false;
    scene.add(im);
    _scorch = { im, free: Array.from({ length: cap }, (_, i) => cap - 1 - i), scene };
  }
}
function _scorchAt(scene, x, z, r) {
  if (_waterAt && _waterAt(x, z)) return -1; // (water does not burn black: there was soot all over the bay round a fallen bridge)
  _makeScorches(scene);
  if (!_scorch.free.length) return -1;
  _scorch.im.visible = true;
  const slot = _scorch.free.pop();
  _scorch.im.setMatrixAt(slot, _fM.makeTranslation(x, 0.07 + slot * 0.002, z).multiply(_fM2.makeRotationY(rand(0, 6.28))).multiply(_fM2.makeScale(r * rand(0.9, 1.15), 1, r * rand(0.9, 1.15))));
  _scorch.im.instanceMatrix.needsUpdate = true;
  return slot;
}
function _dropScorch() {
  if (!_scorch) return;
  const im = _scorch.im;
  im.parent && im.parent.remove(im);
  im.material.map.dispose(); im.material.dispose(); im.geometry.dispose(); im.dispose();
  _scorch = null;
}
function _wreckMat(src) {
  let m = _wreckMats.get(src);
  if (!m) { m = carveCloneMat(src, _wreckOff); m.vertexColors = true; if (m.emissiveMap) m.emissiveIntensity *= 0.04; /* (no lights on in a wreck) */ _wreckMats.set(src, m); }
  return m;
}
const _bakes = [];   // { f, keep, gen }: wreckage being merged, a few milliseconds a frame
function _freeBlock(k) {
  for (const im of k.meshes) { _givePiece(im); _fallMeshes--; }
  k.meshes.length = 0;
  if (_core && k.cores.length) { for (const c of k.cores) _freeCore(c.slot); _coresMoved(); }
  k.cores.length = 0;
}
// (the vertices of the wreckage being merged: place, normal, uv, colour. Kept from one to the next; plain
// arrays grown a number at a time were most of the garbage of a rampage)
const _wk = { n: 0, cap: 0, P: null, N: null, T: null, C: null };
function _wkRoom(more) {
  if (_wk.n + more <= _wk.cap) return;
  const cap = Math.max(4096, _wk.cap * 2, _wk.n + more);
  for (const [k, w] of [['P', 3], ['N', 3], ['T', 2], ['C', 3]]) { const a = new Float32Array(cap * w); if (_wk[k]) a.set(_wk[k].subarray(0, _wk.n * w)); _wk[k] = a; }
  _wk.cap = cap;
}
let _wkV = new Float64Array(11 * 32);   // (one cut polygon's vertices, as they will lie)
/** Triangle a, b, c of V (a block's, where it stood) cut to the block, less the holes, charred at the breaks and laid where
 *  the block lies (X; NM the normals'), onto the wreckage being merged. Returns how many vertices that took. */
function _cutTriangle(V, a, b, c, cuts, holes, X, NM) {
  const from = _wk.n;
  _polyN = 0;
  let poly = _newPoly();
  poly.n = 3;
  for (let q = 0; q < _PST; q++) { poly.a[q] = V[a + q]; poly.a[_PST + q] = V[b + q]; poly.a[2 * _PST + q] = V[c + q]; }
  for (const cut of cuts) { if (!poly.n) break; poly = _clipPoly(poly, cut[0], cut[1], cut[2]); }
  if (poly.n < 3) return 0;
  // Charred toward the breaks: the piece is split again a little within each, so the dark stays in that strip
  let parts = [poly];
  for (const [ax, sg, at] of cuts) {
    const inner = at + sg * _WRECK_CHAR, next = [];
    for (const q of parts) {
      const deep = _clipPoly(q, ax, sg, inner), rim = _clipPoly(q, ax, -sg, inner);
      if (deep.n >= 3) next.push(deep);
      if (rim.n >= 3) next.push(rim);
    }
    parts = next;
  }
  // (a hole broken into the building before it fell is a hole in its wreckage too: the piece is
  // split along the hole's sides and what lies inside it is left out)
  for (const hl of holes) {
    if (!parts.length) break;
    const hm = [hl.min.x, hl.min.y, hl.min.z], hx = [hl.max.x, hl.max.y, hl.max.z], next = [];
    for (let q of parts) {
      for (let ax = 0; ax < 3 && q.n >= 3; ax++) {
        const below = _clipPoly(q, ax, -1, hm[ax]), above = _clipPoly(q, ax, 1, hx[ax]);
        if (below.n >= 3) next.push(below);
        if (above.n >= 3) next.push(above);
        q = _clipPoly(_clipPoly(q, ax, 1, hm[ax]), ax, -1, hx[ax]);
      }
    }
    parts = next;
  }
  for (const { n: m, a: q } of parts) {
    if (_wkV.length < m * _PST) _wkV = new Float64Array(m * _PST * 2);
    for (let o = 0; o < m * _PST; o += _PST) {
      let d = _WRECK_CHAR;
      for (const [ax, sg, at] of cuts) d = Math.min(d, (q[o + ax] - at) * sg);
      const u = Math.max(0, d / _WRECK_CHAR), sh = 0.42 + 0.58 * u * u * (3 - 2 * u); // (0.2 over two units: a block cut on five sides was a black box)
      _fV.set(q[o], q[o + 1], q[o + 2]).applyMatrix4(X); _wkV[o] = _fV.x; _wkV[o + 1] = _fV.y; _wkV[o + 2] = _fV.z;
      _fV.set(q[o + 3], q[o + 4], q[o + 5]).applyMatrix3(NM).normalize(); _wkV[o + 3] = _fV.x; _wkV[o + 4] = _fV.y; _wkV[o + 5] = _fV.z;
      _wkV[o + 6] = q[o + 6]; _wkV[o + 7] = q[o + 7];
      _wkV[o + 8] = q[o + 8] * sh; _wkV[o + 9] = q[o + 9] * sh; _wkV[o + 10] = q[o + 10] * sh;
    }
    _wkRoom((m - 2) * 3);
    const { P, N, T, C } = _wk;
    for (let j = 1; j + 1 < m; j++) for (let e = 0; e < 3; e++) {
      const o = (e ? j + e - 1 : 0) * _PST, v = _wk.n++, p = v * 3;
      P[p] = _wkV[o]; P[p + 1] = _wkV[o + 1]; P[p + 2] = _wkV[o + 2];
      N[p] = _wkV[o + 3]; N[p + 1] = _wkV[o + 4]; N[p + 2] = _wkV[o + 5];
      T[v * 2] = _wkV[o + 6]; T[v * 2 + 1] = _wkV[o + 7];
      C[p] = _wkV[o + 8]; C[p + 1] = _wkV[o + 9]; C[p + 2] = _wkV[o + 10];
    }
  }
  return _wk.n - from;
}
/** The kept blocks of f become its wreckage. A generator: it yields between slices of the work
 *  (_runBakes gives it a few milliseconds a frame), and the live blocks stay drawn until it is done. */
function* _bakeWreck(f, keep) {
  const rec = { meshes: [], cores: [], fade: -1, scorch: -1 };
  let budget = _WRECK_VERTS, work = 0;
  for (const s of f.near) {
    const g = s.im.geometry, mat = s.im.material, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color, ix = g.index;
    if (Array.isArray(mat) || !pos || !nor) continue;
    const ST = _PST, cnt = ix ? ix.count : pos.count;
    // (every vertex as it stood: place, then normal / uv / colour as the model has them)
    const V = new Float32Array(pos.count * ST);
    for (let i = 0, o = 0; i < pos.count; i++, o += ST) {
      _fV.fromBufferAttribute(pos, i).applyMatrix4(s.m0);
      V[o] = _fV.x; V[o + 1] = _fV.y; V[o + 2] = _fV.z;
      V[o + 3] = nor.getX(i); V[o + 4] = nor.getY(i); V[o + 5] = nor.getZ(i);
      if (uv) { V[o + 6] = uv.getX(i); V[o + 7] = uv.getY(i); }
      if (col) { V[o + 8] = col.getX(i); V[o + 9] = col.getY(i); V[o + 10] = col.getZ(i); } else V[o + 8] = V[o + 9] = V[o + 10] = 1;
      if ((i & 2047) === 2047) yield;
    }
    yield;
    // (...and every triangle's box: each kept block asks after all of them)
    const at3 = (i) => (ix ? ix.getX(i) : i) * ST, box = new Float32Array(Math.floor(cnt / 3) * 6);
    for (let i = 0, o = 0; o < box.length; i += 3, o += 6) {
      const a = at3(i), b = at3(i + 1), c = at3(i + 2);
      for (let q = 0; q < 3; q++) { const u = V[a + q], v = V[b + q], w = V[c + q]; box[o + q] = u < v ? (u < w ? u : w) : v < w ? v : w; box[o + 3 + q] = u > v ? (u > w ? u : w) : v > w ? v : w; }
    }
    yield;
    _wk.n = 0;
    for (const k of keep) {
      // (where the block lies: its last transform, and the normals' with the instance's own)
      _wX.makeRotationFromQuaternion(k.q).setPosition(k.p.x, k.p.y + (k.low || 0) - k.keepSink, k.p.z).multiply(k.A);
      const X = _wX.clone(), NM = new THREE.Matrix3().getNormalMatrix(_fM2.multiplyMatrices(X, s.m0));
      const lo = k.bmin, hi = k.bmax, cuts = [];   // (its finite sides: [axis, sign, at])
      for (let ax = 0; ax < 3; ax++) { if (lo.getComponent(ax) > -_FBIG / 2) cuts.push([ax, 1, lo.getComponent(ax)]); if (hi.getComponent(ax) < _FBIG / 2) cuts.push([ax, -1, hi.getComponent(ax)]); }
      for (let i = 0; i < cnt && budget > 0; i += 3) {
        if (++work > 600) { work = 0; yield; }
        const t = i * 2;
        if (box[t + 3] < lo.x || box[t] > hi.x || box[t + 4] < lo.y || box[t + 1] > hi.y || box[t + 5] < lo.z || box[t + 2] > hi.z) continue;
        work += 7;   // (cutting one is the work, not passing one over)
        budget -= _cutTriangle(V, at3(i), at3(i + 1), at3(i + 2), cuts, f.holes, X, NM);
      }
    }
    if (_wk.n < 3) continue;
    const geo = new THREE.BufferGeometry();
    for (const [name, k, w] of [['position', 'P', 3], ['normal', 'N', 3], ['uv', 'T', 2], ['color', 'C', 3]]) geo.setAttribute(name, new THREE.BufferAttribute(_wk[k].slice(0, _wk.n * w), w));
    const im = new THREE.InstancedMesh(geo, _wreckMat(mat), 1);
    im.setMatrixAt(0, _fM2.identity());
    im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = s.im.receiveShadow; im.userData.fallWreck = true;
    im.computeBoundingSphere();
    rec.meshes.push(im);
    yield;
  }
  // Done: the merged wreckage in, the live blocks out, in the same frame (their insides stay, where they lie)
  for (const im of rec.meshes) f.scene.add(im);
  for (const k of keep) {
    if (rec.meshes.length && _core) {
      _wX.makeRotationFromQuaternion(k.q).setPosition(k.p.x, k.p.y + (k.low || 0) - k.keepSink, k.p.z).multiply(k.A);
      for (const c of k.cores) { const m = new THREE.Matrix4().multiplyMatrices(_wX, c.C0); _core.im.setMatrixAt(c.slot, m); rec.cores.push({ slot: c.slot, m }); }
      _coresMoved();
      k.cores.length = 0;
    }
    _freeBlock(k);
  }
  if (!rec.meshes.length) return;
  // It lies in its own mess: broken masonry heaped against the blocks, and the ground burnt black under them
  let cx = 0, cz = 0, far = 0, heaps = 0;
  for (const k of keep) { cx += k.p.x / keep.length; cz += k.p.z / keep.length; }
  for (const k of keep) {
    far = Math.max(far, Math.hypot(k.p.x - cx, k.p.z - cz) + k.rest * 1.6);
    if (heaps >= 20 || !_debrisTemplates.length || f.b.fest) continue;
    for (let j = 0; j < 5; j++, heaps++) {
      const sz = THREE.MathUtils.clamp(k.rest * rand(0.45, 0.95), 0.8, 3), a = rand(0, Math.PI * 2), r = k.rest * rand(0.8, 1.8), px = k.p.x + Math.cos(a) * r, pz = k.p.z + Math.sin(a) * r;
      _placeRubbleInstanced(f.scene, sz, f.tint, px, heapTopAt(px, pz), pz, rand(-0.3, 0.3), rand(0, Math.PI * 2), rand(-0.3, 0.3));
    }
  }
  rec.scorch = _scorchAt(f.scene, cx, cz, THREE.MathUtils.clamp(far * 1.15, 4, 60));
  rec.x = cx; rec.z = cz; rec.r = far; rec.low = 0; rec.at = keep.map((k) => [k.p.x, k.p.z, k.low || 0]); // (as the ground is now: _lieDown)
  _wrecks.push(rec);
  // (too much lying about: the oldest sinks away)
  const live = _wrecks.filter((w) => w.fade < 0);
  let meshes = live.reduce((n, w) => n + w.meshes.length, 0);
  for (let i = 0; live.length - i > 1 && (live.length - i > _WRECK_MAX || meshes > _WRECK_MESHES); i++) { live[i].fade = typeof f.world.time === 'number' ? f.world.time : 0; meshes -= live[i].meshes.length; }
}
function _runBakes() {
  if (!_bakes.length) return;
  const t0 = performance.now();
  const ms = _bakes.length > 4 ? 4 : 2.5;   // (a street of them waiting: a little more a frame)
  while (_bakes.length && performance.now() - t0 < ms) if (_bakes[0].gen.next().done) _bakes.shift();
}
const _WRECK_FADE = 1.8;   // s an old wreck takes to sink away
function _updateWrecks(now) {
  for (let i = _wrecks.length - 1; i >= 0; i--) {
    const w = _wrecks[i];
    if (w.fade < 0) continue;
    const u = (now - w.fade) / _WRECK_FADE;
    if (u >= 1 || u < 0) { _dropWreck(w); _wrecks.splice(i, 1); continue; }
    _fM.makeTranslation(0, (w.low || 0) - u * u * 9, 0);
    for (const im of w.meshes) { im.matrix.copy(_fM); im.matrixWorld.copy(_fM); }
    if (_core && w.cores.length) { for (const c of w.cores) _core.im.setMatrixAt(c.slot, _fM2.multiplyMatrices(_fM, c.m)); _coresMoved(); }
  }
}
function _dropWreck(rec) {
  for (const im of rec.meshes) { im.parent && im.parent.remove(im); im.geometry.dispose(); im.dispose(); }
  if (_core && rec.cores.length) { for (const c of rec.cores) _freeCore(c.slot); _coresMoved(); }
  if (_scorch && rec.scorch >= 0) { _scorch.im.setMatrixAt(rec.scorch, _zeroMatrix); _scorch.im.instanceMatrix.needsUpdate = true; _scorch.free.push(rec.scorch); rec.scorch = -1; }
}
function _endFall(f, inScene = true) {
  if (f.done) return;
  f.done = true;
  if (f.counted) { f.counted = false; _squashN--; }
  if (f.ruin) return;   // (it lies there flattened for the rest of the round: nothing to take away)
  // (the blocks that stay are handed to the merge; everything else goes now)
  const keep = [];
  if (f.bands && inScene && f.scene) for (const band of f.bands) if (band.blocks) { for (const k of band.blocks) if (k.keep) keep.push(k); band.blocks = band.blocks.filter((k) => !k.keep); }
  // The tower's foot, standing where it stood: kept like a block that never moved, charred at its break, rubble on it
  const stand = f.bands && inScene && f.scene ? f.bands.find((bd) => bd.standing && bd.meshes.length) : null;
  if (stand) {
    const pc = new THREE.Vector3(f.x, stand.hgt / 2, f.z);
    // (its box: its own footprint, a little over, from just under the street to the break; a model may hold parts far off)
    keep.unshift({ meshes: stand.meshes.splice(0), cores: [], keep: true, keepSink: 0, stump: true, low: f.low || 0,
      bmin: new THREE.Vector3(f.x - f.w / 2 - 1.5, -0.5, f.z - f.d / 2 - 1.5), bmax: new THREE.Vector3(f.x + f.w / 2 + 1.5, stand.hgt, f.z + f.d / 2 + 1.5),
      p: pc, q: new THREE.Quaternion(), A: new THREE.Matrix4().makeTranslation(-pc.x, -pc.y, -pc.z), rest: stand.hgt / 2, hits: 1 });
    addRuinCap(f.scene, _fM.makeTranslation(f.x, stand.hgt - 0.1 + (f.low || 0), f.z).multiply(_fM2.makeScale(f.w * 0.9, Math.min(2.2, 0.6 + f.size * 1.6), f.d * 0.9)), f.tint);
  }
  if (keep.length) _bakes.push({ f, keep, gen: _bakeWreck(f, keep) });
  if (f.bands) for (const band of f.bands) {
    for (const im of band.meshes) { _givePiece(im); _fallMeshes--; }
    for (const k of band.blocks || []) _freeBlock(k);
  } else if (inScene) {
    for (const sl of f.slots) { sl.im.setMatrixAt(sl.idx, _zeroMatrix); sl.im.instanceMatrix.needsUpdate = true; }
    if (f.body) { f.body.im.setMatrixAt(f.body.idx, _zeroMatrix); f.body.im._matrixDirty = true; }
  }
  if (f.near) _doneNear(f.near);
  if (f.obj) {
    const b = f.b;
    f.obj.parent && f.obj.parent.remove(f.obj);
    b.group.parent && b.group.parent.remove(b.group);
    b.group.traverse((o) => { const g = o.geometry; if (g && !g.userData.template && !g.userData.shared) g.dispose(); });
  }
}
// ---- Structure: buildings that break where they are hit and fall as their structure decides ----
// (docs/destruction-plan.md, part 4.) A building of _ST_MIN_H and up that is hit gets a structure
// (structure.js): a coarse grid of load-bearing cells fitted to its own model (the outline of
// its triangles level by level: setbacks, round plans and podiums are in it), in the frame of
// its lot. Every blow takes health from the cells where it landed and crushes those that run
// out; the structure is solved again, and what is no longer held up comes loose as rigid
// chunks that fall, tip, slide and pile up in a rigid-body world (chunkPhysics.js), and crush
// and bring down what they land on, their own building first: a storey cut through drops the
// top onto the rest, which gives way floor by floor if it cannot take it; a tower undermined on
// one side goes over that way.
// How it is drawn: the tear shader's mode 4. The building leaves the city's shared meshes and
// is drawn as copies of its own meshes that look each fragment's cell up in a small texture
// (the mask: a level a row; r the id of the piece the cell belongs to, g how near a break);
// what stands draws id 1, every chunk its own id with its body's transform. So a piece in the
// street is exactly the piece missing from the building, whatever its shape, at a draw per
// mesh. Behind every break the structure shows: floors and columns (the instanced insides).
// Budgets: _ST_MAX buildings with a structure, _ST_CHUNKS loose pieces and _ST_MESHES draws at
// once; past them, and for low buildings, bridges, festival kit, landmarks built as their
// own meshes, buildings seen only as their far model, and online, the fall above is used.
// (an opened building is two or three draws, a couple of megabytes and a little of every frame: measured, 200 at once
// were 220 MB and some 4 ms. Loose pieces cost more, three draws each while they are about)
const _ST_MAX = isMobile ? 4 : Q_LOW ? 60 : 150, _ST_OVER = isMobile ? 1 : 8;
const _ST_CHUNKS = isMobile ? 10 : Q_LOW ? 150 : 220;
const _ST_MESHES = isMobile ? 16 : Q_LOW ? 640 : 1120;
const _ST_CELL = isMobile ? 4 : 3;               // u: a structural cell (a few bays, three or four storeys)
const _ST_DIM = isMobile ? [5, 14] : [8, 30];    // most cells across, and up
const _ST_MIN_H = 2.5;                            // u: lower than this (a kiosk, a shed) is only ever crushed
const _ST_KICK_H = 6;                            // u: lower than this it has no structure worth solving: a blow that fells it kicks it apart
const _ST_PER_FRAME = isMobile ? 1 : 3;          // structures made in one frame (each slices its model level by level)
const _ST_HP = 0.55;                             // a full level's cells together hold this share of the building's health
const _ST_DOWN = 0.4;                            // less than this of its structure standing: the building is down
const _ST_K_HIT = 0.0024;                        // health a building takes from a piece landing on it, per unit of energy
const _ST_BREAK = 55;                            // energy per cell (u2/s2) a piece loses in a blow before it breaks up
const _ST_LOSE = [0.1, 0.05, 0.02, 0];           // share of its cells a piece may lose to one blow, by how often it has broken up
// How a building breaks, by what it is built of. A steel frame holds together: large pieces, some left hanging by
// what has not yet torn, glass all round a blow. Masonry and low concrete crumble: more of a piece is lost to every
// blow, it breaks into more and smaller ones, with more dust, and nothing hangs.
//   lose: x the share of its cells a piece loses to a blow; parts: more pieces when it breaks up; flung: the most
//   fine cells in a piece a blow knocks out; hang: the chance a piece that comes loose beside standing structure
//   hangs from it first; dust: x the dust; glass: x the glass
const _ST_MAT = {
  frame: { lose: 1, parts: 0, flung: 16, hang: 0.6, dust: 1, glass: 1 },
  masonry: { lose: 1.9, parts: 2, flung: 9, hang: 0, dust: 1.5, glass: 0.25 },
};
// (masts, bridges, wheels of steel and the like: no floors in them, whatever their slices say)
const _ST_OPEN = new Set(['tokyo_skytree', 'tokyo_tower', 'rainbow_bridge', 'golden_gate_bridge', 'washington_monument', 'space_needle', 'seattle_convention_center_arch', 'roosevelt_island_tramway']);
const _ST_RUIN = 2.0;                            // s a ruin that must make room takes to sink away
const _structs = [];
const _stRecs = [];        // every loose piece: { st, id, cells, n, body, meshes, cores, inv0, M, ... }
let _chunkWorld = null, _stChunks = 0, _stMeshes = 0, _stMadeT = -1, _stMadeN = 0, _stLast = null, _stSeq = 0, _stDustT = -1;
const _stQ = new THREE.Quaternion(), _stP = new THREE.Vector3(), _stOne = new THREE.Vector3(1, 1, 1), _stM = new THREE.Matrix4(), _stV = new THREE.Vector3();

/** Room for a structure of n meshes. The building that is hit now always comes first: for it the ruin that has lain
 *  longest sinks away with the pieces round it (the new one need not wait: there may be _ST_OVER too many for the two
 *  seconds that takes), or, with no ruin at rest, a damaged building far off is made whole again. */
function _stRoom(world, n) {
  const kp = world.kaijuPos, kp0 = kp && Number.isFinite(kp.x) && Number.isFinite(kp.z) ? kp : null, now = world.time;
  let live = 0;
  for (const q of _structs) if (q.fade < 0) live++;
  if (live >= Math.max(isMobile ? _ST_MAX : 40, _ST_MAX * (1 - 0.6 * _stLoad))) { // (fewer while the machine is behind: _stGovern)
    let pick = null, best = -Infinity;
    for (const q of _structs) {
      if (q.fade >= 0) continue;
      let busy = q.down && now - q.downT < 4 && now >= q.downT;
      for (const r of q.chunks.values()) if (r.held || (r.fade < 0 && r.restT < 0)) { busy = true; break; }
      if (busy) continue;
      const d2 = kp0 ? (q.x - kp0.x) ** 2 + (q.z - kp0.z) ** 2 : 1e6 - q.seq;
      if (!q.down && d2 < 2500) continue; // (not the one the kaiju is at)
      const score = q.down ? 1e12 - q.seq : d2;
      if (score > best) { best = score; pick = q; }
    }
    if (pick && pick.down) {
      pick.fade = now;
      for (const r of pick.chunks.values()) if (!r.dead && r.fade < 0) _stSink(r, now);
    } else if (pick) _stDrop(pick, true);
  }
  for (let k = 0; k < 40 && _stMeshes + _stOwes + n > _ST_MESHES && _stEvict(world, n) === false && _stRecs.some((r) => !r.dead && r.fade < 0 && r.restT >= 0); k++);
  return _stFits(n);
}
const _stFits = (n) => _structs.length < _ST_MAX + _ST_OVER && _stMeshes + _stOwes + n <= _ST_MESHES + 24;
/** A loose piece starts to sink away. */
function _stSink(rec, now) {
  rec.fade = now;
  if (rec.body && _chunkWorld) { _chunkWorld.removeBody(rec.body); rec.body = null; _stChunks--; }
}
// Blows on buildings that could not get their structure in the frame they were hit (three are made in one: a fist takes
// in half a block): they get it in the next, and the blow with it, rather than a painted hole and the old fall.
const _stLater = [];
// One that this blow has killed stands a frame or two longer, and comes down as itself, to the credit of who did it
// (world.asNow), not by the old fall, which was the dearest thing in the frame besides.
// One clock for all of it, whatever asked for it: blows, collapses, what the pieces hit, their meshes, the masks, the rooms.
// Each used to have some milliseconds of its own, looked at between one job and the next, and together they were longer
// than a frame. Past _ST_BUSY_MS what can wait goes to the next frame: a blow (_stDefer), a piece's landing (_stTake), the
// meshes of a new piece (_stBare: until the mask is made anew it is still drawn where it was, part of the wall), the mask.
const _ST_BUSY_MS = 9, _ST_DRESS_MS = 6;
// (A frame, here, is from the end of one _updateStructs to the end of the next: a power fired by a key does its damage before
// the frame's own clock has moved on, and by that clock the frame had its nine milliseconds twice)
let _stBusyMs = 0, _stBusyT = -1, _stSince = 0;   // (_stSince: when the stretch of it that is going on began, 0: none is)
function _stBusy(world) { if (!(Math.abs(world.time - _stBusyT) < 0.25)) { _stBusyT = world.time; _stBusyMs = 0; _stSince = 0; } return _stBusyMs; }
/** ms spent breaking buildings in this frame so far */
function _stSpent(world) { return _stBusy(world) + (_stSince ? performance.now() - _stSince : 0); }
/** A stretch of it begins; false: it is part of one that has. */
function _stOpen(world) { if (!world) return false; _stBusy(world); if (_stSince) return false; _stSince = performance.now() || 1e-9; return true; }
function _stClose(world, mine) { if (mine && _stSince) { const t = performance.now() - _stSince; _stBusy(world); _stBusyMs += t; _stSince = 0; } }
/** ms the blows of this moment have taken. (By world.time: a shell or a fire comes after the last _updateStructs, and what it
 *  cost is not the doing of the blow in the next frame) */
let _stBlowMs = 0, _stBlowT = -1;
function _stBlows(world) { if (_stBlowT !== world.time) { _stBlowT = world.time; _stBlowMs = 0; } return _stBlowMs; }
/** whole: it waits for its plan, or for the other work of the frame, and not because this same blow has taken in half a block already:
 *  it is dealt as if it had not waited (what stands rocks, what it kills breaks where it was hit, and counts as felled by it at once). */
function _stDefer(world, b, amount, hit, blow, whole = false) {
  if ((b._st ? b._st.fade >= 0 : !_stMay(world, b, true)) || _stLater.length > 160) return false;
  const kill = b.hp <= 0;
  if (kill) { b.hp = b.maxHp * 0.01; if (b._doomed) return true; b._doomed = true; b._felled = whole; }
  _stLater.push({ b, amount, hit: hit.clone(), blow, t: world.time, kill, whole, from: null, by: world.asNow ? world.asNow() : null });
  return true;
}
/** What a blow that landed whole does to a building with a structure besides breaking it. had: its health before the structure was looked at. */
function _stFelt(world, b, st, had, amount) {
  // (it gives out with health to spare: its structure was cut from under it, not ground down)
  if (b.hp <= 0 && had > b.maxHp * 0.25) st.undermined = had / b.maxHp;
  // (what stands rocks away from a real blow and comes back: _stSag)
  if (amount >= b.maxHp * 0.05 && b.hp > 0) { st.joltT = world.time; st.joltK = Math.min(1, 0.45 + amount / b.maxHp * 2); st.joltX = st.blowX; st.joltZ = st.blowZ; }
}
function _stCatchUp(world) {
  let did = 0;   // (one a frame whatever the frame has cost, or on a slow machine they would wait until they are let go)
  for (let k = 0; k < _stLater.length; k++) {
    if (did && _stSpent(world) > _ST_BUSY_MS) return;
    const q = _stLater[k], b = q.b, age = world.time - q.t, long = q.kill && age > 0.5;
    // (let go after a second and a half; one that waits for a plan that is being made, after three)
    if (b.destroyed || age < 0 || (!q.kill && age > (!isMobile && b._stPlan && b._stPlan.room ? 3 : 1.5))) { _stLater.splice(k--, 1); continue; }
    const mine = _stOpen(world);
    try {
      // (its plan a few milliseconds a frame; after 0.3 s the rest of it in one go)
      const st = _structFor(world, b, true, age <= 0.3);
      if (!st && !long) continue;
      did = 1;
      _stLater.splice(k--, 1);
      const deal = () => {
        if (st && q.amount >= b.maxHp * 0.03) _steelFor(world, st);
        if (st) _seeded(b._rng || (b._rng = _rngFor(b)), () => { const hit = _stStrike(world, st, q.amount, q.hit, q.blow); if (!q.kill || q.whole) _stSolve(world, st, hit, false, q.amount / b.maxHp); });
        const had = b.hp;
        if (st && !q.kill) _stHealth(st);
        if (q.kill) b.hp = 0;
        // (not known whose blow it was: it does not fall to this one)
        else if (!q.by) b.hp = Math.max(b.hp, b.maxHp * 0.02);
        if (st && q.whole && !q.kill) _stFelt(world, b, st, had, q.amount);
        if (b.hp <= 0 && !_steelHolds(world, b)) b.collapse(world);
      };
      if (q.by) q.by(deal); else deal();
      if (q.from && b.destroyed && b.h >= _SQUASH_H) world.onStructStyle?.('domino', q.from, b);
    } finally {
      _stClose(world, mine);
      if (q.kill && !b.destroyed && !_stLater.includes(q)) b._doomed = b._felled = false;   // (something in there threw: the next blow fells it)
    }
  }
}
/** What the pieces hit, while there is time for it in this frame; the rest in the next (a piece's hardest blow, if there were
 *  several): it has stopped against what it hit by then, and goes on through it. */
const _stHeldHits = [];
function _stTake(world, h, now) {
  const rec = h.body.tag;
  if (!rec || rec.dead || _stSpent(world) <= _ST_BUSY_MS) { _stHit(world, h, now); return; }
  // (as it was going before this step: that is what its pieces go on with, _stBreak)
  h.t = h.at = now; h.vx = h.body.vx; h.vy = h.body.vy; h.vz = h.body.vz;
  if (!rec.hitWait) { rec.hitWait = h; _stHeldHits.push(rec); } else if (h.energy > rec.hitWait.energy) { h.t = rec.hitWait.t; rec.hitWait = h; }
}
function _stTakeHeld(world, now) {
  for (let n = 0; _stHeldHits.length && (!n || _stSpent(world) <= _ST_BUSY_MS || now - _stHeldHits[0].hitWait.t > 0.1); n++) { const rec = _stHeldHits.shift(), h = rec.hitWait; rec.hitWait = null; _stHit(world, h, now); }
}
// ---- Ahead of the blow: the big buildings about the kaiju, nearest first, a millisecond a frame while nothing is breaking.
// (The small ones take no longer than that when they are hit. What is not hit after all is let go when there are too many.)
const _ST_AHEAD_MS = 1, _ST_AHEAD_R = 42, _ST_AHEAD_BIG = 5000, _ST_PLANS = 28;
let _stAheadT = -1; const _stAheadList = [];
function _stBig(b) {
  if (b._stCorners === undefined) { b._stCorners = 0; for (const s of b._glbSlots) if (!s.im.isKit && !s.im.userData.lodFar) { const g = s.im.geometry; b._stCorners += g.index ? g.index.count : g.attributes.position.count; } }
  return b._stCorners >= _ST_AHEAD_BIG;
}
function _stAhead(world, now) {
  const kp = world.kaijuPos, grid = world.buildingGrid;
  if (isMobile || !kp || !Number.isFinite(kp.x) || !Number.isFinite(kp.z) || !grid || typeof grid.forEachNear !== 'function' || _stSpent(world) > 2) return;
  if (now - _stAheadT > 0.3 || now < _stAheadT) {
    _stAheadT = now;
    const far = (b) => Math.hypot(b.x - kp.x, b.z - kp.z) - Math.max(b.w, b.d) / 2;
    for (const P of _stPlans) if (P.b.destroyed || P.b._st) _stPlanDrop(P.b);
    if (_stPlans.size > _ST_PLANS) {
      const wait = new Set(_stLater.map((q) => q.b));
      for (const P of [..._stPlans].filter((q) => !wait.has(q.b)).sort((p, q) => far(q.b) - far(p.b)).slice(0, _stPlans.size - _ST_PLANS)) _stPlanDrop(P.b);
    }
    _stAheadList.length = 0;
    // (one on fire first: a fire's damage comes from nowhere in particular, and does not wait)
    for (const { b } of _burning) if (!b.destroyed && !b._st && !b._crit && b._glbSlots && b._glbSlots.length && !(b._stPlan && b._stPlan.all) && _stBig(b) && _stMay(world, b, true)) _stAheadList.push({ b, d: -1e3 });
    grid.forEachNear(kp.x, kp.z, _ST_AHEAD_R, (b) => {
      if (b.destroyed || b._st || b._burn || b._crit || !b._glbSlots || !b._glbSlots.length || (b._stPlan && b._stPlan.all) || !_stBig(b)) return;
      const d = far(b);
      if (d < _ST_AHEAD_R && _stMay(world, b, true)) _stAheadList.push({ b, d });
    });
    _stAheadList.sort((p, q) => p.d - q.d);
    _stAheadList.length = Math.min(_stAheadList.length, _ST_PLANS - 4);
  }
  while (_stAheadList.length) {
    const b = _stAheadList[0].b;
    if (b.destroyed || b._st || b._crit || !_stMay(world, b, true)) { _stAheadList.shift(); continue; }
    if (_stPlanRun(_stPlanOf(b, null), _ST_AHEAD_MS, true)) _stAheadList.shift();
    return;
  }
}

/** b's structure: the one it has, or a new one if it can have one now. null: it keeps the old damage and fall. */
/** The meshes of a landmark built as its own objects (a great wheel, a pavilion), as the slots an instanced building
 *  has: { im: the mesh, idx: -1, m0: where it stands, real: true }. null: not such a building, or too many. */
function _stOwnSlots(b) {
  const top = b.customMesh;
  if (!top || top === _GLB_MARKER || !top.isObject3D || !top.parent) return null;
  top.updateWorldMatrix(true, true);
  const out = [];
  let bad = false;
  top.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.stays) return; // (stays: a fountain's water is no part of its walls. Cut up with them it was the one see-through wreck in the city: two programs of its own, a second of standing still)
    if (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry.attributes.position) { bad = true; return; }
    out.push({ im: o, idx: -1, m0: o.matrixWorld.clone(), real: true });
  });
  return bad || !out.length || out.length > 10 ? null : out;
}
/** A slot of the building leaves the city's shared meshes (or, a mesh of its own, is hidden); back: it returns. */
function _stHide(sl, back = false) {
  if (sl.real) { sl.im.visible = back; return; }
  sl.im.setMatrixAt(sl.idx, back ? sl.m0 : _zeroMatrix); sl.im.instanceMatrix.needsUpdate = true;
}
/** How high a building must be to have a structure, u: a museum less, there is something to see in it. */
const _stLeast = (b) => { const m = museumOf(b.landmarkId, _carLevel); return !m ? _ST_MIN_H : m.min || (m.ground ? 2 : _ST_MIN_H); };
/** The meshes b's structure would be made of, or null: it can have none. (Its near model may be hidden for the moment, a
 *  tower hit from across the river: the structure draws copies of it all the same.) */
function _stMay(world, b, low) {
  if (world.noStructure || world.noCrownSnap === true || !world.scene || typeof world.time !== 'number') return null;
  if (b.fest || b.isFence || b.comesDownWhole || b._wound || b._crownCut || !(b.h >= (low ? _stLeast(b) : _SQUASH_H))) return null;
  const own = b._glbSlots && b._glbSlots.length ? null : _stOwnSlots(b);
  if (!own && !(b._glbSlots && b._glbSlots.length)) return null;
  const near0 = own || b._glbSlots.filter((s) => !s.im.userData.lodFar);
  if (!near0.length || near0.length > 10 || !near0.every((s) => s.im.parent && (!own || s.im.visible !== false))) return null;
  return { own, near0 };
}
/** low: a building under _SQUASH_H may have one too (a blow, not a foot coming down on it: that one is crushed).
 *  wait: null also while its plan is not ready. */
function _structFor(world, b, low = false, wait = false) {
  _stCut = null;
  if (b._st) return b._st.fade >= 0 ? null : b._st;
  const may = _stMay(world, b, low);
  if (!may) return null;
  const { own, near0 } = may, n = near0.length;
  // (in one go on a phone, whose plans are small; and for what moves by itself, a great wheel, a building that sags: its plan
  // would be out of date in every frame, and never done)
  if (isMobile || own || b._crit) wait = false;
  // (one whose plan was begun in an earlier frame waits for that alone, whatever this frame has made)
  if (_stMadeFull(world) || (wait && _stMadeMs > _ST_MAKE_MS)) { if (b._stPlan && b._stPlan.room) _stCut = b; return null; }
  // (room first: with none, nothing is worked out for nothing. Asked once for each: a ruin is sent away every time)
  const asked = !!(b._stPlan && b._stPlan.room);
  if (!asked && !_stRoom(world, n)) return null;
  if (b._crit) _clearCritical(b, true);
  // (wait: the blow can. What there is not the time for now is gone on with in the next frame)
  const t0 = performance.now(), P = _stPlanOf(b, own);
  let made = null;
  P.room = true;
  if (!_stPlanRun(P, wait ? _ST_MAKE_MS - _stMadeMs : Infinity)) _stCut = b;
  else if (!asked || _stFits(n) || _stRoom(world, n)) made = _structMake(world, b, own, P);
  else P.room = false;
  _stMadeMs += performance.now() - t0;
  return made;
}
let _stCut = null;       // the building whose plan there was not the time for, the last time one was asked for its structure
/** No more structures in this frame? */
function _stMadeFull(world) {
  if (_stMadeT !== world.time) { _stMadeT = world.time; _stMadeN = 0; _stMadeMs = 0; }
  return _stMadeN >= _ST_PER_FRAME || (_stMadeN > 0 && _stMadeMs > _ST_MAKE_MS);
}
const _ST_MAKE_MS = 5;   // ms of a frame there is for making structures: past it the rest wait for the next (_stDefer)
let _stMadeMs = 0;
/** What the structure of b would be: the grid of its cells, which of them are building, where there are rooms, which triangle
 *  is in which cell. All of it depends on its model and where it stands alone, and it was the longest part of the frame
 *  a blow landed in (5 to 15 ms, 100 for a tower in Chicago). So it is worked out in steps, stopped by the clock: ahead, for the
 *  big buildings about the kaiju (_stAhead); for one that is hit before it is ready, over the next frames, the blow
 *  waiting for it (_stDefer). In one go or in fifty, the numbers are the same. */
function* _stPlanSteps(P, b, own) {
  const slots = P.slots = own || b._glbSlots.map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, idx: s.idx, m0 }; });
  const near = P.near = own || slots.filter((s) => !s.im.userData.lodFar);
  P.geos = [];
  // (what stood on its roof is put together the first time it is asked for: roofKit.js)
  for (const q of near) { const g = q.im.geometry; P.geos.push(g); P.corners += g.index ? g.index.count : g.attributes.position.count; if (q.im.isKit) yield; }
  const all = P.tris = _tooDetailed(near) ? null : [];
  if (all) for (const q of near) { all.push(_meshTris(q)); yield; }
  const tris = all && (all.length > 1 ? all.filter((_, k) => !near[k].im.isKit) : all); // (the building's own: what stands on its roof has no say in its cells and rooms)
  const ob = b.obb, bx = b.group.position.x, bz = b.group.position.z, c = ob ? ob.c : 1, s = ob ? ob.s : 0;
  let W = ob ? ob.hw * 2 : b.w, D = ob ? ob.hd * 2 : b.d, cx = bx, cz = bz;
  const H = b.h;
  if (tris) {
    // (the grid sits on the model itself, in the lot's frame: a model may be off its lot's middle. Parts far
    // off it, which some hold, are left to the cells at the grid's edge)
    const m = Math.max(2, 0.15 * Math.max(W, D));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const { V } of tris) { for (let i = 0; i < V.length; i += 3) {
      const rx = V[i] - bx, rz = V[i + 2] - bz, lx = c * rx - s * rz, lz = s * rx + c * rz;
      if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (lz < z0) z0 = lz; if (lz > z1) z1 = lz;
    } yield; }
    x0 = Math.max(x0, -W / 2 - m); x1 = Math.min(x1, W / 2 + m); z0 = Math.max(z0, -D / 2 - m); z1 = Math.min(z1, D / 2 + m);
    if (x1 - x0 > 1 && z1 - z0 > 1) {
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      cx = bx + mx * c + mz * s; cz = bz - mx * s + mz * c;
      W = x1 - x0; D = z1 - z0;
    }
  }
  // (a low building: smaller cells, so that kicked apart it is a handful of pieces and not two halves; one level if it is one)
  const cell = H < _ST_KICK_H ? Math.min(_ST_CELL, isMobile ? 3 : 2) : _ST_CELL;
  const dim = (len, most) => (len < cell * 1.5 ? 1 : THREE.MathUtils.clamp(Math.round(len / cell), 2, most));
  const nx = dim(W, _ST_DIM[0]), nz = dim(D, _ST_DIM[0]), ny = H < 4.5 ? 1 : THREE.MathUtils.clamp(Math.round(H / _ST_CELL), 2, _ST_DIM[1]);
  const sx = W / nx, sy = H / ny, sz = D / nz, N = nx * ny * nz;
  // Where there is building in each cell: four points of it against the model's outline at its level
  // (and from above, by quarters of a cell: the plan the street gives way under when it falls, groundField.js planDist)
  const solid = new Uint8Array(N), fill = new Uint8Array(N).fill(4), lot = { nx: nx * 2, nz: nz * 2, sx: sx / 2, sz: sz / 2, cells: new Uint8Array(nx * nz * 4) };
  // (hollow: there are no rooms in it: a bridge, a wheel or a pavilion, a lattice the slices make nothing of)
  // (nor in a landmark that is a bridge: flats with wallpaper and floors stood in the Queensboro's granite pier when it was down)
  // (but in a museum, however low, there is what it shows: museumRooms.js)
  // (and in one that says what its rooms are: furnished, 'hotel' or 'halls', buildingInteriors.js)
  let hollow = !!b.isBridge || (!museumOf(b.landmarkId, _carLevel) && !b.furnished && (!!own || (b.h < _SQUASH_H && !!b.landmarkId))) || /(^|_)bridge(_|$)/.test(b.landmarkId || '');
  if (tris) {
    let low = 0;
    for (let iy = 0; iy < ny; iy++) {
      const segs = _outlineAt(tris, (iy + 0.5) * sy), within = insideOf(segs);
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        let n = 0;
        for (let k = 0; k < 4; k++) {
          const lx = (ix + (k & 1 ? 0.72 : 0.28)) * sx - W / 2, lz = (iz + (k & 2 ? 0.72 : 0.28)) * sz - D / 2;
          if (within(cx + lx * c + lz * s, cz - lx * s + lz * c)) { n++; lot.cells[ix * 2 + (k & 1) + 2 * nx * (iz * 2 + (k >> 1))] = 1; }
        }
        const i = ix + nx * (iz + nz * iy);
        fill[i] = n;
        if (n >= 2) { solid[i] = 1; if (iy < ny / 2) low++; }
      }
      // (a tower so slim, or so set between two cells, that it fills half of none: the cells it is in at all, or the one its
      // middle is in, and down from there to what it stands on. Its upper floors had no structure, and no rooms)
      const o = nx * nz * iy;
      let got = false, some = false;
      for (let k = 0; k < nx * nz; k++) { if (solid[o + k]) { got = true; break; } if (fill[o + k]) some = true; }
      if (!got && segs.length) {
        const down = (k) => { for (let y = iy; y >= 0 && !solid[k + nx * nz * y]; y--) { solid[k + nx * nz * y] = 1; if (y < ny / 2) low++; } };
        if (some) { for (let k = 0; k < nx * nz; k++) if (fill[o + k]) down(k); } else {
          let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
          for (let q = 0; q < segs.length; q += 2) { const rx = segs[q] - cx, rz = segs[q + 1] - cz, lx = c * rx - s * rz, lz = s * rx + c * rz; x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); z0 = Math.min(z0, lz); z1 = Math.max(z1, lz); }
          // (not a chimney or a mast)
          if (x1 - x0 > 1.5 && z1 - z0 > 1.5) down(THREE.MathUtils.clamp(Math.floor(((x0 + x1) / 2 + W / 2) / sx), 0, nx - 1) + nx * THREE.MathUtils.clamp(Math.floor(((z0 + z1) / 2 + D / 2) / sz), 0, nz - 1));
        }
      }
      yield;
    }
    // (a model the slices make nothing of, most of its lower levels empty, or an open frame: it is taken for its box. By
    // levels, not by how much of the plan is filled: a slim tower on a broad podium is a building like any other)
    let lvls = 0, base = 0, bare = 0;
    for (let iy = 0; iy < ny; iy++) { let n = 0; for (let k = 0; k < nx * nz; k++) n += solid[k + nx * nz * iy]; if (!iy) base = n; if (!n && iy < ny * 0.85) bare++; }
    for (let iy = 0; iy < ny / 2; iy++) for (let k = 0; k < nx * nz; k++) if (solid[k + nx * nz * iy]) { lvls++; break; }
    if (_ST_OPEN.has(b.landmarkId) || (low < 0.25 * nx * nz * Math.ceil(ny / 2) && (!low || lvls < Math.ceil(ny / 2) * 0.7) && !(base >= 0.2 * nx * nz && bare <= ny * 0.15))) { solid.fill(1); fill.fill(4); lot.cells.fill(1); hollow = true; }
  } else solid.fill(1);
  let perLevel = 1;
  for (let iy = 0; iy < ny; iy++) { let n = 0; for (let k = 0; k < nx * nz; k++) n += solid[k + nx * nz * iy]; perLevel = Math.max(perLevel, n); }
  const S = createStructure({ nx, ny, nz, sx, sy, sz, solid, type: H >= 15 ? 'frame' : 'masonry', cellHp: b.maxHp * _ST_HP * (1 + 0.6 * THREE.MathUtils.clamp((16 - perLevel) / 12, 0, 1)) / perLevel }); // (a slim tower was cut through at the foot in two blows)
  if (!S.solidCount) return;
  yield;
  // (a cell of it that no slice met: all four quarters)
  for (let i = 0; i < N; i++) if (S.solid[i]) { const a = (i % nx) * 2, o = a + 2 * nx * 2 * (((i % (nx * nz)) / nx) | 0), q = lot.cells; if (!(q[o] || q[o + 1] || q[o + 2 * nx] || q[o + 2 * nx + 1])) q[o] = q[o + 1] = q[o + 2 * nx] = q[o + 2 * nx + 1] = 1; }
  if (planDist(lot)) yield;
  // The fine grid. The structure is solved on cells of about 15 m; what is seen and what flies is four to
  // six times as fine each way (a storey, 3 to 4 m; the more so the broader the cells): a blow chips the cells it weakens before it crushes them, a piece that breaks up breaks into
  // lumps of these, and the mask the shader reads is this grid. F is laid out as a structure is, so the same
  // helpers (structure.js groupsOf, boxesOf, massOf, splitChunk...) work on it: id 1 stands (if its cell of the
  // structure does), 0 is gone, 2 and up a piece. (Phones, and a model too heavy to slice: the cells themselves.)
  let K = isMobile || !tris ? 1 : THREE.MathUtils.clamp(Math.round(Math.max(sx, sz) / 0.72), cell >= 2.6 ? 4 : 3, 6);
  while (K > 1 && (nx * K * nz * K > 2304 || ny * K > 160 || N * K * K * K > 170000)) K--;
  // Where there may be rooms: within the walls and under a roof, fine cell by fine cell (buildingInteriors.js). So the field of a
  // stadium, a courtyard and the air inside a lattice stay empty, and a round tower's floors go up to its glass.
  const seek = tris && !hollow && !isMobile ? roomSpaceSteps({ tris, x: cx, z: cz, c, s, W, D, nx, ny, nz, sx, sy, sz, K }) : null;
  while (seek && !seek.step(P.till - performance.now())) yield;
  const space = seek && seek.result, rooms = space && space.rooms;
  // (what goes with no cell of the structure has none: it would hang there when all is down)
  if (rooms) for (let i = 0; i < N; i++) if (!S.solid[i] && !(S.owner[i] >= 0)) rooms[i] = 0;
  // (the halls of a great building, a theatre, a nave, are the most work of all that is in it: greatRooms.js)
  let halls = null;
  if (rooms && museumOf(b.landmarkId, _carLevel)?.halls) {
    const plan = planRooms({ S, core: new Uint8Array(N), rooms, inset: space.inset, clip: space.clip, K, W, D, sx, sy, sz, seq: 0, color: _coreWhite, land: b.landmarkId, city: _carLevel, use: '' });
    while (plan && !hallsReady(plan, P.till - performance.now())) yield;
    halls = plan && plan.halls;
  }
  Object.assign(P, { S, N, K, W, D, H, x: cx, z: cz, c, s, nx, ny, nz, sx, sy, sz, fill, hollow, space, rooms, halls, lot });
}
/** b's plan: the one there is, if it is still so, or a new one, not begun. */
function _stPlanOf(b, own) {
  let P = b._stPlan;
  if (P && _stPlanFits(P, b, own)) return P;
  if (P) _stPlanDrop(b);
  P = { b, h: b.h, maxHp: b.maxHp, w: b.w, d: b.d, obb: b.obb, px: b.group.position.x, pz: b.group.position.z, land: b.landmarkId, slots: null, near: null, geos: null, corners: 0, tris: null, S: null, sort: null, till: Infinity, room: false, ready: false, all: false, gen: null };
  P.gen = _stPlanSteps(P, b, own);
  _stPlans.add(P);
  return (b._stPlan = P);
}
const _stPlans = new Set();
function _stPlanDrop(b) {
  const P = b._stPlan;
  if (!P) return;
  b._stPlan = null; _stPlans.delete(P);
  // (what stood on its roof, put together for this plan, if nothing else has it by now)
  if (P.near && !b._st) for (const q of P.near) if (q.im.isKit && q.im._geo && !_fallVAO.has(q.im._geo)) q.im.release();
}
/** Is b still what P was worked out for: the same models, standing where they stood, the same height and health? */
function _stPlanFits(P, b, own) {
  if (P.h !== b.h || P.maxHp !== b.maxHp || P.w !== b.w || P.d !== b.d || P.obb !== b.obb || P.px !== b.group.position.x || P.pz !== b.group.position.z || P.land !== b.landmarkId) return false;
  if (!P.slots) return true;   // (not begun)
  const now = own || b._glbSlots;
  if (now.length !== P.slots.length) return false;
  for (let k = 0; k < now.length; k++) {
    const q = P.slots[k];
    if (now[k].im !== q.im || now[k].idx !== q.idx) return false;
    if (own) _stM.copy(now[k].m0); else originalMatrix(b, q.im, q.idx, _stM);
    if (!_stM.equals(q.m0)) return false;
  }
  // (what stood on its roof is put together the same every time, from the same things)
  if (P.geos) for (let k = 0; k < P.geos.length; k++) if (!P.near[k].im.isKit && P.near[k].im.geometry !== P.geos[k]) return false;
  return true;
}
/** Work on P for ms (Infinity: to the end). all: also which triangle is in which cell, which only a piece that comes loose
 *  needs. True: it is ready (all: all of it). */
function _stPlanRun(P, ms, all = false) {
  if (all ? P.all : P.ready) return true;
  P.till = performance.now() + ms;
  while (!P.ready) {
    if (P.gen.next().done) { P.ready = true; P.gen = null; if (P.S && P.tris && !isMobile) P.sort = _stSortSteps(P); else P.all = true; }
    if (performance.now() >= P.till) return all ? P.all : P.ready;
  }
  if (all && P.sort) while (!P.all) { const q = P.sort.next(); if (q.done) { P.all = true; P.buckets = q.value; P.sort = null; } else if (performance.now() >= P.till) return false; }
  return true;
}
function _structMake(world, b, own, P) {
  _stMadeN += P.corners > 36000 ? _ST_PER_FRAME : 1;
  if (b._dmg) _dropDamage(b, true);
  rememberBuilding(b);
  P = _stPlanOf(b, own);   // (the same one: what has just been put back is what it was worked out for)
  _stPlanRun(P, Infinity);
  b._stPlan = null; _stPlans.delete(P);
  const { S, N, K, W, D, H, x: cx, z: cz, c, s, nx, ny, nz, sx, sy, sz, fill, hollow, space, rooms, slots, near, tris: all } = P;
  if (!S) return null;
  const F = { nx: nx * K, ny: ny * K, nz: nz * K, sx: sx / K, sy: sy / K, sz: sz / K, N: N * K * K * K, id: null, solid: null, chunks: new Map(), freeIds: [], nextId: 2, rev: 0 };
  F.id = new Uint8Array(F.N).fill(1); F.solid = new Uint8Array(F.N).fill(1);
  // (what has no structure of its own goes with the cell that owns it: which cells each owns)
  const deco = new Map();
  for (let i = 0; i < N; i++) if (!S.solid[i] && S.owner[i] >= 0) { const o = S.owner[i]; if (!deco.has(o)) deco.set(o, []); deco.get(o).push(i); }
  const tex = new THREE.DataTexture(new Uint8Array(F.N * 4), F.nx * F.nz, F.ny, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false;
  const tint = _tintOf(b);
  const st = { b, S, tris: all, slots, near, tex, x: cx, z: cz, c, s, rot: Math.atan2(s, c), W, D, H, nx, ny, nz, sx, sy, sz, fill,
    F, K, K3: K * K * K, deco, chip: new Uint8Array(N), stand: new Uint8Array(N), mat: _ST_MAT[S.type] || _ST_MAT.frame, buckets: P.buckets, sort: P.sort,
    meshes: [], chunks: new Map(), cores: new Map(), sid: new Uint8Array(F.N), brk: new Uint8Array(F.N), rev: -1, down: false, fell: false, landedBig: false,
    fade: -1, t0: world.time, downT: -1, seq: _stSeq++, statics: false, boxes: [], blowX: 0, blowZ: 0, rams: 0, dustT: -1, inner: null, foot: null, rub: 0, scorch: -1, slab: null, undermined: 0, pancake: 0, styled: 0, hero: 0, heroTank: false, heroStairs: 0, rooms, space, hollow, own: !!own, sagK: 0, sagM: null, stress: null, creakT: -1, gs: isMobile ? 1 : fallScale(H), work: null, burstT: -1, steel: null, bend: null, bendOff: false, bars: null, hitAt: null, doomT: -1, by: null, low: H < _ST_KICK_H, size: Math.min(1, (H + Math.max(b.w, b.d)) / 110),
    color: tint != null ? new THREE.Color(tint) : _boxDebrisTint || b.body.material.color, tint, world, far: null, touch: null, drop: null };
  st.plan = P.lot;
  st.touch = (px, pz, radius, top) => _stTouch(st, px, pz, radius, top);
  st.drop = () => _stDrop(st, true);
  st.slab = new THREE.Color(0.62, 0.6, 0.56).lerp(st.color, 0.25);
  st.inner = isMobile || !rooms ? null : _stInnerGeometry(st, P.halls);
  st.clear = st.inner && hallClear(st.inner.plan);
  st.kit = near.findIndex((s) => s.im.isKit); st.kitUp = true; // (which of its meshes is what stood on its roof, or -1)
  _readyNear(near);
  for (const sl of near) {
    const im = _stPiece(st, sl, 1);
    im.frustumCulled = true; im.computeBoundingSphere();
    world.scene.add(im);
    st.meshes.push(im);
  }
  if (st.inner) {
    const im = _stInner(st, 1);
    im.frustumCulled = true; im.computeBoundingSphere();
    world.scene.add(im);
    st.meshes.push(im);
  }
  for (const sl of slots) _stHide(sl);
  // (and out of the far merged mesh of its tile: its triangles are kept, to put back if it is made whole again)
  if (b._farProxy) {
    const { index, start, count } = b._farProxy;
    st.far = { index, start, saved: index.array.slice(start, start + count) };
    index.array.fill(0, start, start + count); index.needsUpdate = true;
  }
  b._st = st;
  b._h0 = b._h0 || b.h;
  _structs.push(st);
  _stRefresh(world, st);
  return st;
}
/** A copy of building mesh sl of st that draws the cells with this id. */
// One material for everything of st that is made of its near mesh k (-1: its rooms), what stands and what has come
// loose alike; which piece a mesh is, and how it glows, is in its geometry (aPiece). They go round from one building to
// the next. The meshes themselves are blank: they take whatever they are given.
const _stMats = new Map(), _stBlank = [[], []];
carveDust.value = DUST;
function _stMat(st, k) {
  if (!st.mats) st.mats = new Map();
  let m = st.mats.get(k);
  if (m) return m;
  const src = k < 0 ? roomMaterial() : st.near[k].im.material, key = k < 0 ? 'rooms' : _pieceKey(src);
  let pool = _stMats.get(key);
  if (!pool) _stMats.set(key, pool = []);
  m = pool.pop();
  if (!m) { const U = carveUniforms(); m = { U, mat: carveCloneMat(src, U), depth: null, pool }; m.mat.userData.stDepth = m; }
  else if (k >= 0) { const defines = m.mat.defines, own = m.mat.userData; m.mat.copy(src); m.mat.defines = defines; m.mat.userData = own; }
  m.mat.side = THREE.DoubleSide;
  const U = m.U;
  U.uCarveMode.value = k >= 0 && st.clear ? 4.5 : 4; U.uCarveGlow.value = k < 0 ? 0.6 : 0.8; U.uCarveMask.value = st.tex;
  U.uCarveMin.at[0].setScalar(st.down ? st.downT : _FBIG); // (when it came down: what is left of it is dark from then on)
  U.uCarveG0.value.set(st.x, 0, st.z, 1); U.uCarveG1.value.set(st.c, st.s, st.F.nx, st.F.nz); U.uCarveG2.value.set(1 / st.F.sx, 1 / st.F.sy, 1 / st.F.sz, st.F.ny);
  st.mats.set(k, m);
  return m;
}
function _stMesh(st, k, id, geo, at) {
  const m = _stMat(st, k), room = k < 0;
  let im = _stBlank[room ? 1 : 0].pop();
  if (im && room) _stInnerAll.add(im); // (a spare from the last run: the new city's list does not know it, and its rooms were empty in the replay)
  if (!im) { im = new THREE.InstancedMesh(geo, m.mat, 1); im.matrixAutoUpdate = false; im.userData.stShared = true; if (room) { im.userData.structInner = true; _stInnerAll.add(im); } }
  im.geometry = geo; im.material = m.mat; im.instanceMatrix = at; im.boundingSphere = null;
  im.userData.carve = m.U; im.userData.fallDamage = true; im.userData.structId = id;
  im.castShadow = false;
  _stMeshes++;
  return im;
}
/** The geometry a piece draws is tagged with the piece's number and its glow, or when it came down (carve.js aPiece). */
function _stTag(geo, id, glow) { const a = geo.attributes.aPiece; a.array[0] = id ? id + 1000 : a.array[0]; a.array[1] = glow; a.needsUpdate = true; }
/** A piece has come down: from now on its embers go out and dust settles on it, and on what breaks out of it later. */
function _stDusty(rec, now) {
  if (rec.dustT >= 0) return;
  rec.dustT = now;
  for (const im of rec.meshes) if (im.userData.sub) _stTag(im.userData.sub.geo, 0, LANDED + now);
}
function _stPiece(st, sl, id) {
  const k = st.near.indexOf(sl), im = _stMesh(st, k, id, sl.g, sl.at);
  im.receiveShadow = sl.im.receiveShadow;
  if (!isMobile && sl.im.castShadow) { const m = st.mats.get(k); im.castShadow = true; im.customDepthMaterial = m.depth || (m.depth = carveDepthMat(m.U)); }
  return im;
}
function _stGive(im) {
  _stShow(im, true);
  if (im.userData.stShared) {
    im.matrix.identity(); im.matrixWorld.identity();
    _stMeshes--;
    if (im.userData.sub) { _stSubGive(im.userData.sub); im.userData.sub = null; }
    im.removeFromParent();
    const spare = _stBlank[im.userData.structInner ? 1 : 0];
    if (spare.length < 400) spare.push(im); else { _stInnerAll.delete(im); im.dispose(); }
    return;
  }
  const U = im.userData.carve;
  U.uCarveMask.value = null; U.uCarveMode.value = 0;
  im.matrix.identity(); im.matrixWorld.identity();
  _stMeshes--;
  if (im.userData.sub) { _stSubGive(im.userData.sub); im.userData.sub = null; }
  if (im.userData.structInner) { im.removeFromParent(); _stInnerSpare.push(im); return; }
  _givePiece(im);
}
// ---- A piece draws only its own part of the model. Drawn whole through the mask, every piece put all of its
// building's triangles through the vertex shader and threw nearly all of them away a fragment at a time: eighty
// pieces of a 20,000-triangle tower, with its rooms, were five million triangles a frame. So the triangles of every
// mesh of a building are sorted once into the cells of its structure they pass through (their box, a little over
// for the jog of the break), and a piece is given an index of its own: the triangles of the cells it has any part
// of. Its vertices are the building's own, shared; only the index is new, on a geometry from a pool.
function _stBuckets(st) {
  if (st.buckets !== undefined) return st.buckets;
  st.buckets = null;
  if (!st.tris || isMobile) return null;
  // (all of it now, or what its plan had not come to)
  const steps = st.sort || _stSortSteps(st);
  st.sort = null;
  let q; while (!(q = steps.next()).done);
  return (st.buckets = q.value);
}
function* _stSortSteps(st) {
  const { nx, ny, nz, sx, sy, sz, W, D, c, s } = st, m = 0.9, out = [];
  for (const { V, ix: index, n: count } of st.tris) {
    const cells = new Array(nx * ny * nz).fill(null), big = [], nT = (count / 3) | 0;
    for (let t = 0; t < nT; t++) {
      if ((t & 1023) === 1023) yield;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let q = 0; q < 3; q++) {
        const a = (index ? index[t * 3 + q] : t * 3 + q) * 3, rx = V[a] - st.x, rz = V[a + 2] - st.z, lx = c * rx - s * rz + W / 2, lz = s * rx + c * rz + D / 2, y = V[a + 1];
        if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (y < y0) y0 = y; if (y > y1) y1 = y; if (lz < z0) z0 = lz; if (lz > z1) z1 = lz;
      }
      const a0 = Math.max(0, Math.floor((x0 - m) / sx)), a1 = Math.min(nx - 1, Math.floor((x1 + m) / sx)), b0 = Math.max(0, Math.floor((y0 - m) / sy)), b1 = Math.min(ny - 1, Math.floor((y1 + m) / sy));
      const c0 = Math.max(0, Math.floor((z0 - m) / sz)), c1 = Math.min(nz - 1, Math.floor((z1 + m) / sz));
      // (a triangle of a whole wall is in every piece near that wall: kept apart, in all of them)
      if ((a1 - a0 + 1) * (b1 - b0 + 1) * (c1 - c0 + 1) > 60 || a1 < a0 || b1 < b0 || c1 < c0) { big.push(t); continue; }
      for (let iy = b0; iy <= b1; iy++) for (let iz = c0; iz <= c1; iz++) for (let k = a0; k <= a1; k++) { const i = k + nx * (iz + nz * iy); (cells[i] || (cells[i] = [])).push(t); }
    }
    out.push({ cells, big, nT, mark: new Uint8Array(nT), index });
  }
  return out;
}
// The spares of every pool, oldest first: past _ST_SPARES the oldest is let go. (A run through a city of
// hundreds of models kept every piece it ever drew: some twenty geometries a second, never fewer.)
const _stLetGo = [];
let _stLetGoMax = 4000;
function _stSubGive(sub) {
  // (its index and its vertex array only: the vertices are the building model's own, and dispose() would free those)
  const old = sub, own = old.geo.attributes;
  old.geo.attributes = { aPiece: own.aPiece }; old.geo.dispose(); old.geo.attributes = own;
  // (nor held on to: every one ever let go stayed in the list of copies, index and all, until the next city. A replay
  // may still show it, and put it on the card again: _resetStructs)
  _vaoCopies.delete(old.geo); _stLetGo.push(new WeakRef(old.geo));
  // (the next tidying at twice what is left: with more than 4000 still held for the replay, every piece let go went through
  // the whole list again, 7 ms of the slowest frames late in a run)
  if (_stLetGo.length > _stLetGoMax) { const live = _stLetGo.filter((w) => w.deref()); _stLetGo.length = 0; for (const w of live) _stLetGo.push(w); _stLetGoMax = Math.max(4000, live.length * 2); }
}
/** A geometry on the vertices of src with room for n indices; from pool, or new. */
function _stSubTake(src, n) {
  const geo = _ownVAO(src);
  geo.index = new THREE.BufferAttribute(new Uint32Array(n), 1);
  geo.drawRange = { start: 0, count: 0 };
  geo.attributes.aPiece = new THREE.InstancedBufferAttribute(new Float32Array(2), 2);
  // (kcOnce: never written again, so Kaiju Cam need not watch it. They used to be handed from piece to piece, and every
  // time one was, the tape took down the whole of the old list and the whole of the new)
  geo.userData = { ...geo.userData, kcOnce: true };
  return { geo };
}
/** The part of near mesh k of st that the piece with these cells (of the structure: a Set) draws; null: all of it. */
function _stSubset(st, k, coarse) {
  const B = _stBuckets(st);
  const src = st.near[k].g || st.near[k].im.geometry;
  if (!B || !B[k] || (B[k].nT < 200 && !st.near[k].im.isKit)) { // (what is on a roof is in few of its pieces, however little of it there is)
    // (all of it: a small mesh, or one that was not sliced)
    const ix = src.index, m = ix ? ix.count : src.attributes.position.count, sub = _stSubTake(src, Math.max(3, m)), out = sub.geo.index.array;
    if (ix) out.set(ix.array.subarray(0, m)); else for (let q = 0; q < m; q++) out[q] = q;
    sub.geo.index.clearUpdateRanges(); sub.geo.index.addUpdateRange(0, Math.max(3, m)); sub.geo.index.needsUpdate = true;
    sub.geo.drawRange.count = m;
    return sub;
  }
  const { cells, big, mark, index } = B[k], list = [];
  for (const t of big) list.push(t);
  for (const i of coarse) { const a = cells[i]; if (a) for (const t of a) if (!mark[t]) { mark[t] = 1; list.push(t); } }
  for (const i of coarse) { const a = cells[i]; if (a) for (const t of a) mark[t] = 0; }
  const sub = _stSubTake(src, Math.max(3, list.length * 3)), out = sub.geo.index.array;
  let n = 0;
  for (const t of list) { if (index) { out[n++] = index[t * 3]; out[n++] = index[t * 3 + 1]; out[n++] = index[t * 3 + 2]; } else { out[n++] = t * 3; out[n++] = t * 3 + 1; out[n++] = t * 3 + 2; } }
  sub.geo.index.clearUpdateRanges(); sub.geo.index.addUpdateRange(0, Math.max(3, n)); sub.geo.index.needsUpdate = true;
  sub.geo.drawRange.count = n;
  return sub;
}
/** The same for its rooms: those of the cells it has any part of (they were made cell by cell: a run of corners each). */
function _stInnerSubset(st, coarse) {
  const inn = st.inner;
  if (!inn) return null;
  const all = _stShowRooms(st, coarse);
  let n = 0;
  for (const i of coarse) if (inn.ranges[i * 2] >= 0) n += inn.ranges[i * 2 + 1] * 1.5;
  const sub = _stSubTake(inn.g, Math.max(3, n)), out = sub.geo.index.array;
  n = 0;
  sub.late = !all; if (!all) st.late = true;
  for (const i of coarse) if (inn.ranges[i * 2] >= 0) for (let o = inn.ranges[i * 2], e = o + inn.ranges[i * 2 + 1]; o < e; o += 4) { out[n++] = o; out[n++] = o + 1; out[n++] = o + 2; out[n++] = o; out[n++] = o + 2; out[n++] = o + 3; }
  sub.geo.index.clearUpdateRanges(); sub.geo.index.addUpdateRange(0, Math.max(3, n)); sub.geo.index.needsUpdate = true;
  sub.geo.drawRange.count = n;
  return sub;
}

// ---- What is inside: a building's model is a shell, and a piece of a shell in the street is a box with nothing in
// it. So every building with a structure gets its insides too, made from its grid: floors of rooms with their
// furniture, a stair and lift shafts from the street to the roof (what they are and how they look: buildingInteriors.js).
// One mesh a building, drawn through the same mask as the shell: what stands draws its part of it, and every loose
// piece its own, so a break shows the floors in section, sheared where the wall was sheared, and a piece that lands on
// its side lies there as the stack of floors it is. A cell's rooms are made when a break first lets them be seen
// (_stShowRooms): rooms behind whole walls cost nothing. (Not on phones, which keep the boxes of _makeCores.)
const _stInnerSpare = [];
const _stSteel = new THREE.Color(0x2b2724);
/** The insides of st: a geometry with nothing in it yet, and the recipe it is made from. */
function _stInnerGeometry(st, halls) {
  // (the recipe is kept: Kaiju Cam holds on to every building of the run, and megabytes of rooms each filled the
  // memory of the machine. Let go, they are made again when a replay shows them: stInnerView)
  const S = st.S, core = new Uint8Array(S.N);
  for (let i = 0; i < S.N; i++) core[i] = S.str[i] > 1.5 ? 1 : 0;
  const rc = { S: { nx: S.nx, ny: S.ny, nz: S.nz, N: S.N, type: S.type, solid: S.solid.slice() }, core, rooms: st.rooms, inset: st.space.inset, clip: st.space.clip, K: st.K, W: st.W, D: st.D, sx: st.sx, sy: st.sy, sz: st.sz, seq: st.seq, color: st.color.clone(), land: st.b.landmarkId || '', city: _carLevel, use: st.b.furnished || '',
    order: [], lods: [] };   // (the cells made, as they came, and how much there is to each: made again so, every corner has the number it had)
  const plan = planRooms(rc, halls);
  if (!plan) return null;
  // (its corners are whole numbers of 1 / 32767 of its size: `at`, which places it, puts them back)
  const g = new THREE.BufferGeometry(), q = 1 / plan.size;
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-st.W / 2 * q, 0, -st.D / 2 * q), new THREE.Vector3(st.W / 2 * q, st.H * q, st.D / 2 * q));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  g.drawRange = { start: 0, count: 0 };
  g.userData = { rooms: rc };
  rc.g = g;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(16), 16);
  _fM.makeTranslation(st.x, 0, st.z).multiply(_fM2.makeRotationY(st.rot)).multiply(_fM2.makeScale(plan.size, plan.size, plan.size)).toArray(at.array);
  const inn = { g, at, plan, rc, ranges: new Int32Array(S.N * 2).fill(-1), n: 0, tris: 0, rooms: plan.rooms, perRoom: ROOM_LODS[0][0], pool: [], due: [] };
  // (something of it at once: the renderer wants attributes in a geometry it is given)
  for (let i = 0; i < S.N && !inn.n; i++) if (plan.full[i]) _stMakeRooms(inn, [i]);
  return inn;
}
/** These cells' rooms are made, those that are not yet. */
function _stMakeRooms(inn, cells, more = 0) {
  const { g, rc, plan } = inn, n0 = rc.order.length;
  // (what is laid open first has all there is; less the more of it is open already, and the more there is open in the city)
  let all = 0;
  for (const st of _structs) if (st.inner) all += st.inner.tris;
  const lod = Math.min(3, (inn.tris > 115000 ? 3 : inn.tris > 80000 ? 2 : inn.tris > 45000 ? 1 : 0) + (all > 3e6 ? 3 : all > 2e6 ? 2 : all > 1.2e6 ? 1 : 0));
  for (const i of cells) if (plan.full[i] && inn.ranges[i * 2] < 0) { rc.order.push(i); rc.lods.push(lod); }
  if (rc.order.length === n0) return;
  if (fillRooms(plan, inn, rc.order.slice(n0), rc.lods.slice(n0), more)) _stInnerMoved(inn);
  inn.tris = inn.n / 2; g.drawRange.count = inn.n * 1.5;
}
/** A building's rooms have other buffers than they had: every geometry on their corners is given them. */
function _stInnerMoved(inn) {
  for (const im of _stInnerAll) if (im.geometry !== inn.g && im.geometry.userData.rooms === inn.rc) _stInnerOn(im.geometry, inn.g);
}
function _stInnerOn(geo, g) { const tag = geo.attributes.aPiece; geo.dispose(); geo.attributes = tag ? { ...g.attributes, aPiece: tag } : { ...g.attributes }; }
/** Rooms of st that are about to be seen: those of the cells in `cells` (of the structure). */
function _stShowRooms(st, cells) {
  const inn = st.inner, need = [];
  for (const i of cells) { if (!inn.plan.full[i]) { inn.ranges[i * 2] = 0; inn.ranges[i * 2 + 1] = 0; } else if (inn.ranges[i * 2] < 0) need.push(i); }
  if (!need.length) return true;
  if (_stRoomT !== _stLast) { _stRoomT = _stLast; _stRoomMs = 0; }
  while (need.length && ((_stRoomMs < 3 && _stSpent(st.world) < _ST_BUSY_MS) || isMobile)) {
    const t = performance.now();
    _stMakeRooms(inn, need.splice(0, 4), inn.due.length + need.length);
    _stRoomMs += performance.now() - t;
  }
  if (!need.length) return true;
  const due = new Set(need); for (const i of inn.due) due.add(i);
  inn.due = [...due];
  return false;
}
let _stRoomT = -1, _stRoomMs = 0;
/** Pieces that came loose before their rooms were made are given them. */
function _stLateRooms(st) {
  for (const rec of st.chunks.values()) {
    if (!rec.late || rec.dead) continue;
    const im = rec.meshes.find((o) => o.userData.structInner);
    if (!im) { rec.late = false; continue; }
    const glow = im.userData.sub ? im.userData.sub.geo.attributes.aPiece.array[1] : 0.6;
    if (im.userData.sub) _stSubGive(im.userData.sub);
    const sub = _stInnerSubset(st, _stCoarseSet(st, rec.st.F.chunks.get(rec.id) || rec.cells));
    im.geometry = sub.geo; im.userData.sub = sub; _stTag(sub.geo, rec.id, glow);
    rec.late = sub.late;
  }
  st.late = false;
}
/** Rooms a break will let be seen, nearest first: a few of them now, the rest over the next frames, behind the dust of
 *  the blow (all at once, a wide tower's were 20 ms of the frame it was hit in). */
function _stSoonRooms(st, cells) {
  const inn = st.inner, due = new Set(hallCells(inn.plan, [...cells]));   // (into a hall one sees all of it)
  for (const i of inn.due) due.add(i);
  inn.due = [...due].filter((i) => inn.plan.full[i] && inn.ranges[i * 2] < 0);
  if (inn.due.length && _stSpent(st.world) < _ST_BUSY_MS) { const now = inn.due.splice(0, 3); _stMakeRooms(inn, now, inn.due.length); }
}
const _ST_ROOMS_MS = 2;   // ms of a frame there is for rooms that are due
function _stDueRooms(world) {
  let t0 = 0;
  // (a full frame gives them less, but never nothing, and more the more pieces lie about hollow, waiting for them)
  let most = _ST_ROOMS_MS;
  if (_stSpent(world) > _ST_BUSY_MS) { let n = 0; for (const st of _structs) if (st.late && st.inner) n += st.inner.due.length; most = Math.min(_ST_ROOMS_MS, 0.7 + n / 250); }
  for (const st of _structs) while (st.inner && st.inner.due.length) {
    const t = performance.now();
    if (!t0) t0 = t; else if (t - t0 > most) return;
    const now = st.inner.due.splice(0, 2);
    _stMakeRooms(st.inner, now, st.inner.due.length);
    if (!st.inner.due.length && trimRooms(st.inner)) _stInnerMoved(st.inner);
    if (!st.inner.due.length && st.late) _stLateRooms(st);
  }
}
const _NO_CORNERS = new Int8Array(0), _NO_INDEX = new Uint32Array(0);
/** The rooms of a building that is gone: off the graphics card and out of memory, the recipe stays. */
function _stInnerFree(g, geos = null) {
  if (geos) for (const o of geos) o.dispose(); // (every geometry on these vertices)
  g.dispose();
  for (const k in g.attributes) g.attributes[k].array = _NO_CORNERS;
  g.index.array = _NO_INDEX;
}
const _stInnerAll = new Set();   // every mesh of rooms there is, in the scene or spare
const _stInnerBack = new Map();  // recipe -> the geometries drawn on rooms made again for a replay, oldest use first
const _ST_INNER_BACK = 40;
/** A replay has put the scene as it was: the rooms it shows that were let go are made again (the oldest go in turn).
 *  there: false while it is still winding there: rooms that are not to hand are left out until it is. now: the time it is there. */
export function stInnerView(there = true, now = 0) {
  if (there) { roomsTick(now); carveTick(now); }
  if (!_stReplay) { _stReplay = true; _stShowAll(); }
  if (!there) { for (const im of _stInnerAll) if (im.parent && !im.geometry.attributes.position.array.length) im.layers.mask = 0; return; }
  for (const im of _stInnerAll) {
    const rc = im.parent && im.geometry.userData.rooms;
    if (!rc) continue;
    im.layers.mask = 1;
    let geos = _stInnerBack.get(rc);
    if (!geos) {
      if (rc.g.attributes.position.array.length) { if (im.geometry.attributes.position !== rc.g.attributes.position) _stInnerOn(im.geometry, rc.g); continue; }   // (there still, but it has grown since this piece was let go)
      fillRooms(planRooms(rc), { g: rc.g, ranges: new Int32Array(rc.S.N * 2).fill(-1), n: 0 }, rc.order, rc.lods);
      geos = new Set([rc.g]);
    } else _stInnerBack.delete(rc);
    // (a piece's geometry: the same vertices, its own index)
    if (!geos.has(im.geometry)) { geos.add(im.geometry); const tag = im.geometry.attributes.aPiece; im.geometry.attributes = tag ? { ...rc.g.attributes, aPiece: tag } : { ...rc.g.attributes }; }
    _stInnerBack.set(rc, geos);
    geos.seen = _stInnerView.n;
  }
  for (const [rc, geos] of _stInnerBack) {
    if (_stInnerBack.size <= _ST_INNER_BACK || geos.seen === _stInnerView.n) break;
    _stInnerBack.delete(rc); _stInnerFree(rc.g, geos);
  }
  _stInnerView.n++;
}
const _stInnerView = { n: 0 };
/** A mesh of insides (geometry g, placed by at), with carve uniforms of its own; from the pool if one is spare. */
function _stInnerTake(g, at) {
  let im = _stInnerSpare.pop();
  if (!im) {
    const U = carveUniforms();
    im = new THREE.InstancedMesh(g, carveCloneMat(roomMaterial(), U), 1);
    im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = true;
    im.userData.carve = U; im.userData.structInner = true;
    _stInnerAll.add(im);
  }
  const U = im.userData.carve;
  for (let i = 0; i < 3; i++) { U.uCarveMin.at[i].setScalar(_FBIG); U.uCarveMax.at[i].setScalar(-_FBIG); }
  im.geometry = g; im.instanceMatrix = at;
  im.matrix.identity(); im.matrixWorld.identity();
  _stMeshes++;
  return im;
}
/** The mask of st, for rooms (its a: where there may be any: what is outside the building's walls is not drawn). */
function _stInnerGrid(st, U, id) {
  U.uCarveMask.value = st.tex;
  U.uCarveG0.value.set(st.x, 0, st.z, id); U.uCarveG1.value.set(st.c, st.s, st.F.nx, st.F.nz); U.uCarveG2.value.set(1 / st.F.sx, 1 / st.F.sy, 1 / st.F.sz, st.F.ny);
}
/** The insides of st that go with the cells of this id. */
function _stInner(st, id) { const im = _stMesh(st, -1, id, st.inner.g, st.inner.at); im.receiveShadow = true; return im; }
/** What is left where a building with a structure stood, once little of its ground floor stands: the foot of its
 *  own walls, broken off ragged a storey or two up, along its real plan (the tear shader's box: everything of the
 *  model under a low, jogged line), and its ground slab. So the lot keeps the building's outline, not a round
 *  mound. Drawn a hair behind what still stands of it, which is the same triangles. */
function _stFoot(world, st) {
  if (st.foot || st.fade >= 0 || st.b.isBridge || st.own || (world.isWater && world.isWater(st.x, st.z))) return;
  const S = st.S, L = S.nx * S.nz;
  let had = 0, have = 0;
  for (let k = 0; k < L; k++) if (S.solid[k]) { had++; if (S.id[k] === 1) have++; }
  if (have > had * 0.35 || _stMeshes + _stOwes + st.near.length + 1 > _ST_MESHES + 24) return;
  st.foot = [];
  const top = THREE.MathUtils.clamp(0.9 + 0.05 * Math.min(st.W, st.D), 1.1, 2.0), R = Math.hypot(st.W, st.D) / 2 + Math.max(2, 0.15 * Math.max(st.W, st.D));
  const set = (im) => {
    const U = im.userData.carve;
    U.uCarveMode.value = 2.25; U.uCarveGlow.value = 0.45; U.uCarveMask.value = null; U.uCarveG0.value.w = 255; // (an id over 1: no power, carve.js carveDead)
    U.uCarveMin.at[0].set(st.x - R, -_FBIG, st.z - R); U.uCarveMax.at[0].set(st.x + R, top, st.z + R);
    im.material.polygonOffset = true; im.material.polygonOffsetFactor = 1; im.material.polygonOffsetUnits = 2;
    im.frustumCulled = false; im.userData.fallDamage = true; im.userData.structId = 255;
    world.scene.add(im);
    st.foot.push(im);
  };
  for (const sl of st.near) { const im = _takePiece(sl, true); _stMeshes++; set(im); }
  if (st.inner) {
    _stSoonRooms(st, Array.from({ length: L }, (_, i) => i));
    const im = _stInnerTake(st.inner.g, st.inner.at);
    set(im); _stInnerGrid(st, im.userData.carve, 255);
  }
}
/** Rubble that stays, where part of st was crushed against the street: the building lies where it came down. */
function _stRubble(world, st, x, z, size) {
  if (st.rub >= (isMobile ? 6 : 34) || !world.scene || (world.isWater && world.isWater(x, z))) return;
  st.rub++;
  const s = THREE.MathUtils.clamp(size * vrand(0.4, 0.8), 0.6, 3), jx = vrand(-0.5, 0.5) * size, jz = vrand(-0.5, 0.5) * size;
  if (_debrisTemplates.length && _placeRubbleInstanced(world.scene, s, st.tint, x + jx, heapTopAt(x + jx, z + jz), z + jz, vrand(-0.25, 0.25), vrand(0, Math.PI), vrand(-0.25, 0.25))) return;
  _placeBoxRubble(world.scene, st.color, s, s * 0.45, s * 0.8, x + jx, s * 0.2, z + jz, vrand(-0.2, 0.2), vrand(0, Math.PI), vrand(-0.2, 0.2));
}
/** Among the rubble where part of st was crushed, something of what a building is made of (heroDebris.js): by what
 *  was in the cells that went. The core had the stairs; the roof, on a building tall enough to have one, the water
 *  tank; a framed tower is steel, with slabs of floor and columns; a low block mostly slabs. A few a building. */
function _stHero(world, st, x, z, crushed) {
  if (st.hero >= (isMobile ? 2 : 8) || !world.scene || (world.isWater && world.isWater(x, z))) return;
  const S = st.S, L = S.nx * S.nz;
  let kind;
  if (st.hollow) kind = 'steel';
  else if (!st.heroTank && st.H >= 12 && crushed.some((i) => ((i / L) | 0) >= st.ny - 1)) { kind = 'tank'; st.heroTank = true; }
  else if (st.heroStairs < 2 && crushed.some((i) => S.str[i] > 1.5)) { kind = 'stairs'; st.heroStairs++; }
  else { const r = Math.random(); kind = S.type === 'frame' ? (r < 0.45 ? 'steel' : r < 0.8 ? 'slab' : 'column') : (r < 0.6 ? 'slab' : r < 0.85 ? 'column' : 'steel'); }
  st.hero++;
  const j = st.sx * 0.6, sc = THREE.MathUtils.clamp(Math.min(st.W, st.D) / 9, 0.55, 1.25) * 0.42;
  // (a tank is two units across, a column two and a half long: they were three times that, a water tank the size of a house;
  // several for one, then, lying on what fell with them)
  for (let k = kind === 'tank' || kind === 'stairs' ? 1 : isMobile ? 1 : 3; k > 0; k--) {
    const hx = x + vrand(-j, j) * 1.4, hz = z + vrand(-j, j) * 1.4;
    placeHero(world.scene, kind, hx, heapTopAt(hx, hz) * 0.9 + vrand(0, 0.15), hz, vrand(0, Math.PI * 2), vrand(-0.2, 0.2), sc * vrand(0.8, 1.25), st.color, Math.random(), _G ? _lowAt(hx, hz) : 0);
    if (_G && !_onLot(st, hx, hz)) lumpFalls(world, hx, hz, (kind === 'tank' ? 6 : 3) * sc * sc * sc, null, _HERO_V, WEIGHT.solid * _bulkOf(st.b), st.b);
  }
}
/** Cars that stood at the kerb when it came down: crushed flat, half under what fell (the city's own car models,
 *  pressed down and askew; a dozen in all, the oldest taken away for the next). */
const _stCarList = [];
configureHero(isMobile);
function _stCars(world, st) {
  const tpls = _carTemplates.filter(_carFor).filter((t) => !t.len || t.len < 7);
  if (!tpls.length || isMobile || st.hollow || st.size < 0.12 || !world.scene) return;
  for (let k = 0, n = st.size >= 0.5 ? 2 : 1; k < n; k++) {
    const a = vrand(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a);
    // (at the edge of the lot, a little out: the kerb)
    const reach = Math.abs(ca * st.c - sa * st.s) * st.W / 2 + Math.abs(ca * st.s + sa * st.c) * st.D / 2 + vrand(0.8, 2.2);
    const x = st.x + ca * reach, z = st.z + sa * reach;
    if (world.isWater && world.isWater(x, z)) continue;
    const tpl = tpls[Math.floor(Math.random() * tpls.length)], car = _cloneCarScene(tpl);
    const size = tpl.box.getSize(_stV), s = _carTargetLen(tpl) / Math.max(size.x, size.y, size.z);
    car.scale.set(s * vrand(1.02, 1.12), s * vrand(0.3, 0.45), s * vrand(1.0, 1.08));
    car.rotation.set(vrand(-0.12, 0.12), vrand(0, Math.PI * 2), vrand(-0.22, 0.22));
    car.updateMatrixWorld(true);
    car.position.set(x, -new THREE.Box3().setFromObject(car).min.y + 0.03, z);
    car.userData.crushedCar = true;
    world.scene.add(car);
    _stCarList.push(car);
    if (_stCarList.length > 12) _stCarList.shift().removeFromParent();
  }
}
/** What flies from a break in st: broken masonry in its stone (the debris kit), and with it what a building is
 *  made of: shards of floor slab and lengths of steel. n pieces from at, out along (ox, oz). */
function _stDebris(world, st, at, n, ox, oz, speed, spread) {
  if (!world.scene || !world.debris || n <= 0) return;
  const stone = Math.ceil(n * 0.4);
  _shed(world, st.b, at, stone, ox, oz, [0.5, Math.min(2.2, 0.8 + st.sx * 0.3)], speed, spread);
  let rest = n - stone;
  const room = typeof world.debrisRoom === 'function' ? world.debrisRoom(rest) : rest;
  if (Number.isFinite(room)) rest = room;
  for (let i = 0; i < rest; i++) {
    const beam = Math.random() < 0.35, s = vrand(0.7, 2.0);
    const m = beam ? _boxDebris(_stSteel, 0.15, 0.15, s * 1.7) : _boxDebris(st.slab, s * 1.3, 0.12, s); m._of = st.b;
    const along = vrand(-spread, spread);
    m.position.set(at.x - oz * along + ox * 0.2, Math.max(0.3, at.y + vrand(-spread, spread) * 0.8), at.z + ox * along + oz * 0.2);
    m.rotation.set(vrand(0, Math.PI), vrand(0, Math.PI), vrand(0, Math.PI));
    const u = m.userData, v = speed * vrand(0.45, 1.1);
    (u.vel || (u.vel = new THREE.Vector3())).set(ox * v + vrand(-1.5, 1.5), speed * vrand(0.05, 0.55), oz * v + vrand(-1.5, 1.5));
    (u.angVel || (u.angVel = new THREE.Vector3())).set(vrand(-6, 6), vrand(-6, 6), vrand(-6, 6));
    u.life = 5; u.big = false;
    u.landed = false; u.sunk = false; u.rest = false; u.dusted = false; u.s0 = null;
    world.scene.add(m);
    world.debris.push(m);
  }
}
/** The middle of cell i, in the world as the building stood. */
function _stCellAt(st, i, out) {
  const ix = i % st.nx, iz = ((i / st.nx) | 0) % st.nz, iy = (i / (st.nx * st.nz)) | 0;
  const lx = (ix + 0.5) * st.sx - st.W / 2, lz = (iz + 0.5) * st.sz - st.D / 2;
  return out.set(st.x + lx * st.c + lz * st.s, (iy + 0.5) * st.sy, st.z - lx * st.s + lz * st.c);
}
/** The middle of fine cell f, in the world as the building stood. */
function _stFineAt(st, f, out) {
  const F = st.F, fx = f % F.nx, fz = ((f / F.nx) | 0) % F.nz, fy = (f / (F.nx * F.nz)) | 0;
  const lx = (fx + 0.5) * F.sx - st.W / 2, lz = (fz + 0.5) * F.sz - st.D / 2;
  return out.set(st.x + lx * st.c + lz * st.s, (fy + 0.5) * F.sy, st.z - lx * st.s + lz * st.c);
}
/** The cell of the structure fine cell f is in. */
function _stCoarse(st, f) {
  const F = st.F, K = st.K;
  return ((f % F.nx) / K | 0) + st.nx * ((((f / F.nx) | 0) % F.nz) / K | 0) + st.nx * st.nz * (((f / (F.nx * F.nz)) | 0) / K | 0);
}
/** The fine cells of cell c of the structure that still stand, onto out. */
function _stFineOf(st, c, out) {
  const F = st.F, K = st.K, cx = c % st.nx, cz = ((c / st.nx) | 0) % st.nz, cy = (c / (st.nx * st.nz)) | 0;
  for (let y = cy * K; y < cy * K + K; y++) for (let z = cz * K; z < cz * K + K; z++) for (let x = cx * K; x < cx * K + K; x++) { const f = x + F.nx * (z + F.nz * y); if (F.id[f] === 1) out.push(f); }
  return out;
}
/** Cells of the structure leave it as one piece of fine cells: all that still stands in them, and in what they own
 *  (a spire, a cornice). sId: their chunk in the structure (settle made it), or 0: they stood until now.
 *  Returns { id, cells } on the fine grid, or null (nothing of them left, or no id: they are simply gone). */
function _stLoose(st, coarse, sId) {
  const S = st.S, F = st.F, cells = [];
  for (const c2 of coarse) { _stFineOf(st, c2, cells); const d = st.deco.get(c2); if (d) for (const e of d) _stFineOf(st, e, cells); }
  if (sId) freeChunk(S, sId); else crushCells(S, coarse);
  if (!cells.length) return null;
  const id = allocId(F);
  if (!id) return null;
  for (const f of cells) F.id[f] = id;
  F.chunks.set(id, cells);
  F.rev++;
  return { id, cells };
}
/** The cells of the structure that fine cells are in: a Set. */
function _stCoarseSet(st, cells) { const out = new Set(); for (const f of cells) out.add(_stCoarse(st, f)); return out; }
/** A blow has weakened cells without crushing them: each loses the fine cells nearest the blow, as many as the
 *  health it has lost. So a wall is chipped away a few metres at a time before a whole bay of it goes. */
function _stChip(st, l, r) {
  const S = st.S, F = st.F, K = st.K, K3 = st.K3;
  if (K < 2) return;
  const R = r + 0.5 * Math.max(st.sx, st.sy, st.sz), list = [];
  const x0 = Math.max(0, Math.floor((l[0] - R) / st.sx)), x1 = Math.min(st.nx - 1, Math.floor((l[0] + R) / st.sx));
  const y0 = Math.max(0, Math.floor((l[1] - R) / st.sy)), y1 = Math.min(st.ny - 1, Math.floor((l[1] + R) / st.sy));
  const z0 = Math.max(0, Math.floor((l[2] - R) / st.sz)), z1 = Math.min(st.nz - 1, Math.floor((l[2] + R) / st.sz));
  let any = false; const off = st.chipped = [];
  for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
    const c2 = ix + st.nx * (iz + st.nz * iy);
    if (!S.solid[c2] || S.id[c2] !== 1 || !(S.hp[c2] < S.hp0[c2])) continue;
    const want = Math.min(K3 - 1, Math.floor((1 - S.hp[c2] / S.hp0[c2]) * 0.9 * K3));
    if (want <= st.chip[c2]) continue;
    list.length = 0;
    _stFineOf(st, c2, list);
    const d2 = (f) => ((f % F.nx + 0.5) * F.sx - l[0]) ** 2 + ((((f / F.nx) | 0) % F.nz + 0.5) * F.sz - l[2]) ** 2 + ((((f / (F.nx * F.nz)) | 0) + 0.5) * F.sy - l[1]) ** 2;
    list.sort((p, q) => d2(p) - d2(q) || p - q);
    for (let k = 0; k < want - st.chip[c2] && k < list.length - 1; k++) { F.id[list[k]] = 0; off.push(list[k]); any = true; }
    st.chip[c2] = want;
  }
  if (any) F.rev++;
}
/** Where a piece of these cells of the structure could hang from: the middle of a face it shares with a cell that
 *  still stands, above it or beside it (the highest there is), in the world; null: it touches nothing standing. */
function _stAnchor(st, coarse) {
  const S = st.S, { nx, ny, nz } = st, L = nx * nz;
  let best = null, by = -1;
  for (const c2 of coarse) {
    const ix = c2 % nx, iz = ((c2 / nx) | 0) % nz, iy = (c2 / L) | 0;
    for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const x = ix + dx, y = iy + dy, z = iz + dz;
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
      const j = x + nx * (z + nz * y);
      if (!S.solid[j] || S.id[j] !== 1) continue;
      const ay = (iy + 0.5 + dy * 0.5 + (dy ? 0 : 0.4)) * st.sy;
      if (ay <= by) continue;
      by = ay;
      const lx = (ix + 0.5 + dx * 0.5) * st.sx - st.W / 2, lz = (iz + 0.5 + dz * 0.5) * st.sz - st.D / 2;
      best = new THREE.Vector3(st.x + lx * st.c + lz * st.s, ay, st.z - lx * st.s + lz * st.c);
    }
  }
  return best;
}
/** Paper and small things out of the rooms of st at `at`, on the way out (dir). */
function _stSpill(world, st, at, n, dir) {
  if (st.inner && world.scene) emitGrit(world.scene, at, n, { bits: true, spread: st.sx * 0.7, speed: [2, 9], dir });
}
/** Glass going round a blow on a building that has it: glints off the wall about `at`, and its crash. */
function _stGlass(world, st, at, ox, oz, n) {
  n = Math.round(n * st.mat.glass);
  if (n <= 0 || st.hollow) return;
  const R = Math.max(st.sx, st.sy) * 1.4;
  for (let k = 0; k < n; k++) {
    const a = vrand(-R, R), up = vrand(-R, R);
    world.spawnGlass?.(new THREE.Vector3(at.x - oz * a + ox * 0.4, Math.max(0.5, at.y + up), at.z + ox * a + oz * 0.4), 6);
  }
  world.onGlassBreak?.(st.b, st.size);
}
/** A point of the world in the grid's coordinates (structure.js), into out [x, y, z]. */
function _stLocal(st, x, y, z, out) {
  const rx = x - st.x, rz = z - st.z;
  out[0] = st.c * rx - st.s * rz + st.W / 2; out[1] = y; out[2] = st.s * rx + st.c * rz + st.D / 2;
  return out;
}
const _stL = [0, 0, 0];
/** The nearest point of what still stands of st, below `top`, to (px, pz): { x, z, d2 } or null (none within radius).
 *  The kaiju walks into the holes it has made. */
function _stTouch(st, px, pz, radius, top = radius * 2) {
  const S = st.S, l = _stLocal(st, px, 0, pz, _stL), lx = l[0], lz = l[2], y1 = Math.max(1, Math.ceil(top / st.sy));
  const x0 = Math.max(0, Math.floor((lx - radius) / st.sx)), x1 = Math.min(st.nx - 1, Math.floor((lx + radius) / st.sx));
  const z0 = Math.max(0, Math.floor((lz - radius) / st.sz)), z1 = Math.min(st.nz - 1, Math.floor((lz + radius) / st.sz));
  let bd = radius * radius, bx = 0, bz = 0, any = false;
  for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
    if (!columnStands(S, ix, iz, 0, y1)) continue;
    const qx = Math.max(ix * st.sx, Math.min((ix + 1) * st.sx, lx)), qz = Math.max(iz * st.sz, Math.min((iz + 1) * st.sz, lz));
    const d2 = (lx - qx) ** 2 + (lz - qz) ** 2;
    if (d2 < bd) { bd = d2; bx = qx; bz = qz; any = true; }
  }
  if (!any) return null;
  const gx = bx - st.W / 2, gz = bz - st.D / 2;
  return { x: st.x + gx * st.c + gz * st.s, z: st.z - gx * st.s + gz * st.c, d2: bd };
}

/** What b is made of, in the world, as it was built: [{ V, ix, n }] for miniClimb.js's shapeFrom, or null (too detailed, or nothing to read). */
export function buildingParts(b) {
  const near = b._st ? b._st.near : b._dmg ? b._dmg.near : b._glbSlots && b._glbSlots.length ? b._glbSlots.filter((s) => !s.im.userData.lodFar).map((s) => { const m0 = new THREE.Matrix4(); originalMatrix(b, s.im, s.idx, m0); return { im: s.im, m0 }; }) : _stOwnSlots(b);
  return near && near.length ? _nearTris(near) : null;
}
/** Has the part of b round (x, y, z) come down? (Only one with a structure can lose a part.) */
export function partGone(b, x, y, z) {
  if (b.destroyed) return true;
  const st = b._st; if (!st) return false;
  if (st.fade >= 0) return true;
  const S = st.S, l = _stLocal(st, x, y, z, _stL), cx = Math.floor(l[0] / st.sx), cy = THREE.MathUtils.clamp(Math.floor(l[1] / st.sy), 0, st.ny - 1), cz = Math.floor(l[2] / st.sz);
  for (let i = cx - 1; i <= cx + 1; i++) for (let k = cz - 1; k <= cz + 1; k++) { if (i < 0 || k < 0 || i >= st.nx || k >= st.nz) continue; for (let j = Math.max(0, cy - 1); j <= cy; j++) { const c = i + st.nx * (k + st.nz * j); if (S.solid[c] && S.id[c] === 1) return false; } }
  return true;
}
/** A hand torn into the wall of b at (x, y, z), whose outside looks along (nx, nz): a piece of the facade a few metres across comes away
 *  and falls (the building's own wall, by the fine cells of its structure), with grit, glass and dust. It takes the skin and not the
 *  frame: a tower is not felled by being climbed. Returns whether a piece came off. */
export function tearFacade(world, b, x, y, z, nx, nz) {
  if (!b || b.destroyed || !world.scene) return false;
  const st = _structFor(world, b, true, true); let torn = false;
  if (st && st.K > 1) {
    const F = st.F, S = st.S, l = _stLocal(st, x - nx * 0.3 * Math.min(F.sx, F.sz), y, z - nz * 0.3 * Math.min(F.sx, F.sz), _stL).slice();
    const at = (v, n) => THREE.MathUtils.clamp(Math.floor(v), 0, n - 1), ix = at(l[0] / F.sx, F.nx), iy = at(l[1] / F.sy, F.ny), iz = at(l[2] / F.sz, F.nz);
    let f = -1, bd = 1e9;
    for (let j = Math.max(0, iy - 1); j <= Math.min(F.ny - 1, iy + 1); j++) for (let k = Math.max(0, iz - 1); k <= Math.min(F.nz - 1, iz + 1); k++) for (let i = Math.max(0, ix - 1); i <= Math.min(F.nx - 1, ix + 1); i++) {
      const q = i + F.nx * (k + F.nz * j); if (F.id[q] !== 1 || !F.solid[q]) continue;
      const c = _stCoarse(st, q); if (!S.solid[c] || S.id[c] !== 1 || st.chip[c] >= st.K3 * 0.5) continue;
      const e = ((i + 0.5) * F.sx - l[0]) ** 2 + ((j + 0.5) * F.sy - l[1]) ** 2 * 1.5 + ((k + 0.5) * F.sz - l[2]) ** 2; if (e < bd) { bd = e; f = q; }
    }
    if (f >= 0) {
      const c = _stCoarse(st, f), id = _stChunks < _stCap() - 6 ? allocId(F) : 0; st.chip[c]++; torn = true;
      if (id) { F.id[f] = id; F.chunks.set(id, [f]); const a = vrand(-2, 2); F.rev++; _stSpawn(world, st, id, [f], null, [nx * vrand(3, 5) - nz * a, vrand(0.5, 3), nz * vrand(3, 5) + nx * a], true, 0.4); } else { F.id[f] = 0; F.rev++; }
      _stRefresh(world, st);
    }
  }
  const p = new THREE.Vector3(x + nx * 0.2, y, z + nz * 0.2);
  _shed(world, b, p, isMobile ? 1 : torn ? 2 : 3, nx, nz, [0.18, torn ? 0.5 : 0.75], 4, 0.5);
  _gritAt(world, p.x, p.y, p.z, isMobile ? 4 : 9, 0.5, 4, [0.04, 0.14], _tintOf(b), torn ? 1 : 0, { x: nx, z: nz });
  return torn;
}

/** The structure has changed: the mask, the floors that show behind the breaks, what the pieces can land on,
 *  how high the building stands now. */
let _rfMark = new Uint32Array(0), _rfPass = 0;
function _stRefresh(world, st) {
  const S = st.S, F = st.F, K = st.K;
  if (st.rev === S.rev + F.rev) return;
  // (a building coming apart changes every frame; its mask, a third of a megabyte of it, need not: a dozen times a second,
  // fewer when the machine is behind. Until then a new piece is still drawn where it was, part of the wall)
  const gap = 0.05 + 0.09 * _stLoad;
  if (st.refT !== undefined && world.time >= st.refT && world.time - st.refT < gap) return;
  // (nor while pieces that have come loose of it are not made yet, nor past the frame's time for breaking things: a few frames at most)
  if (st.masked) {
    if (st.dirtyT === undefined || world.time < st.dirtyT) st.dirtyT = world.time;
    if ((st.owed || _stSpent(world) > _ST_BUSY_MS) && world.time - st.dirtyT < 0.09) return;
    if (st.owed) for (const rec of [...st.chunks.values()]) if (rec.owed) _stDress(world, rec);
  }
  st.dirtyT = undefined;
  st.refT = world.time;
  st.rev = S.rev + F.rev;
  const { nx, ny, nz } = F, N = F.N, L = nx * nz, sid = st.sid, brk = st.brk, px = st.tex.image.data, stand = st.stand, clip = st.space && st.space.clip, clear = st.clear;
  // (does each cell of the structure stand: its own, or the one that owns it)
  for (let i = 0; i < S.N; i++) { const o = S.solid[i] ? i : S.owner[i]; stand[i] = o < 0 || S.id[o] === 1 ? 1 : 0; }
  // (only what has changed since the last time is worked out again, and what is beside it: a blow changes some hundreds of
  // cells of a hundred thousand)
  const first = !st.masked, chg = [];
  let up = false;
  st.masked = true;
  for (let fy = 0, f = 0; fy < ny; fy++) {
    const cy = ((fy / K) | 0) * st.nz;
    for (let fz = 0; fz < nz; fz++) {
      const row = st.nx * (((fz / K) | 0) + cy);
      for (let fx = 0; fx < nx; fx++, f++) {
        let v = F.id[f];
        if (v === 1) { if (stand[row + ((fx / K) | 0)]) up = true; else v = 0; }
        if (first) { sid[f] = 1; px[f * 4] = 1; px[f * 4 + 3] = clip ? clip[f] : 255; if (clear) px[f * 4 + 2] = clear[f]; if (v !== 1) { sid[f] = v; chg.push(f); } } else if (sid[f] !== v) { sid[f] = v; chg.push(f); }
      }
    }
  }
  if (st.bendOff) _steelStraight(st);
  st.gone = !up; // (by the mask, which lags the solver: until it is made anew the walls still show the pieces that have just come off)
  if (chg.length) {
    // (each list once: a mark a cell, the number of this pass)
    if (_rfMark.length < N) { _rfMark = new Uint32Array(N); _rfPass = 0; }
    const near = (from) => {
      const pass = ++_rfPass, out = [], put = (i) => { if (_rfMark[i] !== pass) { _rfMark[i] = pass; out.push(i); } };
      for (const i of from) {
        const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0;
        put(i); if (ix > 0) put(i - 1); if (ix < nx - 1) put(i + 1); if (iz > 0) put(i - nx); if (iz < nz - 1) put(i + nx); if (iy > 0) put(i - L); if (iy < ny - 1) put(i + L);
      }
      return out;
    };
    const edge = near(chg);
    for (const i of edge) {
      const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0, v = sid[i];
      // (which of its faces are breaks: -x, +x, -y, +y, -z, +z, a bit each, for the shader to char the wall toward them)
      const bits = (ix > 0 && sid[i - 1] !== v ? 1 : 0) | (ix < nx - 1 && sid[i + 1] !== v ? 2 : 0) | (iy > 0 && sid[i - L] !== v ? 4 : 0) | (iy < ny - 1 && sid[i + L] !== v ? 8 : 0)
        | (iz > 0 && sid[i - nx] !== v ? 16 : 0) | (iz < nz - 1 && sid[i + nx] !== v ? 32 : 0);
      brk[i] = bits ? 255 : 0;
      px[i * 4] = v; px[i * 4 + 2] = clear ? bits | clear[i] : bits;
    }
    for (const i of near(edge)) {
      let g = brk[i];
      if (!g) {
        // (a cell away from a break: sooted a little)
        const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0;
        if ((ix > 0 && brk[i - 1]) || (ix < nx - 1 && brk[i + 1]) || (iz > 0 && brk[i - nx]) || (iz < nz - 1 && brk[i + nx]) || (iy > 0 && brk[i - L]) || (iy < ny - 1 && brk[i + L])) g = 105;
      }
      px[i * 4 + 1] = g;
    }
  }
  st.tex.needsUpdate = true;
  // (what was on the roof: is there any of it still up?)
  const kb = st.kit >= 0 && st.buckets && st.buckets[st.kit];
  if (kb && !kb.big.length) { st.kitUp = false; for (let i = 0; i < S.N; i++) if (stand[i] && kb.cells[i]) { st.kitUp = true; break; } }
  if (st.inner) {
    // The rooms a break lets be seen: those of the cells beside it, two deep, and a level up and down
    const see = new Set(), nl = st.nx * st.nz;
    for (let i = 0; i < N; i++) if (brk[i] === 255) see.add(_stCoarse(st, i));
    const list = new Set(see);
    for (let r = 1; r < 3; r++) for (const c2 of see) {
      const cx = c2 % st.nx, cz = ((c2 / st.nx) | 0) % st.nz, cy = (c2 / nl) | 0;
      for (let y = Math.max(0, cy - 1); y <= Math.min(st.ny - 1, cy + 1); y++) for (let z = Math.max(0, cz - r); z <= Math.min(st.nz - 1, cz + r); z++) for (let x = Math.max(0, cx - r); x <= Math.min(st.nx - 1, cx + r); x++) list.add(x + st.nx * (z + st.nz * y));
    }
    _stSoonRooms(st, list);
  }
  // The structure behind every break: a box of bare floors and columns in each cell that has lost a neighbour
  let moved = false;
  const tintC = _coreCol.copy(st.tint != null ? _coreCol.set(st.tint) : _coreWhite).lerp(_coreWhite, 0.55).multiplyScalar(0.85);
  // (only where the fine grid is the structure's own: phones, and models too heavy to slice)
  for (const [i, c] of st.cores) {
    if (K === 1 && sid[i] && brk[i] === 255 && S.solid[i]) { c.id = sid[i]; continue; }
    if (_core) { _freeCore(c.slot); moved = true; }
    st.cores.delete(i);
  }
  for (let i = 0; i < N && K === 1 && !st.inner && !st.hollow && (isMobile || !st.tris); i++) {
    if (!S.solid[i] || !sid[i] || brk[i] !== 255 || st.fill[i] < 4 || st.cores.has(i)) continue;
    const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0;
    // (within the walls: drawn in where the cell is at the edge of the plan)
    const out = (x, z) => x < 0 || z < 0 || x >= nx || z >= nz || !S.solid[x + nx * (z + nz * iy)];
    const in0 = 0.3, xa = ix * st.sx + (out(ix - 1, iz) ? in0 : 0), xb = (ix + 1) * st.sx - (out(ix + 1, iz) ? in0 : 0);
    const za = iz * st.sz + (out(ix, iz - 1) ? in0 : 0), zb = (iz + 1) * st.sz - (out(ix, iz + 1) ? in0 : 0);
    const ya = iy * st.sy + (iy ? 0 : 0.05), yb = (iy + 1) * st.sy - (iy === ny - 1 || !S.solid[i + L] ? 0.25 : 0);
    if (xb - xa < 0.4 || zb - za < 0.4 || yb - ya < 0.4) continue;
    const slot = _coreSlot(world);
    if (slot < 0) break;
    const C0 = new THREE.Matrix4().makeTranslation(st.x, 0, st.z).multiply(_fM2.makeRotationY(st.rot))
      .multiply(_fM2.makeTranslation((xa + xb) / 2 - st.W / 2, (ya + yb) / 2, (za + zb) / 2 - st.D / 2)).multiply(_fM2.makeScale(xb - xa, yb - ya, zb - za));
    st.cores.set(i, { slot, C0, id: sid[i] });
    _core.im.setMatrixAt(slot, C0);
    _core.im.setColorAt(slot, tintC);
    _core.im.instanceColor.needsUpdate = true;
    moved = true;
  }
  for (const rec of st.chunks.values()) { rec.cores = null; rec.still = false; }
  if (moved && _core) _coresMoved();
  if (st.b.group.children.length) _stTearSigns(world, st);
  if (st.statics) _stStatic(st);
  if (!st.b.destroyed) st.b.h = Math.max(st.sy, standingLevels(S) * st.sy);
}
/** The signs on a building's walls (flat cards, four corners each, in its group): each comes down with the bit of wall
 *  behind it. They used to hang in the air where the wall had been. */
function _stTearSigns(world, st) {
  const F = st.F;
  for (const m of st.b.group.children) {
    if (!m.userData.tears || !m.geometry.index) continue;
    const pos = m.geometry.attributes.position, ix = m.geometry.index, ox = st.b.group.position.x, oz = st.b.group.position.z;
    // (pieces: things of any shape fixed to the building, each [first index, how many, its middle])
    const P = m.userData.pieces;
    let cut = 0;
    for (let q = 0, n = P ? P.length : ix.count / 6; q < n; q++) {
      const at0 = P ? P[q][0] : q * 6, many = P ? P[q][1] : 6, v = ix.getX(at0);
      if (ix.getX(at0 + 1) === v) continue;   // (gone already)
      let x = 0, y = 0, z = 0;
      if (P) [, , x, y, z] = P[q];
      else for (let e = 0; e < 4; e++) { x += pos.getX(v + e) / 4; y += pos.getY(v + e) / 4; z += pos.getZ(v + e) / 4; }
      // (the wall behind its middle: a step in toward the building)
      const l = _stLocal(st, x + ox, y, z + oz, [0, 0, 0]), dx = st.W / 2 - l[0], dz = st.D / 2 - l[2];
      const along = Math.abs(dx) / st.W > Math.abs(dz) / st.D, fx = THREE.MathUtils.clamp(Math.floor((l[0] + (along ? Math.sign(dx) * 0.7 : 0)) / F.sx), 0, F.nx - 1);
      const fz = THREE.MathUtils.clamp(Math.floor((l[2] + (along ? 0 : Math.sign(dz) * 0.7)) / F.sz), 0, F.nz - 1), fy = THREE.MathUtils.clamp(Math.floor(l[1] / F.sy), 0, F.ny - 1);
      if (st.sid[P ? P[q][5] ?? (P[q][5] = _stBears(st, fx, fy, fz)) : fx + F.nx * (fz + F.nz * fy)] === 1) continue;
      for (let e = 0; e < many; e++) ix.setX(at0 + e, v);
      if (cut++ > 9) continue;
      const at = new THREE.Vector3(x + ox, y, z + oz);
      world.spawnSparks?.(at, 7); world.spawnGlass?.(at, 8);
    }
    if (cut) ix.needsUpdate = true;
  }
}
/** The bit of the building that carries what is fixed at (x, y, z) of its fine grid: there, or below, or further in. */
function _stBears(st, x, y, z) {
  const F = st.F, cx = (F.nx - 1) / 2, cz = (F.nz - 1) / 2;
  for (let k = 0; k < 24; k++) {
    for (let j = y; j >= 0; j--) { const i = Math.round(x) + F.nx * (Math.round(z) + F.nz * j); if (F.solid ? F.solid[i] : st.S.solid[_stCoarse(st, i)]) return i; }
    x += Math.sign(cx - x) * Math.min(1, Math.abs(cx - x)); z += Math.sign(cz - z) * Math.min(1, Math.abs(cz - z));
  }
  return Math.round(x) + F.nx * Math.round(z);
}
/** What still stands of st, for the pieces to land on. */
function _stStatic(st) {
  if (!_chunkWorld || _chunkWorld.engine !== 'rapier') return;
  st.boxes = boxesOf(st.S, 1);
  _chunkWorld.addStatic(st.b, { x: st.x, y: 0, z: st.z, rot: st.rot },
    st.boxes.map(([x0, y0, z0, x1, y1, z1]) => [(x0 + x1) / 2 * st.sx - st.W / 2, (y0 + y1) / 2 * st.sy, (z0 + z1) / 2 * st.sz - st.D / 2, (x1 - x0) * st.sx / 2, (y1 - y0) * st.sy / 2, (z1 - z0) * st.sz / 2]),
    { st, b: st.b });
  st.statics = true;
}
/** The rigid-body world, and in it what st's pieces may hit: what stands of st, and the buildings round it (each a box). */
function _stWorld(world, st) {
  if (_chunkWorld && _chunkWorld.engine === 'simple' && !isMobile && chunkPhysicsReady() && !_chunkWorld.count) { _chunkWorld.dispose(); _chunkWorld = null; }
  if (!_chunkWorld) { _chunkWorld = createChunkWorld({ simple: isMobile }); for (const q of _structs) q.statics = false; }
  if (_chunkWorld.engine !== 'rapier') return;
  if (!st.statics) _stStatic(st);
  const grid = world.buildingGrid || st.b._grid;
  if (!grid || typeof grid.forEachNear !== 'function' || st.ring) return;
  st.ring = true;
  grid.forEachNear(st.x, st.z, st.H * 0.9 + 30, (n) => {
    if (n._st && n !== st.b && !n.destroyed && n._st.fade < 0) { if (!n._st.statics) _stStatic(n._st); return; } // (one already hit: what stands of it)
    if (n === st.b || n.destroyed || n._st || n.fest || n.isFence || !(n.h > 1) || _chunkWorld.hasStatic(n)) return;
    const hw = n.obb ? n.obb.hw : n.w / 2, hd = n.obb ? n.obb.hd : n.d / 2;
    _chunkWorld.addStatic(n, { x: n.x, y: 0, z: n.z, rot: n.obb ? Math.atan2(n.obb.s, n.obb.c) : 0 }, [[0, n.h / 2, 0, hw, n.h / 2, hd]], { b: n });
  });
}

/** A blow of `amount` at `hit` (null: all over it, a fire) on st. Returns the cells it crushed. */
function _stStrike(world, st, amount, hit, blow) {
  let r, l;
  if (hit) {
    l = _stLocal(st, hit.x, hit.y, hit.z, _stL);
    l[0] = THREE.MathUtils.clamp(l[0], 0, st.W); l[1] = THREE.MathUtils.clamp(l[1], 0, st.H); l[2] = THREE.MathUtils.clamp(l[2], 0, st.D);
    r = blow && blow.r > 0 ? blow.r : 3.5;
    // (which way the blow went: into the building from where it landed)
    const ox = st.x - hit.x, oz = st.z - hit.z, ol = Math.hypot(ox, oz);
    if (ol > 0.5) { st.blowX = ox / ol; st.blowZ = oz / ol; }
    if (st.steel) {
      // (into the hole it has already made: the next blow lands on what stands at the back of it, not on air)
      const S = st.S, solid = (x, y, z) => { const i = Math.min(st.nx - 1, (x / st.sx) | 0) + st.nx * (Math.min(st.nz - 1, (z / st.sz) | 0) + st.nz * Math.min(st.ny - 1, (y / st.sy) | 0)); return S.solid[i] && S.id[i] === 1; };
      const ix = st.c * st.blowX - st.s * st.blowZ, iz = st.s * st.blowX + st.c * st.blowZ;
      for (let k = 0, most = 0.5 * (Math.abs(ix) * st.W + Math.abs(iz) * st.D); k < most && !solid(l[0], l[1], l[2]); k++) { const x = l[0] + ix, z = l[2] + iz; if (x < 0 || z < 0 || x > st.W || z > st.D) break; l[0] = x; l[2] = z; }
      // (the way the fist went, where it was the kaiju's: from it through the wall. So a tower can be shoved)
      let dx = st.blowX, dz = st.blowZ; const kp = world.kaijuPos, push = blow && blow.shove;
      if (push) { dx = push.x; dz = push.z; }
      else if (kp && Number.isFinite(kp.x) && Number.isFinite(kp.z)) { const kx = hit.x - kp.x, kz = hit.z - kp.z, kl = Math.hypot(kx, kz); if (kl > 0.5 && kl < 28) { dx = dx * 0.4 + kx / kl; dz = dz * 0.4 + kz / kl; const l2 = Math.hypot(dx, dz) || 1; dx /= l2; dz /= l2; } }
      st.hitAt = { x: l[0] - st.W / 2, y: l[1], z: l[2] - st.D / 2, r, dx: st.c * dx - st.s * dz, dz: st.s * dx + st.c * dz, power: amount / Math.max(1, st.b.maxHp) * blowsFor(st.H, st.b.w * st.b.d), shove: !!push };
      st.by = world.asNow ? world.asNow() : null;
    }
  } else { l = _stL; l[0] = st.W / 2; l[1] = st.H * 0.6; l[2] = st.D / 2; r = Math.max(st.W, st.D, st.H); }
  const crushed = strike(st.S, l[0], l[1], l[2], r, amount).crushed;
  if (hit) _stChip(st, l, r);
  return crushed;
}
// (what is new in how a building goes is for a computer, and not online, where every client works out its own falls)
const _stNew = (world) => !isMobile && !!world && world.noCrownSnap !== true;
/** Cells of st have given way under the load: dust blown out at each level that went, on the faces it went at, grit, a
 *  jolt; and some of what was crushed comes out as rubble, where there is room for it. */
function _stGave(world, st, crushed) {
  const S = st.S, F = st.F, L = S.nx * S.nz, now = world.time, staged = !!st.work, room = staged && _stChunks < _stCap() * 0.6 && _stMeshes + _stOwes < _ST_MESHES * 0.7;
  if (room) {
    const fine = [];
    for (const c2 of crushed) if (Math.random() < 0.4) { _stFineOf(st, c2, fine); const d = st.deco.get(c2); if (d) for (const e of d) _stFineOf(st, e, fine); }
    const groups = fine.length > 4 ? shardsOf(F, fine, Math.min(8, Math.ceil(fine.length / 14)), Math.random).sort((p, q) => q.length - p.length || p[0] - q[0]) : [];
    for (const g of groups.slice(0, 3)) {
      if (g.length < 4) break;
      const id = allocId(F); if (!id) break;
      for (const f of g) F.id[f] = id;
      F.chunks.set(id, g); F.rev++;
      const p = _stFineAt(st, g[0], _stP), ox = p.x - st.x, oz = p.z - st.z, ol = Math.hypot(ox, oz) || 1, sp = vrand(3, 7);
      _stSpawn(world, st, id, g, null, [ox / ol * sp, vrand(-1, 3), oz / ol * sp], true, 0.7);
    }
  }
  if (st.gaveQ) { for (const i of crushed) st.gaveQ.push(i); crushed = st.gaveQ; }
  if (staged && now - st.burstT < 0.07 && now >= st.burstT) { st.gaveQ = crushed.length < 4000 ? crushed : null; return; }
  st.burstT = now; st.gaveQ = null;
  // (the levels that lost most of all, three at most: two or three puffs each)
  const by = new Map();
  for (const i of crushed) { const y = (i / L) | 0; if (!by.has(y)) by.set(y, []); by.get(y).push(i); }
  { const low = Math.min(...by.keys()); if (staged && low > 0 && st.H > 12) _stJets(world, st, (low - vrand(0.2, 1.6)) * st.sy, 3); }
  const levels = [...by.values()].sort((p, q) => q.length - p.length).slice(0, staged ? 3 : 1), at = _stV, wide = Math.max(st.W, st.D);
  for (const l of levels) {
    for (let k = 0; k < (staged ? 2 : 1); k++) {
      at.set(0, 0, 0);
      if (staged) { _stCellAt(st, l[Math.floor(Math.random() * l.length)], at); at.x += (at.x - st.x) * 0.25; at.z += (at.z - st.z) * 0.25; }
      else { for (const i of l) at.add(_stCellAt(st, i, _stP)); at.multiplyScalar(1 / l.length); }
      world.spawnDustBurst?.(at.clone(), staged ? wide * 0.26 + 1.6 : wide * 0.45 + 2, Math.min(staged ? 4 : 8, 2 + Math.round(l.length / 4)));
    }
    _gritAt(world, at.x, at.y, at.z, Math.min(staged ? 26 : 60, 8 + l.length * 2), wide * 0.4, 6, [0.12, 0.45], st.color, 2);
  }
  world.spawnSmoke?.(at.clone(), 1.4 + st.size * 1.4);
  _stSpill(world, st, at, staged ? 14 : 26, null);
  world.tremble?.((staged ? 0.1 : 0.15) + st.size * 0.3, 0.2);
}
/** What had begun to give way goes on: slowly at first, then faster than it can be followed. */
function _stWork(world, st, now, dt) {
  const w = st.work, age = now - w.t, b = st.b;
  if (age < 0) w.t = now;
  w.acc += dt * (12 + 110 * Math.max(0, age) ** 2);
  const n = Math.floor(w.acc);
  if (!n || _stSpent(world) > _ST_BUSY_MS && age < 3) { w.acc = Math.min(w.acc, 20); return; }
  w.acc -= n; st.rounds = Math.min(n, 40);
  try { _seeded(b._rng || (b._rng = _rngFor(b)), () => _stSolve(world, st, [], false)); } finally { st.rounds = 0; }
  if (b.destroyed) return;
  const had = b.hp;
  _stHealth(st);
  if (b.hp <= 0) { if (had > b.maxHp * 0.25) st.undermined = had / b.maxHp; _stFell(world, b, w.by); }
}
/** b comes down now, in the middle of a frame's work, to the credit of by (world.asNow). */
function _stFell(world, b, by) {
  const go = () => { _crushNow = true; try { b.hp = 0; b.collapse(world); } finally { _crushNow = false; } };
  if (by) by(go); else go();
}
// ---- The steel of a tower (steelFrame.js): it has a frame while it is being fought, a few at a time. While it has, its
// structure only loses its concrete (cells struck, or crushed by what lands on them); what holds is the frame, and the
// walls are drawn through its bend (carve.js uCarveBend). When it goes, its lengths are handed to the rigid bodies as
// they lean, and the rest fails as any building's does.
const _ST_STEEL_H = 17, _ST_STEELS = 3, _ST_BARS = 640, _ST_GIVE = 2.8;   // (lowest building, how many awake, bars drawn x 2, s until one whose health is spent goes whatever holds it)
// (towers of reinforced concrete: flats and hotels mostly, and the offices known to be; of the rest, one in three)
const _CONCRETE = /aqua|340_on_the_park|marina_city|401_n_wabash|trump|two_prudential|wacker_311|st_regis|lake_point|water_tower_place|one_museum|legacy|residen|apartment|condo|hotel/;
const _isConcrete = (b) => { const id = String(b.landmarkId || ''); return id ? _CONCRETE.test(id) : (Math.abs(Math.round(b.x * 7 + b.z * 13)) % 3) === 0; };
function _steelFor(world, st) {
  const b = st.b;
  if (st.steel || st.down || st.work || st.low || st.own || st.hollow || st.S.failing || st.fade >= 0 || st.S.type !== 'frame' || st.H < _ST_STEEL_H || st.ny < 5 || b.isBridge || !_stNew(world) || !chunkPhysicsReady() || _stLoad > 0.75) return st.steel;
  let up = 0; for (const o of _structs) if (o.steel && !o.steel.asleep) up++;
  if (up >= _ST_STEELS) return null;
  const F = st.steel = createSteel(st.S, GRAVITY * st.gs, _isConcrete(b));
  F.acc = 0; F.sparkT = -1;
  stripSteel(F);
  // (the lean it may have had is the frame's from here on)
  st.sagK = 0; st.sagM = null; st.joltT = undefined; st.bendOff = false;
  for (const im of st.meshes) { im.matrix.identity(); im.matrixWorld.identity(); }
  const tex = st.bend = new THREE.DataTexture(new Float32Array((F.fx + 1) * (F.fz + 1) * (F.fy + 1) * 4), (F.fx + 1) * (F.fz + 1), F.fy + 1, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
  for (const m of st.mats.values()) { m.U.uCarveBend.value = tex; m.U.uCarveBN.value.set(F.fx, F.fy, F.fz, 1); }
  return F;
}
/** The structure has been struck: its frame takes it. (What _stSolve is told: nothing gave way, nothing came loose.) */
function _steelTake(st) {
  const F = st.steel, h = st.hitAt, was = F.bare.slice();
  stripSteel(F); st.hitAt = null;
  if (h) strikeSteel(F, h.x, h.y, h.z, h.r, h.dx, h.dz, h.power, was, h.shove);
  return { crushed: [], chunks: [], more: false };
}
/** b's health is spent, but it has a frame: that gives up now, and it goes when it can stand no longer. false: it has none. */
function _steelHolds(world, b) {
  const st = b._st;
  if (!st || !st.steel || b.destroyed) return false;
  if (st.doomT < 0) { st.doomT = world.time; b._felled = true; st.by = world.asNow ? world.asNow() : null; }
  b.hp = Math.max(1, b.maxHp * 0.01);
  wakeSteel(st.steel);
  return true;
}
function _steelAt(st, i, out) { const F = st.steel, x = F.x[i * 3], z = F.x[i * 3 + 2]; return out.set(st.x + x * st.c + z * st.s, F.x[i * 3 + 1], st.z - x * st.s + z * st.c); }
function _steelTick(world, st, now, dt) {
  const F = st.steel, b = st.b;
  // (it leans the more the less it has left; spent, it goes)
  if (st.doomT >= 0 && now < st.doomT) st.doomT = now;
  const hp = b.hp / Math.max(1, b.maxHp), left = st.doomT >= 0 ? STEEL_TUNE.doomed : hp > 0.75 ? 1 : 0.42 + 0.58 * hp / 0.75;
  if (F.hold > left) weaken(F, Math.max(left, F.hold - dt * 1.6));
  if (b._burn && !F.burn) burnSteel(F, st.H * 0.6, 13);
  F.acc += dt;
  let n = 0, moved = false;
  while (F.acc >= 1 / 60 - 1e-6 && n < 2) { F.acc -= 1 / 60; n++; if (stepSteel(F)) moved = true; }
  if (F.acc > 1 / 30) F.acc = 0;
  if (!moved) return;
  if (F.events2.length && _steelFloors(world, st) && (st.steel !== F || b.destroyed)) return;
  // (what is heard and seen of it: a groan as bars bend, sparks where one tears, dust and grit shaken off)
  if (F.events.length) {
    const e = F.events.find((q) => q.type === 'tear') || F.events[0], at = _steelAt(st, e.a < F.n ? e.a : e.b, new THREE.Vector3());
    F.events.length = 0;
    if (now >= F.sparkT || now < F.sparkT - 5) {
      F.sparkT = now + vrand(0.12, 0.3);
      if (e.type === 'tear') world.spawnSparks?.(at.clone(), 7);
      _gritAt(world, at.x, at.y, at.z, 9, st.sx * 0.8, 3, [0.08, 0.3], st.color, 1);
      if (Math.random() < 0.5) world.spawnSmoke?.(at.clone(), 0.8 + st.size * 0.6);
    }
    if (now >= st.creakT || now < st.creakT - 5) { st.creakT = now + vrand(1.1, 2.0); world.onBuildingCritical?.(b, st.size); }
  }
  if (F.loose) {
    const list = F.loose, cells = [];
    for (const i of list) for (const c of F.cells[i]) if (st.S.id[c] === 1) cells.push(c);
    const P = _steelPose(st, list), piece = cells.length ? _stLoose(st, cells, 0) : null;
    dropNodes(F, list);
    if (piece) for (const g of splitChunk(st.F, piece.id, groupsOf(st.F, piece.cells, piece.cells.length))) _stSpawn(world, st, g.id, g.cells, P, P.v, false, 0.4);
  }
  const s = steelState(F);
  if (steelGoing(F, s) || (st.doomT >= 0 && now - st.doomT > _ST_GIVE)) {
    if (st.doomT < 0 && b.hp > b.maxHp * 0.25) st.undermined = b.hp / b.maxHp;
    _stFell(world, b, st.by);
    return;
  }
  _steelPeels(world, st, now);
  bendOf(F, st.bend.image.data); st.bend.needsUpdate = true;
  _steelBars(world, st); _steelPlates(world, st);
}
/** Where nodes of the frame are, as the start of a piece (_stSpawn from): its transform from where it was built, its turning, its speed. */
function _steelPose(st, nodes) {
  const P = poseOf(st.steel, nodes), A = new THREE.Matrix4().makeTranslation(st.x, 0, st.z).multiply(_fM2.makeRotationY(st.rot));
  const M = A.clone().multiply(_fM2.makeTranslation(...P.to)).multiply(_fM2.makeRotationFromQuaternion(_fQ.set(...P.q))).multiply(_fM2.makeTranslation(-P.from[0], -P.from[1], -P.from[2])).multiply(_fM2.copy(A).invert());
  const turn = (v) => [v[0] * st.c + v[2] * st.s, v[1], -v[0] * st.s + v[2] * st.c];
  return { M, gen: -1, landed: false, held: false, gs: st.gs, spin0: turn(P.spin), v: turn(P.v) };
}
/** The frame has given way: what is above the break goes as it leans, in a few lengths pinned end to end; the frame is done with. */
function _steelLet(world, st) {
  const F = st.steel, S = st.S, L = S.nx * S.nz, bent = steelState(F).top > 0.6, cut = steelBreak(F);
  st.concrete = F.concrete;
  if (bent) {
    const from = Math.ceil(cut * st.ny / F.fy), cells = [];
    // (concrete: the walls round its lifts are the strongest thing in it. The floors tear off them, and a jagged length of them
    // may stand a while where the rest went over: as at the Windsor tower in Madrid)
    const keep = F.concrete ? from + Math.round(st.ny * vrand(0.05, 0.26)) : 0;
    for (let i = from * L; i < S.N; i++) if (S.solid[i] && S.id[i] === 1 && !(S.str[i] > 1.5 && ((i / L) | 0) < keep - ((i * 0.618) % 1) * 2.5)) cells.push(i);
    const piece = cells.length ? _stLoose(st, cells, 0) : null;
    if (piece) {
      const Q = st.F, L2 = Q.nx * Q.nz, bottom = from * st.K;
      // (one too slim to have such walls in its grid has them in the middle third of its plan: they stay up as a piece by
      // themselves, on what is left below, and what was round them there comes off in four sides)
      const slim = F.concrete && !F.core.some((v) => v) && Math.random() < 0.9, top = slim ? bottom + Math.round(Q.ny * vrand(0.1, 0.24)) : bottom, inner = [], round = [[], [], [], []];
      if (slim && top < Q.ny - st.K) {
        const rest = [];
        for (const f of piece.cells) {
          const y = (f / L2) | 0, u = ((f % Q.nx) + 0.5) / Q.nx - 0.5, w = (((f / Q.nx) | 0) % Q.nz + 0.5) / Q.nz - 0.5;
          if (y >= top) { rest.push(f); continue; }
          if (Math.abs(u) < 0.19 && Math.abs(w) < 0.24) { if (y < top - 3.2 * Math.abs(Math.sin(u * 23 + w * 31))) inner.push(f); else rest.push(f); }
          else round[Math.abs(u) > Math.abs(w) ? (u > 0 ? 1 : 0) : w > 0 ? 3 : 2].push(f);
        }
        if (inner.length > 20 && rest.length > 60) {
          const gs = splitChunk(Q, piece.id, [rest, inner, ...round.filter((g) => g.length > 3)]), main = gs.shift();
          const mid = gs.shift(); if (mid) { const r = _stSpawn(world, st, mid.id, mid.cells, null, [0, 0, 0], false, 0.6); if (r) r.lift = true; }
          for (const g of gs) { const at = _stFineAt(st, g.cells[g.cells.length >> 1], _stP), ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1; _stSpawn(world, st, g.id, g.cells, null, [ox / ol * 2.5, 0, oz / ol * 2.5], false, 0.4); }
          if (main) { piece.id = main.id; piece.cells = main.cells; }
        }
      }
      const y0 = piece.cells.reduce((m, f) => Math.min(m, (f / L2) | 0), Q.ny), span = st.ny - from, parts = span >= 16 ? 4 : span >= 10 ? 3 : span >= 5 ? 2 : 1, per = (Q.ny - y0) / parts, groups = Array.from({ length: parts }, () => []);
      const lift = Array.from({ length: (Q.nx + 2) * (Q.nz + 2) }, () => vrand(-0.75, 0.75) * st.K);
      for (const f of piece.cells) { const bay = ((f % Q.nx) >> 1) + Q.nx * ((((f / Q.nx) | 0) % Q.nz) >> 1); groups[Math.min(parts - 1, Math.max(0, Math.floor((((f / L2) | 0) - y0 + lift[bay]) / per)))].push(f); }
      const recs = splitChunk(Q, piece.id, groups.filter((g) => g.length)).map((g) => {
        const at = new Set(); for (const f of g.cells) { const k = F.of[_stCoarse(st, f)]; if (k >= 0) at.add(k); }
        const P = at.size ? _steelPose(st, [...at]) : null;
        return P ? _stSpawn(world, st, g.id, g.cells, P, P.v, false, 0.3) : _stSpawn(world, st, g.id, g.cells, null, null);
      });
      for (let k = 0; k + 1 < recs.length; k++) {
        const a = recs[k], z = recs[k + 1];
        if (a && z && a.body && z.body) _chunkWorld.link(a.body, z.body, (a.body.x + z.body.x) / 2, (a.body.y + z.body.y) / 2, (a.body.z + z.body.z) / 2, (st.concrete ? vrand(1, 1.8) : vrand(2.8, 4.2)) / Math.sqrt(st.gs), st.concrete ? 1.5 : 3);
      }
    }
  }
  _strap(st, 44, world.time);
  // (it has not bent, struck down at one blow, by a beam or a stomp: its bars stay only while there is wall to hold them, _steelLeft)
  _steelBars(world, st, bent ? Math.max(cut, 0.001) : Infinity);
  // (the floors that hung in the hole come down with it)
  for (let i = 0, k = 0; i < F.n && k < 16; i++) if (F.bare[i] && F.w[i]) for (let e = F.floors - F.fl[i]; e < F.floors && k < 16; e++, k++) { _floorPose(st, i, e, _plP, _plQ); _slabDrop(world, _plP, _plQ, st.W / F.fx * 0.9, 0.2, st.D / F.fz * 0.9, _slabCol(st, i * 3 + e), vrand(-1.5, 1.5), 0, vrand(-1.5, 1.5)); }
  _platesOff(st);
  // (the walls are drawn through its bend until the mask knows what has gone: _stRefresh)
  st.steel = null; st.bendOff = true; st.b._felled = false;
}
/** The bend of st is done with: its walls are where they were built. */
function _steelStraight(st) {
  st.bendOff = false;
  if (st.mats) for (const m of st.mats.values()) { m.U.uCarveBend.value = null; m.U.uCarveBN.value.w = 0; }
  if (st.bend) { st.bend.dispose(); st.bend = null; }
}
// The bars that show where the walls have gone. As in a real frame it is the joints that go, not the beams: a girder torn off
// at one end swings down from the other, or drops; a column buckles between floors and breaks at a splice, its foot left
// standing. Nothing hangs in the air: what no longer reaches standing wall through bars falls, as a rigid body (_beamDrop).
const _barSpare = []; let _barGeo = null, _barMat = null;
const _barA = new THREE.Vector3(), _barB = new THREE.Vector3(), _barC = new THREE.Vector3(), _barD = new THREE.Vector3(), _barS = new THREE.Vector3(), _barQ = new THREE.Quaternion(), _barM = new THREE.Matrix4(), _barUp = new THREE.Vector3(0, 1, 0), _barCol = new THREE.Color();
/** An I-beam, 1 long (y), 1 across the flanges (x), 1 deep (z), about its middle. */
function _iBeam() {
  const s = new THREE.Shape(), f = 0.17, w = 0.09;
  [[-0.5, -0.5], [0.5, -0.5], [0.5, -0.5 + f], [w, -0.5 + f], [w, 0.5 - f], [0.5, 0.5 - f], [0.5, 0.5], [-0.5, 0.5], [-0.5, 0.5 - f], [-w, 0.5 - f], [-w, -0.5 + f], [-0.5, -0.5 + f]].forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateX(-Math.PI / 2);
  return g;
}
const _postSpare = [];
/** concrete: columns and beams of that, square and rough, in place of I-beams. */
function _barTake(concrete = false) {
  let im = (concrete ? _postSpare : _barSpare).pop();
  if (!im && concrete) { im = _plateMesh(_ST_BARS); im.userData.post = true; }
  if (!im) {
    if (!_barGeo) { _barGeo = _iBeam(); _barMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.2 }); }
    im = new THREE.InstancedMesh(_barGeo, _barMat, _ST_BARS);
    im.setColorAt(0, _barCol.set(0xffffff)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.matrixAutoUpdate = false; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.userData.fallDamage = true;
  }
  im.count = 0;
  return im;
}
function _barGive(im) { im.removeFromParent(); im.count = 0; im.matrix.identity(); im.matrixWorld.identity(); /* (it stood as low as its ruin had sunk) */ (im.userData.post ? _postSpare : _barSpare).push(im); }
function _barPut(im, n, p, q, w, col) {
  _barD.copy(q).sub(p); const l = _barD.length(); if (l < 0.05 || n >= _ST_BARS) return n;
  _barQ.setFromUnitVectors(_barUp, _barD.multiplyScalar(1 / l));
  im.setMatrixAt(n, _barM.compose(_barS.copy(p).add(q).multiplyScalar(0.5), _barQ, _barC.set(w * 0.8, l, w)));
  im.setColorAt(n, col);
  return n + 1;
}
// Loose beams: torn out of a frame, they fall, land and lie there, then sink away
const _beams = [], _BEAMS = 110; let _beamIm = null;
function _beamDrop(world, p, q, w, col, vx = 0, vy = 0, vz = 0, spin = 1, post = false) {
  if (!_chunkWorld || !world.scene) return;
  _barD.copy(q).sub(p); const l = _barD.length(); if (l < 0.5) return;
  if (post) { if (w < 0.2) return; _barQ.setFromUnitVectors(_barUp, _barD.multiplyScalar(1 / l)); _slabDrop(world, _barS.copy(p).add(q).multiplyScalar(0.5).clone(), _barQ.clone(), w, l * vrand(0.45, 0.85), w, col, vx, vy, vz, spin); return; }
  if (_beams.length >= _BEAMS) { const old = _beams.find((e) => e.fade < 0 && e.rest >= 0) || _beams[0]; _beamGone(old); _beams.splice(_beams.indexOf(old), 1); }
  _barQ.setFromUnitVectors(_barUp, _barD.multiplyScalar(1 / l));
  const s = () => vrand(-spin, spin), x = (p.x + q.x) / 2, y = Math.max(w, (p.y + q.y) / 2), z = (p.z + q.z) / 2, t = Math.max(0.12, w / 2);
  const body = _chunkWorld.addBody({ x, y, z, q: [_barQ.x, _barQ.y, _barQ.z, _barQ.w], boxes: [[0, 0, 0, t, l / 2, t]], density: 0.12, vel: [vx, vy, vz], spin: [s(), s() * 0.4, s()], ghost: 0.25, light: true });
  if (body) body.lump = [t, l, t]; // (what it weighs as it lands: _stHit)
  _beams.push({ body, x, y, z, q: [_barQ.x, _barQ.y, _barQ.z, _barQ.w], l, w, col: col.clone(), t0: world.time, rest: -1, fade: -1, drawn: false });
}
/** A floor torn out of its bay, w x d and lying as q has it: a slab, falling. */
let _slabs = 0, _plateIm = null, _plateGeo = null, _plateMat = null; const _PLATES = 420, _SLABS = 60, _plCol = new THREE.Color();
function _slabDrop(world, at, q, w, t, d, col, vx, vy, vz, spin = 0.6) {
  if (!_chunkWorld || !world.scene) return;
  if (_slabs >= _SLABS) { const old = _beams.find((e) => e.d && e.fade < 0 && e.rest >= 0) || _beams.find((e) => e.d); _beamGone(old); _beams.splice(_beams.indexOf(old), 1); }
  const s = () => vrand(-spin, spin), body = _chunkWorld.addBody({ x: at.x, y: Math.max(t, at.y), z: at.z, q: [q.x, q.y, q.z, q.w], boxes: [[0, 0, 0, Math.max(0.1, w * 0.44), Math.max(0.1, t / 2), Math.max(0.1, d * 0.44)]], density: 0.1, vel: [vx, vy, vz], spin: [s(), s() * 0.3, s()], ghost: 0.35, light: true });
  if (body) body.lump = [w * 0.88, t, d * 0.88];
  _slabs++;
  _beams.push({ body, x: at.x, y: at.y, z: at.z, q: [q.x, q.y, q.z, q.w], l: t, w, d, col: col.clone(), t0: world.time, rest: -1, fade: -1, drawn: false });
}
/** A floor slab, 1 x 1 x 1 about its middle, broken off all round. */
function _plateGeom() {
  const s = new THREE.Shape(), n = 26;
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), v = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(v)), r = (0.5 - 0.085 * ((k * 0.618 + (k % 3) * 0.31) % 1)) / m; if (k) s.lineTo(c * r, v * r); else s.moveTo(c * r, v * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateX(-Math.PI / 2);
  return g;
}
function _plateMesh(cap) {
  if (!_plateGeo) { _plateGeo = _plateGeom(); _plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }); }
  const im = new THREE.InstancedMesh(_plateGeo, _plateMat, cap);
  im.setColorAt(0, _barCol.set(0xffffff)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
  im.matrixAutoUpdate = false; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; im.userData.fallDamage = true;
  return im;
}
const _slabCol = (st, k) => _plCol.setRGB(0.36, 0.345, 0.32).lerp(st.color, 0.18).multiplyScalar(0.8 + 0.4 * ((k * 0.618) % 1));
/** The floors that show where the walls have gone: level, sagging, or hanging by one edge; as slabs each, by the frame's own account. */
const _plQ = new THREE.Quaternion(), _plQ2 = new THREE.Quaternion(), _plA = new THREE.Vector3(), _plP = new THREE.Vector3(), _plH = new THREE.Vector3(), _plF = [0, 0];
function _floorPose(st, i, e, out, q) {
  const F = st.steel, w = st.W / F.fx, d = st.D / F.fz, held = floorHold(F, i, _plF), l = Math.hypot(_plF[0], _plF[1]);
  _steelAt(st, i, out); out.y += ((e + 0.5) / F.floors - 0.5) * st.H / F.fy;
  q.setFromAxisAngle(_barUp, st.rot);
  if (l < 0.2) { out.y -= F.sag[i] * 0.5; return; }
  // (it swings about the edge that is still held)
  const hx = _plF[0] / l, hz = _plF[1] / l, half = 0.5 * (Math.abs(hx) * w + Math.abs(hz) * d), an = F.sag[i] * (held >= 2 ? 0.8 : 1.35);
  const wx = hx * st.c + hz * st.s, wz = -hx * st.s + hz * st.c;
  _plQ2.setFromAxisAngle(_plA.set(-wz, 0, wx), -an); q.premultiply(_plQ2);
  out.x += wx * half * (1 - Math.cos(an)); out.z += wz * half * (1 - Math.cos(an)); out.y -= Math.sin(an) * half;
}
function _steelPlates(world, st) {
  const F = st.steel; let im = st.plates, n = 0;
  const w = st.W / F.fx * 0.98, d = st.D / F.fz * 0.98;
  for (let i = 0; i < F.n; i++) {
    if (!F.bare[i] || !F.w[i] || !F.fl[i]) continue;
    if (!im) { if (!world.scene) return; im = st.plates = _plateMesh(_PLATES); world.scene.add(im); }
    for (let e = F.floors - F.fl[i]; e < F.floors && n < _PLATES; e++) { _floorPose(st, i, e, _plP, _plQ); im.setMatrixAt(n, _barM.compose(_plP, _plQ, _plH.set(w, 0.2, d))); im.setColorAt(n++, _slabCol(st, i * 3 + e)); }
  }
  if (im) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}
function _platesOff(st) { if (st.plates) { st.plates.removeFromParent(); st.plates.dispose(); st.plates = null; } }
/** What the floors of a frame have done since it was last asked: slabs fall, dust is blown out of the bays, and a floor that goes
 *  under what fell on it takes some of its walls with it. true: the walls have changed. */
function _steelFloors(world, st) {
  const F = st.steel, w = st.W / F.fx, d = st.D / F.fz, broke = []; let dust = 0;
  for (const e of F.events2.splice(0)) {
    const [gx, gy, gz] = F.at[e.i]; _steelAt(st, e.i, _plP);
    const ox = _plP.x - st.x, oz = _plP.z - st.z, ol = Math.hypot(ox, oz) || 1;
    if (e.type === 'floor') {
      _floorPose(st, e.i, F.floors - F.fl[e.i] - 1, _plP, _plQ);
      const edge = gx === 0 || gz === 0 || gx === F.fx - 1 || gz === F.fz - 1, out = edge ? vrand(1, 3.2) : 0;
      _slabDrop(world, _plP, _plQ, w * 0.9, 0.2, d * 0.9, _slabCol(st, e.i * 3), ox / ol * out, 0, oz / ol * out);
    }
    if (dust++ < 5) {
      const at = new THREE.Vector3(st.x + ox * 1.06, Math.max(0.6, _plP.y - (e.type === 'pancake' ? st.H / F.fy * 0.4 : 0)), st.z + oz * 1.06);
      _gritAt(world, at.x, at.y, at.z, Math.min(26, 8 + e.load * 5), Math.max(w, d) * 0.6, 6, [0.08, 0.34], st.color, 0.6, { x: ox / ol, z: oz / ol });
      world.spawnDustBurst?.(at, Math.max(w, d) * (e.type === 'floor' ? 0.5 : 0.75), e.type === 'floor' ? 2 : 4);
    }
    if (e.type === 'pancake') _stJets(world, st, (gy + 0.2) * st.H / F.fy, 2);
    if (e.type === 'pancake') { const l = F.cells[e.i].filter((q) => st.S.id[q] === 1); for (let k = 0; k < l.length; k++) if ((k * 0.618 + e.i * 0.37) % 1 < 0.45) broke.push(l[k]); }
  }
  if (!broke.length) return false;
  crushCells(st.S, broke); stripSteel(F); st.hitAt = null;
  _stSolve(world, st, [], false);
  st.pancake = (st.pancake || 0) + broke.length;
  return true;
}
// Steel that ties one piece of a wreck to the next: a bar between two cells of the building it was. Whatever piece each of them
// is in by now, there its end is; so it goes on holding however the pieces break up, until it is drawn out too far and tears.
const _straps = [], _STRAPS = 170, _strA = new THREE.Vector3(), _strB = new THREE.Vector3(), _strC = new THREE.Vector3();
function _strapEnd(st, f, out) {
  const id = st.F.id[f]; if (!id) return null;
  _stFineAt(st, f, out);
  if (id === 1) return st.stand[_stCoarse(st, f)] ? st : null;
  const rec = st.chunks.get(id); if (!rec || rec.dead || rec.fade >= 0) return null;
  out.applyMatrix4(_stDrawn(rec)); return rec;
}
/** Bars across every break there is between the pieces of st, up its columns; most: so many and no more. */
function _strap(st, most, now) {
  const Q = st.F, L = Q.nx * Q.nz, step = Math.max(1, Math.round(2.4 / Q.sx)), reach = Math.max(1, Math.round(0.9 / Q.sy)), spots = [];
  for (let z = 0; z < Q.nz; z += step) for (let x = 0; x < Q.nx; x += step) spots.push(x + Q.nx * z);
  for (let k = spots.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [spots[k], spots[j]] = [spots[j], spots[k]]; }
  let n = 0;
  for (const s of spots) for (let y = 0; y + 1 < Q.ny && n < most && _straps.length < _STRAPS; y++) {
    const f = s + L * y, a = Q.id[f], b = Q.id[f + L]; if (!a || !b || a === b) continue;
    let lo = f, hi = f + L; for (let k = 0; k < reach; k++) { if (lo - L >= 0 && Q.id[lo - L] === a) lo -= L; if (hi + L < Q.N && Q.id[hi + L] === b) hi += L; }
    _straps.push({ st, lo, hi, L0: (hi - lo) / L * Q.sy, w: st.concrete ? vrand(0.07, 0.11) : vrand(0.2, 0.34), t0: now, j: Math.random() * 6.28, col: new THREE.Color().setRGB(0.15, 0.1, 0.085).multiplyScalar(vrand(0.7, 1.25)) }); n++;
  }
  return n;
}
/** The straps as they are, into the beams' mesh from slot n; those drawn out too far tear, and what they were falls. */
function _strapsDraw(world, now, n) {
  const pairs = new Map(); let torn = 0;
  for (let k = _straps.length - 1; k >= 0; k--) {
    const s = _straps[k], a = _strapEnd(s.st, s.lo, _strA), b = a && _strapEnd(s.st, s.hi, _strB);
    if (!a || !b || now < s.t0) { _straps.splice(k, 1); continue; }
    if (a === b) continue;   // (both in one piece: it is inside its walls)
    const d = _strA.distanceTo(_strB);
    if (d > s.L0 * (s.st.concrete ? 1.35 : 1.7) + 0.9) {
      _straps.splice(k, 1);
      if (torn++ < 3 && !s.st.concrete) { const v = b.body || a.body; _strB.sub(_strA).multiplyScalar(Math.min(1, s.L0 * 1.3 / d)).add(_strA); _beamDrop(world, _strA, _strB, s.w, s.col, v ? v.vx * 0.6 : 0, v ? v.vy * 0.6 : 0, v ? v.vz * 0.6 : 0, 2.5); }
      continue;
    }
    // (they hold: two pieces with two bars between them are pinned to each other, for as long as those last)
    if (a.body && b.body && now - s.t0 < 4 && !(a.body.sleeping && b.body.sleeping)) { const key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id, p = pairs.get(key); if (p) p.n++; else pairs.set(key, { a, b, n: 1, x: (_strA.x + _strB.x) / 2, y: (_strA.y + _strB.y) / 2, z: (_strA.z + _strB.z) / 2 }); }
    if (n + 2 >= _ST_BARS) continue;
    if (_G) { _strA.y += a.g ? a.g[0] : a.gy || 0; _strB.y += b.g ? b.g[0] : b.gy || 0; } // (as its pieces are drawn: on the ground there is)
    const slack = Math.max(0, s.L0 * s.L0 - d * d), kink = Math.min(0.45 * s.L0, 0.5 * Math.sqrt(slack));
    if (kink < 0.1) n = _barPut(_beamIm, n, _strA, _strB, s.w, s.col);
    else { _strC.copy(_strA).add(_strB).multiplyScalar(0.5); _strC.x += Math.cos(s.j) * kink; _strC.z += Math.sin(s.j) * kink; const m = n; n = _barPut(_beamIm, n, _strA, _strC, s.w, s.col); if (n > m) { _strB.copy(_strapEnd(s.st, s.hi, _strB) ? _strB : _strC); n = _barPut(_beamIm, n, _strC, _strB, s.w, s.col); } }
  }
  for (const p of pairs.values()) if (p.n >= 2 && !_chunkWorld.linked(p.a.body, p.b.body) && !(p.a.tied > 2) && now - (p.a.tieT || -9) > 0.15) { p.a.tied = (p.a.tied || 0) + 1; p.a.tieT = now; _chunkWorld.link(p.a.body, p.b.body, p.x, p.y, p.z, p.a.st.concrete ? vrand(0.4, 0.9) : vrand(1, 2), p.a.st.concrete ? 2 : 5); }
  return n;
}
function _beamGone(e) { if (e.d && e.body) _slabs--; if (e.body && _chunkWorld) _chunkWorld.removeBody(e.body); e.body = null; }
function _beamsMove(world, now) {
  if (!_beams.length && !_straps.length) { if (_beamIm) _beamIm.count = 0; if (_plateIm) _plateIm.count = 0; return; }
  if (!_beamIm) world.scene.add(_beamIm = _barTake());
  if (!_plateIm) world.scene.add(_plateIm = _plateMesh(_SLABS + 20));
  let dirty = _beamLen !== _beams.length; _beamLen = _beams.length;
  if (_straps.length && _stRecs.some((r) => !r.dead && (r.fade >= 0 || r.body && !r.body.sleeping))) dirty = true;
  for (let k = _beams.length - 1; k >= 0; k--) {
    const e = _beams[k], b = e.body;
    if (b) {
      if (_G && e.y < 6) { const h = _lowAt(e.x, e.z) * Math.min(1, (6 - e.y) / 4); if (Math.abs(h - (e.low || 0)) > 0.01) { e.low = h; dirty = true; } }
      if (!b.sleeping || !e.drawn) { e.x = b.x; e.y = b.y; e.z = b.z; e.q[0] = b.q[0]; e.q[1] = b.q[1]; e.q[2] = b.q[2]; e.q[3] = b.q[3]; e.drawn = true; dirty = true; }
      e.rest = b.sleeping ? (e.rest < 0 ? now : e.rest) : -1;
      if (e.y < -20 || (world.isWater && e.y < 0.6 && world.isWater(e.x, e.z))) { _beamGone(e); e.fade = now; }
      else if ((e.rest >= 0 && now - e.rest > 40) || now - e.t0 > 75) { _beamGone(e); e.fade = now; }
    } else if (e.fade < 0) e.fade = now;
    if (e.fade >= 0) { dirty = true; if (now - e.fade > 1.5 || now < e.fade) { _beams.splice(k, 1); continue; } }
  }
  if (!dirty) return;
  let n = 0, m = 0;
  for (const e of _beams) {
    const u = e.fade < 0 ? 0 : (now - e.fade) / 1.5, low = e.low || 0;
    if (e.d) { _plateIm.setMatrixAt(m, _barM.compose(_barS.set(e.x, e.y + low - u * u * 2, e.z), _barQ.set(e.q[0], e.q[1], e.q[2], e.q[3]), _barC.set(e.w, e.l, e.d))); _plateIm.setColorAt(m++, e.col); continue; }
    _beamIm.setMatrixAt(n, _barM.compose(_barS.set(e.x, e.y + low - u * u * 2, e.z), _barQ.set(e.q[0], e.q[1], e.q[2], e.q[3]), _barC.set(e.w * 0.8, e.l, e.w)));
    _beamIm.setColorAt(n++, e.col);
  }
  n = _strapsDraw(world, now, n);
  _beamIm.count = n; _beamIm.instanceMatrix.needsUpdate = true; _beamIm.instanceColor.needsUpdate = true;
  _plateIm.count = m; _plateIm.instanceMatrix.needsUpdate = true; _plateIm.instanceColor.needsUpdate = true;
}
let _beamLen = 0;
function _beamsClear() { for (const e of _beams.splice(0)) _beamGone(e); _straps.length = 0; _slabs = 0; if (_beamIm) { _barGive(_beamIm); _beamIm = null; } if (_plateIm) { _plateIm.removeFromParent(); _plateIm.dispose(); _plateIm = null; } }

const _barCol2 = (F, i, a, b) => {
  const u = Math.min(1, F.give[i] / F.give0[F.kind[i]]), hot = Math.max(a < F.n ? F.heat[a] : 0, F.heat[b]), v = 0.85 + 0.3 * ((i * 0.618) % 1);
  if (F.concrete) { _barCol.setRGB(0.34 * v, 0.325 * v, 0.3 * v); if (hot > 0.05) _barCol.multiplyScalar(1 - 0.5 * Math.min(1, hot)); return _barCol; }
  // (mill steel under old primer; where it has bent the paint has cracked off)
  _barCol.setRGB((0.125 + 0.05 * u) * v, (0.07 + 0.055 * u) * v, (0.055 + 0.055 * u) * v);
  if (hot > 0.05) { _barCol.r += 1.7 * hot; _barCol.g += 0.45 * hot; }
  return _barCol;
};
/** The bars of st as they are now. cut: its frame has given way at that level: what is under it stays (st.left), the rest drops. */
function _steelBars(world, st, cut = 0) {
  const F = st.steel, n0 = F.n, thin = Math.min(1, st.sx / 2.6), W = F.concrete ? [0.62 * thin, 0.4 * thin, 0.09] : [0.42 * thin, 0.3 * thin, 0.15 * thin], keep = cut ? [] : null;
  if (!F.fate) { F.fate = new Uint8Array(F.m); F.tornT = new Float32Array(F.m); F.under = new Int32Array(F.n).fill(-1); for (let i = 0; i < F.m; i++) if (F.kind[i] === 0) F.under[F.b[i]] = i; }
  const lit = (a) => a >= n0 || F.bare[a] === 1, has = (a) => a >= n0 || F.w[a] > 0, lv = (a) => (a < n0 ? F.lv[a] : 0), stays = (a) => !cut || lv(a) < cut;
  const vel = (a) => (a < n0 ? [F.v[a * 3] * st.c + F.v[a * 3 + 2] * st.s, F.v[a * 3 + 1], -F.v[a * 3] * st.s + F.v[a * 3 + 2] * st.c] : [0, 0, 0]);
  const at = (a, out) => { _steelAt(st, a, out); if (a >= n0) out.y = 0; return out; };
  let im = st.bars, n = 0, dropped = 0;
  const ready = () => { if (!im && world.scene) { im = st.bars = _barTake(F.concrete); world.scene.add(im); } return !!im; };
  const put = (p, q, w, col, a, b) => { if (!ready()) return; if (keep) keep.push({ p: p.clone(), q: q.clone(), w, col: col.clone(), a, b }); n = _barPut(im, n, p, q, w, col); };
  const drop = (p, q, w, col, a) => { if (dropped++ > (cut ? 26 : 10)) return; const v = vel(a); _beamDrop(world, p, q, w, col, v[0] + vrand(-1, 1), v[1], v[2] + vrand(-1, 1), 1.4, F.concrete); };
  const mid = new THREE.Vector3(), end = new THREE.Vector3();
  for (let i = 0; i < F.m; i++) {
    const a = F.a[i], b = F.b[i], kind = F.kind[i], w = W[kind];
    if (!(kind === 2 ? a < n0 && lit(a) && lit(b) : a >= n0 ? lit(b) : lit(a) || lit(b))) { if (F.dead[i] && !F.fate[i]) F.fate[i] = 9; continue; }
    at(a, _barA); at(b, _barB);
    if (F.dead[i] || (cut && !(stays(a) && stays(b)))) {
      // (torn just now: what becomes of it. 1 a column's foot, 2 / 3 hangs from a / from b, 9 gone)
      if (!F.fate[i]) {
        const r = (i * 0.7548) % 1, ha = has(a) && stays(a), hb = has(b) && stays(b), col = _barCol2(F, i, a, b), l = Math.min(_barA.distanceTo(_barB), F.L0[i]);
        F.tornT[i] = F.t; end.copy(_barB).sub(_barA).normalize();
        if (kind === 0) { F.fate[i] = ha ? 1 : 9; mid.copy(_barA).addScaledVector(end, l * (ha ? 0.42 : 0.1)); drop(mid, end.multiplyScalar(l * 0.95).add(_barA), w, col, b); }
        else if (kind === 1 && r < 0.55 && (ha || hb)) F.fate[i] = ha && (!hb || r < 0.27) ? 2 : 3;
        else { F.fate[i] = 9; if (kind === 1 || r < 0.4) drop(_barA, end.multiplyScalar(l * 0.92).add(_barA), w, col, has(b) ? b : a); }
      }
      const f = F.fate[i]; if (f === 9) continue;
      const me = f === 3 ? b : a, p = f === 3 ? _barB : _barA, o = f === 3 ? _barA : _barB, col = _barCol2(F, i, a, b), l = Math.min(F.L0[i], 1.2 * p.distanceTo(o));
      end.copy(o).sub(p).normalize();
      if (f > 1) {
        // (it swings down from the joint that held, and hangs there)
        const t = Math.max(0, F.t - F.tornT[i]), droop = (0.95 + 0.4 * ((i * 0.37) % 1)) * (1 - Math.cos(Math.min(t, 6) * 4.2) * Math.exp(-t * 1.5)), h = Math.hypot(end.x, end.z) || 1e-3, an = Math.max(-1.5, Math.atan2(end.y, h) - droop);
        end.set(end.x / h * Math.cos(an), Math.sin(an), end.z / h * Math.cos(an));
      } else { const j = i * 2.399; end.x += Math.cos(j) * 0.22; end.z += Math.sin(j) * 0.22; end.normalize(); }
      end.multiplyScalar(l * (f > 1 ? 0.92 : 0.4)).add(p); if (end.y < 0.1) end.y = 0.1;
      if (!has(me) || !stays(me)) { F.fate[i] = 9; drop(p, end, w, col, me); continue; }   // (what it hung from has gone)
      put(p, end, w, col, me, -1);
      continue;
    }
    if (!has(a) || !has(b)) continue;
    const col = _barCol2(F, i, a, b), u = Math.min(1, F.give[i] / F.give0[F.kind[i]]), j = i * 2.399, px = Math.cos(j), pz = Math.sin(j);
    const d = _barA.distanceTo(_barB), slack = Math.max(0, F.L0[i] ** 2 - d * d), kink = Math.min(0.38 * F.L0[i], 0.5 * Math.sqrt(slack)) * (F.isBent[i] ? 1 : 0) + 0.06 * u * F.L0[i];
    if (kink < 0.08) put(_barA, _barB, w, col, a, b);
    else {
      mid.copy(_barA).add(_barB).multiplyScalar(0.5); if (kind === 0) { mid.x += px * kink; mid.z += pz * kink; } else { mid.y -= kink * 0.8; mid.x += px * kink * 0.4; mid.z += pz * kink * 0.4; }
      put(_barA, mid, w, col, a, b); put(mid, _barB, w, col, a, b);
    }
    // (the floors between two levels of the frame: lighter beams, carried by its columns)
    if (kind === 1 && a < n0 && !F.isBent[i]) {
      const ca = F.under[a], cb = F.under[b];
      if (ca >= 0 && cb >= 0 && !F.dead[ca] && !F.dead[cb] && !F.isBent[ca] && !F.isBent[cb] && lit(a) && lit(b)) {
        at(F.a[ca], mid); at(F.a[cb], end); const k = Math.min(3, Math.round(F.H / F.fy / 1.1));
        for (let e = 1; e < k; e++) put(_barS.clone().copy(_barA).lerp(mid, e / k), _barM && new THREE.Vector3().copy(_barB).lerp(end, e / k), w * 0.6, col, a, b);
      }
    }
  }
  if (keep) st.left = keep.length ? { F, list: keep, rev: -1, t: -1 } : null;
  if (im) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}
/** The bars left on the stump of st: those that reach what still stands by no more than two of them stay, the rest fall. hit: a blow
 *  there ({ x, y, z, r, dx, dz }) knocks out the ones it lands on. */
function _steelLeft(world, st, now, hit = null) {
  const L = st.left, S = st.S; if (!L) return;
  if (!hit && (S.rev === L.rev || (now - L.t < 0.12 && now >= L.t))) return;
  L.rev = S.rev; L.t = now;
  const F = L.F, far = new Uint8Array(F.all).fill(9), low = [];
  for (let i = 0; i < F.n; i++) if (F.cells[i].some((c) => S.id[c] === 1 && S.solid[c] && st.chip[c] < st.K3 * 0.85)) far[i] = 0;
  for (let i = F.n; i < F.all; i++) far[i] = 1;
  for (let r = 0; r < 2; r++) for (const e of L.list) if (e.b >= 0) { const m = Math.min(far[e.a], far[e.b]) + 1; if (m <= 2) { if (far[e.a] > m) far[e.a] = m; if (far[e.b] > m) far[e.b] = m; } }
  const list = L.list, was = list.length;
  L.list = list.filter((e) => {
    const held = far[e.a] <= 2 && (e.b < 0 || far[e.b] <= 2), x = (e.p.x + e.q.x) / 2, y = (e.p.y + e.q.y) / 2, z = (e.p.z + e.q.z) / 2;
    const struck = hit && Math.hypot(x - hit.x, y - hit.y, z - hit.z) < hit.r;
    if (held && !struck) return true;
    if (low.push(e) < 30) _beamDrop(world, e.p, e.q, e.w, e.col, struck ? hit.dx * vrand(4, 10) : vrand(-1, 1), struck ? vrand(1, 5) : 0, struck ? hit.dz * vrand(4, 10) : vrand(-1, 1), struck ? 4 : 1, F.concrete);
    return false;
  });
  if (L.list.length === was) return;
  let n = 0; const im = st.bars;
  if (im) { for (const e of L.list) n = _barPut(im, n, e.p, e.q, e.w, e.col); im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  if (!L.list.length) { st.left = null; if (im) { _barGive(im); st.bars = null; } }
}
/** How far (x, z) is from the way between two points of the street. */
function _wayDist(x, z, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, u = THREE.MathUtils.clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - x0 - dx * u, z - z0 - dz * u);
}
/** The small rubble lying in the street within r of the way (x0, z0) - (x, z) is trodden to dust. Returns how many pieces. */
function _treadRubble(x0, z0, x, z, r) {
  let n = 0;
  for (const pool of _rubblePools.values()) for (const set of pool.sets.values()) for (let i = 0; i < set.count; i++) {
    const a = i * 4; if (set.at[a + 1] < -900 || _wayDist(set.at[a], set.at[a + 2], x0, z0, x, z) > r) continue;
    for (const m of set.all) m.fill(0, i * 16, i * 16 + 16);
    set.at[a + 1] = -999; set.at[a + 3] = 0; pool.dirty = true; n++;
    if (!set.on) { set.on = true; _rubTouched.push(set); }
  }
  const im = _boxRubble && _boxRubble.im;
  if (im && im.parent) { const m = im.instanceMatrix.array; let k = 0; for (let i = 0; i < im.count; i++) if (m[i * 16 + 15] && m[i * 16 + 5] + m[i * 16] + m[i * 16 + 10] !== 0 && _wayDist(m[i * 16 + 12], m[i * 16 + 14], x0, z0, x, z) < r) { m.fill(0, i * 16, i * 16 + 15); k++; } if (k) { im.instanceMatrix.needsUpdate = true; n += k; } }
  return n + crushHero((px, pz) => _wayDist(px, pz, x0, z0, x, z) < r);
}
/** What of a lying piece is under the blow is crushed to dust; the rest of it breaks up (parts > 1) or stays as it is. */
function _stSmash(world, rec, hit) {
  const st = rec.st, F = st.F, cells = (F.chunks.get(rec.id) || []).slice(), b0 = rec.body, gone = [], rest = [], { x0, z0, x, z, r, top, dx, dz, foot } = hit;
  if (!cells.length) { _stKill(rec); return 0; }
  for (const f of cells) { const p = _stFineAt(st, f, _stP).applyMatrix4(rec.M); (p.y < top && _wayDist(p.x, p.z, x0, z0, x, z) < r * (0.86 + 0.28 * ((f * 0.618) % 1)) ? gone : rest).push(f); }
  if (!gone.length) return 0;
  const crumb = Math.max(4, st.K3 * (foot ? 0.8 : 1.6)), lump = gone.length / st.K3;
  crushOf(F, rec.id, gone);
  // (dust and splinters where it was, a few places of it)
  for (let k = 0, m = hit.fx > 0 ? Math.min(3, 1 + (lump / 8 | 0)) : 0; k < m; k++) {
    hit.fx--;
    const at = _stFineAt(st, gone[Math.floor((k + 0.5) * gone.length / m)], new THREE.Vector3()).applyMatrix4(rec.M); at.y = Math.max(0.4, at.y);
    _gritAt(world, at.x, at.y, at.z, Math.min(34, 10 + lump * 2), st.sx * 1.2, 8, [0.1, 0.45], st.color, 1, foot ? null : { x: dx, z: dz });
    world.spawnDustBurst?.(at.clone(), st.sx * (1 + Math.min(2.5, lump * 0.1)), 4);
    if (!foot) _stDebris(world, st, at, Math.min(5, 2 + (lump / 4 | 0)), dx, dz, 9, st.sx);
  }
  const left = rest.length / st.K3, parts = foot || left < 4 ? 1 : THREE.MathUtils.clamp(2 + Math.round(left / 14), 2, 6);
  const all = !rest.length ? [] : parts > 1 ? shardsOf(F, rest, parts) : groupsOf(F, rest, rest.length), groups = [];
  all.sort((p, q) => q.length - p.length || p[0] - q[0]);
  for (const q of all) if (q.length > crumb) groups.push(q); else crushOf(F, rec.id, q);
  if (!groups.length) { _stKill(rec); return lump; }
  const vel = b0 ? [b0.vx, b0.vy, b0.vz] : [0, 0, 0], made = splitChunk(F, rec.id, groups), push = foot ? 0 : 7;
  rec.spin0 = null; _stKill(rec, false);
  for (const q of made) {
    const w = push / Math.sqrt(1 + q.cells.length / st.K3 * 0.12), nr = _stSpawn(world, st, q.id, q.cells, rec, [vel[0] + dx * w, vel[1] + w * 0.35, vel[2] + dz * w], !foot);
    if (nr) { nr.landed = true; nr.gs = 1; nr.gen = Math.min(4, rec.gen + 1); nr.lastBreak = world.time; }
  }
  return lump;
}
/** A blow on what lies or still stands of buildings that are down: what is under it is crushed, the rest of what it hits breaks
 *  up. (Nothing struck them: a wall left standing stood for good, and a slab only came apart into slabs.) at (x, y, z), radius r;
 *  power: 1 a plain blow; (dx, dz): the way it goes; from: [x, z] where the arm came from; foot: a footstep, which treads flat
 *  what it comes down on and leaves the rest lying. Returns how many things it broke. */
export function strikeWreck(world, x, y, z, r, power, dx, dz, foot = false, from = null) {
  if (!_stNew(world) || !_chunkWorld) return 0;
  const now = world.time; let n = 0;
  for (const st of [..._structs]) {
    if (!st.down || st.fade >= 0 || !st.b.destroyed || now - st.downT < 0.8) continue;
    const lx = (x - st.x) * st.c - (z - st.z) * st.s, lz = (x - st.x) * st.s + (z - st.z) * st.c, ex = Math.max(0, Math.abs(lx) - st.W / 2), ez = Math.max(0, Math.abs(lz) - st.D / 2);
    if (Math.hypot(ex, ez) > r) continue;
    const S = st.S, px = THREE.MathUtils.clamp(lx, -st.W / 2, st.W / 2), pz = THREE.MathUtils.clamp(lz, -st.D / 2, st.D / 2), had = S.standing;
    if (st.left) _steelLeft(world, st, now, { x, y, z, r: r + 3, dx, dz });
    if (had > 0) {
      const at = new THREE.Vector3(st.x + px * st.c + pz * st.s, Math.min(y, Math.max(1, standingLevels(S) * st.sy)), st.z - px * st.s + pz * st.c), b = st.b;
      st.blowX = dx; st.blowZ = dz;
      const crushed = _stStrike(world, st, b.maxHp * 0.3 * power, at, { r: Math.min(8, r) });
      _seeded(b._rng || (b._rng = _rngFor(b)), () => _stSolve(world, st, crushed, false, 0.2));
      // (little enough of it: the rest comes loose, thrown the way the blow went)
      if (S.standing > 0 && (S.standing < Math.max(4, S.solidCount * 0.07) || standingLevels(S) <= 1)) {
        const cells = []; for (let i = 0; i < S.N; i++) if (S.solid[i] && S.id[i] === 1) cells.push(i);
        const loose = _stLoose(st, cells, 0);
        if (loose) for (const g of splitChunk(st.F, loose.id, _stCrumbs(world, st, shardsOf(st.F, loose.cells, 6), loose.id))) _stSpawn(world, st, g.id, g.cells, null, [dx * vrand(4, 9), vrand(2, 6), dz * vrand(4, 9)], true, 0.35);
        _stRefresh(world, st);
      }
      if (S.standing < had) n++;
    } else if (st.foot) {
      for (const im of st.foot) _stGive(im);
      st.foot = null; n++;
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; _stDebris(world, st, new THREE.Vector3(st.x + Math.cos(a) * st.W * 0.4, 1, st.z + Math.sin(a) * st.D * 0.4), 2, dx, dz, 7, st.sx); }
      world.spawnDustBurst?.(new THREE.Vector3(st.x, 0.5, st.z), Math.max(st.W, st.D) * 0.5, 6);
    }
  }
  const x0 = from ? from[0] : x, z0 = from ? from[1] : z, hit = { x0, z0, x, z, r, top: foot ? 9 : y + 7 + r * 0.4, dx, dz, foot, fx: 6 }, near = [];
  for (const rec of _stRecs) {
    if (rec.dead || rec.held || rec.fade >= 0 || !rec.body || now - rec.t0 < 0.25) continue;
    const b = rec.body, d = _wayDist(b.x, b.z, x0, z0, x, z) - rec.r * 1.5;
    if (d < r && b.y - rec.r * 1.5 < hit.top) near.push([d, rec]);
  }
  near.sort((p, q) => p[0] - q[0]);
  for (const [, rec] of near.slice(0, 40)) if (!rec.dead && rec.body && _stSmash(world, rec, hit) > 0) n++;
  n += _treadRubble(x0, z0, x, z, r);
  // (a foot comes down on a loose beam and presses it into the ground; a blow sends it flying)
  if (foot) { for (const e of _beams) if (e.body && e.y < 4 && Math.hypot(e.x - x, e.z - z) < r) { _beamGone(e); e.fade = now; } } else for (const e of _beams) if (e.body && Math.hypot(e.x - x, e.y - y, e.z - z) < r) _chunkWorld.setVelocity(e.body, dx * vrand(6, 14), vrand(3, 8), dz * vrand(6, 14));
  return n;
}
/** Cells of st have gone (struck: by a blow): solve it again, show what gave way, drop what came loose. */
function _stSolve(world, st, struck, failNow = false, blow = 0) {
  const S = st.S, F = st.F, b = st.b, mat = st.mat;
  // A real blow (blow: its share of the building's health) knocks what it crushed out of the wall in pieces: the
  // largest connected lumps of the fine cells that stood there, six at most, thrown out from the building and up,
  // turning; the rest is dust and flying rubble. They land in the street as what they are: a corner, a few floors of a bay.
  const flung = [];
  if (blow >= 0.05 && struck.length && !isMobile && world.noCrownSnap !== true) {
    const fine = [];
    for (const c2 of struck) { _stFineOf(st, c2, fine); const d = st.deco.get(c2); if (d) for (const e of d) _stFineOf(st, e, fine); }
    const groups = shardsOf(F, fine, Math.min(14, Math.ceil(fine.length / mat.flung)), Math.random).sort((p, q) => q.length - p.length || p[0] - q[0]);
    for (const g of groups.slice(0, st.K > 1 ? 6 : 2)) {
      if (g.length < (st.K > 1 ? 4 : 1)) break;
      if (_stChunks >= _ST_CHUNKS - 4 && !_stEvict(world, st.near.length + 1)) break;
      const id = allocId(F);
      if (!id) break;
      for (const f of g) F.id[f] = id;
      F.chunks.set(id, g); F.rev++;
      flung.push({ id, cells: g });
    }
  }
  // (a blow that broke no whole bay of it still knocks out what it chipped away: no blow lands and nothing comes off)
  const chips = st.chipped; st.chipped = null;
  if (chips && chips.length > 7 && (world.time - _chipAt > 0.15 || world.time < _chipAt) && blow >= 0.05 && !struck.length && st.steel && _stNew(world)) {
    for (const g of shardsOf(F, chips, Math.min(9, Math.ceil(chips.length / mat.flung)), Math.random).sort((p, q) => q.length - p.length || p[0] - q[0]).slice(0, 6)) {
      if (g.length < 4 || (_stChunks >= _ST_CHUNKS - 4 && !_stEvict(world, st.near.length + 1))) break;
      const id = allocId(F); if (!id) break;
      for (const f of g) F.id[f] = id;
      F.chunks.set(id, g); F.rev++; flung.push({ id, cells: g });
    }
    if (flung.length) {
      _chipAt = world.time;
      const at = _stFineAt(st, flung[0].cells[0], new THREE.Vector3()), ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1;
      _gritAt(world, at.x, at.y, at.z, 22, st.sx * 0.6, 7, [0.1, 0.35], st.color, 0, { x: ox / ol, z: oz / ol });
      world.spawnDustBurst?.(at.clone(), st.sx * 0.8 * mat.dust, 3); _stGlass(world, st, at, ox / ol, oz / ol, 4);
      _stDebris(world, st, at.clone(), 2, ox / ol, oz / ol, 9, st.sx * 0.5);
    }
  }
  // (a tower's steel carries what its concrete no longer does: nothing comes loose until that has gone, _steelTick. Else
  // what cannot hold gives way a few rounds a frame, faster and faster, _stWork: one floor is seen to bring down the next)
  const rounds = !_stNew(world) || st.low || !chunkPhysicsReady() ? Infinity : st.rounds || 5;
  const r = st.steel && !failNow ? _steelTake(st) : failNow && !S.failing ? fail(S, rounds) : settle(S, rounds);
  if (r.more) { if (!st.work) st.work = { t: world.time, acc: 0, by: world.asNow ? world.asNow() : null }; } else st.work = null;
  const quiet = world.time - st.dustT < 0.12 && world.time >= st.dustT;
  if (struck.length && !quiet) {
    // The blow: the wall bursts where it landed
    st.dustT = world.time;
    const at = _stV.set(0, 0, 0);
    for (const i of struck) at.add(_stCellAt(st, i, _stP));
    at.multiplyScalar(1 / struck.length);
    const ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1, n = struck.length;
    _gritAt(world, at.x, at.y, at.z, Math.min(40, 8 + n * 4), st.sx * 0.8, 7, [0.1, 0.4], st.color, 0, { x: ox / ol, z: oz / ol });
    world.spawnDustBurst?.(at.clone(), st.sx * (0.8 + 0.15 * Math.min(8, n)) * mat.dust, Math.min(7, Math.round((2 + n) * mat.dust)));
    _stGlass(world, st, at, ox / ol, oz / ol, Math.min(7, 3 + n));
    _stSpill(world, st, at, 10 + Math.min(34, n * 7), { x: ox / ol, z: oz / ol });
    if (!st.down && world.scene) woundAt(world.time, at.x, at.y, at.z, ox / ol, oz / ol, st.sx * (0.8 + 0.12 * Math.min(8, n)), st.color, !!st.inner);
    _stDebris(world, st, at.clone(), Math.min(isMobile ? 2 : 9, 2 + n), ox / ol, oz / ol, 10, st.sx * 0.6);
    if (Math.random() < 0.12 * Math.min(3, n)) st.lit = true, _addFire(world, at.x, Math.max(0.5, at.y - st.sy * 0.4), at.z, THREE.MathUtils.clamp(st.sx * 0.5, 1.0, 2.6), rand(8, 14), st);
  }
  if (r.crushed.length) _stGave(world, st, r.crushed);
  for (const ch of flung) {
    // (out from the building's middle where it came out of the wall, a little along it, and up)
    const p = _stFineAt(st, ch.cells[0], _stP), ox = p.x - st.x, oz = p.z - st.z, ol = Math.hypot(ox, oz) || 1, sp = vrand(6, 11), side = vrand(-3, 3);
    _stSpawn(world, st, ch.id, ch.cells, null, [ox / ol * sp - oz / ol * side, vrand(3, 8), oz / ol * sp + ox / ol * side], true, 0.7);
  }
  _stFires(world, st);
  const engine = _chunkWorld ? _chunkWorld.engine === 'rapier' : chunkPhysicsReady() && !isMobile;
  for (const ch of r.chunks) {
    const info = massOf(S, ch.cells), span = Math.round((info.max[1] - info.min[1]) / st.sy), big = ch.cells.length;
    // A piece of a steel frame that comes loose beside what still stands may hang there a moment, by what has not
    // torn yet, and swing, before it drops
    const anchor = engine && mat.hang > 0 && big <= 10 && !failNow && Math.random() < mat.hang ? _stAnchor(st, ch.cells) : null;
    const piece = _stLoose(st, ch.cells, ch.id);
    if (!piece) continue;
    if (engine && S.type === 'frame' && span >= 8 && big >= 24 && _stChunks + 3 < _ST_CHUNKS) {
      // The top of a tower, come loose in one: it does not go over as a stick. It is two or three lengths pinned end
      // to end, so it folds where it is weakest as it falls, and breaks its back on what it lands across
      const parts = span >= 14 ? 4 : span >= 11 ? 3 : 2, L2 = F.nx * F.nz, y0 = info.min[1] / F.sy, per = (info.max[1] - info.min[1]) / F.sy / parts, groups = Array.from({ length: parts }, () => []);
      // (not on a level: each bay breaks at a height of its own)
      const lift = Array.from({ length: (F.nx + 2) * (F.nz + 2) }, () => vrand(-0.75, 0.75) * st.K);
      for (const f of piece.cells) { const bay = ((f % F.nx) >> 1) + F.nx * ((((f / F.nx) | 0) % F.nz) >> 1); groups[Math.min(parts - 1, Math.max(0, Math.floor((((f / L2) | 0) - y0 + lift[bay]) / per)))].push(f); }
      const recs = splitChunk(F, piece.id, groups.filter((g) => g.length)).map((g) => _stSpawn(world, st, g.id, g.cells, null, null));
      for (let k = 0; k + 1 < recs.length; k++) {
        const a = recs[k], z = recs[k + 1];
        if (!a || !z || !a.body || !z.body) continue;
        _chunkWorld.link(a.body, z.body, (a.body.x + z.body.x) / 2, (a.body.y + z.body.y) / 2, (a.body.z + z.body.z) / 2, vrand(2.2, 3.4) / Math.sqrt(st.gs));
      }
      continue;
    }
    const rec = _stSpawn(world, st, piece.id, piece.cells, null, null, false, anchor ? 0.5 : 0);
    if (rec && anchor && rec.body) { if (st.sagM && st.sagK > 0.02) anchor.applyMatrix4(st.sagM); _chunkWorld.hang(rec.body, anchor.x, anchor.y, anchor.z, vrand(0.7, 1.9)); }
  }
  _stRefresh(world, st);
  st.stress = stressOf(S);
  return r;
}
/** The building's health follows its structure: what has come away of it is lost, and with too little of it left
 *  standing it is down. */
function _stHealth(st) {
  const b = st.b, left = integrity(st.S);
  if (b.destroyed) return;
  b.hp = Math.min(b.hp, b.maxHp * (0.08 + 0.92 * left));
  if (st.steel) { if (left < 0.25) b.hp = Math.min(b.hp, 0); return; }   // (it is down when its frame goes: _steelTick)
  if (left < _ST_DOWN || standingLevels(st.S) * st.sy < 0.3 * st.H) b.hp = Math.min(b.hp, 0);
}
/** b, which has a structure, is destroyed: what is left of it gives up, and stands as a ruin where it does. */
function _stCollapse(world, b, st) {
  if (st.steel) _steelLet(world, st);
  if (st.low && !st.S.failing) {
    // A low building has no structure worth solving: the blow that fells it kicks it apart. All of it comes loose,
    // in a handful of pieces, thrown the way the blow went and up, turning: a toy house off a table.
    const S = st.S, cells = [];
    S.failing = true;
    for (let i = 0; i < S.N; i++) if (S.solid[i] && S.id[i] === 1) cells.push(i);
    const loose = cells.length ? _stLoose(st, cells, 0) : null;
    if (loose) {
      const groups = isMobile ? groupsOf(st.F, loose.cells, Math.max(1, Math.ceil(loose.cells.length / 2))) : _stCrumbs(world, st, shardsOf(st.F, loose.cells, st.mat.parts ? 13 : 9), loose.id);
      groups.sort((p, q) => q.length - p.length || p[0] - q[0]);
      let bx = st.blowX, bz = st.blowZ;
      if (!bx && !bz) { const a = vrand(0, Math.PI * 2); bx = Math.cos(a); bz = Math.sin(a); }
      for (const g of splitChunk(st.F, loose.id, groups)) {
        const sp = vrand(4, 9), side = vrand(-3.5, 3.5);
        _stSpawn(world, st, g.id, g.cells, null, [bx * sp - bz * side, vrand(4, 9), bz * sp + bx * side], true, 0.35);
      }
      const at = new THREE.Vector3(st.x, Math.min(2, st.H * 0.5), st.z);
      world.spawnDustBurst?.(at.clone(), Math.max(st.W, st.D) * 0.6 + 1, 4);
      _gritAt(world, at.x, at.y, at.z, 24, Math.max(st.W, st.D) * 0.4, 7, [0.1, 0.4], st.color, 2, { x: bx, z: bz });
      _stDebris(world, st, at.clone(), isMobile ? 2 : 6, bx, bz, 9, Math.max(st.W, st.D) * 0.3);
    }
    _stRefresh(world, st);
  } else if (!st.S.failing) _stSolve(world, st, [], true);
  if (!st.low && (isMobile || !chunkPhysicsReady())) {
    // Without rigid bodies nothing that falls brings down what it lands on: so what still stands above its foot
    // is let go too, in a few bands, and the building comes down as its pieces all the same
    const S = st.S, L = S.nx * S.nz, cells = [];
    for (let i = L; i < S.N; i++) if (S.solid[i] && S.id[i] === 1) cells.push(i);
    const loose = cells.length ? _stLoose(st, cells, 0) : null;
    if (loose) {
      const groups = groupsOf(st.F, loose.cells, Math.max(2, Math.ceil(loose.cells.length / (isMobile ? 3 : 6))));
      groups.sort((p, q) => q.length - p.length || p[0] - q[0]);
      for (const g of splitChunk(st.F, loose.id, groups)) _stSpawn(world, st, g.id, g.cells, null, null);
      _stRefresh(world, st);
    }
  }
  st.down = true; st.downT = world.time; _stFires(world, st);
  if (st.mats) for (const m of st.mats.values()) m.U.uCarveMin.at[0].setScalar(st.downT);
  ruinDown(world.time, st.x, st.z, Math.hypot(st.W, st.D) * 0.5, st.H, !!st.inner);
  _stFoot(world, st);
  if (world.scene && !(world.isWater && world.isWater(st.x, st.z))) {
    // (its dust and its burn, the shape of its lot)
    const m = Math.min(6, 1 + st.H * 0.25);
    addGroundStain(world.scene, st.x, st.z, st.W * 1.6 + m, st.D * 1.6 + m, st.rot, st.color);
    _makeScorches(world.scene);
    if (_scorch.free.length) {
      st.scorch = _scorch.free.pop();
      _scorch.im.visible = true;
      _scorch.im.setMatrixAt(st.scorch, _fM.makeTranslation(st.x, 0.07 + st.scorch * 0.002, st.z).multiply(_fM2.makeRotationY(st.rot)).multiply(_fM2.makeScale(st.W * 0.75 + 1, 1, st.D * 0.75 + 1)));
      _scorch.im.instanceMatrix.needsUpdate = true;
    }
  }
  return { struct: true, st, ruin: false, squash: false, flat: 0.1, T: (2.2 + st.size * 1.6) / Math.sqrt(st.gs), obj: null, size: st.size };
}

/** Cells of st (id, loose in the structure) become a piece: a rigid body, and copies of the building's meshes that
 *  draw those cells with its transform. from: the piece they broke out of (they start where it is, as it moves).
 *  dress: its meshes now, whatever the frame has cost: nothing else draws it. */
function _stSpawn(world, st, id, cells, from, kick, tumble = false, ghost = 0, dress = false) {
  const F = st.F, n = cells.length, per = st.near.length + (st.inner ? 1 : 0), mass = n / st.K3;
  if (!n) { freeChunk(F, id); return null; }
  if ((_stChunks >= _stCap() || _stMeshes + _stOwes + per > _ST_MESHES) && !_stEvict(world, per)) { _stPulverise(world, st, id, cells, from ? from.M : null); return null; }
  const m = massOf(F, cells), gx = m.x - st.W / 2, gz = m.z - st.D / 2;
  const h = st.rot / 2;
  _stP.set(st.x + gx * st.c + gz * st.s, m.y, st.z - gx * st.s + gz * st.c);
  _stQ.set(0, Math.sin(h), 0, Math.cos(h));
  // (n: its fine cells; mass: in cells of the structure, as the energies are)
  const rec = { st, id, cells, n, mass, body: null, meshes: [], cores: null, inv0: new THREE.Matrix4().compose(_stP, _stQ, _stOne).invert(), M: new THREE.Matrix4(),
    t0: world.time, hits: 0, landed: false, dustT: from ? from.dustT : -1, restT: -1, fade: -1, dead: false, still: false, wasMoving: true, gen: from ? from.gen + 1 : 0, gs: from ? from.gs ?? st.gs : kick ? Math.max(0.7, st.gs) : st.gs, lastBreak: world.time, r: Math.cbrt(mass) * Math.max(st.sx, st.sz) * 0.62 + 0.6 };
  let vx = 0, vy = 0, vz = 0, spin = null;
  if (from) {
    // (where the piece it came out of has carried it, and as that was moving)
    _stP.applyMatrix4(from.M);
    _stQ.premultiply(_fQ.setFromRotationMatrix(from.M));
    rec.M.copy(from.M); if (from.g) rec.g = from.g.slice();
    if (kick) { vx = kick[0]; vy = kick[1]; vz = kick[2]; }
    if (tumble) spin = [vrand(-1.5, 1.5), vrand(-1, 1), vrand(-1.5, 1.5)];
    else if (from.spin0) spin = from.spin0;
  } else if (kick) {
    vx = kick[0]; vy = kick[1]; vz = kick[2];
    if (tumble) spin = [vrand(-2.2, 2.2), vrand(-1.2, 1.2), vrand(-2.2, 2.2)];
  } else if (st.sagM && st.sagK > 0.02) {
    _stP.applyMatrix4(st.sagM);
    _stQ.premultiply(_fQ.setFromRotationMatrix(st.sagM));
    rec.M.copy(st.sagM);
  } else {
    const ox = _stP.x - st.x, oz = _stP.z - st.z, ol = Math.hypot(ox, oz);
    if (mass >= 12 && m.max[1] - m.min[1] > 2.5 * st.sy && ol <= 0.2 * Math.min(st.W, st.D) && (st.blowX || st.blowZ)) {
      // (a good part of the building, come loose over a break: it leans the way it was hit from, and goes over that way)
      const w = vrand(0.1, 0.22);
      spin = [-st.blowZ * w, 0, st.blowX * w];
      vx = -st.blowX * 0.8; vz = -st.blowZ * 0.8;
    } else {
      // (out from the middle of the building if it came out of a wall, and on the way the blow went)
      if (ol > 0.2 * Math.min(st.W, st.D)) { vx = ox / ol * 1.8; vz = oz / ol * 1.8; }
      vx += st.blowX * 1.4; vz += st.blowZ * 1.4;
    }
  }
  const boxes = bodyBoxesOf(F, id, cells).map(([x0, y0, z0, x1, y1, z1]) => [(x0 + x1) / 2 * F.sx - m.x, (y0 + y1) / 2 * F.sy - m.y, (z0 + z1) / 2 * F.sz - m.z,
    Math.max(0.1, (x1 - x0) * F.sx / 2 - 0.1), Math.max(0.1, (y1 - y0) * F.sy / 2 - 0.1), Math.max(0.1, (z1 - z0) * F.sz / 2 - 0.1)]);
  _stWorld(world, st);
  rec.body = _chunkWorld.addBody({ x: _stP.x, y: _stP.y, z: _stP.z, q: [_stQ.x, _stQ.y, _stQ.z, _stQ.w], boxes, density: 1 / (st.sx * st.sy * st.sz), vel: [vx, vy, vz], spin, tag: rec, ghost, apart: from && !from.landed && !from.held ? 0.25 : 0, light: mass < 0.7, gs: rec.gs });
  st.chunks.set(id, rec);
  _stRecs.push(rec);
  _stChunks++;
  if (!dress && _stSpent(world) > _ST_DRESS_MS) { rec.owed = per; st.owed = (st.owed || 0) + 1; _stOwes += per; _stBare.push(rec); } else _stDress(world, rec);
  return rec;
}
// Pieces that are bodies already and have no meshes of their own yet, oldest first; and how many meshes that will be, for the budgets
// (rec.worn: old ones it wears until then, which are in _stMeshes and make way for them: counted once)
const _stBare = [];
let _stOwes = 0;
function _stOweNot(rec) { if (!rec.owed) return; _stOwes -= rec.owed - (rec.worn || 0); rec.owed = rec.worn = 0; rec.st.owed--; }
function _stDressDue(world) {
  // (first those that nothing draws but the wall, which wears the old mask; then those that wear old meshes)
  if (_stBare.length > 1) _stBare.sort((p, q) => (p.meshes.length ? 1 : 0) - (q.meshes.length ? 1 : 0));
  for (let n = 0; _stBare.length && (!n || _stSpent(world) < _ST_BUSY_MS);) { const rec = _stBare.shift(); if (rec.owed && !rec.dead) { _stDress(world, rec); n++; } }
}
/** The meshes of a piece. */
function _stDress(world, rec) {
  const st = rec.st, id = rec.id, mass = rec.mass, glow = rec.dustT >= 0 ? LANDED + rec.dustT : 0.8;
  _stOweNot(rec);
  const D = _stDrawn(rec);
  // (what it wore until now: the piece it broke out of, _stBreak)
  for (const im of rec.meshes.splice(0)) _stGive(im);
  // (it draws the part of the model its cells are in, not all of it: _stSubset)
  const coarse = _stCoarseSet(st, st.F.chunks.get(id) || rec.cells);
  st.near.forEach((sl, k) => {
    const sub = _stSubset(st, k, coarse);
    if (sub && !sub.geo.drawRange.count) { _vaoCopies.delete(sub.geo); return; } // (nothing of this mesh is in it: it was a draw all the same)
    const im = _stPiece(st, sl, id);
    if (sub) { im.geometry = sub.geo; im.userData.sub = sub; _stTag(sub.geo, id, glow); }
    im.frustumCulled = false;
    im.matrix.copy(D); im.matrixWorld.copy(D);
    world.scene.add(im);
    if (mass < 0.9) im.castShadow = false; // (its shadow is lost in the heap's)
    rec.meshes.push(im);
  });
  if (st.inner) {
    const im = _stInner(st, id), sub = _stInnerSubset(st, coarse);
    if (sub) { im.geometry = sub.geo; im.userData.sub = sub; _stTag(sub.geo, id, glow); rec.late = sub.late; }
    im.frustumCulled = false; im.userData.stRooms = true;
    im.matrix.copy(D); im.matrixWorld.copy(D);
    world.scene.add(im);
    rec.meshes.push(im);
  }
}
/** A piece is done with: its body and meshes go; freeCells: so do its cells (else something else has them now). */
function _stKill(rec, freeCells = true) {
  if (rec.dead) return;
  rec.dead = true;
  if (rec.body && _chunkWorld) _chunkWorld.removeBody(rec.body);
  rec.body = null;
  _stOweNot(rec);
  for (const im of rec.meshes) _stGive(im);
  rec.meshes.length = 0;
  if (rec.st.chunks.get(rec.id) === rec) rec.st.chunks.delete(rec.id);
  if (rec.fade < 0) _stChunks--;
  if (freeCells) freeChunk(rec.st.F, rec.id);
}
/** Room for one more piece: the one that has lain still longest starts to sink away. false: none lies still. */
function _stEvict(world, per) {
  let pick = null;
  for (const r of _stRecs) if (!r.dead && r.fade < 0 && r.restT >= 0 && (!pick || r.restT < pick.restT)) pick = r;
  if (!pick) return false;
  pick.fade = world.time;
  if (pick.body && _chunkWorld) { _chunkWorld.removeBody(pick.body); pick.body = null; }
  _stChunks--;
  return _stMeshes + _stOwes + per <= _ST_MESHES + 24;   // (its meshes go when it has sunk: a little over for that long)
}
/** Cells that go to dust and flying rubble instead of a piece (no room for one, or too small to be one). */
function _stPulverise(world, st, id, cells, M) {
  const n = Math.min(cells.length, isMobile ? 2 : 4);
  for (let k = 0; k < n; k++) {
    const at = _stFineAt(st, cells[Math.floor(k * cells.length / n)], _stP);
    if (M) at.applyMatrix4(M);
    const ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1;
    _shed(world, st.b, at.clone(), isMobile ? 1 : 2, ox / ol, oz / ol, [0.6, Math.min(2.4, st.sx * 0.7)], 6, st.sx * 0.4);
    if (k === 0) { _gritAt(world, at.x, at.y, at.z, 12, st.sx * 0.6, 5, [0.1, 0.4], st.color, 1); world.spawnDustBurst?.(at.clone(), st.sx * 0.9, 2); if (at.y < st.sy * 2) _stRubble(world, st, at.x, at.z, st.sx * 0.8); }
  }
  freeChunk(st.F, id);
}

/** A piece has hit something hard (chunkPhysics step). The blow has energy (what it took out of the piece's
 *  motion), and it is spent in order: on what the piece landed on (a building's structure: its cells are crushed,
 *  _stRam; a building without one: it is struck), then on the piece itself, whose cells at the blow are crushed
 *  (_stBreak). What is left carries it on: so the top of a tower that has come loose goes down through the floors
 *  under it, and is itself crushed from below as it lands, floor by floor, until the energy is gone. */
function _stHit(world, h, now) {
  const rec = h.body.tag;
  if (!rec) { if (h.body.lump && h.tag === 'ground' && h.pvy < -5) lumpFalls(world, h.x, h.z, h.body.lump, h.body.q, _hitV.set(h.pvx, h.pvy, h.pvz), undefined, _whose(h.x, h.z)); return; } // (a loose slab or beam: the same concrete and steel in all of them)
  if (rec.dead || rec.fade >= 0) return;
  // (the walls round the lifts take what comes down round them; a blow, or what comes later, breaks them)
  if (rec.lift && world.time - rec.t0 < 5 && world.time >= rec.t0) return;
  const st = rec.st, n = Math.max(1, (st.F.chunks.get(rec.id) || rec.cells).length) / st.K3;   // (its mass, in cells of the structure)
  // (in the measure of full gravity: a tower's pieces fall slower (rec.gs), and must break and crush as much for the same drop)
  const gs = rec.gs, before = 0.5 * h.body.mass * h.speed * h.speed / gs, E = Math.min(before, h.energy / gs), spec = E / n;
  // (down in the street or the heap there, it weighs what everything else does: at a tower's slow pace a heap went on
  // shifting and breaking up long after it lay there. What still stands up and has to topple keeps that pace)
  if (rec.gs !== 1 && rec.body && rec.body.y < 8) { rec.gs = 1; _chunkWorld.settleDown(rec.body); }
  if (!(E > 0)) return;
  rec.hits++;
  // (a hard knock: whatever it hung by, or was pinned to, lets go)
  if (spec > 18 && rec.body && _chunkWorld.held(rec.body) && world.time - rec.t0 > 0.35) _chunkWorld.release(rec.body);
  const target = h.tag && h.tag.b ? h.tag : null;
  if (h.tag === 'ground' && (world.isWater?.(h.x, h.z) || world.cut?.(h.x, h.z))) {
    // In the river, the lake, the bay: a splash, and it goes down (down a cutting too, but for the splash)
    if (world.isWater?.(h.x, h.z)) world.onChunkSplash?.(h.x, h.z, rec.r);
    if (st.down && rec.mass >= 0.12 * st.S.solidCount) st.landedBig = true;
    rec.fade = now;
    if (rec.body && _chunkWorld) { _chunkWorld.removeBody(rec.body); rec.body = null; }
    _stChunks--;
    return;
  }
  if (h.tag === 'ground') {
    if (!rec.pit && n >= 6) _stPit(world, rec);
    if (_stWeighs(world, rec, h, E, rec)) rec.dent = true;
    if (!rec.landed) {
      rec.landed = true;
      _stDusty(rec, now);
      // (what it landed on in the street is the game's to crush)
      if (world.noCrownSnap !== true) world.onBlockLanded?.(st.b, h.x, h.z, rec.r, Math.min(3, rec.r * 0.5));
      if (st.down && rec.mass >= 0.12 * st.S.solidCount) st.landedBig = true;
      // (a good part of a tower, down on its side: it went over)
      if (!(st.styled & 2) && !st.low && rec.mass >= 0.2 * st.S.solidCount && st.H >= 20 && h.body && Math.abs(1 - 2 * (h.body.q[0] * h.body.q[0] + h.body.q[2] * h.body.q[2])) < 0.5) { st.styled |= 2; world.onStructStyle?.('timber', st.b, rec.mass); }
    }
    if (spec > 6) {
      const big = Math.min(1, E / 60000);
      if (now - _stDustT > 0.05 || now < _stDustT) {
        _stDustT = now;
        world.spawnDustBurst?.(_stP.set(h.x, 0, h.z).clone(), rec.r * 1.1 + 1, Math.min(7, 2 + Math.round(rec.r)));
        _gritAt(world, h.x, 0.8, h.z, Math.min(30, Math.round(6 + n)), rec.r * 0.7, 6, [0.1, 0.45], st.color, n > 6 ? 1 : 0);
      }
      if (spec > 14 && n >= 2) _stSpill(world, st, _stP.set(h.x, 1.2, h.z), Math.min(22, 6 + Math.round(n)), null);
      if (n >= 6) {
        world.tremble?.(0.12 + big * 1.1, 0.2 + big * 0.4);
        world.onChunkLanded?.(st.b, h.x, h.z, big);
        if (big > 0.3) _stWave(world, h.x, h.z, rec.r, rec.r + 10 + 22 * big, 1.2 + big, st.color);
        if (!(world.isWater && world.isWater(h.x, h.z))) { addGroundDust(st.world.scene, h.x, h.z, rec.r * 1.6 + 2, st.color); if (big > 0.25 && !(_G && (rec.pit || rec.dent))) addGroundCracks(st.world.scene, h.x, h.z, rec.r + 2); }
      }
    }
  }
  // (on one that lies there already: most of the blow goes on through that one into the street under it)
  else if (_G && spec > 8 && h.other && h.other.tag && h.other.tag.st && h.other.tag.landed && h.other.y < h.other.tag.r + 1.5 && h.pvy < -4) _stWeighs(world, rec, h, E * 0.7, h.other.tag);
  let spent = 0;
  if (target && rec.hits <= 200) {
    const T0 = target.b._st, T = T0 && T0.fade < 0 ? T0 : null;
    if (T && spec > 6) spent += _stRam(world, rec, T, h, E * 0.55);
    else if (!target.b.destroyed && spec > 10 && st.rams < 8 && world.noCrownSnap !== true) {
      // A building beside it: struck where the piece landed on it (and from then on it may have a structure of its own)
      st.rams++;
      const amount = Math.min(target.b.maxHp * 0.7, E * _ST_K_HIT);
      const later = _stLater.length;
      if (amount > 1) { _crushNow = true; try { target.b.damage(amount * toughnessOf(target.b), _stP.set(h.x, h.y, h.z).clone(), world, { r: THREE.MathUtils.clamp(rec.r, 2, 6) }); } finally { _crushNow = false; } }
      if (target.b.destroyed && target.b.h >= _SQUASH_H) world.onStructStyle?.('domino', st.b, target.b);
      else if (_stLater.length > later && _stLater[later].whole && _stLater[later].b === target.b) _stLater[later].from = st.b;   // (it says so when it comes down)
    }
  }
  if (rec.dead) return;
  // (a knock, not a blow, does nothing to a piece: or a heap would grind itself away, every small piece in it losing
  // a cell and being made again at each shiver. Nor is a piece made again more than a few times a second.)
  if (spec <= 5 && !spent) return;
  const at = h.at ?? now;   // (when it landed, which is not when there was time for it: _stTake)
  if (at - rec.t0 < 0.12 && at >= rec.t0) return;
  if (rec.hits > 90 && spec < 60 * (1 + rec.hits / 200)) return; // (nor one that has been shaking there for a while)
  _stBreak(world, rec, h, E, spent, before, spec, now);
}
const _NO_TURN = [0, 0, 0, 1], _HERO_V = new THREE.Vector3(0, -18, 0), _hitV = new THREE.Vector3(), _soleM = new THREE.Matrix4(), _sole = { x: 0, z: 0, hw: 1, hd: 1, c: 1, s: 0, vx: 0, vz: 0, e: 0, low: 0 }, _soleP = new Float32Array(400);
const _onLot = (st, x, z) => { const l = _stLocal(st, x, 0, z, _stL); if (!(l[0] > -1.5 && l[0] < st.W + 1.5 && l[2] > -1.5 && l[2] < st.D + 1.5)) return false; const on = planDist(st.plan); return !on || on(l[0] - st.W / 2, l[2] - st.D / 2) < 1.5; };
/** The patch of street a piece stands on as its body lies now: its lowest cells, in the narrowest box they fit: out { x, z, hw, hd, c, s, low }. */
function _stSole(rec, out) {
  const st = rec.st, F = st.F, b = rec.body, cells = F.chunks.get(rec.id) || rec.cells, P = _soleP;
  if (!b || !cells.length) return null;
  _soleM.compose(_stP.set(b.x, b.y, b.z), _stQ.set(b.q[0], b.q[1], b.q[2], b.q[3]), _stOne).multiply(rec.inv0);
  const step = Math.max(1, Math.ceil(cells.length / 130)), size = Math.max(F.sx, F.sz);
  let n = 0, lo = Infinity;
  for (let q = 0; q < cells.length && n < 399; q += step) { const p = _stFineAt(st, cells[q], _stP).applyMatrix4(_soleM); P[n++] = p.x; P[n++] = p.z; P[n++] = p.y; if (p.y < lo) lo = p.y; }
  let m = 0; for (let q = 0; q < n; q += 3) if (P[q + 2] < lo + size * 0.55 + 0.25) { P[m++] = P[q]; P[m++] = P[q + 1]; }
  let best = Infinity;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 16, c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let q = 0; q < m; q += 2) { const u = P[q] * c - P[q + 1] * s, v = P[q] * s + P[q + 1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const hw = (u1 - u0) / 2 + F.sx * 0.42, hd = (v1 - v0) / 2 + F.sz * 0.42; if (hw * hd >= best - 1e-4) continue;
    best = hw * hd; const u = (u0 + u1) / 2, v = (v0 + v1) / 2; out.hw = hw; out.hd = hd; out.c = c; out.s = s; out.x = u * c + v * s; out.z = v * c - u * s;
  }
  out.low = lo - size / 2;
  return out;
}
/** What a piece of a building does to the street where it lands: by its weight, how fast it came, and what it came down on (groundWeight.js). E: the
 *  energy it has lost there, in cells; on: the piece that lies on the street there, itself or the one it came down on. On its own lot it is the
 *  heap's business (_stGives). True: it leaves a hole. */
function _stWeighs(world, rec, h, E, on) {
  const st = rec.st, e = E * st.sx * st.sy * st.sz * _bulkOf(st.b);
  if (!_G || !rec.body || e < 250 || st.b.isBridge || st.b.onWater) return false;
  const p = _stSole(on, _sole); if (!p || _onLot(st, p.x, p.z) || (on !== rec && p.low > 1)) return false;
  const k = (on === rec ? 1 : 0) / Math.sqrt(rec.gs); p.vx = h.pvx * k; p.vz = h.pvz * k; p.e = e;
  return pieceFalls(world, p, st.b);
}
/** A piece has stopped: a great one settles a little into the street, and it is known what it stands on, to lay it by (_stLies). */
function _stStops(world, rec) {
  const p = _stSole(rec, rec.sole || (rec.sole = { ..._sole })); if (!p || rec.bed || p.low > 0.8) return;
  const st = rec.st, w = rec.n * st.F.sx * st.F.sy * st.F.sz * _bulkOf(st.b); if (w < 60 || _onLot(st, p.x, p.z)) return;
  rec.bed = true; pieceLies(world, { ...p, vx: 0, vz: 0 }, w, st.b);
}
/** One that lies long and flat, a good part of a tower, ploughs a trench as it goes over, deeper to the crown, once it is down (groundFall.js). */
function _stPit(world, rec) {
  const st = rec.st, F = st.F, cells = F.chunks.get(rec.id) || rec.cells;
  if (!_G || st.H < 12 || rec.mass < 6 || !cells.length || st.b.isBridge || st.b.onWater) return;
  // (how it lies: its cells' spread over the street, the long way and across)
  let mx = 0, mz = 0, n = 0, xx = 0, zz = 0, xz = 0, lo = Infinity, hi = -Infinity, hx = 0, hz = 0, hn = 0;
  const step = Math.max(1, Math.floor(cells.length / 90)), P = [], e = rec.M.elements;
  let fy = 0; for (let q = 0; q < cells.length; q += step) fy = Math.max(fy, (cells[q] / (F.nx * F.nz)) | 0);
  for (let q = 0; q < cells.length; q += step) {
    const p = _stFineAt(st, cells[q], _stP).applyMatrix4(rec.M); P.push(p.x, p.z); mx += p.x; mz += p.z; n++; lo = Math.min(lo, p.y); hi = Math.max(hi, p.y);
    if (((cells[q] / (F.nx * F.nz)) | 0) > fy - 3) { hx += p.x; hz += p.z; hn++; }
  }
  mx /= n; mz /= n; for (let q = 0; q < P.length; q += 2) { const x = P[q] - mx, z = P[q + 1] - mz; xx += x * x; zz += z * z; xz += x * z; }
  const a = 0.5 * Math.atan2(2 * xz, xx - zz); let ux = Math.cos(a), uz = Math.sin(a), l0 = 0, l1 = 0, w = 0;
  if (hn && (hx / hn - mx) * ux + (hz / hn - mz) * uz < 0) { ux = -ux; uz = -uz; } // (toward its top)
  for (let q = 0; q < P.length; q += 2) { const x = P[q] - mx, z = P[q + 1] - mz, u = x * ux + z * uz; l0 = Math.min(l0, u); l1 = Math.max(l1, u); w = Math.max(w, Math.abs(z * ux - x * uz)); }
  const long = l1 - l0 + F.sx, wide = w * 2 + F.sx;
  if (rec.mass >= 0.1 * st.S.solidCount && st.H >= 20 && Math.abs(e[5]) < 0.45 && long > 9 && long > wide * 1.3 && hi - lo < long * 0.75) {
    rec.pit = true;
    if ((st.lain = (st.lain || 0) + 1) <= 3) towerLies(world, mx + ux * l0, mz + uz * l0, mx + ux * l1, mz + uz * l1, wide, st.H * Math.sqrt(loadOf(_bulkOf(st.b))), st.b, fy >= F.ny - 4);
  }
}
/** A piece lands on what stands of T with `budget` of energy to spend there: the cells under it are crushed while
 *  it lasts (each costs what it takes to crush it, structure.js crushEnergy). Returns what was spent. */
function _stRam(world, rec, T, h, budget) {
  const S = T.S, l = _stLocal(T, h.x, h.y, h.z, _stL);
  const R = THREE.MathUtils.clamp(Math.cbrt(rec.mass), 1, 6) * Math.max(T.sx, T.sz) * 0.8, R2 = R * R;
  const cand = [];
  const x0 = Math.max(0, Math.floor((l[0] - R) / T.sx)), x1 = Math.min(T.nx - 1, Math.floor((l[0] + R) / T.sx));
  const z0 = Math.max(0, Math.floor((l[2] - R) / T.sz)), z1 = Math.min(T.nz - 1, Math.floor((l[2] + R) / T.sz));
  const y0 = Math.max(0, Math.floor((l[1] - R * 0.5) / T.sy)), y1 = Math.min(T.ny - 1, Math.floor((l[1] + R * 0.5) / T.sy));
  for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
    const i = ix + T.nx * (iz + T.nz * iy);
    if (!S.solid[i] || S.id[i] !== 1) continue;
    // (the floor it landed on first, then outward; a level down counts three times as far)
    const d2 = ((ix + 0.5) * T.sx - l[0]) ** 2 + ((iz + 0.5) * T.sz - l[2]) ** 2 + (((iy + 0.5) * T.sy - l[1]) * 3) ** 2;
    if (d2 < R2 * 9) cand.push([d2, i]);
  }
  if (!cand.length) return 0;
  cand.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let left = budget;
  const crushed = [];
  for (const [, i] of cand) {
    const e = crushEnergy(S, i, GRAVITY);
    if (left < e) break;
    left -= e; crushed.push(i);
  }
  if (!crushed.length) return 0;
  crushCells(S, crushed);
  if (T.steel) { const vl = Math.hypot(h.pvx, h.pvz) || 1, dx = h.pvx / vl, dz = h.pvz / vl; T.hitAt = { x: l[0] - T.W / 2, y: THREE.MathUtils.clamp(l[1], 0, T.H), z: l[2] - T.D / 2, r: R, dx: T.c * dx - T.s * dz, dz: T.s * dx + T.c * dz, power: Math.min(1.6, crushed.length * 0.12), shove: true }; }
  _stSolve(world, T, [], false);
  if (budget - left > 40) _stJets(world, T, Math.max(0.5, l[1] - T.sy * vrand(0.6, 2.2)), T === rec.st ? 3 : 1);
  world.tremble?.(0.1 + T.size * 0.25, 0.15);
  if (T === rec.st) {
    // (its own floors, gone under its own top: enough of them, and it has pancaked)
    T.pancake += crushed.length;
    if (!(T.styled & 1) && T.pancake >= T.nx * T.nz * 3 && T.pancake >= 12) { T.styled |= 1; world.onStructStyle?.('pancake', T.b, T.pancake); }
  }
  if (!T.b.destroyed) {
    _stHealth(T);
    if (T.b.hp <= 0 && !_steelHolds(world, T.b)) { _crushNow = true; try { T.b.collapse(world); } finally { _crushNow = false; } if (T !== rec.st) world.onStructStyle?.('domino', rec.st.b, T.b); }
  }
  return budget - left;
}
/** The piece itself at a blow of energy E (`spent` of it already on what it hit): its cells nearest the blow are
 *  crushed while three quarters of the rest lasts; hit hard enough it also breaks into smaller pieces, which fly
 *  apart. Whatever is left of it goes on with the speed there is energy for (nothing was crushed: as it bounced). */
let _ldKey = new Float32Array(0);
const _ldBin = new Uint32Array(257);
/** The `most` cells of a piece that lead into a blow, in order, at the front of `cells`; the others after them as they were. */
function _stLead(rec, st, cells, h, ux, uy, uz, most) {
  const n = cells.length, F = st.F, L = F.nx * F.nz, e = rec.M.elements;
  if (_ldKey.length < n) _ldKey = new Float32Array(Math.ceil(n * 1.4));
  const key = _ldKey;
  let lo = Infinity, hi = -Infinity;
  for (let q = 0; q < n; q++) {
    const f = cells[q], lx = (f % F.nx + 0.5) * F.sx - st.W / 2, lz = (((f / F.nx) | 0) % F.nz + 0.5) * F.sz - st.D / 2, y = (((f / L) | 0) + 0.5) * F.sy;
    const x = st.x + lx * st.c + lz * st.s, z = st.z - lx * st.s + lz * st.c;
    const dx = e[0] * x + e[4] * y + e[8] * z + e[12] - h.x, dy = e[1] * x + e[5] * y + e[9] * z + e[13] - h.y, dz = e[2] * x + e[6] * y + e[10] * z + e[14] - h.z, along = -(dx * ux + dy * uy + dz * uz);
    const k = key[q] = along + 0.25 * Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along));
    if (k < lo) lo = k; if (k > hi) hi = k;
  }
  // (how far in the `most` reach, by a count in 256 steps)
  const w = 256 / Math.max(1e-6, hi - lo);
  _ldBin.fill(0);
  for (let q = 0; q < n; q++) _ldBin[Math.min(255, ((key[q] - lo) * w) | 0)]++;
  let b = 0; for (let c = 0; b < 255; b++) { c += _ldBin[b]; if (c >= most) break; }
  const front = [], back = [];
  for (let q = 0; q < n; q++) (Math.min(255, ((key[q] - lo) * w) | 0) <= b ? front : back).push(q);
  front.sort((p, q) => key[p] - key[q] || p - q);
  const was = cells.slice();
  let o = 0;
  for (const q of front) cells[o++] = was[q];
  for (const q of back) cells[o++] = was[q];
}
function _stBreak(world, rec, h, E, spent, before, spec, now) {
  if (!rec.body) return; // (what it hit made room by sending this very piece under)
  const st = rec.st, S = st.S, F = st.F, mat = st.mat, cells = (F.chunks.get(rec.id) || []).slice(), b0 = rec.body;
  if (!cells.length) { _stKill(rec); return; }
  const speed = h.speed || 1, ux = h.pvx / speed, uy = h.pvy / speed, uz = h.pvz / speed;
  // (the cells that lead, the way it was going, first; then outward from the blow. Only those that may go are put in
  // order: a tower's slab is tens of thousands of cells, and sorting them all was the longest thing in the frame)
  const most = Math.ceil(cells.length * Math.min(0.5, _ST_LOSE[Math.min(rec.gen, _ST_LOSE.length - 1)] * mat.lose));
  _stLead(rec, st, cells, h, ux, uy, uz, most);
  // (no more than a layer of it at a blow, and less of a piece that has broken before: what is left of a fall is
  // pieces lying in the street, not dust. Masonry gives up more of itself than a frame does)
  // (what has been knocked about in a heap for a while has found its shape: it takes a real blow to break it further. A
  // slab that lost a crumb to every shiver was a new piece each time, awake, and kept the whole heap moving)
  const worn = Math.min(4, rec.hits / 60);
  let left = (E - spent) * 0.75, lose = 0;
  // (a small piece is rubble already: only a hard blow takes more off it)
  if (spec > (rec.mass < 2 ? _ST_BREAK * 0.6 : 5) * (1 + worn * 2)) for (; lose < most; lose++) {
    const e = crushEnergy(S, _stCoarse(st, cells[lose]), GRAVITY) / st.K3;
    if (left < e) break;
    left -= e;
  }
  spent += (E - spent) * 0.75 - left;
  const gone = cells.slice(0, lose), rest = cells.slice(lose);
  // (what there is energy left for: the blow took E out of its motion, and what was not spent crushing is still in it)
  // (only a piece of some size going at some speed carries on through what it crushed; a small one has stopped)
  const keep = spent > 0 && spec > 8 && rec.mass >= 3 ? Math.sqrt(THREE.MathUtils.clamp((before - E + (E - spent) * 0.9) / Math.max(1e-6, before), 0, 0.81)) : -1;
  const vel = keep > 0.1 ? [h.pvx * keep, h.pvy * keep, h.pvz * keep] : h.t === undefined ? [b0.vx, b0.vy, b0.vz] : [h.vx, h.vy, h.vz];
  if (gone.length) {
    crushOf(F, rec.id, gone);
    const at = _stFineAt(st, gone[0], _stP).applyMatrix4(rec.M), lump = gone.length / st.K3;
    if (now - st.dustT > 0.08 || now < st.dustT) {
      st.dustT = now;
      _gritAt(world, at.x, Math.max(0.5, at.y), at.z, Math.min(40, Math.round(8 + lump * 2 * mat.dust)), st.sx * 1.2, 7, [0.1, 0.45], st.color, 1);
      world.spawnDustBurst?.(at.clone().setY(Math.max(0, at.y)), st.sx * (1 + Math.min(3, lump * 0.1)) * mat.dust, Math.min(7, Math.round((2 + lump / 4) * mat.dust)));
      const ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1;
      _stDebris(world, st, at.clone(), Math.min(isMobile ? 1 : 7, 2 + Math.round(lump / 3)), ox / ol, oz / ol, 8, st.sx);
      if (at.y < st.sy * 2) {
        _stRubble(world, st, at.x, at.z, st.sx * 0.9);
        if (lump > 6) _stRubble(world, st, at.x, at.z, st.sx * 1.3);
        if (Math.random() < 0.55) _stHero(world, st, at.x, at.z, [...new Set(gone.slice(0, 40).map((f) => _stCoarse(st, f)))]);
      }
    }
  }
  if (!rest.length) { _stKill(rec); return; }
  // It breaks up in layers: a great piece into a few large ones, each of those, hit again, into smaller, down to
  // lumps of a few fine cells; a crumb of one or two is rubble
  const shatter = spec > _ST_BREAK * (1 + rec.gen * 1.5 + worn * 0.5) && now - rec.lastBreak > 0.2 && rest.length >= (st.K > 1 ? 14 : 8);
  const parts = !shatter ? 1 : isMobile ? 2 : THREE.MathUtils.clamp(Math.round(spec / _ST_BREAK) + 3 + mat.parts, 3, Math.min(Math.round((rec.gen ? 5 + mat.parts : 9 + mat.parts) * (1 - 0.45 * _stLoad)), Math.ceil(rest.length / 7)));
  // (in one piece if it can be: what was crushed may have cut it in two all the same)
  const groups = !shatter || isMobile ? groupsOf(F, rest, shatter ? Math.max(1, Math.ceil(rest.length / parts)) : rest.length) : shardsOf(F, rest, parts);
  if (groups.length < 2 && !gone.length) {
    if (keep > 0.1 && b0 && _chunkWorld) _chunkWorld.setVelocity(b0, vel[0], vel[1], vel[2]);
    return;
  }
  // (largest first: it keeps the id, and the pieces there is room for are the big ones)
  groups.sort((p, q) => q.length - p.length || p[0] - q[0]);
  const crumb = st.K > 1 ? 4 : 1;
  let shed = 0;
  while (groups.length > 1 && groups[groups.length - 1].length <= crumb) {
    const g = groups.pop(), at = _stFineAt(st, g[0], _stP).applyMatrix4(rec.M);
    crushOf(F, rec.id, g);
    if (shed++ < (isMobile ? 1 : 4)) { const ox = at.x - st.x, oz = at.z - st.z, ol = Math.hypot(ox, oz) || 1; _shed(world, st.b, at.clone(), isMobile ? 1 : 2, ox / ol, oz / ol, [0.7, Math.min(2.4, st.sx * 0.7)], 6, st.sx * 0.4); }
  }
  const made = splitChunk(F, rec.id, groups), w0 = b0 && b0.rb ? b0.rb.angvel() : null;
  rec.spin0 = w0 ? [w0.x, w0.y, w0.z] : null;   // (it goes on turning as it was)
  // (no time for new meshes in this frame: the largest of them, which keeps the number, wears the old ones until its own are
  // made and the mask with them. All of it is drawn a moment longer, on its way with the largest)
  // (settled here once: making a great piece's body takes milliseconds, and with the clock looked at again after it the
  // top of a tower had lost its old meshes and was not given new ones)
  const full = _stSpent(world) > _ST_DRESS_MS;
  let worn0 = full ? rec.meshes.splice(0) : null;
  if (worn0) _stOwes -= worn0.length;
  _stKill(rec, false);
  const out = groups.length > 1 ? Math.min(7, Math.sqrt(spec) * 0.4) * Math.sqrt(rec.gs) : 0;
  try {
    for (const g of made) {
      let kick = vel;
      if (out) {
        const c2 = massOf(F, g.cells), gx = c2.x - st.W / 2, gz = c2.z - st.D / 2;
        const at = _stP.set(st.x + gx * st.c + gz * st.s, c2.y, st.z - gx * st.s + gz * st.c).applyMatrix4(rec.M);
        const ox = at.x - h.x, oy = at.y - h.y, oz = at.z - h.z, ol = Math.hypot(ox, oy, oz) || 1;
        kick = [vel[0] * 0.7 + ox / ol * out, vel[1] * 0.7 + Math.abs(oy / ol) * out * 0.4, vel[2] * 0.7 + oz / ol * out];
      }
      const nr = _stSpawn(world, st, g.id, g.cells, rec, kick, out > 0, 0, !full && g.id === rec.id);
      if (nr) { nr.landed = rec.landed; nr.hits = rec.hits; nr.lastBreak = shatter ? now : rec.lastBreak; nr.gen = rec.gen + (shatter ? 1 : 0); }
      if (worn0 && nr && nr.owed && g.id === rec.id) { nr.meshes = worn0; nr.worn = worn0.length; worn0 = null; }
    }
  } finally { if (worn0) { _stOwes += worn0.length; for (const im of worn0) _stGive(im); } }
  // (a steel frame does not come apart clean: bars hold some of it together, and a floor or two falls out of the break)
  if (shatter && S.type === 'frame' && !isMobile && _stNew(world) && rec.mass >= 5) {
    _strap(st, 5, now);
    if (now - (st.slabT || -9) > 0.12 || now < st.slabT) { st.slabT = now; for (let k = 0; k < 2; k++) { const g = made[Math.min(k, made.length - 1)].cells, at = _stFineAt(st, g[Math.floor(Math.random() * g.length)], new THREE.Vector3()).applyMatrix4(rec.M); _stQ.setFromRotationMatrix(rec.M); _slabDrop(world, at, _stQ.clone(), vrand(1.6, 3.4), 0.2, vrand(1.4, 2.8), _slabCol(st, k + now * 7), vel[0] * 0.6 + vrand(-3, 3), vel[1] * 0.4, vel[2] * 0.6 + vrand(-3, 3), 1.6); } }
  }
}

/** Of the groups a piece (id) broke into, those too small to be a piece go to dust: the rest. */
function _stCrumbs(world, st, groups, id) {
  const keep = groups.filter((g) => g.length > 4);
  if (!keep.length) return groups;
  for (const g of groups) if (g.length <= 4) crushOf(st.F, id, g);
  return keep;
}
/** A great piece in the air comes apart as it falls: every moment a lump of it breaks away, mostly from where it is
 *  already torn, and drops beside it. (The rest is the same piece: its mask shows the bite.) With no room for another
 *  piece the lump goes to rubble. */
/** A sheet of the outside of a wall comes off: one cell deep, w x h, about the cell (u, y) of the face `side` (0 -x, 1 +x, 2 -z,
 *  3 +z) of what is chunk `id` of st (1: what stands), which has gone to where `from` has it (_stSpawn). Its head goes first,
 *  out and over. false: there is no such wall there. */
function _stPeel(world, st, id, from, side, u0, y0, w, h) {
  const F = st.F, L = F.nx * F.nz, alongX = side > 1, nu = alongX ? F.nx : F.nz, nd = alongX ? F.nz : F.nx, got = [];
  const ragged = Math.random() * 9;
  for (let y = Math.max(1, y0 - h); y <= Math.min(F.ny - 1, y0 + h); y++) for (let u = Math.max(0, u0 - w); u <= Math.min(nu - 1, u0 + w); u++) {
    if (((u - u0) / (w + 0.5)) ** 4 + ((y - y0) / (h + 0.5)) ** 4 > 0.75 + 0.25 * Math.sin(u * 2.4 + y * 1.7 + ragged)) continue;
    for (let k = 0; k < Math.min(nd, 5); k++) {
      const d = side & 1 ? nd - 1 - k : k, f = (alongX ? u + F.nx * d : d + F.nx * u) + L * y, v = F.id[f];
      if (!v) continue;
      if (v === id && (id !== 1 || st.stand[_stCoarse(st, f)])) got.push(f);
      break;
    }
  }
  if (got.length < 6) return false;
  const sheet = shardsOf(F, got, 1).sort((p, q) => q.length - p.length)[0]; if (!sheet || sheet.length < 6) return false;
  const nid = allocId(F); if (!nid) return false;
  if (id !== 1) { const gone = new Set(sheet), rec = st.chunks.get(id), rest = (F.chunks.get(id) || []).filter((i) => !gone.has(i)); if (!rec || rest.length < 20) return false; F.chunks.set(id, rec.cells = rest); }
  for (const f of sheet) F.id[f] = nid;
  F.chunks.set(nid, sheet); F.rev++;
  const nx = alongX ? 0 : side & 1 ? 1 : -1, nz = alongX ? (side & 1 ? 1 : -1) : 0, ox = nx * st.c + nz * st.s, oz = -nx * st.s + nz * st.c, v = from ? (from.body ? [from.body.vx, from.body.vy, from.body.vz] : from.v || [0, 0, 0]) : [0, 0, 0], out = vrand(1, 2.6);
  const at = _stFineAt(st, sheet[sheet.length >> 1], new THREE.Vector3()); if (from) at.applyMatrix4(from.M);
  const r = _stSpawn(world, st, nid, sheet, from, [v[0] + ox * out, v[1] + vrand(-0.5, 0.6), v[2] + oz * out], false, 0.5);
  if (r) { r.shed = 99; r.gen = Math.max(1, r.gen); const s = vrand(0.6, 1.7), rb = r.body && r.body.rb; if (rb) rb.setAngvel({ x: oz * s, y: vrand(-0.5, 0.5), z: -ox * s }, true); }
  for (let k = 0, n = Math.round(3 * st.mat.glass); k < n; k++) world.spawnGlass?.(at.clone().add(_stV.set(vrand(-1, 1) * w * F.sx, vrand(-1, 1) * h * F.sy, vrand(-1, 1) * w * F.sx)), 5);
  _gritAt(world, at.x, at.y, at.z, 9, Math.max(1, w * F.sx), 3, [0.06, 0.28], st.color, 1, { x: ox, z: oz });
  return true;
}
/** Air and dust driven out through the windows of a level as what is above comes down on it: a jet from each of n places. */
let _jetT = 0, _jetN = 0, _peelAt = 0, _chipAt = -1;
function _stJets(world, st, y, n, from = null) {
  if (isMobile || !_stNew(world)) return;
  if (Math.abs(world.time - _jetT) > 0.1) { _jetT = world.time; _jetN = 0; }
  for (let k = 0; k < n && _jetN < (_stLoad > 0.35 ? 2 : 6); k++, _jetN++) {
    const side = Math.floor(Math.random() * 4), a = vrand(-0.42, 0.42), lx = side < 2 ? (side ? 0.5 : -0.5) * st.W : a * st.W, lz = side < 2 ? a * st.D : (side > 2 ? 0.5 : -0.5) * st.D, nx = side < 2 ? (side ? 1 : -1) : 0, nz = side < 2 ? 0 : side > 2 ? 1 : -1;
    const at = new THREE.Vector3(st.x + lx * st.c + lz * st.s, Math.max(0.6, y + vrand(-0.4, 0.4) * st.sy), st.z - lx * st.s + lz * st.c), ox = nx * st.c + nz * st.s, oz = -nx * st.s + nz * st.c;
    if (from) at.applyMatrix4(from);
    emitGrit(world.scene, at, 12, { spread: 0.5, speed: [7, 17], up: [-0.5, 2.5], size: [0.05, 0.2], color: st.color, dir: { x: ox, z: oz } });
    for (let j = 0; j < 3; j++) world.spawnDustBurst?.(at.clone().addScaledVector(_stV.set(ox, 0, oz), 0.5 + j * 1.5), 0.9 + j * 0.55, 1);
    if (k === 0) for (let j = 0; j < 2; j++) world.spawnGlass?.(at.clone(), 8);
  }
}
/** The skin of a tower whose frame is bending: glass and stone do not bend with it. Where it is bent the most a sheet comes off, a
 *  few a second. */
function _steelPeels(world, st, now) {
  const F = st.steel, Q = st.F; if (now < (st.peelT || 0) && now > (st.peelT || 0) - 5 || (st.peels || 0) >= 26 || _stChunks > _stCap() * 0.9 || _stLoad > 0.35 || world.time - _peelAt < 0.07 && world.time >= _peelAt) return;
  let best = -1, by = 0.16;
  for (let k = 0; k < 24; k++) { const i = Math.floor(Math.random() * F.n), [x, y, z] = F.at[i]; if (F.bare[i] || !F.w[i] || y < 1 || (x && z && x < F.fx - 1 && z < F.fz - 1)) continue; const s = strainOf(F, i); if (s > by) { by = s; best = i; } }
  if (best < 0) { st.peelT = now + 0.1; return; }
  const [x, y, z] = F.at[best], sides = []; if (!x) sides.push(0); if (x === F.fx - 1) sides.push(1); if (!z) sides.push(2); if (z === F.fz - 1) sides.push(3);
  const side = sides[Math.floor(Math.random() * sides.length)], nu = side > 1 ? Q.nx : Q.nz, gu = side > 1 ? (x + Math.random()) / F.fx : (z + Math.random()) / F.fz;
  const ok = _stPeel(world, st, 1, _steelPose(st, [best]), side, Math.floor(gu * nu), Math.floor((y + Math.random()) / F.fy * Q.ny), Math.max(1, Math.round(vrand(0.8, 1.9) / Q.sx)), Math.max(2, Math.round(vrand(1, 2.8) / Q.sy)));
  if (ok) _peelAt = world.time;
  st.peelT = now + (ok ? vrand(0.16, 0.42) / (0.5 + by) : 0.05); if (ok) { st.peels = (st.peels || 0) + 1; world.onGlassBreak?.(st.b, st.size); }
}
function _stShed(world, rec, now) {
  const st = rec.st, F = st.F, cells = F.chunks.get(rec.id), L = F.nx * F.nz;
  if (!cells || cells.length < 60) return;
  // (more often than not it is a sheet of its outside)
  if (_stNew(world) && Math.random() < 0.6 && _stChunks < _stCap() * 0.8) { const c = cells[Math.floor(Math.random() * cells.length)], side = Math.floor(Math.random() * 4); if (_stPeel(world, st, rec.id, rec, side, side > 1 ? c % F.nx : ((c / F.nx) | 0) % F.nz, (c / L) | 0, Math.max(1, Math.round(vrand(0.8, 2.2) / F.sx)), Math.max(2, Math.round(vrand(1, 3) / F.sy)))) return; }
  let seed = -1;
  for (let t = 0; t < 14 && seed < 0; t++) { const c = cells[Math.floor(Math.random() * cells.length)]; if (st.brk[c] === 255 || t === 13) seed = c; }
  const most = THREE.MathUtils.clamp(Math.round(cells.length * vrand(0.02, 0.07)), 8, 70), sx = (seed % F.nx) * F.sx, sy = ((seed / L) | 0) * F.sy, sz = (((seed / F.nx) | 0) % F.nz) * F.sz;
  const R = Math.cbrt(most * F.sx * F.sy * F.sz) * 0.85, ax = vrand(0.7, 1.4), ay = vrand(0.8, 1.6), az = vrand(0.7, 1.4), near = [];
  for (const i of cells) {
    const d = Math.hypot(((i % F.nx) * F.sx - sx) * ax, (((i / L) | 0) * F.sy - sy) * ay, ((((i / F.nx) | 0) % F.nz) * F.sz - sz) * az);
    if (d < R * vrand(0.8, 1.1)) near.push(i);
  }
  const lump = shardsOf(F, near, 1).sort((p, q) => q.length - p.length)[0];
  if (!lump || lump.length < 5 || lump.length > cells.length * 0.4) return;
  const gone = new Set(lump), id = _stChunks < _stCap() * 0.8 ? allocId(F) : 0, at = _stFineAt(st, lump[0], _stP).applyMatrix4(rec.M).clone(), b = rec.body;
  F.chunks.set(rec.id, rec.cells = cells.filter((i) => !gone.has(i)));
  const ox = at.x - b.x, oz = at.z - b.z, ol = Math.hypot(ox, oz) || 1;
  if (id) {
    for (const i of lump) F.id[i] = id;
    F.chunks.set(id, lump);
    F.rev++;
    const nr = _stSpawn(world, st, id, lump, rec, [b.vx + ox / ol * vrand(1, 4), b.vy + vrand(0, 3), b.vz + oz / ol * vrand(1, 4)], true, 0.25);
    if (nr) { nr.gen = Math.max(1, rec.gen); nr.shed = 99; }
  } else {
    for (const i of lump) F.id[i] = 0;
    F.rev++;
    _shed(world, st.b, at.clone(), 2, ox / ol, oz / ol, [0.5, 1.6], 6, 1);
  }
  _gritAt(world, at.x, at.y, at.z, 6 + Math.min(14, lump.length >> 1), 1.4, 4, [0.08, 0.35], st.color, 1, { x: ox / ol, z: oz / ol });
}

/** st leaves: its pieces, floors, mask and what the pieces could land on. restore: the building stands whole in the
 *  city's shared meshes again (it made room; its health is as it was left). */
function _stDrop(st, restore) {
  const b = st.b, i = _structs.indexOf(st);
  if (i >= 0) _structs.splice(i, 1);
  for (const rec of [...st.chunks.values()]) _stKill(rec, false);
  for (const rec of _stRecs) if (rec.st === st) _stKill(rec, false);
  for (const im of st.meshes) _stGive(im);
  st.meshes.length = 0;
  st.steel = null; st.work = null; _steelStraight(st);
  if (st.doomT >= 0 && !b.destroyed) b._felled = false;
  if (st.bars) { _barGive(st.bars); st.bars = null; } st.left = null; _platesOff(st);
  if (st.mats) { for (const m of st.mats.values()) { m.U.uCarveMask.value = null; m.pool.push(m); } st.mats = null; }
  if (st.foot) { for (const im of st.foot) _stGive(im); st.foot = null; }
  if (st.inner) { _stInnerFree(st.inner.g); st.inner = null; }
  if (_scorch && st.scorch >= 0) { _scorch.im.setMatrixAt(st.scorch, _zeroMatrix); _scorch.im.instanceMatrix.needsUpdate = true; _scorch.free.push(st.scorch); }
  st.scorch = -1;
  _doneNear(st.near);
  if (_core && st.cores.size) { for (const c of st.cores.values()) _freeCore(c.slot); _coresMoved(); }
  st.cores.clear();
  for (let k = _fires.length - 1; k >= 0; k--) if (_fires[k].owner === st) _fires.splice(k, 1);
  if (_chunkWorld) _chunkWorld.removeStatic(b);
  st.tex.dispose();
  st.fade = Math.max(st.fade, 0);
  if (b._st === st) b._st = null;
  if (restore && !b.destroyed) {
    for (const s of st.slots) _stHide(s, true);
    if (st.far && b._farProxy) { st.far.index.array.set(st.far.saved, st.far.start); st.far.index.needsUpdate = true; }
    b.h = st.H;
  }
}

/** The sculpture nearest (x, z) that can be pulled up whole (a building with .uproot = { label, power }), within reach, or null:
 *  { x, z, r, h, label, power, take() -> it as a Group about its own middle, down(at) breaks it where it landed }. Once a blow has cracked it, it goes in pieces. */
export function nearestStatue(world, x, z, reach) {
  const grid = world.buildingGrid; let best = null, bd = reach;
  if (!grid) return null;
  grid.forEachNear(x, z, reach + 4, (b) => {
    if (!b.uproot || b.destroyed || b._felled || b._st) return;
    const d = Math.hypot(b.x - x, b.z - z) - Math.min(b.w, b.d) / 2;
    if (d < bd) { bd = d; best = b; }
  });
  const b = best;
  return b && { x: b.x, z: b.z, r: Math.max(b.w, b.d) / 2, h: b.h, label: b.uproot.label, power: b.uproot.power || 1, take: () => _uproot(b), down: (at) => _statueDown(world, b, at) };
}
function _uproot(b) {
  if (b.destroyed || b._st) return null; // (broken meanwhile)
  b.comeOut?.(); // (one of many in one mesh: levels/oneMesh.js)
  const g = new THREE.Group(), y = b.h / 2, back = new THREE.Matrix4().makeTranslation(-b.x, -y, -b.z), own = b.customMesh !== _GLB_MARKER ? b.customMesh : null;
  const add = (geometry, material, at) => { const m = new THREE.Mesh(geometry, material); m.matrixAutoUpdate = false; m.matrix.multiplyMatrices(back, at); m.castShadow = m.receiveShadow = true; g.add(m); };
  g.position.set(b.x, y, b.z);
  if (own) {
    own.updateMatrixWorld(true);
    own.traverse((m) => { if (m.isMesh && !m.userData.stays) add(m.geometry, m.material, m.matrixWorld); }); // (a fountain's water stays behind)
    own.parent?.remove(own);
  }
  const at = new THREE.Matrix4(), seen = new Set();
  for (const s of b._glbSlots || []) {
    if (!s.im.userData.lodFar && !seen.has(s.im.geometry)) { seen.add(s.im.geometry); s.im.getMatrixAt(s.idx, at); add(s.im.geometry, s.im.material, at.premultiply(s.im.matrixWorld)); }
    s.im.setMatrixAt(s.idx, _zeroMatrix); s.im.instanceMatrix.needsUpdate = true;
  }
  if (b._farProxy) { const { index, start, count } = b._farProxy; index.array.fill(0, start, start + count); index.needsUpdate = true; b._farProxy = null; }
  if (b._bodyIM && b._bodyIndex >= 0) { b._bodyIM.setMatrixAt(b._bodyIndex, _zeroMatrix); b._bodyIM._matrixDirty = true; }
  if (_chunkWorld) _chunkWorld.removeStatic(b);
  if (b._stPlan) _stPlanDrop(b);
  if (b._grid) b._grid.remove(b);
  b.destroyed = true; b.hp = 0;
  _G?.freed?.(b); // (the blows beside it reach over its lot now)
  return g;
}
/** ...and where it comes down it breaks: its rubble, its dust, and it counts as brought down. */
function _statueDown(world, b, at) {
  b.group.position.set(at.x, 0, at.z);
  const big = Math.max(b.w, b.d);
  if (_debrisTemplates.length && !world.isWater?.(at.x, at.z)) for (let i = 0; i < 5; i++) _placeRubbleInstanced(world.scene, Math.max(0.4, big * (0.16 + Math.random() * 0.16)), _tintOf(b), at.x + (Math.random() - 0.5) * big * 1.6, 0.05, at.z + (Math.random() - 0.5) * big * 1.6, Math.random() - 0.5, Math.random() * 3, Math.random() - 0.5);
  lumpFalls(world, at.x, at.z, b.w * b.d * (b.h || 1) * 0.4, null, _HERO_V, 12);
  _queueCollapseFx(world, b, true);
  world.onBuildingDestroyed?.(b);
  b.group.parent?.remove(b.group);
}

// What the camera cannot see is not drawn: an opened building and every piece of one are draws of their own, a thousand
// in a rampage, and half of them were behind the player. (A piece that casts a shadow is kept a little past the edge of
// the picture; a standing shell always, unless it is far off; rooms and specks go first.) Not in a replay: the tape
// says what shows there.
const _cullF = new THREE.Frustum(), _cullM = new THREE.Matrix4(), _cullS = new THREE.Sphere(), _cullC = new THREE.Vector3();
let _stReplay = false;
function _stShow(im, on) {
  if (on) { if (im.userData.kcSleep) { im.visible = true; im.userData.kcSleep = false; } }
  else if (im.visible) { im.visible = false; im.userData.kcSleep = true; } // (kcSleep: the tape takes it as there)
}
function _stShowAll() { for (const st of _structs) { for (const im of st.meshes) _stShow(im, true); if (st.foot) for (const im of st.foot) _stShow(im, true); } for (const r of _stRecs) for (const im of r.meshes) _stShow(im, true); }
function _stCull(camera) {
  if (_stReplay || !_structs.length || !camera.isPerspectiveCamera) return;
  _cullF.setFromProjectionMatrix(_cullM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  camera.getWorldPosition(_cullC);
  const seen = (x, y, z, r) => { _cullS.center.set(x, y, z); _cullS.radius = r; return _cullF.intersectsSphere(_cullS); };
  for (const st of _structs) {
    if (st.foot) { const rf = Math.hypot(st.W, st.D) * 0.5 + 2, df = Math.hypot(st.x - _cullC.x, _cullC.y, st.z - _cullC.z), near = seen(st.x, 1, st.z, rf); for (const im of st.foot) _stShow(im, near && (df - rf < (im.userData.structInner ? 130 : 420))); }
    const r = Math.hypot(st.W, st.D, st.H) * 0.5, d = Math.hypot(st.x - _cullC.x, st.H * 0.5 - _cullC.y, st.z - _cullC.z), on = seen(st.x, st.H * 0.5, st.z, r + 2);
    // (nobody sees a desk from six hundred metres)
    if (st.kit >= 0 && (!st.kitUp || d - r > 200)) { _stShow(st.meshes[st.kit], false); }
    // (gone: not a cell of it stands. Its shell and its rooms were sent whole every frame, and the shader threw every pixel away)
    for (const im of st.meshes) if (st.kit < 0 || im !== st.meshes[st.kit] || (st.kitUp && d - r <= 200)) _stShow(im, st.gone && im !== st.meshes[st.kit] ? false : im.userData.structInner ? on && d - r < 120 - 40 * _stLoad : on || (im.castShadow && d < 260 + r));
  }
  for (const rec of _stRecs) {
    // (one that sinks away has no body any more: by where it lay, and how far down it goes. They were drawn wherever they were)
    const b = rec.body || (rec.fade >= 0 ? rec.spot : null), sunk = rec.body ? 0 : rec.r + 1;
    if (rec.dead || rec.held || !b) { for (const im of rec.meshes) _stShow(im, true); continue; }
    rec.spot = b;
    const d = Math.hypot(b.x - _cullC.x, b.y - _cullC.y, b.z - _cullC.z), on = seen(b.x, b.y - sunk, b.z, rec.r + 1.5 + sunk), size = rec.r / Math.max(1, d);
    for (const im of rec.meshes) {
      // (its rooms as far as those of a house that stands, a great piece's farther, and a little further once they show: none flickers at the edge)
      if (im.userData.stRooms) { rec.roomy = size > 0.06 || (size > 0.02 && d - rec.r < 120 - 40 * _stLoad + (rec.roomy ? 8 : 0)); _stShow(im, on && rec.roomy); continue; }
      _stShow(im, im.castShadow ? size > 0.004 && (on || seen(b.x, b.y, b.z, rec.r + 14)) : on && size > 0.004);
    }
  }
}
// How far behind the machine is, 0 (it keeps up) .. 1: loose pieces are what costs, so with it the number that may lie
// about comes down, great pieces break into fewer, and shed less.
let _stLoad = 0, _stMs = 16, _stReal = 0;
const _stCap = () => Math.round(_ST_CHUNKS * (1 - 0.6 * _stLoad));
function _stGovern() {
  const t = performance.now(), ms = t - _stReal;
  _stReal = t;
  if (isMobile || !(ms > 0 && ms < 400)) return;
  _stMs += (ms - _stMs) * 0.06;
  _stLoad += (THREE.MathUtils.clamp((_stMs - 19) / 15, 0, 1) - _stLoad) * 0.05;
  for (let k = 0; k < 3 && _stChunks > _stCap(); k++) if (_stEvict({ time: _stLast }, 0) === false) break;
}
/** Once a frame: the pieces move, hit, break and come to rest; ruins that must make room sink away. */
function _updateStructs(world, now) {
  const dt = _stLast == null || now < _stLast ? 0 : Math.min(0.05, now - _stLast);
  _stLast = now;
  if (world.scene && !world.scene.userData.stCull) { world.scene.userData.stCull = true; _onCamera(world.scene, _stCull); }
  _stReplay = false;
  if (dt > 0) _stGovern();
  roomsTick(now); carveTick(now);
  if (_stLater.length) _stCatchUp(world);
  const mine = _stOpen(world);
  try { _moveStructs(world, now, dt); } finally { _stClose(world, mine); }
  if (dt > 0) _stAhead(world, now);
  // (and the time for new structures: in the moment a blow freezes the picture world.time stands still, and it is spent on them)
  _stBusyT = world.time; _stBusyMs = _stMadeMs = 0;
}
function _moveStructs(world, now, dt) {
  if (_stHeldHits.length) _stTakeHeld(world, now);
  if (_chunkWorld && _stRecs.length && dt > 0) {
    // (the kaiju wades through what lies in the street and shoulders it aside: its legs, as a ball)
    const kp = world.kaijuPos, on = kp && Number.isFinite(kp.x) && Number.isFinite(kp.z);
    _chunkWorld.pusher(on ? kp.x : 0, 4.2, on ? kp.z : 0, on ? 4.2 : 0);
    _chunkWorld.step(dt, (h) => _stTake(world, h, now));
  }
  let coreMoved = false, shedN = 0;
  const stirs = _G && _G.stirring ? _G.stirring() : [];
  for (let k = _stRecs.length - 1; k >= 0; k--) {
    const rec = _stRecs[k];
    if (!rec.dead && rec.fade >= 0) {
      // (sinking away: straight down from where it lay)
      const u = (now - rec.fade) / 1.4;
      if (u >= 1 || u < 0) _stKill(rec);
      else {
        if (!rec.M1) rec.M1 = rec.M.clone();
        rec.M.makeTranslation(0, -u * u * (rec.r * 2 + 2), 0).multiply(rec.M1);
        rec.still = false;
      }
    } else if (!rec.dead && rec.held) {
      // In a kaiju's hand, or thrown: it goes where its handle goes; the handle gone, it is a body again
      const hd = rec.held, root = hd.root;
      if (root.parent) {
        root.updateWorldMatrix(true, false);
        rec.M.multiplyMatrices(root.matrixWorld, hd.base);
        if (dt > 0) hd.vel.copy(root.position).sub(hd.last).multiplyScalar(1 / dt);
        hd.last.copy(root.position);
        rec.still = false;
        // (thrown, it hits what is in its way as any flying piece does)
        if (hd.vel.lengthSq() > 400) world.onChunkFly?.(rec.st.b, root.position.x, root.position.y, root.position.z, rec.r, hd.vel.length(), rec.mass);
      } else {
        rec.held = null; rec.gs = 1;
        const v = hd.vel, cells = rec.st.F.chunks.get(rec.id) || rec.cells, st = rec.st, id = rec.id;
        // (thrown at the street, the street takes what it loses there; stopped by a wall, the wall took it, and it drops at its foot: _stHit)
        if (hd.last.y < rec.r + 3 && v.lengthSq() > 200 && root.userData.met !== 'building') { const a = rec.r * 1.1; lumpFalls(world, hd.last.x, hd.last.z, [a, a, a], _NO_TURN, v, cells.length * st.F.sx * st.F.sy * st.F.sz * _bulkOf(st.b) / (a * a * a), st.b); }
        _stKill(rec, false);
        // (what it hit took most of its speed: it drops from there, and breaks as it lands)
        const nr = _stSpawn(world, st, id, cells, rec, [v.x * 0.25, Math.min(0, v.y * 0.25), v.z * 0.25], true, 0, true);
        if (nr) { nr.gen = rec.gen; nr.landed = true; }
      }
    } else if (!rec.dead && rec.body) {
      const b = rec.body;
      if (b.y < -40) { _stKill(rec); }
      else if (now - rec.t0 > 90) { // (it sinks away, as one that makes room does: pieces 17 u across went out like a light)
        rec.fade = now; _stChunks--;
        if (_chunkWorld) _chunkWorld.removeBody(b);
        rec.body = null;
      }
      else {
        const moving = !b.sleeping && (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz > 0.05 || now - rec.t0 < 0.3);
        if (!moving) { if (rec.restT < 0) { rec.restT = now; _stDusty(rec, now); if (_G) _stStops(world, rec); } } else rec.restT = -1;
        // (drawn once more where it stopped, then left alone)
        if (moving || rec.wasMoving || !rec.still) { rec.M.compose(_stP.set(b.x, b.y, b.z), _stQ.set(b.q[0], b.q[1], b.q[2], b.q[3]), _stOne).multiply(rec.inv0); rec.still = false; }
        rec.wasMoving = moving;
        // (a great piece, falling fast: it sheds as it comes down)
        if (!isMobile && rec.mass >= 5 && moving && b.vy < -7 * Math.sqrt(rec.gs) && !(rec.shed >= 12) && now > (rec.shedT ??= rec.t0 + vrand(0.15, 0.5)) && shedN < 2) {
          shedN++; rec.shed = (rec.shed || 0) + 1; rec.shedT = now + vrand(0.08, 0.24) * (1 + 3 * _stLoad) * (rec.mass > 40 ? 0.6 : 1);
          _stShed(world, rec, now);
        }
      }
    }
    if (rec.dead) { _stRecs[k] = _stRecs[_stRecs.length - 1]; _stRecs.pop(); continue; }
    if (_G && dt > 0 && (!rec.still || rec.gOn || (stirs.length && rec.body && (k + _lieTurn) % 3 === 0 && inBoxes(stirs, rec.body.x, rec.body.z, rec.r)))) { rec.gOn = _stLies(rec, dt); if (rec.gOn) rec.still = false; }
    if (rec.still) continue;
    rec.still = true;
    const D = _stDrawn(rec);
    for (const im of rec.meshes) { im.matrix.copy(D); im.matrixWorld.copy(D); }
    if (_core) {
      if (!rec.cores) { rec.cores = []; for (const [, c] of rec.st.cores) if (c.id === rec.id) rec.cores.push(c); }
      for (const c of rec.cores) { _core.im.setMatrixAt(c.slot, _stM.multiplyMatrices(D, c.C0)); coreMoved = true; }
    }
  }
  if (coreMoved) _coresMoved();
  // (no frame and no list of what is left of it: nothing may go on being drawn there)
  for (const st of _structs) if (st.left) _steelLeft(world, st, now); else if (st.bars && !st.steel) { _barGive(st.bars); st.bars = null; }
  _beamsMove(world, now);
  // (what falls trails its dust: the biggest pieces in the air, a puff each a few times a second)
  if (now - _stTrailT > 0.16 || now < _stTrailT) {
    _stTrailT = now;
    let puffs = 0;
    for (const rec of _stRecs) {
      const b = rec.body;
      if (!b || rec.dead || rec.mass < 3 || rec.restT >= 0 || puffs >= (isMobile ? 1 : 4) || b.vx * b.vx + b.vy * b.vy + b.vz * b.vz < 36) continue;
      puffs++;
      world.spawnSmoke?.(new THREE.Vector3(b.x + vrand(-1, 1) * rec.r * 0.4, Math.max(1, b.y - rec.r * 0.4), b.z + vrand(-1, 1) * rec.r * 0.4), 1.2 + rec.r * 0.22);
    }
  }
  // (and meets what is in its way: the game's to hurt, world.onChunkFly. The fastest dozen a frame)
  if (world.onChunkFly && world.noCrownSnap !== true) {
    let n = 0;
    for (const rec of _stRecs) {
      const b = rec.body;
      if (!b || rec.dead || rec.restT >= 0 || rec.fade >= 0) continue;
      const s2 = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
      if (s2 < 64 * rec.gs) continue;
      world.onChunkFly(rec.st.b, b.x, b.y, b.z, rec.r, Math.sqrt(s2 / rec.gs), rec.mass);
      if (++n >= 12) break;
    }
  }
  _stWaves(world, now);
  if (_stBare.length) _stDressDue(world);
  _stDueRooms(world);
  for (let k = _structs.length - 1; k >= 0; k--) {
    const st = _structs[k];
    if (st.revDirty) { st.revDirty = false; st.S.rev++; }
    if (dt > 0 && st.fade < 0) { if (st.steel) _steelTick(world, st, now, dt); else if (st.work) _stWork(world, st, now, dt); }
    _stRefresh(world, st);
    _stSag(world, st, now, dt);
    if (st.fade < 0 && (st.down || st.gy)) { if (st.fell && now >= (st.giveT || 0) && _G) _stGives(world, st, now); _stLotSinks(st, dt); }
    if (st.down && !st.fell && (st.landedBig || now - st.downT > 3.2 / Math.sqrt(st.gs) || now < st.downT)) {
      // The fall has landed: its smoke and dust, and what stood at its feet (the game's hook)
      st.fell = true;
      const at = new THREE.Vector3(st.x, 0, st.z), spread = Math.max(1.5, Math.min(24, Math.hypot(st.W, st.D) * 0.65));
      world.spawnSmokeColumn?.(at.clone(), Math.max(10, st.H * 0.5));
      if (st.size >= 0.3) world.spawnDustHaze?.(at.clone(), spread * (1.2 + st.size), 7 + st.size * 2);
      world.spawnShockwave?.(at.clone(), 0xaa8866, spread * (1.3 + st.size * 0.6));
      // (in its rubble: something of its frame, and the cars that stood at its kerb)
      if (!st.low) _stHero(world, st, st.x + vrand(-0.3, 0.3) * st.W, st.z + vrand(-0.3, 0.3) * st.D, []);
      _stCars(world, st);
      if (st.size >= 0.2) _stWave(world, st.x, st.z, Math.hypot(st.W, st.D) * 0.5, Math.hypot(st.W, st.D) * 0.5 + 12 + 30 * st.size, 1.5 + st.size * 1.3, st.color);
      world.onBuildingFell?.(st.b, st.size);
    }
    if (st.fade >= 0) {
      const u = (now - st.fade) / _ST_RUIN;
      if (u >= 1 || u < 0) { _stDrop(st, false); continue; }
      _stM.makeTranslation(0, (st.gy || 0) - u * u * (st.b.h + 3), 0);
      for (const im of st.meshes) { im.matrix.copy(_stM); im.matrixWorld.copy(_stM); }
      if (st.foot) for (const im of st.foot) { im.matrix.copy(_stM); im.matrixWorld.copy(_stM); }
      if (st.bars) { st.bars.matrix.copy(_stM); st.bars.matrixWorld.copy(_stM); }
      if (_core && st.cores.size) { for (const c of st.cores.values()) if (c.id === 1) _core.im.setMatrixAt(c.slot, _fM.multiplyMatrices(_stM, c.C0)); _coresMoved(); }
    }
  }
}
/** A blow has just landed: what stands leans away from it about its foot, whips back and settles, in well under a
 *  second. The matrix to draw it with, or null when it is still (once more, as it was, when it comes to rest). */
const _joltM = new THREE.Matrix4(), _joltA = new THREE.Matrix4();
function _stJolt(st, now) {
  if (st.joltT === undefined) return null;
  const a = now - st.joltT;
  if (!(a >= 0 && a < 0.75) || st.down) { st.joltT = undefined; return _joltM.identity(); }
  // (the top of it moves about a unit and a half, a tower's a little less for its height)
  const ang = THREE.MathUtils.clamp(1.7 / st.H, 0.014, 0.075) * st.joltK * Math.exp(-5.2 * a) * Math.sin(a * (st.H > 40 ? 15 : 21)) * 1.6;
  _fQ.setFromAxisAngle(_fAx.set(st.joltZ, 0, -st.joltX), ang);
  return _joltM.makeTranslation(st.x, 0, st.z).multiply(_joltA.makeRotationFromQuaternion(_fQ)).multiply(_joltA.makeTranslation(-st.x, 0, -st.z));
}
/** About to go. A building whose structure is near giving way (the cells asked for most have little left: stressOf),
 *  or with little health, leans a few degrees toward its weak side, about the foot of that wall, and shudders as
 *  it leans further; it groans, and dust and bits fall from the top of that side. What stands of it is drawn so; what
 *  comes loose of it starts from where the lean has it. */
function _stSag(world, st, now, dt) {
  if (st.fade >= 0 || st.low || st.own || st.steel) return;
  const b = st.b, s = st.stress;
  const want = st.down ? st.sagK : THREE.MathUtils.clamp(Math.max(s ? (s.max - 0.7) / 0.3 : 0, b.maxHp > 0 ? (0.3 - b.hp / b.maxHp) / 0.3 : 0), 0, 1);
  const jolt = _stJolt(st, now);
  if (want <= 0 && st.sagK <= 0) {
    if (jolt) for (const im of st.meshes) { im.matrix.copy(jolt); im.matrixWorld.copy(jolt); }
    return;
  }
  // (it gives quickly and never quite comes back)
  st.sagK += (Math.max(want, st.sagK * 0.6) - st.sagK) * Math.min(1, dt * (want > st.sagK ? 1.6 : 0.4));
  if (!st.sagM) {
    st.sagM = new THREE.Matrix4();
    // (toward the cells that carry most; none stands out: toward the side it was hit from)
    let lx = s ? s.x : 0, lz = s ? s.z : 0;
    let ax = lx * st.c + lz * st.s, az = -lx * st.s + lz * st.c;
    if (Math.hypot(ax, az) < 0.15 * Math.min(st.W, st.D)) { ax = -st.blowX; az = -st.blowZ; }
    const al = Math.hypot(ax, az);
    if (al < 1e-3) { ax = 1; az = 0; } else { ax /= al; az /= al; }
    st.sagAx = ax; st.sagAz = az;
    // (a lean to be seen from the street: the top of a tower moves a couple of units, a low block tips a few degrees)
    st.sagAng = THREE.MathUtils.clamp(2.6 / st.H, 0.022, 0.09) * vrand(0.85, 1.15);
    st.creakT = now + vrand(0.05, 0.3);
  }
  const ax = st.sagAx, az = st.sagAz, half = Math.abs(ax * st.c - az * st.s) * st.W / 2 + Math.abs(ax * st.s + az * st.c) * st.D / 2;
  const px = st.x + ax * half, pz = st.z + az * half, moving = !st.down && want > st.sagK + 0.02;
  const ang = st.sagAng * st.sagK * (1 + (moving ? Math.sin(now * 31) * 0.05 : 0));
  _fQ.setFromAxisAngle(_fAx.set(az, 0, -ax), ang);
  st.sagM.makeTranslation(px, -Math.min(0.3, st.H * 0.008) * st.sagK, pz).multiply(_fM2.makeRotationFromQuaternion(_fQ)).multiply(_fM2.makeTranslation(-px, 0, -pz));
  const M = jolt ? jolt.multiply(st.sagM) : st.sagM;
  for (const im of st.meshes) { im.matrix.copy(M); im.matrixWorld.copy(M); }
  if (st.down || st.sagK < 0.25) return;
  if (now >= st.creakT) {
    st.creakT = now + vrand(1.5, 3.0);
    world.onBuildingCritical?.(b, st.size);
    // (dust and a piece or two off the top of the side it leans to)
    const top = Math.max(st.sy, b.h * vrand(0.6, 0.95)), at = new THREE.Vector3(st.x + ax * half * 0.95, top, st.z + az * half * 0.95);
    _gritAt(world, at.x, at.y, at.z, 10, half * 0.6, 3, [0.08, 0.3], st.color, 1, { x: ax, z: az });
    world.spawnSmoke?.(at.clone(), 0.9 + st.size);
    if (Math.random() < 0.6) _stDebris(world, st, at.clone(), isMobile ? 1 : 2, ax, az, 4, half * 0.5);
  }
}
// Dust that rolls out from where a building, or a great piece of one, came down: a ring of puffs that widens over
// a second or two, down the streets and through the gaps: where a building still stands in its way there is none.
const _stWaveList = [];
let _stTrailT = -1;
function _stWave(world, x, z, r0, r1, dur, color) {
  if (_stWaveList.length >= (isMobile ? 2 : 6)) return;
  _stWaveList.push({ x, z, r0, r1, t0: world.time, dur, color, next: 0, k: Math.floor(vrand(0, 50)) });
}
function _stWaves(world, now) {
  const grid = world.buildingGrid;
  for (let i = _stWaveList.length - 1; i >= 0; i--) {
    const w = _stWaveList[i], u = (now - w.t0) / w.dur;
    if (u >= 1 || u < 0) { _stWaveList.splice(i, 1); continue; }
    if (now < w.next) continue;
    w.next = now + 0.085;
    const r = w.r0 + (w.r1 - w.r0) * (1 - (1 - u) * (1 - u));
    for (let n = 0; n < (isMobile ? 1 : 3); n++) {
      const a = (w.k++) * 2.39996, x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r;
      let blocked = !!(world.isWater && world.isWater(x, z));
      if (!blocked && grid && typeof grid.forEachNear === 'function') grid.forEachNear(x, z, 1, (b) => { if (!blocked && !b.destroyed && b.h > 3 && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) blocked = true; });
      if (blocked) continue;
      world.spawnDustBurst?.(new THREE.Vector3(x, 0, z), 2.2 + (1 - u) * 3.5, 2);
      if (!n && u < 0.6) _gritAt(world, x, 0.6, z, 5, 1.5, 4, [0.08, 0.3], w.color, 0, { x: Math.cos(a), z: Math.sin(a) });
    }
  }
}
function _resetStructs() {
  _stLater.length = 0; _stHeldHits.length = 0; _beamsClear();
  for (const P of _stPlans) P.b._stPlan = null;
  _stPlans.clear(); _stAheadList.length = 0; _stAheadT = -1; _stSince = 0;
  _stWaveList.length = 0; _stTrailT = -1;
  resetHero();
  for (const car of _stCarList.splice(0)) car.removeFromParent();
  while (_structs.length) _stDrop(_structs[0], false);
  _stRecs.length = 0; _stBare.length = 0; _stOwes = 0; _stChunks = 0; _stMeshes = 0; _stLast = null; _stMadeT = -1; _stDustT = -1;
  for (const im of _stInnerSpare.splice(0)) { im.material.dispose(); im.dispose(); }
  // (rooms and pieces a replay put back on the card)
  for (const [rc, geos] of _stInnerBack) _stInnerFree(rc.g, geos);
  for (const w of _stLetGo.splice(0)) { const g = w.deref(); if (g) { g.attributes = {}; g.dispose(); } }
  _stInnerAll.clear(); _stInnerBack.clear();
  dropRoomMaterial();
  for (const im of [..._barSpare.splice(0), ..._postSpare.splice(0)]) im.dispose();
  if (_chunkWorld) { _chunkWorld.dispose(); _chunkWorld = null; }
}
/** For tests and the debug overlay: the structures and their pieces. */
export function getStructStats() {
  return { structs: _structs.length, down: _structs.filter((s) => s.down).length, fading: _structs.filter((s) => s.fade >= 0).length, chunks: _stChunks, pieces: _stRecs.length,
    resting: _stRecs.filter((r) => r.restT >= 0 && r.fade < 0).length, held: _stRecs.filter((r) => r.held).length, steel: _structs.filter((s) => s.steel).length, steelAwake: _structs.filter((s) => s.steel && !s.steel.asleep).length, giving: _structs.filter((s) => s.work).length, moving: _stRecs.filter((r) => !r.dead && r.body && r.restT < 0 && r.fade < 0).length, meshes: _stMeshes, owed: _stOwes, cores: _structs.reduce((n, s) => n + s.cores.size, 0), engine: _chunkWorld ? _chunkWorld.engine : 'none', bodies: _chunkWorld ? _chunkWorld.count : 0 };
}
/** The piece of a building lying nearest (x, z) within reach that a kaiju could pick up: { x, z, r, take() }, or
 *  null. take(): the piece leaves the rigid-body world and follows the handle it returns (an Object3D for the hand
 *  to move, and to throw: grabThrow.js); when the handle leaves the scene (the throw has landed, the hand dropped
 *  it) the piece is a rigid body again where the handle left it, with the speed it had. */
export function nearestPiece(x, z, reach) {
  let best = null, bd = Infinity;
  for (const rec of _stRecs) {
    if (rec.dead || rec.held || rec.owed || rec.fade >= 0 || rec.restT < 0 || !rec.body || rec.mass < 0.25 || rec.mass > 9) continue;
    const d = Math.hypot(rec.body.x - x, rec.body.z - z) - rec.r;
    if (d < reach && d < bd) { bd = d; best = rec; }
  }
  if (!best) return null;
  const rec = best;
  return { x: rec.body.x, z: rec.body.z, r: rec.r, take() {
    if (rec.dead || rec.held || !rec.body) return null;
    const root = new THREE.Object3D();
    root.position.set(rec.body.x, rec.body.y, rec.body.z);
    root.updateMatrixWorld(true);
    // (the piece as it lies, about the handle)
    rec.held = { root, base: new THREE.Matrix4().makeTranslation(-rec.body.x, -rec.body.y, -rec.body.z).multiply(rec.M), last: root.position.clone(), vel: new THREE.Vector3() };
    if (_chunkWorld) _chunkWorld.removeBody(rec.body);
    rec.body = null; rec.restT = -1;
    root.userData.weighs = true; // (the hole it makes is its own weight's: _moveStructs)
    return root;
  } };
}
/** The broken pieces lying within r of (x, z): cb(x, y, z, size), size the radius about its middle. (The title match's
 *  camera keeps out from among them: they lie well outside the lot of the building they came from.) */
export function forEachPieceNear(x, z, r, cb) {
  for (const rec of _stRecs) {
    const b = rec.body;
    if (!b || rec.dead || rec.held || rec.fade >= 0 || rec.restT < 0) continue;
    const dx = b.x - x, dz = b.z - z;
    if (dx * dx + dz * dz < (r + rec.r) * (r + rec.r)) cb(b.x, b.y, b.z, rec.r);
  }
}
/** The pieces still moving, for tests: [{ y, speed, mass, age, held }]. */
export function getStructMoving(now = 0) {
  return _stRecs.filter((r) => !r.dead && r.body && r.restT < 0 && r.fade < 0).map((r) => ({ x: +r.body.x.toFixed(1), y: +r.body.y.toFixed(1), z: +r.body.z.toFixed(1), speed: +Math.hypot(r.body.vx, r.body.vy, r.body.vz).toFixed(2), mass: +r.mass.toFixed(1), age: +(now - r.t0).toFixed(1), hits: r.hits, held: !!(_chunkWorld && _chunkWorld.held(r.body)) }));
}
/** b's structure, for tests: { nx, ny, nz, standing (0..1), levels (standing), chunks, down, failing } or null. */
export function structOf(b) {
  const st = b._st;
  return st ? { nx: st.nx, ny: st.ny, nz: st.nz, cells: st.S.solidCount, standing: integrity(st.S), levels: standingLevels(st.S), chunks: st.chunks.size, down: st.down, failing: st.S.failing, type: st.S.type, st } : null;
}

// ---- The ground gives way (groundDamage.js): what lies on it goes down with it. The bodies, the heaps and the rest keep the
// flat street they were reckoned on (y 0); each is drawn as much lower as the ground is where it lies, and only while the ground
// there moves, or the thing itself does. So a heap sits in the pit its building made, and a stomp beside it takes it along.
let _G = null;                 // (this frame's world.ground, or null)
const _ruins = [];             // crushed low buildings as they lie: { slots: [{ im, idx, m, is }], caps, x, z, hw, hd, c, s, r }
const _lowAt = (x, z) => _G.heightAt(x, z) || 0;
/** A crushed low building has come to rest: how it lies on a whole street, to lay it otherwise when that gives way. */
function _ruinLies(f) {
  if (!f.b || f.b.onWater || (!f.slots.length && !f.body)) return;
  const ob = f.b.obb, keep = (im, idx) => { const m = new THREE.Matrix4(); im.getMatrixAt(idx, m); return { im, idx, m, is: m.elements[13] }; };
  const all = (f.slots || []).map((s) => keep(s.im, s.idx)); if (f.body) all.push(keep(f.body.im, f.body.idx));
  const hw = ob ? ob.hw : f.w / 2, hd = ob ? ob.hd : f.d / 2;
  _ruins.push({ slots: all, caps: (f.caps || []).map((i) => ({ i, m: getRuinCap(i, new THREE.Matrix4()) })), x: f.x, z: f.z, hw, hd, c: ob ? ob.c : 1, s: ob ? ob.s : 0, r: Math.hypot(hw, hd) });
}
const _lieM = new THREE.Matrix4(), _lieM2 = new THREE.Matrix4();
let _lieTurn = 0;
function _lieDown(now) {
  const boxes = _G && _G.stirring ? _G.stirring() : null, any = !!boxes && boxes.length > 0;
  updateRubbleHeaps(now, _G ? _lowAt : null, boxes);
  // (by turns: a box is given for half a second after it has come to rest, and the dust is thick)
  if (!any || (_lieTurn = (_lieTurn + 1) % 3)) return;
  // the small rubble
  for (const pool of _rubblePools.values()) for (const set of pool.sets.values()) {
    let moved = false;
    for (let i = 0, a = 0; i < set.count; i++, a += 4) {
      const x = set.at[a], z = set.at[a + 2]; if (set.at[a + 1] < -900 || !inBoxes(boxes, x, z, 0)) continue;
      const h = _lowAt(x, z), d = h - set.low[i]; if (Math.abs(d) < 0.003) continue;
      set.low[i] = h; set.at[a + 1] += d; moved = true;
      for (const m of set.all) m[i * 16 + 13] += d;
    }
    if (moved) { pool.dirty = true; if (!set.on) { set.on = true; _rubTouched.push(set); } }
  }
  const R = _boxRubble; // (and the boxes of a city without a kit)
  if (R && R.im.parent && R.low) {
    const m = R.im.instanceMatrix.array; let k = 0;
    for (let i = 0; i < R.im.count; i++) { const o = i * 16, x = m[o + 12], z = m[o + 14]; if (!inBoxes(boxes, x, z, 0)) continue; const h = _lowAt(x, z), d = h - R.low[i]; if (Math.abs(d) < 0.003) continue; m[o + 13] += d; R.low[i] = h; k++; }
    if (k) R.im.instanceMatrix.needsUpdate = true;
  }
  sinkHero((x, z) => inBoxes(boxes, x, z, 0), _lowAt);
  for (const car of _stCarList) { const p = car.position; if (!inBoxes(boxes, p.x, p.z, 0)) continue; const h = _lowAt(p.x, p.z); p.y += h - (car.userData.low || 0); car.userData.low = h; }
  // low buildings lying crushed: tipped as their lot is
  for (let k = _ruins.length - 1; k >= 0; k--) {
    const q = _ruins[k]; if (!inBoxes(boxes, q.x, q.z, q.r)) continue;
    const a = q.slots[0]; a.im.getMatrixAt(a.idx, _lieM2);
    if (Math.abs(_lieM2.elements[13] - a.is) > 1e-3) { _ruins.splice(k, 1); continue; } // (something else has been done with it: it stands again, or is gone)
    if (!lie(_G, q.x, q.z, q.hw, q.hd, q.c, q.s, _lieM, 0.22)) { if (!q.sunk) continue; _lieM.identity(); }
    { const e = _lieM.elements, lies = e[13] + e[1] * 31 + e[9] * 67; if (q.sunk && Math.abs(lies - q.lies) < 1e-4) continue; q.lies = lies; }
    q.sunk = true;
    for (const s of q.slots) { s.im.setMatrixAt(s.idx, _lieM2.multiplyMatrices(_lieM, s.m)); s.im.instanceMatrix.needsUpdate = true; if (s.im._matrixDirty !== undefined) s.im._matrixDirty = true; s.im.getMatrixAt(s.idx, _lieM2); s.is = _lieM2.elements[13]; }
    for (const c of q.caps) setRuinCap(c.i, _lieM2.multiplyMatrices(_lieM, c.m));
  }
  // the wreckage that stays of a tall one (one mesh each: as much lower as its blocks' places are now, on the whole)
  for (const w of _wrecks) {
    if (!w.at || !w.at.length || !inBoxes(boxes, w.x, w.z, w.r)) continue;
    let d = 0; for (const p of w.at) d += Math.min(0.15, _lowAt(p[0], p[1]) - p[2]);
    d /= w.at.length; if (Math.abs(d - w.low) < 0.003) continue;
    w.low = d; _fM.makeTranslation(0, d, 0);
    if (w.fade >= 0) continue;
    for (const im of w.meshes) { im.matrix.copy(_fM); im.matrixWorld.copy(_fM); }
    if (_core && w.cores.length) { for (const c of w.cores) _core.im.setMatrixAt(c.slot, _fM2.multiplyMatrices(_fM, c.m)); _coresMoved(); }
  }
}
/** The street gives way under what has come down of st: not for what still stands or hangs on its neighbours, and once more,
 *  deeper along the same cracks, when much of the rest has followed; and a last time when all of it lies, to what it weighs there. */
function _stGives(world, st, now) {
  st.giveT = now + 0.4;
  const had = st.gave || 0; if (had > 0.7) return;
  let up = st.S.standing, moves = 0;
  for (const rec of st.chunks.values()) if (rec.body && !rec.dead) { if (rec.body.y > Math.max(4.5, rec.r + 2.5)) up += rec.mass; if (rec.restT < 0) moves += rec.mass; }
  const share = 1 - Math.min(1, up / Math.max(1, st.S.solidCount)), last = had > 0 && !st.gaveLast && now - st.downT > 4 && moves < 0.03 * st.S.solidCount;
  if (share < had + (last ? 0.05 : had ? 0.25 : 0.15)) return;
  st.gave = share; if (last) st.gaveLast = true;
  fellOnStreet(world, { x: st.x, z: st.z, W: st.W, D: st.D, H: st.H, rot: st.rot, size: st.size, color: st.color, b: st.b, plan: st.plan, share, again: had > 0, quiet: last, load: loadOf(_bulkOf(st.b), st.S.solidCount * st.sx * st.sy * st.sz / (st.W * st.D * st.H)) });
}
/** What still stands of st goes down with its lot (only once it has come down: a standing building holds its ground). */
function _stLotSinks(st, dt) {
  const lot = _G && st.down ? _G.state ? _G.state(st.x, st.z, Math.max(st.W, st.D) * 0.5) : -1 : 0;
  if (_G && st.down && (lot < 0 || lot !== st.gyOn)) { const k = 0.35, h = (2 * _lowAt(st.x, st.z) + _lowAt(st.x + st.c * st.W * k, st.z - st.s * st.W * k) + _lowAt(st.x - st.c * st.W * k, st.z + st.s * st.W * k) + _lowAt(st.x + st.s * st.D * k, st.z + st.c * st.D * k) + _lowAt(st.x - st.s * st.D * k, st.z - st.c * st.D * k)) / 6; st.gy = (st.gy || 0) + (h - (st.gy || 0)) * Math.min(1, dt * 14); if (lot >= 0 && Math.abs(h - st.gy) < 0.002) { st.gy = h; st.gyOn = lot; } }
  if (!st.gy) return;
  // (whoever draws it sets its height anew: what was written here last is known by its value)
  // (...and the whole of it is gone through when it moves, when a mesh of it is new or at another height, and now and then)
  const L = st.meshes, a = L[0], z = L[L.length - 1], is = (im) => !im || im.matrix.elements[13] === im.userData.gyY;
  if (st.gyIs === st.gy && st.gyN === L.length && is(a) && is(z) && (!st.foot || is(st.foot[0])) && (!st.bars || is(st.bars)) && (st.gyTurn = (st.gyTurn || 0) + 1) % 8) return;
  st.gyIs = st.gy; st.gyN = L.length;
  const put = (im) => { const e = im.matrix.elements, u = im.userData; if (e[13] !== u.gyY) u.gyB = e[13]; const y = u.gyB + st.gy; if (y === u.gyY) return; e[13] = u.gyY = y; im.matrixWorld.copy(im.matrix); };
  for (const im of st.meshes) put(im);
  if (st.foot) for (const im of st.foot) put(im);
  if (st.bars) put(st.bars);
  if (_core && st.cores.size && Math.abs(st.gy - (st.gyC || 0)) > 0.004) { st.gyC = st.gy; _fM.makeTranslation(0, st.gy, 0); for (const c of st.cores.values()) if (c.id === 1) _core.im.setMatrixAt(c.slot, _fM2.multiplyMatrices(_fM, c.C0)); _coresMoved(); }
}
/** Where a loose piece is drawn: on the ground as it is under it, let down the more the nearer it is to the street, and tipped
 *  with the slope it lies on. rec.D is that (rec.M: where the bodies have it, on a flat street); true while it still moves. */
function _stLies(rec, dt) {
  const b = rec.body, g = rec.g || (rec.g = [0, 0, 0]);
  let h = 0, tx = 0, tz = 0;
  if (_G && b) {
    const near = THREE.MathUtils.clamp(1 - (b.y - rec.r - 1) / 14, 0, 1), p = rec.restT >= 0 ? rec.sole : null;
    if (p) { // (at rest: by the patch it stands on, or one lying in a narrow dent would hang over it)
      const a = p.hw * 0.75, d = p.hd * 0.75, at = (u, v) => _lowAt(p.x + p.c * u + p.s * v, p.z - p.s * u + p.c * v), m = at(0, 0), e = at(a, 0), w = at(-a, 0), n = at(0, d), o = at(0, -d);
      h = near * Math.max(Math.min(m, e, w, n, o) * 0.5 + (m * 2 + e + w + n + o) / 12, Math.min(m, e, w, n, o) * 0.8 + 0.2 * m);
      const su = THREE.MathUtils.clamp((e - w) / (2 * Math.max(0.6, a)), -0.2, 0.2), sv = THREE.MathUtils.clamp((n - o) / (2 * Math.max(0.6, d)), -0.2, 0.2);
      tx = p.c * su + p.s * sv; tz = p.c * sv - p.s * su;
    } else if (near > 0) {
      const a = Math.min(4, rec.r * 0.6), e = _lowAt(b.x + a, b.z), w = _lowAt(b.x - a, b.z), n = _lowAt(b.x, b.z + a), o = _lowAt(b.x, b.z - a);
      h = near * (0.25 * (e + w + n + o) * 0.6 + 0.4 * Math.min(e, w, n, o, _lowAt(b.x, b.z)));
      if (rec.restT >= 0) { tx = THREE.MathUtils.clamp((e - w) / (2 * a), -0.2, 0.2); tz = THREE.MathUtils.clamp((n - o) / (2 * a), -0.2, 0.2); }
    }
  } else if (!rec.held) return false; // (it sinks away: from where it is drawn)
  const k = Math.min(1, dt * 11), d0 = h - g[0], d1 = tx - g[1], d2 = tz - g[2], on = Math.abs(d0) + Math.abs(d1) + Math.abs(d2) > 0.003;
  if (on) { g[0] += d0 * k; g[1] += d1 * k; g[2] += d2 * k; } else { g[0] = h; g[1] = tx; g[2] = tz; }
  return on;
}
/** The matrix to draw a piece with. */
function _stDrawn(rec) {
  const g = rec.g; if (!g || (!g[0] && !g[1] && !g[2])) return rec.M;
  const D = rec.D || (rec.D = new THREE.Matrix4()), e = rec.M.elements;
  if (!g[1] && !g[2]) { D.copy(rec.M); D.elements[13] += g[0]; return D; }
  // (about the spot of street under its middle)
  const b = rec.body, x = b ? b.x : rec.gx ?? e[12], z = b ? b.z : rec.gz ?? e[14]; rec.gx = x; rec.gz = z;
  _fQ.setFromUnitVectors(_lieUp, _lieN.set(-g[1], 1, -g[2]).normalize());
  return D.makeTranslation(x, g[0], z).multiply(_lieM.makeRotationFromQuaternion(_fQ)).multiply(_lieM.makeTranslation(-x, 0, -z)).multiply(rec.M);
}
const _lieUp = new THREE.Vector3(0, 1, 0), _lieN = new THREE.Vector3();

/** Once a frame (a city animator): every fall, on game time. */
let _propNow = 0;
function _updateFalls(world) {
  const now = typeof world.time === 'number' ? world.time : 0;
  _G = groundOf(world);
  for (let i = _falls.length - 1; i >= 0; i--) {
    const f = _falls[i];
    if (!f.done) _seeded(f.rng || _rnd, () => _updateFall(world, f, Math.max(0, now - f.t0)));
    if (f.done) { _falls[i] = _falls[_falls.length - 1]; _falls.pop(); }
  }
  _updateStructs(world, now);
  _runBakes();
  _updateCriticals(world, now);
  _updateBurning(world, now);
  _updateMains(world, now);
  _wreckFiresSpread(world, now);
  tickGrit(now);
  tickFallingProps(Math.min(0.1, Math.max(0, now - _propNow))); _propNow = now;
  tickRuinFx(world, now);
  tickFallGround(world, now); _lieDown(now);
  _updateWrecks(now);
  _updateDamage(world, now);
  _updateFires(world, now);
}
/** A new city: the old one's falls are dropped with it (their bands freed; its instances are gone already). */
function _resetFalls() {
  _resetStructs();
  for (const f of _falls) _endFall(f, false);
  for (const j of _bakes) for (const k of j.keep) _freeBlock(k);
  _bakes.length = 0;
  while (_dmgs.length) _dropDamage(_dmgs[0].b, false);
  _falls.length = 0; _fallMeshes = 0; _dmgMeshes = 0; _squashN = 0;
  for (const c of _crits.splice(0)) c.b._crit = null;
  for (const c of _burning.splice(0)) c.b._burn = null;
  _mains.length = _burst = 0;
  _burnLastNow = null;
  resetGrit();
  resetRuinFx(); resetFallGround(); _ruins.length = 0; _G = null;
  for (const rec of _wrecks) _dropWreck(rec);
  _wrecks.length = 0; _dropCores(); _dropFires(); _dropScorch();
  for (const m of _wreckMats.values()) m.dispose();
  _wreckMats.clear(); _dropPieces(); _fallVAO.clear();
  // (the flying chunks are kept for the next city: one that still named its building kept the whole old city in memory)
  for (const l of _debrisPool.values()) for (const m of l) m._of = null;
  for (const m of _boxDebrisPool) m._of = null;
  _waterAt = null; setGroundWater(null); // (nor its water test, which was made among its buildings and keeps them all)
}

// ---- The falls' shaders, behind the loading screen (stageDestruction, below).
// A building coming down is drawn with materials nothing standing in the city has: its
// bands and blocks (a clone of the building's own material, which may not keep all of its
// program's options), a damaged building's walls drawn from both sides, the wreckage's
// vertex colours, the insides, the flames, the burnt ground, and the shadows of all that.
// Each was first met by the driver on the frame the first such building was hit: 100-320 ms
// a program on ANGLE/D3D11 (measured, RTX 4060), up to four times a run in Tokyo. So one of
// each is drawn in the warm frame, made from the materials the buildings of THIS city have,
// with the geometry they will have in play (the driver builds a vertex shader per attribute
// layout). The materials are kept for as long as the city stands (the pool of pieces): a
// program whose last material is disposed is deleted, and the damaged walls' one was linked
// again for every building hit after the last damaged one had fallen.
/** Stages them; returns what to call once the warm frame is drawn. */
function _stageFalls(stage, scene, buildings) {
  _makeCores(scene); _makeFires(scene); _makeScorches(scene);   // (in the scene for good, hidden until there is something in them)
  const t0 = performance.now(), pieces = [], wrecks = [], tagged = [], seen = new Set(), made = new Map();
  const wreckG = new THREE.BufferGeometry();   // (as _bakeWreck makes them)
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) wreckG.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n));
  for (const b of buildings) for (const sl of b._glbSlots || b._warmSlots || []) { // (_warmSlots: levels/oneMesh.js)
    if (sl.im.isKit) { if (seen.has('kit')) continue; seen.add('kit'); } // (each building has its own, all alike, and it is only made when asked for)
    const { material: mat, geometry: g } = sl.im;
    if (seen.has(sl.im) || sl.im.userData.lodFar || !mat || Array.isArray(mat)) continue;
    seen.add(sl.im);
    const like = _pieceKey(mat);
    let layout = '';
    for (const k in g.attributes) { const a = g.attributes[k]; layout += `|${k}${a.itemSize}${a.array.constructor.name}${a.normalized}`; }
    if (seen.has(mat.uuid + layout)) continue;
    seen.add(mat.uuid + layout);
    // (one of each program and layout there is; more of them, up to what can be in the scene at once, fill the pool)
    const first = !seen.has(like + layout), s = { im: sl.im, m0: new THREE.Matrix4() };
    seen.add(like + layout);
    sl.im.getMatrixAt(sl.idx, s.m0);
    _readyNear([s]);
    for (const both of [false, true]) {
      const n = made.get(like + both) || 0;
      if (!first && n >= (both ? _DMG_MESHES : _FALL_PIECE_MESHES)) continue;
      made.set(like + both, n + 1);
      const im = _takePiece(s, both);
      im.userData.carve.uCarveMode.value = 0;
      if (!isMobile && sl.im.castShadow) _castPiece(im);
      pieces.push(im); stage.add(im);
      // (and as a loose piece of a structure is drawn, with its tag: a layout of its own, 20 to 50 ms in the first punch)
      if (both && first && !isMobile) {
        const tg = _ownVAO(s.g), t = new THREE.InstancedMesh(tg, im.material, 1);
        tg.attributes.aPiece = new THREE.InstancedBufferAttribute(new Float32Array(2), 2);
        t.instanceMatrix = s.at; t.matrixAutoUpdate = false; t.castShadow = im.castShadow; t.receiveShadow = im.receiveShadow; t.customDepthMaterial = im.customDepthMaterial;
        tagged.push(t); stage.add(t);
      }
    }
    _doneNear([s]);
    // (one wreck material of each program: a city has up to ~1,800 building materials, and the rest cost a few
    // tenths of a millisecond each when their wreck is first drawn, not a link)
    const wreck = like;
    if (seen.has(wreck)) continue;
    seen.add(wreck);
    const im = new THREE.InstancedMesh(wreckG, _wreckMat(mat), 1);
    im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = sl.im.receiveShadow;
    wrecks.push(im); stage.add(im);
  }
  // (the bars of a tower's frame)
  const bars = isMobile ? null : _barTake();
  if (bars) { bars.setMatrixAt(0, _barM.makeScale(0.1, 0.1, 0.1)); bars.count = 1; bars.instanceMatrix.needsUpdate = true; stage.add(bars); }
  // (the insides of a building with a structure, _stInnerTake: one program, drawn once here)
  let innerG = null, innerIm = null;
  if (!isMobile) {
    innerG = roomStub();
    innerIm = _stInnerTake(innerG, new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 16));
    innerIm.userData.carve.uCarveMode.value = 0;
    stage.add(innerIm);
    const tg = _ownVAO(innerG), t = new THREE.InstancedMesh(tg, innerIm.material, 1);
    tg.attributes.aPiece = new THREE.InstancedBufferAttribute(new Float32Array(2), 2);
    t.instanceMatrix = innerIm.instanceMatrix; t.matrixAutoUpdate = false; t.receiveShadow = true;
    tagged.push(t); stage.add(t);
  }
  console.log(`[prewarm:falls] ${pieces.length} pieces, ${wrecks.length} wreck materials staged in ${(performance.now() - t0).toFixed(0)} ms`);
  return () => {
    if (bars) _barGive(bars);
    if (innerIm) { _stGive(innerIm); innerG.dispose(); }
    for (const im of pieces) _givePiece(im);
    // (their tag goes, and their vertex array: the vertices are the models')
    for (const t of tagged) { t.removeFromParent(); const g = t.geometry; g.attributes = { aPiece: g.attributes.aPiece }; g.index = null; g.dispose(); _vaoCopies.delete(g); }
    for (const im of wrecks) { im.removeFromParent(); im.dispose(); }
    wreckG.dispose();
  };
}

// --------------- GLB building system ---------------
const _glbTemplates = new Map();

/** Fetch a GLB via the asset cache, then parse with GLTFLoader. */
// GPU-compressed building textures (desktop). Their unpacker is served with the
// game (assets/basis: three r160's own copy; with another one, raise ASSET_VERSION); unpkg.com is the spare, asked only when that one does not arrive.
const KTX2_UNPACKER = './assets/basis/', KTX2_SPARE = 'https://unpkg.com/three@0.160.0/examples/jsm/libs/basis/';
const KTX2_WAITS = [500, 2000, 5000];
async function _unpackerFile(name) {
  for (let n = 0; ; n++) {
    try { return await cachedFetch(KTX2_UNPACKER + name, { fresh: n > 0 }); } catch (e) { console.warn('[KTX2] texture unpacker, trying the spare:', e.message); }
    try {
      const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 30000);
      try { const r = await fetch(KTX2_SPARE + name, { signal: ctl.signal }); if (r.ok) return await r.arrayBuffer(); } finally { clearTimeout(stop); }
    } catch (e) { /* (the next go) */ }
    if (n >= KTX2_WAITS.length) throw new Error('texture unpacker not to be had: ' + name);
    await new Promise((r) => setTimeout(r, KTX2_WAITS[n]));
  }
}
// KTX2Loader fetches the unpacker itself, once a visit: a request that failed left every building of the visit without its
// pictures (GLTFLoader takes one that cannot be unpacked for one that is not there), and a line cut halfway through it held
// the page for ever. So the game fetches it, as it does its models: with a time limit, more goes, and kept for the next visit.
function _bringUnpacker(k, manager) {
  const init = k.init.bind(k), at = {};
  manager.setURLModifier((u) => at[u] || u);
  k.setTranscoderPath(KTX2_UNPACKER);
  let ready = null;
  k.init = () => (ready ??= Promise.all(['basis_transcoder.js', 'basis_transcoder.wasm'].map(async (f) => { at[KTX2_UNPACKER + f] = URL.createObjectURL(new Blob([await _unpackerFile(f)])); }))
    .then(init).then(() => { for (const u of Object.values(at)) URL.revokeObjectURL(u); })
    .catch((e) => { setTimeout(() => { ready = null; k.transcoderPending = null; }, 10000); throw e; })); // (models read later ask again)
  return k;
}
export function enableKTX2(renderer) {
  try {
    const manager = new THREE.LoadingManager(), k = _bringUnpacker(new KTX2Loader(manager).detectSupport(renderer), manager);
    _glbLoader.setKTX2Loader(k);
    setKTX2Enabled(true);
    return k;
  } catch (e) {
    console.warn('[KTX2] unavailable, using JPEG textures:', e.message);
    return null;
  }
}

// fresh=true asks the server again, past every stored copy (retry).
function _cachedGLB(url, fresh = false) {
  return cachedFetch(url, { fresh }).then((buf) => withParseSlot(() =>
    new Promise((resolve, reject) => _glbLoader.parse(buf, '', resolve, reject))
  )).then((gltf) => { normalizeGLTFMaterials(gltf.scene); return gltf; });
}

/** Building GLB urls a level loads. */
function _levelBuildingGLBs(level) {
  return level === 'range' ? rangeBuildingGLBs() : level === 'first' ? firstBuildingGLBs() : level === 'chicago' ? chicagoBuildingGLBs() : (MAP_LEVELS[level] || MAP_LEVELS.tokyo).buildings();
}

const _glbAsked = new Map(); // url -> promise, while a building's model is on its way
function _loadBuilding(url) {
  // Two more goes per template: a flaky fetch/decode shouldn't cost a building. At the same file, straight from the
  // server: the published site has one copy of a model for each kind of device (tools/build_site.mjs).
  const loadOnce = (waits = [400, 2000]) => _cachedGLB(url, waits.length < 2).catch((err) => {
    if (isCodeBug(err) || err.busy || !waits.length) throw err; // (a retry can't fix our own code, and a busy server has been waited for: assetCache.js)
    console.warn('[BuildingGLB] retrying', url, err.message);
    return new Promise((r) => setTimeout(r, waits[0])).then(() => loadOnce(waits.slice(1)));
  });
  if (!_glbAsked.has(url)) _glbAsked.set(url, loadOnce().then((gltf) => {
    const s = gltf.scene;
    s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    tipLeaves(url, s);
    _glbTemplates.set(url, { scene: s, box: new THREE.Box3().setFromObject(s) });
    return _attachLod1(url, s); // listed buildings only (Chicago landmarks, L track)
  }).then(() => true, (err) => { reportLoadError('BuildingGLB', url, err); return false; }).finally(() => _glbAsked.delete(url)));
  return _glbAsked.get(url);
}
const _buildingsLeft = (level) => [...new Set(_levelBuildingGLBs(level))].filter((u) => _glbAsked.has(u) || !_glbTemplates.has(u));

/** Load the level's unique building GLB templates (already-loaded ones are skipped, those on their way waited for). Returns how many did not come. */
export function loadBuildingTemplates(onProgress, level = 'tokyo') {
  const left = _buildingsLeft(level);
  let loaded = 0;
  return Promise.all(left.map((url) => _loadBuilding(url).then((ok) => {
    loaded++;
    if (onProgress) onProgress(loaded, left.length, ok ? url.split('/').pop().replace('.glb', '') : 'error');
    return ok;
  }))).then((ok) => ok.filter((k) => !k).length);
}
/** What did not arrive of a level's models: how many of the trees, street things and vehicles its city is built with, what share of
 *  its buildings (set: those of the level, or the test range's), and whether its walkers. */
export function missingModels(level, set = level) {
  const street = [..._levelCars(level).filter((c) => !_carTemplates.some((t) => t.url === c.url)), ...(GLB_CONTENT ? [..._treesLeft(), ..._levelProps(level).filter((p) => !_propTemplates.has(p.name))] : [])].length;
  return { street, buildings: _buildingsLeft(set).length / Math.max(1, new Set(_levelBuildingGLBs(set)).size), walkers: GLB_CONTENT && !_pedTemplate };
}
/** The same behind the menu, a few at a time for as long as go() says so. */
export async function readBuildingsAhead(level, go, at = 3) {
  const left = _buildingsLeft(level);
  await Promise.all(Array.from({ length: at }, async () => { while (left.length && go()) { await _loadBuilding(left.shift()); await _breath(); } }));
}

/** Let go of the models only cities outside keep use: a session that went round all six held ~12,000 textures
 *  (3 GB on the graphics card and more in the page). Called between a teardown and the next buildCity, with nothing
 *  of them in the scene; a city played again later parses its files again from the browser's own store. */
export function releaseLevels(keep) {
  const of = (list) => new Set(keep.flatMap(list)), t0 = performance.now();
  let n = 0;
  const free = (url, scene) => {
    n++;
    _lod1Attached.delete(url);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const far = _lod1ByGeom.get(o.geometry);
      if (far) { _lod1ByGeom.delete(o.geometry); far.dispose(); }
      o.geometry.dispose();
      // (the materials are not disposed: that would drop their shader programs, which the next city links to)
      for (const m of [].concat(o.material)) for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
    });
  };
  const buildings = of(_levelBuildingGLBs), props = of((l) => _levelProps(l).map((p) => p.name)), cars = of((l) => _levelCars(l).map((c) => c.url));
  for (const [url, t] of _glbTemplates) if (!buildings.has(url)) { _glbTemplates.delete(url); free(url, t.scene); }
  for (const [name, t] of _propTemplates) if (!props.has(name)) { _propTemplates.delete(name); _propLoading.delete(name); free(t.url, t.scene); }
  for (let i = _carTemplates.length - 1; i >= 0; i--) {
    const t = _carTemplates[i];
    if (!t.levels || cars.has(t.url)) continue;
    _carTemplates.splice(i, 1); _carLoading.delete(t.url); free(t.url, t.scene);
  }
  for (let i = _debrisTemplates.length - 1; i >= 0; i--) {
    const t = _debrisTemplates[i];
    if (t.set === 'default' || keep.includes(t.set)) continue;
    _debrisTemplates.splice(i, 1);
    for (const u of LEVEL_DEBRIS[t.set]) _debrisLoaded.delete(t.set + '|' + u);
    for (const k of [t, ...(_tinted.get(t)?.values() || [])]) {
      _debrisPool.delete(k);
      for (const { im } of _rubblePools.get(k)?.parts || []) { im.removeFromParent(); im.dispose(); }
      _rubblePools.delete(k);
    }
    _tinted.delete(t);
    free('', t.scene);
  }
  if (n) console.log(`[city] ${n} models of other cities let go in ${(performance.now() - t0).toFixed(0)} ms`);
}

// --------------- Debris GLB system ---------------
const DEBRIS_GLB_BASE = './assets/debris/';
// v2 textured debris kit (<=4.5k tris each); the old set loads only if none do
const DEBRIS_GLBS = [
  DEBRIS_GLB_BASE + 'debris_facade_windows.glb',
  DEBRIS_GLB_BASE + 'debris_rebar_slab.glb',
  DEBRIS_GLB_BASE + 'debris_ibeam.glb',
  DEBRIS_GLB_BASE + 'debris_glass_shards.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_a.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_b.glb',
];
const DEBRIS_GLBS_FALLBACK = [
  DEBRIS_GLB_BASE + 'debris_slab_1.glb',
  DEBRIS_GLB_BASE + 'debris_twisted_1.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_1.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_2.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_3.glb',
  DEBRIS_GLB_BASE + 'debris_chunk_1.glb',
];
const _debrisTemplates = [];  // array of { scene, box, set } after loading
// A level's own debris (DC: marble and limestone chunks), used there instead of
// the concrete / rebar kit; set by buildCity
const LEVEL_DEBRIS = Object.fromEntries(Object.entries(MAP_LEVELS).filter(([, v]) => v.debris.length).map(([k, v]) => [k, v.debris]));
// (Chicago is of brick, limestone and steel as New York is, and shares its pieces: the plain kit's painted concrete and
// blue glass lay about the Loop like slices of cake)
LEVEL_DEBRIS.chicago = NYC_DEBRIS_GLBS.filter((u) => !/glazed/.test(u));
const _debrisLoaded = new Map(); // set|url -> promise (two levels may share a piece)
let _debrisSet = 'default';
// Phone LOW's procedural chunks and rubble take the building's colour; a
// level may tint them instead (DC: stone, not brick / glass)
let _boxDebrisTint = null;

/** The shared debris kit, plus the level's own (call again for a level picked later). */
let _laterDebris = false;
let _plainDebris = null;
export async function loadDebrisTemplates(level = 'tokyo') {
  // (the first visit's street plays on the city's own pieces; the picture of the rooms and the plain kit come once it is played)
  const later = globalThis.__taste?.on && globalThis.__taste.later;
  if (later && !_laterDebris) { _laterDebris = true; later(() => { loadDebrisTemplates(level); }); return _loadDebrisList(LEVEL_DEBRIS[level], level); }
  if (!isMobile) loadRoomAtlas('./' + ROOM_ATLAS);   // (the picture of what is inside buildings: not waited for)
  await (_plainDebris ??= Promise.all([_loadDebrisList(DEBRIS_GLBS), loadHeldRubble()])
    .then(() => (_debrisTemplates.some((t) => t.set === 'default') ? null : _loadDebrisList(DEBRIS_GLBS_FALLBACK)))
    .then(() => { if (!_heldRubbleLoad || DEBRIS_GLBS.some((u) => !_debrisLoaded.has('default|' + u))) _plainDebris = null; })); // (asked for again at the next START)
  if (LEVEL_DEBRIS[level]) await _loadDebrisList(LEVEL_DEBRIS[level], level);
}

function _loadDebrisList(list, set = 'default') {
  const once = (url, load) => { const key = set + '|' + url; if (!_debrisLoaded.has(key)) _debrisLoaded.set(key, load()); return _debrisLoaded.get(key); };
  return Promise.all(list.map((url) => once(url, () =>
    _cachedGLB(url).then((gltf) => {
      const s = gltf.scene;
      s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      // (the plain concrete of the shared kit takes a building's stone in flight: _pickDebrisTemplate)
      _debrisTemplates.push({ scene: s, box: new THREE.Box3().setFromObject(s), set, low: /brick|wood|siding|victorian|planks|roof_tiles/.test(url), tall: /curtain|steel_beam|balcony|concrete_slab/.test(url), stone: /concrete|rebar_slab|chunk|slab/.test(url) });
    }).catch((err) => {
      reportLoadError('DebrisGLB', url, err);
      _debrisLoaded.delete(set + '|' + url);
    })
  )));
}

/** A debris template for the level in play; tint (0xRRGGBB, a level's own
 *  kit only): the fallen building's stone, as a tinted copy of the template
 *  (made once per template and stone: same program, its own material). */
let _builtH = 0; // (how tall the building was that is coming down: brick and timber of a house, glass and steel of a tower)
function _pickDebrisTemplate(tint = null, flying = false) {
  if (_debrisTemplates.length === 0) return null;
  const own = _debrisTemplates.filter((t) => t.set === _debrisSet);
  const list = own.length ? own : _debrisTemplates.filter((t) => t.set === 'default');
  let tpl = list[Math.floor(Math.random() * list.length)] || null;
  for (let k = 0; k < 3 && tpl && _builtH && (_builtH > 13 ? tpl.low : _builtH < 7 ? tpl.tall : false); k++) tpl = list[Math.floor(Math.random() * list.length)];
  if (!tpl || tint == null) return tpl;
  if (tpl.set !== 'default') return _tintedDebris(tpl, tint);
  // The shared kit: its concrete takes the building's stone while it flies (a few stones per
  // piece at most: each is a material of its own, so a draw of its own); glass, steel and
  // the window panel stay as they are, and so does the rubble left on the ground.
  if (!flying || !tpl.stone) return tpl;
  const hex = tint & 0xe0e0e0 | 0x101010, byHex = _tinted.get(tpl);   // (3 bits a channel)
  return byHex && byHex.size >= 6 && !byHex.has(hex) ? tpl : _tintedDebris(tpl, hex);
}
// The level kit is authored in marble: other stones scale its colour by stone / marble
const DEBRIS_MARBLE = new THREE.Color(0xd6d0c4);
const _tinted = new Map(); // template -> Map(hex -> tinted template)
function _tintedDebris(tpl, hex) {
  let byHex = _tinted.get(tpl);
  if (!byHex) _tinted.set(tpl, (byHex = new Map()));
  let t = byHex.get(hex);
  if (!t) {
    const c = new THREE.Color(hex), k = [c.r / DEBRIS_MARBLE.r, c.g / DEBRIS_MARBLE.g, c.b / DEBRIS_MARBLE.b];
    const scene = tpl.scene.clone(true), mats = new Map();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!mats.has(o.material)) { const m = o.material.clone(); m.color.setRGB(m.color.r * k[0], m.color.g * k[1], m.color.b * k[2]); mats.set(o.material, m); }
      o.material = mats.get(o.material);
    });
    t = { scene, box: tpl.box, set: tpl.set, tint: hex };
    byHex.set(hex, t);
  }
  return t;
}

// Flying chunks are reused: a chunk the game has dropped (expired, trimmed or
// swept by a restart: no parent any more) flies again instead of a fresh
// tpl.scene.clone(true) per chunk, 16-25 per collapse. Its template geometry
// and materials were always shared; what is saved is the Object3D tree.
const _debrisPool = new Map(); // tpl -> clones made so far
function _cloneDebris(targetSize, tpl = _pickDebrisTemplate()) {
  if (!tpl) return null;
  let list = _debrisPool.get(tpl);
  if (!list) _debrisPool.set(tpl, (list = []));
  let root = null;
  for (let i = 0; i < list.length; i++) if (!list[i].parent) { root = list[i]; break; }
  if (!root) {
    root = tpl.scene.clone(true);
    // Flying chunks are small and fast: skip the shadow pass (it doubled
    // their draw calls in multi-collapse storms). Ground rubble still receives.
    root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    list.push(root);
  }
  const rawSize = Math.max(
    tpl.box.max.x - tpl.box.min.x,
    tpl.box.max.y - tpl.box.min.y,
    tpl.box.max.z - tpl.box.min.z,
  );
  const s = rawSize > 0 ? targetSize / rawSize : 1;
  root.scale.setScalar(s);
  root.userData.lump = 0.3 * targetSize * targetSize * targetSize; root._of = null; // (u3 of it: what it weighs as it lands, game.js)
  return root;
}

// The rubble the kaiju tears out of a heap and throws is seen close, in the hand: it gets the
// detailed broken-concrete models (the kit's flying chunks are 100-300 triangle blocks, made
// to be seen small and for a second). Loaded with the debris kit, behind the loading screen.
const HELD_RUBBLE_GLBS = [
  DEBRIS_GLB_BASE + 'debris_chunk_1.glb',
  DEBRIS_GLB_BASE + 'debris_concrete_3.glb',
];
const _heldRubble = []; // { scene, box }
let _heldRubbleLoad = null;
export function loadHeldRubble() {
  return _heldRubbleLoad || (_heldRubbleLoad = Promise.all(HELD_RUBBLE_GLBS.filter((url) => !_heldRubble.some((t) => t.url === url)).map((url) =>
    _cachedGLB(url).then((gltf) => {
      const s = gltf.scene;
      s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      s.updateMatrixWorld(true);
      _heldRubble.push({ url, scene: s, box: new THREE.Box3().setFromObject(s) });
    }).catch((err) => { reportLoadError('DebrisGLB', url, err); _heldRubbleLoad = null; }))));
}

/** A hunk of rubble for the kaiju to tear out of a heap and throw: a broken mass of concrete,
 *  centred on its origin and about 2 x radius across, with a lesser piece or two bedded into
 *  it so no two are alike. Null until loadHeldRubble() has a model (the caller has a
 *  stand-in). Its own clones; geometry and materials are the templates'. */
export function makeRubbleChunk(radius, every = false) { // (every: one of each kind there is, for the warm-up)
  if (!_heldRubble.length) return null;
  const pick = () => _heldRubble[Math.floor(Math.random() * _heldRubble.length)];
  const group = new THREE.Group(), _sz = new THREE.Vector3(), _c = new THREE.Vector3();
  const piece = (tpl, size, x, y, z) => {
    const m = tpl.scene.clone(true);
    tpl.box.getSize(_sz); tpl.box.getCenter(_c);
    const s = size / (Math.max(_sz.x, _sz.y, _sz.z) || 1);
    const holder = new THREE.Group();   // (turned about the piece's own middle)
    m.scale.multiplyScalar(s); m.position.sub(_c).multiplyScalar(s);
    holder.add(m);
    holder.position.set(x, y, z);
    holder.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    group.add(holder);
  };
  const r = radius;
  if (every) { for (const t of _heldRubble) piece(t, r, 0, 0, 0); return group; }
  piece(pick(), r * 2.1, 0, 0, 0);
  const n = 2 + (Math.random() < 0.5 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.28, e = (Math.random() - 0.5) * 1.4, d = r * (0.22 + Math.random() * 0.18);
    piece(pick(), r * (1.3 + Math.random() * 0.5), Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d);
  }
  return group;
}

// The procedural stand-ins (no debris GLBs: phone LOW). Each chunk and each
// rubble piece used to be a Mesh with its own BoxGeometry and its own
// MeshStandardMaterial: a draw each (rubble for the rest of the run: 3-4 more
// draws per collapsed building, forever) and a program lookup per new
// material. Chunks now share one unit box and one material per body colour,
// so carBatch draws them instanced; rubble is one InstancedMesh.
const _G_BOX = new THREE.BoxGeometry(1, 1, 1);
markShared(_G_BOX);
const _boxMats = new Map(); // body colour (5 bits a channel) -> material
function _boxMat(color) {
  const key = ((color.r * 31) | 0) << 10 | ((color.g * 31) | 0) << 5 | ((color.b * 31) | 0);
  let m = _boxMats.get(key);
  if (!m) {
    if (_boxMats.size >= 24) return _boxMats.values().next().value; // a damaged building's darkened shade: close enough
    m = new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.95 });
    _boxMats.set(key, m);
  }
  return m;
}
const _boxDebrisPool = [];
function _boxDebris(color, w, h, d) {
  let m = null;
  for (let i = 0; i < _boxDebrisPool.length; i++) if (!_boxDebrisPool[i].parent) { m = _boxDebrisPool[i]; break; }
  if (!m) {
    m = new THREE.Mesh(_G_BOX, _boxMat(color));
    m.castShadow = false;
    _boxDebrisPool.push(m);
  }
  m.material = _boxMat(color);
  m.scale.set(w, h, d); m.userData.lump = w * h * d; m._of = null;
  return m;
}
const BOX_RUBBLE_CAP = 360; // pieces kept (oldest overwritten): ~100 collapsed buildings
let _boxRubble = null;
function _placeBoxRubble(scene, color, w, h, d, x, y, z, rx, ry, rz) {
  let R = _boxRubble;
  if (!R) {
    const im = new THREE.InstancedMesh(_G_BOX, new THREE.MeshStandardMaterial({ roughness: 1.0 }), BOX_RUBBLE_CAP);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BOX_RUBBLE_CAP * 3), 3);
    im.count = 0;
    // Permanent + low: receive shadows only (no shadow-pass draw).
    im.castShadow = false; im.receiveShadow = true;
    im.frustumCulled = false; // instances span the whole city
    im.userData.rubblePool = true; im.userData.vfxPool = true; // (kept through a restart: game.js _teardownScene)
    R = _boxRubble = { im, next: 0, low: new Float32Array(BOX_RUBBLE_CAP) };
  }
  if (R.im.parent !== scene) { R.next = 0; R.im.count = 0; scene.add(R.im); } // new city / after a restart swept it
  const i = R.next;
  R.next = (R.next + 1) % BOX_RUBBLE_CAP;
  R.im.count = Math.min(BOX_RUBBLE_CAP, Math.max(R.im.count, i + 1));
  _rubQ.setFromEuler(_rubE.set(rx, ry, rz));
  const low = R.low[i] = _G && !(_waterAt && _waterAt(x, z)) ? _lowAt(x, z) : 0;
  _rubM.compose(_rubP.set(x, y + low, z), _rubQ, _rubS.set(w, h, d));
  R.im.setMatrixAt(i, _rubM);
  R.im.setColorAt(i, color);
  R.im.instanceMatrix.needsUpdate = true;
  R.im.instanceColor.needsUpdate = true;
}

// Permanent ground rubble, instanced per debris template: one
// InstancedMesh per template sub-mesh (shared geometry, so the template
// stays its owner; its own copy of the material, since flying debris draws
// the template's material un-instanced and a material drawn both ways has
// its program re-resolved on every draw). Rubble used to be 3-4 cloned
// meshes per collapse that never went away (and cast shadows). Each
// instance matrix is rubbleTransform x the sub-mesh's transform inside the
// template. A level's own kit takes the fallen building's stone: the colour
// of the instance (a tinted template used to be a pool of its own: ~90 of
// them in a fight, a draw and a material switch each, and each made on the
// frame of the first collapse in that stone, 1-4 ms). Every instance is kept
// in pool.sets (one set per stone); cullRubble() packs the ones in view into
// the InstancedMeshes each frame (late game: ~960 pieces of ~4k tris
// city-wide, mostly off screen). After an in-place restart sweeps the IMs
// out of the scene, the next placement re-adds them with their sets empty.
const RUBBLE_CAP = 400; // instances per template and stone (oldest overwritten)
const _rubblePools = new Map(); // tpl -> { parts: [{ im, local }], sets: Map(stone | null -> { k, next, count, at, all }), cap }
const _rubM = new THREE.Matrix4();
const _rubQ = new THREE.Quaternion();
const _rubE = new THREE.Euler();
const _rubP = new THREE.Vector3();
const _rubS = new THREE.Vector3();
const _rubW = new THREE.Matrix4();
const _rubSph = new THREE.Sphere();
function _rubblePool(tpl, scene) {
  let pool = _rubblePools.get(tpl);
  if (!pool) {
    tpl.scene.updateMatrixWorld(true);
    const parts = [];
    tpl.scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.material.name || '', tile = /brick/.test(name) && o.material.normalMap ? 3 : /limestone|sandstone|terracotta|marble/.test(name) && !/flutes/.test(name) ? 2 : 1;
      const im = new THREE.InstancedMesh(o.geometry, dustyMaterial(o.material.clone(), { tile }), RUBBLE_CAP);
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (tpl.set !== 'default') (im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(RUBBLE_CAP * 3), 3)).setUsage(THREE.DynamicDrawUsage);
      im.castShadow = false;   // permanent, low and static: receive only
      im.receiveShadow = true;
      im.frustumCulled = false; // instances span the whole city
      im.userData.rubblePool = true; im.userData.vfxPool = true; // (as the box pieces: freed by a restart, its geometry's vertex array went on drawing the last run's places)
      parts.push({ im, local: o.matrixWorld.clone() });
    });
    // Bounding sphere of the whole template, for the per-instance cull
    const sphere = tpl.box.getBoundingSphere(new THREE.Sphere());
    pool = { parts, sets: new Map(), sphere, cap: RUBBLE_CAP };
    _rubblePools.set(tpl, pool);
  }
  if (pool.parts.length && pool.parts[0].im.parent !== scene) {
    for (const set of pool.sets.values()) set.next = set.count = 0;
    pool.dirty = true;
    for (const pt of pool.parts) { pt.im.count = 0; pt.im.visible = true; scene.add(pt.im); }
  }
  return pool;
}
/** The pieces of one stone in a pool (tint: 0xRRGGBB, or null: as the model is). */
function _rubbleSet(pool, tint) {
  let set = pool.sets.get(tint);
  if (!set) {
    const c = tint == null ? null : new THREE.Color(tint);   // (as _tintedDebris)
    const k = c ? [c.r / DEBRIS_MARBLE.r, c.g / DEBRIS_MARBLE.g, c.b / DEBRIS_MARBLE.b] : [1, 1, 1];
    pool.sets.set(tint, set = { k, next: 0, count: 0, room: 0, on: false, at: null, low: null, all: pool.parts.map(() => null) });
  }
  if (set.next >= set.room) {
    const room = Math.min(RUBBLE_CAP, Math.max(16, set.room * 2)), grow = (old, w) => { const a = new Float32Array(room * w); if (old) a.set(old); return a; };
    set.at = grow(set.at, 4); set.low = grow(set.low, 1); set.all = set.all.map((m) => grow(m, 16)); set.room = room;
  }
  return set;
}
/** How a piece comes to rest: a thin one (a length of wall, a slab, a window bay) on its face, now and then propped at an
 *  angle; a block or a beam any way up. Writes _rubQ from the turn asked for; returns how far its lowest point is under
 *  its origin (for a piece of scale 1). They used to stand on their feet as modelled: the ruins were full of upright walls. */
let _waterAt = null; // (the city's own test, set with the city and again as something falls)
export function setCityWater(fn) { _waterAt = fn || null; setGroundWater(_waterAt); }
const _layQ = new THREE.Quaternion(), _layE = new THREE.Euler(), _layS = new THREE.Vector3(), _layV = new THREE.Vector3();
function _layPiece(tpl, rx, ry, rz) {
  const s = tpl.box.getSize(_layS), thin = Math.min(s.x, s.y, s.z), mid = s.x + s.y + s.z - thin - Math.max(s.x, s.y, s.z);
  const lean = Math.random() < 0.78 ? rand(-0.22, 0.22) : rand(0.4, 0.95) * (Math.random() < 0.5 ? -1 : 1), over = Math.random() < 0.5 ? 1 : -1;
  if (thin < mid * 0.45 && thin === s.z) _layE.set(over * Math.PI / 2 + lean, 0, 0);
  else if (thin < mid * 0.45 && thin === s.x) _layE.set(0, 0, over * Math.PI / 2 + lean);
  else if (thin < mid * 0.45) _layE.set(lean, 0, rand(-0.25, 0.25));
  else _layE.set(rand(-0.7, 0.7), 0, rand(-0.7, 0.7));
  _rubQ.setFromEuler(_rubE.set(rx, ry, rz)).multiply(_layQ.setFromEuler(_layE));
  let low = Infinity, top = -Infinity;
  for (let i = 0; i < 8; i++) { _layV.set(i & 1 ? tpl.box.max.x : tpl.box.min.x, i & 2 ? tpl.box.max.y : tpl.box.min.y, i & 4 ? tpl.box.max.z : tpl.box.min.z).applyQuaternion(_rubQ); low = Math.min(low, _layV.y); top = Math.max(top, _layV.y); }
  return low + (top - low) * 0.12; // (bedded in a little)
}
/** Place one rubble piece (instanced) resting at height y. Returns false if no template. */
function _placeRubbleInstanced(scene, targetSize, tint, x, y, z, rx, ry, rz) {
  const tpl = _pickDebrisTemplate();
  if (!tpl) return false;
  if (_waterAt && _waterAt(x, z)) return true; // (it sank)
  const rawSize = Math.max(
    tpl.box.max.x - tpl.box.min.x,
    tpl.box.max.y - tpl.box.min.y,
    tpl.box.max.z - tpl.box.min.z,
  );
  const sc = rawSize > 0 ? targetSize / rawSize : 1;
  // (the shared kit's rubble stays as it is: _pickDebrisTemplate)
  const pool = _rubblePool(tpl, scene), set = _rubbleSet(pool, tpl.set === 'default' ? null : tint ?? null);
  const idx = set.next, low = set.low[idx] = _G ? _lowAt(x, z) : 0; // (low: how far over or under the street the ground is there: _lieDown)
  _rubM.compose(_rubP.set(x, y + low - _layPiece(tpl, rx, ry, rz) * sc, z), _rubQ, _rubS.setScalar(sc));
  if (!set.on) { set.on = true; _rubTouched.push(set); }
  set.next = (set.next + 1) % RUBBLE_CAP;
  set.count = Math.min(RUBBLE_CAP, Math.max(set.count, idx + 1));
  pool.parts.forEach((pt, i) => _rubW.multiplyMatrices(_rubM, pt.local).toArray(set.all[i], idx * 16));
  // World-space bounding sphere of this piece
  _rubSph.copy(pool.sphere).applyMatrix4(_rubM);
  set.at[idx * 4] = _rubSph.center.x; set.at[idx * 4 + 1] = _rubSph.center.y;
  set.at[idx * 4 + 2] = _rubSph.center.z; set.at[idx * 4 + 3] = _rubSph.radius;
  pool.dirty = true;
  return true;
}
/** Room for n pieces in view at once. */
function _growRubble(pool, n) {
  while (pool.cap < n) pool.cap *= 2;
  for (const { im } of pool.parts) {
    const m = new THREE.InstancedBufferAttribute(new Float32Array(pool.cap * 16), 16), col = im.instanceColor && new THREE.InstancedBufferAttribute(new Float32Array(pool.cap * 3), 3);
    m.array.set(im.instanceMatrix.array); if (col) col.array.set(im.instanceColor.array);
    im.dispose();   // (the old buffers)
    im.instanceMatrix = m.setUsage(THREE.DynamicDrawUsage);
    if (col) im.instanceColor = col.setUsage(THREE.DynamicDrawUsage);
  }
}

/** Pack the rubble pieces in the camera's view into the pools'
 *  InstancedMeshes (same per-piece frustum test three applies to a Mesh,
 *  on the whole debris template's sphere). Call once per frame before
 *  rendering; skips the work while neither the camera nor the rubble moved.
 *  all: every piece, in view or not. */
const _rubFr = new THREE.Frustum(), _rubPl = new Float64Array(24);
const _rubPM = new THREE.Matrix4();
const _rubView = new Float64Array(11); // where the view stood at the last packing: place, back, up, lens
/** Kaiju Cam: the rubble sets (the arrays the culled pools are drawn from) that had a piece laid since this was last asked.
 *  (There is one for every colour of wall: ten thousand arrays late in a run, and all of them were gone through every sample) */
export function rubbleTouched(fn) { for (const set of _rubTouched) { set.on = false; fn(set); } _rubTouched.length = 0; }
const _rubTouched = [];
/** Kaiju Cam: the sets were set to another moment, draw them again */
export function markRubbleDirty() { for (const pool of _rubblePools.values()) pool.dirty = true; }
export function cullRubble(camera, all = false) {
  if (!_rubblePools.size) return;
  camera.updateMatrixWorld();
  // (packed again when the view has moved by more than the slack its edges are given, not every frame: following the kaiju
  // the camera never stands still, and each packing goes to the card whole)
  const e = camera.matrixWorld.elements, P = camera.projectionMatrix.elements, V = _rubView;
  const camMoved = (e[12] - V[0]) ** 2 + (e[13] - V[1]) ** 2 + (e[14] - V[2]) ** 2 > 6.25 || e[8] * V[3] + e[9] * V[4] + e[10] * V[5] < 0.99988 || e[4] * V[6] + e[5] * V[7] + e[6] * V[8] < 0.99988 || P[0] !== V[9] || P[5] !== V[10];
  if (camMoved) { V[0] = e[12]; V[1] = e[13]; V[2] = e[14]; V[3] = e[8]; V[4] = e[9]; V[5] = e[10]; V[6] = e[4]; V[7] = e[5]; V[8] = e[6]; V[9] = P[0]; V[10] = P[5]; _rubPM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); }
  if (camMoved) { _rubFr.setFromProjectionMatrix(_rubPM); _rubFr.planes.forEach((p, i) => { _rubPl[i * 4] = p.normal.x; _rubPl[i * 4 + 1] = p.normal.y; _rubPl[i * 4 + 2] = p.normal.z; _rubPl[i * 4 + 3] = p.constant + 10; }); }
  for (const pool of _rubblePools.values()) {
    if (!camMoved && !pool.dirty && !all) continue;
    pool.dirty = false;
    let n = 0;
    for (const set of pool.sets.values()) for (let i = 0, at = set.at; i < set.count; i++) {
      // (thousands of pieces a frame: the six planes as plain numbers. Through a Sphere and a Frustum it was 2 ms of a frame)
      if (!all) {
        const a = i * 4, x = at[a], y = at[a + 1], z = at[a + 2], r = -at[a + 3];
        if (_rubPl[0] * x + _rubPl[1] * y + _rubPl[2] * z + _rubPl[3] < r || _rubPl[4] * x + _rubPl[5] * y + _rubPl[6] * z + _rubPl[7] < r || _rubPl[8] * x + _rubPl[9] * y + _rubPl[10] * z + _rubPl[11] < r
          || _rubPl[12] * x + _rubPl[13] * y + _rubPl[14] * z + _rubPl[15] < r || _rubPl[16] * x + _rubPl[17] * y + _rubPl[18] * z + _rubPl[19] < r || _rubPl[20] * x + _rubPl[21] * y + _rubPl[22] * z + _rubPl[23] < r) continue;
      }
      if (n >= pool.cap) _growRubble(pool, n + 1);
      for (let p = 0; p < pool.parts.length; p++) {
        const { im } = pool.parts[p], from = set.all[p], to = im.instanceMatrix.array;
        for (let e = 0, f = i * 16, t = n * 16; e < 16; e++) to[t++] = from[f++];
        if (im.instanceColor) { const c = im.instanceColor.array; c[n * 3] = set.k[0]; c[n * 3 + 1] = set.k[1]; c[n * 3 + 2] = set.k[2]; }
      }
      n++;
    }
    for (const { im } of pool.parts) {
      im.count = n;
      im.visible = n > 0;
      if (n) for (const a of [im.instanceMatrix, im.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
  }
}

/** Shader prewarm (game.js _prewarmShaders): one of everything a collapse
 *  builds lazily, parented to `stage`, so that START links their programs and
 *  the warm frame draws them once: a flying chunk of every debris template
 *  (drawn through carBatch: the caller batches the returned `debris`), every
 *  rubble pool with one (zero-sized) instance, and on the procedural tier the
 *  box chunk and box rubble. The first collapse of a run used to create these
 *  buffers and link the instanced variants on its own frame. Also every
 *  material the falls of this city's buildings are drawn with (_stageFalls).
 *  Call release() after the warm frame. */
export function stageDestruction(stage, scene = null, buildings = null) {
  const debris = [], ims = [], cars = [];
  // Every vehicle model of the level, near and far (LOD1) geometry: traffic is a
  // weighted random pick, so a handful of staged cars missed the rare models,
  // and none of them was far
  for (const tpl of _carTemplates.filter(_carFor)) {
    for (const far of [false, true]) {
      const c = new Car(0, 0, 'z', 1, tpl);
      if (far) { if (!c._lodMeshes || !c._lodMeshes.length) continue; for (const l of c._lodMeshes) l.mesh.geometry = l.g1; }
      stage.add(c.root);
      cars.push(c);
    }
  }
  for (const tpl of _debrisTemplates) {
    const d = _cloneDebris(1, tpl);
    stage.add(d);
    debris.push(d);
    for (const pt of _rubblePool(tpl, stage).parts) { pt.im.count = 1; ims.push(pt.im); }
  }
  if (!_debrisTemplates.length) {
    const c = new THREE.Color(BUILDING_PALETTE[0]);
    const d = _boxDebris(c, 1, 1, 1);
    stage.add(d);
    debris.push(d);
    _placeBoxRubble(stage, c, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    ims.push(_boxRubble.im);
  }
  const unstage = scene && buildings ? _stageFalls(stage, scene, buildings) : null;
  const unheap = stageRubbleHeaps(stage), ungrit = stageGrit(stage), unmarks = stageGroundMarks(stage), unhero = stageHero(stage);
  return {
    debris, cars,
    release() {
      if (unstage) unstage();
      unheap(); ungrit(); unmarks(); unhero();
      for (const d of debris) if (d.parent) d.parent.remove(d);
      // Off the stage with nothing in them: the first real piece re-adds each to the scene
      for (const im of ims) { im.count = 0; if (im.parent) im.parent.remove(im); }
      if (_boxRubble) _boxRubble.next = 0;
    },
  };
}

// ---- Clone-free GLB placement ----
// A placed building used to be tpl.scene.clone(true) (a full Object3D tree per
// building, ~3.8k in Chicago) only to read its box and its meshes' world
// matrices. _Placed stands in for that clone: `top` carries the clone's own
// transform (copied from the template root, then edited as the clone was) and
// the template's descendants are walked with the same Matrix4 calls that
// Object3D.updateWorldMatrix / Box3.setFromObject make on a clone (local
// matrix recomposed, matrixWorld = parent.matrixWorld x matrix), so boxes and
// instance matrices are bit-identical to the clone path. Templates holding a
// node with its own boundingBox (skinned/instanced) take a real clone.
const _GLB_MARKER = new THREE.Object3D(); // b.customMesh for instanced GLB buildings: scene-less, hit-tested by AABB
const _pBox = new THREE.Box3();
function _cloneFreeOK(tplScene) {
  if (tplScene._cloneFreeOK === undefined) {
    let ok = true;
    tplScene.traverse((o) => { if (o.boundingBox !== undefined) ok = false; });
    tplScene._cloneFreeOK = ok;
  }
  return tplScene._cloneFreeOK;
}
class _Placed {
  constructor(tplScene) {
    this.tpl = tplScene;
    this.real = !_cloneFreeOK(tplScene);
    this.top = this.real ? tplScene.clone(true) : new THREE.Object3D().copy(tplScene, false);
  }
  /** [{ node, matrix }] for every node with geometry, pre-order (= traverse()):
   *  world matrices with the clone parented under parentWorld (null: no parent). */
  nodes(parentWorld = null) {
    const out = [];
    if (this.real) {
      if (parentWorld) { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(parentWorld); g.add(this.top); g.updateMatrixWorld(true); }
      else this.top.updateMatrixWorld(true);
      this.top.traverse((o) => { if (o.geometry !== undefined) out.push({ node: o, matrix: o.matrixWorld }); });
      return out;
    }
    const top = this.top;
    if (top.matrixAutoUpdate) top.updateMatrix();
    const tw = parentWorld ? new THREE.Matrix4().multiplyMatrices(parentWorld, top.matrix) : top.matrix.clone();
    const visit = (src, w) => {
      if (src.geometry !== undefined) out.push({ node: src, matrix: w });
      for (const ch of src.children) {
        if (ch.matrixAutoUpdate) ch.updateMatrix();
        visit(ch, new THREE.Matrix4().multiplyMatrices(w, ch.matrix));
      }
    };
    visit(this.tpl, tw);
    return out;
  }
  /** Box3.setFromObject(clone) for the parentless clone. */
  box() {
    if (this.real) return new THREE.Box3().setFromObject(this.top);
    const box = new THREE.Box3();
    for (const { node, matrix } of this.nodes()) {
      const g = node.geometry;
      if (g.boundingBox === null) g.computeBoundingBox();
      box.union(_pBox.copy(g.boundingBox).applyMatrix4(matrix));
    }
    return box;
  }
}

/** Clone a loaded template, scale to targetHeight, wire onto Building. */
// stretch > 1: per-axis scale allowed up to stretch x the uniform fit, so a
// generic block fills its footprint and reaches its height (Chicago kit)
// atOrigin: put the model's own origin (not its bbox centre) on the
// building position, for models authored around a meaningful centre ({ x, z }: there instead, where the building's box is not centred on it)
function placeBuildingGLB(url, targetHeight, building, scene, maxW, maxD, rotY, stretch = 1, atOrigin = false, lot = null, y0 = null) {
  const tpl = _glbTemplates.get(url);
  if (!tpl || building.destroyed) return;

  const P = new _Placed(tpl.scene), root = P.top;

  // A turned lot (lot: its own w x d, e.g. the Manhattan grid's 29 deg): the
  // model is fitted to the lot in its own frame, then turned
  if (lot) { maxW = lot.w; maxD = lot.d; }
  // Apply Y rotation before measuring if specified
  else if (rotY) root.rotation.y = rotY;

  const rawBox = P.box();
  const rawW = rawBox.max.x - rawBox.min.x;
  const rawD = rawBox.max.z - rawBox.min.z;
  const rawH = rawBox.max.y - rawBox.min.y;

  // Scale to target height first
  let s = rawH > 0 ? targetHeight / rawH : 1;

  // If a max footprint was specified, clamp so the model doesn't overflow
  if (maxW > 0 && maxD > 0 && rawW > 0 && rawD > 0) {
    const sW = maxW / rawW;
    const sD = maxD / rawD;
    s = Math.min(s, sW, sD);
  }

  if (stretch > 1 && maxW > 0 && maxD > 0 && rawW > 0 && rawD > 0 && rawH > 0) {
    const sx = Math.min(maxW / rawW, s * stretch);
    const sz = Math.min(maxD / rawD, s * stretch);
    const sy = Math.min(targetHeight / rawH, s * stretch);
    // Scale is applied before the Y rotation: a quarter-turned model's
    // local X lies along world Z
    const quarter = !lot && Math.abs(Math.sin(rotY || 0)) > Math.SQRT1_2;
    root.scale.set(quarter ? sz : sx, sy, quarter ? sx : sz);
  } else {
    root.scale.setScalar(s);
  }
  if (lot && rotY) root.rotation.y = rotY;

  const boxScaled = P.box();
  building.w = boxScaled.max.x - boxScaled.min.x;
  building.d = boxScaled.max.z - boxScaled.min.z;
  building._grid?.expandBounds(building);
  building.h = boxScaled.max.y - boxScaled.min.y + (y0 || 0); // (its top over the ground: one on a pier stands on the boards)

  // (y0: the model's origin goes to that height as it is, e.g. a ship's waterline on the river)
  const yOffset = y0 != null ? y0 : Math.abs(boxScaled.min.y) > 0.5 ? -boxScaled.min.y : 0;
  const centerX = (boxScaled.min.x + boxScaled.max.x) / 2;
  const centerZ = (boxScaled.min.z + boxScaled.max.z) / 2;
  if (atOrigin) root.position.set(atOrigin.x ?? building.x, yOffset, atOrigin.z ?? building.z);
  else root.position.set(building.x - centerX, yOffset, building.z - centerZ);

  _bucketGLBNodes(P.nodes(), url, building);
  if (_dress) _dress.push({ b: building, url, scene: tpl.scene, m: P.top.matrix.clone() });
}
// The models placed since the last flush, for what goes on their roofs and walls (roofKit.js); null: a tier without
let _dress = null;
function _dressAll(scene, entries, level) {
  const jobs = _dress; _dress = null;
  if (!jobs) return;
  // (a landmark made by hand is as it is in life; and nothing on what is no building: bridges, fences, tents. The one-off
  // blocks and towers made from the maps, farSlot, get their roofs, and those without a name of their own shops as well)
  const no = new Set(), roofOnly = new Set(), plain = (e) => e.building.farSlot && !/church|cathedral|synagogue|temple|chapel|memorial|monument|museum|library|bridge|pier|stadium|theat(er|re)|station/i.test(e.url);
  for (const e of entries) if (plain(e) && !/\/block_[^/]*$/.test(e.url)) roofOnly.add(e.building);
  for (const e of entries) if (e.tiles || ((e.landmark || e.building.landmarkId) && !plain(e)) || e.building.fest || e.building.undressed || e.building.isBridge || e.building.isFence || !e.building._glbSlots) no.add(e.building);
  const taken = new Map();
  for (const e of entries) if (e.building._roofAt) { taken.set(e.building, e.building._roofAt); delete e.building._roofAt; }
  const list = jobs.filter((j) => !no.has(j.b)); // (tools/street_kit's fronts have their shops and signs drawn on them: no others over those)
  const own = (s) => { if (s.userData.ownShops === undefined) { s.userData.ownShops = false; s.traverse((o) => { if (o.isMesh && /^(gen_low3|nyc_st)_/.test(o.material.name || '')) s.userData.ownShops = true; }); } return s.userData.ownShops; };
  for (const j of list) { j.taken = taken.get(j.b); j.named = roofOnly.has(j.b); j.drawn = own(j.scene); j.roofOnly = j.named || j.drawn; }
  // (what stands where, by squares of 16: the buildings' own grid is of centres, and has to look as far as the widest)
  const at = new Map(), Q = 16, key = (i, k) => i * 8192 + k;
  for (const { building: o } of entries) {
    if (o.destroyed || !(o.h > 0.6)) continue;
    for (let i = Math.floor((o.x - o.w / 2 - 0.2) / Q), e = Math.floor((o.x + o.w / 2 + 0.2) / Q); i <= e; i++) for (let k = Math.floor((o.z - o.d / 2 - 0.2) / Q), f = Math.floor((o.z + o.d / 2 + 0.2) / Q); k <= f; k++) { const c = key(i, k), l = at.get(c); if (l) l.push(o); else at.set(c, [o]); }
  }
  dressBuildings(scene, list, {
    level, rngFor: _rngFor, onCamera: _onCamera, canon: canonMaterialMaps, ownVAO: _ownVAO,
    open: (x, z, b) => {
      for (const o of at.get(key(Math.floor(x / Q), Math.floor(z / Q))) || []) {
        if (o === b) continue;
        const dx = x - o.x, dz = z - o.z, q = o.obb;
        if (q ? Math.abs(dx * q.c - dz * q.s) < q.hw + 0.2 && Math.abs(dx * q.s + dz * q.c) < q.hd + 0.2 : Math.abs(dx) < o.w / 2 + 0.2 && Math.abs(dz) < o.d / 2 + 0.2) return false;
      }
      return true;
    },
  });
}

/** Every mesh of a placed building ([{ node, matrix }] from _Placed.nodes,
 *  world matrices) becomes a pending instance slot of the building. */
let _standing = null; // (what was placed last, for what goes on its roof: _placeRoofKit)
function _bucketGLBNodes(nodes, url, building, append = false) {
  if (!append) { building._glbSlots = []; _standing = { building, nodes }; }
  for (const { node: m, matrix } of nodes) {
    if (!m.isMesh) continue;
    const e = matrix.elements;
    // building.glbBucket: a compact group (a festival) batches as one tile
    // (_bldgTile Infinity: the whole map is one tile; a finite one splits at the origin's axes at least)
    // (a model of a few hundred triangles with no far twin, tools/street_kit's: a draw a tile costs more than the triangles
    // it leaves out, so it has tiles of its own, _lightTile)
    const g = m.geometry, light = _lightTile && !_lod1ByGeom.has(g) && (g.index ? g.index.count : g.attributes.position.count) <= 1500, side = light ? _lightTile : _bldgTile;
    const tile = building.glbBucket || (side === Infinity ? 'all' : `${Math.floor(e[12] / side)},${Math.floor(e[14] / side)}`);
    const key = `${m.geometry.uuid}|${m.material.uuid}|${tile}`;
    let b = _glbBuckets.get(key);
    if (!b) _glbBuckets.set(key, b = { geometry: m.geometry, material: m.material, cast: m.castShadow, recv: m.receiveShadow, items: [], lod1Only: !!building.lod1Only });
    b.items.push({ matrix: matrix.clone(), building });
  }
  if (append) return;
  building.customMesh = _GLB_MARKER;
  building.glbUrl = url; // what stands there (smoke_test: no procedural fallbacks)
}

const _KIT_FEET = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]];
/** (x, z) => how high the placed model's topmost face lies there, 0 beside it. */
function _roofUnder(nodes) {
  const T = [], v = new THREE.Vector3();
  for (const { node, matrix } of nodes) {
    if (!node.isMesh) continue;
    const P = node.geometry.attributes.position, ix = node.geometry.index, W = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(matrix); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
    T.push({ W, ix: ix ? ix.array : null, n: ix ? ix.count : P.count });
  }
  return (x, z) => {
    let top = 0;
    for (const { W, ix, n } of T) for (let i = 0; i + 2 < n; i += 3) {
      const a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3;
      if (W[a + 1] <= top && W[b + 1] <= top && W[c + 1] <= top) continue;
      const ux = W[b] - W[a], uz = W[b + 2] - W[a + 2], wx = W[c] - W[a], wz = W[c + 2] - W[a + 2], D = ux * wz - wx * uz;
      if (Math.abs(D) < 1e-8) continue;
      const px = x - W[a], pz = z - W[a + 2], s = (px * wz - wx * pz) / D, t = (ux * pz - px * uz) / D;
      if (s < 0 || t < 0 || s + t > 1) continue;
      const y = W[a + 1] + s * (W[b + 1] - W[a + 1]) + t * (W[c + 1] - W[a + 1]);
      if (y > top) top = y;
    }
    return top;
  };
}

/** Rooftop kit on a placed building (entry.roof: [{ url, fx, fz, ry, s }], NYC's
 *  water tanks): each piece at true scale s, at (fx, fz) of the lot's half
 *  sizes in its own frame (entry.lot, else the axis box), or as near to that as
 *  the roof is flat under all of it, instanced with the building's own slots so
 *  it falls with it. (It stood at the model's top less 2%: over a flat roof with
 *  a lift house or a mast on it that is metres up in the air.) */
function _placeRoofKit(entry) {
  const b = entry.building;
  if (b.destroyed || !b._glbSlots || !entry.roof) return;
  const r = entry.lot ? entry.rotY || 0 : 0, c = Math.cos(r), sn = Math.sin(r);
  const hw = (entry.lot ? entry.lot.w : b.w) / 2, hd = (entry.lot ? entry.lot.d : b.d) / 2;
  const roof = _standing && _standing.building === b ? _roofUnder(_standing.nodes) : null;
  if (!roof) return;
  for (const k of entry.roof) {
    const tpl = _glbTemplates.get(k.url);
    if (!tpl) continue;
    const P = new _Placed(tpl.scene), top = P.top, turn = r + (k.ry || 0), ct = Math.cos(turn), st = Math.sin(turn);
    const hx = (tpl.box.max.x - tpl.box.min.x) / 2 * (k.s || 1) * 0.85, hz = (tpl.box.max.z - tpl.box.min.z) / 2 * (k.s || 1) * 0.85;
    let at = null;
    for (const [fx, fz] of [[k.fx, k.fz], [k.fx * 0.6, k.fz * 0.6], [-k.fx, k.fz], [k.fx, -k.fz], [-k.fx, -k.fz], [0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
      const lx = fx * hw, lz = fz * hd, x = b.x + lx * c + lz * sn, z = b.z - lx * sn + lz * c;
      let lo = Infinity, hi = -Infinity;
      for (const [u, v] of _KIT_FEET) { const y = roof(x + u * hx * ct + v * hz * st, z - u * hx * st + v * hz * ct); if (y < lo) lo = y; if (y > hi) hi = y; }
      if (lo > 1 && hi - lo < 0.12) { at = [x, hi - 0.02, z]; break; }
    }
    if (!at) continue; // (no room for it up there)
    top.position.set(at[0], at[1], at[2]);
    top.rotation.y = turn;
    top.scale.setScalar(k.s || 1);
    _bucketGLBNodes(P.nodes(), k.url, b, true);
    if (_dress) (b._roofAt || (b._roofAt = [])).push({ x: top.position.x, z: top.position.z, r: Math.max(tpl.box.max.x - tpl.box.min.x, tpl.box.max.z - tpl.box.min.z) / 2 * (k.s || 1) + 0.15 });
  }
}

// Repeat-fill never uses these (a row of them reads as residential)
const FILL_NO_REPEAT = /brick_hotel/;

// What has been put where by the lot fill, by squares of FILL_NEAR (entry.vary)
const FILL_NEAR = 24;
let _fillSeen = new Map();
const _fillKey = (x, z) => Math.floor(x / FILL_NEAR) * 8192 + Math.floor(z / FILL_NEAR);
function _fillCount(u, x, z) {
  let n = 0;
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const s of _fillSeen.get(_fillKey(x + i * FILL_NEAR, z + k * FILL_NEAR)) || []) if (s.u === u && Math.hypot(s.x - x, s.z - z) < FILL_NEAR) n++;
  return n;
}
function _fillNote(u, x, z) { const k = _fillKey(x, z), l = _fillSeen.get(k); if (l) l.push({ u, x, z }); else _fillSeen.set(k, [{ u, x, z }]); }

/** Generic lot fill (entry.fill): the kit piece whose plan best covers the
 *  lot at the block height, fitted non-uniformly within +-25% in plan; a lot
 *  no single piece covers is cut along its long side into 2-4 frontage
 *  cells, each its own best-fitting piece (never the same as its neighbour)
 *  butted edge to edge, all one building. entry.vary: a piece counts for less the more of it stand close by.
 *  entry.split: this share of the lots is cut for a narrow piece even where a wide one would fill it (a row of tenements). */
function _placeFillGLB(entry, scene) {
  const b = entry.building;
  if (b.destroyed) return;
  const rotY = entry.rotY || 0, h = entry.h, lot = entry.lot || null;
  // (a turned lot: cells laid out and fitted in the lot's own frame, offsets turned to the world)
  const W = lot ? lot.w : entry.maxW, D = lot ? lot.d : entry.maxD;
  const quarter = !lot && Math.abs(Math.sin(rotY)) > Math.SQRT1_2;
  const ca = Math.cos(rotY), sa = Math.sin(rotY);
  const urls = [...new Set([entry.url, ...(entry.pool || [])])].filter((u) => _glbTemplates.has(u));
  const dim = new Map();
  for (const u of urls) {
    const t = _glbTemplates.get(u);
    if (!t._size) { t.scene.updateMatrixWorld(true); t._size = new THREE.Box3().setFromObject(t.scene).getSize(new THREE.Vector3()); }
    const z = t._size;
    dim.set(u, quarter ? [z.z, z.y, z.x] : [z.x, z.y, z.z]); // world-axis plan after the turn
  }
  // Share of a w x d cell one piece covers at height h (plan stretch <= 1.25;
  // a piece too big for the cell has to shrink, and loses height: penalised)
  const cover = (u, w, d) => {
    const [rw, rh, rd] = dim.get(u), s = h / rh;
    const fw = rw * s, fd = rd * s;
    const k = Math.max(fw * 0.75 / w, fd * 0.75 / d, 1);
    return Math.min(w, fw * 1.25 / k) * Math.min(d, fd * 1.25 / k) / (w * d) / Math.sqrt(k);
  };
  const best = (w, d, not, list = urls) => {
    const c = list.filter((u) => u !== not).map((u) => { const k = cover(u, w, d); return [u, k, entry.vary ? k * 0.7 ** Math.min(4, _fillCount(u, b.x, b.z)) : k]; }).sort((x, y) => y[2] - x[2]);
    const top = c.filter((x) => x[2] >= c[0][2] * 0.92); // near-ties: vary
    return top[Math.floor(Math.random() * top.length)] || c[0];
  };
  const alongX = W >= D, len = alongX ? W : D, dep = alongX ? D : W;
  const wide = (u) => { const [pw, ph, pd] = dim.get(u); return (alongX ? pw : pd) * h / ph; };
  const narrow = entry.split && alongX !== quarter && Math.random() < entry.split ? urls.filter((u) => wide(u) < len / 1.7) : [];
  const slim = narrow[Math.floor(Math.random() * narrow.length)];
  const [u0, c0] = slim ? [slim, 0] : best(W, D, null);
  if (c0 >= 0.75 || W * D < 12) { if (entry.vary) _fillNote(u0, b.x, b.z); placeBuildingGLB(u0, h, b, scene, W, D, rotY, 1.25, false, lot, entry.y0 ?? null); return; }
  const n = Math.max(2, Math.min(4, Math.round(len / Math.max(wide(u0) * 1.1, 1e-3))));
  const cl = len / n;
  // The cells' clones sat under an identity Group: its matrixWorld is the
  // identity, so each cell's nodes are walked under that
  const rootW = new THREE.Matrix4(), cells = [];
  let prev = null;
  for (let i = 0; i < n; i++) {
    const cw = alongX ? cl : dep, cd = alongX ? dep : cl;
    // Cell pieces scale to the block height but never past their cell in
    // plan (they were blown up to 3-7x the lot): only pieces that still
    // reach 75% of the height inside the cell, if any do
    let pool = urls.filter((u) => !FILL_NO_REPEAT.test(u));
    const fit = pool.filter((u) => { const [rw, rh, rd] = dim.get(u); return Math.min(cw / rw, cd / rd) * 1.25 >= h / rh * 0.75; });
    if (fit.length) pool = fit;
    const [u] = (pool.length ? best(cw, cd, prev, pool) || [pool[0]] : [u0]);
    const uu = pool.includes(u) ? u : (pool.find((x) => x !== prev) || u0);
    prev = uu;
    const [rw, rh, rd] = dim.get(uu), s = Math.min(h / rh * (0.9 + Math.random() * 0.2), cw / rw * 1.25, cd / rd * 1.25);
    // Plan scale to the cell (+-25% of the height scale), height by the block
    const sx = THREE.MathUtils.clamp(cw / rw, s * 0.75, s * 1.25), sz = THREE.MathUtils.clamp(cd / rd, s * 0.75, s * 1.25);
    const P = new _Placed(_glbTemplates.get(uu).scene), c = P.top;
    c.rotation.y = rotY;
    c.scale.set(quarter ? sz : sx, s, quarter ? sx : sz);
    const bx = P.box();
    const off = -len / 2 + (i + 0.5) * cl;
    const ox = alongX ? off : 0, oz = alongX ? 0 : off;
    const tx = b.x + (lot ? ox * ca + oz * sa : ox), tz = b.z + (lot ? -ox * sa + oz * ca : oz);
    c.position.set(tx - (bx.min.x + bx.max.x) / 2, (entry.y0 || 0) - bx.min.y, tz - (bx.min.z + bx.max.z) / 2);
    cells.push(P);
    if (entry.vary) _fillNote(uu, b.x, b.z);
  }
  b.w = lot ? entry.maxW : W; b.d = lot ? entry.maxD : D; b.h = h + (entry.y0 || 0);
  b._grid?.expandBounds(b);
  _bucketGLBNodes(cells.flatMap((P) => P.nodes(rootW)), u0, b);
  if (_dress) for (const P of cells) _dress.push({ b, url: P.tpl.uuid, scene: P.tpl, m: P.top.matrix.clone() });
}

/** One building made of many true-size copies of a template (a fence run):
 *  tiles [{ x, z, ry }] are copy centres, each scaled to tileLen along its
 *  local X and h tall (depth keeps the height's scale). */
function _placeTiledGLB(url, entry) {
  const tpl = _glbTemplates.get(url), building = entry.building;
  if (!tpl || building.destroyed) return;
  tpl.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(tpl.scene);
  const sx = entry.tileLen / Math.max(1e-3, box.max.x - box.min.x);
  const sy = entry.h / Math.max(1e-3, box.max.y - box.min.y);
  // root (identity Group) -> holder (tile position/turn) -> copy, as before
  const rootW = new THREE.Matrix4(), holder = new THREE.Object3D(), nodes = [];
  for (const t of entry.tiles) {
    holder.position.set(t.x, 0, t.z);
    holder.rotation.y = t.ry;
    holder.updateMatrix();
    const hw = new THREE.Matrix4().multiplyMatrices(rootW, holder.matrix);
    const P = new _Placed(tpl.scene), c = P.top;
    c.scale.set(sx, sy, sy);
    c.position.set(-(box.min.x + box.max.x) / 2 * sx, -box.min.y * sy, -(box.min.z + box.max.z) / 2 * sy);
    nodes.push(...P.nodes(hw));
  }
  _bucketGLBNodes(nodes, url, building);
}

// Pending GLB building instances, keyed geometry|material|tile (see above).
// Tile size trades draws against wasted triangles: every instance in a tile
// is drawn (and shadow-cast) if any part of the tile is visible. Measured
// headless (desktop HIGH, 5 kaiju positions, +-112u shadow frustum):
//   240u: 154 IMs, shadow 1.23M tris, in-view 1.82M   (big shadow regression)
//   120u: 247 IMs, shadow 0.56M,      in-view 1.45M   <- chosen
//    60u: 336 IMs, shadow 0.45M,      in-view 1.37M
//   per-building (~370 draws):        shadow ~0.50M, in-view ~1.38M
const BLDG_TILE = 120;
// A level with many low-poly generic GLBs (Chicago's kit, 56-272 tris each)
// batches into bigger tiles: draws scale with templates x tiles, triangles
// barely matter. buildCity resets it per level.
let _bldgTile = BLDG_TILE, _lodEdge = 0, _lightTile = 0;
const _glbBuckets = new Map();
function _buildGLBBuildingInstances(scene) {
  const lodPairs = [], farHeroes = [];
  // { near, far } tiles whose far twin stands in for the near one in the
  // shadow pass (game.js swaps them there): a 4,000-triangle rowhouse and its
  // 200-triangle twin throw the same shadow. Single-sided materials only:
  // their shadow is drawn from back faces, so the twin's small departures
  // from the full model's lit walls cannot speckle them.
  const shadowTwins = scene.userData.shadowTwins = [];
  for (const b of _glbBuckets.values()) {
    // Templates with a registered LOD1 twin get a far copy of the bucket;
    // the LOD controller shows exactly one of the pair (Tokyo has none)
    // lod1Only (a hero model on phones): draw just the LOD1 twin, near and far
    const lod1 = _lod1ByGeom.get(b.geometry);
    const geoms = b.lod1Only && lod1 ? [lod1] : [b.geometry, lod1].filter(Boolean);
    const ims = geoms.map((geom) => {
      const im = new THREE.InstancedMesh(_ownVAO(geom), b.material, b.items.length);
      b.items.forEach((it, i) => {
        im.setMatrixAt(i, it.building.destroyed ? _zeroMatrix : it.matrix);
        it.building._glbSlots.push({ im, idx: i });
      });
      im.castShadow = b.cast;
      im.receiveShadow = b.recv;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = im.matrixWorldAutoUpdate = false;
      scene.add(im); _watchBatch(im);
      return im;
    });
    if (ims.length === 2) {
      ims[1].visible = false;
      ims[1].userData.lodFar = true; // (wrestling/carve.js: a building's far twins are skipped when it is redrawn in pieces)
      // (a tile as wide as Chicago's is full of buildings hundreds of units from its middle: by that distance alone the far
      // twin stood in for one right in front of the camera. A level whose models
      // are light enough asks for them in full until so far past the tile's edge: setBuildingTile)
      const { center, radius } = ims[0].boundingSphere;
      lodPairs.push({ near: ims[0], far: ims[1], center, dist2: _lodEdge ? Math.max(LOD1_DIST, radius + _lodEdge) ** 2 : 0 });
      const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (b.cast && !Array.isArray(b.material) && b.material.side === THREE.FrontSide && tris(geoms[1]) * 2 <= tris(geoms[0])) shadowTwins.push({ near: ims[0], far: ims[1], on: false });
    }
    const one = b.items.length === 1 && ims.length === 1 ? b.items[0] : null;
    if (one && !one.building.destroyed && (one.building.farModel || one.building.farLean || (one.building.farSlot && _farAtlasURL))) farHeroes.push({ im: ims[0], geometry: b.geometry, matrix: one.matrix, building: one.building, material: b.material, own: one.building.farModel || (one.building.farLean ? () => one.building.farLean : null) });
  }
  if (lodPairs.length) _makeLodController(scene, lodPairs);
  if (farHeroes.length) _buildFarHeroProxies(scene, farHeroes);
  _glbBuckets.clear();
}

// One-off hero buildings (a level sets building.farSlot = { u, v0, vs }: its column in the
// level's far atlas, K.setFarAtlas) are a draw call each. Past FAR_HERO_DIST from the camera
// a FAR_HERO_TILE tile of them is drawn as one merged mesh instead, textured from the atlas
// column (the building's colours up its height, averaged across the facade): at that range a
// tower is a few dozen pixels tall. A destroyed building's triangles are cut from the mesh
// (Building.destroy -> _farProxy). A building may bring a plainer model of itself instead of a slot, in the material it has
// near by, merged the same way: farModel (() => geometry; one made in code, swapped nearer, at FAR_OWN_DIST) or farLean (a
// geometry: Seattle's houses, seattleHouses.js).
const FAR_HERO_TILE = 120, FAR_HERO_DIST = 240, FAR_HERO_MIN = 2, FAR_OWN_DIST = 130;
let _farAtlasURL = null, _farAtlasTex = null;
function _buildFarHeroProxies(scene, heroes) {
  const groups = new Map();
  for (const h of heroes) {
    const e = h.matrix.elements, k = `${h.own ? h.material.uuid : ''}${Math.floor(e[12] / FAR_HERO_TILE)},${Math.floor(e[14] / FAR_HERO_TILE)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(h);
  }
  const slots = heroes.some((h) => !h.own);
  if (slots && (!_farAtlasTex || _farAtlasTex.userData.url !== _farAtlasURL)) {
    _farAtlasTex = _texLoader.load(assetURL(_farAtlasURL));
    _farAtlasTex.userData.url = _farAtlasURL;
    _farAtlasTex.flipY = false; // rows as in the heroes' own (glTF) maps
    _farAtlasTex.colorSpace = THREE.SRGBColorSpace;
  }
  const src = (heroes.find((h) => !h.own) || heroes[0]).material;
  const mat = slots && new THREE.MeshStandardMaterial({ map: _farAtlasTex, roughness: src.roughness, metalness: src.metalness, side: src.side });
  const sets = [];
  for (const g of groups.values()) {
    if (g.length < FAR_HERO_MIN && !g[0].own) continue;
    const parts = g.map((h) => {
      if (h.own) return h.own().clone().applyMatrix4(h.matrix);
      const f = _floatGeom(h.geometry), slot = h.building.farSlot;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', f.attributes.position);
      geo.setAttribute('normal', f.attributes.normal);
      const uv = new Float32Array(f.attributes.position.count * 2), u0 = f.attributes.uv;
      for (let i = 0; i < uv.length / 2; i++) {
        uv[i * 2] = slot.u;
        uv[i * 2 + 1] = slot.v0 + THREE.MathUtils.clamp(u0 ? u0.getY(i) : 0.5, 0.004, 0.996) * slot.vs;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(f.index ? Array.from(f.index.array) : Array.from({ length: f.attributes.position.count }, (_, i) => i));
      geo.applyMatrix4(h.matrix);
      return geo;
    });
    const merged = mergeGeometries(parts, false);
    let at = 0;
    g.forEach((h, i) => { const n = parts[i].index.count; h.building._farProxy = { index: merged.index, start: at, count: n }; at += n; });
    const mesh = new THREE.Mesh(merged, g[0].own ? g[0].material : mat);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false; mesh.receiveShadow = false; // (far past the shadow frustum)
    mesh.visible = false;
    mesh.userData.lodFar = true;
    merged.computeBoundingSphere();
    scene.add(mesh);
    sets.push({ mesh, nears: g.map((h) => h.im), center: merged.boundingSphere.center, r: merged.boundingSphere.radius, dist: g[0].building.farModel ? FAR_OWN_DIST : FAR_HERO_DIST });
  }
  if (!sets.length) return;
  const camPos = new THREE.Vector3(), rest = scene.rest; let first = true;
  _onCamera(scene, (camera) => {
    camera.getWorldPosition(camPos);
    for (const s of sets) {
      // (by the tile's nearest edge, so a building never swaps closer than that)
      const far = s.center.distanceTo(camPos) - s.r > s.dist;
      if (s.mesh.visible === far && !first) continue;
      s.mesh.visible = far; if (rest) if (far) rest.show(s.mesh); else rest.hide(s.mesh);
      for (const im of s.nears) { im.visible = !far; if (rest) if (far) rest.hide(im); else rest.show(im); }
    }
    first = false;
  });
}

const _pendingGLBBuildings = [];
const _flushHooks = []; // run once by the next flushPendingGLBBuildings

/** A loaded template for height h when the picked one failed: another from the level's own pool. */
function _fallbackBuildingGLB(h, levelPool) {
  const lp = levelPool ? levelPool.filter((u) => _glbTemplates.has(u)) : [];
  return lp.length ? lp[Math.floor(Math.random() * lp.length)] : null;
}

/** Last resort: show the placeholder's procedural box so it never stays invisible. */
function _revealProceduralBody(b) {
  b._skipBodyIM = false;
  if (!b._bodyIM || b._bodyIndex < 0) return;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
  b._bodyIM.setMatrixAt(b._bodyIndex, m);
  b._bodyIM._matrixDirty = true;
  b._bodyIM.visible = true;
}

/** Called after templates load to clone + place every queued building. */
export function flushPendingGLBBuildings(scene) {
  let swapped = 0, boxed = 0;
  _fillSeen = new Map();
  _dress = Q_HIGH && !isMobile && _pendingGLBBuildings.length ? [] : null;
  for (const entry of _pendingGLBBuildings) {
    let url = entry.url;
    // (make: a model cut from another's, once that has loaded; in units already, so at its own height)
    if (entry.make && !_glbTemplates.has(url)) {
      const made = entry.make((u) => _glbTemplates.get(u)?.scene || null);
      if (made) { CITY_KIT.registerTemplate(url, made); }
    }
    if (entry.make && _glbTemplates.has(url)) { const t = _glbTemplates.get(url).box; entry.h = t.max.y - t.min.y; }
    if (!_glbTemplates.has(url)) {
      // Landmarks keep their silhouette as a box; generic blocks borrow another model
      url = entry.landmark ? null : _fallbackBuildingGLB(entry.h, entry.pool);
      if (url) swapped++;
    }
    if (url && entry.tiles) {
      _placeTiledGLB(url, entry);
    } else if (url && entry.fill) {
      _placeFillGLB({ ...entry, url }, scene);
      _placeRoofKit(entry);
    } else if (url) {
      placeBuildingGLB(url, entry.h, entry.building, scene, entry.maxW || 0, entry.maxD || 0, entry.rotY || 0, entry.stretch || 1, entry.atOrigin || false, entry.lot || null, entry.y0 ?? null);
      if (entry.make && !entry.building.destroyed) { const t = _glbTemplates.get(url).box; entry.building.h = t.max.y; entry.building.hangs = t.min.y > 1; } // (a part may hang high up, a bridge's span: its top, not its depth)
      _placeRoofKit(entry);
    } else if (!entry.building.destroyed) {
      _revealProceduralBody(entry.building);
      boxed++;
    }
  }
  _standing = null;
  _buildGLBBuildingInstances(scene);
  _dressAll(scene, _pendingGLBBuildings, _carLevel);
  // Level code that needs a parsed template itself (e.g. Chicago tiling its L
  // track GLB): called with a lookup that returns the template scene or null
  for (const fn of _flushHooks.splice(0)) fn(scene, (url) => _glbTemplates.get(url)?.scene || null);
  if (swapped || boxed) console.warn('[BuildingGLB] missing templates:', swapped, 'buildings swapped,', boxed, 'shown as boxes');
  _pendingGLBBuildings.length = 0;
}

/** Fetch the level's map data before buildCity (once: the menu asks ahead of START). */
const _dataAsked = new Map();
export function loadLevelData(level) {
  if (!_dataAsked.has(level)) _dataAsked.set(level, _loadLevelData(level).catch((e) => { _dataAsked.delete(level); throw e; }));
  return _dataAsked.get(level);
}
function _loadLevelData(level) {
  return level === 'first' ? loadFirstLayout() : level === 'chicago' ? loadChicagoLayout() : MAP_LEVELS[level] ? MAP_LEVELS[level].load() : Promise.resolve();
}

/** Build the selected level's city. opts.level: 'tokyo' (default) | 'chicago'.
 *  Returns { buildings, grid, bodiesIM, cityAnimators, cityRadius, level,
 *  bounds?, spawn?, roadNet?, isWater? } (Tokyo leaves the optional fields
 *  unset, so game.js keeps its Tokyo defaults). */
export function buildCity(scene, world, opts = {}) {
  // A replaced city that was never flushed (level switched at the menu)
  // must not leave its GLB placeholders or windows queued for the new one
  _pendingGLBBuildings.length = 0;
  _flushHooks.length = 0;
  // ...nor its camera hooks (LOD flips, harbour bands) on the reused scene
  if (scene.userData.camHooks) scene.userData.camHooks.length = 0;
  _glbBuckets.clear();
  _releaseVAOCopies();
  _batches.length = 0; _onCamera(scene, _skipEmpty);
  resetFallingProps(world); world.fellProps = fellProps; // (trees, lamps, parked cars: propFall.js)
  _windowQueue = [];
  _pedCfg = null;
  _carNet = null;
  _carLevel = _usLevel(opts.level) ? opts.level : 'tokyo';
  // Chicago: zelkova only (elm-like summer green; the ginkgo read neon yellow)
  _bldgTile = BLDG_TILE; _lodEdge = 0; _lightTile = 0;
  _farAtlasURL = null;
  // (DC: the same; its cherry trees round the Tidal Basin are its own landscape's)
  const usTrees = _usLevel(opts.level);
  _treeTint = usTrees ? new THREE.Color(0.62, 0.78, 0.55) : null;
  _treeExclude = new Set();
  _resetCollapseFx();
  _debrisSet = LEVEL_DEBRIS[opts.level] ? opts.level : 'default';
  _boxDebrisTint = MAP_LEVELS[opts.level]?.boxTint != null ? new THREE.Color(MAP_LEVELS[opts.level].boxTint) : null;
  // The ring stands on Hutchinson Field unless a level moves it (dc.js does)
  setArenaSite();
  kitTints(!opts.range && opts.level === 'chicago');
  const res = opts.range ? buildRange(scene, world, opts, CITY_KIT, _RANGE_KIT) : opts.level === 'chicago' ? buildChicago(scene, world, opts, CITY_KIT)
    : (MAP_LEVELS[opts.level] || MAP_LEVELS.tokyo).build(scene, world, opts, CITY_KIT);
  // Queued collapse effects, a few buildings per frame (see _drainCollapseFx)
  // (by name: an online guest runs this one animator and none of the others, game.js updateWorldEffects)
  world.tickFalls = () => { _drainCollapseFx(world); _updateFalls(world); };
  (world.strikeWreck = (...a) => strikeWreck(world, ...a), res.cityAnimators || (res.cityAnimators = [])).push({ update: world.tickFalls });
  // (the rigid-body engine for the pieces of a collapse: fetched now, off the loading path; until it is there they fall by the simple rule)
  // (not on phones: their few pieces fall by the simple rule, and the download and the solver's time are saved)
  if (!world.noStructure && !isMobile) (globalThis.__taste?.later || ((f) => f()))(loadChunkPhysics);
  return res;
}

// Pigeon flock: 14 birds drifting in slow lazy circles overhead. Wings
// flap via a sine curve in the animator. Three IMs (body, wing-L, wing-R)
// plus an animator object that the main loop ticks.
function makePigeonFlock(scene) {
  const COUNT = 14;
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.85 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 0.8, side: THREE.DoubleSide });
  const bodyGeom = new THREE.BoxGeometry(0.45, 0.35, 1.0);
  const wingGeom = new THREE.BoxGeometry(1.4, 0.05, 0.45);
  const bodyIM = new THREE.InstancedMesh(bodyGeom, bodyMat, COUNT);
  const wingLIM = new THREE.InstancedMesh(wingGeom, wingMat, COUNT);
  const wingRIM = new THREE.InstancedMesh(wingGeom, wingMat, COUNT);
  bodyIM.frustumCulled = false; wingLIM.frustumCulled = false; wingRIM.frustumCulled = false;
  scene.add(bodyIM); scene.add(wingLIM); scene.add(wingRIM);
  // Each pigeon has its own circle: random center, radius, height,
  // angular speed, phase, and wing-flap phase offset.
  const birds = [];
  for (let i = 0; i < COUNT; i++) {
    birds.push({
      cx: (Math.random() - 0.5) * 600,
      cz: (Math.random() - 0.5) * 600,
      r:  20 + Math.random() * 80,
      y:  35 + Math.random() * 45,
      omega: 0.18 + Math.random() * 0.25, // rad/s
      phase: Math.random() * Math.PI * 2,
      flapPhase: Math.random() * Math.PI * 2,
      flapHz: 6 + Math.random() * 3,
    });
  }
  const dummy = new THREE.Object3D();
  // Update writes new matrices each frame.
  function update(dt, time) {
    for (let i = 0; i < COUNT; i++) {
      const b = birds[i];
      const a = b.phase + time * b.omega;
      const x = b.cx + Math.cos(a) * b.r;
      const z = b.cz + Math.sin(a) * b.r;
      // Tangent direction for the bird's heading
      const yaw = a + Math.PI / 2;
      const flap = Math.sin(b.flapPhase + time * b.flapHz);
      // Body
      dummy.position.set(x, b.y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      bodyIM.setMatrixAt(i, dummy.matrix);
      // Wings flap up/down with the sine curve
      const wingTilt = flap * 0.8;
      // Left wing
      dummy.position.set(x, b.y + 0.05, z);
      dummy.rotation.set(0, yaw, wingTilt);
      dummy.updateMatrix(); wingLIM.setMatrixAt(i, dummy.matrix);
      // Right wing -- mirror
      dummy.rotation.set(0, yaw + Math.PI, wingTilt);
      dummy.updateMatrix(); wingRIM.setMatrixAt(i, dummy.matrix);
    }
    bodyIM.instanceMatrix.needsUpdate = true;
    wingLIM.instanceMatrix.needsUpdate = true;
    wingRIM.instanceMatrix.needsUpdate = true;
  }
  return { update };
}

// -------------------- Cars --------------------
const CAR_COLORS = [0xff3344, 0x33aaff, 0xffcc33, 0xffffff, 0x222222, 0x44aa66, 0xaa44ff];

// --------------- GLB car templates ---------------
// v2 Japanese vehicles: front faces +Z, bottom-centre origin, real-world metres
// (len). Clones are scaled by CAR_UPM (scale.js), so a bus stays ~3x a kei van.
// parked:false keeps long vehicles out of the kerbside parking rows.
// weight = relative share of moving traffic (bus ≈ 6%).
// levels: the levels whose traffic uses it (default: every level).
// (every level's traffic comes from its own manifest; Chicago's US fleet is shared by the US levels)
const CAR_GLBS = [];
// Old Meshy cars, loaded only if none of the v2 vehicles load
const CAR_GLBS_FALLBACK = [
  { url: './assets/cars/car_1.glb' },
  { url: './assets/cars/car_2.glb' },
];
// How far over the street a car's own origin stands
const ROAD_Y = 0.27;
/** The ways into short ends one can only turn round in (edge * 2, + 1 when it is driven from b to a): no exit but back, or none but into another such. */
function _traps(net) {
  if (net._trap) return net._trap;
  const dead = new Map(); let more = true;
  for (let k = 0; more && k < 12; k++) {
    more = false;
    net.edges.forEach((e, ei) => { for (const d of [0, 1]) {
      const key = ei * 2 + d; if (dead.has(key) || (e.way && (e.way > 0) !== (d === 0))) continue;
      const to = d ? e.a : e.b, on = net.nodes[to].edges.filter((q) => q !== ei && _open(net.edges[q], to)); if (e.way && !on.length) continue;
      const deep = on.map((q) => dead.get(q * 2 + (net.edges[q].a === to ? 0 : 1))); if (deep.includes(undefined)) continue;
      const len = e.len + Math.max(0, ...deep); if (len < 20) { dead.set(key, len); more = true; }
    } });
  }
  return (net._trap = dead);
}
/** Where a lane runs from the middle of its street: each side has as many as fit it, the kerb's own (parked cars) left out. */
function laneOffset(e, lane) {
  const half = e.laneOff * 2, u = e.rule; if (e.keep !== undefined) return e.keep; // (one lane, there: beside the rails)
  if (u) return u.lo + (Math.min(u.n - 1, Math.floor(lane * u.n)) + 0.5) * (u.hi - u.lo) / u.n; // (a street with marks of its own: levels/streets.js)
  if (e.way && !e.median) { const n = _lanes(e); return n < 2 ? 0 : ((Math.min(n - 1, Math.floor(lane * n)) + 0.5) / n * 2 - 1) * (half - 0.75); } // (one way: its lanes lie across the whole of it)
  if (half < 2) return half * 0.42;
  const mid = e.median || 0, room = half - 0.75 - mid, n = _lanes(e); // (median: half of what stands down the middle)
  return mid + (Math.min(n - 1, Math.floor(lane * n)) + 0.5) * room / n;
}
// (e.most: no more than so many: a house stands at the kerb there)
const _lanes = (e) => (e.keep !== undefined ? 1 : e.rule ? e.rule.n : e.way && !e.median ? Math.min(4, Math.max(1, Math.round((e.laneOff * 4 - 1.5) / 1.45))) : e.laneOff < 1 ? 1 : Math.min(e.most || 4, Math.max(1, Math.floor((e.laneOff * 2 - 0.75 - (e.median || 0)) / 0.78))));
const _laneNo = (e, lane) => { const n = _lanes(e); return Math.min(n - 1, Math.floor(lane * n)); };
/** May this vehicle go down that street? (Long ones keep to wide streets, lorries off Lake Shore Drive: levels mark it noTrucks; a street for buses alone: busOnly, and the net too.) */
const _LORRY = /^fleet:(garbage|cement|dump|tow|flatbed|semi|tanker|taco|parcel|bread|mail|food)/;
const _mayUse = (c, e) => !(c.minRoadW && (e.rule ? !e.rule.big : e.laneOff * 4 < c.minRoadW)) && !(e.noTrucks && c.lorry) && !(e.busOnly && !c.bus);
/** Down a one-way street only its own way (e.way: 1 from a to b, -1 from b to a): the node one enters it by, or either. */
const _enter = (e) => (e.way ? (e.way > 0 ? e.a : e.b) : Math.random() < 0.5 ? e.a : e.b);
/** May one drive into it from that end? (shut: a way that leads nowhere, levels/sfStreets.js openWays) */
const _open = (e, node) => (!e.way || (e.way > 0 ? e.a : e.b) === node) && !(e.shut && e.shut & (node === e.a ? 1 : 2));
/** The lane a car keeps to (0: by the middle, or at a one-way street's left kerb; to 1): buses in the red one, the others left of it. */
function _laneIn(c, e) {
  const u = e.rule, r = c._rides ??= Math.random();
  if (!u) return c.minRoadW ? 0 : r;
  return c.minRoadW ? 0.999 : u.bus ? r * (r > 0.93 ? 1 : (u.n - u.bus) / u.n) * 0.999 : r;
}
const _carTemplates = []; // array of { scene, box, len, parked } after loading

/** Car clone length in world units (old templates have no len: a 4.5 m sedan). */
function _carTargetLen(tpl) {
  return (tpl.len || 4.5) * CAR_UPM;
}

const _carLoading = new Map(); // url -> promise (each vehicle loads once)
// Level whose traffic is spawned (buildCity sets it); templates tagged with
// other levels are skipped.
let _carLevel = 'tokyo';
const _carFor = (t) => !t.levels || t.levels.includes(_carLevel);

let _making = Promise.resolve();
/** The page's other work first (a timer would be held back to one a second in a tab that is not looked at). */
const _breath = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
function _loadCarList(list, onProgress) {
  // (a model made here, fleet.js, takes 20 ms, and there are fifty with the light ones: each has a turn of its own, or the page stands still for a second)
  const turn = (fn) => { const p = _making.then(_breath).then(fn); _making = p.catch(() => {}); return p; };
  const once = (def, load) => { if (!_carLoading.has(def.url)) _carLoading.set(def.url, load()); return _carLoading.get(def.url); };
  return Promise.all(list.map((def, idx) => once(def, () =>
    (def.build ? Promise.resolve(def.ready).then(() => turn(() => ({ scene: def.build() }))) : _cachedGLB(def.url)).then(async (gltf) => {
      const s = gltf.scene;
      let meshCount = 0;
      s.traverse((o) => { if (o.isMesh) { meshCount++; o.castShadow = true; o.receiveShadow = true; } });
      if (meshCount === 0) {
        reportLoadError('CarGLB', def.url, new Error('no meshes found'));
        return;
      }
      // albedo: a per-model base-colour scale (a white body over a level's bloom threshold)
      if (def.albedo) s.traverse((o) => { if (o.isMesh && o.material.color) o.material.color.multiplyScalar(def.albedo); });
      _carTemplates.push({ url: def.url, scene: s, box: new THREE.Box3().setFromObject(s), len: def.len, parked: def.parked !== false, kerb: !!def.kerb, paints: def.paints || null, weight: def.weight ?? 1, mix: def.mix || null, levels: def.levels, minRoadW: def.minRoadW, pace: def.pace, lightBar: !!def.lightBar && !_noLamps, flash: _noLamps ? null : _flashMats(s) });
      if (onProgress) onProgress(idx + 1, list.length, def.url.split('/').pop().replace('.glb', ''));
      if (def.build) { if (!isMobile) { const g0 = [], g1 = [], low = await turn(() => def.build(true)); s.traverse((o) => { if (o.isMesh) g0.push(o.geometry); }); low.traverse((o) => { if (o.isMesh) g1.push(o.geometry); }); g0.forEach((g, i) => _lod1ByGeom.set(g, g1[i])); } return undefined; } // (its light model, for far off)
      return _attachLod1(def.url, s).then(() => { // (paired with its far model as it came; then off with the lamps)
        if (_noLamps) { const lamps = []; s.traverse((o) => { if (o.isMesh && _LAMP.test(o.material.name || '')) lamps.push(o); }); for (const o of lamps) o.removeFromParent(); }
      });
    }).catch((err) => {
      reportLoadError('CarGLB', def.url, err);
      _carLoading.delete(def.url);
      if (onProgress) onProgress(idx + 1, list.length, 'error');
    })
  )));
}

// The paints a model comes in (its own colour times these; none: as it is). A model listed here is what stands parked.
const CAR_PAINTS = [
  [/sf_hatch_ev\./, [0xffffff, 0xc23a30, 0x4a4d54, 0x4c7fb8, 0x6f9a78]], [/sf_sedan\./, [0xffffff, 0xd8c39a, 0x9c3a34, 0x54585f]], [/sf_suv\./, [0xffffff]],
  [/tokyo_sedan\./, [0xffffff, 0x3c3f45, 0xa8adb4]], [/tokyo_kei_car\./, [0xffffff, 0xffb9a8]], [/tokyo_kei_van\./, [0xffffff, 0x9fb4c4]], [/tokyo_minivan\./, [0xffffff]],
];
const _painted = new Map(); // `${material.uuid}|${paint}` -> the material in that paint
function _paintCar(group, paints) {
  const hex = paints[Math.floor(Math.random() * paints.length)];
  if (hex === 0xffffff) return;
  group.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const key = o.material.uuid + '|' + hex;
    let m = _painted.get(key);
    if (!m) { m = o.material.clone(); m.name = o.material.name; m.color.multiply(new THREE.Color(hex)); m.userData.shared = true; snowMaterial(m); _painted.set(key, m); }
    o.material = m;
  });
}

/** Every material this city's traffic and parked cars are drawn with (a paint not yet mixed gets its snow in _paintCar). */
export function forEachCarMaterial(fn) {
  for (const t of _carTemplates) if (_carFor(t)) t.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) fn(m); });
  for (const m of _painted.values()) fn(m);
}

// (the first visit's street: Chicago's traffic, less what is made with its people in it)
const FIRST_CARS = /cta_bus|chicago_taxi|sf_(hatch_ev|sedan|suv)\./;
/** The level's vehicle defs (shared v2 vehicles plus the level's own). */
function _levelCars(level) {
  if (level === 'first') return [...chicagoVehicleGLBs(), ...sfVehicleGLBs().map((v) => ({ ...v, levels: ['chicago'] }))].filter((d) => FIRST_CARS.test(d.url));
  // DC drives Chicago's US fleet (less the CTA bus) plus its own; tagging
  // both levels on the shared templates leaves Chicago's traffic as it was
  // (NYC the same)
  // (its three scanned saloons are out: what a private car looks like is San Francisco's three clean models in the paints
  // below, in every American city. A quarter of the triangles, and a street of cars is not three cars over and over)
  const american = ['chicago', ...Object.keys(MAP_LEVELS).filter((k) => k !== 'tokyo')];
  const us = chicagoVehicleGLBs().filter((v) => !/sedan_(red|blue|silver)/.test(v.url)).map((v) => ({ ...v, levels: /cta_bus/.test(v.url) ? ['chicago'] : /chicago_taxi/.test(v.url) ? american.filter((k) => k !== 'nyc' && k !== 'dc') : /police_suv/.test(v.url) ? american.filter((k) => k !== 'dc') : american })); // (Washington's cabs and police are its own: fleet.js)
  const private_ = sfVehicleGLBs().filter((v) => /sf_(hatch_ev|sedan|suv)\./.test(v.url)).map((v) => ({ ...v, levels: american }));
  const fleet = level === 'tokyo' ? [] : fleetVehicles(american, isMobile, _cachedGLB, level);
  const own = level === 'chicago' ? [...us, ...private_, ...fleet] : MAP_LEVELS[level] ? [...us.filter((v) => v.levels.includes(level)), ...(level === 'tokyo' ? [] : [...private_, ...fleet]), ...MAP_LEVELS[level].vehicles()] : [];
  const all = new Map();
  for (const d of [...CAR_GLBS.filter((d) => !d.levels || d.levels.includes(level)), ...own]) {
    const paints = CAR_PAINTS.find(([re]) => re.test(d.url));
    if (!all.has(d.url)) all.set(d.url, paints ? { ...d, kerb: true, paints: paints[1] } : d);
  }
  return [...all.values()];
}

/** Load the level's car GLB templates. Call once at startup (and again for a level picked later). */
export async function loadCarTemplates(onProgress, level = 'tokyo') {
  await _loadCarList(_levelCars(level), onProgress);
  if (_carTemplates.length === 0) await _loadCarList(CAR_GLBS_FALLBACK, onProgress);
}

function _cloneCarScene(tpl) {
  const group = new THREE.Group();
  tpl.scene.traverse((o) => {
    if (o.isMesh) {
      const m = new THREE.Mesh(o.geometry, o.material);
      o.updateWorldMatrix(true, false);
      m.applyMatrix4(o.matrixWorld);
      m.castShadow = false; // moving cars: too small to matter in the shadow pass
      m.receiveShadow = true;
      group.add(m);
    }
  });
  return group;
}

// A police car's two lenses are two draws more: weak phones, at the edge of their budget, have it without them.
const _LAMP = /lightbar_(red|blue)/, _noLamps = isMobile && Q_LOW;
/** A vehicle's own light-bar lens materials (lightbar_red / lightbar_blue), if any. */
function _flashMats(scene) {
  const f = {};
  scene.traverse((o) => { if (o.isMesh) { const m = _LAMP.exec(o.material.name || ''); if (m) f[m[1]] = o.material; } });
  return f.red && f.blue ? f : null;
}

// Police light bar: shared by every flashing car, toggled in Car.update
let _lightBarGeom = null;
const _lightBarMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2020, emissiveIntensity: 2.2 });
const markSharedGeom = (g) => { g.userData.shared = true; return g; };

/** What the GRAB prompt calls a vehicle. */
function _vehicleLabel(tpl) {
  const u = tpl.url || '', m = /^fleet:(.*)$/.exec(u);
  if (m) return [[/patrol/, 'POLICE CAR'], [/police_bike/, 'MOTORCYCLE'], [/pedicab/, 'PEDICAB'], [/metrobus|coach/, 'BUS'], [/^food/, 'FOOD TRUCK'], [/mail/, 'MAIL TRUCK'], [/sedan/, 'CAR'], [/suv/, 'SUV'], [/pickup/, 'PICKUP'], [/sports|convertible/, 'SPORTS CAR'], [/jeep/, 'JEEP'], [/limo/, 'LIMO'], [/motorcycle/, 'MOTORCYCLE'], [/ambulance/, 'AMBULANCE'], [/fire|ladder/, 'FIRE TRUCK'], [/garbage/, 'GARBAGE TRUCK'], [/school/, 'SCHOOL BUS'], [/mixer/, 'CEMENT MIXER'], [/tanker/, 'TANKER'],
    [/sightseeing|coach/, 'BUS'], [/cab$/, 'TAXI'], [/courier/, 'BICYCLE'], [/cable/, 'CABLE CAR'], [/pcc|tram|light_rail/, 'STREETCAR'], [/train/, 'TRAIN'], [/bicycle/, 'BICYCLE'], [/moped/, 'SCOOTER'], [/robot/, 'CAR'], [/taco/, 'FOOD TRUCK'], [/ice_cream/, 'ICE CREAM VAN'], [/van/, 'VAN'], [/./, 'TRUCK']].find(([re]) => re.test(m[1]))[1];
  return /bus/.test(u) ? 'BUS' : /taxi/.test(u) ? 'TAXI' : /police/.test(u) ? 'POLICE CAR' : /truck/.test(u) ? 'TRUCK' : /van/.test(u) ? 'VAN' : 'CAR';
}

let _carNo = 0;
export class Car {
  constructor(x, z, axis /* 'x' or 'z' */, dir /* +1/-1 */, model = null /* a _carTemplates entry: this one, not a weighted pick */) {
    this.dead = false;
    this.axis = axis; this.dir = dir;
    this.speed = 4.6 + Math.random() * 3.2; // (13 to 22 m/s, at a car's own size)
    this.cruise = this.speed; // the speed it eases back to behind a clear road (below: times its kind's pace)
    this.len = 4.5 * CAR_UPM; // length (u) for following gaps; GLB cars set their own
    const root = new THREE.Group();
    root.position.set(x, ROAD_Y, z);

    let tpls = _carTemplates.filter(_carFor);
    if (tpls.filter((t) => /^fleet:/.test(t.url) && t.weight).length > 9) tpls = tpls.filter((t) => !t.kerb); // (the kerb's own models stand at the kerb)
    if (tpls.length > 0) {
      // GLB car: pick a template by traffic weight
      const share = (t) => t.mix?.[_carLevel] ?? t.weight;
      let pick = Math.random() * tpls.reduce((s, t) => s + share(t), 0);
      let tpl = tpls[tpls.length - 1];
      for (const t of tpls) { pick -= share(t); if (pick < 0) { tpl = t; break; } }
      if (model) tpl = model;
      const clone = _cloneCarScene(tpl);
      if (tpl.paints) _paintCar(clone, tpl.paints);
      // Long vehicles (buses, 10 m+; or a model's own minRoadW) keep to the
      // major streets: Loop bus routes run on State, Michigan, Madison,
      // Jackson... not 4.5u side streets
      this.minRoadW = tpl.minRoadW ?? (tpl.len && tpl.len >= 10 ? 6.5 : 0);
      this.lorry = _LORRY.test(tpl.url); this.bus = /bus/.test(tpl.url); if (tpl.pace) { this.speed *= tpl.pace; this.cruise = this.speed; }
      const size = tpl.box.getSize(new THREE.Vector3());
      const targetLen = _carTargetLen(tpl);
      this.len = targetLen; this.label = _vehicleLabel(tpl); this.kind = tpl.url; this.metres = tpl.len || 4.5;
      const s = targetLen / Math.max(size.x, size.y, size.z);
      clone.scale.setScalar(s);
      clone.updateMatrixWorld(true);
      const cloneBox = new THREE.Box3().setFromObject(clone);
      clone.position.y = -cloneBox.min.y - ROAD_Y; // sit on road surface
      root.add(clone);
      if (tpl.flash) this._flash = tpl.flash; // the model's own lenses: flash them
      else if (tpl.lightBar) {
        // Roof light bar (the model's is unlit): one shared material flashed
        // red/blue for every police car, so it costs a draw per car only
        const cl = targetLen;
        const lb = new THREE.Mesh(_lightBarGeom || (_lightBarGeom = markSharedGeom(new THREE.BoxGeometry(1, 1, 1))), _lightBarMat);
        lb.scale.set(cl * 0.28, cl * 0.035, cl * 0.07);
        lb.position.set(0, cloneBox.max.y - cloneBox.min.y - ROAD_Y + cl * 0.015, -cl * 0.04);
        root.add(lb);
        this._lightBar = true;
      }
      // LOD1 swap targets (geometry only; the material is shared)
      this._lodMeshes = clone.children
        .filter((m) => _lod1ByGeom.has(m.geometry))
        .map((m) => ({ mesh: m, g0: m.geometry, g1: _lod1ByGeom.get(m.geometry) }));
      this._far = false;
    } else {
      // Procedural fallback
      const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
      const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x111111 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x88ccff, roughness: 0.1, metalness: 0.6 });
      const lightMat = new THREE.MeshStandardMaterial({ color: 0xffeeaa, emissive: 0xffee99, emissiveIntensity: 1.2 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 3.4), bodyMat);
      body.castShadow = true;
      root.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.6), glassMat);
      cabin.position.set(0, 0.65, -0.1);
      root.add(cabin);
      for (const sx of [-0.7, 0.7]) {
        for (const sz of [-1.1, 1.1]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8), dark);
          w.rotation.z = Math.PI / 2; w.position.set(sx, -0.35, sz);
          root.add(w);
        }
      }
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), lightMat);
      hl.position.set(-0.45, 0.0, 1.7); root.add(hl);
      const hr = hl.clone(); hr.position.x = 0.45; root.add(hr);
      for (const m of root.children) { m.position.y += 0.65; m.position.multiplyScalar(CAR_UPM / 0.8); m.position.y -= ROAD_Y; m.scale.multiplyScalar(CAR_UPM / 0.8); } // (its boxes are drawn at 0.8 units a metre)
    }

    if (axis === 'x') root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    else if (dir < 0) root.rotation.y = Math.PI;

    this.root = root;
  }

  /** Put the car on road-network edge ei (see buildRoadNet), heading away
   *  from node `from`, t units along it. */
  _placeOnNet(net, ei, from, t) {
    this.net = net;
    this.edge = ei;
    this.lane = _laneIn(this, net.edges[ei]); // (which of its side's lanes: laneOffset)
    this.from = from;
    this.t = t;
    if (this._gs) carAfresh(this); // (out of the hole it stood in)
    this._occupy(ei);
    this._netPose();
  }

  /** Move this car to edge ei's list in net._occ (the cars on each edge, for
   *  following gaps): touched only on an edge change, never per frame. */
  _occupy(ei) {
    const occ = this.net._occ || (this.net._occ = new Map());
    if (this._occEdge !== undefined) {
      const l = occ.get(this._occEdge), k = l ? l.indexOf(this) : -1;
      if (k >= 0) l.splice(k, 1);
    }
    let l = occ.get(ei);
    if (!l) occ.set(ei, l = []);
    l.push(this);
    this._occEdge = ei;
  }

  /** Following distance: ease toward the speed of the nearest car ahead on
   *  this edge in this direction, slowing as the bumper gap drops under 1.5
   *  car lengths and stopping under 0.3 (one short list per edge, no
   *  all-pairs). Back to cruise speed on a clear road. */
  _follow(dt) {
    let list = this.net._occ && this.net._occ.get(this.edge);
    if (!list || this._occEdge !== this.edge) { this._occupy(this.edge); list = this.net._occ.get(this.edge); }
    // Cars that stopped updating (removed without dying, e.g. the menu's
    // shader-prewarm traffic) drop out after half a second, those that never did at once: a street was shut behind them for good
    const now = this._seen = performance.now();
    // (queue: where the lights stand by the survey, levels/signals.js driveTo, those in one lane wait behind one another, and
    //  behind who waits over the end of this edge)
    const e = this.net.edges[this.edge], queue = this.net.signals?.queue, mine = queue ? _laneNo(e, this.lane) : 0;
    let lead = null, gap = Infinity;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (c.dead || !(now - c._seen <= 500)) { list.splice(i, 1); if (c !== this && !c.dead) c._occEdge = undefined; continue; }
      if (c === this || c.from !== this.from || (queue ? _laneNo(e, c.lane) !== mine : c.lane !== this.lane) || c.t <= this.t) continue;
      if (c.t - this.t < gap) { gap = c.t - this.t; lead = c; }
    }
    // (streets full all round a block, each queue's head waiting for the tail of the next: after some seconds one takes another way, or squeezes in)
    if (queue && !this.net.keepClear) {
      if (this.speed < 0.15 && !this._red) { const w = this._still || 0; this._still = w + dt; if (Math.floor(this._still / 2.5) > Math.floor(w / 2.5)) this._aheadOf = -1; if (this._still > 9 + (this._rides || 0) * 8) { this._still = 0; this._push = 1.5; } } else if (this.speed > 0.6) this._still = 0;
      if (this._push > 0) this._push -= dt;
    }
    if (queue && !lead && !(this._push > 0)) for (let q = e, from = this.from, run = e.len - this.t; run < this.len * 1.5 + 3;) {
      // (on over the end of it, and at a junction into the street it means to take)
      const k = q.on?.[from] ?? (q === e && !this.net.keepClear ? this._ahead() : -1); if (k < 0) break;
      from = from === q.a ? q.b : q.a; q = this.net.edges[k]; const its = _laneNo(q, q.rule ? _laneIn(this, q) : this.lane);
      for (const c of this.net._occ.get(k) || []) if (!c.dead && c !== this && c.from === from && now - c._seen < 500 && _laneNo(q, c.lane) === its && run + c.t < gap) { gap = run + c.t; lead = c; }
      if (lead) break;
      run += q.len;
    }
    let v = this.cruise;
    if (lead) {
      const bump = gap - (this.len + lead.len) / 2, stop = 0.3 * this.len, near = 1.5 * this.len;
      if (bump < near) v = Math.min(v, lead.speed) * Math.max(0, Math.min(1, (bump - stop) / (near - stop)));
      if (queue) { const s = Math.max(0, bump - 0.1) * 3 + lead.speed; if (this.speed > s) this.speed = s; } // (and brakes in the room there is: eased off alone it slid on into who stood there)
    }
    // A red light (levels/signals.js): stop at its line, unless already over it, or running from the kaiju
    this._red = false;
    let light = !this._flees && e.lights && e.lights[this.from === e.a ? e.b : e.a];
    while (light && light.next && light.line - this.t - this.len / 2 <= -0.25) light = light.next; // (several junctions on one edge: the next of them)
    if (light) {
      const room = light.line - this.t - this.len / 2, c = lightAt(this.net.signals.time, light.across);
      if (room > -0.25 && (c === 'red' || (c === 'yellow' && room > this.speed * 0.5) || (queue && !this.net.keepClear && room < 1.5 && !(this._push > 0) && light.line < e.len && this._shut()))) { this._red = c !== 'green'; const s = Math.max(0, room - 0.12) * 2.2; if (s < v) v = s; if (this.speed > s) this.speed = s; } // (whatever the car ahead asks for: one that stood over the line let the next slide past it)
    }
    // A train on the line across the street (levels/metraLine.js): wait for it, unless already over the rails
    if (e.rail && !this._flees) for (const r of e.rail) {
      const room = (this.from === e.a ? r.t : e.len - r.t) - 2.4 - this.t - this.len / 2;
      if (room > -0.6 && room < 12 && r.busy()) { const s = Math.max(0, room - 0.12) * 2.2; if (s < v) { v = s; if (this.speed > s) this.speed = s; } }
    }
    if (e.pit) v = pitAhead(this, e, v, dt); // (the street is broken: groundCars.js)
    this.speed += (v - this.speed) * Math.min(1, dt * 4);
  }

  /** (San Francisco's: net.keepClear.) The ways on from a junction: all but the one it came by, none against the traffic; wide: those a long one may take. */
  _waysOn(node) {
    const net = this.net, e = net.edges[this.edge], out = net.nodes[node].edges;
    let may = net.oneWay ? out.filter((ei) => ei !== this.edge && _open(net.edges[ei], node)) : out; if (net.busOnly && !this.bus) { const mine = may.filter((ei) => ei === this.edge || !net.edges[ei].busOnly); if (mine.length > (net.oneWay ? 0 : 1)) may = mine; }
    if (net.oneWay && may.length > 1) { const s = this.from === e.a ? 1 : -1, on = may.filter((ei) => { const q = net.edges[ei]; return (q.dx * e.dx + q.dz * e.dz) * s * (q.a === node ? 1 : -1) > -0.9; }); if (on.length) may = on; } // (nor back by the other carriageway, over what lies between)
    if (!may.length && net.oneWay && !e.way) return { ways: [this.edge], wide: [] }; // (nothing on from it but streets that come this way: it turns round)
    let ways = may.length ? may : out; if (net.openWays) ways = net.openWays(ways, this.edge); // (all of them the wrong way: a mistake of the map's, and it goes on)
    return { ways, wide: this.minRoadW || this.lorry || net.busOnly ? ways.filter((ei) => ei !== this.edge && _mayUse(this, net.edges[ei])) : [] };
  }

  /** Is there room for it in any street on from there? */
  _roomOut(node) {
    const { ways, wide } = this._waysOn(node);
    return (wide.length ? wide : ways).some((ei) => (ei !== this.edge || ways.length < 2) && _roomIn(this.net, this, ei, node));
  }

  /** (San Francisco's: net.keepClear; the others wait at the mouth of the street they mean to take: _ahead, _shut.)
   *  The junction kept clear: with those who wait at the next lights standing back to it in every street on from it, a car waits before it.
   *  (It drove in among them: where two crossings lie closer together than a van is long, they stood in one another, forty to a heap.)
   *  Three quarters of a minute of it, longer than any light is red, then it goes all the same: a ring of full streets would never come loose. */
  _keepClear(dt) {
    const net = this.net, e = net.edges[this.edge], left = e.len - this.t - this.len / 2, node = this.from === e.a ? e.b : e.a;
    if (left > 3 || this._flees || this.route || net.nodes[node].edges.length < 3) { this._waits = 0; return; }
    if (this._full === undefined || (this._looks = (this._looks || 0) + 1) % 6 === 0) this._full = !this._roomOut(node);
    if (!this._full) { this._waits = 0; return; }
    if ((this._waits = (this._waits || 0) + dt) > 45) return;
    const s = Math.max(0, left - 0.05) * 2.2; if (this.speed > s) this.speed = s;
  }


  /** The edge it takes at the end of this one: chosen once, before it is there. -1: off the map, -2: back the way it came. */
  _ahead() {
    if (this._aheadOf === this.edge && this._aheadFrom === this.from) return this._next;
    const net = this.net, e = net.edges[this.edge], node = this.from === e.a ? e.b : e.a;
    this._aheadOf = this.edge; this._aheadFrom = this.from;
    let out = net.oneWay ? net.nodes[node].edges.filter((ei) => _open(net.edges[ei], node)) : net.nodes[node].edges;
    if (net.busOnly && !this.bus) { const mine = out.filter((ei) => ei === this.edge || !net.edges[ei].busOnly); if (mine.some((ei) => ei !== this.edge)) out = mine; }
    // (not into a stub of a street it could only turn round in, if there is another way)
    if (net.signals?.queue && out.length > 1) { const trap = _traps(net), on = out.filter((ei) => ei === this.edge || !trap.has(ei * 2 + (net.edges[ei].a === node ? 0 : 1))); if (on.some((ei) => ei !== this.edge)) out = on; }
    if (net.openWays) out = net.openWays(out, this.edge); // (nor into one that has a hole across it)
    // Any edge but the one we came along (U-turn only at dead ends)
    let next = this.edge;
    if (net.oneWay && !out.some((ei) => ei !== this.edge)) return (this._next = e.way ? -1 : -2);
    // (mostly straight on, as the traffic of an avenue goes)
    const on = net.oneWay && Math.random() < 0.72 ? out.find((ei) => { const q = net.edges[ei], s = (q.a === node ? 1 : -1) * (this.from === e.a ? 1 : -1); return ei !== this.edge && (q.dx * e.dx + q.dz * e.dz) * s > 0.8 && _mayUse(this, q); }) : undefined;
    if (on !== undefined) next = on;
    else if (out.length > 1 || out[0] !== this.edge) {
      const wide = this.minRoadW || this.lorry ? out.filter((ei) => ei !== this.edge && _mayUse(this, net.edges[ei])) : [];
      // (queue: rather into a street with room in it than into the tail of those who wait at its lights)
      const room = net.signals?.queue && out.length > 2 ? (wide.length ? wide : out).filter((ei) => ei !== this.edge && _clearAt(net, this, ei, node, 0)) : [];
      if (room.length) next = room[Math.floor(Math.random() * room.length)];
      else if (wide.length) next = wide[Math.floor(Math.random() * wide.length)];
      else do { next = out[Math.floor(Math.random() * out.length)]; } while (next === this.edge);
    }
    return (this._next = next);
  }

  /** Is there room for it on edge ei, entered from node, t units along: nobody of its lane there, nor just over the end of a short one? */
  _roomOn(ei, node, t) {
    const net = this.net, now = performance.now();
    for (let q = net.edges[ei], k = ei, from = node, run = 0; ;) {
      const its = _laneNo(q, q.rule ? _laneIn(this, q) : this.lane);
      for (const c of net._occ.get(k) || []) if (c !== this && !c.dead && c.from === from && now - c._seen < 500 && _laneNo(q, c.lane) === its && Math.abs(run + c.t - t) < (c.len + this.len) * 0.5 + 0.12) return false;
      run += q.len; if (run > t + this.len + 1.2 || (k = q.on?.[from] ?? -1) < 0) return true;
      from = from === q.a ? q.b : q.a; q = net.edges[k];
    }
  }

  /** At its line with the light green: does the queue in the street it takes stand back to the junction? Then it waits, and keeps the crossing clear. */
  _shut() {
    const k = this._ahead(); if (k < 0) return false;
    const e = this.net.edges[this.edge], node = this.from === e.a ? e.b : e.a, q = this.net.edges[k], its = _laneNo(q, q.rule ? _laneIn(this, q) : this.lane), now = performance.now();
    return (this.net._occ.get(k) || []).some((c) => c !== this && !c.dead && c.from === node && c.speed < 0.8 && now - c._seen < 500 && _laneNo(q, c.lane) === its && c.t - c.len / 2 < this.len + 3);
  }

  _netPose(moved = 0) {
    const e = this.net.edges[this.edge];
    const a = this.net.nodes[this.from];
    const sgn = this.from === e.a ? 1 : -1;
    const dx = e.dx * sgn, dz = e.dz * sgn;
    // Right-hand traffic: the lane centre sits a quarter road width to the
    // right of the centreline ((-dz, dx) is "right" of heading (dx, dz)).
    const off = laneOffset(e, this.lane), p = this.root.position;
    const x = a.x + dx * this.t - dz * off, z = a.z + dz * this.t + dx * off;
    // On a bridge (levels/bridges.js): up on its deck, and nosing up and down its ramps
    if (e.deck) {
      const y = e.deck.lift(x, z), n = this.len * 0.4;
      p.y = ROAD_Y + y; this.root.rotation.order = 'YXZ'; this.root.rotation.x = Math.atan2(e.deck.lift(x - dx * n, z - dz * n) - e.deck.lift(x + dx * n, z + dz * n), n * 2);
      this._up = true;
    } else if (this._up) { p.y = ROAD_Y; this.root.rotation.x = 0; this._up = false; }
    // Off one street into the next: from where it was, round the corner, over a couple of its own lengths (it used to be
    // in the new lane, and facing along it, from one frame to the next)
    if (this._posedEdge !== e || this._posedFrom !== this.from) {
      const yaw = Math.atan2(dx, dz);
      if (this._posedEdge && Math.hypot(p.x - x, p.z - z) < 12) { this._cutX = p.x - x; this._cutZ = p.z - z; this._cutYaw = Math.atan2(Math.sin(this.root.rotation.y - yaw), Math.cos(this.root.rotation.y - yaw)); this._cut = 1; }
      this._posedEdge = e; this._posedFrom = this.from; this._yaw = yaw;
      if (!(this._cut > 0)) this.root.rotation.y = yaw;
    }
    if (this._cut > 0) {
      this._cut = Math.max(0, this._cut - moved / Math.max(1.4, this.len * 0.9, Math.hypot(this._cutX, this._cutZ) * 1.3));
      const k = this._cut * this._cut * (3 - 2 * this._cut);
      p.x = x + this._cutX * k; p.z = z + this._cutZ * k;
      this.root.rotation.y = this._yaw + this._cutYaw * k;
      return;
    }
    p.x = x; p.z = z;
  }

  _updateNet(dt) {
    const net = this.net;
    // (how fast it may go, it looks to every other frame: that is most of what a car costs)
    this._looked = (this._looked || 0) + dt; if (this._look = !this._look || this._flees || this._wait > 0) { this._follow(this._looked); this._looked = 0; }
    if (net.keepClear && net.signals?.queue) this._keepClear(dt);
    let e = net.edges[this.edge];
    // (a length of its bridge has come down: back the way it came)
    if (e.deck && e.deck.broken) {
      const p = this.root.position, s = this.from === e.a ? 1 : -1, d = this.speed * dt + this.len * 1.2;
      if (!e.way && e.deck.gone(p.x + e.dx * s * d, p.z + e.dz * s * d)) { this.t = e.len - this.t; this.from = this.from === e.a ? e.b : e.a; }
    }
    this.t += this.speed * dt;
    let guard = 0;
    while (this.t > e.len && guard++ < 4) {
      const node = this.from === e.a ? e.b : e.a; let next;
      if (net.keepClear) {
        if (net.signals?.queue && !this.route && !this._flees && net.nodes[node].edges.length > 2 && !((this._waits || 0) > 45) && !this._roomOut(node)) { this.t = e.len; this.speed = 0; break; } // (somebody else has just gone in)
        this.t -= e.len;
        const out = net.nodes[node].edges;
        if (net.nodes[node].leaves && !this.route) { // (the end of a one-way street at the edge of the map: out of town there, and in by another)
          for (let k = 0; k < 6; k++) { const [g, f] = net.gates[Math.floor(Math.random() * net.gates.length)]; if (k < 5 && !_roomIn(net, this, g, f)) continue; this._posedEdge = null; this._cut = 0; this._full = undefined; this._waits = 0; this._placeOnNet(net, g, f, 0); return; }
        }
        // Any edge but the one we came along (U-turn only at dead ends)
        next = this.edge;
        if (this.route) next = this.route.after(this, node); // (one that keeps to a line of its own: a bus)
        else if (out.length > 1) {
          const { ways, wide } = this._waysOn(node);
          // (queue: rather into a street with room in it than into the tail of those who wait at its lights)
          const room = net.signals?.queue && out.length > 2 ? (wide.length ? wide : ways).filter((ei) => ei !== this.edge && _roomIn(net, this, ei, node)) : [];
          if (room.length) next = room[Math.floor(Math.random() * room.length)];
          else if (wide.length) next = wide[Math.floor(Math.random() * wide.length)];
          else if (ways.length < 2) next = ways[0];
          else do { next = ways[Math.floor(Math.random() * ways.length)]; } while (next === this.edge);
        }
      } else {
        next = this._ahead();
        // (the queue stands back to here: it waits its turn at the mouth of the street. They drove on into one another, a heap of them at every busy
        //  corner. Not for ever: _push, in _follow)
        if (next >= 0 && net.signals?.queue && !this._flees && !(this._push > 0) && !this._roomOn(next, node, this.t - e.len)) { this.t = e.len; this.speed = 0; break; }
        this._aheadOf = -1;
        this.t -= e.len;
        if (next === -2) { this.from = node; continue; }
        if (next === -1) { this._comeIn(); e = net.edges[this.edge]; break; } // (off the end of the map: in again somewhere else)
      }
      this.edge = next;
      this.from = node; this._full = undefined; this._waits = 0;
      e = net.edges[next];
      if (e.rule) this.lane = _laneIn(this, e);
    }
    if (this._occEdge !== this.edge) this._occupy(this.edge);
    this._netPose(this.speed * dt);
  }

  /** Into the map again at the start of a street that begins at its edge. */
  _comeIn() {
    const net = this.net, w = net._ways ||= net.edges.map((e, i) => i).filter((i) => { const e = net.edges[i], from = e.way > 0 ? e.a : e.b; return e.way && (!e.deck || e.deck.cut) && !net.nodes[from].edges.some((k) => k !== i && (!net.edges[k].way || !_open(net.edges[k], from))); });
    for (let k = 0; k < 20 && w.length; k++) {
      const ei = w[Math.floor(Math.random() * w.length)], e = net.edges[ei];
      if (!_mayUse(this, e) || (k < 15 && !_clearAt(net, this, ei, _enter(e), 0))) continue;
      this._posedEdge = null; this._cut = 0; this.t = 0; this.edge = ei; this.from = _enter(e); this.lane = _laneIn(this, e);
      return;
    }
    const ei = _busyEdge(net); this._posedEdge = null; this._cut = 0; this.t = 0; this.edge = ei; this.from = _enter(net.edges[ei]); this.lane = _laneIn(this, net.edges[ei]);
  }

  update(dt, world, kaijuPos, cityRadius, blockSize) {
    if (this.dead) return;
    this._dt = dt;
    if (this._stuck) { stuckCar(this, dt); this._seen = performance.now(); this._afterMove(world, kaijuPos); return; } // (down in a hole)
    if (this.net) {
      // (a car far down the map moves every fourth frame, the four together: there it is a few pixels long. Half as far off, every other one)
      if (this._wait > 0) { this._wait--; this._late += dt; return; }
      const d2 = (this.root.position.x - kaijuPos.x) ** 2 + (this.root.position.z - kaijuPos.z) ** 2, far = d2 > 210 * 210 ? 3 : d2 > 120 * 120 ? 1 : 0;
      this._dt = dt += this._late || 0; this._wait = this._late === undefined ? _carNo++ % (far + 1) : far; this._late = 0; // (not all of them in the same frame)
      this._flees = (this.root.position.x - kaijuPos.x) ** 2 + (this.root.position.z - kaijuPos.z) ** 2 < 28 * 28;
      this._updateNet(dt);
      this._afterMove(world, kaijuPos);
      return;
    }
    const BLOCK = blockSize || 40;
    const root = this.root;
    // Move along the current axis
    if (this.axis === 'x') root.position.x += this.speed * this.dir * dt;
    else                   root.position.z += this.speed * this.dir * dt;

    // Decide whether we're crossing an intersection. Intersections sit at every
    // multiple of BLOCK along the perpendicular axis. We compute distance from
    // the nearest intersection on the axis we're DRIVING along.
    const along = this.axis === 'x' ? root.position.x : root.position.z;
    const phase = ((along + BLOCK / 2) % BLOCK + BLOCK) % BLOCK; // 0..BLOCK
    const distToCenter = Math.abs(phase - BLOCK / 2);
    const stepLen = Math.abs(this.speed * dt);
    if (distToCenter <= stepLen && (this._lastCrossDist || 1e9) > distToCenter) {
      // Just crossed an intersection -- 25% chance to turn 90°.
      if (Math.random() < 0.25) {
        // Snap to the intersection so the turn looks clean
        const snap = Math.round(along / BLOCK) * BLOCK;
        if (this.axis === 'x') root.position.x = snap;
        else                   root.position.z = snap;
        // Switch axis and pick a new direction (left or right turn).
        this.axis = this.axis === 'x' ? 'z' : 'x';
        this.dir = Math.random() < 0.5 ? 1 : -1;
        // Set lane offset so we drive on the correct side of the road
        if (this.axis === 'x') {
          root.position.z = Math.round(root.position.z / BLOCK) * BLOCK + (this.dir > 0 ? -2 : 2);
          root.rotation.y = this.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          root.position.x = Math.round(root.position.x / BLOCK) * BLOCK + (this.dir > 0 ? 2 : -2);
          root.rotation.y = this.dir > 0 ? 0 : Math.PI;
        }
      }
    }
    this._lastCrossDist = distToCenter;

    // Wrap around city bounds
    const lim = cityRadius + 30;
    if (root.position.x > lim) root.position.x = -lim;
    if (root.position.x < -lim) root.position.x = lim;
    if (root.position.z > lim) root.position.z = -lim;
    if (root.position.z < -lim) root.position.z = lim;
    this._afterMove(world, kaijuPos);
  }

  _afterMove(world, kaijuPos) {
    // (the length of bridge it was on has come down)
    if (this._up && this.net && this.net.edges[this.edge].deck?.broken && this.net.edges[this.edge].deck.gone(this.root.position.x, this.root.position.z)) { this.explode(world); return; }
    if (this._gs || broken()) carOnGround(this, this._dt || 0.016);
    if (this._lightBar) _lightBarMat.emissive.setHex(((performance.now() / 250) | 0) % 2 ? 0x2050ff : 0xff2020);
    if (this._flash) {
      const on = ((performance.now() / 250) | 0) % 2;
      this._flash.red.emissiveIntensity = on ? 3.0 : 0.15;
      this._flash.blue.emissiveIntensity = on ? 0.15 : 3.0;
    }
    // Stomped by kaiju
    const dx = kaijuPos.x - this.root.position.x;
    const dz = kaijuPos.z - this.root.position.z;
    // Far from the kaiju (and so from the chase camera): draw the LOD1 geometry
    if (this._lodMeshes && this._lodMeshes.length) {
      const far = dx * dx + dz * dz > LOD1_DIST * LOD1_DIST;
      if (far !== this._far) {
        this._far = far;
        for (const l of this._lodMeshes) l.mesh.geometry = far ? l.g1 : l.g0;
      }
    }
    if (dx * dx + dz * dz < (MINI.k < 1 ? 1.5 : 5 * 5)) { // (a small kaiju must step on it)
      this.explode(world);
    }
  }

  explode(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnExplosion(this.root.position.clone().setY(0.5), 0.45);
    world.tremble?.(0.15, 0.15);
    if (world.ground?.field) leaveWreck(this, this.root.parent, world.kaijuPos);
    this.root.parent && this.root.parent.remove(this.root);
    world.onCarDestroyed?.();
  }
}

// Road network the cars follow on a non-Tokyo level (set by its builder via
// CITY_KIT.setCarNet); null for Tokyo's block grid.
let _carNet = null;
carsKit({ laneOffset, lanes: _lanes, laneNo: _laneNo, net: () => _carNet });
/** What runs on a line of its own among the cars (a level's streetcars: levels/sfTransit.js), of this Car or a kind of it: { start(scene) -> the
 *  cars, when a run starts; again(scene) -> new ones for some that were lost, or null }. Gone with the net it came with. */
let _transit = null;

/** Road graph from polylines [{ points: [[x, z], ...], width }]. Points
 *  closer than `snap` are merged into one node, so roads that share
 *  endpoints (or cross at a shared vertex) become intersections. */
export function buildRoadNet(roads, snap = 1.5) {
  const nodes = [], edges = [];
  const key = (x, z) => Math.round(x / snap) + ':' + Math.round(z / snap);
  const byKey = new Map();
  const nodeAt = (x, z) => {
    const k = key(x, z);
    let i = byKey.get(k);
    if (i === undefined) { i = nodes.length; nodes.push({ x, z, edges: [] }); byKey.set(k, i); }
    return i;
  };
  for (const r of roads) {
    const pts = r.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = nodeAt(pts[i][0], pts[i][1]), b = nodeAt(pts[i + 1][0], pts[i + 1][1]);
      if (a === b) continue;
      const A = nodes[a], B = nodes[b];
      const len = Math.hypot(B.x - A.x, B.z - A.z);
      const ei = edges.length;
      edges.push({ a, b, len, dx: (B.x - A.x) / len, dz: (B.z - A.z) / len, laneOff: (r.width || 8) / 4, ...(r.way ? { way: r.way } : null), ...(r.rule ? { rule: r.rule } : null), ...(r.ride ? { ride: r.ride } : null), ...r.net }); // (r.net: way, median: see laneOffset)
      A.edges.push(ei); B.edges.push(ei);
    }
  }
  let total = 0;
  for (const e of edges) total += e.len;
  return { nodes, edges, total, oneWay: edges.some((e) => e.way) };
}

/** An edge of the net at random: by its length, and an avenue of many lanes before a side street. */
function _busyEdge(net) {
  if (!net._busy) { let t = 0; net._busy = net.edges.map((e) => (t += e.deck?.broken || e.shut || e.busOnly ? 0 : e.len * (e.deck?.cut && e.way ? 2.5 : 1) * /* (a tunnel's approach is busy) */ (e.rule ? e.rule.n * (e.rule.two ? 2 : 1) * (e.rule.big ? 1.2 : 0.7) : Math.min(5, Math.max(1, (e.laneOff * 4 / 5) ** 1.3))))); }
  const w = net._busy, r = Math.random() * w[w.length - 1];
  let a = 0, b = w.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (w[m] < r) a = m + 1; else b = m; }
  return a;
}
/** Is there room for this car just inside that street, in its lane? */
const _roomIn = (net, c, ei, from) => { const q = net.edges[ei], n = _laneNo(q, c.lane); return !(net._occ?.get(ei) || []).some((o) => o !== c && !o.dead && o.from === from && o.t < (o.len + c.len) * 0.6 && _laneNo(q, o.lane) === n); };
const _clearAt = (net, c, ei, from, t) => !(net._occ?.get(ei) || []).some((o) => o !== c && !o.dead && o.from === from && Math.abs(o.t - t) < (o.len + c.len) * 0.6);

const _tfF = new THREE.Frustum(), _tfM = new THREE.Matrix4(), _tfS = new THREE.Sphere(new THREE.Vector3(), 4);
let _tfAt = 0, _tfNear = 0, _tfClock = 0, _tfJam = 0;
const GATHER = { near: 165, share: 0.5, far: 185 };
/** The streets round the kaiju stay busy: a car a long way off and out of sight goes round to a street nearer, also out of
 *  sight (or well off down the road), until most of the traffic there is, is where it is seen. A couple of cars a frame. */
export function keepTrafficNear(cars, pos, camera, dt, fill = false /* a run is starting: all of it now, in sight or not */) {
  const net = _carNet, TRAFFIC = net?.gather || GATHER;
  if (!net || !net.edges.length || cars.length < 20) return;
  const d2 = (p) => (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
  if ((_tfClock -= dt) <= 0 || fill) { _tfClock = 0.5; _tfNear = 0; for (const c of cars) if (!c.dead && d2(c.root.position) < TRAFFIC.near ** 2) _tfNear++; }
  const full = _tfNear >= cars.length * TRAFFIC.share; if (full && !net.signals?.queue && !broken()) return;
  _tfF.setFromProjectionMatrix(_tfM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const seen = (x, z) => { if (fill) return false; _tfS.center.set(x, 1, z); return _tfF.intersectsSphere(_tfS); };
  const move = (c) => {
    for (let q = 0; q < 24; q++) {
      const ei = _busyEdge(net), e = net.edges[ei];
      if ((e.deck && !e.deck.cut) || !_mayUse(c, e)) continue;
      const from = _enter(e), t = Math.random() * e.len, A = net.nodes[from], s = from === e.a ? 1 : -1, x = A.x + e.dx * s * t, z = A.z + e.dz * s * t, r2 = (x - pos.x) ** 2 + (z - pos.z) ** 2;
      if (r2 < 30 ** 2 || r2 > TRAFFIC.near ** 2 || (r2 < 150 ** 2 && seen(x, z)) || !_clearAt(net, c, ei, from, t) || brokenLane(net, ei, from, t)) continue;
      c._posedEdge = null; c._cut = 0; c._still = 0; c._push = 0; c._placeOnNet(net, ei, from, t);
      return true;
    }
    return false;
  };
  // (who stands wedged in a knot of full streets behind the camera is taken out of it, before the player comes round the corner)
  if ((net.signals?.queue || broken()) && !fill) for (let k = 0; k < 12; k++) {
    const c = cars[_tfJam = (_tfJam + 1) % cars.length], p = c.root.position;
    if (c._still > 5 && !c.dead && !c._held && c.net === net && !seen(p.x, p.z)) { move(c); break; }
  }
  if (full) return;
  for (let k = 0; k < (fill ? cars.length : 6); k++) {
    const c = cars[_tfAt = (_tfAt + 1) % cars.length], p = c.root.position;
    if (c.dead || c._held || c.net !== net || c.route || d2(p) < TRAFFIC.far ** 2 || (d2(p) < 340 ** 2 && seen(p.x, p.z))) continue;
    if (!move(c)) continue;
    _tfNear++;
    if (!fill || _tfNear >= cars.length * TRAFFIC.share) return;
  }
}

export function spawnCars(scene, count, cityRadius = 380, blockSize = 36) {
  const cars = [];
  if (_carNet && _carNet.edges.length) {
    const net = _carNet;
    const again = count === 1 && _transit?.again(scene); if (again) { for (const c of again) scene.add(c.root); return again; }
    // (none starts down in a cutting or high up on a bridge: they drive there)
    const away = (e) => { const D = e.deck, A = net.nodes[e.a], B = net.nodes[e.b]; return !!D && (D.cut || Math.max(D.lift(A.x, A.z), D.lift((A.x + B.x) / 2, (A.z + B.z) / 2), D.lift(B.x, B.z)) > 4.5); };
    for (let i = 0; i < count; i++) {
      let ei = _busyEdge(net);
      for (let k = 0; k < 12 && away(net.edges[ei]); k++) ei = _busyEdge(net);
      if (net.edges[ei].deck?.broken || away(net.edges[ei])) ei = Math.max(0, net.edges.findIndex((q) => !q.deck)); // (not out over a broken bridge)
      let e = net.edges[ei];
      const c = new Car(0, 0, 'z', 1);
      if (!_mayUse(c, e)) {
        // A bus spawns on a major street
        const wide = net.edges.map((x, k) => k).filter((k) => _mayUse(c, net.edges[k]) && !away(net.edges[k]));
        if (wide.length) { ei = wide[Math.floor(Math.random() * wide.length)]; e = net.edges[ei]; }
      }
      let from = e.a, t = 0;
      for (let k = 0; k < 5; k++) { from = _enter(e); t = Math.random() * e.len; if (_clearAt(net, c, ei, from, t) && !brokenLane(net, ei, from, t)) break; }
      c._placeOnNet(net, ei, from, t);
      scene.add(c.root);
      cars.push(c);
    }
    if (count >= 40 && _transit) for (const c of _transit.start(scene)) { scene.add(c.root); cars.push(c); }
    return cars;
  }
  for (let i = 0; i < count; i++) {
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    const dir = Math.random() < 0.5 ? 1 : -1;
    // Pick a street line (multiple of blockSize), with random position along it
    const lane = (Math.floor(Math.random() * (cityRadius * 2 / blockSize)) - cityRadius / blockSize) * blockSize;
    const along = (Math.random() - 0.5) * cityRadius * 2;
    const x = axis === 'x' ? along : lane + (dir > 0 ? -2 : 2);
    const z = axis === 'z' ? along : lane + (dir > 0 ? 2 : -2);
    const c = new Car(x, z, axis, dir);
    scene.add(c.root);
    cars.push(c);
  }
  return cars;
}

/** Points of the streets round (x, z), from r0 to r1 away: [{ x, z, dx, dz, d, edge, t }] (dx, dz: which way the street runs). */
export function streetPoints(x, z, r0, r1, step = 6) {
  const out = [];
  for (const [edge, e] of (_carNet?.edges || []).entries()) {
    if (e.deck) continue;
    const A = _carNet.nodes[e.a];
    for (let t = Math.min(step / 2, e.len / 2); t < e.len; t += step) {
      const px = A.x + e.dx * t, pz = A.z + e.dz * t, d = Math.hypot(px - x, pz - z);
      if (d >= r0 && d <= r1) out.push({ x: px, z: pz, dx: e.dx, dz: e.dz, d, edge, t, wide: e.laneOff * 4 });
    }
  }
  return out;
}
/** A vehicle of one kind (its file's name) standing in the street at a point streetPoints gave. */
export function standCar(scene, kind, at, from = null) {
  const tpl = _carTemplates.find((t) => _carFor(t) && t.url.includes(kind));
  if (!tpl || !_carNet) return null;
  const c = new Car(0, 0, 'z', 1, tpl), e = _carNet.edges[at.edge], back = (e.way ? _enter(e) : from) === e.b;
  c._placeOnNet(_carNet, at.edge, back ? e.b : e.a, back ? e.len - at.t : at.t);
  c.speed = c.cruise = 0;
  scene.add(c.root);
  return c;
}

// -------------------- Civilians --------------------
// Pedestrians, a storey tall (scale.js), who wander the city. They panic and sprint away
// when the kaiju is within 30u, and instantly die if the kaiju is within
// 3u. Each squashed civilian fires world.onCivilianStomped() (small score
// + rage bonus). Pure ambient flavour -- not registered with the spatial
// grid, no collision against buildings (they're tiny enough to clip OK).

// --------------- Pedestrian GLB templates ---------------
// One merged GLB (skinned mesh + all clips); clips are named after the
// original per-animation file minus '.glb'.
const PED_FILE = './assets/enemies/pedestrian/pedestrian.glb';
const PED_ANIMS = {
  walk: 'Walking.glb',
  run:  'Running.glb',
  sprint: 'Run_02.glb',
};
let _pedTemplate = null; // { scene, animations: { name: clip } }

/** Load pedestrian GLB templates. Call once at startup. */
let _pedsAsked = null;
export function loadPedestrianTemplates(onProgress) { return (_pedsAsked ??= _loadPedestrians(onProgress)); }
async function _loadPedestrians(onProgress) {
  const animNames = Object.keys(PED_ANIMS);
  let scene = null;
  const animations = {};
  try {
    const gltf = await _cachedGLB(PED_FILE);
    scene = gltf.scene;
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); // (small: no shadow pass)
    trimClips(scene, gltf.animations);
    hideBones(scene);
    const clips = new Map(gltf.animations.map((c) => [c.name, c]));
    for (const name of animNames) {
      const clip = clips.get(PED_ANIMS[name].replace(/\.glb$/, ''));
      if (clip) animations[name] = clip;
      else reportLoadError('PedGLB', PED_FILE, new Error(`missing clip ${PED_ANIMS[name]}`));
    }
  } catch (e) {
    reportLoadError('PedGLB', PED_FILE, e);
  }
  if (onProgress) onProgress(animNames.length, animNames.length, 'pedestrian');

  if (scene) _pedTemplate = { scene, animations };
  else _pedsAsked = null; // (asked for again at the next START)
}

function _clonePedestrian() {
  if (!_pedTemplate) return null;
  const clone = skinnedClone(_pedTemplate.scene);
  // Pose the cloned skeleton before anyone measures it (see enemies.js _cloneBiped)
  clone.updateMatrixWorld(true);
  clone.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); o.boundingBox = null; } });
  const mixer = new THREE.AnimationMixer(clone);
  const actions = {};
  for (const [name, clip] of Object.entries(_pedTemplate.animations)) {
    actions[name] = mixer.clipAction(clip);
  }
  return { root: clone, mixer, actions };
}

let _civFallback = null; // shared look of the procedural fallback civilian (see Civilian)
const _civSphere = new THREE.Sphere(), _civCenter = new THREE.Vector3();
export class Civilian {
  constructor(x, z) {
    this.dead = false;
    this.speed = PERSON_H * (0.7 + Math.random() * 0.45); // (a walk: 0.75 of his height a second is the clip's own pace)
    this.heading = Math.random() * Math.PI * 2;
    this.headingChangeT = 1 + Math.random() * 2;
    this._currentAnim = '';

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const ped = _clonePedestrian();
    if (ped) {
      const box = new THREE.Box3().setFromObject(ped.root);
      const size = box.getSize(new THREE.Vector3());
      const targetH = PERSON_H * (0.92 + Math.random() * 0.14);
      const s = targetH / size.y;
      ped.root.scale.setScalar(s);
      box.setFromObject(ped.root);
      ped.root.position.y = -box.min.y;
      ped.root.rotation.y = Math.PI; // align front
      root.add(ped.root);
      this.mixer = ped.mixer;
      this._actions = ped.actions;
      if (ped.actions.walk) { ped.actions.walk.play(); this._currentAnim = 'walk'; }
    } else {
      // Minimal procedural fallback (phone LOW: no pedestrian GLB). Every
      // fallback civilian shares one set of materials and boxes, so the
      // crowd draws as 2 batches (carBatch) instead of 3 meshes each.
      const fb = _civFallback || (_civFallback = {
        torsoMat: new THREE.MeshStandardMaterial({ color: 0x55aaff, roughness: 0.85 }),
        legMat: new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.95 }),
        legGeom: markSharedGeom(new THREE.BoxGeometry(0.18, 0.7, 0.2)),
        torsoGeom: markSharedGeom(new THREE.BoxGeometry(0.5, 0.7, 0.3)),
      });
      const legL = new THREE.Mesh(fb.legGeom, fb.legMat);
      legL.position.set(-0.12, 0.35, 0); root.add(legL);
      const legR = legL.clone(); legR.position.x = 0.12; root.add(legR);
      this.legL = legL; this.legR = legR;
      const torso = new THREE.Mesh(fb.torsoGeom, fb.torsoMat);
      torso.position.y = 1.05; root.add(torso);
      root.scale.setScalar(PERSON_H / 1.4);
      this.walkPhase = Math.random() * Math.PI * 2;
    }

    this.root = root;
  }

  _playAnim(name) {
    if (!this._actions || this._currentAnim === name || !this._actions[name]) return;
    if (this._actions[this._currentAnim]) this._actions[this._currentAnim].fadeOut(0.2);
    this._actions[name].reset().fadeIn(0.2).play();
    this._currentAnim = name;
  }

  update(dt, world, kaijuPos, cityRadius) {
    if (this.dead) return;
    const myPos = this.root.position;
    const dx = kaijuPos.x - myPos.x;
    const dz = kaijuPos.z - myPos.z;
    const distSq = dx * dx + dz * dz;
    // Skinned-mixer ticks are the civilians' main per-frame cost. Beyond
    // ~70u a pedestrian is a few pixels tall, so tick its mixer at 1/4
    // rate with the accumulated dt (same pose timing, a quarter of the work).
    // Out of the last frame's view (world.viewFrustum, with a margin), or
    // past the phones' draw distance (_farHidden, carBatch), it isn't drawn
    // at all: the dt just accumulates until it is.
    if (this.mixer) {
      this._mixDt = (this._mixDt || 0) + dt;
      this._mixSkip = (this._mixSkip || 0) + 1;
      const fr = world.viewFrustum;
      const inView = !this._farHidden && (!(fr instanceof THREE.Frustum) || fr.intersectsSphere(_civSphere.set(_civCenter.set(myPos.x, myPos.y + 0.5, myPos.z), 2)));
      if (!this._mixed || (inView && (distSq < 70 * 70 || this._mixSkip >= 4))) {
        this._mixed = true; // always posed once (no bind pose on its first frame in view)
        this.mixer.update(this._mixDt);
        this._mixDt = 0; this._mixSkip = 0;
      }
    }

    // Squashed
    if (distSq < (MINI.k < 1 ? 0.8 : 9)) { this.die(world); return; }

    let speed = this.speed;
    let panicking = false;
    if (distSq < 900) { // 30u panic radius
      const d = Math.sqrt(distSq) || 1;
      this.heading = Math.atan2(-dx / d, -dz / d);
      speed *= 4.6; // (for his life: the sprint at nearly twice its pace)
      panicking = true;
    } else {
      this.headingChangeT -= dt;
      if (this.headingChangeT <= 0) {
        this.heading += (Math.random() - 0.5) * Math.PI;
        this.headingChangeT = 1.5 + Math.random() * 2;
      }
    }

    const prevZ = myPos.z;
    myPos.x += Math.sin(this.heading) * speed * dt;
    myPos.z += Math.cos(this.heading) * speed * dt;
    // The river is off limits: stop at the bank and turn back.
    if (myPos.z > _pedRiverMin && myPos.z < _pedRiverMax) {
      myPos.z = prevZ;
      this.heading = Math.PI - this.heading;
      this.headingChangeT = 1.5 + Math.random() * 2;
    }
    if (_pedCfg) {
      // Level with its own water/bounds (Chicago): step back off the water
      // and turn around; bounds clamp instead of wrapping (the lake edge).
      if (_pedCfg.blocked(myPos.x, myPos.z)) {
        myPos.x -= Math.sin(this.heading) * speed * dt;
        myPos.z = prevZ;
        this.heading += Math.PI * (0.75 + Math.random() * 0.5);
        this.headingChangeT = 1.5 + Math.random() * 2;
      }
      const bd = _pedCfg.bounds;
      myPos.x = THREE.MathUtils.clamp(myPos.x, bd.minX, bd.maxX);
      myPos.z = THREE.MathUtils.clamp(myPos.z, bd.minZ, bd.maxZ);
    }
    if (broken()) {
      const h = groundY(myPos.x, myPos.z);
      // (nobody strolls down into a hole: at its edge he goes another way, downhill he runs only from the kaiju)
      if (!panicking && h < -0.4 && h < myPos.y - 0.02) { myPos.x -= Math.sin(this.heading) * speed * dt; myPos.z = prevZ; this.heading += Math.PI * (0.75 + Math.random() * 0.5); this.headingChangeT = 1.5 + Math.random() * 2; }
      else myPos.y += (h - myPos.y) * Math.min(1, dt * (h < myPos.y ? 9 : 16));
    } else if (myPos.y) myPos.y = 0;
    const lim = _pedCfg ? Infinity : cityRadius;
    if (myPos.x > lim)  myPos.x = -lim;
    if (myPos.x < -lim) myPos.x =  lim;
    if (myPos.z > lim)  myPos.z = -lim;
    if (myPos.z < -lim) myPos.z =  lim;

    if (this._facing !== this.heading) { this._facing = this.heading; this.root.rotation.y = this.heading + Math.PI; }

    // Animate: walk normally, run/sprint when panicking
    if (this._actions) {
      this._playAnim(panicking ? (this._actions.sprint ? 'sprint' : 'run') : 'walk');
      const a = this._actions[this._currentAnim], rate = speed / ((this._currentAnim === 'walk' ? 0.75 : 2.16) * PERSON_H); // (his feet stay where they are put down)
      if (a && a._kcRate !== rate) { a._kcRate = rate; a.setEffectiveTimeScale(rate); }
    } else if (this.legL) {
      this.walkPhase += dt * (panicking ? 18 : 8);
      const sw = Math.sin(this.walkPhase) * 0.5;
      this.legL.rotation.x =  sw;
      this.legR.rotation.x = -sw;
    }
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    if (this.root.parent) this.root.parent.remove(this.root);
    disposeInstance(this.root);
    world.onCivilianStomped?.();
  }
}

// River band (z) that pedestrians must stay out of. Written by buildCity()
// so it tracks the lite/desktop RIVER_Z; NaN until then (no-op checks).
let _pedRiverMin = NaN, _pedRiverMax = NaN;
// Level-provided pedestrian rules ({ blocked(x, z), bounds, spawn() -> [x, z] }),
// set by a non-Tokyo builder; null for Tokyo (the river band above applies).
let _pedCfg = null;

export function spawnCivilians(scene, count, cityRadius) {
  const arr = [];
  if (GLB_CONTENT && !_pedTemplate) return arr; // (their model did not arrive: nobody, not people of boxes)
  if (_pedCfg) {
    for (let i = 0; i < count; i++) {
      const [x, z] = _pedCfg.spawn();
      const c = new Civilian(x, z);
      scene.add(c.root);
      arr.push(c);
    }
    return arr;
  }
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 50 + Math.random() * (cityRadius - 80);
    let z = Math.sin(a) * r;
    // Never spawn on the water; push to the nearer bank.
    if (z > _pedRiverMin && z < _pedRiverMax) {
      const mid = (_pedRiverMin + _pedRiverMax) / 2;
      z = z < mid ? _pedRiverMin - 2 - Math.random() * 6 : _pedRiverMax + 2 + Math.random() * 6;
    }
    const c = new Civilian(Math.cos(a) * r, z);
    scene.add(c.root);
    arr.push(c);
  }
  return arr;
}

/** Urls whose LOD1 twin a level loads (its trees, props and vehicles). */
function _levelLod1Urls(level) {
  return new Set([...TREE_GLBS.map((t) => t.url), ..._levelProps(level).map((p) => p.url), ..._levelCars(level).map((c) => c.url),
    ..._levelBuildingGLBs(level)]);
}

/** Loaded vs expected template sets, for tools/smoke_test.mjs (read-only). */
export function getTemplateStats(level = 'tokyo') {
  return {
    trees: { loaded: _treeTemplates.length, expected: TREE_GLBS.length },
    buildings: { loaded: [..._glbTemplates.keys()], expected: [...new Set(_levelBuildingGLBs(level))] },
    debris: { loaded: _debrisTemplates.length, expected: DEBRIS_GLBS.length + (LEVEL_DEBRIS[level] || []).length },
    cars: { loaded: _carTemplates.length, expected: _levelCars(level).length },
    props: { loaded: [..._propTemplates.keys()], expected: _levelProps(level).map((p) => p.name) },
    pedestrian: { loaded: _pedTemplate ? Object.keys(_pedTemplate.animations) : [], expected: Object.keys(PED_ANIMS) },
    lod1: { loaded: [..._lod1Attached], expected: [...LOD1_READY].filter((u) => _levelLod1Urls(level).has(u)) },
  };
}

// City-building internals handed to the non-Tokyo level builders
// (src/levels/*.js) so they reuse the same building, instancing, LOD,
// destruction and prop systems as Tokyo without a circular import.
const CITY_KIT = {
  Car, setTransit: (t) => { _transit = t; }, vehicleTemplate: (name) => _carTemplates.find((t) => _carFor(t) && t.url === 'fleet:' + name) || null,
  Building, BuildingGrid, setBuildingLite, buildGlobalBodies, buildGlobalWindows,
  instanceStaticClones: _instanceStaticClones, mergeStaticMeshes: _mergeStaticMeshes,
  makeTree, makePigeonFlock, onCamera: _onCamera, lod1Of: (geom) => _lod1ByGeom.get(geom) || null, cloneProp: _cloneProp, hasProp: (n) => _propTemplates.has(n),
  registerLod1: (geometry, lod) => _lod1ByGeom.set(geometry, lod),
  lod1Of: (geometry) => _lod1ByGeom.get(geometry),
  propSize: (n) => _propTemplates.get(n)?.size || null,
  propScene: (n) => _propTemplates.get(n)?.scene || null,
  loadTileTex: _loadTileTex, loadDataTex: _loadDataTex,
  groundMaps: _groundMaps,
  signTex: makeNeonSignTexture,
  wornPaintTex: () => _wornPaintTex || (_wornPaintTex = _makeWornPaintTexture()),
  queueGLB: (entry) => _pendingGLBBuildings.push(entry),
  onTemplatesReady: (fn) => _flushHooks.push(fn),
  floatGeom: _floatGeom,   // (a packed model's geometry as plain floats: before a matrix is baked into it)
  /** t: the side of a tile; edge: its buildings are drawn in full until the camera is that far past its edge (0: by its middle);
   *  light: the side of a tile for the light models (0: t). */
  setBuildingTile: (t, edge = 0, light = 0) => { _bldgTile = t; _lodEdge = edge; _lightTile = light; },
  /** The level's far atlas for one-off heroes (see _buildFarHeroProxies); null for none. */
  setFarAtlas: (url) => { _farAtlasURL = url; },
  hasTemplate: (url) => _glbTemplates.has(url),
  /** A level's own procedural model as a building template under url (Seattle's
   *  unready landmarks: placed through queueGLB like a GLB, so they get instance
   *  slots and can be lifted or torn like one). Built once: a known url is kept. */
  registerTemplate: (url, scene) => {
    if (_glbTemplates.has(url)) return;
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    _glbTemplates.set(url, { scene, box: new THREE.Box3().setFromObject(scene) });
  },
  buildRoadNet,
  /** A parked car (random level-appropriate template) at x, z facing yaw, tagged for instancing; null if none loaded. */
  /** A car standing there (url: this model of them, or a RegExp of several, not one of the kerb's own by weight; null where it is not loaded). */
  makeParkedCar: (x, z, yaw, url = null) => {
    const all = _carTemplates.filter((t) => (url ? (url.test ? url.test(t.url) : t.url === url) : t.parked) && _carFor(t)), kerb = all.filter((t) => t.kerb), parkable = kerb.length ? kerb : all;
    if (!parkable.length) return null;
    let pick = Math.random() * parkable.reduce((s, t) => s + t.weight, 0), tpl = parkable[0]; if (url) pick = -1;
    for (const t of parkable) { pick -= t.weight; if (pick < 0) { tpl = t; break; } }
    const clone = _cloneCarScene(tpl);
    if (tpl.paints) _paintCar(clone, tpl.paints);
    const size = tpl.box.getSize(new THREE.Vector3());
    clone.scale.setScalar(_carTargetLen(tpl) / Math.max(size.x, size.y, size.z));
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.set(x, -box.min.y, z);
    clone.rotation.y = yaw;
    clone.matrixAutoUpdate = false; clone.updateMatrix();
    clone.userData.instance = true; clone.userData.parkedCar = { label: _vehicleLabel(tpl), len: tpl.len || 4.5 }; // (it can be picked up: propFall.js takeParked)
    return clone;
  },
  setCarNet: (net) => { _carNet = net; _transit = null; },
  setPedCfg: (cfg) => { _pedCfg = cfg; },
  TILE: { LOT: LOT_TILE, STREET: STREET_TILE, SIDEWALK: SIDEWALK_TILE },
};
