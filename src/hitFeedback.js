// The small "+250" that rises off a blow that scored. Floating popups were taken out of the game
// once (one per flattened car and per building, a frame full of numbers); this is the cheap,
// quiet form: one number per blow, never more than four on screen, pooled elements, a blow that
// lands beside a number still on screen is added to it, and nothing runs per frame (the rise and
// fade are one compositor animation each). The bookkeeping is meleeCombo.js createPopSlots.
import { createPopSlots } from './meleeCombo.js';

const CSS = `
#score-pops{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:6;contain:strict}
#score-pops i{position:absolute;left:0;top:0;font:800 20px/1 'Segoe UI',system-ui,sans-serif;font-style:normal;
  font-variant-numeric:tabular-nums;letter-spacing:.02em;color:#ffd75e;white-space:nowrap;opacity:0;will-change:transform,opacity;
  text-shadow:0 1px 0 #000,0 0 6px rgba(0,0,0,.85)}
#score-pops i.big{font-size:27px;color:#ffb347}
@media (max-height:500px){#score-pops i{font-size:16px}#score-pops i.big{font-size:21px}}
`;
const LIFE = 900;

/**
 * doc: the document; cap: most numbers on screen. -> { show(value, x, y, big), clear() }.
 * x, y: viewport pixels of the thing that was hit. Values under 20 are not shown.
 */
export function createScorePops(doc, { cap = 4 } = {}) {
  const slots = createPopSlots({ cap, life: LIFE, min: 20 });
  let wrap = null, els = null, anims = [];
  function mount() {
    if (wrap || !doc || !doc.body) return !!wrap;
    const style = doc.createElement('style');
    style.textContent = CSS;
    doc.head.appendChild(style);
    wrap = doc.createElement('div');
    wrap.id = 'score-pops';
    wrap.setAttribute('aria-hidden', 'true');
    els = Array.from({ length: cap }, () => wrap.appendChild(doc.createElement('i')));
    doc.body.appendChild(wrap);
    return true;
  }
  return {
    show(value, x, y, big = false, now = performance.now()) {
      if (!mount()) return false;
      const W = doc.defaultView.innerWidth, H = doc.defaultView.innerHeight;
      if (!(x > -40 && x < W + 40 && y > -40 && y < H + 40)) return false;
      const r = slots.add(value, Math.min(W - 60, Math.max(60, x)), Math.min(H - 40, Math.max(50, y)), now);
      if (!r) return false;
      const el = els[r.slot];
      el.textContent = '+' + r.value.toLocaleString('en-US');
      el.className = big || r.value >= 1000 ? 'big' : '';
      const at = `translate(-50%,-50%) translate(${Math.round(r.x)}px,${Math.round(r.y)}px)`;
      anims[r.slot]?.cancel();
      if (el.animate) {
        // (a merged number bumps instead of starting its rise again from below)
        anims[r.slot] = el.animate([
          { transform: `${at} scale(${r.merged ? 1.25 : 0.7})`, opacity: r.merged ? 1 : 0 },
          { transform: `${at} translateY(-10px) scale(1)`, opacity: 1, offset: 0.16 },
          { transform: `${at} translateY(-26px) scale(1)`, opacity: 1, offset: 0.7 },
          { transform: `${at} translateY(-40px) scale(1)`, opacity: 0 },
        ], { duration: LIFE, easing: 'ease-out' });
      } else {
        el.style.transform = `${at} translateY(-20px)`; el.style.opacity = '1';
        clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = '0'; }, LIFE);
      }
      return true;
    },
    clear() {
      slots.reset();
      for (const a of anims) a?.cancel();
      anims = [];
      if (els) for (const el of els) { el.style.opacity = '0'; el.textContent = ''; }
    },
  };
}
