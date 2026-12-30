// What Washington's great buildings are built with here (dcBuildings.js and the files it takes them from): walls with real openings,
// columns that stand free of them, entablatures, pediments, domes, hipped roofs, steps, flags and lettering.
//
// All of it is one picture (drawn on a canvas as the city loads: stones, bricks, roofings, window by window) and one material, so a
// building is one mesh and one draw, and a district far off is one more. Units: .2 u a metre, as the map's. +X east, -Z north, y up.
//
// A plan is a ring of [x, z] going round anticlockwise as seen from above (the layout's way); a court in it goes the other way.
import * as THREE from 'three';
import { isMobile } from '../quality.js';

// ---------------------------------------------------------------- the picture
const PW = 2048, PH = 4096, K = isMobile ? 0.5 : 1;   // (its own measure; phones draw it at half)
const PU = 64;                                        // of it to a unit along a wall
/** Its bands: [top, height]. A wall's band is as high as the building, dirt at its foot and rain below its cornice. */
const BAND = {
  marble: [0, 128], pink: [128, 128], lime: [256, 128], granite: [384, 128], concrete: [512, 128], white: [640, 64], cream: [704, 64],
  buff: [768, 128], sand: [896, 128], brick: [1024, 128], brown: [1152, 64], tanbrick: [1216, 64],
  blue: [1280, 64], dark: [1344, 64], pale: [1408, 64], bronze: [1472, 64], // glass by the storey: mullions, a spandrel at its foot
  tile: [1536, 64], copper: [1600, 64], slate: [1664, 64], lead: [1728, 64],
  pics: [1792, 128], pics2: [1920, 128],
  fluteM: [2048, 16], fluteP: [2064, 16], fluteL: [2080, 16], fluteG: [2096, 16], dentM: [2112, 16], dentP: [2128, 16], dentL: [2144, 16], dentG: [2160, 16],
  cells: [2176, 128], text: [2304, 256],
  pics3: [2560, 128], pics4: [2688, 128], words: [2816, 1280], // (the streets': more pictures; the names over shops, on signs and platforms, written as they are asked for: words())
};
// (a third brighter in the material than in the picture: the look layer draws every albedo toward the middle, and white marble came out grey)
export const GAIN = 1.42;
const STONE = { marble: '#eeebe4', pink: '#dfcfc4', lime: '#cfc8ba', granite: '#c6c4be', concrete: '#aaa498', white: '#efeeea', cream: '#e3dabd', buff: '#c2a988', sand: '#765848', brick: '#7f5144', brown: '#5f4138', tanbrick: '#b0926f' };
/** Pictures of 64 x 128 (two rows of 32), by name. */
/** ...and where the picture of number i begins, from the top: two rows, and two more further down. */
const picY = (i) => (i < 64 ? BAND.pics[0] + Math.floor(i / 32) * 128 : BAND.pics3[0] + Math.floor(i / 32 - 2) * 128);
/** What statues are cast in or cut from: plain fields in the picture (the joints of laid stone are not drawn over those). */
const CAST = { sMarble: '#e9e5dc', sStone: '#cbc5b8', sPink: '#cdb3a5', sBronze: '#50463a', sVerd: '#5a7d6d', sGold: '#caa24a', sSteel: '#868e90', sWhite: '#efeeea' };
const PICS = ['sash', 'sashDark', 'office', 'grid', 'tall', 'steel', 'shop', 'door', 'bronzeDoor', 'glassDoor', 'pane', 'flag', 'dcflag', 'louvre', 'stained', 'clock',
  'storefront', 'grille', 'garage', 'blind', 'aluDoor', 'sign', 'frieze0', 'frieze1', 'frieze2', 'frieze3', 'screenA', 'screenB', 'rose', 'fin', 'wreath', 'shade',
  'seal', 'brickw', 'warm', 'sash2', 'flagRed', 'flagGreen', 'awnRed', 'awnGreen', 'awnBlue', 'marquee', 'pennant', 'art0', 'art1', 'art2', 'neon', 'menu', 'oval', 'fan', 'vent', 'hatch', 'corona', 'wahluck', ...Object.keys(CAST), ...Array(2).fill(''),
  'ballast', 'hazard', 'grate', 'brickwalk'];
/** Lettering: name -> [text, colour, ground]. Plain letters of the building's own name. */
const TEXT = {
  state: ['U.S. DEPARTMENT OF STATE', '#4d4a44', '#c6c4be'],
  willard: ['THE WILLARD', '#d9b878', '#2c2622'], washington: ['HOTEL WASHINGTON', '#e8dcc0', '#3a2620'], ford: ["FORD'S THEATRE", '#5a5248', '#e8e4da'], national: ['THE NATIONAL THEATRE', '#f6e7b0', '#3a1512'],
  warner: ['WARNER', '#ffe9a0', '#8c1c1c'], anthem: ['THE ANTHEM', '#f4f0e6', '#24282c'], arena: ['ARENA STAGE', '#33383c', '#e4e2dc'], spy: ['INTERNATIONAL SPY MUSEUM', '#f2f2f0', '#1b1c20'],
  bible: ['MUSEUM OF THE BIBLE', '#e8dcc4', '#6d3a30'], folger: ['FOLGER SHAKESPEARE LIBRARY', '#8d877b', '#e6e3da'], justice: ['EQUAL JUSTICE UNDER LAW', '#9c978b', '#e9e6de'], canada: ['CANADA', '#5c5a56', '#dcd9d2'],
  fbi: ['J. EDGAR HOOVER F.B.I. BUILDING', '#d9c9a0', '#6f675b'], opo: ['OLD POST OFFICE', '#ddd6c4', '#4c4a46'], mlk: ['MARTIN LUTHER KING JR. MEMORIAL LIBRARY', '#e9e9e6', '#17181a'], renwick: ['DEDICATED TO ART', '#d8c9a8', '#6b4438'],
  corcoran: ['DEDICATED TO ART', '#8d877b', '#e6e3da'], capone: ['CAPITAL ONE ARENA', '#f4f4f2', '#22303e'], archives: ['ARCHIVES OF THE UNITED STATES OF AMERICA', '#9c978b', '#d2ccbf'], postal: ['WASHINGTON CITY POST OFFICE', '#8b887f', '#cbc9c2'],
  union: ['UNION STATION', '#8b887f', '#cbc9c2'], building: ['NATIONAL BUILDING MUSEUM', '#e6d8c0', '#5a332a'], portrait: ['NATIONAL PORTRAIT GALLERY', '#f2efe6', '#7c2f2c'],
  chinatown: ['GALLERY PLACE', '#ffe9a0', '#7c1c1c'], kennedy: ['THE KENNEDY CENTER', '#4a4842', '#e6e3da'], reach: ['REACH', '#4a4a48', '#e8e7e2'], energy: ['DEPARTMENT OF ENERGY', '#4d4a44', '#c3bdb1'], library: ['LIBRARY', '#e9e9e6', '#31404a'],
  fish: ['FISH MARKET', '#f3efe4', '#a02c26'], harman: ['SIDNEY HARMAN HALL', '#f2f2f0', '#33404a'], rubell: ['RUBELL MUSEUM', '#f4f2ec', '#5a2f28'],
 
  nmah: ['NATIONAL MUSEUM OF AMERICAN HISTORY', '#7d776b', '#cfc9bc'], nasm: ['NATIONAL AIR AND SPACE MUSEUM', '#3a3f43', '#dfe0dc'], arts: ['NATIONAL MUSEUM', '#d8c9a8', '#6b3f34'], labor: ['DEPARTMENT OF LABOR', '#4f4a42', '#cfc6b6'],
  oas: ['PAN AMERICAN UNION', '#8d877b', '#e6e3da'], usip: ['UNITED STATES INSTITUTE OF PEACE', '#6a5f4a', '#d2bf98'], tax: ['UNITED STATES TAX COURT', '#3a3d3f', '#b9bab7'],
};
const _text = new Map();
let _mat = null;

