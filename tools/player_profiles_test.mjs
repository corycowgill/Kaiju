import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerProfiles, PROFILE_INDEX_KEY, PROFILE_PREFIX, PROFILE_SAVE_KEYS } from '../src/playerProfiles.js';
import { createPlayerHistory, HISTORY_KEY } from '../src/playerHistory.js';
import { createAchievementTracker } from '../src/achievements.js';
import { createChampionshipTour } from '../src/championshipTour.js';
import { createHavocChallenges, CHALLENGES } from '../src/havocChallenges.js';
import { createHavocMeta, PERKS } from '../src/havocRun.js';
function fixture(seed = {}) {
  const values = new Map(Object.entries(seed)); let fail = false, id = 0;
  const storage = { getItem: (key) => values.get(key) ?? null,
    setItem(key, value) { if (fail) throw Error('Quota exceeded'); values.set(key, value); }, removeItem: (key) => values.delete(key) };
  return { values, storage, fail: () => { fail = true; }, manager: () => createPlayerProfiles({ storage, now: () => 1795564800000, makeId: () => `player-${++id + 1}` }) };
}
function trophy(storage) { const t = createAchievementTracker({ storage }); t.beginRun({ mode: 'havoc', monster: 'gorrak', level: 'chicago' }); for (let i = 0; i < 10; i++) t.havoc('building'); t.endRun(); return t; }

test('migration snapshots every existing player save once, retaining original keys', () => {
  const old = Object.fromEntries(PROFILE_SAVE_KEYS.map((key) => [key, `old-${key}`]));
  const f = fixture(old), a = f.manager();
  assert.equal(a.current.name, 'Player 1');
  for (const key of PROFILE_SAVE_KEYS) { assert.equal(a.storage.getItem(key), old[key]); assert.equal(f.values.get(key), old[key]); }
  a.storage.setItem('kaiju_highscore', '42000');
  assert.equal(f.manager().storage.getItem('kaiju_highscore'), '42000');
  assert.equal(f.values.get('kaiju_highscore'), old.kaiju_highscore);
});

test('new profiles start clean and delayed old-profile writes never leak across a switch', () => {
  const f = fixture({ kaiju_highscore: '1000' }), a = f.manager(), bId = a.create('Sam');
  const tracker = trophy(a.storage); a.switchTo(bId); const b = f.manager();
  assert.equal(b.storage.getItem('kaiju_achievements_v1'), null); assert.equal(b.storage.getItem('kaiju_highscore'), null);
  a.storage.setItem('kaiju_highscore', '5000'); tracker.flush();
  b.storage.setItem('kaiju_highscore', '40'); b.switchTo(a.id);
  assert.equal(f.manager().storage.getItem('kaiju_highscore'), '5000');
  assert.equal(createAchievementTracker({ storage: f.manager().storage }).summary().unlocked, 1);
  assert.equal(b.storage.getItem('kaiju_highscore'), '40');
});

test('actual achievements, challenge medals, Tour belts and history are isolated and restored', () => {
  const f = fixture(), a = f.manager(); trophy(a.storage);
  const tour = createChampionshipTour({ storage: a.storage }), p = tour.prepare(); tour.start(p.ticket); tour.finish(p.ticket, { winner: 'player', playerFalls: 2, rivalFalls: 0, time: 40 });
  const c = createHavocChallenges({ storage: a.storage }), m = c.prepare(CHALLENGES[0].id); c.start(m.ticket); c.finish(m.ticket, { won: true, time: 20, score: 42 });
  const h = createPlayerHistory({ storage: a.storage }); h.begin({ mode: 'havoc', fighter: 'gorrak', city: 'chicago' }); h.finish('won');
  const bId = a.create('Other'); a.switchTo(bId); const b = f.manager();
  assert.equal(createAchievementTracker({ storage: b.storage }).summary().unlocked, 0);
  assert.equal(createChampionshipTour({ storage: b.storage }).progress().belts, 0);
  assert.equal(createHavocChallenges({ storage: b.storage }).summary().completed, 0);
  assert.equal(createPlayerHistory({ storage: b.storage }).summary().played, 0);
  b.switchTo(a.id); const restored = f.manager().storage;
  assert.equal(createChampionshipTour({ storage: restored }).progress().belts, 1);
  assert.equal(createHavocChallenges({ storage: restored }).summary().gold, 1);
  assert.equal(createPlayerHistory({ storage: restored }).summary().played, 1);
});

