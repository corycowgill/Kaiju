// Washington's streets by what is marked on them: which way each runs, the red lanes of the buses, the cycle lanes at the
// kerb and beside the parked cars, the two-way tracks of 15th and 9th Street and the one down the middle of Pennsylvania
// Avenue; and where the kerb comes in before the houses. From assets/levels/dc_lanes.json (tools/build_dc_lanes.py); drawn by
// streets.js, driven by city.js, both by road.rule.
const PARK = 0.74, LANE = 0.42, TRACK = 0.56, PAIR = 0.92, MID = 0.62;
const LEAVE = /Circle|Bridge|Tunnel|Expressway|Freeway|Parkway|Highway|Capitol Driveway|Capitol Plaza|Ellipse Road|Boundary Drive/;

// (brick: all of the pavement on Capitol Hill and in old Foggy Bottom, a strip along the kerb downtown and down Pennsylvania Avenue)
function brick(r) {
  const [x, z] = r.points[r.points.length >> 1];
  if ((x > 385 && z < 165 && z > -160 && r.width < 6 && !/Capitol|Union/.test(r.name)) || (x < -285 && z < -120 && r.width < 6) || (x > 455 && z < -160)) return 'all';
  return (z < -128 && x > -300 && x < 385 && !/Lafayette|Jackson|Madison/.test(r.name)) || /^Pennsylvania Avenue (Northwest|Southeast)/.test(r.name) || (x > 385 && z < 165 && z > -160 && r.width > 6 && /Independence|Constitution|Massachusetts|New Jersey|Maryland/.test(r.name)) ? 'edge' : '';
}

function rule(r, m, way) {
  if (r.expressway || r.kind === 'alley' || LEAVE.test(r.name) || r.width < 4) return null;
  // (k: how far from the middle the kerb is, where houses stand at the lanes and a pavement is laid before them)
  const big = r.width > 6, h = r.width / 2, k = m?.k && m.k < h ? m.k : 0, walk = brick(r), w = k || h, tracks = [], left = { x: -w + 0.1 }, right = { x: w - 0.1 };
  let park = ''; const mark = (m?.bus ? 'bus ' : '') + (m?.mid ? 'mid ' : '') + (k || '') + walk, key = [mark + (m?.l || ''), mark + (m?.r || '')];
  // From the kerb inwards, along the points of the road: a track at the kerb, or the parked cars and a lane beside them
  for (const [side, e, s] of [['l', left, -1], ['r', right, 1]]) {
    const v = m?.[side], fwd = way || s; // (which way that side drives)
    if ((v === 'pair' || v === 'track') && w > (big ? 2 : 1.6)) { const l = v === 'pair' ? PAIR : TRACK; tracks.push({ o: s * (w - 0.06 - l / 2), w: l, two: v === 'pair', way: fwd, posts: -s, green: true }); e.x = s * (w - 0.06 - l - 0.2); continue; }
    if (!k && !(m?.bus && s === (way || s)) && !(big && !way && m?.mid)) { e.x = s * (h - PARK); park += (way || 1) === s || !way ? 'r' : 'l'; }
    if (v === 'lane' && Math.abs(e.x) > (big ? 1.9 : 1.4)) { const l = big ? 0.5 : LANE; tracks.push({ o: e.x - s * l / 2, w: l, two: false, way: fwd, posts: 0, green: big }); e.x -= s * (l + 0.04); }
  }
  if (m?.mid) tracks.push({ o: 0, w: MID * 2, two: true, way: 1, posts: 2, green: true });
  const both = { loose: true, key, w: r.width, big, bus: m?.bus || 0, tracks, ...(k ? { kerb: k } : null), ...(walk ? { walk } : null) };
  if (!way) {
    const lo = m?.mid ? MID + 0.24 : big ? 0.08 : 0.04, hi = Math.min(right.x, -left.x);
    // (both sides of a street have the cars or neither: a track at one side takes the other's bays)
    return { ...both, two: true, lo, hi, n: Math.max(1, Math.floor((hi - lo) / (big ? 0.75 : 0.98) + 0.03)), median: 0, open: !!m?.mid, park: park.length > 1 ? 'r' : '' };
  }
  const lo = way > 0 ? left.x : -right.x, hi = way > 0 ? right.x : -left.x;
  return { ...both, two: false, lo, hi, n: Math.max(1, Math.min(5, Math.floor((hi - lo) / (big ? 0.95 : 1.3) + 0.03))), park };
}

