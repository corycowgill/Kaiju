// What Seattle's parks and squares are furnished with (seattleParks.js, seattleMonuments.js, seattleWaterfront.js): the ground's
// surfaces, beds and their plants, benches, lamps, railings, and the water of the fountains. Small things of one district share one
// mesh that wears the buildings' sheet (seattleKit.js skin), and are still trodden down one by one. Units: .2 u a metre.
import * as THREE from 'three';
import { drape } from '../groundStand.js';
import { Skin, skin, METAL, SHINY, GLOW, ringOf, rect, turnOf } from './seattleKit.js';
import { seattleGround } from './seattleMaterials.js';
import { chicagoWeather } from './chicagoMaterials.js';

export const hash = (x, z = 0) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
export const inside = (x, z, R) => { let o = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < (R[j][0] - R[i][0]) * (z - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) o = !o; return o; };
/** In a polygon given as [outline, hole, hole ..]. */
export const within = (x, z, P) => inside(x, z, P[0]) && !P.slice(1).some((h) => inside(x, z, h));

// ---- the ground's surfaces ----
const css = (h, k = 1) => { const f = (s) => Math.max(0, Math.min(255, Math.round((h >> s & 255) * k))); return `rgb(${f(16)},${f(8)},${f(0)})`; };
const seeded = (n) => { let s = n * 7919 + 17; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
/** A paving drawn on a canvas that repeats: f(g, size, random). */
function paving(f, size = 512) { const c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size, seeded(size + f.length)); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; return t; }
const grain = (g, S, r, c, n, a = 0.12) => { for (let i = 0; i < n; i++) { g.fillStyle = css(c, 1 - a + r() * a * 2); g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 2); } };
/** Long planks of light concrete, broken joints. */
const PLANKS = (g, S, r) => { g.fillStyle = css(0xc9c5b9); g.fillRect(0, 0, S, S); const n = 8, h = S / n; for (let j = 0; j < n; j++) { let x = -(j * 0.37 % 1) * S * 0.5; while (x < S) { const w = S * 0.5; const t = 0.93 + r() * 0.12; g.fillStyle = css(0xc9c5b9, t); g.fillRect(x, j * h, w, h); g.fillStyle = css(0x8f8b80); g.fillRect(x, j * h, 1.6, h); x += w; } g.fillStyle = css(0x9a968a); g.fillRect(0, j * h, S, 1.6); } grain(g, S, r, 0xc4c0b4, 2600, 0.1); };
/** Bricks laid two by two, turned about. */
const BRICKS = (g, S, r) => { g.fillStyle = css(0x7d6a5c); g.fillRect(0, 0, S, S); const n = 8, q = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < 2; k++) { g.fillStyle = css([0x9a5a44, 0xa6644a, 0x8c4f3e, 0xa86f56][Math.floor(r() * 4)], 0.86 + r() * 0.26); if ((i + j) % 2) g.fillRect(i * q + 1, j * q + k * q / 2 + 1, q - 2, q / 2 - 2); else g.fillRect(i * q + k * q / 2 + 1, j * q + 1, q / 2 - 2, q - 2); } };
/** Grey stone setts in running rows. */
const SETTS = (g, S, r) => { g.fillStyle = css(0x55524c); g.fillRect(0, 0, S, S); const n = 16, q = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < 9; i++) { const w = S / 8, x = i * w - (j % 2) * w / 2; g.fillStyle = css([0x8f8b84, 0x7c7974, 0x9c968c, 0x86807a][Math.floor(hash(i % 8, j) * 4)], 0.86 + hash(j, i % 8) * 0.26); g.fillRect(x + 1.5, j * q + 1.5, w - 3, q - 3); } grain(g, S, r, 0x86827a, 1600); };
/** Granite in a basket weave of three tones (Westlake Park). */
const WEAVE = (g, S) => { const n = 4, q = S / n, T = [0xc2b8ae, 0x8c8580, 0xa6786c]; g.fillStyle = css(0x77706a); g.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { g.fillStyle = css(T[((i + j) % 2 ? 1 : 0) + (k === 1 ? 1 : 0)], 0.94 + hash(i * 3 + k, j) * 0.12); if ((i + j) % 2) g.fillRect(i * q + 1, j * q + k * q / 3 + 1, q - 2, q / 3 - 2); else g.fillRect(i * q + k * q / 3 + 1, j * q + 1, q / 3 - 2, q - 2); } };
/** Setts of bluish glass let into concrete (the waterfront's light bands). */
const GLASS = (g, S, r) => { g.fillStyle = css(0xb9bcb8); g.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.fillStyle = css([0x5f8fa8, 0x86aebc, 0xb6cfd4, 0x4f7d98][Math.floor(r() * 4)], 0.9 + r() * 0.2); g.fillRect(i * S / 16 + 2, j * S / 16 + 2, S / 16 - 4, S / 16 - 4); } };

