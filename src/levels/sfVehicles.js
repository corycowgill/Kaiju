// San Francisco's own vehicles, drawn with the fleet's kit (fleet.js: real metres, front +Z, wheels on y 0, one atlas for all): the
// cable cars of Powell and of California Street with their riders on the outside benches, the F line's old streetcars in the paint
// of half a dozen cities, the light rail, the long trolley coach, the electric train to San Jose, the cars that drive themselves,
// mopeds and bicycles. No company's badge on any of them: what is written on them is where they go.
import * as THREE from 'three';
import { Kit, FLEET, fleetDef, fleetPictures } from '../fleet.js';

const BLACK = 0x1a1b1d, DARK = 0x0d1013, CHROME = 0xd9dbda, STEEL = 0x8d9396, GLASS = 0x33434e, WOOD = 0x7a4b28, IRON = 0x2b2a2a;
const lerp = (a, b, k) => a + (b - a) * k;

fleetPictures((pic) => {
  const led = (name, x, y, w, h, text, size) => pic(name, x, y, w, h, 'lamp', (c) => { c.fillStyle = '#0c0d0e'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8a23a'; c.font = `bold ${size}px Arial`; c.textAlign = 'center'; c.fillText(text, w / 2, h / 2 + size * 0.36, w - 8); });
  led('sign_f', 0, 704, 192, 32, 'F  MARKET & WHARVES', 17); led('sign_n', 192, 704, 96, 32, 'N  JUDAH', 18); led('sign_t', 288, 704, 96, 32, 'T  THIRD', 18);
  led('sign_30', 0, 736, 128, 32, '30 STOCKTON', 17); led('sign_1', 128, 736, 128, 32, '1 CALIFORNIA', 17); led('sign_14', 256, 736, 128, 32, '14 MISSION', 17);
  const board = (name, x, lines, bg, fg) => pic(name, x, 672, 128, 96, 'paint', (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = fg; c.textAlign = 'center'; lines.forEach((t, i) => { c.font = `bold ${t.length > 9 ? 15 : 18}px Georgia`; c.fillText(t, w / 2, 26 + i * 20, w - 18); }); });
  board('dash_powell', 768, ['POWELL', '& MARKET', 'HYDE', '& BEACH'], '#4a2417', '#e2b45a'); board('dash_california', 896, ['CALIFORNIA', 'VAN NESS', '& MARKET'], '#5a1719', '#e8d3a0');
});

/**
 * A body of one section run along z. sec: [[x, y] ..] half of it, from the sill up to the middle of the roof; rows: [[z, width, drop] ..]
 * from back to front (width: how much of the section's own is left there, drop: how far its top is down); paint(z, band, side) -> [colour,
 * surface] or null; feet: [[z, r] ..] what is cut out over the wheels; rake(z, y): how far a point leans back; ends: [back, front], how far they bulge.
 */
function hull(k, { sec, rows, paint, feet = [], rake = () => 0, ends = [0.03, 0.03] }) {
  const m = sec.length, Y1 = sec[m - 1][1], sill = sec[0][1], out = [], zs = [];
  const line = (z, s, drop, bulge = 0) => {
    let foot = sill; for (const [q, r] of feet) { const d = Math.abs(z - q); if (d < r) foot = Math.max(foot, 0.36 + Math.sqrt(r * r - d * d) * 0.82); }
    const half = sec.map(([x, y], i) => { const Y = Math.max(Math.min(foot, sec[2][1] - 0.02 + i * 0.004), y - drop * Math.max(0, (y - 2.2) / (Y1 - 2.2)) ** 1.5); return [x * s, Y, z + rake(z, Y) + bulge * (1 - Math.abs(Y / Y1 - 0.45) * 0.5)]; });
    return [...half, ...half.slice(0, -1).reverse().map(([x, y, q]) => [-x, y, q])];
  };
  const [b, f] = ends, R = [...rows]; const first = R[0], last = R[R.length - 1];
  out.push(line(first[0], 0, first[2], -b), line(first[0], first[1] * 0.6, first[2], -b * 0.8)); zs.push(first[0], first[0]);
  for (const [z, s, d] of R) { out.push(line(z, s, d)); zs.push(z); }
  out.push(line(last[0], last[1] * 0.6, last[2], f * 0.8), line(last[0], 0, last[2], f)); zs.push(last[0]);
  return k.skin(out, (i, j) => { const band = j < m - 1 ? j : 2 * m - 3 - j, end = i < 2 ? -1 : i > out.length - 4 ? 1 : 0; return paint((zs[i] + (zs[i + 1] ?? zs[i])) / 2, band, j < m - 1 ? 1 : -1, end); });
}
/** Where rows are wanted: every z in list, sorted, none too near the next. */
const cuts = (list, width, drop = () => 0) => [...new Set(list.map((z) => +z.toFixed(3)))].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.015).map((z) => [z, width(z), drop(z)]);
/** Windows n in a row from z0 to z1 with posts p wide: the cuts, and whether a z is glass. */
function panes(z0, z1, n, p) { const w = (z1 - z0) / n, z = []; for (let i = 0; i <= n; i++) z.push(z0 + i * w - p / 2, z0 + i * w + p / 2); return { z, glass: (q) => q > z0 && q < z1 && Math.abs(((q - z0) / w + 0.5) % 1 - 0.5) * w > p / 2 }; }
const bogie = (k, zs, w = 1.6, r = 0.33) => { for (const z of zs) { k.box(IRON, w, 0.34, 2.3, 0, 0.2, z, 0, 'rubber'); k.wheels(r, w + 0.08, [z - 0.85, z + 0.85], 0.13, 'trucksteel', 0.86); } };
const sitters = (k, list) => list.forEach(([n, x, y, z, ry], i) => { if (!k.low || i % 2 === 0) k.person('sit_' + n, x, y, z, ry); });

// ---- the F line ----
/** A streamlined car of the thirties to fifties. p: { low, high, band, stripe, roof }. */
function pcc(k, p) {
  const L = 14.1, h = L / 2, n = k.low ? 4 : 14, win = panes(-5.2, 5.0, n, 0.1), door = (z, s) => s < 0 && ((z > 5.1 && z < 6.25) || (z > -0.95 && z < 0.95));
  const width = (z) => { const d = h - Math.abs(z); return d > 1.7 ? 1 : d > 1.0 ? lerp(0.965, 1, (d - 1) / 0.7) : d > 0.45 ? lerp(0.86, 0.965, (d - 0.45) / 0.55) : lerp(0.62, 0.86, d / 0.45); };
  const rows = cuts([-h, -h + 0.2, -h + 0.45, -h + 1, -h + 1.7, ...win.z, -0.95, 0.95, 5.1, 6.25, h - 1.0, h - 0.45, h - 0.2, h], width, (z) => { const d = h - Math.abs(z); return d > 1.6 ? 0 : 0.42 * (1 - d / 1.6) ** 2; });
  hull(k, {
    sec: [[1.17, 0.36], [1.27, 0.66], [1.285, 1.36], [1.29, 1.42], [1.27, 1.55], [1.215, 2.2], [1.19, 2.3], [1.165, 2.37], [1.115, 2.55], [1.02, 2.74], [0.66, 2.94], [0, 3.02]], rows, ends: [0.05, 0.05], feet: [],
    rake: (z, y) => { const d = h - Math.abs(z); return d < 1.2 && y > 1.45 ? -Math.sign(z) * (y - 1.45) * 0.3 * (1 - d / 1.2) : 0; },
    paint: (z, b, s, end) => {
      if (end) return b === 4 ? [GLASS, 'glass'] : [b < 2 ? p.low : b === 2 ? p.stripe : b < 5 ? p.high : b < 9 ? p.band : p.roof, 'paint'];
      if (door(z, s) && b > 0 && b < 6) return b === 4 || (b === 1 && !k.low) ? [GLASS, 'glass'] : [p.low, 'paint'];
      if (b === 4) return win.glass(z) || Math.abs(z) > 6.3 ? [GLASS, 'glass'] : [p.high, 'paint'];
      if (b === 7) return !k.low && win.glass(z) ? [GLASS, 'glass'] : [p.band, 'paint'];
      return [b < 2 ? p.low : b === 2 ? p.stripe : b < 5 ? p.high : b < 9 ? p.band : p.roof, b > 8 ? 'satin' : 'paint'];
    },
  });
  k.box(DARK, 2.0, 0.3, 12.4, 0, 0.3, 0, 0, 'rubber'); bogie(k, [-4.0, 3.6]);
  if (!k.low) for (const z of [5.68, -0.32, 0.32]) k.box(BLACK, 0.015, 1.75, 0.035, -1.292, 0.62, z, 0, 'rubber');
  k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.15, 12, 8), 0, 1.02, h + 0.0); if (!k.low) k.add(CHROME, 'chrome', new THREE.TorusGeometry(0.16, 0.025, 6, 16), 0, 1.02, h + 0.05);
  for (const s of [-1, 1]) { k.add(0xc4201b, 'tail', new THREE.SphereGeometry(0.075, 8, 6), s * 0.55, 1.16, -h + 0.03); k.box(CHROME, 1.5, 0.1, 0.12, 0, 0.55, s * (h - 0.0), 0.04, 'chrome'); }
  k.pic('sign_f', 1.15, 0.2, 0, 2.38, h - 0.13, 0, -0.35); k.box(p.roof, 0.72, 0.16, 3.4, 0, 2.97, 0.9, 0.06); k.box(STEEL, 0.5, 0.1, 1.1, 0, 2.96, -2.4, 0.03, 'steel');
  k.limb([0, 3.05, -2.2], [0, 5.35, -6.5], 0.03); if (!k.low) { k.limb([0, 3.12, 2.2], [0, 3.2, 6.1], 0.025); k.mirrors(BLACK, 1.24, 1.75, 6.35, 0.8); }
}
/** Milan's boxy one of 1928. */
function milan(k) {
  const L = 13.9, h = L / 2, c = 0xc8611e, n = k.low ? 4 : 12, win = panes(-5.6, 5.4, n, 0.13), door = (z, s) => s < 0 && ((z > 5.5 && z < 6.5) || (z > -1.0 && z < 1.0));
  hull(k, {
    sec: [[1.12, 0.62], [1.17, 0.72], [1.17, 1.45], [1.17, 1.53], [1.17, 2.3], [1.17, 2.42], [1.17, 2.62], [1.05, 2.8], [0.7, 2.93], [0, 2.98]], ends: [0.22, 0.22],
    rows: cuts([-h, -h + 0.5, -6.0, ...win.z, -1, 1, 5.5, 6.5, h - 0.5, h], (z) => (h - Math.abs(z) < 0.5 ? lerp(0.82, 1, (h - Math.abs(z)) / 0.5) : 1)),
    paint: (z, b, s, end) => { if (b === 3) return end || win.glass(z) || door(z, s) ? [GLASS, 'glass'] : [c, 'paint']; if (door(z, s) && b === 1) return k.low ? [c, 'paint'] : [GLASS, 'glass']; return b === 2 || b === 4 ? [0x7d3a12, 'paint'] : b > 5 ? [0x4b4f50, 'satin'] : [c, 'paint']; },
  });
  k.box(0x4b4f50, 1.3, 0.24, 9.4, 0, 2.92, 0, 0.08, 'satin'); k.box(DARK, 1.9, 0.34, 12.6, 0, 0.42, 0, 0, 'rubber'); bogie(k, [-3.7, 3.7]);
  k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.14, 12, 8), 0, 1.05, h + 0.2); k.pic('sign_f', 0.95, 0.18, 0, 2.52, h + 0.23); for (const s of [-1, 1]) k.box(IRON, 2.0, 0.16, 0.2, 0, 0.5, s * (h + 0.12), 0.05, 'plastic');
  k.limb([0, 3.15, -0.4], [0, 5.35, -5.2], 0.03);
}

