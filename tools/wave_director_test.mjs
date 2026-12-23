import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BuildingGrid } from '../src/buildingGrid.js';
import { wavePlan, scriptWave, endlessScale, formationSlots, placeGroup, pickAxis, WAVE_KINDS, AIR_KINDS, NEW_KINDS, KIND_CAP } from '../src/waveDirector.js';
import { HAVOC_LEVELS, FINAL_WAVE } from '../src/havocRun.js';
import { TRANSLATION_MESSAGES } from '../src/i18n.js';
globalThis.window = { innerWidth: 1440, innerHeight: 900 };
globalThis.location = { search: '?q=low' };
globalThis.localStorage = { getItem: () => null };
const { Tank, Helicopter, Jet, Artillery } = await import('../src/enemies.js');
const { Juggernaut, Drone, MissileCarrier, ShockTruck, VARIANT_CLASSES, CARRIER_SALVO, SHOCK_SLOW_TIME, SHOCK_RANGE } = await import('../src/enemyVariants.js');

function arena() {
  const shots = [], calls = [];
  const note = (name) => (...args) => calls.push([name, ...args]);
  const world = { time: 0, enemies: [], bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, buildingGrid: new BuildingGrid(),
    militarySkill: () => 0.6, spawnShell: (p, d, type) => shots.push({ p: p.clone(), d: d.clone(), type }),
    spawnArtilleryShell() {}, onMilitaryHit() {}, spawnMuzzleFlash() {}, spawnHitPulse() {}, spawnExplosion() {}, spawnSparks() {}, spawnShockwave() {}, shake() {},
    onTankKilled: note('tank'), onHeliKilled: note('heli'), onArtilleryKilled: note('artillery'), onVariantKilled: note('variant'),
    onDroneKilled: note('droneKilled'), onDroneStrike: note('droneStrike'), onShockStrike: note('shock') };
  return { world, shots, calls };
}
const run = (units, w, seconds, target, hz = 60) => {
  for (let i = 0; i < seconds * hz; i++) { w.time += 1 / hz; for (const e of [].concat(units)) e.update(1 / hz, w, typeof target === 'function' ? target(w.time) : target); }
};
const kinds = (plan) => new Set(plan.groups.map((g) => g.kind));

test('every wave is a valid drop on every difficulty, in the campaign and far into endless', () => {
  for (const [id, level] of Object.entries(HAVOC_LEVELS)) for (let n = 1; n <= 60; n++) for (const reinforce of [false, true]) {
    const plan = wavePlan(n, { count: level.count, reinforce });
    assert.equal(plan.wave, n);
    assert.ok(reinforce || plan.groups.length > 0, `${id} wave ${n} sends something`);
    const totals = Object.fromEntries(WAVE_KINDS.map((k) => [k, 0]));
    for (const g of plan.groups) {
      assert.ok(WAVE_KINDS.includes(g.kind), g.kind);
      assert.ok(Number.isInteger(g.n) && g.n > 0, `${id} wave ${n} ${g.kind} x${g.n}`);
      assert.ok(Number.isFinite(g.bearing) && g.range >= 80 && g.range <= 260);
      assert.ok(['column', 'wedge', 'line', 'wing', 'pair', 'swarm'].includes(g.form));
      if (g.form === 'wing' || g.form === 'pair') assert.ok(AIR_KINDS.includes(g.kind) && (reinforce || g.n >= 2));
      totals[g.kind] += g.n;
    }
    assert.deepEqual(plan.totals, totals);
    for (const k of WAVE_KINDS) assert.ok(totals[k] <= KIND_CAP[k], `${id} wave ${n}: ${totals[k]} ${k}`);
    // (a squad is five soldiers) nothing a phone cannot run
    const actors = Object.entries(totals).reduce((s, [k, v]) => s + v * (k === 'soldier' ? 5 : 1), 0);
    assert.ok(actors <= 175, `${id} wave ${n}: ${actors} actors`);
    assert.equal(plan.boss, n % 4 === 0 && !reinforce, `boss beat on wave ${n}`);
    if (!reinforce) assert.ok(totals.tank >= 1, 'a tank objective always has a tank to count');
  }
});

