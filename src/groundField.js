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
const mix = (n) => { n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise, -1..1. */
export function noise2(x, z, s = 7) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = fade(x - ix), fz = fade(z - iz);
  // (hash2 of the four corners, the products taken once: a tile asks this thousands of times)
  const n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 1274126177)) | 0, a = mix(n), b = mix((n + 374761393) | 0), c = mix((n + 668265263) | 0), d = mix((n + 1043026656) | 0);
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const step01 = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ the shapes
// Each gives, at (x, z): [0] how far the ground moves (u, down is minus), [1] how far inside the broken ground the spot
// lies (u, minus: outside), [2] how far it is ground to gravel there (0: plates that still have their top, 1: rubble),
// [3] how far from where the blow struck (u: the front runs out from there).
// [4], of a lot with a plan: how bare the earth is there, on soft ground (1: no turf left).
const _out = [0, 0, 0, 0, 0];

// How steep: a wall runs down over WALL of the radius at the least (40 degrees at the depths used: broken ground stands no
// steeper, and a bowl that did was a well).
const WALL = 0.62;
/** A bowl with a raised, thrown-out rim: a shell, a falling piece, a landing with no foot to it. r: to the crest of the
 *  rim; depth: of the bowl under the street; rim: height of the crest; reach: how far out the ground is broken, in r.
 *  long, ax, az: drawn out along a way (a skid, a toppled tower's trench): r is then half its width; grow: how much
 *  shallower it is where it starts (0..1: a tower's trench deepens toward its crown);
 *  wall: how much of r its wall runs down over. */
