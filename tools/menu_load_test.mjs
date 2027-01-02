// The menu comes up first: no city behind it, nothing it does not show waited for; and the code as it is published is the same program.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const src = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), game = src('src/game.js'), SELF = fileURLToPath(import.meta.url);

if (process.argv[2] === '--lean') {
  const { canLean, leanCode } = await import('./lean_code.mjs');
  const say = (s) => fs.writeSync(1, '\n@@' + JSON.stringify(s));
  say({ can: canLean(), out: leanCode([
    '/** remark */', 'export const a = 1; // the first', '  const re = /\\/\\/ not a note/g, url = "http://x"; /* two', '  lines */ let b = 2', '    b /= a /* here */ / 2;', '',
    'const shader = `', '    #define X 1  // stays, it is the shader\'s', '      void main() {}', '`;', 'const f = () => { return /* 1', ' */ 5 }', 'export { re, url, b, shader, f };'].join('\n')) });
  process.exit(0);
}

test('no city is built before START, except the first visit\'s street', () => {
  assert.deepEqual(game.match(/^.*\bbuildWorldCity\(\);$/gm).filter((l) => !/^ {2,}/.test(l)), ['if (_FIRST) buildWorldCity();']);
  const boot = game.slice(0, game.indexOf('if (_FIRST) buildWorldCity();'));
  for (const call of ['loadLevelData(', 'loadBuildingTemplates(', 'loadKaijuModel(']) for (const l of boot.split('\n').filter((x) => x.includes(`await ${call}`))) assert.match(l, /^ {2}/, l); // (inside if (_FIRST))
});

test('START builds the city it is asked for, with all it is made of', () => {
  const sw = game.slice(game.indexOf('async function _switchLevel('), game.indexOf('window.__restartInPlace ='));
  for (const step of ['loadLevelData(city)', '_cityModels(city, ', '_teardownScene()', 'releaseLevels(', 'buildWorldCity()']) assert.ok(sw.includes(step), step);
});

test('a city that is gone is let go of: nothing that outlives it names its houses', () => {
  const levels = fs.readdirSync(new URL('../src/levels/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => [f, src('src/levels/' + f)]);
  // (a getter made anew for each house keeps the list of them all, for as long as the browser remembers the shape of a house)
  for (const [f, s] of levels) assert.doesNotMatch(s, /defineProperty\(b, '\w+', \{/, f);
  const build = game.slice(game.indexOf('function buildWorldCity()'), game.indexOf('buildCity(scene, world')), forget = game.match(/^function _kcForget\(\) .*$/m)[0];
  for (const k of ['people', 'dcTrains', 'rails', 'metra', 'trafficSignals', 'crowdHit']) { assert.ok(levels.some(([, s]) => s.includes(`world.${k} = `)), k); assert.match(build, new RegExp(`world\\.${k} = [^;]*null;`), k); }
  for (const k of ['_c', '_v', '_d']) assert.match(forget, new RegExp(`_kcMovers\\.${k}\\.length = [^;]*0;`), k);
  assert.doesNotMatch(src('src/levels/chicago.js'), /of L\.bridges\)|L\.bridges\.forEach/); // (a bridge's building is noted on a copy, not on the map)
});

test('nothing is drawn behind the menu, and phones fetch no city there', () => {
  assert.match(game, /const unseen = !state\.kaiju && _menuVisible\(\)/);
  assert.match(game, /async function _getAhead\(\) \{\n  if \(isMobile \|\| navigator\.connection\?\.saveData\) return;/);
});

test('what a city puts on the world for the game to read is taken off again before the next one', () => {
  const list = (dir) => fs.readdirSync(new URL(`../${dir}`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => src(dir + f)).join('\n'), set = new Set([...list('src/levels/').matchAll(/\bworld\.(\w+) = /g)].map((m) => m[1]));
  const play = list('src/'), build = game.slice(game.indexOf('function buildWorldCity()'), game.indexOf('\nfunction ', game.indexOf('function buildWorldCity()') + 9));
  // (Seattle's cutWide stayed, its cutDepth did not: every city after it broke down in its first frames)
  for (const k of set) if (new RegExp(`\\bworld\\??\\.${k}\\b(?! = )`).test(play)) assert.match(build, new RegExp(`\\bworld\\.${k} = `), k);
  for (const k of ['cut', 'cutDepth', 'cutWide', 'drop', 'water', 'crowdHit']) assert.ok(set.has(k), k);
});

test('what the first visit fetches ahead is there', async () => {
  const { FILES } = await import('../src/firstStreetFiles.js');
  for (const [device, list] of Object.entries(FILES)) {
    let size = 0; for (const f of list) size += fs.statSync(new URL(`../${f.replace(/\?.*/, '')}`, import.meta.url)).size; // (throws: a file that is gone)
    assert.ok(size < (device === 'phone' ? 5e6 : 25e6), `${device}: ${(size / 1e6).toFixed(1)} MB`);
    assert.ok(list.some((f) => f.startsWith('assets/ui/menu/')), device);
  }
});

test('the published code is the same program without its notes', () => {
  const r = spawnSync(process.execPath, ['--expose-internals', SELF, '--lean'], { encoding: 'utf8' }), { can, out } = JSON.parse(r.stdout.split('@@').pop() || '{}');
  assert.equal(can, true, r.stderr.slice(0, 400));
  assert.ok(!/remark|the first|two|here/.test(out), out);
  for (const kept of ['/\\/\\/ not a note/g', '"http://x"', '    #define X 1  // stays', '\n      void main() {}\n`']) assert.ok(out.includes(kept), kept);
  assert.match(out, /return\s*\n\s*5/); // (a note over two lines ends the line, as it did)
});
