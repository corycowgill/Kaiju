// The houses along Seattle's side streets, near eight hundred of them, each on its own plan with its own storeys (assets/levels/
// seattle_houses.json: tools/build_seattle_houses.py): brick walk-ups with bays, cornices and fire escapes on First Hill and Capitol Hill,
// flats of the sixties with their balconies, new blocks over shops in Belltown, towers of flats, lofts and shop houses, offices of South
// Lake Union, SoDo's sheds with their roller doors, wooden houses with a porch. Built in the landmarks' Skin (seattleKit.js; whole storeys
// of wall: seattleStoreys.js) and handed to the game as a model of its own (K.registerTemplate), so that it is lifted, holed and brought
// down like any other. Units: .2 u a metre. +X east, -Z north. Desktop only.
import * as THREE from 'three';
import { Skin, turnOf, grow, METAL, SHINY, GLOW } from './seattleKit.js';
import { mapFile } from '../assetCache.js';

const URL_ = './assets/levels/seattle_houses.json', BAY = 0.625;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (l, k) => l[Math.floor(k * 0.99999 * l.length)];

// kind: the colour of the plan's list -> a strip of storeys
const LOFT = { red: 'lRed', rust: 'lRed', brown: 'lBrown', buff: 'lBuff', tan: 'lTan', cream: 'lCream', white: 'lCream', grey: 'lGrey', conc: 'lGrey' };
const LATE = { grey: 'nGrey', white: 'nWhite', cream: 'nWhite', rust: 'nRust', dark: 'nDark', wood: 'nWood', green: 'nGreen', blue: 'nBlue', red: 'nRed', brown: 'nBrown', buff: 'nBuff', tan: 'nBuff', conc: 'nGrey' };
const WALL = {
  W: { red: 'oRed', rust: 'oRust', brown: 'oBrown', buff: 'oBuff', tan: 'oTan', cream: 'oCream', grey: 'oCream', white: 'oCream' }, O: LOFT, C: LOFT, B: LOFT, N: LATE, X: LATE, P: LATE, G: LOFT,
  M: { white: 'mWhite', cream: 'mWhite', grey: 'mWhite', tan: 'mTan', buff: 'mTan', green: 'mGreen', brown: 'mBrown', red: 'mBrown' },
  T: { glass: 'tBlue', glassG: 'tGreen', glassD: 'tDark', conc: 'tConc', white: 'tConc', grey: 'tConc', cream: 'tCream', buff: 'tCream', tan: 'tCream', red: 'tRed', brown: 'tRed' },
  A: { glass: 'gBlue', glassG: 'gGreen', glassD: 'gDark', conc: 'rConc', grey: 'rConc', white: 'rWhite', cream: 'rWhite', tan: 'rTan', buff: 'rTan', red: 'lRed', brown: 'lBrown' },
  H: { tan: 'hTan', cream: 'hTan', buff: 'hTan', grey: 'hGrey', white: 'hGrey', red: 'hRed', brown: 'hRed', rust: 'hRed' }, S: { white: 'cWhite', green: 'cGreen', blue: 'cBlue', grey: 'cBlue', tan: 'cTan', wood: 'cTan', red: 'cRed' },
};
const PLAIN = { red: 'brick', rust: 'brick', brown: 'brown', buff: 'buff', tan: 'buff', cream: 'cream', grey: 'conc', white: 'white', green: 'mint', wood: 'cedar', blue: 'ribG', dark: 'ribD', glass: 'conc', glassG: 'conc', glassD: 'conc', conc: 'conc' };
const TONE = { red: 0x8a4433, rust: 0xa2552f, brown: 0x5f3d2f, buff: 0xb99b72, tan: 0xbfa484, cream: 0xddd3bd, grey: 0x8d9396, white: 0xe4e2da, green: 0x7d8f5e, wood: 0xa9754a, blue: 0x4f7488, dark: 0x3b3e41, glass: 0x4b5257, glassG: 0xc9d0cf, glassD: 0x2a2e31, conc: 0xb3afa5 };
const TWO = /^t/; // (strips with two storeys in them)

/** The towers downtown that keep the models made of them from photographs (tools/chicago_buildings): not built here. */
export const MODELLED = new Set('901_fifth qwest_plaza henry_m_jackson_federal_building olive_8 one_union_square 1111_third_avenue helios sorreano_parking_garage premiere_on_pine century_square financial_center block_b89 520_pike_tower crowne_plaza_seattle_downtown ovation_towers fourth_and_blanchard_building renaissance_seattle_hotel w_hotel_seattle second_and_seneca_building norton_building coast_seattle_downtown block_b106 millennium_tower 1200_fifth 8th_olive the_watermark_tower exchange_building washington_athletic_club_building block_b122 hilton_motif_seattle park_place 5th_and_madison_condos harbor_steps_northeast_tower harbor_steps_southeast_tower four_seasons_seattle block_b140 tower_801_apartments the_tower_building'.split(' '));

let _data = null;
/** id -> house. Empty when the file is not there: the map's models stand in. */
export async function loadHouses() {
  if (_data) return _data;
  const r = await mapFile(URL_).catch(() => null), j = r && r.ok ? await r.json() : null, m = new Map();
  if (j) for (const [id, k, a, b, lv, name, parts] of j.houses) m.set(id, { id, k: j.kinds[k], a: j.stuffs[a], b: j.stuffs[b], lv, name, h: Math.max(...parts.map((p) => p[2])) * 0.02, parts: parts.map(([P, lo, hi, f]) => ({ R: Array.from({ length: P.length / 2 }, (_, i) => [P[i * 2] * 0.02, P[i * 2 + 1] * 0.02]), lo: lo * 0.02, hi: hi * 0.02, f })) });
  if (j) _data = m; // (did not come: asked for again)
  return m;
}

/** The sides of a plan: { l, x, z, ry, A, B: its ends, left and right from outside, f: 0 shut in, 1 open, 2 at a street, 3 the front, shops: hung there already } */
function sides(R, flags) {
  const s = turnOf(R) > 0, n = R.length;
  return R.map((p, i) => {
    const q = R[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1e-6, v = +(flags[i] || 1), nx = (s ? dz : -dz) / l, nz = (s ? -dx : dx) / l;
    return { l, x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: Math.atan2(nx, nz), nx, nz, A: s ? q : p, B: s ? p : q, f: v > 3 ? v - 3 : v, shops: v > 3 };
  });
}
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < (R[j][0] - R[i][0]) * (z - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
/** The box round a plan, along its longest side. */
function boxOf(R) {
  let L = 0, r = 0; R.forEach((p, i) => { const q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); } });
  const c = Math.cos(r), s = Math.sin(r); let a = 1e9, b = -1e9, e = 1e9, g = -1e9; for (const [x, z] of R) { const u = x * c - z * s, v = x * s + z * c; a = Math.min(a, u); b = Math.max(b, u); e = Math.min(e, v); g = Math.max(g, v); }
  const U = (a + b) / 2, V = (e + g) / 2; return { w: b - a, d: g - e, ry: r, x: U * c + V * s, z: -U * s + V * c };
}

