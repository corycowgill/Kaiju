// What a fallen building is made of, lying in its rubble: the pieces that make a heap read as a
// building that came down and not as broken stone. Twisted steel, a slab of floor with its
// reinforcing bars torn out of it, a flight of stairs, a rooftop water tank on its side, a
// column snapped off with its cage of bars splayed.
//
// All of it is made here, in code: no files to fetch. Each kind has a couple of variants (a
// seeded shape each, the same on every machine), a few hundred flat-shaded triangles with
// their colours in their corners; every variant is one instanced mesh, on the rubble heaps'
// own material (rubbleHeap.js), so they cost a draw a variant and no shader of their own.
// city.js places them where parts of a building are crushed against the street (_stHero).
import * as THREE from 'three';

export const HERO_KINDS = ['steel', 'slab', 'stairs', 'tank', 'column'];
let VARIANTS = 2;
let CAP = 90;     // of one variant at once (the oldest is taken for the next)
/** Fewer of them on a phone (city.js says which, before the first is made; this module asks nothing of the page, so node can run it). */
export function configureHero(mobile) { if (!_sets.size) { VARIANTS = mobile ? 1 : 2; CAP = mobile ? 16 : 90; } }

// ---- a little geometry kit: flat triangles with a colour each
function _rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
class Kit {
  constructor(seed) { this.P = []; this.C = []; this.r = _rng(seed); this.o = null; }
  rand(a, b) { return a + this.r() * (b - a); }
  /** (o: a point inside the part being made. Every triangle is turned to face away from it, whichever way its
   *  corners were given: the pieces are drawn from their front only, on the rubble heaps' material.) */
  tri(a, b, c, col) {
    const o = this.o;
    if (o) {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * ((a.x + b.x + c.x) / 3 - o.x) + ny * ((a.y + b.y + c.y) / 3 - o.y) + nz * ((a.z + b.z + c.z) / 3 - o.z) < 0) { const t = b; b = c; c = t; }
    }
    for (const p of [a, b, c]) { this.P.push(p.x, p.y, p.z); this.C.push(col[0], col[1], col[2]); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** A box of half-sizes h about c, turned by q (or not). top / side / under: its colours. */
  box(c, h, q, top, side = top, under = side) {
    const v = [];
    this.o = c;
    for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? h.x : -h.x, i & 2 ? h.y : -h.y, i & 4 ? h.z : -h.z); if (q) p.applyQuaternion(q); v.push(p.add(c)); }
    this.quad(v[2], v[6], v[7], v[3], top); this.quad(v[0], v[1], v[5], v[4], under);
    this.quad(v[1], v[3], v[7], v[5], side); this.quad(v[0], v[4], v[6], v[2], side);
    this.quad(v[4], v[5], v[7], v[6], side); this.quad(v[0], v[2], v[3], v[1], side);
  }
  /** A bar of section w x h (set off by ou along its own up) drawn along pts, turning by `twist` rad from end to end. */
  sweep(pts, w, h, twist, col, ou = 0, caps = true) {
    const n = pts.length, rings = [];
    let up = new THREE.Vector3(0, 1, 0);
    const t0 = pts[1].clone().sub(pts[0]).normalize();
    if (Math.abs(t0.dot(up)) > 0.9) up = new THREE.Vector3(1, 0, 0);
    let side = new THREE.Vector3().crossVectors(t0, up).normalize();
    up = new THREE.Vector3().crossVectors(side, t0).normalize();
    for (let i = 0; i < n; i++) {
      const t = (i === 0 ? pts[1].clone().sub(pts[0]) : i === n - 1 ? pts[i].clone().sub(pts[i - 1]) : pts[i + 1].clone().sub(pts[i - 1])).normalize();
      // (carried along: the frame turns with the bar, and no more)
      side = side.sub(t.clone().multiplyScalar(side.dot(t))).normalize();
      up = new THREE.Vector3().crossVectors(side, t).normalize();
      const a = twist * i / (n - 1), s = side.clone().multiplyScalar(Math.cos(a)).add(up.clone().multiplyScalar(Math.sin(a))), u = new THREE.Vector3().crossVectors(s, t).normalize();
      const o = pts[i].clone().add(u.clone().multiplyScalar(ou));
      rings.push([o.clone().addScaledVector(s, -w / 2).addScaledVector(u, -h / 2), o.clone().addScaledVector(s, w / 2).addScaledVector(u, -h / 2),
        o.clone().addScaledVector(s, w / 2).addScaledVector(u, h / 2), o.clone().addScaledVector(s, -w / 2).addScaledVector(u, h / 2)]);
    }
    const mid = (r) => r[0].clone().add(r[1]).add(r[2]).add(r[3]).multiplyScalar(0.25);
    for (let i = 0; i + 1 < n; i++) {
      this.o = mid(rings[i]).add(mid(rings[i + 1])).multiplyScalar(0.5);
      for (let k = 0; k < 4; k++) {
        const a = rings[i][k], b = rings[i][(k + 1) % 4], c = rings[i + 1][(k + 1) % 4], d = rings[i + 1][k], shade = k % 2 ? 0.8 : 1;
        this.quad(a, d, c, b, [col[0] * shade, col[1] * shade, col[2] * shade]);
      }
    }
    if (caps) { const a = rings[0], z = rings[n - 1]; this.o = mid(rings[1]); this.quad(a[0], a[1], a[2], a[3], col); this.o = mid(rings[n - 2]); this.quad(z[3], z[2], z[1], z[0], col); }
  }
  /** A bent path: from p along d, n steps of `step`, turning by `bend` rad in all about a random axis across it. */
  path(p, d, n, step, bend) {
    const pts = [p.clone()], dir = d.clone().normalize(), ax = new THREE.Vector3(this.rand(-1, 1), this.rand(-1, 1), this.rand(-1, 1));
    ax.sub(dir.clone().multiplyScalar(ax.dot(dir))).normalize();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      // (most of the bend in one place: a kink, not an arc)
      const share = (i === Math.floor(n * 0.45) ? 0.55 : 0.45 / Math.max(1, n - 1));
      dir.applyQuaternion(q.setFromAxisAngle(ax, bend * share)).normalize();
      pts.push(pts[pts.length - 1].clone().addScaledVector(dir, step));
    }
    return pts;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.computeVertexNormals();   // (no index: every triangle its own corners, so its own flat normal)
    // (resting on the ground, a little into it, whatever stuck out underneath)
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.min.y - 0.06, 0);
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RUST = [0.36, 0.17, 0.09], STEEL = [0.2, 0.2, 0.22], CONC = [0.62, 0.6, 0.56], CONC_D = [0.44, 0.43, 0.41], CONC_U = [0.26, 0.25, 0.24];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- the kinds. Each about its own middle, lying as it would on the ground (y up), about 3-5 u across
/** Steel: a few I-beams as they come down with a floor: most of them lying much the same way, one across, one or two kinked.
 *  (They all crossed at their middles, and it lay in the grass like a star.) */
