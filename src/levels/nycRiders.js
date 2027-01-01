// Who rides in New York: cyclists round Central Park's drives (no car has driven there since 2018) and up and down the greenway along the
// Hudson. The bicycle and its rider are the fleet's courier without his box (fleet.js: one of the festival's people, sitting). Each keeps
// to the middle of its lane, takes a way on at every fork, turns from the monster and lies where it is knocked down. Desktop only.
import * as THREE from 'three';
import { groundY } from '../groundStand.js';
import { PERSON_H } from '../scale.js';
import { cyclist } from '../fleet.js';
import { rnd, fewSeen } from './nycKit.js';

const UP = new THREE.Vector3(0, 1, 0);

/** The park's drives as lines [[x, z], ..] (nyc_parks.json: [width, points in hundredths]). */
export const drivesOf = (L) => (L.park?.drives || []).filter(([w]) => w >= 1.5).map(([w, p]) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i] / 100, p[i + 1] / 100]); return { w, p: o }; });

export function buildRiders(c) {
  if (c.lite) return null; const { scene, animators, world: W, L } = c;
  const groups = [{ name: 'riders in the park', n: 22, ways: drivesOf(L) }, { name: 'riders on the greenway', n: 14, ways: [{ w: 0.9, p: (L.streets?.greenway || []).map(([x, z]) => [x, z]) }] }].filter((g) => g.ways.length && g.ways[0].p.length > 1);
  for (const g of groups) {
    g.ways = g.ways.map(({ w, p }) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { w, p, s, l: s[s.length - 1], on: [[], []] }; }).filter((e) => e.l > 1);
    g.ways.forEach((a, i) => [0, 1].forEach((e) => { const q = e ? a.p[a.p.length - 1] : a.p[0]; g.ways.forEach((b, j) => { if (j !== i) [0, 1].forEach((f) => { const r = f ? b.p[b.p.length - 1] : b.p[0]; if (Math.hypot(r[0] - q[0], r[1] - q[1]) < 0.6) a.on[e].push([j, f]); }); }); }));
    const all = g.ways.reduce((t, e) => t + e.l, 0); g.list = [];
    for (let i = 0; i < g.n; i++) { let r = (i + rnd(i * 5 + g.n) * 0.8) / g.n * all, j = 0; while (j < g.ways.length - 1 && r > g.ways[j].l) r -= g.ways[j++].l; g.list.push({ e: j, s: r, d: rnd(i * 3 + 1) < 0.5 ? 1 : -1, v: PERSON_H * (3 + rnd(i * 7) * 1.6), down: 0, turn: 0, x: 0, z: 0, ry: null, roll: 0 }); }
    g.ball = new THREE.Box3().setFromPoints(g.ways.flatMap((e) => e.p.map(([x, z]) => new THREE.Vector3(x, 0, z)))).getBoundingSphere(new THREE.Sphere());
  }
  c.K.onTemplatesReady(() => {
    const model = cyclist(); if (!model) return; const k = PERSON_H / 1.75, m = new THREE.Matrix4(), q = new THREE.Quaternion(), lie = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(k, k, k), Z = new THREE.Vector3(0, 0, 1);
    for (const g of groups) { g.im = new THREE.InstancedMesh(model.geometry, model.material, g.n); g.im.name = g.name; g.im.castShadow = false; g.im.receiveShadow = true; g.im.frustumCulled = false; scene.add(g.im); fewSeen(c, g.im, 1, 130); }
    const step = (g, dt, k0) => {
      g.late = (g.late || 0) + dt; if (k0 && !g.im.visible && (g.beat = (g.beat || 0) + 1) % 4) return; dt = Math.min(g.late, 0.1); g.late = 0;
      for (let i = 0; i < g.list.length; i++) {
        const o = g.list[i];
        if (!o.down) {
          const dx = k0 ? k0.x - o.x : 1e9, dz = k0 ? k0.z - o.z : 1e9, near = dx * dx + dz * dz < 26 * 26; let e = g.ways[o.e]; o.turn -= dt;
          o.s += o.d * o.v * (near ? 1.7 : 1) * dt;
          if (o.s < 0 || o.s > e.l) { const side = o.s < 0 ? 0 : 1, on = e.on[side]; if (on.length) { const [j, f] = on[(i + Math.floor(o.s * 7) + 1000) % on.length]; o.e = j; e = g.ways[j]; o.d = f ? -1 : 1; o.s = f ? e.l : 0; } else { o.d = -o.d; o.s = side ? e.l : 0; } }
          let a = 1; while (a < e.s.length - 1 && e.s[a] < o.s) a++; const [ax, az] = e.p[a - 1], [bx, bz] = e.p[a], l = e.s[a] - e.s[a - 1] || 1, t = (o.s - e.s[a - 1]) / l, ux = (bx - ax) / l * o.d, uz = (bz - az) / l * o.d, off = e.w * 0.17, x = ax + (bx - ax) * t - uz * off, z = az + (bz - az) * t + ux * off;
          if (near && o.turn < 0 && ux * dx + uz * dz > 0) { o.d = -o.d; o.turn = 4; } // (not toward that)
          const ry = Math.atan2(ux, uz); o.ry = o.ry === null ? ry : o.ry + Math.atan2(Math.sin(ry - o.ry), Math.cos(ry - o.ry)) * Math.min(1, dt * 5); const far = o.x ? Math.min(1, dt * 6) : 1; o.x += (x - o.x) * far; o.z += (z - o.z) * far;
        } else if (o.roll < 1.45) o.roll = Math.min(1.45, o.roll + dt * 5);
        q.setFromAxisAngle(UP, o.ry || 0); if (o.roll) q.multiply(lie.setFromAxisAngle(Z, o.roll * o.down)); g.im.setMatrixAt(i, m.compose(at.set(o.x, 0.05 + (o.roll ? 0.05 : 0) + groundY(o.x, o.z), o.z), q, size));
      }
      g.im.instanceMatrix.needsUpdate = true;
    };
    for (const g of groups) step(g, 0, null);
    W?.fellHooks?.push((x, z, R) => { for (const g of groups) if (Math.hypot(g.ball.center.x - x, g.ball.center.z - z) < g.ball.radius + R) g.list.forEach((o, i) => { if (!o.down && Math.hypot(o.x - x, o.z - z) < R + 0.35) o.down = i & 1 ? 1 : -1; }); });
    animators.push({ update(dt) { const p = W?.kaijuPos; for (const g of groups) if (!p || Math.hypot(g.ball.center.x - p.x, g.ball.center.z - p.z) < g.ball.radius + 110) step(g, Math.min(dt, 0.05), p); } });
  });
  return groups.map((g) => g.n);
}
