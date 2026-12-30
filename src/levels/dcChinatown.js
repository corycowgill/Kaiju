// Chinatown: the Friendship Archway over H Street just east of 7th (Alfred Liu, 1986: seven roofs of golden tile on two red
// piers, some 14 m high), and the crossings of 7th and H with the twelve beasts of the zodiac let into them.
// (At the houses' own scale: the kerb of H Street comes in to it, dc_lanes.json.)
import { tube } from './dcSites.js';
import { words } from './dcMason.js';

const PI = Math.PI, RED = 0x9a1a16, GOLD = 0xb8862a, TILE = 0xb8641a, DEEP = 0x1f4c5c, GREEN = 0x2a6a52, STONE = 0xc9c5ba;
const han = (...c) => String.fromCodePoint(...c), SERIF = '700 %px "Songti SC", SimSun, "Noto Serif CJK TC", serif';
const R = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Scrollwork: a run of curls from x0 to x1, as the carvers and painters of such a gate fill every field. */
const curls = (g, x0, x1, y, h, c, lw, n) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / n, r = h * (0.24 + 0.12 * R(i)), s = i % 2 ? 1 : -1, a = R(i + 9) * 6; g.beginPath(); g.arc(x, y + s * h * 0.16, r, a, a + 4.4); g.stroke(); g.beginPath(); g.arc(x + r * 0.9, y - s * h * 0.2, r * 0.55, a + 2, a + 5.6); g.stroke(); } };

