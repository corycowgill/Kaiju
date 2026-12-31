// A kaiju's beam or breath while it burns: it follows the aim, and burns what it is drawn across (it used to stay on the
// line it was let go along, however far the kaiju turned: a second of fire that stood still in the air).
// Pure logic: which way it points, and what each thing under it takes. game.js (_burn) owns the rays, the blows and the looks.

const PI2 = Math.PI * 2;
/** a, turned the short way round, in -PI .. PI */
export const wrapAngle = (a) => a - PI2 * Math.round(a / PI2);

export const BURN = Object.freeze({
  sec: 0.65,      // s a beam burns on after it is let go: as long as it is there to see (a rail is gone sooner; Gorrak's breath: hold, after it has landed)
  short: Object.freeze({ ferrumaw: 0.42 }),
  hold: 0.9,
  turn: 3.2,      // rad/s it is swung round at: it has weight...
  slack: 0.5,     // rad ...but once it trails the aim by more than this
  whip: 9,        // 1/s it is drawn after it all the faster (a kaiju turned right round had it coming out of its neck)
  gap: 0.09,      // s between one building it bites into and the next: some seven to a beam and ten to a breath, at any frame rate
  tick: 0.15,     // s between the blows of what it stays on
  arc: 0.05,      // rad between the rays that feel for what it passes over
  longer: 2.5,    // it is made for the way to where it first lands, and is drawn out to this much of it at most
  least: 70,      // u it may always reach
});
/** What a thing takes, as a share of the power's full damage. open: where the shot lands. touch: at once, when the beam comes
 *  onto it. burn: per second it stays there. core, outer, burst: the atomic breath's blast, its ring, and the lesser blasts along
 *  the way its end is drawn. run: in a Havoc run, where a city has to last; else: held on one thing it does what it always did.
 *  (A plain beam hits one building where the breath levels a block, so it takes more of each thing: a house goes at its touch.) */
export const BURN_SHARE = Object.freeze({
  beam: Object.freeze({ run: Object.freeze({ open: 0.65, touch: 0.45, burn: 0.4 }), else: Object.freeze({ open: 0.8, touch: 0.45, burn: 0.35 }) }),
  breath: Object.freeze({ run: Object.freeze({ open: 0.5, touch: 0.25, burn: 0.3, core: 1.5, outer: 0.35, burst: 0.35 }), else: Object.freeze({ open: 0.7, touch: 0.35, burn: 0.4, core: 1.9, outer: 0.4, burst: 0.4 }) }),
});

/** Turn way { yaw, pitch } towards want for dt seconds. Returns how far it went (rad). */
export function turnBeam(way, want, dt, turn = BURN.turn) {
  const y = wrapAngle(want.yaw - way.yaw), p = want.pitch - way.pitch, off = Math.hypot(y, p);
  if (off < 1e-5 || !(dt > 0)) return 0;
  // (the part over the slack closes by itself, exponentially; so the same at 30 frames as at 144)
  const over = Math.max(0, off - BURN.slack), go = Math.min(off, turn * dt + over * (1 - Math.exp(-BURN.whip * dt))), k = go / off;
  way.yaw = wrapAngle(way.yaw + y * k); way.pitch += p * k;
  return go;
}

/** What one burn has come across. */
export function createContacts(share, { gap = BURN.gap, tick = BURN.tick } = {}) {
  const on = new Map(); // target -> s it has been burnt since its last blow
  let t = 0, next = 0;
  return {
    get size() { return on.size; },
    /** It was hit as the beam was let go: it only burns from now on. */
    opened(target) { if (target) { on.set(target, 0); next = t + gap; } },
    pass(dt) { t += dt; },
    /** The share of the damage target takes for dt more seconds under the beam: 0 most of the time. free: does not wait its turn (units). */
    under(target, dt, free = false) {
      let s = on.get(target);
      if (s === undefined) {
        if (!free) { if (t < next) return 0; next = t + gap; }
        on.set(target, 0);
        return share.touch;
      }
      s += dt;
      if (s < tick - 1e-9) { on.set(target, s); return 0; }
      on.set(target, 0);
      return s * share.burn;
    },
    first(target) { return !on.has(target); },
  };
}
