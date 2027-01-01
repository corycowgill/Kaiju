// The ground's damage, as numbers: how far every spot of the street has sunk or been thrown up, and how broken it is.
//
// The streets are flat sheets, one mesh for a whole city's asphalt. Nothing of them is ever changed. What a stomp, a
// fallen tower or a bomb does to the ground is written here instead, into a height field that exists only where something
// has happened: tiles of TILE units, samples CELL apart, made when a blow first touches them. groundView.js cuts the
// sheets open where the field says broken and draws the broken ground in the hole; everything that stands on the street
// asks heightAt() how deep it stands.
//
// A blow is a stamp: a shape (bowl and rim, trench, moat round a lot) evaluated at every sample it reaches, held back by
// what must not be cut (a standing house's walls, water, a deck, a tunnel's roof), and added to what is there already.
// Hard ground (asphalt, paving) breaks along plates: a plate is broken whole or not at all. Soft ground (grass, earth,
// sand) gives way in a ragged line.
//
// No three.js in here: it runs in node (tools/ground_field_test.mjs). Units: the game's, 0.2 u a metre. No Math.random:
// the same blows leave the same ground, for the perf bench and for a replay.

export const CELL = 0.5;              // u between two samples
export const TILE = 8;                // u along a tile
export const N = TILE / CELL;         // cells along a tile
export const PAGE = N + 3;            // samples along a tile's page: its N + 1 corners and one more each side (for slopes at the seam)
export const AREA = PAGE * PAGE;
export const PLATE = 2;               // u: the plates hard ground breaks into, one to a square of this size (TILE is a whole number of them)
export const JITTER = 0.72;           // how far a plate's middle strays in its square
export const MAX_DEPTH = 3.6, MAX_RIM = 1.9;
export const LIP = 0.05;              // u: the edge of a cut never lies lower than this: no gap to look through where the sheets end
export const RISE = 0.16;             // s a spot takes to go down once the blow's front has reached it

/** What the ground is made of at a spot (groundSurface.js works it out when a city is built). */
export const KIND = { LOT: 0, ASPHALT: 1, PAVING: 2, BRICK: 3, GRASS: 4, SOIL: 5, SAND: 6, GRAVEL: 7, DECK: 8, HOLLOW: 9, WATER: 10 };
/** Ground that breaks into plates. */
export const isHard = (k) => k <= 3;
/** Not ground at all: never cut, never printed. */
export const isBlocked = (k) => k >= 8;

// ------------------------------------------------------------------ dice that the shader can throw too
// (whole numbers of 32 bits, so that the plates the vertex shader draws are the plates the field was broken along)
/** 0..1 from a square of a grid and a number s. */
export function hash2(ix, iz, s) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** The middle of the plate of square (ix, iz). */
export const plateX = (ix, iz) => (ix + 0.5 + (hash2(ix, iz, 1) - 0.5) * JITTER) * PLATE;
export const plateZ = (ix, iz) => (iz + 0.5 + (hash2(ix, iz, 2) - 0.5) * JITTER) * PLATE;
const fade = (t) => t * t * (3 - 2 * t);
/** Smooth noise, -1..1. */
export function noise2(x, z, s = 7) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = fade(x - ix), fz = fade(z - iz);
  const a = hash2(ix, iz, s), b = hash2(ix + 1, iz, s), c = hash2(ix, iz + 1, s), d = hash2(ix + 1, iz + 1, s);
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const step01 = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ the shapes
// Each gives, at (x, z): [0] how far the ground moves (u, down is minus), [1] how far inside the broken ground the spot
// lies (u, minus: outside), [2] how far it is ground to gravel there (0: plates that still have their top, 1: rubble),
// [3] how far from where the blow struck (u: the front runs out from there).
const _out = [0, 0, 0, 0];

// How steep: a wall runs down over WALL of the radius at the least (40 degrees at the depths used: broken ground stands no
// steeper, and a bowl that did was a well).
const WALL = 0.62;
/** A bowl with a raised, thrown-out rim: a shell, a falling piece, a landing with no foot to it. r: to the crest of the
 *  rim; depth: of the bowl under the street; rim: height of the crest; reach: how far out the ground is broken, in r.
 *  long, ax, az: drawn out along a way (a skid, a toppled tower's trench): r is then half its width; grow: how much
 *  shallower it is where it starts (0..1: a tower's trench deepens toward its crown). */
