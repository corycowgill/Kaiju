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
      if (glow > 1e-3) for (let k = 0; k < 3; k++) { const g = h.length ? h[k] : h; HP.push(...p[k]); HC.push(g, g, g); }
    },
    quad(p, u, s, h = 0, n = null) {
      const pick = (v, i) => (v && v.length ? i.map((k) => v[k]) : v);
      for (const i of [[0, 1, 2], [0, 2, 3]]) B.tri(pick(p, i), pick(u, i), pick(s, i), pick(h, i), n && pick(n, i));
    },
    /** Only light (seen between the solid faces). */
    glow(p, g) { for (const i of p.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const k of i) { HP.push(...p[k]); const v = g.length ? g[k] : g; HC.push(v, v, v); } },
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
  collar(B, seed + 500, isMobile ? 5 : 9, 0.72, 2.7, 0.95);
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
  return B.done();
}
/** A thorn to be thrown: curved, ridged, barbed at its foot (along +y). */
function thorn() {
  const B = builder();
  limb(B, (t) => [0.14 * Math.sin(t * 2.6), t, 0.05 * Math.sin(t * 5)], (t) => 0.5 * Math.pow(1 - t, 0.8) * (1 + 0.5 * Math.exp(-t * 9)), 6, 6, (t) => 0.55 + 0.8 * t, () => 0, 0.8, 0.05);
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
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const q = (k + 1) % 4, w = (k % 2 ? 0.7 : 1.05) * shade * rs(i * 5 + k, 0.8, 1.2); B.tint = rs(i * 3 + 1, 0, 1) < 0.35 ? RUST : STEEL; B.quad([at(i, q), at(i, k), at(i + 1, k), at(i + 1, q)], [[0.1, i * 0.12], [0.16, i * 0.12], [0.16, i * 0.12 + 0.12], [0.1, i * 0.12 + 0.12]], w); }
    for (const i of [0, N]) { const p = [0, 1, 2, 3].map((k) => at(i, k)); B.quad(i ? p.reverse() : p, [[0, 0], [0.04, 0], [0.04, 0.04], [0, 0.04]], 1.4); }
  };
  box(-f, f, -d - t, -d + t, 1); box(-f, f, d - t, d + t, 0.9); box(-t, t, -d, d, 0.7);
  return B.done();
}
/** A sheet of corrugated steel, torn off and crumpled. About a unit across, in x and y. */
function sheet() {
  const B = builder(), n = isMobile ? 5 : 9, m = isMobile ? 4 : 6;
  const at = (i, j, off) => {
    const edge = i === 0 || j === 0 || i === n || j === m, u = i / n - 0.5 + (edge ? rs(i * 13 + j, -0.045, 0.045) : 0), v = j / m - 0.5 + (edge ? rs(i * 7 + j * 3 + 5, -0.07, 0.07) : 0);
    // (folded across a corner, dished, and with its ribs)
    const fold = Math.max(0, u * 0.8 + v * 0.7 - 0.12), z = 0.03 * Math.cos(i * Math.PI) + 0.75 * fold - 0.3 * Math.abs(u + 0.1) * v + off;
    return [u - fold * 0.42, v * 0.72 - fold * 0.35, z];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const s = (i % 2 ? 0.72 : 1.12) * rs(i * 5 + j * 11, 0.82, 1.18), u = [[i * 0.05, j * 0.07], [i * 0.05 + 0.05, j * 0.07], [i * 0.05 + 0.05, j * 0.07 + 0.07], [i * 0.05, j * 0.07 + 0.07]];
    B.tint = rs((i >> 1) * 7 + (j >> 1) * 3 + 2, 0, 1) < 0.32 ? RUST : PAINT;
    B.quad([at(i, j, 0.008), at(i + 1, j, 0.008), at(i + 1, j + 1, 0.008), at(i, j + 1, 0.008)], u, s);
    B.quad([at(i, j + 1, -0.008), at(i + 1, j + 1, -0.008), at(i + 1, j, -0.008), at(i, j, -0.008)], u, s * 0.6);
  }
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

const MAKE = {
  rock: () => ({ geo: shadeRock(rubbleGeometry(1.05, 7, isMobile ? 0 : 1)) }),
  spike: columns,
  crystal: () => crystals(1, 1, 0.34),
  gem: () => crystals(77, 0.86, 0.4),
  bomb: () => { const geo = shadeRock(rubbleGeometry(1.05, 23, isMobile ? 0 : 1)), hot = geo.clone(), c = hot.attributes.color; for (let i = 0; i < c.count; i++) { const v = 0.12 + 1.1 * Math.pow(rs(Math.floor(i / 3) + 5, 0, 1), 3); c.setXYZ(i, v, v, v); } hot.userData.keep = hot.userData.shared = true; return { geo, hot }; },
  root, thorn, slab, girder, sheet, wad,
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
export function matterShape(name) { return _made[name] || (_made[name] = { hot: null, ...MAKE[name]() }); }
