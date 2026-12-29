// Navy Pier as it stands (Chicago): the headhouse of 1916 with its two towers, the Family Pavilion under its long vault, the
// Crystal Gardens, Pier Park with its rides and the great stair, the garage, the Shakespeare theater, Festival Hall with the
// Sable hotel along its south side, the terrace, and out in the lake the Grand Ballroom under its copper dome between its two
// towers, the flags round the end of the pier, the boats along the docks. Where each thing stands and how high it is are from the
// laser survey of 2017 (USGS 3DEP) and OpenStreetMap, the looks (and the hotel, which is newer) from photographs; the trees and
// planting beds are in assets/levels/chicago_navypier.json. Units: .2 u a metre. +X east, -Z north.
//
// The pier runs a little north of east: a building is drawn along it, u from its own middle and v from the pier's middle line
// (+v is south), and turned by RY. Everything that stands goes down: a building (place), a thing that tips over (prop), or small
// and trodden flat (Trodden).
import * as THREE from 'three';
import { mats as parkMats, Trodden, slab, hash } from './grantPark.js';
import { Paint, quads, gable, stone, makers } from './museumCampus.js';

/** The survey's blocks that stood for all this. */
export const PIER_LOTS = new Set(['b23', 'b587', 'gap_93', 'gap_99', 'gap_108', 'gap_245', 'gap_312', 'gap_316', 'gap_318', 'gap_319', 'gap_388', 'gap_408', 'gap_409', 'gap_1656', 'gap_2329', 'b589_p0', 'b589_p2', 'b589_p3']);
const RY = 0.0206, mid = (x) => -346.9 - (x - 184) * RY;

const BRICK = 0x6c483c, BRICK2 = 0x583a31, LIME = 0xcfc5b0, PALE = 0xdedbd0, WHITE = 0xe8e8e4, METAL = 0xb3bcc2, METAL2 = 0x98a3ab, TEAL = 0x4c9a8a, COPPER = 0x3f9685, SEAM = 0x357f72;
const KIOSKS = [[196.4, 14.1, 0x4c9a8a], [272.4, 13.9, 0xc8392f], [288.9, 13.8, 0xe0a02c], [305.4, 13.7, 0x2c5fa0]];
const DARK = 0x20272c, NIGHT = 0x1a2430, GREY = 0x9a9c9a, CONC = 0xb9b7ae, RED = 0xa8322b, SIGN = 0xc8392f, GLOW = 0xf2dc9a, SHAKE = 0x24463a, SEA = 0x7fb3ab, LEAF = 0x5f7d3d, SLATE = 0x4c545a, YELLOW = 0xe0a02c, NAVY = 0x25375e, WOOD = 0x8a7257;