test('rename validation, eight-player cap, and inactive-only deletion preserve other careers', () => {
  const f = fixture(), a = f.manager(); a.rename('  🦖 Alex  '); assert.equal(a.current.name, '🦖 Alex');
  assert.throws(() => a.create(' ')); assert.throws(() => a.create('🦖 Alex')); assert.throws(() => a.switchTo('missing'));
  assert.throws(() => a.remove(a.id));
  for (let i = 0; i < 7; i++) a.create(`Player ${i + 2}`);
  assert.equal(a.list().length, 8); assert.throws(() => a.create('Nine'));
  const removed = a.list()[1].id; a.remove(removed); assert.equal(a.list().length, 7); assert.equal(f.values.has(PROFILE_PREFIX + removed), false);
  assert.equal(f.manager().current.name, '🦖 Alex');
});

test('independent tabs merge metadata and bound adapters preserve unrelated save keys', () => {
  const f = fixture(), a = f.manager(), otherTab = f.manager();
  const id = a.create('New'); otherTab.rename('Renamed'); assert.ok(otherTab.list().some((p) => p.id === id));
  a.storage.setItem('kaiju_highscore', '100'); otherTab.storage.setItem('kaijuLevel', 'nyc');
  assert.equal(a.storage.getItem('kaiju_highscore'), '100'); assert.equal(a.storage.getItem('kaijuLevel'), 'nyc');
  a.switchTo(id); assert.throws(() => otherTab.remove(id));
});

test('failed storage keeps session progress, forbids switching and leaves old saves untouched', () => {
  const f = fixture({ kaiju_highscore: '12' }), a = f.manager(); f.fail();
  assert.throws(() => a.storage.setItem('kaiju_highscore', '50'));
  assert.equal(a.persistent, false); assert.equal(a.storage.getItem('kaiju_highscore'), '50'); assert.throws(() => a.create('New'));
  assert.equal(f.values.get('kaiju_highscore'), '12');
  const blocked = createPlayerProfiles({ storage: { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } } });
  assert.equal(blocked.persistent, false); assert.equal(trophy(blocked.storage).summary().unlocked, 1);
});

test('corrupt indexes and profile blobs never overwrite the saved original data', () => {
  const f = fixture({ [PROFILE_INDEX_KEY]: '{bad', kaiju_highscore: '88' }); const a = f.manager();
  assert.equal(a.persistent, false); assert.equal(a.storage.getItem('kaiju_highscore'), '88'); assert.equal(f.values.get(PROFILE_INDEX_KEY), '{bad');
  const invalidName = fixture({ [PROFILE_INDEX_KEY]: JSON.stringify({ version: 1, active: 'p', profiles: [{ id: 'p', name: 123, created: 0 }] }) });
  assert.equal(invalidName.manager().persistent, false);
  const ok = fixture(), b = ok.manager(); ok.values.set(PROFILE_PREFIX + b.id, '{bad');
  assert.equal(b.storage.getItem('kaiju_highscore'), null); assert.equal(b.persistent, false); assert.equal(ok.values.get(PROFILE_PREFIX + b.id), '{bad');
});

test('history records complete results once, active time, final falls/medal and real dates', () => {
  const f = fixture(), s = f.manager().storage; let at = 1795564800000;
  const h = createPlayerHistory({ storage: s, now: () => at });
  h.begin({ mode: 'challenge', fighter: 'gorrak', city: 'chicago', mission: 'Demolition Run' });
  h.advance(10, 42, 1); h.advance(-1, 100, 9); at += 20000;
  const r = h.finish('won', { medal: 3, score: 1200 });
  assert.equal(r.seconds, .25); assert.equal(r.medal, 3); assert.equal(r.ended, at); assert.equal(r.started, at - 20000);
  assert.equal(h.finish('lost'), null); assert.equal(h.summary().wins, 1);
  h.begin({ mode: 'title', fighter: 'mecha', city: 'dc' }); h.finish('lost', { playerFalls: 1, rivalFalls: 2, seconds: 99 });
  const restored = createPlayerHistory({ storage: s }); assert.equal(restored.recent()[0].rivalFalls, 2); assert.equal(restored.summary().played, 2);
});

