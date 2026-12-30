// San Francisco's streets as they are driven and marked (assets/levels/sf_streets.json, tools/build_sf_streets.py): which run one way,
// where the red lanes for buses lie and the green ones for bicycles, and the waterfront's reserve, the strip down the middle of the
// Embarcadero and King Street with the streetcars' two tracks and the palms along both its edges.

/** Finds the nearest point of a line [[x, z, ..], ..]: at(x, z, reach) -> { d (to the right of it: +), x, z, i, u, s (how far along), dx, dz } or null. */
export function lineFinder(line, C = 8) {
  const cells = new Map(), key = (i, k) => i * 8192 + k, cum = [0], segs = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6; cum.push(cum[i] + l); segs.push([ax, az, (bx - ax) / l, (bz - az) / l, l]);
    for (let q = Math.floor(Math.min(ax, bx) / C) - 1; q <= Math.floor(Math.max(ax, bx) / C) + 1; q++) for (let k = Math.floor(Math.min(az, bz) / C) - 1; k <= Math.floor(Math.max(az, bz) / C) + 1; k++) { const c = key(q, k), o = cells.get(c); if (o) o.push(i); else cells.set(c, [i]); }
  }
  const at = (x, z, reach = 6) => {
    let best = null;
    for (const i of cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []) {
      const [ax, az, dx, dz, l] = segs[i], rx = x - ax, rz = z - az, t = Math.max(0, Math.min(l, rx * dx + rz * dz)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < reach && (!best || d < best.a)) best = { a: d, d: rz * dx - rx * dz < 0 ? -d : d, x: px, z: pz, i, u: t / l, s: cum[i] + t, dx, dz };
    }
    return best;
  };
  return { at, cum, total: cum[cum.length - 1] };
}

const WATERFRONT = /^(The Embarcadero|King Street)$/, _k = (p) => Math.round(p[0] * 20) + ':' + Math.round(p[1] * 20), SIDE = 1.95; // (what a carriageway beside the reserve is wide)

/** The map's road along the waterfront is two lines, drawn as one on their middle line, which wandered over the tracks: both on the
 *  tracks' own line, and as wide as the reserve and a carriageway each side of it. Before the layout is made real (chicago.js normalizeLayout). */
export function alignWaterfront(raw, J) {
  if (!J?.reserve) return;
  const R = J.reserve, line = lineFinder(R), mine = new Map(), moved = new Map(), on = (p) => { const q = line.at(p[0], p[1], 6); return q && q.s > 0.01 && q.s < line.total - 0.01 ? q : null; };
  for (const r of raw.roads) {
    if (r.class === 'minor' || r.kind === 'minor' || !WATERFRONT.test(r.name || '')) continue;
    const pts = r.points.flatMap((p, i) => (i ? [[(p[0] + r.points[i - 1][0]) / 2, (p[1] + r.points[i - 1][1]) / 2], p] : [p]));
    let n = 0, w = 0; for (const p of pts) { const q = on(p); if (q && q.a < 4.6) { n++; w += R[q.i][2]; } }
    if (n < pts.length * 0.6) continue; // (the other half of the oval before the Ferry Building runs where it runs)
    mine.set(r.id, w / n);
  }
  const put = (points, id) => {
    if (!mine.has(id)) return points;
    const out = [];
    for (let i = 0; i < points.length; i++) { // (its own points moved over, and the line's between them)
      const p = points[i], q = on(p), to = q && q.a < 5 ? [+q.x.toFixed(2), +q.z.toFixed(2)] : p; if (to !== p) moved.set(_k(p), to);
      if (out.length && q) { const a = line.at(out[out.length - 1][0], out[out.length - 1][1], 3); if (a) { const lo = Math.min(a.i, q.i) + 1, hi = Math.max(a.i, q.i), mid = R.slice(lo, hi + 1).filter((m) => Math.hypot(m[0] - to[0], m[1] - to[1]) > 1 && Math.hypot(m[0] - out[out.length - 1][0], m[1] - out[out.length - 1][1]) > 1).map((m) => [m[0], m[1]]); if (hi - lo < 40) out.push(...(a.i <= q.i ? mid : mid.reverse())); } }
      out.push(to);
    }
    return out;
  };
  for (const r of raw.roads) if (mine.has(r.id)) { r.points = put(r.points, r.id); r.width = 2 * (mine.get(r.id) + SIDE); r.reserve = true; }
  const edges = raw.roadGraph?.edges || [];
  for (const e of edges) if (mine.has(e.road)) { e.points = put(e.points, e.road); e.width = 2 * (mine.get(e.road) + SIDE); }
  // (what met it at a point that moved still meets it there)
  const follow = (points) => points.map((p) => moved.get(_k(p)) || p);
  for (const r of raw.roads) if (!mine.has(r.id)) r.points = follow(r.points);
  for (const e of edges) if (!mine.has(e.road)) e.points = follow(e.points);
  J.waterfront = new Set(mine.keys());
}