// ---- pieces ----
/** Half a barrel lying along x (a segment of one: w half as wide, rising r from y0), its ends glazed. */
function vault(a, c, rib, L, w, y0, r, x, z, ry = 0, o = {}) {
  const n = o.n || 14, R = (w * w + r * r) / (2 * r), A = Math.asin(Math.min(1, w / R)) * (r > w ? -1 : 1) + (r > w ? Math.PI : 0), yc = y0 + r - R, l = [], p = (i) => { const t = -A + 2 * A * i / n; return [yc + R * Math.cos(t), R * Math.sin(t)]; };
  for (let i = 0; i < n; i++) { const [y1, z1] = p(i), [y2, z2] = p(i + 1); l.push([[-L / 2, y2, z2], [L / 2, y2, z2], [L / 2, y1, z1], [-L / 2, y1, z1]]); }
  a.add(c, quads(l), x, 0, z, ry);
  const e = [];
  for (let i = 0; i < n; i++) { const [y1, z1] = p(i), [y2, z2] = p(i + 1), k = L / 2 - 0.12; e.push([[k, y0, 0], [k, y1, z1], [k, y2, z2]], [[-k, y0, 0], [-k, y2, z2], [-k, y1, z1]]); }
  a.add(o.end || 'glass', quads(e), x, 0, z, ry);
  const at = (u, y, v) => { const cs = Math.cos(ry), sn = Math.sin(ry); return [x + u * cs + v * sn, y, z - u * sn + v * cs]; };
  // (standing seams, or a greenhouse's bars; the edge of the roof over each end, and the bars of its window)
  const bars = o.bars || 0;
  for (let k = 0; k <= bars; k++) { const u = -L / 2 + L * k / Math.max(1, bars); for (let i = 0; i < n; i += 2) { const [y1, z1] = p(i), [y2, z2] = p(Math.min(n, i + 2)); a.limb(rib, at(u, y1 + 0.02, z1), at(u, y2 + 0.02, z2), k % bars ? 0.026 : 0.045, k % bars ? 0.026 : 0.045, k % bars ? 3 : 4); } }
  if (o.long) for (let i = 2; i < n; i += 2) { const [y1, z1] = p(i); a.limb(rib, at(-L / 2, y1 + 0.02, z1), at(L / 2, y1 + 0.02, z1), 0.018, 0.018, 3); }
  if (!o.lite) for (const s of [-1, 1]) for (let i = 1; i < 10; i++) { const v = -w + 2 * w * i / 10, h = yc + Math.sqrt(Math.max(0, R * R - v * v)) - 0.03; if (h > y0 + 0.05) a.limb(rib, at(s * (L / 2 - 0.1), y0, v), at(s * (L / 2 - 0.1), h, v), 0.016, 0.016, 3); }
}
/** Along a wall w long facing (sin ry, cos ry), its middle at x, z: put(u, out) is a place on it. */
const wall = (x, z, ry) => { const cs = Math.cos(ry), sn = Math.sin(ry); return (u, o = 0) => [x + u * cs + o * sn, z - u * sn + o * cs]; };
/** A thing of box form on that wall. */
const on = (a, c, put, ry, u, y, w, h, d, out = 0) => { const [px, pz] = put(u, out); a.box(c, w, h, d, px, y, pz, ry); };
/** A brick front: `rows` of windows [y, h, share of the bay, how many a bay], stone bands at `bands`. */
function front(a, x, z, ry, w, bays, rows, bands = [], o = {}) {
  const put = wall(x, z, ry), b = w / bays;
  for (const [y, h] of bands) on(a, o.band || LIME, put, ry, 0, y, w, h, 0.07, 0.01);
  for (let i = 0; i < bays; i++) for (const [y, h, k, n = 1, c = NIGHT] of rows) for (let j = 0; j < n; j++) {
    const u = -w / 2 + (i + (j + 0.5) / n) * b, ww = b / n * k;
    on(a, c, put, ry, u, y, ww, h, 0.04, 0.015); if (!o.lite) { on(a, o.band || LIME, put, ry, u, y - 0.05, ww + 0.08, 0.05, 0.08, 0.02); if (h > 0.45) on(a, o.bar || GREY, put, ry, u, y + h * 0.62, ww, 0.02, 0.05, 0.02); }
  }
  if (o.pier) for (let i = 0; i <= bays; i++) on(a, o.pier, put, ry, -w / 2 + i * b, o.y0 || 0, 0.14, o.h, 0.08, 0.02);
}
/** Letters of strokes on a grid 4 wide and 6 high; written along a wall, or down it. */
const FONT = { A: '0026 2640 1232', B: '0006 0636 3634 3433 0333 3341 4130 3000', C: '4606 0600 0040', D: '0006 0626 2644 4442 4220 2000', E: '4606 0600 0040 0333', G: '4606 0600 0040 4043 4323', H: '0006 4046 0343', I: '2026', K: '0006 0346 0340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046', O: '0006 0646 4640 4000', P: '0006 0646 4643 4303', R: '0006 0646 4643 4303 2340', S: '4606 0603 0343 4340 4000', T: '0646 2620', U: '0600 0040 4046', V: '0620 2046', Y: '0623 4623 2320', "'": '2624' };
function write(a, c, text, put, ry, u0, y, h, out, down = false) {
  const w = h * 0.6, step = down ? h * 1.32 : h * 0.86, cs = Math.cos(ry), sn = Math.sin(ry), list = [], t = h * 0.085;
  [...text].forEach((ch, i) => {
    const U = down ? u0 - w / 2 : u0 - (text.length * step - (step - w)) / 2 + i * step, Y = down ? y - i * step : y;
    for (const s of (FONT[ch] || '').split(' ')) {
      if (!s) continue;
      const p = [+s[0] / 4 * w, +s[1] / 6 * h], q = [+s[2] / 4 * w, +s[3] / 6 * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ex = (q[0] - p[0]) / l * t, ey = (q[1] - p[1]) / l * t, at = (m, e, k) => { const [px, pz] = put(U + m[0] + ex * e + ey * k, out); return [px, Y + m[1] + ey * e - ex * k, pz]; };
      list.push([at(p, -1, 1), at(q, 1, 1), at(q, 1, -1), at(p, -1, -1)]);
    }
  });
  if (list.length) a.add(c, quads(list)); return [cs, sn];
}
/** Glass on a frame: w wide, d deep, h high from y, with bars every bx, by. */
function curtain(a, x, z, w, d, y, h, bx, by, c = 'glass', f = WHITE, lite = false) {
  a.box(c, w, h, d, x, y, z);
  const k = lite ? 2 : 1;
  for (const s of [-1, 1]) {
    for (let i = 0, n = Math.max(1, Math.round(w / bx / k)); i <= n; i++) a.box(f, 0.035, h, 0.05, x - w / 2 + w * i / n, y, z + s * d / 2);
    for (let i = 0, n = Math.max(1, Math.round(d / bx / k)); i <= n; i++) a.box(f, 0.05, h, 0.035, x + s * w / 2, y, z - d / 2 + d * i / n);
  }
  for (let i = 0, n = Math.max(1, Math.round(h / by)); i <= n; i++) a.box(f, w + 0.05, 0.04, d + 0.05, x, y + (h - 0.04) * i / n, z);
}
/** A brick stair tower with its glazed prow toward `s` (+1 south): w along the pier, from v0 to v1. */
function stairTower(a, x, v0, v1, w, h, s, lite) {
  const d = Math.abs(v1 - v0), z = (v0 + v1) / 2, e = s > 0 ? Math.max(v0, v1) : Math.min(v0, v1);
  a.box(BRICK, w, h, d, x, 0, z); a.box(LIME, w + 0.08, 0.12, d + 0.08, x, h, z); for (const y of [0.75, 1.9, 3.1]) if (y < h - 0.3) a.box(LIME, w + 0.04, 0.07, d + 0.04, x, y, z);
  a.box('glass', 0.8, h - 0.7, 0.8, x, 0.7, e, Math.PI / 4);
  for (let y = 0.7; y < h; y += lite ? 0.9 : 0.45) a.box(WHITE, 0.84, 0.04, 0.84, x, y, e, Math.PI / 4);
  for (const [dx, dz] of [[0, 0.58], [0.58, 0], [-0.58, 0]]) a.box(WHITE, 0.05, h + 0.35, 0.05, x + dx, 0.6, e + s * dz);
  a.add(WHITE, new THREE.ConeGeometry(0.6, 0.45, 4), x, h + 0.2, e);
}

// ---- the head of the pier ----
/** The headhouse, u0 its middle; its front looks west. Drawn facing +z and turned. */
function headhouse(lite) {
  const a = new Paint(), q = new Paint(), F = 1.3, G = F + 0.16; // (F: how far before the middle its front stands; G: the pavilions' a little before that)
  const body = (x, w, h, f) => { const d = 1.3 + f, z = (f - 1.3) / 2; q.box(BRICK, w, h, d, x, 0, z); q.box(LIME, w + 0.02, 0.9, d + 0.03, x, 0, z); q.box(LIME, w + 0.06, 0.08, d + 0.09, x, 0.98, z); return z; };
  const flag = (x, kind) => { q.cyl(GREY, 0.016, 0.022, 1.5, 4, x, 2.4, F - 0.06); if (kind) { q.box(WHITE, 0.46, 0.27, 0.015, x + 0.25, 3.58, F - 0.06); q.box(kind, 0.46, 0.05, 0.02, x + 0.25, 3.69, F - 0.06); } else flagUS(q, x, 3.58, F - 0.06, 0.46, 0.27); };
  // the middle: the way in, open three bays wide; two rows of paired windows; the name on its stone band; behind that the long dark red roof
  { const z = body(0, 6.7, 2.35, F); q.box(LIME, 6.74, 0.3, 2.66, 0, 2.08, z); q.box(LIME, 6.8, 0.06, 2.72, 0, 2.38, z); }
  q.box(GLOW, 4.7, 0.84, 0.05, 0, 0.02, F + 0.012); for (let i = 0; i < 3; i++) { q.box(0xb98f4a, 1.36, 0.28, 0.06, -1.57 + i * 1.57, 0.02, F + 0.014); q.box(NIGHT, 1.36, 0.05, 0.07, -1.57 + i * 1.57, 0.76, F + 0.014); } for (let i = 0; i < 4; i++) q.box(BRICK2, 0.16, 0.92, 0.2, -2.36 + i * 1.573, 0, F + 0.04);
  for (const s of [-1, 1]) q.box(NIGHT, 0.66, 0.6, 0.05, s * 2.86, 0.1, F + 0.02);
  front(q, 0, F, 0, 6.5, 8, [[1.18, 0.36, 0.74, 2], [1.62, 0.32, 0.74, 2]], [[1.55, 0.04]], { lite, pier: BRICK2, y0: 1.06, h: 1.0 });
  write(q, 0xd8432c, "CHICAGO CHILDREN'S MUSEUM", wall(0, F, 0), 0, 0, 2.14, 0.18, 0.05);
  q.box(SLATE, 6.5, 0.42, 0.9, 0, 2.38, 0.35); q.add(0x7c2a30, quads([[[-3.3, 2.74, 0.95], [3.3, 2.74, 0.95], [3.3, 3.2, 0.12], [-3.3, 3.2, 0.12]], [[3.3, 2.74, 0.12], [-3.3, 2.74, 0.12], [-3.3, 3.2, 0.12], [3.3, 3.2, 0.12]]])); q.box(0xb9b3ad, 6.5, 0.1, 1.4, 0, 3.08, -0.6); q.box(BRICK, 6.5, 0.75, 1.36, 0, 2.35, -0.6); if (!lite) for (let i = 0; i <= 22; i++) q.limb(0x5c2026, [-3.25 + i * 0.2955, 2.77, 0.95], [-3.25 + i * 0.2955, 3.23, 0.12], 0.016, 0.016, 3);
  flag(-2.55); flag(-0.85, 0x9fcfe6); flag(0.85, 0x9a7a3a); flag(2.55);
  for (const s of [-1, 1]) {
    // a pavilion: two narrow bays with shaped heads, and between them, standing up out of the front, the tower
    const x = s * 5.42, z = body(x, 4.14, 2.62, G); q.box(0xb9b3ad, 4.0, 0.05, 2.6, x, 2.62, z); q.box(LIME, 4.18, 0.09, 2.84, x, 2.2, z);
    for (const e of [-1, 1]) {
      const gx = x + e * 1.52, W = 0.56, l = [], f = G + 0.1, b = G - 0.1, n = 8, top = (k) => { const t = k / n * 2 - 1, u = Math.abs(t); return u > 0.72 ? 2.78 : 2.8 + 0.2 * Math.sqrt(1 - (u / 0.72) ** 2); };
      q.box(BRICK, W * 2, 2.72, 0.2, gx, 0, G); q.box(LIME, W * 2 + 0.03, 0.9, 0.22, gx, 0, G); q.box(LIME, W * 2 + 0.06, 0.08, 0.28, gx, 0.98, G);
      for (let k = 0; k < n; k++) { const x0 = gx + (k / n * 2 - 1) * W, x1 = gx + ((k + 1) / n * 2 - 1) * W, y0 = top(k), y1 = top(k + 1); l.push([[x0, 2.7, f], [x1, 2.7, f], [x1, y1, f], [x0, y0, f]], [[x1, 2.7, b], [x0, 2.7, b], [x0, y0, b], [x1, y1, b]]); q.limb(LIME, [x0, y0, G], [x1, y1, G], 0.1, 0.1, 4); }
      q.add(BRICK, quads(l)); q.box(LIME, W * 2 + 0.06, 0.09, 0.26, gx, 2.2, G); for (const [y, h] of [[1.16, 0.36], [1.66, 0.32], [2.32, 0.26]]) { q.box(NIGHT, 0.22, h, 0.05, gx, y, f); q.box(LIME, 0.28, 0.05, 0.08, gx, y - 0.05, f); } q.box(NIGHT, 0.42, 0.56, 0.05, gx, 0.08, f + 0.02);
    }
    for (const [u, w] of [[-0.66, 0.3], [0, 0.6], [0.66, 0.3]]) { for (const [y, h] of [[1.16, 0.38], [1.66, 0.34], [2.31, 0.26]]) { q.box(NIGHT, w, h, 0.05, x + u, y, G + 0.01); q.box(LIME, w + 0.06, 0.05, 0.08, x + u, y - 0.05, G + 0.02); if (w > 0.5) q.box(LIME, 0.03, h, 0.07, x + u, y, G + 0.01); } q.box(LIME, w + 0.08, 0.14, 0.05, x + u, 2.03, G + 0.01); q.box(NIGHT, w + 0.12, 0.62, 0.05, x + u, 0.08, G + 0.03); }
    // the tower: eight sides of brick, a tall window of stone bars in four and a blank stone panel in the others, the glazed lantern and its green cap
    const Z = G + 0.03 - 1.18 * Math.cos(Math.PI / 8), oct = (c, r0, r1, y, h) => q.add(c, new THREE.CylinderGeometry(r1, r0, h, 8, 1), x, y + h / 2, Z, Math.PI / 8);
    oct(BRICK, 1.18, 1.18, 2.6, 2.45); oct(LIME, 1.23, 1.23, 4.48, 0.06); oct(LIME, 1.26, 1.3, 4.98, 0.1); oct(LIME, 1.34, 1.36, 5.08, 0.14); q.box(LIME, 0.42, 0.36, 0.1, x, 2.66, G + 0.06); q.ball(LIME, 0.17, x, 2.86, G + 0.1, 1, 1, 0.5, 7);
    for (let i = 0; i < 8; i++) {
      const t = i * Math.PI / 4, k = 1.18 * Math.cos(Math.PI / 8), sn = Math.sin(t), cs = Math.cos(t), px = x + sn * k, pz = Z + cs * k;
      if (i % 2) { q.box(PALE, 0.5, 1.5, 0.05, px, 2.86, pz, t); q.box(PALE, 0.5, 0.34, 0.05, px, 4.56, pz, t); }
      else { q.box(PALE, 0.46, 1.42, 0.05, px, 3.02, pz, t); for (const o of [-0.13, 0, 0.13]) q.box(NIGHT, 0.075, 1.3, 0.07, px + cs * o, 3.06, pz - sn * o, t); q.box(PALE, 0.62, 0.07, 0.07, px, 4.4, pz, t); q.box(PALE, 0.42, 0.36, 0.06, px, 4.54, pz, t); for (const o of [-0.09, 0.09]) q.box(NIGHT, 0.12, 0.26, 0.08, px + cs * o, 4.6, pz - sn * o, t); }
      q.box(LIME, 0.17, 0.12, 0.17, x + Math.sin(t + Math.PI / 8) * 1.26, 5.2, Z + Math.cos(t + Math.PI / 8) * 1.26, t + Math.PI / 8);
    }
    oct(0xd9e4c8, 1.16, 0.56, 5.2, 0.32); for (let i = 0; i < (lite ? 8 : 16); i++) { const t = (i + (lite ? 0.5 : 0)) * Math.PI / (lite ? 4 : 8) + (lite ? 0 : Math.PI / 8); const k = i % 2 && !lite ? Math.cos(Math.PI / 8) : 1; q.limb(SEAM, [x + Math.sin(t) * 1.16 * k, 5.22, Z + Math.cos(t) * 1.16 * k], [x + Math.sin(t) * 0.56 * k, 5.54, Z + Math.cos(t) * 0.56 * k], 0.022, 0.022, 4); }
    oct(PALE, 0.52, 0.52, 5.5, 0.3); oct(NIGHT, 0.53, 0.53, 5.57, 0.15); oct(COPPER, 0.68, 0.64, 5.78, 0.05); oct(COPPER, 0.62, 0.05, 5.82, 0.32);
    { const e = s * 8.12, v = body(e, 1.3, 2.2, F); q.box(LIME, 1.34, 0.16, 2.64, e, 1.98, v); for (const [y, h] of [[1.16, 0.36], [1.6, 0.3]]) { for (const u of [-0.14, 0.14]) q.box(NIGHT, 0.17, h, 0.05, e + s * 0.12 + u, y, F + 0.01); for (const o of [-0.85, -0.28, 0.28, 0.85]) q.box(NIGHT, 0.05, h, 0.3, s * 8.77, y, o); } for (const o of [-0.7, 0, 0.7]) q.box(NIGHT, 0.05, 0.6, 0.44, s * 8.78, 0.08, o); } // (the low bay at each end)
  }
  return a.take(q, -Math.PI / 2);
}
/** Its middle u 192: the long vault with NAVY PIER in its west window, flat metal roofs either side, brick below. */
function pavilion(lite) {
  const a = new Paint(), L = 12.6;
  a.box(BRICK, L, 3.4, 15.2, 0, 0, 0.05); a.box(LIME, L + 0.06, 0.5, 15.26, 0, 0, 0.05); a.box(METAL2, L + 0.2, 0.14, 15.4, 0, 3.4, 0.05); a.box(METAL, L - 0.6, 0.5, 9.4, 0, 3.5, 0); a.box(METAL2, 5.8, 0.7, 3.5, -1.0, 3.5, -5.8);
  for (const s of [-1, 1]) { front(a, 0, 0.05 + s * 7.6, s > 0 ? 0 : Math.PI, L - 0.4, 8, [[0.12, 0.75, 0.8, 1, DARK], [1.4, 0.7, 0.62, 2], [2.45, 0.55, 0.62, 2]], [[1.05, 0.08], [2.25, 0.07], [3.2, 0.12]], { lite }); stairTower(a, 4.5, s * 4.7, s * 7.7, 2.4, 4.6, s, lite); }
  if (!lite) for (let i = 1; i < 24; i++) a.box(METAL2, 0.03, 0.03, 9.4, -L / 2 + 0.3 + i * 0.5, 4.0, 0);
  vault(a, METAL, METAL2, L, 3.85, 3.95, 0.95, 0, 0, 0, { bars: lite ? 4 : 18, lite });
  const put = wall(-L / 2 - 0.05, 0, -Math.PI / 2); [...'NAVY PIER'].forEach((ch, i) => { const u = (i - 4) * 0.46; write(a, 0xe0402e, ch, put, -Math.PI / 2, u, 4.3 - u * u * 0.062, 0.42, 0.1); }); // (over the headhouse, red by night)
  return a;
}
/** The glass garden, u 203.4: one vault along the pier, one across it. */
function crystal(lite) {
  const a = new Paint();
  a.box(BRICK, 9.8, 0.75, 14.6); curtain(a, -0.3, 0, 9.4, 11.0, 0.75, 3.1, 0.62, 0.62, 'glass', WHITE, lite); a.box(METAL2, 9.6, 0.1, 11.2, -0.3, 3.85, 0);
  for (const s of [-1, 1]) { curtain(a, -1.3, s * 6.35, 7.2, 1.7, 0.75, 1.5, 0.62, 0.5, 'glass', WHITE, lite); front(a, 0, s * 7.3, s > 0 ? 0 : Math.PI, 9.6, 6, [[0.06, 0.6, 0.8, 1, DARK]], [[0.7, 0.08]], { lite }); }
  vault(a, 'glass', WHITE, 10.4, 3.85, 3.92, 0.98, 0.1, 0, 0, { bars: lite ? 4 : 14, long: true, lite }); vault(a, 'glass', WHITE, 10.9, 3.7, 3.92, 0.98, -1.7, 0, Math.PI / 2, { bars: lite ? 4 : 12, long: true, lite });
  for (const s of [-1, 1]) for (const [dx, dz] of [[0, 0.5], [0.45, -0.3], [-0.45, -0.3]]) a.limb(WHITE, [4.2 + dx, 0, s * 4.9 + dz], [4.2, 4.7, s * 4.9], 0.035, 0.03, 4); // (the lattice masts at its corners)
  return a;
}

// ---- Pier Park, a storey up ----
const UP = 1.2;
function deck(a, rings, polygonGeom, lite) {
  a.add(CONC, slab(rings, 0, UP - 0.12, polygonGeom)); a.add(0xa9a498, slab(rings, UP - 0.12, 0.12, polygonGeom));
  const R = rings[0];
  R.forEach((p, i) => {
    const q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / (lite ? 1.6 : 0.8)));
    a.limb(GREY, [p[0], UP + 0.24, p[1]], [q[0], UP + 0.24, q[1]], 0.018, 0.018, 4);
    for (let k = 0; k < n; k++) a.box(GREY, 0.025, 0.24, 0.025, p[0] + (q[0] - p[0]) * k / n, UP, p[1] + (q[1] - p[1]) * k / n);
    if (!lite) for (let k = 1; k < 5; k++) a.limb(SLATE, [p[0], k * 0.2, p[1]], [q[0], k * 0.2, q[1]], 0.02, 0.02, 3); // (the dark louvres under it)
  });
}
/** West of the wheel, u 211: the carousel, the Wave Swinger, the little golf course. */
function parkWest(polygonGeom, lite, winter) {
  const a = new Paint(); // (rings in u - 211, v)
  deck(a, [[[-2.8, -7.4], [-2.8, 5.0], [-5.9, 7.9], [-2.4, 11.6], [3.5, 12.0], [5.4, 11.1], [6.2, 9.3], [6.4, 6.2], [6.4, -7.4]]], polygonGeom, lite);
  { // the carousel
    const x = 2.2, z = 6.6, n = lite ? 6 : 10;
    a.cyl(WOOD, 1.85, 1.85, 0.1, 20, x, UP, z); a.cyl(YELLOW, 0.42, 0.42, 0.75, 10, x, UP + 0.1, z); for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5; a.box(i % 2 ? RED : WHITE, 0.2, 0.5, 0.03, x + Math.sin(t) * 0.42, UP + 0.2, z + Math.cos(t) * 0.42, t); }
    for (let i = 0; i < 20; i++) { const g = new THREE.CylinderGeometry(0.12, 1.95, 0.62, 1, 1, true, 0, Math.PI / 10); a.add(i % 2 ? 0xd8542c : 0xf0b63c, g, x, UP + 1.17, z, i * Math.PI / 10); }
    a.cyl(0x2c5fa0, 1.96, 1.96, 0.16, 20, x, UP + 0.76, z, true); a.ball(YELLOW, 0.1, x, UP + 1.55, z);
    for (let i = 0; i < n; i++) {
      const t = i * 2 * Math.PI / n, r = i % 2 ? 1.5 : 1.15, px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r, y = UP + 0.34 + (i % 3) * 0.05, c = [WHITE, 0x7a5236, 0x33302e, 0xc9a56a][i % 4], fx = -Math.sin(t), fz = Math.cos(t);
      a.cyl(YELLOW, 0.015, 0.015, 0.72, 4, px, UP + 0.08, pz); a.limb(c, [px - fx * 0.14, y, pz - fz * 0.14], [px + fx * 0.14, y + 0.02, pz + fz * 0.14], 0.065, 0.07, 6); a.limb(c, [px + fx * 0.13, y + 0.03, pz + fz * 0.13], [px + fx * 0.22, y + 0.2, pz + fz * 0.22], 0.04, 0.03, 5); a.limb(c, [px + fx * 0.2, y + 0.2, pz + fz * 0.2], [px + fx * 0.32, y + 0.14, pz + fz * 0.32], 0.032, 0.02, 5);
      if (!lite) for (const [f, s] of [[0.12, 1], [0.12, -1], [-0.12, 1], [-0.12, -1]]) a.limb(c, [px + fx * f + fz * s * 0.03, y - 0.03, pz + fz * f - fx * s * 0.03], [px + fx * f * 1.6 + fz * s * 0.03, y - 0.19, pz + fz * f * 1.6 - fx * s * 0.03], 0.018, 0.013, 4);
    }
  }
  { // the Wave Swinger: a painted drum of a tower, its crown tilted, the seats on their chains
    const x = 2.2, z = 0.45, tilt = 0.12, n = lite ? 10 : 20;
    a.cyl(0x2f8fa0, 1.5, 1.6, 0.12, 20, x, UP, z); a.cyl(YELLOW, 0.42, 0.55, 0.5, 10, x, UP + 0.1, z); a.cyl(RED, 0.3, 0.42, 1.1, 10, x, UP + 0.6, z); for (const y of [0.75, 1.1, 1.45]) a.cyl(YELLOW, 0.43 - y * 0.05, 0.43 - y * 0.05, 0.05, 10, x, UP + y, z);
    a.add(YELLOW, new THREE.CylinderGeometry(1.3, 0.5, 0.42, 20), x, UP + 1.88, z, 0, tilt); a.add(0xd8542c, new THREE.CylinderGeometry(1.38, 1.38, 0.16, 20), x, UP + 2.15, z, 0, tilt); a.add(0xf0b63c, new THREE.CylinderGeometry(0.2, 1.36, 0.22, 20), x, UP + 2.34, z, 0, tilt); a.ball(RED, 0.12, x, UP + 2.5, z);
    for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n, r = i % 2 ? 1.28 : 0.98, px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r, y = UP + 2.1 - Math.sin(t) * r * tilt; a.limb(GREY, [px, y, pz], [px + Math.cos(t) * 0.16, y - 1.15, pz + Math.sin(t) * 0.16], 0.008, 0.008, 3); a.box([RED, 0x2c5fa0, YELLOW][i % 3], 0.1, 0.09, 0.08, px + Math.cos(t) * 0.16, y - 1.24, pz + Math.sin(t) * 0.16, -t); }
  }
  // (mini golf, its greens and the lighthouse; the ride of the Light Tower)
  for (const [x, z, w, d] of [[-1.7, -5.6, 1.4, 1.2], [-1.8, -3.2, 1.1, 2.0], [-1.6, 0, 1.3, 1.6], [-1.8, 3.2, 1.2, 1.8], [-3.0, 8.2, 2.2, 1.0]]) { a.box(0x4f8a45, w, 0.04, d, x, UP, z); a.box(0x9c6a44, w + 0.08, 0.07, 0.05, x, UP, z + d / 2); a.box(0x9c6a44, w + 0.08, 0.07, 0.05, x, UP, z - d / 2); }
  a.cyl(WHITE, 0.16, 0.28, 0.9, 8, -1.7, UP, -1.6); a.cyl(RED, 0.2, 0.22, 0.2, 8, -1.7, UP + 0.4, -1.6); a.cyl(RED, 0.02, 0.2, 0.2, 8, -1.7, UP + 1.0, -1.6);
  a.box(GREY, 0.5, 2.4, 0.5, 2.6, UP, -6.2); a.box(0x2c5fa0, 0.9, 0.14, 0.9, 2.6, UP + 2.4, -6.2); a.box(RED, 0.8, 0.2, 0.8, 2.6, UP + 0.7, -6.2);
  for (const [x, z, c] of [[-0.6, 9.9, 0x2c5fa0], [5.4, 0.2, RED], [2.0, 10.6, TEAL]]) { a.box(WHITE, 0.7, 0.42, 0.6, x, UP, z); a.box(NIGHT, 0.5, 0.18, 0.62, x, UP + 0.18, z); a.add(c, new THREE.ConeGeometry(0.62, 0.3, 4), x, UP + 0.57, z, Math.PI / 4); }
  if (!winter) for (let i = 0; i < 6; i++) { const x = -1.6 + i * 1.05, z = 10.9; a.cyl(GREY, 0.012, 0.012, 0.42, 4, x, UP, z); a.add(i % 2 ? RED : 0x2c5fa0, new THREE.ConeGeometry(0.3, 0.13, 8), x, UP + 0.45, z); }
  return a;
}
/** The stair up to the wheel, u 220.6: a fan of steps between two curving walls. */
function grandStair(polygonGeom, lite) {
  const a = new Paint(), n = lite ? 6 : 11;
  for (let i = 0; i < n; i++) { const t = i / n, w = 3.4 + 4.6 * (1 - t) ** 2, z = 11.7 - t * 5.2; a.box(i % 2 ? 0xc4bfb2 : 0xb5b0a3, w, UP * (i + 1) / n, 5.4 / n + 0.02 + (i === n - 1 ? 0.6 : 0), 0, 0, z - (i === n - 1 ? 0.3 : 0)); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const f = (t) => [s * (1.75 + 2.3 * (1 - t) ** 2), 11.9 - t * 5.4], p = f(i / 8), q = f((i + 1) / 8); a.limb(WHITE, [p[0], UP * i / 8 + 0.32, p[1]], [q[0], UP * (i + 1) / 8 + 0.32, q[1]], 0.03, 0.03, 4); }
  a.box(CONC, 7.2, UP, 1.3, 0, 0, -6.75); a.box(0xa9a498, 3.3, 0.06, 0.6, 0, UP, 6.0);
  a.box(NIGHT, 0.7, 0.9, 0.7, 2.3, 0, 5.0); a.box(WHITE, 0.9, 0.1, 0.9, 2.3, 0.9, 5.0);
  return a;
}
/** East of the wheel, u 233: the white tent over the stage, the bars, the gardens. */
function parkEast(polygonGeom, lite) {
  const a = new Paint();
  deck(a, [[[-8.2, -7.4], [-8.2, 6.2], [-8.6, 8.6], [-7.6, 10.6], [-5.6, 12.1], [-1, 12.0], [7.4, 10.8], [9.2, 8.0], [9.2, -7.4]]], polygonGeom, lite);
  { // the tent: high at its west mast, falling east along a ridge, its edge drawn down between the poles
    const X = [-8.0, -6.6, -5.0, -3.4, -1.6, 0.4, 2.4, 4.2, 5.6, 6.8], H = [3.1, 4.3, 5.2, 5.15, 4.75, 4.45, 4.15, 3.8, 3.2, 2.5], W = [0.5, 3.5, 3.9, 4.1, 3.75, 4.1, 3.75, 4.1, 3.3, 0.4], E = [3.0, 2.55, 2.3, 2.6, 2.95, 2.55, 2.9, 2.5, 2.35, 2.45], M = lite ? 4 : 8, l = [];
    const at = (i, j) => { const t = j / M * 2 - 1, k = Math.abs(t); return [X[i], E[i] + (H[i] - E[i]) * (1 - k) ** 1.35, W[i] * t]; };
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < M; j++) { const Q = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]; l.push([Q[0], Q[1], Q[2]], [Q[0], Q[2], Q[3]], [Q[2], Q[1], Q[0]], [Q[3], Q[2], Q[0]]); }
    a.add(0xf0eee6, quads(l)); for (let i = 1; i < X.length - 1; i++) for (const s of [-1, 1]) { a.limb(WHITE, [X[i], UP, s * W[i] * 1.06], [X[i], E[i], s * W[i]], 0.04, 0.035, 5); if (i % 2) a.limb(GREY, [X[i], E[i], s * W[i]], [X[i], UP, s * (W[i] + 1.1)], 0.01, 0.01, 3); }
    for (const s of [-0.45, 0.45]) { a.cyl(WHITE, 0.05, 0.08, 4.2, 6, -5.0, UP, s); a.cyl(WHITE, 0.24, 0.24, 0.12, 8, -5.0, 5.3, s); }
    a.box(DARK, 2.2, 1.7, 4.6, -5.4, UP, 0); a.box(WOOD, 1.8, 0.24, 4.4, -3.5, UP, 0); for (let i = 0; i < (lite ? 4 : 8); i++) a.box(i % 2 ? 0x2c5fa0 : 0x3a6fae, 0.3, 0.12 + i * 0.05, 6.0, -1.6 + i * 0.85, UP, 0);
  }
  a.box(WHITE, 8.2, 0.1, 2.4, 3.8, UP + 1.0, 6.6, -0.16); for (let i = 0; i < 5; i++) a.cyl(GREY, 0.03, 0.03, 1.0, 5, 0.4 + i * 1.8, UP, 6.4 + i * 0.5); a.box(NIGHT, 5.6, 0.7, 1.3, 4.0, UP, 6.4, -0.16); // (the long bar under its bent roof)
  a.box(WHITE, 2.4, 0.5, 1.5, -3.2, UP, 6.1); a.box(NIGHT, 2.0, 0.24, 1.54, -3.2, UP + 0.16, 6.1); a.add(TEAL, gable(2.9, 0.45, 2.1), -3.2, UP + 0.55, 6.1, Math.PI / 2);
  for (const [x, z, w, d] of [[-6.6, 8.6, 2.6, 0.9], [-3.4, 9.6, 2.8, 0.8], [0.4, 9.6, 3.0, 0.8], [4.0, 9.4, 2.6, 0.8], [-1.2, -6.7, 9.5, 0.8], [6.8, -6.8, 2.6, 0.7]]) { a.box(CONC, w, 0.14, d, x, UP, z); a.box(LEAF, w - 0.12, 0.12, d - 0.12, x, UP + 0.13, z); if (!lite) for (let i = 0; i < w * 2.2; i++) a.ball(hash(x + i, z) < 0.5 ? LEAF : 0x7d9a4c, 0.17, x - w / 2 + 0.2 + i / 2.2, UP + 0.32, z + (hash(i, x) - 0.5) * d * 0.5, 1, 1.1, 1, 6); }
  return a;
}

