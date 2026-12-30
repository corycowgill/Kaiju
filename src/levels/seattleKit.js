// What Seattle's landmark buildings are made with (seattleCenter.js, seattleDowntown.js, seattleShore.js, seattleSouth.js): one
// sheet of building stuffs painted on a canvas (brick courses, ashlar, clapboard, shingles, tiles, curtain walls, windows), and
// `Skin`, which puts walls, roofs, windows, letters together into one mesh that wears it. One material for all of them, so a
// building is one draw (two with clear glass in it), however many stuffs it has. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { isMobile } from '../quality.js';
import { storeyStuffs } from './seattleStoreys.js';

// ---- the sheet: a stuff is a strip that goes on for ever sideways; a wall is cut into as many strips as it is high ----
const W = 1024, FLAT = 32, PANE = 128; // (px: a strip's length, the head with the plain colours, a window's picture)
const css = (h, k = 1) => { const f = (s) => Math.max(0, Math.min(255, Math.round((h >> s & 255) * k))); return `rgb(${f(16)},${f(8)},${f(0)})`; };
const mix = (a, b, t) => { const f = (s) => Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t); return f(16) << 16 | f(8) << 8 | f(0); };
const seeded = (n) => { let s = n * 7919 + 17; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };

const brick = (c, m) => (P, h, r) => {
  P.r(0, 0, W, h, css(m), 0.95, 0);
  for (let y = 0, k = 0; y < h; y += 4, k++) for (let x = (k % 2) * -8; x < W; x += 16) P.r(x, y, 15, 3, css(c, 0.8 + r() * 0.36), 0.86 + r() * 0.1, 0);
};
const ashlar = (c, n = 3, long = 64) => (P, h, r) => {
  const H = h / n;
  P.r(0, 0, W, h, css(c, 0.66), 0.92, 0);
  for (let k = 0; k < n; k++) for (let x = (k % 2) * -long / 2; x < W; x += long) {
    const t = 0.94 + r() * 0.1; P.r(x + 1, k * H + 1, long - 2, H - 1.5, css(c, t), 0.8, 0); P.r(x + 1, k * H + 1, long - 2, 1.5, css(c, t * 1.07), 0.8, 0);
    for (let i = 0; i < 5; i++) P.r(x + r() * long, k * H + r() * H, 4 + r() * 14, 1, css(c, t * (0.9 + r() * 0.12)), 0.85, 0);
  }
};
const poured = (c, board = 0) => (P, h, r) => {
  P.r(0, 0, W, h, css(c), 0.86, 0);
  for (let i = 0; i < 260; i++) { const w = 20 + r() * 90; P.r(r() * W, r() * h, w, 1 + r() * 5, css(c, 0.93 + r() * 0.12), 0.86, 0); }
  for (let i = 0; i < 70; i++) P.r(r() * W, 0, 1 + r() * 3, h * (0.3 + r() * 0.7), css(c, 0.86 + r() * 0.08), 0.9, 0);
  if (board) { for (let x = 0; x < W; x += 128) { P.r(x, 0, 2, h, css(c, 0.7), 0.95, 0); for (const u of [24, 104]) P.r(x + u, h * 0.3, 3, 3, css(c, 0.6), 0.95, 0); } P.r(0, 0, W, 2, css(c, 0.72), 0.95, 0); }
};
const clap = (c, n = 6) => (P, h, r) => {
  const H = h / n;
  for (let k = 0; k < n; k++) for (let x = 0; x < W;) { const w = 120 + r() * 160, t = 0.92 + r() * 0.1; P.r(x, k * H, w, H, css(c, t), 0.8, 0); P.r(x, k * H, w, H * 0.22, css(c, t * 1.12), 0.8, 0); P.r(x, (k + 0.8) * H, w, H * 0.22, css(c, t * 0.62), 0.9, 0); if (r() < 0.6) P.r(x, k * H, 1, H, css(c, 0.6), 0.9, 0); x += w; }
};
const ribs = (c, step = 8, metal = 0.3) => (P, h) => { for (let x = 0; x < W; x += step) { P.r(x, 0, step, h, css(c), 0.5, metal); P.r(x, 0, step * 0.3, h, css(c, 1.1), 0.5, metal); P.r(x + step * 0.7, 0, step * 0.3, h, css(c, 0.66), 0.6, metal); } };
/** Two courses of metal shingles, each its own tone. */
const shingle = (cs, rough, metal) => (P, h, r) => {
  for (let k = 0; k < 2; k++) for (let x = k * -40; x < W;) {
    const w = 60 + r() * 50, c = mix(cs[Math.floor(r() * cs.length)], cs[Math.floor(r() * cs.length)], r() * 0.6), t = 0.95 + r() * 0.09;
    P.r(x, k * h / 2, w, h / 2, css(c, t), rough + r() * 0.14, metal); P.r(x, k * h / 2, w, 2, css(c, t * 1.07), rough, metal); P.r(x, (k + 1) * h / 2 - 2, w, 2, css(c, t * 0.8), 0.6, metal * 0.7); P.r(x, k * h / 2, 1.5, h / 2, css(c, t * 0.82), 0.6, metal * 0.7); x += w;
  }
};
const tiles = (c) => (P, h, r) => { const H = h / 4; for (let k = 0; k < 4; k++) for (let x = 0; x < W; x += 16) { const t = 0.8 + r() * 0.34; P.r(x, k * H, 16, H, css(c, t), 0.8, 0); P.r(x + 3, k * H, 6, H, css(c, t * 1.16), 0.75, 0); P.r(x + 13, k * H, 3, H, css(c, t * 0.55), 0.9, 0); P.r(x, (k + 1) * H - 1.5, 16, 1.5, css(c, t * 0.5), 0.9, 0); } };
const seam = (c, step = 32, metal = 0.35) => (P, h, r) => { for (let x = 0; x < W; x += step) { P.r(x, 0, step, h, css(c, 0.95 + r() * 0.08), 0.5, metal); P.r(x, 0, 2, h, css(c, 1.22), 0.45, metal); P.r(x + 2, 0, 2, h, css(c, 0.62), 0.7, metal); } };
const speck = (c, d, n = 1600, s = 3) => (P, h, r) => { P.r(0, 0, W, h, css(c), 0.95, 0); for (let i = 0; i < n; i++) P.r(r() * W, r() * h, 1 + r() * s, 1 + r() * s, css(mix(c, d, r()), 0.85 + r() * 0.3), 0.95, 0); };
const slats = (c, n, gap) => (P, h, r) => { const H = h / n; P.r(0, 0, W, h, css(gap), 0.95, 0); for (let k = 0; k < n; k++) for (let x = 0; x < W;) { const w = 90 + r() * 200, t = 0.82 + r() * 0.36; P.r(x, k * H, w - 1, H * 0.74, css(c, t), 0.8, 0); P.r(x, k * H, w - 1, H * 0.18, css(c, t * 1.12), 0.8, 0); x += w; } };
const setts = (c, d, n = 4, long = 32) => (P, h, r) => { const H = h / n; P.r(0, 0, W, h, css(d), 0.95, 0); for (let k = 0; k < n; k++) for (let x = 0; x < W; x += long) P.r(x + 1, k * H + 1, long - 2, H - 2, css(c, 0.9 + r() * 0.18), 0.86, 0); };
/** Leaves, thick: the greens of a list, dark under and light on top. */
const leaves = (cs, back, n = 2600) => (P, h, r) => { P.r(0, 0, W, h, css(back), 1, 0); for (let i = 0; i < n; i++) { const c = cs[Math.floor(r() * cs.length)], s = 2 + r() * 6, x = r() * W, y = r() * h; P.r(x, y, s, s * 0.7, css(c, 0.7 + r() * 0.55), 0.9, 0); P.r(x, y, s * 0.6, 1.4, css(c, 1.3), 0.9, 0); } };
/** Sky in a pane of glass: lighter above, a little of what is behind it below. */
const paneOf = (P, x, y, w, h, c, r, blind = 0) => {
  const n = 5; for (let i = 0; i < n; i++) P.r(x, y + h * i / n, w, h / n + 1, css(mix(mix(c, 0xb9d0dc, 0.34), mix(c, 0x141a1e, 0.45), i / (n - 1)), 0.9 + r() * 0.12), 0.16, 0.42);
  if (blind) P.r(x, y, w, h * blind, css(0xcfc8b6, 0.7 + r() * 0.3), 0.5, 0.1);
};
/** A storey of curtain wall, eight bays a strip: glass, the band over each floor, mullions. */
const curtain = (c, bar, band, k = 0.24) => (P, h, r) => {
  for (let i = 0; i < 8; i++) { const x = i * 128; for (let j = 0; j < 2; j++) paneOf(P, x + j * 64, 0, 64, h * (1 - k), mix(c, 0x9fb6c0, r() * 0.24), r, r() < 0.16 ? r() * 0.6 : 0); P.r(x, h * (1 - k), 128, h * k, css(band, 0.92 + r() * 0.14), 0.4, 0.25); }
  for (let x = 0; x < W; x += 64) { P.r(x, 0, x % 128 ? 2 : 4, h, css(bar), 0.5, 0.4); P.r(x + (x % 128 ? 2 : 4), 0, 1, h, css(bar, 0.5), 0.6, 0.3); } P.r(0, h * (1 - k), W, 2, css(bar), 0.5, 0.4); P.r(0, h - 2, W, 2, css(bar, 0.8), 0.5, 0.4);
};
/** Shop fronts: lit rooms with goods in them behind the panes. */
const shops = (P, h, r) => {
  const hues = [0xb8472f, 0x2f6f8f, 0xd9a441, 0x5b7d4a, 0xe5ddcc, 0x8b4a6b, 0xc98b4e];
  for (let i = 0; i < 8; i++) {
    const x = i * 128, warm = r() < 0.7 ? 0x6b5a42 : 0x44505a; P.r(x, 0, 128, h, css(warm, 0.75), 0.25, 0.2); P.r(x, 0, 128, h * 0.2, css(0xf3e6c4, 0.95), 0.3, 0);
    for (let k = 0; k < 14; k++) { const w = 5 + r() * 12, t = 6 + r() * h * 0.36; P.r(x + 6 + r() * 106, h * 0.86 - t, w, t, css(hues[Math.floor(r() * hues.length)], 0.6 + r() * 0.6), 0.4, 0.05); }
    for (const u of [0, 62, 124]) P.r(x + u, 0, 4, h, css(0x2b2d2e), 0.5, 0.3); P.r(x, h * 0.22, 128, 3, css(0x2b2d2e), 0.5, 0.3); P.r(x, h * 0.9, 128, h * 0.1, css(0x3a3a38), 0.7, 0);
  }
};
/** Diamonds of steel over glass, 32 a strip, two high. */
const net = (c, d, bar) => (P, h, r) => {
  P.r(0, 0, W, h, css(c), 0.16, 0.4);
  for (let k = 0; k < 5; k++) for (let i = -1; i < 32; i++) { const x = i * 32 + (k % 2 ? 32 : 16), y = k * 16, t = css(mix(c, d, r() * 0.62), 0.92 + r() * 0.14); for (let j = -15; j < 16; j++) P.r(x - 16 + Math.abs(j), y + j, 32 - 2 * Math.abs(j), 1, t, 0.16, 0.4); }
  for (let y = 0; y < h; y++) for (let i = -2; i < 33; i++) { P.r(i * 32 + (y % 32) - 1.2, y, 2.6, 1, css(bar), 0.45, 0.45); P.r(i * 32 + 32 - (y % 32) - 1.2, y, 2.6, 1, css(bar, 0.93), 0.45, 0.45); }
};
const seats = (c, d) => (P, h, r) => { const H = h / 4; for (let k = 0; k < 4; k++) { P.r(0, k * H, W, H, css(0x9c9b95), 0.9, 0); for (let x = 0; x < W; x += 8) if (x % 256 > 12) { P.r(x, k * H, 7, H * 0.66, css(c, 0.86 + r() * 0.26), 0.6, 0); P.r(x, k * H + H * 0.44, 7, H * 0.22, css(d), 0.7, 0); } } };
const bulbs = (P, h) => { P.r(0, 0, W, h, css(0x201c1a), 0.5, 0.2); P.r(0, 0, W, 3, css(0xc9a24a), 0.4, 0.5); P.r(0, h - 3, W, 3, css(0xc9a24a), 0.4, 0.5); for (let x = 4; x < W; x += 16) for (const y of [7, h - 14]) { P.r(x, y, 8, 7, css(0xffe6a0), 0.3, 0); P.r(x + 2, y + 1, 4, 4, css(0xfffdf0), 0.3, 0); } };
const goods = (sets) => (P, h, r) => { for (let x = 0; x < W;) { const w = 34 + r() * 30, s = sets[Math.floor(r() * sets.length)]; P.r(x, 0, w, h, css(0x7a5c3a, 0.8), 0.9, 0); for (let i = 0; i < 60; i++) { const q = 3 + r() * 5; P.r(x + 2 + r() * (w - 8), r() * h, q, q, css(s[Math.floor(r() * s.length)], 0.8 + r() * 0.4), 0.7, 0); } P.r(x, 0, 2, h, css(0x4a3520), 0.9, 0); x += w; } };

