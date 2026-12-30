// What flies over the Potomac: now and then three helicopters in file up the river, green below and white above, and between them airliners low
// over the water on their way down to National Airport. Never both at once, and none of them comes down here: a kaiju that gets near the
// helicopters sees them climb and turn away. Two draws for the helicopters, one for the airliner, none while the sky is empty.
// +X east, -Z north; a craft's front is its +z.
import * as THREE from 'three';
import { Mason, smooth } from './dcMason.js';

const GREEN = 0x33463a, WHITE = 0xf1f0ea, GLASS = 0x1d262b, GREY = 0x8d9396, DARK = 0x33383a;
/** A body along z through sections [z, middle y, half width, half height], round about, its shading smooth; stuff(k, a): of the strip after section k at angle a (0 on +x, a quarter up). */
function hull(m, sec, n, stuff) {
  const p = (k, a) => { const [z, y, w, h] = sec[k]; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; };
  const nor = (k, a) => { const [, , w, h] = sec[k], A = sec[Math.max(0, k - 1)], B = sec[Math.min(sec.length - 1, k + 1)], s = -((B[2] + B[3]) - (A[2] + A[3])) / 2 / (B[0] - A[0] || 1), x = Math.cos(a) / Math.max(w, 1e-3), y = Math.sin(a) / Math.max(h, 1e-3), l = Math.hypot(x, y) || 1, q = Math.hypot(1, s); return [x / l / q, y / l / q, s / q]; };
  for (let k = 0; k + 1 < sec.length; k++) for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, uv = m._uv(stuff(k, (a + b) / 2), 0, 0), v = m.P.length / 3, put = (q, g) => m._v(...p(q, g), ...nor(q, g), ...uv);
    put(k, a); put(k + 1, a); put(k + 1, b); put(k, b); m.I.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
}
/** A wing, a fin: a plate between two chords [x, y, z front, z back, thickness], both its faces. */
const plate = (m, c, a, b) => { const P = ([x, y, f, r, t], s, k) => [x + (k ? s * t : 0), y + (k ? 0 : s * t), 0]; const k = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (const s of [1, -1]) { const A = P(a, s, k), B = P(b, s, k), M = (q, w) => [q[0], q[1], (w[2] * 0.65 + w[3] * 0.35)], F = (w) => [w[0], w[1], w[2]], R = (w) => [w[0], w[1], w[3]]; const Q = [[F(a), F(b), M(B, b), M(A, a)], [M(A, a), M(B, b), R(b), R(a)]]; for (const q of Q) { const flip = (k ? s : -s) * Math.sign(k ? b[1] - a[1] : b[0] - a[0]) > 0; m.quad(c, ...(flip ? q : q.reverse())); } } };
/** A row of dark panes along both sides. */
const lights = (m, z0, z1, n, x, y, w, h, c = GLASS) => { for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * i / (n - 1); m.wall(c, [x, z + w / 2], [x, z - w / 2], y, y + h).wall(c, [-x, z - w / 2], [-x, z + w / 2], y, y + h); } };

