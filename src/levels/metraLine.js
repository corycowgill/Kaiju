// The Metra Electric through Grant Park: the double-decked trains with their red and white ends, the black lattice bents and the
// wires over the tracks, and its two stations here, Van Buren Street and Museum Campus / 11th Street.
// Tracks and platforms from the survey (OpenStreetMap), the rest from photographs. Units: .2 u a metre. +X east, -Z north.
//
// The line lies in a cut (sunken.js), with Jackson, Congress and Balbo on bridges over it, and comes up to the ground south of Balbo.
// While the festival stands on the tracks the trains turn back short of its crowds, and the cut is boarded over from there.
import * as THREE from 'three';
import { trackAhead, layCar, moving } from '../groundStand.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Trodden } from './grantPark.js';
import { Paint, stone, makers } from './museumCampus.js';
import { CUT_Y, band, uprights } from './sunken.js';

// the two running lines, north to south, from under the Art Institute to Roosevelt Road
const LINES = [
  [[-38.0, -101.0], [-39.2, -82.0], [-38.6, -54.2], [-38.55, -47.3], [-37.67, -1.7], [-37.2, 12.76], [-33.8, 37.76], [-33.22, 47.08], [-33.01, 58.7], [-32.87, 66.1], [-33.0, 84.3], [-32.7, 92.58], [-30.95, 106.89], [-30.13, 110.79], [-27.31, 120.08], [-23.09, 139.9], [-9.87, 182.64]],
  [[-37.3, -101.0], [-38.0, -77.5], [-37.79, -54.15], [-37.8, -47.35], [-36.94, -1.72], [-36.39, 12.74], [-32.96, 37.65], [-31.92, 58.69], [-31.86, 66.09], [-31.78, 77.65], [-31.53, 92.67], [-29.7, 108.2], [-27.49, 115.77], [-23.05, 126.38], [-16.95, 144.59], [-5.0, 182.53]],
];
const RAMP = [66.3, 96]; // (from z to z it climbs)
const bedAt = (z) => (z <= RAMP[0] ? CUT_Y : z >= RAMP[1] ? 0 : CUT_Y * (RAMP[1] - z) / (RAMP[1] - RAMP[0]));
const LEN = 5.1, GAP = 0.12, WIDE = 0.62, TALL = 0.9, RAIL = 0.09; // a car, 26 m
const SILVER = 0xb9bdbf, DARK = 0x20262b, BLUE = 0x2a6fbd, RED = 0xc8322c, WHITE = 0xeceae4, IRON = 0x2b2725, CONC = 0xb0aba0, LIME = 0xb9aa8c, PALE = 0xd2c8b2, YELLOW = 0xe0b43a, ROOF = 0x8d9294;

