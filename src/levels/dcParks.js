// The ground of Washington's parks, squares and gardens as surveyed (assets/levels/dc_parks.json, made by tools/build_dc_parks.py from
// OpenStreetMap and the District's own data), and what stands on it by the hundred: hedges, walls, fences, benches, lamps, bollards, beds.
// Units: .2 u a metre. +X east, -Z north. What is one of a kind is in dcMonuments.js and dcSquares.js.
//
// Ground: grass below, and over it surfaces that overlap no other, each kind one draw. What is small is trodden flat (Trodden) or
// tips over (userData.instance, propFall.js).
import * as THREE from 'three';
import { dcGround } from './dcMaterials.js';
import { Trodden, slab, geo, hash } from './grantPark.js';
import { Mason, material, smooth } from './dcMason.js';
import { isMobile } from '../quality.js';

export const PARKS_URL = './assets/levels/dc_parks.json';
export const Y = 0.045; // (over the pavements' .041, under the carriageways' .05)

// ---- materials, kept from one run to the next ----
let _G = null;
/** A small picture drawn on a canvas, laid by the ground's own shader (world position, chiTile units a repeat). */
function picture(size, f) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'); f(g, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.shared = true; return t;
}
/** A bed in bloom from above: low leaves of many greens, and drifts of flowers through them. */
const planted = (g, n) => {
  g.fillStyle = '#2a3318'; g.fillRect(0, 0, n, n); const at = (x, y, f) => { for (const u of [-n, 0, n]) for (const v of [-n, 0, n]) if (x + u > -16 && x + u < n + 16 && y + v > -16 && y + v < n + 16) f(x + u, y + v); }; // (it repeats without a seam)
  for (let i = 0; i < 2600; i++) { const x = hash(i, 1) * n, y = hash(i, 2) * n, t = hash(i, 3) * 6.283, l = 5 + hash(i, 4) * 6, k = 0.55 + hash(i, 5) * 0.75; g.fillStyle = `rgb(${72 * k + hash(i, 6) * 26 | 0},${98 * k + 8 | 0},${40 * k | 0})`; at(x, y, (a, b) => { g.save(); g.translate(a, b); g.rotate(t); g.beginPath(); g.ellipse(0, 0, l, l * 0.4, 0, 0, 7); g.fill(); g.restore(); }); }
  const C = [['#d9d4c6', '#efece2'], ['#b23a58', '#cf6d86'], ['#cfa02e', '#e3c35c'], ['#5d549c', '#8279bd'], ['#c25c3a', '#d98a62'], ['#d9d4c6', '#c98aa6']];
  for (let d = 0; d < 17; d++) { const X = hash(d, 11) * n, Y = hash(d, 12) * n, R = n * (0.07 + 0.07 * hash(d, 13)), e = 0.45 + hash(d, 14) * 0.5, t = hash(d, 15) * 3.14, c = C[d % C.length]; for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = R * Math.sqrt((i + 0.5) / 90) * (0.85 + 0.3 * hash(i, d)), u = Math.cos(a) * r, v = Math.sin(a) * r * e; g.fillStyle = c[i % 3 ? 0 : 1]; at(X + u * Math.cos(t) - v * Math.sin(t), Y + u * Math.sin(t) + v * Math.cos(t), (p, q) => { g.beginPath(); g.arc(p, q, 2.2 + hash(d, i) * 1.8, 0, 7); g.fill(); }); } }
};
/** Bricks (or setts) in running bond: c the brick, j the joint, nx by ny of them to the picture. */
const bond = (c, j, nx, ny, vary = 0.16) => (g, n) => {
  g.fillStyle = j; g.fillRect(0, 0, n, n); const w = n / nx, h = n / ny, [r, k, b] = c;
  for (let y = 0; y < ny; y++) for (let x = -1; x <= nx; x++) { const q = 1 - vary / 2 + vary * hash((x + nx) % nx + y * 7, y); g.fillStyle = `rgb(${r * q | 0},${k * q | 0},${b * q | 0})`; g.fillRect((x + (y % 2) * 0.5) * w + 0.8, y * h + 0.8, w - 1.6, h - 1.6); }
};
export function grounds(M, D) {
  if (_G) return _G;
  const q = (kind, r, g, b, name, wear = 0) => { const m = dcGround(new THREE.MeshStandardMaterial(), kind, wear); m.color.setRGB(r, g, b); m.name = 'dc ' + name; m.polygonOffset = true; m.polygonOffsetUnits = -3; m.userData.shared = true; return m; };
  const std = (c, roughness = 0.9, metalness = 0.03) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness, metalness }); m.polygonOffset = true; m.polygonOffsetUnits = -3; m.userData.shared = true; return m; };
  _G = {
    path: q('pavement', 0.80, 0.71, 0.55, 'walk', 1), gravel: q('gravel', 1.02, 0.93, 0.72, 'gravel', 1), plaza: q('pavement', 0.86, 0.83, 0.77, 'plaza'), granite: q('pavement', 0.60, 0.59, 0.58, 'granite'),
    setts: q('pavement', 0.60, 0.47, 0.44, 'setts'), brick: q('pavement', 0.60, 0.60, 0.62, 'brick', 1), asphalt: q('asphalt', 0.42, 0.42, 0.42, 'drive'), step: q('pavement', 1.0, 0.97, 0.9, 'steps'), slate: q('pavement', 0.40, 0.46, 0.43, 'slate'),
    bed: q('grass', 0.85, 0.85, 0.85, 'bed'), lawn: q('grass', 0.62, 0.74, 0.44, 'cut lawn'), green: q('grass', 0.86, 1.05, 0.52, 'green'), fairway: q('grass', 0.76, 0.90, 0.50, 'fairway'), sand: q('asphalt', 4.7, 3.95, 2.75, 'sand'), clay: q('asphalt', 2.3, 1.3, 0.66, 'clay'),
    court: std(0x3f6a78), paint: std(0xe4e6e0), rubber: std(0x9c5a44, 0.95), boards: std(0x8a745a, 0.9), water: std(0x1c3134, 0.07, 0.35),
    hedge: q('grass', 0.30, 0.40, 0.23, 'hedge'), leaf: std(0x4b6a30, 1), leaf2: std(0x6d7f3e, 1), white: std(0xdcd8ca, 1), rose: std(0xb6476c, 1), yellow: std(0xd9b23c, 1), blue: std(0x5a55a0, 1),
  };
  _G.brick.map = picture(256, bond([150, 84, 66], '#6a4a3e', 8, 16)); _G.brick.userData.chicagoSurface.tile = 0.6; _G.bed.map = picture(512, planted); _G.bed.userData.chicagoSurface.tile = 5.5; _G.setts.map = picture(256, bond([176, 158, 152], '#6d605c', 8, 12, 0.24));
  return _G;
}