/** The layout's streets with their rules, once the lots are cut to them. */
export function lanesInLayout(L, S) {
  L.lanes = S; const by = new Map();
  for (const r of L.roads) { const w = S.ways[r.id]; if (w) r.way = w; const u = rule(r, S.lanes[r.id], w || 0); if (u) { r.rule = u; by.set(r.id, r); } else if (w) delete r.way; }
  // The traffic's own lines: some are of a street that was joined to its other half, or left out: those go by the marks of the
  // one that is drawn there; where none is (a freeway up on its piers) nobody drives on the ground
  const ids = new Set(L.roads.map((r) => r.id)), G = L.roads.filter((r) => !(L.freeways && r.expressway)), out = [];
  const under = (x, z, ex, ez) => { let b = null; const el = Math.hypot(ex, ez); // (which street lies there, going the same way; a short piece may cross from one half of an avenue to the other)
    for (const r of G) for (let i = 1; i < r.points.length; i++) {
    const [ax, az] = r.points[i - 1], dx = r.points[i][0] - ax, dz = r.points[i][1] - az, l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < 1.9 && (el < 5 || Math.abs(ex * dx + ez * dz) > 0.6 * el * Math.sqrt(l)) && (!b || d < b.d)) b = { d, r, dx, dz }; } return b; };
  for (const e of L.netRoads) {
    const r = by.get(e.road); if (r) { e.rule = r.rule; if (r.way) e.way = r.way; }
    if (ids.has(e.road)) { out.push(e); continue; }
    for (let i = 1, run = null; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1], e.points[i]], q = under((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]);
      if (!q) { run = null; continue; }
      const c = q.d < 1.2 ? q.r : null, on = c ? (b[0] - a[0]) * q.dx + (b[1] - a[1]) * q.dz : 0;
      if (run?.r === c) run.e.points.push(b); else out.push((run = { r: c, e: { ...e, points: [a, b] } }).e);
      if (c) { run.e.width = c.width; if (c.rule) run.e.rule = c.rule; if (c.way && !e.way && Math.abs(on) > 0.6 * Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(q.dx, q.dz)) run.e.way = on < 0 ? -c.way : c.way; }
    }
  }
  L.netRoads = weave(out);
}

/** One line of traffic for each street. An avenue whose two halves were joined on the map still had both their lines, one on
 *  the other, and the cars of the one drove through those of the other (a sixth of all the streets). Where two run side by side
 *  they are drawn together: every corner of one that lies along another is set on it, and what is then there twice goes. */
