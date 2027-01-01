// The people of New York's streets: the festival's nine models (festivalPeople.js, one skeleton, drawn in batches), walking the
// pavements and over the crossings round the player, and standing about where people stand: Times Square, the plazas, the stops.
// They are a thousand at most and all of them near: one left far behind walks in again out of sight. Desktop only.
import * as THREE from 'three';
import { groundY, intoHole, stirs, stirring } from '../groundStand.js';
import { createFestivalPeople, festivalPersonHeight, festivalPeopleReady } from './festivalPeople.js';
import { PERSON_H } from '../scale.js';

const NEAR = 85, FAR = 112, CELL = 24;

/** c: nyc.js's context. walks: pavements as [x0, z0, x1, z1], a walk between two corners each. places: where people stand
 *  about: [{ x, z, r | poly, n, face(x, z) => yaw or null }]. built(x, z, pad): where they cannot go. */
export function buildPeople(c, { walks, runs = [], places, built, count = 720 }) {
  if (c.lite || !festivalPeopleReady() || !walks.length) return null;
  const time = { value: 0 }, n = count, im = createFestivalPeople(n, time), scale = PERSON_H / festivalPersonHeight(), rnd = Math.random;
  if (!im) return null;
  im.name = 'New York on foot';
  const motion = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.geometry.setAttribute('crowdMotion', motion);
  // the walks in cells, by their middle; and which walks go on from each end
  const cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), jog = runs.flatMap(({ w, p }) => { const o = []; let a = p[0], l = 0; for (let i = 1; i < p.length; i++) { l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > 7 || (i === p.length - 1 && l > 1)) { o.push([...a, ...p[i], w * 0.3]); a = p[i]; l = 0; } } return o; }), W = [...walks, ...jog].map(([x0, z0, x1, z1, run = 0]) => ({ x0, z0, x1, z1, run, l: Math.hypot(x1 - x0, z1 - z0), next: [[], []] })), ends = new Map(), ek = (x, z) => Math.floor(x / 6) * 4096 + Math.floor(z / 6);
  const into = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); };
  W.forEach((w, i) => { into(cells, key((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2), i); into(ends, ek(w.x0, w.z0), [i, 0]); into(ends, ek(w.x1, w.z1), [i, 1]); });
  W.forEach((w, i) => { for (const e of [0, 1]) { const x = e ? w.x1 : w.x0, z = e ? w.z1 : w.z0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [k, q] of ends.get(ek(x + a * 6, z + b * 6)) || []) if (k !== i) { const v = W[k], d = Math.hypot((q ? v.x1 : v.x0) - x, (q ? v.z1 : v.z0) - z); if (d < 5.5) w.next[e].push([k, q]); } } });
  // (round the park's drives they run, and run on: at a fork whatever goes ahead, not back)
  W.forEach((w) => { if (w.run) for (const e of [0, 1]) { const d = e ? 1 : -1, on = w.next[e].filter(([k, q]) => { const v = W[k], f = q ? -1 : 1; return v.run && ((w.x1 - w.x0) * (v.x1 - v.x0) + (w.z1 - w.z0) * (v.z1 - v.z0)) * d * f > 0.3 * w.l * v.l; }); if (on.length) w.next[e] = on; } });
  let runners = 0, room = 0; // (how many there are, how many there may be: one to five units of drive)
  const spots = []; // (where one stands: [x, z, yaw or null, dances])
  for (const p of places) {
    let x0 = p.x - p.r, x1 = p.x + p.r, z0 = p.z - p.r, z1 = p.z + p.r;
    if (p.poly) { x0 = z0 = Infinity; x1 = z1 = -Infinity; for (const [x, z] of p.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
    for (let k = 0, got = 0; k < p.n * 20 && got < p.n; k++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if ((p.poly ? !c.pointInPoly(x, z, p.poly) : Math.hypot(x - p.x, z - p.z) > p.r) || (!p.open && built(x, z, 0.3)) || p.not?.(x, z)) continue;
      spots.push([x, z, p.face ? p.face(x, z) : null, p.dance ? rnd() < p.dance : false, p.y || 0, p.on || null]); got++;
    }
  }
  const x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), yaw = new Float32Array(n), v = new Float32Array(n), fear = new Float32Array(n), dead = new Float32Array(n), size = new Float32Array(n);
  const walk = new Int32Array(n).fill(-1), to = new Uint8Array(n), side = new Float32Array(n), spot = new Int32Array(n).fill(-1), taken = new Set(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3();
  const ball = new THREE.Sphere(new THREE.Vector3(), 1.5);
  const put = (i, run) => { q.setFromAxisAngle(up, yaw[i]); m.compose(at.set(x[i], 0.045 + y[i] + groundY(x[i], z[i]), z[i]), q, s.setScalar(size[i])); im.setMatrixAt(i, m); motion.setXYZ(i, motion.getX(i), run, 1); };
  for (let i = 0; i < n; i++) { size[i] = scale * (0.92 + rnd() * 0.15); v[i] = PERSON_H * (0.62 + rnd() * 0.3); motion.setXYZ(i, rnd() * 40, 0, 1); im.setMatrixAt(i, m.makeScale(0, 0, 0)); x[i] = 1e5; }
  const near = []; // (the walks round the player, by their length)
  let nearAt = [1e9, 0], nearLen = 0, thick = 0; // (thick 1: so many places to stand round here that two in three do)
  const gather = (kx, kz) => {
    nearAt = [kx, kz]; near.length = 0; nearLen = 0; room = 0; let s = 0; for (const p of spots) if ((p[0] - kx) ** 2 + (p[1] - kz) ** 2 < 60 * 60) s++; thick = s > 200 ? 1 : 0;
    for (let a = -Math.ceil(NEAR / CELL); a <= NEAR / CELL; a++) for (let b = -Math.ceil(NEAR / CELL); b <= NEAR / CELL; b++) for (const k of cells.get(key(kx + a * CELL, kz + b * CELL)) || []) { near.push(k); nearLen += W[k].l; if (W[k].run) room += W[k].l / 5; }
  };
  const seen = (cam, a, b) => { ball.center.set(a, 0.4, b); return cam && cam.intersectsSphere(ball); };
  /** Somewhere near and out of sight (or anywhere near, when the run starts). */
  const enter = (i, kx, kz, cam, first) => {
    for (let k = 0; k < 6; k++) {
      if (spots.length && i % 3 <= thick) {
        const j = Math.floor(rnd() * spots.length), p = spots[j], d = Math.hypot(p[0] - kx, p[1] - kz);
        if (taken.has(j) || d > NEAR || (!first && d < 42 && seen(cam, p[0], p[1]))) continue;
        taken.add(j); spot[i] = j; walk[i] = -1; x[i] = p[0]; z[i] = p[1]; y[i] = p[4]; yaw[i] = p[2] ?? rnd() * 6.28; fear[i] = 0; put(i, p[3] ? 0 : -1); return true;
      }
      if (!near.length) return false;
      let r = rnd() * nearLen, j = 0; while (j < near.length - 1 && r > W[near[j]].l) r -= W[near[j++]].l;
      const w = W[near[j]], t = r / w.l, a = w.x0 + (w.x1 - w.x0) * t, b = w.z0 + (w.z1 - w.z0) * t, d = Math.hypot(a - kx, b - kz);
      if (d < 12 || d > NEAR || (!first && d < 42 && seen(cam, a, b)) || (w.run && runners >= room)) continue;
      if (w.run) runners++; walk[i] = near[j]; spot[i] = -1; to[i] = rnd() < 0.5 ? 0 : 1; side[i] = w.run ? (rnd() < 0.5 ? -1 : 1) * w.run * (0.8 + rnd() * 0.4) : (rnd() - 0.5) * 0.42; x[i] = a; z[i] = b; y[i] = 0; fear[i] = 0; put(i, 0.2); return true;
    }
    return false;
  };
  let acc = 0, beat = 0, first = true;
  c.scene.add(im);
  if (c.world) c.world.crowdHit = (hx, hz, r2) => { // (a blow, a landing: whoever is under it)
    let k = 0; for (let i = 0; i < n; i++) if (dead[i] <= 0 && (x[i] - hx) ** 2 + (z[i] - hz) ** 2 < r2) { dead[i] = 5; im.kill(i); if (spot[i] >= 0) taken.delete(spot[i]); spot[i] = -1; k++; }
    return k;
  };
  c.animators.push({
    update(dt) {
      time.value += dt; acc += dt; if (acc < 1 / 30) return;
      const step = Math.min(acc, 0.1), w0 = c.world, k = w0?.kaijuPos, cam = w0?.viewFrustum instanceof THREE.Frustum ? w0.viewFrustum : null; acc = 0; if (!k) return;
      if (Math.hypot(k.x - nearAt[0], k.z - nearAt[1]) > 12) gather(k.x, k.z);
      beat = (beat + 1) % 8; if (!beat) { runners = 0; for (let i = 0; i < n; i++) if (walk[i] >= 0 && W[walk[i]].run) runners++; }
      for (let i = 0; i < n; i++) {
        const dx = x[i] - k.x, dz = z[i] - k.z, d2 = dx * dx + dz * dz;
        if (dead[i] > 0) { if ((dead[i] -= step) <= 0) { x[i] = 1e5; im.reviveOne(i); im.setMatrixAt(i, m.makeScale(0, 0, 0)); } continue; }
        if (d2 > FAR * FAR) { if (first || (i & 7) === beat) { if (spot[i] >= 0) taken.delete(spot[i]); spot[i] = -1; enter(i, k.x, k.z, cam, first); } continue; }
        const low = (k.y || 0) < 3;
        if (d2 < 26 * 26 && low) fear[i] = 2.5 + (i % 7) * 0.3; else if (fear[i] > 0) fear[i] -= step;
        if (fear[i] > 0) {
          // (away from it, round whatever stands in the way)
          const a0 = Math.atan2(dx, dz) + Math.sin(i * 2.4) * 0.5, go = PERSON_H * 3 * step;
          for (const t of [0, 0.7, -0.7, 1.5, -1.5]) { const a = a0 + (i % 2 ? t : -t), nx = x[i] + Math.sin(a) * go, nz = z[i] + Math.cos(a) * go; if (built(nx + Math.sin(a) * 0.4, nz + Math.cos(a) * 0.4) || c.isWater(nx, nz) || intoHole(x[i], z[i], nx, nz)) continue; x[i] = nx; z[i] = nz; yaw[i] += Math.atan2(Math.sin(a - yaw[i]), Math.cos(a - yaw[i])) * Math.min(1, step * 10); break; }
          y[i] = 0; if (spot[i] >= 0) { taken.delete(spot[i]); spot[i] = -1; } walk[i] = -1; put(i, 1); continue;
        }
        if (spot[i] >= 0) { if (spots[spot[i]][5]?.destroyed) fear[i] = 4; if (stirs().length && stirring(x[i], z[i])) { m.fromArray(im.instanceMatrix.array, i * 16); m.elements[13] = 0.045 + y[i] + groundY(x[i], z[i]); im.setMatrixAt(i, m); } continue; } // (standing; what one stood on has gone)
        if (walk[i] < 0) { // (it is over: to the nearest pavement)
          let best = 1e9; for (const j of near) { const w = W[j], e = Math.hypot((w.x0 + w.x1) / 2 - x[i], (w.z0 + w.z1) / 2 - z[i]); if (e < best) { best = e; walk[i] = j; } }
          if (walk[i] < 0) continue; to[i] = i & 1; side[i] = 0;
        }
        if (d2 > 80 * 80 && (i & 1) !== (beat & 1)) continue; // (far off: every other time)
        const w = W[walk[i]], e = to[i], ox = -(w.z1 - w.z0) / w.l * side[i], oz = (w.x1 - w.x0) / w.l * side[i], tx = (e ? w.x1 : w.x0) + ox - x[i], tz = (e ? w.z1 : w.z0) + oz - z[i], l = Math.hypot(tx, tz), runs = w.run && i & 3, go = v[i] * step * (d2 > 80 * 80 ? 2 : 1) * (runs ? 2.1 : 1);
        if (l < 0.25) { const on = w.next[e]; if (on.length && rnd() < 0.92) { const [j, f] = on[Math.floor(rnd() * on.length)]; walk[i] = j; to[i] = 1 - f; } else to[i] = 1 - e; continue; }
        const a = Math.atan2(tx, tz); if (intoHole(x[i], z[i], x[i] + tx / l * go, z[i] + tz / l * go)) { to[i] = 1 - e; continue; } x[i] += tx / l * go; z[i] += tz / l * go; yaw[i] += Math.atan2(Math.sin(a - yaw[i]), Math.cos(a - yaw[i])) * Math.min(1, step * 6);
        put(i, runs ? 1 : 0.2);
      }
      first = false; motion.needsUpdate = true; im.instanceMatrix.needsUpdate = true;
      im.sync(w0.crowdViewPosition || k);
    },
  });
  return { im, spots: spots.length, walks: W.length };
}
