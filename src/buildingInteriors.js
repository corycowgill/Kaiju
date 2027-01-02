// What is inside a building: the rooms a kaiju lays open when it tears the front off (docs/destruction-plan.md, part 4;
// city.js draws them through the same mask as the shell, so a tear shows them in section and every loose piece
// carries its own).
//
// A structure is a grid of cells of about 15 m. Each storey of each cell is one floor plan out of LAYOUTS: open
// offices, meeting rooms, flats, a lobby..., turned and mirrored eight ways, its walls and carpets tinted by whoever
// rents that floor. One column of cells or more is the core: a stair that climbs flight by flight from the street to
// the roof, and two lift shafts with their rails, cables, doors on every landing and a car stopped somewhere.
//
// It is all quads on ONE picture (assets/interiors/rooms.webp, made by tools/build_interiors.py in Blender from the
// tables in this file: floors with the shadows of their own furniture on them, walls, ceilings, and furniture seen
// from the side and from above, cut out by its alpha: a row of eight desks with screens and chairs is ten quads).
//
// Cells are made when a break first lets them be seen (fillRooms, in the order they are asked for): a tower with a
// bite out of it holds and draws the rooms round the bite, not all eight hundred floors of them. What is made
// depends on the recipe alone, so Kaiju Cam can let the rooms go and have them again.
//
// This module knows nothing of the page: node runs it too (the picture is then a white dot).
import * as THREE from 'three';
import { K_PLAIN, K_SLAB, K_TEAR, K_GLOW, K_WITHIN } from './roomKinds.js';
import { MUSEUM_ROWS, museumSprites, museumFurniture, museumLayouts, museumOf, museumUse } from './museumRooms.js';
import { GREAT_ROWS, greatSprites } from './greatExhibits.js';
import { greatHalls } from './greatRooms.js';

export const ROOM_STOREY = 0.75;      // u: about a storey (3.75 m)
// How much there is to a floor, by how much there is already (ROOM_LODS: quads of furniture, places a tear may show
// something at). What is laid open first has all of it; a tower torn down to the street ends on bare rooms
export const ROOM_LODS = [[72, 14], [38, 9], [16, 4], [6, 0]];
export const ROOM_ATLAS = 'assets/interiors/rooms.webp';
const M = 18;                         // a plan is 18 x 18 m
const U = 0.2;                        // u to the metre

// ---- the picture: where everything is on it (tools/build_interiors.py paints to this table)
export const ATLAS_W = 2048, ATLAS_H = 1536 + MUSEUM_ROWS + GREAT_ROWS;
export const SPRITES = {};            // name -> [x, y, w, h] in pixels, from the top left
for (let i = 0; i < 16; i++) SPRITES['floor' + i] = [(i % 8) * 256, (i >> 3) * 256, 256, 256];
for (let i = 0; i < 16; i++) SPRITES['wall' + i] = [(i % 4) * 512, 512 + (i >> 2) * 96, 512, 96];
for (let i = 0; i < 4; i++) SPRITES['ceil' + i] = [i * 256, 896, 256, 256];
for (let i = 0; i < 4; i++) SPRITES['wall' + (16 + i)] = [1024 + (i % 2) * 512, 896 + (i >> 1) * 96, 512, 96];
// (furniture, a shelf of the picture a line: name, width, height; what it shows is in the script)
for (const [y, h, row] of [
  [1088, 64, [['benchTop', 256], ['chairsTop', 256], ['monitors', 256], ['pipes', 256]]],
  [1152, 160, [['glaze', 256], ['liftDoors', 192], ['shaft', 192], ['liftCar', 128], ['books', 192], ['vend0', 80], ['vend1', 80], ['racks', 192], ['chiller', 192], ['plant', 96], ['bedTop', 128], ['fans', 192]]],
  [1312, 96, [['benchSide', 256], ['chairs', 256], ['counterFront', 256], ['receptionFront', 256], ['meetTop', 256], ['roundTop', 96], ['roundSide', 128], ['tread', 128], ['weights', 128], ['boxes', 96], ['litter', 96], ['litter2', 96]]],
  [1408, 64, [['counterTop', 256], ['sofaFront', 128], ['sofaTop', 128], ['rail', 192], ['duct', 128], ['panel', 128], ['rug', 128], ['deskTop', 128], ['cables', 64], ['column', 64], ['concrete', 128], ['mat', 128], ['steps', 128], ['doorSteel', 64], ['screen', 96], ['white', 32]]],
]) { let x = y === 1088 ? 1024 : 0; for (const [name, w] of row) { SPRITES[name] = [x, y, w, h]; x += w; } }
museumSprites(SPRITES); greatSprites(SPRITES);
const _uv = {};                        // name -> [u0, v0 (its top), u1, v1 (its foot)], half a texel or so in from its edge
for (const k in SPRITES) { const [x, y, w, h] = SPRITES[k], e = k === 'white' ? 12 : 1; _uv[k] = [(x + e) / ATLAS_W, (y + e) / ATLAS_H, (x + w - e) / ATLAS_W, (y + h - e) / ATLAS_H]; }

// ---- quads. A list of them is numbers in a row, Q_N to a quad: four corners (x, y, z), a normal, four texture corners,
// a colour, how much its floor's lights light it, what kind it is
const Q_N = 12 + 3 + 8 + 3 + 1 + 1;
const WHITE = [1, 1, 1];
/** The way the corners a b c go round, into n. (Lit from both sides, a face is turned by which side is seen: so its normal must be this one.) */
function _face(a, b, c, n) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
  n[0] = x / l; n[1] = y / l; n[2] = z / l;
}
function quad(out, a, b, c, d, uv, col = WHITE, lit = 1, kind = K_PLAIN) {
  // (a b c d: foot left, foot right, top right, top left, as its picture is looked at. It faces the way it goes round)
  const n = [0, 0, 0]; _face(a, b, c, n);
  out.push(...a, ...b, ...c, ...d, ...n, uv[0], uv[3], uv[2], uv[3], uv[2], uv[1], uv[0], uv[1], ...col, lit, kind);
}
const part = (name, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => { const t = _uv[name], w = t[2] - t[0], h = t[3] - t[1]; return [t[0] + w * u0, t[1] + h * v0, t[0] + w * u1, t[1] + h * v1]; };
// (upright quads facing +z / +x, flat ones facing up; metres. Seen from both sides as they are)
const upZ = (o, x0, x1, y0, y1, z, uv, col, kind) => quad(o, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], uv, col, 1, kind);
const upX = (o, z0, z1, y0, y1, x, uv, col, kind) => quad(o, [x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], uv, col, 1, kind);
const flat = (o, x0, z0, x1, z1, y, uv, col, kind) => quad(o, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], uv, col, 1, kind);
/** A box w x h x d on the floor (or from y): its front's picture, its top's, the colour of the rest. */
function box(o, w, h, d, front, top, col, y = 0, back = front) {
  const W = _uv.white, dk = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
  upZ(o, -w / 2, w / 2, y, y + h, d / 2, front || W, front ? WHITE : col);
  flat(o, -w / 2, -d / 2, w / 2, d / 2, y + h, top || W, top ? WHITE : col);
  quad(o, [w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, y + h, -d / 2], [w / 2, y + h, d / 2], W, dk);
  quad(o, [-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, y + h, d / 2], [-w / 2, y + h, -d / 2], W, dk);
  quad(o, [w / 2, y, -d / 2], [-w / 2, y, -d / 2], [-w / 2, y + h, -d / 2], [w / 2, y + h, -d / 2], back || W, back ? WHITE : dk);
}
// ---- furniture, in metres about its middle, its front to +z
const FURNITURE = {
  // eight desks back to back: tops, a screen each, drawers and a low divider between, chairs
  bench(o) {
    flat(o, -3.2, -0.8, 3.2, 0.8, 0.74, _uv.benchTop);
    upZ(o, -3.2, 3.2, 0, 1.2, 0, _uv.benchSide);
    upZ(o, -3.2, 3.2, 0.74, 1.3, 0.3, part('monitors', 0, 1, 0, 1)); upZ(o, 3.2, -3.2, 0.74, 1.3, -0.3, part('monitors', 0, 1, 0, 1));
    upZ(o, -3.2, 3.2, 0, 1.12, 1.3, _uv.chairs); upZ(o, 3.2, -3.2, 0, 1.12, -1.3, _uv.chairs);
    flat(o, -3.2, 0.72, 3.2, 1.4, 0.5, _uv.chairsTop); flat(o, 3.2, -0.72, -3.2, -1.4, 0.5, _uv.chairsTop);
    upZ(o, -3.2, 3.2, 0.66, 0.74, 0.8, _uv.white, [0.72, 0.6, 0.44]); upZ(o, -3.2, 3.2, 0.66, 0.74, -0.8, _uv.white, [0.72, 0.6, 0.44]);
  },
  // the same with screens of cloth round every seat
  cubicles(o) {
    flat(o, -3.2, -0.8, 3.2, 0.8, 0.74, _uv.benchTop);
    upZ(o, -3.2, 3.2, 0, 1.5, 0, _uv.white, [0.36, 0.44, 0.5]);
    for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) upX(o, -1.5, 1.5, 0, 1.4, x, _uv.white, [0.42, 0.5, 0.56]);
    upZ(o, -3.2, 3.2, 0.74, 1.3, 0.3, _uv.monitors); upZ(o, 3.2, -3.2, 0.74, 1.3, -0.3, _uv.monitors);
    upZ(o, -3.2, 3.2, 0, 1.12, 1.2, _uv.chairs); upZ(o, 3.2, -3.2, 0, 1.12, -1.2, _uv.chairs);
  },
  meet(o) {
    flat(o, -2.6, -0.75, 2.6, 0.75, 0.75, _uv.meetTop);
    upZ(o, -2.6, 2.6, 0.67, 0.75, 0.75, _uv.white, [0.26, 0.17, 0.11]); upZ(o, -2.6, 2.6, 0.67, 0.75, -0.75, _uv.white, [0.26, 0.17, 0.11]);
    upZ(o, -1.8, 1.8, 0, 0.7, 0, _uv.white, [0.13, 0.12, 0.12]);
    upZ(o, -2.4, 2.4, 0, 1.12, 1.15, part('chairs', 0, 0.75)); upZ(o, 2.4, -2.4, 0, 1.12, -1.15, part('chairs', 0, 0.75));
    flat(o, -2.4, 0.6, 2.4, 1.3, 0.5, part('chairsTop', 0, 0.75)); flat(o, 2.4, -0.6, -2.4, -1.3, 0.5, part('chairsTop', 0, 0.75));
  },
  round(o) { flat(o, -1.2, -1.2, 1.2, 1.2, 0.74, _uv.roundTop); upZ(o, -1.2, 1.2, 0, 1, 0, _uv.roundSide); upX(o, -1.2, 1.2, 0, 1, 0, _uv.roundSide); },
  plant(o) { upZ(o, -0.55, 0.55, 0, 1.9, 0, _uv.plant); upX(o, -0.55, 0.55, 0, 1.9, 0, _uv.plant); },
  sofa(o) {
    flat(o, -1.1, -0.45, 1.1, 0.45, 0.44, _uv.sofaTop); upZ(o, -1.1, 1.1, 0, 0.44, 0.45, part('sofaFront', 0, 1, 0.5, 1));
    upZ(o, -1.1, 1.1, 0, 0.88, -0.42, _uv.sofaFront); upX(o, -0.45, 0.45, 0, 0.6, 1.1, _uv.white, [0.3, 0.33, 0.38]); upX(o, -0.45, 0.45, 0, 0.6, -1.1, _uv.white, [0.3, 0.33, 0.38]);
  },
  low(o) { box(o, 1.3, 0.38, 0.7, null, _uv.deskTop, [0.36, 0.24, 0.16]); },
  vend0(o) { box(o, 1.05, 1.95, 0.8, _uv.vend0, null, [0.55, 0.1, 0.1], 0, null); },
  vend1(o) { box(o, 1.05, 1.95, 0.8, _uv.vend1, null, [0.1, 0.18, 0.5], 0, null); },
  books(o) { box(o, 3, 2.2, 0.4, _uv.books, null, [0.38, 0.25, 0.16]); },
  counter(o) { box(o, 5, 0.92, 0.75, _uv.counterFront, _uv.counterTop, [0.75, 0.75, 0.74]); },
  bar(o) { box(o, 5, 1.1, 0.8, _uv.receptionFront, _uv.deskTop, [0.33, 0.21, 0.13]); upZ(o, -1.2, 1.2, 1.1, 1.75, -0.1, part('racks', 0, 0.5, 0, 0.3), WHITE); },
  reception(o) { box(o, 4.4, 1.12, 0.9, _uv.receptionFront, _uv.deskTop, [0.36, 0.24, 0.16]); upZ(o, -1.6, 0.4, 1.12, 1.6, -0.1, part('monitors', 0, 0.3)); },
  bed(o) {
    flat(o, -0.95, -1.05, 0.95, 1.05, 0.52, _uv.bedTop); upZ(o, -0.95, 0.95, 0.05, 0.52, 1.05, _uv.white, [0.35, 0.4, 0.52]);
    upX(o, -1.05, 1.05, 0.05, 0.52, 0.95, _uv.white, [0.4, 0.45, 0.58]); upX(o, -1.05, 1.05, 0.05, 0.52, -0.95, _uv.white, [0.4, 0.45, 0.58]);
    upZ(o, -1.4, 1.4, 0, 1.15, -1.06, _uv.white, [0.36, 0.24, 0.17]);
  },
  racks(o) { box(o, 4.8, 2.15, 1, _uv.racks, null, [0.07, 0.075, 0.09]); },
  tread(o) { upZ(o, -1, 1, 0, 1.5, 0.35, _uv.tread); upZ(o, -1, 1, 0, 1.5, -0.35, _uv.tread); flat(o, -0.95, -0.35, 0.6, 0.35, 0.2, _uv.white, [0.05, 0.05, 0.06]); },
  weights(o) { upZ(o, -1.3, 1.3, 0, 1.4, 0.2, _uv.weights); upZ(o, -1.3, 1.3, 0, 1.4, -0.2, _uv.weights); },
  mat(o) { flat(o, -1.2, -0.6, 1.2, 0.6, 0.04, _uv.mat); },
  chiller(o) { box(o, 3.6, 2.1, 2, _uv.chiller, _uv.fans, [0.42, 0.47, 0.45]); },
  pipes(o) { upZ(o, -4.5, 4.5, 2.1, 2.9, 0, _uv.pipes); upZ(o, -4.5, 4.5, 2.1, 2.9, 0.35, _uv.pipes); },
  duct(o) { for (const s of [1, -1]) upZ(o, -4, 4, 2.2, 2.8, 0.4 * s, _uv.duct); quad(o, [-4, 2.2, -0.4], [4, 2.2, -0.4], [4, 2.2, 0.4], [-4, 2.2, 0.4], _uv.duct); },
  desk(o) {
    flat(o, -0.95, -0.45, 0.95, 0.45, 0.75, _uv.deskTop); upZ(o, -0.95, 0.95, 0, 0.75, 0.42, _uv.white, [0.3, 0.2, 0.13]);
    upX(o, -0.42, 0.42, 0, 0.75, 0.93, _uv.white, [0.36, 0.24, 0.16]); upX(o, -0.42, 0.42, 0, 0.75, -0.93, _uv.white, [0.36, 0.24, 0.16]);
    upZ(o, -0.75, 0.05, 0.75, 1.3, 0, part('monitors', 0, 0.125 * 1.0)); upZ(o, -0.6, 1, 0, 1.12, -0.95, part('chairs', 0, 0.25)); flat(o, -0.6, -1.1, 1, -0.4, 0.5, part('chairsTop', 0, 0.25));
  },
  boxes(o) { box(o, 1.3, 1.25, 1, _uv.boxes, null, [0.55, 0.42, 0.28]); },
  rug(o) { flat(o, -1.9, -1.3, 1.9, 1.3, 0.03, _uv.rug); },
  tv(o) { box(o, 1.8, 0.42, 0.42, null, null, [0.3, 0.2, 0.14]); upZ(o, -0.8, 0.8, 0.5, 1.4, 0, _uv.screen, WHITE, K_GLOW); },
  gate(o) { for (const x of [-1.5, -0.5, 0.5, 1.5]) upX(o, -0.6, 0.6, 0, 1, x, _uv.white, [0.5, 0.52, 0.55]); },
};

