// The load-bearing skeleton of a building, and what happens to it as parts of it go.
//
// A building's model is a shell. Under it this module keeps a coarse 3D grid of structural
// cells (a couple of bays wide, a few storeys high): columns and floors, a stronger core in a
// framed tower. Every blow takes health from the cells where it lands; a cell out of health is
// crushed. After every change the structure is solved again:
//   support   a cell stands if what is under it stands (straight down or one step diagonally:
//             floors corbel and arch over a gap), or if it reaches a standing cell sideways
//             within the span its kind of building can carry. What is not supported is loose.
//   load      every cell's weight goes down through what holds it: straight down a column, and
//             from a floor that hangs over a hole sideways onto the columns beside it. A cell
//             asked for more than it has (less, the more health it has lost) is crushed, and
//             its load moves to its neighbours: which may be too much for them in turn.
//   balance   where everything above a level has its centre of mass out past the cells left
//             under it, it cannot stand: that level's joints break, and it goes over.
// That repeats until nothing changes. Loose cells leave as rigid chunks (connected groups),
// which the game hands to its rigid-body world; what they land on is struck in turn.
// So: bite the top and the top is gone; cut a storey and everything above it comes down on
// the rest; undermine one side and the tower crushes toward it and goes over that way.
//
// No three.js, no randomness, no clock: the same blows give the same collapse on every
// machine (online, replays), and it runs in node (tools/structure_test.mjs).
// Coordinates are the grid's own: x 0..nx*sx, y 0..ny*sy (up), z 0..nz*sz.
// Cell index: ix + nx * (iz + nz * iy)  (a level is a row of the mask texture, city.js).

export const STRUCT_TUNE = {
  safety: 2.7,                            // an intact level carries its load this many times over
  tip: 0.85,                              // it goes over once the centre of mass above is this far out toward the edge of what carries it
  span: { frame: 2, masonry: 1 },         // cells a floor reaches sideways past its last support
  core: 2.4,                              // a core cell's strength against a perimeter cell's
  weak: 0.33,                              // share of its capacity a cell keeps at no health
  failing: 0.3,                           // capacity left once the building as a whole has given up (fail)
  bite: 0.75,                             // share of a blow that goes into the nearest cells until they are gone (the rest weakens all in reach)
  crushK: 0.2,                            // energy to crush a cell: this * its capacity * g * its height
  maxIds: 250,                            // chunk ids of one building at once (a byte in the mask)
};

const HELD_NONE = 255;

/** A structure for a grid of nx * ny * nz cells of (sx, sy, sz). solid: Uint8Array (1: there is
 *  structure in that cell), or null: all of it. type: 'frame' (a core, long spans, joints that take
 *  pull) | 'masonry'. cellHp: the health of one cell. */
export function createStructure({ nx, ny, nz, sx, sy, sz, solid = null, type = 'frame', cellHp = 1 }) {
  const N = nx * ny * nz;
  const S = {
    nx, ny, nz, sx, sy, sz, N, type,
    span: STRUCT_TUNE.span[type] ?? 2,
    solid: new Uint8Array(N), id: new Uint8Array(N).fill(1), hp: new Float32Array(N), hp0: new Float32Array(N),
    str: new Float32Array(N), cap: new Float32Array(N), cut: new Uint8Array(N), owner: new Int32Array(N).fill(-1),
    d: new Uint8Array(N).fill(HELD_NONE), ratio: new Float32Array(N), load: new Float32Array(N),
    solidCount: 0, standing: 0, capScale: 1, failing: false, rev: 0, freeIds: [], nextId: 2, chunks: new Map(),
  };
  for (let i = 0; i < N; i++) S.solid[i] = solid ? (solid[i] ? 1 : 0) : 1;
  // (a level with structure over a level with none would hang in the air from the start: filled in down to the ground)
  for (let iy = ny - 2; iy >= 0; iy--) for (let c = 0; c < nx * nz; c++) if (S.solid[c + nx * nz * (iy + 1)]) S.solid[c + nx * nz * iy] = 1;
  for (let i = 0; i < N; i++) if (S.solid[i]) { S.solidCount++; S.hp[i] = S.hp0[i] = cellHp; }
  S.standing = S.solidCount;
  if (!S.solidCount) return S;
  _strengths(S);
  _owners(S);
  _design(S);
  return S;
}

const _idx = (S, ix, iy, iz) => ix + S.nx * (iz + S.nz * iy);

