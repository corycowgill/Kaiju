// San Francisco's great public buildings, by hand: the Civic Center (City Hall, the Opera House and its twin, the auditorium, the
// Asian Art Museum), the Ferry Building, the Old Mint. sfPaint.js draws them, sf.js puts them where the layout has them, turned as
// its lots are: here +x is the lot's east, +z its south, the ground 0, .2 u a metre.
import { rect, oval, grow } from './sfPaint.js';

const ST = 0xe2ded4, ST2 = 0xcfcabf, STD = 0xb4aea2, LEAD = 0x8d9092, ROOF = 0xa39f96, IRON = 0x41505a;

/** Things that go round a middle: fn(a, i) n times, each `r` out. */
const around = (a, n, r, fn, off = 0) => { for (let i = 0; i < n; i++) a.at(0, 0, 0, off + i * Math.PI * 2 / n, (b) => b.at(0, 0, r, 0, (c) => fn(c, i))); };
/** A flat balustrade on the sides of a plan. */
export const parapet = (a, c, R, y, h, every, skip) => a.sides(R, (b, l, i) => { if (!skip || !skip(i)) b.balustrade(c, l, h, 0, y, -0.06, 0, every); });
/** A garland between two points of a wall. */
const swag = (a, c, w, x, y, z, r = 0.05) => { if (a.lite) return; const n = 4; let p = null; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, q = [x + t * w / 2, y + t * t * w * 0.28, z]; if (p) a.limb(c, p, q, r * (i === 1 ? 0.6 : 1), r * (i === n ? 0.6 : 1), 5); p = q; } };

