import test from 'node:test';
import assert from 'node:assert/strict';
import { createHavocMeta, HAVOC_META_KEY, PERKS, FINAL_WAVE, threatStage, stageStarts, eliteCount, dnaForRun, HAVOC_LEVELS, havocLevel, POWER_WAVES, powerAwake, powersWaking, createWreckRage, WRECK_RAGE } from '../src/havocRun.js';
import { PROFILE_SAVE_KEYS } from '../src/playerProfiles.js';

function store(initial) {
  const values = new Map(initial ? [[HAVOC_META_KEY, initial]] : []);
  return { values, getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
}

test('the bank buys perk levels in order, never overdraws, and survives a reload', () => {
  const s = store(), m = createHavocMeta(s);
  assert.equal(m.bank, 0);
  assert.equal(m.buy('hide'), false);
  m.earn(1200);
  assert.equal(m.perkCost('hide'), 300);
  assert.equal(m.buy('hide'), true);
  assert.equal(m.buy('hide'), true); // 800
  assert.equal(m.bank, 100);
  assert.equal(m.buy('hide'), false);
  assert.equal(m.perkLevel('hide'), 2);
  assert.equal(m.buy('nope'), false);
  const again = createHavocMeta(s);
  assert.equal(again.bank, 100);
  assert.equal(again.perkLevel('hide'), 2);
  again.earn(100000);
  assert.equal(again.buy('hide'), true);
  assert.equal(again.perkCost('hide'), null);
  assert.equal(again.buy('hide'), false);
  for (const p of PERKS) assert.equal(typeof p.desc(1), 'string');
});

test('landmarks are counted once per city and written on flush', () => {
  const s = store(), m = createHavocMeta(s);
  m.setTotal('nyc', 3);
  assert.equal(m.markLandmark('nyc', 'Chrysler Building'), true);
  assert.equal(m.markLandmark('nyc', 'Chrysler Building'), false);
  assert.equal(m.markLandmark('nyc', ''), false);
  assert.equal(m.markLandmark('dc', 'Chrysler Building'), true);
  assert.deepEqual(m.progress('nyc'), { done: 1, total: 3 });
  assert.equal(m.hasLandmark('nyc', 'Chrysler Building'), true);
  m.flush();
  const again = createHavocMeta(s);
  assert.deepEqual(again.progress('nyc'), { done: 1, total: 3 });
  assert.equal(again.markLandmark('nyc', 'Chrysler Building'), false);
  again.win('nyc');
  assert.equal(createHavocMeta(s).wins('nyc'), 1);
});

test('corrupt or foreign saves load as an empty ledger instead of throwing', () => {
  for (const raw of ['not json', '[]', '{"version":2,"bank":50}', '{"version":1,"bank":-4,"perks":{"hide":99,"x":1},"cities":{"NYC!":{}}}']) {
    const m = createHavocMeta(store(raw));
    assert.equal(m.bank, 0);
    assert.ok(m.perkLevel('hide') <= 3);
    assert.equal(m.perkLevel('x'), 0);
  }
  const broken = { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } };
  const m = createHavocMeta(broken);
  m.earn(10);
  assert.equal(m.persistent, false);
});

test('threat stages, elites and run payout scale with the wave', () => {
  assert.equal(threatStage(1).tag, 'THREAT I');
  assert.equal(threatStage(FINAL_WAVE).tag, 'THREAT IV');
  assert.equal(threatStage(FINAL_WAVE + 1).name, 'ENDLESS RAMPAGE');
  assert.equal(stageStarts(1), false);
  assert.equal(stageStarts(4), true);
  assert.equal(eliteCount(3, 10), 0);
  assert.equal(eliteCount(4, 10), 1);
  assert.equal(eliteCount(5, 10), 1);
  assert.ok(eliteCount(12, 10) <= 5);
  assert.equal(eliteCount(9, 0), 0);
  assert.equal(dnaForRun({}), 0);
  assert.ok(dnaForRun({ score: 30000, wave: 6, bounties: 2 }) > dnaForRun({ score: 30000, wave: 6 }));
  assert.equal(dnaForRun({ score: 0, wave: 1, victory: true }), 400);
  assert.ok(PROFILE_SAVE_KEYS.includes(HAVOC_META_KEY));
});

test('difficulty levels: hard is the army unscaled, each step down is easier on every axis, unknown ids play medium', () => {
  const { easy, medium, hard } = HAVOC_LEVELS;
  for (const k of ['count', 'hp', 'dmg', 'skill']) { assert.equal(hard[k], 1); assert.ok(easy[k] < medium[k] && medium[k] < hard[k], k); }
  assert.ok(easy.rage > medium.rage && medium.rage > hard.rage);
  assert.ok(easy.late > medium.late && medium.late > hard.late && hard.late === 0);
  assert.ok(easy.dna < medium.dna && medium.dna < hard.dna);
  assert.equal(havocLevel('nightmare'), medium); assert.equal(havocLevel('hard'), hard);
});

test('a run begins with the stomp and the beam, and has every power by its first boss', () => {
  const awake = (w) => Object.keys(POWER_WAVES).filter((id) => powerAwake(id, w));
  assert.deepEqual(awake(1), ['beam', 'stomp']);
  assert.deepEqual(powersWaking(1), []);
  assert.deepEqual([2, 3, 4, 5].map(powersWaking), [['roar'], ['charge'], ['ult'], []]);
  assert.equal(awake(4).length, 5);
  assert.equal(powerAwake('melee', 1), true);
});

test('wreckage shares a trickle of rage however much of it falls at once, and a pause banks no more than one good fall', () => {
  const w = createWreckRage(), { perSecond, bank } = WRECK_RAGE;
  let got = 0; for (let i = 0; i < 100; i++) got += w.take(6, 10); // (a hundred buildings in one frame)
  assert.equal(got, bank);
  got = 0; for (let t = 1; t <= 600; t++) got += w.take(6, 10 + t / 10);
  assert.ok(Math.abs(got - perSecond * 60) < 1e-6, String(got));
  assert.equal(w.take(100, 1000), bank);
  assert.equal(w.take(-5, 1001), 0);
});
