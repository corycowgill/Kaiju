// The crooked block of Lombard Street (1922): one lane of red brick down eight bends between Hyde and Leavenworth, hedged beds of
// hydrangeas in every bend, stairs with rails up both sides, cars nose to tail down it. The lane, the beds and the stairs are the
// survey's (sf_parks.json lombard). The road of the layout that ran here is taken out (clearForParks): no traffic comes down it.
import { smooth } from './sfPaint.js';
import { hash } from './grantPark.js';
import { LEAFS, BLOOMS } from './sfParks.js';

export function lombard(k) {
  const { J, P, SF, addBatch, polygonGeom, hard, lite, K, scene } = k, Q = J.lombard; if (!Q) return;
  const lane = Q.lane, half = 0.56, ring = (l, d) => { // (the lane with a side step d to either hand, as one outline)
    const n = l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / m, (b[0] - a[0]) / m]; });
    return [...l.map((p, i) => [p[0] + n[i][0] * d, p[1] + n[i][1] * d]), ...l.map((p, i) => [p[0] - n[i][0] * d, p[1] - n[i][1] * d]).reverse()];
  };
  // the ground the block stands on, from the stairs of one side to those of the other; the lane; a kerb each side
  const F = k.frame(-252, -202.15, 0.166);
  addBatch(polygonGeom(F.W([[-13.4, -3.5], [13.2, -3.5], [13.2, 3.5], [-13.4, 3.5]]), 0.034, 1 / 3), SF.slab);
  const on = lane.filter(([x], i) => x > -264.9 && x < -238.6 && (i % 1 === 0));
  addBatch(polygonGeom(ring(on, half), 0.05, 1 / 3), P.brick);
  for (const s of [-1, 1]) k.line(smooth(0xc4bfb0), ring(on, half + 0.03).slice(s < 0 ? 0 : on.length, s < 0 ? on.length : undefined), 0.07, 0.058);

  // ---- the beds: a clipped hedge round each, hydrangeas and what the season has between ----
  const HY = [BLOOMS.blue, BLOOMS.pink, BLOOMS.white, BLOOMS.violet, BLOOMS.pink, BLOOMS.blue];
  Q.beds.forEach((R, i) => {
    addBatch(polygonGeom(R, 0.062, 1 / 3), P.bed);
    let cx = 0, cz = 0; for (const [x, z] of R) { cx += x / R.length; cz += z / R.length; }
    const inn = R.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1; return [x - (x - cx) / l * 0.17, z - (z - cz) / l * 0.17]; });
    k.hedge(0.2, [R, inn.slice().reverse()]);
    k.scatter([[inn]], lite ? 0.75 : 0.42, (x, z, q) => k.bloom(x, z, 0.2 + q * 0.1, 0.22 + q * 0.14, q < 0.5 ? LEAFS.mid : LEAFS.dark, HY[Math.floor((hash(i, 3) * 6 + (q > 0.75 ? 2 : 0)) % 6)], 7));
    const big = Math.max(...R.map(([x, z]) => Math.hypot(x - cx, z - cz)));
    if (big > 1.2 && i % 2 === 0) k.tree(cx, cz, 0.42 + hash(i, 1) * 0.1, i % 4 ? 'cherry' : 'pollard');
  });

  // ---- the stairs, up both sides, with their rails; lamps, and hedges against the houses ----
  for (const s of Q.steps) {
    k.steps(0.55, s, 0.052);
    const l = s.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0); if (l > 2) k.railing(ring(s, 0.3).slice(0, s.length), 0.19, 0x2a3230, { bars: 0, bay: 0.8 });
  }
  for (const [v, a, b] of [[-3.3, -13, 12.6], [3.3, -13, 12.6]]) for (let u = a; u < b; u += 1.35) { const e = hash(u, v); if (e < 0.72) F.hedge(u, v, u + 1.0, v, 0.24 + e * 0.35, 0.3); else F.bloom(u + 0.5, v, 0.32, 0.5, LEAFS.dark, e > 0.86 ? BLOOMS.magenta : BLOOMS.white); }
  for (const [u, v] of [[-12.6, -2.7], [-7, 2.7], [-1.5, -2.75], [4.2, 2.7], [9.6, -2.7], [12.9, 2.6]]) F.lamp(u, v);
  // (walls of the terraces, grown over)
  if (!lite) for (let i = 0; i < 26; i++) { const u = -12.8 + i, v = i % 2 ? 3.05 : -3.05; F.bush(u, v, 0.22, 0.4 + hash(i, 4) * 0.3, i % 5 === 0 ? LEAFS.light : LEAFS.dark); }
  // signs at the head and the foot
  for (const [u, v, ry, t, d] of [[-13.1, -2.2, -Math.PI / 2, 'ONE WAY', '5 MPH'], [13, 2.3, Math.PI / 2, 'DO NOT', 'ENTER']]) F.hard(u, v, 0.2, ry, (a) => a.box(smooth(0x8d9496), 0.025, 0.62, 0.025).pane(smooth(d === 'ENTER' ? 0xb8302a : 0x24282a), 0.36, 0.2, 0, 0.42, 0.02).text(0xf0ede4, t, 0.05, 0, 0.53, 0.03).text(0xf0ede4, d, 0.05, 0, 0.45, 0.03));

  // ---- the cars, creeping down as far as the next bumper ----
  const cum = [0]; for (let i = 1; i < on.length; i++) cum.push(cum[i - 1] + Math.hypot(on[i][0] - on[i - 1][0], on[i][1] - on[i - 1][1]));
  for (let d = 2.2; d < cum[cum.length - 1] - 1.5; d += 2.5 + hash(d, 1) * 1.8) {
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), x = on[i - 1][0] + (on[i][0] - on[i - 1][0]) * f, z = on[i - 1][1] + (on[i][1] - on[i - 1][1]) * f;
    const j = Math.max(0, i - 4), n = Math.min(on.length - 1, i + 4), car = K.makeParkedCar?.(x, z, Math.atan2(on[n][0] - on[j][0], on[n][1] - on[j][1])); // (along the chord of the bend)
    if (!car) continue; car.userData.instanceLight = true; if (!lite) car.userData.instanceTile = 480; scene.add(car);
  }
  void hard;
}
