// The broken ground without a picture of it: the height field a blow is stamped into (src/groundField.js), and the reader that
// finds out what a city's ground is made of and sets its sheets up to be cut open (src/groundSurface.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GroundField, KIND, CELL, TILE, N, PAGE, AREA, PLATE, RISE, LIP, MAX_DEPTH, MAX_RIM, bowl, landing, press, sag, pack, pack2, hash2, plateX, plateZ, isHard, isBlocked, boxDist, planDist } from '../src/groundField.js';
import { GroundSurface, readGround, kindOf, HOLE } from '../src/groundSurface.js';

const ALL = (kind, clear = 30) => ({ at: () => kind, clear: () => clear });
const field = (surface, tiles = 400) => { const F = new GroundField({ tiles, surface }); F.now = 10; return F; };
/** Every sample that belongs to a tile, once: f(x, z, height to come, broken). */
const each = (F, f) => { for (let p = 0; p < F.top; p++) if (F.used[p]) for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) { const o = (p * AREA + j * PAGE + i) * 4; f(F.tx[p] * TILE + (i - 1) * CELL, F.tz[p] * TILE + (j - 1) * CELL, F.d[o], Math.floor(F.d[o + 3] / 65536) / 63.5, F.d[o + 3] & 15); } };
const feet = (x, z, gap = 5.4) => [{ x: x - gap, z, yaw: -0.25, L: 6.6, W: 5, r: 6 }, { x: x + gap, z, yaw: 0.25, L: 6.6, W: 5, r: 6 }];

test('numbers packed four to a sample come back as they were, and a float of 32 bits holds them whole', () => {
  for (const b of [0, 0.5, 1, 1.37, 2]) for (const b0 of [0, 0.7, 2]) for (const burnt of [0, 0.4, 1]) for (const k of [0, 4, 10]) {
    const v = pack(b, b0, burnt, k); assert.equal(Math.fround(v), v);
    assert.ok(Math.abs(Math.floor(v / 65536) / 63.5 - b) < 0.009 && Math.abs((Math.floor(v / 512) & 127) / 63.5 - b0) < 0.009 && Math.abs(((v >> 4) & 31) / 31 - burnt) < 0.017 && (v & 15) === k);
  }
  for (const h of [-MAX_DEPTH, -0.5, 0, LIP, MAX_RIM]) for (const s of [0, 0.5, 1]) { const v = pack2(h, s, 1); assert.equal(Math.fround(v), v); assert.ok(Math.abs(Math.floor(v / 4096) / 256 - 8 - h) < 0.0021 && Math.abs(((v >> 6) & 63) / 63 - s) < 0.009 && (v & 63) === 63); }
});

test('the vertex shader throws the same dice as the field: the plates it draws are the plates the ground was broken along', () => {
  const src = fs.readFileSync(new URL('../src/groundView.js', import.meta.url), 'utf8'), at = src.indexOf('float gHash( ivec2 c, int s )'), body = src.slice(at, src.indexOf('\n}', at));
  const [, kx, ky, ks] = /c\.x \) \* (\d+)u \+ uint\( c\.y \) \* (\d+)u \+ uint\( s \) \* (\d+)u/.exec(body), [, r1, k2] = /n >> (\d+)u \) \) \* (\d+)u/.exec(body), [, r2, all] = /n >> (\d+)u \) \) \/ ([\d.]+)/.exec(body);
  const u = (v) => BigInt.asUintN(32, BigInt(v)), glsl = (x, y, s) => { let n = u(u(x) * BigInt(kx) + u(y) * BigInt(ky) + u(s) * BigInt(ks)); n = u((n ^ (n >> BigInt(r1))) * BigInt(k2)); return Number(n ^ (n >> BigInt(r2))) / +all; };
  for (let i = 0; i < 4000; i++) { const x = ((i * 7919) % 1601) - 800, z = ((i * 104729) % 1601) - 800, s = i % 70; assert.equal(glsl(x, z, s), hash2(x, z, s)); }
  assert.match(src, /gHash\( c, 1 \+ s \), gHash\( c, 2 \+ s \)/); // (the plate's middle: plateX, plateZ)
  // (and they are dice: even, and not the same in a row)
  let sum = 0; for (let i = 0; i < 2000; i++) sum += hash2(i % 50, (i / 50) | 0, 3); assert.ok(Math.abs(sum / 2000 - 0.5) < 0.03);
});