// ---- the middle of the pier ----
/** The garage, u 249.3: open decks. */
function garage(lite) {
  const a = new Paint(), W = 13.0, D = 14.1, H = 4.15, n = 5;
  a.box(DARK, W - 0.5, H - 0.1, D - 0.5);
  for (let k = 0; k <= n; k++) { const y = Math.min(k * 0.84, H); a.box(PALE, W, k ? 0.34 : 0.42, D, 0, k ? y - 0.1 : 0, 0); }
  for (const s of [-1, 1]) { for (let i = 0; i <= 9; i++) a.box(PALE, 0.2, H, 0.16, -W / 2 + W * i / 9 * 0.985 + 0.1, 0, s * (D / 2 - 0.02)); for (let i = 0; i <= 9; i++) a.box(PALE, 0.16, H, 0.2, s * (W / 2 - 0.02), 0, -D / 2 + D * i / 9 * 0.985 + 0.1); }
  a.box(CONC, W - 0.3, 0.04, D - 0.3, 0, H + 0.02); for (const s of [-1, 1]) { a.box(PALE, W, 0.3, 0.1, 0, H + 0.2, s * (D / 2 - 0.05)); a.box(PALE, 0.1, 0.3, D, s * (W / 2 - 0.05), H + 0.2, 0); }
  a.box(BRICK, 1.9, H + 0.9, 1.7, 5.3, 0, -5.9); a.box(PALE, 1.7, H + 0.8, 1.5, -5.5, 0, 5.4);
  if (!lite) { for (const z of [-3.2, 0.4]) for (let i = 0; i < 4; i++) { a.cyl(DARK, 0.025, 0.03, 0.85, 5, -4.2 + i * 2.8, H, z); a.box(GLOW, 0.36, 0.05, 0.1, -4.2 + i * 2.8, H + 0.85, z); } for (let i = 0; i < 13; i++) { const c = [RED, WHITE, 0x3a4a5c, GREY, 0x24313a, 0xc7c9c6][i % 6], x = -4.9 + (i % 7) * 1.35, z = i < 7 ? -1.9 : 1.8; a.box(c, 0.42, 0.16, 0.95, x, H + 0.08, z); a.box(DARK, 0.38, 0.13, 0.5, x, H + 0.24, z + 0.05); } }
  return a;
}
/** Chicago Shakespeare Theater, u 248.6: green glass stepping down along the dock, a prow of glass at its corner, the tall sign. */
function shakespeare(lite) {
  const a = new Paint();
  a.box(PALE, 12.2, 5.0, 2.9, 0.6, 0, 8.7); a.box(METAL2, 12.3, 0.12, 3.0, 0.6, 5.0, 8.7); a.box(GREY, 4, 0.5, 1.8, 2, 5.1, 8.6);
  for (const [x0, x1, h, v] of [[-5.2, -1.6, 4.95, 12.1], [-1.6, 1.4, 4.4, 12.0], [1.4, 4.2, 3.85, 11.9], [4.2, 6.8, 3.3, 11.8]]) { curtain(a, (x0 + x1) / 2, (v + 10) / 2, x1 - x0, v - 10, 0.7, h - 0.7, 0.5, 0.42, SEA, WHITE, lite); a.box('glass', x1 - x0, 0.7, v - 10.1, (x0 + x1) / 2, 0, (v + 10) / 2 - 0.1); a.box(WHITE, x1 - x0 + 0.1, 0.08, v - 9.9, (x0 + x1) / 2, h, (v + 10) / 2); }
  { // the prow
    const q = new Paint(); curtain(q, 0, 0, 2.5, 2.5, 0, 5.1, 0.5, 0.42, SEA, WHITE, lite); q.add(SEA, new THREE.ConeGeometry(1.75, 0.9, 4), 0, 5.55, 0, Math.PI / 4);
    const g = new Paint(); g.take(q, Math.PI / 4); for (const m of g.list) { m.translate(-6.0, 0, 9.6); a.list.push(m); }
  }
  // the sign, end on to the dock, read from the east and from the west
  a.box(SHAKE, 0.16, 3.9, 0.52, -5.6, 0.95, 12.75); a.add(SHAKE, new THREE.CylinderGeometry(0.02, 0.37, 0.4, 4), -5.6, 5.05, 12.75, Math.PI / 4, 0, 0, 0.35, 1, 1); a.box(0x9c8a4a, 0.2, 0.3, 0.72, -5.6, 1.15, 12.75); a.box(SHAKE, 0.05, 0.05, 0.7, -5.6, 3.6, 12.3); a.box(SHAKE, 0.05, 0.05, 0.7, -5.6, 1.6, 12.3);
  for (const s of [-1, 1]) write(a, 0xf4f1e6, 'SHAKESPEARE', wall(-5.6, 12.75, s * Math.PI / 2), s * Math.PI / 2, 0, 4.5, 0.225, 0.09, true);
  a.box(NIGHT, 9.8, 0.62, 0.05, 1.4, 0.04, 11.92); a.box(RED, 9.8, 0.1, 0.5, 1.4, 0.7, 12.1);
  return a;
}
/** The Yard and the loading dock behind it, u 261.2. */
function yard(lite) {
  const a = new Paint();
  a.box(0x5d666c, 10.6, 4.4, 4.2, 0, 0, -1.8); a.box(METAL2, 10.7, 0.12, 4.3, 0, 4.4, -1.8); for (let i = 0; i < (lite ? 8 : 22); i++) a.box(0x707a80, 0.05, 4.3, 4.24, -5.2 + i * (lite ? 1.3 : 0.495), 0.05, -1.8);
  a.box(BRICK, 10.6, 3.4, 7.6, 0, 0, 4.1); a.box(METAL, 10.6, 0.1, 7.6, 0, 3.4, 4.1); a.box(LIME, 10.66, 0.12, 7.66, 0, 3.25, 4.1); a.box(BRICK2, 10.6, 1.1, 4.6, 0, 0, -6.2); a.box(CONC, 10.5, 0.05, 4.5, 0, 1.1, -6.2);
  front(a, 0, 7.9, 0, 10.4, 6, [[0.08, 0.7, 0.8, 1, DARK], [1.35, 0.7, 0.62, 2], [2.4, 0.55, 0.62, 2]], [[1.0, 0.08], [2.2, 0.07]], { lite });
  for (let i = 0; i < 6; i++) a.box(0x3b4a57, 1.2, 0.8, 0.05, -4.4 + i * 1.75, 0.08, -8.52);
  curtain(a, 1.6, 9.0, 7.4, 2.2, 0, 2.2, 0.6, 0.55, 'glass', WHITE, lite); a.box(WHITE, 7.6, 0.12, 2.4, 1.6, 2.2, 9.0);
  return a;
}
/** A length of Festival Hall, w long: a white vault along it and another across it over brick walls with stair towers. c: the cross vault, t: the towers (u from its middle), e: this is its east end. */
function festival(w, c, t, e, lite) {
  const a = new Paint(), N = -8.75, S = 7.6, H = 3.5, D = S - N, z = (S + N) / 2, x0 = -w / 2, top = e ? w - 8.6 : w;
  a.box(BRICK, w, H, D, 0, 0, z); a.box(LIME, w + 0.04, 0.35, D + 0.06, 0, 0, z); a.box(METAL, w - 0.1, 0.06, D - 0.2, 0, H, z); a.box(LIME, w + 0.05, 0.14, D + 0.1, 0, H - 0.1, z);
  a.box(METAL2, top, 0.8, 8.2, x0 + top / 2, H, 0); vault(a, WHITE, METAL, top, 4.05, 4.25, 0.98, x0 + top / 2, 0, 0, { bars: lite ? 3 : Math.round(top / 1.1), end: SEA, lite });
  a.box(METAL2, 7.7, 0.8, 14.3, c, H, 0); vault(a, WHITE, METAL, 14.4, 3.85, 4.25, 0.98, c, 0, Math.PI / 2, { bars: lite ? 3 : 12, end: SEA, lite });
  if (!lite) for (let i = 0; i < top / 2.2; i++) a.box(METAL2, 0.8, 0.07, 0.2, x0 + 1 + i * 2.2, 5.22, 0);
  for (const s of [-1, 1]) {
    const v = s > 0 ? S : N, n = Math.round(w / 1.55);
    front(a, 0, v, s > 0 ? 0 : Math.PI, w - 0.2, n, [[0.06, 0.92, 0.66, 1, DARK], [1.5, 0.75, 0.3, 2], [2.62, 0.5, 0.3, 2]], [[1.12, 0.09], [2.4, 0.07]], { lite, pier: BRICK2, h: H });
    for (const x of t) stairTower(a, x, s > 0 ? 6.2 : -6.3, s > 0 ? 9.6 : -8.95, 2.5, 4.3, s, lite);
  }
  if (e) { // the end: arcades of three storeys, a band of green copper over them
    front(a, w / 2, z, Math.PI / 2, D - 0.4, 9, [[0.08, 0.95, 0.7, 1, DARK], [1.5, 0.75, 0.66, 1], [2.55, 0.52, 0.66, 1]], [[1.12, 0.09], [2.35, 0.08]], { lite, pier: LIME, h: H });
    a.add(TEAL, quads([[[w / 2 - 3.4, H + 0.55, S - 0.1], [w / 2 + 0.05, H, S - 0.1], [w / 2 + 0.05, H, N + 0.1], [w / 2 - 3.4, H + 0.55, N + 0.1]], [[w / 2 - 3.4, H, N + 0.1], [w / 2 - 3.4, H, S - 0.1], [w / 2 - 3.4, H + 0.55, S - 0.1], [w / 2 - 3.4, H + 0.55, N + 0.1]], [[w / 2 - 3.4, H, S - 0.1], [w / 2 + 0.05, H, S - 0.1], [w / 2 - 3.4, H + 0.55, S - 0.1]], [[w / 2 + 0.05, H, N + 0.1], [w / 2 - 3.4, H, N + 0.1], [w / 2 - 3.4, H + 0.55, N + 0.1]]]));
    if (!lite) for (let i = 1; i < 26; i++) a.limb(SEAM, [w / 2 - 3.4, H + 0.57, N + D * i / 26], [w / 2 + 0.05, H + 0.02, N + D * i / 26], 0.014, 0.014, 3);
  }
  return a;
}
/** A wing of the Sable hotel over the south dock: dark glass in a pale frame on columns, grass on its roof. */
function sable(w, lite) {
  const a = new Paint(), D = 5.2, Y = 1.25, H = 3.45, n = Math.round(w / 0.8);
  for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) a.box(WHITE, 0.14, Y, 0.14, -w / 2 + 0.25 + (w - 0.5) * i / 5, 0, s * (D / 2 - 0.25)); curtain(a, 0, -0.8, w - 0.8, D - 2.2, 0, Y, 0.8, 0.6, 'glass', DARK, lite);
  a.box(NIGHT, w, H, D, 0, Y); a.box(SLATE, w + 0.06, 0.16, D + 0.06, 0, Y - 0.04); a.box(SLATE, w + 0.06, 0.16, D + 0.06, 0, Y + H); a.box(LEAF, w - 0.4, 0.08, D - 0.4, 0, Y + H + 0.12);
  for (let k = 1; k < 5; k++) a.box(SLATE, w + 0.03, 0.07, D + 0.03, 0, Y + H * k / 5);
  for (let i = 0; i <= n; i++) { a.box(i % 2 ? SLATE : 0xb9c0c4, 0.045, H, 0.07, -w / 2 + w * i / n, Y, D / 2 + 0.02); if (i < n && !lite) for (let k = 0; k < 5; k++) if (hash(i * 3.1, k * 7.7 + w) < 0.4) a.box(hash(k, i) < 0.5 ? GLOW : 0x54707c, w / n * 0.8, H / 5 * 0.72, 0.03, -w / 2 + w * (i + 0.5) / n, Y + H * k / 5 + 0.11, D / 2 + 0.01); }
  for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) a.box(SLATE, 0.07, H, 0.045, s * (w / 2 + 0.02), Y, -D / 2 + D * i / 6);
  return a;
}

