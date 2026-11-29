export function frameSeconds(seconds) {
  return Number.isFinite(seconds) ? Math.max(0, Math.min(seconds, 0.2)) : 0;
}

// Keep authoritative gameplay moving at low render rates without allowing an
// unbounded catch-up loop after a suspended tab or a long driver stall.
export function stepOnlineFrame(seconds, advance, consumeEdges = () => {}) {
  const budget = frameSeconds(seconds);
  if (!budget) return 0;
  const count = Math.max(1, Math.ceil(budget / 0.05 - 1e-9));
  const dt = budget / count;
  let advanced = 0;
  for (let i = 0; i < count; i++) {
    const more = advance(dt);
    consumeEdges();
    advanced += dt;
    if (more === false) break;
  }
  return advanced;
}

export function createResolutionState() {
  return { ema: 16.7, slowT: 0, fastT: 0, ceil: Infinity, ceilUntil: 0 };
}

export function resolutionForFrame(s, { seconds, now, ratio, min, max, enabled = true }) {
  if (!enabled || !Number.isFinite(seconds) || seconds <= 0) return ratio;
  // A severe visible hitch is a useful load signal too. Tab visibility and
  // loading are handled by the caller, rather than ignoring every >250ms frame.
  s.ema += (Math.min(seconds * 1000, 250) - s.ema) * 0.1;
  if (now > s.ceilUntil) s.ceil = Infinity;
  max = Math.min(max, s.ceil);
  const elapsed = Math.min(seconds, 0.5);
  if (s.ema > 20) { s.slowT += elapsed; s.fastT = 0; }
  else if (s.ema <= 17.5) { s.fastT += elapsed; s.slowT = 0; }
  else { s.slowT = 0; s.fastT = 0; }
  let next = ratio;
  if (s.slowT > 2 && ratio > min + 1e-3) {
    s.ceil = ratio - 0.01;
    s.ceilUntil = now + 30000;
    next = Math.max(min, ratio - 0.1);
  } else if (s.fastT > 5 && ratio < max - 1e-3) {
    next = Math.min(max, ratio + 0.05);
  }
  if (next !== ratio) s.slowT = s.fastT = 0;
  return next;
}
