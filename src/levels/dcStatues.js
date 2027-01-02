// The figures of Washington's monuments (assets/levels/dc_statues.bin, made by tools/build_dc_statues.py): the Meshy people that are in the
// game already, posed after each statue and clothed; no likenesses (but Lincoln: dc_lincoln.bin), but no plinth is bare. A figure is laid into the masonry of what it stands
// on (dcMason.js), so it breaks, falls and is thrown with it, in the same draw. Units: .2 u a metre.

import { mapFile } from '../assetCache.js';

let _figs = null, _loading = null;
const read = (b) => {
  const v = new DataView(b), n = v.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), base = 8 + n, out = {};
  for (const k in head) out[k] = head[k].map(([at, np, nf, u, top]) => {
    const q = new Int16Array(b, base + at, np * 3), e = new Int8Array(b, base + at + np * 6, np * 2), f = new Uint16Array(b, base + at + np * 8, nf * 3), P = new Float32Array(np * 3), N = new Float32Array(np * 3);
    for (let i = 0; i < np * 3; i++) P[i] = q[i] * u;
    for (let i = 0; i < np; i++) { let x = e[i * 2] / 127, y = e[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
    return { P, N, F: f, top };
  });
  return out;
};
const get = (file) => mapFile('./assets/levels/' + file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(read).catch((e) => { console.info('statues: no ' + file, e?.message || e); return null; });
/** Once, before the level is built. Lincoln and his chair are a model of their own (Meshy, after French's marble; tools/build_dc_lincoln.py). */
export function loadStatues() {
  return _loading ||= Promise.all(['dc_statues.bin', 'dc_lincoln.bin'].map(get)).then(([a, b]) => { if (a || b) _figs = { ...a, ...b }; if (!a || !b) _loading = null; });
}

/** A man's height in life-size units beside the people of the streets (townPeople.js), over his 1.72 m. */
export const LIFE = 0.76 / 1.72;
/** Figure `name` in c ('bronze', 'marble'... : CAST in dcMason.js) with its feet on (x, y, z), looking along ry (0: +z), k units to each of its own metres (a man is 1.72 high, a rider about 2.7). plain: the lighter one. */
export function figure(m, name, c, k, x = 0, y = 0, z = 0, ry = 0, plain = false) {
  const f = _figs?.[name]; if (!f) return m; const { P, N, F } = f[(m.far || plain) && f.length > 1 ? 1 : 0], uv = m._uv('s' + c[0].toUpperCase() + c.slice(1), 0, 0);
  return m.at(x, z, ry, () => { const v = m.P.length / 3; for (let i = 0; i < P.length; i += 3) m._v(P[i] * k, P[i + 1] * k, P[i + 2] * k, N[i], N[i + 1], N[i + 2], uv[0], uv[1]); for (let i = 0; i < F.length; i++) m.I.push(v + F[i]); }, y);
}
