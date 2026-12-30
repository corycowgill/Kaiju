// What floats round Manhattan: the ferries on their real lines (OpenStreetMap contributors, ODbL 1.0), sightseeing and dinner boats
// at Piers 83 and 81, tugs with their barges, schooners and yachts, cruise ships at Piers 88 and 90, and the old ships that lie at
// Piers 66 and 86. A kaiju that wades into a boat, or a blow that lands on it, rolls it over and it sinks. The big ships go down
// length by length, as buildings do. Boats at about 1.25 times their size, ships at theirs. Units: .2 u a metre; the rivers at y .2.
import * as THREE from 'three';
import { Skin, parkQuarter, skin, GRID, rnd, world, fewSeen } from './nycKit.js';
import { quads } from './museumCampus.js';
import { TAU, frame } from './nycParkKit.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SEA = 0.2;
const both = (l) => l.flatMap((q) => [q, [...q].reverse()]);

/** A hull along x, its bow at +x, afloat at y 0. o: L, B, D (how high its deck edge stands), draft, fine and aft (how much of it is bow, is
 *  stern), tran (how wide its stern is), rake, sheer, paint: [[from, to, colour] ..] in parts of D (-1: the keel), deck: its colour,
 *  sunk: how far down in the bulwarks the deck lies, u0 and u1: only that length of it. */
export function hull(S, o) {
  const { L, B, D } = o, dr = o.draft ?? 0.4, fine = o.fine ?? 0.3, aft = o.aft ?? 0.12, tran = o.tran ?? 0.75, rake = o.rake ?? L * 0.05, sheer = o.sheer ?? D * 0.25, u0 = o.u0 ?? -L / 2, u1 = o.u1 ?? L / 2, n = o.n || 14;
  const kb = (t) => clamp((t - 1 + fine) / fine, 0, 1), wide = (t) => B / 2 * (t < aft ? lerp(tran, 1, Math.sin(t / aft * Math.PI / 2)) : Math.max(0.012, 1 - kb(t) ** 2.1)), top = (t) => D + sheer * kb(t) ** 2 + sheer * 0.25 * clamp(1 - t * 3, 0, 1) ** 2;
  const at = (u, f, s, inn = 0) => { const t = clamp(u / L + 0.5, 0, 1), k = kb(t), w = wide(t) * (f < 0 ? lerp(1, 0.5, -f) : 1) * (k > 0 ? lerp(1, lerp(0.7, 1, clamp(f, 0, 1)), k) : 1); return [u + rake * k * k * (f < 0 ? f * 0.6 : f) - rake * k * k, f < 0 ? dr * f : f * top(t), s * Math.max(0.006, w - inn)]; };
  const U = [u0]; for (let i = 0; i <= n; i++) { const t = i / n, e = t < 0.5 ? t : 0.5 + (1 - (1 - (t - 0.5) * 2) ** 1.5) / 2, u = lerp(-L / 2, L / 2, e); if (u > u0 + 0.02 && u < u1 - 0.02) U.push(u); } U.push(u1);
  const by = new Map(), q = (c, l) => { if (!by.has(c)) by.set(c, []); by.get(c).push(l); }, sunk = o.sunk ?? 0.12, fd = (u) => 1 - sunk / top(clamp(u / L + 0.5, 0, 1));
  const cap = (u, s, c0) => { for (const [a, b, c] of o.paint) q(c0 || c, s < 0 ? [at(u, a, -1), at(u, a, 1), at(u, b, 1), at(u, b, -1)] : [at(u, a, 1), at(u, a, -1), at(u, b, -1), at(u, b, 1)]); };
  for (let i = 0; i + 1 < U.length; i++) {
    const a = U[i], b = U[i + 1];
    for (const [f, g, c] of o.paint) { q(c, [at(a, f, 1), at(b, f, 1), at(b, g, 1), at(a, g, 1)]); q(c, [at(b, f, -1), at(a, f, -1), at(a, g, -1), at(b, g, -1)]); }
    q(o.paint[0][2], [at(a, -1, -1), at(b, -1, -1), at(b, -1, 1), at(a, -1, 1)]); q(o.deck || 0x9b8d74, [at(a, fd(a), 1), at(b, fd(b), 1), at(b, fd(b), -1), at(a, fd(a), -1)]);
    if (sunk > 0) { const e = 0.02, c = o.paint[o.paint.length - 1][2]; q(c, [at(b, fd(b), 1, e), at(a, fd(a), 1, e), at(a, 1, 1, e), at(b, 1, 1, e)]); q(c, [at(a, fd(a), -1, e), at(b, fd(b), -1, e), at(b, 1, -1, e), at(a, 1, -1, e)]); }
  }
  cap(u0, -1, u0 > -L / 2 + 0.01 ? 0x5a4a44 : 0); if (u1 < L / 2 - 0.01) cap(u1, 1, 0x5a4a44);
  for (const [c, l] of by) S.add(c, quads(l));
  return { at, top: (u) => top(clamp(u / L + 0.5, 0, 1)) };
}
const rail = (S, x0, x1, w, y, c = 'white', h = 0.2) => { for (const s of [-1, 1]) { S.box(c, x1 - x0, 0.016, 0.016, (x0 + x1) / 2, y + h, s * w); S.box(c, x1 - x0, 0.01, 0.01, (x0 + x1) / 2, y + h * 0.5, s * w); for (let i = 0, n = Math.max(1, Math.round((x1 - x0) / 0.5)); i <= n; i++) S.box(c, 0.016, h, 0.016, lerp(x0, x1, i / n), y, s * w); } };
/** A deck house with a band of windows all round. */
const house = (S, x0, x1, w, y, h, c = 'white', g = 'glass', roof = c) => { const m = (x0 + x1) / 2, l = x1 - x0; S.box(c, l, h, w * 2, m, y, 0); for (const s of [-1, 1]) for (let i = 0, n = Math.max(1, Math.round(l / 0.42)); i < n; i++) S.box(g, l / n * 0.72, h * 0.42, 0.012, x0 + (i + 0.5) * l / n, y + h * 0.42, s * (w + 0.004)); for (let i = 0, n = Math.max(2, Math.round(w / 0.24)); i < n; i++) S.box(g, 0.012, h * 0.42, w * 2 / n * 0.76, x1 + 0.004, y + h * 0.42, -w + (i + 0.5) * w * 2 / n); S.box(roof, l + 0.12, 0.035, w * 2 + 0.12, m, y + h, 0); };
const mast = (S, x, y, h, c = 'white') => { S.cyl(c, 0.012, 0.022, h, 5, x, y, 0, true); S.box(c, 0.02, 0.02, h * 0.5, x, y + h * 0.62, 0); S.box('steel', 0.03, 0.03, 0.26, x + 0.03, y + h * 0.5, 0); };

