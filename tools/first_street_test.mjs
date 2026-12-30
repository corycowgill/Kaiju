// The first visit's street (src/firstStreet.js): who gets it, what is fetched for it, and what it teaches. The street itself is the game's own Chicago.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createLocalization } from '../src/i18n.js';
import { STEPS, createLessons, firstLanguage, texts, FLAG } from '../src/firstStreetSteps.js';
import rows, { SAME } from '../src/locales/first.js';
import { FILES } from '../src/firstStreetFiles.js';
import { ACTIONS } from '../src/controls.js';

const root = new URL('../', import.meta.url), page = fs.readFileSync(new URL('index.html', root), 'utf8').replaceAll('\r\n', '\n'); // (Windows checks it out with its own line ends)
const decide = page.match(/window\.__taste = (\(function \(\) \{[\s\S]*?\}\)\(\);)/)[1];
function visit({ search = '', hash = '', keys = [], was = null, blocked = false, webdriver = false } = {}) {
  const asked = [], link = () => ({ set href(v) { asked.push(v); } });
  const localStorage = { length: keys.length, key: (i) => { if (blocked) throw Error('no'); return keys[i]; }, getItem: (k) => (k === FLAG ? was : null), setItem() {} };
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
  assert.equal(visit({ keys: [FLAG], was: 'begun' }).on, true, 'loaded again in the middle of it'); assert.equal(visit({ keys: [FLAG], was: 'skipped' }).on, false);
  assert.equal(visit({ hash: '#room=ABCD' }).on, false);
  assert.equal(visit({ blocked: true }).on, false, 'it could not be remembered');
  assert.equal(visit({ webdriver: true }).on, false);
  assert.equal(visit({ search: '?taste=1&debug', keys: ['kaiju_profiles_v1'] }).on, true);
});
const map = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports, there = (u) => assert.ok(fs.existsSync(new URL(u.replace(/^\.\/|\?.*$/g, ''), root)), u);
test('what is asked for early is there, under the address it is asked for again', () => {
  const a = visit().asked, b = visit({ keys: ['kaiju_profiles_v1'] }).asked; a.forEach(there); b.forEach(there);
  assert.ok(!a.some((u) => /trophies/.test(u))); assert.ok(b.some((u) => /src\/game\.js\?v=/.test(u))); assert.ok(!b.some((u) => /logo|first_street/.test(u)), 'nothing of it for who knows the game');
  for (const u of [...a, ...b].filter((x) => x.startsWith('./src/'))) assert.ok(page.includes(`src="${u}"`) || Object.values(map).includes(u), `${u}: not the address the page uses`);
  const fonts = fs.readFileSync(new URL('assets/fonts/fonts.css', root), 'utf8'); for (const u of a.filter((x) => x.includes('/fonts/'))) assert.ok(fonts.includes(u.replace('./assets/fonts/', '')), `${u}: not the address in fonts.css`);
  for (const f of [...FILES.computer, ...FILES.phone]) there(f);
  const all = page.match(/if \(window\.__taste\.on\) \(function \(m\) \{[\s\S]*?\n\}\)/)[0]; for (const [, f] of all.matchAll(/'(\.\/assets\/[^']+\.\w+(?:\?[^']*)?)'/g)) there(f);
  for (const [, f] of all.match(/if \(!phone\) \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)) there(`assets/textures/${f}`);
});
test("three.js' own parts are asked for at once: exactly those the game imports, and theirs", () => {
  const dir = map['three/addons/'], used = new Set(), read = (f) => { if (used.has(f)) return; used.add(f); const code = fs.readFileSync(new URL(`${dir.slice(2)}${f}`, root), 'utf8'); for (const [, r] of code.matchAll(/^(?:import|export)\b[^;]*?from\s*['"](\.[^'"]+)['"]/gm)) read(new URL(r, `http://x/${f}`).pathname.slice(1)); };
  for (const f of fs.readdirSync(new URL('src/', root), { recursive: true })) if (/\.js$/.test(f)) for (const [, r] of fs.readFileSync(new URL(`src/${f.replaceAll('\\', '/')}`, root), 'utf8').matchAll(/^import\b[^;]*?from\s*['"]three\/addons\/([^'"]+)['"]/gm)) if (!/OrbitControls/.test(r)) read(r);
  const listed = page.match(/names only by their folder\)\n\s*\[([^\]]+)\]/)[1].match(/[\w-]+\/[\w.-]+/g).map((f) => `${f}.js`);
  assert.deepEqual([...listed].sort(), [...used].sort());
});
test('its few blocks are a piece of the real map', () => {
  const m = JSON.parse(fs.readFileSync(new URL('assets/levels/chicago_first.json', root), 'utf8')), full = JSON.parse(fs.readFileSync(new URL('assets/levels/chicago_layout.json', root), 'utf8')); assert.ok(m.first && m.roads.length > 10 && m.buildings.length > 50 && m.heroes.length > 10); assert.ok(m.buildings.length < full.buildings.length / 3); assert.ok(JSON.stringify(m).length < 90000, 'it has to come quickly');
});
test('the lessons follow one another by doing them, and what is learned stays', () => {
  const seen = [], l = createLessons((s) => seen.push(s?.id));
  assert.equal(l.now().id, 'move'); assert.ok(!l.has('beam')); assert.ok(l.has('stomp'));
  assert.ok(!l.tell('walk', 9)); assert.ok(!l.tell('burnt', 0)); assert.ok(l.tell('walk', 9)); assert.ok(l.has('melee')); assert.ok(!l.has('grab'));
  assert.ok(l.tell('fell'));
  assert.ok(!l.tell('view', 0), 'it is behind the kaiju already'); assert.ok(l.tell('view', 1)); assert.ok(!l.tell('view', 1)); assert.ok(!l.has('grab')); assert.ok(l.tell('view', 0));
  assert.ok(!l.tell('hit')); assert.ok(l.tell('held')); assert.ok(l.tell('hit')); assert.ok(l.has('beam')); assert.ok(!l.tell('burnt', 1)); assert.ok(l.tell('burnt', 0));
  assert.ok(l.has('grab') && l.has('ult')); assert.ok(l.tell('ult')); assert.ok(l.done); assert.equal(l.now(), null); assert.ok(!l.tell('ult'));
  assert.deepEqual(seen, ['smash', 'eyes', 'back', 'grab', 'throw', 'beam', 'ult', undefined]);
  const quick = createLessons(); assert.ok(quick.tell('fell')); assert.equal(quick.now().id, 'eyes', 'who smashes before walking knows both');
  for (const s of STEPS) assert.ok(s.act === null || ACTIONS.some((a) => a.id === s.act), s.id);
});
test('its words are in the five languages, and those the game has too are the same', () => {
  const store = { getItem: () => null, setItem() {} }, l = createLocalization({ storage: store });
  for (const lang of ['en', 'es', 'fr', 'ja', 'zh-CN']) {
    l.setLanguage(lang); const t = texts(lang);
    for (const s of [...STEPS.flatMap((q) => [q.say, q.label]), ...(rows + SAME).split('\n').filter(Boolean).map((r) => r.split('|')[0])]) assert.equal(t(s), l.t(s), `${lang}: ${s}`);
    assert.ok(t('LET THE / DESTRUCTION / BEGIN!!!').includes(' / '), `${lang}: a small line over a large one`);
  }
  assert.equal(firstLanguage(null, ['de-DE', 'fr-CA', 'en']), 'fr'); assert.equal(firstLanguage('ja', ['fr']), 'ja'); assert.equal(firstLanguage(null, ['zh-TW']), 'zh-CN'); assert.equal(firstLanguage(null, []), 'en');
});
test('the logo goes by itself: nothing a player presses can keep it there', () => {
  assert.match(page, /#ft-title\.on\{[^}]*animation:ft-away 1s [^;}]* 3\.4s forwards\}@keyframes ft-away\{to\{opacity:0/);
  const code = fs.readFileSync(new URL('src/firstStreet.js', root), 'utf8'); assert.ok(!/classList\.add\('off'\)|OPEN\.gone/.test(code));
});
