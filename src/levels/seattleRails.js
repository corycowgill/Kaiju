// Seattle's rails and what runs on them (assets/levels/seattle_rails.json, tools/build_seattle_rails.py; OpenStreetMap contributors, ODbL
// 1.0): the two streetcar lines among the traffic, the railway through King Street Station and along the bay, the light rail past the
// stadiums; the cuts they lie in, the platforms, the gates at the crossings. The cars themselves: seattleTrains.js; the wires:
// seattleWires.js. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { trackAhead, layCar, moving } from '../groundStand.js';
import { skin } from './seattleKit.js';
import { Beds, Skin, METAL, GLOW, SHINY, groundOf, along, hash } from './seattleParkKit.js';
import { inRing } from './sunken.js';
import { lightAt } from './signals.js';
import { EASTWARD, besideDeck } from './seattleSpans.js';
import { TRAM, tramEnd, tramMid, LINK, linkCar, SOUND, sounderCar, LOCO, sounderLoco, TALGO, talgoCar, talgoLoco, FREIGHT, freightLoco, wellCar } from './seattleTrains.js';

const RAIL = 0.07, BED = 0.036;
let _inlaid = null; // (the kit's sheet once more, to lie on a street without flicker)
/** How deep a cut is at v along its axis. */
const ramp = (Y, v) => { if (v <= Y[0][0]) return Y[0][1]; for (let i = 0; i + 1 < Y.length; i++) if (v <= Y[i + 1][0]) return Y[i][1] + (Y[i + 1][1] - Y[i][1]) * (v - Y[i][0]) / (Y[i + 1][0] - Y[i][0]); return Y[Y.length - 1][1]; };
const boxOf = (r) => [Math.min(...r.map((q) => q[0])), Math.max(...r.map((q) => q[0])), Math.min(...r.map((q) => q[1])), Math.max(...r.map((q) => q[1]))];
const inBox = (b, x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];

/** The kit's sheet once more, to lie on a street without flicker. */
export const inlaid = (decal) => _inlaid ||= decal(skin().clone(), 3);

/** The cuts, before the ground is opened (cuts: the freeway's). */
export function digRails(R, cuts) {
  for (const p of R.pits) cuts.add(p.ring);
  const box = R.pits.map((p) => boxOf(p.ring)), beds = R.bed.map(([r]) => boxOf(r));
  const pit = (x, z) => { for (let i = 0; i < R.pits.length; i++) if (inBox(box[i], x, z) && inRing(x, z, R.pits[i].ring)) return R.pits[i]; return null; };
  return {
    pit, y: (x, z) => { const p = pit(x, z); return p ? ramp(p.y, p.axis ? z : x) : 0; },
    deep: (id, x, z) => { const p = R.pits.find((q) => q.id === id); return ramp(p.y, p.axis ? z : x); },
    has: (x, z) => beds.some((b, i) => inBox(b, x, z) && inRing(x, z, R.bed[i][0]) && !R.bed[i].slice(1).some((h) => inRing(x, z, h))) || !!pit(x, z),
  };
}

/** Along a line of points: at(d) -> [x, z, y]; of(x, z) -> [how far along, how far off]. */
export function sampler(pts, y) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = s[s.length - 1];
  return {
    total, pts,
    at(d, out = [0, 0, 0]) {
      d = Math.max(0, Math.min(total, d)); let i = 1; while (i < s.length - 1 && d > s[i]) i++;
      const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), p = pts[i - 1], q = pts[i];
      out[0] = p[0] + (q[0] - p[0]) * t; out[1] = p[1] + (q[1] - p[1]) * t; out[2] = y ? y(out[0], out[1], d) : 0; return out;
    },
    of(x, z) {
      let best = Infinity, at = 0;
      for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))), r = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t); if (r < best) { best = r; at = s[i - 1] + (s[i] - s[i - 1]) * t; } }
      return [at, best];
    },
  };
}

