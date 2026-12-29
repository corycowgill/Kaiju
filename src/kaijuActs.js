// What the kaiju does with its body in Havoc besides walking and SMASH (meleeAnims.js): breathing its
// beam, roaring, the stomp's leap, the charge, Gorrak's tail sweep, the ultimate, picking a thing up
// and throwing it, dying - and the walk and run of the two whose own never set a foot down (GAITS).
// All of it is built in code on the shared rig (wrestling/animRig.js), so it means the same on all
// nine bodies and each beat falls where game.js puts it. (The clips the models came with are made for
// other things: a sword slash swung the head away from its own beam, a jump of 5.9 s squeezed into
// one second blinked upside down, a backflip ended on the back.)
import * as THREE from 'three';
import { bakeClip, buildRig, twoBone, ramp, rampIn, pulse, wobble, smooth, clamp01, TAU } from './wrestling/animRig.js';
import { DEFS } from './wrestling/animDefs.js';
import { ensureClip, posed, rigFor, ready, blend, torso, tail, wings, hand, elbow } from './meleeAnims.js';

const { sin, cos, abs, max, PI } = Math;

// ---------------------------------------------------------------------------
// Beats game.js times its effects by (seconds into the clip)
// ---------------------------------------------------------------------------
export const LEAP = Object.freeze({ crouch: 0.08, land: 0.55 });          // off the ground, and down again: the stomp's blast
export const BREATH_AT = 0.4;                                             // Gorrak's breath leaves him (atomicBlast.js CHARGE)
export const SWEEP = Object.freeze({ wind: 0.13, whip: 0.26, back: 0.4 }); // the tail drawn back, the lash, home again
export const DASH = Object.freeze({ speed: 88, brake: 11, stop: 26 });    // u/s; the last u are a skid down to `stop` u/s
const DASH_STEP = 40;                                                     // u covered in one full cycle of the charge's bounds

