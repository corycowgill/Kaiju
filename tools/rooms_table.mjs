// What tools/build_interiors.py needs to know of src/buildingInteriors.js: where everything is on the picture, the
// plans, and the boxes each piece of furniture throws its shadow as. Prints JSON.
import { PAINTINGS } from '../src/museumRooms.js';
import { SPRITES, LAYOUTS, ATLAS_W, ATLAS_H } from '../src/buildingInteriors.js';
// [x0, z0, x1, z1, from, to] in metres
const chairs = (n, z) => Array.from({ length: n }, (_, i) => [-0.8 * (n - 1) + i * 1.6 - 0.26, z - 0.26, -0.8 * (n - 1) + i * 1.6 + 0.26, z + 0.26, 0.4, 1]);
const bench = [[-3.2, -0.8, 3.2, 0.8, 0.68, 0.74], [-3.2, -0.03, 3.2, 0.03, 0, 1.1], ...chairs(4, 1.15), ...chairs(4, -1.15)];
const b = (w, d, h, y = 0) => [[-w / 2, -d / 2, w / 2, d / 2, y, h]];
const shadow = {
  bench, cubicles: [...bench, ...[-3.2, -1.6, 0, 1.6, 3.2].map((x) => [x - 0.03, -1.5, x + 0.03, 1.5, 0, 1.4])],
  meet: [[-2.6, -0.75, 2.6, 0.75, 0.68, 0.75], [-1.8, -0.1, 1.8, 0.1, 0, 0.7], ...chairs(3, 1), ...chairs(3, -1)],
  round: [[-0.55, -0.55, 0.55, 0.55, 0.7, 0.74], [-1.05, -0.2, -0.65, 0.2, 0.4, 0.9], [0.65, -0.2, 1.05, 0.2, 0.4, 0.9], [-0.2, -1.05, 0.2, -0.65, 0.4, 0.9], [-0.2, 0.65, 0.2, 1.05, 0.4, 0.9]],
  plant: b(0.7, 0.7, 1.6), sofa: b(2.2, 0.9, 0.6), low: b(1.3, 0.7, 0.38), vend0: b(1.05, 0.8, 1.95), vend1: b(1.05, 0.8, 1.95), books: b(3, 0.4, 2.2),
  counter: b(5, 0.75, 0.92), bar: b(5, 0.8, 1.1), reception: b(4.4, 0.9, 1.12), bed: b(1.9, 2.1, 0.5), racks: b(4.8, 1, 2.15), tread: b(1.9, 0.7, 0.3), weights: b(2.6, 0.5, 1.2),
  mat: [], rug: [], chiller: b(3.6, 2, 2.1), pipes: b(9, 0.5, 2.9, 2.1), duct: b(8, 0.8, 2.8, 2.2),
  desk: [[-0.95, -0.45, 0.95, 0.45, 0.7, 0.75], [-0.95, 0.38, 0.95, 0.44, 0, 0.7], [-0.26, -1.2, 0.26, -0.7, 0.4, 1]],
  boxes: b(1.3, 1, 1.25), tv: b(1.8, 0.42, 0.42), gate: [-1.5, -0.5, 0.5, 1.5].map((x) => [x - 0.08, -0.6, x + 0.08, 0.6, 0, 1]),
};
console.log(JSON.stringify({ w: ATLAS_W, h: ATLAS_H, sprites: SPRITES, shadow, paintings: PAINTINGS, layouts: LAYOUTS.filter((l) => !l.museum).map((l) => ({ walls: l.walls, shadows: l.items.map(([n, x, z, r = 0]) => [n, x, z, r]) })) }));
