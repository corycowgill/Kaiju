// A mini kaiju climbs (miniKaiju.js): walk into a wall and keep walking, and it goes up it, hand over hand, each hand tearing a
// piece out of the facade. Over the edge it stands on the roof and walks there; off a roof or a wall it leaps, falls, catches the
// next wall it flies into, and comes down in the street with a blow.
//
// Pure of the game: createClimb(d) is given what it needs (d: near(x, z, r, fn), shapeOf(b), gone(b, x, y, z), tear(...), land(h),
// grab(), and the like) and moves a position. A building is its own model here, not its box: a wall that steps back or curves is
// climbed where it is (shapeFrom), so a setback is a ledge to stand on and a round tower is gone round.

const { abs, min, max, hypot, floor, sin, cos, atan2, exp, sign } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const CLIMB = Object.freeze({
  up: 5.2, fast: 1.65, side: 0.8,       // u/s up a wall; sprinting; along it
  least: 1.9,                           // u: a wall lower than this is walked into, not climbed
  press: 0.16,                          // s of walking into a wall before it takes hold
  plant: 1.15,                          // u of wall from one hand to the next
  edge: 0.45,                           // s of walking at a roof's edge before it steps off
  step: 0.75, gravity: 27, most: 42,    // what it steps up or down on a roof; its fall
  leapUp: 9.5, leapOut: 8, long: 19,    // a leap: up, away from the wall, and the charge's long one
});

/** What a building is to climb: { wall(ox, oy, oz, dx, dz, far) -> { t, nx, nz } | null, top(x, z, below) -> y | -1, h }.
 *  parts: [{ V: Float32Array of world vertices, ix: indices | null, n: how many corners }]. */
