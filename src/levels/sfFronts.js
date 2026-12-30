// What hangs on San Francisco's walls, quarter by quarter: shop fronts, their signs and awnings where the map has a shop
// (assets/levels/sf_streets.json, tools/build_sf_streets.py), Chinatown's painted balconies, tiled eaves and upright signs, the iron
// fire escapes, hotel blades and faded wall advertisements of the Tenderloin and lower Nob Hill, North Beach's cafes, the roll-up doors
// and murals south of Market, the wooden water tanks. Drawn into the roof kit's own meshes (roofKit.js setTown): two draws a tile for all
// of it, and each building takes its own along when it falls. Words are what is sold there, never a company's name.
import * as THREE from 'three';

const TAU = Math.PI * 2;

// ---- the quarters. Two grids lean alike: s is one number along any avenue north of Market, t along any cross street
export const S = (x, z) => x - 0.155 * z, T = (x, z) => z + 0.155 * x, south = (x, z) => z > 137 - x + 2;
export function quarterAt(x, z) {
  if (south(x, z)) return z > 392 - 0.2 * x || x > 205 ? 'bay' : 'soma';
  const s = S(x, z), t = T(x, z);
  if (t < -296 || (t < -270 && s < -150)) return 'wharf';
  if (t < -118) return s < -122 ? 'russian' : s > -24 && t < -150 ? 'telegraph' : 'northbeach';
  if (t < 48 && s > -88 && s < (t < -64 ? -4 : t < 4 ? 1 : -14)) return 'china';
  if (s > -14 && t < 96) return t < -60 && s < 70 ? 'jackson' : 'fidi';
  if (t < 58) return s < -276 ? 'polk' : t < -46 ? 'russian' : 'nob';
  if (s > -96) return 'union';
  if (s < -300 || (t > 262 && s < -205)) return 'civic';
  if (s < -276) return 'polk';
  if (s < -244 && t > 158) return 'saigon';
  return t < 96 ? 'nob' : 'tenderloin';
}
export const near = (pts, x, z) => { let b = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(x - ax - dx * u, z - az - dz * u)); } return b; };
export const GRANT = [[-19.4, 50.5], [-45.4, -112]], STOCKTON = [[-49.6, 45], [-75.2, -114]], WAVERLY = [[-41, -27], [-44.3, -47]], COLUMBUS = [[-6, -76], [-188, -246]], MARKET = [[168, -31], [-262, 399]];

// ---- the pictures: what is written on the signs
const R = '#a81f1d', G = '#1d5a3c', B = '#1d3f7a', K = '#1b1c1e', W = '#f2ecdd', Y = '#e8b92e', C = '#e9ddc0', N = '#ff3b30';
// [word, ground, ink, face, glow] by what is sold; the ones with Chinese characters are for the quarter's own streets
const SER = 'Georgia, "Times New Roman", serif', SAN = '"Arial Narrow", Arial, sans-serif', FAT = 'Impact, "Arial Black", sans-serif', HAND = '"Brush Script MT", "Segoe Script", cursive';
const FASCIA = {
  cafe: [['CAFE', G, C, SER], ['COFFEE', K, W, SAN], ['Espresso', '#4a2c1c', C, HAND]], bar: [['BAR', K, N, FAT, 1], ['SALOON', '#3a2216', Y, SER], ['COCKTAILS', '#141a30', '#ff5fa8', HAND, 1]],
  food: [['RESTAURANT', '#5c1a1c', C, SER], ['GRILL', K, Y, FAT], ['KITCHEN', '#2c4a52', W, SAN], ['Bistro', '#22301f', C, HAND]], pizza: [['PIZZA', R, W, FAT, 1]], ital: [['TRATTORIA', '#24523a', W, SER], ['RISTORANTE', '#6a1f1c', C, SER]],
  chinese: [['RESTAURANT', R, Y, SER]], noodle: [['NOODLES', Y, R, FAT], ['RAMEN', K, R, FAT, 1]], viet: [['PHO', '#1f6a46', Y, FAT, 1], ['BANH MI', Y, R, SAN]], thai: [['THAI FOOD', '#4a2a6a', Y, SER]], sushi: [['SUSHI', '#20242c', W, FAT]], korean: [['KOREAN BBQ', '#7a1c1c', W, SAN]], indian: [['CURRY HOUSE', '#b4541c', C, SER]],
  mex: [['TAQUERIA', '#1f7a4a', Y, FAT, 1]], burger: [['BURGERS', R, W, FAT, 1], ['DINER', '#2a6a78', W, HAND, 1]], sea: [['SEAFOOD', B, W, FAT], ['FRESH CRAB', W, R, FAT]], steak: [['STEAKS', K, R, FAT, 1]], sandwich: [['SANDWICHES', '#c9641c', W, SAN]], deli: [['DELI', '#2f5a38', W, FAT]],
  market: [['MARKET', G, W, FAT], ['GROCERY', '#c33a24', W, SAN], ['LIQUOR & DELI', Y, R, SAN]], super: [['FOODS', '#2f6a34', W, FAT]], produce: [['PRODUCE', '#3f7a2c', Y, FAT]], liquor: [['LIQUOR', '#7a1420', Y, FAT, 1], ['WINES', '#3a1622', C, SER]], bakery: [['BAKERY', '#e2cfa4', '#5a2f1a', SER]], tea: [['TEA', '#274a34', Y, SER]],
  gifts: [['GIFTS', R, W, FAT], ['SOUVENIRS', Y, B, FAT]], jewel: [['JEWELRY', '#141414', '#d9b45a', SER]], hair: [['BARBER', B, W, SAN], ['SALON', '#2b2b2e', W, SER]], nails: [['NAILS', '#c43f78', W, HAND, 1]], massage: [['MASSAGE', '#2a5a5e', W, SAN]], laundry: [['LAUNDROMAT', '#2f6fae', W, SAN]], cleaners: [['CLEANERS', '#d9dde0', B, SAN]],
  flowers: [['Flowers', '#5a2f56', W, HAND]], books: [['BOOKS', '#6a2a1c', C, SER]], fashion: [['FASHION', '#d8d2c6', K, SER], ['BOUTIQUE', K, C, SER]], optic: [['OPTICIAN', '#30353c', W, SAN]], herbs: [['HERBS', '#5a3a1c', Y, SER]], butcher: [['MEATS', '#8a1c1c', W, FAT]], seamarket: [['FISH MARKET', '#1f5a7a', W, FAT]],
  hardware: [['HARDWARE', '#c4401c', W, FAT]], gallery: [['GALLERY', '#e6e2d8', K, SER]], antiques: [['ANTIQUES', '#2f2a24', '#d0a858', SER]], records: [['RECORDS', '#3a1a4a', Y, FAT]], tattoo: [['TATTOO', K, R, FAT, 1]], auto: [['AUTO REPAIR', W, B, FAT]], bikes: [['BICYCLES', '#2a7a5a', W, SAN]], print: [['COPY & PRINT', '#2a4a8a', W, SAN]],
  smoke: [['SMOKE SHOP', '#1f3a24', '#7fe07a', SAN, 1]], phones: [['PHONES', '#d86a1c', W, SAN]], pharmacy: [['PHARMACY', W, '#1f7a4a', SAN]], furniture: [['FURNITURE', '#4a3a2c', C, SAN]], pawn: [['LOANS', Y, K, FAT]], candy: [['CANDY', '#d8567c', W, HAND]], toys: [['TOYS', '#2a7ac0', Y, FAT]], shoes: [['SHOE REPAIR', '#5a3420', C, SAN]], tailor: [['TAILOR', '#26324a', C, SER]], pets: [['PETS', '#3a8a8a', W, FAT]],
  bank: [['BANK', '#2f3c4c', W, SER]], hotel: [['HOTEL', '#2a1a1c', Y, SER, 1]], theatre: [['THEATRE', '#5a1418', Y, FAT, 1]], club: [['NIGHT CLUB', '#160f24', '#58c8ff', FAT, 1]], icecream: [['Ice Cream', '#f0b8c4', '#7a2a3a', HAND]], shop: [['STUDIO', '#8a8478', W, SAN], ['SHOP', '#33506a', W, SAN]],
  // (Chinatown's: what is over the door, and the word for it. {..}: Chinese, from the data file (sf_streets.json words), which the game's own fonts need not hold: the system draws them)
  c_food: [['{wine} RESTAURANT', R, Y, SER, 1], ['{dimsum} DIM SUM', Y, R, SAN], ['{roast} BARBECUE', '#1f6a46', Y, SAN]], c_noodle: [['{noodle} NOODLES', '#d8402a', W, SAN]], c_market: [['{greens} PRODUCE', '#2a7a3a', W, SAN], ['{grocer} GROCERY', R, W, SAN], ['{sea} FISH', B, W, SAN]], c_bakery: [['{cakes} BAKERY', '#f0c84a', '#8a1c1c', SAN]], c_tea: [['{tea} TEA', '#1f4a34', Y, SER]], c_jewel: [['{jewels} JADE', '#0f3a2c', '#e0b84a', SER, 1]],
  c_gifts: [['{gifts} GIFTS', '#c4281f', W, SAN], ['{curios} ARTS', '#5a2414', Y, SER], ['{silk} SILK', '#8a1f4a', Y, SER]], c_herbs: [['{herbs} HERBS', '#6a3a18', Y, SER]], c_bank: [['{bank} BANK', '#14506a', W, SAN]], c_shop: [['{books} BOOKS', '#26508a', W, SAN], ['{flowers} FLOWERS', '#b83a6a', W, SAN], ['{barber} BARBER', '#2a5a8a', W, SAN]],
  // (the places everybody knows by name: NAMED below)
  named: [['CITY LIGHTS  Booksellers & Publishers', '#d9c69a', '#2a3644', SER], ['VESUVIO CAFE', '#1d2a22', Y, SER], ['CONDOR', '#14100f', N, FAT, 1], ['THE BUENA VISTA', '#20140f', '#ff5a3a', SER, 1], ["TOMMY'S JOYNT", '#1c3f86', Y, FAT, 1], ['UMBRELLA ALLEY', '#2a7a86', W, HAND], ['HOT CRAB', W, R, FAT], ['SAN FRANCISCO RAILWAY MUSEUM', '#d9793a', W, SER]],
};
const BLADE = { // upright signs: [letters one under another, ground, ink, glow]
  hotel: [['HOTEL', '#1f2c3a', W, 1], ['HOTEL', '#7a1c1c', Y, 1], ['HOTEL', '#20402f', C, 0], ['ROOMS', '#e3dac4', '#7a1c1c', 0]], bar: [['BAR', '#26120f', N, 1], ['COCKTAILS', '#101a30', '#58d0ff', 1], ['SALOON', '#3a2214', Y, 0]], liquor: [['LIQUOR', '#8a1420', Y, 1]], cafe: [['CAFE', G, C, 0], ['ESPRESSO', '#3a2418', C, 0]], pizza: [['PIZZA', R, W, 1]], food: [['GRILL', K, Y, 1], ['DINER', '#1f5a68', W, 1]],
  market: [['MARKET', '#1f5a3a', W, 0]], garage: [['GARAGE', B, W, 0], ['PARKING', '#d8b02c', K, 0]], sea: [['SEAFOOD', B, W, 1], ['CRAB', R, W, 1]], theatre: [['THEATRE', '#5a1418', Y, 1]], club: [['JAZZ', '#1b1330', '#ff62b0', 1], ['DANCE', '#14182c', '#ffd23a', 1]], laundry: [['LAUNDRY', '#2f6fae', W, 0]], books: [['BOOKS', '#5a2418', C, 0]], viet: [['PHO', '#1f6a46', Y, 1]], lofts: [['LOFTS', '#2b2e33', W, 0]],
  // (wine house, tea, jewels, seafood, dim sum, herbs, gifts, barbecue, cakes)
  china: [['{wine}', R, Y, 1], ['{tea}', '#1f4a34', Y, 0], ['{jewels}', '#0f3a2c', '#e8c25a', 1], ['{sea}', B, W, 0], ['{dimsum}', '#e8b92e', R, 0], ['{herbs}', '#5a2f14', Y, 0], ['{gifts}', '#c4281f', W, 0], ['{roast}', '#1f6a46', W, 1], ['{cakes}', '#f0d9a0', R, 0], ['TEA', '#7a1c1c', Y, 0], ['SILK', '#6a1f4a', Y, 0], ['JADE', '#14523c', W, 1], ['BAKERY', '#c4401c', W, 0]],
  named: [['CONDOR', '#1a0f0e', N, 1], ['VESUVIO', '#1c3a2a', Y, 1], ['JOYNT', '#8a1f1c', Y, 1], ['', '#efece4', W, 0], ['', '#efece4', W, 0], ['MUSEUM', '#22302c', C, 0], ['TIN HOW', R, Y, 0]],
};
const PAL = ['#a81f1d', '#c8322a', '#1d5a3c', '#2f8a5c', '#1d3f7a', '#3f78b4', '#e8b92e', '#c98a24', '#f2ecdd', '#d8cfba', '#1b1c1e', '#33383a', '#5a5f60', '#8d9290', '#6a4a30', '#8d6a49', '#2f8f8a', '#59b8a8', '#d8567c', '#6a2a6a', '#e07a2a', '#7a1c22', '#9fb3a0', '#b9a98a', '#c7b08a', '#4a3a2c', '#3f5a34', '#e6d44a', '#ffcf80', '#ff4a30', '#b8bcc0', '#22302c'];
const pal = Object.fromEntries(PAL.map((c, i) => [c, 'pal' + i]));
const regions = {}, FAS = {}, BLA = {};
{
  let i = 0; for (const k in FASCIA) FAS[k] = FASCIA[k].map((d) => { const n = 'f' + i; regions[n] = i < 96 ? [(i % 6) * 340, 512 + Math.floor(i / 6) * 64, 336, 60] : [1024 + (i % 3) * 340, 1792 + Math.floor((i - 96) / 3) * 64, 336, 60]; i++; return { n, d }; });
  let j = 0; for (const k in BLADE) BLA[k] = BLADE[k].map((d) => { const n = 'b' + j; regions[n] = [(j % 32) * 64, 1536 + Math.floor(j / 32) * 256, 62, 252]; j++; return { n, d }; });
  PAL.forEach((c, k) => { regions['pal' + k] = [1024 + (k % 8) * 16, Math.floor(k / 8) * 16, 16, 16]; });
  ['front0', 'front1', 'front2', 'front3', 'shut', 'rollup', 'stoop'].forEach((n, k) => { regions[n] = [1152 + k * 128, 0, 128, 128]; });
  ['tile', 'tileY', 'net', 'plank', 'lattice', 'menu', 'crates', 'curtain'].forEach((n, k) => { regions[n] = [1024 + k * 128, 128, 128, 128]; });
  ['mural0', 'mural1', 'mural2', 'mural3'].forEach((n, k) => { regions[n] = [1024 + k * 256, 256, 256, 128]; });
  regions.stained = [1024 + 680, 1792 + 3 * 64, 336, 60];
  ['ghost0', 'ghost1', 'ghost2', 'jazz'].forEach((n, k) => { regions[n] = [1024 + k * 256, 384, 256, 128]; });
}

