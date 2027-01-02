// The traffic of an American city, built here rather than loaded: saloons, pickups, vans, an ambulance, fire engines, a garbage
// truck, a school bus, a cement mixer, articulated lorries, a tanker, tippers, a tow truck, sports cars, motorcycles...
// Real-world metres, front +Z, wheels on y 0, as the GLB vehicles are (city.js scales them all by CAR_UPM).
//
// A body is a skin over cross-sections (Kit.shell): its wings are cut round its wheels, its sides roll in to the roof, its nose
// draws in, and its glass is a skin of its own. Lettering, grilles, lamps, wheels and roller doors are painted on one atlas, which
// also holds every paint as a swatch (dusty toward the sills) with its own gloss, metal and glow: one mesh and one material a
// vehicle, so a kind costs carBatch.js one draw however many of it are about. build(true) is the light model, for far off.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- the atlas: pictures above, swatches below ----
const S = 1024, SH = 2048, PAL_Y = 768, CW = 16, CH = 64; // (its lower half: the people)
// surface: [gloss 0..255 rough, metal, glow]
const SURF = { paint: [62, 40, 0], satin: [120, 30, 0], glass: [22, 120, 0], rubber: [235, 0, 0], plastic: [165, 0, 0], chrome: [70, 200, 0], steel: [105, 190, 0], lamp: [30, 60, 90], tail: [40, 40, 95], cargo: [225, 0, 0] };
// The firms' names are Chicago's, where the traffic was first made; another city's own, line for line
const NAMES = { dc: { sanitation: ['PUBLIC WORKS'], bread: ['Cherry Tree'], concrete: ['TIDEWATER CONCRETE'], plumb: ['DISTRICT'] } };
const PICS = {}; // name -> [x, y, w, h] on the canvas
let _city = '', _letter = null, _half = 1, _ready = null, _people = null, _mat = null, _cv = null, _cells = new Map(), _tex = [];
const rgb = (h, k = 1) => `rgb(${(h >> 16 & 255) * k | 0},${(h >> 8 & 255) * k | 0},${(h & 255) * k | 0})`;

