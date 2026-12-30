// Whole storeys of wall for the houses along Seattle's side streets (seattleHouses.js): a strip of eight bays each, painted on the sheet of
// seattleKit.js. A storey on a side of a house is one quad, and its windows are sharp from the pavement: frames, sashes, sills, lintels,
// their shadows, blinds, curtains, a lamp on here and there. Desktop only (phones have none of those houses).
// Colours: the bricks, boards and panels of First Hill, Capitol Hill, Belltown, South Lake Union, SoDo.

/** t: seattleKit's painters { css, mix, paneOf, poured, clap, W }. Gives rows for its STUFF: [px high, u high, u long, painter, bays, whole]. */
export function storeyStuffs({ css, mix, paneOf, poured, clap, W }) {
  const B = W / 8, SH = 'rgba(12,12,14,.42)', SOFT = 'rgba(12,12,14,.2)';
  /** One window: its reveal, frame, panes, what is behind them; o: { frame, glass, cols, rows, sill, head, blind } */
  const win = (P, r, x, y, w, h, o) => {
    if (o.head) { P.r(x - 5, y - 10, w + 10, 9, css(o.head, 0.94 + r() * 0.08), 0.8, 0); P.r(x - 5, y - 1.5, w + 10, 1.5, SH, 0.9, 0); }
    P.r(x - 1.5, y - 1.5, w + 3, h + 2.5, css(0x17181a), 0.8, 0); P.r(x, y, w, h, css(o.frame), 0.6, 0);
    const c = o.cols || 1, n = o.rows || 2, b = o.bar || 2.5, pw = (w - b * (c + 1)) / c, k = r(), blind = k < (o.blind ?? 0.45) ? 0.2 + r() * 0.65 : 0, lit = k > 0.88;
    for (let i = 0; i < c; i++) for (let j = 0; j < n; j++) {
      const t0 = o.top && n > 1 ? (j ? o.top : 0) : j / n, t1 = o.top && n > 1 ? (j ? 1 : o.top) : (j + 1) / n, X = x + b + i * (pw + b), Y = y + b + (h - b) * t0, H = (h - b) * (t1 - t0) - b;
      paneOf(P, X, Y, pw, H, o.glass, r, 0); if (lit) { P.r(X, Y, pw, H, 'rgba(255,214,140,.5)', 0.25, 0.1); P.r(X + pw * 0.3, Y + H * 0.2, pw * 0.3, H * 0.16, 'rgba(255,244,214,.8)', 0.3, 0); }
      const e = Math.min(H, blind * h - (Y - y)); if (e > 1) { P.r(X, Y, pw, e, css(0xd9d2c2, 0.72 + r() * 0.24), 0.6, 0); for (let q = 3; q < e; q += 4) P.r(X, Y + q, pw, 1, SOFT, 0.6, 0); }
    }
    if (!blind && !lit && r() < 0.5) { const cw = w * (0.12 + r() * 0.1), hue = css([0xe8e0d0, 0xcabfa8, 0x9fa8ac, 0xb89a8a][Math.floor(r() * 4)], 0.8); P.r(x + b, y + b, cw, h - b * 2, hue, 0.8, 0); P.r(x + w - b - cw, y + b, cw, h - b * 2, hue, 0.8, 0); }
    P.r(x, y, w, 3.5, SH, 0.6, 0); P.r(x, y, 2, h, SOFT, 0.6, 0);
    if (o.sill) { P.r(x - 5, y + h, w + 10, 4.5, css(o.sill), 0.8, 0); P.r(x - 4, y + h + 4.5, w + 8, 2.5, SH, 0.9, 0); }
  };
  // ---- walk-ups and hotels before the war: sashes in brick, pairs and singles, a small one where the bath is ----
  const old = (wall, frame, trim, soldier = 0) => (P, h, r) => {
    wall(P, h, r); const o = { frame, glass: 0x2f3d46, rows: 2, sill: trim, head: soldier ? 0 : trim }, y = 22, H = 50;
    for (let i = 0; i < 8; i++) {
      const x = i * B; if (soldier) for (let q = x + 18; q < x + B - 18; q += 5) P.r(q, y - 9, 4, 8, css(soldier, 0.86 + r() * 0.2), 0.9, 0);
      if (i % 4 === 3) win(P, r, x + 50, y + 4, 24, H - 10, o); else if (i % 4 === 1) win(P, r, x + 42, y, 40, H, o); else for (const u of [24, 70]) win(P, r, x + u, y, 34, H, o);
    }
  };
  // ---- lofts and shop houses: a bay from pier to pier, steel or timber sash ----
  const loft = (wall, frame, trim, cols, rows, top = 0) => (P, h, r) => {
    wall(P, h, r); for (let i = 0; i < 8; i++) { const x = i * B; win(P, r, x + 15, 14, 98, 62, { frame, glass: 0x33444c, cols, rows, sill: trim, head: trim, blind: 0.3, bar: 2.2, top }); P.r(x + 15, 86, 98, 6, css(trim, 0.92), 0.85, 0); P.r(x + 15, 92, 98, 1.5, SH, 0.9, 0); P.r(x - 1, 0, 2, h, SOFT, 0.9, 0); }
  };
  // ---- flats of the fifties to the eighties: aluminium sliders, a coloured panel under some ----
  const mid = (wall, panel) => (P, h, r) => {
    wall(P, h, r); P.r(0, h - 8, W, 7, css(0xcfcbc0), 0.8, 0); P.r(0, h - 1.5, W, 1.5, SH, 0.9, 0);
    for (let i = 0; i < 8; i++) { const x = i * B; if (i % 4 === 2) { P.r(x + 20, 20, 88, 68, css(panel, 0.92 + r() * 0.12), 0.7, 0); win(P, r, x + 26, 20, 76, 66, { frame: 0xc3c7c8, glass: 0x31454f, cols: 2, rows: 1, blind: 0.4 }); } else { win(P, r, x + (i % 4 === 3 ? 40 : 18), 22, i % 4 === 3 ? 48 : 92, 40, { frame: 0xc3c7c8, glass: 0x31454f, cols: i % 4 === 3 ? 1 : 2, rows: 1, sill: 0xb8b9b4, blind: 0.6 }); if (i % 4 === 0) P.r(x + 18, 68, 92, 20, css(panel, 0.9 + r() * 0.14), 0.7, 0); } }
  };
  // ---- blocks of the last thirty years: panels or brick, windows from the floor up ----
  const joints = (c, dy, dx, metal = 0) => (P, h, r) => { for (let x = 0; x < W; x += dx) for (let y = 0; y < h; y += dy) P.r(x, y, dx, dy, css(c, 0.95 + r() * 0.09), 0.62, metal); for (let x = 0; x < W; x += dx) P.r(x, 0, 1.3, h, css(c, 0.6), 0.8, metal); for (let y = 0; y < h; y += dy) P.r(0, y, W, 1.3, css(c, 0.6), 0.8, metal); };
  const boards = (c) => (P, h, r) => { for (let y = 0; y < h; y += 6) for (let x = 0; x < W;) { const w = 60 + r() * 150, t = 0.82 + r() * 0.34; P.r(x, y, w, 6, css(c, t), 0.75, 0); P.r(x, y + 5, w, 1, css(c, t * 0.55), 0.9, 0); x += w; } };
  const late = (wall, frame, spandrel) => (P, h, r) => {
    wall(P, h, r); P.r(0, h - 3, W, 3, css(0x6f7274), 0.6, 0.2);
    for (let i = 0; i < 8; i++) { const x = i * B, o = { frame, glass: 0x33505e, rows: 2, top: 0.28, blind: 0.4, bar: 2.2 }; if (i % 4 === 1) win(P, r, x + 34, 10, 30, 76, { ...o, cols: 1 }); else if (i % 4 === 3) { win(P, r, x + 10, 10, 108, 80, { ...o, cols: 3, top: 0, rows: 1, blind: 0.25 }); } else { P.r(x + 78, 9, 34, 80, css(spandrel, 0.94 + r() * 0.1), 0.6, 0.1); win(P, r, x + 18, 10, 60, 78, { ...o, cols: 2 }); } }
  };
  // ---- offices: bands of glass between bands of concrete; all glass, with fins ----
  const ribbon = (c, glass) => (P, h, r) => { poured(c)(P, h, r); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) paneOf(P, i * B + j * 64, 16, 64, 50, mix(glass, 0x90a8b2, r() * 0.2), r, r() < 0.3 ? 0.2 + r() * 0.5 : 0); P.r(0, 14, W, 4, SH, 0.7, 0); for (let x = 0; x < W; x += 32) P.r(x, 16, x % 128 ? 1.6 : 3.4, 50, css(0x3a3d3f), 0.5, 0.4); P.r(0, 66, W, 4, css(c, 1.1), 0.8, 0); P.r(0, 70, W, 2, SOFT, 0.9, 0); for (let x = 0; x < W; x += B) P.r(x, 70, 1.4, h, css(c, 0.66), 0.9, 0); };
  const wallOfGlass = (glass, bar, band, fin) => (P, h, r) => {
    for (let i = 0; i < 16; i++) { paneOf(P, i * 64, 0, 64, h - 18, mix(glass, 0xa4bcc6, r() * 0.22), r, r() < 0.24 ? 0.15 + r() * 0.5 : 0); if (r() < 0.2) P.r(i * 64 + 4, h - 34, 56, 16, 'rgba(20,20,22,.4)', 0.3, 0.2); if (r() < 0.14) P.r(i * 64, 6, 64, 4, 'rgba(255,246,220,.75)', 0.3, 0); }
    P.r(0, h - 18, W, 18, css(band), 0.4, 0.3); P.r(0, h - 18, W, 1.6, css(bar, 1.2), 0.5, 0.4); P.r(0, h - 2, W, 2, css(bar, 0.6), 0.5, 0.4);
    for (let x = 0; x < W; x += 64) { const w = x % 128 ? 2.4 : fin ? 6 : 3.4; P.r(x, 0, w, h, css(x % 128 || !fin ? bar : fin), 0.45, 0.4); P.r(x + w, 0, 2.5, h, SOFT, 0.5, 0.3); }
  };
  // ---- two storeys of a tower of flats: glass, the edge of each floor, a balcony door here and there ----
  const flats = (glass, slab, solid) => (P, h, r) => {
    const H = h / 2; for (let k = 0; k < 2; k++) { for (let i = 0; i < 16; i++) { const s = solid && i % 4 === 3; if (s) P.r(i * 64, k * H, 64, H, css(solid, 0.94 + r() * 0.1), 0.7, 0); else { paneOf(P, i * 64, k * H, 64, H - 7, mix(glass, 0xb0c6ce, r() * 0.26), r, r() < 0.34 ? 0.2 + r() * 0.7 : 0); if (r() < 0.1) P.r(i * 64 + 4, k * H + 5, 56, H - 14, 'rgba(255,218,150,.38)', 0.3, 0); P.r(i * 64 + 32, k * H, 1.6, H, css(0x5d666a), 0.5, 0.4); } P.r(i * 64, k * H, 3, H, css(i % 4 ? 0x5d666a : 0x8d9698), 0.5, 0.4); } P.r(0, (k + 1) * H - 7, W, 6, css(slab), 0.7, 0); P.r(0, (k + 1) * H - 1, W, 1.4, SH, 0.8, 0); }
  };
  const tower = (wall, frame) => (P, h, r) => { wall(P, h, r); const H = h / 2; for (let k = 0; k < 2; k++) { P.r(0, (k + 1) * H - 3, W, 3, SOFT, 0.8, 0); for (let i = 0; i < 8; i++) { const x = i * B; if (i % 4 === 3) win(P, r, x + 8, k * H + 8, 112, H - 16, { frame, glass: 0x35505c, cols: 3, rows: 1, blind: 0.3, bar: 2 }); else for (const u of [14, 72]) win(P, r, x + u, k * H + 9, 42, H - 20, { frame, glass: 0x35505c, cols: 1, rows: 1, blind: 0.5, bar: 2 }); } } };
  // ---- hotels: the same window over and over, the air grille under it ----
  const rooms = (wall, frame) => (P, h, r) => { wall(P, h, r); P.r(0, h - 3, W, 2, SOFT, 0.9, 0); for (let i = 0; i < 8; i++) { const x = i * B; win(P, r, x + 28, 14, 72, 54, { frame, glass: 0x33444d, cols: 2, rows: 1, blind: 0.7 }); P.r(x + 28, 70, 72, 12, css(frame, 1.5), 0.6, 0.3); for (let q = 72; q < 82; q += 3) P.r(x + 28, q, 72, 1, SH, 0.7, 0.2); } };
  const boarded = (c, trim) => (P, h, r) => { clap(c, 12)(P, h, r); const o = { frame: trim, glass: 0x2f3d46, rows: 2, head: trim, sill: trim, blind: 0.5 }; for (let i = 0; i < 8; i++) { const x = i * B; if (i % 2) win(P, r, x + 42, 24, 42, 48, o); else for (const u of [22, 68]) win(P, r, x + u, 24, 36, 48, o); } };
  /** A parking deck: the gap over its parapet, cars in the dark. */
  const deck = (P, h, r) => { poured(0xb3afa5)(P, h, r); P.r(0, 8, W, 48, css(0x1a1b1d), 0.95, 0); for (let i = 0; i < 9; i++) { const x = r() * W, c = [0x7c8286, 0xa33a30, 0x35506e, 0xc9c9c4, 0x3a3d40][Math.floor(r() * 5)]; P.r(x, 40, 72, 16, css(c, 0.5), 0.5, 0.2); P.r(x + 16, 31, 40, 10, css(c, 0.34), 0.4, 0.2); } for (let x = 20; x < W; x += 128) P.r(x, 12, 50, 2, 'rgba(255,248,226,.7)', 0.4, 0); for (let x = 0; x < W; x += 256) P.r(x, 0, 12, h, css(0xb3afa5, 0.95), 0.86, 0); P.r(0, 8, W, 3, SH, 0.9, 0); P.r(0, 56, W, 3, css(0xc9c5ba), 0.8, 0); };
  const S = (p) => [96, 0.62, 5, p, 8, 1], D = (p) => [96, 1.24, 5, p, 8, 1];
  /** Bricks at their own size: here a storey is a wall seen from near. */
  const brick = (c, m) => { m = mix(c, m, 0.6); return (P, h, r) => { P.r(0, 0, W, h, css(m), 0.95, 0); for (let y = 0, k = 0; y < h; y += 3, k++) for (let x = (k % 2) * -5; x < W; x += 10) P.r(x, y, 9.2, 2.3, css(c, 0.9 + r() * 0.18), 0.88 + r() * 0.08, 0); }; };
  const red = brick(0x8a4433, 0xa08d7e), brown = brick(0x5f3d2f, 0x74655a), buff = brick(0xb99b72, 0xaa9c84), cream = brick(0xd6caac, 0xb8ab90), tan = brick(0xa8815e, 0x9a8a76), dark = brick(0x3f3c3a, 0x55514d), rust = brick(0x9c5a3c, 0xa08d7e);
  return {
    oRed: S(old(red, 0xe4ddcc, 0xd2c8b2)), oRust: S(old(rust, 0x2f4a3c, 0xcfc4ac, 0x8a4a30)), oBrown: S(old(brown, 0xe0d8c6, 0xc9bda4)), oBuff: S(old(buff, 0x3a342e, 0xddd3bd, 0xa88a62)), oTan: S(old(tan, 0xe4ddcc, 0xe0d8c4)), oCream: S(old(cream, 0x35433c, 0xe9e3d2)),
    lRed: S(loft(red, 0x34403c, 0xc6baa2, 4, 3)), lBrown: S(loft(brown, 0x2a2c2d, 0xb9ad96, 3, 2, 0.3)), lBuff: S(loft(buff, 0x3a342e, 0xddd3bd, 3, 2, 0.3)), lTan: S(loft(tan, 0x2e332f, 0xe2dac6, 3, 2, 0.3)), lCream: S(loft(poured(0xddd5c0), 0x3a3f3e, 0xebe4d2, 3, 2, 0.3)), lGrey: S(loft(poured(0xa9a69c), 0x3a3f3e, 0xb9b5a9, 4, 3)),
    mWhite: S(mid(poured(0xe2dfd4), 0x6f97a0)), mTan: S(mid(buff, 0x8a5a3a)), mGreen: S(mid(poured(0xc3cbb4), 0x5d7a5c)), mBrown: S(mid(brown, 0xd3c9ae)),
    nGrey: S(late(joints(0x8d9396, 48, 64), 0x2c2f31, 0xd9a33a)), nWhite: S(late(joints(0xe4e3de, 32, 128), 0x2c2f31, 0x8d9396)), nRust: S(late(joints(0xa2552f, 24, 128, 0.15), 0x2a2b2c, 0x5c3a2a)), nDark: S(late(joints(0x43474b, 48, 128, 0.2), 0x1f2123, 0x8a8f92)), nWood: S(late(boards(0xa9754a), 0x26282a, 0x4a4e50)), nGreen: S(late(joints(0x7d8f5e, 32, 64), 0x2c2f31, 0xdad8c8)), nBlue: S(late(joints(0x4f7488, 32, 64), 0x2c2f31, 0xdfe0dc)),
    nRed: S(late(red, 0x2a2b2c, 0x5a5e60)), nBrown: S(late(dark, 0x1f2123, 0x8f7a5c)), nBuff: S(late(buff, 0x33302c, 0xe2dccb)),
    rConc: S(ribbon(0xb9b5aa, 0x2f434e)), rTan: S(ribbon(0xbfa484, 0x33383a)), rWhite: S(ribbon(0xe4e2da, 0x2a3a44)),
    gBlue: S(wallOfGlass(0x47768e, 0x4b5257, 0x35525f)), gGreen: S(wallOfGlass(0x5f8f8a, 0xc9d0cf, 0x86a7a0, 0xe3e6e4)), gDark: S(wallOfGlass(0x2c3b44, 0x24282b, 0x1f272c, 0x8a5a3a)),
    tBlue: D(flats(0x4d7d92, 0xdcdcd6)), tGreen: D(flats(0x639089, 0xe6e6e0, 0xe0ddd2)), tDark: D(flats(0x33464f, 0x9fa3a3, 0x4a4e51)), tConc: D(tower(poured(0xb8b3a7), 0x44494c)), tCream: D(tower(poured(0xdcd2bd), 0x5a544a)), tRed: D(tower(red, 0xd9d2c2)),
    hTan: S(rooms(joints(0xcbb48f, 48, 128), 0x4a4640)), hGrey: S(rooms(joints(0xb4b6b4, 48, 128), 0x3a3e41)), hRed: S(rooms(rust, 0x4a4640)),
    cWhite: S(boarded(0xe6e3d8, 0xf6f4ec)), cGreen: S(boarded(0x5f7a62, 0xefe9d8)), cBlue: S(boarded(0x6b8796, 0xf2efe6)), cTan: S(boarded(0xc3ab7c, 0xf2ead6)), cRed: S(boarded(0x8a3f33, 0xefe6d2)),
    park: S(deck),
  };
}
