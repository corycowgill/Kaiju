// The Roosevelt Island Tramway (1976, renewed 2010): the station on its four columns by Second Avenue, the lattice towers over
// 60th Street and York Avenue and the one on the island, the cables slung between them, and the two red cabins that pass each
// other on the way. A tower that falls brings its cables down, and with them the cabin that hangs there; so does a monster that
// walks into them where they hang low. Line and pylons: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Skin, parkQuarter, skin, fewSeen } from './nycKit.js';

// The supports: [x, z, how high the cables lie on them]. The line runs a metre or two south of 60th Street's lanes.
const A = [318.24, 8.29], B = [405.84, 54.04], L0 = Math.hypot(B[0] - A[0], B[1] - A[1]), DX = (B[0] - A[0]) / L0, DZ = (B[1] - A[1]) / L0, RY = Math.atan2(-DZ, DX);
export const TRAM = { x: A[0] - DX * 1.6, z: A[1] - DZ * 1.6, rot: RY };
const at = (s, v = 0) => [A[0] + DX * s - DZ * v, A[1] + DZ * s + DX * v];
const STOPS = [[0, 3.85], [34.6, 11.6], [L0, 15.3], [172, 11.2], [188, 3.6]], HALF = 0.95, HANG = 2.5, SAG = 0.03;
/** How high the track cables lie at s along the line. */
const lie = (s) => { let i = 0; while (i < STOPS.length - 2 && s > STOPS[i + 1][0]) i++; const [a, h] = STOPS[i], [b, k] = STOPS[i + 1], t = Math.max(0, Math.min(1, (s - a) / (b - a))); return h + (k - h) * t - 4 * SAG * (b - a) * t * (1 - t); };

