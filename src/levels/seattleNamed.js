// Three houses of Seattle's side streets that have a face of their own: the Hotel Sorrento on First Hill (Harlan Thomas, 1909), Queen Anne Hall
// (1912), where On the Boards plays, and the East Kong Yick Building (1910), the Wing Luke Museum's. Outlines: OpenStreetMap contributors, ODbL 1.0.
// How the rows are read: seattleLandmarks.js.
import { METAL, GLOW, SHINY } from './seattleKit.js';
import { there } from './seattleShore.js';

const PI = Math.PI, CREAM = 0xe2d6bc, DARK = 0x23282b, LAMP = GLOW + 0xffdf9a, IRON = METAL + 0x2c3033, GREEN = 0x4a5650, LEAF = 0x3f6b34;
const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];

// ---- the Sorrento: brown brick over a pale foot, a wing on Madison Street and one along Terry Avenue, the court between them open to the corner; under
// the eaves a storey of round windows; tiled roofs, a tower's at each wing's end ----
function sorrento(a, { lite }) {
  // (its own frame: Madison Street to +z, Terry Avenue to +x)
  const H = 5.2, F = 0.92, S = 0.68, T = { pane: 'sash', pw: 0.54, ph: 0.66, foot: 0.16, sill: CREAM }, L = [[-3.8, -3.8], [-3.8, 3.8], [-0.35, 3.8], [-0.35, 0.05], [0.2, -0.5], [3.8, -0.5], [3.8, -3.55], [-0.9, -3.55], [-0.9, -3.8]];
  const up = [{ h: S, ...T, line: CREAM, lh: 0.05, lo: 0.07 }, { h: S, ...T }, { h: S, ...T }, { h: S, ...T, line: CREAM, lh: 0.07, lo: 0.1 }], top = { h: H - F - 4 * S, pane: 'sash', n: 2, arch: 1, pw: 0.76, ph: 0.6, foot: 0.12, hood: CREAM, ht: 0.05 };
  a.mass('brown', L, 0, [{ h: F, pane: 'tall', arch: 1, pw: 0.6, ph: 0.72, foot: 0.08, hood: CREAM, ht: 0.06, line: CREAM, lh: 0.1, lo: 0.14 }, ...up, { ...top, line: CREAM, lh: 0.06, lo: 0.08 }], { bay: 0.92, min: 0.7, parapet: 0, roof: 'gravel', foot: ['terra', F], h: H });
  if (!lite) for (const [x, z] of [[-3.8, 3.8], [-0.35, 3.8], [3.8, -0.5], [3.8, -3.55], [-3.8, -3.8]]) for (let y = F + 0.05; y < H - 0.3; y += 0.36) a.box(CREAM, 0.2, 0.2, 0.2, x - Math.sign(x) * 0.07, y, z - Math.sign(z) * 0.07);
  // roofs of tile, their eaves far out on brackets
  a.hip('tile', 3.45, 7.65, 0.62, -2.08, H, 0, 0, 0.32); a.hip('tile', 4.6, 3.05, 0.56, 1.75, H, -2.02, 0, 0.3);
  for (const [x, z, w, d] of [[-2.08, 2.55, 3.5, 2.6], [2.75, -2.02, 2.2, 3.1]]) { a.box('brown', w - 0.5, 0.5, d - 0.5, x, H, z); a.box(CREAM, w - 0.42, 0.06, d - 0.42, x, H + 0.44, z); a.hip('tile', w - 0.5, d - 0.5, 0.5, x, H + 0.5, z, 0, 0.26); }
  if (!lite) { const br = (x, z, ry, w) => a.at(x, 0, z, ry, () => { const n = Math.round(w / 0.32); for (let i = 0; i <= n; i++) a.box(0x5a3b2a, 0.05, 0.09, 0.26, (i / n - 0.5) * (w - 0.1), H - 0.1, 0.13); }); br(-2.08, 3.8, 0, 3.45); br(-3.8, 0, -PI / 2, 7.6); br(-0.35, 1.93, PI / 2, 3.7); br(2, -0.5, 0, 3.6); br(3.8, -2.02, PI / 2, 3.05); br(1.45, -3.55, PI, 4.7); }
  // the court: a wall with lanterns, a round drive, the fountain, palms; the porch in the corner under a glass roof
  const drive = [[-0.3, 0.1], [0.25, -0.45], [3.7, -0.45], [2.2, 1.7], [0.9, 2.9], [-0.3, 3.7]]; a.prism('pave', drive, 0.02, 0.03, 'pave');
  a.cyl(CREAM, 0.46, 0.5, 0.16, lite ? 8 : 14, 1.0, 0.05, 1.0).cyl(SHINY + 0x5f8f9a, 0.4, 0.4, 0.01, 12, 1.0, 0.19, 1.0).lathe(CREAM, [[0.1, 0.1], [0.06, 0.4], [0.24, 0.5], [0.05, 0.52], [0.04, 0.68], [0.12, 0.74], [0, 0.76]], 8, 1.0, 0, 1.0);
  const palm = (x, z, h) => { a.limb(0x7a6248, [x, 0.05, z], [x + 0.04, h, z], 0.06, 0.045, 5); const n = lite ? 6 : 11; for (let i = 0; i < n; i++) { const q = i / n * 6.28, c = Math.cos(q), s = Math.sin(q), k = 0.09; a.both(i % 2 ? LEAF : 0x57803c, [x - s * k, h, z + c * k], [x + s * k, h, z - c * k], [x + c * 0.36 + s * k, h + 0.12, z + s * 0.36 - c * k], [x + c * 0.36 - s * k, h + 0.12, z + s * 0.36 + c * k]); a.both(i % 2 ? LEAF : 0x57803c, [x + c * 0.36 - s * k, h + 0.12, z + s * 0.36 + c * k], [x + c * 0.36 + s * k, h + 0.12, z + s * 0.36 - c * k], [x + c * 0.62, h - 0.12, z + s * 0.62], [x + c * 0.62, h - 0.12, z + s * 0.62]); } };
  palm(0.1, 2.5, 1.35); palm(2.6, 0.15, 1.35); palm(0.35, 3.2, 1.1);
  a.at(0.02, 0, -0.12, PI / 4, () => { a.box(CREAM, 1.0, 0.94, 0.1, 0, 0, 0); a.arch(LAMP, 0.62, 0.72, 0, 0.05, 0.06, 0, 8).pane('door', 0.36, 0.5, 0, 0.05, 0.07); a.steps('gran', 0.8, 0.08, 0.2, 2, 0, 0.1); a.box(IRON, 1.2, 0.04, 0.7, 0, 0.86, 0.38); a.quad(0x7a2f28, [-0.6, 0.76, 0.75], [0.6, 0.76, 0.75], [0.6, 0.98, 0.7], [-0.6, 0.98, 0.7]); a.text('HOTEL SORRENTO', 0.1, 0, 0.82, 0.755, 0, 0xf0dfae, { deep: 0.012, thin: true }); });
  for (const [x, z] of [[2.25, 1.72], [0.95, 2.95]]) a.box(CREAM, 0.2, 0.42, 0.2, x, 0, z).ball(LAMP, 0.09, x, 0.52, z, 6); a.bar(CREAM, [2.2, 0.14, 1.75], [2.95, 0.14, 0.7], 0.08, 0.24).bar(CREAM, [0.9, 0.14, 2.97], [0.1, 0.14, 3.5], 0.08, 0.24);
  a.text('HOTEL SORRENTO', 0.2, -2.08, H - 0.32 - S * 0.1, 3.86, 0, CREAM, { deep: 0.02, thin: true });
  for (let i = 0; i < 3; i++) a.box(0x7a2f28, 0.9, 0.03, 0.4, -3.2 + i * 1.12, 0.78, 4.0); // (awnings on Madison Street)
}

