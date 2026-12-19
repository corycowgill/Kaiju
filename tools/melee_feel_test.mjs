// SMASH feel: the combo chain, swing direction, hit-stop budget, hit reactions, score popups
// and the swing clips (src/meleeCombo.js, src/meleeAnims.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COMBO, CHAIN_WINDOW, createCombo, attackKind, targetClass, impactMaterial, isArmored,
  createHitStopBudget, createHitReact, createPopSlots } from '../src/meleeCombo.js';
import { MELEE_DEFS, MELEE_CLIPS, FALLBACK, playMeleeSwing } from '../src/meleeAnims.js';
import { buildRig, bakeClip } from '../src/wrestling/animRig.js';
import { SETTINGS } from '../src/settings.js';

const DT = 1 / 60;
/** Run the combo for `sec` with the button as held(t) says; -> [{ t, type, index }] */
function run(combo, sec, held) {
  const out = [];
  for (let t = 0; t < sec; t += DT) for (const e of combo.update(DT, held(t))) out.push({ t: +t.toFixed(3), type: e.type, index: e.index, id: e.step.id });
  return out;
}

test('holding SMASH chains hit 1, hit 2 and the finisher, then starts over', () => {
  const ev = run(createCombo(), 4.2, () => true);
  const starts = ev.filter((e) => e.type === 'start'), hits = ev.filter((e) => e.type === 'contact');
  assert.deepEqual(starts.slice(0, 6).map((e) => e.index), [0, 1, 2, 0, 1, 2]);
  assert.deepEqual(hits.slice(0, 6).map((e) => e.id), ['light1', 'light2', 'finisher', 'light1', 'light2', 'finisher']);
  // each blow lands its wind-up after it starts, and the next starts when the last one's time is up
  for (let i = 0; i < 6; i++) assert.ok(Math.abs(hits[i].t - starts[i].t - COMBO[i % 3].windup) < 2.5 * DT, `windup ${i}`);
  const cycle = COMBO.reduce((n, s) => n + s.total, 0);
  assert.ok(Math.abs(starts[3].t - starts[0].t - cycle) < 4 * DT, `cycle ${starts[3].t - starts[0].t}`);
});

test('the chain deals about what the old single swing did, and the first blows are the old blow', () => {
  const cycle = COMBO.reduce((n, s) => n + s.total, 0), dmg = COMBO.reduce((n, s) => n + s.dmg, 0);
  const old = 1 / 0.6, now = dmg / cycle;
  assert.ok(now > old * 0.95 && now < old * 1.2, `dps x${(now / old).toFixed(2)}`);
  // with the hit-stops of a chain that connects, in real time
  const real = dmg / (cycle + COMBO.reduce((n, s) => n + s.stop, 0));
  assert.ok(real > old * 0.95 && real < old * 1.1, `real dps x${(real / old).toFixed(2)}`);
  assert.equal(COMBO[0].dmg, 1); assert.equal(COMBO[1].dmg, 1);
  assert.ok(COMBO[2].dmg > 1.5 && COMBO[2].radius > COMBO[0].radius && COMBO[2].reach > COMBO[0].reach && COMBO[2].total > 2 * COMBO[0].total);
  const rage = COMBO.reduce((n, s) => n + s.rage, 0) / cycle;
  assert.ok(rage > 4 / 0.6 * 0.9 && rage < 4 / 0.6 * 1.15, `rage ${rage}`);
});

test('one tap is one blow; taps in time continue the chain; waiting resets it', () => {
  const tapAt = (times) => (t) => times.some((s) => t >= s && t < s + 0.05);
  let ev = run(createCombo(), 2, tapAt([0]));
  assert.deepEqual(ev.filter((e) => e.type !== 'reset').map((e) => e.type + e.index), ['start0', 'contact0']);
  assert.ok(ev.some((e) => e.type === 'reset'), 'the chain lapses');
  // a tap during the first swing is kept and thrown the moment it is over; a third makes the finisher
  ev = run(createCombo(), 3, tapAt([0, 0.2, 0.7]));
  assert.deepEqual(ev.filter((e) => e.type === 'start').map((e) => e.index), [0, 1, 2]);
  const s = ev.filter((e) => e.type === 'start');
  assert.ok(Math.abs(s[1].t - COMBO[0].total) < 3 * DT, 'buffered tap starts as hit 1 ends');
  // a tap inside the window after a blow continues; one after it starts over
  const late = COMBO[0].total + CHAIN_WINDOW;
  ev = run(createCombo(), 3, tapAt([0, late - 0.1]));
  assert.deepEqual(ev.filter((e) => e.type === 'start').map((e) => e.index), [0, 1]);
  ev = run(createCombo(), 3, tapAt([0, late + 0.15]));
  assert.deepEqual(ev.filter((e) => e.type === 'start').map((e) => e.index), [0, 0]);
});

