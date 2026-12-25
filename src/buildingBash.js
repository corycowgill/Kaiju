// Bringing a building down blow by blow: how many it stands, and what each one is worth. How far there is
// to go is for the building to show (no meter: the bites, the lean, the noise it makes).
//
// Health is set in plain blows (a SMASH from a middling kaiju, 60): a house goes in one or two, a
// six-storey block in three, an office block in five, the tallest towers in ten. Powers land for
// three or four blows at once. (Building.damage divides what it is dealt by toughnessOf.)
export const PLAIN_BLOW = 60;
const BLOWS = [[2.5, 1.5], [6, 3], [10, 3.9], [20, 5], [45, 6.8], [66, 8.6], [90, 10]]; // [height u, blows]
/** Plain blows a building of height h (as it was built) and footprint area stands. */
export function blowsFor(h, area = 0) {
  let n = BLOWS[0][1];
  for (let i = 1; i < BLOWS.length && h > BLOWS[i - 1][0]; i++) {
    const [h0, n0] = BLOWS[i - 1], [h1, n1] = BLOWS[i];
    n = n0 + (n1 - n0) * Math.min(1, (h - h0) / (h1 - h0));
  }
  return n * (1 + Math.min(0.25, Math.max(0, (area - 200) / 2400))); // (a broad one takes a little more)
}

const FORGET = 14;   // s without a blow before a building's count starts again
const PAID = 9;      // blows after which each is worth no more than the last
/** The player's blows on the buildings that still stand. */
export function createBashes() {
  let of = new WeakMap();
  return {
    /** A blow landed on b, which had `before` health. -> { n, share, stage, crossed, pts, fell }
     *  stage 0 whole .. 1 cracked .. 2 breaking up .. 3 about to go; pts: what this blow is worth. */
    land(b, before, now) {
      // (down: or this blow has felled it, and it stands a frame or two longer, until its pieces are worked out: city.js _stDefer)
      const down = b.destroyed || (!!b._felled && b.hp < before);
      const max = b.maxHp || 1, left = down ? 0 : Math.max(0, b.hp), dealt = Math.max(0, Math.min(before, max) - left);
      if (!(dealt > 0)) return null;
      let r = of.get(b);
      if (!r || now - r.t > FORGET || now < r.t) of.set(b, r = { n: 0, t: 0, stage: 0 });
      if (!r.n || now - r.t > 0.08) r.n++; // (a dash and its shockwave are one)
      r.t = now;
      const f = left / max, stage = f > 0.7 ? 0 : f > 0.4 ? 1 : f > 0.2 ? 2 : 3, k = Math.min(PAID, r.n) - 1;
      const crossed = stage > r.stage;
      r.stage = Math.max(stage, r.stage);
      const size = Math.min(max, 400);
      const pts = Math.round(down ? (r.n >= 2 ? size * 0.15 * k : 0) : dealt / max * size * 0.9 * (1 + 0.25 * k));
      return { n: r.n, share: dealt / max, stage, crossed, pts, fell: down };
    },
    reset() { of = new WeakMap(); },
  };
}