// ---- City Hall, 1915: 119 x 83 m, 94 m to the tip of its lantern. East front on the plaza, west front the same on Van Ness
function cityHall(a) {
  const lite = a.lite, W = 16.4, D = 23.8, Y1 = 1.9, Y2 = 4.75, Y3 = 5.45, GW = { w: 0.3, h: 0.86, y: 0.72, glass: 'glassD', frame: 0x3c4a50, mv: 2, mh: 3 }, UP = { frame: 0x3c4a50, mv: 2, mh: 2, glass: 'glass' };
  const iron = (b, w, x, y, z) => { // (its balconies: blue iron with gilt rosettes)
    b.pane(IRON, w, 0.02, x, y + 0.2, z).pane(IRON, w, 0.02, x, y + 0.02, z); if (lite) return;
    const n = Math.max(2, Math.round(w / 0.2)); for (let i = 0; i <= n; i++) b.pane(IRON, 0.014, 0.2, x - w / 2 + w * i / n, y + 0.02, z);
    for (let i = 0; i < n; i++) b.face('gold', ...Array.from({ length: 8 }, (_, k) => { const t = k / 8 * 6.283; return [x - w / 2 + w * (i + 0.5) / n + Math.cos(t) * 0.055, y + 0.12 + Math.sin(t) * 0.055, z + 0.006]; }));
  };
  const ground = (b, w, n, x = 0) => b.at(x, 0, 0, 0, (c) => { c.wall(ST, w, 0, 0.5, c.row(n, w, { w: 0.24, h: 0.24, y: 0.14, glass: 'glassD' }), { deep: 0.1 }); c.wall(ST, w, 0.5, Y1 - 0.5, c.row(n, w, { ...GW, y: 0.2 }), { rust: [0.2, STD], deep: 0.12 }); c.box(ST, w, 0.09, 0.1, 0, 0.46, 0.03).box(ST, w, 0.12, 0.16, 0, Y1 - 0.12, 0.04); });
  const upper = (b, w, n, x, z, cols) => b.at(x, 0, z, 0, (c) => {
    c.wall(ST, w, Y1, 1.55, c.row(n, w, { w: 0.3, h: 0.95, y: 0.32, ...UP, sill: true, hood: 1 }), { deep: 0.09 });
    c.wall(ST, w, Y1 + 1.55, Y2 - Y1 - 1.55, c.row(n, w, { w: 0.3, h: 0.66, y: 0.24, ...UP, sill: true }), { deep: 0.09 });
    for (let i = 0; i < n; i++) if (!lite) iron(c, 0.4, -w / 2 + w * (i + 0.5) / n, Y1 + 0.05, 0.16);
    if (cols) for (let i = 0; i <= n; i++) c.column(ST, 0.125, Y2 - Y1, -w / 2 + w * i / n, Y1, 0.06, 'doric', { half: true, n: 10 });
  });
  const entab = (b, w, x, z, d) => { b.box(ST, w, 0.2, d, x, Y2, z - d / 2).box(ST2, w, 0.24, d - 0.05, x, Y2 + 0.2, z - d / 2).box(ST, w + 0.1, 0.12, d + 0.16, x, Y2 + 0.44, z - d / 2 + 0.04).box(ST, w + 0.2, 0.14, d + 0.3, x, Y2 + 0.56, z - d / 2 + 0.08); if (!lite) { const n = Math.round(w / 0.32); for (let i = 0; i < n; i++) b.lump(ST, 0.1, 0.1, 0.12, x - w / 2 + (i + 0.5) * w / n, Y2 + 0.36, z - 0.02); } };
  a.sides(rect(W, D), (b, l, s) => {
    const main = s & 1, end = 2.1, mid = main ? 7.1 : 0, wing = main ? (l - mid) / 2 - end : l - end * 2, n = main ? 10 : 19;
    for (const x of main ? [-(mid + wing) / 2, (mid + wing) / 2] : [0]) {
      ground(b, wing, n, x); upper(b, wing, n, x, -0.22, true); b.box(ST, wing, 0.05, 0.34, x, Y1 - 0.02, -0.08); entab(b, wing, x, 0.04, 0.4);
      // its attic, set back behind a parapet of stone and balusters
      b.at(x, 0, -0.55, 0, (c) => c.wall(ST, wing + 0.6, Y3, 0.72, c.row(n, wing, { w: 0.26, h: 0.3, y: 0.24, glass: 'glassD' }), { deep: 0.06 }).box(ST, wing + 0.6, 0.1, 0.2, 0, Y3 + 0.66, 0));
      if (lite) b.box(ST, wing, 0.24, 0.08, x, Y3, -0.02); else for (let i = 0; i < n; i++) { const u = x - wing / 2 + wing * (i + 0.5) / n; b.box(ST, 0.2, 0.26, 0.12, u - wing / n / 2, Y3, -0.02).balustrade(ST, wing / n - 0.2, 0.24, u, Y3, -0.02, 0, 9); }
    }
    for (const q of [-1, 1]) { // the pavilions at the corners
      const x = q * (l - end) / 2;
      b.at(x, 0, 0.12, 0, (c) => {
        ground(c, end, 2); for (const e of [-1, 1]) c.jamb(ST, e * end / 2, -0.7, 0, 0, Y3, e); c.wall(ST, end, Y1, 1.55, [{ u: 0, w: 0.44, h: 1.05, y: 0.26, ...UP, hood: 'ped' }], { deep: 0.1 }).wall(ST, end, Y1 + 1.55, Y2 - Y1 - 1.55, [{ u: 0, w: 0.44, h: 0.7, y: 0.26, ...UP, hood: 1 }], { deep: 0.1 });
        for (const u of [-0.92, -0.58, 0.58, 0.92]) c.lump(ST, 0.2, Y2 - Y1, 0.09, u, Y1).lump(ST, 0.26, 0.14, 0.13, u, Y2 - 0.16).lump(ST, 0.26, 0.1, 0.12, u, Y1);
        c.box(ST, 1.1, 0.07, 0.24, 0, Y1 - 0.02, 0.12); iron(c, 1.0, 0, Y1 + 0.05, 0.235); entab(c, end, 0, 0.1, 0.5);
        c.pediment(ST, 1.5, 0.36, 0.5, 0, Y3 + 0.02, 0.18, ST2, 0.07); c.box(ST, end, 0.75, 0.3, 0, Y3, -0.3);
      });
    }
    if (!main) return;
    // the great portico: six Doric columns, a pair at each end, over three gilt doors
    const PX = [-2.42, -1.875, -0.625, 0.625, 1.875, 2.42], P = 5.5;
    b.at(0, 0, 0.35, 0, (c) => {
      for (const q of [-1, 1]) { const x = q * (P + mid) / 4; c.jamb(ST, q * mid / 2, -1, 0, 0, Y3 + 0.6, q); c.wall(ST, (mid - P) / 2, 0, Y1, [{ u: 0, w: 0.26, h: 0.8, y: 0.7, glass: 'glassD' }], { x, rust: [0.2, STD], deep: 0.1 }).wall(ST, (mid - P) / 2, Y1, Y2 - Y1, [], { x }); }
      entab(c, mid, 0, 0.04, 0.6); c.box(ST, mid, 0.62, 0.9, 0, Y3, -0.7);
      c.at(0, 0, -0.1, 0, (e) => { // (the wall behind the columns: three tall windows, three square ones over them, medallions)
        e.wall(ST, P, Y1, 1.8, [-1.25, 0, 1.25].map((u) => ({ u, w: 0.5, h: 1.25, y: 0.3, ...UP, mh: 4, hood: 'ped', sill: true })), { deep: 0.12 }).wall(ST, P, Y1 + 1.8, Y2 - Y1 - 1.8, [-1.25, 0, 1.25].map((u) => ({ u, w: 0.46, h: 0.5, y: 0.22, ...UP })), { deep: 0.1 });
        for (const u of [-1.25, 0, 1.25]) iron(e, 0.62, u, Y1 + 0.06, 0.2);
      });
    });
    b.at(0, 0, 1.0, 0, (c) => {
      c.wall(ST, P, 0, Y1, [-1.25, 0, 1.25].map((u) => ({ u, w: 0.66, h: 1.3, y: 0.24, arch: true, glass: 'glassWarm', frame: 'gold', mv: 4, mh: 4, bar: 0.018, hood: 0.09, key: true, trim: ST })), { rust: [0.2, STD], deep: 0.24 });
      for (const q of [-1, 1]) c.jamb(ST, q * P / 2, -0.7, 0, 0, Y1, q);
      c.box(ST, P + 0.16, 0.12, 0.98, 0, Y1 - 0.12, -0.4); iron(c, P - 0.2, 0, Y1 + 0.02, 0.03);
      for (const x of PX) c.column(ST, 0.215, Y2 - Y1, x, Y1, -0.3, 'doric', { n: 16 });
      for (const q of [-1, 1]) c.box(ST, 0.86, Y2 - Y1, 0.1, q * 2.15, Y1, -0.72);
      entab(c, P + 0.1, 0, -0.02, 0.95);
      c.pediment(ST, P + 0.35, 1.2, 1.2, 0, Y3 + 0.1, -0.05, ST2, 0.13);
      if (!lite) { // (its field is carved: a garlanded shield, rays and scrolls, no figures)
        c.cyl(ST, 0.27, 0.3, 0.06, 12, 0, 0, 0, {}); const y = Y3 + 0.5; c.ball(ST, 0.26, 0, y + 0.04, -0.16, 1, 1.2, 0.4, 10);
        for (const q of [-1, 1]) { swag(c, ST, 0.7, q * 0.66, y - 0.12, -0.15, 0.07); swag(c, ST, 0.5, q * 1.35, y - 0.2, -0.15, 0.055); c.ball(ST, 0.1, q * 1.72, y - 0.24, -0.15, 1.6, 1, 0.5, 8); }
      }
      // the steps
      c.steps(0xd6d2c8, 4.6, 0.24, 0.8, 6, 0, 0, 0.34); for (const q of [-1, 1]) c.at(q * 2.62, 0.24, 0.5, 0, (e) => { e.cyl(IRON, 0.03, 0.06, 0.62, 8).ball('neonW', 0.09, 0, 0.7, 0, 1, 1, 1, 8).cyl('gold', 0.05, 0.05, 0.04, 8, 0, 0.58, 0); });
    });
    for (const [x, k] of [[-1.9, 'us'], [0, 'ca'], [1.9, 'sf']]) b.flag(k, x ? 1.7 : 2.3, x, Y3 + (x ? 0.62 : 0.6), -0.55, s === 1 ? 1.2 : 1.9, 1.1); // (three staffs behind the pediment)
    // a clipped hedge along the foot
    for (const q of [-1, 1]) b.box(0x54683c, (l - mid) / 2 - 0.3, 0.2, 0.22, q * (mid + (l - mid) / 2) / 2, 0, 0.55);
  });
  // the roofs: flat, with the skylights of its two light courts north and south of the dome
  a.lid(ROOF, rect(W - 1.1, D - 1.1), Y3 + 0.7); a.band(ST, rect(W - 1.1, D - 1.1), Y3, 0.72, 0.01);
  for (const q of [-1, 1]) { a.box(ST2, 6.4, 0.3, 4.6, 0, Y3 + 0.7, q * 7.9); a.hip('glassG', 6, 4.2, 0.75, 0, Y3 + 1.0, q * 7.9, 2.6); if (!lite) for (const x of [-5.6, 5.6]) a.box(ST2, 1.5, 0.45, 2.6, x, Y3 + 0.7, q * 8); }
  // under the dome a square with cut corners, a round base, sixteen columns, an attic with garlands
  const Q = 4.7, oct = [[-Q, Q - 1.3], [-Q + 1.3, Q], [Q - 1.3, Q], [Q, Q - 1.3], [Q, -Q + 1.3], [Q - 1.3, -Q], [-Q + 1.3, -Q], [-Q, -Q + 1.3]];
  a.prism(ST, oct, Y3 + 0.5, 1.25, { top: ST2 }); a.band(ST, oct, Y3 + 1.6, 0.15, 0.1);
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.box(ST, 1.5, 1.0, 1.5, x * 3.9, Y3 + 0.6, z * 3.9);
  const R = lite ? 24 : 48, B0 = 7.2, B1 = 8.45, C1 = 10.55, E1 = 11.15, A1 = 12.35;
  a.lathe(ST, [[4.4, B0 - 0.05], [4.4, B0 + 0.35], [4.28, B0 + 0.4], [4.28, B1 - 0.1], [4.42, B1 - 0.06], [4.42, B1], [3.2, B1]], R);
  if (!lite) around(a, 32, 4.29, (b, i) => b.box(i % 2 ? ST2 : ST, 0.5, 0.2, 0.06, 0, B0 + 0.55, 0));
  const N = 16, off = Math.PI / N, r0 = 3.42, side = 2 * r0 * Math.tan(Math.PI / N);
  around(a, N, r0, (b) => { b.wall(ST, side + 0.02, B1, C1 - B1, [{ u: 0, w: 0.56, h: 1.16, y: 0.4, glass: 'glassD', frame: 0x4a3f34, mv: 4, mh: 5, bar: 0.02, hood: 'ped', sill: true }], { deep: 0.14 }); b.balustrade(ST, 1.3, 0.24, 0, B1, 0.72, 0, 2); });
  around(a, N, 3.86, (b) => { // (a column to each corner, its piece of entablature, and an urn over it)
    b.box(ST, 0.42, 0.26, 0.5, 0, B1, -0.04).column(ST, 0.15, C1 - B1 - 0.26, 0, B1 + 0.26, 0, 'leaf', { n: 12 }); b.box(ST, 0.2, C1 - B1, 0.2, 0, B1, -0.36);
    b.box(ST, 0.42, 0.42, 0.62, 0, C1, -0.1).box(ST, 0.54, 0.14, 0.78, 0, C1 + 0.42, -0.08);
    if (!lite) b.box(ST, 0.24, 0.2, 0.24, 0, E1 - 0.04, 0).lathe(ST, [[0.05, 0], [0.12, 0.14], [0.13, 0.3], [0.07, 0.42], [0.1, 0.5], [0, 0.72]], 8, 0, E1 + 0.14, 0);
  }, off);
  a.lathe(ST, [[3.55, C1], [3.55, C1 + 0.4], [3.72, C1 + 0.44], [3.74, E1], [3.1, E1]], R); if (!lite) around(a, 48, 3.56, (b) => b.box(ST2, 0.24, 0.16, 0.05, 0, C1 + 0.14, 0));
  a.lathe(ST, [[3.26, E1], [3.26, A1 - 0.16], [3.42, A1 - 0.12], [3.42, A1 - 0.02], [3.05, A1]], R);
  around(a, N, 3.26, (b) => { b.box(ST, 0.34, A1 - E1 - 0.14, 0.24, 0, E1, 0.04); if (!lite) b.lathe(ST, [[0.08, 0], [0.11, 0.12], [0.05, 0.26], [0, 0.42]], 8, 0, A1 - 0.03, 0.05); }, off);
  around(a, N, 3.27, (b) => { swag(b, ST, 0.62, 0, E1 + 0.42, 0.04, 0.05); if (!lite) b.ball(ST, 0.09, 0, E1 + 0.72, 0.03, 1, 1, 0.5, 8); });
  // the dome: lead, with gilt ribs and rosettes; the gilt lantern and its spire
  const H = 3.06, dome = Array.from({ length: lite ? 7 : 12 }, (_, i, m = lite ? 6 : 11) => { const t = Math.asin(Math.min(1, (3.0 - 2.22 * i / m) / 3.0)); return i === 0 ? [3.0, 0] : [3.0 * Math.cos((Math.PI / 2 - Math.asin(0.78 / 3)) * i / m), H * Math.sin((Math.PI / 2 - Math.asin(0.78 / 3)) * i / m)]; });
  a.lathe(LEAD, dome, R, 0, A1, 0); a.lathe('gold', [[3.06, 0], [3.08, 0.05], [3.0, 0.08]], R, 0, A1, 0);
  a.ribs(LEAD, dome, N, 0.26, 0.05, 0, A1, 0, off); if (!lite) { a.ribs('gold', dome, N, 0.04, 0.075, 0, A1, 0, off - 0.045); a.ribs('gold', dome, N, 0.04, 0.075, 0, A1, 0, off + 0.045); } else a.ribs('gold', dome, N, 0.07, 0.07, 0, A1, 0, off);
  around(a, N, 0, (b) => { const t = 0.98; b.at(0, A1 + H * Math.sin(t), 3.0 * Math.cos(t), 0, (c) => { c.ball('gold', 0.14, 0, 0, 0.02, 1, 1.5, 0.7, lite ? 5 : 8); if (!lite) c.ball(0x2a2a2c, 0.07, 0, 0.06, 0.1, 1, 1, 0.5, 6); }); });
  const L0 = A1 + H * 0.965;
  a.cyl(LEAD, 0.9, 1.0, 0.16, 16, 0, L0 - 0.06, 0); a.lathe('gold', [[0.92, 0], [0.92, 0.05], [0.88, 0.05]], 16, 0, L0 + 0.22, 0); if (!lite) around(a, 16, 0.9, (b) => b.box('gold', 0.05, 0.16, 0.04, 0, L0 + 0.08, 0));
  a.cyl('gold', 0.42, 0.46, 1.1, 8, 0, L0 + 0.1, 0); around(a, 8, 0.42, (b) => b.pane(0x2c2a26, 0.17, 0.72, 0, L0 + 0.3, 0.02)); around(a, 8, 0.62, (b) => { b.box('gold', 0.16, 0.2, 0.2, 0, L0 + 0.08, 0).cyl('gold', 0.05, 0.06, 0.82, 6, 0, L0 + 0.28, 0).box('gold', 0.18, 0.14, 0.24, 0, L0 + 1.08, -0.02); if (!lite) b.lathe('gold', [[0.05, 0], [0.07, 0.1], [0, 0.34]], 6, 0, L0 + 1.22, 0); }, Math.PI / 8);
  a.cyl('gold', 0.6, 0.62, 0.1, 16, 0, L0 + 1.1, 0).lathe('gold', [[0.42, 0], [0.4, 0.3], [0.28, 0.42], [0.26, 0.6]], 8, 0, L0 + 1.2, 0).lathe(LEAD, [[0.2, 0], [0.05, 1.3]], 8, 0, L0 + 1.78, 0, { flat: true });
  if (!lite) around(a, 4, 0.24, (b) => b.lathe('gold', [[0.04, 0], [0.05, 0.1], [0, 0.4]], 6, 0, L0 + 1.7, 0));
  a.lathe('gold', [[0.07, 0], [0.08, 0.06], [0.03, 0.12], [0.05, 0.2], [0, 0.45]], 8, 0, 18.8 - 0.45, 0);
}


