// What stands round Grant Park and had only a stand-in: the Chicago Cultural Center on Michigan Avenue, the Chicago Yacht Club at
// Monroe Harbor, the Chicago Harbor Lock with its gates and its zinc control house, and the park's own monuments (the Rosenberg
// Fountain, the Spirit of Music's terrace, the 8th Street Fountain, the Metro entrance that Paris gave).
// Plans from the survey (OpenStreetMap), the rest from photographs. Units: .2 u a metre. +X east, -Z north.
//
// Everything that stands goes down: a building (place), a thing that tips over (prop), or small and trodden flat (Trodden).
import * as THREE from 'three';
import { mats as parkMats, slab, Trodden } from './grantPark.js';
import { Paint, quads, stone, makers } from './museumCampus.js';

const LIME = 0xcdc6b6, PALE = 0xdcd6c8, SHADE = 0xa9a294, JOINT = 0xb7b0a0, DARK = 0x1d2226, ROOF = 0x7d7f7a, WHITE = 0xe6e6e1, GREY = 0xb3b0a8, STEEL = 0x9aa1a6;
const TAN = 0xb7946c, TANJ = 0x9c7c59, ZINC = 0x7f868c, ZINC2 = 0x6b7278, CONC = 0xbab2a3, YELLOW = 0xd9b52c, VERD = 0x4f7f63, RED = 0x9c5a4b, REDP = 0x874b3f, GRANITE = 0xa99a8c, WATER = 0x7fa3ab;

/** The survey's blocks that these stand in for. (fill_b225: a block of the kit's own by the Marine Safety Station, where there is none.) */
export const STANDINS = new Set(['gap_141', 'gap_279', 'gap_151', 'gap_186', 'gap_300', 'gap_366', 'fill_b225']);

/** An opening with a round head, w wide and h high in all, facing +z, its foot at y 0. */
function arch(w, h, n) {
  const r = w / 2, s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
  return new THREE.ShapeGeometry(s, n);
}

