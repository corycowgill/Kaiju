// The army on broken ground: tanks nose down into a crater and climb out of it, men walk down its side, and what is shot up
// in one lies there as the ground lies. (How they go through it: militaryMotion.js, slower where it is deep.)
import { broken, groundY, wholeAt, stance, newStance, settleTo } from './groundStand.js';

// half as long and half as wide as it stands on the ground (u, as drawn); no width: on its feet, upright
const FEET = { tank: [1.9, 0.85], juggernaut: [3.5, 1.7], artillery: [2.4, 0.9], shock: [1.8, 0.8], dreadnought: [14, 7.5], mech: [0.8, 0], boss: [1.8, 0], soldier: [0.2, 0] };
const _feet = (e) => e._feet || (e._feet = FEET[e.kind] || FEET[e.variant] || FEET[e.type] || FEET.tank);
const _air = (e) => e.type === 'heli' || e.type === 'jet';
let _any = false;

/** One of them (or its wreck) at its place: true where the ground is broken, and e._gs says how it lies. */
function _stand(e, p, yaw, dt) {
  let o = e._gs; const f = _feet(e);
  if (!o) { if (wholeAt(p.x, p.z, f[0])) return false; o = e._gs = newStance(); }
  if (f[1]) return stance(o, p.x, p.z, yaw, f[0], f[1], dt);
  // (on legs: as high as the ground its feet reach, and it never leans)
  const whole = wholeAt(p.x, p.z, f[0]);
  if (whole && !o.on) return false;
  const s = Math.sin(yaw) * f[0], c = Math.cos(yaw) * f[0], h = whole ? 0 : f[0] > 0.5 ? Math.max(groundY(p.x, p.z), (groundY(p.x + c, p.z - s) + groundY(p.x - c, p.z + s)) / 2) : groundY(p.x, p.z);
  const was = o.g, moves = settleTo(o, h, dt);
  if (h > was && !moves && h - was > dt * 9) o.g = was + dt * 9; // (up a step: a leg at a time)
  o.on = !whole || Math.abs(o.g) > 0.005; if (!o.on) o.g = 0;
  return true;
}
/** Once a frame, before they move (game.js). */
export function unitsOnGround(enemies, dt) {
  if (!broken() && !_any) return;
  _any = false;
  for (const e of enemies) {
    if (_air(e) || e.type === 'rival' || e.dead || e._held || !e.root) continue; // (a kaiju stands by its feet: groundPrints.js)
    if (!_stand(e, e.root.position, e.root.rotation.y, dt)) continue;
    e.root.position.y = e._gs.g; _any = true;
  }
}
/** A wreck's turn (enemies.js Wreck): it goes down with the ground it lies on, and leans with it. v: what of it is turned. */
export function wreckOnGround(e, p, yaw, v, dt) {
  const o = e._gs;
  if (!o && !broken()) return;
  const g = o ? o.g : 0, a = o ? o.pitch : 0, b = o ? o.roll : 0;
  if (!_stand(e, p, yaw, dt)) return;
  p.y += e._gs.g - g;
  if (v) { v.rotation.x += e._gs.pitch - a; v.rotation.z += e._gs.roll - b; }
}