// ---- the Ferry Building, 1898: 201 m of arches, the clock tower 75 m. Front to Market Street (west), its back to the bay. The red
// letters stand on the ridge and are read from the bay: from the city they are seen from behind
const FG = 0xe6e6e1, FG2 = 0xd2d3cf, FS = 0xb9bab6, FROOF = 0x8b8f90;
function ferryBuilding(a) {
  const lite = a.lite, L = 40.3, X = 4.9, H = 3.02, V = Math.PI / 2, D = 0.8, WIN = { glass: 'glass', frame: 0x5a6468, bar: 0.02 };
  const cap = (b, w, x, y, z, k = 1) => { b.lump(FG, w, 0.16 * k, 0.05, x, y, z).lump(FG, w + 0.06, 0.1 * k, 0.16, x, y + 0.16 * k, z).lump(FG, w + 0.12, 0.08 * k, 0.24, x, y + 0.26 * k, z); if (!lite) { const n = Math.round(w / 0.24); for (let i = 0; i < n; i++) b.lump(FG2, 0.09, 0.07, 0.1, x - w / 2 + (i + 0.5) * w / n, y + 0.1 * k, z + 0.04); } };
  const wing = (b, w, n, x) => b.at(x, 0, 0, 0, (c) => { // (one arch over another, with flat piers between)
    c.wall(FG, w, -D, 1.4 + D, c.row(n, w, { w: w / n * 0.62, h: 1.16 + D, arch: true, ...WIN, glass: 'glassD', mv: 3, mh: 5, hood: 0.05 }), { deep: 0.16 });
    c.lump(FG, w, 0.12, 0.09, 0, 1.4 - 0.06);
    c.wall(FG, w, 1.4, H - 1.4, c.row(n, w, { w: w / n * 0.68, h: 1.16, y: 0.12, arch: true, ...WIN, mv: 3, mh: 4, hood: 0.07, trim: FG2 }), { deep: 0.2 });
    if (!lite) for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n; c.lump(FG, 0.15, 0.78, 0.05, u, 1.46).lump(FG, 0.3, 0.06, 0.08, u, 2.2); }
    cap(c, w, 0, H - 0.3, 0);
  });
  const end = (b, w, x, D = 0) => b.at(x, 0, 0.26, 0, (c) => { // (the pavilions at its ends: a great arch between paired columns, three windows over it)
    for (const s of [-1, 1]) c.jamb(FG, s * w / 2, -0.4, 0, -D, H + 0.12 + D, s);
    c.wall(FG, w, -D, 1.95 + D, [{ u: 0, w: 1.3, h: 1.6 + D, arch: true, ...WIN, glass: 'glassD', mv: 5, mh: 4, hood: 0.12, key: true }], { deep: 0.3 }).wall(FG, w, 1.95, H - 1.95, c.row(3, 1.5, { w: 0.3, h: 0.42, y: 0.18, ...WIN, sill: true }), { deep: 0.08 });
    for (const u of [-1.18, -0.86, 0.86, 1.18]) c.lump(FG, 0.24, 0.3 + D, 0.16, u, -D).column(FG, 0.1, H - 0.72, u, 0.3, 0.04, 'leaf', { half: true, n: 12 });
    cap(c, w, 0, H - 0.3, 0, 1.25); c.lump(FG, w, 0.3, 0.05, 0, H + 0.06);
  });
  const wings = (b, l, bay) => { for (const s of [-1, 1]) { end(b, 2.9, s * (l / 2 - 1.45), D); if (!bay) wing(b, (l - 8.1 - 5.8) / 2, 11, s * (8.1 / 2 + (l - 8.1 - 5.8) / 4)); } };
  a.at(-X, 0, 0, -V, (b) => {
    wings(b, L); for (const s of [-1, 1]) b.jamb(FG, s * L / 2, -0.95, 0.3, -D, D, s); // (its street side goes down to the pavement: the floor is that of the piers, D higher)
    b.at(0, 0, 0.36, 0, (c) => { // the middle: three great arches between pairs of columns, over the doors
      const w = 8.1, h = 3.42; for (const s of [-1, 1]) c.jamb(FG, s * w / 2, -0.5, 0, -D, h + 0.1 + D, s);
      c.wall(FG, w, -D, 1.4 + D, [-1.65, 0, 1.65].map((u) => ({ u, w: 1.16, h: 1.16 + D, ...WIN, glass: 'glassWarm', mv: 4, mh: 4 })).concat([-3.4, 3.4].map((u) => ({ u, w: 0.6, h: 1.05 + D, arch: true, ...WIN, glass: 'glassD', hood: 0.05 }))), { deep: 0.3 });
      c.lump(FG, w, 0.16, 0.12, 0, 1.38);
      c.wall(FG, w, 1.54, h - 1.54, [-1.65, 0, 1.65].map((u) => ({ u, w: 1.14, h: 1.06, y: 0.12, arch: true, ...WIN, mv: 5, mh: 4, hood: 0.1, key: true })).concat([-3.4, 3.4].flatMap((u) => [{ u: u - 0.24, w: 0.26, h: 0.6, y: 0.3, ...WIN, sill: true }, { u: u + 0.24, w: 0.26, h: 0.6, y: 0.3, ...WIN, sill: true }])), { deep: 0.2 });
      for (const q of [-2.48, -0.82, 0.82, 2.48]) for (const e of [-0.13, 0.13]) c.column(FG, 0.09, 1.32, q + e, 1.54, 0.07, 'leaf', { half: true, n: 12 });
      cap(c, w, 0, h - 0.46, 0.02, 1.3); c.lump(FG, w, 0.26, 0.06, 0, h - 0.06);
      for (const u of [-3.4, 3.4]) c.lump(FG, 1.3, 0.1, 0.06, u, h + 0.2);
      c.box(0x59605f, 5.0, 0.05, 0.62, 0, 1.24, 0.3); // (the glass and iron marquee over the doors)
    });
  });
  // toward the bay: two floors of glass under a line of great half-round windows
  a.at(X, 0, 0, V, (b) => {
    end(b, 2.9, -L / 2 + 1.45); end(b, 2.9, L / 2 - 1.45);
    const w = L - 5.8, n = 19;
    b.wall(FS, w, 0, 0.72, b.row(n, w, { w: 1.5, h: 0.62, ...WIN, glass: 'glassD', mv: 5, mh: 1, bar: 0.025 }), { deep: 0.1 }).lump(FG2, w, 0.1, 0.5, 0, 0.72).wall(FS, w, 0.82, 0.68, b.row(n, w, { w: 1.62, h: 0.56, y: 0.06, ...WIN, mv: 5, mh: 1, bar: 0.03 }), { deep: 0.07 }).lump(FG2, w, 0.08, 0.12, 0, 1.5);
    b.wall(FROOF, w, 1.58, H - 1.58, b.row(n, w, { w: 1.5, h: 0.92, y: 0.12, arch: 1, ...WIN, mv: 6, mh: 3, bar: 0.022, hood: 0.06, hoodc: FG2 }), { deep: 0.14 }); b.lump(FG2, w, 0.12, 0.14, 0, H - 0.12);
  });
  for (const s of [0, 1]) a.at(0, 0, s ? L / 2 : -L / 2, s ? 0 : Math.PI, (b) => { b.at(0, 0, 0, 0, (c) => { c.wall(FG, X * 2, 0, 1.4, c.row(5, X * 1.9, { w: 1.0, h: 1.12, arch: true, ...WIN, glass: 'glassD', mv: 3, mh: 3, hood: 0.06 }), { deep: 0.18 }).lump(FG, X * 2, 0.12, 0.09, 0, 1.34).wall(FG, X * 2, 1.4, H - 1.28, c.row(5, X * 1.9, { w: 1.05, h: 1.14, y: 0.14, arch: true, ...WIN, mv: 3, mh: 4, hood: 0.07 }), { deep: 0.18 }); cap(c, X * 2, 0, H - 0.18, 0); }); });
  // its roof: a low pitch the whole length, with the skylight of the nave along the ridge
  a.lid(0x9c9f9d, rect(X * 2, L), H + 0.02); a.box(FG, 0.1, 0.4, 8.1, -X - 0.3, H, 0); a.lid(0x9c9f9d, rect(1.6, 8.1, -X + 0.45, 0), H + 0.4);
  a.gable(FROOF, 8.4, 0.72, L - 0.8, 0, H + 0.02, 0, 0, FG2); a.gable('glassG', 2.6, 0.42, L - 6, 0, H + 0.62, 0, 0, FG2);
  if (!lite) for (let i = 0; i < 44; i++) a.gable(FG2, 2.68, 0.43, 0.06, 0, H + 0.63, -16.8 + i * 33.6 / 43);
  for (const [t, z] of [['PORT OF', 3.3], ['SAN FRANCISCO', -4.5]]) a.at(1.35, H + 0.95, z, V, (b) => { b.text('neon', t, 0.52, 0, 0.12, 0, 0.05, 0.16, true); const w = t.length * 0.44; b.box(0x50585a, w, 0.03, 0.04, 0, 0.06, -0.03).box(0x50585a, w, 0.03, 0.04, 0, 0.4, -0.05); for (let i = 0; i <= (lite ? 2 : 6); i++) b.box(0x50585a, 0.03, 0.7, 0.03, -w / 2 + w * i / (lite ? 2 : 6), -0.3, -0.06); });
  // the tower: shaft, dials 6.7 m across, belfry, two square stages and two round ones, a cupola and its flag
  const TX = -2.6, tw = 2.0, four = (y, r, fn) => { for (let i = 0; i < 4; i++) a.at(TX, y, 0, i * V, (b) => b.at(0, 0, r, 0, (c) => fn(c, i))); };
  const T = (c, w, y, h, top) => a.prism(c, rect(w, w, TX, 0), y, h, top ? { top } : {});
  four(H, tw / 2, (b) => {
    b.wall(FG, tw, 0, 3.8, [{ u: -0.5, w: 0.13, h: 0.34, y: 1.2, glass: 'glassD' }, { u: 0, w: 0.13, h: 0.4, y: 1.9, glass: 'glassD' }, { u: 0.5, w: 0.13, h: 0.34, y: 1.2, glass: 'glassD' }], { deep: 0.08 }).wall(FG, tw, 3.8, 9.1 - 3.8 - H, []);
    for (const s of [-1, 1]) b.lump(FG, 0.3, 9.0 - H, 0.06, s * 0.85, 0).lump(FG2, 0.05, 3.6, 0.03, s * 0.28, 0.1);
    b.clock(0.67, 0, 7.9 - H, 0.05, 0xd9d6c8, 0x1d2022, 'dial', 10.2);
  });
  T(FG, tw + 0.14, 9.1, 0.12, FG);
  four(9.22, tw / 2, (b) => { b.wall(FG, tw, 0, 0.3, [-0.62, -0.36, 0, 0.36, 0.62].map((u) => ({ u, w: 0.17, h: 0.17, y: 0.07, glass: 'glassD' })), { deep: 0.07 }); });
  a.cornice(FG, rect(tw, tw, TX, 0), 9.5, 0.32, 0.2, { dentils: lite ? 0 : 0.14 }); T(FG, tw + 0.5, 9.8, 0.05, FG);
  // (the belfry: four columns a side between the corner piers, open to the sky behind)
  T('lit', 1.2, 9.85, 1.35); for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) a.box(FG, 0.42, 1.36, 0.42, TX + x * 0.79, 9.85, z * 0.79);
  four(9.85, 0.86, (b) => { b.lump(FG, 1.2, 0.2, 0.1, 0, 0, -0.05); for (const u of [-0.42, -0.14, 0.14, 0.42]) b.column(FG, 0.062, 1.16, u, 0.2, 0, 'leaf', { n: 8 }); });
  T(FG, tw, 11.2, 0.2, FG); a.cornice(FG, rect(tw, tw, TX, 0), 11.4, 0.2, 0.14);
  T(FG, 1.86, 11.6, 0.2, FG); T(FG, 1.62, 11.8, 0.2, FG); for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) if (!lite) a.lathe(FG2, [[0.08, 0], [0.1, 0.1], [0.04, 0.24], [0, 0.4]], 8, TX + x * 0.84, 11.6, z * 0.84);
  T(FG, 1.36, 12.0, 0.14, FG); four(12.14, 0.62, (b) => b.wall(FG, 1.24, 0, 0.82, [-0.26, 0, 0.26].map((u) => ({ u, w: 0.17, h: 0.58, y: 0.12, glass: 'glassD' })), { deep: 0.1 })); a.cornice(FG, rect(1.24, 1.24, TX, 0), 12.94, 0.16, 0.12); T(FG, 1.3, 13.08, 0.04, FG);
  const n = lite ? 8 : 16, drum = (r, y, h, m, cr) => { a.cyl(FG2, r * 0.62, r * 0.62, h, n, TX, y, 0, { open: 1 }); for (let i = 0; i < m; i++) { const t = i / m * 6.2832; a.cyl(FG, cr * 0.86, cr, h, 6, TX + Math.sin(t) * r * 0.86, y, Math.cos(t) * r * 0.86, { open: 1 }); } a.lathe(FG, [[r * 0.8, h - 0.02], [r * 0.98, h], [r * 1.12, h + 0.07], [r * 1.12, h + 0.12], [r * 0.7, h + 0.14]], n, TX, y, 0); };
  a.cyl(FG, 0.5, 0.52, 0.16, n, TX, 13.1, 0); drum(0.46, 13.26, 0.62, lite ? 6 : 12, 0.042); a.cyl(FG, 0.34, 0.36, 0.12, n, TX, 14.0, 0); drum(0.33, 14.12, 0.42, lite ? 6 : 10, 0.03);
  a.lathe(0x7a5a48, [[0.29, 0], [0.27, 0.14], [0.17, 0.27], [0.05, 0.33], [0.04, 0.42], [0, 0.44]], n, TX, 14.64, 0);
  a.flag('us', 1.35, TX, 14.98, 0, 0.6, 1.5);
  // the flags along the front
  for (const [z, k] of [[-11.5, 'sf'], [-7.5, 0x2c5a8c], [-4.6, 'ca'], [4.6, 'us'], [7.5, 'sf'], [11.5, 0x2f7a58]]) a.flag(k, 1.5, -X + 0.2, H + 0.05, z, 0.6, 1.1);
}