/** What each road looks like and which way it is driven: road.look for streets.js, net (way, median) for the cars (city.js buildRoadNet). */
/** The houses at the slanting streets whose boxes reached into the roadway and were left out: smaller ones within their outline (tools/build_sf_lots.py). */
export function slantedLots(raw, J) {
  (J.lots || []).forEach(([x, z, w, d, rot, height, zone, style], i) => { const c = Math.cos(rot), s = Math.sin(rot);
    raw.buildings.push({ id: 'lot_' + i, footprint: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (c * u * w + s * v * d) / 2, z + (c * v * d - s * u * w) / 2]), cx: x, cz: z, rot, w, d, height, levels: Math.max(1, Math.round(height / 0.65)), landmark: null, name: '', frontage: 'street', zone, style: style || undefined }); });
}
export function lookOfRoads(L, J) {
  const line = J.reserve ? lineFinder(J.reserve) : null, at = new Map();
  for (const r of L.roads) {
    const w = J.ways[r.id.split(':')[0]] || '-', both = L.twinned?.has(r.id), way = w[0] !== '-' && !both, lanes = parseInt(w.slice(1), 10) || 0, marks = w.replace(/^.\d*/, '');
    if (J.waterfront?.has(r.id)) { r.look = { key: 'water', way: 0, bare: true }; continue; }
    if (r.kind === 'alley') continue;
    const bus = marks.includes('c') ? 'c' : marks.includes('b') ? 'b' : '', bike = marks.includes('g') ? 'g' : marks.includes('k') ? 'k' : '';
    at.set(r.id, r.points.slice());
    if (way && w[0] === 'r') r.points = r.points.slice().reverse();
    r.look = { key: `${way ? 1 : 0}${bus}${bike}${lanes > 2 && !way ? 'm' : ''}`, way: way ? 1 : 0, bus, bike, mid: lanes > 2 && !way };
  }
  // (a piece of the car net runs as its road was drawn, or the other way about)
  const far = (p, pts) => { let best = 1e9, s = 0, at = 0; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, l = Math.hypot(dx, dz) || 1e-6, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (l * l))), d = Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t); if (d < best) { best = d; at = s + l * t; } s += l; } return at; };
  const raw = new Map(L.roads.map((r) => [r.id, at.get(r.id) || r.points])), names = new Map(L.roads.map((r) => [r.id, r.name]));
  for (const e of L.netRoads) {
    const id = e.road, w = J.ways[id] || '-', n = e.points.length; e.net = { name: names.get(id) || '' }; if (w.includes('c')) e.net.bus = 'c';
    if (J.waterfront?.has(id)) {
      const m = e.points[n >> 1], q = line.at(m[0], m[1], 3), way = w[0] !== '-';
      // (as wide as the bed is anywhere beside it)
      let wide = q ? J.reserve[q.i][2] : 1.55; for (const p of e.points) { const o = line.at(p[0], p[1], 3); if (o) wide = Math.max(wide, J.reserve[o.i][2]); } e.net.median = wide + 0.05;
      if (way) { // (each of the two lines keeps to its own side: northbound east of the tracks. The reserve is drawn from the north)
        const a = line.at(e.points[0][0], e.points[0][1], 3), b = line.at(e.points[n - 1][0], e.points[n - 1][1], 3), back = w[0] === 'r';
        if (back) e.points = e.points.slice().reverse(); e.net.way = 1; if (!a && !b) delete e.net.median;
      }
      continue;
    }
    if (w[0] === '-' || !raw.has(id) || L.twinned?.has(id)) continue;
    const pts = raw.get(id), on = far(e.points[n - 1], pts) >= far(e.points[0], pts);
    if (on === (w[0] === 'r')) e.points = e.points.slice().reverse();
    e.net = { ...e.net, way: 1 };
  }
}

/** The car net without the little links between the two carriageways that would lead over the reserve where it is whole. */
export function offReserve(list, J, runs) {
  const f = lineFinder(J.reserve), on = (x, z) => { const q = f.at(x, z, 4); return !!q && q.a < J.reserve[q.i][2] - 0.5 && runs.some(([a, b]) => q.i > a && q.i < b - 1); };
  return list.filter((r) => { if (r.net?.median || r.net?.name) return true; let n = 0, all = 0; for (let i = 0; i + 1 < r.points.length; i++) for (const t of [0.25, 0.5, 0.75]) { all++; if (on(r.points[i][0] + (r.points[i + 1][0] - r.points[i][0]) * t, r.points[i][1] + (r.points[i + 1][1] - r.points[i][1]) * t)) n++; } return n < all * 0.34; });
}

/** The car net's pieces joined where the survey left a hair between them: points within `reach` of one another become one, and a street that
 *  another crosses or ends at has a corner there (not over or under it: `apart` says which two do not meet). */
