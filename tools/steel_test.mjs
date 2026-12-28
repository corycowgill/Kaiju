// The steel frame of a tower (src/steelFrame.js), and a structure that gives way a round at a time (src/structure.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStructure, strike, settle, fail, integrity } from '../src/structure.js';
import { createSteel, stepSteel, stripSteel, strikeSteel, steelState, steelGoing, steelBreak, poseOf, bendOf, burnSteel, weaken, wakeSteel } from '../src/steelFrame.js';
import { GRAVITY, fallScale } from '../src/chunkPhysics.js';
import { blowsFor } from '../src/buildingBash.js';

const tower = (nx, ny, nz = nx, blows = blowsFor(ny * 3, nx * nz * 9)) => { const S = createStructure({ nx, ny, nz, sx: 3, sy: 3, sz: 3, cellHp: 0.55 * (1 + 0.6 * Math.max(0, Math.min(1, (16 - nx * nz) / 12))) / (nx * nz) }); return { S, F: createSteel(S, GRAVITY * fallScale(ny * 3)), blow: 1 / blows, hp: 1, W: nx * 3, D: nz * 3, H: ny * 3 }; };
const run = (F, s) => { let on = 0; for (let t = 0; t < s; t += 1 / 60) if (stepSteel(F)) on++; return on; };
/** A plain punch on the +z face at height y, `off` of the width to one side; as city.js deals one. */
const punch = (T, y, off = 0.15, face = 'z') => {
  const was = T.F.bare.slice(), x = face === 'z' ? T.W * off : T.W / 2, z = face === 'z' ? T.D / 2 : T.D * off, l = Math.hypot(x, z);
  // (as city.js does it: past what is gone already, onto what stands behind it)
  let a = Math.min(T.W - 0.1, x + T.W / 2), c = Math.min(T.D - 0.1, z + T.D / 2); const S = T.S, there = () => S.id[((a / 3) | 0) + S.nx * (((c / 3) | 0) + S.nz * ((y / 3) | 0))] === 1;
  for (let k = 0, most = 0.5 * (x * T.W + z * T.D) / l; k < most && !there(); k++) { a -= x / l; c -= z / l; }
  strike(S, a, y, c, 6, T.blow); stripSteel(T.F); T.hp = Math.max(0, T.hp - T.blow);
  strikeSteel(T.F, a - T.W / 2, y, c - T.D / 2, 6, -x / l, -z / l, 1, was);
  weaken(T.F, T.hp > 0.75 ? 1 : T.hp > 0 ? 0.42 + 0.58 * T.hp / 0.75 : 0.24);
};
const until = (T, y, face, most = 14) => { for (let k = 1; k <= most; k++) { punch(T, y, k % 2 ? 0.15 : -0.15, face); for (let s = 0; s < 8; s++) { run(T.F, 0.1); if (steelGoing(T.F)) return k; } } return 0; };