test('the run escalates: something new every two or three waves, on every difficulty', () => {
  const firstSeen = (level) => {
    const seen = {};
    for (let n = 1; n <= FINAL_WAVE; n++) for (const k of kinds(wavePlan(n, { count: level.count }))) seen[k] ??= n;
    return seen;
  };
  for (const level of Object.values(HAVOC_LEVELS)) {
    assert.deepEqual(firstSeen(level), { tank: 1, heli: 1, soldier: 1, mech: 2, arty: 2, jet: 3, jugg: 5, drone: 6, barrage: 9, emp: 10 });
  }
  // What each wave announces: a new unit or a new way of fighting, never more than three waves apart
  const news = [];
  for (let n = 1; n <= FINAL_WAVE; n++) { const p = wavePlan(n); if (p.intro || p.hint || p.boss) news.push(n); }
  assert.deepEqual(news, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual([2, 3, 5, 6, 9, 10].map((n) => wavePlan(n).intro), ['ROCKET TEAMS', 'GUNSHIP WINGS', 'JUGGERNAUT TANKS', 'KAMIKAZE DRONES', 'MISSILE CARRIERS', 'SHOCK TRUCKS']);
  const names = [1, 2, 3, 5, 6, 7, 9, 10, 11].map((n) => wavePlan(n).name);
  assert.equal(new Set(names).size, names.length, 'every non-boss wave of the campaign has its own name');
  // Behaviours: rocket teams on both flanks (2), wings and pairs (3), a screen in front of the heavies and the guns (5),
  // two opposite forces (7), all four sides (11)
  const w2 = wavePlan(2).groups.filter((g) => g.rpg);
  assert.ok(w2.length === 2 && Math.abs(Math.abs(w2[0].bearing - w2[1].bearing) - Math.PI) < 1e-9);
  assert.ok(wavePlan(3).groups.some((g) => g.kind === 'heli' && g.form === 'wing' && g.n === 3) && wavePlan(3).groups.some((g) => g.kind === 'jet' && g.form === 'pair'));
  assert.ok(!wavePlan(1).groups.some((g) => g.form === 'wing' || g.form === 'pair'));
  const range = (n, kind) => wavePlan(n).groups.find((g) => g.kind === kind && g.bearing === 0).range;
  assert.ok(range(5, 'tank') < range(5, 'jugg') && range(5, 'jugg') < range(5, 'arty'));
  const wedges = wavePlan(7).groups.filter((g) => g.kind === 'tank').map((g) => g.bearing);
  assert.ok(wedges.length === 2 && Math.abs(Math.abs(wedges[0] - wedges[1]) - Math.PI) < 1e-9);
  assert.equal(new Set(wavePlan(11).groups.filter((g) => g.kind === 'tank').map((g) => Math.round(g.bearing * 100))).size, 4);
  // An easy run still meets one of each new unit; nothing is announced twice
  for (const [n, k] of [[5, 'jugg'], [6, 'drone'], [9, 'barrage'], [10, 'emp']]) assert.ok(wavePlan(n, { count: HAVOC_LEVELS.easy.count }).totals[k] >= 1);
  for (let n = FINAL_WAVE + 1; n <= 40; n++) { const p = wavePlan(n); assert.equal(p.intro, ''); assert.equal(p.hint, ''); }
  assert.equal(wavePlan(5, { reinforce: true }).intro, '');
});

test('difficulty scales the drop, reinforcements are half of it from the other side, endless keeps growing', () => {
  const size = (p) => Object.values(p.totals).reduce((a, b) => a + b, 0);
  for (let n = 1; n <= FINAL_WAVE; n++) {
    const easy = wavePlan(n, { count: HAVOC_LEVELS.easy.count }), medium = wavePlan(n, { count: HAVOC_LEVELS.medium.count }), hard = wavePlan(n, { count: HAVOC_LEVELS.hard.count });
    assert.ok(size(easy) <= size(medium) && size(medium) <= size(hard), `wave ${n}`);
    if (n >= 3) assert.ok(size(easy) < size(hard), `wave ${n} is smaller on easy`);
    const again = wavePlan(n, { reinforce: true });
    assert.ok(size(again) < size(hard) * 0.7 && size(again) > 0);
    assert.equal(again.boss, false);
    const first = hard.groups.find((g) => g.kind === 'tank'), back = again.groups.find((g) => g.kind === 'tank');
    if (back) assert.ok(Math.abs(back.bearing - first.bearing - Math.PI) < 1e-9);
  }
  // The campaign grows (boss waves are an escort, so compare like with like)
  const fights = [1, 2, 3, 5, 6, 7, 9, 10, 11].map((n) => size(wavePlan(n)));
  for (let i = 1; i < fights.length; i++) assert.ok(fights[i] >= fights[i - 1], `wave sizes ${fights}`);
  // Endless: the late waves in turn, a boss every fourth, each lap larger until the caps
  assert.deepEqual([13, 14, 15, 16, 17, 18, 19, 20, 21].map(scriptWave), [9, 10, 11, 8, 7, 6, 5, 12, 9]);
  assert.equal(endlessScale(12), 1);
  for (let n = 13; n < 40; n++) assert.ok(endlessScale(n + 1) >= endlessScale(n));
  assert.ok(size(wavePlan(13)) > size(wavePlan(9)) && size(wavePlan(21)) > size(wavePlan(13)));
  assert.ok(size(wavePlan(31)) >= size(wavePlan(21)));
  for (const n of [13, 17, 22, 35]) assert.ok(NEW_KINDS.some((k) => wavePlan(n).totals[k] > 0), `endless wave ${n} keeps the late units`);
});

test('formations: a column is a file, a wedge and a wing a V behind their leader, a line abreast', () => {
  const col = formationSlots('column', 5, 13);
  assert.ok(col.every((s, i) => s.x === 0 && s.z === i * 13));
  const wedge = formationSlots('wedge', 5, 12);
  assert.deepEqual(wedge[0], { x: 0, z: 0 });
  assert.ok(wedge[1].x === -wedge[2].x && wedge[1].z === wedge[2].z && wedge[3].z > wedge[1].z && Math.abs(wedge[3].x) > Math.abs(wedge[1].x));
  const line = formationSlots('line', 4, 10);
  assert.ok(line.every((s) => s.z === 0) && line[0].x === -15 && line[3].x === 15);
  for (const form of ['column', 'wedge', 'line', 'wing', 'pair', 'swarm']) {
    const slots = formationSlots(form, 8, 12);
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) assert.ok(Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z) > 5, `${form}: units do not stack`);
  }
});

