// The ground floors of Washington's plain blocks. The six hundred houses that are models of their real outline and height (dc_heroes.js) all
// stood on the same dark, empty openings. Here each has a storey of its own laid before them: piers of stone, glass with lit rooms behind it,
// a fascia, a door under its canopy; offices, shops, flats and the narrow town houses of Southwest each in their way. A bay falls out into
// the street when it is kicked in, and all go when the house does. Desktops only: phones have the kit's own blocks there.
// Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { drape } from '../groundStand.js';
import { Q_LOW } from '../quality.js';
import { Mason, smooth } from './dcMason.js';
import { along } from './dcOrders.js';

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const pick = (l, k) => l[Math.floor((k % 1) * 0.9999 * l.length)];
const FLATS = /apart|condo|resid|\bhall\b|dormitory|house|parc |the (gall|york|dakota|esquire|garrett|westerly)|velocity|onyx|agora|insignia|illume|harlow|eliot|avidian|watergate|flats|dorm|patriots/i, OFFICE = /office|building|bank|department|corporation|embassy|council|service|plaza|school|college|hotel|inn|hyatt|hilton|marriott/i;
// what the storey is made of: [piers, fascia, frame of the panes]
const STONE = [['granite', 0x2b3033, 0x24282a], ['lime', 'lime', 0x4a4236], [0x4a4f52, 0x3a3f42, 0x9aa0a2], ['cream', 'lime', 0x2c3236], ['pale', 0x5d6467, 0x7d8486], ['pink', 'granite', 0x3a302a], ['granite', 'pale', 0x5a6266]];
const GLASSY = [[0x868e92, 0x7d878b, 0xb6bcbe], [0x3a4144, 0x2c3236, 0x8d9598], ['pale', 'pale', 0x9aa2a4]], RED = [['brick', 'lime', 0x2c2a28], ['brown', 'lime', 0x33302c], ['granite', 'lime', 0x2a2a2a], ['tanbrick', 'lime', 0x3a342c]];

/** c: { scene, world, animators, buildings, shut(x, z) }; houses: [{ id, name, hm, stone }] of the blocks; walls: { id: [x0, z0, x1, z1, ..] },
 *  their walls that look at the open, in hundredths (assets/levels/dc_grounds.json, tools/build_dc_grounds.py). */
