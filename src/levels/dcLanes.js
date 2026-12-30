// Washington's streets by what is marked on them: which way each runs, the red lanes of the buses, the cycle lanes at the
// kerb and beside the parked cars, the two-way tracks of 15th and 9th Street and the one down the middle of Pennsylvania
// Avenue; and where the kerb comes in before the houses. From assets/levels/dc_lanes.json (tools/build_dc_lanes.py); drawn by
// streets.js, driven by city.js, both by road.rule.
const PARK = 0.74, LANE = 0.42, TRACK = 0.56, PAIR = 0.92, MID = 0.62;
const LEAVE = /Circle|Bridge|Tunnel|Expressway|Freeway|Parkway|Highway|Capitol Driveway|Capitol Plaza|Ellipse Road|Boundary Drive/;

// (brick: all of the pavement on Capitol Hill and in old Foggy Bottom, a strip along the kerb downtown and down Pennsylvania Avenue)
function brick(r) {
  const [x, z] = r.points[r.points.length >> 1];
  if ((x > 385 && z < 165 && z > -160 && r.width < 6 && !/Capitol|Union/.test(r.name)) || (x < -285 && z < -120 && r.width < 6) || (x > 455 && z < -160)) return 'all';
  return (z < -128 && x > -300 && x < 385 && !/Lafayette|Jackson|Madison/.test(r.name)) || /^Pennsylvania Avenue (Northwest|Southeast)/.test(r.name) || (x > 385 && z < 165 && z > -160 && r.width > 6 && /Independence|Constitution|Massachusetts|New Jersey|Maryland/.test(r.name)) ? 'edge' : '';
}

function rule(r, m, way) {
  if (r.expressway || r.kind === 'alley' || LEAVE.test(r.name) || r.width < 4) return null;
  // (k: how far from the middle the kerb is, where houses stand at the lanes and a pavement is laid before them)
  const big = r.width > 6, h = r.width / 2, k = m?.k && m.k < h ? m.k : 0, walk = brick(r), w = k || h, tracks = [], left = { x: -w + 0.1 }, right = { x: w - 0.1 };
  let park = ''; const mark = (m?.bus ? 'bus ' : '') + (m?.mid ? 'mid ' : '') + (k || '') + walk, key = [mark + (m?.l || ''), mark + (m?.r || '')];
  // From the kerb inwards, along the points of the road: a track at the kerb, or the parked cars and a lane beside them
  for (const [side, e, s] of [['l', left, -1], ['r', right, 1]]) {
    const v = m?.[side], fwd = way || s; // (which way that side drives)
    if ((v === 'pair' || v === 'track') && w > (big ? 2 : 1.6)) { const l = v === 'pair' ? PAIR : TRACK; tracks.push({ o: s * (w - 0.06 - l / 2), w: l, two: v === 'pair', way: fwd, posts: -s, green: true }); e.x = s * (w - 0.06 - l - 0.2); continue; }
    if (!k && !(m?.bus && s === (way || s)) && !(big && !way && m?.mid)) { e.x = s * (h - PARK); park += (way || 1) === s || !way ? 'r' : 'l'; }
    if (v === 'lane' && Math.abs(e.x) > (big ? 1.9 : 1.4)) { const l = big ? 0.5 : LANE; tracks.push({ o: e.x - s * l / 2, w: l, two: false, way: fwd, posts: 0, green: big }); e.x -= s * (l + 0.04); }
  }
  if (m?.mid) tracks.push({ o: 0, w: MID * 2, two: true, way: 1, posts: 2, green: true });
  const both = { loose: true, key, w: r.width, big, bus: m?.bus || 0, tracks, ...(k ? { kerb: k } : null), ...(walk ? { walk } : null) };
  if (!way) {
    const lo = m?.mid ? MID + 0.24 : big ? 0.08 : 0.04, hi = Math.min(right.x, -left.x);
    // (both sides of a street have the cars or neither: a track at one side takes the other's bays)
    return { ...both, two: true, lo, hi, n: Math.max(1, Math.floor((hi - lo) / (big ? 0.75 : 0.98) + 0.03)), median: 0, open: !!m?.mid, park: park.length > 1 ? 'r' : '' };
  }
  const lo = way > 0 ? left.x : -right.x, hi = way > 0 ? right.x : -left.x;
  return { ...both, two: false, lo, hi, n: Math.max(1, Math.min(5, Math.floor((hi - lo) / (big ? 0.95 : 1.3) + 0.03))), park };
}

/** The layout's streets with their rules, once the lots are cut to them. */
export function lanesInLayout(L, S) {
  L.lanes = S; const by = new Map();
  for (const r of L.roads) { const w = S.ways[r.id]; if (w) r.way = w; const u = rule(r, S.lanes[r.id], w || 0); if (u) { r.rule = u; by.set(r.id, r); } else if (w) delete r.way; }
  for (const e of L.netRoads) { const r = by.get(e.road); if (r) { e.rule = r.rule; if (r.way) e.way = r.way; } }
}
