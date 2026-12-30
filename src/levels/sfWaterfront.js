// San Francisco's waterfront by hand: the bulkhead buildings and sheds of the Embarcadero's piers, each with its own front to the
// street. (sfPaint.js draws them, sf.js puts them down: +x the lot's east, +z its south)

const V = Math.PI / 2, FR = 0x46524e, DOOR = 0x7e8a88;

/** The street front of a pier, its left end p to its right end q as it is looked at, `deep` deep. o: { no, k: which of the fronts, c, c2, at: where along
 *  it the portal stands, open: the doors, name, deck: its floor is that of the pier, .8 over the street, and its front goes on down to the pavement } */
function bulkhead(a, p, q, deep, o) {
  const lite = a.lite, L = Math.hypot(q[0] - p[0], q[1] - p[1]), c = o.c, c2 = o.c2, H = o.h || 1.95, u0 = o.at || 0, D = o.deck ? 0.8 : 0, W = { glass: 'glass', frame: FR, bar: 0.02 };
  a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), (b) => {
    const pw = o.k === 'office' ? 2.7 : 3.3, ph = H + (o.k === 'mission' ? 0.35 : 0.55), wl = L / 2 + u0 - pw / 2, wr = L / 2 - u0 - pw / 2;
    const wing = (w, x) => { // (the offices on either side)
      if (w < 0.4) return; const n = Math.max(1, Math.round(w / (o.k === 'arcade' ? 1.25 : 0.95)));
      b.at(x, 0, 0, 0, (d) => {
        if (o.k === 'arcade') d.wall(c, w, 0, H, d.row(n, w, { w: Math.min(0.8, w * 0.6), h: 1.36, y: 0.14, arch: true, ...W, mv: 3, mh: 4, hood: 0.07, hoodc: c2, key: c2 }), { deep: 0.14 });
        else if (o.k === 'mission') d.wall(c, w, 0, 0.95, d.row(n, w, { w: 0.44, h: 0.56, y: 0.2, ...W, mv: 2, sill: c2 }), { deep: 0.1 }).wall(c, w, 0.95, H - 0.95, d.row(n, w, { w: 0.44, h: 0.62, y: 0.12, arch: true, ...W, mv: 2, mh: 3, sill: c2 }), { deep: 0.1 });
        else d.wall(c, w, 0, 1.0, d.row(n, w, { w: 0.5, h: 0.68, y: 0.16, ...W, mv: 3, mh: 3, sill: c2 }), { deep: 0.12 }).lump(c2, w, 0.07, 0.06, 0, 0.97).wall(c, w, 1.0, H - 1.0, d.row(n, w, { w: 0.5, h: 0.46, y: 0.22, ...W, mv: 3, mh: 2, sill: c2 }), { deep: 0.1 });
        if (o.k !== 'mission' && !lite) for (let i = 0; i <= n; i++) d.lump(c2, 0.14, H - 0.2, 0.06, -w / 2 + 0.07 + i * (w - 0.14) / n, 0).lump(c2, 0.2, 0.08, 0.1, -w / 2 + 0.07 + i * (w - 0.14) / n, H - 0.26);
        if (D) { d.wall(c, w, -D, D, d.row(n, w, { w: 0.4, h: 0.3, y: 0.26, glass: 0x33393a }), { deep: 0.08, rust: [0.2, 0xa9a69c] }).lump(c2, w, 0.09, 0.09, 0, -0.05).lump(0x9f9c93, w, 0.14, 0.05, 0, -D); }
        d.lump(c2, w, 0.12, 0.14, 0, H - 0.14).wall(c, w, H, 0.22, []); if (o.k === 'mission') d.lump(0xa85a3c, w, 0.07, 0.1, 0, H + 0.2);
      });
    };
    wing(wl, -L / 2 + wl / 2); wing(wr, L / 2 - wr / 2);
    b.at(u0, 0, 0.16, 0, (d) => { // the portal
      const r = o.k === 'office' ? 0.62 : 0.78, ah = r + (o.k === 'mission' ? 0.72 : 0.85);
      for (const s of [-1, 1]) d.jamb(c, s * pw / 2, -0.16, 0, -D, ph + D, s);
      d.wall(c, pw, -D, ph + D, [{ u: 0, w: r * 2, h: ah + D, arch: true, glass: o.open ? 0x23282a : DOOR, frame: o.open ? undefined : 0x5d6967, mv: 2, mh: 7, deep: o.open ? 1.0 : o.door || 0.3, trim: c2 }], { deep: 0.3 });
      d.archivolt(c2, r, 0.13, 0, ah - r, 0.05).lump(c2, 0.2, 0.3, 0.12, 0, ah - 0.04); if (o.open) d.box(DOOR, r * 1.9, 0.26, 0.05, 0, ah - 0.4, -0.35);
      if (o.k === 'mission') { // (a parapet that curves up in steps to a round head)
        const pts = [[-pw / 2, 0], [-pw / 2, 0.1], [-1.2, 0.1], [-1.05, 0.3], [-0.72, 0.36], ...Array.from({ length: 7 }, (_, i) => { const t = Math.PI * (1 - i / 6); return [Math.cos(t) * 0.6, 0.42 + Math.sin(t) * 0.42]; }), [0.72, 0.36], [1.05, 0.3], [1.2, 0.1], [pw / 2, 0.1], [pw / 2, 0]];
        for (let i = 0; i + 1 < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (x1 - x0 > 1e-3) d.face(c, [x0, ph, 0], [x1, ph, 0], [x1, ph + y1, 0], [x0, ph + y0, 0]).face(c, [x1, ph, -0.3], [x0, ph, -0.3], [x0, ph + y0, -0.3], [x1, ph + y1, -0.3]); d.face(c2, [x0, ph + y0, 0.05], [x1, ph + y1, 0.05], [x1, ph + y1, -0.32], [x0, ph + y0, -0.32]); }
        d.text(c2 === c ? FR : 0x4a5a5e, 'PIER ' + o.no, 0.26, 0, ph - 0.36, 0.014, 0.03); d.lump(0xa85a3c, pw * 0.2, 0.06, 0.12, -pw * 0.38, ph + 0.1).lump(0xa85a3c, pw * 0.2, 0.06, 0.12, pw * 0.38, ph + 0.1);
      } else {
        for (const s of [-1, 1]) for (const u of o.k === 'office' ? [1.12] : [1.02, 1.4]) d.lump(c2, 0.22, ph - 0.62 + D, 0.09, s * u, -D).lump(c2, 0.3, 0.1, 0.13, s * u, ph - 0.72).lump(c2, 0.28, 0.12 + D * 0.4, 0.12, s * u, -D);
        d.entab(c2, pw, 0, ph - 0.62, 0.2, 0.18, lite ? 0 : 0.16).text(0x4a5a5e, (o.k === 'office' && o.name) || 'PIER ' + o.no, 0.27, 0, ph - 0.36, 0.014, 0.03).lump(c2, pw + 0.1, 0.08, 0.1, 0, ph - 0.04);
        if (o.k === 'classic') d.pediment(c, pw, 0.5, 1.0, 0, ph + 0.08, 0.02, c, 0.08); else if (o.k === 'arcade') d.box(c, pw * 0.6, 0.22, 0.4, 0, ph + 0.04, -0.2);
      }
      if (o.name && o.k !== 'office') d.text(0xf2efe6, o.name, 0.15, 0, ah + 0.12, 0.05, 0.02);
      d.flag(o.flag || 'us', 1.4, 0, ph + (o.k === 'classic' ? 0.6 : o.k === 'mission' ? 0.8 : 0.26), -0.3, 0.7, 1.1);
    });
    // its back and ends, its flat roof
    b.at(0, 0, -deep, Math.PI, (d) => { if (!o.back) return d.wall(c, L, 0, H + 0.22); const n = Math.round(L / 1.1); // (no shed behind this one: offices look out over the water)
      d.wall(c, L, 0, 1.0, d.row(n, L, { w: 0.74, h: 0.78, y: 0.08, ...W, mv: 3, mh: 3 }), { deep: 0.1 }).lump(c2, L, 0.07, 0.06, 0, 0.97).wall(c, L, 1.0, H - 0.78, d.row(n, L, { w: 0.62, h: 0.5, y: 0.2, ...W, mv: 3, mh: 2, sill: c2 }), { deep: 0.1 }).lump(c2, L, 0.1, 0.12, 0, H + 0.06); if (!lite) d.lump(0x5f7a74, L * 0.9, 0.04, 0.5, 0, 0.94); }); for (const s of [-1, 1]) b.at(s * L / 2, 0, -deep / 2, s * V, (d) => (D ? d.wall(c, deep, -D, D) : d).wall(c, deep, 0, H + 0.22, deep > 1.8 ? d.row(2, deep, { w: 0.4, h: 0.62, y: 0.3, ...W, mv: 2 }) : []));
    b.face(0x8f8f8b, [-L / 2, H + 0.08, 0], [L / 2, H + 0.08, 0], [L / 2, H + 0.08, -deep], [-L / 2, H + 0.08, -deep]); b.at(u0, 0, 0, 0, (d) => d.box(c, pw, ph - H + 0.02, 0.9, 0, H, -0.32));
  });
}
/** The long shed behind, from the middle of its end at the street p to that over the bay q, w wide: doors, a strip of windows, a pitched roof with a monitor. */
function shed(a, p, q, w, o) {
  const lite = a.lite, L = Math.hypot(q[0] - p[0], q[1] - p[1]), c = o.sc || o.c, H = o.sh || 1.35, R = o.roof || 0x9a9c9a, n = Math.max(2, Math.round(L / 2.1));
  a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), (b) => {
    const D = o.doors || DOOR;
    for (const s of [-1, 1]) b.at(0, 0, s * w / 2, s > 0 ? 0 : Math.PI, (d) => {
      d.wall(c, L, 0, 0.95, d.row(n, L, { w: 1.1, h: 0.8, glass: D, frame: 0x67716f, mv: 1, mh: lite ? 1 : 6, bar: 0.014 }), { deep: 0.08 });
      d.grid(c, L, 0.95, H - 0.95, n, 1, { pier: 0.18, sp: 0.36, glass: 'glass', mull: 0xcfd2cc, mv: lite ? 1 : 5, deep: 0.05 }); d.lump(c, L, 0.05, 0.12, 0, H - 0.05);
    });
    for (const s of [-1, 1]) b.at(s * L / 2, 0, 0, s * V, (d) => { d.wall(c, w, 0, H, [-0.25, 0.25].map((k) => ({ u: k * w, w: Math.min(1.5, w * 0.3), h: 1.05, glass: s > 0 && o.open ? 0x23282a : D, frame: 0x67716f, mv: 1, mh: 6 })), { deep: 0.1 }).face(c, [-w / 2, H, 0], [w / 2, H, 0], [0, H + w * 0.13, 0]); if (!lite) d.pane('glass', w * 0.24, w * 0.06, 0, H + w * 0.02, 0.012); });
    b.at(0, H, 0, V, (d) => { d.gable(R, w, w * 0.13, L, 0, 0, 0, 0, R, 0.1); d.box(c, w * 0.26, w * 0.1, L * 0.92, 0, w * 0.1, 0).gable(R, w * 0.3, w * 0.05, L * 0.93, 0, w * 0.2, 0, 0, c); for (const s of [-1, 1]) d.at(s * w * 0.13, w * 0.115, 0, s * V, (e) => e.pane('glass', L * 0.9, w * 0.065, 0, 0, 0.012)); });
  });
}
const WHITE = 0xe9e6dc, CREAM = 0xe2dac6, GREY = 0xc2c5c4, TRIM = 0xd6d1c3;
/** A pier: its front from p to q and its shed. */
const pier = (no, k, c, c2, p, q, deep, s0, s1, w, o = {}) => ({ stone: c, onWater: true, draw: (a) => { const d = { no: String(no), k, c, c2, ...o }; if (s0) shed(a, s0, s1, w, d); bulkhead(a, p, q, deep, d); if (o.more) o.more(a); } });

