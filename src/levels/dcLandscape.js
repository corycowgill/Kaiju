import { Q_LOW } from '../quality.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chicagoTreeSurface } from './chicagoMaterials.js';

// Washington's trees, seven kinds in one material and one mesh a tree: a closed crown (a dark lumpy mass of leaves, and
// sprays of them standing out all over it, lit as the round crown is and not as the flat cards they are) on a trunk whose limbs
// go up into it. Real sizes in units (.2 u a metre):
//  elm     the Mall's rows: a short trunk, limbs that arch up and out, the crown widest near its top
//  oak     oaks, planes, maples: broad and round            linden  lindens, ginkgos, locusts: an upright egg
//  cherry  the Yoshino cherries of the Tidal Basin in bloom, low and spreading
//  small   magnolias, redbuds, crape myrtles, dogwoods, in flower too: several stems
//  pine    pines, cedars, cypresses: tiers                  holly   hollies, yews, southern magnolias: dark to the ground
const hash = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, t) => a + (b - a) * t, V = (x, y, z) => new THREE.Vector3(x, y, z);

// h: its height, r: its crown's half width, y0: where the crown starts (share of h), prof: how wide it is at t (0 foot, 1 top)
const KINDS = {
  elm: { h: 4.7, r: 2.0, y0: 0.3, trunk: [0.17, 0.12, 1.25], limbs: 6, prof: [[0, 0.1], [0.18, 0.46], [0.45, 0.86], [0.7, 1], [0.88, 0.74], [1, 0.1]], tint: [0.60, 0.72, 0.50], two: true },
  oak: { h: 3.7, r: 1.62, y0: 0.24, trunk: [0.15, 0.11, 1.0], limbs: 5, prof: [[0, 0.12], [0.16, 0.7], [0.4, 1], [0.65, 0.93], [0.87, 0.6], [1, 0.08]], tint: [0.52, 0.65, 0.45], two: true },
  linden: { h: 3.3, r: 1.12, y0: 0.23, trunk: [0.1, 0.075, 0.95], limbs: 4, prof: [[0, 0.16], [0.14, 0.72], [0.34, 1], [0.6, 0.84], [0.85, 0.46], [1, 0.05]], tint: [0.70, 0.80, 0.52] },
  cherry: { h: 1.62, r: 1.24, y0: 0.27, trunk: [0.09, 0.08, 0.36], limbs: 6, prof: [[0, 0.2], [0.2, 0.78], [0.45, 1], [0.7, 0.86], [0.9, 0.5], [1, 0.08]], tint: [1, 0.95, 0.97] },
  small: { h: 1.45, r: 0.74, y0: 0.25, trunk: [0.05, 0.035, 0.42], limbs: 5, stems: 4, prof: [[0, 0.24], [0.2, 0.76], [0.5, 1], [0.76, 0.8], [1, 0.08]], tint: [1, 0.96, 0.98] },
  pine: { h: 4.1, r: 1.02, y0: 0.14, trunk: [0.1, 0.03, 3.6], limbs: 0, prof: [[0, 0.5], [0.05, 1], [0.24, 0.62], [0.26, 0.86], [0.46, 0.46], [0.48, 0.66], [0.7, 0.28], [0.72, 0.42], [1, 0.02]], tint: [0.48, 0.60, 0.5] },
  holly: { h: 2.5, r: 0.84, y0: 0.04, trunk: [0.08, 0.07, 0.4], limbs: 0, prof: [[0, 0.62], [0.12, 1], [0.35, 0.94], [0.65, 0.62], [0.88, 0.26], [1, 0.02]], tint: [0.40, 0.52, 0.4] },
};
const NAMES = Object.keys(KINDS), COLS = 8, ROWS = 4, TILE = 128; // (the picture: two sprays a kind, then a tile of closed leaves a kind, then bark)
const cellOf = (kind, n) => { const i = NAMES.indexOf(kind) * 2 + n; return [i % COLS, Math.floor(i / COLS)]; }, massOf = (kind) => [NAMES.indexOf(kind), 2], BARK = [[0, 3], [1, 3]];

