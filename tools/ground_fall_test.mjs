// What falls on the street breaks it (groundFall.js, groundField.js sag): the same each time, as deep as its size says, and a replay
// finds the street as it was. The page's own modules want a browser: the field is asked itself, groundFall.js as it stands in its file.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { GroundField, KIND, boxDist, planDist, sag, bowl, AREA } from '../src/groundField.js';
import * as W from '../src/groundWeight.js';

const field = (kind = KIND.PAVING) => { const F = new GroundField({ tiles: 300, surface: { at: () => kind, clear: () => 25 } }); F.sun = { x: 0.5, y: 0.5, z: 0.3 }; F.now = 1; return F; };
const lot = (o = {}) => sag({ x: 3, z: -2, W: 12, D: 9, rot: 0.3, depth: 1.2, wide: 8, seed: 11, ...o });
const state = (F) => F.d.slice(0, F.top * AREA * 4);

test('a lot sinks the same each time, about as deep as asked, and not past its reach', () => {
  const a = field(), b = field(); a.stamp(lot()); b.stamp(lot());
  assert.deepEqual(state(a), state(b)); assert.ok(a.count > 8);
  const h = a.restAt(3, -2); assert.ok(h < -0.85 * 1.2 && h > -1.5, 'the middle of the lot: ' + h);
  assert.equal(a.restAt(3 + 40, -2), 0); assert.equal(a.restAt(3, 38), 0);
});
test('written later, tile by tile, it is the same as at once', () => {
  const a = field(), b = field(); a.stamp(lot()); a.run(1e9); b.stamp(lot(), { later: true });
  let n = 0; while (b.jobs.length && n++ < 400) b.run(0); b.run(1e9);
  assert.ok(n > 8, 'a few tiles at a time'); assert.equal(b.jobs.length + b.dim.length, 0); a.now = b.now = Infinity;
  for (let x = -16; x <= 20; x += 1.5) for (let z = -18; z <= 16; z += 1.5) assert.ok(Math.abs(a.heightAt(x, z) - b.heightAt(x, z)) < 1e-6);
});
test('a wall holds its ground', () => {
  const F = field(), wall = [14, -2, 1, 0, 3, 6]; F.stamp(lot(), { walls: [wall] });
  for (let x = 11.5; x <= 16.5; x += 0.5) for (let z = -7.5; z <= 3.5; z += 0.5) assert.equal(F.restAt(x, z), 0);
});
test('a replay finds the street whole, then once struck, then twice', () => {
  const F = field(); F.now = 10; F.stamp(bowl({ x: 3, z: -2, r: 4, depth: 0.6, seed: 3 }), { t: 10 }); F.now = 12; const first = F.heightAt(3, -2);
  F.now = 20; F.stamp(lot(), { t: 20, speed: 6 }); F.now = 30; const last = F.heightAt(3, -2), end = state(F);
  assert.ok(first < -0.4 && last < first - 0.3);
  const at = (t) => { F.now = t; F.rewind(t); return F.heightAt(3, -2); };
  assert.equal(at(5), 0); assert.equal(at(15), first); assert.equal(at(25), last); assert.equal(at(15), first); assert.equal(at(2), 0);
  assert.equal(at(30), last); assert.deepEqual(state(F), end);
  F.clear(); assert.equal(F.was.length, 0); assert.equal(at(30), 0);
});
test('while a replay runs nothing new is written', () => {
  const F = field(); F.now = 10; F.stamp(lot(), { t: 10 }); F.now = 20; F.stamp(lot({ depth: 1.5 }), { t: 20 });
  F.stamp(lot({ x: 60 }), { t: 20, later: true }); F.now = 5; F.rewind(5); const n = F.count; F.run(1e9); assert.equal(F.count, n);
  F.now = 21; F.rewind(21); F.run(1e9); assert.ok(F.count > n);
});