const BOATS = {
  sightseer: { L: 12, B: 2.5, H: 2.6, draw(S) { // (three decks, 50 m, for six hundred)
    hull(S, { L: 12, B: 2.5, D: 0.62, tran: 0.86, paint: [[-1, 0.14, 0x7a2a26], [0.14, 0.82, 'white'], [0.82, 1, 0x1f5a48]], deck: 0x55605c, sunk: 0.05 });
    house(S, -5.1, 3.6, 1.06, 0.56, 0.62); S.box(0x1f5a48, 8.7, 0.08, 2.14, -0.75, 0.6, 0); house(S, 1.4, 3.0, 0.7, 1.215, 0.6, 'white', 'glass', 0x1f5a48); rail(S, -5.1, 1.3, 1.08, 1.215); S.box(0xe8e6df, 5.4, 0.04, 2.3, -2.2, 1.95, 0); for (const u of [-4.8, -3.1, -1.4, 0.3]) for (const s of [-1, 1]) S.box('white', 0.03, 0.74, 0.03, u, 1.215, s * 1.05);
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) S.box(0x2f6f9e, 0.12, 0.14, 0.72, -4.6 + i * 0.42, 1.215, s * 0.52); S.cyl(0xc8442c, 0.2, 0.24, 0.7, 8, -0.6, 1.95, 0); S.cyl(0x1d1f22, 0.2, 0.2, 0.1, 8, -0.6, 2.62, 0); mast(S, 1.9, 1.85, 0.75); rail(S, 3.7, 5.0, 0.8, 0.6);
  } },
  dinner: { L: 11.5, B: 2.7, H: 2.6, draw(S) {
    hull(S, { L: 11.5, B: 2.7, D: 0.56, tran: 0.9, fine: 0.36, paint: [[-1, 0.15, 0x22303e], [0.15, 0.6, 'white'], [0.6, 0.72, 0x25507e], [0.72, 1, 'white']], deck: 0x7d7a72, sunk: 0.04 });
    for (const [x0, x1, w, y] of [[-5.2, 2.9, 1.2, 0.52], [-5.2, 2.3, 1.14, 1.13]]) { const l = x1 - x0; S.box('white', l, 0.58, w * 2 - 0.02, (x0 + x1) / 2, y, 0); for (const s of [-1, 1]) for (let i = 0, n = Math.round(l / 0.6); i < n; i++) S.box('glass', l / n * 0.88, 0.36, 0.012, x0 + (i + 0.5) * l / n, y + 0.14, s * w); S.box('glass', 0.012, 0.36, w * 1.8, x1 + 0.004, y + 0.14, 0); S.box('white', l + 0.2, 0.04, w * 2 + 0.16, (x0 + x1) / 2 + 0.06, y + 0.58, 0); }
    house(S, 0.6, 1.9, 0.62, 1.75, 0.5); rail(S, -5.1, 0.5, 1.12, 1.75); S.box(0xe8e6df, 3.1, 0.035, 2.0, -3.3, 2.35, 0); for (const u of [-4.7, -1.9]) for (const s of [-1, 1]) S.box('white', 0.03, 0.6, 0.03, u, 1.75, s * 0.94); mast(S, 1.2, 2.28, 0.6);
  } },
  ferry: { L: 7.6, B: 2.1, H: 2, draw(S) { ferryBoat(S, 0x1f3358, 0x1f3358); } }, // (the city's: 26 m, white over dark blue)
  ferry2: { L: 7, B: 2.1, H: 2, draw(S) { ferryBoat(S, 'white', 0x2f7aa8, 0.92); } },
  tug: { L: 7, B: 2.2, H: 2.6, draw(S) {
    hull(S, { L: 7, B: 2.2, D: 0.62, tran: 0.8, fine: 0.4, aft: 0.25, rake: 0.2, sheer: 0.42, paint: [[-1, 0.12, 0x6a2a22], [0.12, 0.85, 0x1c1e22], [0.85, 1, 0xb83a28]], deck: 0x6a4a3c, sunk: 0.14 }); house(S, -1.2, 1.7, 0.72, 0.5, 0.52, 0xb83a28, 'glass', 'white'); house(S, 0.1, 1.45, 0.6, 1.06, 0.46, 'white', 'glass', 0xb83a28); house(S, 0.45, 1.2, 0.42, 1.56, 0.4, 'white', 'glass', 0xb83a28);
    for (const s of [-1, 1]) S.cyl(0x1c1e22, 0.13, 0.15, 0.85, 8, -0.75, 1.02, s * 0.4); mast(S, 0.8, 2, 0.6); S.cyl(0x55605c, 0.16, 0.16, 0.42, 8, -2.2, 0.52, 0); S.add(0x1c1e22, new THREE.TorusGeometry(0.6, 0.12, 5, 9, Math.PI), 2.85, 0.62, 0, Math.PI / 2, Math.PI / 2); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) S.add(0x17181a, new THREE.TorusGeometry(0.11, 0.045, 4, 8), -2.6 + i * 0.75, 0.4, s * 1.13);
  } },
  barge: { L: 19, B: 4, H: 1.6, draw(S) {
    hull(S, { L: 19, B: 4, D: 0.85, fine: 0.09, aft: 0.05, tran: 0.94, rake: 0.8, sheer: 0.1, n: 10, paint: [[-1, 0.3, 0x7a3428], [0.3, 1, 0x2a2c30]], deck: 0x7d4a38, sunk: 0.03 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { S.cyl(0x8f8a82, 0.2, 0.22, 0.12, 9, -6.6 + i * 2.5, 0.82, s * 1.05); S.limb(0xc9b13a, [-6.6 + i * 2.5, 0.94, s * 0.2], [-6.6 + i * 2.5, 0.94, s * 1.6], 0.03, 0.03, 4); }
    for (const z of [-0.2, 0, 0.2]) S.limb(0xb9b4aa, [-7.6, 0.96, z], [6.8, 0.96, z], 0.05, 0.05, 5); S.box(0xc9b13a, 0.5, 0.5, 1.7, 0.4, 0.82, 0); S.limb(0xc9b13a, [0.4, 1.3, 0], [0.4, 2.2, 0], 0.06, 0.05, 5); S.limb(0xc9b13a, [0.4, 2.2, 0], [2.2, 1.9, 0.9], 0.05, 0.03, 5); house(S, -8.6, -7.6, 0.8, 0.82, 0.5, 'white'); rail(S, -8.8, 7.4, 1.86, 0.84, 0xc9b13a);
  } },
  yacht: { L: 4.6, B: 1.2, H: 1.3, draw(S) { hull(S, { L: 4.6, B: 1.2, D: 0.42, tran: 0.85, fine: 0.45, rake: 0.4, n: 9, paint: [[-1, 0.12, 0x22303e], [0.12, 1, 'white']], deck: 0xb79a72, sunk: 0.05 }); house(S, -1.3, 0.85, 0.44, 0.38, 0.34); house(S, -0.9, 0.2, 0.36, 0.75, 0.26, 'white', 'glass'); rail(S, 0.9, 1.7, 0.3, 0.4, 'chrome', 0.13); mast(S, -0.6, 1.04, 0.3); S.box(0x9b7f58, 0.55, 0.02, 0.9, -1.75, 0.4, 0); } },
  sloop: { L: 3.4, B: 0.9, H: 4, draw(S) { hull(S, { L: 3.4, B: 0.9, D: 0.3, tran: 0.6, fine: 0.5, rake: 0.35, n: 8, paint: [[-1, 0.15, 0x7a2a26], [0.15, 0.85, 'white'], [0.85, 1, 0x25507e]], deck: 0xb79a72, sunk: 0.03 }); S.box('white', 1.1, 0.13, 0.44, 0.1, 0.3, 0); S.cyl('chrome', 0.012, 0.02, 3.7, 5, 0.35, 0.3, 0, true); S.limb(0xe8e6df, [0.3, 0.62, 0], [-1.1, 0.6, 0], 0.06, 0.045, 5); for (const p of [[1.6, 0.36, 0], [-1.6, 0.32, 0], [0.3, 0.3, 0.42], [0.3, 0.3, -0.42]]) S.limb('steel', [0.35, 3.9, 0], p, 0.005, 0.005, 3); } },
  schooner: { L: 7.4, B: 1.6, H: 6, draw(S) { // (two masts, all sail set)
    hull(S, { L: 7.4, B: 1.6, D: 0.5, tran: 0.55, fine: 0.5, rake: 0.75, sheer: 0.3, paint: [[-1, 0.14, 0x7a2a26], [0.14, 0.82, 0x22303e], [0.82, 1, 'cream']], deck: 0xb79a72, sunk: 0.09 }); S.box('white', 1.6, 0.18, 0.66, -0.4, 0.42, 0); S.box('white', 0.8, 0.16, 0.5, 1.5, 0.42, 0); S.limb(0xc9a26a, [3.0, 0.7, 0], [4.6, 0.98, 0], 0.045, 0.025, 6);
    const M = [[1.15, 5.0], [-0.95, 5.7]]; for (const [x, h] of M) S.limb(0xc9a26a, [x, 0.4, 0], [x - 0.12, h, 0], 0.055, 0.025, 6); S.limb(0xc9a26a, [1.1, 0.92, 0], [-0.75, 0.9, 0.16], 0.03, 0.03, 5); S.limb(0xc9a26a, [-1.0, 0.92, 0], [-3.5, 0.95, 0.24], 0.035, 0.03, 5); S.limb(0xc9a26a, [1.06, 3.6, 0], [-0.3, 4.4, 0.2], 0.025, 0.02, 5); S.limb(0xc9a26a, [-1.04, 4.0, 0], [-2.9, 4.9, 0.3], 0.025, 0.02, 5);
    S.add(0xefe9da, quads(both([[[-0.72, 0.98, 0.2], [1.06, 0.98, 0.03], [1.04, 3.58, 0.03], [-0.3, 4.36, 0.24]], [[-3.4, 1.02, 0.3], [-1.06, 0.98, 0.03], [-1.08, 3.96, 0.03], [-2.85, 4.86, 0.36]], [[1.5, 1.0, 0.2], [3.1, 0.86, 0.02], [1.18, 4.0, 0.04]], [[2.7, 1.1, 0.22], [4.45, 1.02, 0.02], [1.14, 4.6, 0.04]]]))); for (const [x, h] of M) for (const s of [-1, 1]) S.limb('steel', [x - 0.1, h - 0.6, 0], [x, 0.5, s * 0.78], 0.006, 0.006, 3);
  } },
};
function ferryBoat(S, c, trim, k = 1) {
  const a = new Skin(); for (const s of [-1, 1]) { const h = new Skin(); hull(h, { L: 7.6, B: 0.72, D: 0.62, tran: 0.95, fine: 0.4, rake: 0.5, n: 8, paint: [[-1, 0.14, 0x1c1e22], [0.14, 1, c]], deck: 0xe8e6df, sunk: 0 }); for (const g of h.list) { g.translate(0, 0, s * 0.68); a.list.push(g); } }
  a.box(c, 6.4, 0.3, 1.5, -0.6, 0.34, 0); a.box(0xd9d9d2, 6.9, 0.03, 2.06, -0.32, 0.63, 0); house(a, -2.6, 2.3, 0.94, 0.65, 0.56, 'white', 'glass'); a.add('white', quads(both([[[2.3, 0.65, 0.94], [2.95, 0.65, 0.6], [2.3, 1.21, 0.9]], [[2.95, 0.65, -0.6], [2.3, 0.65, -0.94], [2.3, 1.21, -0.9]], [[2.95, 0.65, 0.6], [2.95, 0.65, -0.6], [2.3, 1.21, -0.9], [2.3, 1.21, 0.9]]]))); a.box(trim, 4.9, 0.06, 1.9, -0.15, 0.69, 0);
  house(a, 0.7, 1.8, 0.62, 1.245, 0.46, 'white', 'glass'); rail(a, -3.4, 0.6, 0.94, 1.245); a.box('white', 1.0, 0.035, 1.9, -3.0, 1.21, 0); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) a.box(trim, 0.1, 0.13, 0.6, -2.9 + i * 0.44, 1.245, s * 0.45); a.box('white', 1.9, 0.03, 1.8, -0.4, 1.78, 0); for (const u of [-1.2, 0.4]) for (const s of [-1, 1]) a.box('white', 0.03, 0.54, 0.03, u, 1.245, s * 0.85); mast(a, 1.1, 1.74, 0.5);
  for (const g of a.list) { if (k !== 1) g.scale(k, 1, 1); S.list.push(g); }
}