export function joinNet(list, apart = () => false, reach = 0.45) {
  const C = 4, cells = new Map(), key = (x, z) => Math.floor(x / C) * 8192 + Math.floor(z / C);
  const weld = (p) => {
    for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const q of cells.get(key(p[0] + i * C, p[1] + k * C)) || []) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < reach) return q;
    const k = key(p[0], p[1]), l = cells.get(k); if (l) l.push(p); else cells.set(k, [p]); return p;
  };
  const out = list.map((r) => ({ ...r, points: r.points.map(weld).filter((p, i, a) => !i || p !== a[i - 1]) })).filter((r) => r.points.length > 1);
  const G = 16, grid = new Map(), segs = []; out.forEach((r, ri) => { for (let i = 0; i + 1 < r.points.length; i++) segs.push({ ri, i, a: r.points[i], b: r.points[i + 1], cut: null }); });
  for (const s of segs) for (let i = Math.floor((Math.min(s.a[0], s.b[0]) - 1) / G); i <= Math.floor((Math.max(s.a[0], s.b[0]) + 1) / G); i++) for (let k = Math.floor((Math.min(s.a[1], s.b[1]) - 1) / G); k <= Math.floor((Math.max(s.a[1], s.b[1]) + 1) / G); k++) { const c = i * 8192 + k, l = grid.get(c); if (l) l.push(s); else grid.set(c, [s]); }
  const done = new Set(), cut = (s, t, p) => (s.cut ||= []).push([t, p]); let joined = 0;
  segs.forEach((s, i) => { s.n = i; });
  for (const l of grid.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const s = l[i], t = l[j], id = s.n < t.n ? s.n * 65536 + t.n : t.n * 65536 + s.n; if (done.has(id)) continue; done.add(id);
    if (s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) continue;
    const ux = s.b[0] - s.a[0], uz = s.b[1] - s.a[1], vx = t.b[0] - t.a[0], vz = t.b[1] - t.a[1], det = ux * vz - uz * vx, lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); if (Math.abs(det) < 0.2 * lu * lv) continue;
    const wx = t.a[0] - s.a[0], wz = t.a[1] - s.a[1], p = (wx * vz - wz * vx) / det, q = (wx * uz - wz * ux) / det, e = 0.4 / lu, f = 0.4 / lv; if (p < -e || p > 1 + e || q < -f || q > 1 + f || apart(out[s.ri], out[t.ri])) continue;
    // (at an end of one of them that end is the corner; else a new one)
    const at = p * lu < 0.4 ? s.a : (1 - p) * lu < 0.4 ? s.b : q * lv < 0.4 ? t.a : (1 - q) * lv < 0.4 ? t.b : weld([s.a[0] + ux * p, s.a[1] + uz * p]);
    if (at !== s.a && at !== s.b) cut(s, p, at); if (at !== t.a && at !== t.b) cut(t, q, at); joined++;
  }
  const cuts = new Map(); for (const s of segs) if (s.cut) cuts.set(s.ri * 4096 + s.i, s.cut.sort((a, b) => a[0] - b[0]).map((c) => c[1]));
  out.forEach((r, ri) => { r.points = r.points.flatMap((p, i) => [p, ...(cuts.get(ri * 4096 + i) || [])]).filter((p, i, a) => !i || p !== a[i - 1]); });
  joinNet.joined = joined; return out;
}

/** The planted islands between the buses' lanes in the middle of Van Ness Avenue and the cars' lanes beside them (2022): a strip on either side
 *  of every run of the lines (each a list of points) that `open`(x, z) leaves clear, `off` from the middle. kerb and bed: { pos, uv, idx };
 *  spots: [x, z, how far along, its number], one a unit, for what grows there. */
export function medians(lines, { open, off = 1.84, half = 0.2, y = 0.09, tile = 1.5 }) {
  const kerb = { pos: [], uv: [], idx: [] }, bed = { pos: [], uv: [], idx: [] }, spots = [], took = new Map(), cell = (x, z) => Math.round(x / 2) * 8192 + Math.round(z / 2); let runs = 0;
  const quad = (to, P, k = tile) => { const v = to.pos.length / 3; for (const [x, h, z] of P) { to.pos.push(x, h, z); to.uv.push(x / k, (z + h) / k); } to.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  lines.forEach((pts, li) => {
    const P = []; let left = 0; // (every half unit: x, z, and the way to the right)
    for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, l = Math.hypot(dx, dz); if (l < 1e-6) continue; for (; left <= l; left += 0.5) P.push([ax + dx * left / l, az + dz * left / l, -dz / l, dx / l]); left -= l; }
    for (const s of [-1, 1]) {
      let run = [];
      const lay = () => {
        if (run.length > 6) {
          const at = (i, o, h) => { const [x, z, rx, rz] = run[i]; return [x + rx * o, h, z + rz * o]; }, n = run.length - 1, a = off * s - half, b = off * s + half; runs++;
          for (let i = 0; i < n; i++) { quad(kerb, [at(i, a, y), at(i, b, y), at(i + 1, b, y), at(i + 1, a, y)]); quad(kerb, [at(i, a, 0.03), at(i, a, y), at(i + 1, a, y), at(i + 1, a, 0.03)]); quad(kerb, [at(i + 1, b, 0.03), at(i + 1, b, y), at(i, b, y), at(i, b, 0.03)]); }
          quad(kerb, [at(0, b, 0.03), at(0, b, y), at(0, a, y), at(0, a, 0.03)]); quad(kerb, [at(n, a, 0.03), at(n, a, y), at(n, b, y), at(n, b, 0.03)]);
          for (let i = 1; i < n - 1; i++) quad(bed, [at(i, a + 0.07, y + 0.016), at(i, b - 0.07, y + 0.016), at(i + 1, b - 0.07, y + 0.016), at(i + 1, a + 0.07, y + 0.016)], 3);
          for (let i = 2; i < n - 1; i += 2) { const p = at(i, off * s, 0); spots.push([p[0], p[2], i / 2, spots.length]); }
        }
        run = [];
      };
      for (const p of P) { const x = p[0] + p[2] * off * s, z = p[1] + p[3] * off * s, k = cell(x, z), was = took.get(k); if (!open(x, z) || (was !== undefined && was !== li * 2 + (s > 0 ? 1 : 0))) { lay(); continue; } took.set(k, li * 2 + (s > 0 ? 1 : 0)); run.push(p); }
      lay();
    }
  });
  return { kerb, bed, spots, runs };
}

