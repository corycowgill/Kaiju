// Where a posed kaiju's skin really is: a few hundred points of it, skinned on the CPU, to set a body down on the mat or
// on the body under it. The poses are built from bones and the nine kaiju are of nine thicknesses, so a height that lies
// one of them flat left another in the air. OWNER: animation engineer (used by anims.js).
import * as THREE from 'three';

const N = 420;                 // points a body (about 30 us to pose)
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();

/** The points of one loaded kaiju: { n, p (bind position), b / w (4 bones and weights), M (scratch: one matrix a bone),
 *  out (world positions, written by poseSkin) }. The tail is left out: it hangs where it likes. */
export function makeSkin(glb, R) {
  const mesh = glb.rest.mesh, g = mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight;
  const tail = R.names.map((name, i) => i === R.iTail || /^Tail/.test(name));
  const step = Math.max(1, Math.floor(P.count / N)), p = [], b = [], w = [];
  for (let i = 0; i < P.count; i += step) {
    let k = 0, sum = 0;
    for (let c = 0; c < 4; c++) { const x = W.getComponent(i, c); sum += x; if (x > W.getComponent(i, k)) k = c; }
    if (!(sum > 0) || tail[J.getComponent(i, k)]) continue;
    _v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix);
    p.push(_v.x, _v.y, _v.z);
    for (let c = 0; c < 4; c++) { b.push(J.getComponent(i, c)); w.push(W.getComponent(i, c) / sum); }
  }
  const n = p.length / 3;
  return { n, p: new Float32Array(p), b: new Uint16Array(b), w: new Float32Array(w), skeleton: mesh.skeleton,
    M: new Float32Array(mesh.skeleton.bones.length * 12), out: new Float32Array(n * 3), ys: new Float32Array(n) };
}

/** Put the points where the bones have them now (matrixWorld must be current). */
export function poseSkin(S) {
  const { bones, boneInverses } = S.skeleton, M = S.M, { p, b, w, out, n } = S;
  for (let i = 0; i < bones.length; i++) {
    const e = _m.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).elements, o = i * 12;
    for (let r = 0; r < 3; r++) { M[o + r * 4] = e[r]; M[o + r * 4 + 1] = e[r + 4]; M[o + r * 4 + 2] = e[r + 8]; M[o + r * 4 + 3] = e[r + 12]; }
  }
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let X = 0, Y = 0, Z = 0;
    for (let c = 0; c < 4; c++) {
      const k = w[i * 4 + c];
      if (k === 0) continue;
      const o = b[i * 4 + c] * 12;
      X += k * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3]);
      Y += k * (M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7]);
      Z += k * (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]);
    }
    out[i * 3] = X; out[i * 3 + 1] = Y; out[i * 3 + 2] = Z;
  }
  return S;
}

/** How high the underside of the posed points is: all but the lowest `share` of them are above it (a claw or a spike
 *  may dig into the mat). */
export function underside(S, share = 0.03) {
  for (let i = 0; i < S.n; i++) S.ys[i] = S.out[i * 3 + 1];
  S.ys.sort();
  return S.ys[Math.floor(share * (S.n - 1))];
}

// ---- one body lying across another ----
const G = 24, CELL = 2.6;      // a grid of G x G cells round the lower body
const _bot = new Float32Array(G * G), _top = new Float32Array(G * G), _gap = new Float32Array(G * G);
/** How far the posed A is above the posed V where the one lies over the other (less where it sinks in): the drop that
 *  brings them together. NaN when they do not overlap. share: how much of the contact may sink in. */
export function restGap(A, V, cx, cz, share = 0.12) {
  _bot.fill(1e9); _top.fill(-1e9); _gap.fill(1e9);
  const x0 = cx - G * CELL / 2, z0 = cz - G * CELL / 2;
  for (let i = 0; i < V.n; i++) {
    const c = Math.floor((V.out[i * 3] - x0) / CELL), r = Math.floor((V.out[i * 3 + 2] - z0) / CELL);
    if (c >= 0 && r >= 0 && c < G && r < G) { const k = r * G + c, y = V.out[i * 3 + 1]; if (y > _top[k]) _top[k] = y; }
  }
  for (let i = 0; i < A.n; i++) {
    const c = Math.floor((A.out[i * 3] - x0) / CELL), r = Math.floor((A.out[i * 3 + 2] - z0) / CELL);
    if (c >= 0 && r >= 0 && c < G && r < G) { const k = r * G + c, y = A.out[i * 3 + 1]; if (y < _bot[k]) _bot[k] = y; }
  }
  let n = 0;
  for (let k = 0; k < G * G; k++) if (_top[k] > -1e8 && _bot[k] < 1e8) _gap[n++] = _bot[k] - _top[k];
  if (n < 4) return NaN;
  const s = _gap.subarray(0, n).sort();
  return s[Math.floor(share * (n - 1))];
}
