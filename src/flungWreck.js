// Things the kaiju sends flying: a swatted helicopter or jet, and whatever it throws
// (grabThrow.js: a tank, a car, a boulder out of a rubble heap).
//
// Each is a projectile run as a world effect (tick / dead / life, so hit-stop, slow motion,
// restarts and the effect cap treat it like any other): it leaves along its launch velocity,
// falls under gravity, tumbles, trails smoke and fire, and ends on the first thing in its way:
// a standing building (which takes the blow through Building.damage: holes, crown snaps and
// collapses are the city's own), a military unit, the street or the water. What stands round
// the impact is caught in the blast.
//
// The flight itself (stepFlight, touchesBuilding, ballisticVelocity, pickFlingYaw) is plain
// arithmetic on { x, y, z, vx, vy, vz, r }: no scene, tested in Node (tools/grab_throw_test.mjs).
import { obbTouch } from './buildingCollision.js';

export const FLING_GRAVITY = 30;      // (the game's: debris, wrecks, shells all fall at 30)
const MAX_STEP = 2.5;                 // u per collision test: thinner than any wall worth hitting
const _pt = { x: 0, z: 0 };

/** Does a ball of radius r at (x, y, z) touch the standing building b? (its box, or its turned lot) */
export function touchesBuilding(b, x, y, z, r) {
  if (!b || b.destroyed || !(b.h > 0) || y - r > b.h) return false;
  if (b.obb) { _pt.x = x; _pt.z = z; return !!obbTouch(_pt, r, b); }
  const cx = Math.max(b.x - b.w / 2, Math.min(b.x + b.w / 2, x)), cz = Math.max(b.z - b.d / 2, Math.min(b.z + b.d / 2, z));
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
}

/** What a flying body may plough through without stopping: fences, tents, kiosks (the caller flattens them). */
export const isSoftStructure = (b) => !!(b.isFence || b.fest || (b.crushOnContact && !b.isBridge) || b.h <= 3);

/**
 * Advance a flying body p = { x, y, z, vx, vy, vz, r } by dt. env:
 *   grid      a BuildingGrid (forEachNear), or null for open ground
 *   groundY   street level (default 0)
 *   groundAt  (x, z) => how far the ground lies above or below that (a crater), optional
 *   isWater   (x, z) => boolean, optional
 *   soft      (b) => true to pass through b (it is called once per building touched), optional
 *   drag      1/s, optional
 * Returns null while it flies, or the impact { kind: 'building' | 'ground' | 'water', b, x, y, z }
 * with p left at the point of contact.
 */
const _hit = { kind: '', b: null, x: 0, y: 0, z: 0 };
let _found = null, _px = 0, _py = 0, _pz = 0, _pr = 0, _soft = null;
function _visit(b) {
  if (_found || !touchesBuilding(b, _px, _py, _pz, _pr)) return;
  if (_soft && _soft(b)) return;
  _found = b;
}
export function stepFlight(p, dt, env = {}) {
  if (!(dt > 0)) return null;
  const speed = Math.hypot(p.vx, p.vy, p.vz) + FLING_GRAVITY * dt;
  const n = Math.max(1, Math.min(24, Math.ceil(speed * dt / Math.min(MAX_STEP, Math.max(0.8, p.r)))));
  const h = dt / n, g = env.gravity ?? FLING_GRAVITY, street = env.groundY ?? 0, grid = env.grid || null;
  const k = env.drag ? Math.exp(-env.drag * h) : 1;
  for (let i = 0; i < n; i++) {
    p.vy -= g * h;
    if (k !== 1) { p.vx *= k; p.vz *= k; }
    p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
    if (grid) {
      _found = null; _px = p.x; _py = p.y; _pz = p.z; _pr = p.r; _soft = env.soft || null;
      // (the grid files buildings by their centre: reach out by the widest footprint)
      grid.forEachNear(p.x, p.z, p.r + Math.max(grid.maxHalfX || 0, grid.maxHalfZ || 0, 30), _visit);
      if (_found) { _hit.kind = 'building'; _hit.b = _found; _hit.x = p.x; _hit.y = Math.max(0.5, Math.min(_found.h, p.y)); _hit.z = p.z; _found = null; return _hit; }
    }
    const ground = env.groundAt && p.y < street + 5 ? street + env.groundAt(p.x, p.z) : street;
    if (p.y - p.r * 0.5 <= ground) {
      p.y = ground + p.r * 0.5;
      _hit.kind = env.isWater && env.isWater(p.x, p.z) ? 'water' : 'ground'; _hit.b = null; _hit.x = p.x; _hit.y = ground; _hit.z = p.z;
      return _hit;
    }
  }
  return null;
}

