// What Washington's monuments, squares and piers are put down with: each thing a structure of its own (it takes blows, breaks, some can be
// pulled up whole), all of a neighbourhood in one draw (OneMesh) of the great buildings' one material (dcMason.js); and the fountains' water.
// Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { Mason, material, smooth } from './dcMason.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { propper, thing } from './dcParks.js';
import { QUIET_PLACES } from '../quietPlaces.js';

export const BRONZE = 0x4b3c2a, VERD = 0x5a7d6d, GOLD = 0xcaa24a, STEEL = 0xaeb4b6, IRON = 0x23282a, WATER = 0x24403f;

// ---- shapes the mason lacks ----
/** A tube through points [[x, y, z], ..], radii one a point; n sides; closed at both ends. */
export function tube(m, mat, pts, radii, n = 6) {
  const ring = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t.forEach((v, k) => { t[k] = v / l; });
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]], q = Math.hypot(...u); u.forEach((v, k) => { u[k] = v / q; });
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], r = Array.isArray(radii) ? radii[i] : radii;
    return Array.from({ length: n }, (_, k) => { const g = k / n * 6.28319, c = Math.cos(g) * r, s = Math.sin(g) * r; return [p[0] + u[0] * c + w[0] * s, p[1] + u[1] * c + w[1] * s, p[2] + u[2] * c + w[2] * s]; });
  });
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.quad(mat, ring[i][k], ring[i][j], ring[i + 1][j], ring[i + 1][k]); }
  for (const [r, f] of [[ring[0], true], [ring.at(-1), false]]) for (let k = 1; k + 1 < n; k++) if (f) m.quad(mat, r[0], r[k + 1], r[k], null); else m.quad(mat, r[0], r[k], r[k + 1], null);
  return m;
}
/** A ball (or an egg) on (x, y, z), its middle. */
export const ball = (m, mat, r, x, y, z, n = 8, sy = 1) => m.lathe(mat, Array.from({ length: Math.ceil(n * 0.6) + 1 }, (_, i, k = Math.ceil(n * 0.6)) => [Math.max(1e-6, r * Math.sin(Math.PI * i / k)), y - r * sy * Math.cos(Math.PI * i / k)]), n, x, z);
/** A pedestal on a stepped foot, w x d at its die, h high in all. */
export const plinth = (m, mat, w, d, h, x = 0, z = 0) => m.box(mat, w * 1.6, h * 0.07, d * 1.6, x, 0, z, 'b').box(mat, w * 1.36, h * 0.07, d * 1.36, x, h * 0.07, z, 'b').box(mat, w * 1.14, h * 0.09, d * 1.14, x, h * 0.14, z, 'b').box(mat, w, h * 0.63, d, x, h * 0.23, z, 'tb').box(mat, w * 1.16, h * 0.08, d * 1.16, x, h * 0.86, z).box(mat, w * 1.02, h * 0.06, d * 1.02, x, h * 0.94, z, 'b');
/** The same on the round. */
export const drum = (m, mat, r, h, x = 0, z = 0, n = 20) => m.lathe(mat, [[r * 1.6, 0], [r * 1.6, h * 0.08], [r * 1.3, h * 0.08], [r * 1.3, h * 0.16], [r * 1.1, h * 0.2], [r, h * 0.26], [r * 0.96, h * 0.86], [r * 1.12, h * 0.9], [r * 1.12, h], [1e-6, h]], m.far ? 10 : n, x, z);
/** A round basin with its water: r wide, its rim h over the ground. */
export const basin = (m, mat, r, h, x = 0, y = 0, z = 0, n = 32) => m.lathe(mat, [[r, y], [r * 0.98, y + h * 0.75], [r * 1.04, y + h * 0.8], [r * 1.04, y + h], [r * 0.93, y + h], [r * 0.92, y + h * 0.4]], m.far ? 14 : n, x, z).disc(WATER, r * 0.925, m.far ? 14 : n, x, y + h * 0.7, z);
/** A dish on a stem, as a fountain's upper bowls. */
export const dish = (m, mat, r, y0, y1, x = 0, z = 0, stem = r * 0.16, n = 20) => m.lathe(mat, [[stem * 1.5, y0], [stem, y0 + (y1 - y0) * 0.2], [stem * 0.8, y0 + (y1 - y0) * 0.6], [r * 0.6, y1 - (y1 - y0) * 0.14], [r, y1], [r * 0.95, y1 + 0.015], [r * 0.9, y1 - 0.02]], m.far ? 10 : n, x, z).disc(WATER, r * 0.9, m.far ? 10 : n, x, y1 - 0.02, z);
/** A lion at rest, as a carved block has it: 1 long along x, facing +x. */
export function lion(m, mat, k = 1) {
  tube(m, mat, [[-0.42 * k, 0.17 * k, 0], [-0.28 * k, 0.22 * k, 0], [0.02 * k, 0.21 * k, 0], [0.2 * k, 0.27 * k, 0], [0.27 * k, 0.32 * k, 0]], [0.09 * k, 0.17 * k, 0.15 * k, 0.17 * k, 0.12 * k], 8); ball(m, mat, 0.17 * k, 0.29 * k, 0.4 * k, 0, 9, 1.05); ball(m, mat, 0.1 * k, 0.4 * k, 0.43 * k, 0, 8); tube(m, mat, [[0.42 * k, 0.4 * k, 0], [0.52 * k, 0.38 * k, 0]], [0.065 * k, 0.05 * k], 6);
  for (const s of [-1, 1]) { tube(m, mat, [[0.14 * k, 0.1 * k, s * 0.12 * k], [0.3 * k, 0.045 * k, s * 0.12 * k], [0.56 * k, 0.035 * k, s * 0.11 * k]], [0.06 * k, 0.05 * k, 0.045 * k], 6); tube(m, mat, [[-0.26 * k, 0.14 * k, s * 0.14 * k], [-0.14 * k, 0.06 * k, s * 0.19 * k], [0.02 * k, 0.04 * k, s * 0.19 * k]], [0.1 * k, 0.06 * k, 0.045 * k], 6); }
  return tube(m, mat, [[-0.44 * k, 0.14 * k, 0], [-0.52 * k, 0.05 * k, 0.1 * k], [-0.36 * k, 0.03 * k, 0.2 * k]], [0.035 * k, 0.03 * k, 0.045 * k], 5);
}

