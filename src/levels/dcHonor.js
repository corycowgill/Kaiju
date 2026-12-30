// Washington's great memorials of the Mall's west end, made here stone by stone: the World War II Memorial, the wall of names of Vietnam,
// Dr King's stones and his wall of words; and the small parks of the southeast (Canal Park). Places of respect: nothing here is called out
// (quietPlaces.js). Their ground (paving, slate, lawns, pools) is the survey's: tools/dc_parks_plan.py. Units: .2 u a metre, +X east, -Z north.
import { figure } from './dcStatues.js';
import { BRONZE, GOLD, STEEL, WATER, lion, tube } from './dcSites.js';
import { flagpole } from './dcMonuments.js';

const { PI, cos, sin, atan2, hypot, min, max, round } = Math;
const hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** One side of an arched tower w wide (it faces +z, its middle on the axis): a wall k thick from y0 to y1, an open arch a wide up to t in it. */
function portal(m, mat, w, k, y0, y1, a, t) {
  const r = a / 2, n = m.far ? 5 : 10, Z = w / 2, B = Z - k, ys = t - r, p = (i) => { const g = PI * i / n; return [cos(g) * r, ys + sin(g) * r]; };
  for (const [z, x1, f] of [[Z, w / 2, 1], [B, w / 2 - k, -1]]) {
    const q = (A, C, D, E) => (f > 0 ? m.quad(mat, [...A, z], [...C, z], [...D, z], [...E, z]) : m.quad(mat, [...C, z], [...A, z], [...E, z], [...D, z]));
    q([-x1, y0], [-r, y0], [-r, y1], [-x1, y1]); q([r, y0], [x1, y0], [x1, y1], [r, y1]); for (let i = 0; i < n; i++) { const A = p(i + 1), C = p(i); q(A, C, [C[0], y1], [A[0], y1]); }
  }
  for (const s of [-1, 1]) if (s < 0) m.quad(mat, [-r, y0, Z], [-r, y0, B], [-r, ys, B], [-r, ys, Z]); else m.quad(mat, [r, y0, B], [r, y0, Z], [r, ys, Z], [r, ys, B]);
  for (let i = 0; i < n; i++) { const A = p(i), C = p(i + 1); m.quad(mat, [...C, Z], [...C, B], [...A, B], [...A, Z]); }
}
/** Washington's World War II Memorial: fifty-six pillars and two pavilions on a rampart round the Rainbow Pool, the wall of gold stars to the west. */
function secondWar(S) {
  const { put, arc, run, jets } = S, id = 'wwii_memorial', nm = 'National World War II Memorial', o = { phone: 1, tint: 0xc9c8c2 };
  const N = [-182.37, -35.25], M = [-182.23, -26.85], R = 7.15, G = 'granite', near = 0.128;
  // the rampart: a pillar to each length of it, low where one walks up and highest at the pavilion; a wreath of bronze in every pillar, a rope of bronze from one to the next
  const H = (t) => 0.1 + 0.27 * t, pillar = (m, w, t0, t1, deep) => { // (t: 0 at its low end, 1 at the pavilion; +z is inward)
    const a = H(t0), b = H(t1), u = w / 2 + 0.004, k = (R - deep) / R, p = (a + b) / 2;
    m.quad(G, [-u * k, a, deep], [u * k, b, deep], [u, b, -0.26], [-u, a, -0.26]); // the walk
    m.quad(G, [-u * k, 0, deep], [u * k, 0, deep], [u * k, b + 0.12, deep], [-u * k, a + 0.12, deep]).quad(G, [-u * k, a + 0.12, deep], [u * k, b + 0.12, deep], [u * k, b + 0.12, deep - 0.09], [-u * k, a + 0.12, deep - 0.09]).quad(G, [u * k, b, deep - 0.09], [-u * k, a, deep - 0.09], [-u * k, a + 0.12, deep - 0.09], [u * k, b + 0.12, deep - 0.09]);
    m.quad(G, [u, 0, -0.26], [-u, 0, -0.26], [-u, a, -0.26], [u, b, -0.26]).quad(G, [-u, 0, -0.26], [-u * k, 0, deep], [-u * k, a, deep], [-u, a, -0.26]).quad(G, [u * k, 0, deep], [u, 0, -0.26], [u, b, -0.26], [u * k, b, deep]);
    m.box(G, w, p - min(a, b) + 0.1, 0.1, 0, min(a, b), -0.14, 'b'); // (the kerb the pillars stand on)
    const y = p + 0.02; m.box(G, 0.3, 0.44, 0.17, 0, y, -0.12, 'b').box(G, 0.3, 0.2, 0.17, 0, y + 0.86, -0.12);
    for (const s of [-1, 1]) m.box(G, 0.068, 0.42, 0.17, s * 0.116, y + 0.44, -0.12, 'tb');
    if (m.far) { m.lathe(BRONZE, [[0.05, y + 0.57], [0.05, y + 0.74]], 4, 0, -0.12); return; }
    const c = y + 0.665; for (let i = 0; i < 9; i++) { const g = i / 9 * 2 * PI, h = (i + 1) / 9 * 2 * PI, q = (e, r, z) => [cos(e) * r, c + sin(e) * r, z]; for (const [z, s] of [[-0.09, 1], [-0.15, -1]]) if (s > 0) m.quad(BRONZE, q(g, 0.042, z), q(g, 0.082, z), q(h, 0.082, z), q(h, 0.042, z)); else m.quad(BRONZE, q(h, 0.042, z), q(h, 0.082, z), q(g, 0.082, z), q(g, 0.042, z)); }
    m.box(BRONZE, 0.012, 0.2, 0.012, 0, c + 0.075, -0.12, 'tb'); // (it hangs from the lintel)
    const l = w - 0.3; tube(m, BRONZE, [[0.15, p + 0.26, -0.13], [0.15 + l * 0.5, p + 0.2, -0.13], [0.15 + l, p + 0.26 + b - a, -0.13]], 0.016, 4); // the rope
  };
  for (const [C, s] of [[N, -1], [M, 1]]) for (const e of [-1, 1]) { // (four quarters; each from its low end up to the pavilion, or down again: always the way the angle grows)
    const top = s * PI / 2, low = e > 0 ? 0 : s * PI, a0 = min(top, low), a1 = max(top, low), up = low < top, f = a0 + (up ? 0 : near), g = a1 - (up ? near : 0);
    arc(id, nm, ...C, R, f, g, 14, [0.5, 1.2], (m, w, i) => { const j = up ? i : 13 - i; pillar(m, w, up ? i / 14 : 1 - i / 14, up ? (i + 1) / 14 : 1 - (i + 1) / 14, j > 10 ? 0.45 : 1.25); }, { ...o, hp: 9 });
  }
  // the pavilions, Atlantic and Pacific: an arch each way, the laurel under a round eye in the roof; water falls at their feet
  for (const [C, s] of [[N, -1], [M, 1]]) {
    const x = C[0], z = C[1] + s * R, b = put(id, nm, x, z, [1.5, 1.5, 2.6], (m) => {
      const Y = 0.37, w = 1.42, T = 1.9, A = 0.78; m.box(G, 1.7, Y, 1.7, 0, 0, 0, 'b');
      for (let i = 0; i < 4; i++) m.at(0, 0, i * PI / 2, () => portal(m, G, w, 0.3, Y, T, A, T - 0.18));
      m.box(G, w + 0.12, 0.07, w + 0.12, 0, T, 0).box(G, w - 0.04, 0.34, w - 0.04, 0, T + 0.07, 0, 'tb'); const q = (w - 0.04) / 2, eye = Array.from({ length: 16 }, (_, i) => [cos(i * PI / 8) * 0.36, -sin(i * PI / 8) * 0.36]);
      m.cap(G, [[[-q, q], [q, q], [q, -q], [-q, -q]], eye], T + 0.41); eye.forEach((p, i) => m.wall(G, eye[(i + 1) % 16], p, T, T + 0.41));
      if (!m.far) { for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.lathe(BRONZE, [[0.045, Y], [0.035, Y + 0.86], [0.06, Y + 0.9], [0.03, Y + 0.96]], 7, a * 0.3, c * 0.3); tube(m, BRONZE, Array.from({ length: 13 }, (_, i) => [cos(i * PI / 6) * 0.24, T - 0.2, sin(i * PI / 6) * 0.24]), 0.04, 6); }
    }, { ...o, hp: 34, H: 2.6 });
    const u = z - s * 1.0; if (b) jets.of(b, (j) => { for (const k of [-0.5, 0, 0.5]) j.fall(s < 0 ? [x + k - 0.17, u] : [x + k + 0.17, u], s < 0 ? [x + k + 0.17, u] : [x + k - 0.17, u], 0.3, 0.06, 0.1); });
  }
  // the ring of dark granite in the pool: threescore jets bow inward from it, a plume at each end
  const c = [-182.3, -31.05], rx = 3.0, rz = 6.35, ring = (t, k) => [cos(t) * (rx + k), sin(t) * (rz + k)];
  const pool = put(id, nm, ...c, [6.2, 12.8, 0.12], (m) => { const n = m.far ? 24 : 56; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, p = ring(a, 0.12), q = ring(b, 0.12), r = ring(b, -0.12), t = ring(a, -0.12); m.quad(0x3c4242, [q[0], 0.11, q[1]], [p[0], 0.11, p[1]], [t[0], 0.11, t[1]], [r[0], 0.11, r[1]]).quad(0x343a3a, [q[0], 0.02, q[1]], [p[0], 0.02, p[1]], [p[0], 0.11, p[1]], [q[0], 0.11, q[1]]).quad(0x343a3a, [t[0], 0.02, t[1]], [r[0], 0.02, r[1]], [r[0], 0.11, r[1]], [t[0], 0.11, t[1]]); } }, { ...o, hp: 30, tint: 0x505656 });
  if (pool) jets.of(pool, (j) => { const n = S.lite ? 24 : 60; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, p = ring(a, -0.02), q = ring(a, -0.62); j.arc([c[0] + p[0], 0.1, c[1] + p[1]], [c[0] + q[0], 0.07, c[1] + q[1]], 0.16, 0.045); } for (const s of [-1, 1]) j.up(c[0], 0.06, c[1] + s * 4.1, 1.15, 0.13); });
  // the wall of 4,048 gold stars, bowed to the west over its own pool; water runs down on either side of it
  const w0 = [-188.15, -31.05], wr = 2.95, wa = 0.8;
  arc(id, nm, ...w0, wr, PI - wa, PI + wa, 8, [0.26, 0.6], (m, w, i) => { // (+z faces the pool, east)
    m.box(G, w + 0.03, 0.5, 0.22, 0, 0, -0.04, 'b').box(G, w + 0.05, 0.06, 0.28, 0, 0.5, -0.04); m.wall(0x4d5b62, [-w / 2, 0.075], [w / 2, 0.075], 0.13, 0.46);
    if (!m.far) for (let y = 0; y < 8; y++) for (let k = 0; k < 13; k++) { const x = -w / 2 + w * (k + 0.5 + (y % 2) * 0.25) / 13.3, h = 0.155 + y * 0.038; m.quad(GOLD, [x - 0.01, h - 0.01, 0.08], [x + 0.01, h - 0.01, 0.08], [x, h + 0.014, 0.08], null); }
  }, { ...o, hp: 9 });
  for (const s of [-1, 1]) {
    put(id, nm, w0[0] - wr * cos(wa) + 0.02, w0[1] + s * (wr * sin(wa) + 0.22), [0.62, 0.42, 0.66], (m) => m.box(G, 0.6, 0.6, 0.4, 0, 0, 0, 'b').box(G, 0.66, 0.06, 0.46, 0, 0.6, 0), { ...o, hp: 9 });
    const z = c[1] + s * 3.75, q = put(id, nm, -189.95, z, [0.34, 1.7, 0.34], (m) => m.box(G, 0.3, 0.32, 1.7, 0, 0, 0, 'b').box(WATER, 0.16, 0.012, 1.66, -0.03, 0.32, 0, 'b'), { ...o, hp: 9 }); if (q) jets.of(q, (j) => j.fall([-190.12, z - 0.8], [-190.12, z + 0.8], 0.33, 0.05, -0.12));
  }
  // the way down from 17th Street between two long walls, bronze reliefs on them; low steps between the lawns; the two flags, a stone with the memorial's name
  for (const s of [-1, 1]) {
    run(id, nm, s > 0 ? [-174.8, -26.5] : [-169.6, -35.95], s > 0 ? [-169.6, -26.5] : [-174.8, -35.95], [0.2, 0.34], (m, w) => { for (const e of [-1, 1]) m.box(G, 0.2, 0.37, 0.24, e * (w / 2 - 0.1), 0, 0, 'b'); m.box(G, w, 0.3, 0.16, 0, 0, 0, 'b').box(G, w, 0.045, 0.21, 0, 0.29, 0); for (const e of [-1, 1]) m.wall(BRONZE, [e * w * 0.22 - w * 0.16, -0.085], [e * w * 0.22 + w * 0.16, -0.085], 0.1, 0.24).quad(0x5a4a34, [e * w * 0.22 + w * 0.16, 0.1, -0.088], [e * w * 0.22 - w * 0.16, 0.1, -0.088], [e * w * 0.22 - w * 0.16, 0.24, -0.088], [e * w * 0.22 + w * 0.16, 0.24, -0.088]); }, { ...o, hp: 8 }, 0.87);
    const z = s > 0 ? -24.9 : -37.8; put(id, nm, -170.4, z, [0.9, 0.9, 0.3], (m) => m.lathe(G, [[0.62, 0], [0.62, 0.05], [0.44, 0.05], [0.44, 0.12], [0.3, 0.12]], 20).lathe(BRONZE, [[0.3, 0.12], [0.24, 0.2], [0.12, 0.3], [0.06, 0.36]], 12), { ...o, hp: 8 }); flagpole(S, id, nm, -170.4, z, 4.0, 'flag', { as: id, lift: undefined, phone: 1, turn: 0.7 });
  }
  for (const [x, n] of [[-172.42, 9], [-170.02, 9], [-174.5, 9]]) arc(id, nm, x - 7.6, -31.2, 8.0, -0.44, 0.44, 5, [0.3, 0.07], (m, w) => { for (let k = 0; k < 3; k++) m.box(G, w + 0.02, 0.065 - k * 0.02, 0.09, 0, 0, -0.1 + k * 0.09, 'b'); }, { ...o, hp: 5, soft: true });
  put(id, nm, -169.7, -31.2, [0.24, 0.62, 0.2], (m) => m.box(G, 0.22, 0.2, 0.6, 0, 0, 0, 'b'), { ...o, hp: 6 });
}

