// The chase camera between buildings (src/chaseCamera.js): where the rig puts it in the open, never in a
// wall and never behind one, up over the kaiju when a tower stands at its back, and no jerks on the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildingGrid } from '../src/buildingGrid.js';
import { createChaseCamera } from '../src/chaseCamera.js';

const DT = 1 / 60, TALL = 32;
const box = (x, z, w, d, h, extra = {}) => ({ x, z, w, d, h, destroyed: false, ...extra });
const gridOf = (list) => { const g = new BuildingGrid(60); for (const b of list) g.add(b); return g; };
const arm = (yaw, vx = 0, vz = 0) => ({ sin: Math.sin(yaw), cos: Math.cos(yaw), back: 39.95, up: -2, side: 12, vx, vz, girth: 13, crown: 9 });
const pivot = (x, z) => ({ x, y: TALL * 0.72, z });
const inside = (b, p, g = 0) => {
  const rx = p.x - b.x, rz = p.z - b.z, o = b.obb, lx = o ? rx * o.c - rz * o.s : rx, lz = o ? rx * o.s + rz * o.c : rz;
  return p.y < b.h + g && Math.abs(lx) < (o ? o.hw : b.w / 2) + g && Math.abs(lz) < (o ? o.hd : b.d / 2) + g;
};
const seen = (list, a, p) => { for (let i = 0; i <= 200; i++) { const t = i / 200, q = { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t, z: a.z + (p.z - a.z) * t }; if (list.some((b) => inside(b, q))) return false; } return true; };
/** The game's own frame: plan, follow with a lag, settle. */
function rig(list) {
  const grid = gridOf(list), cam = createChaseCamera(), to = { x: 0, y: 0, z: 0 }, at = { x: 0, y: 0, z: 0 };
  let on = false;
  return { cam, at, to, step(p, o) {
    cam.solve(grid, p, o, DT, to);
    const a = on ? 1 - Math.pow(0.82, 1) : 1; on = true;
    for (const k of ['x', 'y', 'z']) at[k] += (to[k] - at[k]) * a;
    cam.settle(p, at);
    return at;
  } };
}

test('in the open the camera stands exactly where its rig puts it', () => {
  const r = rig([box(0, 200, 40, 40, 80)]), p = pivot(0, 0);
  for (let i = 0; i < 30; i++) r.step(p, arm(0));
  assert.ok(Math.abs(r.at.x + 12) < 1e-6 && Math.abs(r.at.y - (p.y - 2)) < 1e-6 && Math.abs(r.at.z + 39.95) < 1e-6, JSON.stringify(r.at));
  assert.equal(r.cam.raised, 0);
});

test('with its back to a tower the kaiju is seen from above, never from inside the tower', () => {
  for (const gap of [8.2, 12, 18, 26]) for (const turned of [false, true]) {
    const c = Math.cos(0.5), s = Math.sin(0.5);
    const tower = turned ? box(0, -gap - 30, 60, 60, 120, { obb: { hw: 24, hd: 24, c, s } }) : box(0, -gap - 20, 60, 40, 120);
    const list = [tower], r = rig(list), p = pivot(0, 0);
    for (let i = 0; i < 200; i++) { const a = r.step(p, arm(0)); assert.ok(!inside(tower, a, 0.5), `inside, gap ${gap}`); }
    assert.ok(seen(list, p, r.at), `hidden, gap ${gap}`);
    assert.ok(Math.hypot(r.at.x - p.x, r.at.y - p.y, r.at.z - p.z) > 18, `room round the body, gap ${gap}`);
    const was = { ...r.at };
    for (let i = 0; i < 120; i++) r.step(p, arm(0));
    assert.ok(Math.hypot(r.at.x - was.x, r.at.y - was.y, r.at.z - was.z) < 0.05, 'it comes to rest');
  }
});

test('against the box of a tower whose wall is not there the camera does not end inside the kaiju', () => {
  // (Seattle's Rainier Square Tower narrows upward: the body stands 2 u from its box, 8 u from what is built)
  const c = Math.cos(0.5), s = Math.sin(0.5);
  for (const gap of [1.9, 3.6, 6]) for (const yaw of [0, 0.6, -0.9, 2]) for (const turned of [false, true]) {
    const list = [turned ? box(-s * -(gap + 12), -c * (gap + 12), 40, 40, 60, { obb: { hw: 12, hd: 12, c, s: -s } }) : box(0, -gap - 12, 24, 24, 60)], r = rig(list), p = pivot(0, 0);
    for (let i = 0; i < 200; i++) r.step(p, { ...arm(yaw), body: 8.1 });
    assert.ok(Math.hypot(r.at.x - p.x, r.at.y - p.y, r.at.z - p.z) > 16, `room round the body, gap ${gap}, yaw ${yaw}: ${JSON.stringify(r.at)}`);
  }
});

