// San Francisco on rails and under wires: the cable cars of Powell, Hyde, Mason and California Streets with their turntables, the F
// line's streetcars and the light rail in the waterfront's reserve, the trolley coaches, and what all of them need: the rails and
// the slot of the cable, the reserve with its setts and palms, platforms, poles and wires, the tower that watches the crossing.
// Tracks, stops and wires from OpenStreetMap (assets/levels/sf_streets.json). Units: .2 u a metre; +X east, -Z north.
import * as THREE from 'three';
import { drape, trackAhead } from '../groundStand.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { Paint, sfStone, smooth } from './sfPaint.js';
import { lineFinder } from './sfStreets.js';
import { lightAt } from './signals.js';
import { layStation, trainLines } from './sfStation.js';

const TABLES = { powell: [-56.4, 183.3], hyde: [-294.4, -311.8], mason: [-189.05, -271.2] }, TABLE_R = 1.56;
const WIRE_Y = 1.78, RAIL_Y = 0.085, BED_Y = 0.1, TAU = Math.PI * 2, TEAL = smooth(0x3d6f6a), GREY = smooth(0xb9bcb6), DARKW = smooth(0x23272a);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Corners taken off a line of points, twice. */
const rounded = (pts, n = 2) => { for (; n; n--) pts = pts.flatMap((p, i) => { if (!i || i === pts.length - 1) return [p]; const a = pts[i - 1], b = pts[i + 1], la = dist(a, p), lb = dist(b, p), k = Math.min(0.25, 1.6 / (la || 1)), q = Math.min(0.25, 1.6 / (lb || 1)); return [[p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k], [p[0] + (b[0] - p[0]) * q, p[1] + (b[1] - p[1]) * q]]; }); return pts; };

/** A stretch of line one runs along: points a unit apart, read by how far along; past its ends it goes straight on. */
class Leg {
  constructor(pts) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i], pts[i - 1]));
    const total = this.total = cum[cum.length - 1], n = Math.max(2, Math.ceil(total)), X = this.X = new Float32Array(n + 1), Z = this.Z = new Float32Array(n + 1); this.n = n; this.step = total / n;
    for (let i = 0, j = 1; i <= n; i++) { const d = i * this.step; while (j < cum.length - 1 && cum[j] < d) j++; const t = Math.max(0, Math.min(1, (d - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1))); X[i] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t; Z[i] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t; }
    this.stops = []; this.lights = []; this.up = null;
  }
  x(d) { const f = d / this.step, i = Math.max(0, Math.min(this.n - 1, Math.floor(f))); return this.X[i] + (this.X[i + 1] - this.X[i]) * (f - i); }
  z(d) { const f = d / this.step, i = Math.max(0, Math.min(this.n - 1, Math.floor(f))); return this.Z[i] + (this.Z[i + 1] - this.Z[i]) * (f - i); }
  lift(d) { if (!this.up) return 0; const f = d / this.step, i = Math.max(0, Math.min(this.n - 1, Math.floor(f))); return this.up[i] + (this.up[i + 1] - this.up[i]) * Math.max(0, Math.min(1, f - i)); }
  get points() { return Array.from(this.X, (x, i) => [x, this.Z[i]]); }
}

/** The lines as closed rounds of legs: where a leg ends there is a table to be turned on, or the map's edge (or a tunnel), or the
 *  car simply goes back the way it came, on the other track. */
function linesOf(J, lite) {
  const R = J.route, T = TABLES, leg = (...parts) => new Leg(rounded(parts.flat()));
  const lines = {
    hyde: { legs: [leg([T.powell], R.hydeOut, [[-283.4, -303.2], [-286.0, -305.9], [-290.0, -308.7]], [T.hyde]), leg([T.hyde], R.hydeIn, [T.powell])], ends: [{ table: 'hyde' }, { table: 'powell' }], cars: [['sf_cable_powell']], n: lite ? 2 : 6, v: 2.3, every: 42, stops: J.cstop },
    mason: { legs: [leg([T.powell], R.masonOut, [T.mason]), leg([T.mason], R.masonIn, [T.powell])], ends: [{ table: 'mason' }, { table: 'powell' }], cars: [['sf_cable_powell']], n: lite ? 1 : 4, v: 2.3, every: 42, stops: J.cstop },
    california: { legs: [leg(R.californiaOut), leg(R.californiaIn, [R.californiaOut[0]])], ends: [{ back: 1 }, { back: 1 }], cars: [['sf_cable_california']], n: lite ? 1 : 5, v: 2.3, every: 42, stops: J.cstop },
    f: { legs: [leg(R.fIn, R.fOut)], ends: [{ gone: 6 }], cars: [['sf_pcc_green'], ['sf_pcc_red'], ['sf_tram_milan'], ['sf_pcc_yellow'], ['sf_pcc_silver'], ['sf_pcc_mint']], n: lite ? 3 : 11, v: 4.2, every: 30, stops: J.fstop },
    metro: { legs: [leg(J.metro[0]), leg(J.metro[1].slice().reverse())], ends: [{ gone: 14 }, { gone: 10 }], cars: [['sf_light_rail_n', '-sf_light_rail_n'], ['sf_light_rail_t', '-sf_light_rail_t'], ['sf_light_rail_n', '-sf_light_rail_n', 'sf_light_rail_n', '-sf_light_rail_n']], n: lite ? 1 : 4, v: 5.2, every: 40, stops: J.mstop },
  };
  // (a train goes out by its own track and comes back by it, the other end first)
  for (const t of trainLines(J, lite)) lines[t.name] = t.still ? { legs: [new Leg(t.out)], ends: [{ back: 1 }], cars: [t.cars], n: 1, v: 0, every: 99, stops: [], still: t.still } : { legs: [new Leg(t.out), new Leg(t.back)], ends: [{ gone: 30 + t.wait }, { back: t.wait }], cars: [t.cars], n: 1, v: 5, every: 99, stops: [], first: t.wait };
  for (const [name, l] of Object.entries(lines)) { l.name = name; l.legs.forEach((g, i) => { g.i = i; g.end = l.ends[i]; g.before = l.ends[(i + l.ends.length - 1) % l.ends.length]; }); }
  return lines;
}