test('placement: formations face the kaiju from their bearing, slide onto open ground, and stay in the city', () => {
  const open = { kx: 10, kz: -20, axis: 0, ok: () => true, free: () => true };
  const col = placeGroup({ kind: 'tank', n: 5, form: 'column', bearing: 0, range: 150 }, open);
  assert.ok(col.every((s, i) => s.placed && Math.abs(s.x - (10 + 150 + i * 7.5)) < 1e-9 && Math.abs(s.z + 20) < 1e-9), 'a column stands in file, straight out along the axis');
  const flank = placeGroup({ kind: 'tank', n: 3, form: 'line', bearing: Math.PI / 2, range: 100 }, open);
  assert.ok(flank.every((s) => Math.abs(s.z - 80) < 1e-9), 'a group on the left bearing stands a quarter turn round');
  // A street 14 u wide along x at z = 18, buildings everywhere else: the column finds it
  const street = { ...open, kx: 0, kz: 0, free: (x, z) => Math.abs(z - 18) < 7 };
  const found = placeGroup({ kind: 'tank', n: 5, form: 'column', bearing: 0, range: 150 }, street);
  assert.ok(found.every((s) => s.placed && Math.abs(s.z - 18) < 1e-9));
  // Aircraft ignore buildings; a group with no ground at all reports it (the caller drops those anywhere it can)
  assert.ok(placeGroup({ kind: 'heli', n: 3, form: 'wing', bearing: 0, range: 170 }, { ...open, free: () => false }).every((s) => s.placed));
  assert.ok(placeGroup({ kind: 'tank', n: 3, form: 'wedge', bearing: 0, range: 150 }, { ...open, ok: () => false }).every((s) => !s.placed));
  // A map edge 120 u out: the formation is pulled in rather than dropped outside
  const edge = { ...open, kx: 0, kz: 0, ok: (x) => x < 120 };
  assert.ok(placeGroup({ kind: 'tank', n: 2, form: 'line', bearing: 0, range: 150 }, edge).every((s) => s.placed && s.x < 120));
  // The axis is the side with ground to arrive on
  const axis = pickAxis(0, 0, (x) => x < 60, () => 0);
  assert.ok(Math.cos(axis) < 0.5, 'water to the east: the main force does not come out of it');
});

test('every new string has all five languages', () => {
  const have = new Set(TRANSLATION_MESSAGES.map((m) => m.source.toLowerCase()));
  const need = new Set(['NEW THREAT', 'SHOCKED', 'SLOWED', 'JUGGERNAUT DOWN', 'MISSILE CARRIER DOWN', 'SHOCK TRUCK DOWN']);
  for (let n = 1; n <= FINAL_WAVE; n++) {
    const p = wavePlan(n);
    for (const s of [p.name, p.intro, ...p.hint.split(' · ')]) if (s) need.add(s);
  }
  for (const s of need) assert.ok(have.has(s.toLowerCase()), `missing translation: ${s}`);
});