// ---- running water: every jet and fall of the city in one draw, its streaks let down by the picture ----
let _spray = null;
function spray() {
  if (_spray) return _spray;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'); let t = 7; const R = () => ((t = (t * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) { const x = R() * 64, y = R() * 128, h = 14 + R() * 46, w = 1 + R() * 3.4; g.fillStyle = `rgba(255,255,255,${0.12 + R() * 0.34})`; for (const o of [0, -128]) { g.beginPath(); g.ellipse(x, y + o + h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); } }
  const f = g.getImageData(0, 0, 64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const o = (y * 64 + x) * 4 + 3, e = Math.min(1, (0.5 - Math.abs(x / 63 - 0.5)) * 5); f.data[o] = Math.min(255, (f.data[o] + 34) * e); f.data[o - 1] = f.data[o - 2] = f.data[o - 3] = 255; } g.putImageData(f, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.userData.shared = true;
  _spray = new THREE.MeshBasicMaterial({ name: 'dc spray', map, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xd6e2e4, opacity: 0.86 }); _spray.userData.shared = true;
  return _spray;
}
export class Jets {
  constructor() { this.p = []; this.u = []; this.i = []; this.own = []; }
  _strip(pts, w, v0 = 0, side = null) { // (a band along pts, w wide there; side: which way it is wide)
    const at = this.p.length / 3; let run = v0;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], s = side || [-(b[2] - a[2]), 0, b[0] - a[0]], l = Math.hypot(...s) || 1, k = (Array.isArray(w) ? w[i] : w) / 2 / l; if (i) run += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) * 0.55; this.p.push(p[0] - s[0] * k, p[1] - s[1] * k, p[2] - s[2] * k, p[0] + s[0] * k, p[1] + s[1] * k, p[2] + s[2] * k); this.u.push(0, run, 1, run); });
    for (let i = 0; i + 1 < pts.length; i++) this.i.push(at + i * 2, at + i * 2 + 1, at + i * 2 + 3, at + i * 2, at + i * 2 + 3, at + i * 2 + 2);
  }
  /** What f sprays belongs to b (null: to nobody) and stops when b is down. */
  of(b, f) { const start = this.i.length; f(this); if (b) this.own.push({ b, start, count: this.i.length - start, dry: false }); return this; }
  /** A jet straight up from (x, y, z), h high, r wide, falling back round itself. */
  up(x, y, z, h, r = h * 0.1) {
    for (let k = 0; k < 2; k++) { const s = k ? [1, 0, 0] : [0, 0, 1]; this._strip([[x, y + h, z], [x, y + h * 0.6, z], [x, y, z]], [r * 1.5, r * 1.1, r * 0.6], k * 0.37, s); }
    for (let k = 0; k < 5; k++) { const a = k * 1.2566, c = Math.cos(a), s = Math.sin(a); this._strip([[x, y + h * 0.99, z], [x + c * r * 0.9, y + h * 0.93, z + s * r * 0.9], [x + c * r * 1.7, y + h * 0.5, z + s * r * 1.7], [x + c * r * 2, y, z + s * r * 2]].reverse(), r * 0.8, k * 0.3, [-s, 0, c]); }
    return this;
  }
  /** An arc from a to b, rising `peak` over a; w wide. */
  arc(a, b, peak, w = 0.05) {
    const n = 7, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 4 * peak * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
    this._strip(pts.reverse(), pts.map((_, i) => w * (1.5 - i / n * 0.7))); this._strip(pts, w, 0.4, [0, 1, 0]); return this;
  }
  /** A sheet falling from the edge a-b ([x, z] each) at y1 to y0, thrown out by k. */
  fall(a, b, y1, y0, k = 0) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * k, nz = -(b[0] - a[0]) / l * k, n = Math.max(1, Math.round(l / 0.5)), o = this.p.length / 3, H = Math.max(0.2, y1 - y0);
    for (let i = 0; i < n; i++) { const v = o + i * 4; for (const [t, d] of [[i / n, 0], [(i + 1) / n, 1]]) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; this.p.push(x, y1, z, x + nx, y0, z + nz); this.u.push(0.12 + d * 0.76, H * 0.55, 0.12 + d * 0.76, 0); } this.i.push(v, v + 1, v + 3, v, v + 3, v + 2); }
    return this;
  }
  /** A ring of sheets off a round lip of radius r. */
  spill(x, z, r, y1, y0, k = 0.06, n = 12) { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; this.fall([x + Math.cos(b) * r, z + Math.sin(b) * r], [x + Math.cos(a) * r, z + Math.sin(a) * r], y1, y0, -k); } return this; }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); const mesh = new THREE.Mesh(g, spray()); mesh.matrixAutoUpdate = false; mesh.renderOrder = 3; mesh.name = 'dc water'; return mesh; }
  build(scene, animators) {
    if (!this.i.length) return;
    const mesh = this.mesh(), g = mesh.geometry, own = this.own; scene.add(mesh); let t = 0;
    animators.push({ update(dt) { mesh.material.map.offset.y = (mesh.material.map.offset.y + dt * 0.9) % 1; if ((t += dt) < 0.25) return; t = 0; for (const o of own) if (!o.dry && o.b.destroyed) { o.dry = true; g.index.array.fill(0, o.start, o.start + o.count); g.index.needsUpdate = true; } } });
    this.p = this.u = this.i = null;
  }
}

