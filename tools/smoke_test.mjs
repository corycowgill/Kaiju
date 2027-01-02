// Headless asset-load smoke test: loads every template the game loads (trees, props, cars,
// pedestrian, buildings + landmarks, debris, enemies, all kaiju, VFX flipbooks, ground
// textures, LOD1 twins), builds the city and spawns one of each actor, for desktop HIGH and iPhone MED
// (which loads the assets/m/ mobile variants). Exits non-zero on ANY console.warn/error,
// uncaught error, window.__loadErrors entry or missing template. Silent fallbacks (a loader
// catch swapping in procedural content) are exactly what it is meant to catch.
//
// usage (from the repo root):
//   npm install                      # devDependency three@0.160.0 (same version as index.html)
//   node tools/smoke_test.mjs        # or: npm run smoke
// or, without installing into the repo, point it at any node_modules/three r160 checkout:
//   THREE_DIR=/path/to/node_modules/three node tools/smoke_test.mjs
// One config only: node tools/smoke_test.mjs --run desktop high   (or: --run iphone med chicago, --run android med nyc)
// Each config runs for both levels (Tokyo, Chicago); Chicago also checks its layout:
// buildings and landmarks inside the bounds and off the water, and the scene's draw /
// triangle totals against Tokyo's budget.
//
// No browser or GPU: the DOM, fetch, images and createImageBitmap are stubbed; fetch and
// <img> loads read files from the repo, so a missing or misnamed asset fails like a 404.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// (iphone low chicago: the procedural-only tier, where Chicago still loads its building GLBs)
// Chicago configs without a mode build the Title Match city (ring, ringside crowd); the 'waves' configs build
// the classic city that Kaiju Havoc, VS and Lone Soldier play on, with the festival and its rigged crowd.
// Washington DC (src/levels/dc.js) runs the same six data-level configs as Chicago; New York
// (src/levels/nyc.js), Seattle (src/levels/seattle.js) and San Francisco (src/levels/sf.js) desktop HIGH, desktop LOW and
// iPhone LOW in both builds.
const CONFIGS = [['desktop', 'high', 'tokyo'], ['desktop', 'low', 'tokyo'], ['iphone', 'low', 'tokyo'],
  ['desktop', 'high', 'tokyo', 'waves'], ['desktop', 'low', 'tokyo', 'waves'], ['iphone', 'low', 'tokyo', 'waves'], ['desktop', 'high', 'chicago'], ['iphone', 'med', 'chicago'], ['iphone', 'low', 'chicago'],
  ['desktop', 'high', 'chicago', 'waves'], ['iphone', 'med', 'chicago', 'waves'], ['iphone', 'low', 'chicago', 'waves'],
  // (Winter Chicago: the same city under snow, game.js chicago_winter: no festival, no boats, ice on the water)
  ['desktop', 'high', 'chicago', 'waves', 'winter'], ['desktop', 'high', 'chicago', 'wrestling', 'winter'], ['iphone', 'low', 'chicago', 'waves', 'winter'], ['iphone', 'med', 'chicago', 'wrestling', 'winter'],
  ['desktop', 'high', 'dc'], ['iphone', 'med', 'dc'], ['iphone', 'low', 'dc'],
  ['desktop', 'high', 'dc', 'waves'], ['iphone', 'med', 'dc', 'waves'], ['iphone', 'low', 'dc', 'waves'],
  ['desktop', 'high', 'nyc'], ['desktop', 'low', 'nyc'], ['iphone', 'low', 'nyc'],
  ['desktop', 'high', 'nyc', 'waves'], ['desktop', 'low', 'nyc', 'waves'], ['iphone', 'low', 'nyc', 'waves'],
  ['desktop', 'high', 'seattle'], ['desktop', 'low', 'seattle'], ['iphone', 'low', 'seattle'],
  ['desktop', 'high', 'seattle', 'waves'], ['desktop', 'low', 'seattle', 'waves'], ['iphone', 'low', 'seattle', 'waves'],
  ['desktop', 'high', 'sf'], ['desktop', 'low', 'sf'], ['iphone', 'low', 'sf'],
  ['desktop', 'high', 'sf', 'waves'], ['desktop', 'low', 'sf', 'waves'], ['iphone', 'low', 'sf', 'waves']];

const argv = process.argv.slice(2);
if (argv[0] !== '--run') {
  // Parent: one child process per config (quality tier is fixed at module load).
  let failed = 0;
  // Generated asset lists against the files on disk (a list entry without its file is a
  // 404 and a fallback at runtime; the configs below never load the desktop KTX2 copies,
  // no KTX2Loader in node, so those are checked here: present, and really KTX2)
  {
    const gen = async (f) => import(pathToFileURL(path.join(REPO, 'src', f)).href);
    const [{ ASSET_HASHES }, { MOBILE_VARIANTS }, { KTX2_VARIANTS }] = await Promise.all([gen('assetManifest.js'), gen('mobileAssets.js'), gen('ktx2Assets.js')]);
    const bad = [];
    for (const p of Object.keys(ASSET_HASHES)) if (!fs.existsSync(path.join(REPO, p))) bad.push(`assetManifest.js lists ${p}: no such file`);
    for (const p of MOBILE_VARIANTS) for (const q of [`assets/m/${p}`, `assets/${p}`]) if (!fs.existsSync(path.join(REPO, q)) && !(q === `assets/${p}` && fs.existsSync(path.join(REPO, 'assets/m', p)) && /soldier_field/.test(p))) bad.push(`mobileAssets.js lists ${p}: ${q} missing`);
    for (const p of KTX2_VARIANTS) {
      const f = path.join(REPO, 'assets/ktx2', p);
      if (!fs.existsSync(f) || !fs.existsSync(path.join(REPO, 'assets', p))) { bad.push(`ktx2Assets.js lists ${p}: copy or original missing`); continue; }
      const b = fs.readFileSync(f);
      const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
      if (!(j.extensionsRequired || []).includes('KHR_texture_basisu')) bad.push(`assets/ktx2/${p} has no KTX2 texture`);
      if (!ASSET_HASHES[`assets/ktx2/${p}`]) bad.push(`assets/ktx2/${p} is not in assetManifest.js (re-run tools/make_asset_manifest.mjs)`);
    }
    // LOD1 twins: as many mesh primitives as their LOD0, in every tree the game loads from (a
    // mismatched twin is skipped at runtime and the model keeps LOD0; city.js also checks DC twins' shapes)
    const prims = (f) => {
      const b = fs.readFileSync(f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
      return (j.nodes || []).reduce((n, nd) => n + (nd.mesh !== undefined ? j.meshes[nd.mesh].primitives.length : 0), 0);
    };
    let lodPairs = 0;
    for (const tree of ['assets', 'assets/m', 'assets/ktx2']) for (const sub of ['buildings/chicago', 'buildings/dc', 'buildings/nyc', 'buildings/seattle', 'buildings/sf', 'buildings/tokyo', 'trees', 'props']) {
      const dir = path.join(REPO, tree, sub);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('_lod1.glb'))) {
        const lod0 = path.join(dir, f.replace(/_lod1\.glb$/, '.glb'));
        if (!fs.existsSync(lod0)) continue;
        lodPairs++;
        const a = prims(lod0), c = prims(path.join(dir, f));
        if (a !== c) bad.push(`${tree}/${sub}/${f}: ${c} meshes, its LOD0 has ${a}`);
      }
    }
    if (bad.length) { failed++; console.log(`[asset lists] FAIL (${bad.length})`); for (const l of bad.slice(0, 12)) console.log('  - ' + l); }
    else console.log(`[asset lists] ok: ${Object.keys(ASSET_HASHES).length} hashed GLBs, ${MOBILE_VARIANTS.size} mobile variants, ${KTX2_VARIANTS.size} KTX2 variants on disk, ${lodPairs} LOD1 pairs matched`);
  }
  for (const [device, tier, level, modeArg, season] of CONFIGS) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--run', device, tier, level, ...(modeArg ? [modeArg] : []), ...(season ? [season] : [])], { stdio: 'inherit' });
    if (r.status !== 0) failed++;
  }
  console.log(failed ? `SMOKE TEST FAILED (${failed}/${CONFIGS.length} configs)` : 'SMOKE TEST PASSED');
  process.exit(failed ? 1 : 0);
}

const [, device, tier, level = 'tokyo', modeArg = '', season = ''] = argv;
const winter = season === 'winter';
// Levels built from a map layout (GLB buildings on every tier, a ring, bounds and water)
const DATA = level === 'tokyo' || level === 'chicago' || level === 'dc' || level === 'nyc' || level === 'seattle' || level === 'sf';
const failures = [];
const fail = (msg) => failures.push(msg);

// Resolve 'three' / 'three/addons/*' from THREE_DIR when given (else normal node resolution).
if (process.env.THREE_DIR) {
  const base = pathToFileURL(path.resolve(process.env.THREE_DIR) + '/').href;
  register('data:text/javascript,' + encodeURIComponent(`
    const B = ${JSON.stringify(base)};
    export async function resolve(spec, ctx, next) {
      if (spec === 'three') return { url: B + 'build/three.module.js', shortCircuit: true };
      if (spec.startsWith('three/addons/')) return { url: B + 'examples/jsm/' + spec.slice(13), shortCircuit: true };
      if (spec.startsWith('three/examples/jsm/')) return { url: B + spec.slice(6), shortCircuit: true };
      return next(spec, ctx);
    }`));
}

// ---------------------------------------------------------------- browser stubs
const noop = () => {};
const repoFile = (url) => path.join(REPO, decodeURIComponent(String(url).replace(/^\.\//, '').replace(/[?#].*$/, '')));
// A phone gets what the published site has, no more (tools/build_site.mjs). Not so a desktop here: with no KTX2Loader in
// node it reads the originals, which a computer's browser never asks for and the site leaves out.
const unpublished = device === 'desktop' ? new Set() : new Set(Object.values((await import('./build_site.mjs').then((m) => m.siteFiles())).out).flat().map((f) => path.join(REPO, f)));
const served = (p) => fs.existsSync(p) && !unpublished.has(p);
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 })
  : (k === 'getImageData' || k === 'createImageData') ? (x, y, w = 4, h = 4) => ({ data: new Uint8ClampedArray((+w || 4) * (+h || 4) * 4) })
  : (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') ? () => ({ addColorStop: noop })
  : (k in t ? t[k] : noop)), set: () => true });
const makeEl = (tag) => ({
  tagName: String(tag).toUpperCase(), style: {}, width: 4, height: 4, getContext: () => ctx2d,
  addEventListener(type, fn) { this['on' + type] = fn; }, removeEventListener: noop, setAttribute: noop,
  // <img>: load if the file exists in the repo (blob:/data: always), else error like a 404
  set src(v) {
    this._src = v;
    const ok = /^(blob|data):/.test(v) || served(repoFile(v));
    setTimeout(() => (ok ? this.onload?.({ target: this }) : this.onerror?.({ type: 'error', target: this })), 0);
  },
  get src() { return this._src; },
});
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.document = { createElement: makeEl, createElementNS: (ns, tag) => makeEl(tag) }; // no body: banner stays off
// (an unknown device was run as a desktop and then held to a phone's caps: 'android' failed six checks that way)
if (!['desktop', 'iphone', 'android'].includes(device)) { console.log(`unknown device '${device}': desktop, iphone or android`); process.exit(2); }
const iphone = device !== 'desktop';
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
  userAgent: device === 'android' ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36' : iphone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' : 'Mozilla/5.0 Chrome/120',
  maxTouchPoints: iphone ? 5 : 0 } });
globalThis.location = { search: `?q=${tier}&level=${level}&fest=1` };
globalThis.innerWidth = iphone ? 390 : 1600;
globalThis.innerHeight = iphone ? 844 : 900;
globalThis.devicePixelRatio = 1;
globalThis.localStorage = globalThis.sessionStorage = { getItem: () => null, setItem: noop };
globalThis.ProgressEvent = class { constructor(t, o) { Object.assign(this, o); } };
globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close: noop });
// GLTFLoader's EXT_texture_webp support probe (new Image() with a 1x1 WebP data: URL):
// every browser the game runs on decodes WebP, so the probe loads
globalThis.Image = class { constructor() { this.height = 1; } set src(v) { setTimeout(() => this.onload?.({ target: this }), 0); } };
URL.createObjectURL = () => 'blob:stub';
URL.revokeObjectURL = noop;
const fetched = new Set();
// Up-front loading: once the run is built (templates in, buildings placed: the game's loading
// screen ends here), playing it must fetch nothing (owner, 2026-11-15)
let afterStart = false;
const lateFetches = [];
let fetchedBytes = 0; // GLBs + JSON through fetch (images via <img> not counted)
globalThis.fetch = async (u) => {
  const url = typeof u === 'string' ? u : u.url;
  if (/^(blob|data):/.test(url)) return new Response(new Blob([new Uint8Array(4)]));
  const p = repoFile(url);
  if (!served(p)) return new Response(null, { status: 404 });
  if (!fetched.has(url)) fetchedBytes += fs.statSync(p).size;
  fetched.add(url);
  if (afterStart) lateFetches.push(url);
  return new Response(fs.readFileSync(p));
};

// Every warning or error is a failure (loaders report fallbacks through console.warn).
const log = console.log;
console.log = noop; console.info = noop; console.debug = noop;
console.warn = (...a) => fail('console.warn: ' + a.map(String).join(' '));
console.error = (...a) => fail('console.error: ' + a.map((x) => (x && x.stack) || String(x)).join(' '));
process.on('uncaughtException', (e) => fail('uncaught: ' + ((e && e.stack) || e)));
process.on('unhandledRejection', (e) => fail('unhandled rejection: ' + ((e && e.stack) || e)));
// If the run dies early (e.g. a module throws during import, which the handler above
// swallows), the event loop drains and node would exit 0 silently: report and fail.
let finished = false;
process.on('exit', () => {
  if (finished) return;
  finished = true;
  log(`[${device} ${tier} ${level}] FAIL: run did not complete`);
  for (const f of failures) log('  - ' + f.split('\n').slice(0, 6).join('\n    '));
  process.exit(1);
});

// ---------------------------------------------------------------- game load flow (mirrors game.js)
const imp = (f) => import(pathToFileURL(path.join(REPO, 'src', f)).href);
const step = async (label, fn) => { try { return await fn(); } catch (e) { fail(`${label} threw: ${(e && e.stack) || e}`); } };
const THREE = await import('three');
const Q = await imp('quality.js');
const city = await imp('city.js');
const enemies = await imp('enemies.js');
const { loadKaijuModel } = await imp('kaijuLoader.js');
const { MONSTERS } = await imp('monsters.js');
const vfx = await imp('vfx.js');
const assetCache = await imp('assetCache.js');
const { loadLoneView } = await imp('loneSoldier.js');
const carBatch = await imp('carBatch.js');
const effects = await imp('effects.js');
const KP = await imp('kaijuPowers.js');

const scene = new THREE.Scene();
// (noFireSpread: fires do not set buildings alight on their own here, or a building lit by one step's wreckage
// would come down in the middle of another's; the fire step turns it on)
const world = new Proxy({ scene, enemies: [], effects: [], shells: [], debris: [], time: 0, noFireSpread: true, noStructure: true },
  { get: (t, k) => (k in t ? t[k] : noop) });
await step('vfx.init', () => { vfx.init(scene); vfx.registerAllBuilders(effects); });
for (const role of ['infantry','tank','helicopter']) await step(`first-person ${role} asset`, async () => {
  const view = await loadLoneView(role);
  let draws = 0, tris = 0, pbr = 0, occluded = 0;
  const materials = new Set();
  view.traverse(o => { if (o.isMesh) {
    draws++; tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    materials.add(o.material.name);
    if(o.material.normalMap && o.material.roughnessMap)pbr++;
    if(o.geometry.attributes.color)occluded++;
    const normals=o.geometry.attributes.normal;
    for(let i=0;i<normals.count;i++) {
      const length=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));
      if(!Number.isFinite(length)||length<.9||length>1.1){fail(`${role} view contains invalid normals`);break;}
    }
  } });
  if (draws > 24 || tris > 40000) fail(`${role} view budget: ${draws} draws, ${tris} tris`);
  if (![...materials].some(n => /sleeve/i.test(n)) || ![...materials].some(n => /glove/i.test(n))) fail(`${role} view missing arms/glove materials`);
  if(!view.getObjectByName('MUZZLE'))fail(`${role} view missing muzzle anchor`);
  if(role!=='infantry'&&!view.getObjectByName('CREW_CONTROLS'))fail(`${role} view missing crew controls`);
  if(pbr<4||!occluded)fail(`${role} view missing PBR surfaces / baked occlusion`);
    if(role==='infantry') {
      const clip=view.animations.find(c=>c.name==='reload');
      if(!clip||clip.duration<2)fail('infantry: authored reload missing');
      const second=await loadLoneView(role),a=view.getObjectByName('L_hand'),b=second.getObjectByName('L_hand');
      if(!a||!b||a===b)fail('infantry: skeletons must be independently cloned');
      else {
        view.updateMatrixWorld(true);const before=new THREE.Vector3();a.getWorldPosition(before);
        const mixer=new THREE.AnimationMixer(view);mixer.clipAction(clip).play();mixer.update(.8);view.updateMatrixWorld(true);
        const after=new THREE.Vector3();a.getWorldPosition(after);
        if(before.distanceTo(after)<.08)fail('infantry: reload does not move support hand');
        const magazine=view.getObjectByName('MAGAZINE');
        if(!magazine)fail('infantry: animated magazine missing');
        else if(magazine.position.length()<.15)fail('infantry: magazine track is not synchronized with the hand');
        mixer.stopAllAction();mixer.uncacheRoot(view);
        const empty=view.animations.find(c=>c.name==='reload_empty');
        if(!empty||Math.abs(empty.duration-2.7)>.01||Math.abs(clip.duration-2.2)>.01)fail('infantry: empty and partial reload timing invalid');
      }
    }
  if(role!=='infantry') {
    view.updateMatrixWorld(true);
    for(const direction of [new THREE.Vector3(0,1,-.15),new THREE.Vector3(0,-1,-.1),
      new THREE.Vector3(1,0,-.15),new THREE.Vector3(-1,0,-.15),new THREE.Vector3(0,0,-1)]) {
      const ray=new THREE.Raycaster(new THREE.Vector3(),direction.normalize(),.01,3);
      if(!ray.intersectObject(view,true).length)fail(`${role} cabin has an unsealed roof/floor/side/window`);
    }
  }
});
await step('level data', () => city.loadLevelData(level));
if (Q.GLB_CONTENT) await step('tree/ped/car templates', () => Promise.all([city.loadTreeTemplates(undefined, level), city.loadPedestrianTemplates(), city.loadCarTemplates(undefined, level)]));
else if (DATA) await step('car templates', () => city.loadCarTemplates(undefined, level)); // as game.js: GLB cars on Chicago / DC LOW
// Chicago without a mode argument: the Title Match build, ring included (game.js: MODE = Title Match)
const mode = modeArg || (DATA ? 'wrestling' : 'waves');
// (as game.js _loadRingAudience: the audience of a title match is the festival's people, fetched before the ring is built)
if (mode === 'wrestling' && Q.GLB_CONTENT) await step('ringside audience', async () => { const { loadFestivalPeople } = await import('../src/levels/festivalPeople.js'); await loadFestivalPeople(); });
const { setSnow, dressSnow, snowMaterial, snowCount } = await imp('levels/winterSnow.js');
if (winter) { setSnow(true); city.forgetPieceKeys(); world.winter = true; } // (as game.js buildWorldCity)
const res = await step('buildCity', () => city.buildCity(scene, world, { lite: Q.isMobile, glb: Q.GLB_CONTENT, level, winter, mode }));
// (as game.js buildWorldCity: what the streets are made of is read once the city stands, before its models are placed. The reader gets
// a world of its own: the one above has an answer to every name)
const { GroundDamage } = await imp('groundDamage.js');
const ground = res && await step('the ground read', () => new GroundDamage(scene, { get time() { return world.time; }, bounds: res.bounds || { minX: -330, maxX: 330, minZ: -330, maxZ: 330 }, spawn: res.spawn || { x: 0, z: 0 },
  isWater: res.isWater || null, buildings: res.buildings, buildingGrid: res.grid, winter, arena: 'arena' in world ? world.arena : null, cut: 'cut' in world ? world.cut : null, drop: 'drop' in world ? world.drop : null }));