/** The water a boat leaves white behind it: one picture for them all. */
function wakes(scene, n) {
  const C = document.createElement('canvas'); C.width = 128; C.height = 64; const x = C.getContext('2d');
  for (let i = 0; i < 900; i++) { const t = rnd(i * 1.7), s = rnd(i * 2.9) < 0.5 ? -1 : 1, arm = rnd(i * 4.1) < 0.6, v = arm ? s * (3 + 25 * t + (rnd(i * 5.3) - 0.5) * 6) : (rnd(i * 7.7) - 0.5) * (12 + 10 * t); x.fillStyle = `rgba(255,255,255,${(arm ? 0.24 : 0.34) * (1 - t) ** 1.2})`; x.beginPath(); x.ellipse(122 - 118 * t, 32 + v, 2 + 4 * rnd(i), 1 + 1.6 * rnd(i * 3), 0, 0, 7); x.fill(); }
  const T = new THREE.CanvasTexture(C); T.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: T, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(-0.5, 0, 0);
  const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.renderOrder = 1; im.name = 'wakes'; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im;
}
/** A line through points, sampled every unit or so: at(s) -> [x, z, dx, dz]. */
function course(P) {
  const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.max(8, Math.round(c.getLength() / 3)), A = c.getSpacedPoints(n), L = c.getLength(), q = [0, 0, 1, 0];
  return { L, at(s) { const t = clamp(s / L, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)), k = t - i, a = A[i], b = A[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q[0] = a.x + (b.x - a.x) * k; q[1] = a.z + (b.z - a.z) * k; q[2] = (b.x - a.x) / l; q[3] = (b.z - a.z) / l; return q; } };
}
const near = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/** Every boat of one kind is one draw. moor: it lies there. sail: up and down a line, keeping right; at its ends it lies a while and turns. */
class Fleet {
  constructor(c) { this.c = c; this.boats = []; }
  kind(k) { return this.c.lite ? { dinner: 'sightseer', ferry2: 'ferry', sloop: 'yacht' }[k] || k : k; }
  moor(k, x, z, ry) { if (this.c.inRingBox(x, z, 6, 6)) return; this.boats.push({ k: this.kind(k), x, z, ry, sink: -1, ph: this.boats.length * 1.9 }); }
  sail(k, line, speed, from, o = {}) { this.boats.push({ k: this.kind(k), line, speed, s: from * line.L, dir: o.back ? -1 : 1, off: o.off ?? 3, lie: o.lie ?? 4, ahead: o.ahead || 0, wait: 0, turn: 0, side: o.back ? -1 : 1, x: 0, z: 0, ry: 0, sink: -1, ph: this.boats.length * 2.3 }); }
  build() {
    const { scene, world: W, splash, animators, lite } = this.c, by = {}, d = new THREE.Object3D(), tilt = new THREE.Matrix4(), off = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const b of this.boats) (by[b.k] ||= []).push(b);
    for (const [k, list] of Object.entries(by)) {
      const S = new Skin(); BOATS[k].draw(S); const im = new THREE.InstancedMesh(S.geometry(), skin(), list.length); im.name = 'boats ' + k; im.castShadow = !lite; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); fewSeen(this.c, im, Math.max(BOATS[k].L, BOATS[k].H), 150 + 22 * BOATS[k].L); list.forEach((b, i) => { b.im = im; b.i = i; b.K = BOATS[k]; });
    }
    const moving = this.boats.filter((b) => b.line), wake = lite || !moving.length ? null : wakes(scene, moving.length); moving.forEach((b, i) => { b.w = i; }); if (wake) fewSeen(this.c, wake, 16, 260);
    const pose = (b, t) => {
      if (b.sink > 5) { b.im.setMatrixAt(b.i, off); return; }
      const r = clamp(b.sink / 1.3, 0, 1), down = clamp((b.sink - 1.3) / 3.4, 0, 1) ** 1.5 * (b.K.H + 0.8); d.position.set(b.x, SEA + (b.sink < 0 ? Math.sin(t * 1.1 + b.ph) * 0.035 : -down), b.z); d.rotation.set(0, b.ry, 0); d.updateMatrix(); tilt.makeRotationX(b.sink < 0 ? Math.sin(t * 0.8 + b.ph * 1.3) * 0.02 : (1 - (1 - r) ** 2) * (b.i % 2 ? 1.3 : -1.3)); d.matrix.multiply(tilt); b.im.setMatrixAt(b.i, d.matrix);
    };
    const smash = (b) => { if (b.sink >= 0) return; b.sink = 0; splash?.burst(b.x, b.z, lite ? 10 : 26); W.onCarDestroyed?.(); W.onBoatSunk?.(b.x, b.z); if (b.K.L > 6) W.shake?.(0.25, 0.3); };
    /** Does something r wide at (x, z) touch it? */
    const hit = (b, x, z, r) => { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > b.K.L + r || Math.abs(dz) > b.K.L + r) return false; const c = Math.cos(b.ry), s = Math.sin(b.ry); return Math.abs(dx * c - dz * s) < b.K.L / 2 + r && Math.abs(dx * s + dz * c) < b.K.B / 2 + r; };
    W.fellHooks?.push((x, z, r) => { for (const b of this.boats) if (b.sink < 0 && hit(b, x, z, r)) smash(b); });
    for (const b of this.boats) if (b.line) { const [x, z, dx, dz] = b.line.at(b.s + b.ahead * b.dir); b.ry = Math.atan2(-dz * b.dir, dx * b.dir); b.x = x - dz * b.off * b.dir; b.z = z + dx * b.off * b.dir; }
    for (const b of this.boats) pose(b, 0);
    let beat = 0, late = 0, unseen = 0; const ims = [...new Set(this.boats.map((b) => b.im))];
    animators.push({ update: (dt, t) => {
      late += dt; if (++unseen % 4 && !ims.some((im) => im.visible)) return; dt = Math.min(late, 0.1); late = 0; // (none in the picture: every fourth frame, the four together)
      const kp = W.kaijuPos, tr = W.tread ?? 1, R = tr < 1 ? 0.5 + tr : 2.6; beat = (beat + 1) % 3; const touched = new Set();
      for (const b of this.boats) {
        if (b.sink > 5) continue;
        if (b.sink >= 0) { const a = b.sink; b.sink += dt; if (a < 1.3 && b.sink >= 1.3) splash?.burst(b.x, b.z, lite ? 5 : 12, 0.6, false); }
        else if (b.line) {
          const l = b.line; let v = 0;
          if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) b.turn = 1e-3; }
          else if (b.turn > 0) { b.turn = Math.min(1, b.turn + dt / 5); b.side = b.dir * Math.cos(b.turn * Math.PI); if (b.turn === 1) { b.turn = 0; b.dir = -b.dir; b.side = b.dir; } }
          else { const left = b.dir > 0 ? l.L - b.s : b.s; v = b.speed * clamp(Math.min(left, l.L - left + 1) / 14, 0.12, 1); b.s += v * b.dir * dt; if (left < 0.4) b.wait = b.lie; }
          const [x, z, dx, dz] = l.at(b.s + b.ahead * b.dir); b.x = x - dz * b.off * b.side; b.z = z + dx * b.off * b.side; const want = Math.atan2(-dz * b.dir, dx * b.dir) + b.turn * Math.PI; b.ry += near(b.ry, want) * Math.min(1, dt * 2.5); b.v = v;
        } else if (b.i % 3 !== beat) { if (kp && (kp.y || 0) < 6 && hit(b, kp.x, kp.z, R)) smash(b); continue; }
        if (b.sink < 0 && kp && (kp.y || 0) < 6 && hit(b, kp.x, kp.z, R)) smash(b);
        pose(b, t); touched.add(b.im);
        if (wake && b.line) { const k = b.sink >= 0 ? 0 : clamp((b.v || 0) / 3, 0, 1.2), n = b.K.L; if (b.k === 'barge' || k < 0.05) wake.setMatrixAt(b.w, off); else { d.position.set(b.x + Math.cos(b.ry) * n * 0.38, SEA + 0.045, b.z - Math.sin(b.ry) * n * 0.38); d.rotation.set(0, b.ry, 0); d.scale.set(n * (1 + 1.5 * k), 1, b.K.B * 2 + n * 0.5 * k); d.updateMatrix(); wake.setMatrixAt(b.w, d.matrix); d.scale.set(1, 1, 1); } }
      }
      for (const im of touched) im.instanceMatrix.needsUpdate = true; if (wake) wake.instanceMatrix.needsUpdate = true;
    } });
    return Object.keys(by).length + (wake ? 1 : 0);
  }
}