export function bowl({ x, z, r, depth, rim = depth * 0.32, reach = 1.45, long = 0, ax = 1, az = 0, grow = 0, seed = 1, ragged = 0.13, mill = 0.8 }) {
  const half = long / 2, R = r * reach * (1 + ragged * 1.6);
  return {
    x: x - ax * half * (grow ? 1 : 0), z: z - az * half * (grow ? 1 : 0), seed, depth,
    x0: x - R - Math.abs(ax) * half, x1: x + R + Math.abs(ax) * half,
    z0: z - R - Math.abs(az) * half, z1: z + R + Math.abs(az) * half,
    at(px, pz) {
      let dx = px - x, dz = pz - z, along = 0;
      if (half > 0) { const u = clamp(dx * ax + dz * az, -half, half); dx -= ax * u; dz -= az * u; along = u + half; }
      const d = Math.sqrt(dx * dx + dz * dz), k = d > 1e-4 ? 1 / d : 0;
      // (not a circle: no blow on a street leaves one)
      const wob = 1 + ragged * (noise2(dx * k * 1.7 + seed * 3.1 + along * 0.13, dz * k * 1.7 - seed * 1.7, seed) + 0.5 * noise2(dx * k * 4.1 - seed, dz * k * 4.1 + seed * 2.3 + along * 0.2, seed + 5));
      const q = d / (r * wob), deep = half > 0 && grow ? 1 - grow * (1 - (along / long) ** 0.67) : 1;
      _out[0] = q < 0.9 ? -depth * deep * (1 - fade(clamp((q - 0.9 + WALL) / WALL, 0, 1))) + rim * deep * 0.25 * fade(q / 0.9) : rim * deep * (q < 1.08 ? 0.25 + 0.75 * fade((q - 0.9) / 0.18) : Math.max(0, 1 - (q - 1.08) / (reach - 1.08)) ** 1.6);
      _out[1] = (reach - q) * r * wob; _out[2] = 1 - step01(mill * 0.8, mill * 1.25, q); _out[3] = half > 0 ? along * 0.6 + d : d;
      return _out;
    },
  };
}

/** A kaiju lands on its feet: a hole punched by each sole, in a bowl of its own, and between them a broken saddle.
 *  feet: [{ x, z, yaw, L, W, r }]: the sole's middle, the way the toes point (three's rotation.y), its length and width,
 *  and how far out the rim's crest lies; depth: under the soles; saddle: between them. */
export function landing({ feet, depth, saddle = depth * 0.42, rim = depth * 0.34, reach = 1.5, seed = 1, ragged = 0.12 }) {
  const mx = feet.reduce((t, f) => t + f.x, 0) / feet.length, mz = feet.reduce((t, f) => t + f.z, 0) / feet.length, far = Math.max(...feet.map((f) => f.r)) * reach * (1 + ragged * 1.6) + 1;
  const F = feet.map((f) => ({ ...f, s: Math.sin(f.yaw), c: Math.cos(f.yaw), a: f.L / 2 * 1.08, b: f.W / 2 * 1.08 })), A = F[0], B = F[F.length - 1];
  const sx = B.x - A.x, sz = B.z - A.z, span = Math.hypot(sx, sz) || 1, sr = (A.r + B.r) * 0.36;
  return {
    x: mx, z: mz, seed, depth,
    x0: Math.min(...feet.map((f) => f.x)) - far, x1: Math.max(...feet.map((f) => f.x)) + far, z0: Math.min(...feet.map((f) => f.z)) - far, z1: Math.max(...feet.map((f) => f.z)) + far,
    at(px, pz) {
      const w1 = 1 + ragged * (noise2(px * 0.21 + seed, pz * 0.21 - seed, seed) + 0.6 * noise2(px * 0.5 - seed, pz * 0.5 + seed, seed + 5));
      let down = 0, out = 1e9, near = 1e9, edge = -1e9;
      for (const f of F) {
        const dx = px - f.x, dz = pz - f.z, v = (dx * f.s + dz * f.c) / f.a, u = (dx * f.c - dz * f.s) / f.b;
        const sole = (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6), d = Math.hypot(dx, dz), r = f.r * w1, past = Math.max(0, (sole - 1) * (f.a * f.b) ** 0.5); // (past the sole's edge, about)
        // the sole's own floor, a step up at its edge, then the bowl's wall to the rim
        const wall = Math.max(0.5, r * 0.92 - Math.min(f.a, f.b)), t = clamp(past / wall, 0, 1);
        const h = -depth * (sole < 1 ? 1 : (1 - fade(Math.min(1, t))) * (1 - 0.16 * fade(clamp(past / 0.7, 0, 1))));
        if (h < down) down = h;
        if (d - r < out) out = d - r;
        near = Math.min(near, sole < 1 ? 0 : past); edge = Math.max(edge, (reach * r - d));
      }
      if (F.length > 1) {
        const k = clamp(((px - A.x) * sx + (pz - A.z) * sz) / (span * span), 0, 1), d = Math.hypot(px - A.x - sx * k, pz - A.z - sz * k), r = sr * w1, q = d / r;
        if (q < 1) down = Math.min(down, -saddle * (1 - fade(q)));
        out = Math.min(out, d - r); edge = Math.max(edge, r * 1.35 - d);
      }
      const R = A.r;
      _out[0] = out < 0 ? down + rim * 0.25 * fade(clamp(1 + out / R, 0, 1)) : rim * (out < R * 0.12 ? 0.25 + 0.75 * fade(out / (R * 0.12)) : Math.max(0, 1 - (out - R * 0.12) / (R * (reach - 1.12))) ** 1.6);
      _out[1] = edge; _out[2] = 1 - step01(-0.85, 0.1, out / R); _out[3] = near;
      return _out;
    },
  };
}