const geo = (fn, lite) => { const a = new Skin(lite); fn(a); return a.build().children[0].geometry; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _none = new THREE.Matrix4().makeScale(0, 0, 0), _c = new THREE.Color(), _p = [0, 0, 0], _r = [0, 0, 0];

/** The trains. One kind of car is one mesh. A train goes its legs one after the other and round again: a leg that ends in a stub is left
 *  the other way about, one that ends under the ground or past the edge of the map is run right out of. A car that is trodden on or
 *  struck goes over on its side and the rest of its train stands; struck again it is broken up. */
const _LEVEL = { y: 0, a: 0 };
class Stock {
  constructor(c) { this.c = c; this.kinds = {}; this.trains = []; this.turns = 0; }

  kind(id, len, w, ...parts) { this.kinds[id] = { len, w, n: 0, parts: parts.map((fn) => geo(fn, this.c.lite)) }; }

  /** cars: kinds from the front; legs: [{ path, go, stops: [d], in, out }] (in, out: hidden there); rear: the last car faces backwards. */
  train(o) {
    const gap = o.gap ?? 0.1; let at = 0;
    const cars = o.cars.map((k) => { const K = this.kinds[k], q = { k, i: K.n++, at: at + K.len / 2, len: K.len, w: K.w, x: 0, z: 0, y: 0, ry: 0, pitch: 0, over: 0, side: 1, state: 0, dx: 0, hid: false }; at += K.len + gap; return q; });
    const t = { ...o, cars, span: at - gap, leg: o.leg || 0, head: o.head || 0, v: 0, wait: o.wait || 0, done: new Set(), wreck: false, moved: true };
    const L = t.legs[t.leg]; if (L.stops) L.stops.forEach((d, i) => { if (d + t.span / 2 < t.head) t.done.add(i); });
    this.trains.push(t); return t;
  }

  build() {
    const { scene, lite } = this.c;
    for (const [id, K] of Object.entries(this.kinds)) {
      if (!K.n) continue;
      K.im = K.parts.map((g, i) => { const m = new THREE.InstancedMesh(g, skin(), K.n); m.name = 'rail ' + id; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !lite && i === K.parts.length - 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    }
    for (const t of this.trains) if (t.tint) for (const q of t.cars) if (this.kinds[q.k].im.length > 1) this.kinds[q.k].im[0].setColorAt(q.i, _c.set(t.tint));
    for (const t of this.trains) { this.set(t); this.pose(t); }
  }

  set(t) {
    const L = t.legs[t.leg], P = L.path, end = t.cars.length - 1;
    t.cars.forEach((q, i) => {
      if (q.state) return;
      const d = t.head - q.at, h = q.len * 0.36, back = t.rear && i === end; q.hid = !!((L.in && d < 0) || (L.out && d > P.total)); if (q.hid) return;
      P.at(d + h, _p); P.at(d - h, _r); q.x = (_p[0] + _r[0]) / 2; q.z = (_p[1] + _r[1]) / 2; q.y = (_p[2] + _r[2]) / 2 + (t.rail ?? RAIL);
      q.ry = Math.atan2(_p[0] - _r[0], _p[1] - _r[1]) + (back ? Math.PI : 0); q.pitch = Math.atan2(_p[2] - _r[2], h * 2) * (back ? 1 : -1);
    });
  }

  pose(t) {
    for (const q of t.cars) {
      const K = this.kinds[q.k]; let m = _none;
      if (q.state < 2 && !q.hid) {
        const r = Math.min(1, q.over), a = (1 - (1 - r) * (1 - r)) * 1.5, nx = Math.cos(q.ry), nz = -Math.sin(q.ry), out = q.dx + q.side * r * 0.5;
        const G = q.y > 0.6 && !q.high ? _LEVEL : layCar(q.x + nx * out, q.z + nz * out, Math.sin(q.ry), Math.cos(q.ry), q.len), g = q.high ? r * r : 1; // (off its track it lies on what ground there is)
        _e.set(q.pitch - G.a * g, q.ry + (q.state ? q.side * r * 0.12 : q.dx), -q.side * a); _q.setFromEuler(_e);
        m = _m.compose(_v.set(q.x + nx * out, G.y * g + q.y - (q.high || 0) * r * r + Math.sin(r * Math.PI) * 0.35 + Math.sin(a) * q.w / 2, q.z + nz * out), _q, _one);
      }
      for (const im of K.im) { im.setMatrixAt(q.i, m); im.instanceMatrix.needsUpdate = true; }
    }
  }

  hit(t, q, x, z) {
    const { world } = this.c; if (q.state === 2 || q.hid) return;
    if (q.state === 1) { if (q.over < 1) return; q.state = 2; world.spawnExplosion?.(_v.set(q.x, q.y + 0.6 - (q.high || 0), q.z).clone(), 0.8); world.onCarDestroyed?.(); t.moved = true; return; }
    q.state = 1; const nx = Math.cos(q.ry), nz = -Math.sin(q.ry); q.side = (q.x - x) * nx + (q.z - z) * nz >= 0 ? 1 : -1; // (over, away from the blow)
    if (!t.wreck) { t.wreck = true; t.v = 0; world.shake?.(0.35, 0.3); t.cars.forEach((p, i) => { if (p !== q && !p.state) p.dx = (i % 2 ? 1 : -1) * 0.08; }); }
    world.spawnExplosion?.(_v.set(q.x, q.y + 0.6, q.z).clone(), 0.55); world.onCarDestroyed?.(); t.moved = true;
  }

  /** A length of viaduct is down: what stood on it goes with it, and no train comes further than the gap. */
  fell(x, z, r) {
    for (const t of this.trains) for (const L of t.legs) if (L.deck) { const [d, off] = L.path.of(x, z); if (off < 1.5) L.cut = Math.min(L.cut ?? Infinity, d - r - 0.6); }
    for (const t of this.trains) if (t.legs[t.leg].deck) for (const q of t.cars) if (q.state < 2 && !q.hid && q.y > 0.3 && Math.hypot(q.x - x, q.z - z) < r + q.len / 2) { q.high = q.y - 0.1; q.state = 0; this.hit(t, q, x + 0.3, z); }
  }

  near(x, z, r) {
    for (const t of this.trains) for (const q of t.cars) {
      if (q.state === 2 || q.hid || q.y > 1 || Math.abs(q.x - x) > r + 4 || Math.abs(q.z - z) > r + 4) continue; // (one on a viaduct goes with its viaduct)
      const dx = x - q.x, dz = z - q.z, s = Math.sin(q.ry), k = Math.cos(q.ry), u = Math.abs(dx * s + dz * k) - q.len / 2, w = Math.abs(dx * k - dz * s) - q.w / 2;
      if (Math.hypot(Math.max(0, u), Math.max(0, w)) < r) this.hit(t, q, x, z);
    }
  }

  run(t, dt) {
    const L = t.legs[t.leg]; if (t.wreck || !L.go) return;
    if (t.wait > 0) { t.wait -= dt; t.v = 0; t.free?.(t); return; }
    const end = L.out ? L.path.total + t.span + 1 : L.path.total; let to = end, stop = -1;
    if (L.stops) for (let i = 0; i < L.stops.length; i++) { const d = Math.min(L.path.total, L.stops[i] + t.span / 2); if (!t.done.has(i) && d > t.head - 0.6 && d < to + 0.01) { to = d; stop = i; } }
    const torn = L.path && t.head >= 0 && t.head <= L.path.total ? trackAhead(L.path.at, t.head, 1, 14, true) : 14; if (t.head + torn < to) { to = t.head + torn; if (torn < 0.1) { t.v = 0; return; } } // (the track is torn up there)
    const room = Math.max(0, to - t.head); let want = Math.min(t.speed, Math.sqrt(2 * t.brake * room) + 0.12); if (t.free) want = Math.min(want, t.free(t));
    t.v = Math.max(0, t.v + Math.max(-t.brake * 2.4 * dt, Math.min(t.pull * dt, want - t.v))); t.head += Math.min(room, t.v * dt); if (t.v > 0) t.moved = true;
    if (room > 0.05 || torn < 14) return;
    t.v = 0; if (stop >= 0 && to < end - 0.01) { t.done.add(stop); t.wait = t.dwell; return; }
    // (the next leg: out of sight it starts from the beginning, at a stub it goes back the way it came)
    t.leg = (t.leg + 1) % t.legs.length; t.done.clear(); const N = t.legs[t.leg];
    t.head = N.in ? 0 : t.span; t.wait = N.in ? t.rest * (0.6 + 0.8 * hash(++this.turns, t.span)) : t.dwell; t.moved = true;
  }
}

/** A streetcar's place among the cars: told to those behind it, and what it waits for: a red light, the car in front, another streetcar. */
export function amongCars(net, stock, legs, lanes) {
  const N = net.nodes;
  for (const L of legs) {
    L.on = []; const P = L.path; // (every half a unit: on which street, from which end, how far along)
    for (let d = 0; d <= P.total; d += 0.5) {
      const p = P.at(d, [0, 0, 0]), q = P.at(d + 0.6, [0, 0, 0]), o = P.at(d - 0.6, [0, 0, 0]), hx = q[0] - o[0], hz = q[1] - o[1], h = Math.hypot(hx, hz) || 1; let best = 1e9, on = null;
      for (let i = 0; i < net.edges.length; i++) {
        const e = net.edges[i], n = N[e.a], X = p[0] - n.x, Z = p[1] - n.z; if (Math.abs(X) > e.len + 3 || Math.abs(Z) > e.len + 3) continue;
        const t = X * e.dx + Z * e.dz, off = Math.abs(Z * e.dx - X * e.dz), k = (hx * e.dx + hz * e.dz) / h; if (t < -0.3 || t > e.len + 0.3 || off > e.laneOff * 2 || Math.abs(k) < 0.85 || off > best) continue;
        best = off; on = [i, k > 0 ? e.a : e.b, Math.max(0, Math.min(e.len, k > 0 ? t : e.len - t))];
      }
      L.on.push(on);
    }
  }
  const occ = net._occ || (net._occ = new Map()), laneNo = (e, lane) => { const n = e.laneOff < 1 ? 1 : Math.min(4, Math.max(1, Math.floor((e.laneOff * 2 - 0.75 - (e.median || 0)) / 0.78))); return Math.min(n - 1, Math.floor(lane * n)); };
  const leave = (g) => { if (g._occEdge === undefined) return; const l = occ.get(g._occEdge), k = l ? l.indexOf(g) : -1; if (k >= 0) l.splice(k, 1); g._occEdge = undefined; };
  const mine = (e, c) => { for (const n of lanes) if (laneNo(e, n) === laneNo(e, c.lane)) return true; return false; };
  return (t) => {
    const L = t.legs[t.leg], now = performance.now(); t.ghosts ||= lanes.map((lane) => ({ tram: true, line: t.line, len: t.span, lane, from: 0, t: 0, speed: 0, dead: false, _seen: 0, _occEdge: undefined }));
    const mid = L.on[Math.max(0, Math.min(L.on.length - 1, Math.round((t.head - t.span / 2) * 2)))];
    for (const g of t.ghosts) {
      if (!mid || t.cars[0].hid) { leave(g); continue; }
      if (g._occEdge !== mid[0]) { leave(g); let l = occ.get(mid[0]); if (!l) occ.set(mid[0], l = []); l.push(g); g._occEdge = mid[0]; }
      g.from = mid[1]; g.t = mid[2]; g.speed = t.v; g._seen = now;
    }
    let v = t.speed, last = -1;
    for (let k = Math.max(0, Math.ceil(t.head * 2)); k < t.head * 2 + 9 && k < L.on.length; k++) {
      const o = L.on[k]; if (!o) continue; const e = net.edges[o[0]], ahead = k / 2 - t.head;
      let l = e.lights && e.lights[o[1] === e.a ? e.b : e.a];
      while (l) { const r = l.line - o[2]; if (r >= 0 && r < 0.5) { const c = lightAt(net.signals?.time || 0, l.across); if (c === 'red' || (c === 'yellow' && ahead > 1.2)) v = Math.min(v, Math.max(0, ahead - 0.2) * 1.6); } l = l.next; }
      if (last === o[0]) continue; last = o[0]; const list = occ.get(o[0]); if (!list) continue;
      for (const c of list) { if (c.dead || (c.tram && c.line === t.line) || c.from !== o[1] || now - c._seen > 500 || !mine(e, c)) continue; const gap = c.t - o[2] + ahead - c.len / 2; if (gap > -0.4 && gap < 4) v = Math.min(v, (c.speed || 0) + Math.max(0, gap - 0.5) * 1.1); }
    }
    for (const s of stock.trains) if (s !== t && s.line === t.line && s.leg === t.leg) { const gap = s.head - s.span - t.head; if (gap > -1 && gap < 6) v = Math.min(v, Math.max(0, gap - 1) * 1.2); }
    return v;
  };
}

/** What the survey's rails look like in the level. dig: digRails'; onRoad(x, z, by); decal: a material that lies on what is under it. */
export function layRails({ scene, world, lite, animators, net, data: R, dig, addBatch, polygonGeom, onRoad, decal, beds, more }) {
  const a = new Skin(lite), PI = Math.PI;
  // ---- the cuts: walls, the bed, a rail round the top, the dark where a line goes under ----
  const tracks = Object.values(R.paths).flat();
  const under = (x, z) => tracks.some((P) => { for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < 0.8) return true; } return false; });
  for (const p of R.pits) {
    const y = (x, z) => ramp(p.y, p.axis ? z : x), A = p.ring.reduce((s, q, i) => { const n = p.ring[(i + 1) % p.ring.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0), ring = A > 0 ? p.ring : [...p.ring].reverse();
    for (const f of p.floor) { const v = a.a.pos.length; a.cap('gravel', f, 0); for (let i = v; i < a.a.pos.length; i += 3) a.a.pos[i + 1] = y(a.a.pos[i], a.a.pos[i + 2]); }
    along([...ring, ring[0]], 1.1, (s, e, x, z, l) => {
      const y0 = y(s[0], s[1]) - 0.03, y1 = y(e[0], e[1]) - 0.03, X = (e[0] - s[0]) / l, Z = (e[1] - s[1]) / l, ox = Z, oz = -X; if (Math.min(y0, y1) > -0.09) return; // (the opening lies to the right of s to e, the ground at ox, oz)
      const hole = (y0 + y1) / 2 < -0.85 && under(x + ox * 1.2, z + oz * 1.2) && under(x - ox * 1.2, z - oz * 1.2) && (p.axis ? Math.abs(Z) < 0.95 : Math.abs(X) < 0.6);
      if (!hole) a.quad('conc', [s[0], y0, s[1]], [e[0], y1, e[1]], [e[0], -0.012, e[1]], [s[0], -0.012, s[1]], (x + z) % 4);
      else {
        const d = 1.8, S = [s[0] + ox * d, s[1] + oz * d], E = [e[0] + ox * d, e[1] + oz * d]; a.quad('pale', [s[0], -0.14, s[1]], [e[0], -0.14, e[1]], [e[0], 0.02, e[1]], [s[0], 0.02, s[1]]);
        a.quad(0x08090a, [S[0], y0, S[1]], [E[0], y1, E[1]], [E[0], -0.1, E[1]], [S[0], -0.1, S[1]]).quad(0x1a1c1d, [s[0], y0 + 0.03, s[1]], [S[0], y0 + 0.03, S[1]], [E[0], y1 + 0.03, E[1]], [e[0], y1 + 0.03, e[1]]);
      }
      const cx = x + ox * 0.05, cz = z + oz * 0.05;
      beds.piece(cx, cz, 0.6, (b) => b.at(cx, 0, cz, Math.atan2(-Z, X), () => { b.box(0xb7b3a8, l + 0.01, 0.15, 0.1, 0, 0, 0); if (lite) return; for (const q of [-l / 4, l / 4]) b.box(METAL + 0x4c5a5e, 0.02, 0.24, 0.02, q, 0.15, 0); for (const h of [0.26, 0.37]) b.box(METAL + 0x4c5a5e, l, 0.016, 0.02, 0, h, 0); }));
    });
  }
  // ---- the ballast, the ties, the rails ----
  for (const [r, ...h] of R.bed) addBatch(polygonGeom(r, BED + 0.006, 1 / 14, h), groundOf('gravel'));
  const railAt = (p, q, y0, y1, g) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, h = 0.014;
    for (const s of [-1, 1]) {
      const A = [p[0] + nx * s * g, p[1] + nz * s * g], B = [q[0] + nx * s * g, q[1] + nz * s * g], P = (c, o, y) => [c[0] + nx * o, y, c[1] + nz * o];
      a.quad(METAL + 0xa39a92, P(A, h, y0 + RAIL), P(B, h, y1 + RAIL), P(B, -h, y1 + RAIL), P(A, -h, y0 + RAIL)); if (lite) continue;
      a.quad(0x6a4d3c, P(B, h, y1 + 0.01), P(A, h, y0 + 0.01), P(A, h, y0 + RAIL), P(B, h, y1 + RAIL)).quad(0x6a4d3c, P(A, -h, y0 + 0.01), P(B, -h, y1 + 0.01), P(B, -h, y1 + RAIL), P(A, -h, y0 + RAIL));
    }
  };
  for (const P of R.tracks) along(P, 3.2, (p, q, x, z, l) => {
    const y0 = dig.y(p[0], p[1]), y1 = dig.y(q[0], q[1]); railAt(p, q, y0, y1, 0.144);
    const n = Math.max(1, Math.round(l / (lite ? 0.9 : 0.34))), X = (q[0] - p[0]) / l, Z = (q[1] - p[1]) / l, u = 0.045, v = 0.26;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, cx = p[0] + (q[0] - p[0]) * t, cz = p[1] + (q[1] - p[1]) * t; if (onRoad(cx, cz, 0)) continue; const d = dig.y(cx, cz), y = (d || BED) + 0.022;
      a.quad([0x5b4f45, 0x4e453e, 0x66594d][i % 3], [cx - X * u - Z * v, y, cz - Z * u + X * v], [cx + X * u - Z * v, y, cz + Z * u + X * v], [cx + X * u + Z * v, y, cz + Z * u - X * v], [cx - X * u + Z * v, y, cz - Z * u - X * v]);
    }
  });
  const way = a.build().children[0]; way.name = 'railway'; way.castShadow = false; way.receiveShadow = true; way.userData.sunk = true; way.matrixAutoUpdate = false; way.updateMatrix(); scene.add(way);
  // ---- the streetcars' rails: a strip of concrete in the street, the steel in it ----
  {
    const t = new Skin(lite), strip = (A, B, o, w, y, c) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.01) return; const nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l, a0 = o - w / 2, a1 = o + w / 2; t.quad(c, [A[0] + nx * a0, y, A[1] + nz * a0], [A[0] + nx * a1, y, A[1] + nz * a1], [B[0] + nx * a1, y, B[1] + nz * a1], [B[0] + nx * a0, y, B[1] + nz * a0]); };
    for (const [w, y, c, o] of [[0.8, 0.0575, 0x6c6a66, [0]], [0.075, 0.0625, 0x2b2b2c, [-0.2, 0.2]], [0.034, 0.0665, 0xa4a4a8, [-0.2, 0.2]]]) for (const T of R.tram) for (let i = 0; i + 1 < T.length; i++) for (const s of o) strip(T[i], T[i + 1], s, w, y, c);
    const m = t.build().children[0]; m.material = inlaid(decal); m.name = 'streetcar rails'; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); // (the sheet itself is shared: only what it lies on is this one's own)
  }

  // ---- the trains ----
  const S = new Stock({ scene, world, lite }), leg = (P, o = {}, y = null) => ({ path: sampler(P, y), go: true, ...o }), far = { in: true, out: true };
  S.kind('tram', TRAM.end, TRAM.w, tramEnd.paint, tramEnd.rest); S.kind('trammid', TRAM.mid, TRAM.w, tramMid.paint, tramMid.rest); S.kind('link', LINK.len, LINK.w, linkCar); S.kind('sounder', SOUND.len, SOUND.w, sounderCar); S.kind('sloco', LOCO.len, LOCO.w, sounderLoco);
  S.kind('talgo', TALGO.len, TALGO.w, talgoCar); S.kind('tloco', LOCO.len, LOCO.w, talgoLoco); S.kind('bloco', FREIGHT.len, FREIGHT.w, freightLoco); S.kind('well0', FREIGHT.len, FREIGHT.w, wellCar(0)); S.kind('well1', FREIGHT.len, FREIGHT.w, wellCar(3));
  const at = (P, list) => list.map(([x, z]) => P.of(x, z)).filter((q) => q[1] < 1.4).map((q) => q[0]).sort((p, q) => p - q).filter((d, i, l) => !i || d - l[i - 1] > 8);
  const SLU = [[69.9, -151], [61.4, -213.4], [59.6, -291.5], [79.5, -290], [79.7, -331.8], [59.5, -350.7], [91.1, -386.5], [91.1, -387.4], [153, -425.6]], FH = [[139, 206.4], [234, 207.4], [235.5, 206.2], [288, 206.2], [288, 207.4]];
  const slu = R.paths.slu.map((P) => { const L = leg(P); L.stops = at(L.path, SLU); return L; }), fh = R.paths.fh.map((P, i) => { const L = leg(P, i ? { in: true } : { out: true }); L.stops = at(L.path, FH); return L; });
  const T3 = ['tram', 'trammid', 'tram'], street = { gap: 0.02, rear: true, speed: 2.6, pull: 1.1, brake: 1.6, dwell: 5, rest: 9, rail: 0.062 };
  const goSlu = amongCars(net, S, slu, [0.25, 0.75]), goFh = amongCars(net, S, fh, [0.25]);
  [[0xe2632a, 0, 46], [0x7a3f9a, 0, 210], [0xc22d3c, 1, 230]].slice(0, lite ? 2 : 3).forEach(([c, l, head]) => S.train({ ...street, line: 'slu', cars: T3, legs: slu, leg: l, head, tint: c, free: goSlu }));
  [[0xe0559a, 0, 40], [0x1f8fc4, 0, 120], [0xe8b52a, 1, 60], [0x3a9a4c, 1, 160]].slice(0, lite ? 2 : 4).forEach(([c, l, head]) => S.train({ ...street, line: 'fh', cars: T3, legs: fh, leg: l, head, tint: c, free: goFh }));
  // (the railway: under the town at a depth, up to the ground by the stadium)
  const deepK = (x, z) => dig.deep('king', x, z), deepN = (x, z) => dig.deep('north', x, z), both = (P, y) => [leg(P, far, y), leg([...P].reverse(), far, y)], heavy = { speed: 7, pull: 0.9, brake: 1.1, dwell: 9, rest: 16 };
  const main1 = both(R.paths.main1[0], deepK); for (const L of main1) L.stops = [L.path.of(195.3, 236)[0]];
  S.train({ ...heavy, line: 'main', cars: ['tloco', ...Array(lite ? 4 : 7).fill('talgo')], gap: 0.02, legs: main1, head: 40, wait: 4 });
  if (!lite) S.train({ ...heavy, line: 'main2', cars: ['bloco', 'bloco', 'well0', 'well1', 'well0', 'well1', 'well1', 'well0', 'well1', 'well0'], speed: 4.6, legs: both(R.paths.main2[0], deepK), head: 0, wait: 20, rest: 30 });
  S.train({ ...heavy, line: 'north', cars: ['sloco', ...Array(lite ? 3 : 4).fill('sounder')], legs: [leg(R.paths.north[1], far, deepN), leg([...R.paths.north[0]].reverse(), far, deepN)], head: 120, rest: 22 });
  // (at the platforms trains that wait; in the yard behind the ballpark a row of coaches)
  const idle = (P, cars, head) => S.train({ ...heavy, line: 'yard', cars, legs: [{ ...leg(P, {}, (x, z) => dig.y(x, z)), go: false }], head });
  idle([[189.9, 233.9], [189.3, 260], [188.6, 296]], ['sloco', 'sounder', 'sounder', 'sounder', 'sounder'], 27);
  if (!lite) { idle([[192.25, 233.9], [191.7, 260], [190.8, 288]], ['tloco', 'talgo', 'talgo', 'talgo', 'talgo', 'talgo', 'talgo', 'talgo'], 25); idle([[171.4, 424], [171.47, 443.5]], ['sloco', 'sounder', 'sounder'], 16); idle([[169.4, 421], [169.4, 443.5]], ['tloco', 'talgo', 'talgo', 'talgo', 'talgo', 'talgo'], 19); }
  // (the light rail: under the station plaza, out by its portal, along the busway past the stadiums)
  const deepL = (x, z) => dig.deep('link', x, z), link = R.paths.link.map((P, i) => leg(i ? P : [...P].reverse(), far, deepL)); for (const L of link) L.stops = [L.path.of(217.85, 225.5)[0], L.path.of(230.3, 386.7)[0]];
  for (const [l, head, wait] of [[0, 70, 0], [1, 40, 6]]) S.train({ ...heavy, line: 'link', cars: Array(lite ? 2 : 4).fill('link'), gap: 0.12, legs: link, leg: l, head, wait, speed: 7.5, pull: 1.4, brake: 1.6, dwell: 7, rest: 10 });
  // (the line to the east: under the plaza on the same rails, over the line south, along the freeway and away under Interstate 5; the other line's
  // trains and this one's wait for each other where they share a track)
  {
    const [E, W, B] = [EASTWARD.east, EASTWARD.west, EASTWARD.both], [N0, S0] = R.paths.link, deck = (P, off) => besideDeck(P, off).slice(1), y0 = (P, z) => P.filter((p) => p[1] < z).map((p) => [p[0], p[1], null]);
    const out = [...y0(S0, 296), [216.75, 298, null], [217.65, 302.4, null], ...W, ...deck(B, 0.52)], back = [...y0(N0, 294), [218.4, 297.4, null], [220.2, 301.6, null], ...E, ...deck(B, -0.52)].reverse();
    const legOf = (P, stop) => { const H = P.map((p) => p[2]), path = sampler(P.map((p) => [p[0], p[1]]), null), s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let i = 1;
      const at = path.at; path.at = (d, o = [0, 0, 0]) => { at(d, o); const v = Math.max(0, Math.min(path.total, d)); while (i < s.length - 1 && v > s[i]) i++; while (i > 1 && v < s[i - 1]) i--; const a = H[i - 1] ?? deepL(...P[i - 1]), b = H[i] ?? deepL(...P[i]); o[2] = a + (b - a) * (v - s[i - 1]) / (s[i] - s[i - 1] || 1); return o; };
      const L = { path, go: true, ...far, deck: true }; L.stops = [path.of(217.85, 225.5)[0]]; return L; };
    const legs = [legOf(back), legOf(out)], mergeE = legs[0].path.of(218.4, 297.4)[0], mergeN = link[0].path.of(218.0, 296)[0], splitE = legs[1].path.of(217.65, 302.4)[0], splitS = link[1].path.of(217.65, 302.4)[0];
    const holds = (t, line, leg, a, b) => S.trains.some((o) => o !== t && o.line === line && o.leg === leg && o.head > a && o.head - o.span < b), brake = (t, d) => (d < 0 ? Infinity : Math.sqrt(2 * t.brake * Math.max(0, d - 0.4)) * 0.9);
    // (leg 0 comes in from the south or the east, leg 1 goes out)
    const free = (t) => { const L = t.legs[t.leg], mine = t.line === 'east'; let v = Infinity; if (L.cut != null) v = Math.max(0, brake(t, Math.max(0, L.cut - t.head)));
      if (!t.leg) { const m = mine ? mergeE : mergeN; if (t.head < m && holds(t, mine ? 'link' : 'east', 0, mine ? mergeN : mergeE, Infinity)) v = Math.min(v, brake(t, m - t.head)); } else if (t.head < 1 && holds(t, mine ? 'link' : 'east', 1, 0.5, mine ? splitS : splitE)) v = 0;
      return v; };
    for (const t of S.trains) if (t.line === 'link') t.free = free;
    S.train({ ...heavy, line: 'east', cars: Array(lite ? 2 : 3).fill('link'), gap: 0.12, legs, leg: 0, head: 22, wait: 0, speed: 6, pull: 1.2, brake: 1.6, dwell: 7, rest: 12, free });
  }
  more?.(S);
  S.build(); world?.fellHooks?.push((x, z, r) => S.near(x, z, r));

  // ---- the platforms: a low edge with the yellow strip, roofs on posts at the big stations ----
  const plate = (x, z, ry, w, l, y, h = 0.1) => beds.piece(x, z, Math.max(w, l) / 2, (b) => b.at(x, y, z, ry, () => { b.box(0xbdb9ae, w, h, l, 0, 0, 0, 0, 'pave'); for (const s of [-1, 1]) b.box(0xe2b93a, 0.09, 0.012, l, s * (w / 2 - 0.06), h, 0); }));
  const roof = (x, z, ry, w, l, y, c = 0x6d3a2e, t = 'ribG') => beds.piece(x, z, 1.1, (b) => b.at(x, y, z, ry, () => {
    for (const q of [-l / 4, l / 4]) b.box(c, 0.07, 0.84, 0.07, 0, 0, q).bar(c, [0, 0.62, q], [w / 2 - 0.06, 0.84, q], 0.03).bar(c, [0, 0.62, q], [-w / 2 + 0.06, 0.84, q], 0.03);
    b.quad(t, [0, 0.86, l / 2], [w / 2, 0.93, l / 2], [w / 2, 0.93, -l / 2], [0, 0.86, -l / 2]).quad(t, [-w / 2, 0.93, l / 2], [0, 0.86, l / 2], [0, 0.86, -l / 2], [-w / 2, 0.93, -l / 2]).quad(0xcfccc2, [w / 2, 0.9, l / 2], [0, 0.83, l / 2], [0, 0.83, -l / 2], [w / 2, 0.9, -l / 2]).quad(0xcfccc2, [0, 0.83, l / 2], [-w / 2, 0.9, l / 2], [-w / 2, 0.9, -l / 2], [0, 0.83, -l / 2]);
    for (const s of [-1, 1]) b.box(c, 0.03, 0.09, l, s * w / 2, 0.87, 0); if (!lite) b.box(GLOW + 0xfff0cc, 0.1, 0.02, l * 0.5, 0, 0.8, 0).box('cedar', 0.16, 0.12, 0.6, 0.2, 0, 0);
  }));
  const down = (P, f) => along(P, 2.6, (p, q, x, z, l, ry) => f(x, z, l, ry + PI / 2)); // (along's heading is that of x)
  // (King Street: x and z at the north end, at the south end, how wide, a roof?)
  for (const [x0, z0, x1, z1, w, cov] of [[196.3, 219, 195.45, 266, 0.78, 1], [193.35, 233.5, 192.95, 275, 0.8, 1], [191.15, 233.6, 190.3, 288, 0.62, 1], [188.95, 232, 188.75, 262, 0.5, 0]]) down([[x0, z0], [x1, z1]], (x, z, l, ry) => { const y = dig.y(x, z); if (y > -0.02) return; plate(x, z, ry, w, l, y, 0.11); if (cov && z < z1 - 8 && Math.abs(z - 242.6) > 2.2) roof(x, z, ry, w + 0.5, l, y + 0.1); });
  down([[230.27, 375.2], [230.27, 398.1]], (x, z, l, ry) => { plate(x, z, ry, 1.34, l, 0.02, 0.12); if (z < 380 || z > 393 || (z > 384.4 && z < 388.6)) roof(x, z, ry, 1.3, l, 0.13, 0x5f7f8f, 'ribT'); });
  for (const [x, z] of [[230.27, 373.9], [230.27, 399.4]]) beds.piece(x, z, 1, (b) => { b.box(0xbdb9ae, 1.34, 0.12, 0.5, x, 0.02, z); b.at(x, 0.14, z, z < 380 ? PI : 0, () => b.box(0x2a5f8a, 0.05, 1.25, 0.05, -0.55, 0, 0).box(0x1f5fa8, 0.7, 0.24, 0.05, -0.2, 1.0, 0).text('STADIUM', 0.12, -0.2, 1.06, 0.03, 0, 0xf4f4ee, { deep: 0.005 })); });
  for (const s of [-1, 1]) down([[217.85 + s * 1.62, 214.5], [217.85 + s * 1.62, 237.2]], (x, z, l, ry) => { plate(x, z, ry, 1.1, l, -1.16, 0.12); if (z < 219 || z > 232) roof(x, z, ry, 1.05, l, -1.04, 0xa8322c, 'ribT'); });
  // (the streetcars': a kerb pushed out into the street, or an island between the tracks; a glass shelter)
  const shelter = (b, w, c = METAL + 0x8f9a9e) => {
    for (const s of [-1, 1]) b.box(c, 0.05, 0.92, 0.05, s * w / 2, 0, -0.18).bar(c, [s * w / 2, 0.9, -0.2], [s * w / 2, 1.0, 0.3], 0.03);
    b.quad('ribG', [-w / 2 - 0.12, 0.96, 0.34], [w / 2 + 0.12, 0.96, 0.34], [w / 2 + 0.12, 0.92, -0.26], [-w / 2 - 0.12, 0.92, -0.26]).quad(0x7d8689, [-w / 2 - 0.12, 0.9, -0.26], [w / 2 + 0.12, 0.9, -0.26], [w / 2 + 0.12, 0.94, 0.34], [-w / 2 - 0.12, 0.94, 0.34]);
    b.box(SHINY + 0x9fb6bd, w - 0.1, 0.6, 0.015, 0, 0.16, -0.18).box(0xd8dcda, 0.44, 0.5, 0.022, w * 0.2, 0.2, -0.18).box([0xd8692a, 0x2f7f8f, 0x8a4a8a][Math.floor(w * 10) % 3], 0.3, 0.3, 0.026, w * 0.2, 0.32, -0.18).box('cedar', w * 0.5, 0.03, 0.16, -w * 0.18, 0.24, -0.06).box(0x5a6265, 0.04, 0.24, 0.1, -w * 0.18, 0, -0.06);
  };
  const stopAt = (L, d, side) => {
    const [x, z] = L.path.at(d), p = L.path.at(d + 1, [0, 0, 0]), q = L.path.at(d - 1, [0, 0, 0]), l = Math.hypot(p[0] - q[0], p[1] - q[1]), X = (p[0] - q[0]) / l, Z = (p[1] - q[1]) / l, ry = Math.atan2(X, Z); // (its right hand: -Z, X)
    const o = side ? 1.02 : -0.57, w = side ? 1.1 : 0.38, cx = x - Z * o, cz = z + X * o, sx = cx - Z * (side ? 0.2 : 0), sz = cz + X * (side ? 0.2 : 0);
    for (const k of [-1.3, 1.3]) plate(cx + X * k, cz + Z * k, ry, w, 2.6, 0.045, 0.075);
    beds.piece(sx, sz, 0.8, (b) => b.at(sx, 0.12, sz, ry + (side ? PI / 2 : 0), () => { if (side) shelter(b, 1.7); else for (const k of [-0.7, 0.7]) b.box(METAL + 0x8f9a9e, 0.05, 0.95, 0.05, 0, 0, k).box('ribG', 0.42, 0.03, 1, 0, 0.94, k * 0.7); }));
    const mx = cx - X * 2.1 - Z * 0.15, mz = cz - Z * 2.1 + X * 0.15; beds.piece(mx, mz, 0.3, (b) => b.at(mx, 0.12, mz, ry + PI, () => b.box(METAL + 0x8f9a9e, 0.035, 1.1, 0.035, 0, 0, 0).box(0x2a4f8a, 0.46, 0.2, 0.03, 0.05, 0.9, 0).text('STREETCAR', 0.06, 0.05, 0.97, 0.02, 0, 0xf4f4ee, { deep: 0.003, thin: true })));
  };
  for (const L of slu) for (const d of L.stops) { if (L === slu[1] && L.path.at(d)[1] < -390) continue; stopAt(L, d, true); }
  for (const d of fh[0].stops) stopAt(fh[0], d, false);

  // ---- the gates at the crossings ----
  const GATE = [], post = (b, x, z, ry) => b.at(x, 0.03, z, ry, () => { b.cyl(0x8b8f90, 0.07, 0.08, 0.07, 6).box(METAL + 0xb4babc, 0.045, 1.15, 0.045, 0, 0, 0).box(0x202224, 0.42, 0.1, 0.05, 0, 0.72, 0.03); for (const s of [-1, 1]) b.bar(0xf2f2ee, [-0.2, 1 - 0.13 * s, 0.04], [0.2, 1 + 0.13 * s, 0.04], 0.05); b.box(0xd8d4c8, 0.16, 0.34, 0.16, -0.16, 0, 0); });
  for (const [line, x, z, , half, sr] of R.gates) { if (line === 'main' && z < 200) continue; const twin = GATE.find((g) => Math.hypot(g.x - x, g.z - z) < 5); if (twin) twin.also = [x, z]; else GATE.push({ line, x, z, half, sr, k: 0, on: false, dead: [false, false] }); }
  const comes = (line, x, z, by) => S.trains.some((t) => {
    if (t.line !== line && !(line === 'main' && t.line === 'main2')) return false;
    if (t.wreck) return t.cars.some((q) => q.state < 2 && Math.hypot(q.x - x, q.z - z) < q.len / 2 + 1.2);
    const o = t.legs[t.leg].path.of(x, z); return o[1] < 1.6 && o[0] - t.head < (t.wait > 2.5 ? 1 : by) && t.head - t.span - o[0] < 1.6;
  });
  if (GATE.length) {
    const arm = geo((b) => { for (let i = 0; i < 7; i++) b.box(i % 2 ? 0xc22c28 : 0xf4f4f0, 0.3, 0.05, 0.03, 0.2 + i * 0.3, -0.025, 0); b.box(0x55595b, 0.3, 0.12, 0.05, -0.12, -0.06, 0); }, lite), lamp = geo((b) => b.cyl(GLOW + 0xff2a1c, 0.05, 0.05, 0.02, 8), lite);
    const A = new THREE.InstancedMesh(arm, skin(), GATE.length * 2), F = new THREE.InstancedMesh(lamp, skin(), GATE.length * 4); A.name = 'crossing arms'; F.name = 'crossing lamps'; for (const m of [A, F]) { m.frustumCulled = false; scene.add(m); }
    for (const g of GATE) { // (each on the right of those who come, before the track)
      const X = Math.sin(g.sr), Z = Math.cos(g.sr), o = g.half + 0.18; if (g.also) { g.x = (g.x + g.also[0]) / 2; g.z = (g.z + g.also[1]) / 2; } const back = g.also ? 2.1 : 1.6;
      g.arms = [1, -1].map((s) => [g.x - X * s * back - Z * s * o, g.z - Z * s * back + X * s * o, g.sr + (s > 0 ? PI : 0)]); for (const [x, z, ry] of g.arms) beds.piece(x, z, 0.4, (b) => post(b, x, z, ry));
    }
    const pose = (i, t) => {
      const g = GATE[i];
      g.arms.forEach(([x, z, ry], j) => {
        const dead = g.dead[j], c = Math.cos(ry), n = Math.sin(ry); _e.set(0, ry, (1 - g.k) * 1.42); _q.setFromEuler(_e); A.setMatrixAt(i * 2 + j, dead ? _none : _m.compose(_v.set(x, 0.45, z), _q, _one)); _e.set(PI / 2, ry, 0); _q.setFromEuler(_e);
        for (const s of [0, 1]) { const u = s ? 0.14 : -0.14; F.setMatrixAt(i * 4 + j * 2 + s, g.on && !dead && Math.floor(t * 2.2) % 2 === s ? _m.compose(_v.set(x + c * u + n * 0.07, 0.8, z - n * u + c * 0.07), _q, _one) : _none); }
      });
      A.instanceMatrix.needsUpdate = F.instanceMatrix.needsUpdate = true;
    };
    GATE.forEach((g, i) => pose(i, 0)); let time = 0, look = 0;
    world?.fellHooks?.push((x, z, r) => GATE.forEach((g, i) => g.arms.forEach((p, j) => { if (!g.dead[j] && Math.hypot(p[0] - x, p[1] - z) < r + 0.3) { g.dead[j] = true; pose(i, time); } })));
    animators.push({ update(dt) {
      time += dt; look -= dt; const see = look <= 0; if (see) look = 0.25;
      for (let i = 0; i < GATE.length; i++) { const g = GATE[i], was = g.k, on = g.on; if (see) g.on = comes(g.line, g.x, g.z, 26); g.k += Math.max(-dt * 0.7, Math.min(dt * 0.7, (g.on ? 1 : 0) - g.k)); if (g.k !== was || on !== g.on || (g.on && see)) pose(i, time); }
    } });
    // (the cars wait for it)
    for (const g of GATE) for (const e of net.edges) { const n = net.nodes[e.a], t = (g.x - n.x) * e.dx + (g.z - n.z) * e.dz, off = Math.abs((g.z - n.z) * e.dx - (g.x - n.x) * e.dz); if (t > 0.2 && t < e.len - 0.2 && off < 1.2 && Math.abs(Math.sin(g.sr) * e.dx + Math.cos(g.sr) * e.dz) > 0.8) (e.rail ||= []).push({ t, busy: () => g.on }); }
  }

  let tread = 0;
  animators.push({ update(dt) {
    dt = Math.min(dt, 0.1);
    for (const t of S.trains) { S.run(t, dt); for (const q of t.cars) if (q.state === 1 && q.over < 1) { q.over = Math.min(1, q.over + dt * 1.7); t.moved = true; } else if (!t.moved && moving(q.x, q.z)) t.moved = true; if (t.moved) { S.set(t); S.pose(t); t.moved = false; } }
    const kp = world?.kaijuPos; tread -= dt; if (kp && tread <= 0) { tread = 0.12; if ((kp.y || 0) < 2) S.near(kp.x, kp.z, (world.tread ?? 1) < 1 ? 1 : 1.5); }
  } });
  return { trains: S.trains.length, gates: GATE.length, stock: S, slu: slu[0].path.total, fh: fh[0].path.total };
}
