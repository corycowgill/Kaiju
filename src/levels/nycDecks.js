// New York's roads off the ground: the West Side Highway on its viaduct above Riverside Park, from 58th Street up; the FDR Drive
// in two storeys along the East River below Sutton Place, south over north; the ramps on steel legs that take the buses from the
// Lincoln Tunnel over Dyer and Ninth Avenues into the terminal's upper floors, and the buses; the mouths of the Queens tunnel.
// What lies below the streets, the Lincoln Tunnel's approaches above all, is nycCuts.js's.
// raiseRoads works on the layout before it is built (nycStreets.js), bridges.js's Decks carries what it returns, and buildTunnels
// sets what stands about. Lines: OpenStreetMap contributors, ODbL 1.0; moved a few metres apart where the game's lanes need it.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Skin, parkQuarter, skin, rnd, fewSeen } from './nycKit.js';
import { TRENCHES, cutsInLayout, onGrid } from './nycCuts.js';
import { GCT } from './nycOwn.js';

const WIDE = [0, 1.9, 2.9, 3.7, 4.9, 5.6];
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const measure = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; };
/** The line with a point every unit or so, moved off(s, all) to its right (looking along it); and how far along each point is. */
function line(P, off = () => 0) {
  const S = measure(P), all = S[S.length - 1], out = [], at = [];
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.max(1, Math.round((S[i + 1] - S[i]) / 2)); for (let k = 0; k < n; k++) { out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); at.push(S[i] + (S[i + 1] - S[i]) * k / n); } }
  out.push(P[P.length - 1]); at.push(all);
  const pts = out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = off(at[i], all); return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d]; });
  return { pts, at, all };
}
// up town, between the two carriageways
const WEST = [[-184.8, -236.8], [-173.8, -256.4], [-155.9, -290.6], [-150, -301.9], [-107.8, -377.6], [-70, -445], [-42, -497]];
// down town
const FDR_S = [[437, 24.2], [434.2, 26.6], [431, 29.9], [427.9, 33.4], [423.8, 39], [421.2, 43.6], [418.8, 47.9], [414.3, 55.8], [402.9, 76.8], [391.5, 95.2], [387.4, 101.4], [380.4, 111.1], [372.7, 121.7], [367.4, 128.5], [360.2, 136.5], [355, 142], [350, 147], [343, 159]];
const FDR_N = [[362.2, 137.5], [369.8, 129.1], [373.8, 124.2], [377.7, 119.1], [381.5, 113.6], [385.1, 107.9], [389, 101.6], [403.8, 77.1], [415.7, 55.3], [420.5, 46.6], [422.2, 44.3]];
// from the tunnel's north tube to the terminal, and from Tenth Avenue
const RAMP_A = [[-257.6, 64.9], [-251, 67.6], [-242.1, 72.6], [-236.2, 76.2], [-224.1, 81.8], [-219.3, 83], [-214.1, 83], [-207, 81.9], [-204.1, 81.1], [-199, 79.4], [-196, 78.3], [-193.4, 77.6], [-190.6, 77.2], [-187.7, 77.9], [-175, 84.9], [-173, 86], [-169.4, 88.4]];
const RAMP_B = [[-226, 85], [-219, 85.7], [-213.4, 85.8], [-207, 84.6], [-203.3, 83.7], [-198, 81.9], [-195, 80.8], [-192.7, 80.3], [-190.7, 80], [-189, 80.4], [-176.4, 87.3], [-174.5, 88.3], [-171, 90.6]];
const H = { west: 2.5, fdr: 2.35, ramp: 2.4 };
// the tunnels' mouths: [x, z, which way one comes out of it, how wide, its name]
export const MOUTHS = [[302, 220, Math.atan2(-24, 17), 8.4, ''], [252.2, 298.7, Math.atan2(24, -15.5), 11.2, '']];
const LANES = (n) => ({ n, lo: -n * 0.58, hi: n * 0.58, w: WIDE[n], big: true, park: '', bus: 0 });

