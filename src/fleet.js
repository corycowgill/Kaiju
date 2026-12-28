// The working traffic of an American city, built here rather than loaded: pickups, vans, an ambulance, fire engines, a garbage
// truck, a school bus, a cement mixer, articulated lorries, a tanker, tippers, a tow truck, sports cars, motorcycles...
// Real-world metres, front +Z, wheels on y 0, as the GLB vehicles are (city.js scales them all by CAR_UPM). One mesh each, its
// colours in its vertices, all of one material: a kind costs carBatch.js one draw however many of it are about.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let _mat = null;
const fleetMat = () => _mat || (_mat = new THREE.MeshStandardMaterial({ name: 'fleet paint', color: 0xffffff, roughness: 0.42, metalness: 0.12, vertexColors: true }));

const GLASS = 0x18222b, TYRE = 0x17181a, HUB = 0x9aa0a4, CHROME = 0xb4b9bd, BLACK = 0x222427, LAMP = 0xf3ecd2, TAIL = 0xb0201c, AMBER = 0xe08a1e, WHITE = 0xd6d6d0, STEEL = 0x8b9196;
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

class Kit {
  constructor() { this.list = []; }
  add(c, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
    const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.setHex(c);
    for (let i = 0; i < n; i++) _c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.list.push(g); return this;
  }
  /** A block w wide, h high, l long, standing on y, its middle at x, z. */
  box(c, w, h, l, x, y, z, rx = 0) { return this.add(c, new THREE.BoxGeometry(w, h, l), x, y + h / 2, z, rx); }
  /** A block that narrows upward: w0 x l0 at its foot; its top w1 wide, from zb to zf (from the block's middle). */
  taper(c, w0, l0, w1, zb, zf, h, y, z) {
    const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0, f = p.getZ(i) > 0; p.setXYZ(i, p.getX(i) * (up ? w1 : w0), up ? h : 0, up ? (f ? zf : zb) : (f ? l0 / 2 : -l0 / 2)); }
    g.computeVertexNormals(); return this.add(c, g, 0, y, z);
  }
  /** A drum lying along the vehicle. */
  drum(c, r0, r1, l, x, y, z, n = 14, rx = 0) { return this.add(c, new THREE.CylinderGeometry(r1, r0, l, n), x, y, z, Math.PI / 2 + rx); }
  /** Axles at each z: a tyre and its hub at both sides of a track tw wide; twin: doubled rear tyres. */
  wheels(r, tw, zs, w = 0.24) {
    for (const z of zs) for (const s of [-1, 1]) { this.add(TYRE, new THREE.CylinderGeometry(r, r, w, 12), s * (tw / 2 - w / 2), r, z, 0, 0, Math.PI / 2); this.add(HUB, new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.04, 8), s * (tw / 2), r, z, 0, 0, Math.PI / 2); }
    return this;
  }
  /** Head and tail lamps on faces at zf and zb. */
  lamps(w, y, zf, zb, yb = y) {
    for (const s of [-1, 1]) { this.box(LAMP, 0.32, 0.17, 0.05, s * (w / 2 - 0.24), y, zf); this.box(TAIL, 0.2, 0.24, 0.05, s * (w / 2 - 0.16), yb, zb); this.box(AMBER, 0.08, 0.13, 0.06, s * (w / 2 - 0.05), y, zf - 0.03); }
    return this;
  }
  mesh() {
    const m = new THREE.Mesh(mergeGeometries(this.list, false), fleetMat()); for (const g of this.list) g.dispose();
    const g = new THREE.Group(); g.add(m); return g;
  }
}

