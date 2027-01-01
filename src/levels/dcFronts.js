// Washington's ground floors (assets/levels/dc_fronts.json, made by tools/build_dc_fronts.py; the names from OpenStreetMap, ODbL 1.0): shops,
// cafes, bars, banks, the lobbies of the offices, the hotels' canopies with their flags, the theatres' marquees, each quarter in its dress:
// bronze and limestone downtown, red, green and gold with Chinese signs in Chinatown, painted wood and awnings on the Hill, black steel at the
// Wharf and the Navy Yard. A front falls on its face into the street when its house goes, or when it is kicked in.
// Units: .2 u a metre along the ground; a front is as high as the people who use it. +X east, -Z north.
import * as THREE from 'three';
import { drape } from '../groundStand.js';
import { isMobile, Q_LOW } from '../quality.js';
import { Mason, smooth, words, GAIN } from './dcMason.js';
import { tube, IRON, STEEL } from './dcSites.js';
import { hash } from './grantPark.js';

export const FRONTS_URL = './assets/levels/dc_fronts.json';
const H = 1.14, DOOR = 0.8, W = 2048, ROW = 40, PI = Math.PI;
const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Helvetica Neue", Arial, sans-serif', FAT = '"Arial Black", Impact, sans-serif';
// quarter: { wall, frame, board: [ground, letters], font, awn (null: none), steel: a flat canopy instead }
const DRESS = {
  penn: { wall: ['lime', 'granite', 'cream', 'brick', 'buff'], frame: [0x3a3026, 0x1f2224, 0x4a3a22], board: [['#1d2022', '#ecdcae'], ['#2c211a', '#e8cf94'], ['#1c2f4a', '#f2efe4'], ['#4a1c22', '#f3dfb6'], ['#ece6d8', '#2a2622']], font: [SERIF, SANS, SERIF], awn: [0x1d2022, 0x5a1c24, 0x1f3a5a, 0x24463a, null, null] },
  chinatown: { wall: ['brick', 'buff', 0x7c1f1c, 'cream'], frame: [0x7c1a18, 0x1f5a40, 0x2a2220], board: [['#b01c18', '#ffd86a'], ['#155a3c', '#ffe9a0'], ['#f0c030', '#9c1814'], ['#7a1412', '#ffe08a']], font: [FAT, SANS, SERIF], awn: [0xb02420, 0x1c6244, 0xd09a24, null] },
  hill: { wall: ['brick', 0x3f5246, 0x30405a, 'cream', 0x6a2a28, 'tanbrick'], frame: [0x24382e, 0x1f2224, 0x5a2420, 0xe6e0d0], board: [['#22382c', '#f0dca0'], ['#7a2420', '#fbeecb'], ['#24344e', '#f4ead0'], ['#f2ead6', '#2c2a28'], ['#1d1f21', '#f0e6cc']], font: [SERIF, SERIF, SANS], awn: [0x24463a, 0x7a2420, 0x24344e, 0xc8982c, null] },
  wharf: { wall: [0x26292b, 'brick', 0x3a4044, 'granite'], frame: [0x17191a, 0x22282b], board: [['#17191b', '#ffffff'], ['#f4f2ea', '#17191b'], ['#1f5668', '#ffffff'], ['#c4522a', '#ffffff']], font: [SANS, FAT, SANS], awn: [0x24282a, 0x1f5668, 0xc4522a, null, null], steel: 1 },
  foggy: { wall: ['granite', 'lime', 0x4a5054], frame: [0x2a2e30, 0x5c6468], board: [['#24282b', '#ffffff'], ['#f0eee6', '#24282b'], ['#1c3a5a', '#ffffff'], ['#5a2430', '#f6e6c8']], font: [SANS, SERIF], awn: [0x24282a, 0x1c3a5a, null, null], steel: 1 },
  sw: { wall: ['concrete', 'granite'], frame: [0x3a4044, 0x4a3a2a], board: [['#24405e', '#ffffff'], ['#e8e4d8', '#24303a'], ['#5a2a24', '#f6ead0']], font: [SANS], awn: [0x24405e, null, null], steel: 1 },
};
DRESS.west = DRESS.penn; DRESS.yard = { ...DRESS.wharf, wall: ['brick', 'brown', 0x2a2d2f] };
const pick = (l, k) => l[Math.floor((k % 1) * 0.9999 * l.length)];