export function shapeFrom(parts) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, count = 0;
  for (const p of parts) { for (let i = 0; i < p.V.length; i += 3) { x0 = min(x0, p.V[i]); x1 = max(x1, p.V[i]); y0 = min(y0, p.V[i + 1]); y1 = max(y1, p.V[i + 1]); z0 = min(z0, p.V[i + 2]); z1 = max(z1, p.V[i + 2]); } count += p.n / 3; }
  if (!(count > 0) || !(y1 > y0)) return null;
  const T = new Float32Array(count * 9); let m = 0;
  for (const { V, ix, n } of parts) for (let i = 0; i < n; i++) { const v = (ix ? ix[i] : i) * 3; T[m++] = V[v]; T[m++] = V[v + 1]; T[m++] = V[v + 2]; }
  // (walls by height, flats by a grid of the plan)
  const BY = clamp(Math.ceil((y1 - y0) / 1.5), 1, 64), NG = 14, sy = (y1 - y0) / BY, gx = (x1 - x0) / NG || 1, gz = (z1 - z0) / NG || 1, bands = Array.from({ length: BY }, () => []), cells = Array.from({ length: NG * NG }, () => []);
  for (let t = 0; t < count; t++) {
    const o = t * 9, ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = hypot(nx, ny, nz);
    if (!(l > 1e-9)) continue;
    if (hypot(nx, nz) > 0.25 * l) { const a = clamp(floor((min(ay, by, cy) - y0) / sy), 0, BY - 1), b = clamp(floor((max(ay, by, cy) - y0) / sy), 0, BY - 1); for (let k = a; k <= b; k++) bands[k].push(o); }
    if (abs(ny) > 0.3 * l) {
      const a = clamp(floor((min(ax, bx, cx) - x0) / gx), 0, NG - 1), b = clamp(floor((max(ax, bx, cx) - x0) / gx), 0, NG - 1), e = clamp(floor((min(az, bz, cz) - z0) / gz), 0, NG - 1), f = clamp(floor((max(az, bz, cz) - z0) / gz), 0, NG - 1);
      for (let i = a; i <= b; i++) for (let k = e; k <= f; k++) cells[i * NG + k].push(o);
    }
  }
  const hit = { t: 0, nx: 0, nz: 0 };
  return {
    h: y1, x0, x1, z0, z1,
    /** The first wall from (ox, oy, oz) along the level unit direction (dx, dz), within far. */
    wall(ox, oy, oz, dx, dz, far) {
      if (oy < y0 || oy > y1) return null;
      let best = far, at = -1;
      for (const o of bands[clamp(floor((oy - y0) / sy), 0, BY - 1)]) {
        const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2], e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
        const px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y, det = e1x * px + e1y * py + e1z * pz;
        if (abs(det) < 1e-9) continue;
        const f = 1 / det, sx = ox - T[o], sY = oy - T[o + 1], sz = oz - T[o + 2], u = (sx * px + sY * py + sz * pz) * f;
        if (u < -1e-4 || u > 1.0001) continue;
        const qx = sY * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sY * e1x, v = (dx * qx + dz * qz) * f;
        if (v < -1e-4 || u + v > 1.0001) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * f;
        if (t >= 0 && t < best) { best = t; at = o; }
      }
      if (at < 0) return null;
      const o = at, e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2], e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
      let nx = e1y * e2z - e1z * e2y, nz = e1x * e2y - e1y * e2x; const l = hypot(nx, nz) || 1, s = nx * dx + nz * dz > 0 ? -1 : 1;
      hit.t = best; hit.nx = nx / l * s; hit.nz = nz / l * s; return hit;
    },
    /** The highest flat over (x, z) that is no higher than below; -1: none. */
    top(x, z, below = Infinity) {
      if (x < x0 || x > x1 || z < z0 || z > z1) return -1;
      let best = -1;
      for (const o of cells[clamp(floor((x - x0) / gx), 0, NG - 1) * NG + clamp(floor((z - z0) / gz), 0, NG - 1)]) {
        const ax = T[o], az = T[o + 2], ux = T[o + 3] - ax, uz = T[o + 5] - az, vx = T[o + 6] - ax, vz = T[o + 8] - az, d = ux * vz - uz * vx;
        if (abs(d) < 1e-9) continue;
        const px = x - ax, pz = z - az, a = (px * vz - pz * vx) / d, b = (ux * pz - uz * px) / d;
        if (a < -1e-4 || b < -1e-4 || a + b > 1.0001) continue;
        const y = T[o + 1] + a * (T[o + 4] - T[o + 1]) + b * (T[o + 7] - T[o + 1]);
        if (y <= below && y > best) best = y;
      }
      return best;
    },
  };
}
/** A plain box to climb, for a building whose model cannot be read: turned by (c, s) as Building.obb is. */
export function boxShape(b) {
  const { hw, hd, c, s } = b.obb || { hw: b.w / 2, hd: b.d / 2, c: 1, s: 0 }, V = [], ix = [];
  for (const y of [0, b.h]) for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) V.push(b.x + u * c + v * s, y, b.z - u * s + v * c);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ix.push(i, j, j + 4, i, j + 4, i + 4); }
  ix.push(4, 5, 6, 4, 6, 7);
  return shapeFrom([{ V: new Float32Array(V), ix, n: ix.length }]);
}

/** May it be climbed at all? */
export const climbable = (b) => !!b && !b.destroyed && b.h >= CLIMB.least && !b.isBridge && !b.isFence && !b.fest && !b.crushOnContact;

