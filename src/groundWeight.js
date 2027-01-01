// What falls has weight, and the ground feels it.
//
// Everything that comes down off a building - a piece of a tower, a block, a slab, a lump of rubble - is weighed here in one
// measure: how much building it is (u3) times how heavy that kind of building is (glass and steel little, concrete middling,
// stone and brick much; a solid lump of any of them eight times its building, which is mostly air). What it does where it lands
// follows from the energy it brings and the patch of ground that takes it: as the cube root of the energy, deeper on a small
// patch (a slab on its edge) than on a wide one, drawn out along the way it was going. Grass gives more than paving, and throws
// up a lip; paving cracks, tips in plates, and gives less.
//
// And it adds up. A hole in the field is joined to another by the deeper of the two (groundField.js), so ten pieces in one place
// would leave the hole of one. So the energy of every landing is kept by the spot it fell on, a few units wide, and how deep the
// ground lies there is worked out from all of it: the tenth piece still wears the street down, by less than the first. Small
// rubble is only ever written down; the ground is asked when a spot has come to enough of it to show.
//
// A collapse is the dearest moment there is, so the ground's share of it is a purse: the biggest first, a few a frame, those that
// lie together in one blow, so many tiles a building. What there is no room for cracks the street, and its energy is kept.
//
// No three.js and nothing of the page in here (tools/ground_weight_test.mjs runs it in node); groundFall.js tells it what machine it is
// on and gives it cracks and clods to throw. No dice: the same fall leaves the same ground.
import { KIND, isHard, noise2, TILE, PLATE, plateX, plateZ, boxDist } from './groundField.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fade = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------ the rule
export const WEIGHT = {
  glass: 0.65, concrete: 1, masonry: 1.5, timber: 0.5, // a unit cube of building, by what it is made of
  solid: 8,        // x that: a solid lump of it
  g: 26,           // u/s2 (chunkPhysics.js GRAVITY)
  size: 0.014,     // u of depth to the cube root of the energy, on the patch a lump of that weight would stand on
  narrow: 0.6,     // how much a smaller patch than that deepens it, a wider one flattens it
  usual: 0.2,      // (that patch: depth over radius)
  most: 1.35,      // u: no piece, and no number of pieces, goes deeper than this by itself (a stomp is 1.3, a giant's lot 1.5)
  floor: 2.3,      // u: nor this, where the ground had sunk already
  grow: 0.1,       // u: the ground is asked when a spot is to go at least this much deeper
  lot: 1.6,        // u: the most a lot sinks
};
/** How each kind of ground takes it: [x the depth, the least depth that is a hole (less: cracks, or nothing), its lip in depths]. */
const GIVES = { [KIND.LOT]: [0.85, 0.2, 0.2], [KIND.ASPHALT]: [0.8, 0.2, 0.2], [KIND.PAVING]: [0.85, 0.2, 0.22], [KIND.BRICK]: [0.9, 0.18, 0.22], [KIND.GRASS]: [1.2, 0.14, 0.42], [KIND.SOIL]: [1.3, 0.12, 0.45], [KIND.SAND]: [1.35, 0.12, 0.35], [KIND.GRAVEL]: [1.2, 0.14, 0.35] };
const givesOf = (kind) => GIVES[kind] || GIVES[KIND.LOT];