// ---- the end of the pier ----
/** The terrace, u 337.6, under its white canopy. */
function terrace(lite, winter) {
  const a = new Paint(), L = 14.4;
  a.box(BRICK, L, 2.1, 5.0); a.box(LIME, L + 0.05, 0.3, 5.06); a.box(LIME, L + 0.08, 0.12, 5.1, 0, 2.05); a.box(0xa9a498, L - 0.1, 0.05, 4.9, 0, 2.15);
  for (const s of [-1, 1]) front(a, 0, s * 2.5, s > 0 ? 0 : Math.PI, L - 0.3, 9, [[0.08, 0.95, 0.72, 1, DARK], [1.35, 0.55, 0.6, 1]], [[1.14, 0.08]], { lite, pier: LIME, h: 2.05 });
  vault(a, WHITE, METAL, 8.0, 1.6, 2.95, 0.42, -2.9, 0, 0, { bars: lite ? 4 : 16, end: WHITE, lite: true }); for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) a.box(WHITE, 0.06, 0.95, 0.06, -6.8 + i * 1.56, 2.1, s * 1.5); curtain(a, -2.9, 0, 7.4, 2.6, 2.15, 0.75, 0.7, 0.7, 'glass', WHITE, lite);
  for (const s of [-1, 1]) { a.box(DARK, L, 0.02, 0.02, 0, 2.38, s * 2.42); if (!winter) for (let i = 0; i < 7; i++) { const x = -6.2 + i * 2, z = s * 2.05; a.cyl(GREY, 0.012, 0.012, 0.42, 4, x, 2.15, z); a.add(i % 2 ? WHITE : TEAL, new THREE.ConeGeometry(0.34, 0.14, 8), x, 2.62, z); } }
  return a;
}
/** The way round a hall with a round end: straight along v = -r from u0 to u1, a half circle, and back; n steps in the round. */
const round = (u0, u1, r, n) => [[u0, -r], ...Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + Math.PI * i / n; return [u1 + Math.cos(t) * r, Math.sin(t) * r]; }), [u0, r]];
/** One of the Ballroom's two towers: brick with a white lattice in each face, a balustrade, an open belvedere and its cap. */
function belvedere(a, x, z, lite) {
  a.box(BRICK, 2.2, 5.1, 2.2, x, 0, z); a.box(LIME, 2.28, 0.5, 2.28, x, 0, z); a.box(LIME, 2.26, 0.1, 2.26, x, 2.1, z);
  for (let f = 0; f < 4; f++) {
    const ry = f * Math.PI / 2, put = wall(x + Math.sin(ry) * 1.1, z + Math.cos(ry) * 1.1, ry), y0 = 2.35, h = 2.3;
    on(a, NIGHT, put, ry, 0, y0, 0.78, h, 0.03, 0.01); for (const s of [-1, 1]) on(a, WHITE, put, ry, s * 0.41, y0 - 0.05, 0.07, h + 0.1, 0.07, 0.02); for (const y of [y0 - 0.06, y0 + h]) on(a, WHITE, put, ry, 0, y, 0.9, 0.08, 0.08, 0.02);
    const n = lite ? 3 : 6; for (let i = 0; i < n; i++) { const y = y0 + h * i / n, k = h / n; for (const s of [-1, 1]) { const p = put(-0.38 * s, 0.045), q = put(0.38 * s, 0.045); a.limb(WHITE, [p[0], y, p[1]], [q[0], y + k, q[1]], 0.03, 0.03, 4); } if (i) on(a, WHITE, put, ry, 0, y - 0.02, 0.76, 0.045, 0.04, 0.03); }
    for (const [y, w] of [[0.75, 0.5], [1.4, 0.5]]) on(a, NIGHT, put, ry, 0, y, w, 0.45, 0.04, 0.01);
    if (!lite) for (let i = -3; i <= 3; i++) on(a, WHITE, wall(x + Math.sin(ry) * 0.92, z + Math.cos(ry) * 0.92, ry), ry, i * 0.26, 5.82, 0.06, 0.26, 0.06);
  }
  a.box(LIME, 2.4, 0.16, 2.4, x, 5.1, z); a.box(WHITE, 2.55, 0.12, 2.55, x, 5.26, z); a.box(BRICK, 1.8, 0.45, 1.8, x, 5.38, z); a.box(WHITE, 1.96, 0.1, 1.96, x, 5.76, z); a.box(WHITE, 1.92, 0.06, 1.92, x, 6.08, z);
  a.box(PALE, 0.7, 1.3, 0.7, x, 5.86, z); for (const i of [-1, 1]) for (const j of [-1, 0, 1]) { a.cyl(WHITE, 0.07, 0.085, 1.25, 7, x + i * 0.62, 5.86, z + j * 0.62); if (!j) a.cyl(WHITE, 0.07, 0.085, 1.25, 7, x, 5.86, z + i * 0.62); }
  a.box(WHITE, 1.62, 0.2, 1.62, x, 7.1, z); a.box(WHITE, 1.3, 0.12, 1.3, x, 7.3, z);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) * Math.PI / 4; a.cyl(WHITE, 0.045, 0.05, 0.62, 5, x + Math.cos(t) * 0.45, 7.42, z + Math.sin(t) * 0.45); } a.cyl(PALE, 0.26, 0.26, 0.6, 8, x, 7.42, z);
  a.cyl(WHITE, 0.6, 0.6, 0.1, 8, x, 8.02, z); a.add(0xcfc3a0, new THREE.CylinderGeometry(0.1, 0.56, 0.62, 8), x, 8.43, z); a.cyl(WHITE, 0.03, 0.09, 0.5, 6, x, 8.74, z); a.ball(YELLOW, 0.05, x, 9.27, z, 1, 1, 1, 5);
}
/** The Grand Ballroom of 1916, u 352: a brick arcade round it, a terrace on that, the drum, and the great copper dome. */
function ballroom(lite) {
  const a = new Paint(), n = lite ? 10 : 18, U = 2.2, X = -3.9, R = 5.95, r = 4.45, H = 2.4, DH = 3.35; // (U: where the round begins)
  const skin = (c, P, y0, y1) => { const l = []; for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1]; l.push([[q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]]]); } a.add(c, quads(l)); };
  const lid = (c, P, y) => { const l = []; for (let i = 0; i + 1 < P.length / 2; i++) { const p = P[i], q = P[i + 1], s = P[P.length - 2 - i], t = P[P.length - 1 - i]; l.push([[t[0], y, t[1]], [s[0], y, s[1]], [q[0], y, q[1]], [p[0], y, p[1]]]); } a.add(c, quads(l)); };
  const P = round(X, U, R, n), G = (k) => round(X, U, R + k, n);
  skin(BRICK, P, 0, H); lid(0xb7b3a8, P, H); for (const [y0, y1, k] of [[0, 0.22, 0.04], [1.12, 1.24, 0.07], [2.08, 2.2, 0.06], [2.34, 2.46, 0.1]]) { skin(LIME, G(k), y0, y1); const o = G(k), l = []; for (let i = 0; i + 1 < P.length; i++) l.push([[P[i][0], y1, P[i][1]], [P[i + 1][0], y1, P[i + 1][1]], [o[i + 1][0], y1, o[i + 1][1]], [o[i][0], y1, o[i][1]]].reverse()); a.add(LIME, quads(l)); }
  const bays = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bays.push([X + 0.8 + i * 1.5, s * R, s > 0 ? 0 : Math.PI]); for (let i = 0; i < 11; i++) { const t = -Math.PI / 2 + Math.PI * (i + 0.5) / 11, k = R * Math.cos(Math.PI / 2 / n); bays.push([U + Math.cos(t) * k, Math.sin(t) * k, Math.PI / 2 - t]); }
  for (const [x, z, ry] of bays) {
    const put = wall(x, z, ry);
    on(a, DARK, put, ry, 0, 0.05, 0.92, 0.95, 0.06, 0.02); for (const s of [-1, 1]) on(a, BRICK2, put, ry, s * 0.62, 0, 0.24, 1.12, 0.16, 0.04); on(a, WHITE, put, ry, 0, 1.36, 0.98, 0.64, 0.05, 0.02); on(a, NIGHT, put, ry, 0, 1.4, 0.86, 0.54, 0.07, 0.025);
    if (!lite) { for (const s of [-0.21, 0, 0.21]) on(a, WHITE, put, ry, s, 1.4, 0.03, 0.54, 0.09, 0.025); on(a, WHITE, put, ry, 0, 1.72, 0.86, 0.03, 0.09, 0.025); on(a, LIME, put, ry, 0, 1.98, 0.3, 0.16, 0.1, 0.03); }
    on(a, DARK, put, ry, 0, 2.68, 1.3, 0.025, 0.025, -0.05); for (const s of [-0.62, 0, 0.62]) on(a, s ? DARK : LIME, put, ry, s, 2.4, s ? 0.03 : 0.22, 0.3, s ? 0.03 : 0.12, -0.05);
  }
  // the head of it, across the pier between the towers' feet, rounded at both ends
  a.box(BRICK, 3.2, H - 0.05, 11.4, -5.9, 0, 0); for (const s of [-1, 1]) { a.cyl(BRICK, 1.6, 1.6, H - 0.05, 14, -5.9, 0, s * 5.7); a.cyl(LIME, 1.68, 1.68, 0.12, 14, -5.9, 1.12, s * 5.7); a.cyl(LIME, 1.7, 1.7, 0.12, 14, -5.9, H - 0.08, s * 5.7); } a.box(LIME, 3.34, 0.12, 11.4, -5.9, H - 0.08, 0); a.box(LIME, 3.3, 0.12, 11.4, -5.9, 1.12, 0);
  front(a, -7.5, 0, -Math.PI / 2, 11, 7, [[0.06, 0.95, 0.66, 1, DARK], [1.4, 0.55, 0.66, 1]], [], { lite });
  // the drum and the dome: its edge is that of the drum, and every ring of it is drawn in toward the ridge
  const Q = round(X, U, r, n); skin(BRICK, Q, H, DH); { const o = round(X, U, r + 0.12, n); skin(LIME, o, DH - 0.12, DH + 0.05); lid(LIME, o, DH + 0.05); } if (!lite) for (let i = 1; i < n; i += 2) a.box(LIME, 0.12, DH - H, 0.12, Q[i + 1][0], H, Q[i + 1][1]);
  const m = lite ? 5 : 9, cap = lite ? 2 : 4, ring = (j) => { const t = j / m * Math.PI / 2 * 0.985, c = Math.cos(t); return [round(X, U, Math.max(0.03, (r - 0.1) * c), n), DH + 0.05 + 1.86 * Math.sin(t)]; };
  for (let j = 0; j < m; j++) { const [A, y0] = ring(j), [B, y1] = ring(j + 1), l = []; for (let i = 0; i + 1 < A.length; i++) l.push([[A[i + 1][0], y0, A[i + 1][1]], [A[i][0], y0, A[i][1]], [B[i][0], y1, B[i][1]], [B[i + 1][0], y1, B[i + 1][1]]]); if (j < m - cap) a.add(COPPER, quads(l)); }
  { const [A, y] = ring(m - cap), k = Math.abs(A[0][1]) + 0.05, top = DH + 2.1, e = U + k * 0.95, l = [[[X, y, k], [U - 0.3, y, k], [U - 0.9, top, 0], [X, top, 0]], [[U - 0.3, y, -k], [X, y, -k], [X, top, 0], [U - 0.9, top, 0]], [[X, y, -k], [X, y, k], [X, top, 0]]]; for (let i = 0; i < 6; i++) { const f = (i) => { const t = Math.PI / 2 - Math.PI * i / 6; return [U - 0.3 + Math.cos(t) * (e - U + 0.3), y, Math.sin(t) * k]; }; l.push([f(i), f(i + 1), [U - 0.9, top, 0]]); } a.add(0x6f5d4f, quads(l)); a.limb(0x584a40, [X, top + 0.02, 0], [U - 0.9, top + 0.02, 0], 0.05, 0.05, 4); a.cyl(0x584a40, 0.06, 0.1, 0.16, 6, U - 0.9, top, 0); } // (the brown ridge roof on it, hipped to the lake)
  if (!lite) for (let i = 0; i < Q.length; i++) for (let j = 0; j < m - cap; j++) { const [A, y0] = ring(j), [B, y1] = ring(j + 1); a.limb(SEAM, [A[i][0], y0 + 0.02, A[i][1]], [B[i][0], y1 + 0.02, B[i][1]], 0.03, 0.03, 3); }
  if (!lite) for (let k = 1; k < 6; k++) for (const s of [-1, 1]) for (let j = 0; j < m - cap; j++) { const [A, y0] = ring(j), [B, y1] = ring(j + 1), x = X + (U - X) * k / 6; a.limb(SEAM, [x, y0 + 0.02, s * A[Q.length - 1][1]], [x, y1 + 0.02, s * B[Q.length - 1][1]], 0.024, 0.024, 3); }
  { const l = []; for (let j = 0; j < m; j++) { const [A, y0] = ring(j), [B, y1] = ring(j + 1), p = A[0][1], q = B[0][1]; if (j < m - cap) l.push([[X, y0, p], [X, y0, -p], [X, y1, -q], [X, y1, q]]); } a.add(BRICK, quads(l)); a.box(LIME, 0.14, 0.1, r * 2, X - 0.02, DH, 0); a.add('glass', new THREE.CircleGeometry(1.5, 14, 0, Math.PI), X - 0.03, DH + 0.15, 0, -Math.PI / 2); } // (its flat west gable, a half round of glass in it)
  for (const s of [-1, 1]) belvedere(a, X + 0.55, s * 4.95, lite);
  return a;
}

