// What moves in Seattle's air and lawns besides the traffic: gulls on the piers' rails that go up when something comes and settle again,
// steam from the lids of the downtown steam mains (since 1893), dogs in the dog parks. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { Skin, hash } from './seattleParkKit.js';

const PI = Math.PI;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Matrix4(), R = new THREE.Matrix4();
const model = (fn, lite) => { const a = new Skin(lite); fn(a); return a.build().children[0]; };
const inst = (scene, m, n, name) => { const o = new THREE.InstancedMesh(m.geometry, m.material, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.name = name; o.frustumCulled = false; o.receiveShadow = false; o.castShadow = false; scene.add(o); return o; };

// ---- gulls ----
const body = (a) => { a.heap(0xeceae2, 0, 0.02, 0, 0.055, 0.1, 6, [[0.5, 0], [1, 0.45], [0.5, 0.95], [0, 1]], () => 1, 0.8, 1.9); a.ball(0xf6f4ee, 0.034, 0, 0.11, 0.1, 6).limb(0xe0a63a, [0, 0.108, 0.125], [0, 0.1, 0.175], 0.011, 0.004, 3); a.both(0xe4e6e4, [-0.03, 0.07, -0.08], [0.03, 0.07, -0.08], [0.045, 0.075, -0.17], [-0.045, 0.075, -0.17]); };
const wing = (a) => { a.both(0x9aa4aa, [0, 0, 0.045], [0.16, 0.012, 0.05], [0.16, 0.012, -0.045], [0, 0, -0.05]).both(0x9aa4aa, [0.16, 0.012, 0.05], [0.29, 0, 0.0], [0.29, 0, -0.045], [0.16, 0.012, -0.045]).both(0x24282b, [0.29, 0, 0.0], [0.35, -0.006, -0.05], [0.35, -0.006, -0.06], [0.29, 0, -0.045]); };
/** spots: [x, y, z] where one sits. */
export function gulls({ scene, world, animators, spots, lite }) {
  const n = spots.length; if (!n) return 0; const w = model(wing, lite), B = inst(scene, model(body, lite), n, 'gulls'), L = inst(scene, w, n * 2, 'gull wings');
  const G = spots.map(([x, y, z], i) => ({ x, y, z, ry: hash(i, 3) * 6.28, k: hash(i, 8), up: 0, t: hash(i, 5) * 40, X: x, Y: y, Z: z }));
  const put = (g, i, flap) => { // (at rest the wings lie along the back)
    Q.setFromEuler(E.set(0, g.ry, g.up ? 0.12 * Math.sin(g.t) : 0)); M.compose(P.set(g.X, g.Y, g.Z), Q, S.setScalar(1.05)); B.setMatrixAt(i, M); for (const s of [0, 1]) { if (g.up) R.makeRotationZ(flap); else R.makeRotationY(1.45).multiply(W.makeRotationX(0.9)).scale(S.set(0.55, 0.55, 0.7)); R.setPosition(0.03, g.up ? 0.085 : 0.08, 0.02); if (s) { W.makeScale(-1, 1, 1); R.premultiply(W); } L.setMatrixAt(i * 2 + s, W.multiplyMatrices(M, R)); }
  };
  G.forEach((g, i) => put(g, i, 0)); let slow = 0;
  animators.push({ update(dt) {
    const k = world.kaijuPos, v = world.crowdViewPosition || k; slow += dt; let any = false; const step = slow > 0.25; if (step) slow = 0;
    for (let i = 0; i < n; i++) {
      const g = G[i]; if (!g.up) { if (!step) continue; g.t -= 0.25; const near = k && (k.x - g.x) ** 2 + (k.z - g.z) ** 2 < 900; if (!near && g.t > 0) continue; g.up = 1; g.t = 0; g.len = near ? 14 + g.k * 9 : 7 + g.k * 6; g.near = near; }
      if ((v.x - g.x) ** 2 + (v.z - g.z) ** 2 > 40000) { g.t += dt; if (g.t > g.len) { g.up = 0; g.t = 20 + g.k * 50; } continue; }
      g.t += dt; const e = g.t / g.len, a = g.k * 6.28 + g.t * (0.5 + g.k * 0.3) * (i % 2 ? 1 : -1), s = Math.sin(Math.min(1, e) * PI) ** 0.6, r = (4 + g.k * 6) * s, x = g.x + (Math.cos(a) - Math.cos(g.k * 6.28)) * r, z = g.z + (Math.sin(a) - Math.sin(g.k * 6.28)) * r, y = g.y + (2.2 + g.k * 3.4) * s; any = true;
      const dx = x - g.X, dz = z - g.Z; if (dx * dx + dz * dz > 1e-7) g.ry = Math.atan2(dx, dz); g.X = x; g.Y = y; g.Z = z; if (g.t >= g.len) { const still = k && (k.x - g.x) ** 2 + (k.z - g.z) ** 2 < 900; if (still) { g.t = g.len * 0.3; } else { g.up = 0; g.X = g.x; g.Y = g.y; g.Z = g.z; g.t = 15 + g.k * 50; } }
      put(g, i, (y > g.Y + 0.001 || g.t < 2 || g.t % 5 < 2.2 ? Math.sin(g.t * 17 + i) * 0.62 : 0.12 + Math.sin(g.t * 2) * 0.05));
    }
    if (any) { B.instanceMatrix.needsUpdate = true; L.instanceMatrix.needsUpdate = true; }
  } });
  return n;
}

// ---- dogs ----
const COATS = [0x2a2422, 0xb98a52, 0xe6dfd0, 0x6a4a30, 0x8a8a88];
const dog = (c) => (a) => { const l = (p, q, r, s) => a.limb(c, p, q, r, s, 5); l([0, 0.2, -0.13], [0, 0.21, 0.12], 0.062, 0.07); l([0, 0.23, 0.12], [0, 0.31, 0.19], 0.045, 0.045); a.ball(c, 0.056, 0, 0.32, 0.21, 6).limb(c, [0, 0.31, 0.24], [0, 0.295, 0.3], 0.03, 0.022, 5).ball(0x1a1614, 0.013, 0, 0.302, 0.305, 4); for (const x of [-0.035, 0.035]) { a.box(c, 0.022, 0.05, 0.016, x * 1.3, 0.35, 0.195); l([x, 0.19, 0.1], [x, 0, 0.11], 0.022, 0.017); l([x, 0.19, -0.11], [x, 0.0, -0.12], 0.025, 0.017); } l([0, 0.24, -0.15], [0, 0.35, -0.23], 0.014, 0.008); };
/** parks: [x, z, half its width, how many]; walk(x, z): may it run there? */
export function dogs({ scene, world, animators, parks, walk, lite }) {
  const D = []; for (const [x, z, r, n] of parks) for (let i = 0; i < n; i++) { const a = hash(i, x) * 6.28; let X = x, Z = z; for (let k = 0; k < 9; k++) { const t = a + k, q = r * hash(k, i + x); if (walk(x + Math.cos(t) * q, z + Math.sin(t) * q)) { X = x + Math.cos(t) * q; Z = z + Math.sin(t) * q; break; } } D.push({ x: X, z: Z, hx: x, hz: z, r, ry: a, k: hash(i, z), t: 0, v: 0 }); }
  if (!D.length) return 0; const sets = COATS.map((c, i) => { const mine = D.filter((_, j) => j % 5 === i); return mine.length ? [inst(scene, model(dog(c), lite), mine.length, 'dogs'), mine] : null; }).filter(Boolean);
  const put = (d, m, i) => { Q.setFromEuler(E.set(d.v ? Math.sin(d.t * 13) * 0.13 : 0, d.ry, 0)); m.setMatrixAt(i, M.compose(P.set(d.x, 0.045 + (d.v ? Math.abs(Math.sin(d.t * 13)) * 0.045 : 0), d.z), Q, S.setScalar(d.dead ? 0 : 0.9 + d.k * 0.3))); };
  for (const [m, l] of sets) l.forEach((d, i) => put(d, m, i));
  animators.push({ update(dt) {
    const k = world.kaijuPos, v = world.crowdViewPosition || k; for (const [m, l] of sets) { let any = false; for (let i = 0; i < l.length; i++) {
      const d = l[i]; if (d.dead || (v.x - d.x) ** 2 + (v.z - d.z) ** 2 > 6400) continue; any = true; d.t += dt; const dx = d.x - k.x, dz = d.z - k.z, near = dx * dx + dz * dz < 700; if (near && dx * dx + dz * dz < 5) { d.dead = true; put(d, m, i); continue; }
      const rest = !near && Math.sin(d.t * 0.5 + d.k * 20) < -0.2; d.v = rest ? 0 : near ? 3.4 : 1.2 + d.k; let want = near ? Math.atan2(dx, dz) : Math.hypot(d.x - d.hx, d.z - d.hz) > d.r ? Math.atan2(d.hx - d.x, d.hz - d.z) : d.ry + Math.sin(d.t * 1.3 + d.k * 9) * 2.2; want = Math.atan2(Math.sin(want - d.ry), Math.cos(want - d.ry)); d.ry += Math.max(-4 * dt, Math.min(4 * dt, want));
      if (d.v) { const X = d.x + Math.sin(d.ry) * d.v * dt, Z = d.z + Math.cos(d.ry) * d.v * dt; if (walk(X + Math.sin(d.ry) * 0.3, Z + Math.cos(d.ry) * 0.3)) { d.x = X; d.z = Z; } else d.ry += 5 * dt; } put(d, m, i);
    } if (any) m.instanceMatrix.needsUpdate = true; }
  } });
  return D.length;
}

// ---- steam ----
let _puff = null;
const puff = () => { if (_puff) return _puff; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 32 + (hash(i, 1) - 0.5) * 24, y = 32 + (hash(i, 2) - 0.5) * 24, r = 9 + hash(i, 3) * 9, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _puff = new THREE.PointsMaterial({ name: 'street steam', map: t, color: 0xeef1f2, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.42, depthWrite: false }); _puff.userData.shared = true; return _puff; };
export function steam({ scene, world, animators, lids }) {
  const N = 12, n = lids.length; if (!n) return 0; const pos = new Float32Array(n * N * 3), g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at); const m = new THREE.Points(g, puff()); m.frustumCulled = false; m.name = 'street steam'; m.renderOrder = 4; scene.add(m); let t = 0;
  const pose = () => { const v = world.crowdViewPosition || world.kaijuPos; let any = false; for (let i = 0; i < n; i++) { const [x, z] = lids[i], far = v && (v.x - x) ** 2 + (v.z - z) ** 2 > 14400; if (!far) any = true; for (let j = 0; j < N; j++) { const q = (i * N + j) * 3, k = (t * 0.16 + j / N + hash(i, 4)) % 1; pos[q] = x + k * k * 1.5 + Math.sin(t * 1.1 + j * 2 + i) * 0.13 * k; pos[q + 1] = far ? -9 : 0.05 + k * 2.1 - (k > 0.94 ? 20 : 0); pos[q + 2] = z + k * 0.35 + Math.cos(t * 0.9 + j * 3) * 0.12 * k; } } m.visible = any; at.needsUpdate = true; };
  t = 3; pose(); let w = 0; animators.push({ update(dt) { t += dt; w += dt; if (w > 0.03) { w = 0; pose(); } } }); return n;
}
