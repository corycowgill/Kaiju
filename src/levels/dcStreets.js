// What stands on Washington's pavements (assets/levels/dc_streets.json, made by tools/build_dc_streets.py from the District's lists and
// OpenStreetMap): the lamps by their kinds, the Metro's pylons, bus flags and glass shelters, the red bikes, hydrants, post boxes, newspaper
// boxes, bins, kiosks, planters, the streets' names. Each kind one instanced draw; under a foot or a blast they tip over (propFall.js).
// Units: .2 u a metre along the ground, these things .36, as the people and the cars. A thing's +z looks at the street. +X east, -Z north.
import { thing, lampAt, THINGS } from './dcParks.js';
import { Mason, smooth, words } from './dcMason.js';
import { tube, IRON, STEEL } from './dcSites.js';

const POST = 0x1f2624, GLOBE = 0xf4eedc, SANS = '700 %px "Helvetica Neue", Arial, sans-serif';
/** A fluted post with its foot and neck, h high. */
const post = (m, h, r = 0.034) => m.lathe(POST, m.far ? [[0.085, 0], [r, 0.2], [r * 0.7, h]] : [[0.095, 0], [0.095, 0.05], [0.066, 0.09], [0.06, 0.19], [r, 0.26], [r * 0.8, h]], m.far ? 5 : 6);
/** The Washington globe: an egg of milk glass on a cup, a point on top. */
const globe = (m, x, y, k = 1) => m.lathe(POST, [[0.026 * k, y - 0.05 * k], [0.052 * k, y + 0.015 * k]], 5, x, 0).lathe(GLOBE, [[0.048 * k, y + 0.01 * k], [0.082 * k, y + 0.08 * k], [0.076 * k, y + 0.14 * k], [0.03 * k, y + 0.205 * k]], m.far ? 5 : 8, x, 0).lathe(POST, [[0.032 * k, y + 0.2 * k], [0.001, y + 0.27 * k]], 5, x, 0);
const BLUE = 0x24457c;
const MAKE = {
  // two globes on a scrolled arm, twenty feet up: Pennsylvania Avenue's and the Mall's
  twin: (m) => { post(m, 1.72); for (const s of [-1, 1]) { tube(m, POST, m.far ? [[0, 1.6, 0], [s * 0.24, 1.66, 0]] : [[0, 1.52, 0], [s * 0.17, 1.59, 0], [s * 0.24, 1.72, 0]], 0.014, 3); if (!m.far) tube(m, POST, [[0, 1.67, 0], [s * 0.19, 1.63, 0]], 0.009, 3); globe(m, s * 0.24, 1.74, 1.05); } m.lathe(POST, [[0.03, 1.71], [0.001, 1.88]], 5); },
  // the tall ones of the wide streets: a pendant on a bracket over the lanes
  arm: (m) => { post(m, 2.7, 0.042); tube(m, POST, m.far ? [[0, 2.62, 0], [0, 2.72, 0.75]] : [[0, 2.45, 0], [0, 2.7, 0.14], [0, 2.8, 0.42], [0, 2.76, 0.72]], 0.016, 3); if (!m.far) tube(m, POST, [[0, 2.68, 0], [0, 2.62, 0.2], [0, 2.77, 0.36]], 0.009, 3); m.lathe(POST, [[0.02, 2.76], [0.05, 2.7], [0.12, 2.64], [0.12, 2.62]], m.far ? 5 : 7, 0, 0.72).lathe(GLOBE, [[0.001, 2.55], [0.07, 2.58], [0.095, 2.63]], m.far ? 5 : 7, 0, 0.72); },
  // a bus stop's flag
  stop: (m) => { m.box(STEEL, 0.026, 1.06, 0.026, 0, 0, 0, 'b'); const f = words('METROBUS\n', '#f4f4f0', '#1d3f77', { h: 64, w: 64, font: SANS, size: 0.62, draw: (g, W, H, u) => { g.fillStyle = u('#c4262e'); g.fillRect(0, 0, W, 8); g.fillStyle = u('#f0f0ea'); g.fillRect(0, 34, W, 30); g.fillStyle = u('#33383c'); for (let y = 40; y < 60; y += 7) for (let x = 6; x < W - 16; x += 26) g.fillRect(x, y, 19, 3); } }); m.box(0xe8e8e2, 0.018, 0.34, 0.26, 0, 0.72, 0.15, ''); m.at(0, 0, Math.PI / 2, () => m.pic(f, [-0.275, 0.011], [-0.025, 0.011], 0.73, 1.05)).at(0, 0, -Math.PI / 2, () => m.pic(f, [0.025, 0.011], [0.275, 0.011], 0.73, 1.05)); },
  // glass and dark steel, a bench, a poster in the end wall
  shelter: (m) => {
    const L = 1.6, D = 0.44, H = 0.98, F = 0x2b3033; m.box(0x8d8b85, L + 0.06, 0.02, D + 0.1, 0, 0, 0, 'b');
    for (const x of [-L / 2, -L / 6, L / 6, L / 2]) { m.box(F, 0.036, H, 0.036, x, 0, -D / 2, 'b'); if (Math.abs(x) > L / 3) m.box(F, 0.036, H, 0.036, x, 0, D / 2 - 0.06, 'b'); if (!m.far) tube(m, F, [[x, H, -D / 2], [x, H + 0.1, -0.04], [x, H + 0.08, D / 2 + 0.12]], 0.016, 4); }
    for (const y of [0.13, 0.52, 0.93]) m.box(F, L, 0.022, 0.022, 0, y, -D / 2, 'ew'); for (const x of [-L / 3, 0, L / 3]) m.quad(0x9db4ba, [x - L / 6 + 0.1, 0.15, -D / 2], [x + L / 6 - 0.1, 0.15, -D / 2], [x + L / 6 - 0.1, 0.24, -D / 2], [x - L / 6 + 0.1, 0.24, -D / 2]).quad(0x9db4ba, [x + L / 6 - 0.1, 0.15, -D / 2 - 0.004], [x - L / 6 + 0.1, 0.15, -D / 2 - 0.004], [x - L / 6 + 0.1, 0.24, -D / 2 - 0.004], [x + L / 6 - 0.1, 0.24, -D / 2 - 0.004]);
    const Z = [-D / 2 - 0.06, -0.04, D / 2 + 0.14], Y = [H, H + 0.11, H + 0.09]; for (const i of [0, 1]) m.quad(0x7f989f, [-L / 2 - 0.06, Y[i + 1], Z[i + 1]], [L / 2 + 0.06, Y[i + 1], Z[i + 1]], [L / 2 + 0.06, Y[i], Z[i]], [-L / 2 - 0.06, Y[i], Z[i]]).quad(0x5e7178, [-L / 2 - 0.06, Y[i] - 0.014, Z[i]], [L / 2 + 0.06, Y[i] - 0.014, Z[i]], [L / 2 + 0.06, Y[i + 1] - 0.014, Z[i + 1]], [-L / 2 - 0.06, Y[i + 1] - 0.014, Z[i + 1]]); m.box(F, L + 0.14, 0.05, 0.026, 0, H + 0.05, D / 2 + 0.14);
    m.box(0x6b4f38, L * 0.62, 0.024, 0.13, -0.2, 0.17, -D / 2 + 0.12); for (const x of [-0.6, 0.2]) m.box(F, 0.03, 0.17, 0.1, x, 0, -D / 2 + 0.12, 'tb');
    const ad = words('CHERRY\nBLOSSOMS', '#b03a62', '#f7d9e2', { h: 128, w: 92, font: '700 %px Georgia, serif', size: 0.3, draw: (g, W, h, u) => { for (let i = 0; i < 90; i++) { g.fillStyle = u(['#f29ab8', '#ffffff', '#e8739c'][i % 3]); g.beginPath(); g.arc((i * 37) % W, i % 2 ? (i * 23) % 34 : h - (i * 23) % 34, 4, 0, 7); g.fill(); } } });
    m.box(F, 0.06, 0.8, D * 0.9, L / 2 + 0.02, 0.12, -0.02); for (const s of [-1, 1]) m.at(L / 2 + 0.02, -0.02, s * Math.PI / 2, () => m.pic(ad, [-D * 0.38, 0.034], [D * 0.38, 0.034], 0.17, 0.87));
  },
  // a dock of six for the red bikes, five of them in; the map and the pay post at its end
  bikes: (m) => {
    m.box(0x4a4e50, 1.5, 0.014, 0.16, 0, 0, -0.26, 'b');
    for (let i = 0; i < 6; i++) {
      const x = -0.68 + i * 0.255; m.box(0x8f9698, 0.05, 0.27, 0.06, x, 0, -0.27, 'b').box(0xb0202c, 0.052, 0.05, 0.062, x, 0.2, -0.27, 'tb'); if (i === 3) continue;
      const R = 0.108, C = 0xb8202c, w0 = -0.17, w1 = 0.2, n = m.far ? 6 : 9; // (its front wheel in the dock)
      for (const z of [w0, w1]) { for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, p = (q, r) => [x, R + 0.014 + Math.sin(q) * r, z + Math.cos(q) * r]; for (const e of [-0.008, 0.008]) { const o = (v) => [v[0] + e, v[1], v[2]], A = [o(p(a, R)), o(p(b, R)), o(p(b, R - 0.02)), o(p(a, R - 0.02))]; if (e < 0) m.quad(0x17191a, ...A); else m.quad(0x17191a, A[1], A[0], A[3], A[2]); } m.quad(0x17191a, [x - 0.008, p(b, R)[1], p(b, R)[2]], [x + 0.008, p(b, R)[1], p(b, R)[2]], [x + 0.008, p(a, R)[1], p(a, R)[2]], [x - 0.008, p(a, R)[1], p(a, R)[2]]); } if (!m.far) for (const a of [0.4, 1.97]) m.quad(0x9aa0a2, [x, R + 0.014 + Math.sin(a) * 0.09, z + Math.cos(a) * 0.09], [x, R + 0.02 + Math.sin(a) * 0.09, z + Math.cos(a) * 0.09], [x, R + 0.02 - Math.sin(a) * 0.09, z - Math.cos(a) * 0.09], [x, R + 0.014 - Math.sin(a) * 0.09, z - Math.cos(a) * 0.09]); }
      tube(m, C, [[x, 0.122, w0], [x, 0.36, w0 + 0.05]], 0.013, 3); tube(m, C, [[x, 0.27, w0 + 0.03], [x, 0.13, 0.03], [x, 0.122, w1]], [0.021, 0.019, 0.013], 3); tube(m, C, [[x, 0.13, 0.03], [x, 0.34, 0.09]], 0.013, 3); m.box(0x1c1e20, 0.05, 0.022, 0.09, x, 0.34, 0.1).box(0x1c1e20, 0.17, 0.012, 0.014, x, 0.36, w0 + 0.05); if (!m.far) m.box(0x2a2d30, 0.09, 0.07, 0.07, x, 0.28, w0 - 0.03, 't').box(C, 0.02, 0.05, 0.13, x, 0.21, w1, 'b');
    }
    m.box(0x3c4144, 0.12, 0.62, 0.06, 0.78, 0, -0.24, 'b'); const g = words('CAPITAL\nBIKESHARE', '#ffffff', '#b8202c', { h: 40, font: SANS }); m.pic(g, [0.725, -0.209], [0.835, -0.209], 0.5, 0.6).wall(0xdfe6dc, [0.73, -0.209], [0.83, -0.209], 0.2, 0.46);
  },
  hydrant: (m) => { const S = 0xb9bcba, G = 0x2f7a4a, n = m.far ? 5 : 7; m.lathe(S, [[0.06, 0], [0.042, 0.025], [0.038, 0.17], [0.05, 0.18]], n).lathe(G, [[0.052, 0.18], [0.046, 0.23], [0.014, 0.255], [0.012, 0.275]], n); if (!m.far) for (const s of [-1, 1]) tube(m, G, [[s * 0.03, 0.14, 0], [s * 0.066, 0.14, 0]], 0.018, 4); tube(m, G, [[0, 0.13, 0.03], [0, 0.13, 0.072]], 0.026, 5); },
  post: (m) => { for (const s of [-1, 1]) for (const z of [-0.08, 0.08]) m.box(0x1c2f58, 0.02, 0.06, 0.02, s * 0.08, 0, z, 'tb'); m.box(BLUE, 0.21, 0.3, 0.21, 0, 0.05, 0); tube(m, BLUE, [[-0.105, 0.34, 0], [0.105, 0.34, 0]], 0.105, m.far ? 6 : 12); m.box(0x16264a, 0.17, 0.03, 0.02, 0, 0.36, 0.1); m.text(words('U.S. MAIL', '#f4f4f0', '#24457c', { font: SANS }), 0.05, 0, 0.24, 0.107, 0.19); m.wall(0xf0f0ec, [-0.06, 0.1065], [0.06, 0.1065], 0.13, 0.19); },
  papers: (m) => { [[0xd8b230, 0], [0x2a5a9c, 1], [0xa8262c, 2], [0x2f6a48, 3], [0x2b2d30, 4]].forEach(([c, i]) => { const x = -0.29 + i * 0.145, h = i % 2 ? 0.36 : 0.4; m.box(c, 0.13, h - 0.1, 0.12, x, 0.1, 0, 'b').box(0x2b2d30, 0.09, 0.1, 0.08, x, 0, 0, 'tb').wall(0x10151a, [x - 0.05, 0.061], [x + 0.05, 0.061], h - 0.15, h - 0.04).wall(0xe9e7df, [x - 0.042, 0.063], [x + 0.042, 0.063], h - 0.145, h - 0.075); m.quad(c, [x - 0.065, h, 0.06], [x + 0.065, h, 0.06], [x + 0.065, h + 0.03, -0.06], [x - 0.065, h + 0.03, -0.06]); }); },
  // the city's slatted iron bin, the blue one for paper beside it
  can: (m) => { const n = m.far ? 6 : 9; m.lathe(0x23292b, [[0.072, 0], [0.092, 0.27], [0.099, 0.275], [0.099, 0.295], [0.06, 0.31], [0.056, 0.29], [0.001, 0.29]], n, -0.1).lathe(0x24508c, [[0.08, 0], [0.088, 0.27], [0.092, 0.28], [0.03, 0.32], [0.001, 0.32]], n, 0.11); if (!m.far) for (let k = 0; k < 9; k++) { const a = (k + 0.5) * 0.6981, c = Math.cos(a), s = Math.sin(a), e = 0.012, o = 0.977; m.quad(0x4a5558, [-0.1 + c * 0.078 * o + s * e, 0.03, s * 0.078 * o - c * e], [-0.1 + c * 0.078 * o - s * e, 0.03, s * 0.078 * o + c * e], [-0.1 + c * 0.096 * o - s * e, 0.255, s * 0.096 * o + c * e], [-0.1 + c * 0.096 * o + s * e, 0.255, s * 0.096 * o - c * e]); } },
  kiosk: (m) => { m.box(0x565c5e, 0.1, 0.5, 0.08, 0, 0, 0, 'b').box(0x23569a, 0.11, 0.12, 0.09, 0, 0.5, 0).wall(0x9fb2a4, [-0.03, 0.042], [0.03, 0.042], 0.38, 0.45).wall(0x22282a, [-0.03, 0.042], [0.03, 0.042], 0.27, 0.34); const p = words('P', '#ffffff', '#23569a', { font: SANS, h: 40 }); for (const f of [0, Math.PI]) m.at(0, 0, f, () => m.text(p, 0.1, 0, 0.51, 0.046, 0.1)); },
  box: (m) => { m.box(0x8f9390, 0.24, 0.02, 0.18, 0, 0, 0, 'b').box(0xb4b8b6, 0.21, 0.44, 0.15, 0, 0.02, 0, 'b').box(0xa3a7a5, 0.23, 0.02, 0.17, 0, 0.46, 0).wall(0x9ba09e, [-0.085, 0.0765], [0.085, 0.0765], 0.06, 0.43).box(0x33383a, 0.02, 0.05, 0.012, 0.06, 0.25, 0.08); if (!m.far) for (let k = 0; k < 4; k++) m.wall(0x6d7270, [-0.05, 0.078], [0.05, 0.078], 0.1 + k * 0.02, 0.108 + k * 0.02); },
  planter: (m) => { const n = m.far ? 7 : 10; m.lathe('concrete', [[0.135, 0], [0.18, 0.2], [0.2, 0.21], [0.2, 0.24], [0.165, 0.24]], n).disc(0x4a3a2a, 0.17, n, 0, 0.21, 0); for (let k = 0; k < (m.far ? 5 : 10); k++) { const a = k * 2.4, r = 0.03 + (k % 4) * 0.035, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.27 + (k % 5) * 0.022; m.lathe(k % 2 ? 0x47682e : 0x5a7a36, [[0.062, 0.21], [0.04, h - 0.01], [0.001, h + 0.02]], 5, x, z); if (k % 3 === 0) m.lathe([0xc43a56, 0xe6b83a, 0xf0ece2][(k / 3) % 3], [[0.034, h], [0.001, h + 0.03]], 5, x, z); } },
  bollard: THINGS.bollard,
  // a steel plate that stands up out of a drive, striped; its two lamps
  wedge: (m) => { m.box(0x4a4e50, 0.98, 0.012, 0.62, 0, 0, 0, 'b').box(0x5a5f61, 0.86, 0.16, 0.02, 0, 0.01, 0.12, 'b'); m.quad(0x55595b, [-0.43, 0.165, 0.11], [0.43, 0.165, 0.11], [0.43, 0.014, -0.26], [-0.43, 0.014, -0.26]).pic('hazard', [-0.42, 0.132], [0.42, 0.132], 0.02, 0.165); for (const s of [-1, 1]) m.box(0xd8b230, 0.05, 0.34, 0.05, s * 0.5, 0, 0.1, 'b').box(s > 0 ? 0xc8281e : 0x2f9a52, 0.036, 0.06, 0.03, s * 0.5, 0.25, 0.13, 'n'); },
  // a boom across a drive, on its box
  boom: (m) => { m.box(0xd8b230, 0.13, 0.36, 0.13, -0.5, 0, 0, 'b'); for (let i = 0; i < 6; i++) m.box(i % 2 ? 0xc8281e : 0xf0eee6, 0.17, 0.036, 0.022, -0.36 + i * 0.17, 0.3, 0.08); m.box(0x4a4e50, 0.03, 0.29, 0.03, 0.62, 0, 0.08, 'b').box(0xc8281e, 0.1, 0.1, 0.012, 0.15, 0.26, 0.1); },
  // a guard's booth: white steel, dark glass on four sides, a flat roof, a lamp under it
  booth: (m) => { m.box(0x8d8b85, 0.56, 0.03, 0.56, 0, 0, 0, 'b').box(0xe4e2da, 0.44, 0.4, 0.44, 0, 0.03, 0, 'tb').box(0x1c2529, 0.42, 0.36, 0.42, 0, 0.43, 0, 'tb'); for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0xe4e2da, 0.035, 0.38, 0.035, x * 0.205, 0.42, z * 0.205, 'tb'); m.box(0xd4d2ca, 0.58, 0.05, 0.58, 0, 0.79, 0).box(0x9a9e9c, 0.16, 0.07, 0.14, 0.08, 0.84, -0.06, 'b').box(0x3a4448, 0.17, 0.62, 0.012, 0.08, 0.04, 0.222, 'n').box(0xfff0c8, 0.2, 0.012, 0.2, 0, 0.782, 0, 't'); },
  // the brown board with the visitors' map
  info: (m) => { for (const s of [-1, 1]) m.box(0x3a2c22, 0.03, 0.72, 0.03, s * 0.2, 0, 0, 'b'); m.box(0x4a3424, 0.46, 0.46, 0.03, 0, 0.26, 0); const f = words('', '#f4efe0', '#4a3424', { h: 128, w: 128, key: 'visitormap', font: SANS, draw: (g, W, H, u) => { g.fillStyle = u('#4a3424'); g.fillRect(0, 0, W, H); g.fillStyle = u('#e9e2cc'); g.fillRect(6, 24, W - 12, H - 30); g.fillStyle = u('#8db06c'); g.fillRect(12, 66, W - 24, 16); g.fillRect(56, 50, 14, 48); g.fillStyle = u('#86aec4'); g.beginPath(); g.moveTo(6, 90); g.quadraticCurveTo(30, 96, 44, H - 6); g.lineTo(6, H - 6); g.fill(); g.strokeStyle = u('#b8a888'); g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(8, 30 + i * 11); g.lineTo(W - 8, 30 + i * 11); g.moveTo(14 + i * 13, 26); g.lineTo(14 + i * 13, H - 8); g.stroke(); } g.fillStyle = u('#c8281e'); g.beginPath(); g.arc(70, 74, 4, 0, 7); g.fill(); g.fillStyle = '#f4efe0'; g.font = SANS.replace('%', 15); g.textAlign = 'center'; g.fillText('VISITOR MAP', W / 2, 14, W - 16); g.textAlign = 'left'; } });
    for (const t of [0, Math.PI]) m.at(0, 0, t, () => m.panel(f, [-0.215, 0.275, 0.017], [0.215, 0.275, 0.017], [0.215, 0.705, 0.017], [-0.215, 0.705, 0.017])); },
  // two flags on staffs leaning out from a lamp of the avenue: the country's and the District's
  // (with a foot of their own inside the lamp's post, so that they go over with it)
  flags: (m) => { m.box(POST, 0.02, 1.2, 0.02, 0, 0, 0, 'tb'); for (const s of [-1, 1]) { const b = [s * 0.03, 0.84, 0], t = [s * 0.36, 1.27, 0]; tube(m, 0xc9b27a, [b, t], 0.009, 3); m.lathe(0xd8b230, [[0.001, 1.26], [0.018, 1.28], [0.001, 1.31]], 5, t[0]); const p = s < 0 ? 'flag' : 'dcflag', q = (k, d, z) => [b[0] + (t[0] - b[0]) * k + s * 0.012, b[1] + (t[1] - b[1]) * k - d, z]; const A = [q(0.98, 0, 0), q(0.98, 0.42, 0.02), q(0.42, 0.34, -0.015), q(0.42, 0, 0)]; m.panel(p, A[2], A[1], A[0], A[3]).panel(p, A[1], A[2], A[3], A[0]); } },
  // white posts beside a cycle track, two bands on each
  flex: (m) => m.lathe(0xf2f1ea, [[0.034, 0.05], [0.017, 0.075], [0.016, 0.34], [0.001, 0.35]], 5).lathe(0xb9c4c8, [[0.0185, 0.24], [0.0185, 0.27]], 5).lathe(0xb9c4c8, [[0.0185, 0.29], [0.0185, 0.32]], 5),
  // three shared scooters on their stands
  scooter: (m) => [[0x3fae49, -0.2], [0xe2682a, 0.02], [0x3fae49, 0.23]].forEach(([c, x], i) => { const l = (i - 1) * 0.02; m.box(0x25282a, 0.055, 0.018, 0.27, x, 0.045, 0, '').box(c, 0.058, 0.008, 0.2, x, 0.062, -0.01, 'b'); tube(m, 0x2b2e30, [[x, 0.05, 0.13], [x + l, 0.4, 0.09]], 0.012, 4); tube(m, 0x1c1e20, [[x + l - 0.075, 0.4, 0.08], [x + l, 0.405, 0.09], [x + l + 0.075, 0.4, 0.08]], 0.009, 3); for (const z of [-0.15, 0.155]) for (const e of [-0.011, 0.011]) { const P = Array.from({ length: 8 }, (_, k) => [x + e, 0.036 + Math.sin(k * 0.7854) * 0.036, z + Math.cos(k * 0.7854) * 0.036]); for (const [a, b, d, f] of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) { const Q = [P[a], P[b], P[d], P[f]]; m.quad(0x17191a, ...(e < 0 ? Q : Q.reverse())); } } m.box(c, 0.03, 0.09, 0.02, x, 0.12, 0.13); }),
  // the Metro's pylon where its model is not loaded
  metro: (m) => m.box(0x4a3428, 0.16, 0.95, 0.16).box(0xf0f0ec, 0.17, 0.16, 0.17, 0, 0.74, 0, 'tb'),
};
// (how far off they are still more than a point, in units)
// (the quarters' own names, a banner either side of a lamp)
const BANNERS = [['CHINATOWN', '#ffe9b0', '#a3201c'], ['PENN QUARTER', '#ffffff', '#2c4a74'], ['FOGGY BOTTOM', '#ffffff', '#2f6a52'], ['CAPITOL HILL', '#ffffff', '#8c2f2a'], ['THE WHARF', '#ffffff', '#1f6e86'], ['RIVERFRONT', '#ffffff', '#c8661e']];
BANNERS.forEach(([t, fg, bg], i) => { MAKE['banner' + i] = (m) => { const f = words(t, fg, bg, { h: 46, w: 190, size: 0.62, key: 'banner' + i, font: SANS, draw: (g, W, H, u) => { g.fillStyle = u(bg); g.fillRect(0, 0, W, H); g.fillStyle = u(fg); g.fillRect(0, 0, 5, H); g.fillRect(W - 9, 0, 3, H); } }), y = 0.42, h = 0.46; m.box(POST, 0.02, y + h, 0.02, 0, 0, 0, 'tb'); for (const s of [-1, 1]) { for (const v of [y, y + h]) m.box(POST, 0.17, 0.012, 0.012, s * 0.11, v, 0); for (const z of [0.005, -0.005]) { const a = s > 0 ? 0.045 : -0.17, b = s > 0 ? 0.17 : -0.045; if (z > 0) m.panel(f, [b, y, z], [b, y + h, z], [a, y + h, z], [a, y, z]); else m.panel(f, [a, y, z], [a, y + h, z], [b, y + h, z], [b, y, z]); } } }; });
const REACH = { flags: 260, flex: 110, bollard: 130, scooter: 110, banner0: 200, banner1: 200, banner2: 200, banner3: 200, banner4: 200, banner5: 200, twin: 300, arm: 300, metro: 300, stop: 240, shelter: 260, bikes: 200 };
const PHONE = { twin: 2, arm: 2, stop: 1, shelter: 1, bikes: 2, metro: 1 };