const HEAVY = /brick|brownstone|limestone|sandstone|granite|marble|stone|deco|prewar|beaux|_fed|brutal|castle|church|cathedral|temple|synagogue|museum(?!_(?:park|tower|house))|court(?!yard|_center)|library|theat|monument|memorial|masonic|club|mint|capitol|city_hall|white_house|gallery(?!_on)|archives|treasury|palace|station(?!_tower)|loft|empire_state|chrysler|rockefeller|woolworth|wrigley|tribune_tower|board_of_trade|carbide|waldorf|essex_house|hampshire_house|the_plaza|plaza_hotel|paramount_building|daily_news|radiator_building|smith_tower|russ_building|shell_building|mills_|hobart|hunter_dulin|matson|exchange_building|pacific_building/i;
// (the stone towers of the Loop, which has no colours to go by)
const LOOP = /burnham_center|fisher_building|field_building|bankers_building|builders_building|civic_opera|engineering_building|garland_building|heyworth|insurance_exchange|intercontinental_chicago|lasalle_wacker|lawyers_building|london_(?:guarantee|house)|majestic_building|mallers|mccormick_building|merchandise_mart|metropolitan_(?:tower|building)|michigan_333|michigan_boulevard|millinery|north_american_building|old_republic|one_north_lasalle|pittsfield|randolph_(?:tower|wells)|sharp_building|south_la_salle_street|stevens_building|midland_hotel|national_building|palmer_house|transportation_building|warwick_allerton|willoughby|35_east_wacker/i;
const LIGHT = /glass|curtain|crystal|sphere|pavilion|greenhouse|shed(?!d)|pier_|tokyo_tower|skytree|needle|dirksen|kluczynski|metcalfe|k_station|one_vanderbilt|toranomon/i, TIMBER = /victorian|wooden|timber|teahouse|shrine|cottage/i;
/** What a unit cube of a building weighs: by its name, or the colour the game keeps of its stone (0xRRGGBB or null: brick and stone are warm, panes cold or
 *  dark), else by its height (a low one is masonry, a tall one a frame: of concrete or of steel). */
export function bulkOf(name, H, concrete = false, tint = null) {
  const W = WEIGHT, n = name || '';
  if (LIGHT.test(n)) return W.glass;
  if (HEAVY.test(n) || LOOP.test(n)) return W.masonry;
  if (H < 9 && TIMBER.test(n)) return W.timber;
  if (typeof tint === 'number') {
    const r = tint >> 16 & 255, g = tint >> 8 & 255, b = tint & 255, warm = (r - b) / Math.max(1, r);
    if ((r > 1.25 * g && r > 1.4 * b) || (H >= 15 && r >= 112 && warm >= 0.155)) return W.masonry;
    if (H >= 15 && r >= 112 && warm >= 0.09) return W.concrete; // (pale panels, or the thin stone of a later tower)
  }
  return H < 15 ? 0.5 * (W.masonry + W.concrete) : concrete ? W.concrete : W.glass;
}
/** How deep an energy e (weight x speed2 / 2) drives a patch of half sides hw, hd into this kind of ground: u, before what lay there. */
export function dentOf(e, hw, hd, kind = KIND.ASPHALT) {
  if (!(e > 0)) return 0;
  const W = WEIGHT, d0 = W.size * Math.cbrt(e), a = Math.sqrt(Math.max(0.2, 4 * hw * hd) / Math.PI), d = d0 * clamp((d0 / a / W.usual) ** W.narrow, 0.5, 1.7) * givesOf(kind)[0];
  return d / Math.cbrt(1 + (d / W.most) ** 3);
}
/** How much further a weight goes down under itself as it comes to lie, on a patch of this size (u). */
export function bedOf(w, hw, hd, kind = KIND.ASPHALT) { return clamp(0.07 * Math.sqrt(w / Math.max(0.6, 4 * hw * hd)) * givesOf(kind)[0], 0, 0.4); }
/** How heavily a building bears on its lot, 1: an ordinary one of concrete. bulk: bulkOf; full: how much of its lot x height is building (most: two thirds). */
export const loadOf = (bulk, full = 0.65) => clamp(bulk * full / 0.65, 0.2, 2);
/** The sag under a fallen building of height H, made for one of load 1 (groundFall.js sagSize): by the weight that came down a unit of
 *  lot and how far it fell, so as the root of the load. */
export function sagUnder(S, load = 1) {
  const d = S.depth * Math.sqrt(load), M = WEIGHT.lot;
  return { depth: d / (1 + (d / M) ** 6) ** (1 / 6), wide: S.wide * load ** 0.25 };
}
/** The patch of ground a box of half sides h, turned by q (x, y, z, w), comes down on: { hw, hd, c, s }: lying flat its face, on its edge or its
 *  end a strip or a spot. */
