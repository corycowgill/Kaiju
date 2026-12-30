// What New York has below its streets: the Lincoln Tunnel's approaches in their concrete cutting between Ninth and Eleventh Avenues, 37th to
// 40th Street, with the streets carried over them; the 65th Street Transverse in its walls of schist across Central Park; and the park's
// small arches, a path going down and through under the drive. cutsInLayout works on the layout before it is built (nycDecks.js), buildCuts
// sets the walls, floors, portals and parapets, and sunken.js's Cuts takes the flat ground out over them at the end.
// Lines: OpenStreetMap contributors, ODbL 1.0; moved a few metres where the game's lanes need it. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Cuts } from './sunken.js';
import { Skin, parkQuarter } from './nycKit.js';
import { turf } from './nycParkGround.js';

const C0 = Math.cos(-0.505), S0 = Math.sin(-0.505);
/** From the street grid (u along the streets toward the East River, v down town) to the map. */
export const onGrid = (u, v) => [u * C0 + v * S0, -u * S0 + v * C0];
const G = (l) => l.map(([u, v]) => onGrid(u, v));
const soft = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.2 ? t * t / 0.32 : t > 0.8 ? 1 - (1 - t) ** 2 / 0.32 : (t - 0.1) / 0.8);
const round = (p) => { const o = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]]; if (i) o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]); if (i + 2 < p.length) o.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[p.length - 1]); return o; };

