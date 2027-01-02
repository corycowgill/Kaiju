// The cracks that lie on the street (src/groundCracks.js), and what else lies flat on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const pen = new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const THREE = await import('three');
const { KIND } = await import('../src/groundField.js');
const { GroundCracks, addGroundCracks } = await import('../src/groundCracks.js');

const street = () => { const scene = new THREE.Scene(), C = new GroundCracks(scene, { w: 4, d: 4, x0: 0, z0: 0, kind: new Uint8Array(16).fill(KIND.ASPHALT) }); return { scene, C }; };
/** The squares in use: [x, z, half width, the share of its dust it lays, whole]. */
const squares = (C) => { const A = C.mesh.geometry.attributes, out = []; for (let i = 0; i < C.mesh.geometry.instanceCount; i++) if (A.aAt.getZ(i) > 0) out.push([A.aAt.getX(i), A.aAt.getY(i), A.aAt.getZ(i), A.aHow.getW(i), A.aHow.getZ(i) >= 2]); return out; };

test('one net of cracks to a place, the widest one', () => {
  const { scene, C } = street();
  for (let i = 0; i < 20; i++) addGroundCracks(scene, Math.sin(i) * 1.5, Math.cos(i * 1.7) * 1.5, 9);
  assert.equal(squares(C).length, 1);
  addGroundCracks(scene, 0, 0, 4); assert.equal(squares(C).length, 1, 'a small one inside it');
  addGroundCracks(scene, 0.5, 0, 12.5); assert.equal(squares(C).length, 1); assert.ok(squares(C)[0][2] > 10, 'the wider one in its stead');
  addGroundCracks(scene, 40, 0, 9); assert.equal(squares(C).length, 2, 'and one further on');
});
test('where squares lie over each other their dust does not add up to white', () => {
  const { C } = street(); let worst = 0;
  for (let i = 0; i < 12; i++) { C.star(i * 3.4, 0, 6); C.add(i * 3.4, 2, 2.4, 0, 1, i); }
  for (let x = 0; x < 40; x += 0.5) { let all = 1; for (const [a, b, r, share] of squares(C)) all *= 1 + 0.9 * share * Math.max(0, 1 - Math.hypot(a - x, b) / r); worst = Math.max(worst, all); }
  assert.ok(worst < 2.3, `${worst.toFixed(2)} times the asphalt's own`);
});
test('the stars never take the squares kept for the craters, nor the craters the stars\'', () => {
  const { C } = street();
  for (let i = 0; i < 9; i++) C.add(i * 50, 300, 3, 0, 1, i);
  for (let i = 0; i < 400; i++) C.star(i * 50, 0, 8);
  assert.equal(squares(C).filter((s) => !s[4]).length, 9);
  for (let i = 0; i < 400; i++) C.add(i * 50, 300, 3, 0, 1, i);
  const S = squares(C); assert.ok(S.filter((s) => s[4]).length > 90); assert.ok(S.length <= C.mesh.geometry.attributes.aAt.count);
  C.clear(); assert.equal(squares(C).length, 0); C.star(0, 0, 8); assert.equal(squares(C).length, 1);
});
test('what is painted on the street lies under the footprints and the cracks', () => {
  // (see-through paint is drawn in this order with them: groundPrints.js, groundCracks.js, -0.75)
  const src = readFileSync(new URL('../src/levels/streets.js', import.meta.url), 'utf8'), m = src.match(/for \(const \[g, color, order\] of \[(.*?)\]\) if/);
  assert.ok(m, 'the lanes and the crosswalks in streets.js');
  const orders = [...m[1].matchAll(/,\s*(-?[\d.]+)\]/g)].map((a) => +a[1]); assert.equal(orders.length, 3); assert.ok(orders.every((o) => o < -0.8), `${orders}`);
});