function atlas() {
  if (_mat) return _mat;
  _cv = [0, 1, 2].map((i) => { const c = document.createElement('canvas'); const k = _half * (i ? 0.5 : 1); c.width = S * k; c.height = SH * k; const g = c.getContext('2d'); g.scale(k, k); return g; });
  const [C, R, E] = _cv;
  C.fillStyle = '#888'; C.fillRect(0, 0, S, SH); R.fillStyle = 'rgb(0,205,0)'; R.fillRect(0, 0, S, SH); E.fillStyle = '#000'; E.fillRect(0, 0, S, SH); if (_people) C.drawImage(_people.picture, 0, S, S, S);
  const pic = (name, x, y, w, h, surf, draw) => { PICS[name] = [x, y, w, h]; const [r, m, e] = SURF[surf]; R.fillStyle = `rgb(0,${r},${m})`; R.fillRect(x, y, w, h); C.save(); C.beginPath(); C.rect(x, y, w, h); C.clip(); C.translate(x, y); draw(C, w, h); C.restore(); if (e) { E.save(); E.globalAlpha = e / 255; E.drawImage(C.canvas, x * _half, y * _half, w * _half, h * _half, x, y, w, h); E.restore(); } };
  const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const shine = (c, x, y, r, a, b) => { const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); return g; };
  // wheels, seen from the side
  pic('alloy', 0, 0, 192, 192, 'steel', (c, w) => {
    const m = w / 2; c.fillStyle = '#101113'; c.fillRect(0, 0, w, w); disc(c, m, m, 92, shine(c, m, m, 92, '#8d9297', '#d5d8da')); disc(c, m, m, 83, '#15171a'); disc(c, m, m, 58, '#3a3d40'); disc(c, m, m, 50, '#25272a');
    for (let i = 0; i < 5; i++) { c.save(); c.translate(m, m); c.rotate(i * Math.PI * 0.4); for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#c9cdd0' : '#9da2a6'; c.beginPath(); c.moveTo(s * 3, 10); c.lineTo(s * 24, 84); c.lineTo(s * 10, 86); c.lineTo(0, 30); c.fill(); } c.restore(); }
    disc(c, m, m, 24, '#aeb3b6'); disc(c, m, m, 13, '#3c4043'); for (let i = 0; i < 5; i++) disc(c, m + Math.cos(i * 1.257) * 18, m + Math.sin(i * 1.257) * 18, 2.6, '#26282a');
  });
  const truckWheel = (c, w, out, rim) => { const m = w / 2; c.fillStyle = '#101113'; c.fillRect(0, 0, w, w); disc(c, m, m, 92, shine(c, m, m, 92, rim[0], rim[1])); disc(c, m, m, 80, rim[2]); disc(c, m, m, 70, shine(c, m, m, 70, rim[0], rim[1])); for (let i = 0; i < 8; i++) disc(c, m + Math.cos(i * 0.785) * 54, m + Math.sin(i * 0.785) * 54, 10, '#131416'); disc(c, m, m, 38, rim[2]); for (let i = 0; i < 10; i++) disc(c, m + Math.cos(i * 0.628) * 31, m + Math.sin(i * 0.628) * 31, 4, '#d8dadb'); disc(c, m, m, 21, shine(c, m, m, 21, '#6c7074', '#dfe1e2')); disc(c, m, m, 9, '#44484b'); };
  pic('trucksteel', 192, 0, 192, 192, 'steel', (c, w) => truckWheel(c, w, 0, ['#8f9294', '#d6d8d8', '#5d6062']));
  pic('truckred', 384, 0, 192, 192, 'steel', (c, w) => truckWheel(c, w, 0, ['#5d1512', '#9c2a22', '#3d0f0d']));
  // faces
  pic('grille', 576, 0, 192, 64, 'plastic', (c, w, h) => { c.fillStyle = '#0c0d0f'; c.fillRect(0, 0, w, h); c.fillStyle = '#4b4f53'; for (let y = 7; y < h; y += 11) c.fillRect(4, y, w - 8, 3); for (let x = 12; x < w; x += 16) c.fillRect(x, 4, 2, h - 8); c.strokeStyle = '#a8adb1'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); });
  pic('mesh', 576, 64, 192, 64, 'plastic', (c, w, h) => { c.fillStyle = '#0a0b0c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f3235'; c.lineWidth = 1.5; for (let x = -h; x < w; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); } });
  pic('truckgrille', 768, 0, 128, 128, 'chrome', (c, w, h) => { c.fillStyle = '#c4c8ca'; c.fillRect(0, 0, w, h); c.fillStyle = '#0d0e10'; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = '#9ba0a3'; for (let x = 16; x < w - 12; x += 10) c.fillRect(x, 8, 5, h - 16); c.fillStyle = '#d6d9da'; c.fillRect(8, h / 2 - 3, w - 16, 6); });
  pic('headlamp', 896, 0, 128, 64, 'lamp', (c, w, h) => {
    c.fillStyle = '#5b6166'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 4, 0, h - 4); g.addColorStop(0, '#7d868c'); g.addColorStop(0.45, '#b9c2c6'); g.addColorStop(0.55, '#8d969b'); g.addColorStop(1, '#5f686e'); c.fillStyle = g; c.fillRect(4, 4, 98, h - 8);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let x = 8; x < 100; x += 8) c.fillRect(x, 4, 3, h - 8); const r = c.createRadialGradient(53, 32, 2, 53, 32, 26); r.addColorStop(0, '#fbf6e2'); r.addColorStop(0.45, 'rgba(235,232,214,.65)'); r.addColorStop(1, 'rgba(200,206,208,0)'); c.fillStyle = r; c.fillRect(4, 4, 98, h - 8); c.fillStyle = '#c97f28'; c.fillRect(105, 4, 19, h - 8);
  });
  pic('led', 896, 128 + 32, 128, 32, 'lamp', (c, w, h) => { c.fillStyle = '#1b2024'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#59636a'); g.addColorStop(1, '#262c31'); c.fillStyle = g; c.fillRect(3, 3, w - 6, h - 6); for (const x of [30, 50, 70]) { c.fillStyle = '#12161a'; c.fillRect(x - 8, 11, 16, 14); c.fillStyle = '#aab4b9'; c.fillRect(x - 6, 13, 12, 10); c.fillStyle = '#eef0ea'; c.fillRect(x - 3, 15, 6, 6); } c.fillStyle = '#f3f5f0'; c.fillRect(6, 4, 104, 4); c.fillStyle = '#d98a2a'; c.fillRect(86, 11, 34, 14); });
  pic('ledtail', 384, 704, 128, 32, 'tail', (c, w, h) => { c.fillStyle = '#5a0c0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c91d18'; c.fillRect(3, 4, w - 6, 10); c.fillRect(3, 4, 36, 24); c.fillStyle = '#e8ddd6'; c.fillRect(46, 18, 30, 9); c.fillStyle = '#c9761f'; c.fillRect(82, 18, 40, 9); });
  pic('backglass', 384, 736, 128, 32, 'glass', (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5c6f7b'); g.addColorStop(1, '#1d262c'); c.fillStyle = '#101214'; c.fillRect(0, 0, w, h); c.fillStyle = g; c.fillRect(4, 3, w - 8, h - 6); });
  pic('taillamp', 896, 64, 64, 96, 'tail', (c, w, h) => { c.fillStyle = '#6d0d0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4201b'; c.fillRect(5, 5, w - 10, 40); c.fillStyle = '#e7e2dc'; c.fillRect(5, 49, w - 10, 14); c.fillStyle = '#c97a1f'; c.fillRect(5, 67, w - 10, 22); c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 5; y < h; y += 6) c.fillRect(5, y, w - 10, 1.5); });
  pic('plate', 960, 64, 64, 32, 'plastic', (c, w, h) => { c.fillStyle = '#e4e6e4'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8232b'; c.font = 'bold 17px Arial'; c.textAlign = 'center'; c.fillText('KJU 818', w / 2, 25, w - 10); c.fillStyle = '#33518a'; c.fillRect(0, 0, w, 5); });
  pic('placard', 960, 96, 64, 64, 'plastic', (c, w, h) => { c.fillStyle = '#c2261f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#fff'; c.font = 'bold 21px Arial'; c.textAlign = 'center'; c.fillText('1203', w / 2, 40); });
  // panels
  const g0 = (c, w, h, col) => { c.fillStyle = col; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(0.75, 'rgba(60,45,30,.0)'); g.addColorStop(1, 'rgba(60,45,30,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  pic('trailer', 0, 192, 512, 128, 'satin', (c, w, h) => { g0(c, w, h, '#c9cbc9'); for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, 0, 1.5, h); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 2, 0, 1.5, h); } c.fillStyle = '#8f9496'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 9, w, 9); for (let x = 0; x < w; x += 32) { c.fillStyle = x % 64 ? '#d8d8d4' : '#b3201c'; c.fillRect(x, h - 8, 26, 4); } c.fillStyle = '#9e2420'; c.font = 'italic bold 54px Arial'; c.textAlign = 'center'; c.fillText('TITAN FREIGHT', w / 2, 78); });
  pic('trailerblue', 0, 320, 512, 128, 'satin', (c, w, h) => { g0(c, w, h, '#d4d6d4'); c.fillStyle = '#23508c'; c.fillRect(0, 0, w, 42); c.fillRect(0, 96, w, 10); for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x, 0, 1.5, h); } c.fillStyle = '#8f9496'; c.fillRect(0, h - 9, w, 9); for (let x = 0; x < w; x += 32) { c.fillStyle = x % 64 ? '#d8d8d4' : '#b3201c'; c.fillRect(x, h - 8, 26, 4); } c.fillStyle = '#eef0ee'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText('GREAT LAKES COLD STORAGE', w / 2, 33); });
  pic('roller', 512, 192, 128, 128, 'satin', (c, w, h) => { g0(c, w, h, '#b4b7b7'); for (let y = 0; y < h; y += 13) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(0, y + 3, w, 2); } c.strokeStyle = '#6d7173'; c.lineWidth = 6; c.strokeRect(0, 0, w, h); c.fillStyle = '#3a3d3f'; c.fillRect(w / 2 - 10, h - 20, 20, 6); });
  pic('doors', 640, 192, 128, 128, 'satin', (c, w, h) => { g0(c, w, h, '#c4c6c5'); c.fillStyle = '#26282a'; c.fillRect(w / 2 - 1.5, 0, 3, h); for (const x of [28, 46, 82, 100]) { c.fillStyle = '#7d8284'; c.fillRect(x, 4, 4, h - 8); c.fillStyle = '#3e4244'; c.fillRect(x - 5, h * 0.62, 14, 6); } c.strokeStyle = '#7b7f81'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); for (const x of [6, 108]) { c.fillStyle = '#b3201c'; c.fillRect(x, h - 10, 16, 5); } });
  pic('locker', 768, 192, 128, 128, 'steel', (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#9da2a5'); g.addColorStop(0.5, '#cfd2d3'); g.addColorStop(1, '#8a8f92'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 10) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(6, y, w - 12, 1.6); } c.strokeStyle = '#5b5f62'; c.lineWidth = 5; c.strokeRect(1, 1, w - 2, h - 2); c.fillStyle = '#2f3234'; c.fillRect(w / 2 - 13, h - 18, 26, 7); });
  pic('gauges', 896, 192, 128, 128, 'steel', (c, w, h) => { c.fillStyle = '#8f9497'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = 22 + (i % 3) * 42, y = 20 + (i / 3 | 0) * 30; disc(c, x, y, 11, '#26282a'); disc(c, x, y, 9, '#e8e8e2'); c.fillStyle = '#b3201c'; c.fillRect(x - 1, y - 7, 2, 8); } for (const x of [30, 64, 98]) { disc(c, x, 110, 12, '#c4a04a'); disc(c, x, 110, 7, '#2a2c2e'); } });
  const words = (name, x, y, w, h, bg, fg, all, surf = 'paint') => pic(name, x, y, w, h, surf, (c) => { const own = NAMES[_city]?.[name], lines = all.map((l, i) => (own?.[i] ? [own[i], ...l.slice(1)] : l)); c.fillStyle = bg; c.fillRect(0, 0, w, h); c.textAlign = 'center'; for (const [t, size, ty, col, font] of lines) { c.fillStyle = col || fg; c.font = `${font || 'bold'} ${size}px Arial`; c.fillText(t, w / 2, ty, w - 8); } });
  words('school', 512, 320, 256, 48, '#d99a1a', '#17181a', [['SCHOOL BUS', 38, 38]]);
  words('ambulance', 768, 320, 256, 64, '#d4d5d1', '#c4401a', [['AMBULANCE', 38, 42]]);
  words('fire', 512, 368, 256, 48, '#a11a17', '#e8d9a0', [['FIRE DEPT', 38, 37]]);
  words('parcel', 768, 448, 256, 64, '#4a3222', '#d2a63c', [['PARCELWAY', 36, 45]]);
  _letter = () => {
    words('sanitation', 768, 384, 256, 64, '#c6c8c4', '#22528c', [['STREETS & SANITATION', 21, 26], ['KEEP IT CLEAN', 20, 52, '#3d7a45']]);
    words('bread', 512, 416, 256, 96, '#cfcdc4', '#23568c', [['Lakeside', 40, 42, '#a0321f', 'italic bold'], ['BAKING CO.', 30, 78]]);
    words('concrete', 768, 512, 256, 64, '#d2d3cf', '#a82f1a', [['PRAIRIE CONCRETE', 26, 42]]);
    words('plumb', 512, 576, 256, 96, '#cccdc9', '#22528c', [['HALSTED', 36, 40], ['PLUMBING & HEATING', 23, 72, '#b0301f']]);
  }; _letter(); // (what is lettered anew for a city: NAMES)
  words('taco', 0, 448, 256, 96, '#c7852a', '#7e1f17', [['TACOS', 50, 52], ['AL CARB\u00d3N', 26, 82, '#f0e4c4']]);
  words('ice', 256, 448, 256, 96, '#e4dfd2', '#c65a84', [['Swirly\u2019s', 48, 50, '#c65a84', 'italic bold'], ['ICE CREAM', 28, 82, '#3f8a9c']]);
  words('tours', 512, 512, 256, 64, '#961b20', '#f0d9a0', [['SKYLINE TOURS', 32, 43]]);
  words('towing', 0, 544, 256, 64, '#8f1a1f', '#f1ece0', [['METRO TOWING', 32, 32], ['24 HR', 20, 56, '#e8c23a']]);
  words('fuel', 256, 544, 256, 64, '#b9bdbf', '#2a4f86', [['MIDWAY FUELS', 32, 43]], 'steel');
  words('electric', 768, 576, 256, 96, '#2f4f78', '#eceadf', [['VOLT BROS.', 38, 42, '#e8c23a'], ['ELECTRIC', 28, 76]]);
  words('cab', 0, 704, 128, 32, '#e8a80c', '#17181a', [['TAXI', 28, 17]]); words('dsny', 128, 704, 256, 32, '#d4d6d2', '#3d6b3a', [['CITY SANITATION', 25, 17]]);
  // (Washington's: the names on its police cars are those they bear; the food trucks' are nobody's)
  words('mpd', 768, 672, 128, 24, '#d3d5d3', '#1c2f66', [['METROPOLITAN', 14, 11], ['POLICE', 12, 22, '#a3202a']]); words('parkpolice', 896, 672, 128, 24, '#1d3f7a', '#e9eae6', [['U.S. PARK POLICE', 14, 17]]);
  words('uscp', 768, 696, 128, 24, '#d3d5d3', '#16181c', [['U.S. CAPITOL', 13, 11], ['POLICE', 13, 23]]); words('usss', 896, 696, 128, 24, '#d3d5d3', '#1a1c20', [['SECRET SERVICE', 13, 11], ['POLICE', 12, 22, '#8a6a1c']]);
  words('metrobus', 768, 720, 128, 24, '#a81f27', '#f0efec', [['metrobus', 23, 18]]); words('dest', 896, 720, 128, 24, '#0a0b0c', '#f2a21c', [['D70  ARCHIVES', 16, 18]], 'lamp');
  words('dctaxi', 768, 744, 128, 24, '#8f9698', '#7c1519', [['D.C. TAXI', 21, 20]]); words('mail', 896, 744, 128, 24, '#d6d8d6', '#1d3a7c', [['U.S. MAIL', 20, 19, '#1d3a7c', 'italic bold']]);
  words('halal', 0, 736, 128, 32, '#1f6b46', '#f3e9c8', [['HALAL GYRO', 20, 23]]); words('arepa', 128, 736, 128, 32, '#d9a51f', '#7a1c18', [['EMPANADAS', 21, 24]]); words('noodle', 256, 736, 128, 32, '#6f2150', '#f4d9a2', [['BUBBLE TEA', 20, 24]]);
  pic('star', 0, 608, 96, 96, 'paint', (c, w) => { c.fillStyle = '#d4d5d1'; c.fillRect(0, 0, w, w); c.fillStyle = '#1f5cae'; for (let i = 0; i < 3; i++) { c.save(); c.translate(48, 48); c.rotate(i * Math.PI / 3); c.fillRect(-10, -42, 20, 84); c.restore(); } c.fillStyle = '#eef0ee'; c.fillRect(46, 18, 4, 60); });
  pic('stop', 96, 608, 96, 96, 'paint', (c, w) => { c.fillStyle = '#222'; c.fillRect(0, 0, w, w); c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(48 + Math.cos(i * 0.785 + 0.39) * 46, 48 + Math.sin(i * 0.785 + 0.39) * 46); c.fillStyle = '#b81f1c'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#fff'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('STOP', 48, 59); });
  pic('chevron', 192, 608, 192, 96, 'paint', (c, w, h) => { c.fillStyle = '#d9c22e'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3201c'; for (let x = -h; x < w; x += 48) for (const s of [0, 1]) { c.beginPath(); const X = s ? w - x : x; const d = s ? -1 : 1; c.save(); c.beginPath(); c.rect(s ? w / 2 : 0, 0, w / 2, h); c.clip(); c.beginPath(); c.moveTo(X, h); c.lineTo(X + d * 24, h); c.lineTo(X + d * (24 + h), 0); c.lineTo(X + d * h, 0); c.fill(); c.restore(); } });
  pic('planks', 384, 608, 128, 96, 'cargo', (c, w, h) => { for (let y = 0; y < h; y += 12) { c.fillStyle = ['#7d6245', '#8a6d4d', '#73593e', '#866a4a'][(y / 12) % 4]; c.fillRect(0, y, w, 11); c.fillStyle = '#4a3827'; c.fillRect(0, y + 11, w, 1); } });
  pic('dirt', 512, 672, 128, 96, 'cargo', (c, w, h) => { c.fillStyle = '#6b5640'; c.fillRect(0, 0, w, h); let q = 7; for (let i = 0; i < 700; i++) { q = (q * 16807) % 2147483647; const x = q % w, y = (q >> 8) % h, k = 0.6 + (q % 97) / 120; c.fillStyle = rgb(0x6b5640, k); c.fillRect(x, y, 2 + q % 3, 2 + q % 2); } });
  pic('vent', 640, 672, 128, 96, 'plastic', (c, w, h) => { c.fillStyle = '#1b1d1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4e51'; for (let y = 6; y < h; y += 12) c.fillRect(6, y, w - 12, 5); });
  for (const fn of _more) fn(pic);
  _tex = _cv.map((g, i) => { const t = new THREE.CanvasTexture(g.canvas); if (i !== 1) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  _mat = new THREE.MeshStandardMaterial({ name: 'fleet', color: 0xffffff, map: _tex[0], roughnessMap: _tex[1], metalnessMap: _tex[1], roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: _tex[2], emissiveIntensity: 1 });
  return _mat;
}
const _more = [];
/** A city's own pictures for the atlas: fn(pic), pic as above. Free for them: 384 x 64 at 0, 704 and 256 x 96 at 768, 672 (sfVehicles.js has both). Before anything is built. */
export const fleetPictures = (fn) => { _more.push(fn); };
/** Where a paint of a surface is on the atlas (made the first time it is asked for). */
function swatch(color, surf) {
  atlas();
  const k = color * 16 + Object.keys(SURF).indexOf(surf);
  let n = _cells.get(k);
  if (n === undefined) {
    _cells.set(k, n = _cells.size);
    const x = (n % 64) * CW, y = PAL_Y + Math.floor(n / 64) * CH, [r, m, e] = SURF[surf], [C, R, E] = _cv;
    const g = C.createLinearGradient(0, y + 6, 0, y + CH - 6); g.addColorStop(0, rgb(color));
    if (surf === 'paint' || surf === 'satin' || surf === 'steel') { g.addColorStop(0.45, rgb(color, 0.97)); g.addColorStop(0.8, rgb(color, 0.8)); g.addColorStop(1, rgb(color, 0.55)); } else if (surf === 'glass') { g.addColorStop(0, rgb(color, 1.7)); g.addColorStop(1, rgb(color, 0.4)); } else g.addColorStop(1, rgb(color, 0.86)); // (road dirt, up from the sills)
    C.fillStyle = g; C.fillRect(x, y, CW, CH); R.fillStyle = `rgb(0,${r},${m})`; R.fillRect(x, y, CW, CH); E.fillStyle = rgb(color, e / 255); E.fillRect(x, y, CW, CH);
    for (const t of _tex) t.needsUpdate = true;
  }
  return [(n % 64 + 0.5) * CW / S, PAL_Y + Math.floor(n / 64) * CH];
}

const BLACK = 0x1a1b1d, DARK = 0x0d1013, CHROME = 0xd9dbda, STEEL = 0x8d9396, WHITE = 0xd0d1cd;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** A line of [z, y] points, read at z (they run from front to back or back to front). */
const along = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0]); return (z) => { if (z <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (z <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; }; };

export class Kit {
  constructor(low) { this.low = low; this.list = []; }
  _put(g, x, y, z, rx, ry, rz) {
    if (rx || ry || rz) { g.rotateZ(rz); g.rotateX(rx); g.rotateY(ry); }
    g.translate(x, y, z); if (g.index) g = g.toNonIndexed(); this.list.push(g); return g;
  }
  /** A shape in one paint, moved to x, y, z. */
  add(color, surf, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = this._put(g, x, y, z, rx, ry, rz); const [u, py] = swatch(color, surf), p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = u; uv[i * 2 + 1] = 1 - (py + 6 + (CH - 12) * (1 - clamp((p.getY(i) - 0.15) / 1.5, 0, 1))) / SH; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return this;
  }
  /** A flat picture off the atlas, w by h, facing +z before its turn. */
  pic(name, w, h, x, y, z, ry = 0, rx = 0) {
    atlas(); const [px, py, pw, ph] = PICS[name], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, e = 1.5;
    for (let i = 0; i < 4; i++) uv.setXY(i, (px + e + uv.getX(i) * (pw - 2 * e)) / S, 1 - (py + e + (1 - uv.getY(i)) * (ph - 2 * e)) / SH);
    this._put(g, x, y, z, rx, ry, 0); return this;
  }
  /** ...on both sides, a hair off x. */
  sides(name, w, h, x, y, z) { return this.pic(name, w, h, x, y, z, Math.PI / 2).pic(name, w, h, -x, y, z, -Math.PI / 2); }
  /** A block with its edges taken off (r), standing on y. */
  box(color, w, h, l, x, y, z, r = 0, surf = 'paint', rx = 0) {
    r = Math.min(r, w / 2.2, h / 2.2, l / 2.2);
    if (!r || this.low) return this.add(color, surf, new THREE.BoxGeometry(w, h, l), x, y + h / 2, z, rx);
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, l / 2], v = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i); let L = 0;
      for (let a = 0; a < 3; a++) { const s = Math.sign(v[a]), out = Math.abs(v[a]) > 0.4; q[a] = s * (H[a] - r); v[a] = out ? s : 0; }
      const face = [n.getX(i), n.getY(i), n.getZ(i)], edge = v.filter(Boolean).length;
      // (a face's own corner points lie r in from its edge: flat face, rolled edge)
      for (let a = 0; a < 3; a++) L += v[a] * v[a]; L = Math.sqrt(L) || 1;
      p.setXYZ(i, q[0] + v[0] / L * r, q[1] + v[1] / L * r, q[2] + v[2] / L * r); if (edge > 1) n.setXYZ(i, v[0] / L, v[1] / L, v[2] / L); else n.setXYZ(i, ...face);
    }
    return this.add(color, surf, g, x, y + h / 2, z, rx);
  }
  rod(color, r, l, x, y, z, axis = 'y', surf = 'chrome', r1 = r, n = this.low ? 6 : 10) { return this.add(color, surf, new THREE.CylinderGeometry(r1, r, l, n), x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0); }
  /** A round bar from a to b. */
  limb(a, b, r, color = 0x2b2a2a, surf = 'steel') {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, d.length(), this.low ? 3 : 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(color, surf, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /** Rows of points skinned over, smooth across; at(i, j) paints the patch from row i, point j: [colour, surface]. */
  skin(rows, at) {
    const m = rows[0].length, pos = rows.flat(2), g = new THREE.BufferGeometry(), idx = [], keep = [];
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); keep.push(at(i, j)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const N = g.attributes.normal, by = new Map();
    keep.forEach((k, q) => { if (!k) return; const key = k[0] + k[1]; let o = by.get(key); if (!o) by.set(key, o = { k, p: [], n: [] }); for (let t = q * 6; t < q * 6 + 6; t++) { const v = idx[t]; o.p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); o.n.push(N.getX(v), N.getY(v), N.getZ(v)); } });
    for (const { k, p, n } of by.values()) { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); this.add(k[0], k[1], h); }
    return this;
  }
  /**
   * Bodywork. o: c its paint, z0/z1 back and front, w, sill, deck [[z, y]...] (bonnet, waist and boot), wheels [z...], r (tyre),
   * roof [[z, y]...] (from the foot of the screen to the foot of the rear window; none: open), tumble (how far the sides lean
   * in), nose (how much the ends draw in), pillars [z...], blind [[z0, z1]...] (metal where a side window would be), top (roof paint),
   * rear: false for a tail without glass, trim: the paint under the crease.
   */
  shell(o) {
    const { c, z0, z1, w, sill = 0.24, wheels = [], r = 0.34, nose = 0.13, tumble = 0.17, trim } = o, deck = along(o.deck), R = r + 0.085, half = w / 2, zm = (z0 + z1) / 2, L = z1 - z0;
    const hw = (z) => half * (1 - nose * smooth((Math.abs(z - zm) - (L / 2 - 0.62)) / 0.62) ** 1.6);
    const foot = (z) => { let y = sill + 0.1 * smooth((Math.abs(z - zm) - (L / 2 - 0.5)) / 0.5); for (const q of wheels) { const d = Math.abs(z - q); if (d < R) y = Math.max(y, r + Math.sqrt(R * R - d * d)); } return y; };
    const sec = (z) => { const d = deck(z), y = Math.min(foot(z), d - 0.12), h = hw(z); return [[h * 0.955, y], [h * 0.997, lerp(y, d, 0.3)], [h, lerp(y, d, 0.6)], [h * 0.985, lerp(y, d, 0.84)], [h * 0.93, d - 0.012], [h * 0.55, d + 0.018], [0, d + 0.028]]; };
    this._sec = sec; this._hw = hw; this._deck = deck;
    const Z = new Set([z0, z1, z0 + 0.05, z1 - 0.05, z0 + 0.16, z1 - 0.16]); for (const [z] of o.deck) if (z > z0 && z < z1) Z.add(z);
    const n = this.low ? 7 : 20; for (let i = 1; i < n; i++) Z.add(z0 + L * i / n);
    for (const q of wheels) for (const k of this.low ? [-1.001, -0.6, 0, 0.6, 1.001] : [-1.001, -0.97, -0.82, -0.55, -0.2, 0.2, 0.55, 0.82, 0.97, 1.001]) Z.add(q + R * k);
    let zs = [...Z].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b); zs = zs.filter((z, i) => !i || z - zs[i - 1] > 0.004);
    const full = (s, z) => [...s.map(([x, y]) => [x, y, z]), ...s.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])];
    const rows = zs.map((z) => full(sec(z), z)), end = (row, z, s) => { const y0 = row[0][1], y1 = row[6][1], m = (y0 + y1) / 2; return [row.map(([x, y]) => [x * 0.9, lerp(m, y, 0.86), z + s * 0.02]), row.map(([x]) => [x * 0.5, m, z + s * 0.03])]; };
    const a = end(rows[0], z0, -1), b = end(rows[rows.length - 1], z1, 1);
    this.skin([a[1], a[0], ...rows, b[0], b[1]], (i, j) => [trim && (j === 0 || j === 11) ? trim : c, trim && (j === 0 || j === 11) ? 'plastic' : 'paint']);
    // the dark behind the wheels and under the floor
    this._sill = sill; this._ends = [z0, z1]; this._cab = null;
    this.box(DARK, w * 0.78, Math.max(0.12, Math.min(deck(zm), deck(z1 - 0.32), deck(z0 + 0.32)) - sill - 0.12), L - 0.62, 0, sill + 0.02, zm, 0, 'rubber');
    if (o.roof) {
      const top = along(o.roof), zr = o.roof.map((p) => p[0]), a0 = Math.min(...zr), a1 = Math.max(...zr), sorted = [...o.roof].sort((p, q) => p[0] - q[0]), back = sorted[1][0], front = sorted[sorted.length - 2][0], pil = o.pillars || [], blind = o.blind || [];
      const YZ = new Set([a0, a1, ...zr]); const m = this.low ? 4 : 14; for (let i = 1; i < m; i++) YZ.add(lerp(a0, a1, i / m)); for (const p of pil) { YZ.add(p - 0.045); YZ.add(p + 0.045); } for (const [p, q] of blind) { YZ.add(clamp(p, a0, a1)); YZ.add(clamp(q, a0, a1)); }
      let ys = [...YZ].sort((p, q) => p - q); ys = ys.filter((z, i) => !i || z - ys[i - 1] > 0.004);
      const g = (z) => { const b = deck(z) - 0.02, t = Math.max(b + 0.01, top(z)), h0 = hw(z) * 0.93, at = (y) => h0 - tumble * (y - b); return [[h0, b], [at(lerp(b, t, 0.07)), lerp(b, t, 0.07)], [at(lerp(b, t, 0.88)), lerp(b, t, 0.88)], [at(t) - 0.025, t - 0.018], [(at(t)) * 0.86, t + 0.004], [at(t) * 0.45, t + 0.022], [0, t + 0.028]]; };
      this._cab = [a0, a1, g];
      const paint = [c, 'paint'], glass = [0x33434e, 'glass'], roof = o.top ? [o.top, 'paint'] : paint, A = 0.075;
      this.skin(ys.map((z) => full(g(z), z)), (i, j) => {
        const z = (ys[i] + ys[i + 1]) / 2, q = j > 5 ? 11 - j : j, hgt = top(z) - deck(z);
        if (q === 1) return hgt < 0.16 || pil.some((p) => Math.abs(z - p) < 0.045) || blind.some(([p, s]) => z > p && z < s) || z > a1 - A || z < a0 + A ? paint : glass;
        if (q === 4 || q === 5) return z > front ? (o.screen === false ? paint : glass) : z < back ? (o.rear === false ? paint : glass) : roof;
        return q === 3 && (z > front || z < back) ? [BLACK, 'plastic'] : q === 0 ? [BLACK, 'plastic'] : paint;
      });
    }
    return this;
  }
  /** Is this point inside the last shell? */
  _in(x, y, z) {
    x = Math.abs(x); const wide = (s) => { if (y < s[0][1]) return -1; for (let j = 1; j < s.length; j++) if (y <= s[j][1]) return lerp(s[j - 1][0], s[j][0], (y - s[j - 1][1]) / Math.max(1e-6, s[j][1] - s[j - 1][1])); return -1; };
    if (z >= this._ends[0] - 0.02 && z <= this._ends[1] + 0.02 && x <= wide(this._sec(clamp(z, ...this._ends)))) return true;
    return !!this._cab && z >= this._cab[0] && z <= this._cab[1] && x <= wide(this._cab[2](z));
  }
  /** A picture laid on the bodywork: a grid of points, each run in along its ray until it meets the body. ray(u, v) -> [from, direction]. */
  _lay(name, ray, nu, nv, off = 0.012) {
    const [px, py, pw, ph] = PICS[name], pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, [p, d] = ray(u, v); let t = 0; while (t < 1.6 && !this._in(p[0] + d[0] * t, p[1], p[2] + d[1] * t)) t += 0.012;
      if (t >= 1.6) t = 0.9; t -= off; pos.push(p[0] + d[0] * t, p[1], p[2] + d[1] * t); uv.push((px + 1.5 + u * (pw - 3)) / S, 1 - (py + 1.5 + (1 - v) * (ph - 3)) / SH);
      if (i && j) { const a = (j - 1) * (nu + 1) + i - 1; idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); this.list.push(g.toNonIndexed()); return this;
  }
  /** ...on the nose (f 1) or the tail (-1), w by h with its middle at x, y. */
  face(name, w, h, x, y, f = 1, off) { const Z = (f > 0 ? this._ends[1] : this._ends[0]) + f * 0.4; return this._lay(name, (u, v) => [[x + f * (u - 0.5) * w, y + (v - 0.5) * h, Z], [0, -f]], this.low ? 2 : 6, this.low ? 1 : 3, off); }
  /** ...round a corner of it: from in on the face to a0 radians short of the side. */
  corner(name, h, y, f, from, to, inn = 0.36) {
    const [z0, z1] = this._ends, cz = f > 0 ? z1 - inn : z0 + inn, cx = this._hw(f > 0 ? z1 : z0) - inn * 0.55;
    for (const s of [-1, 1]) this._lay(name, (u, v) => { const k = s * f > 0 ? u : 1 - u, t = lerp(from, to, k), dx = s * Math.sin(t), dz = f * Math.cos(t); return [[s * cx + dx * 0.95, y + (v - 0.5) * h, cz + dz * 0.95], [-dx, -dz]]; }, this.low ? 3 : 8, this.low ? 1 : 3, 0.014);
    return this;
  }
  /** A gap between panels: a dark line down both sides of the last shell at z, from the foot y0 to its shoulder. */
  gap(zs, y0 = 0.3, k = 0.96) {
    if (this.low) return this;
    for (const z of zs) { const s = this._sec(z), pts = []; for (let i = 0; i <= 5; i++) { const y = lerp(y0, s[4][1] * k, i / 5); let x = s[0][0]; for (let j = 1; j < 5; j++) if (y >= s[j - 1][1]) x = lerp(s[j - 1][0], s[j][0], clamp((y - s[j - 1][1]) / (s[j][1] - s[j - 1][1]), 0, 1)); pts.push([x + 0.004, y]); }
      for (const sd of [-1, 1]) this.skin([pts.map(([x, y]) => [sd * x, y, z - 0.008 * sd]), pts.map(([x, y]) => [sd * x, y, z + 0.008 * sd])], () => [0x0b0c0d, 'rubber']); }
    return this;
  }
  /** Door handles, on the shoulder at each z. */
  handles(zs, y, color = CHROME) { if (!this.low) for (const z of zs) for (const s of [-1, 1]) this.box(color, 0.035, 0.035, 0.17, s * (this._hw(z) * 0.985 + 0.008), y, z, 0.012, color === CHROME ? 'chrome' : 'paint'); return this; }
  mirrors(color, x, y, z, k = 1) { for (const s of [-1, 1]) { this.box(color, 0.2 * k, 0.15 * k, 0.11 * k, s * (x + 0.1 * k), y, z, 0.04 * k); if (!this.low) this.add(0x9fb0ba, 'chrome', new THREE.PlaneGeometry(0.16 * k, 0.1 * k), s * (x + 0.1 * k), y + 0.075 * k, z - 0.056 * k, 0, Math.PI); } return this; }
  /** Axles: a rolled tyre with its rim painted on; pic the kind of rim, dual: twin tyres inside the track tw. */
  wheels(r, tw, zs, w = 0.23, rim = 'alloy', k = 0.72) {
    const n = this.low ? 10 : 22, e = Math.min(0.05, r * 0.13), prof = this.low ? [[r * k, -w / 2], [r, -w / 2], [r, w / 2], [r * k, w / 2]] : [[r * k, -w / 2 + 0.015], [r * (k + 0.06), -w / 2], [r - e * 0.9, -w / 2], [r - e * 0.2, -w / 2 + e * 0.6], [r, -w / 2 + e * 1.5], [r, w / 2 - e * 1.5], [r - e * 0.2, w / 2 - e * 0.6], [r - e * 0.9, w / 2], [r * (k + 0.06), w / 2], [r * k, w / 2 - 0.015]];
    for (const z of zs) for (const s of [-1, 1]) {
      const x = s * (tw / 2 - w / 2); this.add(0x1b1c1d, 'rubber', new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), n), x, r, z, 0, 0, Math.PI / 2);
      const g = new THREE.CircleGeometry(r * k + 0.004, n), uv = g.attributes.uv, [px, py, pw, ph] = PICS[rim]; for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + pw * (0.5 + (uv.getX(i) - 0.5) * 0.965)) / S, 1 - (py + ph * (0.5 + (uv.getY(i) - 0.5) * 0.965)) / SH);
      this._put(g, s * (tw / 2 - 0.022), r, z, 0, s * Math.PI / 2, 0);
    }
    return this;
  }
  /** Lamps at the corners, their faces turned a little round them. */
  lamps(w, y, zf, zb, o = {}) {
    const { hw = 0.42, hh = 0.17, tw = 0.17, th = 0.26, yb = y, turn = 0.28, in: inn = 0.02 } = o;
    for (const s of [-1, 1]) { this.pic('headlamp', hw, hh, s * (w / 2 - hw / 2 - inn), y, zf, s * turn, -0.06); if (tw > 0.01) this.pic('taillamp', tw, th, s * (w / 2 - tw / 2 - inn), yb, zb, Math.PI - s * turn); }
    return this;
  }
  plates(y0, zf, y1, zb) { return this.pic('plate', 0.32, 0.16, 0, y0, zf).pic('plate', 0.32, 0.16, 0, y1, zb, Math.PI); }
  /** One of the people (tools/build_vehicle_people.py): the seat they are on at x, y, z, or their feet if they stand. */
  person(name, x, y, z, ry = 0) {
    const g = _people && (this.low && _people[name + '_low'] || _people[name]); if (!g) return this;
    atlas(); const q = g.index ? g.toNonIndexed() : g.clone(), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 1 - (S + uv.getY(i) * S) / SH);
    this._put(q, x, y, z, 0, ry, 0); return this;
  }
  scene() {
    let g = mergeGeometries(this.list.map((q) => { for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); return q; }), false); g = mergeVertices(g, 1e-4);
    for (const q of this.list) q.dispose();
    const o = new THREE.Group(); o.add(new THREE.Mesh(g, atlas())); return o;
  }
}