/** A single piece of what stands in the street, put up whether or not there is a road there: a drawing, instanced, that a foot tips over. */
const standing = (scene, lite) => (geometry, x, z, ry, y = 0) => {
  const g = new THREE.Group(), q = new THREE.Mesh(geometry, sfStone()); q.receiveShadow = true; g.add(q); g.position.set(x, y, z); g.rotation.y = ry; g.userData.instance = true; g.userData.instanceTile = lite ? Infinity : 420; if (y) g.userData.floor = y; scene.add(g);
};
const drawing = (draw) => { const a = new Paint(false); draw(a); const g = a.geometry(); g.userData.noTwin = true; return g; };
const once = {}, drawn = (name, draw) => (once[name] ||= drawing(draw));

// ---- drawings (their length along x, the track at +z) ----
const WAVE = smooth(0xa4937a), RIB = smooth(0x7d7060);
function canopy(a, l, w, y) { // a roof that rises and falls like a wave, on posts
  const n = 10, h = (t) => y + 0.13 * Math.sin(t * Math.PI * 1.5 + 0.5); for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, X = (t - 0.5) * l, Y = (u - 0.5) * l; a.face(i % 3 ? WAVE : RIB, [X, h(t), w / 2], [Y, h(u), w / 2], [Y, h(u), -w / 2], [X, h(t), -w / 2]).face(RIB, [X, h(t) - 0.02, -w / 2], [Y, h(u) - 0.02, -w / 2], [Y, h(u) - 0.02, w / 2], [X, h(t) - 0.02, w / 2]); }
  for (const s of [-1, 1]) a.box(GREY, l, 0.02, 0.02, 0, y - 0.02, s * w / 2 * 0.98);
}
const rail = (a, l, h, y, z) => { const c = smooth(0xc9ccc4); for (const u of [h, h * 0.5]) a.box(c, l, 0.022, 0.022, 0, y + u - 0.022, z); for (let i = 0; i <= Math.round(l / 0.75); i++) a.box(c, 0.022, h, 0.022, -l / 2 + i * l / Math.round(l / 0.75), y, z); };
const platform = (l, w, h, roof) => (a) => {
  a.box(0x8b7a6c, l, h, w, 0, 0, 0).box(0xc9c4b6, l + 0.02, 0.03, 0.05, 0, h - 0.028, w / 2 - 0.02).box(smooth(0xd8b13a), l, 0.006, 0.1, 0, h, w / 2 - 0.11);
  for (const s of [-1, 1]) a.face(0x8b7a6c, [s * l / 2, h, s * w / 2], [s * (l / 2 + h * 3.2), 0.01, s * w / 2], [s * (l / 2 + h * 3.2), 0.01, -s * w / 2], [s * l / 2, h, -s * w / 2]);
  for (const s of [-1, 1]) a.at(s * l * 0.33, 0, 0, 0, (b) => rail(b, l * 0.3, 0.33, h, -w / 2 + 0.03));
  for (const x of [-roof * 0.3, roof * 0.3]) a.cyl(GREY, 0.025, 0.03, 0.95, 8, x, h, -w * 0.18, { open: 1 }); a.at(0, h, -w * 0.05, 0, (b) => canopy(b, roof, w * 1.15, 1.0)); a.box(GREY, roof * 0.5, 0.02, 0.13, 0, h + 0.15, -w * 0.2).box(GREY, 0.02, 0.15, 0.1, -roof * 0.18, h, -w * 0.2).box(GREY, 0.02, 0.15, 0.1, roof * 0.18, h, -w * 0.2);
  a.cyl(DARKW, 0.016, 0.02, 0.86, 6, l * 0.42, h, -w * 0.2, { open: 1 }).box(smooth(0xb23a2e), 0.2, 0.2, 0.025, l * 0.42, h + 0.7, -w * 0.2).box(smooth(0xeae6da), 0.13, 0.05, 0.03, l * 0.42, h + 0.79, -w * 0.2);
};
const mast = (a) => { // the reserve's: an arm out over each track, a pair of lanterns under a finial
  a.lathe(TEAL, [[0.085, 0], [0.085, 0.09], [0.05, 0.18], [0.034, 0.3], [0.026, 2.3], [0.045, 2.33], [0.02, 2.42], [0, 2.5]], 8); a.box(TEAL, 0.022, 0.03, 1.62, 0, 1.95).limb(TEAL, [0, 2.2, 0], [0, 1.97, 0.72], 0.008, 0.008, 4).limb(TEAL, [0, 2.2, 0], [0, 1.97, -0.72], 0.008, 0.008, 4);
  a.box(TEAL, 0.62, 0.025, 0.025, 0, 2.18); for (const s of [-1, 1]) a.lathe(TEAL, [[0.0, 0.13], [0.06, 0.09], [0.075, 0.04], [0.07, 0]], 8, s * 0.31, 2.05).lathe('lit', [[0, -0.1], [0.045, -0.08], [0.062, 0]], 8, s * 0.31, 2.05).box(DARKW, 0.012, 0.16, 0.012, 0, 1.79, s * 0.7);
};
const post = (a) => a.lathe(smooth(0x59635f), [[0.05, 0], [0.034, 0.1], [0.022, 2.12], [0, 2.16]], 6);

/** Rails, the reserve, stops, poles and wires, tables. c: sf.js's hand-over (roads, streets, addBatch, D, M, ..); kit: the parks' (sfParks.js), whose
 *  meshes these things share. Returns what the cars need. */
