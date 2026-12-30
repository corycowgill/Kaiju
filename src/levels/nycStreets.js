// New York's streets by their names: which way each runs, how wide its roadway is between two real pavements, and what is
// marked on it (the red lanes for buses, the green ones for bicycles). The ways come from the survey (assets/levels/nyc_streets.json,
// tools/build_nyc_streets.py); the widths are the city's own, at .2 u a metre, with lanes as wide as the game's cars need.
import { inYard } from './nycYard.js';
import { raiseRoads } from './nycDecks.js';
import { lotsInLayout } from './nycLots.js';
const PARK = 0.74, BIKE = 0.46;
// w: the roadway. bus: lanes at the right kerb, bike: a cycle lane at the left one, park: which kerbs cars stand at.
const ONE = {
  '1st Avenue': { w: 4.5, bus: 1, bike: 1, park: 'l' }, '2nd Avenue': { w: 4.5, bus: 1, bike: 1, park: 'l' }, '3rd Avenue': { w: 4.4, bus: 1, park: 'l' },
  'Lexington Avenue': { w: 3.3, bus: 1, park: 'l' }, 'Madison Avenue': { w: 3.4, bus: 1 }, '5th Avenue': { w: 4, bus: 2 }, '6th Avenue': { w: 4.5, bus: 1, bike: 1, park: 'l' },
  '7th Avenue': { w: 4.4, park: 'lr' }, Broadway: { w: 3.5, bike: 1, park: 'l' }, '8th Avenue': { w: 4.6, bus: 1, bike: 1, park: 'l' }, '9th Avenue': { w: 4.5, bike: 1, park: 'lr' },
  'Columbus Avenue': { w: 4.5, bike: 1, park: 'lr' }, 'Amsterdam Avenue': { w: 4.5, bike: 1, park: 'lr' }, '10th Avenue': { w: 4.4, park: 'lr' }, '11th Avenue': { w: 4.4, park: 'lr' }, 'Columbus Circle': { w: 2.45 }, 'Park Avenue Service Road': { w: 1.7 }, // (two lanes round it, and nobody parks there)
};
const TWO = {
  'Park Avenue': { w: 7, median: 0.62, park: 'r' }, '12th Avenue': { w: 7, median: 0.5 }, 'West 34th Street': { w: 4.4, bus: 1 }, 'East 34th Street': { w: 4.4, bus: 1 }, 'West 42nd Street': { w: 4.4, bus: 1 }, 'East 42nd Street': { w: 4.4, bus: 1 },
  'West 57th Street': { w: 4.4 }, 'East 57th Street': { w: 4.4 }, 'West 23rd Street': { w: 4.4 }, 'West 72nd Street': { w: 4.4, park: 'r' }, 'East 72nd Street': { w: 4.4, park: 'r' }, 'East 79th Street': { w: 4.4, park: 'r' }, 'Central Park South': { w: 4.2 }, 'Central Park West': { w: 4.2, park: 'r' },
  'York Avenue': { w: 4.4, park: 'r' }, 'West End Avenue': { w: 4.4, park: 'r' }, 'Sutton Place': { w: 4.4, park: 'r' }, 'Sutton Place South': { w: 4.2, park: 'r' }, '11th Avenue': { w: 4.4 }, Broadway: { w: 5, median: 0.4, park: 'r' }, 'Park Avenue South': { w: 5.6, median: 0.4, park: 'r' }, '10th Avenue': { w: 4.4, park: 'r' }, '1st Avenue': { w: 4.4 },
};
// (Seventh between 42nd and 47th Street: three lanes, the rest of the square is for walking)
const bowtie = (r) => r.name === '7th Avenue' && r.points.every(([x, z]) => z > 49 && z < 122);
const LEAVE = /^(|.*(Drive|Loop Road|Transverse|Tunnel|Expressway|Bridge|Highway|Approach|Exit).*)$/;

/** What a street of that name is like, or null for one that stays as the map has it. */
function rule(r) {
  if (LEAVE.test(r.name) || r.expressway || r.kind === 'alley') return null;
  const own = bowtie(r) ? { w: 3.3 } : r.way ? ONE[r.name] : TWO[r.name] || ONE[r.name], o = own || (r.way ? { w: 2.45, park: 'lr' } : { w: 2.9, park: 'r' }), h = o.w / 2, park = o.park || '', big = !!own;
  const hi = h - (park.includes('r') ? PARK : 0.1);
  if (!r.way) { const lo = o.median || (big ? 0.08 : 0.04); return { w: o.w, big, two: true, lo, hi, n: Math.max(1, Math.round((hi - lo) / 1.08)), bus: o.bus || 0, median: o.median || 0, park }; }
  const lo = -h + (o.bike ? BIKE + 0.16 : 0) + (park.includes('l') ? PARK : 0.1);
  return { w: o.w, big, two: false, lo, hi, n: Math.max(1, Math.round((hi - lo) / 1.02)), bus: o.bus || 0, bike: o.bike ? BIKE : 0, park };
}