/** One length (u0 to u1) of a cruise ship L long, drawn about its own middle. c: its hull, stripe: a line round it, f: its funnel. */
function liner(o, u0, u1, lite) {
  const S = new Skin(), { L, B, n } = o, D = 2.5, m = (u0 + u1) / 2, X = (u) => clamp(u, u0, u1), has = (u) => u >= u0 && u < u1;
  const bx = (c, a, b, y, h, w, z = 0) => { a = X(a); b = X(b); if (b - a > 0.02) S.box(c, b - a, h, w, (a + b) / 2, y, z); };
  const H = hull(S, { L, B, D, draft: 0.7, fine: 0.26, aft: 0.05, tran: 0.82, rake: 2.6, sheer: 0.9, n: lite ? 14 : 26, u0, u1, paint: [[-1, 0.1, 0x7a2a26], [0.1, 0.78, o.c], [0.78, 0.86, o.stripe], [0.86, 1, o.c]], deck: 0x8f8574, sunk: 0.1 });
  { const q = []; for (let u = -L / 2 + 2; u < L * 0.36; u += 0.62) if (has(u) && has(u + 0.3)) for (const f of [0.36, 0.56]) for (const s of [1, -1]) { const e = (p) => [p[0], p[1], p[2] + s * 0.012], a = [e(H.at(u, f, s)), e(H.at(u + 0.3, f, s)), e(H.at(u + 0.3, f + 0.09, s)), e(H.at(u, f + 0.09, s))]; q.push(s > 0 ? a : [a[1], a[0], a[3], a[2]]); } if (q.length) S.add('glass', quads(q)); }
  const x0 = -L / 2 + 1.2, x1 = L * 0.33, w = B - 0.5, h = 0.56; bx('white', x0 + 0.4, x1 + 0.9, D - 0.1, 0.8, w - 1.1); bx('glass', x0 + 0.4, x1 + 0.7, D + 0.12, 0.3, w - 1.08); // the promenade, set back behind the boats
  for (let i = 0; i < o.boats; i++) { const u = lerp(x0 + 3.5, x1 - 4, i / (o.boats - 1)); if (has(u)) for (const s of [-1, 1]) { S.ball(0xe06a24, 0.3, u, D + 0.42, s * (w / 2 - 0.2), 2.3, 0.75, 0.95, 7); S.box('white', 1.2, 0.05, 0.42, u, D + 0.4, s * (w / 2 - 0.2)); for (const e of [-0.55, 0.55]) S.limb('white', [u + e, D + 0.72, s * (w / 2 - 0.55)], [u + e, D + 0.66, s * (w / 2 - 0.08)], 0.03, 0.03, 4); } }
  for (let i = 0; i < n; i++) { const a = X(x0 + Math.max(0, i - 2) * 0.55), b = X(x1 - i * 0.42 - (i > n - 3 ? 1.2 : 0)), y = D + 0.76 + i * h; if (b - a < 0.05) continue; S.bar('whitewin', a, b, -w / 2 + 0.16, w / 2 - 0.16, y, y + h, { n: Math.max(1, Math.round((b - a) / 0.55)), nd: 12, m: 1, top: i === n - 1 ? 0xb79a72 : 'white' }); S.box('white', b - a, 0.05, w, (a + b) / 2, y - 0.02, 0); for (const s of [-1, 1]) S.box('glasslt', b - a, 0.17, 0.014, (a + b) / 2, y + 0.03, s * (w / 2 - 0.02)); }
  const T = D + 0.76 + n * h, br = x1 - (n - 4) * 0.42; if (has(br)) { S.box('white', 1.1, 0.5, B + 0.7, X(br - 0.1), T - h * 3.5, 0); S.box('glass', 0.03, 0.24, B + 0.6, X(br - 0.1) + 0.56, T - h * 3.5 + 0.18, 0); }
  bx('white', -L * 0.22, L * 0.08, T, 0.7, w - 2.4); bx('glass', -L * 0.215, L * 0.075, T + 0.18, 0.34, w - 2.36); bx(0x7fb8c8, L * 0.1, L * 0.145, T + 0.02, 0.05, 1.5); bx(0x7fb8c8, L * 0.16, L * 0.19, T + 0.02, 0.05, 1.5); bx('glasslt', x0 + 3.4, x1 - 5.2, T, 0.26, 0.03, w / 2 - 0.2); bx('glasslt', x0 + 3.4, x1 - 5.2, T, 0.26, 0.03, -w / 2 + 0.2);
  const f = -L * 0.12; if (has(f)) { const q = [[-1.7, 0], [1.5, 0], [0.6, 2.4], [-2.3, 2.1]], P = (z) => q.map(([u, y]) => [f + u, T + 0.7 + y, z]), a = P(0.75), b = P(-0.75); S.add(o.f, quads([a, [...b].reverse(), [b[0], a[0], a[3], b[3]], [a[1], b[1], b[2], a[2]]])); S.add(0x1d1f22, quads([[a[3], a[2], b[2], b[3]]])); S.box(o.stripe, 2.9, 0.16, 1.54, f - 0.1, T + 1.6, 0); for (const u of [-1.6, -0.9]) S.cyl(0x1d1f22, 0.13, 0.13, 0.5, 7, f + u, T + 2.8, 0); }
  const k = L * 0.2; if (has(k)) { S.limb('white', [k, T, 0], [k - 0.3, T + 2.1, 0], 0.09, 0.05, 6); S.box('white', 0.5, 0.05, 1.3, k - 0.2, T + 1.4, 0); for (const s of [-1, 1]) S.ball('white', 0.3, k - 1.6, T + 0.34, s * 1.5, 1, 1, 1, 9); } if (o.slide && has(-L * 0.27)) { for (let i = 0; i < 9; i++) { const g = (j) => [-L * 0.27 + Math.cos(j * 0.8) * 0.9, T + 1.9 - j * 0.2, Math.sin(j * 0.8) * 1.3]; S.limb(i % 2 ? 0xe8b23a : 0x2f8fc0, g(i), g(i + 1), 0.11, 0.11, 6); } S.box('white', 0.4, 1.9, 0.4, -L * 0.27, T, 0); }
  for (const g of S.list) g.translate(-m, SEA, 0); return [S, m, T + 1];
}