const _tools = { quad, upZ, upX, flat, box, part, _uv };
Object.assign(FURNITURE, museumFurniture(_tools));
const { halls: HALLS, things: _great } = greatHalls(_tools, FURNITURE); Object.assign(FURNITURE, _great);   // (the great rooms' own)

// ---- the plans: 18 x 18 m. floor: its picture is floor<index>; walls: [x0, z0, x1, z1, wall] (wall: a wall picture, or 'g':
// glazed); items: [what, x, z, quarter turns], what matters most first (a big building has fewer of them to a floor)
export const LAYOUTS = [
  { name: 'office', ceil: 0, wall: 0, walls: [[0, 15.4, 18, 15.4, 0]],
    items: [['bench', 4.4, 3], ['bench', 13.4, 3], ['bench', 4.4, 7.4], ['bench', 13.4, 7.4], ['bench', 4.4, 11.8], ['bench', 13.4, 11.8], ['books', 9, 15.1], ['plant', 9, 5.2], ['plant', 0.8, 9.6], ['vend0', 16.5, 14.8, 2]] },
  { name: 'office with a meeting room', ceil: 0, wall: 0, walls: [[11, 0, 11, 7.6, 'g'], [11, 7.6, 18, 7.6, 'g'], [0, 15.4, 11, 15.4, 0], [11, 12.4, 18, 12.4, 1]],
    items: [['meet', 14.6, 3.8, 1], ['bench', 3, 4.4, 1], ['bench', 7.6, 4.4, 1], ['bench', 4.6, 11.6], ['sofa', 13, 11.6, 2], ['sofa', 16, 9.8, 3], ['low', 13.2, 10], ['books', 9.4, 11.6, 1], ['plant', 17.2, 11.6], ['desk', 15, 15.4, 2], ['books', 17.6, 15.4, 3], ['plant', 10.2, 8.4]] },
  { name: 'cubicles', ceil: 0, wall: 0, walls: [[0, 9, 7, 9, 0], [14.6, 0, 14.6, 9, 0]],
    items: [['cubicles', 4, 3.2], ['cubicles', 10.8, 3.2], ['cubicles', 4, 13.4], ['cubicles', 11.4, 13.4], ['desk', 16.3, 3, 1], ['books', 9.4, 9], ['boxes', 13.6, 8], ['vend1', 16.8, 10.4, 3], ['plant', 7.8, 8.6], ['plant', 17, 16.8]] },
  { name: 'meeting rooms', ceil: 1, wall: 1, walls: [[0, 7.4, 18, 7.4, 1], [9, 0, 9, 7.4, 1], [0, 10.4, 18, 10.4, 'g'], [7, 10.4, 7, 18, 1]],
    items: [['meet', 4.4, 3.8], ['meet', 13.6, 3.8], ['meet', 3.4, 14.4, 1], ['meet', 12.6, 14.4], ['plant', 17, 16.8], ['plant', 0.8, 6.6], ['plant', 9.6, 6.6], ['books', 16, 10.8]] },
  { name: 'break room', ceil: 0, wall: 2, walls: [[0, 17.7, 18, 17.7, 2], [12.8, 0, 12.8, 6, 0]],
    items: [['counter', 3.4, 17, 2], ['vend0', 11.4, 17, 2], ['vend1', 12.7, 17, 2], ['round', 4, 4.4], ['round', 8.6, 6.8], ['round', 4, 9.6], ['round', 9.4, 11.6], ['round', 14, 9.4], ['counter', 6.6, 13.4], ['sofa', 15.6, 1.2], ['low', 15.6, 3], ['vend0', 14, 17, 2], ['plant', 17.2, 16.6], ['plant', 0.8, 1]] },
  { name: 'private offices', ceil: 1, wall: 3, walls: [[0, 7.6, 18, 7.6, 3], [0, 10.4, 18, 10.4, 3], [6, 0, 6, 7.6, 3], [12, 0, 12, 7.6, 3], [6, 10.4, 6, 18, 3], [12, 10.4, 12, 18, 3]],
    items: [['desk', 3, 3], ['desk', 9, 3], ['desk', 15, 3], ['desk', 3, 14.8, 2], ['desk', 9, 14.8, 2], ['desk', 15, 14.8, 2], ['books', 3, 7.2, 2], ['books', 15, 7.2, 2], ['books', 9, 10.9], ['sofa', 9, 6.8, 2], ['sofa', 15, 11.2], ['plant', 0.8, 0.8], ['plant', 17.2, 17], ['plant', 5.2, 11.2]] },
  { name: 'lobby', ceil: 1, wall: 4, walls: [[0, 14.6, 7, 14.6, 4], [11, 14.6, 18, 14.6, 4]],
    items: [['reception', 5, 12.2, 2], ['sofa', 3.4, 3], ['sofa', 3.4, 6.6, 2], ['low', 3.4, 4.8], ['sofa', 14.6, 3], ['sofa', 14.6, 6.6, 2], ['low', 14.6, 4.8], ['rug', 14.6, 4.8], ['gate', 14, 11.4], ['plant', 9, 13.8], ['plant', 1, 13.6], ['plant', 17, 13.6], ['plant', 1, 1], ['plant', 17, 1]] },
  { name: 'plant room', ceil: 2, wall: 5, walls: [[12, 0, 12, 10, 5], [0, 17.7, 18, 17.7, 5]],
    items: [['chiller', 4, 3.2], ['chiller', 9, 3.2], ['chiller', 4, 8.4], ['pipes', 5.4, 11.4], ['duct', 6, 13.6], ['chiller', 15, 13.6, 1], ['racks', 15.4, 4, 1], ['pipes', 13.4, 7, 1], ['boxes', 9, 9]] },
  { name: 'flat', ceil: 3, wall: 6, walls: [[9.4, 0, 9.4, 7, 7], [9.4, 7, 18, 7, 6], [12.6, 11, 12.6, 18, 19], [12.6, 11, 18, 11, 19], [0, 17.7, 12.6, 17.7, 6]],
    items: [['bed', 14, 1.7], ['sofa', 3.4, 5.6, 2], ['tv', 3.4, 1.2], ['counter', 3.4, 17, 2], ['round', 6, 12.2], ['rug', 3.4, 3.6], ['low', 3.4, 3.6], ['books', 17.6, 4.6, 3], ['desk', 15.6, 15, 1], ['plant', 8.6, 0.8], ['plant', 0.8, 9], ['counter', 11.4, 14.6, 3]] },
  { name: 'two studio flats', ceil: 3, wall: 7, walls: [[9, 0, 9, 18, 7], [0, 13, 5.6, 13, 19], [5.6, 13, 5.6, 18, 19], [12.4, 13, 18, 13, 19], [12.4, 13, 12.4, 18, 19]],
    items: [['bed', 2, 9.4, 1], ['bed', 16, 9.4, 3], ['sofa', 6.8, 3.4, 3], ['sofa', 11.2, 3.4, 1], ['tv', 1.2, 3.4, 1], ['tv', 16.8, 3.4, 3], ['round', 6.4, 9.6], ['round', 11.8, 9.6], ['rug', 4.2, 3.4, 1], ['rug', 13.8, 3.4, 1], ['counter', 8.4, 15, 3], ['counter', 9.6, 15, 1], ['plant', 0.8, 0.8], ['plant', 17.2, 0.8]] },
  { name: 'servers', ceil: 2, wall: 9, walls: [[0, 17.7, 18, 17.7, 9], [13.6, 11, 18, 11, 'g'], [13.6, 11, 13.6, 18, 'g']],
    items: [['racks', 4, 2.4], ['racks', 9.4, 2.4], ['racks', 4, 6], ['racks', 9.4, 6], ['racks', 4, 9.6], ['racks', 9.4, 9.6], ['racks', 4, 13.2], ['racks', 9.4, 13.2], ['desk', 16, 14.6, 1], ['racks', 15.4, 4, 1], ['pipes', 6, 15.4]] },
  { name: 'gym', ceil: 0, wall: 10, walls: [[0, 17.7, 18, 17.7, 10], [13, 11, 13, 18, 19]],
    items: [['tread', 2.2, 2.6, 1], ['tread', 4.8, 2.6, 1], ['tread', 7.4, 2.6, 1], ['tread', 10, 2.6, 1], ['tread', 12.6, 2.6, 1], ['tread', 15.2, 2.6, 1], ['weights', 3, 16.6, 2], ['weights', 6.6, 16.6, 2], ['weights', 10.2, 16.6, 2], ['mat', 3, 9], ['mat', 6.4, 9], ['mat', 9.8, 9], ['mat', 3, 11.4], ['mat', 6.4, 11.4], ['vend1', 17, 9, 3]] },
  { name: 'hotel', ceil: 3, wall: 11, walls: [[0, 7.7, 18, 7.7, 8], [0, 10.3, 18, 10.3, 8], [9, 0, 9, 7.7, 11], [9, 10.3, 9, 18, 11], [6.2, 4.6, 6.2, 7.7, 19], [15.2, 4.6, 15.2, 7.7, 19], [2.8, 10.3, 2.8, 13.4, 19], [11.8, 10.3, 11.8, 13.4, 19]],
    items: [['bed', 1.4, 2.8, 1], ['bed', 10.4, 2.8, 1], ['bed', 7.6, 15.2, 3], ['bed', 16.6, 15.2, 3], ['tv', 8.3, 2.8, 3], ['tv', 17.3, 2.8, 3], ['tv', 0.7, 15.2, 1], ['tv', 9.7, 15.2, 1], ['sofa', 5.2, 1], ['sofa', 14.2, 1], ['sofa', 3.4, 17, 2], ['sofa', 12.4, 17, 2], ['plant', 8.2, 6.8], ['plant', 17.2, 6.8]] },
  { name: 'cafe', ceil: 1, wall: 12, walls: [[0, 17.7, 18, 17.7, 12], [13.4, 13, 13.4, 18, 2]],
    items: [['bar', 4, 14.4], ['bar', 9.2, 14.4], ['round', 3, 3], ['round', 7.4, 3.4], ['round', 12, 2.8], ['round', 15.6, 5.4], ['round', 4.8, 7.4], ['round', 10, 7.6], ['round', 14.4, 9.8], ['counter', 16, 17, 2], ['sofa', 1.2, 10.4, 1], ['plant', 17.2, 1], ['plant', 0.8, 0.8], ['vend1', 12.6, 17, 2]] },
  { name: 'to let', ceil: 2, wall: 13, walls: [[0, 9, 9, 9, 13], [9, 9, 9, 18, 13]],
    items: [['boxes', 3, 3], ['boxes', 4.4, 3.4], ['duct', 9, 6], ['boxes', 13, 12], ['pipes', 13.4, 14], ['boxes', 14.4, 4]] },
  { name: 'core', ceil: 1, wall: 14, walls: [], items: [] },
];
LAYOUTS.push(...museumLayouts(LAYOUTS.length));   // (what is only in museums)
const wallPic = (w) => (typeof w === 'string' ? w : 'wall' + w);
const L_OFFICE = 0, L_MEET = 3, L_LUNCH = 4, L_PRIVATE = 5, L_LOBBY = 6, L_PLANT = 7, L_FLAT = 8, L_SERVERS = 10, L_GYM = 11, L_HOTEL = 12, L_CAFE = 13, L_LET = 14, L_CORE = 15;
// (whose floor it is: a tint for its walls, for its carpet)
const TENANTS = [[[1, 1, 1], [1, 1, 1]], [[0.9, 0.96, 1], [0.78, 0.92, 1.12]], [[1, 0.95, 0.88], [1.12, 0.98, 0.8]], [[0.92, 1, 0.94], [0.84, 1.06, 0.88]], [[1, 0.92, 0.9], [1.14, 0.84, 0.8]], [[0.96, 0.95, 1.02], [0.94, 0.86, 1.06]]];

// A plan's walls and furniture as quads, x and z over the plan 0..1, y in u; turned (t & 3) quarter turns, mirrored (t & 4)
const _plans = new Map();
const _furn = new Map();
function furniture(name) {
  let q = _furn.get(name);
  if (!q) { q = []; const [f, a] = name.split(':'); FURNITURE[f](q, a); _furn.set(name, q); }   // ('settee:7a1a20': a settee, in that colour)
  return q;
}
/** { walls: quads, items: quads (what matters most first), ends: where each piece of furniture's quads end } */
function planOf(layout, t) {
  const key = layout * 8 + t;
  let P = _plans.get(key);
  if (P) return P;
  const L = LAYOUTS[layout], walls = [], items = [], ends = [], H = (ROOM_STOREY - 0.14) / U;
  for (const [x0, z0, x1, z1, w, tint] of L.walls) {
    const len = Math.hypot(x1 - x0, z1 - z0), glass = w === 'g', n = glass ? Math.max(1, Math.round(len / 6)) : 1, u0 = glass ? 0 : ((x0 * 0.37 + z0 * 0.61) % 1) * (1 - len / M);
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, ax = x0 + (x1 - x0) * a, az = z0 + (z1 - z0) * a, bx = x0 + (x1 - x0) * b, bz = z0 + (z1 - z0) * b;
      quad(walls, [ax, 0, az], [bx, 0, bz], [bx, H, bz], [ax, H, az], glass ? _uv.glaze : part(wallPic(w), u0, u0 + len / M), tint);
    }
  }
  for (const [name, x, z, r = 0] of L.items) {
    const F = furniture(name), c = [1, 0, -1, 0][r], s = [0, 1, 0, -1][r];
    for (let i = 0; i < F.length; i += Q_N) {
      const q = F.slice(i, i + Q_N);
      for (let k = 0; k < 15; k += 3) { const px = q[k], pz = q[k + 2]; q[k] = c * px + s * pz; q[k + 2] = -s * px + c * pz; if (k < 12) { q[k] += x; q[k + 2] += z; } }
      items.push(...q);
    }
    ends.push(items.length / Q_N);
  }
  for (const Q of [walls, items]) for (let i = 0; i < Q.length; i += Q_N) {
    for (let k = 0; k < 15; k += 3) {
      let x = Q[i + k], z = Q[i + k + 2];
      if (k < 12) { x = x / M - 0.5; z = z / M - 0.5; Q[i + k + 1] *= U; }
      if (t & 4) x = -x;
      for (let r = 0; r < (t & 3); r++) { const w = x; x = z; z = -w; }
      Q[i + k] = k < 12 ? x + 0.5 : x; Q[i + k + 2] = k < 12 ? z + 0.5 : z;
    }
    // (mirrored, it would go round the other way: its corners change places in pairs)
    if (t & 4) for (const [a, b] of [[0, 3], [6, 9]]) {
      for (let k = 0; k < 3; k++) { const w = Q[i + a + k]; Q[i + a + k] = Q[i + b + k]; Q[i + b + k] = w; }
      for (let k = 0; k < 2; k++) { const u = i + 15 + a / 3 * 2 + k, v = i + 15 + b / 3 * 2 + k, w = Q[u]; Q[u] = Q[v]; Q[v] = w; }
    }
  }
  _plans.set(key, P = { walls: new Float32Array(walls), items: new Float32Array(items), ends });
  return P;
}

