// The great public houses of Midtown: the United Nations' library, conference building and the line of flags; Park Avenue's viaduct
// before Grand Central and what the terminal's front lacked; the Library's lions and flags; Penn Station's doors; the Chrysler
// Building's steel crown closed; the Empire State Building's shop fronts and doors. Where a model of the house exists, this is what
// is fixed to it (Quarter.hang), drawn in that model's own frame. Places: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, Quarter, GRID, FLAGS } from './nycKit.js';
import { ownAt, UN, GCT, MSG } from './nycOwn.js';

const M = 0.2, EAST = GRID + Math.PI / 2, WEST = GRID - Math.PI / 2, NORTH = GRID + Math.PI;
const STONE = 0xcdc3ae, PALE = 0xe6e2d8, BRONZE = 'bronze';

/** A wall with an arched way through it: w from pier to pier, its foot at y, the arch springing at y + s and rising r, its top at y + h; d deep. */
export function span(q, c, w, h, s, r, d, x, y, z, ry = 0, n = 8) {
  const l = [], P = (i) => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * w / 2, y + s + Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const a = P(i), b = P(i + 1), t = y + h;
    for (const [z0, f] of [[d / 2, 1], [-d / 2, -1]]) { const k = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], t, z0], [a[0], t, z0]]; l.push(f > 0 ? k : [k[1], k[0], k[3], k[2]]); }
    l.push([[a[0], a[1], -d / 2], [b[0], b[1], -d / 2], [b[0], b[1], d / 2], [a[0], a[1], d / 2]], [[a[0], t, d / 2], [b[0], t, d / 2], [b[0], t, -d / 2], [a[0], t, -d / 2]]);
  }
  return q.add(c, quads(l), x, 0, z, ry);
}
/** A lamp on a post, h high, o.n globes on it. */
export function lamp(q, x, z, h, o = {}) {
  const c = o.c || 'iron', y = o.y || 0; q.cyl(c, 0.05, 0.08, 0.16, 6, x, y, z); q.cyl(c, 0.018, 0.028, h, 5, x, y, z, true);
  if (o.n === 2) for (const s of [-1, 1]) { q.limb(c, [x, y + h * 0.9, z], [x + s * 0.16, y + h * 0.97, z], 0.014, 0.014, 4); q.ball('cream', 0.055, x + s * 0.16, y + h + 0.02, z, 1, 1, 1, 6); } else q.ball('cream', o.r || 0.07, x, y + h + 0.05, z, 1, 1, 1, 7);
  return q;
}
/** A lion lying down, looking along +z: .84 long on its slab, and s times that. */
export function lion(q, c, x, y, z, ry, s = 1) {
  const g = new Skin(), B = (r, u, v, w, a, b, d, n = 9) => g.ball(c, r * s, u * s, v * s, w * s, a, b, d, n), L = (a, b, r0, r1) => g.limb(c, a.map((k) => k * s), b.map((k) => k * s), r0 * s, r1 * s, 6);
  g.box(c, 0.36 * s, 0.05 * s, 0.86 * s, 0, 0, 0);
  B(0.14, 0, 0.18, -0.16, 1, 1.05, 1.9); B(0.15, 0, 0.21, 0.1, 1, 1.2, 1.1); for (const e of [-1, 1]) { B(0.1, e * 0.11, 0.13, -0.22, 0.8, 1.05, 1.5, 7); L([e * 0.15, 0.07, -0.3], [e * 0.15, 0.07, -0.04], 0.045, 0.04); L([e * 0.1, 0.17, 0.12], [e * 0.1, 0.08, 0.24], 0.06, 0.05); L([e * 0.1, 0.075, 0.18], [e * 0.1, 0.075, 0.42], 0.05, 0.048); B(0.052, e * 0.1, 0.08, 0.42, 1, 0.8, 1.1, 6); B(0.026, e * 0.066, 0.45, 0.27, 1, 1, 0.6, 5); }
  B(0.155, 0, 0.32, 0.17, 1, 1.12, 0.85); B(0.12, 0, 0.24, 0.25, 0.95, 1.2, 0.8); B(0.095, 0, 0.37, 0.28, 1, 1.05, 1); B(0.056, 0, 0.335, 0.37, 1, 0.8, 1, 7); B(0.02, 0, 0.36, 0.42, 1.2, 0.8, 0.8, 5); // (mane, chest, brow, muzzle, nose)
  L([0, 0.12, -0.4], [0.17, 0.08, -0.38], 0.03, 0.025); L([0.17, 0.08, -0.38], [0.2, 0.08, -0.16], 0.025, 0.03);
  return q.take(g, ry, x, y, z);
}
/** An eagle standing with its wings folded, looking along +z, h high. */
export function eagle(q, c, x, y, z, ry, h) {
  const g = new Skin(), k = h; g.ball(c, 0.2 * k, 0, 0.42 * k, 0, 0.95, 1.6, 0.9, 8); g.ball(c, 0.12 * k, 0, 0.82 * k, 0.05 * k, 0.9, 1.1, 1.1, 7); g.limb(0xb59a5c, [0, 0.82 * k, 0.14 * k], [0, 0.76 * k, 0.27 * k], 0.05 * k, 0.012 * k, 5);
  for (const e of [-1, 1]) { g.limb(c, [e * 0.17 * k, 0.72 * k, -0.02 * k], [e * 0.16 * k, 0.08 * k, -0.14 * k], 0.12 * k, 0.035 * k, 5); g.limb(c, [e * 0.08 * k, 0.18 * k, 0.06 * k], [e * 0.08 * k, 0, 0.1 * k], 0.06 * k, 0.05 * k, 5); }
  g.limb(c, [0, 0.3 * k, -0.12 * k], [0, 0.02 * k, -0.24 * k], 0.1 * k, 0.06 * k, 5); g.box(c, 0.42 * k, 0.06 * k, 0.42 * k, 0, -0.05 * k, 0);
  return q.take(g, ry, x, y, z);
}

