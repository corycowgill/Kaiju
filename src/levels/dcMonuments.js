// Washington's monuments and memorials: each with its base, basin, walls and setting. Their figures are
// Meshy people posed and clothed for it (dcStatues.js), never built of blocks. Heights and places from the National Park Service, OpenStreetMap and the
// District's aerial photographs. Units: .2 u a metre. The memorials to the dead are in src/quietPlaces.js under these ids.
import { figure, LIFE } from './dcStatues.js';
import { BRONZE, VERD, GOLD, STEEL, IRON, WATER, tube, ball, plinth, drum, basin, dish, lion } from './dcSites.js';

const PI = Math.PI, cos = Math.cos, sin = Math.sin;
/** The layout's landmarks that are built here (dc.js leaves them to this file). */
export const HERE = new Set(['zero_milestone', 'korean_war_memorial', 'fdr_memorial', 'einstein_memorial', 'navy_memorial', 'peace_monument', 'garfield_monument', 'bartholdi_fountain', 'wwii_memorial', 'vietnam_wall', 'mlk_memorial', 'grant_memorial']); // (the last four: dcHonor.js)

/** A bronze gun on its carriage, .7 long, its muzzle to +x. */
const cannon = (m) => {
  tube(m, VERD, [[-0.2, 0.17, 0], [-0.1, 0.18, 0], [0.24, 0.21, 0]], [0.045, 0.05, 0.03], 8); m.box(IRON, 0.36, 0.05, 0.1, -0.12, 0.1, 0);
  for (const s of [-1, 1]) tube(m, IRON, [[-0.02, 0.11, s * 0.08], [-0.02, 0.11, s * 0.115]], 0.11, 10);
  return tube(m, IRON, [[-0.1, 0.12, 0], [-0.44, 0.02, 0]], [0.03, 0.025], 5);
};
export const flagpole = (S, id, name, x, z, h, pic = 'flag', o = {}) => S.put(id, name, x, z, [0.24, 0.24, h], (m) => { m.lathe('granite', [[0.17, 0], [0.17, 0.06], [0.09, 0.08], [0.05, 0.12]], 10); m.flag(0, 0.02, 0, h, pic, o.turn ?? 0.5); }, { hp: 6, soft: true, lift: 'FLAGPOLE', power: 0.5, H: 2, ...o });
/** A bench of stone round an arc. */
export const stoneArc = (S, id, name, cx, cz, r, a0, a1, n, mat = 'granite', o = {}) => S.arc(id, name, cx, cz, r, a0, a1, n, [0.16, 0.12], (m, l) => m.box(mat, l + 0.02, 0.05, 0.17, 0, 0.07, 0).box(mat, l * 0.84, 0.07, 0.11, 0, 0, 0, 'tb'), o);

/** Who stands on the four corners of Lafayette Square and which way he looks, and who stands or sits below him. */
const LAFAYETTE = {
  general_lafayette: ['gent_a', 0, [['robed_stand_b', 0, 0.36, PI], ['officer_b', 0.37, 0.05, 1.3], ['officer', -0.37, 0.05, -1.3]]], general_rochambeau: ['officer', 0, [['robed_stand_b', 0, 0.37, 0]]],
  general_kosciuszko: ['officer_b', PI, [['fallen', 0.1, -0.37, 2.4], ['serviceman_c', 0.37, 0, 1.5]]], general_von_steuben: ['officer_b', PI, [['robed_man', 0.38, 0, PI / 2], ['robed_woman', -0.38, 0, -PI / 2]]],
};
function lafayette(S) {
  const { put, jets } = S, x = -113.2, z = -254.9;
  put('andrew_jackson', 'Andrew Jackson', x, z, [1.5, 0.9, 0.62], (m) => {
    m.box('marble', 1.62, 0.04, 1.02).box('marble', 1.5, 0.04, 0.9, 0, 0.04, 0);
    // (its sides lean in; rough stone on top, where the horse rears)
    const A = [[-0.66, 0.36], [0.66, 0.36], [0.66, -0.36], [-0.66, -0.36]], B = A.map(([a, b]) => [a * 0.86, b * 0.8]);
    A.forEach((p, i) => { const j = (i + 1) % 4; m.quad('marble', [p[0], 0.08, p[1]], [A[j][0], 0.08, A[j][1]], [B[j][0], 0.5, B[j][1]], [B[i][0], 0.5, B[i][1]]); });
    m.box('marble', 1.24, 0.09, 0.68, 0, 0.5, 0); for (let i = 0; i < 9; i++) ball(m, 'marble', 0.05 + (i % 3) * 0.014, -0.4 + (i % 5) * 0.2, 0.59, -0.2 + ((i * 7) % 4) * 0.13, 6, 0.6); figure(m, 'jackson', 'bronze', 0.5, 0.02, 0.6, 0, -PI / 2);
  }, { hp: 26, lift: 'MARBLE PEDESTAL', power: 1, phone: 1 });
  for (const [i, [a, b, r]] of [[1.45, 1.05, -0.6], [-1.45, 1.05, PI + 0.6], [1.45, -1.05, 0.6], [-1.45, -1.05, PI - 0.6]].entries()) put('spanish_cannon_' + i, 'Spanish cannon', x + a, z + b, [0.5, 0.3, 0.26], cannon, { ry: r, hp: 5, lift: 'BRONZE CANNON', power: 0.7 });
  for (const [id, name, a, b, h] of [['general_lafayette', 'General Lafayette', -94.7, -244.5, 1.35], ['general_rochambeau', 'General Rochambeau', -131.5, -244.5, 1.05], ['general_kosciuszko', 'General Kosciuszko', -94.7, -264.1, 1.15], ['general_von_steuben', 'General von Steuben', -131.5, -264.1, 1.05]])
    put(id, name, a, b, [1.6, 1.6, h], (m) => { m.cyl('granite', 1.05, 1.05, 0.05, 20, 0, 0, 0).cyl('granite', 0.92, 0.92, 0.05, 20, 0, 0.05, 0); m.at(0, 0, 0, () => plinth(m, id === 'general_lafayette' ? 'marble' : 'granite', 0.5, 0.5, h - 0.1), 0.1); m.box('granite', 0.86, 0.24, 0.86, 0, 0.1, 0); for (const s of [-1, 1]) m.box(VERD, 0.02, 0.2, 0.26, s * 0.26, h * 0.5, 0); const G = LAFAYETTE[id]; figure(m, G[0], 'bronze', 0.5, 0, h, 0, G[1]); for (const [n, X, Z, r] of G[2]) figure(m, n, 'bronze', 0.4, X, 0.34, Z, r); }, { hp: 28, lift: 'STONE PLINTH', power: 0.9, phone: 1 });
  // the two oval basins: a bowl in the middle of each, and its jets
  for (const a of [-129.6, -97]) {
    const b = put('lafayette_fountain_' + (a < -110 ? 'west' : 'east'), 'Lafayette Square fountain', a, -254.7, [0.9, 0.9, 0.34], (m) => m.lathe('granite', [[0.4, 0], [0.34, 0.1], [0.12, 0.14], [0.1, 0.22], [0.4, 0.3], [0.44, 0.34], [0.4, 0.33]], 18).disc(WATER, 0.4, 18, 0, 0.325, 0), { hp: 12, lift: 'FOUNTAIN BOWL' });
    jets.of(b, (j) => { j.up(a, 0.33, -254.7, 0.75, 0.08).spill(a, -254.7, 0.44, 0.33, 0.06); for (const s of [-1, 1]) j.up(a, 0.06, -254.7 + s * 1.9, 0.5, 0.06); });
  }
  // the guard booths on the avenue and at the house's gates
  for (const [i, [a, b]] of [[-138.6, -236.6], [-88.2, -236.6], [-135.6, -235], [-91.8, -235], [-136.3, -186], [-90.3, -186]].entries()) put('guard_booth_' + i, 'Guard booth', a, b, [0.52, 0.52, 0.66], (m) => {
    m.box('white', 0.44, 0.2, 0.44).box('dark', 0.42, 0.26, 0.42, 0, 0.2, 0, 'tb').box('white', 0.46, 0.05, 0.46, 0, 0.46, 0); for (const p of [-1, 1]) for (const q of [-1, 1]) m.box('white', 0.04, 0.26, 0.04, p * 0.2, 0.2, q * 0.2, 'tb'); m.hip('slate', 0.56, 0.56, 0.51, 0.14);
  }, { hp: 7, soft: true, lift: 'GUARD BOOTH', power: 0.7, H: 0.9 });
  // the White House: the north fountain and the south one
  jets.of(null, (j) => { for (const [c, h, r, n, q] of [[-228.2, 1.1, 1.15, 8, 0.35], [-179.3, 1.7, 2.2, 16, 0.8]]) { j.up(-113.6, 0.05, c, h, h * 0.09); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; j.arc([-113.6 + cos(a) * r, 0.06, c + sin(a) * r], [-113.6 + cos(a) * q, 0.06, c + sin(a) * q], r * 0.25, 0.055); } } });
}

