// Fisherman's Wharf and Aquatic Park by hand: the wheel sign, the SkyStar Wheel (it turns), Fishermen's Grotto, Boudin, Scoma's, the Pier 43 arch, the
// two museum ships, Ghirardelli Square, the Maritime Museum and its bleachers. (sfPaint.js draws them; +x the lot's east, +z its south)
import * as THREE from 'three';
import { rect, grow, sfModel, sfStone } from './sfPaint.js';

const V = Math.PI / 2, TAU = Math.PI * 2, FR = 0x3c4644, IRON = 0x24302c, ROOF = 0x8c8a84, W = { glass: 'glass', mull: FR, bar: FR }, TILE = 0x94523a;
const band = (h, out, cor) => ({ k: 'band', h, out, cor }), shop = (o = {}) => ({ k: 'rect', h: 0.9, w: 0.84, oh: 0.8, oy: 0, glass: 'glassD', frame: FR, mv: 3, mh: 1, pitch: 1.3, ...o });

/** The sign at Taylor and Jefferson: a ship's wheel and a crab on a post of roped piles. */
function wharfSign(a) {
  const wood = 0x7a6248, rope = 0xb59c74, c = 0xe9dfc4, ink = 0x4a4438, y = 1.62, R = 0.62;
  a.cyl(0x8f8a80, 0.34, 0.38, 0.22, 10); for (const [x, z, h] of [[-0.07, 0.05, 2.72], [0.08, 0.04, 2.62], [0, -0.09, 2.5]]) a.limb(wood, [x, 0.2, z], [x, h, z], 0.085, 0.075, 7);
  for (const [y0, n] of [[0.55, 7], [2.28, 4]]) for (let i = 0; i < (a.lite ? 1 : n); i++) a.cyl(rope, 0.185, 0.185, 0.045, 10, 0, y0 + i * 0.055, 0);
  a.at(0, y, 0, 0, (b) => {
    b.add(c, disc(), 0, 0, 0, 0, V, 0, R, 0.2, R); if (!a.lite) b.add(wood, torus(), 0, 0, 0, 0, 0, 0, R, R, R * 1.4);
    for (let i = 0; i < 12; i++) { const t = i * TAU / 12, s = Math.sin(t), k = Math.cos(t); b.limb(wood, [s * R, k * R, 0], [s * (R + 0.2), k * (R + 0.2), 0], 0.028, 0.02, 5); if (!a.lite) b.ball(wood, 0.035, s * (R + 0.22), k * (R + 0.22), 0, 1, 1, 1, 5); }
    for (const s of [0, Math.PI]) b.at(0, 0, 0, s, (f) => { f.ring(ink, "FISHERMAN'S WHARF", 0.105, R * 0.72, 0, 0, 0.112, false, 0.2).ring(ink, 'OF SAN FRANCISCO', 0.105, R * 0.9, 0, 0, 0.112, true, 0.2);
      const o = 0xcf6a2c; f.ball(o, 0.19, 0, -0.02, 0.11, 1.15, 0.72, 0.25, 8); for (const k of [-1, 1]) { for (let j = 0; j < 4; j++) f.limb(o, [k * 0.17, -0.05 - j * 0.02, 0.12], [k * (0.27 + (j % 2) * 0.03), 0.02 - j * 0.09, 0.125], 0.016, 0.01, 4); f.limb(o, [k * 0.14, 0.06, 0.12], [k * 0.27, 0.16, 0.125], 0.022, 0.03, 4).ball(o, 0.055, k * 0.24, 0.23, 0.125, 1, 1.3, 0.5, 6); } });
  });
}
let _disc = null, _torus = null;
const disc = () => _disc || (_disc = new THREE.CylinderGeometry(1, 1, 1, 28, 1)), torus = () => _torus || (_torus = new THREE.TorusGeometry(1.0, 0.055, 5, 28));

