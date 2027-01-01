// Marks a collapse leaves on the ground (docs/destruction-plan.md 1.3).
//
// Dust: when a block or a tower comes down, the street round its lot is left coated in pale
// concrete dust, soft at the edge, as far as its dust wave rolled. Cracks: where a tower or a
// crown lands, the paving is split in a star of dark cracks. Each is one InstancedMesh of a
// flat quad (the textures are made here, no download), a ring of slots, the oldest reused;
// they lie just above the street with a polygon offset, like the wrecks' scorch.

import * as THREE from 'three';
import { isMobile } from './quality.js';
import { outsideHoles } from './groundSurface.js';

const DUST_CAP = isMobile ? 60 : 200, CRACK_CAP = isMobile ? 24 : 160;
const _M = new THREE.Matrix4(), _M2 = new THREE.Matrix4(), _col = new THREE.Color();
const _rnd = (a, b) => a + Math.random() * (b - a);

function _dustTexture() {
  const W = 64, px = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5) / W * 2 - 1, dy = (y + 0.5) / W * 2 - 1, r = Math.hypot(dx, dy);
    // (soft at the edge, blotchy: two octaves of a hash noise)
    const h1 = Math.sin(Math.floor(x / 4) * 12.9 + Math.floor(y / 4) * 78.2) * 43758.5, h2 = Math.sin(x * 4.1 + y * 7.3) * 9631.7;
    const n = 0.7 * (h1 - Math.floor(h1)) + 0.3 * (h2 - Math.floor(h2));
    const a = Math.max(0, 1 - r) ** 1.4 * (0.55 + 0.45 * n), o = (y * W + x) * 4;
    px[o] = 255; px[o + 1] = 250; px[o + 2] = 240; px[o + 3] = Math.round(Math.min(1, a * 1.1) * 200);
  }
  const t = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
function _crackTexture() {
  // A star of jagged cracks from the middle, branching, thinning out toward the edge
  const W = 256, a = new Float32Array(W * W);
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const line = (x0, y0, ang, len, w, depth) => {
    let x = x0, y = y0;
    for (let s = 0; s < len; s++) {
      ang += (rnd() - 0.5) * 0.5;
      x += Math.cos(ang); y += Math.sin(ang);
      const ww = w * (1 - s / len) + 0.6;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        const px = Math.round(x + ox), py = Math.round(y + oy);
        if (px < 0 || py < 0 || px >= W || py >= W) continue;
        const d = Math.hypot(ox, oy), v = Math.max(0, 1 - d / ww);
        a[py * W + px] = Math.max(a[py * W + px], v);
      }
      if (depth < 2 && rnd() < 0.035) line(x, y, ang + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), (len - s) * 0.6, ww * 0.7, depth + 1);
    }
  };
  for (let k = 0; k < 11; k++) line(W / 2, W / 2, k / 11 * Math.PI * 2 + rnd() * 0.5, 70 + rnd() * 50, 2.2, 0);
  const px = new Uint8Array(W * W * 4);
  for (let i = 0; i < W * W; i++) { px[i * 4] = 26; px[i * 4 + 1] = 24; px[i * 4 + 2] = 21; px[i * 4 + 3] = Math.round(Math.min(1, a[i]) * 165); }
  const t = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