test('the chain stands still in a hit-stop and can be held off or reset', () => {
  const c = createCombo();
  c.update(DT, true);
  for (let i = 0; i < 100; i++) assert.equal(c.update(0, true).length, 0);          // frozen frames: nothing lands
  assert.ok(c.swinging && c.cooldown > COMBO[0].total - 0.05);
  c.reset();
  assert.equal(c.update(DT, true, false).length, 0);                                 // (canStart false: a press is dropped)
  assert.equal(c.swinging, false);
  c.queue();
  assert.deepEqual(c.update(DT, false).map((e) => e.type), ['start']);               // a scripted press
});

test('swing direction: up at aircraft, down at what is underfoot, punches at tall things', () => {
  assert.equal(attackKind({ air: true, target: 'low' }), 'air');
  assert.equal(attackKind({ target: 'low', buildingH: 90 }), 'low');
  assert.equal(attackKind({ target: 'tall', small: true }), 'mid');
  assert.equal(attackKind({ small: true }), 'low');
  assert.equal(attackKind({ buildingH: 6, headH: 22 }), 'low');
  assert.equal(attackKind({ buildingH: 60, headH: 22 }), 'mid');
  assert.equal(attackKind({ buildingH: 60, headH: 22, small: true }), 'mid');
  assert.equal(attackKind({}), 'mid');
  assert.deepEqual(['heli', 'jet', 'tank', 'soldier', 'artillery', 'mech', 'boss', 'rival', 'something_new'].map(targetClass),
    ['air', 'air', 'low', 'low', 'low', 'tall', 'tall', 'tall', 'low']);
});

test('impact sound by what was hit: armour rings, then aircraft, masonry, soft', () => {
  assert.equal(impactMaterial({ armored: 1, soft: 3, structure: 2 }), 'armor');
  assert.equal(impactMaterial({ air: 1, structure: 2 }), 'air');
  assert.equal(impactMaterial({ structure: 1, soft: 4 }), 'structure');
  assert.equal(impactMaterial({ soft: 1 }), 'soft');
  assert.equal(impactMaterial({}), null);
  assert.ok(isArmored({ type: 'tank' }) && isArmored({ type: 'boss' }) && isArmored({ type: 'x', armored: true }));
  assert.ok(!isArmored({ type: 'soldier' }) && !isArmored({ type: 'rival' }) && !isArmored(null));
});

test('hit-stop budget: simultaneous blows share a freeze, freezes cannot chain into a stall', () => {
  const b = createHitStopBudget();
  // ten things hit in one frame: one freeze, the longest asked for
  let until = 0;
  for (const ms of [50, 50, 90, 60, 50, 50, 50, 50, 50, 50]) { const g = b.request(ms, 1000, until); if (g) until = Math.max(until, 1000 + g); }
  assert.equal(until, 1090);
  // extended again and again while it runs: it still ends 140 ms after it began
  for (let now = 1010; now < until; now += 16) { const g = b.request(90, now, until); if (g) until = Math.max(until, now + g); }
  assert.ok(until <= 1140, `ended ${until}`);
  // nothing new until the gap has passed
  assert.equal(b.request(60, until + 30, 0), 0);
  assert.equal(b.request(60, until + 80, 0), 60);
  // a blow every frame for five seconds: no more than a fifth of any second is frozen
  const c = createHitStopBudget();
  let frozenUntil = 0, frozen = 0;
  const per = new Array(6).fill(0);
  for (let now = 0; now < 5000; now += 16) {
    if (now < frozenUntil) { frozen += 16; per[Math.floor(now / 1000)] += 16; }
    const g = c.request(90, now, frozenUntil);
    if (g) frozenUntil = Math.max(frozenUntil, now + g);
  }
  assert.ok(frozen / 5000 < 0.24, `frozen ${frozen} ms of 5000`);
  for (const ms of per) assert.ok(ms <= 260, `a second with ${ms} ms frozen`);
  // too small to see is not granted at all; zero and negatives ask for nothing
  assert.equal(createHitStopBudget().request(10, 0, 0), 0);
  assert.equal(createHitStopBudget().request(0, 0, 0), 0);
  // a long request is cut to the longest single freeze
  assert.equal(createHitStopBudget().request(900, 0, 0), 140);
});

