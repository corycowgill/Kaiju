// The units a Havoc run meets as it escalates (waveDirector.js says when), each with a model of its own (assets/military,
// tools/army_kit). Where one has not loaded, boxes stand in.
//
//   Juggernaut       heavy tank: 1.45x the hull, armoured, slow; a long gun that fires a pair of
//                    heavy shells after a long, flashing aim. Holds its range behind the tank screen.
//   Drone            kamikaze quadcopter: circles in a swarm, then dives at the kaiju and blows up
//                    on it. One hit of anything kills it; a swat clears several.
//   MissileCarrier   stand-off helicopter: hovers out of reach and ripples six rockets at a time.
//   ShockTruck       charges a coil and arcs it into the kaiju, slowing it for a moment
//                    (world.onShockStrike). Needs a clear line: buildings break it.
//
// Each keeps the `type` of the class it is built on ('tank', 'heli', 'artillery'), so everything
// that sorts units by type (the minimap, swats, aerial damage, kill counts, wrecks) treats it as
// one of those, and says what it is in `variant`.
import * as THREE from 'three';
import { observeTarget, moveMilitary, damageMilitary, flightFloor } from './militaryMotion.js';
import { disposeInstance } from './assetCache.js';
import { BLUR_MAT, DRONE_DISCS, FIRST } from './armyRig.js';
import { Tank, Helicopter, Artillery, fitModel, kickUpDust, gunBlast, setupMilitary, faceMilitary, animateMilitary, muzzleShot, fireBlocked, hurtSmoke } from './enemies.js';
import { MINI } from './miniKaiju.js';

const _vA = new THREE.Vector3(), _vB = new THREE.Vector3();
const shared = (geom) => { geom.userData.shared = true; return geom; };
const _glow = (hex, k = 2.2) => { const m = new THREE.MeshBasicMaterial({ color: hex, fog: false }); m.color.multiplyScalar(k); return m; }; // (past the bloom threshold)
const PLATE_MAT = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.55, metalness: 0.6 });
const BOX = shared(new THREE.BoxGeometry(1, 1, 1));
const box = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; return m; };

// ------------------------------ Juggernaut ------------------------------
export class Juggernaut extends Tank {
  constructor(x, z) {
    super(x, z, 'juggernaut');
    this.variant = 'juggernaut';
    this.armored = true;
    this.hp = this.maxHp = 260;
    this.speed = 3.9;
    this.shootRange = 138;
    this.cooldown = 2.5 + Math.random() * 2;
    this._volley = 0;
    this.root.scale.multiplyScalar(1.45);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz) || 1;
    if (dist < 6.5 * MINI.k) { this._crushed = true; this.die(world); return; }
    const nx = dx / dist, nz = dz / dist;
    const skill = world.militarySkill ? world.militarySkill() : 0;
    this.cooldown -= dt;
    this._blocked = Math.max(0, (this._blocked || 0) - dt);
    if (this._windup <= 0 && !this._volley && this._stagger <= 0 && this.cooldown <= 0 && dist < this.shootRange) {
      if (fireBlocked(this, world, kaijuPos)) { this.cooldown = 0.5; if (!this._blocked) this._side = -this._side; this._blocked = 3; }
      else { this._windup = 1.3; this._pulseT = 0; this.cooldown = 6.4 - skill * 1.2 + this._unitId % 3 * 0.4; }
    }
    const brace = this._windup > 0 || this._volley > 0;
    // It does not flank: it rolls up to its range and holds there, backing away only from the feet
    const radial = dist > (this._rush ? 60 : 108) ? 1 : dist < 52 ? -1 : this._blocked ? 0.5 : 0;
    const side = this._blocked ? this._side * 0.9 : 0;
    this.tactic = brace ? 'brace' : radial > 0 ? 'advance' : radial < 0 ? 'reverse' : this._blocked ? 'reposition' : 'hold';
    moveMilitary(this, dt, world, brace ? 0 : nx * radial - nz * side, brace ? 0 : nz * radial + nx * side, this.speed, 4.6);
    if (!brace && radial > 0 && this._moveSpeed > 0.5) faceMilitary(this, this._vx, this._vz, dt, 1.2);
    else faceMilitary(this, nx, nz, dt, 1.2);
    if (this._windup > 0) {
      // The aim is announced: the muzzle flashes for over a second before the pair comes
      this._windup = Math.max(0.001, this._windup - dt);
      if ((this._pulseT -= dt) <= 0) { this._pulseT = 0.22; this._muzzle.getWorldPosition(_vA); world.spawnHitPulse?.(_vA, 0xff5a1e); }
      const want = Math.atan2(nx, nz), error = Math.abs(Math.atan2(Math.sin(want - this.root.rotation.y), Math.cos(want - this.root.rotation.y)));
      if (this._windup <= 0.001 && error < 0.25) { this._windup = 0; this._volley = 2; this._volleyT = 0; }
      if (dist > this.shootRange + 25) this._windup = 0;
    } else if (this._volley > 0 && this._stagger <= 0 && (this._volleyT -= dt) <= 0) {
      this._volley--; this._volleyT = 0.3;
      const gun = this._muzzle, pair = this._rig?.muzzles; // (one barrel, then the other)
      if (pair?.length) this._muzzle = pair[this._volley % 2];
      muzzleShot(this, world, kaijuPos, 'boss', 0.25, 1.4); gunBlast(this, world, 1.7); this._muzzle = gun;
      world.shake?.(0.12, 0.15);
    }
    hurtSmoke(this, dt, world); kickUpDust(this, dt, world, 3.2, 6.5, 2.4);
    animateMilitary(this, dt);
  }

  die(world) {
    if (this.dead) return;
    super.die(world);
    world.spawnExplosion(this.root.position.clone().setY(2), 1.1);
    world.onVariantKilled?.(this);
  }
}

