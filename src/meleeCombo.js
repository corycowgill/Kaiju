// SMASH feel, the parts with no DOM and no three.js in them (tools/melee_feel_test.mjs):
//  - the three-hit combo (two quick blows and a heavy finisher),
//  - which way a swing goes (up at aircraft, down at what is underfoot, straight otherwise),
//  - the hit-stop budget (freezes cannot pile up into a stall),
//  - the kaiju's own reaction to being shot (a flinch, or a stagger on a heavy hit),
//  - what a blow sounds like by what it landed on.
// game.js owns the damage, effects and input; meleeAnims.js the clips; hitFeedback.js the "+250".

/**
 * The chain. Times are game seconds (they stand still in a hit-stop).
 *  windup: press -> the blow lands;  total: press -> the next blow may start
 *  dmg: x the kaiju's melee stat;  radius / reach: the blow's circle and how far ahead it sits (u)
 *  rage: gained per swing;  stop: hit-stop on contact (s);  shake: [magnitude, seconds]
 * Held, the three take 2.01 s for 3.8x melee: 1.89x a second against the old single swing's
 * 1.67x (1.0x every 0.6 s), and about 1.72x once the hit-stops of a chain that connects are
 * counted. The first two blows are the old blow, so what one punch used to kill it still kills.
 */
export const COMBO = Object.freeze([
  Object.freeze({ id: 'light1', windup: 0.14, total: 0.46, dmg: 1.0, radius: 17, reach: 14, rage: 4, stop: 0.05, shake: [0.14, 0.12], heavy: false }),
  Object.freeze({ id: 'light2', windup: 0.16, total: 0.50, dmg: 1.0, radius: 17, reach: 14, rage: 4, stop: 0.06, shake: [0.18, 0.14], heavy: false }),
  Object.freeze({ id: 'finisher', windup: 0.30, total: 1.05, dmg: 1.8, radius: 23, reach: 17, rage: 6, stop: 0.09, shake: [0.5, 0.3], heavy: true }),
]);
/** After a blow's `total`, this long to throw the next one before the chain starts over. */
export const CHAIN_WINDOW = 0.45;

/**
 * The combo state machine. update(dt, held) once a frame returns the events of that frame:
 * { type: 'start' | 'contact' | 'reset', index, step }. Holding the button chains without a
 * gap; a tap during a swing is kept and thrown as the next blow the moment the swing is over.
 */
export function createCombo(steps = COMBO, chainWindow = CHAIN_WINDOW) {
  const s = { index: 0, swinging: false, t: 0, landed: false, chain: 0, queued: false, prevHeld: false, cur: null };
  const events = [];
  const emit = (type, index) => events.push({ type, index, step: steps[index] });
  return {
    state: s,
    /** A press from outside the held button (a script, a one-off call). */
    queue() { s.queued = true; },
    reset() { s.index = 0; s.swinging = false; s.t = 0; s.landed = false; s.chain = 0; s.queued = false; s.prevHeld = false; s.cur = null; },
    /** Which blow comes next (0, 1, 2). */
    get next() { return s.index; },
    get swinging() { return s.swinging; },
    /** Seconds until another blow can start (0 = now). */
    get cooldown() { return s.swinging ? Math.max(0, s.cur.total - s.t) : 0; },
    update(dt, held, canStart = true) {
      events.length = 0;
      if (held && !s.prevHeld) s.queued = true;
      s.prevHeld = !!held;
      if (s.swinging) {
        s.t += dt;
        if (!s.landed && s.t >= s.cur.windup) { s.landed = true; emit('contact', s.index); }
        if (s.t >= s.cur.total) {
          s.swinging = false;
          const last = s.index === steps.length - 1;
          s.index = last ? 0 : s.index + 1;
          s.chain = last ? 0 : chainWindow;
        }
      } else if (s.chain > 0) {
        s.chain -= dt;
        if (s.chain <= 0 && s.index !== 0) { s.index = 0; emit('reset', 0); }
      }
      if (!s.swinging && (held || s.queued)) {
        s.queued = false;
        if (canStart) {
          s.cur = steps[s.index]; s.swinging = true; s.t = 0; s.landed = false; s.chain = 0;
          emit('start', s.index);
        }
      }
      return events;
    },
  };
}

/**
 * Which way the swing goes. air: an aircraft is in swatting reach. target: the ground unit the
 * blow is aimed at, 'low' (a tank, infantry, a gun: at the kaiju's feet) | 'tall' (a mech, the
 * boss, a rival kaiju) | null. small: cars or people in the blow's circle. buildingH: height of
 * the nearest building in it (0 = none); headH: the kaiju's head height.
 * -> 'air' (upward swipe) | 'low' (downward slam) | 'mid' (the punches).
 */