/** Core cells: the deepest of each level's plan (a framed tower only), stronger than the rest. */
function _strengths(S) {
  const { nx, ny, nz } = S, L = nx * nz, depth = new Uint8Array(L);
  for (let iy = 0; iy < ny; iy++) {
    const o = L * iy;
    let most = 0;
    // (how many cells in from the edge of this level's plan: peeled a ring at a time)
    for (let c = 0; c < L; c++) depth[c] = S.solid[o + c] ? 255 : 0;
    for (let ring = 1; ring < 8; ring++) {
      let any = false;
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        const c = ix + nx * iz;
        if (depth[c] !== 255) continue;
        // (the plan's edge: the grid's own, or open air beside it; then whatever touches the ring before)
        const at = (x, z) => (x < 0 || z < 0 || x >= nx || z >= nz ? 0 : depth[x + nx * z]);
        const l = at(ix - 1, iz), r = at(ix + 1, iz), u = at(ix, iz - 1), dn = at(ix, iz + 1), want = ring - 1;
        if (l === want || r === want || u === want || dn === want) { depth[c] = 254; any = true; }
      }
      for (let c = 0; c < L; c++) if (depth[c] === 254) depth[c] = ring;
      if (!any) break;
      most = ring;
    }
    for (let c = 0; c < L; c++) if (S.solid[o + c]) S.str[o + c] = S.type === 'frame' && most >= 2 && (depth[c] === most || depth[c] === 255) ? STRUCT_TUNE.core : 1;
  }
}

/** A cell with no structure of its own (a spire, a cornice, the air beside a setback) is drawn with the
 *  structural cell nearest it, and goes where that goes: owner. */
function _owners(S) {
  const { nx, ny, nz, N } = S, q = new Int32Array(N);
  let head = 0, tail = 0;
  for (let i = 0; i < N; i++) if (S.solid[i]) { S.owner[i] = i; q[tail++] = i; }
  while (head < tail) {
    const i = q[head++], o = S.owner[i], ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / (nx * nz)) | 0;
    // (up first: what stands on a roof belongs to the roof)
    if (iy < ny - 1 && S.owner[i + nx * nz] < 0) { S.owner[i + nx * nz] = o; q[tail++] = i + nx * nz; }
    if (ix > 0 && S.owner[i - 1] < 0) { S.owner[i - 1] = o; q[tail++] = i - 1; }
    if (ix < nx - 1 && S.owner[i + 1] < 0) { S.owner[i + 1] = o; q[tail++] = i + 1; }
    if (iz > 0 && S.owner[i - nx] < 0) { S.owner[i - nx] = o; q[tail++] = i - nx; }
    if (iz < nz - 1 && S.owner[i + nx] < 0) { S.owner[i + nx] = o; q[tail++] = i + nx; }
    if (iy > 0 && S.owner[i - nx * nz] < 0) { S.owner[i - nx * nz] = o; q[tail++] = i - nx * nz; }
  }
}

/** Every cell is sized for the load it carries when the building is whole, the same margin throughout
 *  (columns are heavier lower down, and under a tower more than under the podium beside it): cap. */
function _design(S) {
  _support(S);
  _flow(S);
  for (let i = 0; i < S.N; i++) if (S.solid[i]) S.cap[i] = STRUCT_TUNE.safety * S.str[i] * Math.max(1, S.load[i]);
}

/** Which standing cells are held up, and how far sideways from their support: S.d (255: not held). */
function _support(S) {
  const { nx, ny, nz, d, id, solid, cut } = S, L = nx * nz, span = S.span;
  for (let iy = 0; iy < ny; iy++) {
    const o = L * iy;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const i = o + ix + nx * iz;
      if (!solid[i] || id[i] !== 1) { d[i] = HELD_NONE; continue; }
      if (iy === 0) { d[i] = 0; continue; }
      let dd = HELD_NONE;
      const dn = i - L;
      for (let dz = -1; dz <= 1 && dd; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = ix + dx, z = iz + dz;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const j = dn + dx + dz * nx;
        if (d[j] === 0 && !cut[j]) { dd = 0; break; }
      }
      // (on a floor that itself reaches out from its support: no further out than that floor)
      if (dd && d[dn] !== HELD_NONE && !cut[dn]) dd = Math.max(1, d[dn]);
      d[i] = dd;
    }
    for (let pass = 0; pass <= span; pass++) {
      let moved = false;
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        const i = o + ix + nx * iz;
        if (!solid[i] || id[i] !== 1 || d[i] === 0) continue;
        let best = d[i];
        if (ix > 0 && d[i - 1] + 1 < best) best = d[i - 1] + 1;
        if (ix < nx - 1 && d[i + 1] + 1 < best) best = d[i + 1] + 1;
        if (iz > 0 && d[i - nx] + 1 < best) best = d[i - nx] + 1;
        if (iz < nz - 1 && d[i + nx] + 1 < best) best = d[i + nx] + 1;
        if (best < d[i]) { d[i] = best; moved = true; }
      }
      if (!moved) break;
    }
    for (let c = 0; c < L; c++) if (d[o + c] > span) d[o + c] = HELD_NONE;
  }
}

/** What cell i can carry now: its design capacity, less for the health it has lost. */
export function capacityOf(S, i) {
  const f = S.hp0[i] > 0 ? Math.max(0, S.hp[i] / S.hp0[i]) : 0;
  return S.cap[i] * S.capScale * (STRUCT_TUNE.weak + (1 - STRUCT_TUNE.weak) * f);
}
/** The energy that crushes cell i (g: gravity). */
export function crushEnergy(S, i, g) { return STRUCT_TUNE.crushK * capacityOf(S, i) * g * S.sy; }