// ---------------------------------------------------------------- the Chicago Cultural Center
/** One front of it, facing +z at z: W wide. plan: the bays, [{ w, arches, lights }], left to right; door: the middle one is a portal. */
function libraryFront(a, W, z, plan, lite) {
  const H = 6.0, y1 = 1.32, y2 = 3.38, y3 = 5.02; // the plinth floor, the arches, the colonnade; over it the frieze and the cornice
  a.box(PALE, W + 0.1, 0.26, 0.1, 0, 0, z);
  for (let i = 0; i < 4; i++) a.box(JOINT, W, 0.016, 0.02, 0, 0.45 + i * 0.22, z);
  a.box(PALE, W + 0.12, 0.1, 0.12, 0, y1 - 0.08, z); a.box(PALE, W + 0.16, 0.12, 0.16, 0, y2, z); a.box(SHADE, W + 0.04, 0.05, 0.06, 0, y2 - 0.06, z);
  let x = -W / 2;
  for (const b of plan) {
    const x0 = x, xm = x + b.w / 2; x += b.w;
    // the arches, each in its mouldings, a roundel in every spandrel; small windows in the plinth under them
    const aw = b.w / b.arches, w = Math.min(0.94, aw * 0.66), h = y2 - y1 - 0.26;
    for (let i = 0; i < b.arches; i++) {
      const u = x0 + aw * (i + 0.5);
      if (b.door) {
        a.add(DARK, arch(1.5, 2.25, lite ? 6 : 12), u, 0.2, z + 0.03); a.add(PALE, new THREE.TorusGeometry(0.83, 0.09, 5, lite ? 8 : 16, Math.PI), u, 1.7, z + 0.03);
        for (const s of [-1, 1]) a.box(PALE, 0.18, 1.5, 0.16, u + s * 0.83, 0.2, z); a.box(PALE, 1.7, 0.1, 0.14, u, 1.28, z); a.box(0x5b4636, 0.6, 0.98, 0.09, u, 0.2, z); a.box(PALE, 0.2, 0.3, 0.16, u, 2.42, z);
        for (let k = 0; k < 3; k++) a.box(PALE, 2.3, 0.07 * (3 - k), 0.16, u, 0, z + 0.12 + k * 0.15);
        continue;
      }
      a.add(DARK, arch(w, h, lite ? 5 : 10), u, y1 + 0.08, z + 0.012); a.add(PALE, new THREE.TorusGeometry(w / 2 + 0.05, 0.055, 4, lite ? 7 : 12, Math.PI), u, y1 + 0.08 + h - w / 2, z + 0.01);
      for (const s of [-1, 1]) a.box(PALE, 0.1, h - w / 2, 0.07, u + s * (w / 2 + 0.05), y1 + 0.08, z); a.box(0x4d5355, w, 0.035, 0.04, u, y1 + 0.08 + h - w / 2, z); a.box(0x4d5355, 0.03, h - 0.06, 0.035, u, y1 + 0.08, z);
      if (!lite) { a.box(PALE, 0.11, 0.17, 0.12, u, y1 + h + 0.03, z); if (i) a.add(SHADE, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8), x0 + aw * i, y2 - 0.26, z + 0.01, 0, Math.PI / 2); }
      for (const s of lite ? [0] : [-1, 1]) a.box(DARK, 0.17, 0.42, 0.03, u + s * 0.16, 0.6, z);
    }
    // the colonnade over them: tall lights with an Ionic column between each two, a flat pier either end
    const n = b.lights, lw = (b.w - 0.42) / n;
    a.box(DARK, b.w - 0.42, y3 - y2 - 0.26, 0.03, xm, y2 + 0.18, z); a.box(0x4d5355, b.w - 0.42, 0.04, 0.05, xm, y2 + 1.05, z);
    for (let i = 1; i < n; i++) {
      const u = x0 + 0.21 + lw * i; a.box(PALE, 0.2, 0.08, 0.2, u, y2 + 0.12, z + 0.05); a.cyl(PALE, 0.068, 0.08, y3 - y2 - 0.42, lite ? 6 : 9, u, y2 + 0.2, z + 0.06, true);
      a.box(PALE, 0.23, 0.07, 0.17, u, y3 - 0.24, z + 0.05);
    }
    for (const u of [x0 + 0.1, x - 0.1]) a.box(LIME, 0.22, y3 - y2 - 0.06, 0.13, u, y2 + 0.1, z);
  }
  a.box(PALE, W + 0.12, 0.12, 0.14, 0, y3 - 0.1, z); a.box(LIME, W + 0.06, 0.4, 0.1, 0, y3, z); a.box(SHADE, W + 0.02, 0.17, 0.12, 0, y3 + 0.13, z);
  if (!lite) for (let i = 0, k = Math.round(W / 0.24); i < k; i++) { a.box(PALE, 0.1, 0.09, 0.14, -W / 2 + W * (i + 0.5) / k, H - 0.38, z + 0.04); a.box(PALE, 0.09, 0.09, 0.13, -W / 2 + W * (i + 0.5) / k, y3 + 0.17, z); }
  a.box(PALE, W + 0.5, 0.1, 0.5, 0, H - 0.28, z); a.box(LIME, W + 0.6, 0.1, 0.6, 0, H - 0.18, z);
  if (!lite) for (let i = 0, k = Math.round(W / 0.5); i <= k; i++) a.box(PALE, 0.2, 0.16, 0.1, -W / 2 + W * i / k, H + 0.17, z + 0.02);
  a.box(LIME, W + 0.1, 0.2, 0.2, 0, H - 0.08, z - 0.03); a.box(PALE, W + 0.12, 0.06, 0.22, 0, H + 0.12, z - 0.03);
}
/** The library of 1897: 9.4 u from Garland Court to Michigan Avenue (+X), 22.2 along it, about its own middle. */
function library(lite) {
  const a = new Paint(), D = 9.3, W = 22.1, side = (f, ry) => { const b = new Paint(); f(b); a.take(b, ry); };
  a.box(LIME, D, 5.95, W); a.box(ROOF, D - 0.5, 0.06, W - 0.5, 0, 5.95);
  const end = { w: 3.7, arches: 2, lights: 4 }, long = [end];
  for (let i = 0; i < 3; i++) long.push({ w: 4.9, arches: 3, lights: 1 }); long.push(end);
  // (the upper storey's groups are half as long again as an arch is wide: six of them over the nine)
  side((b) => { libraryFront(b, W, D / 2, long, lite); for (let i = 0; i < 3; i++) { const x = -W / 2 + 3.7 + 4.9 * (i + 0.5); b.box(LIME, 0.44, 1.55, 0.14, x, 3.48, D / 2); for (const s of [-1, 1]) for (const k of [0.89, 1.57]) { b.cyl(PALE, 0.068, 0.08, 1.22, lite ? 6 : 9, x + s * k, 3.58, D / 2 + 0.06, true); } } }, Math.PI / 2);
  const short = [{ w: 3.0, arches: 2, lights: 3 }, { w: 3.3, arches: 1, lights: 3, door: true }, { w: 3.0, arches: 2, lights: 3 }];
  side((b) => libraryFront(b, D, W / 2, short, lite), 0); side((b) => libraryFront(b, D, W / 2, short, lite), Math.PI);
  // the back, on Garland Court: plain, with rows of windows
  for (let i = 0; i < 14; i++) for (const y of [0.7, 1.9, 3.7]) a.box(DARK, 0.05, 0.8, 0.6, -D / 2, y, -W / 2 + W * (i + 0.5) / 14);
  a.box(PALE, 0.4, 0.14, W, -D / 2, 5.75, 0);
  // the two great glass domes, Tiffany's to the south, under their copper and glass; a penthouse
  for (const [z, r] of [[5.4, 1.15], [-5.2, 1.2]]) { a.cyl(LIME, r + 0.12, r + 0.12, 0.24, lite ? 12 : 20, 0.4, 6.0, z); a.ball('glass', r, 0.4, 6.2, z, 1, 0.42, 1, lite ? 10 : 18); a.cyl(VERD, 0.16, 0.2, 0.14, 8, 0.4, 6.64, z); if (!lite) for (let i = 0; i < 8; i++) { const c = Math.cos(i * 0.785), s = Math.sin(i * 0.785); a.limb(VERD, [0.4 + c * r, 6.24, z + s * r], [0.4 + c * r * 0.62, 6.6, z + s * r * 0.62], 0.02, 0.02, 3); } }
  a.box(SHADE, 3.2, 0.5, 5, -1.6, 6.0, 0); a.box(ROOF, 3.3, 0.06, 5.1, -1.6, 6.5, 0);
  return a;
}

