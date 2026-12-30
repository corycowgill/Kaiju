// Washington's small memorials, which have no model of their own: each was one grey slab with a box on it, whatever it was.
// (The rest are in dcMonuments.js.) Built from the same few solids as the other stand-ins (chicago.js Massing: a draw a material), at the size they are in life.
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
    const m = new LK.Massing(), L = D.limestone, T = _mat(0x989ea2, 0.6, 0.25);
    for (const e of [-1, 1]) m.cyl(L, 0.52, 0.54, h, 20, e * (w / 2 - 0.55), 0, -d * 2.6);
    for (let i = 0; i < 6; i++) m.cyl(L, 0.48, 0.5, h * 0.98, 18, -w * 0.42 + i * w * 0.168, 0, 0.1);
    m.box(T, w * 0.9, h * 0.74, 0.05, 0, h * 0.2, -0.5);
    // (the cliffs of Pointe du Hoc, woven darker into it)
    const cliff = (x) => 0.42 + 0.16 * Math.sin(x * 5.1) + 0.09 * Math.sin(x * 13 + 1), N = 22, q = [];
    for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, X = (t) => (t - 0.5) * w * 0.88, y0 = h * 0.22; q.push([[X(b), y0, -0.54], [X(a), y0, -0.54], [X(a), y0 + h * 0.7 * cliff(a), -0.54], [X(b), y0 + h * 0.7 * cliff(b), -0.54]]); }
    m.add(_mat(0x777d82, 0.65, 0.2), _quads(q), 0, 0, 0);
    for (const x of [-w * 0.2, w * 0.14]) { m.box(L, 3.4, 1.0, 0.5, x, 0, -2.2); m.box(L, 3.8, 0.12, 1.4, x, 0, -2.6); } // (the general and his soldiers are wanting)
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
};