function helicopter(m) { // (22 m from end to end at .27 a metre)
  hull(m, [[2.42, 0.02, 0.02, 0.02], [2.36, 0.0, 0.17, 0.16], [2.16, 0.02, 0.29, 0.28], [1.86, 0.09, 0.35, 0.37], [1.5, 0.13, 0.36, 0.42], [-0.9, 0.13, 0.36, 0.42], [-1.35, 0.2, 0.28, 0.34], [-1.9, 0.34, 0.15, 0.2], [-2.9, 0.46, 0.1, 0.13], [-3.0, 0.48, 0.01, 0.02]], 18, (k, a) => (Math.sin(a) > 0.32 ? (k >= 1 && k <= 2 && Math.sin(a) < 0.93 && Math.abs(Math.cos(a)) > 0.18 ? GLASS : WHITE) : GREEN));
  hull(m, [[1.42, 0.62, 0.04, 0.04], [1.3, 0.63, 0.2, 0.13], [0.5, 0.66, 0.24, 0.17], [-0.5, 0.64, 0.2, 0.15], [-0.95, 0.56, 0.03, 0.04]], 12, () => WHITE); for (const s of [-1, 1]) m.box(DARK, 0.13, 0.1, 0.03, s * 0.1, 0.58, 1.385);
  hull(m, [[1.0, -0.16, 0.02, 0.02], [0.85, -0.16, 0.6, 0.1], [0.1, -0.16, 0.6, 0.1], [-0.1, -0.16, 0.02, 0.02]], 14, () => GREEN); // (the floats that hold its wheels)
  lights(m, 0.95, -0.75, 5, 0.366, 0.13, 0.15, 0.15); m.wall(WHITE, [0.364, 1.32], [0.364, 1.08], -0.12, 0.36); lights(m, 1.2, 1.2001, 2, 0.367, 0.14, 0.13, 0.15);
  plate(m, GREEN, [0, 0.45, -2.62, -3.02, 0.03], [0, 1.16, -2.98, -3.28, 0.02]); plate(m, WHITE, [0, 0.92, -2.88, -3.18, 0.02], [0.62, 0.92, -2.92, -3.16, 0.012]);
  for (const x of [-0.52, 0.52]) m.box(DARK, 0.09, 0.16, 0.2, x, -0.4, 0.42); m.box(DARK, 0.07, 0.13, 0.13, 0, 0.13, -2.86).lathe(GREY, [[0.05, 0.78], [0.05, 0.98], [0.1, 0.99], [0.1, 1.03], [0.001, 1.05]], 8, 0, 0.32);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, c = Math.cos(a), s = Math.sin(a), p = [[0.05, -0.03], [0.05, 0.03], [0.4, 0.03], [0.4, -0.03]].map(([r, w]) => [0.1, 1.0 + s * r + c * w, -3.05 + c * r - s * w]); m.quad(DARK, ...p).quad(DARK, ...p.slice().reverse()); }
  flag(m, 0.03, 0.74, -2.92, 0.1, 0.18);
}
function flag(m, x, y, z, h, w) { for (const s of [-1, 1]) m.panel('flag', [s * x, y, z + w / 2], [s * x, y, z - w / 2], [s * x, y + h, z - w / 2], [s * x, y + h, z + w / 2]); }
function rotor(m) { for (let i = 0; i < 5; i++) m.at(0, 0, i * 1.2566, () => m.box(DARK, 0.115, 0.014, 2.45, 0, 0, 1.35, '').box(0xd8b230, 0.116, 0.015, 0.09, 0, 0, 2.53, '')); }

function airliner(m) { // (a twin of 34 m)
  const L = [0xf0f0ec, 0x2b4a78];
  hull(m, [[4.6, -0.06, 0.02, 0.02], [4.5, -0.06, 0.16, 0.15], [4.2, -0.02, 0.34, 0.34], [3.75, 0.02, 0.47, 0.48], [3.2, 0.04, 0.53, 0.55], [-1.7, 0.04, 0.53, 0.55], [-2.9, 0.14, 0.42, 0.44], [-3.9, 0.28, 0.24, 0.26], [-4.5, 0.36, 0.08, 0.1], [-4.56, 0.37, 0.01, 0.01]], 20, (k, a) => (k === 2 && Math.sin(a) > 0.32 && Math.sin(a) < 0.8 ? GLASS : k >= 6 && Math.sin(a) > -0.2 ? L[1] : Math.sin(a) < -0.55 ? 0xb9bdbf : L[0]));
  for (const s of [-1, 1]) {
    plate(m, 0xb4b9bb, [s * 0.35, -0.22, 1.15, -0.75, 0.07], [s * 4.5, 0.16, -1.25, -1.62, 0.02]); plate(m, L[1], [s * 4.5, 0.16, -1.25, -1.62, 0.015], [s * 4.62, 0.72, -1.6, -1.82, 0.01]); plate(m, 0xb4b9bb, [s * 0.1, 0.42, -3.35, -4.1, 0.04], [s * 1.66, 0.52, -4.05, -4.42, 0.015]);
    m.at(s * 1.5, 0.95, 0, () => hull(m, [[0.5, -0.42, 0.24, 0.24], [0.3, -0.42, 0.28, 0.28], [-0.3, -0.41, 0.25, 0.25], [-0.75, -0.39, 0.13, 0.13], [-0.95, -0.38, 0.02, 0.02]], 14, (k) => (k > 2 ? DARK : k ? L[1] : 0xc4c8ca)));
    m.at(s * 1.5, 0.95, 0, () => { const p = Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.5236) * 0.235, -0.42 + Math.sin(i * 0.5236) * 0.235, 0.49]); for (let i = 1; i < 11; i++) m.quad(0x1c2022, p[0], p[i], p[i + 1], null); }); m.box(0xb4b9bb, 0.05, 0.2, 0.8, s * 1.5, -0.28, 0.45);
    for (const [z, w] of [[-0.35, 0.16], [-0.62, 0.16]]) m.box(DARK, 0.1, 0.26, 0.24, s * 0.7, -0.86, z).box(DARK, 0.06, 0.26, 0.24, s * 0.56, -0.86, z); m.box(GREY, 0.06, 0.46, 0.07, s * 0.63, -0.72, -0.48);
  }
  m.box(GREY, 0.05, 0.4, 0.05, 0, -0.8, 3.3).box(DARK, 0.16, 0.18, 0.18, 0, -0.88, 3.3); plate(m, L[1], [0, 0.55, -2.95, -4.2, 0.05], [0, 2.1, -4.3, -4.85, 0.02]);
  lights(m, 2.75, -2.05, 34, 0.529, 0.12, 0.065, 0.1); for (const z of [3.0, -2.35]) lights(m, z, z + 0.001, 2, 0.528 - (z < 0 ? 0.035 : 0), -0.08, 0.2, 0.42, 0xd4d6d4);
}