// ---- one building's rooms
const _h = (seed, a, b, c) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(seed + 1, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// (the arrays roomSpace works in, kept: made anew for every building that is hit, they brought on a collection of the whole
// heap. A set of them for each roomSpaceSteps under way: one may be half done when another building is hit)
const _sets = [];
function scratch(set, k, T, n, v) { let a = set[k]; if (!a || a.length < n) a = set[k] = new T(Math.ceil(n * 1.3)); a = a.subarray(0, n); a.fill(v); return a; }
const SUB = [0.06, 0.36, 0.64, 0.94];   // (where in a fine cell the roof is looked for, each way)
// (small functions of their own, called often, not parts of one long one: it runs seldom, and as that it was never compiled
// well. The first big model of a run took 50 ms in it that takes 8 once it is)
function _sumRows(A, n, from, rows) { for (let r = 0, i = from * n; r < rows; r++) { let a = 0; for (let k = 0; k < n; k++, i++) { a += A[i]; A[i] = a; } } }
/** The first of a fine cell's points at or past w cells. (Each ceil is 1 past its point and 0 up to it: no branch to guess at) */
const _from = (w) => { const f = Math.floor(w), q = w - f; return f * 4 + Math.ceil(q - SUB[0]) + Math.ceil(q - SUB[1]) + Math.ceil(q - SUB[2]) + Math.ceil(q - SUB[3]); };
const _within = (v, n) => (v < 0 ? 0 : v > n ? n : v);
/** The triangle P (its corners, and twice its size seen from above) over the points i0..i1, j0..j1 of the plan (J.PX, J.PZ): the highest there is over each, into J.cover. */
function _roofOver(J, P, i0, i1, j0, j1) {
  const { cover, PX, PZ, dx } = J, nx = J.fx * 4, ax = P[0], ay = P[1], az = P[2], bx = P[3], by = P[4], bz = P[5], cx = P[6], cy = P[7], cz = P[8], det = P[9];
  const e1 = (bz - cz) / det, f1 = (cx - bx) / det, e2 = (cz - az) / det, f2 = (ax - cx) / det, e3 = -e1 - e2, wide = i1 - i0 > 12 && Math.abs(det) > 0.01;
  for (let j = j0; j < j1; j++) {
    const v = PZ[j] - cz, o = nx * j;
    let i = i0, e = i1;
    if (wide) {
      // (only the stretch of the row it can cover, and a little to spare: every point is still asked below)
      const g1 = f1 * v + 1.01e-4, g2 = f2 * v + 1.01e-4, g3 = 1.000101 - f1 * v - f2 * v;
      let lo = PX[i0] - cx, hi = PX[i1 - 1] - cx;
      if (e1 > 0) lo = Math.max(lo, -g1 / e1); else if (e1 < 0) hi = Math.min(hi, -g1 / e1);
      if (e2 > 0) lo = Math.max(lo, -g2 / e2); else if (e2 < 0) hi = Math.min(hi, -g2 / e2);
      if (e3 > 0) lo = Math.max(lo, -g3 / e3); else if (e3 < 0) hi = Math.min(hi, -g3 / e3);
      if (lo > hi + 1e-3) continue;
      i = Math.max(i0, _from((lo + cx) / dx - 1e-4)); e = Math.min(i1, _from((hi + cx) / dx + 1e-4));
    }
    for (; i < e; i++) {
      const u = PX[i] - cx, l1 = e1 * u + f1 * v, l2 = e2 * u + f2 * v, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const y = l1 * ay + l2 * by + l3 * cy;
      if (y > cover[i + o]) cover[i + o] = y;
    }
  }
}
const _tri = new Float64Array(10);
const _UNIT = 100;   // small triangles to a unit of roomSpaceSteps' work (0.02 ms; 0.3 to 1 ms the first few times, before it is compiled)
/** Where the triangle P crosses the middle of fine levels l0..l1: a stretch of wall on each. Returns how much work it was. */
function _wallOf(J, P, l0, l1) {
  const { fx, fz, dx, dy, dz, WX, WZ, x0, x1, z0, z1, XA, XM, XB, ZA, ZM, ZB } = J, ax = P[0], ay = P[1], az = P[2], bx = P[3], by = P[4], bz = P[5], cx = P[6], cy = P[7], cz = P[8];
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, fxs = uy * vz - uz * vy, fzs = ux * vy - uy * vx, sX = fxs > 0 ? 1 : fxs < 0 ? -1 : 0, sZ = fzs > 0 ? 1 : fzs < 0 ? -1 : 0;
  let work = 0;
  for (let l = l0; l <= l1; l++) {
    // (the two of its sides that cross this level, and where: e0, f0 and e1, f1)
    const y = (l + 0.5) * dy, ha = ay - y, hb = by - y, hc = cy - y;
    let e0 = 0, f0 = 0, e1 = 0, f1 = 0;
    if ((ha > 0) !== (hb > 0)) {
      const u = ha / (ha - hb); e0 = ax + (bx - ax) * u; f0 = az + (bz - az) * u;
      if ((hb > 0) !== (hc > 0)) { const w = hb / (hb - hc); e1 = bx + (cx - bx) * w; f1 = bz + (cz - bz) * w; } else { const w = hc / (hc - ha); e1 = cx + (ax - cx) * w; f1 = cz + (az - cz) * w; }
    } else if ((hb > 0) !== (hc > 0)) {
      const u = hb / (hb - hc), w = hc / (hc - ha); e0 = bx + (cx - bx) * u; f0 = bz + (cz - bz) * u; e1 = cx + (ax - cx) * w; f1 = cz + (az - cz) * w;
    } else continue;
    const lz = Math.min(f0, f1), hz = Math.max(f0, f1), lx = Math.min(e0, e1), hx = Math.max(e0, e1);
    const k0 = Math.max(0, Math.ceil(lz / dz - 0.5)), k1 = Math.min(fz - 1, Math.floor(hz / dz - 0.5)), q0 = Math.max(0, Math.ceil(lx / dx - 0.5)), q1 = Math.min(fx - 1, Math.floor(hx / dx - 0.5));
    for (let k = k0; k <= k1; k++) {
      const p = (k + 0.5) * dz, w = hz - lz > 1e-6 ? e0 + (e1 - e0) * (p - f0) / (f1 - f0) : lx, i = l * fz + k;
      if (w < x0[i]) x0[i] = w; if (w > x1[i]) x1[i] = w;
      if (sX && p >= lz && p < hz) { const o = WX * i, g = w / dx; XA[_within(Math.ceil(g - 0.06), fx) + o] += sX; XM[_within(Math.ceil(g - 0.5), fx) + o] += sX; XB[_within(Math.ceil(g - 0.94), fx) + o] += sX; }
    }
    for (let k = q0; k <= q1; k++) {
      const p = (k + 0.5) * dx, w = hx - lx > 1e-6 ? f0 + (f1 - f0) * (p - e0) / (e1 - e0) : lz, i = l * fx + k;
      if (w < z0[i]) z0[i] = w; if (w > z1[i]) z1[i] = w;
      if (sZ && p >= lx && p < hx) { const o = WZ * i, g = w / dz; ZA[_within(Math.ceil(g - 0.06), fz) + o] += sZ; ZM[_within(Math.ceil(g - 0.5), fz) + o] += sZ; ZB[_within(Math.ceil(g - 0.94), fz) + o] += sZ; }
    }
    work += 2 + Math.max(0, k1 - k0) + Math.max(0, q1 - q0);
  }
  return work;
}
/** A unit of J's triangles, from where it had got to: what of each is wall, and what is roof. */
function _shellOf(J) {
  const { x, z, c, s, fx, fy, fz, dx, dy, dz } = J, { V, ix, n } = J.tris[J.m], hw = J.W / 2, hd = J.D / 2, P = _tri;
  let t = J.t, left = _UNIT;
  for (; t + 2 < n && left > 0; t += 3) {
    const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, d = (ix ? ix[t + 2] : t + 2) * 3;
    const arx = V[a] - x, arz = V[a + 2] - z, ay = V[a + 1], brx = V[b] - x, brz = V[b + 2] - z, by = V[b + 1], crx = V[d] - x, crz = V[d + 2] - z, cy = V[d + 1];
    const ax = c * arx - s * arz + hw, az = s * arx + c * arz + hd, bx = c * brx - s * brz + hw, bz = s * brx + c * brz + hd, cx = c * crx - s * crz + hw, cz = s * crx + c * crz + hd;
    P[0] = ax; P[1] = ay; P[2] = az; P[3] = bx; P[4] = by; P[5] = bz; P[6] = cx; P[7] = cy; P[8] = cz;
    left--;
    const l0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) / dy - 0.5)), l1 = Math.min(fy - 1, Math.floor(Math.max(ay, by, cy) / dy - 0.5));
    if (l0 <= l1) left -= _wallOf(J, P, l0, l1) * 0.1;
    // (a wall, seen from above, covers nothing; and most of the small ones lie between the points)
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-6) continue;
    const i0 = Math.max(0, _from(Math.min(ax, bx, cx) / dx - 1e-4)), i1 = Math.min(fx * 4, _from(Math.max(ax, bx, cx) / dx + 1e-4));
    if (i0 >= i1) continue;
    const j0 = Math.max(0, _from(Math.min(az, bz, cz) / dz - 1e-4)), j1 = Math.min(fz * 4, _from(Math.max(az, bz, cz) / dz + 1e-4));
    if (j0 >= j1) continue;
    P[9] = det;
    _roofOver(J, P, i0, i1, j0, j1);
    left -= (i1 - i0) * (j1 - j0) * 0.02;
  }
  if (t + 2 < n) J.t = t; else { J.m++; J.t = 0; }
}
/** Where the wall along one side of a level (n lines of A from i0 on, far: the far side) ends each line, into O: half way to the next line's, so that a round wall is not cut into. */
function _ends(A, O, n, i0, far) {
  const out = far ? -1e9 : 1e9;
  for (let k = 0, i = i0; k < n; k++, i++) {
    const a = A[i];
    let w = a;
    if (a !== out) {
      if (k > 0) { const b = A[i - 1]; if (b !== out) w = far ? Math.min(w, (a + b) / 2) : Math.max(w, (a + b) / 2); }
      if (k < n - 1) { const b = A[i + 1]; if (b !== out) w = far ? Math.min(w, (a + b) / 2) : Math.max(w, (a + b) / 2); }
    }
    O[i] = w;
  }
}
/** Fine level l, once all triangles are in: how many walls deep each cell of it is, so which are in the open air; and where its walls end. */
function _levelOf(J, l) {
  const { fx, fz, WX, WZ, XM, ZM, AIR } = J, rx = l * fz, rz = l * fx;
  for (const A of [J.XA, XM, J.XB]) _sumRows(A, WX, rx, fz);
  for (const A of [J.ZA, ZM, J.ZB]) _sumRows(A, WZ, rz, fx);
  for (let gz = 0, i = l * J.L; gz < fz; gz++) for (let gx = 0, a = WX * (rx + gz), b = gz + WZ * rz; gx < fx; gx++, i++, a++, b += WZ) if (XM[a] === 0 && ZM[b] === 0) AIR[i] = 1;
  _ends(J.x0, J.X0, fz, rx, false); _ends(J.x1, J.X1, fz, rx, true); _ends(J.z0, J.Z0, fx, rz, false); _ends(J.z1, J.Z1, fx, rz, true);
}
/** Of the roof over each column of fine cells in row gz of the plan the lowest there is, and what is over its middle. */
function _roofRow(J, gz) {
  const { fx, cover, low, mid } = J, row = fx * 4;
  for (let gx = 0, i = gz * fx; gx < fx; gx++, i++) {
    let m = Infinity; const o = gx * 4 + row * gz * 4;
    for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) { const y = cover[o + u + row * v]; if (y < m) m = y; }
    low[i] = m; mid[i] = Math.max(cover[o + 1 + row], cover[o + 2 + row * 2]);
  }
}
/** How far in from that side of its cell (0 -x, 1 +x, 2 -z, 3 +z) the outer wall of its rooms stands. */
function _insetOf(J, ix, iy, iz, side) {
  const { K, fx, fz, sx, sz, x0, x1, z0, z1 } = J;
  // (the nearest the wall comes to that side of the cell at each height of it; of those the farthest in, for windows set
  // back in bands, but for what is a setback and not a band)
  let least = Infinity, most = 0;
  for (let l = iy * K; l < iy * K + K; l++) { let w = Infinity; for (let k = 0; k < K; k++) w = Math.min(w, side === 0 ? x0[l * fz + iz * K + k] - ix * sx : side === 1 ? (ix + 1) * sx - x1[l * fz + iz * K + k] : side === 2 ? z0[l * fx + ix * K + k] - iz * sz : (iz + 1) * sz - z1[l * fx + ix * K + k]); if (w < 1e8) { least = Math.min(least, w); most = Math.max(most, w); } }
  const w = least > 1e8 ? 0 : Math.max(0, most < least + 0.7 ? most : least);
  return Math.min((side < 2 ? sx : sz) * 0.8, w + 0.3);
}
/** The quarters of a cell that have rooms (bits). pass 0: whether it has any, as if they filled it; 1: exactly, fine cell by fine cell. */
function _cellOf(J, ix, iy, iz, pass) {
  const { K, L, fx, fz, dx, dy, dz, sx, sz, WX, WZ, XA, XB, ZA, ZB, X0, X1, Z0, Z1, AIR, low, mid, cover, clip, inset } = J, i = ix + J.nx * (iz + J.nz * iy), row = fx * 4;
  // (its rooms' rectangle; a fine cell is in if what it has of that is within the walls)
  const xa = ix * sx + (pass ? inset[i * 4] : 0), xb = (ix + 1) * sx - (pass ? inset[i * 4 + 1] : 0), za = iz * sz + (pass ? inset[i * 4 + 2] : 0), zb = (iz + 1) * sz - (pass ? inset[i * 4 + 3] : 0), gap = pass ? 0.14 : -0.2;
  const free = pass ? 0 : 0.3;
  let bits = 0;
  for (let qy = 0; qy < K; qy++) {
    const y = iy * K + qy, up = Math.min((y + 1) * dy + 0.01, J.ny * J.sy - 0.05);
    for (let qz = 0; qz < K; qz++) {
      const gz = iz * K + qz, lx = y * fz + gz, az = Math.max(gz * dz + free * dz, za), bz = Math.min((gz + 1) * dz - free * dz, zb), xn = X0[lx] + gap, xf = X1[lx] - gap;
      if (bz <= az) continue;
      for (let qx = 0; qx < K; qx++) {
        const gx = ix * K + qx, col = gx + fx * gz, lz = y * fx + gx, at = col + L * y;
        if (mid[col] < up) continue;
        const ax = Math.max(gx * dx + free * dx, xa), bx = Math.min((gx + 1) * dx - free * dx, xb);
        if (bx <= ax || ax < xn || bx > xf || az < Z0[lz] + gap || bz > Z1[lz] - gap) continue;
        // (in the open air; or in part: the gap next to it reaches in here)
        if (AIR[at]) { if (pass) J.aired++; continue; }
        if ((gx > 0 && AIR[at - 1] && XA[gx + WX * lx] === 0) || (gx < fx - 1 && AIR[at + 1] && XB[gx + WX * lx] === 0) || (gz > 0 && AIR[at - fx] && ZA[gz + WZ * lz] === 0) || (gz < fz - 1 && AIR[at + fx] && ZB[gz + WZ * lz] === 0)) continue;
        if (!pass) return 1;
        // (roof over all it has of the rooms' rectangle, not only over its middle: a slot in the wall, a light well, a wall at a slant)
        if (low[col] < up) {
          let open = false;
          for (let v = 0; v < 4 && !open; v++) {
            const wz = (gz + SUB[v]) * dz;
            if (wz < za - 0.05 || wz > zb + 0.05) continue;
            for (let u = 0; u < 4; u++) { const wx = (gx + SUB[u]) * dx; if (wx >= xa - 0.05 && wx <= xb + 0.05 && cover[gx * 4 + u + row * (gz * 4 + v)] < up) { open = true; break; } }
          }
          if (open) continue;
        }
        bits |= 1 << ((qx * 2 + 1 > K ? 1 : 0) + (qz * 2 + 1 > K ? 2 : 0));
        J.kept++; clip[at] = 255;
      }
    }
  }
  return bits;
}
/** Row u of the cells: level by level, first which have any rooms, as if they filled them; then where their outer walls stand, and then exactly. */
function _roomsOf(J, u) {
  const { nx, nz, had, rooms, inset } = J, iy = (u / nz / 2) | 0, r = u - iy * nz * 2, iz = r % nz;
  if (r < nz) { for (let ix = 0; ix < nx; ix++) had[ix + nx * iz] = _cellOf(J, ix, iy, iz, 0); return; }
  for (let ix = 0; ix < nx; ix++) {
    const c = ix + nx * iz, i = c + nx * nz * iy;
    if (!had[c]) continue;
    if (ix === 0 || !had[c - 1]) inset[i * 4] = _insetOf(J, ix, iy, iz, 0);
    if (ix === nx - 1 || !had[c + 1]) inset[i * 4 + 1] = _insetOf(J, ix, iy, iz, 1);
    if (iz === 0 || !had[c - nx]) inset[i * 4 + 2] = _insetOf(J, ix, iy, iz, 2);
    if (iz === nz - 1 || !had[c + nx]) inset[i * 4 + 3] = _insetOf(J, ix, iy, iz, 3);
    if ((rooms[i] = _cellOf(J, ix, iy, iz, 1))) J.any++;
  }
}
/** Where in a building there may be rooms: under its roof and within its walls, on the fine grid (K to a cell each way).
 *  tris: its triangles ([{ V, ix, n }], world), in the frame x, z, c, s (a lot's middle and turn). Returns null (nowhere), or
 *  { clip: 255 / 0 for every fine cell, rooms: for every cell which of its quarters have any (bits: 1 -x -z, 2 +x -z, 4 -x +z,
 *  8 +x +z), inset: how far in from each side of its cell (-x, +x, -z, +z) the outer wall of its rooms stands }.
 *  So a round, stepped or tapering tower has floors up to its glass, and nothing of them comes through it. */
