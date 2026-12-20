// The rigid-body world of a collapse: the pieces that come loose from a building (structure.js)
// fall, tip, slide, pile up and hit things here. It knows nothing of buildings: it is given
// static boxes (the ground, what still stands of a damaged building, the buildings round it)
// and bodies made of boxes, steps them, and reports what hit what and how hard.
//
// The engine is Rapier (WebAssembly, loaded on demand: 2 MB, off the critical path). Until it
// has loaded, or where it cannot (an old browser, a blocked CDN), bodies fall by a simple rule
// of their own: gravity, the ground, one bounce. The game looks the same either way up to
// what the pieces do to each other.
// Units: the game's (0.2 u a metre). Gravity is the game's too, GRAVITY: several times the
// real thing at this scale, as for every other falling thing in it; at true scale a tower's
// top takes nine seconds to reach the street.
export const GRAVITY = 26;

let RAPIER = null, _loading = null, _failed = false;
/** Fetch and start the engine (once). Resolves true when it is there, false when it cannot be had. */
export function loadChunkPhysics() {
  if (RAPIER || _failed) return Promise.resolve(!!RAPIER);
  if (!_loading) {
    _loading = import('@dimforge/rapier3d-compat').then(async (m) => {
      const R = m.default && m.default.init ? m.default : m;
      await R.init();
      RAPIER = R;
      return true;
    }).catch((e) => {
      _failed = true;
      console.info('[physics] rigid-body engine not available, pieces fall by the simple rule:', e && e.message ? e.message : e);
      return false;
    });
  }
  return _loading;
}
export function chunkPhysicsReady() { return !!RAPIER; }

const _STEP = 1 / 60;
// Who meets whom (Rapier's interaction groups: membership << 16 | filter): the street and plain buildings, what
// stands of a building with a structure, the pieces. A piece knocked out of a wall is made inside the wall it came
// out of: for its first moments it does not meet standing structure, or it would wedge in its own socket.
const _G_PLAIN = 1, _G_STRUCT = 2, _G_BODY = 4, _G_ALL = 0xffff;
const _groups = (member, filter) => ((member << 16) | filter) >>> 0;

/** A world. opts.simple: never the engine (tests of the fallback). */
export function createChunkWorld(opts = {}) {
  return RAPIER && !opts.simple ? _rapierWorld() : _simpleWorld();
}