// ---- the light rail: half a car, its cab at +z, its joint at -z ----
function lightRail(k, sign) {
  const L = 11.45, h = L / 2, win = panes(-4.6, 3.2, k.low ? 3 : 6, 0.16), door = (z) => (z > -3.35 && z < -1.95) || (z > 0.75 && z < 2.15), body = 0xcfd2d3, red = 0xa91f2b;
  const width = (z) => { const d = h - z; return z < -h + 0.4 ? 0.9 : d > 1.5 ? 1 : d > 0.8 ? lerp(0.95, 1, (d - 0.8) / 0.7) : lerp(0.72, 0.95, d / 0.8); };
  hull(k, {
    sec: [[1.22, 0.3], [1.31, 0.52], [1.325, 0.92], [1.325, 1.02], [1.325, 1.2], [1.29, 2.42], [1.27, 2.62], [1.2, 2.95], [0.9, 3.2], [0, 3.26]], ends: [0, 0.06],
    rows: cuts([-h, -h + 0.4, -h + 0.42, ...win.z, -3.35, -1.95, 0.75, 2.15, 3.6, 4.0, h - 1.5, h - 0.8, h - 0.4, h - 0.15, h], width, (z) => (h - z < 1.2 ? 0.35 * (1 - (h - z) / 1.2) ** 2 : 0)),
    rake: (z, y) => { const d = h - z; return d < 1.7 && y > 1.0 ? -(y - 1.0) * 0.5 * (1 - d / 1.7) : 0; },
    paint: (z, b, s, end) => {
      if (z < -h + 0.41) return [0x232527, 'rubber']; if (end > 0 || z > h - 0.85) return b < 2 ? [red, 'paint'] : b < 4 ? [body, 'paint'] : b === 4 ? [GLASS, 'glass'] : b < 7 ? [0x17191b, 'glass'] : [body, 'paint'];
      if (door(z)) return b === 0 ? [0x3a3d40, 'plastic'] : b < 4 ? [red, 'paint'] : b === 4 ? [GLASS, 'glass'] : b < 6 ? [red, 'paint'] : [body, 'paint'];
      return b === 0 ? [0x3a3d40, 'plastic'] : b === 1 ? [red, 'paint'] : b === 4 ? (win.glass(z) || z > 3.7 ? [GLASS, 'glass'] : [0x17191b, 'plastic']) : b === 5 ? [0x17191b, 'plastic'] : b > 7 ? [0x9da1a3, 'satin'] : [body, 'paint'];
    },
  });
  k.box(DARK, 2.1, 0.28, 10.6, 0, 0.22, -0.2, 0, 'rubber'); bogie(k, [2.9, -h + 0.55], 1.7, 0.3); k.pic(sign, 0.95, 0.24, 0, 2.62, h - 0.66, 0, -0.45);
  k.box(0xb7babb, 1.7, 0.34, 3.0, 0, 3.2, -3.2, 0.08, 'satin'); k.box(0xb7babb, 1.5, 0.28, 1.8, 0, 3.2, 2.2, 0.08, 'satin');
  for (const s of [-1, 1]) { k.box(0xf3efe0, 0.3, 0.1, 0.05, s * 0.72, 0.98, h - 0.12, 0.02, 'lamp'); if (!k.low) for (const z of [-2.65, 1.45]) k.box(BLACK, 0.012, 2.05, 0.03, s * 1.322, 0.5, z, 0, 'rubber'); }
  k.limb([0.45, 3.5, -0.9], [0.2, 4.4, 0.2], 0.03); k.limb([-0.45, 3.5, -0.9], [-0.2, 4.4, 0.2], 0.03); k.limb([0, 4.4, 0.2], [0, 5.35, -0.8], 0.035); k.box(IRON, 1.7, 0.05, 0.12, 0, 5.32, -0.8, 0, 'steel');
}

