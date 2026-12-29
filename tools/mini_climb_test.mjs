// A mini kaiju on the walls (src/miniClimb.js): takes hold, goes up a wall that steps back, tops out, goes round a corner, leaps and lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createClimb, shapeFrom, boxShape, CLIMB } from '../src/miniClimb.js';

const box = (x, z, w, d, h, o = {}) => ({ x, z, w, d, h, ...o });
/** Boxes stacked into one model: a tower that steps back. */
function stack(list) {
  const V = [], ix = [];
  for (const [x0, x1, y0, y1, z0, z1] of list) {
    const n = V.length / 3;
    for (const y of [y0, y1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) V.push(x, y, z);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ix.push(n + i, n + j, n + j + 4, n + i, n + j + 4, n + i + 4); }
    ix.push(n + 4, n + 5, n + 6, n + 4, n + 6, n + 7);
  }
  return shapeFrom([{ V: new Float32Array(V), ix, n: ix.length }]);
}
function rig(buildings, shapes = new Map()) {
  const log = { tears: 0, landed: null, grabs: 0 };
  const c = createClimb({ near: (x, z, r, fn) => buildings.forEach(fn), shapeOf: (b) => { if (!shapes.has(b)) shapes.set(b, boxShape(b)); return shapes.get(b); }, gone: (b) => !!b.destroyed, reach: () => 1, tall: () => 3.7, tear: () => { log.tears++; }, land: (drop) => { log.landed = drop; }, grab: () => { log.grabs++; } });
  const go = (secs, i, until) => { for (let t = 0; t < secs; t += 1 / 60) { c.step(1 / 60, { up: 0, side: 0, mx: 0, mz: 0, speed: 8, pace: 1, ...i }); if (until && until(c.S)) return true; } return !until; };
  const hold = (x, z, mx, mz) => { for (let i = 0; i < 30; i++) if (c.ground(1 / 60, x, z, mx, mz)) return true; return false; };
  return { c, S: c.S, log, go, hold };
}

test('walking into a wall takes hold of it, a brush along it or a low wall does not', () => {
  const r = rig([box(0, 0, 10, 10, 20)]);
  assert.equal(r.hold(0, 7.5, 1, 0), false);
  assert.equal(r.hold(0, 30, 0, -1), false);
  assert.equal(r.hold(0, 6.5, 0, -1), true);
  assert.equal(rig([box(0, 0, 10, 10, 1.5)]).hold(0, 6.5, 0, -1), false);
  assert.equal(rig([box(0, 0, 10, 10, 20, { isBridge: true })]).hold(0, 6.5, 0, -1), false);
});
test('it goes up tearing the wall as it goes, over the top, and stops at the far edge before it steps off', () => {
  const r = rig([box(0, 0, 10, 10, 20)]);
  r.hold(0, 6.5, 0, -1);
  assert.ok(r.go(8, { up: 1, mz: -1 }, (S) => S.mode === 'roof'), 'reaches the roof');
  assert.ok(Math.abs(r.S.y - 20) < 0.05 && r.S.z < 5 && r.S.z > 2);
  assert.ok(r.log.tears >= 12 && r.log.tears <= 20, `${r.log.tears} pieces`);
  r.go(1.3, { mz: -1 }); assert.equal(r.S.mode, 'roof'); assert.ok(r.S.z > -5.2);
  assert.ok(r.go(1, { mz: -1 }, (S) => S.mode === 'air'));
  assert.ok(r.go(4, {}, (S) => S.mode === '')); assert.equal(r.S.y, 0); assert.ok(r.log.landed > 19);
});
test('a setback is a ledge, and the tier over it is climbed in turn', () => {
  const b = box(0, 0, 10, 10, 20), r = rig([b], new Map([[b, stack([[-5, 5, 0, 10, -5, 5], [-3, 3, 10, 20, -5, -1]])]]));
  r.hold(0, 6.5, 0, -1);
  assert.ok(r.go(4, { up: 1, mz: -1 }, (S) => S.mode === 'roof')); assert.ok(Math.abs(r.S.y - 10) < 0.05);
  assert.ok(r.go(3, { up: 1, mz: -1 }, (S) => S.mode === 'wall'));
  assert.ok(r.go(5, { up: 1, mz: -1 }, (S) => S.mode === 'roof')); assert.ok(Math.abs(r.S.y - 20) < 0.05);
});
test('along the wall it goes round all four corners and stays at the wall', () => {
  const r = rig([box(0, 0, 10, 10, 20)]); r.hold(0, 6.5, 0, -1); r.go(1, { up: 1 }); const y = r.S.y, seen = new Set();
  for (let t = 0; t < 14; t += 0.1) { r.go(0.1, { side: 1 }); seen.add(Math.round(r.S.nx) + ',' + Math.round(r.S.nz)); assert.equal(r.S.mode, 'wall'); const off = Math.max(Math.abs(r.S.x), Math.abs(r.S.z)) - 5; assert.ok(off > 0.3 && off < 1.8, `${off} from the wall`); }
  assert.ok(seen.size >= 4, [...seen].join(' ')); assert.ok(Math.abs(r.S.y - y) < 0.01);
});
test('it climbs down into the street, leaps from wall to wall, and falls when the building goes', () => {
  const a = box(0, 0, 10, 10, 20), b = box(0, 24, 10, 10, 30), r = rig([a, b]);
  r.hold(0, 6.5, 0, -1); r.go(1, { up: 1 }); assert.ok(r.go(3, { up: -1 }, (S) => S.mode === '')); assert.equal(r.S.y, 0);
  r.hold(0, 6.5, 0, -1); r.go(3, { up: 1 }); assert.ok(r.c.leap(0, 1, true)); assert.ok(r.go(3, { mz: 1 }, (S) => S.mode === 'wall')); assert.equal(r.S.b, b); assert.ok(r.S.nz < -0.9);
  b.destroyed = true; r.go(0.05, {}); assert.equal(r.S.mode, 'air'); assert.ok(r.go(5, {}, (S) => S.mode === ''));
});
test('no step leaves it anywhere that is not a number', () => {
  const r = rig([box(0, 0, 10, 10, 20), box(14, 0, 8, 10, 9), box(0, 16, 12, 8, 32)]); r.hold(0, 6.5, 0, -1); let q = 7; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < 4000; i++) { if (!r.c.on) { r.S.x = 0; r.S.z = 6.5; r.hold(0, 6.5, 0, -1); } if (i % 90 === 0) r.c.leap(rnd(), rnd(), i % 180 === 0); const mx = Math.sin(i / 130), mz = Math.cos(i / 170); r.c.step(1 / 40, { up: mz, side: mx, mx, mz, speed: 9, pace: 1 }); assert.ok([r.S.x, r.S.y, r.S.z, r.S.nx, r.S.nz].every(Number.isFinite)); assert.ok(r.S.y > -0.01 && r.S.y < 45); }
});