function pictures() {
  const beam = (key, bg, field) => words('', '#fff', bg, { key, h: 48, w: 420, draw(g, W, H, u) {
    const f = (c, x, y, w, h) => { g.fillStyle = u(c); g.fillRect(x, y, w, h); }; f(bg, 0, 0, W, H); f('#c79a3a', 0, 0, W, 3); f('#c79a3a', 0, H - 3, W, 3);
    for (const [s, x0] of [[1, 0], [-1, W]]) for (let i = 0; i < 4; i++) { g.fillStyle = u(['#2f7a5c', '#dfe4d4', '#234c86', '#5aa58a'][i]); g.beginPath(); const x = x0 + s * (18 + i * 16); g.moveTo(x, 3); g.lineTo(x + s * 12, 3); g.lineTo(x + s * 24, H / 2); g.lineTo(x + s * 12, H - 3); g.lineTo(x, H - 3); g.lineTo(x + s * 12, H / 2); g.fill(); }
    f('#c79a3a', 104, 6, W - 208, H - 12); f(field, 107, 9, W - 214, H - 18); curls(g, 112, W - 112, H / 2, H * 0.62, u('#e2b84c'), 2.6, 16); curls(g, 4, 20, H / 2, H * 0.6, u('#e2b84c'), 2, 1); curls(g, W - 20, W - 4, H / 2, H * 0.6, u('#e2b84c'), 2, 1);
  } });
  return {
    beam: beam('archbeam', '#2b6a6e', '#1f3f7a'), beam2: beam('archbeam2', '#28587e', '#2d6b50'),
    open: words('', '#fff', '#2a1410', { key: 'archopen', h: 48, w: 300, draw(g, W, H, u) { g.fillStyle = u('#2a1410'); g.fillRect(0, 0, W, H); curls(g, 2, W - 2, H / 2, H * 0.9, u('#d8a83a'), 4, 13); curls(g, 10, W - 10, H / 2, H * 0.7, u('#a87a22'), 3, 12); } }),
    ovals: words('', '#fff', '#3a7a64', { key: 'archovals', h: 40, w: 420, draw(g, W, H, u) { g.fillStyle = u('#3f7f6a'); g.fillRect(0, 0, W, H); curls(g, 0, W, H / 2, H * 0.7, u('#9cc0a0'), 1.6, 26); for (let i = 0; i < 8; i++) { const x = (i + 0.5) * W / 8; g.fillStyle = u('#d8a83a'); g.beginPath(); g.ellipse(x, H / 2, 19, 13, 0, 0, 7); g.fill(); g.fillStyle = u('#a8281c'); g.beginPath(); g.ellipse(x, H / 2, 16, 10.5, 0, 0, 7); g.fill(); curls(g, x - 13, x + 13, H / 2, 16, u('#e8c050'), 1.6, 3); } } }),
    dragon: words('', '#fff', '#7a1814', { key: 'archdragon', h: 96, w: 128, draw(g, W, H, u) { g.fillStyle = u('#5c120e'); g.fillRect(0, 0, W, H); curls(g, 4, W - 4, H * 0.28, H * 0.5, u('#b8862a'), 4, 6); curls(g, 4, W - 4, H * 0.72, H * 0.5, u('#d8a83a'), 5, 6); g.strokeStyle = u('#f0cc62'); g.lineWidth = 9; g.beginPath(); g.moveTo(8, H * 0.7); g.bezierCurveTo(W * 0.3, H * 0.1, W * 0.4, H * 1.1, W * 0.62, H * 0.5); g.quadraticCurveTo(W * 0.72, H * 0.15, W * 0.88, H * 0.34); g.stroke(); g.fillStyle = u('#f0cc62'); g.beginPath(); g.arc(W * 0.87, H * 0.36, 9, 0, 7); g.fill(); g.strokeStyle = u('#c79a3a'); g.lineWidth = 5; g.strokeRect(2.5, 2.5, W - 5, H - 5); } }),
    plaque: words(han(0x57ce, 0x570b, 0x4e2d), '#b08a34', '#dfe0d8', { key: 'archname', h: 96, w: 190, size: 0.6, font: SERIF, draw(g, W, H, u) { g.fillStyle = u('#b8862a'); g.fillRect(0, 0, W, H); curls(g, 0, W, 7, 14, u('#f0cc62'), 2.4, 14); curls(g, 0, W, H - 7, 14, u('#f0cc62'), 2.4, 14); g.fillStyle = u('#e4e5de'); g.fillRect(15, 14, W - 30, H - 28); } }),
    tiles: words('', '#fff', '#c87820', { key: 'archtiles', h: 64, w: 64, draw(g, W, H, u) { for (let i = 0; i < 4; i++) { const x = i * W / 4, v = g.createLinearGradient(x, 0, x + W / 4, 0); v.addColorStop(0, u('#6a3410')); v.addColorStop(0.3, u('#d88a2c')); v.addColorStop(0.5, u('#eda94a')); v.addColorStop(0.75, u('#b8641a')); v.addColorStop(1, u('#6a3410')); g.fillStyle = v; g.fillRect(x, 0, W / 4, H); } g.fillStyle = 'rgba(60,24,6,.45)'; for (let y = 10; y < H; y += 13) g.fillRect(0, y, W, 2); } }),
    eave: words('', '#fff', '#7a1814', { key: 'archeave', h: 32, w: 64, draw(g, W, H, u) { g.fillStyle = u('#1c3c3a'); g.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { const x = (i + 0.5) * W / 4; g.fillStyle = u('#e0962e'); g.beginPath(); g.arc(x, 8, 6.4, 0, 7); g.fill(); g.fillStyle = u('#8a4a14'); g.beginPath(); g.arc(x, 8, 3, 0, 7); g.fill(); g.fillStyle = u('#a8281c'); g.fillRect(x - 4.5, 18, 9, 9); g.fillStyle = u('#ece6cc'); g.fillRect(x - 2.6, 20, 5.2, 5); } } }),
    bracket: words('', '#fff', '#173038', { key: 'archbracket', h: 64, w: 128, draw(g, W, H, u) { g.fillStyle = u('#0f2026'); g.fillRect(0, 0, W, H); for (let r = 0; r < 4; r++) for (let i = -1; i < 6; i++) { const w = 13 + r * 0, x = i * 25.6 + (r % 2 ? 12.8 : 0) - 0, y = H - 14 - r * 15; g.fillStyle = u(r % 2 ? '#2f7a5c' : '#2a5a8c'); g.fillRect(x + 3, y, w + 6, 9); g.fillStyle = u('#e4e6d8'); g.fillRect(x + 3, y + 8, w + 6, 1.8); g.fillStyle = u('#c79a3a'); g.fillRect(x + 8, y - 4, 8, 5); } } }),
    underside: words('', '#fff', '#1c3c3a', { key: 'archunder', h: 32, w: 64, draw(g, W, H, u) { g.fillStyle = u('#17332f'); g.fillRect(0, 0, W, H); g.fillStyle = u('#a8281c'); for (let i = 0; i < 8; i++) g.fillRect(i * 8 + 2, 0, 4, H); } }),
  };
}