// pts: its middle line. hw: half its width. deep. up: how long its floor climbs at the first end and at the last (0: a wall stands there). d1: how deep it still is
// where it starts, if it leaves another. over: what crosses it, [x, z, half its length along the cutting]. in: so far in under the ground its first end lies.
const ROAD = { kind: 'road', deep: 1.5 }, PATH = { kind: 'path', deep: 0.92, hw: 0.62, bank: 0.75 };
const ST39 = 186.45, ST38 = 202.7, ST37 = 218;
export const TRENCHES = [
  // the middle tube's, out under 39th Street and up Dyer Avenue to 40th
  { id: 'lt_n', ...ROAD, hw: 1.55, pts: G([[-164.6, 189.95], [-152, 189.95], [-143, 189.9], [-138.4, 189.2], [-135.2, 187.2], [-133.7, 184], [-133.4, 180], [-133.35, 173.1]]), up: [0, 14.6], in: 3.6, over: [[...onGrid(-134, ST39), 2.0]], name: 'LINCOLN TUNNEL' },
  // the south one's, under 38th and 37th to Dyer Avenue at 36th
  { id: 'lt_s', ...ROAD, hw: 1.5, pts: G([[-164.6, 198.9], [-154, 198.9], [-146, 198.8], [-141.2, 199.4], [-137.6, 201.4], [-135.3, 204.6], [-134.2, 208.4], [-133.9, 213], [-133.9, 231.6]]), up: [0, 11.8], in: 3.6, over: [[...onGrid(-136.6, ST38), 2.7], [...onGrid(-133.9, ST37), 1.95]], name: 'LINCOLN TUNNEL' },
  // the way in from the south, down from 36th Street and under 39th to the north tube
  { id: 'lt_x', ...ROAD, hw: 1.7, pts: G([[-126.9, 185], [-126.6, 189], [-126, 194], [-124, 200], [-122.8, 206], [-122.4, 212], [-122.5, 220], [-122.9, 229.4]]), up: [0, 9.4], in: 3.6, over: [[...onGrid(-123.2, ST38), 2.05], [...onGrid(-122.4, ST37), 1.95]], name: 'LINCOLN TUNNEL' },
  // the north tube's, between 39th and 40th at Eleventh Avenue: the buses' ramp climbs out of it, and a way round to 40th Street
  { id: 'lt_w', ...ROAD, hw: 2.6, pts: G([[-215, 181.6], [-203, 181.3], [-193.6, 180.7]]), up: [0, 14.5], in: 3.6, over: [], name: 'LINCOLN TUNNEL', two: true },
  // the transverse road, from the West Drive to the zoo, and the way in from 66th Street
  { id: 'transverse', kind: 'park', deep: 1.2, hw: 1.5, pts: [[97.9, -220], [98.4, -219.6], [122, -201.7], [139.5, -186.6], [145.8, -181.1], [152, -176.3], [154.8, -174.4], [161.4, -170.8], [166.4, -168.6], [173.8, -166], [179.7, -163.8], [182.7, -162.5], [189.3, -160.2], [193.4, -158.3]], up: [13, 20], over: [[142.2, -184.3, 0.62], [153.2, -175.5, 0.62], [168.9, -167.8, 3.1]] },
  { id: 'transverse_66', kind: 'park', deep: 1.2, hw: 1.0, pts: [[177.6, -164.6], [179.9, -164], [185, -162.9], [190.8, -162], [195.2, -161.8], [199.6, -162]], up: [0, 21], d1: 0.93, over: [], joins: 'transverse' },
  // the park's arches: Greyshot, Dalehead, Willowdell, Green Gap, Driprock, Riftstone, Trefoil
  { id: 'greyshot_arch', ...PATH, pts: [[61.6, -168.6], [55.16, -171.21], [50.51, -172.7], [44.6, -174.6]], up: [5.2, 5], over: [[52.9, -171.95, 2.35]], stone: 'greystone', trim: 0xb9b2a0 },
  { id: 'dalehead_arch', ...PATH, pts: [[69.6, -210.8], [74.9, -205], [80.4, -199.1]], up: [5, 5.2], over: [[74.9, -205, 2.7]], stone: 'ashlar', trim: 0xa98d6c, ground: 0x8d7b60 },
  { id: 'willowdell_arch', ...PATH, pts: [[191.9, -196.9], [193.4, -194.6], [196.61, -192.58], [198.96, -191.16], [201.6, -189.6], [205.4, -187.2]], up: [5, 5.4], over: [[197.8, -191.9, 1.75]], stone: 'brick', trim: 0xb59a7a },
  { id: 'green_gap_arch', ...PATH, pts: [[174, -143.1], [165.2, -142.9], [156.4, -142.8]], up: [5, 5], over: [[165.25, -142.9, 2.75]], stone: 'ashlar', trim: 0xb8ab90 },
  { id: 'driprock_arch', ...PATH, pts: [[132.2, -153.2], [128.4, -153.9], [125.55, -155.06], [121.98, -156.86], [118.04, -158.56], [115.4, -159.7]], up: [5, 5], over: [[123.77, -155.96, 2.2]], stone: 'brick', trim: 0xb59a7a },
  { id: 'riftstone_arch', ...PATH, pts: [[129.4, -331], [126.1, -325.51], [123.96, -321.91], [120.4, -316.2]], up: [4.6, 5], over: [[125.03, -323.7, 2.15]], stone: 'rubble', trim: 0x6d685e, ground: 0x8d7b60 },
  { id: 'trefoil_arch', ...PATH, pts: [[231, -295.4], [236.31, -290.95], [239.58, -288.14], [241.3, -286.4], [242.2, -282]], up: [4.6, 5], over: [[238, -289.5, 2.35]], stone: 'ashlar', trim: 0x8a6a50 },
];
const NAMES = { greyshot_arch: 'Greyshot Arch', dalehead_arch: 'Dalehead Arch', willowdell_arch: 'Willowdell Arch', green_gap_arch: 'Green Gap Arch', driprock_arch: 'Driprock Arch', riftstone_arch: 'Riftstone Arch', trefoil_arch: 'Trefoil Arch' };