/** The wall of names: two arms of polished black granite, seventy stones each, the turf level with their top behind; one points to Lincoln, the other to Washington. */
function names(S) {
  const id = 'vietnam_wall', nm = 'Vietnam Veterans Memorial', A = [-306.7, -72.6], K = 0x15171a, L = 15, n = 10, H = (t) => 0.035 + 0.6 * t;
  const arm = (a, b, up) => S.run(id, nm, a, b, [0.3, 0.6], (m, w, i) => {
    const y0 = H(up ? i / n : 1 - i / n), y1 = H(up ? (i + 1) / n : 1 - (i + 1) / n), u = w / 2 + 0.005, at = (x) => y0 + (y1 - y0) * (x + u) / (2 * u), back = (y) => 0.1 + y * 5.4;
    m.quad(K, [-u, 0, 0], [u, 0, 0], [u, y1, 0], [-u, y0, 0]).quad(0x24272b, [-u, y0, 0], [u, y1, 0], [u, y1, -0.05], [-u, y0, -0.05]);
    m.quad(0x51663a, [-u, y0 - 0.004, -0.05], [u, y1 - 0.004, -0.05], [u, 0.03, -back(y1)], [-u, 0.03, -back(y0)]); // (the bank)
    if (!m.far) for (let k = 0; k < 7; k++) { // (a stone, its joint, the rows of names)
      const x = -u + 2 * u * k / 7, e = 2 * u / 7, h = min(at(x), at(x + e)); m.quad(0x050607, [x - 0.002, 0, 0.002], [x + 0.002, 0, 0.002], [x + 0.002, at(x), 0.002], [x - 0.002, at(x), 0.002]);
      for (let y = 0.05, r = 0; y < h - 0.025; y += 0.034, r++) { const s = 0.72 + hash(k + i * 7, r) * 0.24; m.quad(0x3a3f44, [x + 0.014, y, 0.003], [x + e * s, y, 0.003], [x + e * s, y + 0.009, 0.003], [x + 0.014, y + 0.009, 0.003]); }
    }
    m.quad(0x2b2e31, [-u, 0.036, 0.1], [u, 0.036, 0.1], [u, 0.036, 0], [-u, 0.036, 0]); // (the kerb of dark stone)
  }, { hp: 9, tint: 0x24272b, phone: 1 }, L / n);
  arm([-317.4, -62], A, true); arm(A, [-292, -70], false);
}

