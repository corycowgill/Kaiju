// Many flat things on many houses' walls (shop fronts, screens, fire escapes, painted signs) as a draw for each piece of town. Each
// house keeps its stretch of it: a sign comes down with the bit of wall behind it (city.js, _stTearSigns), and the house's fall takes the rest.
import * as THREE from 'three';

export class Hung {
  /** tile: how wide a piece of town is; 0: all of it one draw. tint: the material takes a shade a corner. */
  constructor(c, material, { tile = c.lite ? 0 : 330, name = 'on the walls', cast = false, tint = false } = {}) { Object.assign(this, { c, material, tile, name, cast, tint }); this.by = new Map(); this.n = 0; }
  of(b) { let e = this.by.get(b); if (!e) { e = { b, pos: [], nor: [], uv: [], idx: [], pieces: [], col: [] }; this.by.set(b, e); } return e; }
  /** A four-cornered face p0 p1 p2 p3 (each [x, y, z] on the map, from its lower left, anticlockwise as it is seen); uv: [u0, v0, u1, v1]. */
  face(b, p0, p1, p2, p3, [u0, v0, u1, v1], shade = 1) {
    const e = this.of(b), v = e.pos.length / 3, ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    e.pos.push(...p0, ...p1, ...p2, ...p3); for (let i = 0; i < 4; i++) e.nor.push(nx, ny, nz); e.uv.push(u0, v0, u1, v0, u1, v1, u0, v1); if (this.tint) for (let i = 0; i < 12; i++) e.col.push(shade); e.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  /** What was drawn since the last call is one piece: it falls as one, with the wall at (x, y, z). */
  piece(b, x, y, z) { const e = this.of(b), last = e.pieces.at(-1), at = last ? last[0] + last[1] : 0; if (e.idx.length > at) { e.pieces.push([at, e.idx.length - at, x - b.group.position.x, y, z - b.group.position.z]); this.n++; } }
  done() {
    const tiles = new Map();
    for (const e of this.by.values()) { const k = this.tile ? Math.floor(e.b.x / this.tile + 0.5) + ',' + Math.floor(e.b.z / this.tile + 0.5) : ''; if (tiles.has(k)) tiles.get(k).push(e); else tiles.set(k, [e]); }
    for (const list of tiles.values()) {
      let nv = 0, ni = 0; for (const e of list) { nv += e.pos.length / 3; ni += e.idx.length; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni), g = new THREE.BufferGeometry(); let v = 0, i = 0;
      const index = new THREE.BufferAttribute(idx, 1); index.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
      const col = this.tint ? new Float32Array(nv * 3) : null; if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, this.material); m.name = this.name; m.castShadow = this.cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.procedural = true;
      for (const e of list) {
        const b = e.b, at = i, n = e.idx.length; pos.set(e.pos, v * 3); nor.set(e.nor, v * 3); uv.set(e.uv, v * 2); col?.set(e.col, v * 3); for (let k = 0; k < n; k++) idx[i++] = e.idx[k] + v; v += e.pos.length / 3;
        const sent = () => { index.addUpdateRange(at, n); index.needsUpdate = true; }; // (three clears the ranges when it has sent them)
        if (!this.c.lite) { // (what the walls' breaking sees: a mesh of the house's own, that is a stretch of this one)
          const o = new THREE.Object3D(), view = { count: n, getX: (k) => idx[at + k], setX: (k, w) => { idx[at + k] = w; }, set needsUpdate(on) { if (on) sent(); } }, home = b.group.position;
          const p = { getX: (k) => pos[k * 3] - home.x, getY: (k) => pos[k * 3 + 1], getZ: (k) => pos[k * 3 + 2] - home.z };
          o.name = this.name; o.matrixAutoUpdate = false; o.userData.tears = true; o.userData.handle = true; o.userData.pieces = e.pieces; o.geometry = { index: view, attributes: { position: p }, userData: { shared: true }, dispose() {} }; b.group.add(o);
        }
        const collapse = b.collapse;
        b.collapse = (world) => { if (!b.destroyed) { idx.fill(0, at, at + n); sent(); } b.collapse = collapse; return b.collapse(world); };
      }
      this.c.scene.add(m);
    }
    this.by.clear(); return tiles.size;
  }
}