export function raiseRoads(L, S) {
  for (const r of L.roads) { const n = r.expressway && S.lanes?.[r.id]; if (n) { r.lanes = Math.min(5, n); r.width = WIDE[r.lanes]; } }
  const drop = new Set(['road_3', 'road_7', 'road_221', 'road_263', 'road_301', 'road_715', 'road_1179', 'road_870', 'road_162', 'road_1606', 'road_1248', 'road_326', 'road_253', 'road_429', 'road_1071',
    ...[139, 145, 205, 279, 289, 303, 304, 316, 323, 368, 413, 456, 655, 681, 704, 765, 834, 875, 933, 954, 1012, 1074, 1092, 1144, 1168, 1196, 1212, 1219, 1374, 1400, 1466, 1537, 1619].map((n) => 'road_' + n)]); // (the tunnel's: laid anew, in their cutting)
  L.roads = L.roads.filter((r) => !drop.has(r.id)); L.netRoads = L.netRoads.filter((r) => !drop.has(r.road));
  const road = (id, name, points, lanes, w = WIDE[lanes]) => L.roads.push({ id, name, kind: 'major', expressway: true, width: w, points, lanes, way: 1 });
  const drive = (on, points, n, o) => L.netRoads.push({ road: on, ride: on, width: WIDE[n], points, way: 1, rule: { ...LANES(n), ...o } });
  // ---- Park Avenue at Grand Central: its roadway goes over 42nd Street and round the terminal on the viaduct (nycCivic.js), not along the ground under it: at the
  // ground a lane each side of the ramp from 40th Street to 41st, and Vanderbilt Avenue is a square for walking from 42nd Street to 43rd
  const off = new Set([264, 284, 310, 343, 355, 695, 882, 1037, 1156, 1582, 1598].map((n) => 'road_' + n)), T = (u, v) => GCT(u, v), to = [[[83.7, 223.9], T(2.85, 31.96)], [[79.9, 221.8], T(-2.45, 31.96)]];
  L.roads = L.roads.filter((r) => !off.has(r.id)); L.netRoads = L.netRoads.filter((r) => !off.has(r.road));
  for (const l of [L.roads, L.netRoads]) for (const r of l) {
    const id = r.road || r.id, by = id === 'road_2075' ? [T(2.85, 45.4), T(2.85, 34)] : id === 'road_2077' ? [T(-2.45, 34), T(-2.45, 45.4)] : null; if (!by && id !== 'road_1843') continue;
    r.points = r.points.map((p) => to.find(([a]) => Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.4)?.[1] || p); if (by) { r.points = [r.points[0], ...by, r.points[r.points.length - 1]]; r.way = 1; if (r.id) { r.name = 'Park Avenue Service Road'; r.width = 1.7; } }
    else { const [a, b] = [r.points[0], r.points[r.points.length - 1]]; r.points = [a, to[1][1], to[0][1], b]; }
  }
  const pale = S.plazas?.pale, sq = pale?.findIndex((p) => Math.hypot(p[0][0][0] - 76.77, p[0][0][1] - 197.68) < 0.1); if (sq >= 0) pale[sq] = [[T(-15.5, 11.9), T(-9.6, 11.9), T(-9.6, -1.6), T(-15.3, -1.6)]];
  const paths = [], deck = (id, l, h, o) => paths.push({ pts: l.pts, h: l.at.map((s) => h(s, l.all)), open: l.at.map((s) => h(s, l.all) > (o.from || 1.05)), hw: 1.87, roads: [id], only: [id], style: 'legs', ...o });
  // ---- the West Side Highway ----
  const wn = line(WEST, () => 1.86), ws = line(WEST, () => -1.86), wh = (s) => H.west * ease((s - 1) / 34); ws.pts.reverse(); ws.at = ws.at.map((s) => ws.all - s).reverse();
  road('west_up', 'West Side Highway', wn.pts, 3, 3.5); road('west_down', 'West Side Highway', ws.pts, 3, 3.5);
  deck('west_up', wn, wh, { stone: [0.21, 0.2, 0.17] }); deck('west_down', ws, (s, all) => wh(all - s), { stone: [0.21, 0.2, 0.17] });
  drive('west_up', [[-188.3, -222.1], [-186.7, -229.4], ...wn.pts], 3); drive('west_down', [...ws.pts, [-188.9, -233.2], [-192.2, -226.8], [-195, -219.2], [-198.6, -206.8]], 3);
  // ---- the FDR Drive ----
  const nudge = (s, all) => (s < 30 ? 0.95 * Math.min(ease(s / 5), ease((30 - s) / 12)) : 0) - (s < 26 ? 0 : s < 63 ? 0.35 : s < 85 ? 0.35 + (s - 63) / 22 * 1.0 : s < all - 45 ? 1.35 : 1.35 * Math.max(0, 1 - (s - all + 45) / 18)); // (over the river's edge, clear of the houses)
  const fs = line(FDR_S, nudge), fn = line(FDR_N, (s) => (s < 24 ? 0 : s < 44 ? -(s - 24) / 20 : s < 76 ? -1 : s < 94 ? -(94 - s) / 18 : 0)); // (as near the quay's edge as there is quay)
  road('fdr_down', 'FDR Drive', fs.pts, 3, 3.5); road('fdr_up', 'FDR Drive', fn.pts, 3, 3.5);
  L.roads[L.roads.length - 1].over = true; // (drawn above the park's paving, which the survey carries right up to the quay)
  L.keepClear = (x, z) => { for (let i = 0; i + 1 < fn.pts.length; i += 2) { const p = fn.pts[i]; if (Math.hypot(p[0] - x, p[1] - z) < 2.35) return true; } return MOUTHS.some(([mx, mz, to, w]) => { const dx = x - mx, dz = z - mz, f = dx * Math.cos(to) + dz * Math.sin(to), o = dz * Math.cos(to) - dx * Math.sin(to); return f > -6 && f < 0.8 && Math.abs(o) < w / 2 + 0.9; }); };
  deck('fdr_down', fs, (s, all) => H.fdr * Math.min(ease(s / 27), ease((all - s) / 36)), { legs: 0.86, stone: [0.23, 0.215, 0.18] });
  drive('fdr_down', [[457, 6], [453.6, 9.3], [442, 20], ...fs.pts, [331, 177], [325, 184], [316, 196], [300, 219], [297.6, 222.4]], 3); drive('fdr_down', [[247.2, 305.8], [249.2, 301], [247.3, 304], [236, 322], [233.4, 325.8], [217.6, 345.6], [211.8, 353.5], [204.9, 364.1], [197.6, 377.6]], 3);
  drive('fdr_up', [[200.1, 377.6], [207.7, 364], [213.6, 354.8], [220.4, 345.4], [225.3, 339.7], [235.3, 327.4], [239.5, 321.4], [255.3, 296.4], [257.5, 293]], 3); drive('fdr_up', [[301.6, 224.6], [304, 221], [323, 193], [329, 185], [332, 180], [338, 170], [354, 147], [356, 144], ...fn.pts, [425.8, 40], [429, 36], [450, 17], [453, 14], [459, 7]], 3, { lo: -0.55, hi: 1.45 }); // (clear of the deck's columns)
  // ---- the tunnel's approaches, and the ramps ----
  const a = line(RAMP_A), b = line(RAMP_B); road('ramp_in', '', a.pts, 2, 2.4); road('ramp_out', '', b.pts, 2, 2.4);
  const steel = { stone: [0.105, 0.12, 0.115], hw: 1.32, from: 0.9 }; deck('ramp_in', a, (s) => H.ramp * ease(s / 36), steel); deck('ramp_out', b, (s) => H.ramp * ease(s / 21), steel);
  const way = (id) => L.roads.find((r) => r.id === id)?.points || [], pts = (id) => TRENCHES.find((t) => t.id === id).pts, back = (p) => p.slice().reverse(), U = onGrid;
  const DYER = [-199.5, 85.2], S36 = [-230.5, 139.5], turn = [...way('road_1340'), [-216.6, 143.4], [-218.8, 141.6]];
  L.roads.push({ id: 'road_dyer_40', name: 'Dyer Avenue', kind: 'major', width: 3, points: [U(-133.35, 173.5), DYER], way: 1 }, { id: 'road_dyer_36', name: 'Dyer Avenue', kind: 'major', width: 3, points: [U(-133.9, 231.2), S36], way: 1 });
  road('lt_turn', '', [...way('road_1340').slice(-1), ...turn.slice(-2), U(-122.9, 229.6)], 1); road('lt_in', '', [[-226.2, 141.8], [-222.4, 141.6], U(-122.9, 229.6)], 1); road('lt_40', '', [U(-193.4, 179.4), U(-190.8, 178.6), U(-188.8, 176.2), U(-187.7, 173.4), [-246.2, 58.9]], 1);
  drive('lt_n', [...pts('lt_n'), DYER], 2); drive('lt_s', [...pts('lt_s'), S36], 2); // (out of the middle tube to 42nd Street, out of the south one down town)
  drive('lt_x', [...way('road_1365'), ...way('road_888').slice(1), ...turn.slice(1), ...back(pts('lt_x'))], 1); // (in from the south, for the north tube)
  // the islands between them: where the buses stand, grass and trees
  const lay = (kind, surface, ...p) => L.parks.push({ id: 'lt_' + L.parks.length, name: '', kind: kind === 'coach' ? 'plaza' : kind, surface, polygon: p.map(([u, v]) => U(u, v)), paths: [], coaches: kind === 'coach' }), tree = (...p) => p.forEach(([u, v]) => L.trees?.push([...U(u, v), 'park', 0]));
  lay('coach', 'parking', [-157, 192], [-131.4, 192], [-130.6, 199.8], [-134.6, 199.8], [-139.6, 197], [-157, 196.6]); lay('lawn', 'grass', [-131.8, 205.4], [-125.2, 205.4], [-124.7, 215.7], [-131.8, 215.7]); tree([-130, 207], [-127, 208.5], [-130.4, 210.5], [-127.2, 212.4], [-129.8, 214.2]);
  lay('coach', 'parking', [-158.6, 173.6], [-136, 173.6], [-136, 179.4], [-143, 183.8], [-158.6, 178.6]); lay('lawn', 'grass', [-143.5, 184], [-135.6, 179.6], [-135.6, 184]); tree([-138.4, 182.6], [-140.6, 183.5], [-136.8, 180.8]);
  lay('lawn', 'grass', [-212.6, 173.4], [-190.6, 173.4], [-191.4, 177], [-195.6, 177.9], [-212.6, 178.6]); for (let u = -211; u < -192; u += 3.1) tree([u, 174.6]); tree([-208, 176.8], [-202.4, 176.9], [-197, 176.4]);
  lay('lawn', 'grass', [-131.9, 220.4], [-125, 220.4], [-125, 229.6], [-131.9, 229.6]); tree([-130, 222], [-127, 224], [-129.6, 226.4], [-126.8, 228.4]); lay('lawn', 'grass', [-120, 205.6], [-117.6, 205.6], [-117.6, 215.6], [-120, 215.6]); tree([-118.8, 207], [-118.8, 210.4], [-118.8, 213.8]);
  lay('lawn', 'grass', [-124, 189.2], [-121.6, 189.2], [-120.4, 199.6], [-122, 199.6]); tree([-122.4, 191], [-121.8, 194.6], [-121.2, 198.2]); lay('plaza', 'parking', [-150, 205.4], [-138.4, 205.4], [-136.6, 209], [-136.6, 215.4], [-150, 215.4]);
  lay('coach', 'parking', [-184.8, 173.4], [-162, 173.4], [-162, 178.6], [-184.8, 178.6]); lay('lawn', 'grass', [-192.4, 183.6], [-162, 183.2], [-162, 184.3], [-192.4, 184.4]);
  // the river's edge between the sightseeing piers, and the forecourt of the Javits Center: beds with trees where the paving lay bare (what stands about on it: nycPiers.js)
  for (const [u, v0, v1] of [[-281.9, 132.4, 151.6], [-281.9, 162.4, 171.6], [-226, 198.2, 217.4]]) { lay('lawn', 'grass', [u - 0.75, v0], [u + 0.75, v0], [u + 0.75, v1], [u - 0.75, v1]); for (let v = v0 + 1.4; v < v1; v += 3.3) tree([u, v]); }
  lay('coach', 'parking', [-284, 113.4], [-274.6, 113.4], [-276.4, 121.6], [-284, 121.6]); lay('lawn', 'grass', [-284, 122.4], [-279.4, 122.4], [-280, 124.2], [-284, 124.2]); tree([-283, 123.3], [-280.8, 123.3]); lay('lawn', 'grass', [-229.8, 251.4], [-227.2, 251.4], [-227.2, 257.6], [-229.8, 257.6]); tree([-228.6, 252.6], [-228.4, 256.2]);
  if (L.trees) L.trees = L.trees.filter(([x, z]) => !MOUTHS.some(([mx, mz, to, w]) => { const dx = x - mx, dz = z - mz, f = dx * Math.cos(to) + dz * Math.sin(to), o = dz * Math.cos(to) - dx * Math.sin(to); return f > -5.6 && f < 7 && Math.abs(o) < w / 2 + 1.2; })); // (none before a tunnel's mouth, or on it)
  L.raised = paths; L.mouths = MOUTHS; L.busWays = [[U(-214.6, 182.9), U(-203, 182.5), U(-196, 182.1), ...a.pts].reverse(), [[-239.6, 94], [-234.9, 85.6], [-232.6, 83.9], [-229.6, 83.8], ...b.pts]];
  cutsInLayout(L);
}