/** The weight every held cell carries: its own and all that comes down on it. A cell with a standing cell under
 *  it hands its load straight down (or, corbelled, to the standing cells a step diagonally below). A cell that
 *  hangs out sideways from its support hands its load to the standing cells of its level within reach, the
 *  nearer the more: so a hole in a wall puts what was over it onto the columns either side. Into S.load. */
function _flow(S) {
  const { nx, ny, nz, d, load, cut } = S, L = nx * nz, R = S.span + 1;
  load.fill(0);
  for (let iy = ny - 1; iy >= 0; iy--) {
    const o = L * iy;
    for (let c = 0; c < L; c++) if (d[o + c] !== HELD_NONE) load[o + c] += 1;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const i = o + ix + nx * iz;
      if (d[i] === HELD_NONE || d[i] === 0) continue;
      const q = load[i];
      if (iy > 0 && d[i - L] !== HELD_NONE && !cut[i - L]) { load[i - L] += q; continue; }   // (it rides on the overhang below it)
      let sum = 0;
      const x0 = Math.max(0, ix - R), x1 = Math.min(nx - 1, ix + R), z0 = Math.max(0, iz - R), z1 = Math.min(nz - 1, iz + R);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (d[o + x + nx * z] === 0) sum += 1 / Math.hypot(x - ix, z - iz);
      if (!(sum > 0)) continue;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (d[o + x + nx * z] === 0) load[o + x + nx * z] += q / Math.hypot(x - ix, z - iz) / sum;
    }
    if (iy === 0) break;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const i = o + ix + nx * iz;
      if (d[i] !== 0) continue;
      const q = load[i], dn = i - L;
      if (d[dn] === 0 && !cut[dn]) { load[dn] += q; continue; }
      let n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = ix + dx, z = iz + dz;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const j = dn + dx + dz * nx;
        if (d[j] === 0 && !cut[j]) n++;
      }
      if (!n) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = ix + dx, z = iz + dz;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const j = dn + dx + dz * nx;
        if (d[j] === 0 && !cut[j]) load[j] += q / n;
      }
    }
  }
}

/** One round of the stress check over the held cells. Crushes the overloaded cells of the level worst off (into
 *  out.crushed); or, where everything above a level has its centre of mass out past the cells left under it,
 *  breaks that level's joints: what is above is loose and goes over that way. Returns true if anything changed. */
function _stress(S, out) {
  const { nx, ny, nz, d, ratio, load } = S, L = nx * nz;
  _flow(S);
  let worst = 1, worstLevel = -1;
  for (let iy = ny - 1; iy >= 0; iy--) {
    const o = L * iy;
    for (let c = 0; c < L; c++) {
      const i = o + c;
      if (d[i] !== 0) { ratio[i] = 0; continue; }
      const r = load[i] / Math.max(1e-6, capacityOf(S, i));
      ratio[i] = r;
      // (the level worst off; of two as bad, the lower: more comes down)
      if (r > 1 && r >= worst - 1e-4) { worst = Math.max(worst, r); worstLevel = iy; }
    }
  }
  if (worstLevel >= 0) {
    const o = L * worstLevel;
    for (let c = 0; c < L; c++) if (ratio[o + c] > 1 && S.id[o + c] === 1) { _remove(S, o + c); out.crushed.push(o + c); }
    return true;
  }
  let W = 0, Mx = 0, Mz = 0, tipLevel = -1, tipBy = STRUCT_TUNE.tip;
  for (let iy = ny - 1; iy >= 0; iy--) {
    const o = L * iy;
    if (W > 0) {
      let n = 0, cx = 0, cz = 0;
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        const i = o + ix + nx * iz;
        if (d[i] !== 0 || S.cut[i] || !(load[i] > 1.0001)) continue;
        n++; cx += ix + 0.5; cz += iz + 0.5;
      }
      if (n) {
        cx /= n; cz /= n;
        const ex = Mx / W - cx, ez = Mz / W - cz, e = Math.hypot(ex, ez);
        if (e > 0.3) {
          let reach = 0;
          for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
            const i = o + ix + nx * iz;
            if (d[i] !== 0 || S.cut[i] || !(load[i] > 1.0001)) continue;
            reach = Math.max(reach, ((ix + 0.5 - cx) * ex + (iz + 0.5 - cz) * ez) / e + 0.5);
          }
          if (e / reach >= tipBy) { tipBy = e / reach; tipLevel = iy; }
        }
      }
    }
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      if (d[o + ix + nx * iz] === HELD_NONE) continue;
      W++; Mx += ix + 0.5; Mz += iz + 0.5;
    }
  }
  if (tipLevel >= 0) {
    const o = L * tipLevel;
    let any = false;
    for (let c = 0; c < L; c++) if (d[o + c] === 0 && !S.cut[o + c]) { S.cut[o + c] = 1; any = true; }
    return any;
  }
  return false;
}