/** A roof of golden tile about cx: L its half length at the eaves and D its half depth, E the ridge's half length, y the eaves, H the rise; b: how far down its brackets reach, in to [li, di]. */
function roof(m, T, cx, y, L, D, E, H, b, li, di) {
  const far = m.far, nx = far ? 4 : 8, nt = far ? 2 : 3, nz = far ? 2 : 3, up = 0.1 + L * 0.055;
  // (the slope hollows as it falls, and the corners turn up)
  const pt = (u, v, t) => { const l = L + (E - L) * t, d = D * (1 - t * 0.96), k = Math.max(Math.abs(u) ** 5, 0) * Math.abs(v) ** 3 * (1 - t) ** 2; return [cx + u * l * (1 + 0.04 * k), y + H * t ** 1.45 + up * k, v * d * (1 + 0.1 * k)]; };
  for (const s of [-1, 1]) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) { const u0 = s * (-1 + 2 * i / nx), u1 = s * (-1 + 2 * (i + 1) / nx), t0 = j / nt, t1 = (j + 1) / nt; m.panel(T.tiles, pt(u0, s, t0), pt(u1, s, t0), pt(u1, s, t1), pt(u0, s, t1)); }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nt; j++) { const v0 = -s * (-1 + 2 * i / nz), v1 = -s * (-1 + 2 * (i + 1) / nz), t0 = j / nt, t1 = (j + 1) / nt; m.panel(T.tiles, pt(s, v0, t0), pt(s, v1, t0), pt(s, v1, t1), pt(s, v0, t1)); }
    // the edge of the eaves, and what is seen under them
    const drop = (p) => [p[0], p[1] - 0.075, p[2]], inn = (u, v) => [cx + u * li, y - b, v * di], mid = (u, v) => [cx + u * (li + (L - li) * 0.55), y - 0.09, v * (di + (D - di) * 0.55)];
    for (let i = 0; i < nx; i++) { const u0 = s * (-1 + 2 * i / nx), u1 = s * (-1 + 2 * (i + 1) / nx), a = pt(u0, s, 0), c = pt(u1, s, 0); m.panel(T.eave, drop(a), drop(c), c, a); m.panel(T.underside, mid(u0, s), mid(u1, s), drop(c), drop(a)); }
    for (let i = 0; i < nz; i++) { const v0 = -s * (-1 + 2 * i / nz), v1 = -s * (-1 + 2 * (i + 1) / nz), a = pt(s, v0, 0), c = pt(s, v1, 0); m.panel(T.eave, drop(a), drop(c), c, a); m.panel(T.underside, mid(s, v0), mid(s, v1), drop(c), drop(a)); }
    const k = Math.max(1, Math.round(li * 2.4)); for (let i = 0; i < k; i++) { const u0 = s * (-1 + 2 * i / k), u1 = s * (-1 + 2 * (i + 1) / k); m.panel(T.bracket, inn(u0, s), inn(u1, s), mid(u1, s), mid(u0, s)); }
    m.panel(T.bracket, inn(s, s), inn(s, -s), mid(s, -s), mid(s, s));
    // ridges down the corners with their file of little beasts, and the two great ones that bite the ends of the top
    for (const v of [-1, 1]) {
      const P = (far ? [0, 0.5, 1] : [0, 0.2, 0.45, 0.7, 1]).map((t) => { const q = pt(s, v, t); return [q[0], q[1] + 0.02, q[2]]; }); tube(m, TILE, P, 0.026, far ? 3 : 4);
      if (!far) for (let i = 0; i < 4; i++) { const q = pt(s, v, 0.06 + i * 0.11); m.box(TILE, 0.028, 0.075, 0.028, q[0], q[1] + 0.03, q[2]).box(0xd88a2c, 0.034, 0.03, 0.034, q[0], q[1] + 0.09, q[2]); }
    }
    const e = cx + s * E, t = y + H; tube(m, 0xc87820, [[e - s * 0.02, t, 0], [e + s * 0.05, t + 0.1, 0], [e + s * 0.02, t + 0.19, 0], [e - s * 0.06, t + 0.2, 0], [e - s * 0.07, t + 0.14, 0]], far ? 0.04 : [0.05, 0.055, 0.045, 0.035, 0.02], far ? 4 : 6);
  }
  m.box(TILE, E * 2, 0.085, 0.07, cx, y + H - 0.02, 0).box(0xd88a2c, E * 2 + 0.02, 0.025, 0.085, cx, y + H + 0.065, 0);
}