// ---------------------------------------------------------------------------
// Poses (each starts from `ready`: upright, knees a little bent, hands up in front)
// ---------------------------------------------------------------------------
/** How far down this body goes in a crouch: Mechra's tail starts so low that his seat would go into the street. */
const deep = (R) => (R.key === 'mecha' ? 0.6 : 1);
function arms(Q, x, y, z, ex = 1, ey = -0.2, ez = -0.4) { hand(Q, 'L', x, y, z); hand(Q, 'R', x, y, z); elbow(Q, 'L', ex, ey, ez); elbow(Q, 'R', ex, ey, ez); }
const K = {
  inhale(Q, R) {
    Q.hz -= 1.6; Q.hy += 0.8; torso(Q, -0.5, 0, 0); Q.nkp -= 0.25; Q.hdp -= 0.35; Q.fLz = 1.2; Q.fRz = -1.8; Q.fLx = 1.8; Q.fRx = 1.8;
    arms(Q, 0.6, -0.5, -0.1, 1, 0.2, -0.5); wings(Q, R, 0.8, -0.2); tail(Q, R, 0, 0.12);
  },
  // the head thrust out over a braced front leg, the arms thrown back (the right one close: the camera looks past it at the beam)
  breathe(Q, R) {
    Q.hz += 2.4; Q.hy -= 1.6; torso(Q, 0.2, 0, 0); Q.nkp -= 0.14; Q.hdp -= 0.2; Q.fLz = 3.0; Q.fRz = -2.8; Q.fLx = 2.2; Q.fRx = 1.4; Q.fRpit = 0.3;
    arms(Q, 0.7, -0.45, -0.25, 1, 0.2, -0.5); hand(Q, 'R', 0.3, -0.78, -0.3); elbow(Q, 'R', 0.35, 0, -1); wings(Q, R, 0.3, 0.5); tail(Q, R, 0, 0.2);
  },
  gather(Q, R) { Q.hy -= 2.2; torso(Q, 0.35, 0, 0); Q.hdp += 0.25; arms(Q, 0.1, -0.25, 0.45, 1, -0.4, -0.2); Q.fLx = 2; Q.fRx = 2; wings(Q, R, -0.4, 0.4); },
  bellow(Q, R) {
    Q.hy -= 0.6; Q.hz += 1.6; torso(Q, -0.16, 0, 0); Q.nkp -= 0.18; Q.hdp -= 0.22; Q.fLz = 2.4; Q.fRz = -2.4; Q.fLx = 2.4; Q.fRx = 2.4;
    arms(Q, 0.9, 0.02, 0.05, 0.6, -0.6, -0.6); Q.hLp = -0.5; Q.hRp = -0.5; wings(Q, R, 1.1, -0.3); tail(Q, R, 0, 0.2);
  },
  // -- the stomp --
  crouch(Q, R) { Q.hy -= 4.0 * deep(R); torso(Q, 0.42, 0, 0); arms(Q, 0.45, -0.6, -0.35, 1, 0, -0.6); Q.hdp -= 0.3; Q.fLx = 1.8; Q.fRx = 1.8; tail(Q, R, 0, 0.15); },
  spring(Q, R) {
    Q.hy += 1.8; torso(Q, -0.3, 0, 0); arms(Q, 0.3, 0.86, 0.32, 1, 0.1, -0.2); Q.hdp -= 0.15; wings(Q, R, 0.9, -0.2);
    Q.fLx = 1.2; Q.fRx = 1.2; Q.fLy = 1.0; Q.fRy = 1.6; Q.fLz = -1.6; Q.fRz = -2.6; Q.fLpit = 0.8; Q.fRpit = 0.9; tail(Q, R, 0, -0.1);
  },
  tuck(Q, R) {
    Q.hy += 1.2; torso(Q, 0.12, 0, 0); arms(Q, 0.42, 0.88, -0.1, 1, 0.3, -0.3); Q.hdp += 0.1; wings(Q, R, 1.0, -0.2);
    Q.fLx = 2.2; Q.fRx = 2.2; Q.fLy = 7.6; Q.fRy = 6.8; Q.fLz = 2.0; Q.fRz = 0.6; Q.fLpit = 0.55; Q.fRpit = 0.65; Q.kLo = 0.4; Q.kRo = 0.4; tail(Q, R, 0, 0.35);
  },
  drop(Q, R) {
    Q.hy += 1.0; torso(Q, 0.3, 0, 0); arms(Q, 0.4, 0.55, 0.65, 1, 0.1, -0.2); Q.hdp += 0.12; wings(Q, R, 0.8, 0.2);
    Q.fLx = 2.6; Q.fRx = 2.6; Q.fLy = 0.8; Q.fRy = 0.8; Q.fLz = 1.4; Q.fRz = 0.2; Q.fLpit = -0.1; Q.fRpit = -0.1; tail(Q, R, 0, 0.4);
  },
  land(Q, R) {
    Q.hy -= 5.0 * deep(R); Q.hz += 0.6; torso(Q, 0.66, 0, 0); Q.hdp -= 0.5; Q.nkp -= 0.1; Q.fLx = 3.0; Q.fRx = 3.0; Q.fLz = 1.2; Q.fRz = -0.6; Q.kLo = 0.4; Q.kRo = 0.4;
    arms(Q, 0.5, -0.62, 0.42, 1, -0.1, -0.2); wings(Q, R, -0.35, 0.3); tail(Q, R, 0, 0.35);
  },
  // -- the charge: head down behind a shoulder, and the skid that ends it --
  ram(Q, R) {
    Q.hy -= 1.6; Q.hpit += 0.12; torso(Q, 0.46, -0.3, 0); Q.nkp -= 0.05; Q.hdp -= 0.3; Q.hdy = 0.3;
    hand(Q, 'L', 0.22, -0.3, 0.5); elbow(Q, 'L', 0.9, -0.3, -0.3); hand(Q, 'R', 0.62, -0.62, -0.2); elbow(Q, 'R', 0.9, -0.1, -0.5); wings(Q, R, 0.2, 0.7); tail(Q, R, 0, 0.25);
  },
  skid(Q, R) {
    Q.hy -= 3.2; Q.hz -= 2.0; torso(Q, 0.06, 0.25, 0); Q.fLz = 4.6; Q.fRz = -0.6; Q.fLx = 2.0; Q.fRx = 2.4; Q.fRyaw = 0.5; Q.fLpit = -0.12;
    hand(Q, 'L', 0.75, -0.1, 0.35); hand(Q, 'R', 0.75, 0.05, 0.1); elbow(Q, 'L', 0.8, -0.5, -0.3); elbow(Q, 'R', 0.8, -0.5, -0.3); Q.hdp -= 0.1; wings(Q, R, 0.6, 0); tail(Q, R, -0.3, 0.1);
  },
  // -- Gorrak's tail sweep: low over wide feet, so that the tail comes round flat --
  sweep(Q, R) {
    Q.hy -= 3.0; Q.hpit += 0.22; torso(Q, 0.4, 0, 0); Q.nkp -= 0.2; Q.hdp -= 0.35; Q.fLx = 2.6; Q.fRx = 2.6; Q.fLz = 0.6; Q.fRz = -0.6;
    arms(Q, 0.85, -0.25, 0.25, 0.8, -0.3, -0.5); wings(Q, R, 0.6, 0);
  },
  // -- taking a thing up off the street and throwing it --
  stoop(Q, R) {
    Q.hy -= 5.2 * deep(R); Q.hz += 1.6; Q.hpit += 0.1; torso(Q, 0.82, 0.28, -0.12); Q.nkp += 0.05; Q.hdp -= 0.2; Q.fLz = 3.2; Q.fLx = 2.0; Q.fRz = -2.2; Q.fRx = 1.8; Q.fRpit = 0.5; Q.kLo = 0.3;
    hand(Q, 'R', 0.12, -0.75, 0.62); elbow(Q, 'R', 1, -0.2, -0.3); hand(Q, 'L', 0.55, -0.55, 0.15); elbow(Q, 'L', 1, 0.1, -0.5); tail(Q, R, 0, 0.35);
  },
  cock(Q, R) {
    Q.hz -= 1.6; Q.hy -= 0.6; Q.hyaw -= 0.35; torso(Q, -0.22, -0.5, 0.05); Q.fRx += 0.6; Q.fRz = -2.4; Q.fLpit = 0.2; Q.hdy = 0.6;
    hand(Q, 'R', 0.42, 0.82, -0.35); elbow(Q, 'R', 1, 0.4, -0.3); hand(Q, 'L', 0.15, 0.15, 0.85); elbow(Q, 'L', 0.8, -0.4, -0.2); wings(Q, R, 0.3, 0.2);
  },
  hurl(Q, R) {
    Q.hz += 2.8; Q.hy -= 1.0; Q.hyaw += 0.25; torso(Q, 0.3, 0.45, 0); Q.fLz = 3.2; Q.fRz = 0.4; Q.fRpit = 0.6; Q.hdy = -0.35;
    hand(Q, 'R', -0.02, 0.5, 0.86); elbow(Q, 'R', 1, 0.3, -0.2); hand(Q, 'L', 0.55, -0.35, -0.05); wings(Q, R, 0, 0.4);
  },
  follow(Q, R) {
    Q.hz += 3.0; Q.hy -= 2.4; Q.hyaw += 0.4; torso(Q, 0.62, 0.75, -0.05); Q.fLz = 3.2; Q.fRz = 1.6; Q.fRpit = 0.55; Q.hdy = -0.6; Q.hdp -= 0.3;
    hand(Q, 'R', -0.35, -0.6, 0.6); elbow(Q, 'R', 0.7, 0.2, -0.3); hand(Q, 'L', 0.6, -0.4, -0.25); tail(Q, R, -0.3, 0.2);
  },
  // -- the end --
  struck(Q, R) {
    Q.hz -= 1.8; Q.hy -= 0.6; torso(Q, -0.45, 0.25, 0.1); Q.nkp -= 0.25; Q.hdp -= 0.45; Q.hdr = -0.15; Q.fRz = -3.4; Q.fRpit = 0.2;
    hand(Q, 'L', 0.82, 0.3, 0.15); hand(Q, 'R', 0.78, 0.1, 0.25); wings(Q, R, 0.7, 0); tail(Q, R, 0.3, 0.2);
  },
  // on its knees: the shins folded back under it, the arms hanging, the head going down
  knees(Q, R) {
    Q.reach = 0; Q.lLfk = 1; Q.lRfk = 1; Q.tLp = 0.12; Q.tRp = 0.02; Q.tLr = 0.24; Q.tRr = 0.28; Q.kLb = 1.62; Q.kRb = 1.52; Q.anLp = 0.95; Q.anRp = 0.95;
    Q.hy = -R.leg[1].l2 - 1.4; Q.hz = 1.0; torso(Q, 0.34, 0.08, 0.06); Q.nkp += 0.15; Q.hdp += 0.3;
    arms(Q, 0.4, -0.88, 0.1, 0.8, -0.1, -0.7); tail(Q, R, 0.1, 0.1);
  },
  // face down in the street, one arm out ahead, the head on its side (the body's height off the ground: groundPose)
  prone(Q, R) {
    // (a deep chest and a head carried out in front of it hold the shoulders up: those two lie sloping back to the hips)
    const { h, over, leg, neck } = PRONE[R.key] || PRONE.any;
    Q.reach = 0; Q.lLfk = 1; Q.lRfk = 1; Q.hpit = PI / 2 - 0.1 + over; Q.hy = -R.hipH + h; Q.hz = 5.0;
    Q.tLp = leg; Q.tRp = leg + 0.2; Q.tLr = 0.24; Q.tRr = 0.42; Q.kLb = 0.12; Q.kRb = 0.5; Q.anLp = 1.0; Q.anRp = 1.0;
    torso(Q, -0.12, 0.05, 0.05); Q.nkp = -0.2 - neck * 0.5; Q.hdp = -0.35 - neck * 0.5; Q.hdy = neck ? 0.2 : 0.5;
    // (the hands where they fell: on the street)
    const out = R.shoulderX + R.armLen * 0.78, at = 5 + R.shoulderY - R.hipH;
    Q.aLw = 1; Q.aLwx = out; Q.aLwy = 4; Q.aLwz = at + R.armLen * 0.45; elbow(Q, 'L', 1, -0.2, -0.3); Q.aRw = 1; Q.aRwx = out + 1; Q.aRwy = 4; Q.aRwz = at - R.armLen * 0.3; elbow(Q, 'R', 1, 0.3, -0.3);
    Q.tlp = -0.62 + over; Q.tly = 0.3; wings(Q, R, 0.1, 0);
  },
};