/** A car's lower body and its cabin: l long, w wide; the cabin's foot from cb to cf, its roof from rb to rf. */
function body(k, c, w, l, y, hood, h, cb, cf, rb, rf, roof = c) {
  const mid = (cb + cf) / 2;
  k.taper(c, w, l, w * 0.96, -l / 2 + 0.06, l / 2 - 0.12, hood - y, y, 0);
  k.box(BLACK, w * 0.94, 0.2, l * 0.96, 0, y - 0.12, 0); k.box(BLACK, w * 0.98, 0.18, 0.12, 0, y, l / 2 - 0.02); k.box(BLACK, w * 0.98, 0.18, 0.12, 0, y, -l / 2 + 0.02);
  k.taper(GLASS, w * 0.93, cf - cb, w * 0.78, rb - mid, rf - mid, h - hood, hood, mid);
  if (roof != null) k.box(roof, w * 0.8, 0.07, rf - rb + 0.1, 0, h - 0.03, (rb + rf) / 2);
}
/** A lorry's cab with a flat front at zf, d deep: colour, screen, side windows, grille, steps, mirrors. */
function cab(k, c, w, h, d, zf, y = 0.55) {
  const z = zf - d / 2;
  k.taper(c, w, d, w * 0.95, -d / 2, d / 2 - 0.22, h - y, y, z);
  const t = Math.atan2(0.22, h - y); k.box(GLASS, w * 0.84, (h - y) * 0.36, 0.05, 0, y + (h - y) * 0.55, zf - 0.22 * 0.73 + 0.02, -t);
  for (const s of [-1, 1]) { k.box(GLASS, 0.05, (h - y) * 0.32, d * 0.5, s * w * 0.483, y + (h - y) * 0.56, z - 0.05); k.box(BLACK, 0.12, 0.42, 0.2, s * (w / 2 + 0.14), y + (h - y) * 0.55, zf - 0.3); k.box(BLACK, 0.1, 0.3, 0.5, s * (w / 2 - 0.02), y - 0.18, z); }
  k.box(BLACK, w * 0.6, (h - y) * 0.2, 0.06, 0, y + 0.22, zf); k.box(CHROME, w, 0.24, 0.16, 0, y - 0.12, zf);
  for (const s of [-1, 1]) k.box(LAMP, 0.3, 0.18, 0.06, s * (w / 2 - 0.26), y + 0.12, zf + 0.02);
}
const chassis = (k, l, z = 0) => k.box(BLACK, 0.95, 0.26, l, 0, 0.62, z);
/** A conventional tractor: bonnet, cab, sleeper, stacks. Its nose at zf. */
function tractor(k, c, zf) {
  chassis(k, 6.4, zf - 3.3); k.taper(c, 1.9, 1.7, 1.7, -0.85, 0.7, 1.0, 0.75, zf - 0.9); k.box(CHROME, 1.2, 0.85, 0.08, 0, 0.78, zf - 0.08); k.box(CHROME, 2.3, 0.3, 0.2, 0, 0.5, zf);
  k.taper(c, 2.35, 1.5, 2.2, -0.75, 0.45, 2.05, 0.8, zf - 2.4); k.box(GLASS, 1.95, 0.62, 0.05, 0, 1.95, zf - 1.76, -0.14); for (const s of [-1, 1]) { k.box(GLASS, 0.05, 0.6, 0.75, s * 1.135, 1.9, zf - 2.45); k.drum(CHROME, 0.3, 0.3, 1.1, s * 1.1, 0.75, zf - 3.4, 10); k.add(CHROME, new THREE.CylinderGeometry(0.09, 0.09, 2.6, 7), s * 1.05, 2.3, zf - 3.35); k.box(LAMP, 0.3, 0.2, 0.06, s * 0.85, 1.1, zf - 0.02); }
  k.box(c, 2.35, 2.35, 1.0, 0, 0.8, zf - 3.6 + 0.45); k.taper(c, 2.2, 1.5, 1.9, -0.75, 0.2, 0.65, 2.95, zf - 2.75);
  k.wheels(0.5, 2.4, [zf - 0.95, zf - 4.7, zf - 5.75], 0.42);
}
const lines = (k, c, w, y, h, l, z) => { for (const s of [-1, 1]) k.box(c, 0.03, h, l, s * w / 2, y, z); };

