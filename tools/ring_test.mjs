// The Title Match in small: a reversal by a tap, names on banners, a body set down on another, a tail that bends as one.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBus, EV } from '../src/wrestling/events.js';
import { createFighter, clearIntentEdges, MOVES, TUNE } from '../src/wrestling/fighter.js';
import { theName } from '../src/wrestling/venue.js';
import { underside, restGap } from '../src/wrestling/bodyFit.js';
import { buildRig, newPose, solvePose } from '../src/wrestling/animRig.js';

const DT = 1 / 60;
function pair() {
  const P = { hp: 200, maxHp: 200, rage: 0, yaw: 0 }, noop = () => {};
  const glb = () => ({ root: new THREE.Group(), head: new THREE.Group(), mixer: { update: noop }, play: noop, playOnce: () => true });
  const cfg = { name: 'Test', stats: { melee: 60, speed: 1 }, beam: {}, roar: {}, charge: {} }, gp = glb();
  const ctx = { bodyRadius: () => 12, collideRadius: () => 8, addScore: noop, hurtPlayer: (a) => { P.hp -= a; return a; }, resolveBuildingCollisions: noop, clampToBounds: noop, isWater: () => false,
    player: { root: gp.root, control: { faceYaw: null }, cooldowns: {}, get hp() { return P.hp; }, set hp(v) { P.hp = v; }, get maxHp() { return P.maxHp; }, set maxHp(v) { P.maxHp = v; }, get rage() { return P.rage; }, set rage(v) { P.rage = v; }, get yaw() { return P.yaw; }, set yaw(v) { P.yaw = v; } } };
  const bus = createBus(), W = { bus, hitStop: noop, slowMo: noop, match: { state: { phase: 'fight' } }, anims: { play: () => true, stop: noop }, grapple: { canFinisher: () => false, tryFinisher: () => false, strikable: () => false, hold: {}, pin: {} } };
  const p = createFighter(ctx, W, { id: 'player', key: 'a', cfg, glb: gp }), r = createFighter(ctx, W, { id: 'rival', key: 'b', cfg, glb: glb() });
  p.opponent = r; r.opponent = p;
  p.reset(0, 0, 0, 200); r.reset(0, 28, Math.PI, 200);
  return { bus, p, r };
}
/** The rival's heavy; the player's guard down for `tap` s, pressed `lead` s before the blow lands. */
function tapAgainstHeavy(lead, tap) {
  const { bus, p, r } = pair(), seen = [];
  for (const n of [EV.STRIKE_REVERSED, EV.STRIKE_BLOCKED, EV.STRIKE_LANDED]) bus.on(n, () => seen.push(n));
  r.intent.heavy = true;
  for (let t = 0; t < 1.2 && !seen.length; t += DT) {
    const eta = MOVES.heavy.startup - t;
    p.intent.block = eta <= lead && eta > lead - tap;
    p.update(DT); r.update(DT); clearIntentEdges(p.intent); clearIntentEdges(r.intent);
  }
  return seen[0];
}

test('a tap on the gold flash reverses a heavy: the button need not be held until it lands', () => {
  for (const lead of [0.24, 0.18, 0.1]) assert.equal(tapAgainstHeavy(lead, 0.07), EV.STRIKE_REVERSED, `pressed ${lead} s before`);
  // pressed too early it is a block, pressed a second early and let go it is nothing
  assert.equal(tapAgainstHeavy(TUNE.reversalWindowPlayer + 0.08, 0.07), EV.STRIKE_BLOCKED);
  assert.equal(tapAgainstHeavy(0.52, 0.05), EV.STRIKE_LANDED);
});

test('a place gets the article a sentence would give it', () => {
  assert.equal(theName('Willis Tower'), 'THE WILLIS TOWER');
  for (const n of ['210 Central Park South', 'The Park Loggia', 'Union Station', 'San Francisco City Hall', "Macy's"]) assert.equal(theName(n), n.toUpperCase());
});

const slab = (x0, x1, z0, z1, y0, y1) => { // a box of points, as poseSkin leaves them
  const o = [];
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) o.push(x, y0, z, x, y1, z);
  return { n: o.length / 3, out: new Float32Array(o), ys: new Float32Array(o.length / 3) };
};
test('one body is set down on the other, and only where they overlap', () => {
  const under = slab(-12, 12, -5, 5, 0, 9), over = slab(-4, 4, -14, 14, 15, 24);
  assert.ok(Math.abs(restGap(over, under, 0, 0) - 6) < 1e-3);
  assert.ok(Number.isNaN(restGap(slab(20, 24, 20, 24, 15, 24), under, 0, 0)));
  assert.equal(underside(over), 15);
});

test('the whole tail turns with its root', () => {
  // a stick kaiju: hips, spine, head, arms, legs, and a tail of three straight back
  const B = [['Hips', null, 0, 14, 0], ['Spine02', 'Hips', 0, 17, 0], ['Spine01', 'Spine02', 0, 20, 0], ['Spine', 'Spine01', 0, 23, 0], ['neck', 'Spine', 0, 26, 0], ['Head', 'neck', 0, 29, 0]];
  for (const [s, g] of [['Left', 1], ['Right', -1]]) B.push([s + 'Shoulder', 'Spine', 2 * g, 25, 0], [s + 'Arm', s + 'Shoulder', 4 * g, 25, 0], [s + 'ForeArm', s + 'Arm', 9 * g, 25, 0], [s + 'Hand', s + 'ForeArm', 14 * g, 25, 0],
    [s + 'UpLeg', 'Hips', 3 * g, 13, 0], [s + 'Leg', s + 'UpLeg', 3 * g, 7, 0.5], [s + 'Foot', s + 'Leg', 3 * g, 1, 0], [s + 'ToeBase', s + 'Foot', 3 * g, 0, 3]);
  B.push(['Tail', 'Hips', 0, 12, -4], ['Tail02', 'Tail', 0, 12, -14], ['Tail03', 'Tail02', 0, 12, -24]);
  const names = B.map((b) => b[0]), rest = { names, parent: B.map((b) => names.indexOf(b[1])), index: Object.fromEntries(names.map((n, i) => [n, i])), wp: B.map((b) => new THREE.Vector3(b[2], b[3], b[4])), wq: B.map(() => new THREE.Quaternion()), unit: 1, origin: new THREE.Vector3(), bones: B };
  const R = buildRig('mecha', rest), P = newPose();
  P.tly = -Math.PI / 2;
  solvePose(R, P);
  const root = R._P[rest.index.Tail], tip = R._P[rest.index.Tail03];
  assert.ok(Math.abs(Math.abs(tip.x - root.x) - 20) < 0.01 && Math.abs(tip.z - root.z) < 0.01, `tip at ${tip.toArray().map((v) => v.toFixed(1))}`);
});