// ---------------------------------------------------------------- the Chicago Yacht Club, Monroe Station
/** A low roof with deep eaves, hipped: w x d at the eave, h high. */
const hip = (w, d, h, run) => { const x = w / 2, z = d / 2, u = x - run, v = Math.max(0.01, z - run); return quads([[[-x, 0, z], [x, 0, z], [u, h, v], [-u, h, v]], [[x, 0, -z], [-x, 0, -z], [-u, h, -v], [u, h, -v]], [[x, 0, z], [x, 0, -z], [u, h, -v], [u, h, v]], [[-x, 0, -z], [-x, 0, z], [-u, h, v], [-u, h, -v]], [[-u, h, v], [u, h, v], [u, h, -v], [-u, h, -v]], [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]]]); };
/** A run of glass w long facing +z at z, from y, h high, a post every step. */
function glazing(a, w, h, x, y, z, step, frame = WHITE) {
  a.box('glass', w, h, 0.03, x, y, z); const n = Math.max(1, Math.round(w / step));
  for (let i = 0; i <= n; i++) a.box(frame, 0.035, h, 0.06, x - w / 2 + w * i / n, y, z);
  a.box(frame, w, 0.03, 0.06, x, y + h * 0.3, z);
}
function glassRoom(a, w, d, h, x, y, z, step, frame) {
  const b = new Paint(); glazing(b, w, h, 0, y, d / 2, step, frame); const c = new Paint(); glazing(c, w, h, 0, y, d / 2, step, frame); c.take(b, Math.PI);
  const e = new Paint(); glazing(e, d, h, 0, y, w / 2, step, frame); const f = new Paint(); glazing(f, d, h, 0, y, w / 2, step, frame); c.take(e, Math.PI / 2); c.take(f, -Math.PI / 2);
  for (const g of c.list) a.list.push(g.translate(x, 0, z));
  a.box(0x3a3f42, w - 0.08, h, d - 0.08, x, y, z);
}
function yachtClub(place, lite, winter) {
  const NAME = 'Chicago Yacht Club', st = lite ? 0.9 : 0.42, bricks = (a, w, h, d, x, z) => { a.box(TAN, w, h, d, x, 0, z); if (!lite) for (let i = 1; i < 6; i++) a.box(TANJ, w + 0.012, 0.012, d + 0.012, x, h * i / 6, z); };
  { // the club house: tan brick below, a glass storey over it, under a flat white roof with a deep edge
    const a = new Paint(), w = 7.0, d = 4.9;
    bricks(a, w, 0.78, d, 0, 0); a.box(WHITE, w + 0.5, 0.07, d + 0.6, 0, 0.78, 0); glassRoom(a, w - 0.5, d - 0.7, 0.52, 0, 0.85, 0, st);
    a.box(WHITE, w + 0.6, 0.24, d + 0.5, 0, 1.37, 0); a.box(GREY, w + 0.2, 0.03, d + 0.1, 0, 1.61, 0); a.box(WHITE, 0.7, 0.34, 0.8, 0.5, 1.6, -0.6); a.box(WHITE, 1.1, 0.16, 0.5, -1.8, 1.6, 0.7);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) a.box(DARK, 0.62, 0.34, 0.04, (i - 2.5) * 1.1, 0.26, s * d / 2);
    a.box(WHITE, 1.5, 0.07, 1.0, -w / 2 - 0.5, 0.62, 0.4); a.box(DARK, 0.05, 0.56, 0.9, -w / 2, 0, 0.4); for (const s of [-0.4, 0.4]) a.cyl(WHITE, 0.03, 0.03, 0.62, 5, -w / 2 - 1.15, 0, 0.4 + s);
    for (const s of [-1, 1]) { a.box(STEEL, w + 0.4, 0.02, 0.02, 0, 1.05, s * (d / 2 + 0.24)); for (let i = 0; i <= 10; i++) a.box(STEEL, 0.02, 0.22, 0.02, (i / 10 - 0.5) * (w + 0.4), 0.85, s * (d / 2 + 0.24)); } // (its gallery)
    place('chicago_yacht_club', 77.4, -116.4, w, d, 1.75, a, 90, { landmark: 'chicago_yacht_club', name: NAME, tint: 0xc3b294 });
  }
  { // the wing that turns south-east along the wall, and the glass pavilion at its end
    const a = new Paint(), l = 5.6, d = 2.7, A = [78.0, -112.6], B = [80.6, -107.6], ry = Math.atan2(-(B[1] - A[1]), B[0] - A[0]);
    bricks(a, l, 0.74, d, -0.35, 0); a.box(0x6e6f6d, l + 0.2, 0.08, d + 0.24, -0.35, 0.74, 0); a.box(WHITE, l + 0.28, 0.05, d + 0.32, -0.35, 0.72, 0); a.box(GREY, 0.9, 0.18, 0.7, -1.4, 0.82, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.box(i === 1 ? 0x7c3a2c : DARK, i === 1 ? 0.24 : 0.7, i === 1 ? 0.5 : 0.28, 0.04, -2.4 + i * 1.25, i === 1 ? 0 : 0.3, s * d / 2);
    glassRoom(a, 1.5, d + 0.5, 0.78, 3.0, 0.02, 0, st); a.box(WHITE, 1.9, 0.14, d + 0.95, 3.0, 0.8, 0);
    const k = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2;
    place('chicago_yacht_club_wing', x, z, 6.6 * k + d * s, 6.6 * s + d * k, 1.0, a, 55, { landmark: 'chicago_yacht_club', name: NAME, at: [x, z], ry, tint: 0xc3b294 });
  }
  { // the harbour pavilion: a wide white roof over dark glass, on the quay; the low brown-roofed range behind it
    const a = new Paint(); glassRoom(a, 4.3, 1.5, 0.56, 0, 0.06, 0, st, 0x54585a); a.box(CONC, 5.0, 0.06, 2.3); a.add(WHITE, hip(5.5, 2.8, 0.42, 1.0), 0, 0.62, 0); a.box(WHITE, 5.52, 0.05, 2.82, 0, 0.6, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) a.cyl(WHITE, 0.03, 0.03, 0.58, 5, (i - 2) * 1.2, 0.04, s * 1.1);
    place('yacht_club_pavilion', 72.2, -102.05, 5, 2.2, 1.05, a, 30, { landmark: 'chicago_yacht_club', name: NAME, tint: 0xd8d8d2 });
    const b = new Paint(); bricks(b, 1.0, 0.56, 5.0, 0, 0); b.add(0x6b5844, hip(1.4, 5.4, 0.24, 0.5), 0, 0.56, 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(DARK, 0.04, 0.26, 0.5, s * 0.5, 0.2, (i - 1.5) * 1.15);
    place('yacht_club_range', 74.0, -106.6, 1.0, 5.0, 0.8, b, 20, { landmark: 'chicago_yacht_club', name: NAME, tint: 0xb7946c });
  }
  { // the signal mast on the lawn, like a ship's: its yard, its gaff, its flags
    const a = new Paint(); a.cyl(WHITE, 0.03, 0.055, 3.4, 7, 0, 0, 0); a.cyl(WHITE, 0.012, 0.03, 1.0, 5, 0, 3.3, 0); a.limb(WHITE, [-0.8, 2.5, 0], [0.8, 2.5, 0], 0.022, 0.022, 4); a.limb(WHITE, [0, 2.7, 0], [0, 3.25, -0.7], 0.02, 0.014, 4);
    for (const s of [-1, 1]) a.limb(STEEL, [s * 0.8, 2.5, 0], [s * 0.35, 0.05, 0.3], 0.006, 0.006, 3);
    a.box(0x2a3560, 0.015, 0.22, 0.2, 0, 2.9, -0.5); a.box(0xb3262a, 0.015, 0.22, 0.24, 0, 2.9, -0.72); if (!winter) [0xb3262a, 0xe8d24a, 0x2a3560, 0xf0efe9].forEach((c, i) => a.box(c, 0.2, 0.15, 0.012, -0.72 + (i % 2 ? 1.44 : 0), 2.24 - (i >> 1) * 0.2, 0));
    place('yacht_club_mast', 76.2, -109.2, 1.0, 0.5, 4.2, a, 6, { landmark: 'chicago_yacht_club', name: NAME, soft: true });
  }
}

// ---------------------------------------------------------------- the Chicago Harbor Lock
const LOCK = 'Chicago Harbor Lock', TOP = 0.5; // (how high its walls stand)
/** One leaf of a sector gate about its hinge, the hinge at the origin: its walk along +x to the middle of the chamber, its skin
 *  a quarter round from there toward +z (the side the higher water is). */
function leaf(R, lite) {
  const a = new Paint(), n = lite ? 5 : 10, A = 1.15, G = 0x6f8791, y0 = -0.35, y1 = TOP + 0.05, at = (t, r = R) => [Math.cos(t) * r, Math.sin(t) * r], l = [];
  for (let i = 0; i < n; i++) { // the skin, drawn from both sides
    const p = at(A * i / n), q = at(A * (i + 1) / n), Q = [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]]; l.push(Q, [...Q].reverse());
    a.limb(0x9cabb2, [p[0], y1, p[1]], [q[0], y1, q[1]], 0.07, 0.07, 5); a.limb(0x9cabb2, [p[0], 0.22, p[1]], [q[0], 0.22, q[1]], 0.045, 0.045, 4);
  }
  a.add(G, quads(l));
  for (const t of [0, A * 0.5, A]) { const p = at(t); a.limb(0x9cabb2, [0, y1, 0], [p[0], y1, p[1]], 0.06, 0.06, 5); a.limb(0x9cabb2, [0, 0.24, 0], [p[0], 0.24, p[1]], 0.05, 0.05, 4); a.limb(0x9cabb2, [p[0], y0, p[1]], [p[0], y1, p[1]], 0.05, 0.05, 4); }
  const m0 = at(0, R * 0.55), m1 = at(A, R * 0.55), mid = at(A / 2, R); for (const p of [m0, m1]) a.limb(0x9cabb2, [p[0], y1, p[1]], [mid[0], y1, mid[1]], 0.045, 0.045, 4);
  a.cyl(0x55626a, 0.16, 0.16, y1 - y0 + 0.1, 8, 0, y0, 0);
  // the walk over it, its rails, its red lamps
  a.box(0x4f5a60, R, 0.05, 0.34, R / 2, y1 + 0.05, 0.02);
  for (const s of [-1, 1]) { const z = 0.02 + s * 0.17; for (const h of [0.1, 0.2]) a.box(0xc5ccd0, R, 0.014, 0.014, R / 2, y1 + 0.08 + h, z); for (let i = 0; i <= (lite ? 3 : 7); i++) a.box(0xc5ccd0, 0.018, 0.22, 0.018, R * i / (lite ? 3 : 7), y1 + 0.08, z); }
  a.box(0xd03a2a, 0.09, 0.12, 0.09, R - 0.12, y1 + 0.1, 0.28);
  return a;
}
/** The control house of 2010, long and grey as a ship: a point to the west, a round bow to the east, its glass bridge over all. */
function controlHouse(lite) {
  const a = new Paint(), n = lite ? 6 : 12, W = 0.95, X0 = -7.3, X1 = 7.4, ring = (k) => { // (the plan, pushed out by k)
    const r = [[X0 - k * 2, 0.5], [X0 + 1.5, W + k], [X1 - 1.4, W + k]]; for (let i = 1; i < n; i++) { const t = i / n * Math.PI; r.push([X1 - 1.4 + Math.sin(t) * (1.4 + k), Math.cos(t) * (W + k)]); } r.push([X1 - 1.4, -W - k], [X0 + 1.5, -W - k], [X0 - k * 2, -0.55]); return r; };
  const wall = (R, y0, y1, c, from = 0, to = R.length) => { const l = []; for (let i = from; i < to; i++) { const p = R[i], q = R[(i + 1) % R.length]; l.push([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]]); } a.add(c, quads(l)); };
  const cap = (R, y, c) => a.add(c, quads(R.slice(1, -1).map((p, i) => [R[0], p, R[i + 2]].map((v) => [v[0], y, v[1]]))));
  const B = ring(0), E = ring(0.09), m = 2; // (B[m]: where its bow begins to round)
  wall(B, 0, 1.0, ZINC); wall(E, 0.94, 1.1, 0xc9ccca); cap(E, 1.1, 0xc4c2ba); wall(ring(0.012), 0.34, 0.78, DARK, m, m + n); wall(ring(0.02), 0.52, 0.55, ZINC2, m, m + n);
  for (let i = 0; i < 9; i++) { a.box(DARK, 0.55, 0.26, 0.03, -4.6 + i * 1.1, 0.5, W); a.box(DARK, 0.55, 0.26, 0.03, -4.6 + i * 1.1, 0.5, -W); }
  if (!lite) for (let i = 0; i < 26; i++) for (const s of [-1, 1]) a.box(ZINC2, 0.012, 0.92, 0.012, -5.6 + i * 0.44, 0.02, s * W);
  for (const [x, z] of [[-4.2, 0.2], [-3.4, -0.3], [4.0, 0.3], [2.6, -0.2], [5.0, -0.2]]) a.box(0xa3a5a3, 0.32, 0.18, 0.3, x, 1.1, z);
  // the bridge: across the house, its round end out over the chamber, glass all round under a zinc roof that tips up
  const x = 0.4, w = 1.0, z0 = -1.05, z1 = 1.0, U = (k) => { const r = [[x - w - k, z0 - k], [x - w - k, z1 + 0.1]]; for (let i = 1; i < n; i++) { const t = i / n * Math.PI; r.push([x - Math.cos(t) * (w + k), z1 + 0.1 + Math.sin(t) * (0.85 + k)]); } r.push([x + w + k, z1 + 0.1], [x + w + k, z0 - k]); return r; };
  a.box(ZINC2, 1.5, 1.0, 1.5, x, 1.0, -0.15); for (const s of [-1, 1]) a.cyl(ZINC2, 0.06, 0.06, 1.9, 6, x + s * 0.6, 0, z1 + 0.35);
  wall(U(0), 1.9, 2.15, ZINC); wall(U(-0.02), 2.15, 2.72, 'glass'); wall(U(0), 2.72, 2.84, ZINC); { const R = U(0); a.add(ZINC2, quads(R.slice(1, -1).map((p, i) => [R[0], R[i + 2], p].map((v) => [v[0], 1.9, v[1]])))); }
  U(0).forEach((p) => a.box(ZINC2, 0.045, 0.6, 0.045, p[0], 2.14, p[1]));
  { const R = U(0.16), y = (q) => 2.84 + (z1 + 1.1 - q[1]) * 0.07; const l = R.slice(1, -1).map((p, i) => [R[0], p, R[i + 2]].map((v) => [v[0], y(v) + 0.1, v[1]])); R.forEach((p, i) => { const q = R[(i + 1) % R.length]; l.push([[p[0], y(p) - 0.03, p[1]], [q[0], y(q) - 0.03, q[1]], [q[0], y(q) + 0.1, q[1]], [p[0], y(p) + 0.1, p[1]]]); }); l.push(...R.slice(1, -1).map((p, i) => [R[0], R[i + 2], p].map((v) => [v[0], y(v) - 0.03, v[1]]))); a.add(0x8f979d, quads(l)); }
  for (const [u, v, h] of [[x - 0.6, -0.8, 0.9], [x + 0.5, -0.9, 1.3]]) a.cyl(STEEL, 0.01, 0.016, h, 4, u, 2.95, v);
  for (const g of a.list) g.translate(0, TOP, 0);
  return a;
}
function harborLock(c, place) {
  const { lite, ring, addBatch, polygonGeom, M, winter, world, scene } = c, P = parkMats();
  // its two walls, in pale concrete; strips of grass down the south one, plots of it on the north
  const N = [[219.3, -277.35], [255.1, -278.05], [253.6, -280.0], [219.3, -279.35]], S = [[219.2, -272.15], [219.2, -269.3], [253.9, -269.95], [255.4, -272.95]];
  for (const R of [N, S]) addBatch(slab([R], 0, TOP, polygonGeom), M.concrete);
  if (winter ? false : !ring || !lite) {
    const lawn = []; for (let i = 0; i < 17; i++) lawn.push([223.2 + i * 1.75, -270.95 - i * 0.03, 1.15, 1.25]); lawn.push([247.9, -278.95, 1.1, 0.9], [249.4, -278.95, 1.2, 1.1], [251, -278.95, 1.0, 1.0]);
    for (const [x, z, w, d] of lawn) addBatch(polygonGeom([[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]], TOP + 0.012, 1), M.grass);
  }
  const wet = (b) => { b.onWater = true; return b; }; // (over the water on purpose)
  wet(place('harbor_lock_house', 238.7, -278.75, 14.8, 1.9, 3.6, controlHouse(lite || !!ring), 85, { landmark: 'chicago_harbor_lock', name: LOCK, tint: 0x7f868c }));
  // the four leaves, shut: hinged in the walls, meeting in the middle of the chamber, bowed out to the river and to the lake
  const leaves = [[219.6, -277.25, 1, -1], [219.5, -272.25, -1, -1], [255.0, -277.9, 1, 1], [255.2, -273.05, -1, 1]];
  leaves.forEach(([x, z, dz, dx], i) => { // (dz: which way the middle is; dx: which way its skin bows)
    const R = i < 2 ? 2.5 : 2.42, a = new Paint(), l = leaf(R, lite || !!ring), m = new THREE.Matrix4().set(0, 0, dx, 0, 0, 1, 0, 0, dz, 0, 0, 0, 0, 0, 0, 1), turn = m.determinant() < 0;
    for (const g of l.list) { g.applyMatrix4(m); if (turn) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } } a.list.push(g.translate(-dx * 0.9, 0, -dz * R / 2)); }
    wet(place('harbor_lock_gate', x + dx * 0.9, z + dz * R / 2, 2.2, R, 1.0, a, 22, { landmark: 'chicago_harbor_lock_gate', name: LOCK, tint: 0x6f8791 }));
  });
  if (ring) return; // (a title match, half a mile off: the house and the gates alone)
  // the little eight-sided gate houses, white-topped; lamps, bollards, rails, life rings
  for (const [x, z] of [[252.4, -278.95], [220.6, -270.55]]) {
    const a = new Paint(), o = (r0, r1, h, y, col) => a.add(col, new THREE.CylinderGeometry(r0, r1, h, 8), 0, y + h / 2, 0, Math.PI / 8);
    o(0.62, 0.62, 0.95, TOP, ZINC); o(0.63, 0.63, 0.3, TOP + 0.42, DARK); o(0.72, 0.72, 0.08, TOP + 0.95, WHITE); o(0.6, 0.6, 0.02, TOP + 1.03, 0xb9a99a); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; a.box(ZINC, 0.07, 0.34, 0.07, Math.cos(t) * 0.61, TOP + 0.4, Math.sin(t) * 0.61, -t); a.box(STEEL, 0.02, 0.18, 0.02, Math.cos(t) * 0.68, TOP + 1.03, Math.sin(t) * 0.68); }
    a.add(STEEL, new THREE.TorusGeometry(0.68, 0.012, 3, 8), 0, TOP + 1.2, 0, 0, Math.PI / 2); a.cyl(STEEL, 0.012, 0.018, 0.9, 4, 0.2, TOP + 1.0, 0);
    wet(place('harbor_lock_gatehouse', x, z, 1.3, 1.3, 1.6, a, 18, { landmark: 'chicago_harbor_lock', name: LOCK, soft: true, tint: 0x8d959b }));
  }
  const trod = new Trodden(), put = (a, x, z) => { for (const g of a.list) trod.add(stone(), g.translate(x, TOP, z), x, z, 0.3); };
  for (let i = 0; i < 9; i++) for (const [z, s] of [[-277.62 - i * 0.075, 1], [-272.35 - i * 0.09, -1]]) {
    const x = 222 + i * 3.8, a = new Paint(); a.cyl(YELLOW, 0.06, 0.08, 0.16, 6, 0, 0, 0); a.box(STEEL, 0.02, 0.2, 0.02, 1.2, 0, 0); a.box(STEEL, 0.02, 0.2, 0.02, 2.4, 0, 0); a.box(STEEL, 2.6, 0.014, 0.014, 1.8, 0.2, -s * 0.0); a.box(STEEL, 2.6, 0.014, 0.014, 1.8, 0.1, 0);
    if (i % 3 === 1) { a.cyl(STEEL, 0.02, 0.035, 1.7, 5, 0.5, 0, -s * 1.4); a.box(0xf2ecd8, 0.3, 0.05, 0.12, 0.5, 1.7, -s * 1.3); a.add(0xd8572f, new THREE.TorusGeometry(0.08, 0.025, 5, 9), 0.5, 0.3, -s * 1.33); }
    put(a, x, z);
  }
  trod.build(scene, world);
}