function ellipse(S) {
  const { put, run, jets } = S;
  put('zero_milestone', 'Zero Milestone', -113.4, -154.4, [0.2, 0.2, 0.24], (m) => m.box('granite', 0.3, 0.02, 0.3).box('pink', 0.14, 0.2, 0.14, 0, 0.02, 0).lathe(VERD, [[0.05, 0.22], [0.05, 0.235], [0.001, 0.245]], 8), { hp: 8, lift: 'THE ZERO MILESTONE', power: 0.6, phone: 1 });
  { const [x, z] = [-151, -179];
    put('first_division_monument', 'First Division Monument', x, z, [2.6, 2.6, 4.2], (m) => {
      for (let i = 0; i < 4; i++) m.box('granite', 2.6 - i * 0.3, 0.05, 2.6 - i * 0.3, 0, i * 0.05, 0, 'b');
      m.box('granite', 1.1, 0.75, 1.1, 0, 0.2, 0).box('granite', 1.24, 0.08, 1.24, 0, 0.95, 0).box(VERD, 0.8, 0.44, 1.12, 0, 0.34, 0, 'tb').box(VERD, 1.12, 0.44, 0.8, 0, 0.34, 0, 'tb').box('granite', 0.62, 0.2, 0.62, 0, 1.03, 0);
      m.column('pink', 0, 1.23, 0, 2.62, 0.17, 'doric'); m.box('granite', 0.5, 0.06, 0.5, 0, 3.85, 0); ball(m, GOLD, 0.13, 0, 4.03, 0, 12); m.lathe(GOLD, [[0.12, 3.91], [0.1, 3.95], [0.05, 3.97]], 10); figure(m, 'robed_stand_b', 'gold', 0.5, 0, 4.14, 0); for (const s of [-1, 1]) for (const e of [0, 1]) { const w = [[0.03 * s, 4.7, -0.1], [0.3 * s, 5.06, -0.2], [0.34 * s, 4.7, -0.2], [0.12 * s, 4.42, -0.12]]; m.quad(GOLD, ...((s > 0) === !e ? w.reverse() : w)); } // (Victory, gilded, with her wings)
    }, { hp: 60, lift: 'GRANITE COLUMN', power: 1.2, H: 4.2, phone: 1 });
    for (const s of [-1, 1]) run('first_division_tablets', 'First Division Monument', [x + s * 1.9, z + 1.9], [x + s * 5, z + 1.9], [0.24, 0.36], (m, l) => m.box('granite', l, 0.3, 0.16).box('granite', l + 0.02, 0.05, 0.22, 0, 0.3, 0).box(VERD, l * 0.72, 0.18, 0.18, 0, 0.07, 0, 'tb'), { hp: 9 }, 1.6);
    // (the bed before it in the shape of the Division's own numeral, planted red every year)
    put('first_division_bed', '', x, z + 4.2, [0.9, 2.6, 0.08], (m) => { for (const [w, d, a, b] of [[0.42, 2.1, 0, 0], [1.0, 0.36, 0, 1.0], [0.3, 0.3, -0.3, -0.8]]) m.box(0x9c2c34, w, 0.08, d, a, 0, b, 'b').box('granite', w + 0.1, 0.05, d + 0.1, a, 0, b, 'b'); }, { hp: 3, soft: true }); }
  { const x = -138, z = -99.2;
    put('second_division_memorial', 'Second Division Memorial', x, z, [2.4, 0.9, 1.75], (m) => {
      m.box('granite', 3.0, 0.05, 1.5, 0, 0, 0, 'b').box('granite', 2.6, 0.05, 1.1, 0, 0.05, 0, 'b'); for (const s of [-1, 1]) m.box('granite', 0.62, 1.25, 0.62, s * 0.72, 0.1, 0); m.box('granite', 2.2, 0.32, 0.66, 0, 1.35, 0).box('granite', 2.3, 0.07, 0.76, 0, 1.67, 0);
    }, { hp: 34, phone: 1 });
    for (const s of [-1, 1]) run('second_division_wing', 'Second Division Memorial', [x + s * 1.4, z], [x + s * 4.2, z], [0.4, 0.8], (m, l) => m.box('granite', l, 0.74, 0.34).box('granite', l + 0.02, 0.06, 0.42, 0, 0.74, 0), { hp: 14 }, 1.5);
    put('flaming_sword', 'The flaming sword', x, z + 0.5, [0.34, 0.2, 1.2], (m) => {
      m.box('granite', 0.4, 0.12, 0.3); m.lathe(GOLD, [[0.04, 0.12], [0.035, 0.26], [0.05, 0.28]], 8).box(GOLD, 0.34, 0.05, 0.06, 0, 0.3, 0).box(GOLD, 0.06, 0.7, 0.02, 0, 0.35, 0);
      for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; tube(m, GOLD, [[0, 0.44 + i * 0.13, 0], [s * 0.1, 0.52 + i * 0.13, 0.02], [s * 0.07, 0.62 + i * 0.13, 0]], [0.035, 0.03, 0.004], 5); }
    }, { hp: 9, lift: 'THE FLAMING SWORD', power: 0.9 }); }
  { const x = -131, z = -147.5, b = put('butt_millet_fountain', 'Butt-Millet Memorial Fountain', x, z, [1.5, 1.5, 0.72], (m) => { basin(m, 'granite', 0.72, 0.2); m.box('marble', 0.2, 0.62, 0.14, 0, 0.1, 0).box('marble', 0.3, 0.08, 0.24, 0, 0.1, 0); }, { hp: 14, lift: 'MEMORIAL FOUNTAIN' });
    if (b) jets.of(b, (j) => { for (const s of [-1, 1]) j.arc([x, 0.5, z + s * 0.08], [x, 0.16, z + s * 0.42], 0.04, 0.05); }); }
  put('boy_scout_memorial', 'Boy Scout Memorial', -75.1, -131.4, [0.6, 0.6, 0.3], (m) => m.lathe('granite', [[0.42, 0], [0.42, 0.06], [0.32, 0.08], [0.28, 0.26], [0.32, 0.3], [1e-6, 0.3]], 6), { hp: 12, lift: 'STONE PLINTH' });
  put('settlers_shaft', 'Settlers of the District of Columbia', -67.9, -129.4, [0.5, 0.5, 1.0], (m) => { plinth(m, 'granite', 0.3, 0.3, 0.3); m.box('granite', 0.24, 0.7, 0.24, 0, 0.3, 0, 'b').box(VERD, 0.14, 0.12, 0.26, 0, 0.7, 0, 'tb'); }, { hp: 12, lift: 'GRANITE SHAFT' });
  put('sherman_monument', 'General Sherman', -74, -177.6, [4.2, 4.2, 1.85], (m) => {
    for (let i = 0; i < 4; i++) m.box('granite', 4.2 - i * 0.28, 0.05, 4.2 - i * 0.28, 0, i * 0.05, 0, 'b'); m.box(0x8a6a58, 2.9, 0.012, 2.9, 0, 0.2, 0, 'b');
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.box('granite', 0.44, 0.3, 0.44, a * 1.5, 0.2, b * 1.5).box('granite', 0.5, 0.05, 0.5, a * 1.5, 0.5, b * 1.5);
    m.at(0, 0, 0, () => plinth(m, 'granite', 0.78, 1.16, 1.6), 0.21); figure(m, 'general', 'bronze', 0.52, 0, 1.81, 0.05, PI); for (const a of [-1, 1]) for (const b of [-1, 1]) figure(m, 'serviceman_c', 'bronze', 0.4, a * 1.5, 0.55, b * 1.5, b > 0 ? 0 : PI, true); for (const s of [-1, 1]) m.box(VERD, 0.8, 0.3, 0.9, 0, 0.98, 0, 'tb').box('granite', 1.5, 0.36, 0.4, 0, 0.2, s * 0.9);
  }, { hp: 60, lift: 'GRANITE PEDESTAL', power: 1.1, phone: 1 });
  for (const [i, a] of [-119.6, -108.2].entries()) { const b = put('haupt_fountain_' + i, 'Haupt Fountain', a, -98.2, [1.9, 1.9, 0.3], (m) => m.lathe('granite', [[1.24, 0], [1.3, 0.12], [1.2, 0.26], [1.06, 0.3], [0.5, 0.27], [0.46, 0.22]], 8, 0, 0, { a0: PI / 8, a1: PI / 8 + 2 * PI }).disc(WATER, 0.48, 12, 0, 0.24, 0), { hp: 26, lift: 'GRANITE FOUNTAIN', power: 1.2 }); jets.of(b, (j) => j.up(a, 0.24, -98.2, 0.8, 0.09)); }
}