// ---- the United Nations ----
/** Its library (Harrison, Abramovitz & Harris, 1961): three storeys of glass between two blank marble ends, and a roof over the top room like a sheet laid down in the wind. */
function unLibrary() {
  const q = new Skin(), x = 6.5, z = 2.5;
  q.bar('panel', -x, x, -z, z, 0, 0.16, { top: 'paving' });
  q.bar('curtainlt', -x + 0.5, x - 0.5, -z + 0.22, z - 0.12, 0.16, 3.0, { m: 4, skip: 'ew', ribs: 0.6, rs: 'sn', rc: PALE, rd: 0.09, rw: 0.07 });
  for (const s of [-1, 1]) q.block('travertine', 0.55, 3.15, 5, s * (x - 0.275), 0.06, 0, 0, { top: PALE });
  q.box(PALE, 13, 0.16, 5.04, 0, 3.0, 0); q.bar('curtaindk', -4.3, 4.3, -1.5, 1.5, 3.16, 3.9, { m: 1, top: null });
  const f = (u) => 3.98 + 0.34 * Math.abs(u / 5.4) ** 2.2 - 0.04 * Math.cos(u), n = 14; // (the roof)
  for (let i = 0; i < n; i++) { const a = -5.4 + 10.8 * i / n, b = -5.4 + 10.8 * (i + 1) / n, A = f(a), B = f(b), w = 2.1; q.add(0xdcdad2, quads([[[a, A + 0.09, w], [b, B + 0.09, w], [b, B + 0.09, -w], [a, A + 0.09, -w]], [[a, A, w], [b, B, w], [b, B + 0.09, w], [a, A + 0.09, w]], [[b, B, -w], [a, A, -w], [a, A + 0.09, -w], [b, B + 0.09, -w]]])); q.add(0xb98f5c, quads([[[a, A, -w], [b, B, -w], [b, B, w], [a, A, w]]])); }
  for (const s of [-1, 1]) q.add(0xdcdad2, quads([[[s * 5.4, f(5.4), s * 2.1], [s * 5.4, f(5.4), -s * 2.1], [s * 5.4, f(5.4) + 0.09, -s * 2.1], [s * 5.4, f(5.4) + 0.09, s * 2.1]]]));
  q.wall('doors', 2, 0.72, 2, 0.17, -z + 0.12, Math.PI); q.box(PALE, 2.6, 0.08, 0.9, 2, 0.95, -z - 0.2); for (const u of [0.9, 3.1]) q.box('steel', 0.06, 0.95, 0.06, u, 0, -z - 0.55);
  q.sign('DAG HAMMARSKJOLD LIBRARY', 'stone', 0.2, -x - 0.012, 2.35, 0, -Math.PI / 2, { w: 4.4, back: 0xe3dccb }); q.sign('DAG HAMMARSKJOLD LIBRARY', 'stone', 0.2, x + 0.012, 2.35, 0, Math.PI / 2, { w: 4.4, back: 0xe3dccb });
  return q;
}
/** The Conference Building (1952): low and long, over the FDR Drive at the river's edge; the three councils' chambers look out from it. */
function unConference() {
  const q = new Skin(), x = 5, z = 13.8;
  q.bar('panel', -x, x - 1.6, -z, z, 0, 0.95, { s: 'louver', n: 'louver', top: null }); for (let i = 0; i <= 14; i++) q.box(0xb5b1a6, 0.34, 0.95, 0.24, x - 0.2, 0, -z + 0.2 + i * (2 * z - 0.4) / 14); q.lid(0x55565a, 1.6, 2 * z, x - 0.8, 0.03, 0); q.bar('panel', x - 1.6, x, -z, z, 0.94, 0.96, { top: null });
  q.bar('curtain', -x + 0.1, x - 0.25, -z + 0.35, z - 0.35, 0.95, 3.95, { m: 4, top: null, skip: 'sn' }); for (const s of [-1, 1]) q.block('ashlar', 2 * x, 3.1, 0.45, 0, 0.95, s * (z - 0.225), 0, { top: PALE });
  q.wall('curtainlt', 7, 2.4, 0, 1.2, -z - 0.012, Math.PI, { m: 3 }); q.box(PALE, 2 * x + 0.14, 0.16, 2 * z + 0.14, 0, 2.05, 0); q.box(PALE, 2 * x + 0.2, 0.2, 2 * z + 0.2, 0, 3.9, 0); q.bar('roof', -x, x, -z, z, 4.05, 4.1, { rim: 0.16, rimc: PALE });
  for (const v of [-8.6, 0, 8.6]) { q.bar('ashlar', x - 0.6, x + 0.45, v - 3, v + 3, 1, 3.8, { top: PALE }); q.wall('panes', 5.2, 1.9, x + 0.462, 1.55, v, Math.PI / 2, { n: 3, m: 1 }); q.box(PALE, 0.08, 0.1, 5.5, x + 0.48, 1.44, v); q.bar('louver', -1.6, 2.4, v - 1.9, v + 1.9, 4.1, 4.75, {}); }
  q.bar('hedge', -x + 0.5, -x + 1, -z + 1, z - 1, 4.1, 4.4, { top: 'hedge' }); q.wall('doors', 2.4, 0.8, -x + 0.088, 0.03, -6, -Math.PI / 2); q.box(PALE, 1.1, 0.08, 3, -x - 0.3, 0.9, -6);
  return q;
}
/** The fence of First Avenue with the members' flags behind it, a dozen to a length; v0 .. v1 down town, flags from number k. */
function flagRow(len, k, n) {
  const q = new Skin(); q.box(0x9a968c, 0.12, 0.12, len, -0.28, 0, 0); q.box('iron', 0.03, 0.03, len, -0.28, 0.5, 0); q.box('iron', 0.03, 0.03, len, -0.28, 0.18, 0);
  for (let i = 0, m = Math.round(len / 0.16); i < m; i++) q.box('iron', 0.016, 0.44, 0.016, -0.28, 0.12, -len / 2 + (i + 0.5) * len / m);
  for (let i = 0; i < n; i++) { const [c, pale] = FLAGS[(k + i) * 7 % FLAGS.length]; q.flag(c, 0.12, 0, -len / 2 + (i + 0.5) * len / n, 1.9 + 0.04 * ((k + i) % 3), GRID * 0.4 + 0.5, { l: 0.44, hh: 0.29, pale: !!pale, r: 0.017, pole: 0xe9eaec }); }
  return q;
}
function gate(name) {
  const q = new Skin(); for (const s of [-1, 1]) { q.bar('curtainlt', -0.45, 0.45, s * 1.7 - 0.5, s * 1.7 + 0.5, 0, 0.72, { m: 1, top: null }); q.box(PALE, 1.3, 0.09, 1.5, 0, 0.74, s * 1.7); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) q.box('iron', 0.016, 0.46, 0.016, -0.28, 0.02, s * (0.12 + i * 0.17)); for (const s of [-1, 1]) q.box('iron', 0.03, 0.03, 1.1, -0.28, 0.47, s * 0.6); q.sign(name, 'blue', 0.17, -0.67, 0.76, 0, -Math.PI / 2, { board: 0.03, w: 3 });
  return q;
}
function unitedNations(c, Q) {
  const lib = ownAt('dag_hammarskjold_library'), con = ownAt('un_conference_building');
  Q.put('dag_hammarskjold_library', lib.x, lib.z, GRID, [lib.w, lib.d, lib.height], unLibrary(), { hp: 120, tint: 0xd8d6cc });
  Q.put('un_conference_building', con.x, con.z, GRID, [con.w, con.d, con.height], unConference(), { hp: 260, tint: 0xd8d6cc });
  let k = 0; for (const [v0, v1, m] of [[-58, -48.6, 2], [-43.4, -9.6, 9], [-4.6, 6, 3]]) for (let i = 0; i < m; i++) { const len = (v1 - v0) / m, n = Math.round(len / 0.292), [x, z] = UN(-18.75, v0 + (i + 0.5) * len); Q.put('un_flags', x, z, GRID, [0.8, len, 2], flagRow(len, k, n), { hp: 12, soft: true, one: true, name: 'Flags of the United Nations', tint: 0xe9eaec }); k += n; }
  for (const [v, name] of [[-46, 'UNITED NATIONS VISITORS'], [-7.1, 'UNITED NATIONS']]) { const [x, z] = UN(-18.75, v); Q.put('un_gate', x, z, GRID, [1.3, 5, 1], gate(name), { hp: 16, soft: true, one: true, name: 'United Nations Gate', tint: PALE }); }
}