/** A tower h high to its cables: four legs that lean together, braced, and the wide head the cables run over. */
function tower(h) {
  const q = new Skin(), C = 0xb4b2a8, D = 0x9a988f, b = 0.62 + h * 0.045, t = 0.36, H = h - 0.5, n = Math.round(H / 1.5), P = (k, i) => { const y = H * (1 - (1 - k / n) ** 1.12), r = b + (t - b) * y / H; return [[-1, -1], [1, -1], [1, 1], [-1, 1]][i].map((s) => s * r).flatMap((v, j) => (j ? [y, v] : [v])); };
  for (let i = 0; i < 4; i++) { const f = P(0, i); q.box(0x8f8b82, 0.62, 0.32, 0.62, f[0], 0, f[2]); for (let k = 0; k < n; k++) { const a = P(k, i), c = P(k + 1, i), d = P(k, (i + 1) % 4), e = P(k + 1, (i + 1) % 4); q.limb(C, a, c, 0.075, 0.07, 4); q.limb(D, c, e, 0.035, 0.035, 3); q.limb(D, a, e, 0.03, 0.03, 3); q.limb(D, d, c, 0.03, 0.03, 3); } }
  q.box(C, 0.95, 0.12, 0.95, 0, H, 0).box(C, 0.5, 0.26, 2.9, 0, H + 0.1, 0); for (const s of [-1, 1]) { q.box(0x6f7376, 1.9, 0.13, 0.34, 0, h - 0.16, s * HALF); for (const e of [-1, 1]) q.limb(0x6f7376, [e * 0.92, h - 0.1, s * HALF], [e * 1.25, h - 0.28, s * HALF], 0.05, 0.03, 4); q.limb(D, [0, H - 1.1, s * t * 0.9], [0, H + 0.12, s * 1.3], 0.05, 0.05, 4); q.rail(0x6f7376, [-0.85, s * 1.38], [0.85, s * 1.38], H + 0.36, 0.24, 0.42, { t: 0.02 }); }
  q.box(0xd03028, 0.09, 0.12, 0.09, 0, h + 0.2, 0).box('steel', 0.03, 0.3, 0.03, 0, h - 0.08, 0); return q;
}
/** The station over Second Avenue: a deck on four columns, two bays for the cabins, a roof of tubes over the great wheels. */
function station() {
  const q = new Skin(), K = 0xb0aca2, F = 0x5f7d8c, y = 1.16; // (x: along the line, 1.6 the front edge)
  for (const u of [-1.9, 0.7]) for (const v of [-1.35, 1.35]) { q.cyl(K, 0.24, 0.28, y - 0.2, 10, u, 0, v, true); q.box(K, 0.7, 0.14, 0.7, u, y - 0.26, v); }
  q.box(K, 4.6, 0.2, 4.0, -0.6, y - 0.12, 0).box(0x7d7a72, 4.62, 0.05, 4.02, -0.6, y + 0.03, 0).floor('paving', 4.5, 3.9, -0.6, y + 0.085, 0);
  q.box(0x8a2420, 1.5, 0.05, 0.5, 1.0, y + 0.075, 0); for (const v of [-1.9, 1.9]) q.box('steel', 1.4, 0.05, 0.12, 1.0, y + 0.075, v);
  // walls of glass at the back and the sides, the roof on its tubes
  q.wall('curtain', 3.8, 1.5, -2.86, y + 0.08, 0, -Math.PI / 2, { n: 6, m: 1 }); for (const s of [-1, 1]) { q.wall('curtain', 2.6, 1.5, -1.5, y + 0.08, s * 1.93, s > 0 ? 0 : Math.PI, { n: 4, m: 1 }); q.wall('curtain', 2.6, 1.5, -1.5, y + 0.08, s * 1.91, s > 0 ? Math.PI : 0, { n: 4, m: 1 }); }
  for (const u of [-2.8, -0.8, 1.2]) for (const v of [-1.95, 1.95]) q.limb(F, [u, y, v], [u, 4.1, v], 0.06, 0.06, 6);
  for (const v of [-1.95, 0, 1.95]) for (const h of [3.62, 4.1]) q.limb(F, [-3.0, h, v], [1.6, h, v], 0.05, 0.05, 5); for (let i = 0; i < 6; i++) { const u = -2.8 + i * 0.8; for (const v of [-1.95, 1.95]) { q.limb(F, [u, 3.62, v], [u + 0.4, 4.1, v], 0.028, 0.028, 4); q.limb(F, [u + 0.4, 4.1, v], [u + 0.8, 3.62, v], 0.028, 0.028, 4); } q.limb(F, [u, 4.1, -1.95], [u, 4.1, 1.95], 0.035, 0.035, 4); }
  q.box(0xd5d8d6, 4.9, 0.07, 4.3, -0.65, 4.14, 0).box(0xb5231f, 4.92, 0.3, 0.05, -0.65, 4.2 - 0.32, 2.16).box(0xb5231f, 4.92, 0.3, 0.05, -0.65, 3.88, -2.16).box(0xb5231f, 0.05, 0.3, 4.3, -3.1, 3.88, 0);
  for (const s of [-1, 1]) q.sign('ROOSEVELT ISLAND TRAMWAY', 'red', 0.2, -0.65, 3.93, s * 2.19, s > 0 ? 0 : Math.PI, { w: 4.5 }); q.sign('TRAMWAY', 'red', 0.2, -3.13, 3.93, 0, -Math.PI / 2);
  for (const s of [-1, 1]) { q.add(0x6f7376, new THREE.TorusGeometry(0.42, 0.06, 5, 18), -1.7, 3.3, s * HALF); q.box(0x6f7376, 0.8, 0.09, 0.09, -1.7, 3.26, s * HALF).box(0x6f7376, 0.09, 0.8, 0.09, -1.7, 2.9, s * HALF).box(K, 0.3, 1.6, 0.3, -2.3, y, s * HALF); }
  // the stair to the street, and the lift
  q.steps(0x9b978d, 0.95, y, 2.1, 9, -1.9, 3.05, 0); for (const u of [-2.4, -1.4]) q.limb('steel', [u, y + 0.35, 2.05], [u, 0.35, 4.1], 0.022, 0.022, 4); q.block('curtain', 0.8, 2.7, 0.8, 0.6, 0, 2.45, 0, { n: 2, nd: 2, m: 2, top: 0xb5231f }); return q;
}
/** A cabin for 110: six-sided from the side, red with a white band of letters, glass ends, hung from its carriage by two frames. */
function cabin() {
  const q = new Skin(), R = 0xc3211f, l = 1.22, w = 0.56, G = 'glass', prof = [[-l + 0.2, 0], [l - 0.2, 0], [l, 0.3], [l - 0.24, 0.94], [-l + 0.24, 0.94], [-l, 0.3]]; // (its floor at 0)
  const side = (s, pts, c, e = 0) => { const p = pts.map(([u, y]) => [u, y, s * (w + e)]); q.add(c, quads(p.length === 4 ? [s > 0 ? p : [...p].reverse()] : [s > 0 ? [p[0], p[1], p[2], p[5]] : [p[5], p[2], p[1], p[0]], s > 0 ? [p[5], p[2], p[3], p[4]] : [p[4], p[3], p[2], p[5]]])); };
  for (const s of [-1, 1]) {
    side(s, prof, R); side(s, [[-l + 0.12, 0.4], [l - 0.12, 0.4], [l - 0.3, 0.87], [-l + 0.3, 0.87]], G, 0.006); for (const u of [-0.62, 0, 0.62]) q.box(R, 0.05, 0.5, 0.02, u, 0.38, s * (w + 0.008)); q.box(0x1b1c1f, 2 * l - 0.4, 0.05, 0.02, 0, 0.02, s * (w + 0.004));
    q.sign('ROOSEVELT ISLAND', 'red', 0.2, 0, 0.12, s * (w + 0.014), s > 0 ? 0 : Math.PI, { w: 2 * l - 0.35 });
  }
  const end = (s, a, b, c) => { const f = [[s * a[0], a[1], s * w], [s * a[0], a[1], -s * w], [s * b[0], b[1], -s * w], [s * b[0], b[1], s * w]]; q.add(c, quads([f])); };
  for (const s of [-1, 1]) { end(s, [l - 0.2, 0], [l, 0.3], 0xb9bdbf); end(s, [l, 0.3], [l - 0.24, 0.94], G); for (const v of [-w, -w / 3, w / 3, w]) q.limb('steel', [s * l, 0.3, v], [s * (l - 0.24), 0.94, v], 0.018, 0.018, 4); }
  q.add(0x7a2a26, quads([[[-l + 0.2, 0, -w], [l - 0.2, 0, -w], [l - 0.2, 0, w], [-l + 0.2, 0, w]]])); q.add(0xc9ccce, quads([[[-l + 0.24, 0.94, w], [l - 0.24, 0.94, w], [l - 0.24, 0.94, -w], [-l + 0.24, 0.94, -w]]])); q.box(0x8f9497, 1.2, 0.08, 0.7, 0, 0.94, 0);
  // the hanger: two frames of steel, the carriage and its wheels on the cables
  for (const s of [-1, 1]) { for (const e of [-1, 1]) q.limb('steel', [e * 0.5, 1.0, s * 0.2], [e * 0.13, 2.18, s * 0.14], 0.045, 0.04, 5); q.limb('steel', [-0.3, 1.62, s * 0.18], [0.3, 1.62, s * 0.18], 0.025, 0.025, 4); q.box(0x868c90, 1.7, 0.09, 0.05, 0, HANG - 0.17, s * 0.09); for (let i = 0; i < 8; i++) q.add(0x4a4e52, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8), -0.76 + i * 0.217, HANG - 0.055, s * 0.09, 0, Math.PI / 2); }
  q.add('steel', new THREE.TorusGeometry(0.2, 0.05, 5, 14), 0, 2.22, 0); return q;
}