/** A tunnel's mouth: a stone front with its opening(s), the ground carried on over it. x: along the front, z: out of it. */
function mouth(w, name) {
  const q = new Skin(), K = 0xb9b2a2, D = 0x9a9284, n = w > 5 ? 2 : 1, gap = 0.34, o = (w - gap * (n - 1)) / n, y = 1.35, deep = 5.4;
  q.block('ashlar', gap + 0.1, 2.15, deep, -w / 2 - 0.22, 0, -deep / 2, 0, { top: K }).block('ashlar', gap + 0.1, 2.15, deep, w / 2 + 0.22, 0, -deep / 2, 0, { top: K });
  q.block('ashlar', w + 0.02, 0.8, deep, 0, y, -deep / 2, 0, { top: 'hedge' }); if (w > 5) for (let i = 0; i < 9; i++) q.ball([0x4c7034, 0x5f8240, 0x3f5c2c][i % 3], 0.3 + 0.16 * rnd(i * 3), -w / 2 + 0.6 + (w - 1.2) * rnd(i * 5.3), y + 0.86, -deep + 0.5 + (deep - 1.2) * rnd(i * 7.9), 1.2, 0.6, 1.2, 6); q.box(0x121314, w, y, 0.05, 0, 0, -deep + 0.06); if (n > 1) q.box(K, gap, y, deep, 0, 0, -deep / 2);
  for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * (o + gap); q.box(0x1d2022, o, 0.02, deep, u, y - 0.03, -deep / 2); q.box(0x77726a, 0.05, y, deep, u - o / 2 + 0.03, 0, -deep / 2).box(0x77726a, 0.05, y, deep, u + o / 2 - 0.03, 0, -deep / 2); for (const s of [-1, 1]) q.box('warm', 0.05, 0.03, deep - 0.4, u + s * (o / 2 - 0.12), y - 0.09, -deep / 2); } // (its two rows of lights)
  q.box(K, w + 1.0, 0.14, 0.24, 0, y + 0.76, 0.02).box(D, w + 0.9, 0.1, 0.12, 0, y - 0.02, 0.05).box(K, 0.62, 2.35, 0.3, -w / 2 - 0.3, 0, 0.02).box(K, 0.62, 2.35, 0.3, w / 2 + 0.3, 0, 0.02).rail(0x6f7376, [-w / 2 - 0.4, -0.1], [w / 2 + 0.4, -0.1], y + 0.9, 0.24, 0.4, { t: 0.022 });
  if (name) q.sign(name, 'stone', 0.36, 0, y + 0.24, 0.02, 0, { w: w - 0.2 }); return q;
}
/** A gantry over the lanes: green signs, and a light over each lane that says whether it is open. */
function gantry(w, l1, l2) {
  const q = new Skin(), G = 0x8d9396; for (const s of [-1, 1]) q.cyl(G, 0.06, 0.08, 2.2, 8, s * w / 2, 0, 0, true); for (const y of [2.02, 2.24]) q.limb(G, [-w / 2, y, 0], [w / 2, y, 0], 0.035, 0.035, 6); const n = Math.round(w / 0.4); for (let i = 0; i < n; i++) q.limb(G, [-w / 2 + w * i / n, i % 2 ? 2.24 : 2.02, 0], [-w / 2 + w * (i + 1) / n, i % 2 ? 2.02 : 2.24, 0], 0.016, 0.016, 4);
  q.box(0x1c5b3a, w * 0.72, 0.62, 0.04, 0, 1.78, 0.08).box(0xe9ebe6, w * 0.74, 0.64, 0.02, 0, 1.77, 0.06); q.sign(l1, 'dark', 0.2, 0, 2.12, 0.105, 0, { w: w * 0.66 }).sign(l2, 'dark', 0.17, 0, 1.86, 0.105, 0, { w: w * 0.6 });
  for (const [u, k] of [[-w * 0.24, 0x2fd06a], [w * 0.24, 0xd8302a]]) { q.box(0x15171a, 0.26, 0.26, 0.06, u, 1.48, 0.06); if (k === 0xd8302a) for (const r of [0.785, -0.785]) q.add('neonred', new THREE.PlaneGeometry(0.24, 0.045), u, 1.61, 0.095, 0, 0, r); else { q.add(k, new THREE.PlaneGeometry(0.045, 0.2), u, 1.61, 0.095); for (const r of [0.785, -0.785]) q.add(k, new THREE.PlaneGeometry(0.12, 0.045), u + Math.sign(r) * -0.035, 1.55, 0.095, 0, 0, r); } }
  return q;
}
/** A coach, along x with its nose at +x: at the scale of the traffic, twelve metres and a quarter. */
export function coach() {
  const q = new Skin(), L = 2.2, w = 0.45, y0 = 0.14, y1 = 1.16, B = 0xdfe2e2, PANE = 0x1d262d;
  for (const s of [-1, 1]) {
    const f = (u0, u1, a, b, e = 0) => { const p = [[u0, a, s * (w + e)], [u1, a, s * (w + e)], [u1, b, s * (w + e)], [u0, b, s * (w + e)]]; return s > 0 ? p : p.reverse(); };
    q.add(B, quads([f(-L, L, y0, y1 - 0.08), [[-L, y1 - 0.08, s * w], [L, y1 - 0.08, s * w], [L, y1, s * (w - 0.1)], [-L, y1, s * (w - 0.1)]].slice()].map((p, i) => (i && s < 0 ? p.reverse() : p)))); q.add(PANE, quads([f(-L + 0.12, L - 0.08, 0.6, 0.98, 0.004)])); q.add(0x1f4f9c, quads([f(-L, L, 0.42, 0.5, 0.004)])); q.add(0x8a9094, quads([f(-L + 0.5, L - 0.95, 0.17, 0.36, 0.004)])); for (let i = 0; i < 6; i++) q.add(0x3a444c, quads([f(-1.7 + i * 0.6, -1.68 + i * 0.6, 0.6, 0.98, 0.007)]));
    if (s > 0) q.add(PANE, quads([f(1.72, 2.02, 0.2, 0.98, 0.008)]));
    for (const u of [-1.25, 1.35]) q.add(0x17181a, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), u, 0.18, s * (w - 0.05), 0, Math.PI / 2).add(0xb5babd, new THREE.CylinderGeometry(0.09, 0.09, 0.125, 8), u, 0.18, s * (w - 0.05), 0, Math.PI / 2);
    q.box(0xfff3cf, 0.02, 0.07, 0.14, L + 0.01, 0.3, s * 0.3).box(0xc8281e, 0.02, 0.16, 0.08, -L - 0.01, 0.4, s * 0.36).box(0x24282b, 0.05, 0.16, 0.05, L + 0.06, 0.82, s * 0.5);
  }
  q.add(0xcfd2d2, quads([[[-L, y1, w - 0.1], [L, y1, w - 0.1], [L, y1, -w + 0.1], [-L, y1, -w + 0.1]]])); q.box(0xb7bbbc, 0.9, 0.06, 0.6, -1.2, y1, 0).box(0xb7bbbc, 0.5, 0.05, 0.5, 0.7, y1, 0);
  const F = (e, y0_, y1_, v, k, o = 0) => q.add(k, quads([((p) => (e > 0 ? p : p.reverse()))([[e * (L + o), y0_, v], [e * (L + o), y0_, -v], [e * (L + o), y1_, -v], [e * (L + o), y1_, v]])])); F(1, y0, y1, w, B); F(-1, y0, y1, w, B); F(1, 0.5, 1.0, w - 0.03, PANE, 0.004); F(1, 1.02, 1.12, 0.3, 0x15171a, 0.005); F(-1, 0.72, 1.0, w - 0.08, PANE, 0.004); F(-1, 0.2, 0.5, 0.3, 0x3b4043, 0.004);
  q.add(0xf0b030, new THREE.PlaneGeometry(0.4, 0.05), L + 0.012, 1.07, 0, Math.PI / 2); q.box(0x202326, 2 * L - 0.2, 0.05, 2 * w - 0.12, 0, y0 - 0.04, 0); return q;
}

