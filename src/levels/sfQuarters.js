// What stands and hangs in San Francisco's streets, quarter by quarter: Grant Avenue's strings of lanterns and its dragon lamps, the
// market stalls of Stockton Street, the lanes, cafe tables on the pavements of Columbus Avenue; and, where the map has them
// (assets/levels/sf_streets.json "fur", (c) OpenStreetMap contributors, ODbL 1.0), the stairs down to the subway, letter boxes,
// bicycle racks and docks, telephones, cabinets, the green kiosks. Drawn into the parks' meshes (sfParks.js): a foot treads each
// piece down for itself. Units: .2 u a metre along the ground, things people use about .33; +X east, -Z north.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';
import { Paint, smooth } from './sfPaint.js';

const TAU = Math.PI * 2, drawn = {}, once = (k, draw) => (drawn[k] ||= (() => { const a = new Paint(false); draw(a); const g = a.geometry(); g.userData.noTwin = true; return g; })());
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const RED = smooth(0xc4201a), GOLD = smooth(0xd2a240), DARK = smooth(0x24282a), TURQ = smooth(0x1f8a72), IRON = smooth(0x3a4144), GRAN = 0x8f8c86;

/** How far it is from (x, z) along (dx, dz) to the first wall: a number up to `far`, or null. */
export function wallFinder(buildings, C = 14) {
  const cells = new Map(), key = (i, k) => i * 8192 + k;
  for (const b of buildings) { if (b.h < 0.7) continue; const w = b.w / 2, d = b.d / 2; for (let i = Math.floor((b.x - w) / C); i <= Math.floor((b.x + w) / C); i++) for (let k = Math.floor((b.z - d) / C); k <= Math.floor((b.z + d) / C); k++) { const l = cells.get(key(i, k)); if (l) l.push(b); else cells.set(key(i, k), [b]); } }
  const at = (x, z) => { for (const b of cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []) { const o = b.obb, dx = x - b.x, dz = z - b.z; if (o ? Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd : Math.abs(dx) < b.w / 2 && Math.abs(dz) < b.d / 2) return b; } return null; };
  const find = (x, z, dx, dz, from, far) => { for (let d = from; d <= far; d += 0.12) if (at(x + dx * d, z + dz * d)) return d; return null; };
  return { at, find };
}