/**
 * The velocity that lobs a body from the origin onto the point (dx, dy, dz) at `speed`
 * (the flatter of the two arcs); out of range, the 45 degree lob that gets nearest.
 */
export function ballisticVelocity(dx, dy, dz, speed, g = FLING_GRAVITY, out = {}) {
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) { out.vx = 0; out.vz = 0; out.vy = dy >= 0 ? speed : -speed; out.reach = true; return out; }
  const v2 = speed * speed, disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  const tan = disc >= 0 ? (v2 - Math.sqrt(disc)) / (g * d) : 1;
  const cos = 1 / Math.sqrt(1 + tan * tan), sin = tan * cos;
  out.vx = dx / d * speed * cos; out.vz = dz / d * speed * cos; out.vy = speed * sin; out.reach = disc >= 0;
  return out;
}

/** Fly a copy of p to its end (at most `seconds`) and report what it would hit: stepFlight's impact, or null. */
const _sim = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0 };
export function predictImpact(p, env, seconds = 4, dt = 0.05) {
  Object.assign(_sim, p);
  for (let t = 0; t < seconds; t += dt) { const hit = stepFlight(_sim, dt, env); if (hit) return hit; }
  return null;
}

/**
 * Which way a swatted aircraft leaves. `yaw` is the blow's own direction (atan2(x, z)); of the
 * headings offered round it (offsets, radians, tried in the order given) the first whose flight
 * ends on a building worth hitting is taken, so a swat beside a street of towers finds one of
 * them. None does: the first offset. Returns the yaw.
 */
export function pickFlingYaw(start, yaw, speed, vy, env, offsets) {
  const p = { x: start.x, y: start.y, z: start.z, vx: 0, vy: 0, vz: 0, r: start.r };
  for (const o of offsets) {
    p.vx = Math.sin(yaw + o) * speed; p.vz = Math.cos(yaw + o) * speed; p.vy = vy;
    const hit = predictImpact(p, env, 4);
    if (hit && hit.kind === 'building' && !isSoftStructure(hit.b)) return yaw + o;
  }
  return yaw + (offsets[0] || 0);
}

/** Collision radius of a military unit, for a projectile's direct hit. */
const UNIT_R = { soldier: 1.6, tank: 4.2, artillery: 4.5, heli: 5.5, jet: 6, mech: 6, boss: 11, dreadnought: 14 };
const UNIT_Y = { soldier: 1, tank: 1.6, artillery: 1.8, heli: 1.2, jet: 0.6, mech: 6, boss: 10, dreadnought: 4 };
export const unitRadius = (e) => UNIT_R[e.type] || 4;
/** The first live unit the ball p touches (not `skip`), or null. */
export function unitTouched(p, enemies, skip = null) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e || e.dead || e === skip || !e.root) continue;
    const q = e.root.position, r = p.r + unitRadius(e), dx = q.x - p.x, dz = q.z - p.z;
    if (dx * dx + dz * dz >= r * r) continue;
    const dy = q.y + (UNIT_Y[e.type] || 2) - p.y;
    // (a walker or a boss stands tall: anywhere up its body counts)
    const tall = e.type === 'mech' || e.type === 'boss' ? (UNIT_Y[e.type] || 2) : 0;
    if (Math.abs(dy) < r + tall) return e;
  }
  return null;
}