/** A sole pressed into soft ground: no bowl, a print with a lip. mask(u, v): how deep the sole presses at (across, along),
 *  each -1..1 over its width and length (0..1); push: the ridge thrown up behind the heel. */
export function press({ x, z, yaw, L, W, depth, lip = depth * 0.42, mask = null, push = 1.5 }) {
  const s = Math.sin(yaw), c = Math.cos(yaw), R = Math.hypot(L, W) / 2 + 2.4;
  const sole = mask || ((u, v) => 1 - step01(0.84, 1.02, (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6)));
  const at = (px, pz) => { const dx = px - x, dz = pz - z; return sole((dx * c - dz * s) / (W / 2), (dx * s + dz * c) / (L / 2)); };
  return {
    x, z, seed: 1, depth, soft: true,
    x0: x - R, x1: x + R, z0: z - R, z1: z + R,
    at(px, pz) {
      const in0 = at(px, pz);
      let round = 0;
      if (in0 < 0.95) for (let k = 0; k < 8; k++) { const a = k * 0.7854; round += at(px + Math.cos(a) * 0.75, pz + Math.sin(a) * 0.75) + 0.6 * at(px + Math.cos(a) * 1.5, pz + Math.sin(a) * 1.5); }
      round = Math.min(1, round / 4.2);
      const v = ((px - x) * s + (pz - z) * c) / (L / 2), behind = v < -0.6 ? 1 + (push - 1) * step01(0.6, 1, -v) : 1;
      _out[0] = -depth * in0 + lip * behind * round * (1 - in0) ** 2; _out[1] = Math.max(in0 * 2 - 0.5, round * 1.7 - 0.55); _out[2] = 0.6 + 0.4 * in0; _out[3] = 0;
      return _out;
    },
  };
}

/** What a fallen building does round its lot: W x D turned by rot (three's rotation.y). The lot itself stays (its heap
 *  lies on it); round it the street sags inward, in long steps along cracks that run with its walls, and lies tipped
 *  at the outer edge. No rim of earth: nothing was thrown out. depth: how far down at the heap's edge; heap: how far
 *  out from the lot that is; wide: how far out the damage goes. */