function rng(seed) { let t = seed; return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** A colour of the picture for the colour it is to have (GAIN undone, in linear light; the lightest stones a third lighter still, for what the look layer takes off them). */
const under = (h) => { const lin = (v) => { v /= 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, out = (v) => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); const L = rgb(h).reduce((s, v, i) => s + lin(v) * [0.21, 0.72, 0.07][i], 0), lift = 1 + 0.38 * Math.max(0, Math.min(1, (L - 0.35) / 0.4)); return '#' + rgb(h).map((v) => out(Math.min(1, lin(v) * lift / GAIN)).toString(16).padStart(2, '0')).join(''); };
const mixc = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

const _cells = new Map();
let _g = null, _tex = null;
/** The cell of a plain colour (0xrrggbb): 16 x 16 of the picture. */
function cell(c) {
  let i = _cells.get(c);
  if (i === undefined) {
    material(); _cells.set(c, i = _cells.size);
    _g.fillStyle = under('#' + c.toString(16).padStart(6, '0')); _g.fillRect((i % 128) * 16, BAND.cells[0] + Math.floor(i / 128) * 16, 16, 16); _tex.needsUpdate = true;
  }
  return i;
}

function draw(g) {
  const R = rng(1901);
  const wrap = (x, w, f) => { f(x); if (x + w > PW) f(x - PW); };
  // ---- the stones: blotches, streaks of rain from the top, dirt at the foot
  const wall = (name, o = {}) => {
    const [y0, h] = BAND[name], c = STONE[name], n = o.n ?? 260, a = o.a ?? 0.05;
    g.save(); g.beginPath(); g.rect(0, y0, PW, h); g.clip();
    g.fillStyle = under(c); g.fillRect(0, y0, PW, h);
    for (let i = 0; i < n; i++) { const x = R() * PW, w = 20 + R() * 150, hh = 6 + R() * 40, y = y0 + R() * h; g.fillStyle = under(mixc(c, R() < 0.5 ? '#000000' : '#ffffff', 0.35)); g.globalAlpha = a * (0.4 + R()); wrap(x, w, (q) => { g.beginPath(); g.ellipse(q, y, w / 2, hh / 2, 0, 0, 7); g.fill(); }); }
    for (let i = 0; i < n * 1.4; i++) { const x = R() * PW, w = 1 + R() * 5, l = h * (0.15 + R() * 0.7); g.globalAlpha = (o.rain ?? 0.07) * R(); g.fillStyle = under(o.streak || mixc(c, '#3a342c', 0.7)); wrap(x, w, (q) => g.fillRect(q, y0, w, l)); }
    if (o.boards) for (let x = 0; x < PW; x += 6) { g.globalAlpha = 0.05 + R() * 0.09; g.fillStyle = R() < 0.6 ? '#40382e' : '#fff4e0'; g.fillRect(x, y0, 1 + R() * 2, h); }
    g.globalAlpha = 1; const f = g.createLinearGradient(0, y0 + h * 0.86, 0, y0 + h); f.addColorStop(0, 'rgba(50,42,34,0)'); f.addColorStop(1, `rgba(50,42,34,${o.foot ?? 0.16})`); g.fillStyle = f; g.fillRect(0, y0 + h * 0.86, PW, h * 0.14);
    g.restore();
  };
  wall('marble', { a: 0.035, rain: 0.045, foot: 0.1 }); wall('pink', { a: 0.05 }); wall('lime', { a: 0.05 }); wall('granite', { a: 0.05, rain: 0.09 }); wall('concrete', { a: 0.06, rain: 0.14, boards: true });
  wall('white', { a: 0.025, rain: 0.04, foot: 0.08, n: 140 }); wall('cream', { a: 0.03, rain: 0.05, foot: 0.1, n: 140 }); wall('buff', { a: 0.08 }); wall('sand', { a: 0.1 }); wall('brick', { a: 0.09 }); wall('brown', { a: 0.09 }); wall('tanbrick', { a: 0.07 });
  // ---- glass by the storey: panes a third to two thirds of a unit wide, a spandrel at the storey's foot
  for (const [name, glass, frame, span, w, lit] of [['blue', '#5b7f98', '#c9d2d6', '#3e5a6c', 20, 0.16], ['dark', '#2f3a42', '#6a6e70', '#23282c', 22, 0.2], ['pale', '#8fa9ae', '#e6e8e6', '#c3c9c8', 24, 0.14], ['bronze', '#3f362c', '#5b4a38', '#352c24', 22, 0.2]]) {
    const [y0, h] = BAND[name];
    for (let x = 0; x < PW; x += w) {
      const f = g.createLinearGradient(0, y0, 0, y0 + h); f.addColorStop(0, under(mixc(glass, '#ffffff', 0.12 + R() * 0.1))); f.addColorStop(1, under(mixc(glass, '#101820', 0.15 + R() * 0.2))); g.fillStyle = f; g.fillRect(x, y0, w, h);
      if (R() < lit) { g.fillStyle = under(mixc(glass, '#e8e0cc', 0.4)); g.fillRect(x, y0, w, h * (0.2 + R() * 0.4)); }
    }
    g.fillStyle = under(span); g.fillRect(0, y0 + h - 14, PW, 14); g.fillStyle = under(frame); for (let x = 0; x < PW; x += w) g.fillRect(x, y0, 2, h); g.fillRect(0, y0 + h - 16, PW, 2); g.fillRect(0, y0, PW, 2);
  }
  // ---- roofs
  const roof = (name, c, step, f) => { const [y0, h] = BAND[name]; g.fillStyle = under(c); g.fillRect(0, y0, PW, h); for (let i = 0; i < 300; i++) { g.globalAlpha = 0.07 * R(); g.fillStyle = R() < 0.5 ? '#000' : '#fff'; const x = R() * PW, w = 10 + R() * 90; wrap(x, w, (q) => g.fillRect(q, y0 + R() * h, w, 3 + R() * 14)); } g.globalAlpha = 1; for (let x = 0; x < PW; x += step) f(x, y0, h); };
  roof('tile', '#6a4038', 8, (x, y0, h) => { g.fillStyle = 'rgba(40,10,6,.34)'; g.fillRect(x, y0, 2, h); g.fillStyle = 'rgba(255,190,160,.16)'; g.fillRect(x + 4, y0, 2, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(40,10,6,.16)'; g.fillRect(x, y0 + y, 8, 1); } });
  roof('copper', '#9db5a5', 32, (x, y0, h) => { g.fillStyle = 'rgba(40,70,60,.4)'; g.fillRect(x, y0, 2, h); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2, y0, 1, h); });
  roof('slate', '#62605c', 12, (x, y0, h) => { for (let y = 0; y < h; y += 8) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,250,240,.05)'; g.fillRect(x + (y / 8 % 2) * 6, y0 + y, 11, 7); } });
  roof('lead', '#8f9696', 40, (x, y0, h) => { g.fillStyle = 'rgba(20,26,30,.3)'; g.fillRect(x, y0, 2, h); });
  // ---- pictures
  const at = (name, f) => { const i = PICS.indexOf(name), x = (i % 32) * 64, y = picY(i); g.save(); g.beginPath(); g.rect(x, y, 64, 128); g.clip(); g.translate(x, y); f(g); g.restore(); };
  const fill = (c, x = 0, y = 0, w = 64, h = 128) => { g.fillStyle = c[0] === '#' ? under(c) : c; g.fillRect(x, y, w, h); };
  const glass = (a = '#46545e', b = '#1c242a') => { const f = g.createLinearGradient(0, 0, 20, 128); f.addColorStop(0, under(a)); f.addColorStop(1, under(b)); g.fillStyle = f; g.fillRect(0, 0, 64, 128); };
  const bars = (c, nx, ny, t = 2, e = 4) => { for (let i = 0; i <= nx; i++) fill(c, i === 0 ? 0 : i === nx ? 64 - e : 64 * i / nx - t / 2, 0, i % nx ? t : e, 128); for (let i = 0; i <= ny; i++) fill(c, 0, i === 0 ? 0 : i === ny ? 128 - e : 128 * i / ny - t / 2, 64, i % ny ? t : e); };
  at('sash', () => { glass(); fill('#cdc6b4', 0, 0, 64, 34); bars('#e9e6dd', 3, 4); fill('#e9e6dd', 0, 62, 64, 5); }); at('sash2', () => { glass('#3c4850', '#1a2026'); fill('#b9b3a4', 0, 0, 64, 58); bars('#e4e1d8', 2, 2, 3); });
  at('sashDark', () => { glass(); fill('#8f897b', 0, 0, 64, 26); bars('#2c2f30', 2, 4); fill('#2c2f30', 0, 62, 64, 5); }); at('office', () => { glass('#55656f', '#20282e'); fill('#a5a294', 0, 0, 64, 40); bars('#3a3f42', 1, 1, 2, 3); fill('#3a3f42', 0, 96, 64, 3); });
  at('grid', () => { glass('#4b5a62', '#222a30'); bars('#6b6a62', 4, 8, 2, 3); }); at('tall', () => { glass('#46545e', '#182026'); bars('#5a574c', 3, 7, 3, 4); }); at('steel', () => { glass('#6d7f86', '#33404a'); bars('#30383a', 5, 9, 2, 3); });
  at('shop', () => { glass('#6b6a5c', '#3a362e'); fill('#d9c08a', 6, 30, 52, 40); for (let i = 0; i < 9; i++) fill(['#a83c32', '#33566e', '#d8d2c0', '#4a6a4a'][i % 4], 8 + i * 5.6, 60 + (i * 7) % 18, 4, 40); fill('#25282a', 0, 0, 64, 10); bars('#2c2f31', 2, 1, 2, 3); fill('#55504a', 0, 118, 64, 10); });
  at('storefront', () => { glass('#4d5c64', '#1e262b'); fill('#6f6a58', 4, 40, 26, 70); fill('#54606a', 34, 50, 24, 62); bars('#77797a', 2, 1, 2, 3); fill('#77797a', 0, 26, 64, 3); });
  at('door', () => { fill('#5a3a28'); for (const x of [4, 34]) for (const [y, h] of [[8, 34], [48, 30], [84, 36]]) { fill('#432a1c', x, y, 26, h); fill('#6d4a34', x + 2, y + 2, 22, h - 4); } fill('#1c120c', 31, 0, 2, 128); }); at('bronzeDoor', () => { fill('#4c4232'); for (const x of [4, 34]) for (let k = 0; k < 4; k++) { fill('#352d21', x, 5 + k * 31, 26, 27); fill('#6a5b43', x + 3, 8 + k * 31, 20, 21); fill('#463c2c', x + 8, 13 + k * 31, 10, 11); } fill('#1d1812', 31, 0, 2, 128); });
  at('aluDoor', () => { fill('#8d9291'); for (const x of [4, 34]) for (let k = 0; k < 5; k++) { fill('#6a706f', x, 4 + k * 25, 26, 21); fill('#a8adab', x + 4, 8 + k * 25, 18, 13); } fill('#3a3f3f', 31, 0, 2, 128); }); at('glassDoor', () => { glass('#5a6a70', '#2a3236'); bars('#a7aaa8', 2, 1, 3, 4); fill('#a7aaa8', 0, 34, 64, 4); fill('#d4d6d4', 24, 70, 3, 24); fill('#d4d6d4', 37, 70, 3, 24); });
  at('pane', () => { glass('#465a66', '#1b242a'); }); at('fin', () => { glass('#7c98a4', '#3a4e5a'); for (let i = 0; i < 8; i++) fill('#d6dad8', i * 8, 0, 2, 128); }); at('louvre', () => { fill('#3c4042'); for (let y = 0; y < 128; y += 8) { fill('#6a6f70', 0, y, 64, 4); } });
  at('stained', () => { fill('#1a1c28'); const c = ['#8a2a34', '#2c4c8c', '#c89a3c', '#3c6a50', '#5a3a78']; for (let y = 0; y < 128; y += 10) for (let x = 0; x < 64; x += 10) { fill(c[Math.floor(R() * 5)], x + 1, y + 1, 8, 8); } fill('#1a1c28', 30, 0, 4, 128); fill('#1a1c28', 0, 60, 64, 4); });
  at('clock', () => { fill('#d6cfbc'); g.fillStyle = under('#f4f0e2'); g.beginPath(); g.ellipse(32, 64, 29, 58, 0, 0, 7); g.fill(); g.strokeStyle = '#1c1a18'; g.lineWidth = 3; g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 3; g.beginPath(); g.moveTo(32 + Math.sin(a) * 21, 64 - Math.cos(a) * 42); g.lineTo(32 + Math.sin(a) * 26, 64 - Math.cos(a) * 52); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(32, 64); g.lineTo(46, 44); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(32, 64); g.lineTo(28, 20); g.stroke(); });
  at('grille', () => { fill('#23282b'); bars('#b9bdbc', 6, 14, 2, 3); for (let y = 0; y < 7; y++) for (let x = 0; x < 3; x++) { g.strokeStyle = under('#b9bdbc'); g.lineWidth = 1.5; g.strokeRect(x * 21.3 + 5, y * 18.3 + 5, 11, 8); } }); at('garage', () => { fill('#8f8f8a'); for (let y = 0; y < 128; y += 16) fill('#6d6d69', 0, y, 64, 2); }); at('blind', () => { fill('#b9b4a6'); for (let y = 0; y < 128; y += 4) fill('#9d988a', 0, y, 64, 1); bars('#8a8678', 1, 1, 1, 3); });
  at('sign', () => { fill('#8c1c1c'); bars('#e8c860', 1, 1, 1, 4); for (let y = 0; y < 5; y++) fill('#ffe9a0', 20, 12 + y * 22, 24, 14); }); at('wreath', () => { fill('#4c4232'); g.strokeStyle = under('#8a7a50'); g.lineWidth = 9; g.beginPath(); g.ellipse(32, 64, 20, 40, 0, 0, 7); g.stroke(); }); at('shade', () => { fill('#2a2c2e'); });
  // (the band round the Pension Building: a file of men, horses, wagons and boats in terracotta, no more than their shapes at this size)
  for (let k = 0; k < 4; k++) at('frieze' + k, () => { fill('#a4604a'); fill('#7c4030', 0, 0, 64, 8); fill('#7c4030', 0, 120, 64, 8); for (let i = 0; i < (k === 2 ? 2 : 5); i++) { const x = k === 2 ? 4 + i * 32 : 3 + i * 12.5, c = i % 2 ? '#c27c62' : '#b87058'; g.fillStyle = under(c); if (k === 2) { g.beginPath(); g.ellipse(x + 13, 62, 13, 18, 0, 0, 7); g.fill(); g.fillRect(x + 2, 74, 3, 38); g.fillRect(x + 20, 74, 3, 38); g.fillRect(x + 21, 34, 5, 26); } else if (k === 3 && i > 2) { g.beginPath(); g.ellipse(x + 8, 92, 9, 20, 0, 0, 7); g.fill(); } else { g.fillRect(x + 2, 34, 6, 46); g.fillRect(x + 1, 78, 3, 36); g.fillRect(x + 6, 78, 3, 36); g.beginPath(); g.ellipse(x + 5, 24, 3.2, 8, 0, 0, 7); g.fill(); g.strokeStyle = under('#d08a70'); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 9, 60); g.lineTo(x + 11, 12); g.stroke(); } } });
  at('flag', () => { for (let i = 0; i < 13; i++) fill(i % 2 ? '#f2efe8' : '#b22234', 0, i * 128 / 13, 64, 128 / 13 + 0.5); fill('#3c3b6e', 0, 0, 27, 128 * 7 / 13); g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) g.fillRect(2 + c * 4.3 + (r % 2) * 2.1, 4 + r * 7.2, 1.6, 3.4); });
  at('dcflag', () => { fill('#f4f2ec'); fill('#c8202c', 0, 52, 64, 20); fill('#c8202c', 0, 88, 64, 20); g.fillStyle = under('#c8202c'); for (let i = 0; i < 3; i++) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3 : 7.5; g.lineTo(14 + i * 18 + Math.cos(a) * r, 26 + Math.sin(a) * r * 2); } g.fill(); } });
  at('screenA', () => { const f = g.createLinearGradient(0, 0, 64, 128); f.addColorStop(0, '#2060c0'); f.addColorStop(0.5, '#c03050'); f.addColorStop(1, '#e0a030'); g.fillStyle = f; g.fillRect(0, 0, 64, 128); for (let i = 0; i < 12; i++) { g.globalAlpha = 0.35; fill('#ffffff', R() * 64, R() * 128, 4 + R() * 16, 3 + R() * 10); } g.globalAlpha = 1; }); at('screenB', () => { fill('#101418'); g.strokeStyle = '#d8d8d8'; g.lineWidth = 2; g.beginPath(); g.ellipse(32, 64, 18, 26, 0, 0, 7); g.stroke(); fill('#b02030', 0, 100, 64, 12); fill('#d8d8d8', 0, 20, 64, 3); });
  at('rose', () => { fill('#8d8678'); g.fillStyle = under('#22242e'); g.beginPath(); g.ellipse(32, 64, 28, 56, 0, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = under(i % 2 ? '#8a3a44' : '#3a5a90'); g.beginPath(); g.ellipse(32 + Math.cos(a) * 18, 64 + Math.sin(a) * 36, 4.6, 9, 0, 0, 7); g.fill(); } g.fillStyle = under('#c8a050'); g.beginPath(); g.ellipse(32, 64, 7, 14, 0, 0, 7); g.fill(); });
  at('seal', () => { fill('#e6e3da'); g.fillStyle = under('#b8923c'); g.beginPath(); g.ellipse(32, 64, 24, 48, 0, 0, 7); g.fill(); g.fillStyle = under('#27405e'); g.beginPath(); g.ellipse(32, 64, 18, 36, 0, 0, 7); g.fill(); }); at('warm', () => { fill('#e8c988'); bars('#6a5a40', 2, 3, 2, 3); }); at('brickw', () => { fill('#6a3a30'); });
  at('flagRed', () => { fill('#b0202c'); fill('#f0ece2', 0, 44, 64, 40); }); at('flagGreen', () => { fill('#1f5a40'); }); at('awnRed', () => { for (let i = 0; i < 8; i++) fill(i % 2 ? '#eee6d6' : '#9c2a2a', i * 8, 0, 8); }); at('awnGreen', () => { for (let i = 0; i < 8; i++) fill(i % 2 ? '#2e5444' : '#26483a', i * 8, 0, 8); }); at('awnBlue', () => { for (let i = 0; i < 8; i++) fill(i % 2 ? '#e6e6e0' : '#2c4a70', i * 8, 0, 8); });
  at('marquee', () => { fill('#f4ecd0'); for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) if ((i * 3 + k) % 5) fill('#2a2422', 6 + k * 7.5, 24 + i * 30, 5, 16); bars('#c8a040', 1, 1, 1, 6); }); at('pennant', () => { fill('#7a2030'); fill('#e8dcc0', 8, 40, 48, 10); fill('#e8dcc0', 14, 60, 36, 8); }); at('neon', () => { fill('#141016'); g.strokeStyle = '#ff5a6a'; g.lineWidth = 3; g.strokeRect(10, 16, 44, 96); fill('#60e0ff', 20, 40, 24, 6); fill('#ffe060', 20, 64, 24, 6); });
  for (let k = 0; k < 3; k++) at('art' + k, () => { fill(['#e8e2d4', '#2a3c58', '#c8452c'][k]); for (let i = 0; i < 9; i++) fill(['#d8a030', '#a03030', '#e8e2d4', '#30506a', '#202020'][Math.floor(R() * 5)], R() * 50, R() * 110, 6 + R() * 24, 6 + R() * 36); });
  at('menu', () => { fill('#26282a'); fill('#d8d2c0', 8, 10, 48, 108); for (let y = 0; y < 9; y++) fill('#6a6458', 14, 20 + y * 10, 36, 3); }); at('oval', () => { fill('#59616a'); g.fillStyle = under('#e4ded0'); g.beginPath(); g.ellipse(32, 64, 30, 60, 0, 0, 7); g.fill(); g.fillStyle = under('#222a30'); g.beginPath(); g.ellipse(32, 64, 21, 46, 0, 0, 7); g.fill(); fill('#d8d2c4', 30, 18, 3, 92); fill('#d8d2c4', 11, 62, 42, 4); });
  at('fan', () => { fill('#3a3e40'); g.strokeStyle = under('#8a8f90'); g.lineWidth = 4; g.beginPath(); g.ellipse(32, 64, 28, 56, 0, 0, 7); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(32, 64); g.lineTo(32 + Math.cos(a) * 26, 64 + Math.sin(a) * 52); g.stroke(); } }); at('vent', () => { fill('#8a8d8c'); for (let y = 6; y < 128; y += 12) fill('#54585a', 4, y, 56, 6); }); at('hatch', () => { fill('#9aa09e'); bars('#6a706e', 2, 4, 2, 3); });
  at('wahluck', () => { fill('#dfcfc4'); g.fillStyle = under('#94503f'); g.font = '600 30px "Songti SC", SimSun, "Noto Serif CJK TC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.scale(1.7, 1); /* (the house's name on its wall, in the machine's own letters: not a text of the game's, whose fonts lack one of the four) */ [0x83ef, 0x6a02, 0x5927, 0x5ec8].forEach((c, i) => g.fillText(String.fromCodePoint(c), 19, 17 + i * 31.4)); g.restore(); });
  at('corona', () => { fill('#30241a'); g.strokeStyle = under('#6a4f37'); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const X = x * 16 + 8, Y = y * 42.6 + 21.3; g.lineWidth = 2.6; g.beginPath(); g.ellipse(X, Y, 5.4, 14.5, 0, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; g.moveTo(X - Math.cos(a) * 8, Y - Math.sin(a) * 21); g.lineTo(X + Math.cos(a) * 8, Y + Math.sin(a) * 21); } g.stroke(); } bars('#76593e', 1, 1, 2, 2); });
  for (const k in CAST) at(k, () => fill(CAST[k]));
  // ---- fluting, and the teeth under a cornice: strips that run on along a wall
  for (const [q, s] of [['M', 'marble'], ['P', 'pink'], ['L', 'lime'], ['G', 'granite']]) {
    const c = STONE[s], [f0, fh] = BAND['flute' + q], [d0, dh] = BAND['dent' + q];
    for (let x = 0; x < PW; x += 16) { const v = g.createLinearGradient(x, 0, x + 16, 0); v.addColorStop(0, under(mixc(c, '#ffffff', 0.25))); v.addColorStop(0.3, under(mixc(c, '#2a2620', 0.42))); v.addColorStop(0.75, under(c)); v.addColorStop(1, under(mixc(c, '#ffffff', 0.25))); g.fillStyle = v; g.fillRect(x, f0, 16, fh); fill(c, x, d0, 9, dh); fill(mixc(c, '#1c1814', 0.62), x + 9, d0, 7, dh); }
  }
  // ---- the streets' own
  at('ballast', () => { fill('#6d655c'); const c = ['#8f877c', '#a59d92', '#7a7167', '#5a5249', '#b4ada3', '#443d36']; for (let i = 0; i < 620; i++) { fill(c[Math.floor(R() * 6)], R() * 64 - 2, R() * 128 - 2, 1.5 + R() * 3.4, 1.4 + R() * 2.6); } });
  at('hazard', () => { fill('#e0b41c'); g.fillStyle = under('#1a1a18'); for (let y = -64; y < 192; y += 32) { g.beginPath(); g.moveTo(0, y + 64); g.lineTo(64, y); g.lineTo(64, y + 16); g.lineTo(0, y + 80); g.fill(); } });
  at('grate', () => { fill('#26282a'); for (let x = 2; x < 64; x += 6) fill('#6f7476', x, 0, 2, 128); for (let y = 6; y < 128; y += 20) fill('#5c6163', 0, y, 64, 3); });
  at('brickwalk', () => { fill('#6a4438'); for (let y = 0; y < 128; y += 8) for (let x = -8 + (y / 8 % 2) * 8; x < 64; x += 16) fill(mixc('#8f5646', R() < 0.5 ? '#5e3a30' : '#a8705c', R() * 0.6), x + 0.5, y + 0.5, 15, 7); });
  // ---- lettering
  g.textBaseline = 'middle'; let x = 0, y = BAND.text[0];
  for (const [k, [t, fg, bg]] of Object.entries(TEXT)) { g.font = '600 24px Georgia, "Times New Roman", serif'; const w = Math.ceil(g.measureText(t).width) + 20; if (x + w > PW) { x = 0; y += 32; } if (y + 32 > PH) { console.warn('[dc] no room for lettering', k); break; } g.fillStyle = under(bg); g.fillRect(x, y, w, 32); g.fillStyle = under(fg); g.fillText(t, x + 10, y + 17); _text.set(k, [x + 1, y + 1, w - 2, 30]); x += w; }
}

