// Traffic signals: a mast for each way into a junction, where the survey says there are lights, facing the traffic it stops.
//
// As they stand in Chicago: past the junction, on the driver's right, the arm reaching back over their lanes. Two phases, by the
// way the traffic runs: when the lights up and down the map are green, those across it are red. The cars keep to them (Car in city.js).
import * as THREE from 'three';

export const CYCLE = 16; // seconds: one way goes for 6, amber for 2, and then the other
/** 'green' | 'yellow' | 'red' for traffic running along x (across = true) or along z at a time in seconds. */
export function lightAt(time, across) {
  const t = (((time + (across ? CYCLE / 2 : 0)) % CYCLE) + CYCLE) % CYCLE;
  return t < 6 ? 'green' : t < 8 ? 'yellow' : 'red';
}

/** The junctions with lights: [{ nodes: [node index], x, z, ways: [{ edge, node, dx, dz, half }] }], a way being a street into it
 *  (dx, dz: the way its traffic drives). `points`: the survey's signals; a divided street's two crossings are one junction. */
export function signalJunctions(net, points, { reach = 5, minHalf = 0 } = {}) {
  const near = (n) => points.some((p) => Math.abs(p[0] - n.x) < reach && Math.abs(p[1] - n.z) < reach && Math.hypot(p[0] - n.x, p[1] - n.z) < reach);
  const lit = new Set(), group = new Map(), out = [];
  net.nodes.forEach((n, i) => { if (n.edges.length >= 3 && near(n)) lit.add(i); });
  for (const s of lit) {
    if (group.has(s)) continue;
    const nodes = [], todo = [s], inside = new Set([s]);
    while (todo.length) {
      const i = todo.pop(); nodes.push(i); group.set(i, out.length);
      for (const ei of net.nodes[i].edges) {
        const e = net.edges[ei], j = e.a === i ? e.b : e.a, m = net.nodes[j], o = net.nodes[s];
        if (e.len < 6 && !inside.has(j) && !group.has(j) && (lit.has(j) || (e.len < 2.5 && m.edges.length > 1)) && Math.hypot(m.x - o.x, m.z - o.z) < 9) { inside.add(j); todo.push(j); }
      }
    }
    const ways = [];
    for (const i of nodes) for (const ei of net.nodes[i].edges) {
      const e = net.edges[ei], j = e.a === i ? e.b : e.a;
      if (inside.has(j) || e.laneOff * 2 < minHalf) continue;
      const s2 = e.b === i ? 1 : -1;
      ways.push({ edge: ei, node: i, dx: e.dx * s2, dz: e.dz * s2, half: e.laneOff * 2 });
    }
    const x = nodes.reduce((t, i) => t + net.nodes[i].x, 0) / nodes.length, z = nodes.reduce((t, i) => t + net.nodes[i].z, 0) / nodes.length;
    out.push({ nodes, x, z, ways });
  }
  // (three ways or more, two of them crossing: elsewhere the street only bends)
  return out.filter((j) => j.ways.length >= 3 && j.ways.some((a) => j.ways.some((b) => Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.5)));
}

/** Where a way's mast stands: { x, z, ry, mirror } (the model: pole at the origin, arm along +X, lenses to +Z; mirror: arm
 *  along -X), or null when every corner is in some street's lanes. on(x, z, pad): on a carriageway. */
export function mastFor(net, j, w, on, ok = () => true) {
  const n = net.nodes[w.node], rx = -w.dz, rz = w.dx; // (rx, rz: the driver's right)
  let past = 0, out = 0; // (how far the junction goes on ahead, and to their right: a divided street's mast is past both its ways)
  for (const i of j.nodes) { const ox = net.nodes[i].x - n.x, oz = net.nodes[i].z - n.z; past = Math.max(past, ox * w.dx + oz * w.dz); out = Math.max(out, ox * rx + oz * rz); }
  let cross = 1.2;
  for (const v of j.ways) if (Math.abs(v.dx * w.dz - v.dz * w.dx) > 0.4) cross = Math.max(cross, v.half);
  const ry = Math.atan2(-w.dx, -w.dz);
  const at = (f, s, corner, kerb = false) => {
    const x = n.x + w.dx * f + rx * s, z = n.z + w.dz * f + rz * s;
    return !on(x, z, kerb ? -0.6 : 0.04) && ok(x, z) ? { x, z, ry, mirror: s > 0, corner } : null;
  };
  // (a third of a unit in from the kerb; where the walls come up to it, right at it)
  const spots = [[0.35, 0.35], [0.1, 0.1], [0.35, 0.1], [0.1, 0.35], [0.9, 0.12], [0.12, 0.9], [1.6, 0.35], [2.4, 0.35], [0.35, 1.6]];
  for (const [b, s] of spots) { const m = at(past + cross + b, out + w.half + s, 'far right'); if (m) return m; }
  for (const k of [0.02, -0.06, -0.14, -0.25, -0.36, -0.48]) { const m = at(past + cross + k, out + w.half + k, 'far right', true); if (m) return m; } // (walls right up to the street: on the kerbstone, or in the parking lane, where no car drives)
  for (const [b, s] of spots) { const m = at(past + cross + b, -w.half - s, 'far left'); if (m) return m; }
  for (const b of [1.2, 2, 3]) for (const s of [0.35, 0.1]) { const m = at(-cross - b, w.half + s, 'near right'); if (m) return m; } // (by the stop line)
  return null;
}

const GET = ['getX', 'getY', 'getZ', 'getW'];
/** The model the other way round (its arm along -X): the geometry mirrored, its faces turned back out. */
export function mirrored(geometry) {
  const g = new THREE.BufferGeometry();
  for (const k in geometry.attributes) {
    const a = geometry.attributes[k], n = a.count, s = a.itemSize, d = new Float32Array(n * s);
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) d[i * s + c] = a[GET[c]](i) * (c === 0 && (k === 'position' || k === 'normal' || k === 'tangent') ? -1 : 1);
    g.setAttribute(k, new THREE.BufferAttribute(d, s));
  }
  const idx = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(idx); g.name = (geometry.name || 'signal') + ' mirrored';
  return g;
}

/** The lights' cycle for the net's cars: each way in is told its line and its phase. net.signals.time is the level's clock. */
export function driveBy(net, list) {
  net.signals = { time: 0 };
  for (const j of list) for (const w of j.ways) {
    const e = net.edges[w.edge], cross = Math.max(1.2, ...j.ways.filter((v) => Math.abs(v.dx * w.dz - v.dz * w.dx) > 0.4).map((v) => v.half));
    (e.lights ||= {})[w.node] = { across: Math.abs(w.dx) > Math.abs(w.dz), line: Math.max(e.len * 0.4, e.len - cross - 1.9) };
  }
}