// ---- the SkyStar Wheel: 150 ft high, 137 ft across, thirty-six closed cars
const WHEEL = { y: 4.95, r: 4.1, n: 36 };
function wheelFoot(a) {
  const c = 0xe6e8e8, lite = a.lite;
  a.box(0x8d9498, 8.6, 0.16, 2.3).box(0xb9bec0, 3.4, 0.22, 2.1, 0, 0.16, 0);
  for (const z of [-1, 1]) { for (const x of [-1, 1]) a.limb(c, [x * 2.9, 0.14, z * 0.98], [x * 0.12, WHEEL.y, z * 0.44], 0.12, 0.075, 7); a.limb(c, [-1.9, 1.9, z * 0.8], [1.9, 1.9, z * 0.8], 0.05, 0.05, 5).limb(c, [0, 1.9, z * 0.8], [0, WHEEL.y, z * 0.46], 0.05, 0.05, 5); a.at(0, WHEEL.y, z * 0.46, 0, (b) => b.add(0xb4babc, disc(), 0, 0, 0, 0, V, 0, 0.26, 0.2, 0.26)); }
  a.box(0x2f4a7a, 1.1, 0.72, 0.7, -3.4, 0.16, 0.55).box(0xe9e6dc, 1.3, 0.07, 0.95, -3.4, 0.88, 0.55).at(-3.4, 0.16, 0.9, 0, (b) => b.pane('glassWarm', 0.8, 0.34, 0, 0.26).text('neonW', 'SKYSTAR WHEEL', 0.12, 0, 0.77, 0.06)); a.box(0x9aa2a6, 0.8, 0.5, 0.6, 3.6, 0.16, 0.5);
  for (const z of [-1.12, 1.12]) for (let i = 0; i <= 16; i++) { const x = (i / 16 - 0.5) * 8.4; if (z > 0 && Math.abs(x) < 0.7) continue; a.box(c, 0.03, 0.26, 0.03, x, 0.16, z); if (!lite && i < 16 && !(z > 0 && Math.abs(x + 0.26) < 0.8)) a.box(c, 0.525, 0.02, 0.02, x + 0.26, 0.4, z).box(c, 0.525, 0.015, 0.015, x + 0.26, 0.28, z); }
}
function wheelRim(a) {
  const c = 0xeef0ef, { r, n } = WHEEL, m = a.lite ? 18 : n, P = (i, q) => { const t = i * TAU / m; return [Math.sin(t) * q, Math.cos(t) * q]; };
  for (let i = 0; i < m; i++) { const [x0, y0] = P(i, r), [x1, y1] = P(i + 1, r), [u0, v0] = P(i, r - 0.34), [u1, v1] = P(i + 1, r - 0.34);
    for (const z of [-0.3, 0.3]) { a.limb(c, [x0, y0, z], [x1, y1, z], 0.032, 0.032, 4).limb(c, [u0, v0, z], [u1, v1, z], 0.026, 0.026, 4); if (!a.lite) a.limb(c, [x0, y0, z], [u1, v1, z], 0.014, 0.014, 3); if (i % 2 === 0) a.limb('lit', [0, 0, z * 1.3], [u0, v0, z], 0.022, 0.022, 4); }
    a.limb(c, [x0, y0, -0.3], [x0, y0, 0.3], 0.022, 0.022, 4); }
  a.add(0xb4babc, disc(), 0, 0, 0, 0, V, 0, 0.2, 1.0, 0.2);
}
function gondola(a) { const c = 0xf0f0ec; a.box(c, 0.3, 0.07, 0.4, 0, -0.38, 0).box('glassD', 0.28, 0.2, 0.38, 0, -0.31, 0).box(c, 0.3, 0.06, 0.4, 0, -0.11, 0).box(0x1c84a30, 0.305, 0.03, 0.405, 0, -0.32, 0); for (const s of [-1, 1]) a.limb(c, [0, 0, s * 0.24], [0, -0.1, s * 0.12], 0.014, 0.014, 3); }
/** Its rim turns, its cars hang; struck down, the rim leans over and goes down with the rest. */
function turnWheel({ scene, animators, lite, rotY }, b) {
  const g = new THREE.Group(), rim = new THREE.Mesh(sfModel(wheelRim, lite).geometry, sfStone()), cars = new THREE.InstancedMesh(sfModel(gondola, lite).geometry, sfStone(), WHEEL.n), M = new THREE.Matrix4();
  g.position.set(b.x, 0, b.z); g.rotation.order = 'YXZ'; g.rotation.y = rotY; rim.position.y = cars.position.y = WHEEL.y; rim.castShadow = !lite; cars.frustumCulled = false; rim.name = 'skystar rim'; cars.name = 'skystar cars'; g.add(rim, cars); scene.add(g);
  let t = 0, fall = 0, seen = 2; rim.onBeforeRender = () => { seen = 3; }; // (it turns while somebody sees it)
  const put = () => { rim.rotation.z = -t; for (let i = 0; i < WHEEL.n; i++) { const q = i * TAU / WHEEL.n + t; cars.setMatrixAt(i, M.makeTranslation(Math.sin(q) * WHEEL.r, Math.cos(q) * WHEEL.r, 0)); } cars.instanceMatrix.needsUpdate = true; };
  put();
  animators.push({ update(dt) {
    if (b.destroyed) { if (!g.visible) return; fall += dt * (0.25 + fall * 2.2); g.rotation.x = Math.min(1.45, fall); if (fall > 2.6) g.visible = false; return; }
    t += dt * 0.045; if (seen-- > 0) put(); else seen = 0;
  } });
}

