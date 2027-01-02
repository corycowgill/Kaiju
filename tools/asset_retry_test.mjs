// How the game's files are asked for (src/assetCache.js) when the server refuses, a file is lost, or the line is gone. The clock is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

Object.assign(globalThis, { window: globalThis, innerWidth: 1600, innerHeight: 900, location: { search: '' }, localStorage: { getItem: () => null, setItem() {} } });
console.warn = () => {};
let now = 0, due = [], answer = null, asks = [];
Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => now } });
const soon = setImmediate;
globalThis.setTimeout = (f, ms = 0) => { const t = { f, at: now + ms }; due.push(t); return t; };
globalThis.clearTimeout = (t) => { due = due.filter((q) => q !== t); };
/** Time goes on to `to` (ms), timer by timer. */
async function until(to) {
  for (;;) {
    for (let i = 0; i < 4; i++) await new Promise((r) => soon(r));
    const t = due.filter((q) => q.at <= to).sort((a, b) => a.at - b.at)[0];
    if (!t) break;
    due = due.filter((q) => q !== t); now = Math.max(now, t.at); t.f();
  }
  now = Math.max(now, to);
}
// answer(url, at): a status, 'lost', or [status, Retry-After]; every answer takes 40 ms
globalThis.fetch = (url) => { const at = now; asks.push(at); return new Promise((ok, no) => setTimeout(() => {
  const a = [].concat(answer(url, at));
  if (a[0] === 'lost') return no(new TypeError('Failed to fetch'));
  ok({ ok: a[0] === 200, status: a[0], headers: { get: (h) => (h === 'retry-after' ? a[1] ?? null : null) }, arrayBuffer: async () => (/\.json/.test(url) ? new TextEncoder().encode('{"lamps":3}').buffer : new ArrayBuffer(8)) });
}, 40)); };
let copy = 0;
const fresh = async () => { now = 0; due = []; asks = []; return import(`../src/assetCache.js?copy=${++copy}`); };
const askFor = (A, n) => { const got = { ok: 0, lost: [] }; for (let i = 0; i < n; i++) A.cachedFetch(`./assets/f${i}.glb`).then(() => { got.ok++; }, (e) => { got.lost.push(e); }); return got; };

test('"Retry-After: 7" is seven seconds without a request, then one, then two; and everything arrives', async () => {
  const A = await fresh(); answer = (u, at) => (at < 6000 ? [429, '7'] : 200);
  const got = askFor(A, 60);
  await until(5000);
  assert.equal(asks.length, 12); assert.ok(A.busyFor() >= 2 && A.busyFor() <= 3, `${A.busyFor()}`); assert.equal(A.serverBusy(), true);
  await until(7039); assert.equal(asks.length, 12);
  await until(7640); const after = asks.slice(12);
  assert.equal(after.filter((t) => t < after[0] + 40).length, 1); assert.equal(after.filter((t) => t >= after[0] + 40 && t < after[0] + 80).length, 2);
  await until(20000);
  assert.deepEqual([got.ok, got.lost.length, asks.length], [60, 0, 72]); assert.equal(A.serverBusy(), false); assert.equal(A.busyFor(), 0);
});

test('refused for 22 seconds without a word of how long: nothing is missing, and few more requests than files', async () => {
  const A = await fresh(); answer = (u, at) => (at > 100 && at < 22000 ? 503 : 200);
  const got = askFor(A, 300);
  await until(60000);
  assert.deepEqual([got.ok, got.lost.length], [300, 0]); assert.ok(asks.length <= 320, `${asks.length} requests`);
  assert.ok(Math.max(...asks) < 35000, `done at ${Math.max(...asks)}`); // (no pause is longer than ten seconds)
});

test('refused for ever: after some ninety seconds the rest counts as missing, and START may wait anew', async () => {
  const A = await fresh(); answer = () => 429;
  const got = askFor(A, 300);
  await until(70000); assert.equal(got.lost.length, 0);
  await until(110000); assert.equal(got.lost.length, 300); assert.ok(got.lost.every((e) => e.busy && e.loadFailure)); assert.ok(asks.length < 30, `${asks.length} requests`);
  const n = asks.length, more = askFor(A, 50); await until(now + 5000); assert.equal(more.lost.length, 50); assert.ok(asks.length <= n + 1);
  A.freshPatience(); answer = () => 200; const again = askFor(A, 50); await until(now + 15000); assert.deepEqual([again.ok, again.lost.length], [50, 0]);
});

test('a server that wants to be left alone for an hour is not waited for', async () => {
  const A = await fresh(); answer = () => [503, '3600'];
  const got = askFor(A, 100); await until(1000);
  assert.deepEqual([got.lost.length, asks.length, A.busyFor()], [100, 12, 0]);
});

