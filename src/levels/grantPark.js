// Grant Park as it is (Chicago): the ground, the planting and the monuments of Millennium Park, Maggie Daley Park, the
// fountain's court and the playing fields, from the survey (assets/levels/chicago_grantpark.json, made by
// tools/build_grant_park.py from OpenStreetMap) and from photographs. Before it the park was a square grid of paths with
// trees at random. Units: the layout's, .2 u a metre. +X east, -Z north.
//
// Ground: each surface is a set of polygons that overlap no other, merged by material (one draw each). What stands and can be
// knocked down is a building (place) or, if small, a prop that tips over (prop: userData.instance, propFall.js).
import * as THREE from 'three';
import { drape } from '../groundStand.js';
import { PictureLoader } from '../assetCache.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chicagoGround } from './chicagoMaterials.js';

const m = (v) => v * 0.2; // metres
export const hash = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- materials, kept from one city to the next ----
let _mats = null;
export function mats() {
  if (_mats) return _mats;
  const std = (color, roughness = 0.85, metalness = 0.03, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const ground = (kind, r, g, b, name, wear = 0) => {
    const q = chicagoGround(new THREE.MeshStandardMaterial(), kind, wear);
    q.color.setRGB(r, g, b); q.name = name; q.polygonOffset = true; q.polygonOffsetUnits = -3;
    return q;
  };
  _mats = {
    path: ground('pavement', 0.50, 0.475, 0.43, 'park path'),
    plaza: ground('pavement', 0.66, 0.63, 0.57, 'park plaza'),
    pink: ground('pavement', 0.72, 0.47, 0.39, 'park pink granite'),
    bed: ground('grass', 0.50, 0.58, 0.34, 'park planting'),
    meadow: ground('grass', 0.86, 0.82, 0.52, 'park meadow'),
    skin: ground('asphalt', 2.5, 1.38, 0.62, 'park infield clay'),
    hedge: ground('grass', 0.30, 0.42, 0.24, 'park hedge'),
    court: std(0x2e6b4f, 0.92), courtIn: std(0x2f5f93, 0.92), granite: std(0x14171a, 0.14, 0.35), pool: std(0x24484a, 0.12, 0.45),
    leafA: std(0x43612c, 1), leafB: std(0x66793a, 1), straw: std(0xb09a58, 1),
    salvia: std(0x5d479e, 1), rose: std(0xb84a72, 1), blush: std(0xd9a0a4, 1), white: std(0xd6d3c4, 1),
    steel: std(0xd2d8dd, 0.33, 0.74), tube: std(0xaeb4b8, 0.4, 0.55), fir: std(0xa4683a, 0.72), marble: std(0xb27a62, 0.78),
    verdigris: std(0x4f9a86, 0.6, 0.35), bronze: std(0x4a4436, 0.5, 0.55), rust: std(0x5a3a2a, 0.95, 0.2), alu: std(0x9aa0a4, 0.45, 0.6),
    mesh: std(0x59605c, 0.7, 0.4), awning: std(0x2f6b52, 0.85), chrome: std(0xe6eaee, 0.03, 1),
  };
  for (const [k, q] of Object.entries(_mats)) { q.userData.shared = true; if (!q.name) q.name = 'park ' + k; }
  return _mats;
}

// ---- shapes ----
export function geo(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function merged(list) { const o = mergeGeometries(list); for (const q of list) q.dispose(); return o; }

/** Low domes of leaf or flower, [x, z, radius, height] each: one geometry. */
export function tufts(list, sides = 5) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const [x, z, r, h] of list) {
    const v = pos.length / 3, a0 = hash(x, z) * 6.28;
    for (const [k, y] of [[1, 0.02], [0.78, 0.62]]) for (let i = 0; i < sides; i++) {
      const a = a0 + i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), j = 0.8 + 0.4 * hash(x + i, z + y);
      pos.push(x + c * r * k * j, 0.04 + y * h, z + s * r * k * j); nor.push(c * 0.6, 0.8, s * 0.6); uv.push(i / sides, y);
    }
    pos.push(x, 0.04 + h, z); nor.push(0, 1, 0); uv.push(0.5, 1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      idx.push(v + i, v + sides + i, v + j, v + j, v + sides + i, v + sides + j, v + sides + i, v + 2 * sides, v + sides + j);
    }
  }
  return geo(pos, nor, uv, idx);
}

/** Clumps of blades, or of flower spikes, [x, z, radius, height] each: what a prairie bed is seen from the path. */
export function sprays(list, blades = 7, spike = false) {
  const P = [], N = [], U = [], I = [];
  for (const [x, z, r, h] of list) for (let i = 0; i < blades; i++) {
    const a = hash(x + i * 0.37, z) * 6.28 + i * 2.4, q = hash(z, x + i), l = r * (0.25 + q * 0.95), c = Math.cos(a), s = Math.sin(a), bx = x + c * r * 0.2, bz = z + s * r * 0.2, tx = x + c * l, tz = z + s * l, y = 0.04 + h * (0.72 + 0.5 * hash(i, x + z)), w = spike ? 0.021 : 0.017, ym = spike ? y * 0.62 : y * 0.45, k = spike ? 0.75 : 0.4, mx = bx + (tx - bx) * k, mz = bz + (tz - bz) * k, v = P.length / 3;
    P.push(bx, 0.04, bz, mx - s * w, ym, mz + c * w, mx + s * w, ym, mz - c * w, tx, y, tz); for (let j = 0; j < 4; j++) { N.push(c * 0.35, 0.9, s * 0.35); U.push(0.5, 0.5); }
    I.push(v, v + 1, v + 2, v, v + 2, v + 1, v + 1, v + 3, v + 2, v + 1, v + 2, v + 3);
  }
  return geo(P, N, U, I);
}

/** A polygon (with holes) stood up to height h: its walls and its top. */
export function slab(rings, y0, h, polygonGeom) {
  const pos = [], nor = [], uv = [], idx = [];
  rings.forEach((R, k) => {
    let a2 = 0, d = 0;
    for (let i = 0, j = R.length - 1; i < R.length; j = i++) a2 += R[j][0] * R[i][1] - R[i][0] * R[j][1];
    const s = (a2 > 0) === (k === 0) ? 1 : -1;
    for (let i = 0; i < R.length; i++) {
      const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-4) continue;
      const nx = (q[1] - p[1]) / l * s, nz = -(q[0] - p[0]) / l * s, v = pos.length / 3;
      pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y0 + h, q[1], p[0], y0 + h, p[1]);
      for (let n = 0; n < 4; n++) nor.push(nx, 0, nz);
      uv.push(d, 0, d + l, 0, d + l, h, d, h); d += l;
      if (s > 0) idx.push(v, v + 2, v + 1, v, v + 3, v + 2); else idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  });
  return merged([geo(pos, nor, uv, idx), polygonGeom(rings[0], y0 + h, 1, rings.slice(1))]);
}

/** A sheet of metal through a grid of points f(u, v), both its faces (a two-sided material would be a shader of its own). */
function sheet(f, nu, nv) {
  const P = [], uv = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); P.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  const one = (flip) => {
    const g = new THREE.BufferGeometry(), idx = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      if (flip) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  return merged([one(false), one(true)]);
}
const tubeOf = (pts, r, seg, sides = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, sides, false);

/** Bars between points: [[a, b, half width]...]. */
function bars(list) {
  const q = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1), M4 = new THREE.Matrix4();
  return merged(list.map(([a, b, w]) => {
    const d = b.clone().sub(a), l = d.length();
    return new THREE.BoxGeometry(w * 2, l, w * 2).applyMatrix4(M4.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(up, d.normalize()), one));
  }));
}

// ---- what is trodden down ----
/** Many small fixed things (seats, clipped hedges, low walls, flowers) in one mesh, that still go down one by one: a foot or a
 *  blast presses the ones it reaches flat, where they stand. Any geometry, any number of vertices each. */