// ---- the names on the streets: a line for each, written when it is first asked for ----
const _shelf = []; let _floor = 0;
/**
 * Words on a ground of their own colour; returns their name for pic(), panel() and text(). o: { h: how tall a line of the sheet (32), font, pad,
 * edge: the colour of a line round it, w: as wide as this at least, draw(g, w, h): what else belongs on it }.
 */
export function words(text, fg = '#f2f2ee', bg = '#22262a', o = {}) {
  const key = 'w|' + text + '|' + fg + '|' + bg + '|' + (o.key || '') + '|' + (o.h || 32); if (_text.has(key)) return key;
  material(); const g = _g, h = o.h || 32, rows = String(text).split('\n'), px = Math.round((h - 6) / rows.length * (o.size || 0.86));
  g.save(); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = (o.font || '600 %px "Helvetica Neue", Arial, sans-serif').replace('%', px);
  const W = Math.min(PW, Math.max(o.w || 0, Math.ceil(Math.max(...rows.map((t) => g.measureText(t).width))) + (o.pad ?? 14)));
  let s = _shelf.find((q) => q.h === h && q.x + W + 2 <= PW);
  if (!s) { if (_floor + h > BAND.words[1]) { console.warn('[dc] no room for the words', text); g.restore(); _text.set(key, [0, BAND.cells[0], 8, 8]); return key; } _shelf.push(s = { x: 0, y: BAND.words[0] + _floor, h }); _floor += h; }
  const x = s.x, y = s.y; s.x += W + 2; g.beginPath(); g.rect(x, y, W, h); g.clip(); g.fillStyle = under(bg); g.fillRect(x, y, W, h);
  if (o.edge) { g.strokeStyle = under(o.edge); g.lineWidth = 2; g.strokeRect(x + 2.5, y + 2.5, W - 5, h - 5); }
  if (o.draw) { g.save(); g.translate(x, y); o.draw(g, W, h, under); g.restore(); }
  g.fillStyle = under(fg); rows.forEach((t, i) => g.fillText(t, x + W / 2 + (o.dx || 0), y + h / 2 + 1 + (i - (rows.length - 1) / 2) * (h - 6) / rows.length, W - 4));
  g.restore(); _text.set(key, [x + 1, y + 1, W - 2, h - 2]); _tex.needsUpdate = true; return key;
}

