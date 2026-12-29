// The first visit: one street, one kaiju, playable in seconds, while the game itself is still on its way.
// index.html decides whether it runs (window.__taste, before anything else is asked for) and starts it. It leans on nothing of
// the game's but its key bindings and its models (the phones' copies, on every device): game.js and the city come after it.
// Lessons and their order: firstTasteSteps.js. How a building breaks: firstTasteCut.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createControls, keyLabel } from './controls.js';
import { padFamily, setPadFamily, padName } from './padGlyphs.js';
import { cutBuilding, unsupported, standsOn } from './firstTasteCut.js';
import { createLessons, firstLanguage, texts, FLAG, STEPS } from './firstTasteSteps.js';

const taste = window.__taste, $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches || /[?&]mobile=1/.test(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lang = 'en', stored = null;
try { stored = localStorage.getItem('kaiju_language_v1'); } catch { /* no storage */ }
lang = firstLanguage(stored, navigator.languages || [navigator.language]);
const t = texts(lang), controls = createControls(null);
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (l) => l[Math.floor(Math.random() * l.length)];
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

// ---- the street. A building: file, side (-1 left, 1 right), z of its middle, scale. North is -z; the facades stand at x = 17.
const SIDE = 17, CH = 'buildings/chicago/';
const HOUSES = [
  ['gen_low3_printers_loft', -1, 6, 1], ['gen_low3_brutalist', 1, 6, 1],
  ['gen_low3_deco_shops', -1, -17, 1.25], ['gen_low3_concrete_flats', 1, -24, 1],
  ['gen_low_brick_loft', -1, -45, 1], ['gen_low3_neighborhood_theatre', 1, -48, 1.25],
  ['gen_low3_loop_office', -1, -76, 1], ['gen_low3_glass_store', 1, -74, 1.2],
  ['gen_low3_greystone_shop', -1, -96, 1.3], ['gen_low_terracotta_office', 1, -108, 1],
  ['gen_low3_concrete_flats', -1, -117, 1.1], ['gen_low3_deco_shops', -1, -142, 1.25], ['gen_low3_printers_loft', 1, -142, 1],
];
const TOWER = ['willis_tower', 0, -190, 0.24], TARGET = 3; // (TARGET: the building the lesson points at)
const CARS = [['sedan_red', -5, -13, 0], ['chicago_taxi', 5, -21, 1], ['sedan_red', 5.4, -40, 1], ['chicago_taxi', -5, -66, 0], ['sedan_red', -5.4, -88, 0], ['chicago_taxi', 5, -99, 1], ['sedan_red', -5, -124, 0]];
const BUS = [-4.6, -52], FAR = ['gen_mid_deco_setback', 'aon_center'];

const world = {}, houses = [], cars = [], tanks = [], loose = new Set(), clock = { t: 0, slow: 0, stop: 0 };
let renderer, scene, camera, sun, kaiju, lessons, ended = false, playing = false;

// ---- loading
const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
let got = 0, need = 1;
const bar = () => { const b = $('ft-bar'); if (b) b.style.transform = `scaleX(${Math.min(1, 0.15 + 0.85 * got / need)})`; };
const model = (f) => fetch(`./assets/m/${f}.glb`).then((r) => { if (!r.ok) throw Error(`${r.status} ${f}`); return r.arrayBuffer(); }).then((b) => gltf.parseAsync(b, '')).then((g) => { got++; bar(); return g; });

// ---- buildings in pieces: every piece's place and turn are in two lists of the material, one draw however many fly
const N = 64;
const HOOK = `attribute float aCell; uniform vec4 uT[${N}]; uniform vec4 uQ[${N}];
vec3 cellTurn(vec3 v){ vec4 q = uQ[int(aCell + 0.5)]; return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
function inPieces(mat, uT, uQ) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = { value: uT }; s.uniforms.uQ = { value: uQ };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HOOK}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = cellTurn(normal);')
      .replace('#include <begin_vertex>', 'vec4 cellAt = uT[int(aCell + 0.5)]; vec3 transformed = cellTurn(position * cellAt.w) + cellAt.xyz;');
  };
  mat.customProgramCacheKey = () => 'ft-pieces';
  return mat;
}
/** What is behind the skin: floors, slab over dark room. */
function floorsTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#2b2723'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 46; i++) { g.fillStyle = pick(['#4a3f35', '#3a3a40', '#5b4a38', '#1c1a19']); g.fillRect(rnd(0, 128), rnd(30, 110), rnd(3, 16), rnd(6, 40)); }
  g.fillStyle = '#6d6860'; for (const x of [2, 66]) g.fillRect(x, 0, 7, 128);
  g.fillStyle = '#a39c90'; g.fillRect(0, 0, 128, 22); g.fillStyle = '#7d776d'; g.fillRect(0, 22, 128, 4);
  const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = THREE.SRGBColorSpace; return x;
}
function addHouse(g, [file, side, z, scale]) {
  g.scene.updateMatrixWorld(true);
  const mats = [], tris = [], yaw = side ? -side * Math.PI / 2 : 0, m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  const place = new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale));
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    let k = mats.indexOf(o.material); if (k < 0) k = mats.push(o.material) - 1;
    m.multiplyMatrices(place, o.matrixWorld); nm.getNormalMatrix(m);
    const { position: p, normal: q, uv } = o.geometry.attributes, ix = o.geometry.index, count = ix ? ix.count : p.count;
    for (let i = 0; i + 2 < count; i += 3) tris.push({ mat: k, v: [0, 1, 2].map((e) => { const a = ix ? ix.getX(i + e) : i + e; v.fromBufferAttribute(p, a).applyMatrix4(m); n.fromBufferAttribute(q, a).applyMatrix3(nm).normalize(); return [v.x, v.y, v.z, n.x, n.y, n.z, uv ? uv.getX(a) : 0, uv ? uv.getY(a) : 0]; }) });
  });
  let deep = 0; if (side) for (const e of tris) for (const p of e.v) deep = Math.max(deep, -p[0] * side); // (how far it comes forward)
  const { cells, size } = cutBuilding(tris, { cell: 5, max: N }), uT = [], uQ = [];
  for (let i = 0; i < N; i++) { const c = cells[i]; uT.push(c ? new THREE.Vector4(...c.c, 1) : new THREE.Vector4()); uQ.push(new THREE.Vector4(0, 0, 0, 1)); }
  const house = { file, x: side * (SIDE + deep), z, cells, size, h: 0, uT, uQ, up: cells.map(() => true), left: cells.length, falling: false, group: new THREE.Group() };
  for (const c of cells) { house.h = Math.max(house.h, c.c[1] + size[1] / 2); c.x = house.x + c.c[0]; c.z = z + c.c[2]; }
  const depth = inPieces(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uT, uQ);
  const mesh = (pos, nor, uv, cell, mat) => {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 1));
    b.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, house.h / 2, 0), house.h * 0.6 + 30);
    const o = new THREE.Mesh(b, inPieces(mat, uT, uQ)); o.customDepthMaterial = depth; o.castShadow = o.receiveShadow = true; house.group.add(o);
  };
  mats.forEach((mat, k) => {
    const P = [], Q = [], U = [], C = [];
    cells.forEach((c, i) => { const f = c.skin.get(k); if (f) for (let a = 0; a < f.length; a += 8) { P.push(f[a], f[a + 1], f[a + 2]); Q.push(f[a + 3], f[a + 4], f[a + 5]); U.push(f[a + 6], f[a + 7]); C.push(i); } });
    if (P.length) { const s = mat.clone(); s.side = THREE.DoubleSide; s.transparent = false; s.metalness = Math.min(s.metalness, 0.25); mesh(P, Q, U, C, s); }
  });
  const P = [], Q = [], U = [], C = [], F = 4; // (F: a storey)
  cells.forEach((c, i) => {
    if (!c.core) return; const [x0, y0, z0, x1, y1, z1] = c.core, wy = c.c[1];
    const face = (a, b, d, e, nx, ny, nz) => { for (const p of [a, b, d, a, d, e]) { P.push(...p); Q.push(nx, ny, nz); U.push(ny ? 0.02 * p[0] : (nx ? p[2] : p[0]) / 9, ny ? 0.92 : (p[1] + wy) / F); C.push(i); } };
    face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0); face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0);
    face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1); face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1);
    face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0); face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0);
  });
  mesh(P, Q, U, C, new THREE.MeshStandardMaterial({ map: world.floors, roughness: 0.95 }));
  house.group.position.set(house.x, 0, z); scene.add(house.group); houses.push(house); return house;
}

/** The blocks beyond, out of reach: the same buildings again, one draw for each. */
function around(built) {
  const spots = built.map(() => []); let n = 0;
  for (const side of [-1, 1]) for (let row = 0; row < 5; row++) for (let z = 40 + row * 9; z > -330; z -= 46) spots[(n++ * 7 + row) % (built.length - 1)].push([side * (100 + row * 52), z, side]);
  for (let x = -69; x < 80; x += 46) for (let row = 0; row < 2; row++) spots[(n++ * 5) % (built.length - 1)].push([x + row * 20, -262 - row * 48, 0]);
  const m = new THREE.Matrix4(), turn = new THREE.Matrix4();
  built.forEach((g, i) => { if (spots[i].length) g.scene.traverse((o) => { if (!o.isMesh) return; const c = new THREE.InstancedMesh(o.geometry, o.material, spots[i].length); spots[i].forEach(([x, z, side], q) => c.setMatrixAt(q, m.makeTranslation(x, 0, z).multiply(turn.makeRotationY(-side * Math.PI / 2)).multiply(o.matrixWorld))); c.receiveShadow = true; c.frustumCulled = false; scene.add(c); }); });
}

// ---- breaking
const heap = new Map(), spot = (x, z) => `${Math.round(x / 6)},${Math.round(z / 6)}`;
function release(house, i, vx, vy, vz, wait = 0) {
  if (!house.up[i]) return;
  house.up[i] = false; house.left--;
  const c = house.cells[i];
  loose.add({ house, i, wait, x: c.x, y: c.c[1], z: c.z, vx, vy, vz, s: 1, to: 1, q: new THREE.Quaternion(), w: new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 0.6), rnd(-1, 1)).multiplyScalar(wait ? 0.8 : 2.4), hit: 0 });
}
/** Knock out every piece within r of a point, at most `most` of a building; dx, dz: which way they go. */
function smash(x, y, z, r, dx, dz, force, most = Infinity) {
  let n = 0;
  for (const h of houses) {
    if (!h.left || Math.hypot(h.x - x, h.z - z) > r + 45) continue;
    let mine = 0;
    h.cells.forEach((c, i) => {
      if (!h.up[i] || mine >= most) return;
      const ex = Math.max(0, Math.abs(c.x - x) - h.size[0] / 2), ey = Math.max(0, Math.abs(c.c[1] - y) - h.size[1] / 2), ez = Math.max(0, Math.abs(c.z - z) - h.size[2] / 2);
      if (ex * ex + ey * ey + ez * ez > r * r) return;
      release(h, i, dx * force * rnd(0.6, 1.2) + rnd(-4, 4), rnd(3, 11), dz * force * rnd(0.6, 1.2) + rnd(-4, 4)); mine++;
      crumbs(c.x - dx * 3, c.c[1], c.z - dz * 3, 5, -dx * 8, -dz * 8); if (mine < 7) puff(c.x, c.c[1], c.z, rnd(6, 10), 1.1, DUST);
    });
    if (mine) { n += mine; settle(h, dx, dz); }
  }
  return n;
}
/** What has nothing under it comes down, and a building with a storey gone comes down whole, from there up. */
function settle(h, dx = 0, dz = 0) {
  const up = (i) => h.up[i];
  if (h.falling) return;
  if (standsOn(h.cells, up)) { for (const i of unsupported(h.cells, up)) release(h, i, rnd(-1, 1), 0, rnd(-1, 1), rnd(0.02, 0.2)); return; }
  h.falling = true;
  const all = [], live = []; h.cells.forEach((c, i) => { all[c.j] = (all[c.j] || 0) + 1; live[c.j] = (live[c.j] || 0) + (h.up[i] ? 1 : 0); });
  const j0 = Math.max(0, live.findIndex((l, j) => l < all[j] * 0.5)), lean = rnd(3, 7);
  h.cells.forEach((c, i) => { if (h.up[i]) release(h, i, dx * lean * (c.j / live.length) + rnd(-1.5, 1.5), 0, dz * lean * (c.j / live.length) + rnd(-1.5, 1.5), 0.12 + Math.abs(c.j - j0) * 0.09 + rnd(0, 0.06)); });
  sound('collapse', 1, h.x, h.z); shake(h.h > 60 ? 1.6 : 0.9);
  for (let k = 0; k < 26; k++) puff(h.x + rnd(-1, 1) * h.size[0] * 2, rnd(1, 7), h.z + rnd(-1, 1) * h.size[2] * 2, rnd(16, 30), rnd(2.2, 3.8), DUST, rnd(0, 1.2), rnd(-7, 7), rnd(-7, 7));
  if (playing) lessons.tell('fell');
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function movePieces(dt) {
  for (const p of loose) {
    if (p.wait > 0) { p.wait -= dt; continue; }
    p.vy -= 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += (p.to - p.s) * Math.min(1, dt * 9);
    const w = p.w.length(); if (w > 0.01) p.q.premultiply(_q.setFromAxisAngle(_v.copy(p.w).divideScalar(w), w * dt));
    const key = spot(p.x, p.z), floor = Math.min(p.house.size[1], 5) * 0.28 * p.to + Math.min(5, (heap.get(key) || 0) * 0.35);
    if (p.y < floor && p.vy < 0) {
      p.y = floor;
      if (!p.hit++) { // (it breaks on the street: smaller, and dust)
        p.to = rnd(0.45, 0.72); heap.set(key, (heap.get(key) || 0) + 1);
        if (Math.random() < 0.7) puff(p.x, rnd(1, 5), p.z, rnd(11, 20), rnd(1.4, 2.6), DUST, 0, rnd(-6, 6), rnd(-6, 6));
        crumbs(p.x, 2, p.z, 4, 0, 0); if (Math.random() < 0.12) { sound('stomp', 0.5, p.x, p.z); shake(0.25); }
      }
      p.vy = Math.abs(p.vy) > 9 ? Math.abs(p.vy) * 0.22 : 0; p.vx *= 0.55; p.vz *= 0.55; p.w.multiplyScalar(0.5);
      if (!p.vy && Math.hypot(p.vx, p.vz) < 0.6 && Math.abs(p.to - p.s) < 0.01) loose.delete(p);
    }
    p.house.uT[p.i].set(p.x - p.house.x, p.y, p.z - p.house.z, p.s); p.house.uQ[p.i].copy(p.q);
  }
}

// ---- dust, fire and crumbs: one draw each
const DUST = [0.62, 0.5, 0.39, 0.92], SMOKE = [0.05, 0.045, 0.045, 0.7], FIRE = [1.6, 0.42, 0.07, 0.3], SPARK = [2.4, 1.3, 0.4, 0.1]; // (colour, and how much it covers: under that it only shines)
const PUFFS = touch ? 170 : 320, puffs = [], crumbList = []; let puffAt = 0, crumbAt = 0, puffMesh, crumbMesh;
function makePuffs() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 70; i++) { const a = rnd(0, 6.3), r = rnd(0, 34), s = rnd(10, 28), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = g.createRadialGradient(x, y, 0, x, y, s), l = rnd(150, 255) | 0; q.addColorStop(0, `rgba(${l},${l},${l},.3)`); q.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const quad = new THREE.PlaneGeometry(1, 1), b = new THREE.InstancedBufferGeometry(); b.index = quad.index; b.setAttribute('position', quad.attributes.position); b.setAttribute('uv', quad.attributes.uv);
  for (const [n, k] of [['aPos', 4], ['aCol', 4], ['aRot', 2]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * k), k); a.setUsage(THREE.DynamicDrawUsage); b.setAttribute(n, a); }
  b.instanceCount = 0;
  puffMesh = new THREE.Mesh(b, new THREE.ShaderMaterial({
    uniforms: { map: { value: new THREE.CanvasTexture(c) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aPos; attribute vec4 aCol; attribute vec2 aRot; varying vec2 vUv; varying vec4 vCol; varying float vA; void main(){ vUv = uv; vCol = aCol; float c = cos(aRot.x), s = sin(aRot.x); vec4 p = viewMatrix * vec4(aPos.xyz, 1.0); vA = aRot.y * smoothstep(4.0, 16.0, -p.z); p.xy += mat2(c, s, -s, c) * position.xy * aPos.w; p.z += aPos.w * 0.25; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; varying float vA; void main(){ vec4 m = texture2D(map, vUv); float a = m.a * smoothstep(0.5, 0.3, length(vUv - 0.5)) * vA; gl_FragColor = vec4(vCol.rgb * m.rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * a * max(vCol.a, 0.5), a * vCol.a); }',
  })); puffMesh.frustumCulled = false; puffMesh.renderOrder = 5; scene.add(puffMesh);
  crumbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.7, 1.3), new THREE.MeshStandardMaterial({ roughness: 1 }), touch ? 160 : 320); crumbMesh.frustumCulled = false; crumbMesh.castShadow = !touch;
  const no = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < crumbMesh.count; i++) { crumbMesh.setMatrixAt(i, no); crumbMesh.setColorAt(i, new THREE.Color(pick(['#8d857a', '#a49a8c', '#6f6a64', '#7a4a3a', '#5d6a72']))); }
  scene.add(crumbMesh);
}
function puff(x, y, z, size, life, col, wait = 0, vx = 0, vz = 0, vy = null) { puffs[puffAt] = { x, y, z, size, life, age: -wait, col, vx, vz, vy: vy ?? rnd(1, 4), r: rnd(0, 6), w: rnd(-0.5, 0.5) }; puffAt = (puffAt + 1) % PUFFS; }
function crumbs(x, y, z, n, vx, vz) { for (let i = 0; i < n; i++) { crumbList[crumbAt] = { x: x + rnd(-2, 2), y: y + rnd(-2, 2), z: z + rnd(-2, 2), vx: vx + rnd(-12, 12), vy: rnd(4, 18), vz: vz + rnd(-12, 12), s: rnd(0.4, 1.3), a: rnd(0, 6), w: rnd(-8, 8), on: true }; crumbAt = (crumbAt + 1) % crumbMesh.count; } }
function flash(x, y, z, k) { world.light.position.set(x, y, z); world.glow = Math.max(world.glow || 0, k); }
function boom(x, y, z, s) {
  for (let i = 0; i < 9 * Math.min(2, s); i++) puff(x + rnd(-3, 3) * s, y + rnd(-1, 4) * s, z + rnd(-3, 3) * s, rnd(5, 11) * s, rnd(0.3, 0.7), FIRE, rnd(0, 0.12), rnd(-7, 7), rnd(-7, 7), rnd(4, 12));
  for (let i = 0; i < 6; i++) puff(x + rnd(-3, 3), y + rnd(2, 6), z + rnd(-3, 3), rnd(8, 14) * s, rnd(1.6, 3), SMOKE, rnd(0.1, 0.5), rnd(-3, 3), rnd(-3, 3), rnd(4, 9));
  puff(x, y + 2, z, 26 * s, 0.16, SPARK, 0, 0, 0, 0); crumbs(x, y, z, 12, 0, 0); flash(x, y + 5, z, 2.4 * s);
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
function moveBits(dt) {
  const { aPos, aCol, aRot } = puffMesh.geometry.attributes; let n = 0;
  for (const p of puffs) {
    if (!p || p.age >= p.life) continue;
    p.age += dt; if (p.age < 0 || p.age >= p.life) continue;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6; p.vy *= 1 - dt * 0.9; p.r += p.w * dt;
    const k = p.age / p.life, a = Math.min(1, k * 9) * (1 - k) ** 1.2;
    aPos.setXYZW(n, p.x, p.y, p.z, p.size * (0.55 + k * 0.9)); aCol.setXYZW(n, ...p.col); aRot.setXY(n, p.r, a); n++;
  }
  puffMesh.geometry.instanceCount = n; aPos.needsUpdate = aCol.needsUpdate = aRot.needsUpdate = true;
  let any = false;
  crumbList.forEach((c, i) => {
    if (!c?.on) return; any = true;
    c.vy -= 34 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt;
    if (c.y < c.s * 0.35) { c.y = c.s * 0.35; c.vy = Math.abs(c.vy) * 0.3; c.vx *= 0.6; c.vz *= 0.6; c.w *= 0.5; if (c.vy < 1.2) c.on = false; }
    crumbMesh.setMatrixAt(i, _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.a, c.a * 0.7, 0)), _s.setScalar(c.s)));
  });
  if (any) crumbMesh.instanceMatrix.needsUpdate = true;
  world.glow = Math.max(0, (world.glow || 0) - dt * 7); world.light.intensity = world.glow * 5200;
}
let shaking = 0; const shake = (k) => { if (!calm) shaking = Math.min(2, Math.max(shaking, k)); };

// ---- sound: after the first press, as browsers want it
let ac = null, master = null; const sounds = new Map(), soundFiles = {};
const SOUNDS = { collapse: 'combat-v1/collapse_1', boom: 'combat-v1/explosion_big_1', pop: 'combat-v1/explosion_small_1', crush: 'combat-v1/car_crush_1', punch: 'combat-v1/melee_punch_1', hit: 'combat-v1/hit_1', stomp: 'combat-v1/stomp_1', step: 'footstep_1', beam: 'combat-v1/beam_gorrak_1', shot: 'combat-v1/shoot_tank_1', charge: 'charge_gorrak_1', roar: 'roar_gorrak_1', blast: 'combat-v1/atomic_blast_1' };
const decode = (k, b) => { if (b && ac) ac.decodeAudioData(b.slice(0)).then((d) => sounds.set(k, d)).catch(() => {}); };
function wake() {
  if (ended) return;
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = 0.7; master.connect(g).connect(ac.destination);
    for (const k of Object.keys(soundFiles)) decode(k, soundFiles[k]);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
function sound(name, vol = 1, x = null, z = null) {
  const b = sounds.get(name); if (!b || !ac || ac.state !== 'running') return;
  if (x !== null && kaiju) vol *= clamp(1.25 - Math.hypot(x - kaiju.x, z - kaiju.z) / 220, 0.2, 1);
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rnd(0.9, 1.08); g.gain.value = vol; s.connect(g).connect(master); s.start();
}

// ---- the kaiju
const PUNCH = { at: 0.55, strike: 1.05 }, STOMP = { at: 0.35, strike: 0.95 };
function makeKaiju(g) {
  const root = g.scene; root.scale.setScalar(11.4);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.color.setScalar(2.4); o.material.roughness = 0.82; o.material.metalness = Math.min(o.material.metalness, 0.3); } });
  const mixer = new THREE.AnimationMixer(root), acts = {}, bone = (n) => root.getObjectByName(n);
  for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
  const k = { root, mixer, acts, x: 0, z: 12, yaw: Math.PI, face: Math.PI, speed: 0, now: null, busy: 0, lunge: 0, stride: 0, todo: null, lift: 0, head: bone('Head'), held: null };
  k.play = (name, { fade = 0.18, rate = 1, once = false, at = 0 } = {}) => {
    const a = acts[name]; if (!a) return; if (k.now === a && !once) { a.setEffectiveTimeScale(rate); return; }
    if (k.now !== a) k.now?.fadeOut(fade);
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.setEffectiveTimeScale(rate); a.setEffectiveWeight(1); a.time = at; if (k.now !== a) a.fadeIn(fade); a.play(); k.now = a;
  };
  root.position.set(k.x, 0, k.z); root.rotation.y = k.yaw; scene.add(root); k.play('idle'); return k;
}
/** One strike of a clip: from `at` seconds, so that its moment `strike` comes after `lead`, for `dur` in all. */
function act(name, { at, strike }, lead, dur, fn) { kaiju.play(name, { once: true, at, rate: (strike - at) / lead, fade: 0.08 }); kaiju.busy = dur; kaiju.todo = { t: lead, fn }; }

const input = { x: 0, y: 0, lookX: 0, lookY: 0, sprint: false, held: new Set(), pressed: new Set(), pads: new Set(), looked: -9, device: touch ? 'touch' : 'kb' };
const view = { yaw: 0, pitch: 0.3, dist: 40, at: new THREE.Vector3(), first: true };

function aimTank(max = Infinity) { let best = null, d0 = max; for (const e of tanks) if (e.on && !e.dead) { const d = Math.hypot(e.x - kaiju.x, e.z - kaiju.z); if (d < d0) { d0 = d; best = e; } } return best; }
/** The nearest standing piece low enough to strike, in front if there is one. */
function aimWall(max) {
  let best = null, s0 = Infinity; const fx = Math.sin(kaiju.yaw), fz = Math.cos(kaiju.yaw);
  for (const h of houses) if (h.left && Math.abs(h.z - kaiju.z) < 60) h.cells.forEach((c, i) => {
    if (!h.up[i] || c.c[1] > 26) return; const dx = clamp(kaiju.x, c.x - h.size[0] / 2, c.x + h.size[0] / 2) - kaiju.x, dz = clamp(kaiju.z, c.z - h.size[2] / 2, c.z + h.size[2] / 2) - kaiju.z, d = Math.hypot(dx, dz);
    if (d > max) return; const s = d - 9 * (dx * fx + dz * fz) / (d || 1); if (s < s0) { s0 = s; best = { dx, dz, d }; }
  });
  return best;
}
let swing = 0;
function doSmash() {
  const k = kaiju, tank = aimTank(20), d = tank ? { dx: tank.x - k.x, dz: tank.z - k.z, d: Math.hypot(tank.x - k.x, tank.z - k.z) } : aimWall(27);
  if (d) { k.face = Math.atan2(d.dx, d.dz); k.lunge = clamp(d.d - 7, 0, 18); }
  swing++; sound('punch', 0.8);
  act('punch', PUNCH, 0.24, 0.5, () => {
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), n = smash(k.x + fx * 11, 10 + (swing % 2) * 5, k.z + fz * 11, 6.5, fx, fz, 24);
    for (const e of tanks) if (e.on && !e.dead && Math.hypot(e.x - k.x - fx * 9, e.z - k.z - fz * 9) < 13) killTank(e);
    crushCars(k.x + fx * 10, k.z + fz * 10, 6);
    if (n) { sound('hit', 1); sound('stomp', 0.7); shake(0.7); clock.stop = 0.055; }
  });
}
function doStomp() {
  const k = kaiju; act('stomp', STOMP, 0.34, 0.7, () => {
    sound('stomp', 1); shake(0.9); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; puff(k.x + Math.cos(a) * 8, 1.5, k.z + Math.sin(a) * 8, 9, 1.2, DUST, 0, Math.cos(a) * 26, Math.sin(a) * 26); }
    crushCars(k.x, k.z, 18); smash(k.x, 3, k.z, 15, 0, 0, 0, 3); for (const e of tanks) if (e.on && !e.dead && Math.hypot(e.x - k.x, e.z - k.z) < 18) killTank(e);
  });
}

// ---- cars, the bus, tanks
function addThing(g, x, z, yaw, scale) { const o = g.scene.clone(true); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material.metalness = Math.min(m.material.metalness ?? 0, 0.35); } }); o.position.set(x, 0, z); o.rotation.y = yaw; o.scale.setScalar(scale); scene.add(o); return o; }
function crushCars(x, z, r) {
  for (const c of cars) {
    if (c.flat || c.gone || (c.bus && lessons.index < 4)) continue; // (the bus waits for its lesson)
    const p = c.o.position; if (Math.hypot(p.x - x, p.z - z) >= r) continue;
    c.flat = true; c.o.scale.y *= 0.24; c.o.rotation.z = rnd(-0.08, 0.08); sound('crush', 0.9); shake(0.3); crumbs(p.x, 1.5, p.z, 6, 0, 0); for (let i = 0; i < 3; i++) puff(p.x, 2, p.z, 6, 0.8, SMOKE);
  }
}
function callTank(x, z, stop) { const e = tanks.find((q) => !q.on); if (!e) return; Object.assign(e, { on: true, dead: false, x, z, stop, fire: rnd(2, 3.4), heat: 0 }); e.o.visible = true; }
function killTank(e) {
  if (e.dead) return; e.dead = true; boom(e.x, 3, e.z, 1.3); sound('boom', 1, e.x, e.z); shake(1);
  e.o.traverse((m) => { if (m.isMesh) m.material = world.burnt; }); e.o.rotation.z = rnd(-0.3, 0.3); e.vy = 15; e.y = 0.1; lessons.tell('burnt', tanks.filter((q) => q.on && !q.dead).length);
}
function doGrab() {
  const k = kaiju; if (k.held) { doThrow(); return; }
  let best = null, d0 = 26;
  for (const c of cars) { if (c.gone || c.flat) continue; const d = Math.hypot(c.o.position.x - k.x, c.o.position.z - k.z) - (c.bus ? (lessons.now()?.id === 'grab' ? 18 : 6) : 0); if (d < d0) { d0 = d; best = c; } }
  if (!best) return;
  const p = best.o.position; k.face = Math.atan2(p.x - k.x, p.z - k.z); k.lunge = clamp(Math.hypot(p.x - k.x, p.z - k.z) - 7, 0, 22);
  act('stomp', STOMP, 0.3, 0.55, () => { k.held = best; best.gone = true; k.lift = 0; k.from = p.clone(); sound('crush', 0.8); shake(0.3); crumbs(p.x, 1, p.z, 8, 0, 0); puff(p.x, 1, p.z, 10, 1, DUST); lessons.tell('held'); });
}
function doThrow() {
  const k = kaiju, tank = aimTank(), to = tank ? { x: tank.x, y: 2, z: tank.z } : { x: k.x + Math.sin(k.yaw) * 70, y: 1, z: k.z + Math.cos(k.yaw) * 70 };
  k.face = Math.atan2(to.x - k.x, to.z - k.z); sound('punch', 1);
  act('punch', PUNCH, 0.26, 0.55, () => { const o = k.held?.o; if (!o) return; const p = o.position.clone(), T = clamp(p.distanceTo(_p.set(to.x, to.y, to.z)) / 95, 0.35, 1); world.flying = { o, tank, t: 0, T, p, to }; k.held = null; });
}
function fly(dt) {
  const f = world.flying; if (!f) return; f.t += dt; const q = Math.min(1, f.t / f.T), x = f.tank ? f.tank.x : f.to.x, z = f.tank ? f.tank.z : f.to.z;
  f.o.position.set(f.p.x + (x - f.p.x) * q, f.p.y + (f.to.y - f.p.y) * q + Math.sin(q * Math.PI) * 9, f.p.z + (z - f.p.z) * q); f.o.rotation.x += dt * 9; f.o.rotation.z += dt * 4;
  if (q < 1) return;
  world.flying = null; f.o.position.y = 1.4; f.o.scale.y *= 0.45; f.o.rotation.set(0.1, f.o.rotation.y, 0.15); if (f.tank && !f.tank.dead) killTank(f.tank); else { boom(x, 2, z, 1); sound('pop', 1, x, z); } smash(x, 4, z, 9, 0, 0, 6, 4); lessons.tell('hit');
}
function driveTanks(dt) {
  for (const e of tanks) {
    if (!e.on) continue;
    if (e.dead) { if (e.y > 0) { e.y += e.vy * dt; e.vy -= 34 * dt; e.o.position.y = Math.max(0, e.y); if (e.y <= 0) { crumbs(e.x, 1, e.z, 8, 0, 0); shake(0.4); } } if (Math.random() < dt * 3) puff(e.x, 4, e.z, rnd(6, 10), 2.4, SMOKE, 0, 0, 0, 7); continue; }
    if (e.z < e.stop) e.z += 24 * dt;
    e.o.position.set(e.x, 0, e.z); e.o.rotation.y = turnTo(e.o.rotation.y, Math.atan2(kaiju.x - e.x, kaiju.z - e.z), Math.min(1, dt * 3));
    e.fire -= dt; if (e.fire < 0 && !e.shell) { e.fire = rnd(2.4, 4); e.shell = 0.001; sound('shot', 0.6, e.x, e.z); puff(e.x, 5, e.z + 7, 7, 0.2, FIRE); for (let i = 0; i < 3; i++) puff(e.x, 4, e.z + 5, 8, 1, DUST); }
    if (!e.shell) continue;
    e.shell += dt / 0.55; const q = e.shell, x = e.x + (kaiju.x - e.x) * q, z = e.z + (kaiju.z - e.z) * q; puff(x, 5 + q * 8, z, 3.4, 0.12, SPARK, 0, 0, 0, 0);
    if (q >= 1) { e.shell = 0; for (let i = 0; i < 4; i++) puff(x + rnd(-2, 2), 13 + rnd(-2, 2), z - 3, rnd(4, 7), 0.35, FIRE); puff(x, 13, z - 3, 8, 1, SMOKE); sound('pop', 0.6); shake(0.2); }
  }
}

// ---- the beam: from the mouth at the tank, or wherever the camera looks
const wallAt = (x, y, z, pad = 0) => houses.some((h) => h.left && Math.abs(h.x - x) < 30 && Math.abs(h.z - z) < 30 && h.cells.some((c, i) => h.up[i] && Math.abs(c.x - x) < h.size[0] / 2 + pad && Math.abs(c.c[1] - y) < h.size[1] / 2 + pad / 2 && Math.abs(c.z - z) < h.size[2] / 2 + pad));
function beam(dt) {
  const k = kaiju, go = lessons.has('beam') && input.held.has('beam') && !k.held && k.busy <= 0 && !world.ult; world.jet.visible = world.core.visible = k.beaming = go;
  if (!go) { world.humming = 0; return; }
  const tank = aimTank(130); let yaw = view.yaw + Math.PI, far = 90;
  if (tank) { yaw = Math.atan2(tank.x - k.x, tank.z - k.z); far = Math.hypot(tank.x - k.x, tank.z - k.z); }
  k.face = yaw; k.play('skill1', { rate: 0.35, fade: 0.12 });
  if ((world.humming -= dt) <= 0) { world.humming = 0.8; sound('beam', 0.8); }
  k.head.getWorldPosition(_p); const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), from = _p.clone().add(_v.set(fx * 3.4, 0.6, fz * 3.4)), to = new THREE.Vector3(k.x + fx * far, tank ? 2.5 : 1, k.z + fz * far), dir = to.clone().sub(from), len = dir.length(); dir.divideScalar(len);
  let stop = len; for (let d = 6; d < len; d += 3) if (wallAt(from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d)) { stop = d + 2; break; }
  const end = from.clone().addScaledVector(dir, stop);
  for (const [o, w] of [[world.jet, 1.9], [world.core, 0.95]]) { const s = w * (1 + 0.14 * Math.sin(clock.t * 60)); o.position.copy(from).add(end).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(_v.set(0, 1, 0), dir); o.scale.set(s, stop, s); }
  puff(end.x + rnd(-2, 2), end.y + rnd(-1, 3), end.z + rnd(-2, 2), rnd(7, 12), 0.35, FIRE); if (Math.random() < 0.4) puff(end.x, end.y + 2, end.z, 10, 1.6, SMOKE); flash(end.x, end.y + 4, end.z, 1); shake(0.16);
  world.bite = (world.bite || 0) - dt; if (world.bite <= 0) { world.bite = 0.13; if (stop < len - 0.1) smash(end.x, end.y, end.z, 3.5, fx, fz, 16, 2); crushCars(end.x, end.z, 5); }
  for (const e of tanks) if (e.on && !e.dead && Math.hypot(e.x - end.x, e.z - end.z) < 8 && (e.heat += dt) > 0.45) killTank(e);
}

// ---- the last lesson: a ring of fire that takes the street
function doUlt() {
  if (world.ult) return; const k = kaiju, u = world.ult = { r: -1, x: k.x, z: k.z }; sound('charge', 1); sound('roar', 1);
  act('cheer', { at: 0.05, strike: 0.75 }, 1.1, 2.6, () => {
    u.r = 6; sound('blast', 1); sound('boom', 1); shake(2); clock.slow = calm ? 0 : 0.9; flash(k.x, 14, k.z, 2.2); lessons.tell('ult');
    if (!calm) { const f = $('ft-flash'); f.style.transition = 'none'; f.style.opacity = 0.7; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .7s'; f.style.opacity = 0; })); }
  });
}
function ultMove(dt) {
  const u = world.ult; if (!u) return;
  if (u.r < 0) { const a = rnd(0, 6.283), r = rnd(12, 26); puff(kaiju.x + Math.cos(a) * r, rnd(1, 20), kaiju.z + Math.sin(a) * r, 5, 0.45, FIRE, 0, -Math.cos(a) * r * 1.8, -Math.sin(a) * r * 1.8, 2); flash(kaiju.x, 12, kaiju.z, 1.6); return; }
  if (u.r > 330) { world.ring.visible = false; return; }
  u.r += 105 * dt; world.ring.visible = true; world.ring.position.set(u.x, 0, u.z); world.ring.scale.set(u.r, 26, u.r); world.ring.material.uniforms.k.value = clamp(1.25 - u.r / 300, 0, 1);
  for (let i = 0; i < 5; i++) { const a = rnd(0, 6.283), x = u.x + Math.cos(a) * u.r, z = u.z + Math.sin(a) * u.r; if (Math.abs(x) < 60) puff(x, rnd(1, 8), z, rnd(9, 16), 0.6, i ? FIRE : SMOKE); }
  for (const h of houses) {
    if (!h.left) continue; let n = 0;
    h.cells.forEach((c, i) => { const dx = c.x - u.x, dz = c.z - u.z, d = Math.hypot(dx, dz) || 1; if (!h.up[i] || d > u.r || c.c[1] > 34) return; n++; release(h, i, dx / d * rnd(14, 34), rnd(4, 20), dz / d * rnd(14, 34)); if (n < 5) puff(c.x, c.c[1], c.z, 14, 1.8, DUST); });
    if (n) { settle(h, clamp((h.x - u.x) / 60, -1, 1), clamp((h.z - u.z) / 60, -1, 1)); shake(0.8); }
  }
  crushCars(u.x, u.z, u.r); for (const e of tanks) if (e.on && !e.dead && Math.hypot(e.x - u.x, e.z - u.z) < u.r) killTank(e);
}

// ---- moving
function moveKaiju(dt) {
  const k = kaiju; k.busy -= dt;
  if (k.todo && (k.todo.t -= dt) <= 0) { const f = k.todo.fn; k.todo = null; f(); }
  const l = Math.min(1, Math.hypot(input.x, input.y));
  if (k.busy <= 0 && !world.ult && !k.beaming) {
    if (input.pressed.has('grab') && lessons.has('grab')) doGrab();
    else if (input.pressed.has('melee')) { if (k.held) doThrow(); else doSmash(); }
    else if (input.pressed.has('stomp')) doStomp();
    else if (input.pressed.has('ult') && lessons.has('ult') && !k.held) doUlt();
  }
  const busy = k.busy > 0 || k.beaming, go = busy ? 0 : l * (input.sprint ? 34 : 23);
  k.speed += (go - k.speed) * Math.min(1, dt * 9);
  if (!busy && l > 0.1) k.face = view.yaw + Math.atan2(input.x, input.y);
  k.yaw = turnTo(k.yaw, k.face, Math.min(1, dt * (busy ? 16 : 9)));
  const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), x0 = k.x, z0 = k.z; let by = k.speed * dt;
  if (k.busy > 0 && k.lunge > 0) { const s = Math.min(k.lunge, 70 * dt); k.lunge -= s; by += s; } else k.lunge = 0;
  k.x = clamp(k.x + fx * by, -58, 58); k.z = clamp(k.z + fz * by, -215, 28);
  const R = 5.2; // (what stands is a wall)
  for (const h of houses) if (h.left && Math.abs(h.x - k.x) < 40 && Math.abs(h.z - k.z) < 40) h.cells.forEach((c, i) => {
    if (!h.up[i] || c.c[1] - h.size[1] / 2 > 12) return; const a = h.size[0] / 2, b = h.size[2] / 2, qx = clamp(k.x, c.x - a, c.x + a), qz = clamp(k.z, c.z - b, c.z + b), ex = k.x - qx, ez = k.z - qz, d = Math.hypot(ex, ez);
    if (d >= R) return; if (d > 0.01) { k.x = qx + ex / d * R; k.z = qz + ez / d * R; } else k.x += (h.x > 0 ? -1 : 1) * 12 * dt;
  });
  if (!busy) {
    const went = Math.hypot(k.x - x0, k.z - z0); if (went) lessons.tell('walk', went);
    if ((k.stride += went) > 11) { k.stride = 0; sound('step', 1); shake(0.13); puff(k.x + rnd(-2, 2), 0.8, k.z + rnd(-2, 2), 6, 0.8, DUST); }
    crushCars(k.x, k.z, 5.5);
    if (k.speed > 25) k.play('run', { rate: 0.55 }); else if (k.speed > 2) k.play('walk', { rate: k.speed / 23 * 2.6 }); else k.play('idle', { fade: 0.3 });
  }
  k.root.position.set(k.x, 0, k.z); k.root.rotation.y = k.yaw; k.mixer.update(dt);
  if (k.held) { const o = k.held.o, at = _p.set(k.x + fx * 2, 23, k.z + fz * 2); if (k.lift < 1) k.lift = Math.min(1, k.lift + dt * 4); o.position.lerpVectors(k.from, at, k.lift); o.position.y += Math.sin(clock.t * 3) * 0.3; o.rotation.set(0, k.yaw + Math.PI / 2, 0.06); }
}
const _look = new THREE.Vector3();
function moveCamera(dt) {
  const k = kaiju, still = clock.t - input.looked > 1.4;
  view.yaw -= input.lookX; view.pitch = clamp(view.pitch + input.lookY, 0.05, 0.85); input.lookX = input.lookY = 0;
  if (still && !world.ult) { // (hands off the camera: it comes round behind the kaiju, or shows what the lesson is about)
    const goal = world.goal?.(), near = goal && Math.hypot(goal.x - k.x, goal.z - k.z);
    if (goal && near < 90) view.yaw = turnTo(view.yaw, Math.atan2(goal.x - k.x, goal.z - k.z) + Math.PI + 0.2, Math.min(1, dt * 1.1 * clamp(near / 25, 0.15, 1)));
    else if (k.speed > 4 && Math.abs(input.x) > 0.2) view.yaw = turnTo(view.yaw, k.yaw + Math.PI, dt * 0.8);
    view.pitch += (0.28 - view.pitch) * dt;
  }
  if (world.ult && world.ult.r > 0) { view.pitch += (0.42 - view.pitch) * dt * 1.6; view.dist += (74 - view.dist) * dt * 1.5; }
  const cp = Math.cos(view.pitch), bx = Math.sin(view.yaw) * cp, by = Math.sin(view.pitch), bz = Math.cos(view.yaw) * cp;
  let d = view.dist; const side = world.ult ? 0 : 9 * Math.min(1, camera.aspect ** 2); _look.set(k.x + Math.cos(view.yaw) * side, 16, k.z - Math.sin(view.yaw) * side); // (over its shoulder: what it does is in the picture)
  for (let q = 8; q < d; q += 2) if (wallAt(_look.x + bx * q, 16 + by * q, _look.z + bz * q, 1.5)) { d = Math.max(16, q - 1); break; }
  view.now = view.first ? d : view.now + (d - view.now) * Math.min(1, dt * (d < view.now ? 14 : 3));
  _p.set(_look.x + bx * view.now, Math.max(3, 16 + by * view.now), _look.z + bz * view.now);
  view.at.lerp(_look, view.first ? 1 : Math.min(1, dt * 10)); camera.position.lerp(_p, view.first ? 1 : Math.min(1, dt * 12)); view.first = false;
  camera.lookAt(view.at);
  if (shaking > 0) { const s = shaking * shaking * 0.9 + shaking * 0.25; camera.position.x += rnd(-s, s); camera.position.y += rnd(-s, s); camera.rotation.z += rnd(-s, s) * 0.008; shaking = Math.max(0, shaking - dt * 2.4); }
  sun.position.set(k.x - 60, 78, k.z + 46); sun.target.position.set(k.x, 0, k.z - 20); sun.target.updateMatrixWorld();
}

// ---- what is on the page
const CSS = `#first-taste canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
#ft-flash{position:absolute;inset:0;background:#ffe7c0;opacity:0;pointer-events:none}
#ft-say{position:absolute;left:50%;bottom:max(7vh,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:16px;padding:12px 24px 12px 14px;background:rgba(12,9,8,.78);border-left:5px solid #ff6a2b;font:400 34px/1 'Bebas Neue','Noto Sans JP',sans-serif;letter-spacing:.05em;white-space:nowrap;pointer-events:none;transition:opacity .25s}
#ft-say.new{animation:ft-in .35s ease-out}@keyframes ft-in{from{transform:translate(-50%,26px);opacity:0}}
#ft-keys{display:flex;gap:5px}#ft-keys b{min-width:42px;height:42px;padding:0 10px;display:grid;place-items:center;border-radius:7px;background:#f4ead8;color:#17100d;font:700 20px/1 'Noto Sans JP',sans-serif;letter-spacing:0;box-shadow:0 4px 0 #a08c70}
#ft-dots{position:absolute;left:50%;bottom:calc(max(7vh,env(safe-area-inset-bottom)) - 18px);transform:translateX(-50%);display:flex;gap:7px;pointer-events:none}#ft-dots i{width:26px;height:4px;background:rgba(255,255,255,.28)}#ft-dots i.on{background:#ff6a2b}
#ft-mark{position:absolute;left:0;top:0;width:0;height:0;border:19px solid transparent;border-top:27px solid #ffd24a;border-bottom:0;filter:drop-shadow(0 2px 3px #000);pointer-events:none;display:none;will-change:transform}
.ft-btn{position:absolute;display:none;place-items:center;border-radius:50%;border:3px solid rgba(255,255,255,.7);background:rgba(20,14,12,.55);color:#fff;font:400 20px/1 'Bebas Neue','Noto Sans JP',sans-serif;letter-spacing:.05em;touch-action:none}.ft-btn.on{display:grid}.ft-btn.now{border-color:#ffd24a;background:rgba(255,106,43,.75);animation:ft-beat 1s infinite}.ft-btn.down{background:#ff6a2b}@keyframes ft-beat{50%{box-shadow:0 0 0 12px rgba(255,210,74,.28)}}
#ft-stick{position:absolute;left:max(34px,env(safe-area-inset-left));bottom:34px;width:128px;height:128px;border-radius:50%;border:3px solid rgba(255,255,255,.55);background:rgba(20,14,12,.35);pointer-events:none;display:none}#ft-stick i{position:absolute;left:37px;top:37px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.8)}
#first-taste.touch #ft-stick{display:block}#first-taste.touch #ft-say{bottom:auto;top:max(16px,env(safe-area-inset-top));font-size:26px;padding:12px 18px}#first-taste.touch #ft-keys{display:none}#first-taste.touch #ft-dots{bottom:auto;top:calc(max(16px,env(safe-area-inset-top)) + 58px)}
#ft-end{position:absolute;inset:0;z-index:4;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;background:linear-gradient(rgba(12,6,4,.25),rgba(12,6,4,.8));padding:20px}#ft-end h1{font:400 clamp(44px,9vw,112px)/.95 'Bebas Neue','Noto Sans JP',sans-serif;letter-spacing:.02em;text-wrap:balance}#ft-end p{font:700 clamp(16px,2.2vw,24px)/1.4 'Noto Sans JP',sans-serif;color:#ffd9b8}
#ft-play{margin-top:14px;min-height:64px;padding:0 46px;border:0;background:#ff6a2b;color:#17100d;font:400 36px/1 'Bebas Neue','Noto Sans JP',sans-serif;letter-spacing:.06em;cursor:pointer}#ft-play:hover,#ft-play:focus-visible{background:#ffd24a;outline:none}
@media (max-width:640px){#ft-say{font-size:22px;white-space:normal;width:max-content;max-width:calc(100vw - 28px)}#first-taste.touch #ft-say{top:calc(max(16px,env(safe-area-inset-top)) + 58px)}#first-taste.touch #ft-dots{top:calc(max(16px,env(safe-area-inset-top)) + 116px)}}
@media (prefers-reduced-motion:reduce){#ft-say.new,.ft-btn.now{animation:none}}`;
let el, shown = null, padNow = '';
const BUTTONS = [['melee', 104, 26, 26], ['grab', 78, 142, 24], ['beam', 78, 128, 112], ['ult', 78, 26, 142]]; // act, size, right, bottom
function makePage() {
  el = $('first-taste'); const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); el.lang = lang;
  $('ft-skip').textContent = t('SKIP'); $('ft-skip').onclick = (e) => { e.stopPropagation(); finish(true); };
  const d = document.createElement('div');
  d.innerHTML = `<div id="ft-flash"></div><div id="ft-mark"></div><div id="ft-dots" style="opacity:0">${STEPS.map(() => '<i></i>').join('')}</div><div id="ft-say" role="status" aria-live="polite" style="opacity:0"><span id="ft-keys"></span><span id="ft-line"></span></div><div id="ft-stick"><i></i></div><div id="ft-end"><h1></h1><p></p><button id="ft-play" type="button"></button></div>`;
  el.append(...d.children);
  for (const [a, s, r, b] of BUTTONS) { const q = document.createElement('div'); q.className = 'ft-btn'; q.dataset.act = a; q.setAttribute('role', 'button'); q.textContent = t(STEPS.find((e) => e.act === a).label); q.style.cssText = `width:${s}px;height:${s}px;right:calc(${r}px + env(safe-area-inset-right));bottom:calc(${b}px + env(safe-area-inset-bottom))`; el.append(q); }
  $('ft-end').querySelector('h1').textContent = t('THAT WAS ONE STREET'); $('ft-end').querySelector('p').textContent = t('SIX CITIES ARE WAITING'); $('ft-play').textContent = t('PLAY THE GAME'); $('ft-play').onclick = () => leave();
}
/** The line of the lesson, with the key, pad button or touch button that does it. */
function say() {
  const s = lessons.now(), box = $('ft-say'), touching = input.device === 'touch', fresh = shown !== s?.id; shown = s?.id;
  el.classList.toggle('touch', touching); $('ft-dots').style.opacity = box.style.opacity = s ? 1 : 0;
  document.querySelectorAll('#ft-dots i').forEach((d, i) => d.classList.toggle('on', i < lessons.index));
  for (const b of el.querySelectorAll('.ft-btn')) { const a = b.dataset.act; b.classList.toggle('on', touching && !!s && lessons.has(a)); b.classList.toggle('now', !!s && s.act === a); if (a === 'grab') b.textContent = t(kaiju.held ? 'THROW' : 'GRAB'); }
  if (!s) return;
  const pad = input.device === 'pad', key = (a) => keyLabel(controls.kb(a)[0] ?? controls.kb(a)[1]);
  const keys = s.act ? [pad ? padName(controls.padFirst(s.act)) : key(s.act)] : pad ? ['LS'] : ['fwd', 'left', 'back', 'right'].map(key);
  $('ft-keys').replaceChildren(...keys.map((k) => { const b = document.createElement('b'); b.textContent = k; return b; })); $('ft-line').textContent = t(s.say);
  if (fresh) { box.classList.remove('new'); void box.offsetWidth; box.classList.add('new'); }
}
function mark() { // (the arrow over what the lesson is about; at the edge of the picture when it is out of it)
  const g = world.goal?.(), m = $('ft-mark'); if (!g || !playing || world.ult) { m.style.display = 'none'; return; }
  _p.set(g.x, g.y, g.z).project(camera); const W = innerWidth, H = innerHeight, back = _p.z > 1; let x = (back ? -_p.x : _p.x) * W / 2 + W / 2, y = back ? H * 0.5 : -_p.y * H / 2 + H / 2;
  x = back ? (x > W / 2 ? W - 60 : 60) : clamp(x, 50, W - 50); y = clamp(y, H * 0.2, H * 0.72) + (calm ? 0 : Math.sin(clock.t * 6) * 7);
  m.style.display = 'block'; m.style.transform = `translate(${x - 19}px,${y - 27}px)`;
}

// ---- hands
const ACTS = ['melee', 'stomp', 'grab', 'beam', 'ult'], downKeys = new Set(), touches = new Map(), over = new AbortController();
const on = (o, n, f, opt = {}) => o.addEventListener(n, f, { signal: over.signal, ...opt });
const device = (d) => { if (input.device !== d) { input.device = d; if (playing) say(); } };
function press(a) { if (playing) { input.pressed.add(a); input.held.add(a); } }
function code(c, down) {
  for (const a of ACTS) if (controls.kb(a).includes(c)) { if (down) press(a); else input.held.delete(a); }
  if (down) downKeys.add(c); else downKeys.delete(c);
}
function hands() {
  // (every key stops here: the game may already be waking up underneath)
  on(window, 'keydown', (e) => {
    if (e.metaKey || e.ctrlKey || /^F\d+$/.test(e.code)) return;
    e.stopImmediatePropagation();
    if (world.card) { if (!e.repeat && document.activeElement !== $('ft-play') && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); leave(); } return; }
    if (e.code === 'Escape') { finish(true); return; }
    if (document.activeElement === $('ft-skip') && e.code === 'Enter') return;
    if (e.code !== 'Tab') e.preventDefault(); if (e.repeat) return; wake(); device('kb'); code(e.code, true);
  }, { capture: true });
  on(window, 'keyup', (e) => { if (!world.card) e.stopImmediatePropagation(); code(e.code, false); }, { capture: true });
  on(window, 'blur', () => { downKeys.clear(); input.held.clear(); });
  on(el, 'contextmenu', (e) => e.preventDefault());
  on(el, 'mousedown', (e) => {
    if (e.sourceCapabilities?.firesTouchEvents || e.target.closest('button') || world.card) return;
    e.preventDefault(); $('ft-skip').blur(); wake(); device('kb');
    if (!document.pointerLockElement) try { renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* the mouse still looks */ }
    code(`Mouse${e.button}`, true);
  });
  on(window, 'mouseup', (e) => code(`Mouse${e.button}`, false));
  on(window, 'mousemove', (e) => { if (!playing || touches.size || e.sourceCapabilities?.firesTouchEvents) return; const x = clamp(e.movementX || 0, -120, 120), y = clamp(e.movementY || 0, -120, 120); input.lookX += x * 0.0026; input.lookY += y * 0.0022; if (Math.abs(x) + Math.abs(y) > 2) input.looked = clock.t; });
  on(el, 'touchstart', (e) => {
    if (world.card || e.target.closest('button')) return; e.preventDefault(); wake(); device('touch');
    for (const c of e.changedTouches) {
      const b = document.elementFromPoint(c.clientX, c.clientY)?.closest('.ft-btn');
      if (b) { b.classList.add('down'); touches.set(c.identifier, { b }); press(b.dataset.act); }
      else if (c.clientX < innerWidth * 0.45 && ![...touches.values()].some((q) => q.stick)) { const s = $('ft-stick'); s.style.left = `${c.clientX - 64}px`; s.style.bottom = `${innerHeight - c.clientY - 64}px`; touches.set(c.identifier, { stick: true, x: c.clientX, y: c.clientY, dx: 0, dy: 0 }); }
      else touches.set(c.identifier, { look: true, x: c.clientX, y: c.clientY });
    }
  }, { passive: false });
  on(window, 'touchmove', (e) => {
    for (const c of e.changedTouches) {
      const q = touches.get(c.identifier); if (!q) continue;
      if (q.stick) { const dx = (c.clientX - q.x) / 50, dy = (c.clientY - q.y) / 50, l = Math.max(1, Math.hypot(dx, dy)); q.dx = dx / l; q.dy = dy / l; $('ft-stick').firstElementChild.style.transform = `translate(${q.dx * 42}px,${q.dy * 42}px)`; }
      else if (q.look) { input.lookX += (c.clientX - q.x) * 0.006; input.lookY += (c.clientY - q.y) * 0.004; q.x = c.clientX; q.y = c.clientY; input.looked = clock.t; }
    }
  }, { passive: false });
  const up = (e) => { for (const c of e.changedTouches) { const q = touches.get(c.identifier); if (!q) continue; touches.delete(c.identifier); if (q.b) { q.b.classList.remove('down'); input.held.delete(q.b.dataset.act); } if (q.stick) $('ft-stick').firstElementChild.style.transform = ''; } };
  on(window, 'touchend', up); on(window, 'touchcancel', up); on(window, 'resize', size);
}
function readHands(dt) {
  const kb = (a) => controls.kb(a).some((c) => c && downKeys.has(c)); input.x = (kb('right') ? 1 : 0) - (kb('left') ? 1 : 0); input.y = (kb('back') ? 1 : 0) - (kb('fwd') ? 1 : 0); input.sprint = kb('sprint');
  for (const q of touches.values()) if (q.stick) { input.x = q.dx; input.y = q.dy; }
  let pads = []; try { pads = navigator.getGamepads?.() || []; } catch { /* not allowed here */ }
  for (const p of pads) {
    if (!p?.connected || p.axes.length < 2) continue;
    const dead = (v = 0) => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8), [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => dead(p.axes[i])), hold = (i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4);
    if (lx || ly || rx || ry || p.buttons.some((_, i) => hold(i))) { const f = padFamily(p.id); setPadFamily(f); if (padNow !== f && playing) { padNow = f; input.device = 'pad'; say(); } device('pad'); }
    if (lx || ly) { input.x = lx; input.y = ly; }
    if (rx || ry) { input.lookX += rx * dt * 2.6; input.lookY += ry * dt * 1.5; input.looked = clock.t; }
    if (controls.pad('sprint')?.some((b) => b !== null && hold(b))) input.sprint = true;
    for (let i = 0; i < p.buttons.length; i++) {
      const id = `${p.index}:${i}`, h = hold(i), a = ACTS.find((q) => controls.pad(q)?.includes(i));
      if (!h) { if (input.pads.delete(id) && a) input.held.delete(a); continue; }
      if (input.pads.has(id)) continue; input.pads.add(id); wake();
      if (world.card) { if (i === 0 || i === 9) { leave(); return; } } else if (i === 9) { finish(true); return; } else if (a) press(a);
    }
  }
}

// ---- the lessons' staging: world.goal is what the arrow and the idle camera turn to
function onStep(s) {
  sound('hit', 0.5); say(); world.goal = null;
  if (s) stage(s.id); else setTimeout(() => finish(false), 6200);
}
function stage(id) {
  const k = kaiju, far = k.z < -110, road = far ? -172 : clamp(k.z - 50, -158, 0);
  if (id === 'move') { const z = k.z - 34; world.goal = () => ({ x: 0, y: 27, z }); }
  if (id === 'smash') { const h = houses.filter((q) => q.left && !q.falling && q.z < k.z + 6).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z + 14) - Math.hypot(b.x - k.x, b.z - k.z + 14))[0] || houses[TARGET], x = Math.sign(h.x) * SIDE; world.goal = () => ({ x, y: Math.min(h.h, 24), z: h.z }); }
  if (id === 'grab') { const p = cars.find((q) => q.bus).o.position; if (Math.hypot(p.x - k.x, p.z - k.z) > 42) p.set(-4.6, 0, clamp(k.z - 26, -165, 0)); world.goal = () => ({ x: p.x, y: 8, z: p.z }); }
  if (id === 'throw') { callTank(4, road - 45, road); world.goal = () => { const e = aimTank(); return e && { x: e.x, y: 10, z: e.z }; }; }
  if (id === 'beam') { callTank(-6, road - 40, road); callTank(6, road - 52, road - 9); world.goal = () => { const e = aimTank(); return e && { x: e.x, y: 10, z: e.z }; }; if (tanks.length && !aimTank()) lessons.tell('burnt', 0); }
}

