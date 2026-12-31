import test from 'node:test';
import assert from 'node:assert/strict';
import { BURN, BURN_SHARE, wrapAngle, turnBeam, createContacts } from '../src/beamSweep.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('a beam turns the short way round, no faster than its weight lets it, and stops on the aim', () => {
  const way = { yaw: 3, pitch: 0 }, want = { yaw: -3, pitch: 0 }; // (0.28 rad apart, across the seam)
  near(wrapAngle(-6), Math.PI * 2 - 6);
  const went = turnBeam(way, want, 1 / 60);
  near(went, BURN.turn / 60);
  assert.ok(way.yaw > 3 || way.yaw < -3, `turned the long way: ${way.yaw}`);
  for (let i = 0; i < 60; i++) turnBeam(way, want, 1 / 60);
  near(way.yaw, -3); near(way.pitch, 0);
  assert.equal(turnBeam(way, want, 1 / 60), 0);
  assert.equal(turnBeam({ yaw: 0, pitch: 0 }, { yaw: 1, pitch: 0 }, 0), 0);
});

test('a kaiju that spins round drags its beam after it: it is never left coming out of the back of its neck for long', () => {
  const run = (hz, sec) => { const way = { yaw: 0, pitch: 0 }; for (let i = 0; i < hz * sec; i++) turnBeam(way, { yaw: 3, pitch: 0 }, 1 / hz); return 3 - way.yaw; };
  assert.ok(run(60, 0.25) < 1, `still ${run(60, 0.25)} rad behind after a quarter of a second`);
  near(run(30, 0.2), run(144, 0.2), 0.12); // (and about as far along at any frame rate)
});

test('what a beam comes across is hit once at its touch, and then burns for as long as it stays there', () => {
  const S = BURN_SHARE.beam.run, c = createContacts(S), a = {}, b = {};
  c.opened(a);
  assert.equal(c.under(b, 0.01), 0, 'the next one waits its turn');
  c.pass(BURN.gap);
  assert.equal(c.first(b), true);
  assert.equal(c.under(b, 0.01), S.touch);
  assert.equal(c.first(b), false);
  let more = 0; for (let i = 0; i < 60; i++) { c.pass(0.01); more += c.under(b, 0.01); }
  near(more, 0.6 * S.burn, 1e-6);
  const unit = {}; assert.equal(c.under(unit, 0.01, true), S.touch, 'a unit does not wait');
});

test('a sweep bites into as many buildings at 30 frames a second as at 144', () => {
  const bitten = (hz) => { const c = createContacts(BURN_SHARE.beam.run); let n = 0; for (let i = 0; i < Math.round(BURN.sec * hz); i++) { c.pass(1 / hz); if (c.under({}, 1 / hz) > 0) n++; } return n; };
  assert.ok(Math.abs(bitten(30) - bitten(144)) <= 2, `${bitten(30)} and ${bitten(144)}`);
  assert.ok(bitten(60) >= 5 && bitten(60) <= 9, String(bitten(60)));
});

test('in a run each thing takes less than the whole shot; elsewhere a beam held on one thing does what it always did', () => {
  for (const kind of ['beam', 'breath']) {
    const sec = kind === 'beam' ? BURN.sec : BURN.hold, held = (s) => s.open + s.burn * sec;
    assert.ok(held(BURN_SHARE[kind].run) < 1, `${kind}: ${held(BURN_SHARE[kind].run)}`);
    near(held(BURN_SHARE[kind].else), 1, 0.1);
    for (const s of Object.values(BURN_SHARE[kind])) assert.ok(s.touch < s.open);
  }
});