// ---- Grand Central ----
function grandCentral(c, Q) {
  // (in the model's frame: +z its front on 42nd Street, metres times M)
  const q = new Skin(), zf = 50.42 * M, y = 7.5 * M, W = 54 * M, n = 9, bw = 2 * W / n;
  q.box(STONE, 2 * W, 0.2, 0.16, 0, y - 0.12, zf); q.rail(STONE, [-W, zf], [W, zf], y + 0.08, 0.17, 0.13, { cap: 0xd8cfba, top: 0.05, wide: 0.12, post: 0.05 });
  for (let i = 0; i <= n; i++) { const x = -W + i * bw; q.box(0xb8ac94, 0.5, y - 0.1, 0.3, x, 0, zf); q.box(STONE, 0.3, 0.42, 0.24, x, y + 0.02, zf); if (i % 2 === 0) lamp(q, x, zf, 0.72, { y: y + 0.4, n: 2, c: BRONZE }); }
  for (let i = 0; i < n; i++) if (i !== 4) span(q, 0xb8ac94, bw - 0.5, y - 0.12, 0.72, 0.5, 0.22, -W + (i + 0.5) * bw, 0, zf);
  // the doors under it, their long canopy, and the shops
  q.wall('doors', 3.4, 0.9, 0, 0.03, 38.75 * M); for (const s of [-1, 1]) { q.wall('doors', 2.6, 0.86, s * 4.1, 0.03, 38.72 * M); q.wall('shops', 2.2, 0.86, s * 6.4, 0.03, 38.72 * M); }
  // the name in the attic, the cornice's blocks, garlands by the clock
  q.sign('GRAND CENTRAL', 'stone', 0.34, -3.3, 32.7 * M, 37.95 * M, 0, { w: 3.6, back: STONE }); q.sign('TERMINAL', 'stone', 0.34, 3.3, 32.7 * M, 37.95 * M, 0, { w: 3.6, back: STONE }); q.box(0xd8cfba, 13.2, 0.1, 0.36, 0, 31.2 * M, 38.6 * M); for (let i = 0; i < 56; i++) q.box(0xbdb29a, 0.11, 0.1, 0.24, -6.5 + i * 13 / 55, 30.7 * M, 38.55 * M);
  for (const s of [-1, 1]) { for (let k = 0; k < 7; k++) { const a = 0.35 + k * 0.32; q.ball([0xc6ba9f, 0xd8cfba][k % 2], 0.11, s * Math.sin(a) * 0.62, 34 * M + 0.62 * -Math.cos(a) + 0.02, 38.1 * M, 1, 1, 0.7, 6); } q.limb(0xc6ba9f, [s * 0.75, 32.9 * M, 38.05 * M], [s * 1.55, 32.2 * M, 38.05 * M], 0.14, 0.05, 6); }
  // Commodore Vanderbilt's plinth on the terrace, before the middle window (the figure waits for its model)
  { const z = 8.55, g = 0x9d8f88; q.box(g, 0.74, 0.07, 0.66, 0, y, z).box(g, 0.6, 0.06, 0.52, 0, y + 0.07, z).box(g, 0.5, 0.36, 0.42, 0, y + 0.13, z).box(g, 0.6, 0.05, 0.52, 0, y + 0.49, z); q.sign('VANDERBILT', 'stone', 0.085, 0, y + 0.32, z + 0.215, 0, { w: 0.44 }); }
  Q.hang('grand_central_terminal', q, -0.51, {});

  // Park Avenue's way over 42nd Street (1919): a flat steel arch, then stone vaults, then its ramp
  const deck = (len, y0, y1, w) => { const p = new Skin(), h = len / 2; p.add(0x55565a, quads([[[-w / 2, y0, h], [w / 2, y0, h], [w / 2, y1, -h], [-w / 2, y1, -h]]])); return p; };
  const arch = () => { // 9.4 long, from the terminal's terrace to the far kerb; +z down town
    const L = 9.2, w = 3.6, Y = 1.5, p = deck(L, Y, Y, w), n = 12, g = 0x44584e, f = (t) => 0.62 + 0.66 * (1 - (2 * t - 1) ** 2);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.05); p.box(g, 0.1, 0.22, L, x, Y - 0.2, 0); p.box(g, 0.16, 0.06, L, x, Y + 0.02, 0);
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, z0 = (a - 0.5) * (L - 0.5), z1 = (b - 0.5) * (L - 0.5); p.limb(g, [x, f(a), z0], [x, f(b), z1], 0.09, 0.09, 4); if (f(b) < Y - 0.25) p.box(g, 0.07, Y - 0.2 - f(b), 0.05, x, f(b), z1); }
      p.rail(g, [x, -L / 2], [x, L / 2], Y + 0.06, 0.2, 0.18, { cap: BRONZE, top: 0.04, wide: 0.07 }); p.sign('GRAND CENTRAL TERMINAL', 'stone', 0.2, x + s * 0.075, Y - 0.2, 0, s * Math.PI / 2, { w: 4.6, back: 0x44584e, board: 0.01, thick: 0.02 });
      for (const v of [-1, 1]) { p.box(0xb8ac94, 0.55, Y + 0.05, 0.5, s * (w / 2 - 0.1), 0, v * (L / 2 - 0.25)); p.box(STONE, 0.42, 0.5, 0.42, s * (w / 2 - 0.1), Y + 0.05, v * (L / 2 - 0.25)); lamp(p, s * (w / 2 - 0.1), v * (L / 2 - 0.25), 0.8, { y: Y + 0.55, n: 2, c: BRONZE }); }
    }
    p.add(0x3f4f47, quads([[[w / 2, Y - 0.02, L / 2], [-w / 2, Y - 0.02, L / 2], [-w / 2, Y - 0.02, -L / 2], [w / 2, Y - 0.02, -L / 2]]])); for (const x of [-0.06, 0.06]) p.box(0xd8a83a, 0.035, 0.012, L, x, Y, 0);
    return p;
  };
  const ramp = (L, y0, y1, cafe, over) => { // y1 at its up-town end; walls of stone, the café's glass in the vaults. over: on steel girders above 41st Street
    const w = 3.2, p = deck(L, y0, y1, w), n = Math.max(2, Math.round(L / 1.9)), b = L / n, H = (z) => y0 + (y1 - y0) * (0.5 - z / L); for (const x of [-0.06, 0.06]) p.add(0xd8a83a, quads([[[x - 0.018, y0 + 0.012, L / 2], [x + 0.018, y0 + 0.012, L / 2], [x + 0.018, y1 + 0.012, -L / 2], [x - 0.018, y1 + 0.012, -L / 2]]]));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const z0 = -L / 2 + i * b, z1 = z0 + b, zm = (z0 + z1) / 2, hm = H(zm), x = s * w / 2, up = Math.min(H(z0), H(z1)), top = 0.2;
      p.add(STONE, quads([[[x + s * 0.05, H(z1) - 0.02, z1], [x + s * 0.05, H(z0) - 0.02, z0], [x + s * 0.05, H(z0) + top, z0], [x + s * 0.05, H(z1) + top, z1]], [[x - s * 0.08, H(z1) + top, z1], [x + s * 0.05, H(z1) + top, z1], [x + s * 0.05, H(z0) + top, z0], [x - s * 0.08, H(z0) + top, z0]], [[x - s * 0.08, H(z0) - 0.02, z0], [x - s * 0.08, H(z1) - 0.02, z1], [x - s * 0.08, H(z1) + top, z1], [x - s * 0.08, H(z0) + top, z0]]].map((k, j) => (s > 0 ? k : (j === 1 ? [k[1], k[0], k[3], k[2]] : [k[1], k[0], k[3], k[2]])))));
      if (over) { p.add(0x44584e, quads([[[x + 0.06, H(z1) - 0.22, z1], [x + 0.06, H(z0) - 0.22, z0], [x + 0.06, H(z0), z0], [x + 0.06, H(z1), z1]], [[x - 0.06, H(z0) - 0.22, z0], [x - 0.06, H(z1) - 0.22, z1], [x - 0.06, H(z1), z1], [x - 0.06, H(z0), z0]]])); p.box(0x44584e, 0.05, 0.2, 0.05, x + s * 0.07, H(zm) - 0.21, zm); }
      else if (hm > 0.75) { p.box(0xb8ac94, 0.3, up, 0.4, x - s * 0.1, 0, z0 + 0.2); p.box(0xb8ac94, 0.3, up, 0.4, x - s * 0.1, 0, z1 - 0.2); span(p, 0xb8ac94, b - 0.4, up - 0.01, Math.max(0.2, up - 0.72), 0.45, 0.24, x - s * 0.1, 0, zm, Math.PI / 2, 8); if (cafe) { p.wall('panes', b - 0.4, up - 0.2, x - s * 0.24, 0.02, zm, s * Math.PI / 2, { n: 2, m: 1 }); p.box(0x2f5a44, 0.5, 0.05, b - 0.5, x + s * 0.2, 0.78, zm); } }
      else p.add(0xb8ac94, quads([s > 0 ? [[x + 0.04, 0, z1], [x + 0.04, 0, z0], [x + 0.04, H(z0), z0], [x + 0.04, H(z1), z1]] : [[x - 0.04, 0, z0], [x - 0.04, 0, z1], [x - 0.04, H(z1), z1], [x - 0.04, H(z0), z0]]]));
    }
    if (cafe) for (const s of [-1, 1]) p.sign('PERSHING SQUARE', 'gold', 0.18, s * (w / 2 + 0.1), y1 - 0.22, 0, s * Math.PI / 2, { board: 0.04, back: 0x2f5a44, w: 3 });
    if (cafe) p.box(0xb8ac94, w, y0 - 0.05, 0.3, 0, 0, L / 2 - 0.16); else if (!over && y1 > 0.9) p.box(0xb8ac94, w, y1 - 0.09, 0.3, 0, 0, -L / 2 + 0.16); // (the abutments by 41st Street)
    p.add(0x6a665c, quads([[[w / 2, y0 - 0.03, L / 2], [-w / 2, y0 - 0.03, L / 2], [-w / 2, y1 - 0.03, -L / 2], [w / 2, y1 - 0.03, -L / 2]]]));
    return p;
  };
  const at = (v, len, paint, h, name = 'Park Avenue Viaduct') => { const [x, z] = GCT(0.3, v), b = Q.put('park_avenue_viaduct', x, z, GRID, [3.6, len, h], paint, { hp: 90, name, tint: 0xb8ac94, one: false }); if (b) b.overhead = true; };
  at(15.75, 9.2, arch(), 1.9); at(24.85, 9, ramp(9, 1.4, 1.5, true), 1.7); at(32, 5.3, ramp(5.3, 1.16, 1.4, false, true), 1.6); at(39.75, 10.2, ramp(10.2, 0.04, 1.16), 1.35);
  if (!c.lite) vanderbilt(Q);
}

