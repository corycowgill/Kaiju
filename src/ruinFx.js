// The small things that go on after a blow: a torn wall does not fall quiet when the punch is over. Crumbs and dust
// pour off the broken floors for a while and thin out, papers keep finding their way out, a cut cable spits now and
// then, a burst pipe runs down the front. And when a tower is down its papers go on coming down over the street
// long after it. All of it is thrown with the game's own cheap layers (grit.js, the shared particles, small dust
// puffs), so Kaiju Cam plays it again, and only for the few wounds nearest the kaiju.
import * as THREE from 'three';
import { emitGrit } from './grit.js';
import { emitParticles } from './vfx.js';
import { isMobile, QUALITY_PROFILE } from './quality.js';

const MUL = QUALITY_PROFILE.particleMul || 1;
const WOUNDS = isMobile ? 4 : 26, NEAR = isMobile ? 2 : 7, FAR2 = 190 * 190;
const _wounds = [];   // { x, y, z, ox, oz, w, t0, last, color, wire, pipe, next: { crumb, dust, paper, spark, water } }
const _falls = [];    // { x, z, r, h, t0, next, left }: papers still coming down where a tower stood
const rnd = (a, b) => a + Math.random() * (b - a);
let _lastNow = null;

/** A blow has torn b open at (x, y, z); (ox, oz): out of the wall. w: how wide the hole is. rooms: it has insides. */
export function woundAt(now, x, y, z, ox, oz, w, color, rooms) {
  // (hit again beside an old wound: that one opens up again)
  for (const q of _wounds) if (Math.abs(q.x - x) + Math.abs(q.y - y) + Math.abs(q.z - z) < w * 1.2) { q.t0 = now; q.y = (q.y + y) / 2; q.w = Math.max(q.w, w); return; }
  if (_wounds.length >= WOUNDS) _wounds.shift();
  _wounds.push({ x, y, z, ox, oz, w, t0: now, color, rooms, wire: rooms && Math.random() < 0.5, pipe: rooms && y > 3 && Math.random() < 0.3,
    crumb: now + 0.1, dust: now + 0.4, paper: now + 0.3, spark: now + rnd(0.3, 1.2), water: now + 0.5 });
}
/** The wounds of what stood at (x, z) within r are gone: it has come down. h: how high it stood. rooms: had insides. */
export function ruinDown(now, x, z, r, h, rooms) {
  for (let k = _wounds.length - 1; k >= 0; k--) if (Math.hypot(_wounds[k].x - x, _wounds[k].z - z) < r + 2) _wounds.splice(k, 1);
  if (!rooms || h < 6) return;
  if (_falls.length >= 5) _falls.shift();
  _falls.push({ x, z, r, h, t0: now, next: now + 0.2, left: Math.min(170, 26 + h * 2.2 + r * 3) * MUL });
}
const _p = { x: 0, y: 0, z: 0 };
/** Once a frame, on game time. */
export function tickRuinFx(world, now) {
  if (_lastNow !== null && now < _lastNow) resetRuinFx();
  if (now === _lastNow) return;
  _lastNow = now;
  if (!world.scene) return;
  const kp = world.kaijuPos;
  for (let k = _wounds.length - 1; k >= 0; k--) {
    const q = _wounds[k];
    if (now - q.t0 > 16) { _wounds.splice(k, 1); continue; }
    q.d2 = kp ? (q.x - kp.x) ** 2 + (q.z - kp.z) ** 2 : 0;
  }
  // (the nearest few: a dozen torn fronts all smoking away at once is noise)
  if (_wounds.length > NEAR) _wounds.sort((a, b) => a.d2 - b.d2);
  for (let k = 0; k < Math.min(NEAR, _wounds.length); k++) {
    const q = _wounds[k], age = now - q.t0, fresh = Math.max(0, 1 - age / 12);
    if (q.d2 > FAR2) break;
    // (a point along the broken edge, on the face of the wall)
    const spot = (up) => { const a = rnd(-0.6, 0.6) * q.w; _p.x = q.x - q.oz * a + q.ox * 0.5; _p.z = q.z + q.ox * a + q.oz * 0.5; _p.y = Math.max(0.4, q.y + up * q.w); return _p; };
    if (now >= q.crumb) {
      q.crumb = now + rnd(0.05, 0.12) + age * 0.05;
      emitGrit(world.scene, spot(rnd(-0.5, 0.6)), 1 + Math.round(3 * fresh), { speed: [0.1, 0.9], up: [-2, 0.3], size: [0.04, 0.05 + 0.12 * fresh], spread: 0.35, color: q.color, dir: { x: q.ox * 0.4, z: q.oz * 0.4 }, life: 2.6 });
    }
    if (now >= q.dust && age < 11) {
      q.dust = now + rnd(0.45, 0.8) + age * 0.12;
      const at = spot(rnd(-0.5, 0.3));
      world.spawnDustBurst?.(new THREE.Vector3(at.x, at.y, at.z), 0.8 + 1.1 * fresh, 2);
    }
    if (q.rooms && now >= q.paper && age < 12) {
      q.paper = now + rnd(0.25, 0.6) + age * 0.08;
      emitGrit(world.scene, spot(rnd(-0.6, 0.6)), 1.6, { bits: true, spread: 0.6, speed: [0.5, 3], dir: { x: q.ox, z: q.oz } });
    }
    if (q.wire && now >= q.spark && age < 14) {
      // (a cable: two or three spits close together, then nothing for a while)
      q.spits = (q.spits || 0) + 1;
      q.spark = now + (q.spits % 3 ? rnd(0.06, 0.2) : rnd(0.8, 2.6));
      if (q.spits % 3 === 1) { const at = spot(rnd(-0.4, 0.4)); q.sx = at.x; q.sy = at.y; q.sz = at.z; }
      emitParticles(world, { x: q.sx, y: q.sy, z: q.sz }, Math.max(2, Math.round(7 * MUL)), { speed: [1.5, 8], up: [-1, 7], gravity: 24, life: [0.25, 0.8], size: 0.13, color: 0xd8ecff, hdr: 4 });
      // (with a wink of light where it shorts: a handful of grains was all there was to see across a street)
      if (q.spits % 3 === 1) world.spawnHitPulse?.(new THREE.Vector3(q.sx, q.sy, q.sz), 0x8fd8ff);
    }
    if (q.pipe && now >= q.water && age < 13) {
      q.water = now + 0.07;
      if (q.wx === undefined) { const at = spot(rnd(-0.2, 0.4)); q.wx = at.x; q.wy = at.y; q.wz = at.z; }
      emitParticles(world, { x: q.wx + rnd(-0.12, 0.12), y: q.wy, z: q.wz + rnd(-0.12, 0.12) }, Math.max(1, Math.round(7 * MUL * (0.3 + fresh))), { speed: [0.2, 1.4], up: [-1.5, 1.6], gravity: 20, life: [0.8, 1.5], size: 0.085, color: 0xb4cfe0, hdr: 0.5 });
    }
  }
  for (let k = _falls.length - 1; k >= 0; k--) {
    const f = _falls[k], age = now - f.t0;
    if (f.left <= 0 || age > 9) { _falls.splice(k, 1); continue; }
    if (now < f.next) continue;
    f.next = now + 0.16;
    const n = Math.min(f.left, (4 + f.h * 0.09) * MUL);
    f.left -= n;
    const a = rnd(0, 6.283), r = f.r * rnd(0.2, 1.5);
    // (out of the cloud where the floors were, lower as it settles)
    _p.x = f.x + Math.cos(a) * r; _p.z = f.z + Math.sin(a) * r; _p.y = 2 + Math.max(4, f.h * (0.7 - age * 0.07)) * rnd(0.3, 1);
    emitGrit(world.scene, _p, n / MUL, { bits: true, paper: true, spread: f.r * 0.7, speed: [0.5, 5], dir: null });
  }
}
export function resetRuinFx() { _wounds.length = 0; _falls.length = 0; _lastNow = null; }
/** For tests: { wounds, falls } */
export function ruinFxStats() { return { wounds: _wounds.length, falls: _falls.length }; }
