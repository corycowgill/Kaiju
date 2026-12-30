// The buildings of Washington that are made in code (dcMason.js: the stones; dcOrders.js: porticoes, domes, palace fronts). Each stands on
// the survey's outline of itself, takes the place of the model or the kit blocks that stood there, and is one mesh of the city's one
// masonry material. From far off, and on phones, a plainer model of the same building takes its place.
//   { id, of: the layout's block it stands on (its outline, its middle), name (left out for the layout's own landmarks), takes: other blocks
//     that go, x, z, w, d (where there is no such block), rot, phone: it stands on phones too, stone: the colour of its rubble, make(mason, ring) }
import * as THREE from 'three';
import { Mason, material, turn } from './dcMason.js';
import { HILL } from './dcHill.js';
import { MALL } from './dcMall.js';
import { FEDERAL } from './dcFederal.js';
import { DOWNTOWN } from './dcDowntown.js';
import { SOUTHWEST } from './dcSouthwest.js';
import { CHURCHES } from './dcChurches.js';
import { BLOCKS } from './dcBlocks.js';
import { MUSEUMS } from './dcMuseums.js';
import { TOWN } from './dcTown.js';

export const BUILT = [...HILL, ...MALL, ...FEDERAL, ...DOWNTOWN, ...SOUTHWEST, ...CHURCHES, ...BLOCKS, ...MUSEUMS, ...TOWN];
const _by = new Map(BUILT.map((e) => [e.id, e])), _made = new Map();
/** The layout's blocks these take the place of. */
export const TAKEN = new Set(BUILT.flatMap((e) => [...(e.of ? [e.of] : []), ...(e.takes || [])]));
export const builtOf = (id) => _by.get(id);

// The real heights, in metres, of the kit's houses that stay (the District's lidar), and what the map has where nothing stands.
const TRUE = { b1521: 17, b1516: 20.5, b1684: 11.5, b1546: 14, b1557: 12.5, b1524: 21.5, b1554: 15, b1797: 15.5, b1547: 16.5, b1520: 20, b1555: 16, b1532: 11.5, b1534: 17, b1691: 15.5, b1491: 14, b1536: 15.5, b1552: 12.5, b1690: 4, b1548: 14, b1682: 15, b1685: 14, b1544: 14.5, b1507: 4, b1505: 4, b1509: 4, b1585: 11, b1549: 9, b1553: 9.5 };
const SQUARES = new Set(['road_1474', 'road_1481', 'road_1494', 'road_2043', 'road_1577', 'road_1680']);
const NOWHERE = ['b537', 'fill_b117', 'b564', 'b1870', 'b1806']; // (b564, b1870: the tennis club's dome and the sculpture garden's cafe, dcSquares.js; b1806: Canal Park's pavilion, dcHonor.js)

/** On the map as fetched: the blocks give way, the buildings stand among its landmarks. */
export function siteBuilt(raw, lite) {
  const at = new Map(raw.buildings.map((b) => [b.id, b])), stand = BUILT.filter((e) => !lite || e.phone), gone = new Set(stand.flatMap((e) => [...(e.of ? [e.of] : []), ...(e.takes || [])]));
  for (const e of stand) {
    const b = at.get(e.of), l = raw.landmarks.find((q) => q.id === e.id); e.x ??= b.cx; e.z ??= b.cz; e.rot ??= 0;
    if (b && !e.ring) e.ring = turn(b.footprint.map(([x, z]) => { const dx = x - e.x, dz = z - e.z, c = Math.cos(e.rot), s = Math.sin(e.rot); return [dx * c - dz * s, dx * s + dz * c]; }));
    if (l) Object.assign(l, { x: e.x, z: e.z, rot: e.rot }); else raw.landmarks.push({ id: e.id, name: e.name || b.name || e.id, x: e.x, z: e.z, rot: e.rot, w: e.w || b.w, d: e.d || b.d, height: e.h || (b && b.height) || 4, heightMetres: (e.h || (b && b.height) || 4) * 5, kind: 'building' });
  }
  // the Monument's plaza: a circle of granite 74 m across where the map has lawn, and no walk round it on the paving
  raw.parks.push({ id: 'monument_plaza', name: '', kind: 'plaza', surface: 'paved', polygon: Array.from({ length: 40 }, (_, i) => [-90.9 + Math.cos(i * Math.PI / 20) * 7.4, -32.65 - Math.sin(i * Math.PI / 20) * 7.4]) }); raw.paths = raw.paths.filter((p) => p.id !== 'path_685');
  // the streets that are squares now (no cars before the White House since 1995), the east plaza of the Capitol where cars stood, a stopgap lawn on the avenue: their ground is in dc_parks.json
  raw.roads = raw.roads.filter((r) => !SQUARES.has(r.id)); raw.parks = raw.parks.filter((p) => p.id !== 'fill_p9' && p.id !== 'fill_g55');
  for (const id of NOWHERE) gone.add(id);
  // (islets a boat's length across are the Wharf's floating gardens, not land: dcWaterfront.js)
  for (const w of raw.water) if (w.holes) w.holes = w.holes.filter((h) => { let s = 0; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) > 8; });
  const up = (id, hm) => { const b = at.get(id); if (b && !b.landmark) { b.height = hm / 5; b.heightMetres = hm; } }; for (const id in TRUE) up(id, TRUE[id]);
  if (lite) for (const e of BUILT) if (!e.phone && e.hm && e.of) up(e.of, e.hm); // (a phone keeps the kit's block there, at its real height)
  raw.buildings = raw.buildings.filter((b) => !gone.has(b.id) || b.landmark);
}
function geometry(e, far) {
  const k = e.id + (far ? '|far' : ''); let g = _made.get(k); if (g) return g;
  const run = (H) => { const m = new Mason(H, far); e.make(m, e.ring || [], e); return m; };
  let H = e.top; if (!H) { H = 0; const m = run(6); for (let i = 1; i < m.P.length; i += 3) if (m.P[i] > H) H = m.P[i]; e.top = H = Math.max(2, Math.min(H, e.wallTop || H * 0.9, 9)); }
  _made.set(k, g = run(H).geometry()); g.userData.shared = true; return g;
}
/** What goes into K.queueGLB for it: its model, and the plainer one for far off. */
export function builtModel(e, lite) {
  return { url: 'made:dc/' + e.id, make: () => { const s = new THREE.Group(), im = new THREE.Mesh(geometry(e, lite), material()); im.name = e.id; s.add(im); return s; }, far: lite ? null : () => geometry(e, true) };
}
/** Small things of the same stone and picture, to be placed many times over: a flag on its pole, a length of marble bench. */
const PROPS = {
  flagpole: (m) => m.box(0x9a9a94, 0.14, 0.05, 0.14, 0, 0, 0, 'b').flag(0, 0, 0, 1.6, 'flag', 0.45, 0.62),
  bench: (m) => m.box('marble', 1.24, 0.045, 0.24, 0, 0.055, 0).box('marble', 1.1, 0.055, 0.16, 0, 0, 0, 'tb'),
};
export function madeProp(kind, lite) { const k = 'prop|' + kind + (lite ? '|far' : ''); if (!_made.has(k)) { const m = new Mason(2, !!lite); PROPS[kind](m); const g = m.geometry(); g.name = 'dc_' + kind; g.userData.shared = true; _made.set(k, g); } const s = new THREE.Group(), im = new THREE.Mesh(_made.get(k), material()); im.name = 'dc_' + kind; im.castShadow = im.receiveShadow = true; s.add(im); return s; }
