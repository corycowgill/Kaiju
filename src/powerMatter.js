// The solid things a kaiju's powers throw up (kaijuPowers.js): basalt columns, ice and amethyst, roots and thorns,
// torn steel, broken street. Each is one geometry, made once, that stands on y = 0 with its foot well below it
// (so no lean ever lifts an edge off the street), about one unit tall and one unit in radius; the instances give it its
// size. A shape carries its form in its vertex colours, face by face, as no light reaches some of the places it stands in.
//
// (They were cones, six-sided pencils, hollow tubes and flat tiles: a cone of rock with a flat red foot in the air, a tile
// of iron as big as a house.)
import * as THREE from 'three';
import { isMobile } from './quality.js';
import { randStable as rs, rubbleGeometry } from './powerVfx.js';

const TAU = Math.PI * 2;
export const FOOT = 0.34; // how deep the standing shapes go on below y 0

/** Faces collected into one geometry (flat shaded unless a normal is given) and, beside it, the same faces as light:
 *  what glows on them (`hot`), black where nothing does. */
function builder() {
  const P = [], N = [], U = [], C = [], HP = [], HC = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const B = {
    tint: [1, 1, 1], // (the colour of the faces that follow)
    lit: [1, 1, 1],  // (and of what glows on them)
    // p: three points, u: three uv pairs, s: a shade or three, h: a glow or three, n: three normals
    tri(p, u, s, h = 0, n = null) {
      a.fromArray(p[0]); b.fromArray(p[1]); c.fromArray(p[2]);
      if (!n) { b.sub(a); c.sub(a); b.cross(c).normalize(); }
      let glow = 0;
      for (let k = 0; k < 3; k++) {
        P.push(...p[k]); U.push(...u[k]);
        if (n) N.push(...n[k]); else N.push(b.x, b.y, b.z);
        const v = s.length ? s[k] : s, g = h.length ? h[k] : h;
        C.push(v * B.tint[0], v * B.tint[1], v * B.tint[2]); glow += g;
      }
      if (glow > 1e-3) for (let k = 0; k < 3; k++) { const g = h.length ? h[k] : h; HP.push(...p[k]); HC.push(g * B.lit[0], g * B.lit[1], g * B.lit[2]); }
    },
    quad(p, u, s, h = 0, n = null) {
      const pick = (v, i) => (v && v.length ? i.map((k) => v[k]) : v);
      for (const i of [[0, 1, 2], [0, 2, 3]]) B.tri(pick(p, i), pick(u, i), pick(s, i), pick(h, i), n && pick(n, i));
    },
    /** Only light (seen between the solid faces). */
    glow(p, g) { for (const i of p.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const k of i) { HP.push(...p[k]); const v = g.length ? g[k] : g; HC.push(v * B.lit[0], v * B.lit[1], v * B.lit[2]); } },
    done() {
      const make = (pos, col, more) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        if (more) { g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); }
        g.userData.keep = g.userData.shared = true;
        return g;
      };
      return { geo: make(P, C, true), hot: HP.length ? make(HP, HC, false) : null };
    },
  };
  return B;
}
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/** Lumps of broken street round a foot of radius r (width units; `flat`: how much shorter a unit is upright). */
function collar(B, seed, n, r, flat, shade = 0.8) {
  for (let i = 0; i < n; i++) {
    const a = (i + rs(seed + i, -0.35, 0.35)) / n * TAU, d = r * rs(seed + i + 40, 0.92, 1.45), s = rs(seed + i + 80, 0.13, 0.34), cx = Math.sin(a) * d, cz = Math.cos(a) * d;
    // (a slab with one end pushed up: a wedge with its low side out)
    const yaw = a + rs(seed + i + 120, -0.7, 0.7), c = Math.cos(yaw), q = Math.sin(yaw), up = s * rs(seed + i + 160, 0.7, 1.7) / flat, lo = -0.06;
    const at = (x, y, z) => [cx + x * c + z * q, y, cz - x * q + z * c], w = s * rs(seed + i + 200, 0.7, 1.2);
    const t = [at(-w, up, -s), at(w * 0.8, up * rs(seed + i, 0.5, 1), -s * 0.9), at(w, up * 0.3, s), at(-w * 0.9, up * 0.24, s * 0.8)], g = t.map((p) => [p[0] * 1.02, lo, p[2] * 1.02]);
    const k = shade * rs(seed + i + 9, 0.7, 1.2), u = [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]];
    B.quad([t[0], t[3], t[2], t[1]], u, k * 1.25);
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; B.quad([g[e], t[e], t[f], g[f]].reverse(), u, k * [0.55, 0.7, 0.85, 0.6][e]); }
  }
}

/** A stand of basalt columns broken up through the street, magma in the gaps between them. */
function columns() {
  const B = builder(), FLAT = 3.1, S = 0.47, hexA = 0.26;
  const spots = [[0, 0, 1]];
  for (let k = 0; k < 6; k++) { const a = hexA + (k + 0.5) / 6 * TAU; spots.push([Math.sin(a) * S * 1.02, Math.cos(a) * S * 1.02, rs(k + 3, 0.5, 0.88)]); }
  for (let k = 0; k < 6; k++) { if (k === 2) continue; const a = hexA + k / 6 * TAU; spots.push([Math.sin(a) * S * 1.78, Math.cos(a) * S * 1.78, rs(k + 13, 0.16, 0.46)]); }
  if (!isMobile) for (let k = 0; k < 3; k++) { const a = hexA + (k * 2 + 0.5) / 6 * TAU; spots.push([Math.sin(a) * S * 2.05, Math.cos(a) * S * 2.05, rs(k + 23, 0.1, 0.24)]); }
  spots.forEach(([x, z, h], i) => {
    const R = S * 0.545 * rs(i + 50, 0.92, 1.04), turn = hexA + rs(i + 60, -0.05, 0.05), out = 0.3 * h;
    // (each stands on its joints: two to four drums, a finger's width out of line with each other)
    const cuts = [-FOOT, ...(h > 0.7 ? [0.2, 0.47, 0.71] : h > 0.36 ? [0.17, 0.33] : [0.09]).map((v) => v * rs(i + 70, 0.86, 1.1)), h];
    const sx = rs(i + 80, -0.09, 0.09), sz = rs(i + 90, -0.09, 0.09);
    for (let s = 0; s + 1 < cuts.length; s++) {
      const y0 = cuts[s], y1 = cuts[s + 1], top = s + 2 === cuts.length, jx = rs(i * 7 + s, -0.028, 0.028), jz = rs(i * 5 + s + 31, -0.028, 0.028), r = R * rs(i * 3 + s + 17, 0.93, 1.03);
      const at = (k, y, rr) => { const a = turn + k / 6 * TAU, lean = 1 + out * Math.max(0, y) / Math.max(0.2, h); return [x * lean + jx + Math.sin(a) * rr, y, z * lean + jz + Math.cos(a) * rr]; };
      const ends = Array.from({ length: 6 }, (_, k) => at(k, y1 + (top ? (Math.sin(turn + k / 6 * TAU) * sx + Math.cos(turn + k / 6 * TAU) * sz) * 0.8 : 0), r * 0.975));
      for (let k = 0; k < 6; k++) {
        const f = (k + 1) % 6, face = rs(i * 11 + k * 5 + s, 0.62, 1.18), lo = face * (0.42 + 0.58 * cl(y0 * 2.4 + 0.25)), hi = face * (0.42 + 0.58 * cl(y1 * 2.4 + 0.25)) * 1.05;
        const u0 = (k * 0.17 + i * 0.31) % 1, warm = (y) => 0.34 * Math.pow(cl(1 - y / 0.2), 2) * rs(i * 13 + k, 0.3, 1);
        B.quad([at(k, y0, r), at(f, y0, r), ends[f], ends[k]], [[u0, y0 * 1.3], [u0 + 0.17, y0 * 1.3], [u0 + 0.17, y1 * 1.3], [u0, y1 * 1.3]], [lo, lo, hi, hi], [warm(y0), warm(y0), warm(y1), warm(y1)]);
        // (the break at the top is pale and fresh; a joint only shows its worn lip)
        const mid = [x * (1 + out) + jx, y1 + (top ? rs(i, -0.02, 0.03) : 0), z * (1 + out) + jz];
        B.tri([ends[k], ends[f], top ? mid : [jx + x * (1 + out * y1 / h), y1, jz + z * (1 + out * y1 / h)]], [[u0, 0], [u0 + 0.12, 0], [u0 + 0.06, 0.1]], top ? 1.3 * rs(i * 17 + k, 0.8, 1.15) : 0.95);
      }
    }
  });
  // the magma they came up on: a core seen only between them, brightest at the street
  const core = (r, y0, y1, g0, g1) => { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, b = (k + 1) / 12 * TAU, p = (t, y, rr) => [Math.sin(t) * rr, y, Math.cos(t) * rr]; B.glow([p(a, y0, r), p(b, y0, r), p(b, y1, r * 1.05), p(a, y1, r * 1.05)], [g0, g0, g1, g1]); } };
  core(S * 0.62, 0, 0.62, 1.5, 0.12); core(S * 1.42, 0, 0.3, 1.3, 0);
  collar(B, 300, isMobile ? 6 : 11, S * 2.35, FLAT, 0.75);
  return B.done();
}

/** A crystal: six faces with ground-off edges that catch the light, to a point that is a little off its middle.
 *  (cx, cz): its foot, (ox, oz): how far its point leans out, r / h: its radius and height. */
function crystal(B, seed, cx, cz, ox, oz, r, h, glow) {
  const n = 12, A = [], rings = [], turn = rs(seed, 0, TAU);
  for (let k = 0; k < 6; k++) { const w = 0.5 * 0.82 * rs(seed + k + 5, 0.86, 1.08); A.push(turn + (k - w) / 6 * TAU, turn + (k + w) / 6 * TAU); }
  const at = (a, y, rr) => { const t = Math.max(-0.4, y / h); return [cx + ox * t + Math.sin(a) * rr, y, cz + oz * t + Math.cos(a) * rr]; };
  const shoulder = (k) => h * (0.74 + rs(seed + (k >> 1) * 3 + 20, -0.1, 0.09));
  for (const [y, k] of [[-FOOT * Math.min(1, h * 1.6), 0.94], [h * 0.3, 1], [null, 0.93]]) rings.push(A.map((a, i) => at(a, y === null ? shoulder(i) : y, r * k)));
  const tip = at(turn + 1, h, r * 0.16), light = (y) => 0.5 + 0.62 * Math.pow(cl(y / h), 0.8), g = (y) => glow * Math.pow(cl(1 - y / (h * 0.55)), 2);
  for (let i = 0; i < n; i++) {
    const f = (i + 1) % n, edge = i % 2 === 1, face = edge ? 1.75 : rs(seed + i * 7 + 60, 0.6, 1.12), u0 = i / n * 1.6 + seed * 0.13;
    for (let s = 0; s < 2; s++) {
      const p = [rings[s][i], rings[s][f], rings[s + 1][f], rings[s + 1][i]];
      B.quad(p, p.map((q, c) => [u0 + (c === 1 || c === 2 ? 1.6 / n : 0), q[1] * 1.5]), p.map((q) => face * light(q[1])), p.map((q) => g(q[1]) * (edge ? 1.4 : 0.8)));
    }
    const p = [rings[2][i], rings[2][f], tip];
    B.tri(p, p.map((q, c) => [u0 + c * 0.06, q[1] * 1.5]), edge ? 1.7 : rs(seed + i * 5 + 90, 0.85, 1.45));
  }
}
/** A clump of them grown up through the street. */
function crystals(seed, slim, glow) {
  const B = builder(), n = isMobile ? 4 : 7;
  crystal(B, seed, 0, 0, rs(seed + 1, -0.12, 0.12), rs(seed + 2, -0.12, 0.12), 0.34 * slim, 1, glow);
  for (let i = 0; i < n; i++) {
    const a = (i + rs(seed + i + 200, -0.3, 0.3)) / n * TAU, h = i % 3 === 0 ? rs(seed + i + 210, 0.5, 0.74) : rs(seed + i + 210, 0.2, 0.46), r = slim * (0.1 + h * 0.2) * rs(seed + i + 220, 0.8, 1.15);
    const d = 0.3 * slim + r * rs(seed + i + 230, 0.7, 1.5), lean = rs(seed + i + 240, 0.45, 1.15) * h;
    crystal(B, seed + i * 37 + 11, Math.sin(a) * d, Math.cos(a) * d, Math.sin(a) * lean, Math.cos(a) * lean, r, h, glow);
  }
  collar(B, seed + 500, isMobile ? 4 : 6, 0.62, 2.7, 0.58);
  return B.done();
}