function _pool(cap, map, order, tag, lit) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  // (dust is lit like the street it lies on, or it glows white in a night city; the cracks are dark either way)
  const opts = { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true };
  const mat = outsideHoles(lit ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshBasicMaterial(opts)); // (a crater made later opens under them)
  const im = new THREE.InstancedMesh(geo, mat, cap);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
  im.count = 0; im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = false;
  im.renderOrder = order; im.userData[tag] = true; // (below 0, before the effects' cards: drawn after them it painted over every flame and splash that had open ground behind it, and left those before a wall)
  return { im, cap, next: 0, count: 0 };
}
let _dust = null, _crack = null;
function _ensure(scene) {
  if (!_dust) { _dust = _pool(DUST_CAP, _dustTexture(), -0.8, 'groundDust', true); _crack = _pool(CRACK_CAP, _crackTexture(), -0.7, 'groundCrack', false); }
  for (const p of [_dust, _crack]) if (p.im.parent !== scene) { p.next = 0; p.count = 0; p.im.count = 0; scene.add(p.im); }
}
function _place(p, x, z, r, y, color) {
  const i = p.next;
  p.next = (p.next + 1) % p.cap;
  p.count = Math.min(p.cap, p.count + 1);
  _M.makeTranslation(x, y + (i % 7) * 0.002, z).multiply(_M2.makeRotationY(_rnd(0, 6.28))).multiply(_M2.makeScale(r * 2 * _rnd(0.9, 1.1), 1, r * 2 * _rnd(0.9, 1.1)));
  p.im.setMatrixAt(i, _M);
  p.im.instanceMatrix.needsUpdate = true;
  if (color) { p.im.setColorAt(i, color); p.im.instanceColor.needsUpdate = true; }
  p.im.count = p.count;
}
/** Pale dust over radius r round (x, z), toward the building's stone (a THREE.Color, or null). */
let _wet = null;
/** The city's water test: dust lies on the ground, not on a river (it lay there as a brown pane, cut off straight where
 *  one stretch of the water's surface met the next). */
export function setGroundWater(fn) { _wet = fn || null; }
function _dry(x, z, r) {
  if (!_wet) return r;
  if (_wet(x, z)) return 0;
  for (; r > 2; r *= 0.7) {
    let n = 0;
    for (let k = 0; k < 8 && !n; k++) for (const q of [1, 0.55]) if (_wet(x + Math.cos(k * 0.785) * r * q * 0.8, z + Math.sin(k * 0.785) * r * q * 0.8)) { n++; break; }
    if (!n) return r;
  }
  return 0;
}
export function addGroundDust(scene, x, z, r, stone = null) {
  r = _dry(x, z, r);
  if (!scene || !(r > 0)) return;
  _ensure(scene);
  _col.setRGB(0.36, 0.33, 0.29); // (the grey-brown of ground concrete and brick: paler, it lay on the streets like snow)
  if (stone) _col.lerp(stone, 0.15);
  _place(_dust, x, z, r, 0.09, _col.multiplyScalar(_rnd(0.9, 1.05)));
}
/** Pale dust the shape of a lot: w x d about (x, z), turned by rot (three's rotation.y), toward the building's stone. */
export function addGroundStain(scene, x, z, w, d, rot = 0, stone = null) {
  { const r = Math.max(w, d) / 2, k = _dry(x, z, r) / r; w *= k; d *= k; }
  if (!scene || !(w > 0 && d > 0)) return;
  _ensure(scene);
  _col.setRGB(0.36, 0.33, 0.29);
  if (stone) _col.lerp(stone, 0.15);
  const p = _dust, i = p.next;
  p.next = (p.next + 1) % p.cap;
  p.count = Math.min(p.cap, p.count + 1);
  _M.makeTranslation(x, 0.09 + (i % 7) * 0.002, z).multiply(_M2.makeRotationY(rot)).multiply(_M2.makeScale(w, 1, d));
  p.im.setMatrixAt(i, _M);
  p.im.instanceMatrix.needsUpdate = true;
  p.im.setColorAt(i, _col.multiplyScalar(_rnd(0.92, 1.04))); p.im.instanceColor.needsUpdate = true;
  p.im.count = p.count;
}
/** A star of cracks of radius r at (x, z). */
export function addGroundCracks(scene, x, z, r) {
  if (!scene || !(r > 0)) return;
  _ensure(scene);
  _place(_crack, x, z, Math.min(9, r * 0.7), 0.1, null); // (wider, they lay across the block like the shadow of a tree)
}
/** For the loading screen's warm frame; returns how to take them off. */
export function stageGroundMarks(stage) {
  _ensure(stage);
  for (const p of [_dust, _crack]) { p.im.count = 1; p.im.setMatrixAt(0, _M.makeScale(1, 1, 1)); p.im.instanceMatrix.needsUpdate = true; }
  return () => { for (const p of [_dust, _crack]) { p.next = 0; p.count = 0; p.im.count = 0; if (p.im.parent) p.im.parent.remove(p.im); } };
}
/** Marks on the ground now (tests). */
export function groundMarkCounts() { return { dust: _dust ? _dust.count : 0, cracks: _crack ? _crack.count : 0 }; }