let _ground = null;
export function groundOf(kind) {
  const M = _ground ||= new Map(); if (M.has(kind)) return M.get(kind);
  const of = (base, r, g, b) => { const q = seattleGround(new THREE.MeshStandardMaterial({ roughness: 1 }), base); q.color.setRGB(r, g, b); return q; };
  const own = (paint, r, g, b, tile, size) => { const q = of('pavement', r, g, b); q.map = paving(paint, size); q.userData = {}; q.normalScale.set(0.12, 0.12); return chicagoWeather(q, 1, 1, tile); };
  const make = {
    lawn: () => of('lawn', 0.92, 0.88, 0.8), meadow: () => of('lawn', 1.75, 1.1, 0.8), wood: () => of('lawn', 0.62, 0.52, 0.5), bed: () => of('gravel', 0.86, 0.66, 0.46), dirt: () => of('gravel', 1.7, 1.3, 0.95),
    conc: () => of('pavement', 1.12, 1.08, 1.0), stone: () => of('plaza', 1.05, 1.03, 1), asph: () => of('asphalt', 1.75, 1.72, 1.66), gravel: () => of('gravel', 2.3, 2.1, 1.75), beach: () => of('beach', 1, 0.98, 0.95), rock: () => of('rock', 0.95, 0.93, 0.9), deck: () => of('pier', 1.15, 1.1, 1.05), track: () => of('asphalt', 1.2, 1.5, 1.4),
    pale: () => own(PLANKS, 1, 0.99, 0.96, 3.2), brick: () => own(BRICKS, 0.95, 0.92, 0.9, 1.4), setts: () => own(SETTS, 1, 1, 1, 1.8), weave: () => own(WEAVE, 1, 1, 1, 1.6), glass: () => own(GLASS, 1, 1, 1, 0.9, 256), turf: () => of('lawn', 1.12, 1.02, 0.9),
  }[kind];
  const m = make(); m.name = 'seattle park ' + kind; m.polygonOffset = true; m.polygonOffsetUnits = -3; m.userData.shared = true; M.set(kind, m); return m;
}

// ---- small things in one mesh, trodden down one by one ----
export class Beds {
  constructor(lite) { this.lite = lite; this.a = new Skin(lite); this.list = []; }
  /** What fn puts into the mesh at x, z is one thing of radius r. */
  piece(x, z, r, fn) { const v = this.a.a.pos.length / 3, i = this.a.a.idx.length; fn(this.a); const n = this.a.a.pos.length / 3 - v; if (n) this.list.push({ x, z, r, v, n, i, m: this.a.a.idx.length - i }); return this; }
  build(scene, world, name = 'park beds') {
    const L = this.list, A = this.a.a; if (!L.length) return null;
    const CELL = 6, key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL), cells = new Map(), pos = new Float32Array(A.pos.length), nor = new Float32Array(A.nor.length), uv = new Float32Array(A.uv.length), idx = new Uint32Array(A.idx.length);
    L.sort((p, q) => key(p.x, p.z) - key(q.x, q.z)); let v = 0, i = 0, far = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; // (neighbours together: a footstep is a short run of the buffer)
    for (const p of L) {
      for (let k = 0; k < p.n * 3; k++) { pos[v * 3 + k] = A.pos[p.v * 3 + k]; nor[v * 3 + k] = A.nor[p.v * 3 + k]; } for (let k = 0; k < p.n * 2; k++) uv[v * 2 + k] = A.uv[p.v * 2 + k]; for (let k = 0; k < p.m; k++) idx[i++] = A.idx[p.i + k] - p.v + v;
      p.at = v; v += p.n; far = Math.max(far, p.r); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); const k = key(p.x, p.z); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p);
    }
    const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3); g.setAttribute('position', at); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, skin()); m.name = name; m.receiveShadow = true; m.castShadow = !this.lite; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); this.a = null; this.list = null;
    world?.fellHooks?.push((x, z, rad) => {
      const R = rad + far; if (x < x0 - R || x > x1 + R || z < z0 - R || z > z1 + R) return; let a = Infinity, b = -1;
      for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
        const c = cells.get(cx * 8192 + cz); if (!c) continue;
        for (let k = c.length - 1; k >= 0; k--) { const p = c[k]; if ((p.x - x) ** 2 + (p.z - z) ** 2 > (rad + p.r) ** 2) continue; c[k] = c[c.length - 1]; c.pop(); const jx = (hash(p.x, p.z) - 0.5) * 0.12, jz = (hash(p.z, p.x) - 0.5) * 0.12, P = at.array; for (let q = p.at * 3; q < (p.at + p.n) * 3; q += 3) { P[q] += jx; P[q + 1] = 0.075 + Math.max(0, P[q + 1] - 0.05) * 0.1; P[q + 2] += jz; } drape(at, p.at, p.n); a = Math.min(a, p.at); b = Math.max(b, p.at + p.n); }
      }
      if (b > 0) { at.addUpdateRange(a * 3, (b - a) * 3); at.needsUpdate = true; }
    });
    return m;
  }
}

