// The squares of Midtown on the ground nycParkGround.js lays: Bryant Park with its fountain, its carousel, its kiosks and its green
// chairs; Grand Army Plaza and the carriages along Central Park South; the globe on Columbus Circle and the Merchants' Gate;
// Herald and Greeley Squares. Their statues of people stand on the wants list: here are the plinths. Places: OpenStreetMap
// contributors, ODbL 1.0, and the city's own list of its monuments (NYC Open Data 6rrm-vxj9).
import * as THREE from 'three';
import { Skin, parkQuarter, GRID, rnd, world } from './nycKit.js';
import { quads } from './museumCampus.js';
import { props, fence, along } from './nycParkGround.js';
import { TAU, frame, hip, cone, basin, balustrade, arcade, plinth, pergola, parkJets, turning } from './nycParkKit.js';
import { roundabout } from './nycCentralPark.js';

const PALE = 0xd8d0c0, PINK = 0xb08a78, GREEN = 0x2b4438, GRANITE = 0x9a938a, WEST = GRID - Math.PI / 2;

/** The Josephine Shaw Lowell Fountain (Charles Platt, 1912): pink granite, a basin 9.8 m wide and a bowl of 4 m on a carved shaft. */
function lowell() {
  const S = new Skin(); S.cyl(0x8f7a6c, 1.3, 1.34, 0.05, 28, 0, 0, 0); basin(S, PINK, 1.05, 0.28, 0, 0, { n: 28, t: 0.14, flare: 1.04, y: 0.04 });
  S.cyl(PINK, 0.44, 0.44, 0.24, 8, 0, 0.06, 0); S.cyl(PINK, 0.36, 0.36, 0.2, 8, 0, 0.3, 0); S.cyl(PINK, 0.3, 0.38, 0.05, 8, 0, 0.5, 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); S.ball(PINK, 0.1, c * 0.42, 0.24, s * 0.42, 1, 0.8, 1, 7); S.ball(PINK, 0.07, c * 0.36, 0.44, s * 0.36, 1, 0.9, 1, 6); }
  S.cyl(PINK, 0.15, 0.24, 0.2, 12, 0, 0.55, 0, true); S.cyl(PINK, 0.46, 0.16, 0.14, 20, 0, 0.74, 0, true); S.cyl(PINK, 0.52, 0.47, 0.06, 20, 0, 0.88, 0); S.cyl('water', 0.46, 0.46, 0.012, 18, 0, 0.94, 0);
  return S;
}
const lowellWater = (j) => {
  j.up(0, 0, 0.94, 0.8, 0.028); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; j.up(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.94, 0.4, 0.014); }
  j.veil(0, 0, 0.525, 0.9, 0.58, 0.28, 22); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; j.arc([Math.cos(a) * 0.42, 0.36, Math.sin(a) * 0.42], [Math.cos(a) * 0.82, 0.26, Math.sin(a) * 0.82], 0.08); }
};
/** Le Carrousel (Marvin Sylvor, 2002): a small one in the French manner, under a tent of green and cream. */
function carrousel() {
  const S = new Skin(), R = 0.96, n = 16, G = 0x2f7f72, C = 0xe8e2cc, P = (i, r, y) => { const a = i / n * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  S.cyl(0x6f675a, R + 0.12, R + 0.16, 0.05, 20, 0, 0, 0); for (const i of [0, 1]) S.add(i ? G : C, quads(Array.from({ length: n / 2 }, (_, k) => { const a = k * 2 + i; return [P(a + 1, R, 1.12), P(a, R, 1.12), P(a, 0.06, 1.62), P(a + 1, 0.06, 1.62)]; })));
  for (let i = 0; i < n; i++) { const a = P(i, R + 0.02, 0.98), b = P(i + 1, R + 0.02, 0.98), u = P(i + 1, R + 0.02, 1.14), v = P(i, R + 0.02, 1.14); S.add(i % 2 ? G : 0x24594f, quads([[b, a, v, u], [a, b, u, v]])); const m = P(i + 0.5, R + 0.04, 0.97); S.ball('gold', 0.045, ...m, 1, 1.3, 1, 5); S.box('bulb', 0.03, 0.03, 0.03, ...P(i, R + 0.05, 1.05)); }
  S.cyl(G, 0.09, 0.12, 0.1, 8, 0, 1.6, 0); S.cyl('gold', 0.01, 0.05, 0.22, 6, 0, 1.7, 0); S.cyl(0x8a857a, 0.05, 0.05, 1.1, 8, 0, 0.05, 0, true);
  S.box(GREEN, 0.34, 0.8, 0.34, 0, 0, 1.35).box(0x3f6a54, 0.4, 0.07, 0.4, 0, 0.8, 1.35); hip(S, 'copper', 0.34, 0.34, 0.16, 0, 0.87, 1.35, 0, { eave: 0.04 }); S.box('dark', 0.18, 0.24, 0.01, 0, 0.42, 1.53);
  for (let i = 1; i < 14; i++) { const p = P(i * 16 / 14 + 4, 1.36, 0), q = P((i + 0.92) * 16 / 14 + 4, 1.36, 0); if (i !== 6) S.rail('iron', [p[0], p[2]], [q[0], q[2]], 0, 0.36, 0.09, { t: 0.012 }); } return S;
}
/** One of the park's kiosks for coffee and sandwiches: dark green, glass under an awning, a little roof of copper. */
function kiosk(w = 1, awn = 0x6d8f5a) {
  const S = new Skin(), h = 0.86; S.box(GREEN, w, 0.32, w, 0, 0, 0); for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(GREEN, 0.08, h, 0.08, u * (w / 2 - 0.04), 0, v * (w / 2 - 0.04)); S.block('panes', w - 0.06, h - 0.32, w - 0.06, 0, 0.32, 0, 0, { n: 2, m: 1, top: null });
  S.box(GREEN, w + 0.1, 0.1, w + 0.1, 0, h, 0); hip(S, 'copper', w, w, 0.34, 0, h + 0.1, 0, 0, { eave: 0.08 }); S.ball('gold', 0.04, 0, h + 0.47, 0); for (const s of [-1, 1]) { const q = [[-w * 0.42, h - 0.04, s * (w / 2)], [w * 0.42, h - 0.04, s * (w / 2)], [w * 0.42, h - 0.2, s * (w / 2 + 0.26)], [-w * 0.42, h - 0.2, s * (w / 2 + 0.26)]]; S.add(awn, quads([q, [...q].reverse()])); }
  return S;
}
/** The memorial to William Cullen Bryant, behind the Library: marble, a half dome on piers, and before it an urn and a balustrade. */
function bryant() {
  const S = new Skin(); S.box(PALE, 3.6, 0.12, 2.6, 0, 0, 0).box(PALE, 3.0, 0.12, 2.1, 0, 0.12, -0.1); const O = new Skin(), y = 0.24;
  arcade(O, PALE, 1.7, 1.42, 0.3, 1, 0.9, 0.86, { y, z: 0.42 }); for (const s of [-1, 1]) arcade(O, PALE, 0.9, 1.42, 0.26, 1, 0.42, 0.9, { y, x: s * 0.72, z: -0.08, ry: Math.PI / 2 }); O.box(PALE, 1.7, 1.42, 0.2, 0, y, -0.5); S.take(O, 0);
  for (const s of [-1, 1]) { S.column(PALE, s * 0.63, 0.66, y, 1.16, 0.08, 'doric', 10); S.box(PALE, 0.28, 0.06, 0.24, s * 0.63, y + 1.16, 0.64); }
  S.box(PALE, 1.96, 0.12, 1.42, 0, y + 1.42, 0).box(PALE, 1.76, 0.14, 1.22, 0, y + 1.54, 0); S.add(0xc6bda9, new THREE.SphereGeometry(0.62, 14, 5, 0, TAU, 0, Math.PI / 2), 0, y + 1.66, -0.06, 0, 0, 0, 1, 0.5, 0.86); for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(PALE, 0.2, 0.2, 0.2, u * 0.72, y + 1.68, v * 0.45);
  S.box(0xc6bda9, 0.62, 0.5, 0.62, 0, y, -0.05).box(PALE, 0.72, 0.06, 0.72, 0, y + 0.5, -0.05); S.sign('BRYANT', 'stone', 0.12, 0, y + 0.3, 0.27, 0, { w: 0.06 }); balustrade(S, PALE, [-1.6, 1.0], [-1.6, -1.1], 0.12, 0.34); balustrade(S, PALE, [1.6, 1.0], [1.6, -1.1], 0.12, 0.34);
  S.cyl(PALE, 0.06, 0.1, 0.12, 8, 0, 0.12, 1.0, true); S.cyl(PALE, 0.24, 0.08, 0.2, 10, 0, 0.24, 1.0, true); S.cyl(PALE, 0.27, 0.25, 0.04, 10, 0, 0.44, 1.0); return S;
}
/** The Bryant Park Grill (Hardy Holzman Pfeiffer, 1995): glass between posts of green steel, a terrace on its roof behind a trellis. Its front z+. */
function grill(w, d) {
  const S = new Skin(), h = 1.12, n = Math.round(w / 0.62); S.block('panes', w, h, d, 0, 0, 0, 0, { m: 1, top: 0x9a958a }); for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n; S.box(0x3b6652, 0.07, h + 0.36, 0.07, u, 0, d / 2 + 0.03); S.limb(0x3b6652, [u, h - 0.1, d / 2], [u, h + 0.1, d / 2 + 0.45], 0.014, 0.014, 4); }
  for (const y of [h, h + 0.18, h + 0.34]) S.box(0x3b6652, w + 0.1, 0.03, 0.03, 0, y, d / 2 + 0.03); S.box(0x3b6652, w + 0.12, 0.08, 0.5, 0, h - 0.06, d / 2 + 0.24); for (let i = 0; i < n * 2; i++) S.ball([0x5d7f3e, 0x4c7034][i % 2], 0.15, -w / 2 + (i + 0.5) * w / n / 2, h + 0.1, d / 2 - 0.12, 1, 0.8, 1, 5);
  for (let i = 0; i < 5; i++) { const u = -w * 0.4 + w * 0.2 * i; S.cyl('steel', 0.012, 0.012, 0.6, 4, u, h, -0.2, true); cone(S, 'sail', 0.4, 0.14, 8, u, h + 0.56, -0.2); } return S;
}
/** The globe of steel on Columbus Circle: meridians, parallels, the land in plates. */
function globe(R) {
  const S = new Skin(), P = (lat, lon, r = R) => { const a = lat * Math.PI / 180, b = -lon * Math.PI / 180; return [Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, Math.cos(a) * Math.sin(b) * r]; }, y = R + 0.72;
  const LAND = [[[70, -160], [72, -95], [60, -65], [45, -62], [30, -82], [20, -97], [16, -88], [22, -106], [33, -117], [48, -124], [58, -136]], [[10, -75], [5, -52], [-6, -35], [-22, -41], [-38, -58], [-54, -68], [-30, -71], [-14, -76], [-2, -80]], [[36, -8], [37, 10], [32, 32], [12, 43], [10, 51], [-4, 40], [-25, 34], [-34, 20], [-16, 12], [4, 9], [6, -8], [15, -17]], [[44, -9], [58, 6], [70, 25], [66, 45], [48, 40], [40, 26], [38, 15], [43, 4]], [[72, 60], [76, 105], [70, 170], [58, 162], [42, 132], [30, 121], [21, 108], [8, 104], [20, 88], [8, 77], [24, 66], [38, 50], [52, 52]], [[-12, 132], [-15, 145], [-28, 153], [-38, 146], [-33, 128], [-34, 116], [-22, 114]]];
  const O = new Skin(); for (let i = 0; i < 12; i++) for (let k = 0; k < 10; k++) O.limb('steel', P(-75 + k * 15, i * 30), P(-60 + k * 15, i * 30), 0.011, 0.011, 3); for (const lat of [-60, -30, 0, 30, 60]) for (let i = 0; i < 24; i++) O.limb('steel', P(lat, i * 15), P(lat, i * 15 + 15), lat ? 0.011 : 0.018, lat ? 0.011 : 0.018, 3);
  for (const l of LAND) { // (a plate that keeps to the curve: its middle, rings of its edge)
    const m = l.reduce((a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length], [0, 0]), q = [], K = 3, at = (p, k) => P(m[0] + (p[0] - m[0]) * k / K, m[1] + (p[1] - m[1]) * k / K, R * 1.012);
    l.forEach((p, i) => { const n = l[(i + 1) % l.length]; for (let k = 0; k < K; k++) { const f = k ? [at(p, k), at(n, k), at(n, k + 1), at(p, k + 1)] : [at(p, 0), at(n, 1), at(p, 1)]; q.push(f, [...f].reverse()); } }); O.add('chrome', quads(q));
  }
  for (const g of O.list) { g.rotateZ(-0.41); g.translate(0, y, 0); S.list.push(g); } S.cyl(GRANITE, R * 0.9, R * 1.05, 0.16, 20, 0, 0, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; S.limb('steel', [Math.cos(a) * 0.5, 0.14, Math.sin(a) * 0.5], [Math.cos(a) * 0.12, y - R + 0.04, Math.sin(a) * 0.12], 0.035, 0.03, 6); } return S;
}

