// Freeways on their piers. The map has every carriageway and ramp of a freeway as a line on the ground, and that is how they
// were drawn: I-80 and I-5 were bare sheets of asphalt as wide as a city block, with nothing on them. Here they stand the way
// they do: decks with parapets and lanes on rows of concrete piers, the city's streets passing under them, ramps coming down to
// the streets they end in, traffic on top. A length of deck a kaiju wades into, or that is shot at, comes down on what is
// under it, its cars with it.
//
// All of a city's decks are four meshes (concrete, asphalt, white and yellow paint) and its traffic one or two for each kind
// of car, however much freeway there is; a length that falls moves its own vertices in them.
import * as THREE from 'three';
import { restY, stirs } from '../groundStand.js';
import { LEVEL_KIT as LK } from './chicago.js';

const STEP = 1.5, PIECE = 12, RAIL = 0.24, GIRDER = 0.42, LANE = 1.5;
const _key = (p) => Math.round(p[0] * 2) + ':' + Math.round(p[1] * 2);
const _ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const _len = (q) => { let s = 0; for (let i = 1; i < q.length; i++) s += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return s; };

/** The ways joined end to end wherever just two of them meet and no street does: [{ pts, hw, up: [layer at each point] }]. */
function _chains(ways, atStreet) {
  const ends = new Map(), used = new Set(), out = [];
  for (const w of ways) for (const e of [0, 1]) { const k = _key(w.points[e ? w.points.length - 1 : 0]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([w, e]); }
  for (const w of ways) {
    if (used.has(w)) continue;
    used.add(w);
    let pts = w.points.slice(), up = pts.map(() => w.layer || 1);
    for (const on of [1, 0]) for (;;) {
      const p = on ? pts[pts.length - 1] : pts[0], l = ends.get(_key(p));
      if (!l || l.length !== 2 || atStreet(p[0], p[1])) break;
      const next = l.find(([q]) => !used.has(q)); if (!next || Math.abs(next[0].width - w.width) > 0.3) break;
      used.add(next[0]);
      const q = next[1] === (on ? 0 : 1) ? next[0].points : next[0].points.slice().reverse(), u = q.map(() => next[0].layer || 1);
      if (on) { pts = [...pts, ...q.slice(1)]; up = [...up, ...u.slice(1)]; } else { pts = [...q.slice(0, -1), ...pts]; up = [...u.slice(0, -1), ...up]; }
    }
    out.push({ pts, up, hw: w.width / 2 });
  }
  return out;
}

/**
 * o: K, scene, world, buildings, grid, animators (the level's); ways: [{ points, width, layer }], streets: the roads under them;
 * H: how high a deck lies; pins: [{ x, z, h }] an end of a way there lies at h (a bridge's deck); lines: [{ pts, h: [...], hw }] decks
 * with heights of their own (run: with the freeway's traffic on them); bed(x, z): how low the ground lies there, 0 at the level of the streets
 * (a freeway in its cut: seattleFreeway.js); mats: { concrete, asphalt, white, yellow }; isWater; splash; bounds; lite.
 * dress({ D, i, at, box, quad, G, side, hang }): what else stands on a deck at its point i (lamps, gantries), built into the deck so that it falls with it; pictures go into G.sign (mats.sign).
 * A way that leaves the map goes on straight for `tail` past its edge (wetFar: the water out there).
 * Returns { decks, stats, crosses(x, z, w, d, rot, h): does a box h high there stand in a deck }.
 */
export function raiseFreeways({ K, scene, world, buildings, grid, animators, ways, streets, H = 3, pins = [], lines = [], mats, isWater, splash = null, bounds: B, lite = false, skip = null, wetFar = isWater, tail = 240, bed = null, taper = false, dress = null, most = 110 }) {
  const corners = new Map(); // (where a freeway comes down into a street: they share a point there)
  for (const r of streets) for (const p of r.points) corners.set(_key(p), p);
  const atStreet = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const p = corners.get((Math.round(x * 2) + i) + ':' + (Math.round(z * 2) + j)); if (p && Math.hypot(p[0] - x, p[1] - z) < 0.6) return true; } return false; };
  const edge = (p) => p[0] < B.minX + 6 || p[0] > B.maxX - 6 || p[1] < B.minZ + 6 || p[1] > B.maxZ - 6;
  let chains = _chains(ways, atStreet);
  if (skip) chains = chains.flatMap((c) => { // (cut where something else carries it: a bridge)
    const out = []; let run = null;
    const [P, U] = [[c.pts[0]], [c.up[0]]];
    for (let i = 1; i < c.pts.length; i++) { const a = c.pts[i - 1], b = c.pts[i], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let j = 1; j <= k; j++) { P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); U.push(c.up[i]); } }
    P.forEach((p, i) => { if (skip(p[0], p[1])) run = null; else { if (!run) out.push(run = { pts: [], up: [], hw: c.hw }); run.pts.push(p); run.up.push(U[i]); } });
    return out.filter((q) => q.pts.length > 1);
  });
  chains = chains.filter((c) => _len(c.pts) > 2).sort((a, b) => _len(b.pts) - _len(a.pts));

  // ---- heights: the longest first; a ramp starts at the height of what it leaves ----
  const decks = [], cells = new Map(), C = 10, hash = (i, j) => i * 73856093 ^ j * 19349663;
  const near = { d: 0, h: 0, deck: null, i: 0 };
  /** The deck whose line is nearest (x, z), of those over it (and test(h)); in `near`, used again. */
  const over = (x, z, not = null, test = null, pad = 0) => {
    near.deck = null; let best = Infinity;
    const l = cells.get(hash(Math.floor(x / C), Math.floor(z / C))); if (!l) return null;
    for (let q = 0; q < l.length; q += 2) {
      const D = l[q], i = l[q + 1]; if (D === not) continue;
      const a = D.P[i], b = D.P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9);
      if (t < -0.02 || t > 1.02) continue;
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), h = D.h[i] + (D.h[i + 1] - D.h[i]) * t;
      if (d > D.hw + pad || d >= best || (test && !test(h))) continue;
      best = d; near.d = d; near.h = h; near.deck = D; near.i = i;
    }
    return near.deck ? near : null;
  };
  const add = (P, h, hw, own = false) => {
    const D = { P, h, hw, own, g: P.map((p) => (bed ? Math.min(0, bed(p[0], p[1])) : 0)), s: [0], R: null, id: decks.length };
    for (let i = 1; i < P.length; i++) D.s.push(D.s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    D.R = P.map((p, i) => { // (to the right, mitred)
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = -(b[1] - a[1]) / l, rz = (b[0] - a[0]) / l;
      let k = 1; if (i && i < P.length - 1) { const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, c = Math.abs(rx * -(p[1] - a[1]) / l1 + rz * (p[0] - a[0]) / l1); k = 1 / Math.max(0.7, c); }
      return [rx * k, rz * k];
    });
    decks.push(D);
    for (let i = 0; i + 1 < P.length; i++) {
      const T = hw + 1, a = P[i], b = P[i + 1];
      for (let cx = Math.floor((Math.min(a[0], b[0]) - T) / C); cx <= Math.floor((Math.max(a[0], b[0]) + T) / C); cx++) for (let cz = Math.floor((Math.min(a[1], b[1]) - T) / C); cz <= Math.floor((Math.max(a[1], b[1]) + T) / C); cz++) {
        const k = hash(cx, cz); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(D, i);
      }
    }
    return D;
  };
  const sample = (pts, val) => {
    const P = [pts[0]], V = [val ? val[0] : 0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
      for (let j = 1, k = Math.max(1, Math.round(l / STEP)); j <= k; j++) { P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); V.push(val ? val[i - 1] + (val[i] - val[i - 1]) * j / k : 0); }
    }
    return [P, V];
  };
  for (const l of lines) { const [P, h] = sample(l.pts, l.h); add(P, h, l.hw, !l.run && l.own !== false); } // (run, or own: false: with traffic like the rest)
  for (const c of chains) {
    // (its height by the map's layers, rounded off; each end brought to where it has to be)
    const [P, up] = sample(c.pts, c.up.map((v) => H + (Math.max(1, Math.min(2, v)) - 1) * 1.9));
    let n = P.length; const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = s[n - 1], endAt = (e) => {
      const p = P[e ? n - 1 : 0], q = P[e ? n - 2 : 1], pin = pins.find((v) => !v.used && Math.hypot(v.x - p[0], v.z - p[1]) < 9);
      if (pin) { pin.used = true; return pin.h; }
      if (atStreet(p[0], p[1])) return 0;
      const o = over(p[0], p[1], null, null, 0.4); if (o) return o.h;
      if (edge(p)) return null;
      return total > 30 && !isWater(p[0], p[1]) && over(p[0] + (p[0] - q[0]) * 4, p[1] + (p[1] - q[1]) * 4, null, null, 1) ? null : 0;
    };
    const ha = endAt(0), hb = endAt(1); let h = up.slice();
    // (a slip road from a street to a street, or a stub too short to climb in, stays on the ground or is left out)
    if (total < 15 && !(edge(P[0]) || edge(P[n - 1]))) { if (ha || hb || ha == null || hb == null) continue; h.fill(0); }
    if (ha === 0 && hb === 0) { const most = total * 0.045; for (let i = 0; i < n; i++) h[i] = most < 1.3 ? 0 : Math.min(h[i], most); }
    for (let k = 0; k < 10; k++) for (let i = 1; i < n - 1; i++) h[i] = (h[i - 1] + h[i] * 2 + h[i + 1]) / 4;
    const da = ha == null ? 0 : h[0] - ha, db = hb == null ? 0 : h[n - 1] - hb;
    let La = Math.max(7, Math.abs(da) / 0.1), Lb = Math.max(7, Math.abs(db) / 0.1);
    if (!da) La = 0.01; if (!db) Lb = 0.01;
    if (La + Lb > total) { const k = total / (La + Lb); La *= k; Lb *= k; }
    for (let i = 0; i < n; i++) h[i] = Math.max(0, h[i] - da * (1 - _ease(s[i] / La)) - db * (1 - _ease((total - s[i]) / Lb)));
    for (const e of [0, 1]) {
      const p = P[e ? n - 1 : 0]; if (!edge(p) || (e ? hb : ha) != null || !tail) continue;
      const q = P[e ? Math.max(0, n - 6) : Math.min(n - 1, 5)], l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, dx = (p[0] - q[0]) / l, dz = (p[1] - q[1]) / l, y = h[e ? n - 1 : 0], more = [];
      for (let t = 6; t <= tail; t += 6) { const x = p[0] + dx * t, z = p[1] + dz * t; if (wetFar(x, z)) break; more.push([x, z]); }
      if (e) { P.push(...more); h.push(...more.map(() => y)); } else { P.unshift(...more.reverse()); h.unshift(...more.map(() => y)); }
      n = P.length;
    }
    add(P, h, c.hw);
  }

  // ---- the decks ----
  const G = ['concrete', 'asphalt', 'white', 'yellow', 'sign'].reduce((o, k) => (o[k] = { pos: [], nor: [], uv: [], idx: [] }, o), {}), pieces = [];
  const quad = (g, a, b, c, d, up = false) => { // (counter-clockwise from the side it is seen from)
    const v = g.pos.length / 3; let nx = 0, ny = 1, nz = 0;
    if (!up) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    for (const p of [a, b, c, d]) { g.pos.push(p[0], p[1], p[2]); g.nor.push(nx, ny, nz); g.uv.push(p[0] / 3 + p[1] / 3, p[2] / 3 + p[1] / 5); }
    g.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };
  const box = (g, x, y0, z, w, h, d, c, s, y1top = null) => { // (w across (c, s), d along; no lid under a deck)
    const at = (u, y, v) => [x + c * u - s * v, y, z + s * u + c * v], hw = w / 2, hd = d / 2, y1 = y1top ?? y0 + h;
    const q = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; quad(g, at(b[0], y0, b[1]), at(a[0], y0, a[1]), at(a[0], y1, a[1]), at(b[0], y1, b[1])); }
    quad(g, at(-hw, y0, -hd), at(hw, y0, -hd), at(hw, y0, hd), at(-hw, y0, hd));
  };
  const onStreet = LK.roadIndex(streets, 0.35, 0), ROAD = 0.05;
  const mark = () => Object.fromEntries(Object.entries(G).map(([k, g]) => [k, g.pos.length / 3]));
  for (const D of decks) {
    const { P, h, g, hw, s, R } = D, n = P.length, total = s[n - 1], N = Math.max(1, Math.round(total / PIECE));
    const at = (i, o, y) => [P[i][0] + R[i][0] * o, y, P[i][1] + R[i][1] * o];
    // which sides have a parapet: not where another deck lies alongside at this height
    const side = [-1, 1].map((e) => P.map((p, i) => { const q = at(i, e * (hw + 0.05), 0), y = h[i]; return !over(q[0], q[2], D, (v) => Math.abs(v - y) < 0.7, -0.1); }));
    const lanes = Math.max(2, Math.round((hw * 2 - 0.5) / LANE)), T = 0.12;
    // (taper: a parapet grows with the ramp it stands on, and from where it begins: no step in it, no blade of wall at its end)
    const tall = taper && side.map((v) => { const n = v.length, a = new Float32Array(n); for (let i = 0; i < n; i++) if (v[i]) a[i] = Math.min(RAIL, Math.max(0, (h[i] - g[i]) * 0.8)); for (let i = 1; i < n; i++) a[i] = Math.min(a[i], a[i - 1] + (s[i] - s[i - 1]) * 0.05 + (i === 1 ? RAIL : 0)); for (let i = n - 2; i >= 0; i--) a[i] = Math.min(a[i], a[i + 1] + (s[i + 1] - s[i]) * 0.05 + (i === n - 2 ? RAIL : 0)); return a; });
    const pierAt = new Map();
    for (let t = Math.min(4, total / 2), wide = 6.4; t < total - 1; t += wide) { // a pier every 32 m (45 under a high deck), moved along it if a street is in the way
      for (const o of [0, 1.5, -1.5, 2.6, -2.6]) {
        const i = s.findIndex((v) => v >= t + o); if (i < 1 || h[i] - g[i] < 1.1) continue;
        wide = h[i] > 6 ? 9 : 6.4;
        const [x, z] = P[i];
        if (onStreet(x, z, 0) || over(x, z, D, (v) => v < h[i] - 0.8 && (v > 0.2 || g[i] < -0.2))) continue;
        pierAt.set(i, true); break;
      }
    }
    const written = [];
    for (let k = 0; k < N; k++) {
      const i0 = Math.round(k * (n - 1) / N), i1 = Math.round((k + 1) * (n - 1) / N); if (i1 <= i0) continue;
      const from = mark();
      for (let i = i0; i < i1; i++) {
        const j = i + 1, y0 = h[i] + ROAD, y1 = h[j] + ROAD, flat = Math.max(h[i] - g[i], h[j] - g[j]) < 0.12;
        quad(G.asphalt, at(i, -hw, y0), at(i, hw, y0), at(j, hw, y1), at(j, -hw, y1), true);
        const hung = Math.min(h[i] - g[i], h[j] - g[j]) >= 0.95, lo = (k) => (hung ? h[k] - GIRDER : g[k] - (g[k] < 0 ? 0.2 : 0)); // (near the ground it is a ramp between walls)
        const b0 = lo(i), b1 = lo(j);
        if (!flat) for (const e of [-1, 1]) {
          const f = (a, b, c, d) => (e > 0 ? quad(G.concrete, a, b, c, d) : quad(G.concrete, d, c, b, a)), O = hw + T;
          const q = tall && tall[e < 0 ? 0 : 1], rail = q ? q[i] + q[j] > 0.01 : side[e < 0 ? 0 : 1][i] && side[e < 0 ? 0 : 1][j], t0 = y0 + (q ? q[i] || -0.02 : rail ? RAIL : -0.12), t1 = y1 + (q ? q[j] || -0.02 : rail ? RAIL : -0.12);
          f(at(i, e * O, b0), at(j, e * O, b1), at(j, e * O, t1), at(i, e * O, t0));
          if (!rail) continue;
          f(at(i, e * O, t0), at(j, e * O, t1), at(j, e * (hw - 0.04), t1), at(i, e * (hw - 0.04), t0));
          f(at(i, e * (hw - 0.04), t0), at(j, e * (hw - 0.04), t1), at(j, e * (hw - 0.04), y1), at(i, e * (hw - 0.04), y0));
          // (a line of shade under the edge: the deck oversails its girders)
          if (hung) f(at(i, e * (O + 0.08), y0 - 0.14), at(j, e * (O + 0.08), y1 - 0.14), at(j, e * (O + 0.08), y1 + 0.02), at(i, e * (O + 0.08), y0 + 0.02));
        }
        if (hung) quad(G.concrete, at(i, hw, b0), at(i, -hw, b0), at(j, -hw, b1), at(j, hw, b1));
        // paint: the edge lines and the lanes, where this deck's surface is the one that shows
        const mid = (o) => { const p = at(i, o, 0), q = at(j, o, 0), x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2, y = (y0 + y1) / 2; const u = over(x, z, D, (v) => Math.abs(v + ROAD - y) < 0.7); return !u || (u.deck.id > D.id && u.d > Math.abs(o)) || u.d > u.deck.hw - 0.1; };
        const paint = (g, o, w) => quad(g, at(i, o - w, y0 + 0.018), at(i, o + w, y0 + 0.018), at(j, o + w, y1 + 0.018), at(j, o - w, y1 + 0.018), true);
        for (const e of [-1, 1]) if (side[e < 0 ? 0 : 1][i] && side[e < 0 ? 0 : 1][j] && mid(e * (hw - 0.3))) paint(e < 0 ? G.yellow : G.white, e * (hw - 0.3), 0.045);
        if (Math.floor(s[i] / STEP) % 3 === 0) for (let q = 1; q < lanes; q++) { const o = -hw + 0.25 + (hw * 2 - 0.5) * q / lanes; if (mid(o)) paint(G.white, o, 0.045); }
      }
      if (dress) for (let i = i0; i < i1; i++) dress({ D, i, at, box, quad, G, side });
      // the piers under it: a column (two, under a high deck) and a crosshead
      const stand = mark();
      for (let i = i0; i < i1; i++) if (pierAt.has(i)) {
        const r = Math.hypot(R[i][0], R[i][1]) || 1, c = R[i][0] / r, sn = R[i][1] / r, [x, z] = P[i], top = h[i] - GIRDER, tall = h[i] > 6, foot = g[i] - (g[i] < 0 ? 0.2 : 0), w = tall ? 0.85 : 0.72;
        for (const o of tall ? [-hw * 0.55, hw * 0.55] : [0]) box(G.concrete, x + c * o, foot, z + sn * o, w, 0, w * 0.8, c, sn, top - 0.3);
        box(G.concrete, x, top - 0.36, z, hw * 1.7, 0.36, 0.72, c, sn);
      }
      const a = P[i0], b = P[i1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, high = Math.max(h[i0], h[i1], h[(i0 + i1) >> 1]);
      const piece = { D, i0, i1, x, z, y: (h[i0] + h[i1]) / 2, from, stand, to: mark(), b: null, t: -1, lean: 0, dip: 0, dx: (b[0] - a[0]), dz: (b[1] - a[1]) };
      { const l = Math.hypot(piece.dx, piece.dz) || 1; piece.dx /= l; piece.dz /= l; }
      written.push(piece); pieces.push(piece);
      if (high < 0.5 || x < B.minX || x > B.maxX || z < B.minZ || z > B.maxZ) continue;
      // (what hits it: city.js takes it for a low bridge)
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), c = Math.cos(ry), sn = Math.sin(ry), d = hw * 2;
      const Q = new K.Building(x, z, L * Math.abs(c) + d * Math.abs(sn), L * Math.abs(sn) + d * Math.abs(c), high + RAIL, { skipWindows: true });
      Q._skipBodyIM = true; Q.isBridge = true; Q.freeway = true; Q.maxHp = Q.hp = 3; Q.debrisTint = 0xa9a59c; Q.onWater = !!isWater(x, z);
      if (Math.abs(Math.sin(2 * ry)) > 0.05) Q.obb = { hw: L / 2, hd: d / 2, c, s: sn };
      Q.customMesh = new THREE.Object3D(); // (no mesh of its own)
      Q.group.matrixAutoUpdate = false; Q.group.updateMatrix();
      scene.add(Q.group); buildings.push(Q); grid.add(Q);
      piece.b = Q;
    }
    D.pieces = written; D.per = total / N; D.total = total;
  }
  const meshes = {};
  for (const [k, g] of Object.entries(G)) {
    if (!g.idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    geo.setIndex(g.idx); geo.computeBoundingSphere(); g.pos = g.nor = g.uv = g.idx = []; // (copied: what runs on in play holds on to G)
    const m = new THREE.Mesh(geo, mats[k]);
    m.receiveShadow = true; m.castShadow = k === 'concrete' || k === 'asphalt';
    m.matrixAutoUpdate = false; m.updateMatrix(); m.name = 'freeway_' + k;
    scene.add(m); meshes[k] = m;
  }
  const all = (p) => p.b && p.b.destroyed;

  // ---- its traffic ----
  const cars = [], fleet = [], long = decks.filter((D) => !D.own && D.total > 45), run = long.reduce((s, D) => s + D.total, 0), MOST = lite ? 0 : Math.min(most, Math.round(run / 16));
  const M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  if (MOST && K.makeParkedCar) K.onTemplatesReady(() => {
    const kinds = [];
    for (let k = 0; k < 14 && kinds.length < 4; k++) {
      const c = K.makeParkedCar(0, 0, 0); if (!c) break;
      const parts = []; c.updateMatrixWorld(true); c.traverse((o) => { if (o.isMesh) parts.push({ geometry: o.geometry, material: o.material, m: o.matrixWorld.clone() }); });
      if (!parts.length || parts.length > 2 || kinds.some((q) => q[0].geometry === parts[0].geometry && q[0].material === parts[0].material)) continue;
      kinds.push(parts);
    }
    if (!kinds.length) return;
    let seed = 41; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < MOST; i++) {
      let t = rnd() * run, D = long[0]; for (const q of long) { if (t < q.total) { D = q; break; } t -= q.total; }
      const lanes = Math.max(2, Math.round((D.hw * 2 - 0.5) / LANE)), lane = Math.floor(rnd() * lanes);
      cars.push({ D, s: rnd() * D.total, o: -D.hw + 0.25 + (D.hw * 2 - 0.5) * (lane + 0.5) / lanes, v: 5.4 - lane * 0.9 + rnd() * 1.1, i: 0, kind: i % kinds.length, slot: 0, stop: false });
    }
    kinds.forEach((parts, k) => {
      const mine = cars.filter((c) => c.kind === k); mine.forEach((c, i) => { c.slot = i; });
      fleet.push(parts.map((p) => { const im = new THREE.InstancedMesh(p.geometry, p.material, mine.length); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.userData.local = p.m; scene.add(im); return im; }));
    });
    drive(0);
  });
  // (where a freeway lies in the ground a kaiju treads on its cars: they are flat, and what follows them stops)
  if (bed) world.fellHooks?.push((x, z, r) => { for (const c of cars) if (!c.flat && c.y < 0.5 && Math.hypot(c.x - x, c.z - z) < r + 0.5) { c.flat = c.stop = true; world.onCarDestroyed?.(); } });
  const _at = { x: 0, y: 0, z: 0, ry: 0, rx: 0, piece: null };
  const place = (c) => {
    const { P, h, s, R } = c.D; let i = c.i; if (i > s.length - 2 || s[i] > c.s) i = 0; while (i < s.length - 2 && s[i + 1] < c.s) i++; c.i = i;
    const t = (c.s - s[i]) / (s[i + 1] - s[i] || 1), l = s[i + 1] - s[i] || 1;
    _at.x = P[i][0] + (P[i + 1][0] - P[i][0]) * t + (R[i][0] + (R[i + 1][0] - R[i][0]) * t) * c.o; _at.z = P[i][1] + (P[i + 1][1] - P[i][1]) * t + (R[i][1] + (R[i + 1][1] - R[i][1]) * t) * c.o;
    _at.y = h[i] + (h[i + 1] - h[i]) * t + ROAD; _at.ry = Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); _at.rx = -Math.atan2(h[i + 1] - h[i], l);
    _at.piece = c.D.pieces[Math.min(c.D.pieces.length - 1, Math.floor(c.s / c.D.per))] || null;
  };
  /** Where what belongs to p has got to (k 0..1 of its fall), as a matrix to put before it. */
  const fallen = (p, k, out) => {
    // down onto the ground (or into the water), one end first, rolled a little to one side
    const drop = p.y + (isWater(p.x, p.z) ? 0.9 : -0.12);
    E.set(0, 0, 0); Q4.setFromAxisAngle(V.set(p.dx, 0, p.dz), p.lean * k); out.makeTranslation(p.x, p.y - drop * k, p.z).multiply(M5.makeRotationFromQuaternion(Q4));
    Q4.setFromAxisAngle(V.set(-p.dz, 0, p.dx), p.dip * k); out.multiply(M5.makeRotationFromQuaternion(Q4));
    return out.multiply(M5.makeTranslation(-p.x, -p.y, -p.z));
  };
  const F4 = new THREE.Matrix4();
  function drive(dt) {
    for (const c of cars) {
      if (!c.stop) {
        const ahead = c.D.pieces[Math.min(c.D.pieces.length - 1, Math.floor((c.s + 3.2) / c.D.per))], here = c.D.pieces[Math.min(c.D.pieces.length - 1, Math.floor(c.s / c.D.per))];
        if (here && all(here)) c.stop = true;
        else if (!(ahead && all(ahead)) && !(bed && cars.some((q) => q.flat && q.D === c.D && q.s > c.s && q.s - c.s < 2.6 && Math.abs(q.o - c.o) < 1))) { c.s += c.v * dt; if (c.s > c.D.total - 0.2) { c.s = 0.2; c.i = 0; } }
      } else if (c.done && !(c.flat && stirs().length)) continue;
      place(c); c.x = _at.x; c.y = _at.y; c.z = _at.z; if (c.flat) { c.done = true; ONE.y = 0.24; _at.y += restY(c.x, c.z); }
      M4.compose(V.set(_at.x, _at.y, _at.z), Q4.setFromEuler(E.set(_at.rx, _at.ry, 0, 'YXZ')), ONE); ONE.y = 1;
      if (c.stop && !c.flat && _at.piece) { fallen(_at.piece, Math.max(0, _at.piece.t), F4); M4.premultiply(F4); if (_at.piece.t >= 1) c.done = true; }
      for (const im of fleet[c.kind]) im.setMatrixAt(c.slot, M5.multiplyMatrices(M4, im.userData.local));
    }
    for (const l of fleet) for (const im of l) im.instanceMatrix.needsUpdate = true;
  }

  // ---- a length comes down ----
  const falling = [];
  const pose = (p, k) => {
    fallen(p, k, F4); const e = F4.elements;
    for (const name in meshes) {
      const a = meshes[name].geometry.attributes.position, A = a.array, S = p.rest[name], v0 = p.from[name], legs = name === 'concrete' ? p.stand[name] : p.to[name], v1 = p.to[name];
      if (v1 === v0) continue;
      for (let v = v0, q = 0; v < v1; v++, q += 3) {
        const x = S[q], y = S[q + 1], z = S[q + 2], j = v * 3;
        if (v < legs) { A[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; A[j + 1] = Math.max(0.03, e[1] * x + e[5] * y + e[9] * z + e[13]); A[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } else A[j + 1] = y * (1 - 0.62 * k); // (its piers are broken off short)
      }
      a.addUpdateRange(v0 * 3, (v1 - v0) * 3); a.needsUpdate = true;
    }
  };
  for (const n in meshes) meshes[n].geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  let at = 0;
  animators.push({
    update(dt) {
      // (a look at a share of the lengths each frame: all of them in a tenth of a second)
      const share = Math.max(8, Math.ceil(pieces.length / 6));
      for (let k = 0; k < share && pieces.length; k++) {
        const p = pieces[at = (at + 1) % pieces.length];
        if (p.t >= 0 || !p.b || !p.b.destroyed) continue;
        p.t = 0; p.rest = {}; for (const n in meshes) p.rest[n] = meshes[n].geometry.attributes.position.array.slice(p.from[n] * 3, p.to[n] * 3);
        const r = Math.sin(p.x * 12.9 + p.z * 78.2) * 43758.5, u = r - Math.floor(r);
        p.lean = (u - 0.5) * 0.5; p.dip = (u > 0.5 ? 1 : -1) * Math.min(0.16, p.y / 14) * (0.5 + u * 0.5);
        falling.push(p);
        if (splash && isWater(p.x, p.z)) splash.burst(p.x, p.z, lite ? 10 : 26, 1.5);
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const p = falling[i]; p.t = Math.min(1, p.t + dt / 0.85);
        pose(p, p.t * p.t);
        if (p.t >= 1) { p.rest = null; falling.splice(i, 1); }
      }
      if (cars.length && fleet.length) drive(Math.min(dt, 0.1));
    },
  });
  const crosses = (x, z, w, d, rot, h) => {
    const c = Math.cos(rot), sn = Math.sin(rot), nu = Math.max(1, Math.ceil(w / 3)), nv = Math.max(1, Math.ceil(d / 3));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d; if (over(x + u * c + v * sn, z - u * sn + v * c, null, (y) => y < h + 0.7, 0.6)) return true; }
    return false;
  };
  return { decks, crosses, stats: { ways: decks.length, length: Math.round(decks.reduce((s, D) => s + D.total, 0)), pieces: pieces.length, cars: MOST } };
}