// ---- plants (a: a Skin; x, z in its frame) ----
const TAU = 6.28318;
/** A bush: a rounded, uneven head of leaves. */
export function shrub(a, x, z, r, h, c = 'bush', y = 0, n = 7) { return a.heap(c, x, y, z, r, h, n, [[0.82, 0], [1, 0.45], [0.62, 0.88], [0, 1]], (i, k) => 0.72 + 0.5 * hash(x * 3.1 + i, z + k)); }
/** Blades: grasses, iris, reeds. */
export function blades(a, x, z, r, h, c, n = 7, y = 0) {
  for (let i = 0; i < n; i++) { const t = hash(x + i * 0.37, z) * TAU + i * 2.4, q = hash(z, x + i), l = r * (0.3 + q * 0.9), C = Math.cos(t), S = Math.sin(t), bx = x + C * r * 0.2, bz = z + S * r * 0.2, w = 0.03, H = h * (0.7 + 0.5 * hash(i, x + z)); a.tri(c, [bx - S * w, y, bz + C * w], [bx + S * w, y, bz - C * w], [x + C * l, y + H, z + S * l]).tri(c, [bx + S * w, y, bz - C * w], [bx - S * w, y, bz + C * w], [x + C * l, y + H, z + S * l]); }
  return a;
}
/** A sword fern: fronds bent out. */
export function fern(a, x, z, r, c = 0x4f7a3a, y = 0) { for (let i = 0; i < 6; i++) { const t = hash(x, z) * 6 + i * 1.047, C = Math.cos(t), S = Math.sin(t), w = r * 0.16; for (const s of [1, -1]) { a.quad(c, [x, y + 0.01, z], [x + C * r * 0.55 + S * w * s, y + r * 0.62, z + S * r * 0.55 - C * w * s], [x + C * r, y + r * 0.4, z + S * r], [x + C * r * 0.55 - S * w * s, y + r * 0.62, z + S * r * 0.55 + C * w * s]); } } return a; }
/** Flowers: a low cushion of green with heads of colour. */
export function flowers(a, x, z, r, c, y = 0) { shrub(a, x, z, r, r * 0.55, 'bush', y, 5); for (let i = 0; i < 9; i++) { const t = i * 2.4 + hash(x, z) * 6, l = r * 0.85 * Math.sqrt(hash(i, x)), q = r * 0.1, X = x + Math.cos(t) * l, Z = z + Math.sin(t) * l, Y = y + r * (0.62 - 0.2 * l / r); a.quad(c, [X - q, Y, Z + q], [X + q, Y, Z + q], [X + q, Y + 0.02, Z - q], [X - q, Y + 0.02, Z - q]); } return a; }
/** What grows in a bed by its sort: a palette of plantings. h: 0..1 by place. */
export const PLANT = {
  bed: (a, x, z, k, y = 0) => { const r = 0.24 + k * 0.2; if (k < 0.3) blades(a, x, z, r, 0.34 + k, [0x8a9a55, 0xa89a5c, 0x6f8a4a][Math.floor(k * 9.9)], 7, y); else if (k < 0.62) shrub(a, x, z, r, r * 0.95, k < 0.5 ? 'bush' : 'bushL', y); else if (k < 0.82) fern(a, x, z, r * 1.15, 0x4c7434, y); else flowers(a, x, z, r, [0xd8d2c0, 0xb03a5a, 0x7a5aa8, 0xe0b23a][Math.floor((k - 0.82) * 22)] || 0xd8d2c0, y); },
  wood: (a, x, z, k, y = 0) => { const r = 0.3 + k * 0.3; if (k < 0.42) fern(a, x, z, r, 0x446b30, y); else shrub(a, x, z, r, r * (0.8 + (k * 7 % 1) * 0.6), k < 0.84 ? 'bush' : 'bushL', y); },
  meadow: (a, x, z, k, y = 0) => { if (k < 0.12) flowers(a, x, z, 0.22, [0xd8b23a, 0x7a62b0][k < 0.06 ? 0 : 1], y); else blades(a, x, z, 0.26 + k * 0.14, 0.26 + k * 0.3, [0xb7a763, 0xa39a55, 0x8f9a52, 0xc2b070][Math.floor(k * 3.99)], 6, y); },
  shore: (a, x, z, k, y = 0) => { const r = 0.26 + k * 0.2; if (k < 0.5) blades(a, x, z, r * 1.2, 0.36 + k * 0.5, [0x9aa572, 0xb0a062, 0x7f9a80][Math.floor(k * 5.9)], 8, y); else if (k < 0.72) fern(a, x, z, r * 1.2, 0x4f7a3c, y); else shrub(a, x, z, r, r, k < 0.86 ? 'bush' : 'bushL', y); },
};