export function sag({ x, z, W, D, rot = 0, depth, heap = 1, wide, seed = 1, speed = 1 }) {
  const c = Math.cos(rot), s = Math.sin(rot), hx = W / 2, hz = D / 2, R = Math.hypot(hx, hz) + wide * 1.5, steps = wide > 6 ? 4 : 3;
  return {
    x, z, seed, depth,
    x0: x - R, x1: x + R, z0: z - R, z1: z + R,
    at(px, pz) {
      const dx = px - x, dz = pz - z, u = Math.abs(c * dx - s * dz) - hx, v = Math.abs(s * dx + c * dz) - hz;
      const out = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); // (from the lot's walls, outward)
      const a = Math.atan2(dz, dx), w = wide * (1 + 0.26 * noise2(Math.cos(a) * 1.9 + seed, Math.sin(a) * 1.9 - seed, seed) + 0.2 * noise2(px * 0.14, pz * 0.14, seed + 3));
      const q = (out - heap) / Math.max(1, w - heap);
      let h;
      if (out < 0) h = 0;
      else if (q < 0) h = -depth * (0.3 + 0.7 * fade(out / heap)); // (up to the walls' feet: those may still stand)
      else {
        // steps: each length of street between two cracks tips inward as one
        const k = q * steps, i = Math.floor(k), f1 = k - i, lie = (j) => -depth * Math.max(0, 1 - j / steps) ** 1.35, step = lie(i) + (lie(i + 1) - lie(i)) * clamp(f1 * 0.72 + (f1 > 0.9 ? (f1 - 0.9) * 2.8 : 0), 0, 1);
        h = q < 1 ? step + depth * 0.14 * step01(0.72, 0.95, q) * (1 - step01(0.95, 1, q)) : 0;
      }
      _out[0] = h; _out[1] = Math.min((1 - q) * (w - heap), out + 0.9); _out[2] = q < 0 ? 0.85 : 0.5 * (1 - step01(0, 0.35, q)); _out[3] = Math.max(0, out) * speed;
      return _out;
    },
  };
}

/** From a turned box [x, z, c, s, hw, hd] (a Building's obb), outward (minus: inside it). */
export function boxDist(w, px, pz) {
  const dx = px - w[0], dz = pz - w[1], u = Math.abs(dx * w[2] - dz * w[3]) - w[4], v = Math.abs(dx * w[3] + dz * w[2]) - w[5];
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0);
}

// ------------------------------------------------------------------ the field
// Four numbers a sample, as the picture on the graphics card has them: the height; packed into one, the height before the
// last blow and how much of the sky and of the sun the spot sees; the time the last blow's front came by; and, packed into
// one, how broken (0..127), how broken before, burnt (0..31), kind.
const Q = 63.5; // (broken 0..2 -> 0..127)
export const pack = (b, b0, s, k) => (((Math.round(b * Q) * 128 + Math.round(b0 * Q)) * 32 + Math.round(s * 31)) * 16 + k);
/** h0: u, -8..8 in 256ths; sky, sun: 0..1, in 63rds. */
export const pack2 = (h0, sky, sun) => ((clamp(Math.round((h0 + 8) * 256), 0, 4095) * 64 + Math.round(sky * 63)) * 64 + Math.round(sun * 63));
const OPEN = pack2(0, 1, 1), upH0 = (v) => Math.floor(v / 4096) / 256 - 8;
const upB = (v) => Math.floor(v / 65536) / Q, upS = (v) => (Math.floor(v / 16) & 31) / 31, upK = (v) => v & 15;

const WAYS = [1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1], _G = new Float32Array((PAGE + 24) ** 2);

export class GroundField {
  /** tiles: the most there may be at once (the one longest unharmed and farthest off makes room);
   *  surface: { at(x, z) -> KIND, clear(x, z) -> u to the nearest thing that must not be cut } */
  constructor({ tiles = 1024, surface = null } = {}) {
    this.cap = tiles; this.surface = surface;
    this.d = new Float32Array(tiles * AREA * 4);
    this.tx = new Int32Array(tiles); this.tz = new Int32Array(tiles);
    this.lo = new Float32Array(tiles); this.hi = new Float32Array(tiles);
    this.last = new Float32Array(tiles); // (the time of its last blow)
    this.used = new Uint8Array(tiles);
    this.worth = new Float32Array(tiles); // (how deep the deepest blow in it was: a print makes room before a crater does)
    this.now = 0; this.sun = null; this.onTile = null; // (onTile(tx, tz, job): told of every tile a blow has changed, groundStand.js)
    this.clear();
  }
  clear() { this.count = 0; this.top = 0; this.at = new Map(); this.free = []; this.dirty = new Set(); this.used.fill(0); this.jobs = []; this.dim = []; this.lost = 0; this.stamped = 0; this.version = (this.version || 0) + 1; }
  static key(tx, tz) { return (tx + 8192) * 16384 + (tz + 8192); }
  page(tx, tz) { const p = this.at.get(GroundField.key(tx, tz)); return p === undefined ? -1 : p; }
  _make(tx, tz) {
    let p = -1;
    if (this.free.length) p = this.free.pop();
    else if (this.top < this.cap) p = this.top++;
    else {
      // (full: the shallowest and oldest that lies far from here is whole again, prints first)
      let best = -Infinity;
      for (let q = 0; q < this.top; q++) {
        const far = Math.hypot(this.tx[q] - tx, this.tz[q] - tz) * TILE, v = far < 90 ? -1e9 : (this.worth[q] < 0.01 ? 1e6 : 0) - this.worth[q] * 300 + far * 0.05 + (this.now - this.last[q]);
        if (v > best) { best = v; p = q; }
      }
      if (best < -1e8) { this.lost++; return -1; }
      this._drop(p); this.free.pop();
    }
    this.at.set(GroundField.key(tx, tz), p); this.used[p] = 1; this.count++;
    this.tx[p] = tx; this.tz[p] = tz; this.lo[p] = this.hi[p] = this.worth[p] = 0;
    const d = this.d, S = this.surface;
    for (let j = 0, o = p * AREA * 4; j < PAGE; j++) for (let i = 0; i < PAGE; i++, o += 4) {
      d[o] = 0; d[o + 1] = OPEN; d[o + 2] = -100; d[o + 3] = S ? S.at(tx * TILE + (i - 1) * CELL, tz * TILE + (j - 1) * CELL) : 0;
    }
    return p;
  }
  _drop(p) { this.at.delete(GroundField.key(this.tx[p], this.tz[p])); this.used[p] = 0; this.count--; this.free.push(p); this.dirty.delete(p); }