class Trench {
  constructor(o) {
    Object.assign(this, o); let p = o.pts; for (let k = 0; k < (p.length > 2 ? 2 : 0); k++) p = round(p); this.p = p; this.bank = o.bank || 0;
    const s = this.s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.all = s[s.length - 1];
    const pad = this.hw + this.bank * this.deep + 1.5; this.x0 = Math.min(...p.map((q) => q[0])) - pad; this.x1 = Math.max(...p.map((q) => q[0])) + pad; this.z0 = Math.min(...p.map((q) => q[1])) - pad; this.z1 = Math.max(...p.map((q) => q[1])) + pad;
    // what lies over it, from s to s; in under the ground at its first end
    this.cover = (o.over || []).map(([x, z, h]) => { const t = this.near(x, z).s; return [Math.max(0, t - h), Math.min(this.all, t + h)]; }).sort((a, b) => a[0] - b[0]); if (o.in) this.cover.unshift([0, o.in]);
    this.gaps = []; let a = o.up[0] ? 0.35 : 0; for (const [b, e] of this.cover) { if (b - a > 0.3) this.gaps.push([a, b]); a = e; } if (this.all - 0.35 - a > 0.3) this.gaps.push([a, this.all - 0.35]);
  }
  deepAt(s) { const [a, b] = this.up; if (this.d1) return this.d1 * (1 - soft(s / this.all)); return this.deep * Math.min(a ? soft(s / a) : 1, b ? soft((this.all - s) / b) : 1); }
  at(s) { let i = 1; const S = this.s, p = this.p; while (i < S.length - 1 && s > S[i]) i++; const l = S[i] - S[i - 1] || 1, t = (s - S[i - 1]) / l, a = p[i - 1], b = p[i], u = Math.max(0, i - 2), w = Math.min(p.length - 1, i + 1); let dx = p[w][0] - p[u][0], dz = p[w][1] - p[u][1]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx, dz, d: this.deepAt(s), s }; }
  near(x, z) { let m = Infinity, s = 0, o = 0; const p = this.p; for (let i = 0; i + 1 < p.length; i++) { const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < m) { m = q; s = this.s[i] + (this.s[i + 1] - this.s[i]) * t; o = Math.sign((x - ax) * -dz + (z - az) * dx); } } return { s, off: m, side: o }; }
  has(x, z, pad = 0) { if (x < this.x0 - pad || x > this.x1 + pad || z < this.z0 - pad || z > this.z1 + pad) return null; const n = this.near(x, z); return n.off <= this.hw + this.bank * this.deepAt(n.s) + pad ? n : null; }
  /** Stations from a to b, a unit and a half apart at most. */
  run(a, b, step = 1.4) { const n = Math.max(1, Math.ceil((b - a) / step)), o = []; for (let i = 0; i <= n; i++) o.push(this.at(a + (b - a) * i / n)); return o; }
}

/** On the layout, before anything is built: L.trenches, and L.sunk to ask about them. */
export function cutsInLayout(L) {
  const T = L.trenches = TRENCHES.map((o) => new Trench(o));
  const open = (x, z) => { for (const t of T) { const n = t.has(x, z); if (n && t.gaps.some(([a, b]) => n.s >= a && n.s <= b)) return n.off > t.hw && t.bank ? t.deepAt(n.s) * (1 - (n.off - t.hw) / (t.bank * t.deepAt(n.s) || 1)) : t.deepAt(n.s); } return 0; };
  L.sunk = { open, near: (x, z, pad) => T.some((t) => { const n = t.has(x, z, pad); return n && t.gaps.some(([a, b]) => n.s >= a - pad && n.s <= b + pad); }), depth: (id, x, z) => { const t = T.find((q) => q.id === id), n = t.near(x, z); return t.deepAt(n.s); } };
  // (nobody walks out over an open one)
  L.paths = L.paths.flatMap((q) => {
    if (!q.points.some(([x, z]) => T.some((t) => x > t.x0 - 9 && x < t.x1 + 9 && z > t.z0 - 9 && z < t.z1 + 9))) return [q];
    const out = []; let run = []; const end = () => { if (run.length > 1) out.push({ ...q, points: run }); run = []; };
    q.points.forEach((p, i) => { const a = q.points[i - 1]; if (a) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]), n = Math.ceil(l / 0.8); for (let k = 1; k <= n; k++) { const w = [a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]; if (open(...w) > 0.05) end(); else if (k === n || !run.length || open(a[0] + (p[0] - a[0]) * (k + 1) / n, a[1] + (p[1] - a[1]) * (k + 1) / n) > 0.05) run.push(w); } } else if (open(...p) <= 0.05) run.push(p); });
    end(); return out;
  });
  if (L.trees) L.trees = L.trees.filter(([x, z]) => !L.sunk.near(x, z, 0.5));
  if (L.signals) L.signals = L.signals.filter(([x, z]) => !L.sunk.near(x, z, 0.3));
  // (the transverse's roads are its floor now; the cars still know them)
  const down = new Set([63, 321, 652, 716, 1101, 1223, 'j1', 'j3', 'j4', 'j5'].map((n) => 'road_' + n)); L.roads = L.roads.filter((r) => !down.has(r.id)); for (const r of L.netRoads) if (down.has(r.road)) r.ride = 'transverse';
  L.roads.push({ id: 'transverse_w', name: '65th Street Transverse', kind: 'major', width: 5, points: [[90.1, -226.7], [98.1, -219.8]] });
  const keep = L.keepClear; L.keepClear = (x, z) => !!keep?.(x, z) || L.sunk.near(x, z, 0.35);
}
/** For the car net: what runs in a cutting runs on its floor. */
export function sinkCars(L, net, rides) {
  for (const [ride, id] of Object.entries(rides)) { const t = L.trenches.find((q) => q.id === id), deck = { cut: true, broken: false, gone: () => false, lift: (x, z) => { const n = t.has(x, z, 1.2); return n ? -t.deepAt(n.s) : 0; } }; for (const e of net.edges) { if (e.ride !== ride && e.road !== ride) continue; const A = net.nodes[e.a]; for (let s = 0; s <= e.len; s += 1) if (deck.lift(A.x + e.dx * s, A.z + e.dz * s) < -0.03) { e.deck = deck; break; } } }
}

