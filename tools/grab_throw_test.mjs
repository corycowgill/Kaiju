// Flung wrecks and GRAB / THROW: the flight, what it hits, and the hand's state machine
// (src/flungWreck.js, src/grabThrow.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BuildingGrid } from '../src/buildingGrid.js';
import { stepFlight, touchesBuilding, ballisticVelocity, predictImpact, pickFlingYaw, unitTouched, isSoftStructure, createFlight, FLING_SPECS, FLING_GRAVITY, MAX_FLUNG } from '../src/flungWreck.js';
import { pickGrabTarget, createGrabState, grabStep, throwVelocity, GRAB, GRAB_UNITS } from '../src/grabThrow.js';

const building = (x, z, w, d, h, extra = {}) => ({ x, z, w, d, h, destroyed: false, ...extra });
const gridOf = (...bs) => { const g = new BuildingGrid(60); for (const b of bs) g.add(b); return g; };
const fly = (p, env, seconds = 6) => { for (let t = 0; t < seconds; t += 1 / 60) { const hit = stepFlight(p, 1 / 60, env); if (hit) return { ...hit }; } return null; };

test('a flung body hits the wall of the first building in its way, at the height it flew in at', () => {
  const near = building(60, 0, 20, 20, 50), far = building(120, 0, 20, 20, 80);
  const p = { x: 0, y: 22, z: 0, vx: 70, vy: 8, vz: 0, r: 3 };
  const hit = fly(p, { grid: gridOf(far, near) });
  assert.equal(hit.kind, 'building');
  assert.equal(hit.b, near);
  assert.ok(hit.x > 45 && hit.x < 51, `stopped at the near wall (${hit.x})`);
  assert.ok(hit.y > 15 && hit.y < 30);
  assert.ok(touchesBuilding(near, hit.x, hit.y, hit.z, 3.01));
});

test('it clears a low roof, lands on the street, and splashes in water', () => {
  const low = building(40, 0, 20, 20, 6);
  const over = fly({ x: 0, y: 22, z: 0, vx: 60, vy: 12, vz: 0, r: 3 }, { grid: gridOf(low) });
  assert.equal(over.kind, 'ground');
  assert.ok(over.x > 60);
  const wet = fly({ x: 0, y: 22, z: 0, vx: 60, vy: 12, vz: 0, r: 3 }, { grid: null, isWater: (x) => x > 50 });
  assert.equal(wet.kind, 'water');
  // a destroyed building is not there; a fast body does not tunnel through a thin wall in one long frame
  const gone = building(40, 0, 20, 20, 60, { destroyed: true });
  assert.equal(fly({ x: 0, y: 22, z: 0, vx: 60, vy: 12, vz: 0, r: 3 }, { grid: gridOf(gone) }).kind, 'ground');
  const thin = building(50, 0, 2, 40, 60);
  const fast = { x: 0, y: 20, z: 0, vx: 90, vy: 10, vz: 0, r: 1.5 };
  let h = null; for (let i = 0; i < 20 && !h; i++) h = stepFlight(fast, 0.1, { grid: gridOf(thin) });
  assert.equal(h.kind, 'building');
});

test('a turned lot is hit in its own frame; fences and tents are flown through', () => {
  const c = Math.cos(Math.PI / 4), s = Math.sin(Math.PI / 4);
  const turned = building(60, 0, 46, 46, 40, { obb: { hw: 20, hd: 6, c, s } });
  assert.equal(touchesBuilding(turned, 60, 10, 0, 2), true);
  assert.equal(touchesBuilding(turned, 60 + 15, 10, 15, 2), false); // inside its axis box, outside the turned slab
  assert.equal(touchesBuilding(turned, 60, 45, 0, 2), false);       // over the roof
  const fence = building(30, 0, 2, 30, 2.5, { isFence: true }), tower = building(55, 0, 20, 20, 60);
  assert.ok(isSoftStructure(fence) && !isSoftStructure(tower));
  const flattened = [];
  const hit = fly({ x: 0, y: 4, z: 0, vx: 80, vy: 4, vz: 0, r: 3 }, { grid: gridOf(fence, tower), soft: (b) => isSoftStructure(b) && (flattened.push(b), true) });
  assert.equal(hit.b, tower);
  assert.ok(flattened.includes(fence));
});