// ---- along the docks ----
function flagUS(a, x, y, z, w, h, ry = 0) {
  const cs = Math.cos(ry), sn = Math.sin(ry), put = (u) => [x + u * cs, z - u * sn];
  for (let i = 0; i < 7; i++) { const [px, pz] = put(w / 2 + 0.02); a.box(i % 2 ? 0xf1ede4 : 0xb22234, w, h / 7, 0.014, px, y + h * (6 - i) / 7, pz, ry); }
  const [px, pz] = put(0.02 + w * 0.21); a.box(0x3c3b6e, w * 0.42, h * 4 / 7, 0.022, px, y + h * 3 / 7, pz, ry);
}
const pole = (kind) => { const a = new Paint(); a.cyl(CONC, 0.16, 0.2, 0.16, 8); a.cyl(DARK, 0.022, 0.035, 2.75, 5); a.ball(YELLOW, 0.05, 0, 2.78, 0, 1, 1, 1, 5); if (kind === 'us') flagUS(a, 0, 2.2, 0, 0.8, 0.46, 0.35); else { a.box(WHITE, 0.8, 0.46, 0.014, 0.4, 2.2, -0.14, 0.35); if (kind === 'il') a.box(0x9a7a3a, 0.24, 0.2, 0.024, 0.4, 2.32, -0.14, 0.35); else { for (const y of [2.29, 2.49]) a.box(0x9fcfe6, 0.8, 0.075, 0.02, 0.4, y, -0.14, 0.35); for (let i = 0; i < 4; i++) a.box(0xcf2030, 0.07, 0.07, 0.024, 0.16 + i * 0.16, 2.4, -0.055 - i * 0.056, 0.35); } } return a; };
const lamp = (three) => { const a = new Paint(); a.cyl(DARK, 0.06, 0.09, 0.14, 6); a.cyl(DARK, 0.022, 0.035, 0.95, 5); for (const s of three ? [-1, 0, 1] : [0]) { if (s) a.limb(DARK, [0, 0.86, 0], [s * 0.17, 0.9, 0], 0.015, 0.015, 4); a.ball(GLOW, 0.075, s * 0.17, s ? 0.97 : 1.07, 0, 1, 1.15, 1, 7); } return a; };
const bench = () => { const a = new Paint(); a.box(WOOD, 0.6, 0.03, 0.17, 0, 0.13, 0); a.box(WOOD, 0.6, 0.13, 0.02, 0, 0.18, -0.09); for (const s of [-1, 1]) a.box(DARK, 0.03, 0.14, 0.17, s * 0.25, 0, 0); return a; };
const kiosk = (c) => { const a = new Paint(), w = 2.8; a.box(SLATE, w, 0.16, 1.25); a.box('glass', w - 0.3, 0.62, 1.0, 0, 0.1, 0); a.box(c, w * 0.42, 0.66, 1.06, -0.5, 0.1, 0); a.box(NIGHT, w * 0.3, 0.32, 1.1, -0.5, 0.34, 0); a.box(WHITE, w + 0.5, 0.1, 1.75, 0, 0.98, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) a.box(GREY, 0.05, 1, 0.05, x * w / 2, 0, z * 0.6); return a; };
/** A monument at a corner of the end: a stone shaft on steps, four lamps about it. */
const shaft = () => { const a = new Paint(); a.cyl(LIME, 0.75, 0.8, 0.1, 8); a.cyl(LIME, 0.55, 0.6, 0.12, 8, 0, 0.1, 0); a.box(LIME, 0.55, 0.45, 0.55, 0, 0.2, 0); a.add(LIME, new THREE.CylinderGeometry(0.14, 0.32, 1.0, 4), 0, 1.15, 0, Math.PI / 4); a.box(0x5b8f7b, 0.3, 0.2, 0.02, 0, 0.34, 0.285); for (let i = 0; i < 4; i++) { const t = (i + 0.5) * Math.PI / 2; a.cyl(DARK, 0.02, 0.03, 0.55, 5, Math.cos(t) * 0.55, 0.15, Math.sin(t) * 0.55); a.ball(GLOW, 0.075, Math.cos(t) * 0.55, 0.76, Math.sin(t) * 0.55, 1, 1, 1, 6); } return a; };
/** The anchor of the USS Chicago. */
const anchor = () => { const a = new Paint(); a.box(CONC, 1.5, 0.14, 0.8); a.limb(DARK, [0, 0.1, 0], [0, 1.05, -0.12], 0.06, 0.045, 6); for (const s of [-1, 1]) { a.limb(DARK, [0, 0.2, 0], [s * 0.42, 0.42, 0.02], 0.065, 0.05, 6); a.limb(DARK, [s * 0.42, 0.42, 0.02], [s * 0.36, 0.72, 0.04], 0.09, 0.02, 5); } a.limb(DARK, [-0.22, 0.98, -0.11], [0.22, 0.98, -0.11], 0.03, 0.03, 5); a.add(DARK, new THREE.TorusGeometry(0.1, 0.025, 5, 10), 0, 1.15, -0.13); return a; };