/** One tapering limb along path(t) -> [x, y, z], r(t) its thickness; ends in a point. */
function limb(B, path, r, segs, sides, shade, glow, vRep = 2.2, ridge = 0.16) {
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(1, 0.13, 0.21).normalize(), rows = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, p = path(t), q = path(Math.min(1, t + 0.01)), o = path(Math.max(0, t - 0.01));
    T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); X.crossVectors(up, T).normalize(); Y.crossVectors(T, X);
    const row = [];
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU, c = Math.cos(a), q2 = Math.sin(a), rr = s === segs ? 0 : r(t) * (1 + ridge * Math.sin(a * 3 + t * 9));
      const n = [X.x * c + Y.x * q2, X.y * c + Y.y * q2, X.z * c + Y.z * q2];
      row.push({ p: [p[0] + n[0] * rr, p[1] + n[1] * rr, p[2] + n[2] * rr], n, u: [k / sides, t * vRep], s: shade(t, p[1]) * (0.84 + 0.3 * Math.abs(Math.sin(a * 1.5 + 0.7))), g: glow(p[1]) });
    }
    rows.push(row);
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < sides; k++) {
    const q = [rows[s][k], rows[s][k + 1], rows[s + 1][k + 1], rows[s + 1][k]];
    B.quad(q.map((v) => v.p), q.map((v) => v.u), q.map((v) => v.s), q.map((v) => v.g), q.map((v) => v.n));
  }
}
/** Three roots wound round each other, heaved up out of the ground and clawing over toward +z, thorns along their back,
 *  with thinner ones looping out of the soil round their foot. (True proportions: scaled alike every way.) */
function root() {
  const B = builder(), segs = isMobile ? 9 : 16, sides = isMobile ? 5 : 7;
  const spine = (t) => { const y = -FOOT + (1.12 + FOOT) * (t < 0.72 ? t : t - Math.pow((t - 0.72) / 0.28, 2) * 0.12), b = Math.pow(cl((t - 0.2) / 0.8), 2.1); return [0.045 * Math.sin(t * 7), y, 0.62 * b - 0.05 * Math.sin(t * 5)]; };
  // (nothing of it glows: its foot was lit green, and at dusk that was a clump of flat green paper on the water)
  const arm = (k, t) => { const c = spine(t * [1, 0.87, 0.7][k]), a = k / 3 * TAU + 0.5 + t * 7.5, d = 0.074 * (1 - t * 0.55) * (1 + 0.45 * Math.exp(-Math.pow((t - 0.3) * 5, 2))) + (k ? 0.09 * k * Math.pow(t, 5) : 0); return [c[0] + Math.sin(a) * d, c[1], c[2] + Math.cos(a) * d]; };
  for (let k = 0; k < 3; k++) {
    // (wound loosely enough to see between them, and each gives out in its own place)
    const w = [0.062, 0.05, 0.042][k];
    limb(B, (t) => arm(k, t), (t) => w * Math.pow(1 - t, 0.62) * (1 + 0.55 * Math.exp(-t * 7)), segs, sides, (t, y) => (0.42 + 0.75 * cl(y * 1.3 + 0.12)) * [1.05, 0.86, 0.95][k], () => 0);
  }
  for (let i = 0; i < (isMobile ? 5 : 12); i++) {
    // (each grows out of the heart of one of the three: set along the line between them, the upper ones hung in the air)
    const k = i % 3, t = 0.26 + i / 12 * 0.56, c = arm(k, t), a = Math.PI + rs(i + 3, -1.7, 1.7), l = 0.17 * (1.15 - t * 0.5) * rs(i + 9, 0.6, 1.25), s = Math.sin(a), q = Math.cos(a);
    limb(B, (u) => [c[0] + s * l * u, c[1] + l * 0.6 * u * u, c[2] + q * l * u], (u) => 0.027 * (1 - u), 3, 4, (u) => 1.0 + 0.8 * u, () => 0, 0.4, 0);
  }
  for (let i = 0; i < (isMobile ? 2 : 5); i++) {
    const a = (i + rs(i + 60, -0.25, 0.25)) / 5 * TAU + 0.4, d = rs(i + 70, 0.2, 0.4), h = rs(i + 80, 0.05, 0.13), s = Math.sin(a), q = Math.cos(a), side = rs(i + 90, -0.1, 0.1);
    limb(B, (t) => [s * (0.05 + d * t) + q * side * Math.sin(t * 3.1), h * 4 * t * (1 - t) - 0.05 - 0.04 * t, q * (0.05 + d * t) - s * side * Math.sin(t * 3.1)], (t) => 0.03 * (1 - 0.72 * t), 8, 5, (t, y) => 0.62 + 2.4 * Math.max(0, y), () => 0, 1.4);
  }
  // (in leaf along its upper half)
  for (let i = 0; i < (isMobile ? 8 : 26); i++) { const k = i % 3, c = arm(k, rs(i + 130, 0.3, 0.95)), a = i * 2.399; leafAt(B, c, [Math.sin(a), rs(i + 140, 0, 0.8), Math.cos(a)], rs(i + 150, 0.11, 0.21), LEAF[i % 3], 1.1, a); }
  return B.done();
}
/** A piece of the street: a plate of asphalt on its bed, broken round. About a unit across. */
function slab() {
  const B = builder(), n = 7, top = [], low = [];
  for (let k = 0; k < n; k++) { const a = (k + rs(k + 4, -0.3, 0.3)) / n * TAU, r = rs(k + 14, 0.34, 0.6); top.push([Math.sin(a) * r, 0.09 + rs(k + 24, -0.02, 0.03), Math.cos(a) * r * 0.8]); low.push([Math.sin(a) * r * 0.86, -0.1 - rs(k + 34, 0, 0.09), Math.cos(a) * r * 0.7]); }
  const uv = (p) => [p[0] * 0.5 + 0.5, p[2] * 0.5 + 0.5];
  for (let k = 0; k < n; k++) {
    const f = (k + 1) % n, m = [0, 0.1, 0], b = [0.03, -0.2, 0.02];
    B.tri([top[k], top[f], m], [uv(top[k]), uv(top[f]), uv(m)], 0.62);
    B.tri([low[f], low[k], b], [uv(low[f]), uv(low[k]), uv(b)], 0.8 * rs(k, 0.7, 1.2));
    B.quad([low[k], low[f], top[f], top[k]], [[k * 0.14, 0], [k * 0.14 + 0.14, 0], [k * 0.14 + 0.14, 0.16], [k * 0.14, 0.16]], [0.9, 0.9, 1.35, 1.35].map((v) => v * rs(k + 7, 0.75, 1.15)));
  }
  return B.done();
}

// ---- torn steel --------------------------------------------------------------------------------
// (their colour is in the faces: grey steel, some of it rusted, some with the paint still on. The iron tile is black with
//  glowing seams: a sheet of it was a slab of lava)
const STEEL = [0.3, 0.315, 0.33], RUST = [0.34, 0.17, 0.095], PAINT = [0.42, 0.4, 0.34];
const steel = (i) => { const r = rs(i, 0, 1); return r < 0.3 ? RUST : r < 0.42 ? PAINT : STEEL; };
const bend = (p, k, w) => { const y = p[1], a = y * w, c = Math.cos(a), s = Math.sin(a), x = p[0] * c + p[2] * s, z = p[2] * c - p[0] * s; return [x + k * y * y, y, z]; };
/** A girder: an H of three plates, bent and twisted, its ends torn. One unit long, along y. */
function girder() {
  const B = builder(), N = isMobile ? 3 : 6, f = 0.09, d = 0.12, t = 0.012;
  const box = (x0, x1, z0, z1, shade) => {
    B.tint = STEEL;
    const at = (i, k) => { const y = -0.5 + i / N, tear = i === 0 || i === N ? rs(i * 7 + k + Math.round(x0 * 90), -0.035, 0.035) : 0; return bend([[x0, x1, x1, x0][k], y + tear, [z0, z0, z1, z1][k]], 0.34, 0.8); };
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const q = (k + 1) % 4, w = (k % 2 ? 0.7 : 1.05) * shade * rs(i * 5 + k, 0.8, 1.2); B.tint = rs(i * 5 + k * 11 + Math.round((x0 + z0) * 40) + 60, 0, 1) < 0.3 ? RUST : STEEL; B.quad([at(i, q), at(i, k), at(i + 1, k), at(i + 1, q)], [[0.1, i * 0.12], [0.16, i * 0.12], [0.16, i * 0.12 + 0.12], [0.1, i * 0.12 + 0.12]], w); }
    for (const i of [0, N]) { const p = [0, 1, 2, 3].map((k) => at(i, k)); B.quad(i ? p.reverse() : p, [[0, 0], [0.04, 0], [0.04, 0.04], [0, 0.04]], 1.4); }
  };
  box(-f, f, -d - t, -d + t, 1); box(-f, f, d - t, d + t, 0.9); box(-t, t, -d, d, 0.7);
  return B.done();
}
/** A wad of wreckage: crushed plate with bars and a pipe sticking out of it. */
function wad() {
  const B = builder(), g = rubbleGeometry(0.42, 11, 1), p = g.attributes.position;
  const v = (i) => [p.getX(i) * 1.1, p.getY(i) * 0.95, p.getZ(i)];
  for (let i = 0; i + 2 < p.count; i += 3) { const q = [v(i), v(i + 1), v(i + 2)]; B.tint = steel(i); B.tri(q, q.map((c) => [c[0] * 0.4 + 0.5, c[1] * 0.4 + 0.5]), rs(i, 0.4, 1.25)); }
  g.dispose();
  for (let i = 0; i < (isMobile ? 3 : 6); i++) {
    const a = i * 2.4, y = rs(i + 5, -0.7, 0.7), d = new THREE.Vector3(Math.sin(a), y, Math.cos(a)).normalize(), l = rs(i + 15, 0.55, 0.92), r = i === 1 ? 0.055 : 0.022, k = rs(i + 25, -0.16, 0.16);
    B.tint = i % 2 ? RUST : STEEL;
    limb(B, (t) => [d.x * l * t + k * t * t, d.y * l * t, d.z * l * t - k * t * t], () => r, 5, 5, () => 1.05, () => 0, 0.3, 0);
  }
  return B.done();
}

// ---- frost and prism light (Rimehorn, Vesperax) -------------------------------------------------
// (hard-edged things a card cannot be: a card is soft all round. Their light is in `hot`, each facet its own)
/** One blade of frost on a sheet, from (ax, ay) to (bx, by), w half its width: a ridge down its middle, four facets. M puts
 *  (x, y, height) in space; `flip` where M mirrors it; `both`: the sheet has two sides. */
function rib(B, M, flip, both, ax, ay, bx, by, w, s, g) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, mx = ax + dx * 0.3, my = ay + dy * 0.3;
  for (const h of both ? [1, -1] : [1]) {
    const A = [M(ax, ay, h * w * 0.5), g], T = [M(bx, by, 0), g * 0.75], L = [M(mx + nx, my + ny, 0), 0], R = [M(mx - nx, my - ny, 0), 0], K = [M(mx, my, h * w * 0.85), g];
    [[A, K, L], [K, T, L], [A, R, K], [R, T, K]].forEach((f, i) => {
      if ((h < 0) !== !!flip) f = [f[0], f[2], f[1]];
      B.tri(f.map((v) => v[0]), [[ax, ay], [bx, by], [mx, my]], s * [1.25, 1.1, 0.62, 0.72][i], f.map((v) => v[1] * [1, 0.9, 0.45, 0.5][i]));
    });
  }
}
/** A flake of frost, flat in x and y, a unit in radius: six feathered arms on a plate. */
function flake() {
  const B = builder(), M = (x, y, h) => [x, y, h], n = isMobile ? 3 : 5;
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU, put = (r, off) => [Math.sin(a) * r + Math.cos(a) * off, Math.cos(a) * r - Math.sin(a) * off], one = (r0, o0, r1, o1, w, s, g) => rib(B, M, false, true, ...put(r0, o0), ...put(r1, o1), w, s, g);
    one(0.08, 0, 1, 0, 0.05, 1.15, 0.9);
    for (let j = 0; j < n; j++) {
      const r = 0.26 + 0.62 * (j + 0.4) / n, l = (0.36 - 0.24 * j / n) * [1, 0.72, 1.12, 0.8, 1][j];
      for (const s of [-1, 1]) {
        one(r, 0, r + l * 0.5, s * l * 0.866, 0.034, 1, 0.7);
        if (!isMobile && j < 3) one(r + l * 0.27, s * l * 0.47, r + l * 0.62, s * l * 0.47, 0.02, 1.05, 0.6);
      }
    }
    const b = a + TAU / 6, c = [Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0], d = [Math.sin(b) * 0.12, Math.cos(b) * 0.12, 0];
    for (const h of [1, -1]) B.tri(h > 0 ? [[0, 0, 0.03], d, c] : [[0, 0, -0.03], c, d], [[0.5, 0.5], [0.7, 0.5], [0.6, 0.7]], 0.45 + 0.6 * (k % 2), [0.9, 0.2, 0.2]);
  }
  return B.done();
}
/** A feather of frost on the ground, from the origin along +z, one unit long: a spine with barbs to both sides, and theirs. */
function frond() {
  const B = builder(), M = (x, y, h) => [x, h, y], n = isMobile ? 5 : 9;
  rib(B, M, true, false, 0, 0, 0, 1, 0.032, 1.15, 0.5);
  for (let j = 0; j < n; j++) for (const s of [-1, 1]) {
    const y = 0.05 + 0.8 * (j + (s > 0 ? 0.5 : 0.1)) / n, l = 0.42 * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * y)), 0.8) * rs(j * 2 + (s > 0 ? 1 : 0) + 7, 0.62, 1.15), c = rs(j + 31, 0.72, 0.9), dx = s * Math.sin(c) * l, dy = Math.cos(c) * l;
    rib(B, M, true, false, 0, y, dx, y + dy, 0.024, rs(j + 11, 0.85, 1.15), 0.35);
    if (!isMobile) for (const q of [0.34, 0.62]) { rib(B, M, true, false, dx * q, y + dy * q, dx * q + s * 0.02 * l, y + dy * q + l * 0.4 * (1.1 - q), 0.015, 1, 0.25); rib(B, M, true, false, dx * q, y + dy * q, dx * q + s * l * 0.4 * (1.1 - q), y + dy * q + 0.03 * l, 0.015, 0.95, 0.25); }
  }
  return B.done();
}
/** A splinter with n ground faces, along z from z0 to z0 + 1, fattest at `belly` of its length. hues: the colour of the light
 *  each face throws (null: all the same). */
