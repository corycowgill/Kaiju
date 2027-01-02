// What the ground is made of, everywhere in the city, and the ground's own materials set up to be cut open.
//
// No level keeps a list of it: the streets, pavements and lawns are batches merged into one mesh a material. So once a city
// stands, its flat meshes are gone through one time: each triangle that lies on the ground is written into a grid of one
// unit squares, the topmost last, with the kind its material's name tells. Decks that stand above the ground (piers), and
// water, are written as what must not be cut.
//
// The same walk gives every ground mesh a copy of its material that is not drawn where the stencil has been marked
// (groundView.js marks the holes). A copy, because the same paving also lies on piers and the same stone stands in walls,
// and those must not have holes looked through them. It has the same shader: no new program.
import * as THREE from 'three';
import { KIND, isBlocked, TILE, LIP } from './groundField.js';

const FLAT = 0.14;          // u: what lies lower than this is ground (levels/sunken.js)
const DECK_TOP = 2.2;       // u: a flat top up to here is a deck, a quay, a podium
const SPECK = 14;           // squares: a smaller flat top is a bench, a step or a kerb's corner, and goes down with the ground it stands on
const KERB = 0.5, LONG = 4; // u: a long low thing (a kerb, a quay's edge) is cut open like a sheet: it cannot bend down into a hole
const PIER = 7;             // u: half the width of a pier that is as low as the street
const UNDER = 2.6;          // u: what is built lower than that under the streets is out of a crater's reach
export const HOLE = 1;      // the stencil's mark

const NAMES = [
  [/ballast|gravel|yard|track ?bed|sleepers|\brock\b/i, KIND.GRAVEL], [/sand|beach/i, KIND.SAND], [/soil|dirt|earth|(^| )bed( |$)|mulch|clay|wood chip/i, KIND.SOIL], [/brick/i, KIND.BRICK],
  [/ lots$|(^| )lot$|concrete|conc( |$)/i, KIND.LOT],
  [/path|plaza|granite|court|pavement|pavers|sidewalk|kerb|curb|sett|marble|stone|pale|weave|deck|wood|glass|slate|steps|walk|inlay|tile|terrace|pier|seawall|quay|forecourt/i, KIND.PAVING],
  [/asph|road|freeway|drive|lane|line|zebra|yellow|white/i, KIND.ASPHALT],
  [/grass|lawn|turf|green|meadow|planting|strip|ivy|fairway|hedge|trodden/i, KIND.GRASS],
  [/skin|masonry|smooth|\bpark\b/i, KIND.PAVING],
];
/** The kind of ground a material is, by its name (then its mesh's own), its shader's own class, or its colour. */
export function kindOf(m, own = '') {
  const cs = m.userData && m.userData.chicagoSurface;
  if (/pool|water|fountain|pond/i.test((m.name || '') + ' ' + own)) return KIND.WATER;
  for (const name of [m.name || '', own]) if (name) for (const [re, k] of NAMES) if (re.test(name)) return k;
  if (cs && cs.kind <= 2) return [KIND.GRASS, KIND.PAVING, KIND.ASPHALT][cs.kind];
  const c = m.color;
  if (c && c.g > c.r * 1.12 && c.g > c.b * 1.12) return KIND.GRASS;
  return KIND.LOT;
}

const _box = new THREE.Box3();
/** How far every square of a grid w wide is from those that are 0 already, ten to a step, fourteen to a slanting one: twice over it. */
function chamfer(F, w) {
  const n = F.length;
  for (let o = w + 1; o < n - w - 1; o++) { let m = F[o], v; if (!m) continue; if ((v = F[o - 1] + 10) < m) m = v; if ((v = F[o - w] + 10) < m) m = v; if ((v = F[o - w - 1] + 14) < m) m = v; if ((v = F[o - w + 1] + 14) < m) m = v; F[o] = m; }
  for (let o = n - w - 2; o > w; o--) { let m = F[o], v; if (!m) continue; if ((v = F[o + 1] + 10) < m) m = v; if ((v = F[o + w] + 10) < m) m = v; if ((v = F[o + w + 1] + 14) < m) m = v; if ((v = F[o + w - 1] + 14) < m) m = v; F[o] = m; }
  return F;
}