// ---------------------------------------------------------------- behind the panes of the ground floors
/** What the plain ground floors ('shop', 'storefront') show: 128 x 192 each, a room seen through its glass, lit from its ceiling. */
const ROOMS = {
  shop: ['clothes', 'books', 'goods', 'cafe'], storefront: ['desk', 'lounge', 'blinds', 'gates'],
};
const room = (kind) => words('', '#fff', '#2a2c2c', { key: 'room ' + kind, h: 192, w: 128, draw: (g, w, h, u) => {
  const R = rng(kind.length * 131 + kind.charCodeAt(0) * 7), fill = (c, x, y, a, b, k = 1) => { g.globalAlpha = k; g.fillStyle = c[0] === '#' ? u(c) : c; g.fillRect(x, y, a, b); g.globalAlpha = 1; };
  const shape = (c, l, k = 1) => { g.globalAlpha = k; g.fillStyle = u(c); g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.globalAlpha = 1; };
  const round = (c, x, y, a, b) => { g.fillStyle = u(c); g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const W = { clothes: ['#b8ae9c', '#7d6a54'], books: ['#7a6048', '#5a4636'], goods: ['#c4c4bb', '#9a9a92'], cafe: ['#6d5340', '#4c3a2e'], desk: ['#b4a78f', '#8f8778'], lounge: ['#a39a8a', '#6f665a'], blinds: ['#8f9490', '#5c6062'], gates: ['#a8a69c', '#7f7d76'] }[kind];
  const B = 146; // (where the back wall meets the floor)
  fill('#4a4a46', 0, 0, w, 52); fill(W[0], 14, 46, w - 28, B - 46); shape(W[0], [[0, 0], [14, 46], [14, B], [0, h]], 0.72); shape(W[0], [[w, 0], [w - 14, 46], [w - 14, B], [w, h]], 0.6); shape(W[1], [[0, h], [14, B], [w - 14, B], [w, h]]);
  for (const [y, a, t] of [[12, 34, 4], [26, 28, 3], [38, 24, 2]]) for (const s of [-1, 1]) fill('#fff3d4', w / 2 + s * a - 9 + (s < 0 ? -1 : 1), y, 18, t);
  const wash = g.createLinearGradient(0, 46, 0, B); wash.addColorStop(0, 'rgba(255,240,205,.34)'); wash.addColorStop(1, 'rgba(20,16,12,.22)'); g.fillStyle = wash; g.fillRect(0, 46, w, B - 46);
  const T = (l) => l[Math.floor(R() * l.length)], cloth = ['#39465a', '#6b3a3a', '#a89c84', '#2f3233', '#7d8a86', '#c8bfae', '#5c5140', '#8c7a8a'];
  if (kind === 'clothes') {
    for (const y of [64, 82]) { fill('#6a5a48', 20, y, 88, 2); for (let x = 22; x < 104; x += 11) for (let k = 0; k < 4; k++) fill(T(cloth), x, y - 3 - k * 3, 9, 2.4); }
    fill('#50565a', 10, 100, 52, 1.6); fill('#50565a', 12, 100, 1.6, 60); fill('#50565a', 59, 100, 1.6, 60); for (let x = 14; x < 56; x += 5.4) { const c = T(cloth), l = 28 + R() * 16; shape(c, [[x, 104], [x + 2.6, 101], [x + 5.6, 104], [x + 6.2, 104 + l], [x - 0.6, 104 + l]]); fill('rgba(0,0,0,.22)', x + 4.4, 104, 1.4, l); }
    fill('#8a6c4c', 70, 142, 48, 5); fill('#5e4833', 73, 147, 4, 32); fill('#5e4833', 111, 147, 4, 32); for (let x = 73; x < 110; x += 14) for (let k = 0; k < 5; k++) fill(T(cloth), x, 138 - k * 3.6, 12, 3);
  } else if (kind === 'books') {
    for (let r = 0; r < 5; r++) { fill('#3d2c20', 16, 66 + r * 17, 96, 2); for (let x = 17; x < 109;) { const a = 1.6 + R() * 2.4, b = 9 + R() * 5; if (R() < 0.94) fill(T(['#7a3a30', '#33506a', '#d0c4a4', '#45604a', '#b08a44', '#2b2b30', '#8f8a80', '#5c3a5a']), x, 66 + r * 17 - b, a, b); x += a + 0.4; } } for (const x of [16, 63, 110]) fill('#3d2c20', x, 50, 2, B - 50);
    fill('#8a6844', 22, 152, 84, 6); fill('#5a422c', 26, 158, 76, 26); for (let x = 27; x < 98; x += 12) for (let k = 0, n = 2 + R() * 5; k < n; k++) fill(T(['#a8483a', '#33506a', '#e0d6ba', '#557a5a', '#c09a50']), x + R(), 149 - k * 3, 10, 2.6);
  } else if (kind === 'goods') {
    for (let r = 0; r < 6; r++) { const y = 64 + r * 16; for (let x = 17; x < 110;) { const a = 4 + R() * 4, c = T(['#a8453c', '#3a688c', '#c8aa50', '#4f7f5c', '#dad6c8', '#76557c', '#b8733c', '#6f8a94']), n = 1 + Math.floor(R() * 3), b = 7 + R() * 5; for (let k = 0; k < n && x < 110; k++) { fill(c, x, y - b, a, b); fill('#f0ece0', x + 1, y - b * 0.62, a - 2, b * 0.22, 0.75); x += a + 0.5; } } fill('#d4d2c8', 15, y, 98, 2); fill('#e4c860', 15, y + 2, 98, 1, 0.7); }
    fill('#8c9296', 20, 154, 30, 2); for (let k = 0; k < 8; k++) fill('#8c9296', 21 + k * 4, 154, 1, 20); fill('#8c9296', 20, 172, 30, 2);
  } else if (kind === 'cafe') {
    fill('#23241f', 20, 54, 88, 26); for (let c = 0; c < 3; c++) for (let r = 0; r < 5; r++) fill('#ddd6bc', 24 + c * 28, 58 + r * 4, 8 + R() * 13, 1.2, 0.8); fill('#4a3626', 18, 84, 92, 2); for (let x = 20; x < 106; x += 5) round(T(['#c8c0ae', '#8a5a3a', '#5c7068', '#d8d4c8']), x + 2, 81, 1.9, 3);
    fill('#d6c6a6', 14, 108, 100, 4); fill('#7f5c3e', 14, 112, 100, 36); for (let x = 18; x < 112; x += 8) fill('rgba(30,18,10,.28)', x, 112, 1, 36); fill('#9fa8aa', 26, 92, 24, 16); fill('#3a4042', 29, 96, 18, 5); round('#b86a3a', 82, 104, 5, 3); round('#c98a4c', 94, 104, 5, 3); fill('rgba(210,225,228,.3)', 74, 94, 30, 14);
    for (const x of [34, 64, 94]) { fill('#1d1a17', x - 0.6, 0, 1.2, 22); round('#1d1a17', x, 26, 7, 5); round('#ffe7ae', x, 30, 5, 2.4); } for (const x of [30, 58, 86]) { round('#3a2a1e', x + 4, 158, 8, 2.4); fill('#2a2320', x + 3, 158, 2, 26); round('#2a2320', x + 4, 184, 6, 1.6); }
  } else if (kind === 'desk') {
    for (let y = 46; y < B; y += 25) fill('rgba(70,58,42,.4)', 14, y, w - 28, 1); for (let x = 14; x < w - 14; x += 33) fill('rgba(70,58,42,.4)', x, 46, 1, B - 46); for (const x of [74, 93]) { fill('#5f676b', x, 78, 16, B - 78); fill('#8b9498', x + 1.5, 80, 6, B - 80); fill('#8b9498', x + 8.5, 80, 6, B - 80); fill('#ffd98a', x + 6, 73, 4, 2); }
    fill('#5a4230', 18, 128, 46, 30); fill('#d9d4c8', 15, 124, 52, 4.5); fill('#25282a', 30, 113, 12, 9); fill('#25282a', 35, 121, 2, 4); fill('rgba(255,236,196,.4)', 18, 156, 46, 3); shape('#e8dcc0', [[40, h], [52, B], [76, B], [88, h]], 0.24);
  } else if (kind === 'lounge') {
    fill('#e4ddcd', 26, 62, 42, 30); for (const [c, x, y, a, b] of [['#7e96a4', 29, 65, 18, 14], ['#b8895a', 45, 73, 20, 16], ['#4e5f56', 33, 77, 14, 12]]) fill(c, x, y, a, b); fill('#4e565c', 18, 126, 58, 15); fill('#5e686e', 16, 138, 62, 15); for (const x of [18, 38, 58]) fill('rgba(0,0,0,.24)', x + 19, 126, 1, 26); fill('#24282a', 18, 153, 3, 6); fill('#24282a', 73, 153, 3, 6);
    fill('#d2cabc', 94, 142, 14, 20); for (let k = 0; k < 40; k++) round(T(['#3f5f3a', '#557a48', '#2f4a2e']), 101 + (R() - 0.5) * 24, 120 + (R() - 0.5) * 42, 3.2, 1.8); round('#8a7458', 46, 170, 20, 4); fill('#4a3c2e', 45, 170, 2, 14); shape('#7a5f52', [[8, h], [20, 156], [84, 156], [92, h]], 0.35);
  } else if (kind === 'blinds') {
    for (const x of [18, 68]) { fill('#b9b4a8', x, 124, 44, 3); fill('#6a6c6c', x + 2, 127, 2, 26); fill('#6a6c6c', x + 40, 127, 2, 26); fill('#1f2426', x + 8, 107, 17, 12); fill('#7fa0b4', x + 9.5, 108.5, 14, 9); fill('#1f2426', x + 15, 119, 3, 5); fill('#33383b', x + 28, 118, 12, 22); } fill('#c9c6b8', 40, 76, 48, 22); for (let k = 0; k < 6; k++) fill('#8a4038', 44 + k * 7, 94 - 3 - R() * 11, 4, 3 + R() * 9);
    for (let y = 0; y < 84; y += 3.4) { fill('#c9c5b7', 0, y, w, 2.4); fill('#6d6a60', 0, y + 2.4, w, 1); } fill('#a8a498', 0, 84, w, 3);
  } else {
    for (const [x, a] of [[18, 26], [84, 26]]) { fill('#5f6769', x, 66, a, B - 66); fill('#7f8a8d', x + 2, 68, a / 2 - 3, B - 70); fill('#7f8a8d', x + a / 2 + 1, 68, a / 2 - 3, B - 70); } fill('#3e4244', 48, 70, 32, 20); fill('#a4b8bc', 50, 72, 28, 16); for (let x = 12; x < 116; x += 26) { fill('#a3a9aa', x, 132, 7, 36); fill('#c9cdcc', x, 129, 7, 4); fill('rgba(170,205,210,.5)', x + 7, 138, 9, 20); fill('#58c070', x + 2, 134, 3, 2); }
  }
  const veil = g.createLinearGradient(0, 0, 0, h); veil.addColorStop(0, 'rgba(18,26,32,.5)'); veil.addColorStop(0.35, 'rgba(18,26,32,.22)'); veil.addColorStop(1, 'rgba(18,24,28,.34)'); g.fillStyle = veil; g.fillRect(0, 0, w, h);
  shape('#c4d4dc', [[20, 0], [46, 0], [8, h], [0, h], [0, 96]], 0.09); shape('#c4d4dc', [[92, 0], [102, 0], [70, h], [58, h]], 0.07);
  const F = kind === 'cafe' || kind === 'books' ? '#2b2a28' : ROOMS.shop.includes(kind) ? '#34383a' : '#777a7a', D = 'rgba(0,0,0,.3)';
  for (const x of [0, 61, w - 5]) { fill(F, x, 0, 5 + (x === 61), h); fill(D, x + 5 + (x === 61), 0, 1.4, h); } for (const [y, t] of [[0, 6], [42, 4], [h - 13, 13]]) { fill(F, 0, y, w, t); fill(D, 0, y + t, w, 1.4); }
} });

/** A picture's or some words' four corners in the sheet's own measure, anticlockwise from the lower left: for quads not made by a mason. */
export function corners(name) { const [x, y, w, h] = new Mason(1).frame(name); return [[x / PW, (y + h) / PH], [(x + w) / PW, (y + h) / PH], [(x + w) / PW, y / PH], [x / PW, y / PH]]; }
/** The one material. */
export function material() {
  if (_mat) return _mat;
  const cv = document.createElement('canvas'); cv.width = PW * K; cv.height = PH * K;
  _g = cv.getContext('2d'); _g.scale(K, K); draw(_g);
  _tex = new THREE.CanvasTexture(cv); _tex.flipY = false; _tex.colorSpace = THREE.SRGBColorSpace; _tex.wrapS = THREE.RepeatWrapping; _tex.anisotropy = isMobile ? 2 : 8; _tex.userData.shared = true;
  _mat = new THREE.MeshStandardMaterial({ name: 'dc masonry', map: _tex, roughness: 0.8, metalness: 0 }); _mat.color.setRGB(GAIN, GAIN, GAIN);
  _mat.userData.shared = true; _mat.userData.dcFacade = true;
  const v = (y) => (y / PH).toFixed(5); _mat.defines.LOOK_PICS = `vec3( ${v(BAND.pics[0])}, ${v(BAND.fluteM[0])}, ${v(BAND.text[0])} )`; _mat.defines.LOOK_BRICK = `vec2( ${v(BAND.brick[0])}, ${v(BAND.blue[0])} )`; // (look.js: no joints over those, courses of brick on these)
  return _mat;
}
/** The same, for what is not laid in courses: the look layer draws joints of masonry over the walls of the great buildings' material (look.js). */
let _smooth = null;
export function smooth() { if (!_smooth) { _smooth = material().clone(); _smooth.name = 'dc smooth'; _smooth.aoMapIntensity = 1; _smooth.userData.shared = true; } return _smooth; }

// ---------------------------------------------------------------- plans
export const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x, z] = r[i], [u, v] = r[(i + 1) % r.length]; s += u * z - x * v; } return s / 2; };
/** The ring the way walls want it: anticlockwise from above, or (court) clockwise. */
export const turn = (r, court = false) => (area(r) > 0) === !court ? r : [...r].reverse();
/** A ring moved out by k all round (in, below 0): mitred. */
export function grow(r, k) {
  const n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i + n - 1) % n], q = r[i], s = r[(i + 1) % n];
    let ax = q[0] - p[0], az = q[1] - p[1], bx = s[0] - q[0], bz = s[1] - q[1]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    const nx = -az - bz, nz = ax + bx, d = nx * -az + nz * ax; // (the two outward normals, summed; d: that along one of them)
    const f = d > 0.25 ? k / d : k; out.push([q[0] + nx * f, q[1] + nz * f]);
  }
  return out;
}
export const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
/** A ring with its nicks taken off: no edge under e. */
export function tidy(r, e = 0.45) {
  let l = r.map((p) => [...p]);
  for (let go = true; go && l.length > 4;) { go = false; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], p = l[(i + l.length - 1) % l.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), cr = Math.abs((a[0] - p[0]) * (b[1] - p[1]) - (a[1] - p[1]) * (b[0] - p[0])) / (Math.hypot(b[0] - p[0], b[1] - p[1]) || 1); if (len < e || cr < 0.12) { l.splice(i, 1); go = true; break; } } }
  return l;
}

