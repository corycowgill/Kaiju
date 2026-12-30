// Run in the page of the running game (window.SLOTS = slots.json of tools/build_seattle_fronts.py): how far out of its lot's edge the wall
// behind each slot is, at its left, middle and right, 0.5 above the ground (null: none within reach).
(async () => {
  const THREE = await import('three'), Q = window.__qa, S = Q.scene || Q.ctx.scene, ray = new THREE.Raycaster(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), box = new THREE.Box3(), cells = new Map(), out = [];
  const put = (o, m) => { box.copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(m); if (box.max.y < 1 || box.max.x - box.min.x > 90 || box.max.x - box.min.x < 1.2) return; const e = { g: o.geometry, mat: o.material, m: m.clone(), b: box.clone() }; for (let i = Math.floor(box.min.x / 10); i <= Math.floor(box.max.x / 10); i++) for (let j = Math.floor(box.min.z / 10); j <= Math.floor(box.max.z / 10); j++) { const k = i + ':' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); } };
  S.updateMatrixWorld(true);
  S.traverse((o) => { if (!o.isMesh || !/kit_|pioneer|belltown|low_|podium|warehouse|terracotta|officeslab/.test(o.material.name || '') || /roofkit/.test(o.material.name)) return; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); put(o, W); } else put(o, o.matrixWorld); });
  for (const b of Q.world.buildings) if (/heroes/.test(b.glbUrl || '')) for (const s of b._glbSlots || []) if (s.im.geometry?.attributes && !s.im.userData.lodFar) { s.im.getMatrixAt(s.idx, M); put(s.im, s.im.matrixWorld ? W.multiplyMatrices(s.im.matrixWorld, M) : M); } // (the houses with a model of their own)
  const t = new THREE.Mesh();
  for (const s of window.SLOTS) {
    const l = cells.get(Math.floor(s.x / 10) + ':' + Math.floor(s.z / 10)) || [], r = [];
    for (const u of [-0.42, 0, 0.42]) {
      ray.set(new THREE.Vector3(s.x - s.nz * s.w * u + s.nx * 1.2, 0.5, s.z + s.nx * s.w * u + s.nz * 1.2), new THREE.Vector3(-s.nx, 0, -s.nz)); ray.far = 2.6; let d = null;
      for (const e of l) { if (!ray.ray.intersectsBox(e.b)) continue; t.geometry = e.g; t.material = e.mat; t.matrixWorld.copy(e.m); const h = []; t.raycast(ray, h); for (const q of h) if (d === null || q.distance < d) d = q.distance; }
      r.push(d === null ? null : Math.round((1.2 - d) * 100) / 100);
    }
    out.push(r);
  }
  return out;
})()
