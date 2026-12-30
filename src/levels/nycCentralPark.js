// Central Park from Columbus Circle to the Lake: what stands on the ground that nycParkGround.js lays. Bow Bridge and the
// landings of the Lake, the Loeb Boathouse, Cherry Hill's fountain, Bethesda's waterside, the Bandshell, the Carousel, the Dairy,
// the zoo with the Arsenal and its clock, the ballfields, the Conservatory Water, Tavern on the Green, Strawberry Fields, the
// arches, and the plinths of its statues. (The figures of people on them are not made of blocks: where no model of one stands,
// the plinth stands alone.) Places and outlines: OpenStreetMap contributors, ODbL 1.0.
import * as THREE from 'three';
import { Skin, parkQuarter, GRID, rnd } from './nycKit.js';
import { quads } from './museumCampus.js';
import { sprays } from './grantPark.js';
import { dressParks, props, parkRing, mounds, along, backstop } from './nycParkGround.js';
import { TAU, frame, hip, gableRoof, cone, ngon, basin, urn, balustrade, arcade, plinth, beast, eagle, pergola, parkJets, turning } from './nycParkKit.js';

const STONE = 0xcdbf9f, PALE = 0xd8cfba, CAST = 0xd6cdb8, BRONZE = 0x4f5f4c, WOOD = 0x6b543c, GRANITE = 0x9a938a;