export function roomSpace(o) { const q = roomSpaceSteps(o); q.step(Infinity); return q.result; }
/** The same a piece at a time, for a building that may be hit soon: step(ms) works on it for about ms (one unit of it at least:
 *  _UNIT) and returns whether it is done; `result` is then what roomSpace(o) returns, to the bit (undefined until then).
 *  Any number may be under way at once, and roomSpace be called between their steps; one that is not wanted any more is just let go.
 *  It reads nothing but o, as it goes: until it is done the caller must leave as they are the numbers in o, the list tris and
 *  what is in its arrays. V is the caller's own, in world space, and no use once the building stands elsewhere; ix is the
 *  model's own index: that geometry may be let go or off the graphics card, but its index not be written to. */
export function roomSpaceSteps(o) {
  let J = null;
  const q = { result: undefined, step(ms) {
    if (q.result !== undefined) return true;
    const t0 = performance.now();
    do {
      if (!J) J = _roomJob(o);
      else if (J.m < J.tris.length) _shellOf(J);
      else if (J.l < J.fy) _levelOf(J, J.l++);
      else if (J.r < J.fz) _roofRow(J, J.r++);
      else if (J.y < J.ny * J.nz * 2) _roomsOf(J, J.y++);
      // (most of it said to be open air: a model whose faces face anyhow. That test is left out, and only what hangs on it is done again)
      else if (J.aired > J.kept * 0.6) { J.AIR.fill(0); J.clip.fill(0); J.rooms.fill(0); J.inset.fill(0.32); J.y = J.any = J.kept = J.aired = 0; } else {
        q.result = J.any ? { clip: J.clip, rooms: J.rooms, inset: J.inset } : null;
        if (_sets.length < 2) _sets.push(J.set);
        J = o = null;
        return true;
      }
    } while (performance.now() - t0 < ms);
    return false;
  } };
  return q;
}
function _roomJob({ tris, x, z, c, s, W, D, nx, ny, nz, sx, sy, sz, K }) {
  const set = _sets.pop() || [], fx = nx * K, fy = ny * K, fz = nz * K, L = fx * fz, WX = fx + 1, WZ = fz + 1, N = nx * ny * nz, F32 = (k, n, v) => scratch(set, k, Float32Array, n, v), deep = (k) => scratch(set, k, Int8Array, (L + (fx + fz) * 2) * fy, 0);
  const at = (k, n, d) => { const a = scratch(set, k, Float64Array, n * 4, 0); for (let i = 0; i < n * 4; i++) a[i] = ((i >> 2) + SUB[i & 3]) * d; return a; };
  return { set, tris, x, z, c, s, W, D, nx, ny, nz, sx, sy, sz, K, fx, fy, fz, L, WX, WZ, dx: sx / K, dy: sy / K, dz: sz / K,
    // the walls: at the middle of every fine level, the first and last of them along each line of fine cells, both ways (and, X0.., where each line ends: _ends)
    x0: F32(0, fy * fz, 1e9), x1: F32(1, fy * fz, -1e9), z0: F32(2, fy * fx, 1e9), z1: F32(3, fy * fx, -1e9), X0: F32(11, fy * fz, 0), X1: F32(12, fy * fz, 0), Z0: F32(13, fy * fx, 0), Z1: F32(14, fy * fx, 0),
    // and how many walls deep each fine cell is along x and along z (walls that face one way less those that face the other,
    // so shells that overlap do no harm), at its middle and near either side of it (0.06, 0.5, 0.94): 0 is the open air of a gap
    // between two wings, roofed or not. (A model's faces may be anyhow: a place is outside, AIR, if both ways say so)
    XA: deep(4), XM: deep(5), XB: deep(6), ZA: deep(7), ZM: deep(8), ZB: deep(9), AIR: scratch(set, 15, Uint8Array, L * fy, 0),
    // the roof: the highest there is over sixteen points (at PX, PZ) of every fine cell of the plan; of those the lowest, and over its middle
    cover: F32(10, L * 16, -1), PX: at(18, fx, sx / K), PZ: at(19, fz, sz / K), low: F32(16, L, 0), mid: F32(17, L, 0),
    clip: new Uint8Array(L * fy), rooms: new Uint8Array(N), inset: new Float32Array(N * 4).fill(0.32), had: scratch(set, 20, Uint8Array, nx * nz, 0),
    any: 0, kept: 0, aired: 0, m: 0, t: 0, l: 0, r: 0, y: 0 };   // (how far it is: mesh, corner, fine level, row of the plan, row of the cells)
}
/** What the rooms of a building are, from its recipe rc { S: { nx, ny, nz, N, type }, core, rooms, inset, clip (roomSpace; none of
 *  the last: all of every cell), K, W, D, sx, sy, sz, seq, color }: how many storeys a cell, where its stairs are. null: it has none. */
export function planRooms(rc, halls) {
  const { nx, ny, nz, N, type } = rc.S, { W, D, sx, sy, sz, seq } = rc, full = new Uint8Array(N), L = nx * nz;
  let cells = 0;
  for (let i = 0; i < N; i++) if (rc.rooms[i]) { full[i] = 1; cells++; }
  if (!cells) return null;
  const top = new Int16Array(L).fill(-1), foot = new Int16Array(L).fill(ny), whole = new Int16Array(L);
  for (let i = 0; i < N; i++) if (full[i]) { const c = i % L, y = (i / L) | 0; top[c] = Math.max(top[c], y); foot[c] = Math.min(foot[c], y); if (rc.rooms[i] === 15) whole[c]++; }
  // (a cell much larger than a plan is two or more of them)
  const tx = Math.max(1, Math.round(sx / 4.2)), tz = Math.max(1, Math.round(sz / 4.2)), row = museumOf(rc.land, rc.city), mus = row && row.ground ? row : null, spc = THREE.MathUtils.clamp(Math.round(sy / (mus ? mus.storey : ROOM_STOREY)), 1, 6), rooms = cells * spc;
  // The core: where the structure is strongest; a building with none gets one stair; and any of some width has
  // another at its edge, as real ones do, where a torn wall is more likely to show it. (turn: which way its landing faces)
  const core = new Int8Array(L).fill(-1);
  const face = (c) => { // (its landing looks to the nearest wall)
    const x = c % nx, z = (c / nx) | 0, d = [z, nx - 1 - x, nz - 1 - z, x];
    let b = 0; for (let k = 1; k < 4; k++) if (d[k] < d[b]) b = k;
    return b;
  };
  // (never more than about a third of the floor: where few of a building's cells have rooms at all, they are not all
  // stairs; and not in a corner the wall cuts off, if there is a place that is whole)
  const cols = top.reduce((s, t) => s + (t >= 0 ? 1 : 0), 0), mostCore = cols < 2 || mus ? 0 : Math.max(1, Math.floor(cols * 0.34)), fits = (c) => whole[c] >= (top[c] - foot[c] + 1) * 0.7 && !(row && row.halls && row.halls.some(({ at }) => (at[0] > 0 || at[1] > 0) && (c % nx + 0.5) / nx > at[0] && (c % nx + 0.5) / nx < at[2] && (((c / nx) | 0) + 0.5) / nz > at[1] && (((c / nx) | 0) + 0.5) / nz < at[3]));   // (nor in a hall)
  let any = 0, best = -1, bestS = -1;
  for (let c = 0; c < L; c++) {
    if (top[c] < 0) continue;
    for (let y = 0; y < ny && core[c] < 0 && any < mostCore && fits(c); y++) if (full[c + L * y] && rc.core[c + L * y] === 1) { core[c] = face(c); any++; }
    const s = whole[c] * 6 + (top[c] - foot[c]) * 4 + _h(seq, c, 5, 9) - (row && row.halls && !fits(c) ? 1000 : 0); if (s > bestS) { bestS = s; best = c; }
  }
  if (!any && best >= 0 && mostCore) core[best] = face(best);
  if (cols >= 8 && !mus) {
    let e = -1, es = -1;
    for (let c = 0; c < L; c++) { const x = c % nx, z = (c / nx) | 0; if (core[c] >= 0 || !fits(c) || top[c] < top[best] || !(x === 0 || z === 0 || x === nx - 1 || z === nz - 1)) continue; const s = _h(seq, c, 17, 3); if (s > es) { es = s; e = c; } }
    if (e >= 0) core[e] = face(e);
  }
  const hs = sy / spc, size = Math.max(W / 2, D / 2, ny * sy) * 1.01 + 1, use = rc.use || (row && row.use);
  const p = { rc, mus, nx, ny, nz, N, W, D, sx, sy, sz, seq, tx, tz, spc, hs, th: Math.min(0.14, hs * 0.2), rooms, full, core, top, foot, size, flats: type === 'masonry', use: USES[use] ? use : '', K: rc.K || 1, clip: rc.clip || null, inst: rc.inset || null,
    side: new THREE.Color(0.62, 0.6, 0.57).lerp(rc.color, 0.18), halls: null };
  if (row && row.halls) p.halls = halls || _placeHalls(p, row.halls);
  return p;
}
/** Is there room for rooms at x, y, z (in the building's own axes, its foot in the middle)? */
function roomAt(p, x, y, z) {
  if (!p.clip) return true;
  const K = p.K, fx = p.nx * K, fz = p.nz * K, a = Math.floor((x + p.W / 2) / p.sx * K), b = Math.floor(y / p.sy * K), c = Math.floor((z + p.D / 2) / p.sz * K);
  return a >= 0 && b >= 0 && c >= 0 && a < fx && b < p.ny * K && c < fz && p.clip[a + fx * (c + fz * b)] !== 0;
}
/** Is there any, anywhere on this storey of this cell? */
function anyRoom(p, ix, iz, ya, yb) {
  if (!p.clip) return true;
  const K = p.K, fx = p.nx * K, fz = p.nz * K, b0 = Math.floor(ya / p.sy * K + 0.01), b1 = Math.min(p.ny * K - 1, Math.floor(yb / p.sy * K - 0.01));
  for (let b = b0; b <= b1; b++) for (let c = iz * K; c < iz * K + K; c++) for (let a = ix * K; a < ix * K + K; a++) if (p.clip[a + fx * (c + fz * b)]) return true;
  return false;
}
// (a building of one use: what its ground floor is, what the floors over it are)
const USES = { hotel: [[L_LOBBY, L_CAFE], [L_HOTEL]], halls: [[L_LOBBY, L_LOBBY, L_CAFE], [L_MEET, L_CAFE, L_LOBBY, L_LUNCH]] };
/** What this storey of this cell is: an index of LAYOUTS. */
function useOf(p, ix, iz, storey, roof) {
  if (p.use) return USES[p.use][storey ? 1 : 0][Math.floor(_h(p.seq, ix, iz, storey) * USES[p.use][storey ? 1 : 0].length)];
  const { seq, flats } = p, r = _h(seq, ix, iz, storey), r2 = _h(seq, storey, 7, 3), tenant = Math.floor(_h(seq, storey / 4 | 0, 2, 8) * 3);
  if (storey === 0) return r < 0.7 || p.nx * p.nz < 3 ? L_LOBBY : L_CAFE;
  if (roof && !flats) return L_PLANT;
  if (flats) return storey === 1 && r < 0.25 ? L_CAFE : r < 0.5 ? L_FLAT : r < 0.94 ? L_FLAT + 1 : L_LET;
  // (now and then a whole storey is one thing; within an office floor there are meeting rooms, a break room, offices)
  if (r2 < 0.08) return L_HOTEL;
  if (r2 < 0.13) return r < 0.8 ? L_SERVERS : L_OFFICE + 2;
  if (r2 < 0.18) return r < 0.6 ? L_GYM : L_LUNCH;
  if (r2 < 0.23) return r < 0.5 ? L_CAFE : L_LUNCH;
  if (r2 < 0.29) return L_FLAT + (r < 0.5 ? 1 : 0);
  if (r2 < 0.33) return L_LET;
  return r < 0.15 ? L_MEET : r < 0.27 ? L_LUNCH : r < 0.43 ? L_PRIVATE : L_OFFICE + (r < 0.8 ? tenant : (tenant + 1) % 3);
}

