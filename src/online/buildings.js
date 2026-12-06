import * as THREE from 'three';
export function rememberBuilding(b) {
  if (b._onlineOriginal) return;
  const saved = new Map();
  const add = (im, idx) => {
    if (!im || idx < 0) return;
    if (!saved.has(im)) saved.set(im, new Map());
    const m = new THREE.Matrix4();
    im.getMatrixAt(idx, m);
    saved.get(im).set(idx, m);
  };
  for (const s of b._glbSlots || []) add(s.im, s.idx);
  add(b._bodyIM, b._bodyIndex);
  for (const s of b.windowEntries || []) add(s.im, s.idx);
  b._onlineOriginal = saved;
}
export function originalMatrix(b, im, idx, out) {
  const m = b._onlineOriginal?.get(im)?.get(idx);
  return m ? out.copy(m) : im.getMatrixAt(idx, out);
}