// h: the hips' height lying down (u); over: how much further than level the body goes; leg: the thighs let down; neck: the head thrown back
const PRONE = { any: { h: 4.5, over: 0, leg: 0.05, neck: 0 }, gorrak: { h: 5.4, over: -0.42, leg: 0.08, neck: 0.9 }, tridon: { h: 7.6, over: -0.08, leg: 0.3, neck: 0.75 } };

// The charge's bounds: long strides under the lowered shoulder (ph: 0 = the left foot strikes)
const BOUND = { S: 14.5, duty: 0.36, lift: 5.0, bob: 0.9, sway: 0.4, lean: 0.03, twist: 0.12, chest: 0.1, arms: 0, run: true };

/** Clip key -> definition (dur, pose), played once. ground: from then on (s) the lowest point of the whole body lies on
 *  the street; only: the kaiju it is baked for behind the loading screen (another that plays it bakes it then). */
export const ACT_DEFS = Object.freeze({
  // the beam leaves on the press: the head is out there within a tenth of a second and stays on the aim while it burns
  h_beam: { dur: 1.35, pose(t, P, R) {
    ready(P, R);
    blend(P, R, rampIn(t, 0, 0.1) * (1 - ramp(t, 0.98, 1.33)), K.breathe);
    const f = pulse(t, 0.08, 0.14, 0.8, 1.0); P.hz -= 0.4 * f * (0.6 + 0.4 * sin(t * 50)); P.hdy += 0.015 * f * sin(t * 57);
  } },
  // Gorrak draws his breath first
  h_breath: { dur: 1.85, pose(t, P, R) {
    ready(P, R);
    blend(P, R, ramp(t, 0, 0.3) * (1 - rampIn(t, BREATH_AT - 0.08, BREATH_AT)), K.inhale);
    blend(P, R, rampIn(t, BREATH_AT - 0.08, BREATH_AT + 0.02) * (1 - ramp(t, 1.3, 1.83)), K.breathe);
    const w = pulse(t, 0.12, 0.3, BREATH_AT - 0.06, BREATH_AT), f = pulse(t, BREATH_AT, BREATH_AT + 0.05, 1.0, 1.25);
    P.s3y += 0.02 * w * sin(t * 62); P.hdr += 0.03 * w * sin(t * 71); P.hz -= 0.5 * f * (0.6 + 0.4 * sin(t * 50)); P.hdy += 0.015 * f * sin(t * 57);
  } },
  h_roar: { dur: 1.4, pose(t, P, R) {
    ready(P, R);
    blend(P, R, pulse(t, 0, 0.05, 0.05, 0.13) * 0.7, K.gather);
    blend(P, R, rampIn(t, 0.05, 0.17) * (1 - ramp(t, 0.86, 1.38)), K.bellow);
    const f = pulse(t, 0.14, 0.2, 0.6, 0.9);
    P.hdy += 0.06 * f * sin(t * 55); P.s3y += 0.025 * f * sin(t * 47); P.hdr += 0.04 * f * sin(t * 39); P.cLr += 0.06 * f * sin(t * 50); P.cRr -= 0.06 * f * sin(t * 50);
  } },
  // Santa's: thrown back with the arms wide, and the whole belly shaken by each HO of the recorded laugh (0.05, 0.78 and 1.5 s)
  h_hoho: { dur: 2.45, only: ['santa'], pose(t, P, R) {
    ready(P, R);
    blend(P, R, rampIn(t, 0, 0.12) * (1 - ramp(t, 1.95, 2.43)), (Q) => {
      K.bellow(Q, R); torso(Q, -0.1, 0, 0); arms(Q, 0.86, -0.12, 0.2, 0.7, -0.6, -0.4);
    });
    for (let i = 0; i < 3; i++) {
      const a = [0.05, 0.78, 1.5][i], h = pulse(t, a, a + 0.09, a + 0.2, a + 0.55), s = i % 2 ? 1 : -1;
      if (!(h > 0)) continue;
      torso(P, 0.2 * h, 0.06 * s * h, 0.03 * s * h); P.hy -= 1.1 * h; P.hdp -= 0.18 * h; P.aLy += 0.16 * h; P.aRy += 0.16 * h; P.aLz += 0.1 * h; P.aRz += 0.1 * h;
      P.s2p += 0.02 * h * sin((t - a) * 50);
    }
  } },
  // both arms up, and the blast driven into the street with them: the title match's own, from the moment before it goes off
  h_ult: { dur: 1.75, pose(t, P, R) { DEFS.power_ult.pose(t + 1.25, P, R); } },
  h_win: { dur: DEFS.taunt_win.dur, pose(t, P, R, dur) {
    DEFS.taunt_win.pose(t, P, R, dur);
  } },
  // the stomp: down, up with the arms thrown high, knees drawn in at the top, and both fists and both feet into the street
  h_leap: { dur: 1.3, pose(t, P, R) {
    const { crouch: a, land: b } = LEAP;
    ready(P, R);
    blend(P, R, rampIn(t, 0, a * 0.8) * (1 - ramp(t, a * 0.8, a + 0.07)), K.crouch);
    blend(P, R, ramp(t, a * 0.8, a + 0.07) * (1 - ramp(t, a + 0.08, a + 0.22)), K.spring);
    blend(P, R, ramp(t, a + 0.08, a + 0.22) * (1 - ramp(t, b - 0.17, b - 0.03)), K.tuck);
    blend(P, R, ramp(t, b - 0.17, b - 0.03) * (1 - rampIn(t, b - 0.02, b + 0.06)), K.drop);
    blend(P, R, rampIn(t, b - 0.02, b + 0.06) * (1 - ramp(t, b + 0.2, 1.28)), K.land);
    P.hy += 0.9 * wobble(t, b + 0.05, 24, 8);
  } },
  // (long enough for the longest charge: game.js cuts to the skid when the ground is covered)
  h_dash: { dur: 1.0, pose(t, P, R) { ready(P, R); K.ram(P, R); P.fLx = 0.7; P.fRx = 0.7; P.fLz = 0; P.fRz = 0; P.fLyaw = P.fRyaw = 0.05; step(P, R, (0.38 + t * DASH.speed / DASH_STEP) % 1, BOUND); } },
  h_skid: { dur: 0.85, pose(t, P, R) {
    ready(P, R);
    blend(P, R, 1 - ramp(t, 0.02, 0.12), K.ram);
    blend(P, R, ramp(t, 0, 0.1) * (1 - ramp(t, 0.3, 0.82)), K.skid);
    P.hy += 0.6 * wobble(t, 0.12, 20, 8);
  } },
  // up a wall, hand over hand (miniClimb.js: its place in the cycle is set from the wall gone by, so a hand that holds stays put).
  // The left hand takes hold at 0, the right one half a cycle on; each foot goes up with the other side's hand
  h_climb: { dur: 1.0, loop: true, raw: true, pose(t, P, R) {
    ready(P, R); const ph = t % 1;
    P.hz = 1.4; P.hy = 1.0; torso(P, -0.1, 0, 0); P.nkp = -0.12; P.hdp = -0.3; wings(P, R, 0.25, -0.1); tail(P, R, 0.12 * sin(ph * TAU), -0.1);
    for (let s = 0; s < 2; s++) {
      const p = (ph + (s ? 0.5 : 0)) % 1, hold = p < 0.62, q = hold ? p / 0.62 : (p - 0.62) / 0.38, e = q * q * (3 - 2 * q), y = hold ? 0.98 - 0.95 * q : 0.03 + 0.95 * e, back = hold ? 0 : sin(PI * q), S = s ? 'R' : 'L';
      hand(P, S, 0.34 + 0.12 * back, y, 0.52 - 0.28 * back); elbow(P, S, 1, -0.45, -0.35); P[s ? 'hRp' : 'hLp'] = hold ? -0.5 : 0.3;
      const f = (p + 0.5) % 1, fh = f < 0.62, u = fh ? f / 0.62 : (f - 0.62) / 0.38, fe = u * u * (3 - 2 * u), fy = fh ? 8.2 - 7.4 * u : 0.8 + 7.4 * fe;
      if (s) { P.fRx = 2.4; P.fRy = fy; P.fRz = 3.2 - (fh ? 0 : 2 * sin(PI * u)); P.fRpit = -0.55; P.kRo = 0.5; } else { P.fLx = 2.4; P.fLy = fy; P.fLz = 3.2 - (fh ? 0 : 2 * sin(PI * u)); P.fLpit = -0.55; P.kLo = 0.5; }
    }
    const w = cos(ph * TAU); torso(P, 0, -0.16 * w, 0.1 * w); P.hrol += 0.08 * w; P.hx += 0.5 * w;
  } },
  // falling: arms and legs out, ready to catch hold
  h_fall: { dur: 0.8, loop: true, raw: true, pose(t, P, R) {
    ready(P, R); K.drop(P, R); const a = t / 0.8 * TAU; P.aLy += 0.16 * sin(a); P.aRy -= 0.16 * sin(a); P.fLz += 1.4 * sin(a); P.fRz -= 1.4 * sin(a); torso(P, 0, 0.06 * cos(a), 0);
  } },
  h_sweep: { dur: 1.0, only: ['gorrak'], pose(t, P, R) {
    const { wind: a, whip: b } = SWEEP, u = sweepTurn(t);
    ready(P, R);
    blend(P, R, ramp(t, 0, a) * (1 - ramp(t, a + b + 0.12, 0.98)), K.sweep);
    // the chest leads and the hips (his tail hangs on them) come after; the head stays on the way he was facing
    const lead = pulse(t, a * 0.6, a + b * 0.35, a + b * 0.6, a + b + 0.15) - 0.6 * pulse(t, 0, a * 0.7, a * 0.7, a + 0.06);
    torso(P, 0, 0.4 * lead, 0); P.hyaw -= 0.35 * lead; P.nky -= clamp01(abs(u)) * Math.sign(u) * 0.35; P.hdy -= clamp01(abs(u)) * Math.sign(u) * 0.35;
    // two quick steps under it
    P.fLy += 2.2 * pulse(t, a, a + 0.07, a + 0.07, a + 0.15); P.fRy += 2.2 * pulse(t, a + 0.12, a + 0.2, a + 0.2, a + 0.28);
  } },
  h_grab: { dur: 0.72, pose(t, P, R) { ready(P, R); blend(P, R, ramp(t, 0, 0.17) * (1 - ramp(t, 0.25, 0.62)), K.stoop); } },
  h_throw: { dur: 0.78, pose(t, P, R) {
    ready(P, R);
    blend(P, R, ramp(t, 0, 0.06) * (1 - rampIn(t, 0.07, 0.15)), K.cock);
    blend(P, R, rampIn(t, 0.07, 0.16) * (1 - ramp(t, 0.18, 0.28)), K.hurl);
    blend(P, R, ramp(t, 0.18, 0.28) * (1 - ramp(t, 0.38, 0.76)), K.follow);
  } },
  // rocked back, down onto its knees, and over onto its face
  h_death: { dur: 2.7, ground: 0.95, only: ['gorrak', 'tridon'], pose(t, P, R) {
    ready(P, R);
    blend(P, R, rampIn(t, 0, 0.14) * (1 - ramp(t, 0.5, 0.85)), K.struck);
    const stagger = pulse(t, 0.12, 0.3, 0.5, 0.75); torso(P, 0, 0.14 * stagger * sin(t * 9), 0.1 * stagger * sin(t * 7)); P.fRy += 1.6 * pulse(t, 0.1, 0.2, 0.2, 0.32);
    const kneel = rampIn(t, 0.5, 0.92), over = rampIn(t, 1.3, 1.92);
    blend(P, R, kneel * (1 - over), K.knees);
    blend(P, R, over, K.prone);
    P.s2p += 0.1 * wobble(t, 0.92, 16, 6) + 0.05 * wobble(t, 1.93, 24, 7); P.hdp += 0.12 * wobble(t, 1.93, 20, 6); P.tRp += 0.1 * wobble(t, 1.93, 18, 6);
  } },
});

