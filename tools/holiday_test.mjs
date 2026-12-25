// The holiday guest (Santa) and his season: who is on the menu when, the secret, and the modes that stay at nine.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const store = new Map();
globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => store.delete(k) } });
const { MONSTERS, CORE_FIGHTERS, holidaySeason, isHidden, rosterKeys } = await import('../src/monsters.js');
const { TROPHY_ROSTER } = await import('../src/achievements.js');
const { TOUR_FIGHTERS } = await import('../src/championshipTour.js');
const { FIGHTERS } = await import('../src/online/protocol.js');
const { KAIJU_POWERS } = await import('../src/kaijuPowers.js');
const { SIGNATURES } = await import('../src/wrestling/signatures.js');
const { FINISHERS } = await import('../src/wrestling/grapple.js');
const { ROSTER } = await import('../src/wrestling/roster.js');
const { PERSONAS } = await import('../src/wrestling/rivalAI.js');
const { playerProfiles, playerStorage } = await import('../src/playerStorage.js');
const { SECRETS_KEY, unlockFighter, wordWatch } = await import('../src/secretFighters.js');
const { parseProfileBackup } = await import('../src/playerProfiles.js');
const { i18n } = await import('../src/i18n.js');
const day = (m, d) => new Date(2027, m - 1, d, 12);

test('the season runs from 1 December to 6 January', () => {
  for (const [m, d, on] of [[11, 30, false], [12, 1, true], [12, 25, true], [12, 31, true], [1, 1, true], [1, 6, true], [1, 7, false], [7, 4, false]]) assert.equal(holidaySeason(day(m, d)), on, `${m}/${d}`);
});
test('Santa is last in the table, hidden out of season, and nobody else ever is', () => {
  const keys = Object.keys(MONSTERS);
  assert.equal(keys.at(-1), 'santa');
  assert.equal(keys.length, 10);
  for (const k of keys) { assert.equal(isHidden(k, day(7, 4)), k === 'santa', k); assert.equal(isHidden(k, day(12, 24)), false, k); }
  assert.deepEqual(rosterKeys(day(7, 4)), [...CORE_FIGHTERS]);
  assert.deepEqual(rosterKeys(day(12, 24)), keys);
});
test('the tour, the trophies and online play stay at nine', () => {
  for (const list of [TROPHY_ROSTER, TOUR_FIGHTERS, FIGHTERS]) assert.deepEqual([...list].sort(), [...CORE_FIGHTERS].sort());
  assert.equal(CORE_FIGHTERS.includes('santa'), false);
});
test('Santa has a row in every table a fighter needs', () => {
  for (const [name, table] of Object.entries({ KAIJU_POWERS, SIGNATURES, FINISHERS, ROSTER, PERSONAS })) assert.ok(table.santa, name);
  const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  for (const [file, table] of [['kaijuPowers.js', 'ELEMENTS'], ['kaijuPowers.js', 'AFTER'], ['kaijuPowers.js', 'DECALS'], ['kaijuPowers.js', 'STOMPS'], ['wrestling/vfx.js', 'SIG'], ['wrestling/vfx.js', 'ELEM'], ['wrestling/vfx.js', 'HIDE'],
    ['wrestling/anims.js', 'ANCHORS'], ['wrestling/hud.js', 'PORTRAIT'], ['audio.js', 'KAIJU_VOICES'], ['kaijuMelee.js', 'CONTACTS']]) {
    const s = src(file).replace(/\r/g, ''), at = s.search(new RegExp(`const ${table}\\s*=`));
    assert.ok(at >= 0, `${file} ${table}`);
    assert.match(s.slice(at).split(/\n(?=const |export |function )/)[0], /\bsanta\s*:/, `${file} ${table}`);
  }
});
test('everything the menu says about any fighter is translated', () => {
  const was = i18n.getLanguage();
  try {
    for (const lang of ['es', 'fr', 'ja', 'zh-CN']) {
      i18n.setLanguage(lang);
      for (const m of Object.values(MONSTERS)) for (const text of [m.epithet, m.description, m.beam.name, m.roar.name, m.charge.name, m.ultimateName].filter(Boolean)) assert.notEqual(i18n.t(text), text, `${lang}: ${text}`);
    }
  } finally { i18n.setLanguage(was); }
});
test('the secret: a typed word, remembered, and safe in a backup', () => {
  const watch = wordWatch('santa');
  assert.deepEqual([...'xsansanta'].map(watch), [false, false, false, false, false, false, false, false, true]);
  assert.equal(watch('a'), false);
  unlockFighter('godzilla');
  assert.equal(playerStorage.getItem(SECRETS_KEY), null, 'only holiday fighters are unlocked');
  unlockFighter('santa');
  assert.deepEqual(JSON.parse(playerStorage.getItem(SECRETS_KEY)), { version: 1, fighters: ['santa'] });
  assert.equal(isHidden('santa', day(7, 4)), false);
  playerStorage.setItem('kaijuMenuPick', JSON.stringify({ mode: 'title', monster: 'santa', rival: 'santa' }));
  const b = parseProfileBackup(playerProfiles.backup());
  assert.equal(JSON.parse(b.data.kaijuMenuPick).monster, 'santa');
});
