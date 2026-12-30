// The ground floors of New York's one-off buildings: what faces the street at the foot of a wall that was bare. Which walls do
// is surveyed (assets/levels/nyc_streets.json, `fronts`); what stands there goes by the district: department stores' windows on
// Fifth Avenue, jewellers on West 47th, Korean signs up the walls of West 32nd, kitchens on Ninth and Restaurant Row, trimmings
// and fabrics in the Thirties, lobbies on Park, canopies on the Upper East Side. One picture for them all, drawn here at load
// (every name in it is made up, or only says what is sold), and a draw for each piece of town: Hung, nycHang.js.
import { Q_HIGH } from '../quality.js';
import * as THREE from 'three';
import { rnd } from './nycKit.js';
import { Hung } from './nycHang.js';
import { NYC_HEROES } from './nyc_heroes.js';
import { OWN_IDS, FITTED } from './nycOwn.js';

const NW = 2560, NH = 2048, CW = 256, CH = 168, COLS = 10; // (a front: 256 by 168 of it, for 1.8 by 1.2 units: a door is as high as its people)
const css = (c) => '#' + c.toString(16).padStart(6, '0');
const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Arial Narrow", Arial, Helvetica, sans-serif', BLACK = 'Impact, "Arial Black", sans-serif', HANGUL = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", sans-serif', SCRIPT = '"Brush Script MT", "Segoe Script", Georgia, cursive';

// kind: [frame, band, ink, words, font, goods, awning colour or 0]
const F = (frame, band, ink, words, font, goods, awn = 0) => ({ frame, band, ink, words, font, goods, awn });
const SETS = {
  fifth: [F(0xcfc4ae, 0xcfc4ae, 0x6a5a34, 'MAISON VERNE', SERIF, 'gown'), F(0x1c1a18, 0x1c1a18, 0xe0c27a, 'HARGROVE & SONS', SERIF, 'case'), F(0xbfb29a, 0xbfb29a, 0x2a2622, 'LINDQVIST', SANS, 'bags'), F(0xd8d2c4, 0xd8d2c4, 0x8a1f24, 'THE CORNER STORE', SERIF, 'gifts'), F(0x3a3128, 0x3a3128, 0xf0e2b8, 'ORSINI', SERIF, 'shoes'), F(0xc8bca4, 0xc8bca4, 0x3a342a, 'WINTHROP', SERIF, 'gown')],
  madison: [F(0xe9e4d8, 0xe9e4d8, 0x24221e, 'CELESTE', SERIF, 'gown', 0x1d2430), F(0x24382e, 0x24382e, 0xe8d9a8, 'FENWICK', SERIF, 'shoes', 0x24382e), F(0x6a1f28, 0x6a1f28, 0xf0e4c8, 'PATISSERIE LUNE', SCRIPT, 'cakes', 0x6a1f28), F(0xd9cfbc, 0xd9cfbc, 0x4a3a28, 'BELLAMY ANTIQUES', SERIF, 'gifts'), F(0x1a1a1c, 0x1a1a1c, 0xf4f0e6, 'ATELIER NORD', SANS, 'bags'), F(0xb8a98c, 0xb8a98c, 0x2a241c, 'GALLERY 71', SANS, 'art', 0xe8e2d2)],
  diamond: [F(0x23262a, 0x15305e, 0xf6f8ff, 'DIAMONDS', BLACK, 'gems'), F(0x8a8680, 0xa3161c, 0xfff0d0, 'WE BUY GOLD', BLACK, 'gems'), F(0x2a2a2e, 0xf4f0e2, 0x9a1a1a, 'JEWELRY EXCHANGE', SERIF, 'gems'), F(0x3a3a3a, 0x14513a, 0xf6e6a8, 'WATCHES * RINGS', SERIF, 'gems'), F(0x55504a, 0xe8c23a, 0x161616, 'GOLD & SILVER', BLACK, 'gems'), F(0x23262a, 0x101014, 0x8fd8ff, 'LOOSE STONES', SANS, 'gems')],
  ktown: [F(0x2c2a28, 0xc8202a, 0xffffff, '서울식당', HANGUL, 'food'), F(0x3a3632, 0xf4f0e2, 0x17171a, '노래방 KARAOKE', HANGUL, 'neon'), F(0x26282c, 0x14408a, 0xffffff, '분식 NOODLES', HANGUL, 'food'), F(0x4a3a2c, 0x17171a, 0xf6d21c, '불고기 BBQ', HANGUL, 'neon'), F(0x5a5650, 0x1f7a44, 0xffffff, '떡집 RICE CAKES', HANGUL, 'cakes'), F(0x2a2a2e, 0xe86a12, 0xffffff, '빵집 BAKERY', HANGUL, 'cakes'), F(0x33302c, 0xe04a8a, 0xffffff, '미용실 HAIR', HANGUL, 'neon'), F(0x2a2826, 0xf6c21c, 0x17171a, '만두 DUMPLINGS', HANGUL, 'food')],
  eat: [F(0x5a1f1c, 0x5a1f1c, 0xf4e4c0, 'TRATTORIA SOLE', SERIF, 'tables', 0x1f6a3a), F(0x20303a, 0x20303a, 0xf0ead8, 'OYSTER HOUSE', SERIF, 'tables', 0x1d3a6a), F(0xd8c49a, 0xb0301c, 0xfff2d6, 'NINTH AVE DINER', BLACK, 'food'), F(0x2a2622, 0xe8b830, 0x241a10, 'THAI KITCHEN', SANS, 'food', 0xc8202a), F(0x3a2a20, 0x3a2a20, 0xe8c27a, 'TAVERN', SERIF, 'neon'), F(0xc84a2a, 0xf4ead0, 0xa3261c, 'TACOS * BURRITOS', BLACK, 'food', 0xe8a020), F(0x1f4a3a, 0x1f4a3a, 0xf6f0dc, 'CAFE ALOUETTE', SCRIPT, 'cakes', 0x7a1f28), F(0x8a7a64, 0x2a2a2c, 0xf4f4f0, 'RAMEN BAR', SANS, 'neon')],
  garment: [F(0x55514a, 0x1d3a8a, 0xffffff, 'TRIMMINGS', BLACK, 'spools'), F(0x6a645a, 0xf4f0e2, 0xa3161c, 'FABRICS', BLACK, 'bolts'), F(0x4a4844, 0x9a1f24, 0xfff2d6, 'BUTTONS & ZIPPERS', BLACK, 'spools'), F(0x5c574e, 0x17171a, 0xf6d21c, 'WHOLESALE ONLY', BLACK, 'bolts'), F(0x6a645a, 0x1f6a4a, 0xffffff, 'LACE * RIBBON', SERIF, 'spools', 0x1f6a4a), F(0x4c4a46, 0xe86a12, 0xffffff, 'SEWING MACHINES', BLACK, 'bolts')],
  show: [F(0x1c1c20, 0xd8262e, 0xffffff, 'SOUVENIRS', BLACK, 'gifts'), F(0xc83020, 0xf4ead0, 0xc83020, 'PIZZA BY THE SLICE', BLACK, 'food'), F(0x20242c, 0xf6c21c, 0x17171a, 'THEATRE TICKETS', BLACK, 'neon'), F(0x2a2a30, 0x5a2a8a, 0xffe9a8, 'MAGIC & MASKS', SERIF, 'gifts'), F(0x26282c, 0x0f8a8a, 0xffffff, 'LUGGAGE', BLACK, 'bags'), F(0x3a2a20, 0x17110f, 0xff5a3a, 'STAGE DOOR GRILL', SERIF, 'neon')],
  shops: [F(0x6a665e, 0x1f7a3a, 0xf6e06a, 'DELI GROCERY', BLACK, 'fruit', 0x1f7a3a), F(0xb8b4aa, 0x14408a, 0xffffff, 'PHARMACY', SANS, 'gifts'), F(0x8a8478, 0xf4f0e2, 0x1d5aa8, 'LAUNDROMAT', BLACK, 'drums'), F(0xc0b8a8, 0xe04a8a, 0xffffff, 'NAILS', SCRIPT, 'neon'), F(0x7a7468, 0xc8202a, 0xffffff, 'HARDWARE', BLACK, 'gifts'), F(0x9a5a3a, 0x9a5a3a, 0xfff0c8, 'BAGELS', SERIF, 'cakes', 0xc83a2a), F(0x4a463e, 0x4a463e, 0xe8c27a, 'WINES & LIQUORS', SERIF, 'bottles'), F(0x5a7a5a, 0x2a4a34, 0xf4f0dc, 'FLORIST', SCRIPT, 'flowers', 0x2a6a44), F(0xa8a296, 0x6a3a1c, 0xf4e4c0, 'SHOE REPAIR', SERIF, 'shoes'), F(0x3a3c40, 0xf4f4f0, 0x17171a, 'OPTICIAN', SANS, 'case'), F(0xb0aa9e, 0x0f6a8a, 0xffffff, 'DRY CLEANERS', SANS, 'gown'), F(0x6a645a, 0x17171a, 0xf4f0e2, 'BOOKS', SERIF, 'books', 0x7a1f28)],
};
SETS.theatre = [F(0x2a1a18, 0xf4ead0, 0xa3161c, 'THE LANTERN SHOW', SERIF, 'neon'), F(0x20202a, 0xf4ead0, 0x14408a, 'MOONLIGHT ON THIRD', SERIF, 'gifts'), F(0x3a2a20, 0xf4ead0, 0x17110f, 'A HOUSE IN MARCH', SERIF, 'neon'), F(0x28201c, 0xf4ead0, 0x9a1a1a, 'THE GLASS PIANO', SERIF, 'gifts')];
// fronts with no shop in them: lobbies of offices and flats, and what a side street has: doors, shutters, loading docks
const PLAIN = ['lobby', 'lobbydark', 'bank', 'marble', 'house', 'houselimestone', 'door', 'shutter', 'dock', 'garage', 'brick', 'school'];
const CELLS = [], AT = {}; // (AT[set]: the cells of it)
for (const [k, l] of Object.entries(SETS)) { AT[k] = l.map((f) => CELLS.push(f) - 1); }
for (const k of PLAIN) AT[k] = [CELLS.push(k) - 1];
const AWN = Math.ceil(CELLS.length / COLS) * CH; // (under them: the awnings' cloth, the signs that stand out from the wall, the boards)
const MORE = AWN + 512; // (and at the foot: iron, wood, sheds, painted walls)
const FLAG_AT = [(CELLS.length % COLS) * CW, Math.floor(CELLS.length / COLS) * CH]; // (in the first place no front takes)
const CLOTH = [0x1d2430, 0x24382e, 0x6a1f28, 0xe8e2d2, 0x1f6a3a, 0x1d3a6a, 0xc8202a, 0xe8a020, 0x7a1f28, 0x1f6a4a, 0x1f7a3a, 0xc83a2a, 0x2a6a44, 0x5a2a3a, 0x3a3a40, 0xb8a98c];
const BLADES = [['갈비', 0xc8202a, 0xffffff], ['노래방', 0x5a2a8a, 0xffe9a8], ['호프', 0xf6c21c, 0x17171a], ['치킨', 0xe86a12, 0xffffff], ['냉면', 0x14408a, 0xffffff], ['찜질방', 0x1f7a44, 0xffffff], ['당구장', 0xf4f0e2, 0x17171a], ['BAR', 0x17110f, 0xff5a3a], ['EAT', 0xc83020, 0xfff2d6], ['HOTEL', 0x14408a, 0xffffff], ['PARK', 0xf6c21c, 0x17171a], ['PIZZA', 0xf4ead0, 0xc83020], ['GOLD', 0x17171a, 0xf6d21c], ['LOANS', 0x9a1f24, 0xffffff], ['DELI', 0x1f7a3a, 0xf6e06a], ['FABRIC', 0x1d3a8a, 0xffffff]];