export function buildSquares(c) {
  const { L, lite, inRingBox, tree } = c, Q = parkQuarter(c), prop = props(c), jets = parkJets(c);
  const small = (S, x, z, r = 0, reach = 0.4) => { if (!inRingBox(x, z, reach, reach)) Q.small(S, x, z, r, reach); }, stand = (kind, x, z, r = 0, y = 0) => { if (!inRingBox(x, z)) prop(kind, x, z, r, y); };
  const put = (id, name, x, z, r, box, S, o = {}) => Q.put(id, x, z, r, box, S, { one: true, name, ...o }), statue = (id, name, x, z, r, w, h, col, line) => { const S = new Skin(), y = plinth(S, col, w, w, h, line, { step: 0.08 }); put(id, name, x, z, r, [w + 0.2, w + 0.2, y], S, { tint: col, soft: true, hp: 9 }); };
  const T = [], J = L.park; if (J) for (let i = 0; i < J.trees.length; i += 4) { const x = J.trees[i] / 10, z = J.trees[i + 1] / 10; if (x > -34 && x < 10 && z > 150 && z < 196) T.push([x, z]); }
  const free = (x, z, d) => T.every(([a, b]) => Math.hypot(a - x, b - z) > d);
  /** A little table, and chairs that people have left about it. */
  const table = (x, z, k, umbrella) => { stand(umbrella ? 'umbrella' : 'table', x, z, rnd(k)); const n = 2 + Math.floor(rnd(k + 0.4) * 2); for (let i = 0; i < n; i++) { const a = rnd(k + 0.7) * 6 + i * TAU / n, d = 0.27 + 0.08 * rnd(k + i); stand('chair', x + Math.sin(a) * d, z + Math.cos(a) * d, a + Math.PI + (rnd(k * 3 + i) - 0.5) * 0.7); } };

  // ---- Bryant Park ----
  {
    const B = frame(-9.6, 171.5, GRID), F = put('lowell_fountain', 'Josephine Shaw Lowell Fountain', -18.4, 166.9, GRID, [2.5, 2.5, 1.0], lowell(), { soft: true, tint: PINK, hp: 16 }); if (F) jets.of(F, -18.4, 166.9, lowellWater);
    const ride = put('le_carrousel', 'Le Carrousel', -15, 179, GRID + Math.PI, [2.1, 2.1, 1.8], carrousel(), { tint: 0x2f7f72, hp: 14 }); turning(c, ride, roundabout(0.88, 2, 9, 0.92), -15, 179, 0, -0.4);
    put('william_cullen_bryant', 'William Cullen Bryant Memorial', 3.6, 179.2, WEST, [1.9, 1.5, 2.2], bryant(), { tint: PALE, hp: 26 });
    { const [x, z] = B(15.5, 5.6); put('bryant_park_grill', 'Bryant Park Grill', x, z, WEST, [6.4, 2.5, 1.5], grill(6.4, 2.5), { tint: 0x3b6652, hp: 34 }); }
    for (const [i, x, z] of [[0, -15.9, 154.1], [1, -18.1, 155.2], [2, -29.6, 175.4], [3, -6.6, 188.1], [4, 5.4, 166.2]]) put('bryant_kiosk_' + i, 'Bryant Park kiosk', x, z, GRID, [1, 1, 1.3], kiosk(1, i % 2 ? 0x8a3b32 : 0x6d8f5a), { land: null, tint: GREEN, hp: 9 });
    // the terrace by the Library: a trellis with tables under it
    for (let i = 0; i < 3; i++) { const S = new Skin(), [x, z] = B(15.4, -8.2 + i * 2.1); pergola(S, [0, -1.05], [0, 1.05], 1.7, 0.92, { vine: 1, post: 0x3b6652, wood: 0x3b6652, thick: 0.07, step: 0.7 }); small(S, x, z, GRID, 1); for (const s of [-1, 1]) table(...B(15.4 + s * 0.45, -8.2 + i * 2.1 + s * 0.3), 40 + i * 2 + s, false); }
    // balustrades between the lawn and the walks, urns on their piers; the fence towards the streets
    for (const s of [-1, 1]) for (const [a, b] of [[-7.4, -3.6], [-2.4, 2.4], [3.6, 8.4]]) {
      const n = Math.round((b - a) / 1.3); for (let i = 0; i < n; i++) { const S = new Skin(), l = (b - a) / n, [x, z] = B(a + (i + 0.5) * l, s * 6.05); balustrade(S, PALE, [-l / 2, 0], [l / 2, 0], 0, 0.32, { t: 0.1 }); small(S, x, z, GRID, l / 2); }
      for (const u of [a, b]) { const [x, z] = B(u, s * 6.05); stand('urn', x, z, 0, 0.35); }
    }
    for (const [v, U] of [[-11.8, [[-13.4, -9.2], [-7.8, -1.2], [0.2, 6.6], [8, 13.4]]], [12.95, [[-15, -10], [-8.6, -2], [-0.6, 5.6], [7, 13]]]]) for (const [a, b] of U) fence(Q, 'iron', [B(a, v), B(b, v)], 0, c);
    for (let u = -12.5; u < 13; u += 3.1) for (const v of [-7.25, 7.6, -10.2, 11.85]) { const [x, z] = B(u + 0.4, v); if (free(x, z, 0.35)) stand('lamp', x, z); }
    for (let i = 0, n = 0; i < 700 && n < (lite ? 26 : 150); i++) { // two thousand chairs in truth, and nobody's place
      const s = rnd(i * 1.7) < 0.5 ? -1 : 1, u = -14 + rnd(i * 3.1) * 27, v = s * (6.5 + rnd(i * 5.3) * 5), [x, z] = B(u, v); if (!free(x, z, 0.42) || Math.hypot(x + 15, z - 179) < 1.9 || Math.hypot(x + 18.4, z - 166.9) < 1.8 || Math.abs(Math.abs(v) - 6.05) < 0.4) continue; n++; table(x, z, i, rnd(i * 7.1) < 0.12);
    }
    for (let i = 0; i < (lite ? 6 : 22); i++) { const [x, z] = B(-6.5 + rnd(i * 9.1) * 14, (rnd(i * 4.3) - 0.5) * 9.4); stand('chair', x, z, rnd(i) * TAU); }
    for (const [u, v] of [[-10.8, 0.4], [-10.8, -6], [-10.6, 6.4], [9.8, -5.4], [9.8, 5.6]]) stand('bin', ...B(u, v));
    statue('william_dodge', 'William Earl Dodge', -4.8, 164.2, WEST, 0.6, 1.1, GRANITE, 'DODGE'); { const S = new Skin(); plinth(S, 0xb9b8b4, 0.44, 0.44, 0.72, 'GERTRUDE STEIN', { step: 0.08 }); small(S, -2.9, 181, GRID + Math.PI, 0.35); } statue('goethe', 'Johann Wolfgang von Goethe', -12.4, 180.3, GRID + Math.PI, 0.36, 0.95, 0x2b2b2d, 'GOETHE');
    statue('benito_juarez', 'Benito Juárez', -21.1, 157.4, WEST, 0.5, 0.35, 0x5d4a35, ''); statue('jose_bonifacio_de_andrada', 'José Bonifácio de Andrada', -30, 171.2, WEST, 0.8, 1.0, 0x6a6660, 'ANDRADA');
  }

  // ---- Grand Army Plaza, and the carriages along Central Park South ----
  {
    const P = frame(158.4, -56.2, GRID), G = frame(167.7, -73.2, GRID);
    for (const s of [-1, 1]) for (let v = -3.3; v <= 3.4; v += 0.78) if (Math.abs(v) > 0.8) { stand('bench', ...P(s * 2.5, v), GRID - s * Math.PI / 2); if (Math.abs(v) < 2.6) stand('bench', ...G(s * 1.5, v), GRID - s * Math.PI / 2); }
    for (const s of [-1, 1]) for (const v of [-3.6, 3.6]) { stand('lamp', ...P(s * 2.5, v)); stand('lamp', ...G(s * 1.4, v * 0.9)); stand('planter', ...P(s * 1.6, v * 1.05)); }
    for (const [g, v, w] of [[G, 1.7, 2], [G, -1.9, 2], [P, 3.4, 2.4]]) { const S = new Skin(), [x, z] = g(0, v); S.box(0x8a857a, w, 0.1, 0.7, 0, 0, 0); S.lid(0x4a3626, w - 0.1, 0.6, 0, 0.105, 0); for (let i = 0; i < 22; i++) S.ball([0xd8486a, 0xe8b23a, 0xf0ece2, 0x4c7034][i % 4], 0.07, (rnd(i * 3.1) - 0.5) * (w - 0.2), 0.14, (rnd(i * 5.7) - 0.5) * 0.5, 1, 1.1, 1, 5); small(S, x, z, GRID, w / 2); }
    { const S = new Skin(); S.box(GRANITE, 0.46, 0.18, 0.3, 0, 0, 0); S.lid('water', 0.38, 0.22, 0, 0.184, 0); small(S, 166.5, -82.8, GRID, 0.3); const T2 = new Skin(); T2.box('iron', 0.3, 0.26, 0.3, 0, 0, 0).cyl('iron', 0.05, 0.1, 1.3, 8, 0, 0.26, 0, true).ball('cream', 0.13, 0, 1.68, 0, 1, 1.2, 1, 8).cyl('iron', 0.02, 0.13, 0.12, 8, 0, 1.8, 0, true); small(T2, 162.7, -80.7, GRID, 0.3); }
    const a = [116, -91.8], d = [0.875, 0.484]; for (let i = 0; i < (lite ? 4 : 9); i++) { const t = 2 + i * 4.1, x = a[0] + d[0] * t + 0.484 * 2.98, z = a[1] + d[1] * t - 0.875 * 2.98; stand(i % 2 ? 'carriage' : 'carriage2', x, z, GRID); }
  }

  // ---- Columbus Circle: the globe, and the Merchants' Gate of the park round the monument to the Maine ----
  put('columbus_circle_globe', 'The Globe', 21, -162, 0, [1.9, 1.9, 2.6], globe(0.92), { tint: 0xb4bbc0, hp: 18, soft: true, uproot: { label: 'STEEL', power: 0.8 } });
  {
    const M = frame(33.9, -149.7, -1.296); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 0.75 + i * 0.27, r = 3.9; stand('bench', ...M(s * Math.sin(a) * r, Math.cos(a) * r * 0.8 - 0.4), -1.296 + s * a + Math.PI); }
    for (const [u, v] of [[-3.3, 2.6], [3.3, 2.6], [-3.6, -2.4], [3.6, -2.4]]) { stand('lamp', ...M(u, v)); stand('planter', ...M(u * 0.88, v + 0.6)); }
    for (const [u, v, k] of [[-2.7, 4.3, 0], [3.0, 4.2, 1]]) { const [x, z] = M(u, v); if (!c.onRoad(x, z, 0.8)) stand(k ? 'cart' : 'cart2', x, z, -1.296); }
  }

  // ---- Herald Square and Greeley Square: trees over gravel, tables, a kiosk each ----
  for (const [T0, trees, tables, kx, kz, kr] of [
    [frame(-82.2, 247.6, GRID), [[-83.3, 244.4], [-81.6, 246.3], [-83.8, 248.0], [-82.9, 249.7], [-83.9, 251.6]], [-83.9, 243.6, -80.8, 252.4], -82.7, 246.1, GRID],
    [frame(-86.6, 285, GRID), [[-85.6, 282], [-84.4, 284], [-86.9, 284.2], [-85.2, 286.4], [-87.7, 286.4], [-86, 288.8]], [-88.6, 281, -84, 289.6], -85.9, 283.9, GRID]]) {
    for (const [x, z] of trees) tree(x, z, 0.62, 'plane'); put('square_kiosk_' + Math.round(kz), 'Kiosk', kx, kz, kr, [1.4, 0.95, 1.2], kiosk(0.95, 0x24523a), { land: null, tint: GREEN, hp: 9 });
    for (let i = 0, n = 0; i < 90 && n < (lite ? 5 : 16); i++) { const x = tables[0] + rnd(i * 3.3) * (tables[2] - tables[0]), z = tables[1] + rnd(i * 6.1) * (tables[3] - tables[1]); if (c.onRoad(x, z, 0.7) || c.buildings.some((b) => Math.abs(b.x - x) < b.w / 2 + 0.4 && Math.abs(b.z - z) < b.d / 2 + 0.4) || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 0.45) || Math.hypot(kx - x, kz - z) < 1.1) continue; n++; table(x, z, i + T0.x, i % 3 === 0); }
  }
  // the James Gordon Bennett Memorial (1940): a shaft of granite twelve metres high, a niche to the square, a clock to 35th Street;
  // the bell of the old Herald building hangs before the niche. Minerva and the two men who strike it are on the wants list.
  { let at = null; for (let i = 0; i < 400 && !at; i++) { const a = i * 2.4, r = 0.11 * Math.sqrt(i), x = -78.6 + Math.cos(a) * r, z = 247.2 + Math.sin(a) * r; if ([[0.72, 0.55], [-0.72, 0.55], [0.72, -0.55], [-0.72, -0.55]].every(([u, v]) => { const [X, Z] = world(x, z, GRID, u, v); return !c.onRoad(X, Z, -1.15); }) && Math.hypot(x + 76.4, z - 245.2) > 1.2) at = [x, z]; }
    const S = new Skin(), G = 0xbdb3a4, K = 0xa79d8f, w = 1.12, d = 0.8, n = 0.33, y0 = 0.98, ys = 1.92, y1 = 2.62, f = d / 2, b = f - 0.36, bar = (x0, x1, z0, z1, a, e) => S.bar('ashlar', x0, x1, z0, z1, a, e, { top: G });
    S.box(K, 1.46, 0.07, 1.12, 0, 0.03, 0).box(G, 1.34, 0.08, 1.0, 0, 0.1, 0); bar(-w / 2 - 0.05, w / 2 + 0.05, -f - 0.04, f + 0.04, 0.18, y0 - 0.06); S.box(G, w + 0.2, 0.06, d + 0.18, 0, y0 - 0.06, 0); bar(-w / 2, w / 2, -f, b, y0, y1); for (const s of [-1, 1]) { bar(s > 0 ? n : -w / 2, s > 0 ? w / 2 : -n, b, f, y0, y1); S.box(G, 0.17, 0.09, 0.03, s * (n + 0.115), ys + 0.24, f + 0.012); }
    const A = Array.from({ length: 13 }, (_, i) => [Math.cos(Math.PI * i / 12) * n, ys + Math.sin(Math.PI * i / 12) * n]), face = [], soffit = [], back = [[[-n, y0, b + 0.012], [n, y0, b + 0.012], [n, ys, b + 0.012], [-n, ys, b + 0.012]]]; for (let i = 0; i < 12; i++) { const p = A[i], q = A[i + 1]; face.push([[q[0], q[1], f], [p[0], p[1], f], [p[0], y1, f], [q[0], y1, f]]); soffit.push([[p[0], p[1], f], [q[0], q[1], f], [q[0], q[1], b], [p[0], p[1], b]]); back.push([[0, ys, b + 0.012], [p[0], p[1], b + 0.012], [q[0], q[1], b + 0.012]]); S.limb(0xcdc4b6, [...p, f + 0.008], [...q, f + 0.008], 0.022, 0.022, 4); }
    S.add(G, quads(face)); S.add(K, quads(soffit)); S.add(0x94897b, quads(back)); S.box(0xcdc4b6, 0.09, 0.13, 0.05, 0, ys + n - 0.01, f + 0.015); S.box(G, w + 0.1, 0.06, d + 0.1, 0, y1, 0).box(K, w + 0.22, 0.06, d + 0.22, 0, y1 + 0.06, 0).box(G, w + 0.32, 0.07, d + 0.32, 0, y1 + 0.12, 0).box(G, w - 0.1, 0.14, d - 0.1, 0, y1 + 0.19, 0);
    S.box('bronze', 1.0, 0.05, 0.5, 0, y0, f - 0.13); S.add('bronze', new THREE.LatheGeometry([[0, 0.46], [0.06, 0.45], [0.105, 0.4], [0.12, 0.28], [0.14, 0.15], [0.2, 0.02], [0.2, 0], [0.17, 0.02], [0.1, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 16), 0, y0 + 0.16, f - 0.02); S.cyl('bronze', 0.035, 0.05, 0.16, 8, 0, y0 + 0.05, f - 0.02); S.cyl('bronze', 0.03, 0.03, 0.06, 6, 0, y0 + 0.61, f - 0.02);
    S.sign('JAMES GORDON BENNETT', 'stone', 0.075, 0, 0.72, f + 0.055, 0, { w: 0.98 }); S.sign('1795-1872   1841-1918', 'stone', 0.055, 0, 0.6, f + 0.055, 0, { w: 0.8 });
    const T1 = (r, h, col, z) => S.add(col, new THREE.CylinderGeometry(r, r, h, 20), 0, 2.2, z, 0, Math.PI / 2); T1(0.29, 0.08, G, -f - 0.03); T1(0.235, 0.03, 'bronze', -f - 0.08); T1(0.205, 0.02, 'cream', -f - 0.095); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.box('dark', 0.018, 0.018, 0.01, Math.sin(a) * 0.165, 2.191 + Math.cos(a) * 0.165, -f - 0.11); } S.limb('dark', [0, 2.2, -f - 0.112], [-0.09, 2.27, -f - 0.112], 0.011, 0.007, 4); S.limb('dark', [0, 2.2, -f - 0.115], [0.02, 2.35, -f - 0.115], 0.009, 0.005, 4); S.box(0x3a4a3e, 0.3, 0.62, 0.02, 0, 0.2, -f - 0.05);
    if (at) put('bennett_memorial', 'James Gordon Bennett Memorial', ...at, GRID, [1.34, 1.0, 2.9], S, { one: lite, tint: G, hp: 26 }); }
  statue('horace_greeley', 'Horace Greeley', -90, 286.6, GRID + Math.PI * 0.75, 0.75, 0.9, 0x5c5a58, 'HORACE GREELEY'); { const S = new Skin(); S.cyl(0xb9a99a, 0.2, 0.24, 0.05, 10, 0, 0, 0).cyl(0xb9a99a, 0.08, 0.1, 0.24, 10, 0, 0.05, 0, true).cyl(0xb9a99a, 0.14, 0.1, 0.05, 10, 0, 0.29, 0); small(S, -88.4, 281.9, 0, 0.3); }

  jets.build(c.scene, c.animators); return Q.done();
}
