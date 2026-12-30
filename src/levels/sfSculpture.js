// San Francisco's sculpture in the open: what a kaiju can pull up and throw. Each piece is a mesh of its own on a building's footing
// (place with uproot); they share the one material. Where they stand is the survey's, how high and of what is from photographs.
// Where a work is the figure of a person there is only its plinth.
import * as THREE from 'three';
import { smooth, rect, oval } from './sfPaint.js';
import { hash } from './grantPark.js';
import { pedestal, tinted } from './sfParks.js';

const TAU = Math.PI * 2, STEEL = 'steel', BLACK = smooth(0x1a1c1e), RED = smooth(0xb5301f), RUST = smooth(0x7a4630), BRONZE = smooth(0x53492f);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** The edges of a buckyball of radius r about (x, y, z), as rods. */
function bucky(a, c, r, y, t, n) {
  const p = (1 + Math.sqrt(5)) / 2, P = [];
  for (const [u, v, w] of [[0, 1, 3 * p], [1, 2 + p, 2 * p], [p, 2, 2 * p + 1]]) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) for (const q of [[u * i, v * j, w * k], [w * k, u * i, v * j], [v * j, w * k, u * i]]) if (!P.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]) < 0.01)) P.push(q);
  const s = r / Math.hypot(...P[0]); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]) < 2.01) a.limb(c, [P[i][0] * s, y + P[i][1] * s, P[i][2] * s], [P[j][0] * s, y + P[j][1] * s, P[j][2] * s], t, t, n);
}
/** An I-beam from a to b, w deep. */
function beam(a, c, p, q, w) {
  const A = V(...p), B = V(...q), d = B.clone().sub(A), l = d.length(), g = new THREE.BoxGeometry(l, w, w * 0.16), f = new THREE.BoxGeometry(l, w * 0.16, w * 0.8), e = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize()), m = A.add(B).multiplyScalar(0.5);
  for (const [G, o] of [[g, 0], [f, w / 2], [f.clone(), -w / 2]]) { G.translate(0, o, 0); G.applyQuaternion(e); G.translate(m.x, m.y, m.z); a.add(c, G); }
}
/** Rounded stone or bronze: a ball pulled about, its poles flattened. */
const lump = (a, c, x, y, z, rx, ry, rz, turn = 0, tilt = 0, n = 14) => a.add(c, new THREE.SphereGeometry(1, n, n >> 1).scale(rx, ry, rz), x, y, z, turn, 0, tilt);

/** A guardian lion on its haunches: curls all over its head, a wide mouth, a paw on a ball or a cub (s). */
function stoneLion(a, s) {
  const c = smooth(0xb0ada0), d = smooth(0x94917f); a.box(0x9a978a, 0.42, 0.14, 0.52).box(0xa9a698, 0.36, 0.05, 0.46, 0, 0.14); a.at(0, 0.19, 0, 0, (b) => {
    lump(b, c, 0, 0.12, -0.1, 0.13, 0.12, 0.13, 0, 0, 10); lump(b, c, 0, 0.17, 0.0, 0.115, 0.15, 0.11, 0, 0, 10); lump(b, c, 0, 0.32, 0.07, 0.1, 0.09, 0.1, 0, 0, 10); lump(b, c, 0, 0.29, 0.15, 0.065, 0.045, 0.05, 0, 0, 8); lump(b, d, 0, 0.262, 0.165, 0.05, 0.016, 0.035, 0, 0, 8);
    for (let i = 0; i < 16; i++) { const t = i * 2.39996, h = 1 - i / 15 * 1.3, r = Math.sqrt(Math.max(0, 1 - h * h)), z = 0.05 + Math.sin(t) * r * 0.1; if (z < 0.1 || h > 0.5) b.ball(d, 0.032, Math.cos(t) * r * 0.105, 0.33 + h * 0.085, z, 1, 1, 1, 6); }
    for (const e of [-1, 1]) { b.limb(c, [e * 0.075, 0.2, 0.06], [e * 0.08, e === s ? 0.09 : 0.02, 0.17], 0.042, 0.032, 6).ball(c, 0.042, e * 0.08, e === s ? 0.1 : 0.03, 0.19, 1, 0.7, 1.2, 6).ball(c, 0.06, e * 0.11, 0.05, -0.02, 0.8, 0.8, 1.5, 6).ball(d, 0.012, e * 0.035, 0.345, 0.16, 1, 1, 1, 4).ball(c, 0.022, e * 0.09, 0.39, 0.06, 1, 1.3, 0.6, 5); }
    b.ball(d, 0.055, s * 0.08, 0.05, 0.19, 1, s > 0 ? 0.8 : 1, s > 0 ? 1.4 : 1, 8).limb(c, [0, 0.12, -0.2], [0, 0.3, -0.21], 0.035, 0.05, 6);
  });
}