test('hit reaction: a flinch leans away from the shot and settles; fire cannot rock it for ever', () => {
  const r = createHitReact();
  assert.equal(r.hit(0.001, 0, 1), null, 'chip damage: nothing');
  assert.equal(r.hit(0.02, 0, 1), 'flinch');                       // shot from the front
  let minZ = 0;
  for (let i = 0; i < 30; i++) { r.update(DT); minZ = Math.min(minZ, r.tiltZ); }
  assert.ok(minZ < -0.03 && minZ > -0.2, `leans back ${minZ}`);    // head goes away from the source
  assert.ok(Math.abs(r.tiltX) < 1e-6);
  assert.equal(r.moveScale, 1, 'a flinch does not slow the kaiju');
  for (let i = 0; i < 120; i++) r.update(DT);
  assert.equal(r.active, false); assert.equal(r.tiltZ, 0);
  // from the left (+x): the head goes right (-x)
  r.reset(); r.hit(0.02, 1, 0);
  for (let i = 0; i < 8; i++) r.update(DT);
  assert.ok(r.tiltX < -0.02 && Math.abs(r.tiltZ) < 1e-6);
  // ten seconds of chip fire that never adds up to a burst: bounded lean, no stagger, never slowed
  r.reset();
  let peak = 0, staggers = 0;
  for (let i = 0; i < 600; i++) {
    if (i % 12 === 0 && r.hit(0.008, 0.3, 1) === 'stagger') staggers++;
    r.update(DT); peak = Math.max(peak, Math.hypot(r.tiltX, r.tiltZ));
    assert.equal(r.moveScale, 1);
  }
  assert.equal(staggers, 0);
  assert.ok(peak < 0.12, `peak lean under chip fire ${peak}`);
});

test('hit reaction: a heavy hit staggers briefly, and not again straight away', () => {
  const r = createHitReact();
  assert.equal(r.hit(0.06, 0, -1), 'stagger');                     // artillery from behind
  let peak = 0, slowed = 0;
  for (let i = 0; i < 120; i++) { r.update(DT); peak = Math.max(peak, r.tiltZ); if (r.moveScale < 0.99) slowed += DT; }
  assert.ok(peak > 0.12 && peak <= 0.26 + 1e-9, `pitches forward ${peak}`);
  assert.ok(slowed > 0.3 && slowed < 0.5, `slowed for ${slowed}`);
  // heavy fire: at most one stagger per cooldown, and control is never gone for long
  r.reset();
  let staggers = 0, slow = 0;
  for (let i = 0; i < 600; i++) {
    if (i % 20 === 0 && r.hit(0.07, 0, 1) === 'stagger') staggers++;
    r.update(DT); if (r.moveScale < 0.99) slow += DT;
    assert.ok(Math.hypot(r.tiltX, r.tiltZ) <= 0.26 + 1e-9);
  }
  assert.ok(staggers >= 3 && staggers <= 5, `staggers in 10 s: ${staggers}`);
  assert.ok(slow / 10 < 0.2, `slowed ${slow} s of 10`);
  // a burst of ordinary hits adds up to one
  r.reset();
  const kinds = [];
  for (let i = 0; i < 5; i++) { kinds.push(r.hit(0.03, 0, 1)); r.update(0.05); }
  assert.ok(kinds.includes('stagger') && kinds[0] === 'flinch', kinds.join());
  // a frozen frame (hit-stop) changes nothing
  const z = r.tiltZ; r.update(0); assert.equal(r.tiltZ, z);
});

