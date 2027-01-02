// Water in a crater (src/groundPools.js) and the main that bursts for it (src/city.js breakMain): how high it stands is the clock's
// alone, it stays in the hole it came up in, and no more than three run at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { GroundField, KIND, bowl } = await import('../src/groundField.js');
const { GroundPools, levelOf, basin, burstAt, LIVE } = await import('../src/groundPools.js');

/** A street with real craters in it: [x, z, r, depth]. */
const street = (holes, kindAt = () => KIND.ASPHALT) => {
  const field = new GroundField({ tiles: 400, surface: { at: kindAt, clear: () => 9 } }), world = { time: 1, scene: new THREE.Scene(), winter: null }, dig = ([x, z, r, depth], t = world.time) => { field.now = t; field.stamp(bowl({ x, z, r, depth, seed: 3 })); field.run(1000); };
  const ground = { field, world, kindAt, heightAt: (x, z) => { field.now = world.time; return field.heightAt(x, z); }, state: (x, z, r) => { field.now = world.time; return field.state(x - r, z - r, x + r, z + r); } };
  for (const h of holes) dig(h); world.time += 2;
  return { world, ground, field, dig, pools: new GroundPools(world.scene, world, ground) };
};

test('a pool rises from the floor of its hole, stands, sinks away, and a clock set back finds it as it was', () => {
  const { world, pools, ground } = street([[0, 0, 8, 1.6]]), P = pools.add(1, 1, 8), t0 = world.time; assert.ok(P);
  const s = P.steps[0], floor = ground.heightAt(0, 0); assert.ok(s.to <= -0.3 && s.to > floor + 0.35, `${s.to} over ${floor}`);
  const at = (t) => levelOf(P, t0 + t), up = [0, 1, 3, 6, 10, 14].map(at); up.forEach((y, i) => i && assert.ok(y > up[i - 1], up.join()));
  assert.equal(at(-0.01), -Infinity); assert.ok(at(0) <= floor + 0.05); assert.ok(Math.abs(at(20) - s.to) < 1e-9); assert.equal(at(60), at(20));
  const down = [76, 82, 88, 94, 98]; down.forEach((t, i) => i && assert.ok(at(t) < at(down[i - 1]))); assert.ok(at(98.9) < floor + 0.1); assert.equal(at(99.1), -Infinity);
  // (forwards, and back again, in any order: the same)
  const there = Array.from({ length: 120 }, (_, i) => at(i)); for (let i = 119; i >= 0; i--) assert.equal(at(i), there[i]);
  world.time = t0 + 15; assert.ok(pools.depthAt(0, 0) > 0.5); assert.ok(!(pools.depthAt(14, 0) > 0), 'the street is dry'); world.time = t0 - 1; assert.equal(pools.depthAt(0, 0), 0);
});
test('water stays below the street, and where it would run out it stands lower or not at all', () => {
  const flat = () => 0, asphalt = () => KIND.ASPHALT; assert.equal(basin(flat, asphalt, 0, 0), null, 'no hole');
  const bowlAt = (x, z) => Math.min(0, Math.hypot(x, z) / 4 - 2), B = basin(bowlAt, asphalt, 2, 0); assert.ok(B.to < -0.3 && Math.abs(B.low + 2) < 0.01); assert.ok(Math.hypot(B.x, B.z) < 1 && B.r > 5 && B.r < 9);
  // (a furrow that runs on out of reach, its floor a unit deep: up to there and no higher)
  const ditch = (x, z) => Math.min(bowlAt(x, z), Math.abs(z) < 2 ? -1 : 0), D = basin(ditch, asphalt, 0, 0); assert.ok(D.to <= -1, `${D.to}`);
  assert.equal(basin(bowlAt, (x) => (x > 3 ? KIND.WATER : KIND.ASPHALT), 0, 0)?.to, -1.35, 'the sea beside it: below where they meet');
  assert.equal(basin((x, z) => (Math.abs(x) < 2 ? -1 : 0), asphalt, 0, 0), null, 'a trench open at both ends'); assert.equal(basin(bowlAt, () => KIND.WATER, 0, 0), null);
});
test('three stand at once at the most; a deeper hole under one takes its water down; a new run has none', () => {
  const S = street([[0, 0, 8, 1.4], [60, 0, 8, 1.4], [0, 60, 8, 1.4], [60, 60, 8, 1.4]]), { world, pools } = S, P = pools.add(0, 0);
  assert.ok(P && pools.add(60, 0) && pools.add(0, 60)); assert.equal(pools.live, LIVE); assert.equal(pools.add(60, 60), null);
  world.time += 20; pools.frame(); assert.ok(pools.mesh.visible && pools.mesh.geometry.instanceCount >= 3 && pools.mesh.geometry.instanceCount < 60); assert.equal(P.steps.length, 1);
  for (let i = 0; i < 5; i++) { world.time += 0.1; pools.frame(); } assert.equal(P.steps.length, 1, 'nothing has changed');
  S.dig([4, 0, 9, 2.6]); world.time += 1.5; pools.frame(); assert.equal(P.steps.length, 2); assert.ok(P.steps[1].low < P.steps[0].low - 0.4);
  const t = world.time, y = levelOf(P, t - 3); world.time = t - 3; pools.frame(); assert.equal(levelOf(P, world.time), y); assert.equal(P.steps.length, 2, 'a replay adds nothing');
  world.time = t; pools.clear(); pools.frame(); assert.equal(pools.live, 0); assert.equal(pools.mesh.visible, false); assert.ok(pools.add(60, 60));
});
test('the first stomp through a street bursts a main, later ones one time in four, three at once, none online; one that finds no hole does not count', () => {
  const src = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replace(/\r/g, ''), take = (name) => src.match(new RegExp(`^(?:export )?function ${name}\\([\\s\\S]*?\\n}`, 'm'))[0].replace('export ', '');
  const made = (dice) => new Function('Math', 'rand', 'vrand', 'THREE', `const _mains = []; let _burst = 0; ${take('breakMain')} ${take('_updateMains')} return { mains: _mains, breakMain, tick: _updateMains, burst: () => _burst };`)(Object.assign(Object.create(Math), { random: dice }), (a) => a, (a) => a, THREE);
  let die = 0.9; const C = made(() => die), told = [], world = { time: 10, onSetPiece: (...a) => told.push(a) }, here = () => [3, 4], go = (s) => { world.time += s; C.tick(world, world.time); };
  assert.equal(C.breakMain({ time: 1, noCrownSnap: true }, here), false, 'online'); assert.equal(C.breakMain({}, here), false);
  assert.equal(C.breakMain(world, () => null), true); go(0.5); go(1); assert.equal(C.mains.length, 0); assert.equal(C.burst(), 0); assert.equal(told.length, 0);
  assert.equal(C.breakMain(world, here), true, 'always the first'); go(0.4); assert.deepEqual(told[0], ['water', null, 3, 4, 7]); assert.equal(C.breakMain(world, here), false);
  die = 0.1; assert.ok(C.breakMain(world, here) && C.breakMain(world, here)); assert.equal(C.breakMain(world, here), false, 'three'); go(0.4); go(8); assert.equal(C.mains.length, 0); assert.ok(C.breakMain(world, here));
});
test('a main comes up in a hole in a street, beside the legs, in front rather than behind; not in a lawn', () => {
  const S = street([[0, 0, 9, 1.6]]), p = burstAt(S.ground, 0, 0, 0, -1, [{ x: 3, z: 0 }, { x: -3, z: 0 }]); assert.ok(p); const [x, z] = p;
  assert.ok(Math.abs(x) > 3 && z <= 1, `${x}, ${z}`); assert.ok(S.field.restAt(x, z) < -0.4);
  assert.equal(burstAt(street([[0, 0, 9, 1.6]], (X) => (Math.abs(X - 5) < 2 ? KIND.PAVING : KIND.GRASS)).ground, 0, 0, 0, -1), null, 'a path in a park');
  for (const wide of [2, 3]) assert.equal(burstAt(street([[0, 0, 9, 1.6]], (X) => (Math.abs(X - 5) < wide / 2 ? KIND.ASPHALT : KIND.GRASS)).ground, 0, 0, 0, -1), null, `a path of asphalt, ${wide} u wide`);
  for (const verge of [KIND.GRASS, KIND.PAVING, KIND.LOT]) assert.ok(burstAt(street([[0, 0, 9, 1.6]], (X) => (Math.abs(X) < 5 ? KIND.ASPHALT : verge)).ground, 0, 0, 0, -1), 'a street of two lanes, with a lawn on both sides too');
  assert.ok(burstAt(street([[0, 0, 9, 1.6]], (X) => (X > 9 ? KIND.ASPHALT : KIND.PAVING)).ground, 0, 0, 0, -1)[0] > 2, 'a pavement: on its street side');
  assert.equal(burstAt(street([[0, 0, 9, 1.6]], () => KIND.GRASS).ground, 0, 0, 0, -1), null); assert.equal(burstAt(street([]).ground, 0, 0, 0, -1), null);
});