function _remove(S, i) {
  if (S.id[i] === 1 && S.solid[i]) S.standing--;
  S.id[i] = 0; S.hp[i] = 0;
  S.rev++;
}

/** Standing cells crushed by something landing on them (the game's rigid bodies); settle() must follow. */
export function crushCells(S, cells) { for (const i of cells) if (S.solid[i] && S.id[i] === 1) _remove(S, i); }

/** A blow at (x, y, z) (the grid's coordinates) of radius r takes `amount` of health from the standing cells
 *  there, most from the nearest. Returns { dealt, crushed: [cell, ...] }; settle() must follow. */
export function strike(S, x, y, z, r, amount) {
  const { nx, ny, nz, sx, sy, sz } = S, out = { dealt: 0, crushed: [] };
  if (!S.standing || !(amount > 0)) return out;
  const pad = 0.5 * Math.max(sx, sy, sz), R = r + pad;
  const cells = [], weights = [];
  let sum = 0, near = -1, nearD = Infinity;
  const x0 = Math.max(0, Math.floor((x - R) / sx)), x1 = Math.min(nx - 1, Math.floor((x + R) / sx));
  const y0 = Math.max(0, Math.floor((y - R) / sy)), y1 = Math.min(ny - 1, Math.floor((y + R) / sy));
  const z0 = Math.max(0, Math.floor((z - R) / sz)), z1 = Math.min(nz - 1, Math.floor((z + R) / sz));
  for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
    const i = _idx(S, ix, iy, iz);
    if (!S.solid[i] || S.id[i] !== 1) continue;
    const dist = Math.hypot((ix + 0.5) * sx - x, (iy + 0.5) * sy - y, (iz + 0.5) * sz - z);
    if (dist >= R) continue;
    const w = (1 - dist / R) ** 2;
    cells.push(i); weights.push(w); sum += w;
  }
  if (!cells.length) {
    // (the blow fell where the building is already gone: it lands on what is nearest behind the hole)
    const reach = (R * 3) ** 2;
    for (let i = 0; i < S.N; i++) {
      if (!S.solid[i] || S.id[i] !== 1) continue;
      const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / (nx * nz)) | 0;
      const dd = ((ix + 0.5) * sx - x) ** 2 + ((iy + 0.5) * sy - y) ** 2 + ((iz + 0.5) * sz - z) ** 2;
      if (dd < nearD) { nearD = dd; near = i; }
    }
    if (near < 0 || nearD > reach) return out;
    cells.push(near); weights.push(1); sum = 1;
  }
  // Most of the blow goes into the cells nearest it, one after another, until it is spent: a bite out of the
  // building where it landed. The rest is spread over everything in reach, which is left weaker.
  const order = cells.map((i, k) => k).sort((p, q) => weights[q] - weights[p] || cells[p] - cells[q]);
  let bite = amount * STRUCT_TUNE.bite;
  for (const k of order) {
    if (!(bite > 0)) break;
    const i = cells[k], take = Math.min(S.hp[i], bite);
    S.hp[i] -= take; bite -= take; out.dealt += take;
  }
  const spread = amount * (1 - STRUCT_TUNE.bite) + bite;
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k], take = Math.min(S.hp[i], spread * weights[k] / sum);
    S.hp[i] -= take; out.dealt += take;
    if (S.hp[i] <= 1e-6) { _remove(S, i); out.crushed.push(i); }
  }
  return out;
}

/** Solve the structure after cells have gone. Returns { crushed: [cell, ...] (given way under load),
 *  chunks: [{ id, cells: [cell, ...] }] (loose now: rigid bodies for the game to drop), more }.
 *  rounds: at most this many rounds of failure now. more: there is more to come, and settle() is to be called again (a
 *  tower's foot giving way is a hundred rounds; all of them in one frame, nobody saw one thing bring down the next). */
export function settle(S, rounds = Infinity) {
  const out = { crushed: [], chunks: [], more: false };
  if (!S.solidCount) return out;
  for (let it = 0; it < S.ny * 8 + 64; it++) {
    _support(S);
    if (!_stress(S, out)) break;
    if (it + 1 >= rounds) { out.more = true; break; }
  }
  _support(S);
  // What is not held leaves, in connected groups
  const { nx, nz, N } = S, L = nx * nz, seen = new Uint8Array(N), stack = [];
  for (let s = 0; s < N; s++) {
    if (seen[s] || !S.solid[s] || S.id[s] !== 1 || S.d[s] !== HELD_NONE) continue;
    const cells = [];
    stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop();
      cells.push(i);
      const ix = i % nx, iz = ((i / nx) | 0) % nz;
      const nb = [ix > 0 ? i - 1 : -1, ix < nx - 1 ? i + 1 : -1, iz > 0 ? i - nx : -1, iz < nz - 1 ? i + nx : -1, i - L, i + L];
      for (const j of nb) {
        if (j < 0 || j >= N || seen[j] || !S.solid[j] || S.id[j] !== 1 || S.d[j] !== HELD_NONE) continue;
        seen[j] = 1; stack.push(j);
      }
    }
    const id = allocId(S);
    if (!id) { for (const i of cells) { _remove(S, i); out.crushed.push(i); } continue; }   // (no ids left: it goes to dust)
    for (const i of cells) { S.id[i] = id; S.cut[i] = 0; }
    S.standing -= cells.length;
    S.chunks.set(id, cells);
    out.chunks.push({ id, cells });
  }
  if (out.chunks.length) S.rev++;
  return out;
}

