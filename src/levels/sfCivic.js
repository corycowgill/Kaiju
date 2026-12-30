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
  const lite = a.lite, L = 40.3, X = 4.9, H = 3.02, V = Math.PI / 2, WIN = { glass: 'glass', frame: 0x5a6468, bar: 0.02 };
  const cap = (b, w, x, y, z, k = 1) => { b.lump(FG, w, 0.16 * k, 0.05, x, y, z).lump(FG, w + 0.06, 0.1 * k, 0.16, x, y + 0.16 * k, z).lump(FG, w + 0.12, 0.08 * k, 0.24, x, y + 0.26 * k, z); if (!lite) { const n = Math.round(w / 0.24); for (let i = 0; i < n; i++) b.lump(FG2, 0.09, 0.07, 0.1, x - w / 2 + (i + 0.5) * w / n, y + 0.1 * k, z + 0.04); } };
  const wing = (b, w, n, x) => b.at(x, 0, 0, 0, (c) => { // (one arch over another, with flat piers between)
    c.wall(FG, w, 0, 1.4, c.row(n, w, { w: w / n * 0.62, h: 1.16, arch: true, ...WIN, glass: 'glassD', mv: 3, mh: 3, hood: 0.05 }), { deep: 0.16 });
    c.lump(FG, w, 0.12, 0.09, 0, 1.4 - 0.06);
    c.wall(FG, w, 1.4, H - 1.4, c.row(n, w, { w: w / n * 0.68, h: 1.16, y: 0.12, arch: true, ...WIN, mv: 3, mh: 4, hood: 0.07, trim: FG2 }), { deep: 0.2 });
    if (!lite) for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n; c.lump(FG, 0.15, 0.78, 0.05, u, 1.46).lump(FG, 0.3, 0.06, 0.08, u, 2.2); }
    cap(c, w, 0, H - 0.3, 0);
  });
  const end = (b, w, x) => b.at(x, 0, 0.26, 0, (c) => { // (the pavilions at its ends: a great arch between paired columns, three windows over it)
    for (const s of [-1, 1]) c.jamb(FG, s * w / 2, -0.4, 0, 0, H + 0.12, s);
    c.wall(FG, w, 0, 1.95, [{ u: 0, w: 1.3, h: 1.6, arch: true, ...WIN, glass: 'glassD', mv: 5, mh: 4, hood: 0.12, key: true }], { deep: 0.3 }).wall(FG, w, 1.95, H - 1.95, c.row(3, 1.5, { w: 0.3, h: 0.42, y: 0.18, ...WIN, sill: true }), { deep: 0.08 });
    for (const u of [-1.18, -0.86, 0.86, 1.18]) c.lump(FG, 0.24, 0.3, 0.16, u, 0).column(FG, 0.1, H - 0.72, u, 0.3, 0.04, 'leaf', { half: true, n: 12 });
    cap(c, w, 0, H - 0.3, 0, 1.25); c.lump(FG, w, 0.3, 0.05, 0, H + 0.06);
  });
  const wings = (b, l, bay) => { for (const s of [-1, 1]) { end(b, 2.9, s * (l / 2 - 1.45)); if (!bay) wing(b, (l - 8.1 - 5.8) / 2, 11, s * (8.1 / 2 + (l - 8.1 - 5.8) / 4)); } };
  a.at(-X, 0, 0, -V, (b) => {
    wings(b, L);
    b.at(0, 0, 0.36, 0, (c) => { // the middle: three great arches between pairs of columns, over the doors
      const w = 8.1, h = 3.42; for (const s of [-1, 1]) c.jamb(FG, s * w / 2, -0.5, 0, 0, h + 0.1, s);
      c.wall(FG, w, 0, 1.4, [-1.65, 0, 1.65].map((u) => ({ u, w: 1.16, h: 1.16, ...WIN, glass: 'glassWarm', mv: 4, mh: 3 })).concat([-3.4, 3.4].map((u) => ({ u, w: 0.6, h: 1.05, arch: true, ...WIN, glass: 'glassD', hood: 0.05 }))), { deep: 0.3 });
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

export const CIVIC = { sf_city_hall: { draw: cityHall }, ferry_building: { draw: ferryBuilding, stone: 0xdcdcd6 } };