/** The nineteen of the Korean War memorial on their triangle: [how far along to its point, how far across, how far he turns from the way they go]. */
const PATROL = [[0.9, 0.5, 0.1], [0.78, 0.25, 0.5], [0.77, 0.8, -0.4], [0.66, 0.5, 0], [0.6, 0.12, 0.3], [0.56, 0.86, -0.6], [0.5, 0.36, -0.2], [0.44, 0.65, 0.2], [0.38, 0.1, 0.7], [0.35, 0.9, -0.2], [0.3, 0.42, 0.1], [0.25, 0.7, -0.5], [0.2, 0.22, 0], [0.15, 0.52, 0.4], [0.12, 0.86, -0.1], [0.09, 0.07, 0.2], [0.04, 0.33, -0.3], [0.03, 0.66, 0.1], [0.02, 0.93, -0.7]];
function mall(S) {
  const { put, run, arc, jets } = S, lm = (id) => S.c.L.landmarks.find((l) => l.id === id);
  put('monument_lodge', 'Monument Lodge', -59.4, -29.4, [1.6, 2.3, 1.1], (m) => {
    m.box('marble', 1.6, 0.8, 2.3).entablature('marble', [[[-0.8, 1.15], [0.8, 1.15], [0.8, -1.15], [-0.8, -1.15]]], 0.8, 0.14); m.hip('slate', 1.6, 2.3, 0.94, 0.26);
    for (const z of [-0.7, 0, 0.7]) for (const s of [-1, 1]) m.at(0, 0, s > 0 ? PI / 2 : -PI / 2, () => m.pic(z ? 'sash' : 'door', [z - 0.17, 0.81], [z + 0.17, 0.81], z ? 0.24 : 0.02, 0.62));
  }, { hp: 30, H: 1.1 });
  put('jefferson_pier', 'Jefferson Pier', -113, -40, [0.2, 0.2, 0.22], (m) => m.box('granite', 0.24, 0.03, 0.24).box('granite', 0.15, 0.19, 0.15, 0, 0.03, 0), { hp: 7, lift: 'JEFFERSON PIER STONE', power: 0.5 });
  { const x = -176, z = -6.2, b = put('john_paul_jones', 'John Paul Jones Memorial', x, z, [1.9, 1.5, 0.95], (m) => {
    m.box('marble', 2.2, 0.06, 1.7, 0, 0, 0, 'b').box('marble', 0.62, 0.86, 0.5, 0, 0.06, -0.2).box('marble', 0.7, 0.05, 0.58, 0, 0.9, -0.2).box('marble', 0.34, 0.3, 0.34, 0, 0.06, 0.22); figure(m, 'jones', 'bronze', 0.5, 0, 0.36, 0.24); for (const s of [-1, 1]) m.box('marble', 0.7, 0.14, 0.7, s * 0.72, 0.06, 0).box(WATER, 0.58, 0.01, 0.58, s * 0.72, 0.2, 0, 'b');
  }, { hp: 24, lift: 'MARBLE PYLON', power: 0.9 }); if (b) jets.of(b, (j) => { for (const s of [-1, 1]) j.arc([x + s * 0.32, 0.55, z - 0.2], [x + s * 0.72, 0.2, z], 0.05, 0.07); }); }
  // (gilded riders at the bridge's mouth, looking up the road into the city, a woman or a man walking at the stirrup)
  for (const [id, name, a, b, r] of [['arts_of_war_valor', 'The Arts of War', -385.2, -17, 0.35], ['arts_of_war_sacrifice', 'The Arts of War', -380, -8.6, 0.35], ['arts_of_peace_music', 'The Arts of Peace', -382, -47.6, -0.25], ['arts_of_peace_aspiration', 'The Arts of Peace', -385.2, -37.4, -0.25]])
    put(id, name, a, b, [1.5, 0.9, 1.0], (m) => { plinth(m, 'granite', 1.0, 0.56, 1.0); for (let i = 0; i < 9; i++) m.box('granite', 0.07, 0.07, 0.6, -0.5 + (i + 0.5) / 9, 0.74, 0, 'tb'); figure(m, 'gilded', 'gold', 0.5, -0.04, 1.0, 0.06, PI / 2); figure(m, 'robed_stand_b', 'gold', 0.5, 0.16, 1.0, -0.2, PI / 2); }, { ry: r, hp: 24, lift: 'GRANITE PLINTH', power: 0.9 });
  put('john_ericsson_memorial', 'John Ericsson Memorial', -343.2, 26, [2.2, 2.2, 1.5], (m) => {
    m.cyl('pink', 1.5, 1.5, 0.05, 24, 0, 0, 0).cyl('pink', 1.3, 1.3, 0.05, 24, 0, 0.05, 0).cyl('pink', 1.1, 1.1, 0.06, 24, 0, 0.1, 0); m.lathe('pink', [[0.62, 0.16], [0.6, 0.42], [0.42, 0.46], [0.3, 0.6], [0.2, 0.9], [0.26, 1.2], [0.16, 1.42], [0.001, 1.5]], 10); figure(m, 'gent_seat', 'pink', 0.52, 0, 0.16, 0.62); for (let i = 0; i < 3; i++) { const a = -PI / 2 + (i - 1) * 1.25; figure(m, ['robed_stand', 'robed_stand_b', 'spirit'][i], 'pink', 0.46, cos(a) * 0.36, 0.44, sin(a) * 0.36, PI / 2 - a); }
  }, { hp: 28, lift: 'PINK GRANITE SHAFT', power: 0.9 });
  // Vietnam: a flag, the stands with the books of names, the women's round terrace, the servicemen's low base
  flagpole(S, 'vietnam_flagpole', '', -319.6, -57.2, 3.6, 'flag', { as: 'vietnam_wall', lift: undefined });
  for (const [a, b] of [[-322, -61.5], [-290.6, -62.4]]) put('vietnam_directory', '', a, b, [0.3, 0.2, 0.22], (m) => m.box(IRON, 0.05, 0.18, 0.05, 0, 0, 0).quad(STEEL, [-0.13, 0.16, 0.08], [0.13, 0.16, 0.08], [0.13, 0.22, -0.06], [-0.13, 0.22, -0.06]).box(IRON, 0.27, 0.02, 0.05, 0, 0.17, 0), { hp: 3, soft: true, as: 'vietnam_wall' });
  put('three_servicemen', 'The Three Servicemen', -326.4, -59.4, [1.0, 0.7, 0.16], (m) => m.lathe('granite', [[0.62, 0], [0.62, 0.08], [0.5, 0.1], [0.46, 0.16], [1e-6, 0.16]], 7).at(0, 0, 2.09, () => { figure(m, 'serviceman_a', 'bronze', 0.47, 0, 0.16, 0.12); figure(m, 'serviceman_b', 'bronze', 0.47, 0.27, 0.16, -0.04, 0.12); figure(m, 'serviceman_c', 'bronze', 0.47, -0.27, 0.16, 0, -0.1); }), { hp: 12 });
  put('vietnam_womens_memorial', "Vietnam Women's Memorial", -294, -56.4, [1.0, 1.0, 0.2], (m) => {
    m.cyl('granite', 0.78, 0.78, 0.05, 24, 0, 0, 0); for (const [a, b, y, r] of [[-0.17, 0, 0, 0.2], [0.17, 0, 0, 0.2], [0, 0, 0, 0.2], [0.05, -0.02, 0.09, 0.17], [-0.12, -0.03, 0.09, 0.15], [0.28, 0.1, 0, 0.14]]) ball(m, 'sBronze', r, a, 0.08 + y, b, 8, 0.45);
    figure(m, 'nurse_sit', 'bronze', 0.46, 0, 0.05, 0.0); figure(m, 'wounded', 'bronze', 0.46, 0.44, 0.17, 0.17, PI / 2); figure(m, 'nurse_up', 'bronze', 0.46, 0.2, 0.05, -0.34, 2.3); figure(m, 'nurse_kneel', 'bronze', 0.46, -0.34, 0.05, -0.36, PI + 0.5);
  }, { hp: 12 });
  stoneArc(S, 'vietnam_womens_memorial', "Vietnam Women's Memorial", -294, -56.4, 1.5, -0.6, 3.7, 7);
  // (the footbridge to the signers' island)
  put('signers_bridge', '', -223.3, -71.95, [0.9, 3, 0.3], (m) => { m.box(0x7a6448, 0.9, 0.05, 3, 0, 0.07, 0); for (const s of [-1, 1]) { m.box(0x6a563c, 0.03, 0.03, 3, s * 0.43, 0.32, 0); for (let i = 0; i < 6; i++) m.box(0x6a563c, 0.035, 0.26, 0.035, s * 0.43, 0.08, -1.45 + i * 0.58, 'b'); } }, { hp: 9, soft: true, afloat: 1, tint: 0x7a6448 });
  // the fifty-six signers: a low arc of rose granite blocks on the island
  for (let i = 0; i < 14; i++) { const a = PI + 0.12 + (i < 7 ? i : i + 2) * (PI - 0.24) / 15, r = 2.15; put('signers_memorial', '56 Signers of the Declaration of Independence Memorial', -223 + cos(a) * r, -68 + sin(a) * r, [0.44, 0.3, 0.14], (m) => { for (const q of [-1.5, -0.5, 0.5, 1.5]) m.box('pink', 0.092, 0.1, 0.2, q * 0.11, 0, 0).quad('pink', [q * 0.11 - 0.046, 0.1, 0.1], [q * 0.11 + 0.046, 0.1, 0.1], [q * 0.11 + 0.046, 0.16, -0.1], [q * 0.11 - 0.046, 0.16, -0.1]); }, { ry: -PI / 2 - a, hp: 5 }); }
  { // Desert Shield and Desert Storm (opened in October 2026): walls of stone curved like dunes about a grove, the shield of the coalition with water welling from under it
    const id = 'desert_storm_memorial', nm = 'National Desert Storm and Desert Shield Memorial', x = -358.4, z = -81.8, SAND = [0xc9ad80, 0xbfa274, 0xd2b88c];
    for (const [cx, cz, r, a0, a1, n, h] of [[x - 0.6, z + 0.4, 4.9, 0.75, 3.1, 12, 0.62], [x - 0.8, z + 0.2, 4.9, 3.4, 4.9, 8, 0.5], [x + 0.2, z - 0.1, 2.75, 1.7, 3.9, 6, 0.36]]) arc(id, nm, cx, cz, r, a0, a1, n, [0.5, h], (m, w, i) => {
      const H = (t) => 0.1 + (h - 0.1) * sin(PI * t) ** 0.8, a = H(i / n), b = H((i + 1) / n), u = w / 2 + 0.02, k = 0.26, S1 = SAND[i % 3]; // (steep within, a long slope without)
      m.quad(S1, [-u, 0, k], [u, 0, k], [u, b, 0.06], [-u, a, 0.06]).quad(SAND[2], [-u, a, 0.06], [u, b, 0.06], [u, b, -0.06], [-u, a, -0.06]).quad(S1, [u, 0, -0.12], [-u, 0, -0.12], [-u, a, -0.06], [u, b, -0.06]).quad(S1, [u, 0, k], [u, 0, -0.12], [u, b, -0.06], [u, b, 0.06]).quad(S1, [-u, 0, -0.12], [-u, 0, k], [-u, a, 0.06], [-u, a, -0.06]);
    }, { hp: 10, tint: 0xc4a878, phone: 1 });
    const b = put(id, nm, x, z, [1.9, 1.9, 0.4], (m) => { m.lathe(0x8d7552, [[0.98, 0], [0.98, 0.09], [0.88, 0.09], [0.86, 0.05]], 28).disc(WATER, 0.87, 28, 0, 0.065, 0).lathe(0xb08a50, [[0.62, 0.1], [0.6, 0.16], [0.4, 0.27], [0.12, 0.33], [0.001, 0.34]], 28); for (let i = 0; i < 12; i++) { const a = i * PI / 6; m.at(cos(a) * 0.5, sin(a) * 0.5, -a, () => m.box(0x7c5e34, 0.14, 0.012, 0.02, 0, 0.215, 0, 'b')); } }, { hp: 22, tint: 0xb08a50, phone: 1 });
    jets.of(b, (j) => j.spill(x, z, 0.62, 0.13, 0.06, 0.12, 18)); }
  { // Korea: the field and its nineteen men in their capes, a patrol coming out of the trees, the mural wall, the round pool with the names about it
    const id = 'korean_war_memorial', nm = 'Korean War Veterans Memorial', A = [-303.4, 5.4], N0 = [-312.4, -1.6], S0 = [-312.4, 6.1], at = (t, s) => [0, 1].map((c) => (N0[c] + (S0[c] - N0[c]) * s) * (1 - t) + A[c] * t), mid = [-308, 2.4];
    put(id, nm, ...mid, [8.8, 7, 0.1], (m) => {
      const o = ([x, z]) => [x - mid[0], z - mid[1]]; m.cap('granite', [[[A[0] + 0.6, A[1] + 0.35], [N0[0] - 0.2, N0[1] - 0.35], [S0[0] - 0.2, S0[1] + 0.2]].map(o)], 0.058).cap(0x3f5a30, [[A, N0, S0].map(o)], 0.07);
      for (let i = 0; i < 9; i++) { const t = 0.04 + i * 0.105, [a, b] = o(at(t, 0.02)), [e, f] = o(at(t, 0.98)); m.at((a + e) / 2, (b + f) / 2, Math.atan2(-(f - b), e - a), () => m.box('granite', Math.hypot(e - a, f - b), 0.03, 0.13, 0, 0.056, 0, 'b')); }
      if (!m.far) for (let i = 0; i < 120; i++) { const t = (i * 0.618) % 1 * 0.92, s = (i * 0.7549) % 1, [a, b] = o(at(t, 0.03 + s * 0.94)); m.lathe(i % 3 ? 0x4c6b3a : 0x3d5a38, [[0.12, 0.07], [0.1, 0.11], [0.001, 0.14]], 5, a, b); }
      PATROL.forEach(([t, s, r], i) => { const [a, b] = o(at(t, s)); figure(m, ['korea_a', 'korea_b', 'korea_c'][i * 7 % 3], 'steel', LIFE * 1.06, a, 0.07, b, 1.26 + r); });
    }, { hp: 30, tint: 0x6a7a58, phone: 1 });
    run(id, nm, [-312.8, 7], [-301.2, 6.85], [0.14, 0.55], (m, w) => { m.box(0x1a1c20, w, 0.55, 0.1); for (let i = 0; i < Math.round(w / 0.24); i++) m.box(0x34383d, 0.07 + (i % 3) * 0.02, 0.1 + (i % 4) * 0.03, 0.104, -w / 2 + 0.12 + i * 0.24, 0.2 + ((i * 5) % 3) * 0.07, 0, 'tb'); }, { hp: 16, tint: 0x33363a, phone: 1 }, 1.9);
    // (the Wall of Remembrance, 2022: a hundred slabs of granite leaning in, a gap in the ring at the field's point)
    const c = [-299.35, 6];
    arc(id, nm, c[0], c[1], 4.1, -2.6, 2.4, 34, [0.2, 0.24], (m, w) => {
      m.quad('granite', [-w / 2, 0, 0.12], [w / 2, 0, 0.12], [w / 2, 0.22, -0.02], [-w / 2, 0.22, -0.02]).quad(0x74797c, [w / 2, 0, -0.08], [-w / 2, 0, -0.08], [-w / 2, 0.22, -0.02], [w / 2, 0.22, -0.02]).quad('granite', [w / 2, 0, 0.12], [w / 2, 0, -0.08], [w / 2, 0.22, -0.02], null).quad('granite', [-w / 2, 0, -0.08], [-w / 2, 0, 0.12], [-w / 2, 0.22, -0.02], null);
      for (let i = 1; i < 4; i++) m.quad(0x565b5e, [-w / 2 + w * i / 4 - 0.004, 0.004, 0.126], [-w / 2 + w * i / 4 + 0.004, 0.004, 0.126], [-w / 2 + w * i / 4 + 0.004, 0.222, -0.012], [-w / 2 + w * i / 4 - 0.004, 0.222, -0.012]);
    }, { hp: 6 });
    put(id, nm, c[0], c[1], [3.8, 3.8, 0.1], (m) => m.lathe(0x1b1d20, [[1.95, 0], [1.95, 0.1], [1.8, 0.1], [1.78, 0.07]], 36).disc(0x141c20, 1.79, 36, 0, 0.075, 0), { hp: 24, tint: 0x3a3e42, phone: 1 }); flagpole(S, id, nm, -302.2, 6.2, 2.4, 'flag', { as: id, lift: undefined }); }
  { // Einstein on his bench of white granite, the map of the sky at his feet
    const l = lm('einstein_memorial'); put('einstein_memorial', 'Albert Einstein Memorial', l.x, l.z, [2.9, 2.9, 0.3], (m) => {
      m.cyl(0x55585c, 1.45, 1.45, 0.06, 36); for (let i = 0; i < (m.far ? 0 : 170); i++) { const a = i * 2.39996, r = 1.36 * Math.sqrt(((i * 0.7549 + 0.31) * (1 + (i % 7) * 0.37)) % 1), q = i % 9 ? 0.012 : 0.026; m.box(0xe6e8ea, q, 0.012, q, cos(a) * r, 0.06, sin(a) * r, 'b'); }
      for (let i = 0; i < 9; i++) for (const [r, y] of [[1.36, 0.28], [1.2, 0.2], [1.04, 0.12]]) { const a = PI + 0.32 + i * (PI - 0.64) / 8; m.at(cos(a) * r, sin(a) * r, -a + PI / 2, () => m.box('white', 0.46 * r / 1.2, y, 0.17, 0, 0, 0, 'b')); }
      figure(m, 'einstein', 'bronze', 0.78, -0.02, 0.04, -1.02);
    }, { hp: 26, phone: 1 }); }
}