export function layTransit(c, kit) {
  const { scene, world, J, roads, addBatch, D, M, lite, animators, runs, inB, shut } = c, { hard, flat, place } = kit, stand = standing(scene, lite), R = J.reserve;
  const lines = linesOf(J, lite), line = lineFinder(R), onBed = (x, z, pad = 0) => { const q = line.at(x, z, 4); return !!q && q.a < R[q.i][2] - 0.02 + pad && runs.some(([a, b]) => q.i >= a && q.i < b); };
  const clipped = (pts) => { const out = []; let run = []; for (const p of pts) { if (inB(p) && !shut(p[0], p[1])) run.push(p); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; };

  // ---- the reserve: setts between two kerbs, cut through where a street crosses ----
  const kerbTop = [[], [], []], bed = [];
  for (const [a, b] of runs) {
    const P = R.slice(a, b + 1), nrm = P.map((p, i) => { const q = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 1)], l = dist(q, r) || 1; return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; }), at = (i, o) => [P[i][0] + nrm[i][0] * o, P[i][1] + nrm[i][1] * o];
    const pos = [], uv = [], idx = []; let s = 0;
    P.forEach((p, i) => { if (i) s += dist(p, P[i - 1]); const w = p[2] - 0.1; for (const o of [-w, w]) { const q = at(i, o); pos.push(q[0], BED_Y, q[1]); uv.push(s / 1.5, o / 1.5); } if (i) { const v = i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); } });
    bed.push(LK.geom(pos, uv, idx));
    const [kp, ku, ki] = kerbTop, quad = (A, B, C, E) => { const v = kp.length / 3; for (const q of [A, B, C, E]) { kp.push(...q); ku.push(q[0] / 2, (q[2] + q[1]) / 2); } ki.push(v, v + 1, v + 2, v, v + 2, v + 3); }, H = BED_Y + 0.012;
    for (const e of [-1, 1]) for (let i = 1; i < P.length; i++) { const w0 = P[i - 1][2], w1 = P[i][2], o0 = at(i - 1, e * w0), o1 = at(i, e * w1), n0 = at(i - 1, e * (w0 - 0.13)), n1 = at(i, e * (w1 - 0.13)), y = (p, h) => [p[0], h, p[1]]; if (e > 0) { quad(y(n0, H), y(o0, H), y(o1, H), y(n1, H)); quad(y(o0, H), y(o0, 0.04), y(o1, 0.04), y(o1, H)); } else { quad(y(n1, H), y(o1, H), y(o0, H), y(n0, H)); quad(y(o1, H), y(o1, 0.04), y(o0, 0.04), y(o0, H)); } }
    for (const i of [0, P.length - 1]) { const w = P[i][2], f = i ? 1 : -1, A = at(i, -w * f), B = at(i, w * f); quad([A[0], H, A[1]], [A[0], 0.04, A[1]], [B[0], 0.04, B[1]], [B[0], H, B[1]]); }
    // (the yellow edge of the carriageways beside it)
    for (const e of [-1, 1]) flat.add(smooth(0xc79a2c), LK.ribbon(P.map((p, i) => at(i, e * (p[2] + 0.14))), -0.03, 0.03, 0.071));
  }
  if (bed.length) { addBatch(mergeGeometries(bed, false), kit.P.brick); addBatch(LK.geom(...kerbTop), M.curb); }

  // ---- rails and the slot between them ----
  const steel = [], strip = [];
  for (const [kind, list] of Object.entries(J.track)) {
    if (kind === 'rail') continue; // (the railway's: sfStation.js)
    const g = (kind === 'cable' ? 1.07 : 1.435) * 0.331 / 2;
    for (const t of list) for (const run of clipped(t)) {
      const pts = rounded(run); // (on the reserve they lie on it, in the street in the street)
      let part = [pts[0]], up = onBed(...pts[0]); const flush = () => { if (part.length > 1) { const y = up ? BED_Y + 0.014 : RAIL_Y; for (const o of kind === 'cable' ? [-g, 0, g] : [-g, g]) steel.push(LK.ribbon(part, o - (o ? 0.022 : 0.014), o + (o ? 0.022 : 0.014), y)); if (kind === 'cable') strip.push(LK.ribbon(part, -g - 0.09, g + 0.09, 0.0605)); } };
      const byTable = (x, z, r) => Object.values(TABLES).some((t) => Math.hypot(t[0] - x, t[1] - z) < r);
      const fine = pts.flatMap((p, i) => { if (!i) return [p]; const q = pts[i - 1], l = dist(p, q), n = Math.max(1, Math.ceil(l / (byTable((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, l / 2 + 2) ? 0.2 : 3))); return Array.from({ length: n }, (_, k) => [q[0] + (p[0] - q[0]) * (k + 1) / n, q[1] + (p[1] - q[1]) * (k + 1) / n]); });
      for (const p of fine.slice(1)) { if (byTable(p[0], p[1], TABLE_R + 0.08)) { flush(); part = []; continue; } const u = onBed(...p); part.push(p); if (u !== up) { flush(); part = [p]; up = u; } } flush();
    }
  }
  if (steel.length) addBatch(mergeGeometries(steel, false), D.steelDark, false);
  for (const g of strip) flat.add(smooth(0x6f6d68), g);

  // ---- where they stop ----
  const placed = [], near = (x, z, r) => placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < r);
  const F1 = drawn('fstop', platform(4.6, 0.5, 0.075, 2.7)), F2 = drawn('island', platform(4.6, 0.42, 0.075, 2.3)), F3 = drawn('ferry', platform(7.4, 0.52, 0.075, 6.6)), N1 = drawn('metro', platform(7.0, 0.5, 0.28, 3.4));
  for (const l of Object.values(lines)) for (const leg of l.legs) {
    leg.up = Float32Array.from(leg.X, (x, i) => (onBed(x, leg.Z[i]) ? BED_Y + 0.014 : RAIL_Y) - 0.05);
    const f = lineFinder(leg.points), found = []; for (const p of l.stops) { const q = f.at(p[0], p[1], 0.75); if (q && q.s > 6 && q.s < leg.total - 7) found.push(q.s); }
    found.sort((a, b) => a - b); for (const s of found) if (!leg.stops.length || s - leg.stops[leg.stops.length - 1] > l.every * 0.6) leg.stops.push(s);
    for (const s of leg.stops) {
      const x = leg.x(s), z = leg.z(s), dx = leg.x(s + 0.5) - leg.x(s - 0.5), dz = leg.z(s + 0.5) - leg.z(s - 0.5), h = Math.hypot(dx, dz) || 1, rx = -dz / h, rz = dx / h; // (doors on the right)
      if (shut(x, z) || !inB([x, z])) continue;
      if (l.name === 'f' || l.name === 'metro') { const o = 0.79, X = x + rx * o, Z = z + rz * o; if (near(X, Z, 7)) continue; placed.push([X, Z]); stand(l.name === 'metro' ? N1 : !onBed(x, z) ? F2 : Math.hypot(x - 184, z + 48) < 14 ? F3 : F1, X, Z, Math.atan2(-rx, -rz), onBed(x, z) ? BED_Y : 0.045); }
      else for (const back of [0, 2, 4, 6, 8]) { // (its sign on the pavement: before the corner, if the stop is in the crossing)
        const X = x - dx / h * back, Z = z - dz / h * back, r = c.roadAt(X, Z, dx / h, dz / h), o = r ? r.half + 0.3 + r.off : 1.6, sx = X + rx * o, sz = Z + rz * o; if (c.streets.on(sx, sz, 0.05)) continue; kit.put('sf_cable_car_stop_sign', sx, sz, Math.atan2(dx, dz), 0.86); break;
      }
    }
  }

  // ---- poles and wires ----
  const wires = new Wires(), span = (x, z, rx, rz, l, r, ys) => { if (shut(x, z) || !inB([x, z])) return; wires.add([[x + rx * l, 2.06, z + rz * l], ...ys, [x + rx * r, 2.06, z + rz * r]], 0.006); };
  { const MAST = drawn('mast', mast); let s0 = -9; for (const [a, b] of runs) for (let i = a + 1; i < b; i++) { const s = line.cum[i]; if (R[i][2] > 2.05 || s - s0 < 8.4) continue; s0 = s; stand(MAST, R[i][0], R[i][1], Math.atan2(-(R[i + 1][1] - R[i - 1][1]), R[i + 1][0] - R[i - 1][0]), BED_Y); } }
  const POST = drawn('post', post);
  for (const name of ['f', 'metro']) for (const leg of lines[name].legs) {
    let last = -9; const pts = leg.points; for (let i = 0; i + 6 < pts.length; i += 6) if (!shut(...pts[i]) && !(name === 'metro' && i < 8 && leg.i === 0)) wires.add([[pts[i][0], WIRE_Y, pts[i][1]], [pts[i + 6][0], WIRE_Y, pts[i + 6][1]]]);
    if (name === 'f') for (let i = 3; i + 3 < pts.length; i++) { const [x, z] = pts[i]; if (i - last < 9 || onBed(x, z, 1)) continue; const h = dist(pts[i - 1], pts[i + 1]) || 1, dx = (pts[i + 1][0] - pts[i - 1][0]) / h, dz = (pts[i + 1][1] - pts[i - 1][1]) / h, r = c.roadAt(x, z, dx, dz); if (!r) continue; last = i; const w = r.half + 0.25, o = r.off; if (near(x - dz * (w + o), z + dx * (w + o), 2.8)) continue; span(x, z, -dz, dx, -w * 0.02, w + o, [[x, 1.86, z]]); if (!/^Market/.test(r.name)) stand(POST, x - dz * (w + o), z + dx * (w + o), 0, 0.04); }
  }
  // (the trolley coaches': two pairs, one over each way's lane; one over a street that runs one way)
  // (pieces of one street end to end first, and at each bend the wires of the next stretch take up those of the last: nothing hangs loose)
  for (const { pts } of LK.chainRoads(J.wires.map((points) => ({ points, width: 1, kind: 'wire' })))) for (const run of clipped(pts)) {
    const seg = []; for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], l = dist(a, b), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (l < 0.4 && i + 1 < run.length) { run.splice(i, 1); i--; continue; } if (l < 0.4) continue;
      const r = c.roadAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz), H = r ? r.half : 3, o0 = r ? r.off : 0, ways = r?.way ? [r.way * (H - 1.5)] : [-(H - 1.3), H - 1.3];
      const at = (p, o) => [p[0] - dz * (o0 + o), p[1] + dx * (o0 + o)], wire = ways.flatMap((o) => [-0.075, 0.075].map((e) => ({ e, o: o0 + o, a: at(a, o + e), b: at(b, o + e) }))); seg.push({ a, l, dx, dz, H, o0, ways, wire });
    }
    for (let i = 0; i + 1 < seg.length; i++) { const A = seg[i].wire, C = seg[i + 1].wire, like = (w, L) => L.reduce((q, v) => (v.e === w.e && (!q || Math.abs(v.o - w.o) < Math.abs(q.o - w.o)) ? v : q), null); for (const w of C) { const v = like(w, A); w.a = [(v.b[0] + w.a[0]) / 2, (v.b[1] + w.a[1]) / 2]; } for (const v of A) v.b = like(v, C).a; }
    for (const { a, l, dx, dz, H, o0, ways, wire } of seg) {
      const n = Math.max(1, Math.round(l / 9)); for (const { a: p, b: q } of wire) for (let k = 0; k < n; k++) wires.add([k / n, (k + 1) / n].map((t) => [p[0] + (q[0] - p[0]) * t, WIRE_Y, p[1] + (q[1] - p[1]) * t]));
      if (l > 5) for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[0] + dx * l * t - dz * o0, z = a[1] + dz * l * t + dx * o0; span(x, z, -dz, dx, -H - 0.25, H + 0.25, ways.map((o) => [x - dz * o, 1.84, z + dx * o])); }
    }
  }
  layStation(c, kit, wires);
  wires.build(scene, world, c.K);

  // ---- the tables the cable cars are turned on, by hand ----
  const tables = {}, ring = (a) => {
    const r = TABLE_R, wood = [0x7b6148, 0x6d553f, 0x85694d].map(smooth); a.cyl(smooth(0x3f4447), r + 0.1, r + 0.1, 0.065, 32); for (let i = 0; i < 17; i++) { const v = -r + (i + 0.5) * r * 2 / 17, w = Math.sqrt(Math.max(0, r * r - v * v)) * 0.985; a.box(wood[(i * 5) % 3], w * 2, 0.012, r * 2 / 17 * 0.94, 0, 0.062, v); }
    for (const o of [-0.177, 0.177]) a.box(smooth(0x4b5154), 0.05, 0.016, r * 1.97, o, 0.072); a.box(smooth(0x24282a), 0.03, 0.014, r * 1.9, 0, 0.072); a.lathe(smooth(0x8d9396), [[r, 0.076], [r + 0.045, 0.082], [r + 0.1, 0.07]], 32);
  };
  for (const [k, [x, z]] of Object.entries(TABLES)) {
    const leg = lines[k === 'powell' ? 'hyde' : k].legs[k === 'powell' ? 1 : 0], T = leg.total, ry = Math.atan2(leg.x(T) - leg.x(T - 1.6), leg.z(T) - leg.z(T - 1.6)), t = { x, z, ry, busy: null, mesh: null, b: null };
    t.b = place('cable car turntable', x, z, ry, [3, 3, 0.09], ring, { hp: 160, soft: false, tint: 0x7b6148, own: (q) => { t.mesh = q; } }); tables[k] = t;
    // (posts and a chain round it, open to the street the cars come by)
    if (!shut(x, z)) for (let i = 0; i < 14; i++) { const e = i / 14 * TAU + 0.22, off = Math.abs(Math.atan2(Math.sin(e - ry - Math.PI), Math.cos(e - ry - Math.PI))); if (off < 0.62) continue; const px = x + Math.sin(e) * 1.95, pz = z + Math.cos(e) * 1.95; hard.piece(px, pz, 0.16, e, (a) => { a.cyl(smooth(0x6b3a26), 0.03, 0.036, 0.34, 7).ball(smooth(0xc79a4a), 0.04, 0, 0.36, 0); a.box(smooth(0x33383a), 0.86, 0.012, 0.012, 0.43, 0.27); }, 0.03); }
  }
  // the tower at Powell and California, from which the cars are given the crossing
  let tw = [-83.4, 21.2]; for (let r = 0; r < 9 && c.streets.on(tw[0], tw[1], 0.42); r += 0.25) for (let e = 0; e < 24; e++) { const q = [-83.4 + Math.sin(e / 24 * TAU) * r, 21.2 + Math.cos(e / 24 * TAU) * r]; if (!c.streets.on(q[0], q[1], 0.42)) { tw = q; break; } } // (on the corner, not in the crossing: the streets here are wider than the city's)
  place('cable car crossing tower', tw[0], tw[1], 0.155, [0.75, 0.75, 1.72], (a) => {
    const g = smooth(0x24483c), cr = smooth(0xd9d0b2); a.box(g, 0.5, 0.86, 0.5).box(cr, 0.62, 0.04, 0.62, 0, 0.86).box(g, 0.6, 0.2, 0.6, 0, 0.9).box('glass', 0.56, 0.3, 0.56, 0, 1.1); for (const s of [-1, 1]) for (const e of [-1, 1]) a.box(cr, 0.045, 0.32, 0.045, s * 0.285, 1.09, e * 0.285); for (const s of [-1, 1]) a.box(cr, 0.03, 0.3, 0.02, 0, 1.1, s * 0.285).box(cr, 0.02, 0.3, 0.03, s * 0.285, 1.1);
    a.box(cr, 0.7, 0.04, 0.7, 0, 1.4).hip(g, 0.74, 0.74, 0.22, 0, 1.44, 0); a.box(cr, 0.22, 0.52, 0.012, 0, 0.1, 0.252); for (const [x, c0] of [[-0.12, 0x9a2a22], [0.12, 0x2f8a4a]]) a.ball(smooth(c0), 0.035, x, 1.02, 0.31);
  }, { hp: 60, name: 'Cable Car Crossing Tower', tint: 0x24483c });
  // the mouth of the tunnel the light rail comes out of
  { const L0 = lines.metro.legs[0], L1 = lines.metro.legs[1], x = (L0.x(0) + L1.x(L1.total)) / 2, z = (L0.z(0) + L1.z(L1.total)) / 2, ry = Math.atan2(L0.x(3) - L0.x(0), L0.z(3) - L0.z(0)), at = (d) => [x + Math.sin(ry) * d, z + Math.cos(ry) * d], conc = 0xa7a49a;
    place('light rail portal', ...at(-1.9), ry, [2.7, 4.2, 1.55], (a) => { a.box(conc, 2.7, 1.32, 4.0, 0, 0, -0.1).box(smooth(0x0b0d0e), 2.3, 1.18, 0.02, 0, 0, 1.905).box(conc, 0.2, 1.4, 0.4, -1.25, 0, 1.9).box(conc, 0.2, 1.4, 0.4, 1.25, 0, 1.9).box(0xb9b6aa, 2.8, 0.26, 0.42, 0, 1.24, 1.9); a.at(0, 1.32, 0, 0, (b) => { for (const s of [-1, 1]) { b.box(smooth(0x7f8886), 0.02, 0.34, 3.9, s * 1.3, 0, -0.1); } b.box(smooth(0x7f8886), 2.6, 0.34, 0.02, 0, 0, -2.05).box(smooth(0x5b7f4f), 2.3, 0.06, 3.5, 0, 0, -0.2); }); for (const s of [-1, 1]) a.box(smooth(0xd8b13a), 0.05, 0.9, 0.01, s * 1.25, 0.2, 2.105); }, { hp: 260, name: 'Light Rail Tunnel', y0: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const [px, pz] = at(0.7 + i * 1.1), h = 0.62 - i * 0.085; hard.piece(px + Math.cos(ry) * s * 1.3, pz - Math.sin(ry) * s * 1.3, 0.55, ry + Math.PI / 2, (a) => a.box(conc, 1.11, h, 0.12).box(0xb9b6aa, 1.12, 0.03, 0.17, 0, h), BED_Y - 0.03); } }
  return { lines, tables, placed, near };
}