/** What every car has on it: panel gaps, handles, mirrors, lamps, grille, plates, exhaust, wipers. */
function dress(k, c, o) {
  const { w, zf, zb, belt, doors, cowl, y = 0.68, yb = 0.86, grille = [0.9, 0.18, 0.58], lamp = {}, tw = w, r = 0.34, wheels } = o;
  k.wheels(r, tw, wheels, o.tyre || 0.23, 'alloy', o.k || 0.74); if (doors) { k.gap(doors); k.handles(doors.slice(0, -1).map((z) => z + 0.16), belt - 0.16, o.handle ?? c); }
  k.mirrors(c, w / 2 - 0.09, belt + 0.02, cowl - 0.42); const lo = k._sill;
  if (lamp.hh > 0.2) { k.corner('headlamp', lamp.hh, y, 1, -0.32, 0.5); k.corner('taillamp', lamp.th, yb, -1, 0.05, 0.62); } else { k.corner('led', lamp.hh || 0.15, y, 1, -0.38, 1.0); k.corner('ledtail', lamp.th || 0.16, yb, -1, -0.45, 0.95); }
  if (grille) k.face('grille', grille[0], grille[1], 0, grille[2]); k.face('mesh', w * 0.6, 0.12, 0, lo + 0.19); k.face('plate', 0.32, 0.15, 0, o.pf || lo + 0.21, 1, 0.022); k.face('plate', 0.32, 0.15, 0, o.pb || yb - 0.16, -1, 0.02);
  if (k.low) return; k.box(BLACK, w * 0.8, 0.07, 0.16, 0, lo + 0.06, zf - 0.06, 0.03, 'plastic'); k.box(BLACK, w * 0.8, 0.12, 0.16, 0, lo + 0.05, zb + 0.05, 0.03, 'plastic');
  for (const s of [-1, 1]) { k.rod(CHROME, 0.035, 0.14, s * w * 0.3, lo + 0.12, zb - 0.03, 'z'); k.box(BLACK, 0.52, 0.012, 0.02, s * 0.3 - 0.1, belt + 0.07, cowl - 0.1, 0, 'plastic'); }
}
/** A lorry's cab with a flat face at zf, d deep, h high. */
function cab(k, c, w, h, d, zf, o = {}) {
  const b = o.belt || 1.62, z0 = zf - d, sill = o.sill || 0.58;
  k.shell({ c, z0, z1: zf, w, sill, nose: 0.05, tumble: 0.06, deck: [[z0, b], [zf, b - 0.05]], roof: [[z0, h - 0.05], [z0 + 0.05, h], [zf - 0.42, h], [zf - 0.03, b + 0.02]], rear: false, pillars: [z0 + 0.1, zf - d * 0.62], blind: [[z0, zf - d * 0.62]], top: o.top });
  k.gap([zf - 0.36, zf - d * 0.66], sill + 0.05); k.handles([zf - d * 0.62 + 0.16], b - 0.2); k.pic('truckgrille', w * 0.52, 0.52, 0, b - 0.42, zf + 0.036); k.lamps(w, sill + 0.28, zf + 0.04, z0 - 9, { hw: 0.46, hh: 0.24, turn: 0.06, tw: 0.001, th: 0.001 });
  k.box(o.bumper || CHROME, w * 1.0, 0.27, 0.2, 0, sill - 0.24, zf + 0.0, 0.05, o.bumper ? 'plastic' : 'chrome'); k.pic('plate', 0.32, 0.16, 0, sill - 0.1, zf + 0.11);
  if (k.low) return;
  for (const s of [-1, 1]) { k.box(BLACK, 0.16, 0.46, 0.1, s * (w / 2 + 0.2), b + 0.12, zf - 0.22, 0.03, 'plastic'); k.rod(BLACK, 0.015, 0.3, s * (w / 2 + 0.06), b + 0.5, zf - 0.24, 'x', 'plastic'); k.box(STEEL, 0.1, 0.05, 0.42, s * (w / 2 - 0.05), sill - 0.16, zf - d * 0.42, 0, 'steel'); k.box(BLACK, 0.62, 0.015, 0.02, s * 0.45 - 0.08, b + 0.05, zf + 0.0, 0, 'plastic'); }
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) k.box(0xd9841c, 0.1, 0.05, 0.06, x, h + 0.015, zf - 0.5, 0.01, 'lamp');
}
/** The rails under a lorry, its tank, its battery box and the flaps behind its wheels. */
function frame(k, z0, z1, flaps = [], tank = 0.6) {
  for (const s of [-1, 1]) { k.box(BLACK, 0.09, 0.26, z1 - z0, s * 0.42, 0.62, (z0 + z1) / 2, 0, 'plastic'); for (const z of flaps) k.box(0x111213, 0.52, 0.52, 0.03, s * 0.9, 0.2, z, 0, 'rubber'); }
  if (tank !== null) for (const s of [-1, 1]) { k.rod(CHROME, 0.27, 1.05, s * 0.93, 0.66, tank, 'z', 'chrome', 0.27, k.low ? 8 : 16); for (const q of [-0.3, 0.3]) k.rod(BLACK, 0.28, 0.05, s * 0.93, 0.66, tank + q, 'z', 'plastic', 0.28, k.low ? 8 : 16); }
}
const tailset = (k, w, y, z) => { k.box(BLACK, w * 0.92, 0.14, 0.1, 0, y - 0.07, z + 0.04, 0, 'plastic'); for (const s of [-1, 1]) k.pic('taillamp', 0.16, 0.24, s * (w / 2 - 0.2), y, z - 0.015, Math.PI); k.pic('plate', 0.32, 0.16, 0.45, y, z - 0.02, Math.PI); };
/** A conventional tractor with its sleeper, nose at zf. */
function tractor(k, c, zf) {
  const z0 = zf - 2.6; frame(k, zf - 6.9, zf - 0.6, [zf - 6.95], zf - 3.55);
  k.shell({ c, z0, z1: zf, w: 2.2, sill: 0.62, r: 0.5, wheels: [zf - 1.05], nose: 0.2, tumble: 0.05, deck: [[z0, 1.72], [zf - 1.85, 1.72], [zf - 1.75, 1.64], [zf - 0.35, 1.48], [zf, 1.3]], roof: [[z0, 2.72], [z0 + 0.04, 2.78], [zf - 2.2, 2.74], [zf - 1.8, 1.7]], rear: false, pillars: [z0 + 0.08], blind: [[z0, z0 + 0.14]] });
  k.box(c, 2.35, 2.62, 1.35, 0, 0.8, z0 - 0.6, 0.09); k.box(c, 2.2, 0.55, 1.1, 0, 3.35, z0 - 0.62, 0.2); k.gap([zf - 1.8, zf - 2.5], 0.7);
  k.face('truckgrille', 0.92, 0.66, 0, 1.06); k.box(CHROME, 2.35, 0.36, 0.26, 0, 0.3, zf - 0.03, 0.08, 'chrome'); k.corner('headlamp', 0.24, 1.0, 1, -0.15, 0.62); k.pic('plate', 0.32, 0.16, 0, 0.48, zf + 0.12); k.handles([zf - 2.35], 1.45);
  for (const s of [-1, 1]) { k.rod(CHROME, 0.085, 2.9, s * 1.12, 2.35, z0 - 0.02); if (k.low) continue; k.rod(CHROME, 0.15, 0.95, s * 1.12, 1.75, z0 - 0.02); k.rod(CHROME, 0.14, 0.42, s * 1.04, 1.5, zf - 1.35, 'y', 'chrome', 0.14, 14); k.box(CHROME, 0.12, 0.5, 0.16, s * 1.36, 1.85, zf - 1.85, 0.04, 'chrome'); k.rod(CHROME, 0.015, 0.35, s * 1.2, 2.2, zf - 1.88, 'x'); k.box(BLACK, 0.55, 0.04, 1.6, s * 0.93, 1.13, zf - 5.4, 0.02, 'plastic'); }
  if (!k.low) for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) k.box(0xd9841c, 0.11, 0.06, 0.08, x, 2.8, zf - 2.3, 0.01, 'lamp');
  k.wheels(0.5, 2.35, [zf - 1.05], 0.3, 'trucksteel'); k.wheels(0.5, 2.45, [zf - 4.75, zf - 5.85], 0.55, 'trucksteel');
}
const ladderOf = (k, len, w, x, y, z) => { for (const s of [-1, 1]) k.box(0xbcc1c3, 0.05, 0.14, len, x + s * w, y, z, 0, 'steel'); for (let i = 0; i < len / (k.low ? 1.2 : 0.36); i++) k.rod(0xbcc1c3, 0.022, w * 2, x, y + 0.07, z - len / 2 + (i + 0.5) * (k.low ? 1.2 : 0.36), 'x', 'steel', 0.022, 5); };

