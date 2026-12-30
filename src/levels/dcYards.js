// Yards and parking lots: the painted bays of the surface lots with their lamps, pay machines and wire fences; the filling station on
// Massachusetts Avenue; the bent house of 430 South Capitol Street beside the railway, whose place on the map's plan the line runs over.
// +X east, -Z north; an angle ry turns the front (+z) that way.
import * as THREE from 'three';
import { Mason, smooth, words, turn } from './dcMason.js';
import { STYLES } from './dcBlocks.js';
import { along } from './dcOrders.js';
import { thing } from './dcParks.js';
import { tube, STEEL } from './dcSites.js';
import { lotStalls, STALL, STALL_LONG } from './parkedCars.js';

const SANS = '600 %px "Helvetica Neue", Arial, sans-serif', POST = 0x8d9294, DARK = 0x33383a;
/** Off the plan of houses: a filling station stands there. */
export const GONE = new Set(['b1811']);

// ---------------------------------------------------------------- the filling station
function canopy(m) { // (2 by 1.4, on two posts; the pumps under it on their islands)
  m.box(0xe9e8e2, 2.0, 0.16, 1.4, 0, 1.36, 0).box(0x2f5d8a, 2.02, 0.035, 1.42, 0, 1.42, 0, 'tb').box(0xc9cbc8, 1.9, 0.02, 1.3, 0, 1.345, 0);
  if (!m.far) for (const x of [-0.6, 0, 0.6]) for (const z of [-0.36, 0.36]) m.box(0xfff6dc, 0.2, 0.012, 0.2, x, 1.336, z);
  for (const x of [-0.62, 0.62]) {
    m.box(0xbfbdb4, 0.32, 0.05, 0.96, x, 0, 0, 'b').box(0xd6d8d5, 0.12, 1.32, 0.12, x, 0.04, 0, 'tb');
    for (const z of [-0.3, 0.3]) { m.box(0xe6e6e0, 0.2, 0.52, 0.14, x, 0.05, z, 'b').box(0x2f5d8a, 0.21, 0.09, 0.15, x, 0.55, z, 'b').box(DARK, 0.22, 0.05, 0.16, x, 0.05, z, 'b'); if (!m.far) for (const s of [-1, 1]) { m.at(x + s * 0.101, z, s * Math.PI / 2, () => m.wall(0x20282c, [-0.045, 0.002], [0.045, 0.002], 0.38, 0.5).wall(0xb9c4a4, [-0.03, 0.004], [0.03, 0.004], 0.42, 0.47)); tube(m, 0x17191a, [[x + s * 0.11, 0.46, z + 0.05], [x + s * 0.17, 0.2, z + 0.03], [x + s * 0.12, 0.34, z - 0.045]], 0.011, 4); m.box(0x2a7a48, 0.03, 0.09, 0.05, x + s * 0.115, 0.32, z - 0.05); } }
    if (!m.far) for (const z of [-0.53, 0.53]) m.lathe(0xd8b230, [[0.03, 0], [0.03, 0.3], [0.001, 0.32]], 7, x, z);
  }
}
function garage(m) { // (the shop, and the workshop's two doors)
  const g = [[-1.6, 1.05], [1.6, 1.05], [1.6, -1.05], [-1.6, -1.05]]; m.faces([g], 0, { m: 0xe2ddcf, bay: 9, floors: [{ h: 1.12 }] }); m.cap(0xb3b3ac, [g], 1.12); m.walls(0xe2ddcf, [g], 1.12, 1.26); m.walls(0xe2ddcf, [g.slice().reverse()], 1.12, 1.26); m.band(0x2f5d8a, [g], 1.0, 0.07, 0.03);
  for (const x of [-1.05, -0.12]) { m.box(0xc9c4b4, 0.86, 0.92, 0.05, x, 0, 1.06, 'nb'); m.pic('garage', [x - 0.38, 1.095], [x + 0.38, 1.095], 0, 0.86); }
  m.pic('storefront', [0.52, 1.07], [1.46, 1.07], 0.1, 0.84); m.box(0x3a3f42, 0.24, 0.72, 0.03, 0.66, 0, 1.065, 'nb'); if (m.far) return;
  m.pic(words('AUTO SERVICE', '#2f5d8a', '#e2ddcf', { h: 48, font: SANS }), [-1.3, 1.09], [0.1, 1.09], 1.04, 1.2); m.pic(words('FOOD MART', '#2f5d8a', '#e2ddcf', { h: 48, font: SANS }), [0.5, 1.09], [1.46, 1.09], 1.04, 1.17); m.box(0xa9adab, 0.6, 0.28, 0.5, 0.7, 1.12, -0.3, 'b').box(0x26282a, 0.3, 0.34, 0.24, 1.42, 0, 1.2, 'b'); for (let i = 0; i < 4; i++) m.lathe(0x1c1e1f, [[0.1, i * 0.055], [0.115, i * 0.055 + 0.012], [0.115, i * 0.055 + 0.043], [0.1, i * 0.055 + 0.055], [0.001, i * 0.055 + 0.055]], 9, -1.45, 1.22);
}
function board(m) { m.box(0xd6d8d5, 0.05, 1.5, 0.05, -0.22, 0, 0, 'b').box(0xd6d8d5, 0.05, 1.5, 0.05, 0.22, 0, 0, 'b').box(0x2f5d8a, 0.56, 0.92, 0.06, 0, 0.6, 0); const f = words('GAS', '#ffffff', '#2f5d8a', { h: 48, font: SANS }), rows = ['REGULAR', 'PLUS', 'PREMIUM', 'DIESEL'].map((t) => words(t, '#20303c', '#f2f1ea', { h: 32, w: 150, font: SANS, size: 0.6 })); for (const t of [0, Math.PI]) m.at(0, 0, t, () => { m.pic(f, [-0.2, 0.034], [0.2, 0.034], 1.32, 1.48); rows.forEach((r, i) => m.pic(r, [-0.25, 0.034], [0.25, 0.034], 0.64 + (3 - i) * 0.165, 0.79 + (3 - i) * 0.165)); }); }

