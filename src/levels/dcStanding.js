// What stands at Washington's kerbs besides the parked cars: the visitors' coaches and the food trucks along the Mall, the
// taxi rank before Union Station and those at the hotels, a motorcade drawn up north of Freedom Plaza, the police of four
// authorities by what they guard, the post's vans, pedicabs waiting for a fare. The vehicles are fleet.js's own, as the
// traffic's are; they are run over and picked up like any parked car. (Phones, without those models, keep dcSquares.js's.)
const F = 'fleet:', UPM = 0.36;
// [the street, near x, z, which side of it (n s e w), what stands there in a row, room for each, turned about (a truck's hatch to the pavement)]
const COACH = ['coach_white', 'coach_blue', 'coach_silver', 'sightseeing_bus'], TRUCK = ['food_halal', 'taco_truck', 'food_tea', 'food_empanada', 'ice_cream_van'];
const row = (list, n, k = 0) => Array.from({ length: n }, (_, i) => list[(i + k) % list.length]);
const RANKS = [
  [/^Union Station Drive/, 409, -195.6, 'n', row(['dc_cab'], 5), 2.15], [/^Union Station Drive/, 403, -199.6, 'n', row(['dc_cab'], 4), 2.15], [/^Union Station Drive/, 431, -199, 'e', row(['dc_cab'], 3), 2.15],
  [/^Pennsylvania Avenue Northwest/, -13.6, -179.9, 's', ['police_bike', 'police_bike', 'patrol_mpd', 'black_suv', 'sedan_black', 'sedan_black', 'black_suv', 'black_suv', 'black_suv', 'patrol_usss', 'ambulance', 'patrol_mpd', 'police_bike', 'police_bike'], 2.25],
  [/^Pennsylvania Avenue Northwest/, -40, -166.3, 'n', row(['dc_cab'], 3), 2.15], [/^Pennsylvania Avenue Northwest/, 12, -163, 's', row(['patrol_mpd'], 1), 2.3], [/^E Street Northwest/, 26, -179, 'n', row(['dc_cab'], 2), 2.15], [/^East Executive/, -87.5, -174, 'w', row(['black_suv'], 4), 2.3],
  [/^State Place/, -140, -167, 'w', row(['patrol_usss'], 2), 2.4], [/^17th Street Northwest/, -164, -180, 'w', row(['patrol_usss'], 1), 2.4], [/^15th Street Northwest/, -62.8, -190, 'e', row(['patrol_usss'], 1), 2.4], [/^H Street Northwest/, -112, -270.5, 'n', row(['black_suv', 'dc_cab'], 3), 2.3],
  [/^Indiana Avenue Northwest/, 233, -150.7, 'n', row(['patrol_mpd'], 6), 2.35], [/^Judiciary|^C Street Northwest/, 262, -130, 's', row(['patrol_mpd'], 2), 2.35],
  [/^1st Street Northeast/, 419, -60, 'w', row(['patrol_uscp'], 2), 2.4], [/^1st Street Southeast/, 419, 5, 'w', row(['patrol_uscp'], 2), 2.4], [/^1st Street Northwest/, 306, -70, 'e', row(['patrol_uscp'], 2), 2.4], [/^1st Street Southwest/, 306, -10, 'e', row(['patrol_uscp', 'black_suv'], 2), 2.4], [/^Constitution Avenue Northe/, 400, -90, 's', row(['patrol_uscp'], 1), 2.4],
  [/^Madison Drive/, 74, -55.4, 'n', row(COACH, 3), 5.6], [/^Madison Drive/, 8, -54.3, 'n', row(COACH, 2, 1), 5.6], [/^Jefferson Drive/, 52, -15.6, 's', row(COACH, 2, 2), 5.6], [/^Jefferson Drive/, 232, -18.2, 's', row(COACH, 2), 5.6], [/^Maine Avenue Southwest/, 90, 150, 'e', row(COACH, 2, 1), 5.6], [/^Raoul Wallenberg|^14th Street Southwest/, -34, 32, 'w', row(COACH, 1, 1), 5.6],
  [/^Jefferson Drive/, 14, -15, 'n', row(TRUCK, 4), 2.9, 1], [/^Jefferson Drive/, 160, -16.9, 'n', row(TRUCK, 3, 2), 2.9, 1], [/^7th Street Southwest/, 140, 88, 'w', row(TRUCK, 3, 1), 2.9, 1], [/^C Street Southwest/, 230, 40, 'n', row(TRUCK, 2, 3), 2.9, 1], [/^23rd Street Northwest|^C Street Northwest/, -300, -108, 'n', row(TRUCK, 3), 2.9, 1], [/^Virginia Avenue Northwest/, -290, -161, 'n', row(TRUCK, 3, 2), 2.9, 1], [/^M Street Southeast/, 430, 268, 'n', row(TRUCK, 2, 1), 2.9, 1],
  [/^Jefferson Drive/, -20, -13.9, 's', row(['patrol_park'], 1), 2.4], [/^Madison Drive/, 200, -57.3, 's', row(['patrol_park'], 1), 2.4], [/^Ohio Drive/, -330, 40, 'e', row(['patrol_park'], 1), 2.4], [/^West Basin Drive/, -230, 60, 'e', row(['patrol_park', 'pedicab'], 2), 2.4], [/^Madison Drive/, 120, -56, 's', row(['pedicab'], 3), 1.3], [/^Madison Drive/, -8, -54, 's', row(['pedicab'], 2), 1.3],
  [/^L'Enfant Plaza/, 122, 60, 'e', row(['mail_truck'], 2), 2.8], [/^1st Street Northeast/, 385, -205, 'w', row(['mail_truck'], 2), 2.8], [/^10th Street Northwest/, 82, -195, 'e', row(['coach_white'], 1), 5.6],
];
const SIDE = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Sets them down; returns stood(x, z, pad): is one of them there? free(x, z): may a wheel stand there? */
export function standVehicles({ K, scene, roads, extra = [], free }) {
  const at = [], stood = (x, z, pad = 0) => at.some((a) => { const c = Math.cos(a.ry), s = Math.sin(a.ry), dx = x - a.x, dz = z - a.z; return Math.abs(dx * c - dz * s) < 0.45 + pad && Math.abs(dx * s + dz * c) < a.l / 2 + pad; });
  const put = (name, x, z, ry) => {
    const car = K.makeParkedCar(x, z, ry, F + name); if (!car) return false;
    car.userData.instanceReach = 240; // (the full model near by, the light one down the street)
    scene.add(car); at.push({ x, z, ry, l: (car.userData.parkedCar.len || 4.5) * UPM }); return true;
  };
  for (const [name, x, z, ry] of extra) if (free(x, z)) put(name, x, z, ry);
  for (const [re, x, z, side, what, pitch, turned] of RANKS) {
    const [sx, sz] = SIDE[side]; let best = null;
    for (const r of roads) if (re.test(r.name || '')) { let run = 0; for (let i = 0; i + 1 < r.points.length; i++) {
      const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l / l)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (!best || d < best.d) best = { d, r, s: run + t * l }; run += l; } }
    if (!best || best.d > 14) continue;
    const { r, s } = best, P = r.points, spot = (q) => { let k = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; if (q <= k + l && q >= k) return [ax + (bx - ax) * (q - k) / l, az + (bz - az) * (q - k) / l, (bx - ax) / l, (bz - az) / l]; k += l; } return null; };
    const pick = spot(s); if (!pick) continue; const k = -pick[3] * sx + pick[2] * sz > 0 ? 1 : -1; // (k: right of the road's points, or left)
    const way = r.way || k, go = turned && !r.way ? -way : way, w = r.rule?.kerb || r.width / 2;
    let q = s - go * (what.length - 1) * pitch / 2 * -1; // (the first of a row stands foremost)
    for (const name of what) {
      const p = spot(q); q -= go * pitch; if (!p) continue;
      const big = /coach|bus|truck|food|van/.test(name), o = k * (w - (big ? 0.52 : 0.42)), X = p[0] - p[3] * o, Z = p[1] + p[2] * o, L = big ? pitch / 2 - 0.3 : 0.8;
      if ([-L, 0, L].some((u) => { const a = X + p[2] * u, b = Z + p[3] * u; return stood(a, b, 0.1) || !free(a, b) || roads.some((o2) => o2 !== r && o2.name !== r.name && near(o2, a, b)); })) continue;
      put(name, X, Z, Math.atan2(p[2] * go, p[3] * go));
    }
  }
  return { stood, at, count: at.length };
}
/** Is (x, z) in another street's lanes? */
function near(r, x, z) {
  for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r.width / 2 + 0.2) return true; }
  return false;
}
