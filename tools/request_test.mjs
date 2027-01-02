// How many files one START of each city asks the server for, with nothing stored: the published site's host refuses an address that asks
// for some four thousand in a short while, so this number is watched. Read off the game's own loaders against a made-up server; models are
// not read (an empty mesh in their place), which keeps it small.
//   node --test tools/request_test.mjs                              the budgets below
//   node tools/request_test.mjs --count <desktop|iphone> <high|med|low> <city>   one city. LIST=<file>: the names; VERBOSE=1: step by step;
//     STATUS=429 FROMSEC=2 TOSEC=24: refused between these seconds; SPEED=1: at the real pace (waits run ten times as fast otherwise)
// When a city honestly needs more files, raise its number here, and say why in the commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = fileURLToPath(import.meta.url), REPO = path.resolve(path.dirname(SELF), '..');
const BUDGET = { // (1 January 2027, and a twentieth more)
  desktop: { chicago: 965, tokyo: 368, nyc: 2026, sf: 1440, dc: 781, seattle: 297 },
  iphone: { chicago: 333, tokyo: 367, nyc: 347, sf: 319, dc: 150, seattle: 258 },
};
const MODES = ['--count', '--again'];
if (MODES.includes(process.argv[2])) { await count(...process.argv.slice(2)).catch((e) => fs.writeSync(1, `! ${e && e.stack}\n`)); process.exit(0); }

async function count(mode, device, tier, level) {
  const noop = () => {}, env = process.env, SPEED = +env.SPEED || 10, later = globalThis.setTimeout;
  for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = noop;
  globalThis.setTimeout = (f, ms, ...a) => later(f, (ms || 0) / SPEED, ...a);
  const oops = env.VERBOSE ? (e) => fs.writeSync(1, `! ${e && e.stack}\n`) : noop; process.on('uncaughtException', oops); process.on('unhandledRejection', oops);
  const real = performance.now.bind(performance), t0 = real(), secs = () => (real() - t0) * SPEED / 1000;
  performance.now = () => t0 + (real() - t0) * SPEED;
  const phone = device !== 'desktop', bare = (u) => String(u).replace(/^\.\//, '').replace(/[?#].*$/, ''), file = (u) => path.join(REPO, decodeURIComponent(bare(u)));
  const asks = [], note = (u) => { if (!/^(blob|data):/.test(u)) asks.push(bare(u)); };
  let refused = 0, lose = () => false;
  globalThis.fetch = async (u) => {
    if (/^(blob|data):/.test(u)) return new Response(new Uint8Array(4));
    note(u); await new Promise((r) => later(r, 40 / SPEED));
    if (env.STATUS && secs() >= +env.FROMSEC && secs() < +env.TOSEC) { refused++; return new Response(null, { status: +env.STATUS }); }
    if (lose(bare(u))) throw new TypeError('Failed to fetch');
    return fs.existsSync(file(u)) ? new Response(/\.glb$/.test(bare(u)) ? new Uint8Array(8) : fs.readFileSync(file(u))) : new Response(null, { status: 404 });
  };
  // a page, as far as the loaders look at one
  const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (x, y, w = 4, h = 4) => ({ data: new Uint8ClampedArray((+w || 4) * (+h || 4) * 4) })
    : /^create(Linear|Radial|Conic)Gradient$|^createPattern$/.test(String(k)) ? () => ({ addColorStop: noop }) : k in t ? t[k] : noop), set: () => true });
  class Img { constructor() { this.width = this.height = 4; } addEventListener(t, f) { this['on' + t] = f; } removeEventListener() {} decode() { return Promise.resolve(); } set src(v) { this._src = v; note(v); later(() => this.onload?.({ target: this }), 0); } get src() { return this._src; } }
  const el = (tag) => Object.assign(new Img(), { tagName: String(tag).toUpperCase(), style: {}, getContext: () => ctx2d, setAttribute: noop, canPlayType: () => 'probably', relList: { supports: () => false } });
  Object.assign(globalThis, { window: globalThis, self: globalThis, Image: Img, document: { createElement: el, createElementNS: (n, t) => el(t) }, location: { search: `?q=${tier}&level=${level}&fest=1`, href: 'http://x/' },
    innerWidth: phone ? 390 : 1600, innerHeight: phone ? 844 : 900, devicePixelRatio: 1, addEventListener: noop, requestAnimationFrame: (f) => later(f, 16), createImageBitmap: async () => ({ width: 4, height: 4, close: noop }),
    localStorage: { getItem: () => null, setItem: noop }, sessionStorage: { getItem: () => null, setItem: noop }, ProgressEvent: class { constructor(t, o) { Object.assign(this, o); } } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: phone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' : 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0', maxTouchPoints: phone ? 5 : 0 } });
  URL.createObjectURL = () => 'blob:stub'; URL.revokeObjectURL = noop;
  const imp = (f) => import(pathToFileURL(path.join(REPO, 'src', f)).href), THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  GLTFLoader.prototype.parse = function (b, p, ok) { const s = new THREE.Group(); s.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial())); queueMicrotask(() => ok({ scene: s, animations: [], parser: { json: {} } })); };
  const Q = await imp('quality.js'), ac = await imp('assetCache.js'), city = await imp('city.js'), army = await imp('enemies.js'), { loadKaijuModel } = await imp('kaijuLoader.js');
  if (!phone) ac.setKTX2Enabled(true);
  const say = (o) => fs.writeSync(1, '\n@@' + JSON.stringify(o) + '\n');
  // (a START, in the game's order: game.js _switchLevel, _startGameInner)
  const models = () => Promise.all(Q.GLB_CONTENT ? [city.loadTreeTemplates(undefined, level), city.loadPedestrianTemplates(), city.loadCarTemplates(undefined, level)] : [city.loadCarTemplates(undefined, level)]);
  const rest = () => Promise.all([city.loadBuildingTemplates(undefined, level), ...(Q.GLB_CONTENT ? [city.loadDebrisTemplates(level), army.loadEnemyTemplates()] : [])]);
  if (mode === '--again') { // (what did not come is asked for again, and nothing else; and nobody is made of boxes meanwhile)
    const gone = new Set((await import('../src/levels/chicago.js')).chicagoBuildingGLBs().slice(0, 30).map((u) => bare(ac.assetURL(u)))), out = {};
    lose = (u) => gone.has(u) || /soldier\.glb|pedestrian\.glb|roof_antenna\.glb|police_suv\.glb|debris_ibeam\.glb/.test(u);
    await city.loadLevelData(level).catch(noop); await models(); out.lost = (await rest())[0];
    out.short = city.missingModels(level); out.soldiers = army.hasSoldiers(); out.walkers = city.spawnCivilians(new THREE.Scene(), 5, 300).length;
    lose = () => false; const n = asks.length; await models(); out.stillLost = (await rest())[0]; out.askedAgain = asks.slice(n).filter((u) => !/_lod1\.glb$/.test(u)).length;
    out.then = city.missingModels(level); out.soldiersThen = army.hasSoldiers(); const m = asks.length; await models(); await rest(); out.third = asks.length - m;
    return say(out);
  }
  for (const [name, f] of [['map data', () => city.loadLevelData(level)], ['trees, people, cars', models], ['kaiju', () => loadKaijuModel('gorrak')], ['buildings, debris, army', rest]]) {
    const n = asks.length; try { await f(); } catch (e) { if (env.VERBOSE) fs.writeSync(1, `! ${name}: ${e && e.stack}\n`); }
    if (env.VERBOSE) fs.writeSync(1, `${name}: ${asks.length - n} requests, at ${secs().toFixed(1)} s\n`);
  }
  const names = [...new Set(asks)], size = (u) => { try { return fs.statSync(file(u)).size; } catch { return 0; } };
  if (env.LIST) fs.writeFileSync(env.LIST, names.join('\n'));
  say({ device, tier, level, files: names.length, requests: asks.length, MB: +(names.reduce((n, u) => n + size(u), 0) / 1e6).toFixed(1), refused, missing: (globalThis.__loadErrors || []).filter((e) => !/missing clip/.test(e.message)).length, secs: +secs().toFixed(1) });
}