/** The building as a whole has given up (its health is spent): what is left carries a fraction of what it did,
 *  and if even that holds, the level worst off gives way. Then settle() as ever; returns its result. */
export function fail(S, rounds = Infinity) {
  S.failing = true;
  S.capScale = STRUCT_TUNE.failing;
  const out = settle(S, rounds);
  if (out.more || out.chunks.length || out.crushed.length || !S.standing) return out;
  // (still up: the level with the least left of what it was built with goes: the lowest such, so most comes down)
  const { nx, nz, ny } = S, L = nx * nz;
  let pick = -1, least = Infinity;
  for (let iy = 0; iy < ny - 1; iy++) {
    let have = 0, had = 0, n = 0;
    for (let c = 0; c < L; c++) { const i = L * iy + c; if (!S.solid[i]) continue; had += S.hp0[i]; if (S.id[i] === 1) { have += S.hp[i]; n++; } }
    if (!n || !had) continue;
    const f = have / had;
    if (f < least - 0.02) { least = f; pick = iy; }
  }
  if (pick < 0) pick = 0;
  // (the cells of that level that have lost the most go; the rest are overloaded by what they leave behind)
  const order = [];
  for (let c = 0; c < L; c++) { const i = L * pick + c; if (S.solid[i] && S.id[i] === 1) order.push(i); }
  order.sort((a, b) => S.hp[a] / S.hp0[a] - S.hp[b] / S.hp0[b] || a - b);
  const more = { crushed: [], chunks: [], more: false };
  for (let k = 0; k < order.length; k++) {
    _remove(S, order[k]); more.crushed.push(order[k]);
    if (k + 1 < Math.ceil(order.length * 0.45)) continue;
    const r = settle(S, rounds);
    more.crushed.push(...r.crushed); more.chunks.push(...r.chunks); more.more = r.more;
    if (r.more || r.chunks.length) break;
  }
  return more;
}

/** Standing cells taken out of the structure as one loose chunk, whatever held them (where the game has no
 *  rigid bodies to bring down what a fall lands on, the rest of a building that has given up is let go this
 *  way). Returns { id, cells } or null (no id left: they are crushed). */
export function detach(S, cells) {
  const mine = cells.filter((i) => S.solid[i] && S.id[i] === 1);
  if (!mine.length) return null;
  const id = allocId(S);
  if (!id) { for (const i of mine) _remove(S, i); return null; }
  for (const i of mine) { S.id[i] = id; S.cut[i] = 0; }
  S.standing -= mine.length;
  S.chunks.set(id, mine);
  S.rev++;
  return { id, cells: mine };
}

/** Cells a blow has just crushed (strike's result) go on as a loose chunk instead of to dust: the piece the blow
 *  knocked out of the wall. Returns { id, cells } or null (no id left: they stay crushed). */
export function reclaim(S, cells) {
  const mine = cells.filter((i) => S.solid[i] && S.id[i] === 0);
  if (!mine.length) return null;
  const id = allocId(S);
  if (!id) return null;
  for (const i of mine) S.id[i] = id;
  S.chunks.set(id, mine);
  S.rev++;
  return { id, cells: mine };
}

export function allocId(S) {
  if (S.freeIds.length) return S.freeIds.pop();
  if (S.nextId < 2 + STRUCT_TUNE.maxIds) return S.nextId++;
  return 0;
}
/** A chunk is done with (crushed away, or lying still and taken over by the wreckage): its cells are gone, its id free. */
export function freeChunk(S, id) {
  const cells = S.chunks.get(id);
  if (!cells) return;
  for (const i of cells) if (S.id[i] === id) S.id[i] = 0;
  S.chunks.delete(id);
  S.freeIds.push(id);
  S.rev++;
}
/** Cells of a chunk crushed away (an impact). */
export function crushOf(S, id, cells) {
  const all = S.chunks.get(id);
  if (!all) return;
  const gone = new Set(cells);
  for (const i of cells) if (S.id[i] === id) S.id[i] = 0;
  S.chunks.set(id, all.filter((i) => !gone.has(i)));
  S.rev++;
}
/** A chunk breaks into groups of its cells (each [cell, ...]): the first keeps its id, the others get their own.
 *  Returns [{ id, cells }]; a group there is no id for is crushed (id 0). */