// ---------------------------------------------------------------- beside the railway
const WEST = [[366.9, 88.5], [367.7, 86.4], [375.3, 82.1], [376.1, 83.6], [369.4, 90.5], [367.6, 90.2]], LINK = [[375.3, 82.1], [379.4, 79.9], [379.9, 80.9], [376.1, 83.6]], EAST = [[379.4, 79.9], [384.8, 76.9], [386.2, 80.9], [379.9, 80.9]];
/** A ring of the map in a frame turned by ry about its own middle. */
const on = (ring, ry) => { const c = Math.cos(ry), s0 = Math.sin(ry), T = ring.map(([a, b]) => [a * c - b * s0, a * s0 + b * c]), xs = T.map((p) => p[0]), zs = T.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, r = T.map(([a, b]) => [a - x, b - z]); return { x: x * c + z * s0, z: -x * s0 + z * c, w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs), ring: turn(r) }; };

/** The houses of the yards; S: dcSites.js's. */
const PI = Math.PI;
/** Bridge Spot, the skate park under the Southeast Freeway by Garfield Park: a painted slab between Virginia Avenue and the park, quarter pipes at its
 *  ends, a box and a rail between them; the painted piers along 2nd Street. */
function bridgeSpot(S) {
  const X = 451.3, Z = 152.0, ry = -0.36, C = Math.cos(ry), N = Math.sin(ry), at = (x, z) => [X + x * C + z * N, Z - x * N + z * C], hue = [0xd8562f, 0x2f7f8f, 0xe0b23c, 0x7a4a8f, 0xe9e4d6, 0x3f8f5a], put = (x, z, size, make, o) => { const [a, b] = at(x, z); S.put('bridge_spot', 'Bridge Spot', a, b, size, make, { ry, hp: 5, tint: 0xa9a59b, phone: true, whole: true, ...o }); };
  S.still('gasyard', X, Z, ry, 1, (m) => { m.cap(0xa3a19a, [[[-4.6, 1.8], [4.6, 1.8], [4.6, -1.8], [-4.6, -1.8]]], 0.054); for (let i = 0; i < 9; i++) { const x = -3.4 + i * 0.85, w = 0.32 + (i * 7 % 5) * 0.12, z = ((i * 5) % 7 - 3) * 0.36, k = 0.4 + (i % 3) * 0.18, y = 0.066; m.quad(hue[i % 6], [x - w, y, z + k], [x + w * 0.7, y, z + k * 0.6], [x + w, y, z - k], [x - w * 0.5, y, z - k * 0.8]); } });
  for (const s of [-1, 1]) put(s * 3.95, 0, [1.1, 2.6, 0.5], (m) => {
    const n = m.far ? 3 : 7, h = 0.46, P = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI / 2; return [s * (-0.5 + Math.sin(a) * 0.62), 0.03 + h * (1 - Math.cos(a))]; });
    for (let i = 0; i < n; i++) { const [a, b] = [P[i], P[i + 1]], q = [[a[0], a[1], s * 1.3], [a[0], a[1], -s * 1.3], [b[0], b[1], -s * 1.3], [b[0], b[1], s * 1.3]]; m.quad(i % 2 ? 0xb9b5aa : 0xaeaaa0, ...q); for (const e of [-1, 1]) { const u = [a[0], 0, e * 1.3], v = [b[0], 0, e * 1.3], w = [b[0], b[1], e * 1.3], t = [a[0], a[1], e * 1.3]; if (e * s > 0) m.quad(hue[(i >> 1) % 6], u, v, w, t); else m.quad(hue[(i >> 1) % 6], v, u, t, w); } }
    const x0 = s * 0.12, x1 = s * 0.55; m.box(0xb9b5aa, 0.43, 0.49, 2.6, (x0 + x1) / 2, 0, 0, 'b'); m.at(x1 + s * 0.004, 0, s * PI / 2, () => { for (let i = 0; i < 5; i++) m.quad(hue[(i * 2 + 1) % 6], [-1.2 + i * 0.5, 0.06, 0], [-0.8 + i * 0.5, 0.06, 0], [-0.95 + i * 0.5, 0.44, 0], [-1.25 + i * 0.5, 0.4, 0]); }); tube(m, STEEL, [[x0, 0.5, -1.3], [x0, 0.5, 1.3]], 0.022, 5);
  });
  put(0, -0.4, [2.4, 0.9, 0.2], (m) => { m.box(0xaeaaa0, 1.1, 0.19, 0.9, 0, 0, 0, 'b'); for (const s of [-1, 1]) { const a = [s * 1.2, 0.05, 0.45], b = [s * 1.2, 0.05, -0.45], c = [s * 0.55, 0.19, -0.45], d = [s * 0.55, 0.19, 0.45]; if (s > 0) m.quad(0xb9b5aa, a, b, c, d); else m.quad(0xb9b5aa, b, a, d, c); for (const e of [-1, 1]) { const p = [s * 0.55, 0, e * 0.45], q = [s * 1.2, 0, e * 0.45], t = [s * 0.55, 0.19, e * 0.45]; if (s * e > 0) m.quad(hue[2], p, q, t, null); else m.quad(hue[2], q, p, t, null); } } });
  put(0.3, 1.1, [1.5, 0.12, 0.24], (m) => { tube(m, STEEL, [[-0.75, 0.23, 0], [0.75, 0.23, 0]], 0.02, 6); for (const x of [-0.6, 0.6]) tube(m, STEEL, [[x, 0.03, 0], [x, 0.22, 0]], 0.016, 5); }, { hp: 2 });
  put(-2.0, 1.45, [1.3, 0.3, 0.17], (m) => { m.box(hue[1], 1.3, 0.16, 0.3, 0, 0, 0, 'b', 0xb9b5aa); m.box(STEEL, 1.31, 0.02, 0.02, 0, 0.15, 0.15, 'b'); }, { hp: 3 });
  // the painted piers by 2nd Street
  for (const [i, [x, z]] of [[460, 153.2], [460.2, 155.4], [460.7, 157.5]].entries()) S.put('bridge_spot', 'Bridge Spot', x, z, [0.62, 0.62, 1.5], (m) => { m.box('concrete', 0.6, 1.5, 0.6, 0, 0, 0, 'b'); for (let k = 0; k < 4; k++) m.at(0, 0, k * PI / 2, () => { const c = (n) => hue[(i * 2 + k + n) % 6]; m.wall(c(0), [-0.29, 0.306], [0.29, 0.306], 0.1, 1.36); m.quad(c(1), [-0.29, 0.1, 0.318], [0.29, 0.1, 0.318], [0.29, 0.52, 0.318], [-0.29, 0.86, 0.318]); m.quad(c(3), [-0.29, 1.0, 0.33], [0.05, 0.72, 0.33], [0.29, 1.1, 0.33], [-0.05, 1.3, 0.33]); }); }, { ry: 0.12 * i, hp: 8, tint: 0xa9a59b, phone: true, soft: true });
}
/** The Summerhouse on the Senate's lawn, Olmsted's of 1881: six low walls of red brick about a well under the open sky, a rim of tile on them, an
 *  arched door with an iron gate in every other wall and a grilled oval in the rest. */
