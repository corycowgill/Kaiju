// Renderer-independent steering. Work per actor is bounded; no paths, timers or
// per-frame arrays are allocated. City collision uses the existing building grid.
import { createStreetFlow } from './streetFlow.js';
let serial = 0;
export const turnToward = (angle, target, step) => angle + Math.max(-step, Math.min(step, Math.atan2(Math.sin(target - angle), Math.cos(target - angle))));
export function initMilitaryMotion(actor) {
  actor._unitId = serial++; actor._side = actor._unitId % 2 ? -1 : 1;
  actor._phase = actor._unitId * 2.399963; actor._vx = actor._vz = 0;
  actor._stagger = actor._recoil = actor._hitTilt = actor._tacticalTime = 0;
  actor._windup = actor._attackHold = 0;
  actor._targetX = actor._targetZ = null; actor._targetVX = actor._targetVZ = 0;
}
export function observeTarget(actor, target, dt) {
  if (actor._targetX !== null && dt > 0) {
    const a = 1 - Math.exp(-dt * 5);
    actor._targetVX += (Math.max(-35, Math.min(35, (target.x - actor._targetX) / dt)) - actor._targetVX) * a;
    actor._targetVZ += (Math.max(-35, Math.min(35, (target.z - actor._targetZ) / dt)) - actor._targetVZ) * a;
  }
  actor._targetX = target.x; actor._targetY = target.y; actor._targetZ = target.z;
  actor._tacticalTime += dt; actor._stagger = Math.max(0, actor._stagger - dt);
  actor._recoil = Math.max(0, actor._recoil - dt * 4);
  actor._hitTilt *= Math.exp(-dt * 13);
}
// How much of the street a unit takes: from its middle to where the next may stand (u, as drawn). Units kept clear of each
// other by their turning radius, middle to middle: tanks stood in one another by the dozen where a shore narrowed.
const BODY = { juggernaut: 4.4, shock: 2.4, tank: 2.5, artillery: 3, mech: 1.9, soldier: .36, boss: 6 };
const bodyOf = (a) => a._body ?? (a._body = (a.kind === 'dreadnought' ? 13 : BODY[a.variant] || BODY[a.type] || 1) * (a.elite ? 1.2 : 1));
const airRoom = (a) => (a.variant === 'drone' ? 2.4 : a.variant === 'carrier' ? 5.2 : 4);
/** The tallest standing roof over (x, z), the footprints grown by pad; 0 on open ground. */
let _rfX = 0, _rfZ = 0, _rfPad = 0, _rfTop = 0;
function _roofOf(b) {
  if (b.destroyed || b.h <= _rfTop) return;
  const dx = _rfX - b.x, dz = _rfZ - b.z, lx = b.obb ? dx * b.obb.c - dz * b.obb.s : dx, lz = b.obb ? dx * b.obb.s + dz * b.obb.c : dz;
  if (Math.abs(lx) < (b.obb?.hw ?? b.w / 2) + _rfPad && Math.abs(lz) < (b.obb?.hd ?? b.d / 2) + _rfPad) _rfTop = b.h;
}
export function roofAt(world, x, z, pad = 0) {
  _rfX = x; _rfZ = z; _rfPad = pad; _rfTop = 0;
  world.buildingGrid?.forEachNear?.(x, z, 34, _roofOf);
  return _rfTop;
}
const ROOF_EVERY = .25, AIR_CLIMB = 16; // (a gunship goes over a roof this much above its height, and round a taller one)
/** The least height an aircraft keeps: clear of the roofs under it and just ahead. ahead: seconds. */
export function flightFloor(actor, dt, world, ahead = .6, pad = 4) {
  actor._roofT = (actor._roofT ?? 0) - dt;
  if (actor._roofT <= 0) {
    const p = actor.root.position, first = actor._roof === undefined;
    actor._roofT = ROOF_EVERY;
    actor._roof = Math.max(roofAt(world, p.x, p.z, pad), roofAt(world, p.x + actor._vx * ahead, p.z + actor._vz * ahead, pad), ahead > 1 ? roofAt(world, p.x + actor._vx * ahead * .5, p.z + actor._vz * ahead * .5, pad) : 0);
    if (first && actor._roof && p.y < actor._roof + 5) p.y = actor._roof + 5; // (it arrives over the roofs, not in them)
  }
  return actor._roof ? actor._roof + 5 : 0;
}
let queryX = 0, queryZ = 0, queryRadius = 0, penetration = 0;
function inspectBuilding(b) {
  if (b.destroyed || b.isBridge || b.overhead || b.h < 1) return;
  const dx = queryX - b.x, dz = queryZ - b.z;
  const lx = b.obb ? dx * b.obb.c - dz * b.obb.s : dx;
  const lz = b.obb ? dx * b.obb.s + dz * b.obb.c : dz;
  const px = (b.obb?.hw ?? b.w / 2) + queryRadius - Math.abs(lx);
  const pz = (b.obb?.hd ?? b.d / 2) + queryRadius - Math.abs(lz);
  if (px > 0 && pz > 0) penetration = Math.max(penetration, Math.min(px, pz));
}
// Index footprint coverage once per city. Centre-indexed city grids can have
// very wide bridges; scanning their maximum extent for every soldier is costly.
// Two indexes: a building is listed in every cell within reach of it, so one
// padded for the widest unit (the Dreadnought, 10.8 u) has every soldier's query
// meet the two dozen buildings round it; its own, padded for what a soldier, a
// tank or a mech is (4 u at most), half a dozen.
const NAV_FINE = { cell: 12, pad: 4 }, NAV_WIDE = { cell: 20, pad: 11 };
function navigationIndex(world, radius) {
  const buildings = world.buildings;
  if (!Array.isArray(buildings)) return null;
  let cache = world._militaryNavigation;
  if (!cache || cache.source !== buildings || cache.count !== buildings.length || cache.grid !== world.buildingGrid) cache = world._militaryNavigation = { source: buildings, count: buildings.length, grid: world.buildingGrid, fine: null, wide: null };
  if (radius <= NAV_FINE.pad) return cache.fine || (cache.fine = indexBuildings(buildings, NAV_FINE.cell, NAV_FINE.pad));
  if (!cache.wide || cache.wide.pad < radius) cache.wide = indexBuildings(buildings, NAV_WIDE.cell, Math.max(NAV_WIDE.pad, radius));
  return cache.wide;
}
function indexBuildings(buildings, cell, pad) {
  const cells = new Map();
  for (const b of buildings) {
    if (b.destroyed || b.isBridge || b.overhead || b.h < 1) continue;
    const hw = (b.obb ? Math.abs(b.obb.hw * b.obb.c) + Math.abs(b.obb.hd * b.obb.s) + pad * Math.SQRT2 : b.w / 2 + pad);
    const hd = (b.obb ? Math.abs(b.obb.hw * b.obb.s) + Math.abs(b.obb.hd * b.obb.c) + pad * Math.SQRT2 : b.d / 2 + pad);
    for (let x = Math.floor((b.x - hw) / cell); x <= Math.floor((b.x + hw) / cell); x++) {
      for (let z = Math.floor((b.z - hd) / cell); z <= Math.floor((b.z + hd) / cell); z++) {
        const key = x * 8192 + z;
        let bucket = cells.get(key); if (!bucket) { bucket = []; cells.set(key, bucket); } bucket.push(b);
      }
    }
  }
  return { cells, cell, pad };
}
/** Build both indexes behind the loading screen (Tokyo: 5,400 buildings, some 15 ms), not on the first
 *  frame of the first wave or as the Dreadnought arrives. */