test('the Juggernaut is an armoured tank that holds its range and fires a telegraphed pair of heavy shells', () => {
  const { world, shots, calls } = arena(), target = new THREE.Vector3(0, 0, 0);
  const j = new Juggernaut(0, -200), t = new Tank(30, -200);
  world.enemies.push(j, t);
  assert.ok(j.type === 'tank' && j.variant === 'juggernaut' && j.armored === true && j.maxHp >= t.maxHp * 4 && j.speed < t.speed && j.shootRange > t.shootRange);
  run([j, t], world, 12, target);
  assert.ok(j.root.position.z < t.root.position.z - 15, 'it lags behind the tank screen');
  run(j, world, 30, target);
  const dist = Math.hypot(j.root.position.x, j.root.position.z);
  assert.ok(dist > 50 && dist < 140, `holds its range (${dist.toFixed(0)} u)`);
  const heavy = shots.filter((s) => s.type === 'boss');
  assert.ok(heavy.length >= 2 && heavy.length % 2 === 0 && heavy.length <= 12, `pairs of heavy shells (${heavy.length})`);
  assert.ok(heavy.every((s) => s.d.z > 0.8), 'aimed at the kaiju');
  j.damage(100, world); assert.equal(j.dead, false);
  j.damage(1000, world);
  assert.ok(j.dead && calls.some((c) => c[0] === 'tank') && calls.some((c) => c[0] === 'variant' && c[1] === j));
});

test('drones circle as a swarm, dive, and go off on the kaiju; one hit kills one, and a miss costs nothing', () => {
  const { world, calls } = arena(), target = new THREE.Vector3(0, 0, 0);
  const d = new Drone(120, 0);
  world.enemies.push(d);
  assert.ok(d.type === 'heli' && d.variant === 'drone' && d.maxHp <= 8);
  d._armT = 4;
  run(d, world, 3.5, target);
  assert.equal(d.state, 'swarm');
  assert.ok(d.root.position.y > 10 && Math.hypot(d.root.position.x, d.root.position.z) > 35, 'it circles out of reach before its dive');
  run(d, world, 8, target);
  assert.ok(d.dead && calls.filter((c) => c[0] === 'droneStrike').length === 1 && !calls.some((c) => c[0] === 'droneKilled'), 'it reached a standing kaiju: a strike, not a kill');
  // Shot down: a kill, no strike
  const b = arena(), e = new Drone(60, 0);
  b.world.enemies.push(e); e.damage(10, b.world);
  assert.ok(e.dead && b.calls.some((c) => c[0] === 'droneKilled') && !b.calls.some((c) => c[0] === 'droneStrike') && !b.calls.some((c) => c[0] === 'heli'));
  // A kaiju sprinting away is not caught in one dive
  const c = arena(), f = new Drone(70, 0);
  c.world.enemies.push(f); f._armT = 0;
  run(f, c.world, 4, (t) => new THREE.Vector3(-t * 40, 0, 0));
  assert.ok(!c.calls.some((x) => x[0] === 'droneStrike'));
});

test('a missile carrier stands off and ripples a full salvo of rockets', () => {
  const { world, shots, calls } = arena(), target = new THREE.Vector3(0, 0, 0);
  const m = new MissileCarrier(0, -230), h = new Helicopter(0, -230);
  world.enemies.push(m);
  assert.ok(m.type === 'heli' && m.variant === 'carrier' && m.maxHp > h.maxHp * 2);
  let nearest = Infinity;
  for (let i = 0; i < 30 * 60; i++) { world.time += 1 / 60; m.update(1 / 60, world, target); nearest = Math.min(nearest, Math.hypot(m.root.position.x, m.root.position.z)); }
  assert.ok(nearest > 90, `it never comes into claw range (${nearest.toFixed(0)} u)`);
  const rockets = shots.filter((s) => s.type === 'rocket');
  assert.ok(rockets.length >= CARRIER_SALVO && rockets.length % CARRIER_SALVO === 0, `whole salvos (${rockets.length})`);
  assert.ok(shots.every((s) => s.type === 'rocket'), 'no gun runs');
  m.damage(1000, world);
  assert.ok(m.dead && calls.some((c) => c[0] === 'heli') && calls.some((c) => c[0] === 'variant'));
});