// ---------------------------------------------------------------- the mason
const SKIN = { marble: 'M', white: 'M', pink: 'P', lime: 'L', cream: 'L', granite: 'G', concrete: 'G' };
export class Mason {
  /** H: how high the building is (its walls' band runs over that); far: the plainer model for far off, and for phones. */
  constructor(H, far = false) { this.H = H; this.far = far; this.P = []; this.N = []; this.T = []; this.I = []; this.tx = this.ty = this.tz = 0; this.c = 1; this.s = 0; this.stack = []; }
  /** Everything f does, about (x, y, z), turned by ry. */
  at(x, z, ry, f, y = 0) {
    this.stack.push([this.tx, this.ty, this.tz, this.c, this.s]);
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0), { tx, tz, c: c0, s: s0 } = this;
    this.tx = tx + c0 * x + s0 * z; this.tz = tz - s0 * x + c0 * z; this.ty += y; this.c = c0 * c - s0 * s; this.s = s0 * c + c0 * s;
    f(this); [this.tx, this.ty, this.tz, this.c, this.s] = this.stack.pop(); return this;
  }
  _v(x, y, z, nx, ny, nz, u, v) { const { c, s } = this; this.P.push(this.tx + c * x + s * z, this.ty + y, this.tz - s * x + c * z); this.N.push(c * nx + s * nz, ny, -s * nx + c * nz); this.T.push(u / PW, v / PH); }
  /** Where stuff lies in the picture for a point u along a wall, at height y: [px, py]. */
  _uv(m, u, y) {
    if (typeof m === 'number') { const i = cell(m); return [(i % 128) * 16 + 8, BAND.cells[0] + Math.floor(i / 128) * 16 + 8]; }
    if (m in CAST) { const i = PICS.indexOf(m); return [(i % 32) * 64 + 32, picY(i) + 64]; }
    const [t, h] = BAND[m], k = Math.max(0, Math.min(1, (y + this.ty) / this.H)), e = h > 40 ? 3 : 2; return [u * PU, t + e + (h - 2 * e) * (1 - k)];
  }
  /** A quad (or, d left out, a triangle), anticlockwise from outside; uv: a corner's [px, py] each. */
  q(a, b, c, d, uv) {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], o = d || c; let e2x = o[0] - a[0], e2y = o[1] - a[1], e2z = o[2] - a[2];
    if (d && Math.abs(e2x) + Math.abs(e2y) + Math.abs(e2z) < 1e-6) { e2x = c[0] - a[0]; e2y = c[1] - a[1]; e2z = c[2] - a[2]; }
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { const f1 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], f2 = [o[0] - b[0], o[1] - b[1], o[2] - b[2]]; nx = f1[1] * f2[2] - f1[2] * f2[1]; ny = f1[2] * f2[0] - f1[0] * f2[2]; nz = f1[0] * f2[1] - f1[1] * f2[0]; l = Math.hypot(nx, ny, nz) || 1; }
    nx /= l; ny /= l; nz /= l; const v = this.P.length / 3;
    (d ? [a, b, c, d] : [a, b, c]).forEach((p, i) => this._v(p[0], p[1], p[2], nx, ny, nz, uv[i][0], uv[i][1]));
    this.I.push(v, v + 1, v + 2); if (d) this.I.push(v, v + 2, v + 3); return this;
  }
  /** A quad of stuff m with u along a-b (and d-c) and the band's height by y; or laid out flat along it: band 0..1 from a-b to d-c (lay). */
  quad(m, a, b, c, d, lay = false, u0 = 0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (lay && typeof m !== 'number') { const [t, h] = BAND[m]; return this.q(a, b, c, d, [[u0 * PU, t + h - 2], [(u0 + L) * PU, t + h - 2], [(u0 + L) * PU, t + 2], [u0 * PU, t + 2]]); }
    return this.q(a, b, c, d, [this._uv(m, u0, a[1]), this._uv(m, u0 + L, b[1]), this._uv(m, u0 + L, c[1]), ...(d ? [this._uv(m, u0, d[1])] : [])]);
  }
  /** An upright wall from [x, z] a to b (outside to the right of the way there), y0 to y1. */
  wall(m, a, b, y0, y1, u0 = 0) { if (y1 - y0 < 1e-4) return this; return this.quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], false, u0); }
  /** The same with a picture on it (or a storey of glass: m a band's name, laid once over its height). */
  pic(name, a, b, y0, y1, flip = false) {
    const r = this.frame(name);
    const x0 = flip ? r[0] + r[2] : r[0], x1 = flip ? r[0] : r[0] + r[2];
    return this.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[x0, r[1] + r[3]], [x1, r[1] + r[3]], [x1, r[1]], [x0, r[1]]]);
  }
  /** A picture on any four corners, anticlockwise from its lower left. */
  panel(name, a, b, c, d) { const [x, y, w, h] = this.frame(name); return this.q(a, b, c, d, [[x, y + h], [x + w, y + h], [x + w, y], [x, y]]); }
  /** Where a picture, or a piece of lettering, is in the sheet: [x, y, w, h]. */
  frame(name) {
    // (a ground floor's window shows a room; two together the same, and a house's near and far model alike: its height says which comes first)
    const l = ROOMS[name]; if (l) name = room(l[(Math.round((this.H || 0) * 37) + (((this.seen = (this.seen ?? -1) + 1) >> 1) * 5 >> 1)) % 4]);
    const i = PICS.indexOf(name); if (i >= 0) return [(i % 32) * 64 + 1, picY(i) + 1, 62, 126]; material(); return _text.get(name) || [0, BAND.cells[0], 8, 8]; }
  strip(m, a, b, y0, y1, u0 = 0) { return this.quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], true, u0); }
  /** A box w x h x d on (x, y, z); skip: faces left out, of n e s w t b (its bottom is, near the ground). */
  box(m, w, h, d, x = 0, y = 0, z = 0, skip = '', top = m) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, Y = y + h;
    if (!skip.includes('s')) this.wall(m, [x0, z1], [x1, z1], y, Y, x0); if (!skip.includes('e')) this.wall(m, [x1, z1], [x1, z0], y, Y, z0); if (!skip.includes('n')) this.wall(m, [x1, z0], [x0, z0], y, Y, x0); if (!skip.includes('w')) this.wall(m, [x0, z0], [x0, z1], y, Y, z0);
    if (!skip.includes('t')) this.quad(top, [x0, Y, z1], [x1, Y, z1], [x1, Y, z0], [x0, Y, z0]); if (y + this.ty > 0.5 && !skip.includes('b')) this.quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    return this;
  }
  /** Turned on a lathe about (x, z): profile [[r, y], ..] from the foot up; n sides; from angle a0 to a1 (0: +x, on toward -z). */
  lathe(m, prof, n, x = 0, z = 0, o = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, u = o.u ?? null, H = prof.length - 1; let len = 0; const run = prof.map((p, i) => (i ? (len += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1])) : 0)), R = Math.max(...prof.map((p) => p[0]));
    const flute = typeof m === 'string' && BAND[m]?.[1] <= 16, lay = o.lay && typeof m !== 'number' && !flute;
    for (let k = 0; k < H; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; if (r0 < 1e-5 && r1 < 1e-5) continue;
      const dl = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / dl, ny = -(r1 - r0) / dl, v0 = this.P.length / 3;
      // (each ring of the profile its own normals; round the lathe they are smooth)
      for (const [r, y, q] of [[r0, y0, k], [r1, y1, k + 1]]) for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, C = Math.cos(a), S = -Math.sin(a), un = u != null ? u * i / n : (a1 - a0) * R * i / n; let p;
        if (lay) { const [t, h] = BAND[m]; p = [un * PU, t + 2 + (h - 4) * (1 - run[q] / len)]; } else p = this._uv(m, un, y);
        this._v(x + C * r, y, z + S * r, C * nr, ny, S * nr, p[0], p[1]);
      }
      for (let i = 0; i < n; i++) { const a = v0 + i, b = a + 1, c = b + n + 1, d = a + n + 1; if (r0 > 1e-5) this.I.push(a, b, c); if (r1 > 1e-5) this.I.push(a, c, d); }
    }
    return this;
  }
  cyl(m, r0, r1, h, n, x = 0, y = 0, z = 0, cap = true) { this.lathe(m, [[r0, y], [r1, y + h]], n, x, z); if (cap) this.disc(m, r1, n, x, y + h, z); return this; }
  disc(m, r, n, x, y, z, down = false) { const c = this._uv(m, 0, y), v = this.P.length / 3; this._v(x, y, z, 0, down ? -1 : 1, 0, c[0], c[1]); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, p = this._uv(m, Math.cos(a) * r, y); this._v(x + Math.cos(a) * r, y, z - Math.sin(a) * r, 0, down ? -1 : 1, 0, p[0], p[1]); } for (let i = 1; i <= n; i++) if (down) this.I.push(v, v + i + 1, v + i); else this.I.push(v, v + i, v + i + 1); return this; }
  /** A flat of rings (the outline, then its holes) at height y (or y(x, z): one that swings), seen from above (or from below). */
  cap(m, rings, y, down = false) {
    const V = rings.map((r) => r.map(([x, z]) => new THREE.Vector2(x, -z))), all = rings.flat(), v = this.P.length / 3;
    for (const [x, z] of all) { const Y = typeof y === 'function' ? y(x, z) : y, p = this._uv(m, x, Y); this._v(x, Y, z, 0, down ? -1 : 1, 0, p[0], p[1]); }
    const flat = V.flat(); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V[0], V.slice(1))) { const A = flat[a], B = flat[b], C = flat[c], up = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0; if (up !== down) this.I.push(v + a, v + b, v + c); else this.I.push(v + a, v + c, v + b); }
    return this;
  }
  /** Walls round rings, y0 to y1. */
  walls(m, rings, y0, y1) { for (const r of rings) { let u = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; this.wall(m, p, q, y0, y1, u); u += Math.hypot(q[0] - p[0], q[1] - p[1]); }); } return this; }
  /** A moulding round rings: out from the wall by k, y to y + h. teeth: a strip of dentils under it. */
  band(m, rings, y, h, k, teeth = 0) {
    for (const r of rings) {
      const g = grow(r, k), n = r.length; let u = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, l = Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]);
        this.wall(m, g[i], g[j], y, y + h, u); this.quad(m, [g[i][0], y + h, g[i][1]], [g[j][0], y + h, g[j][1]], [r[j][0], y + h, r[j][1]], [r[i][0], y + h, r[i][1]], false, u);
        if (y + this.ty > 0.5 && !this.far) this.quad(m, [r[i][0], y, r[i][1]], [r[j][0], y, r[j][1]], [g[j][0], y, g[j][1]], [g[i][0], y, g[i][1]], false, u);
        u += l;
      }
      if (teeth && !this.far) { const t = grow(r, k * 0.45), s = 'dent' + (SKIN[m] || 'G'); let w = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.strip(s, t[i], t[j], y - teeth, y, w); w += Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]); } }
    }
    return this;
  }
  /** Architrave, frieze and cornice round rings, h high in all, from y. */
  entablature(m, rings, y, h, k = h * 0.5) { this.band(m, rings, y, h * 0.3, k * 0.22); this.walls(m, rings, y + h * 0.3, y + h * 0.62); return this.band(m, rings, y + h * 0.62, h * 0.2, k * 0.7, h * 0.16).band(m, rings, y + h * 0.82, h * 0.18, k); }
  /** A roof that rises from rings at y by `rise` over `inset`, and is flat from there (flat: what of; null: nothing). */
  skirt(m, rings, y, inset, rise, flat = 0x8c8f8c, over = 0) {
    const up = rings.map((r) => grow(r, -inset)), foot = over ? rings.map((r) => grow(r, over)) : rings;
    rings.forEach((r0, k) => { const r = foot[k], g = up[k], n = r.length; let u = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(m, [r[i][0], y, r[i][1]], [r[j][0], y, r[j][1]], [g[j][0], y + rise, g[j][1]], [g[i][0], y + rise, g[i][1]], true, u); u += Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]); } });
    if (flat != null) this.cap(flat, up, y + rise); return this;
  }
  /** A hipped roof over a rectangle, its ridge along the longer way. */
  hip(m, w, d, y, rise, x = 0, z = 0, over = 0) {
    const a = w / 2 + over, b = d / 2 + over, long = w >= d, e = Math.max(0, (long ? a - b : b - a)), R0 = long ? [x - e, y + rise, z] : [x, y + rise, z - e], R1 = long ? [x + e, y + rise, z] : [x, y + rise, z + e];
    const A = [x - a, y, z + b], B = [x + a, y, z + b], C = [x + a, y, z - b], D = [x - a, y, z - b];
    if (long) { this.quad(m, A, B, R1, R0, true); this.quad(m, C, D, R0, R1, true); this._tri(m, B, C, R1); this._tri(m, D, A, R0); } else { this.quad(m, B, C, R0, R1, true); this.quad(m, D, A, R1, R0, true); this._tri(m, A, B, R1); this._tri(m, C, D, R0); }
    return this;
  }
  _tri(m, a, b, c) { if (typeof m === 'number') return this.q(a, b, c, null, [this._uv(m, 0, 0), this._uv(m, 0, 0), this._uv(m, 0, 0)]); const [t, h] = BAND[m], L = Math.hypot(b[0] - a[0], b[2] - a[2]) * PU; return this.q(a, b, c, null, [[0, t + h - 2], [L, t + h - 2], [L / 2, t + 2]]); }
  /** A gabled roof on (x, y, z), w across and d along z; ends: the walls under it. */
  gable(m, w, h, d, x = 0, y = 0, z = 0, ends = null, over = 0) {
    const a = w / 2, b = d / 2, o = over, k = h / a * o;
    this.quad(m, [x + a + o, y - k, z + b + o], [x + a + o, y - k, z - b - o], [x, y + h, z - b - o], [x, y + h, z + b + o], true); this.quad(m, [x - a - o, y - k, z - b - o], [x - a - o, y - k, z + b + o], [x, y + h, z + b + o], [x, y + h, z - b - o], true);
    if (ends) { this.quad(ends, [x - a, y, z + b], [x + a, y, z + b], [x, y + h, z + b], null); this.quad(ends, [x + a, y, z - b], [x - a, y, z - b], [x, y + h, z - b], null); }
    return this;
  }
  /** A pediment facing +z on (x, y, z): its field set back, the raking cornices, the roof d deep behind it. */
  pediment(m, w, h, d, x, y, z, roof = m, field = m) {
    const a = w / 2, t = Math.min(0.16, h * 0.17), p = t * 1.1, back = z - d;
    this.quad(field, [x - a - p, y, z - 0.02], [x + a + p, y, z - 0.02], [x, y + h + p * 0.4, z - 0.02], null); // (up to the raking cornices: the sky showed between)
    for (const s of [-1, 1]) {
      const E = [x + s * (a + p), y], T = [x, y + h + p * 0.4], f = (q, dy, zz) => [q[0], q[1] + dy, zz], L = (A, B, C, D) => (s < 0 ? this.quad(m, A, B, C, D) : this.quad(m, B, A, D, C));
      L(f(E, 0, z + p), f(T, 0, z + p), f(T, t, z + p), f(E, t, z + p)); if (!this.far) L(f(E, 0, z - 0.02), f(T, 0, z - 0.02), f(T, 0, z + p), f(E, 0, z + p));
      const lay = typeof roof === 'string' && BAND[roof][1] === 64; if (s < 0) this.quad(roof, f(E, t, back), f(E, t, z + p), f(T, t, z + p), f(T, t, back), lay); else this.quad(roof, f(E, t, z + p), f(E, t, back), f(T, t, back), f(T, t, z + p), lay);
      if (d > 0.3) this.quad(m, ...(s < 0 ? [f(E, 0, back), f(E, 0, z + p), f(E, t, z + p), f(E, t, back)] : [f(E, 0, z + p), f(E, 0, back), f(E, t, back), f(E, t, z + p)]));
    }
    return this;
  }
  /** A flight up to y1 (its top edge at z, going down toward +z), w wide, n steps over `run`; cheeks: how wide the walls beside it are. */
  steps(m, w, y1, run, n, x, z, cheek = 0, y0 = 0) {
    if (this.far) this.quad(m, [x - w / 2, y0, z + run], [x + w / 2, y0, z + run], [x + w / 2, y1, z], [x - w / 2, y1, z]);
    else for (let i = 0; i < n; i++) { const a = z + run * i / n, b = z + run * (i + 1) / n, h = y1 - (y1 - y0) * i / n, l = y1 - (y1 - y0) * (i + 1) / n; this.quad(m, [x - w / 2, h, b], [x + w / 2, h, b], [x + w / 2, h, a], [x - w / 2, h, a]); this.wall(i % 2 ? m : m, [x - w / 2, b], [x + w / 2, b], l, h); }
    if (cheek) for (const s of [-1, 1]) this.box(m, cheek, y1 - y0 + 0.06, run * 0.8, x + s * (w / 2 + cheek / 2), y0, z + run * 0.4);
    else for (const s of [-1, 1]) this.quad(m, ...(s > 0 ? [[x + w / 2, y0, z + run], [x + w / 2, y0, z], [x + w / 2, y1, z]] : [[x - w / 2, y0, z], [x - w / 2, y0, z + run], [x - w / 2, y1, z]]), null);
    return this;
  }
  /** A column on (x, y, z), h high in all, r at its foot. order: doric, ionic, corinthian, square, plain. */
  column(m, x, y, z, h, r, order = 'doric') {
    const F = this.far, sk = SKIN[m], fl = sk ? 'flute' + sk : m;
    if (order === 'square') return this.box(m, r * 2, h, r * 2, x, y, z, F ? 'tb' : 't').box(m, r * 2.5, h * 0.05, r * 2.5, x, y + h * 0.95, z);
    if (F) return this.lathe(m, [[r, y], [r * 0.86, y + h]], 6, x, z).box(m, r * 2.3, h * 0.07, r * 2.3, x, y + h * 0.93, z, 'tb');
    const n = r > 0.17 ? 12 : r > 0.11 ? 9 : 7, cap = order === 'corinthian' ? h * 0.1 : order === 'ionic' ? r * 0.9 : order === 'plain' ? 0 : r * 0.75, base = order === 'doric' || order === 'plain' ? 0 : r * 0.55;
    if (base) this.box(m, r * 2.7, base * 0.45, r * 2.7, x, y, z).lathe(m, [[r * 1.3, y + base * 0.45], [r * 1.32, y + base * 0.75], [r * 1.06, y + base]], n, x, z);
    const yb = y + base, ye = y + h - cap; this.lathe(order === 'plain' ? m : fl, r > 0.14 ? [[r, yb], [r * 0.97, yb + (ye - yb) * 0.4], [r * 0.84, ye]] : [[r, yb], [r * 0.85, ye]], n, x, z, { u: 5 });
    if (order === 'doric') this.lathe(m, [[r * 0.84, ye], [r * 1.22, ye + cap * 0.5]], n, x, z).box(m, r * 2.5, cap * 0.5, r * 2.5, x, ye + cap * 0.5, z, 't');
    else if (order === 'ionic') { this.box(m, r * 2.2, cap * 0.8, r * 1.9, x, ye, z, 't').box(m, r * 2.5, cap * 0.22, r * 2.3, x, ye + cap * 0.78, z, 't'); for (const s of [-1, 1]) this.box(m, r * 0.72, cap * 0.8, r * 2.25, x + s * r * 1.12, ye - cap * 0.1, z, 't'); }
    else if (order === 'corinthian') { this.lathe(m, [[r * 0.86, ye], [r * 1.12, ye + cap * 0.36], [r * 1.0, ye + cap * 0.6], [r * 1.42, ye + cap * 0.92]], n > 9 ? 8 : 6, x, z).box(m, r * 2.5, cap * 0.12, r * 2.5, x, ye + cap * 0.88, z, 't'); }
    return this;
  }
  /** n columns from [x, z] a to b (both ends stand). */
  row(m, a, b, n, y, h, r, order) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; this.column(m, a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, h, r, order); } return this; }
  /** A parapet of balusters from a to b on y. */
  rail(m, a, b, y, h = 0.24, every = 0.9) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (L < 0.2) return this;
    return this.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ry, () => {
      if (this.far) { this.box(m, L, h, 0.07, 0, 0, 0, 'b'); return; }
      this.box(m, L, h * 0.18, 0.1, 0, 0, 0, 'b').box(m, L, h * 0.2, 0.11, 0, h * 0.8, 0); const n = Math.max(1, Math.round(L / every)), k = Math.max(2, Math.round(L / n / (h > 0.255 ? 0.3 : 0.2)));
      for (let i = 0; i <= n; i++) this.box(m, 0.12, h * 1.04, 0.13, -L / 2 + L * i / n, 0, 0, 'b'); for (let i = 0; i < n * k; i++) if (i % k) this.box(m, h > 0.255 ? 0.11 : 0.07, h * 0.62, 0.05, -L / 2 + L * i / (n * k), h * 0.18, 0, 'tb');
    }, y);
  }
  railRing(m, ring, y, h, every) { ring.forEach((p, i) => this.rail(m, p, ring[(i + 1) % ring.length], y, h, every)); return this; }
  /** A flag on a pole h high; pic: whose. */
  flag(x, y, z, h, pic = 'flag', ry = 0.5, size = h * 0.34) {
    this.at(x, z, ry, () => {
      this.lathe(0xd6d8d6, [[0.032, 0], [0.018, h]], this.far ? 3 : 6, 0, 0); if (!this.far) this.lathe(0xc9a24a, [[0.001, h - 0.01], [0.04, h + 0.03], [0.001, h + 0.08]], 6, 0, 0);
      const w = size, t = size * 0.56, y1 = h - 0.04, n = this.far ? 1 : 3, wave = (i) => Math.sin(i / n * 5) * 0.05 * w; // (cloth: both sides)
      const i0 = PICS.indexOf(pic), X = (i0 % 32) * 64 + 1, Y = picY(i0) + 1;
      for (let i = 0; i < n; i++) { const a = [w * i / n, wave(i)], b = [w * (i + 1) / n, wave(i + 1)], u0 = X + 62 * i / n, u1 = X + 62 * (i + 1) / n, d = 0.03 * w * i, e = 0.03 * w * (i + 1); const A = [a[0], y1 - t - d, a[1]], B = [b[0], y1 - t - e, b[1]], C = [b[0], y1 - e, b[1]], D = [a[0], y1 - d, a[1]]; this.q(A, B, C, D, [[u0, Y + 126], [u1, Y + 126], [u1, Y], [u0, Y]]); this.q(B, A, D, C, [[u1, Y + 126], [u0, Y + 126], [u0, Y], [u1, Y]]); }
    }, y); return this;
  }
  /** The dimness under a porch: what stands between x0 and x1, y0 and y1, z0 and z1 already turns its light away toward the ground, the more the further back (z0). */
  dusk(x0, x1, y0, y1, z0, z1, k) {
    const { P, N, c, s, tx, ty, tz } = this;
    for (let i = 0; i < P.length; i += 3) {
      const X = P[i] - tx, Z = P[i + 2] - tz, x = c * X - s * Z, y = P[i + 1] - ty, z = s * X + c * Z; if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) continue;
      const q = k * (1 - 0.7 * Math.max(0, z) / z1), a = N[i] * (1 - q), b = N[i + 1] * (1 - q) - q, d = N[i + 2] * (1 - q), l = Math.hypot(a, b, d) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = d / l;
    }
    return this;
  }
  /** Lettering on a wall facing +z, h high, its middle at x (as wide as it comes, w at most). */
  text(name, h, x, y, z, w = 99) { material(); const r = _text.get(name); if (!r) return this; const W0 = Math.min(w, h * r[2] / r[3]); return this.pic(name, [x - W0 / 2, z], [x + W0 / 2, z], y, y + h); }
  /** An arched opening's pane (or an arched blind panel) facing +z, foot at y, w wide, h high in all. */
  arch(p, w, h, x, y, z, n = this.far ? 4 : 8) {
    const r = w / 2, ys = y + h - r, i = PICS.indexOf(p), X = i >= 0 ? (i % 32) * 64 + 1 : 0, Y = i >= 0 ? picY(i) + 1 : 0, uv = (px, py) => (i >= 0 ? [X + 62 * (px - x + r) / w, Y + 126 * (1 - (py - y) / h)] : this._uv(p, px, py));
    const at = (k) => { const a = Math.PI * k / n; return [x + Math.cos(a) * r, ys + Math.sin(a) * r, z]; }, A = [x - r, y, z], B = [x + r, y, z]; if (ys > y) { const C = [x + r, ys, z], D = [x - r, ys, z]; this.q(A, B, C, D, [uv(...A), uv(...B), uv(...C), uv(...D)]); }
    for (let k = 0; k < n; k++) { const P = at(k), Q = at(k + 1), O = [x, ys, z]; this.q(O, P, Q, null, [uv(...O), uv(...P), uv(...Q)]); } return this;
  }
  /** A storey of wall facing +z from x0 to x1, y0 to y1, with openings [{ x, w, y, t, pic, arch, deep, frame, hood, sill }]: cut through it, with their reveals and what is in them. */
  storey(m, x0, x1, y0, y1, holes, u0 = 0, flat = false) {
    const f = (a, b, c, d) => { if (b - a > 1e-3 && d - c > 1e-3) this.quad(m, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0], false, u0 + a); };
    if (this.far || flat || !holes.length) { f(x0, x1, y0, y1); for (const o of holes) { const a = o.x - o.w / 2, b = o.x + o.w / 2; if (o.arch) this.arch(o.pic, o.w, o.t - o.y, o.x, o.y, 0.02); else if (o.glass) this.strip(o.glass, [a, 0.02], [b, 0.02], o.y, o.t, u0 + a); else if (typeof o.pic === 'number') this.wall(o.pic, [a, 0.02], [b, 0.02], o.y, o.t); else this.pic(o.pic, [a, 0.02], [b, 0.02], o.y, o.t); } return this; }
    const lo = Math.min(...holes.map((o) => o.y)), hi = Math.max(...holes.map((o) => o.t)); f(x0, x1, y0, lo); f(x0, x1, hi, y1); let at = x0;
    for (const o of holes) {
      const a = o.x - o.w / 2, b = o.x + o.w / 2, D = -(o.deep ?? 0.08), fr = o.frame ?? 0, fm = o.trim || m; f(at, a, lo, hi); at = b; f(a, b, lo, o.y);
      if (o.arch) {
        const r = o.w / 2, ys = o.t - r, n = o.w < 0.7 ? 6 : 10, p = (k) => { const g = Math.PI * k / n; return [o.x + Math.cos(g) * r, ys + Math.sin(g) * r]; };
        for (let k = 0; k < n; k++) { const [ax, ay] = p(k), [bx, by] = p(k + 1); this.quad(m, [bx, by, 0], [ax, ay, 0], [ax, hi, 0], [bx, hi, 0], false, u0 + bx); this.quad(m, [bx, by, 0], [bx, by, D], [ax, ay, D], [ax, ay, 0]); }
        for (const [q, s] of [[a, 1], [b, -1]]) { if (s > 0) this.quad(m, [q, o.y, 0], [q, o.y, D], [q, ys, D], [q, ys, 0]); else this.quad(m, [q, o.y, D], [q, o.y, 0], [q, ys, 0], [q, ys, D]); }
        this.arch(o.pic, o.w, o.t - o.y, o.x, o.y, D, n);
        if (fr) { const R = r + fr; for (let k = 0; k < n; k++) { const g = Math.PI * k / n, e = Math.PI * (k + 1) / n, P = (s, t, z) => [o.x + Math.cos(s) * t, ys + Math.sin(s) * t, z]; this.quad(fm, P(g, r, 0.05), P(g, R, 0.05), P(e, R, 0.05), P(e, r, 0.05)); if (o.w > 0.6) this.quad(fm, P(g, R, 0.05), P(g, R, 0), P(e, R, 0), P(e, R, 0.05)); } for (const s of [-1, 1]) this.box(fm, fr, ys - o.y, 0.05, o.x + s * (r + fr / 2), o.y, 0.025, 'tbn'); this.box(fm, fr * 1.3, fr * 2.4, 0.1, o.x, o.t - fr * 0.6, 0.04, 'n'); }
      } else {
        f(a, b, o.t, hi); this.quad(m, [a, o.y, 0], [a, o.y, D], [a, o.t, D], [a, o.t, 0]); this.quad(m, [b, o.y, D], [b, o.y, 0], [b, o.t, 0], [b, o.t, D]); this.quad(m, [a, o.t, D], [b, o.t, D], [b, o.t, 0], [a, o.t, 0]); this.quad(m, [a, o.y, 0], [b, o.y, 0], [b, o.y, D], [a, o.y, D]);
        if (o.glass) this.strip(o.glass, [a, D], [b, D], o.y, o.t, u0 + a); else if (typeof o.pic === 'number') this.wall(o.pic, [a, D], [b, D], o.y, o.t); else this.pic(o.pic, [a, D], [b, D], o.y, o.t);
        if (fr) { for (const s of [-1, 1]) this.box(fm, fr, o.t - o.y, 0.05, o.x + s * (o.w / 2 + fr / 2), o.y, 0.025, 'nb' + 't'); this.box(fm, o.w + fr * 2, fr * 1.2, 0.05, o.x, o.t, 0.025, 'n'); }
      }
      if (o.sill) this.box(fm, o.w + 0.1, 0.05, 0.09, o.x, o.y - 0.05, 0.045, 'nweb');
      if (o.hood) { const w = o.w + fr * 2 + 0.12, y = o.t + (o.arch ? fr : fr * 1.2) + 0.02; this.box(fm, w, 0.05, 0.13, o.x, y, 0.065, o.hood === 'ped' ? 'nt' : 'nwe'); if (o.hood === 'ped') this.quad(fm, [o.x - w / 2, y + 0.05, 0.11], [o.x + w / 2, y + 0.05, 0.11], [o.x, y + 0.05 + w * 0.24, 0.11], null).quad(fm, [o.x + w / 2, y + 0.05, 0.11], [o.x + w / 2, y + 0.05, 0], [o.x, y + 0.05 + w * 0.24, 0], [o.x, y + 0.05 + w * 0.24, 0.11]).quad(fm, [o.x - w / 2, y + 0.05, 0], [o.x - w / 2, y + 0.05, 0.11], [o.x, y + 0.05 + w * 0.24, 0.11], [o.x, y + 0.05 + w * 0.24, 0]); }
    }
    f(at, x1, lo, hi); return this;
  }
  /** One face of a building, from a to b: storeys from y0 up, each { h, m, win: { w, y, t (shares of its height), pic, .. }, glass, n (bays; else by `bay`), sill } */
  face(a, b, y0, o) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (L < 1e-3) return this;
    return this.at(a[0], a[1], ry, () => {
      let y = y0; const e = o.edge ?? 0, n = o.n ?? Math.max(0, Math.round((L - e * 2) / (o.bay || 1.1))), few = L < (o.least ?? 0.9) || !n;
      for (const s of o.floors) {
        const m = s.m || o.m, y1 = y + s.h, w = s.win, nn = s.per ? n * s.per : n, step = (L - e * 2) / Math.max(1, nn);
        if (s.glass) { this.strip(s.glass, [0, 0], [L, 0], y, y1, o.u0 || 0); } else if (!w || few) this.wall(m, [0, 0], [L, 0], y, y1, o.u0 || 0);
        else {
          const holes = []; for (let i = 0; i < nn; i++) { if (s.skip && s.skip(i, nn)) continue; const W = Math.min(step * 0.92, w.abs ?? step * w.w), pic = Array.isArray(w.pic) ? w.pic[(i * 7 + Math.round(y * 3)) % w.pic.length] : w.pic; holes.push({ ...w, pic, w: W, x: e + step * (i + 0.5), y: y + s.h * w.y, t: y + s.h * w.t }); }
          this.storey(m, 0, L, y, y1, holes, o.u0 || 0, o.flat);
        }
        if (s.line && !this.far) this.box(s.lm || m, L, s.line, s.lk || 0.06, L / 2, y1 - s.line, (s.lk || 0.06) / 2, 'nwe');
        y = y1;
      }
      // piers (or half columns) between the bays, over floors y .. t
      if (o.pier && !few && !this.far) { const p = o.pier, step = (L - e * 2) / n; for (let i = p.ends === false ? 1 : 0; i <= n - (p.ends === false ? 1 : 0); i++) { const x = Math.min(L - p.w / 2, Math.max(p.w / 2, e + step * i)); if (p.half) this.lathe('flute' + (SKIN[p.m || o.m] || 'G'), [[p.w / 2, p.y], [p.w * 0.43, p.t]], 5, x, 0, { a0: -Math.PI, a1: 0, u: 2.5 }).box(p.m || o.m, p.w * 1.25, (p.t - p.y) * 0.06, p.w * 0.7, x, p.t - (p.t - p.y) * 0.06, p.w * 0.3, 'n'); else { this.box(p.m || o.m, p.w, p.t - p.y, p.d || 0.07, x, p.y, (p.d || 0.07) / 2, 'nb'); if (p.cap !== false) this.box(p.m || o.m, p.w * 1.3, 0.09, (p.d || 0.07) * 1.6, x, p.t - 0.12, (p.d || 0.07) * 0.8, 'n'); } } }
    });
  }
  /** Every face of rings the same way (o; or o(i, a, b, length) for one that differs: null leaves it out). */
  faces(rings, y0, o) { for (const [k, r] of rings.entries()) { let u = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), s = typeof o === 'function' ? o(i, p, q, L, k) : o; if (s) this.face(p, q, y0, { ...s, u0: u }); u += L; }); } return this; }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.T), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.userData.template = true; g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