/** A car, along z about its middle, both its ends the same. */
function car(lite) {
  const a = new Paint(), L = LEN, W = WIDE, y0 = 0.17, h = TALL - y0;
  a.box(SILVER, W, h - 0.12, L, 0, y0, 0); a.box(SILVER, W - 0.1, 0.08, L - 0.02, 0, TALL - 0.12, 0); a.box(0xa2a7aa, W - 0.24, 0.05, L - 0.04, 0, TALL - 0.05, 0); // (the roof rounds over)
  a.box(DARK, W - 0.12, 0.1, L - 0.5, 0, 0.09, 0);
  for (const s of [-1, 1]) {
    const x = s * W / 2;
    a.box(RED, 0.012, 0.025, L, x, TALL - 0.16, 0); a.box(RED, 0.012, 0.025, L, x, y0 + 0.03, 0);
    a.box(BLUE, 0.012, 0.13, 1.7, x, 0.47, 1.42); a.box(BLUE, 0.012, 0.13, 1.7, x, 0.47, -1.42); a.box(WHITE, 0.018, 0.045, 0.34, x, 0.51, 1.6); // (the blue band, and the name on it)
    for (const e of [-1, 1]) for (let i = 0; i < (lite ? 2 : 4); i++) { const w = lite ? 0.8 : 0.36, z = e * (0.62 + (lite ? 0.45 : 0.23) + i * (lite ? 0.98 : 0.48)); a.box(DARK, 0.016, 0.11, w, x, 0.63, z); a.box(DARK, 0.016, 0.11, w, x, 0.31, z); }
    a.box(0x8b9093, 0.016, 0.56, 0.42, x, y0 + 0.02, 0); a.box(DARK, 0.02, 0.2, 0.13, x, 0.45, 0.1); a.box(DARK, 0.02, 0.2, 0.13, x, 0.45, -0.1); // the doors amidships
  }
  for (const e of [-1, 1]) {
    const z = e * L / 2; a.box(WHITE, W - 0.02, h - 0.2, 0.02, 0, y0 + 0.03, z);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) a.add(RED, new THREE.BoxGeometry(0.2, 0.05, 0.03), s * 0.2, 0.27 + i * 0.13, z, 0, 0, s * 0.75);
    a.box(0x9a9fa2, 0.18, 0.5, 0.05, 0, y0 + 0.02, z); a.box(DARK, 0.1, 0.17, 0.06, 0, 0.45, z); for (const s of [-1, 1]) { a.box(DARK, 0.14, 0.11, 0.04, s * 0.2, 0.62, z); a.box(0xfff3cf, 0.05, 0.05, 0.05, s * 0.05, 0.74, z); }
    a.box(IRON, 0.1, 0.06, 0.16, 0, 0.14, z);
    for (const d of [-0.18, 0.18]) for (const s of [-1, 1]) a.add(0x3a3532, new THREE.CylinderGeometry(0.085, 0.085, 0.05, lite ? 6 : 9), s * 0.143, 0.085, e * (L / 2 - 0.75) + d, 0, 0, Math.PI / 2);
  }
  // the pantograph, up to its wire
  a.box(IRON, 0.3, 0.05, 0.3, 0, TALL, 0.9); a.limb(IRON, [0, TALL + 0.04, 0.8], [0, TALL + 0.16, 1.12], 0.014, 0.014, 3); a.limb(IRON, [0, TALL + 0.16, 1.12], [0, TALL + 0.3, 0.86], 0.012, 0.012, 3); a.limb(IRON, [-0.16, TALL + 0.3, 0.86], [0.16, TALL + 0.3, 0.86], 0.014, 0.014, 3);
  return mergeGeometries(a.list, false);
}

/** Along a line of points: at(d) -> [x, z, heading]; of(z) -> d. */
function sampler(pts) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = s[s.length - 1];
  return { total, s,
    at(d) { let i = 1; while (i < s.length - 1 && d > s[i]) i++; const t = (d - s[i - 1]) / (s[i] - s[i - 1]), p = pts[i - 1], q = pts[i]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[0] - p[0], q[1] - p[1])]; },
    of(z) { for (let i = 1; i < pts.length; i++) if (z <= pts[i][1]) return s[i - 1] + (s[i] - s[i - 1]) * (z - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]); return total; } };
}

/** The trains. Each runs from end to end of its line and calls at the stations; one that is trodden on or struck stops, and the
 *  cars that were hit go over on their sides; hit again, a car is broken up. */
