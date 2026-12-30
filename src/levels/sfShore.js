// San Francisco's edge of the water by hand: the rail along the seawall, piles under the piers and steps up to their decks; Pier 7
// with its lamps, Pier 14, the ferries' gates, the cruise ship at Pier 27, the Alcatraz landing, Pier 39's forecourt with its
// round hall, Hyde Street Pier's gate and the beach of Aquatic Park. (sfHarbor.js: the boats.)
import { Q_LOW } from '../quality.js';
import * as THREE from 'three';
import { smooth, rect, oval } from './sfPaint.js';
import { hash } from './grantPark.js';
import { LEAFS, BLOOMS, pedestal } from './sfParks.js';
import { hull } from './sfHarbor.js';
import { carousel } from './sfGardens.js';

const TAU = Math.PI * 2, DECK = 0.8, IRON = 0x2f3c3a, WHITE = smooth(0xe8e6de), BLUE = smooth(0x1f4f9c), TIMBER = smooth(0x6d5a46);

/** Is there a building within pad of a spot? */
function builtTest(k) {
  return (x, z, pad = 0) => { let on = false; k.grid.forEachNear(x, z, 34 + pad, (b) => { if (on || b.destroyed) return; const q = b.obb, dx = x - b.x, dz = z - b.z; on = q ? Math.abs(dx * q.c - dz * q.s) < q.hw + pad && Math.abs(dx * q.s + dz * q.c) < q.hd + pad : Math.abs(dx) < b.w / 2 + pad && Math.abs(dz) < b.d / 2 + pad; }); return on; };
}

export function shore(k) {
  const built = builtTest(k); edges(k, built); pier7(k); pier14(k); ferryGates(k); pier27(k); alcatrazLanding(k); pier39(k); hydeStreet(k); aquatic(k); southBeach(k);
}

// ---- along every edge ----
function edges(k, built) {
  const { L, isWater, pointInPoly, piers, hard, flat, lite } = k, pub = new Set(['876', '877', '880', '882', '890', '903', '908', '915', '923', '930', '931', '872', '883'].map((n) => 'park_' + n));
  const walk = (R, step, fn) => { for (let i = 0; i < R.length; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % R.length], l = Math.hypot(bx - ax, bz - az); if (l < 0.3) continue; const n = Math.max(1, Math.round(l / step)), ux = (bx - ax) / l, uz = (bz - az) / l; for (let j = 0; j < n; j++) { const t = (j + 0.5) / n * l; fn(ax + ux * t, az + uz * t, ux, uz, l / n); } } };
  const on = (x, z) => !!piers?.on(x, z), rail = (x, z, ux, uz, l, fine) => { const y = on(x, z) ? DECK : 0; hard.piece(x, z, l / 2, Math.atan2(-uz, ux), (a) => { const c = smooth(IRON); a.box(c, l, 0.024, 0.034, 0, 0.226).box(c, l, 0.014, 0.014, 0, 0.12).box(c, l, 0.014, 0.014, 0, 0.04).box(c, 0.032, 0.25, 0.032, -l / 2); if (fine && !lite && !Q_LOW) for (let i = 1, n = Math.round(l / 0.09); i < n; i++) a.picket(c, 0.01, 0.17, -l / 2 + l * i / n, 0.05); }, y); };
  // the piers: piles where water is, a rail where the public walks, steps where the street is
  for (const p of L.parks) if (p.surface === 'pier' && p.polygon) {
    const R = p.polygon, open = pub.has(p.id); let a2 = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) a2 += R[j][0] * R[i][1] - R[i][0] * R[j][1]; if (Math.abs(a2) < 14) continue; const s = a2 > 0 ? 1 : -1;
    walk(R, lite ? 2.2 : 1.1, (x, z, ux, uz, l) => {
      const nx = uz * s, nz = -ux * s, qx = x + nx * 0.3, qz = z + nz * 0.3; if (!on(x - nx * 0.15, z - nz * 0.15)) return;
      if ((isWater(qx, qz) || isWater(x + nx * 0.9, z + nz * 0.9)) && !on(qx, qz)) { flat.at(x + nx * 0.04, 0, z + nz * 0.04, 0, (a) => a.lathe(TIMBER, [[0.085, -0.15], [0.075, DECK - 0.05]], 5)); if (open && !built(x, z, 0.1)) rail(x - nx * 0.12, z - nz * 0.12, ux, uz, l, p.id === 'park_890'); }
      else if (!on(qx, qz) && !isWater(x + nx * 0.9, z + nz * 0.9) && !isWater(qx, qz) && !built(x + nx * 0.35, z + nz * 0.35, 0.12) && !built(x - nx * 0.3, z - nz * 0.3)) hard.piece(x + nx * 0.42, z + nz * 0.42, l / 2, Math.atan2(-uz, ux), (a) => { const d = Math.sign(-Math.sin(Math.atan2(-uz, ux)) * -nx + Math.cos(Math.atan2(-uz, ux)) * nz) || 1; for (let i = 0; i < 4; i++) a.box(0xaaa496, l + 0.01, DECK * (4 - i) / 5, 0.21, 0, 0, d * (-0.3 + i * 0.2)); }, 0);
    });
  }
  // the seawall from Pier 39 round to South Beach, and along McCovey Cove
  for (const w of L.water) if (w.kind !== 'pond') for (const R of [w.polygon, ...(w.holes || [])]) walk(R, 1.1, (x, z, ux, uz, l) => {
    if (x < -130 || z > 345 || (z > 255 && z < 322) || on(x, z)) return;
    for (const s of [1, -1]) { const nx = uz * s, nz = -ux * s, lx = x - nx * 0.45, lz = z - nz * 0.45; if (!isWater(x + nx * 0.4, z + nz * 0.4) || isWater(lx, lz) || on(lx, lz) || on(x + nx * 0.4, z + nz * 0.4) || built(lx, lz, 0.05)) continue; rail(lx, lz, ux, uz, l); break; }
  });
  void pointInPoly;
}
/** Where a pier lies across a frame's v at u: [its middle, half its width], or null. */
const across = (k, F, u, reach = 3) => { let a = null, b = null; for (let v = -reach; v <= reach; v += 0.1) if (k.piers.on(...F.w(u, v))) { a ??= v; b = v; } return a === null ? null : [(a + b) / 2, (b - a) / 2]; };

