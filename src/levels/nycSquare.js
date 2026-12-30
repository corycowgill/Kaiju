// Times Square and Broadway's other plazas: the paving where the avenue carries no cars (cut to the roadways by
// tools/nyc_plazas.py), the red steps over the ticket booth, the police and the recruiting station, the plinths, the tables,
// benches, planters and bollards, the signs that stand on frames over the low houses, and the news running round the walls.
// Places from OpenStreetMap contributors (ODbL 1.0); the words are invented, but for the houses' own names.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Skin, Quarter, GRID, rnd } from './nycKit.js';
import { nycGround } from './nycMaterials.js';
import { plinth } from './nycParkKit.js';
import { props } from './nycParkGround.js';
import { Hung } from './nycHang.js';

/** A place in the grid: so far across town and up town of the map's middle (the survey's across and up). */
const P = (a, u) => [a * 0.875 + u * 0.483, a * 0.483 - u * 0.875];
const Y = 0.0445;

// ---- the paving ----
/** Two greys of slab laid in bands across the square, steel discs set in them that catch the signs' light. */
function pavers() {
  const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); let s = 5; const r = () => rnd(s++);
  for (let j = 0; j < 16; j++) {
    const off = Math.floor(r() * 4) * 32, band = r();
    for (let i = -1; i < 8; i++) {
      const v = (band < 0.42 ? 74 : 104) + (r() < 0.25 ? 24 : 0) + r() * 12, x = i * 128 + off, y = j * 64;
      g.fillStyle = `rgb(${v | 0},${(v * 0.985) | 0},${(v * 0.97) | 0})`; g.fillRect(x, y, 128, 64);
      for (let k = 0; k < 46; k++) { g.fillStyle = r() < 0.5 ? 'rgba(20,20,24,.18)' : 'rgba(225,222,214,.16)'; g.fillRect(x + r() * 126, y + r() * 62, 1 + r() * 2, 1 + r() * 2); }
      g.fillStyle = 'rgba(28,28,30,.8)'; g.fillRect(x, y, 128, 2); g.fillRect(x, y, 2, 64); g.fillStyle = 'rgba(235,235,235,.12)'; g.fillRect(x + 2, y + 2, 126, 1);
      for (let k = 0; k < 3; k++) if (r() < 0.6) { const a = x + 14 + r() * 100, b = y + 12 + r() * 42; g.fillStyle = '#26272a'; g.beginPath(); g.arc(a, b + 0.8, 4.2, 0, 7); g.fill(); g.fillStyle = '#cfd4d8'; g.beginPath(); g.arc(a, b, 3.4, 0, 7); g.fill(); }
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.shared = true; return t;
}
let _granite = null;
function granite() { if (!_granite) { _granite = nycGround(new THREE.MeshStandardMaterial({ roughness: 1 }), 'plaza'); _granite.map = pavers(); _granite.name = 'NYC granite pavers'; _granite.roughness = 0.75; _granite.userData.shared = true; } return _granite; }

/** The paving's outlines, turned so that its courses run with the streets. */
function lay(c, list, mat, tile) {
  for (const [ring, ...holes] of list) {
    const q = c.polygonGeom(ring, Y, 1, holes), p = q.attributes.position, uv = q.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) * 0.875 + p.getZ(i) * 0.483) / tile, (p.getX(i) * 0.483 - p.getZ(i) * 0.875) / tile);
    c.addBatch(q, mat, false);
  }
}

