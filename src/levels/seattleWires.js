// The wires over Seattle's streets: one over each streetcar track, a pair over each way of the trolleybuses' streets, hung from wires
// across the street between poles at both kerbs. A set (its poles, its wires to the next) is a thing of its own and comes down when it
// is trodden on. Units: .2 u a metre. +X east, -Z north.
import { METAL } from './seattleParkKit.js';
import { sampler } from './seattleRails.js';

const POLE = 0x3a4247, WIRE = 0x2a2d30;
export const WIRE_Y = 1.78;
const wire = (b, p, q, y0, y1 = y0, w = 0.011) => {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l * w, nz = (q[0] - p[0]) / l * w;
  b.quad(WIRE, [p[0], y0 - w, p[1]], [q[0], y1 - w, q[1]], [q[0], y1 + w, q[1]], [p[0], y0 + w, p[1]]).quad(WIRE, [q[0], y1 - w, q[1]], [p[0], y0 - w, p[1]], [p[0], y0 + w, p[1]], [q[0], y1 + w, q[1]]);
  b.quad(WIRE, [q[0] - nx, y1, q[1] - nz], [q[0] + nx, y1, q[1] + nz], [p[0] + nx, y0, p[1] + nz], [p[0] - nx, y0, p[1] - nz]);
};
const lengthOf = (P) => P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);

/** A street's pieces within the box, joined end to end. */
export function streetLine(streets, name, x0, z0, x1, z1) {
  const own = streets.filter((r) => r.name === name).map((r) => r.points.filter((p) => p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1)).filter((p) => p.length > 1), out = [], meet = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4;
  while (own.length) {
    let c = own.pop().slice();
    for (let i = 0; i < own.length; i++) {
      const o = own[i], r = [...o].reverse(), a = c[0], b = c[c.length - 1];
      if (meet(b, o[0])) c = [...c, ...o.slice(1)]; else if (meet(b, r[0])) c = [...c, ...r.slice(1)]; else if (meet(a, r[0])) c = [...o, ...c.slice(1)]; else if (meet(a, o[0])) c = [...r, ...c.slice(1)]; else continue;
      own.splice(i, 1); i = -1;
    }
    out.push(c);
  }
  return out;
}

// the trolleybuses' streets, and those of the streetcars that need poles: the name, the part of it
const BUS = [['3rd Avenue', -110, -190, 185, 165], ['Pike Street', 45, -140, 190, -20], ['Pine Street', 45, -150, 185, -45], ['James Street', 160, 90, 292, 140], ['Queen Anne Avenue North', -260, -444, -150, -300], ['1st Avenue North', -250, -444, -150, -260], ['South Jackson Street', 205, 204, 292, 210]];
const TRAM = [['Westlake Avenue', 50, -240, 80, -112], ['Westlake Avenue North', 50, -392, 70, -225], ['Terry Avenue North', 74, -388, 86, -270], ['Fairview Avenue North', 118, -440, 172, -386]];

/** streets: [{ name, width, points }]; tracks: the streetcars' lines; onRoad(x, z, by); ok(x, z): free of houses. */
export function hangWires({ beds, lite, streets, tracks, onRoad, ok }) {
  let n = 0;
  const strung = (P, off, half, step) => {
    const L = sampler(P), m = Math.max(1, Math.round(L.total / step)), pts = [];
    for (let i = 0; i <= m; i++) { const d = i * L.total / m, p = L.at(d, [0, 0, 0]), q = L.at(d + 0.5, [0, 0, 0]), r = L.at(d - 0.5, [0, 0, 0]), l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1; pts.push([p[0], p[1], -(q[1] - r[1]) / l, (q[0] - r[0]) / l]); }
    pts.forEach(([x, z, nx, nz], i) => {
      const E = [-1, 1].map((s) => { for (const k of [half, half + 0.35, half + 0.8]) { const X = x + nx * s * k, Z = z + nz * s * k; if (!onRoad(X, Z, 0.1) && ok(X, Z)) return [X, Z]; } return null; }); n++;
      beds.piece(x, z, 0.9, (b) => {
        if (E[0] || E[1]) wire(b, E[0] || [x - nx * half, z - nz * half], E[1] || [x + nx * half, z + nz * half], WIRE_Y + 0.12);
        if (i < m) for (const o of off) { const [X, Z, ux, uz] = pts[i + 1]; wire(b, [x + nx * o, z + nz * o], [X + ux * o, Z + uz * o], WIRE_Y); }
        if (!lite) for (const o of off) b.box(WIRE, 0.02, 0.14, 0.02, x + nx * o, WIRE_Y, z + nz * o);
      });
      for (const p of E) if (p) beds.piece(p[0], p[1], 0.25, (b) => b.at(p[0], 0.03, p[1], 0, () => { b.cyl(POLE, 0.055, 0.065, 0.16, 6).limb(POLE, [0, 0.1, 0], [0, WIRE_Y + 0.3, 0], 0.036, 0.026, 5); }));
    });
  };
  for (const [name, ...box] of lite ? BUS.slice(0, 1) : BUS) for (const P of streetLine(streets, name, ...box)) if (lengthOf(P) > 12) { const w = streets.find((r) => r.name === name).width; strung(P, w > 4 ? (name === '3rd Avenue' ? [-2.32, -2.16, 2.16, 2.32] : [-1.77, -1.61, 1.61, 1.77]) : [-0.86, -0.72, 0.72, 0.86], w / 2 + 0.32, 8.5); }
  for (const [name, ...box] of TRAM) for (const P of streetLine(streets, name, ...box)) if (lengthOf(P) > 9) strung(P, [], streets.find((r) => r.name === name).width / 2 + 0.32, 9);
  for (const P of tracks) for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.3) continue; const k = Math.ceil(l / 9); for (let j = 0; j < k; j++) { const A = [p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k], B = [p[0] + (q[0] - p[0]) * (j + 1) / k, p[1] + (q[1] - p[1]) * (j + 1) / k]; beds.piece((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0.9, (b) => wire(b, A, B, WIRE_Y - 0.04)); } }
  // (over the light rail: masts between its tracks, an arm to each)
  for (let z = 363; z < 440; z += 7) if (z < 374 || z > 400) beds.piece(230.2, z, 0.4, (b) => { const x = z > 420 ? 229.6 - (z - 420) * 0.09 : 230.27; b.limb(METAL + 0x8f979a, [x, 0.03, z], [x, 1.62, z], 0.05, 0.035, 6).box(METAL + 0x8f979a, 2.6, 0.03, 0.03, x, 1.42, z); for (const s of [-1.19, 1.19]) if (z < 433) wire(b, [x + s, z], [x + s, z + 7], 1.36); });
  return n;
}