export function sculpture(k) {
  const { place, placeWet, flow, buildings, lite } = k, N = lite ? 3 : 5, big = (id, x, z, ry, size, draw, label, power, name, o = {}) => place(id, x, z, ry, size, draw, { uproot: { label, power }, name, hp: 70, ...o });

  // ---- the Embarcadero ----
  // Cupid's Span (a landmark of the map): the bow and arrow can be pulled out of the ground
  { const b = buildings.find((q) => q.landmarkId === 'cupids_span'); if (b) b.uproot = { label: 'BOW AND ARROW', power: 1.3 }; }
  // Sea Change, Mark di Suvero 1995: red steel, 21 m, legs crossed under a head that turns in the wind
  big('sea_change', 289.6, 267.6, 0.4, [2.4, 2.4, 4.2], (a) => {
    for (const [p, q, w] of [[[-1.1, 0, 0.7], [0.35, 3.1, -0.1], 0.17], [[1.15, 0, 0.6], [-0.3, 3.1, 0.05], 0.17], [[0.1, 0, -1.2], [0.05, 3.15, 0.05], 0.17], [[-0.65, 1.15, 0.42], [0.72, 1.05, 0.38], 0.1]]) beam(a, RED, p, q, w);
    a.cyl(RED, 0.09, 0.11, 0.5, 10, 0.03, 3.0, 0).add(RED, new THREE.TorusGeometry(0.42, 0.055, 6, 18, Math.PI * 1.5), 0.05, 3.8, 0, 0.6, 0.2, 0.5).add(RED, new THREE.TorusGeometry(0.3, 0.05, 6, 16, Math.PI * 1.4), 0.12, 3.72, 0.05, 2.1, 0.3, 2.4); beam(a, RED, [-0.65, 3.6, 0.1], [0.7, 4.1, -0.1], 0.09);
  }, 'SEA CHANGE', 1.4, 'Sea Change', { hp: 110, tint: 0xb5301f });
  // Bow: a ship's stem of steel standing out of the grass
  big('rincon_bow', 284.2, 67.9, 0.8, [0.8, 1.6, 1.7], (a) => { const c = smooth(0x5a6468); a.face(c, [0, 0, 0.75], [0, 1.6, 0.95], [-0.34, 1.35, -0.6], [-0.26, 0, -0.6]).face(c, [0.26, 0, -0.6], [0.34, 1.35, -0.6], [0, 1.6, 0.95], [0, 0, 0.75]).face(smooth(0x3f474a), [-0.26, 0, -0.6], [-0.34, 1.35, -0.6], [0.34, 1.35, -0.6], [0.26, 0, -0.6]).face(c, [-0.34, 1.35, -0.6], [0, 1.6, 0.95], [0.34, 1.35, -0.6]).face(smooth(0x8a3a2c), [0.004, 0.0, 0.77], [0.004, 0.45, 0.81], [-0.3, 0.42, -0.6], [-0.28, 0, -0.6]).face(smooth(0x8a3a2c), [0.28, 0, -0.6], [0.3, 0.42, -0.6], [-0.004, 0.45, 0.81], [-0.004, 0, 0.77]); }, 'SHIP\'S BOW', 0.9, 'Bow', { hp: 50 });
  // Aurora, Ruth Asawa 1986: a sheet of steel folded as paper is into a wheel, water running down it
  { const b = big('aurora', 228.7, 10.7, -0.785, [1.7, 0.6, 1.75], (a) => {
      a.cyl(0xa9a398, 0.85, 0.9, 0.1, 24).disc('pool', 0.78, 24, 0, 0.105, 0); const n = 16, c = 0.95; for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 0.5) / n * TAU, w = (i + 1) / n * TAU, P = (e, r, z) => [Math.cos(e) * r, c + Math.sin(e) * r, z]; for (const s of [1, -1]) { const F = (...q) => a.face(STEEL, ...(s > 0 ? q : q.reverse())); F(P(t, 0.3, 0), P(t, 0.72, 0.02 * s), P(u, 0.6, 0.13 * s), P(u, 0.36, 0.09 * s)); F(P(u, 0.36, 0.09 * s), P(u, 0.6, 0.13 * s), P(w, 0.72, 0.02 * s), P(w, 0.3, 0)); } }
    }, 'STEEL WHEEL', 0.8, 'Aurora', { hp: 50, tint: 0xb9c0c4 });
    if (b) for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * TAU; flow.jet(b, 228.7 + Math.cos(t) * 0.55, 0.1, 10.7 + Math.sin(t) * 0.55, 0.3, 0.02); } }
  // Dubuffet's Chiffonniere is the figure of a person: its base stands
  place('chiffonniere_base', 163.9, -38.7, -0.785, [0.9, 0.9, 0.14], (a) => a.cyl(0x8d8a83, 0.42, 0.45, 0.12, 20), { name: 'La Chiffonniere', hp: 25, soft: true });
  // Buckyball, Leo Villareal: two balls of tubes one in the other, lit
  big('buckyball', 100.9, -183.1, 0.6, [1.1, 1.1, 1.8], (a) => { a.cyl(smooth(0x8f9496), 0.42, 0.45, 0.08, 16).cyl(STEEL, 0.035, 0.05, 0.65, 8, 0, 0.08); bucky(a, 'lit', 0.52, 1.24, 0.013, lite ? 3 : 4); if (!lite) bucky(a, STEEL, 0.3, 1.24, 0.011, 3); }, 'BUCKYBALL', 0.7, 'Buckyball', { hp: 45, tint: 0xd8dcdc });
  // Down to the Seas in Ships: masts and a hull's ribs of steel by Pier 27
  big('down_to_the_seas', 46.9, -250.1, 1.0, [1.4, 0.7, 1.5], (a) => { a.box(0x8d8a83, 1.4, 0.08, 0.7); for (let i = 0; i < 7; i++) { const x = -0.6 + i * 0.2, h = 0.35 + 0.35 * Math.sin((i + 1) / 8 * Math.PI); for (const s of [-1, 1]) a.limb(RUST, [x, 0.08, 0], [x, 0.08 + h * 0.4, s * 0.22], 0.018, 0.016, 4).limb(RUST, [x, 0.08 + h * 0.4, s * 0.22], [x, 0.08 + h, s * 0.27], 0.016, 0.012, 4); } for (const [x, h] of [[-0.35, 1.2], [0.1, 1.45], [0.5, 1.1]]) a.limb(STEEL, [x, 0.08, 0], [x - 0.05, h, 0], 0.022, 0.012, 5).limb(STEEL, [x - 0.03, h * 0.72, -0.24], [x - 0.03, h * 0.72, 0.24], 0.01, 0.01, 4); }, 'STEEL SHIP', 0.8, 'Down to the Seas in Ships', { hp: 45, tint: 0x7a4630 });
  // Skygate, Roger Barr 1985: two legs of polished steel that bend over and all but meet, 8 m
  big('skygate', -63.9, -333.5, 0.16, [1.9, 0.6, 1.75], (a) => { a.box(0x9a958a, 1.9, 0.06, 0.6); for (const s of [-1, 1]) { const P = [[s * 0.7, 0.06], [s * 0.78, 0.7], [s * 0.6, 1.3], [s * 0.18, 1.7 - (s > 0 ? 0.12 : 0)]]; for (let i = 0; i + 1 < P.length; i++) { const w = 0.15 - i * 0.03; const [x0, y0] = P[i], [x1, y1] = P[i + 1], q = [[x0 - w, y0], [x0 + w, y0], [x1 + w * 0.8, y1], [x1 - w * 0.8, y1]]; a.face('chrome', ...q.map(([x, y]) => [x, y, w])).face('chrome', ...q.map(([x, y]) => [x, y, -w]).reverse()).face('chrome', [q[1][0], q[1][1], w], [q[1][0], q[1][1], -w], [q[2][0], q[2][1], -w], [q[2][0], q[2][1], w]).face('chrome', [q[0][0], q[0][1], -w], [q[0][0], q[0][1], w], [q[3][0], q[3][1], w], [q[3][0], q[3][1], -w]); } } }, 'SKYGATE', 1, 'Skygate', { hp: 60, tint: 0xc4c8c8 });

  // ---- the Financial District ----
  // Transcendence, Masayuki Nagare 1969, the "Banker's Heart": two hundred tons of black granite
  big('bankers_heart', 9.2, 12.4, 0.155, [2.3, 1.1, 0.95], (a) => { a.box(smooth(0x4a2f2c), 2.5, 0.05, 1.4); lump(a, BLACK, -0.46, 0.46, 0, 0.72, 0.46, 0.5, 0, 0.16, 20); lump(a, BLACK, 0.5, 0.44, 0.02, 0.66, 0.42, 0.46, 0.15, -0.2, 20); }, "BANKER'S HEART", 1.5, "Transcendence, the Banker's Heart", { hp: 120, tint: 0x2a2c2e });
  // the Dandelion on Maritime Plaza, over the garage: a ball of thin pipes, each with its own spray
  { const y = 1.24, b = place('dandelion_fountain', 98.5, -59.7, 0, [2.1, 2.1, 1.5], (a) => { a.lathe(0x9a958a, [[1.08, 0], [1.08, 0.12], [0.98, 0.12], [0.98, 0.05]], 28).disc('pool', 0.98, 28, 0, 0.06, 0).cyl(STEEL, 0.03, 0.045, 0.75, 8, 0, 0.05).ball(STEEL, 0.07, 0, 0.8, 0, 1, 1, 1, 8); const n = lite ? 26 : 60; for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - h * h), t = i * 2.39996, d = [Math.cos(t) * r * 0.5, 0.8 + h * 0.5, Math.sin(t) * r * 0.5]; a.limb(STEEL, [0, 0.8, 0], d, 0.006, 0.006, 3).add('glassW', new THREE.CircleGeometry(0.085, 6).lookAt(V(d[0], d[1] - 0.8, d[2])), ...d); } }, { y0: y, name: 'Dandelion Fountain', hp: 45, soft: false, onWater: false }); if (b) k.rides(b, 'golden_gateway_garage'); }
  // Sydney Walton Square: what stands about on its lawns
  { const W = k.frame(94.5, -100, 0.157), at = (x, z, id, ry, size, draw, label, power, name, o) => big(id, x, z, 0.157 + ry, size, draw, label, power, name, { hp: 40, ...o }); void W;
    at(92.6, -93.5, 'pine_tree_obelisk', 0, [0.5, 0.5, 1.25], (a) => { a.box(0x9a958a, 0.5, 0.06, 0.5); for (let i = 0; i < 6; i++) { const w = 0.4 - i * 0.055; a.prism(BRONZE, rect(w, w * 0.8), 0.06 + i * 0.19, 0.17, { up: rect(w * 0.55, w * 0.45), top: BRONZE }); } }, 'BRONZE TREE', 0.6, 'Pine Tree Obelisk');
    at(110.3, -85.8, 'walton_penguins', 0.4, [0.7, 0.5, 0.6], (a) => { a.cyl(0x8d8a83, 0.36, 0.38, 0.12, 16); for (const [x, z, s, r] of [[-0.1, 0, 1, 0.3], [0.12, 0.06, 0.82, -0.4]]) a.at(x, 0.12, z, r, (b) => { b.ball(BRONZE, 0.11 * s, 0, 0.15 * s, 0, 0.95, 1.4, 0.85, 10).ball(BRONZE, 0.06 * s, 0, 0.33 * s, 0.01, 1, 1, 1, 8).limb(BRONZE, [0, 0.33 * s, 0.04 * s], [0, 0.32 * s, 0.13 * s], 0.016 * s, 0.005, 4); for (const e of [-1, 1]) b.limb(BRONZE, [e * 0.1 * s, 0.24 * s, 0], [e * 0.13 * s, 0.08 * s, 0.03], 0.02 * s, 0.01 * s, 4); }); }, 'PENGUINS', 0.5, 'Penguins');
    at(90.3, -104.6, 'two_open_rectangles', 0.2, [1.2, 0.8, 1.3], (a) => { a.cyl(STEEL, 0.03, 0.045, 0.95, 8); const F = (y, w, h, t, z, l) => a.at(0, y, z, l, (b) => { for (const s of [-1, 1]) b.box(STEEL, w, t, 0.05, 0, s * h / 2 - t / 2).box(STEEL, t, h, 0.05, s * (w / 2 - t / 2), -h / 2); }); F(0.75, 0.95, 0.62, 0.09, 0.05, 0.3); F(0.92, 0.62, 0.44, 0.07, -0.06, -0.5); }, 'STEEL FRAMES', 0.6, 'Two Open Rectangles Eccentric');
    at(97.1, -109.1, 'big_heart_on_the_rock', -0.3, [0.7, 0.6, 0.75], (a) => { lump(a, 0x8a857a, 0, 0.12, 0, 0.36, 0.2, 0.3, 0.4, 0, 8); const s = new THREE.Shape(); s.moveTo(0, -0.24); s.bezierCurveTo(-0.06, -0.12, -0.28, -0.04, -0.26, 0.12); s.bezierCurveTo(-0.24, 0.25, -0.06, 0.26, 0, 0.14); s.bezierCurveTo(0.06, 0.26, 0.24, 0.25, 0.26, 0.12); s.bezierCurveTo(0.28, -0.04, 0.06, -0.12, 0, -0.24); a.add(BRONZE, new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -0.02), 0, 0.52, 0, 0, 0, 0.12); }, 'HEART', 0.6, 'Big Heart on the Rock');
    place('okeeffe_plinth', 101.6, -98.7, 0.157, [0.4, 0.4, 0.12], (a) => a.box(0x8d8a83, 0.4, 0.1, 0.4), { name: "Georgia O'Keeffe", hp: 20, soft: true });
    const f = place('four_seasons_fountain', 99.2, -101, 0.157, [1.7, 1.7, 0.6], (a) => { const G = 0xa9a398; a.lathe(G, [[0.85, 0], [0.85, 0.12], [0.75, 0.12], [0.75, 0.06]], 24).disc('pool', 0.75, 24, 0, 0.07, 0); for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * Math.PI / 2 + 0.4, (b) => { b.box(G, 0.3, 0.42 + i % 2 * 0.1, 0.3, 0, 0, 0.32).pane(BRONZE, 0.2, 0.2, 0, 0.16, 0.475); }); }, { name: 'Fountain of the Four Seasons', hp: 45, soft: true });
    if (f) { for (let i = 0; i < 4; i++) { const t = 0.557 + i * Math.PI / 2; flow.arc(f, [99.2 + Math.sin(t) * 0.48, 0.3, -101 + Math.cos(t) * 0.48], [99.2 + Math.sin(t) * 0.68, 0.08, -101 + Math.cos(t) * 0.68], 0.03, 0.02, 5); } flow.jet(f, 99.2, 0.07, -101, 0.6, 0.03); } }

  // ---- Union Square, Civic Center, South of Market ----
  // Asawa's fountain on the steps of Stockton Street: a drum of bronze covered with the city in little
  { const b = place('asawa_fountain', -45.4, 91.4, 0.157, [1.15, 1.15, 0.55], (a) => { a.lathe(0x9c5a48, [[0.62, 0], [0.62, 0.05], [0, 0.05]], 24).lathe(BRONZE, [[0.46, 0.05], [0.48, 0.07], [0.48, 0.42], [0.44, 0.45], [0.4, 0.45], [0.4, 0.38]], 24).disc('pool', 0.4, 20, 0, 0.39, 0); for (let i = 0; i < (lite ? 24 : 64); i++) { const t = i * 2.39996, y = 0.09 + hash(i, 1) * 0.27, w = 0.04 + hash(i, 2) * 0.05; a.at(0, 0, 0, t, (q) => q.lump(smooth(hash(i, 3) < 0.5 ? 0x5f5436 : 0x46402c), w, 0.03 + hash(i, 4) * 0.06, 0.02, 0, y, 0.485)); } }, { name: "Ruth Asawa's San Francisco Fountain", hp: 45, soft: true, tint: 0x53492f });
    if (b) { flow.jet(b, -45.4, 0.39, 91.4, 0.28, 0.03); for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; flow.arc(b, [-45.4, 0.55, 91.4], [-45.4 + Math.cos(t) * 0.32, 0.4, 91.4 + Math.sin(t) * 0.32], 0.05, 0.012, 5); } } }
  // Henry Moore, Large Four Piece Reclining Figure 1973, before Davies Hall: four worn shapes of bronze
  big('four_piece', -275.4, 332.0, 0.9, [2.2, 1.1, 0.95], (a) => { const c = smooth(0x5f6a4a); a.box(0x8d8a83, 2.4, 0.1, 1.2); lump(a, c, -0.78, 0.48, 0, 0.26, 0.4, 0.3, 0.3, 0.35); lump(a, c, -0.66, 0.78, 0.02, 0.2, 0.14, 0.17, 0, -0.3); lump(a, c, -0.18, 0.36, 0.05, 0.32, 0.27, 0.34, 0.5, -0.4); lump(a, c, 0.38, 0.42, -0.04, 0.24, 0.36, 0.3, 0, 0.5); lump(a, c, 0.62, 0.28, 0.02, 0.3, 0.19, 0.24, 0.2, -0.2); lump(a, c, 0.94, 0.42, 0, 0.16, 0.34, 0.2, 0, -0.25); }, 'BRONZE', 1.2, 'Large Four Piece Reclining Figure', { hp: 90, tint: 0x5f6a4a });
  // Node, Roxy Paine 2014: a tree of stainless steel tapering to a thread, 33 m
  big('node', 48.3, 238.55, 0, [0.6, 0.6, 6.6], (a) => {
    let p = [0, 0, 0], r = 0.17, d = [0.05, 1, 0.02]; const n = 13; for (let i = 0; i < n; i++) { const l = 6.4 / n, q = [p[0] + d[0] * l, p[1] + l, p[2] + d[2] * l], r1 = 0.17 * (1 - (i + 1) / n) ** 1.1 + 0.006; a.limb(STEEL, p, q, r, r1, i < 6 ? 9 : 6); p = q; r = r1; d = [Math.sin(i * 1.3) * 0.22, 1, Math.cos(i * 1.7) * 0.2]; if (i > 1 && i < 11 && i % 2 === 0) { const t = i * 2.4, u = [p[0] + Math.cos(t) * 0.42, p[1] + 0.3, p[2] + Math.sin(t) * 0.42]; a.limb(STEEL, p, u, r * 0.5, r * 0.28, 5).limb(STEEL, u, [u[0] + Math.cos(t + 0.7) * 0.32, u[1] + 0.34, u[2] + Math.sin(t + 0.7) * 0.32], r * 0.28, 0.004, 4); } }
  }, 'STEEL TREE', 1.3, 'Node', { hp: 90, soft: false, tint: 0xc4c8c8 });
  // the Shaking Man's plinth in Yerba Buena Gardens
  place('shaking_man_base', 34.1, 195.1, -0.785, [0.4, 0.4, 0.08], (a) => a.box(0x7d786c, 0.4, 0.06, 0.4), { name: 'Shaking Man', hp: 20, soft: true });

  // ---- the Wharf ----
  // Pier 39's crab, 4 m of bronze, and its sea lion
  big('pier39_crab', -100.6, -343.7, 0.16, [1.7, 1.2, 0.85], (a) => {
    const C = smooth(0xa8582e), D = smooth(0x8a4422); a.lathe(0x9a958a, [[0.72, 0], [0.66, 0.16], [0, 0.16]], 18); a.at(0, 0.42, 0, 0, (b) => {
      lump(b, C, 0, 0, 0, 0.5, 0.15, 0.32, 0, 0, 16); for (const s of [-1, 1]) { b.limb(C, [s * 0.42, 0, 0.16], [s * 0.7, 0.18, 0.34], 0.06, 0.07, 6).limb(C, [s * 0.7, 0.18, 0.34], [s * 0.52, 0.34, 0.52], 0.1, 0.09, 6).limb(D, [s * 0.52, 0.34, 0.52], [s * 0.3, 0.4, 0.6], 0.07, 0.012, 5).limb(D, [s * 0.5, 0.42, 0.48], [s * 0.3, 0.45, 0.56], 0.05, 0.01, 5); for (let i = 0; i < 4; i++) { const z = 0.1 - i * 0.13; b.limb(C, [s * 0.42, 0, z], [s * 0.72, 0.13, z - 0.03 * i], 0.045, 0.035, 5).limb(D, [s * 0.72, 0.13, z - 0.03 * i], [s * 0.86, -0.24, z - 0.05 * i], 0.034, 0.01, 5); } b.limb(D, [s * 0.09, 0.1, 0.29], [s * 0.1, 0.19, 0.34], 0.018, 0.024, 5); }
    });
  }, 'CRAB', 0.8, 'Pier 39 Crab', { hp: 50, tint: 0xa8582e });
  big('pier39_sea_lion', -110.4, -348.1, 0.5, [0.7, 0.6, 0.85], (a) => { const C = smooth(0x5a4632); a.lathe(0x9a958a, [[0.42, 0], [0.38, 0.18], [0, 0.18]], 14); a.at(0, 0.18, 0, 0, (b) => { b.limb(C, [-0.32, 0.06, 0], [-0.05, 0.13, 0], 0.05, 0.15, 9).limb(C, [-0.05, 0.13, 0], [0.14, 0.36, 0], 0.15, 0.11, 9).limb(C, [0.14, 0.36, 0], [0.18, 0.54, 0], 0.11, 0.075, 8).limb(C, [0.17, 0.55, 0], [0.33, 0.6, 0], 0.075, 0.03, 7); for (const s of [-1, 1]) b.limb(C, [0.08, 0.22, s * 0.1], [0.16, 0.02, s * 0.26], 0.05, 0.02, 5).limb(C, [-0.32, 0.05, s * 0.02], [-0.46, 0.03, s * 0.12], 0.03, 0.012, 4); }); }, 'SEA LION', 0.6, 'Pier 39 Sea Lion', { hp: 40, tint: 0x5a4632 });
  // the stone lions at the Dragon Gate: she with her cub to the east of Grant Avenue, he with his ball to the west (his is the west's: north is behind them)
  for (const [id, x, z, s] of [['dragon_gate_lion_e', -17.02, 50.55, 1], ['dragon_gate_lion_w', -21.8, 51.3, -1]]) big(id, x, z, 0.157, [0.42, 0.5, 0.62], (a) => stoneLion(a, s), 'STONE LION', 0.5, 'Dragon Gate Lion', { hp: 30, soft: true, tint: 0xa9a79a });
}
