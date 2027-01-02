import * as THREE from 'three';
import { buildingKey, readFalls, readBlows, MOST_FALLS, MOST_BLOWS } from './protocol.js';
import { rememberBuilding } from './buildings.js';
const AWAY = 4, // s of the match without a word: what fell meanwhile is put down without a show
  PUT_MS = 3, // ...and for so long a frame
  TOLD = 3; // s that a fall is told of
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
  const lookup = (key) =>
    buildings.get(key)?.[0] ||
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
  const pools = replica ? hooks.ambient?.() : null;
  const crowdHit = ctx.world.crowdHit;
  if (!replica && crowdHit)
    ctx.world.crowdHit = function (x, z, r2, ...args) {
      crowd.push({ id: ++crowdSerial, x, z, r2 });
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
        if (BLAST[kind] && now - t < 1) ctx.world.spawnExplosion?.(new THREE.Vector3(x, 0, z), BLAST[kind]);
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
    for (const t = performance.now(); down.size && performance.now() - t < PUT_MS; ) {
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
            root: pose(a.root),
            anim: a._currentAnim,
            time: a.mixer?.time || 0,
            phase: a.walkPhase || 0,
          }));
      return {
        destroyed,
        damaged,
        units,
        projectiles,
        crowd: [...crowd],
        falls: falls.filter((f) => f[2] > ctx.world.time - TOLD),
        blows: [...blows],
        traffic,
        time: ctx.world.time,
      };
    },
    update(dt) {
      putDown();
      for (const actor of ambient.values()) actor.mixer?.update(dt);
    },
    apply(state) {
      if (!state) return;
      for (const event of state.crowd || [])
        if (event.id > lastCrowd) {
          lastCrowd = event.id;
          crowdHit?.call(ctx.world, event.x, event.z, event.r2);
        }
      const activeAmbient = new Set();
      for (const [type, actors] of Object.entries(state.traffic || {}))
        for (const value of actors) {
          activeAmbient.add(value.id);
          let actor = ambient.get(value.id);
          if (!actor) {
            actor = pools?.[type]?.shift() || hooks.makeAmbient?.(type);
            if (!actor) continue;
            ambient.set(value.id, actor);
            actor._onlineAmbientType = type;
          }
          actor.root.visible = true;
          apply(actor.root, value.root);
          if (value.anim) actor._playAnim?.(value.anim);
          actor.mixer?.setTime(value.time);
          if (actor.legL) {
            actor.legL.rotation.x = Math.sin(value.phase) * 0.6;
            actor.legR.rotation.x = -Math.sin(value.phase) * 0.6;
          }
        }
      for (const [id, actor] of ambient)
        if (!activeAmbient.has(id)) {
          actor.root.visible = false;
          ambient.delete(id);
          pools?.[actor._onlineAmbientType]?.push(actor);
        }
      for (const values of Object.values(pools || {}))
        for (const actor of values) actor.root.visible = false;
      // (a host of an older version tells nothing of his falls: then it goes by how long ago he was heard)
      const how = state.falls && new Map(readFalls(state.falls).map((f) => [f[1], f])),
        away = how || !(state.time - heard < AWAY);
      heard = state.time;
      for (const key of state.destroyed || [])
        for (const b of buildings.get(key) || []) {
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
        apply(e.root, value.root);
        let i = 0;
        e.root.traverse((o) => {
          if (o !== e.root && value.nodes[i]) apply(o, value.nodes[i++]);
        });
      }
      for (const [key, e] of enemies)
        if (!live.has(key)) {
          ctx.world.spawnExplosion?.(e.root.position.clone(), e.type === 'boss' ? 2 : 1);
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
        apply(mesh, value.root);
      }
      for (const [key, mesh] of shots)
        if (!flying.has(key)) {
          mesh.removeFromParent();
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
      buildings.clear();
      down.clear();
      crowd.length = 0;
    },
  };
}