test('score popups: capped, merged when close together, small change not shown', () => {
  const p = createPopSlots();
  assert.equal(p.add(35, 100, 100, 0), null);
  const a = p.add(250, 400, 300, 0);
  assert.deepEqual([a.value, a.merged], [250, false]);
  const b = p.add(500, 430, 310, 200);                             // beside it, a moment later: one number
  assert.deepEqual([b.slot, b.value, b.merged], [a.slot, 750, true]);
  const c = p.add(100, 900, 300, 250);                             // elsewhere: its own
  assert.ok(c.slot !== a.slot && !c.merged);
  const used = new Set();
  for (let i = 0; i < 40; i++) used.add(p.add(100, (i * 197) % 1200, (i * 131) % 700, 300 + i).slot);
  assert.ok(used.size <= 4, 'never more than four live');
  assert.equal(p.slots.length, 4);
  const late = p.add(100, 400, 300, 5000);                         // long after: not merged into a dead one
  assert.equal(late.merged, false); assert.equal(late.value, 100);
});

// ---- the clips ----
// A stand-in for the shared biped rig: the bones animRig needs, in a T-pose
function fakeRest() {
  const names = [], parent = [], wp = [], wq = [], index = {};
  const add = (name, par, x, y, z) => { index[name] = names.length; names.push(name); parent.push(par === null ? -1 : index[par]); wp.push(new THREE.Vector3(x, y, z)); wq.push(new THREE.Quaternion()); };
  add('Hips', null, 0, 14, 0); add('Spine02', 'Hips', 0, 16, 0); add('Spine01', 'Spine02', 0, 19, 0); add('Spine', 'Spine01', 0, 22, 0);
  add('neck', 'Spine', 0, 25, 0); add('Head', 'neck', 0, 27, 0);
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    add(side + 'Shoulder', 'Spine', s * 2, 24, 0); add(side + 'Arm', side + 'Shoulder', s * 4, 24, 0);
    add(side + 'ForeArm', side + 'Arm', s * 9, 24, 0.2); add(side + 'Hand', side + 'ForeArm', s * 13, 24, 0);
    add(side + 'UpLeg', 'Hips', s * 3, 13, 0); add(side + 'Leg', side + 'UpLeg', s * 3, 7, 0.4);
    add(side + 'Foot', side + 'Leg', s * 3, 1, 0); add(side + 'ToeBase', side + 'Foot', s * 3, 0.3, 2);
  }
  return { names, parent, wp, wq, index, bones: names.map((name) => ({ name })), unit: 1, origin: new THREE.Vector3(), lp: [], lq: [] };
}

test('every direction has three swings whose contact frame is the combo\'s wind-up', () => {
  for (const kind of ['mid', 'air', 'low']) {
    assert.equal(MELEE_CLIPS[kind].length, COMBO.length);
    assert.equal(FALLBACK[kind].length, COMBO.length);
    MELEE_CLIPS[kind].forEach((key, i) => {
      const def = MELEE_DEFS[key];
      assert.ok(def, key);
      // (played at hit / windup x speed, so the contact frame falls on the wind-up: never far from 1x)
      const rate = def.hit / COMBO[i].windup;
      assert.ok(rate > 0.85 && rate <= 1.001, `${key} lands at ${def.hit}`);
      assert.ok(def.dur / rate >= COMBO[i].total - 0.01 && def.dur / rate <= COMBO[i].total + 0.15, `${key} lasts ${def.dur}`);
    });
  }
  assert.equal(new Set(Object.values(MELEE_CLIPS).flat()).size, 9, 'nine distinct clips');
});