// ------------------------------ Kamikaze drone ------------------------------
const DRONE_BODY = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.5, metalness: 0.5 });
const DRONE_EYE = _glow(0xff2a1a, 3);
const EYE = shared(new THREE.SphereGeometry(0.5, 8, 6));
/** How close a diving drone has to come to the kaiju's chest to go off (u). */
export const DRONE_STRIKE_RADIUS = 6.5;
export class Drone {
  constructor(x, z) {
    this.type = 'heli'; // (an aircraft to everything that sorts by type)
    this.variant = 'drone';
    this.hp = this.maxHp = 5;
    this.dead = false;
    this.cooldown = 0;
    this.speed = 22;
    this.altitude = 15 + Math.random() * 9;
    this.state = 'swarm';
    this._armT = 3.5 + Math.random() * 5; // how long it circles before its dive
    this._diveT = 0;

    const root = new THREE.Group();
    root.position.set(x, this.altitude, z);
    // (its model is one mesh; the four rotors' blur is another, and the light that swells before a dive a third)
    if (!fitModel(this, root, 'drone')) {
      root.add(box(DRONE_BODY, 1.5, 0.7, 2.0, 0, 0, 0));
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const arm = box(DRONE_BODY, 0.3, 0.2, 5.0, 0, 0.1, 0); arm.rotation.y = a; root.add(arm); }
    }
    const discs = new THREE.Mesh(DRONE_DISCS, BLUR_MAT); discs.renderOrder = FIRST; root.add(discs);
    const eye = new THREE.Mesh(EYE, DRONE_EYE); eye.position.set(0, -0.16, 1.32); eye.scale.setScalar(0.5); root.add(eye);
    this._eye = eye;
    root.traverse((o) => { o.castShadow = false; }); // (two dozen of them: no shadows)
    this.root = root;
    setupMilitary(this, 'drone');
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist, chest = kaijuPos.y + 9 * MINI.k;
    if (this.state === 'swarm') {
      this._armT -= dt;
      const radial = dist > 58 ? 1 : dist < 40 ? -1 : 0;
      moveMilitary(this, dt, world, nx * radial - nz * this._side, nz * radial + nx * this._side, this.speed * (dist > 90 ? 1.5 : 1), 0, true);
      p.y += (Math.max(this.altitude, flightFloor(this, dt, world, .5, 2)) + Math.sin(this._tacticalTime * 2.3 + this._phase) * 1.6 - p.y) * (1 - Math.exp(-dt * 3));
      if (this._armT <= 0 && dist < 85 && this._stagger <= 0) { this.state = 'dive'; this._diveT = 4.5; world.spawnHitPulse?.(p, 0xff2a1a); }
    } else {
      // The dive: straight at the chest, faster than it circles. A kaiju that sprints clear is missed, and the drone climbs out for another go.
      this._diveT -= dt;
      const v = this.speed * 1.75, a = 1 - Math.exp(-dt * 6);
      this._vx += (nx * v - this._vx) * a; this._vz += (nz * v - this._vz) * a;
      p.x += this._vx * dt; p.z += this._vz * dt; this._moveSpeed = v;
      const over = dist > 24 ? flightFloor(this, dt, world, .4, 1) : 0; // (over the roofs on its way, not through them)
      p.y += (Math.max(chest, over) - p.y) * (1 - Math.exp(-dt * (dist < 30 || over > chest ? 5 : 1.6)));
      if (dist < Math.max(2, DRONE_STRIKE_RADIUS * MINI.k) && Math.abs(p.y - chest) < Math.max(2, 9 * MINI.k)) { this._strike(world); return; }
      if (this._diveT <= 0) { this.state = 'swarm'; this._armT = 2.5 + (this._unitId % 5) * 0.5; }
    }
    this.tactic = this.state;
    faceMilitary(this, this._vx, this._vz, dt, 6);
    const blink = this.state === 'dive' ? 14 : 3;
    this._eye.scale.setScalar(Math.sin(this._tacticalTime * blink + this._phase) > 0 ? (this.state === 'dive' ? 1 : 0.62) : 0.36);
    animateMilitary(this, dt, 0, this.state === 'dive' ? 0.5 : 0.12);
  }

  _remove() {
    this.root.parent && this.root.parent.remove(this.root);
    disposeInstance(this.root);
  }
  // It reached the kaiju: no kill for the player, and the charge goes off on the hide
  _strike(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnExplosion(this.root.position.clone(), 0.9);
    world.onDroneStrike?.(this);
    this._remove();
  }

  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnExplosion(this.root.position.clone(), 0.6);
    this._remove();
    world.onDroneKilled?.(this);
  }
}