// ---- the War Memorial pair of 1932 on Van Ness: seven arches and pairs of Doric columns over a rusticated arcade, mansards of lead.
// The Opera House has its stage behind, with the tall loft over it
const GR = 0xd6d5cf, GR2 = 0xc4c3bc, GRD = 0xa9a8a2, WIN = { glass: 'glass', frame: 0x3f4648, bar: 0.02 };
function warMemorial(a, o) {
  const lite = a.lite, { fx, back, core, wing, opera } = o, V = Math.PI / 2, Y1 = 1.9, Y2 = 4.0, Y3 = 4.6, Y4 = 5.05, p = 1.44, FW = 7 * p + 0.7, wx = fx - 1.25, bx = wx - 3.0;
  const ground = (b, w, n, x = 0, k = 0.78) => b.at(x, 0, 0, 0, (c) => c.wall(GR, w, 0, Y1, c.row(n, w, { w: k, h: 1.42, arch: true, ...WIN, glass: 'glassD', mv: 3, mh: 4, hood: 0.07, key: true }), { deep: 0.2, rust: [0.21, GRD] }).lump(GR, w, 0.12, 0.12, 0, Y1 - 0.08));
  a.at(fx, 0, 0, V, (b) => {
    ground(b, FW, 7);
    b.box(GR, FW, 0.08, 1.0, 0, Y1 - 0.02, -0.5).box(GR, FW, Y3 - Y2, 1.0, 0, Y2, -0.5); b.at(0, 0, -0.86, 0, (c) => c.wall(GR, FW, Y1, Y2 - Y1, c.row(7, 7 * p, { w: 0.86, h: 1.78, arch: true, ...WIN, mv: 3, mh: 5, hood: 0.08, key: true }), { deep: 0.2 }));
    for (let i = 0; i <= 7; i++) for (const e of [-0.17, 0.17]) b.column(GR, 0.125, Y2 - Y1, (i - 3.5) * p + e, Y1, -0.16, 'doric', { n: 12 });
    for (let i = 0; i < 7; i++) { b.lump(GR, 0.98, 0.09, 0.26, (i - 3) * p, Y1 - 0.02).balustrade(GR, 0.92, 0.26, (i - 3) * p, Y1 + 0.06, 0.18, 0, 1); if (!lite) for (const e of [-0.3, 0.3]) b.lump(GR, 0.12, 0.26, 0.16, (i - 3) * p + e, Y1 - 0.3); }
    if (!lite) for (let i = 0; i <= 7; i++) b.at((i - 3.5) * p, 0.95, 0.12, 0, (c) => c.limb(0x2f4a42, [0, -0.3, -0.1], [0, 0, 0], 0.02, 0.02, 4).cyl(0x2f4a42, 0.05, 0.02, 0.05, 6).cyl('neonW', 0.06, 0.05, 0.13, 6, 0, 0.05).cyl(0x2f4a42, 0.01, 0.07, 0.06, 6, 0, 0.18)); // (the iron lanterns between the doors)
    b.entab(GR, FW, 0, Y3 - 0.3, 0.32, 0.2, lite ? 0 : 0.16); for (const s of [-1, 1]) b.jamb(GR, s * FW / 2, -1.25, 0, 0, Y3, s);
    b.at(0, 0, -0.3, 0, (c) => c.wall(GR, FW, Y3, Y4 - Y3, c.row(7, 7 * p, { w: 0.42, h: 0.15, y: 0.16, glass: 'glassD' }), { deep: 0.06 }).lump(GR, FW, 0.08, 0.08, 0, Y4 - 0.08));
    b.flag('us', 2.2, 0, Y4 - 0.05, -0.5, 1.2, 1.2);
    // the wings on either side, set back, with one tall arch looking up and down the avenue
    for (const s of [-1, 1]) b.at(s * (wing + FW / 2) / 2, 0, -1.25, 0, (c) => { const w = wing - FW / 2; c.wall(GR, w, 0, Y1, [], { rust: [0.21, GRD] }).lump(GR, w, 0.12, 0.1, 0, Y1 - 0.08).wall(GR, w, Y1, 1.0, [{ u: 0, w: 0.24, h: 0.34, y: 0.4, ...WIN }]).wall(GR, w, Y1 + 1.0, Y4 - Y1 - 1.0, [{ u: 0, w: 0.24, h: 0.34, y: 0.3, ...WIN }]).entab(GR, w, 0, Y3 - 0.3, 0.32, 0.2, lite ? 0 : 0.16); });
  });
  for (const s of [-1, 1]) {
    const out = s > 0 ? 0 : Math.PI;
    a.at((wx + bx) / 2, 0, s * wing, out, (b) => { const w = wx - bx; ground(b, w, 1, 0, 0.9); for (const e of [-1, 1]) b.jamb(GR, e * w / 2, -(wing - core), 0, 0, Y4, e);
      b.wall(GR, w, Y1, Y4 - Y1, [{ u: 0, w: 1.0, h: 2.05, y: 0.3, arch: true, ...WIN, mv: 3, mh: 6, hood: 0.1, key: true, jamb: 0.1 }], { deep: 0.22 }).lump(GR, 1.4, 0.1, 0.26, 0, Y1 + 0.1).balustrade(GR, 1.3, 0.26, 0, Y1 + 0.2, 0.18, 0, 1.3).entab(GR, w, 0, Y3 - 0.3, 0.32, 0.2, lite ? 0 : 0.16); });
    a.at((bx + back) / 2, 0, s * core, out, (b) => { const w = bx - back, n = Math.round(w / 1.25); ground(b, w, n, 0, 0.56); b.wall(GR, w, Y1, Y3 - Y1, b.row(n, w, { w: 0.62, h: 1.62, y: 0.35, arch: true, ...WIN, mv: 2, mh: 5, hood: 0.07, sill: true }), { deep: 0.14 }).entab(GR, w, 0, Y3 - 0.3, 0.32, 0.18, lite ? 0 : 0.18).wall(GR, w, Y3, Y4 - Y3, b.row(n, w, { w: 0.4, h: 0.15, y: 0.16, glass: 'glassD' }), { deep: 0.06 }); });
  }
  const pl = [[back, core], [bx, core], [bx, wing], [wx, wing], [wx, FW / 2], [fx - 0.3, FW / 2], [fx - 0.3, -FW / 2], [wx, -FW / 2], [wx, -wing], [bx, -wing], [bx, -core], [back, -core]];
  a.lid(0x9b9992, pl, Y4 - 0.02);
  // the lead mansards, with their standing seams, and glass along the middle of the long one
  const mansard = (w, d, h, x, z, y = Y4 - 0.02, glass) => { a.hip(LEAD, w, d, h / 0.6, x, y, z, Math.abs(w - d) * 0.6, 0.6, glass ? 'glassG' : 0x9da0a0); if (!lite) for (const q of [-1, 1]) { const n = Math.round(Math.max(w, d) / 0.7); for (let i = 1; i < n; i++) { const t = -0.5 + i / n, inset = 0.6 * Math.min(w, d) / 2; if (w > d) a.limb(LEAD, [x + t * w * 0.86, y + 0.02, z + q * (d / 2 + 0.01)], [x + t * w * 0.78, y + h, z + q * (d / 2 - inset + 0.02)], 0.025, 0.02, 3); else a.limb(LEAD, [x + q * (w / 2 + 0.01), y + 0.02, z + t * d * 0.86], [x + q * (w / 2 - inset + 0.02), y + h, z + t * d * 0.78], 0.025, 0.02, 3); } } };
  mansard(3.4, FW - 0.8, 0.9, fx - 2.4, 0); for (const s of [-1, 1]) mansard(2.4, 1.7, 0.7, (wx + bx) / 2, s * (wing - 1.05));
  mansard(bx - back - 0.6, core * 2 - 1.4, opera ? 0.7 : 0.8, (bx + back) / 2 - 0.3, 0, Y4 - 0.02, !opera);
  if (opera) { // the stage house, and its loft
    a.block([[back - 3.4, 4.7], [back, 4.7], [back, -4.7], [back - 3.4, -4.7]], [{ k: 'rect', h: 1.9, n: 0, pitch: 1.5, w: 0.2, oh: 0.3, oy: 0.4, rust: [0.21, GRD], glass: 'glassD' }, { k: 'band', h: 0.1, out: 0.08 }, { k: 'rect', h: 1.3, f: 2, pitch: 1.5, w: 0.2, oh: 0.4, oy: 0.3, glass: 'glassD' }], { c: GR, para: 0.12 });
    a.block(rect(6.2, 9.2, back + 1.2, 0), [{ k: 'plain', h: 3.3 }, { k: 'band', h: 0.16, out: 0.12 }], { c: GR, y: Y4, para: 0 }); mansard(6.0, 9.0, 0.75, back + 1.2, 0, Y4 + 3.46);
  } else a.at(back, 0, 0, -V, (b) => b.front(core * 2, 0, [{ k: 'arch', h: Y1, pitch: 1.3, w: 0.42, oh: 0.7, oy: 0.1, rust: [0.21, GRD], glass: 'glassD' }, { k: 'band', h: 0.1, out: 0.08 }, { k: 'arch', h: 2.3, pitch: 1.3, w: 0.45, oh: 0.72, oy: 0.14, frame: 0x3f4648, mh: 5, hood: 0.06 }, { k: 'band', h: 0.3, out: 0.18, cor: 0.2 }, { k: 'plain', h: 0.45 }], { c: GR }));
}