export function createClimb(d) {
  const S = { mode: '', b: null, shape: null, x: 0, y: 0, z: 0, nx: 0, nz: 1, vx: 0, vy: 0, vz: 0, phase: 0, press: 0, at: null, from: 0, wait: 0, since: 0, plant: 0, hand: 1, over: null, edge: 0, turn: 0, peak: 0 };
  const reach = () => d.reach(); // (from the middle of the body to the wall it holds)
  const off = () => { S.mode = ''; S.b = S.shape = S.over = null; S.press = 0; S.vy = 0; };
  /** The nearest wall ahead of (x, y, z) that way: { b, shape, t, nx, nz } or null. */
  function ahead(x, y, z, dx, dz, far) {
    let best = null;
    d.near(x, z, far + 2, (b) => {
      if (!climbable(b) || b.h < y) return;
      const s = d.shapeOf(b), w = s && s.wall(x, y, z, dx, dz, best ? best.t : far);
      if (w && !d.gone(b, x + dx * (w.t + 0.4), y, z + dz * (w.t + 0.4))) best = { b, shape: s, t: w.t, nx: w.nx, nz: w.nz };
    });
    return best;
  }
  /** What it would stand on at (x, z), coming from no higher than `below`: { y, b }; the street: 0. */
  function floorAt(x, z, below) {
    let y = 0, on = null;
    d.near(x, z, 1, (b) => {
      if (b.destroyed || b.isBridge || b.isFence || b.fest || b.h < CLIMB.least) return;
      const s = d.shapeOf(b), t = s ? s.top(x, z, below) : -1;
      if (t > y && !d.gone(b, x, t - 0.5, z)) { y = t; on = b; }
    });
    return { y, b: on };
  }
  function take(w, x, y, z) {
    const fresh = S.mode !== 'wall';
    S.mode = 'wall'; S.b = w.b; S.shape = w.shape; S.nx = w.nx; S.nz = w.nz; S.vx = S.vy = S.vz = 0; S.press = 0; S.since = 0; S.over = null;
    S.x = x; S.z = z; S.y = max(0, y); S.plant = CLIMB.plant * 0.6;
    if (fresh) d.grab?.(S);
  }
  function fall(vx, vy, vz) { S.mode = 'air'; S.b = S.shape = S.over = null; S.vx = vx; S.vy = vy; S.vz = vz; S.wait = 0.22; S.peak = S.y; S.since = 0; }

  return {
    S, off,
    get on() { return S.mode !== ''; },
    get wall() { return S.mode === 'wall'; },
    /** Walking on the ground (x, z), wanting to go along (mx, mz): does it take hold of a wall? */
    ground(dt, x, z, mx, mz, may = true) {
      const l = hypot(mx, mz);
      if (S.mode || !may || l < 0.3) { S.press = 0; return false; }
      const dx = mx / l, dz = mz / l, w = ahead(x, 1.3, z, dx, dz, reach() + 1.4);
      if (!w || w.nx * dx + w.nz * dz > -0.6 || w.shape.h < CLIMB.least) { S.press = 0; return false; }
      if ((S.press += dt) < CLIMB.press) return false;
      take(w, x, 0, z); return true;
    },
    /** Off the wall or the roof, along (mx, mz) (none: straight back off the wall). long: the charge's. */
    leap(mx, mz, long = false) {
      if (!S.mode || S.mode === 'air') return false;
      const l = hypot(mx, mz), wall = S.mode === 'wall'; let dx = l > 0.2 ? mx / l : wall ? S.nx : 0, dz = l > 0.2 ? mz / l : wall ? S.nz : 0;
      if (wall) { const into = dx * S.nx + dz * S.nz; if (into < 0.35) { dx += S.nx * (0.8 - into); dz += S.nz * (0.8 - into); const k = hypot(dx, dz) || 1; dx /= k; dz /= k; } }
      const v = long ? CLIMB.long : wall || l > 0.2 ? CLIMB.leapOut * 1.35 : 0;
      fall(dx * v, CLIMB.leapUp * (long ? 1.15 : 1), dz * v); return true;
    },
    /** One step. i: { up, side (-1..1, + = to its right, on the wall), mx, mz (the way it would walk, world), speed (its walk, u/s), fast }. */
    step(dt, i) {
      const R = reach(); S.since += dt; S.turn = 0;
      if (S.mode === 'wall') {
        if (S.over) { // (over the edge: up past it, then onto it)
          const o = S.over; o.t = min(1, o.t + dt / 0.42); const e = o.t * o.t * (3 - 2 * o.t), u = min(1, e * 1.7), v = max(0, (e - 0.35) / 0.65);
          S.y = o.y0 + (o.y1 - o.y0) * u; S.x = o.x0 + (o.x1 - o.x0) * v; S.z = o.z0 + (o.z1 - o.z0) * v; S.phase += dt * 1.6;
          if (o.t >= 1) { S.over = null; S.mode = 'roof'; S.shape = null; S.y = o.y1; }
          return S;
        }
        if (!climbable(S.b) || d.gone(S.b, S.x - S.nx * (R + 0.5), S.y + 1.2, S.z - S.nz * (R + 0.5))) { fall(S.nx * 3, 1, S.nz * 3); return S; }
        const v = CLIMB.up * i.pace * (i.fast ? CLIMB.fast : 1), up = i.up * v * dt, side = i.side * v * CLIMB.side * dt, tall = d.tall();
        // (to its right as it faces the wall)
        const rx = S.nz, rz = -S.nx, was = S.y;
        let x = S.x + rx * side, z = S.z + rz * side, y = S.y + up;
        if (y <= 0) { S.y = 0; S.x += S.nx * 0.05; S.z += S.nz * 0.05; if (i.up < 0) { d.down?.(S); off(); return S; } y = 0; }
        const probe = (px, pz, py) => S.shape.wall(px + S.nx * 2.2, py, pz + S.nz * 2.2, -S.nx, -S.nz, 2.2 + R + 1.6);
        const cy = min(y + tall * 0.42, S.shape.h - 0.02);
        let w = probe(x, z, cy); const wt = w ? w.t : 0, wnx = w ? w.nx : 0, wnz = w ? w.nz : 0;
        if (y + tall * 0.42 > S.shape.h - 0.02 || !w) {
          // No wall at the chest. Going up: a roof or a ledge behind the edge to climb onto; going along: a corner to go round
          if (i.up > 0.1 || y + tall * 0.42 > S.shape.h) {
            for (const deep of [R + 0.9, R + 1.8, R + 3, R + 4.6, R + 6.6]) {
              const tx = x - S.nx * deep, tz = z - S.nz * deep, t = S.shape.top(tx, tz, y + tall * 1.05);
              const back = t > 0 ? S.shape.wall(x + S.nx * 2.2, min(t + tall * 0.4, S.shape.h - 0.02), z + S.nz * 2.2, -S.nx, -S.nz, 2.2 + deep + 0.5) : null; // (a balcony, a cornice: no room to stand)
              if (t > y - 0.4 && t > 0.5 && !(back && t + tall * 0.4 < S.shape.h)) { if (i.up > 0.1) S.over = { t: 0, x0: S.x, y0: S.y, z0: S.z, x1: tx, y1: t, z1: tz }; else { S.x = x; S.z = z; S.y = min(y, S.y); } return S; }
            }
          }
          if (abs(side) > 1e-6) {
            const s = sign(side), ax = rx * s, az = rz * s; // (round the corner: the wall whose outside looks that way)
            const cx = x - S.nx * (R + 0.9) + ax * 2.6, cz = z - S.nz * (R + 0.9) + az * 2.6, c = S.shape.wall(cx, cy, cz, -ax, -az, 6);
            if (c && c.nx * ax + c.nz * az > 0.3) { S.turn = atan2(S.nx * c.nz - S.nz * c.nx, S.nx * c.nx + S.nz * c.nz); const px = cx - ax * c.t, pz = cz - az * c.t; S.nx = c.nx; S.nz = c.nz; S.x = px + c.nx * R; S.z = pz + c.nz * R; return S; }
            x = S.x; z = S.z; w = null;
          } else if (!w && i.up > 0.1 && cy + tall < S.shape.h && S.shape.wall(x + S.nx * 2.2, cy + tall, z + S.nz * 2.2, -S.nx, -S.nz, 9)) { /* (a gap in the wall, with more wall over it: on up) */ } else if (!w) y = S.y;
          S.x = x; S.z = z; S.y = y;
        } else {
          // Keep to the wall as it goes, and turn with it. (A cornice pushes the body out quickly, a recess lets it in slowly)
          const gap = wt - 2.2, k = 1 - exp(-dt * (gap < R ? 22 : 9));
          S.x = x + S.nx * (R - gap) * k; S.z = z + S.nz * (R - gap) * k; S.y = y;
          const l = probe(x - rx * 0.7, z - rz * 0.7, cy), lt = l ? l.t : -1, r = probe(x + rx * 0.7, z + rz * 0.7, cy), rt = r ? r.t : -1;
          let nx = wnx, nz = wnz;
          if (lt >= 0 && rt >= 0) { const s = clamp((rt - lt) / 1.4, -1.2, 1.2), q = hypot(1, s); nx = (S.nx + rx * s) / q; nz = (S.nz + rz * s) / q; if (abs(rt - lt) > 1.3) { nx = S.nx; nz = S.nz; } }
          if (nx * S.nx + nz * S.nz > 0.35) { const q = 1 - exp(-dt * 9); let ax = S.nx + (nx - S.nx) * q, az = S.nz + (nz - S.nz) * q; const L = hypot(ax, az) || 1; ax /= L; az /= L; S.turn = atan2(S.nx * az - S.nz * ax, S.nx * ax + S.nz * az); S.nx = ax; S.nz = az; }
        }
        const gone = abs(S.y - was) + abs(side); S.phase += (up < 0 ? -1 : 1) * gone / (2 * CLIMB.plant);
        if ((S.plant += gone) >= CLIMB.plant) { S.plant -= CLIMB.plant; S.hand = -S.hand; d.tear?.(S, S.x - S.nx * R + rx * 0.55 * S.hand, S.y + tall * 0.72, S.z - S.nz * R + rz * 0.55 * S.hand); }
        return S;
      }
      if (S.mode === 'roof') {
        const l = hypot(i.mx, i.mz), v = i.speed * dt, px = S.x, pz = S.z;
        if (l > 0.05) {
          const dx = i.mx / l, dz = i.mz / l, w = ahead(S.x, S.y + 1.1, S.z, dx, dz, R + v);
          if (w && w.t < R + v) {
            if (w.nx * dx + w.nz * dz < -0.6 && w.shape.top(S.x + dx * (w.t + 0.8), S.z + dz * (w.t + 0.8)) > S.y + CLIMB.least && (S.press += dt) > CLIMB.press) { take(w, S.x, S.y, S.z); return S; }
            const into = min(0, dx * w.nx + dz * w.nz); S.x += (dx - w.nx * into) * v * min(1, l); S.z += (dz - w.nz * into) * v * min(1, l);
          } else { S.press = 0; S.x += dx * v * min(1, l); S.z += dz * v * min(1, l); }
          S.vx = dx * i.speed; S.vz = dz * i.speed;
        } else { S.vx = S.vz = 0; S.press = 0; }
        const f = floorAt(S.x, S.z, S.y + CLIMB.step);
        // (at an edge it stops, and steps off only if it is still walked at: one that had just come over the top went straight off the far side)
        if (f.y < S.y - CLIMB.step) { if ((S.edge += dt) < CLIMB.edge) { S.x = px; S.z = pz; return S; } S.edge = 0; fall(S.vx * 0.7, 0, S.vz * 0.7); return S; }
        S.edge = max(0, S.edge - dt * 2); S.y += (f.y - S.y) * (1 - exp(-dt * 18)); S.b = f.b;
        if (S.y < 0.05) off();
        return S;
      }
      if (S.mode === 'air') {
        S.wait -= dt; S.vy = max(-CLIMB.most, S.vy - CLIMB.gravity * dt);
        const k = 1 - exp(-dt * 1.6); S.vx += (i.mx * i.speed * 0.9 - S.vx) * k * (hypot(i.mx, i.mz) > 0.1 ? 1 : 0); S.vz += (i.mz * i.speed * 0.9 - S.vz) * k * (hypot(i.mx, i.mz) > 0.1 ? 1 : 0);
        const sp = hypot(S.vx, S.vz), prev = S.y;
        S.y += S.vy * dt; S.peak = max(S.peak, S.y);
        if (sp > 0.5) {
          const dx = S.vx / sp, dz = S.vz / sp, w = ahead(S.x, max(0.8, S.y + 1.1), S.z, dx, dz, R + sp * dt);
          if (w) {
            if (S.wait <= 0 && w.nx * dx + w.nz * dz < -0.35 && w.shape.h > S.y + 1.4 && S.y > 0.4) { const g = w.t - R; take(w, S.x + dx * g, S.y, S.z + dz * g); d.catch?.(S); return S; }
            const into = min(0, S.vx * w.nx + S.vz * w.nz); S.vx -= w.nx * into; S.vz -= w.nz * into;
          }
          S.x += S.vx * dt; S.z += S.vz * dt;
        }
        const f = floorAt(S.x, S.z, max(prev, S.y) + 0.3);
        if (S.vy <= 0 && S.y <= f.y) { const drop = S.peak - f.y; S.y = f.y; S.vy = 0; if (f.y > 0.05) { S.mode = 'roof'; S.b = f.b; } else off(); d.land?.(drop, S); }
        return S;
      }
      return S;
    },
  };
}
