// What the parks, squares and piers of New York are furnished with, on nycKit.js's paint: roofs, urns, balustrades, plinths,
// pergolas, beasts of bronze, and the water their fountains throw. Units: .2 u a metre for houses, .34 for what a person uses.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Skin, skin, rnd, world } from './nycKit.js';
import { quads } from './museumCampus.js';

export const TAU = Math.PI * 2;
export const frame = (x0, z0, r) => Object.assign((u, v) => world(x0, z0, r, u, v), { x: x0, z: z0, r });

/** A hipped roof w by d (its eaves o out), h high, in pattern t, its foot's middle at (x, y, z). flat: a square of it left level on top. */
export function hip(S, t, w, d, h, x = 0, y = 0, z = 0, ry = 0, o = {}) {
  const P = new Skin(), e = o.eave ?? 0.12, a = w / 2 + e, b = d / 2 + e, k = o.flat || 0, r = Math.max(w - d, 0) / 2 + k, q = Math.max(d - w, 0) / 2 + k, n = o.n || Math.max(1, Math.round(w / 1.2)), m = o.m || 1, nd = Math.max(1, Math.round(d / 1.2));
  P.panel(t, [-a, 0, b], [a, 0, b], [r, h, q], [-r, h, q], n, m).panel(t, [a, 0, -b], [-a, 0, -b], [-r, h, -q], [r, h, -q], n, m).panel(t, [a, 0, b], [a, 0, -b], [r, h, -q], [r, h, q], nd, m).panel(t, [-a, 0, -b], [-a, 0, b], [-r, h, q], [-r, h, -q], nd, m);
  if (k) P.lid(o.top || 0x7f7c76, r * 2, q * 2, 0, h, 0);
  return S.take(P, ry, x, y, z);
}
/** A gabled roof, its ridge along x, w long and d across; the gables' faces in colour or pattern g. */
export function gableRoof(S, t, w, d, h, x = 0, y = 0, z = 0, ry = 0, g = 0x8a4c3c, e = 0.1) {
  const P = new Skin(), a = w / 2 + e, b = d / 2 + e, k = h * (1 + e / (d / 2)), n = Math.max(1, Math.round(w / 1.2));
  P.panel(t, [-a, h - k, b], [a, h - k, b], [a, h, 0], [-a, h, 0], n, 1).panel(t, [a, h - k, -b], [-a, h - k, -b], [-a, h, 0], [a, h, 0], n, 1);
  P.add(g, quads([[[w / 2, 0, d / 2], [w / 2, 0, -d / 2], [w / 2, h, 0]], [[-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-w / 2, h, 0]]]));
  P.add(0x6f665a, quads([[[-a, h - k, -b], [a, h - k, -b], [a, h, 0], [-a, h, 0]], [[a, h - k, b], [-a, h - k, b], [-a, h, 0], [a, h, 0]]]));
  return S.take(P, ry, x, y, z);
}
/** A roof of n sides to a point (or to a ring rt wide). */
export function cone(S, t, r, h, n, x, y, z, rt = 0, turn = 0) {
  const at = (i, R, Y) => [x + Math.cos(turn + i / n * TAU) * R, Y, z + Math.sin(turn + i / n * TAU) * R];
  for (let i = 0; i < n; i++) S.panel(t, at(i + 1, r, y), at(i, r, y), at(i, rt || 0.001, y + h), at(i + 1, rt || 0.001, y + h));
  return S;
}
/** A ring of n sides, r out to its corners, as [x, z] points. */
export const ngon = (n, r, turn = 0, x = 0, z = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(turn + i / n * TAU) * r, z + Math.sin(turn + i / n * TAU) * r]);
/** A basin: its rim r out, t thick, h high, and the water in it. */
export function basin(S, c, r, h, x = 0, z = 0, o = {}) {
  const n = o.n || 20, t = o.t || 0.12, y = o.y || 0;
  const L = [[r * (o.flare || 1), y, r, y + h * 0.85], [r + t * 0.35, y + h * 0.85, r + t * 0.35, y + h]], turn = Math.PI / n;
  const g = (r0, y0, r1, y1, out) => { const q = []; for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, b = turn + (i + 1) / n * TAU, P = [[x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1]]; q.push(out ? P : P.reverse()); } S.add(c, quads(q)); };
  for (const l of L) g(l[0], l[1], l[2], l[3], true);
  g(r + t * 0.35, y + h, r - t, y + h, true); g(r - t, y + h * 0.5, r - t, y + h, false);
  if (o.water !== null) S.add(o.water || 'water', new THREE.CircleGeometry(r - t + 0.01, n), x, y + h * 0.74, z, 0, -Math.PI / 2);
  return S;
}
/** An urn on its foot, h high in all. */
export function urn(S, c, h, x, y, z, flowers = true) {
  S.box(c, h * 0.5, h * 0.1, h * 0.5, x, y, z); S.cyl(c, h * 0.1, h * 0.18, h * 0.22, 8, x, y + h * 0.1, z, true); S.cyl(c, h * 0.38, h * 0.12, h * 0.4, 8, x, y + h * 0.3, z, true); S.cyl(c, h * 0.42, h * 0.4, h * 0.08, 8, x, y + h * 0.7, z);
  if (flowers) { S.ball(0x4c7034, h * 0.34, x, y + h * 0.82, z, 1, 0.6, 1, 6); for (let i = 0; i < 4; i++) S.ball([0xd8486a, 0xf0ece2][i % 2], h * 0.1, x + Math.cos(i * 1.6) * h * 0.22, y + h * 0.98, z + Math.sin(i * 1.6) * h * 0.22, 1, 1, 1, 4); }
  return S;
}
/** A stone balustrade from a to b, on y: balusters between plinth and handrail, a pier at each end. */
export function balustrade(S, c, a, b, y, h = 0.3, o = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, t = o.t || 0.12, n = Math.max(1, Math.round(l / (o.step || 0.16)));
  S.box(c, l, h * 0.2, t, mx, y, mz, ry).box(c, l, h * 0.18, t * 1.15, mx, y + h * 0.82, mz, ry);
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; S.cyl(c, t * 0.22, t * 0.34, h * 0.62, 5, a[0] + (b[0] - a[0]) * k, y + h * 0.2, a[1] + (b[1] - a[1]) * k, true); }
  if (o.piers !== false) for (const p of [a, b]) { S.box(c, t * 1.7, h * 1.08, t * 1.7, p[0], y, p[1], ry); S.box(c, t * 2.1, h * 0.12, t * 2.1, p[0], y + h * 1.08, p[1], ry); }
  return S;
}
/** A wall w long (along x), h high and d thick, with n round-headed openings ow wide whose arches spring at sp: solid, open right
 *  through. ring: a band of another colour round each arch. */