/** A band of paint along both sides, a hair off x, as wide at each z as it is asked to be: [[z, y0, y1], ...] from front to back. */
const sweep = (k, c, x, P) => { for (const s of [-1, 1]) { const Q = s > 0 ? P : [...P].reverse(); k.skin([Q.map(([z, y]) => [s * x, y, z]), Q.map(([z, , y]) => [s * x, y, z])], () => [c, 'paint']); } };

const BUILD = {
  sedan(k, c) {
    const w = 1.86, W = [1.42, -1.42]; k.shell({ c, z0: -2.42, z1: 2.42, w, r: 0.335, wheels: W, deck: [[-2.42, 0.66], [-2.36, 0.96], [-1.5, 1.05], [0.95, 0.97], [1.9, 0.86], [2.3, 0.72], [2.42, 0.56]], roof: [[-1.78, 1.06], [-0.98, 1.4], [-0.35, 1.455], [0.18, 1.42], [1.02, 0.98]], pillars: [-0.42] });
    dress(k, c, { w, zf: 2.42, zb: -2.42, belt: 0.98, doors: [-1.05, -0.42, 0.82].slice(0, 3), cowl: 1.02, y: 0.66, yb: 0.86, wheels: W, r: 0.335 }); k.gap([-1.42], 0.8);
  },
  suv(k, c) {
    const w = 1.95, W = [1.46, -1.44]; k.shell({ c, z0: -2.44, z1: 2.42, w, sill: 0.33, r: 0.39, wheels: W, trim: 0x1c1d1f, tumble: 0.13, deck: [[-2.44, 0.9], [-2.38, 1.1], [1.1, 1.1], [2.05, 1.03], [2.34, 0.92], [2.42, 0.7]], roof: [[-2.36, 1.12], [-2.1, 1.68], [-1.4, 1.76], [0.2, 1.72], [1.12, 1.12]], pillars: [-0.5, -1.5] });
    dress(k, c, { w, zf: 2.42, zb: -2.44, belt: 1.12, doors: [-1.42, -0.5, 0.78], cowl: 1.12, y: 0.84, yb: 1.02, grille: [0.95, 0.26, 0.74], wheels: W, r: 0.39, tyre: 0.26, pb: 0.85 }); for (const s of [-1, 1]) k.box(0x2a2c2e, 0.04, 0.05, 1.9, s * 0.66, 1.76, -0.75, 0.01, 'plastic');
  },
  cab(k) { // (New York's cab of today: tall, yellow, a lamp on its roof)
    BUILD.suv(k, 0xe0a00a); k.box(0x1a1b1d, 0.62, 0.05, 0.3, 0, 1.77, -0.15, 0.01, 'plastic'); k.box(0xf3e6b4, 0.56, 0.16, 0.2, 0, 1.82, -0.15, 0.03, 'lamp'); k.pic('cab', 0.42, 0.12, 0, 1.9, -0.045).pic('cab', 0.42, 0.12, 0, 1.9, -0.255, Math.PI); k.sides('cab', 0.62, 0.17, 0.985, 0.86, 0.12);
    k.box(0x17181a, 0.7, 0.24, 1.05, 0, 1.8, -1.25, 0.03, 'plastic'); for (const s of [-1, 1]) k.box(0x2f8fc0, 0.012, 0.18, 0.95, s * 0.36, 1.83, -1.25, 0, 'lamp');
  },
  ebike(k, c, bag) { // (a courier: a bicycle with a motor, and the box behind)
    const n = k.low ? 8 : 18, bar = (x, y, z, l, rx) => k.add(c, 'paint', new THREE.CylinderGeometry(0.028, 0.028, l, 5), x, y, z, rx); for (const z of [0.56, -0.56]) { k.add(0x1b1c1d, 'rubber', new THREE.TorusGeometry(0.31, 0.03, k.low ? 3 : 6, n), 0, 0.34, z, 0, Math.PI / 2); k.add(0x9aa0a3, 'steel', new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), 0, 0.34, z, 0, 0, Math.PI / 2); if (!k.low) for (let i = 0; i < 5; i++) k.box(0xb9bdc0, 0.006, 0.58, 0.008, 0, 0.05, 0, 0, 'steel', 0), k.list.at(-1).translate(0, -0.34, 0).rotateX(i * Math.PI / 5).translate(0, 0.34, z); }
    bar(0, 0.6, 0.12, 0.7, 0.95); bar(0, 0.62, -0.24, 0.6, -0.35); bar(0, 0.84, 0.08, 0.62, 1.5); bar(0, 0.68, 0.46, 0.75, -0.28); k.rod(0x17181a, 0.018, 0.56, 0, 1.02, 0.37, 'x', 'rubber'); k.box(0x15161a, 0.17, 0.07, 0.28, 0, 0.9, -0.32, 0.03, 'cargo'); k.box(0x2c2e31, 0.12, 0.16, 0.34, 0, 0.44, 0.06, 0.02, 'plastic');
    k.box(0x2c2e31, 0.34, 0.03, 0.42, 0, 0.74, -0.72, 0, 'steel'); if (bag) { k.box(bag, 0.44, 0.42, 0.44, 0, 0.77, -0.76, 0.04, 'cargo'); k.box(0xd8d8d4, 0.45, 0.03, 0.45, 0, 1.0, -0.76, 0, 'plastic'); } k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.05, 8, 6), 0, 0.86, 0.56); k.box(0xb0201a, 0.08, 0.05, 0.02, 0, 0.7, -0.98, 0, 'tail');
    k.person('rider', 0, 0.92, -0.26);
  },
  pickup(k, c, load) {
    const w = 2.02, W = [1.86, -1.72]; k.shell({ c, z0: -2.92, z1: 2.9, w, sill: 0.42, r: 0.42, wheels: W, nose: 0.09, tumble: 0.13, deck: [[-2.92, 1.12], [1.35, 1.13], [2.5, 1.08], [2.8, 0.98], [2.9, 0.74]], roof: [[-0.92, 1.15], [-0.78, 1.82], [-0.2, 1.88], [0.62, 1.84], [1.42, 1.15]], pillars: [0.12] });
    k.box(0x141516, 1.6, 0.03, 1.85, 0, 1.135, -1.92, 0, 'plastic'); for (const s of [-1, 1]) k.box(c, 0.16, 0.1, 1.95, s * 0.86, 1.1, -1.93, 0.03); k.box(c, 1.86, 0.1, 0.1, 0, 1.1, -2.86, 0.03);
    dress(k, c, { w, zf: 2.9, zb: -2.92, belt: 1.13, doors: [-0.88, 0.1, 1.12], cowl: 1.42, y: 0.83, yb: 0.92, grille: [1.15, 0.3, 0.8], lamp: { hh: 0.22, hw: 0.36, th: 0.34 }, wheels: W, r: 0.42, tyre: 0.28, tw: 2.04, pb: 0.62, handle: CHROME }); k.box(CHROME, 1.95, 0.2, 0.16, 0, 0.46, -2.98, 0.05, 'chrome'); k.box(CHROME, 1.96, 0.19, 0.15, 0, 0.46, 2.93, 0.05, 'chrome'); k.gap([-0.99, -2.55], 0.6);
    if (load === 1) { for (let i = 0; i < 5; i++) k.box([0xa8885c, 0x97784e][i % 2], 0.24, 0.09, 2.5, -0.5 + i * 0.26, 1.17 + (i % 2) * 0.09, -2.1, 0, 'cargo'); k.box(0x34373a, 1.6, 0.38, 0.42, 0, 1.15, -1.12, 0.03, 'steel'); }
    if (load === 2) { k.box(STEEL, 1.72, 0.42, 0.45, 0, 1.17, -1.14, 0.03, 'steel'); for (const z of [-0.98, -2.72]) { for (const x of [-0.8, 0.8]) k.rod(0x202224, 0.025, 0.95, x, 1.65, z, 'y', 'plastic'); k.rod(0x202224, 0.025, 1.65, 0, 2.12, z, 'x', 'plastic'); } ladderOf(k, 3.7, 0.2, 0.42, 2.14, -1.5); }
  },
  sports(k, c) {
    const w = 1.95, W = [1.33, -1.33]; k.shell({ c, z0: -2.25, z1: 2.25, w, sill: 0.16, r: 0.345, wheels: W, nose: 0.17, tumble: 0.3, trim: 0x121314, deck: [[-2.25, 0.62], [-2.18, 0.9], [-1.33, 0.93], [-0.4, 0.8], [0.8, 0.79], [1.4, 0.8], [1.95, 0.66], [2.25, 0.44]], roof: [[-1.95, 0.93], [-0.85, 1.14], [-0.3, 1.19], [0.05, 1.17], [0.98, 0.8]], pillars: [-0.62], blind: [[-1.9, -0.95]] });
    dress(k, c, { w, zf: 2.25, zb: -2.25, belt: 0.82, doors: [-0.62, 0.62], cowl: 0.98, y: 0.6, yb: 0.76, grille: null, lamp: { hh: 0.1, th: 0.1 }, wheels: W, r: 0.345, tyre: 0.29, k: 0.8, pb: 0.5 });
    k.box(c, 1.7, 0.035, 0.3, 0, 1.12, -2.0, 0.015); for (const s of [-1, 1]) { k.box(BLACK, 0.04, 0.22, 0.14, s * 0.62, 0.92, -1.98, 0, 'plastic'); k.pic('vent', 0.34, 0.2, s * 0.985, 0.62, -0.78, s * Math.PI / 2); }
  },
  convertible(k, c) {
    const w = 1.82, W = [1.36, -1.36]; k.shell({ c, z0: -2.28, z1: 2.28, w, r: 0.33, wheels: W, nose: 0.12, deck: [[-2.28, 0.62], [-2.2, 0.9], [-1.4, 0.96], [0.85, 0.92], [1.7, 0.86], [2.14, 0.76], [2.28, 0.52]] });
    dress(k, c, { w, zf: 2.28, zb: -2.28, belt: 0.9, doors: [-0.45, 0.66], cowl: 0.86, y: 0.68, yb: 0.78, grille: [0.8, 0.17, 0.6], wheels: W, handle: CHROME }); k.box(0x15110e, 1.42, 0.03, 1.72, 0, 0.955, -0.22, 0, 'cargo'); k.box(0x1d1f21, 1.5, 0.11, 0.42, 0, 0.93, -1.3, 0.05, 'cargo');
    for (const s of [-1, 1]) for (const z of [0.08, -0.72]) { k.box(0x7b4a2c, 0.5, 0.1, 0.46, s * 0.35, 0.93, z, 0.04, 'plastic'); k.box(0x86522f, 0.48, 0.36, 0.12, s * 0.35, 0.95, z - 0.26, 0.05, 'plastic', -0.2); }
    k.box(0x33434e, 1.42, 0.4, 0.018, 0, 0.93, 0.62, 0, 'glass', -0.55); for (const s of [-1, 1]) k.box(CHROME, 0.035, 0.44, 0.04, s * 0.72, 0.92, 0.61, 0, 'chrome', -0.55); k.box(CHROME, 1.48, 0.035, 0.04, 0, 1.31, 0.5, 0, 'chrome'); if (!k.low) k.add(0x17181a, 'plastic', new THREE.TorusGeometry(0.17, 0.016, 5, 16), 0.35, 1.06, 0.36, -0.4);
    // two people out for a drive
    k.person('drive_5', 0.35, 0.8, -0.16).person('sit_2', -0.35, 0.8, -0.12);
  },
  limo(k, c) {
    const w = 1.95, W = [3.25, -3.0]; k.shell({ c, z0: -4.25, z1: 4.25, w, r: 0.36, wheels: W, deck: [[-4.25, 0.7], [-4.18, 1.0], [-3.2, 1.08], [2.65, 1.0], [3.7, 0.92], [4.15, 0.78], [4.25, 0.58]], roof: [[-3.6, 1.08], [-2.75, 1.46], [-1, 1.5], [1.85, 1.47], [2.75, 1.0]], pillars: [-2.2, -1.1, 0.1, 1.3] });
    dress(k, c, { w, zf: 4.25, zb: -4.25, belt: 1.02, doors: [-2.55, -1.5, 1.32, 2.45], cowl: 2.75, y: 0.74, yb: 0.88, grille: [0.82, 0.28, 0.66], wheels: W, r: 0.36, handle: CHROME }); for (const s of [-1, 1]) k.box(CHROME, 0.02, 0.035, 5.6, s * 0.978, 0.56, 0.1, 0, 'chrome');
  },
  jeep(k, c) {
    const w = 1.62, W = [1.22, -1.24]; k.shell({ c, z0: -1.98, z1: 1.9, w, sill: 0.55, r: 0.42, wheels: [], nose: 0.03, tumble: 0.05, deck: [[-1.98, 1.14], [0.55, 1.14], [0.62, 1.12], [1.9, 1.05]], roof: [[-1.95, 1.72], [-1.9, 1.8], [0.3, 1.8], [0.62, 1.16]], pillars: [-1.05, -0.15], top: 0x17181a });
    k.wheels(0.42, 1.92, W, 0.29, 'alloy', 0.6); k.pic('grille', 0.8, 0.36, 0, 0.84, 1.945); for (const s of [-1, 1]) { k.rod(0xf3eedd, 0.1, 0.05, s * 0.53, 0.86, 1.95, 'z', 'lamp', 0.1, 14); k.pic('taillamp', 0.13, 0.22, s * 0.72, 0.85, -2.03, Math.PI); for (const z of W) { k.box(0x1a1b1c, 0.3, 0.06, 0.98, s * 0.86, 0.9, z, 0.03, 'plastic'); for (const e of [-1, 1]) k.box(0x1a1b1c, 0.3, 0.05, 0.3, s * 0.86, 0.79, z + e * 0.56, 0.02, 'plastic', e * 0.85); } k.box(0x1a1b1c, 0.16, 0.07, 1.35, s * 0.84, 0.5, 0, 0.02, 'plastic'); }
    k.box(0x1a1b1c, 1.6, 0.16, 0.16, 0, 0.5, 2.02, 0.04, 'plastic'); k.box(0x1a1b1c, 1.5, 0.14, 0.14, 0, 0.5, -2.06, 0.04, 'plastic'); k.gap([-1.02, -0.15, 0.58], 0.6); k.handles([-0.88, 0.0], 0.98, BLACK); k.mirrors(BLACK, 0.8, 1.16, 0.45); k.plates(0.58, 2.11, 0.62, -2.14);
    k.add(0x1b1c1d, 'rubber', new THREE.CylinderGeometry(0.39, 0.39, 0.24, k.low ? 10 : 20), 0, 1.02, -2.14, Math.PI / 2); if (!k.low) { k.box(BLACK, 1.2, 0.05, 0.06, 0, 1.84, 0.25, 0.02, 'plastic'); for (const x of [-0.45, -0.15, 0.15, 0.45]) k.rod(0xf3eedd, 0.07, 0.07, x, 1.92, 0.27, 'z', 'lamp', 0.07, 10); }
  },
  motorcycle(k, c) {
    const n = k.low ? 10 : 22; for (const z of [0.76, -0.74]) { k.add(0x1b1c1d, 'rubber', new THREE.TorusGeometry(0.265, 0.062, k.low ? 4 : 8, n), 0, 0.33, z, 0, Math.PI / 2); for (const s of [-1, 1]) { const g = new THREE.CircleGeometry(0.225, n), uv = g.attributes.uv, [px, py, pw, ph] = PICS.alloy; for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + pw * uv.getX(i)) / S, 1 - (py + ph * uv.getY(i)) / SH); k._put(g, s * 0.035, 0.33, z, 0, s * Math.PI / 2, 0); } }
    k.add(c, 'paint', new THREE.SphereGeometry(0.2, 14, 10).scale(0.72, 0.68, 1.3), 0, 0.85, 0.25); k.box(0x15161a, 0.27, 0.09, 0.72, 0, 0.75, -0.42, 0.04, 'cargo'); k.box(c, 0.17, 0.12, 0.42, 0, 0.68, -0.82, 0.05); k.pic('taillamp', 0.13, 0.07, 0, 0.76, -1.035, Math.PI); k.pic('plate', 0.2, 0.11, 0, 0.6, -1.04, Math.PI);
    k.box(0x2c2e31, 0.24, 0.26, 0.46, 0, 0.32, 0.02, 0.06, 'steel'); if (!k.low) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.rod(0x9ea3a6, 0.1 - i * 0.008, 0.02, s * 0.08, 0.52 + i * 0.04, 0.05 + s * 0.04, 'y', 'steel', 0.1 - i * 0.008, 12);
    for (const s of [-1, 1]) { k.rod(CHROME, 0.022, 0.78, s * 0.085, 0.62, 0.63, 'y', 'chrome'); k.rod(CHROME, 0.038, 0.85, 0.17, s * 0.04 + 0.3, -0.42, 'z'); k.rod(0x17181a, 0.02, 0.24, s * 0.3, 1.04, 0.42, 'x', 'rubber'); } k.rod(CHROME, 0.016, 0.62, 0, 1.03, 0.43, 'x'); k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.095, 12, 8), 0, 0.9, 0.62);
    k.person('rider', 0, 0.8, -0.1);
  },
  van(k, c, sign, rack) {
    const w = 2.0, W = [2.02, -1.78], h = 2.5; k.shell({ c, z0: -2.98, z1: 2.98, w, sill: 0.4, r: 0.36, wheels: W, nose: 0.08, tumble: 0.07, trim: 0x232527, deck: [[-2.98, 1.3], [1.9, 1.3], [2.45, 1.2], [2.85, 1.05], [2.98, 0.72]], roof: [[-2.96, 2.4], [-2.86, h], [0.9, h], [1.35, 2.42], [2.35, 1.24]], rear: false, pillars: [0.86], blind: [[-2.96, 0.86]] });
    dress(k, c, { w, zf: 2.98, zb: -2.98, belt: 1.3, doors: [0.8, 1.86], cowl: 2.42, y: 0.88, yb: 1.0, grille: [1.0, 0.26, 0.82], lamp: { hh: 0.24, hw: 0.32, th: 0.5, tw: 0.13 }, wheels: W, r: 0.36, tw: 2.02, tyre: 0.24, pb: 0.8, handle: BLACK, k: 0.66 }); k.gap([-0.55], 0.5); if (!k.low) { k.box(BLACK, 0.015, 1.8, 0.015, 0, 0.6, -2.99, 0, 'rubber'); for (const s of [-1, 1]) { k.box(BLACK, 0.012, 0.03, 2.4, s * 0.985, 1.5, -1.7, 0, 'rubber'); k.face('backglass', 0.62, 0.5, s * 0.42, 1.88, -1); } }
    if (sign) k.sides(sign, 2.5, 0.94, 0.985, 1.85, -1.55); if (rack) { for (const z of [-2.4, -1.2, 0.1]) k.box(0x2a2c2e, 1.6, 0.05, 0.05, 0, h + 0.1, z, 0, 'plastic'); ladderOf(k, 3.6, 0.2, -0.4, h + 0.15, -1.2); k.rod(0xc9cac6, 0.07, 3.2, 0.45, h + 0.22, -1.2, 'z', 'plastic'); }
  },
  stepvan(k, c, sign, open) {
    const w = 2.3; k.shell({ c, z0: 1.7, z1: 3.2, w: 2.2, sill: 0.45, r: 0.41, wheels: [2.35], nose: 0.12, tumble: 0.03, deck: [[1.7, 1.42], [2.35, 1.38], [3.0, 1.2], [3.2, 0.85]] }); k.box(c, w, 2.35, 5.2, 0, 0.62, -0.85, 0.1); k.box(c, w - 0.02, 1.2, 0.7, 0, 1.75, 1.95, 0.12); k.box(0x33434e, 1.94, 0.82, 0.03, 0, 1.68, 2.3, 0, 'glass', -0.06); k.box(BLACK, 0.05, 0.82, 0.035, 0, 1.68, 2.3, 0, 'plastic', -0.06);
    for (const s of [-1, 1]) { k.box(0x33434e, 0.02, 0.72, 0.62, s * 1.148, 1.72, 1.32, 0, 'glass'); k.box(0x1b1c1e, 0.012, 2.0, 0.02, s * 1.152, 0.7, 0.85, 0, 'rubber'); k.box(BLACK, 0.14, 0.36, 0.09, s * 1.32, 1.62, 2.2, 0.03, 'plastic'); k.box(0x2a2c2e, 0.03, 0.12, 5.1, s * 1.15, 0.66, -0.85, 0, 'plastic'); k.box(CHROME, 0.02, 0.03, 5.1, s * 1.155, 2.7, -0.85, 0, 'steel'); }
    k.face('truckgrille', 0.86, 0.34, 0, 0.84); k.corner('headlamp', 0.22, 0.84, 1, -0.3, 0.42); for (const s of [-1, 1]) k.pic('taillamp', 0.15, 0.24, s * 1.0, 0.95, -3.462, Math.PI); k.box(0x232527, 2.2, 0.2, 0.16, 0, 0.42, 3.2, 0.05, 'plastic'); k.box(0x232527, 2.2, 0.16, 0.2, 0, 0.45, -3.5, 0.04, 'plastic'); k.pic('roller', 1.75, 1.95, 0, 1.75, -3.46, Math.PI); k.plates(0.56, 3.3, 0.56, -3.61); k.wheels(0.41, 2.25, [2.35], 0.27, 'trucksteel'); k.wheels(0.41, 2.28, [-2.0], 0.5, 'trucksteel'); for (const x of [-0.7, 0, 0.7]) k.box(0xd9841c, 0.11, 0.05, 0.05, x, 2.93, 2.12, 0.01, 'lamp');
    if (sign) { if (open) k.pic(sign, 2.6, sign === 'taco' ? 0.95 : 0.65, -1.158, 1.85, -1.25, -Math.PI / 2); else k.sides(sign, 3.0, sign === 'parcel' ? 0.75 : 1.1, 1.158, 1.9, -1.15); }
  },
  ambulance(k) {
    const c = WHITE, o = 0xc4501f; k.shell({ c, z0: 0.55, z1: 3.3, w: 2.02, sill: 0.42, r: 0.4, wheels: [2.35], nose: 0.11, tumble: 0.12, deck: [[0.55, 1.18], [1.9, 1.17], [2.95, 1.06], [3.22, 0.94], [3.3, 0.7]], roof: [[0.56, 1.9], [0.62, 1.96], [1.05, 1.94], [1.92, 1.19]], rear: false }); k.box(c, 2.32, 2.05, 3.95, 0, 0.72, -1.32, 0.07); k.box(c, 2.0, 0.42, 0.42, 0, 2.05, 0.72, 0.14);
    k.gap([0.72, 1.72], 0.5); k.mirrors(BLACK, 1.0, 1.2, 1.55, 1.5); k.handles([0.9], 1.0, BLACK); k.corner('headlamp', 0.24, 0.82, 1, -0.32, 0.5); k.face('grille', 0.95, 0.32, 0, 0.78); for (const s of [-1, 1]) k.pic('taillamp', 0.17, 0.26, s * 0.95, 0.86, -3.302, Math.PI); k.box(CHROME, 1.96, 0.2, 0.16, 0, 0.42, 3.32, 0.05, 'chrome'); k.box(STEEL, 2.1, 0.1, 0.4, 0, 0.42, -3.42, 0.02, 'steel'); k.plates(0.52, 3.41, 0.62, -3.32);
    k.sides('ambulance', 1.9, 0.44, 1.166, 1.72, -1.9); k.sides('star', 0.5, 0.5, 1.166, 1.78, -0.1); k.pic('star', 0.46, 0.46, -0.55, 2.05, -3.302, Math.PI); k.pic('star', 0.46, 0.46, 0.55, 2.05, -3.302, Math.PI); k.pic('chevron', 2.1, 0.62, 0, 1.12, -3.301, Math.PI); k.pic('ambulance', 0.9, 0.2, 0, 1.13, 2.62, 0, -1.45);
    for (const s of [-1, 1]) { k.box(o, 0.012, 0.24, 3.93, s * 1.162, 1.12, -1.32, 0, 'paint'); k.box(o, 0.012, 0.14, 1.3, s * 1.012, 0.92, 1.25, 0, 'paint'); k.box(0x33434e, 0.012, 0.42, 0.75, s * 1.163, 1.92, 0.12 - 0.0, 0, 'glass'); for (const z of [0.45, -1.2, -3.0]) k.box(0xc41f1a, 0.03, 0.13, 0.24, s * 1.165, 2.55, z, 0.01, 'tail'); if (!k.low) for (const z of [-0.6, -2.4]) k.box(0x2a2c2e, 0.013, 1.5, 0.018, s * 1.163, 0.78, z, 0, 'rubber'); }
    for (const [x, q] of [[-0.75, 0], [-0.45, 1], [0.45, 1], [0.75, 0]]) k.box(q ? 0xe8ecee : 0xc41f1a, 0.24, 0.13, 0.05, x, 2.55, 0.68, 0.01, q ? 'lamp' : 'tail'); k.wheels(0.4, 2.02, [2.35], 0.26, 'trucksteel'); k.wheels(0.4, 2.3, [-1.75], 0.48, 'trucksteel');
  },
  fire(k, _, ladder) {
    const c = 0x9e1a17, y = 0xd9b52c; frame(k, -4.9, 4.2, [-3.45], null); cab(k, c, 2.46, 2.95, 2.7, 5.0, { belt: 1.75, top: WHITE });
    k.box(c, 2.46, 1.95, 6.0, 0, 0.72, -1.95, 0.05); k.pic('gauges', 0.72, 1.15, 1.236, 1.62, 1.6, Math.PI / 2); k.pic('gauges', 0.72, 1.15, -1.236, 1.62, 1.6, -Math.PI / 2); k.box(STEEL, 2.3, 1.9, 0.95, 0, 0.74, 1.62, 0.02, 'steel');
    for (let i = 0; i < 4; i++) { const z = 0.45 - i * 1.42 - (i > 1 ? 0.12 : 0); k.sides('locker', 1.22, i === 2 ? 0.75 : 1.4, 1.236, i === 2 ? 2.1 : 1.78, z); } for (const s of [-1, 1]) { k.box(WHITE, 0.014, 0.13, 6.0, s * 1.234, 0.92, -1.95, 0, 'paint'); k.box(y, 0.014, 0.04, 6.0, s * 1.235, 0.85, -1.95, 0, 'paint'); k.box(CHROME, 0.02, 0.04, 6.0, s * 1.235, 2.6, -1.95, 0, 'chrome'); }
    k.sides('fire', 1.3, 0.24, 1.252, 1.22, 3.5); k.pic('chevron', 2.3, 1.1, 0, 1.55, -4.955, Math.PI); tailset(k, 2.3, 0.85, -4.99); k.box(STEEL, 2.3, 0.08, 0.5, 0, 0.62, -5.15, 0.02, 'steel');
    if (ladder) { k.rod(0x3a3d40, 0.8, 0.45, 0, 2.95, -3.5, 'y', 'steel', 0.72, 18); k.box(0xbcc1c3, 1.1, 0.4, 1.5, 0, 3.1, -3.4, 0.05, 'steel'); ladderOf(k, 9.0, 0.44, 0, 3.4, 0.7); ladderOf(k, 8.2, 0.34, 0, 3.58, 1.0); k.box(WHITE, 1.35, 0.85, 0.75, 0, 3.05, 5.6, 0.05); for (const s of [-1, 1]) k.box(STEEL, 0.5, 0.1, 0.3, s * 1.1, 0.5, -3.95, 0.02, 'steel'); } else { ladderOf(k, 4.6, 0.24, 0.85, 2.72, -2.0); for (let i = 0; i < 4; i++) k.box([0xd0c08c, 0xb9a978][i % 2], 0.32, 0.09, 4.8, -0.75 + i * 0.33, 2.69, -2.0, 0.03, 'cargo'); k.rod(0xb08a3a, 0.09, 1.0, 0, 2.95, 1.6, 'z', 'chrome', 0.05); k.rod(BLACK, 0.12, 0.35, 0, 2.8, 1.35, 'y', 'plastic'); }
    k.box(0x17181a, 1.8, 0.06, 0.32, 0, 2.99, 4.0, 0, 'plastic'); for (const s of [-1, 1]) k.box(0xc41f1a, 0.75, 0.13, 0.28, s * 0.5, 3.03, 4.0, 0.03, 'tail'); k.wheels(0.52, 2.44, [3.05], 0.33, 'truckred'); k.wheels(0.52, 2.46, ladder ? [-2.55, -3.68] : [-2.8], 0.56, 'truckred');
  },
  garbage(k, c, tub, sign = 'sanitation') {
    frame(k, -3.6, 3.6, [-3.75], 1.75); cab(k, c, 2.46, 2.8, 1.85, 4.45); k.box(tub, 2.46, 2.35, 4.9, 0, 0.98, -0.1, 0.12); for (let i = 0; i < (k.low ? 0 : 6); i++) for (const s of [-1, 1]) k.box(0xb3b6b2, 0.07, 2.2, 0.09, s * 1.25, 1.03, 2.05 - i * 0.88, 0.02); k.box(tub, 2.48, 0.1, 5.0, 0, 3.28, -0.1, 0.03);
    k.shell({ c: tub, z0: -4.35, z1: -2.45, w: 2.46, sill: 0.72, nose: 0.02, deck: [[-4.35, 1.75], [-4.1, 2.35], [-3.4, 3.1], [-2.45, 3.32]] }); k.box(0x1a1b1c, 2.05, 0.85, 0.08, 0, 0.95, -4.36, 0, 'cargo'); k.sides(sign, 2.5, 0.72, 1.295, 2.25, 0.5); k.pic('chevron', 2.0, 0.34, 0, 0.78, -4.42, Math.PI); for (const s of [-1, 1]) { k.rod(CHROME, 0.05, 1.5, s * 1.28, 2.3, -3.5, 'y', 'chrome'); k.box(0xd9b52c, 0.05, 0.9, 0.05, s * 1.2, 1.0, -4.42, 0, 'paint'); k.pic('taillamp', 0.16, 0.24, s * 1.0, 1.95, -4.32, Math.PI, 0.35); }
    k.box(0xd9841c, 0.3, 0.14, 0.18, 0, 3.4, 1.9, 0.04, 'lamp'); k.box(0x2f5a35, 0.55, 0.85, 0.55, 0.62, 0.55, -4.75, 0.05, 'plastic'); k.box(0x24462a, 0.58, 0.06, 0.6, 0.62, 1.4, -4.75, 0.02, 'plastic'); k.wheels(0.52, 2.44, [3.1], 0.32, 'trucksteel'); k.wheels(0.52, 2.46, [-1.5, -2.65], 0.56, 'trucksteel');
  },
  schoolbus(k) {
    const c = 0xd6921a, w = 2.42, n = k.low ? 5 : 10; k.shell({ c, z0: 3.1, z1: 4.95, w: 2.16, sill: 0.62, r: 0.5, wheels: [3.85], nose: 0.16, deck: [[3.1, 1.52], [4.3, 1.42], [4.8, 1.26], [4.95, 1.0]] }); k.box(c, w, 2.42, 8.35, 0, 0.72, -0.98, 0.16); k.box(0xd9d5c6, w - 0.3, 0.05, 8.0, 0, 3.12, -0.98, 0.02);
    k.box(0x33434e, 2.1, 0.95, 0.03, 0, 1.78, 3.2, 0, 'glass'); k.box(BLACK, 0.06, 0.95, 0.035, 0, 1.78, 3.2, 0, 'plastic'); k.pic('school', 1.05, 0.2, 0, 2.9, 3.21); k.pic('school', 1.05, 0.2, 0, 2.88, -5.165, Math.PI);
    for (const s of [-1, 1]) { k.box(0x101214, 0.014, 0.66, 7.7, s * 1.207, 1.92, -1.05, 0, 'plastic'); for (let i = 0; i < n; i++) { const z = 2.45 - i * 7.7 / n - (7.7 / n - 0.77) / 2; k.box(0x33434e, 0.02, 0.56, 7.7 / n - 0.13, s * 1.21, 1.97, z, 0, 'glass'); if (!k.low) k.box(0x84898c, 0.024, 0.03, 0.64, s * 1.21, 2.24, z, 0, 'steel'); } for (const y of [1.0, 1.42, 1.75]) k.box(0x141516, 0.03, 0.06, 8.2, s * 1.21, y, -0.98, 0, 'plastic'); k.box(BLACK, 0.16, 0.42, 0.1, s * 1.42, 1.75, 3.35, 0.04, 'plastic'); for (const [z, a] of [[3.2, 0], [-5.19, Math.PI]]) for (const [x, q] of [[0.92, 0xc41f1a], [0.7, 0xd9841c]]) k.rod(q, 0.1, 0.05, s * x, 2.93, z, 'z', 'lamp', 0.1, 12); k.box(0x33434e, 0.8, 0.62, 0.02, s * 0.62, 1.95, -5.165, 0, 'glass'); k.pic('taillamp', 0.18, 0.3, s * 0.98, 1.35, -5.17, Math.PI); }
    k.pic('school', 2.3, 0.3, 1.226, 1.24, -1.2, Math.PI / 2); k.pic('school', 2.3, 0.3, -1.226, 1.24, -1.2, -Math.PI / 2); k.pic('stop', 0.42, 0.42, 1.235, 1.62, 2.7, Math.PI / 2); k.box(0x33434e, 0.02, 1.75, 0.72, -1.21, 0.95, 2.75, 0, 'glass');
    k.face('truckgrille', 1.0, 0.46, 0, 0.98); k.corner('headlamp', 0.24, 0.98, 1, -0.3, 0.42); k.box(0x17181a, 2.4, 0.28, 0.2, 0, 0.5, 5.0, 0.05, 'plastic'); k.box(0x17181a, 2.4, 0.26, 0.18, 0, 0.52, -5.24, 0.05, 'plastic'); k.plates(0.64, 5.11, 0.8, -5.17); k.wheels(0.5, 2.34, [3.85], 0.3, 'trucksteel'); k.wheels(0.5, 2.44, [-2.9], 0.54, 'trucksteel');
  },
  mixer(k, c) {
    frame(k, -4.1, 3.4, [-3.75], 1.75); cab(k, c, 2.42, 2.75, 1.85, 4.35); const n = k.low ? 10 : 26, t = 0.19, prof = [[0.02, -1.72], [0.72, -1.7], [0.98, -1.25], [1.2, -0.55], [1.22, 0.25], [1.1, 0.95], [0.72, 1.75], [0.52, 2.15], [0.46, 2.2]];
    const drum = (col, surf, pts) => k.add(col, surf, new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), 0, 2.2, -0.75, -Math.PI / 2 + t); drum(0xc9cac6, 'paint', prof); drum(c, 'paint', [[1.222, -0.42], [1.235, -0.1], [1.226, 0.2]]); drum(c, 'paint', [[1.04, 1.12], [0.96, 1.32]]); drum(0x3b3e40, 'steel', [[1.19, 0.52], [1.24, 0.54], [1.23, 0.66], [1.17, 0.68]]);
    // the spiral blades show as ridges; the chute, its hopper and the stand behind
    k.box(0x3b3e40, 1.3, 1.3, 0.16, 0, 0.88, 1.25, 0.03, 'steel'); for (const s of [-1, 1]) { k.box(0x3b3e40, 0.12, 1.75, 0.16, s * 0.72, 0.85, -2.75, 0.02, 'steel', 0.12); k.box(c, 0.46, 0.05, 2.7, s * 0.98, 1.12, -2.1, 0.02); k.rod(CHROME, 0.02, 2.4, s * 0.55, 2.1, -3.45, 'y', 'steel'); } k.add(0x7d8386, 'steel', new THREE.CylinderGeometry(0.72, 0.36, 0.72, 12, 1, true), 0, 3.0, -3.2, -0.2); k.box(0x7d8386, 0.56, 0.08, 1.7, 0, 1.75, -3.75, 0.03, 'steel', 0.72); k.rod(0xa9aeb0, 0.3, 1.0, 0.0, 2.95, 1.55, 'x', 'steel', 0.3, 14);
    k.sides('concrete', 1.55, 0.38, 1.24, 2.23, -0.72); tailset(k, 2.2, 0.8, -4.12); k.wheels(0.52, 2.42, [3.0], 0.32, 'trucksteel'); k.wheels(0.52, 2.44, [-1.6, -2.75], 0.56, 'trucksteel');
  },
  dump(k, c) {
    frame(k, -3.6, 3.2, [-3.75], 1.42); cab(k, c, 2.46, 2.8, 1.85, 4.05); const b = 0x4c5154; k.box(b, 2.4, 0.16, 5.0, 0, 0.98, -1.12, 0, 'steel'); for (const s of [-1, 1]) { k.box(b, 0.08, 1.3, 5.0, s * 1.18, 1.08, -1.12, 0.02, 'steel'); k.box(b, 0.14, 0.12, 5.05, s * 1.2, 2.34, -1.12, 0.03, 'steel'); for (let i = 0; i < (k.low ? 0 : 7); i++) k.box(0x5b6164, 0.08, 1.2, 0.12, s * 1.25, 1.1, 1.2 - i * 0.78, 0.02, 'steel'); }
    k.box(b, 2.44, 1.85, 0.1, 0, 1.0, 1.38, 0.02, 'steel'); k.box(b, 2.44, 0.08, 1.15, 0, 2.86, 1.95, 0.02, 'steel'); k.box(b, 2.44, 1.32, 0.1, 0, 1.06, -3.62, 0.02, 'steel');
    const m = k.low ? 4 : 9, rows = []; for (let i = 0; i <= m; i++) { const z = -3.5 + 4.8 * i / m, r = []; for (let j = 0; j <= m; j++) { const x = 1.13 - 2.26 * j / m, e = (1 - (Math.abs(x) / 1.2) ** 2.2) * (1 - (Math.abs(z + 1.1) / 2.6) ** 2.4); r.push([x, 2.12 + 0.72 * e + Math.sin(i * 12.9 + j * 78.2) * 0.05, z]); } rows.push(r); } k.skin(rows, (i, j) => [[0x6b5640, 0x614d38, 0x75604a][(i * 2 + j) % 3], 'cargo']);
    tailset(k, 2.3, 0.82, -3.7); k.pic('chevron', 2.2, 0.3, 0, 1.2, -3.68, Math.PI); k.wheels(0.54, 2.44, [2.7], 0.32, 'trucksteel'); k.wheels(0.54, 2.46, [-1.55, -2.7], 0.56, 'trucksteel');
  },
  tow(k, c) {
    frame(k, -2.8, 3.0, [-2.3], null); k.shell({ c, z0: 0.55, z1: 3.7, w: 2.2, sill: 0.52, r: 0.45, wheels: [2.6], nose: 0.11, tumble: 0.1, deck: [[0.55, 1.4], [2.1, 1.38], [3.3, 1.25], [3.6, 1.1], [3.7, 0.8]], roof: [[0.56, 2.22], [0.64, 2.3], [1.25, 2.28], [2.1, 1.4]], rear: false }); k.gap([0.75, 1.9], 0.6); k.handles([0.95], 1.2); k.mirrors(BLACK, 1.08, 1.42, 1.72, 1.6); k.corner('headlamp', 0.24, 0.94, 1, -0.32, 0.45); for (const s of [-1, 1]) k.pic('taillamp', 0.17, 0.26, s * 0.95, 1.1, -2.712, Math.PI); k.face('truckgrille', 1.0, 0.44, 0, 0.92); k.box(CHROME, 2.2, 0.24, 0.2, 0, 0.44, 3.72, 0.06, 'chrome'); k.plates(0.56, 3.83, 0.7, -2.78);
    k.box(c, 2.32, 0.72, 3.2, 0, 0.76, -1.1, 0.05); k.sides('towing', 2.0, 0.5, 1.165, 1.13, -0.75); k.box(0x3b3e40, 2.0, 0.04, 3.0, 0, 1.49, -1.1, 0, 'steel'); k.box(0x3b3e40, 1.1, 0.75, 0.6, 0, 1.5, 0.0, 0.05, 'steel'); k.rod(0x7d8386, 0.22, 0.8, 0, 1.85, -0.5, 'x', 'steel', 0.22, 14); for (const s of [-1, 1]) k.box(WHITE, 0.16, 0.2, 3.5, s * 0.32, 2.1, -1.55, 0.03, 'paint', 0.32); k.rod(0x3b3e40, 0.12, 0.9, 0, 2.72, -3.2, 'x', 'steel', 0.12, 12); k.rod(0x26282a, 0.02, 1.7, 0, 1.8, -3.25, 'y', 'steel'); k.box(0x3b3e40, 0.2, 0.16, 1.3, 0, 0.55, -3.1, 0.03, 'steel'); k.box(0x3b3e40, 1.9, 0.14, 0.2, 0, 0.55, -3.7, 0.03, 'steel');
    k.box(0x17181a, 1.5, 0.05, 0.28, 0, 2.33, 0.95, 0, 'plastic'); for (const x of [-0.5, 0, 0.5]) k.box(0xd9841c, 0.44, 0.13, 0.25, x, 2.37, 0.95, 0.03, 'lamp'); k.wheels(0.45, 2.22, [2.6], 0.28, 'trucksteel'); k.wheels(0.45, 2.3, [-1.45], 0.5, 'trucksteel');
  },
  flatbed(k, c, load) {
    frame(k, -4.7, 3.9, [-4.35], 2.15); cab(k, c, 2.42, 2.7, 1.85, 4.75); k.box(0x3b3e40, 2.45, 0.12, 7.0, 0, 0.95, -1.35, 0, 'steel'); k.add(0x7d6245, 'cargo', new THREE.PlaneGeometry(2.4, 6.95), 0, 1.075, -1.35, -Math.PI / 2); if (!k.low) for (let i = 0; i < 9; i++) k.box(0x4a3827, 0.012, 0.004, 6.95, -1.05 + i * 0.262, 1.075, -1.35, 0, 'cargo'); for (const s of [-1, 1]) k.box(STEEL, 0.05, 0.14, 7.0, s * 1.23, 0.94, -1.35, 0, 'steel'); k.box(0x3b3e40, 2.3, 1.5, 0.08, 0, 1.0, 2.1, 0.02, 'steel'); k.pic('mesh', 1.9, 1.1, 0, 1.85, 2.052, Math.PI);
    const L = 6.3, n = k.low ? 8 : 16; if (load === 'pipes') { for (const [m, y] of [[4, 0], [3, 0.47], [2, 0.94]]) for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * 0.54, col = [0x8f5f42, 0x7d5036, 0x9a6a4c][(i + m) % 3]; k.add(col, 'satin', new THREE.CylinderGeometry(0.265, 0.265, L, n, 1, true), x, 1.36 + y, -1.4, Math.PI / 2); for (const e of [-1, 1]) { k.add(0x0c0d0e, 'cargo', new THREE.CircleGeometry(0.225, n), x, 1.36 + y, -1.4 + e * (L / 2 - 0.03), 0, e > 0 ? 0 : Math.PI); k.add(col, 'satin', new THREE.RingGeometry(0.22, 0.265, n), x, 1.36 + y, -1.4 + e * L / 2, 0, e > 0 ? 0 : Math.PI); } } } else for (const [x, y] of [[-0.78, 0], [-0.26, 0], [0.26, 0], [0.78, 0], [-0.52, 0.46], [0, 0.46], [0.52, 0.46]]) { const col = (x * 100 + y * 10 | 0) % 2 ? 0x84392a : 0x7a3325; for (const e of [0, 0.38]) k.box(col, 0.42, 0.045, L, x, 1.09 + y + e, -1.4, 0, 'satin'); k.box(col, 0.05, 0.38, L, x, 1.1 + y, -1.4, 0, 'satin'); }
    for (const z of [0.7, -1.4, -3.5]) for (const s of [-1, 1]) k.box(0xc9a227, 0.02, 0.62, 0.08, s * 1.16, 1.02, z, 0, 'cargo'); if (load === 'pipes') for (const z of [0.7, -1.4, -3.5]) k.box(0xc9a227, 1.1, 0.02, 0.08, 0, 2.58, z, 0, 'cargo'); tailset(k, 2.35, 0.86, -4.86); k.wheels(0.5, 2.42, [3.4], 0.32, 'trucksteel'); k.wheels(0.5, 2.46, [-2.4, -3.52], 0.56, 'trucksteel');
  },
  semi(k, c, box, side) {
    tractor(k, c, 7.4); k.box(box, 2.55, 2.85, 10.6, 0, 1.12, -2.15, 0.04, 'satin'); k.sides(side, 10.5, 2.75, 1.282, 2.55, -2.15); k.pic('doors', 2.45, 2.75, 0, 2.55, -7.462, Math.PI); k.box(0x3b3e40, 2.4, 0.14, 10.4, 0, 1.0, -2.15, 0, 'steel'); k.box(0xd5d7d5, 1.5, 0.95, 0.42, 0, 2.7, 3.32, 0.06, 'plastic'); k.pic('vent', 1.3, 0.6, 0, 3.2, 3.54);
    for (const s of [-1, 1]) { k.box(0x54595c, 0.11, 0.9, 0.12, s * 0.85, 0.16, 0.9, 0, 'steel'); k.box(0x54595c, 0.04, 0.62, 3.7, s * 1.18, 0.38, -1.75, 0, 'satin'); k.box(0x111213, 0.55, 0.6, 0.03, s * 0.93, 0.3, -7.05, 0, 'rubber'); } k.box(0x3b3e40, 1.7, 0.12, 0.12, 0, 0.5, -7.4, 0, 'steel'); tailset(k, 2.4, 0.98, -7.45); k.wheels(0.5, 2.5, [-5.15, -6.35], 0.56, 'trucksteel');
  },
  tanker(k, c) {
    tractor(k, c, 6.8); const n = k.low ? 12 : 30, prof = [[0.02, -4.72], [0.6, -4.66], [0.98, -4.5], [1.14, -4.22], [1.14, 4.22], [0.98, 4.5], [0.6, 4.66], [0.02, 4.72]]; k.add(0xbfc4c6, 'chrome', new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), n).scale(1.08, 1, 0.94), 0, 2.22, -1.95, Math.PI / 2);
    for (let i = 0; i < 5; i++) k.add(0x8d9396, 'steel', new THREE.CylinderGeometry(1.155, 1.155, 0.07, n, 1, true).scale(1.08, 1, 0.94), 0, 2.22, 1.9 - i * 1.92, Math.PI / 2); k.sides('fuel', 3.0, 0.7, 1.236, 2.28, -1.05); for (const [x, z, a] of [[1.24, -4.9, 1], [-1.24, -4.9, -1]]) k.pic('placard', 0.42, 0.42, x, 2.25, z, a * Math.PI / 2); k.pic('placard', 0.42, 0.42, 0, 2.2, -6.69, Math.PI);
    k.box(0x3b3e40, 0.75, 0.06, 7.2, 0, 3.28, -1.95, 0, 'steel'); for (const z of [1.1, -1.9, -4.9]) { k.rod(0x9ea3a6, 0.27, 0.16, 0, 3.38, z, 'y', 'steel', 0.27, 14); k.rod(0x3b3e40, 0.05, 0.34, 0, 3.47, z, 'x', 'steel'); } for (const s of [-1, 1]) { k.rod(CHROME, 0.02, 7.2, s * 0.42, 3.62, -1.95, 'z', 'steel'); k.box(0x3b3e40, 0.12, 0.3, 8.4, s * 0.45, 0.9, -2.2, 0, 'steel'); k.box(0x9ea3a6, 0.62, 0.05, 2.8, s * 0.92, 1.08, -5.2, 0.02, 'steel'); k.box(0x54595c, 0.11, 0.9, 0.12, s * 0.8, 0.16, 0.8, 0, 'steel'); k.rod(0x26282a, 0.09, 4.0, s * 1.02, 0.85, -1.6, 'z', 'rubber', 0.09, 10); }
    tailset(k, 2.3, 0.95, -6.72); k.wheels(0.5, 2.48, [-4.65, -5.8], 0.56, 'trucksteel');
  },
  sightseer(k) { // the open-topped double-decker the visitors ride
    const c = 0x961b20, w = 2.5, n = k.low ? 4 : 8; k.box(c, w, 2.15, 9.7, 0, 0.42, 0, 0.12); k.box(0x121416, 2.2, 0.1, 9.3, 0, 2.55, 0, 0, 'cargo'); for (const s of [-1, 1]) { k.box(c, 0.07, 0.95, 9.6, s * 1.21, 2.5, 0, 0.03); k.rod(CHROME, 0.025, 7.2, s * 1.21, 3.58, -0.9, 'z'); k.box(0x33434e, 0.02, 0.85, 8.5, s * 1.248, 1.35, -0.3, 0, 'glass'); for (let i = 0; i <= n; i++) k.box(c, 0.026, 0.85, 0.1, s * 1.25, 1.35, 3.95 - i * 8.5 / n, 0); k.box(0xd2ac4a, 0.02, 0.07, 9.5, s * 1.25, 2.42, 0, 0, 'paint'); k.box(BLACK, 0.18, 0.42, 0.1, s * 1.42, 1.6, 4.75, 0.04, 'plastic'); }
    k.box(c, w, 1.0, 0.09, 0, 2.5, 4.78, 0.03); k.box(c, w, 0.95, 0.09, 0, 2.5, -4.78, 0.03); k.box(0x33434e, 2.3, 0.55, 0.02, 0, 3.5, 4.8, 0, 'glass', -0.1); k.box(0x33434e, 2.25, 1.25, 0.03, 0, 1.15, 4.85, 0, 'glass'); k.pic('tours', 1.7, 0.42, 0, 2.95, 4.832); k.sides('tours', 3.4, 0.7, 1.252, 2.98, -0.6); k.pic('tours', 1.7, 0.42, 0, 2.95, -4.832, Math.PI); k.pic('vent', 1.7, 0.7, 0, 1.0, -4.856, Math.PI);
    const rows = k.low ? 5 : 9; for (let i = 0; i < rows; i++) for (const [q, x] of [-0.85, -0.42, 0.42, 0.85].entries()) { const z = 3.7 - i * 8.1 / rows, who = (i * 5 + q * 7) % 13; k.box(0x23486e, 0.4, 0.5, 0.1, x, 2.72, z - 0.24, 0.03, 'plastic'); k.box(0x23486e, 0.4, 0.1, 0.42, x, 2.9, z, 0.03, 'plastic'); if (who < 9 && (!k.low || q % 2 === i % 2)) k.person('sit_' + (who + 1), x, 3.0, z - 0.04); }
    k.lamps(2.36, 0.75, 4.87, -4.87, { hh: 0.22, turn: 0.04, yb: 1.1 }); k.box(0x17181a, 2.44, 0.18, 0.12, 0, 0.34, 4.86, 0.04, 'plastic'); k.plates(0.5, 4.93, 0.58, -4.88); k.wheels(0.48, 2.52, [2.9], 0.3, 'trucksteel'); k.wheels(0.48, 2.52, [-2.75], 0.54, 'trucksteel');
  },
  foodtruck(k, c, sign = 'taco', awn = 0x9c2f24) {
    BUILD.stepvan(k, c, sign, true); k.box(0x1d1512, 0.02, 0.92, 2.5, 1.152, 1.52, -1.2, 0, 'cargo'); k.box(0xe6cf93, 0.02, 0.1, 2.3, 1.158, 2.3, -1.2, 0, 'lamp'); k.box(STEEL, 0.42, 0.05, 2.6, 1.36, 1.46, -1.2, 0.02, 'steel'); for (let i = 0; i < 8; i++) k.add(i % 2 ? 0xd9d5c6 : awn, 'cargo', new THREE.BoxGeometry(1.0, 0.03, 0.34), 1.6, 2.62, 0.0 - i * 0.34, 0, 0, -0.3); for (const z of [0.1, -2.5]) k.rod(STEEL, 0.02, 1.0, 1.65, 2.28, z, 'x', 'steel'); k.person('serve_3', 1.1, 0.6, -0.7, Math.PI / 2).person('serve_6', 1.1, 0.6, -1.75, Math.PI / 2);
    k.pic(sign, 1.6, sign === 'taco' ? 0.6 : 0.4, 1.162, 1.1, -2.6 + 0.0, Math.PI / 2); k.box(STEEL, 0.75, 0.32, 0.75, 0.3, 2.97, -2.3, 0.05, 'steel'); k.rod(STEEL, 0.11, 0.6, -0.55, 3.2, -1.4, 'y', 'steel'); k.pic('menu' in PICS ? 'menu' : 'vent', 0.5, 0.8, 1.16, 1.9, 0.35, Math.PI / 2);
  },
  // ---- Washington's own ----
  /** The city's bus: a low floor, red over silver, doors to the kerb, the batteries under a cowl on its roof, a rack for bicycles on its nose. */
  metrobus(k) {
    const w = 2.55, r = 0xa81f27, v = 0xb6babc, n = k.low ? 4 : 7, G = 0x2b3840;
    k.box(v, w, 0.98, 11.9, 0, 0.3, -0.05, 0.08).box(0x101315, w - 0.03, 1.2, 11.86, 0, 1.2, -0.05, 0.05, 'plastic').box(r, w, 0.62, 11.9, 0, 2.3, -0.05, 0.14).box(0xc9cbca, w - 0.5, 0.34, 8.6, 0, 2.88, -1.0, 0.12).box(r, w - 0.46, 0.35, 1.0, 0, 2.87, 3.7, 0.12);
    k.box(r, w + 0.006, 2.0, 1.15, 0, 0.32, 5.36, 0.12).box(r, w + 0.006, 2.05, 1.5, 0, 0.32, -5.24, 0.1); sweep(k, r, w / 2 + 0.005, [[-1.9, 0.33, 0.34], [-2.6, 0.33, 0.62], [-3.4, 0.33, 0.95], [-4.5, 0.33, 1.27]]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) { const l = 8.3 / n, z = 4.05 - i * l; if (s < 0 && !k.low && Math.abs(z + 0.72) < 0.75) continue; k.box(G, 0.02, 0.92, l - 0.09, s * (w / 2 - 0.01), 1.32, z, 0, 'glass'); if (!k.low) k.box(0x55606a, 0.024, 0.025, l - 0.16, s * (w / 2 - 0.008), 1.98, z, 0, 'steel'); }
      k.sides('metrobus', 2.2, 0.41, w / 2 + 0.006, 2.56, 2.2); k.box(BLACK, 0.13, 0.4, 0.1, s * (w / 2 + 0.2), 1.72, 5.86, 0.04, 'plastic'); k.rod(BLACK, 0.018, 0.3, s * (w / 2 + 0.1), 2.18, 5.84, 'x', 'plastic'); k.box(0xd9841c, 0.02, 0.05, 0.12, s * (w / 2 + 0.008), 0.95, 3.2, 0, 'lamp');
      k.pic('taillamp', 0.16, 0.3, s * 1.08, 1.32, -6.012, Math.PI); k.pic('headlamp', 0.4, 0.19, s * 0.98, 0.84, 5.955, s * 0.1); if (!k.low) for (const z of [0.6, -1.4, -4.7]) k.box(0x3a3f43, 0.01, 0.9, 0.018, s * (w / 2 + 0.003), 0.34, z, 0, 'rubber');
    }
    for (const [z, l] of [[5.08, 0.92], [-0.72, 1.15]]) { k.box(0x15181a, 0.02, 2.02, l, -w / 2 - 0.004, 0.36, z, 0, 'plastic'); for (const q of [-1, 1]) k.box(G, 0.02, 1.72, l / 2 - 0.08, -w / 2 - 0.009, 0.5, z + q * l / 4, 0, 'glass'); }
    k.box(0x0d0f11, w - 0.16, 1.5, 0.04, 0, 1.16, 5.93, 0, 'plastic').box(G, w - 0.24, 1.06, 0.03, 0, 1.2, 5.945, 0, 'glass').pic('dest', 1.75, 0.33, 0, 2.47, 5.968).pic('dest', 1.0, 0.19, 0, 2.62, -6.01, Math.PI); k.pic('dest', 1.1, 0.2, -w / 2 - 0.012, 2.44, 3.9, -Math.PI / 2);
    k.box(0x1b1d1f, w - 0.1, 0.3, 0.16, 0, 0.28, 5.95, 0.05, 'plastic').box(0x1b1d1f, w - 0.1, 0.3, 0.14, 0, 0.3, -5.98, 0.05, 'plastic').pic('vent', 1.7, 0.72, 0, 0.98, -6.0, Math.PI).pic('backglass', 1.7, 0.5, 0, 2.02, -6.0, Math.PI).plates(0.44, 6.04, 0.5, -6.06);
    if (!k.low) { for (const s of [-1, 1]) k.box(BLACK, 0.7, 0.015, 0.02, s * 0.5, 1.3, 5.97, 0, 'plastic'); for (const y of [0.62, 0.78, 0.94]) k.rod(BLACK, 0.018, 1.5, 0, y, 6.16, 'x', 'plastic', 0.018, 6); for (const x of [-0.7, 0, 0.7]) k.rod(BLACK, 0.018, 0.5, x, 0.76, 6.16, 'y', 'plastic', 0.018, 6); for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) k.box(0xd9841c, 0.09, 0.05, 0.05, x, 2.9, 5.78, 0.01, 'lamp'); }
    k.wheels(0.48, 2.54, [3.35], 0.3, 'trucksteel').wheels(0.48, 2.54, [-2.95], 0.52, 'trucksteel'); if (!k.low) for (const s of [-1, 1]) for (const z of [3.35, -2.95]) k.add(0x0d0f10, 'rubber', new THREE.CircleGeometry(0.62, 18, 0, Math.PI), s * (w / 2 + 0.001), 0.5, z, 0, s * Math.PI / 2);
  },
  /** A touring coach, 13.7 m on three axles: dark glass from end to end, the lockers under it, mirrors held out in front. */
  coach(k, c, line) {
    const w = 2.59, L = 13.5, zf = 6.75, G = 0x222c33; k.box(c, w, 1.36, L, 0, 0.42, 0, 0.14).box(0x0e1113, w - 0.03, 1.24, L - 0.35, 0, 1.76, -0.04, 0.05, 'plastic').box(c, w, 0.62, L - 0.1, 0, 2.94, -0.05, 0.24).box(0xb9bcbb, 1.7, 0.16, 2.6, 0, 3.52, -3.6, 0.06, 'plastic').box(0xb9bcbb, 1.5, 0.13, 1.6, 0, 3.53, 2.6, 0.05, 'plastic');
    for (const s of [-1, 1]) {
      const X = s * (w / 2 + 0.003), n = k.low ? 4 : 7; for (let i = 0; i < n; i++) { const l = (L - 1.9) / n; k.box(G, 0.02, 1.02, l - 0.06, s * (w / 2 - 0.008), 1.88, zf - 1.5 - (i + 0.5) * l, 0, 'glass'); }
      // the sweep of colour from the nose up to the tail
      if (s > 0) sweep(k, line, w / 2 + 0.005, Array.from({ length: k.low ? 6 : 14 }, (_, i) => { const t = i / (k.low ? 5 : 13), z = zf - 0.6 - t * (L - 1.2); return [z, 0.55 + 0.72 * t * t, 0.62 + 0.42 * t + 0.72 * t * t]; }));
      if (!k.low) { for (let i = 0; i < 4; i++) k.box(0x26292b, 0.012, 0.86, 0.016, X, 0.5, 2.55 - i * 1.55, 0, 'rubber'); k.box(0x26292b, 0.012, 0.016, 4.7, X, 1.36, 0.22, 0, 'rubber'); for (let i = 0; i < 6; i++) k.box(0xd9841c, 0.014, 0.05, 0.12, X, 1.62, 5.6 - i * 2.2, 0, 'lamp'); }
      k.box(BLACK, 0.17, 0.62, 0.12, s * 1.42, 1.9, zf + 0.42, 0.05, 'plastic'); k.rod(BLACK, 0.025, 0.55, s * 1.32, 2.72, zf + 0.22, 'z', 'plastic'); k.pic('headlamp', 0.46, 0.22, s * 0.97, 0.9, zf + 0.012, s * 0.12); k.pic('taillamp', 0.17, 0.42, s * 1.1, 1.1, -zf - 0.008, Math.PI); k.box(0x151719, 0.36, 0.05, 0.36, s * 0.7, 3.5, 0.2, 0, 'plastic');
    }
    k.box(0x15181a, 0.02, 2.25, 0.85, -w / 2 - 0.004, 0.5, 5.75, 0, 'plastic').box(G, 0.02, 1.9, 0.7, -w / 2 - 0.009, 0.72, 5.75, 0, 'glass');
    k.box(G, w - 0.12, 1.95, 0.05, 0, 1.28, zf - 0.03, 0.02, 'glass').box(BLACK, 0.035, 1.95, 0.055, 0, 1.28, zf - 0.03, 0, 'plastic').box(0x0e1113, 2.0, 0.28, 0.05, 0, 3.02, zf - 0.03, 0, 'plastic').box(0x1a1c1e, w - 0.04, 0.24, 0.16, 0, 0.32, zf, 0.05, 'plastic').pic('mesh', 1.2, 0.24, 0, 0.72, zf + 0.012);
    k.pic('backglass', 1.7, 0.75, 0, 2.5, -zf - 0.006, Math.PI).pic('vent', 1.8, 0.62, 0, 1.0, -zf - 0.006, Math.PI).box(0x1a1c1e, w - 0.04, 0.26, 0.16, 0, 0.36, -zf, 0.05, 'plastic').plates(0.47, zf + 0.09, 0.55, -zf - 0.09); if (!k.low) for (const s of [-1, 1]) k.box(BLACK, 0.95, 0.018, 0.02, s * 0.55, 1.36, zf + 0.012, 0, 'plastic');
    k.wheels(0.52, 2.56, [4.45], 0.32, 'trucksteel').wheels(0.52, 2.56, [-3.35, -4.6], 0.5, 'trucksteel'); if (!k.low) for (const s of [-1, 1]) for (const z of [4.45, -3.35, -4.6]) k.add(0x0d0f10, 'rubber', new THREE.CircleGeometry(0.61, 18, 0, Math.PI), s * (w / 2 + 0.002), 0.56, z, 0, s * Math.PI / 2);
  },
  /** The long utility wagon of the government and its police: 5.4 m, tall and square. */
  bigsuv(k, c, tint = 0x141a1e) {
    const w = 2.05, W = [1.68, -1.62]; k.shell({ c, z0: -2.7, z1: 2.7, w, sill: 0.36, r: 0.41, wheels: W, trim: 0x1a1b1d, nose: 0.1, tumble: 0.1, deck: [[-2.7, 0.92], [-2.64, 1.16], [1.25, 1.17], [2.3, 1.1], [2.6, 1.0], [2.7, 0.74]], roof: [[-2.62, 1.18], [-2.48, 1.8], [-1.6, 1.9], [0.3, 1.86], [1.28, 1.18]], pillars: [-0.52, -1.62] });
    dress(k, c, { w, zf: 2.7, zb: -2.7, belt: 1.18, doors: [-1.55, -0.52, 0.82], cowl: 1.28, y: 0.92, yb: 1.12, grille: [1.12, 0.34, 0.86], wheels: W, r: 0.41, tyre: 0.28, pb: 0.9 }); for (const s of [-1, 1]) k.box(0x232527, 0.045, 0.05, 2.5, s * 0.7, 1.9, -0.9, 0.012, 'plastic'); void tint;
  },
  /** A police car, by whose it is: Metropolitan, Park, Capitol, or the uniformed Secret Service. */
  patrol(k, whose) {
    const [name, a, b] = { mpd: ['mpd', 0x1c2f66, 0xa3202a], park: ['parkpolice', 0x1d3f7a, 0x1d3f7a], uscp: ['uscp', 0x16181c, 0x9c7a28], usss: ['usss', 0x9c7a28, 0x16181c] }[whose]; BUILD.bigsuv(k, 0xd3d5d3);
    k.sides(name, 1.55, 0.29, 1.034, 0.92, 0.12); for (const s of [-1, 1]) { k.box(a, 0.01, 0.075, 3.5, s * 1.03, 0.66, 0.02, 0); k.box(b, 0.01, 0.035, 3.5, s * 1.03, 0.61, 0.02, 0); }
    k.box(0x15171a, 1.2, 0.05, 0.3, 0, 1.92, -0.35, 0.01, 'plastic'); for (let i = 0; i < 6; i++) k.box(i < 3 ? 0x2450e0 : 0xd0201c, 0.19, 0.1, 0.27, -0.5 + i * 0.2, 1.97, -0.35, 0.02, 'lamp'); k.box(0xe6e8e6, 0.14, 0.11, 0.28, 0, 1.965, -0.35, 0.02, 'lamp');
    k.box(0x141517, 0.95, 0.09, 0.07, 0, 0.62, 2.8, 0.02, 'plastic'); for (const s of [-1, 1]) k.box(0x141517, 0.07, 0.52, 0.08, s * 0.36, 0.42, 2.8, 0.02, 'plastic'); k.pic(name, 1.1, 0.21, 0, 1.08, -2.735, Math.PI); k.rod(0x17181a, 0.012, 0.55, -0.6, 2.15, -1.9, 'y', 'plastic', 0.006, 5);
  },
  /** One of a motorcade's wagons: black, lamps behind its grille and over its glass, aerials on its roof. */
  blacksuv(k) { BUILD.bigsuv(k, 0x0f1012); for (const s of [-1, 1]) { k.box(s < 0 ? 0x2450e0 : 0xd0201c, 0.2, 0.05, 0.03, s * 0.32, 0.84, 2.735, 0, 'lamp'); k.box(s < 0 ? 0x2450e0 : 0xd0201c, 0.3, 0.05, 0.05, s * 0.3, 1.8, 0.42, 0.01, 'lamp'); } if (!k.low) for (const [x, z] of [[0.5, -2.0], [-0.5, -2.0], [0, -1.2]]) k.rod(0x17181a, 0.012, 0.5, x, 2.14, z, 'y', 'plastic', 0.005, 5); },
  /** The police's motorcycle: a screen, white boxes at the back, blue lamps. */
  copbike(k) {
    BUILD.motorcycle(k, 0xd3d5d3); k.box(0xd3d5d3, 0.52, 0.36, 0.3, 0, 0.74, 0.62, 0.1); k.box(0x4a5860, 0.46, 0.36, 0.025, 0, 1.06, 0.66, 0.01, 'glass', -0.35); for (const s of [-1, 1]) { k.box(0xd3d5d3, 0.2, 0.34, 0.5, s * 0.29, 0.44, -0.72, 0.05); k.box(0x1c2f66, 0.006, 0.06, 0.46, s * 0.393, 0.6, -0.72, 0); k.box(s < 0 ? 0xd0201c : 0x2450e0, 0.08, 0.06, 0.05, s * 0.2, 1.0, 0.8, 0.01, 'lamp'); k.box(BLACK, 0.06, 0.3, 0.05, s * 0.24, 0.35, 0.26, 0.01, 'plastic'); }
    k.box(0xd3d5d3, 0.3, 0.2, 0.24, 0, 0.84, -1.0, 0.04); k.rod(0x17181a, 0.01, 0.5, 0.12, 1.25, -1.05, 'y', 'plastic', 0.005, 5); k.box(0x2450e0, 0.09, 0.07, 0.07, -0.1, 1.04, -1.02, 0.01, 'lamp');
  },
  /** The District's cab: red with a grey sweep, its lamp on the roof. */
  dccab(k) {
    BUILD.sedan(k, 0x9e1c20); sweep(k, 0x8f9698, 0.937, [[1.0, 0.57, 0.6], [0.4, 0.56, 0.68], [-0.3, 0.56, 0.75], [-0.95, 0.57, 0.8]]);
    k.sides('dctaxi', 0.95, 0.18, 0.944, 0.66, -0.75); k.box(0x1a1b1d, 0.5, 0.04, 0.24, 0, 1.47, -0.4, 0.01, 'plastic'); k.box(0xf0e6c4, 0.44, 0.13, 0.17, 0, 1.51, -0.4, 0.03, 'lamp'); k.pic('dctaxi', 0.36, 0.09, 0, 1.575, -0.31).pic('dctaxi', 0.36, 0.09, 0, 1.575, -0.49, Math.PI);
  },
  /** A pedicab of the Mall: its driver before, two visitors on the bench behind under the hood. */
  pedicab(k, c) {
    const n = k.low ? 8 : 18, bar = (x, y, z, l, rx) => k.add(0x23272b, 'paint', new THREE.CylinderGeometry(0.028, 0.028, l, 5), x, y, z, rx), wheel = (x, z) => { k.add(0x1b1c1d, 'rubber', new THREE.TorusGeometry(0.31, 0.03, k.low ? 3 : 6, n), x, 0.34, z, 0, Math.PI / 2); k.add(0x9aa0a3, 'steel', new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), x, 0.34, z, 0, 0, Math.PI / 2); if (!k.low) for (let i = 0; i < 4; i++) k.box(0xb9bdc0, 0.006, 0.58, 0.008, 0, 0.05, 0, 0, 'steel', 0), k.list.at(-1).translate(0, -0.34, 0).rotateX(i * Math.PI / 4).translate(x, 0.34, z); };
    wheel(0, 0.86); wheel(0.56, -1.05); wheel(-0.56, -1.05); bar(0, 0.6, 0.42, 0.7, 0.95); bar(0, 0.62, 0.06, 0.6, -0.35); bar(0, 0.84, 0.38, 0.62, 1.5); bar(0, 0.68, 0.76, 0.75, -0.28); bar(0, 0.36, -0.4, 1.1, 1.57); k.rod(0x17181a, 0.018, 0.56, 0, 1.02, 0.67, 'x', 'rubber'); k.box(0x15161a, 0.17, 0.07, 0.28, 0, 0.9, -0.02, 0.03, 'cargo');
    k.box(c, 1.0, 0.1, 1.0, 0, 0.42, -1.0, 0.03).box(c, 1.0, 0.36, 0.42, 0, 0.5, -1.2, 0.04).box(0x26292c, 0.94, 0.09, 0.44, 0, 0.84, -1.16, 0.03, 'cargo').box(0x26292c, 0.94, 0.55, 0.09, 0, 0.9, -1.42, 0.03, 'cargo'); for (const s of [-1, 1]) { k.box(c, 0.05, 0.3, 0.55, s * 0.5, 0.82, -1.15, 0.02); k.rod(0x9aa0a3, 0.014, 1.15, s * 0.5, 1.5, -1.42, 'y', 'steel', 0.014, 5); k.rod(0x9aa0a3, 0.014, 0.6, s * 0.5, 1.9, -0.62, 'y', 'steel', 0.014, 5); k.box(c, 0.06, 0.03, 0.72, s * 0.56, 0.68, -1.05, 0.01); }
    k.box(c, 1.08, 0.035, 1.05, 0, 2.08, -1.0, 0.015, 'cargo', 0.06); k.box(c, 1.08, 0.5, 0.03, 0, 1.6, -1.46, 0.01, 'cargo'); k.person('rider', 0, 0.92, 0.04); k.person('sit_3', 0.24, 0.93, -1.12); k.person('sit_7', -0.24, 0.93, -1.12); k.box(0xb0201a, 0.08, 0.05, 0.02, 0.4, 0.62, -1.5, 0, 'tail');
  },
  /** The post's van. */
  mailvan(k) { BUILD.stepvan(k, 0xd6d8d6, 'mail'); for (const s of [-1, 1]) { k.box(0x1d3a7c, 0.01, 0.12, 5.0, s * 1.157, 1.12, -0.85, 0); k.box(0xa3202a, 0.01, 0.05, 5.0, s * 1.157, 1.02, -0.85, 0); } },
  icecream(k) {
    BUILD.van(k, 0xdcd7ca, 'ice', false); k.box(0x1d1f21, 0.03, 0.7, 1.2, 0.99, 1.5, -0.1, 0, 'glass'); k.box(STEEL, 0.32, 0.04, 1.3, 1.12, 1.46, -0.1, 0.01, 'steel'); k.box(0x3f8a9c, 0.6, 0.04, 1.4, 1.22, 2.28, -0.1, 0.01); for (const s of [-1, 1]) k.box(0xc65a84, 0.012, 0.1, 5.2, s * 1.0, 1.12, -0.2, 0, 'paint');
    k.add(0xb9824a, 'cargo', new THREE.ConeGeometry(0.27, 0.8, k.low ? 8 : 16), 0, 2.95, 0.2, Math.PI); for (const [r, y] of [[0.33, 3.36], [0.27, 3.58], [0.18, 3.78], [0.08, 3.93]]) k.add(0xe6dfcd, 'plastic', new THREE.SphereGeometry(r, k.low ? 8 : 16, k.low ? 5 : 10).scale(1, 0.62, 1), 0, y, 0.2);
  },
};

