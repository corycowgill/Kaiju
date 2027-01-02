// The streets of every city, laid by one hand. Each city had its own copy of this, and every copy ran a pavement, a kerb and a
// centre line down each stretch of avenue without asking what else ran there: across the mouths of the side streets, over the
// lanes of the avenue's other carriageway, in an X where two avenues met at a slant.
//
// The rule now is the map maker's: every street's pavement goes down first, then every kerb, then every carriageway. So
// whatever pavement one street lays across another lies under that one's asphalt, at any angle, and what is left showing is
// the edge of the streets taken together. (The ground's textures are laid by world position, chicagoMaterials.js: two
// carriageways at one height over one another are the same picture.) Paint is the one thing that is measured: a line
// is drawn where its own street runs clear of the others, and two carriageways side by side are marked as one street.
import * as THREE from 'three';
import { LEVEL_KIT as LK } from './chicago.js';

const KERB = 0.14;
// (over the parks at 0.03 and the paths at 0.04, up to the asphalt's 0.05 that everything on the road is measured from)
const Y_FREEWAY = 0.036, Y_WALK = 0.041, Y_KERB = 0.0455, Y_ROAD = 0.05, Y_TINT = 0.061, Y_LINE = 0.07, Y_ZEBRA = 0.075;
const TWIN = Math.cos(Math.PI / 10), SLANT = Math.cos(Math.PI * 0.2); // within 18 degrees: beside each other; within 36: running into each other
const _key = (p) => Math.round(p[0] * 5) + ':' + Math.round(p[1] * 5);
// (coloured lanes, over the asphalt's own picture: worn red for the buses, green for bicycles)
const LANE = { red: [4.6, 1.35, 1.0], green: [1.35, 2.9, 1.55] };
// (the letters painted on them, as bars in a box one wide and one high: [x0, y0, x1, y1])
const PAINTED = { B: [[0, 0, 0, 1], [0, 1, 0.8, 0.95], [0.8, 0.95, 0.8, 0.55], [0, 0.5, 0.95, 0.5], [0.95, 0.5, 0.95, 0.05], [0, 0, 0.95, 0]], U: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1]], S: [[1, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [1, 0, 0, 0]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], L: [[0, 1, 0, 0], [0, 0, 1, 0]], Y: [[0, 1, 0.5, 0.5], [1, 1, 0.5, 0.5], [0.5, 0.5, 0.5, 0]] };
const _hash = (cx, cz) => cx * 73856093 ^ cz * 19349663;

/** Ways that only meet each other end to end (the map cuts a street wherever its name or its lanes change) as one line, so
 *  that its edges are mitred at the bend and its dashes run on: [{ pts, hw, ave, free, road }]. */
export function chainRoads(roads) {
  const ends = new Map(), inner = new Set();
  for (const r of roads) {
    const n = r.points.length;
    for (const at of [0, 1]) { const k = _key(r.points[at ? n - 1 : 0]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([r, at]); }
    for (let i = 1; i < n - 1; i++) inner.add(_key(r.points[i]));
  }
  const used = new Set(), out = [];
  const like = (a, b) => a.kind === b.kind && !!a.expressway === !!b.expressway && Math.abs(a.width - b.width) < 0.3 && (a.look?.key || '') === (b.look?.key || '');
  // (rule.key: what is marked at its left and at its right, along its points)
  const alike = (a, b, on) => { const p = a.rule?.key, q = b.rule?.key; return !p && !q || (!!p && !!q && p[on ? 0 : 1] === q[0] && p[on ? 1 : 0] === q[1]); };
  for (const r of roads) {
    if (used.has(r)) continue;
    used.add(r);
    let pts = r.points.slice(); const ways = [r];
    for (const way of [1, 0]) { // on from the last point, then back from the first
      for (let guard = 0; guard < 400; guard++) {
        const p = way ? pts[pts.length - 1] : pts[0], k = _key(p), e = ends.get(k);
        if (!e || e.length !== 2 || inner.has(k)) break;
        const next = e.find(([q]) => !used.has(q));
        if (!next || !like(next[0], r) || (r.look?.way && next[1] !== (way ? 0 : 1)) || (next[0].way || 0) * (next[1] === (way ? 0 : 1) ? 1 : -1) !== (r.way || 0) || !alike(next[0], r, next[1] === (way ? 0 : 1))) break; // (a one-way street runs on one way; way: 1 as its points run, -1 against them)
        used.add(next[0]); ways.push(next[0]);
        const q = next[1] === (way ? 0 : 1) ? next[0].points : next[0].points.slice().reverse();
        pts = way ? [...pts, ...q.slice(1)] : [...q.slice(0, -1), ...pts];
      }
    }
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.02);
    if (pts.length < 2) continue;
    out.push({ id: out.length, pts, hw: r.width / 2, kind: r.kind, free: !!r.expressway, ave: !r.expressway && r.kind !== 'minor' && r.kind !== 'alley', road: r, roads: ways });
  }
  return out;
}

/** The chains' pieces in cells, for the two questions asked along every street: what runs beside it, what runs across it. */
class Pieces {
  constructor(chains, reach, decks = null) {
    this.C = 12; this.cells = new Map();
    for (const c of chains) for (let pts = decks && decks.carries(c) ? _resample(c.pts, 3) : c.pts, i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az) || 1e-6, T = c.hw + reach;
      const s = { c, ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, h: decks ? decks.under(c, (ax + bx) / 2, (az + bz) / 2)?.h || 0 : 0 };
      const x0 = Math.floor((Math.min(ax, bx) - T) / this.C), x1 = Math.floor((Math.max(ax, bx) + T) / this.C);
      const z0 = Math.floor((Math.min(az, bz) - T) / this.C), z1 = Math.floor((Math.max(az, bz) + T) / this.C);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = _hash(cx, cz); let l = this.cells.get(k);
        if (!l) this.cells.set(k, l = []);
        l.push(s);
      }
    }
  }
  near(x, z) { return this.cells.get(_hash(Math.floor(x / this.C), Math.floor(z / this.C))) || _none; }
}
const _none = [];
const PIX = { B: [6, 5, 6, 5, 6], U: [5, 5, 5, 5, 7], S: [7, 4, 7, 1, 7], O: [7, 5, 5, 5, 7], N: [7, 5, 5, 5, 5], L: [4, 4, 4, 4, 7], Y: [5, 5, 2, 2, 2] };

/** pts cut into pieces of about `step`, the corners kept. */
function _resample(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 1; j <= k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  return out;
}
/** pts without the points that lie on the line between their neighbours. */
function _straighten(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1], p = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l > 0.012) out.push(p);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** pts carried on by `by` past both ends. */
function _grow(pts, by) {
  const n = pts.length, on = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / l * by, b[1] + (b[1] - a[1]) / l * by]; };
  return [on(pts[1], pts[0]), ...pts.slice(1, -1), on(pts[n - 2], pts[n - 1])];
}

/**
 * Lays the streets and their paint into the level's batches.
 * o: K (city.js CITY_KIT), scene, roads ([{ kind, expressway, width, points }]), addBatch(geometry, material, shadow), swMat, asphalt,
 * M (LEVEL_KIT.mats()), swTile, sw (how wide a pavement), majorW (from here up an avenue has a double centre line and lanes),
 * paved(x, z) (optional: closed to cars, laid with paving and left unmarked), freeways ('dressed' | 'plain' | 'none'),
 * median(road, points) (optional: true if a planted strip or a barrier will stand along these; only its edges are painted then),
 * A road may have a look of its own (road.look, sfStreets.js): { key (roads of one look run on into each other), way (1: one way, as
 * its points run), bus ('b' a red lane at the kerb, 'c' two down the middle), bike ('k' a lane, 'g' a green one), mid (a side street
 * with a line down it), bare (its lines are drawn by whoever gave it the look) }. Without one it is marked as it always was.
 * decks (optional, bridges.js: what lies on a bridge is laid at its height and handed over to it; with the chains it was made from),
 * walk, bar, bend (how long a crossing, how far apart its bars, how far a corner is cut back), tint (the asphalt with vertex colours: coloured lanes), wear (patches, plates and manholes on the streets with a rule).
 * guides (from this length on, a street's way over a junction is dashed on: 0 none).
 * A road with a `rule` is marked by it: { lo, hi (where its traffic runs, right of the way it goes), n lanes, bus (of them, at the right),
 * walk ('edge' or 'all': brick along the kerb or all over, of the option walks { brick, green }), kerb (how far from its middle the kerb comes in before the houses: a pavement is laid on what is left), tracks ([{ o (its middle, right of the road's points), w, two (both ways in it), way, posts, green (at its ends only) }]: cycle lanes anywhere across it), open (no line down the middle), loose (beside another carriageway it is marked as one street with it),
 * bike (how wide a cycle lane at the left kerb), median, two (both ways) }, with road.way 1 or -1 where it is one-way.
 * Returns { on(x, z, pad): on a carriageway; signal(net, node, w): where a mast stands }.
 */
