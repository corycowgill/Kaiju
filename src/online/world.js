import * as THREE from 'three';
import { buildingKey, readFalls, readBlows, MOST_FALLS, MOST_BLOWS } from './protocol.js';
import { rememberBuilding } from './buildings.js';
const AWAY = 4, // s of the match without a word: what fell meanwhile is put down without a show
  PUT_MS = 3, // ...and for so long a frame
  TOLD = 3, // s that a fall, or a foot in the crowd, is told of
  LEAP = 40; // u: what is that far from where it was has not gone there
const BLAST = { shell: 1.5, bomb: 2 }; // (game.js: what goes up where one strikes)
const round = (n, k) => Math.round(n * k) / k;
const rounded = (v) => v.map((n) => Math.round(n * 1000) / 1000);
/** This side's clock runs after the host's, at half to twice its own pace, and never back: falls and holes are reckoned on it.
 *  (More than 2 s apart, the line was gone: it jumps.) */
export function runClock(now, host, dt) {
  if (now === null || Math.abs(host - now) > 2) return host;
  const pace = Math.max(0.5, Math.min(2, 1 + (host - now) * 2));
  return Math.max(now, Math.min(now + dt * pace, host + 0.25));
}
const pose = (o) => ({
  p: rounded(o.position.toArray()),
  q: o.quaternion.toArray().map((n) => Math.round(n * 100000) / 100000),
  s: o.scale.toArray().map((n) => Math.round(n * 1000000) / 1000000),
});
/** A car or a walker: there are three hundred of them. */
const spot = (o) => ({
  p: o.position.toArray().map((n) => round(n, 100)),
  q: o.quaternion.toArray().map((n) => round(n, 10000)),
  s: o.scale.toArray().map((n) => round(n, 10000)),
});
const apply = (o, v) => {
  o.position.fromArray(v.p);
  o.quaternion.fromArray(v.q);
  o.scale.fromArray(v.s);
};
export function createWorldSync(ctx, hooks, { replica = false } = {}) {
  const buildings = new Map();
  for (const b of ctx.world.buildings) {
    const key = buildingKey(b);
    if (!buildings.has(key)) buildings.set(key, []);
    buildings.get(key).push(b);
    if (replica) rememberBuilding(b);
  }
  // (a phone's city has other houses on many lots: where the host names one that is not here, it is the one whose walls stand round
  // that spot. Its walls and no wider: in Tokyo a phone leaves every fourth lot bare, and the house beside it still stands for the host)
  const instead = new Map(); // key: [the building] or []
  const standing = (key) => {
    const own = buildings.get(key) || instead.get(key);
    if (own || !replica || typeof key !== 'string') return own || [];
    const [x, z] = key.slice(key.lastIndexOf('@') + 1).split(',').map(Number);
    let best = null, near = Infinity;
    for (const b of ctx.world.buildings) {
      const dx = x - b.x, dz = z - b.z, d = dx * dx + dz * dz, { hw, hd, c, s } = b.obb || { hw: b.w / 2, hd: b.d / 2, c: 1, s: 0 };
      if (d < near && !b.isFence && Math.abs(c * dx - s * dz) <= hw && Math.abs(s * dx + c * dz) <= hd) { near = d; best = b; }
    }
    instead.set(key, best ? [best] : []);
    return instead.get(key);
  };
  const lookup = (key) =>
    standing(key)[0] ||
    (ctx.world.arena?.throwables?.items || []).find((b) => buildingKey(b) === key);
  const ids = new WeakMap(),
    enemies = new Map(),
    shots = new Map();
  let serial = 0,
    crowdSerial = 0,
    lastCrowd = 0;
  const crowd = [],
    falls = [],
    blows = [],
    down = new Set(), // fell before this side could see it, and still stands here
    ambient = new Map();
  let heard = -Infinity, // the host's clock in the last state
    told = 0,
    lastBlow = 0;
  // What the host moves is drawn on its way from one message to the next, not in the steps they come in
  const moving = new Map(); // object: { from: [x, y, z, and how it is turned], to }
  let share = 1, // of the way, 0..1
    span = 0.1, // s it takes
    lastGap = 0.1;
  const head = (o, to) => {
    const m = moving.get(o);
    if (!m || share < 0 || Math.hypot(to.p[0] - o.position.x, to.p[2] - o.position.z) > LEAP) {
      apply(o, to);
      moving.set(o, { from: [...to.p, ...to.q], to });
    } else {
      o.scale.fromArray(to.s);
      m.to = to;
    }
  };
  const setOut = () => {
    for (const [o, m] of moving) { o.position.toArray(m.from, 0); o.quaternion.toArray(m.from, 3); }
  };
  const glide = (dt) => {
    if (share >= 1) return;
    share = Math.min(1, Math.max(0, share) + dt / span);
    for (const [o, { from: a, to: { p, q } }] of moving) {
      o.position.set(a[0] + (p[0] - a[0]) * share, a[1] + (p[1] - a[1]) * share, a[2] + (p[2] - a[2]) * share);
      const s = a[3] * q[0] + a[4] * q[1] + a[5] * q[2] + a[6] * q[3] < 0 ? -1 : 1; // (the short way round)
      o.quaternion.set(a[3] + (q[0] * s - a[3]) * share, a[4] + (q[1] * s - a[4]) * share, a[5] + (q[2] * s - a[5]) * share, a[6] + (q[3] * s - a[6]) * share).normalize();
    }
  };
  const pools = replica ? hooks.ambient?.() : null;
  const crowdHit = ctx.world.crowdHit;
  if (!replica && crowdHit)
    ctx.world.crowdHit = function (x, z, r2, ...args) {
      crowd.push({ id: ++crowdSerial, x: round(x, 10), z: round(z, 10), r2: round(r2, 10), at: ctx.world.time });
      if (crowd.length > 256) crowd.shift();
      return crowdHit.call(this, x, z, r2, ...args);
    };
  const groundBlow = ctx.world.groundBlow;
  if (!replica) {
    ctx.world.onFall = (b, f) => {
      falls.push([++told, buildingKey(b), round(f ? f.t0 : ctx.world.time, 1000), f ? round(Math.atan2(f.az, f.ax), 1000) : 0, f ? (f.topple ? 1 : 0) : 2]);
      if (falls.length > MOST_FALLS) falls.shift();
    };
    if (groundBlow)
      ctx.world.groundBlow = (kind, x, z, k = 1) => {
        const hole = groundBlow(kind, x, z, k);
        if (hole) blows.push([++told, kind, round(x, 100), round(z, 100), round(k, 100), round(ctx.world.time, 100), hole.seed]);
        if (blows.length > MOST_BLOWS) blows.shift();
        return hole;
      };
  }
  /** b falls as the host's did; with nothing known of that, as it likes. */
  const fell = (b, f) => {
    const now = ctx.world.time;
    ctx.world.fallAs = f
      ? { ax: Math.cos(f[3]), az: Math.sin(f[3]), topple: f[4] === 1, gone: f[4] === 2, t0: Math.max(now - 0.5, Math.min(now + 0.5, f[2])) }
      : null;
    try { hooks.collapse(b, 'env'); } finally { ctx.world.fallAs = null; }
  };
  const struck = (list) => {
    // (they come from the host now: what this side's own bolts would dig lay a little beside them)
    if (ctx.world.groundBlow === groundBlow && groundBlow) ctx.world.groundBlow = () => null;
    for (const [no, kind, x, z, k, t, seed] of list)
      if (no > lastBlow) {
        lastBlow = no;
        const now = ctx.world.time;
        hooks.blow?.(kind, x, z, k, { t: Math.min(t, now), seed });
        if (Object.hasOwn(BLAST, kind) && now - t < 1) ctx.world.spawnExplosion?.(new THREE.Vector3(x, 0, z), BLAST[kind]);
      }
  };
  const id = (o) => {
    if (!ids.has(o)) ids.set(o, ++serial);
    return ids.get(o);
  };
  const shotGeometry = new THREE.SphereGeometry(0.35, 6, 4),
    shotMaterial = new THREE.MeshBasicMaterial({ color: 0xffbb66 });
  /** What fell while this side was not there lies down, a few a frame. */
  const putDown = () => {
    for (let t = performance.now(), n = 0; down.size && (!n++ || performance.now() - t < PUT_MS); ) {
      const [b] = down;
      down.delete(b);
      if (b.destroyed) continue;
      ctx.world.fallAs = { past: true };
      try { hooks.collapse(b, 'env'); } finally { ctx.world.fallAs = null; }
    }
  };
  return {
    lookup,
    capture() {
      const destroyed = [],
        damaged = [];
      for (const [key, items] of buildings) {
        const b = items[0];
        if (b.destroyed) destroyed.push(key);
        else if (b.hp < b.maxHp) damaged.push([key, b.hp]);
      }
      const units = ctx.world.enemies
        .filter((e) => !e.dead)
        .slice(0, 96)
        .map((e) => {
          const nodes = [];
          e.root.traverse((o) => {
            if (o !== e.root && nodes.length < 160) nodes.push(pose(o));
          });
          return { id: id(e), type: e.type, hp: e.hp, maxHp: e.maxHp, root: pose(e.root), nodes };
        });
      const projectiles = [...(ctx.world.shells || []), ...(hooks.artillery?.() || [])]
        .filter((s) => s.mesh)
        .slice(0, 128)
        .map((s) => ({ id: id(s), root: pose(s.mesh) }));
      const traffic = {};
      for (const [type, actors] of Object.entries(hooks.ambient?.() || {}))
        traffic[type] = actors
          .filter((a) => !a.dead)
          .slice(0, 150)
          .map((a) => ({
            id: id(a),
            root: spot(a.root),
            ...(type === 'cars' ? null : { anim: a._currentAnim, time: round(a.mixer?.time || 0, 100), phase: round(a.walkPhase || 0, 100) }),
          }));
      return {
        destroyed,
        damaged,
        units,
        projectiles,
        crowd: crowd.filter((c) => c.at > ctx.world.time - TOLD).map(({ at, ...c }) => c),
        falls: falls.filter((f) => f[2] > ctx.world.time - TOLD),
        blows: [...blows],
        traffic,
        time: ctx.world.time,
      };
    },
    update(dt) {
      putDown();
      glide(dt);
      for (const actor of ambient.values()) actor.mixer?.update(dt);
    },
    apply(state) {
      if (!state) return;
      const gap = Number.isFinite(state.time) ? state.time - heard : Infinity;
      heard = state.time;
      share = gap < 0.5 ? 0 : -1; // (-1: after a break everything is where it is)
      span = Math.max(0.05, Math.min(0.25, Math.max(gap, lastGap)));
      lastGap = gap < 0.5 ? gap : 0.1;
      setOut();
      for (const event of state.crowd || [])
        if (event.id > lastCrowd) {
          lastCrowd = event.id;
          crowdHit?.call(ctx.world, event.x, event.z, event.r2);
        }
      const activeAmbient = new Set(state.traffic ? [] : ambient.keys()); // (not told of: as they were)
      for (const [type, actors] of Object.entries(state.traffic || {}))
        for (const value of actors) {
          activeAmbient.add(value.id);
          let actor = ambient.get(value.id);
          if (!actor) {
            actor = pools?.[type]?.shift() || hooks.makeAmbient?.(type);
            if (!actor) continue;
            ambient.set(value.id, actor);
            actor._onlineAmbientType = type;
            moving.delete(actor.root); // (it was somebody else)
            actor.mixer?.setTime(value.time || 0); // (from here on he walks by himself: the host's stand still where the host does not look)
          }
          actor.root.visible = true;
          head(actor.root, value.root);
          if (value.anim) actor._playAnim?.(value.anim);
          if (actor.legL) {
            actor.legL.rotation.x = Math.sin(value.phase) * 0.6;
            actor.legR.rotation.x = -Math.sin(value.phase) * 0.6;
          }
        }
      for (const [id, actor] of ambient)
        if (!activeAmbient.has(id)) {
          actor.root.visible = false;
          moving.delete(actor.root);
          ambient.delete(id);
          pools?.[actor._onlineAmbientType]?.push(actor);
        }
      for (const values of Object.values(pools || {}))
        for (const actor of values) actor.root.visible = false;
      // (a host of an older version tells nothing of his falls: then it goes by how long ago he was heard)
      const how = state.falls && new Map(readFalls(state.falls).map((f) => [f[1], f])),
        away = how || !(gap < AWAY);
      for (const key of state.destroyed || [])
        for (const b of standing(key)) {
          if (b.destroyed || down.has(b)) continue;
          const f = how?.get(key);
          if (away && !f) down.add(b); else fell(b, f);
        }
      putDown();
      if (state.blows) struck(readBlows(state.blows));
      for (const [key, hp] of state.damaged || [])
        for (const b of buildings.get(key) || []) if (!b.destroyed) b.hp = hp;
      const live = new Set();
      for (const value of state.units || []) {
        live.add(value.id);
        let e = enemies.get(value.id);
        if (!e) {
          e = hooks.enemy(value.type, value.root.p[0], value.root.p[2]);
          if (!e) continue;
          enemies.set(value.id, e);
          ctx.scene.add(e.root);
        }
        e.hp = value.hp;
        e.maxHp = value.maxHp;
        head(e.root, value.root);
        let i = 0;
        e.root.traverse((o) => {
          if (o !== e.root && value.nodes[i]) head(o, value.nodes[i++]);
        });
      }
      for (const [key, e] of enemies)
        if (!live.has(key)) {
          ctx.world.spawnExplosion?.(e.root.position.clone(), e.type === 'boss' ? 2 : 1);
          e.root.traverse((o) => moving.delete(o));
          e.root.removeFromParent();
          if (hooks.disposeEnemy) hooks.disposeEnemy(e);
          else e.dispose?.();
          enemies.delete(key);
        }
      ctx.world.enemies.splice(0, ctx.world.enemies.length, ...enemies.values());
      const flying = new Set();
      for (const value of state.projectiles || []) {
        flying.add(value.id);
        let mesh = shots.get(value.id);
        if (!mesh) {
          mesh = new THREE.Mesh(shotGeometry, shotMaterial);
          ctx.scene.add(mesh);
          shots.set(value.id, mesh);
        }
        head(mesh, value.root);
      }
      for (const [key, mesh] of shots)
        if (!flying.has(key)) {
          mesh.removeFromParent();
          moving.delete(mesh);
          shots.delete(key);
        }
    },
    dispose() {
      if (!replica && crowdHit) ctx.world.crowdHit = crowdHit;
      if (!replica) ctx.world.onFall = null;
      if (groundBlow) ctx.world.groundBlow = groundBlow;
      for (const e of enemies.values()) {
        e.root.removeFromParent();
        if (hooks.disposeEnemy) hooks.disposeEnemy(e);
        else e.dispose?.();
      }
      for (const m of shots.values()) m.removeFromParent();
      shotGeometry.dispose();
      shotMaterial.dispose();
      enemies.clear();
      shots.clear();
      ambient.clear();
      moving.clear();
      buildings.clear();
      down.clear();
      crowd.length = 0;
    },
  };
}