/** The body's own turn through the tail sweep, t seconds in (rad, + = to its left): drawn back, the lash, home. */
export function sweepTurn(t) {
  const { wind: a, whip: b, back: c } = SWEEP, far = 1.75;
  if (t <= 0 || t >= a + b + c) return 0;
  if (t < a) return -far * smooth(t / a);
  if (t < a + b) return -far + 2 * far * smooth((t - a) / b);
  return far * (1 - smooth((t - a - b) / c));
}

// ---------------------------------------------------------------------------
// Stepping: a planted foot goes back at exactly the ground's speed
// ---------------------------------------------------------------------------
/**
 * One frame of a stepping cycle on top of a pose. ph 0..1 (the left foot strikes at 0, the right at
 * 0.5). g: S = how far a planted foot travels under the body (u), duty = the share of the cycle it is
 * planted, lift, bob (of the hips), sway, lean (of the body over the standing foot), twist (of the
 * pelvis), chest (against it), arms (their swing), peel (how far the heel comes up, rad), run (both
 * feet leave the ground).
 * The clip covers S / duty u a cycle.
 */
function step(P, R, ph, g) {
  const { S, duty } = g, peel = g.peel ?? 0.55, m = -(1 - duty) / duty; // (the foot's speed as it leaves and as it lands: the ground's)
  for (let s = 0; s < 2; s++) {
    const p = (ph + (s ? 0.5 : 0)) % 1;
    let along, up = 0, pit = 0;
    if (p < duty) {
      const q = p / duty;
      along = 0.5 - q;
      pit = peel * rampIn(q, 0.72, 1) - peel * 0.3 * (1 - ramp(q, 0, 0.16)); // (onto the heel, flat, up onto the toes)
    } else {
      const q = (p - duty) / (1 - duty), q2 = q * q, q3 = q2 * q;
      along = (2 * q3 - 3 * q2 + 1) * -0.5 + (q3 - 2 * q2 + q) * m + (-2 * q3 + 3 * q2) * 0.5 + (q3 - q2) * m;
      up = g.lift * Math.pow(sin(PI * clamp01(q * 0.96 + 0.02)), 1.3);
      pit = peel + 0.35 * sin(PI * clamp01(q * 2.2)) - peel * 1.3 * ramp(q, 0.25, 0.95);
    }
    // (the toes stay where they are while the heel comes up)
    const z = along * S + (pit > 0 && p < duty ? R.leg[s].toe * (1 - cos(pit)) : 0);
    if (s) { P.fRz += z; P.fRy += up; P.fRpit += pit; } else { P.fLz += z; P.fLy += up; P.fLpit += pit; }
  }
  const c1 = cos(ph * TAU), s1 = sin(ph * TAU), mid = duty * 0.5;
  // walking the hips are lowest as a foot strikes and rise over the standing leg; running they sink on it and fly between
  P.hy += g.run ? -g.bob * cos((ph - mid) * 2 * TAU) : g.bob * (-cos(ph * 2 * TAU) - 0.4);
  const over = sin((ph + 0.25 - mid) * TAU); // (+1 over the left foot)
  P.hx += g.sway * over; P.hrol -= g.lean * over; torso(P, 0, 0, -g.lean * 0.6 * over);
  // the hip goes forward with its foot, the chest and the arms against it, the head stays on the way ahead
  P.hyaw -= g.twist * c1; torso(P, 0, (g.twist + g.chest) * c1, 0); P.hdy -= g.chest * c1 * 0.8;
  P.aLz -= g.arms * c1; P.aRz += g.arms * c1; P.aLy += g.arms * 0.25 * abs(s1); P.aRy += g.arms * 0.25 * abs(s1);
  P.hdp += 0.03 * cos(ph * 2 * TAU);
  tail(P, R, -0.1 * sin(ph * TAU - 0.8), 0.02 * cos(ph * 2 * TAU));
}

