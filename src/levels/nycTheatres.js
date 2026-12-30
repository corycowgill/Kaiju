// Broadway's playhouses (New York), house by house, where the map had rows of flats: each with its own front (brick in diamonds,
// Spanish plaster and terra cotta, a Palladian loggia, Moorish arcades ..), its marquee with the bulbs under it, its blade, its
// doors and bills, and behind them the auditorium's roof and the stage's tower. The shows are invented. Outlines from
// OpenStreetMap contributors (ODbL 1.0); the fronts from photographs.
import { quads } from './museumCampus.js';
import { Skin, Quarter, rnd, world } from './nycKit.js';

const LIME = 0xd6cab3, TERRA = 0xddd0b2, WHITE = 0xe9e4d8, IRON = 'iron';

/** The canopy over the doors: bulbs beneath, lit bills on its three faces, the house's name standing on it. */
export function marquee(q, f, o) {
  const { w, title, name, x = 0, d = 0.95, y = 0.84, h = 0.34, ink = 'lit', c = 0x1c1a1b } = o, ground = { lit: 'cream', red: 0xa3161c, gold: 0x15120f, blue: 0x15305e, dark: 0x23262a }[ink], z = f + d;
  q.box(c, w, h, d, x, y, f + d / 2);
  q.panel('bulbs', [x - w / 2 + 0.05, y - 0.012, f + 0.02], [x + w / 2 - 0.05, y - 0.012, f + 0.02], [x + w / 2 - 0.05, y - 0.012, z - 0.05], [x - w / 2 + 0.05, y - 0.012, z - 0.05], Math.max(2, Math.round(w / 0.9)), 1);
  q.box(ground, w - 0.12, h * 0.74, 0.02, x, y + h * 0.13, z + 0.005); q.sign(title, ink, h * 0.6, x, y + h * 0.2, z + 0.024, 0, { w: w - 0.3 });
  for (const s of [-1, 1]) { q.box(ground, 0.02, h * 0.74, d - 0.12, x + s * (w / 2 + 0.005), y + h * 0.13, f + d / 2); q.sign(title, ink, h * 0.42, x + s * (w / 2 + 0.024), y + h * 0.29, f + d / 2, s * Math.PI / 2, { w: d - 0.2 }); }
  for (const yy of [y - 0.005, y + h - 0.02]) { q.box('bulb', w + 0.04, 0.03, 0.03, x, yy, z + 0.01); for (const s of [-1, 1]) q.box('bulb', 0.03, 0.03, d, x + s * (w / 2 + 0.01), yy, f + d / 2); }
  if (name) q.sign(name, o.nameInk || 'gold', o.nh || 0.2, x, y + h + 0.05, z - 0.06, 0, { w: w - 0.1, board: 0.04, thick: 0.05 });
  for (const s of [-1, 1]) q.limb(IRON, [x + s * w * 0.42, y + h, z - 0.12], [x + s * w * 0.42, y + h + 0.85, f + 0.02], 0.014, 0.014, 4);
}
export const vane = (q, f, x, top, text, ink, w = 0.42, o = {}) => { q.blade(text, ink, w, x, top, f + w * 0.78, Math.PI / 2, { thick: 0.13, bulbs: 1, ...o }); for (const y of [top - 0.3, top - w * 1.12 * text.length * 0.8]) q.box(IRON, 0.03, 0.03, w * 0.3, x, y, f + w * 0.08); };
/** Doors and bills along the street. */
const street = (q, f, w, o = {}) => {
  const m = Math.min(w - 0.7, o.doors || w * 0.62), s = (w - m) / 2 - 0.12;
  q.wall('doors', m, 0.74, 0, 0.03, f + 0.022, 0, { n: Math.max(4, Math.round(m / 0.36)) });
  if (s > 0.35) for (const e of [-1, 1]) q.wall('posters', s, 0.62, e * (m / 2 + 0.06 + s / 2), 0.1, f + 0.022, 0, { n: Math.max(1, Math.round(s / 0.42)) });
};
export const win = (q, f, x, y, w, h, c = WHITE, o = {}) => {
  q.box(c, w + 0.12, 0.06, 0.09, x, y - 0.06, f + 0.03); q.box(c, w + 0.1, h + 0.05, 0.03, x, y, f + 0.01); q.box(o.g || 'glass', w, h, 0.02, x, y, f + 0.03); q.box(c, 0.02, h, 0.025, x, y, f + 0.035); q.box(c, w, 0.02, 0.025, x, y + h * 0.55, f + 0.035);
  if (o.head) q.box(c, w + 0.18, 0.07, 0.12, x, y + h + 0.05, f + 0.03);
  if (o.head === 2) q.add(c, quads([[[-w / 2 - 0.1, 0, 0.09], [w / 2 + 0.1, 0, 0.09], [0, w * 0.32, 0.09]]]), x, y + h + 0.12, f);
};
export const cornice = (q, f, w, y, c, d = 0.22, x = 0) => { q.box(c, w, 0.1, d * 0.6, x, y - 0.1, f + d * 0.3); q.box(c, w + 0.02, 0.08, d, x, y, f + d / 2); q.box(c, w, 0.05, d * 0.8, x, y + 0.08, f + d * 0.4); const n = Math.round(w / 0.2); for (let i = 0; i < n; i++) q.box(c, 0.07, 0.07, d * 0.75, x - w / 2 + (i + 0.5) * w / n, y - 0.07, f + d * 0.4); };
export const pilaster = (q, f, x, y, h, w, c) => { q.box(c, w, h, 0.09, x, y, f + 0.045); q.box(c, w * 1.4, 0.1, 0.14, x, y, f + 0.06); q.box(c, w * 1.5, 0.14, 0.15, x, y + h - 0.14, f + 0.07); };
const base = (q, f, w, c = 'ashlar', h = 1.05) => { q.wall(c, w, h, 0, 0, f + 0.008); q.box(LIME, w, 0.09, 0.1, 0, h, f + 0.04); };
export const balus = (q, f, w, y, c, x = 0) => { q.rail(c, [x - w / 2 + 0.05, f - 0.05], [x + w / 2 - 0.05, f - 0.05], y, 0.24, 0.13, { foot: 1, post: 0.05, t: 0.05 }); for (let i = 0, n = Math.max(2, Math.round(w / 1.6)); i <= n; i++) q.box(c, 0.14, 0.32, 0.14, x - w / 2 + 0.07 + (w - 0.14) * i / n, y, f - 0.05); };
/** A dormer in a mansard. */
const dormer = (q, x, y, z, c = WHITE) => { q.box(c, 0.42, 0.52, 0.4, x, y, z); q.box('glass', 0.28, 0.34, 0.02, x, y + 0.09, z + 0.21); q.add(c, quads([[[-0.26, 0, 0.21], [0.26, 0, 0.21], [0, 0.18, 0.21]], [[0.26, 0, 0.21], [0.26, 0, -0.2], [0, 0.18, -0.2], [0, 0.18, 0.21]], [[-0.26, 0, -0.2], [-0.26, 0, 0.21], [0, 0.18, 0.21], [0, 0.18, -0.2]]]), x, y + 0.52, z); };