// ---- windows and doors, a picture each ----
const F = PANE;
const sash = (frame, c, cols, rows, blind = 0.3) => (P, r) => {
  P.r(0, 0, F, F, css(frame), 0.7, 0); const b = 8, w = (F - b * (cols + 1)) / cols, h = (F - b * (rows + 1)) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) paneOf(P, b + i * (w + b), b + j * (h + b), w, h, c, r, !j && r() < blind ? 0.3 + r() * 0.6 : 0);
  P.r(0, 0, F, 3, css(frame, 0.6), 0.8, 0);
};
const WINDOWS = {
  sash: sash(0xe4ddcc, 0x2f3d46, 1, 2, 0.6), sashDk: sash(0x2e2a28, 0x33424a, 1, 2, 0.6), pair: sash(0xd8d2c2, 0x2f3d46, 2, 2, 0.4), tall: sash(0x3a3a38, 0x35505c, 3, 4, 0), office: sash(0x8f9290, 0x34505f, 2, 1, 0.7), factory: sash(0xe6dfcb, 0x3f5763, 5, 4, 0), greenSash: sash(0x2f6b52, 0x35464a, 2, 3, 0),
  lattice: sash(0x9aa0a0, 0x3c5a66, 6, 6, 0),
  shop: (P, r) => { P.r(0, 0, F, F, css(0x2a2b2c), 0.5, 0.2); P.r(6, 6, 116, 100, css(0x6a5a44), 0.25, 0.15); P.r(6, 6, 116, 16, css(0xf6e8c2), 0.3, 0); const hues = [0xb8472f, 0x2f6f8f, 0xd9a441, 0x5b7d4a, 0xe5ddcc, 0x8b4a6b]; for (let k = 0; k < 26; k++) { const t = 10 + r() * 46; P.r(10 + r() * 100, 104 - t, 6 + r() * 10, t, css(hues[k % 6], 0.6 + r() * 0.5), 0.4, 0); } P.r(62, 6, 4, 100, css(0x2a2b2c), 0.5, 0.2); },
  door: (P, r) => { P.r(0, 0, F, F, css(0x35302b), 0.6, 0.2); for (const x of [8, 66]) { paneOf(P, x, 34, 54, 84, 0x3c4a50, r); P.r(x + (x < 20 ? 46 : 4), 70, 4, 20, css(0xc9a24a), 0.35, 0.7); } paneOf(P, 8, 6, 112, 22, 0x3c4a50, r); },
  red: (P) => { P.r(0, 0, F, F, css(0x8f1f1c), 0.6, 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (j === 1) P.r(5 + i * 31, 5 + j * 31, 25, 24, css(0x2f3d46), 0.2, 0.3); else { P.r(5 + i * 31, 5 + j * 31, 25, 25, css(0xb32a24), 0.5, 0); P.r(5 + i * 31, 28 + j * 31, 25, 2, css(0x6a1512), 0.7, 0); } } },
  wood: (P, r) => { P.r(0, 0, F, F, css(0x4a2f1e), 0.7, 0); for (const x of [6, 66]) for (const y of [8, 68]) { P.r(x, y, 56, 52, css(0x7a5030, 0.9 + r() * 0.2), 0.7, 0); P.r(x + 7, y + 7, 42, 38, css(0x5f3c23), 0.7, 0); } P.r(62, 0, 4, F, css(0x2a1a10), 0.8, 0); },
  roll: (P) => { for (let y = 0; y < F; y += 8) { P.r(0, y, F, 8, css(0xa9aaa6), 0.6, 0.3); P.r(0, y + 6, F, 2, css(0x6d6e6c), 0.8, 0.2); } },
  glassRed: (P, r) => { P.r(0, 0, F, F, css(0x221c22), 0.6, 0.2); const hues = [0x9c2f2f, 0x2f4f9c, 0xc99a3a, 0x3f7a5a, 0x6a3f8a, 0x2f7a9c]; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) P.r(3 + i * 14, 3 + j * 14, 11, 11, css(hues[Math.floor(r() * 6)], 0.6 + r() * 0.6), 0.2, 0.2); },
  poster: (P, r) => { P.r(0, 0, F, F, css(0x1c1c1e), 0.5, 0.3); for (const x of [8, 68]) { P.r(x, 8, 52, 112, css(0xf4ecd8), 0.4, 0); P.r(x + 4, 12, 44, 62, css([0x8f2f2a, 0x24506a, 0xc98b2e][Math.floor(r() * 3)]), 0.4, 0); for (let k = 0; k < 4; k++) P.r(x + 6, 82 + k * 8, 20 + r() * 20, 3, css(0x3a3430), 0.4, 0); } },
  mosaic: (P, r) => { P.r(0, 0, F, F, css(0x3a3226), 0.8, 0); const hues = [0xb23a28, 0xc98a2c, 0x6a8a3a, 0x3f6a34, 0xd8c060, 0x8f2a20, 0x2f4a2a]; for (let x = 2; x < 126; x += 4) { const e = 104 + Math.abs((x % 64) - 32) * 0.6; for (let y = 2; y < e;) { const h = 6 + r() * 16; P.r(x, y, 3, Math.min(h, e - y) - 1, css(hues[Math.floor(r() * 7)], 0.75 + r() * 0.5), 0.6, 0); y += h; } } },
  tank: (P, r) => { for (let i = 0; i < 8; i++) P.r(0, i * 16, F, 17, css(mix(0x3fa0c8, 0x0c3a5c, i / 7)), 0.3, 0); for (let i = 0; i < 9; i++) P.r(8 + r() * 100, 0, 3 + r() * 5, 50 + r() * 50, css(0x6fc4e0, 0.9), 0.3, 0); for (let i = 0; i < 34; i++) { const w = 3 + r() * 8; P.r(r() * 118, 16 + r() * 84, w, w * 0.34, css(r() < 0.3 ? 0xf0c860 : 0xb8dce8, 0.7 + r() * 0.4), 0.3, 0); } P.r(22, 40, 34, 8, css(0x1c3f58), 0.4, 0); P.r(34, 34, 8, 7, css(0x1c3f58), 0.4, 0); P.r(18, 36, 5, 14, css(0x1c3f58), 0.4, 0); for (let i = 0; i < 16; i++) { const h = 8 + r() * 22; P.r(i * 8, F - h, 7, h, css([0x2f6a5a, 0x8a4a6a, 0xa86a3a][i % 3], 0.7 + r() * 0.3), 0.6, 0); } },
  louver: (P) => { P.r(0, 0, F, F, css(0x5b6064), 0.7, 0.3); for (let y = 6; y < F; y += 10) { P.r(6, y, 116, 5, css(0x7c8286), 0.6, 0.3); P.r(6, y + 5, 116, 4, css(0x2c3032), 0.9, 0); } },
  board: (P, r) => { P.r(0, 0, F, F, css(0xf2ead6), 0.35, 0); for (let j = 0; j < 4; j++) for (let x = 8; x < 116;) { const w = 6 + r() * 5; if (r() < 0.82) P.r(x, 12 + j * 29, w, 17, css(j === 1 ? 0xa3201c : 0x1c1a1a), 0.5, 0); x += w + 3; } },
};