function splinter(seed, n, z0, belly, wx, wy, hues = null) {
  const B = builder(), r = Array.from({ length: n }, (_, k) => { const a = (k + rs(seed + k, -0.28, 0.28)) / n * TAU; return [Math.cos(a) * wx * rs(seed + k + 9, 0.7, 1), Math.sin(a) * wy * rs(seed + k + 19, 0.7, 1), z0 + belly + rs(seed + k + 29, -0.1, 0.1)]; });
  const lo = [0, 0, z0], hi = [wx * 0.2, 0, z0 + 1];
  for (let k = 0; k < n; k++) {
    const f = (k + 1) % n, s = [0.7, 1.7, 0.95, 1.3, 0.55, 1.15][k % 6], g = [0.75, 0.15, 1.15, 0.3, 0.6, 0.2][k % 6], u = [[k / n, 0], [k / n + 0.1, 0], [k / n + 0.05, 0.4]];
    if (hues) { const c = hues[k % hues.length]; B.lit = c; B.tint = c.map((v) => 0.06 + 0.6 * v * v); }
    B.tri([lo, r[f], r[k]], u, s * 0.85, [hues ? 1.5 : 0, g, g]); B.tri([hi, r[k], r[f]], u, s, [g * 0.35, g, g]);
  }
  return B.done();
}
const SPECTRUM = [[0.34, 0.9, 1], [0.62, 0.36, 1], [0.8, 0.3, 1], [1, 0.36, 0.8], [1, 0.78, 0.34]]; // (cyan, violet, purple, pink, gold)
const spectrum = (t) => { t = cl(t) * 4; const i = Math.min(3, Math.floor(t)), f = t - i; return SPECTRUM[i].map((v, k) => v + (SPECTRUM[i + 1][k] - v) * f); };
/** A cut in the air: a crescent flat in x and z, a unit in radius, that bows toward +z. Its outer edge is ground sharp and
 *  white, its inner one is torn into teeth, and past its ends the light falls apart into the colours it was made of. */
function blade() {
  const B = builder(), N = isMobile ? 14 : 28, SPAN = 2.35, at = (t, r, y = 0) => { const a = (t - 0.5) * SPAN; return [Math.sin(a) * r, y, Math.cos(a) * r - 0.68]; };
  const wide = (t) => 0.36 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 1.35))), 0.85);
  // (its teeth are raked, all the one way, two to five steps long and none like the next: even ones made a comb of it)
  const tooth = []; for (let j = 0, k = 0; j <= N; k++) { const n = 2 + Math.floor(rs(k + 71, 0, 3.99)), deep = rs(k + 81, 0.95, 1.6), low = rs(k + 91, 0.4, 0.62); for (let i = 0; i < n && j <= N; i++, j++) tooth.push(j === 0 || j === N ? 1 : low + (deep - low) * Math.pow(i / (n - 1), 1.5)); }
  for (let j = 0; j < N; j++) {
    const t0 = j / N, t1 = (j + 1) / N, w0 = wide(t0), w1 = wide(t1), c = spectrum((t0 + t1) / 2), u = [[t0, 0], [t1, 0], [t1, 0.2], [t0, 0.2]];
    for (const h of [1, -1]) {
      const y0 = h * w0 * 0.1, y1 = h * w1 * 0.1, side = (p, g) => (h > 0 ? [p, g] : [[p[1], p[0], p[3], p[2]], [g[1], g[0], g[3], g[2]]]);
      B.tint = c.map((v) => 0.12 + 0.75 * v); B.lit = c.map((v) => 0.12 + 0.88 * v);
      const [p, g] = side([at(t0, 1), at(t1, 1), at(t1, 1 - w1 * 0.13, y1), at(t0, 1 - w0 * 0.13, y0)], [1.9, 1.9, 0.16, 0.16]);
      B.quad(p, u, 1, g); // (only its very edge is white: seen from behind, the whole of it was a tusk)
      B.tint = c.map((v) => 0.04 + 0.5 * v * v); B.lit = c.map((v) => v * v);
      const [q, k] = side([at(t0, 1 - w0 * 0.13, y0), at(t1, 1 - w1 * 0.13, y1), at(t1, 1 - w1 * tooth[j + 1]), at(t0, 1 - w0 * tooth[j])], [0.7, 0.7, 0.04, 0.04]);
      B.quad(q, u, [1.15, 0.7, 0.9][j % 3], k);
    }
  }
  // (three thin lines of one colour each at either end, drifting apart as they go)
  for (let e = 0; e < 2; e++) for (let c = 0; c < 3; c++) {
    B.lit = SPECTRUM[e ? 4 - c : c]; const n = isMobile ? 4 : 8, q = (k) => { const u = k / n, t = e ? 0.74 + 0.36 * u : 0.26 - 0.36 * u; return { t, r: 1.015 + (c - 0.4) * 0.085 * u * (0.4 + u), w: 0.022 * Math.sin(Math.PI * Math.pow(u, 0.6)) }; }; // (each grows out of the rim from nothing: begun at its full width it made a step there)
    for (let k = 0; k < n; k++) { const a = q(k), b = q(k + 1), p = [at(a.t, a.r + a.w), at(b.t, b.r + b.w), at(b.t, b.r - b.w), at(a.t, a.r - a.w)]; B.glow(p, 1.1); B.glow([p[3], p[2], p[1], p[0]], 1.1); }
  }
  return B.done();
}

// ---- Thornwake and Ferrumaw: what they throw and drag ------------------------------------------------
const LEAF = [[0.6, 2.3, 0.12], [1.15, 2.8, 0.14], [0.34, 1.4, 0.12], [2.5, 1.9, 0.14]]; // (over the bark tile, which is dark brown: hence past 1)
/** One leaf, folded along its rib and drooping: from p along d (unit), l long, seen from both sides. k: the strength of its colour. */
function leafAt(B, p, d, l, tint, k = 1, roll = 0) {
  const D = new THREE.Vector3(...d).normalize(), S = new THREE.Vector3(0.13, 1, 0.21).cross(D).normalize(), N = new THREE.Vector3().crossVectors(D, S);
  if (roll) { S.applyAxisAngle(D, roll); N.applyAxisAngle(D, roll); }
  const at = (u, v, h) => [p[0] + (D.x * u + S.x * v + N.x * h) * l, p[1] + (D.y * u + S.y * v + N.y * h - 0.16 * u * u) * l, p[2] + (D.z * u + S.z * v + N.z * h) * l];
  const rib = [at(0, 0, 0), at(0.5, 0, -0.05), at(1, 0, -0.1)], u = [[0.3, 0.3], [0.33, 0.3], [0.33, 0.36]], keep = B.tint;
  B.tint = tint;
  for (const s of [-1, 1]) {
    const a = at(0.22, s * 0.21, 0.07), b = at(0.62, s * 0.2, 0.04), q = k * (s > 0 ? 1.12 : 0.8);
    for (const [f, h] of [[[rib[0], a, rib[1]], [0.6, 1.1, 0.85]], [[rib[1], a, b], [0.85, 1.1, 1.15]], [[rib[1], b, rib[2]], [0.85, 1.15, 1.35]]]) {
      B.tri(f, u, h.map((v) => v * q)); B.tri([f[0], f[2], f[1]], u, [h[0], h[2], h[1]].map((v) => v * q * 0.72));
    }
  }
  B.tint = keep;
}
/** A thorn in flight (along +y, about one long): a hooked shaft with a pale point and barbs, leaves still at its foot, sap alight in two grooves. */
function dart() {
  const B = builder(), bow = (t) => [0.05 * Math.sin(t * 3), t, 0.03 * Math.sin(t * 5)], r = (t) => 0.066 * Math.pow(1 - t, 0.72) * (1 + 0.55 * Math.exp(-t * 9)) * (1 + 0.14 * Math.sin(t * 26) * (1 - t));
  B.tint = [1.25, 1.12, 0.95];
  limb(B, bow, r, isMobile ? 6 : 11, isMobile ? 5 : 7, (t) => 0.55 + 2.9 * Math.pow(t, 1.6), () => 0, 1.5, 0.2);
  for (let i = 0; i < (isMobile ? 3 : 6); i++) {
    const t = 0.1 + i * 0.105, a = i * 2.3, c = bow(t), s = Math.sin(a), q = Math.cos(a), l = 0.17 * (1 - t * 0.55);
    limb(B, (u) => [c[0] + s * l * (0.25 + 0.75 * u), c[1] + 0.05 * u - l * 0.95 * u * u, c[2] + q * l * (0.25 + 0.75 * u)], (u) => 0.026 * (1 - u), 3, 4, (u) => 1 + 1.9 * u, () => 0, 0.4, 0);
  }
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.5; leafAt(B, [Math.sin(a) * 0.05, 0.05, Math.cos(a) * 0.05], [Math.sin(a) * 0.75, -0.9, Math.cos(a) * 0.75], 0.26, LEAF[i % 2], 1, i); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) {
    const e = (j) => { const t = 0.04 + j * 0.088, a = k * Math.PI + t * 4.2, c = bow(t), R = r(t) * 1.17; return [0.2, -0.2].map((w) => [c[0] + Math.sin(a + w) * R, c[1], c[2] + Math.cos(a + w) * R]); }, [a, b] = e(i), [d, f] = e(i + 1);
    B.glow([a, b, f, d], [1.1 - i * 0.09, 1.1 - i * 0.09, 1.02 - i * 0.09, 1.02 - i * 0.09]);
  }
  return B.done();
}
/** Three loose leaves, a unit or so apart, each its own green: one instance is a small flurry. */
function leaves() {
  const B = builder();
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + 0.4, d = i ? 0.95 : 0.15; leafAt(B, [Math.sin(a) * d, rs(i + 4, -0.5, 0.5), Math.cos(a) * d], [Math.sin(a * 3), rs(i + 9, -0.3, 0.5), Math.cos(a * 3)], [0.95, 0.72, 0.6][i], LEAF[[1, 0, 3][i]], 1, i); }
  return B.done();
}
/** A sliver of split wood, one long: raw and pale where it broke, bark down one side. */
function splitwood() {
  const B = builder(), n = 5, ring = (y, k, j) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + j * 0.12; return [Math.sin(a) * 0.075 * k * rs(i + 3, 0.6, 1.5), y + rs(i * 3 + j * 7, -0.09, 0.09), Math.cos(a) * 0.045 * k * rs(i + 8, 0.6, 1.4)]; });
  const R = [ring(-0.4, 0.6, 0), ring(-0.12, 1, 1), ring(0.2, 0.9, 2), ring(0.38, 0.5, 3)], ends = [[0.02, -0.56, 0], [-0.02, 0.6, 0.01]];
  for (let i = 0; i < n; i++) {
    const f = (i + 1) % n, bark = i < 2, u = [[i * 0.05, 0], [i * 0.05 + 0.05, 0], [i * 0.05 + 0.05, 0.1], [i * 0.05, 0.1]];
    B.tint = bark ? [0.9, 0.85, 0.8] : [3.3, 3.5, 2.9];
    for (let s = 0; s < 3; s++) B.quad([R[s][i], R[s][f], R[s + 1][f], R[s + 1][i]], u, (bark ? 0.8 : 1) * rs(i * 5 + s, 0.65, 1.15));
    B.tint = [4.2, 4.6, 3.9]; B.tri([R[0][f], R[0][i], ends[0]], u.slice(0, 3), rs(i, 0.8, 1.2)); B.tri([R[3][i], R[3][f], ends[1]], u.slice(0, 3), rs(i + 6, 0.8, 1.2));
  }
  return B.done();
}
/** A root as long as a street is wide, running out along +z: it dives and surfaces like a snake, a second one wound over it, thorns on
 *  its back and leaves on its humps, in the furrow it broke. Nine units long and three high
 *  (true proportions: scaled alike every way). */