/** Vanderbilt Avenue's square between the terminal and One Vanderbilt: grasses and small trees in granite boxes with a seat round each, chairs and tables. */
function vanderbilt(Q) {
  for (let i = 0; i < 4; i++) {
    const [x, z] = GCT(-13.35 + (i % 2) * 0.5, 9.4 - i * 3.1), p = new Skin(); p.block('granite', 2.1, 0.17, 0.92, 0, 0, 0, 0, { top: 0x4a3a2c }); p.box(0x9a7048, 2.3, 0.05, 0.2, 0, 0.13, 0.52).box(0x9a7048, 2.3, 0.05, 0.2, 0, 0.13, -0.52);
    for (let k = 0; k < 11; k++) { const u = -0.9 + k * 0.18, v = ((k * 7) % 5 - 2) * 0.13; p.ball([0x4c7034, 0x6a8a44, 0x8a9a56][k % 3], 0.13 + (k % 4) * 0.02, u, 0.2, v, 1, 1.25, 1, 5); if (k % 3 === 0) p.ball([0xd8c06a, 0xb87a9a][i % 2], 0.05, u + 0.04, 0.37, v + 0.05, 1, 1, 1, 4); }
    p.limb(0x5c4838, [0.1, 0.16, 0], [0.16, 1.05, 0.04], 0.045, 0.03, 5); for (const [a, b, d, r] of [[0.16, 1.3, 0.04, 0.42], [-0.12, 1.12, 0.12, 0.3], [0.44, 1.16, -0.1, 0.32], [0.2, 1.6, 0, 0.28]]) p.ball([0x5f8240, 0x6f9448][a > 0.3 ? 1 : 0], r, a, b, d, 1, 0.8, 1, 6);
    Q.put('vanderbilt_planter', x, z, GRID + Math.PI / 2, [2.3, 1.1, 1.9], p, { hp: 10, soft: true, one: true, name: 'Vanderbilt Avenue Plaza', tint: 0x94897f });
  }
  for (let i = 0; i < 5; i++) { const [x, z] = GCT(-11.6 + (i % 2) * 0.5, 9 - i * 2.4), p = new Skin(); p.cyl(0x8a2f2a, 0.02, 0.12, 0.29, 6, 0, 0, 0).cyl(0x8a2f2a, 0.16, 0.16, 0.02, 10, 0, 0.29, 0); for (const s of [-1, 1]) { p.box(0x8a2f2a, 0.17, 0.015, 0.17, s * 0.3, 0.16, 0).box(0x8a2f2a, 0.015, 0.18, 0.17, s * 0.385, 0.17, 0); for (const [a, b] of [[-1, -1], [1, 1]]) p.box(0x8a2f2a, 0.015, 0.16, 0.015, s * 0.3 + a * 0.07, 0, b * 0.07); } Q.put('vanderbilt_table', x, z, GRID + i * 0.7, [0.8, 0.4, 0.36], p, { hp: 4, soft: true, one: true, name: 'Vanderbilt Avenue Plaza', tint: 0x8a2f2a }); }
}