function summerhouse(m) {
  const hex = (r) => turn(Array.from({ length: 6 }, (_, i) => [Math.cos(i * PI / 3 + PI / 6) * r, Math.sin(i * PI / 3 + PI / 6) * r])), O = hex(0.92), I = hex(0.72), st = 'brick';
  m.cap(0xb9a58c, [hex(1.12)], 0.05); m.walls(0xa89880, [hex(1.12)], 0, 0.05); m.walls(st, [O], 0.05, 0.62); m.walls(st, [[...I].reverse()], 0.05, 0.62); m.band(0xa5553f, [O], 0.56, 0.07, 0.03);
  O.forEach((a, i) => { const b = O[(i + 1) % 6], c = I[i], d = I[(i + 1) % 6], u = (p, y) => [p[0], y, p[1]], h = hex(1.0), e = h[i], f = h[(i + 1) % 6], k = hex(0.82); m.quad('tile', u(e, 0.62), u(f, 0.62), u(k[(i + 1) % 6], 0.76), u(k[i], 0.76)).quad('tile', u(d, 0.64), u(c, 0.64), u(k[i], 0.76), u(k[(i + 1) % 6], 0.76));
    along(m, a, b, () => { if (i % 2) { m.arch('grille', 0.3, 0.3, 0, 0.24, 0.012); m.box(0xa5553f, 0.4, 0.03, 0.05, 0, 0.2, 0.02); } else { m.arch(0x8f4634, 0.56, 0.53, 0, 0.05, 0.01); m.arch('grille', 0.44, 0.46, 0, 0.05, 0.018); m.box(0xb9a58c, 0.6, 0.03, 0.2, 0, 0, 0.12, 'b'); } }); });
  m.lathe(0xc9b79c, [[0.2, 0.05], [0.2, 0.17], [0.1, 0.17], [0.07, 0.3], [0.001, 0.3]], m.far ? 6 : 14);
}
export function buildYards(S) {
  S.put('summerhouse', 'Summerhouse', 345, -62, [1.9, 1.9, 0.76], summerhouse, { hp: 12, tint: 0x8b4a3b, phone: true });
  bridgeSpot(S);
  for (const [id, name, ring, ry, style, H, o] of [['block_ivy_west', '430 South Capitol Street', WEST, 0.5177, 'ribbon', 2.55, { m: 'buff', doors: 1 }], ['block_ivy_link', '430 South Capitol Street', LINK, 0.5177, 'curtain', 1.5, { doors: 0 }], ['block_ivy_east', '', EAST, 0, 'ribbon', 2.9, { m: 'concrete' }]]) {
    const q = on(ring, ry), b = S.put(id, name, q.x, q.z, [q.w, q.d, H], (m) => STYLES[style](m, q.ring, H, o), { ry, hp: 9, H: Math.max(2.1, H), tint: 0xb9ab8f, phone: true }); if (b && ry) b.obb = { hw: q.w / 2, hd: q.d / 2, c: Math.cos(ry), s: Math.sin(ry) };
  }
  const ry = -0.85, g = S.put('block_gas_garage', '', 465.7, -165.3, [3.2, 2.1, 1.26], garage, { ry, hp: 4, tile: 'gas', H: 2, tint: 0xd8d2c2, phone: true }); if (g) g.obb = { hw: 1.6, hd: 1.05, c: Math.cos(ry), s: Math.sin(ry) };
  S.put('block_gas_canopy', '', 463.55, -163.95, [2.0, 1.4, 1.52], canopy, { ry, hp: 2, tile: 'gas', H: 2, tint: 0xe0e0da, phone: true, power: 1.6 }); S.put('block_gas_board', '', 462.9, -161.7, [0.56, 0.1, 1.52], board, { ry: -0.35, hp: 1, tile: 'gas', H: 2, tint: 0x9aa0a3 });
  if (S.dry || S.shut(464, -164, 3)) return;
  S.still('gasyard', 464, -164.4, 0, 1, (m) => { const P = [[-1.45, -2.4], [-1.45, 0.4], [1.2, 2.2], [2.9, 0.7], [0.6, -2.4]].reverse(); m.cap(0xa79e8b, [P], 0.053); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; m.wall(0x958c7a, a, b, 0, 0.053); } });
}

