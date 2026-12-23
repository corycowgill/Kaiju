// Washington's small memorials, which have no model of their own: each was one grey slab with a box on it, whatever it was.
// Built from the same few solids as the other stand-ins (chicago.js Massing: a draw a material), at the size they are in life.
// Every one: (h, w, d, M, D) => Group, centred, base at y = 0, inside roughly w (x) by d (z).
import * as THREE from 'three';
import { LEVEL_KIT as LK } from './chicago.js';

const _own = new Map();
const _mat = (color, roughness = 0.85, metalness = 0) => {
  const k = color + '|' + roughness; let m = _own.get(k);
  if (!m) { _own.set(k, m = new THREE.MeshStandardMaterial({ color, roughness, metalness })); m.userData.shared = true; }
  return m;
};
/** A flat polygon, face up, as one more solid. */
const _slab = (m, mat, pts, y) => m.add(mat, LK.polygonGeom(pts, 0, 1 / 6), 0, y, 0);
/** An indexed mesh out of quads [a, b, c, d] (counter-clockwise from outside). */
function _quads(list) {
  const pos = [], uv = [], idx = [];
  for (const q of list) { const v = pos.length / 3; for (const p of q) { pos.push(...p); uv.push(p[0] / 4, (p[1] + p[2]) / 4); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** The colours on a pole at (x, z), flying to +X: w x h, their foot at y. (A plain red cloth it was, whosever flag that is.) */
function _flag(m, D, x, y, z, w, h) {
  m.box(D.flag, w, h, 0.02, x + w / 2, y, z);
  for (const i of [1, 3, 5]) m.box(D.domeWhite, w, h / 7, 0.026, x + w / 2, y + h * i / 7, z);
  m.box(_mat(0x26345f, 0.9), w * 0.42, h * 4 / 7, 0.032, x + w * 0.21, y + h * 3 / 7, z);
}
/** A standing figure H tall, facing +Z before the turn ry; cloak: a poncho or a robe to the ground. */
function _figure(m, mat, x, y, z, H, ry = 0, cloak = false) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (g, lx, ly, lz, rx = 0, rz = 0) => m.add(mat, g, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, ry, rx, rz);
  if (cloak) { at(new THREE.CylinderGeometry(H * 0.15, H * 0.2, H * 0.6, 8), 0, H * 0.3, 0); at(new THREE.CylinderGeometry(H * 0.055, H * 0.17, H * 0.24, 8), 0, H * 0.71, 0); }
  else {
    for (const e of [-1, 1]) at(new THREE.CylinderGeometry(H * 0.055, H * 0.05, H * 0.48, 5), e * H * 0.06, H * 0.24, 0);
    at(new THREE.CylinderGeometry(H * 0.125, H * 0.1, H * 0.36, 7), 0, H * 0.64, 0);
    for (const e of [-1, 1]) at(new THREE.CylinderGeometry(H * 0.035, H * 0.03, H * 0.36, 5), e * H * 0.15, H * 0.62, 0, 0, e * 0.12);
  }
  at(new THREE.SphereGeometry(H * 0.075, 8, 6), 0, H * 0.91, 0);
}

/** The Watergate as it stands on the ground, about its middle (OpenStreetMap way 66417587). */
const WATERGATE = [[-6.6,-17.1],[-8,-18.6],[-5.3,-20.8],[-5.2,-21.8],[-9.8,-26.9],[-14.7,-31.1],[-17.6,-33.1],[-17.3,-25.2],[-14.7,-23.2],[-9.5,-17.6],[-8.6,-17.2],[-5.1,-13.1],[-6,-12],[-7,-12.2],[-7.7,-12.9],[-11.8,-10.1],[-16.9,-8.1],[-16.6,-5.9],[-16.9,-5.9],[-16.8,-1.9],[-13.8,-3.7],[-4.5,-7.8],[-2.4,-7.9],[0.4,-7.2],[5.1,-2.2],[8.7,2.5],[10.9,6.3],[11.3,9.1],[10.6,11.4],[9.1,13],[7,13.9],[4.8,13.8],[4.6,14.6],[2.8,14.3],[2.3,14.6],[2.2,15.2],[1.7,15.4],[1.2,15.1],[0.1,13],[-2,10.7],[-6.3,8.6],[-9.6,8.3],[-11.4,8.6],[-14.5,9.9],[-16.4,11.7],[-17.4,13.6],[-17.4,16.4],[-16.3,18.4],[-13.2,15.6],[-10.8,14.4],[-9.2,14],[-7.5,14.2],[-5.1,15.7],[-4.2,17.4],[-4,19.4],[-4.4,21],[-3.9,21.2],[-4.1,22],[-7.2,21],[-8.3,21],[-10.3,21.7],[-12.4,23.6],[-13.7,26.8],[-13.6,29.1],[-12.4,31.2],[-10.5,32.6],[-8.3,33.2],[-6.3,32.7],[-3.1,31.1],[-0.6,28.9],[0.4,27.5],[2.1,22.6],[2,21.5],[2.6,21.5],[2.2,18.2],[2.8,17.6],[3.2,18.1],[4.6,17.6],[5,16.9],[6.2,17.9],[7.7,18.4],[9.1,18.4],[12,16.9],[15.1,13.6],[15.7,12.3],[16.1,12.7],[16.9,12.2],[17.6,10],[17.3,7.2],[16.2,6.8],[15.4,4.3],[9.9,-4.2],[7.4,-7],[6.3,-7.7],[5,-7.9],[3.9,-7.5],[2.8,-6.5],[1.4,-7.9],[4.2,-10.5],[2.6,-12.3],[2.4,-13.5],[-0.9,-17.3],[-1.9,-17.5],[-3.8,-19.5],[-4.5,-19.2]];
export const DC_MEMORIALS = {
  dc_war_memorial(h, w, d, M, D) {
    // The bandstand in the trees: twelve Doric columns under a shallow dome
    const m = new LK.Massing(), R = Math.min(w, d) / 2, k = h / 2.8;
    [[1, 0.12], [0.92, 0.12], [0.84, 0.12]].forEach(([r, t], i) => m.cyl(D.marbleShade, R * r, R * r, t, 24, 0, i * 0.12));
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; m.cyl(D.marble, 0.075, 0.09, 1.42 * k, 10, Math.cos(a) * R * 0.7, 0.36, Math.sin(a) * R * 0.7); }
    const y = 0.36 + 1.42 * k;
    m.cyl(D.marble, R * 0.78, R * 0.78, 0.26, 24, 0, y);
    m.cyl(D.marble, R * 0.84, R * 0.84, 0.07, 24, 0, y + 0.26);
    m.cyl(D.marble, R * 0.72, R * 0.76, 0.12, 24, 0, y + 0.33);
    m.add(D.domeWhite, new THREE.SphereGeometry(R * 0.7, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, y + 0.45, 0, 0, 0, 0, 1, Math.max(0.2, h - y - 0.45) / (R * 0.7), 1);
    return m.build();
  },
  bartholdi_fountain(h, w, d, M, D) {
    // Three caryatids under a broad basin rimmed with lamps, in the round pool of its garden (the layout's water)
    const m = new LK.Massing(), W = D.domeWhite;
    m.cyl(D.granite, 0.95, 1.05, 0.22, 8); m.cyl(W, 0.62, 0.78, 0.22, 12, 0, 0.22);
    m.cyl(W, 0.16, 0.24, 0.62, 10, 0, 0.44);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; _figure(m, W, Math.cos(a) * 0.36, 0.44, Math.sin(a) * 0.36, 0.66, Math.PI / 2 - a, true); }
    m.cyl(W, 1.02, 0.34, 0.2, 20, 0, 1.06); m.cyl(W, 1.08, 1.08, 0.05, 20, 0, 1.26);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; m.cyl(W, 0.018, 0.018, 0.15, 5, Math.cos(a) * 1.0, 1.31, Math.sin(a) * 1.0); m.add(M.warmLit, new THREE.SphereGeometry(0.055, 8, 6), Math.cos(a) * 1.0, 1.49, Math.sin(a) * 1.0); }
    m.cyl(W, 0.1, 0.17, 0.3, 8, 0, 1.31); m.cyl(W, 0.42, 0.14, 0.1, 14, 0, 1.55); m.cyl(W, 0.03, 0.09, Math.max(0.1, h - 1.65), 8, 0, 1.65);
    return m.build();
  },
  peace_monument(h, w, d, M, D) {
    // Grief weeping on the shoulder of History, on a tall marble pedestal in a small basin
    const m = new LK.Massing(), A = D.marble;
    m.cyl(D.marbleShade, w * 0.78, w * 0.8, 0.1, 20); m.box(D.marbleShade, w * 0.72, 0.18, d * 0.72, 0, 0.1); m.box(A, w * 0.56, 0.5, d * 0.56, 0, 0.28);
    m.box(A, w * 0.64, 0.07, d * 0.64, 0, 0.78); m.box(A, w * 0.4, 0.72, d * 0.4, 0, 0.85); m.box(A, w * 0.5, 0.08, d * 0.5, 0, 1.57);
    const t = h - 1.65;
    _figure(m, A, -0.13, 1.65, 0, t, -Math.PI / 2 + 0.3, true); _figure(m, A, 0.13, 1.65, 0.02, t * 0.93, -Math.PI / 2 - 0.4, true);
    _figure(m, A, -w * 0.4, 0.28, 0, 0.62, -Math.PI / 2, true); _figure(m, A, w * 0.4, 0.28, 0, 0.62, Math.PI / 2, true);
    return m.build();
  },
  garfield_monument(h, w, d, M, D) {
    const m = new LK.Massing(), P = _mat(0xa98479, 0.7), B = _mat(0x3f4a40, 0.55, 0.45), R = w / 2;
    m.cyl(D.granite, R, R, 0.1, 24); m.cyl(P, R * 0.78, R * 0.84, 0.14, 24, 0, 0.1); m.cyl(P, R * 0.5, R * 0.62, 0.66, 20, 0, 0.24); m.cyl(P, R * 0.58, R * 0.5, 0.08, 20, 0, 0.9);
    _figure(m, B, 0, 0.98, 0, h - 0.98, -Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * R * 0.72, z = Math.sin(a) * R * 0.72; m.box(B, 0.2, 0.18, 0.2, x, 0.24, z, -a); _figure(m, B, x, 0.3, z, 0.44, Math.PI / 2 - a, true); }
    return m.build();
  },
  korean_war_memorial(h, w, d, M, D) {
    // Nineteen men in ponchos on patrol up a triangle of juniper toward the flag and the pool; the polished wall beside them.
    // (As it lies on the map, whose paths and pool are drawn there: laid square to the axes it cut across them, wall through the pool)
    const m = new LK.Massing(), S = _mat(0x9aa0a2, 0.5, 0.35), J = _mat(0x4d6a3c, 1), k = w / 10, A = [1.8 * k, 1.15 * k], N0 = [-7.5 * k, -5.6 * k], S0 = [-7.4 * k, 1.5 * k];
    const at = (t, s) => [0, 1].map((c) => (N0[c] + (S0[c] - N0[c]) * s) * (1 - t) + A[c] * t), look = Math.atan2(A[0] - (N0[0] + S0[0]) / 2, A[1] - (N0[1] + S0[1]) / 2);
    _slab(m, D.granite, [[A[0] + 0.5, A[1] + 0.12], [N0[0] - 0.2, N0[1] - 0.35], [S0[0] - 0.2, S0[1] + 0.2]], 0.052); _slab(m, J, [A, N0, S0], 0.058);
    for (let i = 0; i < 7; i++) { const t = 0.06 + i * 0.125, [x, z] = at(t, 0.5); m.box(D.marbleShade, 0.12, 0.012, 7.1 * k * (1 - t) * 0.95, x, 0.056, z); }
    for (let i = 0; i < 19; i++) { const row = i % 3, [x, z] = at(0.04 + (i / 18) * 0.8 + row * 0.02, 0.5 + (row - 1) * 0.3); _figure(m, S, x, 0.056, z, h * 1.02, look + Math.sin(i * 7.3) * 0.45, true); }
    // the mural wall along the south side to the pool's edge, and the flag at the point
    m.box(_mat(0x1b1d21, 0.22, 0.1), 9.6 * k, h * 0.95, 0.1, -2.7 * k, 0, 2.75 * k);
    m.cyl(M.steel, 0.025, 0.035, 2.4, 6, A[0], 0, A[1]); _flag(m, D, A[0] + 0.03, 2.04, A[1], 0.55, 0.32);
    return m.build();
  },
  vietnam_wall(h, w, d, M, D) {
    // Two arms of black granite in a shallow V, rising from nothing at the ends to the apex, the lawn level with their top behind
    const m = new LK.Massing(), B = _mat(0x15171b, 0.18, 0.15), W = w / 2, z0 = -1.9, z1 = 2.4, back = 3.2, H = h * 1.15;
    for (const e of [-1, 1]) {
      const N = 6, at = (t) => ({ x: e * W * t, z: z0 + (z1 - z0) * t, y: Math.max(0.06, H * (1 - t)), b: back * (1 - t * 0.6) });
      for (let i = 0; i < N; i++) {
        const [l, r] = e > 0 ? [at(i / N), at((i + 1) / N)] : [at((i + 1) / N), at(i / N)]; // (left and right as seen from the south, where one stands)
        m.add(B, _quads([[[l.x, 0, l.z], [r.x, 0, r.z], [r.x, r.y, r.z], [l.x, l.y, l.z]]]), 0, 0, 0);
        m.add(D.granite, _quads([[[l.x, l.y, l.z], [r.x, r.y, r.z], [r.x, r.y, r.z - 0.12], [l.x, l.y, l.z - 0.12]]]), 0, 0, 0);
        m.add(M.lawn, _quads([[[l.x, l.y, l.z - 0.12], [r.x, r.y, r.z - 0.12], [r.x * 1.05, 0.03, r.z - r.b], [l.x * 1.05, 0.03, l.z - l.b]]]), 0, 0, 0);
      }
      const n = [[0, z0 + 0.04], [e * W, z1 + 0.04], [e * W, z1 + 0.95], [0, z0 + 1.05]];
      _slab(m, D.granite, n, 0.05);
    }
    return m.build();
  },
  fdr_memorial(h, w, d, M, D) {
    // Four roofless rooms of rough red granite, water falling down their walls, figures of bronze in the corners
    const m = new LK.Massing(), G = _mat(0x9a6a55, 0.95), G2 = _mat(0x875c4a, 0.95), B = _mat(0x3f4a40, 0.55, 0.45), L = w / 4;
    for (let k = 0; k < 4; k++) {
      const x = -w / 2 + (k + 0.5) * L, z = -d * 0.36 + (k % 2) * 0.7, hh = h * [1, 0.85, 1.1, 0.95][k];
      m.box(k % 2 ? G2 : G, L * 0.86, hh, 0.5, x, 0, z); m.box(G2, L * 0.4, hh * 1.2, 0.62, x + L * 0.16 * (k % 2 ? 1 : -1), 0, z - 0.04);
      m.box(G, 0.5, hh * 0.92, d * 0.42, x - L * 0.45, 0, z + d * 0.2); m.box(G2, L * 0.34, hh * 0.55, 0.45, x + L * 0.2, 0, z + d * 0.46);
      for (let q = 0; q < 5; q++) m.box(q % 2 ? G : G2, 0.35 + (q % 3) * 0.14, 0.16 + (q % 2) * 0.1, 0.34, x - L * 0.2 + q * 0.62, 0, z + 0.75 + (q % 2) * 0.35, q * 0.7);
      m.box(M.fountainWater, L * 0.26, hh * 0.96, 0.05, x - L * 0.12, 0, z + 0.29); m.box(M.fountainWater, L * 0.4, 0.05, 1.1, x - L * 0.12, 0.05, z + 0.82);
      _figure(m, B, x + L * 0.32, 0.05, z + 1.1, 0.5, 0.3, k === 2);
    }
    return m.build();
  },
  einstein_memorial(h, w, d, M, D) {
    // Seated on a curved bench, papers on his knee, stars set in the floor before him
    const m = new LK.Massing(), B = _mat(0x54503f, 0.55, 0.45), R = w * 0.55;
    m.cyl(_mat(0x5c5c5e, 0.75), R, R, 0.06, 28);
    for (let i = 0; i < 5; i++) { const a = -Math.PI * 0.86 + i * Math.PI * 0.18; for (const [r, y] of [[0.86, 0.2], [0.74, 0.12]]) m.box(D.marble, 0.42, y, 0.16, Math.cos(a) * R * r, 0.05, Math.sin(a) * R * r, -a + Math.PI / 2); }
    const z = -R * 0.5;
    m.box(B, 0.26, 0.2, 0.24, 0, 0.17, z); m.add(B, new THREE.CylinderGeometry(0.11, 0.15, 0.3, 8), 0, 0.47, z - 0.03, 0, -0.12); m.add(B, new THREE.SphereGeometry(0.1, 10, 8), 0, 0.69, z + 0.01);
    for (const e of [-1, 1]) { m.add(B, new THREE.CylinderGeometry(0.055, 0.06, 0.34, 6), e * 0.09, 0.32, z + 0.2, 0, Math.PI / 2 - 0.15); m.add(B, new THREE.CylinderGeometry(0.045, 0.055, 0.28, 6), e * 0.1, 0.19, z + 0.36, 0, -0.1); m.add(B, new THREE.CylinderGeometry(0.035, 0.045, 0.3, 6), e * 0.17, 0.44, z + 0.06, 0, 0.7, e * 0.35); }
    return m.build();
  },
  navy_memorial(h, w, d, M, D) {
    // The granite sea: a map of the world set in a round floor, two masts, the Lone Sailor with his bag
    const m = new LK.Massing(), B = _mat(0x4b4636, 0.55, 0.45), R = Math.min(w, d) / 2, disc = (r, n = 40) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
    _slab(m, _mat(0x8d8f92), disc(R), 0.056); _slab(m, _mat(0x6d7f90, 0.6), disc(R * 0.9), 0.06);
    for (const [x, z, a, b, r] of [[-0.45, -0.25, 0.5, 0.62, 0.3], [-0.28, 0.42, 0.26, 0.5, 0.2], [0.18, 0.12, 0.3, 0.55, -0.1], [0.36, -0.34, 0.62, 0.42, 0.1], [0.62, 0.36, 0.26, 0.18, 0.2]]) _slab(m, _mat(0xb9b3a4), disc(1, 9).map(([u, v], i) => [x * R + (u * Math.cos(r) - v * Math.sin(r)) * a * R * 0.5 * (0.8 + (i % 3) * 0.14), z * R + (u * Math.sin(r) + v * Math.cos(r)) * b * R * 0.5 * (0.84 + (i % 2) * 0.2)]), 0.064);
    for (const e of [-1, 1]) { m.cyl(M.white, 0.03, 0.055, 3.4, 8, e * R * 1.02, 0.05, -R * 0.55); m.add(M.white, new THREE.CylinderGeometry(0.018, 0.018, 1.3, 6), e * R * 1.02, 2.6, -R * 0.55, 0, 0, Math.PI / 2); _flag(m, D, e * R * 1.02 + 0.03, 3.1, -R * 0.55, 0.42, 0.24); }
    _figure(m, B, R * 0.3, 0.06, R * 0.35, 0.52, 0.4); m.cyl(B, 0.06, 0.07, 0.2, 7, R * 0.3 + 0.17, 0.06, R * 0.35);
    return m.build();
  },
  sylvan_theater(h, w, d, M, D) {
    const m = new LK.Massing(), P = _mat(0x9a8f7c), R = _mat(0xe9e7e0, 0.6);
    m.box(P, w, 0.24, d * 0.72, 0, 0, d * 0.1); m.box(P, w * 0.4, 0.12, d * 0.86, 0, 0, d * 0.16);
    m.box(D.limestone, w * 0.94, h * 0.62, d * 0.26, 0, 0, -d * 0.36); m.box(D.roofLead, w * 0.98, 0.06, d * 0.3, 0, h * 0.62, -d * 0.36);
    for (const e of [-1, 0, 1]) m.box(D.bronzeDark, 0.42, 0.5, 0.03, e * w * 0.3, 0.24, -d * 0.225);
    for (const e of [-1, 1]) for (const z of [-0.18, 0.4]) m.cyl(M.steel, 0.035, 0.035, h * (z > 0 ? 0.94 : 0.76) - 0.24, 6, e * w * 0.43, 0.24, d * z);
    m.add(R, new THREE.BoxGeometry(w * 1.02, 0.07, d * 0.78), 0, h * 0.88, d * 0.11, 0, -0.1);
    return m.build();
  },
  lockkeepers_house(h, w, d, M, D) {
    // The canal's stone cottage: rubble walls, a shingle roof, a chimney at each end
    const m = new LK.Massing(), S = _mat(0x9b958a, 0.95), R = _mat(0x5d5247, 0.95), e0 = h * 0.62, hw = w / 2, hd = d / 2, o = 0.07;
    m.box(S, w, e0, d);
    m.add(R, _quads([[[-hw - o, e0, hd + o], [hw + o, e0, hd + o], [hw + o, h, 0], [-hw - o, h, 0]], [[hw + o, e0, -hd - o], [-hw - o, e0, -hd - o], [-hw - o, h, 0], [hw + o, h, 0]]]), 0, 0, 0);
    m.add(S, _quads([[[hw, e0, hd], [hw, e0, -hd], [hw, h - 0.02, 0], [hw, h - 0.02, 0]], [[-hw, e0, -hd], [-hw, e0, hd], [-hw, h - 0.02, 0], [-hw, h - 0.02, 0]]]), 0, 0, 0);
    for (const e of [-1, 1]) m.box(S, 0.2, h * 1.12 - e0, 0.26, e * (hw - 0.12), e0, 0);
    for (const x of [-0.32, 0.32]) m.box(D.bronzeDark, 0.2, 0.3, d + 0.02, x * w, e0 * 0.4, 0);
    m.box(_mat(0x4a3526), 0.22, 0.46, d + 0.02, 0, 0, 0);
    return m.build();
  },
  japanese_pagoda(h, w, d, M, D) {
    const m = new LK.Massing(), S = _mat(0x8b8a80, 0.95), t = h / 6;
    m.box(S, w * 1.1, t * 0.5, d * 1.1);
    for (let i = 0; i < 5; i++) { const k = 1 - i * 0.13; m.box(S, w * 0.5 * k, t * 0.72, d * 0.5 * k, 0, t * 0.5 + i * t); m.add(S, new THREE.CylinderGeometry(w * 0.3 * k, w * 0.56 * k, t * 0.28, 4).rotateY(Math.PI / 4), 0, t * 0.5 + i * t + t * 0.85, 0); }
    m.cyl(S, 0.015, 0.03, h - t * 5.5 + t * 0.4, 6, 0, t * 5.4);
    return m.build();
  },
  eisenhower_memorial(h, w, d, M, D) {
    // The steel tapestry between its columns, the statue groups on their blocks before it
    const m = new LK.Massing(), L = D.limestone, B = _mat(0x3c3a30, 0.55, 0.45), T = _mat(0x989ea2, 0.6, 0.25);
    for (const e of [-1, 1]) m.cyl(L, 0.52, 0.54, h, 20, e * (w / 2 - 0.55), 0, -d * 2.6);
    for (let i = 0; i < 6; i++) m.cyl(L, 0.48, 0.5, h * 0.98, 18, -w * 0.42 + i * w * 0.168, 0, 0.1);
    m.box(T, w * 0.9, h * 0.74, 0.05, 0, h * 0.2, -0.5);
    // (the cliffs of Pointe du Hoc, woven darker into it)
    const cliff = (x) => 0.42 + 0.16 * Math.sin(x * 5.1) + 0.09 * Math.sin(x * 13 + 1), N = 22, q = [];
    for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, X = (t) => (t - 0.5) * w * 0.88, y0 = h * 0.22; q.push([[X(b), y0, -0.54], [X(a), y0, -0.54], [X(a), y0 + h * 0.7 * cliff(a), -0.54], [X(b), y0 + h * 0.7 * cliff(b), -0.54]]); }
    m.add(_mat(0x777d82, 0.65, 0.2), _quads(q), 0, 0, 0);
    for (const x of [-w * 0.2, w * 0.14]) { m.box(L, 3.4, 1.0, 0.5, x, 0, -2.2); m.box(L, 3.8, 0.12, 1.4, x, 0, -2.6); for (let i = 0; i < 4; i++) _figure(m, B, x - 1.1 + i * 0.72, 0.12, -2.8, 0.62, Math.PI + Math.sin(i * 3) * 0.5); }
    return m.build();
  },
  watergate(h, w, d, M, D) {
    // Three curling ranges round a garden, eleven storeys of balconies, on the plan as surveyed. (The model made for it was
    // a freer shape: two of its wings stood in the lanes of Virginia Avenue and one in the embassy next door.)
    const m = new LK.Massing(), W = _mat(0xc6c0b2, 0.8), G = _mat(0x28323a, 0.3), C = _mat(0x5d666a, 0.5), R = _mat(0x8f8a80, 0.95);
    let P = WATERGATE; let A = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; }
    if (A > 0) P = P.slice().reverse(); // (so that every wall looks out)
    const n = P.length, E = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]; });
    const IN = 0.24, I = P.map((p, i) => { const e = E[(i + n - 1) % n], f = E[i], x = e[0] + f[0], z = e[1] + f[1], k = IN / Math.max(0.55, (x * x + z * z) / 2); return [p[0] - x * k, p[1] - z * k]; }); // (the glass, behind the balconies)
    const F = 11, fh = h / F, bands = [], glass = [], piers = [], lit = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = P[i], b = P[j], c = I[i], e = I[j], wall = (p, q, y0, y1) => [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]];
      glass.push(wall(c, e, 0, h));
      for (let k = 1; k <= F; k++) {
        const y0 = k * fh - 0.2 * fh, y1 = Math.min(h + 0.12, k * fh + 0.24 * fh);
        bands.push(wall(a, b, y0, y1), [[c[0], y0, c[1]], [e[0], y0, e[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]], [[a[0], y1, a[1]], [b[0], y1, b[1]], [e[0], y1, e[1]], [c[0], y1, c[1]]]);
      }
      const [nx, nz, l] = E[i], bays = Math.max(1, Math.round(l / 1.1)), at = (t, o) => [c[0] + (e[0] - c[0]) * t + nx * o, c[1] + (e[1] - c[1]) * t + nz * o];
      for (let q = 0; q < bays; q++) {
        const t = 0.09 / l; piers.push(wall(at(q / bays, 0.03), at(q / bays + t * 1.6, 0.03), 0, h));
        for (let k = 0; k < F; k++) if (Math.abs(Math.sin((i * 31 + q * 7 + k * 13) * 12.9898) * 43758.5453 % 1) < 0.2) lit.push(wall(at((q + 0.25) / bays, 0.015), at((q + 0.8) / bays, 0.015), k * fh + 0.02, (k + 0.8) * fh));
      }
    }
    m.add(G, _quads(glass), 0, 0, 0); m.add(W, _quads(bands), 0, 0, 0); m.add(W, _quads(piers), 0, 0, 0); m.add(C, _quads(lit), 0, 0, 0);
    _slab(m, R, I, h - 0.05);
    // (lift houses along the ranges, where the roof is wide enough)
    const ring = [...P, P[0]], put = [];
    for (let x = -w / 2; x < w / 2; x += 0.8) for (let z = -d / 2; z < d / 2; z += 0.8) {
      if (!LK.pointInPoly(x, z, P) || LK.distToPolyline(x, z, ring) < 1.7 || put.some((q) => Math.hypot(q[0] - x, q[1] - z) < 7)) continue;
      put.push([x, z]); m.box(put.length % 2 ? W : R, 2, 0.9, 1.5, x, h - 0.1, z, put.length * 0.7);
    }
    return m.build();
  },
  usip(h, w, d, M, D) {
    // Offices of pale stone and glass round an atrium, under two white wings
    const m = new LK.Massing(), G = _mat(0x5c7686, 0.22, 0.2), S = _mat(0xddd8cc, 0.8), eave = h * 0.66, fl = eave / 5;
    const block = (bw, bd, x, z) => {
      for (let i = 0; i < 5; i++) { m.box(S, bw, fl * 0.42, bd, x, i * fl, z); m.box(G, bw * 0.985, fl * 0.58, bd * 0.985, x, i * fl + fl * 0.42, z); }
      m.box(S, bw * 1.01, 0.12, bd * 1.01, x, eave, z);
      const n = Math.round(bw / 0.62), k = Math.round(bd / 0.62);
      for (let i = 0; i <= n; i++) for (const e of [-1, 1]) m.box(S, 0.12, eave, 0.07, x - bw / 2 + i * bw / n, 0, z + e * bd / 2);
      for (let i = 0; i <= k; i++) for (const e of [-1, 1]) m.box(S, 0.07, eave, 0.12, x + e * bw / 2, 0, z - bd / 2 + i * bd / k);
    };
    block(w * 0.4, d * 0.9, -w * 0.29, -d * 0.02); block(w * 0.4, d * 0.62, w * 0.29, -d * 0.14); m.box(G, w * 0.2, eave * 1.02, d * 0.66, 0, 0, -d * 0.1);
    const wing = (x0, x1, z0, z1, y, rise, lean) => {
      const q = [], U = 10, V = 5, p = (u, v, o) => [x0 + (x1 - x0) * u, y + rise * Math.sin(Math.PI * (0.12 + 0.76 * u)) * (0.55 + 0.45 * Math.sin(Math.PI * (0.2 + 0.6 * v))) + lean * v + o, z0 + (z1 - z0) * v + (z1 > z0 ? 1 : -1) * 0.7 * Math.sin(Math.PI * u) * (v - 0.5) * 2];
      for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i / U, b = (i + 1) / U, c = j / V, e = (j + 1) / V; q.push([p(a, e, 0.08), p(b, e, 0.08), p(b, c, 0.08), p(a, c, 0.08)], [p(a, c, 0), p(b, c, 0), p(b, e, 0), p(a, e, 0)]); }
      for (let i = 0; i < U; i++) { const a = i / U, b = (i + 1) / U; q.push([p(a, 1, 0), p(b, 1, 0), p(b, 1, 0.08), p(a, 1, 0.08)], [p(b, 0, 0), p(a, 0, 0), p(a, 0, 0.08), p(b, 0, 0.08)]); }
      m.add(_mat(0xeceae4, 0.45), _quads(q), 0, 0, 0);
    };
    wing(-w * 0.52, w * 0.12, -d * 0.3, d * 0.5, eave + 0.05, h * 0.22, 0.25); wing(-w * 0.08, w * 0.52, -d * 0.48, d * 0.2, eave + 0.1, h * 0.26, -0.1);
    return m.build();
  },
  african_art_museum(h, w, d, M, D) { return _pavilion(h, w, d, D, true); },
  asian_art_museum(h, w, d, M, D) { return _pavilion(h, w, d, D, false); },
};
/** The garden pavilions over the Smithsonian's two museums under ground: six round domes on the one, six pyramids on the other. */
function _pavilion(h, w, d, D, round) {
  const m = new LK.Massing(), S = _mat(round ? 0xa98d80 : 0x9d9c97, 0.75), C = _mat(0x6f9484, 0.6, 0.2), b = h * 0.68;
  m.box(S, w, b, d); m.box(D.granite, w * 1.03, 0.1, d * 1.03, 0, b); m.box(D.granite, w * 1.02, 0.12, d * 1.02);
  for (let i = 0; i < 3; i++) for (const e of [-1, 1]) {
    const x = (i - 1) * w * 0.31, z = e * d * 0.23, r = w * 0.14;
    if (round) m.add(C, new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, b + 0.1, z, 0, 0, 0, 1, (h - b - 0.1) / r, 1);
    else m.add(C, new THREE.ConeGeometry(r * 1.42, h - b - 0.1, 4).rotateY(Math.PI / 4), x, b + 0.1 + (h - b - 0.1) / 2, z);
    m.box(D.bronzeDark, w * 0.13, b * 0.62, d * 1.01, x, 0.12, 0);
  }
  m.box(D.bronzeDark, w * 1.01, b * 0.62, d * 0.2, 0, 0.12, d * 0.24); m.box(D.bronzeDark, w * 1.01, b * 0.62, d * 0.2, 0, 0.12, -d * 0.24);
  return m.build();
}
