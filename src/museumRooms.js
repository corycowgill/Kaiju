// What is inside Chicago's museums (buildingInteriors.js lays it out as it does every building's rooms, and city.js shows it
// where a wall is torn off): the Art Institute's galleries, the Field Museum's skeletons and dioramas, the Adler's
// planets and rockets, the Shedd's tanks. The pictures are rows 1536 and down of the rooms' own (tools/build_museum_rooms.py);
// bones, elephants, planets and whales are quads all round, so that they are whole from every side. Metres, front to +z.
import { K_GLOW } from './roomKinds.js';
import { C } from './greatExhibits.js';
import { GREAT, GREAT_LAYOUTS } from './greatRooms.js';

export const MUSEUM_ROWS = 1184;   // px: what they add to the picture's height
// The paintings (all of them the museum's own, and public domain): width on the picture, and in the room, metres
const ART = [['jatte', 236, 160, 3.9], ['rainy', 200, 160, 3.4], ['herring', 210, 128, 2.6], ['wave', 190, 128, 2.2], ['wheat', 212, 128, 2.6], ['train', 170, 128, 2.2], ['cliff', 160, 128, 2],
  ['bedroom', 208, 160, 2.8], ['lilies', 168, 160, 2.6], ['moulin', 184, 160, 2.6], ['apples', 200, 160, 2.6], ['millinery', 176, 160, 2.5], ['sisters', 130, 160, 2], ['selfportrait', 126, 160, 1.7], ['acrobats', 122, 160, 1.9], ['assumption', 96, 160, 2.3]];
export const PAINTINGS = ART.map((a) => a[0]);
export function museumSprites(S) {
  const row = (y, h, list, x = 0) => { for (const [n, w, hh = h] of list) { S[n] = [x, y, w, hh]; x += w; } };
  row(1536, 256, [['mfWood', 256], ['mfMarble', 256], ['mfDark', 256], ['mfTile', 256], ['mcGlass', 256], ['mcStars', 256]]);
  row(1536, 128, [['pl_earth', 256], ['pl_jupiter', 256]], 1536); row(1664, 128, [['pl_mars', 256], ['pl_moon', 256]], 1536);
  row(1792, 96, [['mwPale', 512], ['mwRed', 512], ['mwStone', 512], ['mwNight', 512]]);
  const wide = ART.filter((a) => a[2] === 160), low = ART.filter((a) => a[2] === 128);
  row(1888, 160, wide.map(([n, w]) => ['art_' + n, w])); row(2048, 128, low.map(([n, w]) => ['art_' + n, w])); row(2048, 96, [['mwSea', 512], ['pl_sun', 128], ['beluga', 128]], 1216);
  row(2208, 192, ['bison', 'elk', 'bear', 'zebra', 'gorilla'].map((n) => ['dio_' + n, 320]));
  row(2208, 96, [['skullRex', 160], ['bone', 64, 64], ['spines', 64, 64], ['hide', 64, 64], ['foil', 64, 64]], 1600); row(2304, 96, [['skullTrike', 160], ['water', 128, 64]], 1600);
  row(2400, 160, [['tkReef', 384], ['tkTurtle', 256], ['tkShark', 448], ['tkJelly', 256], ['tkJelly2', 256], ['tkBeluga', 448]]);
  row(2560, 160, [['spNebula', 256], ['spGalaxy', 256], ['spSaturn', 256], ['spLander', 256], ['spMilky', 512], ['tkReef2', 384]]);
}