// ---- the long trolley coach: its front, and what it draws ----
const BUS = [[1.2, 0.3], [1.27, 0.42], [1.28, 0.78], [1.28, 0.98], [1.265, 2.18], [1.255, 2.3], [1.245, 2.55], [1.2, 2.84], [1.0, 3.02], [0, 3.08]];
function busSide(L0, L1, win, doors, low) {
  const red = 0xb8322c, silver = 0xb9bdbe, door = (z, s) => s < 0 && doors.some(([a, b]) => z > a && z < b);
  return (z, b, s, end) => {
    if (door(z, s) && b > 0 && b < 5) return [GLASS, 'glass']; if (end && L1) return b < 2 ? [red, 'paint'] : b === 2 ? [silver, 'paint'] : b < 5 ? [GLASS, 'glass'] : b < 7 ? [0x121416, 'plastic'] : [silver, 'paint'];
    return b < 2 ? [red, 'paint'] : b === 2 ? [silver, 'paint'] : b === 3 ? (win.glass(z) || (z > L1 - 0.75 && L1) ? [GLASS, 'glass'] : [0x1b1d1f, 'plastic']) : b === 4 ? [0x1b1d1f, 'plastic'] : b === 5 ? [red, 'paint'] : b > 7 ? [0xd4d6d4, 'satin'] : [silver, 'paint'];
  };
}
function coachFront(k, sign) {
  const L = 10.3, h = L / 2, win = panes(-4.6, 3.6, k.low ? 3 : 7, 0.12), doors = [[3.75, 4.95], [-1.6, -0.4]], side = busSide(-h, h, win, doors, k.low), W = [2.5, -3.3];
  hull(k, { sec: BUS, feet: W.map((z) => [z, 0.62]), ends: [0, 0.1], rows: cuts([-h, -h + 0.35, -h + 0.37, ...win.z, ...doors.flat(), ...(k.low ? [-0.62, 0, 0.62] : [-0.63, -0.6, -0.45, -0.2, 0.2, 0.45, 0.6, 0.63]).flatMap((d) => W.map((z) => z + d)), h - 0.35, h - 0.1, h], (z) => (z < -h + 0.36 ? 0.92 : z > h - 0.35 ? lerp(0.9, 1, (h - z) / 0.35) : 1)),
    rake: (z, y) => (z > h - 0.4 && y > 1 ? -(y - 1) * 0.12 : 0), paint: (z, b, s, end) => (z < -h + 0.36 ? [0x55585a, 'rubber'] : side(z, b, s, end)) });
  k.box(DARK, 2.1, 0.5, 8.6, 0, 0.32, -0.3, 0, 'rubber'); k.wheels(0.48, 2.52, W, 0.3, 'trucksteel'); k.pic(sign, 1.75, 0.3, 0, 2.68, h + 0.03, 0, -0.12); k.pic(sign, 1.0, 0.2, -1.29, 2.42, 3.2, -Math.PI / 2);
  k.box(0xd9dbd9, 1.9, 0.34, 4.4, 0, 3.02, 0.6, 0.1, 'satin'); k.lamps(2.4, 0.62, h + 0.1, -99, { hh: 0.18, turn: 0.1, tw: 0.001, th: 0.001 }); k.box(BLACK, 2.42, 0.2, 0.14, 0, 0.36, h + 0.08, 0.05, 'plastic');
  if (!k.low) { for (const s of [-1, 1]) k.box(BLACK, 0.16, 0.4, 0.1, s * 1.42, 1.75, h - 0.05, 0.04, 'plastic'); k.box(0x121416, 1.7, 0.05, 0.5, 0, 0.62, h + 0.4, 0, 'plastic'); for (const y of [0.75, 1.0]) k.rod(STEEL, 0.02, 1.6, 0, y, h + 0.55, 'x', 'steel'); k.box(0x121416, 0.06, 1.15, 0.03, 0, 1.1, h + 0.11, 0, 'plastic', -0.12); }
}
function coachRear(k) {
  const L = 7.5, h = L / 2, win = panes(-3.0, 3.1, k.low ? 2 : 5, 0.12), doors = [[0.9, 2.1]], side = busSide(-h, 0, win, doors, k.low), W = [-0.6];
  hull(k, { sec: BUS, feet: W.map((z) => [z, 0.62]), ends: [0.05, 0], rows: cuts([-h, -h + 0.25, ...win.z, ...doors.flat(), -1.23, -1.2, -1.05, -0.6, -0.15, 0, 0.03, h - 0.37, h - 0.35, h], (z) => (z > h - 0.36 ? 0.92 : z < -h + 0.25 ? 0.95 : 1)),
    paint: (z, b, s, end) => (end < 0 ? (b < 2 ? [0xb8322c, 'paint'] : b === 4 || b === 5 ? [0x1b1d1f, 'plastic'] : [0xb9bdbe, 'paint']) : z > h - 0.36 ? [0x55585a, 'rubber'] : side(z, b, s, 0)) });
  k.box(DARK, 2.1, 0.5, 6.4, 0, 0.32, 0, 0, 'rubber'); k.wheels(0.48, 2.52, W, 0.54, 'trucksteel'); k.pic('vent', 1.7, 0.7, 0, 1.25, -h - 0.06, Math.PI); for (const s of [-1, 1]) k.pic('taillamp', 0.16, 0.26, s * 1.02, 1.3, -h - 0.055, Math.PI);
  k.box(0xd9dbd9, 1.6, 0.26, 2.2, 0, 3.02, 1.4, 0.08, 'satin'); k.box(IRON, 0.9, 0.18, 0.7, 0, 3.04, -0.9, 0.03, 'steel'); for (const s of [-1, 1]) k.limb([s * 0.3, 3.2, -0.9], [s * 0.3, 5.35, -6.2], 0.028);
}