// ---------------------------------------------------------------- the park's monuments
/** One of the statues (assets/levels/chicago_statues.json, tools/build_chicago_statues.py), 1 high, its foot at the origin, facing +z. */
function statue(o) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(o.p, (v) => v / 1000), 3)); g.setIndex(o.i); g.computeVertexNormals();
  return g;
}
/** The Rosenberg Fountain: a little round temple of granite, six Doric columns round a basin, a stepped dome for Hebe to stand on. */
function rosenberg(lite, S) {
  const a = new Paint(), n = lite ? 12 : 20; a.cyl(CONC, 1.1, 1.14, 0.08, n, 0, 0, 0); a.cyl(GRANITE, 0.52, 0.56, 0.42, n, 0, 0.08, 0); a.cyl(PALE, 0.56, 0.54, 0.05, n, 0, 0.5, 0);
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * 6.2832, x = Math.sin(t) * 0.42, z = Math.cos(t) * 0.42; a.cyl(GRANITE, 0.068, 0.085, 0.82, lite ? 6 : 10, x, 0.55, z); a.cyl(PALE, 0.1, 0.075, 0.06, lite ? 6 : 10, x, 1.36, z); }
  a.cyl(PALE, 0.22, 0.08, 0.13, 12, 0, 0.72, 0); a.cyl(WATER, 0.19, 0.19, 0.02, 12, 0, 0.84, 0); a.cyl(GRANITE, 0.05, 0.1, 0.2, 8, 0, 0.55, 0);
  a.cyl(GRANITE, 0.55, 0.55, 0.2, n, 0, 1.42, 0); if (!lite) for (let i = 0; i < 18; i++) { const t = i / 18 * 6.2832; a.box(PALE, 0.07, 0.13, 0.03, Math.sin(t) * 0.55, 1.46, Math.cos(t) * 0.55, t); }
  a.cyl(PALE, 0.66, 0.6, 0.07, n, 0, 1.62, 0); [[0.6, 0.55], [0.5, 0.44], [0.38, 0.32], [0.26, 0.22]].forEach(([b, t], i) => a.cyl(GRANITE, t, b, 0.085, n, 0, 1.69 + i * 0.08, 0));
  a.cyl(VERD, 0.13, 0.17, 0.06, 10, 0, 2.02, 0);
  if (S) a.add(VERD, statue(S.hebe), 0, 2.03, 0, -Math.PI / 2, 0, 0, 0.67); // (3.35 m of her, looking out over Michigan Avenue)
  return a;
}
/** The Theodore Thomas memorial, facing +z: three broad steps, the figure's pedestal, the long granite screen behind it, urns. */
function musicTerrace(lite, winter, S) {
  const a = new Paint(), C = 0xb6b2a8, D = 0x8f8b82;
  for (let i = 0; i < 3; i++) a.box(i % 2 ? C : 0xc2beb4, 6.2 - i * 0.44, 0.07, 3.8 - i * 0.44, 0, i * 0.07, 0); a.box(0xc6c1b5, 4.9, 0.02, 2.5, 0, 0.21, 0);
  a.box(C, 4.0, 0.78, 0.2, 0, 0.21, -1.15); a.box(D, 4.12, 0.07, 0.28, 0, 0.99, -1.15); a.box(D, 4.1, 0.1, 0.26, 0, 0.21, -1.15); for (const s of [-1, 1]) a.add(C, new THREE.BoxGeometry(1.0, 0.8, 0.2), s * 2.35, 0.61, -0.86, -s * 0.62);
  if (!lite) for (let i = 0; i < 7; i++) a.box(D, 0.012, 0.76, 0.012, -1.7 + i * 0.57, 0.22, -1.045); a.box(D, 3.8, 0.14, 0.02, 0, 0.36, -0.94); a.box(D, 3.9, 0.09, 0.32, 0, 0.36, -0.94);
  a.box(0x57524a, 0.78, 0.1, 0.78, 0, 0.23, 0.45); a.box(0x6a645a, 0.62, 0.66, 0.62, 0, 0.33, 0.45); a.box(0x57524a, 0.68, 0.05, 0.68, 0, 0.97, 0.45); if (S) a.add(0x5e5145, statue(S.spirit), 0, 1.01, 0.45, 0, 0, 0, 0.98); else a.add(0x4a4038, new THREE.SphereGeometry(0.27, lite ? 8 : 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.02, 0.45, 0, 0, 0, 1, 0.8, 1);
  for (const s of [-1, 1]) { a.cyl(PALE, 0.11, 0.17, 0.12, 8, s * 1.75, 0.23, 0.75); a.cyl(PALE, 0.27, 0.13, 0.26, 10, s * 1.75, 0.35, 0.75); a.cyl(PALE, 0.3, 0.3, 0.04, 10, s * 1.75, 0.61, 0.75); if (!winter) for (let i = 0; i < 6; i++) a.ball(i % 3 ? 0xd9c84a : 0x5c8a3a, 0.1, s * 1.75 + Math.cos(i * 1.05) * 0.15, 0.68, 0.75 + Math.sin(i * 1.05) * 0.15, 1, 0.7, 1, 5); }
  return a;
}
/** Sir Georg Solti, by Elisabeth Frink: the bronze head on its granite block, looking toward +z. (A third over its size: it is a small thing.) */
function solti(S) {
  const a = new Paint(); a.box(CONC, 0.62, 0.05, 0.62); a.box(GRANITE, 0.3, 0.3, 0.3, 0, 0.05, 0); a.box(SHADE, 0.34, 0.03, 0.34, 0, 0.35, 0);
  a.add(0x5f7a72, statue(S.solti), 0, 0.375, 0, 0, 0, 0, 0.26);
  return a;
}
/** The 8th Street Fountain, red granite: a wide pool, a balustered drum in it, a tall bowl over all. */
function eighthStreet(lite, winter) {
  const a = new Paint(), n = lite ? 14 : 26, W = winter ? 0xb9ae9c : WATER;
  a.add(RED, new THREE.LatheGeometry([[1.62, 0], [1.66, 0.14], [1.78, 0.2], [1.9, 0.14], [1.92, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), n)); a.cyl(W, 1.66, 1.66, 0.02, n, 0, 0.09, 0);
  a.cyl(REDP, 0.98, 1.02, 0.2, n, 0, 0, 0); a.cyl(RED, 1.04, 1.04, 0.06, n, 0, 0.2, 0); a.cyl(REDP, 0.68, 0.72, 0.24, n, 0, 0.26, 0); if (!lite) for (let i = 0; i < 22; i++) { const t = i / 22 * 6.2832; a.cyl(RED, 0.04, 0.04, 0.22, 5, Math.sin(t) * 0.76, 0.26, Math.cos(t) * 0.76); }
  a.cyl(RED, 0.84, 0.8, 0.08, n, 0, 0.49, 0); a.cyl(W, 0.74, 0.74, 0.02, n, 0, 0.56, 0); a.cyl(REDP, 0.22, 0.32, 0.5, 8, 0, 0.55, 0); a.cyl(RED, 0.34, 0.24, 0.06, 8, 0, 1.03, 0);
  a.add(RED, new THREE.LatheGeometry([[0.2, 1.06], [0.5, 1.14], [0.68, 1.28], [0.72, 1.36], [0.66, 1.36], [0.6, 1.3], [0.01, 1.3]].map(([x, y]) => new THREE.Vector2(x, y)), n));
  if (!winter) { a.cyl(W, 0.62, 0.62, 0.02, n, 0, 1.31, 0); a.cyl(0xdfe9ea, 0.012, 0.05, 0.62, 6, 0, 1.32, 0); for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10 * 6.2832; a.limb(0xcfdee0, [Math.sin(t) * 0.71, 1.33, Math.cos(t) * 0.71], [Math.sin(t) * 0.78, 0.56, Math.cos(t) * 0.78], 0.012, 0.02, 3); } }
  return a;
}
/** Hector Guimard's Metro entrance at Van Buren Street: green iron on a stone kerb round the stair, two lamps like buds, the sign between. */
function metroEntrance(lite) {
  const a = new Paint(), G = 0x4c7a5c, L = 1.5, W = 0.75; // (the stair goes down toward -z; the lamps stand at +z)
  a.box(0x25211e, W * 2, 0.03, L * 2, 0, 0.03, 0); for (let i = 0; i < 6; i++) a.box(0x6b635a, W * 2 - 0.1, 0.02, 0.18, 0, 0.055 - i * 0.004, L - 0.15 - i * 0.24);
  for (const s of [-1, 1]) a.box(CONC, 0.18, 0.14, L * 2 + 0.18, s * W, 0, 0); a.box(CONC, W * 2 + 0.18, 0.14, 0.18, 0, 0, -L);
  const panel = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), at = (u, y) => [x + u * c, y, z - u * s]; a.add(G, new THREE.TorusGeometry(0.115, 0.018, 4, lite ? 6 : 10), x, 0.33, z, ry); a.box(G, 0.13, 0.12, 0.02, x, 0.27, z, ry); a.limb(G, at(-0.17, 0.14), at(-0.17, 0.52), 0.017, 0.017, 4); a.limb(G, at(-0.17, 0.52), at(0.17, 0.52), 0.02, 0.02, 4); a.limb(G, at(-0.17, 0.2), at(0.17, 0.2), 0.015, 0.015, 4); };
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) panel(s * W, -L + 0.2 + i * 0.37, Math.PI / 2); for (let i = 0; i < 4; i++) panel(-0.55 + i * 0.37, -L, 0);
  for (const s of [-1, 1]) { // the lamps: a stem that sways up and nods over, with a red bud
    const p = [[W, 0.14], [W + 0.02, 0.7], [W - 0.03, 1.25], [W - 0.12, 1.62], [W - 0.3, 1.8], [W - 0.44, 1.76]]; for (let i = 1; i < p.length; i++) a.limb(G, [s * p[i - 1][0], p[i - 1][1], L], [s * p[i][0], p[i][1], L], 0.045 - i * 0.004, 0.04 - i * 0.004, 5);
    a.ball(0xd2452e, 0.075, s * (W - 0.47), 1.7, L, 1, 1.25, 1, 7); a.cyl(CONC, 0.11, 0.13, 0.3, 7, s * W, 0, L);
    a.limb(G, [s * W, 1.0, L], [s * 0.42, 1.36, L], 0.025, 0.02, 4);
  }
  a.box(0x5a8464, 0.92, 0.3, 0.05, 0, 1.26, L); a.box(0xe6cf6a, 0.84, 0.22, 0.07, 0, 1.3, L);
  // (the sign's five letters, in strokes on a grid 2 wide and 2 high, read from either side)
  ['0002 0211 1122 2220', '2202 0200 0121 0020', '0222 1210', '0002 0222 2221 2101 1120', '0012 1220 0121'].forEach((w, i) => { if (lite) return; for (const f of [-1, 1]) for (const k of w.split(' ')) { const at = (p, q) => [f * ((i - 2) * 0.15 - 0.045 + p * 0.045), 1.345 + q * 0.062, L + f * 0.038]; a.limb(0x23382b, at(+k[0], +k[1]), at(+k[2], +k[3]), 0.011, 0.011, 3); } });
  a.box(G, 0.62, 0.74, 0.05, -W - 0.02, 0.5, -0.7, Math.PI / 2); a.box(0xd9e0d0, 0.5, 0.56, 0.06, -W - 0.02, 0.58, -0.7, Math.PI / 2); a.box(0xe6cf6a, 0.56, 0.1, 0.07, -W - 0.02, 1.18, -0.7, Math.PI / 2);
  return a;
}