/** The layout's streets as they are, once the lots are cut to them. */
export function streetsInLayout(L, S) {
  L.streets = S; raiseRoads(L, S); lotsInLayout(L);
  L.parks = L.parks.filter((p) => !(p.polygon.length < 6 && p.polygon.every((q) => inYard(...q)))); // (a lawn and a car park drawn over the rail yard)
  if (L.trees) L.trees = L.trees.filter((t) => !inYard(t[0], t[1], 5));
  const by = new Map();
  for (const r of L.roads) {
    const w = S.ways[r.id]; if (w) r.way = w;
    const u = rule(r); if (!u) continue;
    r.rule = u; r.width = u.w; by.set(r.id, r);
  }
  for (const e of L.netRoads) { const r = by.get(e.road); if (r) { e.width = r.width; e.rule = r.rule; if (r.way) e.way = r.way; } }
  joinEnds(L.netRoads);
}

/** For the cars only: the links over an avenue's middle, and a few side streets, end on a street that has no point there, or just short of it. They
 *  drove in, turned round and stood in a heap at its mouth. Such an end becomes a point of the street it meets (not a tunnel's or a raised road's). */
function joinEnds(roads) {
  const key = (p) => Math.round(p[0] / 0.3) + ':' + Math.round(p[1] / 0.3), count = new Map(); // (the net's own way of telling one point from another)
  for (const r of roads) r.points.forEach((p, i) => { const k = key(p); count.set(k, (count.get(k) || 0) + (i && i < r.points.length - 1 ? 2 : 1)); });
  for (const r of roads) for (const last of [false, true]) {
    if (r.ride || r.points.length < 2) continue;
    const i = last ? r.points.length - 1 : 0, p = r.points[i]; if (count.get(key(p)) !== 1) continue;
    let best = r.way ? 0.7 : 2.6, at = null;
    for (const o of roads) if (o !== r && !o.ride) for (let k = 0; k + 1 < o.points.length; k++) {
      const [ax, az] = o.points[k], [bx, bz] = o.points[k + 1], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; if (l < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l)), x = ax + dx * t, z = az + dz * t, d = Math.hypot(p[0] - x, p[1] - z);
      if (d < best) { best = d; at = { o, k, t, x, z, l: Math.sqrt(l) }; }
    }
    if (!at) continue;
    // (at the street's own point where that is near, else at a new one)
    const { o, k, t, l } = at, q = t * l < 0.4 ? o.points[k] : (1 - t) * l < 0.4 ? o.points[k + 1] : [at.x, at.z];
    if (q[0] === at.x && q[1] === at.z && t > 0 && t < 1) o.points = [...o.points.slice(0, k + 1), q, ...o.points.slice(k + 1)];
    if (best < 0.6) r.points = r.points.map((v, j) => (j === i ? [...q] : v)); else r.points = last ? [...r.points, [...q]] : [[...q], ...r.points];
    count.set(key(q), 3);
  }
}

/** The pavements as walks, a stretch between two corners each: { x0, z0, x1, z1, nx, nz (to the roadway), big, name }, along the middle of the pavement. free(x, z): where one can walk. */
export function walksOf(roads, free) {
  const out = [];
  for (const r of roads) {
    const u = r.rule; if (!u) continue;
    for (const s of [-1, 1]) {
      const off = s * (u.w / 2 + (u.big ? 0.42 : 0.27)); let run = null;
      const end = () => { if (run && Math.hypot(run.x1 - run.x0, run.z1 - run.z0) > 2) out.push(run); run = null; };
      for (let i = 0; i + 1 < r.points.length; i++) {
        const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
        const dx = (bx - ax) / l, dz = (bz - az) / l; if (run && dx * run.nz * -s + dz * run.nx * s < 0.97) end(); // (a bend: another walk)
        for (let t = 0; t <= l; t += 0.5) {
          const x = ax + dx * t - dz * off, z = az + dz * t + dx * off;
          if (!free(x, z)) { end(); continue; }
          if (!run) run = { x0: x, z0: z, x1: x, z1: z, nx: dz * s, nz: -dx * s, big: u.big, name: r.name }; else { run.x1 = x; run.z1 = z; if (Math.hypot(x - run.x0, z - run.z0) > 22) { end(); run = { x0: x, z0: z, x1: x, z1: z, nx: dz * s, nz: -dx * s, big: u.big, name: r.name }; } }
        }
      }
      end();
    }
  }
  return out;
}

/** Where buildings stand, from the survey's raster (half a unit fine): built(x, z, pad). */
export function builtMap(L) {
  const S = L.streets?.solid, B = L.bounds; if (!S) return () => false;
  const g = new Uint8Array(S.w * S.h);
  S.rows.split('|').forEach((row, j) => { let i = 0; if (row) row.split(' ').forEach((n, k) => { const e = i + parseInt(n, 36); if (k % 2) g.fill(1, j * S.w + i, j * S.w + e); i = e; }); });
  const at = (x, z) => { const i = Math.floor((x - B.minX) * 2), j = Math.floor((z - B.minZ) * 2); return i >= 0 && j >= 0 && i < S.w && j < S.h && g[j * S.w + i] === 1; };
  return (x, z, pad = 0) => at(x, z) || (pad > 0 && (at(x + pad, z) || at(x - pad, z) || at(x, z + pad) || at(x, z - pad)));
}
