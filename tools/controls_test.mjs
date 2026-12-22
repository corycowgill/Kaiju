import test from 'node:test';
import assert from 'node:assert/strict';
import { createControls, ACTIONS, CONTROLS_KEY, keyLabel, kbBindable, padBindable } from '../src/controls.js';
import { createPlayerProfiles, PROFILE_SAVE_KEYS } from '../src/playerProfiles.js';
const storage = () => { const v = new Map(); return { getItem: (k) => v.get(k) ?? null, setItem: (k, x) => v.set(k, String(x)), removeItem: (k) => v.delete(k), v }; };

test('defaults match the classic layout', () => {
  const c = createControls(storage());
  assert.deepEqual(c.kb('fwd'), ['KeyW', null]);
  assert.deepEqual(c.kb('sprint'), ['ShiftLeft', 'ShiftRight']);
  assert.deepEqual(c.kb('melee'), ['Mouse0', null]);
  assert.deepEqual(c.pad('beam'), [2, null]);
  assert.deepEqual(c.pad('sprint'), [4, 6]);
  assert.equal(c.pad('fwd'), null);
  // GRAB / THROW (Havoc: grabThrow.js; a duel's grapple): E, d-pad up or the right stick's click
  assert.deepEqual(c.kb('grab'), ['KeyE', null]);
  assert.deepEqual(c.pad('grab'), [12, 11]);
  assert.equal(ACTIONS.find((a) => a.id === 'grab').group, 'COMBAT');
  assert.ok(c.isDefault('kb') && c.isDefault('pad'));
  const held = new Set(['Digit1']);
  assert.ok(c.kbDown('beam', (k) => held.has(k)));
  assert.ok(!c.kbDown('roar', (k) => held.has(k)));
});

test('binding a key another action holds swaps them; clearing and saving work', () => {
  const s = storage(), c = createControls(s);
  let heard = 0; c.onChange(() => heard++);
  const r = c.bind('kb', 'beam', 0, 'Digit2'); // roar's key
  assert.ok(r.ok);
  assert.deepEqual(r.swapped, { id: 'roar', slot: 0, code: 'Digit1' });
  assert.deepEqual(c.kb('beam'), ['Digit2', null]);
  assert.deepEqual(c.kb('roar'), ['Digit1', null]);
  assert.ok(c.bind('kb', 'beam', 1, 'KeyV').ok);
  assert.ok(c.bind('kb', 'beam', 0, null).ok);
  assert.deepEqual(c.kb('beam'), [null, 'KeyV']);
  // moving a code between an action's own slots
  c.bind('kb', 'beam', 0, 'KeyV');
  assert.deepEqual(c.kb('beam'), ['KeyV', null]);
  assert.equal(heard, 4);
  assert.ok(!c.isDefault('kb'));
  const saved = JSON.parse(s.getItem(CONTROLS_KEY));
  assert.deepEqual(saved.kb.beam, ['KeyV', null]);
  const again = createControls(s);
  assert.deepEqual(again.kb('roar'), ['Digit1', null]);
  again.reset('kb');
  assert.ok(again.isDefault('kb'));
});

test('pad remaps swap too; pause, home and stick-only actions are refused', () => {
  const c = createControls(storage());
  const r = c.bind('pad', 'stomp', 0, 0); // A, held by smash
  assert.deepEqual(r.swapped, { id: 'melee', slot: 0, code: 5 });
  assert.equal(c.padFirst('melee'), 5);
  assert.equal(c.bind('pad', 'beam', 0, 9).ok, false);
  assert.equal(c.bind('pad', 'beam', 0, 16).ok, false);
  assert.equal(c.bind('pad', 'fwd', 0, 3).ok, false);
  assert.equal(c.bind('kb', 'beam', 0, 'Escape').ok, false);
  assert.ok(padBindable(12) && !padBindable(8));
  // GRAB takes SMASH's key: SMASH gets E; a save from before GRAB had its second pad button keeps its one
  assert.deepEqual(c.bind('kb', 'grab', 0, 'Mouse0').swapped, { id: 'melee', slot: 0, code: 'KeyE' });
  assert.deepEqual(c.kb('melee'), ['KeyE', null]);
  const old = storage(); old.setItem(CONTROLS_KEY, JSON.stringify({ pad: { grab: [12, null] } }));
  assert.deepEqual(createControls(old).pad('grab'), [12, null]);
  assert.ok(kbBindable('Mouse2') && kbBindable('ArrowUp') && !kbBindable('MetaLeft') && !kbBindable('nope'));
});