// ---- the cable cars ----
const ROOF = 0xb9ab8c, CREAM = 0xe6dbbd, GOLD = 0xb8862f;
/** Eaves, a roof that rounds over, and the lantern along the top of it with its little windows; from z0 to z1. */
function carRoof(k, z0, z1, trim, y = 2.78) {
  const n = k.low ? 4 : 8, sec = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [1.22 * Math.cos(t * Math.PI / 2) ** 0.55, y + 0.24 * Math.sin(t * Math.PI / 2)]; }), rows = [[z0, 0.86], [z0 + 0.12, 0.96], [z0 + 0.45, 1], [z1 - 0.45, 1], [z1 - 0.12, 0.96], [z1, 0.86]];
  hull(k, { sec, rows: rows.map(([z, s]) => [z, s, 0]), ends: [0.02, 0.02], paint: () => [ROOF, 'satin'] });
  k.box(trim, 2.42, 0.1, z1 - z0 - 0.5, 0, y - 0.1, (z0 + z1) / 2, 0.02); k.box(0x3d2a1c, 2.2, 0.02, z1 - z0 - 0.3, 0, y - 0.115, (z0 + z1) / 2, 0, 'cargo');
  const a = z0 + 0.75, b = z1 - 0.75; k.box(trim, 1.05, 0.2, b - a, 0, y + 0.2, (a + b) / 2, 0.02); if (!k.low) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(GLASS, 0.02, 0.11, (b - a) / 9 - 0.12, s * 0.52, y + 0.25, a + (i + 0.5) * (b - a) / 9, 0, 'glass');
  k.box(ROOF, 1.3, 0.07, b - a + 0.3, 0, y + 0.4, (a + b) / 2, 0.03, 'satin'); for (const s of [-1, 1]) k.box(ROOF, 1.15, 0.05, 0.3, 0, y + 0.3, s > 0 ? b + 0.22 : a - 0.22, 0.02, 'satin', s * 0.5);
}
/** The closed end: panelled below, arched windows between slim posts. */
function saloon(k, z0, z1, panel, post, n) {
  const l = z1 - z0, w = 2.0; k.box(panel, w, 0.72, l, 0, 0.82, (z0 + z1) / 2, 0.02); k.box(post, w + 0.05, 0.07, l + 0.02, 0, 1.5, (z0 + z1) / 2, 0.01); k.box(GLASS, w - 0.08, 0.95, l - 0.06, 0, 1.55, (z0 + z1) / 2, 0, 'glass'); k.box(post, w, 0.24, l, 0, 2.44, (z0 + z1) / 2, 0.01);
  for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) k.box(post, 0.06, 0.95, 0.09, s * (w / 2 - 0.02), 1.54, z0 + 0.045 + i * (l - 0.09) / n); if (!k.low) for (let i = 0; i < n; i++) k.box(post, 0.05, 0.12, (l - 0.09) / n * 0.55, s * (w / 2 - 0.02), 2.35, z0 + 0.045 + (i + 0.5) * (l - 0.09) / n); }
  for (const z of [z0, z1]) { for (const x of [-0.95, -0.32, 0.32, 0.95]) k.box(post, 0.08, 0.95, 0.06, x, 1.54, z); if (!k.low) k.box(0x4a2a18, 0.56, 1.5, 0.02, 0, 0.84, z + Math.sign(z - (z0 + z1) / 2) * 0.012, 0, 'cargo'); }
}
/** The open end, from z0 out to z1 (dir: which way it looks): benches back to back facing out, the posts they hold on to, the grip. */
function openEnd(k, z0, z1, post, who) {
  const l = Math.abs(z1 - z0), m = (z0 + z1) / 2, d = Math.sign(z1 - z0), n = 4; k.box(WOOD, 0.95, 0.09, l - 0.35, 0.56, 1.1, m, 0.02, 'cargo').box(WOOD, 0.95, 0.09, l - 0.35, -0.56, 1.1, m, 0.02, 'cargo'); k.box(0x5d3a20, 1.95, 0.3, l - 0.4, 0, 0.8, m, 0, 'cargo');
  for (const s of [-1, 1]) { k.box(WOOD, 0.05, 0.5, l - 0.35, s * 0.32, 1.2, m, 0, 'cargo'); for (let i = 0; i < n; i++) { const z = z0 + d * (0.25 + i * (l - 0.35) / (n - 1)); k.rod(post, 0.026, 1.92, s * 1.08, 1.72, z, 'y', 'paint'); } }
  if (!k.low) { for (const s of [-1, 1]) k.box(BLACK, 0.045, 1.25, 0.05, s * 0.1, 0.85, z1 - d * 0.75, 0, 'steel', d * 0.12 * s); k.box(BLACK, 0.3, 0.1, 0.5, 0, 0.85, z1 - d * 0.75, 0, 'steel'); }
  k.person('serve_6', 0, 0.78, z1 - d * 0.42, d > 0 ? 0 : Math.PI); sitters(k, who.map(([p, s, t]) => [p, s * 0.72, 1.2, z0 + d * (0.35 + t * (l - 0.7)), s * Math.PI / 2]));
}
function under(k, L, side) {
  k.box(IRON, 1.9, 0.26, L - 0.7, 0, 0.36, 0, 0, 'rubber'); k.wheels(0.28, 1.25, [-L * 0.36, -L * 0.24, L * 0.24, L * 0.36], 0.12, 'trucksteel', 0.86);
  for (const s of [-1, 1]) { k.box(0x5b4330, 0.42, 0.05, L - 0.5, s * 1.1, 0.42, 0, 0, 'cargo'); k.box(side, 0.05, 0.3, L - 0.5, s * 0.98, 0.5, 0, 0.01); } k.box(0x3b3836, 1.95, 0.06, L - 0.3, 0, 0.76, 0, 0, 'cargo');
}
function dash(k, z, board, c) {
  const d = Math.sign(z); k.box(c, 2.0, 0.78, 0.07, 0, 0.72, z, 0.03); k.pic(board, 0.68, 0.5, -0.42, 1.12, z + d * 0.04, d > 0 ? 0 : Math.PI); k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.12, 10, 8), 0, 1.72, z + d * 0.02); k.rod(CHROME, 0.13, 0.12, 0, 1.72, z - d * 0.04, 'z');
  k.rod(CREAM, 0.03, 2.0, 0, 1.56, z, 'x', 'paint'); for (const s of [-1, 1]) k.rod(CREAM, 0.03, 2.0, s * 0.98, 1.75, z, 'y', 'paint'); k.box(IRON, 1.9, 0.1, 0.16, 0, 0.42, z + d * 0.05, 0.03, 'plastic');
}
/** Powell Street's: open before, closed behind, so it has to be turned round at the end of the line. */
function powell(k) {
  const L = 8.4; under(k, L, 0xd9d2bd); saloon(k, -3.45, 0.2, 0x6b2a1e, 0xc79a4a, k.low ? 3 : 5); openEnd(k, 0.25, 3.55, CREAM, [[1, 1, 0], [4, 1, 0.36], [7, 1, 0.68], [2, -1, 0.05], [6, -1, 0.4], [9, -1, 0.74], [3, 1, 1], [8, -1, 1]]);
  carRoof(k, -4.15, 4.1, 0x5c2a1c); dash(k, 3.95, 'dash_powell', CREAM); for (const s of [-1, 1]) { k.rod(CREAM, 0.028, 1.95, s * 0.95, 1.74, -3.95, 'y', 'paint'); k.box(IRON, 0.04, 0.9, 0.04, s * 0.5, 0.8, -4.0, 0, 'steel'); } k.box(0x4a2a18, 1.7, 0.8, 0.05, 0, 0.8, -4.05, 0.02, 'cargo');
  k.box(GOLD, 2.46, 0.12, 6.2, 0, 2.66, 0, 0.01); k.person('serve_3', 0, 0.78, -3.72, Math.PI);
}
/** California Street's: longer, and open at both ends. */
function california(k) {
  const L = 9.2; under(k, L, 0x7c1f20); saloon(k, -1.45, 1.45, 0x7c1f20, CREAM, k.low ? 2 : 4); carRoof(k, -4.55, 4.55, 0x7c1f20); k.box(CREAM, 2.46, 0.12, 7.6, 0, 2.66, 0, 0.01);
  openEnd(k, 1.5, 4.05, CREAM, [[5, 1, 0.05], [8, 1, 0.6], [1, -1, 0.3], [4, -1, 0.95]]); openEnd(k, -1.5, -4.05, CREAM, [[2, 1, 0.2], [9, -1, 0.1], [6, -1, 0.7]]); dash(k, 4.4, 'dash_california', 0x7c1f20); dash(k, -4.4, 'dash_california', 0x7c1f20);
}

