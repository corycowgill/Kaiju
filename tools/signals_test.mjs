// Traffic signals (src/levels/signals.js): a mast for each way in, facing the traffic it stops, on its far right corner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/levels/signals.js', import.meta.url), 'utf8').replace("import * as THREE from 'three';", 'const THREE = {};');
const S = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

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