// the Exploratorium, Pier 15: the bulkhead and shed, its roof full of solar panels, the glass observatory at the end over the bay
const exploratorium = pier(15, 'arcade', WHITE, TRIM, [-25.0, -4.9], [-25.0, 6.0], 2.0, [-23, 0.6], [19.4, 0.9], 10.4, { deck: true, name: 'EXPLORATORIUM', open: true, sh: 1.5, more: (a) => {
  const w = 10.4, H = 1.5, k = 0.26 * w / 2 / (w / 2); // (the panels lie on both slopes)
  for (const s of [-1, 1]) for (let i = 0; i < (a.lite ? 6 : 18); i++) { const n = a.lite ? 6 : 18, x0 = -21.6 + i * 39.6 / n, x1 = x0 + 39.6 / n - 0.18, zi = 0.75 + s * 1.7, zo = 0.75 + s * 4.7, y = (z) => H + (w / 2 - Math.abs(z - 0.75)) * k + 0.035; const q = [[x0, y(zo), zo], [x1, y(zo), zo], [x1, y(zi), zi], [x0, y(zi), zi]]; a.face(0x1f3b63, ...(s > 0 ? q : q.reverse())); }
  a.at(22.2, 0, 0.9, 0, (b) => b.sides([[-2.6, -3.4], [-2.6, 3.4], [2.6, 3.4], [2.6, -3.4]], (d, l) => d.grid(0xd8dcdc, l, 0, 1.1, Math.round(l / 0.7), 2, { pier: 0.08, sp: 0.16, glass: 'glass', deep: 0.05 }).lump(0xd8dcdc, l, 0.12, 0.2, 0, 2.2)).box(0xc9cdcc, 5.6, 0.14, 7.2, 0, 2.2, 0));
} });