export class GroundSurface {
  constructor(bounds, pad = 24) {
    this.bounds = bounds;
    this.x0 = Math.floor(bounds.minX - pad); this.z0 = Math.floor(bounds.minZ - pad);
    this.w = Math.ceil(bounds.maxX + pad) - this.x0; this.d = Math.ceil(bounds.maxZ + pad) - this.z0;
    this.kind = new Uint8Array(this.w * this.d);          // KIND.LOT: the plain the city stands on
    this.top = new Float32Array(this.w * this.d).fill(-1); // (its height: the topmost counts)
    this.high = new Uint8Array(this.w * this.d);          // how high the decks lie, hundredths of a unit
    this.shut = new Uint8Array(this.w * this.d);          // 1 a deck over it, 2 something hollow under it
    this.room = null;                                     // tenths of a unit to what must not be cut, at most 25.5
  }
  at(x, z) {
    const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0;
    return i < 0 || j < 0 || i >= this.w || j >= this.d ? KIND.DECK : this.kind[j * this.w + i];
  }
  /** u from (x, z) to the nearest thing that must not be cut. */
  clear(x, z) {
    const u = x - 0.5 - this.x0, v = z - 0.5 - this.z0, i = Math.floor(u), j = Math.floor(v);
    if (!this.room || i < 0 || j < 0 || i >= this.w - 1 || j >= this.d - 1) return 0;
    const o = j * this.w + i, R = this.room, a = u - i, b = v - j;
    return ((R[o] * (1 - a) + R[o + 1] * a) * (1 - b) + (R[o + this.w] * (1 - a) + R[o + this.w + 1] * a) * b) * 0.1;
  }
  /** What has been wiped out of a mesh since (a house that fell, with its plaza) is wiped out of the sheet its flat parts lie in. */
  follow() {
    for (const p of this.parts) {
      if (p.index.version === p.v) continue;
      p.v = p.index.version;
      const A = p.index.array, lie = p.lie.geometry.index, L = lie.array; let lo = -1, hi = -1, back = false;
      for (let i = 0; i < p.tris.length; i++) {
        const o = (p.first + i * 3), t = p.tris[i], gone = p.a[i] !== 0 && A[t] === 0, b = gone ? 0 : p.own[i * 3 + 1];
        if (!gone && A[t + 1] !== A[t]) { A[t + 1] = A[t + 2] = A[t]; back = true; } // (a run begun anew has put it back as it was built)
        if (L[o + 1] === b) continue;
        L[o] = gone ? 0 : p.own[i * 3]; L[o + 1] = b; L[o + 2] = gone ? 0 : p.own[i * 3 + 2];
        if (lo < 0) lo = o; hi = o + 3;
      }
      if (lo >= 0) { lie.addUpdateRange(lo, hi - lo); lie.needsUpdate = true; }
      if (back) { p.index.clearUpdateRanges(); p.index.needsUpdate = true; p.v = p.index.version; }
    }
  }
  /** Write one triangle that lies at height y. shut: 0 ground of a kind, 1 a deck, 2 something under the ground (every square it
   *  touches, not only those whose middle it covers: a coping is narrower than a square). */
  tri(ax, az, bx, bz, cx, cz, y, kind, shut = 0) {
    const x0 = this.x0, z0 = this.z0, w = this.w, more = shut ? 0.4 : 0;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - more - x0)), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) + more - x0));
    const j0 = Math.max(0, Math.floor(Math.min(az, bz, cz) - more - z0)), j1 = Math.min(this.d - 1, Math.floor(Math.max(az, bz, cz) + more - z0));
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (!den || i1 < i0 || j1 < j0) return;
    const ux = (bz - cz) / den, uz = (cx - bx) / den, vx = (cz - az) / den, vz = (ax - cx) / den;
    const ea = shut ? more * Math.hypot(ux, uz) : 1e-6, eb = shut ? more * Math.hypot(vx, vz) : 1e-6, ec = shut ? more * Math.hypot(ux + vx, uz + vz) : 1e-6;
    for (let j = j0; j <= j1; j++) {
      const dz = z0 + j + 0.5 - cz;
      for (let i = i0, o = j * w + i0; i <= i1; i++, o++) {
        const dx = x0 + i + 0.5 - cx, a = ux * dx + uz * dz, b = vx * dx + vz * dz;
        if (a < -ea || b < -eb || a + b > 1 + ec) continue;
        if (shut) { this.shut[o] |= shut; if (shut === 1 && y * 100 > this.high[o]) this.high[o] = Math.min(255, y * 100); } else if (y >= this.top[o]) { this.top[o] = y; this.kind[o] = kind; }
      }
    }
  }
  /** Water, holes under the streets, the ring, the edge of the world; then how far everything is from any of them. */
  finish({ isWater = null, hollow = null, arena = null } = {}) {
    const { w, d, kind, shut, x0, z0, bounds: B } = this, big = 255;
    const box = arena ? [arena, ...(arena.stands || [])].reduce((b, q) => [Math.min(b[0], q.x0 ?? q.cx - q.half), Math.max(b[1], q.x1 ?? q.cx + q.half), Math.min(b[2], q.z0 ?? q.cz - q.half), Math.max(b[3], q.z1 ?? q.cz + q.half)], [1e9, -1e9, 1e9, -1e9]) : null;
    // (past the edge of the play area the water goes on as it was at the edge; the level's own test may know nothing of it)
    const wet = (i, j) => { const x = x0 + i + 0.5, z = z0 + j + 0.5, ex = Math.min(B.maxX - 1, Math.max(B.minX + 1, x)), ez = Math.min(B.maxZ - 1, Math.max(B.minZ + 1, z)); return isWater(x, z) || ((ex !== x || ez !== z) && isWater(ex, ez)) ? 1 : 0; };
    if (isWater) { // (the middle of each three by three squares is asked; all nine only where its neighbours say otherwise: along a shore)
      const bw = Math.ceil(w / 3), bd = Math.ceil(d / 3), W = new Uint8Array(bw * bd);
      for (let b = 0; b < bd; b++) for (let a = 0; a < bw; a++) W[b * bw + a] = wet(Math.min(w - 1, a * 3 + 1), Math.min(d - 1, b * 3 + 1));
      for (let b = 0; b < bd; b++) for (let a = 0; a < bw; a++) {
        const v = W[b * bw + a]; let same = true;
        for (let q = Math.max(0, b - 1); q <= Math.min(bd - 1, b + 1) && same; q++) for (let p = Math.max(0, a - 1); p <= Math.min(bw - 1, a + 1); p++) if (W[q * bw + p] !== v) { same = false; break; }
        if (same && !v) continue;
        for (let j = b * 3; j < Math.min(d, b * 3 + 3); j++) for (let i = a * 3; i < Math.min(w, a * 3 + 3); i++) if (same || wet(i, j)) shut[j * w + i] |= 4;
      }
    }
    for (let j = 0, o = 0; j < d; j++) for (let i = 0; i < w; i++, o++) {
      let s = shut[o]; if (s & 2) s |= 8; if (kind[o] === KIND.WATER) s |= 4;
      if (box) { const x = x0 + i + 0.5, z = z0 + j + 0.5; if (x > box[0] - 3 && x < box[1] + 3 && z > box[2] - 3 && z < box[3] + 3) s |= 16; }
      if (s !== shut[o]) shut[o] = s;
    }
    // (the level's own word for what is open below: dear to ask, so every third square is, and round what it finds all of them)
    if (hollow) {
      const ask = [], put = (o) => { if (!(shut[o] & 32)) { shut[o] |= 32; ask.push(o); } };
      for (let j = 1; j < d - 1; j += 3) for (let i = 1; i < w - 1; i += 3) put(j * w + i);
      for (let n = 0; n < ask.length; n++) { const o = ask[n], i = o % w, j = (o - i) / w; if (!hollow(x0 + i + 0.5, z0 + j + 0.5)) continue; shut[o] |= 8; if (i > 1 && i < w - 2 && j > 1 && j < d - 2) for (const k of [1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1]) put(o + k); }
      for (let o = 0; o < shut.length; o++) shut[o] &= 31;
    }
    // (a deck of a few squares, or as thin as a wall, is no deck: it goes down with the ground)
    const seen = new Uint8Array(w * d), heap = [], way = [1, -1, w, -w];
    for (let o = w; o < w * (d - 1); o++) {
      if (shut[o] !== 1 || seen[o]) continue;
      let n = 0, moored = false, broad = false; heap.length = 0; heap.push(o); seen[o] = 1;
      for (; n < heap.length; n++) {
        let round = 0;
        for (const k of way) {
          const q = heap[n] + k; if (q < 0 || q >= shut.length) continue;
          if (shut[q]) round++;
          if (shut[q] > 1) moored = true; else if (shut[q] === 1 && !seen[q]) { seen[q] = 1; heap.push(q); }
        }
        if (round === 4) broad = true;
      }
      // (a coping stands a little off the water's squares, which are only as fine as the level's own)
      if (!moored && !broad && isWater) for (let c = 0; c < n && !moored; c += 7) { const i = heap[c] % w, j = (heap[c] - i) / w; for (let k = 0; k < 8 && !moored; k++) moored = isWater(x0 + i + 0.5 + Math.cos(k * 0.785) * 4, z0 + j + 0.5 + Math.sin(k * 0.785) * 4); }
      if (!moored && (n < SPECK || !broad)) for (const q of heap) shut[q] = 0;
    }
    for (let o = 0; o < kind.length; o++) { const s = shut[o]; if (s) kind[o] = s & 16 ? KIND.DECK : s & 8 ? KIND.HOLLOW : s & 4 && !(s & 1) ? KIND.WATER : KIND.DECK; }
    if (isWater) this._piers();
    const R = this.room = new Uint8Array(w * d);
    for (let o = 0; o < R.length; o++) R[o] = isBlocked(kind[o]) ? 0 : big;
    for (let i = 0; i < w; i++) R[i] = R[(d - 1) * w + i] = 0;
    for (let j = 0; j < d; j++) R[j * w] = R[j * w + w - 1] = 0;
    chamfer(R, w);
    this.top = this.shut = null;
    return this;
  }
  /** A pier as low as the street is known by its shape: land less than 2 PIER wide with water, or a quay's edge, nearly all round it.
   *  Looked for on squares of two units: what no disc of that size that fits on the land can reach. */
  _piers() {
    const { w, d, kind } = this, cw = w >> 1, cd = d >> 1, wet = new Uint8Array(cw * cd), far = new Uint8Array(cw * cd), r = PIER * 5; // (ten to a step of two units)
    for (let j = 0, o = 0; j < cd; j++) for (let i = 0; i < cw; i++, o++) { const q = j * 2 * w + i * 2, k = (kind[q] === KIND.WATER) + (kind[q + 1] === KIND.WATER) + (kind[q + w] === KIND.WATER) + (kind[q + w + 1] === KIND.WATER); if (k > 1) wet[o] = 1; }
    for (let o = 0; o < far.length; o++) far[o] = wet[o] ? 0 : 200;
    chamfer(far, cw);
    // (decks beside the water are the quay's edge)
    for (let j = 0, o = 0; j < cd; j++) for (let i = 0; i < cw; i++, o++) if (far[o] && far[o] < 60 && kind[j * 2 * w + i * 2] === KIND.DECK) wet[o] = 1;
    for (let o = 0; o < far.length; o++) far[o] = wet[o] ? 0 : 200;
    chamfer(far, cw);
    const near = new Uint8Array(cw * cd); // (how far from the middle of a disc that fits)
    for (let o = 0; o < near.length; o++) near[o] = far[o] > r ? 0 : 200;
    chamfer(near, cw);
    const heap = [], seen = new Uint8Array(cw * cd), thin = (o) => !wet[o] && near[o] > r + 4;
    for (let s = cw + 1; s < wet.length - cw - 1; s++) {
      if (seen[s] || !thin(s)) continue;
      let sea = 0, land = 0; heap.length = 0; heap.push(s); seen[s] = 1;
      for (let n = 0; n < heap.length; n++) for (const k of [1, -1, cw, -cw]) { const q = heap[n] + k; if (q < 0 || q >= wet.length) continue; if (wet[q]) sea++; else if (!thin(q)) land++; else if (!seen[q]) { seen[q] = 1; heap.push(q); } }
      if (heap.length < 12 || sea < land * 2.5) continue;
      for (const o of heap) { const q = ((o / cw) | 0) * 2 * w + (o % cw) * 2; for (const p of [q, q + 1, q + w, q + w + 1]) if (!isBlocked(kind[p])) kind[p] = KIND.DECK; }
    }
  }
  /** How high the deck at (x, z) lies; 0 where there is none. */
  deckTop(x, z) {
    const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0, o = j * this.w + i;
    return i < 0 || j < 0 || i >= this.w || j >= this.d || this.kind[o] !== KIND.DECK ? 0 : this.high[o] / 100;
  }
}