/** Wires: hanging pieces in tiles, not drawn from far away; the piece a foot or a blast reaches comes down on the street. */
class Wires {
  constructor() { this.tiles = new Map(); }
  add(pts, r = 0.0075) {
    const m = pts[pts.length >> 1], k = Math.floor(m[0] / 96) + ':' + Math.floor(m[2] / 96); let t = this.tiles.get(k); if (!t) this.tiles.set(k, t = { P: [], N: [], U: [], I: [], list: [], x: 0, z: 0 });
    const at = t.P.length / 3, u = 0.5;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * r, nz = (b[0] - a[0]) / l * r, v = t.P.length / 3; // (three sides of a thin bar are two crossed bands here: from above and from the side)
      t.P.push(a[0] - nx, a[1], a[2] - nz, a[0] + nx, a[1], a[2] + nz, b[0] - nx, b[1], b[2] - nz, b[0] + nx, b[1], b[2] + nz, a[0], a[1] - r, a[2], a[0], a[1] + r, a[2], b[0], b[1] - r, b[2], b[0], b[1] + r, b[2]); for (let q = 0; q < 8; q++) { t.N.push(0, 1, 0); t.U.push(u, u); }
      t.I.push(v, v + 1, v + 3, v, v + 3, v + 2, v, v + 3, v + 1, v, v + 2, v + 3, v + 4, v + 5, v + 7, v + 4, v + 7, v + 6, v + 4, v + 7, v + 5, v + 4, v + 6, v + 7); }
    t.x += m[0]; t.z += m[2]; t.list.push({ x: m[0], z: m[2], at, n: t.P.length / 3 - at });
  }
  build(scene, world, K) {
    const mesh = [], cells = new Map(), key = (x, z) => Math.floor(x / 8) * 8192 + Math.floor(z / 8), probe = drawing((a) => a.box(DARKW, 1, 1, 1)), uv = probe.attributes.uv; // (the dark of the palette)
    for (const t of this.tiles.values()) {
      const g = new THREE.BufferGeometry(); for (let i = 0; i < t.U.length; i += 2) { t.U[i] = uv.getX(0); t.U[i + 1] = uv.getY(0); }
      for (const [k, a, n] of [['position', t.P, 3], ['normal', t.N, 3], ['uv', t.U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(t.I); g.userData.template = false;
      const q = new THREE.InstancedMesh(g, sfStone(), 1); q.setMatrixAt(0, new THREE.Matrix4()); q.name = 'street wires'; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; q.computeBoundingSphere(); scene.add(q); mesh.push(q);
      q.userData.at = [t.x / t.list.length, t.z / t.list.length]; for (const p of t.list) { p.pos = g.attributes.position; const k = key(p.x, p.z); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(p); }
    }
    world?.fellHooks?.push((x, z, rad) => {
      const R = rad + 1.4; for (let i = Math.floor((x - R) / 8); i <= Math.floor((x + R) / 8); i++) for (let k = Math.floor((z - R) / 8); k <= Math.floor((z + R) / 8); k++) { const l = cells.get(i * 8192 + k); if (!l) continue;
        for (let j = l.length - 1; j >= 0; j--) { const p = l[j]; if (Math.hypot(p.x - x, p.z - z) > R) continue; l[j] = l[l.length - 1]; l.pop(); const A = p.pos.array, w = 0.35; for (let v = p.at * 3; v < (p.at + p.n) * 3; v += 3) { const X = A[v], Z = A[v + 2]; A[v] += w * Math.sin(X * 1.3 + Z * 0.9); A[v + 2] += w * Math.sin(Z * 1.1 - X * 0.7); A[v + 1] = 0.095 + (A[v + 1] - WIRE_Y) * 0.05; } // (both sides of it go the same way)
          p.pos.addUpdateRange(p.at * 3, p.n * 3); p.pos.needsUpdate = true; drape(p.pos, p.at, p.n); } }
    });
    K.onCamera(scene, (cam) => { const p = cam.position; for (const q of mesh) q.visible = Math.hypot(q.userData.at[0] - p.x, p.y, q.userData.at[1] - p.z) < 185; });
  }
}

// ---- the cars ----
/** What runs. c: { K, world, J, lines, tables, net, animators, lite, kaiju }; K.setTransit has the cars made when a run starts (city.js spawnCars). */
export function runTransit(c) {
  const { K, world, lines, tables, net, animators } = c, trains = [], lost = [], LINE = { nodes: [], edges: [] };
  // the lights each leg passes
  for (const l of Object.values(lines)) for (const leg of l.legs) {
    const f = lineFinder(leg.points), got = [];
    for (const e of net.edges) if (e.lights) for (const [to, first] of Object.entries(e.lights)) for (let q = first; q; q = q.next) { const from = +to === e.b ? e.a : e.b, A = net.nodes[from], s = from === e.a ? 1 : -1, x = A.x + e.dx * s * q.line, z = A.z + e.dz * s * q.line, h = f.at(x, z, 3); if (h && h.dx * e.dx * s + h.dz * e.dz * s > 0.93) got.push([h.s, q.across]); }
    got.sort((a, b) => a[0] - b[0]); for (const g of got) if (!leg.lights.length || g[0] - leg.lights[leg.lights.length - 1][0] > 2) leg.lights.push(g);
  }
  class RailCar extends K.Car {
    constructor(tpl, train, off, flip) { super(0, 0, 'z', 1, tpl); this.net = LINE; this.train = train; this.off = off; this.flip = flip; this.speed = this.cruise = 0; this.onLine = true; this._pose(); }
    _pose() {
      const t = this.train, g = t.leg, d = t.d - this.off, n = this.len * 0.33, r = this.root;
      if (t.yaw !== null) { r.position.x = t.table.x; r.position.z = t.table.z; r.rotation.y = t.yaw; r.position.y = 0.27 + 0.05; r.visible = true; return; }
      const x0 = g.x(d + n), z0 = g.z(d + n), x1 = g.x(d - n), z1 = g.z(d - n); r.position.set((x0 + x1) / 2, 0.27 + g.lift(d), (z0 + z1) / 2); r.rotation.y = Math.atan2(x0 - x1, z0 - z1) + (this.flip ? Math.PI : 0);
      this.gone = (!!g.before.gone && d < -0.2) || (!!g.end.gone && d > g.total + 0.2) || (g.i === 0 && t.line.name === 'metro' && d < this.len * 0.3); r.visible = !this.gone;
    }
    _updateNet() { this.speed = this.train.v; this._pose(); }
    _afterMove(w, p) { if (!this.gone) super._afterMove(w, p); }
  }
  class Train {
    constructor(line, i, leg, d) { this.line = line; this.kind = i; this.leg = leg; this.d = d; this.v = 0; this.wait = 0; this.yaw = null; this.table = null; this.turned = 0; this.room = 99; this.tick = i * 0.03; this.stop = 0; this.cars = []; this.x = this.z = this.hx = this.hz = 0; this.where(); }
    where() { const g = this.leg, d = this.d; this.x = g.x(d); this.z = g.z(d); const x = g.x(d + 1) - g.x(d - 1), z = g.z(d + 1) - g.z(d - 1), l = Math.hypot(x, z) || 1; this.hx = x / l; this.hz = z / l; }
    make() { let off = 0; const list = this.line.cars[this.kind % this.line.cars.length]; for (const [i, n] of list.entries()) { const flip = n[0] === '-', tpl = K.vehicleTemplate(flip ? n.slice(1) : n); if (!tpl) return []; const c0 = new RailCar(tpl, this, off, flip); if (i) { off += c0.len / 2 + this.cars[i - 1].len / 2 - 0.02; c0.off = off; c0._pose(); } this.cars.push(c0); } this.head = this.cars[0].len / 2; this.span = off + this.cars[this.cars.length - 1].len / 2; return this.cars; }
    next() { const l = this.line; this.leg = l.legs[(this.leg.i + 1) % l.legs.length]; this.d = 0; this.stop = 0; }
    /** How far it is to whoever is before it on the same track, whichever line they are of. */
    look() {
      let best = 99; const w = this.head;
      for (const t of trains) { if (t === this || t.hx * this.hx + t.hz * this.hz < 0.55 || !t.cars.length) continue; const dx = t.x - this.x, dz = t.z - this.z, f = dx * this.hx + dz * this.hz; if (f <= 0 || f > 24 || Math.abs(dx * this.hz - dz * this.hx) > 0.75 + f * 0.05) continue; best = Math.min(best, f - w - t.span - 0.7); }
      return best;
    }
    update(dt) {
      if (this.stuck || !this.cars.length || this.line.still) { this.v = 0; return; }
      if (this.cars.some((c) => c.dead || c._held || c._stuck)) { this.stuck = true; this.v = 0; lost.push(this); this.since = 0; if (this.table?.busy === this) this.table.busy = null; return; }
      const g = this.leg, end = g.end;
      if (this.yaw !== null) { // on the table: round it goes
        const T = this.table; if (!T.b || T.b.destroyed) return; if (this.wait > 0) { this.wait -= dt; return; }
        this.turned = Math.min(1, this.turned + dt / 6.5); const k = this.turned * this.turned * (3 - 2 * this.turned); this.yaw = this.from + Math.PI * k; if (T.mesh) { T.mesh.rotation.y = T.ry + Math.PI * k; T.mesh.updateMatrix(); }
        if (this.turned >= 1) { this.next(); this.wait = 5; this.yaw = null; this.turned = 0; this.where(); } return;
      }
      if (this.wait > 0) { this.wait -= dt; this.v = 0; return; }
      if ((this.tick -= dt) <= 0) { this.tick = 0.16; this.room = this.look(); const g = this.leg, at = this.d + this.head, r = trackAhead((d, o) => { o[0] = g.x(d); o[1] = g.z(d); return o; }, at, 1, Math.min(12, g.total - at)); if (r < 12 && at + r < g.total - 0.5) this.room = Math.min(this.room, r); } else this.room -= this.v * dt;
      let room = this.room, at = 0; const front = this.d + this.head;
      const s = g.stops[this.stop]; if (s !== undefined) { if (this.d > s + 0.4) this.stop++; else if (s - this.d < room) { room = s - this.d; at = 1; } }
      for (const [q, across] of g.lights) if (q - front > -0.25) { const r = q - front - 0.1; if (r < room && r < 14) { const k = lightAt(net.signals?.time || 0, across); if (k === 'red' || (k === 'yellow' && r > this.v * 0.5)) { room = r; at = 0; } } break; }
      const last = end.gone ? g.total + this.span + 0.5 : end.back && this.cars.length > 1 ? g.total - this.head - 0.3 : g.total, T = end.table && tables[end.table]; if (last - this.d < room) { room = last - this.d; at = 2; }
      if (T && T.busy && T.busy !== this && g.total - 4.7 - this.d < room) { room = g.total - 4.7 - this.d; at = 0; }
      if (T && !T.busy && g.total - this.d < 5.2) T.busy = this;
      if (this.held && this.d > 4.6) { if (this.held.busy === this) this.held.busy = null; this.held = null; }
      const want = Math.min(this.line.v, Math.sqrt(2 * 1.7 * Math.max(0, room)) + (room > 0.02 ? 0.06 : 0)); this.v += Math.max(-7 * dt, Math.min(1.5 * dt, want - this.v)); if (room < 0.03) this.v = 0;
      this.d += Math.min(Math.max(0, room), this.v * dt); this.where();
      if (room < 0.06 && at === 1) { this.wait = 3.5 + (this.kind % 3); this.stop++; }
      if (room < 0.06 && at === 2) {
        if (T) { this.table = T; this.held = T; T.busy = this; this.yaw = this.from = Math.atan2(this.hx, this.hz); T.ry = this.from; this.wait = 1.5; }
        else { this.next(); this.wait = end.gone || (end.back > 1 ? end.back : 7); this.d = end.gone ? -this.head : this.cars[this.cars.length - 1].off; this.where(); } // (it stands where it stood: its other end leads now)
      }
    }
  }
  let made = false; const coaches = coachLines(c, net, K, LINE), start = () => {
    if (made) return []; made = true;
    for (const l of Object.values(lines)) { const total = l.legs.reduce((s, g) => s + g.total, 0); for (let i = 0; i < l.n; i++) { let d = total * (i + 0.45) / l.n, k = 0; while (d > l.legs[k].total - 6 && k < l.legs.length - 1) { d = Math.max(3, d - l.legs[k].total); k++; } if (l.still) d = l.still; else if (l.first) { k = 0; d = 28; }
      const t = new Train(l, i, l.legs[k], d); t.wait = l.first ? l.first * 0.6 : 0; while (t.leg.stops[t.stop] < d) t.stop++; trains.push(t); } }
    return [...trains.flatMap((t) => t.make()), ...coaches.start()];
  };
  /** A car lost to the kaiju: a new one after a while, from the end of its line, when nobody is there to see it. */
  const again = () => {
    const p = world.kaijuPos; for (let i = 0; i < lost.length; i++) {
      const t = lost[i]; if (t.since < 45 || !p || t.cars.some((q) => !q.dead && Math.hypot(q.root.position.x - p.x, q.root.position.z - p.z) < 150)) continue;
      const l = t.line, g = l.legs[0], d = g.end.gone ? -2 : 6; if (Math.hypot(g.x(d) - p.x, g.z(d) - p.z) < 150 || trains.some((q) => q !== t && Math.hypot(q.x - g.x(d), q.z - g.z(d)) < 9)) continue;
      lost.splice(i, 1); for (const q of t.cars) if (!q.dead) { q.dead = true; q.root.removeFromParent(); } t.cars = []; t.stuck = false; t.leg = g; t.d = d; t.yaw = null; t.stop = 0; t.wait = 0; t.where(); return t.make();
    }
    return coaches.again(p);
  };
  animators.push({ update(dt) { if (!made) return; dt = Math.min(dt, 0.1); for (const t of trains) t.update(dt); for (const t of lost) t.since += dt; } });
  K.setTransit({ start, again });
  return { trains };
}

// ---- the trolley coaches ----
// [the front's sign, how many, by way of: a street's name and the point of it nearest to x, z ..]
const COACHES = [
  ['sf_coach_14', 4, [['Mission Street', 190, -10], ['Mission Street', 60, 122], ['Mission Street', -200, 385]]],
  ['sf_coach_30', 3, [['Stockton Street', -62, -40], ['Columbus Avenue', -110, -175], ['North Point Street', -240, -272], ['Columbus Avenue', -140, -215], ['Stockton Street', -60, -20]]],
  ['sf_coach_1', 3, [['Clay Street', 60, -42], ['Sacramento Street', 60, -28], ['Sacramento Street', -230, 18], ['Clay Street', -170, -6]]],
];
/** They go among the cars, on the net the cars have (city.js Car), but by a round of their own, under their wires; the half behind is drawn along. */
function coachLines(c, net, K, LINE) {
  const wires = c.J.wires.map((w) => lineFinder(w)), cost = net.edges.map((e) => { const A = net.nodes[e.a], x = A.x + e.dx * e.len / 2, z = A.z + e.dz * e.len / 2; return e.len * (wires.some((f) => { const q = f.at(x, z, 2.4); return q && Math.abs(q.dx * e.dx + q.dz * e.dz) > 0.9; }) ? 1 : 5) + 1; });
  const may = (e, from) => !e.way || from === e.a;
  /** The cheapest way on from an edge [ei, from] to edge `to`, never turning about on the spot: the edges after the first, `to` the last. */
  const way = (s, to) => {
    const key = (ei, from) => ei * 2 + (from === net.edges[ei].a ? 0 : 1), D = new Map([[key(...s), 0]]), F = new Map(), heap = [[0, s[0], s[1]]];
    const push = (q) => { heap.push(q); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const o = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return o; };
    while (heap.length) {
      const [d, ei, from] = pop(), k = key(ei, from); if (d > D.get(k)) continue;
      if (ei === to && d > 0) { const o = []; for (let q = k; F.has(q); q = F.get(q)) { o.push([q >> 1, q & 1 ? net.edges[q >> 1].b : net.edges[q >> 1].a]); if (q === key(...s) && o.length > 1) break; } return o.reverse(); }
      const e = net.edges[ei], n = from === e.a ? e.b : e.a; for (const q of net.nodes[n].edges) { if (q === ei || !may(net.edges[q], n)) continue; const j = key(q, n), v = d + cost[q]; if (v < (D.get(j) ?? 1e9)) { D.set(j, v); F.set(j, k); push([v, q, n]); } }
    }
    return null;
  };
  const routes = COACHES.map(([kind, n, by]) => {
    const at = by.map(([name, x, z]) => { let best = -1, bd = 1e9; net.edges.forEach((e, i) => { if (e.name !== name || e.len < 1) return; const A = net.nodes[e.a], d = Math.hypot(A.x + e.dx * e.len / 2 - x, A.z + e.dz * e.len / 2 - z); if (d < bd) { bd = d; best = i; } }); return best; }); if (at.some((i) => i < 0)) return null;
    const e0 = net.edges[at[0]]; let list = null; for (const from of e0.way ? [e0.a] : [e0.a, e0.b]) { let q = [at[0], from], l = [], ok = true; for (const t of [...at.slice(1), at[0], at[1]]) { const w = way(q, t); if (!w) { ok = false; break; } l.push(...w); q = l[l.length - 1]; } if (ok && (!list || l.length < list.length)) list = l; }
    if (!list) return null; const first = list.findIndex(([i, f], k) => k && list.some(([a, b], j) => j < k - 3 && a === i && b === f)), k0 = first < 0 ? 0 : list.findIndex(([a, b]) => a === list[first][0] && b === list[first][1]); // (it closes where it comes by the same way again)
    return { kind, n, list: first < 0 ? list : list.slice(k0, first), closed: first >= 0 };
  }).filter((r) => r && r.closed);
  const lost = [];
  class Coach extends K.Car {
    constructor(tpl, r, i) { super(0, 0, 'z', 1, tpl); this.route = this; this.r = r; this.i = i; this.minRoadW = 0; this.lorry = false; const [ei, from] = r.list[i]; this._placeOnNet(net, ei, from, net.edges[ei].len * 0.5); this.lane = 0.999; this.run = this.cruise = this.speed = 5.2; this.hold = 0; this.gone = 20 + i % 40; this._netPose(); }
    after(car, node) { const L = this.r.list; for (let k = 1; k < 5; k++) { const [ei, from] = L[(this.i + k) % L.length]; if (from === node) { this.i = (this.i + k) % L.length; return ei; } } return L[this.i][0]; }
    _updateNet(dt) { // (it calls at the kerb now and then)
      if (this.hold > 0) { this.hold -= dt; this.cruise = 0; if (this.hold <= 0) this.gone = 0; } else { this.cruise = this.run; this.gone += this.speed * dt; if (this.gone > 74) { const e = net.edges[this.edge]; if (e.len - this.t > 6 && this.t > 3) this.hold = 4.5; } } super._updateNet(dt); this.back?.follow();
    }
    explode(w) { if (!this.dead) lost.push({ r: this.r, t: performance.now(), back: this.back }); super.explode(w); }
  }
  class Trailer extends K.Car {
    constructor(tpl, front) { super(0, 0, 'z', 1, tpl); this.net = LINE; this.front = front; front.back = this; const p = front.root.position, y = front.root.rotation.y, l = front.len / 2 + this.len * 0.6; this.ax = p.x - Math.sin(y) * l; this.az = p.z - Math.cos(y) * l; this.follow(); }
    _updateNet() { if (this.front.dead || this.front._held) this.speed = 0; }
    follow() {
      const f = this.front; if (this.dead || this._held) return; const p = f.root.position, y = f.root.rotation.y, hx = p.x - Math.sin(y) * (f.len / 2 - 0.04), hz = p.z - Math.cos(y) * (f.len / 2 - 0.04); let dx = hx - this.ax, dz = hz - this.az; const d = Math.hypot(dx, dz);
      if (d > this.len * 2 || d < 0.01) { dx = Math.sin(y); dz = Math.cos(y); } else { dx /= d; dz /= d; } this.ax = hx - dx * this.len * 0.6; this.az = hz - dz * this.len * 0.6; this.speed = f.speed; this.root.position.set(hx - dx * this.len / 2, p.y, hz - dz * this.len / 2); this.root.rotation.y = Math.atan2(dx, dz);
    }
  }
  const make = (r, i) => { const a = K.vehicleTemplate(r.kind) || K.vehicleTemplate('sf_coach_30'), b = K.vehicleTemplate('sf_coach_rear'); if (!a || !b) return []; const f = new Coach(a, r, i); return [f, new Trailer(b, f)]; };
  return { routes,
    start: () => routes.flatMap((r) => Array.from({ length: c.lite ? 1 : r.n }, (_, k) => make(r, Math.floor((k + 0.5) / (c.lite ? 1 : r.n) * r.list.length))).flat()),
    again: (p) => { const q = lost[0]; if (!q || !p || performance.now() - q.t < 45000) return null; for (let k = 0; k < 8; k++) { const i = Math.floor(Math.random() * q.r.list.length), A = net.nodes[q.r.list[i][1]]; if (Math.hypot(A.x - p.x, A.z - p.z) < 160) continue; lost.shift(); if (q.back && !q.back.dead && Math.hypot(q.back.root.position.x - p.x, q.back.root.position.z - p.z) > 120) { q.back.dead = true; q.back.root.removeFromParent(); } return make(q.r, i); } return null; },
  };
}