function runner() {
  const B = builder(), L = 9, main = (t) => [0.75 * Math.sin(t * 5.2) * (0.3 + t * 0.7), -0.62 + 1.75 * Math.pow(Math.abs(Math.sin(t * Math.PI * 2.5 + 0.25)), 1.3) * (1 - 0.42 * t), t * L];
  const thick = (t) => 0.46 * Math.pow(1 - t * 0.94, 0.7), wound = (t) => { const c = main(t), a = t * 15 + 1, d = thick(t) * 1.15; return [c[0] + Math.sin(a) * d, c[1] + Math.cos(a) * d, c[2] + 0.1]; };
  const segs = isMobile ? 16 : 34, sides = isMobile ? 5 : 7;
  limb(B, main, thick, segs, sides, (t, y) => 0.4 + 0.42 * cl(y + 0.7), () => 0, 9, 0.14);
  limb(B, wound, (t) => 0.17 * (1 - t * 0.8), segs, 5, (t, y) => 0.5 + 0.5 * cl(y + 0.5), () => 0, 9, 0.1);
  for (let i = 0; i < (isMobile ? 6 : 15); i++) {
    const t = 0.03 + i / 15 * 0.86, c = main(t); if (c[1] < -0.15) continue;
    const a = rs(i + 3, -1.1, 1.1), l = rs(i + 9, 0.45, 0.85) * (1 - t * 0.45), k = thick(t) * 0.7, s = Math.sin(a), q = Math.cos(a);
    limb(B, (u) => [c[0] + s * (k + l * u * 0.8), c[1] + q * (k + l * u), c[2] - 0.45 * l * u * u], (u) => 0.095 * (1 - u), 3, 4, (u) => 0.9 + 1.7 * u, () => 0, 0.4, 0);
  }
  for (let i = 0; i < (isMobile ? 5 : 14); i++) {
    const t = 0.06 + rs(i + 20, 0, 0.85), c = main(t); if (c[1] < 0) continue;
    const a = rs(i + 31, -1.4, 1.4); leafAt(B, [c[0] + Math.sin(a) * thick(t), c[1] + Math.cos(a) * thick(t), c[2]], [Math.sin(a) * 1.2, 0.55, rs(i + 41, -0.8, 0.8)], rs(i + 51, 0.8, 1.35), LEAF[i % 3], 1, rs(i + 61, -0.6, 0.6));
  }
  // (the furrow it came up in: broken soil thrown up in a ridge down both sides, sap alight in the bottom of it)
  const M = isMobile ? 12 : 26, uv = (p) => p.map((q) => [0.3 + q[0] * 0.03, 0.2 + q[2] * 0.02 + q[1] * 0.03]);
  for (const side of [1, -1]) for (let i = 0; i < M; i++) {
    const row = (k, e) => { const t = k / M, c = main(t), w = thick(t), q = 1 - t * 0.55, n = k * 3 + (e && k % 4 === 0 ? 1 : 0) + (side > 0 ? 0 : 90), z = c[2] + rs(n + 200, -0.13, 0.13), out = w + rs(n + 210, 0.3, 0.55) * q; return [[c[0] + side * w * 0.4, 0.02, c[2]], [c[0] + side * (w + 0.16 * q), 0.03, z], [c[0] + side * out, rs(n + 220, 0.12, 0.66) * q, z], [c[0] + side * (out + rs(n + 230, 0.4, 1.2) * q), -0.12, z + rs(n + 240, -0.1, 0.1)]]; };
    const a = row(i, 0), b = row(i + 1, 1), end = 1 - i / M, f = (q) => (side > 0 ? q : q.slice().reverse()), g = (q) => (side > 0 ? q : q.slice().reverse()), k = rs(i + side * 7 + 250, 0.82, 1.14);
    B.glow(f([a[0], b[0], b[1], a[1]]), g([1.1 * end, 1.1 * end, 0, 0]));
    B.tint = [1.05, 0.95, 0.85]; B.quad(f([a[1], b[1], b[2], a[2]]), uv(f([a[1], b[1], b[2], a[2]])), g([0.5, 0.5, 1, 1].map((v) => v * k)), g([0.55 * end, 0.55 * end, 0, 0]));
    B.tint = [1.3, 1.24, 1.12]; B.quad(f([a[2], b[2], b[3], a[3]]), uv(f([a[2], b[2], b[3], a[3]])), g([1.25, 1.25, 0.8, 0.8].map((v) => v * k)));
    B.tint = [0.8, 0.7, 0.6]; B.tri(f([a[1], a[2], a[3]]), uv([a[1], a[2], a[3]]), k); B.tri(f([a[1], a[3], a[2]]), uv([a[1], a[3], a[2]]), k); // (the broken ends)
  }
  return B.done();
}
/** A lump of ground torn out of it: flat on top, as it was trodden or paved, ragged soil under. About a unit across. */
function clod() {
  const B = builder(), n = isMobile ? 6 : 9, uv = (...p) => p.map((q) => [0.3 + q[0] * 0.05, 0.3 + q[2] * 0.05 + q[1] * 0.04]), ring = (r, y, j) => Array.from({ length: n }, (_, i) => { const a = (i + rs(i + 4, -0.3, 0.3)) / n * TAU, q = r * rs(i + 14, 0.36, 0.6) * (j ? rs(i + j * 9, 0.75, 1.12) : 1); return [Math.sin(a) * q, y + rs(i + 24 + j * 11, -0.04, 0.05) * (j ? 1.6 : 0.5), Math.cos(a) * q * 0.84]; });
  const R = [ring(1, 0.12, 0), ring(1.04, -0.02, 1), ring(0.74, -0.26, 2)], low = [0.05, -0.48, -0.04], top = [0, 0.13, 0];
  for (let i = 0; i < n; i++) {
    const f = (i + 1) % n;
    B.tint = [1.5, 1.7, 1.85]; B.tri([R[0][i], R[0][f], top], uv(R[0][i], R[0][f], top), 1, 0, [[0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    for (let k = 0; k < 2; k++) { B.tint = k ? [1.1, 0.95, 0.8] : [1.5, 1.45, 1.4]; B.quad([R[k + 1][i], R[k + 1][f], R[k][f], R[k][i]], uv(R[k + 1][i], R[k + 1][f], R[k][f], R[k][i]), rs(i * 3 + k + 54, 0.7, 1.25)); }
    B.tint = [0.95, 0.8, 0.65]; B.tri([R[2][f], R[2][i], low], uv(R[2][f], R[2][i], low), rs(i + 64, 0.6, 1.1));
  }
  return B.done();
}
/** Vines thrown out every way from where a thorn went in, a unit out: they arch, come down and curl, with thorns and young leaves. */
function bramble() {
  const B = builder(), n = isMobile ? 5 : 9;
  for (let k = 0; k < n; k++) {
    const a = (k + rs(k + 5, -0.3, 0.3)) / n * TAU, far = rs(k + 15, 0.62, 1.05), h = rs(k + 25, 0.22, 0.6), s = Math.sin(a), q = Math.cos(a), side = rs(k + 35, -0.4, 0.4);
    const path = (t) => { const c = Math.max(0, t - 0.78) / 0.22, w = side * Math.sin(t * 4.5) * t * 0.6, d = far * (Math.sin(t * 1.75) - 0.16 * c * c); return [s * d + q * w, h * 4 * t * (1 - t) * (1 - 0.3 * t) + 0.02 + 0.16 * c * c, q * d - s * w]; };
    limb(B, path, (t) => 0.045 * Math.pow(1 - t * 0.93, 0.8), isMobile ? 8 : 14, 5, (t) => 0.6 + 0.8 * t, () => 0, 2.5, 0.12);
    for (let i = 0; i < (isMobile ? 2 : 5); i++) { const t = 0.16 + i * 0.16, c = path(t), b = i * 2.4 + k, l = 0.1 * rs(i + k * 5, 0.7, 1.2); limb(B, (u) => [c[0] + Math.sin(b) * l * u, c[1] + l * (0.7 + 0.3 * u) * u, c[2] + Math.cos(b) * l * u], (u) => 0.018 * (1 - u), 2, 4, (u) => 1.1 + 1.6 * u, () => 0, 0.3, 0); }
    for (let i = 0; i < (isMobile ? 2 : 5); i++) { const t = 0.3 + i * 0.15, c = path(t), b = i * 2.1 + k * 1.3; leafAt(B, c, [Math.sin(b), 0.75, Math.cos(b)], rs(i + k * 3 + 50, 0.13, 0.22), LEAF[(i + k) % 3], 1.05, b); }
  }
  return B.done();
}

/** A plate torn out of a hull or a roof: dished and folded over, a row of rivets, its torn edge still glowing. About a unit across. */
function plate() {
  const B = builder(), n = isMobile ? 9 : 15, warp = (x, y, off) => { const f = Math.max(0, x * 0.8 + y * 0.55 - 0.16), g = Math.max(0, -x * 0.5 + y * 0.8 - 0.26); return [x - f * 0.55, y - f * 0.3 - g * 0.5, 0.95 * f - 0.8 * g + 0.22 * x * y + 0.02 * Math.sin(x * 21 + y * 9) + off]; };
  const out = Array.from({ length: n }, (_, i) => { const a = (i + rs(i + 5, -0.3, 0.3)) / n * TAU, r = rs(i + 25, 0.4, 0.66) * (i % 3 === 1 ? 0.8 : 1); return [Math.sin(a) * r, Math.cos(a) * r * 0.82]; });
  const ring = (k, off) => out.map(([x, y]) => warp(x * k, y * k, off)), uv = (p) => [p[0] * 0.5 + 0.5, p[1] * 0.5 + 0.5];
  for (const s of [1, -1]) {
    const o = ring(1, s * 0.004), m = ring(0.84, s * 0.012), c = ring(0.42, s * 0.012), mid = warp(0, 0, s * 0.012);
    for (let i = 0; i < n; i++) {
      const f = (i + 1) % n, face = (p) => (s > 0 ? p.slice().reverse() : p), k = (s > 0 ? 1.1 : 0.62) * rs(i * 3 + 2, 0.78, 1.2);
      B.tint = rs(i + 45, 0, 1) < 0.4 ? RUST : STEEL;
      B.quad(face([o[i], o[f], m[f], m[i]]), [o[i], o[f], m[f], m[i]].map(uv), k * 0.5);
      B.tint = rs((i >> 2) + 60, 0, 1) < 0.35 ? RUST : i % 5 < 3 ? PAINT : STEEL;
      B.quad(face([m[i], m[f], c[f], c[i]]), [m[i], m[f], c[f], c[i]].map(uv), k); B.tri(face([c[i], c[f], mid]), [c[i], c[f], mid].map(uv), k * 0.92);
      // (white at the very edge, gone a hand's breadth in; three stretches of it have cooled already)
      if (rs((i >> 1) + 80, 0, 1) > 0.3) { const e = ring(1, s * 0.012), d = ring(0.8, s * 0.018); B.glow(face([e[i], e[f], d[f], d[i]]), s > 0 ? [0, 0, 1.25, 1.25] : [1.25, 1.25, 0, 0]); }
    }
  }
  B.tint = STEEL;
  for (let i = 0; i < (isMobile ? 0 : 7); i++) { const u = -0.32 + i * 0.1, c = warp(u, -0.12, 0.012), a = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [c[0] + x * 0.017, c[1] + y * 0.017, c[2]]), t = [c[0], c[1], c[2] + 0.022]; for (let k = 0; k < 4; k++) B.tri([a[k], a[(k + 1) % 4], t], [[0, 0], [0.02, 0], [0.01, 0.02]], 1.7); }
  return B.done();
}
/** A car off the street, stove in: its bonnet up, its roof down, glass gone dark. A unit long, nose toward +z. */
function hulk() {
  const B = builder(), dent = (p) => { const h = (k) => Math.sin(p[0] * 37.1 + p[1] * 61.7 + p[2] * 83.3 + k * 5.1); return [p[0] + 0.018 * h(1) - (p[2] < -0.1 && p[0] > 0 ? 0.05 * (p[1] > 0.12 ? 1 : 0.4) : 0), p[1] + 0.014 * h(2) - (p[1] > 0.3 && p[0] < 0 ? 0.06 : 0), p[2] + 0.02 * h(3)]; };
  const COAT = [0.4, 0.37, 0.33], DARK = [0.02, 0.024, 0.03], GREY = [0.13, 0.135, 0.14], uv = [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]];
  // (sections from the tail forward: z, half width, sill, waist, and the cabin over it)
  const S = [[-0.5, 0.17, 0.1, 0.21], [-0.46, 0.2, 0.07, 0.235], [-0.3, 0.21, 0.07, 0.245], [0.14, 0.21, 0.07, 0.25], [0.3, 0.205, 0.07, 0.235], [0.46, 0.195, 0.08, 0.2], [0.5, 0.165, 0.1, 0.175]], R = [[-0.36, 0.19, 0.25], [-0.2, 0.15, 0.375], [0.04, 0.15, 0.385], [0.2, 0.185, 0.25]];
  const q4 = (p, k, tint) => { B.tint = tint; B.quad(p.map(dent), uv, k); };
  for (let i = 0; i + 1 < S.length; i++) {
    const [z0, w0, a0, b0] = S[i], [z1, w1, a1, b1] = S[i + 1], burnt = i > 3;
    for (const s of [1, -1]) { const p = [[s * w0, a0, z0], [s * w0, b0, z0], [s * w1, b1, z1], [s * w1, a1, z1]]; q4(s > 0 ? p : p.reverse(), s > 0 ? 1.05 : 0.8, i % 5 ? COAT : GREY); }
    q4([[-w0, b0, z0], [-w1, b1 + (i === 4 ? 0.07 : 0), z1], [w1, b1 + (i === 4 ? 0.03 : 0), z1], [w0, b0, z0]], 1.25, burnt && i === 5 ? RUST : COAT); q4([[-w1, a1, z1], [-w0, a0, z0], [w0, a0, z0], [w1, a1, z1]], 0.8, GREY);
  }
  { const [z, w, a, b] = S[0]; q4([[w, a, z], [-w, a, z], [-w, b, z], [w, b, z]], 0.9, GREY); const [y, v, c, d] = S[S.length - 1]; q4([[-v, c, y], [v, c, y], [v, d, y], [-v, d, y]], 1, GREY); }
  for (let i = 0; i < 3; i++) {
    const [z0, w0, y0] = R[i], [z1, w1, y1] = R[i + 1];
    q4([[-w0, y0, z0], [-w1, y1, z1], [w1, y1, z1], [w0, y0, z0]], i === 1 ? 1.2 : 1, i === 1 ? COAT : DARK);
    for (const s of [1, -1]) { const p = i === 1 ? [[s * 0.2, 0.25, z0], [s * w0, y0, z0], [s * w1, y1, z1], [s * 0.2, 0.25, z1]] : i ? [[s * 0.2, 0.25, z0], [s * w0, y0, z0], [s * w1, y1, z1], [s * w1, y1, z1]] : [[s * w0, y0, z0], [s * w1, y1, z1], [s * 0.2, 0.25, z1], [s * 0.2, 0.25, z1]]; q4(s > 0 ? p : p.reverse(), 1, DARK); }
  }
  for (const z of [-0.31, 0.31]) for (const s of [1, -1]) {
    const m = isMobile ? 6 : 9, x0 = s * 0.15, x1 = s * 0.218, at = (k, x, r) => { const a = k / m * TAU; return [x, 0.075 + Math.sin(a) * r, z + Math.cos(a) * r]; };
    for (let k = 0; k < m; k++) { const t = [at(k, x0, 0.082), at(k, x1, 0.082), at(k + 1, x1, 0.082), at(k + 1, x0, 0.082)], c = [at(k, x1, 0.082), [x1 + s * 0.004, 0.075, z], at(k + 1, x1, 0.082)]; B.tint = DARK; B.quad(s > 0 ? t : t.reverse(), uv, 1.3); B.tint = [0.1, 0.1, 0.105]; B.tri(s > 0 ? c : c.reverse(), uv.slice(0, 3), 1); }
  }
  // (its lights are all that glows)
  for (const s of [1, -1]) B.glow([[s * 0.1, 0.13, 0.512], [s * 0.16, 0.13, 0.506], [s * 0.16, 0.165, 0.506], [s * 0.1, 0.165, 0.512]], 0.9);
  return B.done();
}
/** Iron filings drawn up on end where the field goes into the ground: a tuft of black needles, combed one way. */
function filings() {
  const B = builder(), n = isMobile ? 9 : 19;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, d = 0.36 * Math.sqrt((i + 0.4) / n), h = (1 - d * 1.5) * rs(i + 5, 0.72, 1.08), ox = Math.sin(a) * d, oz = Math.cos(a) * d, r = 0.055 * (0.6 + h * 0.6), out = 1.15, sides = 4, top = [ox * (1 + out * h * 1.3), h, oz * (1 + out * h * 1.3) + 0.14 * h * h];
    B.tint = i % 4 ? [0.085, 0.085, 0.1] : [0.22, 0.2, 0.21];
    const mid = (k, y, rr) => { const t = k / sides * TAU + i, u = y / h, b = 1 + out * Math.max(0, u) * h * 0.8; return [ox * b + Math.sin(t) * rr, y, oz * b + 0.05 * u * u + Math.cos(t) * rr]; };
    for (let k = 0; k < sides; k++) { const f = k + 1, s = rs(i * 5 + k, 0.55, 1.5), uv = [[k * 0.1, 0], [k * 0.1 + 0.1, 0], [k * 0.1 + 0.1, 0.4], [k * 0.1, 0.4]]; B.quad([mid(k, -FOOT, r), mid(f, -FOOT, r), mid(f, h * 0.5, r * 0.62), mid(k, h * 0.5, r * 0.62)], uv, [s * 0.5, s * 0.5, s, s]); B.tri([mid(k, h * 0.5, r * 0.62), mid(f, h * 0.5, r * 0.62), top], uv.slice(0, 3), [s, s, s * 2.4]); }
  }
  return B.done();
}

