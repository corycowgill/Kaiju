import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BuildingGrid } from '../src/buildingGrid.js';
import { turnToward, initMilitaryMotion, moveMilitary, updateStreetFlow } from '../src/militaryMotion.js';
import { createStreetFlow } from '../src/streetFlow.js';
globalThis.window = { innerWidth: 1440, innerHeight: 900 };
globalThis.location = { search: '?q=low' };
globalThis.localStorage = { getItem: () => null };
const { Tank, Helicopter, Mech, Jet, Artillery, Soldier, BossMech } = await import('../src/enemies.js');
function arena() {
  const shots = [], hits = [], arty = [];
  const world = { time: 0, enemies: [], bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, buildingGrid: new BuildingGrid(),
    spawnShell: (p, d, type) => shots.push({ p: p.clone(), d: d.clone(), type }),
    spawnArtilleryShell: (p, t) => arty.push(t.clone()), onMilitaryHit: (...args) => hits.push(args),
    spawnMuzzleFlash() {}, spawnHitPulse() {}, spawnExplosion() {}, spawnSparks() {}, spawnShockwave() {}, spawnBossTelegraph() {}, shake() {} };
  return { world, shots, hits, arty };
}
function run(e, w, seconds, target = new THREE.Vector3(0, 0, 60), hz = 60) {
  for (let i = 0; i < seconds * hz; i++) { w.time += 1 / hz; e.update(1 / hz, w, target); }
}

test('steering turns along the short arc with a bounded angular speed', () => {
  const angle = turnToward(Math.PI - .01, -Math.PI + .1, .03);
  assert.ok(Math.abs(angle - (Math.PI + .02)) < 1e-9);
  assert.equal(turnToward(0, 2, .04), .04);
});

test('ground units avoid buildings, rotated footprints, water and boundaries without teleporting', () => {
  for (const rotated of [false, true]) {
    const { world } = arena(), e = { root: new THREE.Group() }; initMilitaryMotion(e);
    const b = { x: 0, z: 15, w: 10, d: 10, h: 20 };
    if (rotated) b.obb = { hw: 5, hd: 5, c: Math.cos(.5), s: Math.sin(.5) };
    world.buildingGrid.add(b); world.buildings = [b];
    for (let i = 0; i < 360; i++) {
      const before = e.root.position.clone(); moveMilitary(e, 1 / 60, world, 0, 1, 8, 2);
      assert.ok(before.distanceTo(e.root.position) <= 8 / 60 + 1e-6);
      const dx = e.root.position.x, dz = e.root.position.z - 15;
      const x = rotated ? dx * b.obb.c - dz * b.obb.s : dx, z = rotated ? dx * b.obb.s + dz * b.obb.c : dz;
      assert.ok(Math.abs(x) >= 7 || Math.abs(z) >= 7, 'does not enter the inflated building footprint');
    }
  }
  const { world } = arena(), e = { root: new THREE.Group() }; initMilitaryMotion(e); world.isWater = (x) => x > 15;
  for (let i = 0; i < 600; i++) moveMilitary(e, 1 / 60, world, 1, 0, 10, 1);
  assert.ok(e.root.position.x <= 15); assert.ok(e.root.position.x > 5);
});

test('a unit with a block between it and the kaiju finds the way round through the streets', () => {
  // A walled court, open only on the far side; the kaiju beyond the wall in front of the unit
  const { world } = arena(); world.bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  const wall = (x, z, w, d) => ({ x, z, w, d, h: 12, obb: null });
  world.buildings = [wall(0, 20, 60, 6), wall(-28, 0, 6, 40), wall(28, 0, 6, 40)];
  for (const b of world.buildings) world.buildingGrid.add(b);
  world.kaijuPos = new THREE.Vector3(0, 0, 70);
  const e = { root: new THREE.Group(), type: 'tank' }; initMilitaryMotion(e);
  let nearest = 999;
  for (let i = 0; i < 60 * 40; i++) {
    updateStreetFlow(1 / 60, world);
    const p = e.root.position, dx = world.kaijuPos.x - p.x, dz = world.kaijuPos.z - p.z, d = Math.hypot(dx, dz);
    nearest = Math.min(nearest, d);
    if (d < 36) break;
    moveMilitary(e, 1 / 60, world, dx / d, dz / d, 9, 1.5);
    for (const b of world.buildings) assert.ok(Math.abs(p.x - b.x) >= b.w / 2 - .01 || Math.abs(p.z - b.z) >= b.d / 2 - .01, 'not through a wall');
  }
  assert.ok(nearest < 36, `got to ${nearest.toFixed(0)} u`);
  // ...and once the wall in front is down, the map lets it straight through
  const flow = createStreetFlow(world), settle = () => { for (let i = 0; i < 900; i++) flow.update(1 / 60, 0, 70); };
  settle(); const round = flow.distance(0, 0);
  world.buildings[0].destroyed = true; settle();
  assert.ok(round > 110 && flow.distance(0, 0) < 85, `${round.toFixed(0)} u round, ${flow.distance(0, 0).toFixed(0)} u through`);
});