/** Fishermen's Grotto No. 9: white stucco, tiled roofs, the yellow and blue sign on its iron scaffold. */
function grotto(a) {
  const c = 0xe6dfcd, R = [[-6.3, -3.2], [-6.3, 0.1], [3.5, 0.1], [3.5, 3.2], [6.2, 3.2], [6.2, -3.2]];
  a.block(R, [{ k: 'rect', h: 0.95, w: 0.7, oh: 0.62, oy: 0.18, glass: 'glassWarm', frame: 0x3a4a6a, mv: 3, mh: 2, pitch: 1.3 }, { k: 'arch', h: 0.8, w: 0.36, oh: 0.6, oy: 0.18, glass: 'glass', frame: 0x3a4a6a, sill: true, pitch: 1.0 }], { c, para: 0.05 });
  a.sides(R, (b, l) => b.face(TILE, [-l / 2 - 0.2, 1.62, 0.26], [l / 2 + 0.2, 1.62, 0.26], [l / 2 - 0.3, 2.02, -0.4], [-l / 2 + 0.3, 2.02, -0.4]).face(c, [l / 2, 1.62, 0.24], [-l / 2, 1.62, 0.24], [-l / 2, 1.6, 0], [l / 2, 1.6, 0]));
  a.at(5.0, 1.75, -1.4, V, (b) => { b.box(c, 1.5, 1.1, 1.5).hip(TILE, 1.8, 1.8, 0.5, 0, 1.1, 0).pane('glass', 0.4, 0.5, 0, 0.4, 0.76); });
  a.at(6.1, 0, 0.6, V, (b) => { for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.72; b.limb(0x8a8f90, [u, 1.7, -0.5], [u, 3.0, -0.1], 0.02, 0.02, 4).limb(0x8a8f90, [u, 1.7, 0], [u, 3.0, -0.1], 0.02, 0.02, 4); if (i < 6) b.limb(0x8a8f90, [u, 1.9, -0.2], [u + 0.72, 2.9, -0.1], 0.014, 0.014, 4); } b.box(0x1d9c15a, 4.6, 0.72, 0.08, 0.3, 2.4, 0).box(0x2f4f8a, 0.86, 1.3, 0.12, -2.2, 2.2, 0.02); for (const s of [0, 1]) b.at(0.3, 2.4, 0, s * Math.PI, (f) => f.text(0x27457c, "FISHERMEN'S GROTTO", 0.27, s ? -0.1 : 0.1, 0.22, 0.05, 0.02, 0.24)); b.at(-2.2, 2.2, 0.09, 0, (f) => f.text('neonY', '9', 0.86, 0, 0.22, 0, 0.04, 0.26)); });
  a.run([-6.3, 0.1], [3.5, 0.1], (b) => { for (const u of [-3.4, -0.6, 2.2]) b.awning(0x2f4f8a, 2.0, 0.26, 0.6, u, 0.78, 0xe6dfcd); });
}
/** Boudin's bakery on Jefferson: a glass hall under a tall gable, the word on the roof. */
function boudin(a) {
  const c = 0x7d5c50, s = 0x9aa3a5, R = [[-7.8, -1.7], [-7.8, 2.2], [6.2, 2.2], [6.2, 0.7], [7.8, 0.7], [7.8, -1.2], [6.2, -1.7]];
  a.block(R, [{ k: 'grid', h: 1.05, pier: 0.12, sp: 0.1, glass: 'glassWarm', mull: 0x3a4042, pitch: 1.15, deep: 0.1 }, band(0.1, 0.14), { k: 'grid', h: 0.95, pier: 0.18, sp: 0.2, glass: 'glass', mull: 0x3a4042, pitch: 1.15 }, { k: 'plain', h: 0.2 }], { c, trim: s, para: 0.1 });
  a.at(-1, 2.25, 0.3, 0, (b) => { b.gable(s, 5.2, 0.9, 3.9, 0, 0.0, 0, 0, 'glass', 0.14); for (const u of [-1.7, -0.85, 0, 0.85, 1.7]) b.box(0x3a4042, 0.05, 0.9 * (1 - Math.abs(u) / 2.6), 0.05, u, 0, 1.96); }); a.at(4.0, 2.3, 1.9, 0, (b) => { for (const u of [-1.4, 0, 1.4]) b.limb(IRON, [u, 0, -0.3], [u, 0.9, 0], 0.025, 0.025, 4); b.text(0xb02a24, 'BOUDIN', 0.62, 0, 0.2, 0.02, 0.06, 0.2, true); });
  a.run([-7.8, 2.2], [6.2, 2.2], (b) => { b.box(s, 14, 0.06, 0.8, 0, 1.05, 0.4); b.text('neonW', 'SOURDOUGH', 0.24, -4.4, 1.18, 0.15, 0.03); });
}
/** Scoma's on Pier 47: white boards, a grey roof, its name in red light. */
function scomas(a) {
  const c = 0xdedad0; a.block([[-8.6, -1.0], [-8.6, 0.4], [-7.5, 1.3], [8.5, 1.1], [8.5, -0.5], [3.4, -1.2]], [{ k: 'rect', h: 0.95, w: 0.66, oh: 0.5, oy: 0.26, glass: 'glassWarm', frame: 0x4a6a78, mv: 2, mh: 1, pitch: 1.0 }], { c, para: 0.02 });
  a.at(-1, 0.95, 0.05, V, (b) => b.gable(0x77807f, 2.6, 0.45, 13.6, 0, 0, 0, 0, c, 0.12)); a.at(3.4, 1.2, 0.9, 0, (b) => { for (const u of [-1, 1]) b.limb(IRON, [u, 0, -0.2], [u, 0.9, 0], 0.02, 0.02, 4); b.box(0x2c4a5a, 2.6, 0.62, 0.08, 0, 0.35, 0).text('neon', "SCOMA'S", 0.4, 0, 0.45, 0.05, 0.03).at(0, 0, 0, Math.PI, (f) => f.text('neon', "SCOMA'S", 0.4, 0, 0.45, 0.05, 0.03)); }); a.box(0x8a7a64, 3, 0.08, 1.0, -5.6, 0.02, 1.9);
}
/** The headhouse of Pier 43, 1914: the arch where railway cars were rolled onto the ferries, its counterweights in the towers. */
function pier43(a) {
  const c = 0xd9d5c8, c2 = 0xbdb8a9, w = 4.6, lite = a.lite;
  a.at(0, 0, 0, V, (b) => { for (const s of [-1, 1]) { b.box(c, 0.85, 2.5, 1.15, s * (w / 2 - 0.42)).box(c2, 0.98, 0.16, 1.28, s * (w / 2 - 0.42)).box(c2, 1.0, 0.12, 1.3, s * (w / 2 - 0.42), 2.16); for (const k of [0, 1]) b.at(s * (w / 2 - 0.42), 0, 0, k * Math.PI, (f) => { for (const u of [-0.3, 0.3]) f.lump(c2, 0.13, 1.95, 0.05, u, 0.18, 0.575); f.pane('glassD', 0.26, 0.5, 0, 1.3, 0.59); }); }
    b.box(c, w, 0.62, 1.1, 0, 2.28); for (const k of [0, 1]) b.at(0, 0, 0, k * Math.PI, (f) => { f.at(0, 0, 0.56, 0, (q) => { q.entab(c2, w + 0.1, 0, 2.86, 0.16, 0.14, lite ? 0 : 0.14).pediment(c, 2.7, 0.52, 0.5, 0, 3.02, -0.3, c2, 0.08).text(0x3a4a5a, 'PIER 43', 0.32, 0, 2.42, 0.014, 0.03); for (let i = 0; i < 8; i++) { const t = (j) => Math.PI * (1 - j / 8), x = (j) => Math.cos(t(j)) * 1.45, y = (j) => 1.55 + Math.sin(t(j)) * 0.73; q.face(c, [x(i), y(i), 0], [x(i + 1), y(i + 1), 0], [x(i + 1), 2.3, 0], [x(i), 2.3, 0]); } }); }); b.flag('us', 1.3, 0, 3.4, 0, 0.6, 1); });
  a.box(0x6a5a48, 1.6, 0.06, 2.8, 0, 0.0, 0);
}