export function attackKind({ air = false, target = null, small = false, buildingH = 0, headH = 22 } = {}) {
  if (air) return 'air';
  if (target === 'low') return 'low';
  if (target === 'tall') return 'mid';
  if (buildingH > headH * 0.45) return 'mid';
  if (small || buildingH > 0) return 'low';
  return 'mid';
}
const TALL_TYPES = new Set(['mech', 'boss', 'rival']);
const AIR_TYPES = new Set(['heli', 'jet']);
/** 'air' | 'tall' | 'low' for an enemy's type string (an unknown ground type counts as low). */
export function targetClass(type) { return AIR_TYPES.has(type) ? 'air' : TALL_TYPES.has(type) ? 'tall' : 'low'; }

const ARMOR_TYPES = new Set(['tank', 'mech', 'boss', 'artillery']);
/**
 * What a blow sounds like, from what it landed on: 'armor' (tanks, mechs, the boss: a clang) wins
 * over 'air' (an aircraft's thin metal), then 'structure' (masonry), then 'soft' (infantry, cars,
 * anything light); null when it hit nothing.
 */
export function impactMaterial({ armored = 0, air = 0, structure = 0, soft = 0 } = {}) {
  return armored ? 'armor' : air ? 'air' : structure ? 'structure' : soft ? 'soft' : null;
}
export function isArmored(enemy) { return !!enemy && (!!enemy.armored || ARMOR_TYPES.has(enemy.type)); }

/**
 * Hit-stop budget. request(ms, now, activeUntil) answers how long the simulation may freeze
 * from `now` (0 = not at all), so that:
 *  - blows landing together share one freeze: the longest wins, they do not add up,
 *  - a freeze, however often extended, ends maxMs after it began,
 *  - a new freeze cannot start until gapMs after the last one ended,
 *  - no more than capMs of any windowMs is spent frozen.
 * activeUntil: when the freeze now in force ends (ms, same clock as now), 0 if none.
 */
export function createHitStopBudget({ windowMs = 1000, capMs = 200, gapMs = 70, minMs = 20, maxMs = 140 } = {}) {
  let grants = [], begun = -Infinity, ends = -Infinity;
  return {
    request(ms, now, activeUntil = 0) {
      if (!(ms > 0)) return 0;
      grants = grants.filter((g) => now - g.at < windowMs);
      const used = grants.reduce((n, g) => n + g.ms, 0);
      const active = activeUntil > now && ends > now;
      let from = now;
      if (active) from = Math.min(activeUntil, ends);
      else if (now - ends < gapMs) return 0;
      else begun = now;
      const end = Math.min(now + Math.min(ms, maxMs), begun + maxMs);
      const extra = Math.min(end - from, capMs - used);
      if (extra < (active ? 1 : minMs)) return 0;
      grants.push({ at: now, ms: extra });
      ends = from + extra;
      return ends - now;
    },
    reset() { grants = []; begun = ends = -Infinity; },
  };
}

/**
 * The kaiju's reaction to being hit: a damped spring that rocks the body away from where the
 * shot came from, as a tilt vector (x, z) in the kaiju's own frame (radians: the way its head
 * moves; x = its left, z = forward).
 *  hit(frac, dx, dz): frac = damage as a share of max HP; (dx, dz) = unit vector from the kaiju
 *    TOWARD the source in the same frame. Returns 'stagger' | 'flinch' | null.
 *  - an ordinary hit is a flinch; flinches under sustained fire tire (each is weaker than the
 *    last until the fire lets up), so a stream of shells cannot rock the kaiju without end;
 *  - a heavy hit (frac >= heavy, or `burst` of max HP inside burstWindow s) is a stagger: a
 *    bigger rock and moveScale < 1 for staggerTime s, at most once every staggerCooldown s.
 *  update(dt) advances it; tiltX / tiltZ / moveScale / active are read by the game.
 */