// ---- furniture (each about its own middle, facing +z). Larger than the houses, like the people who use it (scale.js): .34 u a metre ----
const IRON = METAL + 0x3a4045, WOOD = 0xa77c52, DARK = 0x3b3f42;
export const F = {
  bench: (a) => { for (const x of [-0.26, 0.26]) a.box(IRON, 0.035, 0.15, 0.17, x, 0, 0).box(IRON, 0.03, 0.17, 0.03, x, 0.15, -0.08); for (let i = 0; i < 3; i++) a.box(WOOD, 0.64, 0.02, 0.05, 0, 0.15, -0.05 + i * 0.055); for (let i = 0; i < 2; i++) a.box(WOOD, 0.64, 0.05, 0.02, 0, 0.21 + i * 0.065, -0.09); },
  slab: (a, l = 0.7, c = 0xb9b4a8) => a.box(c, l, 0.15, 0.17, 0, 0, 0),
  timber: (a, l = 1.6) => { a.box(0x6d5a45, l, 0.09, 0.2, 0, 0.07, 0, 0, 0x9a8263); for (const x of [-0.38, 0.38]) a.box(0x3c3f41, 0.06, 0.07, 0.16, x * l, 0, 0); },
  bin: (a, c = 0x35523f) => { a.cyl(c, 0.075, 0.066, 0.29, 7).cyl(DARK, 0.03, 0.08, 0.05, 7, 0, 0.29, 0); },
  bollard: (a, c = IRON) => { a.cyl(c, 0.035, 0.042, 0.28, 6); },
  racks: (a, n = 3) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.26; a.pipe(METAL + 0x9aa0a4, [[x, 0, -0.13], [x, 0.26, -0.13], [x, 0.26, 0.13], [x, 0, 0.13]], 0.014, 3); } },
  table: (a, c = 0) => { a.cyl(0x8c9094, 0.2, 0.2, 0.02, 8, 0, 0.25, 0).limb(IRON, [0, 0, 0], [0, c ? 0.8 : 0.25, 0], 0.016, 0.016, 4); for (let i = 0; i < 3; i++) { const t = i * 2.1 + 0.4; a.box(0x5b6a70, 0.12, 0.14, 0.12, Math.cos(t) * 0.33, 0, Math.sin(t) * 0.33, t); } if (c) a.cyl(c, 0.02, 0.44, 0.13, 8, 0, 0.7, 0); },
  picnic: (a) => { a.box(WOOD, 0.62, 0.03, 0.26, 0, 0.24, 0); for (const z of [-0.24, 0.24]) a.box(WOOD, 0.62, 0.025, 0.09, 0, 0.14, z); for (const x of [-0.2, 0.2]) a.bar(DARK, [x, 0, -0.26], [x, 0.24, 0], 0.03).bar(DARK, [x, 0, 0.26], [x, 0.24, 0], 0.03); },
  planter: (a, w = 0.7, d = 0.7, c = 0xb4afa4, h = 0.18) => { a.box(c, w, h, d, 0, 0, 0, 0, 0x4a3a2a); PLANT.bed(a, 0, 0, 0.45, h); PLANT.bed(a, w * 0.25, d * 0.22, 0.2, h); PLANT.bed(a, -w * 0.25, -d * 0.2, 0.9, h); },
  boulder: (a, r = 0.3, c = 0x85827b, x = 0, z = 0, y = 0) => { a.heap(c, x, y, z, r, r * 0.95, 7, [[1, 0], [1.02, 0.4], [0.66, 0.9], [0, 1]], (i, k) => 0.78 + 0.44 * hash(i + r * 10 + x, k + z)); },
  log: (a, l = 1.6, r = 0.1, c = 0x9c8f7e) => { a.limb(c, [-l / 2, r * 0.8, 0], [l / 2, r * 0.7, 0.02], r, r * 0.8, 6).disc(0xc0b29a, r, -l / 2, r * 0.8, 0, -Math.PI / 2, 6).disc(0xc0b29a, r * 0.8, l / 2, r * 0.7, 0.02, Math.PI / 2, 6); },
  sign: (a, c = 0x2f5a4a) => { for (const x of [-0.16, 0.16]) a.box(IRON, 0.03, 0.42, 0.03, x, 0, 0); a.box(c, 0.44, 0.24, 0.03, 0, 0.2, 0); for (let i = 0; i < 3; i++) a.box(0xe8e4d6, 0.3 - i * 0.06, 0.02, 0.005, -0.03, 0.38 - i * 0.055, 0.017); },
  // (Freeway Park: a box of board-marked concrete full of earth; the plants that hang over its rim)
  terrace: (a, w, d, h) => { a.box('conc', w, h, d, 0, 0, 0, 0, 0x4a3a2a); const n = Math.max(2, Math.round(w * d * 1.5)); for (let i = 0; i < n; i++) { const x = (hash(i + w, d) - 0.5) * (w - 0.3), z = (hash(d + i, w) - 0.5) * (d - 0.3), k = hash(w * i, h + d); (k < 0.45 ? shrub(a, x, z, 0.26 + k * 0.3, 0.24 + k * 0.3, k < 0.25 ? 'bush' : 'bushL', h) : k < 0.75 ? fern(a, x, z, 0.32, 0x4c7434, h) : blades(a, x, z, 0.24, 0.3, 0x7f9a50, 6, h)); } },
  pingpong: (a) => { a.box(0x2f6f9a, 0.93, 0.025, 0.52, 0, 0.26, 0, 0, 0x3a80ac).box(0xf0f0ea, 0.93, 0.006, 0.012, 0, 0.285, 0).box(0xdfe3e4, 0.012, 0.055, 0.56, 0, 0.285, 0); for (const x of [-0.32, 0.32]) a.box(IRON, 0.05, 0.26, 0.4, x, 0, 0); },
  chess: (a) => { a.cyl(0xa8a498, 0.05, 0.08, 0.24, 6).box(0xb9b4a8, 0.3, 0.03, 0.3, 0, 0.24, 0); for (let i = 0; i < 4; i++) a.box(i % 2 ? 0x2a2c2e : 0xe6e0d0, 0.1, 0.004, 0.1, (i % 2 - 0.5) * 0.1, 0.27, ((i >> 1) - 0.5) * 0.1); for (const s of [-1, 1]) a.box(0xa8a498, 0.13, 0.14, 0.13, 0, 0, s * 0.3); },
  climber: (a) => { const c = [0xd9542a, 0x2f7fb0, 0xe0a82a]; for (let i = 0; i < 6; i++) { const q = i * 1.0472, C = Math.cos(q), S = Math.sin(q); a.limb(METAL + 0x9aa3a8, [C * 0.5, 0, S * 0.5], [0, 0.95, 0], 0.016, 0.016, 4); for (const t of [0.3, 0.58]) { const q1 = q + 1.0472, r = 0.5 * (1 - t); a.limb(c[i % 3], [C * r, t * 0.95, S * r], [Math.cos(q1) * r, t * 0.95, Math.sin(q1) * r], 0.014, 0.014, 3); } } a.ball(c[0], 0.05, 0, 0.96, 0, 6); },
  slide: (a) => { a.box(0x2f7fb0, 0.3, 0.05, 0.3, 0, 0.5, -0.35); for (const x of [-0.13, 0.13]) for (const z of [-0.48, -0.22]) a.limb(METAL + 0x9aa3a8, [x, 0, z], [x, 0.82, z], 0.014, 0.014, 4); a.hip(0xd9542a, 0.36, 0.36, 0.16, 0, 0.82, -0.35, 0, 0.03); a.quad(SHINY + 0xe0a82a, [-0.11, 0.06, 0.55], [0.11, 0.06, 0.55], [0.11, 0.54, -0.2], [-0.11, 0.54, -0.2]); for (const x of [-0.11, 0.11]) a.bar(0xd9942a, [x, 0.09, 0.55], [x, 0.58, -0.2], 0.02, 0.07); for (let i = 0; i < 3; i++) a.box(0x8f9498, 0.24, 0.015, 0.03, 0, 0.12 + i * 0.13, -0.52); },
  swing: (a) => { for (const x of [-0.55, 0.55]) for (const s of [-1, 1]) a.limb(0x3f8fb0, [x, 0, s * 0.26], [x, 0.72, 0], 0.018, 0.018, 4); a.limb(0x3f8fb0, [-0.55, 0.72, 0], [0.55, 0.72, 0], 0.018, 0.018, 4); for (const x of [-0.25, 0.25]) { for (const s of [-0.06, 0.06]) a.limb(0x8f9498, [x + s, 0.72, 0], [x + s, 0.2, 0.04], 0.005, 0.005, 3); a.box(0x222426, 0.15, 0.015, 0.07, x, 0.19, 0.04); } },
  hoop: (a) => { a.pipe(IRON, [[0, 0, -0.3], [0, 0.95, -0.3], [0, 1.08, -0.04]], 0.026, 5).box(0xf0f0ea, 0.42, 0.3, 0.015, 0, 1.02, 0).box(0xc8402a, 0.14, 0.1, 0.018, 0, 1.06, 0); for (let i = 0; i < 6; i++) { const p = i * 1.0472, q = p + 1.0472; a.limb(0xd9542a, [Math.cos(p) * 0.08, 1.04, 0.1 + Math.sin(p) * 0.08], [Math.cos(q) * 0.08, 1.04, 0.1 + Math.sin(q) * 0.08], 0.007, 0.007, 3); } },
  // (a garden plot between old sleepers; what grows there, by its number)
  plot: (a, w, d, n = 0) => { for (const s of [-1, 1]) a.box(0x7a5f45, w, 0.13, 0.06, 0, 0, s * (d / 2 - 0.03), 0, 0x937556).box(0x7a5f45, 0.06, 0.13, d, s * (w / 2 - 0.03), 0, 0, 0, 0x937556); a.quad(0x46352a, [-w / 2, 0.1, d / 2], [w / 2, 0.1, d / 2], [w / 2, 0.1, -d / 2], [-w / 2, 0.1, -d / 2]); const k = n % 5, m = 3; for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const x = (i / (m - 1) - 0.5) * (w - 0.34), z = (j / 2 - 0.5) * (d - 0.34); if (k === 0) shrub(a, x, z, 0.12, 0.13, 'bushL', 0.1, 5); else if (k === 1) { if (j === 1) a.limb(0xb09a70, [x, 0.1, 0], [x + 0.03, 0.72, 0], 0.01, 0.008, 3); blades(a, x, z * 0.3, 0.12, 0.5, 0x5f8f3a, 5, 0.1); } else if (k === 2) flowers(a, x, z, 0.11, [0xe0b23a, 0xc8402a, 0xb04a8a][i], 0.1); else if (k === 3) blades(a, x, z, 0.12, 0.2, 0x7fa04a, 5, 0.1); else fern(a, x, z, 0.15, 0x6f9a3a, 0.1); } },
  shed: (a) => { a.box('cedar', 0.8, 0.6, 0.6).gable('shake', 0.6, 0.8, 0.2, 0, 0.6, 0, Math.PI / 2, 0.07, 'cedar').box(0x4a6a5a, 0.24, 0.46, 0.02, -0.12, 0, 0.3).box(0x9ab4bc, 0.16, 0.14, 0.02, 0.22, 0.28, 0.3); },
  coop: (a) => { a.box('cedar', 0.42, 0.34, 0.42, -0.3, 0.14, 0).gable('shake', 0.42, 0.42, 0.14, -0.3, 0.48, 0, 0, 0.05, 'cedar'); a.rail(0x8a8f86, [[-0.08, -0.21], [0.55, -0.21], [0.55, 0.21], [-0.08, 0.21]], 0, 0.34, 0.12, 0.006); for (let i = 0; i < 3; i++) a.heap([0xf0ece0, 0x8a4a2a, 0x2a2a2a][i], 0.08 + i * 0.16, 0, (i % 2 - 0.5) * 0.16, 0.045, 0.09, 5); },
  // (a building site's stores: planks or pipes on bearers; a rubbish skip)
  stack: (a, n = 0) => { for (const x of [-0.45, 0.45]) a.box(0x5a4a3c, 0.07, 0.06, 0.6, x, 0, 0); if (n % 2) for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) a.limb(METAL + [0x8f989c, 0x3f7fb0][n >> 1 & 1], [-0.75, 0.12 + r * 0.105, (i - (3 - r) / 2) * 0.13], [0.75, 0.12 + r * 0.105, (i - (3 - r) / 2) * 0.13], 0.06, 0.06, 6); else a.box(0xb08a5c, 1.5, 0.3, 0.52, 0, 0.06, 0).box(0xc49e6c, 1.5, 0.12, 0.4, 0, 0.36, 0); },
  skip: (a, c = 0x2f7f6a) => { a.prism(c, [[-0.4, 0.24], [-0.4, -0.24], [0.4, -0.24], [0.4, 0.24]], 0.03, 0.3, 0x5a5248); a.box(c, 0.1, 0.05, 0.56, 0, 0.3, 0); for (let i = 0; i < 4; i++) a.box(0xa8a090, 0.16, 0.1, 0.14, -0.26 + i * 0.17, 0.32, (i % 2 - 0.5) * 0.2, i); },
  hut: (a) => { a.box(0xc9cdc8, 0.62, 0.52, 0.42, 0, 0.03, 0, 0, 0x8f9694).box(0x5a666c, 0.2, 0.4, 0.015, -0.12, 0.03, 0.212).box(0x9fbcc6, 0.18, 0.14, 0.015, 0.16, 0.27, 0.212); },
  gull: (a) => { a.heap(0xeceae2, 0, 0.05, 0, 0.055, 0.1, 6, [[0.5, 0], [1, 0.45], [0.5, 0.95], [0, 1]], () => 1, 0.8, 1.7).ball(0xf4f2ec, 0.032, 0, 0.17, 0.075, 6).limb(0xe0a63a, [0, 0.165, 0.1], [0, 0.155, 0.15], 0.01, 0.004, 3).box(0x7f8a90, 0.09, 0.02, 0.13, 0, 0.115, -0.03); for (const x of [-0.018, 0.018]) a.limb(0xd98a5a, [x, 0, 0], [x, 0.06, 0], 0.005, 0.005, 3); },
  tank: (a) => { a.cyl('rib', 0.3, 0.3, 0.8, 10).lathe(METAL + 0x8a9296, [[0.33, 0.8], [0.02, 0.94]], 10).pipe(METAL + 0x5f6a70, [[0.31, 0.7, 0], [0.4, 0.7, 0], [0.4, 0.04, 0]], 0.02, 4); },
  pillar: (a, h = 0.3, w = 0.3, c = 'gran') => a.box(c, w, h, w, 0, 0, 0),
};