test('a bowl: as deep as asked, a raised rim where it was asked for, flat past its reach, and no wall steeper than earth stands', () => {
  for (const [r, depth] of [[4, 0.9], [6, 1.7], [8, 2.4]]) for (const seed of [1, 9, 40]) {
    const s = bowl({ x: 3, z: -2, r, depth, seed }); let crest = 0, at = 0;
    assert.ok(Math.abs(s.at(3, -2)[0] + depth) < 0.02);
    for (let a = 0; a < 6.28; a += 0.7) for (let d = 0, was = null; d < r * 2.2; d += 0.25) {
      const q = s.at(3 + Math.cos(a) * d, -2 + Math.sin(a) * d), h = q[0];
      if (was !== null) assert.ok(Math.abs(h - was) / 0.25 < 1.15, `${r} u wide, ${depth} deep: a slope of ${(Math.abs(h - was) / 0.25).toFixed(2)}`);
      was = h; if (h > crest) { crest = h; at = d; }
      if (d > r * 1.95) assert.ok(q[1] < 0 && Math.abs(h) < 1e-6);
    }
    assert.ok(crest > depth * 0.2 && crest < depth * 0.5 && Math.abs(at - r) < r * 0.35);
    for (let a = 0; a < 6.28; a += 0.3) { const q = s.at(3 + Math.cos(a) * (r * 2), -2 + Math.sin(a) * (r * 2)); assert.ok(q[1] <= 0 || (3 + Math.cos(a) * r * 2 <= s.x1)); }
  }
});

test('a landing: two soles deep, a saddle between them; a sole alone in grass: a print, and none in a street', () => {
  const s = landing({ feet: feet(0, 0), depth: 1.8 }), l = s.at(-5.4, 0)[0], m = s.at(0, 0)[0], r = s.at(5.4, 0)[0];
  assert.ok(Math.abs(l + 1.8) < 0.1 && Math.abs(r + 1.8) < 0.1 && m < -0.3 && m > -1.5);
  const p = press({ x: 2, z: 3, yaw: 0.4, L: 6.6, W: 5, depth: 0.5 });
  const grass = field(ALL(KIND.GRASS)), street = field(ALL(KIND.ASPHALT)); grass.stamp(p); street.stamp(p); grass.now = 20;
  assert.ok(grass.heightAt(2, 3) < -0.35 && grass.brokenAt(2, 3) > 0); assert.equal(street.count, 0);
  const g = sag({ x: 0, z: 0, W: 14, D: 10, depth: 1.2, wide: 8 }), F = field(ALL(KIND.ASPHALT)); F.stamp(g); F.now = 60;
  assert.ok(F.heightAt(9, 0) < -0.3, 'the street beside a lot sags'); assert.ok(Math.abs(F.heightAt(40, 0)) < 1e-6);
});

test('hard ground breaks along its plates: each goes whole or stays whole', () => {
  const F = field(ALL(KIND.ASPHALT)); F.stamp(bowl({ x: 0.7, z: 0.3, r: 6, depth: 1.7 })); F.now = 20;
  let broken = 0, whole = 0;
  for (let iz = -6; iz < 6; iz++) for (let ix = -6; ix < 6; ix++) {
    const x = plateX(ix, iz), z = plateZ(ix, iz), b = F.brokenAt(x, z) > 0;
    if (b) broken++; else whole++;
    // (round its middle, well inside: the nearest other middle is much farther off)
    let near = 9; for (let b2 = -1; b2 <= 1; b2++) for (let a = -1; a <= 1; a++) if (a || b2) near = Math.min(near, Math.hypot(plateX(ix + a, iz + b2) - x, plateZ(ix + a, iz + b2) - z));
    if (near > 1.7) for (let k = 0; k < 6; k++) assert.equal(F.brokenAt(x + Math.cos(k) * 0.25, z + Math.sin(k) * 0.25) > 0, b);
  }
  assert.ok(broken > 15 && whole > 40);
  each(F, (x, z, h, b) => { if (b > 0.95) return; assert.ok(h >= LIP - 9 - 1e-6); if (b > 0.5 && b < 0.55) assert.ok(h >= LIP - 1e-6, 'the edge of a cut lies under the sheet beside it'); });
});

test('a standing house, water and a deck hold the ground at their feet', () => {
  const W = [9, 0, Math.cos(0.5), Math.sin(0.5), 4, 6], S = { at: (x) => (x < -5 ? KIND.WATER : KIND.ASPHALT), clear: (x) => Math.max(0, x + 5) }, F = field(S);
  F.stamp(bowl({ x: 1, z: 0, r: 7, depth: 2 }), { walls: [W] });
  F.now = 30; let cut = 0;
  each(F, (x, z, h, b) => { if (b <= 0.5) return; cut++; assert.ok(x > -5, `cut at ${x}: water`); assert.ok(boxDist(W, x, z) > 0, `cut under the house, ${boxDist(W, x, z)}`); if (h < -0.8) assert.ok(boxDist(W, x, z) > 0.5 && x > -4.4); });
  assert.ok(cut > 200 && F.heightAt(1, 0) < -1.5);
  const D = field(ALL(KIND.DECK, 0)); D.stamp(bowl({ x: 0, z: 0, r: 6, depth: 2 })); assert.equal(D.count, 0); // (a pier is not ground)
  assert.ok([8, 9, 10].every(isBlocked) && [0, 1, 2, 3].every(isHard) && ![4, 5, 6, 7].some((k) => isHard(k) || isBlocked(k)));
});