// ---- Pier 7: timber, iron rails, a double row of lamps, benches with their backs to the bay ----
const lantern = (k) => (k.PR.lantern ||= k.protoOf((a) => { const c = smooth(0x26302e); a.lathe(c, [[0.1, 0], [0.1, 0.05], [0.075, 0.08], [0.07, 0.2], [0.05, 0.24], [0.034, 0.3], [0.026, 0.98], [0.045, 1.0], [0.05, 1.03]], 8).lathe('lit', [[0.045, 0], [0.09, 0.17]], 6, 0, 1.03, 0, { flat: true }).lathe(c, [[0.105, 0], [0.06, 0.06], [0.02, 0.09], [0.012, 0.13], [0, 0.15]], 6, 0, 1.2, 0, { flat: true }); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * TAU; a.limb(c, [Math.sin(t) * 0.045, 1.03, Math.cos(t) * 0.045], [Math.sin(t) * 0.094, 1.2, Math.cos(t) * 0.094], 0.006, 0.006, 3); } }));
function pier7(k) {
  const F = k.frame(158.4, -142.8, 0.6085); for (let i = 0; i < 17; i++) { const u = -23.6 + i * 2.95, q = across(k, F, u, 4); if (!q || q[1] < 0.5) continue; for (const s of [-1, 1]) { F.put(lantern(k), u, q[0] + s * (q[1] - 0.26), 0); if (q[1] < 1.6) F.bench(u + 1.45, q[0] + s * (q[1] - 0.3), s > 0 ? Math.PI : 0); } }
}
// ---- Pier 14: narrow and bare, steel chairs that turn ----
function pier14(k) {
  const F = k.frame(243.9, -22, 0.622), S = smooth(0xb4babc); for (let i = 0; i < 26; i++) { const u = -19 + i * 1.5, q = across(k, F, u); if (!q || q[1] < 0.3) continue; const s = i % 2 ? 1 : -1; if (i % 3 === 0) F.hard(u, q[0] + s * (q[1] - 0.32), 0.12, hash(i, 14) * 6, (a) => a.cyl(S, 0.02, 0.05, 0.1, 6).box(S, 0.13, 0.015, 0.12, 0, 0.1).box(S, 0.13, 0.13, 0.015, 0, 0.11, -0.06).box(S, 0.012, 0.06, 0.1, -0.065, 0.11).box(S, 0.012, 0.06, 0.1, 0.065, 0.11)); }
  { const q = across(k, F, 19.2, 4); if (q) F.hard(19.2, q[0], 0.5, 0, (a) => a.cyl(smooth(0x7d8a8c), 0.3, 0.32, 0.16, 14)); }
}