function weave(roads) {
  const N = [], S = [], at = new Map(), key = (x, z) => Math.round(x / 0.6) + ',' + Math.round(z / 0.6);
  const node = (x, z) => { for (const i of at.get(key(x, z)) || []) if (Math.hypot(N[i][0] - x, N[i][1] - z) < 0.3) return i; const i = N.push([x, z]) - 1; for (const u of [-0.3, 0.3]) for (const v of [-0.3, 0.3]) { const k = key(x + u, z + v); (at.get(k) || at.set(k, []).get(k)).push(i); } return i; };
  for (const e of roads) for (let i = 1; i < e.points.length; i++) { const a = node(...e.points[i - 1]), b = node(...e.points[i]); if (a !== b) S.push({ a, b, e, way: e.way || 0 }); }
  const own = N.map(() => []); for (const s of S) { own[s.a].push(s); own[s.b].push(s); }
  const swap = (s, from, to) => { if (s.a === from) s.a = to; if (s.b === from) s.b = to; own[to].push(s); };
  for (let pass = 0; pass < 3; pass++) for (let v = 0; v < N.length; v++) {
    const mine = own[v].filter((s) => s.a !== s.b && (s.a === v || s.b === v)); if (!mine.length) continue;
    const [x, z] = N[v], dirs = mine.map((s) => { const p = N[s.a], q = N[s.b], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), next = new Set(mine.flatMap((s) => [s.a, s.b]));
    let best = null;
    for (const s of S) {
      if (s.a === v || s.b === v || s.a === s.b) continue;
      const p = N[s.a], q = N[s.b]; if (Math.min(p[0], q[0]) - 2 > x || Math.max(p[0], q[0]) + 2 < x || Math.min(p[1], q[1]) - 2 > z || Math.max(p[1], q[1]) + 2 < z) continue;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, t = (x - p[0]) * dx + (z - p[1]) * dz, d = Math.abs((x - p[0]) * dz - (z - p[1]) * dx);
      if (t < -0.2 || t > l + 0.2 || d > 1.1 || (best && d >= best.d) || !dirs.some((u) => Math.abs(u[0] * dx + u[1] * dz) > 0.94)) continue;
      const end = t < 0.5 ? s.a : t > l - 0.5 ? s.b : -1; if (end >= 0 && next.has(end)) continue;
      best = { d, s, end, x: p[0] + dx * t, z: p[1] + dz * t };
    }
    if (!best) continue;
    if (best.end >= 0) { for (const s of mine) swap(s, v, best.end); own[v] = []; continue; }
    const s = best.s, tail = { ...s, a: v }; N[v] = [best.x, best.z]; S.push(tail); own[s.b].push(tail); own[v].push(tail, s); s.b = v;
  }
  // (what lies there twice: the one with marks stays, both ways win over one, and two against each other make both)
  const once = new Map();
  for (const s of S) {
    if (s.a === s.b) continue;
    const k = Math.min(s.a, s.b) + ',' + Math.max(s.a, s.b), o = once.get(k); if (!o) { once.set(k, { ...s, rule: s.e.rule }); continue; }
    const w = s.a === o.a ? s.way : -s.way, r = o.rule || s.e.rule, two = !o.way || !w || w !== o.way;
    if (two && r && !r.two) { const q = !o.way && o.rule || !w && s.e.rule; o.rule = q || { ...r, two: true, lo: 0.08, n: Math.max(1, Math.floor((r.hi - 0.08) / 0.75 + 0.03)), median: 0 }; } else o.rule = r;
    if (two) o.way = 0;
  }
  // (and the pieces into lines again, without the corners that are none)
  const L = [...once.values()], deg = N.map(() => []), out = [], done = new Set(); for (const s of L) { deg[s.a].push(s); deg[s.b].push(s); }
  const same = (s, t, n) => s.rule === t.rule && s.e.width === t.e.width && (s.b === n || s.a === n) && (s.way ? (s.b === n ? s.way : -s.way) === (t.a === n ? t.way : -t.way) : !t.way);
  for (const s of L) {
    if (done.has(s)) continue; done.add(s);
    const run = [s.a, s.b];
    for (const end of [1, 0]) for (let c = s;;) { const n = end ? run.at(-1) : run[0], t = deg[n].length === 2 && deg[n].find((q) => q !== c); if (!t || done.has(t) || !same(c, t, n)) break; done.add(t); run[end ? 'push' : 'unshift'](t.a === n ? t.b : t.a); c = t; }
    const { rule: _r, way: _w, ...e } = s.e;
    out.push({ ...e, points: straight(run.map((i) => N[i])), ...(s.rule ? { rule: s.rule } : null), ...(s.way ? { way: s.way } : null) });
  }
  return out;
}
/** A line without the corners that lie within 0.15 of it. */
function straight(P) {
  if (P.length < 3) return P;
  const [a, b] = [P[0], P.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0;
  for (let i = 1; i < P.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((P[i][0] - a[0]) * (b[1] - a[1]) - (P[i][1] - a[1]) * (b[0] - a[0])) / l; if (d > m) { m = d; k = i; } }
  return m < 0.15 ? [a, b] : [...straight(P.slice(0, k + 1)).slice(0, -1), ...straight(P.slice(k))];
}

/** Two halves of an avenue that lie closer than they are wide: each keeps to its own side of the middle between them. */
export function apart(net) {
  const E = net.edges, N = net.nodes, rules = E.map((e) => {
    let { rule: u, a, dx, dz, len } = e, lo, hi; if (!u || len < 1) return u;
    const s = e.way < 0 ? -1 : 1, A = N[a]; ({ lo, hi } = u);
    for (const f of E) {
      if (f === e || Math.abs(f.dx * dx + f.dz * dz) < 0.94) continue;
      const p = N[f.a], t0 = (p.x - A.x) * dx + (p.z - A.z) * dz, t1 = t0 + f.len * (f.dx * dx + f.dz * dz), over = Math.min(len, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)); if (over < Math.min(3, len * 0.4)) continue;
      const m = Math.max(0, Math.min(t0, t1)) + over / 2, u1 = (A.x + dx * m - p.x) * f.dx + (A.z + dz * m - p.z) * f.dz, o = ((p.z + f.dz * u1 - A.z - dz * m) * dx - (p.x + f.dx * u1 - A.x - dx * m) * dz) * s; // (o: how far to the right of this one the other runs)
      if (Math.abs(o) < 0.9 || Math.abs(o) > 5.6) continue;
      if (u.two) { if (Math.abs(o) > 1.8) hi = Math.min(hi, Math.abs(o) / 2); } else if (o < 0) lo = Math.max(lo, o / 2 + 0.05); else hi = Math.min(hi, o / 2 - 0.05);
    }
    return (lo === u.lo && hi === u.hi) || hi - lo < 0.7 ? u : { ...u, lo, hi, n: Math.max(1, Math.min(u.n, Math.floor((hi - lo) / 0.75 + 0.03))) };
  });
  E.forEach((e, i) => { if (rules[i]) e.rule = rules[i]; });
}

/** Who drives up to a fork or a crossing sees who waits beyond it, straight on (signals.js tells them only where the street
 *  just goes on). Where the streets between two lights are short, those that came after drove into the ones that waited. */
export function lookAhead(net) {
  net.edges.forEach((e, k) => { for (const from of [e.a, e.b]) {
    const to = from === e.a ? e.b : e.a, s = from === e.a ? 1 : -1; if (e.on?.[from] !== undefined || (e.way && (e.way > 0 ? e.a : e.b) !== from)) continue;
    let best = 0.8, on; for (const i of net.nodes[to].edges) { const q = net.edges[i], out = q.a === to ? 1 : -1, c = (q.dx * e.dx + q.dz * e.dz) * out * s; if (i !== k && c > best && !(q.way && q.way !== out)) { best = c; on = i; } }
    if (on !== undefined) (e.on ||= {})[from] = on;
  } });
}

/** Does a car's way lead over (x, z)? Nothing is stood up there: neither tree nor post. */
export function driven(net) {
  const at = new Map();
  for (const e of net.edges) {
    const u = e.rule, A = net.nodes[e.a], lanes = u ? Array.from({ length: u.n }, (_, k) => u.lo + (k + 0.5) * (u.hi - u.lo) / u.n) : e.laneOff > 1 ? [0.46, 1.38, 2.29] : [e.laneOff * 0.84];
    for (const s of e.way ? [Math.sign(e.way)] : [1, -1]) for (const o of lanes) {
      const x = A.x - e.dz * s * o, z = A.z + e.dx * s * o, w = [x, z, e.dx, e.dz, e.len];
      for (let t = 0, n = Math.ceil(e.len / 2); t <= n; t++) { const k = Math.floor((x + e.dx * e.len * t / n) / 4) + ',' + Math.floor((z + e.dz * e.len * t / n) / 4), l = at.get(k) || at.set(k, []).get(k); if (l.at(-1) !== w) l.push(w); }
    }
  }
  return (x, z, r = 0.45) => { for (const a of [-r, r]) for (const b of [-r, r]) for (const w of at.get(Math.floor((x + a) / 4) + ',' + Math.floor((z + b) / 4)) || []) { const t = (x - w[0]) * w[2] + (z - w[1]) * w[3]; if (t > 0 && t < w[4] && Math.abs((x - w[0]) * w[3] - (z - w[1]) * w[2]) < r) return true; } return false; };
}

/** The traffic keeps out of the lane that somebody stands in: at = [{ x, z }] of dcStanding.js. */
export function keepClear(net, at) {
  for (const v of at) for (const e of net.edges) {
    const u = e.rule, a = net.nodes[e.a]; if (!u || e.deck) continue;
    const t = (v.x - a.x) * e.dx + (v.z - a.z) * e.dz, s = e.way < 0 ? -1 : 1, o = ((v.z - a.z) * e.dx - (v.x - a.x) * e.dz) * s; // (o: how far to the right of the middle, as one drives)
    if (t < -2 || t > e.len + 2 || Math.abs(o) > u.w / 2 + 0.3) continue;
    const w = (u.hi - u.lo) / u.n, at0 = u.two ? Math.abs(o) : o, open = Array.from({ length: u.n }, (_, k) => k).filter((k) => Math.abs(u.lo + (k + 0.5) * w - at0) > 0.8);
    if (!open.length || open.length === u.n) continue;
    e.rule = { ...u, lo: u.lo + open[0] * w, hi: u.lo + (open.at(-1) + 1) * w, n: open.at(-1) - open[0] + 1 };
  }
}