// ------------------------------------------------------------------ Rapier
function _rapierWorld() {
  const R = RAPIER;
  const world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = _STEP;
  const queue = new R.EventQueue(true);
  const ground = world.createRigidBody(R.RigidBodyDesc.fixed());
  const groundC = world.createCollider(R.ColliderDesc.cuboid(6000, 20, 6000).setTranslation(0, -20, 0).setFriction(0.95).setRestitution(0), ground);
  const owner = new Map();     // collider handle -> { body } | { key, tag, box }
  owner.set(groundC.handle, { ground: true, tag: 'ground' });
  const statics = new Map();   // key -> { body, colliders, tag }
  const bodies = new Set();
  let pusher = null, acc = 0;
  const _hits = new Map();
  const joints = new Set();   // { j, t }: a pin that lets go after t more seconds
  // (a point of the world in a body's own space)
  const local = (rb, x, y, z) => {
    const t = rb.translation(), q = rb.rotation(), px = x - t.x, py = y - t.y, pz = z - t.z;
    // (turned back by the body's turn: v' = q* v q)
    const ix = -q.x, iy = -q.y, iz = -q.z, iw = q.w;
    const tx = 2 * (iy * pz - iz * py), ty = 2 * (iz * px - ix * pz), tz = 2 * (ix * py - iy * px);
    return { x: px + iw * tx + (iy * tz - iz * ty), y: py + iw * ty + (iz * tx - ix * tz), z: pz + iw * tz + (ix * ty - iy * tx) };
  };

  const api = {
    engine: 'rapier',
    get count() { return bodies.size; },
    /** Static boxes under a key (again: they replace the last). frame { x, y, z, rot }: where the boxes' own
     *  space sits (rot about y, as three's rotation.y); boxes [cx, cy, cz, hx, hy, hz]. */
    addStatic(key, frame, boxes, tag) {
      api.removeStatic(key);
      if (!boxes.length) return;
      const h = (frame.rot || 0) / 2;
      const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(frame.x, frame.y || 0, frame.z).setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) }));
      const colliders = [];
      boxes.forEach((b, k) => {
        const c = world.createCollider(R.ColliderDesc.cuboid(b[3], b[4], b[5]).setTranslation(b[0], b[1], b[2]).setFriction(0.9).setRestitution(0)
          .setCollisionGroups(_groups(tag && tag.st ? _G_STRUCT : _G_PLAIN, _G_ALL)), body);
        owner.set(c.handle, { key, tag, box: k, b });
        colliders.push(c);
      });
      statics.set(key, { body, colliders, tag, frame });
    },
    removeStatic(key) {
      const s = statics.get(key);
      if (!s) return;
      for (const c of s.colliders) owner.delete(c.handle);
      world.removeRigidBody(s.body);
      statics.delete(key);
    },
    hasStatic(key) { return statics.has(key); },
    /** A body of boxes [cx, cy, cz, hx, hy, hz] (its own space, about its origin) at (x, y, z), turned by q.
     *  density: mass per unit of volume. */
    addBody({ x, y, z, q = null, boxes, density = 1, vel = null, spin = null, tag = null, ghost = 0 }) {
      const desc = R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.03).setAngularDamping(0.25).setCanSleep(true);
      if (q) desc.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      if (vel) desc.setLinvel(vel[0], vel[1], vel[2]);
      if (spin) desc.setAngvel({ x: spin[0], y: spin[1], z: spin[2] });
      const rb = world.createRigidBody(desc);
      const body = { rb, tag, x, y, z, q: q ? q.slice() : [0, 0, 0, 1], vx: 0, vy: 0, vz: 0, pvx: 0, pvy: 0, pvz: 0, mass: 0, sleeping: false, colliders: [], still: 0, ghost };
      const grp = _groups(_G_BODY, ghost > 0 ? _G_ALL & ~_G_STRUCT : _G_ALL);
      for (const b of boxes) {
        const c = world.createCollider(R.ColliderDesc.cuboid(b[3], b[4], b[5]).setTranslation(b[0], b[1], b[2]).setDensity(density).setFriction(0.85).setRestitution(0.02).setCollisionGroups(grp), rb);
        owner.set(c.handle, { body });
        body.colliders.push(c);
      }
      body.mass = rb.mass();
      // (a contact is reported once it pushes harder than the body's own weight a few times over: an impact, not a rest)
      const thr = Math.max(1e-3, body.mass * GRAVITY * 2.5);
      for (const c of body.colliders) { c.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS); c.setContactForceEventThreshold(thr); }
      bodies.add(body);
      return body;
    },
    removeBody(body) {
      if (!bodies.delete(body)) return;
      for (const c of body.colliders) owner.delete(c.handle);
      // (its pins go with it: the engine takes a body's joints away with the body)
      for (const rec of body.joints || []) { rec.j = null; joints.delete(rec); }
      world.removeRigidBody(body.rb);
      body.rb = null;
    },
    setVelocity(body, vx, vy, vz) { if (body.rb) { body.rb.setLinvel({ x: vx, y: vy, z: vz }, true); body.vx = vx; body.vy = vy; body.vz = vz; } },
    /** The body hangs from the point (x, y, z) of the world, free to swing about it, for `seconds`: a piece of a
     *  steel frame held by what has not yet torn. */
    hang(body, x, y, z, seconds) {
      if (!body.rb) return;
      const rec = { j: world.createImpulseJoint(R.JointData.spherical({ x, y, z }, local(body.rb, x, y, z)), ground, body.rb, true), t: seconds };
      joints.add(rec); (body.joints || (body.joints = [])).push(rec);
    },
    /** Two bodies pinned to each other at (x, y, z) for `seconds`: they turn about it but do not part. */
    link(a, b, x, y, z, seconds) {
      if (!a.rb || !b.rb) return;
      const rec = { j: world.createImpulseJoint(R.JointData.spherical(local(a.rb, x, y, z), local(b.rb, x, y, z)), a.rb, b.rb, true), t: seconds };
      joints.add(rec); (a.joints || (a.joints = [])).push(rec); (b.joints || (b.joints = [])).push(rec);
    },
    /** Whatever holds the body lets go. */
    release(body) {
      for (const rec of body.joints || []) { if (rec.j) { world.removeImpulseJoint(rec.j, true); rec.j = null; } joints.delete(rec); }
      if (body.joints) body.joints.length = 0;
    },
    held(body) { return !!(body.joints && body.joints.some((r) => r.j)); },
    wake(body) { if (body.rb) body.rb.wakeUp(); },
    /** Something that shoves the pieces about without being moved by them (the kaiju): a ball at (x, y, z). */
    pusher(x, y, z, r) {
      if (!(r > 0)) { if (pusher) { owner.delete(pusher.c.handle); world.removeRigidBody(pusher.rb); pusher = null; } return; }
      if (!pusher || Math.abs(pusher.r - r) > 0.01) {
        if (pusher) { owner.delete(pusher.c.handle); world.removeRigidBody(pusher.rb); }
        const rb = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
        const c = world.createCollider(R.ColliderDesc.ball(r).setFriction(0.6), rb);
        owner.set(c.handle, { tag: 'pusher' });
        pusher = { rb, c, r, x, y, z };
      }
      // (a step: it shoves what is in its way. A jump, a respawn: it is simply there, and shoves nothing across the map)
      if ((x - pusher.x) ** 2 + (z - pusher.z) ** 2 > 36) pusher.rb.setTranslation({ x, y, z }, true);
      else pusher.rb.setNextKinematicTranslation({ x, y, z });
      pusher.x = x; pusher.y = y; pusher.z = z;
    },
    /** Step by dt (game time). onHit({ body, tag, other, energy, speed, x, y, z, box }): a body hit something hard:
     *  tag / box: the static it hit (tag 'ground': the street), other: the body it hit; energy: what the blow took out
     *  of its motion; (x, y, z): about where. */
    step(dt, onHit) {
      acc = Math.min(acc + dt, _STEP * 5);
      while (acc >= _STEP - 1e-9) {
        acc -= _STEP;
        for (const b of bodies) {
          const v = b.rb.linvel(); b.pvx = v.x; b.pvy = v.y; b.pvz = v.z;
          if (b.ghost > 0 && (b.ghost -= _STEP) <= 0) for (const c of b.colliders) c.setCollisionGroups(_groups(_G_BODY, _G_ALL));
        }
        for (const rec of joints) if ((rec.t -= _STEP) <= 0) { if (rec.j) world.removeImpulseJoint(rec.j, true); rec.j = null; joints.delete(rec); }
        world.step(queue);
        // (nothing leaves at more than this, whatever squeezed it out: a piece made inside something else is pushed clear, not shot)
        for (const b of bodies) { const v = b.rb.linvel(), s2 = v.x * v.x + v.y * v.y + v.z * v.z; if (s2 > 4900) { const k = 70 / Math.sqrt(s2); b.rb.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); } }
        _hits.clear();
        queue.drainContactForceEvents((e) => {
          const a = owner.get(e.collider1()), c = owner.get(e.collider2());
          if (!a || !c) return;
          const f = e.totalForceMagnitude();
          for (const [me, it, mine, its] of [[a, c, e.collider1(), e.collider2()], [c, a, e.collider2(), e.collider1()]]) {
            if (!me.body) continue;
            const was = _hits.get(me.body);
            // (of the contacts of one step, the one with something that can be hurt, then the hardest)
            const rank = (it.key != null ? 2 : it.body ? 1 : 0) * 1e12 + f;
            if (!was || rank > was.rank) _hits.set(me.body, { rank, it, mine, its });
          }
        });
        if (onHit) for (const [body, h] of _hits) {
          if (!body.rb) continue;
          const v = body.rb.linvel(), before = body.pvx ** 2 + body.pvy ** 2 + body.pvz ** 2, after = v.x ** 2 + v.y ** 2 + v.z ** 2;
          const energy = 0.5 * body.mass * Math.max(0, before - after);
          if (!(energy > 0)) continue;
          const mc = world.getCollider(h.mine), oc = world.getCollider(h.its);
          let x = 0, y = 0, z = 0;
          if (mc) { const t = mc.translation(); x = t.x; y = t.y; z = t.z; }
          if (h.it.ground) y = 0;
          else if (oc && h.it.key != null) { const t = oc.translation(); x = (x + t.x) / 2; y = (y + t.y) / 2; z = (z + t.z) / 2; }
          onHit({ body, tag: h.it.tag ?? null, key: h.it.key ?? null, box: h.it.box ?? -1, other: h.it.body || null, energy, speed: Math.sqrt(before), x, y, z });
        }
      }
      for (const b of bodies) {
        if (!b.rb) continue;
        const t = b.rb.translation(), r = b.rb.rotation(), v = b.rb.linvel();
        b.x = t.x; b.y = t.y; b.z = t.z; b.q[0] = r.x; b.q[1] = r.y; b.q[2] = r.z; b.q[3] = r.w;
        b.vx = v.x; b.vy = v.y; b.vz = v.z;
        b.sleeping = b.rb.isSleeping();
        // (a piece in a heap is kept awake by its neighbours' last shivers, and they by it: one that has barely moved for
        // a second is put to sleep. Anything that really hits it wakes it.)
        if (!b.sleeping) {
          const w = b.rb.angvel();
          if (v.x * v.x + v.y * v.y + v.z * v.z < 0.5 && w.x * w.x + w.y * w.y + w.z * w.z < 0.5 && !(b.joints && b.joints.some((r) => r.j))) { if ((b.still += dt) > 1) { b.rb.sleep(); b.sleeping = true; b.still = 0; } } else b.still = 0;
        }
      }
    },
    dispose() {
      bodies.clear(); statics.clear(); owner.clear(); joints.clear();
      queue.free(); world.free();
    },
  };
  return api;
}

