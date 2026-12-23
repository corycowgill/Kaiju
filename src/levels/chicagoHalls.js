// Halls no model of the kit can stand for: the head of Navy Pier with its pavilions, and the Jardine water plant beside it.
// (Both were rows of brick walk-ups with fire escapes, out on the lake.) Each is a group about its own middle, w along x and
// d along z as on its lot; oneMesh.js puts them all in one draw.
import * as THREE from 'three';
import { LEVEL_KIT as LK } from './chicago.js';

const _tone = (c) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.shared = true; return m; };
let _T = null;
const tones = () => _T ||= {
  brick: _tone(0x6f4336), stone: _tone(0xc9bea6), white: _tone(0xc9c8c2), concrete: _tone(0x9c978c), roof: _tone(0x6f6c66), gravel: _tone(0x8f8a7e),
  glass: _tone(0x2c4150), sky: _tone(0x7d9aa8), dark: _tone(0x15181b), copper: _tone(0x5b8f7b), steel: _tone(0x6d747a), door: _tone(0x3b4a57),
};
/** A row of n uprights (or panes) along x or z. */
const row = (m, mat, n, from, to, at, y, [a, h, b], along = 'x') => {
  for (let i = 0; i <= n; i++) { const u = from + (to - from) * i / n; if (along === 'x') m.box(mat, a, h, b, u, y, at); else m.box(mat, b, h, a, at, y, u); }
};
/** A roof's surface at y: the top of a block a unit thick (a thin sheet cast its shadow on itself, in stripes). */
const deck = (m, mat, w, d, x, y) => m.box(mat, w, 1, d, x, y - 1, 0);
/** Half a barrel lying along x, its flat side at y. */
const vault = (m, mat, rib, r, len, x, y, z) => {
  m.add(mat, new THREE.CylinderGeometry(r, r, len, 18, 1, false, 0, Math.PI), x, y, z, 0, 0, Math.PI / 2);
  const n = Math.max(2, Math.round(len / 1.3));
  for (let i = 0; i <= n; i++) m.add(rib, new THREE.TorusGeometry(r + 0.02, 0.06, 4, 16, Math.PI), x - len / 2 + len * i / n, y, z, Math.PI / 2);
  for (const a of [0.25, 0.5, 0.75]) m.box(rib, len, 0.07, 0.07, x, y + Math.sin(a * Math.PI) * r, z + Math.cos(a * Math.PI) * r);
};
const pavilion = (w, d, h) => {
  const m = new LK.Massing(), T = tones();
  m.box(T.glass, w * 0.94, h * 0.86, d * 0.92); m.box(T.concrete, w * 0.97, 0.16, d * 0.96);
  row(m, T.white, Math.max(2, Math.round(w / 1.2)), -w * 0.47, w * 0.47, d * 0.46, 0, [0.09, h * 0.86, 0.12]); row(m, T.white, Math.max(2, Math.round(w / 1.2)), -w * 0.47, w * 0.47, -d * 0.46, 0, [0.09, h * 0.86, 0.12]);
  row(m, T.white, Math.max(1, Math.round(d / 1.2)), -d * 0.46, d * 0.46, w * 0.47, 0, [0.09, h * 0.86, 0.12], 'z'); row(m, T.white, Math.max(1, Math.round(d / 1.2)), -d * 0.46, d * 0.46, -w * 0.47, 0, [0.09, h * 0.86, 0.12], 'z');
  m.box(T.white, w, h * 0.1, d, 0, h * 0.86);
  if (w > 8) m.box(T.sky, w * 0.55, h * 0.16, d * 0.4, 0, h * 0.95);
  return m.build();
};

