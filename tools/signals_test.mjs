// Traffic signals (src/levels/signals.js): a mast for each way in, facing the traffic it stops, on its far right corner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// (the levels load their layouts as the game does: from the files here)
globalThis.window ??= globalThis; globalThis.location ??= { search: '?fest=0', href: 'http://localhost/', hostname: 'localhost' };
globalThis.fetch = async (u) => {
  const f = new URL('../' + String(u).replace(/^\.\//, '').split('?')[0], import.meta.url);
  if (!/\.json$/.test(f.pathname) || /_fest/.test(f.pathname) || !fs.existsSync(f)) return { ok: false, status: 404 };
  const t = fs.readFileSync(f, 'utf8'); return { ok: true, json: async () => JSON.parse(t), text: async () => t };
};
const S = await import('../src/levels/signals.js'), { LEVEL_KIT } = await import('../src/levels/chicago.js');
const buildRoadNet = new Function(fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').match(/export function buildRoadNet[\s\S]*?\n}\r?\n/)[0].replace('export ', '') + 'return buildRoadNet;')();

// a crossroads at the origin, streets 7 wide
const net = { nodes: [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].map(([x, z]) => ({ x, z, edges: [] })), edges: [] };
[[0, 1], [2, 0], [0, 3], [4, 0]].forEach(([a, b], i) => {
  const A = net.nodes[a], B = net.nodes[b];
  net.edges.push({ a, b, len: 20, dx: (B.x - A.x) / 20, dz: (B.z - A.z) / 20, laneOff: 7 / 4 }); A.edges.push(i); B.edges.push(i);
});
const on = (x, z, pad) => Math.abs(x) < 3.5 + pad || Math.abs(z) < 3.5 + pad;

test('a surveyed crossroads has a mast for each of its four ways in, one a corner', () => {
  const list = S.signalJunctions(net, [[0.5, 0.3]]);
  assert.equal(list.length, 1); assert.equal(list[0].ways.length, 4);
  const masts = list[0].ways.map((w) => ({ w, m: S.mastFor(net, list[0], w, on) }));
  assert.equal(new Set(masts.map(({ m }) => `${Math.sign(m.x)},${Math.sign(m.z)}`)).size, 4);
  for (const { w, m } of masts) {
    assert.ok(m.x * w.dx + m.z * w.dz > 3.5, 'past the crossing');
    assert.ok(m.x * -w.dz + m.z * w.dx > 3.5, 'on the right of its traffic');
    assert.ok(Math.abs(Math.sin(m.ry) + w.dx) + Math.abs(Math.cos(m.ry) + w.dz) < 1e-9, 'its lenses look back at them');
  }
});
test('no lights where the survey has none', () => assert.equal(S.signalJunctions(net, [[40, 40]]).length, 0));
test('the two ways are never both let go', () => {
  for (let t = 0; t < S.CYCLE; t += 0.1) assert.ok(S.lightAt(t, true) === 'red' || S.lightAt(t, false) === 'red');
});

// ---- the other cities: their junctions found in the streets as they are drawn ----
const road = (width, ...points) => ({ width, points, name: 'w' + width });
const cross = [road(7, [-30, 0], [30, 0]), road(5, [0, -30], [0, 30])];
test('a crossing is found where the drawn streets meet, though they share no point', () => {
  const { list, lost } = S.crossings(cross, [[1.2, 0.8], [-1.5, 1]]);
  assert.equal(list.length, 1); assert.equal(lost.length, 0); assert.equal(list[0].ways.length, 4);
  assert.deepEqual(list[0].ways.map((w) => w.across === (Math.abs(w.dx) > 0.5)), [true, true, true, true]);
  assert.deepEqual([...new Set(list[0].ways.map((w) => +w.row.toFixed(1)))].sort(), [2.5, 3.5], 'the far kerb of the street across');
});
test('a slanted grid has its two phases, and a street keeps its own from one junction to the next', () => {
  const turn = (a) => ([x, z]) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  for (let deg = 0; deg < 180; deg += 5) {
    const t = turn(deg * Math.PI / 180), R = [road(7, [-60, 0], [60, 0]), road(5, [-20, -30], [-20, 30]), road(5, [20, -30], [20, 30])].map((r) => ({ ...r, points: r.points.map(t) }));
    const { list } = S.crossings(R, [t([-20, 0]), t([20, 0])]);
    assert.equal(list.length, 2, deg + ' degrees');
    const main = list.map((j) => j.ways.filter((w) => w.half === 3.5).map((w) => w.across)).flat(), side = list.map((j) => j.ways.filter((w) => w.half === 2.5).map((w) => w.across)).flat();
    assert.equal(new Set(main).size, 1, deg + ' degrees'); assert.equal(new Set(side).size, 1); assert.notEqual(main[0], side[0]);
  }
});
test('no lights at a bend, under a freeway, or where the builder will not have them; and one more where he will', () => {
  const why = (roads, points, o) => S.crossings(roads, points, o).lost.map((l) => l[2]).join();
  assert.match(why([road(7, [-30, 0], [0, 0]), road(7, [0, 0], [0, 30])], [[0, 0]]), /bend/);
  assert.match(why([cross[0], { ...cross[1], expressway: true }], [[0, 0]]), /freeway/);
  assert.equal(why(cross, [[0, 0]], { drop: [[1, 1, 3]] }), 'refused');
  assert.equal(S.crossings(cross, [], {}).list.length, 0); assert.equal(S.crossings(cross, [[1, 1]]).list.length, 1);
});
test('a divided street is one junction, with one mast for each way it is driven', () => {
  const R = [road(4, [-30, -2.2], [30, -2.2]), road(4, [-30, 2.2], [30, 2.2]), road(7, [0, -30], [0, 30])];
  const { nodes, list } = S.crossings(R, [[0, -2.2], [0, 2.2]]);
  assert.equal(list.length, 1); assert.equal(list[0].ways.filter((w) => !w.across).length, 2);
  const onR = LEVEL_KIT.roadIndex(R, 0, 2);
  for (const w of list[0].ways.filter((w) => !w.across)) assert.ok(S.mastFor({ nodes }, list[0], w, onR).z * w.dz > 4, 'past both carriageways');
});
test('the cars are told: stop lines before the crossing, on the edges driven up to it as well', () => {
  const net = buildRoadNet([road(7, [-30, 0], [-6, 0], [30, 0]), road(5, [0, -30], [0, 30])], 0.3), { list } = S.crossings(cross, [[0, 0]]);
  assert.equal(S.driveTo(net, list), 4); assert.equal(net.signals.queue, true);
  const at = (n) => net.nodes.findIndex((q) => Math.hypot(q.x - n[0], q.z - n[1]) < 0.5), bend = at([-6, 0]), edge = net.edges.find((e) => (e.a === bend || e.b === bend) && (e.a === at([-30, 0]) || e.b === at([-30, 0])));
  assert.ok(bend >= 0 && edge, 'the street is two edges in the net');
  const l = edge.lights[bend]; assert.ok(l && l.across, 'the light is seen from the edge before'); assert.ok(l.line > edge.len, 'and its line is beyond that edge');
});
// (the cars' own driving, out of src/city.js)
const driven = (() => {
  const city = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), cut = (from, to) => { const i = city.indexOf(from), j = city.indexOf(to, i); assert.ok(i > 0 && j > i, from); return city.slice(i, j); };
  return new Function('lightAt', `const ROAD_Y = 0.27; ${cut('/** The ways into short ends', 'const _carTemplates = [];')} ${cut('/** An edge of the net at random', 'const _tfF =')}
    class Car { constructor(net, o) { Object.assign(this, { net, edge: 0, from: 0, lane: 0.1, len: 1, speed: 5, cruise: 5, _rides: 0.1, root: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0 } } }, o); if (o._occEdge === undefined) this._occupy(this.edge); }
    ${cut('  /** Move this car to edge ei', '  update(dt, world, kaijuPos')} } return { Car };`)(S.lightAt);
})();
test('cars wait behind one another at a light, and nobody waits for a car that is not driven', () => {
  const { Car } = driven;
  const street = () => ({ nodes: [{ x: 0, z: 0, edges: [0] }, { x: 20, z: 0, edges: [0, 1] }, { x: 40, z: 0, edges: [1] }], signals: { time: 9, queue: true }, edges: [{ a: 0, b: 1, len: 20, dx: 1, dz: 0, laneOff: 1.75, lights: { 1: { across: false, line: 15 } } }, { a: 1, b: 2, len: 20, dx: 1, dz: 0, laneOff: 1.75 }], _occ: new Map([[0, []], [1, []]]) });
  const put = (net, o) => new Car(net, o);
  const run = (net, cars, s) => { for (let t = 0; t < s; t += 0.05) for (const c of cars) { c._follow(0.05); c.t += c.speed * 0.05; } };
  let net = street(), first = put(net, { t: 5, lane: 0.05 }), second = put(net, { t: 1, lane: 0.15 }); // (red at 9 s; one lane, not one number)
  run(net, [first, second], 12); assert.ok(first.t + 0.5 < 15.3 && first.t > 14, 'at the line: ' + first.t); assert.ok(first.t - second.t > 1.2, 'behind it: ' + (first.t - second.t));
  net.signals.time = 2; run(net, [first, second], 2); assert.ok(second.t > 15, 'they go on green');
  net = street(); net.edges[0].lights = null; put(net, { t: 10 }); const c = put(net, { t: 1 }); // (the first was put there and never driven: what the shaders are warmed with)
  run(net, [c], 3); assert.ok(c.t > 12, 'the street is not shut behind it');
  net = street(); net.edges[0].lights = null; net.edges[0].on = { 0: 1 }; const far = put(net, { edge: 1, from: 1, t: 1, speed: 0, cruise: 0, }), d = put(net, { t: 12 });
  run(net, [far, d], 6); assert.ok(d.t < 20.2, 'it sees who waits over the end of its edge: ' + d.t);
});
test('nobody drives into those who wait just over a junction, nor past the line because of them', () => {
  const city = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), method = (n) => city.match(new RegExp(`\\n  ${n}\\([^)]*\\) \\{\\n[\\s\\S]*?\\n  \\}\\n`))[0], line = (n) => city.match(new RegExp(`\\nconst ${n} = .*\\n`))[0];
  const Car = new Function('lightAt', `${['_lanes', '_laneNo', '_mayUse', '_open', '_roomIn'].map(line).join('')} return class { constructor(net, o) { Object.assign(this, { net, edge: 0, from: 0, lane: 0.1, len: 1, speed: 5, cruise: 5, _occEdge: 0 }, o); } _occupy() {} ${['_follow', '_waysOn', '_roomOut', '_keepClear'].map(method).join('')} };`)(S.lightAt);
  // (one way: a street of 20, then a piece of 2.4 between two crossings, with a car standing in it; a second street off the junction runs up to it)
  const net = { oneWay: true, keepClear: true, signals: { time: 2, queue: true }, nodes: [{ edges: [0] }, { edges: [0, 1, 2] }, { edges: [1] }, { edges: [2] }], edges: [{ a: 0, b: 1, len: 20 }, { a: 1, b: 2, len: 2.4 }, { a: 3, b: 1, len: 9 }].map((e) => ({ ...e, way: 1, dx: 1, dz: 0, laneOff: 1 })), _occ: new Map([[0, []], [1, []], [2, []]]) };
  const put = (o) => { const c = new Car(net, o); net._occ.get(c.edge).push(c); return c; }, stood = put({ edge: 1, from: 1, t: 0.8, speed: 0, cruise: 0, _occEdge: 1 }), c = put({ t: 14 });
  const run = (s) => { for (let t = 0; t < s; t += 0.05) for (const q of [stood, c]) { q._follow(0.05); q._keepClear(0.05); q.t += q.speed * 0.05; } };
  run(6); assert.ok(c.t < 19.6 && c.t > 18.5, 'before the junction: ' + c.t);
  stood.t = 2; run(1.5); assert.ok(c.t > 20, 'on again when there is room: ' + c.t);
  net.edges[0].lights = { 1: { across: true, line: 15 } }; net.signals.time = 2; const a = put({ t: 14.6, speed: 0, cruise: 0 }), b = put({ t: 11.5, len: 2.4, speed: 6 }); // (its light is red; who is ahead stands over the line)
  assert.equal(S.lightAt(2, true), 'red'); for (let t = 0; t < 3; t += 0.05) { a._follow(0.05); b._follow(0.05); b.t += b.speed * 0.05; }
  assert.ok(b.t + 1.2 < 14.6 - 0.5 + 0.1, 'not into it: ' + b.t);
});
test('San Francisco: a one-way street that stops short of where it goes on is joined to it, one that leads nowhere is shut, one off the map leads back in', async () => {
  const { mendWays, openWays } = await import('../src/levels/sfStreets.js'), way = (points, name = '') => ({ points, width: 6, net: { way: 1, name } }), two = (points) => ({ points, width: 6, net: { name: '' } });
  const ring = [two([[0, 0], [40, 0]]), two([[40, 0], [40, 40]]), two([[40, 40], [0, 40]]), two([[0, 40], [0, 0]])], list = mendWays([...ring, way([[0, 0], [10, 10]], 'E'), way([[12, 12.4], [40, 40]], 'E'), way([[40, 0], [55, 0]]), way([[40, 40], [100, 40]]), way([[100, 20], [40, 0]])]);
  assert.equal(list.length, 10, 'one link'); assert.deepEqual(list[9].points, [[10, 10], [12, 12.4]]); assert.equal(list[9].net.way, 1);
  const net = buildRoadNet(list, 0.3); assert.equal(openWays(net, (x) => x > 90), 1, 'the blind one'); const blind = net.edges.find((e) => net.nodes[e.b].x === 55); assert.equal(blind.shut, 1);
  assert.equal(net.nodes.filter((n) => n.leaves).length, 1); assert.deepEqual(net.gates.map(([k]) => net.nodes[net.edges[k].a].z), [20]);
});
test('a car waits at the mouth of a full street, and a ring of full streets does not stand for ever', () => {
  // one street into two that go on: the left one is full to its mouth. Who means to go there stays before it, and nobody stands in another
  const roads = [road(7, [-20, 0], [0, 0]), road(7, [0, 0], [20, 0])], net = buildRoadNet(roads, 0.3); S.driveTo(net, []); net._occ = new Map();
  const { Car } = driven, tail = [0.4, 1.8, 3.2].map((t) => new Car(net, { edge: 1, from: 1, t, speed: 0, cruise: 0 })), come = [18, 16, 13, 9].map((t) => new Car(net, { t })), all = [...tail, ...come], at = (c) => (c.edge === 0 ? c.t - 20 : c.t);
  for (let t = 0; t < 7; t += 0.05) for (const c of all) c._updateNet(0.05);
  const x = all.map(at).sort((a, b) => a - b); for (let i = 1; i < x.length; i++) assert.ok(x[i] - x[i - 1] > 0.9, 'in one another: ' + x.map((v) => v.toFixed(2)).join(' '));
  // a square of one-way streets, every one full: they get round it
  const P = [[0, 0], [8, 0], [8, 8], [0, 8]], ring = buildRoadNet(P.map((p, i) => ({ width: 3, way: 1, points: [p, P[(i + 1) % 4]] })), 0.3); S.driveTo(ring, []); ring._occ = new Map();
  for (const e of ring.edges) e.on = undefined; // (as at corners with more streets)
  const cars = []; ring.edges.forEach((e, edge) => { for (let t = 0.5; t < 7.6; t += 1.3) cars.push(new Car(ring, { edge, from: e.a, t, speed: 0, _rides: cars.length / 24 })); });
  let gone = 0; for (let t = 0; t < 60; t += 0.05) for (const c of cars) { const was = c.edge; c._updateNet(0.05); if (c.edge !== was) gone++; }
  assert.ok(gone > 24, 'round the corners: ' + gone);
});
test('no car turns into a stub it could only turn round in', () => {
  const net = buildRoadNet([road(7, [-20, 0], [0, 0]), road(7, [0, 0], [20, 0]), road(7, [0, 0], [0, 4])], 0.3); S.driveTo(net, []); net._occ = new Map();
  for (let i = 0; i < 60; i++) { const c = new driven.Car(net, { t: 10 }); assert.equal(c._ahead(), 1); }
});
test('a post: its lenses to +Z, its second head to -X, every face turned outwards', () => {
  const c = { pole: [0, 0], head: [1, 0], red: [2, 0], amber: [3, 0], green: [4, 0] };
  for (const two of [false, true]) {
    const g = S.postGeometry({ c, two }), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index.array, looks = new Set();
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => [P.getX(I[i + k]), P.getY(I[i + k]), P.getZ(I[i + k])]), u = b.map((v, k) => v - a[k]), v = d.map((q, k) => q - a[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(n[0] * N.getX(I[i]) + n[1] * N.getY(I[i]) + n[2] * N.getZ(I[i]) > 0);
      if (Math.floor(U.getX(I[i]) * 16) >= 2) looks.add([N.getX(I[i]), N.getY(I[i]), N.getZ(I[i])].map(Math.round).join());
    }
    assert.deepEqual([...looks].map((l) => l.replace('-0', '0')).sort(), two ? ['-1,0,0', '0,0,1'] : ['0,0,1']);
    assert.ok(I.length / 3 < 200, 'light: ' + I.length / 3);
  }
});

// [the level's file, its loader, points the survey has, the junctions they must find]
for (const [city, load, points, least] of [['dc', 'loadDcLayout', 476, 280], ['nyc', 'loadNycLayout', 951, 700], ['seattle', 'loadSeattleLayout', 457, 350], ['sf', 'loadSfLayout', 585, 435]]) test(`${city}: the survey's lights are at its junctions, a mast for each way in, and the cars know them`, async () => {
  const L = await (await import(`../src/levels/${city}.js`))[load](), B = L.bounds;
  assert.ok(L.signals.length >= points, L.signals.length + ' points');
  for (const [x, z] of L.signals) assert.ok(x > B.minX - 1 && x < B.maxX + 1 && z > B.minZ - 1 && z < B.maxZ + 1, 'in the city');
  const { nodes, list, lost } = S.crossings(L.roads, L.signals), on = LEVEL_KIT.roadIndex(L.roads, 0, 2);
  assert.ok(list.length >= least, list.length + ' junctions'); assert.ok(lost.length < points * 0.13, lost.length + ' points without one');
  const net = buildRoadNet(L.netRoads.filter((r) => r.points.length > 1), 0.3), lines = S.driveTo(net, list); assert.ok(lines > list.length * 1.7, lines + ' stop lines');
  let ways = 0, none = 0, right = 0;
  for (const j of list) {
    assert.ok(j.ways.some((w) => w.across) && j.ways.some((w) => !w.across), 'both phases');
    for (const w of j.ways) {
      const m = S.mastFor({ nodes }, j, w, on, () => true, 5); ways++; if (!m) { none++; continue; }
      assert.ok(!on(m.x, m.z, -1), `in the road: ${m.x}, ${m.z}`);
      if (m.corner === 'far right') right++;
      assert.ok(Math.abs(Math.sin(m.ry) + w.dx) + Math.abs(Math.cos(m.ry) + w.dz) < 1e-6, 'its lenses look back at them');
    }
  }
  assert.ok(none < ways * 0.01, none + ' ways without a place'); assert.ok(right > ways * 0.9, 'most on the far right corner');
  for (const e of net.edges) for (const k in e.lights || {}) for (let l = e.lights[k], was = -1; l; was = l.line, l = l.next) assert.ok(l.line > was, 'the nearest first');
});
test('every city that has the survey asks for its lights through cityLights, and loads them with its layout', () => {
  for (const c of ['dc', 'nyc', 'seattle', 'sf']) {
    const s = fs.readFileSync(new URL(`../src/levels/${c}.js`, import.meta.url), 'utf8');
    assert.ok(s.includes(`./assets/levels/${c}_signals.json`)); assert.match(s, /cityLights\(\{/); assert.equal(s.includes('streets.signal('), false);
  }
});
