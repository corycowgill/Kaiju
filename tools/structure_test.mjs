// The structural solver (src/structure.js): what stands, what is crushed, what comes loose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStructure, strike, settle, fail, boxesOf, massOf, integrity, standingLevels, groupsOf, splitChunk, freeChunk, crushOf, shownId, STRUCT_TUNE } from '../src/structure.js';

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