test('tanks visibly brace and align before firing rather than firing while snapping to the target', () => {
  const { world, shots } = arena(), e = new Tank(0, 0); world.enemies.push(e); e.cooldown = 0;
  const target = new THREE.Vector3(60, 0, 0); run(e, world, .5, target);
  assert.equal(shots.length, 0); assert.equal(e.tactic, 'brace'); assert.ok(e.root.rotation.y < Math.PI / 2);
  run(e, world, 1, target); assert.equal(shots.length, 1); assert.equal(shots[0].type, 'tank');
});

test('infantry moves while using run-and-shoot, fires bounded two-round bursts, and pursues an escaping target', () => {
  const { world, shots } = arena(), e = new Soldier(0, 0); world.enemies.push(e); e.cooldown = 0;
  run(e, world, .4, new THREE.Vector3(0, 0, 30)); assert.equal(shots.length, 2);
  assert.ok(e.root.position.length() > 0); assert.equal(e._burst, 0);
  e._burst = 1; run(e, world, 1, new THREE.Vector3(0, 0, 140)); assert.equal(e._burst, 0); assert.ok(e._moveSpeed > e.speed * .8);
});

test('mechs hold their volley pose and their two muzzles follow actor orientation', () => {
  const { world, shots } = arena(), e = new Mech(0, 0); world.enemies.push(e); e.cooldown = 0;
  run(e, world, .5); assert.equal(shots.length, 0); assert.ok(e._attackHold > 0);
  run(e, world, .25); assert.equal(shots.length, 2); assert.ok(e._attackHold > 0);
  assert.ok(shots[0].p.distanceTo(shots[1].p) > 2.5 * e.root.scale.x);
});

test('helicopters make a burst pass then break off, with banking and continuous rotor movement', () => {
  const { world, shots } = arena(), e = new Helicopter(0, 0); e.cooldown = 0; world.enemies.push(e);
  run(e, world, 1.3, new THREE.Vector3(0, 0, 80)); assert.ok(shots.length >= 2 && shots.length <= 4);
  assert.equal(e.tactic, 'break'); assert.ok(e.rotor.rotation.y > 20); assert.ok(Math.abs(e._visual.rotation.z) > .01);
  const n = shots.length; run(e, world, 1); assert.equal(shots.length, n);
});

test('jets return through a banked turn without the old repositioning teleport', () => {
  const { world } = arena(), e = new Jet(0, 0); world.enemies.push(e); e.state = 'egress'; e.egressTimer = .01;
  let turned = false;
  for (let i = 0; i < 600; i++) {
    const before = e.root.position.clone(); world.time += 1 / 60; e.update(1 / 60, world, new THREE.Vector3(50, 0, 0));
    assert.ok(before.distanceTo(e.root.position) < 1.3); turned ||= Math.abs(e._visual.rotation.z) > .05;
  }
  assert.ok(turned); assert.ok(Number.isFinite(e.root.rotation.y));
});

test('artillery relocates at close range, winds up at range, then fires at a fixed predicted target', () => {
  const { world, arty } = arena(), e = new Artillery(0, 0); world.enemies.push(e); e.cooldown = 0;
  run(e, world, 1, new THREE.Vector3(0, 0, 50)); assert.equal(arty.length, 0); assert.equal(e.tactic, 'relocate'); assert.ok(e.root.position.z < 0);
  run(e, world, .5, new THREE.Vector3(0, 0, 160)); assert.equal(arty.length, 0);
  run(e, world, 1, new THREE.Vector3(0, 0, 160)); assert.equal(arty.length, 1);
});