const K = { wall: 0xb4afa3, wall2: 0xa8a397, joint: 0x7d7a71, foot: 0x8b877c, steel: 0x4c4038, steel2: 0x3c322c, dark: 0x1b1c1d, tar: 0x4a4a48, white: 0xd8d6cc, yellow: 0xd6a628, cope: 0xc2bcac };
const across = (p, o, y) => [p.x - p.dz * o, y, p.z + p.dx * o];
/** Its floor, its walls and what is dark under the streets: ground, which nothing breaks. */
function hollow(q, t, T, lite, grass) {
  const by = {}, put = (c, p) => (by[c] ||= []).push(p), road = t.kind === 'road', other = T.filter((o) => o !== t && (o.joins === t.id || t.joins === o.id));
  const free = (x, z) => !other.some((o) => { const n = o.has(x, z, -0.06); return n; });
  const covered = (s) => t.cover.some(([a, b]) => s > a + 1e-3 && s < b - 1e-3);
  const cuts = [t.up[0] ? 0.35 : 0, ...t.cover.flat(), t.up[1] || t.d1 ? t.all - 0.35 : t.all].filter((s, i, l) => l.indexOf(s) === i).sort((a, b) => a - b);
  let dash = 0;
  for (let k = 0; k + 1 < cuts.length; k++) {
    if (cuts[k + 1] - cuts[k] < 1e-3) continue; const P = t.run(cuts[k], cuts[k + 1], lite ? 2.4 : 1.4), dim = covered((cuts[k] + cuts[k + 1]) / 2);
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], hw = t.hw, lap = t.joins ? 0.012 : 0, da = -a.d + lap, db = -b.d + lap;
      put(dim ? 0x2c2c2b : t.ground || (road ? K.tar : t.kind === 'park' ? 0x4d4c49 : 0x77746c), [across(a, hw, da), across(b, hw, db), across(b, -hw, db), across(a, -hw, da)]);
      for (const e of [-1, 1]) {
        const w = dim ? 0 : t.bank, A = across(a, e * (hw + w * a.d), 0), B = across(b, e * (hw + w * b.d), 0), mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2; if (!free(mx, mz)) continue;
        const face = (y0, y1, c, o = 0) => { const at = (p, f) => { const y = -p.d * (1 - f); return across(p, e * (hw + w * p.d * f - o), y); }, l = [at(a, y0), at(b, y0), at(b, y1), at(a, y1)]; put(c, e < 0 ? l : l.reverse()); };
        if (road) { face(0, 1, dim ? 0x4e4b45 : (i + k) % 2 ? K.wall : K.wall2); if (!dim && !lite) { for (const y of [0.34, 0.67]) face(y - 0.012, y + 0.012, K.joint, 0.008); face(0, 0.09, K.foot, 0.05); } }
        else if (t.kind === 'park' || dim) { const l = [across(a, e * hw, -a.d), across(b, e * hw, -b.d), across(b, e * hw, 0), across(a, e * hw, 0)]; if (Math.max(a.d, b.d) > 0.12) q.panel(dim && t.kind === 'path' ? t.stone : 'rubble', ...(e < 0 ? l : l.reverse()), 1, 1); else put(0x6d685e, e < 0 ? l : l.reverse()); }
        else { const at = (p, f) => across(p, e * (hw + w * p.d * f), -p.d * (1 - f)), l = [at(a, 0), at(b, 0), at(b, 1), at(a, 1)]; grass.push(e < 0 ? l : l.reverse()); }
      }
      if (dim) { const y = t.kind === 'path' ? -0.14 : -0.36; put(0x22211f, [across(a, -hw, y), across(b, -hw, y), across(b, hw, y), across(a, hw, y)]); if (road && i % 2 === 0) for (const e of [-1, 1]) put('warm', [across(a, e * (hw - 0.22) - 0.05, y - 0.02), across(b, e * (hw - 0.22) - 0.05, y - 0.02), across(b, e * (hw - 0.22) + 0.05, y - 0.02), across(a, e * (hw - 0.22) + 0.05, y - 0.02)]); }
      // paint: a line at each side, dashes between two lanes; two yellow ones where it runs both ways
      if (t.kind !== 'path') { const line = (o, w, c) => put(c, [across(a, o + w, da + 0.012), across(b, o + w, db + 0.012), across(b, o - w, db + 0.012), across(a, o - w, da + 0.012)]); line(hw - 0.2, 0.025, K.white); line(-hw + 0.2, 0.025, K.white); if (t.id === 'transverse') { line(0.045, 0.02, K.yellow); line(-0.045, 0.02, K.yellow); } else if (!t.joins && dash++ % 2) line(0, 0.025, K.white); }
    }
  }
  if (!t.up[0] && !t.joins) { const p = t.at(0); put(0x0c0d0e, [across(p, -t.hw, -p.d), across(p, t.hw, -p.d), across(p, t.hw, 0), across(p, -t.hw, 0)].reverse()); } // (black, in under the avenue)
  for (const [c, l] of Object.entries(by)) q.add(c === 'warm' ? 'warm' : +c, quads(l));
  // the edges of what goes over: girders on the roads, an arch of stone in the park
  for (const [a, b] of t.cover) for (const [s, e] of [[a, -1], [b, 1]]) {
    if ((s <= 0.01 && !t.up[0]) || s >= t.all - 0.01) continue; const p = t.at(s), o = e * 0.02, P = { ...p, x: p.x + p.dx * o, z: p.z + p.dz * o }, W = t.hw + (t.bank || 0) * p.d, F = (l) => (e > 0 ? l.reverse() : l);
    const facing = (c, u0, u1, y0, y1, d = 0) => { const Q = { ...P, x: P.x + P.dx * e * d, z: P.z + P.dz * e * d }; q.add(c, quads([F([across(Q, u0, y0), across(Q, u1, y0), across(Q, u1, y1), across(Q, u0, y1)])])); };
    if (road) { const mouth = s === t.in; facing(mouth ? K.wall : K.steel, -W, W, -0.4, 0.0); if (!mouth) { facing(K.steel2, -W, W, -0.4, -0.34, 0.03); for (let i = 0, n = Math.round(W * 2 / 0.42); i <= n; i++) facing(K.steel2, -W + 2 * W * i / n - 0.02, -W + 2 * W * i / n + 0.02, -0.38, 0, 0.02); } }
    else { // (stone round an arched opening, its voussoirs a shade off)
      const A = t.hw - 0.04, foot = -p.d, spring = foot + p.d * 0.34, crown = -0.17, n = lite ? 8 : 14, y = (x) => (Math.abs(x) >= A ? foot : spring + (crown - spring) * Math.sqrt(1 - (x / A) ** 2)), l = [], v = [];
      for (let i = 0; i < n; i++) { const u0 = -A + 2 * A * i / n, u1 = u0 + 2 * A / n, y0 = i ? y(u0) : spring, y1 = i < n - 1 ? y(u1) : spring; l.push(F([across(P, u0, y0), across(P, u1, y1), across(P, u1, 0), across(P, u0, 0)])); const k = 1 + 0.13 / A, Q = { ...P, x: P.x + P.dx * e * 0.02, z: P.z + P.dz * e * 0.02 }; v.push(F([across(Q, u0, y0), across(Q, u1, y1), across(Q, u1 * k, Math.min(0, y1 + 0.12)), across(Q, u0 * k, Math.min(0, y0 + 0.12))])); }
      if (W > t.hw) for (const g of [-1, 1]) l.push(F(g > 0 ? [across(P, A, foot), across(P, W, 0), across(P, W, 0.001), across(P, A, 0)] : [across(P, -A, 0), across(P, -W, 0.001), across(P, -W, 0), across(P, -A, foot)]));
      const col = { ashlar: t.id === 'dalehead_arch' || t.id === 'trefoil_arch' ? 0x8f7358 : 0xa89e88, brick: 0x8a4a34, rubble: 0x67635a, greystone: 0x8e8b83 }[t.stone || 'rubble']; q.add(col, quads(l)); q.add(t.trim || 0x857f72, quads(v));
    }
  }
}
/** A length of parapet between two points of the edge: concrete with a rail of steel over the roads, the park's stone with its coping. */
function parapet(Q, t, a, b, i, lite) {
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.25) return; const r = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), q = new Skin();
  if (t.kind === 'road') { q.box(K.wall, l, 0.24, 0.16, 0, 0, 0).box(K.cope, l, 0.04, 0.2, 0, 0.24, 0); if (!lite) { for (let k = 0, n = Math.max(1, Math.round(l / 0.9)); k <= n; k++) q.box(0x4c5357, 0.03, 0.26, 0.03, -l / 2 + l * k / n, 0.28, 0); for (const y of [0.4, 0.52]) q.box(0x596165, l, 0.025, 0.025, 0, y, 0); } }
  else { q.block('rubble', l, 0.24, 0.17, 0, 0, 0, 0, { top: null }).box(t.trim || 0x857f72, l + 0.02, 0.05, 0.23, 0, 0.24, 0); }
  Q.put(t.id + '_wall_' + i, x, z, r, [l, 0.2, 0.5], q, { one: true, soft: true, hp: 10, land: null, onWater: true, tint: t.kind === 'road' ? 0xb4afa3 : 0x77736a });
}
/** The front of a tube: the stone over the opening, its name on it. x across it, z out of it. */
function portal(t) {
  const q = new Skin(), w = t.hw * 2, y = -t.deep;
  q.box(K.wall, w + 1.1, 0.95, 0.3, 0, 0, -0.16).box(K.cope, w + 1.3, 0.12, 0.42, 0, 0.92, -0.16).box(K.wall2, w + 1.1, 0.07, 0.36, 0, 0.14, -0.13);
  for (const s of [-1, 1]) q.box(K.cope, 0.5, 1.16, 0.5, s * (w / 2 + 0.5), 0, -0.12).box(K.wall2, 0.6, 0.1, 0.6, s * (w / 2 + 0.5), 1.16, -0.12).box(K.wall, 0.14, t.deep, 0.1, s * (w / 2 - 0.07), y, 0.05); if (t.two) q.box(K.wall, 0.34, t.deep - 0.3, 0.3, 0, y, -0.1);
  q.sign(t.name, 'stone', 0.36, 0, 0.34, 0.0, 0, { w: w - 0.1 }); return q;
}