test('a lob lands on its target; out of range it does its best', () => {
  for (const [dx, dy, dz] of [[80, 0, 0], [40, 25, 30], [10, -15, 60], [0, 30, 100]]) {
    const v = ballisticVelocity(dx, dy, dz, 84);
    assert.ok(v.reach);
    assert.ok(Math.abs(Math.hypot(v.vx, v.vy, v.vz) - 84) < 1e-6);
    const t = Math.hypot(dx, dz) / Math.hypot(v.vx, v.vz);
    assert.ok(Math.abs(v.vy * t - FLING_GRAVITY * t * t / 2 - dy) < 1e-6, 'passes through the point');
  }
  const far = ballisticVelocity(900, 0, 0, 84);
  assert.equal(far.reach, false);
  assert.ok(Math.abs(far.vy - far.vx) < 1e-9); // 45 degrees
  // an unaimed throw goes where the aim points, lofted; an aimed one takes the lob
  const flat = throwVelocity({ x: 0, y: -0.1, z: 1 }, null, 84);
  assert.ok(flat.vz > 70 && flat.vy > 5 && Math.abs(flat.vx) < 1e-9);
  const aimed = throwVelocity({ x: 0, y: 0, z: 1 }, { dx: 60, dy: 20, dz: 0 }, 84);
  assert.ok(aimed.reach && aimed.vx > 60);
});

test('a swat picks the heading that ends on a building', () => {
  const tower = building(70, 40, 24, 24, 70), fence = building(70, 0, 2, 30, 2, { isFence: true });
  const env = { grid: gridOf(tower, fence) };
  const start = { x: 0, y: 22, z: 0, r: 3.2 };
  const yaw = pickFlingYaw(start, Math.PI / 2, 66, 10, env, [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7]);
  const p = { ...start, vx: Math.sin(yaw) * 66, vy: 10, vz: Math.cos(yaw) * 66 };
  assert.equal(predictImpact(p, env).b, tower);
  // nothing in any direction: the first heading offered
  assert.equal(pickFlingYaw(start, 1, 66, 10, { grid: gridOf() }, [0.22, 0]), 1.22);
});

test('a projectile touches units at their own height', () => {
  const unit = (type, x, y, z) => ({ type, dead: false, root: { position: { x, y, z } } });
  const heli = unit('heli', 20, 22, 0), tank = unit('tank', 20, 0, 0), dead = { ...unit('heli', 0, 20, 0), dead: true };
  assert.equal(unitTouched({ x: 18, y: 22, z: 1, r: 3 }, [dead, tank, heli]), heli);
  assert.equal(unitTouched({ x: 18, y: 3, z: 1, r: 3 }, [dead, tank, heli]), tank);
  assert.equal(unitTouched({ x: 18, y: 22, z: 1, r: 3 }, [heli], heli), null);
  assert.equal(unitTouched({ x: 0, y: 20, z: 0, r: 3 }, [dead]), null);
});

function fakeWorld(grid) {
  const calls = [];
  const world = { effects: [], enemies: [], buildingGrid: grid, time: 0, isWater: null,
    spawnExplosion: (p, s) => calls.push(['boom', s]), spawnDustBurst: () => {}, spawnGlass: () => {}, spawnSmoke: () => {}, spawnSparks: () => {}, spawnHitPulse: () => {}, shake: () => {} };
  return { world, calls };
}
const run = (world, seconds = 6) => { for (let t = 0; t < seconds; t += 1 / 60) for (let i = world.effects.length - 1; i >= 0; i--) { world.effects[i].tick(1 / 60); if (world.effects[i].dead) world.effects.splice(i, 1); } };