test('two blows in one place never add up, and nothing goes deeper than the deepest there may be', () => {
  const F = field(ALL(KIND.GRASS)), blow = bowl({ x: 0, z: 0, r: 6, depth: 1.5 }), low = () => { let m = 0; each(F, (x, z, h) => { m = Math.min(m, h); }); return m; };
  F.stamp(blow); const once = low(); F.now = 20; F.stamp(blow); assert.ok(Math.abs(low() - once) < 0.01);
  for (let k = 0; k < 6; k++) { F.now += 5; F.stamp(bowl({ x: k - 3, z: k % 2, r: 7, depth: 9, seed: k + 1 })); }
  each(F, (x, z, h) => assert.ok(h >= -MAX_DEPTH - 1e-6 && h <= MAX_RIM + 1e-6));
  // (no rim of a second blow standing in the hole of the first)
  const G = field(ALL(KIND.ASPHALT)); G.stamp(bowl({ x: 0, z: 0, r: 7, depth: 2 })); G.now = 20; G.stamp(bowl({ x: 7, z: 0, r: 7, depth: 2, seed: 4 })); G.now = 40;
  assert.ok(G.heightAt(0, 0) < -1.4, 'the second rim has filled the first hole');
});

test('the ground goes down as the front passes, and a clock set back finds it whole', () => {
  const F = field(ALL(KIND.ASPHALT)); F.stamp(bowl({ x: 0, z: 0, r: 6, depth: 1.7 }), { speed: 20 });
  F.now = 9.9; assert.ok(Math.abs(F.heightAt(0, 0)) <= LIP + 0.003);
  F.now = 10 + RISE; const mid = F.heightAt(0, 0), edge = F.heightAt(3.5, 0); F.now = 12;
  assert.ok(mid < -1.5 && edge > F.heightAt(3.5, 0) + 0.02, 'the front has not run out');
  const deep = F.heightAt(0, 0); F.now = 15; F.stamp(bowl({ x: 1, z: 0, r: 7, depth: 2.6, seed: 2 }));
  F.now = 14; assert.ok(Math.abs(F.heightAt(0, 0) - deep) < 0.01, 'between two blows it lies as the first left it');
  F.now = 20; assert.ok(F.heightAt(0, 0) < deep - 0.5); assert.ok(Math.abs(F.restAt(0, 0) - F.heightAt(0, 0)) < 1e-6);
});

test('a blow written a little at a time ends as one written at once, and the same blows leave the same ground', () => {
  const S = { at: (x, z) => (z > 3 ? KIND.GRASS : KIND.ASPHALT), clear: () => 25 }, A = field(S), B = field(S), C = field(S), blows = [landing({ feet: feet(0, 0), depth: 1.8, seed: 3 }), bowl({ x: 9, z: 6, r: 5, depth: 1.2, seed: 8 })];
  for (const b of blows) { A.stamp(b); C.stamp(b); B.stamp(b, { later: true }); }
  let n = 0; while (B.jobs.length) { B.run(0); n++; }
  assert.ok(n > 8, `${n} goes`); assert.deepEqual(A.d, C.d);
  // (spread: where it struck is there at once, the rest in the next frames)
  const D = field(S), clock = performance.now; let ms = 0; performance.now = () => (ms += 1); // (a slow phone: a tile takes a millisecond)
  let job; try { D.stamp(blows[1], { later: true }); job = D.stamp(blows[0], { spread: true }); } finally { performance.now = clock; }
  D.now += 0.3; for (const f of feet(0, 0)) for (const [u, v] of [[0, 0], [2, 0], [-2, 0], [0, 2.6], [0, -2.6]]) assert.ok(D.heightAt(f.x + u, f.z + v) < -1.2, 'a sole hangs over whole street');
  assert.ok(job.i < job.tiles.length && D.jobs[0] === job && !D.dim.length, `${job.i} of ${job.tiles.length}`);
  while (D.jobs.length) D.run(0); assert.ok(job.i === job.tiles.length && job.tiles.slice(0, 6).every((t) => t[2] < 9.1)); D.now = A.now;
  const at = (F) => { const m = new Map(); each(F, (x, z, h, b, k) => m.set(x + ':' + z, [h, b, k])); return m; }, a = at(A), b = at(B);
  const c = at(D); assert.equal(a.size, b.size); assert.equal(a.size, c.size); for (const [k, v] of a) { assert.deepEqual(b.get(k), v); assert.deepEqual(c.get(k), v); }
});

test('tiles meet: what two of them say of their seam is the same, and no cut stops at a tile that was never made', () => {
  const S = { at: (x, z) => (x + z * 0.4 > 6 ? KIND.GRASS : KIND.PAVING), clear: () => 25 }, F = field(S); F.stamp(landing({ feet: feet(3, -2), depth: 1.8 })); F.stamp(bowl({ x: 20, z: 4, r: 7, depth: 1.5 }));
  const at = (p, i, j) => { const o = (p * AREA + j * PAGE + i) * 4; return [F.d[o], F.d[o + 3]]; };
  for (let p = 0; p < F.top; p++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const q = F.page(F.tx[p] + dx, F.tz[p] + dz);
    for (let k = 1; k <= N + 1; k++) { const a = dx ? at(p, N + 1, k) : at(p, k, N + 1); if (q < 0) assert.ok(Math.floor(a[1] / 65536) / 63.5 <= 0.5); else assert.deepEqual(a, dx ? at(q, 1, k) : at(q, k, 1)); }
  }
});