// What each kind of projectile does where it ends. building: damage to the building it flies
// into (before toughness: a 30 u office block has ~220 hp, a tower 400+; a SMASH is 50-70);
// unit: damage to a unit it hits directly; blast / blastDmg: radius and damage round the impact;
// boom: explosion size; fire: it burns on the way.
export const FLING_SPECS = Object.freeze({
  heli:      { r: 2.0, building: 190, unit: 140, blast: 12, blastDmg: 70,  boom: 1.6, fire: true },
  jet:       { r: 2.4, building: 260, unit: 180, blast: 14, blastDmg: 90,  boom: 1.9, fire: true },
  tank:      { r: 2.0, building: 320, unit: 400, blast: 14, blastDmg: 150, boom: 1.8, fire: false },
  artillery: { r: 2.1, building: 340, unit: 400, blast: 15, blastDmg: 160, boom: 1.9, fire: false },
  boulder:   { r: 2.4, building: 240, unit: 260, blast: 10, blastDmg: 80,  boom: 0,   fire: false },
  statue:    { r: 1.6, building: 380, unit: 500, blast: 16, blastDmg: 170, boom: 1.0, fire: false },
  car:       { r: 0.9, building: 90,  unit: 120, blast: 8,  blastDmg: 60,  boom: 1.0, fire: false },
});
export const MAX_FLUNG = 8;

/**
 * The projectiles of one game. deps:
 *   world       game.js world (effects, enemies, buildingGrid, isWater, spawn*, shake, time)
 *   damageBuilding(b, amount, point)   the city damage API, to the player's credit
 *   blast(x, y, z, r, amount, skip)    hurt what stands round a point (units, cars, people); returns kills
 *   embers(pos, n)                     glowing particles for a burning wreck (optional)
 *   onImpact(proj, hit)                score, callouts, sound. hit: { kind: 'building' | 'unit' | 'ground' | 'water',
 *                                      b, unit, x, y, z, felled (the building came down), kills }
 *   point       a scratch vector with set(x, y, z) and clone() (a THREE.Vector3)
 */
