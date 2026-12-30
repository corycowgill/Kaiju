// Traffic signals: a mast for each way into a junction, where the survey says there are lights, facing the traffic it stops.
//
// Past the junction, on the driver's right, the arm reaching back over their lanes. Two phases: when the lights up and down the
// map are green, those across it are red. The cars keep to them (Car in city.js).
//
// Chicago finds its junctions in its cars' road net (signalJunctions), and its phases by the map's axes. The other cities' nets
// leave out the side streets, and miss crossings the map has no shared point at: cityLights() finds the junctions in the streets
// as they are drawn (crossings), and gives the ways of each two phases by their own directions, so a slanted grid is as good.
//
// A CITY'S BUILDER: cityLights({ ... add: [[x, z], ..], drop: [[x, z, r], ..], free: (x, z) => .. }) in the level's file. `add` is a
// junction the survey does not have (a point within a few units of where the streets meet), `drop` one there should be none at
// (every junction within r of the point; the cars do not stop there either), `free` false where no mast may stand (water, a
// plaza, a landmark's steps): the mast then goes to the next corner, or is left out. assets/levels/<city>_signals.json comes from
// tools/build_chicago_signals.py and is not edited by hand.
// How they look: `post` + `arm(way)` (a post at the kerb where arm says no), `paint` and `lit`, see plantSignals. Desktops have a mast
// for each way in; phones two a junction, on streets from `wide` up; phones on LOW load no props, so they have no lights and
// their cars know of none. In a browser: __qa.world.trafficSignals = { junctions, masts }.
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
      ways.push({ edge: ei, node: i, dx: e.dx * s2, dz: e.dz * s2, half: e.laneOff * 2, across: Math.abs(e.dx) > Math.abs(e.dz) });
    }
    const x = nodes.reduce((t, i) => t + net.nodes[i].x, 0) / nodes.length, z = nodes.reduce((t, i) => t + net.nodes[i].z, 0) / nodes.length;
    out.push({ nodes, x, z, ways });
  }
  // (three ways or more, two of them crossing: elsewhere the street only bends)
  return out.filter((j) => j.ways.length >= 3 && j.ways.some((a) => j.ways.some((b) => Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.5)));
}

/** Where a way's mast stands: { x, z, ry, mirror } (the model: pole at the origin, arm along +X, lenses to +Z; mirror: arm
 *  along -X), or null when every corner is in some street's lanes. on(x, z, pad): on a carriageway. far: how much further
 *  on to look for the corner where the streets meet at a slant. */
export function mastFor(net, j, w, on, ok = () => true, far = 0) {
  const n = net.nodes[w.node], rx = -w.dz, rz = w.dx; // (rx, rz: the driver's right)
  let past = 0, out = 0; // (how far the junction goes on ahead, and to their right: a divided street's mast is past both its ways)
  for (const i of j.nodes) { const ox = net.nodes[i].x - n.x, oz = net.nodes[i].z - n.z; past = Math.max(past, ox * w.dx + oz * w.dz); out = Math.max(out, ox * rx + oz * rz); }
  let cross = 1.2;
  for (const v of j.ways) if (Math.abs(v.dx * w.dz - v.dz * w.dx) > 0.4) cross = Math.max(cross, v.half);
  const ry = Math.atan2(-w.dx, -w.dz);
  const at = (f, s, corner, kerb = false) => {
    const x = n.x + w.dx * f + rx * s, z = n.z + w.dz * f + rz * s;
    return !on(x, z, kerb ? (far ? -0.95 : -0.6) : 0.04) && ok(x, z) ? { x, z, ry, mirror: s > 0, corner } : null;
  };
  // (a third of a unit in from the kerb; where the walls come up to it, right at it)
  const spots = [[0.35, 0.35], [0.1, 0.1], [0.35, 0.1], [0.1, 0.35], [0.9, 0.12], [0.12, 0.9], [1.6, 0.35], [2.4, 0.35], [0.35, 1.6]];
  for (const [b, s] of spots) { const m = at(past + cross + b, out + w.half + s, 'far right'); if (m) return m; }
  for (const k of [0.02, -0.06, -0.14, -0.25, -0.36, -0.48, ...(far ? [-0.56, -0.66, -0.76, -0.88] : [])]) { const m = at(past + cross + k, out + w.half + k, 'far right', true); if (m) return { ...m, inset: -k }; } // (walls right up to the street: on the kerbstone, or in the parking lane, where no car drives; inset: how far in, for a city that builds the corner out to it)
  for (let b = 0.6; b < far; b += 0.4) for (const s of [0.35, 0.1]) { const m = at(past + cross + b, out + w.half + s, 'far right'); if (m) return m; }
  for (const [b, s] of spots) { const m = at(past + cross + b, -w.half - s, 'far left'); if (m) return m; }
  for (let b = 0.6; b < far; b += 0.4) for (const s of [0.35, 0.1]) { const m = at(past + cross + b, -w.half - s, 'far left'); if (m) return m; }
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
    (e.lights ||= {})[w.node] = { across: w.across, line: Math.max(e.len * 0.4, e.len - cross - 1.9) };
  }
}