test('turning round in front of a tower the camera goes over the kaiju and not through it', () => {
  for (const gap of [8.2, 10, 14]) for (const way of [1, -1]) {
    const tower = box(0, gap + 15, 60, 30, 90), grid = gridOf([tower]), cam = createChaseCamera(), to = { x: 0, y: 0, z: 0 }, at = { x: 0, y: 0, z: 0 }, p = pivot(0, 0);
    let on = false, jump = 0;
    for (let i = 0; i < 220; i++) {
      const o = { ...arm(way * Math.PI * Math.min(1, Math.max(0, (i - 60) / 36))), body: 8.1 }, was = { ...at };
      cam.solve(grid, p, o, DT, to);
      for (const k of ['x', 'y', 'z']) at[k] += (to[k] - at[k]) * (on ? 0.18 : 1);
      cam.settle(p, at, 18);
      if (on) jump = Math.max(jump, Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z));
      on = true;
      assert.ok(Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) > 17.9, `through the body, gap ${gap}, frame ${i}`);
      assert.ok(!inside(tower, at, 0.5), `in the tower, gap ${gap}, frame ${i}`);
    }
    assert.ok(jump < 9, `it moves on without a jump: ${jump.toFixed(1)}`);
  }
});

test('walking and running down a street of towers: always in sight, no jerks, no nodding at the gaps', () => {
  // two rows of towers with side streets between them, set back 12 u
  const list = [];
  for (let k = -3; k < 12; k++) for (const side of [-1, 1]) if ((k + side) % 4) list.push(box(side * 27, k * 26, 30, 20, 40 + ((k * 7 + 21) % 5) * 15));
  for (const speed of [26, 46]) {
    const r = rig(list);
    let prev = null, worst = 0, turns = 0, dir = 0, last = 0;
    for (let i = 0; i < 300; i++) {
      const p = pivot(Math.sin(i / 40) * 3, i * speed * DT), a = r.step(p, arm(0, 0, speed)), rel = { x: a.x - p.x, y: a.y - p.y, z: a.z - p.z };
      assert.ok(!list.some((b) => inside(b, a, 0.5)), `inside at ${i}`);
      assert.ok(seen(list, p, a), `hidden at ${i}`);
      if (prev) worst = Math.max(worst, Math.hypot(rel.x - prev.x, rel.y - prev.y, rel.z - prev.z));
      prev = rel;
      const d = r.cam.raised - last; last = r.cam.raised;
      if (Math.abs(d) > 1e-3 && Math.sign(d) !== dir) { if (dir) turns++; dir = Math.sign(d); }
    }
    assert.ok(worst < 3.5, `a step of ${worst.toFixed(1)} u in one frame at ${speed} u/s`);
    assert.ok(turns <= 3, `nods ${turns} times`);
  }
});

test('leaning out while a beam burns: only where the houses leave room, and never a cut, a raised or a swung boom for it', () => {
  // (the rig's boom, leaned out by f: 11 u further to the side and 7 u up, as game.js does it)
  const leaned = (yaw, f) => { const t = (-2 + 7 * f) / 40, d = 40 / Math.sqrt(1 + t * t); return { ...arm(yaw), back: d, up: t * d, side: 12 + 11 * f, body: 8.1 }; };
  const p = pivot(0, 0); let full = 0, none = 0;
  // (a house to the right behind it, nearer and nearer: facing +z the right shoulder is at -x)
  for (let edge = -60; edge <= -13; edge += 1) {
    const list = [box(edge - 20, -20, 40, 60, 90)], grid = gridOf(list), r = rig(list);
    for (let i = 0; i < 40; i++) r.step(p, leaned(0, 0));
    if (r.cam.state.raiseTo > 0 || r.cam.state.sideTo < 0 || r.cam.state.dist < 41) continue; // (no room for the plain boom either)
    let k = 0, near = 1e9, top = 0;
    for (let i = 0; i < 200; i++) {
      let room = 0; if (i < 90) for (let f = 0.25; f <= 1; f += 0.25) { if (!r.cam.room(grid, p, leaned(0, f))) break; room = f; }
      k += (room - k) * (1 - Math.exp(-DT / (i < 90 ? 0.11 : 0.5))); top = Math.max(top, k);
      const at = r.step(p, leaned(0, k)); near = Math.min(near, Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z));
      assert.equal(r.cam.raised, 0, `raised with a house at ${edge}`); assert.equal(r.cam.state.sideTo, 1, `swung over with a house at ${edge}`);
    }
    assert.ok(near > 39, `cut to ${near} with a house at ${edge}`);
    if (top > 0.95) full++; else if (top < 0.05) none++;
  }
  assert.ok(full > 10 && none > 0, `all the way out at ${full} places, not at all at ${none}`);
  // up over the roofs already: it stays there
  const back = rig([box(0, -28, 60, 30, 120)]), g = gridOf([box(0, -28, 60, 30, 120)]);
  for (let i = 0; i < 90; i++) back.step(p, leaned(0, 0));
  assert.ok(back.cam.raised > 0); assert.equal(back.cam.room(g, p, leaned(0, 0.25)), false);
});

test('bridges, fences and low kiosks do not move it; what has fallen is not there', () => {
  const r = rig([box(0, -20, 80, 8, 60, { isBridge: true }), box(0, -14, 60, 2, 9, { isFence: true }), box(5, -22, 6, 6, 2.5), box(0, -30, 60, 20, 90, { destroyed: true })]);
  for (let i = 0; i < 10; i++) r.step(pivot(0, 0), arm(0));
  assert.equal(r.cam.raised, 0);
  assert.ok(Math.abs(r.at.z + 39.95) < 1e-6);
});