test('quits and reloads are distinct from losses; interrupted runs recover just once', () => {
  const f = fixture(), s = f.manager().storage, h = createPlayerHistory({ storage: s });
  h.begin({ mode: 'vs' }); h.finish('left'); h.begin({ mode: 'havoc' }); h.advance(.1, 50, 3); h.flush();
  const loaded = createPlayerHistory({ storage: s }); assert.equal(loaded.recent()[0].outcome, 'interrupted'); assert.equal(loaded.recent()[0].score, 50);
  assert.deepEqual(loaded.summary(), { played: 2, wins: 0, losses: 0, seconds: .1 });
  assert.equal(createPlayerHistory({ storage: s }).summary().played, 2);
  loaded.begin({ mode: 'havoc' }); loaded.cancel();
  assert.equal(createPlayerHistory({ storage: s }).summary().played, 2, 'failed loading grants no history result');
});

test('history caps recent results at 100 while keeping lifetime totals', () => {
  const f = fixture(), h = createPlayerHistory({ storage: f.manager().storage });
  for (let i = 0; i < 105; i++) { h.begin({ mode: i % 2 ? 'tour' : 'lone' }); h.finish(i % 2 ? 'lost' : 'won'); }
  assert.equal(h.recent().length, 100); assert.equal(h.summary().played, 105); assert.equal(h.summary().wins, 53);
});

test('invalid history is contained and unavailable storage still permits recording', () => {
  const f = fixture({ [HISTORY_KEY]: '{bad' }); const h = createPlayerHistory({ storage: f.manager().storage });
  assert.equal(h.begin({ mode: 'invalid' }), false); h.begin({ mode: 'havoc' }); h.finish('won'); assert.equal(h.summary().wins, 1);
  const blocked = createPlayerHistory(); blocked.begin({ mode: 'havoc' }); blocked.finish('lost'); assert.equal(blocked.persistent, false); assert.equal(blocked.summary().losses, 1);
});

// (two tabs of the game: the idle one, closed or put away, wrote back what it had read when it was opened)
test('a tab that changed nothing never writes over what another tab has earned', () => {
  const f = fixture(), idle = f.manager(), play = f.manager();
  const old = { tour: createChampionshipTour({ storage: idle.storage }), hc: createHavocChallenges({ storage: idle.storage }), log: createPlayerHistory({ storage: idle.storage }) };
  const tour = createChampionshipTour({ storage: play.storage }), hc = createHavocChallenges({ storage: play.storage }), log = createPlayerHistory({ storage: play.storage });
  const { ticket } = tour.prepare(); tour.start(ticket); tour.finish(ticket, { winner: 'player', playerFalls: 2, rivalFalls: 0, time: 90 });
  const m = hc.prepare(CHALLENGES[0].id); hc.start(m.ticket); hc.finish(m.ticket, { won: true, time: 10, score: 5 });
  log.begin({ mode: 'havoc', fighter: 'mecha', city: 'nyc' }); log.finish('won', { score: 9 });
  old.tour.flush(); old.hc.flush(); old.log.flush();
  const s = f.manager().storage;
  assert.equal(createChampionshipTour({ storage: s }).progress().belts, 1);
  assert.equal(createHavocChallenges({ storage: s }).summary().completed, 1);
  assert.equal(createPlayerHistory({ storage: s }).recent().length, 1);
});