/** The fronts, each drawn on the plane z = f of a house w wide and h high. */
const FRONTS = {
  // Venetian, with grey sgraffito in frames and a mansard: the Shubert and the Booth (Henry Herts, 1913), a pair
  shubert(q, w, h, f) {
    base(q, f, w, 'travertine', 1.25); const n = 2 * Math.round(w / 2.2) + 1;
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; if (i % 2 === 0) win(q, f, x, 1.65, 0.42, 1.05, TERRA, { head: 2 }); else { q.box(TERRA, 0.7, 1.5, 0.05, x, 1.55, f + 0.02); q.wall('terra', 0.56, 1.36, x, 1.62, f + 0.05, 0, { n: 1, m: 2 }); } }
    q.wall('terra', w, 0.42, 0, 3.2, f + 0.012, 0, { n: Math.round(w / 0.42), m: 1 }); cornice(q, f, w, h - 0.05, TERRA, 0.3);
    q.panel('slate', [-w / 2, h + 0.1, f + 0.02], [w / 2, h + 0.1, f + 0.02], [w / 2 - 0.1, h + 0.75, f - 0.35], [-w / 2 + 0.1, h + 0.75, f - 0.35], 7, 1); q.rail(IRON, [-w / 2 + 0.1, f - 0.36], [w / 2 - 0.1, f - 0.36], h + 0.72, 0.14, 0.2); q.panel('slate', [w / 2 - 0.1, h, f - 0.7], [-w / 2 + 0.1, h, f - 0.7], [-w / 2 + 0.1, h + 0.75, f - 0.35], [w / 2 - 0.1, h + 0.75, f - 0.35], 7, 1);
    q.add(0x555a5e, quads([[[w / 2, h, f + 0.02], [w / 2, h, f - 0.7], [w / 2 - 0.1, h + 0.75, f - 0.35]], [[-w / 2, h, f - 0.7], [-w / 2, h, f + 0.02], [-w / 2 + 0.1, h + 0.75, f - 0.35]]]));
  },
  // Herbert Krapp's buff brick laid in diamonds: the Broadhurst, the Schoenfeld, the Ambassador
  krapp(q, w, h, f) {
    base(q, f, w, 'terra', 1.05); q.wall('moorish', w - 1.4, 1.5, 0, 1.75, f + 0.012, 0, { n: Math.round((w - 1.4) / 0.9), m: 2 });
    for (const s of [-1, 1]) { q.box(TERRA, 0.62, h - 1.15, 0.05, s * (w / 2 - 0.36), 1.14, f + 0.02); win(q, f + 0.04, s * (w / 2 - 0.36), 1.6, 0.34, 0.6, TERRA, { head: 2 }); win(q, f + 0.04, s * (w / 2 - 0.36), 2.7, 0.34, 0.5, TERRA); }
    for (let i = 0; i < 3; i++) win(q, f, (i - 1) * w * 0.17, 3.42, 0.36, 0.42, TERRA); q.box(TERRA, w, 0.07, 0.09, 0, 3.3, f + 0.03);
    q.box(TERRA, w, 0.12, 0.16, 0, h - 0.06, f + 0.04); q.box(0xb79d78, w * 0.5, 0.34, 0.2, 0, h, f - 0.08); q.box(TERRA, w * 0.52, 0.07, 0.26, 0, h + 0.34, f - 0.08);
  },
  // the one great arch of the Friedman (once the Biltmore)
  arch1(q, w, h, f) { base(q, f, w, 'terra', 1.05); q.arch(TERRA, w * 0.62, 2.5, 0, 1.25, f, 0, 'terra', { frame: 0.24, d: 0.12, n: 12 }); for (const s of [-1, 1]) win(q, f, s * (w / 2 - 0.36), 1.7, 0.32, 0.55, TERRA); win(q, f + 0.03, 0, 1.6, 0.6, 1.2, TERRA, { head: 2 }); cornice(q, f, w, h - 0.1, TERRA, 0.24); },
  // Spanish: rusticated below, rough golden brick above, small arches with balconies under a tiled eave (Majestic, Jacobs, Golden, Lena Horne)
  spanish(q, w, h, f, o = {}) {
    base(q, f, w, 'ashlar', 1.35); const n = o.n || 3, step = Math.min(1.25, (w - 1.6) / n);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * step; q.arch(TERRA, step * 0.62, 1.35, x, 1.75, f, 0, 'dark', { frame: 0.1, d: 0.1, n: 8 }); q.box(TERRA, step * 0.9, 0.08, 0.26, x, 1.66, f + 0.12); q.rail(IRON, [x - step * 0.4, f + 0.22], [x + step * 0.4, f + 0.22], 1.74, 0.2, 0.09); }
    for (const s of [-1, 1]) { q.box(TERRA, 0.16, h - 1.5, 0.06, s * (w / 2 - 0.08), 1.4, f + 0.02); for (let k = 0; k < 6; k++) q.box(TERRA, 0.3, 0.16, 0.07, s * (w / 2 - 0.15), 1.5 + k * 0.42, f + 0.03); if (w > 5) win(q, f, s * (w / 2 - 0.68), 3.2, 0.26, 0.4, TERRA); }
    for (let i = 0, m = Math.round(w / 0.36); i < m; i++) q.box(0x6e4630, 0.12, 0.09, 0.22, -w / 2 + (i + 0.5) * w / m, h - 0.13, f + 0.1);
    q.add(0xa85a38, quads([[[-w / 2, h - 0.03, f + 0.3], [w / 2, h - 0.03, f + 0.3], [w / 2, h + 0.31, f - 0.3], [-w / 2, h + 0.31, f - 0.3]], [[w / 2, h, f - 0.7], [-w / 2, h, f - 0.7], [-w / 2, h + 0.31, f - 0.3], [w / 2, h + 0.31, f - 0.3]]])); for (let i = 0, m = Math.round(w / 0.17); i < m; i++) q.limb(0xb9683f, [-w / 2 + (i + 0.5) * w / m, h - 0.03, f + 0.31], [-w / 2 + (i + 0.5) * w / m, h + 0.31, f - 0.29], 0.035, 0.035, 4);
  },
  // Georgian: red brick, white frames and shutters, a pediment (Helen Hayes, Belasco); painted pale with an iron balcony (O'Neill, St. James)
  georgian(q, w, h, f, o = {}) {
    base(q, f, w, o.pale ? 'travertine' : 'ashlar', 1.05); const n = o.n || 4;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w - 0.5) / n; win(q, f, x, 1.5 + j * 1.05, 0.36, j ? 0.55 : 0.68, WHITE, { head: j ? 1 : 2 }); if (!o.pale) for (const s of [-1, 1]) q.box(0x2e4a3c, 0.13, j ? 0.55 : 0.68, 0.03, x + s * 0.3, 1.5 + j * 1.05, f + 0.02); }
    if (o.pale) { q.box(WHITE, w * 0.8, 0.07, 0.4, 0, 1.36, f + 0.2); q.rail(IRON, [-w * 0.4, f + 0.38], [w * 0.4, f + 0.38], 1.43, 0.24, 0.1); }
    cornice(q, f, w, h - 0.14, WHITE, 0.26);
    if (o.ped) { const p = w * 0.24; q.add(WHITE, quads([[[-p, 0, 0.02], [p, 0, 0.02], [0, 0.62, 0.02]], [[p, 0, -0.3], [-p, 0, -0.3], [0, 0.62, -0.3]]]), 0, h, f); for (const s of [-1, 1]) { q.limb(WHITE, [s * (p + 0.08), h, f - 0.1], [0, h + 0.68, f - 0.1], 0.07, 0.07, 4); pilaster(q, f, s * p, 1.15, h - 1.35, 0.2, WHITE); } }
    else for (let i = 0; i < 3; i++) dormer(q, (i - 1) * w * 0.28, h, f - 0.36);
  },
  // the Music Box (Crane & Franzheim, 1921): limestone, a loggia of four thin Ionic columns over the doors, a mansard with dormers
  musicbox(q, w, h, f) {
    base(q, f, w, 'travertine', 1.15); q.box('dark', w * 0.62, 1.75, 0.02, 0, 1.35, f + 0.012); for (let i = 0; i < 3; i++) win(q, f + 0.012, (i - 1) * w * 0.2, 1.45, 0.4, 0.95, WHITE);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * w * 0.2; q.cyl(WHITE, 0.075, 0.09, 1.66, 8, x, 1.36, f + 0.16); q.box(WHITE, 0.26, 0.08, 0.2, x, 3.02, f + 0.14); q.box(WHITE, 0.22, 0.07, 0.22, x, 1.32, f + 0.16); }
    q.box(WHITE, w * 0.72, 0.26, 0.28, 0, 3.1, f + 0.12); q.rail(IRON, [-w * 0.32, f + 0.24], [w * 0.32, f + 0.24], 1.32, 0.22, 0.1);
    for (const s of [-1, 1]) { pilaster(q, f, s * (w / 2 - 0.16), 1.2, h - 1.4, 0.22, WHITE); win(q, f, s * (w / 2 - 0.62), 1.6, 0.34, 0.72, WHITE, { head: 2 }); }
    cornice(q, f, w, h - 0.12, WHITE, 0.26); balus(q, f, w, h + 0.02, WHITE);
    q.panel('slate', [-w / 2, h + 0.02, f - 0.25], [w / 2, h + 0.02, f - 0.25], [w / 2, h + 0.85, f - 0.7], [-w / 2, h + 0.85, f - 0.7], 5, 1); q.panel('slate', [w / 2, h, f - 1.1], [-w / 2, h, f - 1.1], [-w / 2, h + 0.85, f - 0.7], [w / 2, h + 0.85, f - 0.7], 5, 1); for (let i = 0; i < 3; i++) dormer(q, (i - 1) * w * 0.28, h + 0.1, f - 0.42);
    q.add(0x555a5e, quads([[[w / 2, h, f - 0.25], [w / 2, h, f - 1.1], [w / 2, h + 0.85, f - 0.7]], [[-w / 2, h, f - 1.1], [-w / 2, h, f - 0.25], [-w / 2, h + 0.85, f - 0.7]]]));
  },
  // the Barrymore (Krapp, 1928): two storeys of white terra cotta grille, like the great windows of a Roman bath
  roman(q, w, h, f) {
    base(q, f, w, 'terra', 1.05); const r = w * 0.36, k = 0.85, top = (x) => 2 + Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * k, l = []; q.box('dark', r * 2, 0.7, 0.02, 0, 1.3, f + 0.01);
    for (let i = 0; i < 12; i++) { const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12, p = [Math.cos(a) * r, 2 + Math.sin(a) * r * k], s = [Math.cos(b) * r, 2 + Math.sin(b) * r * k]; l.push([[0, 2, 0.02], [...p, 0.02], [...s, 0.02]]); q.limb(WHITE, [...p, f + 0.06], [...s, f + 0.06], 0.08, 0.08, 4); }
    q.add('dark', quads(l), 0, 0, f);
    for (let i = -6; i <= 6; i++) { const x = i * r / 6.5; q.box(WHITE, 0.055, top(x) - 1.3, 0.06, x, 1.3, f + 0.04); }
    for (let j = 0; j < 10; j++) { const y = 1.35 + j * 0.27, m = y < 2 ? 1 : Math.sqrt(Math.max(0, 1 - ((y - 2) / (r * k)) ** 2)); if (m > 0.2) q.box(WHITE, r * 2 * m, 0.05, 0.05, 0, y, f + 0.04); }
    for (const s of [-1, 1]) q.box(TERRA, 0.5, h - 1.1, 0.06, s * (w / 2 - 0.27), 1.1, f + 0.02); cornice(q, f, w, h - 0.05, TERRA, 0.24);
  },
  // French: fluted pilasters and tall arched windows under a frieze (the Longacre; the Lunt-Fontanne with its hipped green roof)
  french(q, w, h, f, o = {}) {
    base(q, f, w, 'ashlar', 1.05); const n = o.n || 3, s0 = (w - 0.5) / n;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * s0; q.arch(WHITE, s0 * 0.5, 1.85, x, 1.35, f, 0, 'panes', { frame: 0.09, d: 0.1, n: 8 }); q.box(WHITE, 0.16, 0.24, 0.16, x, 3.12, f + 0.08); }
    for (let i = 0; i <= n; i++) pilaster(q, f, (i - n / 2) * s0, 1.15, 2.3, 0.2, WHITE);
    q.box(WHITE, w, 0.1, 0.14, 0, 3.45, f + 0.05); q.wall('terra', w, 0.28, 0, 3.55, f + 0.012, 0, { n: Math.round(w / 0.3), m: 1 }); cornice(q, f, w, 3.93, WHITE, 0.3);
    if (o.green) { for (let i = 0; i < n; i++) win(q, f, (i - (n - 1) / 2) * s0, 4.2, 0.36, 0.36, WHITE); q.box(WHITE, w, 0.1, 0.24, 0, h - 0.05, f + 0.04); q.panel('copper', [-w / 2, h + 0.05, f + 0.05], [w / 2, h + 0.05, f + 0.05], [w / 2 - 0.4, h + 0.8, f - 0.9], [-w / 2 + 0.4, h + 0.8, f - 0.9], 7, 1); q.panel('copper', [w / 2, h + 0.02, f - 1.9], [-w / 2, h + 0.02, f - 1.9], [-w / 2 + 0.4, h + 0.8, f - 0.9], [w / 2 - 0.4, h + 0.8, f - 0.9], 7, 1); for (const s of [-1, 1]) q.add(0x6d9c88, quads([s > 0 ? [[w / 2, h + 0.05, f + 0.05], [w / 2, h + 0.02, f - 1.9], [w / 2 - 0.4, h + 0.8, f - 0.9]] : [[-w / 2, h + 0.02, f - 1.9], [-w / 2, h + 0.05, f + 0.05], [-w / 2 + 0.4, h + 0.8, f - 0.9]]])); } else balus(q, f, w, h - 0.02, WHITE);
  },
  // the Hirschfeld (G. Albert Lansburgh, 1924): rough brown brick, cast-stone arcades with a balcony, a corbel table all along
  moorish(q, w, h, f) {
    base(q, f, w, 'ashlar', 1.05); const n = 7, s0 = w / n; for (let i = 0; i < n; i++) q.arch(0xcdbf9c, s0 * 0.66, 1.05, -w / 2 + (i + 0.5) * s0, 1.3, f, 0, i % 3 === 0 ? 'moorish' : 'dark', { frame: s0 * 0.15, d: 0.16, n: 8 });
    q.box(0xcdbf9c, w, 0.09, 0.2, 0, 1.2, f + 0.08); q.box(0xcdbf9c, w, 0.07, 0.12, 0, 2.58, f + 0.04);
    for (let i = 0; i < 9; i++) q.arch(0xcdbf9c, 0.24, 0.5, -w / 2 + (i + 0.5) * w / 9, 2.78, f, 0, 'dark', { frame: 0.05, d: 0.06, n: 5 });
    for (let i = 0, m = Math.round(w / 0.34); i < m; i++) q.arch(0xc2b18c, 0.2, 0.2, -w / 2 + (i + 0.5) * w / m, h - 0.46, f, 0, 0x5a3426, { frame: 0.05, d: 0.14, n: 4 });
    q.box(0xc2b18c, w, 0.12, 0.2, 0, h - 0.2, f + 0.06); q.box(0x7d4534, w, 0.24, 0.18, 0, h - 0.08, f - 0.05); for (const s of [-1, 1]) q.box(0x7d4534, 0.9, 0.55, 0.7, s * (w / 2 - 0.45), h, f - 0.35);
  },
  // the Richard Rodgers (Krapp, 1925): glazed white terra cotta, a loggia of three arches with an iron balcony, a balustrade
  loggia(q, w, h, f) {
    q.box(WHITE, w, 0.1, 0.14, 0, 1.12, f + 0.05); const s0 = w * 0.25;
    for (let i = 0; i < 3; i++) { const x = (i - 1) * s0; q.arch(WHITE, s0 * 0.68, 2.05, x, 1.3, f, 0, 'dark', { frame: 0.14, d: 0.16, n: 10 }); q.box(0x8d5a44, s0 * 0.66, 0.9, 0.02, x, 1.35, f + 0.026); q.box('warm', 0.1, 0.15, 0.1, x, 2.6, f + 0.1); q.box(IRON, 0.012, 0.4, 0.012, x, 2.75, f + 0.1); q.box(WHITE, 0.2, 0.26, 0.2, x, 3.28, f + 0.1); }
    q.box(IRON, w * 0.78, 0.05, 0.4, 0, 1.28, f + 0.2); q.rail(IRON, [-w * 0.38, f + 0.38], [w * 0.38, f + 0.38], 1.32, 0.26, 0.09);
    for (const s of [-1, 1]) { pilaster(q, f, s * (w / 2 - 0.13), 1.2, 2.35, 0.2, WHITE); pilaster(q, f, s * (w / 2 - 0.95), 1.2, 2.35, 0.2, WHITE); q.wall('terra', 0.42, 0.42, s * (w / 2 - 0.54), 2.7, f + 0.014, 0, { n: 1, m: 1 }); }
    q.wall('terra', w, 0.24, 0, 3.6, f + 0.014, 0, { n: Math.round(w / 0.26), m: 1 }); cornice(q, f, w, 3.96, WHITE, 0.32); balus(q, f, w, h - 0.05, WHITE);
  },
  // the Hudson (1903): grey ashlar, bays between pilasters, four storeys
  hudson(q, w, h, f) { base(q, f, w, 'ashlar', 1.05); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) win(q, f, (i - 1.5) * w * 0.23, 1.35 + j * 0.98, 0.46, 0.66, LIME, { head: j === 0 ? 2 : 1 }); for (const s of [-1, 0, 1]) pilaster(q, f, s * w * 0.46, 1.15, 2.85, 0.18, LIME); cornice(q, f, w, h - 0.15, LIME, 0.3); },
  // the New Victory (1900): the great stair up to the balcony floor, globes on iron stands, a Venetian front of brick
  victory(q, w, h, f) {
    base(q, f, w, 'travertine', 1.0); q.wall('terra', w, 0.4, 0, 3.05, f + 0.012, 0, { n: 9, m: 1 });
    for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.27; q.arch(TERRA, w * 0.17, 1.35, x, 1.35, f, 0, 'panes', { frame: 0.09, d: 0.1, n: 8 }); q.arch(TERRA, w * 0.09, 0.42, x, 3.6, f, 0, 'dark', { frame: 0.05, d: 0.08, n: 5 }); }
    for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) q.box(LIME, 0.17, 0.12 * (k + 1), 0.42, s * (w / 2 - 0.2 - k * 0.165), 0, f + 0.25); q.limb('verdigris', [s * (w / 2 - 0.12), 0.35, f + 0.45], [s * 0.5, 1.4, f + 0.45], 0.03, 0.03, 4); for (const [x, y] of [[0.36, 1.1], [w / 2 - 0.12, 0]]) { q.cyl('verdigris', 0.02, 0.035, 0.6, 5, s * x, y, f + 0.45); q.ball('warm', 0.09, s * x, y + 0.68, f + 0.45, 1, 1, 1, 6); } }
    q.box(LIME, 0.9, 0.1, 0.5, 0, 1.04, f + 0.27); q.sign('NEW VICTORY', 'gold', 0.24, 0, 2.75, f + 0.12, 0, { board: 0.04, thick: 0.06, w: w - 0.8 }); cornice(q, f, w, h - 0.1, TERRA, 0.3); q.add(TERRA, quads([[[-0.8, 0, 0], [0.8, 0, 0], [0, 0.4, 0]], [[0.8, 0, -0.1], [-0.8, 0, -0.1], [0, 0.4, -0.1]]]), 0, h + 0.03, f + 0.05);
  },
  // the Times Square Theater (1920): a screen of columns the whole width
  colonnade(q, w, h, f) { q.box('dark', w - 0.5, 2.1, 0.02, 0, 1.4, f + 0.012); const n = Math.max(3, Math.round(w / 0.8)); for (let i = 0; i <= n; i++) q.column(WHITE, -w / 2 + 0.2 + (w - 0.4) * i / n, f + 0.14, 1.35, 2.15, 0.09, 'cor', 8); q.box(WHITE, w, 0.28, 0.34, 0, 3.5, f + 0.12); cornice(q, f, w, 3.86, WHITE, 0.36); q.box(WHITE, w, 0.14, 0.34, 0, 1.22, f + 0.12); },
  // the Lyric's two old fronts kept from 1903: rosy terra cotta with garlands, tall windows between pilasters
  lyric(q, w, h, f, o = {}) { const n = o.n || 3, C = 0xd8b89a; base(q, f, w, 'terra', 1.1); q.wall('terra', w, 0.5, 0, 3.2, f + 0.012, 0, { n: Math.round(w / 0.5), m: 1 }); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w - 0.4) / n; q.arch(C, Math.min(0.9, w / n * 0.5), 1.7, x, 1.35, f, 0, 'panes', { frame: 0.12, d: 0.12, n: 8 }); win(q, f, x, 3.85, 0.4, 0.5, C); } for (let i = 0; i <= n; i++) pilaster(q, f, (i - n / 2) * (w - 0.4) / n, 1.2, 2, 0.18, C); cornice(q, f, w, h - 0.2, C, 0.32); },
  // Town Hall (McKim, Mead & White, 1921): red brick in Flemish bond, seven limestone arches over the doors, blind above
  townhall(q, w, h, f) { base(q, f, w, 'ashlar', 1.2); for (let i = 0; i < 7; i++) q.arch(LIME, w * 0.075, 1.25, (i - 3) * w * 0.128, 1.4, f, 0, i % 6 ? 'panes' : 'terra', { frame: 0.06, d: 0.08, n: 6 }); q.box(LIME, w * 0.5, 0.62, 0.05, 0, 3.2, f + 0.03); q.sign('THE TOWN HALL', 'stone', 0.28, 0, 3.4, f + 0.07, 0, { w: w * 0.44 }); for (const s of [-1, 1]) { win(q, f, s * w * 0.38, 3.3, 0.36, 0.46, LIME); q.box(LIME, 0.12, h - 1.3, 0.05, s * (w / 2 - 0.06), 1.3, f + 0.02); } cornice(q, f, w, h - 0.12, LIME, 0.26); },
  plain(q, w, h, f, o = {}) { base(q, f, w); const n = Math.max(3, Math.round(w / 1.3)); for (let i = 0; i < n; i++) for (let j = 0; j < Math.floor((h - 1.6) / 1); j++) win(q, f, (i - (n - 1) / 2) * w * 0.88 / n, 1.6 + j * 1, 0.38, 0.56, o.c || LIME, { head: 1 }); cornice(q, f, w, h - 0.12, o.c || LIME, 0.22); },
};

