// What falls has weight (src/groundWeight.js): the rule from weight and speed to a hole in the street, how it adds up, its caps and
// its purse. No browser: a ground of one kind, without walls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GroundField, KIND } from '../src/groundField.js';
import { WEIGHT, bulkOf, dentOf, bedOf, loadOf, sagUnder, boxPrint, Book, dents, configureWeight, resetWeight, comesDown, crumb, comesToLie, tickWeight, sinkDents, weightStats } from '../src/groundWeight.js';

/** A ground that can be struck, and how to let time pass over it. */
function ground(kind = KIND.ASPHALT, o = {}) {
  const field = new GroundField({ tiles: 400, surface: { at: () => kind, clear: () => 9 } }), G = { field, stamps: 0, kindAt: () => kind, solid: () => true, dent(s, q) { G.stamps++; field.stamp(s, { ...q, later: true }); } };
  const cracks = [], clods = [];
  configureWeight({ ...o, fx: { cracks: (x, z, r) => cracks.push([x, z, r]), clods: (m, g) => clods.push([m, g]) } });
  let t = 1;
  return { G, field, cracks, clods, get t() { return t; }, pass(s = 0.5) { for (let k = 0; k < s * 60; k++) { t += 1 / 60; field.now = t; tickWeight(G, t); field.run(1000); } }, low: (x, z) => -field.restAt(x, z) };
}
/** A lump of weight w falls h units onto a patch of half sides hw, hd. */
const fall = (w, h, hw = 1.5, hd = hw, x = 0, z = 0, more = {}) => ({ x, z, hw, hd, c: 1, s: 0, vx: 0, vz: 0, e: w * WEIGHT.g * h, ...more });
const drop = (S, p, who = null) => comesDown(S.G, p, who, S.t);