// ---- drawings ----
const lantern = (a, x, y, r = 0.1, c = RED) => { a.lathe(c, [[r * 0.36, -r * 0.8], [r * 0.93, -r * 0.42], [r, 0], [r * 0.93, r * 0.42], [r * 0.36, r * 0.8]], 7, x, y); a.cyl(GOLD, r * 0.36, r * 0.36, r * 0.16, 6, x, y - r * 0.92).cyl(GOLD, r * 0.36, r * 0.36, r * 0.16, 6, x, y + r * 0.76).box(RED, r * 0.16, r * 0.62, r * 0.16, x, y - r * 1.52); };
/** A parklet, 1.9 by .5: boards level with the pavement, boxes for plants towards the traffic and at both ends, a bench along the back of them. */
const parklet = (a) => {
  const W = smooth(0xa9794c), W2 = smooth(0x8f6340), B = smooth(0x5e4630); a.box(B, 1.9, 0.03, 0.52, 0, 0.05); for (let i = 0; i < 7; i++) a.box(i % 2 ? W : W2, 1.88, 0.014, 0.07, 0, 0.08, -0.225 + i * 0.075);
  a.box(W, 1.9, 0.2, 0.09, 0, 0.09, 0.225).box(B, 1.86, 0.012, 0.06, 0, 0.285, 0.225); for (const s of [-1, 1]) { a.box(W2, 0.09, 0.2, 0.42, s * 0.905, 0.09, -0.03).box(B, 0.06, 0.012, 0.38, s * 0.905, 0.285, -0.03).box(smooth(0xd8d4c8), 0.02, 0.22, 0.02, s * 0.93, 0.29, 0.25).box(smooth(0xc8371f), 0.022, 0.05, 0.022, s * 0.93, 0.44, 0.25); }
  for (let i = 0; i < 12; i++) a.box(B, 0.012, 0.18, 0.004, -0.88 + i * 0.16, 0.1, 0.273); a.box(W, 1.3, 0.025, 0.12, 0, 0.2, 0.12).box(B, 0.03, 0.11, 0.1, -0.5, 0.09, 0.12).box(B, 0.03, 0.11, 0.1, 0.5, 0.09, 0.12);
};
/** The lamp of the quarter: a foot of dark red and gold, a dragon round a green post, a lantern under a small red roof. */
const dragonLamp = (a) => {
  a.lathe(smooth(0x6e1a1e), [[0.13, 0], [0.13, 0.06], [0.095, 0.1], [0.115, 0.17], [0.085, 0.25], [0.05, 0.31]], 10); for (const [r, y] of [[0.125, 0.062], [0.118, 0.17], [0.07, 0.275]]) a.lathe(GOLD, [[r, y - 0.012], [r + 0.012, y], [r, y + 0.012]], 10);
  a.cyl(TURQ, 0.026, 0.036, 0.98, 8, 0, 0.3, 0, { open: 1 }); let p = null; for (let i = 0; i <= 16; i++) { const t = i / 16, e = t * TAU * 1.9, r = 0.045 - t * 0.008, q = [Math.sin(e) * r, 0.42 + t * 0.72, Math.cos(e) * r]; if (p) a.limb(GOLD, p, q, 0.0075 + 0.009 * Math.sin(t * Math.PI), 0.0075 + 0.009 * Math.sin(Math.min(1, t + 0.06) * Math.PI), 4); p = q; }
  a.box(GOLD, 0.04, 0.035, 0.065, p[0], p[1], p[2] + 0.02); a.lathe(GOLD, [[0.03, 1.24], [0.085, 1.3], [0.1, 1.33], [0, 1.335]], 6);
  a.lathe('lit', [[0.06, 1.34], [0.078, 1.56]], 6); for (let i = 0; i < 6; i++) { const e = (i / 6) * TAU, s = Math.sin(e), c = Math.cos(e); a.limb(smooth(0x7a1c20), [s * 0.063, 1.335, c * 0.063], [s * 0.082, 1.57, c * 0.082], 0.007, 0.007, 4).limb(GOLD, [s * 0.15, 1.585, c * 0.15], [s * 0.185, 1.635, c * 0.185], 0.01, 0.005, 4); }
  a.lathe(RED, [[0.165, 1.575], [0.13, 1.61], [0.07, 1.65], [0.035, 1.72], [0, 1.73]], 6).lathe(smooth(0x7a1c20), [[0.0, 1.565], [0.165, 1.575]].reverse(), 6).lathe(GOLD, [[0.012, 1.72], [0.024, 1.76], [0.01, 1.79], [0, 1.85]], 6);
};
const FRUIT = [0xd9722a, 0x5f9a3a, 0xc23a30, 0xe2c23e, 0x7aa64a, 0x8a4a7a, 0xe6d9b0, 0x3f7a3a, 0xd4553a].map(smooth);
/** Crates of fruit and greens on a sloping stand before a shop; its back to the wall (-z). */
const stall = (a, seed) => {
  a.box(smooth(0x6a5038), 0.92, 0.13, 0.3, 0, 0, 0); for (const s of [-1, 1]) a.box(smooth(0x5a4530), 0.03, 0.27, 0.3, s * 0.46, 0, 0);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { const x = -0.345 + i * 0.23, z = 0.075 - k * 0.15, y = 0.14 + k * 0.075, c = FRUIT[Math.floor(hash(seed + i * 3.1, k * 7.7 + seed) * FRUIT.length)]; a.box(k ? smooth(0xb58d58) : smooth(0xd8d2c0), 0.215, 0.06, 0.14, x, y, z); a.hip(c, 0.195, 0.125, 0.045, x, y + 0.058, z, 0.06); }
  if (hash(seed, 4.2) < 0.5) a.box(smooth(0xd2a878), 0.2, 0.15, 0.17, hash(seed, 1) * 0.5 - 0.25, 0, 0.24).box(smooth(0xeae2cc), 0.14, 0.1, 0.006, -0.3, 0.33, -0.02);
};
/** Stairs down to the trains between low walls of granite; a railing, and a post with the sign of it. l along x, the way in at +x. */
const stairs = (l, roof) => (a) => {
  const w = 0.92, n = 7; a.box(smooth(0x0d0f10), l - 0.1, 0.05, w - 0.08, 0, 0.01); for (let i = 0; i < n; i++) a.box([0x8f8c86, 0x7c7a75, 0x686662, 0x54524f, 0x403f3d, 0x2c2b2a, 0x1c1c1c].map(smooth)[i], 0.1, 0.006, w - 0.09, l / 2 - 0.1 - i * 0.155, 0.06); // (what one sees of a stair from above: its first steps, then the dark)
  for (const s of [-1, 1]) a.box(GRAN, l, 0.3, 0.07, 0, 0, s * (w / 2)).box('steel', l, 0.018, 0.018, 0, 0.36, s * (w / 2)).box('steel', 0.016, 0.07, 0.016, -l / 2 + 0.1, 0.3, s * w / 2).box('steel', 0.016, 0.07, 0.016, l / 2 - 0.1, 0.3, s * w / 2); a.box(GRAN, 0.07, 0.3, w, -l / 2 + 0.03);
  a.cyl(IRON, 0.02, 0.026, 1.0, 6, l / 2 - 0.05, 0, w / 2 + 0.12).box(smooth(0x1c2f52), 0.03, 0.2, 0.24, l / 2 - 0.05, 0.92, w / 2 + 0.12).box(smooth(0xeef0ee), 0.034, 0.035, 0.18, l / 2 - 0.05, 1.03, w / 2 + 0.12).box(smooth(0xeef0ee), 0.034, 0.1, 0.035, l / 2 - 0.05, 0.96, w / 2 + 0.12);
  if (roof) { for (const s of [-1, 1]) for (const x of [-l / 2 + 0.2, l / 2 - 0.35]) a.box('steel', 0.03, x < 0 ? 0.72 : 0.92, 0.03, x, 0.3, s * (w / 2)); a.face('glassW', [-l / 2, 0.99, w / 2 + 0.08], [l / 2, 1.27, w / 2 + 0.08], [l / 2, 1.27, -w / 2 - 0.08], [-l / 2, 0.99, -w / 2 - 0.08]).face('glassD', [-l / 2, 0.975, -w / 2 - 0.08], [l / 2, 1.255, -w / 2 - 0.08], [l / 2, 1.255, w / 2 + 0.08], [-l / 2, 0.975, w / 2 + 0.08]); for (const s of [-1, 1]) a.limb('steel', [-l / 2, 0.985, s * (w / 2 + 0.08)], [l / 2, 1.265, s * (w / 2 + 0.08)], 0.016, 0.016, 4); }
};
const letterBox = (a) => { const b = smooth(0x24467e); for (const x of [-0.06, 0.06]) for (const z of [-0.055, 0.055]) a.box(DARK, 0.018, 0.05, 0.018, x, 0, z); a.box(b, 0.17, 0.24, 0.16, 0, 0.05).vault(b, 0.17, 0.16, 0.085, 0, 0.29, 0, 6).box(smooth(0xe8e8e2), 0.1, 0.05, 0.004, 0, 0.17, 0.081).box(DARK, 0.11, 0.018, 0.02, 0, 0.29, 0.075); };
const rack = (a) => { const s = smooth(0x8f989c); a.box(s, 0.02, 0.2, 0.02, -0.09).box(s, 0.02, 0.2, 0.02, 0.09).box(s, 0.2, 0.02, 0.02, 0, 0.19).box(s, 0.18, 0.012, 0.012, 0, 0.1); };
const bicycle = (a, c, x, z, ry) => a.at(x, 0, z, ry, (b) => { const T = DARK; for (const u of [-0.155, 0.155]) { let p = null; for (let i = 0; i <= 10; i++) { const e = i / 10 * TAU, q = [u + Math.sin(e) * 0.1, 0.105 + Math.cos(e) * 0.1, 0]; if (p) b.limb(T, p, q, 0.009, 0.009, 3); p = q; } } b.limb(c, [-0.155, 0.105, 0], [-0.05, 0.26, 0], 0.008, 0.008, 4).limb(c, [-0.05, 0.25, 0], [0.12, 0.25, 0], 0.01, 0.01, 4).limb(c, [-0.02, 0.1, 0], [0.12, 0.24, 0], 0.012, 0.012, 4).limb(c, [-0.02, 0.1, 0], [-0.06, 0.29, 0], 0.01, 0.01, 4).limb(c, [-0.155, 0.105, 0], [-0.02, 0.1, 0], 0.007, 0.007, 4).limb(c, [0.155, 0.105, 0], [0.115, 0.31, 0], 0.009, 0.009, 4).limb(T, [0.105, 0.32, -0.06], [0.105, 0.32, 0.06], 0.008, 0.008, 4).box(T, 0.08, 0.018, 0.035, -0.065, 0.29); });
/** A row of hired bicycles in their docks, and the panel at its end. */
const dock = (n) => (a) => { a.box(smooth(0x5a6266), n * 0.24 + 0.3, 0.02, 0.2, 0.05, 0, -0.17); for (let i = 0; i < n; i++) { const x = -n * 0.12 + 0.12 + i * 0.24; a.box(smooth(0x9aa3a6), 0.05, 0.2, 0.07, x, 0, -0.2).box(smooth(0x3c4448), 0.052, 0.04, 0.072, x, 0.2, -0.2); if ((i * 5) % 7 < 5) bicycle(a, smooth(0x3a7cc4), x, 0.03, Math.PI / 2 + 0.05); } a.box(IRON, 0.12, 0.52, 0.045, n * 0.12 + 0.18, 0, -0.18).box('glassB', 0.09, 0.2, 0.05, n * 0.12 + 0.18, 0.27, -0.178); };
const phone = (a) => a.box(IRON, 0.05, 0.46, 0.05).box('steel', 0.16, 0.22, 0.11, 0, 0.38, 0.02).box(DARK, 0.1, 0.13, 0.02, 0, 0.42, 0.075).box(smooth(0x2b5a8a), 0.17, 0.045, 0.12, 0, 0.6, 0.02);
const cabinet = (a) => a.box(0x9b988e, 0.4, 0.03, 0.2).box(smooth(0x5d6f5c), 0.36, 0.38, 0.16, 0, 0.03).box(smooth(0x51614f), 0.38, 0.02, 0.18, 0, 0.41).slab(DARK, 0.004, 0.32, 0, 0.06, 0.0815);
/** The green kiosk of Market Street and the wharf, with a dome: a lavatory, or a column of posters. */
const kiosk = (r, h) => (a) => { const g = smooth(0x24503f), k = smooth(0x1b3d31); a.cyl(k, r + 0.03, r + 0.05, 0.08, 14).cyl(g, r, r, h, 14, 0, 0.08, 0, { open: 1 }); for (let i = 0; i < 7; i++) { const e = i / 7 * TAU; a.limb(k, [Math.sin(e) * (r + 0.008), 0.08, Math.cos(e) * (r + 0.008)], [Math.sin(e) * (r + 0.008), h + 0.08, Math.cos(e) * (r + 0.008)], 0.014, 0.014, 4); } a.lathe(k, [[r + 0.01, h + 0.05], [r + 0.07, h + 0.09], [r + 0.05, h + 0.13], [r * 0.86, h + 0.2], [r * 0.5, h + 0.3], [0.03, h + 0.36], [0.035, h + 0.41], [0, h + 0.47]], 14); a.at(0, 0, 0, 0, (b) => b.slab(smooth(0xd8cdb0), r * 0.9, h * 0.62, 0, h * 0.25, r + 0.012)); };
const tricolour = (a) => [0x2f8a4a, 0xf0ede4, 0xc23a30].forEach((c, i) => a.cyl(smooth(c), 0.038, 0.038, 0.075, 7, 0, 0.72 - i * 0.075, 0, { open: 1 }));