/** A playhouse w by d by h, its front to +z: walls, the front, the roof over the house and the stage's tower behind it. */
function house(o) {
  const { w, d, h = 4.15, wall = 'buff', style, title, name, seed = 1, lite } = o, q = new Skin(), f = d / 2;
  q.block('brick', w, h, d, 0, 0, 0, 0, { s: wall, rim: 0.14, rimc: 0x8a7f70 });
  if (o.back !== 0) { const sd = Math.min(2.4, d * 0.36), sh = o.stage ?? 1.1; q.block('brick', w - 0.5, sh, sd, 0, h, -f + sd / 2 + 0.16, 0, { rim: 0.1, rimc: 0x6b5a50 }); q.box('steel', 0.7, 0.3, 0.6, w * 0.2, h + sh, -f + sd / 2); q.wall('louver', 0.8, 0.4, -w * 0.2, h + sh * 0.4, -f + sd + 0.175); }
  q.box('steel', 0.9, 0.34, 0.6, -w * 0.2, h, rnd(seed) * 0.5); q.box('steel', 0.26, 0.2, 1.4, w * 0.24, h, -0.1); q.cyl('steel', 0.13, 0.13, 0.4, 8, w * 0.05, h, 0.5); q.box(0x6c6f70, 0.5, 0.45, 0.5, w * 0.34, h, f - 1.6);
  if (!lite && rnd(seed * 3) > 0.45) { const x = -w * 0.3, z = Math.min(f - 1.7, 1.2); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(IRON, 0.04, 0.6, 0.04, x + a * 0.22, h, z + b * 0.22); q.cyl(0x6e5540, 0.3, 0.3, 0.55, 9, x, h + 0.6, z); q.cyl(0x55524c, 0.02, 0.34, 0.2, 9, x, h + 1.15, z); }
  if (FRONTS[style]) FRONTS[style](q, w, h, f, o);
  street(q, f, w, o);
  if (title) marquee(q, f, { w: Math.min(w - 0.5, o.mw || 4.2), title, name, ink: o.ink, x: o.mx, nameInk: o.nameInk });
  if (o.blade) { const bw = o.bw || 0.4; vane(q, f, o.bx ?? -w / 2 + 0.45, Math.max(h + 0.35, 1.7 + bw * 1.12 * o.blade.length), o.blade, o.bink || 'red', bw); }
  return q;
}

