// Winter Chicago (game.js LEVELS chicago_winter): what the summer city does not have. Its light, the snow in the air, the
// banks the ploughs left along the streets, bulbs in the bare trees and the big tree in Millennium Park. The city itself is
// chicago.js, built with opts.winter; the snow that lies on it is winterSnow.js; the ice, chicago_water.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brokenY } from '../groundStand.js';

// One key of look.js's time of day, held all match (fields as in tokyoLook.js).
// SNOWY DUSK: the sun has just gone, low in the west-south-west behind a lid of cloud; what is left of it is a thin rose light
// from that side. Everything else is blue, and bright for a dusk, because the ground gives the light back. Windows and
// lamps are on.
export const WINTER_LOOK = {
  key: {
    discElev: -1.5, lightElev: 24,
    sun: 0xffc9a8, sunI: 1.15,
    fill: 0xb9c8ee, fillI: 0.7,
    hemiSky: 0xa9b9e2, hemiGround: 0x8f97ad, hemiI: 0.78, // (the ground is white)
    amb: 0x6a78a6, ambI: 0.16,
    haze: 0x8793b4, hazeSun: 0xe0a58f, hazeExp: 2.2, fogD: 0.0016, fogK: 0.009, fogMax: 0.94,
    zen: 0x2b3a66, mid: 0x6c7ba6, glow: 0xffa27a, disc: 0,
    env: [0.62, 0.68, 0.84], fillW: 0xffb898, fillWI: 0.2,
    win: 0xffc27a, winI: 1.15, winFrac: 0.36, glass: 0.45,
    sat: 0.82, val: 0.8, ao: 0.55, shadow: 0.55, groundVar: 0.12,
    unlit: [0.50, 0.53, 0.66],
    cloud: 0xb9b6cc, cloudShade: 0x6a7296, cover: 0.78, stars: 0,
    rimSun: [0xffc4a0, 1.3], rimSky: [0xaac4ff, 1.0], rimI: 1.1, hero: 0.3, flood: 0.5,
    exposure: 1.1, bloomT: 1.0, bloomS: 0.42,
    gradeMix: 0.45, gradeShadow: [0.9, 0.95, 1.08], gradeHigh: [1.04, 1.0, 0.95],
  },
  az: [-0.545, 0.838],
  // game.js statics (hex colours; sky arrays are linear 0..1; bloomK scales the pass's strength)
  statics: {
    bg: 0x8793b4, fog: 0x8793b4, fogDensity: 0.0014,
    hemiSky: 0xa9b9e2, hemiGround: 0x8f97ad, sun: 0xffc9a8, sunI: 1.1, rim: 0xb9c8ee, amb: 0x6a78a6,
    sky: { horizon: [0.45, 0.42, 0.5], midCol: [0.2, 0.26, 0.42], zenith: [0.05, 0.08, 0.2], sunRim: [1.0, 0.7, 0.55] },
    sunOffset: [-95, 77, 146],
    grade: { mix: 0.3, shadow: [0.92, 0.95, 1.06], high: [1.03, 1.0, 0.96] },
    bloomThreshold: 1.0, bloomK: 0.9,
  },
};

const _hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const _noise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return _hash(i, s) * (1 - u) + _hash(i + 1, s) * u; };

// ---------------------------------------------------------------- the snow in the air
const BOX = [130, 76, 130];
/** Flakes in a box that rides with the camera: each stands still in the world and falls by itself (its place is worked out in
 *  the shader, from the time; nothing is sent while it snows). One draw. now(): the world's clock, so it hangs still in a pause
 *  or a hit, falls slowly in slow motion, and a replay runs it back. */