// ---- the scene
function ground() {
  const paint = (w, h, f, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rx, ry); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  const speck = (g, w, h, n, a, b) => { for (let i = 0; i < n; i++) { const l = rnd(a, b) | 0; g.fillStyle = `rgba(${l},${l},${l - 4},.35)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4)); } };
  const road = paint(512, 1024, (g) => { // (34 by 40 units: walk, kerb, road, kerb, walk)
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, 512, 1024); speck(g, 512, 1024, 5000, 100, 175); g.strokeStyle = 'rgba(60,56,50,.5)'; g.lineWidth = 2;
    for (let y = 0; y < 1024; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } for (const x of [48, 464]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
    g.fillStyle = '#b8b2a6'; g.fillRect(98, 0, 316, 1024); g.fillStyle = '#3a3a3c'; g.fillRect(106, 0, 300, 1024); g.save(); g.beginPath(); g.rect(106, 0, 300, 1024); g.clip(); speck(g, 512, 1024, 9000, 30, 95);
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(24,24,26,.35)'; g.fillRect(rnd(110, 380), rnd(0, 1000), rnd(14, 60), rnd(20, 130)); }
    g.strokeStyle = 'rgba(16,16,17,.7)'; for (let i = 0; i < 8; i++) { let x = rnd(110, 400), y = rnd(0, 1024); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += rnd(-16, 16), y += rnd(5, 26)); g.stroke(); } g.restore();
    g.fillStyle = '#c9982e'; g.fillRect(250, 0, 4, 1024); g.fillRect(258, 0, 4, 1024); g.fillStyle = 'rgba(230,226,215,.8)'; for (const x of [180, 330]) for (let y = 30; y < 1024; y += 256) g.fillRect(x, y, 5, 110);
  }, 1, 6);
  const flat = (w, d, tex, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96 })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; scene.add(m); };
  flat(34, 240, road, 0.03, -52);
  flat(900, 1100, paint(256, 256, (g) => { g.fillStyle = '#77736c'; g.fillRect(0, 0, 256, 256); speck(g, 256, 256, 3000, 85, 150); g.strokeStyle = 'rgba(50,46,42,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }, 90, 110), 0, -160);
}
function makeScene() {
  const cv = document.createElement('canvas'); cv.tabIndex = -1; el.prepend(cv);
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !touch, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  world.ratio = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75);
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd9a27c, 120, 620); camera = new THREE.PerspectiveCamera(58, 1, 0.6, 1400);
  scene.add(new THREE.HemisphereLight(0xc4d0ee, 0x7d6654, 2.1)); sun = new THREE.DirectionalLight(0xffc991, 3.4); sun.castShadow = true;
  const sc = sun.shadow; sc.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sc.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 260 }); sc.bias = -0.0006; sc.normalBias = 0.18; scene.add(sun, sun.target);
  world.light = new THREE.PointLight(0xff8a3c, 0, 90, 1.7); scene.add(world.light);
  world.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 n = normalize(d); float h = clamp(n.y, 0.0, 1.0); vec3 c = mix(vec3(0.70, 0.36, 0.21), vec3(0.42, 0.36, 0.42), smoothstep(0.0, 0.22, h)); c = mix(c, vec3(0.10, 0.17, 0.34), smoothstep(0.15, 0.75, h)); float s = max(0.0, dot(n, normalize(vec3(-0.6, 0.25, -0.75)))); c += vec3(1.0, 0.5, 0.18) * (pow(s, 14.0) * 0.5 + pow(s, 260.0) * 2.5); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  scene.add(world.sky); ground(); makePuffs(); world.floors = floorsTexture(); world.burnt = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 1 });
  const glow = (c, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: o, depthWrite: false, fog: false, toneMapped: false }), tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  world.jet = new THREE.Mesh(tube, glow([1, 0.2, 0.02], 0.75)); world.core = new THREE.Mesh(tube, glow([1, 0.82, 0.38], 1));
  world.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float h; void main(){ h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; varying float h; void main(){ gl_FragColor = vec4(vec3(2.6, 0.85, 0.2) * pow(1.0 - h, 2.2) * k, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  for (const o of [world.jet, world.core, world.ring]) { o.frustumCulled = false; scene.add(o); }
  world.jet.renderOrder = 6; world.core.renderOrder = 7; size();
}
function size() { if (!renderer || ended) return; renderer.setPixelRatio(world.ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 74 : 58; camera.updateProjectionMatrix(); }

let last = 0, slowFrames = 0;
function frame(now) {
  if (ended) return; requestAnimationFrame(frame);
  const raw = now - last; last = now;
  if (clock.t > 1) { slowFrames = raw > 24 && raw < 200 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5); if (slowFrames > 40 && world.ratio > 0.75) { slowFrames = 0; world.ratio = Math.max(0.75, world.ratio * 0.8); size(); } }
  const real = clamp(raw / 1000, 0.001, 0.05); readHands(real); if (!ended) step(real);
}
function step(real) {
  let dt = real; if (clock.stop > 0) { clock.stop -= real; dt *= 0.08; } else if (clock.slow > 0) { clock.slow -= real; dt *= 0.3; }
  clock.t += dt; beam(dt); moveKaiju(dt); fly(dt); driveTanks(dt); ultMove(dt); movePieces(dt); moveBits(dt); moveCamera(dt); input.pressed.clear();
  if (playing && !!kaiju.held !== !!world.wasHeld) { world.wasHeld = !!kaiju.held; say(); }
  world.sky.position.copy(camera.position); renderer.render(scene, camera); mark();
}

// ---- the end: the street as it lies, PLAY, and the game itself waking up behind it
function finish(skipped) {
  if (ended) return;
  try { localStorage.setItem(FLAG, skipped ? 'skipped' : 'played'); if (!stored && lang !== 'en') localStorage.setItem('kaiju_language_v1', lang); } catch { /* private window: it is offered again next time */ }
  try { sessionStorage.setItem('kh_intro_seen', '1'); } catch { /* then the trailer plays */ }
  let still = ''; if (!skipped) try { renderer.render(scene, camera); still = renderer.domElement.toDataURL('image/jpeg', 0.8); } catch { /* a plain card */ }
  ended = true; playing = false; if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(() => ac?.close().catch(() => {}), skipped ? 0 : 1800);
  if (skipped) { leave(); return; }
  world.card = true; el.style.background = `#160d09 center/cover ${still ? `url(${still})` : ''}`; free();
  for (const b of el.querySelectorAll('.ft-btn,#ft-stick,#ft-say,#ft-dots,#ft-skip,#ft-mark')) b.style.display = 'none';
  $('ft-end').style.display = 'flex'; $('ft-play').focus({ preventScroll: true });
  const pads = () => { if (!world.card) return; readHands(0.016); requestAnimationFrame(pads); }; pads();
  setTimeout(() => taste.go(), 350); // (the card is drawn first)
}
function free() {
  if (!renderer) return;
  try { scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } }); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); } catch { /* gone already */ }
  renderer = null;
}
function leave() { if (taste.left) return; taste.left = true; world.card = false; ended = true; playing = false; free(); over.abort(); $('first-taste')?.remove(); taste.on = false; taste.go(); }
/** It could not be shown (no graphics, a file that did not come): the game, as ever. */
taste.fail = (e) => { if (taste.left || taste.playable) return; console.warn('[first visit] not shown:', e?.message || e); leave(); };