// ---- what stands on it ----
/** The steps over the ticket booth: 27 treads of red glass lit from below, falling toward down town from a height of h. */
function redSteps() {
  const q = new Skin(), W = 4.4, h = 1.86, v0 = -1.5, v1 = 2.3, n = 27, rise = h / n, run = (v1 - v0) / n, X = W / 2 - 0.06;
  for (let i = 0; i < n; i++) {
    const y = h - rise * i, z = v0 + run * i;
    q.add(i % 2 ? 'redglow' : 0xf0322c, quads([[[-X, y, z + run], [X, y, z + run], [X, y, z], [-X, y, z]]]));
    q.add('redrise', quads([[[-X, y - rise, z + run], [X, y - rise, z + run], [X, y, z + run], [-X, y, z + run]]]));
  }
  q.box('redglow', W - 0.12, 0.05, 0.86, 0, h - 0.045, v0 - 0.4); // (the landing at the top)
  for (const s of [-1, 1]) { // the glass at its sides, and the rails
    const x = s * W / 2, side = [[x, 0, v1 + 0.1], [x, 0.16, v1 + 0.1], [x, h + 0.24, v0], [x, 0, v0]];
    q.add('glasslt', quads([side, [...side].reverse()]));
    const back = [[x, 0, v0], [x, h + 0.24, v0], [x, h + 0.24, -2.3], [x, 0, -2.3]]; q.add('glasslt', quads([back, [...back].reverse()]));
    q.limb('steel', [x, 0.2, v1 + 0.1], [x, h + 0.27, v0], 0.024, 0.024, 5); q.limb('steel', [x, h + 0.27, v0], [x, h + 0.27, -2.3], 0.024, 0.024, 5);
    for (let k = 0; k < 5; k++) q.box('steel', 0.03, 0.2 + (h * k) / 5, 0.03, x, 0, v1 - (v1 - v0) * k / 5);
    for (const u of [0.24]) { q.limb('chrome', [s * W * u, 0.28, v1], [s * W * u, h + 0.2, v0], 0.012, 0.012, 4); for (let k = 0; k <= 6; k++) q.box('chrome', 0.014, 0.21, 0.014, s * W * u, (h * k) / 6, v1 - (v1 - v0) * k / 6 - 0.02); }
  }
  q.limb('steel', [-W / 2, h + 0.27, -2.3], [W / 2, h + 0.27, -2.3], 0.024, 0.024, 5); q.add('glasslt', quads([[[W / 2, h, -2.3], [-W / 2, h, -2.3], [-W / 2, h + 0.24, -2.3], [W / 2, h + 0.24, -2.3]]]));
  // the booth under them: its windows on 47th Street, what is on sale over them
  q.box(0x2a2c30, W - 0.1, 0.16, 0.16, 0, h - 0.17, -2.24).box(0xe9e6de, W - 0.16, h - 0.17, 0.05, 0, 0, -2.1);
  for (let i = 0; i < 7; i++) { const x = -1.8 + i * 0.6; q.box(0x26292d, 0.54, 0.72, 0.05, x, 0.34, -2.15).box('cream', 0.44, 0.5, 0.03, x, 0.46, -2.17).box('steel', 0.56, 0.035, 0.16, x, 0.42, -2.22).box(0x9b1d1d, 0.54, 0.32, 0.06, x, 0.02, -2.15); q.sign(String(i + 1), 'red', 0.12, x, 1.08, -2.185, Math.PI); q.sign(['PLAYS', 'MUSICALS', 'TODAY', 'MUSICALS', 'PLAYS', 'TODAY', 'DANCE'][i], 'lit', 0.1, x, 0.8, -2.19, Math.PI, { w: 0.38 }); q.box(0x8c8578, 0.34, 0.012, 0.012, x, 0.76, -2.19).box(0x6b665c, 0.2, 0.09, 0.012, x, 0.56, -2.19).box(0x2a2c30, 0.012, 0.5, 0.012, x + 0.13, 0.46, -2.19); }
  q.box(0x16171a, W - 0.2, 0.38, 0.08, 0, 1.26, -2.24); q.sign('TKTS', 'neon', 0.3, -1.2, 1.3, -2.29, Math.PI, { gap: 1.2 }); ['MATINEE 2:00', 'EVENING 7:30'].forEach((t, i) => q.sign(t, 'gold', 0.13, 0.75, 1.46 - i * 0.16, -2.29, Math.PI));
  return q;
}
/** Father Duffy's plinth and the Celtic cross at his back (he is on the wants list). */
function duffy() {
  const q = new Skin(), G = 0x5c615c; q.box(0x8a867c, 1.9, 0.07, 1.5, 0, 0, 0).box(0x959187, 1.6, 0.07, 1.25, 0, 0.07, 0); const y = 0.14 + plinth(q, 0x6e6c66, 0.62, 0.55, 0.5, 'FATHER DUFFY', { step: 0 });
  q.box(G, 0.5, 0.2, 0.32, 0, 0.14, -0.38); q.box(G, 0.2, 1.62, 0.14, 0, 0.3, -0.38); q.box(G, 0.74, 0.18, 0.13, 0, 1.4, -0.38); q.add(G, new THREE.TorusGeometry(0.255, 0.045, 4, 16), 0, 1.49, -0.38);
  for (let k = 0; k < 4; k++) q.box(0x4c514d, 0.1, 0.12, 0.012, 0, 0.42 + k * 0.23, -0.306);
  q.box(0x4c514d, 0.34, 0.02, 0.3, 0, y - 0.012, 0); return q;
}
const cohan = () => { const q = new Skin(); q.box(0x8a867c, 1.2, 0.08, 1.2, 0, 0, 0); const y = 0.08 + plinth(q, 0x7d6a5e, 0.6, 0.6, 0.86, 'GEORGE M./COHAN', { step: 0.1 }); q.box(0x5a4d44, 0.36, 0.02, 0.36, 0, y - 0.09, 0); return q; };
/** The police house at the foot of One Times Square, its name in blue neon. */
function police() {
  const q = new Skin(), w = 1.9, d = 2.9, h = 1.0; q.box(0x2b3138, w, 0.12, d, 0, 0, 0).box(0x9fb2bd, w - 0.1, h - 0.3, d - 0.1, 0, 0.12, 0).box(0x20252b, w + 0.12, 0.34, d + 0.12, 0, h - 0.18, 0).box('steel', w + 0.16, 0.04, d + 0.16, 0, h + 0.16, 0);
  for (const [a, l] of [[0, w], [Math.PI, w], [Math.PI / 2, d], [-Math.PI / 2, d]]) { const e = (Math.abs(Math.sin(a)) > 0.5 ? w : d) / 2, sx = Math.sin(a), cz = Math.cos(a); q.wall('curtain', l - 0.2, 0.62, sx * (e - 0.03), 0.16, cz * (e - 0.03), a, { n: Math.round(l / 0.4), m: 1 }); q.sign('NEW YORK POLICE DEPT', 'blue', 0.2, sx * (e + 0.075), h - 0.11, cz * (e + 0.075), a, { w: l * 0.94 }); q.box('neonblue', Math.abs(cz) * l + 0.02, 0.025, Math.abs(sx) * l + 0.02, sx * (e + 0.07), h - 0.16, cz * (e + 0.07)); }
  q.flag([0xb22234, 0xf4f0ea, 0xb22234, 0xf4f0ea, 0xb22234], -0.6, h + 0.18, 0.9, 1.7, 0.4); return q;
}
/** The recruiting station between the two roadways: a flag in tubes of light along each side. */
function recruiting() {
  const q = new Skin(), w = 1.0, d = 2.5, h = 1.05; q.box(0x3b4046, w, 0.1, d, 0, 0, 0).box('steel', w - 0.06, h - 0.1, d - 0.06, 0, 0.1, 0).box('steel', w + 0.08, 0.05, d + 0.08, 0, h, 0);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.02); for (let i = 0; i < 13; i++) q.box(i % 2 ? 'neonwhite' : 'neonred', 0.02, 0.05, i < 7 ? d * 0.56 : d - 0.16, x, 0.92 - i * 0.062, i < 7 ? s * -d * 0.18 : 0);
    q.box('neonblue', 0.02, 0.42, d * 0.32, x, 0.55, s * d * 0.3); for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) q.box('neonwhite', 0.028, 0.03, 0.03, x, 0.6 + i * 0.1, s * (d * 0.18 + 0.1 + k * 0.14 + (i % 2) * 0.05));
  }
  q.box(0x20252b, w - 0.16, 0.62, 0.03, 0, 0.12, d / 2 - 0.02).box('glass', w - 0.3, 0.56, 0.02, 0, 0.13, d / 2 + 0.002); q.sign('U.S. ARMED FORCES', 'dark', 0.11, 0, 0.9, d / 2 + 0.01, 0, { w: 0.92 }); q.sign('RECRUITING STATION', 'dark', 0.1, 0, 0.9, -d / 2 - 0.01, Math.PI, { w: 0.92 });
  return q;
}

