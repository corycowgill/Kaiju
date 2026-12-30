// The small lots of Washington's map that nobody has made a design for, in the city's own masonry (desktops; phones keep the kit's blocks):
// Southwest's town houses and walk-ups of about 1960, flat roofs, brick in runs of one colour, white fascias, a front door and a wide pane to
// each; old shop houses downtown; terraces on the Hill and by the university; car parks. Each on its lot as the map settles it (lots.js).
import { fl, grow, box } from './dcOrders.js';
import { rect } from './dcMason.js';
import { STYLES } from './dcBlocks.js';
import { terrace } from './dcTown.js';

const PI = Math.PI, hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const BRICK = ['tanbrick', 'brick', 'sand', 'brown', 'cream', 'tanbrick'], ROOF = [0xdedcd6, 0xe4e3df, 0x9d968a, 0xd6d4cd];
/** A row of town houses, 1960: w along the street, its front on +z, a garden door and wide panes behind. */
function modern(m, r, e) {
  const { w, d, q } = e, n = Math.max(1, Math.round(w / 1.12)), s = w / n, H = Math.max(1.5, e.H), k = H > 1.85 ? 3 : 2, h = (H - 0.14) / k, run = 2 + Math.floor(q * 3), Z = d / 2, first = Math.floor(q * 6), tone = (i) => BRICK[(first + Math.floor(i / run) * 2) % BRICK.length];
  const side = (back) => { for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * s, x1 = x0 + s, x = (x0 + x1) / 2, st = tone(back ? n - 1 - i : i), t = i % 2 ? 1 : -1, W = s * 0.4, xd = x + t * s * 0.24, xw = x - t * s * 0.2, holes = [];
    m.wall(st, [x0, 0], [x1, 0], 0, H, x0);
    // (ground: the door beside a pane or, in every third run, a garage; over it bands of glass with a panel under them)
    const garage = !back && Math.floor(i / run) % 3 === 2 && s > 1; if (garage) m.pic('garage', [x - s * 0.36, 0.012], [x + s * 0.36, 0.012], 0, h * 0.8); else { m.pic(back ? 'pane' : 'aluDoor', [xd - 0.12, 0.014], [xd + 0.12, 0.014], 0.03, h * 0.82); m.pic('sash2', [xw - W / 2, 0.012], [xw + W / 2, 0.012], back ? 0.05 : 0.2, h * 0.82); if (!m.far && !back) m.box(0xe6e3da, 0.36, 0.035, 0.24, xd, h * 0.86, 0.12, 'n').box('concrete', 0.34, 0.03, 0.22, xd, 0, 0.11, 'n'); }
    for (let f = 1; f < k; f++) { const y = f * h, X = f % 2 ? x : xw; m.wall([0x3a4248, 0xd9d6cc, 0x7f8a8c][(first + f) % 3], [X - W * 0.62, 0.01], [X + W * 0.62, 0.01], y + 0.05, y + h * 0.3); m.pic('office', [X - W * 0.62, 0.012], [X + W * 0.62, 0.012], y + h * 0.3, y + h * 0.86); if (!m.far) m.box(0xe6e3da, W * 1.3, 0.03, 0.05, X, y + h * 0.87, 0.02, 'n'); }
    if (!m.far && i && i % run === 0) m.box(st, 0.1, H + 0.1, 0.12, x0, 0, 0.02, 'n');
  } };
  m.at(0, Z, 0, () => side(false)); m.at(0, -Z, PI, () => side(true));
  for (const t of [-1, 1]) m.at(t * w / 2, 0, t * PI / 2, () => { m.wall(tone(t > 0 ? n - 1 : 0), [-d / 2, 0], [d / 2, 0], 0, H, 0); for (let f = 0; f < k && d > 1.6; f++) m.pic('sash2', [-0.16, 0.012], [0.16, 0.012], f * h + h * 0.3, f * h + h * 0.82); });
  const R = rect(-w / 2, -d / 2, w / 2, d / 2); m.band(0xe9e7e0, [grow(R, 0.02)], H - 0.1, 0.14, 0.05); m.cap(ROOF[Math.floor(q * 37) % 4], [R], H); if (!m.far) for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * s; m.box(0xb9bcba, 0.26, 0.12, 0.26, x + 0.1, H, d * 0.16, 'b'); if (i % 2) m.box(0x8d8f8c, 0.3, 0.16, 0.24, x - 0.14, H, -d * 0.2, 'b'); }
}
/** An old shop house or two: the shop, two or three storeys of sashes, a bracketed cornice; a party wall each side. */
function shops(m, r, e) {
  const { w, d, q } = e, H = Math.max(1.6, e.H), n = Math.max(1, Math.round(w / 1.5)), s = w / n, T = 0.95, k = Math.max(1, Math.round((H - T - 0.2) / 0.62)), h = (H - T - 0.2) / k;
  for (const back of [false, true]) m.at(0, back ? -d / 2 : d / 2, back ? PI : 0, () => { for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * s, x1 = x0 + s, x = (x0 + x1) / 2, j = back ? n - 1 - i : i, st = ['brick', 'cream', 'brown', 0x8a5547, 'buff', 'tanbrick'][Math.floor(q * 41 + j * 2.7) % 6], tr = ['lime', 0x39433f, 'pale', 0x5a2f2a][Math.floor(q * 13 + j) % 4];
    m.wall(st, [x0, 0], [x1, 0], 0, H, x0); if (back) m.pic('aluDoor', [x - 0.12, 0.012], [x + 0.12, 0.012], 0, 0.55); else { m.wall(tr, [x0 + 0.04, 0.03], [x1 - 0.04, 0.03], 0, T); m.pic('shop', [x0 + 0.12, 0.04], [x + s * 0.12, 0.04], 0.14, T - 0.24); m.pic('door', [x + s * 0.18, 0.04], [x + s * 0.18 + 0.24, 0.04], 0.02, T - 0.24); m.box(tr, s, 0.1, 0.1, x, T - 0.06, 0.05, 'n'); }
    const c = Math.max(2, Math.round(s / 0.5)); for (let f = 0; f < k; f++) for (let a = 0; a < c; a++) { const X = x0 + (a + 0.5) * s / c, y = T + f * h; m.pic(f % 2 ? 'sash' : 'sashDark', [X - 0.1, 0.012], [X + 0.1, 0.012], y + h * 0.18, y + h * 0.8); if (!m.far && !back) m.box(tr, 0.28, 0.04, 0.04, X, y + h * 0.8, 0.02, 'nb'); }
    if (!back) { m.box(tr, s - 0.02, 0.16, 0.16, x, H - 0.14, 0.08, ''); if (!m.far) for (let a = 0; a < 5; a++) m.box(tr, 0.04, 0.1, 0.12, x0 + (a + 0.5) * s / 5, H - 0.24, 0.06, 'nt'); }
  } });
  for (const t of [-1, 1]) m.at(t * w / 2, 0, t * PI / 2, () => m.wall('brick', [-d / 2, 0], [d / 2, 0], 0, H, 0)); m.cap(0x8f8c86, [rect(-w / 2, -d / 2, w / 2, d / 2)], H - 0.01); if (!m.far) for (let i = 0; i <= n; i++) m.box('brick', 0.14, 0.3, 0.3, -w / 2 + 0.08 + i * (w - 0.16) / n, H, -d * 0.12, 'b', 0x3a3230);
}
const DECKS = new Set(['fill_b53', 'fill_b60']);
/** An entry for dcBuildings' builtModel: the house of lot o. way(x, z): how far off the nearest street's middle is. */
export function houseOn(o, way) {
  const q = hash(o.id), flat = Math.abs(o.w - o.d) < 0.6; let turn = 0, best = Infinity;
  // (its front: the side toward the nearest street, the long sides first)
  for (let k = 0; k < 4; k++) { const a = (o.rotY || 0) + k * PI / 2, w = k % 2 ? o.d : o.w, deep = k % 2 ? o.w : o.d, v = way(o.x + Math.sin(a) * deep * 0.5, o.z + Math.cos(a) * deep * 0.5) + (!flat && w < deep ? 6 : 0); if (v < best) { best = v; turn = k; } }
  const w = turn % 2 ? o.d : o.w, d = turn % 2 ? o.w : o.d, e = { id: 'lot_' + o.id, w, d, q, H: o.h, h: o.h, hm: Math.max(10, o.h * 5), room: 0, seed: Math.floor(q * 1e6), rot: (o.rotY || 0) + turn * PI / 2, ring: rect(-w / 2, -d / 2, w / 2, d / 2) };
  const south = o.x > 90 && o.x < 372 && o.z > 120, style = (name, p) => (m, r) => STYLES[name](m, r, o.h, p);
  if (DECKS.has(o.id)) return { ...e, make: style('garage', {}), stone: 0xa9a397 };
  if (o.h >= 4.2) return { ...e, make: south || o.x > 400 ? style('flats', { m: q < 0.5 ? 'tanbrick' : 'brick' }) : style('old', { m: ['cream', 'buff', 'brick', 'lime'][Math.floor(q * 4)] }), stone: 0xb9a88e };
  if (south) return { ...e, make: Math.min(w, d) > 5 ? style('low', { m: 'tanbrick' }) : modern, stone: 0x9a7a62 };
  if (Math.min(w, d) > 5.2) return { ...e, make: style('low', { m: q < 0.5 ? 'brick' : 'tanbrick' }), stone: 0x8b5a48 };
  return { ...e, make: (o.x > 380 || o.x < -185) && o.h < 2.6 && d > 1.5 ? terrace : shops, stone: 0x8b5a48 };
}
