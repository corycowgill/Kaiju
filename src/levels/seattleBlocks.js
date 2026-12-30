// The ground between Seattle's houses (assets/levels/seattle_blocks.json: tools/build_seattle_blocks.py, from OpenStreetMap, ODbL 1.0):
// brick and setts in Pioneer Square, granite downtown, light concrete in South Lake Union, gardens on the hills, yards in SoDo; the
// planted strips along the kerbs; planters, benches, skips, racks, crates in the corners that were bare. A quarter's small things are
// one mesh, trodden down one by one. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { Beds, F, groundOf, hash, shrub, blades, METAL } from './seattleParkKit.js';

const KERB = 0.05; // (just over the pavement)
export const flat = (tris, y) => {
  const P = new Float32Array(tris.length / 2 * 3), N = new Float32Array(P.length); for (let i = 0, k = 0; i < tris.length; i += 2, k += 3) { P[k] = tris[i]; P[k + 1] = y; P[k + 2] = tris[i + 1]; N[k + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tris.length), 2)); return g;
};
const THINGS = {
  skip: (a, k) => F.skip(a, [0x2f6f4a, 0x2f5f8a, 0x7a4a2a, 0x4a5054][Math.floor(k * 4)]), racks: (a) => F.racks(a, 3), bench: (a) => F.bench(a), hut: (a) => F.hut(a), tank: (a) => F.tank(a), shed: (a) => F.shed(a),
  stack: (a, k) => F.stack(a, Math.floor(k * 8)), planter: (a, k) => F.planter(a, 0.6 + k * 0.5, 0.6, [0xb4afa4, 0x6a4a3a, 0x4a5054, 0xd0c9ba][Math.floor(k * 16) % 4], 0.16 + k * 0.08), table: (a, k) => F.table(a, [0xb03a2e, 0x2f6a8a, 0xe0d8c4, 0x3f7a55][Math.floor(k * 4)]),
  shrub: (a, k) => { shrub(a, 0, 0, 0.3 + k * 0.25, 0.3 + (k * 7 % 1) * 0.35, k < 0.5 ? 'bush' : 'bushL'); if (k > 0.35) shrub(a, 0.45, 0.2, 0.26, 0.26, 'bush'); }, grass: (a, k) => { blades(a, 0, 0, 0.3, 0.4 + k * 0.2, [0xa39a55, 0x8f9a52, 0xb7a763][Math.floor(k * 3)], 9); blades(a, 0.3, 0.16, 0.24, 0.3, 0x8f9a52, 7); },
  fence: (a) => { for (let i = 0; i < 3; i++) a.box(0x6d5a45, 0.05, 0.4, 0.05, (i - 1) * 0.75, 0, 0); a.box('cedar', 1.5, 0.34, 0.03, 0, 0.03, 0); },
  crates: (a, k) => { for (let i = 0; i < 4; i++) { const y = i > 2 ? 0.17 : 0; a.box('cedar', 0.22, 0.16, 0.18, i > 2 ? 0 : (i - 1) * 0.26, y, (i % 2) * 0.05, (hash(k, i) - 0.5) * 0.4, [0x5a7a3a, 0xc05a2a, 0x9a7a50, 0xd8b23a][(i + Math.floor(k * 4)) % 4]); } },
  drums: (a, k) => { for (let i = 0; i < 5; i++) a.cyl([0x2f5f8a, 0x8a3a2a, 0x3a4045][(i + Math.floor(k * 9)) % 3], 0.1, 0.1, 0.3, 8, (i % 3) * 0.23 - 0.23, 0, Math.floor(i / 3) * 0.23); a.box(0x9a8263, 0.8, 0.03, 0.5, 0, 0, 0.1); },
  barrier: (a) => { a.box(0xc8c4b8, 1.1, 0.12, 0.2, 0, 0, 0).box(0xc8c4b8, 1.1, 0.16, 0.09, 0, 0.12, 0); for (const x of [-0.35, 0.35]) a.box(0xd9742a, 0.18, 0.05, 0.092, x, 0.2, 0); },
};
/** data: seattle_blocks.json; tree(x, z, s, kind); ok(x, z): is the place free. */
export function layBlocks({ scene, world, lite, lean, data, tree, ok }) {
  for (const [kind, list] of Object.entries(data.ground)) {
    const T = [];
    for (const R of list) {
      const V = R.map((r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; }), all = V.flat();
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(V[0], V.slice(1))) { const a = all[i], b = all[j], c = all[k], up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0; T.push(a.x, a.y, ...(up ? [b.x, b.y, c.x, c.y] : [c.x, c.y, b.x, b.y])); }
    }
    const m = new THREE.Mesh(flat(T, 0.018), groundOf(kind)); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.batch = true; m.name = 'blocks ' + kind; scene.add(m);
  }
  // (a quarter's things together, so that what is behind one is not drawn)
  const beds = new Map(), of = (x, z) => { const k = Math.floor((x + 300) / 200) + ':' + Math.floor((z + 450) / 180); if (!beds.has(k)) beds.set(k, new Beds(lite)); return beds.get(k); };
  let n = 0;
  for (const [kind, S] of Object.entries(data.strips)) {
    const T = [];
    for (let i = 0; i < S.length; i += 4) {
      const [ax, az, bx, bz] = [S[i], S[i + 1], S[i + 2], S[i + 3]], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * 0.23, nz = (bx - ax) / l * 0.23; if (!ok(ax, az) || !ok(bx, bz)) continue;
      T.push(ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, ax - nx, az - nz, bx + nx, bz + nz, bx - nx, bz - nz);
      if (!lite && kind !== 'turf') for (let t = 0.35; t < l; t += (0.8 + hash(t, ax) * 0.8) * (lean ? 2 : 1)) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l, k = hash(x, z); of(x, z).piece(x, z, 0.25, (b) => (kind === 'meadow' || k < 0.3 ? blades(b, x, z, 0.24, 0.24 + k * 0.2, [0xa39a55, 0x8f9a52, 0xb7a763][Math.floor(k * 3)], 6, KERB) : shrub(b, x, z, 0.2, 0.16 + k * 0.16, k < 0.7 ? 'bush' : 'bushL', KERB, 5))); n++; }
    }
    if (!T.length) continue;
    const m = new THREE.Mesh(flat(T, KERB), groundOf(kind)); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.batch = true; m.name = 'strips ' + kind; scene.add(m);
  }
  let trees = 0;
  for (const [kind, S] of Object.entries(data.things)) for (let i = 0; i < S.length; i += 3) {
    const x = S[i], z = S[i + 1], ry = S[i + 2], k = hash(x, z); if (!ok(x, z)) continue;
    if (kind === 'tree') { if (!(lite && i % 9)) { tree(x, z, 0.75 + k * 0.35, k < 0.24 ? 'evergreen' : k < 0.5 ? 'park' : 'street'); trees++; } continue; }
    if (lite && /shrub|grass|racks|bench|table/.test(kind) || lean && i % 2 && /shrub|grass/.test(kind)) continue;
    of(x, z).piece(x, z, 0.5, (b) => b.at(x, 0.02, z, ry, () => THINGS[kind](b, k))); n++;
  }
  for (const [k, b] of beds) b.build(scene, world, 'blocks things ' + k);
  return { ground: Object.keys(data.ground).length, things: n, trees };
}
