// Who lies and stands on broken ground, and what is let go with an old city: a wreck goes down once with its street, a kaiju stands
// by its feet and not as a tank does, one thrown on its back lies in the hollow it makes, and no piece of rubble keeps the city it fell in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import * as FIELD from '../src/groundField.js';
import { standOn, tickStand, groundY } from '../src/groundStand.js';
const { GroundField, KIND, bowl } = FIELD;
globalThis.window ||= { innerWidth: 1440, innerHeight: 900 };
globalThis.location ||= { search: '?q=low' };
globalThis.localStorage ||= { getItem: () => null };
const { Tank, Mech } = await import('../src/enemies.js'), { unitsOnGround } = await import('../src/groundUnits.js'), { bodyFalls } = await import('../src/groundFall.js'), { soleMask, FAINT, SOLE_PX } = await import('../src/kaijuFeet.js');
const { createBus, EV } = await import('../src/wrestling/events.js'), { createFighter } = await import('../src/wrestling/fighter.js'), { KaijuWrestling } = await import('../src/kaijuWrestling.js');

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const fn = (src, head) => { const i = src.indexOf(head); assert.ok(i >= 0, head); return src.slice(i, src.indexOf('\n}\n', i) + 3).replace(/^export /, ''); };
const noop = () => {};
/** A wide street with a clock, and what the game asks of a world. */
function street() {
  const field = new GroundField({ tiles: 300, surface: { at: () => KIND.ASPHALT, clear: () => 30 } }), asked = [];
  const world = { time: 1, effects: [], enemies: [], scene: {}, spawnExplosion: noop, shake: noop, spawnSmoke: noop, spawnSparks: noop, spawnShockwave: noop, isWater: (x) => x > 200 };
  const write = (o, t) => { field.now = world.time; field.stamp(bowl({ seed: 3, ...o }), { t: t ?? world.time, speed: 60 }); };
  world.ground = { field, world, heightAt: (x, z) => { field.now = world.time; return field.heightAt(x, z); }, solid: () => true, walls: () => [],
    trench(x0, z0, x1, z1, r, depth, o) { const long = Math.hypot(x1 - x0, z1 - z0); asked.push({ x0, z0, x1, z1, r, depth }); write({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r, depth, long, ax: (x1 - x0) / long, az: (z1 - z0) / long, reach: 1.6, ...o }, o.t); return true; } };
  standOn(world.ground);
  return { world, field, asked, blow: (x, z, r, depth) => write({ x, z, r, depth }), run: (s, each = noop) => { for (let t = 0; t < s; t += 1 / 60) { world.time += 1 / 60; tickStand(); each(1 / 60); } } };
}

