// What lives and drifts over San Francisco: gulls round the wharf, the piers and the ballpark, the green parrots of Telegraph Hill,
// steam from the crab pots and from the covers of the old steam mains downtown, the fog that comes in under the Golden Gate.
// All of it unlit, so none of it asks for a lit program; five draws at most, none for what is far off, none on a phone.
import * as THREE from 'three';

const TAU = Math.PI * 2, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const GULLS = [[-204, -352, 26, 7], [-96, -372, 30, 9], [205, -52, 34, 7], [262, 312, 40, 6], [148, -190, 30, 5], [-318, -322, 34, 6]], PARROTS = [[-22, -206, 24, 10], [138, -78, 24, 8]];

/** One bird of triangles, wings apart: [body, wing]; colours as [r, g, b]. */
function bird(back, belly, head, wing, tip, L, W, chord) {
  const body = [[], []], tri = (o, c, ...p) => { for (const q of p) { o[0].push(...q); o[1].push(...c); } };
  const N = [0, 0.02 * L, L * 0.62], T = [0, 0.03 * L, -L * 0.62], U = [0, L * 0.17, 0.05 * L], D = [0, -L * 0.15, 0.08 * L], A = [L * 0.16, 0, 0.05 * L], B = [-L * 0.16, 0, 0.05 * L], H = 0.62, mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  for (const [s, up, c] of [[A, U, back], [B, U, back], [A, D, belly], [B, D, belly]]) { const a = mix(s, N, H), b = mix(up, N, H); tri(body, c, s, up, a); tri(body, c, up, b, a); tri(body, head, a, b, N); tri(body, c, s, up, T); }
  tri(body, back, [0, 0.03 * L, -L * 0.4], [L * 0.17, 0.03 * L, -L * 0.86], [-L * 0.17, 0.03 * L, -L * 0.86]);
  // (a wing that is the same fore and aft: turned half round it is the other one)
  const w = [[], []]; tri(w, wing, [0, 0, chord], [0, 0, -chord], [W * 0.5, 0.02, chord * 0.86]); tri(w, wing, [0, 0, -chord], [W * 0.5, 0.02, -chord * 0.86], [W * 0.5, 0.02, chord * 0.86]); tri(w, tip, [W * 0.5, 0.02, chord * 0.86], [W * 0.5, 0.02, -chord * 0.86], [W, 0, 0]);
  return [body, w].map(([p, c]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; });
}
/** Flocks of one kind. homes: [x, z, how wide they range, how many]. */
class Flocks {
  constructor(scene, parts, homes, o) {
    this.o = o; this.homes = homes; this.n = homes.reduce((n, h) => n + h[3], 0); const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.body = new THREE.InstancedMesh(parts[0], mat, this.n); this.wing = new THREE.InstancedMesh(parts[1], mat, this.n * 2);
    for (const m of [this.body, this.wing]) { m.name = o.name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.visible = false; scene.add(m); }
    this.d = new THREE.Object3D(); this.d.rotation.order = 'YXZ';
  }
  update(t, cam) {
    const { d, o } = this; let k = 0;
    for (let f = 0; f < this.homes.length; f++) {
      const [hx, hz, R, n] = this.homes[f]; if (Math.hypot(cam.x - hx, cam.z - hz) > o.see) continue;
      // (parrots keep together on one round; gulls each on their own)
      for (let i = 0; i < n; i++) {
        const p = hash(i, f + 1), q = hash(f + 3, i), w = o.together ? o.speed : o.speed * (0.7 + p * 0.6) * (q > 0.5 ? 1 : -1), a = w * t + (o.together ? i * 0.055 + p * 0.05 : p * TAU), r = o.together ? R + Math.sin(t * 0.7 + i) * 0.7 + (q - 0.5) * 3 : R * (0.35 + 0.65 * q);
        const s = Math.sign(w), x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r * 0.8, y = o.y + p * o.rise + Math.sin(t * (0.3 + q * 0.3) + i * 2) * 1.2, dx = -Math.sin(a) * s, dz = Math.cos(a) * 0.8 * s, yaw = Math.atan2(dx, dz), bank = -0.35 * s;
        // (a gull beats a few times and glides on; a parrot never stops)
        const beat = o.together ? 1 : Math.max(0, Math.sin(t * 0.55 + i * 1.9)), flap = Math.sin(t * o.beat + i * 1.3) * o.lift * beat + (o.together ? 0.05 : 0.12);
        d.position.set(x, y, z); d.rotation.set(0, yaw, bank); d.updateMatrix(); this.body.setMatrixAt(k, d.matrix);
        d.rotation.set(0, yaw, bank + flap); d.updateMatrix(); this.wing.setMatrixAt(k * 2, d.matrix); d.rotation.set(0, yaw + Math.PI, flap - bank); d.updateMatrix(); this.wing.setMatrixAt(k * 2 + 1, d.matrix); k++;
      }
    }
    const on = k > 0; if (this.body.visible !== on) this.body.visible = this.wing.visible = on; if (!on) return;
    this.body.count = k; this.wing.count = k * 2; this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true;
  }
}
/** Soft cloud: white, its alpha a sum of round puffs that repeats both ways. */
let _cloud = null;
function cloud() {
  if (_cloud) return _cloud;
  const N = 128, D = new Uint8Array(N * N * 4), A = new Float32Array(N * N);
  for (let k = 0; k < 46; k++) { const cx = hash(k, 1) * N, cy = hash(k, 2) * N, r = 9 + hash(k, 3) * 19, a = 0.2 + hash(k, 4) * 0.3; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let dx = Math.abs(x - cx), dy = Math.abs(y - cy); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const q = 1 - (dx * dx + dy * dy) / (r * r); if (q > 0) A[y * N + x] += q * q * a; } }
  for (let i = 0; i < N * N; i++) D.set([255, 255, 255, 255 * Math.min(1, A[i] * 1.4)], i * 4);
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return (_cloud = t);
}
const haze = (color, opacity, fog) => { const map = cloud().clone(); map.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog }); m.forceSinglePass = true; return m; };
/** rows of points with an alpha each: [[x, y, z, u, v, alpha], ..] rows of one length, joined up. */
function sheets(list) {
  const P = [], U = [], C = [], I = [];
  for (const rows of list) { const w = rows[0].length; rows.forEach((row, j) => row.forEach(([x, y, z, u, v, a], i) => { const n = P.length / 3; P.push(x, y, z); U.push(u, v); C.push(1, 1, 1, a); if (i && j) I.push(n - w - 1, n - w, n, n - w - 1, n, n - 1); })); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}

/** c: { scene, world, animators, lite, camera(): a position, steam: [[x, y, z, size?], ..], gate: { x, z0, z1 }: the line of the bridge } */
export function sfLife(c) {
  const { scene, world, animators, lite, camera, steam = [] } = c; if (lite) return null;
  const gulls = new Flocks(scene, bird([0.8, 0.82, 0.84], [0.95, 0.95, 0.94], [0.97, 0.97, 0.96], [0.74, 0.77, 0.8], [0.16, 0.17, 0.18], 0.3, 0.42, 0.07), GULLS, { name: 'gulls', see: 150, y: 5, rise: 9, speed: 0.16, beat: 11, lift: 0.7 });
  const parrots = new Flocks(scene, bird([0.16, 0.5, 0.14], [0.36, 0.66, 0.2], [0.78, 0.1, 0.1], [0.2, 0.56, 0.17], [0.12, 0.36, 0.3], 0.24, 0.24, 0.06), PARROTS, { name: 'parrots', see: 150, y: 6.5, rise: 3, speed: 0.3, beat: 26, lift: 0.95, together: true });
  // ---- steam: two leaves crossed over each vent, the picture running up them
  let S = null; const own = [];
  if (steam.length) {
    const list = []; steam.forEach(([x, y, z, k = 1], i) => { const e = hash(i, 9) * TAU; for (const q of [0, Math.PI / 2]) { const ux = Math.cos(e + q), uz = Math.sin(e + q), s0 = hash(i, q); list.push([0, 0.16, 0.45, 0.75, 1].map((t) => { const w = (0.07 + 0.3 * t) * k, h = t * 0.95 * k, a = [0.5, 1, 0.85, 0.4, 0][Math.round(t === 0.16 ? 1 : t === 0.45 ? 2 : t === 0.75 ? 3 : t * 4)], lean = t * t * 0.16 * k; return [-1, 0, 1].map((v) => [x + ux * w * v + lean, y + h, z + uz * w * v + lean * 0.5, s0 + v * 0.2 * (0.6 + t * 0.4), s0 * 3 + t * 0.62, v ? 0 : a]); })); } own.push([x, z]); });
    const g = sheets(list), n = g.attributes.position.count / steam.length; S = new THREE.Mesh(g, haze(0xf8fafb, 1, true)); S.name = 'steam'; S.matrixAutoUpdate = false; S.castShadow = S.receiveShadow = false; scene.add(S);
    // (a stall that is trodden flat boils no more)
    world?.fellHooks?.push((x, z, r) => { const p = g.attributes.position; own.forEach(([a, b], i) => { if (steam[i][1] < 0.2 || Math.hypot(a - x, b - z) > r + 0.4) return; p.array.fill(-50, i * n * 3, (i + 1) * n * 3); p.needsUpdate = true; }); });
  }
  // ---- the fog bank: it lies on the sea side of the bridge, comes through under the deck, and the towers stand out of it. Leaves that
  //      stand, for the eye at the water; leaves that lie, for the eye above it. None meets the water or ends in an edge: as walls on
  //      the sea they were white lines ruled across the bay from the air
  let F = null;
  if (c.gate) {
    const { x, z0, z1 } = c.gate, L = Math.abs(z1 - z0), list = [];
    for (const [dx, top, a] of [[-150, 40, 0.9], [-95, 33, 0.8], [-52, 27, 0.7], [-20, 19, 0.42]]) { const N = 26, d = hash(dx, 5) * 7; list.push([0.04, 0.34, 0.6, 0.83, 1].map((t, j) => Array.from({ length: N + 1 }, (_, i) => {
      const q = i / N, end = Math.min(1, q * 4, (1 - q) * 4), h = top * (0.68 + 0.32 * Math.sin(q * 11 + d) * Math.sin(q * 4.7 + d)); return [x + dx + Math.sin(q * 6 + d) * 5 + t * t * (dx < 0 ? 7 : 3), 0.2 + h * t, z0 + (z1 - z0) * q, q * L / 74 + d, t * h / 74 + d, a * end * [0, 0.85, 0.8, 0.4, 0][j]]; }))); }
    const soft = (v) => Math.max(0, Math.min(1, v)); for (const [y, x0, x1, a] of [[3, -170, 34, 0.62], [9, -180, 14, 0.6], [17, -185, -14, 0.55], [26, -190, -44, 0.5]]) { const N = 22, M = 9, d = hash(y, 3) * 5; list.push(Array.from({ length: M + 1 }, (_, j) => Array.from({ length: N + 1 }, (_, i) => {
      const q = i / N, p = j / M, X = x0 + (x1 - x0) * p, Z = z0 + (z1 - z0) * q, w = Math.sin(q * 9 + d) * 0.12 + Math.sin(q * 23 + d * 2) * 0.05; return [x + X, y + Math.sin(q * 8 + p * 5 + d) * 1.3, Z, Z / 92 + d, X / 92, a * soft(Math.min(q, 1 - q) * 5) * soft((1 - p - w) * 3.2) * soft((1 - p) * 4.5) * soft(p * 4)]; }))); }
    F = new THREE.Mesh(sheets(list), haze(0xf0f4f6, 1, true)); F.name = 'fog bank'; F.matrixAutoUpdate = false; F.castShadow = F.receiveShadow = false; scene.add(F);
  }
  let t = 0; animators.push({ update(dt) {
    dt = Math.min(dt, 0.1); t += dt; const cam = camera(); if (!cam) return; gulls.update(t, cam); parrots.update(t, cam);
    if (S) S.material.map.offset.y = (S.material.map.offset.y - dt * 0.34) % 1; if (F) F.material.map.offset.x = (F.material.map.offset.x + dt * 0.0035) % 1;
  } });
  return { gulls: gulls.n, parrots: parrots.n, steam: steam.length, fog: !!F };
}