export function createFlight(deps) {
  const { world } = deps;
  const live = [];
  const P = deps.point;
  const env = { grid: null, groundY: 0, groundAt: deps.groundAt || null, isWater: null, soft: null, drag: 0 };
  let softHit = null;
  const soft = (b) => { if (!isSoftStructure(b)) return false; softHit = b; return true; };

  function end(proj, hit) {
    if (proj.dead) return;
    proj.dead = true;
    const i = live.indexOf(proj); if (i >= 0) live.splice(i, 1);
    const spec = proj.spec, w = world;
    if (hit) {
      P.set(hit.x, hit.y, hit.z);
      let felled = false, kills = 0;
      if (hit.kind === 'building' && hit.b) {
        const was = hit.b._felled;
        deps.damageBuilding(hit.b, spec.building * proj.power, P.clone());
        felled = !!(hit.b.destroyed || (hit.b._felled && !was));   // (or it comes down in a frame or two: city.js _stDefer)
      }
      if (hit.kind === 'unit' && hit.unit && !hit.unit.dead) {
        hit.unit.damage(spec.unit * proj.power * (deps.might ? deps.might() : 1), w);
        if (hit.unit.dead) kills++;
      }
      if (hit.kind === 'water') {
        w.spawnExplosion?.(P.clone().setY(0.5), 0.5);
      } else {
        if (spec.boom) w.spawnExplosion?.(P.clone().setY(Math.max(1, hit.y)), spec.boom);
        else { w.spawnSparks?.(P.clone().setY(Math.max(1, hit.y)), 10); w.spawnHitPulse?.(P.clone().setY(Math.max(1, hit.y)), 0xffddaa); }
        w.spawnDustBurst?.(P.clone().setY(Math.min(hit.y, 1)), spec.blast * 0.7, 9);
        if (hit.kind === 'building') { w.spawnGlass?.(P.clone(), 10); w.spawnSmoke?.(P.clone(), 1.8); }
        w.shake?.(0.5 + spec.boom * 0.15, 0.4);
        kills += deps.blast ? deps.blast(hit.x, hit.y, hit.z, spec.blast, spec.blastDmg * proj.power, hit.unit || null) : 0;
      }
      deps.onImpact?.(proj, { kind: hit.kind, b: hit.b || null, unit: hit.unit || null, x: hit.x, y: hit.y, z: hit.z, felled, kills });
    }
    proj.onEnd?.(proj, hit);
  }

  class Flung {
    constructor(o) {
      Object.assign(this, o);
      this.dead = false; this.flung = true; this.t = 0; this.smokeT = 0; this.life = o.life ?? 7;
      this.body = { x: 0, y: 0, z: 0, vx: o.vx, vy: o.vy, vz: o.vz, r: o.spec.r };
    }
    tick(dt) {
      if (this.dead) return;
      const root = this.root, p = root.position;
      // (out of time: it goes off where it is. finishEffect - a restart, the effect cap - or a scene
      // already torn down: it just ends, and onEnd cleans up)
      if (this.life <= 0 || !root.parent) { end(this, root.parent && dt > 0 ? { kind: 'ground', b: null, x: p.x, y: p.y, z: p.z } : null); return; }
      if (!(dt > 0)) return;
      this.life -= dt; this.t += dt;
      const b = this.body;
      b.x = p.x; b.y = p.y + this.cy; b.z = p.z;
      env.grid = world.buildingGrid || null; env.isWater = world.isWater || null; env.soft = soft; softHit = null;
      let hit = stepFlight(b, dt, env);
      p.set(b.x, b.y - this.cy, b.z);
      // (a fence or a tent in the way is flattened and flown through)
      if (softHit) { P.set(b.x, Math.min(softHit.h, b.y), b.z); deps.damageBuilding(softHit, Infinity, P.clone()); softHit = null; }
      // Tumble: end over end about the axis across its flight, with a roll of its own
      root.rotateOnWorldAxis(this.axis, this.spin * dt);
      if (this.roll) root.rotateY(this.roll * dt);
      for (const { r, axis, rate } of this.actor?._rig?.rotors || []) r.rotation[axis] += dt * rate * 0.3;
      if (this.actor && !this.actor._rig && this.actor.rotor) this.actor.rotor.rotation.y += dt * 9;
      if (!hit && this.t > 0.08) {
        const u = unitTouched(b, world.enemies || [], this.actor);
        if (u) hit = { kind: 'unit', unit: u, b: null, x: b.x, y: b.y, z: b.z };
      }
      if (hit) { end(this, hit); return; }
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = this.spec.fire ? 0.045 : 0.12;
        P.set(b.x, b.y, b.z);
        if (this.spec.fire) { world.spawnSmoke?.(P.clone(), 1.1); deps.embers?.(P, 3); }
        else if (this.kind !== 'boulder' && this.kind !== 'car' && this.kind !== 'statue') world.spawnSmoke?.(P.clone(), 0.6);
      }
    }
  }

  return {
    /** Projectiles in the air now. */
    get count() { return live.length; },
    live,
    /**
     * Send `root` (already in the scene) flying. o: { kind (a FLING_SPECS key), root, actor (its unit, if any),
     * vx, vy, vz, cy (the ball's centre above root's origin), spin (rad/s), roll, axis (a unit Vector3: the
     * tumble's axis), power (damage scale, default 1), onEnd(proj, hit), tag (what launched it) }.
     * Returns the projectile, or null when the air is full.
     */
    launch(o) {
      if (live.length >= MAX_FLUNG || !world.effects || !o.root) return null;
      const spec = FLING_SPECS[o.kind];
      if (!spec) return null;
      const proj = new Flung({ cy: 0, spin: 6, roll: 0, power: 1, tag: '', ...o, spec });
      live.push(proj);
      if (o.root.userData) o.root.userData.kcFull = true; // (Kaiju Cam: this is what it looks at, every sample)
      world.effects.push(proj);
      return proj;
    },
    /** A restart: nothing is in the air (the effects list is emptied by the game). */
    reset() { live.length = 0; },
  };
}
