// New York's own building set: one material for every landmark that is built here in code (nycLincoln.js, nycTheatres.js,
// nycHighLine.js, nycRockefeller.js, nycTowers.js, nycCivic.js). Its picture is drawn once at load: a strip of plain colours, an
// alphabet in several inks for the names on the houses, and forty-odd wall patterns (ashlar, brick with its windows, curtain
// walls, theatre doors, planking, planting ..) with relief, gloss and light of their own. So a building of any size is one
// draw, and all of them share one shader that the city has anyway. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Paint, quads, unbury } from './museumCampus.js';
import { Trodden } from './grantPark.js';
import { OneMesh } from './oneMesh.js';
import { isMobile } from '../quality.js';

export const S = 0.2;
/** The street grid's turn: a house's own +x runs along the cross streets toward the East River, its +z down town. */
export const GRID = -0.505;
/** Local (u, v) of something standing at (x, z), turned by r, on the map. */
export const world = (x, z, r, u, v) => [x + u * Math.cos(r) + v * Math.sin(r), z - u * Math.sin(r) + v * Math.cos(r)];
/** ...and back. */
export const local = (x, z, r, X, Z) => { const dx = X - x, dz = Z - z, c = Math.cos(r), s = Math.sin(r); return [dx * c - dz * s, dx * s + dz * c]; };
/** A repeatable random from a number. */
export const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A few of a kind, spread over the map and drawn as one (boats, buses, cabins, cranes): drawn while one of them is in the picture and near
 *  enough to be made out, and not otherwise. r: how far one of them reaches, far: how far off it is seen from the ground (from higher up, farther). */
export function fewSeen(c, im, r, far) {
  let G = c.scene.userData.few;
  if (!G) {
    G = c.scene.userData.few = []; const P = new THREE.Matrix4(), F = new THREE.Frustum(), B = new THREE.Sphere();
    c.K.onCamera(c.scene, (camera) => {
      const e = camera.matrixWorld.elements, x = e[12], z = e[14], up = Math.max(0, e[13] - 12) * 5; F.setFromProjectionMatrix(P.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const g of G) {
        const m = g.im.instanceMatrix.array, d2 = (g.far + up) ** 2; let on = false; B.radius = g.r;
        for (let i = 0; i < g.im.count && !on; i++) { const o = i * 16; if ((m[o + 12] - x) ** 2 + (m[o + 14] - z) ** 2 < d2 && m[o + 5]) { B.center.set(m[o + 12], m[o + 13], m[o + 14]); on = F.intersectsSphere(B); } }
        g.im.visible = on;
      }
    });
  }
  G.push({ im, r, far });
}