// ---- the junctions of the streets as they are drawn (every city but Chicago) ----
const CELL = 8, _seg = (i, k) => i * 8192 + k;
/** The two phases of a junction's ways: each goes with the one of two crossing ways it runs most nearly along. `across` is the
 *  pair that runs more nearly along x, so that a street keeps its phase from one junction to the next. */
export function phases(ways) {
  let p = 0, q = 0, most = -1;
  ways.forEach((a, i) => ways.forEach((b, k) => { const c = Math.abs(a.dx * b.dz - a.dz * b.dx) * (a.half + b.half); if (k > i && c > most) { most = c; p = i; q = k; } }));
  const like = (a, b) => Math.abs(a.dx * b.dx + a.dz * b.dz), P = ways[p], Q = ways[q];
  const pAcross = Math.abs(P.dx) === Math.abs(Q.dx) ? P.dx * P.dz > 0 : Math.abs(P.dx) > Math.abs(Q.dx);
  for (const w of ways) w.across = (like(w, P) >= like(w, Q)) === pAcross;
  return ways;
}
/** Where the drawn streets meet at the survey's signals. roads: [{ name, width, expressway, points }]. Returns { nodes, list,
 *  lost: [[x, z, why]] }: list as signalJunctions gives it, each way with its phase (across), its street's name and `row`, how
 *  far on along it the crossing street's far kerb is. A freeway is no junction: its ramps come down on piers, or are not drawn. */