function trains(c, lines, stops) {
  const { scene, world, lite, animators } = c, CARS = lite ? 3 : 4, N = CARS * lines.length, im = new THREE.InstancedMesh(car(lite), stone(), N);
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.name = 'metra trains'; scene.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0), at = new THREE.Vector3();
  const span = CARS * (LEN + GAP) - GAP;
  const fleet = lines.map((path, k) => ({ path, head: k ? path.total - 2 - span : span + 2, dir: k ? -1 : 1, v: 0, wait: 3 + k * 9, stop: -1, wreck: false, cars: Array.from({ length: CARS }, () => ({ x: 0, z: 0, ry: 0, over: 0, side: 1, state: 0, dx: 0, dz: 0 })) }));
  const boom = (o, s) => { at.set(o.x, 0.7 + bedAt(o.z), o.z); world.spawnExplosion?.(at.clone(), s); };
  const hit = (t, o, x, z) => {
    if (o.state === 2) return;
    if (o.state === 1) { if (o.over < 1) return; o.state = 2; boom(o, 0.9); world.onCarDestroyed?.(); return; }
    o.state = 1; const nx = Math.cos(o.ry), nz = -Math.sin(o.ry); o.side = (o.x - x) * nx + (o.z - z) * nz >= 0 ? 1 : -1; // (over, away from the blow)
    if (!t.wreck) { t.wreck = true; world.shake?.(0.5, 0.4); t.cars.forEach((p, i) => { if (p !== o && !p.state) { p.dx = (i % 2 ? 1 : -1) * 0.09; } }); }
    boom(o, 0.7); world.onCarDestroyed?.();
  };
  const near = (x, z, r) => { for (const t of fleet) for (const o of t.cars) { // (how far from the car's own length)
    if (o.state === 2) continue; const dx = x - o.x, dz = z - o.z, s = Math.sin(o.ry), k = Math.cos(o.ry), u = Math.abs(dx * s + dz * k) - LEN / 2, w = Math.abs(dx * k - dz * s) - WIDE / 2;
    if (Math.hypot(Math.max(0, u), Math.max(0, w)) < r) hit(t, o, x, z); } };
  world?.fellHooks?.push((x, z, r) => near(x, z, r));
  let tread = 0;
  const pose = () => { let i = 0; for (const t of fleet) for (const o of t.cars) {
    if (o.state === 2) { im.setMatrixAt(i++, none); continue; }
    const r = Math.min(1, o.over), a = (1 - (1 - r) * (1 - r)) * 1.5, nx = Math.cos(o.ry), nz = -Math.sin(o.ry), out = o.dx + o.side * r * 0.55;
    const G = layCar(o.x + nx * out, o.z + nz * out, Math.sin(o.ry), Math.cos(o.ry), LEN); // (off its track it lies on what ground there is)
    e.set(-G.a, o.ry + (o.state ? o.side * r * 0.12 : o.dx), -o.side * a); q.setFromEuler(e);
    im.setMatrixAt(i++, m.compose(v.set(o.x + nx * out, G.y + bedAt(o.z) + RAIL + Math.sin(r * Math.PI) * 0.35 + Math.sin(a) * WIDE / 2, o.z + nz * out), q, one));
  } im.instanceMatrix.needsUpdate = true; };
  const run = (t, dt) => {
    if (t.wreck) { t.v = 0; return; }
    if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait <= 0 && t.turn) { t.dir = -t.dir; t.head += t.dir * span; t.turn = false; t.stop = -1; } return; }
    // the next place to stop at, for its leading end: a platform's far end, or the end of the line
    const lead = t.head, end = t.dir > 0 ? t.path.total - 1 : 1; let to = end, which = -1;
    const torn = trackAhead(t.path.at, lead, t.dir, 14); if (torn < 14) { to = lead + t.dir * torn; if ((to - end) * t.dir > 0) to = end; if (torn < 0.05) { t.v = 0; return; } } // (the track is torn up there: it stops short of that)
    stops.forEach((z, i) => { const d = t.path.of(z) + t.dir * span / 2, room = (d - lead) * t.dir; if (i !== t.stop && room > -0.4 && (to - d) * t.dir > 0) { to = d; which = i; } });
    if (torn < 14 && which < 0) which = -2;
    const room = Math.max(0, (to - lead) * t.dir), want = Math.min(9, Math.sqrt(2 * 2.2 * room) + 0.15);
    t.v += Math.max(-6 * dt, Math.min(2.2 * dt, want - t.v)); t.head += t.dir * Math.min(room, t.v * dt);
    if (room < 0.05) { t.v = 0; if (which === -2) return; if (which >= 0) { t.stop = which; t.wait = 5; } else { t.turn = true; t.wait = 7; } }
  };
  const set = (t) => t.cars.forEach((o, i) => { if (t.wreck) return; const d = t.head - t.dir * (LEN / 2 + i * (LEN + GAP)), a = t.path.at(Math.max(0, d - LEN * 0.36)), b = t.path.at(Math.min(t.path.total, d + LEN * 0.36)); o.x = (a[0] + b[0]) / 2; o.z = (a[1] + b[1]) / 2; o.ry = Math.atan2(b[0] - a[0], b[1] - a[1]); });
  for (const t of fleet) set(t); pose();
  animators.push({ update(dt) {
    if (!im.parent) return;
    dt = Math.min(dt, 0.1); let moved = false;
    for (const t of fleet) { const h = t.head, d = t.dir; run(t, dt); if (h !== t.head || d !== t.dir) { set(t); moved = true; } for (const o of t.cars) { if (o.state === 1 && o.over < 1) { o.over = Math.min(1, o.over + dt * 1.7); moved = true; } if (!moved && moving(o.x, o.z)) moved = true; } }
    const kp = world?.kaijuPos; tread -= dt;
    if (kp && (kp.y || 0) < 2 && tread <= 0) { tread = 0.12; near(kp.x, kp.z, (world.tread ?? 1) < 1 ? 1 : 1.5); moved = true; }
    if (moved) pose();
  } });
  /** Is one in the way of a street that crosses at z, or about to be? */
  const busy = (z) => fleet.some((t) => { const a = t.cars[0].z, b = t.cars[CARS - 1].z, lo = Math.min(a, b) - LEN / 2, hi = Math.max(a, b) + LEN / 2, on = !t.wreck && (t.v > 0.2 || t.wait < 2.5) ? 24 : 0; return z > lo - (t.dir < 0 ? on : 0) - 2.2 && z < hi + (t.dir > 0 ? on : 0) + 2.2 && t.cars.some((o) => o.state < 2); });
  return { fleet, busy, mesh: im };
}