test('a wreck goes down with its street once: it lies on the floor of the crater that opens under it, not under it', () => {
  for (const [Kind, y] of [[Tank, 0], [Mech, 0]]) {
    const S = street(), e = new Kind(0, 0), scene = new THREE.Scene(); scene.add(e.root); e.root.position.y = y;
    e._crushed = true; e.die(S.world); const w = S.world.effects[0]; assert.ok(w && w.wreck, 'it leaves a wreck');
    S.run(0.3, (dt) => w.tick(dt)); S.blow(0, 0, 9, 1.4); S.run(3, (dt) => w.tick(dt));
    const floor = groundY(0, 0), at = e.root.position.y; assert.ok(floor < -1, 'a deep crater: ' + floor);
    assert.ok(at > floor - 0.12 && at < floor + 0.75, `${Kind.name} at ${at.toFixed(2)}, the floor at ${floor.toFixed(2)}`);
    w.life = 0; w.tick(1 / 60);
  }
});
test('a tank is set down on broken ground, a kaiju among the enemies is not: its feet do that', () => {
  const S = street(), at = (type) => ({ type, kind: type, root: new THREE.Group() }), tank = at('tank'), rival = at('rival'); rival.root.position.set(1, 0.3, 0);
  S.blow(0, 0, 10, 1.4); S.run(1.5, (dt) => unitsOnGround([tank, rival], dt));
  assert.ok(tank.root.position.y < -0.9); assert.equal(rival.root.position.y, 0.3); assert.equal(rival._gs, undefined);
});
test('a kaiju thrown down leaves a hollow as long as itself, by how hard it fell: not on water, and none where nothing gives', () => {
  const S = street(), low = (x, z) => S.field.restAt(x, z);
  assert.equal(bodyFalls(S.world, 0, 0, 0, 27, 27, undefined, 1.05), true); S.run(1);
  assert.ok(low(0, 16) < -0.45 && low(0, 24) < -0.45 && low(0, 45) === 0 && low(14, 16) === 0, 'the length of the body, and no more');
  assert.equal(bodyFalls(S.world, 60, 0, 60, 18, 18), true); assert.equal(bodyFalls(S.world, -60, 0, -60, 27, 27, undefined, 0.6), true);
  const [slam, small, soft] = S.asked; assert.ok(small.r < slam.r * 0.7 && small.depth < slam.depth * 0.7 && soft.depth < slam.depth * 0.6 && soft.r === slam.r);
  assert.equal(bodyFalls(S.world, 210, 0, 210, 27, 27), false); S.world.ground.solid = () => false; assert.equal(bodyFalls(S.world, 0, 60, 0, 87, 27), false); assert.equal(S.asked.length, 3);
  assert.equal(bodyFalls({}, 0, 0, 0, 27, 27), false);
});
test('in the duel a slam and a kick lay the body into the street where it falls', () => {
  for (const [how, z, hard] of [['slam', 19, 0.6], ['kick', 30, 0.3]]) {
    const S = street(), actor = () => ({ root: new THREE.Group(), config: { stats: { melee: 50, scale: 1 } }, glb: { resetAnim: noop, mixer: { update: noop }, playOnce: noop, play: noop, melee: { punch: { name: 'punch', duration: 1, contact: 0.4 } } } });
    const me = actor(), it = actor(); it.root.position.z = z; it.root.rotation.y = Math.PI; it.onWarning = it.damage = noop;
    const w = new KaijuWrestling(S.world, me, it, { hurtPlayer: noop, feedback: noop, prompt: noop }), step = (s) => S.run(s, (dt) => w.step(dt));
    if (how === 'slam') { w.grabInput(0); step(0.35); w.grabInput(0); step(0.95); } else { w.kick(0); step(1); }
    assert.equal(S.asked.length, 1, how); const q = S.asked[0], p = it.root.position; S.run(0.5);
    assert.ok(q.z0 > p.z && q.z1 > q.z0 + 15 && Math.abs(q.x1 - p.x) < 0.1, 'from its feet to its head, away from who threw it');
    assert.ok(S.field.restAt(p.x, p.z + 15) < -hard); w.reset(); step(0.1); assert.ok(p.y <= 0);
  }
});
test('who lies on his back lies in the hollow, neither over it nor under the street', () => {
  const S = street(), P = { hp: 200, maxHp: 200, rage: 0, yaw: 0 }, glb = () => ({ root: new THREE.Group(), head: new THREE.Group(), mixer: { update: noop }, play: noop, playOnce: () => true });
  const cfg = { name: 'Test', stats: { melee: 60, speed: 1 }, beam: {}, roar: {}, charge: {} };
  const ctx = { bodyRadius: () => 12, collideRadius: () => 8, addScore: noop, resolveBuildingCollisions: noop, clampToBounds: noop, isWater: () => false, player: { ...P, control: {}, cooldowns: {} } };
  const W = { bus: createBus(), hitStop: noop, slowMo: noop, match: { state: { phase: 'fight' } }, anims: { play: () => true, stop: noop }, grapple: { canFinisher: () => false, tryFinisher: () => false, strikable: () => false } };
  const f = createFighter(ctx, W, { id: 'rival', key: 'b', cfg, glb: glb() }); f.opponent = null; f.reset(0, 0, Math.PI, 200);
  assert.equal(f.lieY, 6); // (on a whole street as ever)
  let told = null; W.bus.on(EV.KNOCKDOWN, (e) => { told = e.who; bodyFalls(S.world, 0, 0, 0, 27, 27); });
  f.knockDown('player', 'power', 0.9); S.run(1.2, (dt) => { f.intent.mash = 0; f.update(dt); f.settle(dt); });
  assert.equal(told, 'rival'); const y = f.root.position.y, mean = [5, 13, 20].reduce((s, z) => s + groundY(0, z) / 3, 0);
  assert.ok(mean < -0.3); assert.ok(Math.abs(y - (6 + mean)) < 0.05, `lies at ${y.toFixed(2)}, the hollow is ${mean.toFixed(2)}`);
  assert.ok(Math.abs(f.floor - mean) < 0.05); // (what anims.js sets its back down on)
  S.run(8, (dt) => f.update(dt)); assert.equal(f.state, 'neutral'); assert.equal(f.sink, 0); assert.ok(Math.abs(f.root.position.y) < 0.02, 'and stands on its own feet again');
});
test('who stands in a hole stands as deep as its feet say, in the same frame: only water takes its time', () => {
  const noopBus = { player: { control: {} }, isWater: () => wet, sunk: () => hole }; let wet = false, hole = 0;
  const f = { root: new THREE.Group(), isPlayer: true, ctx: noopBus, sink: 0, _wet: 0 }, wade = Object.getPrototypeOf(createFighter({ ...noopBus, bodyRadius: () => 12, collideRadius: () => 8 }, { bus: createBus(), anims: { play: () => true, stop: noop } }, { id: 'rival', key: 'b', cfg: { name: 'T', stats: { melee: 1, speed: 1 }, beam: {}, roar: {}, charge: {} }, glb: { root: new THREE.Group(), head: new THREE.Group(), mixer: { update: noop } } }))._wade;
  hole = -1.5; wade.call(f, 1 / 60); assert.equal(f.sink, 1.5); hole = -0.4; wade.call(f, 1 / 60); assert.equal(f.sink, 0.4);
  hole = 0; wet = true; wade.call(f, 1 / 60); assert.ok(f.sink > 0.05 && f.sink < 0.3, 'into the water step by step');
});
test('no piece of rubble kept for the next city names a building of the old one, and its water test goes with it', () => {
  // (the two as they stand in city.js and game.js, which want a browser: everything else they ask for is empty)
  const old = { name: 'a house of the old city' }, piece = () => ({ _of: old, traverse: noop }), flying = [piece(), piece()], box = [piece()], nil = () => [];
  const none = Object.assign(() => none, { values: nil, splice: nil, clear: noop, keys: nil, [Symbol.iterator]: () => [][Symbol.iterator]() });
  let wet = old; const kept = { _debrisPool: new Map([[{}, flying]]), _boxDebrisPool: box, _waterAt: old, setGroundWater: (f) => { wet = f; } };
  const env = new Proxy(kept, { has: (t, k) => typeof k === 'string', get: (t, k) => (k === Symbol.unscopables ? undefined : k in t ? t[k] : none), set: (t, k, v) => { if (k === '_waterAt') t[k] = v; return true; } });
  new Function('env', `with (env) { (${fn(read('src/city.js'), 'function _resetFalls() {')})(); }`)(env);
  for (const d of [...flying, ...box]) assert.equal(d._of, null);
  assert.equal(kept._waterAt, null); assert.equal(wet, null);
  const d = piece(); new Function(fn(read('src/game.js'), 'function _disposeDebris(d) {') + 'return _disposeDebris;')()(d); assert.equal(d._of, null);
  // (...nor does a mark of a power, put away with its old ground)
  const mark = { on: true, ground: old, mesh: { parent: null } }; new Function('_decals', fn(read('src/kaijuPowers.js'), 'function _dropDecals() {') + '_dropDecals();')([mark]); assert.equal(mark.ground, null);
});
test('time never runs backward, whatever the browser stamps on the first frame after a hidden tab', () => {
  const line = read('src/game.js').match(/function _frame\(now\) \{\n(  const dtRaw = .*)\n/)[1], dt = new Function('now', 'last', line + '\nreturn dtRaw;');
  assert.equal(dt(1000, 1002.3), 0); assert.ok(Math.abs(dt(1016, 1000) - 0.016) < 1e-9);
});

test('the rehearsal behind the loading screen plays every kind of blow through, with a sole as the feet make them', () => {
  const src = read('src/groundDamage.js'), at = src.indexOf('  _rehearse() {'), body = src.slice(at, src.indexOf('\n  }\n', at) + 4);
  const names = { ...FIELD, soleMask, FAINT, SOLE_PX, lookSunDir: () => ({ x: 0.4, y: 0.8, z: 0.4 }) };
  new Function(...Object.keys(names), `let _rehearsed = false; ({ ${body} })._rehearse();`)(...Object.values(names)); // (it throws what the game would only warn of)
});