(async () => {
  makePage(); makeScene(); hands();
  const files = [...new Set([...HOUSES.map((h) => h[0]), TOWER[0]])], carFiles = ['sedan_red', 'chicago_taxi', 'cta_bus']; need = files.length + carFiles.length + 1;
  const [beast, red, taxi, bus, ...built] = await Promise.all([model('kaiju_model/cindervault'), ...[...carFiles, ...files].map((f) => model(CH + f))]); if (taste.left) return;
  for (const p of [...HOUSES, TOWER]) addHouse(built[files.indexOf(p[0])], p);
  around(built);
  for (const [f, x, z, r] of CARS) cars.push({ o: addThing(f === 'sedan_red' ? red : taxi, x, z, r ? Math.PI : 0, 1.3) });
  cars.push({ bus: true, o: addThing(bus, BUS[0], BUS[1], Math.PI, 1.35) });
  kaiju = makeKaiju(beast); lessons = createLessons(onStep); stage('move');
  moveCamera(0.016); step(0.001); world.ring.visible = false; // (the ring and the beam are drawn once here, so that their first use does not wait for the driver)
  playing = true; say(); last = performance.now(); requestAnimationFrame(frame);
  $('ft-load')?.remove(); taste.playable = true; taste.ms = Math.round(performance.now()); console.info(`[first visit] playable in ${(taste.ms / 1000).toFixed(1)} s`);
  if (/[?&]taste=1/.test(location.search)) taste.qa = { world, houses, cars, tanks, input, view, kaiju, lessons, press, clock, renderer };
  // The rest, now that there is something to do
  for (const [k, f] of Object.entries(SOUNDS)) fetch(`./assets/sfx/${f}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { soundFiles[k] = b; decode(k, b); }).catch(() => {});
  model('military/tank').then((g) => {
    if (ended) return; for (let i = 0; i < 4; i++) { const o = addThing(g, 0, -400, 0, 1.9); o.visible = false; tanks.push({ o, on: false }); }
    const s = lessons.now()?.id; if (s === 'throw' || s === 'beam') stage(s);
  }).catch(() => {});
  Promise.all(FAR.map((f) => model(CH + f))).then((l) => { if (!ended) for (const [i, x, z, s] of [[0, -95, -330, 1], [1, 110, -400, 0.6], [0, 190, -330, 0.8], [1, -210, -420, 0.55], [0, 30, -470, 1.15], [0, -300, -300, 0.7], [0, 320, -420, 1]]) { const o = l[i].scene.clone(true); o.position.set(x, 0, z); o.scale.setScalar(s); scene.add(o); } }).catch(() => {});
  setTimeout(() => { if (!taste.left) import('./firstTasteAhead.js').then((m) => m.fetchAhead()).catch(() => {}); }, 1500);
})().catch((e) => taste.fail(e));
