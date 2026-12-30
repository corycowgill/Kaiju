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
  const cells = new Set(), C = 1.5, k = (x, z) => Math.round(x / C) * 8192 + Math.round(z / C);
  for (const e of tight) { const A = net.nodes[e.a], H = e.laneOff * 2 + 0.3; for (let t = 0; t <= e.len; t += 1) for (let o = -H; o <= H; o += 1) cells.add(k(A.x + e.dx * t - e.dz * o, A.z + e.dz * t + e.dx * o)); }
  J.noPark = (x, z) => cells.has(k(x, z));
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
