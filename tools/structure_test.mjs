// The structural solver (src/structure.js): what stands, what is crushed, what comes loose.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { planRooms, fillRooms, hallsReady, hallCells, hallClear, roomSpace, roomSpaceSteps, LAYOUTS } from '../src/buildingInteriors.js';
import { museumOf } from '../src/museumRooms.js';
import { GREAT } from '../src/greatRooms.js';
import { createStructure, strike, settle, fail, boxesOf, massOf, integrity, standingLevels, groupsOf, splitChunk, freeChunk, crushOf, shownId, STRUCT_TUNE, insideOf } from '../src/structure.js';

const tower = (o = {}) => createStructure({ nx: 6, ny: 20, nz: 6, sx: 3, sy: 3, sz: 3, type: 'frame', cellHp: 2, ...o });
const kill = (S, cells) => { for (const i of cells) { if (S.id[i] === 1 && S.solid[i]) S.standing--; S.id[i] = 0; S.hp[i] = 0; } S.rev++; };
const at = (S, ix, iy, iz) => ix + S.nx * (iz + S.nz * iy);
const level = (S, iy, pred = () => true) => { const out = []; for (let iz = 0; iz < S.nz; iz++) for (let ix = 0; ix < S.nx; ix++) if (pred(ix, iz)) out.push(at(S, ix, iy, iz)); return out; };
const loose = (r) => r.chunks.reduce((n, c) => n + c.cells.length, 0);

test('a whole building stands', () => {
  const S = tower(), r = settle(S);
  assert.equal(r.chunks.length, 0);
  assert.equal(r.crushed.length, 0);
  assert.equal(integrity(S), 1);
  assert.equal(standingLevels(S), 20);
});

test('a framed tower has a core, stronger than its perimeter; masonry has none', () => {
  const S = tower(), M = tower({ type: 'masonry' });
  assert.equal(S.str[at(S, 0, 0, 0)], 1);
  assert.ok(Math.abs(S.str[at(S, 2, 0, 2)] - STRUCT_TUNE.core) < 1e-5);
  assert.equal(M.str[at(M, 2, 0, 2)], 1);
  // every level is built for its load: more capacity lower down
  assert.ok(S.cap[at(S, 0, 0, 0)] > S.cap[at(S, 0, 10, 0)]);
  assert.ok(S.cap[at(S, 0, 10, 0)] > S.cap[at(S, 0, 18, 0)]);
});

