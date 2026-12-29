// GRAB and THROW (Havoc): the kaiju picks up what is in reach in front of it - a tank or a gun
// battery (alive: it is out of the fight while held), a car, or a boulder torn out of a rubble
// heap - carries it in a raised hand, and throws it along the aim. The same button grabs and
// throws; SMASH throws too. In the air it is a flungWreck.js projectile: it damages the building
// or unit it hits and what stands round the impact.
//
// The pure part (pickGrabTarget, grabStep, throwVelocity) is tested in Node
// (tools/grab_throw_test.mjs); createGrabThrow is the scene side, wired by game.js.
import * as THREE from 'three';
import { ballisticVelocity, FLING_GRAVITY, FLING_SPECS } from './flungWreck.js';
import { carryArm, rightHand } from './kaijuActs.js';

export const GRAB = Object.freeze({
  reach: 30,      // u x kaiju scale, from the kaiju's centre to the thing's edge
  cone: 1.2,      // rad either side of facing (anything inside `near` counts whatever the angle)
  near: 13,       // u x scale
  stoop: 0.16,    // s for the hand to get down to it
  lift: 0.46,     // s from the button until it is held up
  windup: 0.16,   // s from the button to the release
  cooldown: 0.45, // s before the next grab
  speed: 84,      // u/s off the hand
  loft: 0.24,     // added to the aim's slope for an unaimed throw
});
/** Military units that can be picked up (a unit may also set .grabbable itself). */
export const GRAB_UNITS = Object.freeze({ tank: true, artillery: true });

/**
 * The best thing to grab: of list [{ x, z, r, prio }] those within reach of (ox, oz) and in the
 * cone round the facing (fx, fz), the one nearest, a higher prio counting as that many units
 * closer. Returns the entry or null.
 * at: a point on the ground the player looks at (first person), or null: what is nearer to it is preferred.
 */
export function pickGrabTarget(ox, oz, fx, fz, list, reach = GRAB.reach, near = GRAB.near, cone = GRAB.cone, at = null) {
  const cosMax = Math.cos(cone);
  let best = null, bestScore = Infinity;
  for (let i = 0; i < list.length; i++) {
    const c = list[i], dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz), edge = d - (c.r || 0);
    if (edge > reach) continue;
    if (edge > near && d > 1e-3 && (dx * fx + dz * fz) / d < cosMax) continue;
    const score = edge - (c.prio || 0) + (at ? Math.min(40, Math.hypot(c.x - at.x, c.z - at.z)) * 1.5 : 0);
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

/** The hand's state: 'empty' -> 'lift' -> 'hold' -> 'windup' -> 'cooldown' -> 'empty'. */
export function createGrabState() { return { phase: 'empty', t: 0, queued: false }; }
/**
 * Advance the hand by dt. input: { press (GRAB went down this frame), smash (SMASH is held),
 * target (something is in reach), lost (what was held is gone) }. Returns the event of this
 * step: 'grab' | 'held' | 'windup' | 'throw' | 'drop' | 'ready' | null.
 */
export function grabStep(s, dt, input) {
  s.t += dt;
  if (input.lost && s.phase !== 'empty' && s.phase !== 'cooldown') { s.phase = 'cooldown'; s.t = 0; s.queued = false; return 'drop'; }
  switch (s.phase) {
    case 'empty':
      if (input.press && input.target) { s.phase = 'lift'; s.t = 0; s.queued = false; return 'grab'; }
      return null;
    case 'lift':
      if (input.press) s.queued = true; // (pressed again on the way up: it is thrown as soon as it is in hand)
      if (s.t >= GRAB.lift) { s.phase = 'hold'; s.t = 0; return 'held'; }
      return null;
    case 'hold':
      if (input.press || input.smash || s.queued) { s.phase = 'windup'; s.t = 0; s.queued = false; return 'windup'; }
      return null;
    case 'windup':
      if (s.t >= GRAB.windup) { s.phase = 'cooldown'; s.t = 0; return 'throw'; }
      return null;
    default: // cooldown
      if (s.t >= GRAB.cooldown) { s.phase = 'empty'; s.t = 0; return 'ready'; }
      return null;
  }
}

/**
 * The velocity a thrown thing leaves the hand with. aim: the unit aim direction; target: null,
 * or the point { dx, dy, dz } (from the hand) of a unit the throw is helped onto.
 */
export function throwVelocity(aim, target, speed = GRAB.speed, out = {}) {
  if (target) {
    ballisticVelocity(target.dx, target.dy, target.dz, speed, FLING_GRAVITY, out);
    if (out.reach) return out;
  }
  const h = Math.hypot(aim.x, aim.z) || 1;
  const slope = Math.max(-0.25, Math.min(0.9, aim.y / h)) + GRAB.loft, n = Math.hypot(1, slope);
  out.vx = aim.x / h * speed / n; out.vz = aim.z / h * speed / n; out.vy = slope * speed / n; out.reach = false;
  return out;
}

// ---- the scene side ----
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _F = new THREE.Vector3(), _R = new THREE.Vector3(), _U = new THREE.Vector3(0, 1, 0), _hand = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _vel = {};

// A boulder: one lumpy rock geometry and material for every one ever pulled out of a heap
let _rockGeo = null, _rockMat = null;
function makeBoulder(radius) {
  if (!_rockGeo) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.74 + 0.42 * hash(+x.toFixed(3), +y.toFixed(3), +z.toFixed(3));
      p.setXYZ(i, x * k, y * k * 0.82, z * k);
    }
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) { // (one grey per face: broken concrete)
      const v = 0.36 + 0.3 * hash(i, 1.7, 3.1);
      for (let j = 0; j < 3; j++) { col[(i + j) * 3] = v; col[(i + j) * 3 + 1] = v * 0.97; col[(i + j) * 3 + 2] = v * 0.92; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.userData.shared = true; // (kept across restarts: the scene teardown skips it)
    _rockGeo = g;
    _rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true });
  }
  const m = new THREE.Mesh(_rockGeo, _rockMat);
  m.scale.setScalar(radius);
  m.castShadow = true; m.receiveShadow = true;
  m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  return m;
}