// (groundFall.js as it stands, its imports put by)
const src = fs.readFileSync(new URL('../src/groundFall.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const V3 = class { set() { return this; } }, made = (cracks) => new Function('THREE', 'emitGrit', 'addGroundCracks', 'boxDist', 'planDist', 'isMobile', 'Q_LOW', ...Object.keys(W), src + '\nreturn { sagSize, onLotOf, fellOnStreet, towerLies, lumpFalls, groundBlow, groundSkid, bodyFalls, tickFallGround, resetFallGround };')(
  { Vector3: V3, Quaternion: V3, Matrix4: V3 }, () => {}, (...a) => cracks.push(a), boxDist, planDist, false, false, ...Object.values(W));
const stage = () => {
  const asked = [], cracks = [], say = (k) => (...a) => { asked.push([k, ...a]); return true; };
  const ground = { field: { at: new Map(), restAt: () => 0, brokenAt: () => 0 }, solid: () => true, walls: () => [], crater: say('crater'), trench: say('trench'), sag: say('sag') };
  return { asked, cracks, world: { ground, time: 10, scene: {}, isWater: (x) => x > 500 }, fall: made(cracks) };
};
test('the bigger it was the deeper the street: a house only cracks it', () => {
  const { fall, world, asked, cracks } = stage(), size = (h, w = 12) => fall.sagSize(w, w, h);
  assert.equal(size(5), null); assert.ok(size(8).depth < 0.3 && size(25).depth > size(10).depth && size(80).depth <= 1.5 && size(200).wide <= 10);
  fall.fellOnStreet(world, { x: 0, z: 0, W: 8, D: 8, H: 4 }); assert.equal(asked.length, 0); assert.ok(cracks.length > 0);
  fall.fellOnStreet(world, { x: 0, z: 0, W: 12, D: 12, H: 50 }); assert.equal(asked.length, 1); assert.equal(asked[0][0], 'sag');
  fall.fellOnStreet(world, { x: 600, z: 0, W: 12, D: 12, H: 50 }); fall.fellOnStreet(world, { x: 0, z: 0, W: 12, D: 12, H: 50, b: { isBridge: true } }); assert.equal(asked.length, 1);
});
test('the street is told what of its lot a building stood on, and what falls beside that leaves its own hole', () => {
  const { fall, world, asked } = stage(), cells = Uint8Array.from({ length: 64 }, (_, k) => (Math.hypot((k % 8) - 3.5, ((k / 8) | 0) - 3.5) < 4.1 ? 1 : 0)), plan = { nx: 8, nz: 8, sx: 3, sz: 3, cells };
  fall.fellOnStreet(world, { x: 0, z: 0, W: 24, D: 24, H: 30, plan }); assert.equal(asked[0].at(-1).plan, plan);
  const b = { destroyed: true, x: 0, z: 0, w: 24, d: 24, obb: { c: 1, s: 0, hw: 12, hd: 12 }, _st: { x: 0, z: 0, c: 1, s: 0, plan } };
  assert.ok(fall.onLotOf(b, 0, 0) && fall.onLotOf(b, 11, 0)); assert.equal(fall.onLotOf(b, 11.5, 11.5), false); assert.equal(fall.onLotOf({ ...b, _st: null }, 11.5, 11.5), true); assert.equal(fall.onLotOf({ ...b, destroyed: false }, 0, 0), false);
});
test('a rain of shells leaves so many at a time', () => {
  const { fall, world, asked, cracks } = stage();
  for (let k = 0; k < 40; k++) fall.groundBlow(world, 'shell', k * 9, 0); assert.equal(asked.length, 6); assert.ok(cracks.length >= 34);
  world.time += 13; for (let k = 0; k < 40; k++) fall.groundBlow(world, 'shell', k * 9, 0); assert.equal(asked.length, 8);
  assert.equal(fall.groundBlow(world, 'nothing of the kind', 0, 0), null);
});
test('a world without ground, or with anything at all in its place, is left alone', () => {
  const { fall } = stage(), any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any });
  for (const world of [{}, { ground: null }, { ground: any, time: 1 }]) {
    fall.fellOnStreet(world, { x: 0, z: 0, W: 12, D: 12, H: 50 }); fall.towerLies(world, 0, 0, 30, 0, 8, 50); fall.lumpFalls(world, 0, 0, [4, 3, 4], [0, 0, 0, 1], { x: 0, y: -40, z: 0 }, 1, null);
    assert.equal(fall.groundBlow(world, 'bomb', 0, 0), null); fall.groundSkid(world, 0, 0, 20, 0); fall.bodyFalls(world, 0, 0, 0, 20, 27); fall.tickFallGround(world, 1);
  }
});