export function bowl({ x, z, r, depth, rim = depth * 0.32, reach = 1.45, long = 0, ax = 1, az = 0, grow = 0, seed = 1, ragged = 0.13, mill = 0.8, wall = WALL }) {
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
      _out[0] = q < 0.9 ? -depth * deep * (1 - fade(clamp((q - 0.9 + wall) / wall, 0, 1))) + rim * deep * 0.25 * fade(q / 0.9) : rim * deep * (q < 1.08 ? 0.25 + 0.75 * fade((q - 0.9) / 0.18) : Math.max(0, 1 - (q - 1.08) / (reach - 1.08)) ** 1.6);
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
    x: mx, z: mz, seed, depth, spots: feet.map((f) => [f.x, f.z]),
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
export function press({ x, z, yaw, L, W, depth, lip = depth * 0.42, mask = null, push = 1.5 }) { // (the lip keeps its turf: it is pushed up, not torn)
  const s = Math.sin(yaw), c = Math.cos(yaw), R = Math.hypot(L, W) / 2 + 2.4;
  const sole = mask || ((u, v) => 1 - step01(0.84, 1.02, (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6)));
  const at = (px, pz) => { const dx = px - x, dz = pz - z; return sole((dx * c - dz * s) / (W / 2), (dx * s + dz * c) / (L / 2)); };
  return {
    x, z, seed: 1, depth, soft: true, strip: Math.min(L, W) * 0.6,
    x0: x - R, x1: x + R, z0: z - R, z1: z + R,
    at(px, pz) {
      const in0 = at(px, pz);
      let round = 0;
      if (in0 < 0.95) for (let k = 0; k < 8; k++) { const a = k * 0.7854; round += at(px + Math.cos(a) * 0.75, pz + Math.sin(a) * 0.75) + 0.6 * at(px + Math.cos(a) * 1.5, pz + Math.sin(a) * 1.5); }
      round = Math.min(1, round / 4.2);
      const v = ((px - x) * s + (pz - z) * c) / (L / 2), behind = v < -0.6 ? 1 + (push - 1) * step01(0.6, 1, -v) : 1;
      _out[0] = -depth * in0 + lip * behind * round * (1 - in0) ** 2; _out[1] = Math.max(in0 * 2.4 - 0.5, Math.min(0.6, round * 1.7 - 0.5)); _out[2] = in0 > 0.3 ? 0.6 + 0.4 * in0 : 0; _out[3] = 0;
      return _out;
    },
  };
}

const COURT = 12;             // u of grid round a plan
/** A building that does not fill its lot: P: { nx, nz, sx, sz, cells }: its cells from the corner at -W/2, -D/2 on, ix + nx * iz, 0: nothing stands
 *  there. Gives a function of (u, v) from the lot's middle, along its sides: how far outside the building that is (u); 0: under it; minus: in
 *  a court closed all round (a stadium's pitch), and how far from its walls. null: it fills its lot, or nothing is known of it. Worked out once. */
export function planDist(P) {
  if (!P || !P.cells) return null;
  if (P.dist !== undefined) return P.dist;
  const { nx, nz, sx, sz } = P, cells = new Uint8Array(nx * nz), wide = nx + 4, grown = new Uint8Array(wide * (nz + 4));
  // (a gap of a cell or two between its walls is no street: it is grown by a cell all round, and shrunk again)
  const round = (k, f) => { const at = (k % nx) + 2 + wide * (((k / nx) | 0) + 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (f(at + a + wide * b)) return true; return false; };
  for (let k = 0; k < nx * nz; k++) if (P.cells[k]) round(k, (q) => { grown[q] = 1; });
  for (let k = 0; k < nx * nz; k++) cells[k] = round(k, (q) => !grown[q]) ? 0 : 1;
  if (!cells.includes(0) || !cells.includes(1)) return (P.dist = null);
  // (which of the empty cells the street reaches)
  const open = new Uint8Array(nx * nz), go = [];
  const reach = (ix, iz) => { const k = ix + nx * iz; if (ix >= 0 && iz >= 0 && ix < nx && iz < nz && !cells[k] && !open[k]) { open[k] = 1; go.push(ix, iz); } };
  for (let i = 0; i < nx; i++) { reach(i, 0); reach(i, nz - 1); }
  for (let i = 0; i < nz; i++) { reach(0, i); reach(nx - 1, i); }
  while (go.length) { const iz = go.pop(), ix = go.pop(); reach(ix - 1, iz); reach(ix + 1, iz); reach(ix, iz - 1); reach(ix, iz + 1); }
  // (a sample a unit; the distance to the nearest under the building, in two passes)
  const X = nx * sx / 2 + COURT, Z = nz * sz / 2 + COURT, w = Math.ceil(2 * X) + 1, h = Math.ceil(2 * Z) + 1, T = new Float32Array(w * h), R = Math.SQRT2;
  const cellAt = (i, j) => { const ix = Math.floor((i - COURT) / sx), iz = Math.floor((j - COURT) / sz); return ix < 0 || iz < 0 || ix >= nx || iz >= nz ? -1 : ix + nx * iz; };
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const q = cellAt(i, j); T[k] = q >= 0 && cells[q] ? 0 : 1e3; }
  for (let j = 1, k = w + 1; j < h; j++, k += 2) for (let i = 1; i < w - 1; i++, k++) if (T[k]) T[k] = Math.min(T[k], T[k - 1] + 1, T[k - w] + 1, T[k - w - 1] + R, T[k - w + 1] + R);
  for (let j = h - 2, k = w * (h - 1) - 2; j >= 0; j--, k -= 2) for (let i = w - 2; i > 0; i--, k--) if (T[k]) T[k] = Math.min(T[k], T[k + 1] + 1, T[k + w] + 1, T[k + w + 1] + R, T[k + w - 1] + R);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) if (T[k]) { const q = cellAt(i, j), d = Math.max(0, T[k] - 0.5); T[k] = q >= 0 && !open[q] ? -d : d; }
  return (P.dist = (u, v) => {
    // (off the grid: as far again as it is from it)
    const a = clamp(u + X, 1, w - 2.001), b = clamp(v + Z, 1, h - 2.001), i = Math.floor(a), j = Math.floor(b), k = j * w + i, f = a - i, t = T[k] + (T[k + 1] - T[k]) * f, over = Math.abs(u + X - a) + Math.abs(v + Z - b);
    return t + (T[k + w] + (T[k + w + 1] - T[k + w]) * f - t) * (b - j) + over;
  });
}

/** What a fallen building does to its lot and the street round it: W x D turned by rot (three's rotation.y). Its cellars give
 *  way: the lot goes down whole, with the heap that lies on it, and round it the street breaks in long slabs along cracks that
 *  run with the walls. Each slab has dropped at its inner edge and lies tipped toward the lot, lower the nearer it is; a step
 *  stands between it and the next. No rim of earth: nothing was thrown out. From the outermost break single cracks run on.
 *  plan: what of the lot it stood on (planDist): left out, all of it. A lawn that it did not stand on stays a lawn, and sinks.
 *  depth: of the lot under the street; heap: how far past the walls the heap reaches; wide: how far out the slabs go; arms: how
 *  many cracks run on, and how far (u). */