function basinShore(S) {
  const { put, run, jets } = S, lm = (id) => S.c.L.landmarks.find((l) => l.id === id);
  put('japanese_lantern', 'Japanese Lantern', -197, 32.4, [0.5, 0.5, 0.5], (m) => {
    m.lathe('granite', [[0.2, 0], [0.2, 0.05], [0.07, 0.08], [0.06, 0.24], [0.14, 0.28], [0.14, 0.31], [0.1, 0.31], [0.1, 0.4], [0.24, 0.41], [0.2, 0.45], [0.05, 0.49], [0.001, 0.54]], 6); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; ball(m, 'granite', 0.05, cos(a) * 0.34, 0.02, sin(a) * 0.34, 5, 0.6); }
  }, { hp: 9, lift: 'STONE LANTERN', power: 0.6 });
  { // Roosevelt's four rooms: walls of rough red granite, a block at a time, behind each of the four pools a fall in steps
    const id = 'fdr_memorial', nm = 'Franklin Delano Roosevelt Memorial', RED = [0x8a5648, 0x7c4c40, 0x966252], ry = -0.764, U = [cos(ry), -sin(ry)], V = [sin(ry), cos(ry)], o = { hp: 26, tint: 0x8a5a4c, phone: 1, H: 1 };
    const rough = (m, w, h, seed) => { const n = Math.max(1, Math.round(w / 0.5)), k = Math.max(2, Math.round(h / 0.17)); for (let j = 0; j < k; j++) { let x = -w / 2; for (let i = 0; i < n + (j % 2); i++) { const e = j % 2 && (i === 0 || i === n) ? w / n / 2 : w / n, q = Math.abs((i * 7 + j * 13 + seed) * 0.618) % 1; m.box(RED[Math.floor(q * 3)], e, h / k, 0.42 + q * 0.12, x + e / 2, j * h / k, 0, 'b'); x += e; } } };
    const wall = (a, b, h) => run(id, nm, a, b, [0.6, h], (m, w, i) => rough(m, w, h, i * 5 + Math.round(a[0] * 3)), o, 2.4);
    for (const [px, pz, l, r, h] of [[-229.4, 106, 4.4, 3.4, 0.72], [-219.7, 111.2, 4, 1.6, 0.6], [-214.3, 115.4, 1.6, 1.4, 0.76], [-208.9, 119, 1.8, 4, 0.68]]) {
      const w = 1.7, q = (u, v) => [px + U[0] * u + V[0] * v, pz + U[1] * u + V[1] * v]; wall(q(-w / 2 - l, 0.9), q(-w / 2 - 0.1, 0.9), h); wall(q(w / 2 + 0.1, 0.9), q(w / 2 + r, 0.9), h); if (l > 3) wall(q(-w / 2 - l, 0.5), q(-w / 2 - l, -1.7), h * 0.9); if (r > 3) wall(q(w / 2 + r, 0.5), q(w / 2 + r, -1.4), h * 0.8);
      const b = put(id, nm, ...q(0, 0.4), [w, 2.4, h], (m) => { for (let s = 0; s < 5; s++) for (let i = 0; i < 4; i++) m.box(RED[(s + i) % 3], w / 4 + 0.01, h * (1 - s * 0.19), 0.24, (i - 1.5) * w / 4, 0, -0.6 + s * 0.24 + ((i * 3 + s) % 3) * 0.05, 'b'); m.box(0x5a3a32, w * 1.5, 0.1, 1.1, 0, 0, 1.0, 'b').box(WATER, w * 1.36, 0.012, 0.96, 0, 0.1, 1.0, 'b'); }, { ...o, ry: ry + PI, hp: 24 });
      if (b) jets.of(b, (j) => { for (let s = 0; s < 5; s++) { const v = 0.4 + 0.6 - s * 0.24 - 0.17; j.fall(q(w * 0.45, v), q(-w * 0.45, v), h * (1 - s * 0.19), s < 4 ? h * (1 - (s + 1) * 0.19) : 0.1, -0.1); } });
    }
    { const q = (px, pz, u, v) => [px + U[0] * u + V[0] * v, pz + U[1] * u + V[1] * v], f = { ...o, ry: ry + PI, H: 1 }; // (the breadline at its closed door; the president in his cloak, his dog beside him)
      put(id, nm, ...q(-219.7, 111.2, -2.7, 0.42), [1.9, 0.44, 0.8], (m) => { m.box(0x6b4a40, 2.0, 0.03, 0.5, 0, 0, 0, 'b'); for (let i = 0; i < 5; i++) figure(m, i % 2 ? 'breadliner_b' : 'breadliner', 'bronze', LIFE * 1.05, -0.74 + i * 0.36, 0.03, (i % 3 - 1) * 0.04, PI / 2 + (i % 2 ? 0.14 : -0.1)); }, { ...f, hp: 12 });
      put(id, nm, ...q(-214.3, 115.4, 1.62, 0.3), [1.0, 0.8, 0.85], (m) => { m.box(0x6b4a40, 1.3, 0.05, 1.0, 0, 0, 0.1, 'b'); figure(m, 'roosevelt', 'bronze', 0.6, -0.14, 0.05, -0.08); figure(m, 'fala', 'bronze', 0.6, 0.4, 0.05, 0.12, 0.3); }, { ...f, hp: 14 }); }
    for (const [a, b, h] of [[[-244.3, 94.8], [-240.8, 91.2], 0.7], [[-231.3, 102.3], [-229.7, 100.6], 0.6], [[-238.4, 91.6], [-234.2, 94.6], 0.62], [[-225.4, 100.8], [-221.6, 103.6], 0.6], [[-212.6, 107.4], [-209.4, 109.8], 0.6]]) wall(a, b, h); }
  put('george_mason_memorial', 'George Mason Memorial', -154.8, 188.9, [3.2, 0.9, 0.96], (m) => {
    for (let i = 0; i < 8; i++) m.box(0x5a4632, 0.05, 0.88, 0.05, -1.5 + i * 3 / 7, 0, i % 2 ? 0.32 : -0.32, 'tb'); m.box(0x5a4632, 3.2, 0.04, 0.05, 0, 0.88, 0.32).box(0x5a4632, 3.2, 0.04, 0.05, 0, 0.88, -0.32); for (let i = 0; i < 16; i++) m.box(0x6a543c, 0.035, 0.035, 0.8, -1.55 + i * 3.1 / 15, 0.92, 0); m.box('lime', 1.1, 0.2, 0.24, 0, 0, 0.05); figure(m, 'mason', 'bronze', 0.5, 0.05, 0, 0.06); for (let i = 0; i < 3; i++) m.box('sBronze', 0.12 - i * 0.02, 0.025, 0.09, -0.32, 0.2 + i * 0.025, 0.05, 'b'); // (his books; his hat hangs on his stick in life)
  }, { hp: 12, soft: true });
  { const b = put('george_mason_pool', 'George Mason Memorial', -154.8, 191.6, [1.9, 1.9, 0.12], (m) => basin(m, 'granite', 0.92, 0.12), { hp: 14 }); jets.of(b, (j) => j.up(-154.8, 0.08, 191.6, 0.5, 0.07)); }
  put('cuban_friendship_urn', 'Cuban Friendship Urn', -143.0, 209.1, [0.5, 0.5, 0.62], (m) => m.box('marble', 0.4, 0.08, 0.4).lathe('marble', [[0.14, 0.08], [0.12, 0.3], [0.17, 0.34], [0.1, 0.37], [0.18, 0.47], [0.22, 0.56], [0.14, 0.6], [0.001, 0.62]], 14), { hp: 9, lift: 'MARBLE URN', power: 0.6 });
  // seven gulls over a wave that breaks, cast aluminium
  put('navy_merchant_marine_memorial', 'Navy - Merchant Marine Memorial', -299, 259, [3.4, 1.9, 2.2], (m) => {
    const W = STEEL, both = (a, b, c, d) => m.quad(W, a, b, c, d).quad(W, ...(d ? [b, a, d, c] : [b, a, c, null])), crest = (k) => Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-1.5 + t * 2.7, 0.22 + sin(t * PI * 0.62) ** 2 * (0.8 - Math.abs(k) * 0.4) + (t > 0.8 ? -(t - 0.8) * 0.7 : 0), k * 0.62 + sin(t * 5) * 0.05]; });
    for (let i = 0; i < 3; i++) m.box(0x4f6a5c, 3.6 - i * 0.3, 0.07, 2.0 - i * 0.24, 0, i * 0.07, 0, 'b'); for (const k of [-1, -0.5, 0, 0.5, 1]) tube(m, W, crest(k), [0.1, 0.24, 0.3, 0.3, 0.27, 0.22, 0.16, 0.1, 0.02], 7);
    for (let i = 0; i < 7; i++) {
      const x = -0.4 + i * 0.2, y = 1.15 + i * 0.14 + (i % 2) * 0.1, z = [0.1, -0.3, 0.25, -0.12, 0.3, -0.28, 0][i], r = 0.26 + (i % 3) * 0.03; tube(m, W, [[x - 0.13, y - 0.02, z], [x, y, z], [x + 0.14, y + 0.03, z]], [0.012, 0.04, 0.012], 6); tube(m, W, [[x, y, z], [x - 0.1, 0.9 + i * 0.03, z * 0.6]], [0.012, 0.018], 4);
      for (const s of [-1, 1]) { const q = z + s * r * 0.55; both([x - 0.06, y + 0.01, z], [x + 0.06, y + 0.02, z], [x + 0.03, y + 0.17, q], [x - 0.05, y + 0.17, q]); both([x - 0.05, y + 0.17, q], [x + 0.03, y + 0.17, q], [x - 0.1, y + 0.1, z + s * r * 1.2], null); }
    }
  }, { hp: 34, lift: 'WAVES AND GULLS', power: 1.2, H: 2.2 });
  // the rough red stone in its grove of pines
  put('lbj_monolith', 'Lyndon Baines Johnson Memorial Grove', -369.5, 208, [1.0, 0.7, 1.16], (m) => m.lathe(0x9a5a4a, [[0.5, 0], [0.46, 0.3], [0.44, 0.8], [0.34, 1.08], [0.12, 1.16], [0.001, 1.14]], 6, 0, 0, { a0: 0.4, a1: 0.4 + 2 * PI }), { hp: 22, lift: 'GRANITE MONOLITH', power: 1 });
  { // Banneker's overlook: the low dome of green granite the water runs down (the drive round it is wider here than in life)
    const x = 70, z = 139, b = put('banneker_fountain', 'Banneker Fountain', x, z, [3.8, 3.8, 0.36], (m) => m.lathe(0x3f4a44, [[2.0, 0], [2.0, 0.09], [1.88, 0.09], [1.86, 0.05]], 36).disc(WATER, 1.87, 36, 0, 0.065, 0).lathe(0x4a5650, [[1.45, 0.05], [1.45, 0.12], [0.9, 0.23], [0.26, 0.3], [0.22, 0.27], [0.001, 0.27]], 36), { hp: 34, lift: 'GRANITE FOUNTAIN', power: 1.2, phone: 1 });
    if (b) jets.of(b, (j) => { j.up(x, 0.27, z, 1.5, 0.12); for (let i = 0; i < 6; i++) { const a = i * PI / 3; j.up(x + cos(a) * 0.14, 0.27, z + sin(a) * 0.14, 1.15, 0.08); } j.spill(x, z, 1.45, 0.13, 0.06, 0.04, 22); }); }
  // the Lobsterman of Maine on his ledge of rock
  put('maine_lobsterman', 'Maine Lobsterman', 50.4, 162.9, [0.7, 0.5, 0.2], (m) => m.lathe('granite', [[0.44, 0], [0.42, 0.12], [0.34, 0.2], [1e-6, 0.2]], 7).at(0, 0, 0, () => figure(m, 'lobsterman', 'bronze', LIFE * 1.05, 0, 0.18, -0.06, 0.4)), { hp: 9, lift: 'GRANITE LEDGE', power: 0.5 });
}