export function boxPrint(h, q, out = {}) {
  const [x, y, z, w] = q, ax = [[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]];
  let up = 0; for (let k = 1; k < 3; k++) if (Math.abs(ax[k][1]) > Math.abs(ax[up][1])) up = k;
  const a = (up + 1) % 3, b = (up + 2) % 3, flat = (k) => Math.max(0.12, h[k] * clamp(1.15 - 2.2 * Math.abs(ax[k][1]), 0.12, 1));
  // (tipped, it lands on the edge across the way it is tipped)
  let i = a, j = b; if (flat(b) > flat(a)) { i = b; j = a; }
  const l = Math.hypot(ax[i][0], ax[i][2]) || 1;
  out.hw = flat(i); out.hd = flat(j); out.c = ax[i][0] / l; out.s = -ax[i][2] / l;
  return out;
}

// ------------------------------------------------------------------ the shape
// A mark: { x, z: the middle of the patch; hw, hd, c, s: its half sides and its turn (as boxDist's boxes); own: how deep, base: under ground
// that had sunk so far already; tx, tz, len: dragged so far along there; rim; wall, reach: u from the patch's edge to the top of
// the wall and to the last broken plate; mill; seed }
const _out = [0, 0, 0, 0];
/** One mark at (x, z) into _out. false: it does not reach there. */
function markAt(m, px, pz) {
  let dx = px - m.x, dz = pz - m.z, deep = 1;
  if (m.len) { const u = clamp(dx * m.tx + dz * m.tz, 0, m.len); dx -= m.tx * u; dz -= m.tz * u; deep = 1 - 0.55 * (1 - u / m.len) ** 1.4; }
  const r = m.round, u = Math.abs(dx * m.c - dz * m.s) - m.hw + r, v = Math.abs(dx * m.s + dz * m.c) - m.hd + r, ou = u > 0 ? u : 0, ov = v > 0 ? v : 0;
  let out = (ou || ov ? Math.sqrt(ou * ou + ov * ov) : u > v ? u : v) - r;
  if (out > m.reach + 0.6) return false;
  const n = noise2(px * 0.55 + m.seed, pz * 0.55 - m.seed, m.seed), far = out > 0 ? out : 0;
  out += 0.3 * n * Math.min(1, m.reach / 1.6); // (no edge of it is straight)
  const own = m.own * deep;
  if (out < m.wall) {
    const t = out > 0 ? out / m.wall : 0;
    // (the floor: lower toward the middle, as it lies on what it broke)
    _out[0] = -own * (1 - fade(t)) * (out < 0 ? 1 : 0.97) - (m.base ? m.base * (1 - fade(clamp(out / (m.wall + 0.9), 0, 1))) : 0);
    _out[2] = m.mill * (1 - 0.6 * t);
  } else {
    const t = (out - m.wall) / Math.max(0.2, m.reach - m.wall);
    _out[0] = t < 1 ? m.rim * deep * (t < 0.25 ? 0.4 + 2.4 * t : ((1 - t) / 0.75) ** 1.5) * (1 + 0.5 * n) : 0;
    _out[2] = m.mill * 0.25;
  }
  _out[1] = m.reach - out; _out[3] = far;
  return true;
}
const _sum = [0, 0, 0, 0];
/** Marks that lie together, as one blow to the field (groundField.js stamp). */
export function dents(marks) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, depth = 0, x = 0, z = 0;
  for (const m of marks) { x0 = Math.min(x0, m.x0); x1 = Math.max(x1, m.x1); z0 = Math.min(z0, m.z0); z1 = Math.max(z1, m.z1); x += m.x / marks.length; z += m.z / marks.length; depth = Math.max(depth, m.own + m.base); }
  return {
    x, z, x0, x1, z0, z1, depth, marks, seed: marks[0].seed,
    at(px, pz) {
      let h = 0, edge = -9, mill = 0, far = 99;
      for (let k = 0; k < marks.length; k++) {
        const m = marks[k];
        if (px === m.px && pz === m.pz) edge = 2; // (the plate it struck breaks: asked here by its middle, which may lie outside a small mark)
        if (px < m.x0 || px > m.x1 || pz < m.z0 || pz > m.z1 || !markAt(m, px, pz)) continue;
        // (the deeper hole, the higher lip, no lip in a hole)
        if (_out[0] < 0 ? _out[0] < h || h > 0 : h >= 0 && _out[0] > h) { h = _out[0]; far = Math.min(far, _out[3]); }
        if (_out[1] > edge) { edge = _out[1]; if (far > 98) far = _out[3]; }
        if (_out[2] > mill) mill = _out[2];
      }
      _sum[0] = h; _sum[1] = edge; _sum[2] = mill; _sum[3] = far;
      return _sum;
    },
  };
}
function markOf(p, own, base, kind) {
  const soft = !isHard(kind), rim = givesOf(kind)[2] * own * (base > 0.25 ? 0.4 : 1), slide = Math.hypot(p.vx || 0, p.vz || 0);
  // (going sideways it ploughs on: the further the faster, and no longer than a few times its own width)
  const len = slide > 3 ? Math.min(0.09 * slide * (soft ? 1.3 : 1), 0.5 + 2.2 * own, 1.6 * Math.max(p.hw, p.hd) + 1) : 0, hw = Math.max(0.35, p.hw), hd = Math.max(0.35, p.hd);
  const wall = Math.max(0.55, (soft ? 1.15 : 0.9) * own), reach = wall + (soft ? 0.5 + 0.9 * own : 0.45 + 0.8 * own);
  const m = { x: p.x, z: p.z, hw, hd, c: p.c ?? 1, s: p.s ?? 0, round: Math.min(hw, hd) * 0.6, own, base, kind, rim, wall, reach, len: len > 0.6 ? len : 0, tx: 0, tz: 0, mill: clamp((soft ? 0.5 : 0.12) + own * 0.75, 0.15, 0.95), seed: 1 + Math.abs(Math.round(p.x * 7 + p.z * 13)) % 96, x0: 0, x1: 0, z0: 0, z1: 0, px: NaN, pz: NaN, room: 1 };
  if (m.len) { m.tx = p.vx / slide; m.tz = p.vz / slide; }
  const ex = Math.abs(m.c) * hw + Math.abs(m.s) * hd + reach + 0.5, ez = Math.abs(m.s) * hw + Math.abs(m.c) * hd + reach + 0.5, gx = m.tx * m.len, gz = m.tz * m.len;
  m.x0 = p.x - ex + Math.min(0, gx); m.x1 = p.x + ex + Math.max(0, gx); m.z0 = p.z - ez + Math.min(0, gz); m.z1 = p.z + ez + Math.max(0, gz);
  if (!soft) struckPlate(m);
  return m;
}
/** Which plate of hard ground the middle of m lies on: { px, pz: that plate's middle }. */
function struckPlate(m) {
  const x = m.x + m.tx * m.len, z = m.z + m.tz * m.len, i = Math.floor(x / PLATE), j = Math.floor(z / PLATE); let best = Infinity;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const u = plateX(a, b), v = plateZ(a, b), d = (u - x) ** 2 + (v - z) ** 2; if (d < best) { best = d; m.px = u; m.pz = v; } }
}

