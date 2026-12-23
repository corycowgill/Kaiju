// Fills the bare ground of a city. The maps are drawn from open data, and where the data has nothing - cleared sites, rail
// yards whose tracks are not drawn, wharves - the ground was one paved slab, up to 80 units across. This finds it in the
// running game (what no building, road, park or water covers) and lays it out: short side streets off the roads round it,
// and on the blocks between them houses, sheds, car parks and gardens, square to the nearest street.
//   node tools/browser_look.mjs --gpu --level <city> --script tools/infill_layout.mjs --out <folder>
// Writes into assets/levels/<city>_layout.json (ids fill_*, src "infill") and <city>_trees.json (trees of kind "park" with a
// fifth value 1); what an earlier run put there is taken out first. Then: node tools/make_asset_manifest.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'levels');
// Bare on purpose: only trees and grass go here. Chicago: the lakefront railway's cutting through Grant Park
const GREEN = { chicago: [[-75, -175, 70, 330]] };
const CAP = { chicago: 420, tokyo: 520, seattle: 320, dc: 160, sf: 120, nyc: 120 };

export default async ({ page }) => {
  const level = await page.evaluate(() => window.__qa.world.level);
  const file = path.join(DIR, `${level}_layout.json`), treeFile = path.join(DIR, `${level}_trees.json`);
  const L = JSON.parse(fs.readFileSync(file, 'utf8')), T = fs.existsSync(treeFile) ? JSON.parse(fs.readFileSync(treeFile, 'utf8')) : null;
  const old = (o) => String(o.id || '').startsWith('fill_');
  for (const k of ['buildings', 'roads', 'parks']) L[k] = L[k].filter((o) => !old(o));
  if (T) T.trees = T.trees.filter((t) => t[4] !== 1);
  const dfile = ['detail', 'millennium', 'mall_detail'].map((n) => path.join(DIR, `${level}_${n}.json`)).find((p) => fs.existsSync(p));
  const D = dfile ? JSON.parse(fs.readFileSync(dfile, 'utf8')) : {};
  const lines = [...(D.trains || []), ...(D.expressways || []), ...[].concat(L.elevatedRail || []), ...[].concat(L.monorail || [], D.monorail || []), ...(D.highLine?.polylines || []).map((p) => ({ points: p.points || p })), ...(D.rainbowBridge ? [D.rainbowBridge] : []), ...(D.bayBridge ? [D.bayBridge] : [])]
    .map((l) => l.points || l.polyline).filter((p) => Array.isArray(p) && Array.isArray(p[0]));
  const r = await page.evaluate(({ roads, parks, lines, landmarks, level, cap, green: keep }) => {
    const q = window.__qa, W = q.world, b = W.bounds, X0 = Math.floor(b.minX), Z0 = Math.floor(b.minZ), nx = Math.ceil(b.maxX) - X0, nz = Math.ceil(b.maxZ) - Z0;
    let seed = 20261; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const G = new Uint8Array(nx * nz), FREE = 0, ROAD = 2, SOLID = 1, EDGE = 5; // (cells of 1 unit)
    const cell = (x, z) => { const i = Math.floor(x) - X0, j = Math.floor(z) - Z0; return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    const put = (x, z, v) => { const k = cell(x, z); if (k >= 0 && G[k] !== SOLID) G[k] = v; };
    const inP = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const line = (P, w, v) => { for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-6; for (let t = 0; t <= l; t += .5) for (let s = -w; s <= w; s += .5) put(ax + (bx - ax) * t / l - (bz - az) / l * s, az + (bz - az) * t / l + (bx - ax) / l * s, v); } };
    for (const r of roads) line(r.points, Math.max(r.class === 'minor' ? 4.5 : r.class === 'lsd' ? 12 : 7, r.width || 0) / 2 + 1.3, ROAD);
    for (const p of lines) line(p, 3, SOLID);
    const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const c = P[(i + 1) % P.length]; a += P[i][0] * c[1] - c[0] * P[i][1]; } return Math.abs(a / 2); };
    for (const p of parks) {
      if (p.kind === 'plaza' && ['paved', 'gravel', ''].includes(p.surface || '') && !p.name && area(p.polygon) > 200) continue; // (a nameless paved lot is bare ground too)
      let a = 1e9, A = -1e9, c = 1e9, C = -1e9; for (const [x, z] of p.polygon) { a = Math.min(a, x); A = Math.max(A, x); c = Math.min(c, z); C = Math.max(C, z); }
      for (let x = a; x <= A; x += .5) for (let z = c; z <= C; z += .5) if (inP(x, z, p.polygon)) put(x, z, SOLID);
    }
    // (a monument's own ground is not bare: its plaza and its lawns are meant to be empty. Twenty units round one stay as they are)
    for (const o of landmarks) { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hw = (o.w || 4) / 2 + 20, hd = (o.d || 4) / 2 + 20; for (let u = -hw; u <= hw; u += .7) for (let v = -hd; v <= hd; v += .7) put(o.x + u * c + v * s, o.z - u * s + v * c, SOLID); }
    const near = [];
    for (const o of W.buildings) {
      if (String(o.layoutId || '').startsWith('fill_')) continue;
      const hw = (o.obb ? o.obb.hw : o.w / 2) + .5, hd = (o.obb ? o.obb.hd : o.d / 2) + .5, c = o.obb ? o.obb.c : 1, s = o.obb ? o.obb.s : 0;
      for (let u = -hw; u <= hw; u += .5) for (let v = -hd; v <= hd; v += .5) put(o.x + u * c + v * s, o.z - u * s + v * c, SOLID);
      if (!o.landmarkId || /^block_/.test(o.landmarkId)) near.push([o.x, o.z, o.h]);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i + .5, z = Z0 + j + .5; if (i < 5 || j < 5 || i > nx - 6 || j > nz - 6 || W.isWater?.(x, z) || W.isWater?.(x + 2, z) || W.isWater?.(x - 2, z) || W.isWater?.(x, z + 2) || W.isWater?.(x, z - 2)) G[j * nx + i] = SOLID; }
    // how far each free cell is from anything
    const dist = () => { const Dd = new Float32Array(nx * nz); for (let k = 0; k < G.length; k++) Dd[k] = G[k] ? 0 : 1e6; const f = (k, m, d) => { if (Dd[m] + d < Dd[k]) Dd[k] = Dd[m] + d; }; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; f(k, k - 1, 1); f(k, k - nx, 1); f(k, k - nx - 1, 1.414); f(k, k - nx + 1, 1.414); } for (let j = nz - 2; j > 0; j--) for (let i = nx - 2; i > 0; i--) { const k = j * nx + i; f(k, k + 1, 1); f(k, k + nx, 1); f(k, k + nx + 1, 1.414); f(k, k + nx - 1, 1.414); } return Dd; };
    const regions = (Dd, min) => { const seen = new Uint8Array(nx * nz), out = []; for (let k = 0; k < Dd.length; k++) { if (seen[k] || Dd[k] < min) continue; const st = [k], cells = []; seen[k] = 1; while (st.length) { const c = st.pop(); cells.push(c); for (const n of [c + 1, c - 1, c + nx, c - nx]) if (n >= 0 && n < Dd.length && !seen[n] && Dd[n] >= min) { seen[n] = 1; st.push(n); } } out.push(cells); } return out; };
    const at = (k) => [X0 + (k % nx) + .5, Z0 + Math.floor(k / nx) + .5];
    const segs = roads.flatMap((r) => r.points.slice(1).map((p, i) => [r.points[i], p])).filter(([a, c]) => Math.hypot(a[0] - c[0], a[1] - c[1]) > 4);
    const facing = (x, z, reach = 60) => { const H = new Float32Array(90); for (const [a, c] of segs) { const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, d = Math.hypot(mx - x, mz - z), l = Math.hypot(a[0] - c[0], a[1] - c[1]); if (d > reach + l / 2) continue; const t = ((Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / Math.PI) % 90 + 90) % 90; H[Math.floor(t)] += Math.min(l, 60) / (12 + d); } let best = 0, bv = -1; for (let i = 0; i < 90; i++) { const v = H[i] * 2 + H[(i + 1) % 90] + H[(i + 89) % 90]; if (v > bv) { bv = v; best = i; } } return bv > 0 ? (best + .5) * Math.PI / 180 : null; };
    const free = (x, z) => { const k = cell(x, z); return k >= 0 && G[k] === FREE; };
    const out = { roads: [], buildings: [], parks: [], trees: [] };
    // ---- streets across the large ones ----
    let Dd = dist(); const before = regions(Dd, 2).reduce((s, c) => s + c.length, 0);
    for (const cells of regions(Dd, 4)) {
      let far = 0, sx = 0, sz = 0; for (const k of cells) { far = Math.max(far, Dd[k]); const [x, z] = at(k); sx += x; sz += z; }
      if (far < 12) continue;
      sx /= cells.length; sz /= cells.length;
      const th = facing(sx, sz, 90) ?? 0, c = Math.cos(th), s = Math.sin(th), HALF = 2.25 + 1.2;
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const k of cells) { const [x, z] = at(k), u = (x - sx) * c + (z - sz) * s, v = -(x - sx) * s + (z - sz) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const world = (u, v) => [sx + u * c - v * s, sz + u * s + v * c];
      const street = (fixed, lo, hi, alongU) => {
        const ok = (t) => { for (let w = -HALF; w <= HALF; w += .7) if (!free(...(alongU ? world(t, fixed + w) : world(fixed + w, t)))) return false; return true; };
        const mid = (t) => (alongU ? world(t, fixed) : world(fixed, t));
        let run = null; const done = (a, e) => {
          if (e - a < 15) return;
          // on to the road it meets, if there is one within a few units
          for (const way of [-1, 1]) for (let d = 1; d <= 9; d++) { const t = way < 0 ? a - d : e + d, [x, z] = mid(t), k = cell(x, z); if (k < 0 || G[k] === SOLID) break; if (G[k] === ROAD) { if (way < 0) a -= d + 2; else e += d + 2; break; } }
          const p = [mid(a), mid(e)].map(([x, z]) => [+x.toFixed(1), +z.toFixed(1)]); out.roads.push(p); segs.push(p); line(p, HALF, ROAD);
        };
        for (let t = lo - 6; t <= hi + 6; t++) { if (ok(t)) { if (run === null) run = t; } else if (run !== null) { done(run, t - 1); run = null; } } if (run !== null) done(run, hi + 6);
      };
      const nu = Math.max(1, Math.round((u1 - u0) / 38)), nv = Math.max(1, Math.round((v1 - v0) / 26));
      for (let i = 1; i < nv; i++) street(v0 + (v1 - v0) * i / nv, u0, u1, true);
      for (let i = 1; i < nu; i++) street(u0 + (u1 - u0) * i / nu, v0, v1, false);
    }
    // ---- what stands on the blocks ----
    Dd = dist(); let n = 0, id = 0; const SIZES = [[20, 13], [15, 10], [12, 9], [10, 8], [8.5, 7.5], [7, 6.5], [5.5, 5.5], [5.5, 4.2], [4, 4]];
    for (const cells of regions(Dd, 1.8).sort((a, c) => c.length - a.length)) {
      if (cells.length < 6) continue;
      let sx = 0, sz = 0; for (const k of cells) { const [x, z] = at(k); sx += x; sz += z; } sx /= cells.length; sz /= cells.length;
      const th = facing(sx, sz) ?? 0, c = Math.cos(th), s = Math.sin(th), order = cells.map((k) => [Dd[k] + rnd() * .8, k]).sort((a, e) => a[0] - e[0]).map((e) => e[1]);
      const hs = near.map(([x, z, h]) => [Math.hypot(x - sx, z - sz), h]).filter((e) => e[0] < 90 && e[1] < 26).sort((a, e) => a[0] - e[0]).slice(0, 16).map((e) => e[1]).sort((a, e) => a - e), typical = hs.length ? hs[hs.length >> 1] : 3.2;
      const fits = (x, z, w, d) => { for (let u = -w / 2; u <= w / 2 + .01; u += Math.min(1, w / 6)) for (let v = -d / 2; v <= d / 2 + .01; v += Math.min(1, d / 6)) if (!free(x + u * c - v * s, z + u * s + v * c)) return false; return true; };
      let greens = 0;
      for (const [w0, d0] of SIZES) for (const k of order) {
        if (G[k] !== FREE) continue;
        const [x, z] = at(k), turn = rnd() < .5; const [w, d] = turn ? [d0, w0] : [w0, d0];
        const pick = fits(x, z, w, d) ? [w, d] : fits(x, z, d, w) ? [d, w] : null; if (!pick) continue;
        const [pw, pd] = pick, A = pw * pd, poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => [+(x + a * pw / 2 * c - e * pd / 2 * s).toFixed(1), +(z + a * pw / 2 * s + e * pd / 2 * c).toFixed(1)]), roll = rnd();
        const lot = A > 140 ? .27 : A > 85 ? .14 : 0, green = A > 140 ? .48 : A > 85 ? .27 : A > 45 ? .13 : .22;
        for (let u = -pw / 2 - .4; u <= pw / 2 + .4; u += .5) for (let v = -pd / 2 - .4; v <= pd / 2 + .4; v += .5) put(x + u * c - v * s, z + u * s + v * c, EDGE);
        const inKeep = keep.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
        if (!inKeep && roll < lot) out.parks.push({ k: 'lot', poly });
        else if (inKeep || roll < green || n >= cap) { out.parks.push({ k: 'green', poly }); greens++; for (let t = 0, m = Math.max(1, Math.round(A / 13)); t < m; t++) { const u = (rnd() - .5) * (pw - 1.6), v = (rnd() - .5) * (pd - 1.6); out.trees.push([+(x + u * c - v * s).toFixed(1), +(z + u * s + v * c).toFixed(1)]); } }
        else {
          const h = A > 140 ? 2.4 + rnd() * 1.4 : Math.max(2, Math.min(9.5, typical * (.7 + rnd() * .75)));
          out.buildings.push({ x: +x.toFixed(1), z: +z.toFixed(1), rot: +(-th).toFixed(3), w: +pw.toFixed(1), d: +pd.toFixed(1), h: +h.toFixed(1), poly }); n++;
        }
        id++;
      }
    }
    const after = regions(dist(), 2).reduce((s2, c2) => s2 + c2.length, 0);
    return { out, before, after };
  }, { roads: L.roads, parks: L.parks, lines, landmarks: (L.landmarks || []).filter((o) => o.kind !== 'district' && ['A', 'B'].includes(o.tier)), level, cap: CAP[level] || 100, green: GREEN[level] || [] });
  const { out } = r, zoneOf = (x, z) => { let best = null, bd = 1e9; for (const o of L.buildings) { if (o.cx === undefined || o.landmark) continue; const d = (o.cx - x) ** 2 + (o.cz - z) ** 2; if (d < bd) { bd = d; best = o; } } return best || {}; };
  L.buildings.push(...out.buildings.map((o, i) => { const z = zoneOf(o.x, o.z), xs = o.poly.map((p) => p[0]), zs = o.poly.map((p) => p[1]); return { id: `fill_b${i}`, footprint: o.poly, cx: o.x, cz: o.z, rot: o.rot, w: o.w, d: o.d, height: o.h, levels: Math.max(1, Math.round(o.h / 0.68)), landmark: null, name: '', heightSource: 'infill', src: 'infill', aabb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], ...(z.frontage ? { frontage: 'street' } : {}), ...(z.zone ? { zone: z.zone } : {}), ...(z.era ? { era: z.era, year: z.year } : {}) }; }));
  L.roads.push(...out.roads.map((p, i) => ({ id: `fill_r${i}`, name: '', class: 'minor', expressway: false, width: 4.5, points: p, src: 'infill' })));
  const TREES = { nyc: 'lawn', dc: 'lawn', seattle: 'lawn' };
  L.parks.push(...out.parks.map((p, i) => ({ id: `fill_p${i}`, name: '', kind: p.k === 'lot' ? 'plaza' : level === 'chicago' ? 'lawn' : TREES[level] || 'garden', polygon: p.poly, surface: p.k === 'lot' ? 'parking' : level === 'chicago' ? 'grass' : 'trees', src: 'landuse_fill' })));
  fs.writeFileSync(file, JSON.stringify(L));
  if (T) { T.trees.push(...out.trees.map(([x, z]) => [x, z, 'park', 0, 1])); fs.writeFileSync(treeFile, JSON.stringify(T)); }
  console.log(`X ${level}: bare ${r.before} -> ${r.after} u2; ${out.buildings.length} buildings, ${out.roads.length} streets, ${out.parks.filter((p) => p.k === 'lot').length} car parks, ${out.parks.filter((p) => p.k === 'green').length} gardens, ${out.trees.length} trees`);
};