function hill(S) {
  const { put, run, arc, jets } = S, lm = (id) => S.c.L.landmarks.find((l) => l.id === id);
  { const l = lm('peace_monument'), b = put('peace_monument', 'Peace Monument', l.x, l.z, [2.6, 2.6, 1.85], (m) => {
    m.lathe('marble', [[1.3, 0], [1.26, 0.14], [1.32, 0.16], [1.32, 0.2], [1.16, 0.2], [1.14, 0.1]], 28).disc(WATER, 1.15, 28, 0, 0.15, 0); m.box('marble', 1.0, 0.2, 1.0, 0, 0.1, 0).box('marble', 0.8, 0.5, 0.8, 0, 0.3, 0); for (const s of [-1, 1]) m.box('marble', 0.34, 0.36, 0.44, s * 0.5, 0.3, 0);
    m.box('marble', 0.92, 0.08, 0.92, 0, 0.8, 0).box('marble', 0.56, 0.72, 0.56, 0, 0.88, 0).box('marble', 0.4, 0.4, 0.58, 0, 1.0, 0, 'tb').box('marble', 0.72, 0.1, 0.72, 0, 1.6, 0).box('marble', 0.4, 0.14, 0.5, 0, 1.7, 0); for (const s of [-1, 1]) figure(m, s > 0 ? 'robed_stand' : 'robed_stand_b', 'marble', 0.42, 0, 1.84, s * 0.13, -PI / 2 + s * 0.35).at(0, 0, 0, () => figure(m, 'robed_stand_b', 'marble', 0.4, s * 0.52, 0.66, 0, s * PI / 2)); // (Grief weeps on History's shoulder; Victory below, and Peace at the back)
  }, { hp: 40, lift: 'MARBLE MONUMENT', power: 1.1, phone: 1 }); if (b) jets.of(b, (j) => { for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; j.arc([l.x + cos(a) * 0.62, 0.34, l.z + sin(a) * 0.62], [l.x + cos(a) * 1.02, 0.16, l.z + sin(a) * 1.02], 0.06, 0.05); } }); }
  { const l = lm('garfield_monument'); put('garfield_monument', 'James A. Garfield Monument', l.x, l.z, [2.0, 2.0, 1.25], (m) => {
    m.cyl('granite', 1.0, 1.0, 0.06, 28).cyl('granite', 0.88, 0.88, 0.06, 28, 0, 0.06, 0); m.lathe('pink', [[0.74, 0.12], [0.72, 0.36], [0.5, 0.42], [0.4, 0.5], [0.36, 1.06], [0.46, 1.12], [0.46, 1.2], [1e-6, 1.24]], 20);
    for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.5; m.at(cos(a) * 0.62, sin(a) * 0.62, -a, () => m.box('pink', 0.3, 0.34, 0.4, 0, 0.12, 0)); m.at(cos(a + 1.05) * 0.42, sin(a + 1.05) * 0.42, -a - 1.05, () => m.box(VERD, 0.04, 0.2, 0.26, 0, 0.66, 0)); figure(m, ['robed_man', 'judge', 'robed_man'][i], 'bronze', 0.4, cos(a) * 0.58, 0.46, sin(a) * 0.58, PI / 2 - a); } figure(m, 'gent_a', 'bronze', 0.52, 0, 1.23, 0, -2.0);
    // (the scholar, the statesman and the soldier sit about his pedestal)
  }, { hp: 32, lift: 'GRANITE PEDESTAL', power: 1, phone: 1 }); }
  { // Bartholdi's cast-iron fountain: three nymphs hold the upper basin; the lamps on the rim, the water
    const l = lm('bartholdi_fountain'), b = put('bartholdi_fountain', 'Bartholdi Fountain', l.x, l.z, [2.6, 2.6, 1.85], (m) => {
      m.lathe('granite', [[1.0, 0], [0.96, 0.16], [0.8, 0.2], [0.7, 0.3]], 24); m.lathe('white', [[0.66, 0.3], [0.5, 0.36], [0.24, 0.5], [0.2, 0.74], [0.26, 0.98], [0.5, 1.02], [1.04, 1.18], [1.1, 1.26], [1.02, 1.25], [0.96, 1.2]], 24).disc(WATER, 0.98, 24, 0, 1.22, 0);
      m.lathe('white', [[0.18, 1.2], [0.1, 1.3], [0.12, 1.46], [0.44, 1.56], [0.46, 1.59], [0.4, 1.57]], 16).lathe('white', [[0.05, 1.56], [0.07, 1.66], [0.13, 1.72], [0.05, 1.82], [0.001, 1.85]], 10);
      for (let i = 0; i < 12; i++) { const a = i * PI / 6; m.lathe('white', [[0.02, 1.25], [0.015, 1.38]], 5, cos(a) * 1.02, sin(a) * 1.02); ball(m, 0xf2ecd6, 0.05, cos(a) * 1.02, 1.42, sin(a) * 1.02, 7); } for (let i = 0; i < 6; i++) { const a = i * PI / 3; m.at(cos(a) * 0.62, sin(a) * 0.62, -a, () => m.box('white', 0.16, 0.12, 0.14, 0, 0.28, 0)); }
      for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.5; figure(m, 'hebe', 'white', 0.46, cos(a) * 0.36, 0.38, sin(a) * 0.36, PI / 2 - a); }
    }, { hp: 30, lift: 'BARTHOLDI FOUNTAIN', power: 1.1, phone: 1 });
    if (b) jets.of(b, (j) => { j.spill(l.x, l.z, 1.08, 1.24, 0.08, 0.08, 14).spill(l.x, l.z, 0.45, 1.58, 1.24, 0.05, 8); for (let i = 0; i < 6; i++) { const a = i * PI / 3; j.arc([l.x + cos(a) * 0.72, 0.36, l.z + sin(a) * 0.72], [l.x + cos(a) * 1.6, 0.06, l.z + sin(a) * 1.6], 0.14, 0.06); } }); }
  { // the two cranes held in wire over a stone, a curving wall about them, the pool with its five rocks
    const id = 'japanese_american_memorial', nm = 'Japanese American Memorial', x = 338, z = -143.9;
    put(id, nm, x, z, [0.9, 0.9, 1.15], (m) => {
      m.lathe('granite', [[0.62, 0], [0.62, 0.06], [0.5, 0.08], [0.5, 0.12]], 20).disc('granite', 0.5, 20, 0, 0.12, 0); m.box('marble', 0.2, 0.62, 0.2, 0, 0.12, 0, 'b');
      for (const s of [-1, 1]) { tube(m, VERD, [[0, 0.76, s * 0.02], [s * 0.05, 0.88, s * 0.05], [s * 0.04, 1.02, s * 0.05], [s * 0.1, 1.09, s * 0.05]], [0.05, 0.055, 0.02, 0.006], 7); for (const k of [-1, 1]) { const T = [k * 0.26, 1.06 - (s > 0 ? 0.1 : 0), s * 0.2], P = [0, 0.82, 0], Q = [k * 0.08, 0.9, s * 0.04]; m.quad(VERD, P, Q, T, null).quad(VERD, Q, P, T, null); } }
      for (let i = 0; i < 3; i++) tube(m, IRON, Array.from({ length: 11 }, (_, q) => { const a = q / 10 * 6.283 + i; return [cos(a) * 0.12, 0.78 + i * 0.05 + sin(a * 2) * 0.03, sin(a) * 0.12]; }), 0.006, 3);
    }, { hp: 12, lift: 'BRONZE CRANES', power: 0.7 });
    arc(id, nm, x, z, 1.9, 1.7, 5.1, 8, [0.14, 0.44], (m, w) => m.box('granite', w, 0.4, 0.12).box('granite', w + 0.01, 0.05, 0.16, 0, 0.4, 0), { hp: 10 });
    for (const [a, b, r] of [[341.4, -144.4, 0.3], [342.1, -144.9, 0.22], [340.7, -144.9, 0.2], [341.6, -143.8, 0.17], [340.2, -144.2, 0.24]]) put(id, '', a, b, [r * 2, r * 2, r], (m) => ball(m, 'granite', r, 0, r * 0.35, 0, 8, 0.75), { hp: 7, lift: 'BOULDER', power: 0.6 }); }
  // the wheat that thins to nothing, cast in bronze; the goddess of democracy with her torch
  put('holodomor_memorial', 'Holodomor Memorial', 354.0, -209.3, [2.0, 0.4, 0.62], (m) => {
    m.box('granite', 2.1, 0.08, 0.5); m.box(BRONZE, 1.8, 0.5, 0.12, 0, 0.08, 0); for (let i = 0; i < 26; i++) { const t = i / 25, x = -0.86 + t * 1.72; for (const s of [-1, 1]) m.box(0x6b5636, 0.022, 0.44 - t * 0.2, 0.02, x, 0.1, s * 0.064, 'tb').box(0x7d6640, 0.036, 0.13, 0.03, x, 0.4 - t * 0.2, s * (0.074 - t * 0.012)); }
  }, { ry: 0.36, hp: 18, phone: 1 });
  put('victims_of_communism_memorial', 'Victims of Communism Memorial', 311.2, -232.1, [0.7, 0.7, 0.42], (m) => { plinth(m, 'granite', 0.42, 0.42, 0.42); figure(m, 'goddess', 'bronze', 0.5, 0, 0.42, 0); }, { hp: 12 });
  { // Judiciary Square: two long low walls of blue-grey marble with the names, lions of bronze at their ends
    const id = 'law_enforcement_officers_memorial', nm = 'National Law Enforcement Officers Memorial', x = 215.9, z = -194.2;
    for (const s of [-1, 1]) {
      const E = (t) => [x + s * cos(t) * 5.9, z + sin(t) * 7.4];
      for (const [a0, a1] of [[0.2, 1.12], [-1.12, -0.2]]) for (let i = 0; i < 5; i++) run(id, nm, E(a0 + (a1 - a0) * i / 5), E(a0 + (a1 - a0) * (i + 1) / 5), [0.2, 0.22], (m, w) => m.box(0x8b939c, w + 0.02, 0.19, 0.12).box(0x9aa2aa, w + 0.04, 0.03, 0.18, 0, 0.19, 0), { hp: 8, tint: 0x9098a0, phone: 1 }, 9);
      for (const t of [-1.2, -0.12, 0.12, 1.2]) put(id, nm, ...E(t), [0.62, 0.34, 0.5], (m) => { m.box('granite', 0.7, 0.2, 0.36); m.at(0, 0, 0, () => lion(m, 0x5c4a34, 0.46), 0.2); }, { ry: s > 0 ? PI : 0, hp: 10, lift: 'BRONZE LION', power: 0.7 });
    }
    put(id, nm, x, z + 1.4, [1.5, 1.5, 0.1], (m) => m.lathe(0x7f8890, [[0.75, 0], [0.75, 0.06], [0.4, 0.07], [0.38, 0.09], [1e-6, 0.1]], 24), { hp: 14 }); jets.of(null, (j) => { for (let i = 0; i < 5; i++) j.up(x, 0.06, -188.8 + i * 0.7, 0.34, 0.05); }); }
  put('lincoln_flannery', 'Abraham Lincoln, 1868', 215.5, -155.6, [0.8, 0.8, 0.5], (m) => m.cyl('marble', 0.5, 0.5, 0.05, 20).lathe('marble', [[0.3, 0.05], [0.28, 0.12], [0.2, 0.16], [0.19, 0.42], [0.26, 0.46], [0.26, 0.5], [1e-6, 0.5]], 16).at(0, 0, 0, () => figure(m, 'gent_a', 'marble', 0.46, 0, 0.5, 0)), { hp: 12, lift: 'MARBLE PLINTH' });
  { const b = put('darlington_fountain', 'Darlington Memorial Fountain', 200, -161.6, [1.5, 1.5, 0.4], (m) => { basin(m, 'granite', 0.72, 0.16); m.box('marble', 0.26, 0.4, 0.26); }, { hp: 13, lift: 'FOUNTAIN' }); if (b) jets.of(b, (j) => { for (let i = 0; i < 4; i++) { const a = i * PI / 2; j.arc([200 + cos(a) * 0.14, 0.26, -161.6 + sin(a) * 0.14], [200 + cos(a) * 0.5, 0.12, -161.6 + sin(a) * 0.5], 0.08, 0.04); } }); }
}

