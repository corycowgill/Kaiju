// Streets that leave the ground: bridges over a river, the ramp up to one. (A street that crossed the Potomac was laid on its
// bed like any other: the river lay over it, and buses and taxis drove across the open water.)
//
// new Decks(paths): each path is a line with a height along it. streets.js asks lift(x, z) for everything it lays, so that
// asphalt, kerbs and paint of a bridge are those of the street it carries, and hands what lies on a deck over to it;
// raise() adds the walls, the arches and the piers and stands it all up in lengths of about SPAN, each a structure of its
// own that a kaiju breaks (city.js: its cars turn back at the gap).
import * as THREE from 'three';
import { OneMesh } from './oneMesh.js';

const SPAN = 15, GIRDER = 0.5, RAIL = 0.3, STEP = 1.5;
const _smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const _hash = (cx, cz) => cx * 73856093 ^ cz * 19349663;

/** Points `step` apart along pts, with how far along each lies. */
function _walk(pts, step) {
  const P = [pts[0]], S = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / step));
    for (let j = 1; j <= k; j++) { P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); S.push(S[S.length - 1] + l / k); }
  }
  return [P, S];
}

/**
 * The paths of the streets that cross water. chains: streets.js chainRoads; wet(x, z); shore(x, z): how far a point in the water is
 * from the nearest bank; H: how high the deck lies in midstream; sw: a street's pavement; style(chain): 'arch' | 'beam'.
 * The deck climbs with the distance from the bank, so where two of them fork over the river they lie at one height. Its ramp
 * on land ends before the first street that crosses it.
 */
export function waterCrossings(chains, { wet, shore, H = 1.7, sw = 1.2, min = 3, style = () => 'beam' }) {
  const out = [], BANK = 0.5, LAND = 8;
  const crossed = (x, z, dx, dz, c) => chains.some((o) => {
    if (o === c) return false;
    for (let i = 0; i + 1 < o.pts.length; i++) {
      const [ax, az] = o.pts[i], [bx, bz] = o.pts[i + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1e-9, t = ((x - ax) * ex + (z - az) * ez) / l2;
      if (t > -0.02 && t < 1.02 && Math.abs((z - az) * ex - (x - ax) * ez) / Math.sqrt(l2) < o.hw + 0.3 && Math.abs(dx * ex + dz * ez) / Math.sqrt(l2) < 0.9) return true;
    }
    return false;
  });
  for (const c of chains) {
    if (!_walk(c.pts, 1.5)[0].some((p) => wet(p[0], p[1]))) continue;
    const [P, S] = _walk(c.pts, 0.5), runs = [];
    for (let i = 0; i < P.length; i++) {
      if (!wet(P[i][0], P[i][1])) continue;
      const r = runs[runs.length - 1];
      if (r && S[i] - S[r[1]] < 5) r[1] = i; else runs.push([i, i]);
    }
    for (const [i0, i1] of runs) {
      if (S[i1] - S[i0] < min) continue;
      const ramp = (i, way) => { // how far back from the bank the ramp may reach
        let j = i;
        while (P[j + way] && Math.abs(S[j + way] - S[i]) <= LAND) {
          const l = Math.hypot(P[j + way][0] - P[j][0], P[j + way][1] - P[j][1]) || 1;
          if (crossed(P[j + way][0], P[j + way][1], (P[j + way][0] - P[j][0]) / l, (P[j + way][1] - P[j][1]) / l, c)) break;
          j += way;
        }
        return Math.abs(S[j] - S[i]);
      };
      const a = ramp(i0, -1), b = ramp(i1, 1);
      const from = S[i0] - Math.max(0, a), to = S[i1] + Math.max(0, b), pts = [], h = [], open = [];
      for (let i = 0; i < P.length; i++) {
        if (S[i] < from - 1e-6 || S[i] > to + 1e-6) continue;
        const inW = i >= i0 && i <= i1, d = inW ? shore(P[i][0], P[i][1]) : 0;
        pts.push(P[i]); open.push(inW);
        // (where the street on the bank leaves no room for a ramp the deck starts at the kerb and climbs over the water)
        const room = Math.min(1, (S[i] - S[i0] < S[i1] - S[i] ? a : b) / 4), foot = 0.1 + (BANK - 0.1) * room, t = Math.min(1, d / 13);
        h.push(inW ? foot + (H - foot) * (_smooth(t) * room + Math.sin(t * Math.PI / 2) * (1 - room)) : foot * _smooth(1 - (i < i0 ? (S[i0] - S[i]) / Math.max(0.5, a) : (S[i] - S[i1]) / Math.max(0.5, b))));
      }
      if (pts.length > 2) out.push({ chain: c, pts, h, open, hw: c.hw + (c.free ? 0.15 : Math.min(sw, 0.9)), style: style(c), cap: [a > 0.5, b > 0.5] });
    }
  }
  return out;
}

// Chicago's bascule models: the deck lies D metres up from end to end, on a stone abutment as high, and the streets there are at
// the river's level: the cars drove into that wall and on beneath the deck. So each leaf (half the length L; no triangle spans
// the two) is tipped, its foot at the street and its tip where it was, over the boats. H: how high it then is, all in all.
const BASCULES = { 'bascule_bridge.glb': { D: 6.5, L: 35.5, H: 15.28 }, 'dusable_bridge.glb': { D: 7.5, L: 47, H: 23.157 } }, FOOT = 0.4;
const _bascule = (url) => BASCULES[String(url || '').split('/').pop().replace('_lod1', '')] || null;
/** Tips the leaves of a bridge model just loaded (its LOD1 twin too); any other model is left as it is. */
export function tipLeaves(url, scene) {
  const k = _bascule(url); if (!k || scene.userData.tipped) return;
  scene.userData.tipped = true; scene.updateMatrixWorld(true);
  const v = new THREE.Vector3(), back = new THREE.Matrix4();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3); back.copy(o.matrixWorld).invert();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      v.y -= (k.D - FOOT) * Math.min(1, Math.abs(v.x) / k.L);
      v.applyMatrix4(back).toArray(a, i * 3);
    }
    o.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
}

