// The rigid-body world of a collapse: the pieces that come loose from a building (structure.js)
// fall, tip, slide, pile up and hit things here. It knows nothing of buildings: it is given
// static boxes (the ground, what still stands of a damaged building, the buildings round it)
// and bodies made of boxes, steps them, and reports what hit what and how hard.
//
// The engine is Rapier (WebAssembly, loaded on demand: 2 MB, off the critical path). Until it
// has loaded, or where it cannot (an old browser, a download that failed), bodies fall by a simple rule
// of their own: gravity, the ground, one bounce. The game looks the same either way up to
// what the pieces do to each other.
// Units: the game's (0.2 u a metre). Gravity is the game's too, GRAVITY: several times the
// real thing at this scale, as for every other falling thing in it; at true scale a tower's
// top takes nine seconds to reach the street.
export const GRAVITY = 26;
/** The share of it a building of height H (u) comes down with: a house at the full pace, a tower slower, as it is to the eye
 *  (57 u: half; 90 u: a third). A tower's top was in the street in two seconds, and looked like a model of one. */
export const fallScale = (H) => (H <= 15 ? 1 : Math.max(0.36, Math.pow(15 / H, 0.55)));

let RAPIER = null, _loading = null, _failed = false;
const AGAIN = [5, 20, 60]; // s: a file that was lost or refused is asked for again after so long, and then at the next START
const _engine = (n) => {
  if (!n) return import('@dimforge/rapier3d-compat');
  // (by another address: some browsers remember that one failed, and do not ask again)
  const at = import.meta.resolve('@dimforge/rapier3d-compat');
  return import(`${at}${at.includes('?') ? '&' : '?'}again=${n}`);
};
let _lost = 0;
/** Fetch and start the engine (once). Resolves true when it is there, false when it cannot be had now. */
export function loadChunkPhysics(again = 0) {
  if (RAPIER || _failed) return Promise.resolve(!!RAPIER);
  if (!_loading) {
    let came = false;
    _loading = _engine(_lost).then(async (m) => {
      came = true;
      const R = m.default && m.default.init ? m.default : m;
      await R.init();
      RAPIER = R;
      _rehearse();
      return true;
    }).catch((e) => {
      _loading = null; _lost++;
      if (came) _failed = true; // (here, and this browser cannot run it: for good)
      else if (AGAIN[again]) { const t = setTimeout(() => loadChunkPhysics(again + 1), AGAIN[again] * 1000); t.unref?.(); } // (unref: node's tests are not held up)
      console.info('[physics] rigid-body engine not available, pieces fall by the simple rule:', e && e.message ? e.message : e);
      return false;
    });
  }
  return _loading;
}
export function chunkPhysicsReady() { return !!RAPIER; }
/** A small fall in a world of its own, a little at a time: the browser compiles the engine's code as it is first used, and that
 *  was some 10 ms of the frame the first building broke in. */
function _rehearse() {
  let w = null, n = 0;
  const go = () => {
    try {
      if (!w) {
        w = _rapierWorld();
        w.addStatic('a', { x: 0, y: 0, z: 0, rot: 0.3 }, [[0, 2, 0, 3, 2, 3], [4, 1, 0, 1, 1, 3]], { st: true });
        for (let k = 0; k < 16; k++) w.addBody({ x: (k % 4) * 1.5 - 2, y: 6 + (k >> 2) * 3, z: (k & 1) - 0.5, boxes: k % 3 ? [[0, 0, 0, 0.8, 0.8, 0.8]] : [[0, 0, 0, 1, 0.5, 1], [0, 1, 0, 0.5, 0.5, 0.5]], vel: [0, -4, 0], spin: [1, 0.5, 0], light: k % 5 === 4 });
        const [a, b] = [w.addBody({ x: 8, y: 6, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] }), w.addBody({ x: 8, y: 8.2, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] })];
        w.link(a, b, 8, 7, 0, 0.5); w.hang(b, 8, 9, 0, 0.4);
      }
      for (const t0 = performance.now(); n < 120 && performance.now() - t0 < 3; n++) { w.pusher(Math.sin(n / 20) * 4, 1, 0, 2); w.step(_STEP, () => {}); }
      if (n < 120) setTimeout(go, 0); else { w.dispose(); w = null; }
    } catch (e) { /* (only a rehearsal) */ }
  };
  setTimeout(go, 0);
}