// ---- the ferries' gates: a float under a canopy, a gangway down to it ----
function ferryGates(k) {
  const gate = (id, name, [x, z], ry, l, w, from, H = 0.42) => { // (ry: along the float, its landward end first; from: where the gangway leaves the deck)
    k.placeWet(id, x, z, ry, [l, w, 1.0], (a) => { const S = smooth(0xd9dcda), D = smooth(0x5f6a6c), m = Math.max(3, Math.round(l / 1.9)); for (let i = 0; i <= m; i++) for (const s of [-1, 1]) a.limb(D, [-l * 0.44 + l * 0.88 * i / m, H, s * w * 0.3], [-l * 0.44 + l * 0.88 * i / m, H + 0.52, s * w * 0.38], 0.022, 0.018, 5); for (let i = 0; i < m; i++) { const u = -l * 0.44 + l * 0.88 * i / m, q = u + l * 0.88 / m; for (const s of [-1, 1]) a.face(S, ...(s > 0 ? [[u, H + 0.5, w * 0.46], [q, H + 0.5, w * 0.46], [q, H + 0.64, 0], [u, H + 0.64, 0]] : [[q, H + 0.5, -w * 0.46], [u, H + 0.5, -w * 0.46], [u, H + 0.64, 0], [q, H + 0.64, 0]])).face(smooth(0x9aa19f), ...(s > 0 ? [[u, H + 0.63, 0], [q, H + 0.63, 0], [q, H + 0.49, w * 0.46], [u, H + 0.49, w * 0.46]] : [[u, H + 0.49, -w * 0.46], [q, H + 0.49, -w * 0.46], [q, H + 0.63, 0], [u, H + 0.63, 0]])); } a.box(BLUE, 0.05, 0.16, w * 0.6, -l * 0.45, H + 0.5); a.at(-l * 0.45 - 0.03, H + 0.53, 0, -Math.PI / 2, (b) => b.text(WHITE, name.toUpperCase(), 0.1, 0, 0, 0.01)); for (const u of [-0.25, 0.25]) a.box(smooth(0xe0b23a), 0.4, 0.05, 0.05, l * u, H, w * 0.46); }, { name, hp: 45, soft: true, tint: 0xd9dcda });
    const e = [x - Math.cos(ry) * l * 0.42, z + Math.sin(ry) * l * 0.42], g = Math.hypot(e[0] - from[0], e[1] - from[1]), r = Math.atan2(-(e[1] - from[1]), e[0] - from[0]); if (g < 1) return; const y0 = k.piers.on(...from) ? DECK : 0.05, y1 = H + 0.02; // (a truss from the deck down to the float)
    k.placeWet(id + '_gangway', (e[0] + from[0]) / 2, (e[1] + from[1]) / 2, r, [g, 0.6, DECK + 0.4], (a) => { const D = smooth(0x7a8688), P = (t, y, v) => [-g / 2 + g * t, y0 + (y1 - y0) * t + y, v]; a.face(smooth(0x8f9698), P(0, 0.02, 0.24), P(1, 0.02, 0.24), P(1, 0.02, -0.24), P(0, 0.02, -0.24)).face(smooth(0x5a6264), P(0, -0.02, -0.24), P(1, -0.02, -0.24), P(1, -0.02, 0.24), P(0, -0.02, 0.24)); const n = Math.max(3, Math.round(g / 0.7)); for (const v of [-0.25, 0.25]) { a.limb(D, P(0, 0.3, v), P(1, 0.3, v), 0.018, 0.018, 4).limb(D, P(0, 0, v), P(1, 0, v), 0.026, 0.026, 4); for (let i = 0; i <= n; i++) { a.limb(D, P(i / n, 0, v), P(i / n, 0.3, v), 0.012, 0.012, 3); if (i < n) a.limb(D, P(i / n, i % 2 ? 0.3 : 0, v), P((i + 1) / n, i % 2 ? 0 : 0.3, v), 0.009, 0.009, 3); } } }, { hp: 30, soft: true, tint: 0x7a8688 });
  };
  gate('ferry_gate_b', 'Gate B', [197.2, -84.3], 0.635, 7.6, 2.2, [188.4, -78.6]);
  gate('ferry_gate_e', 'Gate E', [227.3, -46.8], 0.625, 7.6, 2.2, [217.6, -41.0]);
  gate('ferry_gate_f', 'Gate F', [233.2, -38.7], 0.63, 7.6, 2.2, [223.3, -32.7]);
  gate('ferry_gate_g', 'Gate G', [239.1, -30.7], 0.63, 7.6, 2.2, [229.3, -24.6]);
  gate('pier41_gate_4', 'Gate 4', [-111.0, -355.2], 2.17, 3.7, 1.1, [-110.6, -351.1]); gate('pier41_gate_3', 'Gate 3', [-118.7, -356.5], 2.18, 3.5, 1.1, [-118.6, -352.7]);
  // Mahatma Gandhi's plinth on the Ferry Plaza, benches and lamps round it
  k.place('gandhi_plinth', 213.2, -51.7, -0.94, [0.7, 0.7, 0.24], (a) => pedestal(a, 0x8a857b, 0.56, 0.22, 0.56, { plate: true }), { name: 'Mahatma Gandhi', hp: 35, soft: true });
  for (const [x, z] of [[205.5, -52.5], [213.0, -47.5], [220.6, -53.8], [212.2, -39.5], [217.4, -34.6], [222.6, -27.4]]) k.lamp(x, z); for (const [x, z, r] of [[210.2, -49.8, 0.63], [216.0, -50.4, -0.94], [208.2, -46.2, -0.94]]) k.bench(x, z, r);
}

