// Rockefeller Center (New York), what the city's models lacked of it: the two low limestone houses on Fifth Avenue with their roof
// gardens, the Channel Gardens' six pools between them, the rink below its ring of flags with the gilded ring and the fountain,
// the International Building with its forecourt, and Radio City with its marquee round the corner of Sixth Avenue and its two
// tall neon signs. Outlines: OpenStreetMap contributors, ODbL 1.0; the rest from photographs. What is still to come: the figures
// (Prometheus, Atlas, the gilded reliefs over the doors).
import { quads } from './museumCampus.js';
import { Skin, Quarter, FLAGS, rnd } from './nycKit.js';
import { ROCK, ownAt } from './nycOwn.js';
import { vane } from './nycTheatres.js';

const LIME = 0xcdc2ab, PALE = 0xd8cfba, DUSK = 0xa89e88, IRON = 'iron';

/** A shop floor in limestone: bronze windows between piers. */
const shopfloor = (q, w, x, f, ry, h = 0.92) => { const s = Math.sin(ry), c = Math.cos(ry), o = 0.02; q.wall('shops', w, h, x * c + s * (f + o), 0.03, -x * s + c * (f + o), ry, { n: Math.max(2, Math.round(w / 0.95)) }); };

/** One of the pair on Fifth Avenue: six storeys flush, one set back, a garden on the roof. Its front to +x; k: which of them. */
function pair(k) {
  const q = new Skin(), W = 10.7, D = 2.75, x1 = W / 2, z1 = D / 2, h = 5.9, H = 6.9, side = k ? -1 : 1; // (side: which way the Channel lies)
  q.bar('ribwin', -x1, x1, -z1, z1, 0, h, { m: 8, n: 20, nd: 5, top: 'paving' }); q.bar('ashlar', -x1 - 0.01, x1 + 0.01, -z1 - 0.01, z1 + 0.01, 0, 1.12, { top: null });
  for (const s of [-1, 1]) shopfloor(q, W - 0.6, 0, z1 + 0.01, s > 0 ? 0 : Math.PI); shopfloor(q, D - 0.3, 0, x1 + 0.01, Math.PI / 2); shopfloor(q, D - 0.5, 0, x1 + 0.01, -Math.PI / 2);
  q.box(PALE, W + 0.06, 0.1, D + 0.06, 0, 1.08, 0); q.box(PALE, W + 0.05, 0.16, D + 0.05, 0, h - 0.02, 0); q.lid('paving', W - 0.2, D - 0.2, 0, h + 0.145, 0);
  q.bar('ribwin', -x1 + 0.3, x1 - 1.3, -z1 + 0.3, z1 - 0.3, h, H, { m: 1, n: 16, nd: 4, top: 'hedge' });
  // the front: a tall panel of black bronze with its gilding, under a carved cartouche in colours (the figures on it are to come)
  q.box(0x1e1c1b, 0.07, 1.75, 1.15, x1 + 0.03, 1.1, 0); for (const z of [-0.19, 0.19]) q.box(0x3a332b, 0.05, 1.75, 0.05, x1 + 0.07, 1.1, z); q.box('gold', 0.05, 0.04, 1.2, x1 + 0.07, 1.08, 0);
  for (let i = 0; i < 9; i++) { const y = 1.35 + Math.floor(i / 3) * 0.5, z = (i % 3 - 1) * 0.38; q.box('gold', 0.05, 0.05, 0.16, x1 + 0.07, y - 0.09, z); q.ball('gold', 0.045, x1 + 0.07, y + 0.3, z, 0.6, 1, 1, 6); for (let j = 0; j < 3; j++) q.box('gold', 0.04, 0.012, 0.13, x1 + 0.07, y + 0.05 + j * 0.05, z); }
  q.box(PALE, 0.14, 0.62, 0.72, x1 + 0.05, 2.98, 0); q.box(k ? 0x2a4a9a : 0xb02a34, 0.03, 0.3, 0.3, x1 + 0.13, 3.12, 0); q.box('gold', 0.04, 0.12, 0.44, x1 + 0.13, 3.46, 0); for (const s of [-1, 1]) q.box('gold', 0.03, 0.26, 0.09, x1 + 0.13, 3.12, s * 0.24);
  // the garden: a lawn with its pool behind a hedge, and tubs along the ledge
  const y = H + 0.02; q.box(0x9d9788, 6.4, 0.05, 1.3, -0.8, y, 0); q.floor('hedge', 6, 1, -0.8, y + 0.06, 0); q.lid('water', 1.8, 0.42, 0.4, y + 0.075, 0); for (const s of [-1, 1]) { q.box(0x3d5a2c, 6.8, 0.2, 0.12, -0.8, y, s * 0.78); for (let i = 0; i < 9; i++) q.ball([0x47662f, 0x567a38, 0x3d5a2c][i % 3], 0.14, -4 + i * 0.85, y + 0.24, s * 0.78, 1, 1.1, 1, 6); }
  q.box(LIME, 1.4, 0.55, 1.5, 3.1, H, 0); for (let i = 0; i < 5; i++) { q.box('verdigris', 0.3, 0.14, 0.2, x1 - 1.15 + (i % 2) * 0.6, h + 0.15, -0.9 + i * 0.45); q.ball(0x4c7034, 0.13, x1 - 1.15 + (i % 2) * 0.6, h + 0.36, -0.9 + i * 0.45, 1, 1, 1, 6); }
  // awnings over the Channel's shop windows
  for (let i = 0; i < 9; i++) q.add(k ? 0x24407a : 0x7a2430, quads([[[-0.4, 0, 0.34], [0.4, 0, 0.34], [0.4, 0.2, 0], [-0.4, 0.2, 0]], [[0.4, 0, 0.34], [-0.4, 0, 0.34], [-0.4, 0.2, 0], [0.4, 0.2, 0]]]), -4.4 + i * 1.08, 0.72, side * (z1 + 0.02), side > 0 ? 0 : Math.PI);
  return q;
}
/** The International Building (1935): a slab of 41 storeys behind two low houses on the avenue, with a court between them. Front to +x. */
function international() {
  const q = new Skin(), W = 17.8, D = 9.2, x1 = W / 2, z1 = D / 2, xs = x1 - 5.6, H = 31.2;
  q.bar('ribwin', -x1, xs, -z1, z1, 0, 9.4, { m: 13, ribs: 1.1, rc: LIME, rt: 0.1 }); q.bar('ribwin', -x1 + 1.2, xs - 0.3, -z1 + 0.9, z1 - 0.9, 9.4, 16.5, { m: 10, ribs: 1.1, rc: LIME, rt: 0.12 }); q.bar('ribwin', -x1 + 2, xs - 0.6, -z1 + 1.5, z1 - 1.5, 16.5, H - 1.2, { m: 18, ribs: 1.1, rc: LIME, rt: 0.2 });
  q.bar('ashlar', -x1 + 3, xs - 1.4, -z1 + 2.2, z1 - 2.2, H - 1.2, H, { ribs: 0.8, rc: PALE }); q.box('steel', 1.6, 0.5, 1.2, -1.5, H, 0);
  for (const s of [-1, 1]) {
    const a = s > 0 ? z1 - 2.6 : -z1, b = s > 0 ? z1 : -z1 + 2.6; q.bar('ribwin', xs, x1, a, b, 0, 5.9, { m: 8, skip: 'w', ribs: 0.72, rc: LIME, rt: 0.1 }); q.bar('hedge', xs + 0.4, x1 - 0.5, a + 0.3, b - 0.3, 5.9, 6.1);
    q.bar('ashlar', xs, x1 + 0.09, a - 0.09, b + 0.09, 0, 1.1, { skip: 'w', top: PALE }); shopfloor(q, 2.2, -(a + b) / 2, x1 + 0.1, Math.PI / 2); shopfloor(q, 5, (xs + x1) / 2 * s, z1 + 0.1, s > 0 ? 0 : Math.PI); shopfloor(q, 4.6, -(xs + x1) / 2 * s, s > 0 ? -a + 0.1 : b + 0.1, s > 0 ? Math.PI : 0);
    q.box(0x1e1c1b, 0.06, 1.2, 0.9, x1 + 0.12, 1.15, (a + b) / 2); q.box('gold', 0.05, 0.5, 0.42, x1 + 0.15, 1.5, (a + b) / 2);
  }
  // the hall behind four tall piers of green marble, and the steps up to it
  q.box('panes', 0.01, 0.01, 0.01, 0, 0.1, 0); q.wall('panes', 3.9, 2.6, xs + 0.1, 0.1, 0, Math.PI / 2, { n: 2, m: 1 }); q.box(LIME, 0.5, 0.5, 4.02, xs + 0.2, 2.7, 0); for (let i = 0; i < 4; i++) q.box(0x4a5e50, 0.34, 2.7, 0.42, xs + 0.36, 0, (i - 1.5) * 1.08); q.sign('INTERNATIONAL BUILDING', 'stone', 0.24, xs + 0.47, 2.82, 0, Math.PI / 2, { w: 3.6 });
  for (let i = 0; i < 3; i++) q.box(0xa8a294, 0.26, 0.05 * (3 - i), 4, xs + 0.9 + i * 0.26, 0, 0); q.floor('paving', 3.6, 4, x1 - 1.9, 0.055, 0);
  // Atlas's plinth of grey granite and the great ring-sphere, on a stem till he comes to carry it
  const X = x1 - 2.1, B = 0x6a5a40; q.box(0x77777a, 1.0, 0.16, 1.0, X, 0.05, 0); q.box(0x6b6b70, 0.74, 1.1, 0.74, X, 0.2, 0); q.box(0x5c5c62, 0.82, 0.1, 0.82, X, 1.28, 0); q.cyl(B, 0.035, 0.07, 0.9, 8, X, 1.38, 0);
  const R = 0.62, cy = 2.86, ring = (f) => { for (let i = 0; i < 18; i++) q.limb(B, f(i * Math.PI / 9), f((i + 1) * Math.PI / 9), 0.03, 0.03, 4); };
  ring((a) => [X + Math.cos(a) * R, cy + Math.sin(a) * R, 0]); ring((a) => [X, cy + Math.sin(a) * R, Math.cos(a) * R]); ring((a) => [X + Math.cos(a) * R, cy + Math.sin(a) * R * 0.4, Math.sin(a) * R * 0.92]); ring((a) => [X + Math.cos(a) * R * 0.94, cy + 0.2 - Math.cos(a) * 0.12, Math.sin(a) * R * 0.94]); q.limb(B, [X - 0.2, cy - 0.82, 0], [X + 0.2, cy + 0.82, 0], 0.02, 0.02, 4);
  q.wall('louver', 2.4, 0.5, -3, 9.6, z1 - 0.88, 0); q.box('steel', 2, 0.5, 1, -x1 + 0.7, 9.4, 1.5);
  return q;
}
/** Sixth Avenue's corner tower (31 storeys) with the marquee's bend, and the taller of the neon signs. Front to -x and +z. */
const CORNER = { r: 1.0 };
function tower1270() {
  const q = new Skin(), W = 6.7, D = 9.2, x1 = W / 2, z1 = D / 2, H = 24.6;
  q.bar('ribwin', -x1, x1, -z1, z1, 0, 6.6, { m: 9, ribs: 0.96, rc: LIME, rt: 0.12 }); q.bar('ribwin', -x1 + 0.5, x1 - 0.4, -z1 + 0.9, z1 - 0.8, 6.6, 15, { m: 12, ribs: 0.95, rc: LIME, rt: 0.12 }); q.bar('ribwin', -x1 + 0.9, x1 - 0.8, -z1 + 1.7, z1 - 1.5, 15, H - 0.8, { m: 12, ribs: 0.95, rc: LIME, rt: 0.2 }); q.bar('ashlar', -x1 + 1.5, x1 - 1.4, -z1 + 2.4, z1 - 2.3, H - 0.8, H, { ribs: 0.7, rc: PALE });
  q.bar('ashlar', -x1 - 0.09, x1, -z1 - 0.09, z1 + 0.09, 0, 1.9, { skip: 'e', top: PALE }); shopfloor(q, D - 0.8, 0, x1 + 0.1, -Math.PI / 2); shopfloor(q, W - 0.6, 0, z1 + 0.1, 0); q.wall('doors', 3.4, 0.86, -x1 - 0.13, 0.03, z1 - 2.4, -Math.PI / 2, { n: 8 }); q.wall('doors', 3.6, 0.86, -0.6, 0.03, z1 + 0.13, 0, { n: 8 });
  // the marquee, round the corner: a dark band, lit bills between lines of red, blue and yellow neon, bulbs beneath
  const e = 0.95, a = [[-x1 - e, -0.2], [-x1 - e, z1 + 0.15]], arc = [], n = 6; for (let i = 0; i <= n; i++) { const t = Math.PI / 2 * i / n; arc.push([-x1 - e + 0.0 + (1 - Math.cos(t)) * e * 0.9, z1 + 0.05 + Math.sin(t) * e * 0.9]); }
  const P = [a[0], ...arc, [x1, z1 + 0.95]]; canopy(q, P, [[-x1, -0.2], [-x1, z1], [x1, z1]]);
  q.sign('RADIO CITY MUSIC HALL', 'neon', 0.24, -x1 - e - 0.035, 1.02, 2.3, -Math.PI / 2, { w: 4 }); q.sign('RADIO CITY MUSIC HALL', 'neon', 0.24, 0.4, 1.02, z1 + 0.99, 0, { w: 4.8 });
  vane(q, z1 + 0.12, -x1 + 0.4, 6.4, 'RADIO CITY', 'neon', 0.5, { back: 0x2a1a16 });
  q.sign('MUSIC HALL', 'gold', 0.2, -x1 + 0.4 + 0.075, 1.36, z1 + 0.52, Math.PI / 2, { w: 0.72 }); q.box('steel', 1.4, 0.4, 1.2, 0.2, H, 0);
  return q;
}
/** A canopy along the outer line P (its inner line I), its edge in bills and neon. */
function canopy(q, P, I) {
  const y0 = 0.86, y1 = 1.42, run = (c, y, h, o) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); q.box(c, l + 0.02, h, 0.03, (a[0] + b[0]) / 2 + Math.sin(ry) * o, y, (a[1] + b[1]) / 2 + Math.cos(ry) * o, ry); } };
  const ring = [...P, ...[...I].reverse()]; q.ring(0x1b1b20, ring, y0, y1, { top: null, each: () => null }); q.flat(0x1b1b20, ring, y1); q.flat('bulb', ring, y0); // (seen from below, the flat's under side)
  { const l = []; for (let i = 1; i + 1 < ring.length; i++) l.push([[ring[0][0], y0 - 0.01, ring[0][1]], [ring[i][0], y0 - 0.01, ring[i][1]], [ring[i + 1][0], y0 - 0.01, ring[i + 1][1]]], [[ring[0][0], y0 - 0.01, ring[0][1]], [ring[i + 1][0], y0 - 0.01, ring[i + 1][1]], [ring[i][0], y0 - 0.01, ring[i][1]]]); q.add(0xe0b060, quads(l)); }
  run(0x1b1b20, y0, y1 - y0, 0); for (const [c, y] of [['neon', y0 + 0.02], ['neonblue', y0 + 0.07], ['bulb', y0 + 0.12], ['neonblue', y1 - 0.08], ['neon', y1 - 0.03]]) run(c, y, 0.022, 0.025);
  for (let i = 0; i + 1 < P.length; i++) { const n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 0.6)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t, m = I[Math.min(I.length - 1, i === 0 ? 0 : 1)]; q.box('bulb', 0.05, 0.03, 0.05, x + (m[0] - x) * 0.12, y0 - 0.04, z + (m[1] - z) * 0.12); } }
}
/** The Music Hall itself: a blind limestone box on 50th Street, three round plaques in enamel, the marquee and the second sign. Front to +z. */
function musichall() {
  const q = new Skin(), W = 14.1, D = 9.2, x1 = W / 2, z1 = D / 2, H = 6.1;
  q.bar('ashlar', -x1, x1, -z1, z1, 0, H, { top: 'roof', rim: 0.18, rimc: LIME }); q.bar('ribwin', x1 - 4.4, x1 - 0.2, -z1 + 0.5, z1 - 0.4, H, 7.6, { m: 2 }); q.bar('panel', -x1 + 1, -1, -z1 + 0.6, z1 - 1.8, H, H + 0.7); for (const [x, z] of [[-4.5, 3], [-2, 3.3], [1, -2]]) q.box('steel', 1.3, 0.4, 0.9, x, H, z);
  for (let i = 0; i <= 12; i++) q.box(LIME, 0.36, H - 1.5, 0.07, -x1 + 0.2 + i * (W - 0.4) / 12, 1.5, z1 + 0.03); for (let i = 0; i < 12; i++) if (i % 4 === 0 || i > 7) for (let j = 0; j < 5; j++) q.box('dark', 0.42, 0.5, 0.03, -x1 + 0.2 + (i + 0.5) * (W - 0.4) / 12, 1.75 + j * 0.8, z1 + 0.01);
  for (let i = 0; i < 3; i++) { const x = -4 + i * 2.35, y = 3.7, C = [[0x7a3a34, 0x4f9a86], [0x2f4f86, 0xd8a83a], [0x5a3a5e, 0xc9d6d8]][i]; q.add(0x8a5a40, quads(disc(0.74, 20)), x, y, z1 + 0.085); q.add('gold', quads(disc(0.66, 20)), x, y, z1 + 0.095); q.add(0xd8cfba, quads(disc(0.58, 20)), x, y, z1 + 0.105); for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, r = 0.12 + 0.05 * k; q.box(C[k % 2], 0.3, 0.05, 0.02, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, z1 + 0.115, 0); } for (let k = 0; k < 8; k++) q.box(C[0], 0.1, 0.1, 0.02, x + Math.cos(k * 0.785) * 0.66 - 0.0, y + Math.sin(k * 0.785) * 0.66 - 0.05, z1 + 0.11); }
  shopfloor(q, W - 0.4, 0, z1, 0); q.wall('doors', 5, 0.86, -x1 + 2.8, 0.03, z1 + 0.03, 0, { n: 12 }); q.wall('posters', 3, 0.7, 2.8, 0.1, z1 + 0.032, 0, { n: 6 }); shopfloor(q, W - 0.4, 0, z1, Math.PI);
  canopy(q, [[-x1, z1 + 0.95], [-x1 + 5.4, z1 + 0.95], [-x1 + 5.8, z1 + 0.6]], [[-x1, z1], [-x1 + 5.8, z1]]); q.sign('TONIGHT: THE GREAT LEAP', 'lit', 0.24, -x1 + 2.7, 1.02, z1 + 0.99, 0, { w: 5 });
  vane(q, z1 + 0.05, x1 - 0.6, 6, 'RADIO CITY', 'neon', 0.46, { back: 0x2a1a16 });
  return q;
}
const disc = (r, n) => Array.from({ length: n }, (_, i) => [[0, 0, 0], [Math.cos(i * 2 * Math.PI / n) * r, Math.sin(i * 2 * Math.PI / n) * r, 0], [Math.cos((i + 1) * 2 * Math.PI / n) * r, Math.sin((i + 1) * 2 * Math.PI / n) * r, 0]]);