// (the arrays rooms are laid out in before they are copied to their building's: grown as needed, kept)
const B = { P: new Int16Array(4 * 16384), N: new Int8Array(4 * 16384), C: new Uint8Array(4 * 16384), UV: new Uint16Array(2 * 16384), R: new Int8Array(4 * 16384), n: 0, cap: 16384 };
function _grow() {
  B.cap *= 2;
  for (const [k, s] of [['P', 4], ['N', 4], ['C', 4], ['UV', 2], ['R', 4]]) { const a = new B[k].constructor(B.cap * s); a.set(B[k]); B[k] = a; }
}
const _b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0), _n8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));
const ANCHOR = 1.5;   // u: the farthest a tear's piece may reach from where it is held
let _sc = 1;          // (32767 / the building's size: corners are whole numbers of it)
function vert(x, y, z, nx, ny, nz, u, v, r, g, b, lit, kind, ax, ay, az) {
  const n = B.n++, o = n * 4;
  B.P[o] = x * _sc; B.P[o + 1] = y * _sc; B.P[o + 2] = z * _sc;
  B.N[o] = nx * 127; B.N[o + 1] = ny * 127; B.N[o + 2] = nz * 127;
  B.C[o] = r; B.C[o + 1] = g; B.C[o + 2] = b; B.C[o + 3] = lit;
  B.UV[n * 2] = u * 65535; B.UV[n * 2 + 1] = v * 65535;
  B.R[o] = ax; B.R[o + 1] = ay; B.R[o + 2] = az; B.R[o + 3] = kind;
}
/** A quad by its corners. at: where a tear's piece is held (the corners are masked by that point, not by where they are). */
const _n = [0, 0, 0];
function put(a, b, c, d, uv, col, lit, kind = K_PLAIN, at = null) {
  if (B.n + 4 > B.cap) _grow();
  const n = _n; _face(a, b, c, n);
  const r = _b8(col[0] * 0.85), g = _b8(col[1] * 0.85), bl = _b8(col[2] * 0.85), l = _b8(lit);
  for (let k = 0; k < 4; k++) {
    const p = k === 0 ? a : k === 1 ? b : k === 2 ? c : d;
    vert(p[0], p[1], p[2], n[0], n[1], n[2], uv[k === 0 || k === 3 ? 0 : 2], uv[k < 2 ? 3 : 1], r, g, bl, l, kind,
      at ? _n8((at[0] - p[0]) / ANCHOR) : 0, at ? _n8((at[1] - p[1]) / ANCHOR) : 0, at ? _n8((at[2] - p[2]) / ANCHOR) : 0);
  }
}
/** Quads [i0, i1) of a plan, laid over the floor x0..x1, z0..z1 at y, ky x as high. of: only those whose middle is in this part of it, x0 x1 z0 z1. */
function lay(p, whole, Q, i0, i1, x0, z0, dx, dz, y, ky, top, tint, lit, of = null) {
  while (B.n + (i1 - i0) * 4 > B.cap) _grow();
  const l = _b8(lit);
  for (let o = i0 * Q_N, e = i1 * Q_N; o < e; o += Q_N) {
    if (of) { const mx = x0 + (Q[o] + Q[o + 6]) / 2 * dx, mz = z0 + (Q[o + 2] + Q[o + 8]) / 2 * dz; if (mx < of[0] || mx >= of[1] || mz < of[2] || mz >= of[3]) continue; }
    // (where the building's wall cuts the plan off: none of what is all outside it)
    if (!whole) {
      const mx = (Q[o] + Q[o + 6]) / 2, mz = (Q[o + 2] + Q[o + 8]) / 2, at = y + 0.12;
      if (!roomAt(p, x0 + mx * dx, at, z0 + mz * dz) && !roomAt(p, x0 + Q[o] * dx, at, z0 + Q[o + 2] * dz) && !roomAt(p, x0 + Q[o + 6] * dx, at, z0 + Q[o + 8] * dz)) continue;
    }
    const r = _b8(Q[o + 23] * tint[0] * 0.85), g = _b8(Q[o + 24] * tint[1] * 0.85), b = _b8(Q[o + 25] * tint[2] * 0.85), kind = Q[o + 27];
    for (let k = 0; k < 4; k++) vert(x0 + Q[o + k * 3] * dx, Math.min(top, y + Q[o + k * 3 + 1] * ky), z0 + Q[o + k * 3 + 2] * dz, Q[o + 12], Q[o + 13], Q[o + 14], Q[o + 15 + k * 2], Q[o + 16 + k * 2], r, g, b, l, kind, 0, 0, 0);
  }
}
/** A floor's picture on x0..x1, z0..z1, turned as its plan is (planOf), or a part of it. */
function slabTop(x0, x1, z0, z1, y, uv, t, tint, lit) {
  if (B.n + 4 > B.cap) _grow();
  // (the plan's own corners, before it was turned, that each corner of the floor shows)
  const r = _b8(tint[0] * 0.85), g = _b8(tint[1] * 0.85), b = _b8(tint[2] * 0.85), l = _b8(lit);
  for (const [cx, cz] of [[0, 1], [1, 1], [1, 0], [0, 0]]) {
    let u = cx - 0.5, v = cz - 0.5;
    for (let k = 0; k < (t & 3); k++) { const w = u; u = -v; v = w; }
    if (t & 4) u = -u;
    vert(cx ? x1 : x0, y, cz ? z1 : z0, 0, 1, 0, uv[0] + (uv[2] - uv[0]) * (u + 0.5), uv[1] + (uv[3] - uv[1]) * (v + 0.5), r, g, b, l, K_SLAB, 0, 0, 0);
  }
}
const slabUnder = (x0, x1, z0, z1, y, uv, tint, lit) => put([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], uv, tint, lit, K_SLAB);
const DARK = [0.32, 0.32, 0.34], STEEL = [0.55, 0.57, 0.6], RUST = [0.5, 0.29, 0.17];

/** Is any of cell i cut off (it has rooms in all four quarters, but not in all of each)? */
function edge4(p, i) {
  const { nx, nz, K } = p, L = nx * nz, c = i % L, ix = c % nx, iz = (c / nx) | 0, iy = (i / L) | 0, fx = nx * K, fz = nz * K;
  for (let b = iy * K; b < iy * K + K; b++) for (const a of [ix * K, ix * K + K - 1]) for (const q of [iz * K, iz * K + K - 1]) if (!p.clip[a + fx * (q + fz * b)]) return true;
  return false;
}
/** The rooms of cell i of p, onto B. lod: how much there is to them (ROOM_LODS). */
function makeCell(p, i, lod) {
  const { nx, ny, nz, sx, sy, sz, W, D, seq, full, hs, th, spc, tx, tz, side } = p, L = nx * nz, c = i % L, ix = c % nx, iz = (c / nx) | 0, iy = (i / L) | 0;
  if (!full[i]) return;
  const has = (x, z, y = iy) => x >= 0 && z >= 0 && y >= 0 && x < nx && z < nz && y < ny && full[x + nx * (z + nz * y)] === 1;
  const e0 = !has(ix - 1, iz), e1 = !has(ix + 1, iz), f0 = !has(ix, iz - 1), f1 = !has(ix, iz + 1), inset = p.inst, in0 = (k) => (inset ? inset[i * 4 + k] : 0.32);
  const xa = ix * sx - W / 2 + (e0 ? in0(0) : 0), xb = (ix + 1) * sx - W / 2 - (e1 ? in0(1) : 0), za = iz * sz - D / 2 + (f0 ? in0(2) : 0), zb = (iz + 1) * sz - D / 2 - (f1 ? in0(3) : 0);
  const whole = !p.clip || p.rc.rooms[i] === 15 && !edge4(p, i), isCore = p.core[c] >= 0, edge = e0 || e1 || f0 || f1, sideC = [side.r, side.g, side.b];
  // its columns, floor to roof of the cell: one at the corner it shares, the others where the plan ends
  const y0 = iy * sy + (iy ? 0 : 0.04), y1 = iy * sy + sy, cw = p.flats ? 0.05 : 0.07, cuv = _uv.column, colC = [0.8, 0.79, 0.76];
  for (const [x, z, on] of [[xa, za, true], [xb, za, e1], [xa, zb, f1], [xb, zb, e1 && f1]]) {
    if (!on || (isCore && !edge) || (p.halls && _hallAt(p, x, z, iy * spc, iy * spc + spc))) continue;
    const x0 = x - (x === xa && !e0 ? cw : x === xb ? 2 * cw : 0), z0 = z - (z === za && !f0 ? cw : z === zb ? 2 * cw : 0), x1 = x0 + 2 * cw, z1 = z0 + 2 * cw;
    put([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cuv, colC, 0.6); put([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cuv, colC, 0.6);
    put([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cuv, colC, 0.6); put([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cuv, colC, 0.6);
  }
  for (let k = 0; k < spc; k++) {
    const storey = iy * spc + k, y = iy * sy + k * hs + (storey ? 0 : 0.04), yt = y + th, yc = iy * sy + (k + 1) * hs, roof = p.top[c] === iy && k === spc - 1;
    if (!anyRoom(p, ix, iz, iy * sy + k * hs, iy * sy + (k + 1) * hs)) continue;
    const who = TENANTS[Math.floor(_h(seq, storey / 3 | 0, 11, 4) * TENANTS.length)];
    const lit = _lightOf(p, ix, iz, storey);
    if (p.halls && !isCore && _besideHall(p, i, storey, lod, whole, [xa, xb, za, zb], [e0, e1, f0, f1], y, yt, yc, roof, sideC, who)) continue;
    // (its edge where the plan ends)
    if (e0) put([xa, y, za], [xa, y, zb], [xa, yt, zb], [xa, yt, za], _uv.concrete, sideC, 0);
    if (e1) put([xb, y, zb], [xb, y, za], [xb, yt, za], [xb, yt, zb], _uv.concrete, sideC, 0);
    if (f0) put([xb, y, za], [xa, y, za], [xa, yt, za], [xb, yt, za], _uv.concrete, sideC, 0);
    if (f1) put([xa, y, zb], [xb, y, zb], [xb, yt, zb], [xa, yt, zb], _uv.concrete, sideC, 0);
    // (the outer walls from within: windows and blinds, curtains in a flat)
    const wp = p.mus ? p.mus.wall : 'wall' + (p.flats ? 17 : 16), win = part(wp, 0, Math.min(1, (xb - xa) / 3.6)), winZ = part(wp, 0, Math.min(1, (zb - za) / 3.6)), t0 = p.mus ? p.mus.tint || WHITE : who[0];
    if (e0) put([xa, yt, zb], [xa, yt, za], [xa, yc, za], [xa, yc, zb], winZ, t0, lit, K_WITHIN);
    if (e1) put([xb, yt, za], [xb, yt, zb], [xb, yc, zb], [xb, yc, za], winZ, t0, lit, K_WITHIN);
    if (f0) put([xa, yt, za], [xb, yt, za], [xb, yc, za], [xa, yc, za], win, t0, lit, K_WITHIN);
    if (f1) put([xb, yt, zb], [xa, yt, zb], [xa, yc, zb], [xb, yc, zb], win, t0, lit, K_WITHIN);
    if (isCore) coreFloor(p, c, storey, roof, xa + 0.012, xb - 0.012, za + 0.012, zb - 0.012, y, yt, yc, lit, who);
    else if (p.mus) galleries(p, whole, ix, iz, storey, lod, xa, xb, za, zb, y, yt, yc, lit);
    else for (let a = 0; a < tx; a++) for (let b = 0; b < tz; b++) {
      const x0 = xa + (xb - xa) * a / tx, x1 = xa + (xb - xa) * (a + 1) / tx, z0 = za + (zb - za) * b / tz, z1 = za + (zb - za) * (b + 1) / tz;
      const kind = useOf(p, ix * 3 + a, iz * 3 + b, storey, roof), LY = LAYOUTS[kind], t = Math.floor(_h(seq, storey, ix * 7 + a + 3, iz * 5 + b + 5) * 8), P = planOf(kind, t), ky = Math.min(1.35, hs / ROOM_STOREY);
      slabTop(x0, x1, z0, z1, yt, _uv['floor' + kind], t, kind < 3 ? who[1] : WHITE, lit);
      if (storey) slabUnder(x0, x1, z0, z1, y, _ceil(LAYOUTS[useOf(p, ix * 3 + a, iz * 3 + b, storey - 1, false)]), WHITE, _lightOf(p, ix, iz, storey - 1));
      // (partitions to the ceiling, whatever the storey's height is)
      lay(p, whole, P.walls, 0, P.walls.length / Q_N, x0, z0, x1 - x0, z1 - z0, yt, (yc - yt) / (ROOM_STOREY - 0.14), yc - 0.004, t0, lit);
      const most = ROOM_LODS[lod][0];
      let n = 0; for (const e of P.ends) { if (e > most) break; n = e; }
      lay(p, whole, P.items, 0, n, x0, z0, x1 - x0, z1 - z0, yt, ky, yc - 0.03, WHITE, lit);
    }
    // (over the top storey: what the roof is laid on)
    if (roof) { slabUnder(xa, xb, za, zb, yc - 0.03, p.mus ? _uv.mcGlass : _uv.ceil2, WHITE, lit); slabTop(xa, xb, za, zb, yc - 0.012, _uv.concrete, 0, [0.7, 0.7, 0.7], 0); }
    tears(p, i, storey, xa, xb, za, zb, y, yt, yc, ROOM_LODS[lod][1]);
  }
  if (p.halls && !isCore) for (const H of p.halls) _layHall(p, H, i, lod);
}
const _ceil = (L) => _uv[typeof L.ceil === 'string' ? L.ceil : 'ceil' + L.ceil];
/** A museum's floor: its plans keep their size (18 m, or near it), whatever its cells are; a cell has what of them is in it. */
function galleries(p, whole, ix, iz, storey, lod, xa, xb, za, zb, y, yt, yc, lit) {
  const { W, D, seq } = p, gx = Math.max(1, Math.round(W / 3.4)), gz = Math.max(1, Math.round(D / 3.4)), w = W / gx, d = D / gz, most = ROOM_LODS[lod][0] * 9;
  const use = (a, b, s) => LAYOUTS[museumUse(p.mus, a, b, s)], at = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v))), a0 = at((xa + W / 2) / w + 1e-4, gx), a1 = at((xb + W / 2) / w - 1e-4, gx), b0 = at((za + D / 2) / d + 1e-4, gz), b1 = at((zb + D / 2) / d - 1e-4, gz);
  for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
    const x0 = a * w - W / 2, z0 = b * d - D / 2, of = [Math.max(xa, x0), Math.min(xb, x0 + w), Math.max(za, z0), Math.min(zb, z0 + d)], L = use(a, b, storey), k = LAYOUTS.indexOf(L), P = planOf(k, (_h(seq, storey, a + 3, b + 5) * 2 | 0) * 2 + (_h(seq, a, b, storey + 7) < 0.5 ? 4 : 0));
    slabTop(of[0], of[1], of[2], of[3], yt, _uv[L.floor], 0, WHITE, lit);
    if (storey) slabUnder(of[0], of[1], of[2], of[3], y, _ceil(use(a, b, storey - 1)), WHITE, lit);
    lay(p, whole, P.walls, 0, P.walls.length / Q_N, x0, z0, w, d, yt, (yc - yt) / (ROOM_STOREY - 0.14), yc - 0.004, WHITE, lit, of);
    let n = 0; for (const e of P.ends) { if (e > most) break; n = e; }
    lay(p, whole, P.items, 0, n, x0, z0, w, d, yt, 1, yc - 0.03, WHITE, lit, of);
  }
}
// ---- halls: rooms of any size, storeys high (greatRooms.js says which building has one where, and builds it in metres)
/** Where the halls of a building are: { o (its line of the table), x0, x1, z0, z1 (u), s0, s1 (from storey, up to storey), y (its floor), w, d, h (its size, metres, its front to +z), turn }. */
function _placeHalls(p, list) {
  const { nx, ny, nz, W, D, sx, sz, hs, th, spc, full, inst } = p, L = nx * nz, out = [];
  for (const o of list) {
    const oy = o.y && o.y.map((v) => (v < 0 ? ny * p.sy / U + v : v)); // (less than nothing: from the roof down)
    const [ax, az, bx, bz] = o.at, inX = (ix) => (ix + 0.5) / nx > ax && (ix + 0.5) / nx < bx, inZ = (iz) => (iz + 0.5) / nz > az && (iz + 0.5) / nz < bz;
    // (as high as there is room over a good part of it, fine cell by fine cell: over, how much; a dome's narrows)
    const K = p.K, dy = p.sy / K; let s0 = oy ? Math[o.exact ? 'floor' : 'round'](oy[0] * U / hs) : 0; const end = Math.min(ny * spc, oy ? Math.max(s0 + 1, Math.round(oy[1] * U / hs)) : ny * spc) * hs, l0 = Math.round(s0 * hs / dy), open = [];
    for (let l = l0; (l + 0.5) * dy < end; l++) { let n = 0; for (let k = 0; k < 81; k++) if (roomAt(p, (ax + (bx - ax) * ((k % 9) + 0.5) / 9 - 0.5) * W, (l + 0.5) * dy, (az + (bz - az) * (((k / 9) | 0) + 0.5) / 9 - 0.5) * D)) n++; open.push(n); }
    const most = Math.max(...open) * (o.over ?? 0.5); let top = 0; open.forEach((n, k) => { if (n && n >= most) top = Math.min(end, (l0 + k + 1) * dy); });
    // (one that stands on open arches, or on piles, begins where its rooms do)
    const foot = s0 ? 0 : Math.max(0, open.findIndex((n) => n && n >= most)) * dy; s0 = Math.max(s0, Math.floor(foot / hs + 0.05));
    const s1 = Math.ceil(top / hs - 0.05);
    if (s1 <= s0) continue;
    // (a side of it that is the building's own is where most of that wall is)
    const wall = (across, far, n, m, step, half, k) => {
      const v = [];
      for (let y = Math.floor(s0 / spc); y <= Math.floor((s1 - 1) / spc); y++) for (let a = 0; a < m; a++) if ((across ? inZ : inX)(a)) for (let q = 0; q < n; q++) { const b = far ? n - 1 - q : q, i = (across ? b + nx * a : a + nx * b) + L * y; if (full[i]) { const r = inst ? inst[i * 4 + k] : 0.32; v.push(far ? (b + 1) * step - half - r : b * step - half + r); break; } }
      v.sort((a, b) => a - b);
      return v[v.length >> 1];
    };
    const x0 = ax <= 0 ? wall(true, false, nx, nz, sx, W / 2, 0) : ax * W - W / 2, x1 = bx >= 1 ? wall(true, true, nx, nz, sx, W / 2, 1) : bx * W - W / 2, z0 = az <= 0 ? wall(false, false, nz, nx, sz, D / 2, 2) : az * D - D / 2, z1 = bz >= 1 ? wall(false, true, nz, nx, sz, D / 2, 3) : bz * D - D / 2;
    if (!(x1 - x0 > 1 && z1 - z0 > 1)) continue;
    const y = o.exact ? oy[0] * U : Math.max(foot, s0 * hs) + (s0 || foot ? 0 : 0.04) + th, turn = 'senw'.indexOf(o.face || (o.long && x1 - x0 > (z1 - z0) * 1.2 ? 'w' : 's')), a = (x1 - x0) / U, b = (z1 - z0) / U;
    // (up: how far to either side of its middle there is still room high up in it, m: where a church's upper windows are)
    const free = []; for (let k = 1; k < 10; k++) for (const e of [1, -1]) { let u = 0; for (const l = turn % 2 ? (z1 - z0) / 2 : (x1 - x0) / 2; u < l; u += 0.1) { const v = e * u, g = k / 10; if (!(turn % 2 ? roomAt(p, x0 + (x1 - x0) * g, y + (top - y) * 0.7, (z0 + z1) / 2 + v) : roomAt(p, (x0 + x1) / 2 + v, y + (top - y) * 0.7, z0 + (z1 - z0) * g))) break; } free.push(u / U); }
    free.sort((a, b) => a - b); const up = free[9];
    out.push({ o, up, x0, x1, z0, z1, s0, s1, y, turn, w: turn % 2 ? b : a, d: turn % 2 ? a : b, h: o.exact > 1 ? o.exact : o.exact ? oy[1] - oy[0] : (top - y) / U - 0.05, top, parts: null }); // (exact: just there, whatever the storeys come to; more than 1: how high)
  }
  return out.length ? out : null;
}
/** Does a hall stand (or end) at x, z, on any of the storeys a to b? */
const _hallAt = (p, x, z, a, b) => p.halls.some((H) => H.s0 < b && H.s1 > a && x > H.x0 - 0.15 && x < H.x1 + 0.15 && z > H.z0 - 0.15 && z < H.z1 + 0.15);
/** A hall's quads, each with the cell its middle is in: cell -> [the large ones, the small]. None where the building has no room for it.
 *  ms: how long to work on it now; false: there is more to do, ask again. */