// ---- the Asian Art Museum, the Main Library of 1917: rows of tall arches with bronze lattices, pairs of small windows in the attic,
// a crest of shells round its tiled roof; seven bays between Ionic columns over the doors on Larkin Street (west)
function asianArt(a) {
  const lite = a.lite, V = Math.PI / 2, LAT = { glass: 'glassD', frame: 0x8b8f86, bar: 0.022, mv: 4, mh: 7 }, R = [[-10.6, -5.3], [-10.6, 5.5], [8.0, 5.5], [8.0, 2.9], [10.6, 2.9], [10.6, -2.3], [2.6, -2.3], [2.6, -5.3]];
  const G = 1.5, A = 1.95, T = 0.8, Y0 = 0.3, y3 = Y0 + G + 0.12 + A + 0.1;
  a.box(GR2, 21.6, Y0, 11.3, -0.05, 0, 0.1);
  a.sides(R, (b, l, i) => {
    const west = i === 0, n = Math.max(1, Math.round(l / 1.32)), mid = 7 * 1.02, e = (l - mid) / 2;
    const bays = (w, m, x) => b.at(x, 0, 0, 0, (c) => {
      c.wall(GR, w, Y0, G, c.row(m, w, { w: 0.34, h: 0.66, y: 0.42, glass: 'glassD', frame: 0x3f4648, mh: 2 }), { deep: 0.12, rust: [0.25, GRD] }).lump(GR, w, 0.12, 0.1, 0, Y0 + G);
      c.wall(GR, w, Y0 + G + 0.12, A, c.row(m, w, { w: 0.74, h: 1.62, y: 0.16, arch: true, ...LAT, hood: 0.09, key: true, sill: true }), { deep: 0.2 }).lump(GR, w, 0.1, 0.1, 0, Y0 + G + 0.12 + A);
      c.wall(GR, w, y3, T, Array.from({ length: m * 2 }, (_, k) => ({ u: -w / 2 + w / m * (Math.floor(k / 2) + 0.5) + (k % 2 ? 0.17 : -0.17), w: 0.18, h: 0.32, y: 0.24, glass: 'glassD' })), { deep: 0.08 });
      if (!lite) for (let k = 0; k <= m; k++) c.lump(GR2, 0.16, A - 0.1, 0.035, -w / 2 + w * k / m, Y0 + G + 0.12);
    });
    if (l < 1.5) b.wall(GR, l, 0, y3 + T); else if (!west) bays(l, n, 0); else {
      bays(e, 1, -(l - e) / 2); bays(e, 1, (l - e) / 2);
      b.wall(GR, mid, Y0, G, [-1.02, 0, 1.02].map((u) => ({ u, w: 0.6, h: 1.12, y: 0, arch: false, glass: 'glassWarm', frame: 'bronze', mv: 2, mh: 3, hood: 'ped' })).concat([-3, -2, 2, 3].map((u) => ({ u: u * 1.02, w: 0.36, h: 0.66, y: 0.42, glass: 'glassD', frame: 0x3f4648 }))), { deep: 0.2, rust: [0.25, GRD] }).lump(GR, mid + 0.2, 0.14, 0.3, 0, Y0 + G - 0.02);
      b.at(0, 0, -0.12, 0, (c) => c.wall(GR, mid, Y0 + G + 0.12, A, c.row(7, mid, { w: 0.68, h: 1.66, y: 0.12, arch: true, ...LAT, hood: 0.07 }), { deep: 0.16 }));
      for (let k = 0; k <= 7; k++) b.column(GR, 0.115, A, -mid / 2 + k * 1.02, Y0 + G + 0.12, 0.06, 'ionic', { n: 12 });
      b.box(GR, mid + 0.2, 0.24, 0.42, 0, y3 - 0.1, 0.02).wall(GR, mid, y3, T, []); b.text(GRD, 'ASIAN ART MUSEUM', 0.2, 0, y3 + 0.32, 0.012, 0.02);
      b.steps(GR2, mid, Y0, 0.8, 4, 0, 0.1, 0.5);
    }
    b.entab(GR, l, 0, y3 + T - 0.06, 0.3, 0.26, lite ? 0 : 0.2);
    if (!lite) { const m = Math.round(l / 0.3); for (let k = 0; k < m; k++) b.lump(GR2, 0.13, 0.13, 0.06, -l / 2 + (k + 0.5) * l / m, y3 + T + 0.24, 0.2); } // (the crest of shells along the gutter)
  });
  const y = y3 + T + 0.2, TILE = 0x8f7a68; a.lid(ROOF, R, y);
  a.hip(TILE, 5.4, 11.0, 0.62, -7.9, y, 0.1, 5.6, 0.85, 0x9b9a92).hip(TILE, 13.2, 4.6, 0.55, 1.4, y, 3.1, 8.6, 0.85, 0x9b9a92).hip('glassG', 9, 2.4, 0.4, 3.2, y, -0.6, 6);
}