export function layStreets({ K, scene, roads, addBatch, swMat, asphalt, M, swTile = 3, sw = 1.2, majorW = 6.9, minorW = 4, walk: WALK = 1.3, bar: BAR = 0.5, rails = 0, bend = 0.85, tint = null, paved = null, freeways = 'plain', chains = chainRoads(roads), decks = null, median = null, wear = false, walks = null, guides = 0 }) {
  const { ribbon, quadAlong, geom } = LK;
  const idx = new Pieces(chains, 0.6, decks), wide = new Pieces(chains.filter((c) => c.ave || c.free), 7.6, decks), on = LK.roadIndex(roads, 0, 2);
  const uv = 1 / swTile, streets = chains.filter((c) => !c.free), free = chains.filter((c) => c.free);
  // (a deck is one mesh a length: what the street lays on it goes to it in the deck's own tones. c: the street at work; what
  //  only passes under a bridge stays where it is)
  let cur = null;
  const laid = [], patches = []; // (the pavements laid on the carriageway before the houses: apron; asphalt laid beside the streets' own: [ring, at a corner])
  const TONE = decks ? decks.tone : {}, up = (x, z, pad = 0) => (decks && cur ? decks.under(cur, x, z, pad) : null);
  const onDeck = (pts) => pts.some((p) => up(p[0], p[1]));
  /** What of a ribbon lies on a deck goes to the deck; the rest of it comes back as geometry (or null). */
  const split = (P, o0, o1, y, tone) => {
    const g = ribbon(P, o0, o1, y, uv), a = g.attributes.position.array, u = g.attributes.uv.array, out = [[], [], []]; g.dispose();
    for (let i = 0; i + 1 < P.length; i++) {
      const k = i * 6, f = up((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
      if (f) { decks.face([0, 3, 9, 6].map((o) => [a[k + o], a[k + o + 1], a[k + o + 2]]), tone, f); continue; }
      const v = out[0].length / 3;
      out[0].push(...a.subarray(k, k + 12)); out[1].push(...u.subarray(i * 4, i * 4 + 8)); out[2].push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    return out[2].length ? geom(...out) : null;
  };
  const lay = (pts, hw, y, mat, shadow = true) => {
    const P = decks && decks.carries(cur) ? _resample(pts, 1.5) : null;
    if (!P || !onDeck(P)) { addBatch(ribbon(pts, -hw, hw, y, uv), mat, shadow); return; }
    const g = split(_resample(pts, 0.5), -hw, hw, y, mat === asphalt ? TONE.road : mat === swMat ? TONE.walk : TONE.kerb);
    if (g) addBatch(g, mat, shadow);
  };

  // ---- pavement, kerb, carriageway ----
  for (const c of streets) {
    cur = c;
    // (inside a fairground there is no street, only paving: a side street's pavement ends at the fence)
    const parts = paved ? splitBy(c.pts, paved) : [[c.pts, false]];
    for (const [pts, inside] of parts) {
      if (pts.length < 2) continue;
      if (c.kind !== 'alley' && !(inside && c.kind === 'minor')) {
        lay(_grow(pts, sw), c.hw + sw, Y_WALK, swMat);
        lay(_grow(pts, KERB), c.hw + KERB, Y_KERB, M.curb);
      }
      lay(pts, c.hw, inside ? Y_ROAD - 0.002 : Y_ROAD, inside ? swMat : asphalt);
    }
  }
  // Where streets meet: the notch outside a bend is filled, the corners of the pavements are cut back for the turning wheel
  const walk = [[], [], []], kerb = [[], [], []], tar = [[], [], []];
  const poly = ([pos, u, ix], pts, y) => { const v = pos.length / 3; for (const [x, z] of pts) { pos.push(x, y, z); u.push(x * uv, z * uv); } for (let i = 1; i + 1 < pts.length; i++) ix.push(v, v + i + 1, v + i); };
  const nodes = new Map();
  for (const c of streets) {
    if (c.kind === 'alley') continue;
    for (let i = 0; i < c.pts.length; i++) {
      const k = _key(c.pts[i]); let n = nodes.get(k);
      if (!n) nodes.set(k, n = { p: c.pts[i], rays: [], ends: 0 });
      for (const j of [i - 1, i + 1]) {
        const q = c.pts[j]; if (!q) continue;
        const l = Math.hypot(q[0] - c.pts[i][0], q[1] - c.pts[i][1]) || 1;
        n.rays.push({ a: Math.atan2(q[1] - c.pts[i][1], q[0] - c.pts[i][0]), dx: (q[0] - c.pts[i][0]) / l, dz: (q[1] - c.pts[i][1]) / l, hw: c.hw, len: l });
      }
      if (i === 0 || i === c.pts.length - 1) n.ends++;
    }
  }
  for (const n of nodes.values()) {
    if (n.rays.length < 3 && !(n.ends && n.rays.length === 2)) continue;
    if (paved && paved(n.p[0], n.p[1])) continue;
    const through = Math.max(0, ...n.rays.map((a) => Math.max(0, ...n.rays.map((b) => (a !== b && a.dx * b.dx + a.dz * b.dz < -0.96 ? Math.min(a.hw, b.hw) : 0)))));
    const most = Math.max(...n.rays.map((r) => r.hw));
    if (n.ends && most > through + 0.3) {
      const disc = (r) => Array.from({ length: 12 }, (_, i) => [n.p[0] + Math.cos(i * Math.PI / 6) * r, n.p[1] + Math.sin(i * Math.PI / 6) * r]);
      poly(walk, disc(most + sw), Y_WALK); poly(kerb, disc(most + KERB), Y_KERB); poly(tar, disc(most), Y_ROAD); patches.push([disc(most), false]);
    }
    const rays = n.rays.slice().sort((a, b) => a.a - b.a);
    // (two pieces of one street that end here and bend a little: outside the bend a wedge of kerb was left between them, as wide as a car on a wide street)
    if (n.ends) for (let i = 0; i < rays.length; i++) {
      const a = rays[i], b = rays[(i + 1) % rays.length], turn = ((b.a - a.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (turn < Math.PI + 0.02 || turn > 4.2) continue;
      for (const [to, e, y] of [[walk, sw, Y_WALK], [kerb, KERB, Y_KERB], [tar, 0, Y_ROAD]]) poly(to, [n.p, [n.p[0] - a.dz * (a.hw + e), n.p[1] + a.dx * (a.hw + e)], [n.p[0] + b.dz * (b.hw + e), n.p[1] - b.dx * (b.hw + e)]], y);
    }
    if (n.rays.length < 3) continue;
    for (let i = 0; i < rays.length; i++) {
      const a = rays[i], b = rays[(i + 1) % rays.length], turn = ((b.a - a.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      if (turn < 0.7 || turn > 2.6) continue;
      // a's edge on the side of b, and b's on the side of a: they cross at s along a, t along b
      const px = n.p[0] - a.dz * a.hw, pz = n.p[1] + a.dx * a.hw, qx = n.p[0] + b.dz * b.hw, qz = n.p[1] - b.dx * b.hw, D = a.dx * b.dz - a.dz * b.dx;
      const s = ((qx - px) * b.dz - (qz - pz) * b.dx) / D, X = [px + a.dx * s, pz + a.dz * s], t = (X[0] - qx) * b.dx + (X[1] - qz) * b.dz;
      const r = Math.min(bend, a.len - s - 0.4, b.len - t - 0.4);
      if (!(s > 0 && t > 0 && r > 0.3)) continue;
      const cut = (q) => [X, [X[0] + a.dx * q, X[1] + a.dz * q], [X[0] + b.dx * q, X[1] + b.dz * q]];
      poly(kerb, cut(r + KERB * 1.7), Y_KERB); poly(tar, cut(r), Y_ROAD); patches.push([cut(r), true]);
    }
  }
  // (a scrap of pavement no bigger than a car, asphalt all round it, is no island: it lay in the middle of a junction like a dropped slab)
  const inLanes = LK.roadIndex(streets.map((c) => ({ width: c.hw * 2, points: c.pts })), 0, 0), lane = (x, z) => inLanes(x, z, 0), filled = [];
  for (const c of streets) for (let i = 0; i + 1 < c.pts.length; i++) {
    const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6, dx = (bx - ax) / l, dz = (bz - az) / l;
    let many = false;
    for (let t = 0.15, n = 0; t < l; t += 0.3, n++) for (const s of [-1, 1]) {
      if (s < 0 && n % 8 === 0) many = idx.near(ax + dx * t, az + dz * t).some((q) => q.c !== c && !q.c.free);
      if (!many) continue;
      const ox = -dz * s, oz = dx * s, x = ax + dx * t + ox * (c.hw + 0.04), z = az + dz * t + oz * (c.hw + 0.04);
      if (!lane(x + ox * 1.5, z + oz * 1.5) && !lane(x + ox * 0.8, z + oz * 0.8)) continue; // (nearly always)
      if (lane(x, z) || (paved && paved(x, z)) || (decks && decks.at(x, z)) || filled.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.5)) continue;
      const rim = [];
      for (let k = 0; k < 12; k++) {
        const ux = Math.cos(k * Math.PI / 6), uz = Math.sin(k * Math.PI / 6), q = [0.4, 0.8, 1.2, 1.6].find((r) => lane(x + ux * r, z + uz * r));
        if (!q) break;
        rim.push([x + ux * (q + 0.15), z + uz * (q + 0.15)]);
      }
      if (rim.length === 12) { filled.push([x, z]); poly(tar, rim, Y_ROAD); patches.push([rim, false]); }
    }
  }
  for (const [g, mat] of [[walk, swMat], [kerb, M.curb], [tar, asphalt]]) if (g[0].length) addBatch(geom(...g), mat);

  // ---- paint ----
  const yel = [[], [], []], wht = [[], [], []], zeb = [[], [], []], red = [[], [], []], green = [[], [], []], col = [[], [], [], []];
  const strip = (to, pts, off, half, y = Y_LINE) => {
    const P = decks && decks.carries(cur) ? _resample(pts, 1.5) : null, high = P && onDeck(P);
    const g = high ? split(_resample(pts, 0.5), off - half, off + half, y, to === yel ? TONE.yellow : TONE.white) : ribbon(pts, off - half, off + half, y), v = to[0].length / 3;
    if (!g) return;
    to[0].push(...g.attributes.position.array); to[1].push(...g.attributes.uv.array);
    for (const i of g.index.array) to[2].push(i + v);
    g.dispose();
  };
  /** One dash or bar of paint, l long and w wide. */
  const dab = (to, x, z, dx, dz, l, w, y) => {
    const f = up(x, z);
    if (!f) { quadAlong(to[0], to[1], to[2], x, z, dx, dz, l, w, y); return; }
    const at = (a, b) => [x + dx * a * l / 2 - dz * b * w / 2, y, z + dz * a * l / 2 + dx * b * w / 2];
    decks.face([at(-1, -1), at(-1, 1), at(1, 1), at(1, -1)], to === yel ? TONE.yellow : TONE.white, f);
  };
  /** What street but c's own (and those marked as one with it) covers (x, z), going (dx, dz): 0 none, 1 a side street,
   *  2 an avenue across, 3 an avenue at a slant. (A freeway passes under it.) */
  const across = (x, z, dx, dz, c, twins, pad = 0, h = 0) => {
    let top = 0;
    for (const s of idx.near(x, z)) {
      if (s.c === c || s.c.free || Math.abs(s.h - h) > 0.9 || (twins && twins.includes(s.c))) continue;
      const rx = x - s.ax, rz = z - s.az, t = rx * s.dx + rz * s.dz;
      if (t < -0.05 || t > s.len + 0.05 || Math.abs(rz * s.dx - rx * s.dz) > s.c.hw + pad) continue;
      const cos = Math.abs(dx * s.dx + dz * s.dz);
      const v = !s.c.ave ? 1 : cos > SLANT ? 3 : 2;
      if (v === 2) return 2;
      if (v > top) top = v;
    }
    return top;
  };
  // The carriageways beside a point of c, as one street: which of them, where its middle is (off c's own line, to the
  // right), half its width, and whether it is c that marks it (the one nearest the middle does)
  const bundle = (c, x, z, dx, dz, h = 0) => {
    let L = -c.hw, R = c.hw, twins = null; const beside = [];
    for (const s of wide.near(x, z)) {
      if (s.c === c || s.c.free !== c.free || Math.abs(s.h - h) > 0.9 || Math.abs(dx * s.dx + dz * s.dz) < TWIN) continue;
      const rx = s.ax - x, rz = s.az - z, t = -(rx * s.dx + rz * s.dz);
      if (t < 0 || t > s.len) continue;
      const d = -(rx + s.dx * t) * dz + (rz + s.dz * t) * dx, was = beside.find((b) => b.c === s.c);
      if (!was) beside.push({ c: s.c, d }); else if (Math.abs(d) < Math.abs(was.d)) was.d = d;
    }
    const lap = 0.2; // (lanes that only touch stay two streets)
    for (let more = beside.length > 0; more;) {
      more = false;
      for (const b of beside) {
        if (b.in || b.d - b.c.hw > R - lap || b.d + b.c.hw < L + lap) continue;
        b.in = more = true; L = Math.min(L, b.d - b.c.hw); R = Math.max(R, b.d + b.c.hw); (twins = twins || []).push(b.c);
      }
    }
    const mid = (L + R) / 2;
    let own = true, two = false;
    for (const b of beside) if (b.in) { const e = Math.abs(b.d - mid) - Math.abs(mid); if (e < -0.05 || (e < 0.05 && b.c.id < c.id)) own = false; if (Math.abs(b.d) > 1.2) two = true; }
    return { twins, mid, half: (R - L) / 2, own, two };
  };
  const bare = []; // (guides: the lengths of a street that run over a junction too wide to be left unmarked)
  const right = (p, dx, dz, o) => [p[0] - dz * o, p[1] + dx * o];
  /** The stretches of c that are clear, as [{ pts (its middle), n (pieces), half, two, from, to }]: from / to say what ends it. */
  const stretches = (c, step) => {
    const P = _resample(c.pts, step), out = []; let run = null, was = 'end';
    const shut = (why) => { if (run) { run.to = why; out.push(run); run = null; } was = why; };
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      if (paved && paved(x, z)) { shut('paved'); continue; }
      const h = decks ? decks.under(c, x, z)?.h || 0 : 0, u = bundle(c, x, z, dx, dz, h);
      if (!u.own) { shut('other'); continue; }
      let hit = 0;
      for (const o of [u.mid, u.mid - u.half + 0.4, u.mid + u.half - 0.4]) { const v = across(x - dz * o, z + dx * o, dx, dz, c, u.twins, 0, h); if (v === 2) { hit = 2; break; } if (v > hit) hit = v; }
      if (hit >= 2) { shut(hit === 2 ? 'junction' : 'slant'); if (guides) { const w = bare.at(-1); if (w && w.c === c && w.i === i) { w.pts.push(b); w.i++; } else bare.push({ c, i: i + 1, pts: [a, b], open: i > 0 }); } continue; }
      if (run && (Math.abs(u.mid - run.mid) > 0.3 || Math.abs(u.half - run.half) > 0.5 || u.two !== run.two)) shut('other');
      if (!run) run = { pts: [right(a, dx, dz, u.mid)], from: was, mid: u.mid, half: u.half, two: u.two, twins: u.twins };
      run.pts.push(right(b, dx, dz, u.mid)); run.mid = u.mid; run.half = u.half;
    }
    shut('end');
    return out;
  };
  /** Walks pts and calls each(x, z, dx, dz, t) every `every` from `from` to `to` (u along it). */
  const along = (pts, from, to, every, each) => {
    let s = 0, t = from;
    for (let i = 0; i + 1 < pts.length && t <= to; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l;
      for (; t <= s + l + 1e-6 && t <= to; t += every) each(ax + dx * (t - s), az + dz * (t - s), dx, dz, t);
      s += l;
    }
  };
  const length = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
  /** pts from `from` to `to` along it. */
  const cut = (pts, from, to) => {
    const out = []; let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
      const at = (t) => [a[0] + (b[0] - a[0]) * (t - s) / l, a[1] + (b[1] - a[1]) * (t - s) / l];
      if (s + l > from && s < to) { if (!out.length) out.push(at(Math.max(s, from))); out.push(at(Math.min(s + l, to))); }
      s += l;
    }
    return out;
  };
  const LW = 0.1, DASH = 1.8, GAP = 3.2, zebras = []; // (zebras: the crossings laid: x, z, along, half the width, 1: with bars)
  for (const c of streets) {
    if (!c.ave || c.hw * 2 < minorW) continue;
    cur = c;
    for (const q of stretches(c, 0.6)) {
      const len = length(q.pts), A = q.from === 'junction', B = q.to === 'junction';
      if (len < (A && B ? 5.5 : A || B ? 3 : 0.8)) continue; // (between the two carriageways of a street it crosses)
      const pts = _straighten(q.pts), t0 = A ? WALK + 0.75 : 0, t1 = len - (B ? WALK + 0.75 : 0);
      // Zebra crossings before each junction, square to the street and clear of the other's lanes at any angle
      for (const t of [A && 0.2 + WALK / 2, B && len - 0.2 - WALK / 2]) {
        if (!t || c.road.noZebra) continue; // (a tunnel's mouth: nobody crosses there)
        along(pts, t, t, 1, (x, z, dx, dz) => {
          zebras.push([x, z, dx, dz, q.half, 1]);
          const w = q.half * 2 - BAR, n = Math.max(3, Math.floor(w / BAR));
          for (let k = 0; k < n; k++) { const o = -w / 2 + (k + 0.5) * w / n; dab(zeb, x - dz * o, z + dx * o, dx, dz, WALK, BAR / 2, Y_ZEBRA); }
          if (rails) for (const e of [-1, 1]) dab(zeb, x + dx * e * WALK / 2, z + dz * e * WALK / 2, dz, -dx, w + BAR, rails, Y_ZEBRA); // (a ladder: a line along either side of the bars)
        });
      }
      if (c.road.look) { looks(q, pts, len, A, B, t0, t1, c.road.look); continue; }
      if (t1 - t0 < 1.5) continue;
      if (c.road.rule && !(q.twins && c.road.rule.loose)) { if (!q.twins) { ruled(c, c.road.rule, cut(pts, t0, t1), t1 - t0, A, B); if (c.road.rule.kerb) apron(c, c.road.rule, pts, len, A, B); if (walks && c.road.rule.walk) paving(c, c.road.rule, pts, len, A, B); } continue; }
      if (q.half * 2 >= majorW) {
        // Double yellow down the middle (it opens where a side street crosses right through), white dashes between the lanes
        const body = cut(pts, t0, t1), gaps = [];
        along(body, 0.3, t1 - t0, 0.6, (x, z, dx, dz, t) => { const h = up(x, z)?.h || 0; if (across(x - dz * 0.5, z + dx * 0.5, dx, dz, c, q.twins, 0, h) && across(x + dz * 0.5, z - dx * 0.5, dx, dz, c, q.twins, 0, h)) gaps.push(t); });
        let from = 0;
        const line = (a, b) => { if (b - a > 0.8) { const p = _straighten(cut(body, a, b)); if (b - a > 4 && median && median(c.road, cut(body, a + 0.5, b - 0.5))) { for (const o of [-0.36, 0.36]) strip(yel, p, o, LW / 2); return; } for (const o of [-LW * 1.4, LW * 1.4]) strip(yel, p, o, LW / 2); } };
        for (const g of gaps) { line(from, g - 0.3); from = g + 0.3; }
        line(from, t1 - t0);
        const lanes = Math.max(2, Math.round(q.half / 1.95));
        for (const side of [-1, 1]) for (let k = 1; k < lanes; k++) {
          const o = side * q.half * k / lanes;
          along(body, 1 + DASH / 2, t1 - t0 - DASH / 2, DASH + GAP + 1, (x, z, dx, dz) => {
            const px = x - dz * o, pz = z + dx * o;
            if (!across(px, pz, dx, dz, c, q.twins, 0.4, up(x, z)?.h || 0)) dab(wht, px, pz, dx, dz, DASH, LW * 0.85, Y_LINE);
          });
        }
      } else dashes(c, pts, t0 + 0.5, t1);
    }
  }
  // ---- streets with a look of their own ----
  /** Words on the road, read by who comes along it: at t from its start, `off` to the right. */
  function words(pts, t, off, lines, w = 0.92, h = 1.15) {
    lines.forEach((s, row) => {
      const n = s.length * 4 - 1, px = w / n, py = h / 5;
      for (let r = 0; r < 5; r++) along(pts, t + row * h * 1.35 + (4.5 - r) * py, t + row * h * 1.35 + (4.5 - r) * py, 1, (x, z, dx, dz) => {
        for (let i = 0; i < s.length; i++) for (let b = 0, g = PIX[s[i]][r]; b < 3; b++) if (g & (4 >> b)) {
          let e = b; while (e < 2 && g & (4 >> (e + 1))) e++;
          const o = off + (i * 4 + (b + e + 1) / 2 - n / 2) * px; dab(zeb, x - dz * o, z + dx * o, dx, dz, py, (e - b + 1) * px, Y_ZEBRA); b = e;
        }
      });
    });
  }
  /** An arrow on the road, straight on. */
  function arrow(pts, t, off) {
    along(pts, t, t, 1, (x, z, dx, dz) => { const at = (a, b) => [x + dx * a - dz * (off + b), z + dz * a + dx * (off + b)], [X, Z] = at(-0.25, 0); dab(wht, X, Z, dx, dz, 1.0, 0.1, Y_LINE); const v = wht[0].length / 3, P = [at(0.25, -0.24), at(0.25, 0.24), at(0.95, 0)]; for (const [u, w] of P) { wht[0].push(u, Y_LINE, w); wht[1].push(0, 0); } wht[2].push(v, v + 1, v + 2); });
  }
  function looks(q, pts, len, A, B, t0, t1, k) {
    const h = q.half, one = k.way && !q.two, line = (to, at, off, l, w, y = Y_LINE) => along(pts, at, at, 1, (x, z, dx, dz) => dab(to, x - dz * off, z + dx * off, dx, dz, l, w, y));
    const run = (to, off, w, y, step = 2.2) => { for (let t = t0 + 0.2; t < t1 - 0.3; t += step) { const l = Math.min(step, t1 - 0.2 - t); line(to, t + l / 2, off, l, w, y); } };
    // the two rails of a ladder crossing, and the line one stops at
    if (!cur.road.noZebra) for (const t of [A && 0.2 + WALK / 2, B && len - 0.2 - WALK / 2]) if (t) for (const s of [-1, 1]) line(zeb, t + s * (WALK / 2 + 0.08), 0, 0.09, h * 2 - 0.3, Y_ZEBRA);
    if (t1 - t0 < 1.2) return;
    if (B) line(wht, len - WALK - 0.62, one ? 0 : h / 2, 0.15, (one ? h * 2 : h) - 0.35);
    if (A && !one) line(wht, WALK + 0.62, -h / 2, 0.15, h - 0.35);
    if (k.bare || h < 1.6) return;
    const body = cut(pts, t0, t1), P = 0.75, L = t1 - t0, clear = (off, each) => along(body, 1 + DASH / 2, L - DASH / 2, DASH + GAP + 0.6, (x, z, dx, dz) => { const X = x - dz * off, Z = z + dx * off; if (!across(X, Z, dx, dz, cur, q.twins, 0.4, up(x, z)?.h || 0)) each(X, Z, dx, dz); }), dash = (off) => clear(off, (x, z, dx, dz) => dab(wht, x, z, dx, dz, DASH, LW * 0.85, Y_LINE));
    const lane = (side, lo, hi) => { // one way's lanes, between lo and hi to the right of the middle (side: -1, they come towards us)
      const n = Math.max(1, Math.round((hi - lo) / 1.45)), w = (hi - lo) / n, bus = k.bus === 'b' && n > 1 && L > 6, o = (v) => v * side;
      for (let i = 1; i < n; i++) if (bus && i === n - 1) strip(wht, body, o(lo + i * w), LW * 0.45); else if (!(k.bus === 'c' && lo + i * w < 1.7)) dash(o(lo + i * w));
      if (bus) { run(red, o(hi - w / 2), w - 0.16, Y_TINT); for (let t = 3; t < L - 5; t += 26) words(side > 0 ? body : body.slice().reverse(), t, hi - w / 2, ['BUS', 'ONLY']); }
      if (k.bike && L > 4) { const g = k.bike === 'g'; if (g) run(green, o(hi - 0.27), 0.46, Y_TINT); strip(wht, body, o(hi - 0.54), LW * (g ? 0.7 : 0.4)); if (g) strip(wht, body, o(hi), LW * 0.4); }
      if (one && L > 9) for (let i = 0; i < n; i++) if (!(bus && i === n - 1)) arrow(body, L - 3.1, lo + (i + 0.5) * w);
    };
    if (one) { lane(1, -h + P, h - P); return; }
    if (h * 2 < majorW) { if (k.mid) dashes(cur, pts, t0 + 0.5, t1); }
    else {
      const gaps = []; along(body, 0.3, L, 0.6, (x, z, dx, dz, t) => { const e = up(x, z)?.h || 0; if (across(x - dz * 0.5, z + dx * 0.5, dx, dz, cur, q.twins, 0, e) && across(x + dz * 0.5, z - dx * 0.5, dx, dz, cur, q.twins, 0, e)) gaps.push(t); });
      let from = 0; const mid = (a, b) => { if (b - a > 0.8) for (const o of [-LW * 1.4, LW * 1.4]) strip(yel, _straighten(cut(body, a, b)), o, LW / 2); };
      for (const g of gaps) { mid(from, g - 0.3); from = g + 0.3; } mid(from, L);
    }
    if (k.bus === 'c' && L > 5) for (const s of [-1, 1]) { run(red, s * 0.88, 1.16, Y_TINT); strip(wht, body, s * 1.55, LW * 0.6); for (let t = 3; t < L - 5; t += 30) words(s > 0 ? body : body.slice().reverse(), t, 0.88, ['BUS', 'ONLY'], 0.86); }
    if (h > 1.8) for (const s of [-1, 1]) lane(s, 0, h - P);
  }
  if (guides) guide();
  /** Over a wide junction the lanes are led on in dashes, those of the longest way first; none within a hand of other paint, nor across another way's. */
  function guide() {
    const at = new Map(), key = (x, z) => _hash(Math.floor(x), Math.floor(z)), put = (x, z, who) => { const k = key(x, z); (at.get(k) || at.set(k, []).get(k)).push([x, z, who]); };
    const taken = (x, z, r, who) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const p of at.get(key(x + a, z + b)) || []) if ((who === undefined || p[2] !== who) && Math.hypot(p[0] - x, p[1] - z) < r) return true; return false; };
    for (const [g, who] of [[wht, 0], [yel, 0], [zeb, 0]]) for (let i = 0; i < g[2].length; i += 3) for (let e = 0; e < 3; e++) { const a = g[2][i + e] * 3, b = g[2][i + (e + 1) % 3] * 3, dx = g[0][b] - g[0][a], dz = g[0][b + 2] - g[0][a + 2], n = Math.ceil(Math.hypot(dx, dz) / 0.45); for (let k = 0; k < n; k++) put(g[0][a] + dx * k / n, g[0][a + 2] + dz * k / n, who); }
    const runs = bare.map((q) => ({ ...q, len: length(q.pts) })).filter((q) => q.len >= guides).sort((a, b) => b.len * b.c.hw - a.len * a.c.hw);
    runs.forEach((q, id) => {
      const { c } = q, r = c.road.rule, one = !!c.road.way, lines = []; cur = c;
      if (r) { const W = (r.hi - r.lo) / r.n; for (const s of r.two ? [1, -1] : [c.road.way || 1]) for (let k = r.two ? 0 : 1; k < r.n; k++) if (k || s > 0) lines.push([k ? s * (r.lo + W * k) : 0, k ? wht : yel]); }
      else { const n = Math.max(2, Math.round(c.hw * 2 / 1.75)); for (let k = 1; k < n; k++) { const o = -c.hw + c.hw * 2 * k / n; lines.push([o, !one && n % 2 === 0 && k === n / 2 ? yel : wht]); } }
      const P = _straighten(q.pts);
      for (const [o, to] of lines) along(P, 0.7, q.len - 0.7, 2.3, (x, z, dx, dz) => {
        const X = x - dz * o, Z = z + dx * o; for (const t of [-0.55, 0, 0.55]) if (taken(X + dx * t, Z + dz * t, 0.62, id + 1) || !on(X + dx * t, Z + dz * t, -0.2)) return;
        dab(to, X, Z, dx, dz, 1.0, LW * 0.75, Y_LINE); for (const t of [-0.5, 0, 0.5]) put(X + dx * t, Z + dz * t, id + 1);
      });
    });
  }
  /** The marks of a street with a rule: lanes, bus lanes in red, the cycle lane in green, what divides the two ways, the stop lines. */
  function ruled(c, r, body, len, A, B) {
    const line = (to, o, w = LW * 0.7, a = 0, b = len) => { if (b - a > 0.6) strip(to, _straighten(cut(body, a, b)), o, w / 2); };
    const field = (tone, o0, o1, a = 0, b = len) => { if (b - a < 0.3) return; const g = ribbon(_straighten(cut(body, a, b)), Math.min(o0, o1), Math.max(o0, o1), Y_ROAD + 0.01, uv), v = col[0].length / 3; col[0].push(...g.attributes.position.array); col[1].push(...g.attributes.uv.array); for (const i of g.index.array) col[2].push(i + v); for (let i = 0; i < g.attributes.position.count; i++) col[3].push(...tone); g.dispose(); };
    if (wear && tint) { // what the diggers have left: patches old and new, a steel plate, the lids of manholes
      let q = Math.abs(Math.sin(body[0][0] * 12.9898 + body[0][1] * 78.233)) * 43758.5453; const rnd = () => ((q = q * 16.807 + 0.37), q - Math.floor(q)), W = (r.hi - r.lo) / r.n, free = r.n - (r.bus || 0);
      const lie = (t, o, l, w, tone, n = 0) => along(body, t, t, 1, (x, z, dx, dz) => {
        const X = x - dz * o, Z = z + dx * o, v = col[0].length / 3, y = Y_ROAD + 0.01;
        if (!n) quadAlong(col[0], col[1], col[2], X, Z, dx, dz, l, w, y); else { for (let i = 0; i < n; i++) { const a = -i / n * 6.2832; col[0].push(X + Math.cos(a) * w, y, Z + Math.sin(a) * w); col[1].push(Math.cos(a) * 0.1, Math.sin(a) * 0.1); } for (let i = 1; i + 1 < n; i++) col[2].push(v, v + i, v + i + 1); }
        while (col[3].length < col[0].length) col[3].push(tone, tone * 0.985, tone * 0.96);
      });
      for (let t = 2 + rnd() * 4; t < len - 2.4; t += 3.4 + rnd() * (r.big ? 5 : 8)) {
        const s = r.two && rnd() < 0.5 ? -1 : 1, way = r.two ? s : c.road.way || 1, o = (r.lo + W * (Math.floor(rnd() * free) + 0.5)) * way, k = rnd(); if (free < 1) break;
        if (k < 0.3) lie(t, o + (rnd() - 0.5) * 0.3, 0, 0.13, 0.42, 8); else if (k > 0.95) lie(t, o, 1.1, W * 0.72, 1.75); else lie(t, o + (rnd() - 0.5) * W * 0.25, 0.5 + rnd() * 2, W * (0.3 + rnd() * 0.32), k < 0.75 ? 0.62 + rnd() * 0.16 : 1.22 + rnd() * 0.2);
      }
    }
    for (const s of r.two ? [1, -1] : [c.road.way || 1]) {
      const at = (o) => o * s, W = (r.hi - r.lo) / r.n, stop = s > 0 ? B : A, near = (t) => (s > 0 ? len - t : t);
      if (r.bike) { const e = -c.hw + 0.07, i = e + r.bike; if (tint) field(LANE.green, at(e), at(i)); line(wht, at(i + 0.03)); if (r.buffer) line(wht, at(i + 0.13)); for (let t = 2.2; t < len - 2; t += 7) symbol(body, near(t), at((e + i) / 2), s, 'bike', r.bike); }
      if (r.bus && tint) field(LANE.red, at(r.hi - W * r.bus), at(r.hi));
      for (let k = 1; k < r.n; k++) {
        const o = r.lo + W * k;
        if (r.bus === r.n - k) line(wht, at(o), LW);
        else along(body, 0.6 + DASH * 0.35, len - DASH * 0.35, (DASH + GAP) * 0.72, (x, z, dx, dz) => dab(wht, x - dz * at(o), z + dx * at(o), dx, dz, DASH * 0.7, LW * 0.75, Y_LINE));
      }
      if (r.park?.includes('r') && r.big) line(wht, at(r.hi + 0.02), LW * 0.55);
      if (r.park?.includes('l') && r.big && !r.two) line(wht, at(r.lo - 0.02), LW * 0.55);
      if (r.bus) for (let t = 2.6; t < len - 2.5; t += 11) for (let k = 0; k < r.bus; k++) symbol(body, near(t), at(r.hi - W * (k + 0.5)), s, 'bus', W);
      if (stop && len > 4) { const o0 = r.two ? Math.max(r.lo, r.median || 0.06) : r.lo, o = at((o0 + r.hi) / 2); along(body, near(0.12), near(0.12), 1, (x, z, dx, dz) => dab(wht, x - dz * o, z + dx * o, dz, -dx, r.hi - o0, 0.13, Y_LINE)); if (r.big && !r.two && r.n > 2) symbol(body, near(1.9), at(r.lo + W * 0.5), s, 'turnL', W); }
    }
    for (const k of r.tracks || []) { // (green where the turning cars cross them, white marks and lines between)
      const e = k.w / 2, rail = [k.o - e, k.o + e];
      if (tint && k.green) for (const [a, b] of [[A ? 0 : len, Math.min(len / 2, 2.4)], [Math.max(len / 2, len - 2.4), B ? len : 0]]) field(LANE.green, rail[0], rail[1], a, b);
      for (const o of rail) line(wht, o, LW * 0.6);
      for (const s of k.posts === 2 ? [-1, 1] : k.posts ? [k.posts] : []) line(wht, k.o + s * (e + 0.15), LW * 0.5);
      if (k.two) along(body, 0.5, len - 0.5, 1.5, (x, z, dx, dz) => dab(yel, x - dz * k.o, z + dx * k.o, dx, dz, 0.7, LW * 0.5, Y_LINE));
      for (const s of k.two ? [1, -1] : [k.way]) for (let t = 1.4; t < len - 1; t += 9) symbol(body, s > 0 ? len - t : t, k.o + (k.two ? s * e / 2 : 0), s, 'bike', k.two ? e : k.w);
    }
    if (r.open) { for (const o of [-1, 1]) line(yel, o * (r.lo - 0.02), LW * 0.6); return; }
    if (r.two) { const m = r.median; if (m && median && median(c.road, body)) for (const o of [-1, 1]) line(yel, o * (m + 0.06), LW * 0.6); else if (r.big) for (const o of [-LW * 0.8, LW * 0.8]) line(yel, o, LW * 0.7); else along(body, 0.6, len - 0.6, DASH + GAP, (x, z, dx, dz) => dab(yel, x, z, dx, dz, DASH, LW, Y_LINE)); }
  }
  /** Where the kerb comes in before the houses (r.kerb from the middle): a pavement on the carriageway's outer lane, its kerb, and the kerb's face.
   *  At a crossing it runs on to the other street's kerb, over the ends of the crosswalk; the corner itself belongs to the one of the two that came first. */
  function apron(c, r, pts, len, A, B) {
    const y = Y_LINE + 0.03, shut = (x, z) => idx.near(x, z).some((q) => {
      if (q.c === c || q.c.free) return false;
      const rx = x - q.ax, rz = z - q.az, t = rx * q.dx + rz * q.dz, k = q.c.road.rule?.kerb;
      return t > -0.05 && t < q.len + 0.05 && Math.abs(rz * q.dx - rx * q.dz) < (k && c.id < q.c.id ? k : q.c.hw);
    });
    const reach = (p, dx, dz, s) => { // (how far past the end p of the stretch, going (dx, dz), the pavement of side s goes: to the lanes of the street across, or to its middle where that one ends here)
      const o = [r.kerb + 0.1, (r.kerb + c.hw) / 2, c.hw - 0.1]; let most = 0, t = -0.6;
      for (const q of idx.near(p[0] + dx * 0.7, p[1] + dz * 0.7)) if (q.c !== c && !q.c.free) most = Math.max(most, q.c.hw + 0.02);
      for (let e = t; e <= most; e += 0.06) { if (o.some((w) => shut(p[0] + dx * e - dz * w * s, p[1] + dz * e + dx * w * s))) break; t = e; }
      return t;
    };
    for (const s of [-1, 1]) {
      const n = pts.length - 1, u = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) || 1, w = Math.hypot(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]) || 1, d0 = [(pts[0][0] - pts[1][0]) / u, (pts[0][1] - pts[1][1]) / u], d1 = [(pts[n][0] - pts[n - 1][0]) / w, (pts[n][1] - pts[n - 1][1]) / w];
      const a0 = A ? reach(pts[0], ...d0, -s) : 0, a1 = B ? reach(pts[n], ...d1, s) : 0, Q = cut(pts, Math.max(0, -a0), len + Math.min(0, a1));
      if (Q.length < 2) continue;
      if (a0 > 0) Q[0] = [pts[0][0] + d0[0] * a0, pts[0][1] + d0[1] * a0]; if (a1 > 0) Q[Q.length - 1] = [pts[n][0] + d1[0] * a1, pts[n][1] + d1[1] * a1];
      const P = _straighten(Q), o0 = s * (r.kerb + 0.09), o1 = s * (c.hw + 0.06), g = ribbon(P, Math.min(o0, o1), Math.max(o0, o1), y, uv), v0 = g.attributes.position.array;
      laid.push({ width: Math.abs(o1 - o0) + 0.1, points: P.map((_, i) => [(v0[i * 6] + v0[i * 6 + 3]) / 2, (v0[i * 6 + 2] + v0[i * 6 + 5]) / 2]) }); addBatch(g, swMat);
      addBatch(ribbon(P, Math.min(s * r.kerb, o0), Math.max(s * r.kerb, o0), y + 0.004), M.curb);
      const e = ribbon(P, s * r.kerb, s * r.kerb + 0.001, 0), a = e.attributes.position.array, out = [[], [], []]; e.dispose();
      for (let i = 0; i + 1 < P.length; i++) { const k = i * 6, v = out[0].length / 3, p = [a[k], a[k + 2]], q = [a[k + 6], a[k + 8]]; out[0].push(p[0], Y_ROAD, p[1], q[0], Y_ROAD, q[1], q[0], y + 0.004, q[1], p[0], y + 0.004, p[1]); out[1].push(0, 0, 1, 0, 1, 1, 0, 1); if (s > 0) out[2].push(v, v + 1, v + 2, v, v + 2, v + 3); else out[2].push(v, v + 2, v + 1, v, v + 3, v + 2); }
      // (its ends, down to the crossing)
      for (const [u, w, f] of [[P[0], P[1], 1], [P.at(-1), P.at(-2), -1]]) { const l = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, dx = (w[0] - u[0]) / l * f, dz = (w[1] - u[1]) / l * f, v = out[0].length / 3, at = (o, h) => out[0].push(u[0] - dz * o, h, u[1] + dx * o); at(s * r.kerb, Y_ROAD); at(o1, Y_ROAD); at(o1, y + 0.004); at(s * r.kerb, y + 0.004); out[1].push(0, 0, 1, 0, 1, 1, 0, 1); if (s * f > 0) out[2].push(v, v + 2, v + 1, v, v + 3, v + 2); else out[2].push(v, v + 1, v + 2, v, v + 2, v + 3); }
      addBatch(geom(...out), M.curb);
    }
  }
  /** What a pavement is laid with (r.walk: 'edge' a strip of brick along the kerb, 'all' brick with planted strips under the trees), on the pavement or on what is laid before the houses. */
  function paving(c, r, pts, len, A, B) {
    const y = (r.kerb ? Y_LINE + 0.03 : Y_WALK) + 0.012, k = r.kerb || c.hw, wide = r.kerb ? c.hw - r.kerb : sw - 0.04, lay = (mat, o0, o1, a, b) => { if (b - a < 0.25) return; const P = _straighten(cut(pts, a, b)); if (P.length > 1) for (const s of [-1, 1]) addBatch(ribbon(P, Math.min(s * (k + o0), s * (k + o1)), Math.max(s * (k + o0), s * (k + o1)), y, mat === walks.brick ? 1.6 : 1), mat, false); };
    if (r.walk === 'edge') { lay(walks.brick, 0.13, 0.43, 0, len); return; }
    const e = 0.38, a = A ? 1.7 : 0, b = len - (B ? 1.7 : 0); lay(walks.brick, e, wide, 0, len); lay(walks.brick, 0.13, e, 0, Math.max(a, 0)); let t = a;
    for (; t + 2.2 < b; t += 2.5) { lay(walks.green, 0.13, e, t, t + 1.8); lay(walks.brick, 0.13, e, t + 1.8, t + 2.5); }
    lay(walks.brick, 0.13, e, t, len);
  }
  /** What is written on a lane, t along the body and o right of it, read by who drives the way s: 'bus' (BUS ONLY), 'bike', 'turnL'. */
  function symbol(body, t, o, s, what, w) {
    along(body, t, t, 1, (x, z, dx, dz) => {
      const X = x - dz * o, Z = z + dx * o, ux = dx * s, uz = dz * s, bar = (a0, b0, a1, b1, th) => { // (b: up the road, a: to the right)
        const l = Math.hypot(a1 - a0, b1 - b0) || 1, da = (a1 - a0) / l, db = (b1 - b0) / l, a = (a0 + a1) / 2, b = (b0 + b1) / 2;
        dab(wht, X - uz * a + ux * b, Z + ux * a + uz * b, -uz * da + ux * db, ux * da + uz * db, l + th * 0.8, th, Y_LINE + 0.003);
      };
      if (what === 'bus') { const h = 0.62, k = w * 0.2; [['BUS', 0.75], ['ONLY', -0.1]].forEach(([word, up0]) => { const g = k * 4 / word.length * 0.78; [...word].forEach((ch, i) => { const a = (i - (word.length - 1) / 2) * g * 1.28; for (const [p, q, u, v] of PAINTED[ch]) bar(a + (p - 0.5) * g, up0 + q * h, a + (u - 0.5) * g, up0 + v * h, 0.045); }); }); }
      else if (what === 'bike') { const k = w * 0.34, ring = (a, b) => { for (let i = 0; i < 8; i++) { const p = i * Math.PI / 4, q = p + Math.PI / 4; bar(a + Math.cos(p) * k * 0.42, b + Math.sin(p) * k * 0.62, a + Math.cos(q) * k * 0.42, b + Math.sin(q) * k * 0.62, 0.022); } }; ring(-k * 0.62, 0); ring(k * 0.62, 0); for (const [p, q, u, v] of [[-0.62, 0, -0.2, 0.75], [-0.2, 0.75, 0.42, 0.75], [0.42, 0.75, 0.05, 0], [0.05, 0, -0.62, 0], [0.05, 0, -0.28, 0.95], [0.62, 0, 0.38, 1.05]]) bar(p * k, q * k, u * k, v * k, 0.022); bar(0, k * 1.9, 0, k * 2.9, 0.03); bar(-k * 0.4, k * 2.5, 0, k * 2.9, 0.03); bar(k * 0.4, k * 2.5, 0, k * 2.9, 0.03); }
      else { const k = w * 0.3; bar(k * 0.35, -0.75, k * 0.35, 0.2, 0.07); bar(k * 0.35, 0.2, -k * 0.55, 0.2, 0.07); bar(-k * 0.6, 0.2, -k * 0.2, 0.42, 0.06); bar(-k * 0.6, 0.2, -k * 0.2, -0.02, 0.06); }
    });
  }
  // Side streets: a dashed yellow line along the stretches that no other street touches
  function dashes(c, pts, from, to) {
    along(pts, from + DASH / 2, to - DASH / 2, DASH + GAP, (x, z, dx, dz) => {
      for (const t of [-DASH / 2 - 0.4, 0, DASH / 2 + 0.4]) for (const o of [-0.9, 0.9]) if (idxOther(x + dx * t - dz * o, z + dz * t + dx * o, c)) return;
      dab(yel, x, z, dx, dz, DASH, LW * 1.1, Y_LINE);
    });
  }
  function idxOther(x, z, c) {
    for (const s of idx.near(x, z)) {
      if (s.c === c || s.c.free) continue;
      const rx = x - s.ax, rz = z - s.az, t = Math.max(0, Math.min(s.len, rx * s.dx + rz * s.dz));
      if (Math.hypot(rx - s.dx * t, rz - s.dz * t) < s.c.hw) return true;
    }
    return false;
  }
  for (const c of streets) if (!c.ave && c.kind !== 'alley' && c.hw * 2 >= minorW) {
    cur = c;
    if (c.road.look) { // (where it comes out into an avenue: two lines to walk between, and one to stop at)
      for (const q of stretches(c, 0.6)) {
        const len = length(q.pts), pts = _straighten(q.pts), h = q.half, at = (t, off, l, w) => along(pts, t, t, 1, (x, z, dx, dz) => dab(wht, x - dz * off, z + dx * off, dx, dz, l, w, Y_LINE));
        if (len < 4.5) continue;
        for (const end of [0, 1]) if ((end ? q.to : q.from) === 'junction') { const T = (t) => (end ? len - t : t), one = c.road.look.way; for (const t of [0.35, 1.25]) at(T(t), 0, 0.09, h * 2 - 0.2); along(pts, T(0.8), T(0.8), 1, (x, z, dx, dz) => zebras.push([x, z, dx, dz, h, 0])); if (!one || end) at(T(1.7), one ? 0 : (end ? h : -h) / 2, 0.15, (one ? h * 2 : h) - 0.3); }
        if (c.road.look.mid) dashes(c, pts, 2.2, len - 2.2);
      }
      continue;
    }
    for (const [pts, inside] of paved ? splitBy(c.pts, paved) : [[c.pts, false]]) if (!inside && pts.length > 1) dashes(c, pts, 0.5, length(pts));
  }

  function beside(x, z, c, twins) {
    return idx.near(x, z).some((s) => {
      if (s.c === c || !s.c.free || (twins && twins.includes(s.c))) return false;
      const rx = x - s.ax, rz = z - s.az, t = rx * s.dx + rz * s.dz;
      return t > 0 && t < s.len && Math.abs(rz * s.dx - rx * s.dz) < s.c.hw;
    });
  }

  // ---- freeways: under the streets that cross them, their own lines, a barrier along the edges and between the two ways ----
  if (free.length && freeways !== 'none') {
    const wall = [[], [], []];
    // a run of concrete barrier 0.9 m high: two faces and a top
    const barrier = (pts, least = 0.8) => {
      if (length(pts) < least) return;
      if (decks && decks.carries(cur)) { // (along a bridge's edge its parapet stands already; down its middle the barrier rides on the deck)
        const P = _resample(pts, 1.5);
        if (onDeck(P)) {
          for (let i = 0; i + 1 < P.length; i++) {
            const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = -(b[1] - a[1]) / l * 0.07, rz = (b[0] - a[0]) / l * 0.07, q = (p, s, y) => [p[0] + rx * s, y, p[1] + rz * s];
            const f = up((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.5); if (!f) continue;
            decks.face([q(a, -1, 0.2), q(a, 1, 0.2), q(b, 1, 0.2), q(b, -1, 0.2)], TONE.kerb, f);
            decks.face([q(a, 1, 0.2), q(a, 1, 0.0), q(b, 1, 0.0), q(b, 1, 0.2)], TONE.walk, f); decks.face([q(a, -1, 0.0), q(a, -1, 0.2), q(b, -1, 0.2), q(b, -1, 0.0)], TONE.walk, f);
          }
          return;
        }
      }
      const p = _straighten(pts), g = ribbon(p, -0.07, 0.07, 0.2), a = g.attributes.position.array, n = p.length;
      const [pos, u, ix] = wall, v = pos.length / 3;
      pos.push(...a); u.push(...g.attributes.uv.array); for (const i of g.index.array) ix.push(i + v);
      for (const s of [0, 1]) for (let i = 0; i + 1 < n; i++) {
        const w = pos.length / 3, k = (i * 2 + s) * 3, m = k + 6;
        pos.push(a[k], 0.02, a[k + 2], a[m], 0.02, a[m + 2], a[m], 0.2, a[m + 2], a[k], 0.2, a[k + 2]);
        u.push(0, 0, 1, 0, 1, 0.1, 0, 0.1);
        if (s) ix.push(w, w + 1, w + 2, w, w + 2, w + 3); else ix.push(w, w + 2, w + 1, w, w + 3, w + 2);
      }
      g.dispose();
    };
    for (const c of free) {
      cur = c;
      lay(_grow(c.pts, 0.1), c.hw, freeways === 'plain' || c.road.over ? Y_ROAD : Y_FREEWAY, asphalt);
      if (freeways === 'plain') continue;
      // (where a ramp comes out into a street its mouth lies as high as the street, over that street's pavement)
      for (const end of [0, 1]) {
        const p = end ? c.pts[c.pts.length - 1] : c.pts[0];
        const into = idx.near(p[0], p[1]).find((s) => { if (s.c.free) return false; const t = Math.max(0, Math.min(s.len, (p[0] - s.ax) * s.dx + (p[1] - s.az) * s.dz)); return Math.hypot(p[0] - s.ax - s.dx * t, p[1] - s.az - s.dz * t) < 0.6; });
        if (!into) continue;
        const len = length(c.pts), run = Math.min(len, into.c.hw + sw + 0.6);
        lay(end ? cut(c.pts, len - run, len) : cut(c.pts, 0, run), c.hw, Y_ROAD, asphalt);
      }
    }
    if (freeways !== 'plain') {
      const onStreet = LK.roadIndex(streets.map((c) => ({ width: c.hw * 2 + sw * 2, points: c.pts })), 0, 1), onFree = LK.roadIndex(free.map((c) => ({ width: c.hw * 2, points: c.pts })), 0, 1);
      const runs = (pts, off, ok, done) => { // the parts of the line `off` to the right of pts where ok(x, z)
        let run = [];
        const P = _resample(pts, 0.9);
        const shut = () => { if (run.length > 1) done(run); run = []; };
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = right(P[i], (b[0] - a[0]) / l, (b[1] - a[1]) / l, off);
          if (ok(q[0], q[1])) run.push(q); else shut();
        }
        shut();
      };
      for (const c of free) {
        cur = c;
        for (const s of [-1, 1]) {
          runs(c.pts, s * (c.hw + 0.12), (x, z) => !onStreet(x, z, 0) && !onFree(x, z, 0) && !up(x, z, 0.3), barrier);
          runs(c.pts, s * (c.hw - 0.42), (x, z) => !onStreet(x, z, 0) && !onFree(x, z, -0.55), (p) => strip(wht, _straighten(p), 0, LW * 0.45, Y_FREEWAY + 0.02));
        }
        for (const q of stretches(c, 0.9)) {
          const len = length(q.pts); if (len < 2) continue;
          if (q.two) runs(q.pts, 0, (x, z) => !onStreet(x, z, 0) && !beside(x, z, c, q.twins), (p) => barrier(p, decks && decks.carries(c) && onDeck(p) ? 4 : 18)); // (a shorter piece between two forks lay in the lanes like something dropped there)
          const lanes = c.road.lanes ? c.road.lanes * (q.two ? 2 : 1) : Math.max(2, Math.round(q.half * 2 / 1.75));
          for (let k = 1; k < lanes; k++) {
            const o = -q.half + q.half * 2 * k / lanes;
            if (q.two && Math.abs(o) < 0.6) continue;
            // (none where another way runs in at a slant: the fork is left bare, as it is)
            along(q.pts, 1 + DASH / 2, len - DASH / 2, DASH + GAP + 1, (x, z, dx, dz) => { const px = x - dz * o, pz = z + dx * o; if (!onStreet(px, pz, 0.6) && !beside(px, pz, c, q.twins)) dab(wht, px, pz, dx, dz, DASH, LW * 0.85, Y_FREEWAY + 0.02); });
          }
        }
      }
      if (wall[0].length) { const g = geom(...wall); g.computeVertexNormals(); addBatch(g, M.seawall); }
    }
  }

  if (col[0].length) { const g = geom(...col.slice(0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col[3], 3)); addBatch(g, tint); }
  if (yel[0].length) addBatch(geom(...yel), M.yellow, false);
  if (wht[0].length) addBatch(geom(...wht), M.whiteLine, false);
  for (const [g, color, order] of [[red, 0xa33a30, -2], [green, 0x3f8f58, -2], [zeb, 0xd9d9d2, -1.5]]) if (g[0].length) {
    const zm = new THREE.Mesh(geom(...g), new THREE.MeshStandardMaterial({
      color, roughness: 0.85, map: K.wornPaintTex(), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    zm.receiveShadow = true; zm.renderOrder = order; // (the tinted lanes under what is written on them; and both under the dust, the footprints and the cracks that come over them: -0.8, -0.75)
    zm.matrixAutoUpdate = false; zm.updateMatrix();
    scene.add(zm);
  }

  const cells = new Map(), cellAt = (x, z) => Math.floor(x / 8) * 73856093 ^ Math.floor(z / 8) * 19349663; let sorted = false;
  const onPatch = (x, z, pad) => { // (a post that may stand on the kerbstone may stand at a cut corner)
    if (!sorted) { sorted = true; for (const q of patches) { const X = q[0].map((p) => p[0]), Z = q[0].map((p) => p[1]); for (let i = Math.floor(Math.min(...X) / 8); i <= Math.floor(Math.max(...X) / 8); i++) for (let j = Math.floor(Math.min(...Z) / 8); j <= Math.floor(Math.max(...Z) / 8); j++) { const k = cellAt(i * 8, j * 8); (cells.get(k) || cells.set(k, []).get(k)).push(q); } } }
    return (cells.get(cellAt(x, z)) || []).some(([ring, corner]) => !(corner && pad < 0) && LK.pointInPoly(x, z, ring));
  };
  const onLaid = laid.length ? LK.roadIndex(laid, 0, 0) : () => false;
  return {
    zebras,
    on: (x, z, pad = 0) => on(x, z, pad),
    /** On the carriageway as it is seen: not where a pavement is laid on it before the houses. */
    bare: (x, z, pad = 0) => !onLaid(x, z, 0) && (on(x, z, pad) || onPatch(x, z, pad)),
    /** Where a signal mast stands at a junction: at the kerb on the left of the traffic coming in by one of its avenues,
     *  its arm over their lanes: [x, z, ry], or null when every such corner is in some other street's lanes. */
    signal(net, node, w0 = majorW) {
      const ni = net.nodes.indexOf(node);
      for (const ei of node.edges) {
        const e = net.edges[ei], w = e.laneOff * 4;
        if (w < w0) continue;
        const ux = e.a === ni ? e.dx : -e.dx, uz = e.a === ni ? e.dz : -e.dz, side = w / 2 + 0.35;
        for (const back of [w / 2 + sw * 1.2, w / 2 + sw * 1.2 + 2, w / 2 + sw * 1.2 + 4]) {
          const x = node.x + ux * back - uz * side, z = node.z + uz * back + ux * side;
          if (!on(x, z, 0.1)) return [x, z, Math.atan2(ux, uz)];
        }
      }
      return null;
    },
  };
}

/** (pts) => its stretches that are not on a freeway: the map's footpaths go over and under them, and were drawn across the lanes. */
export function offFreeways(roads) {
  const ways = roads.filter((r) => r.expressway), on = LK.roadIndex(ways, 0, 1);
  return (pts) => (!ways.length ? [pts] : splitBy(pts, (x, z) => on(x, z, 0.2), 0.5).filter(([p, inside]) => !inside && p.length > 1).map(([p]) => p));
}

/** pts cut where test(x, z) changes: [[pts, inside], ...], the pieces sharing their ends. */
export function splitBy(pts, test, step = 2) {
  const out = []; let run = [], was = null;
  for (const p of _resample(pts, step)) {
    const now = !!test(p[0], p[1]);
    if (was !== null && now !== was) { run.push(p); out.push([_straighten(run), was]); run = []; }
    was = now; run.push(p);
  }
  if (run.length > 1) out.push([_straighten(run), was]);
  return out;
}