/**
 * Bridges that lie level with their streets and are models of their own (Chicago's bascules): tells the car graph which edges
 * run over which, so that the traffic turns back at one that is down. (It drove on across the open river.)
 * bridges: [{ x, z, rotY, length, width, building, url }], the building and its model set when it is built.
 */
export function levelBridges(net, bridges) {
  const B = bridges.map((b) => ({ b, ax: Math.sin(b.rotY), az: Math.cos(b.rotY) }));
  const on = ({ b, ax, az }, x, z, pad) => Math.abs((x - b.x) * ax + (z - b.z) * az) < b.length / 2 + pad && Math.abs((x - b.x) * az - (z - b.z) * ax) < b.width / 2 + 1.5;
  // (how high its deck lies at x, z: along the tipped leaves)
  const deckAt = (q, x, z) => {
    const k = _bascule(q.b.url), b = q.b.building; if (!k || !b || b.destroyed) return 0;
    const s = q.s || (q.s = b.h / k.H), u = Math.abs((x - q.b.x) * q.ax + (z - q.b.z) * q.az) / s;
    return u < k.L ? s * (k.D - (k.D - FOOT) * u / k.L) : 0;
  };
  for (const e of net.edges) {
    const A = net.nodes[e.a], over = B.filter((q) => {
      if (e.deck || Math.abs(e.dx * q.ax + e.dz * q.az) < 0.7) return false;
      for (let t = 0; t <= e.len; t += 1) if (on(q, A.x + e.dx * t, A.z + e.dz * t, 0)) return true;
      return false;
    });
    if (!over.length) continue;
    e.deck = {
      lift: (x, z) => { let h = 0; for (const q of over) if (on(q, x, z, 0)) h = Math.max(h, deckAt(q, x, z)); return h; },
      get broken() { return over.some((q) => q.b.building && q.b.building.destroyed); },
      gone: (x, z) => over.some((q) => q.b.building && q.b.building.destroyed && on(q, x, z, 0)),
    };
  }
}