export function splitChunk(S, id, groups) {
  const out = [];
  groups.forEach((cells, k) => {
    const nid = k === 0 ? id : allocId(S);
    for (const i of cells) S.id[i] = nid;
    if (nid) { S.chunks.set(nid, cells); out.push({ id: nid, cells }); }
  });
  S.rev++;
  return out;
}

/** Cells cut into groups of at most `most`, each connected: halved across their longest side until small enough. */
export function groupsOf(S, cells, most) {
  const { nx, nz } = S, L = nx * nz, done = [];
  const work = [cells];
  while (work.length) {
    const g = work.pop();
    if (g.length <= most) { for (const c of _connected(S, g)) done.push(c); continue; }
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, z0 = 1e9, z1 = -1;
    for (const i of g) { const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0; x0 = Math.min(x0, ix); x1 = Math.max(x1, ix); y0 = Math.min(y0, iy); y1 = Math.max(y1, iy); z0 = Math.min(z0, iz); z1 = Math.max(z1, iz); }
    const ex = (x1 - x0 + 1) * S.sx, ey = (y1 - y0 + 1) * S.sy, ez = (z1 - z0 + 1) * S.sz;
    const axis = ey >= ex && ey >= ez && y1 > y0 ? 1 : ex >= ez && x1 > x0 ? 0 : z1 > z0 ? 2 : y1 > y0 ? 1 : 0;
    const mid = axis === 1 ? (y0 + y1 + 1) / 2 : axis === 0 ? (x0 + x1 + 1) / 2 : (z0 + z1 + 1) / 2;
    const a = [], b = [];
    for (const i of g) { const v = axis === 1 ? (i / L) | 0 : axis === 0 ? i % nx : ((i / nx) | 0) % nz; (v + 0.5 < mid ? a : b).push(i); }
    if (!a.length || !b.length) { for (const c of _connected(S, g)) done.push(c); continue; }
    work.push(a, b);
  }
  return done;
}
/** Cells broken into about `parts` shards: every cell goes to the nearest of a few points strewn among them, each with a
 *  reach of its own along each axis and a little chance, so no break is a flat cut and no two shards are alike. Each
 *  comes back connected (so there may be a few more, some of them crumbs). */
export function shardsOf(S, cells, parts, rnd = Math.random) {
  if (parts < 2 || cells.length < 4) return _connected(S, cells);
  const { nx, nz, sx, sy, sz } = S, L = nx * nz, unit = Math.cbrt(sx * sy * sz), seeds = [];
  const at = (i) => [(i % nx) * sx, ((i / L) | 0) * sy, (((i / nx) | 0) % nz) * sz];
  // (each point the furthest from the others of a few picked blind: spread out, but not evenly)
  for (let k = 0; k < parts; k++) {
    let best = null, bd = -1;
    for (let t = 0; t < (k ? 5 : 1); t++) {
      const p = at(cells[Math.min(cells.length - 1, Math.floor(rnd() * cells.length))]);
      let d = Infinity;
      for (const s of seeds) d = Math.min(d, (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2);
      if (d > bd) { bd = d; best = p; }
    }
    seeds.push([...best, 0.7 + rnd() * 0.8, 0.8 + rnd() * 0.9, 0.7 + rnd() * 0.8]);
  }
  const groups = seeds.map(() => []);
  for (const i of cells) {
    const x = (i % nx) * sx, y = ((i / L) | 0) * sy, z = (((i / nx) | 0) % nz) * sz;
    // (the chance goes by blocks of two cells: by the cell it left a break peppered with crumbs)
    const block = ((i % nx) >> 1) + 512 * ((((i / nx) | 0) % nz) >> 1) + 262144 * (((i / L) | 0) >> 1);
    let best = 0, bd = Infinity;
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k], d = Math.sqrt(((x - s[0]) * s[3]) ** 2 + ((y - s[1]) * s[4]) ** 2 + ((z - s[2]) * s[5]) ** 2) + _grain(block, k) * unit * 1.3;
      if (d < bd) { bd = d; best = k; }
    }
    groups[best].push(i);
  }
  const out = [];
  for (const g of groups) if (g.length) for (const c of _connected(S, g)) out.push(c);
  return out;
}
/** A number in 0..1 that is always the same for block i and point k. */
function _grain(i, k) { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
let _seen = new Uint8Array(0);
function _connected(S, cells) {
  const { nx, nz, N } = S, L = nx * nz, out = [];
  if (_seen.length < N) _seen = new Uint8Array(N);
  const left = _seen;   // (1: a cell of these not yet in a group; all 0 again at the end)
  for (const i of cells) left[i] = 1;
  for (const s of cells) {
    if (!left[s]) continue;
    const g = [], stack = [s];
    left[s] = 0;
    while (stack.length) {
      const i = stack.pop();
      g.push(i);
      const ix = i % nx, iz = ((i / nx) | 0) % nz;
      const nb = [ix > 0 ? i - 1 : -1, ix < nx - 1 ? i + 1 : -1, iz > 0 ? i - nx : -1, iz < nz - 1 ? i + nx : -1, i - L, i + L];
      for (const j of nb) if (j >= 0 && j < N && left[j]) { left[j] = 0; stack.push(j); }
    }
    out.push(g);
  }
  return out;
}

/** The cells with this id (1: what stands) as a few boxes [x0, y0, z0, x1, y1, z1] in cells (x1.. one past):
 *  for colliders. Runs up each column, then joined along x and z where they match. */
export function boxesOf(S, id, cells = null) {
  const { nx, ny, nz, N } = S, L = nx * nz, out = [];
  const mine = new Uint8Array(N);
  if (cells) for (const i of cells) mine[i] = S.id[i] === id ? 1 : 0;
  else for (let i = 0; i < N; i++) mine[i] = S.solid[i] && S.id[i] === id ? 1 : 0;
  for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    if (!mine[ix + nx * iz + L * iy]) continue;
    let y1 = iy + 1;
    while (y1 < ny && mine[ix + nx * iz + L * y1]) y1++;
    let x1 = ix + 1;
    grow: while (x1 < nx) { for (let y = iy; y < y1; y++) if (!mine[x1 + nx * iz + L * y]) break grow; x1++; }
    let z1 = iz + 1;
    growz: while (z1 < nz) { for (let y = iy; y < y1; y++) for (let x = ix; x < x1; x++) if (!mine[x + nx * z1 + L * y]) break growz; z1++; }
    for (let y = iy; y < y1; y++) for (let z = iz; z < z1; z++) for (let x = ix; x < x1; x++) mine[x + nx * z + L * y] = 0;
    out.push([ix, iy, iz, x1, y1, z1]);
  }
  return out;
}