let _words = {};
const say = (s) => s.replace(/\{(\w+)\}/g, (m, k) => _words[k] || '');
function paint(g, e) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const on = (n, fn, q = g) => { const [x, y, w, h] = regions[n]; q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); fn(q, w, h); q.restore(); };
  const fill = (q, c, x, y, w, h) => { q.fillStyle = c; q.fillRect(x, y, w, h); }, wear = (q, w, h, n = 30, a = 0.07) => { for (let k = 0; k < n; k++) fill(q, `rgba(${rnd() < 0.6 ? '0,0,0' : '255,255,255'},${rnd() * a})`, rnd() * w - 10, rnd() * h - 10, 8 + rnd() * w * 0.4, 4 + rnd() * h * 0.3); };
  const CJK = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Microsoft YaHei", "Noto Sans CJK TC", sans-serif';
  const word = (q, s, w, h, face, px) => { q.font = `bold ${px}px ${face}, ${CJK}`; q.textAlign = 'center'; q.textBaseline = 'middle'; const l = q.measureText(s).width; q.save(); q.translate(w / 2, h / 2 + 2); if (l > w * 0.9) q.scale(w * 0.9 / l, 1); q.fillText(s, 0, 0); q.restore(); };
  for (const k in FAS) for (const { n, d: [s, bg, ink, face, glow] } of FAS[k]) {
    const draw = (q, a, b, frame) => on(n, (c, w, h) => { fill(c, a, 0, 0, w, h); c.fillStyle = b; word(c, say(s), w, h, face, face === HAND ? 48 : 42); if (frame) { c.strokeStyle = b; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); } }, q);
    draw(g, bg, ink, face === SER || glow); on(n, (c, w, h) => wear(c, w, h, 10, 0.08)); draw(e, glow ? '#0c0503' : '#1c1814', glow ? ink : '#6a6050', glow);
  }
  for (const k in BLA) for (const { n, d: [s0, bg, ink, glow] } of BLA[k]) {
    const s = say(s0), cjk = s.charCodeAt(0) > 255, L = [...s], draw = (q, a, b) => on(n, (c, w, h) => { fill(c, a, 0, 0, w, h); c.strokeStyle = b; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = b; const st = (h - 26) / L.length; c.font = `bold ${Math.min(cjk ? 50 : 46, st * 1.05)}px ${cjk ? CJK : FAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; L.forEach((l, i) => c.fillText(l, w / 2, 13 + st * (i + 0.53))); }, q);
    draw(g, bg, ink); draw(e, glow ? '#0c0503' : '#14110d', glow ? ink : '#4a4338');
  }
  // (long white cloths with black waves and stars on them, as they hang over the bookshop's windows; coloured glass)
  BLA.named.slice(3, 5).forEach(({ n }, i) => on(n, (q, w, h) => { fill(q, '#efece4', 0, 0, w, h); for (let k = 0; k < 9; k++) fill(q, '#26282a', 8, 12 + k * 13, 24 + ((k * 7 + i * 5) % 5) * 5, 5); for (let k = 0; k < 6; k++) { q.fillStyle = k % 2 ? '#efece4' : '#1c1e20'; q.beginPath(); q.moveTo(0, h); q.lineTo(0, h - 100 + k * 17); q.bezierCurveTo(w * 0.35, h - 128 + k * 17 + i * 14, w * 0.6, h - 66 + k * 17, w, h - 104 + k * 17); q.lineTo(w, h); q.fill(); } }));
  for (const q0 of [g, e]) on('stained', (q, w, h) => { fill(q, '#17130f', 0, 0, w, h); const c = q0 === g ? ['#c8402c', '#e0b03a', '#2f7a5a', '#2f5a9a', '#8a3a7a', '#e07a2a'] : ['#a8301c', '#c8902a', '#1f5a3a', '#1f3a7a', '#6a2a5a', '#b85a1a']; for (let x = 0; x < 21; x++) for (let y = 0; y < 3; y++) { q.fillStyle = c[(x * 5 + y * 7 + x * y) % 6]; q.beginPath(); const X = x * 16 + 2, Y0 = y * 19 + 3; if ((x + y) % 2) { q.moveTo(X, Y0); q.lineTo(X + 13, Y0); q.lineTo(X + 13, Y0 + 16); q.lineTo(X, Y0 + 16); } else { q.moveTo(X + 6, Y0 - 1); q.lineTo(X + 14, Y0 + 8); q.lineTo(X + 6, Y0 + 17); q.lineTo(X - 1, Y0 + 8); } q.fill(); } }, q0);
  PAL.forEach((c, k) => { on('pal' + k, (q, w, h) => fill(q, c, 0, 0, w, h)); if (k === 28 || k === 29) on('pal' + k, (q, w, h) => fill(q, c, 0, 0, w, h), e); });
  // (shop fronts: glass between posts, a door, what is in the window. Lit at dusk)
  const front = (n, frame, glass, goods, sill) => { const draw = (q, night) => on(n, (c, w, h) => {
    fill(c, night ? '#000' : frame, 0, 0, w, h);
    for (const [x, l] of [[5, 46], [77, 46]]) {
      fill(c, night ? '#ffd890' : glass, x, 12, l, 88); let s = n.charCodeAt(5) * 131 + x; const r = () => (s = (s * 16807 + 7) % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) fill(c, night ? '#a86a34' : goods[Math.floor(r() * goods.length)], x + 2 + r() * (l - 12), 74 - r() * 22, 6 + r() * 7, 26 + r() * 4);
      if (!night) { c.fillStyle = 'rgba(214,232,240,0.28)'; c.beginPath(); c.moveTo(x, 62); c.lineTo(x + 26, 12); c.lineTo(x + 38, 12); c.lineTo(x, 84); c.fill(); fill(c, frame, x + l / 2 - 1, 12, 2, 88); }
    }
    fill(c, night ? '#e6b46a' : '#25323a', 54, 20, 20, 104);
    if (!night) { fill(c, frame, 54, 60, 20, 3); fill(c, '#c9b26a', 70, 70, 2, 12); fill(c, sill, 0, 104, 52, 24); fill(c, sill, 76, 104, 52, 24); fill(c, 'rgba(0,0,0,0.2)', 0, 104, 128, 2); }
  }, q); draw(g, false); draw(e, true); };
  front('front0', '#33302c', '#33454e', ['#8a9aa0', '#b0a48c', '#5a6a70', '#c8bfa8'], '#6a5a48'); front('front1', '#7a2420', '#3a3a30', ['#b8642a', '#d8a040', '#8a3a1c', '#5a7a3a'], '#8a2a22'); front('front2', '#23463a', '#2f423c', ['#d8d0b8', '#8a6a48', '#6a8a70', '#b89a5a'], '#2c5a48'); front('front3', '#d4ccb8', '#40525c', ['#c04a5a', '#e0d8c8', '#4a6a9a', '#c8b078'], '#b8ae98');
  on('shut', (q, w, h) => { fill(q, '#8d9290', 0, 0, w, h); for (let y = 0; y < h; y += 7) { fill(q, '#6f7573', 0, y, w, 2); fill(q, '#a9adab', 0, y + 3, w, 1); } q.lineWidth = 7; q.lineCap = 'round'; for (const [c, o] of [['#2a5fa8', 0], ['#d84a8a', 14]]) { q.strokeStyle = c; q.beginPath(); q.moveTo(14 + o, 92); q.bezierCurveTo(20 + o, 30, 48, 40, 44 + o, 84); q.bezierCurveTo(60 + o, 100, 70, 30, 84 + o * 0.6, 64); q.lineTo(96 + o * 0.5, 92); q.stroke(); } fill(q, '#4c5150', 0, 122, w, 6); });
  on('rollup', (q, w, h) => { fill(q, '#7d8a90', 0, 0, w, h); for (let y = 0; y < h; y += 16) { fill(q, '#5f6b71', 0, y, w, 2); fill(q, '#95a2a8', 0, y + 2, w, 2); } for (const x of [22, 66]) fill(q, '#26343c', x, 34, 38, 12); fill(q, '#d8b02c', 0, 118, w, 10); for (let x = -10; x < w; x += 22) { q.fillStyle = '#222'; q.beginPath(); q.moveTo(x, 128); q.lineTo(x + 10, 118); q.lineTo(x + 21, 118); q.lineTo(x + 11, 128); q.fill(); } wear(q, w, h); });
  on('stoop', (q, w, h) => { fill(q, '#d9d2c2', 0, 0, w, h); fill(q, '#6a2a22', 36, 24, 56, 104); fill(q, '#8a3a2c', 42, 74, 19, 46); fill(q, '#8a3a2c', 67, 74, 19, 46); fill(q, '#c9b26a', 60, 70, 4, 4); fill(q, '#33454e', 42, 34, 44, 32); fill(q, '#b8b09c', 28, 14, 72, 10); });
  for (const [n, a, b, c] of [['tile', '#2c7a58', '#1b5a3f', '#4fa57e'], ['tileY', '#d09a2c', '#9a6a18', '#efc25a']]) on(n, (q, w, h) => { fill(q, a, 0, 0, w, h); for (let x = 0; x < w; x += 16) { fill(q, b, x, 0, 4, h); fill(q, c, x + 8, 0, 4, h); } for (let y = 0; y < h; y += 32) fill(q, 'rgba(0,0,0,0.22)', 0, y, w, 4); for (let x = 2; x < w; x += 16) { q.fillStyle = c; q.beginPath(); q.arc(x + 8, h - 7, 6, 0, TAU); q.fill(); } });
  on('net', (q, w, h) => { fill(q, '#3f6a52', 0, 0, w, h); q.strokeStyle = 'rgba(20,40,30,0.6)'; for (let k = 0; k < w; k += 6) { q.beginPath(); q.moveTo(k, 0); q.lineTo(k, h); q.moveTo(0, k); q.lineTo(w, k); q.stroke(); } wear(q, w, h, 24, 0.14); });
  on('plank', (q, w, h) => { for (let x = 0; x < w; x += 8) { fill(q, ['#7a5b3e', '#6a4d33', '#84664a', '#735538'][(x / 8 * 7) % 4 | 0], x, 0, 8, h); fill(q, '#3c2a1b', x, 0, 1, h); } for (const y of [18, 52, 86, 112]) fill(q, '#3a3d3e', 0, y, w, 3); });
  on('lattice', (q, w, h) => { fill(q, '#1f2a26', 0, 0, w, h); q.strokeStyle = '#c8322a'; q.lineWidth = 5; q.strokeRect(3, 3, w - 6, h - 6); for (const k of [32, 64, 96]) { q.beginPath(); q.moveTo(k, 0); q.lineTo(k, h); q.moveTo(0, k); q.lineTo(w, k); q.stroke(); } q.strokeRect(40, 40, 48, 48); });
  on('menu', (q, w, h) => { fill(q, '#20302a', 0, 0, w, h); for (let y = 16; y < 112; y += 12) fill(q, 'rgba(232,226,208,0.8)', 14, y, 40 + rnd() * 50, 3); });
  on('crates', (q, w, h) => { fill(q, '#5a4028', 0, 0, w, h); const F = ['#d8502a', '#e0a030', '#6aa03a', '#c02a30', '#e8d050', '#3f7a30', '#d87a90', '#8a3a6a']; for (let i = 0; i < 8; i++) { const x = (i % 4) * 32, y = (i >> 2) * 64; fill(q, '#a88a5c', x + 1, y + 2, 30, 60); for (let k = 0; k < 40; k++) { q.fillStyle = F[(i * 3 + (rnd() < 0.15 ? 1 : 0)) % 8]; q.beginPath(); q.arc(x + 5 + rnd() * 22, y + 6 + rnd() * 50, 3.4, 0, TAU); q.fill(); } } });
  on('curtain', (q, w, h) => { fill(q, '#d8cdb4', 0, 0, w, h); for (let x = 0; x < w; x += 12) fill(q, 'rgba(90,70,40,0.25)', x, 0, 4, h); });
  // (murals: a flight of birds, a wave with fish, a quilt of colours, a garden)
  on('mural0', (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2a5a9a'); s.addColorStop(1, '#f0a050'); q.fillStyle = s; q.fillRect(0, 0, w, h); q.fillStyle = '#e84a3a'; q.beginPath(); q.arc(180, 80, 30, 0, TAU); q.fill(); q.strokeStyle = '#fff'; q.lineWidth = 4; for (let i = 0; i < 11; i++) { const x = 16 + i * 21, y = 30 + Math.sin(i * 1.7) * 16; q.beginPath(); q.moveTo(x - 9, y - 5); q.quadraticCurveTo(x - 3, y - 8, x, y); q.quadraticCurveTo(x + 3, y - 8, x + 9, y - 5); q.stroke(); } q.fillStyle = '#1c3a5a'; q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 16) q.lineTo(x, 96 + Math.sin(x * 0.05) * 12); q.lineTo(w, h); q.fill(); });
  on('mural1', (q, w, h) => { fill(q, '#1f6a8a', 0, 0, w, h); for (let k = 0; k < 7; k++) { q.strokeStyle = ['#7fd0d8', '#e8f0e0', '#2f8fb0'][k % 3]; q.lineWidth = 7; q.beginPath(); for (let x = 0; x <= w; x += 6) q.lineTo(x, 22 + k * 16 + Math.sin(x * 0.06 + k) * 9); q.stroke(); } for (let i = 0; i < 6; i++) { const x = 24 + i * 40, y = 40 + (i * 37) % 60; q.fillStyle = ['#f0803a', '#f0c83a', '#e84a5a'][i % 3]; q.beginPath(); q.ellipse(x, y, 15, 8, 0, 0, TAU); q.fill(); q.beginPath(); q.moveTo(x - 13, y); q.lineTo(x - 25, y - 9); q.lineTo(x - 25, y + 9); q.fill(); } });
  on('mural2', (q, w, h) => { const c = ['#e84a3a', '#f0b83a', '#2f8a8a', '#3a3a6a', '#e88ab0', '#f2ecdd']; fill(q, '#3a3a6a', 0, 0, w, h); for (let i = 0; i < 22; i++) { q.fillStyle = c[i % 6]; q.beginPath(); const x = (i * 71) % w, y = (i * 43) % h; q.moveTo(x, y - 40); q.lineTo(x + 44, y + 20); q.lineTo(x - 30, y + 34); q.fill(); } });
  on('mural3', (q, w, h) => { fill(q, '#f0d8a0', 0, 0, w, h); for (let i = 0; i < 9; i++) { const x = 14 + i * 28, y = 60 - (i * 29) % 34; q.strokeStyle = '#2f6a3a'; q.lineWidth = 5; q.beginPath(); q.moveTo(x, h); q.quadraticCurveTo(x + 8, 90, x, y); q.stroke(); q.fillStyle = ['#e84a5a', '#f08a2a', '#7a4aa0'][i % 3]; for (let k = 0; k < 7; k++) { q.beginPath(); q.arc(x + Math.cos(k * 0.9) * 10, y + Math.sin(k * 0.9) * 10, 6, 0, TAU); q.fill(); } q.fillStyle = '#f6e27a'; q.beginPath(); q.arc(x, y, 6, 0, TAU); q.fill(); } });
  // (old advertisements, flaking off the brick; the last is Broadway's jazz)
  const ghost = (n, a, b, l1, l2) => on(n, (q, w, h) => { fill(q, a, 0, 0, w, h); q.fillStyle = b; q.globalAlpha = 0.75; word(q, l1, w, h - 48, FAT, 50); word(q, l2, w, h + 62, SER, 32); q.globalAlpha = 1; for (let k = 0; k < 260; k++) fill(q, `rgba(120,72,56,${0.25 + rnd() * 0.5})`, rnd() * w, rnd() * h, 2 + rnd() * 12, 1 + rnd() * 3); });
  ghost('ghost0', '#8a7a62', '#efe6d0', 'HOTEL', 'ROOMS WITH BATH'); ghost('ghost1', '#3f5462', '#e8dcc0', 'GARAGE', 'DAY AND NIGHT'); ghost('ghost2', '#74382c', '#ecd8a8', 'FURNITURE', 'STORAGE & MOVING');
  on('jazz', (q, w, h) => { fill(q, '#1f2f5a', 0, 0, w, h); q.fillStyle = '#e8b03a'; for (let i = 0; i < 5; i++) { q.save(); q.translate(30 + i * 50, 74); q.rotate(-0.5 + i * 0.22); q.fillRect(-4, -44, 8, 70); q.beginPath(); q.ellipse(0, 30, 17, 13, 0, 0, TAU); q.fill(); q.restore(); q.fillStyle = ['#e84a3a', '#58b0c8', '#f2ecdd', '#e8803a', '#e8b03a'][i]; } q.strokeStyle = '#f2ecdd'; q.lineWidth = 2; for (let k = 0; k < 4; k++) { q.beginPath(); for (let x = 0; x <= w; x += 8) q.lineTo(x, 12 + k * 6 + Math.sin(x * 0.04) * 5); q.stroke(); } });
}

// ---- the things themselves, in metres, x along the wall, +z out over the pavement (s: roofKit.js Shape; s.full: near by)
/** A thin strip between two points, seen from either side. */
const bar = (s, a, b, t, c) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, n = Math.abs(b[1] - a[1]) > l * 0.9 ? [t, 0] : [0, t]; s.both([a[0] - n[0], a[1] - n[1], a[2]], [b[0] - n[0], b[1] - n[1], b[2]], [b[0] + n[0], b[1] + n[1], b[2]], [a[0] + n[0], a[1] + n[1], a[2]], c); };
const awning = (w, y, d, c, c2 = c, h = 0.95) => (s) => {
  const v = 0.3, a = -w / 2, b = w / 2; s.both([a, y + v, d], [b, y + v, d], [b, y + h + v, 0.05], [a, y + h + v, 0.05], c);
  if (s.full) s.both([a, y, d], [b, y, d], [b, y + v, d], [a, y + v, d], c2).both([a, y + v, 0.05], [a, y + v, d], [a, y + h + v, 0.05], [a, y + h + v, 0.05], c2).both([b, y + v, d], [b, y + v, 0.05], [b, y + h + v, 0.05], [b, y + h + v, 0.05], c2);
};
/** A shop w metres wide: window and door under a board with its word, or the board alone further off. */
const shopfront = (w, pic, sign, frame) => (s) => {
  const n = Math.max(1, Math.round(w / 3.4)), k = w / n;
  if (s.full) for (let i = 0; i < n; i++) s.quad([-w / 2 + i * k, 0, 0.09], [-w / 2 + (i + 1) * k, 0, 0.09], [-w / 2 + (i + 1) * k, 2.6, 0.09], [-w / 2 + i * k, 2.6, 0.09], pic);
  if (!sign) return;
  const q = Math.min(w * 0.94, 5.4) / 2, h = Math.min(0.96, q * 2 / 4.6); if (s.full) s.box(0, 2.66, 0.12, w, h + 0.16, 0.2, frame, frame, frame);
  s.quad([-q, 2.74, 0.24], [q, 2.74, 0.24], [q, 2.74 + h, 0.24], [-q, 2.74 + h, 0.24], sign);
};
const blade = (n, h, w, y, edge) => (s) => {
  const x = 0.12, a = 0.35, b = 0.35 + w; s.quad([x, y, b], [x, y, a], [x, y + h, a], [x, y + h, b], n).quad([-x, y, a], [-x, y, b], [-x, y + h, b], [-x, y + h, a], n);
  if (!s.full) return;
  s.quad([-x, y, b], [x, y, b], [x, y + h, b], [-x, y + h, b], edge).quad([-x, y + h, b], [x, y + h, b], [x, y + h, a], [-x, y + h, a], edge).quad([-x, y, a], [x, y, a], [x, y, b], [-x, y, b], edge); for (const v of [0.12, 0.88]) s.box(0, y + h * v, 0.18, 0.07, 0.07, 0.36, pal['#33383a']);
};
/** A hotel's fire escape: a landing to a floor, ladders between them, the last one hung over the pavement. */
const escape = (n, y, floor, w, c) => (s) => {
  const a = -w / 2, b = w / 2, d = 1.1;
  for (let k = 0; k < n; k++) {
    const h = y + k * floor;
    if (!s.full) { s.both([a, h, d], [b, h, d], [b, h + 0.42, d], [a, h + 0.42, d], c).quad([a, h, d], [b, h, d], [b, h, 0], [a, h, 0], c); continue; }
    s.box(0, h - 0.07, d / 2, w, 0.07, d, c); bar(s, [a, h + 0.95, d], [b, h + 0.95, d], 0.035, c); bar(s, [a, h + 0.5, d], [b, h + 0.5, d], 0.02, c);
    for (const x of [a, b]) { bar(s, [x, h + 0.95, 0], [x, h + 0.95, d], 0.035, c); bar(s, [x, h + 0.5, 0], [x, h + 0.5, d], 0.02, c); }
    const m = Math.round(w / 0.42); for (let i = 0; i <= m; i++) { const x = a + w * i / m; s.quad([x - 0.02, h, d], [x + 0.02, h, d], [x + 0.02, h + 0.95, d], [x - 0.02, h + 0.95, d], c); }
    if (k < n - 1 || n === 1) {
      const q = k % 2 ? -1 : 1, x0 = -q * w * 0.32, x1 = q * w * 0.18; for (const z of [0.35, 0.75]) bar(s, [x0, h, z], [x1, h + floor, z], 0.04, c);
      for (let i = 1; i < 7; i++) { const x = x0 + (x1 - x0) * i / 7, v = h + floor * i / 7; s.quad([x - 0.1, v, 0.75], [x + 0.1, v, 0.75], [x + 0.1, v + 0.02, 0.35], [x - 0.1, v + 0.02, 0.35], c); }
    }
  }
  if (s.full) { for (const x of [-0.2, 0.2]) bar(s, [w * 0.3 + x, y - floor * 0.62, 0.9], [w * 0.3 + x, y, 0.9], 0.025, c); for (let i = 0; i < 6; i++) bar(s, [w * 0.3 - 0.2, y - floor * 0.55 + i * 0.32, 0.9], [w * 0.3 + 0.2, y - floor * 0.55 + i * 0.32, 0.9], 0.02, c); }
};
const lantern = (s, x, y, z, r) => { const c = pal['#c8322a']; s.cyl(x, y + 0.04, z, r * 0.6, r * 0.62, 6, c, c, r).cyl(x, y + 0.04 + r * 0.62, z, r, r * 0.62, 6, c, c, r * 0.6); s.box(x, y - r * 0.6, z, r * 0.24, r * 0.6, r * 0.24, pal['#e8b92e']); };
/** A roof of glazed tiles along the top of a wall, its corners turned up. */
const eaves = (s, w, y, h, tile, d = 1.5) => {
  const a = -w / 2, b = w / 2, u = 0.45, n = Math.max(1, Math.round((w - 2) / 4)), xs = [a, a + 1, ...Array.from({ length: n - 1 }, (_, i) => a + 1 + (w - 2) * (i + 1) / n), b - 1, b], up = (x) => (x === a || x === b ? u : 0);
  for (let i = 0; i + 1 < xs.length; i++) { const p = xs[i], q = xs[i + 1]; s.both([p, y + up(p), d], [q, y + up(q), d], [q, y + h, 0], [p, y + h, 0], tile); if (s.full) s.quad([p, y + up(p) - 0.14, d], [q, y + up(q) - 0.14, d], [q, y + up(q), d], [p, y + up(p), d], pal['#a81f1d']); }
  if (s.full) for (let x = a + 1; x < b - 0.9; x += 1.1) s.box(x, y - 0.12, d * 0.45, 0.14, 0.14, d * 0.9, pal['#c8322a']);
  s.box(0, y + h - 0.05, 0.1, w * 0.98, 0.16, 0.2, pal['#c98a24']);
};
/** Chinatown's: a balcony of painted rails, lanterns under it, perhaps a small roof of glazed tiles over it. */
const balcony = (w, y, c, post, roof) => (s) => {
  const a = -w / 2, b = w / 2, d = 1.15, m = Math.max(1, Math.round(w / 0.9)); s.box(0, y - 0.14, d / 2, w, 0.16, d, c);
  if (!s.full) s.both([a, y, d], [b, y, d], [b, y + 0.9, d], [a, y + 0.9, d], post);
  else {
    bar(s, [a, y + 0.98, d], [b, y + 0.98, d], 0.05, post); bar(s, [a, y + 0.16, d], [b, y + 0.16, d], 0.03, post);
    for (let i = 0; i < m; i++) { const x0 = a + w * i / m, x1 = a + w * (i + 1) / m; bar(s, [x0, y + 0.16, d], [x1, y + 0.95, d], 0.025, post); bar(s, [x1, y + 0.16, d], [x0, y + 0.95, d], 0.025, post); s.box(x0, y, d, 0.08, roof ? 2.5 : 1.05, 0.08, c); lantern(s, a + w * (i + 0.5) / m, y - 0.75, d * 0.8, 0.26); }
    s.box(b, y, d, 0.08, roof ? 2.5 : 1.05, 0.08, c); for (const x of [a, b]) bar(s, [x, y + 0.98, 0], [x, y + 0.98, d], 0.05, post);
  }
  if (roof) eaves(s, w + 0.7, y + 2.45, 0.95, roof);
};
const picture = (n, w, h, y) => (s) => { s.quad([-w / 2, y, 0.06], [w / 2, y, 0.06], [w / 2, y + h, 0.06], [-w / 2, y + h, 0.06], n); };
const flag = (c, y) => (s) => { bar(s, [0, y, 0.05], [0, y + 1.3, 1.9], 0.035, pal['#b8bcc0']); s.both([0, y + 0.35, 0.75], [0, y - 0.35, 1.75], [0, y + 1.2, 1.8], [0, y + 0.72, 1.0], c); };
/** A hotel's canopy over the pavement, with its lamps under it. */
const canopy = (w, c, trim) => (s) => { s.box(0, 2.75, 1.3, w, 0.5, 2.5, c, pal['#33383a'], c); if (s.full) { s.box(0, 2.68, 1.3, w + 0.1, 0.08, 2.6, trim); for (const x of [-1, 1]) bar(s, [x * w * 0.42, 3.25, 2.3], [x * w * 0.42, 4.6, 0.05], 0.03, pal['#33383a']); for (const x of [-0.6, 0, 0.6]) s.box(x * w * 0.5, 2.6, 1.6, 0.18, 0.06, 0.18, pal['#ffcf80']); } };
/** A water tank: staves and hoops on a steel frame, a low cone over it. */
const tank = (s) => {
  const c = pal['#33383a'], n = s.full ? 12 : 7;
  if (s.full) { for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x, 0, z, 0.16, 1.9, 0.16, c); for (const z of [-1, 1]) { bar(s, [-1, 0.1, z], [1, 1.8, z], 0.04, c); bar(s, [1, 0.1, z], [-1, 1.8, z], 0.04, c); } }
  s.box(0, 1.9, 0, 2.6, 0.16, 2.6, c).cyl(0, 2.06, 0, 1.45, 2.7, n, 'plank', 'dark', 1.4).cyl(0, 4.76, 0, 1.55, 0.75, n, pal['#5a5f60'], 'dark', 0.08);
  if (s.full) { s.box(1.55, 0, 0, 0.06, 4.6, 0.36, c); s.cyl(0, 0, 0, 0.12, 1.9, 5, 'rust', 'dark'); }
};
/** Builders' scaffolding in its green net. */
const scaffold = (w, h) => (s) => {
  const n = Math.max(1, Math.round(w / 2.4)), f = Math.max(1, Math.floor(h / 2.1)), d = 1.3, c = pal['#8d9290']; s.both([-w / 2, 2.4, d + 0.05], [w / 2, 2.4, d + 0.05], [w / 2, h, d + 0.05], [-w / 2, h, d + 0.05], 'net'); if (!s.full) return;
  for (let i = 0; i <= n; i++) for (const z of [0.2, d]) s.box(-w / 2 + w * i / n, 0, z, 0.07, h, 0.07, c);
  for (let k = 1; k <= f; k++) s.box(0, k * 2.1 + 0.3, d / 2 + 0.1, w, 0.06, d, 'wood');
  s.box(0, 2.35, d / 2 + 0.3, w + 0.4, 0.14, d + 0.7, 'wood');
};
const dock = (s) => { s.quad([-1.7, 0, 0.09], [1.7, 0, 0.09], [1.7, 2.9, 0.09], [-1.7, 2.9, 0.09], 'rollup'); if (s.full) s.box(0, 2.9, 0.18, 3.8, 0.14, 0.34, pal['#33383a']).box(-1.85, 0, 0.3, 0.18, 0.8, 0.18, pal['#e8b92e']).box(1.85, 0, 0.3, 0.18, 0.8, 0.18, pal['#e8b92e']); };
const stall = (w) => (s) => { if (s.full) for (const x of [-0.27, 0.27]) s.box(x * w, 0, 0.62, w * 0.42, 0.62, 0.8, 'wood', 'crates'); };

// ---- what goes where
const IRON = pal['#22302c'], pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
const CHINA = { chinese: 'c_food', food: 'c_food', noodle: 'c_noodle', market: 'c_market', produce: 'c_market', super: 'c_market', seamarket: 'c_market', butcher: 'c_market', bakery: 'c_bakery', tea: 'c_tea', jewel: 'c_jewel', gifts: 'c_gifts', fashion: 'c_gifts', antiques: 'c_gifts', gallery: 'c_gifts', herbs: 'c_herbs', bank: 'c_bank', shop: 'c_shop', books: 'c_shop', hair: 'c_shop', flowers: 'c_shop' };
const P_ = (...l) => l.map((c) => pal[c] || c);
const AWN = { china: P_('stripeR', 'stripeG', '#a81f1d', '#1d5a3c', '#e8b92e', '#c8322a'), northbeach: P_('stripeG', 'stripeR', '#1d5a3c', '#a81f1d', 'burgundy'), union: P_('#1b1c1e', 'burgundy', '#1d3f7a', '#22302c'), wharf: P_('stripeR', 'stripeB', '#1d3f7a', '#c8322a', '#e8b92e'), tenderloin: P_('burgundy', '#1d5a3c', '#1d3f7a', 'stripeR'), saigon: P_('#1d5a3c', '#e8b92e', '#c8322a'), any: P_('burgundy', '#1d5a3c', '#1d3f7a', '#33383a', 'stripeG', 'stripeB') };
const AWNED = new Set(['cafe', 'food', 'ital', 'pizza', 'bakery', 'market', 'produce', 'flowers', 'deli', 'chinese', 'gifts', 'hair', 'sea', 'liquor', 'sandwich', 'laundry', 'cleaners', 'tea', 'herbs', 'seamarket', 'butcher', 'viet', 'thai', 'icecream', 'jewel', 'hotel']);
// where a street of shops has more of them than the map knows, and of what kind
const MORE = { china: ['gifts', 'market', 'jewel', 'chinese', 'tea', 'gifts', 'bakery', 'herbs'], northbeach: ['cafe', 'ital', 'bakery', 'bar', 'pizza', 'deli'], tenderloin: ['market', 'liquor', 'laundry', 'food', 'cafe', 'vacant', 'hair'], saigon: ['viet', 'market', 'jewel', 'viet', 'hair'], union: ['fashion', 'jewel', 'fashion', 'gallery', 'cafe'], polk: ['bar', 'food', 'cafe', 'hair', 'market', 'bikes'], wharf: ['gifts', 'sea', 'candy', 'gifts', 'icecream'], fidi: ['cafe', 'bank', 'food', 'sandwich', 'print', 'optic', 'shoes', 'bar'], soma: ['cafe', 'furniture', 'print', 'food', 'auto', 'bikes'], jackson: ['antiques', 'gallery', 'furniture', 'cafe', 'books'], nob: ['market', 'laundry', 'cafe', 'cleaners'], civic: ['cafe', 'sandwich', 'print', 'auto'] };
const UPRIGHT = { hotel: 'hotel', bar: 'bar', liquor: 'liquor', cafe: 'cafe', pizza: 'pizza', food: 'food', burger: 'food', market: 'market', sea: 'sea', theatre: 'theatre', club: 'club', laundry: 'laundry', books: 'books', viet: 'viet', noodle: 'viet' };
const ESCAPES = { tenderloin: 0.8, saigon: 0.6, nob: 0.5, union: 0.34, northbeach: 0.3, polk: 0.4, soma: 0.3, russian: 0.12, jackson: 0.15, china: 0.5 }, MURALS = { soma: 0.09, northbeach: 0.06, tenderloin: 0.16, china: 0.07, polk: 0.06, saigon: 0.1, jackson: 0.04 }, TANKS = { tenderloin: 0.3, nob: 0.3, union: 0.3, china: 0.12, soma: 0.12, northbeach: 0.1 };

/** A wall that no axis of its house runs along, from one end to the other as one looks at it from the street: what roofKit.js calls a run. */
const slant = ([x0, z0], [x1, z1]) => { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l; return { len: l, yaw: Math.atan2(-uz, ux), street: true, out: () => 0, at: (u, h, z = 0) => new THREE.Vector3((x0 + x1) / 2 + ux * u - uz * z, h, (z0 + z1) / 2 + uz * u + ux * z) }; };
/** Houses known by name: { c: the middle of the house, wall: its slanted front, at: the corner that is meant, r: how far from it a wall may be, draw(tools of the wall, is it the main one) }. */
const NAME = Object.fromEntries(['city', 'vesuvio', 'condor', 'buena', 'tommy', 'umbrella', 'crab', 'rail'].map((k, i) => [k, FAS.named[i].n])), UP = Object.fromEntries(['condor', 'vesuvio', 'joynt', 'cloth0', 'cloth1', 'museum', 'tinhow'].map((k, i) => [k, BLA.named[i].n]));
const NAMED = {
  city_lights_booksellers: { c: [-38.8, -102.9], wall: [[-35.95, -102.2], [-38.75, -104.72]], at: [-38.8, -103], r: 9, draw: (t, main) => {
    t.windows('front0', '#1b1c1e'); if (!main) { t.board('mural3', Math.min(1.8, t.len * 0.7), 0.8, 0.86); return; }
    t.board(NAME.city, Math.min(3.4, t.len * 0.86), 0.32, 0.6); const n = Math.max(3, Math.floor(t.len / 0.75)); for (let i = 0; i < n; i++) t.board(UP['cloth' + i % 2], 0.24, 0.86, 1.06, ((i + 0.5) / n - 0.5) * t.len * 0.92);
  } },
  vesuvio: { c: [-32.5, -94.5], wall: [[-26.14, -92.77], [-32.74, -98.6]], at: [-32.5, -94.5], r: 14, draw: (t, main) => { t.windows('front2', '#c98a24'); t.board('stained', Math.min(2.6, t.len * 0.8), 0.24, 0.6); if (main) { t.board(NAME.vesuvio, Math.min(2.2, t.len * 0.7), 0.36, 0.9); t.upright(UP.vesuvio, 5.4, 0.36); } } },
  europa_hotel: { c: [-38.9, -116.9], at: [-32, -112], r: 9, draw: (t, main) => { t.windows('front3', '#1b1c1e'); t.board(NAME.condor, Math.min(2.4, t.len * 0.7), 0.42, 0.62); if (main) t.upright(UP.condor, 7.6, 0.3); } },
  block_b334: { c: [-287.8, -291.9], at: [-286.7, -300.1], r: 6, draw: (t, main) => { t.windows('front0', '#22302c'); if (main) { t.board(NAME.buena, Math.min(2.6, t.len * 0.7), 0.44, 0.64); t.shade('#1d5a3c'); } } },
  tang_fat_enterprises_company: { c: [-63.2, -114.8], wall: [[-58.55, -110.8], [-59.2, -115.0]], at: [-56, -113], r: 7, keep: true, draw: (t, main) => { if (main) t.board('jazz', 3.9, 1.4, 0.72); } }, // (Broadway's jazz players, over the shops)
  block_b280: { c: [-205.1, -344.3], at: [-199.6, -344], r: 5, keep: true, draw: (t, main) => { if (main) t.board(NAME.crab, 1.8, 0.32, 1.0); } },
  block_b330: { c: [-297.2, -294.8], at: [-294, -297], r: 5, keep: true, draw: (t, main) => { if (main) t.board(NAME.umbrella, 1.9, 0.34, 0.98); } },
  // (the gate of the first housing built for Chinatown's people: red posts, a carved beam, a tiled roof; a mural beside it)
  central_ping_yuen: { c: [-55.4, -79.2], at: [-55.4, -83], r: 12, keep: true, draw: (t, main) => { if (main) { t.gate(0); t.board('mural3', 2.4, 1.0, 1.0, -t.len * 0.3); } } },
  // (the Railway Museum, in the ground floor of the hotel at Steuart Street and Don Chee Way: glass doors in the brick over a foot of rough
  //  stone, the painted board beside them, an old semaphore of Market Street, its name down the corner)
  '1_hotel_san_francisco': { c: [197.42, -15.26], at: [193.8, -11.7], r: 4.5, keep: true, draw: (t, main) => {
    if (!main) return; t.hold(-t.len / 2, -t.len / 2 + 2.3); const u = -t.len * 0.5 + 0.95, F = pal['#33383a'], S = pal['#d8cfba'];
    t.put((q) => { q.quad([-1.7, 0, 0.1], [1.7, 0, 0.1], [1.7, 3.1, 0.1], [-1.7, 3.1, 0.1], 'front0'); for (const x of [-1.75, 0, 1.75]) q.box(x, 0, 0.12, 0.1, 3.2, 0.12, F); q.box(0, 2.35, 0.12, 3.5, 0.08, 0.12, F).box(0, 3.1, 0.12, 3.7, 0.14, 0.2, F); for (const x of [-2.5, 2.9]) q.box(x, 0, 0.1, x < 0 ? 1.2 : 2.0, 1.1, 0.22, S);
      q.cyl(1.95, 0, 0.75, 0.13, 1.5, 7, pal['#2f8a5c'], pal['#2f8a5c']).box(1.95, 1.5, 0.75, 0.34, 0.9, 0.3, pal['#e8b92e']).box(1.95, 1.62, 0.92, 0.2, 0.2, 0.06, pal['#2f8a5c']).box(1.95, 2.06, 0.92, 0.2, 0.2, 0.06, pal['#c8322a']); }, u, 0);
    t.board(NAME.rail, 1.5, 0.24, 0.68, u + 0.1); t.upright(UP.museum, 5.6, 0.9, -t.len * 0.5 + 0.12);
  } },
  rose_pak_station: { c: [-68.15, -36.29], at: [-67, -36.5], r: 7, draw: () => {} }, // (no shops and no fruit before the station's glass)
  // (Waverly Place's oldest temple, three flights up: the red board with its name, the painted balcony, the flags on the roof)
  b1429: { c: [-48.72, -39.44], at: [-45.6, -39.9], r: 3.4, keep: true, draw: (t, main) => {
    if (!main) return; const w = Math.min(4.2, t.len * 0.8) / 0.2; t.put(balcony(w, 10.2, pal['#2f8a5c'], pal['#e8b92e'], 'tile'), 0, 0); t.put(balcony(w, 6.6, pal['#a81f1d'], pal['#e8b92e'], null), 0, 0); t.upright(UP.tinhow, 6, 1.0, -t.len * 0.36); for (const x of [-1, 1]) t.put(flag(pal[x < 0 ? '#c8322a' : '#e8b92e'], 0), x * w * 0.07, 2.75);
  } },
  b2289: { c: [-303.9, 169.2], at: [-303.9, 169.2], r: 9, draw: (t, main) => { t.windows('front1', '#1d3f7a'); t.board(NAME.tommy, Math.min(2.6, t.len * 0.8), 0.46, 0.6); t.board('mural2', t.len * 0.86, 0.7, 1.12); if (main) t.upright(UP.joynt, 5.2, 0.42); } },
};

/** The city's fronts for one run. J: sf_streets.json; walk(x, z): on a pavement or in a street. */
export function sfTown(J, walk) {
  _words = J.words || {};
  const CELL = 8, key = (i, k) => i * 4096 + k; let cells = new Map(), claimed = new Set(), tally = {};
  const begin = () => {
    cells = new Map(); claimed = new Set(); tally = { shops: 0, escapes: 0, tanks: 0, signs: 0 };
    for (const k in J.shops) for (const [x, z] of J.shops[k]) { const c = key(Math.floor(x / CELL), Math.floor(z / CELL)); let l = cells.get(c); if (!l) cells.set(c, l = []); l.push({ k, x, z }); }
  };
  const shopsIn = (b) => {
    const out = [], o = b.obb, hw = o ? o.hw : b.w / 2, hd = o ? o.hd : b.d / 2, c = o ? o.c : 1, s = o ? o.s : 0, r = Math.hypot(hw, hd) + 1.4;
    for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let k = Math.floor((b.z - r) / CELL); k <= Math.floor((b.z + r) / CELL); k++) for (const q of cells.get(key(i, k)) || []) {
      if (claimed.has(q)) continue;
      const dx = q.x - b.x, dz = q.z - b.z; if (Math.abs(dx * c - dz * s) < hw + 1.3 && Math.abs(dx * s + dz * c) < hd + 1.3) out.push(q);
    }
    return out;
  };
  /** q: one placed model (roofKit.js siteOf). */
  const dress = (q) => {
    const { b, rnd, runs } = q, Q = quarterAt(b.x, b.z), at = (r, u, h, z) => r.at(u, h, z).clone();
    for (const r of runs) { let n = 0; for (const u of [-0.36, 0, 0.36]) for (const d of [0.5, 1.1, 1.8]) { const p = at(r, u * r.len, 0.1, d); if (walk(p.x, p.z, 0) || (d < 1.2 && walk(p.x, p.z, 0.4) && q.open(p.x, p.z))) { n++; break; } } r.street = n > 1; } // (on a street when there is pavement before most of it)
    const old = !/glass|modern|tower|office|midrise|center|plaza|garage|parking/.test(q.url), lodging = /hotel|inn\b|residence|apartment|rooms|house/.test(q.url), hotel = /hotel|_inn\b/.test(q.url);
    if (b.h > 3 && b.h < 16 && old && rnd() < (TANKS[Q] || 0)) { const p = q.roof(0.8, 0.8, 10); if (p) { q.add(tank, p, rnd() * TAU, true, 1.25); tally.tanks++; } }
    if (q.roofOnly || b.h < 1.2 || b.h > 60) return;
    // ---- the shops the map has here, each on the run of wall it is nearest to
    const front = runs.filter((r) => r.street), has = new Map(), spec = Object.values(NAMED).find((s) => Math.abs(s.c[0] - b.x) < 0.7 && Math.abs(s.c[1] - b.z) < 0.7);
    if (!front.length && !spec) return;
    for (const s of shopsIn(b)) {
      let best = null;
      for (const r of front) {
        const o = at(r, 0, 0.1), e = at(r, 1, 0.1), dx = e.x - o.x, dz = e.z - o.z, u = (s.x - o.x) * dx + (s.z - o.z) * dz, d = Math.abs((s.z - o.z) * dx - (s.x - o.x) * dz) + Math.max(0, Math.abs(u) - r.len / 2) * 2;
        if (d < 3.4 && (!best || d < best.d)) best = { r, d, u };
      }
      if (!best) continue;
      claimed.add(s); let l = has.get(best.r); if (!l) has.set(best.r, l = []); l.push({ k: s.k, u: best.u });
    }
    const grant = near(GRANT, b.x, b.z) < 7.5, stock = near(STOCKTON, b.x, b.z) < 7.5, alley = near(WAVERLY, b.x, b.z) < 5, col = near(COLUMBUS, b.x, b.z) < 8;
    const busy = q.named && !lodging && Q !== 'union' && Q !== 'fidi' && Q !== 'tenderloin' ? false : grant || stock || col || rnd() < ({ china: 0.55, saigon: 0.7, union: 0.8, tenderloin: 0.8, polk: 0.6, wharf: 0.5, fidi: 0.6, soma: 0.26, jackson: 0.5, nob: 0.2, northbeach: 0.24, civic: 0.12 }[Q] || 0), China = Q === 'china' && (grant || stock || alley || rnd() < 0.55);
    const main = front.reduce((a, r) => (!a || (has.get(r)?.length || 0) * 3 + r.len > (has.get(a)?.length || 0) * 3 + a.len ? r : a), null); // (its best front: where a hotel has its door)
    if (spec) {
      const mine = (spec.keep ? front : runs).filter((r) => { const o = at(r, 0, 0.1), e = at(r, 0, 0.1, 0.7); return q.open(e.x, e.z) && Math.hypot(o.x - spec.at[0], o.z - spec.at[1]) < spec.r; }), lean = spec.wall && slant(...spec.wall), first = lean || mine.reduce((a, r) => (!a || r.len > a.len ? r : a), null); if (lean) mine.push(lean);
      for (const r of mine) {
        r.done = !spec.keep; tally.named = (tally.named || 0) + 1; const over = (u, h) => Math.max(0, r.out(u, h) || 0);
        spec.draw({ len: r.len,
          windows: (pic, c) => { const n = Math.max(1, Math.floor(r.len / 1.15)), w = r.len / n; for (let i = 0; i < n; i++) q.add(shopfront(w / 0.2 - 0.3, pic, null, pal[c]), at(r, (i + 0.5) * w - r.len / 2, 0.012), r.yaw); },
          board: (n, w, h, y, u = 0) => q.add(picture(n, w / 0.2, h / 0.2, 0), at(r, u, y, over(u, y + h / 2) + 0.012), r.yaw, true),
          gate: (u) => q.add((s) => { const red = pal['#a81f1d'], gold = pal['#e8b92e'], green = pal['#2f8a5c']; for (const x of [-5.2, -2.1, 2.1, 5.2]) s.box(x, 0, 1.1, 0.5, Math.abs(x) < 3 ? 6.4 : 4.9, 0.5, red).box(x, 0, 1.1, 0.8, 0.5, 0.8, pal['#d8cfba']); s.box(0, 5.2, 1.1, 4.4, 0.9, 0.3, green, green, 'lattice').box(0, 6.1, 1.1, 5.0, 0.3, 0.5, gold); for (const x of [-3.65, 3.65]) s.box(x, 3.9, 1.1, 3.0, 0.7, 0.3, green, green, 'lattice').box(x, 4.6, 1.1, 3.4, 0.25, 0.5, gold); eaves(s, 5.8, 6.4, 1.1, 'tile', 2.2); }, at(r, u, 0.012), r.yaw, true),
          hold: (from, to) => { r.hold = [from, to]; }, // (no other shop on this stretch)
          put: (fn, u, y) => q.add(fn, at(r, u, y, over(u, y + 0.2) + 0.012), r.yaw, true),
          upright: (n, h, y, u = -r.len * 0.42) => { q.add(blade(n, h, h * 0.27, 0.6, pal['#c98a24']), at(r, u, y + 0.4, over(u, y + 0.6)), r.yaw, true); },
          shade: (c) => q.add(awning(r.len / 0.2 * 0.9, 2.35, 1.35, pal[c], pal[c], 0.42), at(r, 0, 0.012), r.yaw, true) }, r === first);
      }
    }
    for (const r of front) {
      if (r.done) continue;
      const l = (has.get(r) || []).sort((a, c) => a.u - c.u), room = Math.floor((r.len - 0.1) / (China ? 0.82 : 0.95));
      if (busy && MORE[Q]) for (const want = Math.min(room, Math.ceil(r.len / 1.7)); l.length < want;) l.push({ k: pick(MORE[Q], rnd), u: 9 });
      if (hotel && b.h > 1.6 && r === main && !l.some((s) => s.k === 'hotel')) l.push({ k: 'hotel', u: 0 });
      const n = Math.min(l.length, room, 26);
      for (let i = 0; i < n; i++) {
        if (r.hold && r.len * ((i + 1) / n - 0.5) > r.hold[0] && r.len * (i / n - 0.5) < r.hold[1]) continue;
        const wide = r.len / n, w = Math.min(1.62, wide - 0.08) / 0.2, u = -r.len / 2 + wide * (i + 0.5), k = l[Math.floor(i * l.length / n)].k, p = at(r, u, 0.012), k2 = China && CHINA[k] ? CHINA[k] : k, sign = pick(FAS[k2] || FAS.shop, rnd), A = AWN[Q] || AWN.any, shut = k === 'vacant' || k === 'auto'; tally.shops++;
        const pic = shut ? (k === 'auto' ? 'rollup' : 'shut') : k === 'produce' || k2 === 'c_market' ? 'front1' : pick(China ? ['front1', 'front1', 'front2', 'front3'] : ['front0', 'front0', 'front2', 'front3'], rnd);
        q.add(shopfront(w, pic, k === 'vacant' ? null : sign.n, China ? pick(P_('#7a1c22', '#1d5a3c', '#c98a24'), rnd) : pal['#33383a']), p, r.yaw, k !== 'vacant');
        if (!shut && AWNED.has(k) && rnd() < 0.72) { const c = Q === 'northbeach' && (k === 'ital' || k === 'cafe') && rnd() < 0.5 ? 'stripeG' : pick(A, rnd); q.add(awning(w * 0.96, 2.35, China ? 1.7 : 1.35, c, c, 0.42), p, r.yaw, true); }
        if (k2 === 'c_market' && w > 2.6) q.add(stall(w), p, r.yaw);
        // a sign that stands out over the pavement
        const kind = China ? 'china' : UPRIGHT[k];
        if (kind && b.h > 1.5 && rnd() < (China ? 0.62 : k === 'hotel' ? 0.95 : k === 'bar' || k === 'club' || k === 'theatre' ? 0.7 : 0.35)) {
          const big = (k === 'hotel' && b.h > 3) || (China && b.h > 2.6 && rnd() < 0.5), h = big ? 6.4 : China ? 4.4 : 3.6, v = u - wide * 0.42, e = r.out(v, 0.9 + h * 0.1);
          if (e !== null && Math.abs(e) < 0.5) { q.add(blade(pick(BLA[kind], rnd).n, h, h * 0.27, 0.6, China ? pal['#c98a24'] : pal['#33383a']), at(r, v, 0.72, Math.max(0, e)), r.yaw, true); tally.signs++; }
        }
        if (k === 'hotel' && (Q === 'union' || Q === 'nob' || Q === 'fidi') && w > 3) {
          q.add(canopy(Math.min(5, w * 0.7), pick(P_('#22302c', '#7a1c22', '#1d3f7a'), rnd), pal['#c98a24']), p, r.yaw, true);
          if (b.h > 2.6) for (const f of [-1, 1]) q.add(flag(pick(P_('#1d3f7a', '#a81f1d', '#1d5a3c'), rnd), 4.6), at(r, u + f * 0.5, 0.012), r.yaw, true);
        }
      }
      // ---- over the shops
      const flush = (u, w, h0, h1) => { for (const h of [h0, (h0 + h1) / 2, h1]) for (const e of [-w / 2, 0, w / 2]) { const o = r.out(u + e, h); if (o === null || Math.abs(o) > 0.07) return false; } return true; };
      if (China && b.h > 1.7) {
        const w = Math.min(r.len - 0.12, 2.6), y = 0.96, c = pick(P_('#1d5a3c', '#c8322a', '#2f8f8a', '#e8b92e', '#a81f1d'), rnd), post = pick(P_('#e8b92e', '#59b8a8', '#c8322a', '#2f8a5c'), rnd), tile = rnd() < 0.75 ? 'tile' : 'tileY'; let used = 0;
        const m = Math.max(1, Math.round(r.len / 4.2));
        if (w > 0.9 && b.h < 14) for (let i = 0; i < m; i++) if (rnd() < (grant || alley ? 0.8 : 0.4)) { const u = r.len * ((i + 0.5) / m - 0.5); for (let f = 0; f < (alley ? 3 : 2) && y + f * 0.66 + 0.5 < b.h; f++) { const h = y + f * 0.66, o = r.out(u, h + 0.1); if (o === null || Math.abs(o) > 0.3) break; q.add(balcony(w / 0.2, 0, c, post, f === 0 && b.h > 2.6 && rnd() < 0.3 ? tile : null), at(r, u, h, Math.max(0, o)), r.yaw, true); used++; } }
        // (the eaves along its top, where the wall goes up to it)
        if (b.h < 14 && rnd() < (grant ? 0.75 : 0.42)) { let h = b.h * 0.97; for (let i = 0; i < 6 && r.out(0, h) === null; i++) h -= 0.16; const o = r.out(0, h); if (o !== null && Math.abs(o) < 0.4 && h > 1.5) q.add((s) => eaves(s, r.len / 0.2 + 0.8, -0.5, 1.0, tile, 1.7), at(r, 0, h, Math.max(0, o)), r.yaw, true); }
        if (!used && b.h > 2.6 && r.len > 1.2 && rnd() < 0.4) { q.add(escape(Math.min(4, Math.floor((b.h - 1.1) / 0.66)), 0, 3.3, 3.4, IRON), at(r, 0, 1.36, Math.max(0, r.out(0, 1.4) || 0)), r.yaw, true); tally.escapes++; }
        if (grant && rnd() < 0.3 && b.h > 2.2) q.add(flag(pick(P_('#c8322a', '#e8b92e'), rnd), 6), at(r, r.len * 0.3, 0.012), r.yaw, true);
      } else if (b.h > 2.5 && b.h < 11 && old && r.len > 1.5 && rnd() < (q.named && !lodging ? 0 : (ESCAPES[Q] || 0) + (lodging ? 0.2 : 0))) {
        // the fire escape: where the wall runs flat for as high as it goes
        const most = Math.min(6, Math.floor((b.h - 1.0) / 0.66));
        const N = Math.max(1, Math.round(r.len / (Q === 'tenderloin' || Q === 'nob' ? 3.9 : 5.5))), L = r.len / N;
        for (let i = 0; i < N; i++) for (const e of [0, 0.25, -0.25, 0.36, -0.36]) {
          const u = r.len * ((i + 0.5) / N - 0.5) + e * L; if (Math.abs(u) + 0.36 > r.len / 2) continue;
          const o = r.out(u, 1.36); if (o === null || Math.abs(o) > 0.3) continue;
          let m = most; for (; m > 1; m--) { const t = r.out(u, 1.36 + (m - 1) * 0.66); if (t !== null && Math.abs(t - o) < 0.1) break; }
          if (m < Math.min(2, most) || m < 1) continue;
          q.add(escape(m, 0, 3.3, 3.2, IRON), at(r, u, 1.36, Math.max(0, o)), r.yaw, true); tally.escapes++; break;
        }
      }
      if (Q === 'soma' && !n && r.len > 1.3 && b.h < 6 && rnd() < 0.5) { const m = Math.min(4, Math.floor(r.len / 1.1)); for (let i = 0; i < m; i++) { const u = -r.len / 2 + r.len * (i + 0.5) / m; if (flush(u, 0.6, 0.12, 0.5)) q.add(dock, at(r, u, 0.012), r.yaw); } }
      if (Q !== 'fidi' && Q !== 'china' && b.h > 3 && b.h < 14 && r.len > 1.6 && rnd() < 0.012) q.add(scaffold(Math.min(r.len / 0.2 - 0.4, 16), b.h / 0.2 * 0.92), at(r, 0, 0.012), r.yaw, true);
    }
    // ---- the blind sides: murals, old advertisements
    if (b.h > 1.6 && b.h < 9) for (const r of runs) {
      if ((r.street && has.size) || r.len < 1.7 || rnd() > (MURALS[Q] || 0)) continue;
      const w = Math.min(r.len * 0.86, 3.4), h = Math.min(w * 0.5, b.h * 0.6), y = b.h * 0.9 - h, p = at(r, 0, 0.1, 0.8); let ok = q.open(p.x, p.z);
      for (const v of [y + 0.05, y + h - 0.05]) for (const e of [-0.45, 0, 0.45]) { const o = r.out(e * w, v); if (o === null || Math.abs(o) > 0.05) ok = false; }
      if (ok) q.add(picture((Q === 'tenderloin' || (Q === 'soma' && rnd() < 0.5) ? 'ghost' : 'mural') + Math.floor(rnd() * 3), w / 0.2, h / 0.2, 0), at(r, 0, y), r.yaw, true);
    }
  };
  return { sheet: [2048, 2048], regions, paint, begin, dress, get tally() { return tally; } };
}
