// The piers of a waterfront: timber or concrete decks PIER_Y over the water, with a dark wall of piles round them.
// The map's outlines were laid whole, so a deck that touched the shore road ran across it as a wall as high as a man's
// chest, two lanes wide. A deck now ends at the pavement of whatever street it meets; and what stands on one stands on its
// boards (its building's base was the street's level: nearly half of a typical shed was under the planks).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_KIT as LK } from './chicago.js';

export const PIER_Y = 0.8;

/** poly on the side nx*x + nz*z <= c of a line. */
function _half(poly, nx, nz, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = nx * a[0] + nz * a[1] - c, fb = nx * b[0] + nz * b[1] - c;
    if (fa <= 0) out.push(a);
    if ((fa <= 0) !== (fb <= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out.length >= 3 ? out : [];
}
const _area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const _bounds = (p) => { const b = [Infinity, -Infinity, Infinity, -Infinity]; for (const [x, z] of p) { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); } return b; };

/**
 * parks: the layout's (those of surface 'pier'); roads: the carriageways, sw: the pavement beside them; tile: the boards'
 * uv scale. Returns null without any, else { deck, wall (geometries), on(x, z): on a deck }.
 */
export function pierDecks({ parks, roads, sw = 1.2, tile = 1 / 3 }) {
  const polys = parks.filter((p) => p.surface === 'pier').map((p) => p.polygon);
  if (!polys.length) return null;
  const pieces = [];
  for (const poly of polys) {
    let left = [poly];
    const b = _bounds(poly);
    for (const r of roads) for (let i = 0; i + 1 < r.points.length; i++) {
      const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], hw = r.width / 2 + sw;
      if (Math.max(ax, bx) + hw < b[0] || Math.min(ax, bx) - hw > b[1] || Math.max(az, bz) + hw < b[2] || Math.min(az, bz) - hw > b[3]) continue;
      const l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, m = (ax * -dz + az * dx), s0 = ax * dx + az * dz;
      // (the strip of the way, as four half-planes; what is outside the first, then outside the second of the rest, ...)
      const sides = [[-dz, dx, m + hw], [dz, -dx, -(m - hw)], [dx, dz, s0 + l + 0.1], [-dx, -dz, -(s0 - 0.1)]];
      left = left.flatMap((p) => {
        let rest = p; const out = [];
        for (const [nx, nz, c] of sides) {
          const past = _half(rest, -nx, -nz, -c); rest = _half(rest, nx, nz, c);
          if (past.length && _area(past) > 0.25) out.push(past);
          if (!rest.length) break;
        }
        return rest.length && _area(rest) > 0.25 ? out : [p]; // (it only touched the strip's box)
      });
    }
    for (const p of left) pieces.push({ p, b: _bounds(p) });
  }
  const on = (x, z) => { for (const { p, b } of pieces) if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && LK.pointInPoly(x, z, p)) return true; return false; };
  // A wall wherever there is deck on one side of an edge and none on the other (not between two pieces of a cut deck)
  const pos = [], idx = [];
  const wall = (a, b) => {
    const i0 = pos.length / 3;
    // (both faces, own vertices each: rings come in either winding)
    for (let k = 0; k < 2; k++) pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], PIER_Y, b[1], a[0], PIER_Y, a[1]);
    idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0 + 4, i0 + 6, i0 + 5, i0 + 4, i0 + 7, i0 + 6);
  };
  for (const { p } of pieces) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
    const nx = -(b[1] - a[1]) / l * 0.06, nz = (b[0] - a[0]) / l * 0.06, n = Math.max(1, Math.round(l / 1.2)), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    let from = -1;
    for (let k = 0; k <= n; k++) {
      const [x, z] = at((k + 0.5) / n), edge = k < n && on(x + nx, z + nz) !== on(x - nx, z - nz);
      if (edge && from < 0) from = k; else if (!edge && from >= 0) { wall(at(from / n), at(k / n)); from = -1; }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return { deck: mergeGeometries(pieces.map(({ p }) => LK.polygonGeom(p, PIER_Y, tile)), false), wall: g, on };
}