/** A ring as packed by the tool: [x, z, dx, dz, ..] in hundredths. */
export const unpack = (a) => { const out = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; out.push([x / 100, z / 100]); } return out; };
const pairs = (a, k, n = 2) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(Array.from({ length: n }, (_, j) => a[i + j] / k)); return out; };
let _of = null, _J = null;
/** The survey in units, unpacked once. */
export function survey(J) {
  if (_of === J) return _J;
  _of = J; const area = (list) => list.map((p) => p.map(unpack));
  _J = { drifts: J.drifts, grass: area(J.grass), ground: Object.fromEntries(Object.entries(J.ground).map(([k, l]) => [k, area(l)])), hedges: J.hedges.map(([h, r]) => [h / 100, r.map(unpack)]), walls: J.walls.map(([h, look, l]) => [h / 100, look, unpack(l)]), fences: J.fences.map(([h, look, l]) => [h / 100, look, unpack(l)]),
    trees: Object.entries(J.trees).flatMap(([k, l]) => pairs(l, 10).map(([x, z]) => [x, z, k])), benches: pairs(J.benches, 100, 3), lamps: pairs(J.lamps, 100), bollards: pairs(J.bollards, 100), bins: pairs(J.bins, 100), poles: J.poles };
  return _J;
}

// ---- small things, by the mason (one material with the great buildings) ----
const _things = new Map();
export function thing(name, make, far = isMobile) {
  const k = name + (far ? '|far' : ''); let g = _things.get(k);
  if (!g) { const m = new Mason(2, far); make(m); g = m.geometry(); g.name = 'dc_' + name; g.userData.shared = g.userData.noTwin = true; _things.set(k, g); }
  return [[g, smooth()]];
}
const WOOD = 0x5d4a36, IRON = 0x23282a, GREEN = 0x26382e;
export const THINGS = {
  // the park service's bench: slats on iron ends, 1.8 m long; it faces +z
  bench: (m) => { for (const s of [-1, 1]) m.box(IRON, 0.03, 0.15, 0.17, s * 0.26, 0, 0, 'b').box(IRON, 0.03, 0.17, 0.03, s * 0.26, 0.13, -0.09, 'b'); m.box(WOOD, 0.62, 0.02, 0.17, 0, 0.145, 0.01).box(WOOD, 0.62, 0.1, 0.016, 0, 0.2, -0.085); },
  marbleBench: (m) => m.box('marble', 0.9, 0.05, 0.2, 0, 0.11, 0).box('marble', 0.12, 0.11, 0.16, -0.32, 0, 0, 'tb').box('marble', 0.12, 0.11, 0.16, 0.32, 0, 0, 'tb'),
  bollard: (m) => m.lathe(IRON, [[0.05, 0], [0.042, 0.03], [0.036, 0.24], [0.042, 0.27], [0.001, 0.3]], m.far ? 4 : 6, 0, 0),
  bin: (m) => m.lathe(GREEN, [[0.075, 0], [0.085, 0.24], [0.06, 0.29], [0.001, 0.3]], m.far ? 5 : 8, 0, 0),
  // the globe on a fluted post, of the city's old pattern (where the model is not loaded)
  lamp: (m) => { m.lathe(GREEN, [[0.07, 0], [0.05, 0.1], [0.024, 0.14], [0.02, 0.74], [0.034, 0.78]], m.far ? 4 : 7, 0, 0).lathe(0xf0ead8, [[0.03, 0.78], [0.075, 0.86], [0.06, 0.96], [0.001, 1.0]], m.far ? 5 : 8, 0, 0); },
  table: (m) => { m.box(WOOD, 0.62, 0.02, 0.26, 0, 0.24, 0).box(WOOD, 0.62, 0.02, 0.09, 0, 0.14, 0.24).box(WOOD, 0.62, 0.02, 0.09, 0, 0.14, -0.24); for (const s of [-1, 1]) m.box(WOOD, 0.04, 0.24, 0.5, s * 0.2, 0, 0, 'tb'); },
};