  /** How far the ground at (x, z) lies above (+) or below (-) the street. 0 where nothing happened: cheap to ask. */
  heightAt(x, z) {
    if (!this.count) return 0;
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), p = this.page(tx, tz);
    if (p < 0) return 0;
    const u = (x - tx * TILE) / CELL + 1, v = (z - tz * TILE) / CELL + 1, i = Math.min(PAGE - 2, u | 0), j = Math.min(PAGE - 2, v | 0), fu = u - i, fv = v - j;
    const o = (p * AREA + j * PAGE + i) * 4, w = PAGE * 4;
    return (this._h(o) * (1 - fu) + this._h(o + 4) * fu) * (1 - fv) + (this._h(o + w) * (1 - fu) + this._h(o + w + 4) * fu) * fv;
  }
  _h(o) {
    const d = this.d, k = (this.now - d[o + 2]) / RISE;
    if (k >= 1) return d[o];
    const h0 = upH0(d[o + 1]);
    return k <= 0 ? h0 : h0 + (d[o] - h0) * k;
  }
  /** ...once the blow under way is done (for what is laid out while it is). */
  restAt(x, z) { const t = this.now; this.now = Infinity; const h = this.heightAt(x, z); this.now = t; return h; }
  _near(x, z) {
    if (!this.count) return -1;
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), p = this.page(tx, tz);
    return p < 0 ? -1 : (p * AREA + Math.round((z - tz * TILE) / CELL + 1) * PAGE + Math.round((x - tx * TILE) / CELL + 1)) * 4;
  }
  /** 0 whole, 1 broken plates, 2 gravel. */
  brokenAt(x, z) { const o = this._near(x, z); if (o < 0) return 0; const b = upB(this.d[o + 3]); return b > 0.5 ? b : 0; }
  /** What the ground is made of there (a KIND), broken or not. */
  kindAt(x, z) { return this.surface ? this.surface.at(x, z) : 0; }

  /** A shape into the ground at time t. walls: standing things that hold it, each [x, z, c, s, hw, hd]; burnt: 0..1;
   *  speed: of the front that runs out from the blow (u/s); only: one such box, and nothing outside it is touched (a lot
   *  that has come free inside an older blow). At once, or `later`: run() does it while there is time, the nearest to the
   *  blow first. Returns the job: { area, deep } say what has been broken so far. */
  stamp(shape, { walls = [], burnt = 0, t = this.now, speed = 35, only = null, later = false } = {}) {
    const tx0 = Math.floor((shape.x0 - CELL) / TILE), tx1 = Math.floor((shape.x1 + CELL) / TILE), tz0 = Math.floor((shape.z0 - CELL) / TILE), tz1 = Math.floor((shape.z1 + CELL) / TILE);
    const tiles = [];
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const mx = (tx + 0.5) * TILE, mz = (tz + 0.5) * TILE;
      if (!only || boxDist(only, mx, mz) < TILE * 0.72 + CELL) tiles.push([tx, tz, Math.hypot(mx - shape.x, mz - shape.z)]);
    }
    tiles.sort((a, b) => a[2] - b[2]);
    // the plates it breaks: asked once each, here
    const px0 = Math.floor(shape.x0 / PLATE) - 2, pz0 = Math.floor(shape.z0 / PLATE) - 2, pw = Math.floor(shape.x1 / PLATE) + 3 - px0, pd = Math.floor(shape.z1 / PLATE) + 3 - pz0;
    const P = new Float32Array(pw * pd * 3);
    for (let b = 0, o = 0; b < pd; b++) for (let a = 0; a < pw; a++, o += 3) {
      const ix = px0 + a, iz = pz0 + b, x = P[o] = plateX(ix, iz), z = P[o + 1] = plateZ(ix, iz);
      P[o + 2] = shape.at(x, z)[1] > (hash2(ix, iz, 4) - 0.35) * PLATE * 0.8 ? 1 : 0;
    }
    const job = { shape, walls, burnt, t, speed, only, tiles, i: 0, P, px0, pz0, pw, pd, area: 0, deep: 0, done: [] };
    if (later) this.jobs.push(job); else { while (job.i < tiles.length) this._tile(job, tiles[job.i++]); this.dim.push(...job.done); }
    return job;
  }
  /** The blows still to be written, for at most ms milliseconds (one tile at the least). */
  run(ms = 2) {
    const t0 = performance.now();
    while (this.jobs.length) {
      const j = this.jobs[0];
      while (j.i < j.tiles.length) { this._tile(j, j.tiles[j.i++]); if (performance.now() - t0 > ms) return; }
      this.jobs.shift(); this.dim.push(...j.done);
    }
    while (this.dim.length && performance.now() - t0 < ms) this._light(this.dim.shift());
  }
  _raw(x, z) { // (the height to come, at the nearest sample)
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), p = this.page(tx, tz);
    return p < 0 ? 0 : this.d[(p * AREA + Math.round((z - tz * TILE) / CELL + 1) * PAGE + Math.round((x - tx * TILE) / CELL + 1)) * 4];
  }
  /** How much of the sky every spot of a tile sees over the ground round it, and whether the sun (this.sun: a direction) does. */
  _light(p) {
    if (!this.used[p] || this.hi[p] - this.lo[p] < 0.12) return;
    const d = this.d, S = this.sun, up = S && S.y > 0.05, sl = up ? Math.hypot(S.x, S.z) || 1e-3 : 1, sx = up ? S.x / sl : 0, sz = up ? S.z / sl : 0, rise = up ? S.y / sl : 0;
    const X = this.tx[p] * TILE, Z = this.tz[p] * TILE, G = _G, M = 12, gw = PAGE + M * 2; // (the heights of this tile and six units round it, once)
    for (let j = 0, o = 0; j < gw; j++) for (let i = 0; i < gw; i++, o++) G[o] = i >= M && j >= M && i < M + PAGE && j < M + PAGE ? d[(p * AREA + (j - M) * PAGE + i - M) * 4] : this._raw(X + (i - M - 1) * CELL, Z + (j - M - 1) * CELL);
    for (let j = 0, o = p * AREA * 4; j < PAGE; j++) for (let i = 0; i < PAGE; i++, o += 4) {
      const g = (j + M) * gw + i + M, h = d[o];
      let shut = 0;
      for (let k = 0; k < 8; k++) { const s = WAYS[k * 2] + WAYS[k * 2 + 1] * gw, near = (G[g + s * 2] - h) * 0.9, far = (G[g + s * 5] - h) * 0.4; shut += Math.max(0, near, far); }
      let sun = 1;
      if (up) for (let k = 1; k <= 7 && sun > 0; k++) { const l = k * 0.62 * (1 + k * 0.08), at = G[g + Math.round(sx * l / CELL) + Math.round(sz * l / CELL) * gw]; sun = Math.min(sun, 1 - ((at - h) - rise * l) / (0.12 + 0.07 * l)); }
      d[o + 1] = Math.floor(d[o + 1] / 4096) * 4096 + Math.round(63 / (1 + shut * 0.32)) * 64 + Math.round(63 * clamp(sun, 0, 1));
    }
    this.dirty.add(p);
  }

  _tile(J, [tx, tz]) {
    const S = this.surface, { shape, walls, P, px0, pz0, pw, only } = J, X = tx * TILE, Z = tz * TILE, d = this.d;
    // (walls that reach this tile)
    const near = walls.filter((w) => boxDist(w, X + TILE / 2, Z + TILE / 2) < TILE * 0.71 + CELL + 2);
    let p = this.page(tx, tz), touched = false;
    for (let j = 0; j < PAGE; j++) for (let i = 0; i < PAGE; i++) {
      const x = X + (i - 1) * CELL, z = Z + (j - 1) * CELL;
      if (x < shape.x0 || x > shape.x1 || z < shape.z0 || z > shape.z1) continue;
      if (only && boxDist(only, x, z) > 2.5) continue;
      let room = S ? S.clear(x, z) : 99; // (to the nearest thing that must stay whole)
      for (let w = 0; w < near.length && room > 0; w++) room = Math.min(room, boxDist(near[w], x, z));
      if (room <= 0) continue;
      const o = p >= 0 ? (p * AREA + j * PAGE + i) * 4 : -1, kind = o >= 0 ? upK(d[o + 3]) : S ? S.at(x, z) : 0;
      if (isBlocked(kind) || (shape.soft && isHard(kind))) continue;
      const s = shape.at(x, z);
      let move = s[0], edge = s[1], mill = s[2];
      const far = s[3];
      if (isHard(kind)) {
        // the nearest plate that is broken, the nearest that is not: the line between them is the edge
        const cx = Math.floor(x / PLATE) - px0, cz = Math.floor(z / PLATE) - pz0;
        let nb = 99, nu = 99;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const q = ((cz + b) * pw + cx + a) * 3, e = (x - P[q]) ** 2 + (z - P[q + 1]) ** 2;
          if (P[q + 2]) { if (e < nb) nb = e; } else if (e < nu) nu = e;
        }
        if (nb > 98) continue;
        edge = nu > 98 ? 2 : (Math.sqrt(nu) - Math.sqrt(nb)) * 0.5;
      } else { edge += 0.9 * noise2(x * 0.55, z * 0.55, 11); move += 0.1 * noise2(x * 0.9, z * 0.9, 13); mill = Math.max(mill, 0.6); }
      move += (0.05 + 0.1 * mill) * noise2(x * 1.25, z * 1.25, 17);
      edge = Math.min(edge, room - 0.2);
      if (edge < -0.75) continue;
      if (p < 0) { p = this._make(tx, tz); if (p < 0) return; }
      const at = (p * AREA + j * PAGE + i) * 4, was = d[at + 3], b0 = upB(was), h0 = b0 > 0.5 ? d[at] : 0;
      move *= step01(0.1, 2.5, room);
      const b1 = clamp(0.5 + edge / 1.5, 0, 1) + (edge > 0.25 ? clamp(mill, 0, 1) : 0), b = Math.max(b0, b1);
      if (b1 <= 0.02 && b0 <= 0) continue;
      let h1 = h0;
      // (two blows in one place: the deeper hole, the higher rim, never their sum; and no rim inside a hole)
      if (b1 > 0.5) h1 = clamp(b0 <= 0.5 ? move : move < 0 ? Math.min(h0, move) : Math.max(h0, move * step01(-0.7, 0, h0)), -MAX_DEPTH, MAX_RIM);
      if (b <= 0.95) h1 = Math.max(h1, LIP - 9 * step01(0.55, 0.95, b));
      if (b === b0 && Math.abs(h1 - d[at]) < 0.004) continue; // (nothing new here)
      d[at + 1] = pack2(b0 > 0.5 ? d[at] : LIP, 1, 1); d[at] = h1;
      d[at + 2] = Math.max(J.t + far / J.speed, this.now - 0.02); // (written late: it goes down from now)
      d[at + 3] = pack(b, b0, Math.max(upS(was), J.burnt * clamp(mill + 0.3, 0, 1)), kind);
      touched = true;
      if (b > 0.5 && i > 0 && j > 0 && i <= N && j <= N) { J.area += CELL * CELL; if (h1 < J.deep) J.deep = h1; }
      if (h1 < this.lo[p]) this.lo[p] = h1; if (h1 > this.hi[p]) this.hi[p] = h1;
    }
    if (touched) { this.dirty.add(p); this.last[p] = J.t; this.worth[p] = Math.max(this.worth[p], shape.soft ? 0 : Math.abs(shape.depth)); J.done.push(p); this.stamped++; if (this.onTile) this.onTile(tx, tz, J); }
  }
}
