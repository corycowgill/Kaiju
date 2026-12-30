// San Francisco's squares and monuments by hand, on the ground sfParks.js lays: Union Square, the Civic Center, Washington Square,
// Huntington Park, Portsmouth and St Mary's Squares, Market Street's monuments. Measured on the map, the rest from photographs.
// Where a monument is a person there is only its pedestal: people are not built of blocks here.
//
// k.frame(x, z, r): a place's own axes, u along its street, v to the right of that. The streets north of Market lie .157 round.
import * as THREE from 'three';
import { smooth, rect, oval } from './sfPaint.js';
import { hash } from './grantPark.js';
import { LEAFS, BLOOMS, pedestal, tinted } from './sfParks.js';

const TAU = Math.PI * 2, R = 0.157, GRANITE = 0xb9b4a8, IRON = 0x1f2624, BRONZE = smooth(0x4a4636);
const poly = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU) * r, Math.sin(a0 + i / n * TAU) * r]);

export function squares(k) {
  unionSquare(k); civicCenter(k); washingtonSquare(k); nobHill(k); chinatown(k); market(k);
}

// ---- Union Square ----
function heart(a, main, other, plan) {
  const s = new THREE.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.12, -0.24, -0.5, -0.06, -0.46, 0.2); s.bezierCurveTo(-0.42, 0.44, -0.12, 0.46, 0, 0.24); s.bezierCurveTo(0.12, 0.46, 0.42, 0.44, 0.46, 0.2); s.bezierCurveTo(0.5, -0.06, 0.12, -0.24, 0, -0.42);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.07, bevelOffset: -0.05, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -0.035);
  a.box(0x8d8579, 0.62, 0.1, 0.5).cyl(smooth(0x2a2c2e), 0.2, 0.2, 0.015, 12, 0, 0.1).cyl(smooth(0x2a2c2e), 0.03, 0.03, 0.12, 6, 0, 0.1);
  tinted(a, g, (x, y, z) => smooth(plan(x, y, z) ? other : main), 0, 0.64, 0);
}
function unionSquare(k) {
  const U = k.frame(-53.2, 112.4, R), { PR } = k, lite = k.lite, DARK = smooth(0x50565b), PINK = smooth(0xb89a80), LIGHT = smooth(0xa9a59b), STEP = 0xb4aa9c, bed = k.P.bed;
  // the floor: dark granite, bands of pink across it, a paler border
  U.rect(LIGHT, 0, 0.1, 19.4, 10.2, 0.05).rect(DARK, 0, 0.15, 15.4, 8.6, 0.058);
  for (const u of [-5.2, -2.6, 0, 2.6, 5.2]) U.rect(PINK, u, 0.15, u ? 0.34 : 0.7, 8.6, 0.066);
  for (const v of [-2.4, 0.1, 2.6]) U.rect(PINK, 0, v, 15.4, 0.34, 0.074);
  U.rect(PINK, 0, 0.1, 2.1, 2.1, 0.082, Math.PI / 4);
  // seats of granite in steps up to the planting on both long sides, the garage's ramps let into them
  for (const s of [-1, 1]) for (const [u0, u1] of s < 0 ? [[-9, -3.7], [-2.05, -1.1], [1.1, 2.2], [3.8, 9]] : [[-9, -6.6], [-6, -4.1], [-3.5, -2.3], [2.1, 3], [3.4, 5.4], [8.4, 9.2]]) {
    const n = Math.max(1, Math.round((u1 - u0) / 1.3)), l = (u1 - u0) / n;
    for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * l; U.hard(u, s * 5.5, l * 0.5, 0, (a) => { for (let j = 0; j < 4; j++) a.box(STEP, l, 0.055 * (j + 1), 0.24, 0, 0, s * (-0.62 + j * 0.24)); a.box(STEP, l, 0.3, 0.1, 0, 0, s * 0.42); }); }
    U.ground(bed, [[u0, s * 5.98], [u1, s * 5.98], [u1, s * 7.35], [u0, s * 7.35]], 0.06); U.wall([[u0, s * 7.42], [u1, s * 7.42]], 0.2, 0.09, STEP); U.hedge(u0 + 0.1, s * 7.12, u1 - 0.1, s * 7.12, 0.3, 0.3);
    for (let u = u0 + 0.35; u < u1 - 0.2; u += 0.55) U.bloom(u, s * 6.4, 0.24, 0.24, LEAFS.mid, hash(u, s) < 0.5 ? BLOOMS.orange : BLOOMS.yellow);
    for (let u = u0 + 0.9; u < u1 - 0.5; u += 2.1) U.tree(u, s * 6.75, 0.62 + hash(u, s) * 0.1, 'palm');
  }
  for (const [u, v0, v1, w] of [[-2.9, -7.6, -5.2, 1.4], [3, -7.6, -5.2, 1.4], [-1.5, 7.3, 5.2, 1.4], [1.35, 7.3, 5.2, 1.4]]) { // (the ramps: a slope into the dark)
    U.rect(smooth(0x4b4d4f), u, (v0 + v1) / 2, w, Math.abs(v1 - v0), 0.056).rect(smooth(0x141617), u, v1 + Math.sign(v0) * 0.5, w, 1, 0.064);
    for (const s of [-1, 1]) U.wall([[u + s * w / 2, v0], [u + s * w / 2, v1]], 0.24, 0.07, STEP);
    U.hard(u, v1, 0.7, v0 < 0 ? Math.PI : 0, (a) => a.box(STEP, w, 0.09, 0.12, 0, 0.3, 0).box(STEP, 0.08, 0.3, 0.12, -w / 2).box(STEP, 0.08, 0.3, 0.12, w / 2).pane(smooth(0x101213), w, 0.3, 0, 0, 0.055).text(0xe9e5da, 'PARKING', 0.07, 0, 0.31, 0.065));
  }
  // round steps up at the corners, a heart on its stone at each
  const HEARTS = [[0xc4342e, 0xe9c24a, (x, y) => Math.sin(x * 14 + y * 5) > 0.35], [0x2f6ea8, 0xf0ece0, (x, y) => y > 0.1 + Math.sin(x * 9) * 0.06], [0x3f8f6a, 0xe2793a, (x, y) => (Math.floor(x * 7) + Math.floor(y * 7)) % 2 === 0], [0x6d3f86, 0xf2b8c4, (x, y) => Math.hypot(x - 0.12, y - 0.1) % 0.18 < 0.08]];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([s, t], i) => {
    U.hard(s * 9.9, t * 5.9, 1.3, 0, (a) => { for (let j = 0; j < 4; j++) { const r = 1.75 - j * 0.32, P = Array.from({ length: 9 }, (_, q) => { const e = q / 8 * Math.PI / 2; return [s * (-0.7 + Math.cos(e) * r), t * (-0.7 + Math.sin(e) * r)]; }); a.prism(STEP, [[s * -0.7, t * -0.7], ...P], 0, 0.04 * (j + 1), { top: STEP }); } });
    U.place('union_square_heart_' + i, s * 11.1, t * (i > 1 ? 4.4 : 4.6), s * 0.9, [0.62, 0.5, 1.12], (a) => heart(a, ...HEARTS[i]), { uproot: { label: 'HEART', power: 0.8 }, name: 'Hearts in San Francisco', hp: 40, tint: HEARTS[i][0] });
  });
  // the flights to Powell and Stockton Streets, with their rails; hedges either side
  for (const s of [-1, 1]) {
    U.steps(1.6, [[s * 12, 0], [s * 10, 0]]); for (const v of [-0.86, 0, 0.86]) U.railing([[s * 12, v], [s * 10, v]], 0.2, 0x8d9496, { bars: 0, bay: 1 });
    for (const t of [-1, 1]) { U.ground(bed, [[s * 10, t * 1.1], [s * 11.7, t * 1.1], [s * 11.7, t * 3.6], [s * 10, t * 3.6]], 0.06); U.hedge(s * 11.5, t * 1.2, s * 11.5, t * 3.5, 0.28, 0.3); U.wall([[s * 11.75, t * 1.1], [s * 11.75, t * 3.6]], 0.18, 0.08, STEP); for (const v of [1.7, 2.8]) U.tree(s * 10.7, t * v, 0.6, 'palm'); for (let v = 1.4; v < 3.6; v += 0.5) U.bloom(s * 10.2, t * v, 0.22, 0.2, LEAFS.dark, BLOOMS.red); }
  }
  // Fischer's light towers: red granite, a ball of steel with a black band, a lamp on its spire
  const light = k.PR.unionLight ||= k.protoOf((a) => { a.cyl(0x7a4238, 0.055, 0.085, 1.0, 8).cyl(smooth(0x4c5358), 0.07, 0.06, 0.05, 8, 0, 1.0).ball('chrome', 0.17, 0, 1.2, 0, 1, 1, 1, 12).cyl(smooth(0x23272a), 0.18, 0.18, 0.035, 12, 0, 1.18, 0, { open: 1 }).cyl(smooth(0x7d9a8c), 0.012, 0.022, 0.24, 6, 0, 1.36).ball('lit', 0.05, 0, 1.63, 0, 1, 1, 1, 8); });
  for (const [u, v] of [[-7, -4], [7, -4], [-7, 4.2], [7, 4.2]]) U.put(light, u, v);
  // two pavilions of glass with their tables, the stage under its glass roof
  for (const [u, v, w] of [[-6.1, -3, 1.9], [6, -3, 1.9]]) U.place('union_square_cafe', u, v, 0, [w, 1, 0.75], (a) => { a.block(rect(w, 1), [{ k: 'grid', h: 0.62, n: 4, f: 1, pier: 0.08, sp: 0.06, glass: 'glassWarm' }], { c: smooth(0x7d8a86), roof: smooth(0xb9bdba), para: 0.02 }).box(smooth(0xc8ccc8), w + 0.5, 0.045, 1.6, 0, 0.62, 0.12).text(0x33413c, 'CAFE', 0.1, 0, 0.5, 0.53); }, { hp: 60, tint: 0x9db0ae });
  for (const [u, v] of [[-7.3, -1.7], [-6.4, -1.6], [-5.5, -1.75], [-4.7, -2.9], [4.6, -2.8], [5.3, -1.7], [6.2, -1.6], [7.1, -1.75]]) U.put(PR.shade, u, v, hash(u, v) * 3);
  U.place('union_square_stage', 0, -4.35, 0, [3, 1.5, 1], (a) => { a.box(0x8d8f8c, 2.9, 0.14, 1.4, 0, 0, 0).box(0x9d9f9c, 3.1, 0.07, 1.6); for (const x of [-1.2, 0, 1.2]) a.limb('steel', [x, 0.14, -0.5], [x, 0.95, -0.35], 0.022, 0.022, 5).limb('steel', [x, 0.95, -0.45], [x, 0.82, 0.55], 0.018, 0.012, 4); a.face('glassW', [-1.45, 0.85, 0.6], [1.45, 0.85, 0.6], [1.45, 0.98, -0.55], [-1.45, 0.98, -0.55]).face('glassW', [1.45, 0.845, 0.6], [-1.45, 0.845, 0.6], [-1.45, 0.975, -0.55], [1.45, 0.975, -0.55]); }, { hp: 60, soft: false });
  for (let i = 0; i < (lite ? 6 : 16); i++) { const u = -6.4 + (i % 8) * 1.8 + hash(i, 1) * 0.6, v = i < 8 ? 1.1 + hash(i, 2) * 0.9 : 3.2 + hash(i, 3) * 0.7; if (Math.abs(u) > 0.7) U.put(PR.blue, u, v, hash(i, 4) * 6); }
  for (const u of [-8, 8]) for (const v of [-3.4, 3.4]) U.lamp(u, v);
}