// ------------------------------------------------------------------ the book: how much energy has come down where
const SPOT = 2.5, SPOTS = 3000; // u: a spot; and the most of them
export class Book {
  constructor() { this.at = new Map(); }
  clear() { this.at.clear(); }
  _key(i, j) { return (i + 8192) * 16384 + j + 8192; }
  /** What lies at (x, z) already, for a patch of radius a: e: the energy spent there; wide: on how large a patch (u2, on the whole); cut: how
   *  deep that has made it (u). */
  read(x, z, a, out) {
    const R = Math.max(1.3, a) + 0.9, i0 = Math.floor((x - R) / SPOT), i1 = Math.floor((x + R) / SPOT), j0 = Math.floor((z - R) / SPOT), j1 = Math.floor((z + R) / SPOT);
    out.e = out.cut = out.wide = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const q = this.at.get(this._key(i, j)); if (!q) continue;
      const k = clamp(1.3 - Math.sqrt((q.x - x) ** 2 + (q.z - z) ** 2) / R, 0, 1);
      out.e += q.e * k; out.wide += q.wide * q.e * k; if (q.cut * k > out.cut) out.cut = q.cut * k;
    }
    if (out.e > 0) out.wide /= out.e;
    return out;
  }
  /** e more came down at (x, z), on a patch of so many u2. Returns the spot: { x, z, e, wide, cut, cracked, mark }. */
  add(x, z, e, wide = 4) {
    const k = this._key(Math.floor(x / SPOT), Math.floor(z / SPOT));
    let q = this.at.get(k);
    if (!q) { if (this.at.size >= SPOTS) { let n = SPOTS / 4; for (const o of this.at.keys()) { this.at.delete(o); if (!--n) break; } } this.at.set(k, q = { x, z, e: 0, wide, cut: 0, cracked: 0, mark: null }); }
    const w = e / (q.e + e || 1);
    q.x += (x - q.x) * w; q.z += (z - q.z) * w; q.wide += (wide - q.wide) * w; q.e += e;
    return q;
  }
}