/** Is (x, z) where Grant Avenue has lamps of its own? (Out here: it stays with the map, and made in dressQuarters it kept every house of a city that is gone.) */
const lampsOf = (grant) => (x, z) => x > -52 && x < -14 && z > -112 && z < 53 && grant.some((r) => r.points.some((p, i) => { if (!i) return false; const q = r.points[i - 1], ex = p[0] - q[0], ez = p[1] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * ex + (z - q[1]) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - q[0] - ex * t, z - q[1] - ez * t) < r.width / 2 + 0.7; }));
/** All of it. c: sf.js's hand-over { roads, streets, buildings, J, lite, shut, inB }; kit: sfParks.js. */
export function dressQuarters(c, kit) {
  const { roads, streets, buildings, J, lite } = c, { hard, put, PR } = kit, wall = wallFinder(buildings), count = {}, spots = {}, tally = (k, x, z) => { count[k] = (count[k] || 0) + 1; if (x !== undefined && (spots[k] ||= []).length < 40) spots[k].push([x, z]); };
  const clear = (x, z, pad = 0.05) => c.inB([x, z]) && !c.shut(x, z) && !streets.on(x, z, pad) && !wall.at(x, z);
  /** Along the streets of a name, every `step`: fn(x, z, dx, dz, half, how far along, where the two walls are). */
  const along = (name, step, fn, box = null) => {
    let s = 0; for (const r of roads) { if (!name.test(r.name || '')) continue; let left = step * 0.5;
      for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue; const dx = (bx - ax) / l, dz = (bz - az) / l; for (; left < l; left += step) { const x = ax + dx * left, z = az + dz * left; if ((!box || (x > box[0] && z > box[1] && x < box[2] && z < box[3])) && c.inB([x, z]) && !c.shut(x, z)) fn(x, z, dx, dz, r.width / 2, s++); } left -= l; } }
  };
  const mouth = (x, z, dx, dz, H) => streets.on(x - dz * (H + 0.45), z + dx * (H + 0.45), 0) || streets.on(x + dz * (H + 0.45), z - dx * (H + 0.45), 0); // (another street comes in here)
  /** A string over the street from wall to wall, and what hangs on it: draw(a, u, y) at each place. */
  const string = (x, z, dx, dz, H, y, every, draw, sag = 0.14) => {
    const nx = -dz, nz = dx, r = wall.find(x, z, nx, nz, 0.6, H + 2.4), l = wall.find(x, z, -nx, -nz, 0.6, H + 2.4); if (r === null || l === null) return false;
    const L = r + l, mid = (r - l) / 2; hard.piece(x + nx * mid, z + nz * mid, L * 0.42, Math.atan2(-nz, nx), (a) => {
      const Y = (t) => y - sag * 4 * t * (1 - t), n = lite ? 3 : 6; for (let i = 0; i < n; i++) a.limb(DARK, [(i / n - 0.5) * L, Y(i / n), 0], [((i + 1) / n - 0.5) * L, Y((i + 1) / n), 0], 0.005, 0.005, 3);
      const k = Math.max(2, Math.floor((L - 0.5) / every)); for (let i = 0; i <= k; i++) { const u = (i / k - 0.5) * (L - 0.6); draw(a, u, Y(u / L + 0.5), i); }
    }); return true;
  };

  // ---- Chinatown ----
  along(/^Grant Avenue$/, lite ? 6 : 2.3, (x, z, dx, dz, H, i) => { if (!mouth(x, z, dx, dz, H) && string(x, z, dx, dz, H, 1.98 + (i % 3) * 0.1, lite ? 0.9 : 0.52, (a, u, y) => lantern(a, u, y - 0.15, 0.105))) tally('lantern strings'); }, [-60, -110, 0, 50]);
  const LAMP = once('dragon', dragonLamp); c.J.ownLamps = lampsOf(roads.filter((r) => r.name === 'Grant Avenue'));
  along(/^Grant Avenue$/, lite ? 12 : 3.1, (x, z, dx, dz, H, i) => { const s = i % 2 ? 1 : -1, X = x - dz * s * (H + 0.24), Z = z + dx * s * (H + 0.24); if (clear(X, Z) && put(LAMP, X, Z, Math.atan2(dx, dz))) tally('dragon lamps'); }, [-60, -112, 0, 53]);
  if (!lite) along(/^Stockton Street$/, 1.12, (x, z, dx, dz, H, i) => {
    for (const s of [-1, 1]) { if (hash(x * s, z) > 0.74 || (Math.abs(x + 63.8) < 3.4 && Math.abs(z + 36.5) < 4.9 && s * dz > 0)) continue; const nx = -dz * s, nz = dx * s, w = wall.find(x, z, nx, nz, H + 0.3, H + 1.5); if (w === null || w < H + 0.52) continue; const o = w - 0.2, X = x + nx * o, Z = z + nz * o; if (streets.on(X, Z, 0.17) || streets.on(X - dx * 0.5, Z - dz * 0.5, 0) || streets.on(X + dx * 0.5, Z + dz * 0.5, 0)) continue; hard.piece(X, Z, 0.45, Math.atan2(-nx, -nz), (a) => stall(a, x * 1.7 + z + s)); tally('market stalls'); }
  }, [-80, -108, -50, -8]);
  const FLAGS = [0xc4201a, 0xd2a240, 0x2f7a4a, 0x2a5a9a, 0xe8e2d0].map(smooth);
  along(/^Waverly Place$/, lite ? 6 : 2.6, (x, z, dx, dz, H, i) => { if (mouth(x, z, dx, dz, H)) return; if (i % 2 ? string(x, z, dx, dz, H, 2.0, lite ? 0.9 : 0.55, (a, u, y) => lantern(a, u, y - 0.14, 0.1, i % 4 === 1 ? smooth(0xd8a83c) : RED)) : string(x, z, dx, dz, H, 2.15, 0.24, (a, u, y, k) => { const f = FLAGS[k % 5]; a.face(f, [u - 0.09, y, 0], [u, y - 0.19, 0], [u + 0.09, y, 0]).face(f, [u + 0.09, y, 0], [u, y - 0.19, 0], [u - 0.09, y, 0]); }, 0.2)) tally('lane strings'); });
  along(/^(Ross Alley|Spofford Street|Jack Kerouac Alley)$/, lite ? 5 : 2.2, (x, z, dx, dz, H) => { if (!mouth(x, z, dx, dz, H) && string(x, z, dx, dz, H, 1.8, 0.6, (a, u, y, i) => lantern(a, u, y - 0.13, 0.085, FLAGS[(i * 3) % 5]))) tally('lane strings'); });

  // ---- tables on the pavements ----
  const tables = (name, step, share, box, parasol = 0.5) => along(name, step, (x, z, dx, dz, H) => { for (const s of [-1, 1]) { if (hash(z, x * s) > share) continue; const nx = -dz * s, nz = dx * s, w = wall.find(x, z, nx, nz, H + 0.3, H + 3); if (w === null || w < H + 0.72) continue; const o = Math.min(w - 0.36, H + 0.62), X = x + nx * o, Z = z + nz * o; if (clear(X, Z, 0.22) && put(hash(X, Z) < parasol && PR.shade ? PR.shade : PR.cafe, X, Z, hash(Z, X) * TAU, 1, lite ? Infinity : 420)) tally('cafe tables', X, Z); } }, box);
  tables(/^Columbus Avenue$/, lite ? 4 : 1.25, 0.62, [-190, -250, -28, -96], 0.35); tables(/^(Green Street|Vallejo Street)$/, lite ? 5 : 1.5, 0.4, [-90, -160, -30, -100], 0.3); tables(/^Belden Place$/, 0.95, 0.95, null, 0.8); tables(/^Maiden Lane$/, 1.5, 0.75, [-37, 100, 14, 112], 0.7);
  tables(/^(Polk Street|Union Street)$/, lite ? 8 : 3, 0.35, null, 0.3); tables(/^(Hayes Street|Valencia Street|Jefferson Street|Beach Street)$/, lite ? 8 : 2.6, 0.4, null, 0.5);
  { // (Columbus Avenue's lamp posts wear the Italian colours: where sf.js puts its lamps)
    const BAND = once('bands', tricolour); if (!lite) for (const e of c.net.edges) { if (e.name !== 'Columbus Avenue') continue; const w = e.laneOff * 4, A = c.net.nodes[e.a]; for (const s of [-1, 1]) for (let t = Math.min(6, e.len / 2) + (s > 0 ? 4 : 0); t < e.len - 3; t += 8) { const x = A.x + e.dx * t - e.dz * s * (w / 2 + 0.25), z = A.z + e.dz * t + e.dx * s * (w / 2 + 0.25); if (!streets.on(x, z) && put(BAND, x, z, 0, 1, 300)) tally('tricolour bands', x, z); } }
  }

  // ---- what the map has at the kerb ----
  const E = J.fur || {}, seg = new Map(), SC = 24; roads.forEach((r) => { for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], w = r.width / 2 + 3; for (let q = Math.floor((Math.min(ax, bx) - w) / SC); q <= Math.floor((Math.max(ax, bx) + w) / SC); q++) for (let k = Math.floor((Math.min(az, bz) - w) / SC); k <= Math.floor((Math.max(az, bz) + w) / SC); k++) { const h = q * 8192 + k, l = seg.get(h); if (l) l.push(r, i); else seg.set(h, [r, i]); } } });
  /** Beside the street nearest to (x, z), `back` from the kerb: [x, z, the way to face the street], or null where there is no room. */
  const kerb = (x, z, back, pad) => {
    const l = seg.get(Math.floor(x / SC) * 8192 + Math.floor(z / SC)); if (!l) return null; let b = null, bd = 6;
    for (let j = 0; j < l.length; j += 2) { const r = l[j], [ax, az] = r.points[l[j + 1]], [bx, bz] = r.points[l[j + 1] + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz), over = Math.abs(d - r.width / 2 - back); if (over < bd) { const L = Math.sqrt(L2); bd = over; b = { px, pz, H: r.width / 2, ux: ex / L, uz: ez / L, side: Math.sign((x - px) * -ez + (z - pz) * ex) || 1 }; } }
    if (!b) return null; for (const s of [b.side, -b.side]) for (const go of [0, 0.8, -0.8, 1.7, -1.7, 2.8, -2.8]) { const nx = -b.uz * s, nz = b.ux * s, X = b.px + b.ux * go + nx * (b.H + back), Z = b.pz + b.uz * go + nz * (b.H + back); // (or a few steps along the kerb)
      if (clear(X, Z, pad) && !wall.at(X + b.ux * pad, Z + b.uz * pad) && !wall.at(X - b.ux * pad, Z - b.uz * pad)) return [X, Z, Math.atan2(-nx, -nz)]; } return null;
  };
  const used = new Map(), room = (x, z, r) => { const k = (i, j) => i * 8192 + j, i = Math.floor(x / 4), j = Math.floor(z / 4); for (let q = -1; q < 2; q++) for (let w = -1; w < 2; w++) for (const p of used.get(k(i + q, j + w)) || []) if (Math.hypot(p[0] - x, p[1] - z) < r + p[2]) return false; const l = used.get(k(i, j)); if (l) l.push([x, z, r]); else used.set(k(i, j), [[x, z, r]]); return true; };
  const at = (list, name, back, r, geo, most = Infinity) => { // (r: half its length; what it needs of depth is no more than it stands back)
    let n = 0; for (const [x, z] of list || []) { if (n >= most) break; const q = kerb(x, z, back, Math.min(r, back - 0.04)); if (q && room(q[0], q[1], r) && put(geo, q[0], q[1], q[2], 1, lite ? Infinity : 420)) { n++; tally(name, q[0], q[1]); } } };
  { const S1 = once('stairs', stairs(2.5, false)), S2 = once('stairs roofed', stairs(2.5, true)); // (they lie along the street)
    (E.subway || []).forEach(([x0, z0], i) => { for (const go of [0, 2.2, -2.2, 4.4, -4.4, 6.6, -6.6]) { const p = kerb(x0, z0, 0.62, 0.42); if (!p) return; const q = go ? kerb(p[0] + Math.cos(p[2]) * go, p[1] - Math.sin(p[2]) * go, 0.62, 0.42) : p; if (!q) continue; /* (a few steps along, where a corner or a wall is in the way) */ const s = Math.sin(q[2]), k = Math.cos(q[2]); if (!clear(q[0] + k * 1.2, q[1] - s * 1.2, 0.3) || !clear(q[0] - k * 1.2, q[1] + s * 1.2, 0.3) || !room(q[0], q[1], 1.3)) continue; if (put(i % 3 === 1 ? S2 : S1, q[0], q[1], q[2] + (i % 2 ? Math.PI : 0), 1, lite ? Infinity : 420)) tally('subway stairs', q[0], q[1]); return; } }); }
  if (!lite) {
    // parklets: a deck in the parking lane, planters round it, two tables. No car is parked in it
    const decks = [], PARK = once('parklet', parklet); for (const [x0, z0] of E.parklet || []) for (const go of [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6]) { const p = kerb(x0, z0, 0.3, 0.15), q = p && go ? kerb(p[0] + Math.cos(p[2]) * go, p[1] - Math.sin(p[2]) * go, 0.3, 0.15) : p; /* (away from the corner, where the signals stand) */ if (!q || [-2.1, 2.1].some((u) => streets.on(q[0] + Math.cos(q[2]) * u, q[1] - Math.sin(q[2]) * u, 0))) continue; const X = q[0] + Math.sin(q[2]) * 0.63, Z = q[1] + Math.cos(q[2]) * 0.63; if (decks.some((p) => Math.hypot(p[0] - X, p[1] - Z) < 2.2) || c.shut(X, Z) || !put(PARK, X, Z, q[2], 1, 420)) continue; decks.push([X, Z]); tally('parklets', X, Z); const s = Math.sin(q[2]), k = Math.cos(q[2]); for (const u of [-0.45, 0.45]) put(PR.cafe, X + k * u, Z - s * u, u * 9, 0.9, 420); for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) kit.green.bush(X + k * u + s * 0.225, Z - s * u + k * 0.225, 0.13, 0.16, [1.6, 1.6, 1.15], { y: 0.28, n: 5 }); break; }
    c.J.decked = (x, z) => decks.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.15); // (no post of a traffic light through one: sf.js)
    if (decks.length) { const was = c.J.noPark; c.J.noPark = (x, z) => !!was?.(x, z) || decks.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.7); }
    // a meter to each parking place of the shopping streets
    let meters = 0; along(/^(Columbus Avenue|Polk Street|Union Street|Chestnut Street|Hayes Street|Valencia Street|Geary Street|Post Street|Sutter Street|Larkin Street|Kearny Street|Battery Street|Sansome Street|Green Street|Vallejo Street|Clement Street|Fillmore Street|Folsom Street|Bryant Street|2nd Street|3rd Street)$/, 1.9, (x, z, dx, dz, H, n) => { if (meters >= (c.thin ? 400 : 1000)) return; for (const s of [-1, 1]) { if (hash(n, s * 3.3) < 0.5) continue; const X = x - dz * s * (H + 0.17), Z = z + dx * s * (H + 0.17); if (!clear(X, Z, 0.08) || c.J.noPark?.(x - dz * s * (H - 0.4), z + dx * s * (H - 0.4)) || !room(X, Z, 0.1)) continue; if (put('sf_parking_meter', X, Z, Math.atan2(dz * s, -dx * s), 0.47)) { meters++; tally('parking meters', X, Z); } } });
    at(E.wc, 'kiosks', 0.5, 0.3, once('wc', kiosk(0.27, 0.72))); at(E.ad, 'kiosks', 0.4, 0.22, once('ad', kiosk(0.17, 0.86))); at(E.dock, 'bicycle docks', 0.42, 0.7, once('dock', dock(7)));
    at(E.post, 'letter boxes', 0.24, 0.12, once('post', letterBox)); at(E.phone, 'telephones', 0.26, 0.1, once('phone', phone)); at(E.cabinet, 'cabinets', 0.28, 0.22, once('cabinet', cabinet));
    at((E.rack || []).filter((_, i) => i % 3), 'bicycle racks', 0.2, 0.12, once('rack', rack)); at((E.rack || []).filter((_, i) => i % 3 === 0), 'bicycle racks', 0.24, 0.2, once('rack with one', (a) => { rack(a); bicycle(a, smooth(0x8a3a34), 0.03, 0.055, 0.12); }));
  }
  known(c, kit, { clear, wall, tally, string, along, once });
  const t0 = performance.now(); yards(c, kit, { clear, wall, tally }); count.ms = Math.round(performance.now() - t0);
  count.at = spots; count.vents = c.steam; return count;
}