export class Trodden {
  constructor() { this.by = new Map(); }
  add(mat, geometry, x, z, r = 0.1) { let l = this.by.get(mat); if (!l) this.by.set(mat, l = []); l.push({ g: geometry, x, z, r }); }
  build(scene, world) {
    const CELL = 6, key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL), cells = new Map(), M4 = new THREE.Matrix4();
    let far = 0;
    for (const [mat, list] of this.by) {
      list.sort((a, b) => key(a.x, a.z) - key(b.x, b.z)); // (neighbours together: a footstep is a short run of the buffer)
      const counts = list.map((q) => q.g.attributes.position.count), mesh = new THREE.Mesh(merged(list.map((q) => q.g)), mat);
      mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'park trodden'; mesh.applyMatrix4(M4); scene.add(mesh);
      let at = 0;
      list.forEach((q, i) => {
        const k = key(q.x, q.z), piece = { x: q.x, z: q.z, r: q.r, at, n: counts[i], pos: mesh.geometry.attributes.position };
        at += counts[i]; far = Math.max(far, q.r);
        let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(piece);
      });
    }
    this.by.clear();
    const state = { left: [...cells.values()].reduce((n, c) => n + c.length, 0) };
    world?.fellHooks?.push((x, z, rad) => {
      const R = rad + far, runs = new Map();
      for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
        const c = cells.get(cx * 8192 + cz);
        if (!c) continue;
        for (let i = c.length - 1; i >= 0; i--) {
          const p = c[i];
          if (Math.hypot(p.x - x, p.z - z) > rad + p.r) continue;
          c[i] = c[c.length - 1]; c.pop(); state.left--;
          const A = p.pos.array, jx = (hash(p.x, p.z) - 0.5) * 0.12, jz = (hash(p.z, p.x) - 0.5) * 0.12;
          for (let v = p.at * 3; v < (p.at + p.n) * 3; v += 3) { A[v] += jx; A[v + 1] = 0.068 + Math.max(0, A[v + 1] - 0.05) * 0.12; A[v + 2] += jz; }
          drape(p.pos, p.at, p.n);
          const u = runs.get(p.pos); if (u) { u[0] = Math.min(u[0], p.at); u[1] = Math.max(u[1], p.at + p.n); } else runs.set(p.pos, [p.at, p.at + p.n]);
        }
      }
      for (const [pos, [a, b]] of runs) { pos.addUpdateRange(a * 3, (b - a) * 3); pos.needsUpdate = true; }
    });
    return state;
  }
}

// ---- Cloud Gate ----
/** The Bean: 20 m long, 13 wide, 10 tall, standing on its two ends with a 3.7 m arch between them. Long axis X. */
function beanGeometry(nu, nv) {
  const L = m(20.1) / 2, W = m(12.8) / 2, H = m(10), pos = [], uv = [], idx = [];
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i <= nu; i++) {
    const s = -Math.cos(i / nu * Math.PI), e = Math.abs(s);
    const top = H * (0.44 + 0.56 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.5)), 0.55));
    const end = e > 0.6 ? 1 - Math.sqrt(Math.max(0, 1 - ((e - 0.6) / 0.4) ** 2)) : 0;
    const bot = H * 0.44 * end + m(3.7) * (1 - smooth(0.12, 0.62, e)), w = W * Math.pow(Math.max(0, 1 - Math.pow(e, 2.6)), 0.5);
    for (let j = 0; j <= nv; j++) {
      const a = j / nv * Math.PI * 2, n = Math.sin(a);
      pos.push(s * L, Math.max(0.02, (top + bot) / 2 - (top - bot) / 2 * Math.cos(a)), w * Math.sign(n) * Math.pow(Math.abs(n), 0.86)); uv.push(i / nu, j / nv);
      if (i < nu && j < nv) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // (the seam where the grid closes on itself: one normal for both edges)
  const N = g.attributes.normal, n = V(0, 0, 0), n2 = V(0, 0, 0);
  for (let i = 0; i <= nu; i++) {
    const a = i * (nv + 1), b = a + nv;
    n.fromBufferAttribute(N, a).add(n2.fromBufferAttribute(N, b)).normalize();
    N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z);
  }
  // (which way did it come out? Its crown has to look up)
  if (N.getY(Math.floor(nu / 2) * (nv + 1) + Math.floor(nv / 2)) < 0) {
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i];
  }
  return g;
}

let _mirrored = null; // (the last city's)
/** What it mirrors: the skyline round it, taken once, the first time it is drawn (computers, HIGH). */
function mirrorOnce(mesh, at, material) {
  let done = false;
  mesh.onBeforeRender = (renderer, scene) => {
    if (done) return;
    done = true;
    const auto = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget(), shown = mesh.visible;
    let cube = null, pm = null;
    try {
      cube = new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: false, type: THREE.HalfFloatType });
      const cam = new THREE.CubeCamera(0.3, 1900, cube);
      cam.position.copy(at); mesh.visible = false; renderer.shadowMap.autoUpdate = false;
      cam.update(renderer, scene);
      pm = new THREE.PMREMGenerator(renderer);
      const was = _mirrored; _mirrored = pm.fromCubemap(cube.texture);
      material.envMap = _mirrored.texture; material.needsUpdate = true;
      was?.dispose(); // (the target, not its texture: disposing of that alone left 6 MB on the card with every run)
    } catch (e) { console.info('[grant park] the Bean keeps the sky alone:', e.message); }
    mesh.visible = shown; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(target);
    cube?.dispose(); pm?.dispose();
  };
}