/** Filings that hang on a line of the field, end to end: a wisp of black slivers a unit long along z, each a little out of step with
 *  the next, bright where an edge catches the light. */
function filing() {
  const B = builder(), n = isMobile ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, d = i ? 0.13 : 0, ox = Math.sin(a) * d, oy = Math.cos(a) * d, z = i ? rs(i + 3, -0.3, 0.3) : 0, l = i ? rs(i + 8, 0.28, 0.42) : 0.5, r = i ? 0.045 : 0.07, bow = rs(i + 12, -0.08, 0.08), belt = (k) => { const t = k / 4 * TAU + i; return [ox + bow + Math.sin(t) * r, oy + Math.cos(t) * r, z + rs(i, -0.1, 0.1)]; };
    B.tint = i % 2 ? [0.3, 0.28, 0.29] : [0.12, 0.12, 0.14];
    for (let k = 0; k < 4; k++) { const s = rs(i * 5 + k, 0.7, 1.8), uv = [[k * 0.1, 0], [k * 0.1 + 0.1, 0], [k * 0.1 + 0.05, 0.4]]; B.tri([belt(k + 1), belt(k), [ox, oy, z + l]], uv, [s, s, s * 2]); B.tri([belt(k), belt(k + 1), [ox, oy, z - l]], uv, [s, s, s * 2]); }
  }
  return B.done();
}

// ---- Cindervault and Brineveil: melt under its crust, and water that has a body ------------------
/** A smooth skin over a grid: fn(u, v) -> { p: [x, y, z], s: shade, t: [u, v] on its tile, g: glow }, u and v from 0 to 1. wrap: u closes on itself. */
function skin(nu, nv, fn, wrap = false) {
  const P = [], C = [], U = [], G = [], idx = [], hp = [], hc = [], g = new THREE.BufferGeometry(), at = (i, j) => i * (nv + 1) + j;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = fn(i / nu, j / nv); P.push(...q.p); C.push(q.s, q.s, q.s); U.push(...q.t); G.push(q.g || 0); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); idx.push(a, b, c, a, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (wrap) { const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = at(0, j), b = at(nu, j), x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  g.userData.keep = g.userData.shared = true;
  for (let k = 0; k < idx.length; k += 3) if (G[idx[k]] + G[idx[k + 1]] + G[idx[k + 2]] > 0.02) for (let q = 0; q < 3; q++) { const i = idx[k + q], v = G[i]; hp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); hc.push(v, v, v); }
  if (!hp.length) return { geo: g };
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); h.userData.keep = h.userData.shared = true;
  return { geo: g, hot: h };
}
/** A gob of melt that has begun to set, about a unit in radius: plates of black crust of every size adrift on it, some gone, and
 *  between them the inside, still white where they have only just parted. */
function clot() {
  const B = builder(), g = new THREE.IcosahedronGeometry(1, isMobile ? 0 : 1), p = g.attributes.position, V = [], F = [], key = new Map();
  for (let i = 0; i < p.count; i += 3) F.push([0, 1, 2].map((q) => { const v = [p.getX(i + q), p.getY(i + q), p.getZ(i + q)], k = v.map((x) => x.toFixed(3)).join(); if (!key.has(k)) { key.set(k, V.length); V.push(v); } return key.get(k); }));
  g.dispose();
  // (pushed well out of their even places: left in them, it was a football)
  V.forEach((v, k) => { for (let q = 0; q < 3; q++) v[q] += rs(k * 3 + q + 200, -0.27, 0.27); const l = Math.hypot(...v); for (let q = 0; q < 3; q++) v[q] /= l; });
  const lump = (v, k) => { const l = Math.hypot(...v), n = v.map((x) => x / l), r = k * (1 + 0.2 * Math.sin(n[0] * 3.1 + 1) * Math.cos(n[1] * 2.7 + n[2] * 2.1) + 0.1 * Math.sin(n[2] * 7 + n[0] * 5)); return n.map((x) => x * r); };
  // the inside: white here, already red there
  F.forEach((f, i) => { const t = f.map((k) => lump(V[k], 0.93)), h = rs(i + 91, 0, 1); B.tint = [1.4, 0.3, 0.08]; B.lit = [1, 0.45 + 0.65 * h, 0.2 + 0.9 * h * h]; B.tri(t, [[0, 0], [0.1, 0], [0.05, 0.1]], 0.9, f.map((k) => 0.3 + 1.15 * Math.pow(rs(k * 3 + 1, 0, 1), 1.4))); });
  // its plates: a many-sided piece round every corner of the ball below
  const mid = F.map((f) => [0, 1, 2].map((q) => (V[f[0]][q] + V[f[1]][q] + V[f[2]][q]) / 3));
  V.forEach((v, k) => {
    if (rs(k + 7, 0, 1) < 0.12) return;
    const X = new THREE.Vector3(0.3, 1, 0.2).cross(new THREE.Vector3(...v)).normalize(), Y = new THREE.Vector3(...v).cross(X);
    const ring = F.map((f, i) => (f.includes(k) ? mid[i] : null)).filter(Boolean).map((m) => ({ m, a: Math.atan2(m[0] * Y.x + m[1] * Y.y + m[2] * Y.z, m[0] * X.x + m[1] * X.y + m[2] * X.z) })).sort((a, b) => a.a - b.a);
    // (most lie nearly edge to edge, a few have drifted: tilted, one side up)
    const open = rs(k + 17, 0, 1) < 0.7 ? rs(k + 27, 0.9, 0.99) : rs(k + 27, 0.62, 0.82), high = rs(k + 47, 1, 1.07), tip = rs(k + 57, -0.07, 0.07), edge = (i, e, r) => lump(ring[i].m.map((x, q) => v[q] + (x - v[q]) * open * e * rs(k * 7 + i, 0.8, 1.12)), r + tip * Math.sin(ring[i].a));
    const top = ring.map((_, i) => edge(i, 1, high)), low = ring.map((_, i) => edge(i, 1.05, 0.9)), c = lump(v, high * 1.03), s = rs(k + 37, 0.45, 1.2);
    B.tint = [1, 0.95, 0.9]; B.lit = [1, 0.5, 0.25];
    ring.forEach((_, i) => {
      const f = (i + 1) % ring.length, u = [[k * 0.13, 0], [k * 0.13 + 0.12, 0], [k * 0.13 + 0.06, 0.12], [k * 0.13, 0.12]];
      B.tri([top[i], top[f], c], u, s * rs(k + i * 5, 0.7, 1.25));
      B.quad([low[i], low[f], top[f], top[i]], u, s * 0.6, [0.7, 0.7, 0.05, 0.05]); // (its broken side takes the light from below)
    });
  });
  return B.done();
}
// (their tile, matter_water: v 0 deep water, .5 the white of a crest, .7 to .86 the hollow face with light in it, .95 foam at a foot)
const ruffle = (x, y) => 0.5 + 0.25 * Math.sin(x * 2.1 + y * 1.3) + 0.15 * Math.sin(x * 5.3 - y * 3.7 + 1) + 0.1 * Math.sin(x * 11.7 + y * 7.9 + 2);
/** A piece of a breaking wave, one unit wide and high, running toward +z: a long back, a lip that curls over and breaks up, a hollow
 *  face with the light coming through its top. Its ends fall away, so a row of them makes one ragged crest. */