function _hallParts(p, H, ms = Infinity) {
  if (H.parts) return H.parts;
  const { nx, ny, nz, W, D, sx, sy, sz, full, K } = p, c = [1, 0, -1, 0][H.turn], s = [0, 1, 0, -1][H.turn], mx = (H.x0 + H.x1) / 2, mz = (H.z0 + H.z1) / 2, t0 = performance.now();
  if (!H.work) { const Q = []; HALLS[H.o.hall](Q, H.w, H.d, H.h, { ...H.o, up: H.up }); H.work = { Q, at: 0, got: new Map() }; }
  const { Q, got } = H.work;
  // (its walls are the building's: whether there is room behind a corner is asked a fine cell in from them)
  const ex = sx / K * 0.95, ez = sz / K * 0.95, ey = sy / K * 0.95, top = H.top - ey / 2, lim = (v, a, b) => (a > b ? (a + b) / 2 : v < a ? a : v > b ? b : v);
  const cell = (x, y, z) => {
    x = lim(x, H.x0 + ex, H.x1 - ex); y = lim(y, H.y + 0.05, top); z = lim(z, H.z0 + ez, H.z1 - ez);
    const i = Math.min(nx - 1, Math.max(0, Math.floor((x + W / 2) / sx))) + nx * (Math.min(nz - 1, Math.max(0, Math.floor((z + D / 2) / sz))) + nz * Math.min(ny - 1, Math.floor(y / sy)));
    return full[i] && roomAt(p, x, y, z) ? i : -1;
  };
  const len = (e, a, b) => Math.hypot(e[a] - e[b], e[a + 1] - e[b + 1], e[a + 2] - e[b + 2]);
  const add = (e, deep) => {
    const l = Math.max(len(e, 0, 3), len(e, 9, 6)), v = Math.max(len(e, 0, 9), len(e, 3, 6)), i = cell((e[0] + e[3] + e[6] + e[9]) / 4, (e[1] + e[4] + e[7] + e[10]) / 4, (e[2] + e[5] + e[8] + e[11]) / 4);
    let n = 0; for (let k = 0; k < 12; k += 3) if (cell(e[k], e[k + 1], e[k + 2]) >= 0) n++;
    if (!n && i < 0) return;
    // (one longer than a cell is broken up, or it would go with a piece it is hardly in; so is one the building's wall cuts)
    if (deep && (l > 3.4 || v > 3.4 || ((n < 4 || i < 0) && Math.max(l, v) > 0.7))) {
      for (const t of [0, 1]) {
        const f = e.slice(), mid = (a, b, to) => { for (let k = 0; k < 3; k++) f[to + k] = (e[a + k] + e[b + k]) / 2; }, uv = (a, b, to) => { for (let k = 0; k < 2; k++) f[15 + to * 2 + k] = (e[15 + a * 2 + k] + e[15 + b * 2 + k]) / 2; };
        if (l >= v) { if (t) { mid(0, 3, 0); mid(9, 6, 9); uv(0, 1, 0); uv(3, 2, 3); } else { mid(0, 3, 3); mid(9, 6, 6); uv(0, 1, 1); uv(3, 2, 2); } } else if (t) { mid(0, 9, 0); mid(3, 6, 3); uv(0, 3, 0); uv(1, 2, 1); } else { mid(0, 9, 9); mid(3, 6, 6); uv(0, 3, 3); uv(1, 2, 2); }
        add(f, deep - 1);
      }
      return;
    }
    if (i < 0) return;
    let g = got.get(i); if (!g) got.set(i, g = [[], []]);
    const to = g[l * v > 0.05 ? 0 : 1]; for (let k = 0; k < Q_N; k++) to.push(e[k]);
  };
  for (let o = H.work.at, n = 0; o < Q.length; o += Q_N) {
    if (++n % 64 === 0 && performance.now() - t0 > ms) { H.work.at = o; return false; }
    const e = Q.slice(o, o + Q_N);
    for (let k = 0; k < 15; k += 3) { const x = e[k], z = e[k + 2], pos = k < 12; e[k] = (c * x + s * z) * (pos ? U : 1) + (pos ? mx : 0); e[k + 2] = (c * z - s * x) * (pos ? U : 1) + (pos ? mz : 0); if (pos) e[k + 1] = Math.min(H.top - 0.02, H.y + e[k + 1] * U); }
    add(e, 7);
  }
  H.work = null;
  return (H.parts = new Map(Array.from(got, ([i, g]) => [i, g.map((a) => Float32Array.from(a))])));
}
/** The halls of p (planRooms' other argument, for the same building) worked out ahead, ms of it at a time: true, they are ready. */
export function hallsReady(p, ms) { const till = performance.now() + ms; return !p.halls || p.halls.every((H) => _hallParts(p, H, till - performance.now())); }
/** The part of a hall that is in cell i, onto B. (A hall is lit.) */
function _layHall(p, H, i, lod) {
  const iy = (i / (p.nx * p.nz)) | 0;
  if (H.s0 >= (iy + 1) * p.spc || H.s1 <= iy * p.spc) return;
  const g = _hallParts(p, H).get(i);
  if (!g) return;
  for (const Q of lod > 1 ? [g[0]] : g) {
    while (B.n + Q.length / Q_N * 4 > B.cap) _grow();
    for (let o = 0; o < Q.length; o += Q_N) {
      const r = _b8(Q[o + 23] * 0.85), a = _b8(Q[o + 24] * 0.85), b = _b8(Q[o + 25] * 0.85);
      for (let k = 0; k < 4; k++) vert(Q[o + k * 3], Q[o + k * 3 + 1], Q[o + k * 3 + 2], Q[o + 12], Q[o + 13], Q[o + 14], Q[o + 15 + k * 2], Q[o + 16 + k * 2], r, a, b, 128, Q[o + 27], 0, 0, 0);
    }
  }
}
/** Of these cells, and of the halls any of them is in, all the cells: who sees into a hall sees across it. */
export function hallCells(p, cells) {
  if (!p.halls) return cells;
  const out = new Set(cells), { nx, ny, nz, sx, sz, W, D, spc, full } = p;
  for (const H of p.halls) {
    const x0 = Math.max(0, Math.floor((H.x0 + 0.1 + W / 2) / sx)), x1 = Math.min(nx - 1, Math.floor((H.x1 - 0.1 + W / 2) / sx)), z0 = Math.max(0, Math.floor((H.z0 + 0.1 + D / 2) / sz)), z1 = Math.min(nz - 1, Math.floor((H.z1 - 0.1 + D / 2) / sz)), y0 = Math.floor(H.s0 / spc), y1 = Math.min(ny - 1, Math.floor((H.s1 - 1) / spc));
    if (cells.some((i) => { const x = i % nx, z = ((i / nx) | 0) % nz, y = (i / (nx * nz)) | 0; return x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= y0 && y <= y1; })) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = x + nx * (z + nz * y); if (full[i]) out.add(i); }
  }
  return [...out];
}
/** The fine cells p's halls fill, 64 each: there a model shows nothing of its own (carve.js), whose solids run into one another
 *  and would stand in the hall as blank walls and ceilings. None that has some of the outer wall in it. */