export function crossings(roads, points, { reach = 5, ring = 6, drop = [] } = {}) {
  const grid = new Map(), nodes = [], list = [], lost = [];
  const put = (s) => { for (let i = Math.floor(Math.min(s.x0, s.x1) / CELL); i <= Math.floor(Math.max(s.x0, s.x1) / CELL); i++) for (let k = Math.floor(Math.min(s.z0, s.z1) / CELL); k <= Math.floor(Math.max(s.z0, s.z1) / CELL); k++) { const c = _seg(i, k), l = grid.get(c); if (l) l.push(s); else grid.set(c, [s]); } };
  for (const r of roads) for (let i = 1; i < r.points.length; i++) {
    const [x0, z0] = r.points[i - 1], [x1, z1] = r.points[i], len = Math.hypot(x1 - x0, z1 - z0);
    if (len > 0.01) put({ x0, z0, x1, z1, len, dx: (x1 - x0) / len, dz: (z1 - z0) / len, half: r.width / 2, r, i });
  }
  const near = (x, z, d) => {
    const out = new Set();
    for (let i = Math.floor((x - d) / CELL); i <= Math.floor((x + d) / CELL); i++) for (let k = Math.floor((z - d) / CELL); k <= Math.floor((z + d) / CELL); k++) for (const s of grid.get(_seg(i, k)) || []) {
      const t = Math.max(0, Math.min(s.len, (x - s.x0) * s.dx + (z - s.z0) * s.dz));
      if (Math.hypot(s.x0 + s.dx * t - x, s.z0 + s.dz * t - z) < d) out.add(s);
    }
    return [...out];
  };
  /** The ways in: where the streets cut a circle round the place, running from it (or past it by no more than `by`). */
  const waysAt = (cx, cz, ring, by) => {
    const ways = [];
    for (const s of near(cx, cz, ring)) {
      if (s.r.expressway) continue;
      const mx = s.x0 - cx, mz = s.z0 - cz, b = mx * s.dx + mz * s.dz, q = b * b - (mx * mx + mz * mz - ring * ring);
      if (q <= 0) continue;
      for (const t of [-b - Math.sqrt(q), -b + Math.sqrt(q)]) {
        if (t < 0 || t > s.len) continue;
        const qx = mx + s.dx * t, qz = mz + s.dz * t, g = qx * s.dx + qz * s.dz > 0 ? -1 : 1, dx = s.dx * g, dz = s.dz * g; // (the way in)
        const on = -(qx * dx + qz * dz), off = Math.abs(qx * dz - qz * dx);
        if (off > by || on < ring * 0.7) continue;
        const w = { x: cx + qx + dx * on, z: cz + qz + dz * on, dx, dz, half: s.half, name: s.r.name || '', off };
        const same = ways.findIndex((v) => v.dx * dx + v.dz * dz > 0.94); // (the same street twice over: its two carriageways, drawn as one)
        if (same < 0) ways.push(w); else if (w.half > ways[same].half + 0.01 || (w.half > ways[same].half - 0.01 && off < ways[same].off)) ways[same] = w;
      }
    }
    return ways;
  };
  const crossed = (ways) => ways.length >= 3 && ways.some((a) => ways.some((b) => Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.5));
  const found = [];
  for (const [px, pz] of points) {
    const segs = near(px, pz, reach + 1), meet = [];
    for (let i = 0; i < segs.length; i++) for (let k = i + 1; k < segs.length; k++) {
      const a = segs[i], b = segs[k], c = a.dx * b.dz - a.dz * b.dx;
      if ((a.r === b.r && Math.abs(a.i - b.i) < 2) || a.r.expressway || b.r.expressway || Math.abs(c) < 0.3) continue;
      const ex = b.x0 - a.x0, ez = b.z0 - a.z0, t = (ex * b.dz - ez * b.dx) / c, u = (ex * a.dz - ez * a.dx) / c;
      if (t < -b.half - 0.3 || t > a.len + b.half + 0.3 || u < -a.half - 0.3 || u > b.len + a.half + 0.3) continue; // (a side street that ends anywhere in the other's lanes meets it)
      const x = a.x0 + a.dx * t, z = a.z0 + a.dz * t, d = Math.hypot(x - px, z - pz);
      if (d < reach) meet.push([d, x, z]);
    }
    meet.sort((a, b) => a[0] - b[0]);
    let j = null;
    // (then a wider look: where several streets run together at a slant, their lines do not all pass by one place)
    for (const [R, by] of [[ring, 2.2], [ring + 1.5, 4.5]]) for (const [, x, z] of j ? [] : meet) { const ways = waysAt(x, z, R, by); if (crossed(ways)) { j = { x, z, ways }; break; } }
    if (!j) { lost.push([px, pz, !segs.length ? 'no street' : segs.some((s) => s.r.expressway) ? 'a freeway or its ramp' : meet.length ? 'the streets only bend, or end' : 'no street crosses there (a crosswalk, a driveway)']); continue; }
    if (drop.some(([x, z, r = 4]) => Math.hypot(j.x - x, j.z - z) < r)) { lost.push([px, pz, 'refused']); continue; }
    if (!found.some((o) => Math.hypot(o.x - j.x, o.z - j.z) < 3.4)) found.push(j);
  }
  // Two crossings whose boxes touch (a street of two carriageways) are one junction; the piece of street between them is not a way in
  const of = found.map((_, i) => i), root = (i) => (of[i] === i ? i : (of[i] = root(of[i])));
  for (let i = 0; i < found.length; i++) for (let k = i + 1; k < found.length; k++) {
    const a = found[i], b = found[k], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d < 7.5) of[root(k)] = root(i);
  }
  const groups = new Map(); found.forEach((j, i) => { const g = groups.get(root(i)); if (g) g.push(j); else groups.set(root(i), [j]); });
  for (const g of groups.values()) {
    const j = { nodes: [], x: 0, z: 0, ways: [] };
    for (const c of g) { j.nodes.push(nodes.length); nodes.push({ x: c.x, z: c.z }); j.x += c.x / g.length; j.z += c.z / g.length; }
    for (const c of g) for (const w of c.ways) {
      if (g.some((o) => { const ex = c.x - o.x, ez = c.z - o.z; return o !== c && (ex * w.dx + ez * w.dz) / Math.hypot(ex, ez) > 0.85; })) continue; // (it comes from the other crossing)
      j.ways.push({ ...w, node: nodes.push({ x: w.x, z: w.z }) - 1 });
    }
    if (!crossed(j.ways)) { lost.push([j.x, j.z, 'the streets only bend, or end']); continue; }
    phases(j.ways);
    for (const w of j.ways) {
      w.row = 1.2;
      for (const v of j.ways) { const s = Math.abs(v.dx * w.dz - v.dz * w.dx); if (s > 0.4) w.row = Math.max(w.row, Math.min(8, (v.half + w.half * Math.sqrt(Math.max(0, 1 - s * s))) / s)); }
    }
    list.push(j);
  }
  for (const l of lost) if (l[2] !== 'refused' && list.some((j) => Math.hypot(j.x - l[0], j.z - l[1]) < 9)) l[2] = 'beside a junction that has its lights';
  return { nodes, list, lost };
}