// ---- Queen Anne Hall: brick, a storey of tall round windows over the lobby's; the stage house behind; flats against its back ----
function boards(a, { lite }) {
  // (north is -z: West Roy Street in front of it, 1st Avenue West to its right as it looks out)
  const X0 = -242.35, X1 = -235.05, Z0 = -390.9, Z1 = -384.75, P = box(X0, Z0, X1, Z1), T = 0xd8ccb0, g = { h: 0.98, pane: 'tall', pw: 0.72, ph: 0.68, foot: 0.12, line: T, lh: 0.1, lo: 0.12 }, u = { h: 1.35, pane: 'tall', arch: 1, pw: 0.58, ph: 0.76, foot: 0.12, hood: T, ht: 0.09, sill: T };
  const top = a.mass('brick', P, 0, [g, u, { h: 0.2 }], { min: 99, parapet: 0.24, cornice: [T, 0.16, 0.16], roof: 'white', foot: ['terra', 0.98] });
  a.front({ x: (X0 + X1) / 2, z: Z1, w: X1 - X0, bays: 7, floors: [{ ...g, skip: (i) => i === 3 }, u], pier: [0x84402f, 0.14, 0.05, 0.98] }); a.front({ x: X1, z: (Z0 + Z1) / 2, ry: PI / 2, w: Z1 - Z0, bays: 6, floors: [g, u], pier: [0x84402f, 0.14, 0.05, 0.98] });
  for (let i = 0; i < 4; i++) a.pane('sashDk', 0.34, 0.5, X0 - 0.02, 1.3, Z0 + 1 + i * 1.3, -PI / 2);
  a.at((X0 + X1) / 2, 0, Z1, 0, () => {
    a.box(T, 1.1, 0.96, 0.08, 0, 0, 0.02).pane('door', 0.38, 0.62, -0.22, 0.03, 0.07).pane('door', 0.38, 0.62, 0.22, 0.03, 0.07); a.steps('gran', 1.0, 0.07, 0.16, 2, 0, 0.04);
    a.box(0x23211f, 2.4, 0.3, 0.5, 0, 0.84, 0.27); a.box(LAMP, 2.3, 0.02, 0.44, 0, 0.825, 0.27); if (!lite) a.text('ON THE BOARDS', 0.17, 0, 0.905, 0.525, 0, GLOW + 0xf6f2e8, { deep: 0.012 }); else a.box(LAMP, 2.0, 0.12, 0.02, 0, 0.93, 0.53);
    if (!lite) a.text('QUEEN ANNE HALL', 0.13, 0, top - 0.24, 0.03, 0, T, { deep: 0.015, thin: true });
  });
  a.box('white', 4.6, 0.5, 3.6, -238.9, top, -388.6).plant(-236.4, top, -389.2, 1.2, 0.8, 0.3);
}
function queensbourgh(a) {
  const P = [[-242.35, -391.2], [-242.35, -403.05], [-234.95, -403.05], [-234.95, -391.2]].reverse(), T = 0xe0d8c4, w = { h: 0.62, pane: 'sash', n: 2, pw: 0.6, ph: 0.62, foot: 0.18, sill: T };
  a.mass('buff', P, 0, [{ h: 0.62, pane: 'sash', n: 2, pw: 0.6, ph: 0.56, foot: 0.26, line: T, lh: 0.06, lo: 0.08 }, w, w], { bay: 1.3, parapet: 0.2, cornice: [T, 0.14, 0.12], roof: 'gravel', skip: (i) => { const p = P[i], q = P[(i + 1) % 4]; return p[1] > -392 && q[1] > -392; } });
  a.at(-238.65, 0, -403.05, PI, () => a.box(T, 0.7, 0.8, 0.12, 0, 0, 0.03).pane('door', 0.36, 0.56, 0, 0.06, 0.1).steps('gran', 0.6, 0.08, 0.16, 2, 0, 0.08));
}