// ---- ships: a hull L long, B wide, H high amidships over the water, bow to +x
export function hull(a, L, B, H, c, o = {}) {
  const n = a.lite ? 10 : 20, D = o.deck ?? 0x8a7a66, half = (u, k) => (u > 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, k ? 1.9 : 2.8)), k ? 0.9 : 0.62) : Math.pow(Math.max(0, 1 - Math.pow(-u, k ? 2.6 : 5)), 0.6)) * B / 2 * (k ? 0.94 : 1), rake = o.rake ?? 0.06, sheer = o.sheer ?? 0.35;
  const S = (i) => { const u = -1 + 2 * i / n, y = H * (1 + sheer * (u > 0 ? u * u : u * u * 0.45)); return { d: [u * L / 2, y, half(u, 0)], w: [u * L / 2 * (u > 0 ? 1 - rake : 1 - rake * 0.7), 0, half(u, 1)], y }; }, mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], K = o.boot ?? 0.12;
  for (let i = 0; i < n; i++) { const p = S(i), q = S(i + 1); for (const s of [1, -1]) { const m = (v) => [v[0], v[1], v[2] * s], F = (col, A, Z, C, E) => (s > 0 ? a.face(col, m(A), m(Z), m(C), m(E)) : a.face(col, m(E), m(C), m(Z), m(A))); const pb = mix(p.w, p.d, K), qb = mix(q.w, q.d, K); F(o.red ?? 0x7a3228, p.w, q.w, qb, pb); F(c, pb, qb, q.d, p.d); if (o.bulwark) F(c, p.d, q.d, [q.d[0], q.d[1] + o.bulwark, q.d[2]], [p.d[0], p.d[1] + o.bulwark, p.d[2]]); }
    a.face(D, [p.d[0], p.d[1] - 0.02, p.d[2]], [q.d[0], q.d[1] - 0.02, q.d[2]], [q.d[0], q.d[1] - 0.02, -q.d[2]], [p.d[0], p.d[1] - 0.02, -p.d[2]]); }
  const t = S(0); if (t.d[2] > 0.02) a.face(c, [t.d[0], t.y, -t.d[2]], [t.w[0], 0, -t.w[2]], [t.w[0], 0, t.w[2]], [t.d[0], t.y, t.d[2]]);
  return (u) => H * (1 + sheer * (u > 0 ? u * u : u * u * 0.45));
}
/** SS Jeremiah O'Brien, a Liberty ship of 1943: grey, three masts with their booms, five hatches, gun tubs fore and aft. */
function obrien(a) {
  const c = 0x7f8789, d = 0x6b7274, L = 26.9, H = 1.45, lite = a.lite, y = hull(a, L, 3.4, H, c, { deck: 0x7a6a58, boot: 0.16, red: 0x6e2c26, bulwark: 0.18 });
  // the house amidships
  a.box(c, 4.4, 0.55, 2.9, -0.6, H, 0).box(c, 3.9, 0.5, 2.5, -0.5, H + 0.55, 0).box(c, 3.0, 0.48, 2.3, -0.1, H + 1.05, 0).box(c, 1.6, 0.45, 2.9, 0.5, H + 1.53, 0).box(d, 1.7, 0.08, 3.1, 0.5, H + 1.98, 0); for (const s of [-1, 1]) a.at(-0.5, 0, 0, s > 0 ? 0 : Math.PI, (b) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) b.pane('glassD', 0.12, 0.13, (i - 3) * 0.5, H + 0.25 + j * 0.5, [1.46, 1.26, 1.16][j]); b.pane('glassD', 1.3, 0.2, s * 1.0, H + 1.68, 1.46); });
  a.at(0, 0, 0, V, (b) => b.pane('glassD', 2.5, 0.2, 0, H + 1.68, 1.31)); a.cyl(d, 0.42, 0.46, 1.5, 14, -0.9, H + 1.5, 0).cyl(0x2c2e30, 0.44, 0.44, 0.2, 14, -0.9, H + 2.85, 0);
  for (const [x, z] of [[-1.7, 1.2], [-1.7, -1.2], [0.2, 1.35], [0.2, -1.35]]) { a.ball(0xcfcfc6, 0.34, x, H + 1.35, z, 1.7, 0.5, 0.55, 8); if (!lite) for (const k of [-0.5, 0.5]) a.limb(d, [x + k, H + 1.0, z * 0.9], [x + k, H + 1.75, z * 1.05], 0.025, 0.025, 4); }
  // masts and booms, hatches
  for (const [x, h] of [[8.6, 4.4], [4.0, 5.0], [-5.6, 4.6]]) { const b0 = H + 0.05; a.limb(d, [x, b0, 0], [x, b0 + h, 0], 0.12, 0.06, 7).box(d, 0.1, 0.08, 1.6, x, b0 + h * 0.62, 0).box(d, 0.7, 0.5, 1.7, x, b0, 0); for (const s of [-1, 1]) for (const k of [-1, 1]) { a.limb(d, [x + s * 0.25, b0 + 0.5, k * 0.5], [x + s * 2.7, b0 + 2.6, k * 0.75], 0.045, 0.03, 5); if (!lite) a.limb(0x2c2e30, [x + s * 2.7, b0 + 2.6, k * 0.75], [x, b0 + h * 0.9, 0], 0.008, 0.008, 3); } if (!lite) for (const s of [-1, 1]) for (const k of [-0.9, 0.9]) a.limb(0x2c2e30, [x, b0 + h * 0.9, 0], [x + k, b0, s * 1.6], 0.008, 0.008, 3); }
  for (const x of [10.0, 7.0, 3.0, -4.2, -7.4]) a.box(0x5f6668, 1.7, 0.22, 1.5, x, y(x / (L / 2)) - 0.02, 0);
  const gun = (x, u, r) => { const g = y(u) + 0.1; a.cyl(c, 0.62, 0.55, 0.5, 12, x, g, 0, { open: 1 }).disc(d, 0.6, 12, x, g + 0.32, 0).box(d, 0.36, 0.34, 0.36, x, g + 0.32, 0).limb(d, [x, g + 0.62, 0], [x + r * 1.3, g + 0.86, 0], 0.05, 0.035, 6); }; gun(11.6, 0.86, 1); gun(-12.2, -0.9, -1); for (const s of [-1, 1]) { a.cyl(c, 0.36, 0.32, 0.4, 9, 1.9, H + 1.5, s * 1.3, { open: 1 }).limb(d, [1.9, H + 1.8, s * 1.3], [2.4, H + 2.1, s * 1.6], 0.025, 0.02, 4); a.cyl(c, 0.36, 0.32, 0.4, 9, -2.6, H + 0.9, s * 1.2, { open: 1 }); }
  for (const s of [0, 1]) a.at(8.8, H * 1.12, 0, s * Math.PI, (b) => b.text(0xe2e2dc, "JEREMIAH O'BRIEN", 0.2, 0, 0, s ? 1.62 : 1.62, 0)); a.limb(d, [13.3, y(1) - 0.05, 0], [13.3, y(1) + 0.8, 0], 0.02, 0.02, 4); a.flag('us', 1.2, -13.1, y(-1), 0, Math.PI, 1.1);
}
/** USS Pampanito, SS-383: a fleet submarine, low in the water, teak on her deck, the fairwater with its periscopes, the five-inch gun. */
function pampanito(a) {
  const c = 0x4d5559, d = 0x3b4246, H = 0.4, y = hull(a, 19, 1.65, H, c, { deck: 0x4f4a42, boot: 0.2, red: 0x2b2f31, sheer: 0.55, rake: 0.05 });
  a.box(0x5d564a, 15.5, 0.05, 0.86, -0.3, H, 0); a.prism(c, [[-1.5, 0.16], [-1.2, 0.34], [1.0, 0.36], [1.7, 0.2], [1.9, 0], [1.7, -0.2], [1.0, -0.36], [-1.2, -0.34], [-1.5, -0.16]], H, 0.62, { top: d }); a.prism(c, [[-0.4, 0.26], [0.9, 0.28], [1.25, 0], [0.9, -0.28], [-0.4, -0.26]], H + 0.62, 0.36, { top: d });
  for (const [x, h] of [[0.15, 1.9], [0.45, 2.2], [-0.2, 1.4]]) a.limb(d, [x, H + 0.9, 0], [x, H + h, 0], 0.05, 0.025, 6); a.box(d, 0.3, 0.1, 0.5, -0.2, H + 1.45, 0); for (const x of [-1.05, 1.2]) { a.cyl(d, 0.09, 0.12, 0.2, 7, x, H + 0.62, 0).limb(d, [x, H + 0.88, 0], [x + Math.sign(x) * 0.6, H + 1.0, 0], 0.025, 0.02, 5); }
  a.cyl(d, 0.22, 0.26, 0.24, 9, -2.8, H, 0).box(c, 0.5, 0.2, 0.3, -2.8, H + 0.24, 0).limb(d, [-3.0, H + 0.38, 0], [-4.1, H + 0.5, 0], 0.05, 0.035, 6); for (const s of [0, 1]) a.at(0.5, H + 0.18, 0, s * Math.PI, (b) => b.text(0xd6d8d4, '383', 0.34, 0, 0, 0.375, 0));
  if (!a.lite) { for (const s of [-1, 1]) { a.limb(d, [9.2, y(0.97), 0], [0.6, H + 1.5, 0], 0.008, 0.008, 3); for (let i = 0; i < 18; i++) a.limb(d, [-8 + i * 0.9, H, s * 0.46], [-8 + i * 0.9, H + 0.26, s * 0.46], 0.008, 0.008, 3); a.limb(d, [-8, H + 0.26, s * 0.46], [7.3, H + 0.26, s * 0.46], 0.008, 0.008, 3); } } a.flag('us', 0.9, -8.9, y(-0.95), 0, Math.PI, 0.8);
}