test('a flung helicopter damages the building it crashes into, catches a unit in the blast, and is cleaned up', () => {
  const tower = building(60, 0, 20, 20, 60);
  const { world, calls } = fakeWorld(gridOf(tower));
  const scene = new THREE.Scene(), root = new THREE.Group();
  root.position.set(0, 22, 0); scene.add(root);
  const tank = { type: 'tank', dead: false, hp: 50, root: { position: new THREE.Vector3(46, 0, 4) }, damage(a) { this.hp -= a; if (this.hp <= 0) this.dead = true; } };
  world.enemies.push(tank);
  const dealt = [], impacts = [], ended = [];
  const flight = createFlight({ world, point: new THREE.Vector3(),
    damageBuilding: (b, amount, point) => { dealt.push({ b, amount, y: point.y }); },
    blast: (x, y, z, r, amount) => { let k = 0; for (const e of world.enemies) { if (!e.dead && Math.hypot(e.root.position.x - x, e.root.position.z - z) < r) { e.damage(amount); if (e.dead) k++; } } return k; },
    onImpact: (proj, hit) => impacts.push({ tag: proj.tag, ...hit }) });
  const actor = { type: 'heli', dead: true, root };
  const proj = flight.launch({ kind: 'heli', root, actor, vx: 66, vy: 4, vz: 0, cy: 1, axis: new THREE.Vector3(0, 0, -1), tag: 'swat', onEnd: (p) => { ended.push(p); scene.remove(root); } });
  assert.ok(proj && flight.count === 1 && world.effects.length === 1);
  run(world);
  assert.equal(dealt.length, 1);
  assert.equal(dealt[0].b, tower);
  assert.equal(dealt[0].amount, FLING_SPECS.heli.building);
  assert.ok(dealt[0].y > 8 && dealt[0].y < 30, 'hit up the wall, not at its foot');
  assert.equal(impacts[0].kind, 'building');
  assert.equal(impacts[0].tag, 'swat');
  assert.equal(impacts[0].kills, 1);            // the tank parked at the wall
  assert.ok(tank.dead);
  assert.ok(calls.some(([k]) => k === 'boom'));
  assert.equal(ended.length, 1);
  assert.equal(flight.count, 0);
  assert.equal(world.effects.length, 0);
  assert.equal(root.parent, null);
  assert.ok(Math.abs(root.quaternion.x) + Math.abs(root.quaternion.z) > 0.01, 'it tumbled');
});

test('a thrown tank kills the helicopter it meets; the air has a cap; a culled projectile still ends', () => {
  const { world } = fakeWorld(null);
  const scene = new THREE.Scene();
  const heli = { type: 'heli', dead: false, hp: 35, root: { position: new THREE.Vector3(50, 24, 0) }, damage(a) { this.hp -= a; if (this.hp <= 0) this.dead = true; } };
  world.enemies.push(heli);
  const impacts = [], ended = [];
  const flight = createFlight({ world, point: new THREE.Vector3(), damageBuilding: () => {}, blast: () => 0, onImpact: (p, h) => impacts.push(h) });
  const mk = () => { const r = new THREE.Group(); r.position.set(0, 18, 0); scene.add(r); return r; };
  const v = ballisticVelocity(50, 24 - 18, 0, 84);
  flight.launch({ kind: 'tank', root: mk(), vx: v.vx, vy: v.vy, vz: v.vz, cy: 1.5, axis: new THREE.Vector3(0, 0, 1), tag: 'throw', onEnd: (p, hit) => ended.push(hit && hit.kind) });
  run(world, 3);
  assert.equal(impacts[0].kind, 'unit');
  assert.equal(impacts[0].unit, heli);
  assert.ok(heli.dead);
  assert.deepEqual(ended, ['unit']);
  // the cap
  const many = []; for (let i = 0; i < MAX_FLUNG + 3; i++) many.push(flight.launch({ kind: 'boulder', root: mk(), vx: 10, vy: 30, vz: 0, axis: new THREE.Vector3(1, 0, 0), onEnd: () => ended.push('b') }));
  assert.equal(many.filter(Boolean).length, MAX_FLUNG);
  // the effect cap retires one early (finishEffect: life = 0, tick(0)): it still ends, once
  const first = many[0]; first.life = 0; first.tick(0); first.tick(0);
  assert.ok(first.dead);
  assert.equal(ended.filter((e) => e === 'b').length, 1);
  assert.equal(flight.count, MAX_FLUNG - 1);
  assert.equal(flight.launch({ kind: 'nope', root: mk() }), null);
});