const run = (...args) => new Promise((done) => {
  const p = spawn(process.execPath, [SELF, ...args], { stdio: ['ignore', 'pipe', 'ignore'] }); let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.on('close', () => { try { done(JSON.parse(out.split('@@').pop())); } catch { done({}); } });
});
for (const [device, cities] of Object.entries(BUDGET)) test(`a START asks for no more files than it did: ${device}`, async () => {
  const left = Object.keys(cities), one = async () => { while (left.length) {
    const c = left.shift(), r = await run('--count', device, device === 'desktop' ? 'high' : 'med', c);
    assert.ok(r.requests > 100, `${c}: ${JSON.stringify(r)}`); assert.equal(r.missing, 0, `${c}: files that are not there`);
    assert.ok(r.requests <= cities[c], `${c}: ${r.requests} requests, budget ${cities[c]}`);
  } };
  await Promise.all([one(), one(), one()]);
});
test('what did not arrive is asked for again, and nothing else; nobody is made of boxes meanwhile', async () => {
  const r = await run('--again', 'iphone', 'med', 'chicago');
  assert.equal(r.lost, 30); assert.equal(r.short?.street, 2); assert.ok(r.short.buildings > 0.02); assert.equal(r.short.walkers, true); assert.equal(r.soldiers, false); assert.equal(r.walkers, 0);
  assert.equal(r.stillLost, 0); assert.equal(r.askedAgain, 35); assert.deepEqual(r.then, { street: 0, buildings: 0, walkers: false }); assert.equal(r.soldiersThen, true); assert.equal(r.third, 0);
});
