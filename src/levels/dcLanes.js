// Washington's streets by what is marked on them: which way each runs, the red lanes of the buses, the cycle lanes at the
// kerb and beside the parked cars, the two-way tracks of 15th and 9th Street and the one down the middle of Pennsylvania
// Avenue. From assets/levels/dc_lanes.json (tools/build_dc_lanes.py); drawn by streets.js, driven by city.js, both by road.rule.
const PARK = 0.74, LANE = 0.42, TRACK = 0.56, PAIR = 0.92, MID = 0.62;
const LEAVE = /Circle|Bridge|Tunnel|Expressway|Freeway|Parkway|Highway|Capitol Driveway|Capitol Plaza|Ellipse Road|Boundary Drive/;

function rule(r, m, way) {
  if (r.expressway || r.kind === 'alley' || LEAVE.test(r.name) || r.width < 4) return null;
  const big = r.width > 6, h = r.width / 2, tracks = [], left = { x: -h + 0.1 }, right = { x: h - 0.1 };
  let park = ''; const mark = (m?.bus ? 'bus ' : '') + (m?.mid ? 'mid ' : ''), key = [mark + (m?.l || ''), mark + (m?.r || '')];
  // From the kerb inwards, along the points of the road: a track at the kerb, or the parked cars and a lane beside them
  for (const [side, e, s] of [['l', left, -1], ['r', right, 1]]) {
    const v = m?.[side], fwd = way || s; // (which way that side drives)
    if (v === 'pair' || v === 'track') { const w = v === 'pair' ? PAIR : TRACK; tracks.push({ o: s * (h - 0.06 - w / 2), w, two: v === 'pair', way: fwd, posts: -s, green: true }); e.x = s * (h - 0.06 - w - 0.2); continue; }
    const cars = !(m?.bus && s === (way || s)) && !(big && !way && m?.mid);
    if (cars) { e.x = s * (h - PARK); park += (way || 1) === s || !way ? 'r' : 'l'; }
    if (v === 'lane') { const w = big ? 0.5 : LANE; tracks.push({ o: e.x - s * w / 2, w, two: false, way: fwd, posts: 0, green: big }); e.x -= s * (w + 0.04); }
  }
  if (m?.mid) tracks.push({ o: 0, w: MID * 2, two: true, way: 1, posts: 2, green: true });
  if (!way) {
    const lo = m?.mid ? MID + 0.24 : big ? 0.08 : 0.04, hi = Math.min(right.x, -left.x);
    // (both sides of a street have the cars or neither: a track at one side takes the other's bays)
    return { loose: true, key, w: r.width, big, two: true, lo, hi, n: Math.max(1, Math.floor((hi - lo) / (big ? 0.84 : 0.98))), bus: m?.bus || 0, median: 0, open: !!m?.mid, park: park.length > 1 ? 'r' : '', tracks };
  }
  const lo = way > 0 ? left.x : -right.x, hi = way > 0 ? right.x : -left.x;
  return { loose: true, key, w: r.width, big, two: false, lo, hi, n: Math.max(1, Math.min(5, Math.floor((hi - lo) / (big ? 0.95 : 1.3)))), bus: m?.bus || 0, park, tracks };
}

/** The layout's streets with their rules, once the lots are cut to them. */
export function lanesInLayout(L, S) {
  L.lanes = S; const by = new Map();
  for (const r of L.roads) { const w = S.ways[r.id]; if (w) r.way = w; const u = rule(r, S.lanes[r.id], w || 0); if (u) { r.rule = u; by.set(r.id, r); } else if (w) delete r.way; }
  for (const e of L.netRoads) { const r = by.get(e.road); if (r) { e.rule = r.rule; if (r.way) e.way = r.way; } }
}
