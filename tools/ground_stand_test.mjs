// What stands on the ground when that is broken under it again and again (src/propFall.js on src/groundStand.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GroundField, KIND, bowl } from '../src/groundField.js';
import { standOn, tickStand, groundY } from '../src/groundStand.js';
import { resetFallingProps, addFallingProp, fellProps, tickFallingProps, fallingPropCount } from '../src/propFall.js';

/** A street 60 u long with lamps (they tip), benches (stamped flat) and kiosks (they drop), and a clock. */
function street() {
  const field = new GroundField({ tiles: 400, surface: { at: () => KIND.ASPHALT, clear: () => 30 } }), world = { time: 1, field };
  const ground = { field, world, heightAt: (x, z) => { field.now = world.time; return field.heightAt(x, z); } };
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 400); let n = 0;
  resetFallingProps(world); standOn(ground);
  for (let x = -28; x <= 28; x += 4) for (let z = -12; z <= 12; z += 4) {
    const [h, long] = [[4, 0.5], [0.8, 2], [3, 6]][n % 3];
    im.setMatrixAt(n, new THREE.Matrix4().makeTranslation(x, 0, z)); addFallingProp(x, z, h, long, [{ ims: [im], i: n++ }]);
  }
  const step = (s) => { for (let t = 0; t < s; t += 1 / 60) { world.time += 1 / 60; field.now = world.time; field.run(1000); tickStand(1 / 60); tickFallingProps(1 / 60); } };
  const blow = (x, z, r, depth) => { field.now = world.time; field.stamp(bowl({ x, z, r, depth, seed: 1 + n++ % 90 }), { t: world.time }); };
  const sound = () => { const M = new THREE.Matrix4(); for (let i = 0; i < 105; i++) { im.getMatrixAt(i, M); for (const v of M.elements) assert.ok(Number.isFinite(v)); } };
  return { world, field, im, step, blow, sound };
}

test('a lamp that sinks with its pavement and then loses its foot goes over once, and the game goes on', () => {
  const S = street();
  // (first a dent that only tilts it, and while it still settles a hole it falls into: it stood in the list of moving things twice)
  for (let k = 0; k < 40; k++) { const x = -24 + (k * 7) % 48, z = -8 + (k * 5) % 16; S.blow(x, z, 5, 0.4); S.step(0.05); S.blow(x + 1, z, 6, 2); S.step(0.12); }
  S.step(4); S.sound();
  assert.ok(fallingPropCount() < 105);
});

test('felled by a blow while it sinks, and the city made whole while things still move: nothing is posed without its own place', () => {
  const S = street();
  for (let k = 0; k < 12; k++) { S.blow(-20 + k * 3.5, (k % 3) * 4 - 4, 6, 1.4); S.step(0.04); fellProps(-20 + k * 3.5, 0, 7); S.step(0.04); }
  S.blow(20, 8, 5, 0.4); S.step(0.05);
  S.field.clear(); S.step(2); S.sound();
  const M = new THREE.Matrix4(); let up = 0; for (let i = 0; i < 105; i++) { S.im.getMatrixAt(i, M); if (Math.abs(M.elements[13]) < 1e-3 && M.elements[5] > 0.999) up++; }
  assert.ok(up > 10); // (what was not felled stands on the street as it was built)
  assert.equal(groundY(20, 8), 0);
});
