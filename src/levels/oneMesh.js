// Many structures that are each one of a kind (a bridge's lengths, the small memorials) as a single draw. Each keeps its own
// stretch of the mesh, and is taken out of it into a mesh of its own in the moment it falls, so that it falls like any building.
import * as THREE from 'three';

export class OneMesh {
  /** material: with vertex colours; M0: the mean albedo of its map (a tone is an albedo over that). */
  constructor(material, M0 = [0.0796, 0.0776, 0.0737]) { this.material = material; this.M0 = M0; this.parts = []; }

  /** ...or without vertex colours: the tones as a strip of texels (a material like any other with a picture on it: no shader of its own). */
  static palette(params = {}) {
    const N = 32, data = new Uint8Array(N * 4).fill(255), map = new THREE.DataTexture(data, N, 1), at = new Map();
    map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
    const one = new OneMesh(new THREE.MeshStandardMaterial({ map, roughness: 0.75, metalness: 0.05, ...params }));
    one.texel = (c) => {
      const k = c.getHexString();
      if (!at.has(k)) { const i = Math.min(N - 1, at.size), v = c.getHex(); at.set(k, (i + 0.5) / N); data.set([v >> 16, v >> 8 & 255, v & 255], i * 4); map.needsUpdate = true; }
      return at.get(k);
    };
    return one;
  }

  /** geometry: indexed, with position, normal, color and uv, about (x, 0, z); b: its Building, or null (past the edge: it stands for good). */
  add(b, geometry, x, z, ry = 0) { this.parts.push({ b, g: geometry, x, z, ry }); return this; }

  /** A chicago.js Massing group in one piece: every material as its colour. albedo: Map(material -> [r, g, b]) for the ones with a map of their own. */
  flatten(group, albedo = new Map()) {
    const pos = [], nor = [], col = [], uv = [], idx = [];
    for (const m of group.children) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, v0 = pos.length / 3, c = m.material.color, e = m.material.emissive, k = m.material.emissiveIntensity || 0;
      const u = this.texel ? this.texel(c) : 0;
      if (this.texel) for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u, 0.5); }
      const a = this.texel ? null : albedo.get(m.material) || [c.r + (e ? e.r * k * 0.3 : 0), c.g + (e ? e.g * k * 0.3 : 0), c.b + (e ? e.b * k * 0.3 : 0)];
      if (a) for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(a[0] / this.M0[0], a[1] / this.M0[1], a[2] / this.M0[2]); uv.push(p.getX(i) / 3, p.getZ(i) / 3); }
      for (let i = 0; i < g.index.count; i++) idx.push(v0 + g.index.getX(i));
      g.dispose();
    }
    return OneMesh.geometry(pos, nor, col, uv, idx);
  }
  static geometry(pos, nor, col, uv, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }

  /** The one mesh, in the scene; and every part's own fall. */
  build(scene) {
    if (!this.parts.length) return null;
    const pos = [], nor = [], col = [], uv = [], idx = [], push = (to, a) => { for (let i = 0; i < a.length; i++) to.push(a[i]); };
    for (const p of this.parts) {
      const v0 = pos.length / 3, A = p.g.attributes, c = Math.cos(p.ry), s = Math.sin(p.ry);
      for (let i = 0; i < A.position.count; i++) {
        const x = A.position.getX(i), z = A.position.getZ(i), nx = A.normal.getX(i), nz = A.normal.getZ(i);
        pos.push(p.x + x * c + z * s, A.position.getY(i), p.z - x * s + z * c); nor.push(nx * c + nz * s, A.normal.getY(i), -nx * s + nz * c);
      }
      if (A.color) push(col, A.color.array);
      push(uv, A.uv.array);
      p.start = idx.length; p.count = p.g.index.count;
      for (let i = 0; i < p.count; i++) idx.push(v0 + p.g.index.getX(i));
    }
    const mesh = new THREE.Mesh(OneMesh.geometry(pos, nor, col, uv, idx), this.material); mesh.userData.ownIndex = true; // (groundSurface.js)
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    let warm = null;
    for (const p of this.parts) {
      if (!p.b) { p.g.dispose(); continue; }
      const b = p.b, collapse = b.collapse;
      b.customMesh = new THREE.Object3D(); // (nothing in the scene: hits go by its box, like an instanced building's)
      // (what can be pulled up whole keeps its own mesh by, out of the scene: city.js _uproot takes that and wipes the part here)
      if (b.uproot) { const own = b.customMesh = new THREE.Mesh(p.g, this.material); own.position.set(p.x, 0, p.z); own.rotation.y = p.ry; b._farProxy = { index: mesh.geometry.index, start: p.start, count: p.count }; }
      // (a tall one breaks up like a tower, in pieces drawn with a copy of this material: shown to the loading screen's warm-up)
      if (b.h >= 5 && !warm) { warm = new THREE.InstancedMesh(p.g, this.material, 1); warm.setMatrixAt(0, new THREE.Matrix4().makeTranslation(p.x, 0, p.z)); warm.castShadow = warm.receiveShadow = true; b._warmSlots = [{ im: warm, idx: 0 }]; }
      // (also city.js _uproot: a sculpture pulled up whole. It used to stay where it stood, and nothing was seen in the hand)
      b.comeOut = () => {
        b.comeOut = null; if (b.destroyed || !mesh.parent) return;
        const index = mesh.geometry.index;
        index.array.fill(0, p.start, p.start + p.count); index.addUpdateRange(p.start, p.count); index.needsUpdate = true; // (only its own stretch goes up again)
        const own = new THREE.Mesh(p.g, this.material);
        own.position.set(p.x, 0, p.z); own.rotation.y = p.ry; own.castShadow = own.receiveShadow = true; own.updateMatrixWorld(true);
        mesh.parent.add(own); b.customMesh = own;
      };
      b.collapse = (world) => { b.comeOut?.(); b.collapse = collapse; return b.collapse(world); };
    }
    return mesh;
  }
}
