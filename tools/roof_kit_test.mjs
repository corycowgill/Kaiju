// src/roofKit.js: what stands on the roofs and hangs on the walls. No page: the picture's canvas is a stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 100 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { dressBuildings, _testing } = await import('../src/roofKit.js');
const { KINDS, STYLES, geomsOf } = _testing;

test('every model has whole normals, and its picture inside the sheet', () => {
  for (const kind of Object.keys(KINDS)) for (const [twin, g] of Object.entries(geomsOf(kind))) {
    const n = g.attributes.normal, uv = g.attributes.uv, p = g.attributes.position;
    assert.ok(p.count > 0, kind);
    // (a normal of no length is a pixel that is no number, and the glow spreads it over the whole screen)
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-4, `${kind} ${twin}: normal ${i}`);
    for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1, `${kind} ${twin}: uv ${i}`);
    for (const v of p.array) assert.ok(Number.isFinite(v), kind);
  }
});

const box = (w, h, d) => { const s = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.y = h / 2; s.add(m); return s; };
function city(level = 'nyc', seed = 1, n = 6) {
  const scene = new THREE.Scene(), hooks = [], tpl = box(1, 1, 1), jobs = [];
  for (let i = 0; i < n; i++) {
    const b = { x: i * 40, z: 0, w: 10, d: 8, h: 7, _glbSlots: [], destroyed: false };
    jobs.push({ b, url: 'box', scene: tpl, m: new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d)) });
  }
  const out = dressBuildings(scene, jobs, { level, rngFor: (b) => { let s = seed * 7919 + b.x + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }, open: () => true, onCamera: (_, fn) => hooks.push(fn), canon() {}, ownVAO: (g) => g });
  return { scene, jobs, out, hooks, items: jobs.map((j) => j.b._glbSlots.flatMap((s) => s.im.items.filter((i) => i.drawn))) };
}

test('things stand on the roof or against a wall, a bounded number of them, in every city', () => {
  for (const level of Object.keys(STYLES)) {
    const { jobs, items } = city(level);
    assert.ok(items.flat().length > 12, level);
    jobs.forEach(({ b }, i) => {
      assert.ok(b._glbSlots.length <= 1, 'one slot, however many things'); assert.ok(items[i].length <= 20);
      for (const it of items[i]) {
        const p = new THREE.Vector3().setFromMatrixPosition(it.matrix), dx = Math.abs(p.x - b.x), dz = Math.abs(p.z - b.z);
        if (Math.abs(p.y - b.h) < 0.05) assert.ok(dx < b.w / 2 && dz < b.d / 2, `${it.im.name} is off the roof`);
        else assert.ok(p.y < b.h && (Math.abs(dx - b.w / 2) < 0.05 || Math.abs(dz - b.d / 2) < 0.05), `${it.im.name} is on no wall`);
      }
    });
  }
});

test('the same city is dressed the same way for every player', () => {
  const all = () => city().items.flat().map((i) => i.im.name + i.matrix.elements.map((v) => v.toFixed(4)).join()).join('|');
  assert.equal(all(), all());
});

test('a building has them as one mesh of its own: hidden, moved and put back like any other', () => {
  const { jobs, items } = city(), s = jobs[0].b._glbSlots[0], kit = s.im, m = new THREE.Matrix4(), read = (it) => { it.im.getMatrixAt(it.idx, m); return m.elements.slice(); };
  const were = kit.items.map(read);
  const g = kit.geometry, bb = g.boundingBox;
  assert.equal(g.index.count, items[0].reduce((a, i) => a + i.im.geometry.index.count, 0));
  assert.ok(bb.max.y > 7 && bb.min.x > -7 && bb.max.x < 7, 'in place, as it stands in the world');
  assert.equal(kit.geometry, g); kit.release(); assert.notEqual(kit.geometry, g, 'let go, and made again when asked');
  kit.setMatrixAt(0, new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001)); kit.instanceMatrix.needsUpdate = true;
  for (const it of kit.items) { const e = read(it); assert.ok(Math.hypot(e[0], e[1], e[2]) === 0, 'hidden, its boxes further off too'); }
  kit.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 3, 0)); kit.instanceMatrix.needsUpdate = true;
  kit.items.forEach((it, i) => assert.ok(Math.abs(read(it)[13] - were[i][13] - 3) < 1e-4, 'lifted'));
  kit.setMatrixAt(0, new THREE.Matrix4()); kit.instanceMatrix.needsUpdate = true;
  kit.items.forEach((it, i) => read(it).forEach((v, k) => assert.ok(Math.abs(v - were[i][k]) < 1e-4)));
});

test('near the camera the models, further off boxes, and nothing past that', () => {
  const { out, hooks } = city(), g = out.groups[0], cam = new THREE.Object3D(), look = (d) => { cam.position.set(g.c.x, g.c.y + g.r + d, g.c.z); cam.updateMatrixWorld(); for (const h of hooks) h(cam); return [g.near.visible, g.far.visible]; };
  assert.deepEqual(look(10), [true, false]); assert.deepEqual(look(200), [false, true]); assert.deepEqual(look(900), [false, false]); assert.deepEqual(look(10), [true, false]);
});