/** driveBy for junctions that are not in the cars' net: each way's stop line is found on the edge it falls on, and told to the
 *  edges it is driven up to by as well (a light a car sees only when it is upon it stops it dead). Sets net.signals.queue: the
 *  cars wait behind one another in their lane, and see over the end of their edge while the street only goes on (edge.on). */
export function driveTo(net, list) {
  net.signals = { time: 0, queue: true };
  const grid = new Map();
  net.edges.forEach((e, ei) => {
    const A = net.nodes[e.a], n = Math.max(1, Math.ceil(e.len / 4)), seen = new Set();
    for (let k = 0; k <= n; k++) { const c = _seg(Math.floor((A.x + e.dx * e.len * k / n) / CELL), Math.floor((A.z + e.dz * e.len * k / n) / CELL)); if (seen.has(c)) continue; seen.add(c); const l = grid.get(c); if (l) l.push(ei); else grid.set(c, [ei]); }
    for (const from of [e.a, e.b]) { // (from: the node it is entered by; the street goes on over the other)
      const to = from === e.a ? e.b : e.a, on = net.nodes[to].edges;
      if (on.length === 2) (e.on ||= {})[from] = on[0] === ei ? on[1] : on[0];
    }
  });
  let lines = 0;
  for (const j of list) for (const w of j.ways) {
    const back = w.row + 1.9, x = w.x - w.dx * back, z = w.z - w.dz * back;
    const other = list.some((o) => o !== j && Math.hypot(o.x - x, o.z - z) < 3.6); // (no room to stop between two junctions: the one before it holds them)
    if (other) continue;
    const done = new Set();
    for (let i = Math.floor(x / CELL) - 1; i <= Math.floor(x / CELL) + 1; i++) for (let k = Math.floor(z / CELL) - 1; k <= Math.floor(z / CELL) + 1; k++) for (const ei of grid.get(_seg(i, k)) || []) {
      if (done.has(ei)) continue; done.add(ei);
      const e = net.edges[ei], A = net.nodes[e.a], ox = x - A.x, oz = z - A.z, t = ox * e.dx + oz * e.dz, g = e.dx * w.dx + e.dz * w.dz;
      if (t < 0 || t > e.len || Math.abs(ox * e.dz - oz * e.dx) > 1.4 || Math.abs(g) < 0.9) continue;
      let to = g > 0 ? e.b : e.a, line = g > 0 ? t : e.len - t, at = ei; lines++;
      for (let hops = 0; hops < 5; hops++) {
        const q = net.edges[at], from = to === q.a ? q.b : q.a, l = (q.lights ||= {}), was = l[to], light = { across: w.across, line };
        if (!was || was.line > line) { light.next = was; l[to] = light; } else { let p = was; while (p.next && p.next.line < line) p = p.next; if (Math.abs(p.line - line) > 0.5) { light.next = p.next; p.next = light; } }
        if (line > 7 || net.nodes[from].edges.length !== 2) break;
        const b = net.nodes[from].edges; at = b[0] === at ? b[1] : b[0]; to = from; line += net.edges[at].len;
      }
    }
  }
  return lines;
}