// ---- the Library ----
function library(c, Q) {
  const cx = 14.88, cz = 184.5, r = -0.507 + Math.PI / 2, q = new Skin(), y = 2.4 * M, on = (u, v) => [cx + u * Math.cos(r) + v * Math.sin(r), cz - u * Math.sin(r) + v * Math.cos(r)];
  for (const s of [-1, 1]) {
    q.rail(PALE, [s * 21.4 * M, 47.4 * M], [s * 58.6 * M, 47.4 * M], y, 0.16, 0.12, { cap: PALE, top: 0.05, wide: 0.12, post: 0.045 }); for (const u of [21.4, 33.6, 47, 58.6]) q.box(PALE, 0.22, 0.28, 0.2, s * u * M, y, 47.4 * M);
    q.rail(PALE, [s * 58.8 * M, 47.4 * M], [s * 58.8 * M, 35 * M], y, 0.16, 0.12, { cap: PALE, top: 0.05, wide: 0.12, post: 0.045 });
    const x = s * 27 * M, z = 45 * M; // the flagpoles on their bronze feet
    q.cyl(PALE, 0.36, 0.42, 0.14, 8, x, y, z); q.cyl('verdigris', 0.16, 0.28, 0.26, 8, x, y + 0.14, z); q.cyl('verdigris', 0.2, 0.15, 0.14, 8, x, y + 0.4, z); q.cyl('verdigris', 0.07, 0.17, 0.3, 8, x, y + 0.54, z); for (let k = 0; k < 4; k++) q.ball('verdigris', 0.06, x + Math.cos(k * 1.57) * 0.24, y + 0.2, z + Math.sin(k * 1.57) * 0.24, 1, 1.3, 1, 5);
    if (s > 0) q.flag([0xb22234, 0xf4f0ea, 0xb22234, 0xf4f0ea, 0xb22234, 0xf4f0ea, 0xb22234], x, y + 0.7, z, 4.6, 1.2, { l: 1.05, hh: 0.62, r: 0.035, pole: 'verdigris' }); else q.flag([0x24509a, 0xf4f0ea, 0xe07a2a], x, y + 0.7, z, 4.6, 1.2, { l: 1.05, hh: 0.62, r: 0.035, pole: 'verdigris', pale: true });
    for (const u of [10.2, 15.4]) { q.cyl(PALE, 0.13, 0.09, 0.1, 8, s * u * M, y + 0.01, 43.4 * M); q.cyl(PALE, 0.2, 0.08, 0.26, 8, s * u * M, y + 0.11, 43.4 * M); q.ball(0x4c7034, 0.17, s * u * M, y + 0.42, 43.4 * M, 1, 0.8, 1, 6); } // (urns by the portico)
  }
  // (letters cut in the attic's three tablets, and green tables under umbrellas on the terrace)
  for (let i = 0; i < 6; i++) { const u = (i < 3 ? -1 : 1) * (30.5 + (i % 3) * 3.4) * M, v = 42.6 * M; q.cyl(0x3b5b48, 0.13, 0.13, 0.02, 8, u, y + 0.15, v); q.cyl(0x3b5b48, 0.012, 0.012, 0.5, 4, u, y, v, true); q.cyl([0x2f6a4a, 0xe9e4d2][i % 2], 0.01, 0.3, 0.13, 8, u, y + 0.44, v); }
  Q.hang('nypl', q, r, {});
  for (const [s, id, name] of [[1, 'nypl_lion_fortitude', 'Fortitude'], [-1, 'nypl_lion_patience', 'Patience']]) {
    const p = new Skin(), [x, z] = on(s * 18.6 * M, 50.6 * M); p.box(PALE, 0.62, 0.72, 1.24, 0, 0, 0); p.box(0xd2a8a0, 0.66, 0.05, 1.28, 0, 0.7, 0); p.box(PALE, 0.5, 0.1, 1.06, 0, 0.75, 0); lion(p, 0xe2d5c8, 0, 0.85, 0.02, 0, 1.2);
    Q.put(id, x, z, r, [0.66, 1.28, 1.45], p, { hp: 20, name, tint: 0xe2d5c8, uproot: { label: 'STONE', power: 1.1 } });
  }
}

