// The first row beyond the map's north and east edges (assets/levels/dc_edge.json, made by tools/build_dc_edge.py): the streets run on to
// I Street and to Third Street, and the other halves of the blocks stand there as houses, offices downtown and terraces on the Hill, by
// the hands that built those inside. To look at: nobody comes there, and nothing here counts. +X east, -Z north.
import { Q_LOW } from '../quality.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mason, material, turn, rect } from './dcMason.js';
import { STYLES } from './dcBlocks.js';
import { terrace } from './dcTown.js';

const LOOKS = [['old', { m: 'cream' }], ['grid', { m: 'buff', w: 0.66 }], ['ribbon', { m: 'pale' }], ['old', { m: 'brick', trim: 'lime' }], ['curtain', {}], ['grid', { m: 'cream', w: 0.6 }], ['flats', { m: 'tanbrick' }]];

/** The streets of the row, as the layout's others, before they are laid. */
export function edgeRoads(L) { for (const r of L.edge.roads) L.roads.push({ ...r, beyond: true }); }

/** c: { scene, tree(x, z, scale, kind), lite }; J: dc_edge.json. */
export function buildEdge({ scene, tree, lite }, J) {
  const cells = new Map(), put = (x, z, g) => { const k = Math.floor((x + 480) / 190) * 16 + Math.floor((z + 310) / 190); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(g); };
  const make = (x, z, ry, H, far, f) => { const m = new Mason(H, far); m.at(x, z, ry, () => f(m)); put(x, z, m.geometry()); };
  // (their windows cut deep only in the walls of brick and stone that one comes close to)
  for (const [X, Z, ring, top, k] of J.houses) { const x = X / 100, z = Z / 100, H = top / 100, [style, o] = LOOKS[k], r = turn(ring.map(([a, b]) => [a / 100, b / 100])); make(x, z, 0, H, lite || Q_LOW || (k !== 0 && k !== 3) || H > 8.8, (m) => STYLES[style](m, r, H, { doors: 0, ...o })); }
  J.rows.forEach(([X, Z, ry, W, D, hm], i) => { const w = W / 100, d = D / 100; make(X / 100, Z / 100, ry / 1, 2.1, true, (m) => terrace(m, rect(-w / 2, -d / 2, w / 2, d / 2), { w, d, hm, room: 0, seed: 4001 + i * 977 })); });
  for (const l of cells.values()) { const o = new THREE.Mesh(mergeGeometries(l), material()); o.name = 'dc edge'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); }
  J.trees.forEach(([x, z, k], i) => { if (!(lite || Q_LOW) || i % 3 === 0) tree(x / 100, z / 100, 0.72 + (i % 7) * 0.035, k ? 'linden' : 'oak'); });
}