/** What puts a thing down many times over: prop(proto, x, z, ry, scale, y, how far off it is still drawn). One draw a part for the whole map (or tiles, wide a side). */
export function propper(scene, tile = Infinity) {
  return (proto, x, z, ry = 0, s = 1, y = 0, reach = 0) => {
    const g = new THREE.Group(); for (const [geometry, mat] of proto) { const q = new THREE.Mesh(geometry, mat); q.receiveShadow = true; g.add(q); }
    g.position.set(x, y, z); g.rotation.y = ry; if (s.isVector3) g.scale.copy(s); else g.scale.setScalar(s); g.userData.instance = true; g.userData.instanceTile = tile; if (reach) g.userData.instanceReach = reach; scene.add(g);
  };
}
/** Boxes, as one geometry of the mason's: m: Mason-like calls on a fresh one. */
export const cut = (f, far = isMobile, H = 1) => { const m = new Mason(H, far); f(m); return m.geometry(); };

/** The ground and its furniture. c: what dc.js hands on: { K, scene, world, J, M, D, lite, glb, addBatch, polygonGeom, shut(x, z): the Title Match stands here }. Returns { trod }. */
export function layParks(c) {
  const { scene, world, M, D, lite, glb, addBatch, polygonGeom, shut } = c, J = survey(c.J), G = grounds(M, D), trod = new Trodden(), prop = propper(scene);
  const flat = (list, y, mat) => { for (const p of list) addBatch(polygonGeom(p[0], y, 1, p.slice(1)), mat); };
  flat(J.grass, 0.031, M.grass);
  for (const [k, l] of Object.entries(J.ground)) flat(l, k === 'water' ? Y + 0.012 : Y, G[k] || G.path);
  // (the lines of the courts: round about, across the middle where the net hangs, and the two of the service)
  G.paint.polygonOffsetUnits = -7;
  for (const [r] of lite ? [] : J.ground.court || []) {
    let l = 0, u = null; r.forEach((p, i) => { const q = r[(i + 1) % r.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > l) { l = d; u = [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; } });
    const A = r.map((p) => p[0] * u[0] + p[1] * u[1]), B = r.map((p) => p[1] * u[0] - p[0] * u[1]), [a0, a1, b0, b1] = [Math.min(...A) + 0.14, Math.max(...A) - 0.14, Math.min(...B) + 0.14, Math.max(...B) - 0.14], am = (a0 + a1) / 2, bm = (b0 + b1) / 2, s = (a1 - a0) * 0.27, w = 0.022;
    if (a1 - a0 < 1.8 || b1 - b0 < 1 || r.length > 6) continue;
    const bar = (a, b, c2, d) => addBatch(polygonGeom([[a, b], [c2, b], [c2, d], [a, d]].map(([p, q]) => [p * u[0] - q * u[1], p * u[1] + q * u[0]]), Y + 0.004, 1, []), G.paint);
    for (const b of [b0, b1]) bar(a0, b - w, a1, b + w); for (const a of [a0, a1, am, am - s, am + s]) bar(a - w, b0, a + w, b1); bar(am - s, bm - w, am + s, bm + w);
  }
  // ---- the pools' rims, a stone at a time ----
  const seam = (a, b) => Math.abs(a - b) < 0.02 && Math.abs(a - Math.round(a / 48) * 48) < 0.02; // (where the tool cut a pool along its tiles: water on both sides, no rim)
  const walls = (line, w, h, mat, closed, cope = 0) => {
    const n = line.length - (closed ? 0 : 1);
    for (let i = 0; i < n; i++) {
      const [ax, az] = line[i], [bx, bz] = line[(i + 1) % line.length], l = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(l / 2)), ry = Math.atan2(-(bz - az), bx - ax); if (l < 0.03 || closed && (seam(ax, bx) || seam(az, bz))) continue;
      for (let j = 0; j < k; j++) { const x = ax + (bx - ax) * (j + 0.5) / k, z = az + (bz - az) * (j + 0.5) / k; if (shut(x, z)) continue; trod.add(material(), cut((m) => m.at(x, z, ry, () => { m.box(mat, l / k + (closed ? w * 0.4 : 0), h, w, 0, 0, 0, 'b'); if (cope) m.box(mat, l / k + 0.02, cope, w + 0.05, 0, h, 0, lite ? 'b' : ''); })), x, z, l / k / 2); }
    }
  };
  for (const p of J.ground.water || []) for (const r of p) if (r.length < 260) walls(r, 0.16, 0.1, 'granite', true);
  // ---- walls, fences, hedges ----
  for (const [h, look, l] of J.walls) walls(l, look === 2 ? 0.1 : 0.14, h, ['lime', 'granite', 0x1c1e20, 'brick', 'marble'][look] || 'lime', false, look === 2 ? 0 : 0.035);
  for (const [h, look, l] of J.fences) for (let i = 0; i + 1 < l.length; i++) {
    const [ax, az] = l[i], [bx, bz] = l[i + 1], n = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(n / 1.5)), ry = Math.atan2(-(bz - az), bx - ax), w = n / k; if (n < 0.1) continue;
    for (let j = 0; j < k; j++) { const x = ax + (bx - ax) * (j + 0.5) / k, z = az + (bz - az) * (j + 0.5) / k; if (shut(x, z)) continue; const c1 = look === 1 ? 0x8f9496 : IRON; trod.add(material(), cut((m) => m.at(x, z, ry, () => {
      if (look === 2) { m.box('granite', w, 0.09, 0.1, 0, 0, 0, 'b'); if (j % 3 === 0) m.box('granite', 0.17, h * 1.04, 0.17, -w / 2, 0, 0, 'b').box('granite', 0.22, 0.04, 0.22, -w / 2, h * 1.04, 0).lathe(IRON, [[0.05, h * 1.04 + 0.04], [0.03, h * 1.04 + 0.08], [0.001, h * 1.04 + 0.2]], 5, -w / 2, 0); }
      if (look !== 2 || j % 3) m.box(c1, 0.04, h, 0.04, -w / 2, 0, 0, 'b'); for (const y of [0.16, 0.9]) m.box(c1, w, 0.022, 0.018, 0, h * y, 0, 'ewb'); if (!lite) for (let q = 1, k1 = look === 2 ? 11 : 7; q < k1; q++) m.box(c1, look === 2 ? 0.02 : 0.014, h * (look === 2 ? 1.02 : 0.94), 0.014, -w / 2 + w * q / k1, 0, 0, 'tb'); })), x, z, w / 2); }
  }
  const box = (r) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return b; };
  for (const [h, rings] of J.hedges) if (!shut(...rings[0][0])) { const b = box(rings[0]); trod.add(G.hedge, slab(rings, 0.02, h, polygonGeom), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.3); }
  // ---- the daffodils of the Virginia shore, in the grass ----
  if (glb && !lite) for (const [x, z, a, b, t] of J.drifts || []) for (let i = 0, n = Math.round(a * b * 7); i < n; i++) {
    const g = i * 2.39996, r = Math.sqrt((i + 0.5) / n), p = Math.cos(g) * r * a, q = Math.sin(g) * r * b, k = t * Math.PI / 180, u = x + p * Math.cos(k) - q * Math.sin(k), v = z + p * Math.sin(k) + q * Math.cos(k); if (shut(u, v)) continue;
    trod.add(G.leaf, clump(u, v, 0.2, 0.11, 4), u, v, 0.2); trod.add(G.yellow, bloomed(u, v, 0.3, 0.12, 11, 0.026), u, v, 0.2);
  }
  // ---- the beds: leaves and flowers in drifts ----
  if (glb) {
    const step = lite ? 1.5 : 0.72, inside = (p, x, z) => c.pointInPoly(x, z, p[0]) && !p.slice(1).some((h) => c.pointInPoly(x, z, h));
    for (const p of J.ground.bed || []) {
      const b = box(p[0]);
      for (let x = Math.floor(b[0] / step) * step; x < b[2]; x += step) for (let z = Math.floor(b[1] / step) * step; z < b[3]; z += step) {
        const u = x + hash(x, z) * step, v = z + hash(z, x) * step; if (shut(u, v) || !inside(p, u, v)) continue;
        const d = hash(Math.floor(u / 3.1), Math.floor(v / 3.1)), h = hash(u * 3, v), r = 0.16 + h * 0.14, t = 0.09 + h * 0.13, bloom = lite ? null : d < 0.42 ? null : d < 0.56 ? G.white : d < 0.72 ? G.rose : d < 0.88 ? G.yellow : G.blue;
        trod.add(d < 0.2 ? G.leaf2 : G.leaf, mound(u, v, r, t, lite ? 4 : 6), u, v, r); if (bloom && h > 0.25) trod.add(bloom, bloomed(u, v, r, t * 0.92, 7, 0.032), u, v, r);
      }
    }
  }
  // ---- benches, lamps, bollards, bins ----
  const T = (n) => thing(n, THINGS[n]);
  J.benches.forEach(([x, z, ry], i) => { if (!shut(x, z) && !(lite && i % 3)) prop(T('bench'), x, z, ry); });
  if (!lite) { for (const [x, z] of J.bollards) if (!shut(x, z)) prop(T('bollard'), x, z); for (const [x, z] of J.bins) if (!shut(x, z)) prop(T('bin'), x, z); }
  J.lamps.forEach(([x, z], i) => { if (!shut(x, z) && !(lite && i % 2)) lampAt(c, prop, x, z); });
  return { trod, walls, prop, flat, G, J };
}
/** One of the city's globe lamps. */
export function lampAt({ K, scene }, prop, x, z, ry = 0, y = 0) {
  if (!K.hasProp('dc_globe_lamp')) { prop(thing('lamp', THINGS.lamp), x, z, ry, 1, y); return; }
  const l = K.cloneProp('dc_globe_lamp', 1.05); l.position.set(x, y, z); l.rotation.y = ry; l.userData.instance = true; l.userData.instanceReach = 280; scene.add(l);
}