export function hallClear(p) {
  if (!p.halls || !p.clip) return null;
  const { nx, ny, nz, K, W, D, sx, sy, sz, clip, inst, full } = p, X = nx * K, Y = ny * K, Z = nz * K, out = new Uint8Array(X * Y * Z), dx = sx / K, dy = sy / K, dz = sz / K, e = 0.3;
  for (const H of p.halls) for (let y = Math.max(0, Math.floor((H.y - e) / dy)); y < Y && y * dy < H.top + e; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
    const x0 = x * dx - W / 2, z0 = z * dz - D / 2, f = x + X * (z + Z * y);
    if (!clip[f] || x0 > H.x1 + e || x0 + dx < H.x0 - e || z0 > H.z1 + e || z0 + dz < H.z0 - e) continue;
    // (under a dome, nor beside its wall: what is let into that are its windows)
    if (/dome|rotunda/.test(H.o.hall) && !(x && clip[f - 1] && x < X - 1 && clip[f + 1] && z && clip[f - X] && z < Z - 1 && clip[f + X] && y < Y - 1 && (clip[f + X * Z] || (y + 1) * dy > H.top))) continue;
    const cx = (x / K) | 0, cz = (z / K) | 0, i = cx + nx * (cz + nz * ((y / K) | 0)), a = x % K, b = z % K, edge = (none, far, side) => none && far < (inst ? inst[i * 4 + side] : 0.32) - 1e-3;
    if (!(edge(cx === 0 || !full[i - 1], a * dx, 0) || edge(cx === nx - 1 || !full[i + 1], (K - 1 - a) * dx, 1) || edge(cz === 0 || !full[i - nx], b * dz, 2) || edge(cz === nz - 1 || !full[i + nx], (K - 1 - b) * dz, 3))) out[f] = 64;
  }
  return out;
}
/** A storey of a cell that halls stand in, or beside: what they leave of its floor [x0, x1, z0, z1] is laid as it always is. False: there is none here. */
function _besideHall(p, i, storey, lod, whole, [xa, xb, za, zb], sides, y, yt, yc, roof, sideC, who) {
  const e = 0.03, on = p.halls.filter((H) => H.s0 <= storey && H.s1 > storey && H.x0 < xb + e && H.x1 > xa - e && H.z0 < zb + e && H.z1 > za - e);
  if (!on.length) return false;
  const { nx, nz, seq, hs } = p, ix = i % nx, iz = ((i / nx) | 0) % nz, under = (r, u) => slabUnder(r[0], r[1], r[2], r[3], y, u, WHITE, 0.5);
  let free = [[xa, xb, za, zb]];
  const taken = [];
  for (const H of on) free = free.flatMap((r) => {
    const x0 = Math.max(r[0], H.x0), x1 = Math.min(r[1], H.x1), z0 = Math.max(r[2], H.z0), z1 = Math.min(r[3], H.z1);
    if (x1 - x0 < e || z1 - z0 < e) return [r];
    taken.push([x0, x1, z0, z1, H]);
    return [[r[0], x0, r[2], r[3]], [x1, r[1], r[2], r[3]], [x0, x1, r[2], z0], [x0, x1, z1, r[3]]].filter((q) => q[1] - q[0] > e && q[3] - q[2] > e);
  });
  // (its edge, and the walls: the building's own from within, and those between these rooms and the hall, seen from here)
  const wp = p.mus ? p.mus.wall : 'wall16', t0 = p.mus ? p.mus.tint || WHITE : who[0], wall = (k, r, a, b, v0, v1, uv, col, l, kind) => (k === 0 ? put([r[0], v0, b], [r[0], v0, a], [r[0], v1, a], [r[0], v1, b], uv, col, l, kind) : k === 1 ? put([r[1], v0, a], [r[1], v0, b], [r[1], v1, b], [r[1], v1, a], uv, col, l, kind) : k === 2 ? put([a, v0, r[2]], [b, v0, r[2]], [b, v1, r[2]], [a, v1, r[2]], uv, col, l, kind) : put([b, v0, r[3]], [a, v0, r[3]], [a, v1, r[3]], [b, v1, r[3]], uv, col, l, kind));
  const at = [xa, xb, za, zb], rim = (k, r) => sides[k] && Math.abs(r[k] - at[k]) < e, rimOf = (r) => { for (let k = 0; k < 4; k++) if (rim(k, r)) { const [a, b] = k < 2 ? [r[2], r[3]] : [r[0], r[1]]; const f = k === 0 ? [[xa, y, a], [xa, y, b], [xa, yt, b], [xa, yt, a]] : k === 1 ? [[xb, y, b], [xb, y, a], [xb, yt, a], [xb, yt, b]] : k === 2 ? [[b, y, za], [a, y, za], [a, yt, za], [b, yt, za]] : [[a, y, zb], [b, y, zb], [b, yt, zb], [a, yt, zb]]; put(...f, _uv.concrete, sideC, 0); } };
  for (const r of free) {
    rimOf(r);
    for (let k = 0; k < 4; k++) {
      const [a, b] = k < 2 ? [r[2], r[3]] : [r[0], r[1]], uv = (q) => part(wp, 0, Math.min(1, q / 3.6));
      if (rim(k, r)) { wall(k, r, a, b, yt, yc, uv(b - a), t0, 0.5, K_WITHIN); continue; }
      for (const H of on) if (Math.abs(r[k] - [H.x1, H.x0, H.z1, H.z0][k]) < e) { const a1 = Math.max(a, k < 2 ? H.z0 : H.x0), b1 = Math.min(b, k < 2 ? H.z1 : H.x1); if (b1 - a1 > e) wall(k, r, a1, b1, yt, yc, uv(b1 - a1), t0, 0.5, K_WITHIN); }
    }
    if (p.mus) galleries(p, whole, ix, iz, storey, lod, r[0], r[1], r[2], r[3], y, yt, yc, 0.5);
    else {
      const kind = useOf(p, ix * 3, iz * 3, storey, roof), P = planOf(kind, 0), n = P.ends.filter((q) => q <= ROOM_LODS[lod][0]).pop() || 0, w = Math.max(r[1] - r[0], 2.4), d = Math.max(r[3] - r[2], 2.4);
      slabTop(r[0], r[1], r[2], r[3], yt, _uv['floor' + kind], 0, WHITE, 0.5); if (storey) under(r, _uv.ceil1);
      lay(p, whole, P.items, 0, n, r[0], r[2], w, d, yt, Math.min(1.35, hs / ROOM_STOREY), yc - 0.03, WHITE, 0.5, r);
    }
  }
  for (const r of taken) if (r[4].s0 === storey) { rimOf(r); if (storey) under(r, _uv.ceil1); }
  if (roof) { for (const r of free) slabUnder(r[0], r[1], r[2], r[3], yc - 0.03, p.mus ? _uv.mcGlass : _uv.ceil2, WHITE, 0.5); slabTop(xa, xb, za, zb, yc - 0.012, _uv.concrete, 0, [0.7, 0.7, 0.7], 0); }
  if (!taken.length) tears(p, i, storey, xa, xb, za, zb, y, yt, yc, ROOM_LODS[lod][1]); else if (taken.every((r) => r[4].s0 === storey)) tears(p, i, storey, xa, xb, za, zb, y, yt, yc, ROOM_LODS[lod][1], true);
  return true;
}
/** The lights of a floor: most on, some dim, some out; one in eight flickers (over 0.5: the shader makes it). */
function _lightOf(p, ix, iz, storey) {
  if (p.mus) return 0.5;   // (a museum is open)
  const l0 = _h(p.seq, storey, 23, 6) * 0.7 + _h(p.seq, ix + 31, iz + 17, storey) * 0.3, pow = l0 < 0.52 ? 1 : l0 < 0.68 ? 0.55 : l0 < 0.8 ? 0.12 : 0.9;
  return l0 >= 0.88 ? 0.5 + pow * 0.5 : pow * 0.5;
}
/** A floor of the core: a landing with the lift doors along it, and behind them the stair, two flights to a storey about
 *  a half landing, and two shafts, open from the street to the roof. Its plan is drawn with the landing at z = 0 and
 *  turned to face the nearest wall. */
function coreFloor(p, c, storey, roof, xa, xb, za, zb, y, yt, yc, lit, who) {
  const turn = p.core[c], dx = xb - xa, dz = zb - za, first = storey === p.foot[c] * p.spc, h = yc - yt + (yt - y);
  // (u across, v back from the landing: into the building's own axes)
  const X = (u, v) => (turn === 0 ? xa + u * dx : turn === 1 ? xb - v * dx : turn === 2 ? xb - u * dx : xa + v * dx);
  const Z = (u, v) => (turn === 0 ? za + v * dz : turn === 1 ? za + u * dz : turn === 2 ? zb - v * dz : zb - u * dz);
  const P3 = (u, y2, v) => [X(u, v), y2, Z(u, v)];
  // (upright across u at v, and along v at u; a flat one; all in the core's own plan)
  const wu = (u0, u1, v, a, b, uv, col, l, kind) => put(P3(u0, a, v), P3(u1, a, v), P3(u1, b, v), P3(u0, b, v), uv, col, l, kind);
  const wv = (u, v0, v1, a, b, uv, col, l, kind) => put(P3(u, a, v0), P3(u, a, v1), P3(u, b, v1), P3(u, b, v0), uv, col, l, kind);
  const fl = (u0, u1, v0, v1, uv, uv2) => {
    put(P3(u0, yt, v1), P3(u1, yt, v1), P3(u1, yt, v0), P3(u0, yt, v0), uv, WHITE, lit, K_SLAB);
    if (storey) put(P3(u0, y, v0), P3(u1, y, v0), P3(u1, y, v1), P3(u0, y, v1), uv2, WHITE, lit, K_SLAB);
  };
  const A = 0.42, F0 = 0.3, S1 = 0.46, S2 = 0.73, V0 = 0.36, V1 = 0.88, cf = (u0, u1, v0, v1) => part('floor15', u0, u1, v0, v1), cc = (u0, u1, v0, v1) => part('ceil1', u0, u1, v0, v1);
  // (turned so that they face up: the plan's own hand is kept by every turn)
  fl(0, 1, 0, F0, cf(0, 1, 0, F0), cc(0, 1, 0, F0));
  fl(S1, 1, F0, V0, cf(S1, 1, F0, V0), cc(S1, 1, F0, V0)); fl(S1, 1, V1, 1, cf(S1, 1, V1, 1), cc(S1, 1, V1, 1)); fl(A, S1, F0, 1, cf(A, S1, F0, 1), cc(A, S1, F0, 1));
  if (first) fl(0, A, F0, 1, cf(0, A, F0, 1), cc(0, A, F0, 1));
  if (first) fl(S1, 1, V0, V1, cf(S1, 1, V0, V1), cc(S1, 1, V0, V1));
  const cl = Math.max(0.3, lit > 0.5 ? lit : 0.3 + lit * 0.4), conc = _uv.concrete;
  // the edges of the floor round the holes in it, painted yellow at the stair
  if (storey && !first) { wu(0, A, F0, y, yt, _uv.white, [0.85, 0.66, 0.12], cl); wu(S1, 1, V0, y, yt, conc, WHITE, 0.1); wu(S1, 1, V1, y, yt, conc, WHITE, 0.1); }
  // The stair: up the left side to a half landing at the back, and back up the right side to the floor above
  wv(A, F0, 1, yt, yc, part('wall14', 0, 0.62), WHITE, cl); wv(0, F0, 1, yt, yc, part('wall14', 0.38, 1), WHITE, cl); wu(0, A, 1, yt, yc, part('wall14', 0.3, 0.7), WHITE, cl);
  wu(0, A, F0 + 0.004, yt, yc, part('glaze', 0, 1), [0.75, 0.3, 0.26], cl);
  if (!roof || p.foot[c] < p.top[c]) {
    const v0 = F0 + 0.1, v1 = 0.84, mid = yt + h / 2, m = A / 2, n = 6, up = roof ? 1 : 2, st = _uv.steps, g = 0.012;
    for (let f = 0; f < up; f++) {
      const u0 = f ? m + g : g, u1 = f ? A - g : m - g, ya = f ? mid : yt, rise = h / 2 / n;
      const vAt = (k) => (f ? v1 - (v1 - v0) * k / n : v0 + (v1 - v0) * k / n);
      for (let k = 0; k < n; k++) {
        wu(u0, u1, vAt(k), ya + rise * k, ya + rise * (k + 1), st, [0.72, 0.72, 0.72], cl);
        put(...(f ? [vAt(k), vAt(k + 1)] : [vAt(k + 1), vAt(k)]).flatMap((v, q) => (q ? [P3(u1, ya + rise * (k + 1), v), P3(u0, ya + rise * (k + 1), v)] : [P3(u0, ya + rise * (k + 1), v), P3(u1, ya + rise * (k + 1), v)])), st, WHITE, cl);
      }
      // its underside and its open side, and the rail
      put(P3(u0, ya - 0.05, vAt(0)), P3(u1, ya - 0.05, vAt(0)), P3(u1, ya + h / 2 - 0.05, vAt(n)), P3(u0, ya + h / 2 - 0.05, vAt(n)), conc, [0.9, 0.9, 0.9], cl);
      const ui = f ? u0 : u1;
      put(P3(ui, ya - 0.05, vAt(0)), P3(ui, ya + h / 2 - 0.05, vAt(n)), P3(ui, ya + h / 2 + rise * 0.6, vAt(n)), P3(ui, ya + rise * 0.6, vAt(0)), conc, [0.8, 0.8, 0.8], cl);
      put(P3(ui, ya + rise * 0.6, vAt(0)), P3(ui, ya + h / 2 + rise * 0.6, vAt(n)), P3(ui, ya + h / 2 + rise * 0.6 + 0.2, vAt(n)), P3(ui, ya + rise * 0.6 + 0.2, vAt(0)), _uv.rail, [0.95, 0.72, 0.14], cl);
    }
    // the half landing
    put(P3(0, mid, 1), P3(A, mid, 1), P3(A, mid, v1), P3(0, mid, v1), conc, WHITE, cl, K_SLAB); put(P3(0, mid - 0.06, v1), P3(A, mid - 0.06, v1), P3(A, mid - 0.06, 1), P3(0, mid - 0.06, 1), conc, WHITE, cl, K_SLAB);
    wu(0, A, v1, mid - 0.06, mid, _uv.white, [0.85, 0.66, 0.12], cl);
    // and the strip of floor the flights start from
    if (storey && !first) { put(P3(0, yt, v0), P3(A, yt, v0), P3(A, yt, F0), P3(0, yt, F0), conc, WHITE, cl, K_SLAB); put(P3(0, y, F0), P3(A, y, F0), P3(A, y, v0), P3(0, y, v0), conc, WHITE, cl, K_SLAB); }
  }
  // The shafts: blockwork round them, doors on the landing, rails, cables, the weight, and in each a car somewhere
  const sh = 0.36;
  wu(S1, S2, V0, yt, yc, _uv.liftDoors, WHITE, Math.max(cl, lit)); wu(S2, 1, V0, yt, yc, _uv.liftDoors, WHITE, Math.max(cl, lit));
  wv(S1, V0, V1, y, yc, _uv.shaft, WHITE, sh); wv(S2, V0, V1, y, yc, _uv.shaft, WHITE, sh); wv(1, V0, V1, y, yc, _uv.shaft, WHITE, sh); wu(S1, 1, V1, y, yc, _uv.shaft, WHITE, sh);
  const lo = p.foot[c] * p.spc, hi = (p.top[c] + 1) * p.spc - 1;
  for (let s = 0; s < 2; s++) {
    const u0 = s ? S2 : S1, u1 = s ? 1 : S2, um = (u0 + u1) / 2, uw = u1 - u0, at = lo + Math.round((hi - lo) * (0.12 + 0.76 * _h(p.seq, c, s, 41))), t = 0.012 / Math.min(dx, dz) * 1.2;
    wv(u0 + uw * 0.1, 0.6, 0.6 + t * 3, y, yc, _uv.white, STEEL, sh); wv(u1 - uw * 0.1, 0.6, 0.6 + t * 3, y, yc, _uv.white, STEEL, sh);
    if (storey > at) for (const q of [-0.05, 0.02, 0.09]) wu(um + q * uw, um + q * uw + t, 0.62, y, yc, _uv.white, [0.16, 0.16, 0.17], sh);
    if (storey < hi - (at - lo)) wu(um + uw * 0.2, um + uw * 0.2 + t, V1 - 0.05, y, yc, _uv.white, [0.16, 0.16, 0.17], sh);
    if (storey === hi - (at - lo)) { wu(um - uw * 0.22, um + uw * 0.22, V1 - 0.06, y + 0.05, yc, _uv.white, [0.62, 0.5, 0.16], sh); }
    if (storey === at) {
      const a0 = u0 + uw * 0.14, a1 = u1 - uw * 0.14, b0 = V0 + 0.05, b1 = V1 - 0.13, f = yt - 0.02, g = yc - 0.06, in1 = 0.5;
      wu(a0, a1, b1, f, g, _uv.liftCar, WHITE, in1); wv(a0, b0, b1, f, g, _uv.liftCar, [0.9, 0.9, 0.9], in1); wv(a1, b0, b1, f, g, _uv.liftCar, [0.9, 0.9, 0.9], in1);
      put(P3(a0, f, b1), P3(a1, f, b1), P3(a1, f, b0), P3(a0, f, b0), _uv.deskTop, [0.8, 0.8, 0.8], in1);
      put(P3(a0, g, b1), P3(a1, g, b1), P3(a1, g, b0), P3(a0, g, b0), _uv.white, [0.3, 0.3, 0.32], 0.1);
      put(P3(a0, g - 0.004, b0), P3(a1, g - 0.004, b0), P3(a1, g - 0.004, b1), P3(a0, g - 0.004, b1), _uv.white, [1, 0.98, 0.9], 0.5, K_GLOW);
    }
  }
}
/** What a break shows of a floor, and nothing else does: bars out of the slab, cables and ceiling panels hanging, an end
 *  of duct, paper and plaster on the floor. Each is held at a point a little inside a fine cell, and drawn only if that
 *  point is there and beside a break (the tear shader's rooms part): so it goes with the piece it is held by. */