// ------------------------------------------------------------------ the purse, and what is waiting
// (one: the most one building's fall gets, loose: what its slabs and rubble may take of that; the rest is for its great pieces)
const P = { mobile: false, tiles: 120, back: 45, one: 400, groups: 3, frame: 16, fx: null }, LOOSE = 0.6;
/** mobile, low: what machine this is; fx: { cracks(x, z, r), clods(mark, gain) }. */
export function configureWeight({ mobile = false, low = false, fx = null } = {}) {
  Object.assign(P, { mobile, fx }, mobile ? { tiles: 12, back: 2, one: 16, groups: 1, frame: 4 } : low ? { tiles: 60, back: 14, one: 130, groups: 2, frame: 9 } : { tiles: 120, back: 45, one: 400, groups: 3, frame: 16 });
  resetWeight();
}
const book = new Book(), wait = [], paid = new Map(), _was = { e: 0, wide: 0, cut: 0 }; // (paid: what each building's fall has had of the purse, in tiles)
let purse = 120, last = -1, flushed = -1, crackT = -1;
const N = { landings: 0, pooled: 0, asked: 0, stamps: 0, tiles: 0, refused: 0, cracks: 0, beds: 0, deepest: 0 };
/** Test and tuning: what has been done since the last reset; on: false: nothing is written (the cost without it). */
export const weightStats = (who = null) => ({ ...N, spots: book.at.size, waiting: wait.length, purse: Math.round(purse), paid: paid.get(who) || 0 });
export const weightSwitch = { on: true, log: null };
export function resetWeight() { book.clear(); wait.length = 0; paid.clear(); purse = P.tiles; last = flushed = crackT = -1; for (const k in N) N[k] = 0; }

/** How far the ground under a patch has sunk, or will have when what is being written is done: u, down. */
function sunkAt(G, p) {
  const F = G.field, a = 0.6 * p.hw, b = 0.6 * p.hd, ux = p.c * a, uz = -p.s * a, vx = p.s * b, vz = p.c * b;
  return -(2 * F.restAt(p.x, p.z) + F.restAt(p.x + ux, p.z + uz) + F.restAt(p.x - ux, p.z - uz) + F.restAt(p.x + vx, p.z + vz) + F.restAt(p.x - vx, p.z - vz)) / 6;
}
/** How much of a blow on the patch p the walls still standing beside it, and the water's edge, let through to the ground (groundField.js holds the
 *  ground whole at their foot and gives it back over two units and a half): 0..1, where the patch has most room. */