// name: [px high, u high, u long, painter, how many bays long (a wall holds whole ones), whole storeys only]
const STUFF = {
  brick: [64, 0.5, 4, brick(0x8c4633, 0xa08d7e)], buff: [64, 0.5, 4, brick(0xbd9d72, 0xb0a288)], brown: [64, 0.5, 4, brick(0x643f30, 0x7a6a5c)], cream: [64, 0.5, 4, brick(0xd8cbab, 0xb8ab90)],
  sand: [64, 0.6, 4, ashlar(0xc6ae88)], terra: [64, 0.6, 4, ashlar(0xe2dccb, 3, 48)], lime: [64, 0.6, 4, ashlar(0xd0c6b0)], gran: [64, 0.6, 4, ashlar(0x96928b)], conc: [64, 0.8, 5, poured(0xb1aea5, 1)],
  white: [32, 0.6, 5, poured(0xe9e8e2)], pale: [32, 0.6, 5, poured(0xd6cfbd)], mint: [32, 0.6, 5, poured(0xb9cbb4)],
  clapW: [32, 0.36, 4, clap(0xe6e3d8)], clapG: [32, 0.36, 4, clap(0x4b5b55)], clapB: [32, 0.36, 4, clap(0x5d7f94)], clapN: [32, 0.36, 4, clap(0x8d9294)], clapR: [32, 0.36, 4, clap(0x8e3a2e)], clapC: [32, 0.36, 4, clap(0xd9c89c)], clapD: [32, 0.36, 4, clap(0x3c4148)], clapT: [32, 0.36, 4, clap(0x6f9f9a)], clapA: [32, 0.36, 4, clap(0xbdb499)], clapS: [32, 0.36, 4, clap(0x74838d)],
  rib: [32, 1, 4, ribs(0xe9e8e4, 16, 0.05)], ribG: [32, 1, 4, ribs(0xa9afb1, 8, 0.4)], ribD: [32, 1, 4, ribs(0x3b4045, 8, 0.35)], boxR: [32, 0.7, 3.4, ribs(0xa8382c, 16, 0.05)], boxO: [32, 0.7, 3.4, ribs(0xc96a2e, 16, 0.05)], boxB: [32, 0.7, 3.4, ribs(0x2c5c94, 16, 0.05)], boxG: [32, 0.7, 3.4, ribs(0x2f7258, 16, 0.05)],
  shSilver: [64, 0.44, 4, shingle([0xbcc2c7, 0xcbd0d4, 0xaab2b9], 0.28, 0.7)], shPurple: [64, 0.44, 4, shingle([0x5c1f5e, 0x7c2450, 0x4a2464, 0x8a2f42], 0.26, 0.6)], shGold: [64, 0.44, 4, shingle([0xb58a48, 0xc79c5c, 0x9f743a, 0xbd9150], 0.28, 0.68)], shBlue: [64, 0.44, 4, shingle([0x6a9ccc, 0x7aaad6, 0x5e8ec0], 0.34, 0.35)], shRed: [64, 0.44, 4, shingle([0xb01c26, 0xbf242c, 0xa01822], 0.28, 0.3)],
  tile: [32, 0.5, 4, tiles(0xa8553a)], tileO: [32, 0.36, 2.4, tiles(0xc4703a)], tileB: [32, 0.36, 2.4, tiles(0x2f558f)], ribT: [32, 0.5, 4, ribs(0x2c7f86)], net: [64, 0.84, 8, net(0x566a72, 0xb2c0c4, 0xe4e7e7)], tan: [32, 0.6, 5, poured(0xcbbb9f)], pearl: [64, 0.7, 5, ashlar(0xb4a896)], taupe: [64, 0.5, 4, brick(0x8a7763, 0x9d8f7d)], rose: [64, 0.6, 4, ashlar(0xb99b86)], olive: [32, 0.5, 4, setts(0x63643f, 0x474a30, 4, 16)], verd: [32, 1, 4, seam(0x6f9a86)], slate: [32, 0.5, 4, setts(0x50555a, 0x34383c, 4, 16)], shake: [32, 0.5, 4, setts(0x66544a, 0x43362f, 4, 16)], seam: [32, 1, 4, seam(0x5b6166)], seamP: [32, 1, 4, seam(0xf3f1ea, 32, 0)], seamW: [32, 1, 4, seam(0xcfd2d0, 32, 0.15)], gravel: [32, 1, 6, speck(0x8a8880, 0x6c6a64)], jade: [32, 0.5, 4, tiles(0x2f7a66)],
  cedar: [32, 0.5, 4, slats(0xb98a5c, 8, 0x3a2b20)], deck: [32, 0.6, 5, slats(0x8d7a64, 5, 0x4a4036)],
  pave: [64, 1.6, 6, setts(0xb9b4a8, 0x8a867c, 4, 42)], sedum: [32, 1, 5, leaves([0x6d8a45, 0x8aa050, 0x5a7a3e, 0xa08a4e], 0x55663a)], leaf: [32, 0.7, 3.5, leaves([0x3f6b34, 0x5c8a42, 0x2f5a2e, 0x79a052], 0x24401f)], bush: [96, 0.75, 8, leaves([0x46662f, 0x5a7a3c, 0x36552a, 0x6f8a46], 0x24381c, 7000)], bushL: [96, 0.75, 8, leaves([0x6f8248, 0x87954f, 0x5c7040, 0x98a05c], 0x39452a, 7000)],
  jungle: [32, 0.8, 4, leaves([0x2f6b34, 0x4f9a48, 0x1f4a2a, 0x86b85a, 0xa8506a], 0x142a18)],
  cw: [64, 0.8, 4, curtain(0x3d6b86, 0xc3cacd, 0x5b7484), 8, 1], cwG: [64, 0.8, 4, curtain(0x5b8f8c, 0xd7dcda, 0x8fb0aa, 0.16), 8, 1], cwD: [64, 0.8, 4, curtain(0x26323a, 0x4b5257, 0x30383e), 8, 1], cwC: [64, 0.8, 4, curtain(0x7fa0ad, 0xe6e9e8, 0xb8c6c8, 0.1), 8, 1],
  shops: [64, 0.7, 4, shops, 8, 1],
  seatG: [32, 0.6, 5, seats(0x1f5a48, 0x163f34)], seatB: [32, 0.6, 5, seats(0x23405f, 0x182c44)], seatN: [32, 0.6, 5, seats(0x5d6468, 0x40464a)],
  bulb: [32, 0.24, 6, bulbs, 0, 1],
  fruit: [32, 0.3, 4, goods([[0xc8352a, 0xe25a3a], [0xe08a24, 0xf0a840], [0x5f9a3a, 0x86b850], [0x6a2f5a, 0x8a4470], [0xe8cf4a, 0xf4e07a]]), 0, 1], fish: [32, 0.3, 4, goods([[0xd8dde0, 0xf4f6f7, 0xb0bcc4], [0xe8866a, 0xf0a088, 0xc8604a], [0xe8eef0, 0xa8b4bc]]), 0, 1], flower: [32, 0.4, 4, goods([[0xd83a6a, 0xf07aa0], [0xf0c030, 0xf8e070], [0x8a4ac0, 0xb080e0], [0xf4f0e8, 0xf0b0c0], [0xe85a28, 0xf89050]]), 0, 1],
};
if (!isMobile) Object.assign(STUFF, storeyStuffs({ css, mix, paneOf, poured, clap, W })); // (whole storeys for the side streets' houses, which phones have not)
const WNAMES = Object.keys(WINDOWS), WROWS = Math.ceil(WNAMES.length / 8);
let _H = FLAT, _skin = null, _clear = null, _map = null, _orm = null;
const ROW = {}, CELL = {};
for (const [k, [px, v, u, , bays = 0, whole = 0]] of Object.entries(STUFF)) { ROW[k] = { y: _H, px, v, u, bay: bays ? u / bays : 0, whole }; _H += px; }
WNAMES.forEach((k, i) => { CELL[k] = { x: (i % 8) * F, y: _H + Math.floor(i / 8) * F }; });
_H += WROWS * F;
const HGT = Math.ceil(_H / 256) * 256;
for (const r of Object.values(ROW)) { r.v1 = 1 - (r.y + 0.8) / HGT; r.v0 = 1 - (r.y + r.px - 0.8) / HGT; }
for (const c of Object.values(CELL)) { c.u0 = (c.x + 1) / W; c.u1 = (c.x + F - 1) / W; c.v1 = 1 - (c.y + 1) / HGT; c.v0 = 1 - (c.y + F - 1) / HGT; }