test('grab target: in reach, in front, units first', () => {
  const tank = { x: 0, z: 24, r: 4, prio: 14, kind: 'tank' }, car = { x: 3, z: 12, r: 1.5, prio: 0, kind: 'car' };
  const behind = { x: 0, z: -20, r: 4, prio: 14, kind: 'tank' }, far = { x: 0, z: 60, r: 4, prio: 14, kind: 'tank' };
  const heap = { x: 14, z: 14, r: 8, prio: 6, kind: 'boulder' };
  assert.equal(pickGrabTarget(0, 0, 0, 1, [car, tank, behind, far]), tank);   // the tank outranks the nearer car
  assert.equal(pickGrabTarget(0, 0, 0, 1, [car, behind, far]), car);
  assert.equal(pickGrabTarget(0, 0, 0, 1, [behind, far]), null);
  assert.equal(pickGrabTarget(0, 0, 0, 1, [{ ...behind, z: -9 }]).z, -9);     // right at its feet: any side
  assert.equal(pickGrabTarget(0, 0, 0, 1, [heap, far]), heap);
  assert.equal(pickGrabTarget(0, 0, 0, 1, []), null);
  assert.ok(GRAB_UNITS.tank && GRAB_UNITS.artillery && !GRAB_UNITS.boss && !GRAB_UNITS.heli);
});

test('the hand: grab, lift, hold, throw, cooldown; SMASH throws; a lost item is dropped', () => {
  const s = createGrabState();
  const step = (dt, input = {}) => grabStep(s, dt, { press: false, smash: false, target: false, lost: false, ...input });
  assert.equal(step(0.016, { press: true }), null);                 // nothing in reach
  assert.equal(step(0.016, { smash: true, target: true }), null);   // SMASH does not grab
  assert.equal(step(0.016, { press: true, target: true }), 'grab');
  assert.equal(s.phase, 'lift');
  assert.equal(step(GRAB.lift / 2), null);
  assert.equal(step(GRAB.lift), 'held');
  assert.equal(step(1), null);                                      // carried as long as the player likes
  assert.equal(step(0.016, { press: true }), 'windup');
  assert.equal(step(GRAB.windup / 2, { press: true }), null);
  assert.equal(step(GRAB.windup), 'throw');
  assert.equal(step(0.016, { press: true, target: true }), null);   // cooling down
  assert.equal(step(GRAB.cooldown), 'ready');
  assert.equal(s.phase, 'empty');
  // SMASH throws what is held; a second press on the way up is remembered
  step(0.016, { press: true, target: true }); step(GRAB.lift);
  assert.equal(step(0.016, { smash: true }), 'windup');
  step(GRAB.windup); step(GRAB.cooldown);
  step(0.016, { press: true, target: true });
  step(0.05, { press: true });
  assert.equal(step(GRAB.lift), 'held');
  assert.equal(step(0.016), 'windup');
  step(GRAB.windup); step(GRAB.cooldown);
  // what was in the hand is gone (crushed, blown up): the hand is free again after the cooldown
  step(0.016, { press: true, target: true }); step(GRAB.lift);
  assert.equal(step(0.016, { lost: true }), 'drop');
  assert.equal(step(0.016, { press: true }), null);
  assert.equal(step(GRAB.cooldown), 'ready');
});