const BONE = [1.17, 1.12, 1.02], WHITE = [1, 1, 1], PLINTH = [0.78, 0.76, 0.71], DARK = [0.1, 0.1, 0.12], BRASS = [0.72, 0.56, 0.26];
/** The exhibits, given the rooms' own tools (quad, box, .. and where each picture is). */
export function museumFurniture(tools) {
  const { quad, upZ, upX, flat, box, part, _uv } = tools;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** A round thing along points [x, y, z, radius(, radius across)], n sides, each length of it with the whole picture (or, wrap: its part of it). */
  function tube(o, P, n, uv, col = WHITE, kind = 0, wrap = false) {
    const ring = P.map((p, i) => {
      const d = unit(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), s = unit(Math.abs(d[1]) > 0.95 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), u = cross(s, d), r2 = p[4] ?? p[3];
      return Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2 + Math.PI / n, c = Math.cos(a) * r2, e = Math.sin(a) * p[3]; return [p[0] + s[0] * c + u[0] * e, p[1] + s[1] * c + u[1] * e, p[2] + s[2] * c + u[2] * e]; });
    });
    for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < n; k++) {
      const q = (k + 1) % n, t = wrap ? [uv[0] + (uv[2] - uv[0]) * k / n, uv[1] + (uv[3] - uv[1]) * i / (P.length - 1), uv[0] + (uv[2] - uv[0]) * (k + 1) / n, uv[1] + (uv[3] - uv[1]) * (i + 1) / (P.length - 1)] : uv;
      quad(o, ring[i + 1][k], ring[i + 1][q], ring[i][q], ring[i][k], t, col, 1, kind);
    }
  }
  /** A globe: the map of it round, from the north down. */
  const globe = (o, x, y, z, r, uv, n = 12, m = 6, kind = 0, col = WHITE, to = 1) => tube(o, Array.from({ length: m + 1 }, (_, i) => { const a = i / m * Math.PI * to; return [x, y + Math.cos(a) * r, z, Math.max(0.004, Math.sin(a) * r)]; }), n, uv, col, kind, true);
  Object.assign(tools, { tube, globe });   // (greatExhibits.js has them too)
  const stand = (o, w, d, h = 0.35) => box(o, w, h, d, null, null, PLINTH);
  /** A skeleton. back: [x, y, r] from the tail's tip to the skull; ribs: [from, to, depth, half width]; legs: [[hip x, hip y, z], knee, ankle, toe..] */
  function bones(o, { back, ribs, legs, spine = 0.4, extra }) {
    tube(o, back.map(([x, y, r]) => [x, y, 0, r * 1.35]), 4, _uv.bone, BONE);
    for (let i = 0; i + 1 < back.length; i++) { const [x0, y0, r0] = back[i], [x1, y1, r1] = back[i + 1], h0 = spine * Math.min(1, r0 * 7), h1 = spine * Math.min(1, r1 * 7); quad(o, [x0, y0, 0], [x1, y1, 0], [x1, y1 + r1 + h1, 0], [x0, y0 + r0 + h0, 0], _uv.spines, BONE); }
    const at = (x) => { for (let i = 0; i + 1 < back.length; i++) if (x >= back[i][0] && x <= back[i + 1][0]) { const t = (x - back[i][0]) / (back[i + 1][0] - back[i][0]); return back[i][1] + (back[i + 1][1] - back[i][1]) * t; } return back[0][1]; };
    const [a, b, deep, half, n] = ribs, w = 0.075;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = a + (b - a) * t, y = at(x), k = 0.62 + 0.38 * Math.sin(Math.PI * (0.2 + t * 0.65)), D = deep * k, H = half * k;
      for (const s of [1, -1]) { const p = [[x, y, 0.06 * s], [x - 0.04, y - D * 0.18, H * 0.8 * s], [x - 0.02, y - D * 0.6, H * s], [x + 0.16, y - D, H * 0.42 * s]]; for (let j = 0; j < 3; j++) { const u = p[j], v = p[j + 1]; quad(o, [v[0] - w, v[1], v[2]], [v[0] + w, v[1], v[2]], [u[0] + w, u[1], u[2]], [u[0] - w, u[1], u[2]], part('bone', 0.1, 0.9), BONE); } }
    }
    for (const L of legs) {
      for (const s of [1, -1]) {
        const p = L.p.map(([x, y], i) => [x + (s < 0 ? (L.step || 0) * i / (L.p.length - 1) : 0), y, L.z * s]);
        for (let i = 0; i + 1 < p.length; i++) { const m = p[i].map((v, k) => (v + p[i + 1][k]) / 2), r = L.r * 1.3 * (1 - i * 0.2); tube(o, [[...p[i], r * 1.25], [...m, r * 0.72], [...p[i + 1], r * 1.15]], 3, _uv.bone, BONE); }
        const f = p[p.length - 1]; for (const g of [-0.28, 0, 0.28]) quad(o, [f[0] - 0.05, 0.37, f[2]], [f[0] + L.foot, 0.37, f[2] + g * L.foot], [f[0] + L.foot * 0.8, 0.46, f[2] + g * L.foot * 0.8], [f[0], f[1] + 0.05, f[2]], _uv.bone, BONE);
      }
      // (what the legs hang from: a hip, a shoulder blade)
      const [hx, hy] = L.p[0]; for (const s of [1, -1]) quad(o, [hx - L.r * 4, hy - 0.05, L.z * s], [hx + L.r * 4, hy - 0.1, L.z * s], [hx + L.r * 3, hy + 0.45, L.z * 0.35 * s], [hx - L.r * 3.4, hy + 0.5, L.z * 0.35 * s], _uv.bone, BONE);
    }
    extra?.();
    // (the iron it stands on)
    for (const L of legs) { const x = L.p[0][0]; upZ(o, x - 0.03, x + 0.03, 0.3, at(x), 0, _uv.white, DARK); }
  }
  /** A skull: both cheeks of it, and what is between them. x, y: the back of it. */
  function skull(o, name, x, y, w, h, half, nose = 0.35) {
    for (const s of [1, -1]) quad(o, [x, y, half * s], [x + w, y, half * nose * s], [x + w, y + h, half * nose * s], [x, y + h, half * s], _uv[name], BONE);
    quad(o, [x + w * 0.1, y + h * 0.9, half * 0.9], [x + w * 0.9, y + h * 0.72, half * nose], [x + w * 0.9, y + h * 0.72, -half * nose], [x + w * 0.1, y + h * 0.9, -half * 0.9], _uv.bone, BONE);
  }
  const line = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  const F = {
    // SUE: a Tyrannosaurus twelve metres long
    rex(o) {
      stand(o, 11.6, 3.2);
      bones(o, { back: line(19, (t) => [-6.3 + t * 9.9, 2.5 + 1.35 * Math.sin(Math.min(1, t * 1.55) * Math.PI / 2) + (t > 0.86 ? (t - 0.86) * 5.2 : 0), 0.035 + 0.13 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)]), ribs: [0.3, 3, 1.75, 0.72, 11], spine: 0.34,
        legs: [{ p: [[-0.5, 3.6], [0.25, 2.4], [-0.55, 1.15], [-0.25, 0.42]], z: 0.62, r: 0.15, foot: 0.85, step: 1 }],
        extra() {
          skull(o, 'skullRex', 3.45, 3.95, 1.75, 1.15, 0.42);
          for (const s of [1, -1]) { tube(o, [[2.75, 2.75, 0.5 * s, 0.06], [2.95, 2.35, 0.55 * s, 0.045], [3.25, 2.4, 0.5 * s, 0.03]], 3, _uv.bone, BONE); }
        } });
    },
    // a long-necked one, as tall as the hall lets it be
    titan(o) {
      stand(o, 12, 3.6);
      bones(o, { back: line(23, (t) => [-8.4 + t * 15.4, t < 0.62 ? 1.7 + 2.9 * Math.sin(t / 0.62 * Math.PI / 2) : 4.6 + (t - 0.62) * 4.6 * (1 + (t - 0.62) * 1.2), 0.04 + 0.2 * Math.sin(Math.min(1, t * 1.9) * Math.PI / 2) * (t > 0.6 ? 1 - (t - 0.6) * 1.5 : 1)]), ribs: [-0.6, 2.4, 2.3, 1.05, 11], spine: 0.42,
        legs: [{ p: [[-1.1, 4.1], [-0.75, 2.2], [-1, 0.5]], z: 0.85, r: 0.2, foot: 0.5, step: 0.8 }, { p: [[2.3, 4], [1.95, 2.3], [2.25, 0.5]], z: 0.85, r: 0.18, foot: 0.45, step: -0.7 }],
        extra() { skull(o, 'skullRex', 6.85, 6.3, 0.95, 0.55, 0.2, 0.6); } });
    },
    trike(o) {
      stand(o, 8, 2.8);
      bones(o, { back: line(13, (t) => [-3.7 + t * 5.6, 1.35 + 1.15 * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2) - (t > 0.8 ? (t - 0.8) * 1.6 : 0), 0.04 + 0.11 * Math.min(1, t * 2.2)]), ribs: [-0.4, 1.5, 1.35, 0.78, 9], spine: 0.26,
        legs: [{ p: [[-0.9, 2.3], [-0.5, 1.35], [-0.9, 0.5]], z: 0.62, r: 0.14, foot: 0.4, step: 0.5 }, { p: [[1.3, 1.9], [1, 1.2], [1.35, 0.5]], z: 0.68, r: 0.12, foot: 0.35, step: -0.4 }],
        extra() {
          skull(o, 'skullTrike', 1.6, 1.15, 2.3, 1.55, 0.6, 0.25);
          quad(o, [1.75, 1.7, 0.75], [1.75, 1.7, -0.75], [1.45, 3.05, -0.95], [1.45, 3.05, 0.95], _uv.bone, BONE);
          for (const s of [1, -1]) tube(o, [[2.55, 2.3, 0.3 * s, 0.1], [3.2, 2.65, 0.42 * s, 0.07], [3.85, 2.8, 0.45 * s, 0.012]], 4, _uv.bone, BONE);
          tube(o, [[3.5, 1.95, 0, 0.08], [3.75, 2.3, 0, 0.015]], 4, _uv.bone, BONE);
        } });
    },
    mammoth(o) {
      stand(o, 6.4, 2.8);
      bones(o, { back: line(11, (t) => [-2.2 + t * 4, 2.75 + 0.75 * Math.sin(t * 2.3) - (t < 0.15 ? (0.15 - t) * 4 : 0), 0.05 + 0.1 * Math.min(1, t * 4)]), ribs: [-0.9, 1.3, 1.7, 0.8, 9], spine: 0.45,
        legs: [{ p: [[-1.3, 2.9], [-1.05, 1.6], [-1.35, 0.5]], z: 0.6, r: 0.15, foot: 0.3, step: 0.4 }, { p: [[1.35, 3], [1.1, 1.7], [1.35, 0.5]], z: 0.62, r: 0.15, foot: 0.3, step: -0.4 }],
        extra() {
          tube(o, [[1.7, 3.9, 0, 0.3], [2.1, 3.75, 0, 0.5], [2.45, 3.1, 0, 0.36], [2.5, 2.6, 0, 0.16]], 6, _uv.bone, BONE);
          for (const s of [1, -1]) tube(o, [[2.5, 2.8, 0.26 * s, 0.11], [2.9, 2.0, 0.5 * s, 0.1], [3.5, 1.7, 0.66 * s, 0.08], [4, 2.1, 0.5 * s, 0.05], [4.1, 2.6, 0.26 * s, 0.01]], 5, _uv.white, [0.93, 0.86, 0.7]);
        } });
    },
    // a flyer hung from the ceiling, wings out
    ptero(o) {
      const y = 5.6;
      tube(o, [[-1, y, 0, 0.05], [0, y + 0.1, 0, 0.16], [0.9, y + 0.25, 0, 0.08], [1.5, y + 0.5, 0, 0.07]], 4, _uv.bone, BONE);
      quad(o, [1.4, y + 0.4, 0], [3.2, y + 0.3, 0], [3.2, y + 0.38, 0], [1.4, y + 0.75, 0], _uv.bone, BONE); quad(o, [0.7, y + 1.1, 0], [1.5, y + 0.5, 0], [1.7, y + 0.7, 0], [0.8, y + 1.2, 0], _uv.bone, BONE);
      for (const s of [1, -1]) { tube(o, [[0.3, y + 0.1, 0.1 * s, 0.07], [0.6, y + 0.45, 1.1 * s, 0.05], [1, y + 0.6, 2.2 * s, 0.05], [0.2, y + 0.5, 3.8 * s, 0.03], [-1, y + 0.3, 5 * s, 0.01]], 3, _uv.bone, BONE); quad(o, [-0.8, y, 0.1 * s], [-1, y + 0.3, 5 * s], [1, y + 0.6, 2.2 * s], [0.3, y + 0.1, 0.1 * s], _uv.white, [0.5, 0.4, 0.3]); }
      for (const x of [-0.4, 0.9]) upZ(o, x - 0.012, x + 0.012, y, 9, 0, _uv.white, DARK);
    },
    // one of the pair of elephants of the great hall
    elephant(o) {
      stand(o, 6, 3, 0.4); const h = _uv.hide;
      tube(o, [[-2.05, 2.4, 0, 0.2, 0.2], [-1.85, 2.5, 0, 0.85, 0.72], [-0.9, 2.45, 0, 1.12, 0.98], [0.3, 2.5, 0, 1.12, 0.98], [1.1, 2.75, 0, 0.9, 0.78], [1.5, 3, 0, 0.6, 0.5]], 8, h);
      tube(o, [[1.2, 3.1, 0, 0.4, 0.4], [1.6, 3.25, 0, 0.72, 0.6], [2.1, 3.15, 0, 0.62, 0.52], [2.45, 2.95, 0, 0.32, 0.32], [2.95, 3.1, 0, 0.24, 0.24], [3.35, 3.7, 0, 0.18, 0.18], [3.3, 4.3, 0, 0.13, 0.13], [3, 4.5, 0, 0.07, 0.07]], 7, h);
      for (const [x, z, d] of [[-1.35, 0.55, 0.1], [-1.35, -0.55, -0.35], [0.95, 0.52, 0.35], [0.95, -0.52, -0.1]]) tube(o, [[x, 2.2, z, 0.42], [x + d * 0.6, 1.3, z, 0.29], [x + d, 0.42, z, 0.31]], 6, h);
      for (const s of [1, -1]) { quad(o, [1.5, 3.7, 0.5 * s], [1.3, 2.4, 0.75 * s], [0.45, 2.7, 1.45 * s], [0.5, 3.8, 1.5 * s], h, [0.9, 0.88, 0.86]); tube(o, [[2.3, 2.7, 0.26 * s, 0.09], [2.9, 2.45, 0.42 * s, 0.075], [3.5, 2.75, 0.45 * s, 0.015]], 5, _uv.white, [0.95, 0.9, 0.78]); }
      tube(o, [[-2.05, 2.7, 0, 0.05], [-2.35, 1.7, 0.1, 0.03]], 3, h);
    },
    // an animal behind glass: its case, two metres deep
    ...Object.fromEntries(['bison', 'elk', 'bear', 'zebra', 'gorilla'].map((n) => ['dio_' + n, (o) => { box(o, 5, 3.3, 1.2, null, null, [0.2, 0.15, 0.11]); upZ(o, -2.4, 2.4, 0.35, 3.15, 0.61, _uv['dio_' + n], WHITE, K_GLOW); }])),
    vitrine(o) { box(o, 1.6, 0.9, 0.8, null, null, [0.3, 0.22, 0.16]); box(o, 1.5, 0.75, 0.7, _uv.glaze, null, [0.8, 0.9, 0.92], 0.9); tube(o, [[-0.3, 0.92, 0, 0.12], [-0.3, 1.15, 0, 0.2], [-0.3, 1.45, 0, 0.09]], 6, _uv.white, [0.66, 0.32, 0.18]); globe(o, 0.35, 1.1, 0, 0.18, _uv.bone, 6, 3); },
    // ---- the Art Institute's
    ...Object.fromEntries(ART.map(([n, w, h, m]) => ['art_' + n, (o) => { const H = m * h / w; box(o, m, H, 0.08, _uv['art_' + n], null, BRASS, 2.15 - H / 2, null); upZ(o, m / 2 + 0.15, m / 2 + 0.4, 1.3, 1.5, 0.05, _uv.white, WHITE); }])),
    bench2(o) { flat(o, -1.1, -0.35, 1.1, 0.35, 0.45, _uv.sofaTop); for (const z of [0.35, -0.35]) upZ(o, -1.1, 1.1, 0.33, 0.45, z, _uv.white, [0.2, 0.15, 0.11]); for (const x of [-0.95, 0.95]) upX(o, -0.3, 0.3, 0, 0.35, x, _uv.white, [0.2, 0.15, 0.11]); },
    rope(o) { for (const x of [-1.6, 0, 1.6]) tube(o, [[x, 1, 0, 0.05], [x, 0, 0, 0.05]], 4, _uv.white, BRASS); for (const x of [-0.8, 0.8]) upZ(o, x - 0.8, x + 0.8, 0.78, 0.84, 0, _uv.white, [0.5, 0.08, 0.1]); },
    // white marble on a plinth: a bust, an urn, a turned figureless form
    bust(o) { box(o, 0.8, 1.15, 0.8, null, null, [0.42, 0.4, 0.38]); tube(o, [[0, 1.15, 0, 0.2], [0, 1.3, 0, 0.12], [0, 1.45, 0, 0.36, 0.22], [0, 1.68, 0, 0.3, 0.2], [0, 1.78, 0, 0.11], [0, 1.9, 0, 0.15], [0, 2.08, 0, 0.17], [0, 2.22, 0, 0.09], [0, 2.25, 0, 0.01]], 8, _uv.white, [0.93, 0.92, 0.89]); },
    urn(o) { box(o, 0.9, 0.8, 0.9, null, null, [0.42, 0.4, 0.38]); tube(o, [[0, 0.8, 0, 0.24], [0, 0.95, 0, 0.1], [0, 1.25, 0, 0.42], [0, 1.6, 0, 0.46], [0, 1.85, 0, 0.2], [0, 2, 0, 0.32]], 9, _uv.white, [0.24, 0.34, 0.52]); },
    bronze(o) { box(o, 2.4, 0.7, 1.4, null, null, [0.5, 0.48, 0.45]); tube(o, [[-0.8, 0.75, 0, 0.16], [-0.75, 1.5, 0.1, 0.3], [-0.1, 2, 0, 0.24], [0.6, 1.55, -0.1, 0.34], [0.8, 0.75, 0, 0.18]], 7, _uv.white, [0.36, 0.27, 0.17]); globe(o, -0.05, 2.45, 0, 0.3, _uv.white, 8, 5, 0, [0.4, 0.3, 0.19]); },
    // ---- the Adler's: the planets hung round a sun, to no one scale
    planets(o) {
      globe(o, 0, 4.4, 0, 1.15, _uv.pl_sun, 14, 8, K_GLOW);
      for (const [n, a, d, r, y] of [['moon', 0.5, 2, 0.2, 3.6], ['mars', 1.7, 2.7, 0.32, 4], ['earth', 2.9, 3.4, 0.55, 3.5], ['moon', 3.12, 4.2, 0.15, 3.8], ['mars', 3.9, 4.1, 0.42, 4.6], ['jupiter', 5.1, 5.1, 1, 4], ['jupiter', 0.2, 5.6, 0.75, 4.3]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d; globe(o, x, y, z, r, _uv['pl_' + n], 12, 6); upZ(o, x - 0.012, x + 0.012, y + r, 9, z, _uv.white, DARK); }
      const x = Math.cos(0.2) * 5.6, z = Math.sin(0.2) * 5.6, n = 14; for (let k = 0; k < n; k++) { const p = (q, r) => { const a = q / n * Math.PI * 2; return [x + Math.cos(a) * r, 4.3 + Math.sin(a) * r * 0.32, z + Math.sin(a) * r]; }; quad(o, p(k, 1.5), p(k + 1, 1.5), p(k + 1, 0.98), p(k, 0.98), _uv.white, k % 2 ? [0.78, 0.7, 0.54] : [0.72, 0.64, 0.5]); }
    },
    rocket(o) {
      box(o, 2.4, 0.4, 2.4, null, null, [0.2, 0.21, 0.26]); const W = _uv.white, a = [0.93, 0.93, 0.94], b = DARK;
      for (const [y0, r0, y1, r1, c] of [[0.4, 0.5, 0.7, 0.62, b], [0.7, 0.55, 2.2, 0.55, a], [2.2, 0.55, 2.4, 0.55, b], [2.4, 0.55, 3.5, 0.55, a], [3.5, 0.55, 3.85, 0.4, b], [3.85, 0.4, 4.6, 0.4, a], [4.6, 0.4, 5, 0.22, a], [5, 0.22, 5.35, 0.2, [0.7, 0.72, 0.75]], [5.35, 0.2, 5.65, 0.04, [0.7, 0.72, 0.75]], [5.65, 0.03, 6.2, 0.015, a]]) tube(o, [[0, y1, 0, r1], [0, y0, 0, r0]], 10, W, c);
      for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2 + 0.785), s = Math.sin(k * Math.PI / 2 + 0.785); quad(o, [c * 0.5, 0.45, s * 0.5], [c * 1.05, 0.45, s * 1.05], [c * 0.62, 1.2, s * 0.62], [c * 0.5, 1.4, s * 0.5], W, a); quad(o, [c * 0.72 - s * 0.02, 1.7, s * 0.72 + c * 0.02], [c * 0.556 - s * 0.16, 1.7, s * 0.556 + c * 0.16], [c * 0.556 - s * 0.16, 2.1, s * 0.556 + c * 0.16], [c * 0.72 - s * 0.02, 2.1, s * 0.72 + c * 0.02], W, [0.75, 0.1, 0.12]); }
    },
    // a lander in its foil, on its four legs
    lander(o) {
      flat(o, -3, -3, 3, 3, 0.05, _uv.pl_moon); const f = _uv.foil;
      tube(o, [[0, 2.3, 0, 1.5], [0, 1.15, 0, 1.5]], 8, f); flat(o, -1.4, -1.4, 1.4, 1.4, 2.28, f); tube(o, [[0, 1.15, 0, 0.3], [0, 0.55, 0, 0.6]], 8, _uv.white, DARK);
      tube(o, [[0, 4.1, 0, 0.35], [0, 3.8, 0, 0.95], [0, 2.8, 0, 1.05], [0, 2.3, 0, 0.8]], 8, _uv.white, [0.66, 0.67, 0.7]);
      for (const s of [1, -1]) quad(o, [0.3 * s, 3.1, 1.06], [0.75 * s, 3.1, 0.86], [0.7 * s, 3.55, 0.84], [0.35 * s, 3.55, 1.02], _uv.white, DARK);
      for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2); tube(o, [[c * 1.4, 2.1, s * 1.4, 0.07], [c * 2.7, 0.2, s * 2.7, 0.07]], 4, f); tube(o, [[c * 1.4, 1.2, s * 1.4, 0.04], [c * 2.4, 0.7, s * 2.4, 0.04]], 3, f); tube(o, [[c * 2.7, 0.2, s * 2.7, 0.4], [c * 2.7, 0.08, s * 2.7, 0.45]], 8, f); }
      upX(o, -0.05, 0.05, 4.1, 4.9, 0.3, _uv.white, DARK); tube(o, [[0.3, 4.9, 0, 0.5], [0.42, 4.75, 0, 0.02]], 8, _uv.white, [0.9, 0.9, 0.9]);
    },
    capsule(o) { box(o, 3, 0.35, 3, null, null, [0.2, 0.21, 0.26]); tube(o, [[0, 3, 0, 0.3], [0, 2.8, 0, 0.42], [0, 1, 0, 1.25], [0, 0.75, 0, 1.2]], 12, _uv.white, [0.36, 0.36, 0.4]); tube(o, [[0, 0.75, 0, 1.2], [0, 0.4, 0, 0.6]], 12, _uv.white, [0.4, 0.26, 0.18]); quad(o, [-0.3, 1.5, 1.04], [0.3, 1.5, 1.04], [0.22, 2.1, 0.77], [-0.22, 2.1, 0.77], _uv.white, DARK); },
    // an orrery on a table; a telescope
    scope(o) { for (const a of [0.4, 2.5, 4.6]) tube(o, [[0, 1.7, 0, 0.05], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 0.05]], 4, _uv.white, [0.4, 0.26, 0.15]); tube(o, [[-1.3, 1.1, 0, 0.09], [-0.2, 1.7, 0, 0.13], [1.5, 2.6, 0, 0.2]], 8, _uv.white, BRASS); },
    ...Object.fromEntries(['Nebula', 'Galaxy', 'Saturn', 'Lander'].map((n) => ['sp' + n, (o) => { box(o, 4.4, 2.8, 0.14, null, null, DARK, 0.9, null); upZ(o, -2.1, 2.1, 1, 3.6, 0.08, _uv['sp' + n], WHITE, K_GLOW); }])),
    // the sky theatre: a dome of stars, the seats round its projector
    dome(o) {
      globe(o, 0, 0.9, 0, 7.4, part('spMilky', 0, 1, 0, 1), 18, 4, K_GLOW, [0.95, 0.95, 1], 0.5);
      box(o, 1.4, 1, 1.4, null, null, DARK); globe(o, 0, 1.7, 0, 0.62, _uv.mcStars, 10, 6, 0, [2, 2, 2]);
      for (const [r, n] of [[3, 6], [4.4, 9], [5.8, 12]]) for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI * 2, w = Math.PI * r / n * 0.82, c = Math.cos(a), s = Math.sin(a), x = c * r, z = s * r; quad(o, [x + s * w, 0.1, z - c * w], [x - s * w, 0.1, z + c * w], [x - s * w + c * 0.3, 1.15, z + c * w + s * 0.3], [x + s * w + c * 0.3, 1.15, z - c * w + s * 0.3], part('chairs', 0, 0.75), [0.5, 0.55, 0.9]); }
    },
    // ---- the Shedd's: tanks let into black rock, and lit from above
    ...Object.fromEntries([['Reef', 7], ['Reef2', 7], ['Turtle', 5], ['Shark', 8.6], ['Jelly', 4.6], ['Jelly2', 4.6], ['Beluga', 8.6]].map(([n, w]) => ['tk' + n, (o) => { box(o, w + 0.6, 4, 1.6, null, null, [0.12, 0.16, 0.18]); upZ(o, -w / 2, w / 2, 0.7, 3.6, 0.82, _uv['tk' + n], WHITE, K_GLOW); upZ(o, w / 2, -w / 2, 0.7, 3.6, -0.82, _uv['tk' + n], WHITE, K_GLOW); upZ(o, -w / 2, w / 2, 0.42, 0.62, 0.83, _uv.white, [0.3, 0.5, 0.56]); }])),
    // the reef in the round, under the rotunda
    reefRound(o) { const c = _uv, k = 3.4; tube(o, [[0, 0.6, 0, k + 0.25], [0, 0, 0, k + 0.35]], 15, c.white, [0.2, 0.25, 0.27]); for (const [a, n] of [[0, 'tkReef'], [1, 'tkReef2'], [2, 'tkTurtle']]) for (let i = 0; i < 5; i++) { const p = (q) => { const t = (a * 5 + q) / 15 * Math.PI * 2; return [Math.cos(t) * k, Math.sin(t) * k]; }, [x0, z0] = p(i), [x1, z1] = p(i + 1); quad(o, [x1, 0.6, z1], [x0, 0.6, z0], [x0, 4.2, z0], [x1, 4.2, z1], part(n, i / 5, (i + 1) / 5), WHITE, 1, K_GLOW); } tube(o, [[0, 4.7, 0, k + 0.1], [0, 4.2, 0, k + 0.25]], 15, c.white, [0.16, 0.2, 0.22]); },
    // the whales' pool: water behind a long window, and three belugas in it
    pool(o) {
      flat(o, -8, -5, 8, 5, 3.4, _uv.water, WHITE, K_GLOW); for (const z of [5, -5]) { upZ(o, -8, 8, 0, 0.7, z, _uv.white, [0.35, 0.36, 0.36]); }
      upZ(o, -8, 8, 0.7, 3.6, -4.9, _uv.tkBeluga, WHITE, K_GLOW); upX(o, -5, 5, 0, 3.6, 8, _uv.white, [0.35, 0.36, 0.36]); upX(o, -5, 5, 0, 3.6, -8, _uv.white, [0.35, 0.36, 0.36]); flat(o, -8, -5, 8, 5, 0.3, _uv.water, [0.5, 0.6, 0.7], K_GLOW);
      for (const [x, y, z, t] of [[-3.5, 1.9, 2, 0.2], [1.5, 2.5, -1, -0.3], [4.2, 1.5, 2.6, 0.5]]) F.whale(o, x, y, z, t);
      for (let i = 0; i < 6; i++) upZ(o, -8 + i * 3.2 - 0.05, -8 + i * 3.2 + 0.05, 0.7, 3.6, 5.02, _uv.white, [0.3, 0.32, 0.33]);
    },
  };
  F.whale = (o, x = 0, y = 2, z = 0, t = 0) => {
    const c = Math.cos(t), s = Math.sin(t), P = (u, h, r, w = r) => [x + u * c, y + h, z + u * s, r, w], b = _uv.beluga;
    tube(o, [P(2.05, 0.05, 0.02), P(1.9, 0.08, 0.3, 0.26), P(1.4, 0.05, 0.5, 0.44), P(0.4, 0, 0.62, 0.58), P(-0.7, 0, 0.46, 0.4), P(-1.6, 0.05, 0.16, 0.12), P(-2, 0.08, 0.07, 0.07)], 8, b, WHITE);
    for (const k of [1, -1]) { quad(o, [x - 1.9 * c, y + 0.08, z - 1.9 * s], [x - 2.5 * c - s * 0.6 * k, y + 0.12, z - 2.5 * s + c * 0.6 * k], [x - 2.35 * c - s * 0.25 * k, y + 0.12, z - 2.35 * s + c * 0.25 * k], [x - 2.2 * c, y + 0.1, z - 2.2 * s], b); quad(o, [x + 0.9 * c - s * 0.5 * k, y - 0.25, z + 0.9 * s + c * 0.5 * k], [x + 0.5 * c - s * 0.5 * k, y - 0.25, z + 0.5 * s + c * 0.5 * k], [x + 0.2 * c - s * 1.05 * k, y - 0.6, z + 0.2 * s + c * 1.05 * k], [x + 0.6 * c - s * 1.05 * k, y - 0.6, z + 0.6 * s + c * 1.05 * k], b); }
  };
  return F;
}