const gait = (speed, g, pose) => ({ loop: true, speed, dur: g.S / g.duty / speed, pose(t, P, R, dur) { pose(P, R); step(P, R, t / dur, g); } });
/** Arms hanging a little out from the body, elbows bent. */
function hang(P, x, y, z) { arms(P, x, y, z, 1, 0, -0.7); P.hLp = 0.15; P.hRp = 0.15; }
const level = (P, x) => { P.fLx = P.fRx = x; P.fLz = P.fRz = 0; P.fLyaw = P.fRyaw = 0.1; };
const walking = (speed, g, pose) => gait(speed, { bob: 0.5, twist: 0.11, chest: 0.11, ...g }, pose);
const running = (speed, g, pose) => gait(speed, { duty: 0.42, lift: 5, bob: 0.8, sway: 0.5, lean: 0.03, twist: 0.14, chest: 0.16, arms: 0.3, run: true, ...g }, pose);
// The models came with a man's walk and jog. The jog, at half its pace to keep up with a body this size, hung in the air
// for most of a step and slid when it came down; the walks slid at a fifth to a third of the ground's speed, and
// Tridon's and Mechra's never planted a foot at all. Each has its own here, with its own weight and its own arms.
// speed: the ground speed the clip is made for, u/s (stats.speed x 18 walking, x 32 running).
const GAITS = {
  gorrak: {
    walk: walking(26.1, { S: 11.5, duty: 0.6, lift: 2.8, sway: 1.0, lean: 0.06, arms: 0.18 }, (P, R) => { P.hy = -1.2; P.hpit = 0.05; torso(P, 0.34, 0, 0); P.nkp = -0.12; P.hdp = -0.18; level(P, 1.0); arms(P, 0.62, -0.62, 0.16, 1, 0.1, -0.6); }),
    run: running(46.4, { S: 13 }, (P, R) => { P.hy = -1.8; P.hpit = 0.1; torso(P, 0.42, 0, 0); P.nkp = -0.12; P.hdp = -0.25; level(P, 0.9); arms(P, 0.62, -0.5, 0.25, 1, 0.1, -0.7); }),
  },
  cindervault: {
    walk: walking(23.76, { S: 13.5, duty: 0.62, lift: 2.8, sway: 1.3, lean: 0.07, arms: 0.3, chest: 0.16 }, (P, R) => { P.hy = -1.4; torso(P, 0.22, 0, 0); P.nkp = -0.05; P.hdp = -0.12; level(P, 0.7); arms(P, 0.42, -0.84, 0.14, 1, 0, -0.6); }),
    run: running(42.2, { S: 15.5, bob: 1.0, sway: 0.8, arms: 0.36, chest: 0.2 }, (P, R) => { P.hy = -2.4; P.hpit = 0.1; torso(P, 0.4, 0, 0); P.nkp = -0.12; P.hdp = -0.25; level(P, 0.6); arms(P, 0.45, -0.68, 0.28, 1, 0, -0.7); }),
  },
  brineveil: {
    walk: walking(29.7, { S: 15.5, duty: 0.6, lift: 3.6, bob: 0.6, sway: 0.7, lean: 0.03, twist: 0.16, arms: 0.1 }, (P, R) => { P.hy = -1.8; P.hpit = 0.05; torso(P, 0.24, 0, 0); P.nkp = -0.12; P.hdp = -0.14; level(P, 0); arms(P, 0.32, -0.62, 0.3, 0.65, -0.1, -0.9); P.hLp = P.hRp = 0.35; }),
    run: running(52.8, { S: 17, bob: 0.9, twist: 0.18, arms: 0.26 }, (P, R) => { P.hy = -2.0; P.hpit = 0.08; torso(P, 0.3, 0, 0); P.nkp = -0.1; P.hdp = -0.2; level(P, 0); arms(P, 0.32, -0.4, 0.42, 1, -0.2, -0.7); }),
  },
  rimehorn: {
    walk: walking(22.5, { S: 13, duty: 0.63, lift: 2.6, sway: 1.4, lean: 0.08, arms: 0.2, chest: 0.14 }, (P, R) => { P.hy = -1.6; P.hpit = 0.06; torso(P, 0.26, 0, 0); P.hdp = -0.12; level(P, 0.6); arms(P, 0.5, -0.76, 0.18, 1, 0, -0.6); }),
    run: running(40, { S: 15, bob: 1.0, sway: 0.8, arms: 0.26 }, (P, R) => { P.hy = -2.4; P.hpit = 0.12; torso(P, 0.4, 0, 0); P.nkp = -0.05; P.hdp = -0.18; level(P, 0.5); arms(P, 0.5, -0.6, 0.3, 1, 0, -0.7); }),
  },
  vesperax: {
    walk: walking(31.5, { S: 16, duty: 0.6, lift: 4.4, bob: 0.6, sway: 0.6, lean: 0.02, twist: 0.14, arms: 0.07 }, (P, R) => { P.hy = -1.9; P.hpit = 0.05; torso(P, 0.16, 0, 0); P.nkp = -0.08; P.hdp = -0.08; level(P, -0.3); arms(P, 0.1, 0.12, 0.36, 0.6, -1, 0); P.hLp = P.hRp = 1.1; /* (a mantis: folded up under the chin) */ }),
    run: running(56, { S: 17.5, bob: 0.8, twist: 0.16, arms: 0.14 }, (P, R) => { P.hy = -2.0; P.hpit = 0.1; torso(P, 0.32, 0, 0); P.nkp = -0.12; P.hdp = -0.22; level(P, 0); arms(P, 0.12, 0.3, 0.3, 0.7, -1, 0); P.hLp = P.hRp = 1.3; }),
  },
  thornwake: {
    walk: walking(24.84, { S: 14, duty: 0.62, lift: 3.0, sway: 1.1, lean: 0.06, arms: 0.26 }, (P, R) => { P.hy = -1.4; torso(P, 0.12, 0, 0); P.hdp = -0.05; level(P, 0.5); arms(P, 0.4, -0.86, 0.1, 1, 0, -0.4); }),
    run: running(44.2, { S: 16, bob: 1.0, sway: 0.9, lean: 0.05, arms: 0.34 }, (P, R) => { P.hy = -2.2; P.hpit = 0.08; torso(P, 0.3, 0, 0); P.nkp = -0.08; P.hdp = -0.16; level(P, 0.4); arms(P, 0.46, -0.72, 0.2, 1, 0, -0.5); }),
  },
  ferrumaw: {
    walk: walking(26.82, { S: 11.5, duty: 0.6, lift: 2.6, sway: 1.1, lean: 0.06, arms: 0.1, peel: 0.3 }, (P, R) => { P.hy = -1.6; P.hpit = 0.04; torso(P, 0.2, 0, 0); P.nkp = -0.05; P.hdp = -0.1; level(P, 0.6); arms(P, 0.34, -0.45, 0.46, 0.8, -0.6, -0.5); P.hLp = P.hRp = 0.5; }),
    run: running(47.7, { S: 15.5, bob: 0.9, sway: 0.7, arms: 0.24, peel: 0.4 }, (P, R) => { P.hy = -2.2; P.hpit = 0.1; torso(P, 0.36, 0, 0); P.nkp = -0.1; P.hdp = -0.2; level(P, 0.4); arms(P, 0.42, -0.42, 0.42, 1, -0.1, -0.6); }),
  },
  // a big belly carried upright over short legs: he rolls from foot to foot, the arms out clear of the coat
  santa: {
    walk: walking(24.3, { S: 12, duty: 0.62, lift: 2.6, sway: 1.5, lean: 0.08, arms: 0.26, chest: 0.16 }, (P, R) => { P.hy = -1.2; torso(P, 0.03, 0, 0); P.hdp = -0.03; level(P, 0.7); arms(P, 0.52, -0.76, 0.16, 1, 0, -0.6); }),
    run: running(43.2, { S: 14.5, bob: 1.0, sway: 0.9, lean: 0.05, arms: 0.32 }, (P, R) => { P.hy = -2.0; P.hpit = 0.06; torso(P, 0.24, 0, 0); P.nkp = -0.05; P.hdp = -0.14; level(P, 0.6); arms(P, 0.55, -0.52, 0.34, 1, 0, -0.7); }),
  },
  tridon: {
    walk: gait(30.6, { S: 13, duty: 0.6, lift: 3.4, bob: 0.55, sway: 0.9, lean: 0.045, twist: 0.12, chest: 0.12, arms: 0.2 },
      (P, R) => { P.hy = -1.3; torso(P, 0.2, 0, 0); P.nkp = -0.06; P.hdp = -0.1; level(P, 0.5); hang(P, 0.42, -0.74, 0.26); P.tlp = 0.1; }),
    run: running(54.4, { S: 14.5, twist: 0.16, chest: 0.18, arms: 0.34 },
      (P, R) => { P.hy = -1.6; P.hpit = 0.08; torso(P, 0.36, 0, 0); P.nkp = -0.12; P.hdp = -0.2; level(P, 0.2); arms(P, 0.4, -0.5, 0.35, 1, -0.1, -0.7); P.tlp = 0.2; }),
  },
  mecha: {
    walk: gait(22.5, { S: 12, duty: 0.62, lift: 3.0, bob: 0.45, sway: 0.7, lean: 0.03, twist: 0.08, chest: 0.08, arms: 0.16, peel: 0.32 },
      (P, R) => { P.hy = -1.4; torso(P, 0.12, 0, 0); P.hdp = -0.06; level(P, 0.4); hang(P, 0.46, -0.66, 0.36); P.tlp = 0.04; }),
    run: running(40, { S: 13.5, duty: 0.44, lift: 4.4, bob: 0.7, sway: 0.4, lean: 0.02, twist: 0.12, chest: 0.14, arms: 0.26, peel: 0.34 },
      (P, R) => { P.hy = -1.9; P.hpit = 0.08; torso(P, 0.3, 0, 0); P.nkp = -0.08; P.hdp = -0.18; level(P, 0.3); arms(P, 0.42, -0.45, 0.42, 1, -0.1, -0.7); P.tlp = 0.12; }),
  },
};
/** The gaits made here for this kaiju ({ name: clip }). rest: the loader's bind pose. */
export function gaitClips(key, rest) {
  const G = GAITS[key];
  if (!G || !rest) return null;
  const R = buildRig(key, rest), out = {};
  for (const name in G) out[name] = bakeClip(R, 'h_' + name, G[name]);
  return out;
}
/** Every looping gait made here, for the tests: key -> { walk, run }. */
export const GAIT_DEFS = GAITS;