/** What stands or hangs in one place only. */
function known(c, kit, { clear, wall, tally, string, along, once }) {
  const { streets } = c;
  // the pavement goes up to the walls, and over the tips of the blocks where streets meet at a slant (tools/build_sf_streets.py forecourts)
  { const g = []; for (const f of c.J.court || []) { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); if (p.every(([x, z]) => c.free(x, z))) g.push(LK.polygonGeom(p, 0.03, 1 / 1.5)); } if (g.length) c.addBatch(mergeGeometries(g, false), kit.S.walk); }
  // Market Street's pavements are brick from the bay to the hill
  // (and those of Jackson Square's old streets)
  const old = (r) => /^(Jackson Street|Gold Street|Balance Street|Hotaling Place|Osgood Place)$/.test(r.name || '') && r.points.every(([x, z]) => x > 5 && x < 52 && z > -92 && z < -55);
  { const g = LK.chainRoads(c.roads.filter((r) => /^Market St/.test(r.name || '') || old(r))).flatMap(({ pts, hw }) => [LK.ribbon(pts, hw + 0.14, hw + c.sw, 0.0475, 1 / 1.5), LK.ribbon(pts, -hw - c.sw, -hw - 0.14, 0.0475, 1 / 1.5)]); if (g.length) c.addBatch(mergeGeometries(g, false), kit.P.brick); }
  const { lite } = c, { hard, put } = kit, IRON = smooth(0x23282a), WHITE = smooth(0xf2efe6), STEEL = smooth(0xb9bfc2), GAY = [0xd8402c, 0xe8b02c, 0x2f8f8a, 0x3a63b0, 0xd8567c, 0x7a4aa0, 0x5a9a3a, 0xe87a2a].map(smooth);
  // Umbrella Alley, off Beach Street: open umbrellas on wires from wall to wall
  for (let i = 0; i < (lite ? 5 : 11); i++) { const t = i * (lite ? 2.4 : 1.1), z = -299.4 + t, x = -293.6 + t * 0.155; if (string(x, z, 0.153, 0.988, 0.2, 1.24 + (i % 2) * 0.16, 0.52, (a, u, y, k) => {
    const q = GAY[(i * 3 + k * 5) % 8], q2 = (i + k) % 3 ? q : WHITE, r = 0.2; for (let n = 0; n < 8; n++) { const e = n * TAU / 8, e1 = e + TAU / 8, C = n % 2 ? q2 : q, p = [u + Math.cos(e) * r, y - 0.12, Math.sin(e) * r], p1 = [u + Math.cos(e1) * r, y - 0.12, Math.sin(e1) * r], top = [u, y - 0.02, 0]; a.face(C, p1, p, top).face(C, p, p1, top); }
    a.cyl(DARK, 0.005, 0.005, 0.24, 4, u, y - 0.25); }, 0.05)) tally('umbrellas', x, z); }
  // Language of the Birds, Broadway and Columbus: open books in flight over the corner, lit from within
  if (!lite) hard.piece(-49.9, -111.7, 1.3, 0.5, (a) => {
    for (const [x, z] of [[-1.5, -0.35], [1.5, 0.1], [0.1, 0.7]]) a.cyl(IRON, 0.02, 0.03, 2.1, 8, x, 0.04, z); for (const [p, q] of [[[-1.5, 2.1, -0.35], [1.5, 2.1, 0.1]], [[1.5, 2.1, 0.1], [0.1, 2.1, 0.7]], [[0.1, 2.1, 0.7], [-1.5, 2.1, -0.35]]]) a.limb(DARK, p, q, 0.005, 0.005, 3);
    for (let i = 0; i < 23; i++) { const t = i / 23, e = t * TAU * 2.1, x = -1.15 + t * 2.3, y = 1.62 + Math.sin(e) * 0.2 + hash(i, 3) * 0.16, z = -0.15 + Math.cos(e) * 0.24 + t * 0.15; a.limb(DARK, [x, y + 0.02, z], [x, 2.09, z * 0.6], 0.0022, 0.0022, 3);
      a.at(x, y, z, hash(i, 1) * 1.6 - 0.8, (b) => { const w = 0.1, d = 0.065, h = 0.055; for (const s of [-1, 1]) for (const l of [0, 0.35]) { const p = [0, l * 0.02, -d], q = [0, l * 0.02, d], u = [s * w, h * (1 - l), d * 0.94], v = [s * w, h * (1 - l), -d * 0.94]; b.face('lit', p, q, u, v).face('lit', v, u, q, p); } }); }
  }) !== false && tally('flying books', -49.9, -111.7);
  { const g = c.geom([-58.3, 0.0465, -109.6, -58.8, 0.0465, -118.8, -45.4, 0.0465, -110.4], [0, 0, 0, 4.6, 6.4, 0], [0, 2, 1]); c.addBatch(g, kit.S.plaza); } // (its corner, paved)
  // Maiden Lane's gates, folded back against the kerbs by day
  for (const [x, z, s] of [[9.6, 102.33, -1], [-31, 108.93, 1]]) for (const e of [-1, 1]) { const dx = -0.987 * -s, dz = 0.158 * -s, X = x + 0.158 * e * 2.4, Z = z + 0.987 * e * 2.4; hard.piece(X, Z, 0.7, Math.atan2(-dz, dx), (a) => {
    a.box(IRON, 0.09, 1.0, 0.09, -0.7, 0.04).ball(GOLD, 0.055, -0.7, 1.09, 0); for (const y of [0.1, 0.42, 0.78]) a.box(IRON, 1.34, 0.022, 0.022, 0, y); for (let i = 0; i <= 11; i++) { const u = i / 11; a.box(IRON, 0.012, 0.74 + Math.sin(u * Math.PI / 2) * 0.2, 0.012, 0.66 - u * 1.3, 0.07); a.ball(GOLD, 0.014, 0.66 - u * 1.3, 0.83 + Math.sin(u * Math.PI / 2) * 0.2, 0, 1, 1, 1, 6); }
    for (let i = 0; i < 5; i++) a.at(-0.52 + i * 0.26, 0.6, 0.012, 0, (b) => { for (let n = 0; n < 8; n++) { const p = n * TAU / 8, q = p + TAU / 8; b.limb(GOLD, [Math.cos(p) * 0.09, Math.sin(p) * 0.09, 0], [Math.cos(q) * 0.09, Math.sin(q) * 0.09, 0], 0.006, 0.006, 3); } }); }); tally('Maiden Lane gates', X, Z); }
  // the crab stands by the wharf's wheel: boiling pots, a counter with ice and crabs, a striped roof
  const RED2 = smooth(0xc8371f), BLUE = smooth(0x2a5a8a), stand = once('crab stand', (a) => {
    a.box(WHITE, 1.1, 0.3, 0.36, 0, 0.04).box(BLUE, 1.12, 0.05, 0.37, 0, 0.16).box(STEEL, 1.16, 0.02, 0.42, 0, 0.34).box(smooth(0xdfe9ee), 0.6, 0.03, 0.28, -0.22, 0.36); for (let i = 0; i < 12; i++) { const x = -0.47 + (i % 6) * 0.1, z = -0.06 + (i > 5 ? 0.12 : 0); a.ball(RED2, 0.036, x, 0.405, z, 1.2, 0.7, 1, 6); for (const s of [-1, 1]) a.limb(RED2, [x + s * 0.02, 0.4, z], [x + s * 0.055, 0.42, z + 0.035], 0.009, 0.006, 4); }
    for (const x of [0.22, 0.42]) a.cyl(STEEL, 0.085, 0.085, 0.16, 12, x, 0.36).cyl(smooth(0x8e9698), 0.09, 0.09, 0.015, 12, x, 0.52); for (const x of [-0.55, 0.55]) for (const z of [-0.16, 0.2]) a.box(STEEL, 0.022, 0.6, 0.022, x, 0.35, z);
    for (let i = 0; i < 8; i++) { const C = i % 2 ? WHITE : RED2, x0 = -0.6 + i * 0.15, x1 = x0 + 0.15; a.face(C, [x0, 0.9, 0.36], [x1, 0.9, 0.36], [x1, 1.06, -0.2], [x0, 1.06, -0.2]).face(C, [x1, 0.89, 0.36], [x0, 0.89, 0.36], [x0, 1.05, -0.2], [x1, 1.05, -0.2]).face(C, [x0, 0.82, 0.36], [x1, 0.82, 0.36], [x1, 0.9, 0.36], [x0, 0.9, 0.36]).face(C, [x1, 0.82, 0.355], [x0, 0.82, 0.355], [x0, 0.9, 0.355], [x1, 0.9, 0.355]); } });
  // the covers of the old steam mains downtown
  c.steam = []; if (!lite) along(/^(Kearny|Montgomery|Sansome|Battery|Powell|Geary|Post|Sutter|Bush|Pine|Mission|Ellis|Eddy|Turk) Street$/, 19, (x, z, dx, dz, H, n) => { const X = x - dz * H * 0.32, Z = z + dx * H * 0.32; if (c.steam.length < 18 && hash(n, 7.7) < 0.42 && streets.on(X, Z, -0.4) && !c.steam.some((p) => Math.hypot(p[0] - X, p[2] - Z) < 26)) { c.steam.push([X, 0.07, Z, 1.25]); tally('steam covers', X, Z); } }, [-165, -60, 130, 215]);
  for (let i = 0; i < 5; i++) { const X = -196.6 + (i % 2) * 0.03, Z = -346.6 + i * 1.32; if (clear(X, Z, 0.26) && put(stand, X, Z, -Math.PI / 2, 1, lite ? Infinity : 500)) { tally('crab stands', X, Z); c.steam.push([X, 0.58, Z + 0.32]); } }
}

