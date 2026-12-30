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

export const BUILT = [...HILL, ...MALL, ...FEDERAL, ...DOWNTOWN, ...SOUTHWEST, ...CHURCHES];
const _by = new Map(BUILT.map((e) => [e.id, e])), _made = new Map();
/** The layout's blocks these take the place of. */
export const TAKEN = new Set(BUILT.flatMap((e) => [...(e.of ? [e.of] : []), ...(e.takes || [])]));
export const builtOf = (id) => _by.get(id);

/** On the map as fetched: the blocks give way, the buildings stand among its landmarks. */
export function siteBuilt(raw, lite) {
  const at = new Map(raw.buildings.map((b) => [b.id, b])), stand = BUILT.filter((e) => !lite || e.phone), gone = new Set(stand.flatMap((e) => [...(e.of ? [e.of] : []), ...(e.takes || [])]));
  for (const e of stand) {
    const b = at.get(e.of), l = raw.landmarks.find((q) => q.id === e.id); e.x ??= b.cx; e.z ??= b.cz; e.rot ??= 0;
    if (b && !e.ring) e.ring = turn(b.footprint.map(([x, z]) => { const dx = x - e.x, dz = z - e.z, c = Math.cos(e.rot), s = Math.sin(e.rot); return [dx * c - dz * s, dx * s + dz * c]; }));
    if (l) Object.assign(l, { x: e.x, z: e.z, rot: e.rot }); else raw.landmarks.push({ id: e.id, name: e.name || b.name || e.id, x: e.x, z: e.z, rot: e.rot, w: e.w || b.w, d: e.d || b.d, height: e.h || (b && b.height) || 4, heightMetres: (e.h || (b && b.height) || 4) * 5, kind: 'building' });
  }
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
