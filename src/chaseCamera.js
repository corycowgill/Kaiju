// Where the chase camera may stand in a street of towers (game.js updateCamera). In the open it stands
// exactly where its rig puts it: behind the kaiju, over the right shoulder. Between buildings the boom
// is shortened, raised or swung to the other shoulder, so that the kaiju is always in plain sight and
// the camera never inside a house: with a wall at its back the kaiju is looked down on from above, the
// street ahead still in the picture. (It used to be pulled in along the one line behind the kaiju and
// no nearer than 11 u: with a wall 7 u behind, that is inside the building.)
//
// Pure: it knows only boxes (world.buildingGrid's buildings), so it is tested and tuned in Node
// (tools/chase_camera_test.mjs).

const STEPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80].map((d) => d * Math.PI / 180); // how far the boom may be raised
const MAX_RAISE = STEPS[STEPS.length - 1];
const SOFT = 2.6, HARD = 1.3;     // u kept from a wall: where the boom is planned, and where the camera may at the least stand
const AHEAD = [0.32, 0.7];        // s: a wall the kaiju is about to bring behind it counts already
const SIDE_COST = 0.16;           // the other shoulder is a last choice before a high boom, not a first
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function createChaseCamera() {
  // The boxes round the kaiju this frame, each in its own frame (turned lots): reused, never reallocated
  const boxes = [];
  let count = 0;
  const S = { raise: 0, rate: 0, side: 1, dist: 0, raiseTo: 0, sideTo: 1, calm: 0, turn: 0, on: false };
  let gx = 0, gz = 0, gr = 0, gb = 0, K = 1; // (K: the body's size, 1 or a small kaiju's: every distance kept goes by it)
  function take(b) {
    if (b.destroyed || !(b.h > 3 * K) || b.isBridge || b.isFence) return; // (a bridge's box is mostly air)
    const o = b.obb, hw = o ? o.hw : b.w / 2, hd = o ? o.hd : b.d / 2, c = o ? o.c : 1, s = o ? o.s : 0;
    const rx = gx - b.x, rz = gz - b.z, ax = rx * c - rz * s, az = rx * s + rz * c, lx = Math.abs(ax) - hw, lz = Math.abs(az) - hd, off = Math.max(lx, lz);
    if (off > gr) return;
    if (lx < 0 && lz < 0) return; // (the kaiju stands in the hole it has made in this one)
    const q = boxes[count] || (boxes[count] = {});
    q.x = b.x; q.z = b.z; q.hw = hw; q.hd = hd; q.c = c; q.s = s; q.h = b.h; count++;
    // Nearer to the box than the body is wide: that side of it is air (a tower that narrows, a wall bitten away: the body
    // stops at what stands, structure.js), and the box begins where the body ends. (With 2 u to a wall that was not
    // there every boom was cut to 5 u, and the lens stood inside the kaiju.)
    if (off < gb) {
      const e = Math.min(gb - off, lx >= lz ? hw : hd) / 2;
      if (lx >= lz) { const m = ax < 0 ? -e : e; q.hw -= e; q.x -= m * c; q.z += m * s; } else { const m = az < 0 ? -e : e; q.hd -= e; q.x -= m * s; q.z -= m * c; }
    }
  }
  /** Gather the buildings within r of (x, z). body: how near to a wall the kaiju can stand (0: not asked). */
  function gather(grid, x, z, r, body = 0) {
    count = 0; gx = x; gz = z; gr = r; gb = body;
    if (grid) grid.forEachNear(x, z, r + Math.max(grid.maxHalfX || 0, grid.maxHalfZ || 0), take);
  }
  /** How far from (ox, oy, oz) along the unit direction before a wall is nearer than pad; at most len. */
  function clear(ox, oy, oz, dx, dy, dz, len, pad) {
    let best = len;
    for (let i = 0; i < count; i++) {
      const b = boxes[i], rx = ox - b.x, rz = oz - b.z;
      const lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c, ux = dx * b.c - dz * b.s, uz = dx * b.s + dz * b.c;
      let t0 = 0, t1 = best;
      // (a kaiju that leans on a wall is nearer to it than the pad, and one that has bitten into a house stands in its box)
      const off = Math.max(Math.abs(lx) - b.hw, Math.abs(lz) - b.hd), gap = oy < b.h ? Math.min(pad, off * 0.6) : pad;
      if (gap <= 0) continue;
      // the three slabs
      const hx = b.hw + gap, hz = b.hd + gap, top = b.h + pad;
      if (Math.abs(ux) < 1e-9) { if (Math.abs(lx) > hx) continue; } else { const a = (-hx - lx) / ux, e = (hx - lx) / ux; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); }
      if (t0 >= t1) continue;
      if (Math.abs(uz) < 1e-9) { if (Math.abs(lz) > hz) continue; } else { const a = (-hz - lz) / uz, e = (hz - lz) / uz; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); }
      if (t0 >= t1) continue;
      if (dy > 1e-9) t1 = Math.min(t1, (top - oy) / dy); else if (dy < -1e-9) t0 = Math.max(t0, (top - oy) / dy); else if (oy > top) continue;
      if (t0 < t1 && t0 < best) best = t0;
    }
    return best;
  }

  const B = { back: 0, up: 0, side: 0, sin: 0, cos: 1, len: 0 };
  const D = { x: 0, y: 0, z: 0 };
  /** D = the unit direction of the boom raised by phi, over the shoulder `side` (1 right .. -1 left); returns its length. */
  function boom(phi, side) {
    const c = Math.cos(phi), s = Math.sin(phi), sd = B.side * side;
    const hx = -B.sin * B.back - B.cos * sd, hz = -B.cos * B.back + B.sin * sd, flat = Math.hypot(B.back, sd);
    D.x = hx * c; D.y = B.up * c + flat * s; D.z = hz * c;
    const l = Math.hypot(D.x, D.y, D.z) || 1;
    D.x /= l; D.y /= l; D.z /= l;
    return B.len * (1 + 0.18 * s); // (from above there is room to stand back)
  }
  /** What is wrong with a boom: how high it is, how short the walls cut it, how close to the body that is. */
  function cost(p, phi, side, vx, vz, o) {
    const len = boom(phi, side);
    let c = clear(p.x, p.y, p.z, D.x, D.y, D.z, len, SOFT * K);
    if (vx || vz) for (let i = 0; i < AHEAD.length; i++) c = Math.min(c, clear(p.x + vx * AHEAD[i], p.y, p.z + vz * AHEAD[i], D.x, D.y, D.z, len, SOFT * K) + (2 + 5 * i) * K);
    // out of the body: past its girth, or over its head
    const flat = Math.hypot(D.x, D.z), out = Math.min(flat > 1e-3 ? o.girth / flat : 1e9, D.y > 1e-3 ? o.crown / D.y : 1e9) + 4 * K;
    const short = Math.max(0, 1 - c / (len * 0.82)), inBody = Math.max(0, 1 - c / Math.min(out, len * 0.8));
    return 0.55 * phi / MAX_RAISE + (side < 0 ? SIDE_COST : 0) + 2.4 * short * short + 3 * inBody;
  }

  return {
    state: S,
    gather, clear,
    /** The next frame starts from the rig's own place. */
    reset() { S.on = false; },
    /**
     * Plan the boom. p: the pivot over the kaiju; o: { sin, cos (of the yaw), back, up, side (the rig's offset, u), vx, vz (its
     * velocity), girth (of the body), crown (its top over the pivot), body (how near to a wall it can stand), k (its size, 1 unless it is a small one) }; dt real seconds. out: { x, y, z } where the camera should be.
     */
    solve(grid, p, o, dt, out) {
      K = o.k || 1;
      B.sin = o.sin; B.cos = o.cos; B.back = o.back; B.up = o.up; B.side = o.side; B.len = Math.hypot(o.back, o.up, o.side);
      gather(grid, p.x, p.z, B.len + 14, o.body);
      const fresh = !S.on;
      if (fresh) { S.on = true; S.raise = S.raiseTo = S.rate = 0; S.side = S.sideTo = 1; S.dist = B.len; S.calm = S.turn = 0; }
      // The cheapest boom, the present one keeping its place for a small difference
      const vx = o.vx || 0, vz = o.vz || 0;
      let to = 0, side = 1;
      if (count) {
        let best = cost(p, 0, 1, vx, vz, o) - (S.raiseTo === 0 && S.sideTo === 1 ? 0.06 : 0);
        if (best > 0.01) for (let k = 0; k < (B.side ? 2 : 1); k++) for (let i = k ? 0 : 1; i < STEPS.length; i++) {
          const sd = k ? -1 : 1, c = cost(p, STEPS[i], sd, vx, vz, o) - (S.sideTo === sd && Math.abs(S.raiseTo - STEPS[i]) < 0.15 ? 0.06 : 0);
          if (c < best) { best = c; to = STEPS[i]; side = sd; }
        }
      }
      // Up at once; down again only when it has been clear for a while (between two houses it would nod at every gap)
      if (to >= S.raiseTo - 0.01) { S.raiseTo = to; S.calm = 0; } else if ((S.calm += dt) > 1.2) S.raiseTo = to;
      if (fresh) S.side = S.sideTo = side;
      if (side === S.sideTo) S.turn = 0; else if ((S.turn += dt) > (side < 0 ? 0.12 : 1.2)) S.sideTo = side;
      // (on a critically damped spring: it neither starts nor stops with a jerk)
      if (fresh) S.raise = S.raiseTo;
      else {
        const w = S.raiseTo > S.raise ? 8 : 2.6, x = S.raise - S.raiseTo, e = Math.exp(-w * dt), t = (S.rate + w * x) * dt;
        S.rate = (S.rate - w * t) * e; S.raise = clamp(S.raiseTo + (x + t) * e, 0, MAX_RAISE);
      }
      S.side += (S.sideTo - S.side) * (fresh ? 1 : 1 - Math.exp(-dt / 0.28));
      const len = boom(S.raise, S.side), free = clear(p.x, p.y, p.z, D.x, D.y, D.z, len, SOFT * K);
      S.dist += (free - S.dist) * (fresh ? 1 : 1 - Math.exp(-dt / (free < S.dist ? 0.05 : 0.45)));
      const d = Math.min(S.dist, free);
      out.x = p.x + D.x * d; out.y = p.y + D.y * d; out.z = p.z + D.z * d;
      return S;
    },
    /** Is there room for the boom o (as solve() takes it) as it stands: no wall in it or about to be, and the lens not up over the
     *  roofs already? (Asked before the rig leans out: solve() would cut, raise or swing a boom that has none.) */
    room(grid, p, o) {
      if (S.on && (S.raiseTo > 0 || S.raise > 0.02)) return false;
      K = o.k || 1;
      B.sin = o.sin; B.cos = o.cos; B.back = o.back; B.up = o.up; B.side = o.side; B.len = Math.hypot(o.back, o.up, o.side);
      gather(grid, p.x, p.z, B.len + 14, o.body);
      if (!count) return true;
      const len = boom(0, S.on ? S.sideTo : 1), vx = o.vx || 0, vz = o.vz || 0;
      if (clear(p.x, p.y, p.z, D.x, D.y, D.z, len, SOFT * K) < len - 0.01) return false;
      if (vx || vz) for (let i = 0; i < AHEAD.length; i++) if (clear(p.x + vx * AHEAD[i], p.y, p.z + vz * AHEAD[i], D.x, D.y, D.z, len, SOFT * K) + (2 + 5 * i) * K < len * 0.82) return false;
      return true;
    },
    /**
     * The camera on its way there (it follows with a lag): never in a wall, never with one between it and the kaiju. c (moved) is
     * brought in along its line of sight, so the picture keeps its direction and only the wall is gone from it. Nearer than keep
     * (u; out of the kaiju's own body) it goes no further in but up, over the head: a quick turn with a tower close behind had it
     * inside the kaiju for half a second, until the boom had risen.
     */
    settle(p, c, keep = 0) {
      if (!count) return false;
      const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, l = Math.hypot(dx, dy, dz);
      if (l < 1e-3) return false;
      const d = clear(p.x, p.y, p.z, dx / l, dy / l, dz / l, l, HARD * K);
      if (d >= l - 1e-4 && l >= keep) return false;
      const k = Math.min(1, d / l), hx = dx * k, hz = dz * k;
      c.x = p.x + hx; c.z = p.z + hz;
      c.y = p.y + (k * l < keep ? Math.sqrt(Math.max(0, keep * keep - hx * hx - hz * hz)) : dy * k);
      return true;
    },
    /** 0 in the open .. 1 with the boom all the way up. */
    get raised() { return clamp(S.raise / MAX_RAISE, 0, 1); },
  };
}