// ---- what is seen through the panes ----
const dots = (g, u, l, n, f) => { for (let i = 0; i < n; i++) { g.fillStyle = u(l[i % l.length]); f(i); } };
const INSIDE = {
  cafe: (g, w, h, u) => { g.fillStyle = u('#6b4a30'); g.fillRect(0, 0, w, h); g.fillStyle = u('#20211f'); g.fillRect(8, 14, w - 16, 34); g.fillStyle = u('#e8e2cc'); for (let i = 0; i < 15; i++) g.fillRect(14 + (i % 3) * (w - 28) / 3, 20 + Math.floor(i / 3) * 5, (w - 40) / 3 * (0.5 + (i * 7 % 5) / 10), 2); g.fillStyle = u('#b98a58'); g.fillRect(0, h - 42, w, 42); g.fillStyle = u('#d8c29a'); g.fillRect(0, h - 46, w, 5); dots(g, u, ['#a8b4b8', '#8c5a34', '#e8dcc0'], 7, (i) => g.fillRect(10 + i * (w - 20) / 7, h - 60 - (i % 3) * 4, 12, 14 + (i % 3) * 4)); dots(g, u, ['#ffe9b0'], 4, (i) => { g.beginPath(); g.arc(20 + i * (w - 40) / 3, 10, 6, 0, 7); g.fill(); }); },
  food: (g, w, h, u) => { g.fillStyle = u('#4a2f26'); g.fillRect(0, 0, w, h); g.fillStyle = u('#7a4a34'); g.fillRect(0, 34, w, h * 0.42); dots(g, u, ['#c9a45a', '#8a9aa0', '#b86a4a'], 3, (i) => g.fillRect(14 + i * w / 3, 40, w / 3 - 26, 24)); dots(g, u, ['#f6efe0'], 3, (i) => { g.beginPath(); g.ellipse(w * (0.2 + i * 0.3), h - 24, 24, 7, 0, 0, 7); g.fill(); }); dots(g, u, ['#ffdf9a'], 3, (i) => { g.fillRect(w * (0.2 + i * 0.3) - 1, 0, 2, 16); g.beginPath(); g.arc(w * (0.2 + i * 0.3), 20, 8, 0, 7); g.fill(); }); g.fillStyle = u('#2a1a14'); for (let i = 0; i < 3; i++) g.fillRect(w * (0.2 + i * 0.3) - 2, h - 20, 4, 20); },
  bar: (g, w, h, u) => { g.fillStyle = u('#1c1614'); g.fillRect(0, 0, w, h); for (let r = 0; r < 3; r++) { g.fillStyle = u('#e8a24a'); g.fillRect(10, 18 + r * 24, w - 20, 20); dots(g, u, ['#3a5a34', '#8a3a1c', '#c8d0c8', '#5a3018', '#d8b060'], 16, (i) => g.fillRect(14 + i * (w - 30) / 16, 21 + r * 24 + (i % 3) * 2, 5, 17 - (i % 3) * 2)); } g.fillStyle = u('#4a2c1c'); g.fillRect(0, h - 30, w, 30); g.fillStyle = u('#8a5a34'); g.fillRect(0, h - 33, w, 5); },
  shop: (g, w, h, u) => { g.fillStyle = u('#d8cdb8'); g.fillRect(0, 0, w, h); g.fillStyle = u('#efe6d2'); g.fillRect(0, 0, w, 30); g.fillStyle = u('#5a5044'); g.fillRect(8, 38, w - 16, 3); dots(g, u, ['#2c4a6a', '#a83a3a', '#e6dcc4', '#3a3a3c', '#c89a4a', '#5a7a5a'], 18, (i) => g.fillRect(12 + i * (w - 26) / 18, 41, 7, 34 + (i * 5 % 4) * 3)); g.fillStyle = u('#8a6a48'); g.fillRect(14, h - 28, w - 28, 28); dots(g, u, ['#a83a3a', '#2c4a6a', '#e8e0d0', '#d0a040'], 6, (i) => g.fillRect(20 + i * (w - 42) / 6, h - 38, 16, 10)); },
  goods: (g, w, h, u) => { g.fillStyle = u('#e4e2d8'); g.fillRect(0, 0, w, h); for (let r = 0; r < 5; r++) { g.fillStyle = u('#7c7a72'); g.fillRect(4, 26 + r * 21, w - 8, 3); dots(g, u, ['#c43a34', '#2a6aa8', '#e8c040', '#3a8a58', '#f4f2ea', '#8a4a9a', '#e07a30'], 17, (i) => g.fillRect(7 + i * (w - 14) / 17, 26 + r * 21 - 9 - ((i * 7 + r) % 4) * 2, 7, 9 + ((i * 7 + r) % 4) * 2)); } },
  bank: (g, w, h, u) => { g.fillStyle = u('#b9b4a6'); g.fillRect(0, 0, w, h); g.fillStyle = u('#8a7a64'); g.fillRect(0, 26, w, 44); g.fillStyle = u('#f4ecd6'); g.fillRect(10, 8, w - 20, 5); g.fillStyle = u('#4a3a2a'); g.fillRect(20, h - 44, w - 60, 44); g.fillStyle = u('#d8d2c4'); g.fillRect(16, h - 48, w - 52, 5); dots(g, u, ['#3a6a34', '#4a7a3c'], 9, (i) => { g.beginPath(); g.ellipse(w - 22 + (i % 3 - 1) * 8, h - 56 - (i % 4) * 7, 8, 5, i, 0, 7); g.fill(); }); g.fillStyle = u('#e8e4da'); g.fillRect(w - 31, h - 34, 18, 34); },
  lobby: (g, w, h, u) => { g.fillStyle = u('#cfc3aa'); g.fillRect(0, 0, w, h); g.strokeStyle = u('#a8977a'); g.lineWidth = 2; for (let x = 0; x < w; x += 34) g.strokeRect(x, 16, 34, 58); g.fillStyle = u('#fff4d2'); g.fillRect(0, 6, w, 6); g.fillStyle = u('#7a8488'); g.fillRect(w * 0.62, 34, 20, 58); g.fillRect(w * 0.62 + 24, 34, 20, 58); g.fillStyle = u('#5a4230'); g.fillRect(14, h - 50, w * 0.44, 28); g.fillStyle = u('#8d8371'); g.fillRect(0, h - 22, w, 22); },
  hotel: (g, w, h, u) => { g.fillStyle = u('#6a3a28'); g.fillRect(0, 0, w, h); g.fillStyle = u('#e8d0a0'); g.fillRect(0, 0, w, 20); for (const x of [18, w - 30]) { g.fillStyle = u('#ead9b4'); g.fillRect(x, 20, 12, h - 40); } dots(g, u, ['#fff2c0', '#ffd98a'], 18, (i) => { g.beginPath(); g.arc(w / 2 + Math.cos(i * 0.7) * 22, 34 + Math.sin(i * 0.7) * 9, 4, 0, 7); g.fill(); }); g.fillStyle = u('#8a2a30'); g.fillRect(0, h - 20, w, 20); g.fillStyle = u('#3a2418'); g.fillRect(w * 0.32, h - 52, w * 0.36, 32); },
  ducks: (g, w, h, u) => { g.fillStyle = u('#7a2a1a'); g.fillRect(0, 0, w, h); g.fillStyle = u('#f0c868'); g.fillRect(0, 0, w, 12); g.fillStyle = u('#c8c8c0'); g.fillRect(0, 26, w, 3); dots(g, u, ['#a8481c', '#8a3412', '#b85a24'], 8, (i) => { const x = 14 + i * (w - 28) / 7; g.beginPath(); g.ellipse(x, 58, 7, 17, 0, 0, 7); g.fill(); g.fillRect(x - 1.5, 28, 3, 16); }); g.fillStyle = u('#e8e2d2'); g.fillRect(0, h - 34, w, 34); dots(g, u, ['#c8241c', '#e8b030', '#2a7a4a'], 6, (i) => g.fillRect(10 + i * (w - 20) / 6, h - 46, 16, 12)); },
};
const seen = (k) => words('', '#fff', '#444', { key: 'in ' + k, h: 128, w: 168, draw: INSIDE[k] });
const VIEW = { shop: ['shop', 'goods', 'shop'], cafe: ['cafe'], food: ['food', 'cafe', 'food'], bar: ['bar'], bank: ['bank'], hotel: ['hotel'], theatre: ['hotel'], lobby: ['lobby'] };

