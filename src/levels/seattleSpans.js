// Seattle's foot bridges, each a run of spans that come down one by one: Marion Street's from the ferry dock to First Avenue, Union
// Street's with its lift, Lenora's and Bell Street's over Alaskan Way, West Thomas Street's over the railway, Weller Street's into the
// stadium; the entrance of the light rail's station plaza (places from OpenStreetMap contributors, ODbL 1.0; rows as in
// seattleLandmarks.js). Units: .2 u a metre. +X east, -Z north.
import { METAL, SHINY, GLOW } from './seattleParkKit.js';

const PI = Math.PI, CONC = 0xc3beb2, STEEL = METAL + 0x9aa3a8, WOOD = 0x9a7650;
const row = (id, name, x, z, w, d, h, make, o = {}) => ({ id, name, x, z, w, d, h, make, minor: true, fixed: true, map: false, hp: Math.round(26 + w * 1.6), tint: CONC, ...o });

/** A span from a to b ([x, y, z], y the walk), w wide. o.legs: [where along it, how far to its right the column stands]; o.look: 'rail'
 *  (posts and bars), 'truss' (steel lattice sides), 'arch' (arched ribs), o.c its steel. */
const span = (id, name, a, b, w, o = {}) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), W = w / 2, c = o.c || STEEL, look = o.look || 'rail', top = Math.max(a[1], b[1]);
  return row(id, name, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, l, w, top + (look === 'arch' ? 1.1 : 0.4), (s) => {
    const Y = (t) => a[1] + (b[1] - a[1]) * t, X = (t) => (t - 0.5) * l, P = (t, y, z) => [X(t), Y(t) + y, z], g = 0.16;
    s.quad('pave', P(0, 0, W), P(1, 0, W), P(1, 0, -W), P(0, 0, -W)).quad(0x8f8b82, P(0, -g, -W), P(1, -g, -W), P(1, -g, W), P(0, -g, W)); for (const z of [1, -1]) { const A = [P(0, -g, z * W), P(1, -g, z * W), P(1, 0.04, z * W), P(0, 0.04, z * W)]; s.quad(o.edge || CONC, ...(z > 0 ? A : [A[1], A[0], A[3], A[2]])); }
    s.quad(CONC, P(0, -g, -W), P(0, -g, W), P(0, 0, W), P(0, 0, -W)).quad(CONC, P(1, -g, W), P(1, -g, -W), P(1, 0, -W), P(1, 0, W)); s.box(0x9f9b90, l * 0.98, 0.14, w * 0.4, 0, Math.min(a[1], b[1]) > 0.5 && Math.abs(a[1] - b[1]) < 0.05 ? a[1] - g - 0.14 : -0.2, 0);
    for (const [t, off = 0] of o.legs || []) { const y = Y(t) - g; if (off) s.box(CONC, 0.26, 0.2, Math.abs(off) + W, X(t), y - 0.2, off / 2).box(CONC, 0.24, y - 0.2, 0.24, X(t), 0, off); else { s.limb(CONC, [X(t), 0, 0], [X(t), y - 0.75, 0], 0.15, 0.13, 8); for (const z of [-1, 1]) s.limb(CONC, [X(t), y - 0.8, 0], [X(t), y, z * W * 0.8], 0.12, 0.09, 6); } }
    const n = Math.max(2, Math.round(l / (s.lite ? 2.4 : 0.8))), H = look === 'truss' ? 0.62 : 0.32;
    for (const z of [-W + 0.03, W - 0.03]) {
      for (let i = 0; i <= n; i++) s.bar(c, P(i / n, 0, z), P(i / n, H, z), look === 'truss' ? 0.028 : 0.018);
      if (look === 'truss') { for (const y of [0.02, H]) s.bar(c, P(0, y, z), P(1, y, z), 0.045); for (let i = 0; i < n; i++) s.bar(c, P(i / n, i % 2 ? H : 0, z), P((i + 1) / n, i % 2 ? 0 : H, z), 0.024); }
      else { s.bar(WOOD, P(0, H, z), P(1, H, z), 0.034); if (!s.lite) for (const y of [0.1, 0.18, 0.25]) s.bar(c, P(0, y, z), P(1, y, z), 0.01); }
      if (look === 'arch') { const m = 12, A = (i) => { const t = i / m; return P(t, 0.06 + Math.sin(t * PI) * 1.0, z * 1.04); }; for (let i = 0; i < m; i++) { s.bar(c, A(i), A(i + 1), 0.07); if (i) s.bar(c, P(i / m, 0, z * 1.04), A(i), 0.02); } }
    }
    if (o.lamps && !s.lite) for (const t of [0.25, 0.75]) s.box(STEEL, 0.035, 1.0, 0.035, X(t), Y(t), -W + 0.03).box(GLOW + 0xfff0cc, 0.2, 0.03, 0.06, X(t), Y(t) + 0.98, -W + 0.12);
  }, { rot: Math.atan2(-dz, dx), bridge: true, high: true, soft: top < 0.6, ...o.row });
};
/** A flight of steps from a (above) to b (below). */
const flight = (id, name, a, b, w, o = {}) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), n = Math.round(a[1] / 0.09);
  return row(id, name, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, l, w, a[1] + 0.3, (s) => {
    const k = s.lite ? Math.ceil(n / 3) : n; for (let i = 0; i < k; i++) { const y = a[1] * (1 - i / k); s.box(CONC, l / k + 0.01, 0.1, w - 0.1, -l / 2 + (i + 0.5) * l / k, y - 0.1, 0); }
    for (const z of [-1, 1]) { s.bar(o.c || STEEL, [-l / 2, a[1] - 0.12, z * w / 2], [l / 2, -0.05, z * w / 2], 0.1); s.bar(WOOD, [-l / 2, a[1] + 0.3, z * w / 2], [l / 2, 0.36, z * w / 2], 0.034); for (let i = 0; i <= 5; i++) { const t = i / 5; s.bar(o.c || STEEL, [(t - 0.5) * l, a[1] * (1 - t), z * w / 2], [(t - 0.5) * l, a[1] * (1 - t) + 0.32, z * w / 2], 0.02); } }
  }, { rot: Math.atan2(-dz, dx), hp: 30, bridge: true });
};
/** A lift in a glass shaft. */
const lift = (id, name, x, z, rot, h, c = METAL + 0x5b6a70) => row(id, name, x, z, 1.1, 1.1, h, (s) => {
  for (const [X, Z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) s.box(c, 0.09, h, 0.09, X, 0, Z); for (let k = 0; k < 4; k++) s.at(0, 0, 0, k * PI / 2, () => { for (let y = 0.1; y + 0.6 < h; y += 0.72) s.quad(SHINY + 0x9fc0c8, [-0.46, y, 0.48], [0.46, y, 0.48], [0.46, y + 0.64, 0.48], [-0.46, y + 0.64, 0.48]).box(c, 1, 0.06, 0.05, 0, y + 0.65, 0.48); });
  s.box(0xd8d4c8, 0.8, 0.9, 0.8, 0, h * 0.4, 0).box(c, 1.3, 0.09, 1.3, 0, h - 0.09, 0).box(0x2a5fa0, 0.3, 0.3, 0.03, 0, 1.15, 0.52);
}, { rot, hp: 46, tint: 0x9fc0c8 });

/** A mouth of the SR 99 tunnel, facing +z: two roadways into the dark under a wall with its name. */
const portal = (id, x, z, w, rot, h = 2.3) => row(id, 'SR 99 Tunnel', x, z, w, 1.7, h, (s) => {
  const W = w / 2, o = (w - 1.5) / 2; for (const u of [-W + 0.25, 0, W - 0.25]) s.box('conc', 0.5, h - 0.6, 1.7, u, 0, 0); s.box('conc', w, 0.6, 1.7, 0, h - 0.6, 0).box(CONC, w + 0.2, 0.12, 1.86, 0, h, 0);
  for (const u of [-1, 1]) { const c = u * (o / 2 + 0.25); s.box(0x0c0e10, o, h - 0.6, 0.1, c, 0, -0.75).quad(0x1a1d20, [c - o / 2, 0.082, 0.85], [c + o / 2, 0.082, 0.85], [c + o / 2, 0.082, -0.7], [c - o / 2, 0.082, -0.7]); for (const q of [-0.3, 0.3]) s.box(0x15181a, 0.3, 0.3, 0.06, c + q * o * 0.8, h - 0.95, 0.8).box(GLOW + (u > 0 ? 0x5aff7a : 0xff4a3a), 0.16, 0.16, 0.02, c + q * o * 0.8, h - 0.88, 0.835); for (let i = 0; i < 4; i++) s.box(GLOW + 0xffe2a8, 0.05, 0.03, 0.2, c - o * 0.4, h - 0.68, -0.6 + i * 0.4); }
  s.box(0x1f6a45, 3.0, 0.46, 0.05, 0, h - 0.54, 0.86).text('SR 99 TUNNEL', 0.3, 0, h - 0.45, 0.89, 0, 0xf2f4f0, { deep: 0.01, bold: 0.05 }); if (!s.lite) for (const u of [-W, W]) s.rail(STEEL, [[u, 0.8], [u, -0.8]], h + 0.12, 0.26, 0.3, 0.012);
}, { rot, hp: 90, bridge: true });

const MAR = 'Marion Street Pedestrian Bridge', UNI = 'Union Street Pedestrian Bridge', TH = 'West Thomas Street Overpass', BELL = 'Bell Street Pedestrian Bridge', LEN = 'Lenora Street Bridge', WEL = 'Weller Street Pedestrian Bridge', BLUE = METAL + 0x4f7f8f;
export const SPANS = [
  span('marion_bridge_1', MAR, [70.4, 2.2, 122.7], [78.6, 2.2, 117.5], 1.3, { legs: [[0.985, 1.25]], lamps: true, row: { hp: 60 } }), span('marion_bridge_2', MAR, [78.6, 2.2, 117.5], [84.4, 2.2, 113.95], 1.3, { legs: [[0.97, 1.25]], lamps: true }), span('marion_bridge_3', MAR, [84.4, 2.2, 113.95], [91.8, 2.2, 109.4], 1.3, { legs: [[0.985, 1.15]], lamps: true, row: { hp: 60 } }), span('marion_bridge_4', MAR, [91.8, 2.2, 109.4], [100.4, 2.2, 104.05], 1.3, { legs: [[0.96, 0.5]], lamps: true }),
  span('union_bridge', UNI, [33.0, 2.0, 27.2], [26.5, 2.0, 31.1], 1.1, { look: 'truss', legs: [[0.06, 0.85], [0.94, 0.85]], c: METAL + 0x3f4a50 }), lift('union_lift', UNI, 26.0, 32.75, 0.54, 3.1), flight('union_stairs', UNI, [33.5, 2.0, 27.4], [35.2, 0.05, 30.2], 0.9),
  span('lenora_bridge', LEN, [-50.9, 2.2, -40.8], [-45.6, 2.2, -46.7], 1.2, { look: 'truss', legs: [[0.06, 0], [0.94, 0]], c: METAL + 0x3f5f5a }), lift('lenora_lift', LEN, -51.6, -39.9, 0.84, 3.3), flight('lenora_stairs', LEN, [-45.1, 2.2, -47.2], [-42.9, 0.05, -49.6], 1.0),
  span('bell_bridge_1', BELL, [-97.0, 2.4, -64.7], [-93.4, 2.4, -68.8], 1.3, { look: 'arch', legs: [[0.1, 0]], c: METAL + 0xe4e6e2 }), span('bell_bridge_2', BELL, [-93.4, 2.4, -68.8], [-89.7, 2.4, -73.1], 1.3, { look: 'arch', legs: [[0.02, 0], [0.92, 0]], c: METAL + 0xe4e6e2 }), lift('bell_lift', BELL, -89.0, -73.9, 0.85, 3.5, METAL + 0xc4c8c6),
  span('thomas_ramp', TH, [-281.9, 0.1, -267.5], [-285.6, 1.62, -264.2], 1.1), span('thomas_bridge', TH, [-285.6, 1.62, -264.2], [-291.6, 1.62, -258.9], 1.2, { look: 'truss', legs: [[0.03, 0], [0.97, 0]], c: METAL + 0x8a4a3a }), span('thomas_ramp_2', TH, [-291.6, 1.62, -258.4], [-286.4, 0.86, -252.2], 1.1, { legs: [[0.5, 0]] }), span('thomas_ramp_3', TH, [-286.4, 0.86, -252.2], [-280.6, 0.08, -245.4], 1.1),
  span('weller_bridge_1', WEL, [199.0, 0.09, 242.7], [193.2, 0.09, 242.7], 1.5, { look: 'arch', c: BLUE }), span('weller_bridge_2', WEL, [193.2, 0.09, 242.7], [187.4, 0.09, 242.7], 1.5, { look: 'arch', c: BLUE }),
  portal('sr99_portal_north', -30.2, -305.9, 8.4, PI - 0.12), portal('sr99_portal_south', 103.9, 279.4, 4.8, 0.06, 2.0),
  // (the station plaza's gate and its clock, in the red and green of the quarter)
  row('id_station_gate', 'International District / Chinatown Station', 217.8, 239.0, 3.4, 1.2, 1.9, (s) => {
    const R = 0xb02a24, G = 0x2f6f56; for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-0.4, 0.4]) s.cyl(R, 0.06, 0.07, 1.35, 8, x, 0, z).box(0xb9b4a8, 0.2, 0.14, 0.2, x, 0, z); for (const z of [-0.4, 0.4]) s.box(R, 3.3, 0.1, 0.09, 0, 1.3, z).box(G, 3.2, 0.06, 0.07, 0, 1.12, z);
    s.hip(0x3f7f6a, 3.9, 1.5, 0.42, 0, 1.42, 0); s.text('INTERNATIONAL DISTRICT', 0.13, 0, 1.17, 0.45, 0, 0xf0d890, { deep: 0.01 }).text('CHINATOWN STATION', 0.13, 0, 1.17, -0.45, PI, 0xf0d890, { deep: 0.01 });
  }, { hp: 50, tint: 0xb02a24 }),
];