// ---- the Civic Center ----
function civicCenter(k) {
  const { PR, flow } = k;
  { // the Pioneer Monument: a drum of granite on steps, bronze round it, four pedestals on its corners, a fence of spears
    const C = k.frame(-201.7, 295.1, R), G = 0xc3b594;
    C.place('pioneer_monument', 0, 0, 0, [1.9, 1.9, 2.75], (a) => {
      a.prism(G, oval(0.95, 0.95, 16), 0, 0.09, { top: G }).prism(G, oval(0.84, 0.84, 16), 0.09, 0.09, { top: G }).cyl(G, 0.68, 0.74, 0.3, 20, 0, 0.18).cyl(G, 0.74, 0.72, 0.06, 20, 0, 0.48).cyl(G, 0.6, 0.66, 0.2, 20, 0, 0.54).cyl(G, 0.62, 0.6, 0.05, 20, 0, 0.74);
      a.cyl(G, 0.44, 0.47, 0.95, 20, 0, 0.79).lathe(G, [[0.44, 0], [0.5, 0.06], [0.5, 0.1], [0.45, 0.13], [0.46, 0.3], [0.58, 0.4], [0.6, 0.46], [0, 0.46]], 20, 0, 1.74, 0).cyl(G, 0.3, 0.36, 0.42, 16, 0, 2.2).cyl(G, 0.38, 0.34, 0.07, 16, 0, 2.62);
      for (let i = 0; i < 4; i++) a.at(0, 0, 0, (i + 0.5) * Math.PI / 2, (b) => { b.box(BRONZE, 0.42, 0.46, 0.06, 0, 1.06, 0.45).box(smooth(0x35322a), 0.36, 0.4, 0.02, 0, 1.09, 0.48); for (let j = 0; j < 5; j++) b.lump(BRONZE, 0.05, 0.16 + hash(i, j) * 0.12, 0.03, -0.14 + j * 0.07, 1.12, 0.49); });
      for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * TAU; a.at(0, 0, 0, t, (b) => b.pane('bronze', 0.16, 0.05, 0, 0.61, 0.645)); }
    }, { name: 'Pioneer Monument', hp: 260, tint: G });
    for (const [i, u, v, w, d, t] of [[0, 1.45, 0, 0.62, 0.42, 'PLENTY'], [1, -1.45, 0, 0.62, 0.42, 'COMMERCE'], [2, 0, 1.18, 0.95, 0.5, 'IN 49'], [3, 0, -1.18, 0.95, 0.5, 'EARLY DAYS']]) C.place('pioneer_pedestal_' + i, u, v, [Math.PI / 2, -Math.PI / 2, 0, Math.PI][i], [w * 1.2, d * 1.2, 0.72], (a) => { a.box(0x8f8878, w * 1.1, 0.3, d * 1.1).box(G, w * 1.02, 0.05, d * 1.02, 0, 0.3).box(G, w, 0.27, d, 0, 0.35).box(G, w * 1.16, 0.08, d * 1.2, 0, 0.62).text(0x3c352a, t, 0.075, 0, 0.44, d / 2 + 0.015); }, { hp: 70, soft: false, tint: G });
    C.railing([[-2.1, -1.55], [2.1, -1.55], [2.1, 1.55], [-2.1, 1.55], [-2.1, -1.55]], 0.36, IRON, { bars: 0.075, bay: 0.7 });
    C.rect(smooth(0xd6d2c8), 0, 0, 4.1, 3, 0.053);
  }
  // United Nations Plaza: granite posts with a lamp on each, the names of the members on them; the fountain's blocks; market tents
  { const U = k.frame(-176, 290.6, R), post = k.PR.unPost ||= k.protoOf((a) => a.box(0xa19d94, 0.13, 0.95, 0.13).box(0xb4b0a6, 0.17, 0.05, 0.17, 0, 0.95).pane(smooth(0x55534d), 0.08, 0.5, 0, 0.3, 0.07).ball('lit', 0.085, 0, 1.08, 0, 1, 1, 1, 8));
    // (from Hyde Street's kerb on: the stalls stood across the street)
    for (let i = 2; i < 9; i++) for (const s of [-1, 1]) U.put(post, -11.5 + i * 2.5, s * 2.05);
    for (let i = 2; i < 8; i++) for (const s of [-1, 1]) U.put(PR.tent, -11 + i * 1.55, s * 3.05, s > 0 ? 0 : Math.PI);
    U.line(smooth(0xcfcac0), [[-8, 0], [11, 0]], 0.2, 0.062); for (let i = 3; i < 12; i++) U.rect(smooth(0xcfcac0), -12 + i * 2, 0, 0.12, 3.6, 0.062);
  }
  { const F = k.frame(-157.1, 283.4, R); // (a sunken pool with great blocks of granite adrift in it, water thrown between them)
    const G = 0xa9a398; let i = 0;
    for (const [u, v, w, h, d, r] of [[-1.9, -0.5, 1.2, 0.34, 0.8, 0.2], [-0.4, 0.7, 1.0, 0.24, 0.9, -0.3], [0.5, -0.9, 1.3, 0.42, 0.7, 0.6], [1.8, 0.3, 0.9, 0.52, 0.8, 0.1], [2.6, -0.9, 0.7, 0.2, 0.7, 0.9], [-2.7, 0.7, 0.7, 0.18, 0.6, 0.4], [0.6, 0.2, 0.5, 0.62, 0.5, 0.3]]) {
      const b = k.placeWet('un_plaza_fountain_' + i, ...F.w(u, v), R + r, [w, d, h], (a) => a.box(G, w, h, d).box(G, w * 0.5, h * 0.3, d * 0.6, w * 0.12, h), { name: 'United Nations Plaza Fountain', hp: 45, soft: true, tint: G }); i++; if (!b) continue;
      const [x, z] = F.w(u, v); for (let j = 0; j < 2; j++) { const t = r + j * 2.6 + i; flow.arc(b, [x, h + 0.05, z], [x + Math.cos(t) * 1.1, 0.09, z + Math.sin(t) * 1.1], 0.35, 0.03); }
    }
    F.railing([[-3.9, -2.5], [3.9, -2.5]], 0.2, 0x59605e, { bars: 0 });
  }
  const statue = (name, id, x, z, ry, w, h, d = w, c = GRANITE, o = {}) => k.place(id, x, z, ry, [w * 1.4, d * 1.4, h], (a) => pedestal(a, c, w, h, d, { plate: true, ...o }), { name, hp: 70, soft: false, tint: c });
  statue('Simon Bolivar Monument', 'bolivar_pedestal', -183.3, 292.4, R + Math.PI / 2, 0.62, 0.8, 1.05, 0x6f6a66); statue('Abraham Lincoln', 'lincoln_pedestal', -247.3, 313, R + Math.PI / 2, 0.55, 0.5, 0.65); statue('Hall McAllister', 'mcallister_pedestal', -262.3, 288.2, R + Math.PI, 0.42, 0.62); statue('Ashurbanipal', 'ashurbanipal_pedestal', -202.3, 290.9, R + Math.PI, 0.5, 0.42, 0.5, 0x9a9488);
  // Rickey's two steel L's that turn in the wind, by the library
  k.place('double_l_gyratory', -211.7, 302.9, R, [0.9, 0.9, 1.75], (a) => a.cyl(0x9a968c, 0.16, 0.18, 0.05, 10).cyl('steel', 0.03, 0.045, 1.2, 8, 0, 0.05), { name: 'Double L Excentric Gyratory', hp: 45, tint: 0xb9c0c4, uproot: { label: 'STEEL MOBILE', power: 0.7 }, own: (q, b) => {
    const p = k.PR.gyratoryArm ||= k.protoOf((a) => a.box('steel', 0.07, 0.95, 0.03, 0.3, -0.35).box('steel', 0.6, 0.07, 0.03, 0.03, -0.35)); const arms = [0, 1].map((i) => { const h = new THREE.Mesh(p, q.material); h.castShadow = h.receiveShadow = true; h.position.set(0, 1.28 + i * 0.03, i ? 0.05 : -0.05); q.add(h); return h; });
    k.animators.push({ update(dt, t) { if (b.destroyed) return; arms[0].rotation.set(Math.sin(t * 0.4) * 0.25, t * 0.5, Math.sin(t * 0.33) * 0.5); arms[1].rotation.set(Math.sin(t * 0.37 + 1) * 0.25, Math.PI - t * 0.42, Math.sin(t * 0.29 + 2) * 0.5); } }); } });
  // the War Memorial Court: gilt and blue iron before and behind it, an octagon of stone with its pool, urns
  { const W = k.frame(-292, 310, R), BLUE = 0x23406e, GOLD = smooth(0xc79a3c);
    for (const s of [-1, 1]) for (const [v0, v1] of [[-3.8, -1.3], [1.3, 3.8]]) { W.railing([[s * 6.1, v0], [s * 6.1, v1]], 0.42, BLUE, { bars: 0.085, bay: 0.6 }); for (const v of [v0, v1]) W.hard(s * 6.1, v, 0.16, 0, (a) => a.box(0xc9c3b4, 0.16, 0.5, 0.16).box(0xc9c3b4, 0.22, 0.05, 0.22, 0, 0.5).lathe(GOLD, [[0.02, 0], [0.07, 0.07], [0.04, 0.13], [0, 0.2]], 8, 0, 0.55, 0)); for (let v = v0 + 0.3; v < v1; v += 0.3) W.hard(s * 6.1, v, 0.1, 0, (a) => a.lathe(GOLD, [[0.018, 0], [0, 0.07]], 4, 0, 0.42, 0)); }
    W.poly(smooth(0xb9b2a2), poly(8, 1.35, Math.PI / 8), 0.056).poly(smooth(0x7d776b), poly(8, 1.12, Math.PI / 8), 0.064).poly(smooth(0xc9c3b4), poly(8, 1.02, Math.PI / 8), 0.072).disc('pool', 0, 0, 0.45, 0.08);
    W.place('passage_of_remembrance', 0, 0, 0.4, [0.5, 0.5, 0.16], (a) => a.box(0x4c4b49, 0.4, 0.1, 0.34).box(0x5a5956, 0.3, 0.06, 0.26, 0.02, 0.1), { name: 'Passage of Remembrance', soft: true, hp: 25 });
    for (const u of [-4.6, 4.6]) for (const v of [-2.6, 2.6]) W.hard(u, v, 0.15, 0, (a) => a.box(0xc9c3b4, 0.18, 0.12, 0.18).lathe(0xc9c3b4, [[0.05, 0], [0.04, 0.05], [0.13, 0.14], [0.15, 0.2]], 9, 0, 0.12, 0)).bush(u, v, 0.14, 0.42, LEAFS.clip);
  }
  // (the plaza's middle: granite lines along the walk, the garage's and the cafe's kiosks)
  { const C = k.frame(-231, 300, R), kiosk = (id, u, v) => C.place(id, u, v, 0, [1.3, 0.8, 0.6], (a) => a.block(rect(1.3, 0.8), [{ k: 'grid', h: 0.5, n: 3, f: 1, pier: 0.12, sp: 0.1, glass: 'glass' }], { c: smooth(0x6d7a78), roof: smooth(0x8f9694), para: 0.02 }).box(smooth(0x7e8b88), 1.55, 0.04, 1.05, 0, 0.5), { hp: 50, tint: 0x9db0ae });
    kiosk('civic_kiosk_n', 13.2, -7.2); kiosk('civic_kiosk_s', 13.2, 7.4);
    for (const v of [-1.55, 1.55]) C.line(smooth(0xc9c4b6), [[-13.6, v], [13.6, v]], 0.12, 0.056); }
}