/** A material that is not drawn across a hole (what lies flat on the ground: cracks, dust, prints, scorch). */
export function outsideHoles(m) {
  m.stencilWrite = true; m.stencilRef = HOLE; m.stencilFunc = THREE.NotEqualStencilFunc;
  m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
  return m;
}
/** A copy of a ground material that leaves the marked holes open. (clone() leaves the shader hooks behind.) alone: nothing else
 *  is drawn with it, now or in the next city: then it is that material itself, and whoever makes it glow or fade still has it. */
const _cut = new WeakMap(), _copies = new Set(), _lent = new Set();
function cuttable(m, alone = false) {
  if (m.userData.groundCut) return m;
  if (alone) { outsideHoles(m).userData.groundCut = true; _lent.add(m); return m; }
  let c = _cut.get(m);
  if (!c) {
    c = m.clone();
    c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    if (m.isShaderMaterial) c.uniforms = m.uniforms;
    c.name = m.name; c.defines = m.defines ? { ...m.defines } : m.defines;
    outsideHoles(c).userData.groundCut = true;
    _cut.set(m, c);
  }
  _copies.add(c);
  return c;
}
/** A new city: a material of the last one that was cut itself is as it was again (it may be a wall's here); its copies are
 *  handed back by sweep(), once what this city draws is linked: a program both use is not built twice. */