function _steel(seed) {
  const k = new Kit(seed), n = 3 + Math.floor(k.rand(0, 3)), way = k.rand(0, Math.PI * 2);
  for (let i = 0; i < n; i++) {
    const a = way + (i === n - 1 ? k.rand(0.8, 1.5) : k.rand(-0.28, 0.28)), len = k.rand(2.2, 5.6), col = mix(RUST, STEEL, k.rand(0.35, 0.95)), off = (i - (n - 1) / 2) * k.rand(0.45, 0.8), along = k.rand(-1.3, 1.3);
    const d = V(Math.cos(a), i === n - 1 ? 0.12 : k.rand(-0.02, 0.05), Math.sin(a)), mid = V(-Math.sin(way) * off + Math.cos(way) * along, 0.2 + (i === n - 1 ? 0.3 : (i % 2) * 0.16), Math.cos(way) * off + Math.sin(way) * along);
    const pts = k.path(mid.addScaledVector(V(Math.cos(a), 0, Math.sin(a)), -len / 2), d, 7, len / 7, k.r() < 0.4 ? k.rand(0.5, 1.0) : k.rand(0.02, 0.16));
    const tw = k.r() < 0.3 ? k.rand(-1, 1) : 0;
    // (an I: the web, and a flange either side of it)
    k.sweep(pts, 0.06, 0.3, tw, col);
    k.sweep(pts, 0.24, 0.05, tw, col, 0.165, false);
    k.sweep(pts, 0.24, 0.05, tw, col, -0.165, false);
  }
  return k.geometry();
}
/** A slab of floor, broken out of its bay, with the reinforcing bars torn out of its edges; a second piece of it across the first. */
function _slab(seed) {
  const k = new Kit(seed);
  const plate = (cx, cy, cz, R, th, yaw, tilt) => {
    const m = 8, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.6)), top = [], bot = [], c = V(cx, cy, cz);
    for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2, r = R * k.rand(0.6, 1.05); top.push(V(Math.cos(a) * r, th / 2, Math.sin(a) * r).applyQuaternion(q).add(c)); bot.push(V(Math.cos(a) * r * 0.96, -th / 2, Math.sin(a) * r * 0.96).applyQuaternion(q).add(c)); }
    const ct = V(0, th / 2, 0).applyQuaternion(q).add(c), cb = V(0, -th / 2, 0).applyQuaternion(q).add(c);
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      k.o = c;
      k.tri(ct, top[j], top[i], mix(CONC, CONC_D, k.rand(0, 0.25))); k.tri(cb, bot[i], bot[j], CONC_U); k.quad(top[i], top[j], bot[j], bot[i], CONC_D);
      // (bars out of this edge: straight a little way, then bent)
      for (let b = 0; b < 2; b++) if (k.r() < 0.7) {
        const t = k.rand(0.2, 0.8), p = top[i].clone().lerp(top[j], t).lerp(bot[i].clone().lerp(bot[j], t), 0.5), out = p.clone().sub(c).setY(p.y - c.y).normalize();
        k.sweep(k.path(p, out.add(V(0, k.rand(-0.2, 0.5), 0)), 3, k.rand(0.25, 0.5), k.rand(0.4, 1.5)), 0.045, 0.045, 0, RUST, 0, false);
      }
    }
  };
  plate(0, 0.14, 0, k.rand(1.7, 2.2), 0.2, k.rand(0, 6.28), k.rand(-0.06, 0.06));
  plate(k.rand(-0.7, 0.7), 0.5, k.rand(-0.7, 0.7), k.rand(1.0, 1.5), 0.2, k.rand(0, 6.28), k.rand(0.2, 0.5));
  return k.geometry();
}
/** Stairs: a flight with its landing, and the next flight broken off it and lying across, the handrail bent away. */
function _stairs(seed) {
  const k = new Kit(seed);
  const flight = (o, q, steps) => {
    const rise = 0.17, run = 0.29, w = 0.62;
    for (let i = 0; i < steps; i++) k.box(V(0, i * rise + rise / 2, i * run + run / 2).applyQuaternion(q).add(o), V(w, rise / 2, run / 2), q, CONC, CONC_D, CONC_U);
    // (the slab under the steps)
    const a = Math.atan2(rise, run), len = steps * Math.hypot(rise, run), qs = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -a));
    k.box(V(0, steps * rise / 2 - 0.12, steps * run / 2).applyQuaternion(q).add(o), V(w, 0.07, len / 2), qs, CONC_D, CONC_D, CONC_U);
    const top = V(0, steps * rise, steps * run + 0.6).applyQuaternion(q).add(o);
    k.box(top.clone().add(V(0, -0.08, 0).applyQuaternion(q)), V(w + 0.1, 0.08, 0.62), q, CONC, CONC_D, CONC_U);
    // (the rail: up one side, bent off its posts at the top)
    const rail = [];
    for (let i = 0; i <= steps; i += 2) rail.push(V(w, i * rise + 0.55, i * run).applyQuaternion(q).add(o));
    rail.push(rail[rail.length - 1].clone().add(V(k.rand(0.2, 0.6), k.rand(-0.3, 0.2), k.rand(0.2, 0.5))));
    k.sweep(rail, 0.045, 0.045, 0, STEEL, 0, false);
  };
  const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(k.rand(-0.08, 0.05), k.rand(0, 6.28), k.rand(-0.06, 0.06)));
  flight(V(0, 0, 0), q1, 8);
  const q2 = q1.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k.rand(0.5, 0.9), Math.PI + k.rand(-0.5, 0.5), k.rand(0.3, 0.8))));
  flight(V(k.rand(0.9, 1.4), 0.25, k.rand(0.6, 1.6)).applyQuaternion(q1), q2, 5);
  return k.geometry();
}
/** A rooftop water tank: staves and hoops, a cone of a roof, come down with its stand buckled under it. */
function _tank(seed) {
  const k = new Kit(seed), m = 12, R = 0.95, H = 1.7, wood = [0.43, 0.29, 0.18], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(k.rand(1.0, 1.45), k.rand(0, 6.28), k.rand(-0.2, 0.2)));
  const at = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(q).add(V(0, R * 0.95, 0));
  k.o = at(0, 0, 0);
  for (let i = 0; i < m; i++) {
    const a0 = i / m * Math.PI * 2, a1 = (i + 1) / m * Math.PI * 2, c = mix(wood, [0.3, 0.2, 0.13], (i % 3) * 0.3);
    k.quad(at(a0, R, -H / 2), at(a0, R, H / 2), at(a1, R, H / 2), at(a1, R, -H / 2), c);
    k.tri(at(0, 0, H / 2 + 0.5), at(a1, R * 1.06, H / 2), at(a0, R * 1.06, H / 2), mix(STEEL, [0.45, 0.45, 0.46], 0.5));
    k.tri(at(0, 0, -H / 2), at(a0, R, -H / 2), at(a1, R, -H / 2), [0.2, 0.14, 0.1]);
    for (const y of [-H * 0.32, 0, H * 0.32]) k.quad(at(a0, R * 1.03, y - 0.04), at(a0, R * 1.03, y + 0.04), at(a1, R * 1.03, y + 0.04), at(a1, R * 1.03, y - 0.04), STEEL);
  }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; k.sweep(k.path(at(a, R * 0.8, -H / 2), V(Math.cos(a), -0.3, Math.sin(a)).applyQuaternion(q), 4, 0.5, k.rand(0.6, 1.8)), 0.09, 0.09, 0, STEEL, 0, false); }
  return k.geometry();
}
/** A column, snapped at both ends, its cage of bars splayed out of the breaks. */
function _column(seed) {
  const k = new Kit(seed), m = 6, R = 0.36, L = k.rand(2.8, 3.8), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(k.rand(-0.12, 0.12), k.rand(0, 6.28), Math.PI / 2 + k.rand(-0.1, 0.25)));
  const at = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(q).add(V(0, R + 0.05, 0));
  const ends = [[], []];
  for (let i = 0; i < m; i++) { ends[0].push(-L / 2 + k.rand(-0.3, 0.15)); ends[1].push(L / 2 + k.rand(-0.15, 0.3)); }
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, a0 = i / m * Math.PI * 2, a1 = j / m * Math.PI * 2;
    k.o = at(0, 0, 0);
    k.quad(at(a0, R, ends[0][i]), at(a0, R, ends[1][i]), at(a1, R, ends[1][j]), at(a1, R, ends[0][j]), mix(CONC, CONC_D, (i % 2) * 0.5));
    k.tri(at(0, 0, -L / 2 + 0.15), at(a0, R, ends[0][i]), at(a1, R, ends[0][j]), CONC_U); k.tri(at(0, 0, L / 2 - 0.15), at(a1, R, ends[1][j]), at(a0, R, ends[1][i]), CONC_U);
    for (const e of [0, 1]) k.sweep(k.path(at(a0, R * 0.7, ends[e][i]), V(Math.cos(a0) * 0.3, e ? 1 : -1, Math.sin(a0) * 0.3).applyQuaternion(q), 3, k.rand(0.22, 0.4), k.rand(0.3, 1.4)), 0.045, 0.045, 0, RUST, 0, false);
  }
  return k.geometry();
}
const _MAKE = { steel: _steel, slab: _slab, stairs: _stairs, tank: _tank, column: _column };

