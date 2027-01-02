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

test('rooms in far rubble are not drawn: as far as those of a house that stands, a great piece\'s farther, and none flickers', () => {
  const piece = (r, x) => { const room = { visible: true, castShadow: false, userData: { stRooms: true }, geometry: { userData: {} } }, shell = { visible: true, castShadow: true, userData: {}, geometry: { userData: {} } }; return { r, body: { x, y: 0, z: 0 }, meshes: [shell, room], room, shell }; };
  const recs = [], cam = new THREE.PerspectiveCamera(60, 1.6, 0.5, 3000); cam.lookAt(1, 0, 0); cam.updateMatrixWorld();
  const env = { THREE, recs }, run = (load) => new Function('env', `const { THREE, recs } = env, _cullF = new THREE.Frustum(), _cullM = new THREE.Matrix4(), _cullS = new THREE.Sphere(), _cullC = new THREE.Vector3(), _stReplay = false, _structs = [{ meshes: [], W: 1, D: 1, H: 1, x: 0, z: 0 }], _stRecs = recs, _stLoad = ${load};
    ${fn('function _stShow(im, on) {')}
    ${fn('function _stCull(camera) {')}
    return _stCull;`)(env)(cam);
  const near = piece(3, 90), far = piece(3, 150), great = piece(20, 200), edge = piece(3, 127), from = piece(3, 127); recs.push(near, far, great, edge, from);
  edge.body.x = 110; run(0); edge.body.x = 127; // (it has been nearer, the other one comes from far off)
  from.room.visible = false; from.room.userData.kcSleep = true;
  run(0);
  assert.deepEqual(recs.map((p) => p.room.visible), [true, false, true, true, false]); assert.ok(recs.every((p) => p.shell.visible));
  assert.equal(far.room.userData.kcSleep, true); // (the tape takes it as there)
  run(1); assert.equal(near.room.visible, true); assert.equal(edge.room.visible, false); // (a machine that falls behind: 80 u)
  far.body.x = 60; run(1); assert.equal(far.room.visible, true);
});