// ---- Pier 27: a ship of the line in from the sea, her side to the terminal ----
function pier27(k) {
  const L = 48, B = 6.2, A = k.frame(70.95, -279, 1.4535), lite = k.lite;
  k.placeWet('cruise_ship', ...A.w(0, 0), A.r, [L * 0.96, B, 10.4], (a) => a.at(0, 0.2, 0, 0, () => {
    const W = smooth(0xf0efea), N = smooth(0x1d3454), G = 'glassD', Y = smooth(0xe39a2c); hull(a, N, L, B, 1.9, { rake: 0.05, sheer: 0.22, stern: 0.9, full: 0.7 });
    const tier = (y, h, x0, x1, w, i) => { const R = [[x0, w / 2], [x1 - w * 0.55, w / 2], [x1 - w * 0.12, w * 0.26], [x1, 0], [x1 - w * 0.12, -w * 0.26], [x1 - w * 0.55, -w / 2], [x0, -w / 2]]; a.prism(W, R, y, h, { top: smooth(0xbfb8a6) }); for (const s of [1, -1]) a.at(0, 0, s * w / 2, s > 0 ? 0 : Math.PI, (b) => { const l0 = x0 + 0.5, l1 = x1 - w * 0.55 - 0.4, m = (l0 + l1) / 2 * s, l = l1 - l0; b.pane(i < 2 ? G : smooth(0x33434e), l, h * 0.52, m, y + h * 0.3, 0.012); if (i > 1 && !lite) { b.box(W, l, 0.05, 0.1, m, y + h * 0.24, 0.05); for (let j = 0, n = Math.round(l / 0.62); j <= n; j++) b.box(W, 0.045, h * 0.8, 0.09, m - l / 2 + l * j / n, y + h * 0.1, 0.045); } }); };
    tier(1.85, 0.62, -22.6, 20.6, B * 0.94, 0); tier(2.47, 0.55, -22.0, 19.6, B * 0.92, 1); for (let i = 0; i < 6; i++) tier(3.02 + i * 0.5, 0.5, -21.6 + i * 0.35, 18.6 - i * 0.55, B * 0.92, 2 + i); // (six decks of balconies)
    tier(6.02, 0.55, -17.5, 15.4, B * 0.86, 0); a.pane(G, 0, 0, 0, 0); a.at(15.4, 6.15, 0, Math.PI / 2, (b) => b.box(smooth(0x26343e), B * 1.02, 0.3, 0.5, 0, 0, -0.9)); a.box('pool', 6, 0.03, 1.6, 2, 6.58).box(W, 0.12, 0.5, B * 0.8, -1.8, 6.57).box(W, 9, 0.5, 0.9, -8.5, 6.57, 1.9).box(W, 9, 0.5, 0.9, -8.5, 6.57, -1.9);
    a.prism(N, rect(3.2, 1.9, -11.5), 6.57, 1.9, { up: rect(2.2, 1.5, -12.4), top: smooth(0x15181a) }).box(Y, 2.6, 0.3, 1.86, -11.9, 7.5); a.limb(W, [9.5, 6.57, 0], [9.0, 9.2, 0], 0.16, 0.05, 6).box(W, 0.12, 0.08, 1.5, 9.2, 8.2).ball(W, 0.38, 6.8, 7.2, 1.2, 1, 1, 1, 9).ball(W, 0.38, 6.8, 7.2, -1.2, 1, 1, 1, 9);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) a.at(-14 + i * 3.3, 2.5, s * B * 0.49, 0, (b) => b.ball(Y, 0.26, 0, 0.1, 0, 3.2, 0.85, 1, 6).box(W, 1.3, 0.1, 0.34, 0, -0.08)); for (let i = 0; i < 40; i++) a.ball('lit', 0.03, -20 + i, 6.66 + Math.abs(Math.sin(i * 0.31)) * 1.1, 0, 1, 1, 1, 4);
  }), { name: 'Cruise Ship', hp: 620, soft: false, tint: 0xe6e4dc, y0: 0, onWater: true });
  for (const u of [-19, 0, 17]) { const q = A.w(u, 3.6); void q; } // (she lies clear of the terminal's fenders)
  // the plaza before the terminal: light masts, benches of timber, a row of flags
  const P = k.frame(47, -261.8, 0.12); for (let i = 0; i < 6; i++) P.put([k.PR.flagUS, k.PR.flagCA, k.PR.flagSF][i % 3], -4.5 + i * 1.8, 1.9, 0); for (const [u, v] of [[-6, -1], [0, -1.2], [5.8, -1], [-3, 4], [4, 5]]) P.lamp(u, v); for (const [u, v] of [[-3.4, 0.7], [0.4, 0.7], [3.6, 0.7]]) P.hard(u, v, 0.8, 0, (a) => a.box(smooth(0x8f7450), 1.6, 0.05, 0.3, 0, 0.1).box(0xa9a49a, 1.4, 0.1, 0.22));
}