/** The same boxes for a loose piece's collider. A ragged piece of many cells is boxed on cells twice the size (each at
 *  least half full): its outline is for the eye, and forty little boxes a piece were for nothing. */
export function bodyBoxesOf(S, id, cells) {
  const { nx, ny, nz } = S, L = nx * nz, big = cells.length > 40, step = big ? 2 : 1;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1, y1 = -1, z1 = -1;
  for (const i of cells) {
    const x = ((i % nx) / step) | 0, z = ((((i / nx) | 0) % nz) / step) | 0, y = (((i / L) | 0) / step) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, n = new Uint8Array(w * h * d);
  for (const i of cells) n[((i % nx) / step | 0) - x0 + w * (((((i / nx) | 0) % nz) / step | 0) - z0 + d * ((((i / L) | 0) / step | 0) - y0))]++;
  const box = (most) => {
    const T = { nx: w, ny: h, nz: d, N: w * h * d, id: new Uint8Array(w * h * d), solid: null }, on = [];
    for (let k = 0; k < T.N; k++) if (n[k] >= most) { T.id[k] = 1; on.push(k); }
    return boxesOf(T, 1, on);
  };
  // (six boxes will do for any of them: the largest)
  const few = (list) => (list.length <= 6 ? list : list.sort((p, q) => (q[3] - q[0]) * (q[4] - q[1]) * (q[5] - q[2]) - (p[3] - p[0]) * (p[4] - p[1]) * (p[5] - p[2])).slice(0, 6));
  let out = few(box(big ? 5 : 1));   // (more than half: two pieces that share a block do not both have it)
  if (!out.length) out = few(box(1));
  return out.map(([a, b, c, e, f, g]) => [(a + x0) * step, (b + y0) * step, (c + z0) * step, Math.min(nx, (e + x0) * step), Math.min(ny, (f + y0) * step), Math.min(nz, (g + z0) * step)]);
}

/** Where cells sit: { n, x, y, z (their centre of mass, the grid's coordinates), min: [x, y, z], max } . */
export function massOf(S, cells) {
  const { nx, nz, sx, sy, sz } = S, L = nx * nz;
  let x = 0, y = 0, z = 0, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const i of cells) {
    const ix = i % nx, iz = ((i / nx) | 0) % nz, iy = (i / L) | 0;
    x += ix + 0.5; y += iy + 0.5; z += iz + 0.5;
    x0 = Math.min(x0, ix); y0 = Math.min(y0, iy); z0 = Math.min(z0, iz); x1 = Math.max(x1, ix + 1); y1 = Math.max(y1, iy + 1); z1 = Math.max(z1, iz + 1);
  }
  const n = cells.length || 1;
  return { n: cells.length, x: x / n * sx, y: y / n * sy, z: z / n * sz, min: [x0 * sx, y0 * sy, z0 * sz], max: [x1 * sx, y1 * sy, z1 * sz] };
}

/** How near the structure is to giving way, as of the last settle(): { max: the most any standing cell is asked for
 *  against what it has (1: it fails), x, z: where the cells asked for most are, from the middle of the plan (the
 *  grid's units) }. What sags a building toward its weak side before it goes. */