/** Where two side streets cross no avenue's paint reaches (streets.js marks what comes out into an avenue): two lines to walk between on every
 *  side, the bar to stop at, and STOP on the roadway where there are no lights (lit(x, z)). net: of the side streets alone; ave(x, z, pad): on
 *  an avenue. { pos, uv, idx } of flat quads. */
const LETTERS = { S: [[0, 0, 3, 1], [0, 1, 1, 1], [0, 2, 3, 1], [2, 3, 1, 1], [0, 4, 3, 1]], T: [[0, 0, 3, 1], [1, 1, 1, 4]], O: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 0, 1, 1], [1, 4, 1, 1]], P: [[0, 0, 1, 5], [1, 0, 2, 1], [2, 1, 1, 1], [1, 2, 2, 1]] };
export function stopMarks(net, { ave = () => false, lit = () => false, words = true, y = 0.07 } = {}) {
  const pos = [], uv = [], idx = [], at = [], posts = [], N = net.nodes, C = 8, near = new Map(), key = (x, z) => Math.floor(x / C) * 8192 + Math.floor(z / C); let corners = 0;
  const meets = (n) => n.edges.length > 2; for (const n of N) if (meets(n)) { const k = key(n.x, n.z), l = near.get(k); if (l) l.push(n); else near.set(k, [n]); }
  const alone = (n) => { for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const o of near.get(key(n.x + i * C, n.z + k * C)) || []) if (o !== n && Math.hypot(o.x - n.x, o.z - n.z) < 7.5) return false; return true; };
  for (const n of N) {
    if (!meets(n) || !alone(n) || ave(n.x, n.z, 2.5)) continue;
    const arms = n.edges.map((i) => { const e = net.edges[i], s = N[e.a] === n ? 1 : -1; return { x: e.dx * s, z: e.dz * s, half: e.laneOff * 2, len: e.len, one: e.way ? (s > 0 ? 1 : -1) : 0 }; }); // (one 1: driven away from here only, -1: up to here only)
    if (arms.filter((a) => a.len > 5.5).length < 3) continue;
    corners++;
    for (const a of arms) {
      if (a.len < 5.5) continue;
      let from = 0; for (const b of arms) { const sin = Math.abs(a.x * b.z - a.z * b.x); if (sin > 0.5) from = Math.max(from, (b.half + a.half * Math.abs(a.x * b.x + a.z * b.z)) / sin); } if (!from || from > 5 || ave(n.x + a.x * (from + 2.4), n.z + a.z * (from + 2.4), 0.6)) continue;
      // t: on from the corner; o: to the right of who drives up to it; l along the street, w across
      const quad = (t, o, l, w) => { const v = pos.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const T = t + p * l / 2, O = o + q * w / 2; pos.push(n.x + a.x * T + a.z * O, y, n.z + a.z * T - a.x * O); uv.push(p, q); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
      for (const t of [0.35, 1.25]) quad(from + t, 0, 0.09, a.half * 2 - 0.2);
      at.push([n.x + a.x * (from + 0.8), n.z + a.z * (from + 0.8), a.x, a.z, a.half, 0]);
      if (a.one > 0) continue; quad(from + 1.7, a.one ? 0 : a.half / 2, 0.15, (a.one ? 2 : 1) * a.half - 0.3);
      if (!lit(n.x, n.z)) posts.push([n.x + a.x * (from + 1.5), n.z + a.z * (from + 1.5), a.x, a.z, a.half]);
      if (words && a.len > 9 && !lit(n.x, n.z)) [...'STOP'].forEach((c, i) => { for (const [u, r, w, h] of LETTERS[c]) quad(from + 2.1 + (r + h / 2) * 0.18, a.half / 2 + (i - 1.5) * 0.42 + (u + w / 2 - 1.5) * 0.1, h * 0.18, w * 0.1); });
    }
  }
  return { pos, uv, idx, corners, at, posts };
}