// ---- the electric train: a cab car, and one between ----
const TRAIN = [[1.3, 0.5], [1.43, 0.72], [1.46, 1.06], [1.465, 1.16], [1.465, 1.32], [1.465, 2.0], [1.465, 2.95], [1.45, 3.62], [1.42, 3.85], [1.3, 4.18], [0.95, 4.45], [0, 4.55]];
function train(k, cab) {
  const L = 25, h = L / 2, WHITE = 0xe3e4e1, RED = 0xb71e28, GREY = 0x54595d, z1 = cab ? 5.4 : 7.4, up = panes(-7.4, z1, k.low ? 3 : 11, 0.22), doors = [[-9.3, -7.9], [cab ? 5.9 : 7.9, cab ? 7.3 : 9.3]], door = (z) => doors.some(([a, b]) => z > a && z < b), nose = cab ? 3.6 : 0;
  const width = (z) => (cab && z > h - 2.6 ? lerp(0.68, 1, Math.min(1, (h - z) / 2.6) ** 0.6) : Math.abs(z) > h - 0.2 ? 0.93 : 1);
  hull(k, {
    sec: TRAIN, ends: [0, cab ? 0.1 : 0], rows: cuts([-h, -h + 0.2, ...up.z, ...doors.flat(), h - 0.2, h, ...(cab ? [h - nose, h - 2.6, h - 1.9, h - 1.2, h - 0.6] : [])], width, (z) => (cab && z > h - 2.6 ? 1.0 * (1 - (h - z) / 2.6) ** 2 : 0)),
    rake: (z, y) => (cab && z > h - 3 && y > 1.5 ? -(y - 1.5) * 0.62 * Math.min(1, (z - h + 3) / 3) : 0),
    paint: (z, b, s, end) => {
      if (!cab && Math.abs(z) > h - 0.1) return [0x2a2c2e, 'rubber'];
      if (cab && (end > 0 || z > h - 1.25)) return b < 2 ? [GREY, 'paint'] : b < 5 ? [WHITE, 'paint'] : b < 8 ? [0x15181a, 'glass'] : [b < 10 ? 0x8d9294 : 0x9da1a3, 'satin'];
      if (cab && z > h - nose) return b < 2 ? [GREY, 'paint'] : b === 5 && z < h - 1.9 && z > h - 3.2 ? [0x15181a, 'glass'] : b < 10 ? [RED, 'paint'] : [0x9da1a3, 'satin'];
      if (door(z)) return b < 2 ? [GREY, 'paint'] : b < 4 ? [WHITE, 'paint'] : b === 4 ? [GLASS, 'glass'] : b < 8 ? [WHITE, 'paint'] : b < 10 ? [RED, 'paint'] : [0x9da1a3, 'satin'];
      return b < 2 ? [GREY, 'paint'] : b === 2 ? [RED, 'paint'] : b === 4 ? (up.glass(z) && Math.abs(z) < 7.2 ? [GLASS, 'glass'] : [z > -7.4 && z < z1 ? 0x1b1d1f : WHITE, z > -7.4 && z < z1 ? 'plastic' : 'paint']) : b === 6 ? (up.glass(z) ? [GLASS, 'glass'] : [z > -7.4 && z < z1 ? 0x1b1d1f : WHITE, z > -7.4 && z < z1 ? 'plastic' : 'paint']) : b === 8 || b === 9 ? [RED, 'paint'] : b > 9 ? [0x9da1a3, 'satin'] : [WHITE, 'paint'];
    },
  });
  k.box(DARK, 2.3, 0.4, L - 1.4, 0, 0.36, 0, 0, 'rubber'); bogie(k, [-h + 2.6, h - 2.9], 1.9, 0.45);
  if (cab) { for (const s of [-1, 1]) k.box(0xf3efe0, 0.42, 0.12, 0.06, s * 0.62, 1.5, h + 0.02, 0.02, 'lamp'); k.box(IRON, 1.6, 0.4, 0.5, 0, 0.62, h - 0.02, 0.08, 'plastic'); k.box(0x9da1a3, 1.7, 0.4, 5.5, 0, 4.5, -3, 0.1, 'satin'); }
  else { k.box(0x9da1a3, 1.7, 0.4, 7, 0, 4.5, 4.5, 0.1, 'satin'); k.box(IRON, 1.4, 0.16, 1.6, 0, 4.55, -8, 0, 'steel'); for (const s of [-1, 1]) k.limb([s * 0.5, 4.7, -8.5], [s * 0.3, 5.6, -7.1], 0.04); k.limb([0, 5.6, -7.1], [0, 6.6, -8.3], 0.045); k.box(IRON, 1.9, 0.06, 0.14, 0, 6.58, -8.3, 0, 'steel'); }
  if (!k.low) for (const [a, b] of doors) for (const s of [-1, 1]) k.box(BLACK, 0.012, 2.3, 0.04, s * 1.466, 0.75, (a + b) / 2, 0, 'rubber');
}