test('a whole tower stands still, and costs nothing once it does', () => {
  for (const [x, y] of [[4, 8], [6, 19], [8, 30], [3, 14]]) {
    const { F, H } = tower(x, y); run(F, 2);
    const s = steelState(F);
    assert.ok(s.top < 0.05 && s.sag < 0.05, `${x}x${y}: ${s.top} ${s.sag}`); assert.equal(F.bent, 0); assert.ok(F.asleep); assert.equal(run(F, 1), 0); assert.ok(H);
  }
});
test('a tower punched at the foot stands on its steel, leans, and goes in four to nine blows', () => {
  for (const [x, y] of [[4, 8], [5, 12], [6, 19], [7, 24], [8, 30]]) {
    const T = tower(x, y), n = until(T, 6, 'z');
    console.log(`# ${x}x${y}x${x}: goes at blow ${n}, links ${T.F.m}, break at ${steelBreak(T.F)}, cells left ${(integrity(T.S) * 100).toFixed(0)}%`);
    assert.ok(n >= 4 && n <= 9, `${x}x${y}: ${n} blows`);
  }
});
test('one blow never fells a sound tower', () => { const T = tower(6, 19); punch(T, 6); run(T.F, 3); assert.ok(!steelGoing(T.F)); assert.ok(steelState(T.F).top < 1.5); });
test('a tower goes toward the side that was cut away', () => {
  for (const face of ['x', 'z']) { const T = tower(6, 19); until(T, 6, face); run(T.F, 0.3); const [lx, lz] = steelState(T.F).lean, at = face === 'x' ? lx : lz, side = face === 'x' ? lz : lx; assert.ok(at > 0 && at > Math.abs(side), `${face}: ${lx} ${lz}`); }
});
test('a tower that is shoved goes the way it was shoved, whichever side it was cut on', () => {
  const T = tower(6, 19); for (let k = 0; k < 3; k++) { punch(T, 6); run(T.F, 0.5); }
  const lean = () => steelState(T.F).lean[1];
  for (let k = 0; k < 6 && !steelGoing(T.F); k++) { strikeSteel(T.F, 0, 8, T.D / 2, 6, 0, -1, 1, T.F.bare.slice(), true); T.hp -= T.blow; weaken(T.F, Math.max(0.24, 0.42 + 0.58 * T.hp / 0.75)); for (let s = 0; s < 9 && !steelGoing(T.F); s++) run(T.F, 0.1); }
  console.log('# shoved: lean', lean().toFixed(1)); assert.ok(steelGoing(T.F)); assert.ok(lean() < 0, `${lean()}`);
});
test('spent health brings it down in a few seconds, and so does a fire', () => {
  const A = tower(6, 19); punch(A, 6); punch(A, 6); weaken(A.F, 0.24); let t = 0; while (t < 4 && !steelGoing(A.F)) { run(A.F, 0.1); t += 0.1; } console.log('# doomed: goes after', t.toFixed(1), 's'); assert.ok(t > 0.2 && t < 4);
  const B = tower(6, 19); punch(B, 24); punch(B, 24); burnSteel(B.F, 24, 6); weaken(B.F, 0.5); t = 0; while (t < 30 && !steelGoing(B.F)) { run(B.F, 0.1); t += 0.1; } console.log('# fire: goes after', t.toFixed(1), 's'); assert.ok(t < 30);
});
test('the pose of what falls, and the bend it is drawn through, agree', () => {
  const T = tower(6, 19), F = T.F; until(T, 6, 'z');
  const cut = steelBreak(F), up = []; for (let i = 0; i < F.n; i++) if (F.lv[i] >= cut + 2 && F.w[i]) up.push(i);
  const P = poseOf(F, up), out = bendOf(F, new Float32Array((F.fx + 1) * (F.fz + 1) * (F.fy + 1) * 4));
  assert.ok(Math.abs(Math.hypot(...P.q) - 1) < 1e-6); assert.ok(out.every(Number.isFinite));
  // (a corner of the roof, by the one and by the other)
  const r = [F.W / 2 - P.from[0], F.H - P.from[1], F.D / 2 - P.from[2]], [x, y, z, w] = P.q, tx = 2 * (y * r[2] - z * r[1]), ty = 2 * (z * r[0] - x * r[2]), tz = 2 * (x * r[1] - y * r[0]);
  const at = [r[0] + w * tx + y * tz - z * ty + P.to[0], r[1] + w * ty + z * tx - x * tz + P.to[1], r[2] + w * tz + x * ty - y * tx + P.to[2]], o = (F.fx + (F.fx + 1) * (F.fz + (F.fz + 1) * F.fy)) * 4;
  const off = Math.hypot(at[0] - F.W / 2 - out[o], at[1] - F.H - out[o + 1], at[2] - F.D / 2 - out[o + 2]); console.log('# roof corner off by', off.toFixed(2)); assert.ok(off < 3, `off by ${off}`);
});
test('a frame is cheap enough', () => { const T = tower(8, 30); punch(T, 6); const t0 = performance.now(); run(T.F, 1); const ms = (performance.now() - t0) / 60; console.log('#', ms.toFixed(2), 'ms a frame,', T.F.n, 'nodes', T.F.m, 'links'); assert.ok(ms < 6); });