export function createHitReact(o = {}) {
  const C = { freq: 14, damp: 0.42, min: 0.006, heavy: 0.045, burst: 0.09, burstWindow: 0.6,
    flinchKick: 1.5, staggerKick: 4.2, maxTilt: 0.26, flinchGap: 0.16, staggerCooldown: 2.5, staggerTime: 0.4, staggerMove: 0.3,
    tire: 0.3, rest: 1.4, ...o };
  const r = { tiltX: 0, tiltZ: 0, vx: 0, vz: 0, moveScale: 1, active: false, staggerT: 0, staggerCd: 0, flinchCd: 0, fatigue: 0, recent: 0, last: null };
  const kick = (k, dx, dz) => { r.vx -= dx * k; r.vz -= dz * k; r.active = true; };
  r.hit = (frac, dx = 0, dz = 1) => {
    if (!(frac > 0)) return null;
    r.recent += frac;
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if ((frac >= C.heavy || r.recent >= C.burst) && r.staggerCd <= 0) {
      r.staggerCd = C.staggerCooldown; r.staggerT = C.staggerTime; r.recent = 0; r.flinchCd = C.flinchGap * 2;
      kick(C.staggerKick, dx, dz);
      return (r.last = 'stagger');
    }
    if (frac < C.min || r.flinchCd > 0) return null;
    r.flinchCd = C.flinchGap;
    kick(C.flinchKick * Math.min(1.6, 0.6 + Math.sqrt(frac / 0.02) * 0.5) * (1 - r.fatigue), dx, dz);
    r.fatigue = Math.min(0.85, r.fatigue + C.tire);
    return (r.last = 'flinch');
  };
  r.update = (dt) => {
    if (!(dt > 0)) return;
    r.flinchCd = Math.max(0, r.flinchCd - dt); r.staggerCd = Math.max(0, r.staggerCd - dt);
    r.fatigue = Math.max(0, r.fatigue - dt / C.rest);
    r.recent *= Math.exp(-dt / C.burstWindow);
    r.staggerT = Math.max(0, r.staggerT - dt);
    // (eased back to full speed over the last third of the stagger)
    r.moveScale = r.staggerT > 0 ? C.staggerMove + (1 - C.staggerMove) * Math.max(0, 1 - r.staggerT / (C.staggerTime * 0.33)) : 1;
    if (!r.active) return;
    // semi-implicit spring, in steps short enough to stay stable at a 50 ms frame
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, k = C.freq * C.freq, c = 2 * C.damp * C.freq;
    for (let i = 0; i < n; i++) {
      r.vx += (-k * r.tiltX - c * r.vx) * h; r.vz += (-k * r.tiltZ - c * r.vz) * h;
      r.tiltX += r.vx * h; r.tiltZ += r.vz * h;
    }
    const m = Math.hypot(r.tiltX, r.tiltZ);
    if (m > C.maxTilt) { const f = C.maxTilt / m; r.tiltX *= f; r.tiltZ *= f; r.vx *= 0.5; r.vz *= 0.5; }
    if (m < 0.0015 && Math.hypot(r.vx, r.vz) < 0.02) { r.tiltX = r.tiltZ = r.vx = r.vz = 0; r.active = false; }
  };
  r.reset = () => { r.tiltX = r.tiltZ = r.vx = r.vz = 0; r.moveScale = 1; r.active = false; r.staggerT = r.staggerCd = r.flinchCd = r.fatigue = r.recent = 0; r.last = null; };
  return r;
}

/**
 * Score popups, the bookkeeping: at most `cap` live, and a new one that lands close (on screen)
 * to one still young is added to it instead. add(value, x, y, now) -> { slot, value, merged }
 * (slot: which pooled element shows it), or null when the value is too small to show.
 */
export function createPopSlots({ cap = 4, life = 900, mergeMs = 450, mergeDist = 90, min = 50 } = {}) {
  const slots = Array.from({ length: cap }, () => ({ value: 0, x: 0, y: 0, born: -Infinity }));
  return {
    slots,
    add(value, x, y, now) {
      value = Math.round(value);
      if (!(value >= min)) return null;
      let best = -1;
      for (let i = 0; i < cap; i++) {
        const s = slots[i];
        if (now - s.born < mergeMs && Math.hypot(s.x - x, s.y - y) < mergeDist) { best = i; break; }
      }
      if (best >= 0) {
        const s = slots[best];
        s.value += value; s.born = now;
        return { slot: best, value: s.value, merged: true, x: s.x, y: s.y };
      }
      // a free slot, else the oldest
      let pick = 0;
      for (let i = 0; i < cap; i++) {
        if (now - slots[i].born >= life) { pick = i; break; }
        if (slots[i].born < slots[pick].born) pick = i;
      }
      const s = slots[pick];
      s.value = value; s.x = x; s.y = y; s.born = now;
      return { slot: pick, value, merged: false, x, y };
    },
    reset() { for (const s of slots) { s.value = 0; s.born = -Infinity; } },
  };
}