// ---- among the traffic ----
/** One that drives itself: a white electric car with its eyes on the roof and at its corners. */
function robot(k) {
  FLEET.suv(k, 0xd4d6d5); k.box(0x1c1e20, 1.15, 0.09, 1.0, 0, 1.74, -0.2, 0.03, 'plastic'); k.rod(0x24272a, 0.26, 0.2, 0, 1.92, -0.2, 'y', 'plastic', 0.22, k.low ? 8 : 18); k.rod(0x9fb0ba, 0.265, 0.07, 0, 1.94, -0.2, 'y', 'chrome', 0.265, k.low ? 8 : 18); k.rod(0x1a1b1d, 0.19, 0.09, 0, 2.06, -0.2, 'y', 'plastic', 0.13, k.low ? 8 : 18);
  for (const s of [-1, 1]) for (const z of [1.75, -1.95]) { k.rod(0x24272a, 0.085, 0.17, s * 0.98, 1.02, z, 'y', 'plastic', 0.085, 10); k.rod(0x9fb0ba, 0.09, 0.045, s * 0.98, 1.04, z, 'y', 'chrome', 0.09, 10); }
}
const spokes = (k, zs, r) => { const n = k.low ? 10 : 20; for (const z of zs) { k.add(0x1b1c1d, 'rubber', new THREE.TorusGeometry(r - 0.02, 0.022, k.low ? 3 : 6, n), 0, r, z, 0, Math.PI / 2); if (!k.low) for (let i = 0; i < 6; i++) k.add(CHROME, 'chrome', new THREE.BoxGeometry(0.006, r * 1.9, 0.006), 0, r, z, i * Math.PI / 6); } };
function bicycle(k, c) {
  spokes(k, [0.52, -0.52], 0.34); const bar = (a, b, r = 0.022, col = c) => k.limb(a, b, r, col, 'paint');
  bar([0, 0.34, -0.52], [0, 0.42, -0.06]); bar([0, 0.42, -0.06], [0, 0.86, -0.2]); bar([0, 0.42, -0.06], [0, 0.86, 0.36]); bar([0, 0.8, -0.18], [0, 0.88, 0.34]); bar([0, 0.34, 0.52], [0, 1.0, 0.36]); bar([0, 0.34, -0.52], [0, 0.8, -0.18], 0.014); k.rod(BLACK, 0.016, 0.58, 0, 1.06, 0.36, 'x', 'rubber'); k.box(BLACK, 0.16, 0.05, 0.26, 0, 0.88, -0.2, 0.02, 'rubber'); k.box(BLACK, 0.3, 0.22, 0.28, 0, 0.84, 0.62, 0.02, 'plastic');
  k.person('rider', 0, 0.86, -0.18);
}
function moped(k, c) {
  k.wheels(0.24, 0.2, [0.62, -0.58], 0.1, 'alloy', 0.7); k.box(c, 0.36, 0.42, 0.62, 0, 0.36, -0.5, 0.1); k.box(c, 0.3, 0.07, 0.52, 0, 0.3, 0.05, 0.03); k.box(c, 0.34, 0.62, 0.09, 0, 0.36, 0.4, 0.04, 'paint', -0.22); k.box(c, 0.2, 0.16, 0.42, 0, 0.42, 0.62, 0.06); k.box(BLACK, 0.27, 0.09, 0.66, 0, 0.78, -0.42, 0.04, 'rubber');
  k.rod(BLACK, 0.018, 0.62, 0, 1.03, 0.36, 'x', 'rubber'); k.add(0xf6f1e0, 'lamp', new THREE.SphereGeometry(0.08, 10, 8), 0, 0.98, 0.46); k.pic('taillamp', 0.12, 0.07, 0, 0.66, -0.82, Math.PI); if (!k.low) k.mirrors(CHROME, 0.2, 1.16, 0.38, 0.55); k.person('rider', 0, 0.82, -0.2);
}

