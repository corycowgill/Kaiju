// People in a town's streets: at the stalls, in the squares, on benches, strolling up and down a walk; when a kaiju comes near they run.
// They are the festival's nine Meshy characters (tools/build_town_people.py: assets/levels/town_people.bin), every point's place in every
// frame of a stride in one table the vertex shader reads, their picture that of the people in the traffic (fleet.js): no skeletons, one
// draw for each of the nine and for how fine it is, however many there are.
import * as THREE from 'three';
import { groundY, intoHole } from '../groundStand.js';
import { peopleMaterial } from '../fleet.js';
import { cachedFetch } from '../assetCache.js';

let _data = null, _loading = null, _mat = null, _table = null;
const uTime = { value: 0 }, SIZE = 0.76 / 1.72, WIDE = 1024; // (city.js PERSON_H to a man of 1.72 m)

/** Once, before the level is built. */
export function loadTownPeople() {
  return _loading ||= cachedFetch('./assets/levels/town_people.bin').then((b) => {
    const v = new DataView(b), n = v.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), base = 8 + n; let total = 0;
    for (const m of head.models) { m.frames = m.low ? head.frames.length : head.frames.indexOf('run0'); m.first = total; total += m.points * m.frames; }
    const T = new Int16Array(WIDE * Math.ceil(total / WIDE) * 4);
    for (const m of head.models) { let o = base + m.at; m.uv = new Uint16Array(b, o, m.points * 2); o += m.points * 4; m.index = new Uint16Array(b, o, m.corners); o += (m.corners + m.corners % 2) * 2; T.set(new Int16Array(b, o, m.points * m.frames * 4), m.first * 4); }
    const F = {}; head.frames.forEach((k, i) => { const w = k.replace(/\d+$/, ''); (F[w] ||= [i, 0])[1]++; });
    _data = { models: head.models, F, T };
  }).catch((e) => { console.info('town people: none', e?.message || e); _loading = null; });
}