test('the field is full: prints far away make room, a crater and what lies near stays', () => {
  const F = field(ALL(KIND.GRASS), 160); F.stamp(bowl({ x: 0, z: 0, r: 6, depth: 1.8 })); const deep = F.restAt(0, 0);
  for (let k = 0; k < 160; k++) { F.now += 1; F.stamp(press({ x: 140 + k * 9, z: 60 + (k % 5) * 14, yaw: k, L: 6.6, W: 5, depth: 0.4 })); }
  assert.ok(F.count <= 160 && F.top === 160 && F.at.size === F.count); assert.equal(F.restAt(0, 0), deep);
  for (const [key, p] of F.at) assert.ok(F.used[p] && GroundField.key(F.tx[p], F.tz[p]) === key);
  F.clear(); assert.equal(F.count, 0); assert.equal(F.heightAt(0, 0), 0);
});

test('what the card holds is what the field says: a tile made and left whole is sent too, in a second run and in a full field', () => {
  const card = new Float32Array(300 * AREA * 4), F = field({ at: (x, z) => (Math.abs(x % 60) < 14 || Math.abs(z % 60) < 14 ? KIND.ASPHALT : KIND.GRASS), clear: () => 30 }, 300);
  let made = 0;
  for (let run = 0; run < 3; run++) {
    F.clear();
    for (let k = 0; k < 60; k++) {
      const x = (hash2(k, run, 1) - 0.5) * 700, z = (hash2(k, run, 2) - 0.5) * 700; F.now = k; F.stamp(k % 3 ? landing({ feet: feet(x, z), depth: 1.3, seed: k + 1 }) : bowl({ x, z, r: 2.5, depth: 0.5, seed: k + 1 }));
      for (const p of F.dirty) card.set(F.d.subarray(p * AREA * 4, (p + 1) * AREA * 4), p * AREA * 4);
      F.dirty.clear();
    }
    for (let p = 0; p < F.top; p++) if (F.used[p]) { made++; assert.deepEqual(card.subarray(p * AREA * 4, (p + 1) * AREA * 4), F.d.subarray(p * AREA * 4, (p + 1) * AREA * 4), `run ${run}, page ${p}: another street's`); }
  }
  assert.ok(made > 800);
});