/** The rink, in its walls of granite: here the street does not go down to it, so the walls come up. Front (Prometheus) to -x. */
function rink() {
  const q = new Skin(), W = 5.2, D = 7, x1 = W / 2, z1 = D / 2, G = 0x8d857b, y = 0.42, t = 0.26;
  q.bar('granite', -x1, x1, -z1, -z1 + t, 0, y, { top: G }); q.bar('granite', -x1, x1, z1 - t, z1, 0, y, { top: G }); q.bar('granite', x1 - t, x1, -z1 + t, -1, 0, y, { top: G }); q.bar('granite', x1 - t, x1, 1, z1 - t, 0, y, { top: G }); q.bar('granite', -x1, -x1 + 0.5, -z1 + t, z1 - t, 0, 0.9, { top: G });
  // the ice, blue-white, scored; the glass at its edge; the terrace beside it
  q.box(0xb9b6ae, W - t, 0.05, D - t, 0, 0.02, 0); q.box(0xe8f1f5, 2.9, 0.05, 6.1, -0.35, 0.045, 0); q.box('white', 0.03, 0.055, 5.6, 0.2, 0.045, 0); for (let i = 0; i < 9; i++) q.box(0xd2e2ea, 0.02, 0.053, 1 + rnd(i) * 2, -1.5 + rnd(i * 3) * 2.4, 0.045, -2 + rnd(i * 7) * 4, rnd(i * 5) * 3);
  q.rail('steel', [1.15, -3.05], [1.15, 3.05], 0.05, 0.22, 0.5); for (const z of [-3.08, 3.08]) q.rail('steel', [-1.8, z], [1.15, z], 0.05, 0.22, 0.5); for (let i = 0; i < 6; i++) { const z = -2.7 + i * 1.08; q.cyl(IRON, 0.02, 0.02, 0.36, 5, 1.72, 0.05, z); q.cyl([0xb5303a, 0xe8b23a, 0x2f5f93][i % 3], 0.03, 0.3, 0.14, 8, 1.72, 0.4, z); q.cyl('white', 0.14, 0.14, 0.03, 8, 1.72, 0.2, z); }
  // the stair down from the gardens, the brass rail along the wall's top
  for (let i = 0; i < 5; i++) q.box(0xa59d92, 0.17, 0.42 - i * 0.08, 1.9, x1 - 0.1 - i * 0.16, 0, 0); for (const [a, b] of [[[-x1, -z1 + 0.1], [x1, -z1 + 0.1]], [[-x1, z1 - 0.1], [x1, z1 - 0.1]], [[x1 - 0.1, -z1], [x1 - 0.1, -1]], [[x1 - 0.1, 1], [x1 - 0.1, z1]]]) q.rail('brass', a, b, y, 0.18, 0.3);
  // the west wall: red granite with the inscription, the basin and its jets, the gilded ring of the zodiac about a rock
  const X = -x1 + 0.52; q.box(0x9a5e50, 0.1, 1.2, 3.4, X - 0.02, 0.05, 0); q.box(0x77706a, 0.3, 1.32, 3.9, -x1 + 0.2, 0, 0); q.box(0xd9c8a8, 0.02, 0.3, 2.8, X + 0.045, 0.86, 0); for (let i = 0; i < 3; i++) for (let k = 0; k < 16; k++) if (rnd(i * 40 + k) > 0.2) q.box('gold', 0.02, 0.04, 0.09, X + 0.055, 0.9 + i * 0.09, -1.3 + k * 0.173);
  q.box(0x6b6b70, 0.7, 0.16, 3.2, X + 0.35, 0.05, 0); q.lid('water', 0.6, 3.0, X + 0.36, 0.215, 0); q.ball(0x7a746a, 0.3, X + 0.3, 0.24, 0, 1, 0.9, 1.3, 7); q.ball(0x6d675d, 0.2, X + 0.35, 0.42, 0.16, 1, 1, 1, 6);
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, b = a + Math.PI / 7; q.limb('gold', [X + 0.3 + Math.cos(a) * 0.12, 0.92 + Math.sin(a) * 0.3, Math.cos(a) * 0.42], [X + 0.3 + Math.cos(b) * 0.12, 0.92 + Math.sin(b) * 0.3, Math.cos(b) * 0.42], 0.035, 0.035, 5); }
  for (let i = 0; i < 17; i++) { const z = -1.4 + i * 0.175; if (Math.abs(z) > 0.3) q.cyl('white', 0.006, 0.018, 0.3 + 0.18 * rnd(i), 4, X + 0.5, 0.2, z, true); }
  return q;
}