/** The ground inside the blocks: gardens behind the houses, a fence between each and the next, shrubs, a shed, washing on a line; south of
 *  Market the yards of the workshops: containers, timber, pipes, skips behind a wire fence. Cells of a garden's size, turned as the streets are. */
// round a public building is no back garden: [x, z, how far]. Lawn and a clipped hedge there, no fence, no washing; `bare`: nothing at all (the plaza before Grace Cathedral, its labyrinth)
const PUBLIC = [[-290, 309.5, 27], [-284, 340, 20], [-260, 304.7, 26], [-202.3, 282.3, 20], [-198.5, 308, 20], [-226, 331.7, 20], [-239.4, 245.4, 17], [-185, 311, 14], [-121.7, 17.2, 11], [-98, 12.4, 16], [-101, 34, 11], [-101.7, -190.6, 9], [-23.5, -208, 13], [-252, -202, 13], [-158, 25, 25, 'bare']];
const publicAt = (x, z) => PUBLIC.find((p) => Math.hypot(p[0] - x, p[1] - z) < p[2]);
function yards(c, kit, { clear, wall, tally }) {
  const { J, streets } = c, lite = c.lite || c.thin, { hard, bush, flat, tree } = kit, G = 2.3, // (thin: desktop LOW has the ground and the hedges, not what lies about on it)
    lawn = [], stone = [], taken = new Set(), parks = (c.grounds || []).map((R) => ({ R, b: R.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]) }));
  const inPark = (x, z) => parks.some(({ R, b }) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && c.pointInPoly(x, z, R));
  const FENCE = [0x8a6f55, 0x9a8468, 0x77604a, 0xb9b2a2].map(smooth), RUST = [0x8a3f2c, 0x2f5f7a, 0x6a7a3c, 0xb06a2a, 0x7a7f82].map(smooth), SHIRT = [0xe8e4da, 0xc4504a, 0x4a7ab0, 0xe0c05a, 0x6a9a6a].map(smooth), WOOD = smooth(0xb08a5a), PIPE = smooth(0x8f979a), PAD = smooth(0x8d8a83);
  for (const [x0, z0, x1, z1] of J.yard || []) {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, south = mz > 139 - mx, t = south ? Math.PI / 4 : 0.1545, ux = Math.cos(t), uz = south ? Math.sin(t) : -Math.sin(t), vx = -uz, vz = ux, R = Math.hypot(x1 - x0, z1 - z0) / 2, works = south, ry = Math.atan2(-uz, ux); const wharf = mz + 0.155 * mx < -298, homes = !wharf && (mx < -48 || (mx < 10 && mz < -115)); if (wharf || (south ? mx > 258 : !homes && mz < -40 && mx > 100)) continue; // (gardens behind houses only; the wharf, the piers' forecourts and South Beach are left alone)
    // (the cells lie on one grid for the whole city, so that two boxes that touch do not fill a place twice)
    const iu = (x, z) => x * ux + z * uz, iv = (x, z) => x * vx + z * vz, U = iu(mx, mz), V = iv(mx, mz), free = new Map();
    for (let i = Math.floor((U - R) / G); i <= (U + R) / G; i++) for (let k = Math.floor((V - R) / G); k <= (V + R) / G; k++) {
      const u = (i + 0.5) * G, v = (k + 0.5) * G, x = ux * u + vx * v, z = uz * u + vz * v; if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1 || taken.has(`${south}${i}:${k}`)) continue;
      if (!c.free(x, z) || inPark(x, z) || publicAt(x, z)?.[3]) continue; const ok = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) ok.push(clear(x + (ux * a + vx * b) * G * 0.5, z + (uz * a + vz * b) * G * 0.5, 1.05));
      if (ok.every(Boolean)) { taken.add(`${south}${i}:${k}`); free.set(i + ':' + k, [x, z, i, k]); continue; }
      // (a corner between two walls: ground, and no more)
      const kind = !homes || hash(i, k) < 0.35 ? stone : lawn; for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { if (!(ok[a * 3 + b] && ok[a * 3 + b + 1] && ok[a * 3 + b + 3] && ok[a * 3 + b + 4])) continue; taken.add(`${south}${i}:${k}`); const q = (da, db) => { const u = (a - 1 + da) * G / 2, v2 = (b - 1 + db) * G / 2; return [x + ux * u + vx * v2, z + uz * u + vz * v2]; }; kind.push(q(0, 0), q(0, 1), q(1, 1), q(1, 0)); if (!lite && kind === lawn && hash(i + a, k + b * 3) < 0.45) { const [X, Z] = q(0.5, 0.5); bush(X, Z, 0.2, 0.24, [1.6, 1.6, 1.15], { n: 5 }); } }
    }
    for (const [x, z, i, k] of free.values()) {
      const at = (u, v) => [x + ux * u + vx * v, z + uz * u + vz * v], h = hash(i * 1.37 + 0.2, k * 2.11), h2 = hash(k * 3.3, i * 0.71), H = G / 2, quad = (list, u0, v0, u1, v1) => { const a = at(u0, v0), b = at(u0, v1), d = at(u1, v1), e = at(u1, v0); list.push(a, b, d, e); };
      if (works) {
        tally('work yards', x, z); quad(stone, -H, -H, H, H); if (lite) continue; const col = RUST[Math.floor(h2 * 5)], [px, pz] = at((h2 - 0.5) * 0.5, (h - 0.5) * 0.4), turn = ry + (h2 < 0.3 ? Math.PI / 2 : 0);
        if (h < 0.24) hard.piece(px, pz, 0.7, turn, (a) => { const box = (y, cc, sx) => { a.box(cc, 1.6, 0.52, 0.56, sx, y); for (let q = 0; q < 9; q++) for (const s of [-1, 1]) a.box(cc, 0.05, 0.44, 0.02, sx - 0.68 + q * 0.17, y + 0.04, s * 0.285); a.box(DARK, 0.012, 0.44, 0.012, sx + 0.805, y + 0.04); }; box(0.05, col, 0); if (h2 > 0.55) box(0.58, RUST[Math.floor(h2 * 23) % 5], 0.08); });
        else if (h < 0.42) hard.piece(px, pz, 0.6, turn, (a) => { for (let q = 0; q < 3; q++) for (let w = 0; w < 5; w++) a.box(WOOD, 1.3, 0.045, 0.13, (hash(q, w) - 0.5) * 0.08, 0.09 + q * 0.055, -0.32 + w * 0.16); for (const s of [-0.4, 0.4]) a.box(smooth(0x6a5038), 0.07, 0.05, 0.85, s, 0.04); });
        else if (h < 0.56) hard.piece(px, pz, 0.6, turn, (a) => { for (const [q, n] of [[0, 4], [1, 3], [2, 2]]) for (let w = 0; w < n; w++) a.at(0, 0.115 + q * 0.115, (w - (n - 1) / 2) * 0.135, 0, (b) => b.limb(PIPE, [-0.65, 0, 0], [0.65, 0, 0], 0.065, 0.065, 8)); });
        else if (h < 0.7) hard.piece(px, pz, 0.5, turn, (a) => { const g = smooth(0x3f6a4a); a.box(g, 1.0, 0.36, 0.5, 0, 0.06).box(DARK, 0.96, 0.02, 0.46, 0, 0.42).box(g, 1.06, 0.03, 0.03, 0, 0.36, 0.265).box(g, 1.06, 0.03, 0.03, 0, 0.36, -0.265); for (const s of [-0.35, 0, 0.35]) a.box(g, 0.05, 0.34, 0.03, s, 0.06, 0.26); });
        else if (h < 0.82) hard.piece(px, pz, 0.5, turn, (a) => { for (let q = 0; q < 3; q++) for (let w = 0; w < 4 - q; w++) a.box(WOOD, 0.34, 0.035, 0.34, -0.4 + q * 0.4, 0.045 + w * 0.05).box(smooth(0x7a5f45), 0.34, 0.015, 0.05, -0.4 + q * 0.4, 0.08 + w * 0.05, 0.14); });
        for (const [a, b, turn2] of [[1, 0, ry + Math.PI / 2], [-1, 0, ry + Math.PI / 2], [0, 1, ry], [0, -1, ry]]) { if (free.has(`${i + a}:${k + b}`)) continue; const [X, Z] = at(a * H, b * H); let open = false; for (const d of [0.5, 1.1, 1.7]) { const q = at(a * (H + d), b * (H + d)); if (wall.at(q[0], q[1])) open = true; } if (open) continue; hard.piece(X, Z, H, turn2, (s) => { for (const e of [-0.5, 0, 0.5]) s.box(PIPE, 0.025, 0.46, 0.025, e * G); s.box(PIPE, G, 0.016, 0.016, 0, 0.45).box(PIPE, G, 0.012, 0.012, 0, 0.1); for (let q = 0; q < 12; q++) for (const w of [0, 1]) s.limb(PIPE, [-H + q * G / 12, w ? 0.45 : 0.1, 0], [-H + (q + 1) * G / 12, w ? 0.1 : 0.45, 0], 0.0035, 0.0035, 3); }); }
        continue;
      }
      if (homes && publicAt(x, z)) { tally('grounds', x, z); quad(lawn, -H, -H, H, H); if (lite) continue; if (h2 < 0.3) for (let q = 0; q < 5; q++) bush(...at((q - 2) * 0.44, H - 0.3), 0.24, 0.3, [1.35, 1.45, 1], { n: 6 }); else if (h2 > 0.86 && tree) tree(...at(0, 0), 0.5 + h * 0.15, 'street'); continue; }
      if (!homes) { quad(stone, -H, -H, H, H); if (!lite && h < 0.3) { const [X, Z] = at(0, 0); hard.piece(X, Z, 0.4, ry, (a) => a.box(0x9b988e, 1.1, 0.2, 0.42, 0, 0.04).box(smooth(0x3f3a30), 1.02, 0.012, 0.34, 0, 0.235)); for (const u of [-0.3, 0.05, 0.36]) bush(...at(u, 0), 0.16, 0.42, [1.6, 1.6, 1.15], { n: 5 }); } continue; } // (behind the offices: a court with a planter)
      tally('gardens', x, z); if (h < 0.76) quad(lawn, -H + 0.05, -H + 0.05, H - 0.05, H - (h2 < 0.5 ? 0.75 : 0.05)); else quad(stone, -H + 0.05, -H + 0.05, H - 0.05, H - 0.05); if (lite) continue;
      const F = FENCE[Math.floor(hash(i, 5.1) * 4)]; for (const [a, b, turn2] of [[1, 0, ry + Math.PI / 2], [0, 1, ry]]) { const [X, Z] = at(a * H, b * H); if (wall.at(X, Z)) continue; hard.piece(X, Z, H * 0.9, turn2, (s) => { s.box(F, G, 0.31, 0.022, 0, 0.05); for (const e of [-0.5, 0, 0.499]) s.box(F, 0.035, 0.38, 0.04, e * G, 0.03); s.box(F, G, 0.025, 0.045, 0, 0.36); }); }
      for (let q = 0; q < 2; q++) { const [X, Z] = at((hash(h, q) - 0.5) * 1.5, -H + 0.3 + hash(q, h2) * 0.25); bush(X, Z, 0.17 + hash(q + 3, h) * 0.12, 0.2 + hash(q, h) * 0.16, [[1.6, 1.6, 1.15], [2, 1.6, 1], [1.15, 1.2, 1]][q + (h2 > 0.6 ? 1 : 0)], { n: 5 }); }
      if (h2 < 0.13) { const [X, Z] = at(0.45, 0.4); hard.piece(X, Z, 0.4, ry, (a) => a.box(smooth(0x8f7a60), 0.62, 0.42, 0.5, 0, 0.04).gable(smooth(0x4d5357), 0.7, 0.17, 0.58, 0, 0.46, 0).slab(smooth(0x5f4c3a), 0.2, 0.33, 0, 0.05, 0.256)); }
      else if (h2 < 0.24) { const [X, Z] = at(0, 0.35); hard.piece(X, Z, 0.7, ry, (a) => { for (const s of [-0.75, 0.75]) a.box(smooth(0x8a8f90), 0.03, 0.56, 0.03, s, 0.04).box(smooth(0x8a8f90), 0.03, 0.025, 0.36, s, 0.58); for (const z2 of [-0.13, 0.13]) { a.box(DARK, 1.5, 0.006, 0.006, 0, 0.59, z2); for (let q = 0; q < 4; q++) { const w = 0.15 + hash(q, h) * 0.08, X2 = -0.52 + q * 0.33, y = 0.59; a.pane(SHIRT[Math.floor(hash(q + z2, h2) * 5)], w, 0.2, X2, y - 0.2, z2).at(0, 0, 0, Math.PI, (b) => b.pane(SHIRT[Math.floor(hash(q + z2, h2) * 5)], w, 0.2, -X2, y - 0.2, -z2)); } } }); }
      else if (h2 < 0.42) { const [X, Z] = at(0.2, 0.2); kit.put(kit.PR.cafe, X, Z, h * 6, 1, 420); }
      else if (h2 > 0.8 && tree) { const [X, Z] = at(0.3, -0.1); tree(X, Z, 0.5 + h * 0.18, 'street'); }
    }
  }
  const sheet = (list) => { const pos = [], uv = [], idx = []; list.forEach(([x, z], i) => { pos.push(x, 0.047, z); uv.push(x / 3, z / 3); if (i % 4 === 3) { const v = i - 3; idx.push(v, v + 1, v + 2, v, v + 2, v + 3); } }); return c.geom(pos, uv, idx); };
  if (lawn.length) c.addBatch(sheet(lawn), kit.S.lawn); if (stone.length && !c.lite) c.addBatch(sheet(stone), kit.P.gravel);
}