/** The relief of the First World War, left to right: [how far along, who, the way he looks (0: out of the wall), behind the rest]. */
const JOURNEY = [[0.02, 'nurse', 0.9], [0.055, 'doughboy_c', -0.7], [0.095, 'nurse', -0.9], [0.13, 'doughboy_c', 0.9], [0.165, 'doughboy', 1.2], [0.2, 'doughboy_c', 1.3, 1], [0.225, 'doughboy', 1.35], [0.27, 'doughboy_b', 1.5], [0.3, 'doughboy_b', 1.2, 1], [0.335, 'doughboy_b', 1.45], [0.37, 'doughboy', 1.0, 1], [0.4, 'doughboy_b', 1.3], [0.44, 'doughboy_c', 0.6, 1], [0.465, 'doughboy_b', 1.55], [0.5, 'fallen', 0.7], [0.535, 'nurse', -0.7], [0.56, 'doughboy_c', 0.2, 1], [0.59, 'fallen', -0.5], [0.625, 'nurse', 0.6], [0.65, 'doughboy_c', -0.3, 1], [0.685, 'doughboy_c', 0], [0.72, 'nurse', 0.9, 1], [0.75, 'doughboy', 1.1], [0.785, 'doughboy_c', 1.2, 1], [0.81, 'doughboy', 1.25], [0.845, 'doughboy_c', 1.2, 1], [0.87, 'doughboy', 1.3], [0.91, 'doughboy_c', 1.1], [0.945, 'doughboy_c', 1.3, 1], [0.975, 'nurse', -0.9]];
function avenue(S) {
  const { put, run, arc, jets } = S;
  put('navy_memorial', 'The Lone Sailor', 120.4, -137.0, [0.4, 0.3, 0.8], (m) => figure(m, 'sailor', 'bronze', LIFE * 1.1), { ry: -0.5, hp: 5, lift: 'THE LONE SAILOR', power: 0.5 });
  { // the Navy's: masts with yards and signal flags, water about the granite sea (the sea itself: dcSquares.js)
    const id = 'navy_memorial', nm = 'US Navy Memorial', x = 122.2, z = -136.2, C = [0xc8242c, 0xe8c838, 0x24489a, 0xf0efe8, 0x1c1c20];
    for (const s of [-1, 1]) put(id, nm, x + s * 4.7, z + 2.9, [0.4, 0.4, 4.0], (m) => {
      m.lathe('granite', [[0.26, 0], [0.26, 0.08], [0.1, 0.12]], 12).lathe('white', [[0.055, 0.1], [0.045, 2.4], [0.02, 4.0], [0.001, 4.02]], 8); tube(m, 0xe8e8e4, [[-0.85, 2.6, 0], [0, 2.62, 0], [0.85, 2.6, 0]], [0.012, 0.022, 0.012], 5); tube(m, 0xe8e8e4, [[0, 2.9, 0], [-0.55 * s, 3.35, 0]], [0.018, 0.01], 5);
      m.flag(-0.5 * s, 2.96, 0, 0.42, 'flag', s > 0 ? PI + 0.3 : 0.3, 0.42); for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const t = i / 7, X = e * (0.8 - t * 0.62), Y = 2.5 - t * 1.9; m.box(C[(i + (e > 0 ? 2 : 0)) % 5], 0.17, 0.13, 0.012, X, Y - 0.1, 0).box(C[(i + 3) % 5], 0.08, 0.05, 0.016, X, Y - 0.06, 0); }
    }, { hp: 14, lift: 'SHIP MAST', power: 0.8, H: 4, phone: 1 });
    arc(id, nm, x, z, 4.05, PI * 0.63, PI * 2.37, 20, [0.3, 0.2], (m, w) => m.box('granite', w + 0.04, 0.16, 0.24).box('granite', w + 0.05, 0.04, 0.3, 0, 0.16, 0).box(BRONZE, w * 0.5, 0.09, 0.26, 0, 0.04, 0, 'tb'), { hp: 9, phone: 1 });
    jets.of(null, (j) => { for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const a = -PI / 2 + s * (0.32 + i * 0.145); j.up(x + cos(a) * 4.75, 0.06, z + sin(a) * 4.75, 0.62, 0.06); } for (let i = 0; i < 5; i++) j.up(x + s * (2.6 + i * 0.44), 0.06, z + 4.6, 0.62, 0.06); } }); }
  put('winfield_scott_hancock', 'General Hancock', 135, -126.7, [1.0, 0.7, 1.0], (m) => { plinth(m, 0x8a4c42, 0.72, 0.42, 1.0); figure(m, 'general', 'bronze', 0.46, -0.03, 1.0, 0, PI / 2); }, { ry: -PI / 2 + 0.3, hp: 18, lift: 'GRANITE PEDESTAL', power: 0.8 });
  put('grand_army_monument', 'Grand Army of the Republic Monument', 146.1, -123.7, [1.2, 1.2, 1.55], (m) => {
    for (let i = 0; i < 2; i++) m.box('granite', 1.3 - i * 0.24, 0.06, 1.3 - i * 0.24, 0, i * 0.06, 0, 'b'); m.lathe('granite', [[0.5, 0.12], [0.44, 0.3], [0.34, 0.34], [0.3, 1.2], [0.38, 1.26], [0.38, 1.32], [0.2, 1.42], [0.001, 1.55]], 3, 0, 0, { a0: PI / 6, a1: PI / 6 + 2 * PI }); for (let i = 0; i < 3; i++) m.at(0, 0, i * 2.0944 + PI, () => m.box(VERD, 0.26, 0.5, 0.03, 0, 0.5, 0.17));
  }, { hp: 18, lift: 'GRANITE SHAFT', power: 0.8 });
  put('temperance_fountain', 'Temperance Fountain', 144.5, -128.2, [0.7, 0.7, 1.05], (m) => {
    m.box('granite', 0.62, 0.1, 0.62); for (const a of [-1, 1]) for (const b of [-1, 1]) m.column('granite', a * 0.22, 0.1, b * 0.22, 0.5, 0.045, 'plain'); m.box('granite', 0.62, 0.1, 0.62, 0, 0.6, 0).hip('granite', 0.62, 0.62, 0.7, 0.14); m.box('granite', 0.2, 0.22, 0.2, 0, 0.1, 0);
    tube(m, BRONZE, [[0, 0.82, 0], [0, 0.9, 0], [0.02, 0.96, 0], [-0.01, 1.03, 0], [0.09, 1.04, 0]], [0.016, 0.04, 0.03, 0.014, 0.004], 6); // (a heron)
  }, { hp: 12, lift: 'TEMPERANCE FOUNTAIN', power: 0.7 });
  put('general_meade', 'General Meade', 234, -92.4, [1.7, 1.7, 0.75], (m) => { m.cyl('marble', 1.0, 1.0, 0.05, 28).cyl('marble', 0.86, 0.86, 0.05, 28, 0, 0.05, 0); m.lathe('marble', [[0.62, 0.1], [0.6, 0.6], [0.7, 0.66], [0.7, 0.75], [1e-6, 0.75]], 24); figure(m, 'officer_b', 'marble', 0.46, 0, 0.75, 0.42); for (let i = 0; i < 6; i++) { const a = PI / 2 + (i + 1) * 2 * PI / 7; figure(m, i % 2 ? 'robed_stand' : 'robed_stand_b', 'marble', 0.44, cos(a) * 0.42, 0.75, sin(a) * 0.42, PI / 2 - a, i > 1 && i < 4); } }, { hp: 20, lift: 'MARBLE PEDESTAL', power: 0.9 });
  { const x = 180.8, z = -96, b = put('mellon_fountain', 'Andrew Mellon Memorial Fountain', x, z, [3.2, 3.2, 0.95], (m) => {
    m.lathe('granite', [[1.7, 0], [1.68, 0.1], [1.74, 0.12], [1.74, 0.16], [1.6, 0.16], [1.58, 0.08]], 30).disc(WATER, 1.6, 30, 0, 0.12, 0); m.lathe(VERD, [[0.5, 0.08], [0.46, 0.24], [0.9, 0.36], [1.18, 0.42], [1.2, 0.46], [1.1, 0.45]], 28).disc(WATER, 1.12, 28, 0, 0.44, 0);
    m.lathe(VERD, [[0.3, 0.42], [0.28, 0.54], [0.62, 0.64], [0.66, 0.68], [0.58, 0.67]], 22).disc(WATER, 0.6, 22, 0, 0.66, 0).lathe(VERD, [[0.12, 0.64], [0.1, 0.8], [0.28, 0.88], [0.3, 0.92], [0.26, 0.9]], 16).disc(WATER, 0.27, 14, 0, 0.9, 0);
  }, { hp: 34, lift: 'BRONZE FOUNTAIN', power: 1.1 }); if (b) jets.of(b, (j) => j.up(x, 0.9, z, 0.7, 0.08).spill(x, z, 0.3, 0.91, 0.68, 0.05, 10).spill(x, z, 0.66, 0.68, 0.45, 0.06, 14).spill(x, z, 1.2, 0.45, 0.14, 0.07, 20)); }
  { // the First World War: the relief, a soldier's journey from home through the fighting and back; the general between two walls of maps
    const id = 'ww1_memorial', nm = 'National World War I Memorial';
    run(id, nm, [-56.6, -173.6], [-56.6, -178.2], [0.56, 1.05], (m, w, i, n) => {
      m.box('granite', w, 0.24, 0.52, 0, 0, 0.02).box('granite', w, 0.81, 0.3, 0, 0.24, -0.1).box('sBronze', w, 0.76, 0.03, 0, 0.26, 0.055).box('sBronze', w, 0.03, 0.24, 0, 0.23, 0.16);
      for (const [t, name, r, z] of JOURNEY) if (Math.floor(t * n) === i) figure(m, name, 'bronze', 0.42, (t * n - i - 0.5) * w, 0.255, z ? 0.1 : 0.17, r, !!z);
      if (i === n - 1) { m.quad('sBronze', [-0.3, 0.92, 0.1], [0.12, 1.0, 0.1], [0.16, 1.2, 0.1], [-0.26, 1.12, 0.1]).quad('sBronze', [0.12, 1.0, 0.1], [-0.3, 0.92, 0.1], [-0.26, 1.12, 0.1], [0.16, 1.2, 0.1]); tube(m, 'sBronze', [[-0.42, 0.5, 0.12], [-0.25, 1.24, 0.1]], 0.01, 5); } // (the colours, above the wall's edge)
    }, { hp: 20, phone: 1 }, 1.6); jets.of(null, (j) => j.fall([-56.36, -173.6], [-56.36, -178.2], 0.2, 0.06, 0.02));
    put(id, nm, -43, -174.4, [0.7, 0.7, 0.5], (m) => { plinth(m, 'granite', 0.4, 0.4, 0.5); figure(m, 'pershing', 'bronze', 0.5, 0, 0.5, 0, -PI / 2); }, { hp: 12 }); for (const [a, b] of [[[-45, -172.4], [-41.4, -172.4]], [[-41, -176.8], [-41, -173.2]]]) run(id, nm, a, b, [0.3, 0.62], (m, w) => m.box('granite', w, 0.6, 0.24).box(0x5b5f62, w * 0.86, 0.4, 0.26, 0, 0.12, 0, 'tb'), { hp: 14 }, 1.8);
    flagpole(S, 'ww1_flagpole', nm, -46.6, -180.2, 3.4, 'flag', { as: id, lift: undefined }); }
  put('general_pulaski', 'General Pulaski', -1.6, -174.8, [1.0, 0.7, 1.0], (m) => { m.box('granite', 1.6, 0.05, 1.3, 0, 0, 0, 'b'); plinth(m, 'granite', 0.72, 0.42, 1.0); figure(m, 'liberator_b', 'bronze', 0.46, 0, 1.0, 0, -PI / 2); }, { hp: 18, lift: 'GRANITE PEDESTAL', power: 0.8 });
  { // the Indian museum's ring of steel over its drum of water and fire, four lances about it
    const id = 'native_american_veterans_memorial', nm = 'National Native American Veterans Memorial', x = 249.4, z = -13.4;
    const b = put(id, nm, x, z, [1.3, 0.6, 1.05], (m) => { m.lathe('granite', [[0.62, 0], [0.62, 0.06], [0.4, 0.06], [0.36, 0.26], [0.4, 0.3], [1e-6, 0.3]], 26); tube(m, STEEL, Array.from({ length: 29 }, (_, i) => { const a = i / 28 * 6.2832 - PI / 2; return [cos(a) * 0.36, 0.67 + sin(a) * 0.36, 0]; }), 0.035, 7); }, { hp: 18 }); jets.of(b, (j) => j.spill(x, z, 0.4, 0.29, 0.06, 0.02, 14));
    stoneArc(S, id, nm, x, z, 1.7, 0.4, 2.74, 5); stoneArc(S, id, nm, x, z, 1.7, 3.54, 5.88, 5);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; put(id, nm, x + cos(a) * 2.3, z + sin(a) * 2.3, [0.14, 0.14, 1.0], (m) => m.lathe(STEEL, [[0.03, 0], [0.014, 0.05], [0.012, 0.86], [0.03, 0.9], [0.001, 1.02]], 6).box(0xe8e2d2, 0.02, 0.18, 0.05, 0.02, 0.66, 0).box(0x5a4632, 0.02, 0.06, 0.05, 0.02, 0.6, 0), { hp: 3 }); } }
  { // the star of black granite with its flame, the white walls, the panels of glass
    const id = 'disabled_veterans_memorial', nm = 'American Veterans Disabled for Life Memorial', x = 291.6, z = 37.4;
    run(id, nm, [289, 35.4], [289, 40.4], [0.18, 0.55], (m, w) => m.box('white', w, 0.55, 0.14), { hp: 10, phone: 1 }, 1.7); run(id, nm, [289.8, 41.3], [299, 41.3], [0.18, 0.44], (m, w) => m.box('white', w, 0.44, 0.14), { hp: 10, phone: 1 }, 1.9);
    for (const [a, b] of [[290.6, 40.2], [293.4, 40.4], [296.2, 40.5]]) run(id, nm, [a, b], [a + 2.2, b], [0.08, 0.5], (m, w) => { m.box('pale', w * 0.94, 0.42, 0.03, 0, 0.05, 0).box(STEEL, w * 0.94, 0.05, 0.05); for (let k = 0; k < 3; k++) m.box(0xc8d4d6, 0.012, 0.3, 0.036, -w * 0.3 + k * w * 0.3, 0.1, 0, 'tb'); }, { hp: 3, tint: 0xa8c0c4 }, 1.1);
    put(id, nm, x, z, [1.5, 1.5, 0.14], (m) => {
      const P = (k) => Array.from({ length: 10 }, (_, i) => { const a = -i / 10 * 6.2832 - PI / 2, r = (i % 2 ? 0.42 : 0.86) * k; return [cos(a) * r, sin(a) * r]; }); m.cap(0x16181b, [P(1)], 0.13).walls(0x16181b, [P(1)], 0, 0.13).cap(0x26343a, [P(0.8)], 0.142); m.lathe(0x2a2c2e, [[0.1, 0.13], [0.08, 0.17]], 10);
      for (let i = 0; i < 4; i++) m.at(0, 0, i * PI / 4, () => m.quad(0xf6a640, [-0.05, 0.16, 0], [0.05, 0.16, 0], [0.01, 0.38, 0], null).quad(0xf6a640, [0.05, 0.16, 0], [-0.05, 0.16, 0], [0.01, 0.38, 0], null));
    }, { hp: 16, phone: 1 }); }
}

