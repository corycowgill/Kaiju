// The first visit's street (src/firstTaste.js): who gets it, what it teaches, and how its buildings come apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createLocalization } from '../src/i18n.js';
import { STEPS, createLessons, firstLanguage, texts, FLAG } from '../src/firstTasteSteps.js';
import { SAME } from '../src/locales/first.js';
import { splitPoly, gridFor, cutBuilding, unsupported, standsOn } from '../src/firstTasteCut.js';
import { FILES } from '../src/firstTasteFiles.js';
import { ACTIONS } from '../src/controls.js';

const root = new URL('../', import.meta.url), page = fs.readFileSync(new URL('index.html', root), 'utf8');
const decide = page.match(/window\.__taste = (\(function \(\) \{[\s\S]*?\}\)\(\);)/)[1];
function visit({ search = '', hash = '', keys = [], blocked = false, webdriver = false } = {}) {
  const asked = [], link = () => ({ set href(v) { asked.push(v); } });
  const localStorage = { length: keys.length, key: (i) => { if (blocked) throw Error('no'); return keys[i]; } };
  if (blocked) Object.defineProperty(localStorage, 'length', { get() { throw Error('no'); } });
  const on = vm.runInNewContext(decide, { location: { search, hash }, localStorage, navigator: { webdriver }, document: { createElement: link, documentElement: { classList: { add() {} } }, head: { appendChild() {} } } }).on;
  return { on, asked };
}
test('only a first visit to the plain address gets the street', () => {
  assert.equal(visit().on, true);
  assert.equal(visit({ search: '?utm_source=x&fbclid=1' }).on, true);
  assert.equal(visit({ keys: ['someone-elses'] }).on, true);
  for (const k of ['kaiju_profiles_v1', 'kaijuQuality', 'kaiju_controls_v1', 'kh_vo', FLAG]) assert.equal(visit({ keys: [k] }).on, false, k);
  for (const search of ['?room=ABCD', '?join=ABCD', '?challenge=x', '?debug', '?level=tokyo', '?q=low', '?taste=0', '?utm_source=x&room=ABCD', '?reference=1']) assert.equal(visit({ search }).on, false, search);
  assert.equal(visit({ hash: '#room=ABCD' }).on, false);
  assert.equal(visit({ blocked: true }).on, false, 'it could not be remembered');
  assert.equal(visit({ webdriver: true }).on, false);
  assert.equal(visit({ search: '?taste=1&debug', keys: ['kaiju_profiles_v1'] }).on, true);
});
test('what is asked for early is there, and is the game itself for everyone else', () => {
  const there = (u) => assert.ok(fs.existsSync(new URL(u.replace(/^\.\/|\?.*$/g, ''), root)), u);
  const a = visit().asked, b = visit({ keys: ['kaiju_profiles_v1'] }).asked; a.forEach(there); b.forEach(there);
  assert.ok(!a.some((u) => /game\.js|trophies/.test(u))); assert.ok(b.some((u) => /src\/game\.js\?v=/.test(u)));
  const map = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  for (const u of a.filter((x) => x.startsWith('./src/'))) assert.ok(Object.values(map).includes(u), `${u}: not the address of the import map`);
  const code = fs.readFileSync(new URL('src/firstTaste.js', root), 'utf8'); assert.ok(!/from '\.\/(game|city|i18n|assetManifest)\.js'/.test(code));
  for (const [, f] of code.matchAll(/'((?:gen_|willis_|sedan_|chicago_taxi|cta_bus|aon_)\w*)'/g)) there(`assets/m/buildings/chicago/${f}.glb`);
  for (const [, f] of code.match(/const SOUNDS = \{([^}]+)\}/)[1].matchAll(/: '([^']+)'/g)) there(`assets/sfx/${f}.mp3`);
  for (const f of [...FILES.computer, ...FILES.phone]) there(f);
});
test('the lessons follow one another by doing them, and what is learned stays', () => {
  const seen = [], l = createLessons((s) => seen.push(s?.id));
  assert.equal(l.now().id, 'move'); assert.ok(!l.has('beam')); assert.ok(l.has('stomp'));
  assert.ok(!l.tell('walk', 9)); assert.ok(!l.tell('burnt', 0)); assert.ok(l.tell('walk', 9)); assert.ok(l.has('melee')); assert.ok(!l.has('grab'));
  assert.ok(l.tell('fell')); assert.ok(!l.tell('hit')); assert.ok(l.tell('held')); assert.ok(l.tell('hit')); assert.ok(l.has('beam')); assert.ok(!l.tell('burnt', 1)); assert.ok(l.tell('burnt', 0));
  assert.ok(l.has('grab') && l.has('ult')); assert.ok(l.tell('ult')); assert.ok(l.done); assert.equal(l.now(), null); assert.ok(!l.tell('ult'));
  assert.deepEqual(seen, ['smash', 'grab', 'throw', 'beam', 'ult', undefined]);
  const quick = createLessons(); assert.ok(quick.tell('fell')); assert.equal(quick.now().id, 'grab', 'who smashes before walking knows both');
  for (const s of STEPS) assert.ok(s.act === null || ACTIONS.some((a) => a.id === s.act), s.id);
});
test('its words are in the five languages, and those the game has too are the same', () => {
  const store = { getItem: () => null, setItem() {} }, l = createLocalization({ storage: store });
  for (const lang of ['en', 'es', 'fr', 'ja', 'zh-CN']) {
    l.setLanguage(lang); const t = texts(lang);
    for (const s of [...STEPS.flatMap((q) => [q.say, q.label]), ...SAME.trim().split('\n').map((r) => r.split('|')[0]), 'THAT WAS ONE STREET', 'SIX CITIES ARE WAITING', 'PLAY THE GAME']) assert.equal(t(s), l.t(s), `${lang}: ${s}`);
  }
  assert.equal(firstLanguage(null, ['de-DE', 'fr-CA', 'en']), 'fr'); assert.equal(firstLanguage('ja', ['fr']), 'ja'); assert.equal(firstLanguage(null, ['zh-TW']), 'zh-CN'); assert.equal(firstLanguage(null, []), 'en');
});
const area = (p) => { let s = [0, 0, 0]; for (let i = 1; i + 1 < p.length; i++) { const u = [0, 1, 2].map((k) => p[i][k] - p[0][k]), v = [0, 1, 2].map((k) => p[i + 1][k] - p[0][k]); s = [s[0] + u[1] * v[2] - u[2] * v[1], s[1] + u[2] * v[0] - u[0] * v[2], s[2] + u[0] * v[1] - u[1] * v[0]]; } return Math.hypot(...s) / 2; };
function box(w, h, d) {
  const q = (n, a, b, c, e) => [[a, b, c], [a, c, e]].map((t) => ({ mat: 0, v: t.map((p) => [...p, ...n, 0, 0]) })), x = w / 2, z = d / 2;
  return [...q([0, 0, 1], [-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z]), ...q([0, 0, -1], [x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z]), ...q([1, 0, 0], [x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z]), ...q([-1, 0, 0], [-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]), ...q([0, 1, 0], [-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z])];
}
test('a building is cut into solid pieces and nothing of its skin is lost', () => {
  const [lo, hi] = splitPoly([[0, 0, 0], [4, 0, 0], [0, 4, 0]], 0, 1); assert.ok(Math.abs(area(lo) + area(hi) - 8) < 1e-9); assert.ok(lo.every((p) => p[0] <= 1) && hi.every((p) => p[0] >= 1));
  for (const s of [[10, 6, 8], [24, 52, 26], [17, 127, 17], [50, 9, 40]]) { const n = gridFor(...s); assert.ok(n[0] * n[1] * n[2] <= 64 && n[1] >= 2, `${s}: ${n}`); }
  const tris = box(24, 34, 18), { cells, n } = cutBuilding(tris, { cell: 5, max: 64 }); let skin = 0;
  for (const c of cells) for (const f of c.skin.values()) for (let i = 0; i < f.length; i += 24) skin += area([f.slice(i, i + 3), f.slice(i + 8, i + 11), f.slice(i + 16, i + 19)]);
  assert.ok(Math.abs(skin - tris.reduce((a, t) => a + area(t.v), 0)) < 0.01); assert.equal(cells.length, n[0] * n[1] * n[2]); assert.ok(cells.every((c) => c.core));
});
test('what has lost its footing falls, and a storey half gone brings the rest down', () => {
  const { cells, n } = cutBuilding(box(20, 30, 20), { cell: 5, max: 64 }), up = cells.map(() => true), standing = (i) => up[i];
  assert.deepEqual(unsupported(cells, standing), []); assert.ok(standsOn(cells, standing));
  cells.forEach((c, i) => { if (c.j === 0 && c.i < Math.ceil(n[0] * 0.6)) up[i] = false; }); assert.ok(!standsOn(cells, standing));
  cells.forEach((c, i) => { if (c.j === 0) up[i] = false; }); assert.equal(unsupported(cells, standing).length, up.filter(Boolean).length);
});