// ------------------------------------------------------------------ the reader
const named = (name, more = {}) => Object.assign(new THREE.MeshStandardMaterial(more), { name });
const sheet = (x0, z0, x1, z1, y = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 4, 4); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return g; };
const merge = (...gs) => { const P = [], ix = []; for (const g of gs) { const b = P.length / 3; P.push(...g.attributes.position.array); for (const i of g.index.array) ix.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const block = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g; };
const town = () => {
  const scene = new THREE.Scene(), add = (g, m) => { const o = new THREE.Mesh(g, m); scene.add(o); return o; }, out = { scene };
  out.road = add(sheet(-50, -50, 50, 50), named('asphalt'));
  out.lawn = add(sheet(10, 10, 40, 40, 0.03), named('lawn'));
  out.line = add(sheet(-50, -1, 50, -0.8, 0.02), named('yellow line', { transparent: true }));
  out.stone = named('granite'); // (a plaza's floor and the walls that stand on it, in one mesh; and the same stone on a wall elsewhere)
  out.plaza = add(merge(block(-30, 0, 12, 12, 1.2, 0.4), sheet(-40, 10, -20, 30, 0.05), block(-30, 0, 28, 6, 9, 3)), out.stone);
  out.wall = add(block(30, 0, -40, 20, 12, 2), out.stone);
  out.pier = add(block(-40, 0, -40, 14, 1.1, 14), named('pier deck'));
  return out;
};
const WORLD = (T, more = {}) => ({ bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, buildings: [], isWater: (x, z) => z > 44, ...more });

test('the reader: each kind where it lies, and water, a deck and a hollow kept whole', () => {
  const T = town(), S = readGround(T.scene, WORLD(T, { cut: (x, z) => x > 30 && x < 40 && z > -20 && z < -10 }));
  for (const [x, z, k] of [[0, -20, KIND.ASPHALT], [25, 25, KIND.GRASS], [-25, 20, KIND.PAVING], [0, 47, KIND.WATER], [-40, -40, KIND.DECK], [35, -15, KIND.HOLLOW]]) assert.equal(S.at(x, z), k, `${x}, ${z}`);
  assert.ok(S.clear(-40, -40) === 0 && S.clear(0, 47) === 0 && S.clear(35, -15) === 0 && Math.abs(S.clear(0, 34) - 10) < 2 && S.clear(0, -20) > 20);
  assert.ok(Math.abs(S.deckTop(-40, -40) - 1.1) < 0.02 && S.deckTop(0, 0) === 0);
  for (const [n, k] of [['Chicago track bed', KIND.GRAVEL], ['beach sand', KIND.SAND], ['brick walk', KIND.BRICK], ['road paint yellow', KIND.ASPHALT], ['reflecting pool', KIND.WATER]]) assert.equal(kindOf(named(n)), k, n);
});

test('the reader: a pier as low as the street is no ground, a broad landfill and a shore are', () => {
  const T = town(), S = readGround(T.scene, WORLD(T, { isWater: (x, z) => z > 10 && (x < -45 || (x > -38 && x < 0)) }));
  assert.equal(S.at(-41.5, 30), KIND.DECK); for (const [x, z] of [[-41, -5], [20, 30], [2, 30], [-20, 8]]) assert.ok(!isBlocked(S.at(x, z)), `${x}, ${z} is a ${S.at(x, z)}`);
});

test('the reader: every sheet that lies is cut by the mark, nothing that stands is, and not a triangle is lost', () => {
  const T = town(), all = T.plaza.geometry.index.count / 3, S = readGround(T.scene, WORLD(T)), cut = (o) => o.material.stencilWrite && o.material.stencilFunc === THREE.NotEqualStencilFunc && o.material.stencilRef === HOLE;
  assert.ok([T.road, T.lawn, T.line].every(cut)); assert.ok(!cut(T.wall) && !cut(T.pier) && !cut(T.plaza)); assert.ok(!T.stone.stencilWrite, 'the stone of the walls would have holes looked through it');
  const lie = S.sheets.map((s) => s.mesh).find((o) => ![T.road, T.lawn, T.line].includes(o)); assert.ok(lie && cut(lie) && lie.parent === T.scene, 'the plaza floor is no sheet of its own');
  const ix = T.plaza.geometry.index.array; let left = 0; for (let t = 0; t < ix.length; t += 3) if (ix[t] !== ix[t + 1]) left++;
  assert.equal(left + lie.geometry.index.count / 3, all);
  // (the house there falls and its mesh is wiped: its floor goes too; whole again, it is back)
  const g = T.plaza.geometry, own = g.index.array.slice(), L = lie.geometry.index.array, was = L.slice();
  g.index.array.fill(0); g.index.needsUpdate = true; S.follow(); assert.ok(L.every((v, i) => i % 3 === 0 || L[i - i % 3] === v), 'the floor of a house that is gone still lies there');
  g.index.array.set(own); g.index.needsUpdate = true; S.follow(); assert.deepEqual(L, was);
});

test('the reader: no draw of its own for a street with a few kerbs on it, nor for a doorstep', () => {
  const T = town(), before = T.scene.children.length, tile = (x, z) => { const g = new THREE.PlaneGeometry(0.6, 0.6); g.rotateX(-Math.PI / 2); g.translate(x, 0.04, z); return g; };
  T.road.geometry = merge(T.road.geometry, block(0, 0, -20, 8, 0.6, 0.4)); // (32 triangles that lie, 12 of a kerb)
  T.wall.geometry = merge(T.wall.geometry, ...Array.from({ length: 16 }, (_, i) => tile(24 + i * 0.7, -38))); T.scene.remove(T.plaza);
  const S = readGround(T.scene, WORLD(T), null, true), P = T.wall.geometry.attributes.position, F = field(S);
  assert.equal(T.scene.children.length, before - 1, 'a sheet was added'); assert.ok(T.road.material.stencilWrite && !T.wall.material.stencilWrite);
  F.stamp(bowl({ x: 28, z: -36, r: 5, depth: 1.8 })); F.now = 20; for (const p of F.dirty) S.low.stir(F, p); for (let k = 0; k < 4; k++) S.low.run(F, F.now);
  let left = 0; for (let v = 0; v < P.count; v++) if (P.array[v * 3 + 1] > 0.03 && P.array[v * 3 + 1] < 0.05 && F.brokenAt(P.array[v * 3], P.array[v * 3 + 2]) && Math.abs(F.heightAt(P.array[v * 3], P.array[v * 3 + 2])) > 0.02) left++;
  assert.equal(left, 0, `${left} corners of a doorstep hang over the hole`);
});

test('the reader, a second city: a material cut itself is given back, and may be a wall there', () => {
  const T = town(), road = T.road.material; readGround(T.scene, WORLD(T)); assert.ok(T.road.material === road && road.stencilWrite);
  const U = town(); U.wall.material = road; readGround(U.scene, WORLD(U)); assert.ok(!road.stencilWrite || U.wall.material !== road, 'a wall with a hole in it');
});

test('what stands low on the street and belongs to a larger mesh goes down with it, by the clock, and comes back', () => {
  const T = town(), S = readGround(T.scene, WORLD(T)), F = field(S), P = T.plaza.geometry.attributes.position, was = P.array.slice(), low = S.low;
  assert.ok(low && low.size > 0);
  F.stamp(bowl({ x: -35, z: 12, r: 6, depth: 1.8 })); F.now = 20; for (const p of F.dirty) low.stir(F, p); for (let k = 0; k < 4; k++) low.run(F, F.now);
  let down = 0; for (let v = 0; v < P.count; v++) { const d = P.array[v * 3 + 1] - was[v * 3 + 1]; if (d < -0.05) down++; if (was[v * 3 + 1] > 2.2) assert.equal(d, 0, 'a tall wall was bent'); assert.ok(Number.isFinite(d)); }
  assert.ok(down > 4, `${down} corners went down`);
  // (each tile is gone through once in three frames at the most, and not at all once all is at rest)
  const own = low._tile.bind(low); let n = 0; low._tile = (k, G) => { n++; assert.ok(!seen.has(k), `tile ${k} twice in a frame`); seen.add(k); own(k, G); }; const seen = new Set();
  for (const t of [5, 20]) { F.now = t; seen.clear(); for (let k = 0; k < 3; k++) low.run(F, t); } assert.ok(n >= 4);
  n = 0; for (const p of F.dirty) low.stir(F, p); for (let k = 0; k < 6; k++) { seen.clear(); low.run(F, 20); } assert.equal(n, 0, 'a tile sent again for its light alone is left alone'); delete low._tile;
  F.now = 5; for (let k = 0; k < 4; k++) low.run(F, F.now); for (let v = 0; v < P.count; v++) assert.ok(Math.abs(P.array[v * 3 + 1] - was[v * 3 + 1]) < LIP + 0.01, 'before the blow it stood');
  F.now = 20; for (let k = 0; k < 4; k++) low.run(F, F.now); low.reset(); assert.deepEqual(P.array, was);
});

test('a tile that made room for another is whole street again, and the kerb that had sunk in it stands', () => {
  const T = town(), S = readGround(T.scene, WORLD(T)), F = field(S, 40), P = T.plaza.geometry.attributes.position, was = P.array.slice(), low = S.low;
  const frame = () => { for (const p of F.dirty) low.stir(F, p); F.dirty.clear(); low.run(F, F.now); }, off = () => P.array.reduce((n, y, i) => n + (i % 3 === 1 && Math.abs(y - was[i]) > 0.02 ? 1 : 0), 0);
  F.stamp(bowl({ x: -35, z: 12, r: 6, depth: 1.8 })); F.now = 20; for (let k = 0; k < 4; k++) frame(); assert.ok(off() > 4);
  // (far away, where nothing low stands, until the field has no room)
  S.at = () => KIND.GRASS; S.clear = () => 30;
  for (let k = 0; k < 40 && F.at.size && F.page(-5, 1) >= 0; k++) { F.now += 1; F.stamp(bowl({ x: 200 + k * 30, z: 200, r: 6, depth: 2.5, seed: k + 1 })); frame(); }
  assert.ok(F.page(-5, 1) < 0, 'the old crater is still there'); F.now += 2; for (let k = 0; k < 4; k++) frame();
  for (let v = 0; v < P.count; v++) { const o = v * 3, h = F.heightAt(P.array[o], P.array[o + 2]); if (h === 0) assert.equal(P.array[o + 1], was[o + 1], `${P.array[o + 1]} where it stood at ${was[o + 1]}`); }
});

test('the picture of stones and grit under the footprints is the one that was looked at, byte for byte', async () => {
  Object.assign(globalThis, { window: globalThis, innerWidth: 1440, innerHeight: 900, location: { search: '?q=high' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  const { detailTexture } = await import('../src/groundView.js'), { createHash } = await import('node:crypto'), { width, data } = detailTexture().image;
  assert.equal(width, 512); assert.equal(createHash('sha256').update(data).digest('hex').slice(0, 24), '07dd3d5310b32eac716129d9');
});

// (groundFall.js itself wants a browser)
const sagSize = new Function(fs.readFileSync(new URL('../src/groundFall.js', import.meta.url), 'utf8').match(/function sagSize[\s\S]*?\n}/)[0].replace('function', 'return function'))();
test('the street sinks round a wide, low house too: never out to the limits of its square, and with a torn edge', () => {
  for (const [W, D, H] of [[20, 20, 30], [40, 40, 8], [60, 40, 10], [60, 60, 12], [80, 30, 8], [30, 12, 7]]) {
    const S = sagSize(W, D, H), heap = 0.5 + 0.05 * Math.max(W, D); let rough = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const s = sag({ x: 0, z: 0, W, D, depth: S.depth, wide: S.wide, heap, seed });
      for (let t = 0.5; t < s.R * 2; t += 1) for (const [x, z] of [[s.x0 + t, s.z0 + 0.3], [s.x0 + t, s.z1 - 0.3], [s.x0 + 0.3, s.z0 + t], [s.x1 - 0.3, s.z0 + t]]) assert.ok(s.at(x, z)[1] <= 0, `${W}x${D}x${H}, seed ${seed}: broken on the limit`);
      // (all of the lot goes down, and how far out it is broken along one wall)
      const e = []; for (let z = 2 - D / 2; z < D / 2 - 2; z += 1) { assert.ok(s.at(W / 2 - 3.5, z)[1] > 1); let x = W / 2 - 3.5; while (s.at(x, z)[1] > 0) x += 0.25; e.push(x); }
      const m = e.reduce((a, b) => a + b, 0) / e.length; rough += Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / e.length) / 24;
    }
    if (D >= 40) assert.ok(rough > 1, `${W}x${D}x${H}: its edge is drawn with a ruler (${rough.toFixed(2)} u)`);
  }
});

// (the cells of a building W x D, by where their middles are: in(u, v), -1..1 over the lot)
const planOf = (W, D, within) => { const nx = Math.round(W / 3), nz = Math.round(D / 3), P = { nx, nz, sx: W / nx, sz: D / nz, cells: new Uint8Array(nx * nz) }; for (let k = 0; k < nx * nz; k++) P.cells[k] = within(((k % nx) + 0.5) * 2 / nx - 1, (((k / nx) | 0) + 0.5) * 2 / nz - 1) ? 1 : 0; return P; };
test('a building that does not fill its lot takes down the ground it stood on, not its square; one that does, what it always did', () => {
  const lot = { x: 2, z: -3, W: 62, D: 50, rot: 0.3, depth: 0.6, wide: 5, heap: 3.6, seed: 5, arms: 11 }, c = Math.cos(0.3), s = Math.sin(0.3);
  const dug = (kind, plan) => { const F = field(ALL(kind), 900); F.stamp(sag({ ...lot, plan })); return F; }, all = (F) => F.d.slice(0, F.top * AREA * 4);
  for (const kind of [KIND.GRASS, KIND.ASPHALT]) assert.deepEqual(all(dug(kind, planOf(62, 50, () => true))), all(dug(kind, undefined)), 'a full one: to the bit');
  assert.equal(planDist(null), null); assert.equal(planDist(planOf(62, 50, () => true)), null); assert.equal(planDist(planOf(62, 50, () => false)), null);
  const oval = planOf(62, 50, (u, v) => Math.hypot(u, v) < 1), on = planDist(oval), A = dug(KIND.GRASS, oval), B = dug(KIND.GRASS, { ...oval, dist: undefined }), box = dug(KIND.GRASS), street = dug(KIND.ASPHALT, oval);
  assert.deepEqual(all(A), all(B), 'the same each time');
  let bare = 0, lines = 0, was = 0, turf = 0;
  each(A, (x, z, h, b) => { const dx = x - 2, dz = z + 3, d = on(c * dx - s * dz, s * dx + c * dz); if (b > 0.76) { bare++; if (d > 4) lines++; } else if (b > 0.5) turf++; if (d === 0) assert.ok(h < -0.3, 'all it stood on goes down'); });
  each(box, (x, z, h, b) => { if (b > 0.76) was++; });
  assert.ok(lines < bare * 0.03, `bare earth beside the walls only, but for torn turf where a slab breaks: ${lines} samples`); assert.ok(bare < was * 0.68 && turf > bare * 0.25, `${was * CELL ** 2} u2 of bare earth before, ${bare * CELL ** 2} now, ${turf * CELL ** 2} of sunk lawn`);
  // (the corner of its square, where it never was, stays whole; the street beside its walls goes down with it)
  const at = (F, u, v) => F.brokenAt(2 + c * u + s * v, -3 - s * u + c * v);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { assert.ok(at(box, a * 29, b * 23) > 0.5); assert.ok(at(A, a * 30, b * 24) < 0.5, 'a corner it never stood in'); }
  for (const [a, b] of [[32, 0], [-32, 0], [0, 26], [0, -26]]) assert.ok(at(street, a, b) > 0.5);
});
test('a court closed all round goes down less than the walls round it, and an open one is the street', () => {
  const lot = { x: 0, z: 0, W: 60, D: 48, depth: 0.6, wide: 5, heap: 3.5, seed: 5 }, round = (u, v) => Math.hypot(u, v), ring = planOf(60, 48, (u, v) => round(u, v) < 1 && round(u, v) > 0.5), horse = planOf(60, 48, (u, v) => round(u, v) < 1 && round(u, v) > 0.5 && !(u > 0 && Math.abs(v) < 0.3));
  assert.ok(planDist(ring)(0, 0) < -5 && planDist(ring)(22, 0) === 0 && planDist(ring)(40, 0) > 9 && planDist(ring)(70, 0) > 30); assert.ok(planDist(horse)(0, 0) > 5);
  // (a slit between two of its walls is no street)
  const slit = planDist(planOf(60, 48, (u, v) => round(u, v) < 1 && Math.abs(u) > 0.06)); assert.equal(slit(0, 0), 0); assert.ok(slit(28, 22) > 3);
  const F = field(ALL(KIND.GRASS), 900), G = field(ALL(KIND.GRASS), 900); F.stamp(sag({ ...lot, plan: ring })); G.stamp(sag({ ...lot, plan: horse }));
  const mean = (x) => { let t = 0; for (let k = 0; k < 49; k++) t += F.restAt(x + (k % 7) - 3, ((k / 7) | 0) - 3); return t / 49; }, pitch = mean(0), wall = mean(-22); assert.ok(pitch < -0.15 && pitch > wall * 0.6, `${pitch} against ${wall}`); assert.ok(F.brokenAt(0, 0) > 0.5 && F.brokenAt(0, 0) < 0.76, 'its turf stays'); assert.ok(F.brokenAt(-22, 0) > 1);
  assert.equal(G.restAt(0, 0), 0);
});

test('a sole on a lawn takes a narrow path down with it; wide pavement and the kerb of a street stay', () => {
  const at = (path) => { const F = new GroundField({ tiles: 40, surface: { at: (x, z) => (path(x, z) ? KIND.PAVING : KIND.GRASS), clear: () => 20 } }); F.stamp(press({ x: 20, z: 20, yaw: 0.3, L: 6.6, W: 5.8, depth: 0.5 })); return (x, z) => F.restAt(x, z); };
  const lawn = at(() => false), path = at((x) => Math.abs(x - 20) < 1), slanting = at((x, z) => Math.abs(x - z) < 1.3), wide = at((x) => x > 18 && x < 30), kerb = at((x) => x > 21);
  for (const z of [18.5, 20, 21.5]) { assert.ok(path(20, z) < -0.3, `a bridge at street level: ${path(20, z)}`); assert.ok(Math.abs(path(20, z) - lawn(20, z)) < 0.01); assert.ok(slanting(z, z) < -0.3); assert.equal(wide(20, z), 0); assert.equal(kerb(22, z), 0); assert.ok(kerb(19, z) < -0.3); }
});

test('a hole in a lawn beside a pond known by squares has a frayed edge, and never cuts more than it did', () => {
  // (a shore that goes up by squares of 4 u)
  const wet = (x, z) => x < 20 + 4 * Math.floor(z / 4), dig = (K) => {
    const F = new GroundField({ tiles: 60, surface: { at: (x, z) => (wet(x, z) ? K : KIND.GRASS), clear: (x, z) => { let d = 9; for (let a = -9; a <= 9; a += 0.5) for (let b = -9; b <= 9; b += 0.5) if (wet(x + a, z + b)) d = Math.min(d, Math.hypot(a, b)); return d; } } });
    F.stamp(bowl({ x: 32, z: 8, r: 14, depth: 1.2, seed: 3 })); return F;
  }, shore = dig(KIND.WATER), before = dig(KIND.DECK), out = [];
  let corners = 0;
  for (let z = 1; z < 15; z += 0.5) { let x0 = 99; for (let x = 16; x < 44; x += 0.5) { const b = shore.brokenAt(x, z) > 0.5; if (b) { assert.ok(!wet(x, z)); assert.ok(before.brokenAt(x, z) > 0.5, 'more cut than before'); x0 = Math.min(x0, x); } else if (before.brokenAt(x, z) > 0.5) corners++; } out.push(x0); }
  assert.ok(corners > 40, `only ${corners} samples more of the lawn are left`);
  let same = 0; for (let k = 1; k < out.length; k++) if (out[k] === out[k - 1]) same++;
  assert.ok(same < out.length * 0.6, 'straight edges beside the water');
});

test('a blow asked for ahead of its time (a body on its way down) waits for it, and one struck meanwhile in the same place stays', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/groundDamage.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), i = src.indexOf('    F.rewind(F.now);\n'), j = src.indexOf('    _view.prepare(', i);
  assert.ok(i > 0 && j > i); const write = new Function('F', src.slice(i, j)), F = new GroundField({ tiles: 400, surface: { at: () => KIND.ASPHALT, clear: () => 9 } });
  const G = { asked: [], _write(q) { F.stamp(q.shape, { t: q.o.t }); } }, at = (t, ...L) => { for (const [o, when] of L) G.asked.push({ shape: bowl(o), o: { t: when ?? t } }); F.now = t; write.call(G, F); F.rewind(t); F.run(1000); };
  at(10, [{ x: 4, z: 4, r: 6, depth: 0.8, seed: 1 }]); at(12, [{ x: 10, z: 4, r: 6, depth: 0.8, seed: 2 }, 12.42]); at(12.3, [{ x: 4, z: 12, r: 6, depth: 1.5, seed: 3 }]);
  assert.equal(G.asked.length, 1); assert.ok(F.restAt(4, 12) < -1.3); at(12.5); at(15);
  assert.equal(G.asked.length, 0); assert.ok(F.restAt(4, 12) < -1.3, 'the one between is still there'); assert.ok(F.restAt(12, 3) < -0.5, 'and the body has its hollow');
});