// ------------------------------ Missile carrier ------------------------------
export const CARRIER_SALVO = 6;
export class MissileCarrier extends Helicopter {
  constructor(x, z) {
    super(x, z, 'missile_carrier');
    this.variant = 'carrier';
    this.hp = this.maxHp = 85;
    this.speed = 10;
    this.altitude = 27 + Math.random() * 5;
    this.root.position.y = this.altitude;
    this.cooldown = 3 + Math.random() * 2.5;
    this._salvo = 0;
    if (!this._rig) { this._muzzle = new THREE.Object3D(); this._muzzle.position.set(0, 1.0, 2.6); this.root.add(this._muzzle); }
    this.root.scale.multiplyScalar(1.3);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;
    const skill = world.militarySkill ? world.militarySkill() : 0;
    this.cooldown -= dt;
    // It never comes into claw range: it holds 100 to 135 u out and drifts along that arc
    const radial = dist > (this._rush ? 105 : 135) ? 1 : dist < 100 ? -1 : 0;
    const firing = this._windup > 0 || this._salvo > 0;
    this.tactic = this._salvo > 0 ? 'barrage' : this._windup > 0 ? 'aim' : radial < 0 ? 'stand-off' : radial > 0 ? 'ingress' : 'hover';
    moveMilitary(this, dt, world, nx * radial - nz * this._side * (firing ? 0.15 : 0.4), nz * radial + nx * this._side * (firing ? 0.15 : 0.4), this.speed * (radial < 0 ? 1.6 : 1), 0, true);
    faceMilitary(this, nx, nz, dt, 1.8);
    p.y += (Math.max(this.altitude, flightFloor(this, dt, world, .8, 5)) + Math.sin(this._tacticalTime * 1.2 + this._phase) * 0.6 - p.y) * (1 - Math.exp(-dt * 2.4));
    this._spinRotors(dt);
    const pods = this._rig?.rockets;
    if (pods?.length) this._muzzle = pods[(this._salvo || Math.floor(this._tacticalTime * 5)) % 2]; // (the box that fires next)
    if (this._stagger > 0) this._windup = 0;
    else if (this._windup > 0) {
      // Red flashes at the pods for most of a second, then the ripple
      this._windup -= dt;
      if ((this._pulseT -= dt) <= 0) { this._pulseT = 0.2; this._muzzle.getWorldPosition(_vA); world.spawnHitPulse?.(_vA, 0xff3a2a); }
      if (this._windup <= 0) { this._salvo = CARRIER_SALVO; this._salvoT = 0; }
    } else if (this._salvo > 0) {
      if ((this._salvoT -= dt) <= 0) {
        this._salvoT = 0.17; this._salvo--;
        if (!pods?.length) this._muzzle.position.x = this._salvo % 2 ? 2.7 : -2.7;
        if (dist < 185) muzzleShot(this, world, kaijuPos, 'rocket', 0.3, 0.6);
      }
    } else if (this.cooldown <= 0 && dist < 165) {
      this._windup = 0.9; this._pulseT = 0; this.cooldown = 8.5 - skill * 1.5 + this._unitId % 3 * 0.5;
    }
    const lateral = this._vx * nz - this._vz * nx, forward = this._vx * nx + this._vz * nz;
    hurtSmoke(this, dt, world);
    animateMilitary(this, dt, -lateral / this.speed * 0.15, forward / this.speed * 0.08);
  }

  die(world) {
    if (this.dead) return;
    super.die(world);
    world.onVariantKilled?.(this);
  }
}