export const WATERFRONT = {
  pier_1: pier(1, 'office', WHITE, TRIM, [-22.7, -6.5], [-22.7, 6.5], 2.6, [-20.2, -0.6], [22.4, -1.4], 5.8, { deck: true, sh: 1.6, name: 'PIER 1', h: 2.05 }),
  pier_5: pier(5, 'office', WHITE, TRIM, [-1.5, -6.6], [-1.5, 6.6], 2.9, null, null, 0, { name: 'PIER 5', h: 2.05, at: 3.6, back: true }),
  pier_9: pier(9, 'classic', CREAM, TRIM, [-25.3, -4.8], [-25.3, 4.9], 2.0, [-23.3, 0.5], [25.3, 1.4], 7.0, { deck: true, open: true }),
  exploratorium_pier_15: exploratorium,
  pier_17: pier(17, 'classic', WHITE, TRIM, [-24.08, -4.3], [-24.08, 4.3], 2.0, [-22.2, 0], [23.6, 0], 8.3, { deck: true, door: 0.16 }),
  pier_19: pier(19, 'arcade', CREAM, 0xcfc8b8, [-25.2, -7.3], [-25.2, 7.3], 2.2, [-23.2, 3.0], [25.2, 3.8], 7.2, { at: 2.4, sc: GREY }),
  pier_23: pier(23, 'arcade', CREAM, 0xcfc8b8, [-25.2, -7.3], [-25.2, 7.3], 2.2, [-23.2, -2.7], [25.2, -3.2], 7.0, { at: -2.4, open: true, sc: GREY }),
  pier_29: pier(29, 'classic', WHITE, GREY, [-9.0, 22.7], [9.9, 23.3], 3.6, [4.6, 19.4], [4.0, -23.2], 9.6, { at: 1.2 }),
  pier_31: pier(31, 'arcade', WHITE, GREY, [-9.0, 24.4], [9.6, 25.9], 2.6, [-1.8, 22.6], [-5.7, -25.6], 6.8, { at: -0.6, open: true }),
  pier_33: pier(33, 'classic', GREY, WHITE, [-11.0, 25.1], [11.1, 25.6], 2.4, [2.4, 23.4], [-7.4, -24.9], 7.0, { at: 2.4, flag: 'sf' }),
  pier_35: pier(35, 'arcade', CREAM, TRIM, [-8.2, 22.1], [6.8, 34.4], 2.3, [0.2, 27.0], [3.2, -34.0], 9.4, { sc: WHITE, open: true }),
  pier_26: pier(26, 'mission', WHITE, 0xd9d4c8, [-22.52, -4.9], [-22.72, 5.1], 1.8, [-20.8, 0], [22.8, 0], 9.8, { sc: GREY, deck: true, door: 0.16 }),
  pier_28: pier(28, 'mission', CREAM, 0xd3cbbb, [-20.24, -3.4], [-20.24, 3.4], 1.7, [-18.6, 0], [20.2, 0], 6.5, { deck: true, door: 0.16 }),
  pier_38: pier(38, 'mission', WHITE, 0xd9d4c8, [-28.3, -9.6], [-28.8, 9.6], 2.2, [-26.3, -5.4], [28.8, -5.6], 7.4, { at: -4.0, open: true, sc: GREY }),
  pier_40: pier(40, 'mission', GREY, WHITE, [-12.8, -3.2], [-12.8, 3.2], 1.5, [-11.4, 0], [12.8, 0], 6.1),
};
