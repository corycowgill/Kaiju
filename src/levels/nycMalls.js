// What is planted down the middle of New York's wide streets: Park Avenue's malls (a granite kerb, turf, a hedge round a bed in
// flower, cherries), Broadway's above Columbus Circle, and the grass and trees between the two ways of the West Side Highway;
// and beside the highway the greenway, for those on wheels and on foot. The malls lie where streets.js left them room.
import { props } from './nycParkGround.js';
import { rnd } from './nycKit.js';

const LEN = 2.4, street = (x, z) => 34 + (x * 0.483 - z * 0.875 + 269) / 16.15;

/** list: [[road, points]], the stretches between two crossings that have a strip kept free. */
export function buildMalls(c, list, { onDeck }) {
  const prop = props(c), n = { malls: 0, trees: 0 };
  for (const [road, pts] of list) {
    const west = road.name === '12th Avenue'; let acc = LEN / 2 + 0.25, k = 0, all = 0;
    for (let i = 0; i + 1 < pts.length; i++) all += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const m = Math.floor((all - 0.5) / LEN); if (m < 1) continue; acc += (all - 0.5 - m * LEN) / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
      for (; acc < l && k < m; acc += LEN, k++) {
        const x = ax + dx * acc, z = az + dz * acc; if (c.inRingBox(x, z, 2, 2) || c.isWater(x, z) || onDeck(x, z, 1)) continue;
        if (road.name === 'Park Avenue' && street(x, z) > 40 && street(x, z) < 46) continue; // (Grand Central's viaduct)
        prop(west ? 'mallgrass' : k % 3 === 1 ? 'mallturf' : 'mall', x, z, Math.atan2(-dz, dx), 0.05); n.malls++;
        if (k % 3 === 1 && (!c.lite || k % 6 === 1)) { c.tree(x, z, west ? 0.62 + rnd(k + x) * 0.2 : 0.62 + rnd(k + z) * 0.16, west ? 'street' : 'ornamental', 0.05); n.trees++; }
      }
      acc -= l;
    }
  }
  return n;
}

/** The greenway along the Hudson: a cycle path of its own, two ways, west of the highway's kerb (line: its middle, tools/nyc_plazas.py). */
export function buildGreenway(c, line, { mat, yellow, streets, built, onDeck }) {
  if (!line) return 0;
  const { addBatch, ribbon, isWater } = c, prop = props(c), pts = []; let len = 0, run = [];
  for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az))); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
  const end = () => {
    if (run.length > 5) {
      addBatch(ribbon(run, -0.46, 0.46, 0.0485), mat, false);
      for (let i = 0; i + 1 < run.length; i++) {
        const [ax, az] = run[i], [bx, bz] = run[i + 1]; if (i % 2) addBatch(ribbon([[ax, az], [(ax + bx) / 2, (az + bz) / 2]], -0.02, 0.02, 0.0585), yellow, false);
        if (i % 7 === 3) prop(i % 14 === 3 ? 'bench' : 'lamp', ax - (bz - az) * 0.72, az + (bx - ax) * 0.72, Math.atan2(-(bz - az), bx - ax) + Math.PI, 0.04);
      }
      len += run.length;
    }
    run = [];
  };
  for (const p of pts) if (!isWater(...p) && !built(p[0], p[1], 0.3) && !streets.on(p[0], p[1], 0.1) && !onDeck(p[0], p[1], 0.3) && !c.inRingBox(p[0], p[1], 1, 1)) run.push(p); else end();
  end(); return len;
}