export const FLEET = BUILD;
// name, builder and its paints, length (m), weight (its share of the traffic), and: big (avenues only), bar (a flashing
// light bar), kerb (parks at the kerb too), phone (on phones as well)
const KINDS = [
  ['sedan_silver', 'sedan', [0x9a9fa3], 4.84, 9, { phone: true }], ['sedan_blue', 'sedan', [0x1f3a63], 4.84, 7], ['sedan_red', 'sedan', [0x7a1618], 4.84, 7], ['sedan_black', 'sedan', [0x16181b], 4.84, 8], ['sedan_white', 'sedan', [0xcdd0cf], 4.84, 8],
  ['suv_grey', 'suv', [0x4b5156], 4.86, 8], ['suv_white', 'suv', [0xcfd1cf], 4.86, 7, { phone: true }], ['suv_green', 'suv', [0x2c3f35], 4.86, 6], ['suv_red', 'suv', [0x7d1c1c], 4.86, 6],
  ['pickup_red', 'pickup', [0x7f1d1a, 0], 5.82, 6, { phone: true }], ['pickup_white', 'pickup', [0xcbccc8, 2], 5.82, 6], ['pickup_navy', 'pickup', [0x22324a, 1], 5.82, 5],
  ['sports_yellow', 'sports', [0xc99a12], 4.5, 4, { phone: true }], ['sports_red', 'sports', [0x9a1315], 4.5, 4], ['convertible', 'convertible', [0x2b6f7a], 4.56, 4], ['jeep', 'jeep', [0x4d573a], 4.1, 5, { phone: true }], ['jeep_orange', 'jeep', [0xb0521b], 4.1, 4],
  ['limo', 'limo', [0x101114], 8.5, 2], ['motorcycle', 'motorcycle', [0x8f1717], 2.15, 6, { phone: true }], ['motorcycle_blue', 'motorcycle', [0x1f4c8c], 2.15, 5],
  ['van_white', 'van', [0xcccdc9, 'plumb', true], 5.96, 6, { phone: true }], ['van_blue', 'van', [0x2f4f78, 'electric', false], 5.96, 5], ['parcel_van', 'stepvan', [0x4a3222, 'parcel'], 6.75, 6, { phone: true }], ['bread_van', 'stepvan', [0xcfcdc4, 'bread'], 6.75, 4],
  ['ambulance', 'ambulance', [], 6.8, 4, { phone: true }], ['fire_engine', 'fire', [0, false], 10.4, 3, { big: true, phone: true }], ['ladder_truck', 'fire', [0, true], 11.2, 2, { big: true }],
  ['garbage_truck', 'garbage', [0x27507c, 0xbfc1bd], 9.3, 4, { big: true, phone: true }], ['school_bus', 'schoolbus', [], 10.4, 4, { big: true, phone: true }], ['cement_mixer', 'mixer', [0xa3301b], 8.7, 4, { big: true, phone: true }],
  ['dump_truck', 'dump', [0xb96c12], 7.9, 4, { big: true }], ['tow_truck', 'tow', [0x8f1a1f], 7.6, 3], ['flatbed_pipes', 'flatbed', [0x2a5542, 'pipes'], 9.7, 3, { big: true }], ['flatbed_steel', 'flatbed', [0x26354f, 'beams'], 9.7, 3, { big: true }],
  ['semi_red', 'semi', [0x861f1b, 0xc6c8c6, 'trailer'], 14.95, 4, { big: true, phone: true }], ['semi_blue', 'semi', [0x20406c, 0xc6c8c6, 'trailerblue'], 14.95, 3, { big: true }], ['tanker', 'tanker', [0x2b2e33], 13.6, 3, { big: true }],
  ['yellow_cab', 'cab', [], 4.86, 0, { own: 'nyc', phone: true }], ['white_garbage_truck', 'garbage', [0xd4d6d2, 0xc4c7c3, 'dsny'], 9.3, 0, { big: true, own: 'nyc' }], ['courier', 'ebike', [0x23272b, 0xd8601a], 1.9, 0, { own: 'nyc' }], ['courier_green', 'ebike', [0x9a1f1c, 0x2a8a5a], 1.9, 0, { own: 'nyc' }],
  ['metrobus', 'metrobus', [], 12.2, 0, { big: true, own: 'dc', phone: true }], ['coach_white', 'coach', [0xd8d9d6, 0x8c2430], 13.7, 0, { big: true, own: 'dc' }], ['coach_blue', 'coach', [0x1c2c4a, 0xb8bcc0], 13.7, 0, { big: true, own: 'dc' }], ['coach_silver', 'coach', [0xaeb3b6, 0x1f5a52], 13.7, 0, { big: true, own: 'dc' }],
  ['dc_cab', 'dccab', [], 4.84, 0, { own: 'dc', phone: true }], ['patrol_mpd', 'patrol', ['mpd'], 5.6, 0, { own: 'dc', phone: true }], ['patrol_park', 'patrol', ['park'], 5.6, 0, { own: 'dc' }], ['patrol_uscp', 'patrol', ['uscp'], 5.6, 0, { own: 'dc' }], ['patrol_usss', 'patrol', ['usss'], 5.6, 0, { own: 'dc' }],
  ['black_suv', 'blacksuv', [], 5.5, 0, { own: 'dc' }], ['police_bike', 'copbike', [], 2.3, 0, { own: 'dc' }], ['pedicab', 'pedicab', [0x9e2a22], 2.7, 0, { own: 'dc' }], ['mail_truck', 'mailvan', [], 6.75, 0, { own: 'dc' }],
  ['food_halal', 'foodtruck', [0x1f6b46, 'halal', 0x1f6b46], 6.75, 0, { own: 'dc' }], ['food_empanada', 'foodtruck', [0xd9a51f, 'arepa', 0x7a1c18], 6.75, 0, { own: 'dc' }], ['food_tea', 'foodtruck', [0x6f2150, 'noodle', 0x6f2150], 6.75, 0, { own: 'dc' }],
  ['sightseeing_bus', 'sightseer', [], 9.8, 3, { big: true }], ['taco_truck', 'foodtruck', [0xc7852a], 6.75, 3], ['ice_cream_van', 'icecream', [], 5.96, 3],
];