// Down the river, from beyond Roosevelt Bridge, past Lincoln and the Fourteenth Street bridges, on towards the airport: [x, z]
const RIVER = [[-760, -470], [-610, -290], [-505, -120], [-428, 10], [-350, 110], [-250, 195], [-160, 280], [-70, 390], [10, 540], [70, 760]];

/** c: { scene, world, animators, lite } */
export function sky({ scene, world, animators, lite }) {
  if (lite) return;
  const way = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z))), total = way.getLength(), make = (f) => { const m = new Mason(1.3, false); f(m); const g = m.geometry(); g.userData.shared = g.userData.noTwin = true; return g; };
  const body = new THREE.InstancedMesh(make(helicopter), smooth(), 3), top = new THREE.InstancedMesh(make(rotor), smooth(), 3), jet = new THREE.Mesh(make(airliner), smooth());
  for (const [o, n] of [[body, 'dc sky helicopters'], [top, 'dc sky rotors'], [jet, 'dc sky airliner']]) { o.name = n; o.frustumCulled = o === jet; o.visible = false; scene.add(o); }
  const p = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), R = new THREE.Matrix4(), up = new THREE.Matrix4().makeTranslation(0, 1, 0.32), spin = new THREE.Matrix4();
  const S = { what: null, s: 0, wait: 12, turn: 0, fear: 0, jetsLeft: 1 }; let time = 0;
  const flight = (s, dir) => { const u = Math.min(1, Math.max(0, s / total)); way.getPointAt(u, p); way.getTangentAt(u, t); t.multiplyScalar(dir); };
  animators.push({ update(dt) {
    dt = Math.min(dt, 0.1); time += dt;
    if (!S.what) { if ((S.wait -= dt) > 0) return; S.what = S.jetsLeft-- > 0 ? 'jet' : 'file'; if (S.what === 'file') { S.jetsLeft = 2; S.s = total; S.fear = 0; S.run = false; body.visible = top.visible = true; } else { S.s = 0; jet.visible = true; } }
    if (S.what === 'jet') {
      S.s += 21 * dt; if (S.s >= total) { S.what = null; S.wait = 24; jet.visible = false; return; }
      flight(S.s, 1); const u = S.s / total; jet.position.set(p.x, 78 - u * 46, p.z); const x = t.x, z = t.z; flight(S.s + 40, 1); const bank = Math.max(-0.35, Math.min(0.35, (x * t.z - z * t.x) * 1.6)); e.set(0.02, Math.atan2(x, z), bank); jet.quaternion.setFromEuler(e); return;
    }
    S.s -= 12.5 * dt; if (S.s < -60) { S.what = null; S.wait = 20; body.visible = top.visible = false; return; }
    const kp = world?.kaijuPos; if (kp && !S.run) { flight(S.s, -1); if ((kp.x - p.x) ** 2 + (kp.z - p.z) ** 2 < 8100) S.run = true; } if (S.run) S.fear += dt;
    for (let i = 0; i < 3; i++) {
      const s = S.s + i * 13, f = Math.max(0, S.fear - i * 0.5), k = Math.min(1, f / 3); flight(s, -1); const x = t.x, z = t.z; flight(s - 14, -1); const bank = Math.max(-0.4, Math.min(0.4, (x * t.z - z * t.x) * 1.8)), away = k * k * (3 - 2 * k), off = f > 0 ? 34 * away + Math.max(0, f - 3) * 5 : 0; flight(s, -1);
      e.set(0.1 - away * 0.16, Math.atan2(x, z) + away * 0.35, bank - (f > 0 && f < 5 ? Math.sin(Math.min(1, f / 5) * Math.PI) * 0.45 : 0)); q.setFromEuler(e);
      p.set(p.x + z * off, 17 + i * 1.1 + Math.sin(time * 0.9 + i * 2) * 0.35 + away * 16 + Math.max(0, f - 3) * 1.6, p.z - x * off); if (s < 0 || s > total) M.makeScale(0, 0, 0); else M.compose(p, q, one); body.setMatrixAt(i, M); R.multiplyMatrices(M, up).multiply(spin.makeRotationY(time * 19 + i)); top.setMatrixAt(i, R);
    }
    body.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = true;
  } });
  if (world) world.dcSky = S;
}