// ---- Bill Graham Civic Auditorium, 1915: three great arches between pairs of piers, a tower at either end, low wings; staffs on the
// roof, two over each cartouche; the long flat marquee; the hall's eight-sided roof behind. Front to the plaza (north)
function billGraham(a) {
  const lite = a.lite, c = 0xd3d0c8, c2 = 0xbfbcb3, cd = 0xa29f96, B = 1.4, X = [-3.43, 0, 3.43], WG = { glass: 'glass', frame: 0x6a4a3a, bar: 0.026 };
  const small = (b, w, n, x, top) => b.at(x, 0, 0, 0, (d) => { // (the wings, and the walls round the sides)
    d.wall(c, w, 0, B, d.row(n, w, { w: 0.42, h: 0.82, arch: true, ...WG, glass: 'glassD', key: true }), { deep: 0.16, rust: [0.2, cd] }).lump(c, w, 0.1, 0.09, 0, B).wall(c, w, B + 0.1, 1.5, d.row(n, w, { w: 0.4, h: 0.72, y: 0.36, ...WG, mh: 3, hood: 'seg', sill: true }), { deep: 0.1 }).wall(c, w, B + 1.6, top - B - 1.6, d.row(n, w, { w: 0.3, h: 0.36, y: 0.24, ...WG, sill: true }), { deep: 0.08 }).entab(c, w, 0, top - 0.32, 0.32, 0.22, lite ? 0 : 0.2);
  });
  a.at(0, 0, -7.3, Math.PI, (b) => {
    for (const s of [-1, 1]) {
      small(b, 3.8, 3, s * 10.5, 4.3); b.at(s * 10.5, 0, 0, 0, (d) => d.wall(c, 3.8, 4.3, 0.3, []));
      b.at(s * 7.45, 0, 0.6, 0, (d) => { const w = 2.3; // the towers
        for (const e of [-1, 1]) d.jamb(c, e * w / 2, -0.9, 0, 0, 5.5, e);
        d.wall(c, w, 0, B, [{ u: 0, w: 0.56, h: 0.95, ...WG, glass: 'glassD' }], { deep: 0.14, rust: [0.2, cd] }).lump(c, w, 0.12, 0.12, 0, B).wall(c, w, B + 0.12, 1.4, [{ u: 0, w: 0.42, h: 0.78, y: 0.36, ...WG, mh: 3, hood: 'seg', sill: true }], { deep: 0.12 }).wall(c, w, B + 1.52, 1.38, [{ u: 0, w: 0.3, h: 0.42, y: 0.4, ...WG, sill: true }], { deep: 0.1 });
        for (const u of [-0.94, -0.6, 0.6, 0.94]) d.lump(c, 0.26, 0.36, 0.2, u, B + 0.12).column(c, 0.1, 2.36, u, B + 0.48, 0.08, 'leaf', { half: true, n: 12 });
        d.entab(c, w, 0, 4.1, 0.38, 0.28, lite ? 0 : 0.2).wall(c, w, 4.48, 1.0, []).entab(c, w, 0, 5.3, 0.2, 0.1);
        d.cyl(c, 0.34, 0.36, 0.01, 14, 0, 0, 0, { open: 1 }); d.at(0, 4.98, 0.02, 0, (e) => { e.ball(c2, 0.3, 0, 0, 0, 1, 1.15, 0.45, lite ? 6 : 12); if (!lite) { for (const q of [-1, 1]) { e.ball(c, 0.13, q * 0.42, -0.1, 0.02, 1.4, 1, 0.5, 8); e.limb(c, [q * 0.3, 0.32, 0.02], [q * 0.62, -0.16, 0.02], 0.05, 0.03, 5); } e.ball(c, 0.12, 0, 0.42, 0.02, 1.2, 1, 0.6, 8); } });
      });
    }
    b.at(0, 0, 0.35, 0, (d) => { const w = 12.6;
      d.wall(c, w, 0, B, X.map((u) => ({ u, w: 1.7, h: 0.86, glass: 'glassWarm', frame: 'bronze', mv: 6, mh: 2 })).concat([-5.6, -1.72, 1.72, 5.6].map((u) => ({ u, w: 0.3, h: 0.5, y: 0.4, ...WG, glass: 'glassD' }))), { deep: 0.16, rust: [0.2, cd] });
      d.wall(c, w, B, 2.75, X.map((u) => ({ u, w: 1.66, h: 2.08, arch: true, ...WG, mv: 5, mh: 7, trim: c2, deep: 0.36 })), { deep: 0.3 });
      for (const u of X) d.archivolt(c, 0.83, 0.34, u, B + 1.25, 0.04).archivolt(c2, 1.17, 0.06, u, B + 1.25, 0.07).lump(c, 0.26, 0.4, 0.16, u, B + 2.06);
      for (const u of [-5.3, -1.72, 1.72, 5.3]) { // the pairs of piers, a cartouche and two staffs over each
        d.lump(c, 1.16, 0.5, 0.16, u, B); for (const e of [-0.36, 0.36]) d.lump(c, 0.3, 2.0, 0.13, u + e, B + 0.5).lump(c, 0.38, 0.14, 0.2, u + e, B + 2.36).lump(c, 0.36, 0.1, 0.18, u + e, B + 0.5);
        d.lump(c, 1.2, 0.72, 0.16, u, 4.5); d.at(u, 4.86, 0.16, 0, (e) => { e.ball(c2, 0.23, 0, 0, 0, 1, 1, 0.5, lite ? 6 : 12); if (!lite) for (const q of [-1, 1]) e.ball(c, 0.12, q * 0.34, -0.06, 0, 1.3, 1.2, 0.5, 7); });
        for (const e of [-0.42, 0.42]) { d.limb(0x6f9184, [u + e, 5.05, 0], [u + e, 8.6, 0], 0.035, 0.014, 6).ball('gold', 0.045, u + e, 8.6, 0, 1, 1, 1, 6); if (!lite) d.cyl(0x6f9184, 0.05, 0.08, 0.26, 6, u + e, 5.05, 0); }
      }
      d.entab(c, w, 0, 4.12, 0.38, 0.28, lite ? 0 : 0.2).wall(c, w, 4.5, 0.86, []).entab(c, w, 0, 5.2, 0.18, 0.12); d.text(cd, 'EXPOSITION AUDITORIUM', 0.2, 0, 4.74, 0.012, 0.015);
      // the marquee: bronze and glass, lit from under
      d.box(0x7f8266, 12.8, 0.14, 1.15, 0, 1.2, 0.58).box('gold', 12.8, 0.03, 1.17, 0, 1.33, 0.58); d.face('neonW', [-6.2, 1.196, 1.05], [-6.2, 1.196, 0.15], [6.2, 1.196, 0.15], [6.2, 1.196, 1.05]); for (let i = 0; i < (lite ? 5 : 10); i++) d.limb(0x7f8266, [-6 + i * 12 / (lite ? 4 : 9), 1.34, 1.05], [-6 + i * 12 / (lite ? 4 : 9), 2.0, 0.02], 0.014, 0.014, 4);
    });
  });
  for (const s of [-1, 1]) a.at(s * 12.4, 0, 0.1, s * Math.PI / 2, (b) => { small(b, 14.8, 10, 0, 4.3); b.wall(c, 14.8, 4.3, 0.3, []); b.at(0, 0, 0.3, 0, (d) => { d.wall(c, 5.2, 0, 4.6, [{ u: 0, w: 1.7, h: 2.6, y: 0.9, arch: true, ...WG, mv: 5, mh: 6, hood: 0.2, key: true }], { deep: 0.3 }).entab(c, 5.2, 0, 4.28, 0.34, 0.2, lite ? 0 : 0.2); for (const e of [-1, 1]) d.jamb(c, e * 2.6, -0.3, 0, 0, 4.6, e); }); });
  a.at(0, 0, 7.5, 0, (b) => b.front(24.8, 0, [{ k: 'rect', h: 1.5, pitch: 1.5, w: 0.3, oh: 0.6, oy: 0.1, glass: 'glassD' }, { k: 'rect', h: 1.4, f: 2, pitch: 1.5, w: 0.32, oh: 0.5, oy: 0.25 }, { k: 'plain', h: 0.3 }], { c: c2 }));
  a.lid(ROOF, rect(24.8, 14.8, 0, 0.1), 4.5); a.box(c2, 12.4, 0.95, 1.4, 0, 4.4, -6.7);
  const oct = oval(6.5, 6.5, 8, 0.2, 0.9, Math.PI / 8, Math.PI / 8 + Math.PI * 2 - 1e-9).slice(0, 8);
  a.block(oct, [{ k: 'rect', h: 1.5, pitch: 1.1, w: 0.6, oh: 0.45, oy: 0.35, glass: 'glass' }, { k: 'band', h: 0.12, out: 0.12 }], { c: c2, y: 4.4, roof: null }); a.lathe(0x8f9a94, [[6.6, 0], [2.2, 1.25], [2.2, 1.45], [0, 1.95]], 8, 0.2, 6.0, 0.9, { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + Math.PI * 2 });
}