// ---- Alcatraz Landing, between Piers 31 and 33 ----
function alcatrazLanding(k) {
  const A = k.frame(4.0, -303.2, -0.585), G = smooth(0x3f4a48); // (u along the seawall, v to the street)
  A.place('alcatraz_landing', 0.2, -0.6, 0, [3.6, 0.6, 1.15], (a) => { for (const s of [-1, 1]) a.box(0x8a857b, 0.3, 0.95, 0.4, s * 1.55).box(0x9a958a, 0.36, 0.06, 0.46, s * 1.55, 0.95); a.box(G, 3.5, 0.3, 0.14, 0, 0.8).at(0, 0, 0, Math.PI, (b) => b.text(WHITE, 'ALCATRAZ LANDING', 0.15, 0, 0.87, 0.075)).text(WHITE, 'ALCATRAZ LANDING', 0.15, 0, 0.87, 0.075); }, { name: 'Alcatraz Landing', hp: 45, soft: true });
  A.place('alcatraz_tickets', -2.6, 0.9, 0, [1.2, 0.8, 0.7], (a) => a.box(smooth(0x59685f), 1.1, 0.5, 0.65).pane('glassWarm', 0.8, 0.22, 0, 0.2, 0.33).box(smooth(0xd8d2c0), 1.3, 0.05, 0.95, 0, 0.5, 0.1).text(WHITE, 'TICKETS', 0.09, 0, 0.56, 0.4, 0.02), { hp: 25, soft: true });
  for (let i = 0; i < 3; i++) A.railing([[-1.2, 0.5 + i * 0.45], [2.4, 0.5 + i * 0.45]], 0.2, 0x8a9294, { bars: 0 }); A.lamp(-3.6, 0.2).lamp(3.2, 0.2);
  k.placeWet('alcatraz_gangway', 3.2, -307.1, Math.atan2(2.2, 1.4), [2.9, 0.6, 0.6], (a) => { const D = smooth(0x7a8688); a.box(smooth(0x8f9698), 2.9, 0.04, 0.5, 0, 0.42); for (const v of [-0.25, 0.25]) { a.box(D, 2.9, 0.03, 0.03, 0, 0.72, v); for (let i = 0; i < 5; i++) a.box(D, 0.025, 0.28, 0.025, -1.4 + i * 0.7, 0.44, v); } }, { hp: 20, soft: true });
}