// ------------------------------ Shock truck ------------------------------
const COIL_MAT = _glow(0x58d8ff, 2.6);
const COIL_RING = shared(new THREE.TorusGeometry(1.5, 0.22, 6, 18).rotateX(Math.PI / 2));
/** How long one arc slows the kaiju (s), and how far the truck can throw it (u). */
export const SHOCK_SLOW_TIME = 2.6, SHOCK_RANGE = 128;
export class ShockTruck extends Artillery {
  constructor(x, z) {
    super(x, z, 'shock_truck');
    this.variant = 'shock';
    this.hp = this.maxHp = 110;
    this.cooldown = 3 + Math.random() * 3;
    // The coil on its mast (the arc leaves it; the line of sight is checked from it)
    this._coil = this._rig?.coil;
    if (!this._coil) {
      const v = this._visual, top = this._muzzle.position.y + 2.2;
      v.add(box(PLATE_MAT, 0.7, top, 0.7, 0, top / 2, 0));
      const coil = this._coil = new THREE.Group(); coil.position.set(0, top + 0.6, 0);
      for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(COIL_RING, COIL_MAT); ring.position.y = (i - 1) * 0.75; ring.scale.setScalar(1 - Math.abs(i - 1) * 0.22); coil.add(ring); }
      v.add(coil);
      this._muzzle.position.set(0, top + 0.6, 0);
    }
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz) || 1;
    if (dist < 5 * MINI.k) { this.die(world); return; }
    const nx = dx / dist, nz = dz / dist;
    this.cooldown -= dt;
    this._blocked = Math.max(0, (this._blocked || 0) - dt);
    const charging = this._windup > 0;
    // It works from the middle distance: close enough to reach, far enough to get away
    const radial = dist > 108 ? 1 : dist < 64 ? -1 : this._blocked ? 0.4 : 0;
    const side = this._blocked ? this._side : 0;
    this.tactic = charging ? 'charge' : radial < 0 ? 'relocate' : this._blocked ? 'reposition' : radial > 0 ? 'advance' : 'hold';
    moveMilitary(this, dt, world, charging ? 0 : nx * radial - nz * side, charging ? 0 : nz * radial + nx * side, radial < 0 ? 6.5 : 5.5, 4);
    if ((this._blocked || this._rush) && !charging && this._moveSpeed > .5) faceMilitary(this, this._vx, this._vz, dt, 1.6); // (it slid sideways round a corner)
    else faceMilitary(this, nx, nz, dt, 1.4);
    const coil = this._coil;
    coil.rotation.y += dt * (charging ? 14 : 2.5);
    if (this._stagger > 0) this._windup = 0; // (a hit breaks the charge)
    else if (charging) {
      this._windup -= dt;
      if ((this._pulseT -= dt) <= 0) { this._pulseT = 0.22; this._muzzle.getWorldPosition(_vA); world.spawnHitPulse?.(_vA, 0x58d8ff); world.spawnSparks?.(_vA.clone(), 3); }
      if (this._windup <= 0) {
        this._windup = 0;
        if (dist < SHOCK_RANGE + 8 && !fireBlocked(this, world, kaijuPos)) {
          this._muzzle.getWorldPosition(_vA); _vB.set(kaijuPos.x, kaijuPos.y + 9 * MINI.k, kaijuPos.z);
          // (the arc: a run of flashes from the coil to the hide)
          for (let i = 1; i <= 7; i++) world.spawnHitPulse?.(new THREE.Vector3().lerpVectors(_vA, _vB, i / 7).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)), 0x9fe8ff);
          world.onShockStrike?.(this, SHOCK_SLOW_TIME);
          this._recoil = 1;
        }
      }
    } else if (this.cooldown <= 0 && dist < SHOCK_RANGE) {
      if (fireBlocked(this, world, kaijuPos)) { this.cooldown = 0.6; if (!this._blocked) this._side = -this._side; this._blocked = 2.5; }
      else { this._windup = 1.5; this._pulseT = 0; this.cooldown = 9 + this._unitId % 3; }
    }
    coil.scale.setScalar(charging ? 1 + (1.5 - this._windup) * 0.3 : 1);
    hurtSmoke(this, dt, world); kickUpDust(this, dt, world, 1.4, 4, 1.4);
    animateMilitary(this, dt);
  }

  die(world) {
    if (this.dead) return;
    super.die(world);
    world.onVariantKilled?.(this);
  }
}

/** The class that builds each kind of a wave plan (waveDirector.js WAVE_KINDS); the stock kinds are game.js's. */
export const VARIANT_CLASSES = Object.freeze({ jugg: Juggernaut, drone: Drone, barrage: MissileCarrier, emp: ShockTruck });