/** The sheet with all the names: name|board -> [u0, v0, u1, v1, long: how many times as wide as high]. */
function paint(rows) {
  const q = isMobile ? 0.5 : 1, c = document.createElement('canvas'), g = c.getContext('2d'), at = new Map(); let x = 0, y = 0;
  const under = (() => { const t = new THREE.Color(); return (s) => { t.set(s); t.r /= GAIN; t.g /= GAIN; t.b /= GAIN; return '#' + t.getHexString(); }; })();
  const jobs = rows.map(([name, [bg, fg], font, up]) => { const t = (up ? name.toUpperCase() : name).slice(0, 34); g.font = `bold ${ROW * 0.64}px ${font}`; const w = Math.min(560, Math.ceil(g.measureText(t).width) + 26); if (x + w > W) { x = 0; y += ROW; } const j = { k: name + bg, t, w, x, y, bg, fg, font }; x += w; return j; });
  const High = Math.min(4096, 2 ** Math.ceil(Math.log2(y + ROW))), s = Math.min(1, High / (y + ROW)); c.width = W * q; c.height = High * q; g.scale(q, q * s); g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const j of jobs) { g.fillStyle = under(j.bg); g.fillRect(j.x, j.y, j.w, ROW); g.strokeStyle = under(j.fg); g.globalAlpha = 0.45; g.lineWidth = 1.5; g.strokeRect(j.x + 3, j.y + 3, j.w - 6, ROW - 6); g.globalAlpha = 1; g.fillStyle = under(j.fg); g.font = `bold ${ROW * 0.64}px ${j.font}`; g.fillText(j.t, j.x + j.w / 2, j.y + ROW * 0.54, j.w - 18); at.set(j.k, [(j.x + 0.8) / W, (j.y + ROW - 0.8) * s / High, (j.x + j.w - 0.8) / W, (j.y + 0.8) * s / High, j.w / ROW]); }
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = isMobile ? 2 : 8;
  const mat = smooth().clone(); mat.name = 'dc shop signs'; mat.map = map; mat.userData = { dcFacade: true }; return { at, mat };
}

