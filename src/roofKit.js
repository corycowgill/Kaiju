// What stands on the city's roofs and hangs on its walls: air conditioners, air handlers and their ducts, stair heads,
// vents, dishes, skylights, cooling towers, solar panels, decks, masts and railings; awnings, shop signs and wall units
// over the pavement. Desktop HIGH only (city.js _dressBuildings).
//
// Kept cheap:
//  - one material for all of it (a picture painted here, _paint), so the draws need no switching between them;
//  - each kind of thing is one instanced mesh a KIT_TILE tile. Further off the big ones are boxes, one instanced mesh
//    for all the kinds of a colour, the small ones are gone, and past KIT_FAR so is everything;
//  - a building has ONE slot for everything on it (KitSlot): to what breaks, topples, lifts or throws a building it is
//    one more mesh of the model, however many things there are. Its geometry is only put together when it is asked for,
//    which is when the building is first broken.
// Where things go comes from the model itself: its flat roofs (_roofOf) and the walls over the pavement (_wallsOf), read
// once a model. Which things, from the building's own random stream: the same for every player and every run.
import * as THREE from 'three';
import { uploadSpan } from './carBatch.js';

const M = 0.2;            // units a metre
const KIT_TILE = 200;     // units: the side of a tile
const KIT_NEAR = 60;      // from the tile's nearest edge: the full models up to here,
const KIT_FAR = 300;      // plain ones to here, and none past it
const KIT_SMALL = 80;     // (what is a pixel or two across by then has no plain one: small, below)
const KIT_MOST = 20;      // on one building

// ------------------------------------------------------------------ the picture
// 8 x 4 cells of 128 px. A name is a cell; the signs take a cell each
const CELLS = ['metal', 'louvre', 'fan', 'tar', 'white', 'concrete', 'glass', 'solar',
  'wood', 'door', 'brick', 'leaf', 'duct', 'red', 'dark', 'rust',
  'stripeR', 'stripeG', 'stripeB', 'burgundy', 'panel', 'cap', 'lamp', 'shop',
  'sign0', 'sign1', 'sign2', 'sign3', 'fascia0', 'fascia1', 'fascia2', 'fascia3'];
const CELL = Object.fromEntries(CELLS.map((n, i) => [n, i]));
const SIGNS = {
  en: { blade: ['DELI', 'PIZZA', 'BAR', 'HOTEL'], fascia: ['MARKET', 'COFFEE', 'PHARMACY', 'BOOKS'] },
  jp: { blade: ['居酒屋', 'ラーメン', '薬局', 'カラオケ'], fascia: ['コンビニ', '寿司', '喫茶店', '書店'] },
};
const HUES = ['#b3262b', '#1f6f4a', '#1f4f9a', '#c9831d'];

// A city can have fronts of its own (setTown, levels/sfFronts.js): then what hangs on its walls comes from it and not from here,
// and its pictures stand beside these ones, on a larger sheet. town: { sheet: [w, h] pixels, regions: { name: [x, y, w, h] },
// paint(draw, glow), dress(site) }
const _towns = {};
export function setTown(level, town) { _towns[level] = town; }
let _sheet = [1024, 512], _regions = null; // (the sheet that is painted now)
/** Where a picture is on the sheet: [u0, v0, u1, v1], a hair inside its edges. */
function uvOf(cell) {
  const r = _regions?.[cell], [W, H] = _sheet;
  if (r) { const e = Math.min(1, r[2] * 0.06, r[3] * 0.06); return [(r[0] + e) / W, 1 - (r[1] + r[3] - e) / H, (r[0] + r[2] - e) / W, 1 - (r[1] + e) / H]; }
  const k = CELL[cell], x = (k % 8) * 128, y = (k >> 3) * 128, e = 1.5;
  return [(x + e) / W, 1 - (y + 128 - e) / H, (x + 128 - e) / W, 1 - (y + e) / H];
}

