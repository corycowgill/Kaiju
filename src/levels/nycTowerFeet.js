// Street level of New York's landmark towers: their models end in rows of blank dark panes between piers. Lit lobbies, shop windows,
// doors under canopies with the house's own name or number, awnings and flags are hung in those panes (where they are: nycFeet.js,
// measured from the models by tools/nyc_feet.mjs). Each part goes with the wall that bears it (Quarter.hang).
import { quads } from './museumCampus.js';
import { Skin, parkQuarter } from './nycKit.js';
import { FEET } from './nycFeet.js';
import { marquee } from './nycTheatres.js';
import { NYC_LANDMARK_GLBS } from './nycManifest.js';
import { LEVEL_KIT as LK } from './chicago.js';

const RY = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }, T = 0.02; // (a tenth of a metre)
/** name over the doors; on: the sides with doors; more: panes the measuring did not take for glass; wide: a long run stays one bay; kind: what fills the other panes (mix: a shop, a lobby, a shop); awn: awnings; pier: stone between the bays of a long run. */
const HOUSES = {
  hudson_yards_30: { name: 'THE SHOPS AT HUDSON YARDS', on: 'se', kind: 'shops', pier: 0x9cabb8 }, hudson_yards_10: { name: '10 HUDSON YARDS', on: 'sn', kind: 'lobby' },
  hudson_yards_35: { name: '35 HUDSON YARDS', on: 'se', kind: 'lobby', ink: 'gold' }, hudson_yards_50: { name: '50 HUDSON YARDS', on: 'sn', kind: 'mix' }, the_spiral: { name: 'THE SPIRAL', on: 'sn', kind: 'mix' },
  worldwide_plaza: { name: 'WORLDWIDE PLAZA', on: 'sn', kind: 'shops', awn: 0x2f4a3c, ink: 'gold' }, hearst_tower: { name: 'HEARST TOWER', on: 's', kind: 'mix', ink: 'gold' },
  central_park_south_220: { name: '220 CENTRAL PARK SOUTH', on: 's', kind: 'lobby', ink: 'gold', flags: 2 }, moma_53w53: { name: '53 WEST 53', on: 's', kind: 'lobby' },
  trump_tower: { on: 's', kind: 'shops', wide: 1, more: { s: [[-54, 54, 269, 75]] }, sign: ['TRUMP TOWER', 'gold', 0.3, 1.2, 2.1, 269] }, gm_building: { name: '767 FIFTH AVENUE', on: 'sn', kind: 'mix' }, four_times_square: { name: '4 TIMES SQUARE', on: 'se', kind: 'shops' },
  paramount_building: { on: 's', kind: 'shops', awn: 0x7a1d22, marquee: ['TONIGHT ON BROADWAY', 'PARAMOUNT'] }, park_270: { name: '270 PARK AVENUE', on: 'sn', kind: 'lobby', pier: 0x8d7f6c },
  helmsley_building: { on: '', kind: 'shops', awn: 0x23422f, pier: 0xc8bca4, open: 1, sign: ['HELMSLEY BUILDING', 'gold', 0.2, 1.3, 1.9, 306] }, waldorf_astoria: { name: 'THE WALDORF ASTORIA', on: 'sn', kind: 'mix', ink: 'gold', awn: 0x26221e, flags: 4 },
  chanin_building: { name: 'CHANIN BUILDING', on: 'se', kind: 'shops', ink: 'gold', awn: 0x5a3a22 }, bloomberg_tower: { name: '731 LEXINGTON AVENUE', on: 'se', kind: 'shops' }, sony_building: { name: '550 MADISON AVENUE', on: 's', kind: 'lobby', ink: 'gold' },
  madison_383: { name: '383 MADISON AVENUE', on: 'sn', kind: 'lobby' }, daily_news_building: { name: 'THE NEWS BUILDING', on: 's', kind: 'lobby', ink: 'gold', news: 1, wide: 1 },
  deutsche_bank_center: { name: 'COLUMBUS CIRCLE', on: 'nw', kind: 'shops' }, citigroup_center: { name: '601 LEXINGTON AVENUE', on: 's', kind: 'shops' }, macys_herald_square: { on: '', kind: 'shops', awn: 0xa81e24 },
};