/** One house. near: with everything on it; else what one sees of it from further off, and far: from across the city. at: its place on the map */
function make(o, near, at, far = false) {
  const a = new Skin(false), sd0 = hash(at.x * 3.17 + at.z), rnd = (i) => hash(sd0 * 977 + i * 13.7), K = o.k, H = o.h, sh = H / o.lv;
  const old = K === 'W' || K === 'O' || K === 'C', wall = o.id === 'kiro_tv' ? 'white' : WALL[K][o.a] || 'nGrey', blank = PLAIN[o.a] || 'conc', main = TONE[o.a] ?? 0xb3afa5, second = TONE[o.b] ?? 0xe4e2da, stone = old ? (o.a === 'cream' ? 0xe9e3d2 : 0xd6ccb6) : 0xcfcbc0, iron = METAL + 0x2a2c2e;

  // ---- the parts they are made of; x along a side, z out of it ----
  /** n storeys of a strip on a side from y0 to y1, from t0 to t1 of its length, k out of it. */
  const rows = (c, s, y0, y1, n, t0 = 0, t1 = 1, k = 0) => {
    if (y1 - y0 < 0.02) return;
    const m = TWO.test(c) || (far && s.f < 2 && n > 2) ? Math.max(1, Math.round(n / 2)) : Math.max(1, n), P = (t) => [s.A[0] + (s.B[0] - s.A[0]) * t + s.nx * k, s.A[1] + (s.B[1] - s.A[1]) * t + s.nz * k], [ax, az] = P(t0), [bx, bz] = P(t1), h = (y1 - y0) / m, plain = s.l * (t1 - t0) < (far ? 0.9 : 0.36);
    if (plain) { a.quad(main, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]); return; }
    for (let i = 0; i < m; i++) { const y = y0 + i * h; a.quad(c, [ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], Math.floor(rnd(i * 7 + s.x * 3 + s.z) * 8) * BAY); }
  };
  const on = (s, fn) => a.at(s.x, 0, s.z, s.ry, fn);
  /** A moulding along a side: h high, k out. */
  const strip = (c, s, y, h, k, ends = true) => a.at(s.x, y, s.z, s.ry, () => {
    const w = s.l / 2 + (ends ? k : 0); a.quad(c, [-w, 0, k], [w, 0, k], [w, h, k], [-w, h, k]); if (k > 0.07) a.quad(c, [-w, h, k], [w, h, k], [w, h, 0], [-w, h, 0]); if (near) a.quad(c, [-w, 0, 0], [w, 0, 0], [w, 0, k], [-w, 0, k]);
    if (near && ends && k > 0.07) a.quad(c, [w, 0, k], [w, 0, 0], [w, h, 0], [w, h, k]).quad(c, [-w, 0, 0], [-w, 0, k], [-w, h, k], [-w, h, 0]);
  });
  /** A pier or a bracket from k0 out to k: a front and two cheeks (foot: and its underside). */
  const pier = (c, w, h, k, x, y, foot = false, k0 = 0) => {
    const l = x - w / 2, r = x + w / 2; a.quad(c, [l, y, k], [r, y, k], [r, y + h, k], [l, y + h, k]); if (!near && k < 0.2) return; // (far off: its face)
    a.quad(c, [r, y, k], [r, y, k0], [r, y + h, k0], [r, y + h, k]).quad(c, [l, y, k0], [l, y, k], [l, y + h, k], [l, y + h, k0]);
    if (foot) a.quad(c, [l, y, k0], [r, y, k0], [r, y, k], [l, y, k]);
  };
  /** A slab out of the wall. */
  const shelf = (c, w, h, k, x, y) => { pier(c, w, h, k, x, y, true); a.quad(c, [x - w / 2, y + h, k], [x + w / 2, y + h, k], [x + w / 2, y + h, 0], [x - w / 2, y + h, 0]); };
  /** Its name, where it has one, no longer than `most` of the side. */
  const letters = (s, y, h, c, out = 0.05, most = 0.8) => { if (!near || !o.name) return; const g = Math.min(1, s.l * most / (o.name.length * h * 0.84)); if (h * g < 0.075) return; on(s, () => a.text(o.name, h * g, 0, y, out, 0, c, { thin: true, deep: 0.02 })); };
  /** Shops along a side: glazing between piers, a board, awnings or a canopy. */
  const shops = (s, G, c) => {
    rows('shops', s, 0.07, G - 0.24, 1);
    on(s, () => {
      const w = s.l / 2, n = Math.max(1, Math.round(s.l / (near ? 1.9 : 3.8))); if (near) a.quad(0x3a3a38, [-w, 0, 0.02], [w, 0, 0.02], [w, 0.09, 0.02], [-w, 0.09, 0.02]).quad(c, [-w, G - 0.26, 0.01], [w, G - 0.26, 0.01], [w, G, 0.01], [-w, G, 0.01]);
      for (let i = 0; i <= n; i++) pier(c, 0.13, G, 0.06, Math.max(-w + 0.065, Math.min(w - 0.065, -w + s.l * i / n)), 0);
      for (let i = 0; i < n; i++) {
        const x = -w + s.l * (i + 0.5) / n, W = s.l / n - 0.2, k = rnd(i + s.x);
        if (k < 0.42 && !far) { const e = pick([0x2f5a4a, 0x8a2a22, 0x23405f, 0xc98b2e, 0x2b2d2f, 0x6a2f4a], rnd(i * 3 + s.z)), y = G - 0.42; a.quad(e, [x - W / 2, y, 0.34], [x + W / 2, y, 0.34], [x + W / 2, y + 0.18, 0.02], [x - W / 2, y + 0.18, 0.02]).quad(e, [x - W / 2, y - 0.07, 0.34], [x + W / 2, y - 0.07, 0.34], [x + W / 2, y, 0.34], [x - W / 2, y, 0.34]); if (near) a.quad(e, [x + W / 2, y, 0.335], [x - W / 2, y, 0.335], [x - W / 2, y + 0.17, 0.015], [x + W / 2, y + 0.17, 0.015]); } else if (k < 0.72) shelf(iron, W, 0.05, 0.36, x, G - 0.3);
        if (near && k > 0.5) a.pane('door', 0.34, 0.72, x + (k > 0.75 ? W * 0.3 : -W * 0.3), 0.02, 0.012);
      }
    });
  };
  /** Steel stairs down a wall, storey by storey. */
  const escape = (s, x, y0, n) => on(s, () => {
    for (let k = 0; k < n; k++) {
      const y = y0 + k * sh; shelf(iron, 1.05, 0.022, 0.27, x, y);
      for (const [h, u] of [[0.17, 0.012], [0.09, 0.008]]) a.both(iron, [x - 0.52, y + h, 0.27], [x + 0.52, y + h, 0.27], [x + 0.52, y + h + u, 0.27], [x - 0.52, y + h + u, 0.27]);
      for (let i = 0; i <= 5; i++) { const X = x - 0.52 + i * 0.208; a.both(iron, [X, y, 0.27], [X + 0.012, y, 0.27], [X + 0.012, y + 0.18, 0.27], [X, y + 0.18, 0.27]); }
      for (const e of [-0.52, 0.52]) a.both(iron, [x + e, y + 0.16, 0], [x + e, y + 0.16, 0.27], [x + e, y + 0.18, 0.27], [x + e, y + 0.18, 0]);
      if (!k) continue; const e = k % 2 ? 1 : -1;
      for (const z of [0.1, 0.2]) a.both(iron, [x + e * 0.36, y - sh, z], [x + e * 0.4, y - sh, z], [x - e * 0.26, y, z], [x - e * 0.3, y, z]);
      for (let i = 1; i < 6; i++) { const t = i / 6, X = x + e * (0.38 - 0.66 * t), Y = y - sh + sh * t; a.quad(iron, [X - 0.04, Y, 0.2], [X + 0.04, Y, 0.2], [X + 0.04, Y, 0.1], [X - 0.04, Y, 0.1]); }
    }
  });
  /** A balcony: its slab, a panel all round, a rail on top. */
  const balcony = (x, y, w, k, c, rail) => {
    shelf(c, w, 0.045, k, x, y); const l = x - w / 2, r = x + w / 2, q = k - 0.015; a.both(rail, [l, y + 0.07, q], [r, y + 0.07, q], [r, y + 0.2, q], [l, y + 0.2, q]);
    for (const e of [l + 0.01, r - 0.01]) a.both(rail, [e, y + 0.07, 0], [e, y + 0.07, q], [e, y + 0.2, q], [e, y + 0.2, 0]); a.quad(iron, [l, y + 0.215, k], [r, y + 0.215, k], [r, y + 0.23, k], [l, y + 0.23, k]);
  };
  /** n places on a roof, r clear of its edge. */
  const spots = (R, n, r, i0 = 0) => {
    const X = R.map((p) => p[0]), Z = R.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), out = [];
    for (let i = 0; i < 40 && out.length < n; i++) { const x = x0 + (x1 - x0) * rnd(i * 2 + 101 + i0), z = z0 + (z1 - z0) * rnd(i * 2 + 102 + i0); if ([[0, 0], [r, r], [-r, r], [r, -r], [-r, -r], [r, 0], [-r, 0], [0, r], [0, -r]].every(([u, v]) => inside(R, x + u, z + v)) && out.every((p) => Math.hypot(p[0] - x, p[1] - z) > r * 2)) out.push([x, z]); }
    return out;
  };
  const top = (R, y, rimC, rimH, roof = 'gravel') => { if (!near && rimH) { a.prism(rimC, R, y, rimH, null).cap(roof, R, y + rimH); return; } a.cap(roof, R, y + 0.001); if (rimH) a.rim(rimC, R, y, rimH, 0.1); };
  /** What stands on a flat roof: the head of the stairs, chimneys, air plant. */
  const kit = (R, y, ry) => far || spots(R, near ? 4 : 1, 0.55).forEach(([x, z], i) => {
    const k = rnd(i + 40);
    if (!i) a.box(old ? blank : 0xd6d3ca, 0.75, 0.5, 0.95, x, y, z, ry, 0x6d6a63); else if (!near) a.box(0xa9aeb0, 0.6, 0.3, 0.5, x, y, z, ry);
    else if (old && k < 0.4) a.box(blank, 0.24, 0.62, 0.24, x, y, z, ry, 0x4a4640).box(0x8a5a40, 0.12, 0.14, 0.12, x, y + 0.62, z, ry);
    else if (k < 0.7) a.plant(x, y, z, 0.8, 0.5, 0.3, ry); else a.box(0x8d9294, 0.34, 0.12, 0.34, x, y, z, ry).limb(METAL + 0x9ba0a2, [x, y, z], [x, y + 0.6, z], 0.04, 0.04, 5);
  });

  const base = o.parts[0], S0 = sides(base.R, base.f), long = (l) => [...l].sort((p, r) => r.l - p.l)[0], front = S0.find((s) => s.f === 3) || long(S0.filter((s) => s.f > 1)) || long(S0), B = boxOf(base.R);

  // ---- wooden houses: under a gable, with a porch ----
  if (K === 'S') {
    const n = Math.max(1, Math.min(3, Math.round(H / 0.62))), e = Math.max(0.55, n * 0.6), turn = Math.abs(Math.cos(front.ry - B.ry)) < 0.7, w = turn ? B.d : B.w, l = turn ? B.w : B.d, ry = B.ry + (turn ? Math.PI / 2 : 0), away = Math.cos(front.ry - ry) < 0 ? Math.PI : 0, rise = Math.min(0.9, w * 0.42), h = (e - 0.1) / n;
    a.at(B.x, 0, B.z, ry + away, () => {
      const R = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]; a.prism(0x8f8b82, grow(R, 0.03), 0, 0.12, null);
      for (const s of sides(R, '1111')) for (let i = 0; i < n; i++) { const y = 0.1 + i * h; a.quad(wall, [s.A[0], y, s.A[1]], [s.B[0], y, s.B[1]], [s.B[0], y + h, s.B[1]], [s.A[0], y + h, s.A[1]], Math.floor(rnd(i + s.x) * 8) * BAY); }
      a.gable('slate', w, l, rise, 0, e, 0, 0, 0.12, { white: 'clapW', green: 'clapG', red: 'clapR', blue: 'clapS', grey: 'clapS' }[o.a] || 'clapC', near ? 0.05 : 0);
      a.pane('pair', 0.42, 0.36, 0, e + rise * 0.24, l / 2 + 0.012); a.box('brick', 0.2, rise + 0.3, 0.2, w * 0.22, e, -l * 0.2, 0, 0x4a4640);
      const pw = Math.min(w * 0.8, 1.6), z = l / 2; a.box(0x9a8a72, pw, 0.16, 0.42, 0, 0, z + 0.21, 0, 0x8d7a64).box('slate', pw + 0.1, 0.05, 0.52, 0, 0.72, z + 0.24, 0, 0x50555a); for (const u of [-1, 0.3, 1]) a.box(0xf1eee4, 0.06, 0.56, 0.06, u * (pw / 2 - 0.05), 0.16, z + 0.38);
      a.pane('wood', 0.28, 0.52, -pw * 0.2, 0.16, z + 0.02); if (near) { a.steps(0x9a958a, 0.5, 0.16, 0.26, 2, -pw * 0.2, z + 0.42); for (const u of [-1, 1]) a.bush(u * w * 0.42, 0, z + 0.2, 0.2); }
    });
    return a;
  }
  // ---- the piers' sheds ----
  if (K === 'P') {
    const L = Math.max(B.w, B.d), w = Math.min(B.w, B.d), e = H * 0.68, c = /56/.test(o.id) ? 'clapG' : /55/.test(o.id) ? 'clapN' : /70/.test(o.id) ? 'clapC' : 'clapA', m = Math.round(L / 1.5), number = /^pier_(\d+)/.exec(o.id);
    a.at(B.x, 0, B.z, B.ry + (B.w >= B.d ? Math.PI / 2 : 0), () => {
      a.prism(c, [[-w / 2, -L / 2], [w / 2, -L / 2], [w / 2, L / 2], [-w / 2, L / 2]], 0, e, null).gable('seam', w, L, H - e, 0, e, 0, 0, 0.16, c, 0.05);
      for (const s of [-1, 1]) {
        const x = s * (w / 2 + 0.012), ry = s * Math.PI / 2;
        for (let i = 0; i < m; i++) { const z = -L / 2 + L * (i + 0.5) / m; if (i % 3 === 1) a.pane('red', 0.8, 0.95, x, 0.02, z, ry); else a.pane('factory', 0.9, 0.55, x, 0.4, z, ry); a.pane('factory', 0.8, 0.3, x, e - 0.42, z, ry); }
        a.at(0, 0, s * L / 2, s > 0 ? 0 : Math.PI, () => { a.arch('factory', Math.min(1.8, w * 0.4), Math.min(1.7, e * 0.9), 0, 0.02, 0.014, 0, 8, 0.4); for (const u of [-1, 1]) a.pane('shop', w * 0.2, 0.8, u * w * 0.34, 0.1, 0.014); if (number) a.text('PIER ' + number[1], Math.min(0.5, w * 0.09), 0, e + (H - e) * 0.16, 0.03, 0, 0xf4efe2, { thin: true, deep: 0.02, bold: 0.12 }); });
      }
    });
    return a;
  }
  // ---- the Frye: low white walls, a covered way to its door ----
  if (K === 'X') {
    for (const p of o.parts) { const h = Math.min(p.hi, 1.5); a.prism('white', p.R, 0, h, null); top(p.R, h, 0xe9e8e2, 0.12); }
    const w = front.l;
    on(front, () => { a.box('white', w * 0.34, 1.9, 1.1, -w * 0.2, 0, -0.62, 0, 0xcfcdc6); shelf(0xf1f0ea, w * 0.5, 0.12, 0.5, w * 0.12, 1.02); for (let i = 0; i < 5; i++) a.box(0xf1f0ea, 0.09, 1.02, 0.09, -w * 0.1 + i * w * 0.11, 0, 0.42); a.pane('tall', 0.9, 0.92, w * 0.02, 0.03, 0.02); a.text('FRYE ART MUSEUM', 0.17, w * 0.14, 1.2, 0.02, 0, 0x33383a, { thin: true, deep: 0.02 }); });
    kit(base.R, Math.min(base.hi, 1.5), B.ry); return a;
  }

  o.parts.forEach((p, pi) => {
    const ss = pi ? sides(p.R, p.f) : S0, low = p.lo < 0.3, n = Math.max(1, Math.round((p.hi - p.lo) / sh)), last = p.hi > H - 0.1, big = B.w * B.d;
    let G = 0; // (the ground floor's height where there is one of its own)
    if (low && n > 1) G = Math.min({ N: 1.08, T: 1.2, O: 1.1, A: 1.15, H: 1.15, M: 0.62 }[K] || 0, p.hi * 0.45); else if (low && K !== 'B' && K !== 'G') G = Math.min(1.05, p.hi * 0.86);
    const y0 = p.lo + G, up = Math.max(0, n - (G ? 1 : 0)) || (p.hi - y0 > 0.2 ? 1 : 0), escapes = near && n > 2 && ((K === 'W' && rnd(11) < 0.7) || (K === 'O' && n > 3 && rnd(12) < 0.45)) ? ss.find((e) => e !== front && e.f === 2 && e.l > 2.4) || ss.find((e) => e !== front && e.f === 1 && e.l > 2.4) : null;
    for (const s of ss) {
      if (s.l < 0.02) continue; const st = s.f > 1, isF = s === front;
      if (K === 'B') { // (sheds: roller doors with their guards, high windows)
        rows(o.a === 'white' ? 'rib' : o.a === 'conc' || o.a === 'grey' ? 'conc' : blank, s, 0, p.hi, 1);
        if (s.f && s.l > 1.6) on(s, () => {
          const m = Math.max(1, Math.floor(s.l / 1.7)), dh = Math.min(1.05, p.hi * 0.6);
          for (let i = 0; i < m; i++) {
            const x = -s.l / 2 + s.l * (i + 0.5) / m, k = rnd(i * 5 + s.x);
            if (st && k < 0.62) { a.pane('roll', 0.95, dh, x, 0.03, 0.014); shelf(0x6d7174, 1.15, 0.05, 0.3, x, dh + 0.05); if (near) for (const e of [-1, 1]) pier(0xe0b030, 0.05, 0.3, 0.14, x + e * 0.54, 0, false, 0.08); } else if (st && k < 0.75) { a.pane('door', 0.36, 0.72, x, 0.02, 0.014); a.pane('sashDk', 0.3, 0.4, x + 0.46, 0.3, 0.014); }
            if (p.hi > 1.7) a.pane('factory', Math.min(1.3, s.l / m - 0.3), Math.min(0.55, p.hi * 0.24), x, p.hi - Math.min(0.8, p.hi * 0.36), 0.014);
          }
        });
        continue;
      }
      if (K === 'G') { rows(s.f || s.l > 1 ? 'park' : 'conc', s, 0, p.hi, n); if (isF) on(s, () => { a.quad(0x141516, [-0.8, 0.01, 0.02], [0.8, 0.01, 0.02], [0.8, 0.72, 0.02], [-0.8, 0.72, 0.02]); shelf(0xe0b030, 1.7, 0.12, 0.08, 0, 0.72); a.text('PARKING', 0.17, 0, 0.98, 0.05, 0, 0xf4efe2, { thin: true, deep: 0.02 }); }); continue; }
      if (!s.f && low && K !== 'T' && K !== 'A') { rows(blank, s, p.lo, p.hi, 1); continue; } // (shut in by its neighbour)

      // the wall over the ground floor
      if (up && K === 'N' && s.f && s.l > 3.2) { // (a new block: its face in lengths, every other one pushed out and in another colour)
        const m = Math.max(2, Math.round(s.l / (near ? 2.4 : far ? 6 : 4))), alt = LATE[o.b] || 'nWhite', off = rnd(3) < 0.5 ? 1 : 0, W = s.l / m;
        for (let i = 0; i < m; i++) {
          const odd = (i + off) % 2, k = odd && st ? 0.16 : 0, yb = k ? y0 + 0.06 : y0, x0 = -s.l / 2 + W * i, x1 = x0 + W, yt = p.hi + 0.16; rows(odd ? alt : wall, s, yb, p.hi, up, i / m, (i + 1) / m, k);
          if (k) on(s, () => a.quad(second, [x1, yb, k], [x1, yb, 0], [x1, yt, 0], [x1, yt, k]).quad(second, [x0, yb, 0], [x0, yb, k], [x0, yt, k], [x0, yt, 0]).quad(second, [x0, yb, 0], [x1, yb, 0], [x1, yb, k], [x0, yb, k]).quad(second, [x0, p.hi, k], [x1, p.hi, k], [x1, yt, k], [x0, yt, k]).quad(0x6d6a63, [x0, yt + 0.002, k], [x1, yt + 0.002, k], [x1, yt + 0.002, -0.1], [x0, yt + 0.002, -0.1]));
          else if (near && st && W > 1.5) on(s, () => { for (let j = 0; j < Math.min(9, up); j++) balcony(x0 + W / 2, y0 + (p.hi - y0) * j / up + 0.02, Math.min(1.5, W - 0.3), 0.26, 0xb9bab6, SHINY + 0xa9bcc4); });
        }
      } else if (up) rows(wall, s, y0, p.hi, up);

      // the ground floor
      if (G) {
        const c = K === 'O' ? (o.a === 'cream' || o.a === 'grey' ? 0xcfc7b4 : main) : K === 'N' ? (rnd(9) < 0.5 ? 0x8a8d8c : 0x6a4636) : 0x9a9c9a;
        if (!st || s.l < 0.9) rows(K === 'A' ? wall : K === 'O' || K === 'M' ? blank : 'conc', s, 0, y0, 1);
        else if (s.shops) rows(K === 'O' ? blank : 'conc', s, 0, y0, 1);
        else if (K === 'M') {
          rows(blank, s, 0, y0, 1);
          on(s, () => {
            const m = Math.max(1, Math.floor(s.l / 1.3)), off = rnd(5) < 0.5 ? 1 : 0;
            for (let i = 0; i < m; i++) {
              const x = -s.l / 2 + s.l * (i + 0.5) / m;
              if (isF && i === m >> 1) { a.pane('door', 0.5, 0.52, x, 0.02, 0.014); shelf(0xf1eee4, 1.1, 0.06, 0.42, x, 0.58); if (near) for (const e of [-1, 1]) pier(iron, 0.03, 0.58, 0.4, x + e * 0.48, 0, false, 0.37); } else if ((i + off) % 2) a.pane('roll', 0.85, 0.5, x, 0.02, 0.014); else a.pane('office', 0.8, 0.32, x, 0.18, 0.014);
            }
          });
        } else if (K === 'A' || K === 'H' || (K === 'T' && rnd(6) < 0.6)) {
          rows('cwC', s, 0.05, y0 - 0.1, 1); strip(K === 'H' ? second : 0x55595c, s, y0 - 0.12, 0.12, 0.05);
          on(s, () => { const m = Math.max(1, Math.round(s.l / 2.2)); for (let i = 0; i <= m; i++) pier(0xb9bab6, 0.16, y0 - 0.1, 0.07, Math.max(-s.l / 2 + 0.08, Math.min(s.l / 2 - 0.08, -s.l / 2 + s.l * i / m)), 0); });
        } else shops(s, y0, c);
        if (isF && !s.shops && K !== 'M') {
          const w = Math.min(0.6, s.l * 0.3), h = Math.min(0.78, y0 * 0.8), W = K === 'H' ? Math.min(3.2, s.l * 0.6) : Math.min(1.6, s.l * 0.4), y = Math.min(0.92, y0 * 0.86);
          on(s, () => { pier(K === 'O' ? stone : 0x2f3234, w + 0.14, h + 0.07, 0.075, 0, 0); a.pane(K === 'O' ? 'wood' : 'door', w, h, 0, 0.02, 0.08); shelf(K === 'H' ? second : iron, W, K === 'H' ? 0.16 : 0.06, K === 'H' ? 0.62 : 0.42, 0, y); if (K === 'H' && near) for (const e of [-1, 1]) a.box(second, 0.1, y, 0.1, e * (W / 2 - 0.1), 0, 0.5); });
        }
      }

      // mouldings, cornices, bays, stairs, balconies
      if (K === 'W' && low) {
        if (s.f) strip(o.a === 'cream' ? 0xb9b3a4 : 0x8f8b82, s, 0, 0.14, 0.03, near);
        if (st) {
          const y = p.hi - 0.16; strip(stone, s, sh, 0.05, 0.03, near); strip(stone, s, y, 0.08, 0.1); strip(stone, s, y + 0.08, 0.1, 0.2);
          if (near) on(s, () => { const m = Math.max(2, Math.round(s.l / 0.42)); for (let i = 0; i <= m; i++) pier(stone, 0.07, 0.14, 0.16, -s.l / 2 + 0.05 + (s.l - 0.1) * i / m, y - 0.08, true); });
        }
        if (isF) {
          const w = Math.min(0.52, s.l * 0.24), h = Math.min(0.72, sh * 1.1), W = Math.min(1.7, s.l * 0.4) / 2, yt = p.hi + 0.42;
          on(s, () => {
            pier(stone, w + 0.3, h + 0.26, 0.09, 0, 0); a.quad(stone, [-w / 2 - 0.15, h + 0.26, 0.09], [w / 2 + 0.15, h + 0.26, 0.09], [w / 2 + 0.15, h + 0.26, 0], [-w / 2 - 0.15, h + 0.26, 0]).arch('door', w, h + 0.06, 0, 0.1, 0.095, 0, near ? 8 : 5, 0.4);
            if (near) { a.steps(0xa9a497, w + 0.2, 0.1, 0.26, 2, 0, 0.09); for (const e of [-1, 1]) a.box('brick', 0.12, 0.26, 0.3, e * (w / 2 + 0.2), 0, 0.24, 0, stone).ball(GLOW + 0xfff0c8, 0.045, e * (w / 2 + 0.2), 0.32, 0.24, 5); }
            // (the parapet steps up over the door)
            a.quad(blank, [-W, p.hi, 0.03], [W, p.hi, 0.03], [W, yt, 0.03], [-W, yt, 0.03]).quad(blank, [W, p.hi, -0.13], [-W, p.hi, -0.13], [-W, yt, -0.13], [W, yt, -0.13]).quad(stone, [-W - 0.03, yt, 0.06], [W + 0.03, yt, 0.06], [W + 0.03, yt, -0.15], [-W - 0.03, yt, -0.15]).quad(stone, [-W - 0.03, yt - 0.06, 0.06], [W + 0.03, yt - 0.06, 0.06], [W + 0.03, yt, 0.06], [-W - 0.03, yt, 0.06]);
          });
          letters(s, h + 0.31, 0.13, 0x3a342c, 0.03, 0.34);
        }
        if (st && n > 2 && s.l > 3 && rnd(7) < 0.62 && !s.shops && (near || (isF && !far))) { // (bays, storey over storey)
          const m = s.l > 5.4 ? 2 : 1, W = Math.min(1.15, s.l * 0.22) / (m > 1 ? 1.1 : 1), yb = sh * 1.02, yt = p.hi - 0.24, h = (yt - yb) / (n - 1), c = rnd(8) < 0.5 ? 0xe4ddcc : main, k = 0.24;
          on(s, () => {
            for (const e of [-1, 1]) for (let i = 0; i < m; i++) {
              const x = e * s.l * (m > 1 ? 0.22 + i * 0.17 : 0.3), l = x - W / 2, r = x + W / 2;
              for (let j = 0; j < n - 1; j++) { const y = yb + j * h; a.quad(wall, [l, y, k], [r, y, k], [r, y + h, k], [l, y + h, k], BAY * (rnd(j + i) < 0.5 ? 0 : 2)); if (near) for (const z of [-1, 1]) a.pane('sash', 0.13, h * 0.5, x + z * (W / 2 + 0.006), y + h * 0.24, k / 2, z * Math.PI / 2); }
              a.quad(c, [r, yb, k], [r, yb, 0], [r, yt, 0], [r, yt, k]).quad(c, [l, yb, 0], [l, yb, k], [l, yt, k], [l, yt, 0]); if (!near) continue; shelf(stone, W + 0.08, 0.08, k + 0.05, x, yt); shelf(stone, W + 0.05, 0.06, k + 0.03, x, yb - 0.06);
            }
          });
        }
        if (s === escapes) escape(s, s.l * 0.12, sh + 0.04, n - 1);
      }
      if (K === 'O' || K === 'C') {
        if (st && s.l > 0.7) {
          const y = p.hi - 0.2, m = Math.max(1, Math.round(s.l / BAY)), c = o.a === 'cream' || o.a === 'grey' ? stone : main; if (G) strip(stone, s, y0 - 0.05, 0.09, 0.07); if (last || low) { strip(stone, s, y, 0.08, 0.1); strip(stone, s, y + 0.08, 0.13, 0.24); }
          on(s, () => { for (let i = 0; i <= m; i += near ? 1 : 3) pier(c, 0.11, y - y0, 0.055, Math.max(-s.l / 2 + 0.055, Math.min(s.l / 2 - 0.055, -s.l / 2 + s.l * i / m)), y0); if (near) for (let i = 0; i <= m; i++) pier(stone, 0.08, 0.15, 0.2, -s.l / 2 + 0.05 + (s.l - 0.1) * i / m, y - 0.07, true); });
          if (isF && G) letters(s, y0 + 0.02, 0.2, 0xe9dfc4, 0.09, 0.5);
        }
        if (K === 'C' && isF) on(s, () => { pier(stone, 1.3, Math.min(1.5, p.hi * 0.7), 0.12, 0, 0); a.arch('door', 0.7, Math.min(1, p.hi * 0.5), 0, 0.08, 0.125); if (near) a.steps(0xb1aca0, 1.5, 0.12, 0.36, 3, 0, 0.12); });
        if (s === escapes) escape(s, 0, y0 + 0.02, up);
      }
      if (K === 'M' && s.f && s.l > 2 && up) {
        strip(0xf1eee4, s, p.hi, 0.09, 0.14); const m = Math.min(near ? 3 : 1, Math.max(1, Math.round(s.l / 3.2))), h = (p.hi - y0) / up;
        if (st || s.l > 4) { if (near && rnd(14) < 0.75 && !s.shops) on(s, () => { const rail = pick([0x3a3d40, 0xe4e2da, second], rnd(15)); for (let j = 0; j < Math.min(12, up); j++) for (let i = 0; i < m; i++) balcony(-s.l / 2 + s.l * (i + 0.5) / m, y0 + h * j, Math.min(1.7, s.l / m - 0.5), 0.3, 0xd6d2c6, rail); }); else for (let j = 1; j < Math.min(9, up); j++) strip(0xd6d2c6, s, y0 + h * j - 0.02, 0.05, 0.05, false); }
        if (isF && st && s.l > 3.4) on(s, () => { const x = s.l / 2 - 0.5, yt = p.hi + 0.32; pier(second, 0.62, yt, 0.1, x, 0); a.quad(second, [x - 0.31, yt, 0.1], [x + 0.31, yt, 0.1], [x + 0.31, yt, 0], [x - 0.31, yt, 0]); if (o.name && near && o.name.length * 0.2 < p.hi - 0.5) a.text(o.name, 0.16, x, p.hi - 0.1, 0.11, 0, 0xf6f1e4, { thin: true, deep: 0.02, down: true }); });
      }
      if (K === 'N' && st) { strip(0x55595c, s, y0 - 0.02, 0.05, 0.04, false); if (isF && s.l > 2) letters(s, y0 - 0.2, 0.14, 0xf4efe2, 0.05, 0.6); }
      if (K === 'T' && up > 3 && s.f && s.l > 3) on(s, () => { // (fins up the face, a stack of balconies between them)
        const m = Math.max(1, Math.round(s.l / 4)); for (let i = 0; i <= m; i++) pier(second, 0.14, p.hi - y0 + (last ? 0.5 : 0), 0.12, Math.max(-s.l / 2 + 0.07, Math.min(s.l / 2 - 0.07, -s.l / 2 + s.l * i / m)), y0);
        if (near && st) for (let i = 0; i < m; i += 2) { const x = -s.l / 2 + s.l * (i + 0.5) / m, w = Math.min(1.7, s.l / m - 0.6); for (let j = 1; j < up; j++) { const y = y0 + (p.hi - y0) * j / up; shelf(0xd6d4cc, w, 0.05, 0.3, x, y); a.quad(SHINY + 0x9fb6be, [x - w / 2, y + 0.05, 0.29], [x + w / 2, y + 0.05, 0.29], [x + w / 2, y + 0.22, 0.29], [x - w / 2, y + 0.22, 0.29]); } }
      });
      if (K === 'A' && st && up && s.l > 1.5) {
        const glass = /^g/.test(wall); if (glass && near && rnd(17) < 0.7) on(s, () => { const m = Math.max(1, Math.round(s.l / BAY)), c = pick([0xd6d8d8, 0x3a3e41, 0xb0603a, second], rnd(18)); for (let i = 0; i <= m; i += m > 24 ? 2 : 1) pier(c, 0.035, p.hi - y0, 0.12, -s.l / 2 + s.l * i / m, y0); });
        if (last || low) strip(glass ? 0x55595c : main, s, p.hi, 0.12, 0.05); if (isF) letters(s, y0 - 0.33, 0.17, 0xf4f2ea, 0.09, 0.5);
      }
      if (K === 'H' && st && last) { strip(second, s, p.hi - 0.05, 0.22, 0.12); if (isF) letters(s, p.hi - 0.6, 0.34, 0xf6f2e6, 0.05, 0.66); }
    }

    // ---- the roof ----
    if (K === 'B') {
      const c = Math.cos(B.ry), v = Math.sin(B.ry), m = big > 12 ? Math.max(1, Math.min(5, Math.round(B.w / 2.6))) : 0; a.cap('ribG', p.R, p.hi - 0.06).rim(o.a === 'white' ? 0xcfd2d0 : main, p.R, p.hi - 0.06, 0.18, 0.08);
      for (let i = 0; i < m; i++) { const u = -B.w / 2 + B.w * (i + 0.5) / m, X = B.x + u * c, Z = B.z - u * v; if ([[0.5, 0], [-0.5, 0], [0, B.d * 0.3], [0, -B.d * 0.3]].every(([e, g]) => inside(p.R, X + e * c + g * v, Z - e * v + g * c))) a.gable(SHINY + 0x8fa8b0, 0.8, B.d * 0.6, 0.3, X, p.hi, Z, B.ry, 0.03, 0x8d9294, 0); }
      return;
    }
    if (K === 'G') {
      const cars = [0x7c8286, 0xa33a30, 0x35506e, 0xd6d5d0, 0x3a3d40], y = p.hi - 0.24, s = spots(p.R, 1, 0.6, 300)[0]; a.cap('conc', p.R, y).rim('conc', p.R, y, 0.24, 0.1);
      spots(p.R, near ? 9 : 4, 0.5).forEach(([x, z], i) => { if (!s || Math.hypot(x - s[0], z - s[1]) > 1.2) a.box(cars[i % 5], 0.42, 0.13, 0.95, x, y + 0.04, z, B.ry).box(0x23282c, 0.38, 0.12, 0.5, x, y + 0.17, z, B.ry); }); if (s) a.box('conc', 0.9, 0.75, 0.9, s[0], y, s[1], B.ry, 0x8f8b82);
      return;
    }
    top(p.R, p.hi, old ? (near ? blank : main) : K === 'N' ? 0x6f7274 : K === 'M' ? 0xe9e6db : K === 'A' ? 0x6a6f72 : second, K === 'M' ? 0.05 : old ? 0.24 : 0.16, old || K === 'M' ? 'gravel' : pick([0xc9c7c0, 0xb1afa8, 0x9a9994], rnd(20)));
    if (!last && o.parts.length > 1 && (pi || big < 60)) return;
    if (last && (K === 'T' || ((K === 'A' || K === 'H') && big > 14))) {
      const b = boxOf(p.R), t = spots(p.R, 1, Math.min(b.w, b.d) * 0.24)[0], h = K === 'T' ? 0.95 : 0.62;
      if (t) { a.box(K === 'T' ? 'conc' : 'ribG', b.w * 0.42, h, b.d * 0.42, t[0], p.hi, t[1], b.ry, 0x8f9290); if (near) { a.plant(t[0], p.hi + h, t[1], b.w * 0.25, b.d * 0.2, 0.24, b.ry); if (K === 'T') a.limb(METAL + 0xb9bcbe, [t[0], p.hi + h, t[1]], [t[0], p.hi + 2.2, t[1]], 0.03, 0.015, 4); } } else kit(p.R, p.hi, b.ry);
    } else kit(p.R, p.hi, B.ry);
    if (K === 'O' && near && n > 4 && rnd(22) < 0.4) { const t = spots(p.R, 1, 0.7, 500)[0]; if (t) { const [x, z] = t, y = p.hi; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.limb(iron, [x + u * 0.3, y, z + v * 0.3], [x + u * 0.26, y + 0.55, z + v * 0.26], 0.025, 0.025, 4); a.cyl('cedar', 0.42, 0.44, 0.85, 12, x, y + 0.55, z).lathe(0x4a4640, [[0.48, 0], [0.02, 0.3]], 12, x, y + 1.4, z); } }
    if (K === 'N' && near) for (const [x, z] of spots(p.R, 3, 0.6, 700)) a.box('sedum', 1.1, 0.08, 0.8, x, p.hi, z, B.ry, 'sedum');
  });
  if (!far && EXTRA[o.id]) EXTRA[o.id](a, S0, near);
  return a;
}