test('what a building weighs: by its name, else by how tall it is and what its frame is', () => {
  assert.equal(bulkOf('./assets/x/midtown_brick_3.glb', 20), WEIGHT.masonry);
  assert.equal(bulkOf('./assets/x/blue_glasstower_2.glb', 40), WEIGHT.glass);
  assert.equal(bulkOf('x', 50, true), WEIGHT.concrete);
  assert.ok(bulkOf('x', 50, false) < bulkOf('x', 50, true) && bulkOf('x', 50, true) < bulkOf('x', 9));
  assert.ok(bulkOf(undefined, 3) > 0);
  assert.equal(bulkOf('kinzie_station_tower', 40), WEIGHT.glass); assert.equal(bulkOf('union_station', 7), WEIGHT.masonry); assert.equal(bulkOf('tokyo_tower', 67, false, 0xd9531e), WEIGHT.glass);
  for (const n of ['smith_tower', 'russ_building', 'shell_building', 'mills_tower', 'hobart_building', 'pittsfield_building']) assert.equal(bulkOf(n, 30), WEIGHT.masonry, n);
  // (by the colour of the stone: limestone, pale panels, panes, bronze panes)
  assert.equal(bulkOf('x', 31, false, 0xc9bfa9), WEIGHT.masonry); assert.equal(bulkOf('x', 24, false, 0x9d988b), WEIGHT.concrete); assert.equal(bulkOf('x', 40, false, 0x718993), WEIGHT.glass); assert.equal(bulkOf('x', 38, false, 0x5a4a3a), WEIGHT.glass);
  for (const n of ['dirksen_federal_building', 'museum_park_tower_1', 'alta_at_k_station']) assert.ok(bulkOf(n, 30) < WEIGHT.masonry, n);
  assert.equal(bulkOf('x', 12, false, 0x8a4a3a), WEIGHT.masonry); assert.equal(bulkOf('sf_victorian_d', 4), WEIGHT.timber); assert.notEqual(bulkOf('homewood_suites', 6), WEIGHT.timber);
});
test('heavier is deeper, higher is deeper, a small patch is deeper, soft ground is deeper', () => {
  const e = 40 * WEIGHT.g * 20;
  assert.ok(dentOf(e * 3, 2, 2) > dentOf(e, 2, 2) * 1.2);
  let was = 0; for (const h of [5, 10, 20, 40, 80]) { const d = dentOf(40 * WEIGHT.g * h, 2, 2); assert.ok(d > was, 'from ' + h); was = d; }
  assert.ok(dentOf(e, 0.4, 2) > dentOf(e, 2, 2) * 1.25 && dentOf(e, 2, 2) > dentOf(e, 4, 4));
  assert.ok(dentOf(e, 2, 2, KIND.GRASS) > dentOf(e, 2, 2, KIND.ASPHALT) * 1.3);
  assert.equal(dentOf(0, 2, 2), 0); assert.equal(dentOf(-5, 2, 2), 0);
});
test('the order holds: a footprint < an ordinary piece < the greatest piece, about a stomp < a giant coming down', () => {
  const lump = dentOf(4 * WEIGHT.g * 15, 0.5, 0.5), piece = dentOf(270 * WEIGHT.g * 30, 3, 3), great = dentOf(3500 * WEIGHT.g * 45, 5, 5);
  assert.ok(lump > 0.03 && lump < 0.2, 'lump ' + lump); assert.ok(piece > 0.35 && piece < 0.8, 'piece ' + piece); assert.ok(great > 0.9 && great <= 1.3, 'great ' + great);
  assert.ok(dentOf(1e12, 0.5, 0.5, KIND.SAND) <= WEIGHT.most);
});
test('a slab lands wide on its face, narrow on its edge, and along the edge it lands on', () => {
  const h = [2, 0.1, 1.5], flat = boxPrint(h, [0, 0, 0, 1]), edge = boxPrint(h, [Math.SQRT1_2, 0, 0, Math.SQRT1_2]), spun = boxPrint(h, [0, Math.sin(0.3), 0, Math.cos(0.3)]);
  assert.ok(Math.abs(flat.hw - 2) < 1e-6 && Math.abs(flat.hd - 1.5) < 1e-6);
  assert.ok(Math.abs(edge.hw - 2) < 1e-6 && edge.hd < 0.2 && Math.abs(Math.abs(edge.c) - 1) < 1e-6);
  assert.ok(Math.abs(spun.c - Math.cos(0.6)) < 1e-6 && Math.abs(spun.s - Math.sin(0.6)) < 1e-6);
});
test('a lot sinks by the weight that came down on it, and no lot without end', () => {
  const S = { depth: 1, wide: 8 }, stone = sagUnder(S, loadOf(WEIGHT.masonry)), mid = sagUnder(S, loadOf(WEIGHT.concrete)), glass = sagUnder(S, loadOf(WEIGHT.glass));
  assert.ok(stone.depth > mid.depth && mid.depth > glass.depth && stone.wide > glass.wide);
  assert.ok(Math.abs(mid.depth - 1) < 0.02 && mid.wide === 8);
  assert.ok(stone.depth > glass.depth * 1.3);
  assert.ok(sagUnder({ depth: 1.5, wide: 10 }, 2).depth <= WEIGHT.lot);
});
test('a piece falls: the ground is as deep there as the rule says, within a step of its edge whole again', () => {
  const S = ground(); assert.ok(drop(S, fall(300, 40, 2.5))); S.pass();
  const want = dentOf(300 * WEIGHT.g * 40, 2.5, 2.5);
  assert.ok(Math.abs(S.low(0, 0) - want) < 0.15, `${S.low(0, 0)} for ${want}`);
  assert.ok(Math.abs(S.low(8, 0)) < 0.02); assert.equal(S.clods.length, 1);
});
test('a light one only cracks paving, and nothing at all comes of a knock', () => {
  const S = ground(); assert.equal(drop(S, fall(10, 12, 1)), false); S.pass();
  assert.ok(Math.abs(S.low(0, 0)) < 1e-9); assert.equal(S.cracks.length, 1);
  assert.equal(drop(S, fall(0.1, 0.2, 1, 1, 30)), false); assert.equal(S.cracks.length, 1);
});
test('it adds up, each time by less, and never past the cap', () => {
  const S = ground(), d = [];
  for (let k = 0; k < 40; k++) { drop(S, fall(60, 25, 1.6, 1.6, 0.3 * Math.sin(k), 0.3 * Math.cos(k))); S.pass(0.4); d.push(S.low(0, 0)); }
  assert.ok(d[9] > d[0] * 1.35, `ten are deeper than one: ${d[0].toFixed(2)} ${d[9].toFixed(2)}`);
  assert.ok(d[9] - d[0] > 0 && d[3] - d[0] > d[39] - d[36], 'by less and less');
  for (let k = 0; k < 200; k++) { drop(S, fall(3000, 60, 1.6)); S.pass(0.15); }
  assert.ok(S.low(0, 0) <= WEIGHT.most + 0.2, 'capped: ' + S.low(0, 0));
});
test('a rain of small rubble wears a hole in the end, with few blows asked for', () => {
  const S = ground(KIND.GRASS); let holes = 0;
  for (let k = 0; k < 300; k++) { if (crumb(S.G, 1.2 + 0.9 * Math.sin(k * 2.4), 1.2 + 0.9 * Math.cos(k * 2.4), 6 * WEIGHT.g * 12, null, S.t)) holes++; if (k % 5 === 0) S.pass(0.05); }
  S.pass();
  assert.ok(S.low(1.2, 1.2) > 0.25, 'worn: ' + S.low(1.2, 1.2)); assert.ok(holes < 14, 'asked ' + holes);
});
test('dragged sideways it leaves a gouge along its way, deeper where it ends', () => {
  const S = ground(KIND.SOIL); drop(S, fall(200, 30, 1.5, 1.5, 0, 0, { vx: 22 })); S.pass();
  assert.ok(S.low(2.2, 0) > 0.2 && S.low(3, 0) > S.low(-3, 0) + 0.1); assert.ok(S.low(0, 4) < 0.05);
});
test('soft ground is thrown up round the hole, paving hardly', () => {
  const lip = (kind) => { const S = ground(kind); drop(S, fall(300, 30, 2)); S.pass(); let h = 0; for (let r = 2; r < 6; r += 0.25) for (let a = 0; a < 6.28; a += 0.2) h = Math.max(h, -S.low(Math.cos(a) * r, Math.sin(a) * r)); return h; };
  assert.ok(lip(KIND.GRASS) > 0.15 && lip(KIND.GRASS) > lip(KIND.ASPHALT) * 1.3);
});
test('the purse: a storm of pieces is paid for the biggest first, so many tiles a building, and the rest cracks', () => {
  const S = ground(), b = {};
  for (let k = 0; k < 400; k++) { drop(S, fall(20 + (k % 20) * 40, 40, 2, 2, (k * 37 % 200) - 100, (k * 91 % 190) - 95), b); if (k % 4 === 0) S.pass(0.034); }
  S.pass(2);
  const n = weightStats();
  assert.ok(weightStats(b).paid > 60 && weightStats(b).paid <= 400, 'tiles ' + weightStats(b).paid); assert.equal(n.waiting, 0); assert.ok(n.refused > 0 && S.cracks.length > 5); assert.ok(n.deepest > 0.6);
  const P = ground(KIND.ASPHALT, { mobile: true }), p = {};
  for (let k = 0; k < 100; k++) { drop(P, fall(500, 40, 2, 2, (k * 37 % 200) - 100, (k * 91 % 190) - 95), p); P.pass(0.034); }
  assert.ok(weightStats(p).paid <= 16, 'phone ' + weightStats(p).paid);
});
test('slabs and rubble may not take all a building gets: its great pieces have the rest', () => {
  const S = ground(KIND.ASPHALT, { low: true }), b = {}, at = (k) => [(k * 37 % 200) - 100, (k * 91 % 190) - 95];
  for (let k = 0; k < 300; k++) { drop(S, fall(200, 40, 1, 1, ...at(k), { loose: true }), b); S.pass(0.2); }
  const loose = weightStats(b).paid; assert.ok(loose > 20 && loose <= 78, 'loose ' + loose);
  assert.ok(drop(S, fall(900, 40, 2, 2, 300, 300), b)); S.pass(); assert.ok(S.low(300, 300) > 0.5 && weightStats(b).paid > loose);
  resetWeight(); assert.equal(weightStats(b).paid, 0, 'a run begun anew has its purse again');
});
test('beside a wall that stands the street cracks and keeps its money; farther off it breaks', () => {
  const S = ground(), b = {}; S.G.walls = () => [[0, 0, 1, 0, 5, 5]];
  assert.equal(drop(S, fall(300, 40, 0.8, 0.8, 4.9, 0), b), false); S.pass(); assert.equal(weightStats(b).paid, 0); assert.equal(S.cracks.length, 1);
  assert.ok(drop(S, fall(300, 40, 0.8, 0.8, 12, 0), b)); S.pass(); assert.ok(S.low(12, 0) > 0.4);
  // (and when the house has gone, what comes down there finds whole ground)
  S.G.walls = () => []; assert.ok(drop(S, fall(300, 40, 0.8, 0.8, 4.9, 0), b)); S.pass(); assert.ok(S.low(4.9, 0) > 0.4);
});
test('a small hard blow breaks the plate it strikes, wherever that has its middle', () => {
  let least = 9; for (let k = 0; k < 120; k++) { const S = ground(), x = 100 + (k * 0.731) % 8, z = 100 + (k * 1.177) % 8; drop(S, { x, z, hw: 0.4, hd: 0.4, c: 1, s: 0, vx: 0, vz: 0, e: 3000 }); S.pass(0.4); let d = 0; for (let u = -1; u <= 1; u += 0.5) for (let v = -1; v <= 1; v += 0.5) d = Math.max(d, S.low(x + u, z + v)); least = Math.min(least, d); }
  assert.ok(least > 0.05, 'the least of them: ' + least);
});
test('a lot that sinks takes the dents in it down with it', () => {
  const S = ground(); drop(S, fall(300, 40, 2)); S.pass(); const own = S.low(0, 0);
  const sag = { x: 0, z: 0, x0: -12, x1: 12, z0: -12, z1: 12, depth: 1.5, at: () => [-1, 2, 0.3, 0] };
  assert.equal(sinkDents(sag), 1); S.field.stamp(sag, { later: true }); S.pass();
  assert.ok(Math.abs(S.low(0, 0) - own / 2 - 1) < 0.2 && S.low(0, 0) > 1.15, `${S.low(0, 0)} over ${own} / 2 + 1`); assert.ok(Math.abs(S.low(9, 9) - 1) < 0.15);
});
test('a great piece that comes to lie settles a little further, a light one does not', () => {
  const S = ground(); drop(S, fall(400, 30, 2.5)); S.pass(); const d = S.low(0, 0);
  assert.ok(comesToLie(S.G, fall(400, 0, 2.5), 400, null, S.t)); S.pass(1.5);
  assert.ok(S.low(0, 0) > d + 0.06 && S.low(0, 0) < d + 0.45, `${d} then ${S.low(0, 0)}`);
  assert.equal(comesToLie(S.G, fall(1, 0, 1.5, 1.5, 40), 1, null, S.t), false);
  assert.ok(bedOf(1000, 2, 2) > bedOf(100, 2, 2) && bedOf(1e9, 1, 1) <= 0.4);
});
test('the same fall leaves the same ground, and a clock set back starts the book anew', () => {
  const run = (S) => { for (let k = 0; k < 30; k++) { drop(S, fall(50 + k * 9, 30, 1 + (k % 4) * 0.5, 1.5, (k * 13 % 20) - 10, (k * 7 % 20) - 10, { vx: k % 7 })); S.pass(0.05); } S.pass(1); let h = 0; for (let x = -14; x < 14; x++) for (let z = -14; z < 14; z++) h += S.low(x, z); return h; };
  const a = run(ground()), b = run(ground()); assert.equal(a, b); assert.ok(a > 5);
  assert.ok(weightStats().spots > 0); const G = ground().G; tickWeight(G, 50); comesDown(G, fall(300, 30), null, 50); assert.equal(weightStats().spots, 1); tickWeight(G, 20); assert.equal(weightStats().spots, 0);
});
test('a collapse strikes the same street many times over: few tiles are put by for a replay, and it finds the street as it was', () => {
  const S = ground(), film = [], spots = []; for (let x = -9; x < 9; x += 1.5) for (let z = -9; z < 9; z += 1.5) spots.push([x, z]);
  const look = () => spots.map(([x, z]) => S.field.heightAt(x, z));
  for (let k = 0; k < 40; k++) { drop(S, fall(80 + k * 20, 30, 1.2, 1.2, (k * 13 % 15) - 7, (k * 7 % 15) - 7)); S.pass(0.1); if (k % 4 === 3) { S.pass(1.2); film.push([S.t, look()]); } }
  assert.ok(S.field.was.length < S.field.stamped * 0.6, `${S.field.was.length} put by of ${S.field.stamped} written`);
  for (const [t, was] of film.reverse()) { S.field.rewind(t); S.field.now = t; const is = look(); let worst = 0; is.forEach((h, k) => { worst = Math.max(worst, Math.abs(h - was[k])); }); assert.ok(worst < 1e-6, `at ${t} wrong by ${worst}`); }
});
test('nothing breaks it: no ground, no numbers, no name', () => {
  configureWeight(); resetWeight();
  assert.equal(comesDown(null, fall(300, 30), null, 1), false); assert.equal(crumb(null, 0, 0, 50, null, 1), false); assert.equal(comesToLie(null, fall(1, 1), 5, null, 1), false);
  const S = ground(); assert.equal(drop(S, fall(300, 30, 1, 1, NaN)), false); assert.equal(drop(S, fall(NaN, 30)), false); tickWeight(null, 3); tickWeight(S.G, 3);
});
test('the book: what fell near counts for a part, what fell far not at all', () => {
  const B = new Book(), o = {}; B.add(0, 0, 100); B.add(40, 40, 900);
  assert.equal(B.read(0, 0, 1, o).e, 100); assert.ok(B.read(2, 0, 1, o).e < 60); assert.equal(B.read(12, 0, 1, o).e, 0);
  for (let k = 0; k < 9000; k++) B.add(k * 3, 0, 1); assert.ok(B.at.size <= 3000);
});