// ---- Penn Station ----
function penn(c, Q) {
  // the glass horn over the stairs in Plaza 33 (it widens to the avenue), and the porch of 2 Penn Plaza on Seventh
  const q = new Skin(), W = 1.9, D = 1.5, H = 3.5, g = 0xc9ccd0, n = 6, e = (t) => [W - 0.8 * t ** 1.4, D * (0.9 - 0.65 * t)];
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, [wa, da] = e(a), [wb, db] = e(b), ya = 0.95 + (H - 1) * a, yb = 0.95 + (H - 1) * b; q.panel('curtainlt', [-wa + 0.25, ya, da - 0.1], [wa - 0.25, ya, da - 0.1], [wb - 0.25, yb, db - 0.1], [-wb + 0.25, yb, db - 0.1], 2, 1); q.panel('curtainlt', [wa - 0.25, ya, -da], [-wa + 0.25, ya, -da], [-wb + 0.25, yb, -db], [wb - 0.25, yb, -db], 2, 1); for (const s of [-1, 1]) q.panel('curtainlt', ...(s > 0 ? [[wa, ya, da], [wa, ya, -da], [wb, yb, -db], [wb, yb, db]] : [[-wa, ya, -da], [-wa, ya, da], [-wb, yb, db], [-wb, yb, -db]]), 1, 1); }
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, [wa, da] = e(a), [wb, db] = e(b), ya = 0.95 + (H - 1) * a, yb = 0.95 + (H - 1) * b; q.limb(g, [s * (wa - 0.12), ya, da], [s * (wb - 0.12), yb, db], 0.17, 0.17, 4); q.limb(g, [s * (wa - 0.12), ya, -da], [s * (wb - 0.12), yb, -db], 0.12, 0.12, 4); }
  for (const s of [-1, 1]) { q.box(g, 0.3, 0.97, 0.3, s * (W - 0.12), 0, D * 0.9); q.box(g, 0.3, 0.97, 0.3, s * (W - 0.12), 0, -D * 0.9); q.wall('curtainlt', D * 1.6, 0.95, s * (W - 0.02), 0, 0, s * Math.PI / 2, { m: 1 }); } const [wt, dt] = e(1); q.box(g, wt * 2 + 0.2, 0.34, dt * 2 + 0.3, 0, H - 0.12, 0); q.box(g, W * 2, 0.36, 0.3, 0, 0.85, D * 0.9); q.box(g, W * 2, 0.36, 0.24, 0, 0.85, -D * 0.9);
  q.sign('PENN STATION', 'dark', 0.24, 0, 0.92, D * 0.9 + 0.17, 0, { w: 3.2 }); q.sign('PENN STATION', 'dark', 0.24, 0, 0.92, -D * 0.9 - 0.14, Math.PI, { w: 3.2 }); q.lid(0x26292c, 2.6, 2.2, 0, 0.03, 0); for (let i = 0; i < 6; i++) q.box(0x7d8387, 2.5, 0.05, 0.12, 0, 0.05 - i * 0.004, 0.7 - i * 0.28);
  const E = ownAt('penn_station_entrance'); Q.put('penn_station_entrance', E.x, E.z, EAST, [3.9, 2.9, 3.6], q, { hp: 60, tint: 0xc9ccd0 });

  const P = ownAt('penn_2_portico'), p = new Skin(), w = 9.6, d = 2.3; // +z: Seventh Avenue
  p.box(0xe6e8e8, w, 0.34, d, 0, 2.6, 0); p.lid(0xf4f1e6, w - 0.4, d - 0.4, 0, 2.592, 0, 0); for (let i = 0; i < 8; i++) p.box('warm', 0.06, 0.02, d - 0.6, -w / 2 + 0.8 + i * (w - 1.6) / 7, 2.58, 0); for (const u of [-3, 3]) for (const s of [-1, 1]) p.limb(0xeef0f0, [u, 0, 0.7], [u + s * 0.45, 2.62, 0.7], 0.14, 0.14, 8);
  p.sign('PENN STATION', 'lit', 0.3, 0, 2.63, d / 2 + 0.03, 0, { w: 5, board: 0.0 }); p.wall('screen1', 2.2, 1.3, -3.6, 1.1, -d / 2 + 0.13, 0); p.wall('screen2', 2.2, 1.3, 3.6, 1.1, -d / 2 + 0.13, 0); p.box('dark', w, 2.6, 0.1, 0, 0, -d / 2 + 0.06); p.wall('doors', 4, 0.9, 0, 0.03, -d / 2 + 0.12);
  Q.put('penn_2_portico', P.x, P.z, EAST, [w, d, 2.95], p, { hp: 60, tint: 0xe6e8e8 });
  for (const v of [-5.2, 7]) { const s = new Skin(), [x, z] = MSG(28.7, v); s.box(0x8f8a82, 0.8, 0.5, 0.8, 0, 0, 0); s.box(0xa29c92, 0.7, 0.08, 0.7, 0, 0.5, 0); eagle(s, 0xb9b3a8, 0, 0.63, 0, 0, 0.95); Q.put('penn_eagle', x, z, EAST, [0.8, 0.8, 1.6], s, { hp: 14, name: 'Eagle of the old Pennsylvania Station', uproot: { label: 'STONE', power: 0.7 }, tint: 0xb9b3a8 }); }

  const S1 = ownAt('penn_1_shops'), t = new Skin(); t.bar('curtaindk', -3.9, 3.9, -6, 6, 0, 1.9, { m: 2, rim: 0.16, rimc: 0x3a3e42 }); for (const [len, x, y, r] of [[11.6, 3.912, 0, Math.PI / 2], [11.6, -3.912, 0, -Math.PI / 2], [7.4, 0, 6.012, 0], [7.4, 0, -6.012, Math.PI]]) t.wall('shops', len, 0.92, x, 0.03, y, r); t.box('steel', 8, 0.1, 12.2, 0, 0.98, 0); t.bar('louver', -2, 1.5, -3, 1, 1.9, 2.5, {});
  Q.put('penn_1_shops', S1.x, S1.z, GRID, [7.8, 12, 1.9], t, { hp: 60, tint: 0x3a3e42, land: null });
  // the old post office's whole inscription, its lamps and flags
  const f = new Skin(), z = 105.62 * M; f.sign('NEITHER SNOW NOR RAIN NOR HEAT NOR GLOOM OF NIGHT STAYS THESE COURIERS FROM THE SWIFT COMPLETION OF THEIR APPOINTED ROUNDS', 'stone', 0.27, 0, 22.93 * M, z, 0, { w: 16.9, back: STONE, board: 0.07, full: 17.4, thick: 0.05 });
  for (const s of [-1, 1]) { f.flag([0xb22234, 0xf4f0ea, 0xb22234, 0xf4f0ea, 0xb22234], s * 9.8, 32.3 * M * 0.8, 107.5 * M, 2.2, 1.1, { l: 0.8, hh: 0.48, r: 0.025 }); for (const u of [47.5, 54.5]) lamp(f, s * u * M, 110.4 * M, 0.9, { n: 1, r: 0.09, c: BRONZE }); }
  Q.hang('moynihan_train_hall', f, -0.508 + Math.PI / 2, {});
  const ny = new Skin(); ny.wall('shops', 11.6, 0.95, 0, 0.03, 26.72 * M); ny.box(0x8c1f2a, 3, 0.12, 0.9, 0, 1.05, 27.5 * M); ny.sign('NEW YORKER', 'gold', 0.3, 0, 1.18, 29.6 * M, 0, { board: 0.05, back: 0x8c1f2a }); Q.hang('new_yorker_hotel', ny, -0.505 + Math.PI / 2, {});
}