/** The statues of the Americas and the rest that stand alone: [id, name, x, z, w, d, h, stone, { ry, plaque, round }], and who stands on it: [figure, cast in, size, the way he looks, how far back]. */
const PLINTHS = [
  ['simon_bolivar', 'Simon Bolivar', -208.5, -113.4, 0.9, 0.5, 0.9, 'granite', { plaque: 1, ry: 0.6 }], ['jose_de_san_martin', 'Jose de San Martin', -264.1, -154.9, 0.9, 0.5, 0.9, 'granite', { plaque: 1, ry: 0.6 }], ['jose_artigas', 'Jose Artigas', -198.9, -94.9, 0.42, 0.42, 0.55, 'granite'], ['bernardo_de_galvez', 'Bernardo de Galvez', -321.7, -170, 0.8, 0.46, 0.6, 'granite', { ry: 0.6 }],
  ['john_rawlins', 'General Rawlins', -207.4, -170.1, 0.42, 0.42, 0.62, 'granite', { plaque: 1 }], ['benjamin_rush', 'Benjamin Rush', -371.6, -162.6, 0.46, 0.46, 0.55, 'granite'], ['benito_juarez', 'Benito Juarez', -409.4, -238.2, 0.5, 0.5, 0.8, 'marble'], ['don_quixote', 'Don Quixote', -426, -197.7, 1.0, 0.6, 0.35, 'buff', { round: 1 }], ['queen_isabella', 'Queen Isabella', -168.3, -107.2, 0.4, 0.4, 0.5, 'marble'],
  ['alexander_hamilton', 'Alexander Hamilton', -74, -192.6, 0.5, 0.5, 0.6, 'granite', { plaque: 1 }], ['albert_gallatin', 'Albert Gallatin', -75, -231.4, 0.5, 0.5, 0.6, 'granite', { plaque: 1 }], ['benjamin_franklin', 'Benjamin Franklin', 37.3, -147.5, 0.46, 0.46, 0.62, 'marble'], ['alexander_shepherd', 'Alexander Shepherd', -28.7, -161.3, 0.42, 0.42, 0.45, 'granite'], ['nathan_hale', 'Nathan Hale', 92.3, -96.3, 0.36, 0.36, 0.3, 'granite'],
  ['john_marshall', 'Chief Justice Marshall', 216, -118.6, 0.56, 0.56, 0.36, 'granite'], ['william_blackstone', 'Sir William Blackstone', 246, -97, 0.42, 0.42, 0.42, 'granite'], ['george_washington_gwu', 'George Washington', -273.5, -252, 0.36, 0.36, 0.4, 'granite'], ['alexander_pushkin', 'Alexander Pushkin', -322.9, -260.1, 0.34, 0.34, 0.4, 'granite'], ['joseph_henry', 'Joseph Henry', 69.8, -26.5, 0.5, 0.5, 0.45, 'granite', { round: 1 }],
  ['louis_daguerre', 'Daguerre Memorial', 136.1, -212.4, 0.4, 0.4, 0.55, 'granite'], ['contemplation_of_justice', 'Contemplation of Justice', 429.3, -60.6, 0.6, 0.5, 0.34, 'marble'], ['authority_of_law', 'Authority of Law', 429.4, -55.2, 0.6, 0.5, 0.34, 'marble'], ['robert_a_taft_statue', 'Robert A. Taft', 328.7, -104.8, 0.3, 0.3, 0.3, 'pink'],
];

