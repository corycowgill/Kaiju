// Seattle's shop fronts (assets/levels/seattle_fronts.json: tools/build_seattle_fronts.py; the names from OpenStreetMap, ODbL 1.0), each
// quarter's in its own dress: stone piers and gold letters in Pioneer Square, red and green boards and awnings in the International
// District, black frames and bright boards in Belltown, big panes under steel in South Lake Union, cream brick and garage glass on
// Capitol Hill. The names are painted on one sheet. A front falls on its face into the street when its house goes, or when it is kicked in.
// Units: .2 u a metre (a front is as high as the people who use it: scale.js). +X east, -Z north.
import * as THREE from 'three';
import { drape } from '../groundStand.js';
import { isMobile } from '../quality.js';
import { Skin, skin, METAL, GLOW } from './seattleKit.js';
import { hash } from './seattleParkKit.js';

const H = 1.14, DOOR = 0.8, W = 2048, ROW = 40; // (u; px)
const SERIF = 'Georgia, "Times New Roman", serif', SANS = 'Arial, Helvetica, sans-serif', FAT = 'Impact, "Arial Black", sans-serif';
// quarter: [wall stuffs, frames, boards [ground, letters], fonts, awnings (null: none), canopy of steel, panes]
const DRESS = {
  pioneer: [['sand', 'brick', 'terra', 'brown'], [0x23332c, 0x2a2624, 0x4a1f1c], [['#1d2a24', '#e0b858'], ['#2a1c18', '#e6c878'], ['#4a1a18', '#f0dcae'], ['#e6dcc4', '#3a2a22']], [SERIF], [0x2f4a3a, 0x6a221e, 0x2c3440, null, null], 0, ['tall', 'shop', 'sash']],
  id: [['buff', 'brown', 'brick', 'cream'], [0x7a1c18, 0x24503c, 0x3a2a22], [['#b3201c', '#ffe08a'], ['#1f5a3c', '#fff2c8'], ['#f0c430', '#a01a16'], ['#f6efe0', '#b3201c'], ['#22355e', '#ffe9a8']], [FAT, SANS, SERIF], [0xb3261e, 0x1f6a48, 0xd8a428, 0xa8322a, null], 0, ['shop', 'shop', 'door']],
  belltown: [['brown', 'brick', 'ribD', 'cream', 'gran'], [0x1c1e20, 0x2a2a2c, 0x3a2620], [['#17181a', '#f4f0e6'], ['#e8542a', '#fff6e8'], ['#1c4a5e', '#f6e8c4'], ['#f2ecdc', '#1d1d1f'], ['#5a2350', '#ffd6e6']], [SANS, FAT, SERIF], [0x1f2226, 0x7a2320, 0x2a4a5a, null], 0, ['shop', 'factory', 'tall']],
  market: [['clapC', 'mint', 'cream'], [0x2f6b52, 0x8a2a22], [['#f4ecd6', '#a32018'], ['#1f5a42', '#f6e6b4'], ['#a8201a', '#fff0d0']], [SERIF, FAT], [0x2f6b52, 0xb0302a, 0xe0b040], 0, ['shop', 'greenSash']],
  retail: [['lime', 'gran', 'terra'], [0x5a4a34, 0x2c2e30], [['#26282a', '#f2ead8'], ['#e9e4d8', '#2a2622'], ['#4a3a2a', '#ecd9a8']], [SERIF, SANS], [null, 0x23282c, 0x3f2a24], 1, ['shop', 'shop']],
  slu: [['ribD', 'white', 'brick', 'cwG'], [0x2f3437, 0x6a7074], [['#2a2f33', '#ffffff'], ['#ffffff', '#24292d'], ['#c84a2a', '#ffffff'], ['#1f5f74', '#ffffff']], [SANS], [null], 1, ['shop', 'tall', 'shop']],
  hill: [['cream', 'brick', 'white', 'buff'], [0x2a2c2e, 0x24503c, 0x5a2a20], [['#f4efe2', '#24282a'], ['#20262a', '#f0e6cc'], ['#2f6a6a', '#fdf4dc'], ['#d8a62a', '#2a2018']], [SANS, SERIF, FAT], [0x24503c, 0x23282c, null, null], 0, ['factory', 'shop', 'factory']],
  uptown: [['pale', 'brick', 'cream'], [0x3a3a38, 0x2f4a5a], [['#2f4a5a', '#fbf4e0'], ['#f4ecd8', '#5a2a22'], ['#3a5a36', '#f8efce']], [SERIF, SANS], [0x2f5a7a, 0x7a2a26, 0x3a6a48, null], 0, ['shop', 'sashDk', 'shop']],
  sodo: [['ribG', 'brick', 'conc'], [0x44494c, 0x8a3a24], [['#e4e2da', '#24405e'], ['#24405e', '#f4f0e2'], ['#8a2a20', '#f4ead0']], [FAT, SANS], [null], 0, ['roll', 'factory']],
};
DRESS.denny = DRESS.slu; DRESS.core = DRESS.retail; DRESS.stadium = DRESS.sodo; DRESS.port = DRESS.sodo; DRESS.center = DRESS.uptown; DRESS.waterfront = DRESS.market;
const pick = (l, k) => l[Math.floor(k * 0.9999 * l.length)];

