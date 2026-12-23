// Which of the map's plain buildings are built at all. The map lists every footprint it knows, also those under a landmark
// (a shrine's own hall, the podium of a tower that has a model of its own): a grey block of shops stood up through the
// shrine's roof. (What lies in the lanes of the widened streets is left out before this: chicago.js, normalizeLayout.)
import { LEVEL_KIT as LK } from './chicago.js';

const N = 6; // (a lot is asked about at N x N places)
const _axes = (o) => { const c = Math.cos(o.rotY || 0), s = Math.sin(o.rotY || 0); return { c, s }; };
const _in = (o, x, z, less = 0) => { const { c, s } = _axes(o), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * s) < o.w / 2 - less && Math.abs(dx * s + dz * c) < o.d / 2 - less; };
const _spots = (o) => { const { c, s } = _axes(o), out = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = ((i + 0.5) / N - 0.5) * o.w, v = ((j + 0.5) / N - 0.5) * o.d; out.push([o.x + u * c + v * s, o.z - u * s + v * c]); } return out; };
const _share = (list, test) => list.reduce((n, p) => n + (test(p[0], p[1]) ? 1 : 0), 0) / list.length;

/**
 * The lots of L.buildings that stand: not those that lie in a landmark (made: does it have a model or a massing made for it; its
 * box is then all its own. For a one-off made from the map, whose box may hold a neighbour's corner too, nearly all of the
 * lot has to lie in it), nor whole inside a bigger lot that is as tall. keep(o): left alone (a podium).
 * slim: how many times as high as wide (the root of its plot) a small one may be: the map has flues and lift shafts of ninety
 * metres on plots of seven, and they stood there as glass needles.
 */
export function settleLots(L, { made, keep = () => false, slim = 3 }) {
  const CELL = 40, cells = new Map(), key = (x, z) => Math.floor(x / CELL) + ':' + Math.floor(z / CELL);
  const put = (o, what) => { const r = Math.hypot(o.w, o.d) / 2; for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++) for (let k = Math.floor((o.z - r) / CELL); k <= Math.floor((o.z + r) / CELL); k++) { const c = i + ':' + k; if (!cells.has(c)) cells.set(c, []); cells.get(c).push([o, what]); } };
  for (const lm of L.landmarks) if (lm.kind !== 'district' && lm.kind !== 'line' && lm.kind !== 'bridge' && lm.h > 0.05) put(lm, made(lm) ? 'made' : 'map');
  for (const o of L.buildings) put(o, 'lot');
  for (const o of L.buildings) {
    // (a lot a house wide takes a house: the models go by height, and one of ten storeys drawn in to fit was a doll's house.
    //  Tokyo's pencil buildings are made for such lots)
    const wide = Math.sqrt(o.w * o.d), side = Math.min(o.w, o.d), most = Math.min(wide < 3.3 ? slim * wide : Infinity, side < 2.4 && !o.podiumOf && !/zakkyo/.test(o.style || '') ? 1.9 * side : Infinity);
    if (o.h > most) { o.h = most; if (/glass|midrise|apartment|warehouse/.test(o.style || '')) o.style = 'lowrise'; }
  }
  return L.buildings.filter((o) => {
    if (keep(o)) return true;
    const P = _spots(o);
    for (const [q, what] of cells.get(key(o.x, o.z)) || []) {
      if (q === o || o.podiumOf === q.id) continue;
      if (what === 'lot') {
        // (hidden in it: seen only where its walls came through the other's by a hair)
        if (q.w * q.d > o.w * o.d * 1.01 && q.h >= o.h * 0.98 && _share(P, (x, z) => _in(q, x, z)) === 1) return false;
      } else if (_in(q, o.x, o.z, Math.min(0.5, q.w / 5, q.d / 5)) && _share(P, (x, z) => _in(q, x, z)) >= (what === 'made' ? 0.45 : 0.9)) return false;
      // (the map has the hall alone where the model has its court as well: the lot that stands on the landmark's own middle)
      else if (what === 'made' && q.kind !== 'prop' && q.w * q.d > 6 && _in(o, q.x, q.z, 0.4)) return false;
    }
    return true;
  });
}

/** (o) => does this cell of a long lot, cut up into houses, lie in a landmark that has a model or massing of its own (made, as
 *  above)? The lot as a whole does not: a warehouse stood in the Prime Minister's office, houses in the temple's side. */
export function cellTaken(L, made) {
  const list = L.landmarks.filter((q) => !/^(district|line|bridge|prop)$/.test(q.kind) && q.h > 0.05 && made(q));
  return (o) => list.some((q) => Math.abs(q.x - o.x) + Math.abs(q.z - o.z) < q.w + q.d && _in(q, o.x, o.z, Math.min(0.5, q.w / 5, q.d / 5)) && _share(_spots(o), (x, z) => _in(q, x, z)) >= 0.55);
}

/** (o) => such a cell cut back to the pavement of the street it stands in, or null where too little of it is left. The lot as a
 *  whole may lie across a street (the map has an outline round a yard or two wings as one box; normalizeLayout lets a big one
 *  pass): two garages stood half in the lanes of Elliott Avenue. */
export function cellOffRoad(L) {
  const roads = L.roads.filter((r) => !r.expressway), on = LK.roadIndex(roads, 0, 0), inLane = (o) => _share(_spots(o), (x, z) => on(x, z, -0.35));
  return (o) => {
    if (inLane(o) < 0.05) return o;
    const R = o.w + o.d + 8, near = roads.filter((r) => r.points.some((p, i) => i && Math.min(p[0], r.points[i - 1][0]) < o.x + R && Math.max(p[0], r.points[i - 1][0]) > o.x - R && Math.min(p[1], r.points[i - 1][1]) < o.z + R && Math.max(p[1], r.points[i - 1][1]) > o.z - R));
    LK.clearRoads([o], near, 0.6);
    const side = Math.min(o.w, o.d);
    if (side < 1.6 || inLane(o) > 0.05) return null;
    o.h = Math.min(o.h, side * 1.9);
    return o;
  };
}

/** A one-off made from such a plot (the heroes' lists): left out, the plot gets a plain house of a likely height. */
export const isNeedle = (h) => h.height > 4.2 * Math.sqrt(h.w * h.d) && Math.sqrt(h.w * h.d) < 3.3;