/** Builds it all. c: what chicago.js hands buildGrantPark; c.whole: the phones' one mesh. */
export function buildParkLandmarks(c) {
  const { lite, winter, ring, clear } = c, plain = lite || !!ring, few = lite && !!ring, S = c.statues; stone();
  const { place } = makers(c, c.whole);
  place('cultural_center', -70.25, -174.25, 9.4, 22.2, 6.4, library(plain), 260, { name: 'Chicago Cultural Center', tint: LIME });
  yachtClub(place, plain, winter);
  harborLock(c, place);
  if (few) return; // (a title match on a phone: half a mile off)
  const free = (x, z, r = 1) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([u, v]) => !clear.fest(x + u, z + v));
  if (free(-50.6, 161.8)) place('rosenberg_fountain', -50.6, 161.8, 1.3, 1.3, S ? 2.7 : 2.1, rosenberg(plain, S), 24, { name: 'Rosenberg Fountain', soft: true, tint: GRANITE });
  if (free(-46, 57, 2)) place('spirit_of_music', -46, 57, 3.8, 6.2, S ? 2 : 1.4, musicTerrace(plain, winter, S), 34, { name: 'Theodore Thomas Memorial', ry: -Math.PI / 2, soft: true, tint: 0xb6b2a8 });
  if (S && free(-47.8, -41.5, 0.4)) place('solti_bust', -47.8, -41.5, 0.6, 0.6, 0.65, solti(S), 8, { name: 'Sir Georg Solti Bust', ry: -Math.PI / 2, soft: true, tint: GRANITE });
  if (free(-43.2, 91, 0.5)) place('eighth_street_fountain', -43.2, 91, 3.8, 3.8, 1.4, eighthStreet(plain, winter), 40, { name: '8th Street Fountain', soft: true, tint: RED });
  if (free(-48.7, -20.9)) place('van_buren_metro_entrance', -48.7, -20.9, 3.2, 1.7, 1.8, metroEntrance(plain), 14, { name: 'Van Buren Street Station', ry: -Math.PI / 2, soft: true, tint: 0x4c7a5c });
}