/** The sheet with all the names: name|board -> [u0, v0, u1, v1, long: how many times as wide as high]. */
function paint(rows) {
  const q = isMobile ? 0.5 : 1, c = document.createElement('canvas'), g = c.getContext('2d'), at = new Map(); let x = 0, y = 0;
  const jobs = rows.map(([name, [bg, fg], font, up]) => { const t = (up ? name.toUpperCase() : name).slice(0, 30); g.font = `bold ${ROW * 0.66}px ${font}`; const w = Math.min(520, Math.ceil(g.measureText(t).width) + 26); if (x + w > W) { x = 0; y += ROW; } const j = { k: name + bg, t, w, x, y, bg, fg, font }; x += w; return j; });
  const High = Math.min(4096, 2 ** Math.ceil(Math.log2(y + ROW))), s = Math.min(1, High / (y + ROW)); c.width = W * q; c.height = High * q; g.scale(q, q * s); g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const j of jobs) { g.fillStyle = j.bg; g.fillRect(j.x, j.y, j.w, ROW); g.strokeStyle = j.fg; g.globalAlpha = 0.5; g.lineWidth = 1.6; g.strokeRect(j.x + 3, j.y + 3, j.w - 6, ROW - 6); g.globalAlpha = 1; g.fillStyle = j.fg; g.font = `bold ${ROW * 0.66}px ${j.font}`; g.fillText(j.t, j.x + j.w / 2, j.y + ROW * 0.53, j.w - 18); at.set(j.k, [(j.x + 0.8) / W, 1 - (j.y + ROW - 0.8) * s / High, (j.x + j.w - 0.8) / W, 1 - (j.y + 0.8) * s / High, j.w / ROW]); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const orm = new THREE.DataTexture(new Uint8Array([0, 150, 0, 255]), 1, 1); orm.needsUpdate = true; // (the maps the buildings' sheet has too: one program for both)
  return { at, mat: new THREE.MeshStandardMaterial({ name: 'seattle shop signs', map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 }) };
}