const G = (low, high, band, stripe, roof) => ({ low, high, band, stripe, roof }), T = 0.92, R = 0.2 / 0.36; // (streetcars among the cars are nearly of their size; the trains have tracks of the map's own)
/** San Francisco's part of the traffic, and what runs on its rails (weight 0: only where sfTransit.js puts it). */
export function sfFleet() {
  const rail = (name, draw, len, k = T, phone = true) => fleetDef(name, draw, len * k, 0, ['sf'], { phone });
  return [
    rail('sf_pcc_green', (k) => pcc(k, G(0x2c6444, 0xd9cfae, 0x2c6444, 0xd9cfae, 0xd9cfae)), 14.2), rail('sf_pcc_red', (k) => pcc(k, G(0x9a231d, 0xdcd3b8, 0xdcd3b8, 0x9a231d, 0x9a231d)), 14.2, T, false),
    rail('sf_pcc_yellow', (k) => pcc(k, G(0xc79a24, 0xd9d5c4, 0x2a5c58, 0x2a5c58, 0xb9b8ae)), 14.2, T, false), rail('sf_pcc_silver', (k) => pcc(k, G(0x9da2a4, 0xd9cfa0, 0x8d9396, 0x25407a, 0x9da2a4)), 14.2, T, false),
    rail('sf_pcc_mint', (k) => pcc(k, G(0x7fae98, 0xd9cdae, 0x7fae98, 0xb5602a, 0xd9cdae)), 14.2, T, false), rail('sf_tram_milan', milan, 14.3),
    rail('sf_light_rail_n', (k) => lightRail(k, 'sign_n'), 11.55), rail('sf_light_rail_t', (k) => lightRail(k, 'sign_t'), 11.55, T, false),
    rail('sf_coach_30', (k) => coachFront(k, 'sign_30'), 10.95), rail('sf_coach_1', (k) => coachFront(k, 'sign_1'), 10.95, T, false), rail('sf_coach_14', (k) => coachFront(k, 'sign_14'), 10.95, T, false), rail('sf_coach_rear', coachRear, 10),
    rail('sf_cable_powell', powell, 8.4), rail('sf_cable_california', california, 9.2), rail('sf_train_cab', (k) => train(k, true), 25.15, R), rail('sf_train_car', (k) => train(k, false), 25, R),
    fleetDef('sf_robot_car', robot, 4.86, 9, ['sf'], { phone: true }), fleetDef('sf_bicycle', (k) => bicycle(k, 0x2f6f8f), 1.8, 7, ['sf'], { phone: true, pace: 0.62 }), fleetDef('sf_bicycle_red', (k) => bicycle(k, 0x9c2f24), 1.8, 5, ['sf'], { pace: 0.7 }), fleetDef('sf_moped', (k) => moped(k, 0xa9cbbd), 1.85, 5, ['sf'], { pace: 0.85 }),
  ].filter(Boolean);
}