// ---------------------------------------------------------------- the lots
/** Every bay between its lines, where the cars of parkedCars.js stand; and what stands in a lot. c: { lots, inside, onRoad(x, z, pad), shut, lite, paint(geometry), prop, trod, roads } */
export function markLots({ lots, inside, onRoad, shut, lite, paint, prop, trod, near }) {
  const P = [], I = [], Y = 0.049, bar = (x0, z0, x1, z1) => { const v = P.length / 3; P.push(x0, Y, z1, x1, Y, z1, x1, Y, z0, x0, Y, z0); I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  for (const poly of lots) {
    const bays = new Map(), key = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20); let dir = true;
    lotStalls(poly, inside, (x, z, yaw, along) => { dir = along; if (!onRoad(x, z, 0.3) && !shut(x, z)) bays.set(key(x, z), [x, z]); });
    const L = STALL_LONG / 2, W = STALL / 2, done = new Set(), line = (x, z) => { const k = key(x, z); if (done.has(k) || onRoad(x, z, 0.1)) return; done.add(k); if (dir) bar(x - 0.018, z - L, x + 0.018, z + L); else bar(x - L, z - 0.018, x + L, z + 0.018); };
    let n = 0;
    for (const [x, z] of bays.values()) {
      if (dir) { line(x - W, z); line(x + W, z); } else { line(x, z - W); line(x, z + W); }
      const q = dir ? [x, z + STALL_LONG + 0.05] : [x + STALL_LONG + 0.05, z]; if (!bays.has(key(...q))) continue; // (two rows back to back: a line between them, a lamp at every ninth bay)
      const e = STALL_LONG / 2 + 0.025; if (dir) bar(x - W, z + e - 0.018, x + W, z + e + 0.018); else bar(x + e - 0.018, z - W, x + e + 0.018, z + W);
      if (n++ % 9 === 4 && !lite) prop(thing('lotlamp', LAMP), ...(dir ? [x + W, z + e, 0] : [x + e, z + W, Math.PI / 2]), 1, 0, 260);
    }
    if (lite || bays.size < 8) continue;
    // the pay machine and its P at the corner nearest a street; round the rest a wire fence, open at the pavements
    const ring = poly.map((p, i) => [p, poly[(i + 1) % poly.length]]), cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length; let best = null;
    for (const [a, b] of ring) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.2) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, s = (cx - mx) * -uz + (cz - mz) * ux > 0 ? 1 : -1, nx = -uz * s, nz = ux * s, d = near(mx, mz);
      const px = mx + nx * 0.22, pz = mz + nz * 0.22; if (d < 8 && !onRoad(px, pz, 0.35) && inside(px, pz, poly) && (!best || d < best.d)) best = { x: px, z: pz, ry: Math.atan2(-nx, -nz), d };
      if (l > 2.4 && d > 6.5 && bays.size > 14) for (let k = 0; k < Math.floor(l / 2.2); k++) { const w = l / Math.floor(l / 2.2), t = (k + 0.5) * w, x = a[0] + ux * t + nx * 0.1, z = a[1] + uz * t + nz * 0.1; if (onRoad(x, z, 1.2) || shut(x, z)) continue; const m = new Mason(1, false); m.at(x, z, Math.atan2(-uz, ux), () => wire(m, w)); trod.add(smooth(), m.geometry(), x, z, 0.9); }
    }
    if (best && !shut(best.x, best.z)) prop(thing('lotsign', SIGN), best.x, best.z, best.ry, 1, 0.03, 200);
  }
  if (!I.length) return; const g = new THREE.BufferGeometry(), n = P.length / 3, N = new Float32Array(n * 3); for (let i = 0; i < n; i++) N[i * 3 + 1] = 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(I); paint(g);
}
const LAMP = (m) => { m.lathe(0xb9b7ae, [[0.1, 0], [0.1, 0.2], [0.001, 0.2]], 8); m.box(DARK, 0.05, 2.3, 0.05, 0, 0.2, 0, 'b').box(DARK, 0.9, 0.03, 0.04, 0, 2.44, 0); for (const s of [-1, 1]) m.box(DARK, 0.26, 0.05, 0.16, s * 0.42, 2.45, 0).box(0xfff3d2, 0.2, 0.008, 0.12, s * 0.42, 2.443, 0); };
const SIGN = (m) => { m.box(0x3a4650, 0.2, 0.5, 0.15, 0.2, 0, 0, 'b').box(0x2456a0, 0.21, 0.09, 0.16, 0.2, 0.5, 0, 'b').wall(0x9fc2b0, [0.13, 0.077], [0.27, 0.077], 0.34, 0.44).box(POST, 0.03, 1.1, 0.03, -0.12, 0, 0, 'b'); const p = words('P', '#ffffff', '#2456a0', { h: 64, w: 64, size: 0.9, font: SANS }), q = words('PAY HERE', '#ffffff', '#2456a0', { h: 24, font: SANS }); m.box(0x2456a0, 0.34, 0.44, 0.02, -0.12, 0.74, 0); for (const t of [0, Math.PI]) m.at(-0.12, 0, t, () => m.pic(p, [-0.14, 0.012], [0.14, 0.012], 0.86, 1.14).pic(q, [-0.15, 0.012], [0.15, 0.012], 0.76, 0.85)); };
/** Wire on posts, w long: the mesh as crossing threads. */
const wire = (m, w) => { m.box(POST, 0.028, 0.66, 0.028, -w / 2, 0, 0, 'b').box(POST, w, 0.016, 0.016, 0, 0.63, 0, 'ew').box(POST, w, 0.01, 0.01, 0, 0.04, 0, 'ew'); const n = Math.round(w / 0.2); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -w / 2 + (i + 0.5) * w / n, a = x - s * 0.3, b = x + s * 0.3, h = 0.006, c = Math.max(-w / 2, Math.min(w / 2, a)), d = Math.max(-w / 2, Math.min(w / 2, b)), y = (q) => 0.04 + (q - a) / (b - a) * 0.59; for (const f of [0, 1]) { const Q = [[c - h, y(c), 0], [c + h, y(c), 0], [d + h, y(d), 0], [d - h, y(d), 0]]; m.quad(0x9aa0a2, ...((s > 0) === !!f ? Q : Q.reverse())); } } };