/** Bow Bridge (Calvert Vaux and Jacob Wrey Mould, 1862): a low bow of cast iron, 18 m clear, eight urns of flowers. */
function bowBridge() {
  const S = new Skin(), n = 16, W = 0.56, U = 3.3, A = 1.95, deck = (u) => 0.12 + 0.46 * (1 - (u / U) ** 2), under = (u) => Math.abs(u) >= A ? 0 : 0.06 + 0.35 * (1 - (u / A) ** 2) ** 0.6, us = Array.from({ length: n + 1 }, (_, i) => -U + 2 * U * i / n), side = [], low = [];
  for (let i = 0; i < n; i++) {
    const a = us[i], b = us[i + 1];
    for (const s of [-1, 1]) {
      const q = [[a, under(a), s * W], [b, under(b), s * W], [b, deck(b), s * W], [a, deck(a), s * W]], z = s * (W + 0.03); side.push(s > 0 ? q : q.reverse());
      S.limb(CAST, [a, deck(a) + 0.02, z], [b, deck(b) + 0.02, z], 0.045, 0.045, 4); if (under(a) && under(b)) S.limb(CAST, [a, under(a), z], [b, under(b), z], 0.05, 0.05, 4); S.limb(CAST, [a, deck(a) + 0.33, s * W], [b, deck(b) + 0.33, s * W], 0.035, 0.035, 4);
    }
    if (under(a) || under(b)) low.push([[a, under(a), -W], [b, under(b), -W], [b, under(b), W], [a, under(a), W]]);
    S.panel('ipe', [a, deck(a) + 0.005, W], [b, deck(b) + 0.005, W], [b, deck(b) + 0.005, -W], [a, deck(a) + 0.005, -W], 1, 1);
  }
  S.add(CAST, quads(side)); S.add(0x9b9282, quads(low));
  for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const u = -U + 0.2 + (2 * U - 0.4) * i / 33; if (i % 2 === 0) S.add(CAST, new THREE.TorusGeometry(0.115, 0.013, 3, 8), u, deck(u) + 0.18, s * W); S.box(CAST, 0.02, 0.32, 0.03, u, deck(u), s * W); }
  for (const u of [-1.75, -1.35, 1.35, 1.75]) for (const s of [-1, 1]) S.add(CAST, new THREE.TorusGeometry(Math.max(0.05, (deck(u) - under(u)) * 0.36), 0.014, 3, 8), u, (deck(u) + under(u)) / 2, s * (W + 0.02));
  for (const u of [-A - 0.12, A + 0.12, -U, U]) for (const s of [-1, 1]) { S.box(CAST, 0.24, deck(u) + 0.42, 0.24, u, 0, s * (W + 0.05)); urn(S, CAST, 0.34, u, deck(u) + 0.42, s * (W + 0.05)); }
  return S;
}
/** The Loeb Boathouse (1954): brick under hipped roofs of green copper, and along the water an open hall of white columns. z+ the Lake. */
function boathouse() {
  const S = new Skin(), white = 0xe2dfd4;
  S.bar('brickwin', -5.6, 3.4, -3.2, -0.2, 0, 1.0, { top: null, m: 1 }); hip(S, 'copper', 9, 3, 0.72, -1.1, 1.0, -1.7, 0, { eave: 0.28 }); S.bar('brick', 3.4, 6, -2.8, 0.2, 0, 0.8, { top: null }); hip(S, 'copper', 2.6, 3, 0.5, 4.7, 0.8, -1.3, 0, { eave: 0.22 });
  for (const u of [-3.4, 0.6]) { S.box(white, 0.9, 0.34, 0.9, u, 1.42, -1.7); hip(S, 'copper', 0.9, 0.9, 0.34, u, 1.76, -1.7, 0, { eave: 0.12 }); }
  S.floor('ipe', 12, 3.2, 0, 0.13, 1.5); S.box(0x7a746a, 12, 0.13, 0.1, 0, 0, 3.08);
  S.bar('panes', -5.4, 5.4, -0.2, -0.1, 0.13, 0.95, { top: null });
  for (let i = 0; i <= 14; i++) { const u = -5.7 + 11.4 * i / 14; for (const v of i % 7 === 0 ? [0.3, 2.35] : [2.35]) S.column(white, u, v, 0.13, 0.82, 0.07, 'doric', 7); if (i < 14) S.rail(white, [u + 0.08, 2.4], [u + 0.74, 2.4], 0.13, 0.22, 0.11, { t: 0.016, top: 0.03 }); }
  S.box(white, 11.9, 0.16, 2.8, 0, 0.95, 1.2); S.box(0xc9c5b8, 12.1, 0.05, 3.0, 0, 1.11, 1.2); hip(S, 'copper', 10.6, 2, 0.3, 0, 1.16, 1.2, 0, { eave: 0.1 });
  for (let i = 0; i < 9; i++) { const u = -4.8 + i * 1.2; S.cyl(0xf0ece2, 0.2, 0.2, 0.02, 9, u, 0.36, 1.3); S.cyl('iron', 0.02, 0.02, 0.23, 4, u, 0.13, 1.3, true); for (const s of [-1, 1]) S.box(0x8a6d50, 0.12, 0.2, 0.12, u + s * 0.3, 0.13, 1.3); S.ball('cream', 0.05, u, 0.84, 1.3, 1, 1, 1, 5); }
  S.cyl('white', 0.02, 0.035, 2.8, 6, 5.6, 0, 3.0, true); S.limb('white', [5.1, 1.9, 3.0], [6.1, 1.9, 3.0], 0.014, 0.014, 4); S.ball('gold', 0.045, 5.6, 2.83, 3.0);
  return S;
}
/** A landing of the Lake: a little shelter of bark-covered timber on a deck, its gable to the water (z+). */
function landing(w = 1.15) {
  const S = new Skin(), h = 0.78; S.floor('ipe', w * 1.4, 1.5, 0, 0.14, 0.35);
  for (const s of [-1, 1]) {
    S.box(WOOD, w * 1.4, 0.1, 0.05, 0, 0.04, 0.35 + s * 0.74); S.box(WOOD, 0.14, 0.03, 0.85, s * w * 0.36, 0.32, 0.15); S.limb(WOOD, [s * w * 0.45, 0.5, -0.3], [s * w * 0.45, 0.5, 0.6], 0.02, 0.02, 4);
    for (const v of [-0.3, 0.6]) { S.limb(WOOD, [s * w * 0.45, 0, v], [s * w * 0.45, h, v], 0.045, 0.04, 6); S.limb(WOOD, [s * w * 0.45, h * 0.6, v], [s * w * 0.16, h, v], 0.025, 0.025, 4); }
  }
  gableRoof(S, 'slate', 1.2, w, 0.42, 0, h, 0.15, Math.PI / 2, WOOD, 0.13); return S;
}
/** The Ladies' Pavilion (Jacob Wrey Mould, 1871): eight slim columns of cast iron, a cresting, a roof of slates. */
function ladiesPavilion() {
  const S = new Skin(), c = 0xc9c3ae; S.box(GRANITE, 2.1, 0.08, 1.9, 0, 0, 0);
  for (const [u, v] of [[-0.85, -0.75], [0, -0.75], [0.85, -0.75], [-0.85, 0.75], [0, 0.75], [0.85, 0.75], [-0.85, 0], [0.85, 0]]) { S.column(c, u, v, 0.08, 0.92, 0.035, 'cor', 7); for (const e of [-1, 1]) if (Math.abs(v) > 0.5 && Math.abs(u + e * 0.3) < 0.9) S.limb(c, [u, 0.82, v], [u + e * 0.28, 1.0, v], 0.014, 0.014, 4); }
  S.box(c, 1.9, 0.1, 1.7, 0, 1.0, 0); hip(S, 'slate', 1.9, 1.7, 0.42, 0, 1.1, 0, 0, { eave: 0.16, flat: 0.22 }); S.rail(0x7d3b34, [-0.3, -0.2], [0.3, -0.2], 1.5, 0.12, 0.09, { t: 0.012 }).rail(0x7d3b34, [-0.3, 0.2], [0.3, 0.2], 1.5, 0.12, 0.09, { t: 0.012 });
  for (const s of [-1, 1]) { S.box(0x8a5a3c, 0.16, 0.03, 1.2, s * 0.68, 0.24, 0); S.box(0x8a5a3c, 0.03, 0.14, 1.2, s * 0.76, 0.27, 0); } S.box(0x8a5a3c, 1.2, 0.03, 0.16, 0, 0.24, -0.6);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) S.box(c, 0.02, 0.09, 0.02, -0.8 + i * 0.2, 0.9, s * 0.75);
  return S;
}
/** Cherry Hill's fountain (1860s), where the carriage horses drank: a round trough of granite, a post with fourteen lamps, a gilt finial. */
function cherryHill() {
  const S = new Skin(), d = 0x5f6266, p = 0x7b7166; basin(S, d, 0.98, 0.34, 0, 0, { n: 24, t: 0.13, flare: 1.06 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.ball(d, 0.05, Math.cos(a) * 1.0, 0.27, Math.sin(a) * 1.0, 1, 1, 1, 5); }
  S.cyl(p, 0.2, 0.26, 0.22, 8, 0, 0.12, 0); S.cyl(p, 0.12, 0.16, 0.32, 8, 0, 0.34, 0, true); S.cyl(p, 0.36, 0.13, 0.1, 14, 0, 0.66, 0, true); S.cyl(p, 0.36, 0.36, 0.04, 14, 0, 0.76, 0);
  S.cyl(BRONZE, 0.05, 0.1, 0.24, 8, 0, 0.8, 0, true); S.cyl(BRONZE, 0.035, 0.05, 0.56, 8, 0, 1.04, 0, true); S.ball(BRONZE, 0.07, 0, 1.2, 0, 1, 0.7, 1, 7); S.ball(BRONZE, 0.09, 0, 1.6, 0, 1, 0.6, 1, 7);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a); S.limb(BRONZE, [c * 0.04, 1.12, s * 0.04], [c * 0.24, 1.08, s * 0.24], 0.013, 0.013, 4); S.ball(0x8a8f8c, 0.045, c * 0.25, 1.05, s * 0.25, 1, 0.5, 1, 6); S.limb(BRONZE, [0, 1.5, 0], [c * 0.24, 1.58, s * 0.24], 0.013, 0.013, 4); S.ball('cream', 0.062, c * 0.25, 1.65, s * 0.25, 1, 1, 1, 7); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; S.ball('cream', 0.055, Math.cos(a) * 0.13, 1.8, Math.sin(a) * 0.13, 1, 1, 1, 7); S.limb(BRONZE, [0, 1.68, 0], [Math.cos(a) * 0.13, 1.75, Math.sin(a) * 0.13], 0.011, 0.011, 4); }
  S.cyl(BRONZE, 0.015, 0.03, 0.34, 6, 0, 1.64, 0, true); S.ball('gold', 0.05, 0, 2.0, 0); S.add('gold', new THREE.ConeGeometry(0.03, 0.2, 6), 0, 2.14, 0);
  return S;
}
/** The Naumburg Bandshell (William Gabriel Tachau, 1923): a half dome of Indiana limestone, coffered, 12.8 m to its crown. z+ the Concourse. */
function bandshell() {
  const S = new Skin(), R = 1.3, H = 1.0, n = 14, m = 6; S.box(PALE, 6.2, 0.26, 1.7, 0, 0, 0.75); S.box(0xb9ad94, 6.3, 0.05, 1.8, 0, 0.26, 0.75); S.steps(PALE, 1.3, 0.26, 0.5, 3, -2.4, 1.6, 0).steps(PALE, 1.3, 0.26, 0.5, 3, 2.4, 1.6, 0);
  const P = (i, j) => { const a = i / n * Math.PI, b = j / m * Math.PI / 2; return [Math.cos(a) * Math.cos(b) * R, 0.31 + H + Math.sin(b) * R * 0.94, -Math.sin(a) * Math.cos(b) * R * 0.92]; }, W = (i, y) => { const a = i / n * Math.PI; return [Math.cos(a) * R, y, -Math.sin(a) * R * 0.92]; };
  const L = [[], []];
  for (let i = 0; i < n; i++) { L[0].push([W(i + 1, 0.31), W(i, 0.31), W(i, 0.31 + H), W(i + 1, 0.31 + H)]); for (let j = 0; j < m; j++) L[j === m - 1 || (i + j) % 2 ? 1 : 0].push([P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1)]); }
  S.add(PALE, quads(L[0])); S.add(0xb5a88d, quads(L[1]));
  for (let i = 1; i < n - 1; i++) for (let j = 0; j < 4; j++) { const p = P(i + 0.5, j + 0.5); S.ball(0xe4dcc8, 0.045, p[0] * 0.98, p[1], p[2] * 0.98, 1, 1, 0.6, 4); }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI, b = (i + 1) / 16 * Math.PI, y = 0.31 + H, q = (t, r, z = 0.02) => [Math.cos(t) * r, y + Math.sin(t) * r * 0.96, z];
    S.add(STONE, quads([[q(a, R), q(a, R + 0.26), q(b, R + 0.26), q(b, R)], [q(a, R + 0.26), q(a, R + 0.26, -1.4), q(b, R + 0.26, -1.4), q(b, R + 0.26)]])); S.limb(PALE, q(a, R + 0.13, 0.04), q(b, R + 0.13, 0.04), 0.03, 0.03, 4);
  }
  S.bar('ashlar', -R - 0.26, R + 0.26, -1.45, -1.3, 0.2, 2.2, { top: STONE });
  for (const s of [-1, 1]) {
    S.bar('ashlar', s > 0 ? R : -R - 0.9, s > 0 ? R + 0.9 : -R, -0.9, 0.05, 0.3, 1.4, { top: STONE }); S.box(PALE, 1.0, 0.08, 1.05, s * (R + 0.45), 1.4, -0.42);
    S.column(PALE, s * (R + 0.18), 0.12, 0.31, 1.05, 0.07, 'cor'); S.column(PALE, s * (R + 0.78), 0.12, 0.31, 1.05, 0.07, 'cor'); S.bar('ashlar', s > 0 ? R + 0.9 : -3.0, s > 0 ? 3.0 : -R - 0.9, -0.3, 0.0, 0.3, 0.85, { top: PALE });
  }
  S.box('bronze', 0.22, 0.42, 0.03, 0, 0.31, -R * 0.9); return S;
}
/** The Carousel's house (1951): an octagon of brick in bands of red and buff, a round arch in every side, a grey roof with a lantern. */
function carousel() {
  const S = new Skin(), n = 8, R = 2.36, t = Math.PI / 8, H = 1.0, P = ngon(n, R, t);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, w = l * 0.32, q = new Skin();
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) q.box(k % 2 ? 0xb8a582 : 0x7c4438, w, H / 6, 0.16, s * (l / 2 - w / 2), k * H / 6, 0);
    q.box(0x7c4438, l, 0.2, 0.16, 0, H, 0).box(0xb8a582, l + 0.06, 0.06, 0.24, 0, H + 0.2, 0); q.arch(0xc9b48c, l - w * 2, H * 0.98, 0, 0, 0.06, 0, 'dark', { frame: 0.05, d: 0.05, n: 6 }); q.list.splice(-2, 2); // (open: the horses show in it)
    S.take(q, Math.atan2(x, z), x, 0, z);
  }
  cone(S, 'slate', R + 0.24, 0.52, 8, 0, H + 0.26, 0, 0.62, t); for (const [x, z] of ngon(8, 0.56, t)) S.box(0xc9b48c, 0.07, 0.2, 0.07, x, H + 0.76, z); cone(S, 'slate', 0.74, 0.3, 8, 0, H + 0.95, 0, 0, t); S.ball('gold', 0.06, 0, H + 1.28, 0); S.cyl(0x6f675a, 2.1, 2.1, 0.04, 16, 0, 0, 0);
  return S;
}
/** What goes round in a carousel of radius R: a floor, a drum with its mirrors, horses in rows, their poles, and lights. */
export function roundabout(R, rows, per, h = 0.95, kinds = ['horse']) {
  const S = new Skin(), C = [0xd9c7a4, 0x5a4230, 0x2f2b29, 0xa7683c, 0xe8e4da, 0x8a8f94], T = [0xc0392b, 0x2f6f9e, 0xd8a02c, 0x3f7a52];
  S.cyl(0x8a5a3c, R, R, 0.05, 20, 0, 0.05, 0); S.cyl(0xe0d2b0, R * 0.3, R * 0.3, h - 0.05, 12, 0, 0.1, 0, true); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.box('gold', 0.16, 0.42, 0.03, Math.cos(a) * R * 0.31, 0.3, Math.sin(a) * R * 0.31, -a + Math.PI / 2); }
  for (let k = 0; k < rows; k++) {
    const r = R * (0.92 - k * 0.24), n = Math.max(5, per - k * 2);
    for (let i = 0; i < n; i++) { const a = (i + k * 0.5) / n * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.17 + 0.08 * ((i + k) % 2), l = 0.36, ry = -a - Math.PI / 2; beast(S, C[(i * 5 + k * 3) % 6], kinds[(i + k * 2) % kinds.length], l, x, y, z, ry, { stride: 0.3 }); S.box(T[(i + k) % 4], 0.1, 0.05, 0.13, x, y + l * 0.55, z, ry); S.cyl('gold', 0.011, 0.011, h - 0.05, 5, x, 0.1, z, true); }
  }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; S.box('bulb', 0.04, 0.04, 0.04, Math.cos(a) * R * 0.97, h, Math.sin(a) * R * 0.97); }
  return S;
}
/** The Dairy (Calvert Vaux, 1871): a schist hall with steep gables, and an open loggia of painted timber along its side. */
function dairy() {
  const S = new Skin(), G = 0x74716a, T = 0x3f6f6a; S.bar('rubble', -2.1, 1.1, -1.0, 0.5, 0, 1.0, { top: null }); gableRoof(S, 'slate', 3.2, 1.5, 0.92, -0.5, 1.0, -0.25, 0, G, 0.12); S.bar('rubble', 1.1, 2.1, -0.9, 0.4, 0, 0.8, { top: null }); gableRoof(S, 'slate', 1.3, 1.0, 0.7, 1.6, 0.8, -0.25, Math.PI / 2, G);
  gableRoof(S, 'slate', 3.6, 1.7, 0.72, -0.4, 0.78, 1.15, 0, 0x94643e, 0.14);
  for (let i = 0; i < 6; i++) for (const v of [0.62, 1.92]) { const u = -2.1 + i * 0.68; S.box(0x8d5236, 0.06, 0.78, 0.06, u, 0, v); if (v > 1 && i < 5) { S.limb(T, [u, 0.55, v], [u + 0.24, 0.78, v], 0.02, 0.02, 4); S.limb(T, [u + 0.68, 0.55, v], [u + 0.44, 0.78, v], 0.02, 0.02, 4); S.box(T, 0.62, 0.03, 0.03, u + 0.34, 0.24, v); } }
  S.arch(STONE, 0.4, 0.62, -2.1, 0.28, -0.25, -Math.PI / 2, 'dark', { frame: 0.06, d: 0.05 }); S.cyl(G, 0.09, 0.11, 0.6, 6, 0.4, 1.5, -0.3); S.cyl(0x585d61, 0.01, 0.14, 0.4, 6, 0.4, 2.1, -0.3); return S;
}
/** The Chess and Checkers House (1952): an octagon of brick bands on the Kinderberg rock; and the tables under a ring of trellis round it. */
function chessHouse() {
  const S = new Skin(), T = new Skin(), t = Math.PI / 8, P = ngon(8, 1.24, t); for (let k = 0; k < 7; k++) S.ring(k % 3 === 1 ? 'buff' : 'brick', P, k * 0.12, (k + 1) * 0.12, { top: null });
  for (let i = 0; i < 8; i += 2) { const a = i / 8 * TAU; S.box('dark', 0.42, 0.46, 0.05, Math.cos(a) * 1.15, 0.22, Math.sin(a) * 1.15, -a + Math.PI / 2); } cone(S, 'slate', 1.42, 0.42, 8, 0, 0.84, 0, 0.3, t); cone(S, 'slate', 0.4, 0.24, 8, 0, 1.24, 0, 0, t);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, b = (i + 1) / 16 * TAU, r = 2.6, c = Math.cos(a), s = Math.sin(a); T.box(WOOD, 0.08, 0.72, 0.08, c * r, 0, s * r, -a);
    for (const q of [2.35, 2.6, 2.85]) T.limb(WOOD, [c * q, 0.75, s * q], [Math.cos(b) * q, 0.75, Math.sin(b) * q], 0.022, 0.022, 4); T.limb(WOOD, [c * 2.2, 0.79, s * 2.2], [c * 3.0, 0.79, s * 3.0], 0.02, 0.02, 4); T.ball([0x5d7f3e, 0x4c7034][i % 2], 0.22, Math.cos(a + 0.1) * r, 0.84, Math.sin(a + 0.1) * r, 1.2, 0.5, 1.2, 5);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) / 12 * TAU, r = i % 2 ? 1.85 : 2.1, x = Math.cos(a) * r, z = Math.sin(a) * r; T.cyl(GRANITE, 0.05, 0.07, 0.24, 6, x, 0, z, true); T.box(GRANITE, 0.3, 0.03, 0.3, x, 0.24, z); for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) if ((p + q) % 2) T.lid(0x3a2f2a, 0.055, 0.055, x + (p - 1.5) * 0.055, 0.2765, z + (q - 1.5) * 0.055);
    for (const s of [-1, 1]) T.cyl(GRANITE, 0.075, 0.06, 0.15, 6, x + s * 0.25, 0, z, true);
  }
  return [S, T];
}
/** The Arsenal (1851): five storeys of brick, eight octagon turrets with battlements. */
function arsenal() {
  const S = new Skin(), w = 3.2, d = 10.9, h = 3.5, t = 'brickwin', B = 0x8a4c3c; S.bar(t, -w / 2, w / 2, -d / 2, d / 2, 0, h, { m: 5 }); S.bar(t, -w / 2 - 0.2, w / 2 + 0.2, -1.3, 1.3, 0, h + 0.5, { m: 5 }); S.box(0x9c8f78, w + 0.1, 0.22, d + 0.1, 0, 0, 0);
  const merlons = (u0, u1, v, y, z) => { const n = Math.round(Math.abs(u1 - u0) / 0.32); for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + 0.5) / n; if (z) S.box(B, 0.08, 0.15, 0.18, v, y, u); else S.box(B, 0.18, 0.15, 0.08, u, y, v); } };
  for (const [x, z, y] of [[-1.62, -5.45, 4.1], [1.62, -5.45, 4.1], [-1.62, 5.45, 4.1], [1.62, 5.45, 4.1], [-1.8, -1.35, 4.5], [1.8, -1.35, 4.5], [-1.8, 1.35, 4.5], [1.8, 1.35, 4.5]]) {
    S.ring('brick', ngon(8, 0.44, Math.PI / 8, x, z), 0, y, { top: 0x6a6762 }); S.ring('brick', ngon(8, 0.5, Math.PI / 8, x, z), y - 0.22, y, { top: 0x6a6762 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.box(B, 0.19, 0.16, 0.08, x + Math.cos(a) * 0.44, y, z + Math.sin(a) * 0.44, -a + Math.PI / 2); } for (const k of [0.3, 0.55, 0.78]) for (const s of [-1, 1]) S.box('dark', 0.02, 0.36, 0.12, x + s * 0.41, y * k, z);
  }
  for (const s of [-1, 1]) { merlons(-5.1, -1.8, s * w / 2, h, true); merlons(1.8, 5.1, s * w / 2, h, true); merlons(-1.2, 1.2, s * d / 2, h, false); merlons(-1, 1, s * (w / 2 + 0.2), h + 0.5, true); }
  for (let i = 0; i < 6; i++) S.box(PALE, 0.13, 0.09 * (6 - i), 1.1, w / 2 + 0.3 + i * 0.13, 0, 0); S.box(PALE, 0.12, 0.95, 0.8, w / 2 + 0.24, 0.5, 0); S.box('white', 0.03, 0.72, 0.5, w / 2 + 0.31, 0.52, 0); S.wall('panes', 0.5, 0.9, w / 2 + 0.22, 1.7, 0, Math.PI / 2, { n: 1, m: 1 });
  for (const [v, F] of [[-0.55, 0x1f3f8a], [0, 0xb22234], [0.55, 0xf4f0ea]]) { const x = w / 2, q = [[x + 0.8, 2.7, v], [x + 0.8, 2.1, v], [x + 0.45, 1.85, v], [x + 0.45, 2.42, v]]; S.limb('steel', [x + 0.2, 2.2, v], [x + 0.85, 2.75, v], 0.014, 0.014, 4); S.add(F, quads([q, [...q].reverse()])); }
  return S;
}
/** The Delacorte Clock (1965): three brick arches over the walk, and on them a canopy round a pier with the dials and the bell. */
function clockArcade() {
  const S = new Skin(), w = 3.3, B = 0x7c4a3c; arcade(S, B, w, 1.32, 0.62, 3, 0.8, 0.56, { ring: 0xa5685a, end: 0.14 });
  S.box(0x8f9498, w - 0.5, 0.14, 0.8, 0, 1.32, 0); for (const u of [-1.2, 1.2]) for (const v of [-0.38, 0.38]) S.box(0x3c423f, 0.03, 0.56, 0.03, u, 1.46, v); S.box(0x6f6a5c, w - 0.4, 0.06, 1.0, 0, 2.02, 0); S.box(0xa59a86, 0.42, 0.56, 0.42, 0, 1.46, 0); S.box(0xb5aa95, 0.5, 0.5, 0.5, 0, 2.08, 0);
  for (const s of [-1, 1]) { S.add(0xe8e2d2, new THREE.CircleGeometry(0.19, 14), 0, 2.34, s * 0.258, s > 0 ? 0 : Math.PI); S.box('iron', 0.02, 0.15, 0.01, 0, 2.33, s * 0.265); S.box('iron', 0.1, 0.02, 0.01, s * 0.05, 2.33, s * 0.265); S.ball(BRONZE, 0.09, s * 0.2, 2.68, 0, 0.8, 1.1, 0.8, 6); }
  S.cyl(BRONZE, 0.08, 0.17, 0.2, 9, 0, 2.62, 0); S.ball(BRONZE, 0.05, 0, 2.86, 0); return S;
}
/** ...and its band, that goes round: goat, hippopotamus, kangaroo, bear, penguin and elephant, an instrument each. */
function clockBeasts() {
  const S = new Skin(), c = BRONZE; S.cyl(0x3c423f, 0.98, 0.98, 0.02, 20, 0, 1.47, 0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, u = Math.cos(a), v = Math.sin(a), x = u * 0.72, z = v * 0.72; S.ball(c, 0.1, x, 1.6, z, 1, 1.35, 1, 7); S.ball(c, 0.065, x + u * 0.05, 1.78, z + v * 0.05, 1.2, 1, 1, 6); S.limb(c, [x, 1.66, z], [x + u * 0.14, 1.64, z + v * 0.14], 0.03, 0.02, 4); S.box('brass', 0.06, 0.09, 0.05, x + u * 0.16, 1.6, z + v * 0.16, -a);
    if (i === 0) for (const s of [-1, 1]) S.limb(c, [x, 1.83, z + s * 0.03], [x - 0.05, 1.93, z + s * 0.05], 0.012, 0.005, 4); if (i === 5) S.limb(c, [x + u * 0.1, 1.76, z + v * 0.1], [x + u * 0.2, 1.62, z + v * 0.2], 0.03, 0.015, 5);
  }
  return S;
}
/** A house on its surveyed outline [h, ring]. */
export function houseOf(Q, id, name, [h, l], pat, o = {}) {
  const P = parkRing(l), xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs), S = new Skin(), p = P.map(([a, b]) => [a - x, b - z]), H = o.h || h;
  S.ring(pat, p, 0, H, { top: o.top === undefined ? 0x7f7c76 : o.top, m: o.m }); o.more?.(S, p, H, x, z);
  return Q.put(id, x, z, 0, [w * 0.78, d * 0.78, H], S, { one: o.one ?? true, name, land: name ? id : null, tint: o.tint || 0x8a4c3c, hp: o.hp || 30 });
}
/** Six arcs of thin steel to a point, and rings between: a spider's web to climb. */
function web() {
  const G = new Skin(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; G.limb('steel', [0, 0.95, 0], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], 0.012, 0.012, 3); for (const r of [0.3, 0.6]) { const y = 0.95 * (1 - r / 0.9); G.limb('steel', [Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.008, 0.008, 3); } }
  return G;
}
/** Strawberry Fields' mosaic, made in Naples: black and white stars round one word. */
function imagine() {
  const S = new Skin(), n = 32, b = [], h = TAU / n, T = (r0, a0, r1, a1, r2, a2) => b.push([[Math.cos(a0) * r0, 0.083, Math.sin(a0) * r0], [Math.cos(a2) * r2, 0.083, Math.sin(a2) * r2], [Math.cos(a1) * r1, 0.083, Math.sin(a1) * r1]]);
  for (const [c, r, y] of [[0x6a6d70, 1.02, 0.055], [0xe4e0d6, 0.9, 0.069], [0xe4e0d6, 0.24, 0.096]]) S.add(c, new THREE.CircleGeometry(r, 36), 0, y, 0, 0, -Math.PI / 2);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; T(0.3, a, 0.62, a - h * 0.5, 0.62, a + h * 0.5); T(0.62, a + h * 0.5, 0.82, a, 0.82, a + h); } S.add(0x2e3236, quads(b));
  const g = new Skin(); g.sign('IMAGINE', 'stone', 0.1, 0, 0, 0, 0, { w: 0.36 }); for (const q of g.list) { q.rotateX(-Math.PI / 2); q.translate(0, 0.108, 0.05); S.list.push(q); } return S;
}