/** A rough-hewn stone: a prism over ring (x, z), its faces broken where rough(i) says so; the top as sharp as granite splits. */
function hewn(m, mat, ring, h, rough, seed = 1, levels = 6) {
  const P = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], k = rough(i) && !m.far ? max(1, round(hypot(q[0] - p[0], q[1] - p[1]) / 0.2)) : 1; for (let j = 0; j < k; j++) P.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k, rough(i) && j > 0, rough(i)]); });
  const n = P.length, H = m.far ? 1 : levels, at = (i, y) => { const p = P[i % n], k = p[2] ? 1 - 0.11 * hash(i % n + seed, y * 3.7) - 0.03 * y / H : 1; return [p[0] * k, h * y / H * (y === H && p[2] ? 1 - 0.05 * hash(i % n, seed) : 1), p[1] * k]; };
  for (let i = 0; i < n; i++) if (!P[i][3]) m.quad(mat, at(i, 0), at(i + 1, 0), at(i + 1, H), at(i, H)); else for (let y = 0; y < H; y++) { const a = at(i, y), b = at(i + 1, y), c = at(i + 1, y + 1), d = at(i, y + 1); if (hash(i + seed, y) > 0.5) m.quad(mat, a, b, c, null).quad(mat, a, c, d, null); else m.quad(mat, a, b, d, null).quad(mat, b, c, d, null); }
  const mid = [0, h * 0.99, 0]; for (let i = 0; i < n; i++) m.quad(mat, at(i, H), at(i + 1, H), mid, null);
}
/** Dr King's memorial: the stone of hope drawn out of the mountain of despair, and the wall of his words on either side. */
function king(S) {
  const id = 'mlk_memorial', nm = 'Martin Luther King Jr. Memorial', o = { phone: 1, tint: 0xd8cfc0 }, D = PI / 4, W = 0xead6b6, d = [cos(D), sin(D)];
  const gate = [-250, 36.95], at = (a, b) => [gate[0] + d[0] * a - d[1] * b, gate[1] + d[1] * a + d[0] * b]; // (a: along the way in, southeast; b: across it)
  for (const s of [-1, 1]) { const [x, z] = at(0, s * 1.02); S.put(id, nm, x, z, [1.35, 1.3, 1.8], (m) => hewn(m, W, s > 0 ? [[-0.68, 0.62], [0.3, 0.72], [0.62, 0.3], [0.62, -0.44], [-0.6, -0.44]] : [[-0.6, 0.44], [0.62, 0.44], [0.62, -0.3], [0.3, -0.72], [-0.68, -0.62]], 1.72 - (s > 0 ? 0.08 : 0), (i) => (s > 0 ? i !== 3 : i !== 0), s + 3, 7), { ...o, ry: -D, hp: 40, H: 1.8 }); }
  // (the stone itself; the figure of the man on its face, to the southeast, is left out on purpose: a plain field of dressed stone)
  { const [x, z] = at(4.0, 0); S.put(id, nm, x, z, [1.0, 1.14, 1.84], (m) => { hewn(m, W, [[-0.5, 0.56], [0.42, 0.56], [0.5, 0.46], [0.5, -0.46], [0.42, -0.56], [-0.5, -0.56]], 1.82, (i) => i === 5, 9, 7); if (!m.far) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const y = 0.24 + k * 0.23 + hash(k, s) * 0.05, a = -0.44, b = 0.3 - hash(k, 5 * s) * 0.14; if (s > 0) m.quad(0xb9ae9c, [a, y, 0.563], [b, y, 0.563], [b, y + 0.008, 0.563], [a, y + 0.008, 0.563]); else m.quad(0xb9ae9c, [b, y, -0.563], [a, y, -0.563], [a, y + 0.008, -0.563], [b, y + 0.008, -0.563]); } m.box(W, 1.5, 0.07, 1.6, 0, 0, 0, 'b'); }, { ...o, ry: -D, hp: 44, H: 1.84 }); }
  // the wall: highest at the mountain, running out into the grass; fourteen of his sayings cut in it
  const wall = (P, seed) => {
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = cum.at(-1), n = round(T / 1.15), on = (t) => { let i = 1; while (i < P.length - 1 && cum[i] < t) i++; const k = (t - cum[i - 1]) / (cum[i] - cum[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; }, h = (t) => 0.16 + 0.54 * (1 - t / T) ** 0.8;
    for (let i = 0; i < n; i++) { const t0 = T * i / n, t1 = T * (i + 1) / n, f = seed > 0; S.run(id, nm, on(f ? t0 : t1), on(f ? t1 : t0), [0.16, 0.6], (m, w) => { const a = h(f ? t0 : t1), b = h(f ? t1 : t0), u = w / 2 + 0.012;
      m.quad(0xc6c2b8, [-u, 0, 0.07], [u, 0, 0.07], [u, b, 0.07], [-u, a, 0.07]).quad(0xd2cec4, [-u, a, 0.07], [u, b, 0.07], [u, b, -0.07], [-u, a, -0.07]).quad(0xc6c2b8, [u, 0, -0.07], [-u, 0, -0.07], [-u, a, -0.07], [u, b, -0.07]).quad(0xc6c2b8, [u, 0, 0.07], [u, 0, -0.07], [u, b, -0.07], [u, b, 0.07]).quad(0xc6c2b8, [-u, 0, -0.07], [-u, 0, 0.07], [-u, a, 0.07], [-u, a, -0.07]);
      if (!m.far) { m.quad(0x9b968b, [-u, 0, 0.073], [-u + 0.006, 0, 0.073], [-u + 0.006, a, 0.073], [-u, a, 0.073]); if (i % 2 === 0) for (let r = 0; r < 4; r++) { const y = min(a, b) * 0.72 - r * 0.05, k = u * (0.72 - (r === 3 ? 0.4 : hash(i, r) * 0.12)); if (y > 0.06) m.quad(0x8d887e, [-u * 0.72, y, 0.073], [k, y, 0.073], [k, y + 0.022, 0.073], [-u * 0.72, y + 0.022, 0.073]); } }
    }, { ...o, hp: 7 }, 9); }
  };
  wall([[-248.9, 35.45], [-247.1, 34.4], [-245.7, 33.5], [-243.4, 32.5], [-240.5, 31.7], [-237.5, 31.4], [-234.2, 31.7]], -1);
  wall([[-251.5, 38.45], [-252.5, 40.5], [-253.6, 42.9], [-254.4, 45.7], [-254.7, 48], [-254.6, 50.1]], 1);
}

/** Grant's memorial at the foot of the Capitol: a terrace of white marble, four lions about the high pedestal, a low one at either end. The general sits
 *  his horse, looking west down the Mall; the cavalry charge to his right hand, to his left the horses drag a gun through the mud. */
function grant(S) {
  const { put } = S, id = 'grant_memorial', nm = 'Ulysses S. Grant Memorial', x = 296.1, z = -39.2, o = { phone: 1, tint: 0xdedad0 }, LION = 0x414a3e;
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) put(id, nm, x, z + s * (1.75 + 2.7 * (k + 0.5)), [3.5, 2.7, 0.14], (m) => { m.box('marble', 3.9, 0.07, 2.7, 0, 0, 0, 'b').box('marble', 3.5, 0.07, 2.7, 0, 0.07, 0, 'b').box('pink', 1.0, 0.008, 2.7, 0, 0.14, 0, 'nsb'); }, { ...o, hp: 16 });
    put(id, nm, x, z + s * 6.55, [2.4, 1.7, 0.6], (m) => { m.box('marble', 3.7, 0.07, 1.6, 0, 0, 0, 'b').box('marble', 2.6, 0.12, 1.5, 0, 0.07, 0, 'b').box('marble', 2.2, 0.36, 1.1, 0, 0.19, 0, 'b').box('marble', 2.32, 0.06, 1.2, 0, 0.55, 0).box(0x3a4238, 2.0, 0.03, 0.94, 0, 0.61, 0, 'b'); if (s < 0) figure(m, 'cavalry', 'bronze', 0.42, 0.1, 0.62, 0, -PI / 2); else figure(m, 'gunners', 'bronze', 0.34, -0.2, 0.62, 0, -PI / 2); }, { ...o, hp: 20, lift: 'MARBLE PEDESTAL', power: 0.95 });
    for (const e of [-1, 1]) put('grant_lion', nm, x + e * 1.12, z + s * 1.5, [1.0, 0.5, 0.75], (m) => { m.box('marble', 1.06, 0.12, 0.62, 0, 0.14, 0, 'b').box('marble', 0.92, 0.2, 0.48, 0, 0.26, 0, 'b'); m.at(0.02, 0, PI, () => lion(m, LION, 0.82), 0.46); }, { ...o, hp: 9, lift: 'BRONZE LION', power: 0.7 });
  }
  put(id, nm, x, z, [3.5, 3.5, 1.7], (m) => {
    m.box('marble', 4.0, 0.07, 3.5, 0, 0, 0, 'b').box('marble', 3.6, 0.07, 3.5, 0, 0.07, 0, 'b'); for (const [w, d, y, h] of [[2.3, 1.9, 0.14, 0.1], [2.05, 1.6, 0.24, 0.1], [1.8, 1.34, 0.34, 0.14], [1.52, 0.86, 0.48, 1.0], [1.66, 0.98, 1.48, 0.08], [1.58, 0.92, 1.56, 0.06]]) m.box('marble', w, h, d, 0, y, 0, 'b');
    for (const s of [-1, 1]) { const w = (a, b, y0, y1, c, k) => (s > 0 ? m.wall(c, [a, 0.43 + k], [b, 0.43 + k], y0, y1) : m.wall(c, [b, -0.43 - k], [a, -0.43 - k], y0, y1)); w(-0.56, 0.56, 0.7, 1.24, 0x2f372f, 0.006); w(-0.52, 0.52, 0.74, 1.2, 0x4c584a, 0.01); }
    m.box(0x3a4238, 1.3, 0.03, 0.66, 0, 1.62, 0, 'b'); figure(m, 'grant', 'bronze', 0.5, 0.04, 1.64, 0, -PI / 2);
  }, { ...o, hp: 40, H: 1.7 });
}