// ---- the boats ----
/** A hull along x, its bow at +x: half its beam at t (0 stern, 1 stem), flaring from the water up. */
function hull(a, L, B, bands, o = {}) {
  const n = o.n || 12, w = (t) => B / 2 * (t < 0.55 ? 1 - (1 - t / 0.55) ** 3 * (o.stern ?? 0.12) : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2.2))), top = bands[bands.length - 1][1], at = (i, y, s) => { const t = i / n, k = y / top; return [-L / 2 + L * t * (1 - 0.06 * (1 - k) * (t > 0.6 ? (t - 0.6) / 0.4 : 0)), y, s * Math.max(0.015, w(t) * (0.78 + 0.22 * k))]; };
  for (const [y0, y1, c] of bands) { const l = []; for (let i = 0; i < n; i++) l.push([at(i, y0, 1), at(i + 1, y0, 1), at(i + 1, y1, 1), at(i, y1, 1)], [at(i + 1, y0, -1), at(i, y0, -1), at(i, y1, -1), at(i + 1, y1, -1)]); l.push([at(0, y0, -1), at(0, y0, 1), at(0, y1, 1), at(0, y1, -1)]); a.add(c, quads(l)); }
  const d = []; for (let i = 0; i < n; i++) d.push([at(i, top, 1), at(i + 1, top, 1), at(i + 1, top, -1), at(i, top, -1)]); a.add(o.deck || 0xc9c4b6, quads(d));
  return { w: (x) => w(Math.max(0, Math.min(1, x / L + 0.5))), top };
}
/** A dinner cruiser of n decks: white, ribbons of dark glass, the topmost open, a bridge forward. */
function cruiser(L, B, n, lite, stripe = NAVY) {
  const a = new Paint(), h = 0.52, t = hull(a, L, B, [[-0.1, 0.16, stripe], [0.16, 0.62, WHITE]]);
  for (let k = 0; k < n; k++) {
    const x0 = -L * 0.47 + k * L * 0.03, x1 = L * (0.3 - k * 0.075), y = t.top + k * h, W = B * (0.94 - k * 0.05), l = x1 - x0, x = (x0 + x1) / 2;
    a.box(WHITE, l, h, W, x, y, 0); a.add(WHITE, new THREE.CylinderGeometry(W / 2, W / 2, h, 14, 1, false, 0, Math.PI), x1, y + h / 2, 0, 0, 0, 0, 0.9, 1, 1); a.box(NIGHT, l - 0.3, h * 0.48, W + 0.03, x, y + h * 0.3, 0); a.add(NIGHT, new THREE.CylinderGeometry(W / 2 + 0.015, W / 2 + 0.015, h * 0.42, 14, 1, true, 0.3, Math.PI - 0.6), x1, y + h * 0.54, 0, 0, 0, 0, 0.9, 1, 1);
    if (!lite) for (let i = 1; i < l / 0.7; i++) a.box(WHITE, 0.05, h * 0.5, W + 0.05, x0 + i * 0.7, y + h * 0.29, 0); a.box(WHITE, l + 0.1, 0.05, W + 0.14, x, y + h, 0);
  }
  const y = t.top + n * h, x1 = L * (0.3 - (n - 1) * 0.075);
  for (const s of [-1, 1]) { a.box(WHITE, x1 + L * 0.42, 0.02, 0.02, (x1 - L * 0.42) / 2, y + 0.22, s * B * 0.4); if (!lite) for (let i = 0; i < 12; i++) a.box(WHITE, 0.02, 0.22, 0.02, -L * 0.42 + (x1 + L * 0.42) * i / 11, y, s * B * 0.4); }
  a.box(WHITE, 1.3, 0.42, B * 0.5, x1 - 1.0, y, 0); a.box(NIGHT, 1.34, 0.18, B * 0.52, x1 - 0.96, y + 0.17, 0); a.box(WHITE, 1.6, 0.06, B * 0.6, x1 - 0.95, y + 0.42, 0); a.cyl(WHITE, 0.03, 0.05, 0.9, 5, x1 - 1.3, y + 0.45, 0); a.box(WHITE, 0.05, 0.05, 0.7, x1 - 1.3, y + 0.95, 0); a.box(WHITE, 0.7, 0.4, 0.8, -L * 0.3, y, 0); flagUS(a, -L * 0.49, t.top + 0.5, 0, 0.4, 0.24, Math.PI); a.cyl(WHITE, 0.012, 0.012, 0.75, 4, -L * 0.49, t.top, 0);
  return a;
}
/** A two-deck lake boat, blue and red below. */
function tourBoat(L, B, lite) {
  const a = new Paint(), t = hull(a, L, B, [[-0.1, 0.22, 0x2a4f9a], [0.22, 0.3, 0xc23a30], [0.3, 0.6, WHITE]]);
  a.box(WHITE, L * 0.66, 0.44, B * 0.84, -L * 0.1, t.top, 0); a.box(NIGHT, L * 0.6, 0.22, B * 0.86, -L * 0.1, t.top + 0.13, 0); a.box(WHITE, L * 0.7, 0.05, B * 0.92, -L * 0.1, t.top + 0.44, 0); if (!lite) for (let i = 0; i < 8; i++) a.box(WHITE, 0.05, 0.24, B * 0.88, -L * 0.4 + i * L * 0.086, t.top + 0.12, 0);
  a.box(WHITE, L * 0.18, 0.36, B * 0.5, L * 0.14, t.top + 0.48, 0); a.box(NIGHT, L * 0.185, 0.16, B * 0.52, L * 0.145, t.top + 0.62, 0); for (const s of [-1, 1]) a.box(WHITE, L * 0.6, 0.02, 0.02, -L * 0.14, t.top + 0.7, s * B * 0.44); for (let i = 0; i < 5; i++) a.box(0x3a6fae, 0.12, 0.1, B * 0.7, -L * 0.38 + i * 0.4, t.top + 0.49, 0);
  a.cyl(WHITE, 0.015, 0.025, 0.7, 4, L * 0.1, t.top + 0.84, 0); return a;
}
/** A sightseeing speedboat: a long yellow and red speedboat of benches. */
function speedboat(L) {
  const a = new Paint(), t = hull(a, L, 1.05, [[-0.1, 0.12, RED], [0.12, 0.3, 0xe9b92e], [0.3, 0.42, RED]], { stern: 0, deck: 0xe9b92e });
  for (let i = 0; i < 9; i++) a.box(0x2b3540, 0.12, 0.16, 0.8, -L * 0.42 + i * 0.32, t.top, 0); a.box(NIGHT, 0.3, 0.2, 0.7, L * 0.16, t.top, 0); a.box(WHITE, 0.5, 0.06, 0.8, L * 0.02, t.top + 0.55, 0); for (const s of [-1, 1]) a.limb(WHITE, [L * 0.06, t.top, s * 0.4], [L * 0.04, t.top + 0.55, s * 0.36], 0.02, 0.02, 4); return a;
}
/** The tall ship Windy: four masts, her sails furled. */
function windy(lite) {
  const L = 8.6, a = new Paint(), t = hull(a, L, 1.5, [[-0.1, 0.12, 0x5b2f28], [0.12, 0.5, 0x23384a], [0.5, 0.6, WHITE]], { deck: WOOD });
  a.limb(WOOD, [L * 0.47, t.top + 0.05, 0], [L * 0.66, t.top + 0.42, 0], 0.045, 0.02, 5);
  [[-3.1, 3.5], [-1.4, 4.3], [0.5, 4.5], [2.4, 4.3]].forEach(([x, h], i) => {
    a.cyl(0xa98455, 0.03, 0.065, h, 6, x, t.top, 0); if (i < 3) { a.limb(0xa98455, [x, t.top + 0.5, 0], [x - 1.45, t.top + 0.62, 0], 0.03, 0.025, 5); a.limb(0xe9e2cf, [x - 0.08, t.top + 0.6, 0], [x - 1.35, t.top + 0.7, 0], 0.075, 0.05, 6); a.limb(0xa98455, [x, t.top + h * 0.62, 0], [x - 1.0, t.top + h * 0.82, 0], 0.02, 0.018, 4); }
    else for (const y of [0.42, 0.6, 0.77]) { const w = 1.5 - y * 0.8; a.limb(0xa98455, [x, t.top + h * y, -w], [x, t.top + h * y, w], 0.025, 0.025, 5); a.limb(0xe9e2cf, [x + 0.03, t.top + h * y + 0.05, -w * 0.9], [x + 0.03, t.top + h * y + 0.05, w * 0.9], 0.045, 0.045, 5); }
    for (const s of [-1, 1]) for (const d of lite ? [0] : [-0.25, 0, 0.25]) a.limb(0x3a3630, [x + d, t.top, s * 0.68], [x, t.top + h * 0.86, 0], 0.008, 0.008, 3);
  });
  a.limb(0x3a3630, [L * 0.66, t.top + 0.42, 0], [2.4, t.top + 4.1, 0], 0.01, 0.01, 3); a.box(WHITE, 0.9, 0.24, 0.7, -2.2, t.top, 0); a.box(WHITE, 0.7, 0.2, 0.6, 1.4, t.top, 0); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) a.box(WHITE, 0.03, 0.14, 0.03, -3.8 + i * 0.85, t.top, s * 0.66);
  return a;
}