export function buildTram(c) {
  const { scene, world: W, animators, lite } = c, Q = parkQuarter(c), T = [null];
  T[0] = Q.put('roosevelt_island_tramway', TRAM.x, TRAM.z, RY, [4.8, 4.3, 4.3], station(), { hp: 60, one: false, tint: 0xb0aca2 });
  for (const i of [1, 2, 3]) {
    const [s, h] = STOPS[i], [x, z] = at(s), p = tower(h);
    if (x < c.L.bounds.maxX - 2) T[i] = Q.put('tramway_tower_' + i, x, z, RY, [2.3, 2.3, h], p, { hp: 70, land: null, one: false, tint: 0xb4b2a8 });
    else { const m = p.build().children[0]; m.position.set(x, 0, z); m.rotation.y = RY; m.updateMatrix(); m.matrixAutoUpdate = false; scene.add(m); } // (on the island, past the map's edge)
  }
  Q.done();
  // ---- the cables: two tracks a side of two cables each, and the rope that hauls ----
  const N = lite ? 10 : 18, lines = [[-HALF - 0.09, 0], [-HALF + 0.09, 0], [HALF - 0.09, 0], [HALF + 0.09, 0], ...(lite ? [] : [[-HALF, -0.22], [HALF, -0.22]])], spans = STOPS.length - 1, per = (N + 1) * 3, r = 0.02;
  const S = new Skin().box('iron', 1, 1, 1), src = S.geometry(), u0 = src.attributes.uv.getX(0), v0 = src.attributes.uv.getY(0); src.dispose();
  const nv = spans * lines.length * per, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [], g = new THREE.BufferGeometry();
  const Y = new Float32Array(spans * lines.length * (N + 1)), V = new Float32Array(Y.length), broken = new Array(spans).fill(0);
  let o = 0;
  const point = (j, l, i) => { const [a] = STOPS[j], [b] = STOPS[j + 1], s = a + (b - a) * i / N, [x, z] = at(s, lines[l][0]), k = (j * lines.length + l) * (N + 1) + i; for (let e = 0; e < 3; e++) { const n = (k * 3 + e) * 3, t = e / 3 * Math.PI * 2; pos[n] = x - DZ * Math.cos(t) * r; pos[n + 1] = Y[k] + Math.sin(t) * r; pos[n + 2] = z + DX * Math.cos(t) * r; nor[n] = -DZ * Math.cos(t); nor[n + 1] = Math.sin(t); nor[n + 2] = DX * Math.cos(t); } };
  for (let j = 0; j < spans; j++) for (let l = 0; l < lines.length; l++) for (let i = 0; i <= N; i++) {
    const [a] = STOPS[j], [b] = STOPS[j + 1]; Y[o++] = lie(a + (b - a) * i / N) + lines[l][1]; point(j, l, i);
    if (i < N) { const k = ((j * lines.length + l) * (N + 1) + i) * 3; for (let e = 0; e < 3; e++) { const f = (e + 1) % 3; idx.push(k + e, k + 3 + e, k + f, k + f, k + 3 + e, k + 3 + f); } }
  }
  for (let i = 0; i < nv; i++) { uv[i * 2] = u0; uv[i * 2 + 1] = v0; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const cables = new THREE.Mesh(g, skin()); cables.name = 'tramway cables'; cables.matrixAutoUpdate = false; scene.add(cables);
  // ---- the cabins ----
  const im = new THREE.InstancedMesh(cabin().geometry(), skin(), 2), d = new THREE.Object3D(); im.name = 'tramway cabins'; im.castShadow = !lite; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); fewSeen(c, im, 3, 330);
  const S0 = 1.15, S1 = STOPS[4][0] - 1.2, TRIP = 78, LIE = 14, cab = [-1, 1].map((side) => ({ side, s: 0, y: 0, vy: 0, down: false, roll: 0 }));
  const drop = (j) => { if (j < 0 || j >= spans || broken[j]) return; broken[j] = 1; W?.shake?.(0.2, 0.3); for (const q of cab) if (!q.down && q.s >= STOPS[j][0] && q.s <= STOPS[j + 1][0]) q.down = true; };
  const span = (s) => { let j = 0; while (j < spans - 1 && s > STOPS[j + 1][0]) j++; return j; };
  W?.fellHooks?.push((x, z, R) => { for (const q of cab) { if (q.down) continue; const [a, b] = at(q.s, q.side * HALF); if (Math.hypot(a - x, b - z) < R + 1 && q.y < R * 1.6 + 2) { q.down = true; W.onCarDestroyed?.(); } } });
  let still = 0; const gone = [0, 0, 0, 0];
  animators.push({ update(dt, t) {
    // a support that has gone, or a monster walking into them
    for (let i = 0; i < 4; i++) if (T[i]?.destroyed && !gone[i]) { gone[i] = 1; drop(i - 1); drop(i); broken[i] = 1; if (i) broken[i - 1] = 1; }
    const k = W?.kaijuPos;
    if (k) { const dx = k.x - A[0], dz = k.z - A[1], s = dx * DX + dz * DZ, v = Math.abs(dx * -DZ + dz * DX); if (v < 2.2 && s > 2 && s < STOPS[4][0] && lie(s) < (k.y || 0) + (W.kaijuH || 9) * 0.92 && (k.y || 0) < lie(s)) drop(span(s)); }
    for (let j = 0; j < spans; j++) if (broken[j] > 0 && broken[j] < 5) { // (down they come: from the support that still stands they hang)
      broken[j] += dt; const holdA = !T[j]?.destroyed, holdB = !T[j + 1]?.destroyed, [a] = STOPS[j], [b] = STOPS[j + 1], G = Math.min(dt, 0.05);
      for (let l = 0; l < lines.length; l++) for (let i = 0; i <= N; i++) {
        const n = (j * lines.length + l) * (N + 1) + i, e = Math.min(holdA ? i : 99, holdB ? N - i : 99); if (e === 0) continue;
        const floor = 0.09 + (e === 1 ? 0.6 : 0) + Math.abs(Math.sin(n * 2.4)) * 0.05; V[n] -= 9 * G * (1 - 0.5 / (e + 1)); Y[n] += V[n] * G; if (Y[n] < floor) { Y[n] = floor; V[n] = 0; } point(j, l, i);
      }
      g.attributes.position.needsUpdate = true;
    }
    // there and back: the two pass each other half way
    const p = t % (2 * (TRIP + LIE)), f = p < TRIP ? p / TRIP : p < TRIP + LIE ? 1 : p < 2 * TRIP + LIE ? 1 - (p - TRIP - LIE) / TRIP : 0, ease = f * f * (3 - 2 * f), halt = broken[0] + broken[1] + broken[2] + broken[3] > 0;
    let moving = !halt || !still; if (halt && !still) still = 1;
    for (let i = 0; i < 2; i++) {
      const q = cab[i];
      if (q.down) {
        if (q.y > 0.05 || q.vy) { q.vy -= 9 * Math.min(dt, 0.05); q.y += q.vy * Math.min(dt, 0.05); q.roll = Math.min(0.55, q.roll + dt * 0.5); moving = true; if (q.y <= 0.05) { q.y = 0.05; const [x, z] = at(q.s, q.side * HALF); W?.spawnExplosion?.(new THREE.Vector3(x, 0.6, z), 0.8); if (c.isWater(x, z)) { c.splash?.burst(x, z, 26); q.y = -4; } q.vy = 0; } }
      } else { if (!halt) q.s = q.side < 0 ? S0 + (S1 - S0) * ease : S1 - (S1 - S0) * ease; q.y = lie(q.s) - HANG; }
      const v = q.side * HALF; d.position.set(A[0] + DX * q.s - DZ * v, q.y, A[1] + DZ * q.s + DX * v); d.rotation.set(q.down ? q.roll * q.side : Math.sin(t * 0.9 + i) * 0.006, RY, q.down ? q.roll * 0.3 : 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    }
    if (moving) im.instanceMatrix.needsUpdate = true;
  } });
}