// (both tabs busy: each used to write back the save as it had read it, with its own changes in it and the other's gone)
test('two tabs that both earn keep what both have earned: DNA, perks, landmarks and wins', () => {
  const f = fixture(); createHavocMeta(f.manager().storage).earn(1000);
  const a = createHavocMeta(f.manager().storage), b = createHavocMeta(f.manager().storage), read = () => createHavocMeta(f.manager().storage);
  b.earn(5000); a.earn(10);
  assert.equal(read().bank, 6010); assert.equal(a.bank, 6010);
  a.markLandmark('chicago', 'Willis Tower'); b.markLandmark('chicago', 'Aon Center'); b.markLandmark('nyc', 'One57'); a.flush(); b.flush(); a.win('chicago'); b.win('chicago');
  assert.ok(read().hasLandmark('chicago', 'Willis Tower') && read().hasLandmark('chicago', 'Aon Center') && read().hasLandmark('nyc', 'One57'));
  assert.equal(read().wins('chicago'), 2);
  // the same level bought in both: paid for once, the second click is refused (its price has gone up), and then buys the next
  const p = PERKS.find((x) => x.costs.length > 1), before = read().bank;
  assert.equal(a.buy(p.id), true); assert.equal(b.buy(p.id), false);
  assert.equal(read().perkLevel(p.id), 1); assert.equal(read().bank, before - p.costs[0]);
  assert.equal(b.buy(p.id), true); assert.equal(read().perkLevel(p.id), 2); assert.equal(read().bank, before - p.costs[0] - p.costs[1]);
});
test('a save that failed keeps its earnings for the next one, and is not counted twice', () => {
  const values = new Map(); let full = false;
  const storage = { getItem: (k) => values.get(k) ?? null, setItem(k, v) { if (full) throw Error('Quota exceeded'); values.set(k, v); } };
  const a = createHavocMeta(storage), b = createHavocMeta(storage);
  a.earn(100); full = true; a.earn(50); full = false; b.earn(7); a.earn(1);
  assert.equal(createHavocMeta(storage).bank, 158); a.flush(); b.flush(); assert.equal(createHavocMeta(storage).bank, 158);
});
test('trophies, belts, medals and runs of two busy tabs are all kept', () => {
  const f = fixture(), tabs = [f.manager(), f.manager()], last = () => f.manager().storage;
  const t = tabs.map((m) => createAchievementTracker({ storage: m.storage }));
  t[0].beginRun({ mode: 'havoc', monster: 'gorrak', level: 'chicago' }); t[1].beginRun({ mode: 'havoc', monster: 'mecha', level: 'nyc' });
  for (let i = 0; i < 6; i++) { t[0].havoc('building'); t[1].havoc('building'); }
  t[1].havoc('combo', 9); t[0].havoc('combo', 4); t[0].endRun(); t[1].endRun(); t[0].beginRun({ mode: 'havoc', monster: 'gorrak', level: 'chicago' }); t[0].havoc('building'); t[0].endRun();
  const saved = JSON.parse(last().getItem('kaiju_achievements_v1'));
  assert.equal(saved.stats['h.buildings'], 13); assert.equal(saved.stats['h.combo'], 9);
  assert.deepEqual([...saved.sets.roster].sort(), ['gorrak', 'mecha']); assert.deepEqual([...saved.sets.cities].sort(), ['chicago', 'nyc']);

  const [ta, tb] = tabs.map((m) => createChampionshipTour({ storage: m.storage })), win = { winner: 'player', playerFalls: 2, rivalFalls: 0, time: 90 };
  const run = (tour, r = win) => { const { ticket } = tour.prepare(); tour.start(ticket); return tour.finish(ticket, r); };
  assert.equal(run(tb).belts, 1); assert.equal(run(tb).belts, 2);
  const late = run(ta); // (the first stage, fought here while the other tab was two belts on)
  assert.equal(late.won, true); assert.equal(late.belts, 2);
  const tour = createChampionshipTour({ storage: last() }).progress(); assert.equal(tour.belts, 2); assert.deepEqual(tour.attempts.slice(0, 2), [2, 1]);

  const [ca, cb] = tabs.map((m) => createHavocChallenges({ storage: m.storage })), [m0, m1] = CHALLENGES;
  const play = (c, m, time) => { const { ticket } = c.prepare(m.id); c.start(ticket); return c.finish(ticket, { won: true, time, score: 5 }); };
  play(cb, m1, m1.gold); play(cb, m0, m0.silver); play(ca, m0, m0.gold);
  const c = createHavocChallenges({ storage: last() }); assert.equal(c.summary().completed, 2); assert.equal(c.record(m0.id).medal, 3); assert.equal(c.record(m0.id).bestTime, m0.gold); assert.equal(c.record(m0.id).attempts, 2);
  play(cb, m0, m0.silver); assert.equal(createHavocChallenges({ storage: last() }).record(m0.id).bestTime, m0.gold);
});
test('a run played while another tab is opened is one run, with its real end', () => {
  const f = fixture(); let clock = 1000; const open = () => createPlayerHistory({ storage: f.manager().storage, now: () => ++clock, makeId: () => `run-${++clock}` });
  const a = open(); a.begin({ mode: 'havoc', fighter: 'mecha', city: 'nyc' }); a.advance(0.2, 10, 1); a.flush();
  const b = open(); // (it takes the run it finds under way for one that was cut off)
  b.begin({ mode: 'title', fighter: 'gorrak', city: 'chicago' }); b.finish('won', { seconds: 60 });
  a.finish('won', { score: 900, seconds: 300 });
  const h = open(); assert.deepEqual(h.recent().map((r) => [r.mode, r.outcome]), [['havoc', 'won'], ['title', 'won']]);
  assert.deepEqual(h.summary(), { played: 2, wins: 2, losses: 0, seconds: 360 });
  // a tab with nothing of its own under way leaves the other's run standing: closed badly, it still counts as cut off
  const c = open(), d = open(); d.begin({ mode: 'havoc', fighter: 'mecha', city: 'sf' }); c.begin({ mode: 'havoc', fighter: 'mecha', city: 'dc' }); d.flush(); c.finish('lost');
  assert.equal(JSON.parse(f.manager().storage.getItem(HISTORY_KEY)).active?.city, 'sf');
});
// (the profile keeps what it could not store, and hands it back: taken for another tab's save, it was added again and again)
for (const [name, make] of [['storage that is blocked', () => ({ storage: createPlayerProfiles({}).storage, full() {} })],
  ['storage that is full', () => { const f = fixture(), m = f.manager(); return { storage: m.storage, full: f.fail }; }],
  ['a profile removed in another tab', () => { const f = fixture(), a = f.manager(), id = a.create('Sam'); a.switchTo(id); const m = f.manager(); return { storage: m.storage, full: () => { a.switchTo('player-1'); f.manager().remove(id); } }; }]]) {
  test(`everything counts once with ${name}`, () => {
    const { storage, full } = make(); full();
    const meta = createHavocMeta(storage), t = createAchievementTracker({ storage }), tour = createChampionshipTour({ storage }), hc = createHavocChallenges({ storage }), log = createPlayerHistory({ storage });
    for (let i = 0; i < 5; i++) {
      meta.earn(100); meta.win('nyc');
      t.beginRun({ mode: 'havoc', monster: 'gorrak', level: 'chicago' }); t.havoc('building'); t.havoc('kill', 'tank'); t.endRun();
      const a = tour.prepare(); tour.start(a.ticket); tour.cancel(a.ticket);
      const b = hc.prepare(CHALLENGES[0].id); hc.start(b.ticket); hc.finish(b.ticket, { won: false, time: 10, score: 1 });
      log.begin({ mode: 'havoc', fighter: 'mecha', city: 'nyc' }); log.finish('won', { seconds: 10 }); log.flush();
    }
    assert.equal(meta.bank, 500); assert.equal(meta.wins('nyc'), 5); assert.equal(tour.progress().attempts[0], 5); assert.equal(hc.record(CHALLENGES[0].id).attempts, 5);
    assert.deepEqual(log.summary(), { played: 5, wins: 5, losses: 0, seconds: 50 }); assert.equal(log.recent().length, 5);
    assert.equal(t.progress({ id: '-', stat: 'h.buildings', goal: 1e9 }), 5); assert.equal(t.progress({ id: '-', stat: 'h.tanks', goal: 1e9 }), 5);
    for (const k of ['tridon', 'mecha', 'rimehorn']) { tour.select(k); hc.selectFighter(k); assert.equal(tour.selected, k); assert.equal(hc.fighter, k); }
  });
}
test('the first fighter picked stands, whatever another tab has picked since both were opened', () => {
  const f = fixture(), a = f.manager().storage, b = f.manager().storage, ta = createChampionshipTour({ storage: a }), tb = createChampionshipTour({ storage: b }), ca = createHavocChallenges({ storage: a }), cb = createHavocChallenges({ storage: b });
  tb.select('tridon'); ta.select('mecha'); assert.equal(ta.selected, 'mecha'); assert.equal(createChampionshipTour({ storage: f.manager().storage }).selected, 'mecha');
  cb.selectFighter('tridon'); ca.selectFighter('mecha'); assert.equal(ca.fighter, 'mecha');
});
test('runs stay in the order they were played when the clock is set back', () => {
  const f = fixture(); let clock = 1e6, id = 0; const open = () => createPlayerHistory({ storage: f.manager().storage, now: () => ++clock, makeId: () => `run-${++id}` });
  const run = (h, city) => { h.begin({ mode: 'havoc', fighter: 'mecha', city }); h.finish('won'); };
  const a = open(); run(a, 'nyc'); run(a, 'dc'); clock = 10; run(open(), 'sf');
  assert.deepEqual(open().recent().map((r) => r.city), ['sf', 'dc', 'nyc']);
});
test('a tab of the game from before, writing its old state back, takes nothing from this one', () => {
  const f = fixture(), key = 'kaiju_havoc_meta_v1', s = f.manager().storage; createHavocMeta(s).earn(1000);
  const keys = PROFILE_SAVE_KEYS.filter((k) => s.getItem(k)), old = Object.fromEntries(keys.map((k) => [k, s.getItem(k)]));
  const m = createHavocMeta(s), t = createAchievementTracker({ storage: s }); t.beginRun({ mode: 'havoc', monster: 'gorrak', level: 'chicago' }); for (let i = 0; i < 9; i++) t.havoc('building'); t.flush();
  m.earn(5000); const p = PERKS[0]; assert.equal(m.buy(p.id), true); m.win('nyc'); const bank = m.bank;
  for (const k of keys) s.setItem(k, old[k]); s.setItem('kaiju_achievements_v1', JSON.stringify({ version: 1, stats: { 'h.buildings': 1 }, unlocked: {}, sets: {} }));
  m.earn(10); t.havoc('building'); t.endRun();
  const n = createHavocMeta(f.manager().storage); assert.equal(n.bank, bank + 10); assert.equal(n.perkLevel(p.id), 1); assert.equal(n.wins('nyc'), 1);
  assert.equal(JSON.parse(s.getItem('kaiju_achievements_v1')).stats['h.buildings'], 10);
});