function side(q, runs, k, o) {
  // the bays: a long run is divided, with piers of its own
  const bays = [];
  runs.forEach(([a, b, d, h], i) => {
    if (o.open && 'sn'.includes(k) && i % 2) return; // (the ways through under the house)
    const w = (b - a) * T, n = w > 1.7 && !o.wide ? Math.round(w / 1.12) : 1, H = h * T, z = d * T;
    for (let j = 0; j < n; j++) bays.push({ x: a * T + (j + 0.5) * w / n, w: w / n - (n > 1 ? 0.16 : 0.02), H, z, i: bays.length });
    if (n > 1) for (let j = 0; j <= n; j++) q.box(o.pier || 0x5a6064, 0.16, H, 0.09, a * T + j * w / n, 0, z + 0.03);
  });
  if (!bays.length) return;
  const door = o.on.includes(k) ? bays.reduce((m, b) => (Math.abs(b.x) < Math.abs(m.x) - 0.01 ? b : m)) : null, extra = door && bays.length > 14 ? [bays[Math.round(bays.length * 0.2)], bays[Math.round(bays.length * 0.8)]] : [];
  for (const b of bays) {
    const { x, w, H, z } = b, f = z + 0.014, main = b === door, y = Math.min(0.9, H - 0.05);
    if (main || extra.includes(b)) {
      const n = Math.max(2, Math.round(Math.min(w, 2) / 0.4)); q.wall('doors', Math.min(w, 2), Math.min(0.86, y), x, 0.02, f, 0, { n }); if (w > 2.1) q.wall('lobby', (w - 2) / 2, y, x - 1 - (w - 2) / 4, 0.02, f), q.wall('lobby', (w - 2) / 2, y, x + 1 + (w - 2) / 4, 0.02, f);
      q.box('steel', w + 0.3, 0.07, 0.62, x, y + 0.04, z + 0.33); q.box('cream', w + 0.1, 0.015, 0.46, x, y + 0.026, z + 0.33); for (const s of [-1, 1]) q.limb('steel', [x + s * w * 0.45, y + 0.1, z + 0.58], [x + s * w * 0.45, Math.max(y + 0.35, H - 0.05), z + 0.06], 0.014, 0.014, 4);
      if (main && o.name) q.sign(o.name, o.ink || 'dark', 0.2, x, y + 0.13, z + 0.6, 0, { w: Math.max(w + 0.9, 2.4), board: 0.025, thick: 0.04 });
      if (main && o.marquee) { const m = new Skin(); marquee(m, z + 0.05, { w: 2.6, title: o.marquee[0], name: o.marquee[1], nh: 0.34, d: 0.9, ink: 'lit', y: y + 0.12 }); q.take(m, 0, x); }
      if (main && o.flags) for (let i = 0; i < o.flags; i++) q.flag(i % 2 ? [0x24509a, 0xf4f0ea, 0x24509a] : [0xb22234, 0xf4f0ea, 0x24509a], x + (i - (o.flags - 1) / 2) * 0.9, y + 0.6, z + 0.12, 1.1, 0, { l: 0.6, hh: 0.38 });
      if (main && o.news) news(q, x, y + 0.5, z);
    } else {
      const shop = o.kind === 'shops' || (o.kind === 'mix' && b.i % 3 !== 1);
      q.wall(shop ? 'shops' : 'lobby', w, y, x, 0.02, f, 0, { n: Math.max(1, Math.round(w / (shop ? 0.9 : 1.05))) });
      if (shop && o.awn) { const a = y + 0.2, e = y - 0.02, r = z + 0.36, p = [[x - w / 2, e, r], [x + w / 2, e, r], [x + w / 2, a, z + 0.02], [x - w / 2, a, z + 0.02]]; q.add(o.awn, quads([p, [p[1], p[0], p[3], p[2]], [[x - w / 2, e - 0.09, r], [x + w / 2, e - 0.09, r], p[1], p[0]], [p[0], p[3], [x - w / 2, e, z + 0.02]], [p[2], p[1], [x + w / 2, e, z + 0.02]]])); }
    }
    q.box(o.awn || o.ink ? 'bronze' : 'steel', w, 0.05, 0.05, x, y + 0.01, z + 0.02);
  }
}
/** Over the News Building's door: the sun coming up behind its towers, cut in limestone. */
function news(q, x, y, z) {
  const C = 0xd6cfbe, D = 0xb9b09b, w = 1.9, h = 2.4; q.box(C, w, h, 0.06, x, y, z + 0.06); const f = z + 0.095;
  for (let i = 0; i < 13; i++) { const a = Math.PI * (i + 0.2) / 13, b = Math.PI * (i + 0.8) / 13, r = 1.5, P = (t, m) => [x + Math.max(-w / 2 + 0.05, Math.min(w / 2 - 0.05, Math.cos(t) * m)), y + 0.85 + Math.min(h - 0.95, Math.sin(t) * m), f]; q.add(D, quads([[P(a, 0.42), P(a, r), P(b, r), P(b, 0.42)]])); }
  for (let i = 0; i < 7; i++) q.box([D, 0xa89f8a][i % 2], 0.22, [0.5, 0.8, 0.62, 1.15, 0.7, 0.9, 0.45][i], 0.05, x - 0.72 + i * 0.24, y + 0.35, z + 0.11); q.sign('THE NEWS', 'stone', 0.2, x, y + 0.08, z + 0.1, 0, { w: 1.5, back: C });
}

export function buildFeet(c) {
  const Q = parkQuarter(c, 'cityQ');
  if (c.lite) return Q.done(); // (a phone's copies of the models have other feet)
  for (const [id, o] of Object.entries(HOUSES)) {
    const b = c.buildings.find((h) => h.landmarkId === id && !h.destroyed), at = FEET[id], lm = c.L.landmarks.find((l) => l.id === id), def = NYC_LANDMARK_GLBS.find((g) => g.id === id); if (!b || !at || !lm || !def) continue;
    const q = new Skin(), all = new Skin(); for (const k of 'senw') { const s = new Skin(); side(s, [...at[k], ...(o.more?.[k] || [])], k, o); if (k === 's' && o.sign) { const [t, ink, h, y, w, d] = o.sign; s.sign(t, ink, h, 0, y, d * T + 0.06, 0, { w, board: 0.04, thick: 0.05 }); } q.take(s, RY[k]); }
    if (q.list.length) Q.hang(b, all.take(q, 0, -at.c[0] * T, 0, -at.c[1] * T), LK.faceRot(lm.rotY || 0, def.face), {}); // (the model stands by the middle of its box)
  }
  return Q.done();
}