function archway(m) { const from = m.P.length; gate(m); for (let i = from; i < m.P.length; i++) m.P[i] *= 0.76; }
function gate(m) {
  const T = pictures(), far = m.far, Z = 0.13, both = (name, x0, x1, y0, y1, z) => { m.pic(name, [x0, z], [x1, z], y0, y1); m.pic(name, [x1, -z], [x0, -z], y0, y1); };
  const X = 2.85;
  for (const s of [-1, 1]) {
    // the pier: a carved block of white marble, a red shaft, painted where the beams come in
    m.box(STONE, 0.62, 0.08, 0.62, s * X, 0).box(STONE, 0.52, 0.5, 0.52, s * X, 0.08).box(STONE, 0.6, 0.07, 0.6, s * X, 0.58).box(STONE, 0.5, 0.05, 0.5, s * X, 0.65); if (!far) for (const e of [-1, 1]) for (let i = 0; i < 5; i++) m.box(0xa9a598, 0.05, 0.05, 0.012, s * X - 0.2 + i * 0.1, 0.6, e * 0.3, 'b');
    m.lathe(RED, [[0.125, 0.7], [0.115, 0.78], [0.108, 1.74]], far ? 8 : 14, s * X, 0).lathe(GREEN, [[0.112, 1.74], [0.112, 2.36], [0.13, 2.38], [0.13, 2.44], [0.001, 2.46]], far ? 8 : 14, s * X, 0); for (const y of [1.74, 1.93, 2.12, 2.31]) m.lathe(GOLD, [[0.12, y], [0.12, y + 0.03]], far ? 8 : 14, s * X, 0);
    // the scrolled brackets under the beam
    m.quad(DEEP, [s * (X - 0.1), 1.2, 0.05], [s * (X - 0.24), 1.3, 0.05], [s * (X - 0.24), 1.74, 0.05], [s * (X - 0.1), 1.74, 0.05]).quad(DEEP, [s * (X - 0.24), 1.3, -0.05], [s * (X - 0.1), 1.2, -0.05], [s * (X - 0.1), 1.74, -0.05], [s * (X - 0.24), 1.74, -0.05]);
    for (const e of [-1, 1]) { const a = [s * (X - 0.1), 1.6], b = [s * (X - 1.0), 1.7]; both(T.open, Math.min(a[0], b[0]), Math.max(a[0], b[0]), 1.6, 1.745, 0.05); void e; } if (!far) tube(m, GOLD, [[s * (X - 0.12), 1.24, 0], [s * (X - 0.3), 1.5, 0], [s * (X - 0.55), 1.62, 0], [s * (X - 1.0), 1.7, 0]], [0.05, 0.05, 0.04, 0.02], 5);
  }
  // the two painted beams with the carved strip between them, hung from two posts that end in gilded lotus buds
  m.box(DEEP, X * 2 - 0.18, 0.19, Z * 2 - 0.02, 0, 1.745, 0, 'b').box(0x3a1a14, X * 2 - 0.18, 0.19, 0.12, 0, 1.93).box(DEEP, X * 2 - 0.18, 0.2, Z * 2 - 0.02, 0, 2.115, 0);
  for (const [a, b] of [[-X + 0.1, -1.1], [-1.0, 1.0], [1.1, X - 0.1]]) { both(T.beam, a, b, 1.745, 1.935, Z); both(T.beam2, a, b, 2.115, 2.315, Z); both(T.open, a, b, 1.935, 2.115, 0.065); if (!far) for (let i = 1, n = Math.round((b - a) / 0.42); i < n; i++) m.box(RED, 0.05, 0.18, 0.18, a + (b - a) * i / n, 1.935); }
  for (const s of [-1, 1]) { m.box(0x2d6b50, 0.17, 0.6, 0.34, s * 1.05, 1.73).box(GOLD, 0.19, 0.03, 0.36, s * 1.05, 2.0).box(GOLD, 0.19, 0.03, 0.36, s * 1.05, 2.2).lathe(GOLD, [[0.001, 1.47], [0.06, 1.5], [0.1, 1.58], [0.075, 1.66], [0.1, 1.7], [0.09, 1.74]], far ? 6 : 12, s * 1.05); }
  m.box(GREEN, 3.02, 0.14, 0.2, 0, 2.315); both(T.ovals, -1.5, 1.5, 2.318, 2.452, 0.103);
  // the middle tower with the name on it, the two side ones with their gilded dragons
  for (const s of [-1, 1]) m.box(RED, 0.12, 0.78, 0.18, s * 0.6, 2.45).box(GOLD, 0.13, 0.03, 0.19, s * 0.6, 2.98).box(GOLD, 0.13, 0.03, 0.19, s * 0.6, 2.5);
  m.box(0x7a1814, 1.1, 0.6, 0.12, 0, 2.45).box(DEEP, 1.1, 0.18, 0.17, 0, 3.04); both(T.plaque, -0.53, 0.53, 2.48, 3.02, 0.064); both(T.beam2, -0.54, 0.54, 3.05, 3.21, 0.088);
  for (const s of [-1, 1]) { const c = s * 2.0; for (const e of [-1, 1]) m.box(RED, 0.1, 0.68, 0.17, c + e * 0.42, 2.31); m.box(0x7a1814, 0.76, 0.5, 0.1, c, 2.32).box(DEEP, 0.76, 0.15, 0.16, c, 2.82); both(T.dragon, c - 0.36, c + 0.36, 2.34, 2.81, 0.054); both(T.beam, c - 0.37, c + 0.37, 2.83, 2.96, 0.083); }
  roof(m, T, 0, 3.6, 1.08, 0.5, 0.72, 0.27, 0.38, 0.62, 0.1);
  for (const s of [-1, 1]) { roof(m, T, s * 2.0, 3.3, 0.94, 0.46, 0.6, 0.25, 0.34, 0.48, 0.1); roof(m, T, s * 1.16, 2.8, 0.42, 0.34, 0.26, 0.2, 0.3, 0.3, 0.08); roof(m, T, s * 2.98, 2.72, 0.5, 0.36, 0.3, 0.2, 0.3, 0.2, 0.08); }
}