/** The one material. */
export function skin() {
  if (_skin) return _skin;
  const k = isMobile ? 0.5 : 1, make = (q) => { const c = document.createElement('canvas'); c.width = W * q; c.height = HGT * q; const g = c.getContext('2d'); g.scale(q, q); return g; }, gm = make(k), go = make(k / 2);
  const P = { at: [0, 0], w: W, h: 0, r(x, y, w, h, c, rough, metal) { const X = x + this.at[0], Y = y + this.at[1], a = Math.max(X, this.at[0]), b = Math.min(X + w, this.at[0] + this.w), t = Math.max(Y, this.at[1]), e = Math.min(Y + h, this.at[1] + this.h); if (b <= a || e <= t) return; gm.fillStyle = c; gm.fillRect(a, t, b - a, e - t); go.fillStyle = `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`; go.fillRect(a, t, b - a, e - t); } };
  let n = 1;
  for (const [name, s] of Object.entries(STUFF)) { P.at = [0, ROW[name].y]; P.w = W; P.h = s[0]; s[3](P, s[0], seeded(n++)); }
  P.w = P.h = F; for (const name of WNAMES) { P.at = [CELL[name].x, CELL[name].y]; WINDOWS[name](P, seeded(n++)); }
  const tex = (g, srgb) => { const t = new THREE.CanvasTexture(g.canvas); t.wrapS = THREE.RepeatWrapping; t.anisotropy = isMobile ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; return t; };
  _map = { g: gm, t: tex(gm, true) }; _orm = { g: go, t: tex(go, false) };
  _skin = new THREE.MeshStandardMaterial({ name: 'seattle skin', color: 0xffffff, roughness: 1, metalness: 1, map: _map.t, roughnessMap: _orm.t, metalnessMap: _orm.t }); _skin.userData.shared = true;
  for (const [i, c, kind] of _asked) _dab(i, c, kind);
  return _skin;
}
/** Glass one sees through (the Spheres, the Glasshouse, canopies). */
export function clearGlass() {
  if (_clear) return _clear;
  _clear = new THREE.MeshStandardMaterial({ name: 'seattle clear glass', color: 0xc4dde2, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.26, depthWrite: false }); _clear.userData.shared = true;
  return _clear;
}

// ---- plain colours: a dot each at the sheet's head. METAL + 0xc0c4c8, SHINY + 0xb3232e ----
export const METAL = 0x1000000, SHINY = 0x2000000, GLOW = 0x3000000;
const _asked = [], _flat = new Map();
function _dab(i, c, kind) {
  const x = (i % 256) * 4, y = Math.floor(i / 256) * 4;
  _map.g.fillStyle = css(c); _map.g.fillRect(x, y, 4, 4); _orm.g.fillStyle = ['rgb(0,212,5)', 'rgb(0,92,190)', 'rgb(0,66,20)', 'rgb(0,150,0)'][kind]; _orm.g.fillRect(x, y, 4, 4); _map.t.needsUpdate = _orm.t.needsUpdate = true;
}
function flat(c) {
  let p = _flat.get(c);
  if (!p) { const i = _flat.size; _flat.set(c, p = [((i % 256) * 4 + 2) / W, 1 - (Math.floor(i / 256) * 4 + 2) / HGT]); const e = [i, c & 0xffffff, c >> 24]; _asked.push(e); if (_skin) _dab(...e); }
  return p;
}