function roomAt(G, p) {
  const L = G.walls ? G.walls(p.x, p.z, Math.max(p.hw, p.hd) + 2.5) : null, S = G.field.surface, a = 0.7 * p.hw, b = 0.7 * p.hd; let room = -9;
  for (let k = 0; k < 5; k++) {
    const u = k === 1 ? a : k === 2 ? -a : 0, v = k === 3 ? b : k === 4 ? -b : 0, x = p.x + p.c * u + p.s * v, z = p.z - p.s * u + p.c * v; let r = S ? S.clear(x, z) : 9;
    if (L) for (const w of L) r = Math.min(r, boxDist(w, x, z));
    if (r > room) room = r;
  }
  return fade(clamp((room - 0.1) / 2.4, 0, 1));
}
function crack(G, x, z, r, now, spot) {
  if (!P.fx || (spot && now - spot.cracked < 20 && spot.cracked) || (now - crackT < (P.mobile ? 0.5 : 0.07) && now >= crackT)) return;
  crackT = now; if (spot) spot.cracked = now; N.cracks++;
  P.fx.cracks(x, z, r);
}
/** Ask for the ground under p to lie own deeper than what sank it otherwise (base). */
function ask(G, p, own, base, kind, gain, who, now, slow = 0) {
  for (const q of wait) { // (one is waiting there already: the deeper)
    if (Math.abs(q.m.x - p.x) + Math.abs(q.m.z - p.z) > 0.5 * (Math.min(q.m.hw, q.m.hd) + Math.min(p.hw, p.hd)) + 0.4) continue;
    if (own + base <= q.m.own + q.m.base + 0.05) return false;
    q.m = markOf(p, own, base, kind); q.m.room = p.room ?? 1; q.worth = worth(q.m, gain); q.gain = Math.max(q.gain, gain); q.slow = slow; return true;
  }
  const m = markOf(p, own, base, kind); m.room = p.room ?? 1;
  wait.push({ m, gain, worth: worth(m, gain), t: now, who, slow, spot: p.spot, loose: !!p.loose });
  N.asked++;
  return true;
}
const worth = (m, gain) => gain * (1 + Math.sqrt(m.hw * m.hd));

/** Something has come down: p { x, z, hw, hd, c, s: the patch it came down on; vx, vz: the way it was going along the ground (u/s);
 *  e: its energy: weight x speed2 / 2; loose: a slab or a lump, no great piece }. who: the building it fell from (it has its share of the purse).
 *  True: it leaves a hole. */
export function comesDown(G, p, who, now) {
  if (!weightSwitch.on || !G || !(p.e > 4) || !Number.isFinite(p.x + p.z)) return false;
  N.landings++;
  const a = Math.sqrt(4 * p.hw * p.hd / Math.PI);
  book.read(p.x, p.z, a, _was);
  const spot = book.add(p.x, p.z, p.e, 4 * p.hw * p.hd);
  return settleSpot(G, p, p.e + _was.e, (p.e * 4 * p.hw * p.hd + _was.e * _was.wide) / (p.e + _was.e), _was.cut, spot, who, now);
}
/** What is broken already spreads a blow: a dent of its own depth, in ground that other things have sunk by so much, goes this much further
 *  down. (Of two depths at one place the smaller counts half, whichever was first: sinkDents.) */