// ---- the news that runs round the walls ----
const NEWS = 'NEW YORK, NEW YORK   ***   SOMETHING LARGE SEEN IN THE EAST RIVER   ***   TRAINS RUNNING WITH DELAYS   ***   STAY CLEAR OF THE WATERFRONT   ***   CURTAIN AT EIGHT AS USUAL   ***   ';
let _news = null;
function newsTape(led) {
  if (_news) return _news;
  const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#0b0806'; g.fillRect(0, 0, 4096, 64);
  g.font = 'bold 50px "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ffb02a'; const k = 4096 / g.measureText(NEWS).width; g.save(); g.scale(k, 1); g.fillText(NEWS, 0, 34); g.restore();
  g.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 0; x < 4096; x += 4) g.fillRect(x, 0, 1, 64); for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 4096, 1);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.shared = true;
  _news = led.clone(); _news.map = t; _news.name = 'NYC news tape'; _news.userData.shared = true; return _news;
}

export function buildTimesSquare(c, { led, built, gravel }) {
  const S = c.L.streets, J = S?.plazas; if (!J) return;
  const { lite, buildings, pointInPoly, inRingBox } = c;
  lay(c, J.granite, granite(), 4.8); lay(c, J.tan, gravel, 14); lay(c, J.pale, granite(), 4.8);
  const Q = new Quarter(c), prop = props(c), at = (a, u) => ({ x: P(a, u)[0], z: P(a, u)[1] });
  const put = (id, a, u, box, paint, o = {}, r = GRID) => { const p = at(a, u); return Q.put(id, p.x, p.z, r, box, paint, { hp: 26, ...o }); };
  const steps = put('tkts_red_steps', -4.0, -62.4, [4.4, 4.6, 1.9], redSteps(), { hp: 40, tint: 0xd03028, one: false });
  put('father_duffy', -4.0, -66.3, [1.1, 1, 1.9], duffy(), { one: true, land: null, tint: 0x6e6c66 });
  put('george_m_cohan', -2.6, -71.2, [0.9, 0.9, 1], cohan(), { one: true, land: null, tint: 0x7d6a5e });
  put('times_square_police', 3.5, -124.4, [1.9, 2.9, 1.2], police(), { one: true, land: null, tint: 0x9fb2bd });
  put('recruiting_station', 2.9, -117, [1, 2.5, 1.1], recruiting(), { one: true, land: null, tint: 0xb4bbc0 });

  // ---- what is moved about on it: tables and their chairs, blocks of granite to sit on, tubs, bollards, carts ----
  const taken = [[-4, -62.4, 3.6], [-4, -66.3, 1.1], [-2.6, -71.2, 1], [3.5, -124.4, 2], [2.9, -117, 1.6]].map(([a, u, r]) => [...P(a, u), r]);
  const all = [...J.granite, ...J.tan, ...J.pale], inside = (x, z, l) => l.some(([o, ...h]) => pointInPoly(x, z, o) && !h.some((k) => pointInPoly(x, z, k)));
  const free = (x, z, r, l = all) => { if (inRingBox(x, z, r, r) || !inside(x, z, l)) return false; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; if (!inside(x + Math.cos(a) * r, z + Math.sin(a) * r, l)) return false; } return !built(x, z, r) && !taken.some((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 < (t[2] + r) ** 2); };
  const set = (kind, x, z, ry, r, l) => { if (!free(x, z, r, l)) return false; prop(kind, x, z, ry, 0.045); taken.push([x, z, r]); return true; };
  // granite benches in line with Broadway (which leans 13 degrees to the grid), in pairs down the middle of each block
  const lean = GRID + Math.PI / 2 + 0.2; let seed = 11; const r = () => rnd(seed++);
  for (const [u0, u1, a0, a1] of [[-86, -76, -3.4, -4.6], [-102, -92, 3.6, 3], [-118, -108, 5.6, 4.2], [-134, -128, 9, 9], [-70, -60, -8.6, -9.4]]) for (let u = u0; u <= u1; u += 3.4) { const a = a0 + (a1 - a0) * (u - u0) / (u1 - u0 || 1); for (const s of [-1, 1]) set('block', ...P(a + s * 0.75, u), lean, 0.8); }
  // bollards along the plazas' ends, by the cross streets
  for (const [o] of J.granite) for (let i = 0; i < o.length; i++) {
    const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; if (l < 2.4 || Math.abs(dx * 0.875 + dz * 0.483) < 0.9) continue;
    const m = pointInPoly((ax + bx) / 2 - dz * 0.4, (az + bz) / 2 + dx * 0.4, o) ? 1 : -1; for (let t = 1.1; t < l - 0.9; t += 2) { const x = ax + dx * t - dz * 0.35 * m, z = az + dz * t + dx * 0.35 * m; if (!built(x, z, 0.2) && !inRingBox(x, z, 1, 1)) { prop('bollards', x, z, Math.atan2(-dz, dx), 0.04); taken.push([x, z, 0.5]); } }
  }
  const n = { redset: 0, tubs: 0 };
  const strew = (l, kind, every, reach, most) => { // (scattered, more or less evenly)
    let got = 0; for (const p of l) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let x = x0; x < x1; x += every) for (let z = z0; z < z1 && got < most; z += every) if (set(typeof kind === 'string' ? kind : kind[Math.floor(r() * kind.length)], x + r() * every * 0.8, z + r() * every * 0.8, r() * 6.28, reach, l)) got++;
    }
    return got;
  };
  if (!lite) { strew(J.granite, ['kiosk', 'cart', 'cart2', 'bin'], 7, 0.75, 16); n.redset = strew(J.granite, 'redset', 2.1, 0.62, 60); n.tubs = strew(J.granite, 'trough', 4.2, 0.62, 16); strew(J.tan, ['trough', 'planter', 'planter'], 3.4, 0.5, 46); strew(J.tan, ['redset', 'table', 'umbrella'], 2.4, 0.55, 70); strew(J.pale, ['trough', 'redset', 'umbrella'], 2.2, 0.55, 24); }
  // ---- who stands there: thick in the square, on the steps, fewer down Broadway ----
  c.places ||= [];
  const not = (x, z) => taken.some((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 < (t[2] * 0.8) ** 2);
  for (const [l, per, dance] of [[J.granite, 1.5, 0.02], [J.tan, 5, 0], [J.pale, 6, 0]]) for (const p of l) { let A = 0; p[0].forEach(([x, z], i) => { const [q, w] = p[0][(i + 1) % p[0].length]; A += x * w - q * z; }); c.places.push({ poly: p[0], n: Math.round(Math.abs(A) / 2 / per), dance, not }); }
  if (steps) for (let i = 0; i < 7; i++) { const v = 1.9 - i * 0.5, w = 1.9, y = 1.86 * (2.3 - v) / 3.8, o = at(-4, -62.4), q = (u, d) => [o.x + u * 0.875 + (v + d) * -0.483, o.z + u * 0.483 + (v + d) * 0.875]; c.places.push({ poly: [q(-w, -0.1), q(w, -0.1), q(w, 0.1), q(-w, 0.1)], n: 6, y, on: steps, face: () => GRID, open: true }); }

  // ---- the signs that stand on frames over the low houses, and the news ----
  const H = new Hung(c, led, { name: 'Times Square, the big signs', tint: true }), cellOf = (i) => { const k = i % 16; return [(k % 4) / 4 + 0.002, 1 - (Math.floor(k / 4) + 1) / 4 + 0.002, (k % 4 + 1) / 4 - 0.002, 1 - Math.floor(k / 4) / 4 - 0.002]; };
  /** Boards on a plane from A to B (their left and right as one looks at them), each [t0, t1, y0, y1, which]; in a case d deep. */
  const boards = (b, A, B, list, d = 0.4) => {
    if (!b) return; const l = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, nx = -dz, nz = dx, X = (t, y, o) => [A[0] + dx * t * l + nx * o, y, A[1] + dz * t * l + nz * o];
    for (const [t0, t1, y0, y1, i] of list) {
      const e = 0.06 / l, uv = cellOf(i), a = X(t0 + e, y0, 0), q = X(t1 - e, y0, 0), k = [uv[0] + 0.12, uv[1] + 0.004, uv[0] + 0.121, uv[1] + 0.005], back = (p) => [p[0] - nx * d, p[1], p[2] - nz * d], a1 = [a[0], y1, a[2]], q1 = [q[0], y1, q[2]];
      H.face(b, a, q, q1, a1, uv); for (const f of [[q, back(q), back(q1), q1], [back(a), a, a1, back(a1)], [a1, q1, back(q1), back(a1)], [back(q), back(a), back(a1), back(q1)]]) H.face(b, ...f, k, 0.05); H.piece(b, (a[0] + q[0]) / 2, Math.min(y0, b.h), (a[2] + q[2]) / 2);
    }
  };
  const lot = (id) => buildings.find((b) => !b.destroyed && (b.layoutId === id || b.landmarkId === id));
  // (the Marriott Marquis's, a block long and eight storeys high; One Astor Plaza's and the Bertelsmann's, on their low fronts and over them)
  boards(lot('new_york_marriott_marquis'), P(-4.3, -87.7), P(-4.3, -75.7), [[0, 0.5, 2.3, 7.6, 13], [0.5, 1, 2.3, 7.6, 4]], 2.4);
  for (const u of [-87.72, -75.66]) { const l = [P(-6.7, u), P(-4.28, u)]; if (u > -80) l.reverse(); boards(lot('new_york_marriott_marquis'), l[0], l[1], [[0, 1, 2.3, 7.6, u > -80 ? 10 : 7]], 0.1); }
  boards(lot('new_york_marriott_marquis'), P(-6.1, -87.7), P(-6.1, -84.9), [[0, 1, 8.2, 11.4, 9], [0, 1, 11.5, 15.6, 2]]);
  boards(lot('one_astor_place'), P(-2.6, -103.2), P(-2.6, -92.3), [[0.05, 0.36, 1.35, 4.9, 6], [0.36, 0.64, 1.35, 4.9, 11], [0.64, 0.98, 1.35, 4.9, 0]]);
  boards(lot('one_astor_place'), P(-5.3, -98.4), P(-5.3, -91.6), [[0, 0.62, 5.3, 9.4, 15], [0.62, 1, 5.3, 9.4, 1]]);
  boards(lot('bertelsmann_building'), P(3.2, -76.6), P(3.2, -87.7), [[0, 0.3, 1.35, 5.1, 8], [0.3, 0.72, 1.35, 5.1, 5], [0.72, 1, 1.35, 5.1, 14]]);
  boards(lot('bertelsmann_building'), P(5.3, -81.4), P(5.3, -83.9), [[0, 1, 6.2, 10.2, 12], [0, 1, 10.3, 14.3, 7], [0, 1, 14.4, 18.4, 3]], 0.9);
  boards(lot('bertelsmann_building'), P(3.4, -88.0), P(9, -88.0), [[0, 1, 1.35, 5.1, 10]]);
  // (Duffy Square's west side; the Broadway side of the block between 44th and 45th Street; both seen from the square)
  boards(lot('b2017'), P(-10.7, -69.2), P(-10.7, -62), [[0, 1, 1.35, 5.6, 5], [0, 0.5, 5.7, 9.4, 9], [0.5, 1, 5.7, 9.4, 14], [0.08, 0.92, 9.5, 14.2, 2]]);
  boards(lot('b2135'), P(4.15, -93.7), P(4.15, -102.1), [[0, 0.42, 1.3, 4.2, 7], [0.42, 1, 1.3, 4.2, 12], [0, 0.6, 4.3, 8.6, 3], [0.6, 1, 4.3, 8.6, 10]]);
  boards(lot('b2135'), P(4.2, -102.4), P(9.4, -102.4), [[0, 1, 1.4, 4.2, 6], [0, 1, 4.3, 8.6, 0]]);
  boards(lot('b2017'), P(-13.1, -69.35), P(-10.6, -69.35), [[0, 1, 1.4, 5.6, 1], [0, 1, 5.7, 9.4, 8]]); boards(lot('b2017'), P(-10.6, -61.95), P(-13.1, -61.95), [[0, 1, 1.4, 5.6, 11], [0, 1, 5.7, 9.4, 4]]);
  // (up town of 47th Street. Two Times Square, the slim tower the whole square looks up at: its south end is a stack of screens to the roof and over it)
  const two = lot('block_b653'), S2 = -56.05; boards(two, P(-8.45, S2), P(-2.65, S2), [[0, 1, 1.35, 3.3, 5], [0.02, 0.49, 3.5, 5.5, 9], [0.51, 0.98, 3.5, 5.5, 14], [0.06, 0.94, 5.75, 10.3, 2], [0.06, 0.94, 10.5, 15, 4], [0.14, 0.86, 15.5, 17.6, 12]], 2.6);
  boards(two, P(-8.5, -48.2), P(-8.5, -43.9), [[0, 1, 1.35, 3.3, 8]], 0.3); boards(two, P(-2.6, -51), P(-2.6, -55.7), [[0, 1, 1.35, 3.3, 0], [0.1, 0.9, 3.5, 5.5, 6]], 0.6);
  // (Morgan Stanley's rows of screens, news over and under them; the hotel's between 48th and 49th Street; the corner at 1600 Broadway; Barclays; the low houses' roofs)
  const ms = lot('morgan_stanley_building'); boards(ms, P(-11.7, -55.9), P(-11.7, -43.6), [0, 1, 2, 3, 4].map((i) => [i / 5, (i + 1) / 5, 2.15, 4.4, [1, 15, 11, 3, 7][i]]), 0.7); boards(ms, P(-17.4, -56), P(-11.7, -56), [[0, 0.5, 2.15, 4.4, 10], [0.5, 1, 2.15, 4.4, 6]], 0.7);
  const cp = lot('hyatt_regency_times_square'); boards(cp, P(-15.2, -39.8), P(-15.2, -28), [[0, 0.22, 1.4, 4, 13], [0.3, 0.7, 1.4, 4, 0], [0.78, 1, 1.4, 4, 8], [0, 0.12, 4.2, 9.4, 9]], 0.6); boards(cp, P(-19.6, -40.35), P(-15.2, -40.35), [[0, 1, 1.4, 4, 12]], 0.6);
  const c16 = lot('1600_broadway_on_the_square'); boards(c16, P(-10.3, -39.9), P(-2.6, -39.9), [[0, 0.32, 1.35, 4.2, 3], [0.34, 0.66, 1.35, 5.6, 2], [0.68, 1, 1.35, 4.2, 15], [0.1, 0.5, 5.9, 8.8, 7], [0.52, 0.9, 5.9, 8.8, 11]], 0.8); boards(c16, P(-2.5, -33.3), P(-2.5, -39.9), [[0, 0.5, 1.35, 3.6, 10], [0.5, 1, 1.35, 3.6, 5]], 0.5);
  boards(lot('block_b360'), P(-11.5, -24.2), P(-2.6, -24.2), [[0.04, 0.34, 1.35, 3.9, 14], [0.36, 0.64, 1.35, 3.9, 6], [0.66, 0.96, 1.35, 3.9, 1]], 0.4);
  const bc = lot('barclays'); boards(bc, P(3.4, -12), P(3.4, -23.8), [0, 1, 2, 3].map((i) => [i / 4 + 0.01, (i + 1) / 4 - 0.01, 2, 4.1, [4, 13, 9, 0][i]]), 0.4); boards(bc, P(3.4, -23.95), P(9.4, -23.95), [[0, 0.5, 2, 4.1, 8], [0.5, 1, 2, 4.1, 2]], 0.4);
  boards(lot('block_b735'), P(3.1, -28), P(3.1, -33.8), [[0.05, 0.95, 5.4, 9.8, 5]], 0.7); boards(lot('b1849'), P(3.6, -34.2), P(3.6, -39.7), [[0, 0.5, 5.3, 8.2, 12], [0.52, 1, 5.3, 8.2, 14]], 0.3);
  boards(lot('b2514'), P(3.4, -43.8), P(3.4, -46.7), [[0, 1, 1.35, 3, 9], [0, 1, 3.3, 6.2, 1]], 0.4);
  H.done();
  const tape = newsTape(led), Z = new Hung(c, tape, { name: 'Times Square, the news', tint: true });
  const runs = (b, pts, y0, y1) => { if (!b) return; let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), k = 1 / ((y1 - y0) * 58); Z.face(b, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [s * k, 0, (s + l) * k, 1]); Z.piece(b, (ax + bx) / 2, y0, (az + bz) / 2); s += l; } };
  const ots = lot('one_times_square');
  if (ots) { const f = (u, v) => [-59 + u * 0.8698 - v * 0.4934, 117.2 + u * 0.4934 + v * 0.8698], n = 1.38, w = 2.14, d = 3.14; runs(ots, [f(w, d), f(n, -d), f(-n, -d), f(-w, d), f(w, d)], 2.9, 3.35); }
  for (const [y0, y1] of [[1.5, 2], [4.55, 5.05]]) runs(ms, [P(-17.4, -56.05), P(-11.65, -56.05), P(-11.65, -43.6)], y0, y1); for (const [y0, y1] of [[1.4, 1.85], [4.25, 4.7]]) runs(bc, [P(3.35, -12), P(3.35, -24), P(9.4, -24)], y0, y1);
  Z.done();
  if (!lite) c.animators.push({ update(dt) { tape.map.offset.x = (tape.map.offset.x + dt * 0.012) % 1; } });
  Q.done();
  if (c.world) c.world.nycSquare = n;
}
