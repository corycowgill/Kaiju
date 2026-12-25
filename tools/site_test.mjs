// The published site (tools/build_site.mjs) holds every file the game can ask for, on a computer and on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { siteFiles, siteFaults } from './build_site.mjs';

const LEVELS = ['chicago', 'dc', 'nyc', 'seattle', 'sf', 'tokyo'], SELF = fileURLToPath(import.meta.url);
if (process.argv[2] === '--models') { // (which kind of device it is, a page decides once, as it loads: one process each)
  const phone = process.argv[3] === 'phone';
  globalThis.window = globalThis.self = globalThis;
  globalThis.innerWidth = phone ? 390 : 1600; globalThis.innerHeight = phone ? 844 : 900;
  globalThis.location = { search: process.argv[4] || '' };
  globalThis.localStorage = globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.document = { createElement: () => ({ style: {}, getContext: () => null, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: phone ? 'iPhone' : 'Windows', maxTouchPoints: phone ? 5 : 0 } });
  const { getTemplateStats } = await import('../src/city.js'), { assetURL, setKTX2Enabled } = await import('../src/assetCache.js');
  if (!phone) setKTX2Enabled(true); // (game.js, by enableKTX2)
  const all = {};
  for (const l of LEVELS) { const s = getTemplateStats(l); all[l] = [...s.buildings.expected, ...s.lod1.expected.flatMap((u) => [u, u.replace(/\.glb$/, '_lod1.glb')])].map(assetURL); }
  fs.writeSync(1, '\n@@' + JSON.stringify(all)); process.exit(0);
}

if (process.argv[2] === '--page') { // (a network that answers with a page of its own, with nothing, then with the file)
  Object.assign(globalThis, { window: globalThis, innerWidth: 1600, innerHeight: 900, location: { search: '' }, localStorage: { getItem: () => null, setItem() {} } });
  const answers = [new Response('<html>blocked</html>', { headers: { 'content-type': 'text/html; charset=utf-8' } }), new Response(null), new Response('<html>', { headers: { 'content-type': 'text/html' } }), new Response('file')], got = [];
  globalThis.fetch = async () => answers.shift();
  const { cachedFetch } = await import('../src/assetCache.js');
  for (let i = 0; i < 2; i++) got.push(await cachedFetch('./assets/basis/basis_transcoder.js').then((x) => new TextDecoder().decode(x), (e) => (e.loadFailure ? 'refused' : String(e))));
  fs.writeSync(1, '\n@@' + JSON.stringify(got)); process.exit(0);
}

const { site, out } = await siteFiles(), have = new Set(site);

test('nothing the game names is missing from the site, or other than it was', async () => {
  assert.deepEqual(await siteFaults(site), []);
});

for (const [device, query] of [['computer', ''], ['computer', '?q=low'], ['phone', ''], ['phone', '?q=low'], ['phone', '?q=high']]) {
  test(`every city's models are in the site: ${device} ${query}`, () => {
    const r = spawnSync(process.execPath, [SELF, '--models', device, query], { encoding: 'utf8', maxBuffer: 1 << 28 });
    const all = JSON.parse(r.stdout.split('@@').pop() || '{}');
    for (const l of LEVELS) {
      assert.ok(all[l]?.length > 20, `${l}: ${all[l]?.length} models listed ${r.stderr.slice(0, 400)}`);
      assert.deepEqual(all[l].map((u) => u.replace(/^\.\//, '')).filter((f) => !have.has(f)), [], l);
    }
  });
}

test('what is left out is only what the rules say', () => {
  for (const f of out['originals of compressed models']) assert.ok(have.has(f.replace('assets/', 'assets/ktx2/')), `${f}: left out with no compressed copy in its place`);
  assert.equal(site.filter((f) => /\.blend$|^(tools|art|docs|server)\//.test(f)).length, 0);
  for (const f of ['index.html', 'favicon.ico', 'src/game.js', 'assets/kaiju_model/godzilla.glb', 'assets/m/kaiju_model/godzilla.glb', 'assets/video/menu_loop.mp4', 'assets/basis/basis_transcoder.wasm']) assert.ok(have.has(f), f);
});

test("a filter's own page, or nothing at all, is never taken for a file of the game", () => {
  const r = spawnSync(process.execPath, [SELF, '--page'], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(r.stdout.split('@@').pop() || '[]'), ['refused', 'file'], r.stderr.slice(0, 600));
});