const further = (own, other) => own - 0.5 * Math.min(own, Math.max(0, other));
/** wide: the patch all of e came down on, on the whole (or a last crumb in the wide hole of a great piece would be reckoned to have made it, alone). */
function settleSpot(G, p, e, wide, cut, spot, who, now) {
  const kind = G.kindAt(p.x, p.z), g = givesOf(kind);
  let own = dentOf(e, Math.sqrt(wide) / 2, Math.sqrt(wide) / 2, kind);
  if (weightSwitch.log) weightSwitch.log(p, e, own, cut, kind);
  if (own < cut + 0.05) return false;
  if (!G.solid(p.x, p.z, 0.5)) return false;
  if (own < g[1]) { if (own > 0.5 * g[1] && isHard(kind)) crack(G, p.x, p.z, 1.6 + 5 * own + Math.max(p.hw, p.hd), now, spot); return false; }
  const have = Math.max(0, sunkAt(G, p));
  own = Math.max(cut, further(own, have - cut));
  const base = Math.min(Math.max(0, have - cut), Math.max(0, WEIGHT.floor - own)); if (own + base - have < WEIGHT.grow) return false;
  // (at the foot of a wall that stands the ground holds: it cracks there, and nothing is paid for a hole nobody would see)
  p.room = roomAt(G, p); const gain = (own + base) * p.room - have;
  if (gain < WEIGHT.grow) { if (p.room > 0 && own > 0.25 && isHard(kind)) crack(G, p.x, p.z, 2 + 2 * own + Math.max(p.hw, p.hd), now, spot); return false; }
  p.spot = spot;
  return ask(G, p, own, base, kind, gain, who, now);
}
const _p = { x: 0, z: 0, hw: 1.1, hd: 1.1, c: 1, s: 0, vx: 0, vz: 0, e: 0, spot: null, room: 1, loose: true };
/** A lump of rubble too small to ask by itself: written down; the spot is looked at again when there is enough of it. */
export function crumb(G, x, z, e, who, now) {
  if (!weightSwitch.on || !G || !(e > 1) || !Number.isFinite(x + z)) return false;
  N.pooled++;
  const q = book.add(x, z, e);
  // (what it could come to, before anything dearer is asked)
  if (WEIGHT.size * Math.cbrt(q.e) < q.cut + 0.1) return false;
  _p.x = q.x; _p.z = q.z; _p.vx = _p.vz = 0;
  book.read(q.x, q.z, 1.2, _was);
  return settleSpot(G, _p, _was.e, _was.wide, _was.cut, q, who, now);
}
/** Something heavy has come to lie on the patch p: w: its weight. It goes a little further down, over a second or so, and the ground takes its shape. */
export function comesToLie(G, p, w, who, now) {
  if (!weightSwitch.on || !G || !Number.isFinite(p.x + p.z) || !G.solid(p.x, p.z, 0.5)) return false;
  const kind = G.kindAt(p.x, p.z), a = Math.sqrt(4 * p.hw * p.hd / Math.PI);
  book.read(p.x, p.z, a, _was);
  const have = Math.max(0, sunkAt(G, p)), mine = Math.min(have, _was.cut), bed = bedOf(w, p.hw, p.hd, kind), own = Math.min(WEIGHT.most, mine + bed), base = Math.max(0, have - mine);
  if (bed < 0.07 || own + base - have < 0.06 || own < 0.6 * givesOf(kind)[1]) return false;
  p.room = roomAt(G, p); if ((own + base) * p.room - have < 0.05) return false;
  p.vx = p.vz = 0; p.spot = book.add(p.x, p.z, 1, 4 * p.hw * p.hd);
  N.beds++;
  return ask(G, p, own, base, kind, bed * 0.6, who, now, 1);
}
/** Once a frame: of what waits the most worth first, those that lie together as one, as far as the purse goes. */
export function tickWeight(G, now) {
  if (now < last - 0.5) resetWeight(); // (another run's clock, or one set back)
  const dt = last < 0 ? 0 : clamp(now - last, 0, 0.1); last = now;
  purse = Math.min(P.tiles, purse + P.back * dt);
  if (!wait.length || !G) return;
  let big = false; for (const q of wait) if (q.gain > 0.4) big = true;
  if (!big && now - flushed < 0.12 && now >= flushed) return;
  flushed = now;
  wait.sort((a, b) => b.worth - a.worth);
  const groups = []; let spent = 0;
  for (let k = 0; k < wait.length; k++) {
    const q = wait[k], m = q.m, used = q.who ? paid.get(q.who) || 0 : 0, most = P.one * (q.loose ? LOOSE : 1);
    let to = null, cost = tiles(m);
    for (const g of groups) if (!g.slow === !q.slow) { const u = tiles(g, m); if (u - g.n <= Math.min(cost - 1, 2)) { to = g; cost = u - g.n; break; } }
    if (!to && groups.length >= P.groups) { if (now - q.t > 0.5) { wait.splice(k--, 1); N.refused++; } continue; }
    if (purse < cost || used + cost > most) {
      if (now - q.t > 0.5 || used + cost > most) { wait.splice(k--, 1); N.refused++; if (isHard(m.kind)) crack(G, m.x, m.z, 2 + Math.max(m.hw, m.hd) + 2 * m.own, now, q.spot); }
      continue;
    }
    if (spent && spent + cost > P.frame) continue;
    wait.splice(k--, 1);
    purse -= cost; spent += cost; if (q.who) paid.set(q.who, used + cost);
    if (!to) groups.push(to = { x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1, n: 0, marks: [], slow: q.slow });
    else { to.x0 = Math.min(to.x0, m.x0); to.x1 = Math.max(to.x1, m.x1); to.z0 = Math.min(to.z0, m.z0); to.z1 = Math.max(to.z1, m.z1); }
    to.n += cost; to.marks.push(m);
    if (q.spot) { q.spot.cut = Math.max(q.spot.cut, m.own * m.room); q.spot.mark = m; }
    if (m.own > N.deepest) N.deepest = m.own;
    if (P.fx && !q.slow) P.fx.clods(m, q.gain);
  }
  for (const g of groups) {
    N.stamps++; N.tiles += g.n;
    G.dent(dents(g.marks), { now: false, speed: g.slow ? 3 : 30 });
  }
}
/** How many tiles a box (or two together) lies over. */
function tiles(a, b = a) {
  return (Math.floor((Math.max(a.x1, b.x1) + 0.5) / TILE) - Math.floor((Math.min(a.x0, b.x0) - 0.5) / TILE) + 1) * (Math.floor((Math.max(a.z1, b.z1) + 0.5) / TILE) - Math.floor((Math.min(a.z0, b.z0) - 0.5) / TILE) + 1);
}
/** A lot and the street round it are about to sink (shape: groundField.js sag, not written yet). The dents made there by now go down with the
 *  ground they are in: added to it (the smaller of the two by half), or the sag, which is the deeper, would leave nothing of them. */
