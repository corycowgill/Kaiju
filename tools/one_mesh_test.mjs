// What stands in one shared mesh (levels/oneMesh.js) comes out of it when it is pulled up whole, and when it falls: once, and all of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { OneMesh } from '../src/levels/oneMesh.js';

// (the two functions as they stand in city.js, which itself wants a browser)
const city = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), fn = (head) => city.slice(city.indexOf(head), city.indexOf('\n}\n', city.indexOf(head)) + 3).replace('export ', '');
const freed = [], nearestStatue = new Function('THREE', '_GLB_MARKER', '_zeroMatrix', '_chunkWorld', '_G', fn('export function nearestStatue(') + fn('function _uproot(') + 'return nearestStatue;')(THREE, {}, new THREE.Matrix4(), null, { freed: (b) => freed.push(b.id) });

const make = () => {
  const scene = new THREE.Scene(), one = new OneMesh(new THREE.MeshStandardMaterial()), fell = [];
  const all = [0, 10, 20].map((x, i) => ({ x, z: 3, w: 2, d: 2, h: 2, id: i, uproot: { label: 'BRONZE', power: 0.8 }, collapse() { fell.push(i); this.destroyed = true; } }));
  for (const b of all) one.add(b, new THREE.BoxGeometry(1 + b.id, 2, 1), b.x, b.z, 0.5);
  const mesh = one.build(scene), drawn = () => { const I = mesh.geometry.index.array; let n = 0; for (let i = 0; i < I.length; i += 3) if (I[i] || I[i + 1] || I[i + 2]) n++; return n; };
  return { scene, all, fell, drawn, world: { buildingGrid: { forEachNear: (x, z, r, f) => all.forEach(f) } } };
};
test('a sculpture pulled up leaves its place and is in the hand', () => {
  const { scene, all, world, drawn } = make(), before = drawn(), st = nearestStatue(world, 11, 3, 4);
  assert.equal(st.x, 10); const g = st.take(); let n = 0; g.traverse((m) => { if (m.isMesh) { n += m.geometry.index.count / 3; const at = new THREE.Vector3().setFromMatrixPosition(m.matrix); assert.ok(at.length() < 1.01, 'about its own middle'); } });
  assert.equal(n, 12); assert.equal(drawn(), before - 12); assert.equal(scene.children.length, 1); assert.ok(all[1].destroyed); assert.equal(st.take(), null);
  assert.deepEqual(freed, [1]); // (...and the ground is told that its lot no longer holds)
});
test('...and one that falls has a mesh of its own, once', () => {
  const { scene, all, fell, drawn } = make(), before = drawn(); all[2].collapse(null); all[2].collapse(null);
  assert.deepEqual(fell, [2, 2]); assert.equal(scene.children.length, 2); assert.equal(drawn(), before - 12); assert.ok(all[2].customMesh.isMesh);
});