/** The posts with the red sign, at the kerb to the right of who drives up to the bar. posts: stopMarks'; free(x, z): room for one there. */
export function stopSigns(posts, hard, smooth, free) {
  let n = 0;
  for (const [x, z, ax, az, half] of posts) for (const o of [0.3, 0.55, 0.12]) {
    const X = x + az * (half + o), Z = z - ax * (half + o); if (!free(X, Z)) continue; n++;
    hard.piece(X, Z, 0.12, Math.atan2(ax, az), (a) => {
      const R = 0.1, ring = (r, d) => Array.from({ length: 8 }, (_, i) => { const t = Math.PI * (i + 0.5) / 4; return [Math.cos(t) * r, 0.52 + Math.sin(t) * r, d]; });
      a.box(0x8b9092, 0.022, 0.62, 0.022, 0, 0, -0.016).face(smooth(0xe9e9e4), ...ring(R, 0.004)).face(smooth(0xb3201f), ...ring(R * 0.9, 0.007)).face(smooth(0x9aa0a2), ...ring(R, -0.004).reverse());
      if (!hard.lite) a.text(0xf2f2ee, 'STOP', 0.062, 0, 0.489, 0.01, 0, 0.2);
    }, 0.05);
    break;
  }
  return n;
}

/** The street that runs at (x, z) as (dx, dz) does, the nearest: { half, off (its middle, to the right of the point), way (1: driven that way, -1: the
 *  other way only, 0: both), name } or null. */
export function roadFinder(roads, C = 12) {
  const cells = new Map(), key = (i, k) => i * 8192 + k;
  for (const r of roads) for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], T = r.width / 2 + 1; for (let q = Math.floor((Math.min(ax, bx) - T) / C); q <= Math.floor((Math.max(ax, bx) + T) / C); q++) for (let k = Math.floor((Math.min(az, bz) - T) / C); k <= Math.floor((Math.max(az, bz) + T) / C); k++) { const c = key(q, k), o = cells.get(c); if (o) o.push(r, i); else cells.set(c, [r, i]); } }
  return (x, z, dx, dz) => {
    const l = cells.get(key(Math.floor(x / C), Math.floor(z / C))); let best = null, bd = 1e9; if (!l) return null;
    for (let j = 0; j < l.length; j += 2) {
      const r = l[j], [ax, az] = r.points[l[j + 1]], [bx, bz] = r.points[l[j + 1] + 1], L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, dot = ux * dx + uz * dz; if (Math.abs(dot) < 0.92) continue;
      const t = Math.max(0, Math.min(L, (x - ax) * ux + (z - az) * uz)), px = ax + ux * t, pz = az + uz * t, d = Math.hypot(x - px, z - pz); if (d > r.width / 2 + 0.5 || d >= bd) continue;
      bd = d; best = { half: r.width / 2, off: (px - x) * -dz + (pz - z) * dx, way: r.look?.way ? Math.sign(dot) : 0, name: r.name || '' };
    }
    return best;
  };
}

/** The streets that stop in nothing, joined to where they go on. (The two carriageways of a street are laid on one line, and a stretch of one of
 *  them ends up to a few metres short of the next, or past it: all who came that way turned back against the traffic, and stood in one another
 *  on the Embarcadero, sixty to a heap.) A link is one way, from such an end to the nearest street that sets out ahead in the same direction. */
export function mendWays(list, reach = 6.5) {
  const key = (p) => Math.round(p[0] / 0.3) + ':' + Math.round(p[1] / 0.3), out = new Map(), links = [], unit = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const add = (p, q, r) => { if (key(p) === key(q)) return; const k = key(p); if (!out.has(k)) out.set(k, []); out.get(k).push({ p, d: unit(p, q), r }); };
  for (const r of list) for (let i = 0; i + 1 < r.points.length; i++) { add(r.points[i], r.points[i + 1], r); if (!r.net?.way) add(r.points[i + 1], r.points[i], r); }
  for (const r of list) for (const back of r.net?.way ? [false] : [false, true]) {
    const P = back ? r.points.slice().reverse() : r.points, p = P[P.length - 1], h = unit(P[P.length - 2], p), on = (out.get(key(p)) || []).filter((o) => dot(o.d, h) > -0.9), name = r.net?.name;
    if (on.length && (!name || on.some((o) => dot(o.d, h) > 0.5))) continue; // (one can turn off here: joined only to more of the same street)
    let best = null, least = reach;
    for (const l of out.values()) for (const o of l) {
      if (o.r === r || (on.length && o.r.net?.name !== name)) continue;
      const x = o.p[0] - p[0], z = o.p[1] - p[1], along = x * h[0] + z * h[1], d = Math.hypot(x, z);
      if (along > 0 && d > 0.3 && d < least && Math.abs(x * h[1] - z * h[0]) < 1.3 && dot(o.d, h) > 0.75) { least = d; best = o; }
    }
    if (best) links.push({ ...r, points: [p, best.p], net: { ...r.net, way: 1 } });
  }
  return [...list, ...links];
}

/** What can be driven into and not out of again is closed to the cars from its far end back: e.shut, 1: not from its a, 2: not from its b. A
 *  street of two ways is one to turn round in; who comes to the end of a one-way street at the edge of the map (rim) leaves the town there,
 *  and comes in by another: node.leaves, net.gates. */