// A city's own traffic, where it is not the common one: each name its weight there (what is not named has a fifth of its usual one).
// New York: a cab for every third car, black cars for hire, vans and lorries bringing things, couriers; hardly anything that is only for show.
const MIX = { nyc: { yellow_cab: 26, sedan_black: 7, sedan_silver: 4, sedan_white: 4, suv_grey: 5, suv_white: 4, van_white: 4, parcel_van: 5, bread_van: 3, white_garbage_truck: 2.5, garbage_truck: 0, ambulance: 2, courier: 4, courier_green: 3, sightseeing_bus: 2, tanker: 0, school_bus: 0.6, limo: 1 },
  // Washington: red cabs and red buses, the visitors' coaches, black wagons of the government, the police of four authorities, pedicabs by the Mall
  dc: { dc_cab: 12, metrobus: 9, coach_white: 3, coach_blue: 2, coach_silver: 1.5, sightseeing_bus: 3, black_suv: 8, patrol_mpd: 3, patrol_park: 1.5, patrol_uscp: 1.5, patrol_usss: 1.5, police_bike: 2, pedicab: 2, mail_truck: 3, food_halal: 0.7, food_empanada: 0.7, food_tea: 0.7, taco_truck: 0.7,
    sedan_silver: 8, sedan_black: 9, sedan_white: 8, sedan_blue: 5, suv_grey: 8, suv_white: 8, van_white: 5, parcel_van: 4, ambulance: 2, fire_engine: 1, school_bus: 2, semi_red: 0.2, semi_blue: 0.2, tanker: 0, flatbed_steel: 0.4, cement_mixer: 0.5 } };

