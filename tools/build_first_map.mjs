// The first visit's street is a piece of the real Chicago: the blocks round the Willis Tower and the Wells Street L, cut out of
// chicago_layout.json with the same roads, lots, tracks and lights in it. The level builder (src/levels/chicago.js) makes it
// into a city as it does the whole map. node tools/build_first_map.mjs -> assets/levels/chicago_first.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHICAGO_HEROES } from '../src/levels/chicago_heroes.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/levels', f), 'utf8'));
const L = read('chicago_layout.json'), S = read('chicago_signals.json');
const PLAY = { minX: -299, maxX: -199, minZ: -106, maxZ: 22 };     // where the kaiju may go
const NAMED = 10, LOTS = 42, ROADS = 46;                            // how far past it there are named buildings, others on their real lots, and streets
const round = (n) => ({ minX: PLAY.minX - n, maxX: PLAY.maxX + n, minZ: PLAY.minZ - n, maxZ: PLAY.maxZ + n });
const BUILT = round(LOTS), NEAR = round(NAMED);
const START = { x: -260.6, z: -5.2, rot: 2.97 };                     // where Wacker Drive meets the river, looking up it to the tower: open ground, and behind the camera too
const HEAVY = new Set(['board_of_trade', 'northern_trust_50_s_lasalle']); // (models of half a megabyte and more, at the edge of it)

const inside = (b, x, z) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
const wide = round(ROADS);
const r1 = (v) => Math.round(v * 10) / 10;
/** The runs of a line that lie in the box, cut at its edge. */
function clip(points, b) {
  const runs = []; let run = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], dx = bx - ax, dz = bz - az; let t0 = 0, t1 = 1, out = false;
    for (const [p, q] of [[-dx, ax - b.minX], [dx, b.maxX - ax], [-dz, az - b.minZ], [dz, b.maxZ - az]]) {
      if (p === 0) { if (q < 0) out = true; } else { const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); }
    }
    if (out || t0 > t1) { if (run.length > 1) runs.push(run); run = []; continue; }
    const at = (t) => [r1(ax + dx * t), r1(az + dz * t)];
    if (!run.length) run.push(at(t0));
    run.push(at(t1));
    if (t1 < 1) { runs.push(run); run = []; }
  }
  if (run.length > 1) runs.push(run);
  return runs;
}
/** A polygon less what lies outside the box (Sutherland-Hodgman). */
function trim(poly, b) {
  for (const [axis, at, sign] of [[0, b.minX, 1], [0, b.maxX, -1], [1, b.minZ, 1], [1, b.maxZ, -1]]) {
    const out = [], ok = (p) => (p[axis] - at) * sign >= 0;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      if (ok(p)) out.push(p);
      if (ok(p) !== ok(q)) { const t = (at - p[axis]) / (q[axis] - p[axis]); out.push([r1(p[0] + (q[0] - p[0]) * t), r1(p[1] + (q[1] - p[1]) * t)]); }
    });
    poly = out;
  }
  return poly;
}
const cut = (list, b) => list.flatMap((r) => clip(r.points, b).map((points, i) => ({ ...r, id: i ? `${r.id}_${i}` : r.id, points })));

const roads = cut(L.roads.filter((r) => !r.expressway), wide), kept = new Map();
for (const r of L.roads) if (r.expressway) kept.set(r.id, false);
const edges = L.roadGraph.edges.filter((e) => kept.get(e.road) !== false).flatMap((e) => clip(e.points, wide).map((points) => ({ road: e.road, class: e.class, width: e.width, points })));
const heroes = CHICAGO_HEROES.filter((h) => inside(NEAR, h.x, h.z)), replaced = new Set(heroes.flatMap((h) => h.replaces));
const landmarks = L.landmarks.filter((l) => inside(NEAR, l.x, l.z) && !HEAVY.has(l.id)).map(({ desc, ...l }) => l);
const phoneLots = new Set(heroes.filter((h) => h.desktopOnly).flatMap((h) => h.replaces)); // (a phone builds the kit's block there)
const own = new Set(landmarks.map((l) => l.id)); // (a named one that is not built: the kit's block on its lot)
const buildings = L.buildings.filter((b) => inside(BUILT, b.cx, b.cz) && !(b.landmark && own.has(b.landmark)) && (!replaced.has(b.id) || phoneLots.has(b.id)))
  .map((b) => ({ id: b.id, cx: b.cx, cz: b.cz, rot: b.rot, w: b.w, d: b.d, height: b.height, ...(b.podiumOf ? { podiumOf: b.podiumOf } : {}), ...(b.src ? { src: b.src } : {}), ...(b.phoneSkip ? { phoneSkip: true } : {}) }));
const out = {
  meta: { name: 'Chicago (first street)', scale: L.meta.scale, source: L.meta.source, note: 'tools/build_first_map.mjs: a piece of chicago_layout.json' },
  first: true, bounds: BUILT, play: PLAY, heroes: heroes.map((h) => h.id),
  roads, roadGraph: { nodes: [], edges },
  buildings, landmarks,
  parks: L.parks.filter((p) => p.polygon.every(([x, z]) => inside(wide, x, z))).map((p) => ({ ...p, paths: [] })),
  water: L.water.filter((w) => w.kind === 'river').map((w) => ({ id: w.id, kind: w.kind, polygon: trim(w.polygon, wide) })).filter((w) => w.polygon.length > 2),
  bridges: L.bridges.filter((b) => inside(wide, b.x, b.z)),
  elevatedRail: cut(L.elevatedRail, wide), railStations: L.railStations.filter((s) => inside(wide, s.x, s.z)),
  signals: S.signals.filter(([x, z]) => inside(wide, x, z)),
  spawn: { player: START, enemies: [] },
};
fs.writeFileSync(path.join(ROOT, 'assets/levels/chicago_first.json'), JSON.stringify(out));
console.log(`${roads.length} streets, ${heroes.length} named buildings, ${landmarks.map((l) => l.id).join(', ')}, ${buildings.length} other lots, ${out.railStations.length} stations, ${out.signals.length} lights, ${out.parks.length} parks: ${(JSON.stringify(out).length / 1000).toFixed(0)} KB`);