// ---- planting them ----
const _made = new WeakMap(); // (a model's geometry -> what is made of it, once: a level is built again for every run)
const made = (g, key, f) => { let m = _made.get(g); if (!m) _made.set(g, m = {}); return (m[key] ||= f(g)); };
/** The faces of one colour of a palette in another's: cells of its 16 x 16. */
const repaint = (cells) => (geometry) => {
  const g = geometry.clone(), a = geometry.attributes.uv, d = new Float32Array(a.count * 2), C = (v) => Math.floor(v * 16);
  for (let i = 0; i < a.count; i++) { let u = a.getX(i), v = a.getY(i); const to = cells[C(u) + ',' + C(v)]; if (to) { u = (to[0] + 0.5) / 16; v = (to[1] + 0.5) / 16; } d[i * 2] = u; d[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(d, 2));
  return g;
};
/** A signal on a post at the kerb, no arm: its head held out to the lane's side (+X) at the height drivers look, a smaller one below
 *  for those on foot; two: another head on the other side, for the traffic coming past the post out of the cross street (its lenses
 *  look to -X, and show that street's light). In metres, painted from the palette of the city's mast model.
 *  walk: the walkers' own boxes at the height of a head and a half, one to each crossing, a raised hand of light in them.
 *  c: the palette's cells { pole, base, head, red, amber, green }; H: the post's height. */
export function postGeometry({ c, H = 4.3, two = false, walk = false }) {
  const pos = [], nor = [], uv = [], idx = [];
  const face = (P, n, cell) => { const v = pos.length / 3; for (const p of P) { pos.push(...p); nor.push(...n); uv.push((cell[0] + 0.5) / 16, (cell[1] + 0.5) / 16); } for (let i = 2; i < P.length; i++) idx.push(v, v + i - 1, v + i); };
  const tube = (r0, r1, y0, y1, n, cell, cap) => {
    const at = (r, y, i) => { const a = i / n * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; face([at(r0, y0, i), at(r0, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i)], [Math.sin(a), 0, Math.cos(a)], cell); }
    if (cap) face(Array.from({ length: n }, (_, i) => at(r1, y1, i)), [0, 1, 0], cell);
  };
  const box = (x, y, z, w, h, d, cell, put = (p) => p) => {
    const X = w / 2, Y = h / 2, Z = d / 2;
    for (const [P, n] of [[[[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]], [0, 0, 1]], [[[X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]], [0, 0, -1]], [[[X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]], [1, 0, 0]],
      [[[-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]], [-1, 0, 0]], [[[-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]], [0, 1, 0]], [[[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]], [0, -1, 0]]]) face(P.map((p) => put([p[0] + x, p[1] + y, p[2] + z])), put(n, true), cell);
  };
  tube(0.17, 0.15, 0, 0.32, 6, c.base || c.pole, true); tube(0.1, 0.085, 0.3, H, 6, c.pole, true);
  // (turned: the head for the cross street, a quarter round)
  const head = (y, put) => {
    for (const k of [0.42, -0.42]) box(0.17, y + k, 0, 0.3, 0.05, 0.05, c.head, put);
    box(0.46, y, 0, 0.36, 1.08, 0.2, c.head, put);
    [c.red, c.amber, c.green].forEach((cell, i) => {
      const ly = y + 0.34 - i * 0.34, L = Array.from({ length: 6 }, (_, k) => [0.46 + Math.cos(k * Math.PI / 3) * 0.135, ly + Math.sin(k * Math.PI / 3) * 0.135, 0.106]);
      face(L.map((p) => put(p)), put([0, 0, 1], true), cell);
      const a = [0.31, ly + 0.1, 0.1], b = [0.61, ly + 0.1, 0.1], e = [0.6, ly + 0.13, 0.32], f = [0.32, ly + 0.13, 0.32], t = 0.05;
      face([a, b, e, f].map((p) => put([p[0], p[1] + t, p[2]])).reverse(), put([0, 1, 0], true), c.head); face([a, b, e, f].map((p) => put(p)), put([0, -1, 0], true), c.head); // (its hood)
      face([[0.32, ly + 0.13, 0.32], [0.6, ly + 0.13, 0.32], [0.6, ly + 0.18, 0.32], [0.32, ly + 0.18, 0.32]].map((p) => put(p)), put([0, 0, 1], true), c.head);
    });
  };
  head(H - 0.62, (p) => p);
  if (two) head(H - 1.75, ([x, y, z]) => [-z, y, x]);
  else box(0.3, H - 1.75, 0, 0.36, 0.4, 0.2, c.head);
  if (walk) for (const put of [(p) => p, ([x, y, z]) => [z, y, -x]]) {
    const y = 2.02, z = 0.3, rect = (x0, x1, y0, y1) => face([[x0, y + y0, z + 0.106], [x1, y + y0, z + 0.106], [x1, y + y1, z + 0.106], [x0, y + y1, z + 0.106]].map((p) => put(p)), put([0, 0, 1], true), c.amber);
    box(0, y, z, 0.42, 0.44, 0.2, c.head, put); box(0, y + 0.235, z + 0.13, 0.42, 0.03, 0.2, c.head, put); box(0, y, 0.15, 0.08, 0.06, 0.16, c.pole, put);
    rect(-0.07, 0.07, -0.15, 0.01); for (let k = 0; k < 4; k++) rect(-0.07 + k * 0.038, -0.044 + k * 0.038, 0.01, [0.1, 0.14, 0.14, 0.1][k]); rect(0.07, 0.115, -0.07, -0.035); rect(0.09, 0.115, -0.035, 0.03);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx); g.name = 'signal post';
  return g;
}

const WIDE = 1.002; // (a mast of the ways across is this much wider than it is: by that its lamps know their phase, standing or fallen)
/**
 * Puts the masts up and runs their lamps. o: K (city.js CITY_KIT), scene, world, animators, buildings (their walls), lite,
 * list and at (signalJunctions' and its net, or crossings'), traffic (the cars' net, already told: driveBy / driveTo),
 * prop (the city's mast), height (u), on (layStreets' on), free(x, z) (may a mast stand there), shown(j, lite) => the ways of a
 * junction that get one, far (mastFor's), tile (how wide its batches are), post ({ c, H, two }: postGeometry's) for the ways where
 * arm(w) is false, paint (repaint's cells), lit: the model's emissive map holds the lamps' colours, not a mask of them.
 */
export function plantSignals({ K, scene, world, animators, buildings, lite, list, at, traffic, prop, height, on, free, shown, far = 0, tile = 0, reach = 0, post = null, arm = null, paint = null, lit = false }) {
  const stand = new Map(); // (the walls as they were built: a landmark's outline on the map runs out over the pavement)
  for (const b of buildings) for (let i = Math.floor((b.x - b.w / 2) / 16); i <= Math.floor((b.x + b.w / 2) / 16); i++) for (let k = Math.floor((b.z - b.d / 2) / 16); k <= Math.floor((b.z + b.d / 2) / 16); k++) {
    const c = i * 4096 + k, l = stand.get(c); if (l) l.push(b); else stand.set(c, [b]);
  }
  const walls = (x, z) => (stand.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || []).some((b) => {
    const o = b.obb, dx = x - b.x, dz = z - b.z;
    return o ? Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd : Math.abs(dx) < b.w / 2 && Math.abs(dz) < b.d / 2;
  });
  const masts = [], size = K.propSize(prop);
  let pal = null; const lens = {};
  K.propScene(prop)?.traverse((o) => {
    if (!o.isMesh) return;
    if (/lens_(red|yellow|green)/.test(o.material.name)) lens[o.material.name.match(/lens_(\w+)/)[1]] = o.material;
    if (o.material.emissiveMap && /traffic_signal/.test(o.material.name)) pal = o.material;
  });
  const posts = post && pal ? postGeometry(post) : null, flipped = posts && mirrored(posts);
  for (const j of list) for (const w of shown(j, lite)) {
    const m = mastFor(at, j, w, on, (x, z) => free(x, z) && !walls(x, z) && !masts.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5), far);
    if (!m) continue;
    const short = posts && !arm(w); let sig;
    masts.push({ ...m, dx: w.dx, dz: w.dz, across: w.across, post: !!short });
    if (short) {
      sig = new THREE.Group(); sig.scale.setScalar(height / size.y);
      const o = new THREE.Mesh(m.mirror ? flipped : posts, pal); o.receiveShadow = true; sig.add(o);
    } else {
      sig = K.cloneProp(prop, height);
      // (the light model alone: the heads and lenses are the same)
      sig.traverse((o) => { if (!o.isMesh) return; o.geometry = K.lod1Of(o.geometry) || o.geometry; if (paint) o.geometry = made(o.geometry, 'paint', repaint(paint)); if (m.mirror) { o.geometry = made(o.geometry, 'mirror', mirrored); o.position.x *= -1; o.updateMatrix(); } });
    }
    if (w.across) sig.scale.x *= WIDE;
    sig.position.set(m.x, 0, m.z);
    sig.rotation.y = m.ry;
    sig.matrixAutoUpdate = false; sig.updateMatrix();
    sig.userData.instance = true; sig.userData.instanceLight = true; if (reach) sig.userData.instanceReach = reach; else if (tile) sig.userData.instanceTile = tile;
    scene.add(sig);
  }
  if (world) world.trafficSignals = { junctions: list, masts };
  animators.push({ update(dt, time) { if (traffic.signals) traffic.signals.time = time; } });
  // One city-wide cycle on the shared lens materials
  const col = { red: 0xff2a1a, yellow: 0xffaa22, green: 0x33ff88 };
  for (const [k, m] of Object.entries(lens)) m.emissive.setHex(col[k]);
  if (Object.keys(lens).length) {
    let was = '';
    animators.push({
      update(dt, time) {
        const now = lightAt(time, false);
        if (now === was) return;
        was = now;
        for (const [k, m] of Object.entries(lens)) m.emissiveIntensity = k === now ? 1.6 : 0.04;
      },
    });
  } else if (pal) {
    // Merged signal (one material, ~4x fewer draws): its emissive map is a
    // lens MASK (R red, G green, B amber lens faces, black elsewhere); a
    // shader hook turns it into the lit lens colour per a 3-float uniform
    // driven by the same city-wide cycle
    const uLens = { value: new THREE.Vector3(0, 0, 0) }, uCross = { value: new THREE.Vector3(0, 0, 0) }; // red, amber, green: for traffic along z, and along x
    pal.emissive.setRGB(1, 1, 1); pal.emissiveIntensity = 1.6;
    // (lit: San Francisco's map has the lamps' own dim colours, and other lamps' beside them: told apart by hue)
    const mask = lit ? 'vec3 lensMaskOf( vec3 e ) { return vec3( step( e.g, e.r * 0.15 ) * step( 0.02, e.r ), step( e.r * 2.0, e.g ) * step( 0.02, e.g ), step( e.r * 0.15, e.g ) * step( e.g, e.r ) * step( e.b, e.r * 0.2 ) * step( 0.02, e.r ) ); }\n'
      : 'vec3 lensMaskOf( vec3 e ) { return e; }\n';
    pal.onBeforeCompile = (sh) => {
      sh.uniforms.uLens = uLens; sh.uniforms.uCross = uCross;
      // (which of the two a mast shows: WIDE. A lens that looks along the model's X is a post's second head, for the other street)
      sh.vertexShader = 'uniform vec3 uLens;\nuniform vec3 uCross;\nflat varying vec3 vLens;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        mat3 lensAt = mat3( modelMatrix );
        #ifdef USE_INSTANCING
          lensAt = lensAt * mat3( instanceMatrix );
        #endif
        bool lensAcross = dot( lensAt[ 0 ], lensAt[ 0 ] ) > dot( lensAt[ 1 ], lensAt[ 1 ] ) * 1.002;
        if ( abs( normal.x ) > 0.7 ) lensAcross = ! lensAcross;
        vLens = lensAcross ? uCross : uLens;`);
      // Off lenses: base colour x0.25 so they read unlit, not half-lit
      sh.fragmentShader = 'flat varying vec3 vLens;\n' + mask + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_EMISSIVEMAP
        vec3 lensOff = lensMaskOf( texture2D( emissiveMap, vEmissiveMapUv ).rgb ).rbg * ( 1.0 - step( 0.5, vLens ) );
        diffuseColor.rgb *= 1.0 - 0.75 * clamp( lensOff.x + lensOff.y + lensOff.z, 0.0, 1.0 );
      #endif`).replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        vec3 lensMask = lensMaskOf( texture2D( emissiveMap, vEmissiveMapUv ).rgb );
        totalEmissiveRadiance *= vec3( 1.0, 0.024, 0.01 ) * lensMask.r * vLens.x + vec3( 1.0, 0.4, 0.016 ) * lensMask.b * vLens.y + vec3( 0.02, 0.62, 0.16 ) * lensMask.g * vLens.z;
      #endif`);
    };
    pal.customProgramCacheKey = () => (lit ? 'chi-signal-lens-3-lit' : 'chi-signal-lens-3');
    pal.needsUpdate = true;
    animators.push({
      update(dt, time) {
        for (const [u, across] of [[uLens, false], [uCross, true]]) { const c = lightAt(time, across); u.value.set(c === 'red' ? 1 : 0.025, c === 'yellow' ? 1 : 0.025, c === 'green' ? 1 : 0.025); }
      },
    });
  }
  return masts;
}

/** A city's lights from first to last: its junctions found in the streets as drawn, the cars told, the masts up. Needs, of
 *  plantSignals' own, all but list, at and shown; and roads (as laid), points (the survey's), add, drop (see the head of this
 *  file), wide (a street from this width up is an avenue: on phones only they have lights, two masts a junction). */
export function cityLights({ roads, points, add = [], drop = [], wide = 5, traffic, ...o }) {
  if (!o.K.hasProp(o.prop) || !points) return null;
  const J = crossings(roads, [...points, ...add], { drop });
  driveTo(traffic, J.list);
  const shown = (j, lite) => {
    const ways = []; // (two carriageways of one street: one mast for both, past the further)
    for (const w of j.ways) if (!ways.some((v) => v.dx * w.dx + v.dz * w.dz > 0.9)) ways.push(w);
    if (!lite) return ways;
    const big = ways.filter((w) => w.half * 2 >= wide), a = big[0];
    return a ? [a, big.find((w) => w.across !== a.across) || big[1]].filter(Boolean) : [];
  };
  const masts = plantSignals({ far: 5, ...o, traffic, list: J.list, at: { nodes: J.nodes }, shown });
  return { ...J, masts };
}