const ON = {
  simon_bolivar: ['liberator', 'bronze', 0.5, PI / 2], jose_de_san_martin: ['liberator', 'bronze', 0.48, PI / 2], jose_artigas: ['officer', 'bronze', 0.48, 0], bernardo_de_galvez: ['liberator_b', 'bronze', 0.46, PI / 2], john_rawlins: ['officer_b', 'bronze', 0.48, 0], benjamin_rush: ['gent_b', 'bronze', 0.48, 0], benito_juarez: ['gent_a', 'bronze', 0.52, 0], don_quixote: ['quixote', 'bronze', 0.46, PI / 2], queen_isabella: ['robed_stand_b', 'bronze', 0.48, PI / 2],
  alexander_hamilton: ['gent_b', 'bronze', 0.5, 0], albert_gallatin: ['gent_a', 'bronze', 0.5, PI], benjamin_franklin: ['gent_a', 'marble', 0.48, 0], alexander_shepherd: ['suit', 'bronze', 0.48, 0], nathan_hale: ['gent_a', 'bronze', 0.45, 0], john_marshall: ['judge', 'bronze', 0.54, 0, 0.1], william_blackstone: ['robed_stand', 'bronze', 0.48, 0], george_washington_gwu: ['gent_b', 'bronze', 0.46, 0], alexander_pushkin: ['gent_b', 'bronze', 0.46, 0], joseph_henry: ['gent_b', 'bronze', 0.52, PI],
  louis_daguerre: ['spirit', 'bronze', 0.44, 0], contemplation_of_justice: ['robed_woman', 'marble', 0.66, -PI / 2, 0.14], authority_of_law: ['robed_man', 'marble', 0.66, -PI / 2, 0.14], robert_a_taft_statue: ['suit', 'bronze', 0.45, -PI / 2],
};

/** Where no tree may hide a statue: [x, z, how far off a trunk has to be]. (The crowns are three units across.) */
export const OPEN = [[451.3, 150.8, 4.6], [345, -62, 2.4], [250, -13, 5], ...PLINTHS.map(([, , x, z]) => [x, z, 1.9]), [-113.2, -254.9, 3.4], [-94.7, -244.5, 2], [-131.5, -244.5, 2], [-94.7, -264.1, 2], [-131.5, -264.1, 2], [-74, -177.6, 3.2], [-176, -6.2, 2], [-385.2, -17, 2], [-380, -8.6, 2], [-382, -47.6, 2], [-385.2, -37.4, 2], [-343.2, 26, 2.6], [-326.4, -59.4, 2], [-294, -56.4, 2.4], [-309, 2.6, 4.6], [-319.6, -97.2, 2.6],
  [-154.8, 189, 2.2], [50.4, 162.9, 1.6], [306.3, -58.6, 3], [306.3, -21.9, 3], [311.2, -232.1, 1.9], [215.5, -155.6, 2], [234, -92.4, 2.2], [135, -126.7, 1.9], [-1.6, -174.8, 2], [-43, -174.4, 2], [-151, -179, 2.2], [120.4, -137, 1.6], [-55, -178, 2.4], [-55, -175.9, 2.4], [-55, -173.8, 2.4], [-52.4, -175.9, 2.2], [116, -98.6, 2.2], [128, -98.6, 2.2], [188.7, 14.6, 2.4], [198, 14.6, 2.4]];
export function buildMonuments(S) {
  // Eisenhower before his tapestry: the general talks to the paratroopers of the 101st; the president with his advisers
  for (const [i, x, w] of [[0, 188.7, 2.6], [1, 198.05, 2.2]]) S.put('eisenhower_memorial', 'Dwight D. Eisenhower Memorial', x, 16.2, [w, 0.8, 0.85], (m) => {
    m.box('lime', w, 0.13, 0.9); const g = (n, X, Z, r) => figure(m, n, 'bronze', LIFE * 1.1, X, 0.13, Z, r);
    if (i) { g('suit', 0, 0.16, 0.05); g('officer_b', -0.5, -0.02, 0.5); g('suit', 0.52, -0.05, -0.6); } else { g('officer_b', -0.42, 0.05, 1.2); g('serviceman_a', 0.08, 0.1, -1.3); g('korea_c', 0.44, -0.08, -1.4); g('serviceman_c', 0.8, 0.12, -1.7); }
  }, { ry: PI, hp: 12 });
  lafayette(S); ellipse(S); mall(S); basinShore(S); hill(S); avenue(S);
  for (const [id, name, x, z, w, d, h, mat, o = {}] of PLINTHS) S.put(id, name, x, z, [w * 1.6, d * 1.6, h], (m) => { if (o.round) drum(m, mat, w * 0.62, h); else plinth(m, mat, w, d, h); if (o.plaque) m.box(VERD, w * 0.5, h * 0.24, d + 0.02, 0, h * 0.4, 0, 'tb'); const F = ON[id]; if (F) figure(m, F[0], F[1], F[2], F[4] ? -Math.sin(F[3]) * F[4] : 0, h, F[4] ? -Math.cos(F[3]) * F[4] : 0, F[3]); }, { hp: 9 + h * 14, lift: 'STONE PLINTH', power: 0.6 + w * 0.3, ry: o.ry || 0 });
  S.put('downing_urn', 'Downing Urn', 80, -10.6, [0.5, 0.5, 0.78], (m) => { plinth(m, 'marble', 0.26, 0.26, 0.3); m.lathe('marble', [[0.07, 0.3], [0.05, 0.36], [0.14, 0.44], [0.18, 0.6], [0.16, 0.7], [0.21, 0.76], [0.17, 0.75]], 16); }, { hp: 9, lift: 'MARBLE URN', power: 0.5 });
}