// ---------------------------------------------------------------------------
// Playing them
// ---------------------------------------------------------------------------
const ensureAct = (glb, key) => ensureClip(glb, key, ACT_DEFS[key], ACT_DEFS[key].ground ? lieDown : ACT_DEFS[key].raw ? () => {} : undefined);
// Acts the legs may walk on under; the rest take the whole body. full: until then (s) the legs have it as well
const OVER = { h_beam: 0, h_breath: 0, h_roar: 0, h_hoho: 0, h_ult: 0, h_grab: 0, h_throw: 0, h_leap: LEAP.land + 0.12 };
/** Play an act; false when this kaiju has no usable rig (the caller falls back on the model's own clips). */
export function playAct(glb, key, fade = 0.1, opts) {
  if (!glb || !ensureAct(glb, key)) return false;
  return OVER[key] === undefined || !glb.playLayer ? glb.playOnce(key, fade, 1, opts) : glb.playLayer(key, fade, 1, { ...opts, full: OVER[key] });
}
/** Loop one (h_climb, h_fall) for as long as this is called each frame. phase (0..1): where in it to be; none: it runs. */
export function loopAct(glb, key, phase = null, fade = 0.12) {
  if (!glb || !glb.loop || !ensureAct(glb, key)) return false;
  const a = glb.actions[key]; a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false;
  if (glb.oneShotActive || !glb.loop(key, fade, phase === null ? 1 : 1e-3)) return false; // (a blow or a roar first: it goes on after)
  if (phase !== null) a.time = (((phase % 1) + 1) % 1) * a.getClip().duration;
  return true;
}
/** Those two whose model's own death leaves them sunk in the street or standing on all fours. */
export const diesOnItsFace = (glb) => !!glb && ACT_DEFS.h_death.only.includes(glb.key);
/** Bake and register every act for a loaded kaiju, a few per slice (behind the loading screen), and measure where its mouth is as it breathes. */
export async function prebakeActs(glb, sliceMs = 16) {
  let t0 = performance.now(), any = false;
  for (const key in ACT_DEFS) {
    if (ACT_DEFS[key].only && !ACT_DEFS[key].only.includes(glb.key)) continue;
    if (ensureAct(glb, key)) { any = true; if (OVER[key] !== undefined) glb.readyLayer?.(key); }
    if (performance.now() - t0 > sliceMs) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
  }
  if (any) breathMouth(glb);
  return any;
}
/** Where the mouth is while the beam leaves it, in the kaiju's own frame (from its feet, turned and scaled with it): the beam starts there, not where the idle holds the head. */
export function breathMouth(glb) {
  if (!glb || !glb.mouth) return null;
  if (glb._breathMouth) return glb._breathMouth;
  if (!ensureAct(glb, 'h_beam')) return null;
  return (glb._breathMouth = posed(glb, glb.animations.h_beam, (m) => { m.setTime(0.3); glb.root.updateMatrixWorld(true); return glb.mouth.getWorldPosition(new THREE.Vector3()).sub(glb.root.position).divideScalar(glb.root.scale.x); }));
}
// A body that goes down lies on the street with whatever of it is lowest, on every rig: the hips are moved, key by key, by
// how far the lowest point of the skin is off the ground
function lieDown(glb, clip, def) {
  if (!glb.rest?.mesh) return;
  const mesh = glb.rest.mesh, g = mesh.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = J.count, every = max(1, Math.floor(n / 1100)), v = new THREE.Vector3(), skin = [];
  // (not the arms: a hand under it would prop the whole body up)
  for (let i = 0; i < n; i += every) { let k = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c; if (!/Arm|Hand/.test(glb.rest.names[J.getComponent(i, k)])) skin.push(i); }
  const track = clip.tracks.find((t) => t.name === 'Hips.position'), out = track.values.slice();
  posed(glb, clip, (m) => {
    for (let k = 0; k < track.times.length; k++) {
      const w = ramp(track.times[k], def.ground - 0.35, def.ground);
      if (!w) continue;
      m.setTime(Math.min(track.times[k], clip.duration - 1e-4)); glb.root.updateMatrixWorld(true); mesh.skeleton.update();
      let low = Infinity;
      for (const i of skin) low = Math.min(low, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
      out[k * 3 + 1] -= w * (low - glb.root.position.y) / glb.rest.unit;
    }
  });
  track.values.set(out);
}

// ---------------------------------------------------------------------------
// Laid over the clips, after the mixer has posed the frame
// ---------------------------------------------------------------------------
// The mixer writes a bone only when its value changes, so whatever is turned here is put back first (unpose, before
// the mixer): it would pile up in a frame that stands still (a hit-stop, a held last frame).
/** Remember a bone as the clips left it this frame. */
export function touch(glb, bone) {
  const L = (glb._over ||= { n: 0, items: [] });
  for (let i = 0; i < L.n; i++) if (L.items[i].bone === bone) return;
  const it = L.items[L.n] || (L.items[L.n] = { bone: null, q: new THREE.Quaternion() });
  it.bone = bone; it.q.copy(bone.quaternion); L.n++;
}
/** Take back everything laid over the clips in the last frame. */
export function unpose(glb) {
  const L = glb && glb._over;
  if (!L) return;
  for (let i = 0; i < L.n; i++) L.items[i].bone.quaternion.copy(L.items[i].q);
  L.n = 0;
}
const _f = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion(), _one = new THREE.Quaternion();
const _Y = new THREE.Vector3(0, 1, 0);
/** bone's world orientation = q (its parent's matrix is up to date). */
function setWorld(bone, q) { bone.quaternion.copy(bone.parent.getWorldQuaternion(_p).invert().multiply(q)); }
/** Turn the neck and head so that the mouth points along the world direction dir (a unit vector), by weight w; never further than it can crane. */
export function aimHead(glb, dir, w) {
  const m = glb.mouth, neck = glb.rest && glb.rest.bones[glb.rest.index.neck];
  if (!m || !neck || !(w > 0.001)) return;
  neck.updateWorldMatrix(true, true);
  m.getWorldQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(_q); // (the mouth's own frame looks along +z)
  _q.setFromUnitVectors(_f, _d.copy(dir).normalize());
  const a = 2 * Math.acos(Math.min(1, abs(_q.w)));
  if (a < 1e-3) return;
  _q.slerp(_one, 1 - w * Math.min(1, 0.7 / a));
  touch(glb, neck);
  setWorld(neck, neck.getWorldQuaternion(_w).premultiply(_q));
  neck.updateMatrixWorld(true);
}
/** Turn the body from the waist up by a (rad, + = to its left): the blow goes where it is aimed, the legs where they walk. */
export function twistSpine(glb, a) {
  if (!glb.rest || abs(a) < 0.002) return;
  _q.setFromAxisAngle(_Y, a / 3);
  for (const name of SPINE) {
    const b = glb.rest.bones[glb.rest.index[name]];
    if (!b) return;
    touch(glb, b);
    b.updateWorldMatrix(true, false);
    setWorld(b, b.getWorldQuaternion(_w).premultiply(_q));
  }
}
const SPINE = ['Spine02', 'Spine01', 'Spine'];

// ---- the arm that takes hold of things (grabThrow.js) ----
const _S = new THREE.Vector3(), _T = new THREE.Vector3(), _mid = new THREE.Vector3(), _bend = new THREE.Vector3(), _rq = new THREE.Quaternion(), _ri = new THREE.Quaternion();
const _du = new THREE.Quaternion(), _dl = new THREE.Quaternion(), _dh = new THREE.Quaternion(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m1 = new THREE.Matrix4();
/** Orientation whose x is `along` and whose y is `face` made square to it. */
function basis(out, along, face) {
  _x.copy(along).normalize(); _y.copy(face).addScaledVector(_x, -face.dot(_x)).normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m1.makeBasis(_x, _y, _z));
}
/** The right arm of a loaded kaiju and its hand, or null: { arm (animRig's chain), len, palm (from the wrist to the middle of the
 *  hand, u, bind pose), grip (undoes the hand's bind frame: along the fingers, out of the palm), axis (along the forearm) }. */
export function rightHand(glb) {
  if (!glb) return null;
  if (glb._hand !== undefined) return glb._hand;
  const rig = rigFor(glb), rest = glb.rest;
  if (!rig || !rest.mesh) return (glb._hand = null);
  const arm = rig.R.arm[1], mesh = rest.mesh, g = mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, h = arm.iEnd, f = arm.iLo;
  const wrist = rest.wp[h], axis = wrist.clone().sub(rest.wp[f]).normalize();
  // the middle of the skin past the wrist, in the bind pose (the hand bone itself is the wrist: what was held sat inside it)
  const palm = new THREE.Vector3(), v = new THREE.Vector3(), M = {}, n = { [h]: 0, [f]: 0 }, skin = [];
  for (const b of [h, f]) M[b] = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[b], mesh.bindMatrix);
  for (let i = 0; i < P.count; i += 3) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c;
    const b = J.getComponent(i, k);
    if (b !== h && b !== f) continue;
    v.fromBufferAttribute(P, i).applyMatrix4(M[b]).multiplyScalar(rest.unit).applyQuaternion(rest.wq[b]).add(rest.wp[b]).sub(wrist);
    if (v.dot(axis) > 0) { palm.add(v); n[b]++; skin.push(v.x, v.y, v.z); }
  }
  if (!(n[h] + n[f] > 8)) return (glb._hand = null);
  palm.divideScalar(n[h] + n[f]);
  const face = new THREE.Vector3(0, 0, -1).cross(palm).negate().normalize();
  // (how thick the hand is over that point: things lie on the skin, not on the bone)
  let thick = 0.4;
  for (let i = 0; i < skin.length; i += 3) {
    v.set(skin[i], skin[i + 1], skin[i + 2]).sub(palm);
    const up = v.dot(face);
    if (v.addScaledVector(face, -up).lengthSq() < 1) thick = max(thick, up);
  }
  // (stiff: Mechra's hand is part of his forearm, only the claws turn at the wrist)
  return (glb._hand = { arm, len: arm.len, palm, axis, facing: new THREE.Vector3(0, 1, 0), thick, stiff: n[f] > n[h], grip: basis(new THREE.Quaternion(), palm, face).invert() });
}
const _R = new THREE.Vector3(), _F = new THREE.Vector3(), _at = new THREE.Vector3(), _al = new THREE.Vector3(), _fc = new THREE.Vector3(), _po = new THREE.Vector3();
/**
 * The carrying arm, for grabThrow.js: `up` 0 the hand down at the world point `low` (null: as far down in front as it goes), 1 held up
 * beside the head with the palm flat under what lies on it; w: how much of the arm is taken from the clip; yaw: the way it is aimed.
 * out: where the palm is; rightHand(glb).facing: the way it looks. False when this kaiju has no arm to do it with.
 */