/** Somebody on a bicycle, for whoever moves them (levels/nycRiders.js): one mesh in metres, its nose to +z. Null until the people are here. */
export function cyclist() { if (!_people?.rider) return null; const k = new Kit(false); BUILD.ebike(k, 0x2456a0, 0); return k.scene().children[0]; }

/** The sheet with the people's picture on it, once that is there (townPeople.js), else null. */
export const peopleMaterial = () => (_people ? atlas() : null);

/** The fleet as vehicle defs (city.js _levelCars): url is only a name, build(low) the model or its light one once ready; load fetches a GLB. */
export function fleetVehicles(levels, phone, load, city = '') {
  _half = phone ? 0.5 : 1; if (city !== _city) { _city = city; if (_mat) { _letter(); for (const t of _tex) t.needsUpdate = true; } }
  const ready = _ready ??= load('./assets/vehicles/people.glb').then(({ scene }) => { const o = {}; scene.traverse((m) => { if (m.isMesh) { o[m.name] = m.geometry; o.picture = m.material.map?.image; } }); if (o.picture) _people = o; }).catch((e) => { _ready = null; console.warn('fleet: no people', e); }); // (once; what did not come is asked for again)
  return KINDS.filter((v) => !phone || v[5]?.phone).map(([name, make, args, len, weight, o = {}]) => ({
    url: 'fleet:' + name, len, weight, levels: o.own ? [o.own] : levels, mix: Object.fromEntries(Object.entries(MIX).map(([k, m]) => [k, m[name] ?? weight * 0.2])), parked: false, minRoadW: o.big ? 6.5 : 0,
    ready, build: (low = false) => { const k = new Kit(low || phone); BUILD[make](k, ...args); return k.scene(); },
  }));
}
/** A city's own vehicle, drawn with the kit (draw(k)); after fleetVehicles, whose people it waits for. o.phone: on phones too (else null
 *  there), o.pace: its speed, times a car's. weight 0: never among the traffic by itself. */
export function fleetDef(name, draw, len, weight, levels, o = {}) {
  const phone = _half < 1; if (phone && !o.phone) return null;
  return { url: 'fleet:' + name, len, weight, levels, parked: false, minRoadW: o.big ? 6.5 : 0, pace: o.pace, ready: _ready, build: (low = false) => { const k = new Kit(low || phone); draw(k); return k.scene(); } };
}