export function arcade(S, c, w, h, d, n, ow, sp, o = {}) {
  const P = new Skin(), K = o.seg || 8, bay = (w - (o.end || 0) * 2) / n, a = ow / 2, top = h, F = [], I = [], R = [], y0 = o.y || 0;
  const face = (q) => { F.push(q.map(([x, y]) => [x, y0 + y, d / 2]), q.map(([x, y]) => [x, y0 + y, -d / 2]).reverse()); };
  for (let i = 0; i < n; i++) {
    const m = -w / 2 + (o.end || 0) + (i + 0.5) * bay, l = i ? m - bay / 2 : -w / 2, r = i < n - 1 ? m + bay / 2 : w / 2;
    face([[l, 0], [m - a, 0], [m - a, top], [l, top]]); face([[m + a, 0], [r, 0], [r, top], [m + a, top]]);
    const at = (k, q = a) => [m - Math.cos(k / K * Math.PI) * q, sp + Math.sin(k / K * Math.PI) * q];
    I.push([[m - a, y0, d / 2], [m - a, y0, -d / 2], [m - a, y0 + sp, -d / 2], [m - a, y0 + sp, d / 2]], [[m + a, y0, -d / 2], [m + a, y0, d / 2], [m + a, y0 + sp, d / 2], [m + a, y0 + sp, -d / 2]]);
    for (let k = 0; k < K; k++) {
      const p = at(k), q = at(k + 1); face([p, q, [q[0], top], [p[0], top]]); I.push([[p[0], y0 + p[1], d / 2], [p[0], y0 + p[1], -d / 2], [q[0], y0 + q[1], -d / 2], [q[0], y0 + q[1], d / 2]]);
      if (o.ring) { const u = at(k, a + (o.band || 0.1)), v = at(k + 1, a + (o.band || 0.1)), b = [p, q, v, u], z = d / 2 + 0.012; R.push(b.map(([x, y]) => [x, y0 + y, z]), b.map(([x, y]) => [x, y0 + y, -z]).reverse()); }
    }
  }
  F.push([[w / 2, y0, d / 2], [w / 2, y0, -d / 2], [w / 2, y0 + h, -d / 2], [w / 2, y0 + h, d / 2]], [[-w / 2, y0, -d / 2], [-w / 2, y0, d / 2], [-w / 2, y0 + h, d / 2], [-w / 2, y0 + h, -d / 2]]);
  P.add(c, quads(F)); P.add(o.inner || c, quads(I)); if (R.length) P.add(o.ring, quads(R)); P.lid(o.top || c, w, d, 0, y0 + h, 0);
  return S.take(P, o.ry || 0, o.x || 0, 0, o.z || 0);
}
/** The plinth of a statue: two steps, a die with its name, a cornice. Returns how high its top is. */
export function plinth(S, c, w, d, h, name = '', o = {}) {
  const e = o.step ?? 0.14, y0 = e ? 0.12 : 0;
  if (e) S.box(o.foot || c, w + e * 4, 0.06, d + e * 4, 0, 0, 0).box(o.foot || c, w + e * 2, 0.06, d + e * 2, 0, 0.06, 0);
  const lum = (c >> 16 & 255) + (c >> 8 & 255) + (c & 255), warm = (c >> 16 & 255) - (c & 255) > 9; // (the die in courses of cut stone; the darkest granites are polished and plain)
  S.box(c, w * 1.08, h * 0.12, d * 1.08 + 0.02, 0, y0, 0); if (lum > 290) S.block(warm ? 'granite' : 'greystone', w * 0.94, h * 0.76, d * 0.94, 0, y0 + h * 0.12, 0, 0, { top: null }); else S.box(c, w * 0.94, h * 0.76, d * 0.94, 0, y0 + h * 0.12, 0); S.box(c, w * 1.1, h * 0.12, d * 1.1, 0, y0 + h * 0.88, 0);
  if (name) { const lines = name.split('/'), lh = Math.min(h * 0.2, 0.16); lines.forEach((t, i) => S.sign(t, o.ink || 'dark', lh, 0, y0 + h * 0.6 - i * lh * 1.15, d * 0.47 + 0.012, 0, { w: w * 0.84 })); }
  return y0 + h;
}
/** Beasts of bronze, facing +x, l long: { body, legs, neck, head, tail } in parts of l. kind: horse, dog, bear, cat, goat. */
export function beast(S, c, kind, l, x, y, z, ry = 0, o = {}) {
  const P = new Skin(), K = { horse: [0.62, 0.17, 0.42, 0.36, 0.3], dog: [0.6, 0.16, 0.26, 0.2, 0.2], bear: [0.7, 0.26, 0.2, 0.14, 0.24], cat: [0.72, 0.15, 0.2, 0.1, 0.17], goat: [0.58, 0.18, 0.3, 0.22, 0.17], lion: [0.62, 0.2, 0.28, 0.16, 0.24], boar: [0.7, 0.23, 0.22, 0.05, 0.28] }[kind], [bl, br, leg, neck, hr] = K.map((v) => v * l), up = leg + br * (o.low ? 0.5 : 1), st = o.stride ?? 0.12;
  P.ball(c, 1, 0, up, 0, bl * 0.58, br, br * 0.82, 8); P.ball(c, 1, bl * 0.34, up + br * 0.1, 0, br * 1.02, br * 1.06, br * 0.86, 6); P.ball(c, 1, -bl * 0.36, up + br * 0.06, 0, br * 1.0, br * 1.04, br * 0.88, 6);
  const nx = bl * 0.5 + neck * (kind === 'horse' ? 0.5 : 0.75), ny = up + neck * (kind === 'horse' ? 1 : 0.55) + br * 0.4;
  P.limb(c, [bl * 0.36, up + br * 0.3, 0], [nx, ny, 0], br * 0.78, br * 0.42, 6);
  P.limb(c, [nx - hr * 0.2, ny + hr * 0.1, 0], [nx + hr * 0.95, ny - hr * (kind === 'horse' ? 0.55 : 0.15), 0], hr * 0.42, hr * 0.22, 6);
  for (const s of [-1, 1]) { P.add(c, new THREE.ConeGeometry(hr * 0.13, hr * 0.4, 4), nx - hr * 0.1, ny + hr * 0.45, s * hr * 0.2); for (const [u, k] of [[bl * 0.34, 1], [-bl * 0.38, -1]]) { const f = s * k * st * l; P.limb(c, [u, up - br * 0.3, s * br * 0.5], [u + f * 0.6, up * 0.5, s * br * 0.55], br * 0.36, br * 0.2, 5); P.limb(c, [u + f * 0.6, up * 0.5, s * br * 0.55], [u + f * 0.4, 0, s * br * 0.55], br * 0.2, br * 0.17, 5); } }
  if (kind === 'horse') { P.limb(c, [-bl * 0.55, up + br * 0.4, 0], [-bl * 0.78, up * 0.45, 0], br * 0.26, br * 0.12, 5); P.limb(c, [bl * 0.34, up + br * 0.95, 0], [nx - hr * 0.25, ny + hr * 0.3, 0], br * 0.18, br * 0.14, 4); }
  else if (kind !== 'bear') P.limb(c, [-bl * 0.55, up + br * 0.4, 0], kind === 'dog' ? [-bl * 0.72, up + br * 1.7, 0] : [-bl * 0.95, up * 0.5, 0], br * 0.18, br * 0.1, 5);
  if (kind === 'goat') for (const s of [-1, 1]) P.limb(c, [nx, ny + hr * 0.4, s * hr * 0.16], [nx - hr * 0.7, ny + hr * 0.9, s * hr * 0.4], hr * 0.1, hr * 0.03, 4);
  return S.take(P, ry, x, y, z);
}
/** An eagle, wings half open, facing +x, h high. */
export function eagle(S, c, h, x, y, z, ry = 0, span = 1) {
  const P = new Skin(); P.ball(c, 1, 0, h * 0.42, 0, h * 0.2, h * 0.3, h * 0.18, 7); P.ball(c, 1, h * 0.14, h * 0.8, 0, h * 0.12, h * 0.11, h * 0.09, 6); P.add('gold', new THREE.ConeGeometry(h * 0.05, h * 0.14, 5), h * 0.28, h * 0.78, 0, 0, 0, -Math.PI / 2 - 0.3);
  P.limb(c, [-h * 0.1, h * 0.25, 0], [-h * 0.42, h * 0.04, 0], h * 0.13, h * 0.07, 5);
  for (const s of [-1, 1]) { P.limb(c, [h * 0.04, 0, s * h * 0.08], [0, h * 0.22, s * h * 0.09], h * 0.05, h * 0.08, 5); P.add(c, quads([[[h * 0.12, h * 0.62, s * h * 0.14], [h * 0.05, h * 0.98, s * h * 0.62 * span], [-h * 0.22, h * 0.55, s * h * 0.6 * span], [-h * 0.24, h * 0.18, s * h * 0.2]], [[h * 0.12, h * 0.62, s * h * 0.14], [h * 0.05, h * 0.98, s * h * 0.62 * span], [-h * 0.22, h * 0.55, s * h * 0.6 * span], [-h * 0.24, h * 0.18, s * h * 0.2]].reverse()])); }
  return S.take(P, ry, x, y, z);
}
/** A pergola from a to b: posts in pairs w apart, rafters over them, and what climbs there. */
export function pergola(S, a, b, w, h, o = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, ry = Math.atan2(-dz, dx), P = (t, v) => [a[0] + dx * t - dz * v, a[1] + dz * t + dx * v], n = Math.max(1, Math.round(l / (o.step || 1))), c = o.wood || 0x7a6248, p = o.post || 0x9a9284, y = o.y || 0;
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const [x, z] = P(l * i / n, s * w / 2); S.box(p, o.thick || 0.11, h, o.thick || 0.11, x, y, z, ry); }
  for (const s of [-1, 1]) { const [x, z] = P(l / 2, s * w / 2); S.box(c, l + 0.3, 0.07, 0.06, x, y + h, z, ry); }
  const m = Math.round(l / 0.28); for (let i = 0; i <= m; i++) { const [x, z] = P(l * i / m, 0); S.box(c, 0.04, 0.05, w + 0.36, x, y + h + 0.07, z, ry); }
  if (o.vine) { const G = [0x5d7f3e, 0x4c7034], k = Math.round(l * w * 1.6); for (let i = 0; i < k; i++) { const [x, z] = P(rnd(i * 3.1 + a[0]) * l, (rnd(i * 5.3 + a[1]) - 0.5) * (w + 0.2)); S.ball(i % 4 === 0 && o.vine > 1 ? 0xa58ac8 : G[i % 2], 0.17 + 0.1 * rnd(i), x, y + h + 0.13, z, 1, 0.5, 1, 5); } }
  return S;
}