function surge() {
  const S = [[-1.6, -0.2, 0.02], [-1.12, 0.03, 0.07], [-0.72, 0.2, 0.13], [-0.4, 0.47, 0.19], [-0.16, 0.76, 0.26], [0.04, 0.94, 0.34], [0.2, 1, 0.44], [0.33, 0.95, 0.52], [0.42, 0.84, 0.6], [0.38, 0.75, 0.66], [0.25, 0.67, 0.7], [0.15, 0.48, 0.76], [0.13, 0.28, 0.82], [0.22, 0.09, 0.87], [0.46, 0.01, 0.93], [0.76, -0.2, 0.98]], n = S.length - 1;
  return skin(isMobile ? 9 : 22, n, (u, v) => {
    const x = 1 - u * 2, j = Math.round(v * n), [z, y, t] = S[j], fall = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 4.5)), 0.8), lip = j >= 6 && j <= 10 ? 1 : 0, tooth = ruffle(u * 11, j * 0.9), rough = 0.07 * (ruffle(u * 14, y * 9 + z * 6) - 0.5);
    const k = fall * (0.8 + 0.3 * ruffle(u * 5, 2)), pz = (z + lip * (tooth - 0.5) * 0.3) * (0.5 + 0.5 * fall) + rough, py = y < 0 ? y : y * k - lip * Math.max(0, z - 0.24) * tooth * 0.3 + rough * fall;
    return { p: [x * 0.5 * (1 + 0.06 * Math.sin(y * 5)), py, pz], s: (j >= 9 && j <= 12 ? 0.82 : 1) * (0.82 + 0.36 * ruffle(u * 15, y * 3)), t: [u, t], g: fall * (j >= 9 && j <= 13 ? Math.max(0, ruffle(u * 29, y * 9) - 0.5) * 1.7 : j > 1 && j < 7 ? Math.max(0, ruffle(u * 37, y * 3 + 1) - 0.66) * 0.9 : 0) };
  });
}
/** One arm of a whirlpool, a unit in radius: a broad swell that winds in to the middle, its crest toward its inner side, higher the
 *  nearer it is drawn. (With a hollow face on that side it was the edge of a glacier) */
function swirl() {
  const nv = isMobile ? 5 : 9;
  return skin(isMobile ? 26 : 64, nv, (u, v) => {
    const r0 = 0.06 + 0.94 * u, a = u * 4.2, w = (0.045 + 0.085 * u) * Math.pow(cl((1 - u) * 9), 0.6) * (0.8 + 0.4 * ruffle(u * 21, 4)), x = 1 - v * 2, crest = -0.22, up = x > crest ? 1 - (x - crest) / (1 - crest) : (x + 1) / (1 + crest); // (x 1: its outer edge)
    const y = x > crest ? Math.pow(Math.max(0, up), 1.5) : Math.max(0, up) * Math.max(0, up) * (3 - 2 * Math.max(0, up)), h = (1.1 - 0.8 * u) * (0.62 + 0.62 * ruffle(u * 15, 1)) * cl((1 - u) * 5), r = r0 + (x + (y > 0.8 ? -0.12 : 0)) * w * (1 + 0.16 * (ruffle(u * 70, x * 4) - 0.5));
    return { p: [Math.sin(a) * r, v === 0 || v === 1 ? -0.3 : y * h + 0.04 + 0.1 * (ruffle(u * 90, x * 6) - 0.5), Math.cos(a) * r], s: 0.8 + 0.4 * ruffle(u * 40, x * 3), t: [u * 5, 0.05 + 0.44 * y * (0.8 + 0.25 * ruffle(u * 26, 3))], g: y * Math.max(0, ruffle(u * 90, x * 6) - 0.58) * 1.7 };
  });
}
/** Water driven straight up, a unit high and one in radius at its foot: cords of it wound round each other, narrow at the waist, torn open at the top. */
function gush() {
  return skin(isMobile ? 14 : 32, isMobile ? 9 : 20, (u, v) => {
    const a = u * TAU, cord = Math.pow(0.5 + 0.5 * Math.sin(a * 5 + v * 8.5), 0.7), fine = ruffle(Math.sin(a * 2) * 6 + v * 13, v * 7 + Math.cos(a) * 3), top = Math.max(0, v - 0.72) / 0.28;
    let r = (0.36 + 0.64 * Math.pow(1 - v, 5) + 0.2 * top * top) * (0.72 + 0.32 * cord + 0.16 * fine), y = -0.06 + v * (1 - 0.06 * top * ruffle(Math.sin(a) * 5, Math.cos(a) * 5));
    if (v === 1) { r *= 0.35; y -= 0.1; } // (closed over at the top: one saw into it)
    return { p: [Math.sin(a) * r, y, Math.cos(a) * r], s: 0.6 + 0.55 * cord, t: [u * 3 + v * 1.1, Math.max(0.06 + 0.3 * cord * fine * 1.3, 0.52 * top, 0.5 * Math.pow(1 - v, 5))], g: (1 - cord) * (1 - top) * Math.max(0, fine - 0.45) * 0.9 };
  }, true);
}
/** A slug of water on its way, one long (z -.5 to .5) and one in radius: ragged behind, foaming where it pushes the air ahead of it. */
function slug() {
  return skin(isMobile ? 9 : 16, isMobile ? 7 : 13, (u, v) => {
    const a = u * TAU, r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 1.5))), 0.55) * (0.62 + 0.3 * Math.sin(a * 3 + v * 7) + 0.3 * (ruffle(Math.cos(a) * 5 + v * 6, Math.sin(a) * 5) - 0.3));
    return { p: [Math.cos(a) * r, Math.sin(a) * r, v - 0.5 + 0.07 * Math.sin(a * 4 + 1) * Math.sin(Math.PI * v)], s: 0.75 + 0.4 * ruffle(a * 2, v * 5), t: [u * 2 + v * 0.7, 0.04 + 0.5 * Math.pow(v, 1.6)], g: Math.max(0, ruffle(Math.cos(a) * 9, Math.sin(a) * 9 + v * 11) - 0.7) * Math.sin(Math.PI * v) * 1.6 };
  }, true);
}

// ---- Santa: wrapped, striped, gilt (their colours are in the faces, LINEAR rgb: no tile, no colour per instance) ----
const NOEL = { red: [0.55, 0.008, 0.012], pine: [0.014, 0.16, 0.036], fern: [0.02, 0.25, 0.055], snow: [0.86, 0.91, 1], gold: [0.81, 0.44, 0.05], bark: [0.1, 0.05, 0.022], needle: [0.006, 0.075, 0.022], halo: [0.95, 0.4, 0.05], pale: [1, 0.64, 0.2] };
const _uv4 = [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]], _uv3 = _uv4.slice(0, 3);
/** A box from a to b, its faces shaded as the light of a street falls; g: how much of them glows. */
function crate(B, a, b, k = 1, g = 0) {
  const [x0, y0, z0] = a, [x1, y1, z1] = b, q = (p, s) => B.quad(p, _uv4, s * k, g);
  q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0.95); q([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0.8);
  q([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 0.88); q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 0.7);
  q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 1.2); q([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.5);
}
/** A tube along path(t) whose sides are wound about it: side k is one long stripe, coloured paint(k). Closed at both ends. (off: a
 *  direction it never runs in, or it has no width there) */
function wound(B, path, r, segs, sides, turns, paint, g = 0, off = [1, 0, 0]) {
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), side = new THREE.Vector3(...off), rows = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, p = path(t), q = path(Math.min(1, t + 0.01)), o = path(Math.max(0, t - 0.01));
    T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); X.copy(side).addScaledVector(T, -side.dot(T)).normalize(); Y.crossVectors(T, X);
    rows.push(Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * TAU + t * turns * TAU, c = Math.cos(a), d = Math.sin(a), n = [X.x * c + Y.x * d, X.y * c + Y.y * d, X.z * c + Y.z * d]; return { p: p.map((v, i) => v + n[i] * r), n }; }));
  }
  for (let k = 0; k < sides; k++) {
    B.tint = paint(k);
    for (let s = 0; s < segs; s++) { const q = [rows[s][k], rows[s][k + 1], rows[s + 1][k + 1], rows[s + 1][k]]; B.quad(q.map((v) => v.p), _uv4, 1, g, q.map((v) => v.n)); }
    B.tri([path(0), rows[0][k + 1].p, rows[0][k].p], _uv3, 0.8); B.tri([path(1), rows[segs][k].p, rows[segs][k + 1].p], _uv3, 1.1);
  }
}
/** A body turned about y: rows [radius, height, tint, glow]; smooth. flip: seen from inside. */
function turned(B, rows, sides, flip = false) {
  const N = rows.map((q, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const at = (i, k) => { const a = k / sides * TAU; return [Math.sin(a) * rows[i][0], rows[i][1], Math.cos(a) * rows[i][0]]; }, no = (i, k) => { const a = k / sides * TAU, w = flip ? -1 : 1; return [Math.sin(a) * N[i][0] * w, N[i][1] * w, Math.cos(a) * N[i][0] * w]; };
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < sides; k++) {
    const c = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]]; if (flip) c.reverse();
    B.tint = rows[i][2]; const s = c.map(([j, m]) => 0.72 + 0.36 * no(j, m)[1]);
    B.quad(c.map(([j, m]) => at(j, m)), _uv4, s, rows[i][3] || 0, c.map(([j, m]) => no(j, m)));
  }
}
/** A strip of ribbon through pts, `half` wide to each side of them along z; both its sides are seen. */
const strip = (B, pts, half, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), at = ([x, y, z], w) => [x * c + (z + w) * s, y, (z + w) * c - x * s]; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], p = [at(a, -half), at(b, -half), at(b, half), at(a, half)]; B.quad(p, _uv4, 1.25, 0.5); B.quad(p.slice().reverse(), _uv4, 0.8, 0.3); } };
/** A present: about a unit across, its middle at y 0 (standing on the street: at 0.4 of its size). Its ribbon can glow; its paper is
 *  printed (little stars of `dot`): plain, it was a cardboard box. */
