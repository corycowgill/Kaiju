// What lies below the streets: the river and its Riverwalk a storey and more under Wacker Drive, and the Metra line's cut through
// Grant Park. The city's ground is laid flat, layer on layer, by a dozen hands; Cuts takes the open ground of a cut out of all of
// it at the end, and gives it walls. Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';

export const RIVER_Y = -0.95; // the river's surface (the lake's is .2: the lock stands between them)
export const CUT_Y = -1.35;   // the bed of the railway
const FLAT = 0.14;            // what lies lower than this is ground

const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** A ring kept between z0 and z1. */
export function band(ring, z0, z1) {
  let r = ring;
  for (const [z, s] of [[z0, 1], [z1, -1]]) {
    const o = [];
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], da = (a[1] - z) * s, db = (b[1] - z) * s;
      if (da >= 0) o.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) o.push([a[0] + (b[0] - a[0]) * da / (da - db), z]);
    }
    r = o;
  }
  return r;
}

/** An upright wall along each [a, b, y0, y1, y0 at b, y1 at b], seen from both sides. */
export function uprights(list, uv = 0.35) {
  const P = [], N = [], U = [], I = [];
  for (const [a, b, y0, y1, w0 = y0, w1 = y1] of list) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (const s of [1, -1]) {
      const v = P.length / 3;
      P.push(a[0], y0, a[1], b[0], w0, b[1], b[0], w1, b[1], a[0], y1, a[1]);
      for (let i = 0; i < 4; i++) N.push(nx * s, 0, nz * s);
      U.push(0, y0 * uv, l * uv, w0 * uv, l * uv, w1 * uv, 0, y1 * uv);
      if (s > 0) I.push(v, v + 1, v + 2, v, v + 2, v + 3); else I.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}

export class Cuts {
  constructor() { this.tris = []; this.rings = []; this.cells = new Map(); }

  add(ring) {
    if (ring.length < 3 || Math.abs(area(ring)) < 0.01) return;
    const r = area(ring) < 0 ? [...ring].reverse() : ring, V = r.map(([x, z]) => new THREE.Vector2(x, z)); this.rings.push(r);
    for (const f of THREE.ShapeUtils.triangulateShape(V, [])) {
      let t = f.map((i) => r[i]); const s = area(t); if (Math.abs(s) < 1e-5) continue; if (s < 0) t = t.reverse();
      const o = { t, x0: Math.min(...t.map((p) => p[0])), x1: Math.max(...t.map((p) => p[0])), z0: Math.min(...t.map((p) => p[1])), z1: Math.max(...t.map((p) => p[1])) };
      this.tris.push(o);
      for (let i = Math.floor(o.x0 / 12); i <= Math.floor(o.x1 / 12); i++) for (let j = Math.floor(o.z0 / 12); j <= Math.floor(o.z1 / 12); j++) { const k = i * 4096 + j; let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(o); }
    }
  }

  /** Is it open here? */
  has(x, z) {
    const l = this.cells.get(Math.floor(x / 12) * 4096 + Math.floor(z / 12)); if (!l) return false;
    for (const { t } of l) { let q = true; for (let i = 0; i < 3 && q; i++) { const a = t[i], b = t[(i + 1) % 3]; q = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= -1e-6; } if (q) return true; }
    return false;
  }

  _near(x0, x1, z0, z1) {
    if (x1 - x0 > 150 || z1 - z0 > 150) return this.tris.filter((o) => o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1);
    const s = new Set();
    for (let i = Math.floor(x0 / 12); i <= Math.floor(x1 / 12); i++) for (let j = Math.floor(z0 / 12); j <= Math.floor(z1 / 12); j++) for (const o of this.cells.get(i * 4096 + j) || []) if (o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1) s.add(o);
    return s;
  }

  /** The geometry without what lies flat over a cut (the same one if nothing does). M: the mesh's own matrix. */
  trim(g, M) {
    const at = g.attributes, p = at.position, n = p.count, W = new Float32Array(n * 3), v = new THREE.Vector3(), ix = g.index?.array, m = ix ? ix.length : n;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
    const names = Object.keys(at), extra = names.map(() => []), out = []; let next = n, touched = false;
    for (let i = 0; i < m; i += 3) {
      const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2;
      if (W[a * 3 + 1] > FLAT || W[b * 3 + 1] > FLAT || W[c * 3 + 1] > FLAT || W[a * 3 + 1] < -0.2) { out.push(a, b, c); continue; }
      const T = [a, b, c].map((k) => [W[k * 3], W[k * 3 + 2]]), x0 = Math.min(T[0][0], T[1][0], T[2][0]), x1 = Math.max(T[0][0], T[1][0], T[2][0]), z0 = Math.min(T[0][1], T[1][1], T[2][1]), z1 = Math.max(T[0][1], T[1][1], T[2][1]);
      const near = this._near(x0, x1, z0, z1); let list = [T], cut = false;
      for (const o of near.size === 0 ? [] : near) {
        const keep = [];
        for (const q of list) {
          let px0 = Infinity, px1 = -Infinity, pz0 = Infinity, pz1 = -Infinity; for (const [x, z] of q) { px0 = Math.min(px0, x); px1 = Math.max(px1, x); pz0 = Math.min(pz0, z); pz1 = Math.max(pz1, z); }
          if (px0 >= o.x1 || px1 <= o.x0 || pz0 >= o.z1 || pz1 <= o.z0) { keep.push(q); continue; }
          let rest = q; const bits = [];
          for (let e = 0; e < 3 && rest.length > 2; e++) { // (what lies outside each side of the triangle stays)
            const A = o.t[e], B = o.t[(e + 1) % 3], ex = B[0] - A[0], ez = B[1] - A[1], l = Math.hypot(ex, ez), D = rest.map(([x, z]) => (ex * (z - A[1]) - ez * (x - A[0])) / l);
            if (D.every((d) => d > -1e-4)) continue;
            if (D.every((d) => d < 1e-4)) { bits.push(rest); rest = []; break; }
            const I = [], O = [];
            for (let k = 0; k < rest.length; k++) {
              const r = rest[k], s = rest[(k + 1) % rest.length], d = D[k], f = D[(k + 1) % rest.length];
              if (d >= 0) I.push(r); if (d <= 0) O.push(r);
              if ((d > 0 && f < 0) || (d < 0 && f > 0)) { const t = d / (d - f), w = [r[0] + (s[0] - r[0]) * t, r[1] + (s[1] - r[1]) * t]; I.push(w); O.push(w); }
            }
            if (O.length > 2) bits.push(O); rest = I;
          }
          if (rest.length > 2 && Math.abs(area(rest)) > 1e-6) { cut = true; keep.push(...bits); } else keep.push(q);
        }
        list = keep;
      }
      if (!cut) { out.push(a, b, c); continue; }
      touched = true;
      const d = (T[1][1] - T[2][1]) * (T[0][0] - T[2][0]) + (T[2][0] - T[1][0]) * (T[0][1] - T[2][1]); if (Math.abs(d) < 1e-9) continue;
      for (const q of list) {
        if (Math.abs(area(q)) < 1e-5) continue;
        const first = next;
        for (const [x, z] of q) {
          const u = ((T[1][1] - T[2][1]) * (x - T[2][0]) + (T[2][0] - T[1][0]) * (z - T[2][1])) / d, w = ((T[2][1] - T[0][1]) * (x - T[2][0]) + (T[0][0] - T[2][0]) * (z - T[2][1])) / d, y = 1 - u - w;
          names.forEach((k, j) => { const A = at[k]; for (let s = 0; s < A.itemSize; s++) extra[j].push(A.getComponent(a, s) * u + A.getComponent(b, s) * w + A.getComponent(c, s) * y); }); next++;
        }
        const flip = Math.sign(area(q)) !== Math.sign(area(T)); for (let k = 1; k + 1 < q.length; k++) if (flip) out.push(first, first + k + 1, first + k); else out.push(first, first + k, first + k + 1);
      }
    }
    if (!touched) return g;
    let h = new THREE.BufferGeometry();
    names.forEach((k, j) => { const A = at[k], N = new Float32Array(next * A.itemSize); for (let i = 0; i < n; i++) for (let s = 0; s < A.itemSize; s++) N[i * A.itemSize + s] = A.getComponent(i, s); N.set(extra[j], n * A.itemSize); h.setAttribute(k, new THREE.BufferAttribute(N, A.itemSize)); });
    h.setIndex(out); if (!ix) h = h.toNonIndexed(); h.userData = g.userData;
    return h;
  }

  /** Opens the cuts in everything that lies flat on the ground of the scene. */
  open(scene) {
    let n = 0;
    for (const o of scene.children) {
      if (!o.isMesh || o.isInstancedMesh || o.userData.sunk || !(o.userData.batch || o.userData.ground)) continue;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox.clone().applyMatrix4(o.matrix); if (b.min.y > FLAT || !this._any(b)) continue;
      const h = this.trim(g, o.matrix); if (h !== g) { o.geometry = h; g.dispose(); n++; }
    }
    return n;
  }

  _any(b) { return this.tris.some((o) => o.x1 > b.min.x && o.x0 < b.max.x && o.z1 > b.min.z && o.z0 < b.max.z); }
}

/** The Riverwalk's strips a length at a time, but for where a bridge comes down over them: { a, b, l, dx, dz, side (its water: 1 the
 *  right hand of a to b), ends: does it stop at a, at b }. */
export function walkLengths(walks, wet, bridge) {
  const out = [];
  for (const r of walks) for (let k = 0; k + 1 < r.points.length; k++) {
    const [ax, az] = r.points[k], [bx, bz] = r.points[k + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l, mx = (ax + bx) / 2, mz = (az + bz) / 2, side = wet(mx - dz * 3, mz + dx * 3) ? 1 : wet(mx + dz * 3, mz - dx * 3) ? -1 : 1, n = Math.max(1, Math.round(l / 2.4));
    for (let q = 0; q < n; q++) { const t = (q + 0.5) * l / n; if (bridge(ax + dx * t, az + dz * t)) continue; const s = l / n / 2; out.push({ a: [ax + dx * (t - s), az + dz * (t - s)], b: [ax + dx * (t + s), az + dz * (t + s)], l: s * 2, dx, dz, side, w: r.width }); }
  }
  return out;
}

export { inside as inRing };
