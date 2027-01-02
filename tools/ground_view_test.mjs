// The broken ground's tiles as they are handed to the card (src/groundView.js): what is out of the picture is not drawn into it.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { GroundField, KIND, TILE, bowl } = await import('../src/groundField.js');
const { GroundView } = await import('../src/groundView.js');

const F = new GroundField({ tiles: 1024, surface: { at: () => KIND.ASPHALT, clear: () => 99 } });
let seed = 7; const rnd = (a, b) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let k = 0; k < 60; k++) { F.now += 0.5; F.stamp(bowl({ x: rnd(-90, 90), z: rnd(-90, 90), r: rnd(2, 7), depth: rnd(0.15, 1.6), seed: k + 1 })); F.run(1000); }
const V = new GroundView(F); V.world = { time: F.now + 10 };
const card = { capabilities: { isWebGL2: true }, copyTextureToTexture() {} }, cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 3000), fr = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere();
/** From a place, looking one way along the street: the tiles of the main picture, those the shadow map gets, those of each that the eye can see. */
const look = (x, z, a, up = 24) => {
  cam.position.set(x, up, z); cam.lookAt(x + Math.cos(a) * 45, up / 2, z + Math.sin(a) * 45); cam.updateMatrixWorld(); V.frame(card, cam);
  fr.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const A = V.near.geometry.attributes.aTile.array, seen = (p) => { ball.center.set(F.tx[p] * TILE + 4, (F.lo[p] + F.hi[p]) / 2, F.tz[p] * TILE + 4); ball.radius = TILE * 0.75 + (F.hi[p] - F.lo[p]) / 2 + 1; return fr.intersectsSphere(ball); };
  const list = (n) => Array.from({ length: n }, (_, i) => A[i * 4 + 2]);
  return { seen, main: list(V.near.geometry.instanceCount), cast: list(V.casting), slots: Array.from({ length: V.casting }, (_, i) => A[i * 4 + 3]) };
};
const near = (p, r) => Math.hypot(F.tx[p] * TILE + 4 - cam.position.x, F.tz[p] * TILE + 4 - cam.position.z) < r;
const tiles = Array.from({ length: F.top }, (_, p) => p).filter((p) => F.used[p]);

test('no tile behind the camera is drawn into the picture, and none that is in it is missing', () => {
  let out = 0;
  for (let k = 0; k < 120; k++) {
    const L = look(rnd(-80, 80), rnd(-80, 80), rnd(0, 6.283)), main = new Set(L.main);
    assert.ok(L.main.every(L.seen)); assert.equal(main.size, L.main.length);
    for (const p of tiles) if (near(p, 79) && L.seen(p)) assert.ok(main.has(p));
    out += L.cast.length - L.main.length;
  }
  assert.ok(out / 120 > 10, `${out / 120} tiles a picture are there for their shadow`);
});

test('the shadow map still gets what stands out of the picture, if it stands up at all', () => {
  for (let k = 0; k < 60; k++) {
    const L = look(rnd(-80, 80), rnd(-80, 80), rnd(0, 6.283)), cast = new Set(L.cast), g = V.near.geometry; assert.equal(cast.size, L.cast.length);
    for (const p of tiles) if (near(p, 59)) assert.equal(cast.has(p), L.seen(p) || F.hi[p] - F.lo[p] > 0.3);
    // (a seen tile too far off to cast says so in its last number, which the shadow map's shader asks)
    for (let i = 0; i < L.main.length; i++) assert.equal(L.slots[i] + 1, near(L.main[i], 60) ? 0 : 0.25);
    // (and as many as that are sent to the card, and drawn by the one pass and not by the other)
    assert.equal(g.attributes.aTile.updateRanges[0].count, L.cast.length * 4);
    V.near.onBeforeShadow(); assert.equal(g.instanceCount, L.cast.length); V.near.onAfterShadow(); assert.equal(g.instanceCount, L.main.length);
  }
});

test('with every broken tile behind the camera their shadows are still cast', () => {
  const L = look(128, 0, 0); // (past the last of them, looking away)
  assert.equal(L.main.length, 0); assert.ok(L.cast.length > 0); assert.equal(V.near.visible, true);
});

test('a block the camera looks away from keeps its picture of the street', () => {
  const asked = new Set(); V.bake = { slotOf: (x, z) => { asked.add(x + ' ' + z); return 5; } };
  const L = look(0, 0, 1); V.bake = null;
  assert.ok(L.cast.length > L.main.length); for (const p of L.cast) assert.ok(asked.has(F.tx[p] * TILE + ' ' + F.tz[p] * TILE));
  assert.ok(L.slots.every((s) => Math.floor(s) === 5));
});
