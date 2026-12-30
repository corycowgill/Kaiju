// Parked cars, the same way in every city: along the kerbs of the avenues and the side streets, and in the rows of the
// surface lots. They are the level's own traffic models, instanced (city.js makeParkedCar), at the size of its traffic (scale.js).
import { CAR_UPM } from '../scale.js';
import { LEVEL_KIT as LK } from './chicago.js';

const KERB_PITCH = 6.3 * CAR_UPM, KERB_IN = 1.15 * CAR_UPM;      // a parallel bay; how far off the kerb a parked car's middle is
const STALL = 2.65 * CAR_UPM, STALL_LONG = 5.3 * CAR_UPM, AISLE = 6.4 * CAR_UPM;

/** Where the cars of a lot stand: rows in pairs, back to back, an aisle between the pairs. at(u, v): u along the lot's
 *  long side, v across it. Calls stall(x, z, yaw, u, v) for each stall whose four corners are inside the polygon. */
export function lotStalls(poly, inside, stall) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const along = x1 - x0 >= z1 - z0, [a0, a1, b0, b1] = along ? [x0, x1, z0, z1] : [z0, z1, x0, x1], at = (u, v) => (along ? [u, v] : [v, u]);
  let row = 0;
  for (let v = b0 + 0.35 + STALL_LONG / 2; v < b1 - 0.3 - STALL_LONG / 2; v += row++ % 2 ? STALL_LONG + 0.05 : STALL_LONG + AISLE) {
    for (let u = a0 + 0.3 + STALL / 2; u < a1 - 0.3 - STALL / 2; u += STALL) {
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([p, q]) => inside(...at(u + p * STALL / 2, v + q * STALL_LONG / 2), poly))) continue;
      const [x, z] = at(u, v);
      stall(x, z, along ? 0 : Math.PI / 2, along);
    }
  }
  return { along, at };
}
export { STALL, STALL_LONG };

/**
 * o: K (city.js CITY_KIT), scene, rng, net (buildRoadNet), roads (the side streets: [{ kind, points, width }]), lots
 * (polygons), inside (pointInPoly), lite, majorW, blocked(x, z). Returns { kerb, lot }.
 * chain: the avenues' kerbs run on through the corners of the net where no avenue crosses (a net that has a corner at every lane
 * and driveway has hardly an edge as long as a block, and its avenues stood empty); a lane's mouth is still kept free.
 * roads is every street there is: a car stands at a kerb only where that is the kerb of them all (on an avenue of two
 * carriageways the inner one's was the middle of the other's lanes), and in a lot only off the streets that cut through it.
 */