const BUILD = {
  pickup(k, c, load) {
    body(k, c, 1.98, 5.75, 0.52, 1.12, 1.88, -0.62, 1.5, -0.45, 0.72); k.wheels(0.39, 2.0, [1.82, -1.72], 0.28); k.lamps(1.98, 0.84, 2.86, -2.88);
    k.box(BLACK, 1.62, 0.04, 2.1, 0, 1.11, -1.75); for (const s of [-1, 1]) k.box(c, 0.13, 0.2, 2.2, s * 0.89, 1.1, -1.75); k.box(c, 1.9, 0.2, 0.1, 0, 1.1, -2.8); k.box(CHROME, 1.3, 0.26, 0.06, 0, 0.8, 2.86);
    if (load === 1) { for (let i = 0; i < 4; i++) k.box(0xa8834f, 0.3, 0.12, 2.9, -0.5 + i * 0.32, 1.2 + (i % 2) * 0.1, -1.95); k.box(0x3d6a96, 0.6, 0.35, 0.5, 0.35, 1.15, -1.1); } else if (load === 2) { k.box(STEEL, 1.7, 0.45, 0.5, 0, 1.15, -0.95); for (const x of [-0.75, 0.75]) for (const z of [-0.9, -2.6]) k.box(BLACK, 0.06, 0.75, 0.06, x, 1.15, z); for (const x of [-0.75, 0.75]) k.box(0xb9b9b4, 0.12, 0.08, 3.2, x, 1.92, -1.3); }
  },
  sports(k, c) { body(k, c, 1.92, 4.45, 0.34, 0.8, 1.22, -1.5, 0.75, -0.75, 0.05); k.wheels(0.34, 1.94, [1.35, -1.38], 0.28); k.lamps(1.92, 0.58, 2.2, -2.22, 0.62); k.box(BLACK, 1.7, 0.06, 0.34, 0, 1.0, -2.02); for (const s of [-1, 1]) k.box(BLACK, 0.08, 0.2, 0.08, s * 0.6, 0.82, -2.0); },
  convertible(k, c) {
    k.taper(c, 1.84, 4.6, 1.76, -2.2, 2.15, 0.52, 0.4, 0); k.box(BLACK, 1.72, 0.18, 4.4, 0, 0.3, 0); k.box(0x7a4a30, 1.4, 0.06, 1.75, 0, 0.9, -0.3); for (const s of [-1, 1]) for (const z of [0.05, -0.85]) { k.box(0x9a6240, 0.5, 0.14, 0.5, s * 0.36, 0.92, z); k.box(0x9a6240, 0.5, 0.5, 0.12, s * 0.36, 0.95, z - 0.27, -0.15); }
    k.box(GLASS, 1.5, 0.42, 0.04, 0, 0.9, 0.62, -0.55); k.box(CHROME, 1.56, 0.04, 0.05, 0, 1.27, 0.5); k.box(0x2b2622, 1.5, 0.16, 0.4, 0, 0.92, -1.35); k.wheels(0.33, 1.86, [1.42, -1.4]); k.lamps(1.84, 0.62, 2.28, -2.29);
  },
  limo(k, c) { body(k, c, 1.95, 8.6, 0.42, 0.98, 1.5, -3.2, 2.35, -2.75, 1.45); for (const z of [-1.9, -0.6, 0.7]) lines(k, c, 1.74, 0.98, 0.5, 0.14, z); k.wheels(0.36, 1.97, [2.95, -2.85]); k.lamps(1.95, 0.72, 4.28, -4.3); k.box(CHROME, 0.9, 0.3, 0.05, 0, 0.62, 4.27); lines(k, CHROME, 1.96, 0.7, 0.04, 7.6, 0); },
  jeep(k, c) {
    k.box(c, 1.6, 0.62, 3.7, 0, 0.6, 0); k.box(BLACK, 1.9, 0.12, 4.1, 0, 0.52, 0); for (const s of [-1, 1]) for (const z of [1.2, -1.25]) k.box(BLACK, 0.34, 0.1, 1.05, s * 0.82, 0.95, z);
    k.taper(GLASS, 1.55, 2.25, 1.45, -1.1, 0.75, 0.58, 1.2, -0.7); k.box(BLACK, 1.56, 0.08, 2.1, 0, 1.76, -0.85); for (const s of [-1, 1]) for (const z of [0.05, -0.85, -1.8]) k.box(c, 0.08, 0.56, 0.1, s * 0.75, 1.2, z);
    for (let i = -3; i < 4; i++) k.box(BLACK, 0.07, 0.36, 0.04, i * 0.13, 0.76, 1.86); k.wheels(0.42, 1.92, [1.2, -1.25], 0.3); k.add(TYRE, new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12), 0, 1.05, -1.98, Math.PI / 2); for (const s of [-1, 1]) { k.add(LAMP, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 9), s * 0.6, 0.98, 1.87, Math.PI / 2); k.box(TAIL, 0.14, 0.22, 0.05, s * 0.72, 0.8, -1.87); }
  },
  motorcycle(k, c) {
    for (const z of [0.75, -0.72]) k.add(TYRE, new THREE.TorusGeometry(0.27, 0.075, 6, 14), 0, 0.33, z, 0, Math.PI / 2); k.box(BLACK, 0.26, 0.36, 0.55, 0, 0.3, 0); k.taper(c, 0.3, 0.6, 0.24, -0.25, 0.25, 0.26, 0.68, 0.18); k.box(BLACK, 0.3, 0.1, 0.75, 0, 0.72, -0.42); k.box(c, 0.18, 0.08, 0.45, 0, 0.66, -0.78);
    k.box(CHROME, 0.72, 0.05, 0.06, 0, 1.02, 0.45); k.box(CHROME, 0.09, 0.75, 0.07, 0, 0.35, 0.62, -0.32); k.add(LAMP, new THREE.SphereGeometry(0.1, 8, 5), 0, 0.88, 0.66); k.drum(CHROME, 0.06, 0.06, 0.95, 0.19, 0.3, -0.45, 7);
    k.taper(0x2b2d35, 0.42, 0.28, 0.5, -0.12, 0.2, 0.6, 0.8, -0.3); k.add(c, new THREE.SphereGeometry(0.15, 9, 6), 0, 1.55, -0.2); k.box(GLASS, 0.2, 0.09, 0.05, 0, 1.51, -0.07); for (const s of [-1, 1]) { k.box(0x2b2d35, 0.12, 0.12, 0.62, s * 0.28, 1.12, 0.1, 0.25); k.box(0x31415c, 0.15, 0.16, 0.5, s * 0.2, 0.72, -0.02); k.box(0x31415c, 0.13, 0.45, 0.15, s * 0.21, 0.32, 0.18); }
  },
  van(k, c, stripe, high) {
    const h = high ? 2.65 : 2.2; k.box(c, 2.0, h - 0.5, 4.1, 0, 0.5, -0.9); k.taper(c, 2.0, 1.75, 1.8, -0.88, -0.1, h - 1.15, 1.15, 2.0 - 0.02); k.box(c, 2.0, 0.65, 1.85, 0, 0.5, 2.02);
    const t = Math.atan2(0.98, h - 1.15); k.box(GLASS, 1.66, (h - 1.15) * 1.02, 0.05, 0, 1.22, 2.42, -t); for (const s of [-1, 1]) { k.box(GLASS, 0.04, 0.55, 0.85, s * 0.985, 1.25, 1.35); k.box(BLACK, 0.12, 0.3, 0.16, s * 1.1, 1.25, 1.95); }
    if (stripe) { lines(k, stripe, 2.02, 0.95, 0.3, 4.0, -0.9); k.box(stripe, 1.96, 0.3, 0.03, 0, 0.95, -2.96); } k.box(BLACK, 0.04, h - 0.8, 0.03, 0, 0.6, -2.97); k.box(BLACK, 1.9, 0.2, 5.8, 0, 0.38, 0); k.wheels(0.36, 2.02, [1.9, -1.85]); k.lamps(2.0, 0.82, 2.96, -2.97);
    if (high === 2) { k.box(0xb08d50, 0.4, 0.07, 3.6, -0.4, h, -0.9); for (const s of [-1, 1]) k.box(STEEL, 0.05, 0.08, 3.6, s * 0.2 + 0.45, h + 0.02, -0.9); }
  },
  stepvan(k, c, band) { k.box(c, 2.3, 2.35, 5.6, 0, 0.62, -0.6); k.taper(c, 2.2, 1.0, 1.9, -0.5, 0.35, 0.75, 0.62, 2.65); k.box(GLASS, 1.95, 0.8, 0.05, 0, 1.6, 2.22); for (const s of [-1, 1]) { k.box(GLASS, 0.05, 0.75, 0.6, s * 1.14, 1.6, 1.7); k.box(BLACK, 0.14, 0.4, 0.14, s * 1.3, 1.6, 2.25); } if (band) lines(k, band, 2.33, 1.5, 0.5, 3.4, -1.3); k.box(BLACK, 2.0, 2.0, 0.04, 0, 0.75, -3.41); k.box(BLACK, 2.1, 0.25, 6.2, 0, 0.42, -0.3); k.wheels(0.42, 2.25, [2.0, -2.1], 0.3); k.lamps(2.2, 0.85, 3.17, -3.43); },
  ambulance(k) {
    const o = 0xd2561c; k.box(WHITE, 2.3, 2.1, 4.1, 0, 0.7, -1.2); k.taper(WHITE, 2.0, 1.6, 1.75, -0.8, 0.0, 0.85, 1.25, 1.6); k.box(WHITE, 2.0, 0.65, 2.55, 0, 0.6, 2.05); k.box(GLASS, 1.65, 0.95, 0.05, 0, 1.28, 2.05, -0.76); for (const s of [-1, 1]) k.box(GLASS, 0.04, 0.5, 0.8, s * 0.94, 1.35, 1.35);
    lines(k, o, 2.33, 1.25, 0.32, 4.0, -1.2); lines(k, o, 2.03, 0.95, 0.2, 2.4, 2.0); k.box(o, 2.2, 0.3, 0.03, 0, 1.25, -3.27); for (const s of [-1, 1]) { k.box(0x2a5ea8, 0.03, 0.62, 0.18, s * 1.165, 1.85, -1.2); k.box(0x2a5ea8, 0.03, 0.18, 0.62, s * 1.165, 2.07, -1.2); for (const z of [0.7, -3.1]) k.box(TAIL, 0.04, 0.16, 0.26, s * 1.16, 2.55, z); }
    k.box(TAIL, 1.7, 0.16, 0.1, 0, 2.62, 0.88); k.box(BLACK, 1.9, 0.22, 6.4, 0, 0.42, 0); k.box(CHROME, 1.2, 0.35, 0.05, 0, 0.72, 3.33); k.wheels(0.4, 2.25, [2.35, -1.75], 0.32); k.lamps(2.0, 0.85, 3.32, -3.26);
  },
  fire(k, _, ladder) {
    const r = 0xa8201c, y = 0xe2c93a; chassis(k, 9.6, -0.2); cab(k, r, 2.45, 2.9, 2.5, 4.9); k.box(WHITE, 2.4, 0.12, 2.1, 0, 2.86, 3.55); k.box(r, 2.45, 2.0, 6.6, 0, 0.7, -1.7); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) k.box(STEEL, 0.04, 1.15, 1.2, s * 1.23, 1.15, 0.7 - i * 1.55); k.box(WHITE, 0.05, 0.12, 9.6, s * 1.235, 0.86, 0); k.box(y, 0.05, 0.05, 9.6, s * 1.24, 0.78, 0); }
    k.box(STEEL, 2.2, 1.5, 0.7, 0, 1.2, 1.95); k.box(BLACK, 2.0, 0.1, 5.4, 0, 2.7, -2.0);
    const rail = (yy, len, z, w, tilt) => { for (const s of [-1, 1]) k.box(0xc6cacc, 0.08, 0.2, len, s * w, yy, z, tilt); for (let i = 0; i < len / 0.5; i++) k.box(0xc6cacc, w * 2, 0.05, 0.06, 0, yy + 0.08 - Math.tan(tilt) * (i * 0.5 + 0.25 - len / 2), z + i * 0.5 + 0.25 - len / 2); };
    if (ladder) { k.add(STEEL, new THREE.CylinderGeometry(0.75, 0.85, 0.5, 12), 0, 3.0, -3.6); rail(3.3, 9.4, 0.6, 0.45, 0); rail(3.5, 8.6, 0.8, 0.34, 0); k.box(WHITE, 1.3, 0.75, 0.7, 0, 3.0, 5.4); } else { rail(2.9, 4.6, -1.9, 0.3, 0); for (let i = 0; i < 5; i++) k.box(0xd8c58a, 0.3, 0.12, 4.6, -0.75 + i * 0.07, 2.78 + i * 0.02, -2.1); }
    k.wheels(0.52, 2.42, [3.5, -2.7, ...(ladder ? [-3.85] : [])], 0.4); k.lamps(2.4, 0.95, 4.92, -5.02);
  },
  garbage(k, c, tub) {
    chassis(k, 8.6, -0.3); cab(k, c, 2.45, 2.75, 1.9, 4.4); k.box(tub, 2.45, 2.25, 4.6, 0, 0.95, -0.1); k.taper(tub, 2.45, 1.7, 2.45, 0.1, 0.85, 1.35, 1.85, -3.2); k.box(tub, 2.45, 1.2, 1.7, 0, 0.7, -3.2); k.box(BLACK, 2.1, 0.95, 0.1, 0, 1.25, -4.05); for (let i = 0; i < 5; i++) lines(k, STEEL, 2.52, 0.95, 2.25, 0.1, 1.95 - i * 1.05); k.box(AMBER, 0.3, 0.16, 0.2, 0, 3.2, 1.4);
    for (const s of [-1, 1]) k.box(0xd9b52c, 0.05, 0.3, 1.5, s * 1.235, 1.5, -3.2); k.box(0x355a35, 0.55, 0.85, 0.55, 0.6, 0.75, -4.35); k.wheels(0.52, 2.42, [3.1, -1.7, -2.85], 0.42); k.lamps(2.4, 0.95, 4.42, -4.1);
  },
  schoolbus(k) {
    const y = 0xd99a1a; k.box(y, 2.4, 2.25, 8.4, 0, 0.75, -0.95); k.box(y, 2.2, 0.12, 8.2, 0, 3.0, -0.95); k.taper(y, 2.1, 1.7, 1.85, -0.85, 0.65, 0.95, 0.7, 4.05); k.box(GLASS, 2.0, 0.85, 0.05, 0, 1.85, 3.27); k.box(BLACK, 1.3, 0.6, 0.05, 0, 0.8, 4.9); k.box(BLACK, 2.3, 0.28, 0.2, 0, 0.5, 4.95);
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) k.box(GLASS, 0.05, 0.62, 0.64, s * 1.185, 1.95, 2.7 - i * 0.79); k.box(BLACK, 0.05, 0.07, 8.3, s * 1.2, 1.3, -0.95); k.box(BLACK, 0.05, 0.07, 8.3, s * 1.2, 1.72, -0.95); k.box(BLACK, 0.16, 0.45, 0.18, s * 1.4, 1.7, 3.4); for (const z of [3.28, -5.17]) k.box(TAIL, 0.22, 0.16, 0.06, s * 0.8, 2.75, z); }
    k.box(BLACK, 1.5, 0.2, 0.04, 0, 2.77, 3.27); k.add(0xb0201c, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 8), 1.26, 1.55, 2.5, 0, 0, Math.PI / 2); k.box(GLASS, 1.7, 0.7, 0.04, 0, 1.9, -5.16); k.wheels(0.5, 2.38, [3.75, -2.9], 0.36); k.lamps(2.1, 0.98, 4.91, -5.17, 1.2);
  },
  mixer(k, c) {
    chassis(k, 8.4, -0.3); cab(k, c, 2.4, 2.7, 1.9, 4.3); const t = 0.2;
    k.drum(WHITE, 1.2, 1.2, 1.9, 0, 2.15, -0.35, 14, -t); k.drum(WHITE, 0.6, 1.2, 1.4, 0, 1.82, 1.27 - 0.03, 14, -t); k.drum(c, 1.22, 1.22, 0.35, 0, 2.2, -0.6, 14, -t); k.drum(WHITE, 1.2, 0.6, 2.0, 0, 2.55, -2.25, 14, -t - 0.0);
    k.add(STEEL, new THREE.CylinderGeometry(0.75, 0.35, 0.7, 9, 1, true), 0, 3.25, -3.4); k.box(STEEL, 0.5, 0.1, 1.5, 0, 1.75, -4.0, 0.75); for (const s of [-1, 1]) { k.box(STEEL, 0.12, 1.9, 0.14, s * 0.65, 0.8, -3.1); k.box(STEEL, 0.12, 1.0, 0.14, s * 0.65, 0.8, 1.7); k.box(BLACK, 0.4, 0.07, 2.3, s * 1.0, 1.12, -2.15); } k.drum(CHROME, 0.3, 0.3, 1.2, 0.95, 1.0, 1.2, 10);
    k.wheels(0.52, 2.4, [3.0, -1.55, -2.75], 0.42); k.lamps(2.2, 0.95, 4.32, -4.45, 0.75);
  },
  dump(k, c, fill) {
    chassis(k, 7.8, -0.2); cab(k, c, 2.45, 2.75, 1.9, 4.0); const b = STEEL; k.box(b, 2.45, 0.14, 5.1, 0, 1.0, -1.05); for (const s of [-1, 1]) { k.box(b, 0.12, 1.25, 5.1, s * 1.17, 1.05, -1.05); for (let i = 0; i < 5; i++) k.box(0x6e747a, 0.1, 1.15, 0.14, s * 1.27, 1.08, 1.2 - i * 1.1); }
    k.box(b, 2.45, 1.6, 0.12, 0, 1.05, 1.5); k.box(b, 2.45, 0.1, 1.2, 0, 2.6, 2.05); k.box(b, 2.45, 1.1, 0.12, 0, 1.05, -3.6); k.box(fill, 2.2, 0.8, 4.9, 0, 1.1, -1.05); k.taper(fill, 2.2, 4.8, 0.7, -1.4, 1.2, 0.75, 1.9, -1.05); k.wheels(0.54, 2.44, [2.7, -1.6, -2.8], 0.42); k.lamps(2.4, 0.95, 4.02, -4.05, 0.75);
  },
  tow(k, c) {
    chassis(k, 7.0, -0.1); cab(k, c, 2.3, 2.45, 2.2, 3.7); k.box(AMBER, 1.5, 0.16, 0.24, 0, 2.45, 2.4); k.box(c, 2.3, 0.75, 3.4, 0, 0.75, -1.0); lines(k, WHITE, 2.33, 1.0, 0.2, 3.3, -1.0); k.box(BLACK, 2.1, 0.08, 3.2, 0, 1.48, -1.0); k.box(STEEL, 0.9, 0.9, 0.7, 0, 1.5, 0.1); for (const s of [-1, 1]) k.box(STEEL, 0.14, 0.18, 3.6, s * 0.3, 2.45, -1.5, 0.38);
    k.box(BLACK, 0.05, 1.7, 0.05, 0, 1.3, -3.15); k.box(STEEL, 1.9, 0.14, 0.2, 0, 0.62, -3.55); k.box(STEEL, 0.2, 0.14, 1.2, 0, 0.62, -3.1); k.wheels(0.45, 2.28, [2.5, -1.45], 0.4); k.lamps(2.2, 0.9, 3.72, -2.74);
  },
  flatbed(k, c, load) {
    chassis(k, 9.4, -0.1); cab(k, c, 2.4, 2.6, 1.9, 4.7); k.box(0x7a5f42, 2.45, 0.16, 7.0, 0, 1.0, -1.4); lines(k, BLACK, 2.48, 0.94, 0.16, 7.0, -1.4); k.box(STEEL, 2.4, 1.3, 0.1, 0, 1.1, 2.1);
    if (load === 'pipes') for (const [n, y] of [[4, 0], [3, 0.46], [2, 0.92]]) for (let i = 0; i < n; i++) k.add([0x9c6a4a, 0x8d5f43][(i + n) % 2], new THREE.CylinderGeometry(0.265, 0.265, 6.2, 9), (i - (n - 1) / 2) * 0.54, 1.43 + y, -1.3, Math.PI / 2);
    else { k.box(0x8a3a28, 1.9, 0.3, 6.4, 0, 1.16, -1.35); for (const x of [-0.75, 0, 0.75]) { k.box(0xa04a30, 0.42, 0.06, 6.4, x, 1.82, -1.35); k.box(0xa04a30, 0.08, 0.4, 6.4, x, 1.46, -1.35); } } // (steel beams, red with primer)
    for (const z of [0.6, -1.3, -3.2]) for (const s of [-1, 1]) k.box(0xd9b52c, 0.05, 0.65, 0.09, s * 1.12, 1.12, z); k.wheels(0.5, 2.4, [3.4, -2.6, -3.7], 0.42); k.lamps(2.3, 0.92, 4.72, -4.92, 0.78);
  },
  semi(k, c, box, band) {
    tractor(k, c, 7.4); k.box(box, 2.5, 2.75, 10.6, 0, 1.15, -2.1); if (band) { lines(k, band, 2.53, 2.05, 0.9, 7.0, -2.1); } for (let i = 0; i < 6; i++) lines(k, STEEL, 2.52, 1.15, 2.75, 0.07, 3.0 - i * 2.04); k.box(BLACK, 0.05, 2.5, 0.03, 0, 1.25, -7.41); k.box(BLACK, 2.3, 0.16, 10.4, 0, 1.02, -2.1); for (const s of [-1, 1]) { k.box(STEEL, 0.1, 0.75, 0.1, s * 0.8, 0.3, 0.9); k.box(STEEL, 0.04, 0.55, 3.6, s * 1.2, 0.5, -1.7); }
    k.wheels(0.5, 2.45, [-5.2, -6.35], 0.42); for (const s of [-1, 1]) k.box(TAIL, 0.3, 0.16, 0.05, s * 0.95, 0.95, -7.42);
  },
  tanker(k, c, tank) {
    tractor(k, c, 6.8); k.drum(tank, 1.12, 1.12, 8.6, 0, 2.2, -1.9, 16); for (const z of [2.4, -6.2]) k.add(tank, new THREE.SphereGeometry(1.12, 14, 8).scale(1, 1, 0.35), 0, 2.2, z); for (let i = 0; i < 5; i++) k.drum(STEEL, 1.15, 1.15, 0.1, 0, 2.2, 1.6 - i * 1.75, 16); k.box(BLACK, 0.7, 0.1, 6.6, 0, 3.3, -1.9); for (const z of [0, -3.8]) k.add(STEEL, new THREE.CylinderGeometry(0.3, 0.3, 0.25, 9), 0, 3.42, z);
    for (const s of [-1, 1]) k.add(0xc8402c, new THREE.BoxGeometry(0.05, 0.5, 0.5), s * 1.13, 2.2, -4.6, Math.PI / 4); k.box(BLACK, 1.1, 0.3, 8.0, 0, 0.88, -2.1); k.wheels(0.5, 2.45, [-4.7, -5.85], 0.42); for (const s of [-1, 1]) k.box(TAIL, 0.3, 0.16, 0.05, s * 0.8, 0.95, -6.5);
  },
  sightseer(k) { // the open-topped double-decker the visitors ride
    const r = 0x9c1f24; k.box(r, 2.45, 2.0, 9.6, 0, 0.5, 0); k.box(0xd8b24a, 2.47, 0.12, 9.62, 0, 2.42, 0); lines(k, r, 2.45, 2.5, 0.85, 9.5, 0); k.box(r, 2.45, 0.85, 0.1, 0, 2.5, -4.75); k.box(r, 2.45, 1.0, 0.1, 0, 2.5, 4.75); k.box(GLASS, 2.2, 0.5, 0.04, 0, 3.5, 4.76); k.box(GLASS, 2.2, 1.05, 0.05, 0, 1.25, 4.8); lines(k, GLASS, 2.48, 1.35, 0.8, 8.2, -0.4); for (let i = 0; i < 7; i++) lines(k, r, 2.49, 1.35, 0.8, 0.12, 3.0 - i * 1.15);
    k.box(BLACK, 2.2, 0.05, 9.2, 0, 2.55, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { k.box(0x2d5a86, 0.9, 0.42, 0.5, s * 0.62, 2.6, 3.6 - i * 0.95); if ((i * 3 + (s > 0 ? 1 : 0)) % 4) k.box([0xd6d0c0, 0xc05a3a, 0x4a7a5a, 0xc8a23c][(i + (s > 0 ? 2 : 0)) % 4], 0.36, 0.62, 0.26, s * 0.62, 2.95, 3.55 - i * 0.95).add(0xb98a68, new THREE.SphereGeometry(0.13, 6, 4), s * 0.62, 3.7, 3.55 - i * 0.95); }
    k.box(BLACK, 2.3, 0.25, 9.3, 0, 0.32, 0); k.wheels(0.5, 2.44, [3.0, -2.6], 0.36); k.lamps(2.4, 0.78, 4.83, -4.83);
  },
  foodtruck(k, c, awning) {
    BUILD.stepvan(k, c, null); k.box(0x2a2420, 0.05, 0.85, 2.3, 1.16, 1.65, -1.2); k.box(STEEL, 0.4, 0.06, 2.4, 1.35, 1.58, -1.2); for (let i = 0; i < 6; i++) k.add(i % 2 ? WHITE : awning, new THREE.BoxGeometry(1.0, 0.05, 0.42), 1.6, 2.66, -0.15 - i * 0.42, 0, 0, -0.32); lines(k, awning, 2.34, 0.75, 0.35, 5.4, -0.6); k.box(WHITE, 0.04, 0.5, 1.7, -1.17, 1.8, -1.2); k.box(STEEL, 0.6, 0.35, 0.6, 0, 2.95, -2.2); k.box(awning, 1.5, 0.55, 0.1, 0, 2.97, 1.4);
  },
  icecream(k) { BUILD.van(k, 0xe2ddd0, 0xd97a9a, 1); k.box(GLASS, 0.05, 0.7, 1.5, 1.0, 1.45, -0.7); k.box(0x7ab6c6, 0.5, 0.05, 1.7, 1.2, 2.2, -0.7); k.add(0xc08a4a, new THREE.ConeGeometry(0.28, 0.75, 9), 0, 3.05, 0.4, Math.PI); k.add(0xe8dfcc, new THREE.SphereGeometry(0.34, 10, 7), 0, 3.55, 0.4); k.add(0xd97a9a, new THREE.SphereGeometry(0.25, 9, 6), 0, 3.85, 0.4); },
};