test('a surviving hit interrupts a normal volley, reacts locally, and cannot mutate another unit or award twice', () => {
  const { world, shots, hits } = arena(), e = new Mech(0, 0), other = new Mech(10, 0); world.enemies.push(e, other); e.cooldown = 0;
  run(e, world, .2); e.damage(20, world); assert.ok(e._stagger > 0); assert.equal(e._windup, 0); assert.equal(other._stagger, 0);
  run(e, world, .4); assert.equal(shots.length, 0); assert.ok(Math.abs(e._visual.rotation.z) > 0);
  e.damage(9999, world); e.damage(9999, world); assert.equal(hits.length, 2); assert.ok(e.dead); assert.equal(other.hp, other.maxHp);
});

test('boss warnings survive light hits and paused/frozen frames never move, shoot or animate enemies', () => {
  const { world, shots } = arena(), boss = new BossMech(0, 0); boss.cooldown = 0; world.enemies.push(boss);
  run(boss, world, .1); assert.ok(boss._volleyT > 0); boss.damage(10, world); assert.ok(boss._volleyT > 0); assert.equal(boss._stagger, 0);
  for (const C of [Tank, Soldier, Mech, Helicopter, Jet, Artillery, BossMech]) {
    const e = new C(10, 10), before = e.root.position.clone(), time = e._tacticalTime; e.cooldown = 0;
    e.update(0, world, new THREE.Vector3()); assert.ok(e.root.position.equals(before)); assert.equal(e._tacticalTime, time);
  }
  assert.equal(shots.length, 0);
});

test('trained crews change how they fight once damaged; raw ones do not', () => {
  // a holed tank backs off to the edge of its range instead of holding its usual ring
  for (const [skill, backs] of [[1, true], [0, false]]) {
    const { world } = arena(); world.militarySkill = () => skill;
    const e = new Tank(0, 0); world.enemies.push(e); e.hp = e.maxHp * .3; e.cooldown = 99;
    run(e, world, 3, new THREE.Vector3(0, 0, 68));
    assert.equal(e.root.position.z < -1, backs, `skill ${skill}`);
  }
  // a damaged helicopter stands off: it will not close inside its long band
  const { world } = arena(); world.militarySkill = () => 1;
  const h = new Helicopter(0, 0); world.enemies.push(h); h.hp = h.maxHp * .3; h.cooldown = 1;
  run(h, world, 4, new THREE.Vector3(0, 0, 80));
  assert.ok(Math.hypot(h.root.position.x, h.root.position.z - 80) > 90);
});

test('a trained battery shifts position after each round', () => {
  const { world, arty } = arena(); world.militarySkill = () => 1;
  const e = new Artillery(0, 0); world.enemies.push(e); e.cooldown = 0;
  const target = new THREE.Vector3(0, 0, 160);
  run(e, world, 1.2, target); assert.equal(arty.length, 1);
  const at = e.root.position.clone();
  run(e, world, 2.5, target);
  assert.equal(arty.length, 1); assert.ok(Math.abs(e.root.position.x - at.x) > 5, 'moved along its arc');
  assert.ok(Math.abs(Math.hypot(e.root.position.x, e.root.position.z - 160) - 160) < 12, 'without closing or fleeing');
});

test('specialists: a rocket man announces then fires a rocket, a strike jet drops one bomb a pass', () => {
  const a = arena(); a.world.militarySkill = () => 1;
  const s = new Soldier(0, 0); a.world.enemies.push(s); s.rpg = true; s._rpgT = 0; s.cooldown = 99;
  run(s, a.world, .3, new THREE.Vector3(0, 0, 60)); assert.equal(a.shots.filter((x) => x.type === 'rocket').length, 0, 'still aiming');
  run(s, a.world, .5, new THREE.Vector3(0, 0, 60)); assert.equal(a.shots.filter((x) => x.type === 'rocket').length, 1);
  const plain = new Soldier(0, 0); plain.cooldown = 99; run(plain, a.world, 8, new THREE.Vector3(0, 0, 60));
  assert.equal(a.shots.filter((x) => x.type === 'rocket').length, 1, 'riflemen carry none');
  const b = arena(), j = new Jet(0, -150); b.world.enemies.push(j); j.bomber = true;
  run(j, b.world, 6, new THREE.Vector3(0, 0, 0)); assert.equal(b.arty.length, 1, 'one bomb on the first pass');
});