/** Lightship No. 115 (1929), once off the Frying Pan Shoals: 40 m, red, her name in white. */
function fryingPan(S) {
  const H = hull(S, { L: 8.14, B: 1.9, D: 0.78, draft: 0.5, tran: 0.45, fine: 0.4, aft: 0.25, rake: 0.3, sheer: 0.3, paint: [[-1, 0.1, 0x2a2c30], [0.1, 1, 0xb8302a]], deck: 0x8f7a5c, sunk: 0.1 });
  for (const s of [1, -1]) S.sign('FRYING PAN', 'red', 0.42, -0.4, 0.22, s * (H.at(-0.4, 0.6, 1)[2] + 0.015), s > 0 ? 0 : Math.PI, { w: 3.2 });
  house(S, -1.5, 0.6, 0.55, 0.68, 0.42); house(S, 0.9, 1.7, 0.46, 0.68, 0.7, 'white'); S.cyl(0xd9b26a, 0.2, 0.22, 0.95, 9, -0.5, 1.1, 0); S.cyl(0x1d1f22, 0.2, 0.2, 0.12, 9, -0.5, 2.0, 0); for (const x of [2.1, -2.3]) { S.cyl(0xd9b26a, 0.05, 0.075, 2.5, 7, x, 0.7, 0, true); S.cyl('white', 0.14, 0.14, 0.05, 9, x, 3.1, 0); S.cyl('glasslt', 0.11, 0.11, 0.24, 9, x, 3.15, 0); S.cyl(0x1d1f22, 0.03, 0.13, 0.12, 9, x, 3.39, 0); } for (const s of [-1, 1]) S.ball('white', 0.16, -1.9, 0.86, s * 0.6, 2.6, 0.8, 1, 6);
}
/** The fireboat John J. Harvey (1931): 40 m, eight monitors that throw 70 tons of water a minute. */
function harvey(S) {
  hull(S, { L: 7.95, B: 1.72, D: 0.62, tran: 0.6, fine: 0.36, aft: 0.2, rake: 0.25, sheer: 0.34, paint: [[-1, 0.1, 0x2a2c30], [0.1, 0.82, 0xa8261f], [0.82, 1, 'white']], deck: 0x7a4234, sunk: 0.1 }); house(S, -1.9, 1.3, 0.5, 0.52, 0.42, 0xa8261f, 'glass', 'cream'); house(S, 0.5, 1.35, 0.4, 0.97, 0.46, 'white', 'glass', 0xa8261f); for (const x of [-0.3, -1.1]) { S.cyl(0xd9b26a, 0.13, 0.15, 0.62, 8, x, 0.97, 0); S.cyl(0x1d1f22, 0.13, 0.13, 0.1, 8, x, 1.57, 0); }
  const gun = (x, y, z, a) => { S.cyl(0xa8261f, 0.06, 0.09, 0.16, 7, x, y, z); S.ball(0x7f9a86, 0.07, x, y + 0.2, z, 1, 1, 1, 6); S.limb(0x7f9a86, [x, y + 0.2, z], [x + 0.36, y + 0.42, z + a], 0.045, 0.028, 6); }; for (const s of [-1, 1]) { gun(2.1, 0.62, s * 0.3, s * 0.1); gun(-2.6, 0.55, s * 0.35, s * 0.1); gun(-0.7, 0.98, s * 0.36, s * 0.22); } gun(0.95, 1.46, 0, 0); mast(S, 0.6, 1.45, 1.1, 0xd9b26a);
}
/** USS Growler (1958): 97 m; two hangars for its Regulus missiles are the hump of its bow. */
function growler(S) {
  const c = 0x2b2e31, d = 0x3a3d40; S.add(c, new THREE.CylinderGeometry(0.78, 0.78, 13.2, 14), -0.6, -0.12, 0, 0, 0, Math.PI / 2); S.add(c, new THREE.ConeGeometry(0.78, 3.2, 14), 7.6, -0.12, 0, 0, 0, -Math.PI / 2); S.add(c, new THREE.ConeGeometry(0.78, 3.0, 14), -8.7, -0.12, 0, 0, 0, Math.PI / 2);
  S.box(d, 14.4, 0.22, 0.86, -0.7, 0.5, 0); for (const s of [-1, 1]) { S.add(c, new THREE.CylinderGeometry(0.4, 0.4, 4.6, 12), 4.9, 0.55, s * 0.42, 0, 0, Math.PI / 2); S.add(c, new THREE.SphereGeometry(0.4, 12, 6), 7.2, 0.55, s * 0.42); S.add(d, new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), 2.65, 0.55, s * 0.42, 0, 0, Math.PI / 2); }
  { const P = [[-1.5, 0.17], [-0.9, 0.24], [0.4, 0.26], [1.1, 0.16], [1.3, 0.02]], l = []; for (let i = 0; i + 1 < P.length; i++) for (const s of [1, -1]) { const [a, w] = P[i], [b, v] = P[i + 1], q = [[a, 0.7, s * w], [b, 0.7, s * v], [b, 1.95, s * v], [a, 1.95, s * w]]; l.push(s > 0 ? q : [...q].reverse()); } l.push([[-1.5, 0.7, -0.17], [-1.5, 0.7, 0.17], [-1.5, 1.95, 0.17], [-1.5, 1.95, -0.17]]); for (let i = 0; i + 1 < P.length; i++) { const [a, w] = P[i], [b, v] = P[i + 1]; l.push([[a, 1.95, w], [b, 1.95, v], [b, 1.95, -v], [a, 1.95, -w]]); } S.add(c, quads(l)); }
  for (const [x, h] of [[0.5, 0.9], [0.1, 0.7], [-0.4, 1.2]]) S.cyl(0x55585a, 0.03, 0.04, h, 6, x, 1.95, 0); for (const s of [-1, 1]) S.sign('577', 'dark', 0.4, -0.2, 1.15, s * 0.268, s > 0 ? 0 : Math.PI);
  S.box(0x8a857a, 1.6, 0.12, 0.3, 2.0, 0.72, 0); S.add('white', new THREE.CylinderGeometry(0.13, 0.13, 1.9, 9), 1.9, 1.06, 0, 0, 0, Math.PI / 2 - 0.12); S.add(0xc0392b, new THREE.ConeGeometry(0.13, 0.4, 9), 3.0, 1.2, 0, 0, 0, -Math.PI / 2 - 0.12); S.box(0x25507e, 0.4, 0.03, 1.0, 1.7, 1.03, 0); S.box(0x25507e, 0.34, 0.34, 0.03, 1.05, 1.0, 0); S.box('steel', 0.5, 0.05, 3.0, -4.6, 0.72, -1.4);
}
/** Concorde G-BOAD: 61.7 m long, her wing a curve from the nose to the engines. */
function concorde(S) {
  const W = 'white', y = 0.95; S.add(W, new THREE.CylinderGeometry(0.29, 0.29, 6.6, 12), 0.2, y, 0, 0, 0, Math.PI / 2); S.add(W, new THREE.ConeGeometry(0.29, 3.0, 12), -4.6, y + 0.06, 0, 0, 0, Math.PI / 2 - 0.05); S.add(W, new THREE.CylinderGeometry(0.17, 0.29, 1.4, 12), 4.2, y, 0, 0, 0, -Math.PI / 2); S.add(W, new THREE.ConeGeometry(0.17, 1.15, 12), 5.42, y - 0.09, 0, 0, 0, -Math.PI / 2 - 0.16);
  S.box('glass', 0.3, 0.09, 0.3, 4.55, y + 0.1, 0); for (const s of [-1, 1]) S.box('glass', 7.2, 0.035, 0.01, -0.1, y + 0.08, s * 0.286);
  const E = [[3.2, 0.24], [1.8, 0.5], [0.6, 0.85], [-0.6, 1.35], [-1.7, 1.95], [-2.7, 2.42], [-3.3, 2.5], [-3.6, 2.42]], l = []; for (let i = 0; i + 1 < E.length; i++) for (const s of [1, -1]) { const [a, w] = E[i], [b, v] = E[i + 1], hi = [[a, y - 0.12, 0], [a, y - 0.12, s * w], [b, y - 0.12, s * v], [b, y - 0.12, 0]], lo = hi.map((p) => [p[0], y - 0.2, p[2]]); l.push(s > 0 ? hi.slice().reverse() : hi, s > 0 ? lo : lo.slice().reverse(), ...both([[hi[1], hi[2], lo[2], lo[1]]])); } l.push(...both([[[-3.6, y - 0.2, -2.42], [-3.6, y - 0.2, 2.42], [-3.6, y - 0.12, 2.42], [-3.6, y - 0.12, -2.42]]])); S.add(W, quads(l));
  S.add(W, quads(both([[[-3.2, y + 0.2, 0.03], [-5.0, y + 0.2, 0.03], [-5.1, y + 1.4, 0.03], [-4.4, y + 1.4, 0.03]]]))); S.add(0xb22234, quads(both([[[-4.2, y + 0.62, 0.045], [-5.02, y + 0.62, 0.045], [-5.07, y + 0.98, 0.045], [-4.36, y + 0.98, 0.045]]]))); S.box(W, 1.7, 1.0, 0.05, -4.3, y + 0.15, 0);
  for (const s of [-1, 1]) { S.box(0xd0d0ca, 2.5, 0.26, 0.72, -2.7, y - 0.46, s * 1.05); S.box(0x1d1f22, 0.02, 0.2, 0.64, -1.44, y - 0.43, s * 1.05); for (const e of [-0.17, 0.17]) S.add(0x55585a, new THREE.CylinderGeometry(0.13, 0.15, 0.3, 9), -4.05, y - 0.33, s * 1.05 + e, 0, 0, Math.PI / 2); S.box('steel', 0.06, 0.6, 0.06, -1.1, y - 0.75, s * 0.7); S.add(0x17181a, new THREE.CylinderGeometry(0.12, 0.12, 0.2, 9), -1.1, y - 0.83, s * 0.7, 0, Math.PI / 2); } S.box('steel', 0.05, 0.7, 0.05, 3.3, y - 0.85, 0); S.add(0x17181a, new THREE.CylinderGeometry(0.09, 0.09, 0.16, 9), 3.3, y - 0.86, 0, 0, Math.PI / 2);
}