export function sag({ x, z, W, D, rot = 0, depth, heap = 1, wide, seed = 1, arms = 7, run = wide * 0.55, plan = null }) {
  const c = Math.cos(rot), s = Math.sin(rot), hx = W / 2, hz = D / 2, steps = wide > 7.5 ? 4 : wide > 4 ? 3 : 2;
  // (a wide, low house: its heap covers nearly all of the street that goes with it. There the edge is torn in and out, or it would be the lot drawn a second time)
  const torn = clamp((heap / wide - 0.35) / 0.45, 0, 1), tear = torn * heap * 0.85, rim = 1.2 + 1.3 * torn, most = Math.max(wide * 1.4, heap + rim) + 2 + 1.7 * tear;
  const lot = planDist(plan), R = Math.sqrt(hx * hx + hz * hz) + most + run * 1.2, S1 = seed * 1.37, S2 = seed * 2.11, long = Math.max(hx, hz), small = Math.min(1, depth / 0.5);
  // the cracks that run on: each starts somewhere on the lot's edge and goes outward, not quite straight away from it
  const A = [];
  for (let k = 0; k < arms; k++) {
    const a = (k + 0.2 + 0.6 * hash2(k, seed, 61)) / arms * Math.PI * 2, e = a + (hash2(k, seed, 62) - 0.5) * 1.1, ca = Math.cos(a), sa = Math.sin(a);
    let reach = Math.min(hx / Math.max(1e-3, Math.abs(ca)), hz / Math.max(1e-3, Math.abs(sa)));
    if (lot) while (reach > 1 && lot(ca * reach, sa * reach) > 0.5) reach--;
    const u = ca * reach, v = sa * reach, du = Math.cos(e), dv = Math.sin(e);
    A.push(x + c * u + s * v, z - s * u + c * v, c * du + s * dv, -s * du + c * dv, wide * 0.8 + run * (0.35 + 0.85 * hash2(k, seed, 63)));
  }
  return {
    x, z, seed, depth, sod: true, R, bare: !!lot,
    x0: x - R, x1: x + R, z0: z - R, z1: z + R,
    at(px, pz) {
      const rx = px - x, rz = pz - z, far = Math.sqrt(rx * rx + rz * rz) || 1e-3;
      // (the cracks wander: no wall of a lot is drawn again in the street)
      const wx = noise2(px * 0.085 + S1, pz * 0.085 - S1, seed), wz = noise2(px * 0.085 - S2, pz * 0.085 + S2, seed + 2), jag = noise2(px * 0.31 + S2, pz * 0.31 + S1, seed + 4);
      const dx = rx + 1.5 * wx + 0.45 * jag, dz = rz + 1.5 * wz - 0.45 * jag, lu = c * dx - s * dz, lv = s * dx + c * dz, u = Math.abs(lu) - hx, v = Math.abs(lv) - hz;
      const ou = u > 0 ? u : 0, ov = v > 0 ? v : 0, L = lot ? lot(lu, lv) : 0, wall = lot ? (L > 0 ? L : 0) : ou || ov ? Math.sqrt(ou * ou + ov * ov) : u > v ? u : v; // (from the lot's walls, outward)
      const out = tear ? wall - tear * clamp(0.25 + 1.9 * noise2(px * 0.085 - S1, pz * 0.085 + S2, seed + 11) + 0.6 * noise2(px * 0.27 + S1, pz * 0.27 - S2, seed + 12), -1, 1.7) : wall;
      // how far it goes on this side, and how the slabs lie here
      const kx = rx / far, kz = rz / far, side = noise2(kx * 1.7 + S1, kz * 1.7 - S1, seed + 6), lie = noise2(kx * 3.3 - S2, kz * 3.3 + S1, seed + 8);
      const w = wide * (0.94 + 0.42 * side + 0.16 * jag), g = Math.max(rim, w - heap), q = (out - heap) / g; // (g: how wide the slabs lie past the heap)
      let h, mill, edge, t, line = 0; // (line: where a slab has broken off the next)
      if (q < 0) { h = -depth * (0.93 + 0.1 * jag + 0.05 * wx); mill = 1; t = Math.max(0, out) * 0.6 + 0.9 * (1 + wz); edge = 3; if (L < 0) h *= 1 - 0.55 * step01(0.5, 5, -L); }
      else {
        const k = Math.min(steps, q * steps), i = Math.floor(k), f = k - i, a = -depth * (1 - i / steps) ** 1.2, b = i < steps ? -depth * (1 - (i + 1) / steps) ** 1.2 : 0;
        // (of each step so much is the slab's tilt, the rest the break at its outer edge; some lie level, some steep, some tipped back)
        const tilt = clamp(0.42 + 0.62 * (i % 2 ? -lie : lie) + 0.2 * jag, -0.2, 0.9), brk = f > 0.9 ? (f - 0.9) / 0.1 : 0;
        h = q < 1 ? a + (b - a) * (0.06 + tilt * Math.min(1, f / 0.9) + (0.94 - tilt) * brk * brk) * (i === steps - 1 ? 0.86 : 1) : 0;
        mill = q < 1 ? Math.max(0.95 - q * 3.6, (f > 0.82 || f < 0.1 ? 0.42 + 0.2 * jag : 0.05) * small) : 0; if (brk) line = mill;
        edge = (1 - q) * g; t = heap + (i + 0.3 * f) / steps * g + 0.5 * (1 + jag); // (slab by slab, from the lot outward)
      }
      if (edge < 1.2 && wall > 0) for (let k = 0; k < A.length; k += 5) {
        const ax = px - A[k], az = pz - A[k + 1], on = ax * A[k + 2] + az * A[k + 3];
        if (on < 0 || on > A[k + 4]) continue;
        const off = Math.abs(az * A[k + 2] - ax * A[k + 3] + 1.3 * noise2(on * 0.33 + k, S1, seed + 9) + 0.35 * jag), e = 1.05 - off - 0.6 * (on / A[k + 4]) ** 3;
        if (e > edge) { edge = e; h = Math.min(h, -0.16 * small * (1 - on / A[k + 4]) * clamp(1 - off, 0, 1)); mill = Math.max(mill, 0.1); t = on * 0.8; }
      }
      _out[0] = h; _out[1] = edge; _out[2] = mill; _out[3] = t;
      if (lot) _out[4] = Math.max(line, Math.min(mill, 1 - 0.95 * (L > 0 ? step01(0.5, 2, L) : step01(1.5, 4, -L))));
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
    this.first = new Float32Array(tiles); // (and of its first: a replay that goes back before it finds the street whole. A sample knows one blow back, no more)
    this.put = new Float32Array(tiles); // (when it was last put by as it was: see _tile)
    this.ends = new Float32Array(tiles); // (from when on nothing in it moves, whatever blow a replay has gone back to)
    this.rev = new Uint32Array(tiles); // (one more each time its heights are written; its light alone does not count)
    this.used = new Uint8Array(tiles);
    this.worth = new Float32Array(tiles); // (how deep the deepest blow in it was: a print makes room before a crater does)
    this.now = 0; this.sun = null; this.onTile = null; // (onTile(tx, tz, job): told of every tile a blow has changed, groundStand.js)
    this.keep = 600; // (how many tiles are remembered as they were before a later blow: for a replay, rewind())
    this.clear();
  }
  clear() { this.was = []; this.wound = 0; this.count = 0; this.top = 0; this.at = new Map(); this.free = []; this.dirty = new Set(); this.used.fill(0); this.jobs = []; this.dim = []; this.lost = 0; this.drops = (this.drops || 0) + 1; this.stamped = 0; this.version = (this.version || 0) + 1; }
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
    this.tx[p] = tx; this.tz[p] = tz; this.lo[p] = this.hi[p] = this.worth[p] = 0; this.ends[p] = -100; this.rev[p]++;
    const d = this.d, S = this.surface;
    for (let j = 0, o = p * AREA * 4; j < PAGE; j++) for (let i = 0; i < PAGE; i++, o += 4) {
      d[o] = 0; d[o + 1] = OPEN; d[o + 2] = -100; d[o + 3] = S ? S.at(tx * TILE + (i - 1) * CELL, tz * TILE + (j - 1) * CELL) : 0;
    }
    this.dirty.add(p); // (sent even if the blow leaves it whole: on the card its place still holds what another street, or another run, had there)
    return p;
  }
  _drop(p) { this.drops++; if (this.onDrop) this.onDrop(this.tx[p], this.tz[p]); if (this.was.length) { this.was = this.was.filter((e) => e.p !== p); this.wound = this.was.length; } this.at.delete(GroundField.key(this.tx[p], this.tz[p])); this.used[p] = 0; this.count--; this.free.push(p); this.dirty.delete(p); }

  /** The ground as it was at time t. A sample knows what it was before its last blow and no further back: a tile that is struck
   *  again is put by as it was, and while a replay turns the clock back the two change places, blow by blow. */
  rewind(t) {
    const W = this.was;
    while (this.wound > 0 && t < W[this.wound - 1].t) this._swap(W[--this.wound]);
    while (this.wound < W.length && t >= W[this.wound].t) this._swap(W[this.wound++]);
  }
  _swap(e) { const o = e.p * AREA * 4, now = this.d.slice(o, o + AREA * 4); this.d.set(e.d, o); e.d = now; this.dirty.add(e.p); this.rev[e.p]++; }

  /** How far the ground at (x, z) lies above (+) or below (-) the street. 0 where nothing happened: cheap to ask. */
  heightAt(x, z) {
    if (!this.count) return 0;
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), p = this.page(tx, tz);
    return p < 0 || this.now < this.first[p] ? 0 : this.heightIn(p, x - tx * TILE, z - tz * TILE);
  }
  /** ...in page p, (dx, dz) from its tile's corner. */
  heightIn(p, dx, dz) {
    const u = dx / CELL + 1, v = dz / CELL + 1, i = Math.min(PAGE - 2, u | 0), j = Math.min(PAGE - 2, v | 0), fu = u - i, fv = v - j;
    const o = (p * AREA + j * PAGE + i) * 4, w = PAGE * 4, d = this.d;
    if (this.now >= this.ends[p]) return (d[o] * (1 - fu) + d[o + 4] * fu) * (1 - fv) + (d[o + w] * (1 - fu) + d[o + w + 4] * fu) * fv; // (at rest: most of the ground, most of the time)
    return (this._h(o) * (1 - fu) + this._h(o + 4) * fu) * (1 - fv) + (this._h(o + w) * (1 - fu) + this._h(o + w + 4) * fu) * fv;
  }
  _h(o) {
    const d = this.d, k = (this.now - d[o + 2]) / RISE;
    if (k >= 1) return d[o];
    const h0 = upH0(d[o + 1]);
    return k <= 0 ? h0 : h0 + (d[o] - h0) * k;
  }
  /** A number for how the ground lies between (x0, z0) and (x1, z1): the same as long as no height in there changes; -1 while one does.
   *  (What lies on it asks this first, and does nothing if it is the number it was laid down with.) */
  state(x0, z0, x1, z1) {
    if (!this.count) return 0;
    let n = 0;
    for (let tz = Math.floor(z0 / TILE); tz * TILE <= z1; tz++) for (let tx = Math.floor(x0 / TILE); tx * TILE <= x1; tx++) {
      const p = this.page(tx, tz); if (p < 0 || this.now < this.first[p]) continue;
      if (this.now < this.ends[p]) return -1;
      n += this.rev[p] * 64 + 1;
    }
    return n;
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
   *  blow first; or `spread`: where it struck at once, and what the front reaches later in the next frames if there is no time
   *  now (a whole crater was 10 ms of the frame a phone landed in). Returns the job: { area, deep } say what has been broken so far. */
  stamp(shape, { walls = [], burnt = 0, t = this.now, speed = 35, only = null, later = false, spread = false } = {}) {
    const tx0 = Math.floor((shape.x0 - CELL) / TILE), tx1 = Math.floor((shape.x1 + CELL) / TILE), tz0 = Math.floor((shape.z0 - CELL) / TILE), tz1 = Math.floor((shape.z1 + CELL) / TILE);
    const tiles = [], spots = shape.spots || [[shape.x, shape.z]]; // (spots: where it struck. A sole's own tiles lie within 9 u of its middle)
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const mx = (tx + 0.5) * TILE, mz = (tz + 0.5) * TILE;
      if (!only || boxDist(only, mx, mz) < TILE * 0.72 + CELL) { let far = Infinity; for (const [x, z] of spots) far = Math.min(far, Math.hypot(mx - x, mz - z)); tiles.push([tx, tz, far]); }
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
    if (later) { this.jobs.push(job); return job; }
    const t0 = performance.now();
    while (job.i < tiles.length && (!spread || shape.soft || tiles[job.i][2] < 9.1 || performance.now() - t0 < 2.5)) this._tile(job, tiles[job.i++]);
    if (job.i < tiles.length) this.jobs.unshift(job); else this.dim.push(...job.done);
    return job;
  }
  /** The blows still to be written, for at most ms milliseconds (one tile at the least). */
  run(ms = 2) {
    if (this.wound < this.was.length) return; // (a replay: what is still to be written waits for its end)
    const t0 = performance.now();
    while (this.jobs.length) {
      const j = this.jobs[0];
      while (j.i < j.tiles.length) { this._tile(j, j.tiles[j.i++]); if (performance.now() - t0 > ms) return; }
      this.jobs.shift(); for (const p of j.done) if (!this.dim.includes(p)) this.dim.push(p); // (struck three times in a frame, a tile is lit once)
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

  /** How much more of a lawn (u) is left whole beside water: a city may know its ponds by squares of 4 u only, and a hole's edge would
   *  show them. The more water lies round a place the more is left, so their corners are cut off; never less. */
  _shore(x, z) {
    const S = this.surface; let n = 0;
    if (S) for (let k = 0; k < 16; k++) { const a = k * 0.7854, r = k < 8 ? 2 : 4; if (S.at(x + Math.cos(a) * r, z + Math.sin(a) * r) === KIND.WATER) n++; }
    return n ? n * 0.3 + 0.8 * (1 + noise2(x * 0.35, z * 0.35, 29)) : 0;
  }
  /** Is the hard ground here a path or a kerb, soft on both sides of it and no wider than that? It goes down with the lawn it lies in. */
  _strip(x, z, wide) {
    const S = this.surface; if (!S) return false;
    for (let k = 0; k < 4; k++) {
      const dx = [1, 0, 0.7071, 0.7071][k], dz = [0, 1, 0.7071, -0.7071][k]; let w = 0;
      for (const way of [0.5, -0.5]) { let n = 0, K = 0; do { n += way; w += 0.5; K = S.at(x + dx * n, z + dz * n); } while (w <= wide && isHard(K)); if (isHard(K) || isBlocked(K)) w = 99; }
      if (w <= wide) return true;
    }
    return false;
  }
  _tile(J, [tx, tz]) {
    if (J.shape.sod) { const qx = Math.max(0, Math.abs((tx + 0.5) * TILE - J.shape.x) - TILE / 2 - CELL), qz = Math.max(0, Math.abs((tz + 0.5) * TILE - J.shape.z) - TILE / 2 - CELL); if (qx * qx + qz * qz > J.shape.R ** 2) return; } // (the corners of its square)
    const S = this.surface, { shape, walls, P, px0, pz0, pw, only } = J, X = tx * TILE, Z = tz * TILE, d = this.d;
    // (walls that reach this tile)
    const near = walls.filter((w) => boxDist(w, X + TILE / 2, Z + TILE / 2) < TILE * 0.71 + CELL + 2);
    let p = this.page(tx, tz), touched = false;
    // (put by as it was, for a replay; but a collapse strikes the same tile many times over: what follows within 0.4 s is taken back with the blow before it.
    // Each sample has its own time and the height it had before, so only one struck twice in that time is a moment early)
    const when = Math.max(J.t, this.now - 0.02), was = p >= 0 && !shape.soft && this.keep && !(when >= this.put[p] && when - this.put[p] < 0.4) ? d.slice(p * AREA * 4, (p + 1) * AREA * 4) : null;
    for (let j = 0; j < PAGE; j++) for (let i = 0; i < PAGE; i++) {
      const x = X + (i - 1) * CELL, z = Z + (j - 1) * CELL;
      if (x < shape.x0 || x > shape.x1 || z < shape.z0 || z > shape.z1) continue;
      if (only && boxDist(only, x, z) > 2.5) continue;
      let room = S ? S.clear(x, z) : 99; // (to the nearest thing that must stay whole)
      for (let w = 0; w < near.length && room > 0; w++) room = Math.min(room, boxDist(near[w], x, z));
      if (room <= 0) continue;
      const o = p >= 0 ? (p * AREA + j * PAGE + i) * 4 : -1, kind = o >= 0 ? upK(d[o + 3]) : S ? S.at(x, z) : 0;
      if (isBlocked(kind)) continue;
      if (room < 4 && !isHard(kind)) { room -= this._shore(x, z); if (room < -0.8) continue; }
      const s = shape.at(x, z), sunk = shape.soft && isHard(kind);
      let move = s[0], edge = s[1], mill = s[2];
      if (sunk && (!mill || !this._strip(x, z, shape.strip))) continue; // (only under the sole itself: the lip round it is turf)
      const far = s[3];
      if (isHard(kind) && !sunk) {
        // the nearest plate that is broken, the nearest that is not: the line between them is the edge
        const cx = Math.floor(x / PLATE) - px0, cz = Math.floor(z / PLATE) - pz0;
        let nb = 99, nu = 99;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const q = ((cz + b) * pw + cx + a) * 3, e = (x - P[q]) ** 2 + (z - P[q + 1]) ** 2;
          if (P[q + 2]) { if (e < nb) nb = e; } else if (e < nu) nu = e;
        }
        if (nb > 98) continue;
        edge = nu > 98 ? 2 : (Math.sqrt(nu) - Math.sqrt(nb)) * 0.5;
      } else { edge += (shape.soft ? 0.12 : 0.9) * noise2(x * 0.55, z * 0.55, 11); move += 0.1 * noise2(x * 0.9, z * 0.9, 13); if (!shape.soft) mill = Math.max(mill, 0.6); }
      const turf = shape.sod && !isHard(kind) && s[shape.bare ? 4 : 2] < 0.34 + 0.16 * noise2(x * 0.8, z * 0.8, 23); // (a lawn that sinks stays a lawn, torn where it breaks)
      move += (0.05 + 0.1 * mill) * noise2(x * 1.25, z * 1.25, 17);
      edge = Math.min(edge, room - 0.2);
      if (edge < -0.75) continue;
      if (p < 0) { p = this._make(tx, tz); if (p < 0) return; this.first[p] = this.put[p] = when; }
      const at = (p * AREA + j * PAGE + i) * 4, was = d[at + 3], b0 = upB(was), h0 = b0 > 0.5 ? d[at] : 0;
      move *= step01(0.1, 2.5, room);
      const b1 = turf ? clamp(0.5 + edge / 1.5, 0, 0.74) : clamp(0.5 + edge / 1.5, 0, 1) + (edge > 0.25 ? clamp(mill, 0, 1) : 0), b = Math.max(b0, b1);
      if (b1 <= 0.02 && b0 <= 0) continue;
      let h1 = h0;
      // (two blows in one place: the deeper hole, the higher rim, never their sum; and no rim inside a hole)
      if (b1 > 0.5) h1 = clamp(b0 <= 0.5 ? move : move < 0 ? Math.min(h0, move) : Math.max(h0, h0 < 0 ? h0 + (move - h0) * step01(-0.7, 0, h0) : move), -MAX_DEPTH, MAX_RIM);
      if (b <= 0.95) h1 = Math.max(h1, LIP - 9 * step01(0.55, 0.95, b));
      if (b === b0 && Math.abs(h1 - d[at]) < 0.004) continue; // (nothing new here)
      d[at + 1] = pack2(b0 > 0.5 ? d[at] : LIP, 1, 1); d[at] = h1;
      d[at + 2] = Math.max(J.t + far / J.speed, this.now - 0.02); // (written late: it goes down from now)
      if (d[at + 2] + RISE > this.ends[p]) this.ends[p] = d[at + 2] + RISE + 1e-3;
      d[at + 3] = pack(b, b0, Math.max(upS(was), J.burnt * clamp(mill + 0.3, 0, 1)), kind);
      touched = true;
      if (b > 0.5 && i > 0 && j > 0 && i <= N && j <= N) { J.area += CELL * CELL; if (h1 < J.deep) J.deep = h1; }
      if (h1 < this.lo[p]) this.lo[p] = h1; if (h1 > this.hi[p]) this.hi[p] = h1;
    }
    if (touched && was && this.wound === this.was.length) { this.put[p] = when; this.was.push({ p, t: when, d: was }); if (this.was.length > this.keep) this.was.shift(); this.wound = this.was.length; }
    if (touched) { this.dirty.add(p); this.rev[p]++; this.last[p] = J.t; this.worth[p] = Math.max(this.worth[p], shape.soft ? 0 : Math.abs(shape.depth)); J.done.push(p); this.stamped++; if (this.onTile) this.onTile(tx, tz, J); }
  }
}