// Each lot of the map that was houses to the stage: its middle and turn, and the houses on it: [id, name, where its front looks ('s'
// down town, 'n' up town, 'e', 'w'), u, v, w, d, what else]. (what stays flats on those lots: nycOwn.js PARTS)
const G = -0.505, ROW = 6.15, LOTS = [
  [-77.3, 68.5, G, [ // 44th to 45th Street, by Shubert Alley
    ['majestic_theatre', 'Majestic Theatre', 's', -6.65, 3.08, 8.7, ROW, { style: 'spanish', n: 5, h: 4.5, title: 'THE LAST FERRY', blade: 'MAJESTIC', bink: 'gold', mw: 5 }],
    ['broadhurst_theatre', 'Broadhurst Theatre', 's', 0.95, 3.08, 6.4, ROW, { style: 'krapp', title: 'SUBWAY SERENADE', ink: 'red', blade: 'BROADHURST', bw: 0.34 }],
    ['shubert_theatre', 'Shubert Theatre', 's', 7.68, 3.08, 6.9, ROW, { style: 'shubert', h: 4.2, title: 'CITY OF STEAM', name: 'SHUBERT', blade: 'SHUBERT', bink: 'gold', bx: 2.9 }],
    ['john_golden_theatre', 'John Golden Theatre', 'n', -9.05, -3.08, 3.9, ROW, { style: 'spanish', n: 2, title: 'TWO CHAIRS', mw: 3, blade: 'GOLDEN', bink: 'gold', bx: 1.6 }],
    ['bernard_b_jacobs_theatre', 'Bernard B. Jacobs Theatre', 'n', -4.35, -3.08, 5.4, ROW, { style: 'spanish', n: 3, title: 'HOLD THE ELEVATOR', name: 'JACOBS', ink: 'blue' }],
    ['gerald_schoenfeld_theatre', 'Gerald Schoenfeld Theatre', 'n', 1.3, -3.08, 5.8, ROW, { style: 'krapp', title: 'PAPER LANTERNS', name: 'SCHOENFELD', blade: 'SCHOENFELD', bw: 0.32 }],
    ['booth_theatre', 'Booth Theatre', 'n', 7.68, -3.08, 6.9, ROW, { style: 'shubert', title: 'KNOCK TWICE', name: 'BOOTH', blade: 'BOOTH', bink: 'gold', bx: -2.9 }],
  ]],
  [-68.3, 55.3, G, [ // 45th to 46th
    ['music_box_theatre', 'Music Box Theatre', 's', 0.05, 3.05, 6.1, 6.1, { style: 'musicbox', h: 4, wall: 'travertine', title: 'SALT & BRASS', mw: 3.6, name: 'MUSIC BOX' }],
    ['imperial_theatre', 'Imperial Theatre', 's', -5.15, 0, 4.2, 12.2, { style: 'plain', h: 4.2, title: 'OVERTURE!', ink: 'red', name: 'IMPERIAL', mw: 3.4, blade: 'IMPERIAL', bx: -1.7, stage: 0.9 }],
    ['richard_rodgers_theatre', 'Richard Rodgers Theatre', 'n', 3.75, -3.05, 7.05, 6.1, { style: 'loggia', h: 4.35, wall: 'travertine', title: 'HARBOR LIGHTS', name: 'RICHARD RODGERS', blade: 'RODGERS', bink: 'dark', ink: 'gold', bx: -3 }],
  ]],
  [-90.5, 79.3, G, [ // 43rd to 44th
    ['st_james_theatre', 'St. James Theatre', 'n', 2.35, -3.08, 7.4, ROW, { style: 'georgian', pale: 1, h: 4.5, n: 5, wall: 'travertine', title: 'THE UMBRELLA THIEF', name: 'ST. JAMES', blade: 'ST.JAMES', bx: 3.2 }],
    ['helen_hayes_theatre', 'Helen Hayes Theater', 'n', 8.4, -3.08, 4.6, ROW, { style: 'georgian', h: 3.7, n: 3, wall: 'brick', title: 'NINE LIVES', name: 'HAYES', mw: 3 }],
  ]],
  [-45.7, 51.3, -0.509, [['lunt_fontanne_theatre', 'Lunt-Fontanne Theatre', 's', -2.7, 0.9, 8.5, 7.8, { style: 'french', green: 1, n: 5, h: 4.75, wall: 'travertine', title: 'MIDNIGHT ON MOTT', name: 'LUNT-FONTANNE', blade: 'LUNT-FONTANNE', bw: 0.3, bink: 'blue', mw: 5 }]]],
  [-32.3, 93.4, -0.507, [['hudson_theatre', 'Hudson Theatre', 's', 9.7, 0, 5.4, 12.2, { style: 'hudson', h: 4.65, wall: 'ashlar', title: 'THE LIGHTHOUSE', name: 'HUDSON', mw: 3.8, blade: 'HUDSON', bink: 'gold', bx: 2.2 }]]],
  [-40.4, 1.5, G, [['ambassador_theatre', 'Ambassador Theatre', 's', 7.6, 0, 6.1, 6.1, { style: 'krapp', h: 3.9, title: 'TAP CITY', ink: 'red', name: 'AMBASSADOR', blade: 'AMBASSADOR', bw: 0.32, bink: 'dark' }]]],
  [-44.8, 10, -0.507, [['eugene_oneill_theatre', "Eugene O'Neill Theatre", 'n', -1.9, 0, 5.8, 5.5, { style: 'georgian', pale: 1, n: 4, h: 4, wall: 'travertine', title: 'BIG CITY, SMALL DOG', name: "O'NEILL", ink: 'blue' }]]],
  [-59, 24.1, G, [
    ['barrymore_theatre', 'Ethel Barrymore Theatre', 's', 8.4, 3.02, 6.05, 6.05, { style: 'roman', h: 4.65, title: 'A HOUSE ON THE HUDSON', name: 'ETHEL BARRYMORE' }],
    ['samuel_j_friedman_theatre', 'Samuel J. Friedman Theatre', 's', -3.2, 3.02, 4.7, 6.05, { style: 'arch1', title: 'SPARE KEYS', name: 'FRIEDMAN', mw: 3.4 }],
    ['longacre_theatre', 'Longacre Theatre', 'n', 8.75, -3.02, 5.4, 6.05, { style: 'french', n: 3, h: 4.35, wall: 'travertine', title: 'RADIO MOON', name: 'LONGACRE', blade: 'LONGACRE', bw: 0.34, bink: 'blue', bx: 2.3 }],
  ]],
  [-68, 33.9, -0.509, [['lena_horne_theatre', 'Lena Horne Theatre', 'n', 0.8, 0, 6.05, 6.1, { style: 'spanish', n: 3, title: 'BLUE STAIRS', name: 'LENA HORNE', ink: 'blue', blade: 'LENA HORNE', bw: 0.32, bink: 'blue' }]]],
  [-13.3, 107.5, -0.507, [['belasco_theatre', 'Belasco Theatre', 's', 0, 0, 6.9, 6, { style: 'georgian', ped: 1, h: 4, n: 5, wall: 'brick', title: 'THE STAGEHAND', name: 'BELASCO', mw: 3.6 }]]],
  [-92.6, 135.2, -0.502, [['nederlander_theatre', 'Nederlander Theatre', 'n', 1.8, -3, 6.6, 6, { style: 'plain', h: 4.4, wall: 'brick', title: 'ROOFTOP SUMMER', name: 'NEDERLANDER', ink: 'red', blade: 'NEDERLANDER', bw: 0.3, bink: 'gold' }]]],
  [-105.1, 53.1, -0.506, [['al_hirschfeld_theatre', 'Al Hirschfeld Theatre', 'n', -1.2, -3.05, 8.1, 6.1, { style: 'moorish', h: 3.9, wall: 'brick', title: 'THE GILDED CAGE', name: 'AL HIRSCHFELD', ink: 'red', mw: 4.6, blade: 'HIRSCHFELD', bw: 0.34 }]]],
  [-22.3, 117, -0.502, [['town_hall', 'The Town Hall', 's', 0, 0, 8.6, 12.2, { style: 'townhall', h: 4.7, wall: 'brick', doors: 5, stage: 0.6 }]]],
  [-81.2, 102.7, -0.509, [ // 42nd to 43rd Street
    ['new_victory_theater', 'New Victory Theater', 's', 8.55, 3.08, 4.25, ROW, { style: 'victory', h: 4.25, doors: 1.4 }],
    ['lyric_theatre', 'Lyric Theatre', 'n', 5.1, -3.08, 11.1, ROW, { style: 'lyric', n: 5, h: 4.9, title: 'THE CLOCKMAKER OF CANAL STREET', name: 'LYRIC', mw: 6, blade: 'LYRIC', bw: 0.6, bink: 'gold', stage: 1.6 }],
    ['lyric_42nd_street', 'Lyric Theatre', 's', 4.55, 3.08, 3.65, ROW, { style: 'lyric', n: 2, h: 4.6, title: 'THE CLOCKMAKER', name: 'LYRIC', mw: 3.2, back: 0 }],
    ['times_square_theater', 'Times Square Theater', 's', 0.4, 3.08, 4.6, ROW, { style: 'colonnade', h: 4.15, wall: 'travertine', doors: 2 }],
    ['todd_haimes_theatre', 'Todd Haimes Theatre', 's', -4.05, 0, 4.2, 12.3, { style: 'plain', h: 5.4, title: 'THE UNDERSTUDY', name: 'TODD HAIMES', mw: 3.2, ink: 'blue', stage: 0.8 }],
  ]],
];