test('a structure solved a few rounds at a time ends as it does all at once', () => {
  const make = () => { const S = createStructure({ nx: 6, ny: 20, nz: 6, sx: 3, sy: 3, sz: 3, cellHp: 0.55 / 36 }); for (let k = 0; k < 6; k++) strike(S, k % 2 ? 7 : 11, 7, 18, 6, 1 / 8); return S; };
  const A = make(), a = settle(A), B = make(); let calls = 0, gone = 0, loose = 0, r;
  do { r = settle(B, 1); calls++; gone += r.crushed.length; loose += r.chunks.reduce((n, c) => n + c.cells.length, 0); } while (r.more && calls < 500);
  assert.ok(calls > 5, `${calls} rounds`); assert.equal(A.standing, B.standing); assert.equal(gone + loose, a.crushed.length + a.chunks.reduce((n, c) => n + c.cells.length, 0));
});
test('a building that gives up a round at a time still comes down', () => { const S = createStructure({ nx: 4, ny: 8, nz: 4, sx: 3, sy: 3, sz: 3, type: 'masonry', cellHp: 0.55 / 16 }); let r = fail(S, 1), n = 0; while (r.more && n++ < 300) r = settle(S, 1); assert.ok(integrity(S) < 0.6, `${integrity(S)}`); });
test('floors: with the girders round it torn a floor sags and drops, and too many on one take it along, down to the ground', () => {
  const T = tower(6, 19), F = T.F, all = () => [...F.fl].reduce((p, c) => p + c, 0), full = all(); run(F, 2); assert.equal(all(), full);
  const i = F.nodeAt[0 + F.fx * (2 + F.fz * 9)], w0 = F.w.reduce((m, w) => m + (w > 0 ? 1 / w : 0), 0); F.bare[i] = 1; F.con[i] = 0; wakeSteel(F); run(F, 2);
  assert.ok(F.sag[i] > 0.1 && F.fl[i] === F.floors, 'it sags, and holds');
  for (const e of F.gird[i]) F.dead[e] = 1; F.dirty = true; wakeSteel(F); const seen = []; for (let k = 0; k < 90; k++) { run(F, 0.1); seen.push(...F.events2.splice(0)); }
  const deep = seen.filter((e) => e.type === 'pancake'), low = Math.min(...deep.map((e) => F.lv[e.i])); console.log('# floors lost', full - all(), 'of', full, 'pancaked', deep.length, 'down to level', low);
  assert.equal(F.fl[i], 0); assert.ok(deep.length >= 3 && low <= 2, `${deep.length} ${low}`); assert.equal(F.drops.length, 0); assert.ok(F.w.every((w) => w >= 0 && Number.isFinite(w)));
  assert.ok(F.w.reduce((m, w) => m + (w > 0 ? 1 / w : 0), 0) <= w0 + 1e-6 && F.post[i].some((e) => F.brace[e] < 1), 'its columns have lost what held them straight');
});
test('concrete: it cracks sooner than steel, holds less by its bars once bare, and its joints go at a smaller bend', () => {
  const { S } = tower(6, 19), A = createSteel(S, 26), C = createSteel(S, 26, true);
  assert.equal(C.concrete, true); assert.ok(C.bone < A.bone && C.holds < A.holds);
  for (let k = 0; k < 3; k++) assert.ok(C.give0[k] < A.give0[k]);
  assert.ok(A.give0[1] < A.give0[0], 'a girder goes at its joint before a column folds');
  run(C, 3); assert.equal([...C.dead].filter(Boolean).length, 0, 'whole, it stands by itself');
});