if (ground) world.ground = ground;
if (res) await step('City Challenge objectives', async () => {
  const { CHALLENGES, selectChallengeTargets } = await imp('havocChallenges.js');
  for (const mission of CHALLENGES.filter((m) => m.city === level)) {
    const selected = selectChallengeTargets(mission, res.buildings, res.spawn);
    if (mission.kind !== 'siege' && selected.targets.length !== mission.goal) fail(`challenge ${mission.id}: missing targets`);
    if (mission.kind === 'precision' && (!selected.targets[0].landmarkId || selected.protected.length !== 3)) fail(`challenge ${mission.id}: missing landmark / protected structures`);
  }
});
if (res) world.level = res.level; // as game.js (the wrestling modules read it: venue.js)
// (the classic Chicago build: in the title match the lawns are empty, everyone is at ringside)
if (level === 'chicago' && mode === 'waves' && !winter) await step('rigged festival crowd', async () => {
  const { festivalPeopleStats } = await import('../src/levels/festivalPeople.js');
  const stats = festivalPeopleStats();
  if (stats.variants !== 9 || stats.clips.length !== 9) fail(`festival: ${stats.variants} variants / ${stats.clips.length} clips`);
  const crowd = scene.children.find(o => o.userData.festivalPeople);
  if (!crowd) { fail('festival: rigged crowd missing'); return; }
  world.crowdViewPosition = new THREE.Vector3(-35, 2, -80);
  for (const animator of res.cityAnimators) animator.update(.04, .04);
  const visible = crowd.children.reduce((sum, mesh) => sum + mesh.count, 0);
  if (!visible) fail('festival: all crowd instance batches are empty');
  if (crowd.children.filter(o=>o.name==='festival_GLB').length !== 27) fail('festival: expected 9 model / 3 LOD batches');
  const contacts=crowd.getObjectByName('festival_contacts');
  if(!contacts||contacts.count>256)fail('festival: contact shadow batch missing or unbounded');
});
const kaijuGLB = {};
for (const [key, { model, portrait }] of Object.entries(MONSTERS)) {
  for (const file of [model, portrait]) if (!fs.existsSync(repoFile(`assets/${file}`))) fail(`kaiju ${key}: missing ${file}`);
  kaijuGLB[key] = await step(`kaiju ${key}`, () => loadKaijuModel(key));
}
if (Q.GLB_CONTENT) {
  await step('building/debris/enemy templates', () => Promise.all([city.loadBuildingTemplates(undefined, level), city.loadDebrisTemplates(level), enemies.loadEnemyTemplates()]));
  await step('flushPendingGLBBuildings', () => city.flushPendingGLBBuildings(scene));
} else if (DATA) {
  // Chicago's and DC's buildings are GLB on every tier, the procedural-only phone LOW included (as game.js)
  await step(`${level} building templates`, () => city.loadBuildingTemplates(undefined, level));
  await step('flushPendingGLBBuildings', () => city.flushPendingGLBBuildings(scene));
}
if (winter) await step('snow', () => { dressSnow(scene); city.forEachCarMaterial(snowMaterial); }); // (as game.js _dressStage)
afterStart = true; // (the run starts: from here on nothing may be fetched)
const spawned = {};
let traffic = { cars: [], civs: [] };
// (the same cars in every run, and a police car always among them: phones are at the edge of their mesh budget)
const sameDice = (fn) => { const was = Math.random; let s = 7; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); try { return fn(); } finally { Math.random = was; } };
await step('spawn cars/civilians', () => {
  traffic = sameDice(() => ({ cars: city.spawnCars(scene, 8, 380, 40), civs: city.spawnCivilians(scene, 8, 350) }));
  const police = city.standCar(scene, level === 'dc' ? 'patrol_mpd' : 'police', city.streetPoints(0, 0, 0, 1e4, 20)[0]);
  if (!police) fail('no police car'); else traffic.cars.push(police);
  if (police && level !== 'dc' && !police._flash !== (Q.isMobile && Q.Q_LOW)) fail('the police car: its lamps flash everywhere but on a phone at LOW'); // (Washington's has painted ones)
  spawned.Civilian = traffic.civs[0];
  for (const c of traffic.cars) c.update(0.5, world, new THREE.Vector3(1e4, 0, 1e4), 380, 40); // drive (and turn) a little
});
for (const C of [enemies.Tank, enemies.Helicopter, enemies.Mech, enemies.Jet, enemies.Artillery, enemies.Soldier, enemies.BossMech, enemies.Dreadnought]) {
  await step(`spawn ${C.name}`, () => { const e = new C(10, 10); scene.add(e.root); e.update(1 / 60, world, new THREE.Vector3()); spawned[C.name] = e; });
}
await step('dreadnought attacks', () => {
  // Its turret traverses onto the kaiju but not past its arc (astern is safe); its rockets
  // reach anywhere and are lobbed (marked) shells; below half health it goes into overdrive
  // once. The model's parts (turret, barrels, racks, radar, muzzles) are there and move.
  const count = { boss: 0, lobbed: 0, phase: 0, slam: 0 };
  const w = { time: 0, enemies: [], buildings: [], spawnShell(o, d, type) { if (type === 'boss') count.boss++; }, spawnArtilleryShell() { count.lobbed++; },
    spawnMuzzleFlash() {}, spawnHitPulse() {}, spawnExplosion() {}, spawnSparks() {}, spawnSmoke() {}, spawnShockwave() {}, spawnBossTelegraph() {}, shake() {},
    onBossPhase() { count.phase++; }, onBossSlam() { count.slam++; } };
  const run = (d, target, secs) => { for (let t = 0; t < secs; t += 1 / 30) d.update(1 / 30, w, target); };
  const ahead = new enemies.Dreadnought(0, 0); // (spawns facing +Z)
  run(ahead, new THREE.Vector3(0, 0, 120), 12);
  if (count.boss < 4) fail(`Dreadnought: ${count.boss} battery shells at a target dead ahead in 12 s`);
  if (count.lobbed < 5) fail(`Dreadnought: ${count.lobbed} rockets in 12 s`);
  count.boss = 0;
  const behind = new enemies.Dreadnought(0, 0);
  run(behind, new THREE.Vector3(0, 0, -120), 2.5); // (it turns slowly: still astern after 2.5 s)
  if (count.boss) fail('Dreadnought: its battery fired at a target astern');
  const modelled = enemies.getTemplateStats().dreadnought;
  if (modelled) for (const part of ['_turret', '_barrels', '_radar', '_muzzleL', '_muzzleR', '_rackL', '_rackR']) if (!ahead[part]?.isObject3D) fail(`Dreadnought: model part ${part} missing`);
  if (modelled && ahead._racks?.length !== 2) fail('Dreadnought: rocket racks missing from the model');
  // Abeam: the hull has not come round yet, the turret has
  count.boss = 0;
  const abeam = new enemies.Dreadnought(0, 0);
  abeam.cooldown = 0;
  run(abeam, new THREE.Vector3(120, 0, 15), 2.3);
  if (!count.boss) fail('Dreadnought: its turret did not engage a target abeam');
  if (modelled && !(abeam._turret?.rotation.y > 0.3)) fail(`Dreadnought: turret yaw ${abeam._turret?.rotation.y} on a target to its +X side`);
  if (Math.abs(abeam.root.rotation.y) > 1.1) fail('Dreadnought: the hull spun round instead of the turret');
  const tip = new THREE.Vector3(); abeam._muzzleL.getWorldPosition(tip);
  if (modelled && !(tip.x > 6)) fail(`Dreadnought: muzzle at x ${tip.x.toFixed(1)} with the turret laid to +X`);
  if (modelled && !(ahead._radar.rotation.y > 5)) fail('Dreadnought: radar is not turning');
  const near = new enemies.Dreadnought(0, 0);
  near.hp = near.maxHp * 0.4;
  run(near, new THREE.Vector3(12, 0, 0), 9);
  if (count.phase !== 1) fail(`Dreadnought: overdrive announced ${count.phase} times`);
  if (!count.slam) fail('Dreadnought: no hull crush on a target alongside');
});
await step('wrecks and damage smoke', () => {
  // A hurt unit smokes; a killed one stays in the scene as a wreck (run as a world effect)
  // and is gone, disposed and uncounted, when the effect ends, is finished early, or is over the cap.
  const n = { smoke: 0, boom: 0 };
  const w = { time: 0, enemies: [], effects: [], buildings: [], spawnShell() {}, spawnArtilleryShell() {}, spawnMuzzleFlash() {}, spawnHitPulse() {},
    spawnExplosion() { n.boom++; }, spawnSparks() {}, spawnSmoke() { n.smoke++; }, spawnDustBurst() {}, spawnShockwave() {}, shake() {} };
  const far = new THREE.Vector3(60, 0, 0);
  const tickAll = (secs) => { for (let t = 0; t < secs; t += 1 / 30) for (const e of w.effects) e.tick(1 / 30); };
  for (const C of [enemies.Tank, enemies.Helicopter, enemies.Mech, enemies.Jet, enemies.Artillery, enemies.Soldier]) {
    const e = new C(0, 0); scene.add(e.root); w.enemies.push(e);
    e.update(1 / 30, w, far);
    n.smoke = 0; e.hp = e.maxHp * 0.3;
    for (let t = 0; t < 2; t += 1 / 30) e.update(1 / 30, w, far);
    if (C !== enemies.Soldier && !n.smoke) fail(`${C.name}: no smoke at 30% health`);
    if (C === enemies.Soldier && n.smoke) fail('Soldier: smokes when hurt');
    const under = C === enemies.Helicopter || C === enemies.Jet ? new enemies.Tank(e.root.position.x, e.root.position.z) : null;
    if (under) { scene.add(under.root); w.enemies.push(under); under.update(1 / 30, w, far); under.root.position.set(e.root.position.x, 0, e.root.position.z); e._vx = e._vz = 0; }
    n.boom = 0;
    e.damage(1e5, w);
    if (!e.dead) fail(`${C.name}: not dead after a killing hit`);
    if (!e.root.parent || w.effects.filter((x) => x.wreck && !x.dead).length < 1) fail(`${C.name}: left no wreck`);
    tickAll(12);
    if (e.root.parent) fail(`${C.name}: its wreck is still in the scene after 12 s`);
    if (under && under.hp >= under.maxHp) fail(`${C.name}: its crash did not hurt the tank it landed on`);
    if (under && n.boom < 2) fail(`${C.name}: no explosion where it came down`);
    if (under && !under.dead) under.damage(1e5, w);
    tickAll(12);
    w.effects = w.effects.filter((x) => !x.dead); w.enemies.length = 0;
    if (w.effects.length) fail(`${C.name}: ${w.effects.length} wreck effects never ended`);
  }
  // The cap, and an early finish (a restart, or the effect cap) both clean up
  const tanks = []; for (let i = 0; i < 9; i++) { const t = new enemies.Tank(i * 20, 0); scene.add(t.root); t.update(1 / 30, w, far); t.damage(1e5, w); tanks.push(t); }
  const hulks = enemies.getWreckCounts().hulk;
  if (hulks !== 6) fail(`${hulks} tank hulks from 9 kills (cap 6)`);
  if (tanks.filter((t) => t.root.parent).length !== 6) fail('tanks over the wreck cap were not removed at once');
  for (const e of w.effects) { e.life = 0; e.tick(0); }
  if (tanks.some((t) => t.root.parent)) fail('finishing a wreck effect left its model in the scene');
  const left = enemies.getWreckCounts();
  if (Object.values(left).some((v) => v)) fail(`wreck counts not back to zero: ${JSON.stringify(left)}`);
});
await step('military animation holds', () => {
  const quiet = { time: 0, enemies: [], buildings: [], spawnShell() {}, spawnMuzzleFlash() {}, spawnHitPulse() {}, spawnExplosion() {}, spawnSparks() {}, shake() {} };
  const mech = spawned.Mech, soldier = spawned.Soldier;
  if (mech?.mixer) {
    mech.root.position.set(0, 0, 0); mech.cooldown = 0;
    const target = new THREE.Vector3(0, 0, 65);
    for (let i = 0; i < 30; i++) mech.update(1 / 60, quiet, target);
    if (mech._currentAnim !== 'attack' || mech._actions.attack.time < .2) fail('military: the real mech attack clip is overwritten during windup');
    mech.cooldown = 100; mech._windup = mech._attackHold = 0; target.z = 140;
    for (let i = 0; i < 90; i++) mech.update(1 / 60, quiet, target);
    if (!['run', 'runFast'].includes(mech._currentAnim) || mech._actions[mech._currentAnim].getEffectiveTimeScale() <= 0 || mech._moveSpeed <= 0) fail('military: the real mech run clip does not track movement');
  }
  if (soldier?.mixer) {
    soldier.root.position.set(0, 0, 0); soldier.cooldown = 100;
    const target = new THREE.Vector3(0, 0, 30);
    for (let i = 0; i < 30; i++) soldier.update(1 / 60, quiet, target);
    if (soldier._currentAnim !== 'runAndShoot' || soldier._moveSpeed <= 0) fail('military: infantry run-and-shoot plays without movement');
  }
});
if (process.env.KAIJU_NETWORK_PROFILE) await step('online CPU payload profile', async () => {
  const {createWorldSync} = await imp('online/world.js');
  const units=Object.values(spawned).filter(e=>e.type&&e.root);
  const ctors=new Map(units.map(e=>[e.type,e.constructor]));
  const guestScene=new THREE.Scene();
  const host=createWorldSync({scene,world:{...world,buildings:res.buildings,enemies:units,shells:[]}}, {ambient:()=>({cars:traffic.cars,civilians:traffic.civs})});
  const guest=createWorldSync({scene:guestScene,world:{...world,buildings:res.buildings,enemies:[],shells:[]}}, {
    ambient:()=>({cars:[],civilians:[]}),
    enemy:(type,x,z)=>new (ctors.get(type))(x,z),
    makeAmbient:type=>(type==='cars'?city.spawnCars:city.spawnCivilians)(guestScene,1,350)[0],
    collapse:noop,
    disposeEnemy:e=>e.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();}),
  },{replica:true});
  const samples=[];let bytes=0;
  for(let frame=0;frame<64;frame++){
    const start=performance.now(),data=JSON.stringify(host.capture());bytes=Math.max(bytes,Buffer.byteLength(data));
    guest.apply(JSON.parse(data));guest.update(1/60);samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  log(`[online CPU] ${units.length} real military rigs, 16 traffic actors, ${bytes} bytes/frame; capture+encode+decode+apply p50=${samples[32].toFixed(2)} ms p95=${samples[60].toFixed(2)} ms; normal host echo bytes=0`);
  if(bytes+4096>8*1024*1024/20)fail('online snapshot exceeds the server per-second byte budget at 20Hz');
  const {buildingKey}=await imp('online/protocol.js');
  const full=host.capture();full.destroyed=res.buildings.map(buildingKey);
  const bulk=[];let fullBytes=0;
  for(let i=0;i<64;i++){const start=performance.now(),data=JSON.stringify(full);fullBytes=Buffer.byteLength(data);guest.apply(JSON.parse(data));bulk.push(performance.now()-start);}
  bulk.sort((a,b)=>a-b);
  log(`[online full-city payload] ${full.destroyed.length} destroyed lots, ${fullBytes} bytes/frame, ${(fullBytes*20/1048576).toFixed(2)} MiB/s at 20Hz; encode+decode+apply p95=${bulk[60].toFixed(2)} ms`);
  if(fullBytes+4096>8*1024*1024/20)fail('full-city snapshot exceeds the server per-second byte budget at 20Hz');
  host.dispose();guest.dispose();
});
const trisOf = (root) => { let t = 0; root?.traverse((o) => { if (o.isMesh) { const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return t; };

// Wrestling mode (src/wrestling/, composed by index.js; game.js itself is not importable
// here): the modules load without a DOM, the event bus delivers, every anim name's stand-in
// clips exist on some rig, and matches run headless against a stub of game.js's ctx with
// scripted intents: entrance and bell, the light string, block and reversal, every throw
// (through a building, off the ropes), the ground game, a pin kick-out, the finisher, a
// fall by pin and one by knockout, corner advice, the win and a title defense; then the
// rival's grabs and powers against the player, a mash-out, and a best-of-three loss.
let wrestlingSummary = '';
if (mode === 'wrestling') await step('wrestling', async () => {
  const { createWrestling } = await imp('wrestling/index.js');
  const { EV, EVENTS, createBus } = await imp('wrestling/events.js');
  const { ANIMS } = await imp('wrestling/anims.js');
  const { STATES } = await imp('wrestling/fighter.js');
  // bus: payload reuse, unsubscribe, unknown names rejected
  {
    const bus = createBus();
    let got = 0;
    const off = bus.on(EV.STRIKE_LANDED, (e) => { got += e.damage; });
    bus.ev(EV.STRIKE_LANDED).damage = 7; bus.emit(EV.STRIKE_LANDED);
    off();
    bus.ev(EV.STRIKE_LANDED).damage = 5; bus.emit(EV.STRIKE_LANDED);
    if (got !== 7) fail(`wrestling bus: listener saw ${got}, expected 7`);
    if (bus.ev(EV.STRIKE_LANDED).damage !== 0) fail('wrestling bus: ev() did not reset the payload');
    let threw = false;
    try { bus.emit('no:such-event'); } catch (e) { threw = true; }
    if (!threw) fail('wrestling bus: an unknown event name was accepted');
  }
  const clipKeys = new Set(Object.values(kaijuGLB).flatMap((g) => (g ? Object.keys(g.actions) : [])));
  for (const [name, def] of Object.entries(ANIMS)) {
    for (const c of def.clips) if (!clipKeys.has(c)) fail(`wrestling anim '${name}': stand-in clip '${c}' is not a kaijuLoader key on any rig`);
  }
  if (!world.arena || !world.arena.crowd) fail(`wrestling: ${level} built without its ring / ringside crowd (world.arena)`);
  const A = world.arena || { cx: 0, cz: 0, half: 0 };
  const inRing = res.buildings.filter((b) => !b.destroyed && Math.abs(b.x - A.cx) < A.half - b.w / 2 && Math.abs(b.z - A.cz) < A.half - b.d / 2);
  if (inRing.length) fail(`wrestling: ${inRing.length} buildings stand inside the ring, e.g. (${inRing[0].x.toFixed(1)}, ${inRing[0].z.toFixed(1)})`);
  // A stub of game.js's ctx (the members the modules use; see notes/wrestling_api.md)
  const P = { hp: 220, maxHp: 220, rage: 0, yaw: 0 };
  const cfg = (name, hp) => ({ name, stats: { hp, speed: 1.4, melee: 60, scale: 1 }, beam: { name: 'BEAM', cost: 40 }, roar: { name: 'ROAR', radius: 70, cost: 30 }, charge: { name: 'CHARGE', cost: 40 } });
  const MON = { gorrak: cfg('Gorrak', 220), mecha: cfg('Mechra', 260), tridon: cfg('Tridon', 170) };
  const control = { external: false, move: 1, melee: true, powers: true, ult: true, look: true, loco: true, faceYaw: null, faceRate: 10, moveYaw: null, damageMult: 1 };
  const never = () => false;
  let over = null, rivalBody = null, upgradesOffered = 0, wr = null;
  // Stand-in blocks for throws to go through (the city's own buildings are left standing for the checks below)
  const blocks = [];
  const sweepBlocks = (x0, z0, x1, z1, r, cb) => {
    for (const b of blocks) {
      if (b.destroyed) continue;
      for (let i = 0; i <= 8; i++) {
        const x = x0 + (x1 - x0) * i / 8, z = z0 + (z1 - z0) * i / 8;
        if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) { cb(b, i / 8); break; }
      }
    }
  };
  world.bounds = res.bounds || { minX: -330, maxX: 330, minZ: -330, maxZ: 330 };
  const { createAchievementTracker, ACHIEVEMENTS } = await imp('achievements.js');
  const achievements = createAchievementTracker({ storage: globalThis.localStorage });
  const ctx = {
    local: null,
    playerStorage: globalThis.localStorage,
    achievements,
    tour: null,
    scene, camera: new THREE.PerspectiveCamera(), world, audio: new Proxy({}, { get: () => noop }), debug: true, MONSTERS: MON,
    quality: { tier: tier, isMobile: Q.isMobile, particleMul: 1 }, events: null, renderer: null, vfx, frozen: false,
    get rival() { return { key: 'mecha', cfg: MON.mecha, glb: kaijuGLB.mecha }; },
    slowMo: noop, hitStop: noop, shake: noop, shakeOffset: (o) => o.set(0, 0, 0), shakeScale: () => 1, boothVoice: () => true, setCameraOverride: noop, camClearDist: (o, d, dist) => dist,
    player: {
      root: kaijuGLB.gorrak.root, glb: kaijuGLB.gorrak, head: kaijuGLB.gorrak.head, key: 'gorrak', cfg: MON.gorrak,
      get hp() { return P.hp; }, set hp(v) { P.hp = v; }, get maxHp() { return P.maxHp; }, set maxHp(v) { P.maxHp = v; },
      get rage() { return P.rage; }, set rage(v) { P.rage = Math.max(0, Math.min(100, v)); }, get yaw() { return P.yaw; }, set yaw(v) { P.yaw = v; },
      control, upgrades: { dmgMult: 1, rageGainMult: 1 }, cooldowns: { beam: 0, roar: 0, charge: 0, stomp: 0, melee: 0, ult: 0 },
      maxRage: 100, pitch: -0.15, vel: new THREE.Vector3(), airborne: false, bodyRadius: 12, collideRadius: 8.1,
      releaseControl: noop, playOnce: never, firePower: never,
    },
    setRivalBody: (b) => { rivalBody = b; }, bodyRadius: () => 12, collideRadius: () => 8.1,
    loadRival: async (key) => ({ key, cfg: MON[key], glb: kaijuGLB[key] }), continueRun: () => { over = null; return true; },
    hurtPlayer: (a) => { const d = Math.min(a, Math.max(0, P.hp)); P.hp -= d; return d; },
    damageInRadius: noop, forEachBuildingNear: noop, sweepBuildings: sweepBlocks, damageBuilding: (b, a) => a,
    buildingAt: (x, z) => blocks.find((b) => !b.destroyed && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) || null,
    collapseBuilding: (b, src) => { if (!b.destroyed) { b.destroyed = true; wr.onBuildingDestroyed(b, src); } },
    resolveBuildingCollisions: () => null, clampToBounds: noop, isWater: never, waterDepth: () => 0, sunk: () => 0, landmarkName: (b) => (b.landmarkId ? 'Test Tower' : ''), isLandmark: (b) => !!b.landmarkId, nameFeed: noop, forEachPieceNear: noop,
    fx: { dustBurst: noop, add: noop, waterImpact: never }, markShadowCaster: noop,
    ui: { popup: noop, message: noop, banner: noop, toast: noop, toastMini: noop, warnIndicator: noop, damageIndicator: noop },
    input: { keys: {}, held: never, pressed: never, released: never, moveX: 0, moveZ: 0, sprint: false, attack: false, wheel: 0, lookX: 0, lookY: 0, pointerLocked: false, registerTouchControl: noop, bindTouchButton: noop, pad: { connected: false, down: never, pressed: never, axis: () => 0, lt: 0, rt: 0, reserve: noop } },
    aiLevel: 'medium', tutorial: false, rules: { oocRegen: true, passiveRage: true }, addScore: noop, addRage: noop,
    gameOver: (victory, text) => { over = { victory, text }; },
    offerUpgrades: (cb) => { upgradesOffered++; if (cb) cb({}); }, // corner advice: picked at once
    military: { spawn: (k, n) => n, clear: noop, count: 0 },
  };
  // The stub must offer everything game.js's real ctx does (game.js cannot be imported here, so its
  // source is read): a member added there and to wrestling_api.md but not here fails now, not when a
  // module first calls it mid-match.
  {
    const src = fs.readFileSync(path.join(REPO, 'src', 'game.js'), 'utf8').replace(/\r/g, '');
    const block = (open) => { const i = src.indexOf(open); if (i < 0) { fail(`ctx stub check: '${open}' not found in game.js`); return ''; } return src.slice(i + open.length, src.indexOf('\n};', i)); };
    const keysAt = (text, indent) => {
      const keys = new Set(), pad = ' '.repeat(indent);
      for (const line of text.split('\n')) {
        if (!line.startsWith(pad) || line[indent] === ' ' || line[indent] === '/' || line[indent] === '}' || line[indent] === '*') continue;
        const body = line.slice(indent);
        const m = body.match(/^(?:get |set |async )?([A-Za-z_]\w*)\s*[:(]/);
        if (m) { keys.add(m[1]); continue; }
        if (/^[\w\s,]+,?$/.test(body)) for (const k of body.split(',')) if (k.trim()) keys.add(k.trim()); // shorthand list
      }
      return keys;
    };
    const ctxSrc = block('\nconst ctx = {');
    const sub = (name) => { const i = ctxSrc.indexOf(`\n  ${name}: {`); return i < 0 ? '' : ctxSrc.slice(i + 1, ctxSrc.indexOf('\n  },', i)); };
    const missing = [];
    for (const k of keysAt(ctxSrc, 2)) if (!(k in ctx)) missing.push('ctx.' + k);
    for (const k of keysAt(block('\nconst _playerView = {'), 2)) if (!(k in ctx.player)) missing.push('ctx.player.' + k);
    for (const [name, obj] of [['input', ctx.input], ['fx', ctx.fx], ['ui', ctx.ui], ['military', ctx.military]]) {
      for (const k of keysAt(sub(name), 4)) if (!(k in obj)) missing.push(`ctx.${name}.${k}`);
    }
    if (missing.length) fail(`wrestling: the smoke test's stub ctx lacks ${missing.join(', ')} (game.js has them: add them to the stub above)`);
  }
  kaijuGLB.gorrak.root.position.set(res.spawn.x, 0, res.spawn.z);
  scene.add(kaijuGLB.gorrak.root);
  wr = createWrestling(ctx);
  // Scripted input for both fighters: merged into their intents after input.js and the AI have written theirs
  const drive = { player: {}, rival: {} };
  const EDGES = ['strike', 'heavy', 'grab', 'pin', 'taunt', 'finisher', 'mash', 'power'];
  let rivalHeldMash = 0; // (frames the rival's brain mashed while the player held it)
  {
    const g = wr.W.grapple, gu = g.update;
    g.update = function (dt) {
      for (const id of ['player', 'rival']) { Object.assign(wr.W[id].intent, drive[id]); for (const k of EDGES) delete drive[id][k]; }
      if (this.hold.active && this.hold.V === wr.W.rival && wr.W.rival.intent.mash > 0) rivalHeldMash++;
      return gu.call(this, dt);
    };
  }
  let replaySceneRoots = null;
  const replayRounds = Math.max(2, Math.min(20, Number(process.env.KAIJU_REPLAY_ROUNDS) || 2));
  for (let round = 0; round < replayRounds; round++) {
    const replayStart = performance.now();
    over = null; P.hp = P.maxHp; P.rage = 0; upgradesOffered = 0;
    blocks.length = 0;
    drive.player = {}; drive.rival = {};
    kaijuGLB.gorrak.root.position.set(res.spawn.x, 0, res.spawn.z);
    achievements.beginRun({ mode: 'wrestling', monster: 'gorrak', level });
    wr.start({ rival: { key: 'mecha', cfg: MON.mecha, glb: kaijuGLB.mecha } });
    const { W } = wr, qa = wr.qa, M = W.match.state;
    const pl = W.player;
    let rv = W.rival;
    qa.events.start();
    // (every frame: no layer on top of the clips may leave a bone without a number in it)
    let badBone = '';
    const bonesOk = () => {
      for (const id of ['player', 'rival']) {
        const fr = wr.W[id], rest = fr && fr.glb && fr.glb.rest;
        if (!rest) continue;
        for (let i = 0; i < rest.bones.length; i++) { const q = rest.bones[i].quaternion; if (!(q.x + q.y + q.z + q.w === q.x + q.y + q.z + q.w)) { badBone = `${fr.key} ${rest.names[i]} (${fr.state}, anim '${fr.animName}')`; return; } }
      }
    };
    const tick = (frames = 1) => { for (let f = 0; f < frames; f++) { wr.update(1 / 60, 1 / 60); if (!badBone) { bonesOk(); if (badBone) fail(`wrestling: NaN bone rotation on ${badBone}`); } } };
    const until = (cond, sec = 10) => { for (let f = 0; f < sec * 60 && !cond(); f++) tick(); return !!cond(); };
    const n = (name) => qa.events.counts[name] || 0;
    const expect = (ok, what) => { if (!ok) fail(`wrestling (round ${round + 1}): ${what}`); };
    const cx = A.cx, cz = A.cz, _mid = new THREE.Vector3();
    const thrown = {};
    W.bus.on(EV.THROW_LAUNCH, (e) => { if (e.who === 'player' && e.speed > 0) thrown[e.type] = true; }); // (this event's own `type` field is the throw type)
    // Both on their feet, chest to chest, rested (ox: where along the east-west line through the ring centre)
    const faceOff = (ox = 0) => {
      W.grapple.clear();
      for (const f of [pl, rv]) {
        f.held = false; f.invuln = false; f.invulnT = 0; f.lie = 0; f._lieP = 0; f.lieTarget = 0; f.vel.set(0, 0, 0);
        f.stamina = 100; f.tired = false; f.grabChain = 0; f.lockT = 0; f.lockHits = 0; f.targetable = true;
        if (f.state !== 'neutral') f.setState('neutral');
      }
      pl.root.position.set(cx + ox + 13, 0, cz); pl.root.rotation.set(0, -Math.PI / 2, 0); P.yaw = -Math.PI / 2;
      rv.root.position.set(cx + ox - 12, 0, cz); rv.root.rotation.set(0, Math.PI / 2, 0);
      drive.player = {}; drive.rival = {};
      tick(2);
    };
    if (!W.rival || W.rival.root.parent !== scene) fail('wrestling: the rival is not in the scene after start()');
    if (rivalBody !== W.rival) fail('wrestling: the rival was not registered with ctx.setRivalBody');
    if (!STATES.includes(W.rival.state)) fail(`wrestling: rival state '${W.rival.state}'`);
    // ---- entrance, then the bell ----
    expect(M.phase === 'entrance' && n(EV.MATCH_START) === 1 && n(EV.ENTRANCE_START) >= 1, `match did not open on the entrance (phase '${M.phase}')`);
    tick(60);
    if (round === 0) expect(until(() => M.phase === 'fight', 20), 'the entrance never reached the bell');
    else { W.match.skipEntrance(); expect(M.phase === 'fight', 'skipping the entrance did not start the fight'); }
    expect(n(EV.BELL) >= 1 && n(EV.FALL_START) === 1 && M.fall === 1 && pl.state === 'neutral' && rv.state === 'neutral', 'no bell / fall 1 / neutral fighters after the entrance');
    expect(Math.abs(pl.pos.x - cx) < A.half && Math.abs(pl.pos.z - cz) < A.half, 'the player is not in the ring at the bell');
    expect(control.melee === false && ctx.rules.passiveRage === false, 'the match did not take strikes / passive momentum over');
    W.ai.enabled = false;
    rv.maxHp = 5000; rv.hp = 5000; P.maxHp = 5000; P.hp = 5000; // room for the whole move list
    if (round === 0) {
      // ---- a classic player attack on the rival ----
      faceOff();
      const hp0 = rv.hp;
      if (!(rv.takeHit(100, 'melee', pl.pos.x, pl.pos.z) > 0) || !(rv.hp < hp0)) fail('wrestling: a player melee hit did not reduce the rival\'s HP');
      if (!n(EV.STRIKE_LANDED)) fail('wrestling: no strike:landed event for the hit');
      qa.force('rival', 'downed', 0.2);
      // (a downed fighter may pass through other states on its way up: get-up, its invulnerable window)
      until(() => rv.state === 'neutral', 10);
      if (rv.state !== 'neutral') fail(`wrestling: a forced timed state did not lead back to neutral within 10 s (rival is '${rv.state}')`);
      // ---- the light string: three presses, three hits, the last one staggers ----
      faceOff();
      let landed = n(EV.STRIKE_LANDED);
      for (let i = 0; i < 80; i++) { if (i % 9 === 0) drive.player.strike = true; tick(); }
      expect(n(EV.STRIKE_LANDED) - landed >= 3 && n(EV.STAGGER) >= 1, `light string landed ${n(EV.STRIKE_LANDED) - landed} of 3 hits (staggers: ${n(EV.STAGGER)})`);
      // ---- block, and the just-in-time reversal ----
      faceOff();
      drive.player.block = true; tick(30);
      drive.rival.strike = true;
      expect(until(() => n(EV.STRIKE_BLOCKED) >= 1, 2), 'a held guard did not block the rival\'s strike');
      faceOff();
      drive.rival.strike = true; tick(8); drive.player.block = true;
      expect(until(() => n(EV.STRIKE_REVERSED) >= 1, 2) && rv.state === 'staggered', 'a guard raised just before the hit was not a reversal');
      // ---- (drama) the reversal cue on a heavy, the guard raised on it, the counter that floors the attacker ----
      faceOff(); drive.player.block = false; pl.intent.block = false; tick(30);
      {
        const c0 = n(EV.REVERSAL_CUE), r0 = n(EV.STRIKE_REVERSED);
        drive.rival.heavy = true;
        expect(until(() => n(EV.REVERSAL_CUE) > c0, 1), 'a heavy at the player raised no reversal:cue');
        tick(10); drive.player.block = true;
        expect(until(() => n(EV.STRIKE_REVERSED) > r0, 1.5) && until(() => rv.state === 'downed', 1), `a guard raised on the cue did not reverse the heavy and floor the rival (rival '${rv.state}')`);
        drive.player.block = false; pl.intent.block = false;
        until(() => rv.state === 'neutral' && pl.state === 'neutral', 10);
      }
      // ---- (drama) the comeback: beaten, behind, a taunt press fires it up; hits are no-sold; it runs out ----
      faceOff();
      {
        const hp0 = P.hp;
        P.hp = P.maxHp * 0.2; pl.momentum = 60; pl._beat = P.maxHp * 0.3;
        expect(pl.comebackReady, 'a beaten, behind player with momentum was not offered the comeback');
        drive.player.taunt = true; tick(2);
        expect(n(EV.COMEBACK_START) >= 1 && pl.comebackPhase === 'fire', 'the taunt press did not fire the comeback up');
        drive.rival.heavy = true;
        expect(until(() => n(EV.COMEBACK_NOSELL) >= 1, 1.5) && pl.state === 'taunting', `a hit in the fire-up was not no-sold (player '${pl.state}')`);
        expect(until(() => pl.comebackPhase === 'flurry', 2) && until(() => !pl.comebackPhase, 6) && n(EV.COMEBACK_END) >= 1, 'the comeback did not go through its flurry and end');
        expect(!pl.comebackReady, 'the comeback was offered twice in one fall');
        P.hp = hp0; pl._cbMatch = 0; pl._cbFall = false; pl._beat = 0;
        until(() => rv.state === 'neutral' && pl.state === 'neutral', 10);
      }
      // ---- every throw ----
      const throwIt = (label, type, dir, ox, during) => {
        faceOff(ox);
        const l0 = n(EV.THROW_LAUNCH), g0 = n(EV.GRAB_MOVE);
        drive.player.grab = true;
        expect(until(() => W.grapple.hold.active, 2), `${label}: the grab did not lock up`);
        Object.assign(drive.player, dir);
        until(() => n(EV.GRAB_MOVE) > g0, 2);
        expect(W.grapple.hold.type === type || n(EV.THROW_LAUNCH) > l0, `${label}: the lock-up chose '${W.grapple.hold.type}'`);
        if (during) during();
        expect(until(() => n(EV.THROW_LAUNCH) > l0, 8), `${label}: nothing was thrown`);
        drive.player = {};
        expect(until(() => !W.grapple.active && (rv.state === 'downed' || rv.state === 'staggered' || rv.state === 'stunned' || rv.state === 'neutral'), 12), `${label}: the body never came to rest (rival '${rv.state}')`);
        expect(pl.state !== 'grappling' && !pl.held && control.external === pl.helpless, `${label}: the thrower was not released`);
        until(() => rv.state === 'neutral' && pl.state === 'neutral', 10);
      };
      const lands0 = n(EV.THROW_LAND);
      throwIt('suplex', 'suplex', { dirZ: -1 }, 0);
      expect(n(EV.THROW_LAND) === lands0 + 1 && n(EV.KNOCKDOWN) >= 1, 'suplex: no throw:land / knockdown');
      throwIt('irish whip in the ring', 'whip', { dirZ: 1 }, 0);
      expect(n(EV.ROPE_REBOUND) >= 1, 'whip: the body did not rebound off the ropes');
      blocks.push({ x: cx - 190, z: cz, w: 22, d: 22, h: 40, destroyed: false, landmarkId: 'test_tower' }, { x: cx - 225, z: cz, w: 22, d: 22, h: 30, destroyed: false, landmarkId: '' });
      throwIt('irish whip outside', 'whip', { dirZ: 1 }, -110);
      expect(n(EV.BUILDING_IMPACT) >= 1 && blocks[0].destroyed && n(EV.BUILDING_DESTROYED) >= 1, 'whip: the body did not go through the building in its path');
      expect(qa.events.list.some((e) => /TEST TOWER/.test(e.text || '')), 'whip through a landmark: no landmark callout');
      throwIt('press slam', 'slam', {}, 0, () => { until(() => W.grapple.hold.phase === 'carry', 3); tick(20); drive.player.grab = true; });
      expect(n(EV.LIFT_START) >= 1, 'press slam: no lift:start');
      throwIt('toss', 'slam', {}, 0, () => { until(() => W.grapple.hold.phase === 'carry', 3); drive.player.moveX = -1; drive.player.moveZ = 0; tick(20); drive.player.grab = true; });
      throwIt('giant swing', 'swing', { dirX: 1 }, 0, () => { until(() => W.grapple.hold.turns >= 1, 6); drive.player.grab = true; });
      expect(n(EV.SWING_SPIN) >= 1, 'giant swing: no swing:spin');
      for (const t of ['whip', 'suplex', 'slam', 'toss', 'swing']) expect(thrown[t], `throw '${t}': no throw:launch of that type`);
      // ---- ground game: stomp, splash, pick-up, pin with a kick-out ----
      // (knocked down, then the player steps in beside the body)
      const beside = (a, v) => { v.mid(_mid); a.root.position.set(_mid.x, 0, _mid.z + a.radius + 8); a.root.rotation.y = Math.PI; if (a.isPlayer) P.yaw = Math.PI; };
      const floor = () => { faceOff(); rv.knockDown('player', 'strike', 0.5, -1, 0, 10); until(() => rv.state === 'downed' && rv.falling <= 0, 2); tick(20); beside(pl, rv); };
      floor();
      landed = n(EV.STRIKE_LANDED);
      drive.player.strike = true;
      expect(until(() => n(EV.STRIKE_LANDED) > landed, 2), 'ground stomp did not hit the downed rival');
      until(() => pl.state === 'neutral', 2);
      if (rv.state === 'downed') {
        landed = n(EV.STRIKE_LANDED);
        const whiffs = n(EV.STRIKE_WHIFFED);
        drive.player.heavy = true;
        expect(until(() => n(EV.STRIKE_LANDED) > landed || n(EV.STRIKE_WHIFFED) > whiffs, 3), 'diving splash never came down');
      }
      until(() => rv.state === 'neutral' && pl.state === 'neutral', 10);
      floor();
      drive.player.grab = true;
      expect(until(() => n(EV.PICKUP) >= 1 && W.grapple.hold.phase === 'lockup', 3), 'grab on a downed rival did not pick it up into a lock-up');
      drive.player.dirZ = -1;
      until(() => !W.grapple.active && rv.state === 'downed', 6);
      drive.player = {};
      until(() => pl.state === 'neutral', 3);
      beside(pl, rv);
      drive.player.pin = true;
      expect(until(() => W.grapple.pin.active, 3) && M.phase === 'pin' && pl.state === 'pinning' && rv.state === 'pinned', 'pin: no cover on the downed rival');
      expect(until(() => n(EV.PIN_KICKOUT) >= 1, 4) && M.phase === 'fight', 'pin: a healthy rival did not kick out');
      until(() => rv.state === 'neutral' && pl.state === 'neutral', 6);
      // A badly hurt player mashing at a steady 3 presses a second gets out (not the first title match's easier mashing)
      {
        const def0 = M.defense, hp0 = pl.hp;
        M.defense = 1; pl.hp = pl.maxHp * 0.2; pl.lastImpact = 0.5; pl.invuln = false;
        pl.setState('downed', 8); rv.setState('neutral');
        const k0 = n(EV.PIN_KICKOUT), f0 = n(EV.PIN_FALL);
        if (!W.grapple.startPin(rv, pl, false)) fail('pin: could not cover the downed player');
        for (let f = 0; f < 240 && W.grapple.pin.active; f++) { if (f % 20 === 0) drive.player.mash = 1; tick(); }
        expect(n(EV.PIN_KICKOUT) > k0 && n(EV.PIN_FALL) === f0, 'pin: a hurt player mashing 3 a second could not kick out');
        M.defense = def0; pl.hp = hp0;
        until(() => rv.state === 'neutral' && pl.state === 'neutral', 6);
      }
      // ---- finisher ----
      faceOff();
      pl.momentum = 100; rv.stun(3, 'player'); tick(2);
      expect(W.grapple.canFinisher(pl), 'finisher: conditions (full momentum + stunned foe in reach) not recognised');
      const hpF = rv.hp;
      drive.player.finisher = true;
      expect(until(() => n(EV.FINISHER_START) >= 1, 1) && M.phase === 'finisher', 'finisher did not start');
      expect(until(() => n(EV.FINISHER_END) >= 1, 8) && n(EV.FINISHER_IMPACT) === 1 && n(EV.FINISHER_BEAT) >= 4 && rv.hp < hpF && pl.momentum < 50, 'finisher did not play through (beats, impact, damage, momentum spent)');
      expect(rv.state === 'downed' && pl.state === 'neutral' && M.phase === 'fight', `after the finisher: player '${pl.state}', rival '${rv.state}', phase '${M.phase}'`);
      // ---- fall 1 by pinfall on a beaten rival, corner advice, fall 2 ----
      rv.hp = rv.maxHp * 0.02; rv.stamina = 0;
      beside(pl, rv);
      drive.player.pin = true;
      expect(until(() => n(EV.PIN_FALL) >= 1, 8), 'pin: three count never came on a beaten rival');
      expect(n(EV.PIN_COUNT) >= 3 && n(EV.FALL_END) === 1 && M.playerFalls === 1 && M.phase === 'between', `fall 1 not scored (falls ${M.playerFalls}, phase '${M.phase}')`);
      expect(until(() => M.phase === 'fight' && M.fall === 2, 12), 'no second fall after the first');
      expect(upgradesOffered === 0, 'the title match offered a power-up pick between falls (owner: it must not)');
      expect(pl.state === 'neutral' && rv.state === 'neutral' && rv.hp > rv.maxHp * 0.5, 'fighters were not reset for the second fall');
      // ---- Easy: the rival never mashes out of the player's hold, and plain strikes finish it ----
      ctx.aiLevel = 'easy';
      faceOff();
      const esc0 = qa.events.list.filter((e) => e.ev === EV.GRAB_ESCAPED && e.who === 'rival').length;
      rivalHeldMash = 0;
      drive.player.grab = true;
      expect(until(() => W.grapple.hold.active && W.grapple.hold.A === pl, 2), 'easy: the player\'s grab did not take hold');
      W.ai.enabled = true; // (its brain, held: on Easy it must not fight the grip)
      for (let f = 0; f < 150 && W.grapple.hold.active; f++) tick();
      W.ai.enabled = false;
      expect(qa.events.list.filter((e) => e.ev === EV.GRAB_ESCAPED && e.who === 'rival').length === esc0 && rivalHeldMash === 0, `easy: the rival fought the player's hold (mashed ${rivalHeldMash} frames)`);
      drive.player = {};
      until(() => !W.grapple.active && pl.state === 'neutral' && (rv.state === 'neutral' || rv.state === 'downed'), 8);
      until(() => rv.state === 'neutral', 8);
      // ---- a knockout is a fall: forced cover, three count, the match is won (on Easy, by punching it out) ----
      faceOff(); rv.hp = 2; rv.invulnT = 0;
      for (let i = 0; i < 180 && rv.state !== 'ko'; i++) { if (i % 10 === 0) drive.player.strike = true; tick(); }
      ctx.aiLevel = 'medium';
      if (rv.state !== 'ko') { fail(`easy: plain strikes did not knock out a rival on ${rv.hp} HP (${rv.state})`); qa.ko('rival'); }
      expect(n(EV.KO) === 1, 'no ko event');
      expect(until(() => !!over, 20), 'a rival KO in the deciding fall did not end the match');
      if (!over || over.victory !== true || !over.text || !over.text.title) fail('wrestling: a rival KO did not end the match as a win with result text');
      expect(M.by === 'ko' && qa.events.list.some((e) => e.forced === true && e.count === 3), 'the knockout was not scored through a forced pin');
      for (const name of [EV.MATCH_START, EV.BELL, EV.KO, EV.FALL_END, EV.MATCH_OVER, EV.MATCH_WON, EV.CALLOUT, EV.COMMENTARY, EV.CROWD_INTENSITY, EV.CROWD_POP, EV.PROMPT, EV.GRAB_START, EV.THROW_LAND, EV.DAMAGE]) if (!n(name)) fail(`wrestling: '${name}' was never emitted`);
      wr.onGameOver(true);
      for (let f = 0; f < 5; f++) wr.updateIdle(1 / 60);
      // ---- title defense: same run, the other kaiju ----
      expect(W.match.defend() === true, 'title defense did not start');
      await new Promise((r) => setTimeout(r, 0));
      await new Promise((r) => setTimeout(r, 0));
      rv = W.rival;
      expect(rv.key === 'tridon' && rv.root.parent === scene && !kaijuGLB.mecha.root.parent && rivalBody === rv, 'title defense: the rival was not swapped for the third kaiju');
      expect(M.defense === 1 && M.phase === 'entrance' && n(EV.MATCH_START) === 2 && M.playerFalls === 0, 'title defense: no new match');
      expect(until(() => M.phase === 'fight', 15), 'title defense: the challenger\'s entrance never reached the bell');
    } else {
      // ---- the rival's side: grab + suplex on the player, a mash escape, its powers, and a loss ----
      faceOff();
      drive.rival.grab = true;
      expect(until(() => W.grapple.hold.active && W.grapple.hold.A === rv, 2) && control.external === true, 'the rival\'s grab did not take hold of the player');
      drive.rival.dirZ = -1;
      expect(until(() => pl.state === 'downed', 5) && P.hp < 5000, 'the rival\'s suplex did not put the player down');
      drive.rival = {};
      until(() => pl.state === 'neutral' && rv.state === 'neutral', 10);
      expect(control.external === false, 'the player did not get its body back after getting up');
      faceOff();
      drive.rival.grab = true;
      until(() => W.grapple.hold.active, 2);
      for (let i = 0; i < 40 && W.grapple.hold.active; i++) { drive.player.mash = 2; tick(); }
      expect(n(EV.GRAB_ESCAPED) >= 1 && !W.grapple.hold.active, 'mashing did not break the rival\'s lock-up');
      for (const pw of ['beam', 'roar', 'charge', 'stomp', 'ult']) {
        faceOff();
        if (pw === 'beam' || pw === 'charge' || pw === 'stomp') rv.root.position.x -= 20;
        rv.momentum = 100; rv.cd[pw] = 0;
        const f0 = n(EV.POWER_FIRED), h0 = n(EV.POWER_HIT), t0 = n(EV.POWER_TELEGRAPH);
        drive.rival.power = pw;
        expect(until(() => n(EV.POWER_FIRED) > f0, 4) && n(EV.POWER_TELEGRAPH) > t0, `rival power '${pw}': no telegraph + fire`);
        until(() => rv.state === 'neutral', 5);
        expect(n(EV.POWER_HIT) > h0, `rival power '${pw}' did not hit a player standing in it`);
        until(() => pl.state === 'neutral' && rv.state === 'neutral', 10);
      }
      // pinned by the rival: mash out once, then lose two falls
      faceOff();
      pl.knockDown('rival', 'strike', 0.5, 1, 0, 10);
      until(() => pl.state === 'downed' && pl.falling <= 0, 2);
      tick(20);
      pl.mid(_mid); rv.root.position.set(_mid.x, 0, _mid.z + rv.radius + 8); rv.root.rotation.y = Math.PI;
      drive.rival.pin = true;
      expect(until(() => W.grapple.pin.active && W.grapple.pin.V === pl, 3), 'the rival did not cover the downed player');
      for (let i = 0; i < 200 && W.grapple.pin.active; i++) { if (i % 3 === 0) drive.player.mash = 1; tick(); }
      expect(n(EV.PIN_KICKOUT) >= 1, 'the player could not mash out of a pin at full health');
      until(() => pl.state === 'neutral', 5);
      for (let fall = 1; fall <= 2; fall++) {
        qa.ko('player');
        expect(until(() => M.rivalFalls === fall, 12), `the rival was not given fall ${fall} for a knockout`);
        if (fall === 1) expect(until(() => M.phase === 'fight' && M.fall === 2, 12) && P.hp > 0, 'no second fall after the player lost the first');
      }
      expect(until(() => !!over, 10) && over && over.victory === false && /WINS/.test(over.text.title), 'losing two falls did not end the match as a loss');
      if (!n(EV.MATCH_LOST)) fail('wrestling: match:lost was never emitted');
      wr.onGameOver(false);
      for (let f = 0; f < 5; f++) wr.updateIdle(1 / 60);
    }
    for (const name of Object.keys(qa.events.counts)) if (!EVENTS[name]) fail(`wrestling: emitted an unlisted event '${name}'`);
    const rivalRoot = W.rival.root;
    wr.dispose();
    if (replaySceneRoots === null) replaySceneRoots = scene.children.length;
    else if (scene.children.length !== replaySceneRoots) fail('wrestling replay leaked scene roots');
    if (process.env.KAIJU_REPLAY_ROUNDS) log(`[replay ${round+1}/${replayRounds}] simulation ${(performance.now()-replayStart).toFixed(1)} ms; scene roots ${scene.children.length}`);
    if (rivalRoot.parent || kaijuGLB.mecha.root.parent) fail('wrestling: dispose() left the rival in the scene');
    if (rivalBody !== null || control.external) fail('wrestling: dispose() left the rival registered / the player under external control');
    if (kaijuGLB.gorrak.root.rotation.order !== 'XYZ' || kaijuGLB.gorrak.root.rotation.x !== 0) fail('wrestling: dispose() left the player root tilted / with a changed rotation order');
    // (Main Event Debut needs three matches: one real match start shows as progress)
    if (!achievements.progress(ACHIEVEMENTS.find((t) => t.id === 'main-event-debut')) || achievements.unlockedAt('and-new') === null) fail('wrestling: real match start / victory did not count toward trophies');
    achievements.endRun();
  }
  // Tour finale: the real director must require three falls, retain its
  // difficulty across falls, report once, and refuse exhibition defenses.
  {
    const { tourEncounter } = await imp('championshipTour.js');
    const results = [];
    let starts = 0;
    ctx.tour = { ...tourEncounter('gorrak', 6), onStart: () => starts++, onResult: (e) => results.push(e) };
    over = null;
    wr.start({ rival: { key: 'mecha', cfg: MON.mecha, glb: kaijuGLB.mecha } });
    wr.qa.ai(false); wr.W.match.skipEntrance();
    if (wr.W.match.state.bestOf !== 5 || starts !== 1) fail('tour: final did not start as a best-of-five');
    if (wr.W.rival.atkMult < 1.1 || wr.W.rival.maxHp < 300) fail('tour: final rival did not receive campaign tuning');
    const untilTour = (condition) => { for (let i = 0; i < 1800 && !condition(); i++) wr.update(1 / 60, 1 / 60); return condition(); };
    for (let fall = 1; fall <= 3; fall++) {
      wr.W.match.end('player');
      if (fall < 3) {
        if (over || results.length) fail('tour: final awarded before three falls');
        if (!untilTour(() => wr.W.match.state.phase === 'fight')) fail('tour: final did not continue to its next fall');
      } else if (!untilTour(() => !!over)) fail('tour: final did not produce a result');
    }
    if (results.length !== 1 || results[0].playerFalls !== 3 || results[0].winner !== 'player') fail('tour: final result was not reported exactly once');
    if (wr.W.match.defend()) fail('tour: campaign accidentally entered exhibition title defense');
    wr.dispose(); ctx.tour = null;
  }
  // Training: a scripted partner instead of the AI, one fall, lessons passed by the game's own
  // events, and the session ends as TRAINING COMPLETE without a title defense on offer.
  {
    const { LESSONS } = await imp('wrestling/tutorial.js');
    ctx.tutorial = true; over = null;
    wr.start({ rival: { key: 'mecha', cfg: MON.mecha, glb: kaijuGLB.mecha } });
    const W = wr.W, T = W.tutorial, m = W.match.state;
    const run = (n) => { for (let i = 0; i < n; i++) wr.update(1 / 60, 1 / 60); };
    run(3);
    if (!T.state.on || m.phase !== 'fight' || m.bestOf !== 1 || W.ai.enabled) fail('training: did not start as a one-fall session at the bell with the AI off');
    if (W.rival.atkMult > 0.5 || T.state.id !== LESSONS[0].id) fail('training: partner not softened / first lesson not up');
    // the block lesson: the partner walks in and swings; a held guard passes it
    while (T.state.id !== 'block' && !T.state.complete) T.skip();
    const at = T.state.index;
    const heldWas = ctx.input.held;
    ctx.input.held = (code) => code === 'KeyC'; // (the guard, held)
    for (let i = 0; i < 60 * 30 && T.state.index === at; i++) wr.update(1 / 60, 1 / 60);
    ctx.input.held = heldWas;
    if (T.state.index === at || T.state.passed !== 1) fail(`training: three blocked strikes did not pass the block lesson (${T.state.count} counted)`);
    if (W.player.hp < W.player.maxHp * 0.6) fail('training: the player was allowed to get hurt');
    // the ground lessons put the partner on the mat
    while (T.state.id !== 'ground' && !T.state.complete) T.skip();
    run(60 * 4);
    if (W.rival.state !== 'downed') fail(`training: the partner is ${W.rival.state}, not down, for the ground lesson`);
    while (T.state.id !== 'pin' && !T.state.complete) T.skip();
    for (let i = 0; i < 60 * 6 && !(W.rival.state === 'downed' && W.rival.falling <= 0); i++) wr.update(1 / 60, 1 / 60);
    run(2); // (the lesson's own frame: the partner is spent before the cover)
    if (!W.grapple.startPin(W.player, W.rival, false)) fail('training: could not cover the downed partner');
    for (let i = 0; i < 60 * 30 && !over; i++) wr.update(1 / 60, 1 / 60);
    if (!over || !over.victory || over.text?.title !== 'TRAINING COMPLETE' || !T.state.complete) fail(`training: the pin did not end the session as TRAINING COMPLETE (phase ${m.phase}, rival ${W.rival.state}, over ${JSON.stringify(over)}, complete ${T.state.complete})`);
    if (W.match.defend()) fail('training: a title defense was offered after a training session');
    wr.dispose(); ctx.tutorial = false;
  }
  // Both local seats use real combat and equal human rules, without the AI.
  {
    const { createLocalMatch } = await imp('localMultiplayer.js');
    for (const versus of [false, true]) {
      ctx.local = createLocalMatch({ scheme: 'keyboard', versus });
      over = null;
      wr.start({ rival: { key: 'mecha', cfg: MON.mecha, glb: kaijuGLB.mecha } });
      const W = wr.W, m = W.match.state;
      W.match.skipEntrance();
      const expected = versus ? 1 : 3;
      if (m.bestOf !== expected || W.ai.enabled) fail('local: wrong fall count or AI still enabled');
      if (W.rival.atkMult !== 1 || m.difficulty !== 0) fail('local: rival retained solo AI tuning');
      const keys = {};
      let clock = 0;
      const step = (n = 1) => { for (let i = 0; i < n; i++) { clock += 1000 / 60; ctx.local.poll(keys, [], clock); wr.update(1 / 60, 1 / 60); } };
      step(2);
      const x1 = W.player.pos.x, x2 = W.rival.pos.x;
      keys.ArrowRight = true; step(12); keys.ArrowRight = false;
      if (!(W.rival.pos.x < x2 - 1) || Math.abs(W.player.pos.x - x1) > .1) fail('local: P2 movement did not stay on its seat');
      // Both human attackers track a sidestepping opponent during wind-up.
      for (const [f, other, key, yaw] of [[W.player, W.rival, 'KeyV', -Math.PI / 2], [W.rival, W.player, 'KeyJ', Math.PI / 2]]) {
        const arena = W.arena.info;
        W.player.pos.set(arena.cx + 13, 0, arena.cz); W.rival.pos.set(arena.cx - 12, 0, arena.cz);
        for (const actor of [f, other]) { actor.held = false; actor.vel.set(0, 0, 0); actor.setState('neutral'); }
        f.yaw = yaw;
        keys[key] = true; step(); keys[key] = false;
        other.pos.z += 20; step(6);
        if (Math.abs(f.yaw - yaw) < .1) fail(`local: ${f.id} did not track its opponent during strike wind-up`);
        step(120);
      }
      // Powers are driven by each human, using the same combat path.
      for (const [f, key] of [[W.player, 'Digit1'], [W.rival, 'Digit7']]) {
        f.momentum = 100; f.cd.beam = 0; f.setState('neutral');
        keys[key] = true; step(); keys[key] = false;
        if (f.move?.power !== 'beam') fail(`local: ${f.id} could not fire its own power`);
        step(240);
      }
      // A P2 pin must require human mashing, not an AI timed kickout.
      W.grapple.clear();
      W.player.setState('neutral'); W.rival.setState('downed', 8);
      W.rival.invuln = false; W.rival.hp = W.rival.maxHp; W.rival.stamina = 100;
      if (!W.grapple.startPin(W.player, W.rival, false)) fail('local: failed to pin P2');
      if (W.grapple.pin.kickAt !== Infinity) fail('local: P2 got an automatic AI kickout');
      let escaped = false;
      const off = W.bus.on('pin:kickout', () => { escaped = true; });
      for (let i = 0; i < 22 && W.grapple.pin.active; i++) {
        keys.KeyJ = true; step(); keys.KeyJ = false; step(5);
      }
      off();
      if (!escaped) fail('local: P2 human input did not kick out of a pin');
      W.grapple.clear(); W.player.held = W.rival.held = false;
      if (m.phase !== 'fight') W.match.skipEntrance();
      for (let i = 0; i < (versus ? 1 : 2); i++) {
        W.match.end('rival');
        for (let t = 0; t < 1200 && !(over || m.phase === 'fight'); t++) step();
      }
      if (!over || over.victory !== false || m.rivalFalls !== (versus ? 1 : 2)) fail('local: P2 victory not reported correctly');
      if (W.match.defend()) fail('local: allowed AI title defense');
      wr.dispose(); ctx.local = null;
    }
  }

  if (process.env.KAIJU_FRAME_RATE_CHECK) {
    const {stepOnlineFrame}=await imp('framePerformance.js');
    for (const onlineMode of ['title','vs']) {
    let baseline=null;
    for(const hz of [60,30,20,10,5]) {
      let walking=true,strike=false,landed=0;
      const online={room:{mode:onlineMode},consumeRemoteInput(){const input={moveX:walking?1:0,faceYaw:walking?Math.PI/2:Math.PI,strike};strike=false;return input;}};
      over=null;P.hp=P.maxHp;
      wr=createWrestling(ctx,{online});wr.start({rival:{key:'mecha',cfg:MON.mecha,glb:kaijuGLB.mecha}});
      const W=wr.W;W.match.skipEntrance();
      if (W.match.state.bestOf !== (onlineMode === 'vs' ? 1 : 3)) fail('online mode changed its original fall rules');
      W.player.pos.set(-200,0,-200);W.rival.pos.set(0,0,-200);W.rival.yaw=Math.PI/2;
      for(let frame=0;frame<hz*3;frame++)stepOnlineFrame(1/hz,dt=>wr.update(dt,dt));
      const distance=W.rival.pos.x;
      if(Math.abs(W.match.state.time-3)>1e-5)fail(`online ${hz}Hz: match clock lost simulation time`);
      walking=false;W.player.pos.set(0,0,0);W.rival.pos.set(0,0,25);W.rival.yaw=Math.PI;
      W.player.setState('neutral');W.rival.setState('neutral');W.player.invuln=W.rival.invuln=false;
      const hp=P.hp;const off=W.bus.on(EV.STRIKE_LANDED,e=>{if(e.who==='rival')landed++;});
      strike=true;
      for(let frame=0;frame<hz*4;frame++)stepOnlineFrame(1/hz,dt=>wr.update(dt,dt));
      off();const damage=hp-P.hp;
      if(!baseline)baseline={distance,damage};
      if(Math.abs(distance-baseline.distance)>.01)fail(`online ${hz}Hz: movement differs from 60Hz (${distance} vs ${baseline.distance})`);
      if(landed!==1||Math.abs(damage-baseline.damage)>.01)fail(`online ${hz}Hz: one input produced ${landed} hits / ${damage} damage (expected ${baseline.damage})`);
      log(`[online ${onlineMode} ${hz}Hz] 3s move=${distance.toFixed(3)}, one strike=${landed}, damage=${damage.toFixed(2)}, clock=${W.match.state.time.toFixed(3)}`);
      wr.dispose();
    }
    }
  }

  scene.remove(kaijuGLB.gorrak.root);
  if (!(A.throwables && A.throwables.items.length >= 8)) fail(`wrestling: only ${A.throwables ? A.throwables.items.length : 0} park throwables placed round the ring (spots)`);
  // The audience: the festival's rigged people where they are loaded (27 batches: nine models, three levels of
  // detail, every spectator in one of them), the box people on the procedural tier
  let audience = 'box people';
  if (A.crowd) {
    const P = A.crowd.people;
    if (Q.GLB_CONTENT && !P) fail('wrestling: the audience is not the festival people');
    if (!Q.GLB_CONTENT && P) fail('wrestling: festival people on the procedural tier');
    if (P) {
      P.sync(null);
      const batches = P.children.filter((o) => o.name === 'festival_GLB'), drawn = batches.reduce((s, m) => s + m.count, 0);
      if (batches.length !== 27) fail(`wrestling: ${batches.length} audience batches (27 expected)`);
      if (drawn !== A.crowd.count) fail(`wrestling: ${drawn} of ${A.crowd.count} spectators drawn`);
      const m4 = new THREE.Matrix4(); let bad = 0, tall = 0;
      for (let i = 0; i < A.crowd.count; i++) { P.getMatrixAt(i, m4); if (!m4.elements.every(Number.isFinite)) bad++; tall += Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]); }
      if (bad) fail(`wrestling: ${bad} spectators with a matrix that is not finite`);
      // someone under a blow goes down, and is up again for the next match
      const k = Math.floor(A.crowd.count / 2), was = A.crowd.alive.reduce((s, v) => s + v, 0);
      const got = world.crowdHit ? world.crowdHit(A.crowd.pts[k * 2], A.crowd.pts[k * 2 + 1], 9) : 0;
      if (!(got > 0) || A.crowd.alive.reduce((s, v) => s + v, 0) !== was - got) fail(`wrestling: a blow in the audience felled ${got}`);
      A._rt.restore();
      if (A.crowd.alive.reduce((s, v) => s + v, 0) !== A.crowd.count) fail('wrestling: the audience was not restored');
      audience = `festival people x${(tall / A.crowd.count).toFixed(2)}`;
    }
  }
  wrestlingSummary = `wrestling ok (${Object.keys(EVENTS).length} events, ${Object.keys(ANIMS).length} anims, ring at ${A.cx}, ${A.cz}, crowd ${A.crowd ? A.crowd.alive.length : 0} (${audience}), throwables ${A.throwables ? A.throwables.items.length : 0}); `;
});
await new Promise((r) => setTimeout(r, 300)); // flipbooks + ground textures (async image loads) settle

// ---------------------------------------------------------------- assertions
for (const e of globalThis.__loadErrors || []) fail(`__loadErrors: ${e.bug ? 'CODE BUG ' : ''}${e.where} ${e.url}: ${e.message}`);
if (!res || !res.buildings || !res.buildings.length) fail('buildCity returned no buildings');

if (res?.buildings?.length) {
  const {findDuelSpawns} = await import('../src/kaijuDuel.js');
  const {player, rival} = findDuelSpawns({
    level, bounds: res.bounds, isWater: res.isWater, buildings: res.buildings, buildingGrid: res.grid, duelSpawns: res.duelSpawns,
  });
  if (player.distanceTo(rival) < (level === 'chicago' ? 295 : 245)) fail('VS spawns are too close');
  if ((level === 'dc' || level === 'nyc' || level === 'seattle' || level === 'sf' || level === 'tokyo') && res.isWater && (res.isWater(player.x, player.z) || res.isWater(rival.x, rival.z))) fail(`${level}: a VS spawn is on water`);
  log(`VS SPAWNS ${player.toArray()} / ${rival.toArray()}`);
}


// The mech rig's authored toe direction should agree with the actor's muzzle.
for (const name of ['Mech', 'BossMech']) {
  const actor = spawned[name];
  if (!actor?.mixer) continue;
  // A mid-stride toe can point down/back naturally; audit the authored
  // forward axis in a repeatable neutral pose after the animation tests.
  actor.mixer.stopAllAction();
  actor._actions.walk?.reset().play(); actor.mixer.update(0);
  actor._visual.rotation.set(0, 0, 0); actor.root.updateMatrixWorld(true);
  const forward = actor.root.getWorldDirection(new THREE.Vector3());
  let toeDirection = 0;
  for (const side of ['Left', 'Right']) {
    const foot = actor.root.getObjectByName(side + 'Foot');
    const toe = actor.root.getObjectByName(side + 'ToeBase');
    if (foot && toe) {
      toeDirection += toe.getWorldPosition(new THREE.Vector3())
        .sub(foot.getWorldPosition(new THREE.Vector3())).dot(forward);
    }
  }
  if (toeDirection <= 0) fail(name + ' faces away from its movement and muzzle axis');
}

let summary = wrestlingSummary;
if (res && res.level !== level) fail(`buildCity built level '${res && res.level}', expected '${level}'`);

// Scene totals, no frustum culling (an upper bound on what the renderer can draw):
// one draw per visible mesh with geometry, triangles x instance count.
const sceneTotals = () => {
  let draws = 0, tris = 0, shadowDraws = 0;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
    const inst = o.isInstancedMesh ? o.count : 1;
    if (!n || !inst) return;
    draws++; tris += (n / 3) * inst;
    if (o.castShadow) shadowDraws++;
  });
  return { draws, tris, shadowDraws };
};
// Run the LOD controllers (onBeforeRender hooks) once from a chase-camera spot over the
// spawn, so each tile pair counts its LOD0 or LOD1 copy like a real frame would
{
  const sp = (res && res.spawn) || { x: 0, z: 0 };
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(sp.x, 40, sp.z + 40); cam.updateMatrixWorld(true);
  const base = THREE.Object3D.prototype.onBeforeRender;
  scene.traverse((o) => { if (o.onBeforeRender !== base) o.onBeforeRender(null, scene, cam); });
}
const totals = sceneTotals();
// Draws a real frame can issue: meshes whose bounds meet the game camera's frustum (70 deg,
// far 2000), worst and mean over chase-camera spots across the map, 8 headings each. The scene
// total above is the cap; this is what frustum culling leaves (LOD state as set above).
const inView = (() => {
  const base = THREE.Object3D.prototype.onBeforeRender;
  const lod = (cam) => scene.traverse((o) => { if (o.onBeforeRender !== base) o.onBeforeRender(null, scene, cam); });
  const collect = () => {
    const meshes = [];
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      if (o.isInstancedMesh ? !o.count : false) return;
      let sphere = null;
      if (o.frustumCulled) {
        if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); sphere = o.boundingSphere.clone(); }
        else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sphere = o.geometry.boundingSphere.clone(); }
        o.updateWorldMatrix(true, false); sphere.applyMatrix4(o.matrixWorld);
      }
      meshes.push(sphere);
    });
    return meshes;
  };
  const sp = (res && res.spawn) || { x: 0, z: 0 };
  const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 2000), fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  let max = 0, sum = 0, n = 0;
  for (const [dx, dz] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150], [300, 300], [-300, -300]]) {
    cam.position.set(sp.x + dx, 40, sp.z + dz); cam.updateMatrixWorld(true);
    lod(cam); // (LOD and far-merge state as from this spot)
    const meshes = collect();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      cam.lookAt(sp.x + dx + Math.sin(a) * 100, 25, sp.z + dz + Math.cos(a) * 100);
      cam.updateMatrixWorld(true);
      fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      let c = 0;
      for (const s of meshes) if (!s || fr.intersectsSphere(s)) c++;
      max = Math.max(max, c); sum += c; n++;
    }
  }
  cam.position.set(sp.x, 40, sp.z + 40); cam.updateMatrixWorld(true); lod(cam); // back to the spawn view's state
  return { max, mean: Math.round(sum / n) };
})();
if(level==='chicago') {
  if(!world.chicagoSurfaceWear || world.chicagoSurfaceWear.sources<1&&!winter || world.chicagoSurfaceWear.bytes>256*256*4)fail('Chicago localized wear field missing or over budget');
  const surfaces=new Set();
  scene.traverse(o=>{for(const material of [].concat(o.material||[])) {
    const data=material.userData?.chicagoSurface;if(!data)continue;
    if(data.kind<2.5) {
      surfaces.add(data.kind);
      if(!material.map||!material.normalMap||!material.roughnessMap)fail('Chicago terrain is missing a PBR map');
      if(!(data.tile>0&&data.tile<=3))fail('Chicago terrain texture scale is invalid');
    }
  }});
  if(surfaces.size!==3)fail('Chicago is missing grass, paving or asphalt surface materials');
}
// Lit shader programs (a proxy for three's program keys): one per distinct
// standard-material variant in the scene, after the shared texture slots are
// filled as game.js does before START links them (assetCache.canonMaterialMaps).
// Each costs ~150 ms to link at START; the budget catches a new variant axis.
const litPrograms = (() => {
  const { canonMaterialMaps } = assetCache;
  const keys = new Set();
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material || [])) {
      if (!m || !m.isMeshStandardMaterial) continue;
      canonMaterialMaps(m);
      const signature=[m.type, ...['map', 'normalMap', 'emissiveMap', 'metalnessMap', 'roughnessMap', 'aoMap', 'alphaMap', 'lightMap', 'bumpMap', 'displacementMap'].map((k) => (m[k] ? 1 : 0)),
        m.alphaTest > 0, m.transparent, m.side, m.vertexColors, m.flatShading, m.fog, !!o.isInstancedMesh, !!(o.isInstancedMesh && o.instanceColor),
        !!o.isSkinnedMesh, !!(o.morphTargetInfluences && o.morphTargetInfluences.length), m.customProgramCacheKey(), m.defines?.LOOK_SNOW || 0].join('|');
      if(process.env.SMOKE_PROGRAMS && !keys.has(signature))log('PROGRAM '+m.name+' '+signature);
      keys.add(signature);
    }
  });
  if (process.env.SMOKE_BREAKDOWN === 'lit') for (const k of [...keys].sort()) log('LIT ' + k);
  return keys.size;
})();
// Chicago's shared terrain/prop weather family replaces the old lawn shader:
// two new variants, one removed, net +1. Geometry/draw budgets stay unchanged.
// (Chicago 18 since the merge of main's surface materials with the title-match branch's: each side fitted its
// own budget, 17 and 16; the union is 18. SMOKE_BREAKDOWN=lit lists them.)
// (DC: Chicago's materials and surfaces, so Chicago's budget)
// (20 in a city on a desktop, from 18, for the same reason as the draws' budget below: a waterfront, a conservatory, a train of its own)
const LIT_PROGRAM_BUDGET = DATA?(Q.isMobile?18:20):16;
if (litPrograms > LIT_PROGRAM_BUDGET) fail(`${litPrograms} lit shader programs in the scene, budget ${LIT_PROGRAM_BUDGET} (a new material variant? see assetCache.canonMaterialMaps)`);
if (process.env.SMOKE_BREAKDOWN) {
  // Top triangle contributors (debug aid): by geometry name / material
  const by = new Map();
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry; const n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
    const key = (o.isInstancedMesh ? 'IM ' : '') + (g.name || g.type) + ' / ' + (o.material.name || o.material.type) + ' ' + (o.material.color ? o.material.color.getHexString() : '');
    const e = by.get(key) || { tris: 0, draws: 0, inst: 0, each: n / 3, cast: 0 }; e.tris += n / 3 * (o.isInstancedMesh ? o.count : 1); e.draws++; e.inst += o.isInstancedMesh ? o.count : 1; if (o.castShadow) e.cast++; by.set(key, e);
  });
  // SMOKE_BREAKDOWN=kinds: the whole scene by kind of thing (trees, vehicles, street furniture, ground, the rest)
  if (process.env.SMOKE_BREAKDOWN === 'kinds') {
    const kind = (k) => { k = k.toLowerCase();
      return /canopy|bark|tree|palm|cypress|ficus|cherry|leaf|trunk|ginkgo|maple|pine|oak|elm|sakura/.test(k) ? 'trees'
        : /sedan|taxi|suv|hatch|_van|truck|_bus_|car_|police|ambul|vehicle|kei|pickup|limo/.test(k) ? 'vehicles'
        : /lamp|signal|hydrant|trash|shelter|bench|sign|crane|mailbox|pole|vending|bollard|kiosk|planter/.test(k) ? 'street furniture'
        : /pavement|road|ground|water|grass|lawn|asphalt|terrain|sea|river|park|plaza/.test(k) ? 'ground'
        : 'buildings and the rest'; };
    const cat = new Map();
    for (const [k, e] of by) { const c = cat.get(kind(k)) || { tris: 0, draws: 0, cast: 0 }; c.tris += e.tris; c.draws += e.draws; c.cast += e.cast; cat.set(kind(k), c); }
    const T = [...cat.values()].reduce((n, c) => n + c.tris, 0), D = [...cat.values()].reduce((n, c) => n + c.draws, 0);
    for (const [k, c] of [...cat].sort((a, b) => b[1].tris - a[1].tris)) log(`KIND ${k}: ${(c.tris / 1e6).toFixed(2)}M tris (${Math.round(100 * c.tris / T)} %), ${c.draws} draws (${Math.round(100 * c.draws / D)} %), ${c.cast} cast shadows`);
  }
  // SMOKE_BREAKDOWN=draws ranks by draw count instead
  const rank = process.env.SMOKE_BREAKDOWN === 'draws' ? 'draws' : 'tris';
  for (const [k, e] of [...by].sort((a, b) => b[1][rank] - a[1][rank]).slice(0, 25)) log(`${(e.tris / 1e3).toFixed(0)}k tris, ${e.draws} draws, ${e.inst} instances of ${Math.round(e.each)} tris: ${k}`);
}
if (process.env.SMOKE_BREAKDOWN === 'view') {
  // What a frame really draws, by kind of thing: the LOD controllers run for a chase camera at
  // each of a grid of spots (8 headings each), and every visible mesh whose bounds meet the
  // frustum counts its triangles x instances (the GPU transforms all of an instanced tile)
  const kind = (k) => { k = k.toLowerCase();
    return /festival/.test(k) ? 'festival crowd'
      : /canopy|bark|tree|palm|cypress|ficus|cherry|leaf|trunk|ginkgo|maple|pine|oak|elm|sakura|zelkova/.test(k) ? 'trees'
      : /sedan|taxi|suv|hatch|_van|truck|_bus_|car_|police|ambul|vehicle|kei|pickup|limo/.test(k) ? 'vehicles'
      : /lamp|signal|hydrant|trash|shelter|bench|sign|crane|mailbox|pole|vending|bollard|kiosk|planter/.test(k) ? 'street furniture'
      : /pavement|road|ground|water|grass|lawn|asphalt|terrain|sea|river|park|plaza|deck|pier|viaduct|bridge/.test(k) ? 'ground, bridges, viaducts'
      : 'buildings and the rest'; };
  const base = THREE.Object3D.prototype.onBeforeRender;
  const sp = (res && res.spawn) || { x: 0, z: 0 }, B = (res && res.bounds) || null;
  const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 2000), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const spots = [[sp.x, sp.z]];
  for (const [fx, fz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, -0.6], [0, 0.6]]) spots.push([sp.x + fx * 400, sp.z + fz * 400]);
  const acc = new Map(); let frames = 0, worst = 0, worstD = 0;
  let worstTop = null;
  const top = process.env.SMOKE_VIEW_TOP ? new Map() : null; // (SMOKE_VIEW_TOP=n: the n dearest models in view too)
  const shadow = { tris: 0, draws: 0, inst: 0, n: 0 };
  for (const [x, z] of spots) for (let h = 0; h < 8; h++) {
    const a = h * Math.PI / 4;
    cam.position.set(x - Math.sin(a) * 40, 40, z - Math.cos(a) * 40); cam.lookAt(x, 12, z); cam.updateMatrixWorld(true);
    world.kaijuPos = new THREE.Vector3(x, 0, z);
    scene.traverse((o) => { if (o.onBeforeRender !== base) o.onBeforeRender(null, scene, cam); if (o.userData && o.userData.festivalPeople && o.sync) o.sync(cam.position); });
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let tot = 0, draws = 0;
    const one = top ? new Map() : null;
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const inst = o.isInstancedMesh ? o.count : 1;
      if (!inst) return;
      if (o.frustumCulled) {
        if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); sph.copy(o.boundingSphere); }
        else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere); }
        o.updateWorldMatrix(true, false); sph.applyMatrix4(o.matrixWorld);
        if (!fr.intersectsSphere(sph)) return;
      }
      const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * inst;
      const k = kind((g.name || g.type) + ' / ' + (o.material.name || o.material.type) + ' ' + (o.name || ''));
      const e = acc.get(k) || { tris: 0, draws: 0, cast: 0, far: 0, mid: 0 }; e.tris += n; e.draws++; if (o.castShadow) e.cast++; acc.set(k, e);
      if (!o.frustumCulled) sph.center.set(x, 0, z);
      const dc = sph.center.distanceTo(cam.position); if (dc > 300) e.far += n; else if (dc > 150) e.mid += n;
      tot += n; draws++;
      if (top) { const kk = (g.name || g.type) + ' / ' + (o.material.name || '') + ' x' + Math.round(n / inst) + (o.isInstancedMesh ? ' IM' : '') + ' side' + o.material.side; const e = top.get(kk) || [0, 0, 0, 0]; e[0] += n; e[1]++; e[2] += inst; if (dc > 300) e[3] += n; top.set(kk, e); const w = one.get(kk) || [0, 0]; w[0] += n; w[1] += inst; one.set(kk, w); }
    });
    if (h === 0) {
      // The shadow pass at this spot: casters meeting the sun's +-112 u box around the kaiju
      const sc = new THREE.OrthographicCamera(-112, 112, 112, -112, 1, 290);
      sc.position.set(x - 90, 60, z + 40); sc.lookAt(x, 0, z); sc.updateMatrixWorld(true);
      const twins = (scene.userData.shadowTwins || []).filter((t) => t.near.visible && !t.far.visible && t.near.castShadow); // (as game.js swaps them for this pass)
      for (const t of twins) { t.near.visible = false; t.far.visible = true; }
      const sf = new THREE.Frustum().setFromProjectionMatrix(pm.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse));
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.castShadow || !o.geometry.attributes.position) return;
        const inst = o.isInstancedMesh ? o.count : 1;
        if (!inst) return;
        if (o.frustumCulled) {
          if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); sph.copy(o.boundingSphere); }
          else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere); }
          o.updateWorldMatrix(true, false); sph.applyMatrix4(o.matrixWorld);
          if (!sf.intersectsSphere(sph)) return;
        }
        const g = o.geometry;
        shadow.tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * inst; shadow.draws++; shadow.inst += inst;
      });
      for (const t of twins) { t.near.visible = true; t.far.visible = false; }
      shadow.n++;
    }
    if (one && tot > worst) worstTop = { one, x, z, h };
    frames++; worst = Math.max(worst, tot); worstD = Math.max(worstD, draws);
  }
  if (top) for (const [k, e] of [...top].sort((a, b) => b[1][0] - a[1][0]).slice(0, +process.env.SMOKE_VIEW_TOP || 20)) log(`VIEW   ${(e[0] / frames / 1e3).toFixed(0)}k tris (${Math.round(100 * e[3] / e[0])} % past 300 u), ${(e[1] / frames).toFixed(1)} draws, ${Math.round(e[2] / frames)} copies: ${k}`);
  if (worstTop) { log(`VIEW worst view: at ${Math.round(worstTop.x)}, ${Math.round(worstTop.z)} heading ${worstTop.h * 45} deg`); for (const [k, e] of [...worstTop.one].sort((a, b) => b[1][0] - a[1][0]).slice(0, +process.env.SMOKE_VIEW_TOP || 20)) log(`VIEW   worst: ${(e[0] / 1e3).toFixed(0)}k tris, ${e[1]} copies: ${k}`); }
  log(`VIEW shadow pass, mean of ${shadow.n} spots: ${(shadow.tris / shadow.n / 1e3).toFixed(0)}k tris, ${Math.round(shadow.draws / shadow.n)} draws, ${Math.round(shadow.inst / shadow.n)} objects`);
  const T = [...acc.values()].reduce((n, c) => n + c.tris, 0), D = [...acc.values()].reduce((n, c) => n + c.draws, 0);
  log(`VIEW mean of ${frames} views: ${(T / frames / 1e6).toFixed(2)}M tris, ${Math.round(D / frames)} draws (worst view ${(worst / 1e6).toFixed(2)}M tris, ${worstD} draws)`);
  for (const [k, c] of [...acc].sort((a, b) => b[1].tris - a[1].tris)) log(`VIEW ${k}: ${(c.tris / frames / 1e3).toFixed(0)}k tris (${Math.round(100 * c.tris / T)} %), ${Math.round(c.draws / frames)} draws (${Math.round(100 * c.draws / D)} %), ${Math.round(c.cast / frames)} casting; ${Math.round(100 * c.mid / c.tris)} % at 150-300 u, ${Math.round(100 * c.far / c.tris)} % past 300 u`);
}
if (process.env.SMOKE_ASSETS) {
  // Per-material instance / draw / triangle table (asset audits): every mesh
  // in the scene, visible ones split from hidden LOD twins, appended as JSON
  // lines to $SMOKE_ASSETS (tools/asset_instances.mjs folds them per GLB)
  const by = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    for (const m of [].concat(o.material || [])) {
      const k = m?.name || m?.type || '?';
      const e = by.get(k) || { vis: 0, hid: 0, draws: 0, tris: 0, triEach: new Set() };
      const c = o.isInstancedMesh ? o.count : 1;
      let vis = true;
      for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
      if (vis) { e.vis += c; e.draws++; e.tris += n * c; } else e.hid += c;
      e.triEach.add(Math.round(n));
      by.set(k, e);
    }
  });
  const rows = [...by].map(([k, e]) => ({ material: k, instancesVisible: e.vis, instancesHiddenLodTwin: e.hid, draws: e.draws, tris: Math.round(e.tris), trisPerCopy: [...e.triEach] }));
  fs.appendFileSync(process.env.SMOKE_ASSETS, JSON.stringify({ config: `${device} ${tier} ${level}`, rows }) + '\n');
}
{ const rej = city.lod1Rejected(); if (rej.size) summary += `${rej.size} LOD1 twins kept at LOD0 (shape mismatch: ${[...rej.keys()].map((u) => u.split('/').pop()).join(', ')}); `; }
summary += `${res && res.buildings ? res.buildings.length : 0} buildings, scene ${totals.draws} meshes (${totals.shadowDraws} cast; in view max ${inView.max}, mean ${inView.mean}), ${(totals.tris / 1e6).toFixed(2)}M tris, ${litPrograms} lit programs; `;
// Chicago budget (desktop): Tokyo's own totals with this counter (desktop HIGH ~710 meshes /
// ~5.0M tris) plus ~15%; phones: the MED target of ~450 draws and 4-5M tris (Tokyo MED: ~365 / ~2.3M)
// No fetch after the run started (the up-front loading rule): every request listed
if (lateFetches.length) fail(`${lateFetches.length} files fetched after the run started (load them behind the loading screen): ${[...new Set(lateFetches)].slice(0, 8).join(', ')}`);
// Chicago desktop: 1000 draws (raised from 815 on the owner's say-so) for its real-building
// heroes (tools/chicago_buildings): one draw each, under 600 tris. Phones and the other cities unchanged.
// Tokyo desktop HIGH: 900 meshes and 6.1M tris (from 815 and 5.8M, on the owner's say-so) for what stands on its
// roofs and hangs on its walls (src/roofKit.js): 800 and 5.6M without it. Tokyo LOW, phones and the other cities unchanged.
// The five American cities, desktop HIGH: 1400 meshes and 7.0M tris (from 1150, DC 815, and 5.8M, on the owner's say-so:
// "push this to the limits, with reason") for Washington, New York, Seattle and San Francisco in Chicago's detail. The reason
// has to show: what is added is seen by the player, and the frame rate holds (tools/perf_bench.mjs). Desktop LOW (weaker
// machines) and phones stay where they were; DC LOW as the others.
const US_CITY = ['chicago', 'sf', 'nyc', 'seattle', 'dc'].includes(level);
const BUDGET = Q.isMobile ? { draws: 450, tris: 4.5e6 } : level === 'tokyo' && Q.Q_HIGH ? { draws: 900, tris: 6.1e6 } : US_CITY && Q.Q_HIGH ? { draws: 1400, tris: 7e6 } : { draws: US_CITY ? 1150 : 815, tris: 5.8e6 };
if (DATA && res && res.bounds) {
  const B = res.bounds;
  // Footprint centres (edge blocks may overhang the play limit a little)
  const outside = res.buildings.filter((b) => b.x < B.minX || b.x > B.maxX || b.z < B.minZ || b.z > B.maxZ);
  if (outside.length) fail(`${level}: ${outside.length} buildings outside bounds, e.g. (${outside[0].x.toFixed(1)}, ${outside[0].z.toFixed(1)})`);
  // (onWater: the level puts it there on purpose: NYC's pier sheds, the Intrepid, the Queensboro)
  const wet = res.buildings.filter((b) => !b.isBridge && !b.onWater && b.h > 4 && res.isWater && res.isWater(b.x, b.z));
  if (wet.length) fail(`${level}: ${wet.length} buildings stand on water, e.g. (${wet[0].x.toFixed(1)}, ${wet[0].z.toFixed(1)})`);
  // The kaiju wades in from Lake Michigan: open water, nothing solid (shore,
  // breakwater, festival) within 10u of the spawn
  // (DC: out of the Tidal Basin, when the layout puts it in water)
  if (res.isWater && (level === 'chicago' || res.isWater(res.spawn.x, res.spawn.z))) {
    const { x, z } = res.spawn;
    const dry = [];
    for (let dx = -10; dx <= 10; dx += 2.5) for (let dz = -10; dz <= 10; dz += 2.5) if (!res.isWater(x + dx, z + dz)) dry.push([x + dx, z + dz]);
    if (dry.length) fail(`${level}: kaiju spawn (${x}, ${z}) is not in open water (land at ${dry[0].join(', ')})`);
    const near = res.buildings.filter((b) => !b.destroyed && Math.abs(b.x - x) < b.w / 2 + 10 && Math.abs(b.z - z) < b.d / 2 + 10);
    if (near.length) fail(`${level}: ${near.length} buildings within 10u of the kaiju spawn`);
  }
  // DC / NYC on land: clear of buildings
  if ((level === 'dc' || level === 'nyc' || level === 'seattle' || level === 'sf' || level === 'tokyo') && !(res.isWater && res.isWater(res.spawn.x, res.spawn.z))) {
    const { x, z } = res.spawn;
    const near = res.buildings.filter((b) => !b.destroyed && Math.abs(b.x - x) < b.w / 2 + 8 && Math.abs(b.z - z) < b.d / 2 + 8);
    if (near.length) fail(`${level}: ${near.length} buildings within 8u of the kaiju spawn`);
  }
  if (res.spawn.x < B.minX || res.spawn.x > B.maxX || res.spawn.z < B.minZ || res.spawn.z > B.maxZ) fail(`${level}: kaiju spawn outside bounds`);
  const tooTall = res.buildings.filter((b) => !(b.h > 0 && b.h < 140));
  if (tooTall.length) fail(`${level}: ${tooTall.length} buildings with height outside 0..140u`);
  // No Tokyo dressing: cherry blossom / black pine trees or Japanese street props
  // (Tokyo kit material names exactly; Chicago's own pieces, e.g. traffic_signal_palette, are fine)
  const tokyoOnly = /^(tree_sakura|tree_black_pine|koban|yatai_stall|torii_gate|vending_machine|subway_entrance|street_sign|traffic_signal)$/;
  const leaks = new Set();
  scene.traverse((o) => { if (o.isMesh && tokyoOnly.test(o.material?.name || '')) leaks.add(o.material.name); });
  if (leaks.size && level !== 'tokyo') fail(`${level}: Tokyo-only meshes in the scene: ${[...leaks].join(', ')}`);
  // Every Chicago building and landmark is a pipeline GLB once templates load:
  // procedural massing or a box is only a load-failure fallback. Assets still
  // marked pending in chicago.js (not delivered) are listed, not failed.
  {
    // (a level's own procedural template, 'proc:' url, stands in for a GLB not delivered yet: pending)
    const proc = res.buildings.filter((b) => !b.isBridge && (!b.glbUrl || /^proc:/.test(b.glbUrl)));
    const pending = proc.filter((b) => b.pendingGLB);
    const bad = proc.filter((b) => !b.pendingGLB);
    if (bad.length) fail(`${level}: ${bad.length} buildings are procedural, not GLB: ${bad.slice(0, 6).map((b) => b.landmarkId || `(${b.x.toFixed(0)},${b.z.toFixed(0)} h${b.h.toFixed(1)})`).join(', ')}`);
    summary += `${res.buildings.length - proc.length} GLB buildings${pending.length ? `, ${pending.length} pending GLB (${[...new Set(pending.map((b) => b.pendingGLB))].join(', ')})` : ''}; `;
    // (a level's own dressing counts: trees, lamps, parked cars, props; seattle.js world.levelStats)
    if (world.levelStats && typeof world.levelStats === 'object') summary += `dressing ${JSON.stringify(world.levelStats)}; `;
  }
  // Kaijupalooza! (on by default): its stages, tents and fence runs are
  // buildings too, so the GLB check above covers them; here just that it's there
  if (level === 'chicago' && winter) {
    if (res.buildings.some((b) => b.fest) || Array.isArray(world.festStages)) fail('winter: the summer festival is still there');
    for (const n of ['snowfall', 'snow banks']) if (!scene.getObjectByName(n)) fail(`winter: no ${n}`);
    if (!snowCount()) fail('winter: no material has snow on it');
    summary += `snow on ${snowCount()} materials; `;
  } else if (level === 'chicago') {
    const fest = res.buildings.filter((b) => b.fest);
    if (!fest.length) fail('chicago: Kaijupalooza! festival not built');
    const fp = fest.filter((b) => !b.glbUrl).length;
    summary += `festival ${fest.length} pieces (${fest.filter((b) => b.isFence).length} fence runs${fp ? `, ${fp} pending` : ''}); `;
  }
  const lms = res.buildings.filter((b) => b.landmarkId);
  summary += `${lms.length} landmarks; `;
  if (!lms.length) fail(`${level}: no landmarks built`);
  for (const [kind, list] of [['car', traffic.cars], ['civilian', traffic.civs]]) {
    for (const a of list) {
      const p = a.root.position;
      if (!(p.y >= 0 && p.y < (a._up ? 5 : 2)) // (_up: on a bridge's deck)
        || p.x < B.minX - 40 || p.x > B.maxX + 40 || p.z < B.minZ - 40 || p.z > B.maxZ + 40) {
        fail(`${level}: ${kind} spawned at (${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)})`);
      } else if (kind === 'civilian' && res.isWater(p.x, p.z)) fail(`${level}: civilian spawned on water at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  }
  if (BUDGET.draws && totals.draws > BUDGET.draws) fail(`${level}: ${totals.draws} meshes in the scene, budget ${BUDGET.draws}`);
  if (BUDGET.tris && totals.tris > BUDGET.tris) fail(`${level}: ${(totals.tris / 1e6).toFixed(2)}M tris in the scene, budget ${(BUDGET.tris / 1e6).toFixed(2)}M`);
}
if (Q.GLB_CONTENT) {
  const s = city.getTemplateStats(level);
  const count = (name, { loaded, expected }) => { if (loaded !== expected) fail(`${name}: ${loaded}/${expected} templates loaded`); };
  const set = (name, { loaded, expected }) => {
    const missing = expected.filter((x) => !loaded.includes(x));
    if (missing.length) fail(`${name}: missing ${missing.join(', ')}`);
  };
  count('trees', s.trees); count('debris', s.debris); count('cars', s.cars);
  set('buildings', s.buildings); set('props', s.props); set('pedestrian clips', s.pedestrian);
  // (a twin left out for a shape mismatch is listed in the summary, not failed: its model keeps LOD0)
  const rejected = city.lod1Rejected();
  set('LOD1 twins attached', { loaded: s.lod1.loaded, expected: s.lod1.expected.filter((u) => !rejected.has(u)) });
  const exact = (name, { loaded, expected }) => { if (loaded.length !== expected.length) fail(`${name}: ${loaded.length} clips (${loaded.join(',')}), expected ${expected.length} (${expected.join(',')})`); };
  exact('pedestrian clips', s.pedestrian);
  const en = enemies.getTemplateStats();
  for (const k of ['tank', 'juggernaut', 'howitzer', 'shock_truck', 'gunship', 'missile_carrier', 'drone', 'fighter', 'dreadnought']) if (!en[k]) fail(`enemy ${k}: model missing`);
  // What moves on them (src/armyRig.js finds it by name): belts and wheels, turrets and guns, rotors, flames
  { const rig = (k) => spawned[k]?._rig, need = { Tank: ['belts', 'turret', 'gun', 'muzzle'], Artillery: ['belts', 'turret', 'gun', 'muzzle'], Helicopter: ['chin', 'muzzle'], Jet: ['muzzle'] };
    for (const [k, parts] of Object.entries(need)) for (const p of parts) if (!rig(k)?.[p]) fail(`${k}: its model has no ${p}`);
    if (rig('Tank')?.keys?.length !== 2) fail('Tank: its two belts do not run apart'); if (rig('Helicopter')?.rotors.length !== 2) fail('Helicopter: rotors missing'); if (!rig('Jet')?.flames) fail('Jet: flames missing'); }
  set('soldier clips', en.soldier); set('mech clips', en.mech); exact('soldier clips', en.soldier);
  // The boss mech wears its own livery (dark armour, a glow mask), not a red wash over the mech's texture
  if (en.mech.loaded.length) { const mats = spawned.BossMech?._liveryMats || [];
    if (!mats.length || mats.some((m) => !m.map?.image || !m.emissiveMap?.image || m.map === spawned.Mech?.root.getObjectByProperty('isMesh', true)?.material.map)) fail('BossMech: livery textures missing (boss_livery.webp / boss_glow.webp)');
    if (mats.some((m) => m.color.getHex() !== 0xffffff)) fail('BossMech: its texture is tinted'); }
  // The finale's boss: one rigid model at its class length, front on +Z, within its triangle budget
  { const d = spawned.Dreadnought, t = trisOf(d && d.root);
    if (!t) fail('Dreadnought: no mesh spawned'); else if (t > 30000) fail(`Dreadnought: ${t} tris, budget 30000`);
    if (d) { const b = new THREE.Box3().setFromObject(d.root), sz = b.getSize(new THREE.Vector3());
      if (Math.abs(sz.z - enemies.DREADNOUGHT_LENGTH) > 1 || sz.x > sz.z || b.min.y < -0.2 || b.min.y > 0.2) fail(`Dreadnought: bounds ${sz.x.toFixed(1)} x ${sz.y.toFixed(1)} x ${sz.z.toFixed(1)}, base ${b.min.y.toFixed(2)} (expected ${enemies.DREADNOUGHT_LENGTH} long on +Z, on the ground)`); } }
  // Decimated crowd models (desktop and the assets/m/ mobile variants): tiny on screen, many of them
  for (const [name, max] of [['Civilian', 4000], ['Soldier', 6000]]) {
    const t = trisOf(spawned[name] && spawned[name].root);
    if (!t) fail(`${name}: no mesh spawned`); else if (t > max) fail(`${name}: ${t} tris, budget ${max} (stale, undecimated model?)`);
  }
  // Spawn scale: a freshly cloned Skeleton has all-zero bone matrices, so measuring a skinned
  // clone before posing it gave ~0 height and scaled soldiers ~100x / mechs ~500x into the
  // sky. Check the posed world-space height against each class's target (+-40%)...
  const skinnedHeight = (actor) => {
    actor.mixer?.update(0);
    actor.root.updateMatrixWorld(true);
    const box = new THREE.Box3(), part = new THREE.Box3();
    actor.root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      o.computeBoundingBox(); // posed vertices, mesh-local
      box.union(part.copy(o.boundingBox).applyMatrix4(o.matrixWorld));
    });
    return box.isEmpty() ? 0 : box.max.y - box.min.y;
  };
  const heights = [];
  const { ARMY_K, PERSON_H, SOLDIER_H } = await imp('scale.js'); // (what each is meant to be in the street)
  for (const [name, target] of [['Soldier', SOLDIER_H], ['Mech', 9 * ARMY_K.mech], ['BossMech', 16.0], ['Civilian', PERSON_H]]) {
    const a = spawned[name];
    if (!a) { fail(`${name}: not spawned`); continue; }
    const h = skinnedHeight(a);
    heights.push(`${name} ${h.toFixed(2)}u`);
    if (!(h >= target * 0.6 && h <= target * 1.4)) fail(`${name}: skinned height ${h.toFixed(3)}u, expected ${target}u +-40%`);
  }
  // ...and that no spawned actor's model child is scaled absurdly (GLB units are metres-ish)
  for (const [name, a] of Object.entries(spawned)) {
    for (const c of a.root.children) {
      const sc = Math.max(Math.abs(c.scale.x), Math.abs(c.scale.y), Math.abs(c.scale.z));
      if (!(sc < 20)) fail(`${name}: child '${c.name || c.type}' scale ${sc.toFixed(1)} (>= 20)`);
    }
  }
  summary += `heights ${heights.join(', ')}; `;
  summary += `trees ${s.trees.loaded}/${s.trees.expected}, buildings ${s.buildings.loaded.length}/${s.buildings.expected.length}, `
    + `debris ${s.debris.loaded}/${s.debris.expected}, cars ${s.cars.loaded}/${s.cars.expected}, props ${s.props.loaded.length}/${s.props.expected.length}, `
    + `LOD1 ${s.lod1.loaded.length}/${s.lod1.expected.length}, ped clips ${s.pedestrian.loaded.join('+')} (${trisOf(spawned.Civilian && spawned.Civilian.root)} tris), `
    + `soldier clips ${en.soldier.loaded.join('+')} (${trisOf(spawned.Soldier && spawned.Soldier.root)} tris), mech clips ${en.mech.loaded.length}/${en.mech.expected.length}`;
}


// About to go: below 20 % of its health a building sags a few degrees toward the blow, on its own
// instance matrices, and stands upright again the moment it falls
await step('critical', () => {
  const B = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && b.h >= 3 && b._glbSlots?.length).slice(40, 46);
  if (!B.length) return;
  const m4 = new THREE.Matrix4(), c0 = city.getFallStats().critical;
  const orig = B.map((b) => b._glbSlots.map((sl) => { const m = new THREE.Matrix4(); sl.im.getMatrixAt(sl.idx, m); return m; }));
  for (const b of B) b.damage(b.maxHp * 0.85 * city.toughnessOf(b), new THREE.Vector3(b.group.position.x + b.w, b.h * 0.5, b.group.position.z), world);
  const c1 = city.getFallStats().critical;
  if (c1 - c0 < Math.min(B.length, device === 'desktop' ? 24 : 8) - 1) fail(`critical: ${c1 - c0} of ${B.length} buildings at 15 % are about to go`);
  for (let k = 0; k < 20; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  let tilted = 0, bad = 0;
  B.forEach((b, i) => { if (!b._crit || b._dmg) return; const sl = b._glbSlots[0]; sl.im.getMatrixAt(sl.idx, m4); if (!m4.elements.every(Number.isFinite)) { bad++; return; }
    // (the angle between its up axis now and then)
    const u0 = new THREE.Vector3().setFromMatrixColumn(orig[i][0], 1).normalize(), u1 = new THREE.Vector3().setFromMatrixColumn(m4, 1).normalize();
    const a = Math.acos(Math.min(1, u0.dot(u1))) * 180 / Math.PI; if (a > 0.4 && a < 6) tilted++; else bad++; });
  if (bad) fail(`critical: ${bad} sagging buildings out of range (0.4-6 degrees, finite)`);
  if (!tilted && B.some((b) => b._crit && !b._dmg)) fail('critical: no building sags');
  world.fallTopple = false;
  for (const b of B) b.collapse(world);
  delete world.fallTopple;
  if (city.getFallStats().critical !== c0) fail(`critical: ${city.getFallStats().critical - c0} still about to go after they fell`);
  for (let k = 0; k < 90; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  for (let k = 0; k < 4000 && city.getFallStats().baking; k++) for (const a of res.cityAnimators) a.update(0, world.time);
  summary += `critical ${c1 - c0} (${tilted} sagging); `;
  { // (a building's fall comes from its own stream: the same lot, the same dice; another lot, others)
    const [p, q] = B, a = city.fallDice(p, 6), b2 = city.fallDice(p, 6), c = city.fallDice(q, 6);
    if (a.join() !== b2.join()) fail('critical: a building\'s fall dice differ between two reads');
    if (a.join() === c.join()) fail('critical: two buildings share their fall dice');
    if (!a.every((v) => v >= 0 && v < 1)) fail('critical: fall dice out of [0, 1)');
  }
});

// Collapse follows the damage (docs/destruction-plan.md 2.1): blows high on a tower snap its crown off and
// the rest stands, shorter, for good; blows at the foot from one side bring it down toward that side
await step('crown', () => {
  const towers = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && b.h >= 40 && b._glbSlots?.length && b._glbSlots.filter((sl) => !sl.im.userData.lodFar).length === 1);
  if (towers.length < 2) { summary += 'crown: no towers; '; return; }
  const settle = (s) => { for (let k = 0; k < s * 10; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); } for (let k = 0; k < 4000 && city.getFallStats().baking; k++) for (const a of res.cityAnimators) a.update(0, world.time); };
  const [t, u] = towers;
  for (const b of [t, u]) for (const sl of b._glbSlots) if (!sl.im.userData.lodFar) sl.im.visible = true;
  const h0 = t.h, x = t.group.position.x, z = t.group.position.z;
  t.damage(t.maxHp * 0.36 * city.toughnessOf(t), new THREE.Vector3(x + t.w / 2, h0 * 0.85, z), world);
  const s1 = city.getFallStats();
  if (t.destroyed) fail('crown: the tower fell instead of losing its crown');
  else if (s1.crowns !== 1) fail(`crown: ${s1.crowns} crowns falling after blows high on a ${h0.toFixed(0)} u tower`);
  else {
    const fo = city.fallOf(t);
    if (!(t.h < h0 * 0.85 && t.h > h0 * 0.35)) fail(`crown: the stump is ${t.h.toFixed(1)} u of ${h0.toFixed(1)}`);
    if (!fo || !fo.topple || fo.ax > -0.5) fail(`crown: the crown does not go over away from the blows (${JSON.stringify(fo)})`);
    settle(9);
    if (t.destroyed) fail('crown: the stump fell when its crown landed');
    if (city.getFallStats().crowns) fail('crown: the crown still falling after 9 s');
    const im = t._dmg && t._dmg.meshes[0];
    if (!t._dmg || !t._dmg.keep || !im || Math.abs(im.userData.carve.uCarveMin.at[2].y - t.h) > 0.01) fail('crown: the stump is not drawn carved at its cut');
    // ...and when it falls, its bands stop at the cut
    world.fallTopple = false; t.collapse(world); delete world.fallTopple;
    const tops = scene.children.filter((o) => o.userData.fallBand).map((o) => o.userData.carve.uCarveMax.at[0].y);
    if (tops.length && Math.max(...tops) > t.h + 0.01) fail('crown: the stump\'s bands reach above its cut');
    settle(9);
  }
  // Base kick: blows at its foot from +x: it goes over (or leans) toward +x
  const ux = u.group.position.x, uz = u.group.position.z;
  for (let k = 0; k < 4; k++) u.damage(u.maxHp * 0.3 * city.toughnessOf(u), new THREE.Vector3(ux + u.w / 2, u.h * 0.1, uz), world);
  const fu = city.fallOf(u);
  if (!u.destroyed || !fu) fail('crown: the undercut tower did not fall');
  else if (fu.ax < 0.9) fail(`crown: the undercut tower falls toward ${fu.ax.toFixed(2)}, ${fu.az.toFixed(2)}, not the side it was hit from (+x)`);
  settle(9);
  summary += `crown: ${h0.toFixed(0)} u -> ${t.h.toFixed(0)} u stump; undercut falls toward the blows; `;
});

// Fire spreads (docs/destruction-plan.md 2.4): a building set alight burns down within its time, may set its
// close neighbours going, never more than the cap at once, and none burn once the fire has nothing left
await step('fire', () => {
  const B = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && b.h >= 3 && b._glbSlots?.length);
  const b = B[Math.floor(B.length * 0.6)];
  if (!b) return;
  const d0 = B.filter((q) => q.destroyed).length;
  delete world.noFireSpread;   // (spreading, for this step only: see the top)
  if (!city.igniteBuilding(world, b)) { fail('fire: a building would not catch'); world.noFireSpread = true; return; }
  let most = 0;
  for (let k = 0; k < 400; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); most = Math.max(most, city.getFallStats().burning); }
  if (!b.destroyed) fail(`fire: a building set alight still stands after 40 s (${b.hp.toFixed(0)} of ${b.maxHp} left)`);
  if (most > (device === 'desktop' ? 12 : 4)) fail(`fire: ${most} buildings burning at once (over the cap)`);
  for (let k = 0; k < 900 && city.getFallStats().burning; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  if (city.getFallStats().burning) fail(`fire: ${city.getFallStats().burning} buildings still burning 130 s on`);
  for (let k = 0; k < 200 && city.getFallStats().all; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }   // (the last one's fall)
  for (let k = 0; k < 4000 && city.getFallStats().baking; k++) for (const a of res.cityAnimators) a.update(0, world.time);
  world.noFireSpread = true;
  summary += `fire: burnt down, ${B.filter((q) => q.destroyed).length - d0 - 1} neighbours caught, ${most} at most; `;
});

// Set pieces (docs/destruction-plan.md 3.2): a power plant that comes down goes up a moment later
await step('setpieces', () => {
  const plant = ((res && res.buildings) || []).find((b) => !b.destroyed && /power|plant|thermal|substation|refiner|fuel|gas_station|depot|generator/i.test(String(b.glbUrl || '') + ' ' + String(b.landmarkId || '')));
  if (!plant) { summary += 'set pieces: no plant; '; return; }
  const calls = [];
  world.onSetPiece = (kind, b, x, z, r) => { calls.push(kind); if (![x, z, r].every(Number.isFinite)) fail('setpieces: a blast with no place'); };
  plant.collapse(world);
  for (let k = 0; k < 30; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  if (!calls.includes('plant')) fail(`setpieces: ${plant.glbUrl || plant.landmarkId} came down and did not go up`);
  for (let k = 0; k < 150 && city.getFallStats().mains + city.getFallStats().all; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  if (city.getFallStats().mains) fail(`setpieces: ${city.getFallStats().mains} still waiting 18 s on`);
  delete world.onSetPiece;
  summary += `set pieces: ${calls.join('+')}; `;
});

// Squash: low buildings (houses, shops: under 5 u, most of every city) used to vanish in a
// fireball. Now each is crushed where it stands on its own instance matrices (no meshes added,
// so a stomp can flatten a street) and stays lying flattened; a show its own size is queued.
await step('squash', () => {
  const lowB = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && b.h < 5 && b.h >= 0.4 && b._glbSlots?.length).slice(0, 30);
  if (!lowB.length) { summary += 'squash: no low buildings; '; return; }
  const s0 = city.getFallStats(), m4 = new THREE.Matrix4(), deb0 = world.debris.length;
  const cap0 = scene.children.find((o) => o.userData.ruinCap)?.count || 0;   // (earlier steps' caps: tower stumps)
  const before = lowB.map((b) => b._glbSlots.map((sl) => { const m = new THREE.Matrix4(); sl.im.getMatrixAt(sl.idx, m); return m; }));
  for (const b of lowB) b.collapse(world);
  const s1 = city.getFallStats();
  if (s1.squashing - s0.squashing !== lowB.length) fail(`squash: ${s1.squashing - s0.squashing} squashes from ${lowB.length} low buildings`);
  if (s1.meshes !== s0.meshes) fail('squash: squashed buildings added band meshes');
  for (let k = 0; k < 20; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  const s2 = city.getFallStats();
  if (s2.squashing) fail(`squash: ${s2.squashing} squashes still running after 2 s`);
  // (its dust, smoke and crumbs come and go; nothing of the building's own is added)
  if (scene.children.some((o) => o.userData.fallBand || o.userData.fallDamage)) fail('squash: band or damage meshes in the scene for squashed buildings');
  let flat = 0, gone = 0, bad = 0;
  lowB.forEach((b, i) => b._glbSlots.forEach((sl, j) => {
    sl.im.getMatrixAt(sl.idx, m4);
    if (!m4.elements.every(Number.isFinite)) { bad++; return; }
    const e0 = before[i][j].elements, sy0 = Math.hypot(e0[4], e0[5], e0[6]), sy = Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]);
    if (sy0 < 1e-6) return;
    if (sy < 0.01 * sy0) gone++; else if (sy / sy0 > 0.12 && sy / sy0 < 0.75) flat++; else bad++;
  }));
  if (bad) fail(`squash: ${bad} slots of squashed buildings neither flattened nor finite`);
  if (!flat) fail('squash: no squashed building is left lying flattened');
  if (gone) fail(`squash: ${gone} slots of squashed buildings vanished`);
  { // (each crushed one has sooty rubble lying on what is left of its roof, at its height, finite)
    const caps = scene.children.find((o) => o.userData.ruinCap);
    if (!(caps && caps.count - cap0 >= lowB.length)) fail(`squash: ${caps ? caps.count - cap0 : 0} rubble caps on ${lowB.length} crushed buildings`);
    else { let bad = 0; for (let i = cap0; i < caps.count; i++) { caps.getMatrixAt(i, m4); const e = m4.elements; if (!e.every(Number.isFinite) || e[13] < -0.5 || e[13] > 4.5) bad++; } if (bad) fail(`squash: ${bad} rubble caps out of place`); }
  }
  // Past the cap of squashes at once (an ultimate over a district of houses): the rest are crushed flat in
  // the same frame, not removed
  const cap = device === 'desktop' ? 240 : 70;
  const more = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && b.h < 5 && b._glbSlots?.length).slice(0, cap + 25);
  for (const b of more) b.collapse(world);
  const s3 = city.getFallStats();
  if (more.length > cap && s3.squashing !== cap) fail(`squash: ${s3.squashing} squashes running from ${more.length} at once (cap ${cap})`);
  for (let k = 0; k < 20; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  let lost = 0;
  for (const b of more) for (const sl of b._glbSlots) { sl.im.getMatrixAt(sl.idx, m4); if (Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]) < 1e-3) lost++; }
  if (lost) fail(`squash: ${lost} slots of ${more.length} low buildings crushed at once vanished`);
  summary += `squash ${lowB.length} low buildings (${flat} slots flattened, ${world.debris.length - deb0} crumbs), ${more.length} at once, ${scene.children.find((o) => o.userData.ruinCap)?.count || 0} caps; `;
});

// The ground breaks: a landing in a street and one on a lawn leave a crater, water and decks do not, no sheet is left lying over
// the hole, what stands low goes down with it, and a run begun anew finds it all whole (tools/ground_field_test.mjs has the rules).
const noGL = new Proxy({ capabilities: { isWebGL2: true, maxTextureSize: 8192 }, shadowMap: {}, domElement: makeEl('canvas'), getRenderTarget: () => null, getSize: (v) => v, getClearColor: (c) => c, getClearAlpha: () => 1 }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
if (ground) await step('broken ground', async () => {
  const { KIND } = await imp('groundField.js'), S = ground.surface, F = ground.field, B = S.bounds, cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 2000), n = new Array(11).fill(0);
  for (const k of S.kind) n[k]++;
  for (const [k, least] of [[KIND.ASPHALT, 9000], [KIND.PAVING, 1500], [KIND.GRASS, 1500]]) if (n[k] < least) fail(`ground: only ${n[k]} squares of kind ${k} in ${level}`);
  if (res.isWater && !n[KIND.WATER]) fail('ground: no water in it');
  // (places with room round them: by kind, far apart)
  const at = [], room = (x, z, r) => { let ok = S.clear(x, z) > r; if (ok) res.grid.forEachNear(x, z, r + 60, (b) => { if (!b.destroyed && Math.abs(b.x - x) < b.w / 2 + r && Math.abs(b.z - z) < b.d / 2 + r) ok = false; }); return ok; };
  for (const k of [KIND.ASPHALT, KIND.GRASS, KIND.PAVING, KIND.LOT]) { let got = 0; for (let x = B.minX + 20; x < B.maxX - 20 && got < 5; x += 3) for (let z = B.minZ + 20; z < B.maxZ - 20 && got < 5; z += 3) if (S.at(x, z) === k && !at.some((q) => Math.hypot(q.x - x, q.z - z) < 90) && room(x, z, 6)) { at.push({ x, z, k }); got++; } }
  if (!at.some((q) => q.k === KIND.ASPHALT) || !at.some((q) => q.k === KIND.GRASS)) fail('ground: nowhere to break a street and a lawn');
  const P = S.low ? S.low.pos.map((q) => q.P) : [], was = P.map((p) => p.array.slice()), t0 = performance.now(), clock = world.time;
  for (const q of at) if (!ground.landing([{ x: q.x - 2, z: q.z, yaw: -0.25, L: 6.6, W: 5 }, { x: q.x + 2, z: q.z, yaw: 0.25, L: 6.6, W: 5 }], 1.8)) fail(`ground: kind ${q.k} at ${q.x}, ${q.z} does not give`);
  cam.position.set(at[0].x, 30, at[0].z + 40); cam.lookAt(at[0].x, 0, at[0].z); cam.updateMatrixWorld();
  for (let k = 0; k < 400 && (k < 30 || F.jobs.length || ground.asked.length); k++) { world.time += 0.05; ground.prepare(noGL, cam); ground.view.frame(noGL, cam); }
  const ms = performance.now() - t0, c = ground.view.counts();
  for (const q of at) { const h = Math.min(ground.heightAt(q.x - 2, q.z), ground.heightAt(q.x + 2, q.z)); if (!(h < -0.7)) fail(`ground: a landing on kind ${q.k} at ${q.x}, ${q.z} went ${h.toFixed(2)} deep`); }
  if (!(c.near + (c.mid || 0) > 0 && ground.view.holes.visible)) fail(`ground: nothing of it is drawn ${JSON.stringify(c)}`);
  if (F.count > F.cap || F.d.length * 4 > (Q.isMobile ? 4.1e6 : 24.1e6)) fail(`ground: ${F.count} tiles of ${F.cap}, ${F.d.length * 4} bytes`);
  for (let p = 0, bad = 0; p < F.top && !bad; p++) for (let o = p * 361 * 4, e = o + 361 * 4; o < e; o++) if (!Number.isFinite(F.d[o])) { bad++; fail('ground: a number in the field that is none'); break; }
  // No hole with something of the street still lying over it: every triangle that lies within the hole is of a mesh that the mark cuts, or went down
  const low = new Set(P), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), left = new Map();
  for (const o of scene.children) {
    const m = o.material, u = o.userData; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || Array.isArray(m) || u.groundView || u.vfxPool || u.contactShadow || u.groundDust || u.backdrop || u.outerGround || m.stencilWrite || low.has(o.geometry.attributes.position)) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.min.y + o.position.y > 0.14) continue;
    for (const q of at) for (const dx of [-2, 2]) { if (q.x + dx < b.min.x + o.position.x || q.x + dx > b.max.x + o.position.x || q.z < b.min.z + o.position.z || q.z > b.max.z + o.position.z) continue; ray.set(new THREE.Vector3(q.x + dx, 0.14, q.z), down); ray.far = 0.17; const side = m.side; m.side = THREE.DoubleSide; if (ray.intersectObject(o, false).length) left.set(m.name || o.name || '?', (left.get(m.name || o.name || '?') || 0) + 1); m.side = side; }
  }
  if (left.size) fail(`ground: still lying over a hole: ${[...left].map(([k, v]) => k + ' x' + v).join(', ')}`);
  // (and what nothing can break: water, a pier, a tunnel's roof)
  for (const k of [KIND.WATER, KIND.DECK, KIND.HOLLOW]) { const o = S.kind.findIndex((v, i) => v === k && i % 7 === 0); if (o < 0) continue; const x = S.x0 + o % S.w + 0.5, z = S.z0 + Math.floor(o / S.w) + 0.5; if (ground.crater(x, z, 5, 1.5) || ground.heightAt(x, z)) fail(`ground: kind ${k} at ${x}, ${z} was broken`); }
  let bent = 0; P.forEach((p, i) => { for (let v = 1; v < p.array.length; v += 3) if (p.array[v] !== was[i][v]) bent++; });
  ground.clear(); ground.prepare(noGL, cam); ground.view.frame(noGL, cam); world.time = clock;
  if (F.count || at.some((q) => ground.heightAt(q.x, q.z)) || ground.view.all.some((o) => o.visible)) fail('ground: not whole again for a new run');
  P.forEach((p, i) => { for (let v = 1; v < p.array.length; v += 3) if (p.array[v] !== was[i][v]) { fail('ground: what went down with it does not stand again'); return; } });
  summary += `ground read in ${Math.round(ground.readMs)} ms (${S.sheets.length} sheets, ${P.length ? S.low.size : 0} low corners), ${at.length} craters in ${ms.toFixed(0)} ms, ${bent} corners down with them; `;
});

// Rampage: collapses, car smashes and a traffic refill, then frames of
// traffic, traffic/debris batching and rubble packing as play runs them. A
// throw in that path stalled the game loop mid-run while smoke was green
// (e0af72e); this runs it headless.
await step('rampage', async () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 2000);
  const live = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge).slice(0, 12);
  if (live.length) cam.position.set(live[0].group.position.x, 80, live[0].group.position.z + 120);
  cam.lookAt(cam.position.x, 0, cam.position.z - 120);
  // (the camera of this step is far off: the first few are shown as their near meshes, as a building the kaiju has just hit is)
  for (const b of live.slice(0, 4)) for (const sl of b._glbSlots || []) if (!sl.im.userData.lodFar) sl.im.visible = true;
  world.fallTopple = false;   // (straight down here; the tower below goes over)
  // (wreckage is merged a few milliseconds a frame: frames with the clock stopped until it is done)
  const settleBakes = () => { for (let k = 0; k < 4000 && city.getFallStats().baking; k++) for (const a of res.cityAnimators) a.update(0, world.time); };
  const wreck0 = city.getFallStats().wrecks;   // (the earlier steps' wreckage lies about too)
  for (const b of live) b.collapse(world);
  // The fall: a building of any size comes down over a second or more (in bands of its own
  // model while the budget lasts, else as one sinking mass), then leaves the shared meshes
  // (a low one, under 5 u, is squashed where it stands instead: see the squash step)
  const falling = live.filter((b) => b.h >= 5 && !b.fest && !b.isFence);
  const low = live.filter((b) => b.h < 5 && b.h > 0 && !b.fest && !b.isFence);
  const fall0 = city.getFallStats();
  if (falling.length + low.length && fall0.all !== falling.length + low.length) fail(`rampage: ${fall0.all} falls from ${falling.length} + ${low.length} low collapsed buildings`);
  if (falling.length && live.slice(0, 4).some((b) => falling.includes(b) && b._glbSlots?.length) && !fall0.pieces) fail('rampage: no building fell in bands of its own model');
  if (device === 'desktop' && fall0.pieces && !fall0.blocks) fail('rampage: no band broke into blocks of the building');
  if (fall0.solid > fall0.blocks || fall0.cores < fall0.solid) fail(`rampage: ${fall0.solid} solid blocks (${fall0.cores} boxes) of ${fall0.blocks}`);
  if (fall0.meshes > (device === 'desktop' ? 110 : 14)) fail(`rampage: ${fall0.meshes} band meshes in the scene (over the cap)`);
  if (scene.children.filter((o) => o.userData.fallBand).length !== fall0.meshes) fail('rampage: the band meshes in the scene are not the ones counted');
  const tFall = world.time, m4 = new THREE.Matrix4();
  for (let k = 0; k < 4; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  // (a block landing on a low building squashes it: falls are added, none may have ended)
  if (falling.length && city.getFallStats().all < fall0.all) fail('rampage: a fall ended in its first 0.4 s');
  { // (grit raining from the breaks: one instanced mesh, live shards, finite)
    const g = scene.children.find((o) => o.userData.grit);
    if (falling.length && !(g && g.count > 0)) fail('rampage: no grit from the falls');
    if (g) { let bad = 0; for (let i = 0; i < g.count; i += 7) { g.getMatrixAt(i, m4); if (!m4.elements.every(Number.isFinite)) bad++; } if (bad) fail(`rampage: ${bad} grit shards not finite`); summary += `grit ${g.count}; `; }
  }
  for (const b of falling) if (!b._glbSlots?.length && !b._bodyIM && !(b.group.parent)) fail('rampage: a building with its own meshes left the scene before its fall ended');
  for (let k = 0; k < 86; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
  settleBakes();
  const fall1 = city.getFallStats();
  if (fall1.baking) fail(`rampage: ${fall1.baking} wrecks still being merged 9 s after the collapses`);
  if (fall1.cores) fail(`rampage: ${fall1.cores} block insides left after the falls`);
  // What stays: a few blocks of each building that fell in bands, as merged wreckage of its own model
  if (fall0.blocks && !fall1.wrecks) fail('rampage: no wreckage was left by the buildings that fell in blocks');
  if (fall1.wrecks - wreck0 > fall0.pieces) fail(`rampage: ${fall1.wrecks - wreck0} wrecks from ${fall0.pieces} buildings in bands`);
  if (fall1.wrecks && !(fall1.wreckTris > 0)) fail('rampage: wreckage with no triangles');
  if (fall1.wreckTris > fall1.wrecks * (device === 'desktop' ? 20500 : 4100)) fail(`rampage: ${fall1.wreckTris} triangles of wreckage in ${fall1.wrecks} wrecks`);
  if (fall1.coreSlots !== fall1.wreckCores + fall1.dmgFill) fail(`rampage: ${fall1.coreSlots} inside boxes in use, ${fall1.wreckCores} belong to wreckage`);
  { const wm = scene.children.filter((o) => o.userData.fallWreck); let bad = 0;
    for (const o of wm) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 97) if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)) || p.getY(i) > 60 || p.getY(i) < -12) bad++; }
    if (fall1.wrecks && !wm.length) fail('rampage: the wreckage is not in the scene');
    if (bad) fail(`rampage: ${bad} wreckage vertices out of place`); }
  if (fall1.all || fall1.meshes) fail(`rampage: falls not over after 9 s: ${JSON.stringify(fall1)}`);
  { // (each fallen building's lot has a heap of its floors, risen in full and in place)
    const heap = scene.children.find((o) => o.userData.rubbleHeap);
    const want = falling.filter((b) => !(world.isWater && world.isWater(b.group.position.x, b.group.position.z))).length;
    if (want && !(heap && heap.count >= want)) fail(`rampage: ${heap ? heap.count : 0} rubble heaps for ${want} fallen buildings`);
    if (heap) { let bad = 0; for (let i = 0; i < heap.count; i++) { heap.getMatrixAt(i, m4); const e = m4.elements; if (!e.every(Number.isFinite) || Math.abs(e[5]) < 0.5 || Math.abs(e[5]) > 9) bad++; } if (bad) fail(`rampage: ${bad} rubble heaps not risen or out of shape`); }
    summary += `heaps ${heap ? heap.count : 0}; `;
    // (the street round them coated in their dust; split where the tower landed)
    const dust = scene.children.find((o) => o.userData.groundDust), cracks = world.ground?.cracks?.n || 0;
    if (want && !(dust && dust.count > 0)) fail('rampage: no dust settled round the fallen buildings');
    summary += `dust ${dust ? dust.count : 0}, cracks ${cracks}; `;
  }
  if (scene.children.some((o) => o.userData.fallBand)) fail('rampage: band meshes left in the scene after the falls');
  for (const b of live) if (!low.includes(b)) for (const sl of b._glbSlots || []) { sl.im.getMatrixAt(sl.idx, m4); if (Math.abs(m4.elements[0]) + Math.abs(m4.elements[5]) + Math.abs(m4.elements[10]) > 0.01) { fail('rampage: a fallen building is still drawn in a shared mesh'); break; } }
  summary += `falls ${fall0.all} (${fall0.pieces} in bands, ${fall0.blocks} blocks, ${fall0.solid} solid, ${fall0.meshes} meshes), wrecks ${fall1.wrecks} (${Math.round(fall1.wreckTris)} tris); `;
  { // (the wreckage is charred at its breaks: vertex colours, some dark, none over 1)
    let dark = 0, n = 0, bad = 0;
    for (const o of scene.children.filter((q) => q.userData.fallWreck)) { const c = o.geometry.attributes.color; if (!c || !o.material.vertexColors) { bad++; continue; } for (let i = 0; i < c.count; i += 7) { n++; if (c.getX(i) < 0.5) dark++; if (!(c.getX(i) <= 1.001 && c.getX(i) >= 0)) bad++; } }
    if (bad) fail(`rampage: ${bad} wreckage colours missing or out of range`);
    if (n > 200 && !dark) fail('rampage: no wreckage is charred at its breaks');
  }
  // Damage that shows: a building hit to 55 % then 25 % of its health has a hole, then two, as copies of its
  // own meshes; it is out of the shared meshes meanwhile, and all of that goes when it falls
  {
    let cand = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && b.h >= 8 && b._glbSlots?.length && b._glbSlots.filter((sl) => !sl.im.userData.lodFar).length === 1);
    // (a house the plant's blast set alight in an earlier step burns out first: it has holes of its own)
    for (let k = 0; k < 900 && city.getFallStats().burning; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
    for (let k = 0; k < 200 && city.getFallStats().all; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
    const hurt = [], deb0 = world.debris.length;
    cand = cand.filter((b) => !b.destroyed && !b._dmg);
    for (const b of cand.slice(0, 14)) {
      for (const sl of b._glbSlots) if (!sl.im.userData.lodFar) sl.im.visible = true;
      b.damage(b.maxHp * 0.45 * city.toughnessOf(b), new THREE.Vector3(b.group.position.x + b.w, b.h * 0.5, b.group.position.z), world);
      if (b._dmg) hurt.push(b);
    }
    const d1 = city.getFallStats(), capM = device === 'desktop' ? 40 : 8;
    if (cand.length >= 3 && !d1.damaged) fail('damage: no building shows a hole at 55 % health');
    { // (an opening hole throws its wall out: pieces at the hole, leaving along the wall's normal, all finite)
      const shed = world.debris.slice(deb0); let off = 0;
      for (const m of shed) { const v = m.userData.vel; if (!m.parent || !v || ![m.position.x, m.position.y, m.position.z, v.x, v.y, v.z].every(Number.isFinite) || m.position.y < 0) off++; }
      if (d1.damaged && shed.length < d1.damaged) fail(`damage: ${shed.length} pieces thrown from ${d1.damaged} opening holes`);
      if (off) fail(`damage: ${off} thrown pieces out of place`);
      summary += `shed ${shed.length}; `;
    }
    if (d1.dmgMeshes > capM) fail(`damage: ${d1.dmgMeshes} meshes of damaged buildings (cap ${capM})`);
    if (d1.holes !== d1.damaged) fail(`damage: ${d1.holes} holes on ${d1.damaged} buildings after one blow each`);
    if (scene.children.filter((o) => o.userData.fallDamage).length !== d1.dmgMeshes) fail('damage: the damaged copies in the scene are not the ones counted');
    const m4 = new THREE.Matrix4(), drawn = (b) => b._glbSlots.some((sl) => { sl.im.getMatrixAt(sl.idx, m4); return Math.abs(m4.elements[0]) + Math.abs(m4.elements[5]) + Math.abs(m4.elements[10]) > 0.01; });
    for (const b of hurt) {
      // (still damaged: out of the shared meshes; made whole again to give room: back in them)
      if (b._dmg && drawn(b)) fail('damage: a damaged building is still drawn in the shared meshes');
      if (!b._dmg && !drawn(b)) fail('damage: a building made whole again is not back in the shared meshes');
    }
    const still = hurt.filter((b) => b._dmg);
    if (still.length) {
      const b = still[still.length - 1];
      b.damage(b.maxHp * 0.3 * city.toughnessOf(b), null, world);
      if (!b.destroyed && b._dmg && b._dmg.holes.length !== 2) fail(`damage: ${b._dmg.holes.length} holes at 25 % health (2 expected)`);
      for (let k = 0; k < 30; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
      world.fallTopple = false;
      for (const q of still) q.collapse(world);
      delete world.fallTopple;
      const d2 = city.getFallStats();
      if (d2.damaged || d2.dmgMeshes || d2.dmgFill || scene.children.some((o) => o.userData.fallDamage)) fail(`damage: damaged copies left after the buildings fell: ${JSON.stringify(d2)}`);
      for (let k = 0; k < 90; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); }
      settleBakes();
      const d3 = city.getFallStats();
      if (d3.all || d3.meshes || d3.baking) fail(`damage: the damaged buildings' falls not over after 9 s: ${JSON.stringify(d3)}`);
    }
    summary += `damage ${d1.damaged} buildings (${d1.dmgMeshes} meshes, ${d1.dmgFill} floor boxes, ${d1.fires} fires); `;
  }
  // A tower (36 u and up) goes in more, shorter bands on desktop, each breaking into four blocks or more
  const tower = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && b.h >= 36 && b._glbSlots?.length && b._glbSlots.filter((sl) => !sl.im.userData.lodFar).length === 1).sort((p, q) => (q.h >= Math.max(q.w, q.d) * 1.8) - (p.h >= Math.max(p.w, p.d) * 1.8) || q.h - p.h)[0];
  if (tower) {
    for (const sl of tower._glbSlots) if (!sl.im.userData.lodFar) sl.im.visible = true;
    const slender = tower.h >= Math.max(tower.w, tower.d) * 1.8;
    let crush = null;
    world.fallTopple = true;
    world.onTowerCrush = (b, pts, r, amount) => { crush = { b, pts, r, amount }; };
    tower.collapse(world);
    delete world.fallTopple;
    const tw0 = city.getFallStats();
    if (slender && tw0.bands >= 3 && tw0.toppling !== 1) fail('rampage: the slender tower did not go over');
    if (device === 'desktop' && tw0.bands < 5) fail(`rampage: a ${tower.h.toFixed(0)} u tower fell in ${tw0.bands} bands (5 or more expected)`);
    let most = 0, solid = 0;
    for (let k = 0; k < 90; k++) { world.time += 0.1; for (const a of res.cityAnimators) a.update(0.1, world.time); const st = city.getFallStats(); most = Math.max(most, st.blocks); solid = Math.max(solid, st.solid); }
    if (device === 'desktop' && most < tw0.bands * 2) fail(`rampage: the tower's ${tw0.bands} bands made only ${most} blocks`);
    settleBakes();
    const tw1 = city.getFallStats();
    if (tw1.baking) fail('rampage: the tower wreck is still being merged');
    if (tw1.all || tw1.meshes || scene.children.some((o) => o.userData.fallBand)) fail(`rampage: the tower's fall not over after 9 s: ${JSON.stringify(tw1)}`);
    if (tw0.toppling) {
      if (!crush || crush.b !== tower || crush.pts.length < 2 || !(crush.r > 0 && crush.amount > 0)) fail('rampage: the toppled tower did not report what it fell on');
      else {
        const far = crush.pts[crush.pts.length - 1], dist = Math.hypot(far.x - tower.group.position.x, far.z - tower.group.position.z);
        if (!(dist > tower.h * 0.5 && dist < tower.h * 1.2)) fail(`rampage: the toppled ${tower.h.toFixed(0)} u tower landed ${dist.toFixed(0)} u away`);
      }
    }
    delete world.onTowerCrush;
    if (solid > most) fail(`rampage: ${solid} solid blocks of the tower's ${most}`);
    if (tw1.cores) fail('rampage: block insides left after the tower');
    { // (a tower's foot may stand as wreckage where it stood; a model can be taller than its lot's height, so no height test here)
      const tx = tower.group.position.x, tz = tower.group.position.z;
      const near = scene.children.filter((o) => o.userData.fallWreck).filter((o) => { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; return bb.min.x < tx + 1 && bb.max.x > tx - 1 && bb.min.z < tz + 1 && bb.max.z > tz - 1 && bb.min.y < 1; });
      summary += `stump ${near.length ? 'yes' : 'no'}; `;
    }
    if (most && !tw1.wrecks) fail('rampage: the tower left no wreckage');
    summary += `tower ${tower.h.toFixed(0)} u: ${tw0.bands} bands, ${most} blocks (${solid} solid)${tw0.toppling ? ', toppled' : ''}; `;
  }
  // Structure (src/structure.js, the structure section of city.js): a building breaks where it is hit, and falls as
  // what is left of its structure decides; its pieces are rigid bodies (src/chunkPhysics.js)
  try {
    const { loadChunkPhysics } = await import('../src/chunkPhysics.js');
    const engine = await loadChunkPhysics();
    // (a clock that stands still: what breaks in the frame of a blow, and what waits for the next, must not hang on how fast this machine is. 'No time', below, has a clock of its own)
    const still = performance.now(); performance.now = () => still;
    const runFor = (s) => { for (let k = 0; k < s * 20; k++) { world.time += 0.05; for (const a of res.cityAnimators) a.update(0.05, world.time); } };
    const finite = () => { let bad = 0; scene.traverse((o) => { if (o.userData.structId && !o.matrix.elements.every(Number.isFinite)) bad++; }); return bad; };
    world.noStructure = false;
    const ok = (b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && !b._wound && !b._crownCut && !b._dmg && !b._st && b.h >= 14 && b._glbSlots?.length && b._glbSlots.filter((sl) => !sl.im.userData.lodFar).length <= 3;
    const pool = ((res && res.buildings) || []).filter(ok).sort((p, q) => q.h - p.h);
    const show = (b) => { for (const sl of b._glbSlots) if (!sl.im.userData.lodFar) sl.im.visible = true; };
    { // (which buildings can have a structure, and why the others cannot)
      const why = { ok: 0, low: 0, bridge: 0, ownMesh: 0, body: 0, manyMeshes: 0, other: 0 }, own = [];
      for (const b of (res && res.buildings) || []) {
        if (b.destroyed || b.fest || b.isFence) continue;
        const near = (b._glbSlots || []).filter((sl) => !sl.im.userData.lodFar).length;
        if (b.isBridge) why.bridge++;
        else if (!(b.h >= 5)) why.low++;
        else if (!near && b.customMesh && b.customMesh.isObject3D && b.customMesh.parent) { why.ownMesh++; let m = 0, t = 0; b.customMesh.traverse((o) => { if (o.isMesh) { m++; t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); own.push(`${b.landmarkId || b.name || b.id || '?'}:${b.h.toFixed(0)}u/${m}m/${Math.round(t)}t`); }
        else if (!near) why.body++;
        else if (near > 6) why.manyMeshes++;
        else if (b._wound || b._crownCut) why.other++;
        else why.ok++;
      }
      summary += `structure coverage ${JSON.stringify(why)}${own.length ? ' own: ' + own.slice(0, 14).join(' ') : ''}; `;
    }
    if (pool.length >= 4) {
      const s0 = city.getStructStats();
      if (s0.structs || s0.pieces) fail(`structure: ${JSON.stringify(s0)} before any was made`);
      // A blow high up: a bite out of the top, and it stands
      const a = pool[Math.min(pool.length - 1, 3)];
      show(a);
      const h0 = a.h, hp0 = a.hp;
      a.damage(a.maxHp * 0.3 * city.toughnessOf(a), new THREE.Vector3(a.x + a.w / 2, a.h * 0.92, a.z), world, { r: 4 });
      // (a big one nobody was near is worked out over the next frames, the blow waiting for it: under a second)
      for (let k = 0; k < 18 && !city.structOf(a); k++) runFor(0.05);
      const sa = city.structOf(a);
      if (!sa) fail('structure: a tower that was hit has no structure');
      else {
        if (!(sa.standing < 1)) fail('structure: the blow crushed nothing');
        if (a.destroyed) fail('structure: one blow at the top brought it down');
        if (!(a.hp < hp0)) fail('structure: the blow took no health');
        if (!scene.children.some((o) => o.userData.structId === 1 && o.userData.carve && o.userData.carve.uCarveMode.value === 4)) fail('structure: the building is not drawn through its mask');
        // (its insides: rooms at every storey on desktop, within their triangles; phones have none)
        const inn = sa.st.inner;
        if (device === 'desktop' ? !(inn && inn.rooms > 0 && inn.tris <= 130000 * 1.1 && inn.g.attributes.uv) : !!inn) fail(`structure: insides ${inn ? `${inn.rooms} rooms, ${inn.tris} triangles` : 'none'} on ${device}`);
        if (inn) summary += `${inn.rooms} rooms (${inn.tris} tris, ${inn.perRoom} quads of furniture a floor at most); `;
        // (what the kaiju walks into: the wall at its foot is there, the air beside it is not)
        const st = sa.st, foot = st.touch(st.x + (st.W / 2 + 1) * st.c, st.z - (st.W / 2 + 1) * st.s, 3);
        if (!foot || !(foot.d2 < 9)) fail('structure: nothing to touch at the foot of a standing tower');
        if (st.touch(st.x + (st.W / 2 + 40) * st.c, st.z - (st.W / 2 + 40) * st.s, 3)) fail('structure: a touch 40 u from the tower');
        runFor(4);
        if (a.destroyed) fail('structure: it came down seconds after a blow at the top');
        if (finite()) fail('structure: a piece with a matrix that is not finite');
        summary += `structure ${sa.nx}x${sa.ny}x${sa.nz} (${sa.cells} cells, ${sa.type}): top blow leaves ${(city.structOf(a).standing * 100).toFixed(0)} % standing, ${h0.toFixed(0)} -> ${a.h.toFixed(0)} u; `;
      }
      // Blows at the foot, from one side: it comes down for less than its health, and its pieces land and lie still
      const u = pool[0];
      show(u);
      // (how it came down, and what its pieces met in the air, are the game's to reward: the hooks are called)
      const styles = [];
      let flown = 0;
      world.onStructStyle = (kind) => { styles.push(kind); };
      world.onChunkFly = (b, x, y, z, r, speed, mass) => { if (b && Number.isFinite(x + y + z + r + speed + mass)) flown++; else flown = -1e9; };
      let blows = 0, spent = 0, goes = false, framed = false;
      const per = u.maxHp * 0.07;
      for (; blows < 40 && !u.destroyed; blows++) {
        u.damage(per * city.toughnessOf(u), new THREE.Vector3(u.x - u.w / 2, 2 + (blows % 2) * 3, u.z + ((blows % 5) - 2) * u.d * 0.2), world, { r: 5 });
        // (its health gone, a tower with a steel frame leans over and goes in the next seconds: what lands on it meanwhile is not what it cost)
        if (!goes) spent += per;
        goes = goes || u.destroyed || !!u._felled;
        framed = framed || city.getStructStats().steel > 0;
        runFor(0.1);
      }
      if (device === 'desktop' ? !framed && u.h >= 17 : framed) fail(`structure: a tower ${framed ? 'has' : 'has no'} steel frame on ${device}`);
      if (city.structOf(u)?.st.steel) fail('structure: the tower is down and its steel frame still stands');
      if (!u.destroyed) fail(`structure: ${blows} blows at its foot did not bring the tower down`);
      const su = city.structOf(u), mid = city.getStructStats();
      if (su && !su.down) fail('structure: the tower is destroyed but its structure is not down');
      // (no foot when the draws for wrecks are spent, as city.js _stFoot has it: New York on LOW, 640, stands at 620 to 664 here; 3 of 24 counted runs, v1.42.0 and this one alike)
      if (su && su.levels === 0 && !su.st.foot && mid.meshes < 640) fail('structure: nothing left standing and no foot of its walls either');
      if (!(spent < u.maxHp * 1.1)) fail(`structure: undermining cost ${(spent / u.maxHp * 100).toFixed(0)} % of its health (less than all of it expected)`);
      let most = mid.pieces;
      for (let k = 0; k < 40; k++) { runFor(0.5); most = Math.max(most, city.getStructStats().pieces); if (finite()) { fail('structure: a falling piece with a matrix that is not finite'); break; } }
      const end = city.getStructStats();
      if (!most) fail('structure: the tower came down without a single piece');
      if (end.engine !== (device === 'desktop' ? 'rapier' : 'simple')) fail(`structure: the pieces fell by '${end.engine}' on ${device}`);
      // (a fifth of them: counted 29 times in New York on LOW, 6 to 26 of some 145 still moved, v1.42.0 and its successor alike; the tower goes
      // on crumbling for that long, so a part of them has only just broken off)
      if (end.moving > Math.max(4, end.pieces * 0.2)) fail(`structure: ${end.moving} of ${end.pieces} pieces still moving 20 s on: ${JSON.stringify(city.getStructMoving(world.time).slice(0, 6))}`);
      if (device === 'desktop' && !(flown > 0)) fail(`structure: the tower's pieces were never reported in the air (${flown})`);
      // A piece of it, picked up: it follows the handle it is given, and is a body again when the handle is let go
      const pc = city.nearestPiece(u.x, u.z, 400);
      if (pc) {
        const root = pc.take(), s0 = city.getStructStats();
        if (!root || s0.held !== 1) fail(`structure: a piece taken in hand is not held (${s0.held})`);
        else {
          scene.add(root);
          runFor(0.1);
          // (where every piece is drawn now; then the handle goes up 25 u, and the piece on it must have gone up with it)
          const y0 = new Map();
          for (const o of scene.children) if (o.userData.structId > 1) y0.set(o, o.matrix.elements[13]);
          root.position.y += 25;
          runFor(0.2);
          const lifted = scene.children.some((o) => y0.has(o) && Math.abs(o.matrix.elements[13] - y0.get(o) - 25) < 0.5);
          if (!lifted) fail('structure: the piece in hand did not follow its handle');
          if (city.nearestPiece(root.position.x, root.position.z, 2) && city.getStructStats().held !== 1) fail('structure: the held piece was let go while its handle was in the scene');
          scene.remove(root);
          runFor(3);
          if (city.getStructStats().held) fail('structure: a piece is still held after its handle left the scene');
          if (finite()) fail('structure: a thrown piece with a matrix that is not finite');
        }
      } else if (device === 'desktop' && end.resting > 4) fail('structure: no piece of the fallen tower can be picked up');
      delete world.onStructStyle; delete world.onChunkFly;
      summary += `styles [${[...new Set(styles)].join(' ')}], ${flown} flying pieces reported${pc ? ', a piece picked up and let go' : ''}; `;
      summary += `undermined ${u.h.toFixed(0)} u tower down after ${blows} blows (${(spent / u.maxHp * 100).toFixed(0)} % of its health), ${most} pieces at most, ${end.resting} lying (${end.engine}${engine ? '' : ', engine not loaded'}); `;
      // A low building: a blow kicks it apart (pieces, the foot of its walls left); a foot coming down on one crushes it as ever
      const lows = ((res && res.buildings) || []).filter((b) => !b.destroyed && !b.isBridge && !b.fest && !b.isFence && !b._st && !b.landmarkId && b.h >= 2.8 && b.h < 4.8 && b._glbSlots?.length && b._glbSlots.filter((sl) => !sl.im.userData.lodFar).length <= 3);
      if (lows.length >= 2) {
        const k = lows[0], q = lows[1];
        show(k); show(q);
        const p0 = city.getStructStats().pieces;
        k.damage(k.maxHp * 3 * city.toughnessOf(k), new THREE.Vector3(k.x + k.w / 2, k.h * 0.5, k.z), world, { r: 3 });
        const sk = city.structOf(k);
        if (!k.destroyed) fail('structure: a blow of three times its health left a low building standing');
        // (on a phone the four structures there may be can all be busy: then it is crushed, as past any budget)
        if (device === 'desktop' && (!sk || !sk.st.low)) fail('structure: a low building felled by a blow was not kicked apart');
        // (on a phone the few pieces there may be are lying about from the tower above: then it goes to dust and rubble)
        else if (device === 'desktop' && city.getStructStats().pieces <= p0) fail('structure: a low building kicked apart made no pieces');
        // (the foot is drawn if there are draws left for it)
        else if (device === 'desktop' && !sk.st.foot && city.getStructStats().meshes < 340) fail('structure: a low building kicked apart left no foot of its walls');
        q.damage(Infinity, new THREE.Vector3(q.x, q.h, q.z), world);
        if (!q.destroyed || q._st) fail('structure: a low building under a foot was not simply crushed');
        runFor(6);
        if (finite()) fail('structure: a piece of a low building with a matrix that is not finite');
        summary += `low ${k.h.toFixed(1)} u building kicked apart (${sk ? sk.nx + 'x' + sk.ny + 'x' + sk.nz : '?'}), another crushed; `;
      }
      // A bridge, where the city has them as buildings: its pieces go into the water
      const bridge = ((res && res.buildings) || []).find((b) => !b.destroyed && b.isBridge && !b._st && b._glbSlots?.length);
      if (bridge) {
        show(bridge);
        for (let k = 0; k < 30 && !bridge.destroyed; k++) bridge.damage(bridge.maxHp * 0.2 * city.toughnessOf(bridge), new THREE.Vector3(bridge.x, Math.max(0.5, bridge.h * 0.5), bridge.z), world, { r: 4 });
        const sb = city.structOf(bridge);
        if (!bridge.destroyed) fail('structure: 30 blows left a bridge standing');
        if (sb && sb.st.inner) fail('structure: a bridge with rooms in it');
        runFor(6);
        if (finite()) fail('structure: a piece of a bridge with a matrix that is not finite');
        summary += `bridge ${sb ? 'broken up (' + sb.nx + 'x' + sb.ny + 'x' + sb.nz + ')' : 'down the old way'}; `;
      }
      // A machine that has no time: every look at the clock finds the frame's milliseconds for breaking things used up, or lets the
      // next step of a plan be the last. The same rules, only later: what is owed is paid, what is held over is dealt, and what is drawn is what there is
      const slow = pool.filter((b) => ok(b) && b.h < 60).slice(0, 2);
      if (device === 'desktop' && slow.length === 2) {
        const [p, q] = slow; show(p); show(q);
        const clock = performance.now;
        let t = clock(), jump = 0;
        performance.now = () => (t += jump);
        try {
          const tick = (dt = 1 / 60) => { world.time += dt; for (const an of res.cityAnimators) an.update(dt, world.time); };
          const blow = (b, share, y) => b.damage(b.maxHp * share * city.toughnessOf(b), new THREE.Vector3(b.x + b.w / 2, b.h * y, b.z), world, { r: 5 });
          // One plan in one go, the other in steps over many frames: the same cells, rooms and lists of triangles
          const sum = (a) => { let h = a.length; for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + a[i]) | 0; return h; };
          const plan = () => { const st = city.structOf(p).st; return JSON.stringify([st.nx, st.ny, st.nz, st.K, st.W, st.D, st.x, st.z, sum(st.S.solid), sum(st.S.owner), sum(st.fill), st.rooms && sum(st.rooms), st.space && sum(st.space.clip), (st.buckets || []).map((m) => [m.nT, sum(m.big), m.cells.map((c) => (c ? sum(c) : 0))])]); };
          const hp = p.hp;
          blow(p, 0.12, 0.5);
          const once = city.structOf(p) && plan();
          for (let k = 0; k < 12; k++) tick();
          const hp1 = p.hp;
          if (!once) fail('structure: with time for all of it, a blow made no structure in its own frame');
          else {
            city.structOf(p).st.drop(); p.hp = hp; jump = 1.5;
            let n = 0;
            for (blow(p, 0.12, 0.5); n < 900 && !city.structOf(p); n++) { tick(1 / 240); if (n % 200 === 199) blow(p, 0.12, 0.5); }
            if (!city.structOf(p)) fail(`structure: a plan made in steps is not done after ${n} frames`);
            else { jump = 0; for (let k = 0; k < 12; k++) tick(); const off = (hp1 - p.hp) / p.maxHp; if (n < 199 && Math.abs(off) > 0.05) fail(`structure: a blow that waited took ${(off * 100).toFixed(1)} % more of its health than the same blow at once`); if (n < 5) fail(`structure: a plan meant to be made in steps took ${n} frames`); if (plan() !== once) fail('structure: a plan made in steps is not the plan made in one go'); if (city.structOf(p).st.joltT === undefined) fail('structure: a tower does not rock from a blow that waited for its plan'); }
          }
          // A tower down while there is never any time
          let fell = 0, late = 0, wrong = '', threw = false;
          const since = new Map(), held = new Set(), was = new Map(), look = () => {
            let n = 0, wait = 0, due = 0; const mine = new Set();
            for (const [r, o] of was) if (!r.hitWait && !r.dead && r.fade < 0 && r.hits === o) wrong = 'a blow of a piece held over and never dealt';
            was.clear();
            for (const b of res.buildings) if (b._st) {
              const st = b._st; let bare = 0;
              for (const im of [...st.meshes, ...(st.foot || [])]) { n++; mine.add(im); }
              for (const r of st.chunks.values()) {
                for (const im of r.meshes) { n++; mine.add(im); }
                if (!r.meshes.length && r.fade < 0 && (st.F.chunks.get(r.id) || []).some((f) => st.tex.image.data[f * 4] === r.id)) wrong = `a piece of ${r.mass.toFixed(1)} cells that nothing draws`;
                if (r.meshes.length > st.near.length + 1) wrong = `a piece drawn with ${r.meshes.length} meshes`;
                if (r.owed) { bare++; wait++; due += r.owed - (r.worn || 0); if (st.rev === st.S.rev + st.F.rev) wrong = 'a piece cut out of the mask that has no meshes yet'; if (!since.has(r)) since.set(r, world.time); late = Math.max(late, world.time - since.get(r)); }
                if (r.hitWait) { wait++; was.set(r, r.hits); held.add(r.hitWait); if (world.time - r.hitWait.t > 0.15) wrong = 'a blow of a piece held over for more than 0.15 s'; }
              }
              if ((st.owed || 0) !== bare) wrong = `${st.owed} pieces owed by the count, ${bare} there are`;
            }
            if (mine.size !== n) wrong = 'a mesh drawn for two pieces';
            const all = city.getStructStats(); if (all.meshes !== n) wrong = `${all.meshes} meshes by the count, ${n} there are`; if (all.owed !== due) wrong = `${all.owed} meshes owed by the count, ${due} there are`;
            for (const o of scene.children) if (o.userData.stShared && !mine.has(o)) wrong = 'a mesh in the scene that no piece has';
            return wait;
          };
          world.onBuildingFell = (b) => { if (b === q) fell++; };
          jump = 20;
          for (let k = 0; k < 900 && !wrong && (!q.destroyed || k < 300); k++) { if (k % 6 === 0 && !q.destroyed) blow(q, 0.3, 0.12); tick(); look(); }
          // (and one made whole again while pieces of it are still waiting takes its debts with it)
          if (!wrong && city.structOf(p) && !p.destroyed) { p.hp = p.maxHp; blow(p, 0.3, 0.6); if (![...city.structOf(p).st.chunks.values()].some((c) => c.owed)) wrong = 'a blow made its pieces at once'; else { look(); if (!wrong) { city.structOf(p).st.drop(); look(); } } }
          // (one thrown: down again in a frame with no time left it is there at once; and a clock that passes the marks in the middle of things)
          if (!wrong) {
            // (they may all be in the air yet, or too large to lift)
            let np = null;
            for (let k = 0; k < 300 && !np && !wrong; k++) { np = city.nearestPiece(q.x, q.z, 120); if (!np) { tick(); look(); } }
            const root = np && np.take();
            threw = !!root;
            if (root) {
              scene.add(root); tick();
              const z = pool.filter((b) => ok(b) && b.h < 60 && !slow.includes(b))[3];
              if (z) { show(z); for (let k = 0; k < 90 && !wrong; k++) { if (k % 6 === 0 && !z.destroyed) blow(z, 0.5, 0.12); if (k === 60 || (k > 12 && root.parent && city.getStructStats().owed > 30)) scene.remove(root); tick(); look(); } }
              if (root.parent) scene.remove(root);
            }
          }
          for (const [n, b] of pool.filter((o) => ok(o) && o.h < 60 && !slow.includes(o)).slice(0, 6).entries()) { show(b); jump = [3, 0.35, 1.7][n % 3]; for (let k = 0; k < 150 && !wrong; k++) { if (k % 6 === 0 && !b.destroyed) blow(b, 0.4, 0.12); tick(); look(); } }
          jump = 0;
          const waited = `${since.size} pieces and ${held.size} blows`, some = since.size && held.size;
          for (let k = 0; k < 240 && !wrong; k++) { tick(); if (look() && k > 5) wrong = 'still waiting when there is time again'; }
          delete world.onBuildingFell;
          if (wrong) fail(`structure: with no time left in a frame: ${wrong}`);
          else if (!q.destroyed || fell !== 1) fail(`structure: with no time left in a frame a tower was ${q.destroyed ? '' : 'not '}destroyed and fell ${fell} times`);
          else if (!some) fail(`structure: the clock of this check holds nothing over any more (${waited})`);
          if (late > 0.5) fail(`structure: a piece went ${late.toFixed(2)} s without its meshes`);
          if (finite()) fail('structure: a piece made late with a matrix that is not finite');
          summary += `no time: ${waited} waited, a piece ${late.toFixed(2)} s at most${threw ? ', one thrown' : ''}; `;
        } finally { performance.now = clock; }
      }
      // A burst: more collapses in a frame than there may be structures; the rest take the old fall, and the caps hold
      const burst = ((res && res.buildings) || []).filter(ok).slice(0, 60);
      for (const b of burst) show(b);
      for (const b of burst) b.collapse(world);
      let worst = city.getStructStats();
      for (let k = 0; k < 30; k++) { runFor(0.5); const s = city.getStructStats(); if (s.chunks > worst.chunks) worst = s; }
      const capS = device !== 'desktop' ? 5 : tier === 'low' ? 68 : 158, capC = device !== 'desktop' ? 10 : tier === 'low' ? 150 : 220, capM = device !== 'desktop' ? 16 : tier === 'low' ? 640 : 1120;
      if (worst.structs > capS || worst.chunks > capC || worst.meshes > capM + 24) fail(`structure: caps broken in a burst: ${JSON.stringify(worst)}`);
      if (burst.some((b) => !b.destroyed)) fail('structure: a building of the burst still stands');
      if (finite()) fail('structure: a piece of the burst with a matrix that is not finite');
      summary += `burst of ${burst.length}: ${worst.structs} structures, ${worst.chunks} pieces at most; `;
    } else summary += 'structure: no towers to try; ';
    const kept = res.buildings.filter((b) => b.destroyed && b._stPlan).length;
    if (kept) fail(`structure: ${kept} buildings that are gone still have the plan of a structure`);
  } finally { delete performance.now; world.noStructure = true; }
  world.time = tFall;
  for (const c of traffic.cars.slice(0, 4)) c.explode(world);
  traffic.cars.push(...sameDice(() => city.spawnCars(scene, 2, 380, 40)));
  const far = new THREE.Vector3(1e4, 0, 1e4);
  for (let f = 0; f < 30; f++) {
    for (const c of traffic.cars) c.update(1 / 60, world, far, 380, 40);
    carBatch.batchMovers([[traffic.cars, (c) => c.root], [world.debris, (d) => d]], scene, cam);
    city.cullRubble(cam);
  }
  if (live.length && !world.debris.length) fail('rampage: 12 collapses spawned no flying debris');
  summary += `rampage ${live.length} collapses, ${world.debris.length} debris; `;
  // Kaiju powers: every kaiju's moves build, run to their end on the sim clock with finite
  // instance data, leave an aftermath after the ultimate, and hand the pooled lights back dark
  {
    try {
      const sp = (res && res.spawn) || { x: 0, z: 0 }, pos = new THREE.Vector3(sp.x, 0.3, sp.z), dir = new THREE.Vector3(0.3, 0, 1).normalize();
      const lights = []; scene.traverse((o) => { if (o.isPointLight) lights.push(o); });
      let n = 0, lit = 0;
      for (const key of Object.keys(MONSTERS)) {
        const v = MONSTERS[key].variant;
        if (KP.KAIJU_POWERS[v]) {
          for (const mv of ['beam', 'impact', 'roar', 'charge', 'ult']) {
            if (!KP.spawnKaijuPower(world, { variant: v }, mv, pos, { direction: dir, extent: mv === 'ult' ? KP.KAIJU_POWERS[v].ult : mv === 'beam' ? 150 : 30 })) fail(`powers: ${v} ${mv} did not spawn`);
          }
        } else if (!KP.spawnPowerAftermath(world, v, pos, 130) || !KP.spawnPowerAccent(world, v, 'impact', pos, 16) || !KP.spawnPowerAccent(world, v, 'roar', pos, 80)) fail(`powers: ${v} has no aftermath or accents`);
        let after = false, bad = 0;
        for (let k = 0; k < 360 && KP.liveKaijuPowers().length; k++) {
          KP.updateKaijuPowers(0.05);
          if (k === 4) lit += lights.filter((l) => l.intensity > 0).length;
          for (const fx of KP.liveKaijuPowers()) {
            if (/_after$/.test(fx.mesh.name)) after = true;
            if (k % 12 === 0) fx.mesh.traverse((o) => { if (!o.isMesh) return; for (const a of [o.instanceMatrix, ...Object.values(o.geometry.attributes)]) if (a && a.array && a.array.length < 60000) for (let q = 0; q < a.array.length; q += 5) if (!Number.isFinite(a.array[q])) { bad++; break; } });
          }
        }
        if (!after) fail(`powers: ${v} ultimate left no aftermath`);
        if (bad) fail(`powers: ${v} wrote ${bad} non-finite instance buffers`);
        if (KP.liveKaijuPowers().length) fail(`powers: ${v} still has ${KP.liveKaijuPowers().length} effects live after 18 s`);
        const on = lights.filter((l) => l.intensity > 0).length;
        if (on) fail(`powers: ${v} left ${on} pooled lights on`);
        n++;
      }
      if (lights.length && !lit) fail('powers: no power lit a pooled light');
      KP.resetKaijuPowers();
      summary += `powers ${n} kaiju; `;
    } catch (e) { fail(`kaiju powers threw: ${(e && e.stack) || e}`); }
  }
});

const label = `[${device} ${tier} ${level}${modeArg ? ' ' + modeArg : ''}]`;
finished = true;
if (failures.length) {
  log(`${label} FAIL (${failures.length}), ${fetched.size} files fetched; ${summary}`);
  for (const f of failures) log('  - ' + f.split('\n').slice(0, 4).join('\n    '));
  process.exit(1);
}
if (process.env.SMOKE_BREAKDOWN === 'bytes') {   // where the download goes, by folder
  const by = new Map();
  for (const u of fetched) { let n = 0; try { n = fs.statSync(repoFile(u)).size; } catch {} const k = String(u).replace(/^.*\/assets\//, '').split('/').slice(0, -1).join('/'); const e = by.get(k) || [0, 0]; e[0] += n; e[1]++; by.set(k, e); }
  for (const [k, [n, c]] of [...by].sort((x, y) => y[1][0] - x[1][0]).slice(0, 14)) log(`BYTES ${(n / 1e6).toFixed(1).padStart(6)} MB ${String(c).padStart(5)} files  ${k}`);
}
log(`${label} ok: ${fetched.size} files fetched (${(fetchedBytes / 1e6).toFixed(1)} MB), no warnings; ${summary}`);
process.exit(0);