/** decks: bridges.js's (what carries the ramps); L.mouths, L.busWays from raiseRoads. */
export function buildTunnels(c, decks) {
  const { scene, world: W, L, lite, animators } = c, Q = parkQuarter(c, 'lateQ'), n = { mouths: 0, buses: 0 };
  for (const [x, z, to, w, name] of L.mouths || []) {
    const r = Math.PI / 2 - to; // (its front looks that way)
    if (Q.put('tunnel_mouth_' + n.mouths, x, z, r, [w + 1.2, 5.6, 2.4], mouth(w, name), { box: [0, -2.7], one: true, hp: 40, land: name ? 'lincoln_tunnel_portal' : null, name: name ? 'Lincoln Tunnel' : '', tint: 0xb9b2a2 })) n.mouths++;
  }
  // (over the lanes: to whoever comes out, and to whoever goes in)
  for (const [u, v, to, w, l1, l2] of [[-151, 189.95, Math.PI, 3.9, '42 ST UPTOWN', 'DYER AVE'], [-150.4, 198.9, Math.PI, 3.8, '34 ST DOWNTOWN', 'DYER AVE'], [-122.4, 213.4, Math.PI / 2, 4.2, 'NEW JERSEY', 'ALL LANES'], [-204.4, 181.3, 0, 6, 'BUSES ONLY', 'NEW JERSEY']]) { const q = gantry(w, l1, l2); const [x, z] = onGrid(u, v); Q.small(q, x, z, Math.PI / 2 - to - 0.505, w * 0.4); }
  // on the island between the two tubes: the Port Authority's brick house, and coaches laid over
  const bus = lite ? [] : [[-150.6, 192.9, 0], [-150.4, 194.1, 0], [-150.6, 195.3, 0], [-145.7, 192.9, 0], [-145.6, 194.1, 0], [-137.4, 192.9, 0], [-137.3, 194.1, 0], [-154, 174.6, 0.02], [-154, 175.8, 0], [-154.1, 177, 0], [-149, 174.6, 0], [-181.9, 174.6, 0], [-182, 175.8, 0], [-181.9, 177, 0], [-176.9, 174.6, 0], [-177, 175.8, 0.03]].map(([u, v, r]) => [...onGrid(u, v), r]);
  bus.forEach(([x, z, r], i) => Q.put('coach_' + i, x, z, r - 0.505, [4.4, 0.95, 1.1], coach(), { one: true, soft: true, hp: 16, land: null, tint: 0xdfe2e2 }));
  { const q = new Skin(), [x, z] = onGrid(-158.6, 194.4); q.block('brick', 3.2, 0.95, 3.6, 0, 0, 0, 0, { n: 5, nd: 5, m: 1, rim: 0.1 }).box(0xb9b2a2, 3.3, 0.08, 3.7, 0, 0.62, 0); for (const u of [-1, 0, 1]) q.box('dark', 0.42, 0.3, 0.03, u, 0.28, 1.81); q.sign('PORT AUTHORITY', 'stone', 0.18, 0, 0.72, 1.86, 0, { w: 2.4 }); Q.put('tunnel_house', x, z, -0.505, [3.2, 3.6, 1.1], q, { one: true, hp: 22, land: null, tint: 0x8a4a34 }); }
  Q.done();
  // ---- the buses ----
  if (lite) return n; // (a phone's ramps stand empty)
  const PER = 5, ways = (L.busWays || []).map((p) => ({ p, s: measure(p) })), list = []; if (!ways.length) return n;
  ways.forEach((w, k) => { for (let i = 0; i < PER; i++) list.push({ w, off: (i + rnd(i * 3 + k) * 0.35) / PER, state: 0, x: 0, y: 0, z: 0, ry: 0, rx: 0, vy: 0, roll: 0 }); });
  const im = new THREE.InstancedMesh(coach().geometry(), skin(), list.length), d = new THREE.Object3D(); im.name = 'terminal buses'; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; d.rotation.order = 'YXZ'; scene.add(im); fewSeen(c, im, 2, 190); n.buses = list.length;
  const at = (w, s, o) => { let i = 1; while (i < w.s.length - 1 && s > w.s[i]) i++; const t = Math.max(0, Math.min(1, (s - w.s[i - 1]) / (w.s[i] - w.s[i - 1]))), a = w.p[i - 1], b = w.p[i]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; };
  const A = { x: 0, z: 0 }, B = { x: 0, z: 0 }, C = { x: 0, z: 0 }, blast = (o, s) => W?.spawnExplosion?.(new THREE.Vector3(o.x, o.y + 0.5, o.z), s), boxed = (x, z) => c.buildings.some((b) => b.destroyed && b.landmarkId === 'port_authority_bus_terminal' && Math.hypot(b.x - x, b.z - z) < 30);
  const hit = (o) => { if (o.state) return; o.state = 1; o.vy = 1.2; blast(o, 0.8); W?.onCarDestroyed?.(); };
  W?.fellHooks?.push((x, z, R) => { for (const o of list) if (!o.state && Math.hypot(o.x - x, o.z - z) < R + 1.1 && (R > 1.6 || o.y < 1)) hit(o); });
  const cut = L.trenches?.find((t) => t.id === 'lt_w'), deep = (o) => { const q = cut?.has(o.x, o.z, 0.4); return q ? cut.deepAt(q.s) : 0; };
  let halted = false, tread = 0, unseen = 0; const SPEED = 5.2;
  animators.push({ update(dt, t) {
    if (!im.visible && ++unseen % 6) return; // (where they are is told by the clock: out of the picture, every sixth frame does)
    dt = Math.min(dt, 0.05); tread -= dt;
    if (tread <= 0) { tread = 0.3; if (!halted && decks && (ways.some((w) => w.p.some((p, i) => i > 3 && i % 3 === 0 && decks.gone(p[0], p[1]))) || boxed(-169, 88))) { halted = true; for (const o of list) o.stop = t; } }
    const k = W?.kaijuPos;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], all = o.w.s[o.w.s.length - 1];
      if (o.state === 2) continue;
      if (!o.state) {
        const s = (((o.stop ?? t) * SPEED / all + o.off) % 1) * all; at(o.w, s, C); at(o.w, Math.min(all, s + 1.35), A); at(o.w, Math.max(0, s - 1.25), B);
        const ya = (decks?.lift(A.x, A.z) || 0) - deep(A), yb = (decks?.lift(B.x, B.z) || 0) - deep(B); o.x = C.x; o.z = C.z; o.y = (ya + yb) / 2; o.ry = Math.atan2(-(A.z - B.z), A.x - B.x); o.rx = Math.atan2(ya - yb, 2.6);
        if (halted && decks?.gone(o.x, o.z)) hit(o); else if (k && (k.y || 0) < o.y + 1.6 && Math.abs(k.x - o.x) < 1.9 && Math.abs(k.z - o.z) < 1.9) hit(o);
      } else { o.vy -= 9 * dt; o.y += o.vy * dt; o.roll = Math.min(1.45, o.roll + dt * 2.2); if (o.y <= 0) { o.y = 0; o.state = 2; blast(o, 0.7); } }
      d.position.set(o.x, o.y + 0.05 + (o.roll ? Math.sin(o.roll) * 0.42 : 0), o.z); d.rotation.set(o.roll, o.ry, o.rx); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  } });
  return n;
}