// ------------------------------------------------------------------ the simple rule
// Gravity, the street, a bounce: each body a box about its centre. Nothing but the ground is hit.
function _simpleWorld() {
  const bodies = new Set();
  const api = {
    engine: 'simple',
    get count() { return bodies.size; },
    addStatic() {}, removeStatic() {}, hasStatic() { return false; }, pusher() {}, wake() {}, hang() {}, link() {}, release() {}, held() { return false; },
    addBody({ x, y, z, q = null, boxes, density = 1, vel = null, spin = null, tag = null, ghost = 0 }) {
      let lo = Infinity, vol = 0, ext = 0;
      for (const b of boxes) { lo = Math.min(lo, b[1] - b[4]); vol += 8 * b[3] * b[4] * b[5]; ext = Math.max(ext, Math.abs(b[0]) + b[3], Math.abs(b[2]) + b[5]); }
      const body = { rb: null, tag, x, y, z, q: q ? q.slice() : [0, 0, 0, 1], vx: vel ? vel[0] : 0, vy: vel ? vel[1] : 0, vz: vel ? vel[2] : 0, pvx: 0, pvy: 0, pvz: 0,
        wx: spin ? spin[0] : 0, wy: spin ? spin[1] : 0, wz: spin ? spin[2] : 0, mass: vol * density, sleeping: false, colliders: [], still: 0,
        rest: Math.max(0.3, Math.min(-lo, ext)), hits: 0, live: true };
      bodies.add(body);
      return body;
    },
    removeBody(body) { bodies.delete(body); body.live = false; },
    setVelocity(body, vx, vy, vz) { body.vx = vx; body.vy = vy; body.vz = vz; if (vy < -0.5) { body.sleeping = false; body.hits = Math.min(body.hits, 1); } },
    step(dt, onHit) {
      dt = Math.min(dt, 0.05);
      if (!(dt > 0)) return;
      for (const b of bodies) {
        if (b.sleeping) continue;
        b.vy -= GRAVITY * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const w = Math.hypot(b.wx, b.wy, b.wz);
        if (w > 1e-4) {
          const h = w * dt / 2, s = Math.sin(h) / w, qx = b.wx * s, qy = b.wy * s, qz = b.wz * s, qw = Math.cos(h), [x, y, z, ww] = b.q;
          b.q[0] = qw * x + qx * ww + qy * z - qz * y; b.q[1] = qw * y - qx * z + qy * ww + qz * x; b.q[2] = qw * z + qx * y - qy * x + qz * ww; b.q[3] = qw * ww - qx * x - qy * y - qz * z;
        }
        if (b.y < b.rest) {
          const speed = Math.hypot(b.vx, b.vy, b.vz), vy = b.vy;
          b.pvx = b.vx; b.pvy = b.vy; b.pvz = b.vz;
          b.y = b.rest; b.hits++;
          if (b.hits >= 2 || vy > -2) { b.vx = b.vy = b.vz = 0; b.wx = b.wy = b.wz = 0; b.sleeping = true; }
          else { b.vx *= 0.35; b.vz *= 0.35; b.vy = -vy * 0.2; b.wx *= 0.3; b.wy *= 0.3; b.wz *= 0.3; }
          const after = b.vx ** 2 + b.vy ** 2 + b.vz ** 2;
          if (onHit && speed > 2) onHit({ body: b, tag: 'ground', key: null, box: -1, other: null, energy: 0.5 * b.mass * Math.max(0, speed * speed - after), speed, x: b.x, y: 0, z: b.z });
        }
      }
    },
    dispose() { bodies.clear(); },
  };
  return api;
}