export function layGrounds({ scene, world, animators, buildings, shut }, houses, walls) {
  const own = new Map(); for (const b of buildings) if (b.landmarkId) own.set(b.landmarkId, b);
  const cells = new Map(), parts = []; let bays = 0;
  for (const h of houses) {
    const b = own.get(h.id), list = walls[h.id]; if (!b || !list || shut(b.x, b.z)) continue;
    const k = Math.floor((b.x + 480) / 240) * 16 + Math.floor((b.z + 280) / 190); if (!cells.has(k)) cells.set(k, new Mason(1.5, Q_LOW)); const m = cells.get(k), q = hash(h.id), first = m.P.length / 3;
    const [r, g, bl] = [h.stone >> 16, (h.stone >> 8) & 255, h.stone & 255], red = r - bl > 34, blue = bl - r > 10, small = h.hm <= 13.5 && Math.min(b.w, b.d) < 3.4, flats = !small && FLATS.test(h.name) && !/office/i.test(h.name);
    const T = h.hm < 30 ? 0.92 : 1.24, [stone, band, frame] = small ? [red ? 'brick' : pick(['pale', 'cream', 'tanbrick', 'granite'], q * 3), 'pale', 0xe2ddd0] : pick(red ? RED : blue ? GLASSY : STONE, q * 7), wide = small ? 0.8 : [1.15, 1.45, 1.75, 1.3][Math.floor(q * 53) % 4], pier = small ? 0.42 : flats ? 0.5 : [0.12, 0.2, 0.28][Math.floor(q * 31) % 3], shops = !small && !flats && (!OFFICE.test(h.name) || q < 0.4);
    m.H = 2 + q * 7; m.seen = Math.floor(q * 97); const runs = [], W = []; for (let i = 0; i < list.length; i += 4) W.push([[list[i] / 100, list[i + 1] / 100], [list[i + 2] / 100, list[i + 3] / 100]]); let doors = small ? 1 : 2;
    W.sort((p, o) => Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])); // (the door in the longest)
    for (const [a, c] of W) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len, nx = -uz, nz = ux, n = Math.max(1, Math.round(len / wide)), s = len / n, at = doors > 0 && (small || len > 3.4) ? Math.floor((n - 1) / 2) : -1; if (at >= 0) doors--;
      along(m, a, c, () => {
        // (stone, fascia and course in lengths of three bays, which stand and fall together; the panes one by one)
        const step = small ? 1 : 3, d = 0.05, F = 0.062;
        for (let j = 0; j < n; j++) {
          const x0 = -len / 2 + j * s, x1 = x0 + s, x = (x0 + x1) / 2, w = s * (1 - pier); bays++;
          if (j % step === 0) {
            const e = Math.min(n, j + step), xe = -len / 2 + e * s, l = x0 - (j ? 0 : 0.05), r = xe + (e < n ? 0 : 0.05), v = m.P.length / 3, mid = (l + r + len) / 2; if (runs.length) runs.at(-1).b = v;
            m.wall(stone, [l, d], [r, d], 0, T, x0); if (!j) m.wall(stone, [l, 0], [l, d], 0, T); if (e === n) m.wall(stone, [r, d], [r, 0], 0, T);
            if (small) m.quad(stone, [l, T, d], [r, T, d], [r, T, 0], [l, T, 0]); else { m.wall(band, [l, d + 0.035], [r, d + 0.035], T - 0.13, T + 0.03, x0); m.quad(band, [l, T + 0.03, d + 0.035], [r, T + 0.03, d + 0.035], [r, T + 0.03, 0], [l, T + 0.03, 0]); }
            runs.push({ x: a[0] + ux * mid, z: a[1] + uz * mid, s: nx, c: nz, a: v, b: v, r: (r - l) / 2, down: false });
          }
          if (small) {
            if (j === at) { m.wall(frame, [x - 0.17, F], [x + 0.17, F], 0.1, 0.72); m.pic(q < 0.5 ? 'door' : 'aluDoor', [x - 0.13, F + 0.008], [x + 0.13, F + 0.008], 0.1, 0.67); m.box('concrete', 0.44, 0.1, 0.2, x, 0, d + 0.1, 'n'); m.box(band, 0.46, 0.035, 0.18, x, 0.75, d + 0.09, 'n'); }
            else { m.wall(frame, [x - 0.21, F], [x + 0.21, F], 0.24, 0.78); m.pic('sash2', [x - 0.18, F + 0.008], [x + 0.18, F + 0.008], 0.27, 0.75); }
          } else {
            const top = T - (flats ? 0.3 : 0.24), sill = flats ? 0.26 : j === at || !shops ? 0.03 : 0.13; if (!Q_LOW || j === at) m.wall(frame, [x - w / 2, F], [x + w / 2, F], Math.max(0, sill - 0.03), top + 0.03);
            if (j === at) {
              const dw = Math.min(0.62, w * 0.6), side = (w - dw) / 2 - 0.04; m.pic('glassDoor', [x - dw / 2, F + 0.01], [x + dw / 2, F + 0.01], 0.02, top); if (side > 0.12) for (const e of [-1, 1]) m.pic('storefront', [x + e * (dw / 2 + 0.02 + side / 2) - side / 2, F + 0.01], [x + e * (dw / 2 + 0.02 + side / 2) + side / 2, F + 0.01], 0.05, top);
              if (q * 17 % 1 < 0.75) m.box(frame, Math.min(1.7, w + 0.2), 0.05, 0.42, x, top + 0.04, d + 0.21, 'n').box(0xfff0cc, Math.min(1.5, w), 0.01, 0.3, x, top + 0.028, d + 0.2, 'nesw'); else m.box(band, w + 0.18, 0.12, 0.12, x, top + 0.04, d + 0.06, 'n');
            } else { m.pic(flats ? (q < 0.6 ? 'office' : 'storefront') : shops ? 'shop' : 'storefront', [x - w / 2 + 0.03, F + 0.01], [x + w / 2 - 0.03, F + 0.01], sill, top); if (!Q_LOW && shops && q * 41 % 1 < 0.3 && (j + Math.floor(q * 9)) % 3) { const aw = pick([0x1f3a30, 0x4a1c22, 0x22304a, 0x34342f, 0x6d5a34], q * 113); m.quad(aw, [x - w / 2, top - 0.1, d + 0.3], [x + w / 2, top - 0.1, d + 0.3], [x + w / 2, top + 0.06, d + 0.01], [x - w / 2, top + 0.06, d + 0.01]).quad(aw, [x + w / 2, top - 0.105, d + 0.3], [x - w / 2, top - 0.105, d + 0.3], [x - w / 2, top + 0.055, d + 0.01], [x + w / 2, top + 0.055, d + 0.01]); } }
          }
        }
      });
    }
    if (runs.length) runs.at(-1).b = m.P.length / 3;
    if (runs.length) parts.push({ b, runs, k, r: Math.hypot(b.w, b.d) / 2 + 1, a: first, z: m.P.length / 3, down: false, mesh: null });
  }
  const mesh = new Map(); for (const [k, m] of cells) { const o = new THREE.Mesh(m.geometry(), smooth()); o.name = 'dc ground floors'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); mesh.set(k, o); }
  for (const p of parts) p.mesh = mesh.get(p.k);
  const mark = (p, a, b) => { const t = p.mesh.geometry.attributes.position; t.addUpdateRange(a * 3, (b - a) * 3); t.needsUpdate = true; };
  /** One bay on its face, out into the street. */
  const fell = (p, o) => { o.down = true; const A = p.mesh.geometry.attributes.position.array; for (let v = o.a * 3; v < o.b * 3; v += 3) { const X = A[v] - o.x, Z = A[v + 2] - o.z, y = A[v + 1], out = X * o.s + Z * o.c, u = X * o.c - Z * o.s; A[v] = o.x + u * o.c + (y * 0.94 + 0.1) * o.s; A[v + 2] = o.z - u * o.s + (y * 0.94 + 0.1) * o.c; A[v + 1] = 0.07 + out * 0.5 + Math.abs(u) * 0.03; } mark(p, o.a, o.b); drape(p.mesh.geometry.attributes.position, o.a, o.b - o.a); };
  /** All of a house: it goes down with the walls behind it. */
  const gone = (p) => { p.down = true; const A = p.mesh.geometry.attributes.position.array; for (let v = p.a * 3 + 1; v < p.z * 3; v += 3) A[v] = -3; mark(p, p.a, p.z); };
  let turnOf = 0;
  animators.push({ update() { for (let i = 0; i < 60 && parts.length; i++) { const p = parts[turnOf = (turnOf + 1) % parts.length]; if (!p.down && p.b.destroyed) gone(p); } } });
  world?.fellHooks?.push((x, z, r) => { for (const p of parts) { if (p.down || (p.b.x - x) ** 2 + (p.b.z - z) ** 2 > (p.r + r) ** 2) continue; for (const o of p.runs) if (!o.down && (o.x - x) ** 2 + (o.z - z) ** 2 < (r + o.r * 0.7) ** 2) fell(p, o); } });
  return { houses: parts.length, bays };
}