test('a corrupt or duplicated save falls back safely', () => {
  const s = storage();
  s.setItem(CONTROLS_KEY, '{nope');
  assert.ok(createControls(s).isDefault('kb'));
  s.setItem(CONTROLS_KEY, JSON.stringify({ kb: { beam: ['KeyQ', 'Escape'], ult: ['KeyQ', null] }, pad: { roar: [99, 2] } }));
  const c = createControls(s);
  assert.deepEqual(c.kb('beam'), ['KeyQ', null]); // Escape refused
  assert.deepEqual(c.kb('ult'), [null, null]);    // KeyQ already beam's
  assert.deepEqual(c.pad('roar'), [1, null]);     // 99 refused -> default; 2 is beam's
});

test('labels and profile-bound storage', () => {
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('Digit3'), '3');
  assert.equal(keyLabel('Mouse0'), 'LMB');
  assert.equal(keyLabel('ShiftLeft'), 'L-SHIFT');
  assert.equal(keyLabel('Numpad5'), 'NUM 5');
  assert.ok(PROFILE_SAVE_KEYS.includes(CONTROLS_KEY));
  const s = storage(); let id = 1;
  const p = createPlayerProfiles({ storage: s, makeId: () => `player-${++id}` });
  createControls(p.storage).bind('kb', 'stomp', 0, 'KeyX');
  assert.deepEqual(createControls(p.storage).kb('stomp'), ['KeyX', null]);
  assert.ok(ACTIONS.every((a) => a.kb.length === 2));
});

test('touch layout settings: defaults, stepping, validation, save and reset', async () => {
  const { TOUCH_DEFAULTS } = await import('../src/controls.js');
  const s = storage(), c = createControls(s);
  assert.deepEqual(c.touch(), { ...TOUCH_DEFAULTS });
  assert.ok(c.setTouch('hand', 'left'));
  assert.ok(c.setTouch('size', null, 1));            // m -> l
  assert.equal(c.touch().size, 'l');
  assert.ok(c.setTouch('size', null, 1));            // wraps to s
  assert.equal(c.touch().size, 's');
  assert.equal(c.setTouch('look', 7), false);
  assert.equal(c.setTouch('nope', 1), false);
  assert.ok(c.setTouch('look', 1.5));
  const again = createControls(s);
  assert.deepEqual(again.touch(), { hand: 'left', size: 's', stick: 'float', run: 'toggle', look: 1.5 });
  s.setItem(CONTROLS_KEY, JSON.stringify({ touch: { hand: 'up', look: 2 } }));
  assert.deepEqual(createControls(s).touch(), { ...TOUCH_DEFAULTS, look: 2 });
  again.reset('touch');
  assert.ok(again.isDefault('touch'));
});

test('a key a player gave away before CAMERA VIEW existed stays where they put it', () => {
  const s = storage();
  s.setItem(CONTROLS_KEY, JSON.stringify({ kb: { stomp: ['KeyV', null] }, pad: { stomp: [10, null] } }));
  const c = createControls(s);
  assert.deepEqual(c.kb('stomp'), ['KeyV', null]);
  assert.deepEqual(c.kb('view'), [null, null]);
  assert.equal(c.padFirst('stomp'), 10);
});