export function buildCentralPark(c) {
  const { L, lite, animators, inRingBox } = c, J = L.park; if (!J) return {};
  const Q = parkQuarter(c), prop = props(c), jets = parkJets(c), out = dressParks({ ...c, inRingBox: (x, z, a, b) => inRingBox(x, z, a, b) || !!c.L.keepClear?.(x, z) || onPlinth(x, z) || c.taken(x, z) }, Q), small = (S, x, z, r = 0, reach = 0.4) => { if (!inRingBox(x, z, reach, reach)) Q.small(S, x, z, r, reach); };
  const put = (id, name, x, z, r, box, S, o = {}) => Q.put(id, x, z, r, box, S, { one: true, name, ...o }), stand = (kind, x, z, r = 0, y = 0) => { if (!inRingBox(x, z)) prop(kind, x, z, r, y); };

  // ---- the Lake ----
  const lake = parkRing(J.lake[0]), loeb = -1.341, at = frame(240.9, -307.3, loeb);
  put('bow_bridge', 'Bow Bridge', 189.64, -316.7, -1.024, [6.9, 1.35, 0.95], bowBridge(), { onWater: true, tint: CAST, hp: 26 });
  put('loeb_boathouse', 'Loeb Boathouse', at.x, at.z, loeb, [12, 6, 1.7], boathouse(), { hp: 60, tint: 0xd8d2c2 });
  put('ladies_pavilion', "Ladies' Pavilion", 169.7, -359, -0.3, [2, 1.8, 1.5], ladiesPavilion(), { tint: 0xc9c3ae, hp: 16 });
  for (const [id, x, z, r] of [['hernshead_landing', 159.7, -356, -1.9], ['western_shore_landing', 158.5, -320.6, 1.2], ['wagner_cove_landing', 163.2, -295.4, -1.4]]) put(id, 'Boat landing', x, z, r, [1.3, 1.5, 1.2], landing(), { land: null, onWater: true, tint: WOOD, hp: 10 });
  // (reeds and iris in clumps along its shore, and stones; the kaiju treads them down)
  let shore = 0;
  along([...lake, lake[0]], lite ? 1.6 : 0.55, (x, z, dx, dz) => {
    const k = shore++, clump = Math.sin(x * 0.21) + Math.sin(z * 0.17 + 1) + rnd(k) * 1.2; if (Math.hypot(x - 204, z + 291) < 9 || Math.hypot(x - 239, z + 304) < 9 || inRingBox(x, z)) return;
    const s = c.pointInPoly(x - dz * 0.3, z + dx * 0.3, lake) ? 1 : -1, S = new Skin();
    if (clump > 0.75) { S.add([0x6b7f45, 0x5d7f3e, 0x8a8f4c][k % 3], sprays([[0, 0, 0.2, 0.42], [0.18, 0.1, 0.16, 0.34]], lite ? 3 : 6, true)); if (k % 3 === 0) S.add(0x6a4a2c, mounds([[0.05, 0.38, 0, 0.018, 0.1], [-0.08, 0.36, 0.05, 0.018, 0.1]], 4)); }
    else if (rnd(k + 0.3) < 0.36) { const r = 0.1 + 0.2 * rnd(k + 0.9); S.add([0x74716a, 0x8d8981, 0x625f5a][k % 3], mounds([[0, 0.02, 0, r, r * 0.8], [r * 1.1, 0.02, r * 0.4, r * 0.6, r * 0.45]], 5)); } else return;
    Q.small(S, x + dz * s * 0.1, z - dx * s * 0.1, 0, 0.35);
  });
  // rowing boats: a rank of them by the boathouse, the others out on the water
  const row = (x, z, r) => { if (c.pointInPoly(x, z, lake)) stand('rowboat', x, z, r, 0.05); };
  for (let i = 0; i < (lite ? 8 : 26); i++) { const [x, z] = at(-5.6 + (i % 13) * 0.62, 3.9 + Math.floor(i / 13) * 1.7); row(x, z, loeb + Math.PI / 2); }
  for (let i = 0, n = 0; i < 400 && n < (lite ? 9 : 30); i++) { const x = 156 + rnd(i * 3.3) * 84, z = -372 + rnd(i * 7.7) * 82; if ([[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([a, b]) => !c.pointInPoly(x + a, z + b, lake)) || Math.hypot(x - 189.6, z + 316.7) < 3) continue; n++; row(x, z, rnd(i) * TAU); }

  // ---- Cherry Hill, Bethesda's waterside ----
  const cherry = put('cherry_hill_fountain', 'Cherry Hill Fountain', 173.8, -293, 0, [2.1, 2.1, 2.1], cherryHill(), { soft: true, tint: 0x5f6266, hp: 14 });
  if (cherry) jets.of(cherry, 173.8, -293, (j) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; j.arc([Math.cos(a) * 0.3, 0.74, Math.sin(a) * 0.3], [Math.cos(a) * 0.72, 0.26, Math.sin(a) * 0.72], 0.05); } });
  { // the terrace's edge on the Lake: a landing of stone with its steps, two masts with banners, urns
    const B = frame(205.6, -290.6, -0.28), S = new Skin(); S.box(PALE, 9.6, 0.13, 0.5, 0, 0, 0); S.box(STONE, 9.8, 0.07, 0.3, 0, 0, -0.36);
    for (const s of [-1, 1]) {
      S.box(PALE, 0.5, 0.36, 0.7, s * 4.9, 0, 0); const [x, z] = B(s * 4.9, 0.1); stand('urn', x, z, 0, 0.36);
      const M = new Skin(), [X, Z] = B(s * 3.6, 0.9), q = [[[-0.3, 1.9, 0.02], [0, 1.7, 0.02], [0.3, 1.9, 0.02], [0.3, 3.18, 0.02]], [[0.3, 3.18, 0.02], [-0.3, 3.18, 0.02], [-0.3, 1.9, 0.02]]];
      M.box(PALE, 0.42, 0.34, 0.42, 0, 0, 0); M.cyl(0x7a3b2c, 0.03, 0.055, 3.2, 7, 0, 0.34, -0.06, true); M.ball('gold', 0.09, 0, 3.6, -0.06); M.limb('gold', [-0.34, 3.2, 0], [0.34, 3.2, 0], 0.018, 0.018, 4); M.add(s < 0 ? 0x2f5f9a : 0xb23a32, quads([...q, ...q.map((p) => [...p].reverse())])); for (const e of [0.03, 0.01]) M.add('gold', new THREE.CircleGeometry(0.13, 10), 0, 2.6, e, e < 0.02 ? Math.PI : 0);
      put('bethesda_mast_' + (s + 1), '', X, Z, B.r, [0.4, 0.4, 3.6], M, { land: null, soft: true, tint: 0x7a3b2c, hp: 8 });
    }
    put('bethesda_landing', '', B.x, B.z, B.r, [9.4, 0.8, 0.3], S, { soft: true, land: null, tint: STONE, hp: 12 });
  }

  // ---- the Mall's end, the Carousel, the Dairy and their neighbours ----
  put('naumburg_bandshell', 'Naumburg Bandshell', 202.6, -248, -1.858, [6.2, 2.9, 2.6], bandshell(), { tint: PALE, hp: 60 });
  const ride = put('central_park_carousel', 'Central Park Carousel', 130.9, -187.5, 0, [4.5, 4.5, 2.2], carousel(), { tint: 0x9a4c38, hp: 34 }); turning(c, ride, roundabout(1.95, lite ? 1 : 3, 14), 130.9, -187.5, 0, 0.35);
  put('the_dairy', 'The Dairy', 156.8, -168.5, -0.9, [4.4, 3.6, 1.9], dairy(), { tint: 0x74716a, hp: 30 });
  { const [S, T] = chessHouse(); put('chess_and_checkers_house', 'Chess and Checkers House', 141.3, -169.2, 0, [2.4, 2.4, 1.5], S, { tint: 0x9a4c38, hp: 20 }); small(T, 141.3, -169.2, 0, 2.9); }
  { // the Ballfields Café, under its blue roof
    const S = new Skin(), t = Math.PI / 8; S.ring('brick', ngon(8, 1.2, t), 0, 0.82, { top: null, each: (i) => (i % 2 ? 'shops' : 'brick') }); cone(S, 'slate', 1.5, 0.42, 8, 0, 0.82, 0, 0, t); cone(S, 'shed', 1.52, 0.43, 8, 0, 0.83, 0, 0.6, t); S.cyl('steel', 0.012, 0.02, 0.5, 5, 0, 1.2, 0, true); put('ballfields_cafe', 'Ballfields Café', 119.8, -195.8, 0, [2.4, 2.4, 1.2], S, { tint: 0x2f5f93, hp: 14 });
    for (const [x, z] of ngon(6, 2.3, 0, 119.8, -195.8)) stand('umbrella', x, z);
  }
  houseOf(Q, 'mineral_springs', 'Mineral Springs', J.houses.mineral[0], 'brick', { top: 0x5f7f6c, more: (S, p, H) => { hip(S, 'copper', 5.2, 1.7, 0.45, 0, H, 0, 0.32, { eave: 0.1 }); } });
  houseOf(Q, 'wollman_house', '', J.houses.rink_house[0], 'shops', { h: 1.0, m: 1, top: 0x8a8d88, tint: 0xa9a69c });
  { const S = new Skin(); S.bar('buff', -2.2, 2.2, -0.8, 0.8, 0, 1.0, { top: null }); hip(S, 'slate', 4.4, 1.6, 0.6, 0, 1.0, 0); S.arch(STONE, 0.6, 0.8, 0, 0, 0.8, 0, 'dark', { d: 0.06 }); put('heckscher_house', '', 99.7, -152.4, 0.68, [4.4, 1.6, 1.6], S, { land: null, tint: 0xb79d78, hp: 20 }); }

  // ---- Tavern on the Green (Jacob Wrey Mould, 1870, for the sheep of the meadow) ----
  houseOf(Q, 'tavern_on_the_green', 'Tavern on the Green', J.houses.tavern[0], 'brick', { h: 0.9, top: 0x7f7c76, hp: 60, more: (S, p, H, x, z) => {
    { // (its round-headed windows and doors, all the way round: it was a barn)
      let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); const P = a > 0 ? [...p].reverse() : p;
      P.forEach((q, i) => { const r = P[(i + 1) % P.length], dx = r[0] - q[0], dz = r[1] - q[1], l = Math.hypot(dx, dz), n = Math.floor(l / 0.78); if (l > 0.7) S.box(0xb79d78, l, 0.06, 0.05, (q[0] + r[0]) / 2, H - 0.06, (q[1] + r[1]) / 2, Math.atan2(-dz, dx));
        for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; S.arch(0xb79d78, 0.36, k % 4 === 1 ? 0.7 : 0.58, q[0] + dx * t, k % 4 === 1 ? 0.02 : 0.14, q[1] + dz * t, Math.atan2(-dz, dx), k % 4 === 1 ? 'doors' : 'panes', { d: 0.04, n: lite ? 4 : 6 }); } });
    }
    for (const [u, v, w, d, r, h] of [[94.6, -240.4, 7.4, 1.5, -0.28, 0.85], [88.0, -238.1, 5.6, 2.6, 1.29, 1.0], [91.7, -233.2, 4.4, 1.3, 0.62, 0.8], [91.2, -237.2, 2.6, 2.4, 1.29, 0.9]]) gableRoof(S, 'slate', w, d, h, u - x, H, v - z, r, 0x8a4c3c, 0.1);
    S.block('panes', 3.4, 0.82, 1.9, 93.7 - x, 0, -238 - z, -0.28, { n: 4, m: 1, top: 0xc9d2d0 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const [a, b] = frame(93.7 - x, -238 - z, -0.28)(-1.7 + i * 0.85, s * 0.97); S.box('white', 0.05, 0.86, 0.05, a, 0, b, -0.28); }
    for (const [u, v] of [[90.6, -241.9], [97.5, -239.6], [88.2, -235.3]]) { S.box(0x8a4c3c, 0.24, 1.0, 0.24, u - x, H, v - z); S.box(0xb79d78, 0.3, 0.08, 0.3, u - x, H + 1.0, v - z); } } });
  {
    const g = frame(95, -236.4, -0.28); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const [x, z] = g(-1.6 + i * 1.1, -1.1 + k * 1.1); stand('umbrella', x, z); for (const s of [-1, 1]) stand('chair', x + s * 0.3, z, s * -Math.PI / 2); }
    const S = new Skin(); S.sign('TAVERN ON THE GREEN', 'gold', 0.13, 0, 0.62, 0.05, 0, { board: 0.05, back: 0x24523a }); for (const s of [-1, 1]) S.box('iron', 0.05, 0.85, 0.05, s * 0.85, 0, 0); small(S, 86.4, -243.2, -1.05, 0.7);
  }

  // ---- the zoo ----
  const edge = (S, p, H) => p.forEach((a, k) => { const b = p[(k + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1.4) S.box(0xb79d78, l, 0.08, 0.12, (a[0] + b[0]) / 2, H, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0])); });
  J.houses.zoo.forEach((h, i) => houseOf(Q, 'central_park_zoo_' + i, 'Central Park Zoo', h, 'brick', { h: i === 4 ? 1.5 : 1.2, top: 0x8a8d88, tint: 0x80503f, more: (S, p, H) => { edge(S, p, H); if (i === 4) hip(S, 'panes', 5, 5, 0.7, 0, H, 0.2, GRID, { eave: 0, flat: 0.5, top: 0x9fb6bd }); } }));
  for (const [, l] of J.houses.zoo_walk) { // (glass over a trellis on piers of brick, and what climbs it)
    const P = parkRing(l), S = new Skin(), [x0, z0] = P[0]; S.ring('planks', P.map(([a, b]) => [a - x0, b - z0]), 0.6, 0.74, { top: 0x9db4b8 });
    along([...P, P[0]], 0.9, (x, z) => { S.box(0x80503f, 0.15, 0.62, 0.15, x - x0, 0, z - z0); if (rnd(x * 3 + z) < 0.5) S.ball([0x5d7f3e, 0x4c7034][Math.floor(rnd(x) * 2)], 0.22, x - x0, 0.72, z - z0, 1, 0.6, 1, 5); }); small(S, x0, z0, 0, 1.4);
  }
  houseOf(Q, 'arsenal_wing', '', J.houses.arsenal_wing[0], 'brickwin', { h: 1.7, m: 2 }); houseOf(Q, 'zoo_tickets', '', J.houses.zoo_tickets[0], 'brick', { h: 1.0, top: 0x6d9c88 });
  put('the_arsenal', 'The Arsenal', 197.5, -136.2, GRID, [4, 11.6, 4.5], arsenal(), { one: false, tint: 0x8a4c3c, hp: 90 });
  for (const [, l] of J.houses.zoo_walls) { const P = parkRing(l), S = new Skin(), [x0, z0] = P[0]; S.ring('rubble', P.map(([a, b]) => [a - x0, b - z0]), 0, 0.4, { top: 0x7d7a72 }); small(S, x0, z0, 0, 2); }
  { // the sea lions' pool: glass round it, their rock, the lions; four beds with hedges about it
    const x0 = 188.9, z0 = -140.9, g = frame(x0, z0, GRID), S = new Skin(), fur = 0x3b3029; S.add(0x8a857a, mounds([[0, 0.06, 0, 0.8, 0.5], [0.5, 0.06, 0.4, 0.5, 0.36], [-0.5, 0.06, -0.2, 0.42, 0.3]], 7));
    for (const [u, v, r] of [[0.1, 0.1, 0.5], [0.72, 0.5, 2.6], [-0.7, -0.3, 4]]) { const y = 0.5 - Math.hypot(u, v) * 0.3, e = Math.cos(r) < 0 ? -1 : 1; S.ball(fur, 0.1, u, y, v, 2.2, 0.9, 1, 7); S.limb(fur, [u + e * 0.16, y, v], [u + e * 0.28, y + 0.26, v], 0.08, 0.045, 6); S.ball(fur, 0.055, u + e * 0.31, y + 0.29, v, 1.4, 0.9, 0.9, 6); } small(S, x0, z0, GRID, 0.9);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, P = new Skin(); P.box('steel', 0.03, 0.5, 0.03, -0.44, 0, 0); P.box('glasslt', 0.85, 0.44, 0.015, 0, 0.04, 0); P.box('steel', 0.88, 0.03, 0.04, 0, 0.49, 0); small(P, x0 + Math.cos(a) * 2.55, z0 + Math.sin(a) * 2.55, -a + Math.PI / 2, 0.4); }
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const [x, z] = g(u * 2.2, v * 5.6), B = new Skin(); B.block('hedge', 2.6, 0.22, 3.4, 0, 0, 0, 0, { top: 0x46682f }); B.add(0x4c7034, mounds(Array.from({ length: 16 }, (_, i) => [(rnd(i + u) - 0.5) * 2.1, 0.2, (rnd(i * 3 + v) - 0.5) * 2.9, 0.2, 0.2]), 5));
      B.add([0xd8486a, 0xe8b23a][(u + 1) / 2], mounds(Array.from({ length: 26 }, (_, i) => [(rnd(i * 5 + u) - 0.5) * 2.2, 0.32, (rnd(i * 7 + v) - 0.5) * 3, 0.055, 0.08]), 4)); small(B, x, z, GRID, 1.3);
    }
  }
  const clock = put('delacorte_clock', 'Delacorte Clock', 200.1, -146.7, GRID + Math.PI / 2, [3.3, 0.8, 2.8], clockArcade(), { tint: 0x7c4a3c, hp: 26 }); turning(c, clock, clockBeasts(), 200.1, -146.7, 0, 0.25);
  { // the Tisch Children's Zoo: a barn, a tower like an acorn, goats, webs to climb
    const S = new Skin(), T = new Skin(); S.bar('planks', -1.2, 1.2, -0.7, 0.7, 0, 0.75, { top: null }); gableRoof(S, 'slate', 2.4, 1.4, 0.55, 0, 0.75, 0, 0, 0xb0aba0); S.box(0x6a3a2c, 0.5, 0.55, 0.04, 0, 0, 0.72); put('childrens_zoo_barn', "Children's Zoo", 210.4, -157.6, 0.3, [2.4, 1.4, 1.3], S, { tint: 0xb0aba0, hp: 14 });
    T.cyl(0x7a6248, 0.42, 0.5, 0.9, 9, 0, 0, 0, true); cone(T, 'slate', 0.72, 0.8, 9, 0, 0.9, 0); T.box(0x2c2622, 0.26, 0.42, 0.05, 0, 0, 0.48); put('childrens_zoo_tower', "Children's Zoo", 213.8, -154.4, 0, [1, 1, 1.7], T, { land: null, tint: 0x7a6248, hp: 10 });
    for (let i = 0; i < 9; i++) { const B = new Skin(); beast(B, [0xe8e2d2, 0x7a6248, 0xcfc4ae][i % 3], 'goat', 0.36, 0, 0, 0); small(B, 208.8 + rnd(i * 3) * 6, -155.6 + rnd(i * 7) * 3.4, rnd(i) * TAU, 0.2); } for (const [x, z] of [[207.9, -156.2], [214.4, -158.6]]) small(web(), x, z, 0, 0.8);
  }

  // ---- the ballfields' cages, the greens, the pergola ----
  for (const [x, z] of [[115, -185.6], [103.4, -180.4], [77.7, -183.3], [89.7, -189.2], [95, -201.9], [106.7, -196.8]]) { // (behind the plate, which lies at the field's outer corner)
    const d = Math.hypot(x - 100.8, z + 191.7), ux = (x - 100.8) / d, uz = (z + 191.7) / d, S = new Skin(); backstop(S); small(S, x + ux * 3.1, z + uz * 3.1, Math.atan2(uz, -ux) + Math.PI / 4, 1.1);
  }
  {
    const S = new Skin(); S.bar('buff', -1.3, 1.3, -0.5, 0.5, 0, 0.66, { top: null }); hip(S, 'slate', 2.6, 1, 0.4, 0, 0.66, 0); put('bowling_green_house', '', 132.7, -262.4, 0.95, [2.6, 1, 1.05], S, { land: null, tint: 0xb79d78, hp: 12 });
    for (const [x, z] of [[137.2, -267], [128.4, -270]]) for (let i = 0; i < 6; i++) { const H = new Skin(), a = i / 6 * TAU; H.add('white', new THREE.TorusGeometry(0.09, 0.012, 3, 8, Math.PI), 0, 0.12, 0); for (const s of [-1, 1]) H.box('white', 0.02, 0.14, 0.02, s * 0.09, 0, 0); small(H, x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2, a, 0.15); }
  }
  for (let i = 0; i < 8; i++) { const S = new Skin(), P = (t) => [212.2 + 7.4 * t, -243.4 - 4.8 * t], p = P(i / 8), q = P((i + 1) / 8), m = P((i + 0.5) / 8); pergola(S, [p[0] - m[0], p[1] - m[1]], [q[0] - m[0], q[1] - m[1]], 1.1, 0.86, { vine: 2, post: 0x8d8981, thick: 0.15, step: 1.1 }); small(S, m[0], m[1], 0, 0.6); }

  // ---- the Conservatory Water and Kerbs Boathouse ----
  {
    const S = new Skin(), r = -2.08; S.bar('brick', -1.7, 1.7, -0.7, 0.7, 0, 0.84, { top: null }); hip(S, 'copper', 3.4, 1.4, 0.62, 0, 0.84, 0, 0, { eave: 0.2 }); S.box(PALE, 0.4, 0.3, 0.4, 0, 1.4, 0); cone(S, 'copper', 0.34, 0.3, 4, 0, 1.7, 0, 0, Math.PI / 4); S.wall('panes', 1.4, 0.66, 0, 0.05, 0.71, 0, { n: 2, m: 1 }); for (const s of [-1, 1]) S.wall('shops', 0.8, 0.6, s * 1.2, 0.08, 0.71, 0, { n: 1 });
    put('kerbs_boathouse', 'Kerbs Boathouse', 277.8, -276.8, r, [3.4, 1.4, 1.5], S, { tint: 0x80503f, hp: 20 }); const g = frame(275.9, -277.9, r), W = L.water.find((w) => w.id === 'water_7');
    for (let i = 0; i < 6; i++) { const [x, z] = g(-2 + (i % 3) * 2, Math.floor(i / 3) * 1.1); stand('umbrella', x, z); for (const s of [-1, 1]) stand('chair', x + s * 0.32, z, s * -Math.PI / 2); }
    if (W) for (let i = 0, n = 0; i < 90 && n < (lite ? 6 : 18); i++) { const x = 258 + rnd(i * 2.1) * 18, z = -296 + rnd(i * 5.1) * 26; if ([-0.8, 0, 0.8].every((d) => c.pointInPoly(x + d, z, W.polygon))) { n++; stand('modelboat', x, z, rnd(i) * TAU, 0.06); } }
  }
  small(imagine(), 131, -316, 1.2, 0.9);

  // ---- the arches that carry the drives: their parapets either side of the walk ----
  for (const [x, z, r, w, l, col] of [[53.1, -172.2, 0.9, 1.6, 3.0, 0xbfae90], [74.9, -205, 1.0, 1.5, 3.4, 0x9a7f62], [197.9, -192.1, 1.15, 2.2, 2.4, 0x9a4c38], [201.8, -153.2, 0.45, 2.2, 3.4, 0xb7a98c], [165, -143.4, 1.25, 2.0, 2.6, 0xb7a98c], [123.8, -156, 0.6, 1.4, 2.0, 0x9a4c38], [125, -323.7, 1.1, 1.4, 1.8, 0x74716a], [238, -289.4, 0.75, 1.5, 2.2, 0x9a6a50]]) for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const [X, Z] = frame(x, z, r)(e * (l / 2), s * w / 2); if ([-1, 0, 1].some((k) => c.onRoad(X + Math.cos(r) * l * 0.24 * k, Z - Math.sin(r) * l * 0.24 * k, 0.25))) continue; const S = new Skin(); balustrade(S, col, [-l * 0.24, 0], [l * 0.24, 0], 0, 0.36, { t: 0.13 }); small(S, X, Z, r, l * 0.24);
  }

  // ---- statues: their plinths, and the beasts that stand on some ----
  for (const [id, name, x, z, r, w, d, h, col, line, on, more] of STATUES) {
    const S = new Skin(), y = plinth(S, col, w, d, h, line, { step: h > 0.5 ? 0.12 : 0.05 }); on?.(S, y);
    put(id, name, x, z, r, [w + 0.3, d + 0.3, (more || 0) + y], S, { tint: col, hp: 12, soft: true, ...(on ? { uproot: { label: 'BRONZE', power: 0.7 } } : {}) });
  }
  jets.build(c.scene, animators); Q.done();
  return out;
}
/** Where a statue stands no tree grows, and no bench is set. */
const onPlinth = (x, z) => STATUES.some((s) => Math.hypot(s[2] - x, s[3] - z) < Math.max(s[5], s[6]) / 2 + 0.55);
const rock = (S, l) => S.add(0x74716a, mounds(l, 7));
const STATUES = [
  ['balto', 'Balto', 202.5, -187.9, 2.3, 1.2, 0.8, 0.5, 0x74716a, '', (S, y) => { rock(S, [[0, y - 0.1, 0, 0.6, 0.3], [0.3, y - 0.1, 0.1, 0.4, 0.2]]); beast(S, 0x5f4a33, 'dog', 0.95, 0, y + 0.12, 0); }, 0.8],
  ['eagles_and_prey', 'Eagles and Prey', 177.05, -244.5, 0.4, 1.0, 0.8, 0.75, GRANITE, '', (S, y) => { rock(S, [[0, y, 0, 0.42, 0.22]]); beast(S, BRONZE, 'goat', 0.6, 0, y + 0.06, 0, 0.4, { low: true }); eagle(S, BRONZE, 0.62, 0.05, y + 0.3, 0.1, 0.6, 1.25); eagle(S, BRONZE, 0.55, -0.2, y + 0.26, -0.12, 2.2, 1.2); }, 0.95],
  ['still_hunt', 'Still Hunt', 266.96, -340.5, -2.2, 1.6, 0.9, 0.6, 0x74716a, '', (S, y) => { rock(S, [[0, y - 0.1, 0, 0.8, 0.34], [-0.3, y - 0.1, 0.1, 0.5, 0.3]]); beast(S, BRONZE, 'cat', 1.15, 0, y + 0.14, 0, 0, { low: true, stride: 0.2 }); }, 0.6],
  ['group_of_bears', 'Group of Bears', 321.85, -355.2, 0.6, 1.4, 1.0, 0.16, GRANITE, '', (S, y) => { const f = 0x4a3a2a; beast(S, f, 'bear', 0.8, 0.15, y, 0.2, 0.3); S.ball(f, 0.24, -0.35, y + 0.42, -0.1, 0.9, 1.7, 0.9, 7); S.ball(f, 0.14, -0.33, y + 0.92, -0.1, 1.2, 1, 1, 6); beast(S, f, 'bear', 0.5, 0.35, y, -0.35, 1.9); }, 1.1],
  ['walter_scott', 'Sir Walter Scott', 180.0, -191.9, 1.25, 0.95, 0.95, 0.95, 0xa7aaa6, 'SIR WALTER SCOTT'], ['robert_burns', 'Robert Burns', 176.2, -193.1, -1.9, 0.95, 0.95, 0.95, 0xa7aaa6, 'ROBERT BURNS'],
  ['christopher_columbus_mall', 'Christopher Columbus', 172.7, -186.7, 0, 0.85, 0.85, 1.1, GRANITE, 'COLUMBUS'], ['william_shakespeare', 'William Shakespeare', 179.5, -184.3, 0.3, 0.95, 0.95, 0.95, GRANITE, 'SHAKESPEARE'],
  ['fitz_greene_halleck', 'Fitz-Greene Halleck', 183.45, -203.5, 1.25, 0.9, 0.9, 0.85, GRANITE, 'FITZ-GREENE/HALLECK'], ['womens_rights_pioneers', "Women's Rights Pioneers Monument", 179.2, -204.6, -1.9, 1.7, 1.1, 0.7, 0x8d8a86, "WOMEN'S RIGHTS/PIONEERS"],
  ['indian_hunter', 'Indian Hunter', 166.3, -197.2, 0.9, 1.0, 0.8, 0.45, 0x74716a, ''], ['daniel_webster', 'Daniel Webster', 150, -294.4, -1.1, 1.3, 1.3, 1.9, GRANITE, 'LIBERTY AND UNION/NOW AND FOREVER/ONE AND INSEPARABLE'],
  ['alice_in_wonderland', 'Alice in Wonderland', 278.1, -300.7, -1.6, 3.0, 2.6, 0.1, GRANITE, ''], ['hans_christian_andersen', 'Hans Christian Andersen', 258, -288.3, 1.5, 2.6, 1.0, 0.24, 0xb7a99a, ''],
  ['the_falconer', 'The Falconer', 155.1, -279.8, 0.5, 0.8, 0.8, 0.8, 0x74716a, 'THE FALCONER'], ['the_pilgrim', 'The Pilgrim', 245.9, -258.6, 0.9, 1.1, 1.1, 1.2, GRANITE, 'THE PILGRIMS'], ['samuel_morse', 'Samuel F. B. Morse', 262.9, -243.9, 0.9, 0.95, 0.95, 0.9, GRANITE, 'MORSE'],
  ['jose_marti', 'José Martí', 117.1, -101, 2.7, 1.5, 1.0, 1.15, 0x4a4640, 'JOSE MARTI'], ['jose_de_san_martin', 'José de San Martín', 107.6, -100.9, 2.7, 1.5, 1.0, 1.05, 0x5c554c, 'SAN MARTIN'], ['simon_bolivar', 'Simón Bolívar', 122, -93.5, 2.7, 1.6, 1.1, 1.2, 0x4a4640, 'SIMON BOLIVAR'],
  ['seventh_regiment_memorial', '7th Regiment Memorial', 110.8, -272.3, -1.1, 1.3, 1.3, 1.1, GRANITE, 'SEVENTH REGIMENT/MEMORIAL'], ['schiller', 'Friedrich Schiller', 190.2, -259.3, -1.9, 0.5, 0.5, 0.85, GRANITE, 'SCHILLER'], ['beethoven', 'Ludwig van Beethoven', 187.6, -252.7, 1.25, 0.6, 0.6, 1.15, GRANITE, 'BEETHOVEN'],
  ['victor_herbert', 'Victor Herbert', 180.9, -249.4, 1.25, 0.5, 0.5, 0.8, GRANITE, 'VICTOR HERBERT'], ['thomas_moore', 'Thomas Moore', 164.7, -98.4, -0.6, 0.5, 0.5, 0.8, GRANITE, 'THOMAS MOORE'], ['giuseppe_mazzini', 'Giuseppe Mazzini', 106.5, -255.6, -1.1, 0.7, 0.7, 1.1, GRANITE, 'MAZZINI'],
];
