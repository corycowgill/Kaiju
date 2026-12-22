// Kaiju Cam: what was worth seeing. The run logs its big moments as it plays (a tower
// down, a swatted helicopter flying into a block, a landmark, an ultimate, a multikill);
// at the end they are gathered into clips: a stretch of the run round one or more
// moments, a place to point the cameras, a title and a weight. The highlight reel plays
// the best few in the order they happened, the death last; the theater marks all of them
// on its timeline.
//
// Pure data, no three.js: tools/kaiju_cam_test.mjs runs it in Node.

/** How much each kind of moment is worth before its size, and how it reads on screen. */
export const MOMENTS = Object.freeze({
  demolished: { w: 9, title: 'DEMOLISHED' },        // a swatted / thrown aircraft or tank brings a building down
  landmark:   { w: 8, title: 'LANDMARK DESTROYED' },
  ultimate:   { w: 7, title: 'ULTIMATE' },
  boss:       { w: 8, title: 'BOSS DESTROYED' },
  tower:      { w: 5, title: 'TOWER DOWN' },
  domino:     { w: 6, title: 'DOMINO' },
  timber:     { w: 5, title: 'TIMBER!' },
  pancake:    { w: 5, title: 'PANCAKED' },
  undermined: { w: 4, title: 'UNDERMINED' },
  crash:      { w: 5, title: 'CRASH LANDING' },     // a flung aircraft / tank lands
  impact:     { w: 4, title: 'DIRECT HIT' },        // a thrown thing hits something
  swat:       { w: 3, title: 'SWATTED' },
  multikill:  { w: 4, title: 'MULTIKILL' },
  rampage:    { w: 4, title: 'RAMPAGE' },           // the N BUILDINGS! callouts
  setpiece:   { w: 4, title: 'KABOOM' },            // a gas main, a power plant
  building:   { w: 1, title: 'DESTRUCTION' },
  kill:       { w: 0.6, title: 'TAKEDOWN' },
  death:      { w: 6, title: 'FINAL STAND' },
});

/** How long before and after a moment its clip runs (s) */
const PRE = 2.6, POST = 3.4;
/** Moments closer than this (s) share a clip */
const JOIN = 1.6;
/** A clip never runs longer than this (s): a long streak is cut round its best moment */
const MAX_CLIP = 11;

/** A moment's weight: its kind's, grown by its size (0..~2: a building's height and
 *  width against a mid tower, a kill streak's length, a combo's...). */
export function momentWeight(m) {
  const base = MOMENTS[m.kind]?.w ?? 1;
  return base * (0.6 + Math.min(2.5, Math.max(0, m.size ?? 0.5)));
}

/** The log the run writes into. cap: the most moments kept (the smallest give way). */
export function createMomentLog(cap = 1500) {
  const list = [];
  return {
    list,
    /** kind: a MOMENTS key; at: the run's clock (world.time, s); x, y, z: where; size: see
     *  momentWeight; label: the on-screen words when they are not the kind's own */
    add(kind, at, x, y, z, size = 0.5, label = '') {
      if (!MOMENTS[kind] || !Number.isFinite(at)) return null;
      const m = { kind, t: at, x: +x || 0, y: +y || 0, z: +z || 0, size: +size || 0, label: label || MOMENTS[kind].title };
      m.w = momentWeight(m);
      list.push(m);
      if (list.length > cap) {
        // (drop the lightest of the oldest half: a long run keeps its big moments)
        let k = 0;
        for (let i = 1; i < list.length >> 1; i++) if (list[i].w < list[k].w) k = i;
        list.splice(k, 1);
      }
      return m;
    },
    clear() { list.length = 0; },
  };
}

/**
 * Gather moments into clips. Returns them in time order:
 * { t0, t1, peak (time of the best moment), x, y, z (the weighted centre of its moments,
 *   leaning on the best), title, label, kind, w (the clip's worth), moments }.
 * start / end: the run's clock range the tape holds (clips are kept inside it).
 */
export function buildClips(moments, start, end) {
  const ms = moments.filter((m) => m.t >= start && m.t <= end).sort((a, b) => a.t - b.t);
  const groups = [];
  for (const m of ms) {
    const g = groups[groups.length - 1];
    if (g && m.t - g.last <= JOIN && m.t - g.first < MAX_CLIP - PRE - POST) { g.ms.push(m); g.last = m.t; }
    else groups.push({ ms: [m], first: m.t, last: m.t });
  }
  const clips = [];
  for (const g of groups) {
    let best = g.ms[0], w = 0, sx = 0, sy = 0, sz = 0, sw = 0;
    for (const m of g.ms) {
      if (m.w > best.w) best = m;
      // (many small moments add up, but slower than one big one: a block of houses is not a tower)
      w += m.w;
    }
    w = best.w + (w - best.w) * 0.45;
    for (const m of g.ms) { const k = m === best ? m.w * 2 : m.w; sx += m.x * k; sy += m.y * k; sz += m.z * k; sw += k; }
    const t0 = Math.max(start, g.first - PRE), t1 = Math.min(end, g.last + POST);
    clips.push({
      t0, t1: Math.max(t1, Math.min(end, t0 + 2)), peak: best.t,
      x: sx / sw, y: sy / sw, z: sz / sw,
      kind: best.kind, title: MOMENTS[best.kind].title, label: best.label, w, moments: g.ms,
    });
  }
  return clips;
}

/**
 * The reel: the best clips, at most `count` and `seconds` of run time between them, in
 * the order they happened. The death (or the last clip of the run) always closes it.
 */
export function pickReel(clips, count = 6, seconds = 42) {
  if (!clips.length) return [];
  const last = clips.find((c) => c.kind === 'death') || null;
  const rest = clips.filter((c) => c !== last).sort((a, b) => b.w - a.w);
  const out = [];
  let total = last ? last.t1 - last.t0 : 0;
  for (const c of rest) {
    if (out.length >= count - (last ? 1 : 0)) break;
    const d = c.t1 - c.t0;
    if (total + d > seconds && out.length) continue;
    // (small fry only fills a reel that has nothing better)
    if (c.w < 1.2 && out.length >= 2) continue;
    out.push(c); total += d;
  }
  if (last) out.push(last);
  return out.sort((a, b) => a.t0 - b.t0);
}