// ---- the Old Mint, 1874: grey sandstone on a granite basement, six Doric columns and a pediment up a broad flight of steps, two
// chimneys. Front to 5th Street, which is its north side here
function oldMint(a) {
  const lite = a.lite, c = 0xc3beb0, c2 = 0xb0aca0, g = 0x9c9a95, Y0 = 0.72, H = 2.0, YC = Y0 + H, W = { glass: 'glass', frame: 0x4a4a46, mv: 2, mh: 2, sill: true };
  const R = [[-6.7, -5.4], [-6.7, -2.8], [-6.2, -2.8], [-6.2, 2.3], [-6.7, 2.3], [-6.7, 4.8], [6.7, 4.8], [6.7, 2.9], [6.0, 2.9], [6.0, -2.6], [6.7, -2.6], [6.7, -5.0], [4.2, -5.0], [4.2, -4.3], [2.6, -4.3], [-1.8, -4.3], [-4.0, -4.3], [-4.0, -5.4]];
  a.sides(R, (b, l) => {
    if (l < 1) { b.wall(g, l, 0, Y0).wall(c, l, Y0, H + 0.5); return; }
    const n = Math.max(1, Math.round(l / 1.0)), mid = Math.abs(l - 4.4) < 0.01;
    b.wall(g, l, 0, Y0, mid ? [] : b.row(n, l, { w: 0.28, h: 0.26, y: 0.26, glass: 'glassD' }), { deep: 0.1, rust: [0.24, 0x7f7d79] }).lump(g, l, 0.07, 0.05, 0, Y0 - 0.07);
    if (mid) b.wall(c, l, Y0, 1.1, [{ u: 0, w: 0.56, h: 0.95, glass: 'glassWarm', frame: 'bronze', mh: 3, hood: 1 }].concat([-1.6, -0.85, 0.85, 1.6].map((u) => ({ u, w: 0.34, h: 0.7, y: 0.2, ...W }))), { deep: 0.12 }).wall(c, l, Y0 + 1.1, H - 1.1, b.row(5, 4.0, { w: 0.32, h: 0.52, y: 0.14, ...W }), { deep: 0.1 }); else b.wall(c, l, Y0, 1.1, b.row(n, l, { w: 0.36, h: 0.72, y: 0.2, ...W, hood: 1 }), { deep: 0.1 }).wall(c, l, Y0 + 1.1, H - 1.1, b.row(n, l, { w: 0.34, h: 0.52, y: 0.14, ...W }), { deep: 0.1 });
    for (const e of [-1, 1]) if (!mid) b.lump(c2, 0.2, H, 0.05, e * (l / 2 - 0.1), Y0);
    b.entab(c, l, 0, YC, 0.34, 0.22, lite ? 0 : 0.2).wall(c, l, YC + 0.34, 0.16, []);
  });
  a.lid(0x8f8d88, R, YC + 0.4); a.court(rect(3.4, 3.0, -0.2, 0.8), (b, l) => b.wall(c2, l, YC + 0.4, 0.3, [])); a.box('glassG', 3.4, 0.24, 3.0, -0.2, YC + 0.4, 0.8);
  a.at(0.4, 0, -4.3, Math.PI, (b) => { // the portico
    const w = 4.3, D = 1.15; b.box(g, w + 0.3, Y0, D + 0.1, 0, 0, D / 2);
    for (let i = 0; i < 6; i++) b.column(c, 0.165, H, -1.85 + i * 0.74, Y0, D - 0.12, 'doric', { n: 16 }); for (const s of [-1, 1]) b.column(c, 0.15, H, s * 1.85, Y0, 0.14, 'doric', { half: true, n: 12 });
    b.box(c, w, 0.3, D + 0.16, 0, YC, D / 2).box(c, w + 0.24, 0.1, D + 0.4, 0, YC + 0.3, D / 2); if (!lite) for (let i = 0; i < 16; i++) b.lump(c2, 0.12, 0.16, 0.03, -2 + i * 4 / 15, YC + 0.08, D + 0.08);
    b.pediment(c, w + 0.2, 0.74, D + 0.3, 0, YC + 0.42, D + 0.12, c2, 0.11); b.gable(0x8f8d88, w + 0.3, 0.76, 2.6, 0, YC + 0.42, -0.5, 0, c);
    b.steps(g, 2.9, Y0, 1.35, 9, 0, D, 0.42); for (const s of [-1, 1]) b.at(s * 1.66, Y0, D + 0.25, 0, (d) => { d.cyl(0x26302c, 0.03, 0.06, 0.55, 6); for (const e of [-0.09, 0.09]) d.ball('neonW', 0.055, e, 0.56, 0, 1, 1, 1, 6); d.ball('neonW', 0.055, 0, 0.66, 0, 1, 1, 1, 6); });
  });
  for (const x of [-1.9, 1.3]) { a.box(c, 0.7, 1.15, 0.7, x, YC + 0.3, 2.4); a.box(c2, 0.84, 0.1, 0.84, x, YC + 1.45, 2.4).box(c, 0.6, 0.22, 0.6, x, YC + 1.55, 2.4).box(c2, 0.8, 0.09, 0.8, x, YC + 1.77, 2.4); } // the stacks
  a.flag('us', 1.6, 0.4, YC + 0.9, -3.0, 0.9);
}

export const CIVIC = {
  sf_city_hall: { draw: cityHall }, ferry_building: { draw: ferryBuilding, stone: 0xdcdcd6 },
  war_memorial_opera_house: { draw: (a) => warMemorial(a, { fx: 10.0, back: -7.0, core: 5.5, wing: 7.2, opera: true }), stone: GR }, war_memorial_veterans_building: { draw: (a) => warMemorial(a, { fx: 8.0, back: -8.2, core: 5.0, wing: 6.6 }), stone: GR },
  asian_art_museum: { draw: asianArt, stone: GR }, bill_graham_civic_auditorium: { draw: billGraham, stone: GR }, old_mint: { draw: oldMint, stone: 0xb8b3a5 },
};