// ---- the East Kong Yick Building: dark red brick on brick piers, iron shop fronts to the ceiling, sashes in pairs with pale keystones, a balcony cut into
// the top storey on the corner; the museum's banners on it ----
function wingLuke(a, { lite }) {
  // (South King Street to the north, 8th Avenue South to the east, Canton Alley to the west)
  const X0 = 283.8, X1 = 291.2, Z0 = 227.85, Z1 = 238.75, P = box(X0, Z0, X1, Z1), G = 1.12, S = 0.76, C = 0xd9cfb9, H = G + 2 * S + 0.2, PIER = 0x6e2f26;
  const g = { h: G, line: GREEN, lh: 0.14, lo: 0.16 }, u = { h: S, pane: 'sashDk', n: 2, pw: 0.56, ph: 0.62, foot: 0.18, sill: C }, king = 5, eighth = 8;
  a.mass('brick', P, 0, [{ h: H }], { min: 99, parapet: 0.2, cornice: [GREEN, 0.2, 0.13], roof: 'white' }); a.band(GREEN, P, H - 0.3, 0.05, 0.05);
  const side = (x, z, ry, w, n, shop) => a.at(x, 0, z, ry, () => {
    a.front({ w, bays: n, floors: [g, u, u] }); const B = w / n;
    for (let i = 0; i < n; i++) { const X = -w / 2 + B * (i + 0.5); if (shop(i)) { a.pane('shop', B * 0.84, 0.66, X, 0.06, 0.025); a.pane('factory', B * 0.84, 0.28, X, 0.73, 0.025); if (!lite) a.bar(IRON, [X - B * 0.42, 0.725, 0.04], [X + B * 0.42, 0.725, 0.04], 0.05, 0.03); } else a.pane('sashDk', B * 0.4, 0.5, X, 0.34, 0.025); if (!lite) for (const y of [G, G + S]) for (const k of [-1, 1]) a.box(C, 0.05, 0.08, 0.04, X + k * B * 0.157, y + S * 0.8, 0.03); }
    for (let i = 0; i <= n; i++) if (i % (n > 6 ? 4 : 5) === 0) a.box(PIER, 0.26, G - 0.1, 0.1, Math.max(-w / 2 + 0.13, Math.min(w / 2 - 0.13, -w / 2 + B * i)), 0, 0.02);
  });
  side((X0 + X1) / 2, Z0, PI, X1 - X0, king, () => true); side(X1, (Z0 + Z1) / 2, PI / 2, Z1 - Z0, eighth, (i) => i > 4 || i === 1); side(X0, (Z0 + Z1) / 2, -PI / 2, Z1 - Z0, eighth, () => false);
  // the balcony of the family associations, dark behind its rail
  a.at((X0 + X1) / 2, 0, Z0, PI, () => {
    const B = (X1 - X0) / king; a.box(DARK, B * 1.7, S * 0.8, 0.04, 0, G + S + 0.06, 0.012); a.pane('door', 0.3, 0.5, 0, G + S + 0.08, 0.04).pane('greenSash', 0.5, 0.42, -0.5, G + S + 0.14, 0.04).pane('greenSash', 0.5, 0.42, 0.5, G + S + 0.14, 0.04); a.box('gran', B * 1.74, 0.05, 0.3, 0, G + S, 0.12); a.rail(IRON, [[-B * 0.86, 0.25], [B * 0.86, 0.25]], G + S + 0.05, 0.22, 0.12);
    a.box(DARK, 1.0, 0.98, 0.05, 0, 0, 0.02).pane('door', 0.36, 0.62, -0.2, 0.03, 0.05).pane('door', 0.36, 0.62, 0.2, 0.03, 0.05); a.box(0xb8322a, 3.0, 0.24, 0.06, 0, 0.82, 0.1); a.text(lite ? 'WING LUKE' : 'WING LUKE MUSEUM', 0.15, 0, 0.865, 0.135, 0, 0xf6efe0, { deep: 0.012, thin: true });
    for (const s of [-1, 1]) { const x = s * 2.45; a.bar(IRON, [x, 2.44, 0], [x, 2.44, 0.42], 0.02).both(0xc8382c, [x, 1.32, 0.08], [x, 1.32, 0.42], [x, 2.43, 0.42], [x, 2.43, 0.08]); a.at(x + 0.012, 0, 0.25, PI / 2, () => a.text('WLM', 0.12, 0, 2.2, 0, 0, 0xf6efe0, { deep: 0.008, thin: true, down: true })); }
  });
  a.plant(286, H, 235, 1.4, 1, 0.34).box('brick', 1.2, 0.5, 1.4, 289.6, H, 236.4);
}

export const NAMED = [
  { id: 'hotel_sorrento', name: 'Hotel Sorrento', x: 236.7, z: -10.4, rot: 0.542, w: 7.7, d: 7.8, h: 6.0, make: sorrento, hp: 150, tint: 0x6a4636, rooms: 'offices', fixed: true },
  there('on_the_boards', 'On the Boards', [-238.7, -387.82, 0, 7.4, 6.2], 2.75, boards, { hp: 90, tint: 0x8a4a3a, rooms: 'halls', heroes: ['the_queensbourgh'] }),
  there('queensbourgh_flats', null, [-238.65, -397.1, 0, 7.5, 11.9], 2.05, queensbourgh, { hp: 80, tint: 0xb99b72, rooms: 'offices' }),
  there('wing_luke_museum', 'Wing Luke Museum', [287.5, 233.3, 0, 7.5, 11], 2.95, wingLuke, { hp: 110, tint: 0x7a382c, rooms: 'halls', lots: ['b1128'] }),
];