// ---- lamps: each sort one model, instanced ----
export const LAMPS = {
  // Seattle Center and the plain parks: a grey pole with a flat round head
  post: (a) => { a.limb(METAL + 0x5b6368, [0, 0, 0], [0, 1.12, 0], 0.03, 0.02, 6).cyl(DARK, 0.055, 0.06, 0.05, 8).lathe(METAL + 0x5b6368, [[0.02, 1.1], [0.16, 1.17], [0.17, 1.2], [0.04, 1.24], [0.01, 1.25]], 9).cap(GLOW + 0xfff2d0, ringOf(0.14, 9), 1.168, [], true); },
  // the waterfront: tall slim masts with two arms to unlike sides
  mast: (a) => { a.limb(METAL + 0x8c9296, [0, 0, 0], [0, 2.3, 0], 0.035, 0.018, 6).box(METAL + 0x8c9296, 0.035, 0.03, 0.62, 0, 2.2, 0.28).box(METAL + 0x8c9296, 0.035, 0.03, 0.4, 0, 1.6, -0.18); a.box(METAL + 0x70777c, 0.08, 0.035, 0.26, 0, 2.19, 0.52).box(METAL + 0x70777c, 0.07, 0.035, 0.18, 0, 1.59, -0.34); a.quad(GLOW + 0xfff0cc, [-0.03, 2.186, 0.41], [0.03, 2.186, 0.41], [0.03, 2.186, 0.63], [-0.03, 2.186, 0.63]); },
  // Pioneer Square: cast iron with five globes
  globes: (a) => { const c = METAL + 0x24322c; a.cyl(c, 0.06, 0.1, 0.16, 8).limb(c, [0, 0.16, 0], [0, 0.86, 0], 0.035, 0.025, 6).cyl(c, 0.05, 0.03, 0.05, 6, 0, 0.82, 0); for (let i = 0; i < 4; i++) { const t = i * 1.5708, C = Math.cos(t) * 0.17, S = Math.sin(t) * 0.17; a.pipe(c, [[0, 0.78, 0], [C * 0.8, 0.76, S * 0.8], [C, 0.84, S]], 0.014, 3).ball(GLOW + 0xfff6e2, 0.065, C, 0.9, S, 7); } a.ball(GLOW + 0xfff6e2, 0.075, 0, 1.0, 0, 7); },
  // Chinatown: a red post with a lantern under a little tiled roof
  lantern: (a) => { const c = 0xa82a22; a.box(0x7a7468, 0.13, 0.08, 0.13).limb(c, [0, 0.08, 0], [0, 0.98, 0], 0.032, 0.028, 6).bar(c, [0, 0.92, 0], [0, 0.98, 0.24], 0.03).lathe(GLOW + 0xffd9a0, [[0.05, 0.66], [0.085, 0.72], [0.085, 0.8], [0.05, 0.86]], 7, 0, 0, 0.24).hip(0x2f6a55, 0.2, 0.2, 0.07, 0, 0.87, 0.24, 0, 0.03).box(0xd6a83a, 0.05, 0.05, 0.05, 0, 0.98, 0); },
};
/** A model of its own for a small thing that stands in many places: at(x, z, ry, s) puts one. It tips over like any lamp. */
export function many(scene, fn, lite = false) {
  const a = new Skin(lite); fn(a); const m0 = a.build().children[0], g = m0.geometry; let n = 0;
  const at = (x, z, ry = 0, s = 1, y = 0) => { const o = new THREE.Group(), m = new THREE.Mesh(g, m0.material); m.receiveShadow = true; o.add(m); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.matrixAutoUpdate = false; o.updateMatrix(); o.userData.instance = true; o.userData.instanceTile = Infinity; scene.add(o); n++; };
  Object.defineProperty(at, 'n', { get: () => n }); return at;
}