/** The way through the streets to the kaiju (streetFlow.js), kept up to date once a frame. */
export function updateStreetFlow(dt, world) {
  if (!world.kaijuPos) return;
  if (!world._flow || world._flowOf !== world.buildings) { world._flowOf = world.buildings; world._flow = createStreetFlow(world); }
  world._flow?.update(dt, world.kaijuPos.x, world.kaijuPos.z);
}
const _way = { x: 0, z: 0 };
export function prepareMilitaryNavigation(world) { world._flowOf = world.buildings; world._flow = createStreetFlow(world); navigationIndex(world, NAV_FINE.pad); navigationIndex(world, NAV_WIDE.pad); }
function obstruction(world, x, z, radius) {
  const b = world.bounds;
  if (b && (x < b.minX + radius || x > b.maxX - radius || z < b.minZ + radius || z > b.maxZ - radius)) return Infinity;
  if (world.cut?.(x, z)) return Infinity; // (the railway's cut, the Riverwalk)
  if (world.isWater) {
    if (world.isWater(x, z)) return Infinity;
    // (nor half its hull over the quay)
    if (radius > 1) { const r = radius * .8; if (world.isWater(x + r, z) || world.isWater(x - r, z) || world.isWater(x, z + r) || world.isWater(x, z - r)) return Infinity; }
  }
  queryX = x; queryZ = z; queryRadius = radius; penetration = 0;
  const nav = navigationIndex(world, radius);
  if (nav) {
    const bucket = nav.cells.get(Math.floor(x / nav.cell) * 8192 + Math.floor(z / nav.cell));
    if (bucket) for (let i = 0; i < bucket.length; i++) inspectBuilding(bucket[i]);
    return penetration;
  }
  const grid = world.buildingGrid;
  grid?.forEachNear?.(x, z, Math.hypot((grid.maxHalfX || 0) + radius, (grid.maxHalfZ || 0) + radius), inspectBuilding);
  return penetration;
}
export function moveMilitary(actor, dt, world, dx, dz, speed, radius = 2, airborne = false) {
  if (!(dt > 0)) return 0;
  radius *= actor._k || 1; // (given for the unit as built: scale.js)
  const pos = actor.root.position, oldX = pos.x, oldZ = pos.z;
  // The last few of a wave come to the kaiju (game.js _havocRunUpdate): fast, but on their own steering
  if (actor._rush && !airborne && world.kaijuPos && actor.type !== 'boss') {
    const kx = world.kaijuPos.x - pos.x, kz = world.kaijuPos.z - pos.z, kd = Math.hypot(kx, kz);
    if (kd > 55) { dx = kx / kd; dz = kz / kd; speed = Math.max(speed, actor.type === 'soldier' ? 7 : 11); }
  }
  // Getting nowhere on the way to it, or a long way off: by the streets, for a while (straight at it ended at the first wall)
  if (!airborne && world._flow && world.kaijuPos && (dx || dz) && !(actor._stagger > 0) && actor.kind !== 'dreadnought') {
    const kx = world.kaijuPos.x - pos.x, kz = world.kaijuPos.z - pos.z, kd = Math.hypot(kx, kz), toward = dx * kx + dz * kz > 0;
    if (toward && kd > 34) {
      actor._slowT = (actor._moveSpeed || 0) < speed * .4 ? (actor._slowT || 0) + dt : 0;
      if (actor._slowT > .7) { if (actor._byStreet > 0) actor._tight = 1.6; actor._byStreet = 5; actor._slowT = 0; }
      if (actor._tight > 0) actor._tight -= dt;
      if (actor._byStreet > 0 || (kd > 140 && (actor._rush || actor.type === 'artillery'))) {
        actor._byStreet = Math.max(0, (actor._byStreet || 0) - dt);
        // (as near the walls as the map of the streets lets it: with its full turning room it stuck at the first corner)
        if (world._flow.way(pos.x, pos.z, _way)) { const l = Math.hypot(dx, dz); dx = _way.x * l; dz = _way.z * l; radius = Math.min(radius, actor._tight > 0 ? .25 : .8); }
      }
    }
  }
  // Local separation: 16 of the others are looked at each frame, the next 16 the frame after, and the two nearest found so
  // far are kept clear of (it was the same 16 every time: in a wave of sixty a tank stood in one it never saw)
  const enemies = world.enemies || [], still = !(dx || dz);
  if (!airborne && enemies.length > 1) {
    const from = actor._scan || 0, count = Math.min(16, enemies.length);
    actor._scan = (from + count) % enemies.length;
    let a = actor._close1, b = actor._close2;
    // (how near, as a share of the room the two of them need, squared: 1 is touching)
    const mine = bodyOf(actor), off = (o) => { const x = pos.x - o.root.position.x, z = pos.z - o.root.position.z, s = mine + bodyOf(o); return (x * x + z * z) / (s * s); };
    const reach = 1.6;
    let da = a && !a.dead ? off(a) : Infinity, db = b && !b.dead ? off(b) : Infinity;
    if (da > reach) { a = null; da = Infinity; } if (db > reach) { b = null; db = Infinity; }
    for (let i = 0; i < count; i++) {
      const o = enemies[(from + i) % enemies.length];
      if (o === actor || o === a || o === b || o.dead || o.type === 'heli' || o.type === 'jet') continue;
      const d = off(o);
      if (d >= reach) continue;
      if (d < da) { b = a; db = da; a = o; da = d; } else if (d < db) { b = o; db = d; }
    }
    actor._close1 = a; actor._close2 = b;
    // (one that stands still gives way only to what is standing in it, and slowly; a tank does not for a man, nor a boss)
    const near = still ? .8 : reach;
    for (let k = 0; k < 2; k++) {
      const other = k ? b : a, d2 = k ? db : da;
      if (!other || d2 >= near || (still && (actor.type === 'boss' || (other.type === 'soldier' && actor.type !== 'soldier')))) continue;
      // (two in the very same place part by their numbers)
      const same = d2 < .0004, x = same ? Math.cos(actor._phase) : pos.x - other.root.position.x, z = same ? Math.sin(actor._phase) : pos.z - other.root.position.z;
      const push = Math.max(0, 1.27 - Math.sqrt(d2)) * 2.6 / (Math.hypot(x, z) || 1);
      dx += x * push; dz += z * push;
    }
    if (still && (dx || dz)) speed = Math.min(speed, 2.2);
  }
  if (airborne && actor.type !== 'jet' && enemies.length > 1) {
    // Aircraft keep their rotors out of each other: a swarm on one circle ran together into a single lump
    const from = actor._scan || 0, count = Math.min(14, enemies.length), room = (o) => airRoom(actor) + airRoom(o);
    actor._scan = (from + count) % enemies.length;
    const gap = (o) => { const p = o.root.position, y = (pos.y - p.y) * 1.3; return Math.sqrt((pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 + y * y) / room(o); };
    let near = actor._closeAir, d = near && !near.dead ? gap(near) : 9;
    if (d > 1.3) { near = null; d = 1.3; }
    for (let i = 0; i < count; i++) { const o = enemies[(from + i) % enemies.length]; if (o === actor || o.dead || o.type !== 'heli') continue; const q = gap(o); if (q < d) { d = q; near = o; } }
    actor._closeAir = near;
    if (near && d < 1) {
      const p = near.root.position, x = pos.x - p.x || Math.cos(actor._phase), z = pos.z - p.z || Math.sin(actor._phase), l = Math.hypot(x, z) || 1, push = (1 - d) * 3;
      dx += x / l * push; dz += z / l * push;
      pos.y += (pos.y >= p.y ? 1 : -1) * (1 - d) * 4 * dt;
    }
  }
  if (airborne && actor.type !== 'jet' && (dx || dz) && world.buildingGrid) {
    // Round a tower too tall to go over: the first way past it, held for a quarter of a second
    actor._swerveT = (actor._swerveT ?? 0) - dt;
    if (actor._swerveT <= 0) {
      const l = Math.hypot(dx, dz), look = Math.max(12, speed * .95), high = (actor.altitude || 22) + AIR_CLIMB;
      actor._swerveT = ROOF_EVERY; actor._swerve = 0;
      for (const a of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) {
        const t = a * actor._side, c = Math.cos(t), s = Math.sin(t), ux = (dx * c - dz * s) / l, uz = (dx * s + dz * c) / l;
        if (roofAt(world, pos.x + ux * look, pos.z + uz * look, 5) > high || roofAt(world, pos.x + ux * look * .5, pos.z + uz * look * .5, 5) > high) continue;
        actor._swerve = t; break;
      }
    }
    if (actor._swerve) { const c = Math.cos(actor._swerve), s = Math.sin(actor._swerve), x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; }
  }
  if (!airborne && actor._gs && actor._gs.g < -.6 && actor.type !== 'boss') speed *= .6; // (down in a crater: groundUnits.js)
  const length = Math.hypot(dx, dz);
  const a = 1 - Math.exp(-dt * (airborne ? 3 : 7)), stopped = actor._stagger > 0;
  actor._vx += ((length && !stopped ? dx / length * speed : 0) - actor._vx) * a;
  actor._vz += ((length && !stopped ? dz / length * speed : 0) - actor._vz) * a;
  let vx = actor._vx, vz = actor._vz;
  if (!airborne) {
    // (before: how deep in a structure it stands now. Only a step that would end in one asks, so on
    // open ground a third of these queries are never made)
    let before = -1, found = false;
    for (let i = 0; i < 5; i++) {
      const angle = i === 0 ? 0 : (i < 3 ? .95 : 1.65) * actor._side * (i % 2 ? 1 : -1);
      const c = Math.cos(angle), s = Math.sin(angle), x = vx * c - vz * s, z = vx * s + vz * c;
      // Look ahead enough to turn before contact, but permit a unit spawned
      // inside a structure to move toward its nearest free edge.
      const look = Math.max(dt, .25), depth = obstruction(world, pos.x + x * look, pos.z + z * look, radius);
      const actual = obstruction(world, pos.x + x * dt, pos.z + z * dt, radius);
      if (before < 0 && (depth !== 0 || actual !== 0)) before = obstruction(world, pos.x, pos.z, radius);
      if ((depth === 0 || Number.isFinite(before) && depth < before) && (actual === 0 || Number.isFinite(before) && actual < before)) { vx = x; vz = z; found = true; break; }
    }
    // (shut in by a building that it was set down in: out by the way the streets go, walls or no walls)
    if (!found && before > 0 && Number.isFinite(before) && actor._byStreet > 0 && (dx || dz)) { const l = Math.hypot(dx, dz); vx = dx / l * speed * .6; vz = dz / l * speed * .6; found = true; }
    if (!found) vx = vz = 0;
  }
  actor._vx = vx; actor._vz = vz;
  pos.x += vx * dt; pos.z += vz * dt;
  // Two already in one another part, a little each frame, where there is room to
  const by = airborne ? null : actor._close1;
  if (by && !by.dead && actor.type !== 'boss' && !(by.type === 'soldier' && actor.type !== 'soldier')) {
    const x = pos.x - by.root.position.x, z = pos.z - by.root.position.z, d = Math.hypot(x, z), over = (bodyOf(actor) + bodyOf(by)) * .85 - d;
    if (over > 0 && d > .02) {
      const k = Math.min(over * .5, 2.2 * dt) / d, nx = pos.x + x * k, nz = pos.z + z * k;
      if (obstruction(world, nx, nz, radius) === 0) { pos.x = nx; pos.z = nz; }
    }
  }
  actor._moveSpeed = Math.hypot(pos.x - oldX, pos.z - oldZ) / dt;
  return actor._moveSpeed;
}
export function damageMilitary(actor, amount, world) {
  if (actor.dead || !Number.isFinite(amount) || amount <= 0) return;
  const dealt = Math.min(actor.hp, amount); actor.hp -= amount;
  if (amount >= 999) actor._crushed = true;   // (stepped on: its wreck is flattened)
  actor._hitTilt = Math.min(.18, .05 + dealt / actor.maxHp * .2) * actor._side;
  if (actor.hp > 0 && actor.type !== 'boss') {
    actor._stagger = Math.min(.32, .1 + dealt / actor.maxHp * .4);
    actor._windup = actor._attackHold = 0; actor.cooldown = Math.max(actor.cooldown, .6);
  }
  world.onMilitaryHit?.(actor, dealt, actor.hp <= 0);
  if (actor.hp <= 0) actor.die(world);
}