/**
 * deps:
 *   world, scene, flight (createFlight)
 *   kaiju()            the player's kaiju ({ root, glb, head }) or null
 *   yaw(), scale()     its facing and size
 *   aim(out)           the aim direction (a unit Vector3)
 *   cars()             the traffic ([{ root, dead }])
 *   heap(x, z, reach)  the rubble heap within reach ({ x, z, r }) or null
 *   rubble(radius)     a hunk of the level's rubble to hold (an Object3D centred on its origin), or null
 *   statue(x, z, reach)  the sculpture within reach that comes up whole (city.js nearestStatue), or null
 *   assist(origin, dir)  the unit a throw along dir is helped onto, or null
 *   act(name)          the kaiju's own part: 'grab' (it stoops) | 'throw' (it hurls: the hand comes over at GRAB.windup)
 *   wake(unit)         a unit asleep off screen is woken
 *   onEvent(name, item, info)   'grab' | 'throw' | 'drop' (sound, callouts, score)
 */
/** What a vehicle's size is worth when it lands: a motorcycle half a car, an articulated lorry three. */
export const heft = (metres = 4.5) => Math.min(3, Math.max(0.5, metres / 4.8));

export function createGrabThrow(deps) {
  const { world, scene, flight } = deps;
  const s = createGrabState();
  let item = null;          // { kind, root, actor, car, r, cy, half: from its middle to its underside }
  let target = null;        // what a press would grab now
  let scanT = 0, pose = 0;  // how much of the arm is ours, 0..1 (the rest is the clip's)
  const cands = [];
  const from = new THREE.Vector3(), turn = new THREE.Quaternion(), face = new THREE.Vector3(0, 1, 0);
  let skin = 0.75;          // from the middle of the hand to the skin of the palm

  function frame() { const y = deps.yaw(); _F.set(Math.sin(y), 0, Math.cos(y)); _R.set(-Math.cos(y), 0, Math.sin(y)); }
  /** Where the palm is, the arm posed by carryArm (up 0..1: from the thing on the street to held up; w: over the clip); face = the way the palm looks. */
  function handPoint(k, up, w, low) {
    const sc = deps.scale(), kp = k.root.position, y = k.root.rotation.y;
    if (k.glb && carryArm(k.glb, y, low, up, w, _hand)) {
      const h = rightHand(k.glb);
      face.copy(h.facing); skin = h.thick * k.root.scale.x / 18;
      return _hand;
    }
    // (a kaiju without the shared skeleton holds it in front)
    let headY = 22 * sc;
    if (k.head) { k.head.getWorldPosition(_a); headY = Math.max(8, _a.y - kp.y); }
    face.copy(_U);
    return _hand.set(kp.x + Math.sin(y) * 9 * sc - Math.cos(y) * 5 * sc, kp.y + headY * 0.8, kp.z + Math.cos(y) * 9 * sc + Math.sin(y) * 5 * sc);
  }

  function scan(k) {
    cands.length = 0;
    const kp = k.root.position, sc = deps.scale(), reach = GRAB.reach * sc;
    const small = sc < 0.5; // (a small kaiju lifts cars, people's statues and lumps of rubble; not a tank)
    if (!small) for (const e of world.enemies) {
      if (e.dead || !e.root || !(GRAB_UNITS[e.type] || e.grabbable) || e.type === 'boss') continue;
      const p = e.root.position;
      if (Math.abs(p.x - kp.x) > reach + 8 || Math.abs(p.z - kp.z) > reach + 8) continue;
      cands.push({ x: p.x, z: p.z, r: 4, prio: 14, kind: e.type, unit: e });
    }
    for (const c of deps.cars() || []) {
      if (c.dead || c._held || !c.root.parent) continue;
      const p = c.root.position;
      if (Math.abs(p.x - kp.x) > reach + 4 || Math.abs(p.z - kp.z) > reach + 4) continue;
      cands.push({ x: p.x, z: p.z, r: 1.5, prio: 0, kind: 'car', car: c, label: c.label });
    }
    frame();
    const h = deps.heap ? deps.heap(kp.x + _F.x * 8 * sc, kp.z + _F.z * 8 * sc, reach - 8 * sc) : null;
    if (h) cands.push({ x: h.x, z: h.z, r: h.r, prio: 6, kind: 'boulder', heap: h });
    // (a piece of a building, lying where it fell: the thing itself, before a boulder out of a heap)
    const pc = deps.piece ? deps.piece(kp.x + _F.x * 8 * sc, kp.z + _F.z * 8 * sc, reach - 8 * sc) : null;
    if (pc && !(small && pc.r > 1.6)) cands.push({ x: pc.x, z: pc.z, r: pc.r, prio: 9, kind: 'boulder', piece: pc });
    // (a sculpture, pulled up off its bed: the Bean itself)
    const st = deps.statue ? deps.statue(kp.x + _F.x * 8 * sc, kp.z + _F.z * 8 * sc, reach - 8 * sc) : null;
    if (st && !(small && st.h > 2.6)) cands.push({ x: st.x, z: st.z, r: st.r, prio: 12, kind: 'statue', statue: st, label: st.label });
    // (a parked one, lifted off its kerb, when nothing that moves is nearer)
    const pk = deps.parked ? deps.parked(kp.x + _F.x * 10 * sc, kp.z + _F.z * 10 * sc, reach - 10 * sc) : null;
    if (pk) cands.push({ x: pk.x, z: pk.z, r: pk.r, prio: -3, kind: 'car', parked: pk, label: pk.label });
    return pickGrabTarget(kp.x, kp.z, _F.x, _F.z, cands, reach, GRAB.near * sc, GRAB.cone, deps.focus?.() || null);
  }

  function take(t, k) {
    const kp = k.root.position;
    if (t.unit) {
      const e = t.unit, i = world.enemies.indexOf(e);
      if (e.dead || i < 0) return null;
      world.enemies.splice(i, 1);   // (out of the fight: it neither moves nor shoots, and the wave does not wait for it)
      deps.wake?.(e);
      e._held = true; e._stunT = 0;
      e._driveAction?.setEffectiveTimeScale(0);
      return { kind: e.type, root: e.root, actor: e, r: 2, cy: 0.7, half: 0.8 };
    }
    if (t.car) {
      if (t.car.dead) return null;
      t.car._held = true;
      return { kind: 'car', root: t.car.root, car: t.car, r: 0.9, cy: 0, half: 0.5, power: heft(t.car.metres) };
    }
    if (t.parked) {
      const m = t.parked.take();
      if (!m) return null;
      scene.add(m);
      return { kind: 'car', root: m, r: 0.9, cy: 0, half: 0.5, own: true, parked: true, power: heft(t.parked.len) };
    }
    if (t.statue) {
      const m = t.statue.take();
      if (!m) return null;
      scene.add(m);
      world.spawnDustBurst?.(m.position.clone().setY(0.4), 10, 7); world.spawnSparks?.(m.position.clone().setY(0.6), 8);
      return { kind: 'statue', root: m, r: Math.max(t.statue.r, t.statue.h / 2), cy: 0, half: t.statue.h / 2, own: true, mid: true, statue: t.statue, power: t.statue.power };
    }
    if (t.piece) {
      // The piece itself: what the hand moves is a handle, and the piece (city.js) goes where the handle goes
      const m = t.piece.take();
      if (!m) return null;
      scene.add(m);
      world.spawnDustBurst?.(m.position.clone().setY(0.5), 6, 5);
      const r = Math.min(3.6, Math.max(1.8, t.piece.r));
      return { kind: 'boulder', root: m, r, cy: 0, half: r * 0.6, own: true, piece: true };
    }
    // A boulder out of the heap: from the side of it nearest the kaiju
    const h = t.heap, dx = kp.x - h.x, dz = kp.z - h.z, d = Math.hypot(dx, dz) || 1, radius = (2.1 + Math.random() * 0.6) * (deps.scale() < 0.5 ? 0.35 : 1);
    const m = deps.rubble?.(radius) || makeBoulder(radius);
    const edge = Math.min(d, h.r * 0.7);
    m.position.set(h.x + dx / d * edge, 1, h.z + dz / d * edge);
    scene.add(m);
    world.spawnDustBurst?.(m.position.clone().setY(0.5), 7, 6);
    return { kind: 'boulder', root: m, r: radius, cy: 0, half: radius * 0.75, own: true };
  }

  /** Put what is held in the hand. on: how far it has come from where it lay (0..1). */
  function place(k, up, on) {
    const root = item.root, y = k.root.rotation.y;
    // (what the hand goes down to: the top of it)
    const low = up < 1 ? _c.set(from.x, from.y + (item.kind === 'boulder' || item.mid ? 0 : item.half) + item.half + skin, from.z) : null;
    const hp = handPoint(k, up, pose, low);
    // (first person: held up in the view, not in the body's hand behind it; it comes up with that hand, all through the lift)
    if (deps.handAt?.(hp, item.r) && up < 1) on = up * up * (3 - 2 * up);
    if (on <= 0) return;
    // lying against the palm: on it when it is held up, under it as it is taken
    _a.copy(hp).addScaledVector(face, item.half + skin);
    if (item.kind !== 'boulder' && !item.mid) _a.y -= item.half;
    if (on < 1) root.position.lerpVectors(from, _a, on); else root.position.copy(_a);
    if (item.kind !== 'boulder') { _q.setFromEuler(_e.set(-0.12, y + 0.5, 0.08)); if (on < 1) root.quaternion.slerpQuaternions(turn, _q, on); else root.quaternion.copy(_q); }
  }

  function release(k) {
    const it = item; item = null;
    if (!it) return;
    const root = it.root, p = root.position, sc = deps.scale();
    const aim = deps.aim(_d);
    _a.set(p.x, p.y + it.cy, p.z);
    const tgt = deps.assist ? deps.assist(_a, aim) : null;
    let tv = null;
    if (tgt && tgt.root) {
      const q = tgt.root.position;
      tv = { dx: q.x - _a.x, dy: q.y + (tgt.aimY || 2) - _a.y, dz: q.z - _a.z };
    }
    throwVelocity(aim, tv, GRAB.speed * (sc < 0.5 ? 0.55 : 1) * (0.94 + 0.12 * Math.min(1.2, sc)), _vel);
    _b.set(_vel.vz, 0, -_vel.vx);
    if (_b.lengthSq() < 1e-6) _b.set(1, 0, 0);
    const proj = flight.launch({
      kind: it.kind, root, actor: it.actor || null, vx: _vel.vx, vy: _vel.vy, vz: _vel.vz, cy: it.cy,
      spin: 5 + Math.random() * 4, roll: (Math.random() - 0.5) * 4, axis: _b.normalize().clone(), tag: 'throw', power: it.power || 1,
      onEnd: (pr) => finish(it, pr),
    });
    if (!proj) { finish(it, null); return; } // (the air is full: it breaks in the hand)
    deps.onEvent?.('throw', it, { aimed: !!(tv && _vel.reach) });
  }

  /** A thrown (or dropped) thing is done with: a unit dies to the player's credit, a car blows, a boulder goes. */
  function finish(it) {
    const root = it.root;
    if (it.actor) {
      const e = it.actor;
      e._held = false;
      if (root.parent) root.parent.remove(root); // (no burning hulk where it burst: die() only leaves one for a unit still in the scene)
      if (!e.dead) e.damage((e.hp || 0) + 1e4, world);
    } else if (it.car) {
      it.car._held = false;
      if (!it.car.dead) it.car.explode(world);
    } else if (root.parent) {
      if (it.statue) it.statue.down(root.position);
      if (it.parked) { world.spawnExplosion(root.position.clone(), 0.45); world.onCarDestroyed?.(); }
      root.parent.remove(root);
    }
  }

  const api = {
    state: s,
    /** What is in the hand ({ kind }), or null. */
    get held() { return item; },
    /** What a press would pick up now ({ kind }), or null. */
    get target() { return s.phase === 'empty' ? target : null; },
    /** How far the hand has come up with it, 0..1 (for the arms of the first person). */
    get lifted() { return s.phase === 'lift' ? Math.max(0, (s.t - GRAB.stoop) / (GRAB.lift - GRAB.stoop)) : 1; },
    get holding() { return s.phase === 'lift' || s.phase === 'hold' || s.phase === 'windup'; },
    /**
     * Once a frame, after the kaiju's mixer. input: { press, smash, active } (active false: the
     * mode, a cutscene or the result screen has the kaiju; nothing new is grabbed).
     */
    update(dt, input) {
      const k = deps.kaiju();
      if (!k) return;
      const active = input.active !== false;
      if (s.phase === 'empty') {
        scanT -= dt;
        if (scanT <= 0 || input.press) { scanT = 0.1; target = active ? scan(k) : null; }
      } else target = null;
      const lost = !!item && ((item.car && item.car.dead) || (item.actor && item.actor.dead) || !item.root.parent);
      const ev = grabStep(s, dt, { press: active && !!input.press, smash: active && !!input.smash, target: !!target, lost });
      if (ev === 'grab') {
        item = take(target, k);
        if (!item) { s.phase = 'empty'; target = null; }
        else { from.copy(item.root.position); turn.copy(item.root.quaternion); target = null; deps.act?.('grab'); deps.onEvent?.('grab', item); }
      } else if (ev === 'windup') {
        deps.act?.('throw');
      } else if (ev === 'throw') {
        if (item) { place(k, 1, 1); release(k); }
      } else if (ev === 'drop') {
        if (item) { const it = item; item = null; if (it.actor && !it.actor.dead && it.root.parent) finish(it); else if (it.statue && it.root.parent) finish(it); else if (it.own && it.root.parent) it.root.parent.remove(it.root); deps.onEvent?.('drop', it); }
      }
      // The arm is ours while something is in the hand; the throw is the clip's
      const lift = s.phase === 'lift';
      if (lift) pose = Math.max(pose, Math.min(1, s.t / (GRAB.stoop * 0.8)));
      else pose += ((s.phase === 'hold' ? 1 : 0) - pose) * (1 - Math.exp(-dt * (s.phase === 'windup' ? 30 : 16)));
      if (item) {
        // (it stays where it lies until the hand has it, then it comes up with the hand)
        const u = lift ? Math.max(0, (s.t - GRAB.stoop) / (GRAB.lift - GRAB.stoop)) : 1;
        place(k, u, lift ? Math.min(1, u / 0.3) : 1);
      } else if (pose > 0.02) handPoint(k, 1, pose, null);
      else pose = 0;
    },
    /** SMASH is pressed: true when the hand is full (the press throws; no punch). */
    busy() { return api.holding; },
    /** The run is over: the arm that held something up comes down into the clip's own (once a frame, after the mixer). */
    lower(dt) {
      const k = deps.kaiju();
      if (item || !k || !(pose > 0.02)) return;
      pose *= Math.exp(-dt * 9);
      handPoint(k, 1, pose, null);
    },
    /** A restart or a change of mode: the hand is empty (the scene is being torn down by the game). arm: the arm stays up, for lower(). */
    reset(arm = false) {
      if (item) { if (item.car) item.car._held = false; if (item.actor) item.actor._held = false; if (item.own && item.root.parent) item.root.parent.remove(item.root); }
      item = null; target = null; s.phase = 'empty'; s.t = 0; s.queued = false; if (!arm) pose = 0; scanT = 0;
    },
    specs: FLING_SPECS,
  };
  return api;
}