test('saves and backups made under the two old fighter keys keep every trophy, belt, medal and pick', () => {
  const old = (text) => text.replaceAll('gorrak', 'godzilla').replaceAll('tridon', 'ghidorah');
  const f = fixture(), a = f.manager(); trophy(a.storage);
  const tour = createChampionshipTour({ storage: a.storage }), p = tour.prepare(); tour.start(p.ticket); tour.finish(p.ticket, { winner: 'player', playerFalls: 2, rivalFalls: 0, time: 40 });
  createHavocChallenges({ storage: a.storage }).selectFighter('tridon');
  const h = createPlayerHistory({ storage: a.storage }); h.begin({ mode: 'havoc', fighter: 'gorrak', city: 'chicago' }); h.finish('won');
  a.storage.setItem('kaijuMenuPick', JSON.stringify({ mode: 'title', monster: 'tridon', rival: 'gorrak' }));
  const check = (s) => {
    assert.deepEqual(JSON.parse(s.getItem('kaiju_achievements_v1')).sets.roster, ['gorrak']);
    const t = createChampionshipTour({ storage: s }); t.select('gorrak'); assert.equal(t.progress().belts, 1);
    assert.equal(createHavocChallenges({ storage: s }).fighter, 'tridon');
    assert.equal(JSON.parse(s.getItem('kaiju_history_v1')).recent[0].fighter, 'gorrak');
    assert.deepEqual(JSON.parse(s.getItem('kaijuMenuPick')), { mode: 'title', monster: 'tridon', rival: 'gorrak' });
  };
  const key = PROFILE_PREFIX + a.id, backup = old(a.backup()), saved = old(f.values.get(key));
  assert.match(saved, /godzilla/); assert.match(backup, /ghidorah/);
  f.values.set(key, saved); check(f.manager().storage);                       // a profile saved before the rename
  const b = f.manager(); b.switchTo(b.restoreBackup(backup, 'Restored')); check(f.manager().storage); // a backup file
  check(fixture(JSON.parse(saved)).manager().storage);                        // saves from before profiles existed
});