/** Builds it all. c: what chicago.js hands buildGrantPark, with J assets/levels/chicago_navypier.json; c.whole: the phones' one mesh. */
export function buildNavyPier(c) {
  const { scene, world, J, M, lite: phone, winter, ring, addBatch, polygonGeom, makeParkTree, TREE } = c;
  const P = parkMats(), lite = phone || !!ring, trod = new Trodden(), Y = 0.052; stone();
  const at = (u, v) => [u + v * RY, mid(u) + v];
  // The large buildings, each a mesh of its own (they come apart); the kiosks and the boats, all one draw
  const big = makers(c, c.whole), small = makers(c, c.whole || c.minor);
  const put = (m, id, u, v, w, d, h, a, hp, name, o = {}) => { const [x, z] = at(u, v), [mx, mz] = at(u, o.v ?? 0); return m.place(id, x, z, w, d, h, a, hp, { name, ry: RY, at: [mx, mz], ...o }); };
  const PIER = 'Navy Pier';

  const low = (q, x, z, r) => { trod.add(stone(), q.build().children[0].geometry, x, z, r); }; // (small and flat: one draw for them all)

  // ---- the dock's paving ----
  const south = [[181.5, -338.4], at(205, 7.8), at(208, 11.4), at(331, 7.8), at(331, -9.3), [333.8, -362.8], [331.6, -363.5], [329.4, -362.7], [334.0, -358.9], [367.4, -359.8], [367.8, -342.0], [334.0, -341.3], [334.1, -334.6], [331.7, -333.8], [329.3, -335.3], [290, -334.6], [230, -333.3], [185.6, -332.5], [181.5, -332.6]];
  addBatch(polygonGeom([[181.5, -339], at(205, 8.6), at(330.6, 8.2), at(330.6, -9.2), [334, -359], [367.4, -359.8], [367.8, -342.1], [334.1, -341.4], [334.1, -334.7], [331.7, -333.8], [329.3, -335.4], [290, -334.7], [230, -333.4], [185.6, -332.6], [181.5, -332.7]], Y), P.plaza);
  for (let i = 0; i < south.length && !lite; i++) { if (i < 9 || i > 17) continue; const p = south[i], q = south[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 2.4)), r = -Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k < n; k++) { const x = p[0] + (q[0] - p[0]) * (k + 0.5) / n, z = p[1] + (q[1] - p[1]) * (k + 0.5) / n; if (z > -335.6 && x < 326 && k % 3 === 1) continue; const rail = new Paint(), cs = Math.cos(r), sn = Math.sin(r), e = l / n / 2; for (const y of [0.16, 0.28]) rail.limb(DARK, [x - cs * e, y, z + sn * e], [x + cs * e, y, z - sn * e], 0.012, 0.012, 4); for (const s of [-0.5, 0.5]) rail.limb(DARK, [x + cs * e * s, 0, z - sn * e * s], [x + cs * e * s, 0.3, z - sn * e * s], 0.017, 0.017, 4); low(rail, x, z, 1); } }

  // ---- the buildings, from the shore out ----
  put(big, 'navy_pier_headhouse', 184, 0.1, 2.9, 17.6, 3.0, headhouse(lite), 190, 'Navy Pier Headhouse', { tint: BRICK, rooms: 'halls' });
  put(big, 'navy_pier_pavilion', 191.9, 0, 12.7, 15.4, 4.9, pavilion(lite), 230, 'Navy Pier Family Pavilion', { tint: BRICK, rooms: 'halls' });
  put(big, 'crystal_gardens', 203.4, 0, 10.4, 14.6, 4.9, crystal(lite), 130, 'Crystal Gardens', { tint: METAL });
  put(big, 'pier_park_west', 211.4, 2, 9.4, 19, 3.6, parkWest(polygonGeom, lite, winter), 110, 'Pier Park');
  put(small, 'pier_park_stair', 220.6, 8.9, 7, 6, 1.3, grandStair(polygonGeom, lite), 50, 'Pier Park');
  put(big, 'pier_park_stage', 233, 2, 17.4, 19, 5.3, parkEast(polygonGeom, lite), 140, 'Pier Park');
  put(big, 'navy_pier_garage', 249.3, 0, 13, 14.1, 4.6, garage(lite), 230, PIER, { tint: PALE });
  put(big, 'chicago_shakespeare', 248.6, 9.7, 14.4, 5.2, 5.4, shakespeare(lite), 200, 'Chicago Shakespeare Theater', { tint: SEA, rooms: 'halls' });
  put(big, 'chicago_shakespeare_yard', 261.2, 0.6, 10.6, 17.5, 4.5, yard(lite), 190, 'Chicago Shakespeare Theater', { tint: 0x6b7478, rooms: 'halls' });
  for (const [u0, u1, x, t, e] of [[266.5, 288.7, 280.4, [272.3], false], [288.7, 305.2, 297, [288.9 + 1.3], false], [305.2, 330.4, 313.4, [306.6, 321.8], true]]) { const m = (u0 + u1) / 2; put(big, 'navy_pier_festival_hall', m, -0.6, u1 - u0, 16.4, 5.2, festival(u1 - u0, x - m, t.map((q) => q - m), e, lite), 260, 'Navy Pier Festival Hall', { tint: BRICK, rooms: 'halls' }); }
  for (const u of [280.9, 297.2, 313.8]) put(big, 'sable_hotel', u, 9.5, 9.8, 5.2, 4.8, sable(9.8, lite), 130, 'Sable at Navy Pier', { tint: SLATE, rooms: 'hotel', v: 9.5 });
  put(big, 'navy_pier_terrace', 337.8, 0, 14.4, 5.1, 3.4, terrace(lite, winter), 110, 'Lakeview Terrace', { tint: BRICK, rooms: 'halls' });
  put(big, 'navy_pier_ballroom', 352.2, 0, 16, 14.4, 5.3, ballroom(lite), 300, 'Navy Pier Grand Ballroom', { tint: BRICK });

  if (!(phone && ring)) {
    // ---- the boats, bows to the west but for the ship ----
    const boat = (id, u, v, L, B, h, a, hp, name, turn = Math.PI) => { const [x, z] = at(u, v), side = Math.abs(Math.sin(turn)) > 0.7; for (const g of a.list) (g.isBufferGeometry ? g : g.g || g[1]).translate(0, 0.27, 0); const b = small.place(id, x, z, side ? B : L, side ? L : B, h, a, hp, { name, ry: RY + turn, tint: WHITE }); b.onWater = true; };
    boat('cruise_boat', 248.1, 16.6, 12.8, 2.7, 3.0, cruiser(12.8, 2.7, 3, lite), 90, 'Dinner Cruiser'); boat('cruise_boat', 296.2, 16.3, 12.4, 2.7, 3.0, cruiser(12.4, 2.7, 3, lite), 90, 'Dinner Cruiser'); boat('cruise_boat', 313.6, 16.0, 9.8, 2.4, 2.5, cruiser(9.8, 2.4, 2, lite, 0x7a2f35), 70, 'Dinner Cruiser');
    boat('tour_boat', 200.8, 15.9, 5.4, 1.9, 1.7, tourBoat(5.4, 1.9, lite), 45, 'Lake Tour Boat'); boat('tour_boat', 208.3, 15.8, 5.4, 1.7, 1.7, tourBoat(5.4, 1.7, lite), 45, 'Lake Tour Boat'); boat('tour_boat', 282.5, 16.0, 7.6, 2.0, 1.7, tourBoat(7.6, 2.0, lite), 50, 'Lake Tour Boat');
    boat('tall_ship_windy', 262.8, 16.0, 9.6, 1.6, 5.0, windy(lite), 60, 'Tall Ship Windy', 0); for (const u of [232.3, 233.8]) boat('pier_speedboat', u, 17.0, 4.2, 1.05, 0.9, speedboat(4.2), 25, 'Speedboat', Math.PI * 1.5);
    if (!ring) { boat('tour_boat', 223.9, -13.6, 4.6, 1.8, 1.7, tourBoat(4.6, 1.8, lite), 45, 'Lake Tour Boat', 0); boat('tour_boat', 248.4, -13.3, 4.4, 1.6, 1.7, tourBoat(4.4, 1.6, lite), 45, 'Lake Tour Boat', 0); }
    // ---- the kiosks along the dock ----
    KIOSKS.forEach(([u, v, k]) => put(small, 'pier_kiosk', u, v, 3.0, 1.5, 1.1, kiosk(k), 20, PIER, { v, soft: true }));
  }

  if (!lite) {
    const lone = small.proto(lamp(false)), trio = small.proto(lamp(true)), seat = small.proto(bench());
    for (let u = 187; u < 330; u += 6.5) { const [x, z] = at(u, 13.35); small.prop(lone, x, z + 0.25, 0); }
    for (let u = 190; u < 328; u += 8.2) { const [x, z] = at(u, 12.75); small.prop(seat, x, z, u % 2 < 1 ? 0 : Math.PI); }
    for (let u = 338; u < 367; u += 5.6) for (const s of [-1, 1]) { const [x, z] = at(u, s * 8.7); small.prop(lone, x, z, 0); }
    for (const v of [-6.6, -2.3, 2.3, 6.6]) { const [x, z] = at(367.0, v); small.prop(trio, x, z, Math.PI / 2); }
    for (const v of [-7.7, -4.5, 0, 4.5, 7.7]) { const [x, z] = at(366.4, v * 0.92); small.prop(seat, x, z, -Math.PI / 2); }
  }
  if (!phone) {
    // ---- the end: the arc of flags, the anchor, the two stone shafts, the beer garden's strings of lights ----
    const us = small.proto(pole('us'));
    for (let i = 0; i < 13; i++) { const t = (i - 6) / 6, [x, z] = at(366.0 - 3.1 * t * t, t * 7.9); if (i === 5 || i === 7) small.place('pier_flag', x, z, 0.4, 0.4, 2.8, pole(i === 5 ? 'il' : 'chi'), 4, { name: PIER, ry: 0.1, soft: true }); else small.prop(us, x, z, 0.1); }
    { const [x, z] = at(365.6, 0); small.place('uss_chicago_anchor', x, z, 0.9, 1.6, 1.2, anchor(), 12, { name: 'Anchor of the USS Chicago', ry: Math.PI / 2, soft: true }); }
    for (const s of [-1, 1]) { const [x, z] = at(362.2, s * 7.9); small.place('pier_monument', x, z, 1.6, 1.6, 1.7, shaft(), 20, { name: PIER, ry: Math.PI / 2, soft: true }); }
  }

  if (!lite) { // the beer garden on the south corner: a blue bar, long tables, strings of lights from pole to pole
    const X0 = 329.4, X1 = 333.6, Z0 = -339.6, Z1 = -335.6, bar = new Paint(), tb = new Paint(); bar.box(0x2b6190, 1.1, 1.0, 0.9); bar.box(0x1f4a70, 1.35, 0.1, 1.15, 0, 1.0, 0); bar.box(GLOW, 0.8, 0.36, 0.92, 0, 0.42, 0); bar.box(WOOD, 1.0, 0.06, 1.16, 0, 0.38, 0);
    small.place('pier_kiosk', X1 - 0.6, Z0 + 0.1, 1.1, 0.9, 1.1, bar, 18, { name: PIER, soft: true });
    tb.box(WOOD, 0.72, 0.03, 0.26, 0, 0.17, 0); for (const s of [-1, 1]) { tb.box(WOOD, 0.72, 0.025, 0.1, 0, 0.1, s * 0.24); tb.box(DARK, 0.03, 0.16, 0.4, s * 0.26, 0, 0); } const table = small.proto(tb); for (let i = 0; i < 9; i++) small.prop(table, X0 + 0.6 + (i % 3) * 1.25, Z0 + 0.95 + Math.floor(i / 3) * 1.2, (i % 2) * 0.12);
    const pt = [[X0, Z0], [X1, Z0 + 0.6], [X1, Z1], [X0, Z1]], str = new Paint(); for (const [x, z] of pt) { const q = new Paint(); q.limb(DARK, [x, 0, z], [x, 1.25, z], 0.03, 0.02, 5); low(q, x, z, 0.2); }
    for (const [i, k] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) for (let n = 0; n <= 9; n++) { const t = n / 9, x = pt[i][0] + (pt[k][0] - pt[i][0]) * t, z = pt[i][1] + (pt[k][1] - pt[i][1]) * t; str.ball(GLOW, 0.035, x - pt[0][0], 1.22 - 0.3 * 4 * t * (1 - t) * 0.8, z - pt[0][1], 1, 1, 1, 4); }
    small.place('pier_lights', pt[0][0], pt[0][1], 0.3, 0.3, 1.25, str, 6, { name: PIER, soft: true });
  }

  // ---- the beds, and each tree where it stands ----
  for (const r of J.gardens) {
    let x = 0, z = 0; for (const p of r) { x += p[0] / r.length; z += p[1] / r.length; }
    const v = z - mid(x); if (x > 180 && v < 10.6 && v > -9.6 && x < 330) continue; // (Pier Park's own are up on its deck)
    const w = Math.max(...r.map((p) => Math.hypot(p[0] - x, p[1] - z)));
    if (x > 180 || w < 2.2) { const bed = new Paint(); bed.add(winter ? 0xb5a273 : 0x4c6b34, slab([r], 0.03, 0.16 + hash(x, z) * 0.1, polygonGeom)); low(bed, x, z, w * 0.7); } else addBatch(polygonGeom(r, 0.047), P.bed);
    if (!lite && !winter) { const beds = new Paint(); for (let i = 0; i < Math.min(9, w * 4); i++) { const t = i * 2.4, d = w * 0.55 * Math.sqrt(hash(i, x)), u = x + Math.cos(t) * d, q = z + Math.sin(t) * d; if (c.pointInPoly(u, q, r)) beds.add([0x5f8a3d, 0xd6577c, 0x5c56b8, 0xeeeade][i % 4], new THREE.SphereGeometry(0.13 + hash(q, i) * 0.09, 4, 2), u, x > 180 || w < 2.2 ? 0.25 : 0.12, q); } if (beds.list.length) low(beds, x, z, w * 0.7); }
  }
  const most = phone ? 60 : ring ? 90 : 400, share = Math.min(1, most / J.trees.length); let trees = 0;
  for (const [x, z, h] of J.trees) { if (share < 1 && hash(x * 1.7, z * 2.3) > share) continue; if (c.clear?.tree && x < 180 && !c.clear.tree(x, z)) continue; if (KIOSKS.some(([u, v]) => Math.abs(x - u) < 2.1 && Math.abs(z - at(u, v)[1]) < 1.3)) continue; const size = Math.max(0.34, Math.min(0.95, h / 13.5)) * TREE, one = x > 239 ? [240.5, -347] : [x, z], t = makeParkTree(...one, size, winter); t.position.set(x, 0, z); t.rotation.y = hash(x, z) * 6.28; scene.add(t); trees++; } // (past there, a tile of its own: all of one kind)
  trod.build(scene, world);
  return { trees };
}
