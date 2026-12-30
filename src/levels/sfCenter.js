// The Embarcadero Center's lower floors by hand: three storeys of ribbed concrete with planted terraces at the foot of the towers, the footbridges over
// the streets between them; Maritime Plaza, a garden on a garage, and One Maritime Plaza in its frame of crosses. (sfPaint.js)
import { rect, grow } from './sfPaint.js';

const V = Math.PI / 2, C = 0xbdb5a4, CS = 0xa39b8b, ROT = 0.157, LEAF = [0x4f6a42, 0x5c7649, 0x46603d, 0x69804f], TINT = [[1.15, 1.2, 1], [1.6, 1.6, 1.15], [2, 1.6, 1], [2.2, 2, 1.1]], BRICK = 0x8a7466;
const O = [100, -52], spot = (x, z) => [Math.round((O[0] + x * Math.cos(ROT) + z * Math.sin(ROT)) * 100) / 100, Math.round((O[1] - x * Math.sin(ROT) + z * Math.cos(ROT)) * 100) / 100];
/** Leaves at (x, y, z), r wide and h high: noted down for centerGreens (sfGardens.js), which plants them; the one stone of a building has none. */
const leaves = (a, x, y, z, r, h, i) => { if (!a.leafs) return; const [c, s, X, Y, Z] = a.F; a.leafs.push([X + x * c + z * s, Y + y, Z - x * s + z * c, r, h, TINT[i % 4]]); };
/** Green in a trough l long along x. */
function plants(a, l, x, y, z, d = 0.34) { a.box(CS, l, 0.16, d, x, y, z); const n = Math.max(2, Math.round(l / (a.lite ? 1.4 : 0.5))); for (let i = 0; i < n; i++) { const u = x - l / 2 + l * (i + 0.5) / n, r = d * (0.62 + 0.24 * Math.sin(i * 2.4 + x)); leaves(a, u, y + 0.1, z, r, r * (1.5 + 0.4 * Math.sin(i * 4.1)), i * 7 + (x > 0 ? 1 : 2)); } }
/** A parapet of ribbed concrete along a wall l wide. */
function rib(b, l, y, h, z = 0) { b.pane(C, l, h, 0, y, z); if (!b.lite) { const n = Math.round(l / 0.2); for (let i = 0; i < n; i++) b.pane(CS, 0.055, h - 0.05, -l / 2 + l * (i + 0.5) / n, y + 0.01, z + 0.012); } }
function podium(a, R, o = {}) {
  const H = 0.8;
  for (let k = 0; k < 3; k++) {
    const q = k ? grow(R, -0.75 * k) : R, y = k * H, wall = grow(q, -0.12);
    a.sides(wall, (b, l, i) => { if (l < 0.3) return; const n = Math.max(1, Math.round(l / 1.15)); b.wall(CS, l, y, H - 0.02, b.row(n, l, { w: l / n * 0.8, h: 0.5, y: 0.03, glass: k ? 'glassD' : i % 2 ? 'glassWarm' : 'glassD', frame: 0x4a4640, mv: 3, mh: 1 }), { deep: 0.12 }); if (!k && !b.lite) for (let j = 0; j < n; j++) if ((j * 3 + i) % 4 !== 0) b.pane([0x5a4a42, 0x3f5560, 0x6b5a3e, 0x4b5b48][(j + i * 3) % 4], l / n * 0.8, 0.1, -l / 2 + l * (j + 0.5) / n, 0.54, 0.016); for (let j = 0; j <= n; j++) b.box(C, 0.14, H, 0.16, Math.max(-l / 2 + 0.07, Math.min(l / 2 - 0.07, -l / 2 + l * j / n)), y, 0.06); });
    a.sides(q, (b, l) => { rib(b, l, y + H - 0.2, 0.5); b.at(0, 0, -0.1, Math.PI, (e) => e.pane(C, l - 0.2, 0.24, 0, y + H + 0.06)); b.face(C, [-l / 2, y + H + 0.3, 0], [l / 2, y + H + 0.3, 0], [l / 2 - 0.1, y + H + 0.3, -0.1], [-l / 2 + 0.1, y + H + 0.3, -0.1]); b.face(CS, [l / 2, y + H - 0.2, 0], [-l / 2, y + H - 0.2, 0], [-l / 2 + 0.12, y + H - 0.2, -0.12], [l / 2 - 0.12, y + H - 0.2, -0.12]); if (l > 2.4) plants(b, l - 1.2, 0, y + H + 0.04, -0.34); });
    a.lid(k === 2 ? 0xa9a399 : BRICK, q, y + H + 0.04);
  }
  for (const [x, z] of o.stairs || []) a.at(x, 0, z, 0, (b) => { b.cyl(C, 0.16, 0.16, 2.9, 8); const n = b.lite ? 10 : 30; for (let i = 0; i < n; i++) b.at(0, i * 2.45 / n, 0, i * 12.6 / n, (e) => { e.box(CS, 0.24, 0.07, 0.62, 0, 0, 0.44); if (!e.lite) e.pane(C, 0.27, 0.36, 0, -0.03, 0.76).at(0, 0, 0.74, Math.PI, (f) => f.pane(C, 0.27, 0.36, 0, -0.03)); }); b.cyl(C, 0.3, 0.3, 0.05, 10, 0, 2.9, 0); });
  for (const [w, d, x, z] of o.top || []) a.box(C, w, 0.55, d, x, 2.44, z).box('glassD', w * 0.6, 0.05, d * 0.6, x, 3.0, z);
  if (!a.lite) for (const [x, z] of o.seats || []) { a.cyl(0xd8d2c4, 0.14, 0.14, 0.02, 8, x, 2.58, z).lathe(0xb8503c, [[0.32, 0], [0, 0.14]], 8, x, 2.85, z).limb(0x8a8a86, [x, 2.44, z], [x, 2.98, z], 0.015, 0.015, 4); }
}
/** A footbridge along x, l long, its deck at 1.5: over the cars. legs: where it stands on the ground. */
const bridge = (l, { legs = [], down = 0, y = 1.5, w = 1.0 } = {}) => (a) => {
  a.box(C, l, 0.2, w, 0, y - 0.2, 0); for (const s of [0, 1]) a.at(0, 0, 0, s * Math.PI, (b) => b.at(0, 0, w / 2 + 0.06, 0, (q) => { rib(q, l, y - 0.26, 0.6); q.at(0, 0, -0.08, Math.PI, (e) => e.pane(C, l, 0.36, 0, y - 0.02)); q.box(CS, l, 0.04, 0.12, 0, y + 0.33, -0.04).face(CS, [l / 2, y - 0.26, 0], [-l / 2, y - 0.26, 0], [-l / 2, y - 0.2, -0.1], [l / 2, y - 0.2, -0.1]); plants(q, l - 0.5, 0, y + 0.02, -0.22, 0.2); })); a.box(BRICK, l, 0.02, w - 0.4, 0, y, 0);
  for (let i = 0; i < Math.round(l / 1.2); i++) a.box('lit', 0.3, 0.02, 0.12, -l / 2 + 0.6 + i * 1.2, y - 0.225, 0); for (const x of legs) a.box(C, 0.34, y - 0.2, 0.62, x, 0, 0);
  if (down) for (let i = 0; i < 10; i++) a.box(CS, 0.24, 0.12, w - 0.2, down * (l / 2 + 0.12 + i * 0.22), y - 0.13 - i * 0.15, 0);
};
function maritime(a) {
  const B = 0x5a554d, F = 0x77716a, G = 'glassB', W = 6.7, D = 12.9, y0 = 1.2, y1 = 3.0, T = 4.9, top = 24.2, T4 = y1 + 4 * T;
  a.sides(rect(W - 1.7, D - 1.7), (b, l) => b.wall('glassD', l, y0, y1 - y0, [])); a.sides(rect(W - 0.5, D - 0.5), (b, l, i) => { const n = i % 2 ? 24 : 12; b.grid(B, l, y1, T * 4 / 24, n, 24, { pier: 0.16, sp: 0.3, glass: G, deep: 0.05 }); b.wall(0x2f2a24, l, T4, top - T4); if (!b.lite) for (let k = 0; k < 7; k++) b.pane(B, l, 0.1, 0, T4 + 0.12 + k * 0.21, 0.02); }); a.lid(0x4a443c, rect(W - 0.5, D - 0.5), y1, true).lid(0x6f6a62, rect(W, D), top - 0.15).box(0x4a443c, W - 2, 0.5, D - 4, 0, top - 0.15, 0);
  a.sides(rect(W, D), (b, l, i) => { const n = i % 2 ? 4 : 2, w = l / n, q = 0.12; for (let j = 0; j <= n; j++) b.box(F, j % n ? 0.26 : 0.34, top - y0, 0.26, Math.max(-l / 2 + 0.13, Math.min(l / 2 - 0.13, -l / 2 + j * w)), y0, -0.1); for (let j = 0; j < n; j++) { const x = -l / 2 + (j + 0.5) * w; b.box(F, 0.12, top - y1, 0.12, x, y1, -0.05); for (const e of [-1, 1]) { b.limb(F, [x + e * w / 2, y1, 0], [x + e * w * 0.13, y0, 0], q, q, 4); for (let k = 0; k < 4; k++) b.limb(F, [x + e * w / 2, y1 + k * T, 0], [x - e * w / 2, y1 + (k + 1) * T, 0], q, q, 4); } } for (let k = 0; k <= 4; k++) b.box(F, l, k % 4 ? 0.13 : 0.3, 0.2, 0, y1 + k * T - 0.07, -0.05); b.box(F, l + 0.1, 0.26, 0.3, 0, top - 0.24, -0.1); });
}
/** The garage's block, its deck a garden; +x is down Clay Street toward the Bay. */
function plaza(a) {
  const W = 36.5, D = 14.1, y = 1.2, HG = 0x4a6340; a.sides(rect(W, D), (b, l) => { const n = Math.round(l / 1.5); b.wall(CS, l, 0, y, b.row(n, l, { w: 1.1, h: 0.62, y: 0.32, glass: 0x24272a }), { deep: 0.2 }); rib(b, l, 1.02, 0.5, 0.05); b.face(C, [-l / 2, 1.52, 0.05], [l / 2, 1.52, 0.05], [l / 2 - 0.15, 1.52, -0.15], [-l / 2 + 0.15, 1.52, -0.15]); b.at(0, 0, -0.12, Math.PI, (q) => q.pane(C, l, 0.32, 0, y)); if (!b.lite) for (let i = 0; i < Math.round(l / 0.6); i++) { const h = Math.sin(i * 9.1 + l) * 0.5 + 0.5; b.at(-l / 2 + 0.3 + i * 0.6, 1.5, 0.08, 0, (q) => q.face(LEAF[i % 4], [-0.3, 0.06, 0], [-0.24, -0.2 - h * 0.5, 0.03], [0.2, -0.16 - h * 0.4, 0.03], [0.3, 0.06, 0])); } });
  a.lid(BRICK, rect(W, D), y); const lawn = (x, z, w, d) => a.box(CS, w + 0.24, 0.1, d + 0.24, x, y, z).lid(0x6b8a4c, rect(w, d, x, z), y + 0.115), grove = (x, z, w, d, n) => { a.box(CS, w, 0.26, d, x, y, z); for (let i = 0; i < n; i++) { const u = x - w / 2 + w * ((i * 0.618 + 0.3) % 1), v = z - d / 2 + d * ((i + 0.5) / n), r = 0.5 + 0.2 * Math.sin(i * 5.1), k = y + 0.9 + 0.2 * Math.sin(i * 2.7); a.limb(0x6b5a48, [u, y + 0.2, v], [u, k, v], 0.05, 0.04, 4); leaves(a, u, k - r * 0.35, v, r * 1.2, r * 1.5, i); leaves(a, u + 0.2, y + 0.24, v + 0.15, r * 0.6, r * 0.7, i + 1); } };
  lawn(-11, 0, 7.6, 8.2); lawn(8.4, -3.6, 5.6, 4.2); const n = a.lite ? 3 : 8; for (const [x, z, w, d] of [[-16.4, -3.6, 2.4, 5.4], [-16.4, 3.8, 2.4, 5.0], [-11, -5.7, 7, 1.6], [-11, 5.7, 7, 1.6], [-5.6, 0, 1.4, 7], [5.8, 4.6, 2.6, 3.4], [16.2, -5, 2.6, 3], [9.8, 5.7, 3.4, 1.5]]) grove(x, z, w, d, n);
  // the club's pavilions; a pool with its bronze, a ball of spirals
  for (const [x, z, w, d] of [[14, 0, 5.6, 3.6], [12.4, 4.6, 3.2, 2.2]]) { a.at(x, y, z, 0, (b) => { b.block(rect(w, d), [{ k: 'grid', h: 0.62, pier: 0.12, sp: 0.1, glass: 'glassD', pitch: 0.6 }, { k: 'band', h: 0.2, out: 0.2, c: 0xd6cfbf }], { c: 0x8f8676, para: 0 }); b.box(0xd6cfbf, w + 0.38, 0.05, d + 0.38, 0, 0.8, 0); }); }
  a.cyl(CS, 1.3, 1.3, 0.16, 20, 8.9, y, 3.2).disc('glassW', 1.16, 20, 8.9, y + 0.17, 3.2); for (let i = 0; i < 9; i++) { const t = i * 0.7; a.limb('bronze', [8.9 + Math.sin(t) * 0.1, y + 0.15, 3.2 + Math.cos(t) * 0.1], [8.9 + Math.sin(t) * 0.6, y + 0.7 + 0.1 * (i % 3), 3.2 + Math.cos(t) * 0.6], 0.03, 0.07, 5); }
  if (!a.lite) { const g = (1 + Math.sqrt(5)) / 2, P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((p) => [-6.9 + p[0] * 0.24, y + 0.75 + p[1] * 0.24, 4.6 + p[2] * 0.24]); a.box(CS, 0.6, 0.3, 0.6, -6.9, y, 4.6); for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const d = Math.hypot(...[0, 1, 2].map((k) => P[i][k] - P[j][k])); if (d < 0.5) a.limb('bronze', P[i], P[j], 0.035, 0.035, 4); } }
}
const at = (id, name, x, z, w, d, h, draw, o = {}) => { const [X, Z] = spot(x, z), r = ROT + (o.turn || 0); return { [id]: { draw, y0: 0, rotY: r, stone: C, site: { name, x: X, z: Z, rot: r, w, d, h, gone: o.gone || [], desk: o.desk } } }; }, FB = 'Embarcadero Center footbridge';
export const CENTER = {
  ...at('embarcadero_podium_2', 'Two Embarcadero Center, the terraces', 4.05, 16.3, 15.7, 7.3, 2.5, (a) => podium(a, [[-7.85, 3.65], [-1.9, 3.65], [-1.9, 1.4], [1.6, 1.4], [1.6, 3.65], [7.85, 3.65], [7.85, -3.65], [-7.85, -3.65]], { stairs: [[-0.15, 2.7]], top: [[2.4, 1.2, -4.4, -1.4], [2.6, 1.2, 4.6, -1.4]], seats: [[-2.2, -1.2], [-1.1, -1.7], [0.2, -1.2], [1.4, -1.7]] }), { gone: ['b1436', 'b1430'] }),
  ...at('embarcadero_podium_3', 'Three Embarcadero Center, the terraces', 25.0, 16.3, 15.6, 7.3, 2.5, (a) => podium(a, [[-7.8, 3.65], [-1.2, 3.65], [-1.2, 1.2], [2.0, 1.2], [2.0, 3.65], [7.8, 3.65], [7.8, -3.65], [-7.8, -3.65]], { stairs: [[0.4, 2.6]], top: [[2.8, 1.3, -4.4, -1.3], [2.2, 1.3, 5.0, -1.3]], seats: [[-1.6, -1.6], [-0.4, -1.1], [0.9, -1.6], [2.2, -1.2]] }), { gone: ['b1427', 'b1420'] }),
  embarcadero_podium_4: { draw: (a) => podium(a, [[-9, 1.6], [-4.4, 1.6], [-4.4, 4.1], [7.6, 4.1], [7.6, -4.1], [-9, -4.1]], { stairs: [[-6.6, 2.75]], top: [[3, 1.4, 1.5, 0], [2, 1.4, -5.6, -1.4]], seats: [[-3.6, -1], [-2.4, -1.6], [-1.4, -0.8], [4.6, -1.2], [5.4, 0.4]] }), y0: 0, rotY: 0.154, stone: C, site: { name: 'Four Embarcadero Center, the terraces', x: 150.5, z: -41.9, rot: 0.154, w: 18, d: 8.4, h: 2.5, gone: ['b1410'] } },
  ...at('embarcadero_bridge_davis', FB, 14.5, 15.0, 5.3, 1.2, 1.9, bridge(5.3)),
  ...at('embarcadero_bridge_davis_n', FB, 14.45, 8.2, 5.0, 1.2, 1.9, bridge(5.0), { desk: true }),
  ...at('embarcadero_bridge_front', FB, -6.4, 12.55, 6.4, 1.2, 1.9, bridge(6.4)),
  ...at('embarcadero_bridge_one', 'One Embarcadero Center, the walk', -17.1, 12.55, 14.8, 1.2, 1.9, bridge(14.8, { legs: [-6.4, -2.1, 2.1, 6.4] })),
  ...at('embarcadero_bridge_battery', FB, -27.6, 12.45, 6.2, 1.2, 1.9, bridge(6.2, { legs: [-2.9], down: -1 })),
  ...at('embarcadero_bridge_drumm', FB, 36.4, 13.3, 7.0, 1.2, 1.9, bridge(7.0)),
  ...at('maritime_bridge_clay_w', 'Maritime Plaza footbridge', -16.5, 2.75, 5.6, 1.2, 1.9, bridge(5.6), { turn: V }),
  ...at('maritime_bridge_clay_e', 'Maritime Plaza footbridge', 3.8, 2.5, 5.2, 1.2, 1.9, bridge(5.2), { turn: V }),
  ...at('maritime_bridge_washington', 'Maritime Plaza footbridge', 5.6, -16.7, 4.4, 1.2, 1.9, bridge(4.4), { turn: V }),
  one_maritime_plaza: { draw: maritime, y0: 0, rotY: ROT, stone: 0x6a5f4c },
  golden_gateway_garage: { draw: plaza, y0: 0, rotY: 0.161, stone: CS },
};