export function buildTheatres(c) {
  const Q = new Quarter(c), { lite } = c, turn = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
  const put = (id, name, face, [x, z], r, w, d, h, q, o = {}) => Q.put(id, x, z, r, face === 'e' || face === 'w' ? [d, w, h] : [w, d, h], face === 's' ? q : new Skin().take(q, turn[face]), { name, tint: 0xbfa988, hp: 110, ...o });
  let k = 0;
  for (const [cx, cz, r, list] of LOTS) for (const [id, name, face, u, v, w, d, o] of list) put(id, name, face, world(cx, cz, r, u, v), r, w, d, o.h || 4.15, house({ ...o, w, d, seed: ++k, lite }), { hp: 60 + w * d * 1.2, tint: { brick: 0xa06a58, travertine: 0xd6ccb8 }[o.wall] || 0xbfa988 });
  { // the New 42nd Street Studios beside them: ten storeys of glass behind blades that light up in colours
    const q = new Skin(), w = 4.4, d = 12.3, h = 8.6, f = d / 2;
    q.block('brick', w, h, d, 0, 0, 0, 0, { s: 'curtainlt', m: 11, rim: 0.2 }); q.wall('shops', w - 0.1, 0.75, 0, 0.04, f + 0.015);
    for (let i = 0; i < 10; i++) { q.box('steel', w - 0.3, 0.05, 0.12, 0, 1.2 + i * 0.72, f + 0.14); q.box(['neon', 'neonblue', 'warm'][i % 3], w - 0.9, 0.05, 0.05, 0.2, 1.5 + i * 0.72, f + 0.05); } q.box('steel', 0.1, 9.6, 0.14, -w / 2 + 0.12, 0.8, f + 0.14); q.box('neonblue', 0.05, 8, 0.05, -w / 2 + 0.12, 1.4, f + 0.24);
    put('new_42nd_street_studios', 'New 42nd Street Studios', 's', world(-81.2, 102.7, -0.509, -8.4, 0), -0.509, w, d, h, q, { tint: 0xaab8c0 });
  }
  { // the New Amsterdam (Herts & Tallant, 1903): a thin ten-storey front on 42nd Street, the house and its roof garden behind
    const q = new Skin(), W = 9.2, D = 12.2, w = 4.3, d = 5, h = 8.2, f = D / 2;
    q.block('buff', W, 5.1, D - 0.1, 0, 0, -0.05, 0, { rim: 0.16, s: 'buffwin', m: 6 }); q.block('brick', W - 1, 1.6, 4.4, 0, 5.1, -f + 2.6, 0, { rim: 0.12 }); q.block('curtain', 3.4, 0.9, 3, -2.6, 5.1, 0.6);
    q.block('limewin', w, h, d, 1.6, 0, f - d / 2, 0, { n: 4, nd: 5, m: 10, rim: 0.2 }); q.arch(WHITE, 2.5, 2.6, 1.6, 1.25, f + 0.01, 0, 'panes', { frame: 0.3, d: 0.18, n: 12 }); q.wall('terra', w, 0.4, 1.6, 4.05, f + 0.02, 0, { n: 9, m: 1 }); for (const s of [-1, 1]) { q.box(TERRA, 0.3, 6.7, 0.12, 1.6 + s * (w / 2 - 0.15), 1.2, f + 0.04); q.cyl(TERRA, 0.12, 0.16, 0.5, 8, 1.6 + s * (w / 2 - 0.2), h + 0.1, f - 0.2); }
    cornice(q, f, w, h - 0.05, TERRA, 0.36, 1.6); q.wall('shops', W - w - 0.3, 0.8, -2.3, 0.04, f + 0.012); q.wall('doors', 3.4, 0.74, 1.6, 0.03, f + 0.022, 0, { n: 9 });
    marquee(q, f, { x: 1.6, w: 4, title: 'THE CARPET OF BAGHDAD', name: 'NEW AMSTERDAM', ink: 'red' }); vane(q, f, 1.6, 7.7, 'NEW AMSTERDAM', 'red', 0.44);
    put('new_amsterdam_theatre', 'New Amsterdam Theatre', 'n', [-84.4, 121.6], -0.504, W, D, h, q, { hp: 190 });
  }
  { // the Winter Garden: on Broadway under its great painted signs (its front to the west)
    const w = 12.2, d = 9.8, h = 4.2, f = d / 2, q = house({ w, d, h, doors: 5.4, seed: 33, lite, stage: 1.3 });
    q.box(0x17181b, 11.4, 3.3, 0.24, 0, 1.55, f + 0.1); q.wall('screen1', 3.6, 3.1, -3.8, 1.65, f + 0.235, 0, { n: 1, m: 1 }); q.box(0x15305e, 7.3, 3.1, 0.02, 1.75, 1.65, f + 0.225); q.sign('THE LONG', 'blue', 0.95, 1.75, 3.3, f + 0.25, 0, { w: 6.6 }); q.sign('INTERMISSION', 'blue', 0.95, 1.75, 2.1, f + 0.25, 0, { w: 6.8 });
    marquee(q, f, { w: 8.4, title: 'WINTER GARDEN - THE LONG INTERMISSION', name: 'WINTER GARDEN', d: 1.05 }); vane(q, f, 5.6, 6.6, 'WINTER GARDEN', 'red', 0.36);
    { // its back, a whole block front of Seventh Avenue: boards, cases of bills, the scene dock and the stage door, a fire stair (a bare brick wall till then)
      const b = -f, R = Math.PI; q.box(TERRA, w, 0.1, 0.08, 0, 1.12, b - 0.03); q.wall('ashlar', w, 1.12, 0, 0, b - 0.03, R);
      for (const [x, k, bw] of [[4.1, 'screen2', 3.2], [0.4, 'screen3', 3.2]]) { q.box(0x17181b, bw + 0.2, 2.5, 0.16, x, 1.4, b - 0.07); q.wall(k, bw, 2.3, x, 1.5, b - 0.165, R, { n: 1, m: 1 }); for (const s of [-1, 0, 1]) { q.box('iron', 0.03, 0.03, 0.4, x + s * bw * 0.36, 3.95, b - 0.3); q.box('bulb', 0.12, 0.05, 0.08, x + s * bw * 0.36, 3.92, b - 0.5); } }
      for (let i = 0; i < 5; i++) { const x = 5.3 - i * 1.15; q.box('bronze', 0.8, 0.86, 0.06, x, 0.16, b - 0.06); q.wall(['screen1', 'screen4', 'screen2'][i % 3], 0.7, 0.76, x, 0.21, b - 0.095, R, { n: 1, m: 1 }); }
      q.box(0x4a4d50, 1.3, 1.5, 0.05, -1.9, 0.02, b - 0.06); q.wall('doors', 0.7, 0.74, -3.2, 0.03, b - 0.06, R, { n: 1 }); q.box(0xa3161c, 0.95, 0.05, 0.5, -3.2, 0.86, b - 0.28); q.sign('STAGE DOOR', 'gold', 0.12, -3.2, 0.95, b - 0.1, R, { w: 0.95 });
      for (let j = 0; j < 3; j++) { const y = 1.45 + j * 0.92; q.box(0x25292b, 1.9, 0.04, 0.36, -4.6, y, b - 0.2); q.rail(0x25292b, [-5.55, b - 0.37], [-3.65, b - 0.37], y + 0.04, 0.24, 0.12); for (const x of [-5.1, -4.1]) q.wall('buffwin', 0.4, 0.62, x, y + 0.08, b - 0.02, R, { n: 1, m: 1 }); if (j < 2) q.limb(0x25292b, [-5.3 + (j % 2) * 1.4, y + 0.04, b - 0.2], [-3.9 - (j % 2) * 1.4, y + 0.92, b - 0.2], 0.04, 0.04, 4); }
    }
    put('winter_garden_theatre', 'Winter Garden Theatre', 'w', [-7.5, -1.9], G, w, d, h, q, { hp: 170 });
  }
  { // the Ed Sullivan Theater: a thirteen-storey office block of brown brick, Gothic along its top, over a long blue marquee (to the east)
    const w = 13, d = 5.4, h = 9.6, q = new Skin(), f = d / 2, B = 0x8a5a48;
    q.block('brickwin', w, h, d, 0, 0, 0, 0, { m: 13, n: 14, nd: 6, rim: 0.12, rimc: 0x6e4a3e }); q.wall('ashlar', w, 1.7, 0, 0, f + 0.012); q.wall('shops', w - 0.4, 0.8, 0, 0.04, f + 0.024); q.wall('limewin', w, 0.7, 0, 0.98, f + 0.024, 0, { n: 14, m: 1 });
    for (let i = 0; i <= 14; i++) { const u = -w / 2 + 0.1 + i * (w - 0.2) / 14; q.box(B, 0.13, h - 1.9, 0.09, u, 1.8, f + 0.03); q.box(TERRA, 0.17, i % 2 ? 0.5 : 0.75, 0.16, u, h - 0.12, f - 0.02); q.box(TERRA, 0.17, 0.3, 0.13, u, h - 1.1, f + 0.05); } q.box(TERRA, w, 0.09, 0.12, 0, h - 0.7, f + 0.03); q.box(TERRA, w, 0.14, 0.18, 0, 1.72, f + 0.04);
    q.wall('doors', 3.4, 0.74, -2.4, 0.04, f + 0.036, 0, { n: 9 }); marquee(q, f, { x: -2.4, w: 7, h: 0.5, title: 'ED SULLIVAN THEATER', ink: 'blue', c: 0x15305e, d: 1 }); vane(q, f, 1.6, 6.2, 'ED SULLIVAN', 'blue', 0.4);
    { const X = 3.4, Z = -0.6; for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(IRON, 0.06, 0.9, 0.06, X + a * 0.34, h, Z + b * 0.34); q.cyl(0x6e5540, 0.48, 0.48, 0.85, 10, X, h + 0.9, Z); q.cyl(0x55524c, 0.02, 0.54, 0.3, 10, X, h + 1.75, Z); q.block('brick', 1.6, 0.9, 1.4, -3, h, Z); }
    put('ed_sullivan_theater', 'Ed Sullivan Theater', 'e', world(-1.3, -53, -0.508, 3.5, 0), -0.508, w, d, h, q, { hp: 230, tint: B });
    const p = new Skin(), W = 7, D = 13; p.block('brick', W, 4.6, D, 0, 0, 0, 0, { rim: 0.14, rimc: 0x6e4a3e }); p.block('brick', W - 0.4, 1.7, 4.4, 0, 4.6, 4.2, 0, { rim: 0.1, rimc: 0x6e4a3e }); p.box('steel', 1.4, 0.4, 2.4, 0, 4.6, -2);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) p.arch(TERRA, 0.9, 1.9, -2 + i * 2, 1.2, s * D / 2, s > 0 ? 0 : Math.PI, 'terra', { frame: 0.12, d: 0.08, n: 7 }); p.wall('posters', 5, 0.6, 0, 0.1, s * (D / 2 + 0.012), s > 0 ? 0 : Math.PI); }
    put('ed_sullivan_theater_house', 'Ed Sullivan Theater', 's', world(-1.3, -53, -0.508, -2.75, 0), -0.508, W, D, 4.6, p, { hp: 150, tint: B });
  }
  { // Shubert Alley: its paving and the bills along the wall
    const x = -67.0, z = 75.2, g = new Skin(); g.floor('paving', 1.5, 11.6, 0, 0.05, 0); Q.ground(g, x, z, G);
    for (let i = 0; i < 5; i++) { const q = new Skin(); q.box(0x2a2320, 0.08, 0.75, 1.2, 0, 0.12, 0); q.wall('posters', 1.1, 0.62, 0.045, 0.18, 0, Math.PI / 2, { n: 3 }); const [X, Z] = world(x, z, G, -0.66, -4.6 + i * 2.3); Q.small(q, X, Z, G, 0.5); }
  }
  return Q.done();
}