// ---- the instanced meshes
const _sets = new Map();   // kind -> [{ im, next, count }, ...]
let _mat = null, _scene = null;
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _col = new THREE.Color();
function _ensure(scene) {
  if (!_mat) _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });   // (as rubbleHeap.js: its program)
  if (!_sets.size) HERO_KINDS.forEach((kind, ki) => {
    const list = [];
    for (let v = 0; v < VARIANTS; v++) {
      const im = new THREE.InstancedMesh(_MAKE[kind](1000 + ki * 17 + v * 101), _mat, CAP);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
      im.count = 0; im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.matrixAutoUpdate = false;
      im.userData.heroDebris = kind;
      list.push({ im, next: 0, count: 0, low: new Float32Array(CAP) }); // (low: how far under the street the ground was, each piece)
    }
    _sets.set(kind, list);
  });
  if (_scene !== scene) {
    _scene = scene;
    for (const list of _sets.values()) for (const s of list) { s.next = 0; s.count = 0; s.im.count = 0; scene.add(s.im); }
  }
}
/** One piece of `kind` at (x, y, z), turned by yaw and tipped a little, `scale` times its size (about 4 u across at 1),
 *  shaded toward `tint` (a THREE.Color: the building's stone; null: as made). pick: 0..1, which variant. low: how far over
 *  (+) or under (-) the street the ground lies there. */