export function makeSnowfall(scene, now, count) {
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const u = { uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uPx: { value: 600 }, uMin: { value: 1.5 } };
  const mat = new THREE.ShaderMaterial({
    name: 'snowfall', uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: `
      attribute vec4 seed;
      uniform vec3 uCam; uniform float uT, uPx, uMin;
      varying float vA;
      void main() {
        const vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
        float k = 0.75 + 0.5 * seed.w, a = seed.w * 41.0;
        vec3 p = seed.xyz * box + vec3(-2.6, -5.2, 1.4) * (k * uT) + vec3(sin(uT * 0.9 * k + a), 0.0, cos(uT * 0.7 * k + a * 1.7)) * 1.1;
        p = mod(p - uCam + box * 0.5, box) - box * 0.5 + uCam;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(-mv.z, 0.1), px = (0.10 + 0.13 * fract(seed.w * 7.3)) * uPx / d;
        gl_PointSize = clamp(px, uMin, uMin * 6.0);
        // (nearer than a few units a flake would be a ball in the face; further off than its own size in pixels, a fainter one)
        vA = smoothstep(2.5, 8.0, d) * (1.0 - smoothstep(40.0, 65.0, d)) * clamp(px / uMin, 0.35, 1.0);
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(0.80, 0.86, 0.96), vA * (1.0 - smoothstep(0.35, 1.0, r)) * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.name = 'snowfall'; pts.frustumCulled = false; pts.matrixAutoUpdate = false; pts.renderOrder = 2;
  pts.userData.kcDerived = true; // (the replay's tape leaves it alone: it follows the clock)
  const size = new THREE.Vector2();
  pts.onBeforeRender = (renderer, s, camera) => {
    if (!renderer) return; // (the smoke test runs the scene's hooks without one)
    const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(size).y;
    u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    u.uT.value = now() || 0;
    u.uPx.value = h * 0.5 * camera.projectionMatrix.elements[5];
    u.uMin.value = Math.max(1.3, h / 620);
    mat.uniformsNeedUpdate = true;
  };
  scene.add(pts);
  return pts;
}

// ---------------------------------------------------------------- the banks along the streets
/** What the ploughs pushed aside: a ridge of snow on the pavement's edge, both sides of every street, broken where another
 *  street or a driveway comes in. roads: [{ kind, width, points }]; on(x, z, pad): on a carriageway; skip(x, z): none there.
 *  Returns geometries, one a tile of the map. */
export function snowBanks(roads, { on, skip, step = 0.8, tile = 300 }) {
  const tiles = new Map();
  const flush = (run) => {
    if (run.length < 4) return;
    const mid = run[run.length >> 1], key = Math.floor(mid.x / tile) + ',' + Math.floor(mid.z / tile);
    let t = tiles.get(key); if (!t) tiles.set(key, t = { pos: [], idx: [] });
    const v0 = t.pos.length / 3, n = run.length;
    run.forEach((q, i) => {
      const end = Math.min(1, Math.min(i, n - 1 - i) / 1.6), s = q.s, h = end * (0.14 + 0.30 * _noise(s * 0.34, q.side) + 0.17 * _noise(s * 1.3 + 5, q.side)), w = 0.40 + 0.42 * _noise(s * 0.21 + 9, q.side) + 0.22 * _noise(s * 0.9, q.side);
      // across: the foot on the road, two points of the crest, the foot on the pavement
      for (const [o, y] of [[-0.10, 0.03], [w * 0.28, h], [w * 0.62, h * 0.86], [w + 0.16, 0.04]]) t.pos.push(q.x + q.nx * o, y, q.z + q.nz * o);
    });
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < 3; k++) {
      const a = v0 + i * 4 + k, b = a + 4;
      if (run[0].side < 0) t.idx.push(a, b, a + 1, a + 1, b, b + 1); else t.idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  };
  for (const r of roads) {
    if (r.kind === 'alley') continue;
    for (const side of [-1, 1]) {
      let run = [], s = _hash(r.points[0][0], r.points[0][1]) * 900;
      for (let i = 0; i + 1 < r.points.length; i++) {
        const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = Math.hypot(bx - ax, bz - az);
        if (l < 0.05) continue;
        const dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz * side, nz = dx * side, n = Math.max(1, Math.round(l / step));
        for (let k = i ? 1 : 0; k <= n; k++) {
          const t = l * k / n, x = ax + dx * t + nx * (r.width / 2 + 0.06), z = az + dz * t + nz * (r.width / 2 + 0.06);
          s += l / n;
          const gap = _noise(s * 0.07, side + 40) > 0.83; // (a driveway, a crossing kept clear)
          if (gap || on(x + nx * 0.3, z + nz * 0.3, 0.12) || skip(x, z)) { flush(run); run = []; continue; }
          run.push({ x, z, nx, nz, s, side });
        }
      }
      flush(run);
    }
  }
  return [...tiles.values()].map(({ pos, idx }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  });
}
/** The banks give way: trodden flat under a foot, and where the street breaks they are lumps of snow with gaps between them. (One
 *  smooth ribbon ran on over the plates and out over the rim of every crater.) list: snowBanks' geometries; four points a step. */
export function breakBanks(list, world) {
  const CELL = 8, NEAR = 5, cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);
  for (const g of list) {
    const pos = g.attributes.position, A = pos.array, was = Float32Array.from({ length: pos.count }, (_, v) => A[v * 3 + 1]); // (as it was heaped up: what follows the ground writes its own heights in there, groundSurface.js LowThings)
    for (let v = 0; v + 3 < pos.count; v += 4) {
      const x = (A[v * 3] + A[v * 3 + 9]) / 2, z = (A[v * 3 + 2] + A[v * 3 + 11]) / 2, k = key(x, z); let c = cells.get(k); if (!c) cells.set(k, c = []);
      c.push({ x, z, v, pos, was, flat: false });
    }
  }
  world?.fellHooks?.push((x, z, r) => {
    const R = r + NEAR, foot = r < 4; // (a blast further off lets them lie)
    for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
      const c = cells.get(cx * 8192 + cz);
      if (c) for (let i = c.length - 1; i >= 0; i--) {
        const q = c[i], d = Math.hypot(q.x - x, q.z - z); if (d > R) continue;
        const torn = brokenY(q.x, q.z) > 0.5; if (!torn && (q.flat || !foot || d > r)) continue;
        const A = q.pos.array, h = _hash(q.x, q.z), g = _hash(q.z, q.x), gap = torn && h < 0.45;
        for (let k = 0; k < 4; k++) {
          const o = (q.v + k) * 3, y = q.was[q.v + k];
          A[o + 1] = gap ? -0.9 : torn && !q.flat ? y * (0.8 + 0.75 * g) : Math.min(y, 0.03 + y * 0.12);
          if (torn && !gap) { A[o] += (g - 0.5) * 0.5; A[o + 2] += (h - 0.72) * 0.9; }
        }
        q.flat = true; if (torn) { c[i] = c[c.length - 1]; c.pop(); }
        q.pos.addUpdateRange(q.v * 3, 12); q.pos.needsUpdate = true;
      }
    }
  });
}

// ---------------------------------------------------------------- lights
let _bulbMat = null;
/** Every bulb there is: unlit, brighter than white, so that the bloom takes hold of it. */
export function bulbMaterial() {
  if (!_bulbMat) { _bulbMat = new THREE.MeshBasicMaterial({ name: 'winter bulbs', vertexColors: true, fog: true }); _bulbMat.userData.shared = true; }
  return _bulbMat;
}
const _tetra = new THREE.TetrahedronGeometry(1, 0), _octa = new THREE.OctahedronGeometry(1, 0);
/** at: [[x, y, z, radius, r, g, b]] -> one geometry of them. */
export function bulbs(at, shape = _tetra) {
  const src = shape.attributes.position, m = src.count, pos = new Float32Array(at.length * m * 3), col = new Float32Array(at.length * m * 3);
  at.forEach(([x, y, z, s, r, g, b], i) => { for (let k = 0; k < m; k++) { const o = (i * m + k) * 3; pos[o] = x + src.getX(k) * s; pos[o + 1] = y + src.getY(k) * s; pos[o + 2] = z + src.getZ(k) * s; col[o] = r; col[o + 1] = g; col[o + 2] = b; } });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.userData.shared = out.userData.noTwin = true;
  return out;
}
export const WARM = [2.6, 1.72, 0.82];
/** Bulbs strung through a bare tree: on the wood itself (its geometry), n of them, in the tree's own units. */
export function treeLights(wood, n, size) {
  const p = wood.attributes.position, at = [];
  for (let i = 0, k = 0; i < n && k < n * 8; k++) {
    const v = Math.floor(_hash(k, 5) * p.count), y = p.getY(v);
    if (y < 1.4) continue;
    const j = (q) => (_hash(k, q) - 0.5) * 0.22;
    at.push([p.getX(v) + j(1), y + j(2), p.getZ(v) + j(3), size * (0.8 + 0.5 * _hash(k, 9)), ...WARM]); i++;
  }
  return bulbs(at);
}

let _tree = null;
/** The big tree: { body, lights } geometries and the body's material, 1 unit tall per unit of `scale`; made once. */
export function christmasTree() {
  if (_tree) return _tree;
  const H = 8.7, R = 2.7, TIERS = 9, SEG = 22, parts = [], lights = [];
  const radiusAt = (y) => R * Math.pow(Math.max(0, 1 - (y - 0.7) / (H - 0.7)), 0.92);
  for (let t = 0; t < TIERS; t++) {
    // a skirt of boughs: its rim ragged and hanging, its top tucked under the one above
    const y0 = 0.7 + (H - 1.2) * t / TIERS, y1 = y0 + (H - 0.7) / TIERS * 1.75, r0 = radiusAt(y0) * 1.06, r1 = radiusAt(y1) * 0.5;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      // (the outer half of a bough lies nearly flat: that is where the snow is)
      const a = (i % SEG) / SEG * Math.PI * 2 + t * 0.7, tip = i % 2 ? 1 : 0.8 - 0.1 * _hash(i % SEG, t), rr = r0 * tip * (0.94 + 0.12 * _hash(i % SEG, t + 20)), dy = (i % 2 ? -0.06 : 0.06) - 0.08 * _hash(i % SEG, t + 9), rm = rr * 0.55 + r1 * 0.45;
      pos.push(Math.cos(a) * rr, y0 + dy, Math.sin(a) * rr, Math.cos(a) * rm, y0 + 0.16 + (rr - rm) * 0.42, Math.sin(a) * rm, Math.cos(a) * r1, y1, Math.sin(a) * r1);
      uv.push(i / SEG, 0, i / SEG, 0.5, i / SEG, 1);
      if (i < SEG) { const v = i * 3; for (const k of [0, 1]) idx.push(v + k, v + k + 1, v + k + 3, v + k + 1, v + k + 4, v + k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    parts.push(g.toNonIndexed());
  }
  const trunk = new THREE.CylinderGeometry(0.3, 0.36, 1.1, 8).translate(0, 0.5, 0).toNonIndexed(), base = new THREE.CylinderGeometry(1.5, 1.7, 0.3, 16).translate(0, 0.12, 0).toNonIndexed();
  for (const g of [trunk, base]) { g.deleteAttribute('normal'); parts.push(g); }
  const body = mergeGeometries(parts); body.computeVertexNormals();
  // Garlands wound round it, and glass balls between them
  const balls = [[2.6, 0.22, 0.16], [2.4, 1.5, 0.3], [0.25, 0.8, 2.6], [0.3, 2.0, 0.45], [2.2, 0.5, 1.9]];
  for (let i = 0, N = 330; i < N; i++) { const u = i / N, y = 0.75 + (H - 1.3) * u, a = u * Math.PI * 2 * 10, r = radiusAt(y) * 1.03 + 0.1; lights.push([Math.cos(a) * r, y + 0.12 * Math.sin(a * 5), Math.sin(a) * r, 0.05 + 0.02 * _hash(i, 3), ...WARM]); }
  for (let i = 0; i < 120; i++) { const u = Math.pow(_hash(i, 61), 1.4), y = 0.8 + (H - 1.7) * u, a = i * 2.39996, r = radiusAt(y) * 1.02 + 0.06; lights.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.1, ...balls[i % balls.length]]); }
  // The star
  const star = [], S = 0.66, c = [3.4, 2.5, 1.0], spike = (a, l) => { for (let k = 0; k < 7; k++) { const f = k / 7; for (const [px, pz] of [[1, 0], [0, 1]]) star.push([Math.cos(a) * l * f * px, H + 0.35 + Math.sin(a) * l * f, Math.cos(a) * l * f * pz, 0.17 * (1 - f) + 0.03, ...c]); } };
  for (let k = 0; k < 5; k++) spike(Math.PI / 2 + k * Math.PI * 0.4, S);
  const g = mergeGeometries([bulbs(lights, _octa), bulbs(star, _octa)]); g.userData.shared = true; body.userData.shared = true;
  const material = new THREE.MeshStandardMaterial({ name: 'winter tree', color: 0x1f4a30, roughness: 0.95, side: THREE.DoubleSide }); material.userData.shared = true;
  return (_tree = { body, lights: g, material });
}