// the zodiac's twelve, rat to pig, three to a crossing
const BEASTS = [0x9f20, 0x725b, 0x864e, 0x5154, 0x9f8d, 0x86c7, 0x99ac, 0x7f8a, 0x7334, 0x96de, 0x72d7, 0x8c6c];
export function buildChinatown(S) {
  const arch = S.put('friendship_archway', 'Friendship Archway', 146.1, -261.35, [5.0, 0.8, 3.05], archway, { ry: PI / 2, hp: 14, tile: 'chinatown', H: 3, tint: 0xa84a24, phone: true, lift: 'FRIENDSHIP ARCHWAY', power: 0.9 });
  if (arch) { arch.isBridge = true; arch.obb = { hw: 2.5, hd: 0.4, c: 0, s: 1 }; }
  if (S.dry || S.shut(140, -261, 4)) return;
  S.still('chinatown', 140.1, -261.4, 0, 1, (m) => {
    BEASTS.forEach((b, i) => {
      const seal = words(han(b), '#f4d27a', '#8a1c16', { key: 'zodiac', h: 96, w: 96, size: 0.62, font: SERIF, draw(g, W, H, u) { g.fillStyle = u('#7c4a3a'); g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 8) for (let x = -8 + (y / 8 % 2) * 8; x < W; x += 16) { g.fillStyle = u(R(x + y * 3) < 0.5 ? '#93594a' : '#844c3c'); g.fillRect(x + 0.6, y + 0.6, 14.8, 6.8); } const c = (r, f) => { g.fillStyle = u(f); g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.fill(); }; c(46, '#d8a83a'); c(43, '#8a1c16'); c(37, '#d8a83a'); c(35, '#9a221a'); g.strokeStyle = u('#e8c050'); g.lineWidth = 1.6; for (let a = 0; a < 20; a++) { g.beginPath(); g.arc(W / 2 + Math.cos(a * PI / 10) * 40, H / 2 + Math.sin(a * PI / 10) * 40, 2, 0, 5); g.stroke(); } } });
      const side = i / 3 | 0, o = (i % 3 - 1) * 1.12, [x, z] = [[4.25, o], [-4.25, o], [o, 4.25], [o, -4.25]][side], h = 0.5, y = 0.088; m.panel(seal, [x - h, y, z + h], [x + h, y, z + h], [x + h, y, z - h], [x - h, y, z - h]);
    });
  });
}