export function carryArm(glb, yaw, low, up, w, out) {
  const H = rightHand(glb);
  if (!H) return false;
  const L = H.len * glb.root.scale.x / 18;
  _F.set(sin(yaw), 0, cos(yaw)); _R.set(-cos(yaw), 0, sin(yaw));
  shoulderAt(glb, _at);
  _d.copy(_at);
  // held up: out from the shoulder and over it, the hand bent back into a tray (a stiff hand: the forearm level, claws ahead)
  if (H.stiff) { _at.addScaledVector(_R, 0.6 * L).addScaledVector(_Y, 0.22 * L).addScaledVector(_F, 0.82 * L); _al.copy(_F).multiplyScalar(0.9).addScaledVector(_R, 0.3).addScaledVector(_Y, 0.3); }
  else { _at.addScaledVector(_R, 0.42 * L).addScaledVector(_Y, 0.62 * L).addScaledVector(_F, 0.3 * L); _al.copy(_R).multiplyScalar(0.9).addScaledVector(_F, -0.3).addScaledVector(_Y, 0.15); }
  _fc.copy(_Y);
  if (up < 1) {
    // reaching down for it: the palm over it, the fingers ahead
    if (low) _f.copy(low); else _f.copy(_d).addScaledVector(_F, 0.7 * L).addScaledVector(_Y, -0.9 * L);
    _f.sub(_d); if (_f.length() > 1.12 * L) _f.setLength(1.12 * L); _f.add(_d);
    const s = smooth(up);
    _at.lerpVectors(_f, _at, s).addScaledVector(_F, sin(PI * s) * 0.25 * L);
    _f.sub(_d).setY(0).normalize().multiplyScalar(0.8).addScaledVector(_Y, -0.5); _al.lerpVectors(_f, _al, s);
    _fc.set(0, -1, 0).addScaledVector(_F, 0.3).lerp(_Y, s).addScaledVector(_R, 0.9 * sin(PI * s)); // (over by the thumb's side)
  }
  _po.copy(_R).addScaledVector(_Y, H.stiff ? -1.4 : -0.7).addScaledVector(_F, -0.2);
  reachHand(glb, _at, _al, _fc, _po, w, out);
  H.facing.copy(_fc).addScaledVector(_al, -_fc.dot(_al) / _al.lengthSq()).normalize();
  return true;
}
/** The world position of the right shoulder. */
export function shoulderAt(glb, out) { const b = glb.rest.bones[rightHand(glb).arm.iUp]; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }
/**
 * Bring the right palm to the world point `at`, the fingers along `along` and the palm facing `face` (world directions), the
 * elbow toward `pole`; by weight w. out: where the palm then is.
 */