export function sinkDents(shape) {
  const C = 4, w = Math.ceil((shape.x1 - shape.x0) / C), list = new Map();
  let n = 0;
  for (const q of book.at.values()) {
    const m = q.mark; if (!m || m.x1 < shape.x0 || m.x0 > shape.x1 || m.z1 < shape.z0 || m.z0 > shape.z1) continue;
    n++;
    for (let i = Math.floor((m.x0 - shape.x0) / C); i <= (m.x1 - shape.x0) / C; i++) for (let j = Math.floor((m.z0 - shape.z0) / C); j <= (m.z1 - shape.z0) / C; j++) { const k = j * w + i; if (i < 0 || j < 0 || i >= w) continue; const l = list.get(k); if (l) l.push(m); else list.set(k, [m]); }
  }
  if (!n) return 0;
  const at = shape.at;
  shape.at = (px, pz) => {
    const o = at(px, pz), l = list.get(Math.floor((pz - shape.z0) / C) * w + Math.floor((px - shape.x0) / C));
    if (!l || o[1] < 0) return o;
    let d = 0, mill = 0;
    for (const m of l) { const base = m.base; m.base = 0; if (px >= m.x0 && px <= m.x1 && pz >= m.z0 && pz <= m.z1 && markAt(m, px, pz) && _out[0] < d) { d = _out[0]; mill = _out[2]; } m.base = base; }
    o[0] += d + 0.5 * Math.min(-d, Math.max(0, -o[0])); if (mill > o[2]) o[2] = mill;
    return o;
  };
  return n;
}