// ---- the plans, 18 x 18 m (as buildingInteriors.js has them; wall, floor and ceiling by the name of their picture)
const art = (list) => list.map(([n, ...at]) => ['art_' + n, ...at]);
const MUSEUM_LAYOUTS = [
  { name: 'gallery', floor: 'mfWood', ceil: 'mcGlass', wall: 'mwPale', walls: [[0, 9, 6.4, 9, 'mwPale'], [11.6, 9, 18, 9, 'mwPale'], [9, 0, 9, 4.6, 'mwPale'], [9, 13.4, 9, 18, 'mwPale']],
    items: [...art([['jatte', 3.2, 9.1], ['bedroom', 14.8, 9.1], ['rainy', 3.2, 8.9, 2], ['wheat', 14.8, 8.9, 2], ['selfportrait', 9.1, 2.2, 1], ['lilies', 8.9, 2.2, 3], ['wave', 9.1, 15.8, 1], ['sisters', 8.9, 15.8, 3]]), ['bench2', 3.4, 13], ['bench2', 14.6, 13], ['bench2', 3.6, 4.6], ['bench2', 14.4, 4.6], ['rope', 3.2, 10.9], ['bust', 9, 9]] },
  { name: 'red gallery', floor: 'mfWood', ceil: 'mcGlass', wall: 'mwRed', walls: [[4.5, 5.6, 13.5, 5.6, 'mwRed'], [4.5, 12.4, 13.5, 12.4, 'mwRed'], [0, 9, 1.8, 9, 'mwRed']],
    items: [...art([['assumption', 9, 5.7], ['herring', 6.2, 5.7], ['moulin', 11.9, 5.7], ['train', 6, 5.5, 2], ['apples', 9, 5.5, 2], ['cliff', 12, 5.5, 2], ['rainy', 9, 12.3, 2], ['millinery', 5.9, 12.3, 2], ['acrobats', 12.2, 12.3, 2], ['jatte', 9, 12.5], ['selfportrait', 5.6, 12.5], ['sisters', 12.4, 12.5]]), ['bench2', 7, 9], ['bench2', 11, 9], ['urn', 2.4, 3], ['bust', 15.6, 3], ['urn', 15.6, 15], ['bust', 2.4, 15]] },
  { name: 'sculpture court', floor: 'mfMarble', ceil: 'mcGlass', wall: 'mwPale', walls: [[0, 17.7, 18, 17.7, 'mwPale']],
    items: [['bronze', 9, 9], ['bust', 3, 4], ['bust', 3, 9], ['bust', 3, 14], ['bust', 15, 4], ['bust', 15, 9], ['bust', 15, 14], ['urn', 9, 3], ['urn', 9, 15], ['bench2', 6, 6.4], ['bench2', 12, 11.6], ...art([['wheat', 4.4, 17.5, 2], ['lilies', 9, 17.5, 2], ['bedroom', 13.6, 17.5, 2]])] },
  { name: 'SUE', floor: 'mfMarble', ceil: 'mcGlass', wall: 'mwStone', walls: [], items: [['rex', 9, 9], ['vitrine', 3, 2.4], ['vitrine', 9, 2.4], ['vitrine', 15, 2.4], ['ptero', 9, 14], ['rope', 6, 12], ['rope', 11, 12]] },
  { name: 'the great hall', floor: 'mfMarble', ceil: 'mcGlass', wall: 'mwStone', walls: [], items: [['titan', 8.8, 9], ['ptero', 5, 3.6], ['bench2', 4, 15.4], ['bench2', 14, 15.4], ['vitrine', 14, 2.4]] },
  { name: 'elephants', floor: 'mfMarble', ceil: 'mcGlass', wall: 'mwStone', walls: [], items: [['elephant', 5.4, 8], ['elephant', 13, 10.4, 2], ['rope', 5.4, 11.6], ['rope', 12.6, 6.6], ['bench2', 9, 16], ['vitrine', 3, 2], ['vitrine', 15, 2]] },
  { name: 'hall of animals', floor: 'mfWood', ceil: 1, wall: 'mwStone', walls: [[0, 9, 18, 9, 'mwStone']], items: [['dio_bison', 3.4, 9.7], ['dio_zebra', 9, 9.7], ['dio_gorilla', 14.6, 9.7], ['dio_elk', 3.4, 8.3, 2], ['dio_bear', 9, 8.3, 2], ['dio_zebra', 14.6, 8.3, 2], ['dio_bear', 3.4, 17.2, 2], ['dio_elk', 14.6, 17.2, 2], ['dio_bison', 9, 0.8], ['bench2', 6, 13.4], ['bench2', 12, 13.4], ['bench2', 9, 4.4]] },
  { name: 'horned ones', floor: 'mfMarble', ceil: 1, wall: 'mwStone', walls: [[0, 17.7, 18, 17.7, 'mwStone']], items: [['trike', 7, 5], ['mammoth', 10.6, 12.2, 2], ['vitrine', 2.4, 14], ['vitrine', 15.8, 4], ['dio_gorilla', 4, 17, 2]] },
  { name: 'planets', floor: 'mfDark', ceil: 'mcStars', wall: 'mwNight', walls: [[0, 17.7, 18, 17.7, 'mwNight']], items: [['planets', 9, 8.6], ['spSaturn', 4, 17.4, 2], ['spGalaxy', 9, 17.4, 2], ['spNebula', 14, 17.4, 2], ['scope', 3, 3], ['bench2', 15, 3]] },
  { name: 'rockets', floor: 'mfDark', ceil: 'mcStars', wall: 'mwNight', walls: [[0, 0.3, 18, 0.3, 'mwNight']], items: [['lander', 5, 8], ['rocket', 12.6, 5], ['capsule', 13.4, 12.4], ['spLander', 4, 0.6], ['spNebula', 9, 0.6], ['spSaturn', 14, 0.6], ['rope', 5, 12.4], ['scope', 4, 15.6]] },
  { name: 'sky theatre', floor: 'mfDark', ceil: 'mcStars', wall: 'mwNight', walls: [], items: [['dome', 9, 9]] },
  { name: 'tanks', floor: 'mfTile', ceil: 1, wall: 'mwSea', walls: [[0, 17.7, 18, 17.7, 'mwSea']], items: [['tkShark', 5, 6], ['tkJelly', 13.6, 6], ['tkReef', 4.6, 12], ['tkTurtle', 12.6, 12], ['bench2', 5, 9], ['bench2', 13, 9], ['tkJelly2', 4, 16.6, 2], ['tkReef2', 12.6, 16.6, 2]] },
  { name: 'the reef in the round', floor: 'mfTile', ceil: 'mcGlass', wall: 'mwSea', walls: [], items: [['reefRound', 9, 9], ['tkJelly', 3, 1.4], ['tkShark', 12.4, 1.4], ['tkReef2', 5, 16.6, 2], ['tkTurtle', 13.4, 16.6, 2], ['bench2', 3, 9, 1], ['bench2', 15, 9, 1]] },
  { name: 'whales', floor: 'mfTile', ceil: 'mcGlass', wall: 'mwSea', walls: [], items: [['pool', 9, 8], ['bench2', 5, 15], ['bench2', 9, 15], ['bench2', 13, 15]] },
];
/** They follow the other plans: the first is number `at`. */
export function museumLayouts(at) {
  const all = [...MUSEUM_LAYOUTS, ...GREAT_LAYOUTS], no = new Map(all.map((l, i) => [l.name, i]));
  all.forEach((l) => { l.museum = true; }); museumLayouts.at = at;
  // (the other cities' rows have their plans by name, their colours as they are written)
  for (const rows of Object.values(GREAT)) for (const [, m] of rows) if (m.ground && typeof m.ground[0] === 'string') { m.ground = m.ground.map((n) => no.get(n)); m.up = m.up.map((n) => no.get(n)); if (m.tint) m.tint = C(m.tint); m.min = 1.3; }
  return all;
}