/** The picture: [colour, light]. k: how large (a phone has it at half the size). */
function draw(k0) {
  const make = () => { const c = document.createElement('canvas'); c.width = NW * k0; c.height = NH * k0; c.getContext('2d').scale(k0, k0); return c; }, cv = make(), ev = make(), g = cv.getContext('2d'), e = ev.getContext('2d');
  g.fillStyle = '#777068'; g.fillRect(0, 0, NW, NH); e.fillStyle = '#000'; e.fillRect(0, 0, NW, NH);
  let seed = 1; const R = () => rnd(seed++);
  const box = (x, y, w, h, c, l = 0) => { g.fillStyle = css(c); g.fillRect(x, y, w, h); if (l) { e.globalAlpha = l; e.fillStyle = css(c); e.fillRect(x, y, w, h); e.globalAlpha = 1; } else if (l === 0) { e.fillStyle = '#000'; e.fillRect(x, y, w, h); } };
  const veil = (x, y, w, h, c, a) => { g.globalAlpha = a; g.fillStyle = css(c); g.fillRect(x, y, w, h); g.globalAlpha = 1; };
  const words = (t, x, y, w, h, c, font, l) => { for (const [k, a] of [[g, 1], [e, l]]) { if (!a) continue; k.globalAlpha = a; k.fillStyle = css(c); k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = `${font === SCRIPT ? '' : 'bold '}${h}px ${font}`; k.fillText(t, x + w / 2, y + h * 0.54, w); k.globalAlpha = 1; } };
  const disc = (x, y, r, c, l = 0) => { for (const [k, a] of [[g, 1], [e, l]]) { if (!a) continue; k.globalAlpha = a; k.fillStyle = css(c); k.beginPath(); k.arc(x, y, r, 0, 7); k.fill(); k.globalAlpha = 1; } };
  const GAY = [0xc8202a, 0xe8a020, 0x1f7a44, 0x2a5ab0, 0xe04a8a, 0xf4f0e2, 0x7a3a9a, 0x17171a, 0xe86a12];
  /** What lies in a window x, y, w, h. */
  const goods = (what, x, y, w, h) => {
    box(x, y, w, h, 0x2b2a2a, 0.5); veil(x, y, w, h * 0.55, 0xffe2b0, 0.32); { const q = e.createLinearGradient(x, y, x, y + h); q.addColorStop(0, 'rgb(150,120,80)'); q.addColorStop(1, 'rgb(30,26,20)'); e.fillStyle = q; e.fillRect(x, y, w, h); }
    const f = y + h, pick = () => GAY[Math.floor(R() * GAY.length)];
    if (what === 'gown') for (let i = 0; i < 3; i++) { const u = x + w * (i + 0.5) / 3, c = [0x8a1f24, 0x17171a, 0xe8e2d2, 0x24486a, 0xb89a5a][Math.floor(R() * 5)]; for (const [k, a] of [[g, 1], [e, 0.4]]) { k.globalAlpha = a; k.fillStyle = css(c); k.beginPath(); k.moveTo(u - 5, f - h * 0.72); k.lineTo(u + 5, f - h * 0.72); k.lineTo(u + 7, f - h * 0.5); k.lineTo(u + 15, f - h * 0.12); k.lineTo(u - 15, f - h * 0.12); k.lineTo(u - 7, f - h * 0.5); k.fill(); k.globalAlpha = 1; } box(u - 1, f - h * 0.12, 2, h * 0.12, 0xb08d4a, null); box(u - 2, f - h * 0.78, 4, h * 0.06, 0xb08d4a, null); }
    else if (what === 'gems') for (let j = 0; j < 4; j++) { box(x + 2, f - h * (0.16 + j * 0.2), w - 4, 3, 0x6a1f2a, 0.3); for (let i = 0; i < w / 7; i++) disc(x + 5 + i * 7, f - h * (0.19 + j * 0.2), 1.6 + R(), R() < 0.5 ? 0xfff6d8 : 0xf6d27a, 1); }
    else if (what === 'food' || what === 'neon') { for (let i = 0; i < 6; i++) box(x + 4 + i * (w - 8) / 6, y + 4 + (i % 2) * 14, (w - 14) / 6, 12, pick(), 0.55); if (what === 'neon') { words(['OPEN', 'BAR', 'HOT', '24 HRS'][Math.floor(R() * 4)], x + w * 0.15, y + h * 0.4, w * 0.7, h * 0.26, [0xff4a32, 0x58d4ff, 0xff5ab0][Math.floor(R() * 3)], SANS, 1); } box(x, f - h * 0.24, w, h * 0.24, 0x5a3a24, 0.25); }
    else if (what === 'tables') for (let i = 0; i < 3; i++) { const u = x + w * (i + 0.5) / 3; box(u - 12, f - h * 0.32, 24, 4, 0xf4f0e6, 0.6); box(u - 1, f - h * 0.3, 2, h * 0.3, 0x3a2a20, null); disc(u, f - h * 0.38, 2.5, 0xffc860, 1); }
    else if (what === 'fruit') for (let j = 0; j < 3; j++) for (let i = 0; i < w / 9; i++) disc(x + 5 + i * 9, f - 6 - j * 12, 5, [0xe8a020, 0xc8202a, 0x6aa030, 0xe8d040][(j * 2 + Math.floor(i / 4)) % 4], 0.3);
    else if (what === 'bottles' || what === 'books' || what === 'spools' || what === 'bolts') for (let j = 0; j < (what === 'bolts' ? 2 : 4); j++) { const n = what === 'bolts' ? 9 : what === 'books' ? 22 : 13, hh = h / (what === 'bolts' ? 2.2 : 4.4); for (let i = 0; i < n; i++) { const c = what === 'bottles' ? [0x1f4a2a, 0x5a1f24, 0xb8883a, 0xd8d0b0][Math.floor(R() * 4)] : pick(), k = hh * (0.62 + R() * 0.24); box(x + 3 + i * (w - 6) / n, y + 3 + (j + 1) * hh - k, (w - 6) / n - 1.5, k, c, 0.35); } box(x, y + 3 + (j + 1) * hh, w, 3, 0x7a5a3a, null); }
    else if (what === 'flowers') for (let i = 0; i < 60; i++) disc(x + R() * w, f - h * (0.08 + R() * 0.55), 2 + R() * 4, R() < 0.45 ? 0x3a7a3a : pick(), 0.3);
    else if (what === 'drums') for (let i = 0; i < 3; i++) { const u = x + w * (i + 0.5) / 3; box(u - 15, f - h * 0.5, 30, h * 0.5, 0xe8e8e4, 0.3); disc(u, f - h * 0.26, 10, 0x3a4a5a, 0.2); disc(u, f - h * 0.26, 7, 0x8aa8c0, 0.3); }
    else if (what === 'art') for (let i = 0; i < 2; i++) { const u = x + 6 + i * w * 0.48; box(u, y + h * 0.18, w * 0.4, h * 0.46, 0xe8e2d2, 0.4); box(u + 3, y + h * 0.18 + 3, w * 0.4 - 6, h * 0.46 - 6, pick(), 0.4); box(u + 8, y + h * 0.3, w * 0.2, h * 0.18, pick(), 0.4); }
    else for (let j = 0; j < 2; j++) { box(x, f - h * (0.12 + j * 0.34), w, 3, 0xc8b890, 0.4); for (let i = 0; i < 6; i++) { const u = x + 4 + i * (w - 8) / 6, k = h * (0.12 + R() * 0.14), c = what === 'cakes' ? [0xe8c8a0, 0x8a4a24, 0xf4e8d8, 0xe08a9a][Math.floor(R() * 4)] : what === 'shoes' ? [0x17171a, 0x6a3a1c, 0x8a1f24][Math.floor(R() * 3)] : what === 'bags' ? [0x8a4a24, 0x17171a, 0xb8883a, 0x24486a, 0x8a1f24][Math.floor(R() * 5)] : pick(); box(u, f - h * (0.12 + j * 0.34) - k, (w - 8) / 6 - 5, k, c, 0.4); } }
    veil(x, y, w * 0.34, h, 0xbcd4e4, 0.1); g.globalAlpha = 0.16; g.fillStyle = '#dfefff'; g.beginPath(); g.moveTo(x + w * 0.5, y); g.lineTo(x + w * 0.72, y); g.lineTo(x + w * 0.4, f); g.lineTo(x + w * 0.18, f); g.fill(); g.globalAlpha = 1;
  };
  const door = (x, y, w, h, c, glass = 0x3a4650) => { box(x, y, w, h, c); box(x + 4, y + 4, w - 8, h - 22, glass, 0.35); box(x + w - 9, y + h * 0.5, 3, 16, 0xd8c890); box(x + 2, y + h - 12, w - 4, 10, 0x8a7a50); };
  CELLS.forEach((f, i) => {
    const X = (i % COLS) * CW, Y = Math.floor(i / COLS) * CH; seed = i * 97 + 11;
    if (typeof f === 'object') {
      box(X, Y, CW, CH, f.frame); veil(X, Y, CW, 5, 0xffffff, 0.25); veil(X, Y + 7, CW, 3, 0, 0.35);
      const cut = i % 3, dx = cut === 0 ? X + CW / 2 - 24 : cut === 1 ? X + CW - 62 : X + 14, wy = Y + 58, wh = CH - 58 - 26;
      box(X + 6, Y + 12, CW - 12, 38, f.band, f.goods === 'neon' || f.goods === 'food' || f.goods === 'gems' ? 0.35 : 0); words(f.words, X + 14, Y + 16, CW - 28, f.font === HANGUL ? 28 : 30, f.ink, f.font, 0.75); veil(X + 6, Y + 49, CW - 12, 4, 0, 0.5);
      const wins = cut === 0 ? [[X + 12, dx - X - 20], [dx + 56, X + CW - dx - 68]] : cut === 1 ? [[X + 12, 86], [X + 104, 82]] : [[X + 72, 82], [X + 160, 84]];
      for (const [x, w] of wins) { box(x - 3, wy - 3, w + 6, wh + 6, 0x1e1e20); goods(f.goods, x, wy, w, wh); }
      box(dx - 3, wy - 3, 54, CH - 58 + 3, 0x1a1a1c); door(dx, wy, 48, CH - 60, [0x3a2a20, 0x24262a, 0x5a1f1c, 0x1f3a2a][i % 4]);
      for (const [x, w] of wins) { box(x - 3, Y + CH - 24, w + 6, 22, f.frame); veil(x - 3, Y + CH - 24, w + 6, 22, 0, 0.24); veil(x, Y + CH - 20, w, 2, 0xffffff, 0.15); }
    } else {
      const glassy = (n, fr, gl, lit) => { box(X, Y, CW, CH, fr); for (let k = 0; k < n; k++) { const x = X + 4 + k * (CW - 4) / n, w = (CW - 4) / n - 5; box(x, Y + 26, w, CH - 34, gl, lit); veil(x, Y + 26, w, 40, 0xffe6bc, 0.3); veil(x, Y + 26, w * 0.35, CH - 34, 0xcfe2ee, 0.14); } };
      if (f === 'lobby') { glassy(4, 0x8a9096, 0x4a565c, 0.3); box(X + 4, Y + 8, CW - 8, 12, 0xb4bbc0); for (let k = 0; k < 3; k++) box(X + 24 + k * 80, Y + 128, 40, 24, 0x7a5a3a, 0.4); door(X + 68, Y + 66, 56, CH - 72, 0xb4bbc0, 0x5a6a72); door(X + 130, Y + 66, 56, CH - 72, 0xb4bbc0, 0x5a6a72); }
      else if (f === 'lobbydark') { glassy(3, 0x2a2622, 0x2c3a40, 0.35); box(X, Y, CW, 20, 0x3a3128); door(X + 92, Y + 60, 34, CH - 66, 0xb08d4a); door(X + 130, Y + 60, 34, CH - 66, 0xb08d4a); }
      else if (f === 'bank') { box(X, Y, CW, CH, 0xb8b0a0); box(X + 8, Y + 10, CW - 16, 30, 0x1f3a5a); words('SAVINGS BANK', X + 14, Y + 12, CW - 28, 26, 0xf4f0e2, SERIF, 0.5); for (let k = 0; k < 3; k++) { box(X + 14 + k * 80, Y + 52, 66, CH - 72, 0x2c3a40, 0.35); box(X + 14 + k * 80, Y + 52, 66, 14, 0x5a6a72, 0.3); } door(X + 100, Y + 58, 54, CH - 62, 0xb08d4a); }
      else if (f === 'marble') { box(X, Y, CW, CH, 0xd8d0c0); for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) veil(X + k * 64 + 2, Y + j * 48 + 2, 60, 44, R() < 0.5 ? 0xffffff : 0xb8aa90, 0.1 + R() * 0.14); box(X + 78, Y + 40, 100, CH - 44, 0x3a3128); door(X + 84, Y + 46, 42, CH - 50, 0xb08d4a); door(X + 130, Y + 46, 42, CH - 50, 0xb08d4a); box(X + 40, Y + 60, 14, 26, 0xffe2b0, 0.9); box(X + 202, Y + 60, 14, 26, 0xffe2b0, 0.9); }
      else if (f === 'house' || f === 'houselimestone') { const c = f === 'house' ? 0x7a4a3a : 0xb8ae98; box(X, Y, CW, CH, c); for (let j = 0; j < 12; j++) veil(X, Y + j * 16, CW, 2, 0, 0.14); for (const x of [X + 22, X + 176]) { box(x - 4, Y + 40, 66, 96, f === 'house' ? 0xc4b8a2 : 0xd8d0c0); box(x + 2, Y + 46, 54, 84, 0x2c3a44, 0.18); box(x + 27, Y + 46, 4, 84, 0xe8e2d2); box(x + 2, Y + 86, 54, 4, 0xe8e2d2); box(x - 8, Y + 148, 74, 20, 0x3a7a3a); for (let k = 0; k < 12; k++) disc(x - 4 + R() * 66, Y + 148 + R() * 8, 4, R() < 0.5 ? 0xc8202a : 0x4a8a3a); } box(X + 100, Y + 24, 60, CH - 24, 0xd8d0c0); box(X + 107, Y + 34, 46, CH - 34, [0x1f3a2a, 0x24201c][f === 'house' ? 0 : 1]); box(X + 113, Y + 42, 34, 30, 0x5a6a72, 0.5); box(X + 142, Y + 110, 4, 8, 0xd8b85a); }
      else if (f === 'door') { box(X, Y, CW, CH, 0x6a645c); for (let j = 0; j < 12; j++) for (let k = 0; k < 8; k++) veil(X + k * 32 + (j % 2) * 16, Y + j * 16, 30, 14, R() < 0.5 ? 0 : 0xffffff, R() * 0.1); box(X + 30, Y + 60, 54, CH - 62, 0x3a4a3a); box(X + 34, Y + 66, 46, 40, 0x2a3a2a); box(X + 140, Y + 50, 80, 70, 0x24282c); for (let k = 0; k < 7; k++) box(X + 144 + k * 11, Y + 50, 3, 70, 0x8a8a86); box(X + 50, Y + 44, 14, 10, 0xffe2a0, 0.9); box(X + 104, Y + 100, 18, 26, 0xb8b0a0); }
      else if (f === 'shutter') { box(X, Y, CW, CH, 0x55524c); box(X + 10, Y + 24, CW - 20, CH - 26, 0x8a8c8e); for (let j = 0; j < 20; j++) { veil(X + 10, Y + 24 + j * 8, CW - 20, 3, 0, 0.28); veil(X + 10, Y + 28 + j * 8, CW - 20, 2, 0xffffff, 0.16); } for (let k = 0; k < 5; k++) { g.strokeStyle = css(GAY[Math.floor(R() * 9)]); g.lineWidth = 6; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(X + 40 + k * 34, Y + 140); g.bezierCurveTo(X + 30 + k * 34, Y + 70, X + 90 + k * 30, Y + 80, X + 60 + k * 36, Y + 130 - R() * 30); g.stroke(); g.globalAlpha = 1; } box(X + 10, Y + 8, CW - 20, 16, 0x3a3a38); }
      else if (f === 'dock') { box(X, Y, CW, CH, 0x7a756c); box(X + 16, Y + 30, 100, CH - 60, 0x2a2826); box(X + 128, Y + 30, 100, CH - 60, 0x9a9890); for (let j = 0; j < 16; j++) veil(X + 128, Y + 30 + j * 8, 100, 2, 0, 0.3); box(X + 10, Y + CH - 32, CW - 20, 14, 0xd8b020); for (let k = 0; k < 14; k++) box(X + 14 + k * 17, Y + CH - 32, 8, 14, 0x1a1a1a); box(X + 50, Y + CH - 80, 36, 50, 0xb08a5a); box(X + 64, Y + CH - 62, 40, 32, 0x9a7448); box(X + 60, Y + 12, 130, 14, 0xf4f0e2); words('DELIVERIES 7-4', X + 62, Y + 11, 126, 15, 0x9a1a1a, SANS, 0); }
      else if (f === 'garage') { box(X, Y, CW, CH, 0x6a665e); box(X + 20, Y + 44, CW - 40, CH - 44, 0x16161a); veil(X + 20, Y + 44, CW - 40, 40, 0xffd890, 0.25); box(X + 10, Y + 8, CW - 20, 32, 0xf6c21c, 0.4); words('PARKING  ENTER', X + 16, Y + 10, CW - 32, 28, 0x17171a, BLACK, 0); for (let k = 0; k < 6; k++) box(X + 60, Y + 100 + k * 14, 4, 8, 0xf6c21c); box(X + 30, Y + 150, 90, 5, 0xf4f0e2); box(X + 60, Y + 150, 20, 5, 0xc8202a); }
      else if (f === 'school') { box(X, Y, CW, CH, 0xa89a80); box(X, Y + CH - 40, CW, 40, 0x7a7060); for (let k = 0; k < 4; k++) { box(X + 14 + k * 61, Y + 24, 46, 84, 0xd0c6b0); box(X + 18 + k * 61, Y + 28, 38, 76, 0x2c3a44, 0.15); box(X + 35 + k * 61, Y + 28, 4, 76, 0x8a9088); box(X + 18 + k * 61, Y + 64, 38, 4, 0x8a9088); } }
      else { box(X, Y, CW, CH, 0x8a5a48); for (let j = 0; j < 16; j++) for (let k = 0; k < 11; k++) veil(X + k * 24 + (j % 2) * 12, Y + j * 12, 22, 10, R() < 0.5 ? 0 : 0xffc8a0, R() * 0.14); for (const x of [X + 30, X + 150]) { box(x, Y + 40, 70, 80, 0xb8aa94); box(x + 5, Y + 45, 60, 70, 0x26323a, 0.15); box(x + 33, Y + 45, 4, 70, 0x5a5650); } box(X, Y + CH - 22, CW, 22, 0x6a645c); }
      veil(X, Y + CH - 14, CW, 14, 0, 0.18);
    }
  });
  // the awnings' cloth: plain and in stripes
  CLOTH.forEach((c, i) => { const X = i * 128, Y = AWN; box(X, Y, 128, 64, c); for (let k = 0; k < 4; k++) veil(X + k * 32, Y, 16, 64, i % 2 ? 0xffffff : 0, i % 2 ? 0.55 : 0.08); veil(X, Y + 50, 128, 14, 0, 0.22); });
  // signs that stand out from the walls: read downward, a letter under a letter
  BLADES.forEach(([t, c, ink], i) => { const X = i * 128, Y = AWN + 64; box(X, Y, 128, 384, c, 0.5); box(X + 6, Y + 6, 116, 372, c, 0.5); g.strokeStyle = css(ink); g.lineWidth = 4; g.strokeRect(X + 9, Y + 9, 110, 366); const n = t.length, h = Math.min(110, 350 / n); [...t].forEach((ch, k) => words(ch, X + 14, Y + 20 + (350 - h * n) / 2 + k * h, 100, h * 0.86, ink, i < 7 ? HANGUL : BLACK, 1)); });
  // ..and boards over the first floor, stacked: Korean and English
  const BOARDS = [['설렁탕 SOUP HOUSE', 0xf4f0e2, 0xc8202a], ['2F 노래방 KARAOKE', 0x17171a, 0x58d4ff], ['한의원 CLINIC', 0x1f7a44, 0xffffff], ['3F 당구장 BILLIARDS', 0x14408a, 0xffffff], ['여행사 TRAVEL', 0xf6c21c, 0x17171a], ['미용실 HAIR 2F', 0xe04a8a, 0xffffff], ['치킨 & BEER', 0xe86a12, 0xffffff], ['학원 TUTORING', 0xf4f0e2, 0x14408a]];
  BOARDS.forEach(([t, c, ink], i) => { const X = (i % 8) * 256, Y = AWN + 64 + 384; box(X, Y, 256, 64, c, 0.45); words(t, X + 8, Y + 8, 240, 44, ink, HANGUL, 0.9); });
  // iron on nothing (the holes are cut out): 0 a fire escape's landing with its flight of steps, 1 railings over a chain-link fence, 2 a lattice of steel
  { const X = 0, Y = MORE, line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(X + x, Y + y) : g.moveTo(X + x, Y + y))); g.stroke(); };
    g.clearRect(X, Y, 768, 192); const IR = '#2b2a2a';
    for (let i = 0; i <= 16; i++) line(IR, 6, [4 + i * 15.5, 116], [4 + i * 15.5, 186]); line(IR, 11, [0, 116], [256, 116]); line(IR, 13, [0, 184], [256, 184]); line(IR, 9, [40, 184], [196, 4]); line(IR, 9, [62, 188], [218, 8]); for (let i = 0; i < 11; i++) line(IR, 6, [44 + i * 14.4, 180 - i * 16.6], [64 + i * 14.4, 184 - i * 16.6]);
    for (let i = 0; i <= 14; i++) line('#1e2320', 8, [260 + i * 18, 6], [260 + i * 18, 92]); line('#1e2320', 9, [256, 14], [512, 14]); line('#1e2320', 9, [256, 82], [512, 82]);
    for (let i = -6; i < 18; i++) { line('#8d9290', 3.4, [256 + Math.max(0, i * 16), 100 + Math.max(0, -i * 16)], [256 + Math.min(256, i * 16 + 88), 100 + Math.min(88, 256 - i * 16)]); line('#8d9290', 3.4, [256 + Math.max(0, i * 16), 188 - Math.max(0, -i * 16)], [256 + Math.min(256, i * 16 + 88), 188 - Math.min(88, 256 - i * 16)]); } line('#8d9290', 9, [256, 104], [512, 104]); for (let i = 0; i < 5; i++) line('#8d9290', 8, [258 + i * 63, 100], [258 + i * 63, 190]);
    line('#fff', 14, [512, 7], [768, 7]); line('#fff', 14, [512, 185], [768, 185]); for (let i = 0; i < 2; i++) { line('#fff', 13, [512 + i * 128, 8], [640 + i * 128, 184]); line('#fff', 13, [512 + i * 128, 184], [640 + i * 128, 8]); line('#fff', 13, [518 + i * 128, 8], [518 + i * 128, 184]); }
  }
  // 3 a sidewalk shed's hoarding, and its planks; 4 a tank's staves, and its shingles; 5, 6 a billboard on a roof; 7, 8 what is painted on a side wall, long ago; 9 plain colours
  { const Y = MORE; let X = 768; box(X, Y, 256, 96, 0x2a5a3c); for (let i = 0; i < 4; i++) veil(X + i * 64, Y, 3, 96, 0, 0.35); for (let i = 0; i < 3; i++) { box(X + 14 + i * 84, Y + 18, 60, 60, [0xf4f0e2, 0xe8b830, 0xd8d4c8][i]); words(['POST', 'SHED', 'SAFE'][i], X + 16 + i * 84, Y + 22, 56, 22, 0x17171a, BLACK, 0); words(['NO BILLS', 'WE ARE OPEN', 'TY FIRST'][i], X + 16 + i * 84, Y + 48, 56, 15, 0x9a1f24, BLACK, 0); } box(X, Y + 96, 256, 96, 0x8a7a60); for (let i = 0; i < 8; i++) { veil(X, Y + 96 + i * 12, 256, 2, 0, 0.4); veil(X + R() * 200, Y + 98 + i * 12, 50, 9, R() < 0.5 ? 0 : 0xffffff, 0.12); }
    X = 1024; box(X, Y, 256, 96, 0x6a5038); for (let i = 0; i < 26; i++) { veil(X + i * 10, Y, 9, 96, R() < 0.5 ? 0 : 0xffd8a8, R() * 0.2); veil(X + i * 10, Y, 1.6, 96, 0, 0.5); } for (const y of [14, 38, 62, 84]) box(X, Y + y, 256, 4, 0x2a2826); box(X, Y + 96, 256, 96, 0x4a4038); for (let j = 0; j < 6; j++) for (let i = 0; i < 16; i++) veil(X + i * 16 + (j % 2) * 8, Y + 96 + j * 16, 15, 15, R() < 0.5 ? 0 : 0xffffff, R() * 0.16);
    [['STAY UP LATE', 'WCTY 101.9', 0x14203a, 0xf6d21c, 0xe8202a], ['MIDTOWN MOVING', 'WE LIFT ANYTHING', 0xf4f0e2, 0xc8202a, 0x14408a]].forEach(([a, b2, bg, c1, c2], i) => { X = 1280 + i * 256; box(X, Y, 256, 192, bg, 0.12); box(X, Y + 128, 256, 64, c2, 0.12); disc(X + 208, Y + 60, 34, c1, 0.12); words(a, X + 8, Y + 28, 170, 58, i ? 0xc8202a : 0xffffff, BLACK, 0.2); words(b2, X + 12, Y + 138, 232, 40, 0xffffff, BLACK, 0.2); });
    [['HOLLIS & SON', 'FURS * CLOAKS', 'EST. 1911'], ['UNION SQUARE', 'TOBACCO', '5 CENTS']].forEach((t, i) => { X = 1792 + i * 256; box(X, Y, 256, 192, 0x8a5844); for (let j = 0; j < 24; j++) for (let k = 0; k < 16; k++) veil(X + k * 16 + (j % 2) * 8, Y + j * 8, 15, 7, R() < 0.5 ? 0 : 0xffc8a0, R() * 0.2); veil(X + 8, Y + 8, 240, 176, i ? 0x24406a : 0xe8dcc0, 0.6); t.forEach((w, k) => { g.globalAlpha = 0.72; g.fillStyle = i ? '#f0e4c0' : '#2a3a5a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${[34, 50, 26][k]}px ${SERIF}`; g.fillText(w, X + 128, Y + [42, 96, 150][k], 226); g.globalAlpha = 1; }); for (let k = 0; k < 90; k++) veil(X + R() * 250, Y + R() * 188, 6 + R() * 18, 3 + R() * 5, 0x8a5844, 0.5); });
    X = 2304; [0x2b2a2a, 0x8d9290, 0xc8ccd0, 0xb0301c, 0xf2f0ea, 0x4a5a48, 0x6a645c, 0xe86a12].forEach((c, i) => box(X + (i % 4) * 64, Y + Math.floor(i / 4) * 96, 64, 96, c));
  }
  // the flag as it hangs from a staff that leans out from the wall: its stripes run down, the stars at the staff's far end
  { const [X, Y] = FLAG_AT; for (let i = 0; i < 13; i++) box(X + i * 6, Y, 6, 144, i % 2 ? 0xf2efe6 : 0xa8202c, 0.06); box(X + 36, Y, 42, 58, 0x24305e, 0.05); for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) disc(X + 39.5 + j * 7, Y + 5 + i * 6, 1.7, 0xf2efe6); for (let i = 0; i < 6; i++) veil(X + 8 + i * 12, Y, 5, 144, i % 2 ? 0 : 0xffffff, 0.12); }
  const tex = [cv, ev].map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  return tex;
}
let _mat = null;
/** The one material of all the fronts. */
export function shopMaterial(lite = false) {
  if (_mat) return _mat;
  const [map, light] = draw(lite ? 0.5 : 1);
  _mat = new THREE.MeshStandardMaterial({ map, emissiveMap: light, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.62, metalness: 0, alphaTest: 0.42 }); _mat.name = 'NYC shop fronts'; _mat.userData.shared = true;
  return _mat;
}
const E = 1.2, uvOf = (x, y, w, h) => [(x + E) / NW, 1 - (y + h - E) / NH, (x + w - E) / NW, 1 - (y + E) / NH];
/** What is at the foot of the picture. */
export const MISC = { escape: uvOf(0, MORE, 256, 192), rail: uvOf(256, MORE + 3, 256, 92), link: uvOf(256, MORE + 99, 256, 92), lattice: uvOf(512, MORE, 256, 192), shed: uvOf(768, MORE, 256, 96), planks: uvOf(768, MORE + 96, 256, 96), staves: uvOf(1024, MORE, 256, 96), shingles: uvOf(1024, MORE + 96, 256, 96), bill: [uvOf(1280, MORE, 256, 192), uvOf(1536, MORE, 256, 192)], painted: [uvOf(1792, MORE, 256, 192), uvOf(2048, MORE, 256, 192)],
  plain: (i) => uvOf(2304 + (i % 4) * 64 + 20, MORE + Math.floor(i / 4) * 96 + 20, 20, 20) }; // (plain: 0 iron, 1 grey, 2 aluminium, 3 red, 4 white, 5 green, 6 stone, 7 orange)
export const FLAG = uvOf(FLAG_AT[0], FLAG_AT[1], 78, 144);
export const frontUV = (i) => uvOf((i % COLS) * CW, Math.floor(i / COLS) * CH, CW, CH), clothUV = (c) => { const i = Math.max(0, CLOTH.indexOf(c)); return uvOf(i * 128, AWN, 128, 64); };
export const bladeUV = (i) => uvOf(i * 128, AWN + 64, 128, 384), boardUV = (i) => uvOf(i * 256, AWN + 448, 256, 64), AT_CELLS = AT, frontOf = (i) => CELLS[i];

// ---- which front stands where ----
const W = 1.8, H = 1.2, OUT = 0.07, NOT = /church|chapel|synagogue|temple|cathedral|museum|library|station|armory|terminal|consulate|mission|monastery|friary|shrine|congregation|memorial|villard|carnegie hall$/i;
/** The set for a wall: street's name, how far up town as a street's number, how far across, the house's height, a throw of the dice. */
function setFor(name, up, a, h, r, small) {
  const n = +(name.match(/^(?:East|West) (\d+)/)?.[1] || 0), office = h > 24, low = h < 5.5, mix = (...l) => l[Math.floor(r * l.length)];
  if (!n) {
    if (name === '5th Avenue') return up > 59.6 ? mix('houselimestone', 'marble') : up > 41 ? 'fifth' : mix('shops', 'garment', 'fifth', 'shops');
    if (name === 'Madison Avenue') return up > 41 ? (office && r < 0.35 ? 'marble' : 'madison') : mix('shops', 'lobbydark', 'eat', 'madison');
    if (/^Park Avenue/.test(name)) return up > 59 ? mix('marble', 'houselimestone') : mix('lobby', 'bank', 'lobbydark', 'lobby', 'marble');
    if (name === '6th Avenue') return up > 41 && office ? mix('lobby', 'marble', 'bank', 'shops') : up < 34 ? mix('garment', 'shops', 'eat') : mix('shops', 'eat', 'garment');
    if (name === '7th Avenue' || name === 'Broadway') return up > 59 ? mix('shops', 'eat', 'shops', 'bank') : up > 41.5 ? 'show' : up > 34 ? mix('garment', 'garment', 'shops') : mix('shops', 'eat', 'garment');
    if (name === '8th Avenue') return up > 41 ? mix('show', 'eat', 'shops') : up > 34 ? mix('garment', 'shops', 'eat') : mix('shops', 'eat');
    if (name === '9th Avenue') return mix('eat', 'eat', 'shops');
    if (name === 'Lexington Avenue') return office ? mix('lobbydark', 'shops', 'bank') : mix('shops', 'eat', 'madison');
    if (/^(2nd|3rd|1st) Avenue$|Columbus|Amsterdam/.test(name)) return office && r < 0.4 ? mix('lobby', 'bank') : mix('shops', 'eat', 'shops');
    if (/^1[012]th Avenue/.test(name)) return low ? mix('garage', 'shutter', 'dock', 'shops') : mix('lobby', 'shops', 'brick', 'shutter');
    if (/Central Park|West End|Riverside|Sutton|York|Beekman|Tudor|Freedom/.test(name)) return mix('marble', 'houselimestone', 'brick', 'marble');
    return mix('brick', 'shutter', 'lobby', 'door');
  }
  const west = name[0] === 'W';
  if (west && n === 47 && a > 62) return 'diamond';
  if (west && (n === 32 || (n === 31 || n === 33) && r < 0.5) && a > 40) return 'ktown';
  if (west && n === 46 && a < 0 && a > -113) return mix('eat', 'eat', 'door');
  if (west && n >= 42 && n <= 53 && a > -56 && a < 62) return n === 42 ? 'show' : office ? mix('lobby', 'show', 'dock', 'marble') : mix('show', 'eat', 'door', 'eat', 'shutter');
  if (west && n >= 35 && n <= 41 && a > -170 && a < 62) return mix('garment', 'dock', 'shutter', 'garment', 'lobbydark', 'door');
  if (west && n < 35 && a < -110 || n <= 41 && a < -170 || west && n < 60 && a < -168) return mix('garage', 'dock', 'shutter', 'brick', 'door');
  if (n === 57 || n === 34 || n === 42 || n === 59 || n === 72) return office ? mix('lobby', 'bank', 'shops', 'fifth') : mix('shops', 'madison', 'eat');
  if (low && (n > 59 || a > 205 || a < -56)) return mix('house', 'houselimestone', 'house', 'brick');
  if (n > 59) return small ? mix('house', 'houselimestone', 'brick') : mix('marble', 'brick', 'marble', 'houselimestone');
  if (office) return mix('lobby', 'dock', 'marble', 'lobbydark', 'garage');
  return mix('eat', 'door', 'shutter', 'brick', 'shops', 'lobbydark', 'dock');
}
const DARK = MISC.plain(0);

const STONE = new Map(NYC_HEROES.filter((h) => h.stone).map((h) => [h.id, [0, 2, 4].map((i) => parseInt(h.stone.slice(i, i + 2), 16))]));

/** The fronts on the foot of every one-off house, and what else hangs on it or stands on its roof. */
const KEPT = new Set([]); // houses built in code that have a bare foot where the survey has a wall

export function buildShops(c) {
  const S = c.L.streets; if (!S?.fronts) return;
  const { lite } = c, on = new Hung(c, shopMaterial(lite), { name: 'shop fronts', tile: lite ? 0 : 420 }), by = new Map(); let n = 0;
  for (const b of c.buildings) if (b.landmarkId && !b.destroyed) by.set(b.landmarkId, b);
  // (where another module has given a house its own door or canopy, that stays)
  const own = new Map(); for (const [b, x, y, z] of c.dressed || []) if (y < 1.5) { if (own.has(b)) own.get(b).push([x, z]); else own.set(b, [[x, z]]); }
  const dress = (b, id, walls, on) => {
    const h = b?.h || 0;
    if (!b || h < 1.7 || NOT.test(b.landmarkName || '')) return;
    const seed = [...id].reduce((s, q) => (s * 31 + q.charCodeAt(0)) >>> 0, 7), theatre = /theat(er|re)$|playhouse/i.test(b.landmarkName || ''), top = Math.min(H, h * 0.62);
    walls.forEach(([x0, z0, x1, z1, st], wi) => {
      const l = Math.hypot(x1 - x0, z1 - z0); if (l < 1.1) return;
      const dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = -dz, nz = dx, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, a = mx * 0.875 + mz * 0.483, up = 34 + (mx * 0.483 - mz * 0.875 + 269) / 16.15, name = typeof st === 'string' ? st : S.streets[st] || '', avenue = !/^(East|West) \d/.test(name);
      const set = theatre && l > 3 ? 'theatre' : setFor(name, up, a, h, rnd(seed + wi * 7), l < 4), cells = AT[set], m = Math.max(1, Math.round(l / W)), w = l / m, P = (u, y, o) => [x0 + dx * u + nx * o, y, z0 + dz * u + nz * o], plain = PLAIN.includes(set);
      for (let i = 0; i < m; i++) {
        const u = i * w, r = rnd(seed + wi * 131 + i * 17), r2 = rnd(seed + wi * 57 + i * 29), run = Math.floor(i / (set === 'fifth' || set === 'madison' ? 3 : 1)), at = plain ? (set === 'house' && r < 0.3 ? AT.houselimestone[0] : (set === 'lobby' || set === 'marble' || set === 'brick') && m > 3 && i % 3 !== 1 ? AT[set === 'lobby' ? 'lobby' : 'brick'][0] : cells[0]) : cells[Math.floor(rnd(seed + wi * 131 + run * 23) * cells.length)], f = frontOf(at), [px, , pz] = P(u + w / 2, 0, 0);
        if (own.get(b)?.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 1)) continue;
        on.face(b, P(u, 0, OUT), P(u + w, 0, OUT), P(u + w, top, OUT), P(u, top, OUT), frontUV(at));
        if (!lite) {
          on.face(b, P(u, top, OUT), P(u + w, top, OUT), P(u + w, top + 0.02, -0.05), P(u, top + 0.02, -0.05), DARK);
          if (i === 0) on.face(b, P(0, 0, -0.05), P(0, 0, OUT), P(0, top, OUT), P(0, top, -0.05), DARK);
          if (i === m - 1) on.face(b, P(l, 0, OUT), P(l, 0, -0.05), P(l, top, -0.05), P(l, top, OUT), DARK);
          // an awning over the window; at the great doors of flats a canopy out to the kerb
          const cloth = f.awn && r2 < 0.75 ? f.awn : 0;
          if (cloth) {
            const y1 = top * 0.94, y0 = top * 0.72, o = 0.34, q = clothUV(cloth), a0 = u + 0.05, a1 = u + w - 0.05, side = [q[0], q[1], q[0] + 0.004, q[3]];
            on.face(b, P(a0, y0, o), P(a1, y0, o), P(a1, y1, OUT), P(a0, y1, OUT), q); on.face(b, P(a0, y0 - 0.09, o), P(a1, y0 - 0.09, o), P(a1, y0, o), P(a0, y0, o), [q[0], q[1], q[2], q[1] + (q[3] - q[1]) * 0.22]); on.face(b, P(a0, y0 - 0.01, OUT), P(a1, y0 - 0.01, OUT), P(a1, y0, o - 0.01), P(a0, y0, o - 0.01), DARK);
            on.face(b, P(a0, y0, OUT), P(a0, y0, o), P(a0, y1, OUT), P(a0, y1, OUT), side); on.face(b, P(a1, y0, o), P(a1, y0, OUT), P(a1, y1, OUT), P(a1, y1, OUT), side);
          }
        }
        on.piece(b, px, top / 2, pz);
        if (!lite && (set === 'marble' || set === 'brick' && a > 118 && up > 59) && i === m >> 1 && h > 7) {
          const q = clothUV([0x24382e, 0x1d2430, 0x6a1f28][seed % 3]), o = 0.86, y = 0.98, a0 = u + w / 2 - 0.2, a1 = u + w / 2 + 0.2, um = u + w / 2, edge = [q[0], q[1], q[2], q[1] + 0.006], leg = DARK;
          on.face(b, P(a0, y, OUT), P(a0, y, o), P(um, y + 0.13, o), P(um, y + 0.13, OUT), q); on.face(b, P(a1, y, o), P(a1, y, OUT), P(um, y + 0.13, OUT), P(um, y + 0.13, o), q); on.face(b, P(a0, y - 0.08, o), P(a1, y - 0.08, o), P(a1, y, o), P(a0, y, o), edge); on.face(b, P(a0, y, o), P(a1, y, o), P(um, y + 0.13, o), P(um, y + 0.13, o), edge);
          on.face(b, P(a0, y - 0.08, OUT), P(a0, y - 0.08, o), P(a0, y, o), P(a0, y, OUT), edge); on.face(b, P(a1, y - 0.08, o), P(a1, y - 0.08, OUT), P(a1, y, OUT), P(a1, y, o), edge);
          for (const s of [a0, a1]) for (const [e0, e1, o0, o1] of [[s - 0.012, s + 0.012, o, o], [s, s, o - 0.024, o]]) { on.face(b, P(e0, 0, o0), P(e1, 0, o1), P(e1, y, o1), P(e0, y, o0), leg); on.face(b, P(e1, 0, o1), P(e0, 0, o0), P(e0, y, o0), P(e1, y, o1), leg); }
          on.piece(b, px, 0.9, pz);
        }
        if (set === 'theatre' && i === m >> 1) { // (the marquee: lit on three sides, and underneath)
          const f0 = frontUV(at), v1 = f0[3] - 12 / NH, v0 = v1 - 38 / NH, o = 0.85, y0 = top + 0.02, y1 = top + 0.44, a0 = Math.max(0.1, u + w / 2 - 1.5), a1 = Math.min(l - 0.1, u + w / 2 + 1.5), band = [f0[0] + 8 / NW, v0, f0[2] - 8 / NW, v1];
          on.face(b, P(a0, y0, o), P(a1, y0, o), P(a1, y1, o), P(a0, y1, o), band); on.face(b, P(a0, y0, OUT), P(a0, y0, o), P(a0, y1, o), P(a0, y1, OUT), band); on.face(b, P(a1, y0, o), P(a1, y0, OUT), P(a1, y1, OUT), P(a1, y1, o), band);
          on.face(b, P(a0, y1, o), P(a1, y1, o), P(a1, y1, OUT), P(a0, y1, OUT), DARK); on.face(b, P(a0, y0, OUT), P(a1, y0, OUT), P(a1, y0, o), P(a0, y0, o), clothUV(0xe8e2d2));
          on.piece(b, px, y0, pz);
        }
        // flags out from the great shops of Fifth Avenue
        if (!lite && name === '5th Avenue' && up > 44 && up < 60.5 && h > 5 && (i + seed) % 2 === 0) {
          const us = u + w / 2, y = top + 0.5, o0 = OUT + 0.22, o1 = OUT + 0.76, at = (o) => y + (o - OUT) * 0.6, q = ((i + seed) >> 1) % 3 ? FLAG : clothUV([0x6a1f28, 0x1f6a3a, 0x1d2430][seed % 3]), d = 0.92;
          on.face(b, P(us, at(o0) - d, o0), P(us, at(o1) - d, o1), P(us, at(o1), o1), P(us, at(o0), o0), q); on.face(b, P(us, at(o1) - d, o1), P(us, at(o0) - d, o0), P(us, at(o0), o0), P(us, at(o1), o1), [q[2], q[1], q[0], q[3]]);
          for (const [a, t] of [[0.014, 0], [-0.014, 0], [0, 0.028]]) on.face(b, P(us + a, at(OUT), 0), P(us - a, at(OUT + 0.8) + t * 0, OUT + 0.8), P(us - a, at(OUT + 0.8) + 0.028, OUT + 0.8), P(us + a, at(OUT) + 0.028, 0), MISC.plain(2)); on.piece(b, px, y, pz);
        }
        // signs that stand out over the pavement, one above the other in Koreatown
        const kt = set === 'ktown', want = kt ? 0.8 : set === 'show' || set === 'diamond' ? 0.3 : set === 'eat' || set === 'garment' ? 0.14 : 0;
        if (r < want && h > 3.4 && !(lite && (!kt || i % 2))) {
          const floors = kt ? Math.min(4, Math.floor((h - 1.4) / 1.25)) : 1;
          for (let q = 0; q < floors; q++) {
            const y0 = top + 0.12 + q * 1.24, hh = 1.1, ww = 0.38, us = u + w * (0.1 + 0.02 * q), p = bladeUV(kt ? (seed + i * 3 + q * 5) % 7 : [7, 8, 9, 11, 12, 13, 14, 15][(seed + i) % 8]);
            on.face(b, P(us, y0, 0.1), P(us, y0, 0.1 + ww), P(us, y0 + hh, 0.1 + ww), P(us, y0 + hh, 0.1), p); on.face(b, P(us + 0.06, y0, 0.1 + ww), P(us + 0.06, y0, 0.1), P(us + 0.06, y0 + hh, 0.1), P(us + 0.06, y0 + hh, 0.1 + ww), p); on.face(b, P(us, y0, 0.1 + ww), P(us + 0.06, y0, 0.1 + ww), P(us + 0.06, y0 + hh, 0.1 + ww), P(us, y0 + hh, 0.1 + ww), DARK);
            on.piece(b, P(us, 0, 0)[0], y0 + hh / 2, P(us, 0, 0)[2]);
            if (kt && r2 < 0.75) { on.face(b, P(u + w * 0.3, y0 + 0.1, 0.05), P(u + w * 0.98, y0 + 0.1, 0.05), P(u + w * 0.98, y0 + 0.46, 0.05), P(u + w * 0.3, y0 + 0.46, 0.05), boardUV((seed + i * 5 + q * 3) % 8)); on.piece(b, px, y0 + 0.3, pz); }
          }
        }
        n++;
      }
      if (lite) return;
      const old = h > 3 && h < 7.6 && !b.landmarkName?.match(/^The /), dice = rnd(seed + wi * 311);
      // a fire escape, on the old walk-ups of the west side, the Thirties and the numbered avenues
      if (old && l > 2 && l < 11 && dice < (a < -56 ? 0.75 : up < 42 || a > 205 ? 0.5 : 0.25)) {
        const F = 0.72, w0 = 1.05, u0 = (l - w0) * (l < 4 ? 0.5 : 0.25 + 0.5 * rnd(seed + wi * 5)), O = 0.24, iron = DARK;
        for (let y = H + 0.12, q = 0; y + F < h - 0.1; y += F, q++) {
          const flip = q % 2, U = MISC.escape, m2 = flip ? [U[2], U[1], U[0], U[3]] : U; on.face(b, P(u0, y, O), P(u0 + w0, y, O), P(u0 + w0, y + F, O), P(u0, y + F, O), m2);
          on.face(b, P(u0, y, 0.02), P(u0 + w0, y, 0.02), P(u0 + w0, y, O), P(u0, y, O), iron); on.face(b, P(u0, y + 0.012, O), P(u0 + w0, y + 0.012, O), P(u0 + w0, y + 0.012, 0.02), P(u0, y + 0.012, 0.02), iron);
          const R2 = [U[0], U[1], U[0] + 0.012, U[1] + (U[3] - U[1]) * 0.42]; on.face(b, P(u0, y, 0.02), P(u0, y, O), P(u0, y + F * 0.4, O), P(u0, y + F * 0.4, 0.02), R2); on.face(b, P(u0 + w0, y, O), P(u0 + w0, y, 0.02), P(u0 + w0, y + F * 0.4, 0.02), P(u0 + w0, y + F * 0.4, O), R2);
          on.piece(b, P(u0 + w0 / 2, 0, 0)[0], y + 0.2, P(u0 + w0 / 2, 0, 0)[2]);
        }
      } else if (l > 4 && h > 5 && dice > 0.935 && id !== 'moma' && !/Central Park|Park Avenue$/.test(name)) { // a sidewalk shed: the city has nine thousand of them
        const o = avenue ? 0.74 : 0.42, y0 = 0.98, y1 = 1.3, U = MISC.shed, bays = Math.round(l / 2.2);
        for (let i = 0; i < bays; i++) {
          const a0 = l * i / bays, a1 = l * (i + 1) / bays, q = MISC.planks, pole = MISC.plain(1);
          on.face(b, P(a0, y0, o), P(a1, y0, o), P(a1, y1, o), P(a0, y1, o), U); on.face(b, P(a1, y0, o - 0.03), P(a0, y0, o - 0.03), P(a0, y1, o - 0.03), P(a1, y1, o - 0.03), U); on.face(b, P(a0, y0 + 0.03, o), P(a1, y0 + 0.03, o), P(a1, y0 + 0.03, OUT), P(a0, y0 + 0.03, OUT), q); on.face(b, P(a0, y0, OUT), P(a1, y0, OUT), P(a1, y0, o), P(a0, y0, o), q);
          for (const s of [a0 + 0.03, (a0 + a1) / 2]) { on.face(b, P(s - 0.018, 0, o - 0.02), P(s + 0.018, 0, o - 0.02), P(s + 0.018, y0, o - 0.02), P(s - 0.018, y0, o - 0.02), pole); on.face(b, P(s + 0.018, 0, o - 0.03), P(s - 0.018, 0, o - 0.03), P(s - 0.018, y0, o - 0.03), P(s + 0.018, y0, o - 0.03), pole); on.face(b, P(s, 0, o - 0.04), P(s, 0, o), P(s, y0, o), P(s, y0, o - 0.04), pole); on.face(b, P(s, 0, o), P(s, 0, o - 0.04), P(s, y0, o - 0.04), P(s, y0, o), pole); }
          on.face(b, P(a0, y0 - 0.02, o - 0.02), P(a0 + 0.02, y0 - 0.06, o - 0.02), P((a0 + a1) / 2, y0 * 0.45, o - 0.02), P((a0 + a1) / 2 - 0.02, y0 * 0.45 + 0.04, o - 0.02), pole);
          on.piece(b, P((a0 + a1) / 2, 0, 0)[0], y0, P((a0 + a1) / 2, 0, 0)[2]);
        }
      }
    });
  };
  // (the houses built in code have ground floors of their own: the walls the survey measured are the old models', shops on them hung free in the street or hid the doors)
  for (const [id, walls] of Object.entries(S.fronts)) if (!OWN_IDS.has(id) || KEPT.has(id)) dress(by.get(id), id, FITTED[id] ? drawnIn(walls, FITTED[id]) : walls, on);
  if (!lite) for (const [id, [x, z, y, r]] of Object.entries(S.roofs || {})) if (!OWN_IDS.has(id) && !FITTED[id]) roofTop(on, by.get(id), id, x, z, y, r);
  if (!lite) for (const [id, l] of Object.entries(S.painted || {})) { const b = by.get(id); if (b && !b.destroyed) for (const [x0, z0, x1, z1, y, t, k] of l) { on.face(b, [x0, y, z0], [x1, y, z1], [x1, y + t, z1], [x0, y + t, z0], MISC.painted[k]); on.piece(b, (x0 + x1) / 2, y + t / 2, (z0 + z1) / 2); } } // (what a painter wrote on a side wall, long ago)
  // the kit's houses turn their fronts to the side streets: at a corner the avenue had a bare brick wall. Shops there too, once the models stand
  if (Q_HIGH && !lite) c.K.onTemplatesReady(() => {
    const t0 = performance.now(), hung = new Hung(c, shopMaterial(lite), { name: 'corner shops', tile: 420 }); let k = 0;
    for (const [b, wall] of cornerWalls(c)) { dress(b, (b.layoutId || 'k') + Math.round(b.x) + ',' + Math.round(b.z), [wall], hung); k++; }
    const n = { walls: k, draws: hung.done(), ms: Math.round(performance.now() - t0) }; if (c.world?.nycOwn) c.world.nycOwn.corners = n;
  });
  const draws = on.done(); console.info('[nyc] shop fronts:', n, 'on', on.n, 'pieces,', draws, 'draws');
}

/** The measured walls of a house that was drawn in to its plot (nycOwn FITTED: u0, u1, v0, v1 of the street grid), moved to where they stand now. */
function drawnIn(walls, F) {
  const C = Math.cos(-0.505), N = Math.sin(-0.505), k = (q, a, b) => Math.min(b, Math.max(a, q));
  return walls.map(([x0, z0, x1, z1, st]) => {
    let u0 = x0 * C - z0 * N, v0 = x0 * N + z0 * C, u1 = x1 * C - z1 * N, v1 = x1 * N + z1 * C;
    if (Math.abs(u1 - u0) > Math.abs(v1 - v0)) { v0 = v1 = u1 > u0 ? F[3] : F[2]; u0 = k(u0, F[0], F[1]); u1 = k(u1, F[0], F[1]); } else { u0 = u1 = v1 > v0 ? F[0] : F[1]; v0 = k(v0, F[2], F[3]); v1 = k(v1, F[2], F[3]); }
    return [u0 * C + v0 * N, -u0 * N + v0 * C, u1 * C + v1 * N, -u1 * N + v1 * C, st];
  });
}
/** On the roof of a one-off house: a water tank on legs over what was built before the war, a billboard here and there where it is seen from the avenues. */
function roofTop(on, b, id, x, z, y, r) {
  if (!b || b.destroyed || y > 62 || y < 2.4 || r < 0.85) return;
  const seed = [...id].reduce((s, q) => (s * 33 + q.charCodeAt(0)) >>> 0, 5), k = rnd(seed), name = b.landmarkName || ''; if (NOT.test(name)) return;
  const at = (a, o, h) => [x + Math.cos(a) * o, h, z + Math.sin(a) * o], stone = STONE.get(id), old = !stone || stone[0] - stone[2] > 13; // (a warm wall is brick or limestone; a grey one glass and steel)
  if (old && k < 0.72) {
    const R = Math.min(0.62, 0.36 + y * 0.006 + rnd(seed + 3) * 0.12), leg = 0.45 + rnd(seed + 4) * 0.4, h = R * 1.9, n = 8, iron = MISC.plain(0), S = MISC.staves, T = MISC.shingles, y0 = y + leg;
    for (let i = 0; i < n; i++) { const a = -i / n * 6.2832, a2 = -(i + 1) / n * 6.2832, u0 = S[0] + (S[2] - S[0]) * (i % 4) / 4, u1 = u0 + (S[2] - S[0]) / 4; on.face(b, at(a, R, y0), at(a2, R, y0), at(a2, R * 0.95, y0 + h), at(a, R * 0.95, y0 + h), [u0, S[1], u1, S[3]]); on.face(b, at(a, R * 1.08, y0 + h - 0.02), at(a2, R * 1.08, y0 + h - 0.02), at(a, 0, y0 + h + R * 0.62), at(a, 0, y0 + h + R * 0.62), [T[0], T[1], T[0] + 0.03, T[3]]); }
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78, w = 0.035, [px, , pz] = at(a, R * 0.86, 0); for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) on.face(b, [px + (dx - dz) * w, y - 0.1, pz + (dz + dx) * w], [px + (dx + dz) * w, y - 0.1, pz + (dz - dx) * w], [px + (dx + dz) * w, y0, pz + (dz - dx) * w], [px + (dx - dz) * w, y0, pz + (dz + dx) * w], iron); }
    on.face(b, at(0, R, y0), at(1.5708, R, y0), at(3.1416, R, y0), at(4.7124, R, y0), iron); on.piece(b, x, y - 0.2, z);
  } else if (k > 0.94 && y < 22 && r > 1.4) {
    const c = Math.cos(-0.505), s = Math.sin(-0.505), w = Math.min(2.2, r * 1.2), h = w * 0.72, q = MISC.bill[seed % 2], P = (u, v, o) => [x + u * c + o * s, y + v, z - u * s + o * c], back = MISC.lattice;
    on.face(b, P(-w, 0.5, 0.06), P(w, 0.5, 0.06), P(w, 0.5 + h * 2, 0.06), P(-w, 0.5 + h * 2, 0.06), q); on.face(b, P(w, 0.5, -0.06), P(-w, 0.5, -0.06), P(-w, 0.5 + h * 2, -0.06), P(w, 0.5 + h * 2, -0.06), q);
    for (const o of [0.03, -0.03]) for (const g of [0, 1]) on.face(b, P(g ? w : -w, -0.1, o), P(g ? -w : w, -0.1, o), P(g ? -w : w, 0.52, o), P(g ? w : -w, 0.52, o), [back[0], back[1], back[2] + (back[2] - back[0]) * 0, back[3]]);
    on.piece(b, x, y - 0.2, z);
  }
}
/** The walls of the kit's houses that look on an avenue with no front of their own: [house, [x0, z0, x1, z1, street]], as the model has them. */
function cornerWalls({ buildings, L }) {
  const Q = 12, at = new Map(), rd = new Map(), key = (i, j) => i * 4096 + j, put = (m, x, z, v) => { const k = key(Math.floor(x / Q), Math.floor(z / Q)), l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }, near = (m, x, z, f) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const v of m.get(key(Math.floor(x / Q) + i, Math.floor(z / Q) + j)) || []) if (f(v)) return v; return null; };
  for (const b of buildings) if (!b.destroyed) put(at, b.x, b.z, b);
  for (const r of L.roads) if (!r.expressway && (r.rule ? r.rule.big : r.kind === 'major') && r.name) for (let i = 0; i + 1 < r.points.length; i++) { const [a, b] = [r.points[i], r.points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 4)); if (l > 0.1) for (let k = 0; k < n; k++) put(rd, a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n, { x: a[0] + (b[0] - a[0]) * (k + 0.5) / n, z: a[1] + (b[1] - a[1]) * (k + 0.5) / n, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, w: r.width / 2, name: r.name }); }
  const inside = (x, z, me) => (b) => { if (b === me || b.destroyed) return false; const dx = x - b.x, dz = z - b.z, q = b.obb; return q ? Math.abs(dx * q.c - dz * q.s) < q.hw && Math.abs(dx * q.s + dz * q.c) < q.hd : Math.abs(dx) < b.w / 2 && Math.abs(dz) < b.d / 2; };
  const out = [], M = new THREE.Matrix4(), Y = 0.55;
  for (const b of buildings) {
    if (b.landmarkId || b.destroyed || b.onWater || !b._glbSlots?.length || b.h < 2) continue;
    const q = b.obb || { hw: b.w / 2, hd: b.d / 2, c: 1, s: 0 }; let cut = null;
    for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const nx = u * q.c + v * q.s, nz = -u * q.s + v * q.c, r = u ? q.hw : q.hd, side = u ? q.hd : q.hw, mx = b.x + nx * r, mz = b.z + nz * r; if (side < 1) continue;
      const R = near(rd, mx + nx * 3, mz + nz * 3, (s) => { const o = (s.x - mx) * nx + (s.z - mz) * nz, t = -(s.x - mx) * nz + (s.z - mz) * nx; return o > 0.6 && o < s.w + 3.4 && Math.abs(t) < 3 && Math.abs(s.dx * nx + s.dz * nz) < 0.35; });
      if (!R || near(at, mx + nx * 0.9, mz + nz * 0.9, inside(mx + nx * 0.9, mz + nz * 0.9, b))) continue;
      if (!cut) { // (the model's outline a little over half a unit up)
        cut = []; const p = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (const s of b._glbSlots) {
          if (s.im.userData.lodFar) continue; s.im.getMatrixAt(s.idx, M); const e = M.elements, P = s.im.geometry.attributes.position, ix = s.im.geometry.index, n = ix ? ix.count : P.count;
          for (let i = 0; i + 2 < n; i += 3) {
            let up = 0; for (let k = 0; k < 3; k++) { const w = ix ? ix.getX(i + k) : i + k, x = P.getX(w), y = P.getY(w), z = P.getZ(w); p[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; if (p[k * 3 + 1] > Y) up++; p[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
            if (up === 0 || up === 3) continue; const g = []; for (let k = 0; k < 3; k++) { const a = k * 3, c = (k + 1) % 3 * 3; if (p[a + 1] > Y !== p[c + 1] > Y) { const f = (Y - p[a + 1]) / (p[c + 1] - p[a + 1]); g.push(p[a] + (p[c] - p[a]) * f, p[a + 2] + (p[c + 2] - p[a + 2]) * f); } } if (g.length === 4) cut.push(g);
          }
        }
      }
      // the outermost flat wall that way, and that it is one: few pieces, most of the side
      const l = []; for (const [x0, z0, x1, z1] of cut) { const d0 = (x0 - b.x) * nx + (z0 - b.z) * nz, d1 = (x1 - b.x) * nx + (z1 - b.z) * nz; if (Math.abs(d0 - d1) > 0.03 || d0 < r * 0.5) continue; const t0 = (x0 - b.x) * nz - (z0 - b.z) * nx, t1 = (x1 - b.x) * nz - (z1 - b.z) * nx; if (Math.abs(t0 - t1) > 0.02) l.push([d0, Math.min(t0, t1), Math.max(t0, t1)]); }
      let best = null; for (const [d] of l) { const w = l.filter((s) => Math.abs(s[0] - d) < 0.05), len = w.reduce((a, s) => a + s[2] - s[1], 0); if (len > side * 1.1 && (!best || d > best.d + 0.01)) best = { d, n: w.length, a: Math.min(...w.map((s) => s[1])), b: Math.max(...w.map((s) => s[2])) }; }
      if (!best || best.b - best.a < 1.2 || l.filter((s) => s[0] > best.d - 0.45).length > 16) continue;
      const P0 = (t) => [b.x + nx * best.d + nz * t, b.z + nz * best.d - nx * t], [x0, z0] = P0(best.a + 0.03), [x1, z1] = P0(best.b - 0.03); out.push([b, [x0, z0, x1, z1, R.name]]);
    }
  }
  return out;
}