// ---- Washington Square ----
function washingtonSquare(k) {
  const W = k.frame(-97.1, -173.6, R), G = 0xa8a59c;
  // Cogswell's temperance fountain: a square shaft with taps that never ran whisky. (Franklin stands on it: wanted)
  W.place('franklin_pedestal', 0, 0, 0, [0.8, 0.8, 0.95], (a) => { a.box(G, 0.8, 0.06, 0.8).box(G, 0.62, 0.05, 0.62, 0, 0.06); a.prism(G, rect(0.5, 0.5), 0.11, 0.2, { up: rect(0.44, 0.44), top: G }).prism(G, rect(0.42, 0.42), 0.31, 0.42, { up: rect(0.34, 0.34), top: G }).box(G, 0.44, 0.05, 0.44, 0, 0.73).box(G, 0.5, 0.05, 0.5, 0, 0.78).box(G, 0.34, 0.1, 0.34, 0, 0.83); for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * Math.PI / 2, (b) => { b.box(G, 0.2, 0.05, 0.12, 0, 0.2, 0.28).ball('bronze', 0.025, 0, 0.32, 0.225).pane(smooth(0x6f6c64), 0.22, 0.14, 0, 0.45, 0.2); }); }, { name: 'Benjamin Franklin', hp: 70, soft: false, tint: G });
  W.disc(smooth(0xb7b2a6), 0, 0, 1.0, 0.053); for (let i = 0; i < 10; i++) W.bloom(Math.cos(i / 10 * TAU) * 1.3, Math.sin(i / 10 * TAU) * 1.3, 0.2, 0.2, LEAFS.mid, i % 2 ? BLOOMS.red : BLOOMS.white);
  // the volunteer firemen's, by Columbus Avenue: a fluted drum
  k.place('firemen_pedestal', -108.9, -174, R - Math.PI / 2, [0.9, 0.9, 0.85], (a) => { a.cyl(0x9c5a44, 0.52, 0.55, 0.05, 18).cyl(0xc9c3b2, 0.4, 0.45, 0.1, 18, 0, 0.05).lathe(0xc9c3b2, [[0.36, 0], [0.34, 0.6]], 18, 0, 0.15, 0, { flat: true }).cyl(0xc9c3b2, 0.37, 0.35, 0.05, 18, 0, 0.75).cyl(0xb9b3a2, 0.3, 0.3, 0.05, 12, 0, 0.8); for (let i = 0; i < 4; i++) a.pane(smooth(0x6d685c), 0.3 - i % 2 * 0.06, 0.028, 0, 0.36 + i * 0.075, 0.37); }, { name: 'Volunteer Firemen Memorial', hp: 70, soft: false, tint: 0xc9c3b2 });
}