test("the booth's lines are kept for the next visit, until they are recorded anew", async () => {
  const shelves = { assets: new Map(), meta: new Map() }, ask = (f) => { const r = {}; soon(() => { r.result = f(); r.onsuccess?.(); }); return r; };
  const shelf = (m) => ({ get: (k) => ask(() => m.get(k)), put: (v, k) => ask(() => { m.set(k, v); }), delete: (k) => ask(() => { m.delete(k); }), getAllKeys: () => ask(() => [...m.keys()]), clear: () => ask(() => m.clear()) });
  globalThis.indexedDB = { open: () => ask(() => ({ transaction: (s) => ({ objectStore: () => shelf(shelves[s]) }) })) };
  const lines = ['assets/vo/a1.mp3', 'assets/vo/b2.mp3'], urls = [], visit = async () => { const A = await fresh(); answer = (u) => { urls.push(u); return 200; }; A.initAssetCache(); await until(500); for (const l of lines) A.cachedFetch(l); await until(1500); return asks.length; };
  assert.equal(await visit(), 2); assert.ok(urls.every((u) => /\?h=vo\d+$/.test(u)), urls.join());
  assert.equal(await visit(), 0);
  shelves.assets.get(lines[0]).tag = 'vo0'; assert.equal(await visit(), 1); assert.match(shelves.assets.get(lines[0]).tag, /^vo[1-9]/);
  delete globalThis.indexedDB;
  const audio = fs.readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8'); assert.doesNotMatch(audio, /\bfetch\(VO_DIR/); assert.equal(audio.match(/cachedFetch\(VO_DIR/g).length, 2);
});

test('a city asks for all its map files at once; one that is lost comes the second time, one that never comes is named, and stops nothing', async () => {
  const A = await fresh(), n = window.__loadErrors.length; let lost = 0; answer = (u) => (/signals/.test(u) && !lost++ ? 'lost' : /parks/.test(u) ? 404 : 200);
  A.mapFilesAhead('city.json', 'signals.json', 'parks.json'); await until(10); assert.equal(asks.length, 3);
  const got = {}; for (const f of ['city', 'signals', 'parks']) A.mapFile(f + '.json').then(async (r) => { got[f] = [r.ok, await r.json()]; });
  await until(3000); assert.deepEqual(got, { city: [true, { lamps: 3 }], signals: [true, { lamps: 3 }], parks: [false, null] });
  assert.deepEqual(window.__loadErrors.slice(n).map((e) => [e.where, e.url, e.bug]), [['MapData', 'parks.json', false]]);
  answer = () => 200; A.mapFile('parks.json').then((r) => { got.then = r.ok; }); await until(4000); assert.equal(got.then, true); // (nothing is remembered as lost)
});

test('a sound that was lost is asked for again at the next START, and only that one', async () => {
  const text = fs.readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), cut = (head) => text.slice(text.indexOf(head), text.indexOf('\n  }\n', text.indexOf(head)) + 4), asked = []; let line = false;
  const Bank = new Function('document', 'SFX', 'M4A_SFX', 'COMBAT_SFX', 'WATER_SAMPLES', 'SFX_DIR', 'cachedFetch', `return class { ${cut('  setMonster(variant) {')} ${cut('  async _loadBank(names) {')} loadOwn() {} }`)(
    { createElement: () => ({ canPlayType: () => 'probably' }) }, { roar: [1], shot: [2] }, new Set(), new Set(['shot']), false, 'sfx/', async (u) => { asked.push(u.split('/').pop()); if (!line && /shot_2/.test(u)) throw Object.assign(new Error('lost'), { loadFailure: true }); return u; });
  const b = new Bank(); b.sfx = {}; b.ctx = { decodeAudioData: (a, ok) => ok({ a }) }; await b._loadBank(['roar', 'shot']);
  assert.deepEqual(asked.splice(0).sort(), ['roar.ogg', 'shot_1.ogg', 'shot_2.mp3', 'shot_2.ogg']); assert.equal(b.sfx.shot[1], undefined);
  line = true; b.setMonster('gorrak'); for (let i = 0; i < 6; i++) await new Promise((r) => soon(r)); assert.deepEqual(asked.splice(0), ['shot_2.ogg']); assert.ok(b.sfx.shot[1]);
  b.setMonster('gorrak'); await new Promise((r) => soon(r)); assert.deepEqual(asked, []);
});

test('a picture that did not come is asked for again, into the same texture', async () => {
  const A = await fresh(), seen = []; answer = () => 200; URL.revokeObjectURL = () => {};
  globalThis.document = { createElementNS: () => ({ addEventListener(t, f) { this[t] = f; }, removeEventListener() {}, set src(v) { seen.push(v); this.at = v; soon(() => (/^blob:/.test(v) ? this.load.call(this) : this.error.call(this, {}))); } }) };
  let done = null, failed = 0; const t = new A.PictureLoader().load('./assets/textures/brick.webp', (x) => { done = x; }, undefined, () => { failed++; });
  assert.equal(t.version, 0); await until(500);
  assert.equal(done, t); assert.equal(failed, 0); assert.match(t.image.at, /^blob:/); assert.ok(t.version > 0); assert.deepEqual([seen.length, asks.length], [2, 1]);
  // (lost for good: the next START asks for it, and no further one)
  answer = () => 'lost'; let came = 0; const u = new A.PictureLoader().load('./assets/textures/grass.webp', () => { came++; }, undefined, () => { failed++; }); await until(3000);
  assert.deepEqual([came, failed, u.version], [0, 1, 0]); answer = () => 200; await until(4000); assert.equal(came, 0);
  A.freshPatience(); await until(5000); assert.deepEqual([came, failed], [1, 1]); assert.match(u.image.at, /^blob:/);
  const n = asks.length; A.freshPatience(); await until(6000); assert.equal(asks.length, n);
  delete globalThis.document;
});

test('one lost file is asked for again after 0.6 s, and holds nobody up', async () => {
  const A = await fresh(); let n = 0; answer = (u) => (/f3\.glb/.test(u) && !n++ ? 'lost' : 200);
  const got = askFor(A, 20); await until(600); assert.equal(got.ok, 19); await until(1000);
  assert.deepEqual([got.ok, asks.length, A.serverBusy()], [20, 21, false]);
});