export function buildBoats(c) {
  const { lite } = c, Q = parkQuarter(c), F = new Fleet(c), WET = { onWater: true };
  // ---- ships that lie there ----
  const ship = (id, name, o, x, z, r, cuts) => cuts.slice(0, -1).forEach((a, i) => { const b = cuts[i + 1], [S, m, h] = liner(o, a, b, lite), [X, Z] = world(x, z, r, m, 0); Q.put(id + '_' + (i + 1), X, Z, r, [b - a - 0.05, o.B, h], S, { ...WET, land: id, name, hp: 190, tint: 0xd9dcdc }); });
  ship('cruise_ship_88', 'Cruise ship', { L: 58, B: 7.4, n: 10, boats: 13, c: 'white', stripe: 0x2a6fa8, f: 0x25507e, slide: true }, -280.5, -122.2, GRID, [-29, -10, 9, 29]); ship('cruise_ship_90', 'Cruise ship', { L: 47, B: 6.2, n: 7, boats: 9, c: 0x22324e, stripe: 'cream', f: 0xb8302a }, -266.1, -146.7, GRID, [-23.5, -8, 7, 23.5]);
  const old = (id, name, x, z, r, box, draw, o = {}, y = SEA) => { const S = new Skin(); draw(S); for (const g of S.list) g.translate(0, y, 0); Q.put(id, x, z, r, box, S, { one: lite || !!o.one, ...WET, name, hp: 40, ...o }); };
  old('lightship_frying_pan', 'Lightship Frying Pan', -443.76, 208.67, -0.57, [8.2, 1.9, 2.6], fryingPan, { tint: 0xb8302a }); old('fireboat_john_j_harvey', 'Fireboat John J. Harvey', -452.67, 203.6, 2.72 + Math.PI, [7.9, 1.7, 1.8], harvey, { tint: 0xa8261f }); old('uss_growler', 'USS Growler', -284.4, -78.86, 2.68, [19, 1.6, 2], growler, { tint: 0x2b2e31, hp: 70 }); old('concorde', 'Concorde G-BOAD', -317.45, -92.55, -0.337, [11.6, 3.2, 1.9], concorde, { tint: 0xe6e8ea, hp: 34, onWater: undefined, one: true }, 0.8);

  // ---- boats at their piers ----
  { const P = frame(-330.65, -38.16, -0.51), D = frame(-344.4, -13.6, -0.51); for (const [k, f, u, v, t] of [['sightseer', P, -9, -4.3, 0], ['sightseer', P, 5, -4.3, 0], ['sightseer', P, -4, 4.3, Math.PI], ['dinner', D, -8, -4.3, Math.PI], ['dinner', D, 3.5, 4.4, Math.PI]]) F.moor(k, ...f(u, v), -0.51 + t); }
  { const P = frame(-355, 18.7, -2.08); for (const [k, u] of [['ferry2', 5.2], ['ferry2', -3.4]]) F.moor(k, ...P(u, 6.6), -2.08 - Math.PI / 2); } // (bow to the slips of the ferry terminal)
  for (const [k, x, z, r] of [['yacht', -447, 299.6, -0.14], ['sloop', -453, 291.6, 3.0], ['yacht', -458, 296.4, -0.14], ['sloop', -446.5, 316.4, 1.43], ['yacht', -450.5, 315.2, 1.43], ['sloop', -454, 315.5, 1.43], ['yacht', -458, 316, 1.43], ['sloop', -447.5, 323.5, -1.71], ['yacht', -451.5, 322.4, -1.71], ['yacht', -456, 321.6, -1.71], ['yacht', -450, 339, 1.43], ['sloop', -453.6, 338, 1.43], ['yacht', -457.5, 338.5, 1.43], ['yacht', -452.6, 346.4, -1.71], ['sloop', -457, 347, -1.71], ['yacht', -446, 370.6, -0.14]]) F.moor(k, x, z, r);
  F.moor('sloop', 243.7, 321.5, -1.1); F.moor('sloop', 236.6, 334, -1.05); F.moor('yacht', 229.4, 346, -1.1);

  // ---- boats under way: the ferries' lines ----
  const lines = { lincoln: [[-532, -1], [-506, -25], [-471, -34], [-441, -32], [-410, -21], [-374, 6]], imperial: [[-372, 0], [-385, -19], [-393, -36], [-398, -56], [-398, -256], [-405, -282], [-419, -304], [-446, -327]], battery: [[-540, 410], [-487, 208], [-445, 49], [-430, 30], [-410, 21], [-378, 17]], down: [[-270, -430], [-345, -200], [-402, -60], [-440, 60], [-498, 200], [-512, 420]], out: [[-320, -430], [-405, -170], [-455, -50], [-505, 80], [-545, 240], [-556, 420]], lic: [[262, 400], [300, 361], [332, 346], [366, 307], [392, 296], [420, 288.5]], island: [[423, 281], [425, 262], [430, 243], [471, 187], [512, 121], [520, 60]], west: [[262, 425], [285, 315], [330, 246], [372, 179], [410, 122], [464, 49], [525, -35]] }, R = Object.fromEntries(Object.entries(lines).map(([k, p]) => [k, course(p)]));
  F.sail('ferry2', R.lincoln, 4.2, 0.3, { lie: 7 }); F.sail('ferry2', R.imperial, 4.4, 0.55, { lie: 7 }); F.sail('ferry2', R.imperial, 4.4, 0.1, { back: true, lie: 7 }); F.sail('ferry', R.battery, 4.4, 0.45, { lie: 6 }); F.sail('ferry', R.lic, 4, 0.35, { lie: 7, off: 1.4 }); F.sail('ferry', R.island, 4, 0.6, { lie: 6, off: 1.4 }); F.sail('ferry', R.west, 4.4, 0.6, { off: 4 });
  F.sail('sightseer', R.down, 3, 0.4, { off: 5 }); F.sail('sightseer', R.west, 2.8, 0.25, { back: true, off: 4 }); F.sail('schooner', R.out, 1.7, 0.52, { off: 7 }); F.sail('schooner', R.down, 1.6, 0.68, { back: true, off: 9 }); F.sail('yacht', R.out, 3.4, 0.3, { back: true, off: 5 }); F.sail('yacht', R.west, 3.6, 0.8, { off: 5 }); if (!lite) F.sail('dinner', R.down, 2.4, 0.2, { back: true, off: 6 });
  if (!lite) for (const [r, s, o] of [[R.out, 0.4, {}], [R.west, 0.42, { back: true, off: 3 }]]) { F.sail('tug', r, 1.9, s, { off: 3, ...o }); F.sail('barge', r, 1.9, s, { off: 3, ...o, ahead: 13.1 }); }
  const kinds = F.build(), { own } = Q.done();
  return { own: own + kinds };
}