// name, builder and its paints, length (m), weight (its share of the traffic), and: big (avenues only), bar (a flashing
// light bar), kerb (parks at the kerb too), phone (on phones as well)
const KINDS = [
  ['pickup_red', 'pickup', [0x8f2420, 0], 5.75, 7, { kerb: true, phone: true }], ['pickup_white', 'pickup', [0xcfcfc9, 2], 5.75, 6, { phone: true }], ['pickup_navy', 'pickup', [0x24364f, 1], 5.75, 6],
  ['sports_yellow', 'sports', [0xd3a516], 4.45, 4, { phone: true }], ['sports_red', 'sports', [0xa31618], 4.45, 4], ['convertible', 'convertible', [0x2f7f8c], 4.6, 4], ['jeep', 'jeep', [0x59663f], 4.1, 6, { kerb: true, phone: true }], ['jeep_orange', 'jeep', [0xbf5a1e], 4.1, 4],
  ['limo', 'limo', [0x15161a], 8.6, 2], ['motorcycle', 'motorcycle', [0xa31d1d], 2.1, 6, { phone: true }], ['motorcycle_blue', 'motorcycle', [0x2458a0], 2.1, 5],
  ['van_white', 'van', [0xcfd0cc, null, 2], 5.95, 6, { kerb: true, phone: true }], ['van_blue', 'van', [0x2f4f78, 0xc9c9c2, 1], 5.95, 5], ['parcel_van', 'stepvan', [0x4e3524, 0xc79a34], 6.6, 6, { phone: true }], ['bread_van', 'stepvan', [0xcfcdc4, 0x2f6fa0], 6.6, 4],
  ['ambulance', 'ambulance', [], 6.65, 4, { bar: true, phone: true }], ['fire_engine', 'fire', [0, false], 10.1, 3, { big: true, bar: true, phone: true }], ['ladder_truck', 'fire', [0, true], 10.6, 2, { big: true, bar: true }],
  ['garbage_truck', 'garbage', [0x2d5a86, 0xc9cac4], 8.9, 4, { big: true, phone: true }], ['school_bus', 'schoolbus', [], 10.2, 4, { big: true, phone: true }], ['cement_mixer', 'mixer', [0xb3371f], 9.0, 4, { big: true, phone: true }],
  ['dump_truck', 'dump', [0xc77a16, 0x6f5a42], 8.1, 4, { big: true }], ['tow_truck', 'tow', [0x9c1f24], 7.4, 3], ['flatbed_pipes', 'flatbed', [0x2f5f4a, 'pipes'], 9.7, 3, { big: true }], ['flatbed_steel', 'flatbed', [0x2a3a5a, 'beams'], 9.7, 3, { big: true }],
  ['semi_red', 'semi', [0x8f2420, 0xcfcfc9, 0x8f2420], 14.9, 4, { big: true, phone: true }], ['semi_blue', 'semi', [0x24477a, 0xb9bdbf, null], 14.9, 3, { big: true }], ['tanker', 'tanker', [0x3a3d42, 0xc3c7c9], 13.4, 3, { big: true }],
  ['sightseeing_bus', 'sightseer', [], 9.7, 3, { big: true }], ['taco_truck', 'foodtruck', [0xc7852a, 0x9c2f24], 6.6, 3], ['ice_cream_van', 'icecream', [], 5.95, 3],
];

/** The fleet as vehicle defs (city.js _levelCars): url is only a name, build() the model. */
export function fleetVehicles(levels, phone) {
  return KINDS.filter((v) => !phone || v[5]?.phone).map(([name, make, args, len, weight, o = {}]) => ({
    url: 'fleet:' + name, len, weight, levels, parked: !!o.kerb && !phone, kerb: !!o.kerb && !phone, lightBar: !!o.bar, minRoadW: o.big ? 6.5 : 0,
    build: () => { const k = new Kit(); BUILD[make](k, ...args); return k.mesh(); },
  }));
}