const HALLS = {
  /** The headhouse, two towers of 1916 over three arches, and the glass halls of the pavilion behind it. */
  b587(w, d, h) {
    const m = new LK.Massing(), T = tones(), x0 = -w / 2, D = d * 0.94, H = 3;
    m.box(T.brick, 4.6, H, D, x0 + 2.5); m.box(T.stone, 4.72, 0.3, D + 0.12, x0 + 2.5); m.box(T.stone, 4.8, 0.2, D + 0.2, x0 + 2.5, H - 0.1); deck(m, T.roof, 4.3, D - 0.3, x0 + 2.5, H + 0.16);
    for (const z of [-2, 0, 2]) {
      m.box(T.stone, 0.1, 1.35, 1.36, x0 + 0.19, 0.2, z); m.add(T.stone, new THREE.CylinderGeometry(0.68, 0.68, 0.1, 16), x0 + 0.19, 1.55, z, 0, 0, Math.PI / 2);
      m.box(T.glass, 0.1, 1.35, 1.06, x0 + 0.15, 0.2, z); m.add(T.glass, new THREE.CylinderGeometry(0.53, 0.53, 0.1, 16), x0 + 0.15, 1.55, z, 0, 0, Math.PI / 2);
    }
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { // (the front either side of the arches: brick piers, tall windows and a row of small ones over them)
      const z = e * (3.35 + i * (D / 2 - 3.5) / 4.4);
      m.box(T.brick, 0.14, H - 0.4, 0.22, x0 + 0.17, 0.3, z - e * 0.42);
      m.box(T.stone, 0.06, 0.08, 0.62, x0 + 0.18, 0.62, z); m.box(T.glass, 0.06, 0.95, 0.5, x0 + 0.18, 0.7, z); m.box(T.stone, 0.06, 0.08, 0.62, x0 + 0.18, 1.65, z);
      m.box(T.glass, 0.06, 0.5, 0.5, x0 + 0.18, 2.05, z);
    }
    for (const e of [-1, 1]) m.box(T.stone, 0.08, 0.1, D / 2 - 2.8, x0 + 0.17, 1.86, e * (D / 2 + 2.8) / 2); m.box(T.stone, 0.1, 0.42, 3.4, x0 + 0.17, 2.36);
    for (const e of [-1, 1]) {
      for (const y of [0.55, 1.75]) for (let i = 0; i < 6; i++) if (i > 1 || y > 1) m.box(T.glass, 0.45, 0.7, 0.06, x0 + 0.75 + i * 0.7, y, e * (D / 2 + 0.01));
      const z = e * D * 0.36, x = x0 + 1.5; // (the towers)
      m.box(T.brick, 2.3, 5.7, 2.3, x, 0, z); m.box(T.stone, 2.42, 0.18, 2.42, x, 4.1, z); m.box(T.stone, 2.6, 0.22, 2.6, x, 5.7, z);
      for (const [ox, oz, a, b] of [[-1.16, 0, 0.06, 0.5], [1.16, 0, 0.06, 0.5], [0, -1.16, 0.5, 0.06], [0, 1.16, 0.5, 0.06]]) for (const s of [-0.45, 0.45]) m.box(T.dark, a, 0.95, b, x + ox + (ox ? 0 : s), 4.45, z + oz + (oz ? 0 : s));
      for (const y of [1.0, 2.6]) m.box(T.glass, 0.06, 0.8, 0.5, x - 1.16, y, z);
      m.add(T.copper, new THREE.CylinderGeometry(0.02, 1.75, 1.25, 4), x, 6.54, z, Math.PI / 4); m.cyl(T.steel, 0.03, 0.05, 1.1, 5, x, 7.1, z);
    }
    const L = w - 5.1, x = x0 + 4.9 + L / 2;
    m.box(T.glass, L, h * 0.88, D * 0.95, x); m.box(T.white, L, h * 0.14, D * 0.98, x, h * 0.86); m.box(T.white, L, 0.1, D * 0.965, x, h * 0.45); m.box(T.concrete, L, 0.18, D * 0.97, x);
    for (const e of [-1, 1]) row(m, T.white, Math.round(L / 1.4), x - L / 2, x + L / 2, e * D * 0.477, 0, [0.12, h * 0.9, 0.12]);
    row(m, T.white, 9, -D * 0.475, D * 0.475, x + L / 2, 0, [0.12, h * 0.9, 0.12], 'z');
    vault(m, T.sky, T.white, D * 0.2, L * 0.62, x + L * 0.12, h, D * 0.2);
    for (let i = 0; i < 4; i++) m.box(T.sky, 2.6, 0.32, 2.4, x - L * 0.36 + i * L * 0.24, h, -D * 0.24);
    return m.build();
  },
  gap_93: pavilion, gap_245: pavilion, gap_316: pavilion, gap_318: pavilion, gap_319: pavilion,
  /** The garage behind the wheel: open decks. */
  b589_p2(w, d, h) {
    const m = new LK.Massing(), T = tones();
    m.box(T.dark, w * 0.95, h * 0.96, d * 0.95);
    for (let k = 0; k < 4; k++) m.box(T.concrete, w, h * 0.13, d, 0, k * h * 0.29);
    for (const e of [-1, 1]) { row(m, T.concrete, 6, -w / 2 + 0.15, w / 2 - 0.15, e * (d / 2 - 0.12), 0, [0.24, h, 0.2]); row(m, T.concrete, 6, -d / 2 + 0.15, d / 2 - 0.15, e * (w / 2 - 0.12), 0, [0.24, h, 0.2], 'z'); }
    deck(m, T.gravel, w * 0.96, d * 0.96, 0, h + 0.05); m.box(T.brick, 1.8, 1.0, 1.8, w * 0.36, h, d * 0.34); m.box(T.brick, 1.8, 1.0, 1.8, -w * 0.36, h, -d * 0.34);
    return m.build();
  },
  /** The Shakespeare theatre: a lobby all glass toward the south dock, the stage house over it. */
  b589_p3(w, d, h) {
    const m = new LK.Massing(), T = tones();
    m.box(T.glass, w, h * 0.92, d); m.box(T.white, w * 1.01, h * 0.12, d * 1.06, 0, h * 0.9); m.box(T.white, w * 1.005, 0.12, d * 1.02, 0, h * 0.45);
    for (const e of [-1, 1]) row(m, T.white, 12, -w / 2, w / 2, e * d / 2, 0, [0.08, h * 0.92, 0.1]);
    m.box(T.brick, w * 0.42, h * 1.75, d * 0.8, w * 0.12, 0, -d * 0.06); m.box(T.stone, w * 0.43, 0.16, d * 0.83, w * 0.12, h * 1.75, -d * 0.06);
    return m.build();
  },
  b589_p0(w, d, h) {
    const m = new LK.Massing(), T = tones(), n = Math.round(w / 2.6);
    m.box(T.steel, w, h * 0.9, d); m.box(T.roof, w * 1.01, 0.16, d * 1.03, 0, h * 0.9); m.box(T.concrete, w * 1.005, 0.3, d * 1.01);
    for (let i = 0; i < n; i++) m.box(T.door, 1.5, h * 0.55, 0.06, -w / 2 + (i + 0.5) * w / n, 0.2, -d / 2 - 0.01);
    return m.build();
  },
  /** The filter house: a quarter of a mile of pale stone two storeys high, its roof in rows of monitors. */
  b501(w, d, h) {
    const m = new LK.Massing(), T = tones(), W = w * 0.985, D = d * 0.96;
    m.box(T.stone, W, h, D); m.box(T.concrete, W + 0.12, 0.35, D + 0.12); deck(m, T.gravel, W - 0.5, D - 0.5, 0, h + 0.05);
    for (const e of [-1, 1]) { m.box(T.stone, W + 0.2, 0.3, 0.3, 0, h - 0.05, e * D / 2); m.box(T.stone, 0.3, 0.3, D + 0.2, e * W / 2, h - 0.05, 0); }
    for (const e of [-1, 1]) {
      m.box(T.glass, W - 1.2, h * 0.5, 0.06, 0, h * 0.28, e * D / 2); m.box(T.glass, 0.06, h * 0.5, D - 1.2, e * W / 2, h * 0.28, 0);
      row(m, T.stone, Math.round(W / 1.9), -W / 2 + 0.3, W / 2 - 0.3, e * D / 2, 0, [0.5, h * 0.97, 0.26]); row(m, T.stone, Math.round(D / 1.9), -D / 2 + 0.3, D / 2 - 0.3, e * W / 2, 0, [0.5, h * 0.97, 0.26], 'z');
    }
    for (let i = 0; i < 12; i++) for (const z of [-0.36, -0.12, 0.12, 0.36]) {
      const x = -W / 2 + (i + 0.5) * W / 12; if (Math.abs(x) < W * 0.1) continue;
      m.box(T.sky, W / 12 * 0.62, 0.42, D * 0.1, x, h, D * z); m.box(T.concrete, W / 12 * 0.66, 0.12, D * 0.11, x, h, D * z);
    }
    m.box(T.stone, W * 0.15, h * 1.75, D * 0.8); m.box(T.concrete, W * 0.155, 0.18, D * 0.82, 0, h * 1.75); m.box(T.steel, 3, 0.8, 4, 0, h * 1.8, -D * 0.1);
    for (const e of [-1, 1]) m.box(T.glass, 0.06, h * 0.4, D * 0.7, e * W * 0.075, h * 1.2, 0);
    return m.build();
  },
  /** Its offices on the harbour side. */
  gap_105(w, d, h) {
    const m = new LK.Massing(), T = tones(), n = Math.round(w / 1.25);
    m.box(T.stone, w, h, d); m.box(T.concrete, w + 0.1, 0.3, d + 0.1); m.box(T.stone, w + 0.16, 0.2, d + 0.16, 0, h - 0.1); deck(m, T.gravel, w - 0.4, d - 0.4, 0, h + 0.13); m.box(T.concrete, 3, 0.7, 2.4, w * 0.2, h);
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) m.box(T.glass, 0.62, h * 0.7, 0.06, -w / 2 + (i + 0.5) * w / n, h * 0.14, e * (d / 2 + 0.005));
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) m.box(T.glass, 0.06, h * 0.7, 0.62, e * (w / 2 + 0.005), h * 0.14, -d / 2 + (i + 0.5) * d / 6);
    return m.build();
  },
};
/** The hall for this lot, or null. */
export function chicagoHall(o) { return HALLS[o.id] ? HALLS[o.id](o.w, o.d, o.h) : null; }