/** c: { K, scene, world, lite, shut(x, z): the Title Match stands here, tar(x, z): a carriageway, trod, prop }; J: dc_streets.json. */
export function layStreetThings(c, J) {
  const { K, scene, lite, prop, trod } = c;
  for (const [kind, l] of Object.entries(J.at)) {
    const k = kind.replace('^', ''), y = k === kind ? 0 : 0.06; // (^: on the pavement before the houses, a kerb's height up)
    const every = lite ? PHONE[k] || (k === 'globe' ? 2 : 0) : 1; if (!every) continue;
    for (let i = 0; i < l.length; i += 3 * every) {
      const x = l[i] / 100, z = l[i + 1] / 100, ry = l[i + 2] / 100; if (c.shut(x, z) || k !== 'flex' && c.tar(x, z)) continue; // (the white posts of a cycle track are meant to be out there)
      if (k === 'globe') lampAt(c, prop, x, z, ry, y);
      else if (k === 'metro' && K.hasProp('dc_metro_pylon')) { const p = K.cloneProp('dc_metro_pylon', 0.95); p.position.set(x, y, z); p.rotation.y = ry; p.userData.instance = true; p.userData.instanceTile = Infinity; scene.add(p); }
      else if (MAKE[k]) prop(thing(k === 'post' ? 'postbox' : 'st_' + k, MAKE[k]), x, z, ry, 1, y, lite ? 0 : REACH[k] || 170);
    }
  }
  if (lite) return;
  // the names of the streets, green, one over the other on a thin post
  const plate = J.names.map((n) => words(n, '#f4f6f0', '#12613c', { h: 32, font: '600 %px "Helvetica Neue", Arial, sans-serif', pad: 18, edge: '#f4f6f0' }));
  for (const [X, Z, ...w] of J.plates) {
    const x = X / 100, z = Z / 100; if (c.shut(x, z) || c.tar(x, z)) continue; const m = new Mason(1, false); m.at(x, z, 0, () => {
      m.box(0x8d9294, 0.03, 1.24, 0.03, 0, 0, 0, 'b');
      for (let k = 0; k < 2; k++) { const f = m.frame(plate[w[k * 2]]), h = 0.125, l = Math.min(0.92, h * f[2] / f[3]), y = 1.0 + k * 0.135; for (const t of [0, Math.PI]) m.at(0, 0, w[k * 2 + 1] / 100 + t, () => m.pic(plate[w[k * 2]], [-l / 2, 0.017], [l / 2, 0.017], y, y + h)); }
    }); trod.add(smooth(), m.geometry(), x, z, 0.15);
  }
}