export function openWays(net, rim) {
  const { nodes: N, edges: E } = net, S = E.length * 2, shut = new Uint8Array(S), ends = (s) => { const e = E[s >> 1]; return s & 1 ? [e.b, e.a] : [e.a, e.b]; };
  for (let s = 0; s < S; s++) if (s & 1 && E[s >> 1].way) shut[s] = 2;
  // (a stub no longer than a car or two, off a street and nowhere: cars turned round in it, in the lanes of the street)
  for (let n = 0; n < N.length; n++) if (N[n].edges.length === 1 && !rim(N[n].x, N[n].z)) {
    const way = []; let at = n, l = 0; for (let k = N[n].edges[0]; k !== undefined;) { way.push(k); l += E[k].len; at = E[k].a === at ? E[k].b : E[k].a; k = N[at].edges.length === 2 ? N[at].edges.find((q) => !way.includes(q)) : undefined; if (l > 6) break; }
    if (l < 6 && N[at].edges.length > 2) for (const k of way) for (const s of [k * 2, k * 2 + 1]) if (!shut[s]) shut[s] = 1;
  }
  // (Broadway comes to the Embarcadero twice on the map, a metre apart: the cars of the one drove through those of the other)
  for (const [x, z] of [[147.8, -79.3], [144.25, -77.66]]) for (const q of N) if (Math.hypot(q.x - x, q.z - z) < 0.12) for (const k of q.edges) for (const s of [k * 2, k * 2 + 1]) if (!shut[s]) shut[s] = 1;
  net.gates = []; for (let s = 0; s < S; s++) { const [from] = ends(s), q = N[from]; if (!shut[s] && rim(q.x, q.z) && q.edges.every((k) => E[k].way && E[k].a === from)) net.gates.push([s >> 1, from]); }
  const gates = net.gates.map(([k, from]) => k * 2 + (from === E[k].a ? 0 : 1));
  if (gates.length) for (let n = 0; n < N.length; n++) if (N[n].edges.length && rim(N[n].x, N[n].z) && N[n].edges.every((k) => E[k].way && E[k].b === n)) N[n].leaves = true;
  const next = (s) => { const [, to] = ends(s), k = s >> 1, l = []; if (N[to].leaves) return gates; for (const q of N[to].edges) { if (q === k) continue; for (const t of [q * 2, q * 2 + 1]) if (!shut[t] && ends(t)[0] === to) l.push(t); } if (!l.length && !E[k].way && !shut[s ^ 1]) l.push(s ^ 1); return l; };
  for (let pass = 0; pass < 12; pass++) {
    const to = Array.from({ length: S }, (_, s) => (shut[s] ? [] : next(s))), back = Array.from({ length: S }, () => []); to.forEach((l, s) => l.forEach((t) => back[t].push(s)));
    const flood = (g, s0) => { const seen = new Uint8Array(S), q = [s0]; seen[s0] = 1; for (let i = 0; i < q.length; i++) for (const t of g[q[i]]) if (!seen[t]) { seen[t] = 1; q.push(t); } return seen; };
    let home = null, most = 0; for (let i = 0; i < 9; i++) { let s = Math.floor(S * (i + 0.5) / 9); while (s < S && shut[s]) s++; if (s >= S) continue; const f = flood(to, s), b = flood(back, s); let n = 0; for (let k = 0; k < S; k++) n += f[k] & b[k]; if (n > most) { most = n; home = b; } }
    let more = 0; for (let s = 0; s < S; s++) if (!shut[s] && home && !home[s]) { shut[s] = 1; more++; }
    if (!more) break;
  }
  let n = 0; for (let s = 0; s < S; s++) if (shut[s] === 1) { E[s >> 1].shut = (E[s >> 1].shut || 0) | (s & 1 ? 2 : 1); n++; }
  return n;
}

/** Cars keep off the tracks in the streets that have them (e.keep, city.js laneOffset), off Market Street's red lanes and its islands; and
 *  none is parked where there is no room left for it: J.noPark. */