// ---- the glass towers of the Crown Fountain ----
let _crown = null;
function crownMaterials() {
  if (_crown) return _crown;
  const canvas = (f) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d'); if (g) f(g, 128, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const bricks = (g, w, h, line) => {
    g.strokeStyle = line; g.lineWidth = 1;
    for (let y = 0, r = 0; y < h; y += 8, r++) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      for (let x = r % 2 ? 0 : 8; x < w; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); }
    }
  };
  const glass = canvas((g, w, h) => {
    g.fillStyle = '#6f8087'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 256; i++) { g.fillStyle = `rgba(${150 + (i % 60)},${165 + (i % 50)},175,${0.05 + 0.16 * hash(i, 1)})`; g.fillRect((i % 8) * 16, Math.floor(i / 8) * 8, 16, 8); }
    bricks(g, w, h, 'rgba(24,32,38,.5)');
  });
  // (two of the festival's people, filmed close with their eyes shut, seen through the glass bricks: no one in particular)
  const face = (n) => { const t = new PictureLoader().load(`./assets/textures/chicago/crown_face_${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.shared = true; return t; };
  const lit = (t) => {
    const q = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55 });
    q.userData.shared = true; q.userData.snow = 0;
    return q;
  };
  const g = new THREE.MeshStandardMaterial({ map: glass, roughness: 0.22, metalness: 0.45 });
  g.userData.shared = true;
  return (_crown = { glass: g, faces: [lit(face(1)), lit(face(2))] });
}

/** Trees, ground and monuments. c: chicago.js's own helpers and what it is building. */
export function buildGrantPark(c) {
  const { K, scene, world, J, M, lite, high, glb, winter, fest, ring, buildings, grid, animators, addBatch, polygonGeom, ribbon, quadAlong, geom, Massing, pointInPoly, makeParkTree, TREE, clear, ice, names, festItems } = c;
  const P = mats(), G = J.ground, T = J.things, Y = 0.045, pool = winter ? M.water : P.pool; // (the lake's own water has its surf and its shallows)
  const inRing = (x, z, r = 0) => !!ring && (pointInPoly(x, z, ring) || (r > 0 && [[r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => pointInPoly(x + a, z + b, ring))));
  const boundsOf = (R) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of R) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); }
    return b;
  };
  const flat = (list, y, mat, uv = 1) => { for (const p of list) addBatch(polygonGeom(p[0], y, uv, p.slice(1)), mat); };
  const inside = (p, x, z) => pointInPoly(x, z, p[0]) && !p.slice(1).some((h) => pointInPoly(x, z, h));
  /** Points about `step` apart in polygons, jittered; the same ones every time. */
  const scatter = (list, step, f) => {
    for (const p of list) {
      const b = boundsOf(p[0]);
      for (let x = Math.floor(b[0] / step) * step; x < b[2]; x += step) for (let z = Math.floor(b[1] / step) * step; z < b[3]; z += step) {
        const px = x + hash(x, z) * step, pz = z + hash(z, x) * step;
        if (inside(p, px, pz)) f(px, pz);
      }
    }
  };
  /** A building made here: its mesh about its own middle, its front +Z before the turn. */
  const place = (id, x, z, w, d, h, mesh, hp, o = {}) => {
    const b = new K.Building(x, z, w, d, h, { skipWindows: true });
    b._skipBodyIM = true; b.maxHp = b.hp = hp; b.landmarkId = o.landmark || id; if (names.has(b.landmarkId)) b.landmarkName = names.get(b.landmarkId);
    b.pendingGLB = id + ' (procedural)'; b.debrisTint = o.tint || 0xb3ada3;
    if (o.soft) b.crushOnContact = true;
    if (o.uproot) b.uproot = o.uproot; // (it can be pulled up whole, and thrown: city.js nearestStatue)
    if (o.material) b.destructionMaterial = o.material;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
    mesh.position.set(x, 0, z); mesh.rotation.y = o.ry || 0; mesh.name = id; mesh.userData.procedural = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix(); scene.add(mesh); b.customMesh = mesh;
    return b;
  };
  /** Small things in many copies: each tips over when something heavy passes. */
  const prop = (proto, x, z, ry = 0, s = 1) => {
    if (inRing(x, z)) return;
    const g = new THREE.Group();
    for (const [geometry, mat] of proto) { const q = new THREE.Mesh(geometry, mat); q.receiveShadow = true; g.add(q); }
    g.position.set(x, 0, z); g.rotation.y = ry;
    if (s.isVector3) g.scale.copy(s); else g.scale.setScalar(s);
    g.userData.instance = true; g.userData.instanceTile = Infinity; // (one draw a part: they are few, and light)
    scene.add(g);
  };
  const protoOf = (a) => a.build(false).children.map((q) => { q.geometry.userData.noTwin = true; return [q.geometry, q.material]; });

  const trod = new Trodden();

  // ---- ground ----
  flat(J.park, 0.031, M.grass);
  flat(G.path, Y, P.path); flat(G.plaza, Y, P.plaza); flat(G.pink, Y, P.pink); flat(G.bed, Y, P.bed); flat(G.flower, Y, P.bed);
  flat(G.meadow, Y, P.meadow); flat(G.lurie, Y, P.bed); flat(G.seat, Y, P.path); flat(G.court, Y, P.court); flat(G.ballast, Y, M.ballast, 1 / 6);
  flat(G.skin.filter((p) => !inRing(...p[0][0], 1)), Y, P.skin);
  if (T['City Mini Golf']?.poly) flat([[T['City Mini Golf'].poly]], Y - 0.004, M.lawn);
  if (T['Grant Skate Park']?.poly) flat([[T['Grant Skate Park'].poly]], Y + 0.003, P.plaza);
  for (const p of G.water) {
    const b = boundsOf(p[0]), crown = b[0] < -47 && b[1] > -134 && b[3] < -109; // (the Crown Fountain's: a skin of water on black granite)
    addBatch(polygonGeom(p[0], Y + 0.01, 1, p.slice(1)), crown ? (winter ? M.path : P.granite) : pool);
  }
  // the tracks: their bed and two rails
  for (const r of J.rails) {
    addBatch(ribbon(r, -0.24, 0.24, Y + 0.004, 1 / 3), c.decal(M.trackBed, 4), false);
    for (const s of [-1, 1]) addBatch(ribbon(r, s * 0.1435 - 0.022, s * 0.1435 + 0.022, Y + 0.02), M.railSteel, false);
  }
  // (the festival decks them over where its crowds and its stalls stand)
  const onTracks = (x, z) => G.ballast.some((p) => inside(p, x, z));
  for (const it of festItems) {
    if (it.crowdArea) {
      const b = boundsOf(it.crowdArea); let hit = false;
      for (let i = 1; i < 10 && !hit; i++) for (let k = 1; k < 10 && !hit; k++) { const x = b[0] + (b[2] - b[0]) * i / 10, z = b[1] + (b[3] - b[1]) * k / 10; hit = pointInPoly(x, z, it.crowdArea) && onTracks(x, z); }
      if (hit) addBatch(polygonGeom(it.crowdArea, Y + 0.035, 1), P.meadow);
    } else if (it.w && [-1, 0, 1].some((k) => onTracks(it.x + k * it.w / 2, it.z + k * it.d / 2) || onTracks(it.x + k * it.w / 2, it.z))) {
      const w = it.w / 2 + 1.2, d = it.d / 2 + 1.2, cs = Math.cos(it.rot || 0), sn = Math.sin(it.rot || 0);
      addBatch(polygonGeom([[-w, -d], [-w, d], [w, d], [w, -d]].map(([u, v]) => [it.x + cs * u + sn * v, it.z - sn * u + cs * v]), Y + 0.036, 1), P.path);
    }
  }
  // hedges, and the low walls of the terraces
  for (const [h, rings] of J.hedges) if (!inRing(...rings[0][0])) { const b = boundsOf(rings[0]); trod.add(P.hedge, slab(rings, 0.02, h, polygonGeom), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.3); }
  {
    for (const w of J.walls) for (let i = 0; i + 1 < w.length; i++) {
      const [ax, az] = w[i], [bx, bz] = w[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 1.5);
      if (l > 0.1 && !inRing(ax, az)) for (let k = 0; k < n; k++) {
        const at = (t) => V(ax + (bx - ax) * t, 0.07, az + (bz - az) * t), a = at(k / n), b = at((k + 1) / n);
        trod.add(M.concrete, bars([[a, b, 0.05]]), (a.x + b.x) / 2, (a.z + b.z) / 2, l / n / 2);
      }
    }
  }

  // ---- planting ----
  if (glb && !winter) {
    const by = new Map(), k = lite ? 2 : 1;
    const few = new Map(lite ? [[P.leafB, P.leafA], [P.white, P.blush], [P.straw, P.leafA]] : [[P.straw, P.leafB]]); // (a phone: fewer colours, a draw each)
    const put = (mat0, x, z, r, h, wild = false) => { if (clear.fest(x, z)) return; const mat = few.get(mat0) || mat0; const id = wild ? mat.uuid + '~' : mat.uuid; let l = by.get(id); if (!l) by.set(id, l = Object.assign([], { mat, wild })); l.push([x, z, r, h]); };
    scatter(G.bed, 0.62 * k, (x, z) => { const q = hash(x * 3, z), bloom = q > 0.94; put(bloom ? P.blush : q < 0.75 ? P.leafA : P.leafB, x, z, (bloom ? 0.09 : 0.14 + q * 0.13) * k, 0.1 + hash(z, x * 2) * 0.16); });
    scatter(G.flower, 0.3 * k, (x, z) => { const q = hash(x, z * 7); put(q < 0.35 ? P.leafA : [P.rose, P.blush, P.white][((Math.floor(z * 0.8) % 3) + 3) % 3], x, z, (0.1 + q * 0.05) * k, 0.12 + q * 0.05); });
    // Lurie Garden: drifts, not rows, grass and seed heads between them. The salvia runs through it as a river does
    scatter(G.lurie, 0.3 * k, (x, z) => {
      const u = Math.sin(x * 0.55 + Math.sin(z * 0.4) * 1.6) + Math.sin(z * 0.75 + x * 0.3) * 0.7, q = hash(x, z * 5), leaf = hash(z * 3, x) < 0.5;
      const bloom = u > 0.35 ? P.salvia : u > -0.1 ? P.rose : u > -0.8 ? P.white : P.straw;
      put(leaf ? (q < 0.7 ? P.leafA : P.leafB) : bloom, x, z, (leaf ? 0.15 + q * 0.09 : 0.13 + q * 0.08) * k, (leaf ? 0.1 : 0.16) + q * 0.13, true);
    });
    scatter(G.meadow, 0.95 * k, (x, z) => { const q = hash(x, z * 3); put(q < 0.35 ? P.straw : q < 0.7 ? P.leafB : P.leafA, x, z, (0.13 + q * 0.1) * k, 0.1 + q * 0.1, true); });
    const leafy = new Set([P.leafA, P.leafB, P.straw]);
    for (const l of by.values()) for (const q of l) trod.add(l.mat, l.wild ? sprays([q], lite ? 3 : leafy.has(l.mat) ? 7 : 6, !leafy.has(l.mat)) : tufts([q], lite ? 4 : 5), q[0], q[1], q[2]);
  }
  // The trees, each on its own spot. (A phone draws one in seven, a computer below HIGH one in two; bare ones, all twigs, cost several times a tree in leaf: fewer.)
  let trees = 0;
  const most = winter ? (lite ? 420 : high ? (c.ring ? 620 : 700) : 600) : lite ? 700 : high ? (c.ring ? 3700 : 5200) : 2500, share = Math.min(1, most / J.trees.length);
  for (const [x, z] of J.trees) {
    if (x > -32.2 && x < -29 && z < -108 && z > -135) continue; // (under the Nichols Bridgeway: artInstitute.js)
    if ((share < 1 && hash(x * 1.7, z * 2.3) > share) || !clear.tree(x, z)) continue;
    const young = x > 3 && z < -109, s = (young ? 0.3 : 0.6) + hash(z, x * 3) * (young ? 0.22 : 0.3); // (Maggie Daley Park was planted in 2014)
    scene.add(makeParkTree(x, z, s * TREE, winter && hash(x, z) < 0.3)); trees++;
  }

  // ---- the playing fields ----
  const line = [[], [], []];
  const dash = (cx, cz, dx, dz, l, w = 0.045) => quadAlong(line[0], line[1], line[2], cx, cz, dx, dz, l, w, Y + 0.008);
  // 5 m of chain-link behind the plate and 6 m down each line, two benches, two stands of three rows. Home at 0, the field toward +X +Z
  const backstop = (() => {
    const a = new Massing(), f = [], H = 1.0, L = 1.5, o = -0.55, up = (v, y) => V(v.x, y, v.z);
    const c1 = V(o, 0, L), c2 = V(o, 0, o + 0.5), c3 = V(o + 0.5, 0, o), c4 = V(L, 0, o);
    for (const [p, q, n] of [[c1, c2, 4], [c2, c3, 2], [c3, c4, 4]]) {
      for (let i = 0; i <= n; i++) { const s = p.clone().lerp(q, i / n); f.push([s, up(s, H), 0.018]); }
      for (const y of [0.03, 0.25, 0.5, 0.75, H]) f.push([up(p, y), up(q, y), 0.01]);
      for (let i = 0; i < n * 2; i++) f.push([up(p.clone().lerp(q, i / n / 2), 0.02), up(p.clone().lerp(q, (i + 1) / n / 2), H), 0.006]);
    }
    a.add(P.mesh, bars(f), 0, 0, 0);
    for (const s of [0, 1]) {
      const b = (len, h, dep, u, y, v) => a.box(P.alu, s ? len : dep, h, s ? dep : len, s ? u : v, y, s ? v : u);
      b(0.9, 0.02, 0.07, 2.2, 0.09, -0.62);
      for (let r = 0; r < 3; r++) b(1.1, 0.02 + r * 0.09, 0.13, 2.5, 0.05, -0.95 - r * 0.15);
    }
    return protoOf(a);
  })();
  let diamonds = 0;
  for (const [hx, hz, sx, sz] of J.diamonds) {
    if (inRing(hx, hz, 2)) continue;
    diamonds++;
    const B = m(18.3); // (base to base, as softball has it)
    dash(hx + sx * 3.9, hz, 1, 0, 7.6); dash(hx, hz + sz * 3.9, 0, 1, 7.6);
    for (const [a, b] of [[B, 0], [0, B], [B, B]]) dash(hx + sx * a, hz + sz * b, 1, 0, 0.13, 0.13);
    dash(hx, hz, 1, 0, 0.11, 0.11); dash(hx + sx * B * 0.5, hz + sz * B * 0.5, 0.707, -0.707 * sx * sz, 0.16, 0.05);
    for (const s of [-1, 1]) dash(hx + s * 0.13, hz + 0.02, 0, 1, 0.34, 0.022);
    // (turned, not mirrored: a mirrored copy would be inside out)
    if (!clear.fest(hx - sx * 0.3, hz - sz * 0.3)) prop(backstop, hx, hz, sx > 0 ? (sz > 0 ? 0 : Math.PI / 2) : (sz > 0 ? -Math.PI / 2 : Math.PI));
  }
  // tennis and pickleball: the court's blue, its lines, a net, and the high fence round them all
  const net = protoOf(new Massing().box(P.mesh, 2.3, 0.18, 0.02).box(M.whiteLine, 2.3, 0.02, 0.03, 0, 0.18, 0).box(P.mesh, 0.05, 0.22, 0.05, -1.15).box(P.mesh, 0.05, 0.22, 0.05, 1.15));
  const blue = [[], [], []];
  for (const [kind, x, z, r, l, w] of J.courts) {
    const tennis = kind === 't', dx = Math.cos(r), dz = -Math.sin(r), nx = -dz, nz = dx, at = (u, v) => [x + dx * u + nx * v, z + dz * u + nz * v];
    quadAlong(blue[0], blue[1], blue[2], x, z, dx, dz, l, w, Y + 0.004);
    for (const v of [-0.5, 0.5]) { dash(...at(0, v * w), dx, dz, l, 0.026); dash(...at(v * l, 0), nx, nz, w, 0.026); }
    const inn = tennis ? 0.38 : 0.5, box = tennis ? 0.27 : 0.16;
    if (tennis) for (const v of [-inn, inn]) dash(...at(0, v * w), dx, dz, l, 0.022);
    for (const v of [-box, box]) {
      dash(...at(v * l, 0), nx, nz, w * inn * 2, 0.022);
      if (!tennis) dash(...at((v + Math.sign(v) * 0.5) / 2 * l, 0), dx, dz, l * (0.5 - box), 0.022);
    }
    if (tennis) dash(x, z, dx, dz, l * box * 2, 0.022);
    if (!clear.fest(x, z)) prop(net, x, z, r + Math.PI / 2, V(w / 2.2, 1, 1));
  }
  if (blue[0].length) addBatch(geom(...blue), P.courtIn);
  if (line[0].length) addBatch(geom(...line), M.whiteLine);
  {
    const f = [], H = 0.62;
    for (let i = 0; i <= 4; i++) f.push([V(i * 0.5 - 1, 0, 0), V(i * 0.5 - 1, H, 0), 0.014]);
    for (const y of [0.04, 0.2, 0.34, 0.48, H]) f.push([V(-1, y, 0), V(1, y, 0), 0.008]);
    const panel = [[bars(f), P.mesh]]; panel[0][0].userData.noTwin = true;
    for (const [R] of G.court) for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        if (!clear.fest(x, z)) prop(panel, x, z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), V(l / n / 2, 1, 1));
      }
    }
  }

  // ---- Millennium Park ----
  // The Bean, on Grainger Plaza above the rink
  {
    const at = T['Cloud Gate'], mat = P.chrome, mesh = new THREE.Mesh(beanGeometry(lite ? 32 : 56, lite ? 22 : 40), mat), g = new THREE.Group();
    if (!scene.environment) { mat.metalness = 0.55; mat.roughness = 0.25; } // (with nothing to mirror a full metal is black)
    mat.userData.snow = 0; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    place('cloud_gate', at.x, at.z, m(12.8), m(20.1), m(10), g, 170, { uproot: { label: 'THE BEAN', power: 1.4 }, landmark: 'mirrored_sculpture', ry: Math.PI / 2, tint: 0xc8ced4, material: 'metal' });
    if (high && !lite && scene.environment) mirrorOnce(mesh, V(at.x, 1.4, at.z), mat);
    // the balustrade over the rink; the rink itself, a terrace of tables in summer
    for (let z = -156; z < -140.4; z += 1) {
      const g = [new THREE.BoxGeometry(0.1, 0.03, 1).translate(-47.45, 0.175, z + 0.5)];
      for (const d of [0.25, 0.75]) g.push(new THREE.BoxGeometry(0.05, 0.16, 0.05).translate(-47.45, 0.08, z + d));
      trod.add(M.concrete, merged(g), -47.45, z + 0.5, 0.5);
    }
    const rink = T['McCormick Tribune Ice Rink']?.poly;
    if (rink) addBatch(polygonGeom(rink, Y + 0.008), winter && ice ? ice : P.plaza);
    if (rink && !winter) {
      const shades = [M.white, P.awning].map((q) => protoOf(new Massing().cyl(M.white, 0.012, 0.012, 0.46, 4).add(q, new THREE.ConeGeometry(0.34, 0.13, 8), 0, 0.5, 0).cyl(M.white, 0.15, 0.15, 0.02, 8, 0, 0.15, 0)));
      const b = boundsOf(rink);
      for (let x = b[0] + 0.7; x < b[2] - 0.4; x += 1.05) for (let z = b[1] + 0.9; z < b[3] - 0.6; z += 1.15) if (hash(x, z) < 0.72) prop(shades[hash(z, x) < 0.5 ? 0 : 1], x, z, hash(x, z));
    }
  }
  // The Pritzker Pavilion: ribbons of brushed steel round a stage of Douglas fir, its back to Randolph Street, facing south
  {
    const a = new Massing(), S = P.steel, at = T['Jay Pritzker Pavilion'];
    a.box(M.concrete, m(48), m(1.6), m(20), 0, 0, -m(6)); // stage and wings
    a.box(P.fir, m(30), m(16), m(0.6), 0, m(1.6), -m(13)).add(P.fir, new THREE.BoxGeometry(m(32), m(0.6), m(14)), 0, m(17.2), -m(6.5), 0, -0.16);
    a.box(P.tube, m(34), m(18.5), m(9), 0, 0, -m(18));
    for (const s of [-1, 1]) {
      a.add(P.fir, new THREE.BoxGeometry(m(0.6), m(16), m(14)), s * m(15.6), m(9.4), -m(6), s * 0.24);
      a.add(P.tube, new THREE.BoxGeometry(m(21), m(0.5), m(17)), s * m(27), m(6.5), -m(13), 0, 0, s * -0.12);
    }
    for (let i = 0; i < 5; i++) a.box(M.warmLit, m(3), m(0.25), m(0.3), (i - 2) * m(5.5), m(16.4), -m(4));
    // Each ribbon hangs between two curves, its inner edge round the opening and its outer one flung up and out over the seats
    // (four control points each, metres; x to the audience's right, y up, z toward them), and is bowed between them
    const curve = (p) => new THREE.CubicBezierCurve3(...p.map(([x, y, z]) => V(m(x), m(y), m(z))));
    const sail = (inner, outer, bow) => {
      const A = curve(inner), B = curve(outer), a0 = V(0, 0, 0), b0 = V(0, 0, 0);
      a.add(S, sheet((u, v) => { A.getPoint(u, a0); B.getPoint(u, b0); const p = a0.clone().lerp(b0, v), k = Math.sin(v * Math.PI); p.z += m(bow) * k; p.y += m(bow) * 0.35 * k * (0.5 - v); return p; }, 14, 6), 0, 0, 0);
    };
    sail([[-9, 17, 1], [-3, 19, 4], [3, 19, 4], [9, 17, 1]], [[-8, 26, 6], [-2, 29, 13], [5, 31, 13], [10, 26, 6]], 3);
    sail([[-2, 18, 2], [5, 22, 3], [12, 21, 4], [18, 15, 3]], [[-7, 33, 5], [6, 41, 15], [19, 36, 14], [33, 25, 7]], -4);
    sail([[3, 18, 3], [-4, 21, 4], [-12, 20, 3], [-18, 13, 2]], [[4, 29, 9], [-7, 38, 18], [-21, 38, 10], [-31, 28, 2]], -5);
    sail([[16, 17, 3], [20, 14, 6], [22, 8, 6], [17, 2, 4]], [[33, 27, 7], [45, 19, 15], [43, 8, 13], [35, 3, 5]], -4);
    sail([[-16, 16, 3], [-21, 13, 6], [-22, 7, 5], [-17, 2, 4]], [[-32, 29, 3], [-47, 24, 13], [-46, 10, 15], [-37, 4, 7]], -4);
    sail([[20, 10, 0], [30, 8, 5], [40, 9, 7], [50, 13, 0]], [[21, 20, -2], [31, 18, 1], [43, 19, 4], [55, 25, -5]], 3);
    sail([[-20, 9, 0], [-31, 8, 6], [-41, 10, 6], [-49, 15, -1]], [[-20, 21, -2], [-30, 20, 0], [-42, 22, 3], [-54, 28, -6]], 3);
    sail([[18, 2, 3], [28, 1, 8], [39, 2, 9], [47, 5, 3]], [[19, 9, 3], [30, 8, 9], [41, 9, 10], [51, 13, 1]], 2);
    sail([[-18, 2, 3], [-28, 1, 9], [-38, 2, 9], [-46, 6, 2]], [[-19, 9, 4], [-30, 8, 10], [-41, 10, 9], [-50, 14, 0]], 2);
    // and the pipework that holds them up from behind
    const st = [];
    for (const s of [-1, 1]) for (const x of [18, 25, 33, 41]) {
      st.push([V(s * m(x), 0, -m(11)), V(s * m(x + 1), m(20 - (x - 18) * 0.4), m(1)), 0.035], [V(s * m(x), 0, -m(3)), V(s * m(x - 2), m(17 - (x - 18) * 0.35), m(2)), 0.03]);
    }
    for (const x of [-10, 0, 10]) st.push([V(m(x), m(18), -m(16)), V(m(x * 1.2), m(33), m(1)), 0.035]);
    a.add(P.tube, bars(st), 0, 0, 0);
    place('pritzker_pavilion', at.x, at.z - 0.6, m(66), m(26), m(36), a.build(), 420, { landmark: 'pritzker_pavilion', tint: 0xaab0b6, material: 'metal' });

    // four thousand red seats, in rows bent round the stage
    const cx = at.x, cz = at.z - 2.5;
    let pos = [], nor = [], uv = [], idx = [];
    const quad = (p, n) => { const v = pos.length / 3; for (const q of p) { pos.push(...q); nor.push(...n); uv.push(0, 0); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
    for (let r = 4.4; r < 19; r += lite ? 0.62 : 0.36) {
      const da = 0.34 / r;
      for (let A = 0.35; A < Math.PI - 0.35; A += da) {
        const x = cx + Math.cos(A + da / 2) * r, z = cz + Math.sin(A + da / 2) * r;
        if (!G.seat.some((p) => inside(p, x, z))) continue;
        const q = (t, rr, y) => [cx + Math.cos(t) * rr, y, cz + Math.sin(t) * rr], b = A + da * 0.9, y0 = 0.055, nx = Math.cos(A), nz = Math.sin(A);
        quad([q(A, r + 0.11, 0.12), q(b, r + 0.11, 0.12), q(b, r, 0.12), q(A, r, 0.12)], [0, 1, 0]);
        quad([q(A, r + 0.12, y0), q(A, r + 0.13, 0.25), q(b, r + 0.13, 0.25), q(b, r + 0.12, y0)], [nx, 0, nz]);
        quad([q(b, r + 0.11, y0), q(b, r + 0.12, 0.25), q(A, r + 0.12, 0.25), q(A, r + 0.11, y0)], [-nx, 0, -nz]);
        trod.add(M.red, geo(pos, nor, uv, idx), x, z, 0.15); pos = []; nor = []; uv = []; idx = [];
      }
    }

    // The trellis over the Great Lawn: arcs from pylon to pylon that carry the loudspeakers, in two bays that come down one after the other
    const west = J.pylons.filter((p) => p[0] < -20).sort((p, q) => q[1] - p[1]), east = J.pylons.filter((p) => p[0] > -20).sort((p, q) => q[1] - p[1]);
    const n = Math.min(west.length, east.length), zs = J.pylons.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), xc = -18.8;
    const bay = [0, 1].map(() => ({ tubes: [], posts: [], speakers: [], edge: [] }));
    const bayOf = (z) => bay[z1 - z < (z1 - z0) / 2 ? 0 : 1];
    const arc = (p, q) => {
      const span = Math.hypot(p[0] - q[0], p[1] - q[1]), rise = Math.min(m(14.5), span * 0.17), B = bayOf((p[1] + q[1]) / 2), pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(p[0] + (q[0] - p[0]) * t, m(4.4) + rise * Math.pow(4 * t * (1 - t), 0.8), p[1] + (q[1] - p[1]) * t)); }
      B.tubes.push(tubeOf(pts, 0.05, lite ? 10 : 18, 4));
      for (const t of [2, 4, 6]) B.speakers.push([V(pts[t].x, pts[t].y - 0.28, pts[t].z), V(pts[t].x, pts[t].y - 0.1, pts[t].z), 0.06]);
    };
    for (let i = 0; i < n; i++) for (const k of [2, 5]) if (i + k < n) { arc(west[i], east[i + k]); arc(east[i], west[i + k]); }
    for (const side of [west, east]) for (let i = 0; i + 1 < side.length; i++) bayOf((side[i][1] + side[i + 1][1]) / 2).edge.push([V(side[i][0], m(4.4), side[i][1]), V(side[i + 1][0], m(4.4), side[i + 1][1]), 0.022]);
    for (const p of J.pylons) bayOf(p[1]).posts.push(new THREE.CylinderGeometry(0.15, 0.17, m(4.5), 8).translate(p[0], m(2.25), p[1]));
    bay.forEach((B, k) => {
      if (!B.tubes.length) return;
      const zc = z1 - (k + 0.5) * (z1 - z0) / 2, g = new Massing().add(P.tube, merged(B.tubes), -xc, 0, -zc);
      if (B.posts.length) g.add(P.tube, merged(B.posts), -xc, 0, -zc);
      if (B.speakers.length) g.add(M.blackSteel, bars(B.speakers), -xc, 0, -zc);
      if (B.edge.length) g.add(P.tube, bars(B.edge), -xc, 0, -zc);
      place('pritzker_trellis', xc, zc, m(94), (z1 - z0) / 2, m(18), g.build(), 40, { soft: true, tint: 0xaeb4b8, material: 'metal' });
    });
  }
  // The Harris Theater behind it, white, and the four dark cubes of the Exelon Pavilions
  {
    const at = T['Joan W. and Irving B. Harris Theater for Music and Dance'], h = m(12);
    const a = new Massing().box(M.white, 5.4, h, 7.6).box(M.darkGlass, 4.6, h * 0.7, 0.06, 0, h * 0.18, -3.82).box(M.white, 5.0, 0.35, 3.2, 0, h, 1.4);
    for (let i = 0; i < 5; i++) a.add(M.white, new THREE.CylinderGeometry(0.34, 0.34, 4.8, 8), 0, h + 0.35, 0.1 + i * 0.64, 0, 0, Math.PI / 2); // (the tent on its roof)
    if (at) place('harris_theater', at.x, at.z - 1.6, 5.4, 7.6, h + 0.6, a.build(), 170);
  }
  for (const [n, h] of [['Southwest Exelon Pavilion', 5.6], ['Southeast Exelon Pavilion', 5.6], ['Northeast Exelon Pavilion', 9], ['Northwest Exelon Pavilion / Millennium Park Information Center', 9]]) {
    const at = T[n];
    if (!at?.poly) continue;
    const b = boundsOf(at.poly), w = Math.max(1, Math.min(3.4, b[2] - b[0])), south = /^South/.test(n), d = south ? 1.7 : Math.max(1, Math.min(3, b[3] - b[1])), zc = south ? -113.75 : at.z, a = new Massing().box(M.darkGlass, w, m(h), d);
    for (const x of [-0.5, -0.17, 0.17, 0.5]) for (const s of [-1, 1]) a.box(M.darkGlass, 0.06, m(h), 0.03, x * w * 0.98, 0, s * d / 2);
    a.box(M.darkGlass, w + 0.08, 0.05, d + 0.08, 0, m(h), 0);
    place('exelon_pavilion', at.x, zc, w, d, m(h), a.build(), 45, { soft: true, tint: 0x2a3036 });
  }
  // The Crown Fountain: two towers of glass brick, faces on them, at either end of a sheet of black granite
  {
    const C = crownMaterials(), at = T['Crown Fountain'], w = m(7), d = m(4.9), h = m(15.24);
    for (const k of [0, 1]) {
      const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), C.glass);
      body.castShadow = body.receiveShadow = true;
      g.add(body, new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.97).translate(0, h * 0.5, d / 2 + 0.012), C.faces[k]));
      if (!winter) { const jet = new THREE.Mesh(tubeOf([V(0, h * 0.255, d / 2), V(0, h * 0.25, d / 2 + 0.35), V(0, h * 0.14, d / 2 + 0.62), V(0, 0.06, d / 2 + 0.74)], 0.045, 8, 5), M.fountainWater); jet.userData.stays = true; g.add(jet); }
      place('crown_fountain', at.x + k * 0.12, at.z + k * 10.25, w, d, h, g, 90, { uproot: { label: 'VIDEO TOWER', power: 1.1 }, landmark: 'crown_fountain', ry: k ? Math.PI : 0, tint: 0x6a747a });
    }
  }
  // The Millennium Monument in Wrigley Square: a half ring of paired Doric columns
  {
    const at = T['Millennium Monument'], a = new Massing(), R = m(11.5), H = m(12), N = 12;
    for (let i = 0; i < N; i++) {
      const A = (i + 0.5) / N * Math.PI;
      for (const r of [R - 0.16, R + 0.16]) { const x = Math.cos(A) * r, z = -Math.sin(A) * r; a.cyl(M.limestone, 0.075, 0.095, H * 0.74, 8, x, H * 0.12, z).box(M.limestone, 0.22, 0.05, 0.22, x, H * 0.86 - 0.05, z, A); }
    }
    const band = (y, h2, r0, r1) => {
      const sh = new THREE.Shape(); sh.absarc(0, 0, r1, 0, Math.PI, false); sh.absarc(0, 0, r0, Math.PI, 0, true);
      const e = new THREE.ExtrudeGeometry(sh, { depth: h2, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2);
      if (!e.index) e.setIndex([...Array(e.attributes.position.count).keys()]);
      e.clearGroups(); a.add(M.limestone, e, 0, y, 0);
    };
    band(0, H * 0.12, R - 0.32, R + 0.32); band(H * 0.86, H * 0.14, R - 0.27, R + 0.27);
    place('millennium_monument', at.x, at.z + 0.55, R * 2 + 0.6, R + 0.6, H, a.build(), 80);
  }
  // The arch of the old Stock Exchange, and the columns of the old Federal Building in the Cancer Survivors' Garden
  {
    const at = T['Chicago Stock Exchange Arch'], a = new Massing(), q = M.terracotta;
    for (const s of [-1, 1]) a.box(q, 0.42, 1.0, 0.5, s * 0.92).box(q, 0.4, 1.0, 0.5, s * 1.15, 0.95);
    a.add(q, new THREE.TorusGeometry(0.88, 0.24, 6, 14, Math.PI), 0, 1.0, 0).box(q, 2.7, 0.3, 0.5, 0, 1.95);
    if (at) place('stock_exchange_arch', at.x, at.z, 2.7, 0.6, 2.25, a.build(), 45, { ry: Math.PI / 4, soft: true });
    const col = protoOf(new Massing().box(M.limestone, 0.42, 0.24, 0.42).cyl(M.limestone, 0.12, 0.15, 1.7, 10, 0, 0.24).cyl(M.limestone, 0.22, 0.13, 0.22, 8, 0, 1.94).box(M.limestone, 0.44, 0.06, 0.44, 0, 2.16));
    for (const [x, z] of [[50.55, -165.4], [58.85, -165.6]]) prop(col, x, z);
  }

  // ---- Buckingham Fountain ----
  {
    const at = T['Buckingham Fountain'], g = new THREE.Group(), wet = new THREE.Group(), a = new Massing(), R = [m(15.7), m(9.2), m(3.9)], top = [m(2.5), m(4.7), m(7.6)];
    const still2 = winter && ice ? ice : pool, rel = at.poly.map(([x, z]) => [x - at.x, z - at.z]);
    const grow = (k) => rel.map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x * (1 + k / l), z * (1 + k / l)]; });
    // the pool: a cross of four half rounds, its coping pink granite, a ring of grass outside it
    // (the pool is dug in the ground and stays, whatever becomes of the basins in it; its coping breaks a length at a time)
    addBatch(polygonGeom(grow(-0.05).map(([x, z]) => [x + at.x, z + at.z]), 0.11), still2);
    { const O = grow(0.16), I = grow(-0.16); for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length, R4 = [O[i], O[j], I[j], I[i]].map(([x, z]) => [x + at.x, z + at.z]), cx = (R4[0][0] + R4[2][0]) / 2, cz = (R4[0][1] + R4[2][1]) / 2; trod.add(P.marble, slab([R4], 0, 0.17, polygonGeom), cx, cz, Math.hypot(O[j][0] - O[i][0], O[j][1] - O[i][1]) / 2); } }
    const surfaces = [];
    // three basins, each on a carved drum, lobed; the lip overhangs
    R.forEach((r, i) => {
      const y0 = i ? top[i - 1] - 0.06 : 0, y1 = top[i], n = [24, 20, 12][i], hh = y1 - y0;
      const profile = [[r * 0.95, y0], [r * 0.9, y0 + hh * 0.3], [r * 0.93, y0 + hh * 0.7], [r * 1.02, y1 - 0.08], [r * 1.02, y1], [r * 0.93, y1], [r * 0.9, y1 - 0.05], [0.001, y1 - 0.05]];
      a.add(P.marble, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 40), 0, 0, 0);
      for (let k = 0; k < n; k++) { const A = (k + 0.5) / n * 6.2832, big = k % 2 === 0; a.box(P.marble, big ? 0.3 : 0.16, hh * (big ? 1.12 : 0.6), big ? 0.2 : 0.12, Math.sin(A) * r * 0.97, y0, Math.cos(A) * r * 0.97, A); }
      surfaces.push(new THREE.CircleGeometry(r * 0.92, 32).rotateX(-Math.PI / 2).translate(0, y1 - 0.03, 0));
    });
    { const w = new THREE.Mesh(merged(surfaces), still2); w.receiveShadow = true; wet.add(w); }
    // four pairs of bronze sea horses, green with age, one pair for each state on the lake
    const parts = [
      tubeOf([V(-0.95, 0.16, 0.1), V(-0.7, 0.34, -0.12), V(-0.42, 0.14, 0.05), V(-0.1, 0.26, 0), V(0.2, 0.34, 0), V(0.36, 0.62, 0), V(0.5, 0.74, 0)], 0.13, 16, 7),
      new THREE.SphereGeometry(0.21, 9, 7).scale(1.25, 1, 0.9).translate(0.12, 0.3, 0), new THREE.ConeGeometry(0.1, 0.3, 7).rotateZ(-1.9).translate(0.62, 0.7, 0),
      new THREE.ConeGeometry(0.17, 0.42, 5).scale(1, 1, 0.3).rotateZ(1.2).translate(-1.05, 0.26, 0.12), new THREE.BoxGeometry(0.42, 0.24, 0.04).rotateZ(0.9).translate(0.18, 0.62, 0),
    ];
    for (const s of [-1, 1]) parts.push(new THREE.BoxGeometry(0.34, 0.09, 0.08).rotateZ(-0.5).translate(0.42, 0.26, s * 0.13));
    const horse = merged(parts);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const A = Math.PI / 4 + k * Math.PI / 2 + s * 0.115; a.add(P.verdigris, horse.clone(), Math.cos(A) * 5.1, 0.02, Math.sin(A) * 5.1, -A + s * 0.5, 0, 0, 1.15, 1.15, 1.15); }
    horse.dispose();
    for (const q of a.build().children.slice()) g.add(q);
    // the water: a plume of jets over the top bowl, sheets off the lips, arcs in from the pool
    const jets = [];
    if (!winter) {
      const add = (geometry, base, ph, wob = 0.15) => { const q = new THREE.Mesh(geometry, M.fountainWater); wet.add(q); jets.push({ q, base, ph, wob }); return q; };
      const falls = []; // (off the lips, in streaks: the marble shows between them)
      R.forEach((r, i) => {
        const y0 = i ? top[i - 1] - 0.04 : 0.1, hh = top[i] - y0, n = [44, 30, 14][i];
        for (let k = 0; k < n; k++) { const A = k / n * 6.2832; falls.push(new THREE.CylinderGeometry(0.025, 0.05, hh, 4, 1, true).translate(Math.sin(A) * r * 1.06, y0 + hh / 2, Math.cos(A) * r * 1.06)); }
      });
      const jet = new THREE.CylinderGeometry(0.03, 0.12, 1, 7, 1, true).translate(0, 0.5, 0);
      // (the great jet: 150 ft up, thick at its foot, its spray falling back round it)
      add(merged([new THREE.CylinderGeometry(0.085, 0.2, 1, 9, 1, true).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.02, 0.17, 0.09, 8, 1, true).translate(0, 1.03, 0), jet.clone().scale(3.4, 0.36, 3.4), jet.clone().scale(2.4, 0.62, 2.4)]), m(43), 0, 0.09).position.y = top[2];
      const small = [];
      for (let k = 0; k < 14; k++) { const A = k / 14 * 6.2832; small.push(jet.clone().scale(1.3, m(8 + (k % 3) * 3), 1.3).translate(Math.cos(A) * 0.42, 0, Math.sin(A) * 0.42)); }
      add(merged(small), 1, 0.9).position.y = top[2];
      const l = [], arcs = (n, r0, y0, r1, y1, hi, rad, ph) => {
        for (let k = 0; k < n; k++) { const A = (k + ph) / n * 6.2832, p = (r, y) => V(Math.cos(A) * r, y, Math.sin(A) * r); l.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p(r0, y0), p((r0 + r1) / 2, hi), p(r1, y1)), 8, rad, 4, false)); }
      };
      arcs(16, 1.0, top[2], R[1] * 1.12, top[1], top[2] + 1.0, 0.022, 0); arcs(24, R[1], top[1], R[0] * 1.12, top[0], top[1] + 0.9, 0.022, 0.5); arcs(24, 5.9, 0.12, R[0] * 0.9, top[0], 2.3, 0.026, 0.25);
      // (and from the pool, a fan of spray by each pair of sea horses)
      if (!lite) for (let k = 0; k < 4; k++) { const A = k * Math.PI / 2 + Math.PI / 4, cx = Math.cos(A) * 4.3, cz = Math.sin(A) * 4.3; for (let i = 0; i < 6; i++) { const t = (i - 2.5) * 0.3, tx = -Math.sin(A) * t, tz = Math.cos(A) * t, h = 0.95 - Math.abs(t) * 0.45; l.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(cx, 0.12, cz), V(cx + tx * 0.7, h * 1.7, cz + tz * 0.7), V(cx + tx * 1.5, 0.12, cz + tz * 1.5)), 8, 0.03, 4, false)); } }
      add(merged([...l, ...falls]), 1, 2, 0.05);
    }
    const b = place('buckingham_fountain', at.x, at.z, R[0] * 2, R[0] * 2, top[2], g, 160, { landmark: 'buckingham_fountain', tint: 0xb27a62 });
    // The water is no part of the stone: it fails as the fountain is broken (the high jet sinks, then the arcs stop), and is off when it is down
    wet.position.set(at.x, 0, at.z); wet.name = 'Buckingham Fountain water'; scene.add(wet);
    animators.push({ update(dt, time) { const k = b.destroyed ? 0 : b.hp / b.maxHp; wet.visible = k > 0; if (k > 0) for (const [i, j] of jets.entries()) { j.q.visible = i === 0 || k > (i === 1 ? 0.35 : 0.6); if (i === 0) { j.q.scale.y = j.base * (0.12 + 0.88 * k) * (1 - j.wob + j.wob * Math.sin(time * 1.6 + j.ph)); j.q.updateMatrix(); continue; } j.q.scale.y = j.base * (1 - j.wob + j.wob * Math.sin(time * 1.6 + j.ph)); j.q.updateMatrix(); } } });
    // the four little pavilions at its corners
    for (const n of ['Fountain Cafe', 'Bobtail Ice Cream & Coffee', 'Buckingham North Comfort Station', 'Buckingham South Comfort Station']) {
      if (lite || !T[n] || clear.fest(T[n].x, T[n].z)) continue;
      const hut = new Massing().box(M.limestone, 1.9, 0.62, 1.2).box(P.awning, 1.3, 0.34, 1.24, 0, 0.12).add(P.awning, new THREE.ConeGeometry(1.45, 0.5, 4).rotateY(Math.PI / 4), 0, 0.87, 0, 0, 0, 0, 1.12, 1, 0.76);
      place('fountain_pavilion', T[n].x, T[n].z, 2, 1.3, 1.1, hut.build(), 25, { soft: true });
    }
  }

  // ---- statues ----
  /** A rider on a horse, facing +X, on a plinth w x h x d. */
  const horseman = (raise, w, h, d) => {
    const a = new Massing(), q = P.bronze, leg = (x, y, z, r0, r1, l, rz) => a.add(q, new THREE.CylinderGeometry(r0, r1, l, 6), x, y + h, z, 0, 0, rz);
    a.add(q, new THREE.SphereGeometry(0.24, 9, 7), 0, 0.62 + h, 0, 0, 0, 0, 1.75, 0.95, 0.8).add(q, tubeOf([V(0.3, 0.68, 0), V(0.46, 0.9, 0), V(0.56, 1.08, 0)], 0.1, 5, 6), 0, h, 0);
    a.add(q, new THREE.ConeGeometry(0.08, 0.32, 6), 0.68, 1.02 + h, 0, 0, 0, -2.0).add(q, tubeOf([V(-0.4, 0.7, 0), V(-0.56, 0.62, 0), V(-0.6, 0.36, 0)], 0.045, 5, 5), 0, h, 0);
    for (const [x, s, k] of [[0.3, 1, 0.3], [0.28, -1, -0.12], [-0.3, 1, -0.2], [-0.28, -1, 0.14]]) leg(x + k * 0.25, 0.28, s * 0.1, 0.06, 0.035, 0.56, k);
    leg(0, 1.02, 0, 0.13, 0.09, 0.42, 0); a.add(q, new THREE.SphereGeometry(0.075, 7, 6), 0.02, 1.32 + h, 0);
    for (const s of [-1, 1]) leg(0.05, 0.72, s * 0.2, 0.05, 0.035, 0.44, 0.35);
    leg(0.14, 1.2, 0.14, 0.035, 0.028, 0.42, raise ? -0.9 : -1.4); leg(-0.1, 1.2, -0.14, 0.035, 0.028, 0.42, 0.9);
    return a.box(M.limestone, w, h, d).box(M.limestone, w + 0.16, h * 0.18, d + 0.16).box(M.limestone, w + 0.1, 0.05, d + 0.1, 0, h - 0.05).build();
  };
  for (const [n, r] of [['Equestrian Indians (The Bowman)', 0], ['Equestrian Indians (The Spearman)', 1]]) {
    if (T[n]) place('congress_horseman', T[n].x, T[n].z, 1.5, 0.8, 2.45, horseman(r, 1.35, 1.05, 0.62), 40, { ry: Math.PI, soft: true, tint: 0x6a6252 });
  }
  {
    const at = T['John Alexander Logan Monument']; // (on its mound)
    if (at) {
      addBatch(new THREE.SphereGeometry(1, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(3.1, 0.75, 3.1).translate(at.x, 0.02, at.z), M.grass);
      place('logan_monument', at.x, at.z, 1.4, 0.8, 2.8, horseman(1, 1.2, 1.35, 0.6), 40, { ry: Math.PI / 2, soft: true, tint: 0x6a6252 });
    }
  }
  {
    const at = T['Abraham Lincoln: The Head of State'], q = P.bronze; // (in his chair)
    const a = new Massing().box(M.limestone, 0.9, 0.36, 0.9).box(q, 0.36, 0.3, 0.34, 0, 0.36).box(q, 0.4, 0.34, 0.06, 0, 0.6, -0.17)
      .add(q, new THREE.CylinderGeometry(0.1, 0.13, 0.32, 7), 0, 0.82, 0).add(q, new THREE.SphereGeometry(0.07, 7, 6), 0, 1.06, 0.01);
    for (const s of [-1, 1]) a.box(q, 0.09, 0.26, 0.1, s * 0.09, 0.36, 0.22).box(M.limestone, 0.09, 1.4, 0.09, s * 1.5, 0, 0.2);
    if (at && !clear.fest(at.x, at.z)) prop(protoOf(a), at.x, at.z);
  }
  // Agora: a hundred and six headless walkers of rusted iron
  {
    const at = T.Agora, walk = protoOf(new Massing().add(P.rust, new THREE.CylinderGeometry(0.075, 0.06, 0.32, 6), 0, 0.4, 0).box(P.rust, 0.05, 0.27, 0.06, -0.035, 0, 0.05).box(P.rust, 0.05, 0.27, 0.06, 0.035, 0, -0.05));
    for (let i = 0, n = 0; at && i < 400 && n < (lite ? 50 : 106); i++) {
      const x = at.x + (hash(i, 3) - 0.5) * 7.5, z = at.z + (hash(5, i) - 0.5) * 15;
      if (clear.fest(x, z)) continue;
      prop(walk, x, z, Math.round(hash(i, i) * 6) + hash(i, 9) * 0.5, 0.95 + hash(9, i) * 0.12); n++;
    }
  }
  // The Petrillo Music Shell, white, in the corner of Butler Field
  {
    const at = T['James C. Petrillo Music Shell'], w = 5.6, d = 2.8, h = 2.1;
    const a = new Massing().box(M.concrete, w, 0.26, d).box(M.white, w, h, 0.12, 0, 0, -d / 2 + 0.06).box(P.alu, w * 0.82, h * 0.62, 0.05, 0, 0.3, -d / 2 + 0.3).add(M.white, new THREE.BoxGeometry(w + 0.3, 0.14, d + 0.5), 0, h, 0.12, 0, -0.07);
    for (const s of [-1, 1]) a.add(M.white, new THREE.BoxGeometry(0.12, h, d), s * w / 2, h / 2, 0, s * 0.1);
    for (let i = 0; i < 3; i++) a.add(M.white, new THREE.BoxGeometry(w * 0.9, 0.05, 0.5), 0, h * (0.72 + i * 0.08), -0.7 + i * 0.6, 0, 0.35);
    if (at && !clear.fest(at.x, at.z)) place('petrillo_shell', at.x, at.z, 4.4, 4.4, h + 0.1, a.build(), 90, { ry: Math.PI * 0.75 });
  }
  // ramps and boxes of the skate park
  {
    const at = T['Grant Skate Park'];
    if (at?.poly) {
      const b = boundsOf(at.poly);
      for (let i = 0; i < 16; i++) {
        const x = b[0] + 1 + hash(i, 2) * (b[2] - b[0] - 2), z = b[1] + 1.5 + hash(3, i) * (b[3] - b[1] - 3), h = 0.08 + 0.05 * (i % 4);
        if (!pointInPoly(x, z, at.poly) || clear.fest(x, z)) continue;
        const g = i % 3 ? new THREE.BoxGeometry(0.9, h, 0.3).translate(0, h / 2, 0) : new THREE.CylinderGeometry(0.02, 0.6, 0.24, 4).translate(0, 0.12, 0);
        trod.add(M.concrete, g.rotateY(hash(i, 7) * 3).translate(x, 0, z), x, z, 0.45);
      }
    }
  }

  // Congress Plaza: beds of flowers in stone kerbs either side of the way between the horsemen, and benches along them
  if (T['Equestrian Indians (The Bowman)'] && T['Equestrian Indians (The Spearman)']) {
    const A = T['Equestrian Indians (The Bowman)'], B = T['Equestrian Indians (The Spearman)'], x0 = Math.max(A.x, B.x), zm = [A.z, B.z];
    const free = (x, z) => !clear.fest(x, z) && !c.cuts?.has(x, z);
    for (const z of zm) for (let i = 0; i < 4; i++) {
      const x = x0 + 2.6 + i * 2.3; if (![-0.9, 0, 0.9].every((o) => free(x + o, z - 0.5) && free(x + o, z + 0.5))) continue;
      for (const [w, d, ox, oz] of [[1.8, 0.1, 0, -0.45], [1.8, 0.1, 0, 0.45], [0.1, 0.8, -0.85, 0], [0.1, 0.8, 0.85, 0]]) trod.add(M.limestone, new THREE.BoxGeometry(w, 0.13, d).translate(x + ox, 0.1, z + oz), x + ox, z + oz, w / 2);
      const n = lite ? 4 : 14; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n * 1.5 - 0.75, v = (hash(x + k, z) - 0.5) * 0.56, m = winter ? P.leafA : k % 3 ? [P.rose, P.salvia, P.white, P.blush][i % 4] : P.leafA; trod.add(lite ? P.leafA : m, tufts([[x + u, z + v, 0.13, 0.14 + hash(z, k) * 0.08]], lite ? 4 : 5), x + u, z + v, 0.13); }
    }
  }
  c.small?.(trod);
  const trodden = trod.build(scene, world);
  if (world) world.grantPark = { trees, diamonds, courts: J.courts.length, hedges: J.hedges.length, fest: !!fest, trodden };
}