/** Ghirardelli Square: the brick chocolate works of 1893-1916 about terraces that step to the bay, the chateau tower at the corner, the letters on the roof. */
function ghirardelli(a) {
  const lite = a.lite, c = 0x7d4a3c, c2 = 0x96604e, t = 0xd8cfbb, G = 0xa9a297, S = (f, h = 0.84, o = {}) => [{ k: 'arch', h: 0.9, w: 0.5, oh: 0.8, oy: 0, rise: 0.5, glass: 'glassD', frame: FR, mv: 2, mh: 2, hood: 0.06, hoodc: c2, pitch: 0.95 }, ...(f > 1 ? [{ k: 'grid', h, f: f - 1, pier: 0.54, sp: 0.4, glass: 'glass', mull: t, bar: t, sill: t, pitch: 0.95 }] : []), { k: 'arch', h, w: 0.46, oh: 0.66, oy: 0.16, rise: 0.4, glass: 'glass', frame: t, mv: 2, mh: 2, hood: 0.05, hoodc: c2, pitch: 0.95, ...o }, { ...band(0.14, 0.12, 0.12), c: c2 }];
  const cren = (R, y) => { if (lite) return; a.sides(R, (b, l) => { const n = Math.max(2, Math.round(l / 0.55)); for (let i = 0; i < n; i++) b.box(c, l / n * 0.52, 0.2, 0.12, (i + 0.5) * l / n - l / 2, y, -0.06); }); };
  const B = (R, f, h) => { a.block(R, S(f, h), { c, para: 0.16 }); cren(R, 0.9 + f * (h || 0.84) + 0.14); };
  B([[-12.6, 1.7], [-12.6, 8.5], [-9.4, 8.5], [-9.4, 1.7]], 4); B([[-9.38, 3.9], [-9.38, 8.5], [-0.1, 8.5], [-0.1, 3.9]], 4); B([[-0.08, 4.9], [-0.08, 8.5], [7.8, 8.5], [7.8, 4.9]], 2); B([[9.05, -1.7], [9.05, 1.0], [12.5, 1.0], [12.5, -1.7]], 2, 0.74);
  B([[-12.6, -1.8], [-12.6, 1.68], [-9.4, 1.68], [-9.4, -1.8]], 1);
  // the clock tower on Larkin and North Point: a chateau's wing, the square tower with four dials under a steep slate roof
  B([[8.4, 3.3], [8.4, 8.5], [11.9, 8.5], [11.9, 3.3]], 3, 0.78); a.at(10.3, 0, 6.9, 0, (b) => {
    const w = 2.4, R = rect(w, w), y = 3.2; b.block(R, [{ k: 'plain', h: 0.5 }, { k: 'arch', h: 1.0, w: 0.56, oh: 0.8, oy: 0.06, glass: 'glassD', frame: t, mv: 2, mh: 3, hood: 0.06, hoodc: t, pitch: 0.8 }, { k: 'plain', h: 1.05 }, { ...band(0.16, 0.16, 0.12), c: t }], { c, y, para: 0 });
    b.sides(R, (f) => f.clock(0.44, 0, y + 2.02, 0.03, t, IRON, 'dial', 10.1)); const yr = y + 2.71; b.hip(0x54504e, w + 0.1, w + 0.1, 1.5, 0, yr, 0, 0, 0.72, 0x54504e); for (const s of [0, 1, 2, 3]) b.at(0, yr, 0, s * V, (f) => f.box(c2, 0.56, 0.56, 0.5, 0, 0, w / 2 - 0.28).pane('glassD', 0.26, 0.36, 0, 0.08, w / 2 - 0.02).gable(0x54504e, 0.7, 0.42, 0.7, 0, 0.56, w / 2 - 0.36, 0, c2));
    b.box(t, 0.8, 0.1, 0.8, 0, yr + 1.08, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.limb(0x54504e, [x * 0.28, yr + 1.1, z * 0.28], [x * 0.28, yr + 1.5, z * 0.28], 0.03, 0.03, 4); b.lathe(c, [[0.17, 0], [0.17, 0.5], [0.22, 0.56], [0, 1.0]], 7, x * w / 2, y + 2.4, z * w / 2); } b.hip(0x54504e, 0.9, 0.9, 0.8, 0, yr + 1.5, 0); b.limb(IRON, [0, yr + 2.2, 0], [0, yr + 2.9, 0], 0.02, 0.01, 4); });
  // the mill, the power house, the modern Wurster building with its verandas over Beach Street
  a.block([[-12.4, -4.6], [-12.4, -2.0], [-4.3, 0.2], [-3.5, -2.6]], S(1, 0.7), { c, roof: 0x6b6764, para: 0.1 }); a.at(-8.1, 1.7, -2.2, V - 0.26, (b) => b.gable(0x6b6764, 2.7, 0.6, 8.0, 0, 0, 0, 0, c, 0.1)); a.block([[-12.5, -8.3], [-12.5, -5.2], [-6.9, -5.2], [-6.9, -6.7], [-5.2, -6.7], [-5.2, -8.3]], [{ k: 'arch', h: 1.35, w: 0.55, oh: 0.84, oy: 0, glass: 'glass', frame: t, mv: 3, mh: 4, hood: 0.07, hoodc: c2, pitch: 1.3 }, { ...band(0.12, 0.1, 0.12), c: c2 }], { c, para: 0.1 }); a.cyl(c, 0.3, 0.42, 3.8, 10, -11.6, 0, -4.9);
  a.block([[-3.7, -8.3], [-3.7, -4.8], [7.2, -4.4], [9.3, -4.1], [9.4, -8.5]], [{ k: 'grid', h: 0.85, f: 2, pier: 0.22, sp: 0.3, glass: 'glass', mull: 0x5a4a3a, pitch: 1.2, deep: 0.14 }], { c: 0x9a7f66, para: 0 }); a.at(2.85, 1.66, -6.45, 0, (b) => b.hip(TILE, 13.8, 4.6, 0.7, 0, 0, 0, 10)); a.run([9.4, -8.45], [-3.7, -8.3], (b) => { b.box(0xb8a488, 13, 0.06, 0.6, 0, 0.84, 0.3); if (!lite) b.balustrade(t, 12.8, 0.2, 0, 0.9, 0.55, 0, 1.6); for (let i = 0; i < 9; i++) b.box(0x8a745a, 0.09, 0.86, 0.09, (i - 4) * 1.55, 0, 0.52); });
  // the terraces, their steps, the fountain (its mermaids are wanted), the pavilions, lamps
  a.box(G, 13.2, 0.3, 5.9, 2.4, 0, -0.9).box(0xb4ab9e, 9.4, 0.3, 3.0, 2.8, 0.3, 2.4); a.steps(0xb4ab9e, 3.4, 0.3, 0.6, 3, 2.4, 0.9, 0, 0.3); a.at(0, 0, -3.9, Math.PI, (b) => b.steps(G, 4, 0.3, 0.6, 3, -2.4, 0, 0));
  a.at(7.4, 0.3, -0.8, 0, (b) => { b.lathe(0x9a948a, [[1.05, 0], [1.05, 0.2], [0.9, 0.2], [0.88, 0.1]], 16).disc(0x3d6f7c, 0.9, 16, 0, 0.13, 0).lathe(0x5c5a50, [[0.4, 0.1], [0.3, 0.24], [0.44, 0.34], [0.4, 0.38]], 9).disc(0x3d6f7c, 0.4, 9, 0, 0.36, 0); }); a.block(rect(3.2, 2.2, 1.0, -2.3), [{ k: 'grid', h: 0.8, pier: 0.14, sp: 0.2, glass: 'glassWarm', pitch: 0.8 }], { c: 0x6c5a46, y: 0.3, para: 0 }).hip(0x4f6a5c, 3.8, 2.8, 0.45, 1.0, 1.1, -2.3, 1.2);
  if (!lite) for (const [x, z] of [[-2, 0.6], [4.6, 0.2], [4.6, -3], [-2.6, -3], [6, 2.2], [0, 2.2]]) { a.limb(IRON, [x, 0.3, z], [x, 1.2, z], 0.025, 0.02, 5).ball('lit', 0.09, x, 1.28, z, 1, 1, 1, 7); }
  // the letters
  a.at(-5.4, 4.5, 4.3, Math.PI, (b) => { const w = 8.6; for (let i = 0; i <= 11; i++) { const u = (i / 11 - 0.5) * w; b.limb(IRON, [u, 0, -0.5], [u, 1.7, 0], 0.022, 0.022, 4).limb(IRON, [u, 0, 0], [u, 1.7, 0], 0.022, 0.022, 4); } for (const y of [0.5, 1.7]) b.box(IRON, w, 0.035, 0.035, 0, y, 0); b.text('neonW', 'GHIRARDELLI', 1.0, 0, 0.6, 0.04, 0.05, 0.16, true); });
}
/** The Maritime Museum, once the Aquatic Park Bathhouse of 1939: a white ship ashore, three decks stepped back, round at both ends, rails and portholes. */
function maritime(a) {
  const c = 0xe2ded3, c2 = 0xcfcabd, rail = 0xb9bdbd, lite = a.lite, E = (w, d, x = 0, z = 0) => { const n = lite ? 4 : 8, r = d / 2, L = (s) => Array.from({ length: n + 1 }, (_, i) => { const t = s * V - V + Math.PI * i / n; return [x + s * (w / 2 - r) + Math.sin(t) * r * 1.0, z + Math.cos(t) * r]; }); return [...L(1).reverse(), ...L(-1).reverse()]; };
  const deck = (w, d, y, h, o = {}) => {
    const R = E(w, d, o.x || 0, o.z || 0); a.prism(c, R, y, h, { top: c2 });
    a.sides(R, (b, l) => { if (l > 1.4) { const n = Math.round(l / 0.75); for (let i = 0; i < n; i++) b.pane('glass', l / n * 0.8, h * 0.44, (i + 0.5) * l / n - l / 2, y + h * 0.28).pane(c, 0.025, h * 0.44, (i + 0.5) * l / n - l / 2, y + h * 0.28, 0.02); if (!lite) b.pane(c, l, 0.025, 0, y + h * 0.5, 0.02); } else if (o.strip) b.pane('glass', l, h * 0.36, 0, y + h * 0.32); });
    const S = grow(R, 0.1); a.prism(c, S, y + h, 0.07, { top: c2, under: c2 }); a.sides(S, (b, l) => { for (const k of lite ? [0.26] : [0.12, 0.19, 0.26]) b.pane(rail, l, 0.018, 0, y + h + 0.06 + k, 0); if (!lite) for (let i = 0; i < Math.max(1, Math.round(l / 0.5)); i++) b.box(rail, 0.02, 0.28, 0.02, (i + 0.5) * l / Math.max(1, Math.round(l / 0.5)) - l / 2, y + h + 0.05, 0); });
  };
  deck(15.2, 3.3, 0, 0.95); deck(12.4, 2.7, 1.02, 0.7, { strip: 1 }); deck(6.2, 2.1, 1.79, 0.5, { strip: 1 }); deck(2.6, 1.5, 2.36, 0.42, { strip: 1, x: -0.4 });
  a.run([7.2, -1.66], [-7.2, -1.66], (b) => { b.pane('glassD', 5.6, 0.66, 0, 0.06, 0.02); for (let i = 0; i < 9; i++) b.cyl(c, 0.06, 0.06, 0.9, 8, (i - 4) * 0.7, 0.02, 0.34); b.box(c, 6.4, 0.08, 0.62, 0, 0.92, 0.28); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add('glassD', disc(), s * (3.6 + i * 0.5), 0.72, 0.02, 0, V, 0, 0.08, 0.02, 0.08); }); a.run([-7.2, 1.66], [7.2, 1.66], (b) => { b.box(c, 2.2, 0.1, 0.7, 0, 0.8, 0.3).pane('glassWarm', 1.4, 0.62, 0, 0.02, 0.02).text(0x4a5a64, 'AQUATIC PARK', 0.16, 0, 0.98, 0.12); });
  a.limb(rail, [-0.4, 2.8, 0], [-0.4, 4.7, 0], 0.035, 0.015, 6).limb(rail, [-0.85, 3.9, 0], [0.05, 3.9, 0], 0.014, 0.014, 4); a.flag('us', 0.5, -0.4, 4.2, 0, 0.4, 0.8); a.cyl(c, 0.2, 0.22, 0.4, 10, 1.6, 2.36, 0);
}
/** The concrete bleachers that curve on either side of it, a tower with loudspeakers at the end. */
const bleachers = (s, q = 0.42) => (a) => {
  const c = 0xcbc6b9, n = a.lite ? 6 : 16, r = 11, P = []; for (let i = 5; i > 0; i--) P.push([r + i * 0.42, i * 0.2], [r + (i - 1) * 0.42, i * 0.2]); P.push([r, 0]);
  a.at(0, 0, -r - 1, 0, (b) => { b.lathe(c, P, n, 0, 0, 0, { a0: -q, a1: q, flat: true }).lathe(0xb9b4a7, [[r + 2.1, 0], [r + 2.1, 1.0]], n, 0, 0, 0, { a0: -q, a1: q }); for (const k of [-1, 1]) for (let i = 1; i <= 5; i++) b.at(0, 0, 0, k * q, (e) => e.at(0, 0, 0, k > 0 ? V : -V, (f) => f.pane(0xb9b4a7, 0.42, i * 0.2, (k > 0 ? -1 : 1) * (r + (i - 0.5) * 0.42), 0, 0))); });
  a.at(s * q * 12.1, 0, 0.6, 0, (b) => b.cyl(0xe2ded3, 0.34, 0.38, 1.7, 12).cyl(0xe2ded3, 0.5, 0.5, 0.1, 12, 0, 1.7, 0).cyl('glass', 0.3, 0.3, 0.3, 10, 0, 1.8, 0).cyl(0xe2ded3, 0.46, 0.46, 0.08, 12, 0, 2.1, 0));
};