function tears(p, i, storey, xa, xb, za, zb, y, yt, yc, sites, high = false) {
  // (so many places to a floor, whatever the grid is: a fine cell each, scattered over it)
  const K = p.K, n = Math.min(sites, K * K), dx = (xb - xa) / K, dz = (zb - za) / K, seq = p.seq, share = 0.8, step = K * K / Math.max(1, n), off = _h(seq, i, storey, 77) * step;
  for (let q2 = 0; q2 < n; q2++) {
    const f = Math.floor((q2 + _h(seq, q2, i, storey + 9) * 0.9) * step + off) % (K * K), x0 = xa + (f % K) * dx, z0 = za + ((f / K) | 0) * dz;
    if (!roomAt(p, x0 + dx / 2, yt + 0.05, z0 + dz / 2)) continue;
    let s = Math.floor(_h(seq, i, storey, f + 50) * 1e6);
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    rnd();
    // (which side of its cell it reaches out of: over the edge of the floor)
    const edge = (reach, back) => { const k = Math.floor(rnd() * 4), t = 0.15 + rnd() * 0.7, ox = k === 0 ? -1 : k === 1 ? 1 : 0, oz = k === 2 ? -1 : k === 3 ? 1 : 0; const ex = k < 2 ? x0 + (k ? dx : 0) : x0 + t * dx, ez = k < 2 ? z0 + t * dz : z0 + (k === 3 ? dz : 0); return { ox, oz, ax: ex - ox * back, az: ez - oz * back, tx: ex + ox * reach, tz: ez + oz * reach }; };
    // bars: from within the slab, out past its broken end and down a little
    const bars = rnd() < share ? (rnd() < share ? 3 : 2) : 1;
    for (let q = 0; q < bars; q++) {
      const e = edge(0.12 + rnd() * 0.32, 0.18), w = 0.011, ym = (y + yt) / 2 + (rnd() - 0.5) * 0.06, dy = (rnd() - 0.6) * 0.2, px = -e.oz * w, pz = e.ox * w, sk = (rnd() - 0.5) * 0.18;
      const tx = e.tx - e.oz * sk, tz = e.tz + e.ox * sk, at = [e.ax, ym, e.az];
      put([e.ax - px, ym - w, e.az - pz], [tx - px, ym + dy - w, tz - pz], [tx + px, ym + dy + w, tz + pz], [e.ax + px, ym + w, e.az + pz], _uv.white, RUST, 0.05, K_TEAR, at);
    }
    if (high || rnd() > share) continue;   // (high: the ceiling is nowhere near)
    // from the ceiling: a panel swung down on one edge, a bundle of cables, an end of duct
    const r = rnd(), e = edge(0.05, 0.25 + rnd() * 0.2), hang = yc - 0.004;
    if (storey >= 0 && r < 0.42) {
      const w = 0.13, d = 0.24 + rnd() * 0.1, a = 0.7 + rnd() * 0.8, px = -e.oz * w, pz = e.ox * w, hx = e.ax + e.ox * Math.cos(a) * d, hz = e.az + e.oz * Math.cos(a) * d, hy = hang - Math.sin(a) * d;
      put([hx - px, hy, hz - pz], [hx + px, hy, hz + pz], [e.ax + px, hang, e.az + pz], [e.ax - px, hang, e.az - pz], _uv.panel, WHITE, 0.12, K_TEAR, [e.ax, hang - 0.05, e.az]);
    } else if (r < 0.78) {
      const len = 0.22 + rnd() * 0.36, w = 0.07, lx = e.ax + e.ox * 0.16, lz = e.az + e.oz * 0.16, px = -e.oz * w, pz = e.ox * w;
      put([lx - px, hang - len, lz - pz], [lx + px, hang - len, lz + pz], [e.ax + px, hang, e.az + pz], [e.ax - px, hang, e.az - pz], _uv.cables, WHITE, 0.12, K_TEAR, [e.ax, hang - 0.05, e.az]);
    } else {
      const w = 0.08, h = 0.12, y2 = hang - 0.03, bx = e.ax - e.ox * 0.4, bz = e.az - e.oz * 0.4, tx = e.ax + e.ox * 0.42, tz = e.az + e.oz * 0.42, dy = -0.05 - rnd() * 0.12, px = -e.oz * w, pz = e.ox * w, at = [e.ax, hang - 0.05, e.az];
      for (const q of [1, -1]) put([bx + px * q, y2 - h, bz + pz * q], [tx + px * q, y2 - h + dy, tz + pz * q], [tx + px * q, y2 + dy, tz + pz * q], [bx + px * q, y2, bz + pz * q], _uv.duct, WHITE, 0.12, K_TEAR, at);
      put([bx - px, y2 - h, bz - pz], [tx - px, y2 - h + dy, tz - pz], [tx + px, y2 - h + dy, tz + pz], [bx + px, y2 - h, bz + pz], _uv.duct, WHITE, 0.12, K_TEAR, at);
    }
    // on the floor: paper, plaster, bits of ceiling
    if (rnd() < 0.34) {
      const w = 0.24 + rnd() * 0.16, lx = x0 + dx * (0.3 + rnd() * 0.4), lz = z0 + dz * (0.3 + rnd() * 0.4), a = rnd() * 6.28, cx = Math.cos(a) * w, cz = Math.sin(a) * w, yy = yt + 0.008;
      put([lx - cx, yy, lz - cz], [lx + cz, yy, lz - cx], [lx + cx, yy, lz + cz], [lx - cz, yy, lz + cx], rnd() < 0.5 ? _uv.litter : _uv.litter2, WHITE, 0.2, K_TEAR, [lx, yy, lz]);
    }
  }
}

// ---- a building's geometry, grown as its cells are laid open
const ATTRS = [['position', 'P', 4, true], ['normal', 'N', 4, true], ['color', 'C', 4, true], ['uv', 'UV', 2, true], ['aRoom', 'R', 4, true]];
/** Room for `verts` corners in g, and for `want` if it must grow (new attributes, not new arrays in the old ones: the renderer keeps a buffer of one size for each). */
function fit(g, verts, want) {
  const have = g.attributes.position ? g.attributes.position.array.length / 4 : 0;   // (not .count: let go, its array is empty and that stays)
  if (have >= verts) return false;
  // (never so small that Kaiju Cam's tape takes it for an effect's)
  let cap = Math.max(2048, verts, want); if (have > 2048) cap = Math.max(cap, Math.ceil(have * 1.2));
  cap = Math.ceil(cap / 4) * 4;
  const old = g.attributes, keep = g.index;
  g.dispose();   // (the old ones off the card)
  for (const [name, k, s, norm] of ATTRS) {
    const a = new B[k].constructor(cap * s);
    if (old[name]) a.set(old[name].array);
    g.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
  }
  const I = new Uint32Array(cap * 1.5);
  if (keep) I.set(keep.array);
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return true;
}
/** What g has room for and does not use, given back (once the rooms of a break are all made). Returns whether g has other attributes than before. */
export function trimRooms(inn) {
  const { g, n } = inn, have = g.attributes.position.array.length / 4;
  if (have <= Math.max(4096, n * 1.12)) return false;
  g.dispose();
  for (const [name, , s, norm] of ATTRS) g.setAttribute(name, new THREE.BufferAttribute(g.attributes[name].array.slice(0, Math.max(2048, n) * s), s, norm));
  g.setIndex(new THREE.BufferAttribute(g.index.array.slice(0, Math.max(2048, n) * 1.5), 1));
  return true;
}
/** Cells (of the structure) of p that are not in inn yet are made, after what it has. inn: { g, ranges (first corner and
 *  corners of each cell; -1: not made), n (corners) }. lods: how much there is to each (ROOM_LODS; none: all).
 *  more: how many cells are to follow these. Returns whether g has other attributes than before. */
export function fillRooms(p, inn, cells, lods, more = 0) {
  B.n = 0; _sc = 32767 / p.size;
  let any = 0;
  const from = inn.n;
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k];
    if (inn.ranges[i * 2] >= 0) continue;
    const n0 = B.n;
    makeCell(p, i, lods ? lods[k] : 0);
    inn.ranges[i * 2] = from + n0; inn.ranges[i * 2 + 1] = B.n - n0;
    any++;
  }
  if (!any || !B.n) return false;
  const g = inn.g, n = B.n, moved = fit(g, from + n, from + n + Math.ceil(more * Math.min((from + n) / (any + (inn.made || 0)), n / any) * 0.8));
  inn.made = (inn.made || 0) + any;
  for (const [name, k, s] of ATTRS) {
    const a = g.attributes[name];
    a.array.set(B[k].subarray(0, n * s), from * s);
    if (!moved) a.addUpdateRange(from * s, n * s);
    a.needsUpdate = true;
  }
  const I = g.index.array, i0 = from * 1.5;
  for (let o = from, q = i0, e = from + n; o < e; o += 4) { I[q++] = o; I[q++] = o + 1; I[q++] = o + 2; I[q++] = o; I[q++] = o + 2; I[q++] = o + 3; }
  if (!moved) g.index.addUpdateRange(i0, n * 1.5);
  g.index.needsUpdate = true;
  inn.n = from + n;
  return moved;
}

// ---- how they are drawn
const _time = { value: 0 };
/** Game time, for the lights that flicker. */
export function roomsTick(now) { _time.value = now % 1000; }
let _tex = null, _loading = null;
/** The picture: a white dot until it has loaded (and for good where there is no page). */
export function roomAtlas() {
  if (_tex) return _tex;
  _tex = new THREE.Texture();
  _tex.image = { data: new Uint8Array([200, 196, 188, 255]), width: 1, height: 1 }; _tex.isDataTexture = true; _tex.unpackAlignment = 1;
  _tex.generateMipmaps = false; _tex.minFilter = THREE.LinearFilter;
  _tex.colorSpace = THREE.SRGBColorSpace; _tex.flipY = false; _tex.needsUpdate = true;
  return _tex;
}
/** Fetch it (once a page). url: where it is. Resolves when it is there to draw with, or cannot be had. */
export function loadRoomAtlas(url) {
  if (_loading || typeof document === 'undefined') return _loading || Promise.resolve();
  return (_loading = new Promise((done) => {
    import('./assetCache.js').then(({ PictureLoader }) => new PictureLoader().load(url, async ({ image: img }) => {
      if (globalThis.__taste?.on) { const t = { image: img, source: {}, flipY: roomAtlas().flipY }; await (await import('./assetCache.js')).unpackTexture(t); img = t.source.data || img; } // (it comes while the street is played)
      // (into the same texture: every material there is already draws with it)
      const t = roomAtlas();
      t.dispose(); t.source = new THREE.Source(img); t.isDataTexture = false;
      t.generateMipmaps = true; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.unpackAlignment = 4; t.needsUpdate = true;
      done();
    }, undefined, () => { _loading = null; console.warn('[interiors] no picture for the rooms: ' + url); done(); })).catch(() => done()); // (a page that is only a stand-in for one: the tests)
  }));
}
let _mat = null;
/** The material of every building's rooms (city.js draws copies of it with the tear shader's uniforms). */
export function roomMaterial() {
  if (_mat) return _mat;
  const m = _mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: roomAtlas(), alphaTest: 0.45 });
  m.defines = { KAIJU_CARVE_ROOMS: '' };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRoomT = _time;
    sh.vertexShader = 'attribute vec4 aRoom;\nvarying float vRoomK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	vRoomK = floor( aRoom.w * 127.0 + 0.5 );
	#if defined( KAIJU_CARVE ) && defined( USE_INSTANCING )
		// (a tear's piece is masked by where it is held, not by where it hangs)
		vCarveW += mat3( instanceMatrix ) * aRoom.xyz * ${ANCHOR.toFixed(1)} / length( instanceMatrix[ 0 ].xyz );
	#endif`);
    sh.fragmentShader = 'uniform float uRoomT;\nvarying float vRoomK;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `
	if ( vRoomK > 3.5 && ! gl_FrontFacing ) discard;
	diffuseColor.rgb *= vColor.rgb;
	// (a floor seen from under its top, or over its foot: the concrete it is made of, in section)
	bool roomCut = vRoomK > 0.5 && vRoomK < 1.5 && ! gl_FrontFacing;
	#ifdef KAIJU_CARVE
	if ( roomCut ) diffuseColor = vec4( vec3( 0.66, 0.635, 0.59 ) * ( 0.82 + 0.28 * carveH( vCarveW.xz * 9.0 + vCarveW.y * 23.0 ) ), 1.0 );
	#endif`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n	if ( roomCut ) normal = normalize( vViewPosition );')
      // (little of the sun gets this far in; and what does lies in stripes on anything as thin as a column)
      // (but a piece that has come off lies under the open sky, and without its lamps that is all the light it has)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	#ifdef KAIJU_CARVE
	if ( carveDead ) { reflectedLight.directDiffuse *= 1.8; reflectedLight.indirectDiffuse *= 2.8; }
	#endif
	reflectedLight.directDiffuse *= 0.45;`)
      .replace('#include <emissivemap_fragment>', `
	// Its own lights: a floor's are on, dim or out (vColor.a: 0 .. 0.5), or flicker (0.5 .. 1)
	float roomLit = vColor.a * 2.0;
	if ( roomLit > 1.004 ) {
		float rf = floor( vColor.a * 255.0 ) + floor( uRoomT * 9.0 );
		float rn = fract( sin( rf * 12.9898 ) * 43758.5453 );
		roomLit = rn > 0.42 ? 0.9 : rn > 0.25 ? 0.35 : 0.04;
	}
	#ifdef KAIJU_CARVE
	// (a piece torn off has no power: carve.js)
	if ( carveDead ) roomLit *= 0.07;
	#endif
	if ( roomCut ) roomLit = 0.0;
	float roomL = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
	float roomLamp = vRoomK > 0.5 && vRoomK < 1.5 ? smoothstep( 0.62, 0.7, roomL ) : vRoomK > 2.5 && vRoomK < 3.5 ? 1.0 : 0.0;
	totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.95, 0.86 ) * ( 0.1 + roomLit * ( 0.5 + 1.8 * roomLamp ) );`);
  };
  return m;
}
/** A geometry laid out as theirs, of one triangle (the loading screen's warm frame). */
export function roomStub() {
  const g = new THREE.BufferGeometry();
  for (const [name, k, s, norm] of ATTRS) g.setAttribute(name, new THREE.BufferAttribute(new B[k].constructor(3 * s), s, norm));
  g.setIndex([0, 1, 2]);
  return g;
}
/** Off the graphics card (the picture stays to hand for the next city). */
export function dropRoomMaterial() { if (_mat) { _mat.dispose(); _mat = null; } if (_tex) _tex.dispose(); }