function _paint(words, town) {
  const S = 128, [W, H] = _sheet, mk = (k) => { const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; return c; }, ke = town ? 0.5 : 1; // (what glows at night, at half the size)
  const cv = mk(1), g = cv.getContext('2d'), ce = mk(ke), e = ce.getContext('2d'); e.scale(ke, ke);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const cell = (name, base, fn, noise = 0.05) => {
    const i = CELL[name], x = (i % 8) * S, y = (i >> 3) * S;
    g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x, y);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    // (weather: blotches and run marks)
    for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(${rnd() < 0.55 ? '0,0,0' : '255,255,255'},${rnd() * noise})`; const w = 6 + rnd() * 50; g.fillRect(rnd() * S - 10, rnd() * S - 10, w, w * (0.4 + rnd() * 1.6)); }
    if (fn) fn(g);
    g.restore();
  };
  const line = (c, w, x0, y0, x1, y1) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const frame = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.strokeRect(w / 2, w / 2, S - w, S - w); };
  cell('metal', '#a9adb0', () => { frame('#7d8184', 6); line('#8a8e91', 3, 64, 0, 64, S); for (const [x, y] of [[12, 12], [116, 12], [12, 116], [116, 116]]) { g.fillStyle = '#5e6265'; g.fillRect(x - 2, y - 2, 4, 4); } });
  cell('louvre', '#8f9497', () => { for (let y = 10; y < 120; y += 9) { line('#3c4043', 4, 8, y, 120, y); line('#c3c7c9', 1.5, 8, y + 3, 120, y + 3); } frame('#767b7e', 8); });
  cell('fan', '#9ca1a4', () => {
    g.fillStyle = '#1c1f21'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
    g.fillStyle = '#4c5154'; for (let k = 0; k < 5; k++) { g.save(); g.translate(64, 64); g.rotate(k * Math.PI * 0.4); g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(34, -30, 50, -8); g.lineTo(48, 8); g.quadraticCurveTo(26, 0, 0, 6); g.fill(); g.restore(); }
    for (let r = 14; r <= 54; r += 10) { g.strokeStyle = '#c6cacc'; g.lineWidth = 1.6; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
    line('#c6cacc', 2.5, 64, 10, 64, 118); line('#c6cacc', 2.5, 10, 64, 118, 64); g.fillStyle = '#7b8083'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill(); frame('#73787b', 5);
  });
  cell('tar', '#3a3a3c', null, 0.12);
  cell('white', '#cfd2d0', () => frame('#a5a9a7', 4));
  cell('concrete', '#97938a', () => { line('#807c74', 2, 0, 64, S, 64); line('#807c74', 2, 64, 0, 64, 64); }, 0.09);
  cell('glass', '#5f7f92', () => { const q = g.createLinearGradient(0, 0, S, S); q.addColorStop(0, '#a9c6d4'); q.addColorStop(0.5, '#56788c'); q.addColorStop(1, '#3c5868'); g.fillStyle = q; g.fillRect(0, 0, S, S); for (let k = 0; k <= 4; k++) { line('#dfe4e6', 5, k * 32, 0, k * 32, S); } line('#dfe4e6', 5, 0, 2, S, 2); line('#dfe4e6', 5, 0, 126, S, 126); });
  cell('solar', '#142a4c', () => { for (let k = 0; k <= 8; k++) { line(k % 4 ? '#3a5784' : '#aeb6bf', k % 4 ? 1.5 : 4, k * 16, 0, k * 16, S); line(k % 4 ? '#3a5784' : '#aeb6bf', k % 4 ? 1.5 : 4, 0, k * 16, S, k * 16); } });
  cell('wood', '#8d6a49', () => { for (let y = 0; y < S; y += 14) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,220,170'},${rnd() * 0.16})`; g.fillRect(0, y, S, 14); line('#4d3825', 2, 0, y, S, y); } });
  cell('door', '#8f8b82', () => { g.fillStyle = '#4d5a63'; g.fillRect(34, 18, 60, 110); g.strokeStyle = '#2e363b'; g.lineWidth = 4; g.strokeRect(34, 18, 60, 112); g.fillStyle = '#c9cdd0'; g.fillRect(84, 74, 5, 12); g.fillStyle = '#e8d9a2'; g.fillRect(56, 6, 16, 7); });
  cell('brick', '#8a4b3b', () => { for (let y = 0, r = 0; y < S; y += 11, r++) { line('#b09a8c', 1.5, 0, y, S, y); for (let x = r % 2 ? 0 : 13; x < S; x += 26) line('#b09a8c', 1.5, x, y, x, y + 11); } }, 0.1);
  cell('leaf', '#3f6b2f', () => { for (let k = 0; k < 420; k++) { g.fillStyle = ['#2c4f20', '#5b8a3d', '#77a24e', '#365d27'][k & 3]; g.beginPath(); g.arc(rnd() * S, rnd() * S, 2 + rnd() * 5, 0, 7); g.fill(); } });
  cell('duct', '#b9bdbf', () => { for (let x = 0; x <= S; x += 32) { line('#7f8486', 4, x, 0, x, S); line('#dfe3e4', 1.5, x + 4, 0, x + 4, S); } line('#979c9e', 1.5, 0, 0, 32, S); line('#979c9e', 1.5, 64, 0, 96, S); });
  cell('red', '#b03028');
  cell('dark', '#2a2c2e', null, 0.08);
  cell('rust', '#7a563f', null, 0.14);
  for (const [n, c] of [['stripeR', '#a8252b'], ['stripeG', '#1d6a45'], ['stripeB', '#22508f']]) cell(n, '#e9e4d6', () => { g.fillStyle = c; for (let x = 0; x < S; x += 32) g.fillRect(x, 0, 16, S); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 96, S, 32); });
  cell('burgundy', '#5d1c22', () => { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 100, S, 28); });
  cell('panel', '#d7d3c6', () => { for (let k = 0; k <= 4; k++) { line('#a7a398', 3, k * 32, 0, k * 32, S); line('#a7a398', 3, 0, k * 32, S, k * 32); } });
  cell('cap', '#d9dcdc', () => { g.strokeStyle = '#8d9294'; g.lineWidth = 3; for (const r of [20, 40, 58]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } });
  cell('lamp', '#ff5a3c');
  // (a shop's front: two windows with things in them, a door between)
  const front = (q, night) => {
    const G2 = night ? '#ffdf9e' : '#31434d'; q.fillStyle = night ? '#000' : '#3b3431'; q.fillRect(0, 0, S, S);
    for (const [x, w] of [[5, 44], [79, 44]]) { q.fillStyle = G2; q.fillRect(x, 14, w, 84); q.fillStyle = night ? '#a8703a' : '#7b8a90'; for (let k = 0; k < 4; k++) q.fillRect(x + 4 + k * 10, 98 - 18 - (k * 13) % 22, 7, 18 + (k * 13) % 22); if (!night) { q.fillStyle = 'rgba(210,230,240,0.35)'; q.beginPath(); q.moveTo(x, 60); q.lineTo(x + 26, 14); q.lineTo(x + 38, 14); q.lineTo(x, 82); q.fill(); } }
    q.fillStyle = night ? '#e6b46a' : '#26343c'; q.fillRect(54, 22, 20, 100); q.fillStyle = night ? '#5c3c1a' : '#b9a26a'; q.fillRect(70, 66, 2, 12);
  };
  cell('shop', '#3b3431', () => front(g, false), 0);
  const lit = (i, fn) => { const x = (i % 8) * S, y = (i >> 3) * S; e.save(); e.beginPath(); e.rect(x, y, S, S); e.clip(); e.translate(x, y); fn(e); e.restore(); };
  const font = (q, px) => { q.font = `bold ${px}px "Noto Sans JP", "Yu Gothic", Arial, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; };
  for (let k = 0; k < 4; k++) {
    const blade = [...words.blade[k]], hue = HUES[k], step = Math.min(30, 112 / blade.length);
    // (a blade: its letters one under another. It is two and a half times as tall as it is wide: they are drawn squat)
    const drawB = (q, bg, ink) => { q.fillStyle = bg; q.fillRect(0, 0, S, S); q.strokeStyle = ink; q.lineWidth = 5; q.strokeRect(7, 4, S - 14, S - 8); q.fillStyle = ink; font(q, 30); blade.forEach((ch, i) => { q.save(); q.translate(64, 64 + (i - (blade.length - 1) / 2) * step); q.scale(2.1, step / 32); q.fillText(ch, 0, 1); q.restore(); }); };
    cell('sign' + k, hue, () => drawB(g, hue, '#f6efdc'), 0);
    lit(CELL['sign' + k], (q) => { drawB(q, '#1a0d0a', '#ffe2b0'); });
    const word = words.fascia[k], hue2 = HUES[(k + 2) % 4];
    const drawF = (q, bg, ink) => { q.fillStyle = bg; q.fillRect(0, 0, S, S); q.fillStyle = ink; q.save(); q.translate(64, 66); q.scale(0.52, 2.2); font(q, 38); const w = q.measureText(word).width; if (w > 210) q.scale(210 / w, 1); q.fillText(word, 0, 0); q.restore(); };
    cell('fascia' + k, hue2, () => drawF(g, hue2, '#fbf6e8'), 0);
    lit(CELL['fascia' + k], (q) => { drawF(q, '#140c08', '#ffe9c4'); });
  }
  lit(CELL.shop, (q) => front(q, true));
  lit(CELL.lamp, (q) => { q.fillStyle = '#ff3a20'; q.fillRect(0, 0, S, S); });
  lit(CELL.door, (q) => { q.fillStyle = '#ffd98a'; q.fillRect(56, 6, 16, 7); });
  if (town) town.paint(g, e);
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = true; return t; };
  return { map: tex(cv), emissiveMap: tex(ce) };
}

// ------------------------------------------------------------------ the models (in metres, standing on y = 0)
export class Shape {
  constructor(full) { this.full = full; this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, cell) {
    const o = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { // (a corner twice over: a triangle. A normal of no length is a black screen once the glow has spread it)
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) { nx = 0; ny = 1; nz = 0; l = 1; }
    }
    nx /= l; ny /= l; nz /= l;
    const [u0, v0, u1, v1] = uvOf(cell);
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(nx, ny, nz);
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return this;
  }
  both(a, b, c, d, cell) { this.quad(a, b, c, d, cell); return this.quad(b, a, d, c, cell); }
  /** cells: { s: sides, t: top, f: front (+z), b: back } */
  box(x, y, z, w, h, d, s, t = s, f = s, b = s) {
    const X0 = x - w / 2, X1 = x + w / 2, Y1 = y + h, Z0 = z - d / 2, Z1 = z + d / 2;
    this.quad([X0, y, Z1], [X1, y, Z1], [X1, Y1, Z1], [X0, Y1, Z1], f).quad([X1, y, Z0], [X0, y, Z0], [X0, Y1, Z0], [X1, Y1, Z0], b);
    this.quad([X1, y, Z1], [X1, y, Z0], [X1, Y1, Z0], [X1, Y1, Z1], s).quad([X0, y, Z0], [X0, y, Z1], [X0, Y1, Z1], [X0, Y1, Z0], s);
    this.quad([X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0], t);
    if (y > 0.15) this.quad([X0, y, Z0], [X1, y, Z0], [X1, y, Z1], [X0, y, Z1], 'dark');
    return this;
  }
  cyl(x, y, z, r, h, seg, s, t = s, r1 = r) {
    const at = (k, q, rr) => [x + Math.cos(k / seg * 6.28319) * rr, q, z - Math.sin(k / seg * 6.28319) * rr];
    for (let k = 0; k < seg; k++) this.quad(at(k, y, r), at(k + 1, y, r), at(k + 1, y + h, r1), at(k, y + h, r1), s);
    // (the lid: fans of quads round the middle, its picture laid flat across it)
    const o = this.p.length / 3, q0 = uvOf(t), cu = (q0[0] + q0[2]) / 2, cv = (q0[1] + q0[3]) / 2, ku = (q0[2] - q0[0]) * 0.48, kv = (q0[3] - q0[1]) * 0.48;
    this.p.push(x, y + h, z); this.n.push(0, 1, 0); this.u.push(cu, cv);
    for (let k = 0; k < seg; k++) { const q = at(k, y + h, r1); this.p.push(...q); this.n.push(0, 1, 0); this.u.push(cu + (q[0] - x) / (r1 || 1) * ku, cv - (q[2] - z) / (r1 || 1) * kv); }
    for (let k = 0; k < seg; k++) this.i.push(o, o + 1 + k, o + 1 + (k + 1) % seg);
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
const post = (s, x, y, z, h, t = 0.07, c = 'metal') => s.box(x, y, z, t, h, t, c);
const condenser = (s, x, z, y = 0.25) => { s.box(x, y, z, 1.7, 1.35, 1.15, 'louvre', 'metal', 'louvre'); if (s.full) s.cyl(x, y + 1.35, z, 0.52, 0.14, 8, 'dark', 'fan'); };
const dish = (s, x, y, z, r, a) => {
  if (!s.full) return;
  const n = 8, ca = Math.cos(a), sa = Math.sin(a), P = (k, rr, o) => { const u = Math.cos(k / n * 6.28319) * rr, v = Math.sin(k / n * 6.28319) * rr, vy = v * 0.8 + o * 0.6, f = o * 0.8 - v * 0.6; return [x + u * ca + f * sa, y + vy, z - u * sa + f * ca]; };
  for (let k = 0; k < n; k++) s.both(P(k, 0, 0), P(k, r, r * 0.35), P(k + 1, r, r * 0.35), P(k + 1, 0, 0), 'white');
  const f = P(0, 0, r * 0.9); s.box(f[0], f[1] - 0.06, f[2], 0.12, 0.12, 0.12, 'dark');
};
const rail = (len) => (s) => { const n = Math.round(len / 2); for (let k = 0; k <= n; k++) post(s, -len / 2 + k * len / n, 0, 0, 1.1, 0.07, 'dark'); s.box(0, 1.05, 0, len, 0.08, 0.08, 'dark'); if (s.full) s.box(0, 0.55, 0, len, 0.05, 0.05, 'dark'); };
const awning = (s, cell, y0) => {
  // (the wall is at z = 0, the street at +z; y0: the bottom of its cloth)
  const w = 1.7, h = 0.95, d = 1.35, v = 0.22;
  const P = (x, y, z) => [x, y + y0, z];
  s.both(P(-w, s.full ? v : 0, d), P(w, s.full ? v : 0, d), P(w, h, 0), P(-w, h, 0), cell); if (s.full) s.both(P(-w, 0, d), P(w, 0, d), P(w, v, d), P(-w, v, d), cell);
  if (s.full) s.both(P(-w, v, 0), P(-w, v, d), P(-w, h, 0), P(-w, h, 0), cell).both(P(w, v, d), P(w, v, 0), P(w, h, 0), P(w, h, 0), cell);
};
// w, d: metres of roof it needs. cast: throws a shadow. up: stands on a roof; wall: hangs on a wall
const KINDS = {
  ac3: { w: 6.6, d: 2.4, make: (s) => { for (const x of [-2.2, 0, 2.2]) condenser(s, x, 0); s.box(0, 0.05, -0.42, 6.4, 0.2, 0.16, 'dark').box(0, 0.05, 0.42, 6.4, 0.2, 0.16, 'dark'); if (s.full) s.box(0, 0.35, -0.85, 6.2, 0.14, 0.14, 'white').box(-3.1, 0, -0.85, 0.14, 0.4, 0.14, 'white'); } },
  ac1: { w: 2.2, d: 2, small: true, make: (s) => { condenser(s, 0, 0); s.box(0, 0.05, 0, 1.9, 0.2, 0.9, 'dark'); } },
  ahu: { w: 9, d: 4.4, cast: true, make: (s) => {
    s.box(-1.2, 0.3, -0.4, 5.4, 2.1, 2.2, 'metal', 'white', 'metal'); s.box(-1.2, 0, -0.4, 5, 0.3, 1.8, 'dark'); s.box(-4.1, 0.7, -0.4, 0.4, 1.4, 1.8, 'louvre');
    s.box(2.6, 0.9, -0.4, 2.4, 1.0, 1.0, 'duct'); s.box(3.6, 0, 0.6, 1.0, 1.9, 1.0, 'duct');
    if (s.full) { s.box(3.6, 0.9, 0.1, 1.0, 1.0, 2.0, 'duct'); s.cyl(-2.4, 2.4, -0.4, 0.55, 0.3, 10, 'dark', 'fan').cyl(-0.4, 2.4, -0.4, 0.55, 0.3, 10, 'dark', 'fan'); s.box(-1.2, 0.35, 1.3, 5.2, 0.12, 0.12, 'red').box(1.2, 0.8, 0.72, 0.9, 1.2, 0.06, 'panel'); for (const x of [-3, 0.4]) post(s, x, 0, 1.3, 0.4, 0.1, 'dark'); }
  } },
  bulkhead: { w: 4.6, d: 5.4, cast: true, make: (s) => {
    s.box(0, 0, -0.3, 3.4, 2.8, 4.2, 'brick', 'tar', 'door'); s.box(0, 2.8, -0.3, 3.8, 0.18, 4.6, 'concrete', 'tar');
    if (s.full) { s.box(0, 0, 2.1, 1.8, 0.16, 0.7, 'concrete'); s.box(1.1, 2.98, -1.4, 0.9, 0.5, 0.9, 'metal'); post(s, -1.2, 2.98, -1.8, 2.6, 0.06, 'dark'); for (const y of [4.4, 4.8, 5.2]) s.box(-1.2, y, -1.8, 1.1, 0.05, 0.05, 'white'); }
  } },
  bulkheadC: { w: 4.6, d: 5.4, cast: true, make: (s) => { s.box(0, 0, -0.3, 3.2, 2.9, 4, 'concrete', 'tar', 'door'); s.box(0, 2.9, -0.3, 3.5, 0.2, 4.3, 'white', 'tar'); if (s.full) { s.box(0, 2.3, 1.95, 1.6, 0.1, 0.7, 'metal'); s.box(1.75, 1.2, -0.6, 0.35, 0.9, 1.4, 'louvre'); post(s, 1.0, 3.1, -1.6, 1.8, 0.06, 'dark'); dish(s, -0.8, 3.7, -1.2, 0.5, 2.4); } } },
  vents: { w: 3.6, d: 3, small: true, make: (s) => {
    s.box(-0.8, 0, -0.5, 0.9, 0.5, 0.9, 'metal', 'cap');
    s.cyl(0.9, 0, -0.6, 0.16, 1.1, 5, 'metal', 'dark').cyl(0.9, 1.1, -0.6, 0.34, 0.22, 6, 'metal', 'cap', 0.12);
    if (s.full) { s.cyl(-1.1, 0, 0.8, 0.1, 0.8, 4, 'rust', 'dark').cyl(-0.4, 0, 0.9, 0.1, 1.2, 4, 'metal', 'dark').cyl(0.2, 0, 0.7, 0.13, 0.6, 4, 'metal', 'dark'); s.cyl(-0.8, 0.5, -0.5, 0.3, 0.4, 8, 'metal', 'cap', 0.36); s.box(1.1, 0, 0.7, 0.9, 0.35, 0.9, 'dark', 'panel'); }
  } },
  pipes: { w: 7, d: 1.6, small: true, make: (s) => { s.box(0, 0.3, 0, 6.6, 0.18, 0.18, 'white').box(0, 0.3, 0.35, 6.6, 0.14, 0.14, 'rust'); s.box(-3.3, 0, 0.17, 0.3, 0.55, 0.7, 'metal'); if (s.full) for (const x of [-1.8, 0, 1.8, 3.2]) s.box(x, 0, 0.17, 0.16, 0.3, 0.8, 'dark'); } },
  dishes: { w: 3.2, d: 3, small: true, make: (s) => { post(s, 0.6, 0, -0.4, 3.4, 0.09, 'metal'); s.box(-0.7, 0, 0.6, 0.8, 0.9, 0.5, 'white'); if (s.full) { post(s, -0.6, 0, -0.5, 0.9, 0.1, 'dark'); dish(s, -0.6, 1.2, -0.5, 0.75, 0.5); post(s, 1.1, 0, 0.8, 0.7, 0.1, 'dark'); dish(s, 1.1, 0.95, 0.8, 0.5, 0.9); s.box(0.6, 2.6, -0.4, 1.2, 0.05, 0.05, 'metal').box(0.6, 3.0, -0.4, 0.8, 0.05, 0.05, 'metal'); } } },
  skylight: { w: 5, d: 3, make: (s) => {
    const w = 2.1, d = 1.05, y = 0.4, h = 1.15;
    s.box(0, 0, 0, w * 2 + 0.2, y, d * 2 + 0.2, 'white', 'white').quad([-w, y, d], [w, y, d], [w, h, 0], [-w, h, 0], 'glass').quad([w, y, -d], [-w, y, -d], [-w, h, 0], [w, h, 0], 'glass');
    s.quad([w, y, d], [w, y, -d], [w, h, 0], [w, h, 0], 'glass').quad([-w, y, -d], [-w, y, d], [-w, h, 0], [-w, h, 0], 'glass');
  } },
  cooltower: { w: 9.5, d: 5, cast: true, make: (s) => {
    for (const x of [-2.2, 2.2]) { s.box(x, 0.5, 0, 3.8, 2.6, 3.8, 'louvre', 'metal'); s.cyl(x, 3.1, 0, 1.5, 0.7, s.full ? 14 : 8, 'metal', 'fan'); }
    s.box(0, 0, -1.5, 8.6, 0.5, 0.3, 'dark').box(0, 0, 1.5, 8.6, 0.5, 0.3, 'dark');
    if (s.full) { s.cyl(0, 0, 2.1, 0.18, 2.2, 6, 'white', 'cap').box(0, 2.0, 2.1, 5, 0.3, 0.3, 'white'); for (const y of [0.6, 1.1, 1.6, 2.1, 2.6]) s.box(4.2, y, 0.6, 0.06, 0.06, 0.5, 'dark'); s.box(4.2, 0.4, 0.35, 0.07, 3.2, 0.07, 'dark').box(4.2, 0.4, 0.85, 0.07, 3.2, 0.07, 'dark'); }
  } },
  solar: { w: 7.4, d: 5.6, make: (s) => { for (const z of [-1.9, 0, 1.9]) { s.both([-3.4, 0.25, z + 0.65], [3.4, 0.25, z + 0.65], [3.4, 0.95, z - 0.55], [-3.4, 0.95, z - 0.55], 'solar'); if (s.full) for (const x of [-3, 0, 3]) post(s, x, 0, z - 0.5, 0.9, 0.08, 'metal'); } } },
  deck: { w: 7.6, d: 6, make: (s) => {
    s.box(0, 0, 0, 7, 0.22, 5.4, 'wood'); s.box(-3.1, 0.22, 0, 0.7, 0.55, 5, 'wood', 'leaf').box(0.4, 0.22, -2.35, 5.6, 0.55, 0.6, 'wood', 'leaf');
    if (s.full) { for (const [x, z] of [[0.2, 0.4], [2.2, -0.6]]) { s.cyl(x, 0.22, z, 0.55, 0.72, 8, 'white', 'cap'); post(s, x, 0.9, z, 1.5, 0.07, 'dark'); s.cyl(x, 2.2, z, 1.35, 0.45, 8, 'stripeR', 'stripeR', 0.05); } for (const z of [-1.8, -0.6, 0.6, 1.8]) s.box(-3.1, 0.7, z, 0.75, 0.55 + (z > 0 ? 0.2 : 0), 0.8, 'leaf'); s.box(2.4, 0.22, 1.8, 1.8, 0.42, 0.6, 'wood'); }
  } },
  // (Washington's: beds of stonecrop between gravel walks; a terrace with a pergola, planters and sunshades)
  sedum: { w: 13, d: 8.4, make: (s) => {
    s.box(0, 0, 0, 12.4, 0.12, 7.8, 'concrete'); const beds = s.full ? [[-4.1, -2, 3.8, 3.2], [0, -2, 3.6, 3.2], [4.1, -2, 3.8, 3.2], [-4.1, 2, 3.8, 3.2], [0.9, 2, 5.4, 3.2]] : [[0, -2, 12, 3.2], [-1.2, 2, 9.4, 3.2]];
    for (const [x, z, w, d] of beds) s.box(x, 0.12, z, w, 0.2, d, 'metal', 'leaf'); if (s.full) { s.box(5.2, 0.12, 2, 1.4, 0.9, 1.4, 'metal', 'panel'); for (const [x, z] of [[-5.2, 1.2], [-3.4, 2.8], [2.6, 2.6], [-0.9, -2.7], [4.9, -1.4], [3.6, -2.8]]) s.cyl(x, 0.3, z, 0.42, 0.42, 6, 'leaf', 'leaf', 0.16); }
  } },
  terrace: { w: 10.4, d: 7, make: (s) => {
    s.box(0, 0, 0, 9.8, 0.16, 6.4, 'concrete', 'wood'); s.box(0, 0.16, -2.9, 9.6, 0.7, 0.6, 'metal', 'leaf').box(-4.6, 0.16, 0.2, 0.6, 0.7, 5.4, 'metal', 'leaf');
    for (const x of [1.0, 4.3]) for (const z of [-2.0, 1.4]) post(s, x, 0.16, z, 2.5, 0.16, 'white'); for (let k = 0; k < (s.full ? 8 : 3); k++) s.box(2.65, 2.66, -2.1 + k * (s.full ? 0.52 : 1.8), 4, 0.14, 0.1, 'white'); for (const z of [-2.0, 1.4]) s.box(2.65, 2.5, z, 4.2, 0.18, 0.14, 'white');
    if (s.full) { s.box(2.65, 0.16, -0.3, 2.2, 0.72, 0.9, 'wood').box(2.65, 0.16, 0.8, 2.2, 0.42, 0.4, 'wood').box(2.65, 0.16, -1.4, 2.2, 0.42, 0.4, 'wood'); for (const [x, z] of [[-2.7, -1.0], [-1.0, 1.4]]) { s.cyl(x, 0.16, z, 0.5, 0.72, 8, 'metal', 'cap'); post(s, x, 0.8, z, 1.6, 0.07, 'dark'); s.cyl(x, 2.2, z, 1.35, 0.42, 8, 'white', 'white', 0.05); } }
  } },
  mast: { w: 3.4, d: 3.4, cast: true, make: (s) => {
    const h = 11; for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [0, 0.6]]) post(s, x, 0, z, h, 0.11, 'red');
    if (s.full) for (let y = 1; y < h; y += 1.6) { s.box(0, y, -0.6, 1.2, 0.07, 0.07, 'white').box(-0.3, y, 0, 0.07, 0.07, 1.2, 'white').box(0.3, y, 0, 0.07, 0.07, 1.2, 'white'); }
    for (const a of [0, 2.1, 4.2]) s.box(Math.cos(a) * 1.0, h - 3, Math.sin(a) * 1.0, 0.34, 2, 0.34, 'white'); post(s, 0, h, 0, 1.8, 0.08, 'metal'); s.box(0, h + 1.8, 0, 0.3, 0.3, 0.3, 'lamp'); s.box(0, 0, 0, 2, 0.25, 2, 'concrete');
  } },
  frptank: { w: 4.6, d: 3.6, cast: true, make: (s) => { s.box(0, 0.7, 0, 3.6, 2.0, 2.6, 'panel'); s.box(0, 0.45, 0, 3.8, 0.25, 2.8, 'dark'); for (const [x, z] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) post(s, x, 0, z, 0.5, 0.2, 'concrete'); if (s.full) { s.cyl(0.8, 2.7, 0, 0.32, 0.18, 8, 'white', 'cap'); s.box(1.95, 0, 0.8, 0.12, 2.6, 0.12, 'white').box(-1.95, 0.1, 0.4, 0.06, 2.7, 0.06, 'dark').box(-1.95, 0.1, 0.8, 0.06, 2.7, 0.06, 'dark'); } } },
  rail: { w: 7, d: 0.2, small: true, make: rail(7) },
  // --- on the walls: x along the wall, +z out from it
  // (shop: its windows, its awning and the sign over it, all in one)
  shop0: { wall: true }, shop1: { wall: true }, shop2: { wall: true }, shop3: { wall: true },
  blade0: { small: true }, blade1: { small: true }, // (another word on its other side)
  wallac: { small: true, make: (s) => { s.box(0, 0, 0.28, 0.8, 0.55, 0.5, 'metal', 'white', 'louvre'); } },
};
for (let k = 0; k < 2; k++) KINDS['blade' + k].make = (s) => {
  const x = 0.08, y = 2.6, z0 = 0.22, z1 = 1.22;
  s.quad([x, 0, z1], [x, 0, z0], [x, y, z0], [x, y, z1], 'sign' + k).quad([-x, 0, z0], [-x, 0, z1], [-x, y, z1], [-x, y, z0], 'sign' + (k + 2));
  s.quad([-x, 0, z1], [x, 0, z1], [x, y, z1], [-x, y, z1], 'dark').quad([-x, y, z1], [x, y, z1], [x, y, z0], [-x, y, z0], 'dark').quad([-x, 0, z0], [x, 0, z0], [x, 0, z1], [-x, 0, z1], 'dark'); 
  if (s.full) s.box(0, 2.2, 0.12, 0.08, 0.08, 0.3, 'dark').box(0, 0.3, 0.12, 0.08, 0.08, 0.3, 'dark');
};
for (let k = 0; k < 4; k++) {
  KINDS['shop' + k].make = (s) => { s.quad([-1.75, 0, 0.08], [1.75, 0, 0.08], [1.75, 2.45, 0.08], [-1.75, 2.45, 0.08], 'shop'); awning(s, ['stripeR', 'stripeG', 'stripeB', 'burgundy'][k], 2.45); if (s.full) s.box(0, 3.5, 0.08, 3.2, 0.75, 0.18, 'dark', 'dark', 'fascia' + k); };
}

// What each city puts up there: kind -> how likely, next to the others. tall: roofs over 90 m; big: over 500 square metres
const STYLES = {
  nyc: { any: { ac3: 3, ac1: 3, bulkhead: 4, vents: 5, pipes: 2, skylight: 2.4, dishes: 2, deck: 1.4 }, big: { ahu: 4, cooltower: 2, ac3: 3, vents: 3, pipes: 2, skylight: 1.5 }, tall: { cooltower: 4, ahu: 3, mast: 1.2, vents: 3, bulkheadC: 3, dishes: 2 }, head: 'bulkhead', words: 'en', glow: 0.25, wallac: 0.55, awn: 0.75 },
  chicago: { any: { ac3: 4, ac1: 2, bulkhead: 3, vents: 5, pipes: 2, skylight: 2, dishes: 1.6, deck: 1 }, big: { ahu: 5, cooltower: 3, ac3: 3, vents: 3, pipes: 3 }, tall: { cooltower: 4, ahu: 3, mast: 2, vents: 3, bulkheadC: 3 }, head: 'bulkhead', words: 'en', glow: 0.25, wallac: 0.2, awn: 0.6 },
  // (fewer kinds: every kind is a draw a tile, and Tokyo has the most in view as it is)
  tokyo: { any: { ac3: 5, ac1: 4, frptank: 4, vents: 3, dishes: 3 }, big: { ahu: 4, cooltower: 3, ac3: 5, frptank: 3, vents: 2 }, tall: { cooltower: 4, ahu: 3, mast: 2.4, bulkheadC: 3, ac3: 3 }, head: 'bulkheadC', words: 'jp', blades: 1, glow: 1.15, wallac: 0.9, awn: 0.55 },
  sf: { any: { vents: 5, skylight: 4, solar: 3.4, ac1: 2, deck: 2.4, dishes: 2, pipes: 1.4, ac3: 1.4 }, big: { ahu: 4, solar: 4, skylight: 3, ac3: 3, vents: 3 }, tall: { cooltower: 3, ahu: 3, mast: 1.4, bulkheadC: 3, vents: 3 }, head: 'bulkheadC', words: 'en', glow: 0.25, wallac: 0.05, awn: 0.7 },
  seattle: { any: { vents: 3, ac3: 3, skylight: 3, solar: 2, ac1: 2, deck: 2, dishes: 2, pipes: 2 }, big: { ahu: 5, solar: 2.5, ac3: 3, skylight: 2.5, cooltower: 2, vents: 3 }, tall: { cooltower: 3, ahu: 3, mast: 1.6, bulkheadC: 3, vents: 3 }, head: 'bulkheadC', words: 'en', glow: 0.3, wallac: 0.08, awn: 0.6 },
  dc: { any: { ac3: 4, vents: 5, skylight: 2, ac1: 3, pipes: 2, terrace: 2, sedum: 1 }, big: { ahu: 5, cooltower: 2.4, ac3: 4, vents: 3, skylight: 1.6, sedum: 3.4, terrace: 2.2 }, tall: { cooltower: 3, ahu: 3, vents: 3 }, head: 'bulkheadC', words: 'en', glow: 0.25, wallac: 0.1, awn: 0.5 },
};

// Further off: a box of this colour, so wide, high and deep (metres). The shops keep their shape, two of the four
const BOXES = { ac3: ['metal', 6.4, 1.6, 1.15], ahu: ['metal', 6.6, 2.3, 2.2], bulkhead: ['brick', 3.6, 3, 4.4], bulkheadC: ['metal', 3.3, 3.1, 4.1], skylight: ['glass', 4.4, 0.9, 2.3], cooltower: ['metal', 8.3, 3.6, 3.8],
  solar: ['solar', 6.8, 0.7, 5], deck: ['brick', 7, 0.6, 5.4], sedum: ['leaf', 12.2, 0.3, 7.6], terrace: ['brick', 9.8, 0.6, 6.4], mast: ['metal', 0.5, 12, 0.5], frptank: ['metal', 3.7, 2.7, 2.7], shop0: ['shop0'], shop1: ['shop2'], shop2: ['shop2'], shop3: ['shop0'] };
for (const c of ['metal', 'brick', 'glass', 'solar', 'leaf']) KINDS['box_' + c] = { make: (s) => s.box(0, 0, 0, 1, 1, 1, c, c === 'brick' ? 'tar' : c) };
const _geoms = new Map();   // kind -> { near, far }
let _mat = null, _matWords = '';
function geomsOf(kind) {
  let g = _geoms.get(kind);
  if (!g) { const mk = (full) => { const s = new Shape(full); KINDS[kind].make(s); const q = s.done(); q.userData.template = true; return q; }; _geoms.set(kind, g = { near: mk(true), far: mk(false) }); }
  return g;
}
function materialFor(level) {
  const st = STYLES[level] || STYLES.nyc, town = _towns[level] || null, sheet = town ? town.sheet : [1024, 512], key = st.words + (town ? level : '');
  if (!_mat) _mat = new THREE.MeshStandardMaterial({ name: 'kp_roofkit', roughness: 0.78, metalness: 0.08 }); // (kp_: not a facade to the look layer)
  if (_matWords !== key) {
    if (sheet[0] !== _sheet[0] || sheet[1] !== _sheet[1]) _geoms.clear(); // (their pictures lie elsewhere now)
    _sheet = sheet; _regions = town ? town.regions : null;
    _mat.map?.dispose(); _mat.emissiveMap?.dispose();
    Object.assign(_mat, _paint(SIGNS[st.words], town)); _matWords = key; _mat.needsUpdate = true;
  }
  _mat.emissive.setScalar(st.glow);
  return _mat;
}

// ------------------------------------------------------------------ where there is room for it
const _v = new THREE.Vector3(), _rel = new THREE.Matrix4(), _inv = new THREE.Matrix4();
/** The triangles of a model's template, in its own frame: Float32Array, nine a triangle. (Not kept: read, used, let go.) */
function _trisOf(scene) {
  scene.updateMatrixWorld(true); _inv.copy(scene.matrixWorld).invert();
  const out = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    _rel.multiplyMatrices(_inv, o.matrixWorld);
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = p.count, V = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(_rel); V[i * 3] = _v.x; V[i * 3 + 1] = _v.y; V[i * 3 + 2] = _v.z; }
    const m = ix ? ix.count : n, T = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) { const a = (ix ? ix.getX(i) : i) * 3; T[i * 3] = V[a]; T[i * 3 + 1] = V[a + 1]; T[i * 3 + 2] = V[a + 2]; }
    out.push(T);
  });
  return out;
}
/** Which way a model's walls run (radians off its own axes): blocks drawn from the maps lie as their streets do. T: _trisOf, y: how high to look. */
function _turnOf(T, y) {
  const bin = new Float32Array(90), E = [0, 0, 0, 0], segs = [];
  for (const t of T) for (let i = 0; i < t.length; i += 9) {
    let m = 0;
    for (let q = 0; q < 3 && m < 2; q++) { const a = i + q * 3, b = i + ((q + 1) % 3) * 3, ha = t[a + 1] - y, hb = t[b + 1] - y; if ((ha > 0) === (hb > 0)) continue; const u = ha / (ha - hb); E[m * 2] = t[a] + (t[b] - t[a]) * u; E[m * 2 + 1] = t[a + 2] + (t[b + 2] - t[a + 2]) * u; m++; }
    if (m < 2) continue;
    const dx = E[2] - E[0], dz = E[3] - E[1], l = Math.hypot(dx, dz); if (l < 1e-6) continue;
    const a = ((Math.atan2(dz, dx) * 180 / Math.PI) % 90 + 90) % 90; bin[Math.floor(a) % 90] += l; segs.push(a, l);
  }
  let best = 0, at = 0; for (let i = 0; i < 90; i++) { const v = bin[i] + (bin[(i + 1) % 90] + bin[(i + 89) % 90]) * 0.6; if (v > best) { best = v; at = i + 0.5; } }
  let s = 0, w = 0; for (let i = 0; i < segs.length; i += 2) { const d = ((segs[i] - at + 135) % 90) - 45; if (Math.abs(d) < 2.5) { s += d * segs[i + 1]; w += segs[i + 1]; } }
  let a = at + (w ? s / w : 0); if (a > 45) a -= 90;
  return a * Math.PI / 180;
}
const _turnM = new THREE.Matrix4(), _turned = new THREE.Matrix4();
const _sites = new Map(); // a model -> its triangles; and about how big it stands -> { T, roof, at: its walls by height }. For as long as a city is being dressed
/** The top of the model over a grid of its plan (heights in its own units), and which of it is flat. sx, sy, sz: its scale. */
function _roofOf(T, sx, sy, sz) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const t of T) for (let i = 0; i < t.length; i += 3) { if (t[i] < x0) x0 = t[i]; if (t[i] > x1) x1 = t[i]; if (t[i + 2] < z0) z0 = t[i + 2]; if (t[i + 2] > z1) z1 = t[i + 2]; }
  const step = 0.34, nx = THREE.MathUtils.clamp(Math.round((x1 - x0) * sx / step), 4, 64), nz = THREE.MathUtils.clamp(Math.round((z1 - z0) * sz / step), 4, 64);
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, H = new Float32Array(nx * nz).fill(-1e9), flat = new Uint8Array(nx * nz);
  for (const t of T) for (let i = 0; i < t.length; i += 9) {
    const ax = t[i], ay = t[i + 1], az = t[i + 2], bx = t[i + 3] - ax, by = t[i + 4] - ay, bz = t[i + 5] - az, cx = t[i + 6] - ax, cy = t[i + 7] - ay, cz = t[i + 8] - az;
    const ny = bz * cx - bx * cz, det = -ny;
    if (Math.abs(det) < 1e-9) continue; // (a wall)
    const mx = Math.min(0, bx, cx) + ax, Mx = Math.max(0, bx, cx) + ax, mz = Math.min(0, bz, cz) + az, Mz = Math.max(0, bz, cz) + az;
    const level = Math.max(by, cy, 0) - Math.min(by, cy, 0) < 0.03 * Math.max(Mx - mx, Mz - mz) + 1e-5;
    for (let k = Math.max(0, Math.ceil((mz - z0) / dz - 0.5)), e = Math.min(nz - 1, Math.floor((Mz - z0) / dz - 0.5)); k <= e; k++) {
      const pz = z0 + (k + 0.5) * dz - az;
      for (let j = Math.max(0, Math.ceil((mx - x0) / dx - 0.5)), f = Math.min(nx - 1, Math.floor((Mx - x0) / dx - 0.5)); j <= f; j++) {
        const px = x0 + (j + 0.5) * dx - ax, u = (px * cz - pz * cx) / (bx * cz - bz * cx), v = (bx * pz - bz * px) / (bx * cz - bz * cx);
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const y = ay + u * by + v * cy, o = k * nx + j;
        if (y > H[o]) { H[o] = y; flat[o] = level ? 1 : 0; }
      }
    }
  }
  return { x0, z0, dx, dz, nx, nz, H, flat };
}
/** The walls at height y (the model's units) on its four sides: how far out each stretch of them stands. */
function _wallsOf(T, y, R) {
  const { x0, z0, dx, dz, nx, nz } = R, out = [new Float32Array(nz).fill(-1e9), new Float32Array(nz).fill(1e9), new Float32Array(nx).fill(-1e9), new Float32Array(nx).fill(1e9)];
  const E = [0, 0, 0, 0];
  for (const t of T) for (let i = 0; i < t.length; i += 9) {
    let m = 0;
    for (let q = 0; q < 3 && m < 2; q++) {
      const a = i + q * 3, b = i + ((q + 1) % 3) * 3, ha = t[a + 1] - y, hb = t[b + 1] - y;
      if ((ha > 0) === (hb > 0)) continue;
      const u = ha / (ha - hb); E[m * 2] = t[a] + (t[b] - t[a]) * u; E[m * 2 + 1] = t[a + 2] + (t[b + 2] - t[a + 2]) * u; m++;
    }
    if (m < 2) continue;
    for (let k = Math.max(0, Math.ceil((Math.min(E[1], E[3]) - z0) / dz - 0.5)), e = Math.min(nz - 1, Math.floor((Math.max(E[1], E[3]) - z0) / dz - 0.5)); k <= e; k++) { const w = Math.abs(E[3] - E[1]) > 1e-9 ? E[0] + (E[2] - E[0]) * (z0 + (k + 0.5) * dz - E[1]) / (E[3] - E[1]) : E[0]; if (w > out[0][k]) out[0][k] = w; if (w < out[1][k]) out[1][k] = w; }
    for (let k = Math.max(0, Math.ceil((Math.min(E[0], E[2]) - x0) / dx - 0.5)), e = Math.min(nx - 1, Math.floor((Math.max(E[0], E[2]) - x0) / dx - 0.5)); k <= e; k++) { const w = Math.abs(E[2] - E[0]) > 1e-9 ? E[1] + (E[3] - E[1]) * (x0 + (k + 0.5) * dx - E[0]) / (E[2] - E[0]) : E[1]; if (w > out[2][k]) out[2][k] = w; if (w < out[3][k]) out[3][k] = w; }
  }
  return out;
}

const _used = new Uint8Array(64 * 64), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
function _choose(table, rnd) { let sum = 0; for (const k in table) sum += table[k]; let r = rnd() * sum; for (const k in table) if ((r -= table[k]) <= 0) return k; return Object.keys(table)[0]; }

/** What goes on one placed model. job: { b, url, scene (its template), m (where it stands) }; rnd: the building's stream;
 *  open(x, z): nothing stands there. Calls put(kind, matrix). */
function dressOne(job, style, rnd, open, put, town, soup) {
  const { b } = job; let m = job.m, name = job.url;
  if (town && b.farSlot && Math.abs(Math.hypot(m.elements[0], m.elements[2]) - Math.hypot(m.elements[8], m.elements[10])) < 0.002) { // (turned to its walls: straight runs, a tighter roof)
    let q = _sites.get(name + '|turn');
    if (!q) { let T = _trisOf(job.scene); const e = m.elements, a = _turnOf(T, (0.56 - e[13]) / Math.hypot(e[4], e[5], e[6])), c = Math.cos(a), s = Math.sin(a); if (Math.abs(a) > 0.008) T = T.map((t) => { const o = t.slice(); for (let i = 0; i < t.length; i += 3) { o[i] = t[i] * c + t[i + 2] * s; o[i + 2] = t[i + 2] * c - t[i] * s; } return o; }); _sites.set(name + '|turn', q = { T, a: Math.abs(a) > 0.008 ? a : 0 }); }
    if (q.a) { name += '|t'; if (!_sites.has(name)) _sites.set(name, q.T); m = _turned.copy(m).multiply(_turnM.makeRotationY(-q.a)); }
  }
  const e = m.elements;
  const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
  if (!(sx > 0 && sy > 0 && sz > 0) || Math.abs(e[5]) < 0.99 * sy) return;
  // (a model is read once, and its roof and walls once for about each size it stands at: a third larger, a new grid)
  const key = name + '|' + Math.round(Math.log2(sx) * 2.4) + '|' + Math.round(Math.log2(sz) * 2.4);
  let site = _sites.get(key);
  if (!site) {
    let T = _sites.get(name); if (!T) _sites.set(name, T = _trisOf(job.scene));
    _sites.set(key, site = { T, roof: _roofOf(T, sx, sy, sz), at: new Map() });
  }
  const wallsAt = (h) => { const y = (h - e[13]) / sy, k = h + '|' + Math.round(Math.log2(sy) * 3); let w = site.at.get(k); if (!w) site.at.set(k, w = _wallsOf(site.T, y, site.roof)); return w; };
  const R = site.roof, { nx, nz, H, flat } = R, yaw = Math.atan2(-e[2], e[0]);
  const at = (kind, lx, ly, lz, turn, size, stretch = 1) => {
    _p.set(lx, ly, lz).applyMatrix4(m); _q.setFromAxisAngle(_UP, yaw + turn); _s.set(M * size * stretch, M * size, M * size);
    put(kind, new THREE.Matrix4().compose(_p, _q, _s));
  };
  // ---- the roofs
  const cw = R.dx * sx, cd = R.dz * sz, eps = 0.05 / sy;
  _used.fill(0, 0, nx * nz);
  let area = 0, top = -1e9;
  for (let i = 0; i < nx * nz; i++) if (flat[i] && H[i] * sy + e[13] > 0.9) { area += cw * cd; if (H[i] > top) top = H[i]; }
  const sqm = area / (M * M), high = b.h > 18;
  // (what the city has put up there already: a water tank, a plant room)
  for (const t of job.taken || []) for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) {
    _p.set(R.x0 + (j + 0.5) * R.dx, 0, R.z0 + (k + 0.5) * R.dz).applyMatrix4(m);
    if (Math.abs(_p.x - t.x) < t.r && Math.abs(_p.z - t.z) < t.r) _used[k * nx + j] = 1;
  }
  const place = (kind, tries, size = 1) => {
    const K = KINDS[kind];
    for (let n = 0; n < tries; n++) {
      const turn = Math.floor(rnd() * 4), across = turn & 1, w = (across ? K.d : K.w) * M * size, d = (across ? K.w : K.d) * M * size;
      const iw = Math.ceil(w / cw + 0.5), id = Math.ceil(d / cd + 0.5);   // (cells, with a little to spare round it)
      if (iw + 2 > nx || id + 2 > nz) continue;
      const j0 = 1 + Math.floor(rnd() * (nx - iw - 1)), k0 = 1 + Math.floor(rnd() * (nz - id - 1)), h = H[k0 * nx + j0];
      if (!flat[k0 * nx + j0] || h * sy + e[13] < 0.9) continue;
      let ok = true;
      for (let k = k0; k < k0 + id && ok; k++) for (let j = j0; j < j0 + iw; j++) { const o = k * nx + j; if (!flat[o] || _used[o] || Math.abs(H[o] - h) > eps) { ok = false; break; } }
      if (!ok) continue;
      for (let k = k0; k < k0 + id; k++) for (let j = j0; j < j0 + iw; j++) _used[k * nx + j] = 1;
      at(kind, R.x0 + (j0 + iw / 2) * R.dx, h, R.z0 + (k0 + id / 2) * R.dz, turn * Math.PI / 2, size);
      return true;
    }
    return false;
  };
  /** The model as a town's own dresser sees it: the straight runs of its walls that nothing stands before, and its roof. */
  const siteOf = () => {
    // (doorways and bays set back between the piers of a ground floor are no end to a wall: closed over, where they are narrow)
    const shut = (h) => { const k = h + '|' + Math.round(Math.log2(sy) * 3) + '|shut'; let w = site.at.get(k); if (!w) site.at.set(k, w = wallsAt(h).map((W, side) => { const out = side % 2 ? -1 : 1, n = W.length, r = Math.max(1, Math.round(0.42 / (side < 2 ? cd : cw))), A = new Float32Array(n), O = new Float32Array(n); for (let i = 0; i < n; i++) { let v = -1e9; for (let j = Math.max(0, i - r); j <= i + r && j < n; j++) v = Math.max(v, W[j] * out); A[i] = v; } for (let i = 0; i < n; i++) { let v = 1e9; for (let j = Math.max(0, i - r); j <= i + r && j < n; j++) v = Math.min(v, A[j]); O[i] = v * out; } return O; })); return w; };
    const runs = [], base = shut(0.56);
    for (let side = 0; side < 4; side++) {
      const alongZ = side < 2, out = side % 2 ? -1 : 1, W = base[side], n = W.length, cell = alongZ ? cd : cw, far = alongZ ? R.dx * nx * sx : R.dz * nz * sz, scaleOut = alongZ ? sx : sz;
      const turn = alongZ ? (out > 0 ? Math.PI / 2 : -Math.PI / 2) : (out > 0 ? 0 : Math.PI), edge = alongZ ? (out > 0 ? R.x0 + R.dx * nx : R.x0) : (out > 0 ? R.z0 + R.dz * nz : R.z0), dir = turn === Math.PI / 2 || turn === Math.PI ? -1 : 1;
      for (let c0 = 0; c0 < n;) {
        const w = W[c0]; let c1 = c0 + 1;
        while (c1 < n && Math.abs(W[c1] - w) * scaleOut < 0.045) c1++;
        const len = (c1 - c0) * cell, mid = (c0 + c1) / 2;
        if (Math.abs(w) < 1e8 && len > 0.9 && Math.abs(w - edge) * scaleOut < 0.35 * far) {
          // u: along the wall from its middle, to the right as one looks at it from the street; h: above the ground; z: out from it
          const at3 = (u, h, z = 0) => { const c = mid + dir * u / cell, q = w + out * z / scaleOut, y = (h - e[13]) / sy; return _p.set(alongZ ? q : R.x0 + c * R.dx, y, alongZ ? R.z0 + c * R.dz : q).applyMatrix4(m); };
          runs.push({ side, len, yaw: yaw + turn, at: at3,
            /** how far the wall at (u, h) stands out from the foot of it; null: there is none */
            out: (u, h) => { const c = Math.floor(mid + dir * u / cell); if (c < 0 || c >= n) return null; const v = shut(h)[side][c]; return Math.abs(v) < 1e8 ? (v - w) * out * scaleOut : null; } });
        }
        c0 = c1;
      }
    }
    const taken = (w, d, tries) => { // a free flat place on the roof, w by d units: its middle, or null
      for (let q = 0; q < tries; q++) {
        const iw = Math.ceil(w / cw + 0.5), id = Math.ceil(d / cd + 0.5); if (iw + 2 > nx || id + 2 > nz) return null;
        const j0 = 1 + Math.floor(rnd() * (nx - iw - 1)), k0 = 1 + Math.floor(rnd() * (nz - id - 1)), h = H[k0 * nx + j0]; if (!flat[k0 * nx + j0] || h * sy + e[13] < 0.9) continue;
        let ok = true; for (let k = k0; k < k0 + id && ok; k++) for (let j = j0; j < j0 + iw; j++) { const o = k * nx + j; if (!flat[o] || _used[o] || Math.abs(H[o] - h) > eps) { ok = false; break; } }
        if (!ok) continue;
        for (let k = k0; k < k0 + id; k++) for (let j = j0; j < j0 + iw; j++) _used[k * nx + j] = 1;
        return _p.set(R.x0 + (j0 + iw / 2) * R.dx, h, R.z0 + (k0 + id / 2) * R.dz).applyMatrix4(m).clone();
      }
      return null;
    };
    return { b, url: job.url, roofOnly: !!job.drawn, named: !!job.named, rnd, runs, yaw, roof: taken, open: (x, z) => open(x, z, b),
      /** draw(shape), in metres, +z out of the wall, at a point of the city turned by yaw; far: it is seen a long way off too */
      add: (draw, p, turn, far = false, size = 1) => soup(b, draw, p, turn, far, size) };
  };
  if (sqm > 24) {
    const n = Math.min(high ? 9 : 12, Math.round(1 + sqm / (sqm > 500 ? 95 : 55) * (0.7 + rnd() * 0.6)));
    if (b.h > 2.4 && rnd() < 0.8) place(style.head, 14);
    const table = high ? style.tall : sqm > 500 ? style.big : style.any;
    let masts = 0;
    for (let i = 0; i < n; i++) { const k = _choose(i > 2 && high ? style.any : table, rnd); if (k === 'mast' && masts++) continue; place(k, 12, 0.95 + rnd() * 0.25); }
    // a railing round the topmost roof, if that is a plain rectangle with no wall round it already
    if (rnd() < 0.5) _railing(R, top, eps, cw, cd, at);
  }
  if (town) { town.dress(siteOf()); return; }
  // ---- the walls over the pavement, where they face a street
  if (job.roofOnly || b.h < 1.7 || b.h > 26) return;
  const shop = rnd() < style.awn, units = rnd() < style.wallac, first = Math.floor(rnd() * 4);
  if (!shop && !units) return;
  let count = 0;
  const low = wallsAt(0.56), upper = units ? wallsAt(1.5) : null;
  for (let side = 0; side < 4 && count < 11; side++) {
    const alongZ = side < 2, out = side % 2 ? -1 : 1, W = low[side], n = W.length, cell = alongZ ? cd : cw, far = alongZ ? R.dx * nx * sx : R.dz * nz * sz;
    const pt = (c, w) => (alongZ ? [w, R.z0 + c * R.dz] : [R.x0 + c * R.dx, w]);
    const scaleOut = alongZ ? sx : sz, turn = alongZ ? (out > 0 ? Math.PI / 2 : -Math.PI / 2) : (out > 0 ? 0 : Math.PI);
    const free = (c, w) => { const [lx, lz] = pt(c, w + out * 2.4 / scaleOut); _p.set(lx, 0, lz).applyMatrix4(m); return open(_p.x, _p.z, b); };
    // (runs of wall that stand equally far out, and near the front of the plan: not the back of a court)
    for (let c0 = 0; c0 < n && count < 11;) {
      const w = W[c0]; let c1 = c0 + 1;
      while (c1 < n && Math.abs(W[c1] - w) * scaleOut < 0.045) c1++;
      const len = (c1 - c0) * cell, edge = alongZ ? (out > 0 ? R.x0 + R.dx * nx : R.x0) : (out > 0 ? R.z0 + R.dz * nz : R.z0);
      if (Math.abs(w) < 1e8 && len > 0.9 && Math.abs(w - edge) * scaleOut < 0.35 * far && free((c0 + c1) / 2, w)) {
        const y = (h) => (h - e[13]) / sy;
        if (shop) {
          const each = 0.86, many = Math.min(5, Math.floor((len - 0.15) / each)), gap = (len - many * each) / (many + 1);
          for (let i = 0; i < many; i++) {
            if (rnd() < 0.22) continue;
            const c = c0 + (gap + each / 2 + i * (each + gap)) / cell, [lx, lz] = pt(c, w);
            at('shop' + (first + i) % 4, lx, y(0.01), lz, turn, 1); count++;
          }
          if (b.h > 2.2 && rnd() < 0.5) { const [lx, lz] = pt(c0 + 0.25 / cell + 0.4, w); at('blade' + Math.floor(rnd() * (style.blades || 2)), lx, y(0.92), lz, turn, 1); }
        }
        if (units) {
          const Wh = upper[side], floors = Math.min(6, Math.floor((b.h - 1.3) / 0.66));
          for (let i = 0; i < Math.min(3, Math.round(len * 0.45)) && floors > 0 && count < 9; i++) {
            const c = c0 + 0.6 + rnd() * (c1 - c0 - 1.2), cc = Math.min(n - 1, Math.floor(c)); if (!(Math.abs(Wh[cc] - w) * scaleOut < 0.05)) continue;
            const [lx, lz] = pt(c, w); at('wallac', lx, y(1.28 + Math.floor(rnd() * floors) * 0.66), lz, turn, 1); count++;
          }
        }
      }
      c0 = c1;
    }
  }
}
function _railing(R, top, eps, cw, cd, at) {
  const { nx, nz, H, flat } = R;
  let j0 = nx, j1 = -1, k0 = nz, k1 = -1, n = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) if (flat[k * nx + j] && Math.abs(H[k * nx + j] - top) < eps) { n++; if (j < j0) j0 = j; if (j > j1) j1 = j; if (k < k0) k0 = k; if (k > k1) k1 = k; }
  const W = (j1 - j0 + 1) * cw, D = (k1 - k0 + 1) * cd;
  if (n < 0.93 * (j1 - j0 + 1) * (k1 - k0 + 1) || W < 1.4 || D < 1.4 || W > 14 || D > 14) return;
  for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) if (H[k * nx + j] > top + eps) return;
  const inset = 0.1, xa = R.x0 + j0 * R.dx + inset * R.dx / cw, xb = R.x0 + (j1 + 1) * R.dx - inset * R.dx / cw, za = R.z0 + k0 * R.dz + inset * R.dz / cd, zb = R.z0 + (k1 + 1) * R.dz - inset * R.dz / cd;
  const run = (len, fix, alongX) => {
    const L = len / M, kind = 'rail', base = KINDS[kind].w, parts = Math.max(1, Math.round(L / base)), st = L / parts / base;
    for (let i = 0; i < parts; i++) { const f = (i + 0.5) / parts; if (alongX) at(kind, xa + (xb - xa) * f, top, fix, 0, 1, st); else at(kind, fix, top, za + (zb - za) * f, Math.PI / 2, 1, st); }
  };
  run(W - inset * 2, za, true); run(W - inset * 2, zb, true); run(D - inset * 2, xa, false); run(D - inset * 2, xb, false);
}

// ------------------------------------------------------------------ one slot for all of a building's things
const _zero = new THREE.Matrix4().makeScale(0, 0, 0), _w = new THREE.Matrix4();
/** Stands among a building's instanced meshes (b._glbSlots, idx 0) and answers as one of them does; its matrix is laid
 *  over those of the things themselves. */
class KitSlot {
  constructor(scene, material) {
    this.isKit = true; this.isInstancedMesh = true; this.isMesh = true; this.count = 1; this.visible = true; this.parent = scene; this.material = material; this.castShadow = true; this.receiveShadow = true;
    this.name = 'kit'; this.uuid = THREE.MathUtils.generateUUID(); this.userData = {}; this.items = []; this.at = new THREE.Matrix4(); this._geo = null;
    const self = this; this.instanceMatrix = { set needsUpdate(v) { if (v) self._send(); }, get needsUpdate() { return false; } };
    this.dirty = false;
  }
  add(near, idx, matrix) { this.items.push({ im: near, idx, matrix, drawn: true }); }
  /** its box further off: only moved about, no part of the building's mesh */
  addFar(far, idx, matrix) { this.items.push({ im: far, idx, matrix, drawn: false }); }
  getMatrixAt(i, out) { return out.copy(this.at); }
  setMatrixAt(i, m) { this.at.copy(m); this.dirty = true; }
  _send() {
    if (!this.dirty) return;
    this.dirty = false;
    const e = this.at.elements, gone = Math.hypot(e[0], e[1], e[2]) < 0.001; // (hidden: city.js shrinks a mesh to a ten-thousandth, carve.js to nothing)
    for (const it of this.items) {
      const mt = gone ? _zero : _w.multiplyMatrices(this.at, it.matrix);
      it.im.setMatrixAt(it.idx, mt); if (!it.im.isSoup) uploadSpan(it.im.instanceMatrix, it.idx, it.idx + 1); // (one range a mesh: of a mesh out of sight the list only grew)
    }
  }
  /** All of it as one mesh, as it stands. Made when first asked for; release() lets it go again. */
  get geometry() {
    if (this._geo) return this._geo;
    let nv = 0, ni = 0;
    const items = this.items.filter((it) => it.drawn);
    for (const it of items) { const g = it.im.isSoup ? (it.part = it.im.part(it.idx)) : it.im.geometry; nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, o = 0;
    for (const it of items) {
      const g = it.part || it.im.geometry, p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array, e = it.matrix.elements, c = p.length / 3;
      const kx = 1 / Math.hypot(e[0], e[1], e[2]), ky = 1 / Math.hypot(e[4], e[5], e[6]), kz = 1 / Math.hypot(e[8], e[9], e[10]);
      for (let i = 0; i < c; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = n[i * 3] * kx, b = n[i * 3 + 1] * ky, d = n[i * 3 + 2] * kz, q = (v + i) * 3;
        P[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        N[q] = e[0] * a * kx + e[8] * d * kz; N[q + 1] = e[5] * b * ky; N[q + 2] = e[2] * a * kx + e[10] * d * kz;
        const l = 1 / (Math.hypot(N[q], N[q + 1], N[q + 2]) || 1); N[q] *= l; N[q + 1] *= l; N[q + 2] *= l;
      }
      U.set(g.attributes.uv.array, v * 2);
      for (let i = 0; i < ix.length; i++) I[o++] = ix[i] + v;
      v += c; it.part = null;
    }
    const g = this._geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  release() { if (this._geo) { this._geo.dispose(); this._geo = null; } }
  computeBoundingSphere() {}
}

/** What a town hangs on its walls, a mesh a tile: a run of its vertices is one building's, and moves as that building does. */
class Soup {
  constructor() { this.isSoup = true; this.s = new Shape(true); this.runs = []; this.mesh = null; this.was = null; }
  /** A piece drawn in metres, at p, turned by yaw, for building number i (what comes for one building comes in one go). */
  add(i, draw, full, p, yaw, size) {
    const s = this.s, v0 = s.p.length; s.full = full; draw(s);
    const k = M * size, c = Math.cos(yaw), n = Math.sin(yaw), P = s.p, N = s.n;
    for (let v = v0; v < P.length; v += 3) { const x = P[v], z = P[v + 2], a = N[v], b = N[v + 2]; P[v] = p.x + (x * c + z * n) * k; P[v + 1] = p.y + P[v + 1] * k; P[v + 2] = p.z + (z * c - x * n) * k; N[v] = a * c + b * n; N[v + 2] = b * c - a * n; }
    const r = this.runs[i]; if (!r) this.runs[i] = [v0 / 3, P.length / 3]; else r[1] = P.length / 3;
  }
  build(material) {
    const g = this.s.done(); g.userData.template = false; this.s = null;
    this.mesh = new THREE.InstancedMesh(g, material, 1); this.mesh.setMatrixAt(0, new THREE.Matrix4()); this.mesh.computeBoundingSphere(); // (of one: with the shader the rest has)
    this.pos = g.attributes.position; return this.mesh;
  }
  setMatrixAt(i, m) {
    const [a, b] = this.runs[i], P = this.pos.array, e = m.elements; if (!this.was) this.was = P.slice(); const O = this.was;
    for (let v = a * 3; v < b * 3; v += 3) { const x = O[v], y = O[v + 1], z = O[v + 2]; P[v] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[v + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[v + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    this.pos.addUpdateRange(a * 3, (b - a) * 3); this.pos.needsUpdate = true;
  }
  part(i) {
    const [a, b] = this.runs[i], g = this.mesh.geometry, ix = g.index.array, I = [], P = this.was || g.attributes.position.array; let lo = 0, hi = ix.length; // (its triangles lie together: the first of them by halving)
    while (lo < hi) { const q = (lo + hi) >> 1; if (ix[q] < a) lo = q + 1; else hi = q; }
    for (let k = lo - lo % 3; k < ix.length && ix[k] < b; k++) if (ix[k] >= a) I.push(ix[k] - a);
    return { attributes: { position: { array: P.slice(a * 3, b * 3), count: b - a }, normal: { array: g.attributes.normal.array.slice(a * 3, b * 3) }, uv: { array: g.attributes.uv.array.slice(a * 2, b * 2) } }, index: { array: I, count: I.length } };
  }
}

/** Dress a city. jobs: [{ b, url, scene, m }], a model of a building each; opts: { level, rngFor(b), open(x, z, b),
 *  onCamera(scene, fn), canon(material), ownVAO(geometry) }. Adds a slot to each building it puts anything on. */
export function dressBuildings(scene, jobs, opts) {
  const style = STYLES[opts.level]; if (!style || !jobs.length) return null;
  const t0 = performance.now(), material = materialFor(opts.level); opts.canon(material);
  const tiles = new Map(), slots = new Map(), streams = new Map(), _box = new THREE.Matrix4(), _bs = new THREE.Vector3(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion();
  const list = (t, kind, far) => { const k = (far ? 'far ' : '') + kind; let l = t.lists.get(k); if (!l) t.lists.set(k, l = { kind, far, items: [] }); return l.items; };
  let n = 0;
  const had = new Map(), town = _towns[opts.level] || null, soups = new Map(), _one = new THREE.Matrix4();
  const soupAt = (key, far, b) => { let t = tiles.get(key); if (!t) tiles.set(key, t = { lists: new Map() }); const k = far ? 'soupFar' : 'soup', q = t[k] || (t[k] = { s: new Soup(), who: new Map() }); let i = q.who.get(b); if (i === undefined) q.who.set(b, i = q.who.size); return [q.s, i]; };
  const soup = (b, draw, p, yaw, far, size) => { const l = soups.get(b); if (l) l.push([draw, p.clone(), yaw, far, size]); else soups.set(b, [[draw, p.clone(), yaw, far, size]]); n++; };
  if (town?.begin) town.begin();
  for (const job of jobs) {
    const b = job.b; if (b.destroyed) continue;
    let rnd = streams.get(b); if (!rnd) streams.set(b, rnd = opts.rngFor(b)); // (a lot filled with several models: one stream for them all)
    dressOne(job, style, rnd, opts.open, (kind, matrix) => {
      const h = had.get(b) || 0; if (h >= KIT_MOST) return; had.set(b, h + 1);
      const e = matrix.elements, key = Math.floor(e[12] / KIT_TILE) + ',' + Math.floor(e[14] / KIT_TILE);
      let t = tiles.get(key); if (!t) tiles.set(key, t = { lists: new Map() });
      list(t, kind, false).push({ b, matrix }); n++;
      const B = BOXES[kind];
      if (B) list(t, B.length > 1 ? 'box_' + B[0] : B[0], true).push({ b, matrix: B.length > 1 ? matrix.clone().multiply(_box.compose(_bp, _bq, _bs.set(B[1], B[2], B[3]))) : matrix });
    }, town, soup);
  }
  for (const [b, l] of soups) { // (a building's things one after another)
    const key = Math.floor(b.x / KIT_TILE) + ',' + Math.floor(b.z / KIT_TILE);
    for (const far of [false, true]) { if (far && !l.some((q) => q[3])) continue; const [s, i] = soupAt(key, far, b); for (const [draw, p, yaw, f, size] of l) if (!far || f) s.add(i, draw, !far, p, yaw, size); if (!s.runs[i]) s.runs[i] = [0, 0]; }
  }
  _sites.clear();
  const groups = [];
  let meshes = 0;
  for (const t of tiles.values()) {
    const near = new THREE.Group(), far = new THREE.Group(), S = new THREE.Sphere(); S.makeEmpty();
    near.name = far.name = 'roofkit'; near.matrixAutoUpdate = far.matrixAutoUpdate = near.matrixWorldAutoUpdate = far.matrixWorldAutoUpdate = false;
    for (const l of t.lists.values()) {
      const { kind, items } = l, geo = geomsOf(kind)[l.far ? 'far' : 'near'];
      const im = new THREE.InstancedMesh(opts.ownVAO(geo), material, items.length);
      items.forEach((it, i) => im.setMatrixAt(i, it.matrix));
      im.castShadow = !!KINDS[kind].cast && !l.far; im.receiveShadow = !l.far; im.matrixAutoUpdate = false; im.userData.lodFar = l.far; im.userData.roofKit = true; im.name = 'kit_' + kind;
      im.computeBoundingSphere(); (l.far ? far : near).add(im); meshes++;
      if (KINDS[kind].small) im.userData.small = true;
      if (!l.far) { if (S.isEmpty()) S.copy(im.boundingSphere); else S.union(im.boundingSphere); }
      items.forEach((it, i) => {
        let k = slots.get(it.b); if (!k) slots.set(it.b, k = new KitSlot(scene, material));
        if (l.far) k.addFar(im, i, it.matrix); else k.add(im, i, it.matrix);
      });
    }
    for (const [k, to] of [['soup', near], ['soupFar', far]]) if (t[k]) {
      const { s, who } = t[k], im = s.build(material); im.castShadow = false; im.receiveShadow = to === near; im.matrixAutoUpdate = false; im.userData.lodFar = to === far; im.userData.roofKit = true; im.name = 'kit_' + k; to.add(im); meshes++;
      if (to === near) { if (S.isEmpty()) S.copy(im.boundingSphere); else S.union(im.boundingSphere); }
      for (const [b, i] of who) { let q = slots.get(b); if (!q) slots.set(b, q = new KitSlot(scene, material)); if (to === far) q.addFar(s, i, _one); else q.add(s, i, _one); }
    }
    near.visible = far.visible = false; scene.add(near, far);
    groups.push({ near, far, c: S.center, r: S.radius, big: near.children.filter((o) => !o.userData.small), was: -1 });
  }
  for (const [b, k] of slots) b._glbSlots.push({ im: k, idx: 0 });
  const cam = new THREE.Vector3();
  opts.onCamera(scene, (camera) => {
    camera.getWorldPosition(cam);
    for (const p of groups) {
      // (0: all of it as it is; 1: the small things as they are, the big ones as boxes; 2: boxes; 3: nothing)
      const d = p.c.distanceTo(cam) - p.r, on = d < KIT_NEAR ? 0 : d < KIT_SMALL ? 1 : d < KIT_FAR ? 2 : 3;
      if (on === p.was) continue;
      p.was = on; p.near.visible = on < 2; p.far.visible = on === 1 || on === 2;
      for (const im of p.big) im.visible = on === 0;
    }
  });
  console.log(`[roofkit] ${n} things on ${slots.size} buildings, ${meshes} meshes in ${groups.length} tiles, in ${Math.round(performance.now() - t0)} ms`);
  return { count: n, buildings: slots.size, groups };
}
export const _testing = { KINDS, STYLES, geomsOf, KitSlot, roofOf: _roofOf, wallsOf: _wallsOf };