const _STEP = 1 / 60;
// Who meets whom (Rapier's interaction groups: membership << 16 | filter): the street and plain buildings, what
// stands of a building with a structure, the pieces. A piece knocked out of a wall is made inside the wall it came
// out of: for its first moments it does not meet standing structure, or it would wedge in its own socket.
const _G_PLAIN = 1, _G_STRUCT = 2, _G_BODY = 4, _G_LIGHT = 8, _G_ALL = 0xffff;
const _groups = (member, filter) => ((member << 16) | filter) >>> 0;

/** A world. opts.simple: never the engine (tests of the fallback). */
export function createChunkWorld(opts = {}) {
  return RAPIER && !opts.simple ? _rapierWorld() : _simpleWorld();
}

/** How b is turned as a sees it: a* b. */
const _between = (a, b) => [a.w * b.x - a.x * b.w - a.y * b.z + a.z * b.y, a.w * b.y + a.x * b.z - a.y * b.w - a.z * b.x, a.w * b.z - a.x * b.y + a.y * b.x - a.z * b.w, a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z];
// ------------------------------------------------------------------ Rapier
function _rapierWorld() {
  const R = RAPIER;
  const world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = _STEP;
  world.integrationParameters.numSolverIterations = 2; // (rubble: nobody checks the stacking)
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

  // A heap can only fall asleep all at once here, and one ragged piece wedged on another's corner keeps all of it
  // shivering. So a piece that has been slow long enough is set in place (frozen: what leans on it can come to rest
  // too), and let go again when something really hits it, the kaiju wades in, or what it lay on is taken away.
  const freeze = (b) => { b.frozen = true; b.rb.setBodyType(R.RigidBodyType.Fixed, false); b.sleeping = true; b.vx = b.vy = b.vz = 0; };
  const thaw = (b) => {
    b.slow = b.still = 0;
    if (b.thick) { b.thick = 0; b.rb.setLinearDamping(0.03); b.rb.setAngularDamping(0.25); }
    if (!b.frozen) return;
    b.frozen = false; b.sleeping = false; b.rb.setBodyType(R.RigidBodyType.Dynamic, true);
  };
  const thawNear = (x, y, z, r) => { for (const b of bodies) if (b.frozen && (b.x - x) ** 2 + (b.y - y) ** 2 + (b.z - z) ** 2 < (r + b.ext) ** 2) thaw(b); };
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
      statics.set(key, { body, colliders, tag, frame, reach: boxes.reduce((m, b) => Math.max(m, Math.hypot(Math.abs(b[0]) + b[3], Math.abs(b[2]) + b[5])), 0) });
    },
    removeStatic(key) {
      const s = statics.get(key);
      if (!s) return;
      for (const c of s.colliders) owner.delete(c.handle);
      world.removeRigidBody(s.body);
      statics.delete(key);
      for (const b of bodies) if (b.frozen && b.y > 1.5 && Math.hypot(b.x - s.frame.x, b.z - s.frame.z) < s.reach + b.ext) thaw(b); // (what lay on the street lies there still)
    },
    hasStatic(key) { return statics.has(key); },
    /** A body of boxes [cx, cy, cz, hx, hy, hz] (its own space, about its origin) at (x, y, z), turned by q.
     *  density: mass per unit of volume. */
    // (light: a small piece. It lands on the street, on what stands and on nothing else: most of the cost of a heap was
    // its hundred smallest pieces shouldering each other)
    // (apart: seconds before it meets the other pieces: one that has just broken off another starts inside it)
    // (gs: the share of gravity it falls with)
    addBody({ x, y, z, q = null, boxes, density = 1, vel = null, spin = null, tag = null, ghost = 0, apart = 0, light = false, gs = 1 }) {
      const desc = R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.03).setAngularDamping(0.25).setCanSleep(true);
      if (gs !== 1) desc.setGravityScale(gs);
      if (q) desc.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      if (vel) desc.setLinvel(vel[0], vel[1], vel[2]);
      if (spin) desc.setAngvel({ x: spin[0], y: spin[1], z: spin[2] });
      const rb = world.createRigidBody(desc);
      const body = { rb, tag, x, y, z, q: q ? q.slice() : [0, 0, 0, 1], vx: 0, vy: 0, vz: 0, pvx: 0, pvy: 0, pvz: 0, mass: 0, sleeping: false, colliders: [], still: 0, ghost };
      const full = light ? _G_ALL & ~_G_BODY : _G_ALL, grp = _groups(light ? _G_LIGHT : _G_BODY, full & ~(ghost > 0 ? _G_STRUCT : 0) & ~(apart > 0 ? _G_BODY : 0));
      ghost = Math.max(ghost, apart);
      // (one box for a small one, the box round it, a little in)
      if (light && boxes.length > 1) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const b of boxes) for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], b[e] - b[e + 3]); hi[e] = Math.max(hi[e], b[e] + b[e + 3]); }
        boxes = [[(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, (hi[0] - lo[0]) * 0.42, (hi[1] - lo[1]) * 0.42, (hi[2] - lo[2]) * 0.42]];
      }
      for (const b of boxes) {
        const c = world.createCollider(R.ColliderDesc.cuboid(b[3], b[4], b[5]).setTranslation(b[0], b[1], b[2]).setDensity(density).setFriction(0.85).setRestitution(0.02).setCollisionGroups(grp), rb);
        owner.set(c.handle, { body });
        body.colliders.push(c);
      }
      body.mass = rb.mass();
      body.grp = _groups(light ? _G_LIGHT : _G_BODY, full);
      body.ext = boxes.reduce((m, b) => Math.max(m, Math.hypot(Math.abs(b[0]) + b[3], Math.abs(b[1]) + b[4], Math.abs(b[2]) + b[5])), 0);
      // (a contact is reported once it pushes harder than the body's own weight a few times over: an impact, not a rest)
      const thr = Math.max(1e-3, body.mass * GRAVITY * gs * 2.5);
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
      for (const b of bodies) if (b.frozen && b.y > body.y - 0.3 && (b.x - body.x) ** 2 + (b.y - body.y) ** 2 + (b.z - body.z) ** 2 < (body.ext + b.ext) ** 2) thaw(b); // (what lay on it)
    },
    setVelocity(body, vx, vy, vz) { if (body.rb) { thaw(body); body.rb.setLinvel({ x: vx, y: vy, z: vz }, true); body.vx = vx; body.vy = vy; body.vz = vz; } },
    /** Full gravity from now on (addBody gs), and contacts reported as at full gravity: it is down. */
    settleDown(body) {
      body.rb.setGravityScale(1, false);
      const thr = Math.max(1e-3, body.mass * GRAVITY * 2.5);
      for (const c of body.colliders) c.setContactForceEventThreshold(thr);
    },
    /** The body hangs from the point (x, y, z) of the world, free to swing about it, for `seconds`: a piece of a
     *  steel frame held by what has not yet torn. */
    hang(body, x, y, z, seconds) {
      if (!body.rb) return;
      const rec = { j: world.createImpulseJoint(R.JointData.spherical({ x, y, z }, local(body.rb, x, y, z)), ground, body.rb, true), t: seconds };
      joints.add(rec); (body.joints || (body.joints = [])).push(rec);
    },
    /** Two bodies pinned to each other at (x, y, z) for `seconds`: they turn about it but do not part. */
    // (steel: what ties them resists being folded, and gives for good past about a right angle)
    link(a, b, x, y, z, seconds, steel = 0) {
      if (!a.rb || !b.rb) return;
      const rec = { a, b, steel, most: 1.25 + 0.5 * ((bodies.size * 0.618) % 1), q0: steel ? _between(a.rb.rotation(), b.rb.rotation()) : null, j: world.createImpulseJoint(R.JointData.spherical(local(a.rb, x, y, z), local(b.rb, x, y, z)), a.rb, b.rb, true), t: seconds };
      joints.add(rec); (a.joints || (a.joints = [])).push(rec); (b.joints || (b.joints = [])).push(rec);
    },
    /** Whatever holds the body lets go. */
    release(body) {
      if (body.joints && body.joints.some((r) => r.j && r.steel)) { for (const r of body.joints) r.t = Math.min(r.t, r.steel ? 1.4 : 0); return; }   // (steel does not let go at a knock)
      for (const rec of body.joints || []) { if (rec.j) { world.removeImpulseJoint(rec.j, true); rec.j = null; } joints.delete(rec); }
      if (body.joints) body.joints.length = 0;
    },
    linked(a, b) { return !!(a.joints && a.joints.some((r) => r.j && (r.a === b || r.b === b))); },
    held(body) { return !!(body.joints && body.joints.some((r) => r.j)); },
    wake(body) { if (body.rb) { thaw(body); body.rb.wakeUp(); } },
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
      if (Math.abs(x - pusher.x) + Math.abs(z - pusher.z) > 0.02) thawNear(x, y, z, r + 0.6);
      if ((x - pusher.x) ** 2 + (z - pusher.z) ** 2 > 36) pusher.rb.setTranslation({ x, y, z }, true);
      else pusher.rb.setNextKinematicTranslation({ x, y, z });
      pusher.x = x; pusher.y = y; pusher.z = z;
    },
    /** Step by dt (game time). onHit({ body, tag, other, energy, speed, x, y, z, box }): a body hit something hard:
     *  tag / box: the static it hit (tag 'ground': the street), other: the body it hit; energy: what the blow took out
     *  of its motion; (x, y, z): about where; (pvx, pvy, pvz): how it was going. */
    step(dt, onHit) {
      // (two steps at most: behind, the fall runs a little slow. Catching up made the next frame longer still, and so on down)
      acc = Math.min(acc + dt, _STEP * 2);
      while (acc >= _STEP - 1e-9) {
        acc -= _STEP;
        for (const b of bodies) {
          if (b.frozen) { b.pvx = b.pvy = b.pvz = 0; if (b.ghost > 0) b.ghost = Math.max(b.ghost, _STEP * 2); else continue; }
          const v = b.rb.linvel(); b.pvx = v.x; b.pvy = v.y; b.pvz = v.z;
          if (b.ghost > 0 && (b.ghost -= _STEP) <= 0) for (const c of b.colliders) c.setCollisionGroups(b.grp);
        }
        for (const rec of joints) if (rec.steel && rec.j && rec.a.rb && rec.b.rb && !rec.a.frozen && !rec.b.frozen) {
          const { a, b } = rec, wa = a.rb.angvel(), wb = b.rb.angvel(), Ia = a.mass * a.ext * a.ext, Ib = b.mass * b.ext * b.ext, s = Ia + Ib || 1, f = Math.min(0.5, rec.steel * _STEP);
          const mx = (wa.x * Ia + wb.x * Ib) / s, my = (wa.y * Ia + wb.y * Ib) / s, mz = (wa.z * Ia + wb.z * Ib) / s;
          a.rb.setAngvel({ x: wa.x + (mx - wa.x) * f, y: wa.y + (my - wa.y) * f, z: wa.z + (mz - wa.z) * f }, false); b.rb.setAngvel({ x: wb.x + (mx - wb.x) * f, y: wb.y + (my - wb.y) * f, z: wb.z + (mz - wb.z) * f }, false);
          const q = _between(a.rb.rotation(), b.rb.rotation()), o = rec.q0, d = Math.abs(q[0] * o[0] + q[1] * o[1] + q[2] * o[2] + q[3] * o[3]);
          if (2 * Math.acos(Math.min(1, d)) > rec.most) rec.t = 0;
        }
        for (const rec of joints) if ((rec.t -= _STEP) <= 0) { if (rec.j) world.removeImpulseJoint(rec.j, true); rec.j = null; joints.delete(rec); }
        world.step(queue);
        // (nothing leaves at more than this, whatever squeezed it out: a piece made inside something else is pushed clear, not
        // shot: a blow may speed it up to a throw and no more, and hardly upwards)
        for (const b of bodies) {
          if (b.frozen) continue;
          // (and one that has lain in a heap does not hop: two that overlap there ease apart. The kaiju's legs may still
          // kick it, and a throw sets its speed: pvy)
          b.age = (b.age || 0) + _STEP;
          if (Math.abs(b.pvy) < 1.5 && b.age > 1) b.lain = Math.min(1, (b.lain || 0) + _STEP * 2); else if (b.pvy < -6) b.lain = 0;
          const lain = b.lain >= 1, shoved = pusher && (b.x - pusher.x) ** 2 + (b.z - pusher.z) ** 2 < (pusher.r + b.ext + 1) ** 2;
          const v = b.rb.linvel(), s1 = Math.hypot(v.x, v.y, v.z), was = Math.hypot(b.pvx, b.pvy, b.pvz), most = Math.min(70, Math.max(lain && !shoved ? 5 : 22, was + 1));
          const up = Math.max(lain && !shoved ? 1.2 : 9, b.pvy);
          if (s1 > most || v.y > up) { const k = Math.min(1, most / s1); b.rb.setLinvel({ x: v.x * k, y: Math.min(up, v.y * k), z: v.z * k }, true); }
        }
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
          if (!body.rb || body.frozen) continue;
          const v = body.rb.linvel(), before = body.pvx ** 2 + body.pvy ** 2 + body.pvz ** 2, after = v.x ** 2 + v.y ** 2 + v.z ** 2;
          const energy = 0.5 * body.mass * Math.max(0, before - after);
          if (!(energy > 0)) continue;
          if (h.it.body?.frozen && h.it.body.rb && energy > h.it.body.mass * 4) thaw(h.it.body);
          const mc = world.getCollider(h.mine), oc = world.getCollider(h.its);
          let x = 0, y = 0, z = 0;
          if (mc) { const t = mc.translation(); x = t.x; y = t.y; z = t.z; }
          if (h.it.ground) y = 0;
          else if (oc && h.it.key != null) { const t = oc.translation(); x = (x + t.x) / 2; y = (y + t.y) / 2; z = (z + t.z) / 2; }
          onHit({ body, tag: h.it.tag ?? null, key: h.it.key ?? null, box: h.it.box ?? -1, other: h.it.body || null, energy, speed: Math.sqrt(before), x, y, z, pvx: body.pvx, pvy: body.pvy, pvz: body.pvz });
        }
      }
      for (const b of bodies) {
        if (!b.rb || b.frozen) continue;
        const t = b.rb.translation(), r = b.rb.rotation(), v = b.rb.linvel();
        b.x = t.x; b.y = t.y; b.z = t.z; b.q[0] = r.x; b.q[1] = r.y; b.q[2] = r.z; b.q[3] = r.w;
        b.vx = v.x; b.vy = v.y; b.vz = v.z;
        b.sleeping = b.rb.isSleeping();
        // (a piece in a heap is kept awake by its neighbours' last shivers, and they by it: one that has barely moved for
        // a second is put to sleep. Anything that really hits it wakes it. Ragged pieces wedge on each other's corners
        // and would shiver there for good: the longer one has been slow, the thicker the air it moves in and the
        // less it takes to call it still. One that starts to fall again is free of all that at once)
        if (!b.sleeping) {
          const w = b.rb.angvel(), v2 = v.x * v.x + v.y * v.y + v.z * v.z, w2 = w.x * w.x + w.y * w.y + w.z * w.z, pinned = b.joints && b.joints.some((r) => r.j);
          // (one that gets nowhere for all its speed, wedged and pushed out again at every step, is as good as still: slabs shook on
          // the heap for half a minute)
          if ((b.seenT = (b.seenT || 0) + dt) >= 0.5) { const d2 = b.sx === undefined ? 1e9 : (b.x - b.sx) ** 2 + (b.y - b.sy) ** 2 + (b.z - b.sz) ** 2; b.stuck = d2 < 1 ? (b.stuck || 0) + b.seenT : 0; b.sx = b.x; b.sy = b.y; b.sz = b.z; b.seenT = 0; }
          // (a jolt sets it back a little, not to the start)
          b.slow = !pinned && b.stuck > 0.9 ? (b.slow || 0) + dt : pinned || v2 > 64 || v.y < -5 ? 0 : v2 < 9 && v.y > -2.5 ? (b.slow || 0) + dt : Math.max(0, (b.slow || 0) - dt * 3);
          const tired = Math.min(1, Math.max(0, (b.slow - 1) / 3)), thick = Math.round(tired * 8);
          if (thick !== (b.thick || 0)) { b.thick = thick; b.rb.setLinearDamping(0.03 + thick * 0.6); b.rb.setAngularDamping(0.25 + thick * 0.8); }
          if (b.slow > 2.4 && (v2 < 2.5 || b.stuck > 2) && !(b.ghost > 0)) { freeze(b); continue; }
          if (v2 < 0.5 + tired * 1.5 && w2 < 0.5 + tired * 3 && !pinned) { if ((b.still += dt) > 1 - tired * 0.5) { b.rb.sleep(); b.sleeping = true; b.still = 0; } } else b.still = 0;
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
    addStatic() {}, removeStatic() {}, hasStatic() { return false; }, pusher() {}, wake() {}, hang() {}, link() {}, release() {}, held() { return false; }, settleDown(b) { b.gs = 1; },
    addBody({ x, y, z, q = null, boxes, density = 1, vel = null, spin = null, tag = null, ghost = 0, gs = 1 }) {
      let lo = Infinity, vol = 0, ext = 0;
      for (const b of boxes) { lo = Math.min(lo, b[1] - b[4]); vol += 8 * b[3] * b[4] * b[5]; ext = Math.max(ext, Math.abs(b[0]) + b[3], Math.abs(b[2]) + b[5]); }
      const body = { rb: null, tag, x, y, z, q: q ? q.slice() : [0, 0, 0, 1], vx: vel ? vel[0] : 0, vy: vel ? vel[1] : 0, vz: vel ? vel[2] : 0, pvx: 0, pvy: 0, pvz: 0,
        wx: spin ? spin[0] : 0, wy: spin ? spin[1] : 0, wz: spin ? spin[2] : 0, mass: vol * density, gs, sleeping: false, colliders: [], still: 0,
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
        b.vy -= GRAVITY * b.gs * dt;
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
          if (onHit && speed > 2) onHit({ body: b, tag: 'ground', key: null, box: -1, other: null, energy: 0.5 * b.mass * Math.max(0, speed * speed - after), speed, x: b.x, y: 0, z: b.z, pvx: b.pvx, pvy: b.pvy, pvz: b.pvz });
        }
      }
    },
    dispose() { bodies.clear(); },
  };
  return api;
}