// ---- Nob Hill: Huntington Park and the cathedral's forecourt ----
function nobHill(k) {
  const H = k.frame(-135.2, 18.35, R), { flow } = k, T = 0xb7a88c;
  // the Fountain of the Tortoises, after the one in Rome: a square basin with round sides, shells, a bowl (its four youths: wanted)
  const b = H.place('tortoise_fountain', 0, 0, 0, [1.15, 1.15, 0.95], (a) => {
    const Q = Array.from({ length: 24 }, (_, i) => { const t = -i / 24 * TAU, r = 0.5 + 0.055 * Math.cos(4 * t); return [Math.cos(t) * r, Math.sin(t) * r]; }), S = (f) => Q.map(([x, z]) => [x * f, z * f]);
    a.prism(T, S(1.16), 0, 0.05, { top: T }).prism(T, Q, 0.05, 0.17).lid('pool', S(0.88), 0.17); a.band(T, S(0.92), 0.19, 0.035, 0.05, { in: 0.03 }).prism(T, S(0.88), 0.17, 0.02);
    a.box(T, 0.26, 0.24, 0.26, 0, 0.05).lathe(T, [[0.13, 0], [0.09, 0.07], [0.07, 0.2], [0.1, 0.27]], 10, 0, 0.29, 0).lathe(T, [[0.06, 0], [0.2, 0.05], [0.29, 0.12], [0.3, 0.15], [0.26, 0.14], [0, 0.11]], 16, 0, 0.56, 0).disc('pool', 0.265, 14, 0, 0.69, 0);
    for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * Math.PI / 2, (d) => { d.ball(T, 0.12, 0, 0.22, 0.27, 1.2, 0.4, 0.9, 8); d.at(0, 0, 0, Math.PI / 4, (e) => e.ball(BRONZE, 0.045, 0, 0.73, 0.27, 1, 0.5, 1.3, 6).limb(BRONZE, [0, 0.735, 0.31], [0, 0.75, 0.35], 0.014, 0.012, 4)); });
  }, { name: 'Fountain of the Tortoises', hp: 70, soft: false, tint: T });
  if (b) { const [x, z] = H.w(0, 0); flow.jet(b, x, 0.68, z, 0.24, 0.02); for (let i = 0; i < 4; i++) { const t = R + i * Math.PI / 2; flow.arc(b, [x + Math.cos(t) * 0.28, 0.7, z + Math.sin(t) * 0.28], [x + Math.cos(t) * 0.42, 0.2, z + Math.sin(t) * 0.42], 0.02, 0.012); } }
  // Dancing Sprites: a low round basin (its ring of children: wanted); the post clock
  const d = H.place('dancing_sprites', 2.9, 3.5, 0, [0.7, 0.7, 0.35], (a) => a.lathe(0xa9a398, [[0.36, 0], [0.36, 0.12], [0.31, 0.12], [0.31, 0.08]], 16).disc('pool', 0.31, 16, 0, 0.085, 0).lathe(0x8a8478, [[0.12, 0], [0.09, 0.1], [0.12, 0.2], [0, 0.22]], 9, 0, 0.08, 0), { name: 'Dancing Sprites', hp: 30, soft: true });
  if (d) { const [x, z] = H.w(2.9, 3.5); for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; flow.arc(d, [x + Math.cos(t) * 0.29, 0.1, z + Math.sin(t) * 0.29], [x + Math.cos(t) * 0.08, 0.12, z + Math.sin(t) * 0.08], 0.12, 0.01, 5); } }
  H.put(k.PR.postClock ||= k.protoOf((a) => { const c = smooth(0x1f3a30); a.lathe(c, [[0.08, 0], [0.05, 0.08], [0.028, 0.16], [0.024, 0.95]], 8); for (const s of [0, 1]) a.at(0, 0, 0, s * Math.PI, (e) => e.clock(0.12, 0, 1.08, 0.045)); a.add(c, new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14).rotateX(Math.PI / 2), 0, 1.08, 0).lathe(c, [[0.03, 0], [0, 0.09]], 6, 0, 1.22, 0); }), 0.5, -1.9);
  // Grace Cathedral's labyrinth, laid in the terrace: eleven rings, the paths in a cross
  const G = k.frame(-146.8, 19.4, R), DK = smooth(0x5b5f63); G.disc(smooth(0xc9c4b6), 0, 0, 1.34, 0.053, 36);
  for (let i = 0; i <= 11; i++) { const r = 0.22 + i * 0.098; G.ring(DK, 0, 0, r, 0.018, 0.061, k.lite ? 18 : 40, 0.05 + (i % 3) * 0.1, TAU - 0.05 - (i % 4) * 0.08); }
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + 0.03; G.line(DK, [[Math.cos(t) * 0.24, Math.sin(t) * 0.24], [Math.cos(t) * 1.28, Math.sin(t) * 1.28]], 0.02, 0.069); }
}