function material() {
  if (_mat) return _mat;
  _table = new THREE.DataTexture(_data.T, WIDE, _data.T.length / 4 / WIDE, THREE.RGBAIntegerFormat, THREE.ShortType); _table.internalFormat = 'RGBA16I'; _table.minFilter = _table.magFilter = THREE.NearestFilter; _table.generateMipmaps = false; _table.unpackAlignment = 1; _table.needsUpdate = true;
  _mat = peopleMaterial().clone(); _mat.name = 'town people'; _mat.userData = { shared: true };
  _mat.onBeforeCompile = (s) => {
    s.uniforms.uFrames = { value: _table }; s.uniforms.uTime = uTime;
    s.vertexShader = `uniform highp isampler2D uFrames; uniform float uTime; attribute vec2 aPoint; attribute vec4 aPose;
      void person(float f, out vec3 p, out vec3 n) { int i = int(aPoint.x + f * aPoint.y + .5); ivec4 q = texelFetch(uFrames, ivec2(i & ${WIDE - 1}, i >> 10), 0); p = vec3(q.xyz) * .001;
        int w = q.w + 32768; vec2 e = vec2(float((w >> 8) - 128), float((w & 255) - 128)) / 127.; n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); n = normalize(n); }
    ` + s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 pA, nA, pB, nB; float fr = aPose.y > 1.5 ? fract(uTime * aPose.w + aPose.z) * aPose.y : 0., f0 = floor(fr), fk = fr - f0;
      person(aPose.x + f0, pA, nA); if (fk > 0.) { person(aPose.x + mod(f0 + 1., aPose.y), pB, nB); pA = mix(pA, pB, fk); nA = normalize(mix(nA, nB, fk) + vec3(0., 1e-4, 0.)); } vec3 objectNormal = nA;`).replace('#include <begin_vertex>', 'vec3 transformed = pA;');
  };
  _mat.customProgramCacheKey = () => 'town-people-1'; return _mat;
}

/** walls(x, z) of a level's buildings: none may be walked through while they stand (bridges and what is low and soft may). */
export function wallsOf(buildings, which = false) { // (which: the building itself)
  const C = new Map(), key = (i, k) => (i + 512) * 4096 + k + 512; for (const b of buildings) { if (b.isBridge || b.bridge || !(b.w > 0) || b.h < 0.4) continue; const r = Math.hypot(b.w, b.d) / 2; for (let i = Math.floor((b.x - r) / 8); i <= Math.floor((b.x + r) / 8); i++) for (let k = Math.floor((b.z - r) / 8); k <= Math.floor((b.z + r) / 8); k++) { const q = key(i, k); if (!C.has(q)) C.set(q, []); C.get(q).push(b); } }
  return (x, z) => { const l = C.get(key(Math.floor(x / 8), Math.floor(z / 8))); if (l) for (const b of l) { if (b.destroyed) continue; const X = x - b.x, Z = z - b.z, o = b.obb; if (o ? Math.abs(X * o.c - Z * o.s) < o.hw + 0.12 && Math.abs(X * o.s + Z * o.c) < o.hd + 0.12 : Math.abs(X) < b.w / 2 + 0.12 && Math.abs(Z) < b.d / 2 + 0.12) return which ? b : true; } return which ? null : false; };
}

const PAINT = [[0.05, 0.12, 0.2], [0.55, 0.06, 0.04], [0.04, 0.3, 0.35], [0.75, 0.73, 0.68], [0.7, 0.35, 0.03]];
const REACH = 150, FINE = 20, FEAR = 30;
export class TownPeople {
  /** walls(x, z): may nobody run there? */
  constructor({ world, lite, walls }) { this.world = world; this.lite = lite; this.walls = walls; this.all = []; this.k = 7; }

  _r() { return (this.k = (this.k * 16807) % 2147483647) / 2147483647; } // (the same people in every player's town)

  /** Someone at x, z looking along ry: pose 'stand' | 'hold' | 'photo' | 'cheer' | 'sit' (y: the seat). */
  add(x, z, ry, pose = 'stand', y = 0.045) { this.all.push({ x, y, z, ry, pose, who: Math.floor(this._r() * 9), s: SIZE * (0.9 + this._r() * 0.17), ph: this._r(), way: null, fear: 0, late: 0.1 + this._r() * 0.9, v: 0.62 + this._r() * 0.3, gone: false }); return this.all[this.all.length - 1]; }

  /** A few together, turned to each other. */
  knot(x, z, n, y) { const a = this._r() * 6.28, R = 0.2 + n * 0.07; for (let i = 0; i < n; i++) { const t = a + i * 6.28 / n + this._r() * 0.4; this.add(x + Math.sin(t) * R, z + Math.cos(t) * R, t + Math.PI + (this._r() - 0.5) * 0.7, this._r() < 0.75 ? 'stand' : 'hold', y); } }

  /** n people up and down a line of points, up to w to either side of it. */
  stroll(P, n, w = 0.5, y = 0.045) {
    const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const way = { P, s, L: s[s.length - 1] };
    for (let i = 0; i < n; i++) { const q = this.add(0, 0, 0, 'walk', y); q.way = way; q.d = this._r() * way.L; q.dir = this._r() < 0.5 ? 1 : -1; q.off = (this._r() * 2 - 1) * w; this._on(q, 0); }
  }

  /** n people on bicycles along a line, both ways or one after the other round again. -> how many */
  ride(P, n, both) { const from = this.all.length; this.stroll(P, n, both ? 0.17 : 0.05, 0.46); for (const q of this.all.slice(from)) { q.pose = 'ride'; q.v = 1.9 + q.ph * 0.9; q.y = 0.06 + 0.4 * q.s / SIZE; q.off = both ? 0.17 : q.off; q.one = !both; if (q.one) q.dir = 1; this._on(q, 0); } return n; }

  _on(q, dt) {
    const { P, s, L } = q.way; q.d += q.dir * q.v * dt; if (q.one && q.d > L) q.d %= L; if (q.d > L || q.d < 0) { q.dir = -q.dir; q.d = Math.max(0, Math.min(L, q.d > L ? 2 * L - q.d : -q.d)); }
    let i = 1; while (i < s.length - 1 && q.d > s[i]) i++; const a = P[i - 1], b = P[i], l = s[i] - s[i - 1] || 1, t = (q.d - s[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    const o = q.pose === 'ride' ? q.off * q.dir : q.off; const x = a[0] + (b[0] - a[0]) * t - dz * o, z = a[1] + (b[1] - a[1]) * t + dx * o;
    if (dt > 0 && !q.on && intoHole(q.x, q.z, x, z)) { if (q.one) { q.d -= q.v * dt; return; } q.dir = -q.dir; q.d += 2 * q.dir * q.v * dt; return; } // (the way is broken there: back again)
    q.x = x; q.z = z; q.ry = Math.atan2(dx * q.dir, dz * q.dir);
  }

  build(scene) {
    if (!_data || !this.all.length || !peopleMaterial()) return 0;
    const g = this.group = new THREE.Group(), n = Array(9).fill(0); for (const q of this.all) n[q.who]++; g.name = 'town people'; this.sets = [[], []];
    for (const m of _data.models) {
      if (this.lite && !m.low) continue; const cap = m.low ? n[m.person - 1] : Math.min(24, n[m.person - 1]), G = new THREE.BufferGeometry(), at = new Float32Array(m.points * 2), uv = new Float32Array(m.points * 2); if (!cap) continue;
      for (let i = 0; i < m.points; i++) { at[i * 2] = m.first + i; at[i * 2 + 1] = m.points; uv[i * 2] = m.uv[i * 2] / 65535; uv[i * 2 + 1] = 1 - (1 + m.uv[i * 2 + 1] / 65535) / 2; } // (the lower half of the traffic's sheet)
      G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.points * 3), 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('aPoint', new THREE.BufferAttribute(at, 2)); G.setIndex(new THREE.BufferAttribute(new Uint16Array(m.index), 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); pose.setUsage(THREE.DynamicDrawUsage); G.setAttribute('aPose', pose);
      const M = new THREE.InstancedMesh(G, material(), cap); M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.count = 0; M.visible = false; M.frustumCulled = false; M.receiveShadow = true; M.castShadow = false; M.name = 'town people'; M.userData.pose = pose; g.add(M); this.sets[m.low][m.person - 1] = M;
    }
    const nb = this.all.reduce((k, q) => k + (q.pose === 'ride'), 0); if (this.bike && nb) { const M = this.bikes = new THREE.InstancedMesh(this.bike.geometry, this.bike.material, nb); M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.setColorAt(0, new THREE.Color(1, 1, 1)); M.instanceColor.setUsage(THREE.DynamicDrawUsage); M.count = 0; M.visible = false; M.frustumCulled = false; M.receiveShadow = true; M.name = 'bicycles'; g.add(M); }
    scene.add(g); this.t = 0; this.far = 0; this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.6); return this.all.length;
  }

  /** Those under a foot: gone; those near run. -> how many */
  hit(x, z, r2) { let n = 0; for (const q of this.all) { if (q.gone) continue; const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (q.left && (q.left[0] - x) ** 2 + (q.left[1] - z) ** 2 < r2) q.left = null; if (d < r2) { q.gone = true; n++; } else if (d < r2 + 700 && !q.fear) q.fear = 9; } return n; }

  _flee(q, k, dt) {
    if (q.on && !q.way) { q.fear = 0; return; } // (standing at a rail up there)
    if (q.on) { const n = (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < 1900; q.fear = n ? 9 : q.fear - dt; const r = q.fear > 0; q.fear = Math.max(0, q.fear); q.pose = r ? 'run' : 'walk'; q.v = r ? 2.6 + q.ph : 0.7; this._on(q, dt); return; } // (on a bridge there is one way to run)
    const dx = q.x - k.x, dz = q.z - k.z, d = Math.hypot(dx, dz) || 1; q.fear = d < FEAR + 14 ? 9 : q.fear - dt;
    if (q.fear <= 0) { q.fear = 0; q.pose = 'stand'; q.way = null; return; } // (out of breath, wherever that is)
    if (q.late > 0) { q.late -= dt; if (d > 9) return; q.late = 0; } if (q.pose !== 'run') { if (q.pose === 'ride') q.left = [q.x, q.z, q.ry]; q.pose = 'run'; q.way = null; q.y = this.ground ? this.ground(q.x, q.z) : 0.045; q.ry = Math.atan2(dx, dz); q.v = 2.7 + q.ph * 1.2; }
    const want = Math.atan2(dx, dz) + Math.sin(uTime.value * 0.7 + q.ph * 40) * 0.5; let a = want - q.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); q.ry += Math.max(-4 * dt, Math.min(4 * dt, a));
    if (this.ground) q.y = this.ground(q.x, q.z); const go = q.v * dt, W = this.walls; if (W(q.x, q.z)) { q.x += Math.sin(q.ry) * go; q.z += Math.cos(q.ry) * go; return; }
    for (const t of q.ph < 0.5 ? [0, 0.7, -0.7, 1.4, -1.4, 2.2] : [0, -0.7, 0.7, -1.4, 1.4, -2.2]) { const r = q.ry + t, X = q.x + Math.sin(r) * 0.55, Z = q.z + Math.cos(r) * 0.55; if (W(X, Z) || intoHole(q.x, q.z, X, Z)) continue; q.x += Math.sin(r) * go; q.z += Math.cos(r) * go; if (t) q.ry = r; return; }
  }

  // (down: left lying on its side)
  _bike(B, q, x, y, z, ry, down) {
    const i = B.count++, a = B.instanceMatrix.array, j = i * 16, k = q.s / SIZE, C = Math.cos(ry) * k, S = Math.sin(ry) * k, c = PAINT[q.who % 5], t = B.instanceColor.array;
    a[j] = down ? 0 : C; a[j + 1] = down ? -k : 0; a[j + 2] = down ? 0 : -S; a[j + 3] = 0; a[j + 4] = down ? C : 0; a[j + 5] = down ? 0 : k; a[j + 6] = down ? -S : 0; a[j + 7] = 0; a[j + 8] = S; a[j + 9] = 0; a[j + 10] = C; a[j + 11] = 0; a[j + 12] = x; a[j + 13] = y; a[j + 14] = z; a[j + 15] = 1; t[i * 3] = c[0]; t[i * 3 + 1] = c[1]; t[i * 3 + 2] = c[2];
  }

  update(dt) {
    if (!this.group || !this.group.parent) return; uTime.value += dt; this.far += dt;
    const w = this.world, v = w.crowdViewPosition || w.kaijuPos, k = w.kaijuPos, far = this.far > 0.5 ? this.far : 0, F = w.viewFrustum instanceof THREE.Frustum ? w.viewFrustum : null, reach = (this.lite ? 60 : REACH) ** 2, S = this.sets, c = this.sphere.center; if (far) this.far = 0; if (!v) return;
    for (const s of S) for (const m of s) if (m) m.count = 0; const B = this.bikes; if (B) B.count = 0;
    for (let i = 0; i < this.all.length; i++) {
      const q = this.all[i]; if (q.on?.destroyed) q.gone = true; if (q.gone) continue; const d2 = (q.x - v.x) ** 2 + (q.z - v.z) ** 2;
      if (k && !q.fear && (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < FEAR * FEAR) q.fear = 9;
      if (q.fear && k) this._flee(q, k, dt); else if (q.way) { if (d2 < reach) this._on(q, dt); else if (far) this._on(q, far); }
      if (q.left && B && B.count < B.instanceMatrix.count && (q.left[0] - v.x) ** 2 + (q.left[1] - v.z) ** 2 < reach) this._bike(B, q, q.left[0], 0.08 + groundY(q.left[0], q.left[1]), q.left[1], q.left[2], true);
      if (d2 > reach) continue; if (F) { c.set(q.x, q.y + 0.4, q.z); if (!F.intersectsSphere(this.sphere)) continue; }
      const y = q.on ? q.y : q.y + groundY(q.x, q.z); let m = d2 + (v.y - y) ** 2 < FINE * FINE && q.pose !== 'run' && q.pose !== 'ride' ? S[0][q.who] : null; if (!m || m.count >= m.instanceMatrix.count) m = S[1][q.who]; if (!m || m.count >= m.instanceMatrix.count) continue;
      const o = m.count++, a = m.instanceMatrix.array, j = o * 16, cs = Math.cos(q.ry) * q.s, sn = Math.sin(q.ry) * q.s, f = _data.F[q.pose], p = m.userData.pose.array;
      a[j] = cs; a[j + 1] = 0; a[j + 2] = -sn; a[j + 3] = 0; a[j + 4] = 0; a[j + 5] = q.s; a[j + 6] = 0; a[j + 7] = 0; a[j + 8] = sn; a[j + 9] = 0; a[j + 10] = cs; a[j + 11] = 0; a[j + 12] = q.x; a[j + 13] = y; a[j + 14] = q.z; a[j + 15] = 1;
      p[o * 4] = f[0]; p[o * 4 + 1] = f[1]; p[o * 4 + 2] = q.ph; p[o * 4 + 3] = f[1] > 1 ? q.v / (q.pose === 'run' ? 1.05 : q.pose === 'ride' ? 2.2 : 0.62) : 0; if (B && q.pose === 'ride' && B.count < B.instanceMatrix.count) this._bike(B, q, q.x, 0.06 + y - q.y, q.z, q.ry, false); // (strides a second: his feet stay where they are put down)
    }
    if (B) { B.visible = B.count > 0; if (B.visible) for (const [b, n] of [[B.instanceMatrix, 16], [B.instanceColor, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, B.count * n); b.needsUpdate = true; } }
    for (const s of S) for (const m of s) if (m) { m.visible = m.count > 0; if (m.visible) for (const [b, n] of [[m.instanceMatrix, 16], [m.userData.pose, 4]]) { b.clearUpdateRanges(); b.addUpdateRange(0, m.count * n); b.needsUpdate = true; } }
  }
}