export function stressOf(S) {
  const { nx, nz, N } = S;
  let max = 0;
  for (let i = 0; i < N; i++) if (S.d[i] === 0 && S.id[i] === 1 && S.ratio[i] > max) max = S.ratio[i];
  let x = 0, z = 0, w = 0;
  if (max > 0) for (let i = 0; i < N; i++) {
    if (S.d[i] !== 0 || S.id[i] !== 1 || S.ratio[i] < max * 0.7) continue;
    const r = S.ratio[i];
    x += r * ((i % nx) + 0.5 - nx / 2) * S.sx; z += r * ((((i / nx) | 0) % nz) + 0.5 - nz / 2) * S.sz; w += r;
  }
  return { max, x: w ? x / w : 0, z: w ? z / w : 0 };
}

/** How much of the structure still stands, 0..1. */
export function integrity(S) { return S.solidCount ? S.standing / S.solidCount : 0; }
/** The top of what stands, in levels (0: nothing). */
export function standingLevels(S) {
  const L = S.nx * S.nz;
  for (let iy = S.ny - 1; iy >= 0; iy--) for (let c = 0; c < L; c++) { const i = L * iy + c; if (S.solid[i] && S.id[i] === 1) return iy + 1; }
  return 0;
}
/** The id a cell is drawn with: its own, or its owner's (0: gone). */
export function shownId(S, i) { const o = S.solid[i] ? i : S.owner[i]; return o < 0 ? 1 : S.id[o]; }
/** Does anything stand in column (ix, iz) between levels y0 and y1 (one past)? */
export function columnStands(S, ix, iz, y0 = 0, y1 = S.ny) {
  const L = S.nx * S.nz, c = ix + S.nx * iz;
  for (let iy = Math.max(0, y0); iy < Math.min(S.ny, y1); iy++) if (S.solid[c + L * iy] && S.id[c + L * iy] === 1) return true;
  return false;
}

/** A question to ask of an outline (segs: plan segments, x, z, x, z ...): is (px, pz) within its reach along both axes, walls
 *  to either side of it both ways? Not the even-odd rule: a model of several shells that overlap, or one left open, has
 *  no reliable inside. */
export function insideOf(segs) {
  if (segs.length <= 600) return (px, pz) => {
    let l = false, r = false, u = false, d = false;
    for (let i = 0; i < segs.length; i += 4) {
      const ax = segs[i], az = segs[i + 1], bx = segs[i + 2], bz = segs[i + 3];
      if ((az > pz) !== (bz > pz)) { const x = ax + (pz - az) / (bz - az) * (bx - ax); if (x > px) r = true; else l = true; }
      if ((ax > px) !== (bx > px)) { const z = az + (px - ax) / (bx - ax) * (bz - az); if (z > pz) d = true; else u = true; }
      if (l && r && u && d) return true;
    }
    return false;
  };
  // (an outline of thousands of segments, a stadium's, asked of a thousand points: sorted into strips first, each way. Only the
  // segments that reach into a point's strip can cross the line through it: the same sums, a tenth of the time)
  const X = _strips(segs, 0), Z = _strips(segs, 1);
  return (px, pz) => {
    if (!(px >= X.lo && px <= X.hi && pz >= Z.lo && pz <= Z.hi)) return false;
    let l = false, r = false, u = false, d = false;
    for (let k = Z.of(pz), n = Z.from[k], e = Z.from[k + 1]; n < e && !(l && r); n++) {
      const i = Z.list[n], ax = segs[i], az = segs[i + 1], bx = segs[i + 2], bz = segs[i + 3];
      if ((az > pz) !== (bz > pz)) { const x = ax + (pz - az) / (bz - az) * (bx - ax); if (x > px) r = true; else l = true; }
    }
    if (!l || !r) return false;
    for (let k = X.of(px), n = X.from[k], e = X.from[k + 1]; n < e && !(u && d); n++) {
      const i = X.list[n], ax = segs[i], az = segs[i + 1], bx = segs[i + 2], bz = segs[i + 3];
      if ((ax > px) !== (bx > px)) { const z = az + (px - ax) / (bx - ax) * (bz - az); if (z > pz) d = true; else u = true; }
    }
    return u && d;
  };
}
/** The segments by which of 24 strips along x (k 0) or z (k 1) they reach into. */
function _strips(segs, k, N = 24) {
  let lo = Infinity, hi = -Infinity;
  for (let i = k; i < segs.length; i += 2) { const v = segs[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const w = (hi - lo) / N || 1, of = (v) => Math.min(N - 1, Math.max(0, Math.floor((v - lo) / w))), from = new Int32Array(N + 1);
  const each = (fn) => { for (let i = 0; i < segs.length; i += 4) { const a = segs[i + k], b = segs[i + 2 + k]; if (a !== b) for (let j = of(Math.min(a, b)), e = of(Math.max(a, b)); j <= e; j++) fn(j, i); } };
  each((j) => { from[j + 1]++; });
  for (let j = 0; j < N; j++) from[j + 1] += from[j];
  const at = from.slice(), list = new Int32Array(from[N]);
  each((j, i) => { list[at[j]++] = i; });
  return { lo, hi, of, from, list };
}