// ---- the picture ----
const N = 2048, T = 256, TOP = 512, GLY = 40, ROW = 64;
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'&-:!?$/*+()|";
const WIDE = { I: 0.42, J: 0.8, L: 0.82, M: 1.2, W: 1.3, ' ': 0.45, '.': 0.4, ',': 0.4, "'": 0.35, ':': 0.4, '!': 0.45, '-': 0.6, '|': 0.4, '/': 0.6, '(': 0.5, ')': 0.5, 1: 0.7 };
/** The inks: [ground, letter, how far the ground glows, the letter]. */
const INKS = {
  lit: [0xfff3da, 0x15120e, 0.75, 0], red: [0xa3161c, 0xfff4e6, 0.12, 0.7], gold: [0x15120f, 0xf0c25a, 0, 0.6], blue: [0x15305e, 0xf6f8ff, 0.05, 0.6],
  stone: [0xcdc3ae, 0x5c5446, 0, 0], dark: [0x23262a, 0xf0ede4, 0, 0.25], neon: [0x17110f, 0xff4a32, 0, 1],
};
const LOOKS = { // colours that are more than a colour: [colour, roughness, metal, light]
  glass: [0x4c6676, 0.16, 0.35, 0], dark: [0x22282c, 0.2, 0.3, 0], gold: [0xdba63a, 0.3, 0.55, 0], bronze: [0x5d4a35, 0.45, 0.35, 0], brass: [0xb08d4a, 0.35, 0.5, 0], verdigris: [0x5f8f7c, 0.7, 0.1, 0],
  steel: [0xb4bbc0, 0.35, 0.4, 0], chrome: [0xd5dade, 0.18, 0.7, 0], iron: [0x2b3134, 0.55, 0.3, 0], warm: [0xffe2b0, 0.5, 0, 0.9], white: [0xf2efe6, 0.6, 0, 0], cream: [0xfff3da, 0.5, 0, 0.75], screenblue: [0x1c46e0, 0.4, 0, 0.85], screenpink: [0xe0287c, 0.4, 0, 0.85], screenamber: [0xf08a1c, 0.4, 0, 0.85], neon: [0xff4128, 0.5, 0, 1], neonblue: [0x58b4ff, 0.5, 0, 1], bulb: [0xfff0cc, 0.4, 0, 1], water: [0x2c4a52, 0.08, 0.3, 0],
  redglow: [0xf02a26, 0.25, 0, 0.8], redrise: [0xa80f16, 0.25, 0, 0.55], neonblue: [0x3a7bff, 0.4, 0, 1], neonwhite: [0xffffff, 0.4, 0, 0.9], neonred: [0xff2a2a, 0.4, 0, 1],
  frit: [0xe3eaec, 0.24, 0.12, 0.05], fritmid: [0xb7c7ce, 0.2, 0.2, 0.02], glasslt: [0x86a2b0, 0.14, 0.3, 0],
};
let _skin = null, _at = null, _cells = null, _tiles = null, _k = 1, _tex = null;
const css = (c, k = 1) => `rgb(${Math.min(255, Math.round((c >> 16 & 255) * k))},${Math.min(255, Math.round((c >> 8 & 255) * k))},${Math.min(255, Math.round((c & 255) * k))})`;
const grey = (v) => { const g = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${g},${g},${g})`; };

/** What draws a pattern: on the colour, the relief, the gloss and the light at once. 256 to a side. */
class Pen {
  constructor(ctx, x, y) { this.c = ctx; this.x = x; this.y = y; this.seed = x * 7 + y * 13 + 1; }
  rand() { return rnd(this.seed++); }
  /** o: h relief 0..255 (128: the wall's own face), r roughness, m metal, e light. */
  box(x, y, w, h, c, o = {}) {
    const [C, H, R, E] = this.c, X = this.x + x, Y = this.y + y;
    if (c !== null) { C.fillStyle = css(c); C.fillRect(X, Y, w, h); }
    if (o.h !== undefined) { H.fillStyle = grey(o.h); H.fillRect(X, Y, w, h); }
    if (o.r !== undefined || o.m !== undefined) { R.fillStyle = `rgb(0,${Math.round((o.r ?? 0.8) * 255)},${Math.round((o.m || 0) * 255)})`; R.fillRect(X, Y, w, h); }
    if (o.e !== undefined) { E.fillStyle = css(c, o.e); E.fillRect(X, Y, w, h); }
    return this;
  }
  all(c, o = {}) { return this.box(0, 0, T, T, c, { h: 128, r: 0.85, m: 0, e: 0, ...o }); }
  /** A veil of light or dark over a part: soiling, a pane's sky. */
  veil(x, y, w, h, c, a) { const C = this.c[0]; C.globalAlpha = a; C.fillStyle = css(c); C.fillRect(this.x + x, this.y + y, w, h); C.globalAlpha = 1; return this; }
  grain(n, a = 0.05, s = 6) { for (let i = 0; i < n; i++) { const w = 1 + this.rand() * s; this.veil(this.rand() * (T - w), this.rand() * (T - w), w, 1 + this.rand() * s, this.rand() < 0.5 ? 0 : 0xffffff, a * this.rand()); } return this; }
  disc(x, y, r, c, o = {}) {
    const [C, H, , E] = this.c, on = (k, s) => { k.fillStyle = s; k.beginPath(); k.arc(this.x + x, this.y + y, r, 0, Math.PI * 2); k.fill(); };
    on(C, css(c)); if (o.h !== undefined) on(H, grey(o.h)); if (o.e !== undefined) on(E, css(c, o.e));
    return this;
  }
  /** Courses of cut stone (or brick): n courses, m stones in each. */
  courses(n, m, c, joint, vary, o = {}) {
    const h = T / n, w = T / m, g = o.gap ?? 2;
    this.box(0, 0, T, T, joint, { h: 96 });
    for (let j = 0; j < n; j++) for (let i = -1; i <= m; i++) {
      const x0 = Math.max(0, i * w + (j % 2 ? w / 2 : 0)), x1 = Math.min(T, (i + 1) * w + (j % 2 ? w / 2 : 0) - g);
      if (x1 <= x0 + 1) continue;
      const k = 1 + (rnd((i + m) % m * 17 + j * 131 + this.x + this.y * 3) - 0.5) * vary, q = (a) => Math.min(255, Math.round(a * k));
      this.box(x0, j * h, x1 - x0, h - g, q(c >> 16 & 255) << 16 | q(c >> 8 & 255) << 8 | q(c & 255), { h: 128 + (rnd(i * 7 + j * 3) - 0.5) * (o.rough || 6) });
    }
    return this;
  }
  /** Four by four windows in a wall: w, h of each, its frame, sill and head. */
  windows(w, h, o = {}) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32 - w / 2, y = j * 64 + (o.y ?? 34) - h / 2;
      if (o.head) this.box(x - 3, y - 7, w + 6, 6, o.head, { h: 150 });
      if (o.sill !== 0) this.box(x - 4, y + h, w + 8, 5, o.sill || o.head || 0xb8b0a0, { h: 165 });
      this.box(x - 2, y - 2, w + 4, h + 4, o.frame || 0x4a4a46, { h: 90 });
      this.pane(x, y, w, h, o.glass || 0x2c3a44);
      if (o.bars !== 0) { this.box(x, y + h / 2 - 1.5, w, 3, o.frame || 0x6a6a64, { h: 104 }); if (o.bars === 2) this.box(x + w / 2 - 1, y, 2, h, o.frame || 0x6a6a64, { h: 104 }); }
      if (this.rand() < 0.45) this.box(x, y, w, h * (0.15 + 0.4 * this.rand()), 0x9a958a, { r: 0.6, m: 0 }); // (a blind, let down)
    }
    return this;
  }
  /** Glass with some sky in it. */
  pane(x, y, w, h, c, o = {}) {
    const k = 0.82 + this.rand() * 0.36, q = (a) => Math.min(255, Math.round(a * k));
    this.box(x, y, w, h, q(c >> 16 & 255) << 16 | q(c >> 8 & 255) << 8 | q(c & 255), { h: o.h ?? 78, r: o.r ?? 0.14, m: o.m ?? 0.3, e: 0 });
    return this.veil(x, y, w, h * 0.45, 0xcfe0ea, o.sky ?? 0.1);
  }
}

/** The patterns, each [name, metres across, metres high, bays, storeys, what draws it] (bays 0: it runs on, cut anywhere). */
const PATTERNS = [
  ['ashlar', 9, 9, 0, 0, (p) => p.all(0xcfc5af).courses(8, 3, 0xd0c6b0, 0xa89e8a, 0.13).grain(260, 0.06)],
  ['travertine', 12, 12, 0, 0, (p) => { p.all(0xe3dccb).courses(4, 3, 0xe4ddcd, 0xc3baa6, 0.07, { gap: 1.5, rough: 3 }); for (let i = 0; i < 260; i++) p.veil(p.rand() * 236, p.rand() * 254, 8 + p.rand() * 20, 1, p.rand() < 0.6 ? 0xa89a7e : 0xffffff, 0.16); }],
  ['granite', 9, 9, 0, 0, (p) => p.all(0x94897f, { r: 0.6 }).courses(6, 3, 0x978c82, 0x6d645c, 0.12).grain(500, 0.09, 3)],
  ['greystone', 12, 12, 0, 0, (p) => p.all(0x77777a, { r: 0.6 }).courses(6, 3, 0x7a7a7d, 0x55565a, 0.1).grain(500, 0.1, 3)],
  ['brick', 4, 4, 0, 0, (p) => p.all(0x80503f, { r: 0.95 }).courses(32, 10, 0x815242, 0x857872, 0.34, { gap: 1.2 }).grain(200, 0.08, 14)],
  ['buff', 4, 4, 0, 0, (p) => p.all(0xb79d78, { r: 0.95 }).courses(32, 10, 0xb99f7a, 0x9a8a70, 0.24, { gap: 1.2 }).grain(200, 0.07, 14)],
  ['limewin', 12, 15, 4, 4, (p) => p.all(0xcfc4ae).courses(16, 4, 0xd0c5af, 0xb3a994, 0.08, { gap: 1.2, rough: 3 }).windows(27, 40, { frame: 0x57534a, sill: 0xdcd2be }).grain(160, 0.05)],
  ['brickwin', 12, 14, 4, 4, (p) => p.all(0x8a4c3c).grain(300, 0.07, 6).windows(26, 38, { frame: 0xb5ada0, head: 0xc6baa4, sill: 0xc6baa4 }).grain(120, 0.06)],
  ['buffwin', 12, 14, 4, 4, (p) => p.all(0xb59b76).grain(300, 0.06, 6).windows(27, 38, { frame: 0x4c5148, head: 0xd6c9ae, sill: 0xd6c9ae }).grain(120, 0.06)],
  ['whitewin', 14, 13, 4, 4, (p) => p.all(0xd8d3c6).courses(64, 16, 0xdad5c8, 0xc2bdb0, 0.08, { gap: 0.8 }).windows(40, 32, { frame: 0x7c8184, sill: 0xbfbab0, bars: 2 }).grain(120, 0.05)],
  ['ribwin', 11, 15, 4, 4, (p) => { p.all(0xcdc2ab).courses(16, 8, 0xcfc4ad, 0xb5ab96, 0.07, { gap: 1, rough: 3 }); for (let i = 0; i < 4; i++) { p.box(i * 64 + 16, 0, 32, T, 0x6d6f6c, { h: 92, r: 0.5, m: 0.2 }); for (let j = 0; j < 4; j++) { p.pane(i * 64 + 18, j * 64 + 14, 28, 44, 0x2b3942); p.box(i * 64 + 18, j * 64 + 35, 28, 2, 0x8b8a82, { h: 100 }); p.box(i * 64 + 22, j * 64 + 1, 20, 9, 0x84857f, { h: 112 }); } } p.grain(120, 0.05); }],
  ['curtain', 6, 16, 4, 4, (p) => { p.all(0x4a6373, { r: 0.2, m: 0.3 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { p.pane(i * 64, j * 64, 64, 48, 0x587789, { sky: 0.16 }); p.pane(i * 64, j * 64 + 48, 64, 16, 0x3e5665, { r: 0.3 }); } for (let i = 0; i < 4; i++) p.box(i * 64, 0, 3, T, 0x9fb0b9, { h: 160, r: 0.35, m: 0.4 }); for (let j = 0; j < 4; j++) p.box(0, j * 64 + 47, T, 2, 0x8fa1ab, { h: 150, r: 0.35, m: 0.4 }); }],
  ['curtaindk', 6, 16, 4, 4, (p) => { p.all(0x2a3238, { r: 0.2, m: 0.3 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { p.pane(i * 64, j * 64, 64, 46, 0x36434c, { sky: 0.12 }); p.box(i * 64, j * 64 + 46, 64, 18, 0x23292d, { h: 118, r: 0.4, m: 0.2 }); } for (let i = 0; i < 4; i++) p.box(i * 64 - 0, 0, 5, T, 0x1b1f22, { h: 178, r: 0.45, m: 0.3 }); }],
  ['curtainlt', 6, 16, 4, 4, (p) => { p.all(0x93a9b4, { r: 0.18, m: 0.3 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { p.pane(i * 64, j * 64, 64, 64, 0x92adbb, { sky: 0.22 }); p.veil(i * 64, j * 64 + 40, 64, 24, 0xffffff, 0.12); } for (let i = 0; i < 4; i++) p.box(i * 64, 0, 3, T, 0xd9e0e3, { h: 160, r: 0.35, m: 0.3 }); for (let j = 0; j < 4; j++) p.box(0, j * 64 + 61, T, 3, 0xcfd8dc, { h: 150, r: 0.35, m: 0.3 }); }],
  ['darkgrid', 13, 17, 4, 4, (p) => { p.all(0x43484a, { r: 0.45, m: 0.35 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 7, y = j * 64 + 7; p.box(x + 4, y, 42, 50, 0x2d3133, { h: 104 }).box(x, y + 4, 50, 42, 0x2d3133, { h: 104 }); p.pane(x + 6, y + 3, 38, 44, 0x3d515e, { h: 70 }).pane(x + 3, y + 6, 44, 38, 0x4a6271, { h: 70 }); p.box(x + 24, y + 3, 2, 44, 0x2a2e30, { h: 96 }); } for (let i = 0; i < 4; i++) p.box(i * 64 - 0, 0, 1.5, T, 0x2c3032, { h: 80 }); p.grain(120, 0.05); }],
  ['steelsheet', 6, 6, 0, 0, (p) => { p.all(0xb9c0c4, { r: 0.3, m: 0.45 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.veil(i * 64, j * 64, 63, 63, p.rand() < 0.5 ? 0xffffff : 0x46505a, 0.12 * p.rand()); for (let i = 0; i < 4; i++) { p.box(i * 64, 0, 2, T, 0x7f898f, { h: 80 }).box(0, i * 64, T, 2, 0x8b959b, { h: 90 }); for (let k = 0; k < 16; k++) p.box(i * 64 + 6, k * 16 + 6, 2, 2, 0x8e989e, { h: 150 }); } }],
  ['sail', 7, 9, 4, 4, (p) => { p.all(0xb7bdc0, { r: 0.32, m: 0.45 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { p.veil(i * 64, j * 64, 64, 64, p.rand() < 0.5 ? 0xffffff : 0x4a545c, 0.14 * p.rand()); p.box(i * 64, j * 64 + 62, 64, 2, 0x858e93, { h: 90 }).box(i * 64, j * 64, 2, 64, 0x858e93, { h: 90 }); p.box(i * 64 + 14, j * 64 + 16, 34, 32, 0x8f989d, { h: 104 }); p.pane(i * 64 + 16, j * 64 + 18, 30, 28, 0x33424c, { h: 66 }); } }],
  ['planks', 3, 12, 0, 0, (p) => { p.all(0xb0aba0, { r: 0.95 }); for (let i = 0; i < 8; i++) { const k = p.rand(); p.veil(i * 32, 0, 31, T, k < 0.5 ? 0x6a6458 : 0xffffff, 0.12 * p.rand()); p.box(i * 32 + 30, 0, 2, T, 0x6f6a60, { h: 84 }); p.box(i * 32, Math.floor(p.rand() * 8) * 32, 30, 2, 0x7a756a, { h: 84 }); } p.grain(300, 0.06); }],
  ['bed', 5, 5, 0, 0, (p) => { p.all(0x5b6a37, { r: 1 }); const L = [0x71803f, 0x8f9450, 0xa89a5a, 0x4e6431, 0x3f5229, 0xb7a86a, 0x6f8b45, 0x7f5f66]; for (let i = 0; i < 900; i++) { const x = p.rand() * 250, y = p.rand() * 236, l = 6 + p.rand() * 14; p.box(x, y, 1.5 + p.rand() * 2, l, L[Math.floor(p.rand() * 8)], { h: 90 + p.rand() * 110 }); } }],
  ['paving', 9, 9, 0, 0, (p) => p.all(0xa9a69c, { r: 0.8 }).courses(6, 4, 0xaaa79d, 0x86847b, 0.12, { gap: 1.5, rough: 3 }).grain(400, 0.07, 4)],
  ['terra', 4, 4, 1, 1, (p) => { p.all(0xd9cba9).courses(4, 4, 0xdccfae, 0xb2a486, 0.05, { gap: 2 }); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 128 + 64, y = j * 128 + 64; p.box(x - 52, y - 52, 104, 104, 0xc9ba97, { h: 96 }); for (let k = 0; k < 8; k++) p.disc(x + Math.cos(k * 0.785) * 30, y + Math.sin(k * 0.785) * 30, 13, 0xe2d6b8, { h: 170 }); p.disc(x, y, 18, 0xe8ddc2, { h: 200 }).disc(x, y, 7, 0xb8a987, { h: 120 }); } p.grain(150, 0.08); }],
  ['doors', 8, 3.6, 4, 1, (p) => { p.all(0x3a2c1c, { r: 0.5 }); for (let i = 0; i < 4; i++) { const x = i * 64; p.box(x, 0, 64, 56, 0x6e5530, { h: 140, r: 0.4, m: 0.4 }); p.box(x + 5, 6, 54, 44, 0xffd890, { h: 90, r: 0.3, e: 0.35 }); for (let k = 1; k < 4; k++) p.box(x + 5 + k * 13.5, 6, 2, 44, 0x6e5530, { h: 130 }); for (const s of [0, 1]) { const u = x + 3 + s * 30; p.box(u, 60, 28, 196, 0xa8854a, { h: 150, r: 0.35, m: 0.5 }); p.box(u + 4, 66, 20, 168, 0xe8b468, { h: 92, r: 0.2, e: 0.28 }); p.veil(u + 4, 150, 20, 84, 0x4a2a16, 0.5); p.box(u + (s ? 3 : 21), 140, 4, 44, 0xf2d58c, { h: 190 }); } } }],
  ['lobby', 10.5, 4.5, 2, 1, (p) => { p.all(0xcbb48c, { r: 0.35, e: 0.34 }); for (let i = 0; i < 2; i++) { const x = i * 128; for (let k = 0; k < 4; k++) p.box(x + k * 32, 26, 31, 150, [0xd6c19a, 0xc4aa7e, 0xdac7a2, 0xcdb58b][(k + i) % 4], { e: 0.36, h: 88 }); p.box(x, 0, 128, 26, 0xf3e6c8, { e: 0.5, h: 88 }); for (let k = 0; k < 3; k++) p.box(x + 18 + k * 38, 14, 14, 5, 0xffffff, { e: 1, h: 88 }); p.box(x, 206, 128, 50, 0x6d6353, { e: 0.14, h: 88 }); if (i) { p.box(x + 26, 172, 76, 40, 0x4d3826, { e: 0.1, h: 88 }); p.box(x + 22, 168, 84, 6, 0xe9dcc0, { e: 0.4, h: 88 }); } else { p.box(x + 48, 186, 26, 26, 0x3a3d40, { h: 88 }); for (let k = 0; k < 16; k++) p.disc(x + 60 + (p.rand() - 0.5) * 38, 158 + (p.rand() - 0.5) * 48, 8, [0x4c6a35, 0x5d7d41, 0x3e5a2c][k % 3], { e: 0.12 }); } p.veil(x, 0, 128, 256, 0x2c4450, 0.22); p.box(x, 0, 5, 256, 0x34383b, { h: 160, r: 0.4, m: 0.4, e: 0 }); p.box(x + 62, 0, 4, 256, 0x34383b, { h: 160, r: 0.4, m: 0.4, e: 0 }); } p.box(0, 44, 256, 4, 0x34383b, { h: 160, e: 0 }); p.box(0, 246, 256, 10, 0x34383b, { h: 160, e: 0 }); }],
  ['posters', 6, 3.4, 4, 1, (p) => { p.all(0x2a2320); const C = [[0x8c1f2a, 0xf2c14a], [0x17365c, 0xe9e4d2], [0x1f4a3a, 0xf08a4a], [0x3b2350, 0xf4d5e0]]; C.forEach(([a, b], i) => { const x = i * 64; p.box(x + 5, 16, 54, 224, 0xb08d4a, { h: 160, r: 0.35, m: 0.4 }); p.box(x + 9, 20, 46, 216, a, { h: 110, e: 0.3 }); p.disc(x + 32, 96, 17, b, { e: 0.4 }); p.box(x + 14, 148, 36, 9, b, { e: 0.4 }).box(x + 18, 164, 28, 5, b, { e: 0.4 }).box(x + 14, 206, 36, 3, b).box(x + 14, 214, 36, 3, b).box(x + 14, 222, 24, 3, b); p.box(x + 28, 112, 8, 28, b, { e: 0.4 }); }); }],
  ['shops', 10, 4, 2, 1, (p) => { p.all(0x2b2d2e, { r: 0.4 }); const L = [0xd9b98a, 0xb7c6cc]; for (let i = 0; i < 2; i++) { const x = i * 128; p.box(x + 4, 8, 120, 34, 0x33383a, { h: 150, r: 0.5 }); p.box(x + 8, 50, 112, 190, 0x5d554a, { h: 80, r: 0.12, m: 0.2, e: 0.12 }); p.box(x + 8, 50, 112, 40, L[i], { e: 0.4 }); for (let k = 0; k < 7; k++) p.box(x + 14 + k * 15, 150 + p.rand() * 30, 10, 80 - p.rand() * 20, [0x8a3b32, 0xd8cfc0, 0x31485c, 0xb08d4a, 0x57614a][Math.floor(p.rand() * 5)], { e: 0.1 }); p.box(x + 62, 50, 3, 190, 0x22262a, { h: 150 }); p.box(x, 240, 128, 16, 0x55504a, { h: 150 }); } }],
  ['bulbs', 3, 3, 0, 0, (p) => { p.all(0xcaa45c, { r: 0.4, m: 0.2, e: 0.12 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) p.disc(i * 32 + 16, j * 32 + 16, 9, 0xfff2cf, { h: 200, e: 1 }); }],
  ['roof', 12, 12, 0, 0, (p) => { p.all(0x7f7c76, { r: 0.95 }); for (let i = 0; i < 4; i++) p.box(0, i * 64, T, 2, 0x6a6762, { h: 140 }).veil(0, i * 64, T, 62, p.rand() < 0.5 ? 0 : 0xffffff, 0.06); p.grain(700, 0.09, 8); }],
  ['copper', 6, 6, 0, 0, (p) => { p.all(0x6d9c88, { r: 0.75 }); for (let i = 0; i < 8; i++) { p.veil(i * 32, 0, 32, T, p.rand() < 0.5 ? 0x33584c : 0xbfe0d0, 0.18 * p.rand()); p.box(i * 32, 0, 4, T, 0x5a8573, { h: 200 }); } for (let i = 0; i < 140; i++) p.veil(p.rand() * 250, p.rand() * 200, 2, 20 + p.rand() * 36, p.rand() < 0.5 ? 0x3c5a4e : 0xc6e6d8, 0.16); }],
  ['slate', 5, 5, 0, 0, (p) => p.all(0x555a5e, { r: 0.75 }).courses(16, 8, 0x585d61, 0x3a3e41, 0.3, { gap: 1.5, rough: 24 })],
  ['rubble', 6, 6, 0, 0, (p) => { p.all(0x6f6d66, { r: 1 }).box(0, 0, T, T, 0x8d897c, { h: 90 }); for (let j = 0; j < 13; j++) for (let x = -10; x < T;) { const w = 16 + p.rand() * 26, k = 0.75 + p.rand() * 0.5, y = j * 19.7, a = Math.max(0, x); if (Math.min(T, x + w - 3) > a) p.box(a, y, Math.min(T, x + w - 3) - a, 17, Math.round(0x74 * k) << 16 | Math.round(0x72 * k) << 8 | Math.round(0x6c * k), { h: 120 + p.rand() * 60 }); x += w; } p.grain(400, 0.12); }],
  ['shed', 6, 8, 0, 0, (p) => { p.all(0xd7dde0, { r: 0.6 }); for (let i = 0; i < 16; i++) p.box(i * 16, 0, 7, T, 0xc3cbd0, { h: 170 }); p.box(0, 168, T, 60, 0x2f5f93, { r: 0.5 }); for (let i = 0; i < 16; i++) p.box(i * 16, 168, 7, 60, 0x29557f, { h: 170 }); p.box(0, 160, T, 5, 0xf0f3f4).grain(100, 0.05); }],
  ['louver', 6, 6, 0, 0, (p) => { p.all(0x3a3f42, { r: 0.5, m: 0.2 }); for (let i = 0; i < 16; i++) p.box(0, i * 16, T, 9, 0x7b8387, { h: 190 }).box(0, i * 16 + 9, T, 7, 0x262a2c, { h: 60 }); for (let i = 0; i < 2; i++) p.box(i * 128, 0, 4, T, 0x565d61, { h: 200 }); }],
  ['panes', 8, 8, 1, 1, (p) => { p.all(0x33414a, { r: 0.15 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) p.pane(i * 32, j * 32, 32, 32, 0x44565f, { sky: 0.15 }); for (let i = 0; i < 8; i++) p.box(i * 32, 0, i % 4 ? 2 : 6, T, 0x4c4a40, { h: 170, r: 0.5 }).box(0, i * 32, T, i % 4 ? 2 : 6, 0x4c4a40, { h: 170, r: 0.5 }); }],
  ['guastavino', 3, 3, 0, 0, (p) => { p.all(0xc2ab84).box(0, 0, T, T, 0x94805e, { h: 90 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const k = 0.86 + p.rand() * 0.28, q = (a) => Math.min(255, Math.round(a * k)), v = (i + j) % 2; p.box(i * 32 + 1, j * 16 + 1, v ? 30 : 14, 14, q(0xc8) << 16 | q(0xb2) << 8 | q(0x8c), { h: 140 }); if (!v) p.box(i * 32 + 17, j * 16 + 1, 14, 14, q(0xbf) << 16 | q(0xa8) << 8 | q(0x82), { h: 140 }); } }],
  ['quilt', 16, 16, 1, 1, (p) => { p.all(0xdfe4e6, { r: 0.35 }); const [C, H] = p.c; for (let i = -4; i < 8; i++) for (let j = 0; j < 4; j++) { const x = p.x + i * 64 + (j % 2) * 32, y = p.y + j * 64; for (const [k, c, h] of [[30, 0xeef2f3, 150], [22, 0xf6f8f8, 190], [12, 0xffffff, 220]]) for (const [q, s] of [[C, css(c)], [H, grey(h)]]) { q.fillStyle = s; q.beginPath(); for (const [a, b] of [[0, -1], [0.95, 0], [0, 1], [-0.95, 0]]) q.lineTo(Math.min(p.x + T, Math.max(p.x, x + 32 + a * k)), Math.min(p.y + T, Math.max(p.y, y + 32 + b * k))); q.closePath(); q.fill(); } } }],
  ['screen1', 8, 8, 1, 1, (p) => { p.all(0x10264e, { r: 0.3, e: 0.8 }); for (let i = 0; i < 16; i++) p.box(0, i * 16, T, 16, (0x12 + i * 13) << 16 | (0x30 + i * 6) << 8 | 0x86 + i * 5, { e: 0.8 }); p.disc(128, 116, 58, 0xffb52e, { e: 1 }).disc(128, 116, 36, 0xff6a3c, { e: 1 }); p.box(40, 206, 176, 12, 0xffffff, { e: 1 }); }],
  ['screen2', 8, 8, 1, 1, (p) => { p.all(0xd21f3c, { r: 0.3, e: 0.8 }); for (let i = 0; i < 9; i++) p.box(i * 30 - 6, 0, 15, T, i % 2 ? 0xf04a5e : 0xffd34d, { e: 0.8 }); p.box(30, 90, 196, 76, 0xffffff, { e: 1 }).box(44, 106, 168, 14, 0x1b1b1f, { e: 0 }).box(44, 132, 110, 14, 0xd21f3c, { e: 0.9 }); }],
  ['screen3', 8, 8, 1, 1, (p) => { p.all(0x0b0d12, { r: 0.3, e: 0.5 }); const L = [0x2ee6c8, 0x6a5cff, 0xff4fa3, 0xffe14d]; for (let i = 0; i < 60; i++) p.box(p.rand() * 230, p.rand() * 236, 10 + p.rand() * 40, 8 + p.rand() * 14, L[Math.floor(p.rand() * 4)], { e: 0.9 }); }],
  ['screen4', 8, 8, 1, 1, (p) => { p.all(0xeef3f6, { r: 0.3, e: 0.7 }); p.box(0, 150, T, 106, 0x3fb37a, { e: 0.7 }).box(0, 130, T, 24, 0x7fd2f0, { e: 0.7 }).disc(196, 62, 30, 0xffd23c, { e: 0.9 }).disc(80, 168, 48, 0x2c8a5c, { e: 0.7 }); }],
  ['moorish', 6, 6, 1, 1, (p) => { p.all(0xcdb58a).courses(32, 12, 0xcfb78c, 0xa98f66, 0.2, { gap: 1.2 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 32, y = j * 64 + 32; for (const [a, b, w, h] of [[-4, -26, 8, 52], [-26, -4, 52, 8]]) p.box(x + a, y + b, w, h, 0x9a5a3e, { h: 175 }); p.box(x - 12, y - 12, 24, 24, 0xe6d8b4, { h: 200 }).disc(x, y, 7, 0x47707a, { h: 120 }); } }],
  ['panel', 12, 12, 0, 0, (p) => p.all(0xb0aea6, { r: 0.9 }).courses(4, 2, 0xb2b0a8, 0x8c8a83, 0.07, { gap: 2, rough: 3 }).grain(300, 0.08)],
  ['grille', 4, 4, 1, 1, (p) => { p.all(0x4a3a26, { r: 0.4, m: 0.45, h: 70 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 32, y = j * 64 + 32; p.disc(x, y, 26, 0xb8924c, { h: 190 }).disc(x, y, 18, 0x4a3a26, { h: 80 }).disc(x, y, 8, 0xd8b468, { h: 220 }); } for (let i = 0; i < 4; i++) p.box(i * 64, 0, 5, T, 0xa8843e, { h: 200 }).box(0, i * 64, T, 5, 0xa8843e, { h: 200 }); }],
  ['hedge', 3, 3, 0, 0, (p) => { p.all(0x3d5a2c, { r: 1 }); for (let i = 0; i < 900; i++) p.disc(3 + p.rand() * 250, 3 + p.rand() * 250, 2 + p.rand() * 4, [0x4c7034, 0x33501f, 0x5f8240, 0x2a431b][Math.floor(p.rand() * 4)], { h: 80 + p.rand() * 140 }); }],
  ['flowers', 3, 3, 0, 0, (p) => { p.all(0x4a6a33, { r: 1 }); for (let i = 0; i < 700; i++) p.disc(3 + p.rand() * 250, 3 + p.rand() * 250, 2 + p.rand() * 3, [0x4c7034, 0x33501f][i % 2], { h: 90 }); for (let i = 0; i < 420; i++) p.disc(5 + p.rand() * 246, 5 + p.rand() * 246, 3 + p.rand() * 4, [0xe8b23a, 0xd6553c, 0xf0e6e0, 0xc94c7a, 0xe07b2e][Math.floor(p.rand() * 5)], { h: 200 }); }],
  ['ipe', 3, 3, 0, 0, (p) => { p.all(0x8a6d50, { r: 0.8 }); for (let i = 0; i < 16; i++) { p.veil(0, i * 16, T, 13, p.rand() < 0.5 ? 0x3a2818 : 0xd8b890, 0.22 * p.rand()); p.box(0, i * 16 + 13, T, 3, 0x3f3022, { h: 60 }); } }],
  ['steps', 6, 6, 0, 0, (p) => { p.all(0xb4ab9b, { r: 0.85 }); for (let i = 0; i < 16; i++) p.box(0, i * 16, T, 10, 0xbdb4a4, { h: 160 }).box(0, i * 16 + 10, T, 6, 0x8a8274, { h: 90 }); p.grain(200, 0.06); }],
  ['asphalt', 9, 9, 0, 0, (p) => p.all(0x55565a, { r: 0.95 }).grain(1100, 0.12, 4)],
  ['blackwin', 11, 14.4, 4, 4, (p) => p.all(0x2a2522).courses(64, 16, 0x2d2825, 0x1a1715, 0.3, { gap: 0.8 }).windows(28, 38, { frame: 0x6a5a3a, head: 0x1f1b19, sill: 0x3a332c, glass: 0x53616a }).grain(140, 0.05)],
];

const LUT = () => { // (which pattern stands where)
  if (_tiles) return _tiles;
  _tiles = new Map(PATTERNS.map(([name, w, h, nb, nr], i) => [name, { x: (i % 8) * T, y: TOP + Math.floor(i / 8) * T, w: w * S, h: h * S, nb: nb || 0, nr: nr || 0 }]));
  return _tiles;
};
/** The one material. */
export function skin() {
  if (_skin) return _skin;
  const k = _k = isMobile ? 0.5 : 1, sizes = [N * k, N * k / 2, N * k / 4, N * k / 4], cv = sizes.map((n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; });
  const ctx = cv.map((c, i) => { const g = c.getContext('2d', i === 1 ? { willReadFrequently: true } : undefined); g.scale(sizes[i] / N, sizes[i] / N); g.fillStyle = ['rgb(128,128,128)', 'rgb(128,128,128)', 'rgb(0,209,0)', 'rgb(0,0,0)'][i]; g.fillRect(0, 0, N, N); return g; });
  // the alphabet
  Object.values(INKS).forEach(([ground, ink, g0, g1], row) => {
    const y = ROW + row * ROW, [C, H, R, E] = ctx;
    C.fillStyle = css(ground); C.fillRect(0, y, N, ROW); E.fillStyle = css(ground, g0); E.fillRect(0, y, N, ROW); R.fillStyle = 'rgb(0,150,0)'; R.fillRect(0, y, N, ROW);
    for (const [q, s] of [[C, css(ink)], [H, grey(row === 4 ? 60 : 165)], [E, g1 > g0 ? css(ink, g1) : css(ink, 0)]]) {
      q.fillStyle = s; q.font = 'bold 54px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
      [...CHARS].forEach((ch, i) => q.fillText(ch, i * GLY + GLY / 2, y + ROW / 2 + 2, GLY * 0.72 * Math.min(1.25, WIDE[ch] || 1)));
    }
  });
  const L = LUT();
  for (const [name, , , , , draw] of PATTERNS) { const t = L.get(name); ctx.forEach((g) => { g.save(); g.beginPath(); g.rect(t.x, t.y, T, T); g.clip(); }); draw(new Pen(ctx, t.x, t.y)); ctx.forEach((g) => g.restore()); }
  // the relief, as a normal map
  const n = sizes[1], src = ctx[1].getImageData(0, 0, n, n).data, out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, dx = (src[(y * n + Math.min(n - 1, x + 1)) * 4] - src[(y * n + Math.max(0, x - 1)) * 4]) / 90, dy = (src[(Math.min(n - 1, y + 1) * n + x) * 4] - src[(Math.max(0, y - 1) * n + x) * 4]) / 90, l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    out[i] = 127.5 - dx * l * 127.5; out[i + 1] = 127.5 - dy * l * 127.5; out[i + 2] = 127.5 + l * 127.5; out[i + 3] = 255;
  }
  const set = (t, srgb) => { t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = isMobile ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; t.needsUpdate = true; return t; };
  _tex = { map: set(new THREE.CanvasTexture(cv[0]), true), normal: set(new THREE.DataTexture(out, n, n)), rough: set(new THREE.CanvasTexture(cv[2])), light: set(new THREE.CanvasTexture(cv[3]), true) };
  _at = ctx; _cells = new Map(); _given = 0;
  _skin = new THREE.MeshStandardMaterial({ name: 'nyc skin', color: 0xffffff, roughness: 1, metalness: 1, emissive: 0xffffff, map: _tex.map, normalMap: _tex.normal, roughnessMap: _tex.rough, metalnessMap: _tex.rough, emissiveMap: _tex.light });
  _skin.normalScale.set(0.7, 0.7);
  _skin.userData.shared = true;
  return _skin;
}
/** A plain colour's place in the picture: 128 x 4 cells of 16 px along the top. A colour hardly unlike one that has its place shares it (the
 *  fuller the palette, the less it takes), and once all 512 are given away the nearest one serves: never a stranger's. */
let _given = 0;
function like(c) {
  let best = 256, at = -1;
  for (const [k, i] of _cells) { if (typeof k !== 'number') continue; const d = Math.max(Math.abs((k >> 16) - (c >> 16)), Math.abs((k >> 8 & 255) - (c >> 8 & 255)), Math.abs((k & 255) - (c & 255))); if (d < best) { best = d; at = i; } }
  return best <= (_given < 300 ? 3 : _given < 420 ? 6 : _given < 500 ? 11 : 256) ? at : -1;
}
export const coloursGiven = () => _given;
function cell(c) {
  skin();
  let i = _cells.get(c);
  if (i === undefined) {
    if (typeof c === 'number' && (i = like(c)) >= 0) { _cells.set(c, i); return [((i % 128) * 16 + 8) / N, (Math.floor(i / 128) * 16 + 8) / N]; }
    i = Math.min(511, _given++); _cells.set(c, i);
    const [col, r, m, e] = LOOKS[c] || [c, 0.84, 0, 0], x = (i % 128) * 16, y = Math.floor(i / 128) * 16, [C, , R, E] = _at;
    C.fillStyle = css(col); C.fillRect(x, y, 16, 16); R.fillStyle = `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`; R.fillRect(x, y, 16, 16); E.fillStyle = css(col, e); E.fillRect(x, y, 16, 16);
    _tex.map.needsUpdate = _tex.rough.needsUpdate = _tex.light.needsUpdate = true;
  }
  return [((i % 128) * 16 + 8) / N, (Math.floor(i / 128) * 16 + 8) / N];
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** A quad list with its own places in the picture: [[x, y, z] x 4 anticlockwise from outside, [u0, v0, u1, v1]] (u along the first side). */
function sheet(list) {
  const g = quads(list.map((q) => q[0])), uv = g.attributes.uv;
  list.forEach(([, [u0, v0, u1, v1]], i) => { uv.setXY(i * 4, u0, v1); uv.setXY(i * 4 + 1, u1, v1); uv.setXY(i * 4 + 2, u1, v0); uv.setXY(i * 4 + 3, u0, v0); });
  return g;
}

// Letters of bars, on a field of 4 by 6: from corner to corner, two figures a point
const BARS = { A: '0026 2640 1232', B: '0006 0636 3634 3433 0333 3341 4130 3000', C: '4606 0600 0040', D: '0006 0626 2644 4442 4220 2000', E: '4606 0600 0040 0333', F: '4606 0600 0333', G: '4606 0600 0040 4043 4323', H: '0006 4046 0343', I: '2026', J: '4640 4000 0002', K: '0006 0346 0340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046', O: '0006 0646 4640 4000', P: '0006 0646 4643 4303', Q: '0006 0646 4640 4000 2240', R: '0006 0646 4643 4303 2340', S: '4606 0603 0343 4340 4000', T: '0646 2620', U: '0600 0040 4046', V: '0620 2046', W: '0610 1023 2330 3046', X: '0046 0640', Y: '0623 4623 2320', Z: '0646 4600 0040', 0: '0006 0646 4640 4000', 1: '2026 2615', 2: '0646 4643 4303 0300 0040', 5: '4606 0603 0343 4340 4000', 7: '0646 4610', "'": '2624', '&': '4002 0214 1425 2536' };

/** Paint in this material: everything museumCampus.js's Paint does, and walls with a pattern, letters, columns, flags .. */
export class Skin extends Paint {
  add(color, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));
    const [u, v] = cell(color), a = new Float32Array(g.attributes.position.count * 2);
    for (let i = 0; i < a.length; i += 2) { a[i] = u; a[i + 1] = v; }
    g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
    this.list.push(g); return this;
  }
  /** Geometry that has its places in the picture already. */
  put(g, x = 0, y = 0, z = 0, ry = 0, rx = 0) { g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), _s.set(1, 1, 1))); this.list.push(g); return this; }
  /** The cut pieces of a w by h sheet of pattern t, from (0, 0): [x0, y0, x1, y1, places]. n, m: so many bays and storeys on it. */
  static cuts(t, w, h, n, m) {
    const q = LUT().get(t); if (!q) throw new Error('no pattern ' + t);
    const across = q.nb ? (n || Math.max(1, Math.round(w / (q.w / q.nb)))) / q.nb : w / q.w, up = q.nr ? (m || Math.max(1, Math.round(h / (q.h / q.nr)))) / q.nr : h / q.h, e = 0.8, L = T - 2 * e, out = [];
    for (let i = 0; i < across - 1e-4; i++) for (let j = 0; j < up - 1e-4; j++) {
      const a = Math.min(1, across - i), b = Math.min(1, up - j);
      out.push([w * i / across, h * j / up, w * (i + a) / across, h * (j + b) / up, [(q.x + e) / N, (q.y + e + L * (1 - b)) / N, (q.x + e + L * a) / N, (q.y + e + L) / N]]);
    }
    return out;
  }
  /** A flat wall w by h in pattern t, its foot's middle at (x, y, z), facing +z before the turn. */
  wall(t, w, h, x = 0, y = 0, z = 0, ry = 0, o = {}) {
    if (w < 0.01 || h < 0.01) return this;
    return this.put(sheet(Skin.cuts(t, w, h, o.n, o.m).map(([a, b, c, d, uv]) => [[[a - w / 2, b, 0], [c - w / 2, b, 0], [c - w / 2, d, 0], [a - w / 2, d, 0]], uv])), x, y, z, ry, o.rx || 0);
  }
  /** The same lying flat (y up): w along x, d along z. */
  floor(t, w, d, x = 0, y = 0, z = 0, ry = 0, o = {}) {
    return this.put(sheet(Skin.cuts(t, w, d, o.n, o.m).map(([a, b, c, e, uv]) => [[[a - w / 2, 0, d / 2 - b], [c - w / 2, 0, d / 2 - b], [c - w / 2, 0, d / 2 - e], [a - w / 2, 0, d / 2 - e]], uv])), x, y, z, ry);
  }
  /** Any four corners (anticlockwise from outside) with pattern t stretched n by m times over them. */
  panel(t, a, b, c, d, n = 1, m = 1) {
    const q = LUT().get(t), e = 0.8, uv = [(q.x + e) / N, (q.y + e) / N, (q.x + T - e) / N, (q.y + T - e) / N], l = [], P = (s, r) => [0, 1, 2].map((k) => (a[k] * (1 - s) + b[k] * s) * (1 - r) + (d[k] * (1 - s) + c[k] * s) * r);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) l.push([[P(i / n, j / m), P((i + 1) / n, j / m), P((i + 1) / n, (j + 1) / m), P(i / n, (j + 1) / m)], uv]);
    this.list.push(sheet(l)); return this;
  }
  /** Everything of another paint: turned, and set down at (x, y, z). */
  take(o, ry = 0, x = 0, y = 0, z = 0) { for (const g of o.list) { if (ry) g.rotateY(ry); if (x || y || z) g.translate(x, y, z); this.list.push(g); } return this; }
  /** Four walls and a roof. o: n, m bays and storeys on the long and on the short (nd) sides; top: the roof's colour or pattern, null for none; rim: a parapet so high; skip: walls left out ('n', 's', 'e', 'w'). */
  block(t, w, h, d, x = 0, y = 0, z = 0, ry = 0, o = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], skip = o.skip || '';
    for (const [k, u, v, a, len, n] of [['s', 0, d / 2, 0, w, o.n], ['n', 0, -d / 2, Math.PI, w, o.n], ['e', w / 2, 0, Math.PI / 2, d, o.nd], ['w', -w / 2, 0, -Math.PI / 2, d, o.nd]]) {
      if (skip.includes(k)) continue;
      const [px, pz] = at(u, v); this.wall(typeof o[k] === 'string' ? o[k] : t, len, h, px, y, pz, ry + a, { n, m: o.m });
    }
    if (o.top !== null) this.lid(o.top || 'roof', w, d, x, y + h, z, ry);
    if (o.rim) { const r = o.rim, e = o.wide || 0.14, col = o.rimc || 0xc4baa6; for (const [u, v, a, b] of [[0, d / 2 - e / 2, w, e], [0, -d / 2 + e / 2, w, e], [w / 2 - e / 2, 0, e, d - e * 2], [-w / 2 + e / 2, 0, e, d - e * 2]]) { const [px, pz] = at(u, v); this.box(col, a, r, b, px, y + h, pz, ry); } }
    return this;
  }
  /** A block by its bounds. o.ribs: piers up its walls so far apart, o.rc their colour, o.rd how far they stand out (o.rs: only on these sides). */
  bar(t, x0, x1, z0, z1, y0, y1, o = {}) {
    const w = x1 - x0, d = z1 - z0, h = y1 - y0, X = (x0 + x1) / 2, Z = (z0 + z1) / 2;
    this.block(t, w, h, d, X, y0, Z, 0, o);
    if (o.ribs) {
      const c = o.rc || 0xcdc2ab, p = o.rd || 0.08, b = o.rw || o.ribs * 0.3;
      for (const [k, l] of [['s', w], ['n', w], ['e', d], ['w', d]]) {
        if ((o.rs && !o.rs.includes(k)) || (o.skip || '').includes(k)) continue;
        for (let i = 0, n = Math.max(1, Math.round(l / o.ribs)); i <= n; i++) { const u = -l / 2 + l * i / n; if (k === 's' || k === 'n') this.box(c, b, h + (o.rt || 0), p, X + u, y0, k === 's' ? z1 + p / 2 : z0 - p / 2); else this.box(c, p, h + (o.rt || 0), b, k === 'e' ? x1 + p / 2 : x0 - p / 2, y0, Z + u); }
      }
    }
    return this;
  }
  lid(c, w, d, x, y, z, ry = 0) {
    if (typeof c === 'string' && LUT().has(c)) return this.floor(c, w, d, x, y, z, ry);
    return this.add(c, quads([[[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]]]), x, y, z, ry);
  }
  /** Walls on a ring of [x, z] and its roof. o.top: colour (null: none); o.m storeys; o.each(i, len): another pattern for that side, or null. */
  ring(t, pts, y0, y1, o = {}) {
    let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; });
    const P = a > 0 ? [...pts].reverse() : pts; // (now each side runs with the outside on its right hand)
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); if (l < 0.01) return;
      const tt = o.each ? o.each(i, l, dx / l, dz / l) : t; if (!tt) return;
      this.wall(tt, l, y1 - y0, (p[0] + q[0]) / 2, y0, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), { m: o.m });
    });
    if (o.top !== null) this.flat(o.top || 0x7f7c76, pts, y1);
    return this;
  }
  /** A flat face over a ring of [x, z] at height y, in a plain colour. */
  flat(c, pts, y) {
    const V = pts.map((p) => new THREE.Vector2(p[0], -p[1])), tri = THREE.ShapeUtils.triangulateShape(THREE.ShapeUtils.isClockWise(V) ? V.reverse() : V, []), l = [];
    for (const [a, b, d] of tri) l.push([a, b, d].map((k) => [V[k].x, y, -V[k].y]));
    return this.add(c, quads(l));
  }
  /** A column: 'plain', 'doric', 'cor' (a flared leafy capital), 'square'. */
  column(c, x, z, y, h, r, kind = 'cor', n = 10) {
    this.box(c, r * 2.7, r * 0.5, r * 2.7, x, y, z);
    if (kind === 'square') { this.box(c, r * 1.8, h - r, r * 1.8, x, y + r * 0.5, z); return this.box(c, r * 2.4, r * 0.5, r * 2.4, x, y + h - r * 0.5, z); }
    const cap = kind === 'cor' ? r * 2.2 : r * 0.7;
    this.cyl(c, r * 0.85, r, h - cap - r * 0.5, n, x, y + r * 0.5, z, true);
    this.cyl(c, r * (kind === 'cor' ? 1.4 : 1.25), r * 0.86, cap - r * 0.3, n, x, y + h - cap, z, true);
    return this.box(c, r * 2.7, r * 0.3, r * 2.7, x, y + h - r * 0.3, z);
  }
  /** How long a line of letters h high is. */
  static measure(text, h, gap = 1) { return [...text].reduce((s, ch) => s + (WIDE[ch] || 1), 0) * h * 0.56 * gap; }
  /** A name in one of the inks, its middle at x, its foot at y, on a board (o.board: so much round it, 0 for bare letters' ground alone). o.w: no longer than this. */
  sign(text, ink, h, x, y, z, ry = 0, o = {}) {
    const row = Object.keys(INKS).indexOf(ink), len0 = Skin.measure(text, h, o.gap), k = Math.min(1, (o.w || Infinity) / len0), l = [], len = len0 * k;
    let u = -len / 2;
    for (const ch of text) {
      const w = (WIDE[ch] || 1) * h * 0.56 * (o.gap || 1) * k, i = CHARS.indexOf(ch), half = GLY / 2 * Math.min(1, 0.8 * (WIDE[ch] || 1)), px = (i < 0 ? CHARS.length + 0.5 : i + 0.5) * GLY, py = ROW + row * ROW;
      l.push([[[u, 0, 0], [u + w, 0, 0], [u + w, h, 0], [u, h, 0]], [(px - half) / N, (py + 3) / N, (px + half) / N, (py + ROW - 3) / N]]);
      u += w;
    }
    if (!l.length) return this;
    this.put(sheet(l), x, y, z, ry);
    const b = o.board ?? 0;
    if (b) { const n = [Math.sin(ry), Math.cos(ry)], t = o.thick || 0.06; this.box(o.back ?? INKS[ink][0], (o.full || len) + b * 2, h + b * 2, t, x - n[0] * (t / 2 + 0.012), y - b, z - n[1] * (t / 2 + 0.012), ry); }
    return this;
  }
  /** A name read downward, letter under letter, w wide, its top at y: on a blade that sticks out from the wall it is on both faces. */
  blade(text, ink, w, x, y, z, ry, o = {}) {
    const row = Object.keys(INKS).indexOf(ink), step = w * (o.step || 1.12), h = step * [...text].reduce((s, ch) => s + (ch === ' ' ? 0.5 : 1), 0), t = o.thick || w * 0.3, c = Math.cos(ry), s = Math.sin(ry);
    this.box(o.back ?? INKS[ink][0], w * 1.3, h + w * 0.5, t, x, y - h - w * 0.25, z, ry);
    for (const side of [1, -1]) {
      let v = y;
      const l = [];
      for (const ch of text) {
        const dh = ch === ' ' ? step * 0.5 : step, i = CHARS.indexOf(ch), px = (i + 0.5) * GLY, py = ROW + row * ROW, half = GLY / 2 * Math.min(1, 0.85 * Math.max(0.6, WIDE[ch] || 1)), ww = w * Math.min(1, half / (GLY * 0.42));
        if (i >= 0) l.push([[[-ww / 2, v - dh * 0.95, 0], [ww / 2, v - dh * 0.95, 0], [ww / 2, v - dh * 0.05, 0], [-ww / 2, v - dh * 0.05, 0]], [(px - half) / N, (py + 5) / N, (px + half) / N, (py + ROW - 5) / N]]);
        v -= dh;
      }
      this.put(sheet(l), x + s * side * (t / 2 + 0.012), 0, z + c * side * (t / 2 + 0.012), ry + (side < 0 ? Math.PI : 0));
    }
    if (o.bulbs) for (const e of [-1, 1]) for (let k = 0, n = Math.round(h / (w * 0.6)); k <= n; k++) this.box('bulb', w * 0.13, w * 0.13, t * 1.12, x + c * e * w * 0.57, y - h * k / n - w * 0.06, z - s * e * w * 0.57, ry);
    return this;
  }
  /** A name in standing letters made of bars: h high, d deep, its middle at x. down: letter under letter from y (its top). */
  letters(text, c, h, x, y, z, ry = 0, o = {}) {
    const k = h / 6, th = (o.th || 0.95) * k, d = o.d || th, g = [], w = 4 * k, gap = (o.gap || 1.6) * k;
    let u = o.down ? -w / 2 : -([...text].reduce((s, ch) => s + (ch === ' ' ? w * 0.7 : ch === 'I' ? gap * 1.4 : w + gap), 0) - gap) / 2, v = o.down ? -h : 0;
    for (const ch of text) {
      if (ch === ' ') { if (o.down) v -= h * 0.6; else u += w * 0.7; continue; }
      const off = ch === 'I' && !o.down ? -2 * k + gap * 0.2 : 0;
      for (const b of (BARS[ch] || '').split(' ')) {
        if (!b) continue;
        const [x0, y0, x1, y1] = [...b].map(Number), l = Math.hypot(x1 - x0, y1 - y0) * k + th * 0.9, q = new THREE.BoxGeometry(l, th, d);
        q.rotateZ(Math.atan2(y1 - y0, x1 - x0)); q.translate(u + off + (x0 + x1) / 2 * k, v + (y0 + y1) / 2 * k + th / 2, 0); g.push(q);
      }
      if (o.down) v -= h * (o.step || 1.25); else u += ch === 'I' ? gap * 1.4 : w + gap;
    }
    if (g.length) this.add(c, mergeGeometries(g, false), x, y, z, ry);
    return this;
  }
  /** A flag on its pole: the cloth in bands of colour (or stripes down: o.pale), blowing toward ry. */
  flag(colours, x, y, z, h, ry = 0, o = {}) {
    const l = o.l || h * 0.3, hh = o.hh || l * 0.62, r = o.r || 0.022;
    this.cyl(o.pole || 'steel', r * 0.6, r, h, 5, x, y, z, true); this.box('gold', r * 3, r * 3, r * 3, x, y + h, z);
    const n = colours.length, c = Math.cos(ry), s = Math.sin(ry), W = (t, v) => { const sway = Math.sin(t * 4.2 + x * 3.1 + z * 1.7) * l * 0.09 * t; return [x + c * t * l + s * sway, y + h - r * 2 - v * hh - t * t * l * 0.12, z - s * t * l + c * sway]; };
    for (let i = 0; i < n; i++) {
      const q = [], N3 = 3;
      if (o.pale) { const a = i / n, b = (i + 1) / n; q.push([W(a, 1), W(b, 1), W(b, 0), W(a, 0)], [W(b, 1), W(a, 1), W(a, 0), W(b, 0)]); }
      else for (let k = 0; k < N3; k++) { const a = k / N3, b = (k + 1) / N3, v0 = i / n, v1 = (i + 1) / n; q.push([W(a, v1), W(b, v1), W(b, v0), W(a, v0)], [W(b, v1), W(a, v1), W(a, v0), W(b, v0)]); }
      this.add(colours[i], quads(q));
    }
    return this;
  }
  /** A round-headed opening in a flat frame, facing +z before the turn: w wide, h to the crown; fill: the pattern or colour behind. */
  arch(c, w, h, x, y, z, ry, fill, o = {}) {
    const r = w / 2, f = o.frame ?? w * 0.12, d = o.d ?? 0.12, n = o.n || 8, l = [], b = [], at = (a, R) => [Math.cos(a) * R, h - r + Math.sin(a) * R];
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [Math.PI * i / n, Math.PI * (i + 1) / n], p = at(a0, r), q = at(a1, r), P = at(a0, r + f), Q = at(a1, r + f);
      l.push([[p[0], p[1], d], [P[0], P[1], d], [Q[0], Q[1], d], [q[0], q[1], d]], [[P[0], P[1], d], [P[0], P[1], 0], [Q[0], Q[1], 0], [Q[0], Q[1], d]], [[p[0], p[1], d], [q[0], q[1], d], [q[0], q[1], 0], [p[0], p[1], 0]]);
      b.push([[0, h - r, 0.02], [p[0], p[1], 0.02], [q[0], q[1], 0.02]]);
    }
    if (c !== null) { this.add(c, quads(l), x, y, z, ry); for (const s of [-1, 1]) { const co = Math.cos(ry), si = Math.sin(ry), u = s * (r + f / 2); this.box(c, f, h - r, d, x + u * co + si * d / 2, y, z - u * si + co * d / 2, ry); } }
    const nx = Math.sin(ry) * 0.02, nz = Math.cos(ry) * 0.02;
    if (typeof fill === 'string' && LUT().has(fill)) { this.wall(fill, w, h - r, x + nx, y, z + nz, ry); const q = LUT().get(fill), g = quads(b), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (q.x + T * (0.02 + 0.96 * (P.getX(i) + r) / w)) / N, (q.y + T * (0.98 - 0.9 * (P.getY(i) - h + r) / w)) / N); this.put(g, x, y, z, ry); }
    else { this.add(fill, new THREE.PlaneGeometry(w, h - r), x + nx, y + (h - r) / 2, z + nz, ry); this.add(fill, quads(b), x, y, z, ry); }
    return this;
  }
  /** Steps down toward +z before the turn from height h: w wide, run long, n treads. */
  steps(c, w, h, run, n, x, z, ry = 0, y = 0) {
    const co = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < n; i++) { const v = run * (i + 0.5) / n; this.box(c, w, h * (n - i) / (n + 1), run / n, x + s * v, y, z + co * v, ry); }
    return this;
  }
  /** A run of rail or balustrade between two points: posts, and a rail on them. */
  rail(c, a, b, y, h, step = 0.5, o = {}) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), t = o.t || 0.03;
    this.box(o.cap || c, l, o.top || t * 1.4, o.wide || t * 1.6, (a[0] + b[0]) / 2, y + h, (a[1] + b[1]) / 2, ry);
    if (o.foot) this.box(o.cap || c, l, o.top || t, o.wide || t * 1.6, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ry);
    for (let i = o.skip ? 1 : 0; i <= n - (o.skip ? 1 : 0); i++) this.box(c, o.post || t, h, o.post || t, a[0] + (b[0] - a[0]) * i / n, y, a[1] + (b[1] - a[1]) * i / n, ry);
    return this;
  }
  /** pieces: takes [first index, how many, its middle] of every part drawn. */
  geometry(pieces = null) {
    const l = unbury(this.list), g = mergeGeometries(l, false);
    if (pieces) { let i = 0; for (const o of l) { o.computeBoundingBox(); const m = o.boundingBox.getCenter(_p), n = o.index.count; pieces.push([i, n, m.x, m.y, m.z]); i += n; } }
    for (const o of this.list) o.dispose();
    return g;
  }
  build() {
    const g = new THREE.Group();
    if (!this.list.length) return g;
    const q = new THREE.Mesh(this.geometry(), skin()); q.castShadow = q.receiveShadow = true; g.add(q);
    return g;
  }
}

/** The nations' flags, as bands of colour ([colours], and pale: they run down the cloth): enough of them to line a plaza. */
export const FLAGS = [
  [[0x3c3b6e, 0xb22234, 0xf4f0ea, 0xb22234]], [[0x1a3a8a, 0xf4f0ea, 0xc8202a], 1], [[0x1f8a4c, 0xf4f0ea, 0xc8202a], 1], [[0x17171a, 0xc8202a, 0xe8b830]], [[0x17171a, 0xe8b830, 0xc8202a], 1], [[0xc8202a, 0xf4f0ea, 0x2a4a9a]], [[0xc8202a, 0xf4f0ea, 0xc8202a]], [[0xc8202a, 0xe8b830, 0xc8202a]],
  [[0x1f8a4c, 0xf4f0ea, 0xe07a2a], 1], [[0x6ab0e0, 0xf4f0ea, 0x6ab0e0]], [[0xe07a2a, 0xf4f0ea, 0x1f8a4c]], [[0x1f8a4c, 0xe8b830, 0x1f8a4c]], [[0xf4f0ea, 0x2a4a9a, 0xc8202a]], [[0x2a4a9a, 0xe8b830]], [[0xe8b830, 0x2a4a9a, 0xc8202a]], [[0xf4f0ea, 0xc8202a]], [[0x2a4a9a, 0xe8b830, 0x2a4a9a]], [[0xf4f0ea, 0xc8202a, 0xf4f0ea], 1],
  [[0x1f8a4c, 0xf4f0ea, 0x1f8a4c], 1], [[0xc8202a, 0x17171a, 0x1f8a4c]], [[0xc8202a, 0x1f8a4c]], [[0xe8b830, 0x1f8a4c, 0xc8202a]], [[0x2a4a9a, 0xf4f0ea, 0x2a4a9a]], [[0xc8202a, 0xf4f0ea, 0x17171a]], [[0x1f8a4c, 0xc8202a], 1], [[0x7fc0e8, 0xf4f0ea, 0x7fc0e8]],
];

/** The parks', squares', piers' and boats' quarter: on a phone one for them all (finish: once the last of them is built). */
export function parkQuarter(c, k = 'parkQ') { // (k: cityQ, the houses' that are strewn over the whole map; lateQ, what is built after them: nyc.js)
  if (!c.lite) return new Quarter(c); if (c[k]) return c[k];
  const q = c[k] = new Quarter(c), done = q.done.bind(q); q.finish = done; q.done = () => ({ own: 0 }); return q;
}
/** One neighbourhood's worth: what stands (put: each falls by itself), and what is trodden flat (trod). The low and small things of
 *  it, and on a phone all of it, are one draw. */
export class Quarter {
  constructor(c) { this.c = c; this.one = new OneMesh(skin()); this.trod = new Trodden(); this.own = 0; this.hung = []; }
  /** A building: its model drawn about (x, z) and turned by r; [w, d, h] its box, o.box: where that box's middle is from there. */
  put(id, x, z, r, [w, d, h], paint, o = {}) {
    const { K, scene, buildings, grid, names, lite, inRingBox } = this.c, [bx, bz] = o.box ? world(x, z, r, ...o.box) : [x, z], c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), aw = w * c + d * s, ad = w * s + d * c;
    if (inRingBox?.(bx, bz, aw / 2, ad / 2)) return null; // (the Title Match stands here)
    const b = new K.Building(bx, bz, aw, ad, h, { skipWindows: true });
    if (Math.abs(Math.sin(2 * r)) > 0.05) b.obb = { hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r) };
    else if (Math.abs(Math.sin(r)) > 0.5) { b.w = aw; b.d = ad; }
    b._skipBodyIM = true; b.maxHp = b.hp = o.hp || Math.max(14, Math.round(h * 3 + w * d * 0.05));
    if (o.land !== null) { b.landmarkId = o.land || id; const name = names.get(b.landmarkId) || o.name; if (name) b.landmarkName = name; }
    b.pendingGLB = id + ' (procedural)'; b.debrisTint = o.tint || 0xc4beb0;
    if (lite && h < 5 && w * d > 16) b.ruinFlat = w * d > 70 ? 0.1 : 0.16; // (a phone: a great low hall lies flat; left a third as high it looked whole, only lower)
    if (o.soft) b.crushOnContact = true; if (o.rooms) b.furnished = o.rooms; if (o.onWater) b.onWater = true; if (o.uproot) b.uproot = o.uproot; if (o.bridge) b.isBridge = true;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
    if (o.one || (o.one === undefined && (lite ? h < 21 : h < 2.5))) { this.one.add(b, paint.geometry(), x, z, r); return b; }
    const mesh = paint.build(); this.own++;
    mesh.position.set(x, 0, z); mesh.rotation.y = r; mesh.name = id; mesh.userData.procedural = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); scene.add(mesh); b.customMesh = mesh;
    return b;
  }
  /** Something small that a foot treads flat: at (x, z) on the map, r its reach. */
  small(paint, x, z, ry = 0, r = 0.3) { const g = paint.isBufferGeometry ? paint : paint.geometry(); g.rotateY(ry); g.translate(x, 0, z); this.trod.add(skin(), g, x, z, r); }
  /** Something fixed to a building that is modelled elsewhere (letters on a roof, a crown, a canopy): drawn about (x, z), turned by r;
   *  each part of it goes with the bit of building that carries it. On a phone all of these are one draw. */
  hang(id, paint, r, o = {}) {
    const b = typeof id === 'string' ? this.c.buildings.find((q) => q.landmarkId === id && !q.destroyed) : id;
    if (!b) { console.info('[nyc] not there to be dressed:', id); return null; }
    const pieces = [], g = paint.geometry(pieces), ox = (o.x ?? b.x) - b.x, oz = (o.z ?? b.z) - b.z, c = Math.cos(r), s = Math.sin(r);
    if (this.c.lite) { for (const p of pieces) (this.c.dressed ||= []).push([b, b.x + ox + p[2] * c + p[4] * s, p[3], b.z + oz - p[2] * s + p[4] * c]); g.rotateY(r); g.translate(b.x + ox, 0, b.z + oz); this.hung.push([b, g]); return b; }
    g.rotateY(r); g.translate(ox, 0, oz); for (const p of pieces) [p[2], p[4]] = [p[2] * c + p[4] * s + ox, -p[2] * s + p[4] * c + oz];
    for (const p of pieces) (this.c.dressed ||= []).push([b, b.x + p[2], p[3], b.z + p[4]]);
    const m = new THREE.Mesh(g, skin()); m.name = 'on ' + (b.landmarkId || 'a house'); m.castShadow = !!o.cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tears = true; m.userData.pieces = pieces;
    b.group.add(m); this.own++;
    return b;
  }
  /** Ground that lies there (paving, a pool): drawn with the rest, and nothing falls. */
  ground(paint, x = 0, z = 0, r = 0) { this.one.add(null, paint.geometry(), x, z, r); }
  done() {
    if (this.hung.length) {
      const m = new THREE.Mesh(mergeGeometries(this.hung.map((h) => h[1]), false), skin()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.c.scene.add(m);
      let i = 0;
      for (const [b, g] of this.hung) {
        const at = i, n = g.index.count, collapse = b.collapse; i += n; g.dispose();
        b.collapse = (world) => { if (!b.destroyed) { m.geometry.index.array.fill(0, at, at + n); m.geometry.index.needsUpdate = true; } b.collapse = collapse; return b.collapse(world); };
      }
    }
    this.one.build(this.c.scene); this.trod.build(this.c.scene, this.c.world); return { own: this.own }; }
}
