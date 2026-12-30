// What grows along Washington's streets (assets/levels/dc_greens.json, made by tools/build_dc_greens.py): the city's own street trees where
// the pavements before the houses have room, each in its box of ivy behind a low iron hoop; the front gardens of the rowhouses, green
// behind an iron fence with its points, open where the stairs come down. Everything goes down under a foot. +X east, -Z north.
import { thing, unpack } from './dcParks.js';
import { Mason, smooth } from './dcMason.js';

const IRON = 0x1d2221, SOIL = 0x3a2c20, R = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const LEAVES = [0x35502a, 0x46662f, 0x2f4a33, 0x5b7636], BLOOM = [0xc4486c, 0xe6e0d0, 0xd8a62c, 0x7a5aa8, 0xc8382c, 0xe08a9c];
/** A bush: a lumpy ball of so many sides. */
const bush = (m, c, x, z, r, h, n, y = 0) => m.lathe(c, [[r * 0.72, y], [r, y + h * 0.38], [r * 0.8, y + h * 0.78], [0.001, y + h]], n, x, z);
const BOX = (m) => {
  const a = 0.21, y = 0.06; m.quad(SOIL, [-a, y, a], [a, y, a], [a, y, -a], [-a, y, -a]);
  for (const s of [-1, 1]) m.box(IRON, a * 2 + 0.02, 0.1, 0.014, 0, 0, s * a, 'b').box(IRON, 0.014, 0.1, a * 2, s * a, 0, 0, 'b');
  for (let i = 0; i < 6; i++) { const t = i * 1.05 + 0.4; bush(m, LEAVES[i % 3], Math.cos(t) * 0.13, Math.sin(t) * 0.13, 0.066, 0.06 + (i % 3) * 0.018, 5, y - 0.01); }
};

/** c: { shut(x, z): the Title Match stands here, tar(x, z): a carriageway, prop, trod, tree(x, z, scale, kind), lawn(rings, y) }; J: dc_greens.json. */
export function layGreens(c, J, lite) {
  for (const [kind, l] of Object.entries(J.trees)) for (let i = 0; i < l.length; i += 3 * (lite ? 3 : 1)) if (!c.shut(l[i] / 100, l[i + 1] / 100) && !c.tar(l[i] / 100, l[i + 1] / 100)) c.tree(l[i] / 100, l[i + 1] / 100, l[i + 2] / 100, kind);
  for (const p of J.yards) { const r = p.map(unpack), [x, z] = r[0][0]; if (!c.shut(x, z)) c.lawn(r, 0.026); }
  if (lite) return;
  for (let i = 0, b = J.boxes; i < b.length; i += 4) if (!c.shut(b[i] / 100, b[i + 1] / 100) && !c.tar(b[i] / 100, b[i + 1] / 100)) c.prop(thing('treebox', BOX), b[i] / 100, b[i + 1] / 100, b[i + 2] / 100, 1, b[i + 3] ? 0.06 : 0.01, 120);
  for (let i = 0, g = J.gardens; i < g.length; i += 6) {
    const [x0, z0, x1, z1, deep] = g.slice(i, i + 5).map((v) => v / 100), side = g[i + 5], x = (x0 + x1) / 2, z = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0); if (c.shut(x, z)) continue;
    // (the fence along x, the street before it at -z, the house behind at +z)
    const ry = Math.atan2(-(z1 - z0) * side, (x1 - x0) * side), m = new Mason(1, false), k = R(x, z), h = 0.2;
    m.at(x, z, ry, () => {
      const e = len / 2 - 0.015, y = 0.062; m.box(0x9a5a48, len, 0.075, 0.035, 0, 0, 0.018, 'b').quad(k < 0.3 ? SOIL : 0x4c6a30, [-e, y, deep], [e, y, deep], [e, y, 0.03], [-e, y, 0.03]);
      const rail = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(l / 0.055)), t = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, t, () => { for (const v of [0.095, h]) m.box(IRON, l, 0.01, 0.01, 0, v, 0, 'bew'); for (let j = 0; j <= n; j++) { const u = -l / 2 + j * l / n, post = j === 0 || j === n; if (post) m.box(IRON, 0.024, h + 0.075, 0.024, u, 0, 0, 'b'); else m.quad(IRON, [u - 0.006, 0.07, 0.004], [u + 0.006, 0.07, 0.004], [u, h + 0.05, 0.004], [u - 0.001, h + 0.05, 0.004]).quad(IRON, [u + 0.006, 0.07, -0.004], [u - 0.006, 0.07, -0.004], [u - 0.001, h + 0.05, -0.004], [u, h + 0.05, -0.004]); } }); };
      rail([-e, 0.018], [e, 0.018]); if (deep > 0.2) { rail([-e, deep], [-e, 0.018]); rail([e, 0.018], [e, deep]); }
      const n = Math.max(2, Math.round(len / 0.3)); for (let j = 0; j < n; j++) { const q = R(x + j, z), u = -e + (j + 0.5) * e * 2 / n + (q - 0.5) * 0.08, v = deep * (0.35 + 0.35 * R(z, j)), r = Math.min(0.11, deep * 0.32) * (0.7 + q * 0.5); bush(m, LEAVES[Math.floor(q * 4)], u, v, r, r * (1.3 + R(j, x) * 1.2), 6, y - 0.005); if (R(j, z) < 0.5) for (let w = 0; w < 4; w++) { const t = w * 1.57 + q * 6; bush(m, BLOOM[Math.floor(R(x, z + 1) * 6)], u + Math.cos(t) * r * 0.62, v + Math.sin(t) * r * 0.62, 0.018, 0.03, 4, y + r * 1.0); } }
      // (a young tree or a clipped yew in some)
      if (k > 0.7 && deep > 0.3) bush(m, LEAVES[2], (k - 0.85) * len * 2, deep * 0.5, 0.11, 0.62, 7, y);
    });
    c.trod.add(smooth(), m.geometry(), x, z, len / 2);
  }
}