/** The water of the fountains, all of a neighbourhood's in one draw: it rises and falls, and stops with the fountain it belongs to. */
export class Jets {
  constructor() { this.parts = []; this.list = []; this.n = 0; }
  /** f(j) draws the water of the fountain b that stands at (x, z). */
  of(b, x, z, f, r = 0) {
    const S = new Skin(), c = 'frit', j = {
      up(u, v, y, h, w = 0.02) { S.add(c, new THREE.CylinderGeometry(w * 1.9, w * 0.6, h, 5, 1, true), u, y + h / 2, v); for (let k = 0; k < 4; k++) S.ball(c, w * (0.8 + rnd(k + u * 9 + v) * 0.9), u + (rnd(k * 3 + u) - 0.5) * w * 5, y + h * (0.86 + 0.2 * rnd(k * 7 + v)), v + (rnd(k * 5 + v) - 0.5) * w * 5, 1, 1, 1, 4); return j; },
      /** From a to b, [x, y, z] each, h over the higher of them. */
      arc(a, b, h, w = 0.014) { const n = 6, top = Math.max(a[1], b[1]) + h, P = (t) => { const y0 = a[1], y1 = b[1], k = (top - y0), m = top - y1, tm = Math.sqrt(k) / (Math.sqrt(k) + Math.sqrt(m)), q = t < tm ? top - k * (1 - t / tm) ** 2 : top - m * ((t - tm) / (1 - tm)) ** 2; return [a[0] + (b[0] - a[0]) * t, q, a[2] + (b[2] - a[2]) * t]; }; for (let i = 0; i < n; i++) S.limb(c, P(i / n), P((i + 1) / n), w * (0.7 + i * 0.12), w * (0.82 + i * 0.12), 4); return j; },
      /** A sheet that falls from a bowl's edge all round. */
      veil(x0, z0, r0, y0, r1, y1, n = 16) { for (let i = 0; i < n; i++) { const a = i / n * TAU, p = [x0 + Math.cos(a) * r0, y0, z0 + Math.sin(a) * r0], q = [x0 + Math.cos(a) * r1, y1, z0 + Math.sin(a) * r1]; S.limb(c, p, q, 0.011, 0.02, 3); } return j; },
    };
    f(j); if (!S.list.length) return; this.list.push([b, S, x, z, r]);
  }
  build(scene, animators) {
    if (!this.list.length) return null;
    const parts = []; let at = 0;
    const G = this.list.map(([b, S, x, z, r]) => { const g = S.geometry(); g.rotateY(r); g.translate(x, 0, z); parts.push([b, at, g.index.count]); at += g.index.count; return g; });
    const mesh = new THREE.Mesh(mergeGeometries(G, false), skin()), I = mesh.geometry.index; mesh.name = 'fountain jets'; mesh.receiveShadow = false; mesh.castShadow = false; scene.add(mesh); for (const g of G) g.dispose();
    let next = 0;
    animators.push({ update(dt, t) {
      mesh.scale.y = 0.93 + 0.05 * Math.sin(t * 1.7) + 0.02 * Math.sin(t * 11);
      if (t < next) return; next = t + 0.4;
      for (let i = parts.length - 1; i >= 0; i--) { const [b, a, n] = parts[i]; if (!b || !b.destroyed) continue; I.array.fill(0, a, a + n); I.needsUpdate = true; parts.splice(i, 1); }
    } });
    return mesh;
  }
}
/** On a phone all the fountains' water is one draw (finish: once the last is built). */
export function parkJets(c) {
  if (!c.lite) return new Jets(); if (c.parkJ) return c.parkJ;
  const j = c.parkJ = new Jets(), build = j.build.bind(j); j.finish = () => build(c.scene, c.animators); j.build = () => null; return j;
}
/** Something that turns on its own axis (a carousel, the beasts of a clock) as long as its house stands. */
export function turning(c, b, paint, x, z, r, speed) {
  if (!b) { for (const g of paint.list) g.dispose(); return null; }
  if (c.parkQ) { c.parkQ.one.add(b, paint.geometry(), x, z, r); return null; } // (a phone: it stands still, in the one draw)
  const m = new THREE.Mesh(paint.geometry(), skin()); m.position.set(x, 0, z); m.rotation.y = r; m.receiveShadow = true; m.name = 'turning'; m.userData.procedural = true; c.scene.add(m);
  c.animators.push({ update(dt) { if (b.destroyed) { m.visible = false; return; } m.rotation.y += dt * speed; } });
  return m;
}