export class Decks {
  /** material: the decks' own, with vertex colours, its map nyc_asphalt; look: the albedos of the city's asphalt (road), pavement
   *  (walk), kerb and of the bridges' stone.
   *  paths: [{ pts, h (height at each point), open (over water at each point: piers, else a wall down to the ground), hw (half its
   *  width, parapets and all), style ('legs': two columns under each cross beam), drawn (a model stands there: only the traffic is
   *  lifted), roads: ids of the streets it carries, only: the ids of the car net's roads that run on it (another runs beneath),
   *  stone: an albedo of its own, balusters (an open parapet) }] */
  constructor(paths, material = null, look = {}) {
    // (its map is the asphalt's, which has no joints in it; every tone on it is an albedo over that map's own)
    const M0 = [0.0796, 0.0776, 0.0737], tone = (v) => new THREE.Color().setRGB(v[0] / M0[0], v[1] / M0[1], v[2] / M0[2]);
    this.material = material; this._tone = tone;
    this.tone = { road: tone(look.road || M0), walk: tone(look.walk || [0.2, 0.17, 0.13]), kerb: tone(look.kerb || [0.18, 0.155, 0.12]), yellow: tone([0.62, 0.38, 0.055]), white: tone([0.5, 0.49, 0.44]), stone: tone(look.stone || [0.27, 0.235, 0.18]), dark: tone([0.045, 0.043, 0.038]) };
    this.paths = paths; this.cells = new Map(); this.spans = [];
    paths.forEach((p, id) => {
      p.id = id; p.s = [0];
      for (let i = 1; i < p.pts.length; i++) p.s.push(p.s[i - 1] + Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]));
      const len = p.s[p.s.length - 1], n = Math.max(1, Math.round(len / SPAN));
      p.span = len / n; p.first = this.spans.length;
      for (let k = 0; k < n; k++) this.spans.push({ path: p, k, pos: [], nor: [], col: [], uv: [], idx: [], building: null });
      for (let i = 0; i + 1 < p.pts.length; i++) {
        const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1], T = p.hw + 0.5;
        for (let cx = Math.floor((Math.min(ax, bx) - T) / 8); cx <= Math.floor((Math.max(ax, bx) + T) / 8); cx++) for (let cz = Math.floor((Math.min(az, bz) - T) / 8); cz <= Math.floor((Math.max(az, bz) + T) / 8); cz++) {
          const k = _hash(cx, cz); let l = this.cells.get(k);
          if (!l) this.cells.set(k, l = []);
          l.push(p, i);
        }
      }
    });
    this._f = { h: 0, s: 0, path: null, off: 0 };
  }

  /** The deck over (x, z), or null: { h, s (along its path), path, off (from its middle) }. not: a path to look past; of: the only ones that count. (One object, used again.) */
  at(x, z, not = null, pad = 0, of = null) {
    const l = this.cells.get(_hash(Math.floor(x / 8), Math.floor(z / 8)));
    if (!l) return null;
    let best = Infinity; const f = this._f; f.path = null;
    for (let j = 0; j < l.length; j += 2) {
      const p = l[j], i = l[j + 1]; if (p === not || (of && !of.includes(p))) continue;
      const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - ax) * dx + (z - az) * dz) / l2;
      if ((t < 0 && (i === 0 ? t * Math.sqrt(l2) < -0.05 : false)) || (t > 1 && i === p.pts.length - 2 && (t - 1) * Math.sqrt(l2) > 0.05)) continue;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d > p.hw + pad || d >= best) continue;
      best = d; f.path = p; f.off = d; f.h = p.h[i] + (p.h[i + 1] - p.h[i]) * t; f.s = p.s[i] + (p.s[i + 1] - p.s[i]) * t;
    }
    return f.path ? f : null;
  }
  lift(x, z) { const f = this.at(x, z); return f ? f.h : 0; }
  /** The deck that carries the street c (a streets.js chain) at (x, z), or null: not one that passes over it. */
  under(c, x, z, pad = 0) {
    const l = this.carries(c);
    if (l) for (const p of l) { const e = this._near(p, x, z); if (e.d <= p.hw + pad && !e.end) return { h: e.h, path: p, s: e.s }; }
    return null;
  }
  /** Tells the car graph which of its edges run over a deck (city.js Car). (Along it: the avenues that only pass beneath the
   *  Queensboro's ramp were marked too, and their taxis popped up on it one inside the other.) Each keeps to the paths it runs along:
   *  where one deck passes over another, the nearest of all put the FDR Drive's cars up on the bridge for a car's length. */
  mark(net) {
    for (const e of net.edges) {
      const A = net.nodes[e.a], own = [];
      for (let t = 0; t <= e.len; t += 2) {
        const f = this.at(A.x + e.dx * t, A.z + e.dz * t); if (!f || !(f.h > 0) || (f.path.only && !f.path.only.includes(e.ride))) continue;
        const p = f.path, s1 = this._near(p, A.x + e.dx * (t + 0.5), A.z + e.dz * (t + 0.5)).s, s0 = this._near(p, A.x + e.dx * (t - 0.5), A.z + e.dz * (t - 0.5)).s;
        if (Math.abs(s1 - s0) > 0.7 && !own.includes(p)) own.push(p);
      }
      if (own.length) e.deck = this._only(own);
    }
  }
  /** These decks as an edge sees them that runs along the paths of `own`: those first, wherever one of them is. */
  _only(own) {
    const D = this, k = own.map((p) => p.id).join(), all = this._own ||= new Map(); if (all.has(k)) return all.get(k);
    const at = (x, z) => D.at(x, z, null, 0, own) || D.at(x, z), v = { lift: (x, z) => at(x, z)?.h || 0, gone: (x, z) => D._gone(at(x, z)), get broken() { return D.broken; } };
    all.set(k, v); return v;
  }
  /** The paths that carry the street c, or null. */
  carries(c) {
    const own = this._of || (this._of = new Map()); let l = own.get(c);
    if (l === undefined) { l = this.paths.filter((p) => p.chain === c || (p.road && c.roads.includes(p.road)) || p.roads?.some((r) => c.roads.some((q) => q.id === r))); own.set(c, l = l.length ? l : null); }
    return l;
  }
  /** The length of deck under (x, z) has come down. */
  gone(x, z) { return this._gone(this.at(x, z)); }
  _gone(f) { if (!f) return false; const b = this._spanOf(f.path, f.s).building || f.path.building; return !!(b && b.destroyed); }
  /** Any of it has. */
  get broken() { return this.spans.some((s) => { const b = s.building || s.path.building; return b && b.destroyed; }); }
  _spanOf(p, s) { return this.spans[p.first + Math.max(0, Math.min(Math.round(p.s[p.s.length - 1] / p.span) - 1, Math.floor(s / p.span)))]; }

  /** A flat-coloured polygon [[x, y, z], ...] (y over the ground, the deck's height added when `up`) on the length it lies on. */
  face(pts, color, f, up = true) {
    // (a pavement no wider than its bridge has room for; its layers further apart than on the flat, where no slope is cut into chords)
    if (up) pts = pts.map(([x, y, z]) => [x, y < 0.12 ? 0.05 + (y - 0.05) * 2.5 : y, z]);
    const p = f.path, q = p.drawn ? pts : pts.map(([x, y, z]) => { const e = this._near(p, x, z), k = Math.min(1, (p.hw - 0.03) / (e.d || 1)); return [e.x + (x - e.x) * k, (up ? y + e.h : y), e.z + (z - e.z) * k]; });
    this._put(this._spanOf(p, f.s), q, color);
  }
  _h(p, x, z) { return this._near(p, x, z).h; }
  _near(p, x, z) { // (its own path's height, past the edge of the deck too)
    let best = Infinity, h = 0, nx = x, nz = z, s = 0, end = false;
    for (let i = 0, n = p.pts.length - 2; i <= n; i++) {
      const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1], dx = bx - ax, dz = bz - az, t0 = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9), t = Math.max(0, Math.min(1, t0));
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) { best = d; h = p.h[i] + (p.h[i + 1] - p.h[i]) * t; nx = ax + dx * t; nz = az + dz * t; s = p.s[i] + (p.s[i + 1] - p.s[i]) * t; end = (i === 0 && t0 < -1e-3) || (i === n && t0 > 1.001); }
    }
    return { h, d: best, x: nx, z: nz, s, end };
  }
  _put(o, q, c) {
    if (o.path.drawn) return;
    const v = o.pos.length / 3, [a, b, d] = q, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const p of q) { o.pos.push(p[0], p[1], p[2]); o.nor.push(nx, ny, nz); o.col.push(c.r, c.g, c.b); o.uv.push(p[0] / 3, p[2] / 3); }
    for (let i = 1; i + 1 < q.length; i++) o.idx.push(v, v + i, v + i + 1);
  }

  /** Parapets, girders or arches, piers; then every length as a building, in the one mesh `one` (the caller builds it). */
  raise({ K, scene, buildings, grid, one, bounds = null, hp = 14, tint = 0xb9b2a4 }) {
    const DK = this.tone.dark;
    for (const p of this.paths) {
      if (p.drawn) continue;
      const S = p.stone ? this._tone(p.stone) : this.tone.stone, S2 = S.clone().multiplyScalar(0.86);
      const [Q, s] = _walk(p.pts, STEP), n = Q.length, H = Q.map(([x, z]) => this._h(p, x, z)), O = Q.map((q, i) => p.open[Math.min(p.open.length - 1, Math.round(i * (p.open.length - 1) / (n - 1)))]);
      const right = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
      const at = (i, o, y) => [Q[i][0] + right[i][0] * o, y, Q[i][1] + right[i][1] * o];
      const put = (i, pts, c) => this._put(this._spanOf(p, (s[i] + s[Math.min(n - 1, i + 1)]) / 2), pts, c);
      const len = s[n - 1], bay = len / Math.max(1, Math.round(len / (p.style === 'arch' ? 11 : SPAN))), PIER = p.style === 'arch' ? 1.5 : 0.9;
      // the underside at a point of the path: a girder's depth down, or the curve of an arch between two piers
      const under = (i) => {
        if (!O[i]) return 0;
        if (p.style !== 'arch') return Math.max(0.05, H[i] - GIRDER);
        const u = Math.min(1, Math.abs((s[i] / bay) % 1 - 0.5) * 2 / (1 - PIER / bay)), top = H[i] - 0.34;
        return Math.max(0.05, 0.25 + (top - 0.25) * Math.sqrt(Math.max(0, 1 - u * u)));
      };
      for (let i = 0; i + 1 < n; i++) {
        const open = O[i] && O[i + 1], y0 = open ? under(i) : 0, y1 = open ? under(i + 1) : 0;
        for (const e of [-1, 1]) {
          const o = e * p.hw, m = at(i, o * 1.0 + e * 0.12, 0), m2 = at(i + 1, o + e * 0.12, 0), other = this.at((m[0] + m2[0]) / 2, (m[2] + m2[2]) / 2, p);
          if (other) continue; // (another deck lies alongside: one bridge, no wall between its lanes)
          const T = 0.16, quad = (a, b, c2, d, c) => put(i, e < 0 ? [a, b, c2, d] : [d, c2, b, a], c);
          const foot = p.balusters ? 0.05 : RAIL;
          quad(at(i, o, y0), at(i, o, H[i] + foot), at(i + 1, o, H[i + 1] + foot), at(i + 1, o, y1), S);
          quad(at(i, o, H[i] + RAIL), at(i, o - e * T, H[i] + RAIL), at(i + 1, o - e * T, H[i + 1] + RAIL), at(i + 1, o, H[i + 1] + RAIL), S);
          quad(at(i, o - e * T, H[i] + foot), at(i, o - e * T, H[i]), at(i + 1, o - e * T, H[i + 1]), at(i + 1, o - e * T, H[i + 1] + foot), S2);
          if (p.balusters) { // (a rail on balusters, a solid post to every step)
            const l = s[i + 1] - s[i], N = Math.max(2, Math.round(l / 0.17)), on = (t, q, y) => { const a = at(i, q, H[i] + y), b = at(i + 1, q, H[i + 1] + y); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
            for (const [q, g] of [[o, S], [o - e * T, S2]]) { const f = (a, b, c2, d) => (q === o ? quad(a, b, c2, d, g) : quad(d, c2, b, a, g)); f(on(0, q, RAIL - 0.05), on(0, q, RAIL), on(1, q, RAIL), on(1, q, RAIL - 0.05)); }
            quad(on(0, o, 0.05), on(0, o - e * T, 0.05), on(1, o - e * T, 0.05), on(1, o, 0.05), S2);
            for (let k = 0; k < N; k++) {
              const w = (k ? 0.035 : 0.09) / l, t = (k + 0.5) / N, a = t - w, b = t + w, u = o - e * (k ? 0.04 : 0.01), v = o - e * (T - (k ? 0.04 : 0.01));
              quad(on(a, u, 0.05), on(a, u, RAIL - 0.05), on(b, u, RAIL - 0.05), on(b, u, 0.05), S); quad(on(b, v, 0.05), on(b, v, RAIL - 0.05), on(a, v, RAIL - 0.05), on(a, v, 0.05), S2);
              quad(on(b, u, 0.05), on(b, u, RAIL - 0.05), on(b, v, RAIL - 0.05), on(b, v, 0.05), S2); quad(on(a, v, 0.05), on(a, v, RAIL - 0.05), on(a, u, RAIL - 0.05), on(a, u, 0.05), S2);
            }
          }
          // (the cornice under the parapet: a line of shade along the whole bridge)
          const C = 0.1, b0 = H[i] - 0.02, b1 = H[i + 1] - 0.02;
          quad(at(i, o + e * C, b0 - 0.12), at(i, o + e * C, b0), at(i + 1, o + e * C, b1), at(i + 1, o + e * C, b1 - 0.12), S);
          quad(at(i, o + e * C, b0), at(i, o, b0), at(i + 1, o, b1), at(i + 1, o + e * C, b1), S);
          quad(at(i, o, b0 - 0.12), at(i, o + e * C, b0 - 0.12), at(i + 1, o + e * C, b1 - 0.12), at(i + 1, o, b1 - 0.12), S2);
        }
        if (open) put(i, [at(i, -p.hw, y0), at(i + 1, -p.hw, y1), at(i + 1, p.hw, y1), at(i, p.hw, y0)], DK);
      }
      // An approach on solid ground (style 'arcade'): blind arches along its walls, taller as it climbs
      if (p.style === 'arcade') for (let t = 2; t < len - 1.5; t += 3) {
        const i = s.findIndex((v) => v >= t); if (i < 0 || O[i] || O[Math.max(0, i - 1)] || O[Math.min(n - 1, i + 1)] || H[i] < 1.4) continue;
        const [rx, rz] = right[i], fx = rz, fz = -rx, top = H[i] - 0.45, r = 1.0;
        for (const e of [-1, 1]) {
          const q = [[-r, 0], [r, 0], [r, top - r * 0.8], [r * 0.7, top - r * 0.25], [0, top], [-r * 0.7, top - r * 0.25], [-r, top - r * 0.8]].map(([u, y]) => [Q[i][0] + fx * u + rx * e * (p.hw + 0.015), y, Q[i][1] + fz * u + rz * e * (p.hw + 0.015)]);
          this._put(this._spanOf(p, s[i]), e < 0 ? q.reverse() : q, DK);
        }
      }
      // Piers, from the river bed up
      for (let k = 0; k <= Math.round(len / bay); k++) {
        const t = k * bay, i = s.findIndex((v) => v >= t - 1e-6); if (i < 0 || !O[i] || (p.style !== 'arch' && (H[i] < 0.9))) continue;
        const w = p.style === 'arch' ? p.hw + 0.35 : p.hw * 0.78, d = PIER / 2, [cx, cz] = Q[i], [rx, rz] = right[i], fx = rz, fz = -rx, y = p.style === 'arch' ? Math.max(0.3, H[i] - 0.45) : H[i] - GIRDER;
        const c = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [cx + rx * u + fx * v, cz + rz * u + fz * v]);
        const o = this._spanOf(p, Math.min(len - 0.01, t + 0.01));
        if (p.style === 'legs') { // (a beam across, on two columns)
          const bar = (u0, u1, v0, y0, y1, top) => { const q = [[u0, -v0], [u1, -v0], [u1, v0], [u0, v0]].map(([u, v]) => [cx + rx * u + fx * v, cz + rz * u + fz * v]); for (let j = 0; j < 4; j++) { const a = q[j], b = q[(j + 1) % 4]; this._put(o, [[b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y0, a[1]]], j % 2 ? S : S2); } if (top) this._put(o, q.map(([x, z]) => [x, y0, z]).reverse(), DK); };
          bar(-p.hw - 0.05, p.hw + 0.05, 0.2, y - 0.3, y, true); for (const e of [-1, 1]) { const u = e * p.hw * (p.legs || 0.7); if (p.free && !p.free(cx + rx * u, cz + rz * u)) continue; bar(u - 0.15, u + 0.15, 0.15, 0, y - 0.3); bar(u - 0.24, u + 0.24, 0.24, 0, 0.14, false); }
          continue;
        }
        for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; this._put(o, [[b[0], 0, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], [a[0], 0, a[1]]], q % 2 ? S : S2); }
        this._put(o, c.map(([x, z]) => [x, y, z]), S);
      }
    }
    for (const o of this.spans) {
      if (!o.idx.length) continue;
      const p = o.path, s0 = o.k * p.span, s1 = s0 + p.span, P = p.pts.filter((q, i) => p.s[i] >= s0 - 0.6 && p.s[i] <= s1 + 0.6), a = P[0], b = P[P.length - 1];
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), c = Math.cos(ry), sn = Math.sin(ry), h = Math.max(0.6, this._h(p, x, z) + RAIL);
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]), d = p.hw * 2; let B = null;
      if (!bounds || (x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ)) { // (past the map's edge it only stands there)
        B = new K.Building(x, z, w * Math.abs(c) + d * Math.abs(sn), w * Math.abs(sn) + d * Math.abs(c), h, { skipWindows: true });
        B._skipBodyIM = true; B.maxHp = B.hp = hp; B.debrisTint = tint;
        // (an approach on solid ground is a wall like any other: the army goes round it, and it lies in ruins when it is trodden on)
        if (p.style === 'arcade' && !p.open.some((v, i) => v && p.s[i] >= s0 && p.s[i] <= s1)) B.pendingGLB = 'bridge_approach (procedural)';
        else { B.isBridge = true; B.onWater = true; }
        if (Math.abs(Math.sin(2 * ry)) > 0.05) B.obb = { hw: w / 2, hd: d / 2, c, s: sn };
        B.group.matrixAutoUpdate = false; B.group.updateMatrix();
        scene.add(B.group); buildings.push(B); grid.add(B);
      }
      for (let i = 0; i < o.pos.length; i += 3) { o.pos[i] -= x; o.pos[i + 2] -= z; }
      one.add(B, OneMesh.geometry(o.pos, o.nor, o.col, o.uv, o.idx), x, z);
      o.building = B;
      o.pos = o.nor = o.col = o.uv = o.idx = null;
    }
  }
}