// ---- Chinatown: Portsmouth Square and St Mary's ----
function chinatown(k) {
  const P = k.frame(-15.2, -40, R), { PR, P: { bed } } = k, BR = 0x9a5a48, TILE = smooth(0x2f6b4e), RED = smooth(0xa8322a), CONC = 0xb7b1a4;
  // (as the square was until 2026: two terraces of brick over a garage, without the bridge that has gone)
  P.ground(k.P.brick, [[-4.9, -9.2], [4.7, -9.2], [4.7, 2.4], [5.2, 3.4], [5.2, 6.9], [-4.9, 6.9]], 0.05);
  for (let v = -8; v < 6.5; v += 1.6) P.rect(smooth(0xb7ab98), -0.1, v, 9.4, 0.09, 0.06); for (const u of [-3.2, 0, 3.2]) P.rect(smooth(0xb7ab98), u, -1.2, 0.09, 16, 0.068);
  P.wall([[4.7, -8.6], [4.75, -3.8], [4.65, 1.1], [4.65, 2.6], [5.2, 3.5], [5.2, 6.8]], 0.26, 0.09, CONC, CONC); P.wall([[-0.95, -5.5], [-0.95, -8.4], [0.6, -8.45]], 0.2, 0.09, CONC, CONC); P.wall([[1.5, -1.8], [-0.95, -1.87], [-1, -4]], 0.2, 0.09, CONC, CONC); P.wall([[-0.2, 6.45], [1.5, 6.42], [1.58, 2.8], [1.53, 0.55]], 0.2, 0.09, CONC, CONC);
  P.steps(1.2, [[4.3, -8.3], [5, -9.4]]); P.steps(0.9, [[3.3, 0], [4.6, 0]]); P.railing([[4.8, -8.6], [4.8, -3.8]], 0.22, 0x33403c, { bars: 0 });
  // two pavilions with roofs of green tile, tables for chess all round
  const pavilion = (id, u, v, w, d) => P.place(id, u, v, 0, [w, d, 1.05], (a) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.cyl(RED, 0.045, 0.05, 0.62, 8, x * (w / 2 - 0.15), 0, z * (d / 2 - 0.15)); a.box(RED, w - 0.2, 0.06, 0.05, 0, 0.56, d / 2 - 0.15).box(RED, w - 0.2, 0.06, 0.05, 0, 0.56, 0.15 - d / 2).box(RED, 0.05, 0.06, d - 0.2, w / 2 - 0.15, 0.56, 0).box(RED, 0.05, 0.06, d - 0.2, 0.15 - w / 2, 0.56, 0).box(smooth(0xc9a03c), w - 0.24, 0.02, d - 0.24, 0, 0.61);
    a.prism(TILE, rect(w + 0.3, d + 0.3), 0.64, 0.16, { up: rect(w * 0.62, d * 0.5) }).prism(TILE, rect(w * 0.62, d * 0.5), 0.8, 0.17, { up: rect(w * 0.42, 0.06), top: TILE }).box(smooth(0x245a40), w * 0.46, 0.05, 0.07, 0, 0.96); for (const s of [-1, 1]) for (const t of [-1, 1]) a.limb(TILE, [s * w * 0.31, 0.8, t * d * 0.25], [s * (w / 2 + 0.2), 0.72, t * (d / 2 + 0.2)], 0.02, 0.03, 4); a.face(smooth(0x8a5f3a), [-w / 2, 0.638, -d / 2], [w / 2, 0.638, -d / 2], [w / 2, 0.638, d / 2], [-w / 2, 0.638, d / 2]);
  }, { hp: 70, soft: false, tint: 0x5f8f72 });
  pavilion('portsmouth_pavilion_n', 1.9, -6.4, 1.8, 1.4); pavilion('portsmouth_pavilion_s', -3.2, 3.6, 1.5, 1.5);
  for (const [u, v] of [[-0.2, -0.6], [0.9, -0.7], [2.3, -0.9], [3.4, -1.3], [3.6, -3], [2.5, -3.2], [1.2, -2.8], [0.2, -3.4], [2.9, 1.2], [3.7, 2.2], [2.7, 3.2], [3.7, 4.4], [2.8, 5.4], [1.6, -6.3], [2.3, -6.6], [-3.2, 3.5]]) P.put(PR.chess, u, v, hash(u, v));
  // Stevenson's stone, a bronze galleon under sail on it, poplars by it; planters; the plinth of the Goddess of Democracy
  P.place('stevenson_monument', -4.0, -5.4, Math.PI / 2, [0.6, 0.45, 0.95], (a) => { pedestal(a, 0xb1aba0, 0.4, 0.62, 0.3, { plate: true }); const s = smooth(0x8a6a34); a.at(0, 0.62, 0, 0, (b) => { b.lathe(s, [[0, 0], [0.05, 0.03], [0.07, 0.08]], 8, 0, 0, 0, { sx: 2.4 }).box(s, 0.08, 0.05, 0.1, -0.15, 0.07).box(s, 0.05, 0.03, 0.08, 0.15, 0.07); for (const [x, h] of [[-0.1, 0.25], [0.01, 0.32], [0.11, 0.24]]) { b.box(s, 0.008, h, 0.008, x, 0.07); for (const q of [0.35, 0.68]) b.ball(s, 0.05, x + 0.015, 0.07 + h * q, 0, 0.5, 0.75, 1.25, 6); } }); }, { name: 'Robert Louis Stevenson Monument', hp: 45, soft: true, tint: 0xb1aba0 });
  for (const [u, v] of [[-4.5, -6.4], [-4.5, -4.4]]) P.tree(u, v, 0.6, 'poplar');
  P.place('goddess_pedestal', -0.6, 2.35, 0.3, [0.5, 0.5, 0.32], (a) => pedestal(a, 0x8d8a83, 0.36, 0.32, 0.36, { plate: true }), { name: 'Goddess of Democracy', hp: 30, soft: true });
  for (const [u, v, w, d] of [[-2.6, -7, 1.7, 1.1], [-2.6, -1.6, 1.6, 1.3], [-2.9, 0.9, 1.4, 1], [3.3, -7.4, 1.1, 0.9], [-1.6, 5.6, 1.3, 1], [3.9, 6.1, 1.1, 0.8]]) { // (a planter of brick, a tree in it)
    P.ground(bed, [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]], 0.075); P.wall([[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2], [u - w / 2, v - d / 2]], 0.14, 0.07, BR, CONC); P.tree(u, v, 0.55 + hash(u, v) * 0.12, 'plane');
    for (let i = 0; i < 5; i++) P.bush(u + (hash(i, u) - 0.5) * w * 0.8, v + (hash(v, i) - 0.5) * d * 0.7, 0.2, 0.24, i % 2 ? LEAFS.dark : LEAFS.light); }
  const play = [[-0.1, 1], [1.45, 0.9], [1.5, 6.2], [-0.15, 6.3]]; k.playground(k, [P.W(play)]); P.poly(smooth(0x3f7f78), play, 0.062);
  for (const [u, v, r] of [[-4.4, -2.8, 1], [-4.4, -0.4, 1], [-4.4, 2, 1], [4.3, -5.5, -1], [4.3, -6.9, -1], [0.3, -5.2, 0], [-1.8, 3.2, 2]]) P.bench(u, v, r * Math.PI / 2); for (const [u, v] of [[-4, -3.6], [-1.2, 0.4], [3.9, -2.2], [2.2, 2.2], [-3.8, 5.8], [1, -7.6]]) P.lamp(u, v);
  // St Mary's Square: the plinths of Sun Yat-sen and of the Column of Strength
  k.place('sun_yat_sen_pedestal', -17.4, 21.8, R + Math.PI / 2, [0.62, 0.62, 0.5], (a) => pedestal(a, 0x8a4a42, 0.42, 0.5, 0.42, { plate: true }), { name: 'Sun Yat-sen', hp: 45, soft: true, tint: 0x8a4a42 });
  k.place('column_of_strength_base', 0.2, 26.3, R, [0.8, 0.8, 0.4], (a) => a.cyl(0x4a4c4e, 0.4, 0.42, 0.05, 16).cyl(0x9a958a, 0.24, 0.26, 0.32, 14, 0, 0.05).cyl(0xa8a397, 0.28, 0.28, 0.03, 14, 0, 0.37).pane('bronze', 0.2, 0.1, 0, 0.18, 0.265), { name: 'Column of Strength', hp: 35, soft: true });
}