export function reachHand(glb, at, along, face, pole, w, out) {
  const H = rightHand(glb), { arm } = H, rest = glb.rest, up = rest.bones[arm.iUp], lo = rest.bones[arm.iLo], hand = rest.bones[arm.iEnd], k = glb.root.scale.x / 18;
  if (w > 0.001) {
    glb.root.getWorldQuaternion(_rq); _ri.copy(_rq).invert();
    shoulderAt(glb, _S);
    basis(_dh, along, face).multiply(H.grip);                                         // the hand, against how it is bound
    _T.copy(H.palm).multiplyScalar(-k).applyQuaternion(_dh).add(at).sub(_S).applyQuaternion(_ri).divideScalar(k); // the wrist, from the shoulder
    twoBone(arm, _zero, _T, _bend.copy(pole).applyQuaternion(_ri), _du, _dl, _mid);
    _du.premultiply(_rq); _dl.premultiply(_rq);
    // (the forearm rolls with the hand, two thirds of the way: all of it at the wrist wrings the skin)
    _q.copy(_dl).invert().multiply(_dh);
    _q.setFromAxisAngle(H.axis, (H.stiff ? 1 : 0.66) * 2 * Math.atan2(_q.x * H.axis.x + _q.y * H.axis.y + _q.z * H.axis.z, _q.w));
    _dl.multiply(_q);
    lay(glb, up, _du.multiply(rest.wq[arm.iUp]), w); lay(glb, lo, _dl.multiply(rest.wq[arm.iLo]), w); lay(glb, hand, _dh.multiply(rest.wq[arm.iEnd]), w);
  }
  hand.updateWorldMatrix(true, false);
  hand.getWorldQuaternion(_w).multiply(_q.copy(rest.wq[arm.iEnd]).invert());
  return out.copy(H.palm).multiplyScalar(k).applyQuaternion(_w).add(_S.setFromMatrixPosition(hand.matrixWorld));
}
const _zero = new THREE.Vector3();
function lay(glb, bone, q, w) {
  touch(glb, bone);
  const l = _w.copy(bone.parent.getWorldQuaternion(_p).invert().multiply(q));
  if (w >= 1) bone.quaternion.copy(l); else bone.quaternion.slerp(l, w);
  bone.updateWorldMatrix(false, false);
}
