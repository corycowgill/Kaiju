// Kaiju Cam's director: where the camera stands for a highlight, shot by shot. A clip
// gets two or three shots: a wide one that shows the kaiju and what it is about to wreck,
// then a closer one on the moment itself (low and looking up at a falling tower, or round
// the kaiju), and the peak plays in slow motion. Positions are worked out against the
// replay as it plays: the kaiju's root and the clip's centre (where its moments were).
//
// No three.js: plain {x, y, z} in and out, so tools/kaiju_cam_test.mjs runs it in Node.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

/** A small seeded random, so the same clip always gets the same shots */
function rng(seed) {
  let s = (Math.floor(seed * 9973) ^ 0x5bd1e995) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Slow motion round a clip's peak: the replay rate at run time t */
export function clipRate(clip, t) {
  const d = t - clip.peak;
  if (d < -0.9 || d > 1.8) return 1;
  // (eases into 0.35x over 0.3 s and back out)
  const inn = smooth((d + 0.9) / 0.3), out = 1 - smooth((d - 1.5) / 0.3);
  return 1 - 0.65 * Math.min(inn, out);
}

/** Real seconds a clip takes to play with its slow motion */
export function clipDuration(clip) {
  let real = 0;
  for (let t = clip.t0; t < clip.t1; t += 0.02) real += 0.02 / clipRate(clip, t);
  return real;
}

/**
 * The shots of one clip: [{ t0, t1, kind, ...params }] covering clip.t0..t1 (run time).
 * kaijuAt(t): the kaiju's root {x, y, z} at run time t (from the tape).
 * clear(from, to): true when nothing stands between the two points (may be omitted).
 * tall: the kaiju's height.
 */
export function planShots(clip, kaijuAt, clear = null, tall = 32) {
  const r = rng(clip.peak + clip.x * 0.01);
  const shots = [];
  const k0 = kaijuAt(clip.t0) || { x: clip.x, y: 0, z: clip.z };
  const kp = kaijuAt(clip.peak) || k0;
  const fx = clip.x, fz = clip.z, fy = Math.max(6, clip.y || 0);
  // the line from the kaiju to the action, and its side
  let dx = fx - kp.x, dz = fz - kp.z; const dl = Math.hypot(dx, dz);
  if (dl < 1) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
  const sx = -dz, sz = dx;
  const span = Math.max(dl, 20);
  const mid = { x: (kp.x + fx) / 2, z: (kp.z + fz) / 2 };
  const ok = (p, at) => !clear || clear(p, at);
  // A camera spot round `c` at radius R and height h: the first of 10 angles from a0 with a clear line to `at`
  const spot = (c, R, h, a0, at) => {
    for (let i = 0; i < 10; i++) {
      const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
      const p = { x: c.x + Math.cos(a) * R, y: h, z: c.z + Math.sin(a) * R };
      if (ok(p, at)) return { p, a };
    }
    return { p: { x: c.x + Math.cos(a0) * R, y: h + 30, z: c.z + Math.sin(a0) * R }, a: a0 }; // (over the roofs)
  };
  const sideA = Math.atan2(sz, sx) + (r() < 0.5 ? 0 : Math.PI);
  const pre = Math.max(clip.t0, clip.peak - 1.2);
  // 1. wide: a slow orbit round the middle of kaiju and target, high enough to see both
  if (pre - clip.t0 > 0.8) {
    const R = clamp(span * 1.1 + 45, 60, 150), h = clamp(fy * 0.8 + 28, 30, 110);
    const at = { x: mid.x, y: Math.max(fy * 0.5, tall * 0.6), z: mid.z };
    const s = spot(mid, R, h, sideA, at);
    shots.push({ t0: clip.t0, t1: pre, kind: 'orbit', cx: mid.x, cz: mid.z, R, h, a0: s.a, w: (r() < 0.5 ? -1 : 1) * 0.12, ly: at.y });
  }
  // 2. the moment: the right shot for what happens
  const peakEnd = Math.min(clip.t1, clip.peak + 2.4);
  const kind = clip.kind;
  if (kind === 'death') {
    shots.push({ t0: pre, t1: clip.t1, kind: 'kaijuOrbit', R: tall * 1.9, h: tall * 0.55, a0: sideA, w: 0.22, ly: tall * 0.45 });
    return _cover(shots, clip);
  }
  const falling = /tower|timber|domino|pancake|undermined|landmark|demolished|rampage|building|setpiece/.test(kind);
  if (falling) {
    // low on the street off to the side of the building, looking up at it as it goes
    const R = clamp(fy * 1.3 + 30, 45, 120), at = { x: fx, y: fy * 0.55, z: fz };
    const s = spot({ x: fx, z: fz }, R, clamp(fy * 0.12 + 4, 4, 14), sideA + 0.6, at);
    shots.push({ t0: pre, t1: peakEnd, kind: 'hero', px: s.p.x, py: s.p.y, pz: s.p.z, lx: at.x, ly: at.y, lz: at.z, push: 0.12 });
  } else {
    // round the kaiju, the action over its shoulder
    shots.push({ t0: pre, t1: peakEnd, kind: 'kaijuOrbit', R: tall * 2.2, h: tall * 0.7, a0: Math.atan2(-dz, -dx) + 0.5, w: 0.18, ly: tall * 0.6 });
  }
  // 3. the aftermath: behind the kaiju, looking over the wreck
  if (clip.t1 - peakEnd > 0.6) shots.push({ t0: peakEnd, t1: clip.t1, kind: 'chase', back: tall * 1.6, up: tall * 0.9, ly: tall * 0.4 });
  return _cover(shots, clip);
}

function _cover(shots, clip) {
  if (!shots.length) shots.push({ t0: clip.t0, t1: clip.t1, kind: 'chase', back: 50, up: 30, ly: 12 });
  shots[0].t0 = clip.t0; shots[shots.length - 1].t1 = clip.t1;
  for (let i = 1; i < shots.length; i++) shots[i].t0 = shots[i - 1].t1;
  return shots;
}

/**
 * The camera of a shot at run time t: writes out.pos {x,y,z} and out.look {x,y,z}.
 * k: the kaiju's root now ({x, y, z, yaw}).
 */
export function shotPose(shot, t, k, out) {
  const u = shot.t1 > shot.t0 ? clamp((t - shot.t0) / (shot.t1 - shot.t0), 0, 1) : 0;
  const el = t - shot.t0;
  switch (shot.kind) {
    case 'orbit': {
      const a = shot.a0 + shot.w * el;
      out.pos.x = shot.cx + Math.cos(a) * shot.R; out.pos.y = shot.h; out.pos.z = shot.cz + Math.sin(a) * shot.R;
      out.look.x = shot.cx; out.look.y = shot.ly; out.look.z = shot.cz;
      break;
    }
    case 'hero': {
      const p = smooth(u) * shot.push;
      out.pos.x = shot.px + (shot.lx - shot.px) * p; out.pos.y = shot.py; out.pos.z = shot.pz + (shot.lz - shot.pz) * p;
      out.look.x = shot.lx; out.look.y = shot.ly; out.look.z = shot.lz;
      break;
    }
    case 'kaijuOrbit': {
      const a = shot.a0 + shot.w * el;
      out.pos.x = k.x + Math.cos(a) * shot.R; out.pos.y = (k.y || 0) + shot.h; out.pos.z = k.z + Math.sin(a) * shot.R;
      out.look.x = k.x; out.look.y = (k.y || 0) + shot.ly; out.look.z = k.z;
      break;
    }
    default: { // chase
      const s = Math.sin(k.yaw || 0), c = Math.cos(k.yaw || 0);
      out.pos.x = k.x - s * shot.back; out.pos.y = (k.y || 0) + shot.up; out.pos.z = k.z - c * shot.back;
      out.look.x = k.x + s * 40; out.look.y = (k.y || 0) + shot.ly; out.look.z = k.z + c * 40;
    }
  }
  return out;
}

export { TAU };
