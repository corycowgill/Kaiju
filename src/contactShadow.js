// The dark a small thing stands in. The sun's shadow map covers a city block and is made for the kaiju: a man's shadow
// begins half a pace from his boots there, and every soldier, car and passer-by looked as if it hung over the street.
// One soft patch under each, all of them one instanced draw.
import * as THREE from 'three';
import { isMobile } from './quality.js';
import { broken, groundY, wholeAt } from './groundStand.js';

const CAP = isMobile ? 90 : 320, REACH = isMobile ? 90 : 150;
// width x length on the ground of each kind (u, as drawn)
const SIZE = { tank: [2.3, 5.4], juggernaut: [4.6, 9.6], artillery: [2.4, 6.4], shock: [2.2, 5], mech: [2.7, 2.7], soldier: [0.62, 0.72], boss: [7.5, 7.5], dreadnought: [21, 37] };
let _im = null;
const _M = new THREE.Matrix4();
function _make() {
  const W = 32, px = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const r = Math.min(1, Math.hypot((x + 0.5) / W * 2 - 1, (y + 0.5) / W * 2 - 1)), a = (1 - r * r) ** 1.5;
    px[(y * W + x) * 4 + 3] = Math.round(a * 165);
  }
  const map = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  _im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true }), CAP);
  _im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  _im.count = 0; _im.frustumCulled = false; _im.matrixAutoUpdate = false; _im.renderOrder = -0.6; _im.userData.contactShadow = true;
  _im.userData.kcDerived = true; // (Kaiju Cam draws them anew under what it shows: taped, each slid half way to another car whenever one before it in the list was gone)
}
let _n = 0, _cx = 0, _cz = 0, _br = false;
function _put(root, w, l) {
  if (_n >= CAP || !root.visible) return;
  const p = root.position, dx = p.x - _cx, dz = p.z - _cz;
  if (dx * dx + dz * dz > REACH * REACH) return;
  const c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y), m = _M.elements;
  let y = 0, a = 0, b = 0;
  if (_br && !wholeAt(p.x, p.z, l * 0.4)) { // (on broken ground: along its slope, clear of what lies between)
    const u = w * 0.4, v = l * 0.4, l0 = groundY(p.x - c * u, p.z + s * u), l1 = groundY(p.x + c * u, p.z - s * u), f0 = groundY(p.x - s * v, p.z - c * v), f1 = groundY(p.x + s * v, p.z + c * v);
    y = Math.max(groundY(p.x, p.z), (l0 + l1) / 2, (f0 + f1) / 2); a = (l1 - l0) / 0.8; b = (f1 - f0) / 0.8;
  }
  if (p.y - y > 1.4) return;
  m[0] = c * w; m[1] = a; m[2] = -s * w; m[4] = 0; m[5] = 1; m[6] = 0; m[8] = s * l; m[9] = b; m[10] = c * l; m[12] = p.x; m[13] = y + 0.11; m[14] = p.z;
  _im.setMatrixAt(_n++, _M);
}
/** Once a frame: under the army's ground units, the cars and the people within reach of (x, z). */
export function updateContactShadows(scene, x, z, enemies, cars, people) {
  if (!_im) _make();
  if (_im.parent !== scene) scene.add(_im);
  _n = 0; _cx = x; _cz = z; _br = broken();
  for (const e of enemies) {
    if (e.type === 'heli' || e.type === 'jet' || e._held || !e.root.parent) continue;
    const s = SIZE[e.kind] || SIZE[e.variant] || SIZE[e.type];
    if (s) { const k = e.elite ? 1.2 : 1; _put(e.root, s[0] * k, s[1] * k); }
  }
  for (const c of cars) if (!c.dead && !c._held) { const l = (c.len || 1.65) * 1.08; _put(c.root, Math.max(0.95, l * 0.5 + 0.12), l); }
  for (const p of people) if (!p.dead) _put(p.root, 0.5, 0.55);
  _im.count = _n;
  if (_n) { _im.instanceMatrix.clearUpdateRanges(); _im.instanceMatrix.addUpdateRange(0, _n * 16); _im.instanceMatrix.needsUpdate = true; }
}
/** For the loading screen's warm frame. */
export function stageContactShadow(stage) { if (!_im) _make(); _im.count = 1; _im.setMatrixAt(0, _M.identity()); _im.instanceMatrix.needsUpdate = true; stage.add(_im); return () => { _im.count = 0; _im.removeFromParent(); }; }