// ---- the Chrysler Building's crown ----
/** Seven arches of steel, each narrower, higher and further in than the last, on all four sides, sharp windows round every one; eagles at the 61st floor. */
function chrysler(c, Q) {
  const q = new Skin(), w = [13, 12.5, 12, 10.8, 9.2, 7.4, 6], top = [256, 262, 267.5, 272.5, 277, 281, 284.5], foot = [243, 247, 251.5, 256, 260.5, 266, 272], n = 12, base = 239.6 * M;
  const E = (k, a, f = 1) => [Math.cos(a) * w[k] * M * f, foot[k] * M + Math.sin(a) * (top[k] - foot[k]) * M * f];
  for (let k = 0; k < 7; k++) {
    const D = w[k] * M, y0 = foot[k] * M, rim = 0.93;
    for (let f = 0; f < 4; f++) {
      const ry = f * Math.PI / 2, face = [], edge = [], barrel = [], win = [];
      for (let i = 0; i < n; i++) {
        const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, A = E(k, a), B = E(k, b), a1 = E(k, a, rim), b1 = E(k, b, rim);
        face.push([[0, y0, D], [a1[0], a1[1], D], [b1[0], b1[1], D]]); edge.push([[a1[0], a1[1], D + 0.015], [A[0], A[1], D + 0.015], [B[0], B[1], D + 0.015], [b1[0], b1[1], D + 0.015]]);
        if (f < 2) barrel.push([[B[0], B[1], D], [A[0], A[1], D], [A[0], A[1], -D], [B[0], B[1], -D]].reverse());
      }
      if (y0 > base) face.push([[-D * rim, base, D], [D * rim, base, D], [D * rim, y0, D], [-D * rim, y0, D]]), edge.push([[-D, base, D + 0.015], [-D * rim, base, D + 0.015], [-D * rim, y0, D + 0.015], [-D, y0, D + 0.015]], [[D * rim, base, D + 0.015], [D, base, D + 0.015], [D, y0, D + 0.015], [D * rim, y0, D + 0.015]]);
      const m = k > 4 ? 3 : 5; for (let i = 0; i < m; i++) { const a = Math.PI * (0.2 + 0.6 * i / (m - 1)), s = 0.085, lo = k ? 0 : 0.62, P = (t, fr) => (k ? (() => { const p = E(k - 1, t, 1.0), o = E(k, t, 0.9); return [p[0] + (o[0] - p[0]) * fr, p[1] + (o[1] - p[1]) * fr]; })() : E(0, t, lo + 0.28 * fr)), p = P(a - s, 0.12), r = P(a + s, 0.12), t = P(a, 1); win.push([[p[0], p[1], D + 0.02], [t[0], t[1], D + 0.02], [r[0], r[1], D + 0.02]]); }
      q.add('chrome', quads(face), 0, 0, 0, ry); q.add('steel', quads(edge), 0, 0, 0, ry); if (barrel.length) q.add(k % 2 ? 'chrome' : 'steel', quads(barrel), 0, 0, 0, ry); q.add('dark', quads(win), 0, 0, 0, ry);
    }
  }
  const t = top[6] * M; q.cyl('chrome', 0.3, 0.75, 0.9, 8, 0, t - 0.35, 0); // (where the needle leaves it)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [dx, dz] of [[sx, 0], [0, sz]]) { // the eagles
    const o = [sx * 15.7 * M, 223.4 * M, sz * 15.7 * M], at = (d, y) => [o[0] + dx * d, o[1] + y, o[2] + dz * d]; q.limb('chrome', at(-0.2, 0), at(0.45, 0.05), 0.2, 0.17, 7); q.limb('steel', at(0.4, 0.06), at(0.74, 0.02), 0.17, 0.1, 7); q.limb('steel', at(0.73, 0.03), at(0.94, -0.1), 0.09, 0.02, 6); for (const e of [-1, 1]) q.ball('dark', 0.035, o[0] + dx * 0.6 + dz * e * 0.13, o[1] + 0.1, o[2] + dz * 0.6 + dx * e * 0.13, 1, 1, 1, 5);
  }
  // Lexington Avenue's door: black granite, the lobby's light behind a fan of steel
  const z = 30.95 * M; q.wall('panes', 1.55, 1.7, 0, 0.75, z - 0.02, 0, { n: 1, m: 1 }); q.wall('doors', 1.55, 0.72, 0, 0.02, z); q.sign('CHRYSLER BUILDING', 'gold', 0.2, 0, 1.98, z + 0.03, 0, { w: 1.9, board: 0.03 }); for (let i = -3; i <= 3; i++) q.limb('chrome', [0, 0.82, z + 0.02], [i * 0.24, 1.9, z + 0.02], 0.012, 0.012, 4);
  for (const s of [-1, 1]) q.wall('shops', 3.7, 0.95, s * 3.9, 0.04, 31.28 * M);
  Q.hang('chrysler_building', q, -0.507 - Math.PI / 2, { cast: true });
}