/** A clump of leaves at x, z: n blades h high leaning out over r. Lit as the lawn is. */
export function clump(x, z, r, h, n) {
  const P = [], N = [], U = [], I = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * 6.283 + hash(x + i, z) * 1.4, c = Math.cos(t), s = Math.sin(t), w = 0.025 + r * 0.12, k = h * (0.7 + hash(z, x + i) * 0.5), v = P.length / 3, bx = x + c * r * 0.15, bz = z + s * r * 0.15;
    P.push(bx - s * w, 0.04, bz + c * w, bx + s * w, 0.04, bz - c * w, x + c * r, k, z + s * r); for (let j = 0; j < 3; j++) { N.push(c * 0.35, 0.93, s * 0.35); U.push(0.5, 0.5); } I.push(v, v + 1, v + 2, v + 1, v, v + 2);
  }
  return geo(P, N, U, I);
}
/** A low plant: a ragged dome of n sides, r across and h high. */
export function mound(x, z, r, h, n) {
  const P = [x, 0.04 + h, z], N = [0, 1, 0], U = [0.5, 0.5], I = [], T = hash(z, x) * 6.283;
  for (let i = 0; i < n * 2; i++) { const t = T + i / n * Math.PI, k = i % 2 ? 0.62 : 0.86 + hash(x + i, z) * 0.3, c = Math.cos(t), s = -Math.sin(t); P.push(x + c * r * k, 0.04 + (i % 2 ? h * 0.42 : 0), z + s * r * k); N.push(c * 0.6, 0.8, s * 0.6); U.push(0.5, 0.5); I.push(0, 1 + i, 1 + (i + 1) % (n * 2)); }
  return geo(P, N, U, I);
}
export function bloomed(x, z, r, h, n, q = 0.035 + r * 0.12) {
  const P = [], N = [], U = [], I = [];
  for (let i = 0; i < n; i++) { const t = i * 2.4 + hash(x, z + i) * 2, d = r * (0.2 + 0.75 * hash(z + i, x)), u = x + Math.cos(t) * d, w = z + Math.sin(t) * d, y = h * (0.85 + hash(x + i, z + i) * 0.4) + 0.02, v = P.length / 3; P.push(u - q, y, w, u, y + q * 0.5, w + q, u + q, y, w, u, y + q * 0.5, w - q); for (let j = 0; j < 4; j++) { N.push(0, 1, 0); U.push(0.5, 0.5); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  return geo(P, N, U, I);
}
