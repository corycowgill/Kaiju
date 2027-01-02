// What flies off struck ground (src/groundClods.js) is of the ground's own colour, and what was thrown comes down on the
// ground as it lies: in a crater on its floor (src/grit.js).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { KIND } = await import('../src/groundField.js');
const { thrownUp, thrownAt, clodsAt } = await import('../src/groundClods.js');
const { emitGrit, tickGrit, gritCount, resetGrit } = await import('../src/grit.js');
const { standOn } = await import('../src/groundStand.js');

const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, light = (hex) => { const c = rgb(hex); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; };

test('each ground throws up its own: brown clods and green sods off a lawn, pale sand, no colour of its own off a street', () => {
  for (const k of [KIND.LOT, KIND.ASPHALT, KIND.PAVING]) { const F = thrownUp(k); assert.equal(F.soft, false); assert.equal(F.dust, null, 'a street keeps the dust it has'); assert.equal(F.sod, null); }
  const lawn = thrownUp(KIND.GRASS), [r, g, b] = rgb(lawn.bit), sod = rgb(lawn.sod); assert.ok(lawn.soft); assert.ok(r > g && g > b, 'earth is brown'); assert.ok(sod[1] >= sod[0] && sod[1] > sod[2], 'grass is green');
  assert.equal(thrownUp(KIND.SOIL).sod, null);
  assert.ok(light(thrownUp(KIND.SAND).dust) > 2 * light(lawn.dust), 'sand flies paler than damp earth'); assert.notEqual(thrownUp(KIND.BRICK).dust, null);
  assert.ok(light(thrownUp(KIND.GRASS, true).dust) > light(lawn.dust), 'snow in it');
  for (const k of [KIND.DECK, KIND.HOLLOW, KIND.WATER, -1, undefined]) assert.equal(thrownUp(k), null);
});
test('a world without ground throws nothing', () => {
  for (const w of [{}, { ground: null }, { ground: {} }, { ground: 1 }]) assert.equal(thrownAt(w, 0, 0), null);
  const world = { scene: new THREE.Scene(), ground: null }; resetGrit();
  assert.equal(clodsAt(world, { x: 0, z: 0, yaw: 0, L: 8, W: 5 }, KIND.ASPHALT).soft, false); assert.equal(gritCount(), 0);
  clodsAt(world, { x: 0, z: 0, yaw: 0, L: 8, W: 5 }, KIND.GRASS); assert.ok(gritCount() >= 8 && gritCount() <= 14, `${gritCount()}`); resetGrit();
});
test('shards over a crater come to rest on its floor, beside it on the street, and ask for the height only a few times', () => {
  const scene = new THREE.Scene(), hole = (x, z) => (Math.hypot(x, z) < 12 ? -2 : 0); let asked = 0, now = 1;
  const field = { count: 1, version: 0, at: new Map(), heightAt: hole };
  standOn({ world: { time: 0 }, field, heightAt: (x, z) => { asked++; return hole(x, z); } });
  try {
    resetGrit(); tickGrit(now); emitGrit(scene, { x: 0, y: 1, z: 0 }, 200, { spread: 2, speed: [0.5, 2], up: [2, 9], size: [0.2, 0.3], life: 30 }); emitGrit(scene, { x: 60, y: 1, z: 0 }, 50, { spread: 2, speed: [0.5, 2], up: [2, 9], size: [0.2, 0.3], life: 30 });
    for (let i = 0; i < 400; i++) tickGrit(now += 1 / 60);
    const im = scene.children[0], p = new THREE.Vector3(), M = new THREE.Matrix4(); let low = 0;
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); p.setFromMatrixPosition(M); const h = hole(p.x, p.z); assert.ok(Math.abs(p.y - h) < 0.1, `${p.y} over ${h}`); if (h < 0) low++; }
    assert.equal(im.count, 250); assert.ok(low > 150); assert.ok(asked < 250 * 8, `${asked} looks`);
    const was = asked; for (let i = 0; i < 60; i++) tickGrit(now += 1 / 60); assert.equal(asked, was, 'what lies does not ask');
    // (and the paper out of torn rooms)
    resetGrit(); emitGrit(scene, { x: 0, y: 3, z: 0 }, 40, { bits: true }); for (let i = 0; i < 280; i++) tickGrit(now += 1 / 60);
    const bits = scene.children[1]; let down = 0; for (let i = 0; i < bits.count; i++) { bits.getMatrixAt(i, M); p.setFromMatrixPosition(M); assert.ok(p.y > hole(p.x, p.z) - 0.05); if (p.y < -1.5) down++; } assert.ok(down > 0);
  } finally { standOn(null); resetGrit(); }
});