// ---- the Empire State Building's foot ----
function empireState(c, Q) {
  const q = new Skin(), z = 63.78 * M, x = 29.95 * M;
  // Fifth Avenue: the lobby's light through the three-storey window, the name, two eagles on their piers
  q.wall('panes', 2.2, 1.65, 0, 0.98, 61.95 * M, 0, { n: 2, m: 2 }); q.wall('doors', 2.2, 0.82, 0, 0.03, 61.95 * M); q.box('brass', 2.3, 0.09, 0.3, 0, 0.86, 62.6 * M); q.sign('EMPIRE STATE', 'gold', 0.3, 0, 14.6 * M, 66.12 * M, 0, { w: 2.4, back: 0xcac3b2 });
  for (const s of [-1, 1]) { eagle(q, 0xcac3b2, s * 5.9 * M, 16 * M, 65.6 * M, 0, 1); q.wall('shops', 4.4, 0.92, s * 17 * M, 0.03, z); q.box(0xb6bcc0, 4.5, 0.05, 0.36, s * 17 * M, 0.98, z + 0.16); q.flag([0xb22234, 0xf4f0ea, 0xb22234, 0xf4f0ea], s * 15 * M, 23 * M, 64 * M, 1.5, 0.9, { l: 0.7, hh: 0.42 }); }
  // 33rd and 34th Streets: shops between the piers, steel canopies, the doors under their marquee
  for (const s of [-1, 1]) { const ry = s * Math.PI / 2; for (const [a, b] of [[-63, -14], [0, 58]]) for (let i = 0, n = Math.round((b - a) / 9.7); i < n; i++) { const l = (b - a) / n * M, v = (a * M + (i + 0.5) * l) * -1; q.wall('shops', l - 0.24, 0.92, s * x, 0.03, v, ry); q.box(0xb6bcc0, 0.34, 0.05, l - 0.3, s * (x + 0.16), 0.98, v); } const v = 6.4 * M; q.wall('doors', 1.7, 0.84, s * 28.75 * M, 0.03, v, ry); q.box('steel', 0.95, 0.2, 2.3, s * (30.4 * M + 0.3), 1.02, v); q.sign('EMPIRE STATE BUILDING', 'red', 0.16, s * (30.4 * M + 0.79), 1.04, v, ry, { w: 2.2 }); }
  Q.hang('empire_state_building', q, -0.505 + Math.PI / 2, {});
}

export function buildCivic(c) {
  const Q = new Quarter(c);
  for (const f of [unitedNations, grandCentral, library, penn, chrysler, empireState]) f(c, Q);
  return Q.done();
}