export function placeHero(scene, kind, x, y, z, yaw = 0, tip = 0, scale = 1, tint = null, pick = Math.random(), low = 0) {
  if (!scene || !_MAKE[kind]) return false;
  _ensure(scene);
  const list = _sets.get(kind), s = list[Math.min(list.length - 1, Math.floor(pick * list.length))];
  const i = s.next;
  s.next = (s.next + 1) % CAP;
  s.count = Math.min(CAP, s.count + 1);
  _M.compose(_P.set(x, y + low, z), _Q.setFromEuler(_E.set(tip, yaw, tip * 0.5)), _S.setScalar(scale)); s.low[i] = low;
  s.im.setMatrixAt(i, _M);
  s.im.instanceMatrix.needsUpdate = true;
  // (steel stays steel; what is concrete or wood leans to the building's own colour a little)
  _col.setRGB(1, 1, 1);
  if (tint && kind !== 'steel') _col.lerp(tint, 0.22).multiplyScalar(1.15);
  s.im.setColorAt(i, _col);
  s.im.instanceColor.needsUpdate = true;
  s.im.count = s.count;
  return true;
}
/** The ground moves under them where inside(x, z): they go down with it. at(x, z): how far over or under the street it lies. */
export function sinkHero(inside, at) {
  for (const list of _sets.values()) for (const s of list) {
    const m = s.im.instanceMatrix.array; let k = 0;
    for (let i = 0; i < s.count; i++) {
      const o = i * 16, x = m[o + 12], z = m[o + 14]; if (m[o + 5] === 0 && m[o] === 0 || !inside(x, z)) continue;
      const h = at(x, z), d = h - s.low[i]; if (Math.abs(d) < 0.002) continue;
      m[o + 13] += d; s.low[i] = h; k++;
    }
    if (k) s.im.instanceMatrix.needsUpdate = true;
  }
}
/** The pieces for which at(x, z) is true are crushed: gone. Returns how many. */
export function crushHero(at) {
  let n = 0;
  for (const list of _sets.values()) for (const s of list) {
    const m = s.im.instanceMatrix.array; let k = 0;
    for (let i = 0; i < s.count; i++) if (m[i * 16 + 5] !== 0 && at(m[i * 16 + 12], m[i * 16 + 14])) { m.fill(0, i * 16, i * 16 + 15); k++; }
    if (k) { s.im.instanceMatrix.needsUpdate = true; n += k; }
  }
  return n;
}
/** Pieces lying about now, by kind (tests). */
export function heroCounts() { const out = {}; for (const [k, list] of _sets) out[k] = list.reduce((n, s) => n + s.count, 0); return out; }
/** Triangles of each kind's first variant (tests). */
export function heroTris() { const out = {}; for (const k of HERO_KINDS) { const g = _MAKE[k](1000 + HERO_KINDS.indexOf(k) * 17); out[k] = g.attributes.position.count / 3; g.dispose(); } return out; }
/** A new city: nothing lies about. */
export function resetHero() { for (const list of _sets.values()) for (const s of list) { s.next = 0; s.count = 0; s.im.count = 0; } }
/** For the loading screen's warm frame: one of each on `stage`; returns how to take them off. */
export function stageHero(stage) {
  _ensure(stage);
  for (const list of _sets.values()) for (const s of list) { s.im.count = 1; s.im.setMatrixAt(0, _M.identity()); s.im.instanceMatrix.needsUpdate = true; }
  return () => { for (const list of _sets.values()) for (const s of list) { s.im.count = 0; s.count = 0; s.next = 0; if (s.im.parent) s.im.parent.remove(s.im); } _scene = null; };
}