function leafAtlas() {
  const W = COLS * TILE, H = ROWS * TILE, px = new Uint8Array(W * H * 4);
  const leaf = (kind, i, t) => { // [r, g, b, length, width share]
    const a = hash(i, t + 42), b = hash(i, t + 48), c = hash(i, t + 53);
    if (kind === 'cherry' && hash(i, t + 71) > 0.09) return [222 + a * 26, 176 + a * 46, 190 + a * 38, 3.4 + b * 2.4, 1, 5];
    if (kind === 'small' && hash(i, t + 71) > 0.4) return [214 + a * 34, 132 + a * 70, 164 + a * 56, 4 + b * 3, 0.8, 5];
    const g = kind === 'pine' ? 74 + a * 38 : kind === 'holly' ? 62 + a * 46 : kind === 'elm' ? 104 + a * 62 : kind === 'linden' ? 108 + a * 58 : 92 + a * 58;
    const len = kind === 'pine' ? 7 + b * 6 : kind === 'oak' ? 6 + b * 6 : kind === 'holly' ? 5 + b * 4 : 4.5 + b * 5;
    return [g * (kind === 'pine' ? 0.66 : 0.68 + b * 0.18), g, g * (kind === 'pine' ? 0.62 : 0.4 + c * 0.14), len, kind === 'pine' ? 0.12 : 0.36 + c * 0.2, 0];
  };
  const spray = (kind, tx, ty, seed, closed) => {
    const bg = leaf(kind, 3.3, seed), x0 = tx * TILE, y0 = ty * TILE;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const s = closed ? 0.5 + hash(x >> 2, y >> 2) * 0.16 : 0.8; px.set([bg[0] * s, bg[1] * s, bg[2] * s, closed ? 255 : 0], ((y0 + y) * W + x0 + x) * 4); }
    const n = closed ? 520 : kind === 'pine' ? 330 : 190;
    for (let i = 0; i < n; i++) {
      const an = hash(i, seed + 2) * 6.2832, rad = Math.sqrt(hash(i, seed + 9)) * (47 + 8 * Math.sin(an * 3 + seed) + 4 * Math.sin(an * 7));
      const cx = closed ? hash(i, seed + 5) * TILE : 64 + Math.cos(an) * rad, cy = closed ? hash(i, seed + 6) * TILE : 64 + Math.sin(an) * rad * 0.92;
      const [r, g, b, len, wide, petals] = leaf(kind, i, seed), head = an + (hash(i, seed + 17) - 0.5) * 2.4, c = Math.cos(head), s = Math.sin(head), deep = mix(closed ? 0.62 : 0.78, 1.06, i / n);
      for (let py = Math.floor(cy - len); py <= cy + len; py++) for (let qx = Math.floor(cx - len); qx <= cx + len; qx++) {
        let X = qx, Y = py;
        if (closed) { X = (X + TILE) % TILE; Y = (Y + TILE) % TILE; } else if (X < 2 || Y < 2 || X > TILE - 3 || Y > TILE - 3) continue;
        const dx = qx - cx, dy = py - cy; let e;
        if (petals) { const q = Math.hypot(dx, dy) / len; e = 1 - q / (0.7 + 0.3 * Math.abs(Math.cos((Math.atan2(dy, dx) + head) * 2.5))); }
        else { const u = (dx * c + dy * s) / len, v = (dy * c - dx * s) / (len * wide); e = 1 - Math.pow(Math.abs(u), 1.4) - v * v; }
        if (e <= 0) continue;
        const k = deep * (petals && e > 0.76 ? 0.82 : 1) * (0.93 + 0.12 * hash(X, Y)), o = ((y0 + Y) * W + x0 + X) * 4;
        px[o] = Math.min(255, r * k); px[o + 1] = Math.min(255, g * k); px[o + 2] = Math.min(255, b * k); px[o + 3] = Math.max(px[o + 3], Math.min(255, 120 + e * 490));
      }
    }
  };
  NAMES.forEach((k, i) => { for (const n of [0, 1]) spray(k, ...cellOf(k, n), i * 7 + n * 3 + 1, false); spray(k, i, 2, i * 5 + 90, true); });
  BARK.forEach(([tx, ty], n) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let v; const bend = 2.2 * Math.sin(y * 0.098 + x * 0.049) + 1.1 * Math.sin(y * 0.196);
      if (n) v = 74 + hash(x, y) * 10 + (Math.abs(Math.sin(y * 0.55 + Math.sin(x * 0.2))) < 0.12 ? -18 : 0);
      else v = 68 + Math.abs(Math.sin((x + bend) * 0.4418)) ** 0.3 * 44 + hash(x, y) * 10 + (Math.abs(Math.sin((x - bend * 1.3) * 0.3 + y * 0.06)) < 0.12 ? -14 : 0);
      px.set([v * (n ? 1.08 : 1.02), v * 0.94, v * (n ? 0.8 : 0.84), 255], ((ty * TILE + y) * W + tx * TILE + x) * 4);
    }
  });
  const t = new THREE.DataTexture(px, W, H); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** What a tree is put together from: triangles with their own normals, tints and places in the picture. */