export function buildRockefeller(c) {
  const Q = new Quarter(c), F = ROCK, r = F.r, { lite } = c, on = (u, v) => F(u, v);
  const put = (id, paint, o) => { const p = ownAt(id); return Q.put(id, p.x, p.z, r, [p.w, p.d, p.height], paint, { tint: 0xc9bfa9, name: p.name, ...o }); };
  put('british_empire_building', pair(0), { hp: 150 }); put('la_maison_fran_aise', pair(1), { hp: 150 });
  put('international_building', international(), { hp: 520 }); put('1270_avenue_of_the_americas', tower1270(), { hp: 420 }); put('radio_city_music_hall', musichall(), { hp: 300 });
  put('rockefeller_rink', rink(), { hp: 60, soft: true, tint: 0x8d857b });

  // ---- the ground: the Channel's slope of slate and granite, the plaza ----
  { const g = new Skin(), Y = 0.052; g.floor('paving', 10.8, 2.1, 4.2, Y, -2.6); g.floor('greystone', 11, 7.6, -7, Y, -2.6); for (const v of [-3.32, -1.88]) g.lid(0x7d7a72, 10.6, 0.05, 4.2, Y + 0.02, v); Q.ground(g, F.x, F.z, r); }
  // ---- the Channel Gardens: six pools in a row between the beds, each with a small bronze at its head ----
  for (let i = 0; i < 6; i++) {
    const q = new Skin(), w = 1.42, d = 0.96, col = [0xe8b23a, 0xd6553c, 0xf0e6e0, 0xc94c7a, 0xe07b2e, 0x9a6ac0][i], G = 0x9b948a; // (u along the Channel)
    q.box(G, w, 0.2, d); q.box('dark', w * 0.56, 0.02, d * 0.42, 0.18, 0.2, 0); q.box(0x3f7f72, w * 0.54, 0.024, d * 0.38, 0.18, 0.2, 0); for (let k = 0; k < 4; k++) q.box(0x9fd0c4, 0.02, 0.026, d * 0.36, 0.0 + k * 0.13, 0.2, 0);
    for (const s of [-1, 1]) { q.box(G, w * 0.6, 0.05, 0.05, 0.18, 0.2, s * d * 0.24); q.floor('flowers', w * 0.96, d * 0.22, 0, 0.215, s * d * 0.375); for (let k = 0; k < (lite ? 3 : 7); k++) { const x = -w * 0.44 + k * w * 0.88 / (lite ? 2 : 6), h = 0.1 + 0.1 * rnd(i * 9 + k); q.ball(k % 2 ? col : 0x4c7034, 0.07 + 0.04 * rnd(k + i), x, 0.22 + h * 0.6, s * d * 0.37, 1, 1.2, 1, 5); } }
    q.cyl('bronze', 0.05, 0.09, 0.14, 7, -w * 0.3, 0.2, 0); q.limb('bronze', [-w * 0.3, 0.34, 0], [-w * 0.2, 0.46, 0], 0.05, 0.035, 6); q.ball('bronze', 0.055, -w * 0.18, 0.47, 0, 1.3, 0.9, 0.9, 6); q.limb('bronze', [-w * 0.32, 0.36, 0], [-w * 0.42, 0.52, 0], 0.04, 0.01, 5); q.limb('white', [-w * 0.14, 0.46, 0], [w * 0.1, 0.22, 0], 0.012, 0.02, 4);
    const [x, z] = on(-0.1 + i * 1.72, -2.6); Q.put('channel_gardens_' + i, x, z, r, [w, d, 0.6], q, { one: true, soft: true, hp: 16, land: 'channel_gardens', name: 'Channel Gardens', tint: 0x9b948a });
  }
  for (let i = 0; i < 5; i++) for (const v of [-3.42, -1.78]) { const q = new Skin(); q.box(0x6b5a44, 0.62, 0.03, 0.16, 0, 0.14, 0); for (const s of [-1, 1]) q.box(IRON, 0.04, 0.14, 0.14, s * 0.24, 0, 0); const [x, z] = on(0.8 + i * 1.72, v); Q.small(q, x, z, r, 0.4); }
  // ---- the flags of the nations round the rink ----
  const poles = [], step = lite ? 0.62 : 0.31; for (let u = -8.05; u < -2.0; u += step) poles.push([u, -6.32], [u, 1.1]); for (let v = -6; v < 0.95; v += step) { poles.push([-8.2, v]); if (Math.abs(v + 2.6) > 1.2) poles.push([-2.05, v]); }
  poles.forEach(([u, v], i) => { const q = new Skin(), [col, pale] = FLAGS[(i * 7) % FLAGS.length]; q.flag(col, 0, 0, 0, 1.75, 2.4 + 0.5 * rnd(i), { l: 0.44, hh: 0.27, r: 0.016, pale }); const [x, z] = on(u, v); Q.small(q, x, z, 0, 0.16); });
  // the bills of the show at the foot of the Music Hall, and the tubs on the plaza
  for (const [u, v] of [[-10.6, -5.8], [-10.6, 0.6], [-10.6, -3.9], [-10.6, -1.3]]) { const q = new Skin(); q.cyl(0x8d857b, 0.34, 0.28, 0.26, 10); q.ball(0x3d5a2c, 0.34, 0, 0.5, 0, 1, 1.1, 1, 8); const [x, z] = on(u, v); Q.small(q, x, z, r, 0.4); }
  return Q.done();
}
