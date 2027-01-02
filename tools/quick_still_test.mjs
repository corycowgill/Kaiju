// The scene's two lists (src/renderPerf.js quickStill): what may move, what may be seen. They must never differ from what a
// look at every child would give, whatever comes, goes, is hidden or is put in by another way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { quickStill } from '../src/renderPerf.js';

test('the lists kept of a scene are those a look at all of it gives', () => {
  const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; const lamp = new THREE.Object3D(); scene.add(lamp); quickStill(scene);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, hidden = new Set(), all = [lamp], out = [];
  const check = (n) => {
    scene.updateMatrixWorld(); const seen = scene.children.filter((o) => !hidden.has(o)); scene.rest.sift(true);
    assert.deepEqual(new Set(scene.children), new Set(seen), 'step ' + n); assert.equal(scene.children.length, seen.length, 'none twice, step ' + n); scene.rest.sift(false);
    for (const o of scene.children) if (o.matrixWorldAutoUpdate) assert.equal(o.matrixWorld.elements[12], o.position.x, 'moved, step ' + n);
  };
  for (let n = 0; n < 1500; n++) {
    const r = rnd(), o = all[Math.floor(rnd() * all.length)], there = o && o.parent === scene;
    if (r < 0.35) { const m = new THREE.Object3D(); if (rnd() < 0.5) m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; scene.add(m); all.push(m); }
    else if (r < 0.5 && there) { scene.remove(o); hidden.delete(o); out.push(o); }
    else if (r < 0.6 && out.length) { const q = out.pop(); if (!q.parent) scene.add(q); }
    else if (r < 0.75 && there) { scene.rest.hide(o); hidden.add(o); }
    else if (r < 0.88 && hidden.size) { const q = [...hidden][Math.floor(rnd() * hidden.size)]; scene.rest.show(q); hidden.delete(q); }
    else if (r < 0.9) { const gone = new Set(scene.children.filter(() => rnd() < 0.05)); scene.children = scene.children.filter((c) => !gone.has(c)); for (const c of gone) { c.parent = null; hidden.delete(c); } }
    else if (r < 0.93) { const a = scene.children[Math.floor(rnd() * scene.children.length)], b = new THREE.Object3D(); if (a) { // (as a replay does it: straight into the list)
      scene.userData.replay = true; scene.children.splice(scene.children.indexOf(a), 1); a.parent = null; hidden.delete(a); scene.children.splice(0, 0, b); b.parent = scene; all.push(b); check(n); scene.userData.replay = false; } }
    if (there && o.matrixWorldAutoUpdate) o.position.x = rnd() * 100;
    if (rnd() < 0.6) check(n);
  }
  check('last');
  const late = new THREE.Object3D(); scene.rest.sift(true); scene.add(late); assert.ok(scene.children.includes(late) && scene.children.length >= all.filter((o) => o.parent === scene).length, 'what comes in the middle of a picture is not lost');
});

test('what sleeps is in no picture and no shadow until it is woken, and the shadow pass asks only what can cast', () => {
  const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; quickStill(scene);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, all = [], dozing = new Set(), away = new Set(); let kept = 0, asked = 0;
  for (let n = 0; n < 3000; n++) {
    const r = rnd(), o = all[Math.floor(rnd() * all.length)], there = o && o.parent === scene;
    if (r < 0.3 || !o) { const k = rnd(), m = k < 0.7 ? new THREE.Mesh() : new THREE.Group(); m.castShadow = k < 0.2; if (k > 0.65) m.add(new THREE.Mesh()); scene.add(m); all.push(m); }
    else if (r < 0.45 && there) { scene.remove(o); dozing.delete(o); away.delete(o); }
    else if (r < 0.55 && !o.parent) scene.add(o);
    else if (r < 0.7 && there) { scene.rest.sleep(o); dozing.add(o); }
    else if (r < 0.85) { const q = [...dozing][0]; if (q) { scene.rest.wake(q); dozing.delete(q); } }
    else if (r < 0.9 && there) { scene.rest.hide(o); away.add(o); } else if (r < 0.95 && o) { scene.rest.show(o); away.delete(o); }
    scene.userData.replay = rnd() < 0.2; scene.updateMatrixWorld(); const full = scene.children;
    scene.rest.sift(true); const seen = full.filter((c) => !away.has(c) && (scene.userData.replay || !dozing.has(c)));
    assert.equal(scene.children.length, seen.length, 'none twice, step ' + n); assert.deepEqual(new Set(scene.children), new Set(seen), 'step ' + n);
    scene.rest.shade(); const cast = scene.children; assert.equal(scene.children, full, 'only the one look'); // (the walk of the shadow pass, and then everything again)
    assert.equal(new Set(cast).size, cast.length); for (const c of full) if ((c.castShadow || !c.isMesh || c.children.length) && (scene.userData.replay || !dozing.has(c))) assert.ok(cast.includes(c), 'casts, step ' + n);
    if (!scene.userData.replay) { kept += cast.length; asked += full.length; }
  }
  assert.ok(kept < asked * 0.6, `${kept} of ${asked}`);
  // (told to cast only after it came: within fifteen passes)
  const late = new THREE.Mesh(); scene.add(late); scene.userData.replay = false; scene.updateMatrixWorld(); scene.updateMatrixWorld(); late.castShadow = true; let n = 0;
  for (; n < 20; n++) { scene.rest.shade(); if (scene.children.includes(late)) break; } assert.ok(n < 15, 'after ' + n);
});