/** The pieces of a line, each no longer than `most`: f(a, b, middle x, middle z, length, heading). */
export function along(P, most, f) { for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.02) continue; const n = Math.max(1, Math.ceil(l / most)); for (let k = 0; k < n; k++) { const p = [ax + (bx - ax) * k / n, az + (bz - az) * k / n], q = [ax + (bx - ax) * (k + 1) / n, az + (bz - az) * (k + 1) / n]; f(p, q, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, l / n, Math.atan2(-(bz - az), bx - ax)); } } }

// ---- water that runs: every jet and fall of the city in one mesh ----
let _water = null;
const water = () => { if (_water) return _water; _water = new THREE.MeshStandardMaterial({ name: 'seattle fountain water', color: 0xeaf5fa, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }); _water.userData.shared = true; return _water; };
const RINGS = 8, SIDES = 4;
/** Jets: { x, y, z, dx, dz (how far it carries), h, r, i } of fountains: { x, z, jets, play(t, i, n) -> 0..1.4, on() -> does it still run, y }.
 *  Falls: { a: [x, z], b: [x, z], y1, y0, out: [dx, dz], cols }. */
export class Waters {
  constructor() { this.f = []; }
  add(o) { o.jets ||= []; o.falls ||= []; o.burst = -1; this.f.push(o); return o; }
  build(scene, world, animators, lite) {
    let nv = 0, ni = 0; for (const o of this.f) { o.at = nv; for (const j of o.jets) { j.v = nv; nv += RINGS * SIDES; ni += (RINGS - 1) * SIDES * 6; } for (const w of o.falls) { w.cols ||= Math.max(3, Math.round(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) / 0.11)); w.v = nv; nv += w.cols * 10; ni += w.cols * 4 * 6; } o.n = nv - o.at; }
    if (!nv) return null; const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni), at = new THREE.BufferAttribute(P, 3); at.setUsage(THREE.DynamicDrawUsage); let k = 0;
    for (let i = 0; i < nv; i++) N[i * 3 + 1] = 1;
    for (const o of this.f) { for (const j of o.jets) for (let a = 0; a + 1 < RINGS; a++) for (let b = 0; b < SIDES; b++) { const p = j.v + a * SIDES + b, q = j.v + a * SIDES + (b + 1) % SIDES; I[k++] = p; I[k++] = p + SIDES; I[k++] = q; I[k++] = q; I[k++] = p + SIDES; I[k++] = q + SIDES; } for (const w of o.falls) for (let c = 0; c < w.cols; c++) for (let r = 0; r < 4; r++) { const p = w.v + c * 10 + r; I[k++] = p; I[k++] = p + 5; I[k++] = p + 1; I[k++] = p + 1; I[k++] = p + 5; I[k++] = p + 6; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const pose = (o, t) => {
      const live = o.on ? o.on() : true; if (!live && o.burst < 0) o.burst = t; const since = live ? 0 : t - o.burst, fade = live ? 1 : since < 5 ? 1.5 - since * 0.16 : Math.max(0, 0.7 - (since - 5) * 0.1), n = o.jets.length; // (broken: it bursts up, then dies down)
      for (let i = 0; i < n; i++) {
        const j = o.jets[i], k = Math.max(0.001, (o.play ? (live ? o.play(t, i, n) : 0.7 + hash(i, Math.floor(t * 5)) * 0.7) : 0.92 + 0.1 * Math.sin(t * 3.1 + i * 1.7)) * fade), h = j.h * k, X = j.dx * Math.sqrt(k), Z = j.dz * Math.sqrt(k), arc = Math.abs(j.dx) + Math.abs(j.dz) > 0.05;
        for (let a = 0; a < RINGS; a++) { const s = a / (RINGS - 1), y = j.y + (arc ? h * 4 * s * (1 - s) + (j.drop || 0) * s * s : h * s), w = j.r * (arc ? 0.6 + s * 1.5 : (0.55 + s * 1.9) * (1 - s ** 7)) * (0.86 + 0.28 * hash(a + i, Math.floor(t * 9))) * (k < 0.02 ? 0 : 1); for (let b = 0; b < SIDES; b++) { const q = b / SIDES * TAU, v = (j.v + a * SIDES + b) * 3; P[v] = j.x + X * s + Math.cos(q) * w; P[v + 1] = Math.max(j.y - 0.02, y); P[v + 2] = j.z + Z * s + Math.sin(q) * w; } }
      }
      // (strands beside each other, each thickening and thinning on its way down)
      for (const w of o.falls) { const X = w.b[0] - w.a[0], Z = w.b[1] - w.a[1], f = live ? 1 : Math.max(0, 1 - since / 1.6); for (let c = 0; c < w.cols; c++) for (let r = 0; r < 5; r++) { const s = r / 4, q = Math.sqrt(s), y = w.y0 + (w.y1 - w.y0) * f * (1 - s * s * 0.8 - s * 0.2), m = (c + 0.5 + (hash(c, 3) - 0.5) * 0.5) / w.cols, g = (0.16 + 0.42 * hash(c + r * 0.37, Math.floor(t * 8 - s * 3))) / w.cols * (f < 0.05 ? 0 : 1), e = (hash(c, 9) - 0.5) * 0.3; for (let k = 0; k < 2; k++) { const u = m + (k ? g : -g), v = (w.v + c * 10 + k * 5 + r) * 3; P[v] = w.a[0] + X * u + w.out[0] * (q + e * s); P[v + 1] = y; P[v + 2] = w.a[1] + Z * u + w.out[1] * (q + e * s); } } }
    };
    for (const o of this.f) pose(o, 3 + hash(o.x, o.z) * 9);
    const m = new THREE.Mesh(g, water()); m.name = 'fountain water'; m.frustumCulled = false; m.renderOrder = 3; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m);
    const F0 = this.f; let turn = 0, t = 0, wait = 0; const step = lite ? 0.066 : 0.03;
    animators.push({ update(dt) { t += dt; if ((wait -= dt) > 0) return; wait = step; const c = world?.kaijuPos; turn = (turn + 1) % F0.length; let a0 = Infinity, a1 = 0; for (let i = 0; i < F0.length; i++) { const o = F0[i]; if (i !== turn && c && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 > 150 * 150) continue; pose(o, t); a0 = Math.min(a0, o.at); a1 = Math.max(a1, o.at + o.n); } if (a1 > 0) { at.clearUpdateRanges(); at.addUpdateRange(a0 * 3, (a1 - a0) * 3); at.needsUpdate = true; } } });
    return m;
  }
}
export { Skin, METAL, SHINY, GLOW, ringOf, rect, turnOf };