function gift(wrap, ribbon, dot) {
  const B = builder(); B.lit = [1, 1, 1];
  B.tint = wrap; crate(B, [-0.46, 0, -0.46], [0.46, 0.62, 0.46]); crate(B, [-0.5, 0.6, -0.5], [0.5, 0.78, 0.5], 1.12);
  if (!isMobile) {
    B.tint = dot; const spot = (f, u, v, r) => { const p = Array.from({ length: 8 }, (_, k) => { const a = k / 8 * TAU, q = k % 2 ? r * 0.36 : r; return f(u - Math.sin(a) * q, v + Math.cos(a) * q); }); for (let k = 0; k < 4; k++) B.quad([f(u, v), p[(k * 2 + 7) % 8], p[k * 2], p[k * 2 + 1]], _uv4, 1.05); };
    const faces = [(u, v) => [u, v, 0.466], (u, v) => [-u, v, -0.466], (u, v) => [0.466, v, -u], (u, v) => [-0.466, v, u]];
    for (const f of faces) for (const [u, v, r] of [[0.3, 0.47, 0.075], [0.19, 0.31, 0.05], [0.38, 0.27, 0.055], [0.27, 0.13, 0.07], [0.18, 0.52, 0.035], [0.4, 0.06, 0.04]]) for (const s of [-1, 1]) spot(f, u * s, v, r);
    for (const [u, v] of [[0.32, 0.33], [0.19, 0.2], [0.42, 0.17]]) for (const s of [-1, 1]) for (const w of [-1, 1]) spot((x, z) => [x, 0.786, -z], u * s, v * w, 0.06);
  }
  B.tint = ribbon; const w = 0.11, e = 0.014;
  crate(B, [-w, -e, -0.46 - e], [w, 0.6, 0.46 + e], 1, 0.35); crate(B, [-0.46 - e, -e, -w], [0.46 + e, 0.6, w], 1, 0.35);
  crate(B, [-w, 0.59, -0.5 - e], [w, 0.78 + e, 0.5 + e], 1.1, 0.35); crate(B, [-0.5 - e, 0.59, -w], [0.5 + e, 0.78 + e, w], 1.1, 0.35);
  // (the bow: four loops, a knot, two tails; each a folded strip with two sides. Four: with two it was edge-on from half the street)
  for (let k = 0; k < 4; k++) strip(B, [[0, 0.8, 0], [0.17, 1.06, 0], [0.33, 1.13, 0], [0.42, 1.0, 0], [0.32, 0.86, 0], [0, 0.8, 0]], 0.15, 0.5 + k * TAU / 4);
  for (const s of [-1, 1]) strip(B, [[0, 0.81, 0], [s * 0.22, 0.85, 0], [s * 0.44, 0.81, 0], [s * 0.56, 0.62, 0]], 0.05, 0.05);
  crate(B, [-0.09, 0.77, -0.09], [0.09, 0.96, 0.09], 1.2, 0.5);
  const r = B.done(); r.geo.translate(0, -0.4, 0); r.hot.translate(0, -0.4, 0); // (it turns about its middle)
  return r;
}
/** A candy cane, a unit tall from the street and its foot below it, the crook toward +z. */
function cane() {
  const B = builder(), R = 0.17, H = 0.8, foot = -FOOT, bend = Math.PI * R * 1.12, len = H - foot + bend;
  const path = (t) => { const d = t * len; if (d <= H - foot) return [0, foot + d, 0]; const a = (d - (H - foot)) / R; return [0, H + Math.sin(a) * R, R - Math.cos(a) * R]; };
  wound(B, path, 0.068, isMobile ? 14 : 26, 12, 2.6, (k) => (k % 4 < 2 ? NOEL.red : NOEL.snow), 0.25);
  return B.done();
}
/** A length of candy rope along z, 0 to 1, a unit in radius: two red strands and two white wound about each other, half a turn to a
 *  length, so that the next follows on from it. Each strand is lit in its own colour. */
function twist() {
  const B = builder(), per = isMobile ? 2 : 4, segs = isMobile ? 5 : 9, Q = Math.PI / 4, e = 0.05;
  const at = (a, z) => { const r = 0.78 + 0.22 * Math.sqrt(Math.abs(Math.cos(2 * a))), b = a + z * Math.PI; return [Math.cos(b) * r, Math.sin(b) * r, z]; };
  const da = new THREE.Vector3(), dz = new THREE.Vector3(), A = new THREE.Vector3();
  for (let k = 0; k < 4; k++) {
    const lo = (k * 2 - 1) * Q, hi = lo + 2 * Q, col = (j) => lo + j / per * 2 * Q, soft = (j) => Math.sin(j / per * Math.PI);
    const no = (a, z) => { da.fromArray(at(Math.min(hi, a + e), z)).sub(A.fromArray(at(Math.max(lo, a - e), z))); dz.fromArray(at(a, z + 0.02)).sub(A.fromArray(at(a, z - 0.02))); return da.cross(dz).normalize().toArray(); };
    B.tint = k % 2 ? NOEL.snow : NOEL.red; B.lit = k % 2 ? [1, 0.9, 0.82] : [1, 0.05, 0.03];
    for (let j = 0; j < per; j++) {
      const a = col(j), b = col(j + 1), s0 = 0.42 + 0.7 * soft(j), s1 = 0.42 + 0.7 * soft(j + 1), g0 = 0.12 + 0.5 * soft(j), g1 = 0.12 + 0.5 * soft(j + 1);
      for (let s = 0; s < segs; s++) { const z = s / segs, y = (s + 1) / segs, q = [[a, z], [b, z], [b, y], [a, y]]; B.quad(q.map(([u, v]) => at(u, v)), _uv4, [s0, s1, s1, s0], [g0, g1, g1, g0], q.map(([u, v]) => no(u, v))); }
      B.tri([[0, 0, 1], at(a, 1), at(b, 1)], _uv3, 0.9, 0.4);
    }
  }
  return B.done();
}
/** A peppermint: a round of red and white wedges turned about its middle, flat in x and y, a unit in radius, thick as a cushion. */
function mint() {
  const B = builder(), W = 12, per = isMobile ? 1 : 3, prof = [[0.001, 0.2], [0.4, 0.2], [0.72, 0.16], [0.92, 0.08], [1, 0]], A = new THREE.Vector3(), C = new THREE.Vector3();
  const rows = [...prof, ...prof.slice(0, -1).reverse().map(([r, h]) => [r, -h])], at = (i, k) => { const [r, h] = rows[i], a = k / (W * per) * TAU + r * 1.15; return [Math.sin(a) * r, Math.cos(a) * r, h]; };
  const no = (i, k) => { const p = at(i, k), [r, h] = rows[i]; return A.set(p[0], p[1], 0).multiplyScalar(r * r * r / Math.max(1e-3, r)).add(C.set(0, 0, i < 4 ? 0.75 : i > 4 ? -0.75 : h)).normalize().toArray(); };
  for (let k = 0; k < W * per; k++) {
    const red = Math.floor(k / per) % 2; B.tint = red ? NOEL.red : NOEL.snow; B.lit = red ? [1, 0.05, 0.03] : [1, 0.9, 0.82];
    for (let i = 0; i + 1 < rows.length; i++) { const c = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]; B.quad(c.map(([j, m]) => at(j, m)).reverse(), _uv4, 1.05, 0.34, c.map(([j, m]) => no(j, m)).reverse()); }
  }
  return B.done();
}
/** A bit broken off a cane, a unit long. */
function crumb() { const B = builder(); wound(B, (t) => [0.05 * Math.sin(t * 3), t - 0.5, 0], 0.2, 3, 8, 0.55, (k) => (k % 4 < 2 ? NOEL.red : NOEL.snow), 0.2); return B.done(); }
/** A scrap of gift ribbon, sprung into a curl: gold, and a red one through it. */
function curl() {
  const B = builder();
  for (const [c, ph, y0] of [[NOEL.gold, 0, -0.6], [NOEL.red, 2.4, -0.35]]) {
    B.tint = c; B.lit = c === NOEL.gold ? NOEL.pale : [1, 0.1, 0.05];
    const at = (j, w) => { const t = j / 9, a = ph + t * 8.5, r = 0.16 + 0.16 * t; return [Math.cos(a) * r, y0 + t * 0.95 + w, Math.sin(a) * r]; };
    for (let j = 0; j < 9; j++) { const p = [at(j, -0.09), at(j, 0.09), at(j + 1, 0.09), at(j + 1, -0.09)]; B.quad(p, _uv4, 1.2, 0.4); B.quad(p.slice().reverse(), _uv4, 0.7, 0.2); }
  }
  return B.done();
}
/** A glass ball on its gilt cap, a unit in radius. */
function bauble(c, band) {
  const B = builder(), n = isMobile ? 6 : 10, rows = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), mid = Math.abs(i + 0.5 - n / 2) < 1; return [Math.max(0.001, Math.sin(a)), Math.cos(a), mid ? band : c, mid ? 0.7 : 0.15]; });
  turned(B, rows, isMobile ? 9 : 14);
  turned(B, [[0.24, 0.94, NOEL.gold, 0.3], [0.24, 1.14, NOEL.gold, 0.3], [0.001, 1.16, NOEL.gold, 0.3]], 8);
  return B.done();
}
/** A sleigh bell's big brother: gilt, its mouth at y 0, a unit tall, a clapper in it, a red bow on it. */
function bell() {
  const B = builder(), G = NOEL.gold, out = [[0.62, 0], [0.6, 0.07], [0.46, 0.2], [0.38, 0.45], [0.34, 0.7], [0.22, 0.86], [0.001, 0.92]], m = isMobile ? 9 : 14;
  B.lit = NOEL.pale;
  turned(B, out.map(([r, y], i) => [r, y, i === 1 ? [1, 0.7, 0.2] : G, i < 2 ? 0.7 : 0.2]), m); turned(B, out.map(([r, y]) => [Math.max(0.001, r - 0.04), y + (y ? -0.03 : 0), G.map((v) => v * 0.3), 0]), m, true);
  turned(B, [[0.001, -0.13, G], [0.12, -0.08, G], [0.12, 0.05, G], [0.001, 0.11, G]], 7); turned(B, [[0.07, 0.89, G], [0.1, 0.96, G], [0.001, 1.04, G]], 7);
  B.tint = NOEL.red; B.lit = [1, 0.06, 0.04]; for (const s of [-1, 1]) { strip(B, [[0, 0.93, 0], [s * 0.2, 1.12, 0], [s * 0.38, 1.1, 0], [s * 0.36, 0.92, 0], [0, 0.93, 0]], 0.17); strip(B, [[0, 0.93, 0], [s * 0.2, 0.84, 0], [s * 0.42, 0.66, 0]], 0.09, 0.5); }
  return B.done();
}
/** A star with five points, flat in x and y, a unit in radius, thick in its middle, every facet its own light. */
function noelStar() {
  const B = builder(), P = Array.from({ length: 10 }, (_, k) => { const a = k / 10 * TAU, r = k % 2 ? 0.42 : 1; return [Math.sin(a) * r, Math.cos(a) * r, 0]; });
  B.tint = NOEL.gold; B.lit = [1, 0.86, 0.5];
  for (const h of [1, -1]) for (let k = 0; k < 10; k++) { const a = P[k], b = P[(k + 1) % 10], c = [0, 0, h * 0.26]; B.tri(h > 0 ? [c, b, a] : [c, a, b], _uv3, k % 2 ? 1.3 : 0.75, k % 2 ? [0.9, 0.5, 0.5] : [0.5, 0.2, 0.2]); }
  return B.done();
}
/** A fir out of the street, a unit tall: five tiers of dark boughs that hang at their tips, snow lying thick on the shoulders of each and
 *  running down over it in round tongues, lamps strung along their hems, a star on top. (It had a zigzag hem of white paper.) */