// ---- Pier 39 ----
/** The round hall at its head: shingled, eight-sided, a white lantern on the roof with the flag; the blue board over the doors. */
function pierHall(a) {
  const S = 0x6b5a4a, R = 0x7d766c, W = smooth(0xe4e1d6), O = oval(3.05, 2.75, 10, 0, 0, TAU / 20), k = (f) => oval(3.05 * f, 2.75 * f, 10, 0, 0, TAU / 20);
  a.prism(S, O, 0, 1.25).band(W, O, 1.2, 0.12, 0.07).sides(O, (b, l, i) => { b.pane('glassWarm', l * 0.62, 0.5, 0, 0.12, 0.014).pane(W, l * 0.7, 0.04, 0, 0.64, 0.02).pane('glassD', l * 0.6, 0.22, 0, 0.84, 0.014); b.box(W, 0.04, 1.2, 0.05, -l / 2, 0, 0.02); if (i % 2 === 0) b.awning(0x2a5aa0, l * 0.66, 0.14, 0.24, 0, 0.6); });
  a.prism(R, k(1.12), 1.3, 0.62, { up: k(0.42), top: R }).prism(W, k(0.3), 1.85, 0.36, {}).sides(k(0.3), (b, l) => b.pane('glassW', l * 0.66, 0.2, 0, 1.94, 0.012)); a.prism(W, k(0.36), 2.2, 0.3, { up: k(0.04), top: W }).flag('us', 1.15, 0, 2.45, 0, 0.5, 0.95);
  a.at(0, 0, 2.68, 0, (b) => b.box(W, 2.1, 0.5, 0.1, 0, 1.12, 0.05).box(BLUE, 1.98, 0.4, 0.1, 0, 1.17, 0.07).text(WHITE, 'PIER 39', 0.26, 0, 1.24, 0.125, 0.02, 0.2)); a.box(0x7d4a3c, 1.5, 0.85, 0.5, 0, 0, 2.55).pane('glassD', 0.9, 0.6, 0, 0.02, 2.81); // (the brick porch)
}
/** The shops beside it: grey boards, white trim, a gable to the forecourt, a gallery along the upper floor. */
function pierShops(a) {
  const C = 0x8f979c, W = smooth(0xe4e1d6), w = 6.0, d = 12.6; a.prism(C, rect(w, d), 0, 1.7).gable(smooth(0x6b6f70), w + 0.4, 0.85, d, 0, 1.7, 0, 0, C, 0.16);
  a.sides(rect(w, d), (b, l, i) => { const n = Math.round(l / 1.05); for (let j = 0; j < n; j++) { const x = -l / 2 + l * (j + 0.5) / n; b.pane(j % 3 ? 'glassD' : 'glassWarm', l / n * 0.74, 0.5, x, 0.1, 0.014).box(W, 0.05, 1.66, 0.04, -l / 2 + l * j / n, 0, 0.02).pane('glassD', 0.4, 0.4, x, 1.12, 0.014).box(W, 0.5, 0.04, 0.03, x, 1.08, 0.02); if (j % 2 === 0) b.awning([0x2a5aa0, 0x9a3a30, 0x3a6a4a][(i + j) % 3], l / n * 0.8, 0.12, 0.26, x, 0.62); } b.box(W, l + 0.1, 0.05, 0.42, 0, 0.86, 0.2).box(W, l + 0.1, 0.02, 0.02, 0, 1.08, 0.4); if (!a.lite) for (let j = 0, m = Math.round(l / 0.3); j <= m; j++) b.box(W, 0.016, 0.2, 0.016, -l / 2 + l * j / m, 0.9, 0.4); });
  for (const z of [-4, 0, 4]) a.at(0, 1.95, z, Math.PI / 2, (b) => b.gable(smooth(0x6b6f70), 1.4, 0.45, w * 0.72, 0, 0.05, 0, 0, C, 0.08)); a.flag(0x1f4f9c, 1.0, 0, 2.5, d / 2 - 0.3, 0.4, 0.9);
}
export const PIER39 = {
  building_a: { draw: pierHall, rotY: -0.13, size: [6.1, 5.5], stone: 0x6b5a4a, onWater: true },
  building_q: { draw: pierShops, rotY: -0.13, size: [6.0, 12.6], stone: 0x8f979c, onWater: true },
};
function pier39(k) {
  const F = k.frame(-97.5, -342.6, -0.13); // (u along the street, v to the water is minus)
  F.ring(smooth(0x9a5a48), -2.9, -1.2, 1.9, 0.22, 0.054).ring(smooth(0xc4baa6), -2.9, -1.2, 1.55, 0.14, 0.062).ring(smooth(0x9a5a48), -2.9, -1.2, 1.2, 0.16, 0.07); // (the paving about the crab)
  for (const [u, v, r] of [[-7.4, 0.4, 1.25], [2.2, 0.9, 1.4], [6.4, 0.2, 1.1], [-0.2, 1.5, 0.7]]) { F.hard(u, v, r, 0, (a) => a.lathe(0xb0a898, [[r, 0], [r, 0.17], [r - 0.1, 0.17], [r - 0.1, 0.1]], 22).lid(smooth(0x4a3a2a), oval(r - 0.1, r - 0.1, 22), 0.12)); for (let i = 0, n = Math.round(r * r * 15); i < n; i++) { const t = i * 2.39996, q = Math.sqrt((i + 0.5) / n) * (r - 0.2), c = [BLOOMS.red, BLOOMS.yellow, BLOOMS.violet, BLOOMS.white][Math.floor(q / r * 3.99)]; F.bush(u + Math.cos(t) * q, v + Math.sin(t) * q, 0.2, 0.2, LEAFS.light, { y: 0.1, n: 5 }).bush(u + Math.cos(t) * q, v + Math.sin(t) * q, 0.2, 0.22, c, { y: 0.13, flower: 1, n: 5, card: 0.5 }); } }
  const pennant = (k.PR.pennant39 ||= k.protoOf((a) => { a.cyl(smooth(0xb4b0a4), 0.07, 0.09, 0.06, 8); [[0x1f4f9c, 3.1], [0xe8e6de, 2.62], [0x1f4f9c, 2.14]].forEach(([c, h]) => a.flag(c, h, 0, 0, 0, 0.5, 1.15)); })); for (let i = 0; i < 6; i++) F.put(pennant, 3.0 + i * 1.05, -1.7, 0);
  for (const [u, v] of [[-9.6, -0.8], [-5.4, 1.5], [0.2, -2.0], [4.4, 1.7], [9.2, -0.6]]) F.put(lantern(k), u, v); for (const [u, v, r] of [[-5.2, -0.5, 0], [0.1, 0.2, 0], [4.2, -0.6, 0], [-8.8, 1.8, 0]]) F.bench(u, v, r);
  // the way between the shops: carts under striped awnings, lamps, bunting overhead; the carousel, two storeys, near the bay
  const P = k.frame(-103.5, -381.2, 0.325), cart = (c) => (k.PR['cart' + c] ||= k.protoOf((a) => { const w = smooth(0x8a6a46); a.box(w, 0.8, 0.3, 0.42, 0, 0.06).box(smooth(0xd8cfb8), 0.86, 0.03, 0.48, 0, 0.36); for (const u of [-0.38, 0.38]) for (const v of [-0.2, 0.2]) a.box(w, 0.03, 0.5, 0.03, u, 0.3, v); for (let i = 0; i < 6; i++) { const u0 = -0.5 + i / 6, u1 = u0 + 1 / 6, q = smooth(i % 2 ? 0xeae6da : c); a.face(q, [u0, 0.76, 0.34], [u1, 0.76, 0.34], [u1, 0.94, 0], [u0, 0.94, 0]).face(q, [u1, 0.76, -0.34], [u0, 0.76, -0.34], [u0, 0.94, 0], [u1, 0.94, 0]).face(q, [u0, 0.69, 0.345], [u1, 0.69, 0.345], [u1, 0.76, 0.34], [u0, 0.76, 0.34]); } for (let i = 0; i < 5; i++) a.ball(smooth([0xd8442f, 0xe0a030, 0x3f8a5a, 0x2f6fae, 0xc05a9a][i]), 0.055, -0.3 + i * 0.15, 0.42, 0.08, 1, 1, 1, 6); }));
  const lane = P.r; void lane; for (let i = 0; i < 9; i++) { const v = 24 - i * 5.2; P.put(lantern(k), (i % 2 ? 1 : -1) * 1.15, v); if (i !== 7) P.put(cart(i % 2 ? 0xb8302a : 0x2f6fae), (i % 2 ? -1 : 1) * 0.9, v - 2.2, i % 2 ? Math.PI / 2 : -Math.PI / 2); }
  { const [x, z] = P.w(-0.2, -14.4); carousel(k, 'san_francisco_carousel', x, z, 1.75, 2.15, [0.05, 0.78], 'San Francisco Carousel', { top: 0x2f5a9a }); }
}