export function keepClear(net, J) {
  const T = [...J.track.cable, ...J.track.tram].filter((l) => l.length > 1).map((l) => lineFinder(l)), tight = [];
  for (const e of net.edges) {
    if (e.median) { tight.push(e); continue; } if (e.bus === 'c') { e.keep = 2.5; tight.push(e); continue; }
    const A = net.nodes[e.a], mx = A.x + e.dx * e.len / 2, mz = A.z + e.dz * e.len / 2, half = e.laneOff * 2, offs = [];
    for (const f of T) { const q = f.at(mx, mz, half + 0.3); if (q && Math.abs(q.dx * e.dx + q.dz * e.dz) > 0.95) offs.push((q.x - mx) * -e.dz + (q.z - mz) * e.dx); }
    if (!offs.length || e.len < 0.8) continue;
    const lim = half - 0.42; e.keep = e.way ? (() => { const o = offs.reduce((a, b) => a + b, 0) / offs.length; return Math.max(-lim, Math.min(lim, o > 0 ? o - 0.95 : o + 0.95)); })() : Math.min(lim, Math.max(...offs.map(Math.abs)) + 0.85);
    if (half < 2.6) tight.push(e);
  }
  // (and where the houses come up to the kerb: one lane each way, the pavement takes the outer one: J.kerbs, tools/build_sf_kerbs.py)
  const slim = new Set((J.narrow || []).map(([x, z]) => Math.round(x * 10) * 65536 + Math.round(z * 10)));
  if (slim.size) for (const e of net.edges) {
    if (e.keep !== undefined || e.median) continue; const A = net.nodes[e.a], X = Math.round((A.x + e.dx * e.len / 2) * 10), Z = Math.round((A.z + e.dz * e.len / 2) * 10);
    let is = false; for (let i = -1; i < 2 && !is; i++) for (let j = -1; j < 2 && !is; j++) is = slim.has((X + i) * 65536 + Z + j);
    if (is) { e.slim = true; const room = e.laneOff * 2 - 0.75; e.keep = e.way ? 0 : room / Math.min(4, Math.max(1, Math.floor(room / 0.78))) / 2; }
  }
  const kerbs = [];
  const cells = new Set(), C = 1.5, k = (x, z) => Math.round(x / C) * 8192 + Math.round(z / C);
  for (const e of tight) { const A = net.nodes[e.a], H = e.laneOff * 2 + 0.3; for (let t = 0; t <= e.len; t += 1) for (let o = -H; o <= H; o += 1) cells.add(k(A.x + e.dx * t - e.dz * o, A.z + e.dz * t + e.dx * o)); }
  const at = new Map(), K = 6; for (const r of J.kerbs || []) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } const o = kerbs.push(r) - 1; for (let i = Math.floor((x0 - 1) / K); i <= Math.floor((x1 + 1) / K); i++) for (let j = Math.floor((z0 - 1) / K); j <= Math.floor((z1 + 1) / K); j++) { const c = i * 8192 + j, l = at.get(c); if (l) l.push(o); else at.set(c, [o]); } }
  const inside = (r, x, z) => { let w = false; for (let i = 0, n = r.length, q = n - 2; i < n; q = i, i += 2) if ((r[i + 1] > z) !== (r[q + 1] > z) && x < (r[q] - r[i]) * (z - r[i + 1]) / (r[q + 1] - r[i + 1]) + r[i]) w = !w; return w; };
  J.onKerb = (x, z) => (at.get(Math.floor(x / K) * 8192 + Math.floor(z / K)) || []).some((o) => inside(kerbs[o], x, z));
  const AROUND = [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], [0.62, 0.62], [-0.62, 0.62], [0.62, -0.62], [-0.62, -0.62], [0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]];
  J.noPark = (x, z) => cells.has(k(x, z)) || (kerbs.length > 0 && AROUND.some(([a, b]) => J.onKerb(x + a, z + b)));
}

/** The pavement built out over asphalt no car crosses (J.kerbs), raised, with its edge: { top, side } as [pos, uv, idx]. */
export function builtOut(J, triangulate, tile, Y = 0.085) {
  const top = [[], [], []], side = [[], [], []];
  for (const r of J.kerbs || []) {
    const n = r.length / 2, v = top[0].length / 3; for (let i = 0; i < n; i++) { top[0].push(r[i * 2], Y, r[i * 2 + 1]); top[1].push(r[i * 2] / tile, r[i * 2 + 1] / tile); }
    for (const [a, b, c] of triangulate(r)) { const s = (r[b * 2] - r[a * 2]) * (r[c * 2 + 1] - r[a * 2 + 1]) - (r[b * 2 + 1] - r[a * 2 + 1]) * (r[c * 2] - r[a * 2]); top[2].push(v + a, v + (s > 0 ? c : b), v + (s > 0 ? b : c)); }
    let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [p, q] = area > 0 ? [i, j] : [j, i], ax = r[p * 2], az = r[p * 2 + 1], bx = r[q * 2], bz = r[q * 2 + 1], w = side[0].length / 3, l = Math.hypot(bx - ax, bz - az) || 1;
      side[0].push(ax, 0.03, az, bx, 0.03, bz, bx, Y, bz, ax, Y, az); side[1].push(0, 0, l, 0, l, 0.1, 0, 0.1); side[2].push(w, w + 2, w + 1, w, w + 3, w + 2);
    }
  }
  return { top, side };
}

/** A crossing on every arm of every corner. laid: those that are there, [[x, z, dx, dz, half, bars], ..] (streets.js, stopMarks): the ones of two
 *  lines get their bars; and where an arm has none, because it comes in at a slant or its corner lies close to another, one is laid as near the corner
 *  as the whole of it lies on this street alone. */