function fir() {
  const B = builder(), n = isMobile ? 6 : 8, soft = isMobile ? [1, 0.3] : [0.25, 1, 1, 0.25], per = soft.length, M = n * per, white = [0.94, 0.93, 0.92];
  const tiers = [[0.1, 0.44, 0.4], [0.27, 0.365, 0.56], [0.43, 0.29, 0.71], [0.585, 0.215, 0.85], [0.725, 0.14, 0.985]];
  B.tint = NOEL.bark; turned(B, [[0.075, -FOOT, NOEL.bark], [0.06, 0.24, NOEL.bark]], 6);
  const bulb = ([x, y, z], s) => { const q = [[x, y + s, z], [x + s, y, z], [x, y, z + s], [x - s, y, z], [x, y, z - s], [x, y - s, z]]; for (const f of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) B.tri(f.map((i) => q[i]), _uv3, 1.1, 0.85); };
  tiers.forEach(([y0, R, y1], j) => {
    // (f: 1 along the middle of a bough, falling off between two; r: what sets this bough apart from the next)
    const turn = j * 0.5, ang = (k) => turn + (k + 0.5) / M * TAU, f = (k) => soft[k % per], r = (k, a, b, s) => rs(j * 40 + s * 13 + (Math.floor(k / per) % n), a, b), at = (k, q, y) => [Math.sin(ang(k)) * q, y, Math.cos(ang(k)) * q];
    const hemR = (k) => R * (0.8 + 0.18 * f(k) + f(k) * r(k, -0.04, 0.1, 1)), hemY = (k) => y0 + 0.012 - f(k) * r(k, 0.025, 0.045, 2), lay = (k) => R * (0.46 + f(k) * r(k, 0.22, 0.4, 3)); // (lay: how far down it the snow comes)
    const slope = (q) => y0 + (y1 - y0) * Math.pow(1 - q / R, 1.25), no = (k, up) => { const a = ang(k), l = Math.hypot(1, up); return [Math.sin(a) / l, up / l, Math.cos(a) / l]; }, h = 0.016 + 0.02 * R;
    for (let k = 0; k < M; k++) {
      const e = k + 1, a = lay(k), b = lay(e), dark = (q) => 0.55 + 0.6 * f(q), s = (q) => 0.84 + 0.16 * f(q);
      B.tint = NOEL.pine; // (the boughs, from under the snow out to the hem, and the dark beneath)
      B.quad([at(k, hemR(k), hemY(k)), at(e, hemR(e), hemY(e)), at(e, b * 0.85, slope(b * 0.85)), at(k, a * 0.85, slope(a * 0.85))], _uv4, [dark(k) * 1.25, dark(e) * 1.25, dark(e) * 0.6, dark(k) * 0.6], 0, [no(k, 0.5), no(e, 0.5), no(e, 0.8), no(k, 0.8)]);
      B.tint = NOEL.needle; B.tri([at(e, hemR(e), hemY(e)), at(k, hemR(k), hemY(k)), [0, y0 + 0.1, 0]], _uv3, [0.7, 0.7, 0.2]);
      B.tint = white;
      B.quad([at(k, a, slope(a) - 0.004), at(e, b, slope(b) - 0.004), at(e, b * 0.9, slope(b * 0.9) + h), at(k, a * 0.9, slope(a * 0.9) + h)], _uv4, [s(k) * 0.78, s(e) * 0.78, s(e), s(k)], 0, [no(k, 0.5), no(e, 0.5), no(e, 1.3), no(k, 1.3)]);
      B.quad([at(k, a * 0.9, slope(a * 0.9) + h), at(e, b * 0.9, slope(b * 0.9) + h), at(e, 0.012, y1 + 0.01), at(k, 0.012, y1 + 0.01)], _uv4, [s(k), s(e), j < 4 ? 0.62 : 1, j < 4 ? 0.62 : 1], 0, [no(k, 1.3), no(e, 1.3), no(e, 1), no(k, 1)]);
      if (k % per === (per >> 1) - 1 + (per < 3 ? 0 : 1) && (Math.floor(k / per) + j) % 2 === 0) { const c = [[1, 0.5, 0.1], [0.8, 0.02, 0.012], [1, 0.5, 0.1], [0.05, 0.5, 0.06]][(Math.floor(k / per / 2) + j) % 4]; B.tint = c; B.lit = c; bulb(at(k, hemR(k) * 0.97, hemY(k) + 0.012), 0.0155); }
    }
  });
  // (two stars, one through the other: a single one was a kite from half of the street)
  B.tint = NOEL.gold; B.lit = [1, 0.62, 0.16]; for (const w of [0, 1]) for (const h of [1, -1]) for (let k = 0; k < 10; k++) { const v = (x, y, z) => (w ? [z, y, -x] : [x, y, z]), at = (i) => { const a = i / 10 * TAU, r = i % 2 ? 0.04 : 0.095; return v(Math.sin(a) * r, 1.03 + Math.cos(a) * r, 0); }; const c = v(0, 1.03, h * 0.03), a = at(k), b = at(k + 1); B.tri(h > 0 ? [c, b, a] : [c, a, b], _uv3, k % 2 ? 1.3 : 0.9, 0.9); }
  return B.done();
}
/** Light that has a form: near white where it is turned up, down to a deep ember below. (Alike all over it was a cut-out of yellow card) */
function gild({ geo, hot }) {
  const N = geo.attributes.normal, k = (i) => { const u = cl(N.getY(i) * 0.62 + 0.45); return u * u * (3 - 2 * u); };
  for (const [c, lo, hi, w] of [[geo.attributes.color, 0.24, 0.46, 0], [hot.attributes.color, 0.3, 0.72, 0.01]]) for (let i = 0; i < c.count; i++) { const u = k(i), v = (lo + (hi - lo) * u) * rs(Math.floor(i / 6) + 3, 0.86, 1.14); c.setXYZ(i, c.getX(i) * v, c.getY(i) * v * (0.5 + 0.55 * u) + w * u, c.getZ(i) * v + w * u * u); }
  return { geo, hot };
}
/** A reindeer of gold light but for its legs (hoof), looking along +z, its back a unit and a bit off the ground. */
function deer() {
  const B = builder(), sides = isMobile ? 6 : 9, add = (p, q, r, segs = 5, bow = [0, 0, 0], g = 0.45) => limb(B, (t) => p.map((v, i) => v + (q[i] - v) * t + bow[i] * Math.sin(Math.PI * t)), r, segs, sides, () => 1, () => g, 1, 0);
  B.tint = NOEL.halo; B.lit = NOEL.halo;
  add([0, 1.02, -0.66], [0, 1.06, 0.62], (t) => 0.001 + 0.31 * Math.pow(Math.sin(Math.PI * t), 0.42) * (1 - 0.16 * Math.exp(-Math.pow((t - 0.4) * 5, 2))), 10);
  add([0, 1.05, 0.3], [0, 1.82, 0.78], (t) => 0.25 - 0.13 * t, 6, [0, -0.04, 0.05]);
  add([0, 1.8, 0.58], [0, 1.6, 1.2], (t) => 0.001 + 0.15 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)), 0.6), 7);
  B.tint = B.lit = NOEL.pale;
  add([0, 1.12, -0.58], [0, 1.36, -0.82], (t) => 0.02 + 0.09 * Math.sin(Math.PI * t), 4);
  for (const s of [-1, 1]) {
    add([s * 0.08, 1.82, 0.66], [s * 0.32, 1.92, 0.56], (t) => 0.02 + 0.055 * Math.sin(Math.PI * t), 3);
    // (the antlers: a beam that sweeps back and out and comes forward again, three tines up off it)
    const beam = (t) => [s * (0.07 + 0.5 * Math.sin(t * 1.9) * 0.95), 1.86 + 0.68 * t, 0.68 - 0.56 * Math.sin(t * 2.6) + 0.34 * t * t];
    limb(B, beam, (t) => 0.062 - 0.024 * t, 7, 5, () => 1, () => 0.6, 1, 0);
    for (const [t, d] of [[0.14, [0, 0.2, 0.34]], [0.45, [s * 0.1, 0.4, 0.02]], [0.72, [s * 0.16, 0.32, -0.12]]]) { const p = beam(t); add(p, p.map((v, i) => v + d[i]), (u) => 0.052 - 0.02 * u, 3, [0, 0, 0], 0.6); }
  }
  B.tint = NOEL.red; B.lit = [1, 0.08, 0.04]; // (the harness)
  for (const [z, y, r] of [[0.24, 1.05, 0.3], [-0.2, 1.04, 0.27]]) wound(B, (t) => [Math.sin(t * TAU) * r, y + Math.cos(t * TAU) * r, z], 0.036, isMobile ? 8 : 12, 4, 0, () => NOEL.red, 0.5, [0, 0, 1]);
  return gild(B.done());
}
/** A pair of its legs, from the hips at the origin down to their hooves; they turn about x. */
function hoof() {
  const B = builder(), sides = isMobile ? 5 : 7; B.tint = B.lit = NOEL.halo;
  for (const s of [-1, 1]) { const f = s * 0.07; limb(B, (t) => [s * 0.13, -1.0 * t + 0.06, f * t + 0.13 * Math.sin(Math.PI * t) - 0.1 * t * t], (t) => 0.105 * (1 - t) + 0.042, 7, sides, () => 1, () => 0.45, 1, 0); }
  B.tint = B.lit = NOEL.pale; for (const s of [-1, 1]) crate(B, [s * 0.13 - 0.05, -1.0, s * 0.07 - 0.17], [s * 0.13 + 0.05, -0.88, s * 0.07 - 0.02], 1, 0.6);
  return gild(B.done());
}
/** The sleigh they draw, all gilt light: its two runners curled up in front, rails on their posts, the swept dash board. Looks along +z,
 *  its middle at the origin, about two and a half units long, its runners on y 0. */
function sleigh() {
  const B = builder(), m = isMobile ? 5 : 7, rod = (path, r, segs, g = 0.5, off = [1, 0, 0]) => wound(B, path, r, segs, m, 0, () => B.tint, g, off), line = (p, q) => (t) => p.map((v, i) => v + (q[i] - v) * t);
  B.tint = B.lit = NOEL.halo;
  for (const s of [-1, 1]) {
    const x = s * 0.74, curl = (t) => { const d = t * 4.35; if (d < 2.45) return [x, 0.05, -1.25 + d]; const a = (d - 2.45) / 0.46 * 1.05, r = 0.46 - 0.07 * a * 0.5; return [x, 0.05 + 0.46 - Math.cos(a) * r, 1.2 + Math.sin(a) * r]; };
    rod(curl, 0.055, isMobile ? 16 : 28, 0.7);
    rod((t) => { const u = -1.2 + t * 2.5; return [x * (0.94 + 0.05 * t), 0.5 + 0.32 * Math.pow(Math.max(0, -u - 0.2), 1.6) + 0.25 * Math.pow(Math.max(0, u - 0.4), 2), u]; }, 0.045, 10);
    for (const z of [-0.95, -0.2, 0.55]) rod(line([x, 0.06, z], [x * 0.95, 0.52 + (z < -0.5 ? 0.18 : 0), z]), 0.034, 2, 0.4);
  }
  for (const z of [-0.95, 0.55]) rod(line([-0.72, 0.3, z], [0.72, 0.3, z]), 0.032, 3, 0.4, [0, 0, 1]);
  // (the board: red, bent up and over, with a gilt edge)
  const board = (t) => { const a = -0.25 + t * 1.9; return [0.55 + Math.sin(a) * 0.72, 0.36 + (1 - Math.cos(a)) * 0.6 + 0.2 * t]; }, R = isMobile ? 5 : 8;
  for (let j = 0; j < R; j++) { const [z0, y0] = board(j / R), [z1, y1] = board((j + 1) / R), p = [[-0.68, y0, z0], [0.68, y0, z0], [0.68, y1, z1], [-0.68, y1, z1]]; B.tint = NOEL.red; B.lit = [1, 0.12, 0.05]; B.quad(p, _uv4, 1, 0.25); B.quad(p.slice().reverse(), _uv4, 1.2, 0.3); }
  B.tint = B.lit = NOEL.pale; const [ez, ey] = board(1); rod(line([-0.72, ey, ez], [0.72, ey, ez]), 0.055, 3, 0.8, [0, 0, 1]);
  return B.done();
}

const MAKE = {
  gift: () => gift(NOEL.red, NOEL.gold, NOEL.pale), giftG: () => gift(NOEL.fern, NOEL.snow, NOEL.gold), bauble: () => bauble(NOEL.red, NOEL.gold), cane, twist, mint, crumb, curl, bell, noelStar, fir, deer, hoof, sleigh,
  rock: () => ({ geo: shadeRock(rubbleGeometry(1.05, 7, isMobile ? 0 : 1)) }),
  spike: columns,
  crystal: () => crystals(1, 1, 0.34),
  gem: () => crystals(77, 0.86, 0.4),
  bomb: () => { const geo = shadeRock(rubbleGeometry(1.05, 23, isMobile ? 0 : 1)), hot = geo.clone(), c = hot.attributes.color; for (let i = 0; i < c.count; i++) { const v = 0.12 + 1.1 * Math.pow(rs(Math.floor(i / 3) + 5, 0, 1), 3); c.setXYZ(i, v, v, v); } hot.userData.keep = hot.userData.shared = true; return { geo, hot }; },
  root, slab, girder, wad,
  clot, surge, swirl, gush, slug,
  dart, leaves, splitwood, clod, runner, bramble, plate, hulk, filings, filing,
  flake, frond, blade,
  shard: () => splinter(23, 6, -0.5, 0.42, 0.17, 0.11),       // (a splinter of ice, a unit long: thrown, broken off)
  sliver: () => splinter(5, 6, -0.5, 0.36, 0.13, 0.08, [[0.7, 0.45, 1], [1, 1, 1], [1, 0.45, 0.85], [0.45, 0.9, 1]]), // (...and of prism light)
  facet: () => splinter(41, 5, 0, 0.3, 0.5, 0.5),           // (long lances of light: they are stretched along z)
  prism: () => splinter(63, 5, 0, 0.3, 0.5, 0.5, SPECTRUM),
};
/** Facets each a touch lighter or darker than the next, darker below. */
function shadeRock(g) {
  if (g.index) { const flat = g.toNonIndexed(); g.dispose(); g = flat; }
  g.computeVertexNormals();
  const P = g.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const v = (0.66 + 0.4 * cl(P.getY(i) * 0.6 + 0.5)) * (0.78 + 0.44 * rs(Math.floor(i / 3) + 17, 0, 1)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.userData.keep = g.userData.shared = true;
  return g;
}
const _made = {};
/** { geo, hot }: a shape and, where something in it glows, that light alone (null: nothing does). */
/** What there is to make: a few milliseconds each, for who wants them made one at a time. */
export const matterShapes = () => Object.keys(MAKE);
export function matterShape(name) { return _made[name] || (_made[name] = { hot: null, ...MAKE[name]() }); }