/** c: { scene, world, animators, buildings, lite, shut(x, z) }; data: dc_fronts.json. */
export function hangFronts(c, data) {
  const { scene, world, animators, buildings, lite } = c, near = new Map(), key = (x, z) => Math.round(x / 4) + ':' + Math.round(z / 4);
  for (const b of buildings) { const k = key(b.x, b.z); if (!near.has(k)) near.set(k, []); near.get(k).push(b); }
  const house = ([id, x, z]) => { let best = null, d = 1.2; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of near.get((Math.round(x / 4) + i) + ':' + (Math.round(z / 4) + j)) || []) { const e = Math.hypot(b.x - x, b.z - z); if ((b.landmarkId || b.layoutId || '') === id && e < d) { d = e; best = b; } } return best; };
  const own = data.houses.map(house);
  const list = data.fronts.filter((f, i) => !lite || (f[10] && i % 2)).map(([x, z, ry, w, room, back, q, kind, h, out, name, zh]) => ({ x, z, ry, w, room, back, q: data.hoods[q], kind: data.kinds[kind], b: own[h], out: out & 1, up: out & 2 ? 0.06 : 0, name, zh, k: hash(x, z) })).filter((f) => f.b && !c.shut(f.x, f.z));
  const rows = new Map(), row = (n, board, font, up) => rows.set(n + board[0], [n, board, font, up]);
  for (const f of list) { const D = DRESS[f.q]; f.board = f.kind === 'theatre' ? ['#f6efd8', '#8a1a1c'] : pick(D.board, f.k * 7); if (f.name) row(f.name, f.board, pick(D.font, f.k * 13), f.k * 17 % 1 < 0.55 || f.kind === 'theatre'); if (f.zh) row(f.zh, f.board, SANS, false); }
  const { at, mat } = paint([...rows.values()]), cells = new Map(), parts = [];
  for (const f of list) { const k = Math.floor((f.x + 480) / 240) * 16 + Math.floor((f.z + 280) / 190); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); }
  for (const L of cells.values()) {
    const m = new Mason(1.6, lite || Q_LOW), P = [], N = [], U = [], I = [];
    for (const f of L) {
      const C = Math.cos(f.ry), S = Math.sin(f.ry), v0 = m.P.length / 3, s0 = P.length / 3, D = DRESS[f.q], w = f.w * 0.97, k = f.k, frame = pick(D.frame, k * 3), stuff = pick(D.wall, k * 5), can = f.room > 0.42, Z = 0.1, deep = Z + f.back + 0.03;
      const sign = (uv, sw, sh, x, y, z, ry) => { const a = Math.cos(ry), b = Math.sin(ry), n = P.length / 3; for (const [u, t] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { const X = x + u * sw * a, V = z - u * sw * b; P.push(f.x + X * C + V * S, y + f.up + t * sh, f.z - X * S + V * C); N.push(b * C + a * S, 0, a * C - b * S); U.push(u < 0 ? uv[0] : uv[2], t ? uv[3] : uv[1]); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      const label = f.name ? at.get(f.name + f.board[0]) : null, zh = f.zh ? at.get(f.zh + f.board[0]) : null;
      m.at(f.x, f.z, f.ry, () => {
        const hx = f.kind === 'lobby' || f.kind === 'hotel' ? H + 0.16 : H, view = pick(f.zh && f.kind === 'food' ? ['ducks', 'food'] : VIEW[f.kind], k * 19);
        m.box(stuff, w, hx, deep, 0, 0, Z - deep / 2, 'b').box(frame, w + 0.03, 0.05, 0.08, 0, hx - 0.02, Z); for (const e of [-1, 1]) m.box(frame, 0.06, hx - 0.05, 0.05, e * (w / 2 - 0.03), 0, Z + 0.01, 'bn');
        const dw = Math.min(f.kind === 'lobby' || f.kind === 'hotel' ? 0.6 : 0.34, w * 0.36), mid = f.kind === 'lobby' || f.kind === 'hotel' || f.kind === 'theatre' || f.kind === 'bank', side = k < 0.5 ? -1 : 1, dx = mid ? 0 : side * (w / 2 - 0.1 - dw / 2), top = hx - 0.32;
        // the door, and the panes with what is behind them
        const F = Z + 0.012; m.box(frame, dw + 0.05, top + 0.03, 0.03, dx, 0, Z, 'bn').pic(f.kind === 'hotel' ? 'bronzeDoor' : k * 23 % 1 < 0.25 && !mid ? 'door' : 'glassDoor', [dx - dw / 2, F + 0.004], [dx + dw / 2, F + 0.004], 0.02, top);
        const panes = mid ? [[-w / 2 + 0.08, dx - dw / 2 - 0.05], [dx + dw / 2 + 0.05, w / 2 - 0.08]] : side < 0 ? [[dx + dw / 2 + 0.05, w / 2 - 0.08]] : [[-w / 2 + 0.08, dx - dw / 2 - 0.05]], sill = f.kind === 'lobby' ? 0.05 : 0.15;
        for (const [a, b] of panes) {
          if (b - a < 0.18) continue; m.box(frame, b - a + 0.03, sill, 0.035, (a + b) / 2, 0, Z, 'bn'); const n = Math.max(1, Math.round((b - a) / 0.62)), pw = (b - a) / n;
          for (let i = 0; i < n; i++) { const x0 = a + i * pw + 0.014, x1 = x0 + pw - 0.028; m.pic(seen(view), [x0, F], [x1, F], sill, top); if (!lite) m.box(frame, 0.024, top - sill, 0.024, x1 + 0.014, sill, Z, 'nbt'); }
          if (!lite) m.box(frame, b - a, 0.018, 0.022, (a + b) / 2, top - 0.17, Z, 'newb');
        }
        // over them: an awning, a flat canopy, or nothing
        const aw = f.kind === 'lobby' || f.kind === 'hotel' || f.kind === 'theatre' || !can ? null : pick(D.awn, k * 11), y = top + 0.05;
        if (aw != null) {
          const o = Math.min(0.4, f.room - 0.1), q = w * 0.47; m.quad(aw, [-q, y - 0.13, Z + o], [q, y - 0.13, Z + o], [q, y + 0.05, Z], [-q, y + 0.05, Z]).quad(aw, [q, y - 0.135, Z + o], [-q, y - 0.135, Z + o], [-q, y + 0.045, Z], [q, y + 0.045, Z]).box(aw, q * 2, 0.07, 0.008, 0, y - 0.2, Z + o, 'b');
          for (const e of [-1, 1]) if (e > 0) m.quad(aw, [q, y - 0.13, Z + o], [q, y - 0.13, Z], [q, y + 0.05, Z], null); else m.quad(aw, [-q, y - 0.13, Z], [-q, y - 0.13, Z + o], [-q, y + 0.05, Z], null);
          if (!lite && k * 37 % 1 < 0.4) for (let i = 0; i < 7; i++) { const x = -q + (i + 0.5) * q * 2 / 7, r = q / 14; m.quad(0xe9e4d6, [x - r, y - 0.128, Z + o], [x + r, y - 0.128, Z + o], [x + r, y + 0.052, Z + 0.002], [x - r, y + 0.052, Z + 0.002]).wall(0xe9e4d6, [x - r, Z + o + 0.006], [x + r, Z + o + 0.006], y - 0.2, y - 0.132); }
        } else if ((D.steel || f.kind === 'lobby') && can && f.kind !== 'hotel' && f.kind !== 'theatre') { const o = Math.min(f.kind === 'lobby' ? 0.7 : 0.42, f.room - 0.08), cw = f.kind === 'lobby' ? Math.min(w, dw + 0.5) : w * 0.96; m.box(0x4a5054, cw, 0.035, o, 0, top + 0.06, Z + o / 2).box(STEEL, cw + 0.01, 0.02, 0.012, 0, top + 0.095, Z + o); if (!lite) for (const e of [-1, 1]) tube(m, STEEL, [[e * cw * 0.42, top + 0.09, Z + o - 0.05], [e * cw * 0.42, hx - 0.02, Z]], 0.008, 3); if (f.kind === 'lobby') m.box(0xfff2cf, cw * 0.8, 0.012, o * 0.6, 0, top + 0.046, Z + o / 2, 't'); }
        // a hotel: its canopy out over the pavement on brass posts, the flags of the country and the District over it
        if (f.kind === 'hotel') {
          const o = Math.max(0.3, Math.min(1.05, f.room - 0.14)), cw = Math.min(1.3, w * 0.8), cy = top + 0.06; m.box(frame, cw, 0.16, o, 0, cy, Z + o / 2).box(0xb8924a, cw + 0.03, 0.02, o + 0.02, 0, cy + 0.15, Z + o / 2).box(0xfff0c8, cw * 0.86, 0.01, o * 0.86, 0, cy - 0.008, Z + o / 2, 't'); if (o > 0.55) for (const e of [-1, 1]) m.lathe(0xb8924a, [[0.03, 0], [0.018, 0.04], [0.016, cy]], 6, e * (cw / 2 - 0.05), Z + o - 0.05);
          if (label) { const sw = Math.min(cw * 0.96, 0.15 * label[4]); sign(label, sw, sw / label[4], 0, cy + 0.075 - sw / label[4] / 2, Z + o + 0.006, 0); }
          for (const [x, p] of [[-0.38, 'flag'], [0, 'dcflag'], [0.38, 'flag']]) { const b = [x, hx + 0.12, Z], t = [x, hx + 0.52, Z + Math.min(0.5, o)]; tube(m, 0xd8d4c4, [b, t], 0.011, 4); const u = [0, (t[1] - b[1]) * 0.55, (t[2] - b[2]) * 0.55]; for (const e of [1, -1]) { const A = [x, t[1] - 0.36, t[2] - u[2]], B = [x, t[1] - 0.3, t[2]], T = [x, t[1], t[2]], R = [x, t[1] - u[1], t[2] - u[2]]; if (e > 0) m.panel(p, [A[0] + 0.004, A[1] - 0.12, A[2]], [B[0] + 0.004, B[1] - 0.1, B[2]], [T[0] + 0.004, T[1], T[2]], [R[0] + 0.004, R[1], R[2]]); else m.panel(p, [B[0] - 0.004, B[1] - 0.1, B[2]], [A[0] - 0.004, A[1] - 0.12, A[2]], [R[0] - 0.004, R[1], R[2]], [T[0] - 0.004, T[1], T[2]]); } }
          for (const e of [-1, 1]) if (f.room > 0.5) m.lathe('concrete', [[0.08, 0], [0.11, 0.17], [0.09, 0.17]], 8, e * (dw / 2 + 0.16), Z + 0.16).lathe(0x3f6230, [[0.02, 0.17], [0.1, 0.3], [0.09, 0.44], [0.001, 0.56]], 7, e * (dw / 2 + 0.16), Z + 0.16);
        } else if (f.kind === 'theatre') { // (the marquee, its bulbs; the upright sign over it)
          const o = Math.max(0.25, Math.min(0.85, f.room - 0.12)), cw = w * 0.92, cy = top + 0.05, h = 0.34; m.box(0x7a1c1e, cw, h, o, 0, cy, Z + o / 2).box(0xc8a04a, cw + 0.04, 0.03, o + 0.03, 0, cy + h, Z + o / 2).box(0xc8a04a, cw + 0.04, 0.03, o + 0.03, 0, cy - 0.02, Z + o / 2).box(0xfff0c0, cw * 0.9, 0.01, o * 0.86, 0, cy - 0.032, Z + o / 2, 't');
          if (label) { const sw = Math.min(cw * 0.92, 0.26 * label[4]), sh = Math.min(0.26, sw / label[4]); sign(label, sw, sh, 0, cy + h / 2 - sh / 2, Z + o + 0.008, 0); for (const e of [-1, 1]) if (o > 0.4) sign(label, o * 0.9, o * 0.9 / label[4], e * (cw / 2 + 0.008), cy + 0.1, Z + o / 2, e * PI / 2); }
          if (!lite) for (let i = 0; i < 18; i++) for (const yy of [cy + 0.015, cy + h - 0.02]) m.box(0xffe9a8, 0.026, 0.026, 0.02, -cw / 2 + (i + 0.5) * cw / 18, yy, Z + o + 0.01, 'n');
          m.box(0x7a1c1e, 0.09, 1.1, 0.32, 0, hx + 0.35, Z + 0.22).box(0xc8a04a, 0.1, 0.04, 0.34, 0, hx + 1.45, Z + 0.22).box(0xc8a04a, 0.1, 0.04, 0.34, 0, hx + 0.32, Z + 0.22); const st = words('T\nH\nE\nA\nT\nR\nE', '#ffe9b0', '#7a1c1e', { h: 128, w: 36, font: '700 %px Georgia, serif', size: 1 }); for (const e of [-1, 1]) m.at(0, Z + 0.22, e * PI / 2, () => m.pic(st, [-0.13, 0.049], [0.13, 0.049], hx + 0.4, hx + 1.4));
        } else if (label) {
          const sh = Math.min(0.2, w * 0.9 / label[4]), sw = sh * label[4], y = hx - 0.15 - sh / 2; m.box(frame, sw + 0.05, sh + 0.04, 0.03, 0, y - 0.02, Z + 0.015, 'n'); sign(label, sw, sh, 0, y, Z + 0.034, 0);
          if (zh) { // (Chinatown: every sign in both tongues; here on an upright board out over the pavement)
            const bh = 0.24, bw = Math.min(0.62, bh * zh[4]), hh = bw / zh[4]; const o = Math.min(0.62, f.room + 0.02); if (o > 0.2) { const x = -side * (w / 2 - 0.05), k2 = Math.min(1, o / (bw + 0.04)), W2 = bw * k2, H2 = hh * k2; m.box(frame, 0.035, H2 + 0.06, W2 + 0.05, x, hx + 0.05, Z + W2 / 2 + 0.03).box(0xe8b83a, 0.045, 0.02, W2 + 0.06, x, hx + 0.1 + H2, Z + W2 / 2 + 0.03); for (const e of [-1, 1]) sign(zh, W2, H2, x + e * 0.02, hx + 0.08, Z + W2 / 2 + 0.03, e * PI / 2); }
          } else if (label[4] < 7.5 && k * 29 % 1 < 0.6 && f.room > 0.3) { // (a board out over the pavement, read by who walks along it)
            const bw = Math.min(0.56, f.room, 0.17 * label[4]), bh = bw / label[4], x = -side * (w / 2 - 0.06), y1 = hx + 0.02; m.box(0x2c3032, 0.02, 0.02, bw + 0.08, x, y1 + bh + 0.03, Z + bw / 2 + 0.02, 'b').box(frame, 0.03, bh + 0.03, bw + 0.03, x, y1 - 0.015, Z + bw / 2 + 0.04); for (const e of [-1, 1]) sign(label, bw, bh, x + e * 0.018, y1, Z + bw / 2 + 0.04, e * PI / 2);
          }
        }
        // (and red lanterns with gold caps and tassels under the eaves of its kitchens)
        if (zh && f.kind !== 'bank' && f.room > 0.3 && k * 31 % 1 < 0.75) for (const e of lite ? [1] : [-1, 1]) { const x = e * w * 0.4, z = Z + Math.min(0.34, f.room - 0.06), y1 = top + (aw != null ? -0.2 : 0.02), n = lite ? 5 : 8; if (!lite) tube(m, IRON, [[x, y1 + 0.17, Z], [x, y1 + 0.17, z], [x, y1 + 0.1, z]], 0.006, 3); m.lathe(0xd8a23a, [[0.03, y1 + 0.075], [0.03, y1 + 0.1], [0.001, y1 + 0.1]], n, x, z).lathe(0xc4201a, [[0.03, y1 - 0.075], [0.075, y1 - 0.045], [0.092, y1], [0.075, y1 + 0.045], [0.03, y1 + 0.078]], n, x, z).lathe(0xd8a23a, [[0.001, y1 - 0.1], [0.03, y1 - 0.095], [0.03, y1 - 0.072]], n, x, z); if (!lite) m.box(0xc4201a, 0.014, 0.075, 0.014, x, y1 - 0.17, z); }
        // lamps by the door, a menu in its case; tables out on the pavement where the map has them
        if (!lite && f.kind !== 'bank' && k * 41 % 1 < 0.5) for (const e of [-1, 1]) m.box(IRON, 0.03, 0.07, 0.05, dx + e * (dw / 2 + 0.035), top - 0.06, Z + 0.04).box(0xffe3a0, 0.034, 0.05, 0.034, dx + e * (dw / 2 + 0.035), top - 0.055, Z + 0.055, 'n');
        if ((f.out || (f.kind === 'cafe' && k < 0.35)) && f.room > 0.8) for (let i = 0, n = w > 1.5 ? 2 : 1; i < n; i++) {
          const x = -side * w * 0.12 + (i - (n - 1) / 2) * 0.8, z = Z + Math.min(0.62, f.room * 0.5), tint = pick([0x1f4a3a, 0x7a2420, 0x24344e, 0xd8d0bc], k * 43); m.lathe(IRON, [[0.07, 0], [0.012, 0.02], [0.012, 0.25]], 5, x, z).lathe(0xb8b2a4, [[0.13, 0.25], [0.13, 0.265], [0.001, 0.265]], 9, x, z);
          for (const t of [-1, 1]) m.box(IRON, 0.12, 0.012, 0.12, x + t * 0.21, 0.155, z).box(IRON, 0.012, 0.14, 0.12, x + t * 0.27, 0.165, z).box(IRON, 0.1, 0.155, 0.1, x + t * 0.21, 0, z, 'tbns'); if (f.room > 1.3) { tube(m, 0xc8c2b4, [[x, 0.25, z], [x, 0.76, z]], 0.01, 4); m.lathe(tint, [[0.36, 0.62], [0.35, 0.66], [0.001, 0.8]], 8, x, z).lathe(0x5a564c, [[0.001, 0.785], [0.35, 0.645]], 8, x, z); }
        }
      }, f.up);
      parts.push({ b: f.b, x: f.x, z: f.z, s: S, c: C, down: false, runs: [[0, v0, m.P.length / 3], [1, s0, P.length / 3]], cell: null, L });
    }
    const a = new THREE.Mesh(m.geometry(), smooth()); a.castShadow = !lite;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const pair = [a, new THREE.Mesh(g, mat)]; for (const o of pair) { o.name = 'dc shop fronts'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); }
    for (const p of parts) if (p.L === L) { p.cell = pair; p.L = null; }
  }
  /** On its face, out into the street. */
  const fell = (p) => {
    p.down = true;
    for (const [i, a, b] of p.runs) { if (b <= a) continue; const at = p.cell[i].geometry.attributes.position, A = at.array; for (let v = a * 3; v < b * 3; v += 3) { const X = A[v] - p.x, Z = A[v + 2] - p.z, y = A[v + 1], o = X * p.s + Z * p.c, u = X * p.c - Z * p.s; A[v] = p.x + u * p.c + (y * 0.94 + 0.1) * p.s; A[v + 2] = p.z - u * p.s + (y * 0.94 + 0.1) * p.c; A[v + 1] = 0.06 + Math.max(0, 0.45 - o) * 0.18 + (i ? 0.02 : 0) + Math.abs(u) * 0.03; } at.addUpdateRange(a * 3, (b - a) * 3); at.needsUpdate = true; drape(at, a, b - a); }
  };
  let turn = 0;
  animators.push({ update() { for (let i = 0; i < 24 && parts.length; i++) { const p = parts[turn = (turn + 1) % parts.length]; if (!p.down && p.b.destroyed) fell(p); } } });
  world?.fellHooks?.push((x, z, r) => { const R = (r + 0.7) ** 2; for (const p of parts) if (!p.down && (p.x - x) ** 2 + (p.z - z) ** 2 < R) fell(p); });
  return { fronts: list.length, named: list.filter((f) => f.name).length };
}