/** What a few of them have that no other has. a.at's frame is the plan's; S0: its sides; near: with everything on it. */
const flip = (g) => { const I = g.index.array, n = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const k = I[i]; I[i] = I[i + 1]; I[i + 1] = k; } for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; };
/** A television station's dish, r across its mouth, looking up to the south. */
const dish = (a, r, x, y, z, ry = 0.5) => { const g = () => new THREE.SphereGeometry(r * 1.25, 10, 3, 0, 6.2832, 0, 0.93), up = 2.3; a.limb(METAL + 0x9ba0a2, [x, y, z], [x, y + r * 0.9, z], 0.05, 0.04, 5); a.geo(0xd5d8d8, g(), x, y + r * 1.9, z, ry, up).geo(0xf2f3f1, flip(g()), x, y + r * 1.9, z, ry, up); const n = [Math.sin(ry) * Math.sin(up), Math.cos(up), Math.cos(ry) * Math.sin(up)], m = (k) => [x - n[0] * k, y + r * 1.9 - n[1] * k, z - n[2] * k]; a.limb(0x55595c, m(-r * 1.1), m(r * 0.2), 0.02, 0.03, 4); };
const EXTRA = {
  komo_plaza_west(a, S0, near) {
    const s = S0.reduce((b, e) => (e.nz - e.nx * 1.1 > b.nz - b.nx * 1.1 && e.nx < -0.3 && e.nz > 0.3 ? e : b), { nx: 0, nz: 0, l: 1, x: -2.2, z: 5.1, ry: -0.8 });
    a.at(s.x, 0, s.z, s.ry, () => { // (the news, on the corner of Fourth and Denny)
      a.box(0x1c1f22, 2.1, 1.34, 0.14, 0, 1.12, 0.09).box(GLOW + 0x2a5fa8, 1.96, 1.2, 0.02, 0, 1.19, 0.165).box(GLOW + 0x7fb8e8, 1.96, 0.42, 0.012, 0, 1.6, 0.172).box(GLOW + 0xc8202c, 1.96, 0.2, 0.012, 0, 1.24, 0.172);
      if (!near) return; a.text('NEWS', 0.3, -0.5, 1.62, 0.18, 0, GLOW + 0xffffff, { deep: 0.006, bold: 0.12 }).text('RAIN LATER', 0.12, 0, 1.275, 0.18, 0, GLOW + 0xffffff, { deep: 0.006 }); for (const [x, h] of [[0.2, 0.2], [0.34, 0.34], [0.46, 0.26], [0.6, 0.4], [0.74, 0.22], [0.86, 0.3]]) a.box(GLOW + 0x1c3f70, 0.1, h, 0.01, x, 1.46, 0.176);
    });
    const y = 3.12; a.cyl(0x8a8f92, 1.5, 1.5, 0.14, near ? 24 : 12, 0.6, y, 3.7).lathe(0xf4f2ea, [[1.18, 0.146], [1.06, 0.147]], near ? 24 : 12, 0.6, y, 3.7); for (const e of [-0.26, 0.26]) a.box(0xf4f2ea, 0.1, 0.012, 0.9, 0.6 + e, y + 0.14, 3.7); a.box(0xf4f2ea, 0.44, 0.012, 0.1, 0.6, y + 0.14, 3.7);
    for (const [x, z, r] of near ? [[-1.6, -4.6, 0.52], [-0.3, -5.2, 0.42], [0.8, -4.2, 0.6], [-1.7, -2.6, 0.36]] : [[0.4, -4.4, 0.6]]) dish(a, r, x, y, z);
  },
  kiro_tv(a, S0, near) {
    for (const s of S0) { // (white slabs, each window with round corners in a frame that stands out)
      if (s.l < 1.3 || s.f < 1) continue; const n = Math.max(1, Math.floor(s.l / 0.98)), W = s.l / n, w = Math.min(0.66, W - 0.24);
      a.at(s.x, 0, s.z, s.ry, () => { for (let i = 0; i < n; i++) for (const y of [0.3, 1.22, 2.14]) { const x = -s.l / 2 + W * (i + 0.5), h = 0.62, c = 0.15, l = x - w / 2, r = x + w / 2, k = 0.03, P = (e, g) => [[l - e + g, y - e], [r + e - g, y - e], [r + e, y - e + g], [r + e, y + h + e - g], [r + e - g, y + h + e], [l - e + g, y + h + e], [l - e, y + h + e - g], [l - e, y - e + g]].map(([u, v]) => [u, v]), G = P(0, c), F = P(0.09, c + 0.04), v = (q, z) => [q[0], q[1], z], glass = SHINY + 0x2a343a;
        a.quad(glass, v(G[7], k), v(G[2], k), v(G[3], k), v(G[6], k)).quad(glass, v(G[0], k), v(G[1], k), v(G[2], k), v(G[7], k)).quad(glass, v(G[6], k), v(G[3], k), v(G[4], k), v(G[5], k)); for (let j = 0; j < 8; j++) { const e = (j + 1) % 8; a.quad(0xf4f2ea, v(F[j], 0.075), v(F[e], 0.075), v(G[e], 0.075), v(G[j], 0.075)); if (near) a.quad(0xd2d0c8, v(F[j], 0), v(F[e], 0), v(F[e], 0.075), v(F[j], 0.075)); } } });
    }
    if (near) for (const [x, z, r] of [[1.6, -5.6, 0.5], [0.4, -4.6, 0.38]]) dish(a, r, x, 3.12, z);
  },
};
const _made = new Map();
/** The house as a model of the game's: { url, h: how high its box is, far: what stands for it far off, tris, tint: its rubble }. detail: 2 with everything on it, 1 plainer, 0 as from across the city. */
export function houseTemplate(K, o, at, detail) {
  const get = (d) => { const k = `proc:seattle/house/${o.id}:${d}`; let m = _made.get(k); if (!m) { const a = make(o, d > 1, at, !d), g = a.build(), b = new THREE.Box3().setFromObject(g); _made.set(k, m = { url: k, g, h: b.max.y - b.min.y, tris: a.tris }); } return m; };
  const far = get(0), m = detail ? get(detail) : far;
  if (!K.hasTemplate(m.url)) K.registerTemplate(m.url, m.g);
  return { url: m.url, h: m.h, far: far.g.children[0].geometry, tris: m.tris, tint: TONE[o.a] ?? 0xb3afa5 };
}