const [GALLERY, RED, COURT, SUE, HALL, ELEPHANTS, ANIMALS, HORNED, PLANETS, ROCKETS, DOME, TANKS, ROUND, WHALES] = MUSEUM_LAYOUTS.map((_, i) => i);
// (which building it is: how high its storeys are, u; what is on the ground floor, what over it)
const MUSEUMS = [
  [/^(art_institute(?!_(dormitory|lion))|modern_wing)/, { storey: 1.5, wall: 'mwPale', ground: [GALLERY, COURT, RED], up: [GALLERY, RED, GALLERY, RED, COURT] }],
  [/^field_museum/, { storey: 1.6, wall: 'mwStone', ground: [SUE, HALL, ELEPHANTS, ANIMALS], up: [ANIMALS, SUE, HORNED, ANIMALS, HORNED] }],
  [/^adler_planetarium/, { storey: 1.4, wall: 'mwNight', ground: [PLANETS, ROCKETS], up: [DOME, PLANETS] }],
  [/^adler_sky/, { storey: 2.3, wall: 'mwNight', ground: [ROCKETS, PLANETS], up: [PLANETS] }],
  [/^shedd_oceanarium/, { storey: 2.4, wall: 'mwSea', ground: [WHALES, WHALES, TANKS], up: [TANKS] }],
  [/^shedd/, { storey: 1.4, wall: 'mwSea', ground: [ROUND, TANKS], up: [TANKS, ROUND, TANKS] }],
];
/** What the building with this landmark's name has inside that others do not (null: nothing). city: 'dc', 'nyc', 'seattle' or 'sf' have rows of their own (greatRooms.js). */
export const museumOf = (land, city) => (land ? (GREAT[city] || MUSEUMS).find(([re]) => re.test(land))?.[1] || null : null);
/** Which plan: a and b say where on the floor it is, storey how high. */
export function museumUse(m, a, b, storey) { const l = storey ? m.up : m.ground; return museumLayouts.at + l[(a + b * 2 + storey) % l.length]; }