class Growth {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  limb(a, b, r0, r1, sides, bark, tone = 1) {
    const d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l)), [tx, ty] = bark, at = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i <= sides; i++) {
      const t = i / sides * 6.2832, n = V(Math.sin(t), 0, Math.cos(t)).applyQuaternion(q), p = (k ? b : a).clone().addScaledVector(n, k ? r1 : r0);
      at.push(this.v(p, n, (tx + 0.03 + 0.94 * i / sides) / COLS, (ty + 0.03 + 0.94 * k * Math.min(1, l * 0.8)) / ROWS, [tone, tone, tone]));
    }
    for (let i = 0; i < sides; i++) { const o = at[i], w = sides + 1; this.i.push(o, o + 1, o + w, o + w, o + 1, o + w + 1); }
  }
  /** A card about p, seen from the side n points to; lit as the crown is at that place (up). */
  card(p, n, size, roll, tile, tone, up) {
    const a = V(-n.z, 0, n.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize().applyAxisAngle(n, roll); const b = n.clone().cross(a), [tx, ty] = tile, o = this.p.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.v(p.clone().addScaledVector(a, s * size).addScaledVector(b, t * size * 0.86), up, (tx + 0.02 + 0.48 * (s + 1)) / COLS, (ty + 0.02 + 0.48 * (t + 1)) / ROWS, tone);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('chiTint', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    g.userData.shared = g.userData.noTwin = g.userData.soldierOccluder = true; return g;
  }
}
const wide = (prof, t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const [a, x] = prof[i - 1], [b, y] = prof[i]; return mix(x, y, (t - a) / (b - a)); } return 0; };

function grow(kind, variant, far) {
  const K = KINDS[kind], g = new Growth(), bark = BARK[kind === 'cherry' || kind === 'small' || kind === 'holly' ? 1 : 0], base = K.y0 * K.h, tall = K.h - base, S = variant * 17 + 3;
  // where the crown's skin is, for a direction from its middle: a lumpy body turned about the trunk
  const skin = (d, k) => {
    const t = (d.y + 1) / 2, lump = 1 + 0.13 * Math.sin(Math.atan2(d.z, d.x) * 3 + S + d.y * 2.1) + 0.08 * Math.sin(Math.atan2(d.z, d.x) * 5 - S * 1.7 + d.y * 4);
    const r = K.r * wide(K.prof, t) * (kind === 'pine' || kind === 'holly' ? 1 + (lump - 1) * 0.4 : lump) * k, l = Math.hypot(d.x, d.z) || 1;
    return V(d.x / l * r, base + tall * (0.5 + (t - 0.5) * (0.5 + 0.5 * k)), d.z / l * r);
  };
  const lit = (p) => V(p.x / K.r, (p.y - base - tall * 0.42) / tall * 1.5, p.z / K.r).add(V(0, 0.32, 0)).normalize();
  const tone = (p, k) => { const y = (p.y - base) / tall, s = k * mix(0.6, 1.08, Math.min(1, Math.max(0, y * 1.15))); return K.tint.map((c) => c * s); };
  // the mass
  const ico = new THREE.IcosahedronGeometry(1, far ? 1 : 2), P = ico.attributes.position, [mx, my] = massOf(kind), idx = new Map(), at = [];
  for (let i = 0; i < P.count; i++) {
    const d = V(P.getX(i), P.getY(i), P.getZ(i)).normalize(), key = d.toArray().map((v) => Math.round(v * 500)).join(); let j = idx.get(key);
    if (j === undefined) { const p = skin(d, far ? 0.93 : 0.8), a = Math.atan2(d.z, d.x) / 6.2832 + 0.5; j = g.v(p, lit(p), (mx + 0.04 + 0.92 * Math.abs(((a * 4) % 2) - 1)) / COLS, (my + 0.04 + 0.92 * Math.abs(((d.y * 1.5 + 1.5) % 2) - 1)) / ROWS, tone(p, far ? 0.9 : 0.72)); idx.set(key, j); }
    at.push(j);
  }
  for (let i = 0; i < at.length; i += 3) if (at[i] !== at[i + 1] && at[i + 1] !== at[i + 2] && at[i] !== at[i + 2]) g.i.push(at[i], at[i + 1], at[i + 2]);
  ico.dispose();
  // the sprays on it
  const few = far ? (Q_LOW ? 11 : 14) : 0, n = few || { elm: 86, oak: 78, linden: 58, cherry: 62, small: 40, pine: 64, holly: 46 }[kind];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * (kind === 'holly' ? 1.95 : 1.86), l = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + S, d = V(Math.cos(a) * l, y, Math.sin(a) * l), p = skin(d, far ? 0.92 : 0.9 + hash(i, S) * 0.14);
    const N = lit(p), out = kind === 'pine' ? V(d.x, 0.75, d.z).normalize() : N.clone().add(V(hash(i, S + 1) - 0.5, hash(i, S + 2) - 0.4, hash(i, S + 3) - 0.5).multiplyScalar(0.9)).normalize();
    g.card(p, out, K.r * (far ? 0.62 * Math.sqrt(16 / few) : 0.36) * (0.8 + hash(i, S + 4) * 0.45) * (kind === 'elm' || kind === 'oak' ? 0.92 : 1.08), hash(i, S + 5) * 6.28, cellOf(kind, i % 2), tone(p, 0.86 + hash(i, S + 6) * 0.3), N);
  }
  // the wood
  const [r0, r1, th] = K.trunk, top = V((hash(S, 1) - 0.5) * 0.1, far ? Math.max(th, base + tall * 0.22) : th, (hash(S, 2) - 0.5) * 0.1), sides = far ? (Q_LOW ? 3 : 4) : 7;
  if (K.stems) for (let i = 0; i < (far ? 2 : K.stems); i++) { const a = i * 6.2832 / K.stems + S; g.limb(V(Math.cos(a) * 0.05, -0.03, Math.sin(a) * 0.05), V(Math.cos(a) * K.r * 0.34, th + 0.25, Math.sin(a) * K.r * 0.34), r0, r1, far ? 3 : 5, bark, 0.9); }
  else {
    if (!far) g.limb(V(0, -0.04, 0), V(0, 0.16, 0), r0 * 1.45, r0, sides, bark, 0.86);
    g.limb(V(0, far ? -0.04 : 0.16, 0), top, r0, r1, sides, bark, 0.95);
    if (!far) for (let i = 0; i < K.limbs; i++) { // (far off its trunk goes on up into the crown, and no limbs are drawn)
      const a = i * 6.2832 / K.limbs + S + hash(i, S) * 0.5, tip = skin(V(Math.cos(a) * 0.93, -0.36 + hash(i, S + 7) * 0.4, Math.sin(a) * 0.93), 0.62), mid = top.clone().lerp(tip, 0.5).add(V(0, K.h * (kind === 'elm' ? 0.05 : 0.02), 0));
      g.limb(top, mid, r1 * 0.66, r1 * 0.42, 5, bark, 0.92); g.limb(mid, tip, r1 * 0.42, 0.03, 4, bark, 0.88);
    }
  }
  return g.build();
}

