// A great suspension bridge as what a kaiju meets: not one building half a kilometre long but its lengths - approaches,
// pylons, side spans, towers, the quarters of the main span - each a structure of its own, cut from the one model.
// (As one building it had a grid of eight cells down its length, 68 units each: one blow took a cell out of the middle of
// everything, and half a pylon and bits of deck stayed hanging in the air over the bay.)
import * as THREE from 'three';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

/** The part of a model between x = from and x = to (its own metres): a new scene in units (S to the metre), with the middle of
 *  the part at x 0. foot(x, y): where a point is to stand instead (legs that end on ground that is not there). */
export function cutAlongX(src, from, to, S, foot = null) {
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert(), byMat = new Map(), mid = (from + to) / 2, M = new THREE.Matrix4();
  src.traverse((o) => {
    if (!o.isMesh) return;
    M.multiplyMatrices(inv, o.matrixWorld); _nm.getNormalMatrix(M);
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, ix = g.index, n = ix ? ix.count : P.count;
    let out = byMat.get(o.material); if (!out) byMat.set(o.material, out = { pos: [], nor: [], uv: [] });
    const read = (i) => { _v.fromBufferAttribute(P, i).applyMatrix4(M); if (N) _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); else _n.set(0, 1, 0); return [_v.x, foot ? foot(_v.x, _v.y) : _v.y, _v.z, _n.x, _n.y, _n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0]; };
    const cut = (poly, at, keep) => { const q = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = (a[0] - at) * keep, fb = (b[0] - at) * keep; if (fa >= 0) q.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); q.push(a.map((v, k) => v + (b[k] - v) * t)); } } return q; };
    for (let i = 0; i + 2 < n; i += 3) {
      let p = [0, 1, 2].map((k) => read(ix ? ix.getX(i + k) : i + k));
      const lo = Math.min(p[0][0], p[1][0], p[2][0]), hi = Math.max(p[0][0], p[1][0], p[2][0]);
      if (hi <= from || lo >= to) continue;
      if (lo < from) p = cut(p, from, 1);
      if (hi > to) p = cut(p, to, -1);
      for (let k = 1; k + 1 < p.length; k++) for (const q of [p[0], p[k], p[k + 1]]) { out.pos.push((q[0] - mid) * S, q[1] * S, q[2] * S); out.nor.push(q[3], q[4], q[5]); out.uv.push(q[6], q[7]); }
    }
  });
  const top = new THREE.Group();
  for (const [mat, a] of byMat) {
    if (!a.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
    g.setIndex(Array.from({ length: a.pos.length / 3 }, (_, i) => i));
    top.add(new THREE.Mesh(g, mat));
  }
  return top;
}

/**
 * Raises it. o: K, scene, buildings, grid, animators; at: { x, z, rotY } (where the model's middle goes, and how it is turned:
 * local X along the bridge); url (the model's), key (a name for the parts), S, middle (the x of the model that goes to `at`),
 * lengths: [{ from, to, hp, tower (what hangs from it comes down after it), hangs (the towers this length hangs from: their numbers
 * in the list) }], name, id (the landmark's, for its first tower), stone, foot.
 */
export function raiseLongBridge({ K, scene, world, buildings, grid, animators, at, url, key, S, middle = 0, lengths, name, id, stone, foot }) {
  const c = Math.cos(at.rotY), s = Math.sin(at.rotY), all = [];
  let named = false;
  lengths.forEach((l, i) => {
    const m = ((l.from + l.to) / 2 - middle) * S, len = (l.to - l.from) * S, x = at.x + c * m, z = at.z - s * m;
    const b = new K.Building(x, z, Math.abs(c) * len + Math.abs(s) * 6, Math.abs(s) * len + Math.abs(c) * 6, 14, { skipWindows: true });
    b._skipBodyIM = true; b.isBridge = true; b.onWater = true; b.comesDownWhole = true;
    b.maxHp = b.hp = l.hp; b.debrisTint = stone; b.landmarkName = name;
    if (l.tower && !named) { b.landmarkId = id; named = true; }
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b); all.push(b);
    K.queueGLB({ url: `proc:${key}_${i}`, h: 1, building: b, maxW: 0, maxD: 0, rotY: at.rotY, landmark: true, atOrigin: true, y0: 0, // (all of them by the one model's waterline. Set down by its own foot, a span with no legs lay on the water)
      make: (get) => { const src = get(url); return src ? cutAlongX(src, l.from, l.to, S, foot) : null; } });
  });
  // A tower gone, what hung from its cables follows, the nearest first
  const due = [];
  let t = 0;
  animators.push({
    update(dt) {
      t += dt;
      lengths.forEach((l, i) => {
        if (!l.tower || l.gone || !all[i].destroyed) return;
        l.gone = true;
        lengths.forEach((q, j) => { if (q.hangs && q.hangs.includes(i) && !all[j].destroyed) due.push([t + 0.5 + 0.35 * (Math.abs(j - i) - 1), all[j]]); });
      });
      for (let i = due.length - 1; i >= 0; i--) if (due[i][0] <= t) { const b = due[i][1]; due.splice(i, 1); if (!b.destroyed) b.damage(Infinity, null, world); }
    },
  });
  return all;
}