let _old = [];
function giveBack() {
  for (const m of _lent) { m.stencilWrite = false; m.stencilFunc = THREE.AlwaysStencilFunc; delete m.userData.groundCut; }
  _lent.clear(); _old = [..._copies, ..._old]; _copies.clear();
}
export function sweep() { for (const c of _old) if (!_copies.has(c)) c.dispose(); _old = []; }

/** World positions of a geometry's corners (x, y, z), its own numbers where nothing turns or moves them. */
let _W = new Float32Array(0), _T = new Uint32Array(4096);
const _I = new THREE.Matrix4();
function corners(P, M) {
  const e = M.elements, n = P.count, plain = P.isBufferAttribute && P.itemSize === 3 && P.array instanceof Float32Array && !P.normalized;
  if (plain && e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[1] && !e[2] && !e[4] && !e[6] && !e[8] && !e[9] && !e[12] && !e[13] && !e[14]) return P.array;
  if (_W.length < n * 3) _W = new Float32Array(Math.ceil(n * 3.6));
  const A = P.isInterleavedBufferAttribute ? P.data.array : P.array, step = P.isInterleavedBufferAttribute ? P.data.stride : P.itemSize, k = P.normalized ? 1 / { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[A.constructor.name] || 1 : 1;
  for (let i = 0, o = 0, q = P.offset || 0; i < n; i++, o += 3, q += step) {
    const x = A[q] * k, y = A[q + 1] * k, z = A[q + 2] * k;
    _W[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; _W[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; _W[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  return _W;
}
const _skip = ['rubblePool', 'vfxPool', 'groundView', 'lodFar', 'contactShadow', 'groundDust', 'carBatch', 'festivalPeople', 'rubbleHeap', 'fallWreck'];
const PAINT = /line|yellow|white|zebra|paint/i, WET = /^chi-water/, HOUSES = /skin|masonry|smooth|stone/i; // (HOUSES: the pictures whole quarters are drawn with)

/** The squares that houses stand on: what belongs to one stands until all of it goes. */
function lots(S, houses) {
  const own = new Uint8Array(S.w * S.d);
  for (const b of houses || []) {
    const o = b.obb, c = o ? o.c : 1, s = o ? o.s : 0, hw = (o ? o.hw : b.w / 2) + 0.3, hd = (o ? o.hd : b.d / 2) + 0.3, ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd;
    for (let j = Math.max(0, Math.floor(b.z - ez - S.z0)); j < Math.min(S.d, b.z + ez - S.z0); j++) for (let i = Math.max(0, Math.floor(b.x - ex - S.x0)); i < Math.min(S.w, b.x + ex - S.x0); i++) {
      const dx = S.x0 + i + 0.5 - b.x, dz = S.z0 + j + 0.5 - b.z; if (Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd) own[j * S.w + i] = 1;
    }
  }
  return own;
}

// (two functions of their own, and not a part of readGround: that one runs once, and the browser makes fast what is called again and again)
let _U = new Uint32Array(1 << 16);
/** The triangles that do not reach over the decks, into _U: three in four are walls. Returns how many. */
function under(W, ix, n, e5, e13, U) {
  let k = 0;
  if (ix) { for (let t = 0; t < n; t += 3) if (!(W[ix[t] * 3 + 1] * e5 + e13 > DECK_TOP || W[ix[t + 1] * 3 + 1] * e5 + e13 > DECK_TOP || W[ix[t + 2] * 3 + 1] * e5 + e13 > DECK_TOP)) U[k++] = t; }
  else for (let t = 0; t < n; t += 3) if (!(W[t * 3 + 1] * e5 + e13 > DECK_TOP || W[t * 3 + 4] * e5 + e13 > DECK_TOP || W[t * 3 + 7] * e5 + e13 > DECK_TOP)) U[k++] = t;
  return k;
}
/** What each of those is: ground (written into S), a deck, a hollow, a thing that stands. Into isLow: 1 broad, 2 a bit; into _T: what may go down with the ground. */
function sieve(S, W, ix, near, highs, E, kind, owned, isLow, goes, over, trodden, firm) {
  const e0 = E[0], e4 = E[4], e8 = E[8], e12 = E[12], e2 = E[2], e6 = E[6], e10 = E[10], e14 = E[14], e5 = E[5], e13 = E[13];
  let lows = 0, wides = 0, lies = 0, broad = 0, stands = false, nt = 0;
  for (let q = 0; q < near; q++) {
    const t = _U[q], a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3;
    const ay = W[a + 1] * e5 + e13, by = W[b + 1] * e5 + e13, cy = W[c + 1] * e5 + e13;
    const y1 = ay > by ? (ay > cy ? ay : cy) : by > cy ? by : cy, y0 = ay < by ? (ay < cy ? ay : cy) : by < cy ? by : cy;
    if (goes && y0 >= -0.3) _T[nt++] = t;
    const ax = W[a] * e0 + W[a + 1] * e4 + W[a + 2] * e8 + e12, az = W[a] * e2 + W[a + 1] * e6 + W[a + 2] * e10 + e14, bx = W[b] * e0 + W[b + 1] * e4 + W[b + 2] * e8 + e12, bz = W[b] * e2 + W[b + 1] * e6 + W[b + 2] * e10 + e14;
    const cx = W[c] * e0 + W[c + 1] * e4 + W[c + 2] * e8 + e12, cz = W[c] * e2 + W[c + 1] * e6 + W[c + 2] * e10 + e14, twice = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), area = Math.abs(twice) / 2;
    // (the bed of a river drawn as one sheet under the whole city: a crater is deeper)
    if (y1 < -0.9 && y1 - y0 < 0.01 && area > 10000) { lows++; wides++; lies += 1e6; broad += 1e6; if (isLow) isLow[t / 3] = 1; continue; }
    if (y1 < FLAT && y0 > -0.03) { const wide = Math.abs(ax - bx) + Math.abs(az - bz) > 2.5 || Math.abs(bx - cx) + Math.abs(bz - cz) > 2.5; lows++; lies += area; if (wide) { broad += area; wides++; } if (isLow) isLow[t / 3] = wide ? 1 : 2; if (!over && !trodden && area > 0) S.tri(ax, az, bx, bz, cx, cz, y1, kind); continue; }
    if (isLow && y1 < KERB && y0 > -0.03 && !trodden && Math.max(Math.abs(ax - bx), Math.abs(bx - cx), Math.abs(cx - ax), Math.abs(az - bz), Math.abs(bz - cz), Math.abs(cz - az)) > LONG) {
      const i = Math.floor((ax + bx + cx) / 3) - S.x0, j = Math.floor((az + bz + cz) / 3) - S.z0;
      if (i >= 0 && j >= 0 && i < S.w && j < S.d && !owned[j * S.w + i]) { isLow[t / 3] = 1; lows++; wides++; lies += area; broad += area; } else highs++;
    } else highs++;
    if (area < 1e-4 || trodden) { if (y1 < DECK_TOP && y0 > -0.3) stands = true; continue; }
    // (a cutting's floor, a tunnel's ceiling under the street: whatever it is made of, there is no ground there to break)
    if (y1 < -0.05) { if (y1 > -UNDER && area > 0.05) S.tri(ax, az, bx, bz, cx, cz, y1, kind, 2); continue; }
    if (y1 <= DECK_TOP) stands = true;
    if (y1 <= DECK_TOP && y0 > 0 && firm && (y1 - y0) ** 2 < area * 0.06) S.tri(ax, az, bx, bz, cx, cz, y1, KIND.DECK, 1);
  }
  return { lows, highs, wides, lies, broad, stands, nt };
}
/** The box round a geometry's corners. */
function boxOf(g) {
  const P = g.attributes.position, A = P.array;
  if (!P.isBufferAttribute || P.itemSize !== 3 || !(A instanceof Float32Array) || P.normalized || g.morphAttributes.position || !P.count) return g.computeBoundingBox();
  let a = Infinity, b = Infinity, c = Infinity, d = -Infinity, e = -Infinity, f = -Infinity;
  for (let i = 0, n = P.count * 3; i < n; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; }
  g.boundingBox = new THREE.Box3(new THREE.Vector3(a, b, c), new THREE.Vector3(d, e, f));
}

/** Go through a built city. Returns its GroundSurface. skip: objects that are not the city's; lean: a phone, with no draws to spare. */
export function readGround(scene, world, skip = null, lean = false) {
  const S = new GroundSurface(world.bounds), report = [], sheets = S.sheets = [], laid = new Map(), low = [], mixed = [], breadth = new Map();
  const T0 = performance.now();
  giveBack(); S.parts = []; // (meshes that stand, whose triangles on the ground have moved into a sheet: GroundSurface.follow)
  const owned = lots(S, world.buildings), uses = new Map(), count = (k) => uses.set(k, (uses.get(k) || 0) + 1); scene.traverse((o) => { if (o.isMesh) { count(o.geometry); for (const m of [].concat(o.material)) count(m); } });
  const alone = (m) => uses.get(m) === 1 && !m.userData.shared;
  for (const o of [...scene.children]) {
    const m = o.material, g = o.geometry, u = o.userData;
    if (!o.isMesh || !g || !g.attributes.position || !m || Array.isArray(m) || o.isSkinnedMesh || (skip && skip.has(o)) || _skip.some((k) => u[k]) || WET.test(m.customProgramCacheKey())) continue;
    const P = g.attributes.position;
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (!g.boundingBox) boxOf(g);
    _box.copy(g.boundingBox).applyMatrix4(o.matrix);
    // (a mesh nobody else draws, that stands still: only such a one is taken apart. One copy of itself counts as one)
    const own = uses.get(g) === 1 && !g.userData.shared && !g.userData.template && !g.morphAttributes.position, single = own && o.isInstancedMesh && o.count === 1, M = single ? new THREE.Matrix4() : o.matrix;
    if (single) { o.getMatrixAt(0, M); M.premultiply(o.matrix); _box.copy(g.boundingBox).applyMatrix4(M); }
    else if (o.isInstancedMesh) {
      // (paint and words laid in the street a few at a time: cut like any sheet, as long as all of them lie)
      if (!(o.count > 0) || o.count > 400 || _box.max.y - _box.min.y > 0.3) continue;
      let hi = -9, lo = 9;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _M); _box.copy(g.boundingBox).applyMatrix4(_M).applyMatrix4(o.matrix); hi = Math.max(hi, _box.max.y); lo = Math.min(lo, _box.min.y); }
      if (hi < FLAT && lo > -0.03) { report.push([o.name || '', m.name || '', kindOf(m, o.name), o.count, 0, +lo.toFixed(3), +hi.toFixed(3), '', m.map ? 1 : 0, 'over', 'instanced']); o.material = cuttable(m, alone(m)); sheets.push({ mesh: o, order: o.renderOrder }); }
      continue;
    }
    if (_box.min.y > DECK_TOP) continue;
    const trodden = o.name === 'park trodden', named = !!(m.userData && m.userData.chicagoSurface && m.userData.chicagoSurface.kind <= 2), kind = kindOf(m, o.name);
    const ix = g.index ? g.index.array : null, n = ix ? g.index.count : P.count;
    // (numbers that lie there plain are turned as they are needed: three in four belong to walls far over the street)
    const plain = P.isBufferAttribute && P.itemSize === 3 && P.array instanceof Float32Array && !P.normalized && Math.abs(M.elements[1]) + Math.abs(M.elements[9]) < 1e-9, W = plain ? P.array : corners(P, M);
    const E = plain ? M.elements : _I.elements, e5 = E[5], e13 = E[13], goes = own && !u.backdrop && !u.outerGround && !m.transparent;
    const firm = named || (kind !== KIND.LOT && !HOUSES.test(m.name || '')), flat = _box.max.y < FLAT && _box.min.y > -0.03, over = m.transparent || (!named && m.polygonOffset && m.polygonOffsetFactor < 0) || PAINT.test(m.name || '') || u.outerGround || u.backdrop;
    const isLow = flat ? null : new Uint8Array(n / 3);
    if (_U.length < n / 3) _U = new Uint32Array(Math.ceil(n / 3 * 1.3));
    if (goes && _T.length < n / 3) _T = new Uint32Array(Math.ceil(n / 3 * 1.3));
    const near = under(W, ix, n, e5, e13, _U), { lows, highs, wides, lies, broad, stands, nt } = sieve(S, W, ix, near, n / 3 - near, E, kind, owned, isLow, goes, over, trodden, firm);
    const mixes = lows && highs && own;
    if (mixes) { mixed.push({ o, M, tris: goes && nt ? _T.slice(0, nt) : null, isLow, lows, highs, wides, lies, top: _box.max.y }); const like = likeOf(o); breadth.set(like, (breadth.get(like) || 0) + broad); }
    else if (stands && goes && nt) low.push([o, M, _T.slice(0, nt), null]);
    if (!lows) continue;
    report.push([o.name || '', m.name || '', kind, lows, highs, +_box.min.y.toFixed(3), +_box.max.y.toFixed(3), m.color ? m.color.getHexString() : '', m.map ? 1 : 0, over ? 'over' : '', m.transparent ? 'tr' : '', Math.round(Math.min(lies, 999999))]);
    if (!highs) { o.material = cuttable(m, alone(m)); sheets.push({ mesh: o, order: o.renderOrder }); }
  }
  // What lies and stands in one mesh. A sheet with no more than kerbs on it is cut as it is. From others the broad triangles that lie
  // are taken out into a sheet, if there are enough of them to be worth a draw. Small bits (fallen leaves, dashes of paint, a doorstep)
  // go down with the ground, as all low things do. (isLow: 1 broad, 2 a bit; gone: which of them do not go down)
  for (const { o, M, tris, isLow, lows, highs, wides, lies, top } of mixed) {
    const m = o.material, P = o.geometry.attributes.position, e = M.elements, sinks = tris && P.array instanceof Float32Array && !P.isInterleavedBufferAttribute && Math.abs(e[5] - 1) < 1e-3 && Math.abs(e[1]) + Math.abs(e[9]) < 1e-4;
    let gone = 0;
    if (top < 0.2 || (top < 1.1 && (lean || highs < lows * 0.1))) { gone = 3; o.material = cuttable(m, alone(m)); o.castShadow = false; sheets.push({ mesh: o, order: o.renderOrder }); }
    else if (!sinks) { if (lies > 4) lay(laid, S, o, M, corners(P, M), isLow, lows, 3); }
    else if (wides && breadth.get(likeOf(o)) >= (lean ? 10000 : 25)) { gone = 1; lay(laid, S, o, M, corners(P, M), isLow, wides, 1); }
    else if (wides) { // (too wide to bend down and no draw for it: a floor that does not break)
      const W = corners(P, M), ix = o.geometry.index ? o.geometry.index.array : null;
      for (let t = 0; t < isLow.length; t++) if (isLow[t] & 1) {
        const a = (ix ? ix[t * 3] : t * 3) * 3, b = (ix ? ix[t * 3 + 1] : t * 3 + 1) * 3, c = (ix ? ix[t * 3 + 2] : t * 3 + 2) * 3;
        if (Math.abs((W[b] - W[a]) * (W[c + 2] - W[a + 2]) - (W[c] - W[a]) * (W[b + 2] - W[a + 2])) > 32) S.tri(W[a], W[a + 2], W[b], W[b + 2], W[c], W[c + 2], Math.max(W[a + 1], 0.01), KIND.DECK, 1);
      }
    }
    if (sinks) low.push([o, M, tris, gone ? isLow : null, gone]);
  }
  const T1 = performance.now();
  for (const l of laid.values()) {
    const g = new THREE.BufferGeometry();
    for (const id in l.at) { const src = l.at[id][0], A = new (src.array.constructor)(l.n * src.itemSize); let k = 0; for (const a of l.at[id]) { A.set(a.array, k); k += a.array.length; } g.setAttribute(id, new THREE.BufferAttribute(A, src.itemSize, src.normalized)); }
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(l.ix), 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    const lie = l.single ? new THREE.InstancedMesh(g, cuttable(l.m), 1) : new THREE.Mesh(g, cuttable(l.m)); // (drawn the way its like is: no other program)
    if (l.single) lie.setMatrixAt(0, _M.identity());
    for (const k of ['backdrop', 'outerGround']) if (l.u[k]) { lie.userData[k] = true; lie.frustumCulled = false; }
    lie.castShadow = false; lie.receiveShadow = l.receive; lie.matrixAutoUpdate = false; lie.updateMatrix(); lie.renderOrder = l.order; lie.name = (l.m.name || 'ground') + ' (lying)'; lie.userData.ownIndex = true;
    scene.add(lie); sheets.push({ mesh: lie, order: l.order });
    for (const p of l.parts) { p.lie = lie; S.parts.push(p); }
  }
  const T2 = performance.now();
  const cuts = world.cut, drop = world.drop;
  S.finish({ isWater: world.isWater, arena: world.arena, hollow: cuts || drop ? (x, z) => !!((cuts && cuts(x, z)) || (drop && drop(x, z) > 0.2)) : null });
  const T3 = performance.now();
  S.low = new LowThings(low, S, owned);
  S.ms = [T1 - T0, T2 - T1, T3 - T2, performance.now() - T3].map(Math.round); S.ms.push(S.low.size, S.low.pos.length, [...laid.values()].map((l) => l.m.name + ':' + l.n).join(' '));
  S.report = report;
  return S;
}

/** Meshes whose triangles may lie in one sheet. */
const namesOf = (g) => Object.keys(g.attributes).filter((k) => g.attributes[k].isBufferAttribute && !g.attributes[k].isInstancedBufferAttribute);
const likeOf = (o, g = o.geometry) => o.material.uuid + '|' + !!o.isInstancedMesh + !!o.userData.backdrop + !!o.userData.outerGround + '|' + o.receiveShadow + '|' + o.renderOrder + '|' + namesOf(g).map((k) => k + g.attributes[k].itemSize + g.attributes[k].array.constructor.name).join();

/** The triangles of a mesh that lie on the ground (a kerb's stone in a quay, a plaza in the one mesh of a hundred houses) go into
 *  a sheet of their own, one for all meshes of a material. In the mesh they came from they stay, without area, their first corner
 *  still named: a house that falls wipes its own stretch of that index, and follow() sees it and wipes them in the sheet too. */
function lay(laid, S, o, M, W, isLow, lows, which) {
  const g = o.geometry, m = o.material, names = namesOf(g), key = likeOf(o);
  let l = laid.get(key);
  if (!l) laid.set(key, l = { m, u: o.userData, single: o.isInstancedMesh, receive: o.receiveShadow, order: o.renderOrder, at: Object.fromEntries(names.map((k) => [k, []])), ix: [], n: 0, parts: [] });
  const ix = g.index ? g.index.array : null, nv = g.attributes.position.count, to = new Int32Array(nv).fill(-1), take = [], tris = new Uint32Array(lows), first = l.ix.length; let u = 0;
  for (let t = 0; t < isLow.length; t++) if (isLow[t] & which) { tris[u++] = t * 3; for (let k = 0; k < 3; k++) { const v = ix ? ix[t * 3 + k] : t * 3 + k; if (to[v] < 0) { to[v] = l.n + take.length; take.push(v); } l.ix.push(to[v]); } }
  const still = W === g.attributes.position.array;
  for (const k of names) {
    const a = g.attributes[k], s = a.itemSize, out = new a.array.constructor(take.length * s);
    if (k === 'position') for (let i = 0; i < take.length; i++) { const v = take[i] * 3; out[i * 3] = W[v]; out[i * 3 + 1] = W[v + 1]; out[i * 3 + 2] = W[v + 2]; }
    else for (let i = 0; i < take.length; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.array[take[i] * s + c];
    if (k === 'normal' && !still) { const N = new THREE.BufferAttribute(out, 3, a.normalized); N.applyNormalMatrix(_N.getNormalMatrix(M)); }
    l.at[k].push({ array: out, itemSize: s, normalized: a.normalized });
  }
  l.n += take.length;
  if (ix) { for (const t of tris) ix[t + 1] = ix[t + 2] = ix[t]; g.index.needsUpdate = true; l.parts.push({ index: g.index, v: g.index.version, tris, first, a: Uint32Array.from(tris, (t) => ix[t]), own: Uint32Array.from(l.ix.slice(first)) }); }
  else { const on = new Uint32Array((isLow.length - lows) * 3); let k = 0; for (let t = 0; t < isLow.length; t++) if (!(isLow[t] & which)) { on[k++] = t * 3; on[k++] = t * 3 + 1; on[k++] = t * 3 + 2; } on.ground = true; g.setIndex(new THREE.BufferAttribute(on, 1)); }
}
const _M = new THREE.Matrix4(), _N = new THREE.Matrix3();

/** What stands low on the ground and belongs to a mesh of many things (kerbs, walls, hedges, steps): each corner by the tile it
 *  stands in. Where the ground goes down, they go down with it. */
const EVERY = 3, MANY = 12; // (frames; more tiles than that on the move at once, where a building comes down: half as often)
class LowThings {
  constructor(list, S, own) {
    // (its tiles are the field's, so that each of those has one of these to set down and no more)
    const T = TILE, x0 = this.x0 = Math.floor(S.x0 / T), z0 = this.z0 = Math.floor(S.z0 / T), tw = this.w = Math.ceil((S.x0 + S.w) / T) - x0 + 1, td = this.d = Math.ceil((S.z0 + S.d) / T) - z0 + 1, count = new Uint32Array(tw * td + 1), marks = [];
    this.pos = []; this.done = new Map(); this.moved = new Map(); this.todo = new Set(); this.turn = 0;
    const inT = (x, z) => { const i = Math.floor(x / T) - x0, j = Math.floor(z / T) - z0; return i < 0 || j < 0 || i >= tw || j >= td ? -1 : j * tw + i; };
    let total = 0;
    for (const [o, M, tris, laid, gone] of list) {
      const P = o.geometry.attributes.position, e = M.elements, src = o.geometry.index ? o.geometry.index.array : null;
      if (!(P.array instanceof Float32Array) || P.isInterleavedBufferAttribute || Math.abs(e[5] - 1) > 1e-3 || Math.abs(e[1]) + Math.abs(e[9]) > 1e-4) continue;
      const A = P.array, use = new Uint8Array(P.count), from = src && !src.ground ? src : null; let any = 0, v0 = P.count, v1 = 0;
      // (laid: what has gone into a sheet of its own is not to be moved; a mesh without an index has one by now, in another order)
      for (let q = 0; q < tris.length; q++) { const t = tris[q]; if (laid && laid[t / 3] & gone) continue; for (let k = 0; k < 3; k++) { const v = from ? from[t + k] : t + k; use[v] = 1; if (v < v0) v0 = v; if (v > v1) v1 = v; } }
      const at = new Uint32Array(Math.max(0, v1 - v0 + 1) * 2);
      for (let v = v0; v <= v1; v++) {
        if (!use[v]) continue;
        const x = A[v * 3] * e[0] + A[v * 3 + 1] * e[4] + A[v * 3 + 2] * e[8] + e[12], z = A[v * 3] * e[2] + A[v * 3 + 1] * e[6] + A[v * 3 + 2] * e[10] + e[14], i = Math.floor(x) - S.x0, j = Math.floor(z) - S.z0;
        if (i < 0 || j < 0 || i >= S.w || j >= S.d || own[j * S.w + i] || !S.room[j * S.w + i]) continue;
        const k = inT(x, z); if (k < 0) continue; at[any * 2] = v; at[any * 2 + 1] = k; count[k]++; any++;
      }
      if (any) { marks.push([this.pos.length, at.subarray(0, any * 2)]); this.pos.push({ P, M }); total += any; }
    }
    this.start = new Uint32Array(count.length + 1); for (let k = 0; k < count.length; k++) this.start[k + 1] = this.start[k] + count[k];
    this.mesh = new Uint16Array(total); this.vert = new Uint32Array(total);
    const fill = this.start.slice();
    for (const [m, at] of marks) for (let q = 0; q < at.length; q += 2) { const o = fill[at[q + 1]]++; this.mesh[o] = m; this.vert[o] = at[q]; }
  }
  get size() { return this.vert.length; }
  /** A blow has written page p of the field: what stands in that tile goes along with it. */
  stir(F, p) {
    const tx = F.tx[p], tz = F.tz[p], k = tx * 65536 + tz, t0 = F.first[p], t1 = F.ends[p], whole = t1 < 0; // (whole: made room and made anew, no blow in it so far)
    let q = this.moved.get(k);
    if (q ? q.p === p && q.rev === F.rev[p] : whole) return; // (only its light is new)
    if (!q) this.moved.set(k, q = { x: tx * TILE, z: tz * TILE, p, rev: 0, t0, t1, is: 1 });
    q.p = p; q.rev = F.rev[p]; this.still = false;
    if (whole) q.is = -1; else { q.t0 = t0; q.t1 = t1; q.is = 1; }
  }
  /** Once a frame. Each tile while it moves, and once when it is done; a clock set back (Kaiju Cam) sets them up again. A tile has its
   *  turn every EVERY frames: a street that goes down for a third of a second under its own dust does not show it. */
  run(F, now) {
    // (the field was full and a tile made room for another: the street there is whole again, and what stands on it comes up)
    if (F.drops !== this.drops) { this.drops = F.drops; for (const [k, q] of this.moved) if (F.page(q.x / TILE, q.z / TILE) < 0) { this.moved.delete(k); this._over(q); } }
    if (!this.still || now < this.was) this._moving(now);
    this.was = now;
    if (!this.todo.size) return;
    const n = this.todo.size > MANY ? EVERY * 2 : EVERY; this.turn = (this.turn + 1) % n;
    for (const k of this.todo) if (k % n === this.turn) { this.todo.delete(k); this._tile(k, F); }
  }
  _moving(now) {
    this.still = true;
    for (const q of this.moved.values()) {
      const want = now <= q.t0 ? 0 : now >= q.t1 ? 2 : 1; if (want < 2) this.still = false;
      if (want !== 1 && q.is === want) continue;
      q.is = want; this._over(q);
    }
  }
  /** Something round (x, z) has been trodden flat, on the street as it was (propFall.js fellHooks): down into the hole with it. */
  touch(x, z, r) { for (const q of this.moved.values()) if (x + r > q.x - 1 && x - r < q.x + TILE + 1 && z + r > q.z - 1 && z - r < q.z + TILE + 1) { q.is = -1; this.still = false; } }
  /** All as it was built. */
  reset() {
    for (const [k, d] of this.done) {
      const a = this.start[k]; let P = null;
      for (let i = 0; i < d.put.length; i++) { const Q = this.pos[this.mesh[a + i]].P, o = this.vert[a + i] * 3 + 1; if (Q.array[o] !== d.put[i] || d.put[i] === d.base[i]) continue; Q.array[o] = d.base[i]; if (Q !== P) { P = Q; P.clearUpdateRanges(); P.needsUpdate = true; } }
    }
    this.done.clear(); this.moved.clear(); this.todo.clear();
  }
  /** What stands in this tile of the field is to be put where the ground is now: noted, and done when its turn comes. */
  _over(q) {
    const i = Math.round(q.x / TILE) - this.x0, j = Math.round(q.z / TILE) - this.z0, k = j * this.w + i;
    if (i >= 0 && j >= 0 && i < this.w && j < this.d && this.start[k + 1] > this.start[k]) this.todo.add(k);
  }
  _tile(k, F) {
    const a = this.start[k], b = this.start[k + 1]; if (!(b > a)) return;
    let d = this.done.get(k); if (!d) this.done.set(k, d = { base: new Float32Array(b - a).fill(NaN), put: new Float32Array(b - a).fill(NaN) });
    const X = (k % this.w + this.x0) * TILE, Z = (Math.floor(k / this.w) + this.z0) * TILE;
    let m = -1, P = null, e = null, from = -1, to = -1, p = F.page(X / TILE, Z / TILE); if (p >= 0 && F.now < F.first[p]) p = -1;
    const send = () => { if (from >= 0) { P.addUpdateRange(from * 3, (to - from + 1) * 3); P.needsUpdate = true; from = -1; } };
    for (let q = a; q < b; q++) {
      if (this.mesh[q] !== m) { send(); m = this.mesh[q]; P = this.pos[m].P; e = this.pos[m].M.elements; }
      const A = P.array, v = this.vert[q], o = v * 3, lx = A[o], lz = A[o + 2], h = p < 0 ? 0 : F.heightIn(p, e[0] * lx + e[8] * lz + e[12] - X, e[2] * lx + e[10] * lz + e[14] - Z);
      // (something else has laid it down in the meantime: that is where it stands now)
      if (A[o + 1] !== d.put[q - a]) d.base[q - a] = A[o + 1];
      // (down in the hole it is under the earth: a hedge laid over a crater like a ribbon is no hedge. And a leaf, a dash of paint:
      // where the street is broken it is on the plates' picture; LIP: what the field says of a place before its blow)
      const under = Math.min(1, Math.max(0, (-h - 0.25) / 0.45)), b0 = d.base[q - a], y = Math.fround(b0 < FLAT && Math.abs(h) > 0.02 && Math.abs(h - LIP) > 0.02 ? h - 0.5 : b0 * (1 - under) + h - 0.3 * under);
      d.put[q - a] = y; if (y === A[o + 1]) continue;
      A[o + 1] = y;
      if (from >= 0 && v - to > 24) send();
      if (from < 0) from = v;
      to = v;
    }
    send();
  }
}