export function crossings(chains, laid, { side = true, y = 0.075, skip = () => false } = {}) {
  const WALK = 1.3, pos = [], uv = [], idx = [], C = 5, cells = new Map(), key = (i, k) => i * 8192 + k, added = [];
  const bar = (x, z, dx, dz, l, w) => { const v = pos.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + dx * p * l / 2 - dz * q * w / 2, y, z + dz * p * l / 2 + dx * q * w / 2); uv.push(p, q); } idx.push(v, v + 2, v + 1, v, v + 3, v + 2); };
  const ladder = (x, z, dx, dz, half, l) => { const w = half * 2 - 0.5, n = Math.max(3, Math.floor(w / 0.5)); for (let k = 0; k < n; k++) { const o = -w / 2 + (k + 0.5) * w / n; bar(x - dz * o, z + dx * o, dx, dz, l, 0.25); } };
  const near = new Map(), note = (q) => { const k = key(Math.floor(q[0] / C), Math.floor(q[1] / C)), l = near.get(k); if (l) l.push(q); else near.set(k, [q]); };
  const by = (x, z, reach, dx, dz) => { for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const q of near.get(key(Math.floor(x / C) + i, Math.floor(z / C) + k)) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < reach * (Math.abs(q[2] * dx + q[3] * dz) > 0.9 ? 1 : 0.5)) return true; } return false; };
  for (const q of laid) { note(q); if (!q[5] && side) ladder(q[0], q[1], q[2], q[3], q[4] + 0.1, 0.76); }
  const streets = chains.filter((c) => !c.free && c.kind !== 'alley');
  for (const c of streets) for (let i = 0; i + 1 < c.pts.length; i++) {
    const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; const s = { c, ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l }, T = c.hw;
    for (let q = Math.floor((Math.min(ax, bx) - T) / C); q <= Math.floor((Math.max(ax, bx) + T) / C); q++) for (let k = Math.floor((Math.min(az, bz) - T) / C); k <= Math.floor((Math.max(az, bz) + T) / C); k++) { const o = key(q, k), t = cells.get(o); if (t) t.push(s); else cells.set(o, [s]); }
  }
  // (what other street than c lies here: 1 across, 2 beside it, 0 none)
  const over = (x, z, dx, dz, c) => {
    let v = 0;
    for (const s of cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []) {
      if (s.c === c) continue; const rx = x - s.ax, rz = z - s.az, t = rx * s.dx + rz * s.dz; if (t < -0.05 || t > s.l + 0.05 || Math.abs(rz * s.dx - rx * s.dz) > s.c.hw) continue;
      if (Math.abs(s.dx * dx + s.dz * dz) < 0.95) return 1; v = 2;
    }
    return v;
  };
  for (const c of streets) {
    if (c.road?.noZebra || c.road?.look?.key === 'water' || (!side && !c.ave)) continue;
    const S = 0.2, P = []; // (the street walked by steps: [x, z, dx, dz, free])
    for (let i = 0, t = 0; i + 1 < c.pts.length; i++) { const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; const dx = (bx - ax) / l, dz = (bz - az) / l; for (; t < l; t += S) P.push([ax + dx * t, az + dz * t, dx, dz]); t -= l; }
    for (const p of P) { let v = 0; for (const o of [0, -0.5, 0.5, -0.92, 0.92]) { const r = over(p[0] - p[3] * o * c.hw, p[1] + p[2] * o * c.hw, p[2], p[3], c); if (r === 1) { v = 1; break; } if (r > v) v = r; } p.push(v); }
    const need = Math.ceil((WALK + 0.3) / S);
    for (let a = 0; a < P.length;) {
      if (P[a][4]) { a++; continue; } let b = a; while (b + 1 < P.length && !P[b + 1][4]) b++;
      const lead = a > 0 && P[a - 1][4] === 1, tail = b + 1 < P.length && P[b + 1][4] === 1, n = b - a + 1;
      for (const [yes, m] of [[lead, a + (need >> 1)], [tail, b - (need >> 1)]]) {
        if (!yes || n < need || (lead && tail && n < need * 2.6 && m !== a + (need >> 1))) continue; const [x, z, dx, dz] = P[m];
        if (by(x, z, 4.2, dx, dz) || skip(x, z)) continue;
        const q = [x, z, dx, dz, c.hw, 1]; note(q); added.push(q); ladder(x, z, dx, dz, c.hw, WALK);
      }
      a = b + 1;
    }
  }
  return { pos, uv, idx, added };
}

/** Where the reserve is whole and where a street runs through it: [[i0, i1], ..], runs of its points. cross(x, z, pad): on a street
 *  that is not the waterfront's own. */
export function reserveRuns(J, cross, skip = () => false) {
  const R = J.reserve, out = []; let a = -1;
  for (let i = 0; i < R.length; i++) {
    const shut = cross(R[i][0], R[i][1], 1.75) || skip(R[i][0], R[i][1]);
    if (!shut && a < 0) a = i;
    if ((shut || i === R.length - 1) && a >= 0) { const b = shut ? i - 1 : i; if (b - a >= 2) out.push([a, b]); a = -1; }
  }
  return out;
}

/** The survey's palms along the waterfront, set in two rows on the reserve's edges: what of trees is left, and the palms [x, z, kind, where on it]. */
export function reservePalms(J, trees) {
  const R = J.reserve, line = lineFinder(R), rows = { 1: [], '-1': [] }, rest = [];
  for (const t of trees) {
    const q = t[2] === 'palm' ? line.at(t[0], t[1], 6) : null;
    if (!q || q.a > R[q.i][2] + 2.3) { rest.push(t); continue; }
    rows[q.d < 0 ? -1 : 1].push(q);
  }
  const palms = [];
  for (const s of [-1, 1]) { let last = -9; for (const q of rows[s].sort((a, b) => a.s - b.s)) { if (q.s - last < 1.5) continue; last = q.s; const o = s * (R[q.i][2] - 0.17); palms.push([q.x - q.dz * o, q.z + q.dx * o, 'palm', q.i]); } }
  return { rest, palms };
}