// ---- Market Street's monuments ----
const pedestalAt = (a, c, w, h, y) => a.at(0, y, 0, 0, (b) => pedestal(b, c, w, h, w, { steps: 0 }));
function market(k) {
  const { flow } = k, C = smooth(0x9a6a34), D = smooth(0x7d5228);
  { // Lotta's Fountain, 1875: cast iron painted golden brown, lions' heads, a fluted shaft
    const [x, z] = [24.9, 116.2], b = k.place('lottas_fountain', x, z, -0.785, [0.75, 0.75, 1.65], (a) => {
      a.prism(0x9a968a, oval(0.4, 0.4, 8, 0, 0, TAU / 16), 0, 0.05, { top: 0x9a968a }).box(C, 0.42, 0.07, 0.42, 0, 0.05).prism(C, rect(0.36, 0.36), 0.12, 0.2, { up: rect(0.31, 0.31), top: C }).box(C, 0.4, 0.035, 0.4, 0, 0.32).box(C, 0.3, 0.16, 0.3, 0, 0.355).box(D, 0.42, 0.03, 0.42, 0, 0.515).box(C, 0.34, 0.04, 0.34, 0, 0.545);
      for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * Math.PI / 2, (d) => { d.add(C, new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14, 1, false).rotateX(Math.PI / 2), 0, 0.44, 0.17).add(smooth(0x35322a), new THREE.CylinderGeometry(0.066, 0.066, 0.02, 12).rotateX(Math.PI / 2), 0, 0.44, 0.19).ball(D, 0.05, 0, 0.3, 0.2, 1, 1.1, 0.8, 7).ball(D, 0.032, 0, 0.2, 0.19, 1, 1.2, 0.7, 6); d.lathe(D, [[0.03, 0], [0.09, 0.04], [0.1, 0.055]], 8, 0, 0.09, 0.25, { a0: -Math.PI / 2, a1: Math.PI / 2 }); });
      a.lathe(D, [[0.13, 0], [0.1, 0.04], [0.085, 0.07]], 12, 0, 0.585, 0).lathe(C, [[0.075, 0], [0.066, 0.55]], 12, 0, 0.655, 0, { flat: true }).lathe(D, [[0.066, 0], [0.1, 0.05], [0.11, 0.08], [0.06, 0.1]], 12, 0, 1.2, 0).lathe('lit', [[0.05, 0], [0.085, 0.13]], 8, 0, 1.3, 0).lathe(C, [[0.11, 0], [0.06, 0.06], [0.03, 0.09], [0.04, 0.12], [0, 0.18]], 8, 0, 1.43, 0);
    }, { name: "Lotta's Fountain", hp: 60, soft: false, tint: 0x9a6a34 });
    if (b) for (let i = 0; i < 4; i++) { const t = 0.785 + i * Math.PI / 2; flow.arc(b, [x + Math.cos(t) * 0.23, 0.2, z + Math.sin(t) * 0.23], [x + Math.cos(t) * 0.29, 0.13, z + Math.sin(t) * 0.29], 0.01, 0.008, 4); }
  }
  // The Mechanics' granite with the punching press on it (its five men: wanted); Admission Day's shaft
  k.place('mechanics_monument', 93.6, 37.2, -0.785, [1.5, 0.95, 1.15], (a) => { a.box(0x8f897d, 1.5, 0.08, 0.95).box(0x9c968a, 1.3, 0.1, 0.78, 0, 0.08).box(0x9c968a, 1.12, 0.34, 0.6, 0, 0.18).box(0x9c968a, 1.2, 0.05, 0.68, 0, 0.52); const s = smooth(0x3f3a30); a.box(s, 0.5, 0.05, 0.44, 0.2, 0.57).box(s, 0.13, 0.44, 0.34, 0.3, 0.6).add(s, new THREE.TorusGeometry(0.15, 0.06, 6, 12, Math.PI * 1.2), 0.17, 0.84, 0, 0, 0, 1.6).box(s, 0.12, 0.2, 0.16, 0.02, 0.62).limb(s, [0.12, 0.98, 0], [-0.5, 1.1, 0], 0.022, 0.018, 5).add(s, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14).rotateX(Math.PI / 2), 0.3, 0.86, 0.2).add(s, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14).rotateX(Math.PI / 2), 0.3, 0.86, -0.2); a.pane('bronze', 0.4, 0.16, 0, 0.26, 0.312); }, { name: 'Mechanics Monument', hp: 90, soft: false, tint: 0x9c968a });
  { const M = k.frame(93.6, 37.2, -0.785); M.disc(smooth(0x9c5a48), 0, 0, 1.78, 0.053).ring(smooth(0xc9c4b6), 0, 0, 1.46, 0.12, 0.061); for (let i = 0; i < 8; i++) { const u = Math.cos(i / 8 * TAU + 0.4) * 1.68, v = Math.sin(i / 8 * TAU + 0.4) * 1.68; if (M.w(u, v)[1] < 37.9) M.put(k.PR.bollard, u, v); } } // (none in Bush Street or in Market)
  k.place('admission_day_monument', 47.1, 84.8, -0.785, [0.95, 0.95, 1.75], (a) => { const G = 0xb8b2a4; a.box(G, 0.95, 0.06, 0.95).box(G, 0.78, 0.06, 0.78, 0, 0.06); pedestalAt(a, G, 0.5, 0.52, 0.12); a.box(G, 0.34, 0.12, 0.34, 0, 0.64).lathe(G, [[0.15, 0], [0.12, 0.04], [0.11, 0.7]], 12, 0, 0.76, 0, { flat: true }).lathe(G, [[0.11, 0], [0.17, 0.1], [0.19, 0.12]], 12, 0, 1.46, 0).box(G, 0.36, 0.04, 0.36, 0, 1.58).box(G, 0.2, 0.08, 0.2, 0, 1.62); for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * Math.PI / 2, (d) => d.pane('bronze', 0.26, 0.16, 0, 0.3, 0.27)); }, { name: 'Admission Day Monument', hp: 90, soft: false });
}