export function parkCars({ K, scene, rng, net, roads = [], lots = [], inside, lite, majorW, blocked, kerbCap = lite ? 110 : 2600, lotCap = lite ? 60 : 1500, busy = 0.5, tile = lite ? 0 : 480, chain = false, reach = 0 }) {
  let kerb = 0, lot = 0;
  // (the caps are for the frame's sake: where a city has more kerb or more stalls than that, every street and lot is a
  //  little emptier, not the last of them bare)
  const run = (pts) => pts.reduce((s, p, i) => s + (i ? Math.max(0, Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0), 0);
  let bays = 0, stalls = 0;
  // (how much of an edge's end is left free: a corner's worth where an avenue comes in, none where the street only goes on)
  const ends = (e) => (chain ? [e.a, e.b].map((n) => (net.nodes[n].edges.some((i) => { const o = net.edges[i]; return o !== e && o.laneOff * 4 >= majorW && Math.abs(o.dx * e.dz - o.dz * e.dx) > 0.35; }) || net.nodes[n].edges.length < 2 ? 3 : KERB_PITCH / 2 - 2.4)) : [3, 3]);
  for (const e of net.edges) if (e.laneOff * 4 >= majorW && (chain || e.len >= 12)) { const [p, q] = ends(e); bays += Math.max(0, e.len - 4.8 - p - q) / KERB_PITCH * 2 * 0.8; }
  for (const r of roads) if (r.rule ? !r.rule.big : r.kind === 'minor') bays += Math.max(0, run(r.points) - 4.8) / KERB_PITCH * 2;
  for (const poly of lots) lotStalls(poly, inside, () => { stalls++; });
  const full = Math.min(busy, kerbCap / Math.max(1, bays)), taken = Math.min(0.68, lotCap / Math.max(1, stalls));
  const onRoad = LK.roadIndex(roads, 0, 1), stood = new Map(), cell = (x, z) => Math.floor(x / 1.5) * 65536 + Math.floor(z / 1.5);
  // (one car to a place: where a lot's row met a kerb there were two, one through the other)
  const occupied = (x, z, yaw) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of stood.get(cell(x + i * 1.5, z + j * 1.5)) || []) {
      if (Math.hypot(c[0] - x, c[1] - z) < (Math.abs(Math.sin(c[2] - yaw)) > 0.4 ? 1.35 : 0.86)) return true;
    }
    return false;
  };
  const park = (x, z, yaw) => {
    if (blocked(x, z) || occupied(x, z, yaw)) return false;
    const car = K.makeParkedCar(x, z, yaw);
    if (!car) return false;
    car.userData.instanceLight = true; // (at this size its light model is its model)
    if (reach) car.userData.instanceReach = reach; else if (tile) car.userData.instanceTile = tile;
    scene.add(car);
    const k = cell(x, z); if (stood.has(k)) stood.get(k).push([x, z, yaw]); else stood.set(k, [[x, z, yaw]]);
    return true;
  };
  // (u: a street's rule, streets.js: which kerbs cars stand at, and how far out where a cycle lane runs between them and the kerb)
  const kerbRun = (pts, w, chance, u = null, way = 0) => {
    let acc = 2.4;
    for (let i = 0; i + 1 < pts.length && kerb < kerbCap; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      if (l < 0.01) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l;
      for (; acc < l - 2.4 && kerb < kerbCap; acc += KERB_PITCH) {
        for (const sd of [-1, 1]) {
          if (rng() > chance || (u && !u.park.includes(sd === (way || 1) || u.two ? 'r' : 'l'))) continue;
          const off = sd * (w / 2 - KERB_IN - (u?.bike && sd !== way ? u.bike + 0.16 : 0)), out = sd * (w / 2 + 0.3);
          if ([-1, 0, 1].some((q) => onRoad(ax + dx * (acc + q) - dz * out, az + dz * (acc + q) + dx * out, 0))) continue;
          // (parked with the traffic of its side; one in twelve the wrong way round)
          if (park(ax + dx * acc - dz * off, az + dz * acc + dx * off, Math.atan2(dx, dz) + ((way || sd) > 0 ? 0 : Math.PI) + (rng() < 0.08 ? Math.PI : 0) + (rng() - 0.5) * 0.05)) kerb++;
        }
      }
      acc -= l;
    }
  };
  // (the avenues first, so the cap never runs out before the middle of town is dressed; then the side streets)
  for (const e of net.edges) {
    const w = e.laneOff * 4, A = net.nodes[e.a], B = net.nodes[e.b];
    if (w < majorW || (!chain && e.len < 12)) continue;
    const [p, q] = ends(e); if (chain && e.len < p + q + 4.8) continue;
    kerbRun([[A.x + e.dx * p, A.z + e.dz * p], [B.x - e.dx * q, B.z - e.dz * q]], w, full * (chain ? 1 : 0.8), e.rule, e.way);
  }
  const side = (r) => (r.rule ? !r.rule.big : r.kind === 'minor');
  for (const r of roads) if (side(r)) kerbRun(r.points, r.width, full, r.rule, r.way);
  for (const poly of lots) {
    if (lot >= lotCap) break;
    lotStalls(poly, inside, (x, z, yaw) => { if (lot < lotCap && rng() < taken && !onRoad(x, z, 0.3) && park(x, z, yaw + (rng() < 0.5 ? 0 : Math.PI))) lot++; });
  }
  return { kerb, lot };
}