test('a rigid-body engine whose file was refused is asked for again, one this browser cannot run is not', async () => {
  const src = fs.readFileSync(new URL('../src/chunkPhysics.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), a = src.indexOf('let RAPIER = null'), code = src.slice(a, src.indexOf('/** A small fall', a)).replaceAll('import.meta.resolve', 'resolve').replaceAll('import(', 'load(').replaceAll('export ', '');
  const make = (answer) => { const asks = [], due = []; return { asks, due, ...new Function('load', 'resolve', 'setTimeout', '_rehearse', 'console', code + '\nreturn { ask: loadChunkPhysics, ready: chunkPhysicsReady };')((u) => { asks.push(u); return answer(asks.length); }, () => 'http://x/rapier.es.js', (f, ms) => { due.push([f, ms]); return 0; }, () => {}, { info() {} }) }; };
  const R = { init: async () => {} }, lost = () => Promise.reject(new TypeError('refused'));
  const A = make((n) => (n < 3 ? lost() : Promise.resolve(R)));
  assert.equal(await A.ask(), false); assert.deepEqual(A.due.map((d) => d[1]), [5000]);
  A.due[0][0](); await new Promise((r) => setImmediate(r)); assert.deepEqual(A.due.map((d) => d[1]), [5000, 20000]); assert.equal(A.ready(), false);
  assert.equal(await A.ask(), true); assert.equal(A.ready(), true); assert.equal(await A.ask(), true); // (the next START)
  assert.deepEqual(A.asks, ['@dimforge/rapier3d-compat', 'http://x/rapier.es.js?again=1', 'http://x/rapier.es.js?again=2']);
  const B = make(() => lost()); for (let i = 0; i < 6; i++) { await B.ask(i); } assert.equal(B.asks.length, 6); assert.equal(B.due.length, 3); // (no timers without end)
  const C = make(() => Promise.resolve({ init: () => Promise.reject(new Error('no WebAssembly')) })); assert.equal(await C.ask(), false); assert.equal(await C.ask(), false); assert.deepEqual([C.asks.length, C.due.length], [1, 0]);
});

test('a bite out of the top takes only the top', () => {
  const S = tower();
  kill(S, [...level(S, 19, (ix) => ix < 3), ...level(S, 18, (ix) => ix < 3)]);
  const r = settle(S);
  assert.equal(r.chunks.length, 0);
  assert.equal(r.crushed.length, 0);
  assert.equal(standingLevels(S), 20);
});

test('a storey cut right through drops everything above it as one piece', () => {
  const S = tower();
  kill(S, level(S, 8));
  const r = settle(S);
  assert.equal(r.chunks.length, 1);
  assert.equal(r.chunks[0].cells.length, 36 * 11);
  assert.equal(standingLevels(S), 8);
  assert.ok(r.chunks[0].cells.every((i) => S.id[i] === r.chunks[0].id));
});

test('a corner knocked out at the foot does not bring it down', () => {
  const S = tower();
  kill(S, [at(S, 0, 0, 0), at(S, 1, 0, 0), at(S, 0, 0, 1)]);
  const r = settle(S);
  assert.equal(loose(r), 0);
  assert.equal(r.crushed.length, 0);
});

test('undermined on one side, it gives way toward that side', () => {
  const S = tower();
  // the two lowest levels gone on the -x half
  kill(S, [...level(S, 0, (ix) => ix < 3), ...level(S, 1, (ix) => ix < 3)]);
  const r = settle(S);
  assert.ok(loose(r) > 36 * 10, `most of it comes down (${loose(r)} cells loose, ${r.crushed.length} crushed)`);
  const big = r.chunks.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
  const m = massOf(S, big.cells);
  // what is left at the foot is on the +x side of the falling mass: it goes over toward -x
  const foot = level(S, 0).filter((i) => S.id[i] === 1);
  if (foot.length) {
    const fx = foot.reduce((a, i) => a + (i % S.nx) + 0.5, 0) / foot.length * S.sx;
    assert.ok(fx > m.x, `the foot left standing (${fx.toFixed(1)}) is on the far side of the mass (${m.x.toFixed(1)})`);
  }
});

test('a little less undermined, it still stands', () => {
  const S = tower();
  kill(S, level(S, 0, (ix, iz) => ix < 1 && iz < 4));
  const r = settle(S);
  assert.equal(loose(r), 0);
  assert.equal(r.crushed.length, 0);
});

test('most of a level gone: the rest of it is crushed and the top comes down', () => {
  const S = tower({ type: 'masonry' });
  kill(S, level(S, 3, (ix, iz) => !(ix >= 2 && ix <= 3 && iz >= 2 && iz <= 3)));
  const r = settle(S);
  assert.ok(r.crushed.length > 0, 'the cells left to carry it are crushed');
  assert.ok(loose(r) >= 36 * 16);
});

test('floors arch over a gap; a wide gap in a masonry wall lets what is over its middle fall', () => {
  const S = createStructure({ nx: 8, ny: 6, nz: 2, sx: 3, sy: 3, sz: 3, type: 'masonry', cellHp: 1 });
  kill(S, level(S, 0, (ix) => ix >= 1 && ix <= 6));
  const r = settle(S);
  const n = loose(r) + r.crushed.length;
  assert.ok(n > 0, 'something over the middle of the gap comes away');
  assert.ok(standingLevels(S) === 6 || n >= 8, 'the ends still stand, or all of it went');
});

test('a tower on a podium: wrecking the far corner of the podium leaves the tower', () => {
  const solid = new Uint8Array(8 * 12 * 8);
  for (let iy = 0; iy < 12; iy++) for (let iz = 0; iz < 8; iz++) for (let ix = 0; ix < 8; ix++) if (iy < 2 || (ix < 4 && iz < 4)) solid[ix + 8 * (iz + 8 * iy)] = 1;
  const S = createStructure({ nx: 8, ny: 12, nz: 8, sx: 3, sy: 3, sz: 3, solid, cellHp: 1 });
  assert.equal(settle(S).chunks.length, 0);
  kill(S, [...level(S, 0, (ix, iz) => ix >= 6 && iz >= 6), ...level(S, 1, (ix, iz) => ix >= 6 && iz >= 6)]);
  const r = settle(S);
  assert.equal(loose(r), 0);
  assert.equal(standingLevels(S), 12);
});

test('strike: health goes from the cells at the blow, never more than was dealt', () => {
  const S = tower();
  const r = strike(S, 0, 4, 9, 4, 30);
  assert.ok(r.dealt > 0 && r.dealt <= 30 + 1e-6);
  assert.ok(r.crushed.length > 0);
  assert.ok(r.crushed.every((i) => S.id[i] === 0 && i % S.nx <= 2));
  // a blow into the hole lands on what is behind it
  const r2 = strike(S, 0, 4, 9, 1, 3);
  assert.ok(r2.dealt > 0);
  // a blow far from anything standing does nothing
  const r3 = strike(S, -200, 4, 9, 2, 50);
  assert.equal(r3.dealt, 0);
});

test('blows at the foot bring a tower down for less than blows spread over it', () => {
  const total = (S) => S.solidCount * 2;
  const A = tower();
  let spentA = 0, fellA = false;
  for (let k = 0; k < 200 && !fellA; k++) {
    spentA += strike(A, 0, 3, 3 + (k % 5) * 3, 5, 12).dealt;
    const r = settle(A);
    if (integrity(A) < 0.4) fellA = true;
    for (const c of r.chunks) freeChunk(A, c.id);
  }
  assert.ok(fellA, 'undermining brings it down');
  assert.ok(spentA < total(A) * 0.2, `for a fraction of its health (${spentA.toFixed(0)} of ${total(A)})`);
});

test('fail: a building out of health comes down even if nothing was cut', () => {
  const S = tower();
  const r = fail(S);
  assert.ok(loose(r) + r.crushed.length > S.solidCount * 0.5, 'most of it goes');
  assert.ok(S.failing);
});

test('boxes cover exactly the cells they stand for', () => {
  const S = tower();
  kill(S, [...level(S, 5, (ix) => ix < 4), at(S, 5, 19, 5), at(S, 0, 0, 0)]);
  settle(S);
  for (const id of [1, ...S.chunks.keys()]) {
    const boxes = boxesOf(S, id), seen = new Set();
    for (const [x0, y0, z0, x1, y1, z1] of boxes) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const i = at(S, x, y, z);
      assert.equal(S.id[i], id);
      assert.ok(!seen.has(i), 'no cell twice');
      seen.add(i);
    }
    let n = 0;
    for (let i = 0; i < S.N; i++) if (S.solid[i] && S.id[i] === id) n++;
    assert.equal(seen.size, n);
    assert.ok(boxes.length < n || n <= 1, 'cells are joined into fewer boxes');
  }
});

test('a chunk splits into connected groups, each with its own id, and can be crushed and freed', () => {
  const S = tower();
  kill(S, level(S, 8));
  const r = settle(S), c = r.chunks[0];
  const groups = groupsOf(S, c.cells, 60);
  assert.ok(groups.length >= 6);
  assert.equal(groups.reduce((n, g) => n + g.length, 0), c.cells.length);
  assert.ok(groups.every((g) => g.length <= 60));
  const parts = splitChunk(S, c.id, groups);
  assert.equal(parts.length, groups.length);
  assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  for (const p of parts) assert.ok(p.cells.every((i) => S.id[i] === p.id));
  crushOf(S, parts[1].id, parts[1].cells.slice(0, 3));
  assert.equal(S.chunks.get(parts[1].id).length, parts[1].cells.length - 3);
  freeChunk(S, parts[1].id);
  assert.ok(parts[1].cells.every((i) => S.id[i] === 0));
});

test('what has no structure of its own goes with the structure nearest it', () => {
  const solid = new Uint8Array(4 * 6 * 4);
  for (let iy = 0; iy < 4; iy++) for (let iz = 0; iz < 4; iz++) for (let ix = 0; ix < 4; ix++) solid[ix + 4 * (iz + 4 * iy)] = 1;
  const S = createStructure({ nx: 4, ny: 6, nz: 4, sx: 3, sy: 3, sz: 3, solid, cellHp: 1 });
  const spire = at(S, 1, 5, 1);
  assert.equal(shownId(S, spire), 1);
  kill(S, level(S, 1));
  const r = settle(S);
  assert.equal(shownId(S, spire), r.chunks[0].id, 'the spire rides the chunk its roof is part of');
});

test('the same blows give the same collapse', () => {
  const run = () => {
    const S = tower();
    const log = [];
    for (let k = 0; k < 40; k++) {
      strike(S, (k * 7) % 18, (k * 5) % 12, (k * 3) % 18, 4, 9);
      const r = settle(S);
      log.push(r.crushed.length, ...r.chunks.map((c) => c.cells.length));
    }
    return log.join(',') + '|' + Array.from(S.id).join('');
  };
  assert.equal(run(), run());
});

// ---- the rigid-body world of the pieces (src/chunkPhysics.js): the engine, and the simple rule that stands in for it
import { createChunkWorld, loadChunkPhysics, chunkPhysicsReady, GRAVITY } from '../src/chunkPhysics.js';
import { detach } from '../src/structure.js';

test('detach: standing cells let go as one chunk', () => {
  const S = tower();
  const r = detach(S, level(S, 19));
  assert.equal(r.cells.length, 36);
  assert.ok(r.cells.every((i) => S.id[i] === r.id));
  assert.equal(standingLevels(S), 19);
});

for (const simple of [true, false]) test(`pieces fall, land and lie still (${simple ? 'the simple rule' : 'the engine'})`, async () => {
  if (!simple) assert.ok(await loadChunkPhysics(), 'the engine loads in node');
  const W = createChunkWorld({ simple });
  assert.equal(W.engine, simple ? 'simple' : 'rapier');
  if (!simple) assert.ok(chunkPhysicsReady());
  W.addStatic('wall', { x: 30, y: 0, z: 0, rot: 0 }, [[0, 5, 0, 2, 5, 2]], { b: 'wall' });
  const a = W.addBody({ x: 0, y: 20, z: 0, boxes: [[0, 0, 0, 1.5, 1.5, 1.5], [3, 0, 0, 1.5, 1.5, 1.5]], density: 1 / 27, tag: 'a' });
  const b = W.addBody({ x: 30, y: 30, z: 0, boxes: [[0, 0, 0, 1.5, 1.5, 1.5]], density: 1 / 27, tag: 'b' });
  assert.ok(Math.abs(a.mass - 2) < 1e-3);
  const hits = [];
  for (let k = 0; k < 600; k++) W.step(1 / 60, (h) => hits.push(h));
  assert.ok(a.y < 3 && a.y > 0, `the first lies on the street (${a.y.toFixed(2)})`);
  assert.ok(Number.isFinite(a.x + a.y + a.z + a.q[0] + a.q[3]));
  const ground = hits.find((h) => h.body === a && h.tag === 'ground');
  assert.ok(ground && ground.energy > 0 && ground.speed > Math.sqrt(2 * GRAVITY * 10), 'its landing is reported, with what it took out of it');
  assert.ok(ground.pvy < -Math.sqrt(2 * GRAVITY * 10) && Math.abs(Math.hypot(ground.pvx, ground.pvy, ground.pvz) - ground.speed) < 1e-3, 'and how it was going: numbers of its own, for the blow may be dealt a frame later (city.js _stTake)');
  if (!simple) {
    assert.ok(hits.some((h) => h.body === b && h.tag && h.tag.b === 'wall'), 'the second lands on the wall under it');
    assert.ok(a.sleeping, 'and it sleeps');
  }
  W.removeBody(a); W.removeBody(b);
  assert.equal(W.count, 0);
  W.dispose();
});

// ---- what lies in the rubble (src/heroDebris.js): made in code, the same on every machine
import * as THREE_ from 'three';
import { HERO_KINDS, placeHero, heroCounts, heroTris, resetHero } from '../src/heroDebris.js';

test('hero debris: every kind is a modest, finite mesh that faces outward, and is placed in instanced batches', () => {
  const tris = heroTris();
  for (const k of HERO_KINDS) assert.ok(tris[k] > 60 && tris[k] < 2500, `${k}: ${tris[k]} triangles`);
  const scene = new THREE_.Scene();
  for (const k of HERO_KINDS) assert.ok(placeHero(scene, k, 1, 0, 2, 0.5, 0.1, 1, new THREE_.Color(0.6, 0.5, 0.4), 0));
  assert.equal(placeHero(scene, 'nothing', 0, 0, 0), false);
  const n = heroCounts();
  for (const k of HERO_KINDS) assert.equal(n[k], 1);
  for (const im of scene.children) {
    const p = im.geometry.attributes.position, nm = im.geometry.attributes.normal;
    assert.ok(Array.from(p.array).every(Number.isFinite) && Array.from(nm.array).every(Number.isFinite), `${im.userData.heroDebris}: finite`);
    im.geometry.computeBoundingBox();
    const s = im.geometry.boundingBox.getSize(new THREE_.Vector3());
    assert.ok(Math.max(s.x, s.y, s.z) > 1.5 && Math.max(s.x, s.y, s.z) < 9, `${im.userData.heroDebris}: ${Math.max(s.x, s.y, s.z).toFixed(1)} u across`);
    assert.ok(im.geometry.boundingBox.min.y > -1.2, `${im.userData.heroDebris}: lies on the ground`);
  }
  resetHero();
  assert.equal(heroCounts().steel, 0);
});

test('rooms are made cell by cell, are the same every time, and come back as they were after they were let go', () => {
  const nx = 3, ny = 6, nz = 4, N = nx * ny * nz, core = new Uint8Array(N);
  for (let y = 0; y < ny; y++) core[1 + nx * (1 + nz * y)] = 1;
  const rc = { S: { nx, ny, nz, N, type: 'frame', solid: new Uint8Array(N).fill(1) }, core, rooms: new Uint8Array(N).fill(1), K: 3, W: 11, D: 15, sx: 11 / nx, sy: 3, sz: 15 / nz, seq: 5, color: new THREE.Color(0.7, 0.7, 0.7) };
  const make = (batches) => { const inn = { g: new THREE.BufferGeometry(), ranges: new Int32Array(N * 2).fill(-1), n: 0 }, p = planRooms(rc); for (const b of batches) fillRooms(p, inn, b); return inn; };
  const order = Array.from({ length: N }, (_, i) => (i * 29) % N), a = make([order.slice(0, 7), order.slice(7, 40), order.slice(40)]), b = make([order]);
  assert.equal(a.n, b.n);
  assert.ok(a.n / 2 > N * 40 && a.n / 2 < N * 6 * 260, `${a.n / 2} triangles`);
  for (const k of ['position', 'normal', 'color', 'uv', 'aRoom']) { const s = k === 'uv' ? 2 : 4; assert.deepEqual(a.g.attributes[k].array.subarray(0, a.n * s), b.g.attributes[k].array.subarray(0, a.n * s), k); }
  // (let go, as city.js does it, and made again into the same geometry)
  const was = Int16Array.from(a.g.attributes.position.array.subarray(0, a.n * 4));
  for (const k in a.g.attributes) a.g.attributes[k].array = new Int8Array(0);
  a.g.index.array = new Uint32Array(0);
  fillRooms(planRooms(rc), { g: a.g, ranges: new Int32Array(N * 2).fill(-1), n: 0 }, order);
  assert.deepEqual(a.g.attributes.position.array.subarray(0, a.n * 4), was);
  assert.equal(a.g.index.array[a.n * 1.5 - 1], a.n - 1);
});

test('rooms go where there is building: up to a round wall and under a stepped roof, and nowhere else', () => {
  // a round tower, 12 across and 30 high, with a lower block against it: 12 high, from x = 6 to 12
  const V = [], tri = (...p) => { for (const q of p) V.push(...q); }, wall = (ax, az, bx, bz, h) => { tri([ax, 0, az], [bx, 0, bz], [bx, h, bz]); tri([ax, 0, az], [bx, h, bz], [ax, h, az]); };
  for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, b = (k + 1) / 32 * Math.PI * 2, p = [6 * Math.cos(a), 6 * Math.sin(a)], q = [6 * Math.cos(b), 6 * Math.sin(b)]; wall(...p, ...q, 30); tri([0, 30, 0], [p[0], 30, p[1]], [q[0], 30, q[1]]); }
  wall(4, -4, 12, -4, 12); wall(12, -4, 12, 4, 12); wall(12, 4, 4, 4, 12); tri([4, 12, -4], [12, 12, -4], [12, 12, 4]); tri([4, 12, -4], [12, 12, 4], [4, 12, 4]);
  const o = { tris: [{ V: Float32Array.from(V), ix: null, n: V.length / 3 }], x: 3, z: 0, c: 1, s: 0, W: 18, D: 12, nx: 6, ny: 10, nz: 4, sx: 3, sy: 3, sz: 3, K: 4 }, r = roomSpace(o), F = 0.75;
  let tower = 0, block = 0;
  for (let y = 0, i = 0; y < 40; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 24; x++, i++) if (r.clip[i]) {
    const wx = (x + 0.5) * F - 6, wz = (z + 0.5) * F - 6, top = (y + 1) * F;
    const inT = Math.hypot(wx, wz) < 6, inB = wx > 4 && wx < 12 && Math.abs(wz) < 4 && top <= 12.2;
    assert.ok(inT || inB, `rooms outside the walls at ${wx}, ${top}, ${wz}`);
    if (top > 13) tower++; else if (wx > 6) block++;
  }
  assert.ok(tower > 0.75 * Math.PI * 36 * 17 / F ** 3, `the round tower is nearly full (${tower})`);
  assert.ok(block > 0.7 * 6 * 8 * 12 / F ** 3, `so is the block (${block})`);
  assert.equal(roomSpace({ ...o, tris: [{ V: Float32Array.from(V.slice(0, 18)), ix: null, n: 6 }] }), null, 'a wall alone has no rooms');
});

test('rooms worked out a piece at a time are to the bit the rooms worked out at once, and those there were before', () => {
  let sd = 7; const rnd = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
  // (blocks of walls and flat roofs in a grid's own frame, set down on a lot turned c, s. flip: the share of their faces that face the other way; back: a block all of whose faces do)
  const model = (blocks, flip, { nx, ny, nz, sx, sy, sz, K, c, s }, kind) => {
    let back = false;
    const V = [], W = nx * sx, D = nz * sz, x = 141.7, z = -63.2, add = (u, y, v) => V.push(x + c * (u - W / 2) + s * (v - D / 2), y, z - s * (u - W / 2) + c * (v - D / 2));
    const tri = (...p) => { if ((rnd() < flip) !== back) p.reverse(); for (const q of p) add(...q); };
    for (const { at: [x0, z0, x1, z1], h, n = 4, y0 = 0, in: inner = false } of blocks) {
      back = inner;
      const P = Array.from({ length: n }, (_, k) => { const a = (k + 0.5) / n * Math.PI * 2, r = n === 4 ? Math.SQRT1_2 : 0.5; return [(x0 + x1) / 2 + (x1 - x0) * r * Math.cos(a), (z0 + z1) / 2 + (z1 - z0) * r * Math.sin(a)]; });
      for (let k = 0; k < n; k++) { const p = P[k], q = P[(k + 1) % n]; tri([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], h, q[1]]); tri([p[0], y0, p[1]], [q[0], h, q[1]], [p[0], h, p[1]]); tri([(x0 + x1) / 2, h, (z0 + z1) / 2], [p[0], h, p[1]], [q[0], h, q[1]]); }
    }
    const m = V.length / 3, ix = kind ? kind.from({ length: m }, (_, i) => i) : null, half = Math.floor(m / 6) * 3, cut = (a, b) => ({ V: Float32Array.from(V), ix: ix ? ix.slice(a, b) : Uint32Array.from({ length: b - a }, (_, i) => a + i), n: b - a });
    return { tris: kind === Uint16Array ? [cut(0, half), cut(half, m)] : [{ V: Float32Array.from(V), ix, n: m }], x, z, c, s, W, D, nx, ny, nz, sx, sy, sz, K };
  };
  const G = { nx: 6, ny: 8, nz: 5, sx: 3, sy: 3, sz: 2.8, K: 4, c: 0.8, s: 0.6 }, stepped = [{ at: [0.3, 0.3, 17.6, 13.6], h: 9 }, { at: [2, 2, 11, 11], h: 24, n: 24 }], wings = [{ at: [0, 0, 5, 14], h: 21 }, { at: [8, 0, 18, 6], h: 15 }, { at: [8, 8.5, 18, 14], h: 12 }, { at: [4, 5, 9, 7], h: 13, y0: 10 }];
  const hall = [{ at: [0.1, 0.1, 17.9, 13.9], h: 20 }, ...[0, 1, 2, 3, 4, 5].map((k) => ({ at: [k * 3 + 0.4, 0.3, k * 3 + 2.6, 13.7], h: 19.9, in: true }))];
  const all = [
    [model(stepped, 0, G, Uint16Array), 'ec1269d742ab'], [model(wings, 0, { ...G, c: 1, s: 0, K: 6 }, Uint32Array), 'b4c7d2f768fe'],
    // (faces that face anyhow; and a hall most of which is lined with walls that face inward: by those it is open air, and that test is left out)
    [model([...wings, ...stepped, ...stepped], 0.5, { ...G, c: -0.28, s: 0.96, K: 3 }, Uint16Array), '8749f53c766a'], [model(hall, 0, { ...G, K: 5 }, null), '179750d012bb'], [model([{ at: [1, 1, 2, 2], h: 1, y0: 0.9 }], 0, { ...G, K: 1 }, null), 'null'],
  ].map(([o, was]) => ({ o, was, at1: roomSpace(o) }));
  const sum = (r) => { if (!r) return 'null'; const h = createHash('sha1'); for (const k of ['clip', 'rooms', 'inset']) h.update(new Uint8Array(r[k].buffer, r[k].byteOffset, r[k].byteLength)); return h.digest('hex').slice(0, 12); };
  assert.deepEqual(all.map((q) => sum(q.at1)), all.map((q) => q.was), 'as v1.30.30 had them');
  for (const ms of [0, 0.05, 2]) for (const q of all) { const j = roomSpaceSteps(q.o); let n = 0; do { assert.equal(j.result, undefined, 'no result before it is done'); n++; } while (!j.step(ms)); assert.deepEqual(j.result, q.at1); assert.ok(j.step(ms)); if (!ms && q.at1) assert.ok(n > 40, `${n} steps`); }
  // (all under way at once, by turns, and others asked for whole in between)
  const jobs = all.map((q) => roomSpaceSteps(q.o));
  for (let k = 0, left = jobs.length; left; k++) { left = jobs.filter((j) => !j.step(0)).length; if (k % 20 === 5) { const q = all[k % all.length]; assert.deepEqual(roomSpace(q.o), q.at1); } }
  jobs.forEach((j, k) => assert.deepEqual(j.result, all[k].at1));
});

test('a piece hangs from a point, swings about it, and falls when it is let go; two pinned together stay together', async () => {
  assert.ok(await loadChunkPhysics());
  const W = createChunkWorld();
  const a = W.addBody({ x: 3, y: 20, z: 0, boxes: [[0, 0, 0, 1, 1, 1]], density: 1 / 8, tag: 'a' });
  W.hang(a, 0, 22, 0, 1.0);
  assert.ok(W.held(a));
  for (let k = 0; k < 30; k++) W.step(1 / 60);
  assert.ok(Math.abs(Math.hypot(a.x, a.y - 22, a.z) - Math.hypot(3, 2)) < 0.4, `it keeps its distance from the pin (${Math.hypot(a.x, a.y - 22, a.z).toFixed(2)})`);
  assert.ok(a.y > 17, 'and has not fallen');
  for (let k = 0; k < 120; k++) W.step(1 / 60);
  assert.ok(!W.held(a), 'the pin lets go after its time');
  assert.ok(a.y < 10, `then it falls (${a.y.toFixed(1)})`);
  const b = W.addBody({ x: 20, y: 30, z: 0, boxes: [[0, 0, 0, 1, 1, 1]], density: 1 / 8, vel: [4, 0, 0] }), c2 = W.addBody({ x: 20, y: 33, z: 0, boxes: [[0, 0, 0, 1, 1, 1]], density: 1 / 8, vel: [-4, 0, 0] });
  W.link(b, c2, 20, 31.5, 0, 5);
  for (let k = 0; k < 40; k++) W.step(1 / 60);
  assert.ok(Math.hypot(b.x - c2.x, b.y - c2.y, b.z - c2.z) < 3.6, 'the two stay pinned though thrown apart');
  W.release(b);
  assert.ok(!W.held(b) && !W.held(c2));
  W.removeBody(a); W.removeBody(b); W.removeBody(c2);
  W.dispose();
  // (the simple rule has no pins: asking for one is nothing)
  const Sw = createChunkWorld({ simple: true }), d = Sw.addBody({ x: 0, y: 5, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] });
  Sw.hang(d, 0, 8, 0, 1); Sw.link(d, d, 0, 0, 0, 1); Sw.release(d);
  assert.equal(Sw.held(d), false);
});

test('is a point within an outline: the same answer from a big outline sorted into strips as from asking every segment', () => {
  const slow = (segs, px, pz) => {
    let l = false, r = false, u = false, d = false;
    for (let i = 0; i < segs.length; i += 4) {
      const [ax, az, bx, bz] = segs.slice(i, i + 4);
      if ((az > pz) !== (bz > pz)) { if (ax + (pz - az) / (bz - az) * (bx - ax) > px) r = true; else l = true; }
      if ((ax > px) !== (bx > px)) { if (az + (px - ax) / (bx - ax) * (bz - az) > pz) d = true; else u = true; }
    }
    return l && r && u && d;
  };
  let a = 7; const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  let inside = 0;
  for (const n of [0, 1, 30, 149, 151, 400, 2500]) for (let k = 0; k < 6; k++) {
    // (walls of a ring and of boxes, whole numbers among them so that points fall on their ends; some of no length)
    const segs = [];
    for (let i = 0; i < n; i++) { const t = i / n * 6.283, u = (i + 1) / n * 6.283, R = 20 + 6 * Math.sin(t * 5); if (i % 7 === 3) { const x = Math.round(rnd() * 40 - 20), z = Math.round(rnd() * 40 - 20); segs.push(x, z, x + (i % 2) * 3, z + (k % 2) * 4); } else segs.push(R * Math.cos(t), R * Math.sin(t), R * Math.cos(u), R * Math.sin(u)); }
    const q = insideOf(segs);
    for (let i = 0; i < 400; i++) { const x = i % 3 ? rnd() * 60 - 30 : Math.round(rnd() * 60 - 30), z = i % 4 ? rnd() * 60 - 30 : Math.round(rnd() * 60 - 30), w = slow(segs, x, z); if (w) inside++; assert.equal(q(x, z), w, `${n} segments, at ${x}, ${z}`); }
  }
  assert.ok(inside > 1000);
});

// ---- tools/perf_bench.mjs: what it measures is what is played
test('the speed test runs the engine the page asks for, and knows things by flags the game still sets', () => {
  const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), bench = read('tools/perf_bench.mjs');
  // (it finds the engine and three by their folders: --simple leaves the one out, three's UUIDs are drawn apart)
  assert.match(read('index.html'), /"\.\/assets\/vendor\/rapier3d-compat-[\d.]+\/rapier\.es\.js"/);
  assert.match(read('index.html'), /"\.\/assets\/vendor\/three-[\d.]+\/build\/three\.module\.js"/);
  const src = ['src', 'src/levels'].flatMap((d) => fs.readdirSync(new URL('../' + d, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => read(d + '/' + f))).join('\n');
  const flags = [...bench.match(/const FLAGS = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): '/g)].map((m) => m[1]);
  assert.ok(flags.length > 10);
  for (const k of [...flags, 'stShared', 'structId', 'structInner']) assert.match(src, new RegExp(`userData\\.${k} = (?!false)`), `userData.${k} is set nowhere in src`);
  // (and the lines of city.js it rewrites, to keep runs alike, are there)
  const city = read('src/city.js'), edits = [...bench.match(/const edits = \[([\s\S]*?)\n {6}\];/)[1].matchAll(/^ +\['([^']+)'/gm)].map((m) => m[1]);
  assert.equal(edits.length, 5);
  for (const e of edits) assert.ok(city.includes(e), `city.js no longer has "${e}"`);
});

// (the lines themselves, out of the shader: they read the same in both languages)
import { carveCloneMat, carveUniforms, LANDED } from '../src/wrestling/carve.js';
import { roomMaterial } from '../src/buildingInteriors.js';
const shaderOf = (src, lib) => { const sh = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; carveCloneMat(src, carveUniforms()).onBeforeCompile(sh); return sh; };
test('a fallen building has no lights on, a torn one that stands has; in a replay they go out when it fell', () => {
  const { fragmentShader: F, uniforms: U } = shaderOf(new THREE.MeshStandardMaterial(), THREE.ShaderLib.standard);
  const line = (k) => F.match(new RegExp(`(?:float|bool) ${k} = ([^;]+);`))[1], far = carveUniforms().uCarveMin.at[0].x;
  const dead = ({ mode = 4, w = 1, piece = 0, fell = far, now = 50 }) => new Function('uCarveMode', 'uCarveG0', 'vPiece', 'uCarveMin', 'uCarveT', `const carveDown = ${line('carveDown')}; return ${line('carveDead')};`)(mode, { w }, { x: piece }, [{ x: fell }], now);
  assert.equal(dead({}), false, 'what stands'); assert.equal(dead({ piece: 1001 }), false); assert.equal(dead({ mode: 1, w: 0 }), false); assert.equal(dead({ mode: 0, w: 0 }), false);
  assert.equal(dead({ piece: 1002 }), true, 'a loose piece'); assert.equal(dead({ mode: 2.25, w: 255 }), true, 'the foot');
  assert.equal(dead({ fell: 40 }), true, 'what is left standing of it'); assert.equal(dead({ fell: 40, now: 39 }), false, 'wound back'); assert.equal(dead({ mode: 4.5, fell: 40 }), true);
  for (const k of ['uCarveT', 'uCarveDust']) assert.ok(U[k], k);
  // (the foot's walls go by the same mark as its rooms, and give it up when another building gets the piece: one that stands has its lights)
  const city = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), body = (name) => city.match(new RegExp(`^function ${name}\\([\\s\\S]*?\\n}`, 'm'))[0];
  assert.match(body('_stFoot'), /const set = [^\0]*?uCarveG0\.value\.w = 255;[^\0]*?st\.foot\.push\(im\)/); assert.match(body('_takePiece'), /if \(im\) \{[^\0]*?uCarveG0\.value\.w = 0;[^\0]*?\} else \{/);
  // (off before the look layer puts its own lit windows in, which asks for itself)
  assert.ok(F.indexOf('if ( carveDead ) totalEmissiveRadiance') < F.indexOf('#include <emissivemap_fragment>')); assert.match(fs.readFileSync(new URL('../src/look.js', import.meta.url), 'utf8'), /if \( ! carveDead \) totalEmissiveRadiance \+= lookWin/);
  const R = shaderOf(roomMaterial(), THREE.ShaderLib.lambert).fragmentShader; assert.match(R, /if \( carveDead \) roomLit \*= 0\.0/); assert.ok(R.indexOf('bool carveDead') < R.indexOf('roomLit *= 0.0'));
  assert.match(fs.readFileSync(new URL('../src/game.js', import.meta.url), 'utf8'), /stInnerView\(true, world\.time\)/, 'a replay tells the time');
});
test('dust settles on a piece once it is down, and is off it again in a replay of before', () => {
  const V = THREE.ShaderLib.standard.vertexShader.match(/if \( aPiece\.y > 5\.0 \) \{([^}]+)\}/)[1], step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const at = (tag, now) => { const p = { x: 1002, y: tag, z: 0 }; if (tag > 5) new Function('vPiece', 'aPiece', 'uCarveT', 'smoothstep', 'mix', V)(p, { y: tag }, now, step, (a, b, t) => a + (b - a) * t); return p; };
  assert.deepEqual([at(0.8, 30).y, at(0.8, 30).z], [0.8, 0], 'in the air: embers, no dust');
  const t = [19, 20, 21, 23, 60].map((now) => at(LANDED + 20, now)); assert.deepEqual([t[0].z, t[1].z, t[3].z, t[4].z], [0, 0, 1, 1]); assert.ok(t[2].z > 0.2 && t[2].z < 0.8); assert.ok(t[0].y > 0.79 && t[4].y < 0.21, 'its embers go out');
});

test('the rooms of loose pieces are drawn as far as those of what stands; a piece that sinks away only where it is seen', () => {
  // (the function as it stands in its file: city.js itself wants a browser)
  const src = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n').match(/\nfunction _stCull\(camera\) \{[\s\S]*?\n\}/)[0], recs = [], shown = new Map(), eye = new THREE.Vector3();
  const look = (load = 0) => { new Function('_stReplay', '_structs', '_stRecs', '_stLoad', '_cullF', '_cullM', '_cullC', '_cullS', '_stShow', src + '\nreturn _stCull;')(false, [{ meshes: [], W: 9, D: 9, H: 9, x: 0, z: 0, kit: -1 }], recs, load, new THREE.Frustum(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Sphere(), (im, on) => shown.set(im, on))(cam); };
  const cam = new THREE.PerspectiveCamera(60, 1.6, 0.5, 3000), from = (x) => { cam.position.copy(eye.set(x, 4, 0)); cam.lookAt(0, 4, 0); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.updateProjectionMatrix(); };
  const piece = (o = {}) => { const rooms = { userData: { stRooms: true } }, shell = { userData: {} }, rec = { body: { x: 0, y: 4, z: 0 }, r: 5, fade: -1, meshes: [shell, rooms], ...o }; recs.push(rec); return { rec, rooms, shell }; }, a = piece(), b = piece({ body: { x: 400, y: 4, z: 0 } });
  const at = (x, load) => { from(x); look(load); return [shown.get(a.shell), shown.get(a.rooms)]; };
  assert.deepEqual(at(90), [true, true]); assert.deepEqual(at(128), [true, true], 'a little further once they show'); assert.deepEqual(at(150), [true, false]); assert.deepEqual(at(128), [true, false]); assert.deepEqual(at(120), [true, true]); assert.deepEqual(at(100, 1), [true, false], 'nearer when the machine is behind');
  assert.deepEqual([shown.get(b.shell), shown.get(b.rooms)], [false, false], 'behind the camera');
  // (sinking away: it has no body any more)
  for (const q of [a, b]) { q.rec.body = null; q.rec.fade = 1; } assert.deepEqual(at(90), [true, true]); assert.deepEqual([shown.get(b.shell), shown.get(b.rooms)], [false, false]);
  const c = piece({ body: null, held: {} }); at(90); assert.deepEqual([shown.get(c.shell), shown.get(c.rooms)], [true, true], 'in its hand');
});

test("the great buildings' rooms: every row's plans and halls are there, and its halls are made, whole and inside the building", () => {
  assert.equal(museumOf('field_museum').wall, 'mwStone'); assert.equal(museumOf('field_museum', 'nyc'), null); assert.ok(museumOf('grand_central_terminal', 'nyc').halls); assert.ok(!museumOf('grand_central_terminal', 'chicago'));
  const nx = 6, ny = 3, nz = 6, K = 3, N = nx * ny * nz, W = 18, D = 18, H = 9, all = Array.from({ length: N }, (_, i) => i);
  let halls = 0;
  try {
    for (const [city, rows] of Object.entries(GREAT)) for (const [id, m] of rows) {
      const name = `${city} ${id}`; assert.ok(m.ground || m.use || m.halls, name);
      for (const k of [...(m.ground || []), ...(m.up || [])]) assert.ok(LAYOUTS[k], `${name}: plan ${k}`);
      GREAT.test = [[/^it$/, m]];
      const p = planRooms({ S: { nx, ny, nz, N, type: 'frame', solid: new Uint8Array(N).fill(1) }, core: new Uint8Array(N), rooms: new Uint8Array(N).fill(15), clip: new Uint8Array(N * K ** 3).fill(255), inset: new Float32Array(N * 4).fill(0.32), K, W, D, sx: 3, sy: 3, sz: 3, seq: 5, color: new THREE.Color(0.7, 0.7, 0.7), land: 'it', city: 'test', use: '' });
      assert.equal(!!m.halls, !!(p && p.halls), `${name}: no room for its halls`); if (!m.halls) continue;
      let n = 0; while (!hallsReady(p, 0.5)) n++; assert.ok(n < 500); halls += p.halls.length;
      for (const h of p.halls) for (const g of h.parts.values()) for (const a of g) assert.ok(a.every(Number.isFinite), `${name}: ${h.o.hall}`);
      assert.ok(hallCells(p, [...h0(p)]).length > 1, name); assert.ok(hallClear(p).some((v) => v === 64), name);
      const inn = { g: new THREE.BufferGeometry(), ranges: new Int32Array(N * 2).fill(-1), n: 0 }; fillRooms(p, inn, all); assert.ok(inn.n / 2 < 140000, `${name}: ${inn.n / 2} triangles`);
      // (what stands out of the walls the mask cuts off, but not far)
      const P = inn.g.attributes.position.array, k = p.size / 32767; for (let i = 0; i < inn.n * 4; i += 4) if (!(Math.abs(P[i] * k) < W / 2 + 4 && Math.abs(P[i + 2] * k) < D / 2 + 4 && P[i + 1] * k > -0.6 && P[i + 1] * k < H + 0.6)) assert.fail(`${name}: ${P[i] * k}, ${P[i + 1] * k}, ${P[i + 2] * k}`);
    }
  } finally { delete GREAT.test; }
  assert.ok(halls > 100, `${halls} halls`);
  function* h0(p) { for (const i of p.halls[0].parts.keys()) { yield i; return; } }
});

test('a fountain\'s water is no part of what its tower is cut from', () => {
  const src = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n').match(/\nfunction _stOwnSlots\(b\) \{[\s\S]*?\n\}/)[0], slots = new Function('_GLB_MARKER', src + '\nreturn _stOwnSlots;')(new THREE.Object3D());
  const top = new THREE.Group(), piece = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), [wall, face, jet] = [piece(), piece(), piece()]; new THREE.Group().add(top.add(wall, face, jet));
  jet.material.transparent = true; jet.userData.stays = true;
  assert.deepEqual(slots({ customMesh: top }).map((s) => s.im), [wall, face]); // (a see-through wreck is linked on the spot: a second of standing still)
  assert.match(fs.readFileSync(new URL('../src/levels/grantPark.js', import.meta.url), 'utf8'), /M\.fountainWater\); jet\.userData\.stays = true/);
});