test('a shock truck slows the kaiju only with a clear line, and a hit breaks its charge', () => {
  const { world, calls } = arena(), target = new THREE.Vector3(0, 0, 0);
  const s = new ShockTruck(0, -100);
  world.enemies.push(s);
  assert.ok(s.type === 'artillery' && s.variant === 'shock');
  s.cooldown = 0;
  run(s, world, 1, target);
  assert.ok(s._windup > 0 && !calls.some((c) => c[0] === 'shock'), 'it charges first');
  run(s, world, 1, target);
  const strikes = calls.filter((c) => c[0] === 'shock');
  assert.ok(strikes.length === 1 && strikes[0][1] === s && strikes[0][2] === SHOCK_SLOW_TIME);
  // A hit while it charges: no arc
  s.cooldown = 0; run(s, world, 0.5, target); assert.ok(s._windup > 0);
  s.damage(5, world); run(s, world, 1.5, target);
  assert.equal(calls.filter((c) => c[0] === 'shock').length, 1);
  // A building in the way: it holds its charge and moves for a line
  const b = arena(), blocked = new ShockTruck(0, -100);
  b.world.fireBlocked = () => true; b.world.enemies.push(blocked); blocked.cooldown = 0;
  run(blocked, b.world, 6, target);
  assert.ok(!b.calls.some((c) => c[0] === 'shock') && blocked.tactic === 'reposition');
  // Out of range it closes in
  const far = arena(), away = new ShockTruck(0, -(SHOCK_RANGE + 100));
  far.world.enemies.push(away); run(away, far.world, 3, target);
  assert.ok(away.root.position.z > -(SHOCK_RANGE + 100) + 8 && !far.calls.some((c) => c[0] === 'shock'));
  assert.ok(new Artillery(0, 0).maxHp < s.maxHp);
});

test('helicopter wings fly and strafe together; a jet pair comes in on one heading', () => {
  const { world, shots } = arena(), target = new THREE.Vector3(0, 0, 0);
  const lead = new Helicopter(0, -170), slots = formationSlots('wing', 3, 14);
  const wing = [lead, ...slots.slice(1).map((s, i) => {
    const h = new Helicopter(s.x, -170 - s.z);
    Object.assign(h, { _lead: lead, _slotX: s.x, _slotZ: s.z, _slotI: i + 1, _side: lead._side });
    return h;
  })];
  for (const h of wing) h.root.rotation.y = 0;
  world.enemies.push(...wing);
  let worst = 0, together = 0, passes = 0;
  for (let i = 0; i < 25 * 60; i++) {
    world.time += 1 / 60;
    for (const h of wing) h.update(1 / 60, world, target);
    if (i > 240) for (const h of wing.slice(1)) worst = Math.max(worst, h.root.position.distanceTo(lead.root.position));
    if (lead._passT > 0) { passes++; if (wing.every((h) => h._passT > 0)) together++; }
  }
  assert.ok(worst < 45, `wingmen stay with their leader (${worst.toFixed(0)} u)`);
  assert.ok(passes > 0 && together > passes * 0.4, `the wing makes its gun runs together (${together}/${passes})`);
  assert.ok(wing.every((h) => h._side === lead._side));
  assert.ok(shots.length > 6);
  // The leader lost: the wingmen fight on alone
  lead.damage(1000, world);
  const before = shots.length; run(wing.slice(1), world, 12, target);
  assert.ok(shots.length > before);

  const b = arena(), j1 = new Jet(0, -230), j2 = new Jet(10, -238);
  j1.passDir.set(0, 0, 1); j2.passDir.set(1, 0, 0);
  Object.assign(j2, { _lead: j1, _slotX: 10, _slotZ: 8, _slotI: 1 });
  b.world.enemies.push(j1, j2);
  let gap = 0, n = 0;
  for (let i = 0; i < 12 * 60; i++) {
    b.world.time += 1 / 60; j1.update(1 / 60, b.world, target); j2.update(1 / 60, b.world, target);
    if (i > 90) { gap = Math.max(gap, j1.root.position.distanceTo(j2.root.position)); n++; assert.equal(j2.state, j1.state); }
  }
  assert.ok(gap < 40, `the pair stays together through the pass (${gap.toFixed(0)} u)`);
  assert.ok(b.shots.filter((s) => s.type === 'jet').length >= 2);
});

test('every kind of a plan has a class, and the variants keep the type their base class is sorted by', () => {
  for (const k of NEW_KINDS) assert.equal(typeof VARIANT_CLASSES[k], 'function');
  const types = Object.fromEntries(Object.entries(VARIANT_CLASSES).map(([k, C]) => { const e = new C(0, 0); return [k, [e.type, e.variant, typeof e.cooldown, e.root.isObject3D === true]]; }));
  assert.deepEqual(types, { jugg: ['tank', 'juggernaut', 'number', true], drone: ['heli', 'drone', 'number', true], barrage: ['heli', 'carrier', 'number', true], emp: ['artillery', 'shock', 'number', true] });
});