// ---- letters: strokes on a field 4 wide and 6 high ----
const FONT = { A: '0,0 2,6 4,0|.8,2.2 3.2,2.2', B: '0,0 0,6 3,6 3.8,5.2 3.8,4 3,3.2 0,3.2|3,3.2 4,2.4 4,.8 3.2,0 0,0', C: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1', D: '0,0 0,6 2.6,6 4,4.6 4,1.4 2.6,0 0,0', E: '4,6 0,6 0,0 4,0|0,3.1 3.2,3.1', F: '4,6 0,6 0,0|0,3.1 3.2,3.1', G: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.8 2.4,2.8', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '2,0 2,6', J: '4,6 4,1 3,0 1,0 0,1', K: '0,0 0,6|4,6 0,2.6|1.4,3.8 4,0', L: '0,6 0,0 3.8,0', M: '0,0 0,6 2,2.4 4,6 4,0', N: '0,0 0,6 4,0 4,6', O: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', P: '0,0 0,6 3,6 4,5.2 4,3.6 3,2.8 0,2.8', Q: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|2.4,1.6 4.2,-.4', R: '0,0 0,6 3,6 4,5.2 4,3.7 3,2.9 0,2.9|2,2.9 4,0', S: '4,5 3,6 1,6 0,5.1 0,4 1,3.2 3,2.9 4,2 4,.9 3,0 1,0 0,1', T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', V: '0,6 2,0 4,6', W: '0,6 1,0 2,3.8 3,0 4,6', X: '0,0 4,6|0,6 4,0', Y: '0,6 2,3 4,6|2,3 2,0', Z: '0,6 4,6 0,0 4,0', "'": '2,6 1.8,4.6', '&': '4,0 .8,4.4 .8,5.4 1.6,6 2.6,5.6 2.6,4.6 0,2 0,.8 1,0 2.4,0 4,2', '.': '1.9,0 2.1,.2', '-': '.8,3 3.2,3', 0: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', 1: '1,5 2,6 2,0', 2: '0,5 1,6 3,6 4,5 4,4 0,0 4,0', 3: '0,6 4,6 2,3.6 3.4,3.2 4,2.2 4,1 3,0 1,0 0,1', 4: '3,0 3,6 0,2 4,2', 5: '4,6 0,6 0,3.4 3,3.6 4,2.6 4,1 3,0 0,0', 6: '3.6,6 1,4.4 0,2.6 0,1 1,0 3,0 4,1 4,2.4 3,3.4 .4,3.2', 7: '0,6 4,6 1.4,0', 8: '1,3.2 0,4.2 0,5.2 1,6 3,6 4,5.2 4,4.2 3,3.2 1,3.2 0,2.2 0,.9 1,0 3,0 4,.9 4,2.2 3,3.2', 9: '4,3 3,2.6 1,2.6 0,3.6 0,5 1,6 3,6 4,5 4,2.6 2.6,0' };
const _strokes = {};
for (const k in FONT) _strokes[k] = FONT[k].split('|').map((l) => l.split(' ').map((p) => p.split(',').map(Number)));

/** The area of a ring, positive when it goes round with x to z (a +x edge has its outside at -z). */
export const turnOf = (R) => { let A = 0; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };
/** A ring pushed out by k (in: negative). */
export function grow(R, k) {
  const s = turnOf(R) > 0 ? 1 : -1, n = R.length;
  return R.map((p, i) => {
    const a = R[(i + n - 1) % n], b = R[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1 = [(p[1] - a[1]) / l1 * s, -(p[0] - a[0]) / l1 * s], n2 = [(b[1] - p[1]) / l2 * s, -(b[0] - p[0]) / l2 * s], d = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k / d, p[1] + (n1[1] + n2[1]) * k / d];
  });
}
/** A rectangle's ring about x, z. */
export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
export const ringOf = (r, n, x = 0, z = 0, t = 0, k = 1) => Array.from({ length: n }, (_, i) => [x + Math.cos(t + i / n * 6.28318) * r, z + Math.sin(t + i / n * 6.28318) * r * k]);

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _m4 = new THREE.Matrix4();
const _bag = () => ({ pos: [], nor: [], uv: [], idx: [] });
/** Everything a building is made of, in one mesh (and one more of clear glass, `clear`). A colour is a number, a stuff its name. */
export class Skin {
  constructor(lite = false) { this.lite = this.opaque = lite; this.a = _bag(); this.c = null; this.t = [1, 0, 0, 0, 0]; this.box0 = [Infinity, 0, Infinity, -Infinity, 0, -Infinity]; }
  /** What fn builds stands at x, y, z, turned by ry. */
  at(x, y, z, ry, fn) {
    const o = this.t, c = Math.cos(ry), s = Math.sin(ry);
    this.t = [o[0] * c - o[1] * s, o[0] * s + o[1] * c, o[2] + x * o[0] + z * o[1], o[3] + y, o[4] - x * o[1] + z * o[0]];
    fn(this); this.t = o; return this;
  }
  /** What fn builds is clear glass (left out on phones). */
  clear(fn) { if (this.opaque) return this; const o = this.a; this.a = this.c ||= _bag(); fn(this); this.a = o; return this; }
  _p(x, y, z, nx, ny, nz, u, v) { const [c, s, X, Y, Z] = this.t, a = this.a; a.pos.push(X + x * c + z * s, Y + y, Z - x * s + z * c); a.nor.push(nx * c + nz * s, ny, -nx * s + nz * c); a.uv.push(u, v); return a.pos.length / 3 - 1; }
  _q(p, n, uv) { const i = this._p(...p[0], ...n, ...uv[0]); for (let k = 1; k < p.length; k++) this._p(...p[k], ...n, ...uv[k]); this.a.idx.push(i, i + 1, i + 2); if (p.length > 3) this.a.idx.push(i, i + 2, i + 3); }
  /** Four corners, anticlockwise from outside: foot left, foot right, head right, head left. u0: where along the stuff it begins. */
  quad(c, p0, p1, p2, p3, u0 = 0) {
    const e = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], f = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]], g = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n);
    if (l < 1e-7) { n = [g[1] * f[2] - g[2] * f[1], g[2] * f[0] - g[0] * f[2], g[0] * f[1] - g[1] * f[0]]; l = Math.hypot(...n) || 1; }
    n = n.map((q) => q / l);
    if (typeof c === 'number') { const t = flat(c); this._q([p0, p1, p2, p3], n, [t, t, t, t]); return this; }
    const r = ROW[c], wide = Math.max(Math.hypot(...e), Math.hypot(p2[0] - p3[0], p2[1] - p3[1], p2[2] - p3[2])), high = Math.max(Math.hypot(...f), Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]));
    let len = wide / r.u, m = high / r.v; if (r.bay) len = Math.max(1, Math.round(wide / r.bay)) * r.bay / r.u; if (r.whole) m = Math.max(1, Math.round(m));
    const a = u0 / r.u, k = Math.max(1, Math.ceil(m - 0.03)), mid = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], k0 = Math.hypot(p2[0] - p3[0], p2[1] - p3[1], p2[2] - p3[2]) / wide, sk = ((p3[0] - p0[0]) * e[0] + (p3[1] - p0[1]) * e[1] + (p3[2] - p0[2]) * e[2]) / (wide * wide || 1), b0 = Math.hypot(...e) / wide;
    for (let i = 0; i < k; i++) {
      const t0 = i / m, t1 = i === k - 1 ? 1 : (i + 1) / m, v1 = r.v0 + (r.v1 - r.v0) * Math.min(1, m - i), at = (t) => [a + sk * t * len, a + (sk * t + b0 + (k0 - b0) * t) * len], [a0, b1] = at(t0), [a2, b2] = at(t1);
      this._q([mid(p0, p3, t0), mid(p1, p2, t0), mid(p1, p2, t1), mid(p0, p3, t1)], n, [[a0, r.v0], [b1, r.v0], [b2, v1], [a2, v1]]);
    }
    return this;
  }
  tri(c, p0, p1, p2) { return this.quad(c, p0, p1, p2, p2); }
  /** Seen from both sides. */
  both(c, p0, p1, p2, p3) { return this.quad(c, p0, p1, p2, p3).quad(c, p1, p0, p3, p2); }
  /** A wall w wide, h high, its foot's middle at x, y, z, facing +z before the turn. */
  wall(c, w, h, x, y, z, ry = 0, u0 = 0) { const s = Math.cos(ry) * w / 2, t = Math.sin(ry) * w / 2; return this.quad(c, [x - s, y, z + t], [x + s, y, z - t], [x + s, y + h, z - t], [x - s, y + h, z + t], u0); }
  /** A box standing on y. top: another stuff for its top. */
  box(c, w, h, d, x = 0, y = 0, z = 0, ry = 0, top = typeof c === 'string' ? undefined : c) {
    const f = () => {
      const a = w / 2, b = d / 2;
      this.wall(c, w, h, 0, 0, b).wall(c, w, h, 0, 0, -b, Math.PI).wall(c, d, h, a, 0, 0, Math.PI / 2).wall(c, d, h, -a, 0, 0, -Math.PI / 2);
      const k = top ?? c; this.quad(k, [-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); if (y + this.t[3] > 0.25) this.quad(typeof c === 'string' ? c : k, [-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]);
    };
    if (x || y || z || ry) return this.at(x, y, z, ry, f); f(); return this;
  }
  /** Walls round a plan, from y up by h, and a roof on them (cap: a stuff; null: none). skip: edges left open. */
  prism(c, R, y, h, cap = c, skip = null) {
    const s = turnOf(R) > 0, n = R.length; let u = 0;
    for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 1e-4 && !(skip && skip(i, p, q))) { const [a, b] = s ? [q, p] : [p, q]; this.quad(c, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], u % 4); } u += l; }
    return cap === null ? this : this.cap(cap, R, y + h);
  }
  /** A flat roof (or, down: a soffit) over a plan with holes. */
  cap(c, R, y, holes = [], down = false) {
    const V = (r) => r.map((p) => new THREE.Vector2(p[0], p[1])), all = [R, ...holes].flat(), F3 = THREE.ShapeUtils.triangulateShape(V(R), holes.map(V)), r = typeof c === 'string' ? ROW[c] : null, n = [0, down ? -1 : 1, 0];
    for (const f of F3) {
      let t = f.map((i) => all[i]); const A = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]); if ((A > 0) !== down) t = [t[0], t[2], t[1]];
      if (!r) { const k = flat(c); this._q(t.map((p) => [p[0], y, p[1]]), n, [k, k, k]); continue; }
      const lo = Math.floor(Math.min(...t.map((p) => p[1])) / r.v), hi = Math.ceil(Math.max(...t.map((p) => p[1])) / r.v);
      for (let i = lo; i < hi; i++) {
        const z0 = i * r.v, z1 = z0 + r.v, cut = (P, at, s) => { const o = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length], a = (p[1] - at) * s, b = (q[1] - at) * s; if (a >= 0) o.push(p); if (a * b < 0) o.push([p[0] + (q[0] - p[0]) * a / (a - b), at]); }); return o; };
        const P = cut(cut(t, z0, 1), z1, -1); if (P.length < 3) continue;
        const uv = P.map((p) => [p[0] / r.u, r.v1 + (r.v0 - r.v1) * (p[1] - z0) / r.v]), b = this._p(P[0][0], y, P[0][1], ...n, ...uv[0]); for (let j = 1; j < P.length; j++) this._p(P[j][0], y, P[j][1], ...n, ...uv[j]); for (let j = 2; j < P.length; j++) this.a.idx.push(b, b + j - 1, b + j);
      }
    }
    return this;
  }
  /** A slab: a plan h thick with a rim. */
  slab(c, R, y, h, rim = c) { return this.prism(rim, R, y, h, c).cap(typeof rim === 'number' ? rim : c, R, y, [], true); }
  /** A band round a plan, k out of the wall. */
  band(c, R, y, h, k = 0.06) { const O = grow(R, k); this.prism(c, O, y, h, null); const n = R.length, s = turnOf(R) > 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b, e, f] = s ? [O[j], O[i], R[i], R[j]] : [O[i], O[j], R[j], R[i]]; this.quad(c, [a[0], y + h, a[1]], [b[0], y + h, b[1]], [e[0], y + h, e[1]], [f[0], y + h, f[1]]); this.quad(c, [f[0], y, f[1]], [e[0], y, e[1]], [b[0], y, b[1]], [a[0], y, a[1]]); } return this; }
  /** A surface f(s, t) -> [x, y, z], s round and t up, both 0..1, wearing c: long u and high u of it. Its outside is where s to the right and t up make it. */
  surf(c, f, ns, nt, long = 4, high = 1, flip = false) {
    const r = typeof c === 'string' ? ROW[c] : null, m = r ? Math.max(1, Math.round(high / r.v)) : 1, k = Math.max(1, Math.round(nt / m)), N = r ? m * k : nt, U = r ? Math.max(1, Math.round(long / r.u * 2)) / 2 : 0, e = 1e-3, fl = r ? null : flat(c);
    const nrm = (s, t) => { const a = f(Math.max(0, s - e), t), b = f(Math.min(1, s + e), t), g = f(s, Math.max(0, t - e)), h = f(s, Math.min(1, t + e)); _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _n.set(h[0] - g[0], h[1] - g[1], h[2] - g[2]); _v.cross(_n); if (_v.lengthSq() < 1e-16) _v.set(0, 1, 0); else _v.normalize(); if (flip) _v.negate(); return [_v.x, _v.y, _v.z]; };
    const pts = [], ns2 = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= ns; i++) { pts.push(f(i / ns, j / N)); ns2.push(nrm(i / ns, j / N)); }
    const at = (i, j) => j * (ns + 1) + i;
    for (let j = 0; j < N; j++) {
      const q = j % k, v0 = r ? r.v0 + (r.v1 - r.v0) * q / k : 0, v1 = r ? r.v0 + (r.v1 - r.v0) * (q + 1) / k : 0, b = this.a.pos.length / 3;
      for (const [J, v] of [[j, v0], [j + 1, v1]]) for (let i = 0; i <= ns; i++) this._p(...pts[at(i, J)], ...ns2[at(i, J)], ...(r ? [i / ns * U, v] : fl));
      for (let i = 0; i < ns; i++) { const p = b + i, o = p + ns + 1; if (flip) this.a.idx.push(p, o + 1, p + 1, p, o, o + 1); else this.a.idx.push(p, p + 1, o + 1, p, o + 1, o); }
    }
    return this;
  }
  /** A turned shape: its outline [[r, y], ..] from the foot up. */
  lathe(c, P, n, x = 0, y = 0, z = 0, a0 = 0, a1 = 6.28318) {
    for (let i = 0; i + 1 < P.length; i++) { const [r0, y0] = P[i], [r1, y1] = P[i + 1], h = Math.hypot(r1 - r0, y1 - y0); if (h < 1e-5) continue; this.surf(Array.isArray(c) ? c[i] : c, (s, t) => { const a = a0 + (a1 - a0) * s, r = Math.max(1e-4, r0 + (r1 - r0) * t); return [x + Math.sin(a) * r, y + y0 + (y1 - y0) * t, z + Math.cos(a) * r]; }, n, 1, Math.max(r0, r1) * (a1 - a0), h); }
    return this;
  }
  cyl(c, rt, rb, h, n, x = 0, y = 0, z = 0, open = false) { this.lathe(c, [[rb, 0], [rt, h]], n, x, y, z); if (!open && rt > 0.01) this.cap(typeof c === 'number' ? c : c, ringOf(rt, n, x, z), y + h); return this; }
  dome(c, r, h, x, y, z, n = 16, m = 5) { return this.surf(c, (s, t) => { const a = s * 6.28318, b = t * 1.5708; return [x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(b) * h, z + Math.cos(a) * Math.cos(b) * r]; }, n, m, 6.28 * r, 1.4 * Math.max(r, h)); }
  ball(c, r, x, y, z, n = 8, sx = 1, sy = 1, sz = 1) { return this.surf(c, (s, t) => { const a = s * 6.28318, b = (t - 0.5) * 3.14159; return [x + Math.sin(a) * Math.cos(b) * r * sx, y + Math.sin(b) * r * sy, z + Math.cos(a) * Math.cos(b) * r * sz]; }, n, Math.max(3, n >> 1), 6.28 * r, 3.14 * r); }
  /** A round limb from a to b. */
  limb(c, a, b, r0, r1 = r0, n = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d.forEach((q, i) => { d[i] = q / l; });
    const u = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], el = Math.hypot(...e); e.forEach((q, i) => { e[i] = q / el; }); const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], k = flat(typeof c === 'number' ? c : 0x888888), i0 = this.a.pos.length / 3;
    for (let i = 0; i <= n; i++) { const t = i / n * 6.28318, C = Math.cos(t), S = Math.sin(t), N = [e[0] * C + f[0] * S, e[1] * C + f[1] * S, e[2] * C + f[2] * S]; this._p(a[0] + N[0] * r0, a[1] + N[1] * r0, a[2] + N[2] * r0, ...N, ...k); this._p(b[0] + N[0] * r1, b[1] + N[1] * r1, b[2] + N[2] * r1, ...N, ...k); }
    for (let i = 0; i < n; i++) { const q = i0 + i * 2; this.a.idx.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    return this;
  }
  /** A chain of limbs. */
  pipe(c, P, r, n = 4) { for (let i = 0; i + 1 < P.length; i++) this.limb(c, P[i], P[i + 1], r, r, n); return this; }
  /** A square bar from a to b, w wide (level) and h high. */
  bar(c, a, b, w, h = w) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), sx = -dz / l * w / 2, sz = dx / l * w / 2, y = h / 2;
    if (l < 1e-3) return this.box(c, w, Math.abs(b[1] - a[1]), h, a[0], Math.min(a[1], b[1]), a[2]);
    const A = [a[0] + sx, a[1] - y, a[2] + sz], B = [b[0] + sx, b[1] - y, b[2] + sz], C = [b[0] + sx, b[1] + y, b[2] + sz], D = [a[0] + sx, a[1] + y, a[2] + sz], E = [a[0] - sx, a[1] - y, a[2] - sz], F = [b[0] - sx, b[1] - y, b[2] - sz], G = [b[0] - sx, b[1] + y, b[2] - sz], H = [a[0] - sx, a[1] + y, a[2] - sz];
    return this.quad(c, A, B, C, D).quad(c, F, E, H, G).quad(c, D, C, G, H).quad(c, E, F, B, A).quad(c, E, A, D, H).quad(c, B, F, G, C);
  }
  /** Any three.js geometry. */
  geo(c, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    _m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)); _nm.getNormalMatrix(_m4);
    const p = g.attributes.position, n = g.attributes.normal, k = flat(typeof c === 'number' ? c : 0x888888), b = this.a.pos.length / 3;
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(_m4); _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize(); this._p(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, k[0], k[1]); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.a.idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.a.idx.push(b + i);
    g.dispose(); return this;
  }
  /** A window's picture, w by h, its foot's middle at x, y, z, facing +z before the turn. */
  pane(k, w, h, x, y, z, ry = 0) {
    const c = CELL[k], s = Math.cos(ry) * w / 2, t = Math.sin(ry) * w / 2;
    this._q([[x - s, y, z + t], [x + s, y, z - t], [x + s, y + h, z - t], [x - s, y + h, z + t]], [Math.sin(ry), 0, Math.cos(ry)], [[c.u0, c.v0], [c.u1, c.v0], [c.u1, c.v1], [c.u0, c.v1]]); return this;
  }
  /** ...with a round head (flatter: rise, of its width), h high in all. c: a window's picture or a colour. */
  arch(k, w, h, x, y, z, ry = 0, n = 8, rise = 0.5) {
    const c = CELL[k], cs = Math.cos(ry), sn = Math.sin(ry), N = [sn, 0, cs], sp = h - w * rise, P = [[-w / 2, 0], [w / 2, 0]], f = c ? null : flat(k);
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; P.push([Math.cos(a) * w / 2, sp + Math.sin(a) * w * rise]); }
    const at = ([u, v]) => this._p(x + u * cs, y + v, z - u * sn, ...N, ...(c ? [c.u0 + (c.u1 - c.u0) * (u / w + 0.5), c.v0 + (c.v1 - c.v0) * v / h] : f)), o = at([0, sp * 0.5]), I = P.map(at); for (let i = 0; i < I.length; i++) this.a.idx.push(o, I[i], I[(i + 1) % I.length]);
    return this;
  }
  /** A round spot on a wall that faces +z before the turn. */
  disc(c, r, x, y, z, ry = 0, n = 16) { return this.at(x, y, z, ry, () => { const t = flat(c); for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318; this._q([[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]], [0, 0, 1], [t, t, t]); } }); }
  /** The moulding round such a head: t broad, o out of the wall; legs: down to its foot. */
  hood(c, w, h, x, y, z, ry = 0, t = 0.06, o = 0.05, n = 8, rise = 0.5, legs = true) {
    return this.at(x, y, z, ry, () => {
      const sp = h - w * rise, q = (r, a) => [Math.cos(a) * r, sp + Math.sin(a) * r * rise * 2], r0 = w / 2, r1 = w / 2 + t;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI, [p, s, u, v] = [q(r0, a), q(r1, a), q(r1, b), q(r0, b)]; this.quad(c, [p[0], p[1], o], [s[0], s[1], o], [u[0], u[1], o], [v[0], v[1], o]).quad(c, [s[0], s[1], 0], [u[0], u[1], 0], [u[0], u[1], o], [s[0], s[1], o]).quad(c, [v[0], v[1], 0], [p[0], p[1], 0], [p[0], p[1], o], [v[0], v[1], o]); }
      if (legs) for (const s of [-1, 1]) this.box(c, t, sp, o, s * (w / 2 + t / 2), 0, o / 2);
    });
  }
  /** Plain letters, h high, along a wall that faces +z before the turn: their middle at x, foot at y, z. align -1: x is where they begin. down: under each other. */
  text(str, h, x, y, z, ry, c, o = {}) {
    const w = h * (o.wide || 0.58), gap = h * (o.gap ?? 0.26), t = h * (o.bold || 0.085), dp = o.deep ?? 0.05, S = [...str.toUpperCase()], adv = (ch) => (ch === ' ' ? w * 0.7 : 'I1\'.'.includes(ch) ? w * 0.42 : 'MW'.includes(ch) ? w * 1.22 : w) + gap, L = S.reduce((s, ch) => s + adv(ch), -gap);
    return this.at(x, y, z, ry, () => {
      let u = o.down ? 0 : o.align === -1 ? 0 : o.align === 1 ? -L : -L / 2, v = 0;
      for (const ch of S) {
        const a = adv(ch) - gap, X0 = o.down ? -a / 2 : u, k = _strokes[ch], narrow = 'I1\'.'.includes(ch);
        if (k) for (const line of k) for (let i = 0; i + 1 < line.length; i++) {
          const px = (q) => X0 + (narrow ? a / 2 + (q[0] - 2) / 4 * w : q[0] / 4 * a), p = [px(line[i]), v + line[i][1] / 6 * h], q = [px(line[i + 1]), v + line[i + 1][1] / 6 * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ex = (q[0] - p[0]) / l * t, ey = (q[1] - p[1]) / l * t;
          const A = [p[0] - ex + ey, p[1] - ey - ex], B = [q[0] + ex + ey, q[1] + ey - ex], C = [q[0] + ex - ey, q[1] + ey + ex], D = [p[0] - ex - ey, p[1] - ey + ex];
          this.quad(c, [...A, dp], [...B, dp], [...C, dp], [...D, dp]); if (o.back) this.quad(c, [...B, 0], [...A, 0], [...D, 0], [...C, 0]);
          if (dp > 0.02 && !o.thin) this.quad(c, [...A, 0], [...B, 0], [...B, dp], [...A, dp]).quad(c, [...C, 0], [...D, 0], [...D, dp], [...C, dp]).quad(c, [...B, 0], [...C, 0], [...C, dp], [...B, dp]).quad(c, [...D, 0], [...A, 0], [...A, dp], [...D, dp]);
        }
        if (o.down) v -= h * 1.24; else u += adv(ch);
      }
    });
  }
  /** A gabled roof on y: w across, d along z, h high; over: its eaves. wallc: the stuff of its gable ends. */
  gable(c, w, d, h, x, y, z, ry = 0, over = 0.1, wallc = null, t = 0.06) {
    return this.at(x, y, z, ry, () => {
      const a = w / 2, b = d / 2, k = h / a, A = a + over, B = b + over, y0 = -over * k;
      for (const s of [-1, 1]) { const f = [[s * A, y0, s * B], [s * A, y0, -s * B], [0, h, -s * B], [0, h, s * B]]; this.quad(c, ...f); if (t) { this.quad(typeof c === 'number' ? c : 0x55534e, [f[1][0], y0 - t, f[1][2]], [f[0][0], y0 - t, f[0][2]], [0, h - t, f[3][2]], [0, h - t, f[2][2]]); this.quad(0x6d6a63, [s * A, y0 - t, s * B], [s * A, y0 - t, -s * B], [s * A, y0, -s * B], [s * A, y0, s * B]); for (const e of [-1, 1]) this.both(0x6d6a63, [s * A, y0 - t, e * B], [0, h - t, e * B], [0, h, e * B], [s * A, y0, e * B]); } }
      if (wallc !== null) for (const s of [-1, 1]) this.quad(wallc, [-s * a, 0, s * b], [s * a, 0, s * b], [0, h, s * b], [0, h, s * b]);
    });
  }
  /** A hipped roof: w by d, h high, its ridge along the longer way. */
  hip(c, w, d, h, x, y, z, ry = 0, over = 0.1, top = 0) {
    return this.at(x, y, z, ry, () => {
      const a = w / 2 + over, b = d / 2 + over, m = Math.min(a, b) * (1 - top), p = [a - m, b - m], C = [[-a, b], [a, b], [a, -b], [-a, -b]], T = [[-p[0], p[1]], [p[0], p[1]], [p[0], -p[1]], [-p[0], -p[1]]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(c, [C[i][0], 0, C[i][1]], [C[j][0], 0, C[j][1]], [T[j][0], h, T[j][1]], [T[i][0], h, T[i][1]]); }
      if (top) this.quad(typeof c === 'number' ? c : 'gravel', ...T.map((q) => [q[0], h, q[1]])); this.quad(0x5c5a54, [-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]);
    });
  }
  /** Steps down toward +z from h at z = 0: n treads, w wide. */
  steps(c, w, h, run, n, x, z, ry = 0, cheek = 0) {
    return this.at(x, 0, z, ry, () => { for (let i = 0; i < n; i++) { const y = h * (n - i) / (n + 1), y1 = h * (n - i - 1) / (n + 1), zt = run * (i + 1) / n; this.quad(c, [-w / 2, y, zt], [w / 2, y, zt], [w / 2, y, zt - run / n], [-w / 2, y, zt - run / n]); this.wall(typeof c === 'number' ? c : 0x8f8b82, w, y - y1, 0, y1, zt); for (const s of [-1, 1]) if (!cheek) this.wall(0x8f8b82, run / n, y, s * w / 2, 0, zt - run / n / 2, s * Math.PI / 2); } if (cheek) for (const s of [-1, 1]) this.box(c, cheek, h + 0.12, run, s * (w / 2 + cheek / 2), 0, run / 2); });
  }
  /** A flag on its pole. kind: 'us', 'wa' (the state's green), or a colour. */
  flag(x, y, z, h, kind = 'us', ry = 0) {
    this.limb(METAL + 0xc9ccd0, [x, y, z], [x, y + h, z], h * 0.012, h * 0.008, 5).ball(METAL + 0xd0a850, h * 0.018, x, y + h, z, 5);
    const w = h * 0.3, d = h * 0.18, y0 = y + h * 0.97 - d;
    return this.at(x, y0, z, ry, () => { const P = (u, v) => [u * w, v * d, Math.sin(u * 5) * w * 0.05], Q = (c, u0, u1, v0, v1) => this.both(c, P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)); if (kind === 'us') { for (let i = 0; i < 7; i++) for (const [a, b] of [[0, 0.5], [0.5, 1]]) if (!(i > 3 && a < 0.4)) Q(i % 2 ? 0xf1ede4 : 0xb22234, a, b, i / 7, (i + 1) / 7); Q(0x3c3b6e, 0, 0.5, 4 / 7, 1); } else { const c = kind === 'wa' ? 0x1f6b45 : kind; Q(c, 0, 0.5, 0, 1); Q(c, 0.5, 1, 0, 1); } });
  }
  /** A row of railing: posts every step, two rails. */
  rail(c, P, y, h, step = 0.5, r = 0.012) { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); for (let k = 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; this.limb(c, [x, y, z], [x, y + h, z], r, r, 3); } for (const f of [0.5, 1]) this.limb(c, [a[0], y + h * f, a[1]], [b[0], y + h * f, b[1]], r, r, 3); } return this; }
  /** A heap: an uneven round thing on the ground (a bush, a boulder, a mound), r across half and h high; shape: [share of r, share of h] from the foot up; j(i, k): how uneven. */
  heap(c, x, y, z, r, h, n = 6, shape = [[1, 0.02], [0.86, 0.62], [0, 1]], j = () => 1, sx = 1, sz = 1) {
    const w = typeof c === 'string' ? ROW[c] : null, f = w ? null : flat(c), m = shape.length, b = this.a.pos.length / 3, U = w ? Math.max(1, Math.round(6.28 * r / w.u * 2)) / 2 : 0;
    for (let k = 0; k < m; k++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, S = Math.sin(a), C = Math.cos(a), e = shape[k][0] * r * j(i % n, k), up = 0.25 + 0.75 * (k / (m - 1)), l = Math.hypot(1 - up * 0.8, up); this._p(x + S * e * sx, y + shape[k][1] * h, z + C * e * sz, S * (1 - up * 0.8) / l, up / l, C * (1 - up * 0.8) / l, ...(w ? [i / n * U, w.v0 + (w.v1 - w.v0) * k / (m - 1)] : f)); }
    for (let k = 0; k + 1 < m; k++) for (let i = 0; i < n; i++) { const p = b + k * (n + 1) + i, q = p + n + 1; if (shape[k][0] > 0.001) this.a.idx.push(p, p + 1, q + 1); if (shape[k + 1][0] > 0.001 || k + 2 < m) this.a.idx.push(p, q + 1, q); else this.a.idx.push(p, p + 1, q); }
    return this;
  }
  /** Bushes: round heads of leaves. */
  bush(x, y, z, r, c = 'leaf') { return this.ball(c, r, x, y + r * 0.55, z, 6, 1, 0.8, 1); }
  /** Air plant on a roof: a box with its louvres and two fans. */
  plant(x, y, z, w, d, h = 0.4, ry = 0) { return this.at(x, y, z, ry, () => { this.box('ribG', w, h, d, 0, 0, 0, 0, 0x9a9e9e); for (const s of w > d ? [[-w / 4, 0], [w / 4, 0]] : [[0, -d / 4], [0, d / 4]]) this.cyl(0x4b5052, Math.min(w, d) * 0.3, Math.min(w, d) * 0.3, 0.08, 9, s[0], h, s[1]); }); }

  /** A front of bays. o: { x, y, z, ry, w, bays, floors: [{ h, pane, pw, ph (shares of the bay and the storey), foot, n, arch, sill, hood, line }],
   *  pier: [colour, width, out], every } from the ground up: windows, their sills, floor lines and piers on a wall that is there already. */
  front(o) {
    const { x = 0, y = 0, z = 0, ry = 0, w, bays, floors, pier, trim = 0xd8d0bc, every = 1, ends = true } = o, B = w / bays;
    return this.at(x, y, z, ry, () => {
      let Y = 0;
      for (const f of floors) {
        const n = f.n || 1, pw = B * (f.pw ?? 0.6) / n, ph = f.h * (f.ph ?? 0.62), y0 = Y + f.h * (f.foot ?? 0.2), q = 0.022;
        if (f.pane) for (let i = 0; i < bays; i++) { if (f.skip && f.skip(i)) continue; for (let k = 0; k < n; k++) {
          const u = -w / 2 + B * (i + 0.5) + (k - (n - 1) / 2) * pw * 1.12;
          if (f.arch) { this.arch(f.pane, pw, ph, u, y0, q, 0, 7, f.rise ?? 0.5); if (f.hood && !this.lite) this.hood(f.hood, pw, ph, u, y0, 0, 0, f.ht || 0.05, 0.05, 7, f.rise ?? 0.5, f.legs !== false); } else { this.pane(f.pane, pw, ph, u, y0, q); if (f.hood && !this.lite) this.box(f.hood, pw * 1.12, 0.07, 0.07, u, y0 + ph, 0.03); }
          if (f.sill && !this.lite) this.box(f.sill, pw * 1.14, 0.045, 0.09, u, y0 - 0.045, 0.04);
        } }
        Y += f.h; if (f.line) this.box(f.line, w + 0.04, f.lh || 0.07, f.lo || 0.1, 0, Y - (f.lh || 0.07) / 2, 0.03);
      }
      if (pier) for (let i = 0; i <= bays; i += every) if (ends || (i && i < bays)) this.box(pier[0], pier[1], Y - (pier[3] || 0), pier[2] * 2, Math.max(-w / 2 + pier[1] / 2, Math.min(w / 2 - pier[1] / 2, -w / 2 + B * i)), pier[3] || 0, 0);
    });
  }
  /** The same round a whole plan: a bay about `bay` wide on every side longer than `min`. o.skip(i, l): a side left bare. */
  facade(R, y, bay, floors, o = {}) {
    const s = turnOf(R) > 0, n = R.length;
    for (let i = 0; i < n; i++) {
      const p = R[i], q = R[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); if (l < (o.min ?? 0.9) || (o.skip && o.skip(i, l))) continue;
      const nx = (s ? dz : -dz) / l, nz = (s ? -dx : dx) / l; this.front({ ...o, x: (p[0] + q[0]) / 2, y, z: (p[1] + q[1]) / 2, ry: Math.atan2(nx, nz), w: l, bays: Math.max(1, Math.round(l / bay)), floors });
    }
    return this;
  }
  /** A parapet on a plan: h high, t thick. */
  rim(c, R, y, h, t = 0.14) {
    const I = grow(R, -t), n = R.length, s = turnOf(R) > 0; this.prism(c, R, y, h, null);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b, e, f] = s ? [R[j], R[i], I[i], I[j]] : [R[i], R[j], I[j], I[i]], k = typeof c === 'number' ? c : 0xb9b4a6; this.quad(k, [a[0], y + h, a[1]], [b[0], y + h, b[1]], [e[0], y + h, e[1]], [f[0], y + h, f[1]]); this.quad(k, [e[0], y, e[1]], [f[0], y, f[1]], [f[0], y + h, f[1]], [e[0], y + h, e[1]]); }
    return this;
  }
  /** A block of storeys: walls of c on the plan R from y up, its floors' windows all round, a cornice, a parapet, a flat roof. Gives the height of its roof.
   *  o: front()'s, and bay, roof, parapet, cornice: [colour, h, out], foot: [stuff, h] (another stone below) */
  mass(c, R, y, floors, o = {}) {
    const h = o.h ?? floors.reduce((t, f) => t + f.h, 0), top = y + h, fh = o.foot ? o.foot[1] : 0;
    if (fh) this.prism(o.foot[0], R, y, fh, null); this.prism(c, R, y + fh, h - fh, null); this.facade(R, y, o.bay || 1.1, floors, o);
    this.cap(o.roof || 'gravel', R, top + 0.001); if (o.parapet !== 0) this.rim(o.pc ?? c, R, top, o.parapet || 0.2); if (o.cornice) this.band(o.cornice[0], R, top - o.cornice[1] * 0.4, o.cornice[1], o.cornice[2]);
    return top;
  }
  /** Into meshes: one, or two with its clear glass. */
  build() {
    const g = new THREE.Group(), mk = (b, mat, shadow) => { if (!b || !b.idx.length) return; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); q.setIndex(b.idx); const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = shadow; g.add(m); };
    mk(this.a, skin(), true); mk(this.c, clearGlass(), false); return g;
  }
  get tris() { return (this.a.idx.length + (this.c ? this.c.idx.length : 0)) / 3; }
}