let _trees = null, _wood = null;
/** (x, z, scale, kind) => a tree standing there. The same tree at the same place, every run. */
export function createDcTrees(K, lite = false, glb = true) {
  if (!_trees) {
    _wood = new THREE.MeshStandardMaterial({ name: 'DC tree', map: leafAtlas(), side: THREE.DoubleSide, roughness: 0.96 }); _wood.userData.shared = true; chicagoTreeSurface(_wood);
    _trees = {}; for (const k of NAMES) _trees[k] = (KINDS[k].two ? [0, 1] : [0]).map((v) => ({ near: grow(k, v, false), far: grow(k, v, true) }));
  }
  for (const k of NAMES) for (const t of _trees[k]) K.registerLod1(t.near, t.far);
  return (x = 0, z = 0, scale = 1, kind = 'elm') => {
    const set = _trees[kind] || _trees.oak, seed = hash(x, z), t = set[Math.floor(seed * set.length)], root = new THREE.Group(), m = new THREE.Mesh(glb ? t.near : t.far, _wood);
    m.receiveShadow = true; root.add(m);
    root.position.set(x, 0, z); root.rotation.y = hash(z, x * 3) * 6.2832; const high = t.near.boundingBox?.max.y ?? (t.near.computeBoundingBox(), t.near.boundingBox.max.y); // (under 6 u: what is higher, and as broad as an elm, is taken for a house and does not fall: city.js)
    root.scale.set(scale * (0.93 + seed * 0.14), Math.min(scale * (0.9 + hash(z, x) * 0.2), 5.9 / high), scale);
    root.userData.instance = true; root.userData.instanceTile = !glb ? 4000 : lite ? 480 : 160; root.userData.instanceLodDistance = lite ? 200 : Q_LOW ? 40 : 110;
    root.name = 'DC tree ' + kind; return root;
  };
}