/** What stands in and round them. c: nyc.js's `own`. Returns how many. */
export function buildCuts(c) {
  const { L, lite } = c, T = L.trenches; if (!T) return {}; const Q = parkQuarter(c, 'lateQ'), n = { trenches: T.length, walls: 0 }, grass = []; let i = 0;
  for (const t of T) {
    const q = new Skin(); hollow(q, t, T, lite, grass); Q.ground(q);
    const others = T.filter((o) => o !== t && (o.joins === t.id || t.joins === o.id)), clear = (p) => !others.some((o) => o.has(p[0], p[1], 0.05));
    for (const [a, b] of t.gaps) for (const e of [-1, 1]) { // along the open edges, where a fall is worth a wall
      const P = t.run(a, b, 0.8).filter((p) => p.d > (t.kind === 'path' ? 0.45 : 0.3)), step = t.kind === 'path' ? 3 : 4; if (t.kind === 'path') P.splice(0, P.length); // (a path's banks are grass)
      for (let k = 0; k + 1 < P.length; k += step) { const at = (p) => [p.x - p.dz * e * (t.hw + 0.12), p.z + p.dx * e * (t.hw + 0.12)], A = at(P[k]), B = at(P[Math.min(P.length - 1, k + step)]); if (clear(A) && clear(B)) { parapet(Q, t, A, B, i++, lite); n.walls++; } }
    }
    for (const [a, b] of t.cover) for (const [s, e] of [[a, -1], [b, 1]]) { // on the edges of what goes over
      if (s <= 0.01 || s >= t.all - 0.01) continue; const p = t.at(s), W = t.hw + t.bank * p.d + 0.1, o = -e * 0.1;
      if (s === t.in) { const r = Math.atan2(p.dx, p.dz), land = 'lincoln_tunnel_portal'; Q.put('tunnel_mouth_' + t.id, p.x, p.z, r, [t.hw * 2 + 1.6, 0.6, 1.2], portal(t), { one: true, hp: 40, land, name: 'Lincoln Tunnel', onWater: true, tint: 0xb9b2a2 }); continue; }
      const mid = [p.x + p.dx * o, p.z + p.dz * o], A = [mid[0] - p.dz * -W, mid[1] + p.dx * -W], B = [mid[0] - p.dz * W, mid[1] + p.dx * W];
      if (t.kind !== 'path') { parapet(Q, t, A, B, i++, lite); n.walls++; continue; }
      const S = new Skin(), l = W * 2, r = Math.atan2(-(B[1] - A[1]), B[0] - A[0]); S.block(t.stone, l, 0.26, 0.2, 0, 0, 0, 0, { top: null }).box(t.trim, l + 0.06, 0.06, 0.28, 0, 0.26, 0); for (const g of [-1, 1]) S.box(t.trim, 0.3, 0.42, 0.34, g * (l / 2 + 0.1), 0, 0).box(t.trim, 0.36, 0.06, 0.4, g * (l / 2 + 0.1), 0.42, 0);
      Q.put(t.id + '_' + (e > 0 ? 'b' : 'a'), mid[0], mid[1], r, [l + 0.4, 0.3, 0.5], S, { one: true, soft: true, hp: 12, land: t.id, name: NAMES[t.id], onWater: true, tint: t.trim }); n.walls++;
    }
  }
  // (the banks: the park's own turf, one draw)
  { const g = quads(grass), G0 = turf(), p = g.attributes.position, u = new Float32Array(p.count * 2), k = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) { u[j * 2] = p.getX(j) * G0.uv; u[j * 2 + 1] = p.getZ(j) * G0.uv; for (let s = 0; s < 3; s++) k[j * 3 + s] = G0.tint[s]; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); const m = new THREE.Mesh(g, G0.mat); m.receiveShadow = true; m.userData.sunk = true; m.matrixAutoUpdate = false; m.updateMatrix(); c.scene.add(m); }
  Q.done(); return n;
}
/** Last of all: the ground opens over them. */
export function openCuts(L, scene, world) {
  if (!L.trenches) return 0; const cuts = new Cuts();
  for (const t of L.trenches) for (const [a, b] of t.gaps) { const P = t.run(a, b, 1.4), side = (e) => P.map((p) => { const [x, , z] = across(p, e * (t.hw + t.bank * p.d), 0); return [x, z]; }); cuts.add([...side(1), ...side(-1).reverse()]); }
  world.drop = (x, z) => L.sunk.open(x, z); world.cut = (x, z) => L.sunk.open(x, z) > 0.3;
  return cuts.open(scene);
}