// what is not walls of laid stone: hulls, trucks, bronze and steel, rock, stones a man high in one piece
const SMOOTH = /^(friendship_archway|wharf_(?!dock)|playground|food_truck|tour_bus|mall_kiosk|sculpture_garden_work|mlk_|vietnam_wall|smithsonian_carousel|moongate|columbus_lion|spanish_cannon|japanese_lantern|navy_merchant|desert_storm|canal_park|east_potomac|flaming_sword|einstein|freedom_bell|lbj_|disabled_veterans|fourth_street|grant_lion|jefferson_pier|zero_mile)/;
/** The tools for one run. c: { K, scene, world, buildings, grid, lite, glb, names, shut(x, z), trod, animators, addBatch, polygonGeom }. */
export function sites(c) {
  const { K, scene, buildings, grid, lite, shut } = c, tiles = new Map(), jets = new Jets(), prop = c.prop || propper(scene);
  const tile = (x, z, own, id) => { const s = !!own || SMOOTH.test(id), k = own || (s ? 'smooth' : Math.floor((x + 480) / 160) + ',' + Math.floor((z + 280) / 140)); let t = tiles.get(k); if (!t) tiles.set(k, t = new LK.OneMesh(s ? smooth() : material())); return t; };
  const S = { c, jets, prop, lite, shut, trod: c.trod, thing: c.dry ? () => [] : thing, dry: c.dry, later: [] }; // (later: what waits until the one draw of each neighbourhood stands)
  /** A structure at (x, z), w x d on the ground and h high, made by make(mason) about its own middle. o: { ry, hp, lift: its name when pulled up, power, as: landmark id, tint, soft, phone, tile: a draw of its own with the others that say so } */
  S.put = (id, name, x, z, [w, d, h], make, o = {}) => {
    if (c.dry) { c.dry.push([id, x, z, w, d, o.ry || 0, h, make, o, name]); return null; } // (tools/dump_dc_layout.mjs asks only where)
    if (shut(x, z, Math.max(w, d) / 2) || (lite && !o.phone)) return null;
    const m = new Mason(o.H || Math.max(0.8, h), lite); make(m); const g = m.geometry(), ry = o.ry || 0, k = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const b = new K.Building(x, z, w * k + d * s, w * s + d * k, h, { skipWindows: true });
    b._skipBodyIM = true; b.maxHp = b.hp = o.hp || Math.max(8, Math.round(6 + w * d * h * 14)); b.landmarkId = o.as || id; if (name) b.landmarkName = name; b.pendingGLB = id + ' (procedural)'; b.debrisTint = o.tint || 0xc9c4b6;
    if (o.soft || (h > 2.4 && w * d < 1.8)) b.crushOnContact = true; // (a mast or a slender sculpture has no storeys to stand on: it goes over at once)
    if (o.whole) b.comesDownWhole = true; // (a solid bank with a roof on it: worked out as a structure, its slab bore every blow for ever)
    if (o.lift && !QUIET_PLACES.has(b.landmarkId)) b.uproot = { label: o.lift, power: o.power || 0.7 };
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
    tile(x, z, o.tile, id).add(b, g, x, z, ry); return b;
  };
  /** What stands past the map's edge, or lies on the ground: drawn with the rest of tile key, and nothing more. */
  S.still = (key, x, z, ry, H, make) => { if (c.dry) return; const m = new Mason(H, lite); make(m); tile(x, z, key, '').add(null, m.geometry(), x, z, ry); };
  /** A long wall or rail from a to b ([x, z]), a length at a time, each its own; make(m, l): one length, along x about its middle. */
  S.run = (id, name, a, b, [d, h], make, o = {}, every = 3) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / every)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), out = [];
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; out.push(S.put(id, name, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, [L / n, d, h], (m) => make(m, L / n, i, n), { ry, ...o })); }
    return out;
  };
  /** The same round an arc: centre, radius, from angle a0 to a1 (0: +x, on toward +z). */
  S.arc = (id, name, cx, cz, r, a0, a1, n, size, make, o = {}) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; S.run(id, name, [cx + Math.cos(p) * r, cz + Math.sin(p) * r], [cx + Math.cos(q) * r, cz + Math.sin(q) * r], size, (m, l) => make(m, l, i, n), o, 1e9); } };
  S.build = () => { for (const t of tiles.values()) { const m = t.build(scene); if (m) m.name = 'dc sites'; } for (const f of S.later) f(); S.later.length = 0; jets.build(scene, c.animators); };
  return S;
}