export function hangFronts({ scene, world, animators, buildings, lite, data }) {
  const known = new Map(); for (const b of buildings) known.set((b.landmarkId || b.layoutId || '') + ':' + Math.round(b.x) + ':' + Math.round(b.z), b);
  const list = data.fronts.filter((f, i) => !lite || (f[6] && i % 2)).map(([x, z, ry, w, h, kind, name, back, id, bx, bz]) => ({ x, z, ry, w, q: data.hoods[h], kind: data.kinds[kind], name, back, k: hash(x, z), b: known.get(id + ':' + Math.round(bx) + ':' + Math.round(bz)) })).filter((f) => f.b);
  for (const f of list) if (f.name) { const D = DRESS[f.q]; f.board = pick(D[2], f.k * 7 % 1); f.font = pick(D[3], f.k * 13 % 1); }
  const { at, mat } = paint([...new Map(list.filter((f) => f.name).map((f) => [f.name + f.board[0], [f.name, f.board, f.font, f.k * 17 % 1 < 0.6]])).values()]);
  const cells = new Map(); for (const f of list) { const k = Math.floor((f.x + 300) / 200) * 16 + Math.floor((f.z + 450) / 180); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); }
  const seats = [], parts = []; // (every front: its house, and its run of vertices in the two meshes of its cell)
  for (const L of cells.values()) {
    const a = new Skin(lite), P = [], N = [], U = [], I = [];
    for (const f of L) {
      const c = Math.cos(f.ry), s = Math.sin(f.ry), v0 = a.a.pos.length / 3, s0 = P.length / 3, D = DRESS[f.q], w = f.w * 0.96, k = f.k, frame = pick(D[1], k * 3 % 1), stuff = pick(D[0], k * 5 % 1), aw = f.kind || k > 0.5 ? pick(D[4], k * 11 % 1) : null, deep = 0.1 + f.back;
      const sign = (uv, sw, sh, x, y, z, ry) => { const C = Math.cos(ry), S = Math.sin(ry), n = P.length / 3; for (const [u, t] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { const X = x + u * sw * C, Z = z - u * sw * S; P.push(f.x + X * c + Z * s, y + t * sh, f.z - X * s + Z * c); N.push(S * c + C * s, 0, C * c - S * s); U.push(u < 0 ? uv[0] : uv[2], t ? uv[3] : uv[1]); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      a.at(f.x, 0.02, f.z, f.ry, () => {
        const Z = 0.1; // (the front's face)
        a.box(stuff, w, H, deep, 0, 0, Z - deep / 2, 0, 0x8d897e); a.box(frame, w + 0.04, 0.05, 0.09, 0, H - 0.03, Z);
        for (const e of [-1, 1]) a.box(frame, 0.075, H - 0.26, 0.06, e * (w / 2 - 0.04), 0, Z + 0.01);
        const dw = Math.min(0.36, w * 0.34), side = k < 0.5 ? -1 : 1, dx = f.q === 'sodo' ? 0 : side * (w / 2 - 0.12 - dw / 2), pane = pick(D[6], k * 19 % 1), pw = w - dw - 0.34, px = -side * (dw / 2 + 0.03);
        if (pane === 'roll') a.pane('roll', w * 0.7, DOOR, 0, 0.01, Z + 0.004); else {
          a.pane(k * 23 % 1 < 0.3 ? 'wood' : 'door', dw, DOOR, dx, 0.01, Z + 0.004); a.box(frame, pw + 0.05, 0.14, 0.04, px, 0.02, Z + 0.005);
          const n = Math.max(1, Math.round(pw / 0.62)); for (let i = 0; i < n; i++) a.pane(pane, pw / n - 0.035, DOOR - 0.18, px + (i - (n - 1) / 2) * pw / n, 0.17, Z + 0.006);
        }
        const uv = f.name && at.get(f.name + f.board[0]), sh = uv ? Math.min(0.21, w * 0.9 / uv[4]) : 0; // (the board with the name; an awning or a canopy hangs under it, not over it)
        if (aw != null) { const y = uv ? H - 0.28 - sh : DOOR + 0.1, o = 0.36, q = w * 0.46; a.quad(aw, [-q, y - 0.13, Z + o], [q, y - 0.13, Z + o], [q, y + 0.06, Z], [-q, y + 0.06, Z]).quad(aw, [q, y - 0.13, Z + o], [-q, y - 0.13, Z + o], [-q, y + 0.055, Z], [q, y + 0.055, Z]).both(aw, [-q, y - 0.2, Z + o], [q, y - 0.2, Z + o], [q, y - 0.13, Z + o], [-q, y - 0.13, Z + o]); for (const e of [-1, 1]) a.both(aw, [e * q, y - 0.13, Z], [e * q, y - 0.13, Z + o], [e * q, y + 0.06, Z], [e * q, y + 0.06, Z]); }
        else if (D[5]) { const y = uv ? H - 0.25 - sh : DOOR + 0.06; a.box(METAL + 0x4a5054, w * 0.96, 0.035, 0.42, 0, y, Z + 0.2); for (const e of [-1, 1]) a.limb(METAL + 0x70777c, [e * w * 0.4, y + 0.03, Z + 0.38], [e * w * 0.4, H - 0.05, Z], 0.008, 0.008, 3); }
        if (f.name) {
          const sw = sh * uv[4]; a.box(frame, sw + 0.05, sh + 0.04, 0.03, 0, H - 0.2 - sh / 2, Z + 0.015); sign(uv, sw, sh, 0, H - 0.18 - sh / 2, Z + 0.034, 0);
          if (uv[4] < 7 && k * 29 % 1 < 0.72) { // (a board out over the pavement, read by who walks along it)
            const bw = Math.min(0.62, 0.17 * uv[4]), bh = bw / uv[4], x = -side * (w / 2 - 0.06), y = H + 0.02; a.box(METAL + 0x2c3032, 0.02, 0.02, bw + 0.1, x, y + bh + 0.03, Z + bw / 2 + 0.03).box(frame, 0.03, bh + 0.03, bw + 0.03, x, y - 0.015, Z + bw / 2 + 0.06);
            for (const e of [-1, 1]) sign(uv, bw, bh, x + e * 0.018, y, Z + bw / 2 + 0.06, e * Math.PI / 2);
            if (f.kind === 'bar' || f.q === 'id') a.box(GLOW + pick([0xff5a4a, 0x5ad0ff, 0xffc04a, 0x7aff9a], k * 31 % 1), 0.036, 0.016, bw + 0.03, x, y - 0.035, Z + bw / 2 + 0.06);
          }
        }
        if (f.kind === 'cafe' || (f.kind === 'food' && k < 0.4)) for (const e of k < 0.2 ? [-1, 1] : [-side]) { const X = e * w * 0.27; a.cyl(0xb8b2a4, 0.13, 0.13, 0.02, 7, X, 0.27, 0.5).limb(METAL + 0x3a4045, [X, 0, 0.5], [X, 0.27, 0.5], 0.014, 0.014, 3); for (const t of [-1, 1]) { if (k * 53 % 1 < 0.62 + t * 0.2) seats.push([f.x + (X + t * 0.21) * c + 0.5 * s, f.z - (X + t * 0.21) * s + 0.5 * c, f.ry - t * Math.PI / 2]); a.box(aw || frame, 0.13, 0.15, 0.13, X + t * 0.23, 0, 0.5).box(aw || frame, 0.025, 0.17, 0.13, X + t * 0.29, 0.15, 0.5); } }
      });
      parts.push({ b: f.b, x: f.x, z: f.z, s, c, down: false, runs: [[0, v0, a.a.pos.length / 3], [1, s0, P.length / 3]], cell: null, L });
    }
    const m = a.build().children[0]; m.castShadow = !lite;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const q = new THREE.Mesh(g, mat); q.receiveShadow = true; const pair = [m, q];
    for (const o of pair) { o.name = 'shop fronts'; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); }
    for (const p of parts) if (p.L === L) { p.cell = pair; p.L = null; }
  }
  /** On its face, out into the street. */
  const fell = (p) => {
    p.down = true;
    for (const [i, a, b] of p.runs) { if (b <= a) continue; const at = p.cell[i].geometry.attributes.position, A = at.array; for (let v = a * 3; v < b * 3; v += 3) { const X = A[v] - p.x, Z = A[v + 2] - p.z, y = A[v + 1], o = X * p.s + Z * p.c, u = X * p.c - Z * p.s; A[v] = p.x + u * p.c + (y * 0.94 + 0.1) * p.s; A[v + 2] = p.z - u * p.s + (y * 0.94 + 0.1) * p.c; A[v + 1] = 0.06 + Math.max(0, 0.45 - o) * 0.18 + (i ? 0.02 : 0) + Math.abs(u) * 0.03; } at.addUpdateRange(a * 3, (b - a) * 3); at.needsUpdate = true; drape(at, a, b - a); }
  };
  let turn = 0;
  animators.push({ update() { for (let i = 0; i < 24 && parts.length; i++) { const p = parts[turn = (turn + 1) % parts.length]; if (!p.down && p.b.destroyed) fell(p); } } });
  world.fellHooks?.push((x, z, r) => { const R = (r + 0.7) ** 2; for (const p of parts) if (!p.down && (p.x - x) ** 2 + (p.z - z) ** 2 < R) fell(p); });
  return { seats, fronts: list.length, named: list.filter((f) => f.name).length };
}
