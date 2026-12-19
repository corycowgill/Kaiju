import test from 'node:test';
import assert from 'node:assert/strict';
import { createSettings, settingDefaults, SETTINGS, SETTINGS_KEY, SETTING_TABS, formatSetting, settingDef } from '../src/settings.js';
import { PROFILE_SAVE_KEYS, createPlayerProfiles } from '../src/playerProfiles.js';
import { createLocalization, LANGUAGES } from '../src/i18n.js';
const storage = () => { const v = new Map(); return { getItem: (k) => v.get(k) ?? null, setItem: (k, x) => v.set(k, String(x)), removeItem: (k) => v.delete(k) }; };

test('schema: every row has a tab, legal defaults and a description', () => {
  for (const s of SETTINGS) {
    assert.ok(SETTING_TABS.includes(s.tab), s.id);
    assert.ok(s.desc && s.name, s.id);
    if (s.type === 'slider') assert.ok(s.def >= s.min && s.def <= s.max && s.step > 0, s.id);
    if (s.type === 'choice' && !s.special) assert.ok(s.values.some(([x]) => x === s.def), s.id);
  }
  const d = settingDefaults();
  assert.equal(d.master, 100); assert.equal(d.fov, 70); assert.equal(d.shake, 1); assert.equal(d.invertY, false);
  assert.ok(!('quality' in d) && !('remap' in d) && !('language' in d));
  assert.ok(PROFILE_SAVE_KEYS.includes(SETTINGS_KEY));
});

test('set, step, snapping, validation and change events', () => {
  const s = createSettings(storage()); const heard = [];
  s.onChange((id, v) => heard.push([id, v]));
  assert.ok(s.set('music', 42));            // snaps to the 5 step
  assert.equal(s.get('music'), 40);
  assert.ok(s.set('music', 140)); assert.equal(s.get('music'), 100); // (sliders clamp)
  assert.equal(s.set('music', 'loud'), false);
  s.set('music', 40);
  assert.equal(s.set('nope', 1), false);
  assert.equal(s.set('quality', 'low'), false); // (special: not stored here)
  s.step('fov', 1); assert.equal(s.get('fov'), 75);
  s.step('shake', -1); assert.equal(s.get('shake'), 0.5);
  s.step('invertY', 1); assert.equal(s.get('invertY'), true);
  assert.equal(s.get('camDist'), 'default'); s.step('camDist', 1); assert.equal(s.get('camDist'), 'far'); s.step('camDist', 1); assert.equal(s.get('camDist'), 'far');
  s.step('camDist', -1); s.step('camDist', -1); assert.equal(s.get('camDist'), 'near'); assert.equal(s.set('camDist', 'orbit'), false);
  s.step('mouseSens', 1); assert.equal(s.get('mouseSens'), 1.1);
  for (let i = 0; i < 40; i++) s.step('mouseSens', 1);
  assert.equal(s.get('mouseSens'), 2.5);
  assert.deepEqual(heard[0], ['music', 40]); assert.deepEqual(heard[1], ['music', 100]);
});

test('saved per profile, survives reload, corrupt saves fall back, reset by tab', () => {
  const st = storage(); let id = 1;
  const p = createPlayerProfiles({ storage: st, makeId: () => `player-${++id}` });
  const a = createSettings(p.storage);
  a.set('sfx', 55); a.set('fov', 85); a.set('reduceFlash', true);
  const b = createSettings(p.storage);
  assert.equal(b.get('sfx', 55), 55); assert.equal(b.get('fov'), 85); assert.equal(b.get('reduceFlash'), true);
  assert.ok(!b.isDefault('AUDIO') && !b.isDefault('DISPLAY') && b.isDefault('CONTROLS'));
  b.reset('AUDIO');
  assert.equal(b.get('sfx'), 100); assert.equal(b.get('fov'), 85);
  const raw = storage(); raw.setItem(SETTINGS_KEY, '{oops');
  assert.deepEqual(createSettings(raw).all(), settingDefaults());
  raw.setItem(SETTINGS_KEY, JSON.stringify({ fov: 400, hud: 1.15, invertY: 'yes', master: 33 }));
  const c = createSettings(raw);
  assert.equal(c.get('fov'), 70); assert.equal(c.get('hud'), 1.15); assert.equal(c.get('invertY'), false); assert.equal(c.get('master'), 35);
  assert.equal(createSettings(storage(), { commentary: false }).get('commentary'), false);
});

test('formatting', () => {
  assert.equal(formatSetting(settingDef('music'), 80), '80%');
  assert.equal(formatSetting(settingDef('fov'), 70), '70°');
  assert.equal(formatSetting(settingDef('mouseSens'), 1.3), '1.3x');
  assert.equal(formatSetting(settingDef('shake'), 0), 'OFF');
  assert.equal(formatSetting(settingDef('invertY'), true), 'ON');
});

test('camera distance: the row, its choices and its help line are translated in every language', () => {
  const s = settingDef('camDist'), l = createLocalization({ storage: storage() });
  assert.deepEqual(s.values.map(([v]) => v), ['near', 'default', 'far']);
  for (const { code } of LANGUAGES) if (code !== 'en') {
    l.setLanguage(code);
    for (const text of [s.name, s.desc, ...s.values.map(([, label]) => label)]) assert.notEqual(l.t(text), text, `${code}: ${text}`);
  }
});