/** Builds the line. c: what chicago.js hands buildGrantPark; net: the street traffic's. */
export function buildMetraLine(c, net) {
  const { scene, world, M, lite, winter, ring, clear, addBatch, ribbon } = c;
  if (lite && ring) return null; // (a title match on a phone: half a mile off)
  stone();
  const { place, prop, proto } = makers(c, c.whole), trod = new Trodden(), VB = 'Van Buren Street Station', MC = 'Museum Campus / 11th Street Station';
  // how far south it is clear
  let south = 182.4; const L0 = LINES.map(sampler);
  for (let z = -90; z < 182; z += 1) if (L0.some((p) => { const [x] = p.at(p.of(z)); return clear.fest(x, z) || clear.fest(x + 1.2, z) || clear.fest(x - 1.2, z); })) { south = z - 5; break; }
  const lines = LINES.map((pts, k) => { const p = L0[k], cut = p.at(p.of(south)), l = pts.filter((q) => q[1] < south - 0.5); return sampler([...l, [cut[0], cut[1]]]); });
  // ---- the cut: its floor and rails, its walls, and the mouths under the streets ----
  const fest = south < 182, S = fest ? Math.min(58.5, south + 1) : 58.5, OPEN = [[-103, -54.4], [-47.2, -1.9], [12.9, S], ...(fest ? [] : [RAMP])];
  const open = (z) => OPEN.some(([a, b]) => z > a && z < b), rings = [], bedMesh = (g, m) => c.sink(addBatch(g, m));
  for (const r of [...c.beds, [[-39.9, -46.6], [-38.8, -46.6], [-38.8, -1.9], [-39.9, -1.9]], [[-41.6, -34], [-39.6, -34], [-39.6, -12], [-41.6, -12]]]) for (const [a, b] of OPEN) { const q = band(r, a, b); if (q.length > 2) { rings.push(q); c.cuts.add(q); } }
  if (world) world.cutDepth = (x, z) => (open(z) && c.cuts.has(x, z) ? -bedAt(z) : 0);
  const steps = (z0, z1) => { const l = [z0]; for (const z of [RAMP[0]]) if (z > z0 && z < z1) l.push(z); if (z1 > RAMP[0]) for (let z = Math.max(z0, RAMP[0]) + 3; z < z1; z += 3) l.push(z); l.push(z1); return l; };
  const down = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + bedAt(p.getZ(i))); return g; };
  const walls = [], mouths = [], caps = [];
  for (const r of rings) {
    const zs = r.map((p) => p[1]), z = steps(Math.min(...zs), Math.max(...zs)); for (let i = 1; i < z.length; i++) { const q = band(r, z[i - 1], z[i]); if (q.length > 2) bedMesh(down(c.polygonGeom(q, 0, 1 / 6)), M.ballast); }
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.02) return; const n = Math.ceil(l / 2), nx = -(q[1] - p[1]) / l * 0.12, nz = (q[0] - p[0]) / l * 0.12;
      for (let k = 0; k < n; k++) {
        const u = [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n], v = [p[0] + (q[0] - p[0]) * (k + 1) / n, p[1] + (q[1] - p[1]) * (k + 1) / n], x = (u[0] + v[0]) / 2, y = (u[1] + v[1]) / 2;
        const A = c.cuts.has(x + nx, y + nz), B = c.cuts.has(x - nx, y - nz); if (A && B) continue;
        const across = Math.abs(q[1] - p[1]) < 0.05 && OPEN.some((o) => o.some((e) => Math.abs(e - p[1]) < 0.05)); if (across && Math.abs(p[1] - RAMP[1]) < 0.05) continue;
        walls.push([u, v, bedAt(u[1]), 0.24, bedAt(v[1]), 0.24]); caps.push([u, v]);
        if (across) { const s = A ? 1 : -1, o = [nx * 0.2 * s, nz * 0.2 * s]; mouths.push([[u[0] + o[0], u[1] + o[1]], [v[0] + o[0], v[1] + o[1]], bedAt(u[1]), -0.2]); } // (dark under the street's beam)
      }
    });
  }
  bedMesh(uprights(walls), M.concrete); bedMesh(uprights(mouths), M.roofCap);
  { const g = [[], [], []]; for (const [u, v] of caps) { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); c.quadAlong(g[0], g[1], g[2], (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (v[0] - u[0]) / l, (v[1] - u[1]) / l, l + 0.08, 0.13, 0.25); } bedMesh(c.geom(...g), M.concrete); }
  for (const r of c.lines) { // the survey's rails, where they lie down there
    let run = []; const lay = () => { if (run.length > 1) { bedMesh(down(ribbon(run, -0.24, 0.24, 0.012, 1 / 3)), M.trackBed); for (const s of [-1, 1]) bedMesh(down(ribbon(run, s * 0.1435 - 0.022, s * 0.1435 + 0.022, 0.03)), M.railSteel); } run = []; };
    for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (open(z) && c.cuts.has(x, z)) run.push([x, z]); else lay(); } }
    lay();
  }
  if (fest) for (const r of c.beds) { const q = band(r, S, 96); if (q.length > 2) bedMesh(c.polygonGeom(q, 0.085, 1 / 6), M.path); } // (the festival's boards over it)
  if (winter) for (const p of L0) { const pts = []; for (let d = p.of(RAMP[1]); d <= p.total; d += 4) { const [x, z] = p.at(d); pts.push([x, z]); } for (const s of [-1, 1]) addBatch(ribbon(pts, s * 0.1435 - 0.03, s * 0.1435 + 0.03, 0.12), M.railSteel, false); } // (kept clear of the snow)

  // ---- the bents and the wires ----
  const across = (z) => { const x = L0.map((p) => p.at(p.of(z))[0]); return z < -54 ? [-39.2, -33.4] : [Math.min(...x) - 0.75, Math.max(...x) + (z < 58 ? 2.6 : 1.0)]; };
  const bent = (w) => { // two lattice posts, and the lattice between them
    const a = new Paint(), H = 1.34, h = 0.2, n = Math.max(3, Math.round(w / (lite ? 0.9 : 0.4)));
    for (const s of [-1, 1]) { const x = s * w / 2; for (const d of [-0.055, 0.055]) a.box(IRON, 0.035, H + h, 0.035, x + d, 0, 0); if (!lite) for (let i = 0; i < 7; i++) a.limb(IRON, [x - 0.055, i * 0.19, 0], [x + 0.055, (i + 1) * 0.19, 0], 0.011, 0.011, 3); a.box(CONC, 0.24, 0.12, 0.24, x, 0, 0); }
    for (const y of [H, H + h]) a.box(IRON, w + 0.3, 0.03, 0.05, 0, y, 0); for (let i = 0; i < n; i++) { const x = -w / 2 + w * i / n, u = -w / 2 + w * (i + 1) / n; a.limb(IRON, [x, i % 2 ? H + h : H, 0], [u, i % 2 ? H : H + h, 0], 0.014, 0.014, 3); }
    return a;
  };
  const W0 = 4.1, pr = lite ? null : proto(bent(W0)), free = (z) => { const [a, b] = across(z); return !clear.fest(a, z) && !clear.fest(b, z) && !clear.fest((a + b) / 2, z); };
  const bents = [-100, -90, -80, -70, -58, -46.4, -36, -24, -12, -2.6, 13.6, 24.5, 35, 46.5, 57.8, 67, 78, 89.5, 101, 112, 122, 133, 144, 156, 168, 180], held = [];
  for (const z of bents) {
    if (!free(z) || (z < RAMP[1] && !open(z))) { held.push(null); continue; }
    const [a, b] = across(z), x = (a + b) / 2, w = b - a; held.push(z);
    if (!lite) prop(pr, x, z, z > 110 ? 0.3 : z > 12 && z < 40 ? -0.12 : 0, new THREE.Vector3(w / W0, 1, 1), bedAt(z)); else for (const g of bent(w).list) trod.add(stone(), g.translate(x, bedAt(z), z), x, z, 1.2);
  }
  for (let i = 1; i < held.length; i++) if (held[i] !== null && held[i - 1] !== null) for (const p of L0) { // (the contact wire, and the one it hangs from)
    const A = p.at(p.of(held[i - 1])), B = p.at(p.of(held[i])), n = lite ? 2 : 4; if (B[1] < RAMP[1] && !open((A[1] + B[1]) / 2)) continue; // (none across the streets' bridges)
    for (let k = 0; k < n; k++) { const at = (t, y) => { const z = A[1] + (B[1] - A[1]) * t; return [A[0] + (B[0] - A[0]) * t, y + bedAt(z), z]; }, t0 = k / n, t1 = (k + 1) / n, sag = (t) => 1.5 - Math.sin(t * Math.PI) * 0.14, P = new Paint(); P.limb(IRON, at(t0, 1.3), at(t1, 1.3), 0.008, 0.008, 3); if (!lite) P.limb(IRON, at(t0, sag(t0)), at(t1, sag(t1)), 0.008, 0.008, 3).limb(IRON, at(t0, 1.3), at(t0, sag(t0)), 0.005, 0.005, 3); const q = at((t0 + t1) / 2, 0); for (const g of P.list) trod.add(stone(), g, q[0], q[2], 0.5); }
  }

  // ---- platforms, a length at a time ----
  /** From a to b, w wide; roof: 'hump' (Van Buren's long grey vault), 'gull' (11th Street's green steel), or none. */
  const platform = (a, b, w, roof, name, sign) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 6.4), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), L = l / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (clear.fest(x, z)) continue;
      const p = new Paint(), k = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), covered = roof && i > 0 && i < n - 1;
      p.box(CONC, w, 0.05, L, 0, 0.23, 0); p.box(0x8f8a80, w - 0.22, 0.23, L, 0, 0, 0); for (const e of [-1, 1]) p.box(YELLOW, 0.07, 0.012, L, e * (w / 2 - 0.05), 0.277, 0);
      if (covered) {
        for (const d of [-L / 4, L / 4]) { p.box(roof === 'hump' ? 0x4b4744 : 0x3f5a50, 0.07, 0.62, 0.07, 0, 0.28, d); for (const e of [-1, 1]) p.limb(roof === 'hump' ? 0x4b4744 : 0x3f5a50, [0, 0.74, d], [e * w * 0.42, 0.93, d], 0.018, 0.018, 4); }
        if (roof === 'hump') { p.add(ROOF, new THREE.CylinderGeometry(w * 0.62, w * 0.62, L, lite ? 7 : 12, 1, true, -Math.PI * 0.36, Math.PI * 0.72), 0, 0.66, 0, 0, -Math.PI / 2); p.box(0x6f7375, w * 1.12, 0.03, L, 0, 0.9, 0); if (!lite) for (let j = 0; j < 8; j++) p.box(0x787d7f, 0.3, 0.014, 0.03, 0, 1.225, -L / 2 + L * (j + 0.5) / 8); } else for (const e of [-1, 1]) p.add(0x9aa7a2, new THREE.BoxGeometry(w * 0.62, 0.035, L), e * w * 0.29, 0.98, 0, 0, 0, e * 0.2);
      } else { p.cyl(IRON, 0.02, 0.03, 0.7, 5, 0, 0.28, 0); p.box(0xf4ecd0, 0.3, 0.05, 0.1, 0, 0.97, 0); }
      if (i % 2 === 0) { p.box(BLUE, 0.02, 0.1, 0.8, w * 0.22, 0.62, 0); p.box(WHITE, 0.026, 0.035, 0.6, w * 0.22, 0.65, 0); p.box(IRON, 0.02, 0.36, 0.02, w * 0.22, 0.28, 0.36); p.box(IRON, 0.02, 0.36, 0.02, w * 0.22, 0.28, -0.36); } else { p.box(0x5a4a3a, 0.12, 0.04, 0.6, 0, 0.36, 0.8); p.cyl(0x2f5fa8, 0.05, 0.05, 0.15, 7, 0, 0.28, -1.0); }
      if (z < RAMP[1]) for (const g of p.list) g.translate(0, bedAt(z), 0);
      place(sign, x, z, w * k + L * s, w * s + L * k, covered ? 1.2 : 0.95, p, 14, { landmark: sign, name, at: [x, z], ry, soft: true, tint: CONC });
    }
  };
  platform([-39.35, -44.4], [-38.62, -2.3], 0.72, null, VB, 'van_buren_station'); platform([-36.55, -41], [-36.0, -10.4], 0.78, 'hump', VB, 'van_buren_station');
  if (!clear.fest(-40.4, -23)) { // the station house against the garden's wall: rubble below, a white-framed waiting room, a balustrade on its roof
    for (let i = 0; i < 3; i++) {
      const a = new Paint(), l = 7.1, w = 1.35; a.box(LIME, w, 0.98, l); a.box(PALE, w + 0.14, 0.07, l, 0, 0.94, 0); a.box(0x6b4a35, 0.03, 0.12, l, w / 2, 0.76, 0);
      for (let j = 0; j < 9; j++) { const z = -l / 2 + l * (j + 0.5) / 9; a.box(PALE, 0.04, 0.58, 0.09, w / 2, 0.14, z - l / 18); a.box(DARK, 0.03, j % 4 === 2 ? 0.56 : 0.36, 0.52, w / 2, j % 4 === 2 ? 0.14 : 0.34, z); a.box(DARK, 0.03, 0.3, 0.4, -w / 2, 0.34, z); }
      for (const s of [-1, 1]) { a.box(PALE, 0.09, 0.05, l, s * w / 2, 1.23, 0); for (let j = 0; j <= (lite ? 6 : 20); j++) a.box(j % 5 ? PALE : LIME, j % 5 ? 0.05 : 0.12, 0.22, j % 5 ? 0.05 : 0.12, s * w / 2, 1.01, -l / 2 + l * j / (lite ? 6 : 20)); }
      if (i === 1) { a.box(BLUE, 0.03, 0.13, 2.0, w / 2 + 0.03, 0.8, 0); a.box(WHITE, 0.036, 0.05, 1.6, w / 2 + 0.03, 0.84, 0); }
      for (const g of a.list) g.translate(0, CUT_Y + 0.12, 0); // (its roof is the terrace beside the street)
      const z = -23.1 + (i - 1) * 7.12; place('van_buren_station_house', -40.75, z, w, l, 1.3, a, 40, { landmark: 'van_buren_station', name: VB, tint: LIME });
    }
  }
  platform([-19.75, 148.9], [-10.0, 180.0], 0.8, 'gull', MC, 'museum_campus_station'); platform([-14.8, 148.9], [-4.9, 180.0], 0.8, 'gull', MC, 'museum_campus_station');
  if (!clear.fest(-17.2, 146.4) && !clear.fest(-19.6, 146.8)) { // the lifts' towers and the footbridge of 11th Street over the tracks
    const tower = () => { const a = new Paint(), G = 0x2f4038; a.box('glass', 0.86, 1.5, 0.86); for (const s of [-1, 1]) for (const t of [-1, 1]) a.box(G, 0.09, 1.7, 0.09, s * 0.43, 0, t * 0.43); for (const y of [0.5, 1.0, 1.5]) a.box(G, 0.92, 0.06, 0.92, 0, y, 0); a.box(0x6d7270, 0.94, 0.6, 0.94, 0, 1.6, 0); a.cyl(0x9aa19c, 0.86, 0.72, 0.1, lite ? 10 : 18, 0, 2.2, 0); a.box(BLUE, 0.96, 0.14, 0.5, 0, 1.36, 0.24); return a; };
    for (const [x, z] of [[-20.2, 147.0], [-14.9, 147.0]]) place('museum_campus_station_lift', x, z, 0.95, 0.95, 2.3, tower(), 16, { landmark: 'museum_campus_station', name: MC, soft: true, tint: 0x6d7270 });
    const x0 = -27.5, x1 = -8.5, z = 145.6, n = 3;
    for (let i = 0; i < n; i++) { const w = (x1 - x0) / n, a = new Paint(); a.box(0x7d827f, w, 0.1, 0.8, 0, 1.44, 0); a.box(0x4f5a55, w, 0.12, 0.06, 0, 1.4, 0.4); a.box(0x4f5a55, w, 0.12, 0.06, 0, 1.4, -0.4); for (const s of [-1, 1]) { a.box(0x3f4a45, w, 0.025, 0.025, 0, 1.82, s * 0.38); for (let j = 0; j <= (lite ? 5 : 14); j++) a.box(0x3f4a45, 0.018, 0.3, 0.018, -w / 2 + w * j / (lite ? 5 : 14), 1.54, s * 0.38); }
      if (i === 0) { a.box(CONC, 0.4, 1.4, 0.7, -w / 2 + 0.3, 0, 0); a.box(CONC, 0.26, 1.4, 0.6, w / 2 - 0.1, 0, 0); for (let j = 0; j < 7; j++) a.box(0x9c988e, 0.29, 1.4 - j * 0.2, 0.7, -w / 2 - 0.13 - j * 0.28, 0, 0); } else if (i === n - 1) { a.box(CONC, 0.4, 1.4, 0.7, w / 2 - 0.3, 0, 0); for (let j = 0; j < 7; j++) a.box(0x9c988e, 0.29, 1.4 - j * 0.2, 0.7, w / 2 + 0.13 + j * 0.28, 0, 0); } else a.box(CONC, 0.26, 1.4, 0.6, w / 2 - 0.3, 0, 0);
      place('eleventh_street_footbridge', x0 + w * (i + 0.5), z, w, 0.9, 1.85, a, 20, { name: '11th Street Footbridge', at: [x0 + w * (i + 0.5), z], tint: CONC }); }
  }
  trod.build(scene, world);

  // ---- the trains, and the street traffic that waits for them ----
  const T = trains(c, lines, south > 160 ? [-21, 164] : [-21]); let crossings = 0;
  for (const e of net?.edges || []) {
    const A = net.nodes[e.a], B = net.nodes[e.b];
    for (const p of LINES) for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1], u = p[i][0] - x, v = p[i][1] - z, dx = B.x - A.x, dz = B.z - A.z, d = dx * v - dz * u; if (Math.abs(d) < 1e-6) continue;
      const t = ((x - A.x) * v - (z - A.z) * u) / d, k = ((x - A.x) * dz - (z - A.z) * dx) / d; if (t < 0 || t > 1 || k < 0 || k > 1) continue;
      const at = z + v * k; if (at > south || at < RAMP[1]) continue; // (elsewhere the street is on a bridge) (e.rail ||= []).push({ t: t * e.len, busy: () => T.busy(at) }); crossings++;
    }
  }
  if (world) world.metra = { fleet: T.fleet, south, crossings };
  return T;
}
