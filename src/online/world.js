import * as THREE from 'three';
import { buildingKey } from './protocol.js';
import { rememberBuilding } from './buildings.js';
const AWAY = 4, // s of the match without a word: what fell meanwhile is put down without a show
  PUT_MS = 3; // ...and for so long a frame
const rounded = (v) => v.map((n) => Math.round(n * 1000) / 1000);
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
    down = [], // fell before this side could see it, and still stands here
    ambient = new Map();
  let heard = -Infinity; // the host's clock in the last state
  const pools = replica ? hooks.ambient?.() : null;
  const crowdHit = ctx.world.crowdHit;
  if (!replica && crowdHit)
    ctx.world.crowdHit = function (x, z, r2, ...args) {
      crowd.push({ id: ++crowdSerial, x, z, r2 });
      if (crowd.length > 256) crowd.shift();
      return crowdHit.call(this, x, z, r2, ...args);
    };
  const id = (o) => {
    if (!ids.has(o)) ids.set(o, ++serial);
    return ids.get(o);
  };
  const shotGeometry = new THREE.SphereGeometry(0.35, 6, 4),
    shotMaterial = new THREE.MeshBasicMaterial({ color: 0xffbb66 });
  /** What fell while this side was not there lies down, a few a frame. */
  const putDown = () => {
    for (const t = performance.now(); down.length && performance.now() - t < PUT_MS; ) {
      const b = down.shift();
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
      ctx.world.time = state.time;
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
      const away = !(state.time - heard < AWAY);
      heard = state.time;
      for (const key of state.destroyed || [])
        for (const b of buildings.get(key) || [])
          if (!b.destroyed && !down.includes(b)) { if (away) down.push(b); else hooks.collapse(b, 'env'); }
      putDown();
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
      down.length = 0;
      crowd.length = 0;
    },
  };
}