/** Canal Park in the southeast: the long pavilion with its cube of light, the jets one walks among. */
function canal(S) {
  const { put, jets } = S, W = 0x9a6b42;
  put('canal_park_pavilion', 'Canal Park', 464.95, 241.3, [1.7, 9.2, 0.95], (m) => {
    for (const e of [-1, 1]) { m.pic('grid', [e * 0.7, -e * -4.3], [e * 0.7, -e * 4.3], 0, 0.68); m.pic('grid', [-e * 0.7, e * 4.3], [e * 0.7, e * 4.3], 0, 0.68); }
    m.box(0xe9eae6, 1.75, 0.09, 9.2, 0, 0.68, 0).box(0x7f9468, 1.55, 0.012, 8.9, 0, 0.77, 0, 'b'); for (let i = 0; i < 15; i++) m.box(W, 0.05, 0.68, 0.34, -0.72, 0, -4.1 + i * 0.585, 'tb').box(W, 0.05, 0.68, 0.34, 0.72, 0, -4.1 + i * 0.585, 'tb');
    m.box(0xe8f0f2, 1.3, 0.85, 1.3, 0, 0.77, -3.7, 'b'); for (const s of [-1, 1]) for (const e of [-1, 1]) m.box(STEEL, 0.05, 0.87, 0.05, s * 0.65, 0.77, -3.7 + e * 0.65, 'b'); // (the acrylic cube that shines at night)
  }, { hp: 34, phone: 1, tint: 0xb0a898 });
  const c = [463.6, 248.4], b = put('canal_park_fountain', 'Canal Park', ...c, [2.9, 2.9, 0.06], (m) => m.lathe('granite', [[1.55, 0], [1.55, 0.115], [1.4, 0.115]], 24).disc(0x4c565a, 1.41, 24, 0, 0.09, 0), { hp: 14, soft: true, phone: 1 });
  if (b) jets.of(b, (j) => { for (let i = 0; i < 24; i++) { const a = i * 2.39996, r = 1.25 * Math.sqrt((i + 0.5) / 24); j.up(c[0] + cos(a) * r, 0.09, c[1] + sin(a) * r, 0.24 + hash(i, 3) * 0.34, 0.035); } });
  // (three little cubes of steel and stone, one to a block)
  for (const [x, z] of [[461.6, 215.4], [461.5, 234.6], [463.9, 198.4]]) put('canal_park_cube', 'Canal Park', x, z, [0.5, 0.5, 0.5], (m) => { m.box(0xd8dcdc, 0.5, 0.5, 0.5, 0, 0, 0, 'b'); for (let i = 0; i < 4; i++) m.box(STEEL, 0.52, 0.02, 0.52, 0, 0.1 + i * 0.11, 0); }, { hp: 6, lift: 'STEEL CUBE', power: 0.5 });
}

export function buildHonor(S) { secondWar(S); names(S); king(S); grant(S); canal(S); }