const on = (X, Z, r, x, z) => ({ x: X + x * Math.cos(r) + z * Math.sin(r), z: Z - x * Math.sin(r) + z * Math.cos(r), rot: r });
export const WHARF = {
  fishermans_wharf_sign: { draw: wharfSign, stone: 0xe9dfc4 },
  skystar_wheel: { draw: wheelFoot, stone: 0xe6e8e8, more: turnWheel, site: { name: 'SkyStar Wheel', x: -156.6, z: -348.75, rot: 0.1, w: 8.4, d: 2.2, h: 9.1 } },
  block_b268: { draw: grotto, rotY: -0.034, stone: 0xe6dfcd }, boudin_bakery_and_museum: { draw: boudin, rotY: 0.157, stone: 0x7d5c50 }, scomas: { draw: scomas, rotY: -0.042, stone: 0xdedad0 }, block_b262: { draw: pier43, rotY: -0.47, stone: 0xd9d5c8 },
  ss_jeremiah_obrien: { draw: obrien, onWater: true, y0: 0.15, stone: 0x7f8789, site: { name: "SS Jeremiah O'Brien", x: -42.7, z: -348.5, rot: 1.694, w: 26.9, d: 3.4, h: 6.4 } },
  uss_pampanito: { draw: pampanito, onWater: true, y0: 0.15, stone: 0x4d5559, site: { name: 'USS Pampanito', x: -208.7, z: -375.7, rot: -0.663, w: 19, d: 1.65, h: 2.6, gone: ['pier_45_ships'] } },
  ghirardelli_square: { draw: ghirardelli, stone: 0x7d4a3c }, national_maritime_museum: { draw: maritime, rotY: 0.166, stone: 0xe2ded3 },
  aquatic_bleachers_w: { draw: bleachers(-1, 0.23), stone: 0xcbc6b9, site: { name: 'Aquatic Park bleachers', ...on(-341.75, -297.65, 0.166, -10.55, -0.6), w: 5.7, d: 2.4, h: 1.0, desk: true } },
  aquatic_bleachers_e: { draw: bleachers(1), stone: 0xcbc6b9, site: { name: 'Aquatic Park bleachers', ...on(-341.75, -297.65, 0.166, 13.4, -0.6), w: 10.5, d: 2.4, h: 1.0, desk: true } },
};