test('the swings bake on the rig and go where they say: hands up, hands down, hands forward', () => {
  const R = buildRig('test', fakeRest());
  for (const key in MELEE_DEFS) {
    const def = MELEE_DEFS[key], clip = bakeClip(R, key, { dur: def.dur, pose: def.pose });
    assert.ok(clip.tracks.length > 20 && Math.abs(clip.duration - def.dur) < 1e-6);
    for (const tr of clip.tracks) for (const v of tr.values) assert.ok(Number.isFinite(v), `${key} ${tr.name}`);
  }
  // solve the pose at t and read the joints (rig space: y up, z forward); a two-key bake leaves R._P there
  const handAt = (key, t) => {
    bakeClip(R, key, { dur: 1 / 30, pose: (_t, Q, rig) => MELEE_DEFS[key].pose(t, Q, rig) });
    return { L: R._P[R.arm[0].iEnd].clone(), R: R._P[R.arm[1].iEnd].clone(), head: R._P[R.iHead].clone(), hips: R._P[R.iHips].clone() };
  };
  const headY = R.headY;
  for (const key of ['m_swipe_r', 'm_swipe_l', 'm_swipe_up']) {
    const h = handAt(key, MELEE_DEFS[key].hit);
    assert.ok(Math.max(h.L.y, h.R.y) > headY + 2, `${key}: a hand over the head (${Math.max(h.L.y, h.R.y).toFixed(1)} vs ${headY})`);
  }
  for (const key of ['m_slam_r', 'm_slam_l', 'm_hammer']) {
    const h = handAt(key, MELEE_DEFS[key].hit + 0.02), low = Math.min(h.L.y, h.R.y), lowHand = h.L.y < h.R.y ? h.L : h.R;
    assert.ok(low < R.hipH - 2 && lowHand.z > 3, `${key}: a fist down in front (y ${low.toFixed(1)}, z ${lowHand.z.toFixed(1)})`);
    const up = handAt(key, MELEE_DEFS[key].hit * 0.45);
    assert.ok(Math.max(up.L.y, up.R.y) > low + 8, `${key}: raised first`);
  }
  for (const key of ['m_jab', 'm_hook', 'm_heavy']) {
    const h = handAt(key, MELEE_DEFS[key].hit + 0.01), fwd = h.L.z > h.R.z ? h.L : h.R;
    assert.ok(fwd.z > 5 && fwd.y > R.hipH && fwd.y < headY + 2, `${key}: a fist out at chest height (z ${fwd.z.toFixed(1)}, y ${fwd.y.toFixed(1)})`);
  }
  // left and right mirror each other
  const a = handAt('m_swipe_r', 0.14), b = handAt('m_swipe_l', 0.14);
  assert.ok(Math.abs(a.R.y - b.L.y) < 0.5 && Math.abs(a.R.x + b.L.x) < 0.5);
  // every swing ends where it began (it blends back to the same stance)
  for (const key in MELEE_DEFS) {
    const s = handAt(key, 0), e = handAt(key, MELEE_DEFS[key].dur);
    assert.ok(s.L.distanceTo(e.L) < 0.6 && s.R.distanceTo(e.R) < 0.6 && s.hips.distanceTo(e.hips) < 0.3, `${key} returns to ready`);
  }
});

test('a kaiju without the shared skeleton falls back to its own clips, and one with none plays nothing', () => {
  const played = [];
  const glb = (have) => ({ key: 'odd' + have.length, rest: null, actions: {}, playOnce(name, fade, rate, o) { if (!have.includes(name)) return false; played.push([name, rate, o.commit]); return true; } });
  assert.equal(playMeleeSwing(glb(['punch', 'stomp', 'skill1']), 'low', 0, COMBO[0]), 'stomp');
  assert.equal(playMeleeSwing(glb(['punch', 'stomp', 'skill1']), 'air', 2, COMBO[2]), 'skill1');
  assert.equal(playMeleeSwing(glb(['punch']), 'air', 1, COMBO[1]), 'punch');
  assert.equal(playMeleeSwing(glb(['punch']), 'low', 2, COMBO[2]), 'punch');
  assert.equal(playMeleeSwing(glb([]), 'mid', 0, COMBO[0]), '');
  assert.equal(playMeleeSwing(null, 'mid', 0, COMBO[0]), '');
  assert.deepEqual(played[0], ['stomp', 1.4, COMBO[0].total]);
});

test('the hit pause can be turned off in SETTINGS · ACCESSIBILITY', () => {
  const s = SETTINGS.find((x) => x.id === 'hitStop');
  assert.ok(s && s.tab === 'ACCESSIBILITY' && s.type === 'toggle' && s.def === true);
});