// ---- Hyde Street Pier and Aquatic Park ----
function hydeStreet(k) {
  k.place('hyde_street_pier_gate', -292.3, -341.3, -0.12, [3.4, 0.5, 1.6], (a) => { const M = smooth(0x6a2f2a), C = smooth(0xe6dcc0); for (const s of [-1, 1]) a.box(M, 0.24, 1.15, 0.24, s * 1.55).box(M, 0.32, 0.06, 0.32, s * 1.55, 1.15).ball(M, 0.13, s * 1.55, 1.32, 0, 1, 1, 1, 8); const n = 10, y = (u) => 1.0 + 0.3 * (1 - u * u); for (const s of [0, 1]) a.at(0, 0, 0, s * Math.PI, (b) => { for (let i = 0; i < n; i++) { const p = -1 + 2 * i / n, q = p + 2 / n; b.face(M, [p * 1.45, y(p) - 0.34, 0.05], [q * 1.45, y(q) - 0.34, 0.05], [q * 1.45, y(q), 0.05], [p * 1.45, y(p), 0.05]).face(M, [p * 1.45, y(p), 0.05], [q * 1.45, y(q), 0.05], [q * 1.45, y(q), -0.05], [p * 1.45, y(p), -0.05]); } b.text(C, 'HYDE STREET PIER', 0.19, 0, 0.96, 0.06); }); a.box(WHITE, 1.9, 0.02, 0.02, 0, 0.62).at(0, 0, 0, 0, (b) => b.box(WHITE, 1.8, 0.2, 0.05, 0, 0.42).text(M, 'HISTORIC SHIPS', 0.13, 0, 0.455, 0.03)); }, { name: 'Hyde Street Pier', hp: 40, soft: true, tint: 0x6a2f2a });
  // the pier office and lamps along it, crates, anchors, a donkey engine
  const D = [-0.69, -0.724], at = (t, o) => [-299 + D[0] * t + 0.724 * o, -360 + D[1] * t - 0.69 * o], r = Math.atan2(-D[1], D[0]); for (let i = 0; i < 9; i++) { const [x, z] = at(-6 + i * 4.2, i % 2 ? 0.75 : -0.75); if (k.piers.on(x, z)) k.put(lantern(k), x, z, r); }
  for (const [x, z, s] of [[-294.6, -350.6, 1], [-297.6, -356.2, 0.8]]) if (k.piers.on(x, z)) k.hard.piece(x, z, 0.4, r + 1, (a) => { const I = smooth(0x33302c); a.limb(I, [-0.45 * s, 0.05, 0], [0.4 * s, 0.1, 0], 0.045, 0.035, 6).limb(I, [0.35 * s, 0.1, 0], [0.12 * s, 0.05, 0.32 * s], 0.05, 0.02, 5).limb(I, [0.35 * s, 0.1, 0], [0.12 * s, 0.05, -0.32 * s], 0.05, 0.02, 5).limb(smooth(0x6a563e), [-0.42 * s, 0.05, -0.3 * s], [-0.42 * s, 0.09, 0.3 * s], 0.03, 0.03, 5); }, DECK);
  if (k.piers.on(-291.8, -347.4)) k.place('pier_office', -291.9, -348.2, -0.15, [1.1, 0.9, 0.95], (a) => { const C = 0xd6d2c4; a.prism(C, rect(1.0, 0.8), 0, 0.6).gable(smooth(0x5a4a42), 1.15, 0.32, 0.95, 0, 0.6, 0, 0, C, 0.08).pane('glassD', 0.26, 0.26, -0.24, 0.22, 0.414).pane(smooth(0x3f5a4a), 0.22, 0.44, 0.2, 0, 0.414); }, { hp: 25, soft: true });
}
function aquatic(k) {
  // the beach: bathers' towels, two white rowing boats of the swimming clubs drawn up, a lifebuoy post; the promenade's benches look at the cove
  const S = [[0xb8402f, 0xf0ead8], [0x2f6a9a, 0xf0ead8], [0xe0a83a, 0x3f7a6a]]; let n = 0; k.scatter([[[[-338, -313], [-302, -333], [-300, -329], [-336, -308.6]]]], 1.9, (x, z, q) => { if (n > 22 || q > 0.6 || k.isWater(x, z) || k.paved(x, z, 0.3)) return; n++; const [c, d] = S[n % 3]; k.hard.piece(x, z, 0.25, q * 9, (a) => { a.box(smooth(c), 0.38, 0.012, 0.2, 0, 0.012); for (const u of [-0.1, 0.05]) a.box(smooth(d), 0.05, 0.014, 0.2, u, 0.0125); }, 0.045); });
  for (const [x, z, r] of [[-304.8, -331.0, 0.9], [-306.0, -330.3, 0.8]]) if (!k.isWater(x, z)) k.hard.piece(x, z, 0.6, r, (a) => { const w = smooth(0xe8e4d8), t = smooth(0x9a7650); for (const s of [-1, 1]) a.face(w, [-0.55, 0.05, s * 0.05], [0.5, 0.05, s * 0.05], [0.62, 0.2, s * 0.17], [-0.6, 0.2, s * 0.17]).face(t, [-0.6, 0.2, s * 0.165], [0.62, 0.2, s * 0.165], [0.5, 0.05, s * 0.045], [-0.55, 0.05, s * 0.045]); for (const u of [-0.25, 0.05, 0.3]) a.box(t, 0.09, 0.015, 0.3, u, 0.14); }, 0.045);
}

// ---- Brannan Street Wharf and the shade frames over its walk ----
function southBeach(k) {
  const F = k.frame(296.6, 199.2, -1.45); for (const u of [-6.6, 0.4, 7]) { const [x, z] = F.w(u, -2.0); if (k.blocked(x, z)) continue; F.hard(u, -2.0, 1.2, 0, (a) => { const s = smooth(0x8a9294), w = smooth(0x9a7650); for (const e of [-1.2, 1.2]) for (const v of [-0.4, 0.4]) a.box(s, 0.05, 0.62, 0.05, e, 0, v); for (const v of [-0.4, 0.4]) a.box(s, 2.6, 0.04, 0.05, 0, 0.62, v); for (let i = 0; i < 12; i++) a.box(w, 0.06, 0.03, 1.1, -1.2 + i * 0.218, 0.66); a.box(w, 1.8, 0.05, 0.24, 0, 0.13).box(s, 1.6, 0.13, 0.12); }); }
  for (let i = 0; i < 5; i++) { const [x, z] = F.w(-11 + i * 5.4, -2.9); if (!k.blocked(x, z)) k.lamp(x, z); }
}
