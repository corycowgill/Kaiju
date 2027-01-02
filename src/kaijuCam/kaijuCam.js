// KAIJU CAM: the run, kept. Every Havoc run is taped as it is played (tape.js); its big
// moments are logged as they happen (highlights.js). When the run ends, the result screen
// stands over the highlights instead of a blank backdrop: the best moments of the run,
// shot by the director (director.js) from the street, round the kaiju and from the air,
// the big ones in slow motion, the fall of the kaiju last. WATCH REPLAY opens the theater:
// the whole run on a timeline with its highlights marked, played, paused, scrubbed, slowed
// down or sped up, from the director's cameras, round the kaiju, from a free camera that
// flies anywhere, from behind it or through its eyes. Only the last run is kept: the next
// one starts a new tape.

import * as THREE from 'three';
import { createTape } from './tape.js';
import { createMomentLog, buildClips, pickReel } from './highlights.js';
import { planShots, shotPose, clipRate } from './director.js';

const OUTRO = 3.0;                 // s of the end recorded after the result (the kaiju's fall)
const SPEEDS = [0.25, 0.5, 1, 2, 4];
const MODES = [
  ['director', 'DIRECTOR'], ['orbit', 'ORBIT'], ['free', 'FREE CAM'], ['chase', 'CHASE'], ['eyes', 'KAIJU EYES'],
];
const HELP = 'SPACE play · ←/→ seek · [ ] highlights · 1-5 cameras · drag orbit · WASD QE fly (free cam) · H hide';
const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };

/**
 * deps: {
 *   scene, camera, canvas,
 *   kaiju(): the player's kaiju ({ root, head }) or null,
 *   excluded(node): true for what the game redraws from other state each frame,
 *   insideBuilding({x,y,z}, t) -> bool, clear(from, to, t) -> bool: the city as it stood at run time t,
 *   onDrive(): the replay takes the scene over (wake what was asleep off screen),
 *   worldTime(t?): the run's world clock (read, or set while the replay plays),
 *   extraArrays(tape): registers game-side arrays and channels (rubble, crowds) as they appear,
 *   afterView(): after the scene was set to a moment (mark culled pools dirty...),
 *   onOpen(open): the theater opened / closed (the game hides its result screen and HUD),
 *   sims: [{ id, window (s a thrown thing lives), reset(), emit(args), tick(dt, worldTime) }]: the
 *     particle pools, played again from their recorded emissions (simEvent) instead of taped,
 *   t(text): translation, mobile: bool,
 * }
 */
export function createKaijuCam(deps) {
  const tape = createTape({
    rate: deps.mobile ? 15 : 20, budget: deps.mobile ? 70e6 : (typeof navigator !== 'undefined' && navigator.deviceMemory >= 8 ? 340e6 : 200e6),
    excluded: deps.excluded, keepBones: (root) => !!deps.kaiju() && root === deps.kaiju().root,
  });
  const log = createMomentLog();
  const T = deps.t || ((s) => s);
  let phase = 'idle';   // idle | rec | outro | reel | theater | stopped
  let clock = 0, outroT = 0, w0 = 0, wEnd = 0;
  // the kaiju's root at each sample, for the director to plan with without moving the scene
  const track = { t: [], x: [], y: [], z: [], yaw: [] };
  let clips = [], reel = [];
  // ---- the particle pools: what was thrown when, thrown again on playback
  const sims = deps.sims || [], simById = Object.fromEntries(sims.map((s) => [s.id, s]));
  const simW = sims.reduce((m, s) => Math.max(m, s.window || 3), 0);
  const ev = { t: [], id: [], a: [] };
  let simT = null, simI = 0;
  function simEvent(id, args) {
    if (phase !== 'rec' && phase !== 'outro') return;
    ev.t.push(clock); ev.id.push(id); ev.a.push(args);
  }
  function simTo(t) {
    if (!sims.length) return;
    if (simT === null || t < simT - 1e-6 || t - simT > 1) {
      for (const s of sims) s.reset();
      simT = Math.max(tape.t0, t - simW);
      let lo = 0, hi = ev.t.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (ev.t[m] < simT) lo = m + 1; else hi = m; }
      simI = lo;
    }
    while (simT < t - 1e-6) {
      const end = Math.min(t, simT + 1 / 30), step = end - simT;
      while (simI < ev.t.length && ev.t[simI] <= end) { simById[ev.id[simI]]?.emit(ev.a[simI]); simI++; }
      for (const s of sims) s.tick(step, w0 + end);
      simT = end;
    }
  }
  function simClear() { for (const s of sims) s.reset(); simT = null; }

  // ================================================================== recording
  function begin() {
    reset();
    const k = deps.kaiju();
    if (!k) return false;
    clock = 0; cutAt = -1e9; tape.budget = fullBudget; // (a run that ran short does not shorten the next one's)
    tape.start(deps.scene, clock);
    w0 = deps.worldTime ? deps.worldTime() : 0;
    phase = 'rec';
    return true;
  }
  /** Once a frame in a run (dt: the run's own step, slow motion included) */
  function frame(dt) {
    if (phase !== 'rec' && phase !== 'outro') return;
    clock += Math.max(0, dt || 0);
    // (while the game is hard at work, which is as soon as it misses more than a frame in ten of a 60 Hz screen's,
    // the samples come 12 a second, not 20: each costs some milliseconds, and the film is
    // blended from one to the next anyway)
    const now = performance.now(), ms = Math.min(100, now - lastNow); lastNow = now;
    if (ms > 0) { frameMs += (ms - frameMs) * 0.05; busy = frameMs > (busy ? 17.3 : 18.2); tape.pace = busy ? 1.6 : 1; }
    if (tape.wants(clock)) deps.extraArrays?.(tape);
    // (the browser's memory runs short: the tape gives half of itself back, the oldest half, and
    // goes on. Once in half a minute: what is let go shows in the browser's count only after it has
    // tidied up, and halving again and again meanwhile left no replay at all)
    if (phase === 'rec' && ++memCheck % 40 === 0 && clock - cutAt > 30 && memoryTight()) {
      cutAt = clock; tape.budget = Math.max(30e6, Math.min(tape.budget, tape.bytes) * 0.5);
    }
    if (tape.sample(clock)) {
      const k = deps.kaiju();
      if (k) { const p = k.root.position; track.t.push(clock); track.x.push(p.x); track.y.push(p.y); track.z.push(p.z); track.yaw.push(k.root.rotation.y); }
    }
  }
  /** A moment worth seeing: kind (highlights.js MOMENTS), where, how big (0..~2) */
  function moment(kind, x, y, z, size, label) {
    if (phase !== 'rec' && phase !== 'outro') return;
    log.add(kind, clock, x, y, z, size, label);
  }
  /** The run is over (the result screen is up): the end goes on being taped for OUTRO s */
  function end(label) {
    if (phase !== 'rec') return;
    const k = deps.kaiju();
    if (k) { const p = k.root.position; log.add('death', clock, p.x, p.y + 15, p.z, 1, label || 'FINAL STAND'); }
    phase = 'outro'; outroT = 0;
  }
  const fullBudget = tape.budget;
  let frameMs = 16.7, lastNow = 0, busy = false;
  let memCheck = 0, cutAt = -1e9; // (cutAt: when the tape last gave half of itself back)
  function memoryTight() {
    const m = typeof performance !== 'undefined' && performance.memory;
    return !!(m && m.jsHeapSizeLimit && m.usedJSHeapSize > m.jsHeapSizeLimit * 0.72);
  }
  /** No replay of this run (no room for it, or it was turned off in the middle) */
  function giveUp() { if (phase === 'idle' || phase === 'off') return; reset(); phase = 'off'; }
  function finishTape() {
    tape.stop();
    wEnd = deps.worldTime ? deps.worldTime() : 0;
    clips = buildClips(log.list, tape.t0, tape.t1);
    reel = pickReel(clips);
    phase = reel.length ? 'reel' : 'stopped';
    if (phase === 'reel') startReel();
  }

  function kaijuAt(t) {
    const n = track.t.length;
    if (!n) return null;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (track.t[m] <= t) lo = m; else hi = m - 1; }
    const i = lo, j = Math.min(n - 1, i + 1), a = track.t[i], b = track.t[j];
    const u = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0;
    return { x: track.x[i] + (track.x[j] - track.x[i]) * u, y: track.y[i] + (track.y[j] - track.y[i]) * u, z: track.z[i] + (track.z[j] - track.z[i]) * u, yaw: track.yaw[i] };
  }
  const kaijuTall = () => { const k = deps.kaiju(); return (k && k._camH) || 32; };
  // a camera spot is good when it is not inside a building (as it stood) and sees its target
  // (t: the city as it stood then)
  const spotClear = (p, at, t) => !deps.insideBuilding?.(p, t) && (!deps.clear || deps.clear(p, at, t));

  // ================================================================== camera
  const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55, near: 0.5, on: false };
  const _o = { pos: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };
  /** The game's camera update asks first: true when Kaiju Cam framed the shot */
  function applyCamera(camera) {
    if (!cam.on || !(phase === 'reel' || phase === 'theater')) return false;
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    const near = phase === 'theater' && th.mode === 'eyes' ? 1.6 : 0.5;
    if (camera.fov !== cam.fov || camera.near !== near) { camera.fov = cam.fov; camera.near = near; camera.updateProjectionMatrix(); }
    return true;
  }
  /** The scene stands at run time t: the world clock with it (scorch fades, the look layer) */
  function viewAt(t) {
    // (a long jump is spread over frames: ~3 s of a heavy run a frame)
    const there = tape.seek(t, 60);
    ui.busy(!there);
    if (!there) { deps.midView?.(); return false; }
    simTo(t);
    deps.worldTime?.(Math.min(w0 + t, wEnd || Infinity));
    deps.afterView?.();
    return true;
  }
  /** ahead: the scene does not stand at t yet (a rewind takes some frames): by the taped track, so the camera is in its place meanwhile */
  function poseFromShot(shot, t, ahead = false) {
    const k = ahead ? null : deps.kaiju(), r = k ? k.root : null;
    const kp = r ? { x: r.position.x, y: r.position.y, z: r.position.z, yaw: r.rotation.y } : (kaijuAt(t) || { x: 0, y: 0, z: 0, yaw: 0 });
    shotPose(shot, t, kp, _o);
    cam.pos.set(_o.pos.x, Math.max(2, _o.pos.y), _o.pos.z);
    cam.look.set(_o.look.x, _o.look.y, _o.look.z);
  }

  // ================================================================== the reel
  let ri = 0, rt = 0, shots = [], hold = 0;
  function planClip(c) {
    if (!c.shots) c.shots = planShots(c, kaijuAt, (p, at) => spotClear(p, at, c.t0), kaijuTall());
    return c.shots;
  }
  function startReel() {
    deps.onDrive?.();
    ri = 0; rt = reel[0].t0; shots = planClip(reel[0]); hold = 0;
    cam.on = true; cam.fov = 50;
    poseFromShot(shots[0], rt, true); // (it stood at the middle of the map, on the ground, while the tape rewound)
    ui.reel(true); ui.title(reel[0]);
  }
  function stepReel(dtReal) {
    const c = reel[ri];
    if (hold > 0) { hold -= dtReal; if (hold <= 0) nextClip(); return; }
    if (!viewAt(rt)) return;
    rt += dtReal * clipRate(c, rt);
    if (rt >= c.t1) { rt = c.t1; hold = 0.35; }
    const s = shots.find((x) => rt >= x.t0 && rt <= x.t1) || shots[shots.length - 1];
    poseFromShot(s, rt);
    ui.slow(clipRate(c, rt) < 0.9);
  }
  function nextClip() {
    ri = (ri + 1) % reel.length;
    const c = reel[ri];
    rt = c.t0; shots = planClip(c);
    ui.flash(); ui.title(c);
  }

  // ================================================================== the theater
  const th = { t: 0, playing: true, speed: 1, mode: 'director', ui: true,
    free: { p: new THREE.Vector3(), yaw: 0, pitch: -0.25 }, orbit: { yaw: 0.6, pitch: 0.35, dist: 90 }, drag: null, keys: new Set() };
  function openTheater() {
    if (phase !== 'reel' && phase !== 'stopped') return;
    if (!tape.ticks) return;
    phase = 'theater';
    deps.onDrive?.();
    th.keys.clear(); th.drag = null; th.ui = true;
    th.t = tape.t0; th.playing = true; th.speed = 1; th.mode = 'director';
    const k = deps.kaiju();
    if (k) { th.free.p.copy(k.root.position).add(new THREE.Vector3(-60, 45, -60)); th.free.yaw = Math.PI * 0.25; }
    cam.on = true; cam.fov = 60;
    poseFromShot({ kind: 'chase', back: kaijuTall() * 1.6, up: kaijuTall() * 0.9, ly: kaijuTall() * 0.4, t0: 0, t1: 1 }, th.t, true);
    ui.reel(false); ui.theater(true); ui.slow(false);
    deps.onOpen?.(true);
  }
  function closeTheater() {
    if (phase !== 'theater') return;
    phase = reel.length ? 'reel' : 'stopped';
    th.keys.clear(); th.drag = null;
    ui.theater(false);
    deps.onOpen?.(false);
    if (phase === 'reel') startReel(); else { toEnd(); cam.on = false; }
  }
  /** Play / pause; at the end of the run, from the start again */
  function toggle() { if (th.t >= tape.t1 - 0.05) { th.t = tape.t0; th.playing = true; } else th.playing = !th.playing; }
  function seek(t) { th.t = Math.max(tape.t0, Math.min(tape.t1, t)); }
  function jumpClip(dir) {
    const list = clips.length ? clips : reel;
    if (!list.length) return;
    let c;
    if (dir > 0) c = list.find((x) => x.t0 > th.t + 0.5) || list[0];
    else c = [...list].reverse().find((x) => x.t0 < th.t - 1.5) || list[list.length - 1];
    seek(c.t0);
  }
  const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _h = new THREE.Vector3();
  function stepTheater(dtReal) {
    const c = clips.find((x) => th.t >= x.t0 && th.t <= x.t1) || null;
    if (!viewAt(th.t)) { ui.time(th.t, c); return; }
    // (SLOW MOTION says what is on the screen: it kept whatever the highlights had said last, all through the theater)
    const slow = th.mode === 'director' && c ? clipRate(c, th.t) : 1;
    ui.slow(th.playing && slow * th.speed < 0.9);
    if (th.playing) {
      th.t += dtReal * th.speed * slow * (th.speed > 1 && c && th.mode === 'director' ? 0.5 : 1);
      if (th.t >= tape.t1) { th.t = tape.t1; th.playing = false; }
      viewAt(th.t);
    }
    const k = deps.kaiju(), r = k?.root;
    const kp = r ? r.position : _h.set(0, 0, 0);
    const tall = kaijuTall();
    switch (th.mode) {
      case 'director': {
        if (c) { planClip(c); const s = c.shots.find((x) => th.t >= x.t0 && th.t <= x.t1) || c.shots[c.shots.length - 1]; poseFromShot(s, th.t); }
        else { poseFromShot({ kind: 'chase', back: tall * 1.6, up: tall * 0.9, ly: tall * 0.4, t0: 0, t1: 1 }, th.t); }
        cam.fov = 55;
        break;
      }
      case 'orbit': {
        const o = th.orbit;
        cam.look.set(kp.x, kp.y + tall * 0.55, kp.z);
        cam.pos.set(kp.x + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist, kp.y + tall * 0.55 + Math.sin(o.pitch) * o.dist, kp.z + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist);
        if (cam.pos.y < 2) cam.pos.y = 2;
        cam.fov = 55;
        break;
      }
      case 'free': {
        const F = th.free, sp = (th.keys.has('ShiftLeft') || th.keys.has('ShiftRight') ? 180 : 60) * dtReal;
        _f.set(Math.sin(F.yaw) * Math.cos(F.pitch), Math.sin(F.pitch), Math.cos(F.yaw) * Math.cos(F.pitch));
        _r.set(-Math.cos(F.yaw), 0, Math.sin(F.yaw));
        if (th.keys.has('KeyW')) F.p.addScaledVector(_f, sp);
        if (th.keys.has('KeyS')) F.p.addScaledVector(_f, -sp);
        if (th.keys.has('KeyA')) F.p.addScaledVector(_r, -sp);
        if (th.keys.has('KeyD')) F.p.addScaledVector(_r, sp);
        if (th.keys.has('KeyE')) F.p.y += sp;
        if (th.keys.has('KeyQ')) F.p.y -= sp;
        const pad = padState();
        if (pad) { F.p.addScaledVector(_f, -pad.ly * sp * 1.5); F.p.addScaledVector(_r, pad.lx * sp * 1.5); F.yaw -= pad.rx * dtReal * 2; F.pitch = Math.max(-1.4, Math.min(1.4, F.pitch - pad.ry * dtReal * 1.6)); }
        F.p.y = Math.max(2, F.p.y);
        cam.pos.copy(F.p); cam.look.copy(F.p).add(_f);
        cam.fov = 60;
        break;
      }
      case 'eyes': {
        if (k?.head) {
          k.head.getWorldPosition(_h);
          const yaw = r.rotation.y;
          _h.x += Math.sin(yaw) * tall * 0.16; _h.z += Math.cos(yaw) * tall * 0.16; _h.y += tall * 0.05;
          cam.pos.lerp(_h, 0.35);
          cam.look.set(cam.pos.x + Math.sin(yaw) * 100, cam.pos.y - 12, cam.pos.z + Math.cos(yaw) * 100);
        }
        cam.fov = 70;
        break;
      }
      default: { // chase
        if (r) {
          const yaw = r.rotation.y;
          _h.set(kp.x - Math.sin(yaw) * tall * 1.5, kp.y + tall * 0.85, kp.z - Math.cos(yaw) * tall * 1.5);
          cam.pos.lerp(_h, 0.2);
          cam.look.set(kp.x + Math.sin(yaw) * 60, kp.y + tall * 0.45, kp.z + Math.cos(yaw) * 60);
        }
        cam.fov = 60;
      }
    }
    if (th.mode === 'orbit' || th.mode === 'chase' || th.mode === 'director') {
      const pad = padState();
      if (pad && th.mode === 'orbit') { th.orbit.yaw += pad.rx * dtReal * 2; th.orbit.pitch = Math.max(-0.1, Math.min(1.4, th.orbit.pitch + pad.ry * dtReal * 1.4)); }
    }
    ui.time(th.t, c);
  }

  // ================================================================== input
  let _padPrev = [];
  function padState() {
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected) : null;
    if (!p) return null;
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    return { lx: dz(p.axes[0] || 0), ly: dz(p.axes[1] || 0), rx: dz(p.axes[2] || 0), ry: dz(p.axes[3] || 0), pad: p };
  }
  function pollPad() {
    const s = padState();
    if (!s) return;
    const b = s.pad.buttons.map((x) => x.pressed);
    const hit = (i) => b[i] && !_padPrev[i];
    if (phase === 'theater') {
      if (hit(0)) toggle();
      if (hit(1)) closeTheater();
      if (hit(2)) cycleMode(1);
      if (hit(4)) jumpClip(-1);
      if (hit(5)) jumpClip(1);
      if (hit(12)) setSpeed(1); if (hit(13)) setSpeed(-1);
      const lt = s.pad.buttons[6]?.value || 0, rt = s.pad.buttons[7]?.value || 0;
      if (lt > 0.2 || rt > 0.2) { th.playing = false; seek(th.t + (rt - lt) * 0.05 * 8); }
    }
    _padPrev = b;
  }
  function setSpeed(dir) {
    const i = SPEEDS.indexOf(th.speed);
    th.speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? 2 : i) + dir))];
    ui.speed(th.speed);
  }
  function setMode(m) { th.mode = m; ui.mode(m); if (m === 'free') { cam.look.sub(cam.pos).normalize(); th.free.p.copy(cam.pos); th.free.yaw = Math.atan2(cam.look.x, cam.look.z); th.free.pitch = Math.asin(Math.max(-1, Math.min(1, cam.look.y))); } }
  function cycleMode(dir) { const i = MODES.findIndex((m) => m[0] === th.mode); setMode(MODES[(i + dir + MODES.length) % MODES.length][0]); }

  function onKey(e) {
    if (phase !== 'theater') return;
    const down = e.type === 'keydown';
    if (down) th.keys.add(e.code); else th.keys.delete(e.code);
    if (!down) return;
    let used = true;
    switch (e.code) {
      case 'Space': case 'KeyK': toggle(); break;
      case 'ArrowLeft': seek(th.t - (e.shiftKey ? 1 : 5)); break;
      case 'ArrowRight': seek(th.t + (e.shiftKey ? 1 : 5)); break;
      case 'Comma': th.playing = false; seek(th.t - 1 / 20); break;
      case 'Period': th.playing = false; seek(th.t + 1 / 20); break;
      case 'BracketLeft': jumpClip(-1); break;
      case 'BracketRight': jumpClip(1); break;
      case 'Minus': case 'NumpadSubtract': setSpeed(-1); break;
      case 'Equal': case 'NumpadAdd': setSpeed(1); break;
      case 'Digit1': setMode('director'); break;
      case 'Digit2': setMode('orbit'); break;
      case 'Digit3': setMode('free'); break;
      case 'Digit4': setMode('chase'); break;
      case 'Digit5': setMode('eyes'); break;
      case 'KeyC': cycleMode(1); break;
      case 'KeyH': th.ui = !th.ui; ui.hideUI(!th.ui); break;
      case 'Escape': case 'Backspace': closeTheater(); break;
      case 'Home': seek(tape.t0); break;
      case 'End': seek(tape.t1); break;
      default: used = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code);
    }
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  window.addEventListener('blur', () => th.keys.clear());
  // drag: orbit / look; wheel: zoom (orbit) or speed (free)
  const cv = deps.canvas;
  const onDown = (e) => { if (phase !== 'theater') return; th.drag = { x: e.clientX, y: e.clientY }; };
  const onMove = (e) => {
    if (phase !== 'theater' || !th.drag) return;
    const dx = e.clientX - th.drag.x, dy = e.clientY - th.drag.y; th.drag.x = e.clientX; th.drag.y = e.clientY;
    if (th.mode === 'director' || th.mode === 'chase' || th.mode === 'eyes') { setMode('orbit'); const k = deps.kaiju(); if (k) { const d = cam.pos.clone().sub(k.root.position); th.orbit.yaw = Math.atan2(d.z, d.x); th.orbit.dist = Math.max(25, Math.min(260, Math.hypot(d.x, d.z))); } }
    if (th.mode === 'orbit') { th.orbit.yaw += dx * 0.006; th.orbit.pitch = Math.max(-0.1, Math.min(1.45, th.orbit.pitch + dy * 0.005)); }
    else if (th.mode === 'free') { th.free.yaw -= dx * 0.004; th.free.pitch = Math.max(-1.45, Math.min(1.45, th.free.pitch - dy * 0.004)); }
  };
  const onUp = () => { th.drag = null; };
  cv?.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  cv?.addEventListener('wheel', (e) => {
    if (phase !== 'theater') return;
    if (th.mode !== 'orbit') setMode('orbit');
    th.orbit.dist = Math.max(20, Math.min(320, th.orbit.dist * (e.deltaY > 0 ? 1.12 : 0.89)));
    e.preventDefault();
  }, { passive: false });

  // ================================================================== the screen
  const ui = makeUI(T, {
    play: toggle,
    seekFrac: (u) => seek(tape.t0 + (tape.t1 - tape.t0) * u),
    speed: setSpeed, mode: setMode, prev: () => jumpClip(-1), next: () => jumpClip(1),
    exit: closeTheater, hide: () => { th.ui = !th.ui; ui.hideUI(!th.ui); },
    range: () => [tape.t0, tape.t1], clips: () => clips, playing: () => th.playing,
  });

  // ================================================================== per frame (the result screen)
  /** Call every frame once the run is over. Returns true while Kaiju Cam drives the scene
   *  (the game then leaves its kaiju, effects and camera alone). */
  function update(dtReal) {
    if (phase === 'outro') {
      outroT += dtReal;
      frame(dtReal);
      if (outroT >= OUTRO) finishTape();
      return false;
    }
    pollPad();
    if (phase === 'reel') { stepReel(Math.min(0.05, dtReal)); return true; }
    if (phase === 'theater') { stepTheater(Math.min(0.05, dtReal)); return true; }
    return false;
  }
  /** Before the scene is torn down (play again, change fighter, back to the menu) */
  function toEnd() { simClear(); tape.toEnd(); if (deps.worldTime && wEnd) deps.worldTime(wEnd); deps.afterView?.(); }
  function reset() {
    if (phase === 'reel' || phase === 'theater' || phase === 'stopped') toEnd();
    if (phase === 'theater') deps.onOpen?.(false);
    tape.clear(); log.clear(); ev.t.length = ev.id.length = ev.a.length = 0; simT = null;
    track.t.length = track.x.length = track.y.length = track.z.length = track.yaw.length = 0;
    clips = []; reel = []; cam.on = false; phase = 'idle';
    ui.reel(false); ui.theater(false);
  }

  return {
    begin, frame, moment, end, update, reset, giveUp, openTheater, closeTheater, applyCamera, simEvent,
    get phase() { return phase; },
    get recording() { return phase === 'rec' || phase === 'outro'; },
    /** true while the reel or the theater owns the scene */
    get driving() { return phase === 'reel' || phase === 'theater'; },
    /** the theater looks through the kaiju's eyes (the game then leaves its body out of the picture) */
    get eyes() { return phase === 'theater' && th.mode === 'eyes'; },
    get hasReplay() { return (phase === 'reel' || phase === 'stopped') && tape.ticks > 0; },
    get clock() { return clock; },
    stats: () => ({ phase, clock: +clock.toFixed(2), ticks: tape.ticks, bytes: tape.bytes, nodes: tape.nodes, arrays: tape.arrays, channels: tape.channels, moments: log.list.length, clips: clips.length, reel: reel.length, t0: tape.t0, t1: tape.t1 }),
    tape, log,
    /** QA: the reel's and the theater's state */
    qa: () => ({ ri, rt, th: { t: th.t, mode: th.mode, playing: th.playing, speed: th.speed } }),
  };
}

// ================================================================== DOM
function makeUI(T, on) {
  const root = document.createElement('div');
  root.id = 'kcam';
  root.setAttribute('data-l10n-skip', '');
  root.innerHTML = `
    <div class="kc-bars"><i></i><i></i></div>
    <div class="kc-flash"></div>
    <div class="kc-badge"><span class="kc-rec"></span><b>KAIJU CAM</b><span class="kc-sep">·</span><span class="kc-kind"></span></div>
    <div class="kc-call"><div class="kc-call-t"></div><div class="kc-call-s"></div></div>
    <div class="kc-slow">${T('SLOW MOTION')}</div>
    <div class="kc-busy">${T('REWINDING…')}</div>
    <div class="kc-th">
      <div class="kc-top">
        <div class="kc-logo"><span class="kc-rec"></span><b>KAIJU CAM</b> <span>${T('REPLAY')}</span></div>
        <div class="kc-modes"></div>
        <button class="kc-btn kc-exit" type="button">✕ ${T('BACK')}</button>
      </div>
      <div class="kc-bottom">
        <div class="kc-line"><div class="kc-fill"></div><div class="kc-marks"></div><div class="kc-head"></div></div>
        <div class="kc-row">
          <button class="kc-btn kc-prev" type="button" title="[">⏮</button>
          <button class="kc-btn kc-play" type="button">❚❚</button>
          <button class="kc-btn kc-next" type="button" title="]">⏭</button>
          <span class="kc-time">0:00 / 0:00</span>
          <span class="kc-now"></span>
          <span class="kc-speeds"></span>
          <button class="kc-btn kc-hide" type="button" title="H">${T('HIDE')}</button>
        </div>
        <div class="kc-help">${T(HELP)}</div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const modes = $('.kc-modes');
  for (const [id, name] of MODES) {
    const b = document.createElement('button'); b.className = 'kc-btn kc-mode'; b.type = 'button'; b.dataset.mode = id; b.textContent = T(name);
    b.addEventListener('click', () => on.mode(id)); modes.appendChild(b);
  }
  const speeds = $('.kc-speeds');
  for (const s of SPEEDS) {
    const b = document.createElement('button'); b.className = 'kc-btn kc-speed'; b.type = 'button'; b.dataset.speed = s; b.textContent = s + '×';
    b.addEventListener('click', () => { const cur = SPEEDS.indexOf(+root.dataset.speed || 1); on.speed(SPEEDS.indexOf(s) - cur); }); speeds.appendChild(b);
  }
  $('.kc-play').addEventListener('click', on.play);
  $('.kc-prev').addEventListener('click', on.prev);
  $('.kc-next').addEventListener('click', on.next);
  $('.kc-exit').addEventListener('click', on.exit);
  $('.kc-hide').addEventListener('click', on.hide);
  const line = $('.kc-line');
  let scrubbing = false;
  const scrub = (e) => { const r = line.getBoundingClientRect(); on.seekFrac(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); };
  line.addEventListener('pointerdown', (e) => { scrubbing = true; line.setPointerCapture?.(e.pointerId); scrub(e); e.stopPropagation(); });
  line.addEventListener('pointermove', (e) => { if (scrubbing) scrub(e); });
  line.addEventListener('pointerup', () => { scrubbing = false; });
  let marked = -1, lastSec = -1;
  /** The fixed words, in the language of the moment (it can be changed between two runs of one visit) */
  function words() {
    for (const [s, t] of [['.kc-slow', 'SLOW MOTION'], ['.kc-busy', 'REWINDING…'], ['.kc-logo span:last-child', 'REPLAY'], ['.kc-hide', 'HIDE'], ['.kc-help', HELP]]) $(s).textContent = T(t);
    $('.kc-exit').textContent = '✕ ' + T('BACK');
    for (const [id, name] of MODES) modes.querySelector(`[data-mode="${id}"]`).textContent = T(name);
  }
  const api = {
    reel(onR) { if (onR) words(); root.classList.toggle('kc-reel-on', !!onR); },
    theater(onT) {
      if (onT) words();
      root.classList.toggle('kc-th-on', !!onT);
      root.classList.remove('kc-noui');
      if (onT) { marked = -1; api.mode('director'); api.speed(1); }
    },
    title(c) {
      $('.kc-call-t').textContent = T(c.label || c.title);
      $('.kc-call-s').textContent = c.moments && c.moments.length > 2 ? `${c.moments.length} ${T('MOMENTS')}` : '';
      $('.kc-kind').textContent = T('HIGHLIGHTS');
      const call = $('.kc-call'); call.classList.remove('kc-pop'); void call.offsetWidth; call.classList.add('kc-pop');
    },
    flash() { const f = $('.kc-flash'); f.classList.remove('kc-go'); void f.offsetWidth; f.classList.add('kc-go'); },
    slow(onS) { root.classList.toggle('kc-slow-on', !!onS); },
    busy(onB) { root.classList.toggle('kc-busy-on', !!onB); },
    mode(m) { for (const b of modes.children) b.classList.toggle('on', b.dataset.mode === m); },
    speed(s) { root.dataset.speed = s; for (const b of speeds.children) b.classList.toggle('on', +b.dataset.speed === s); },
    hideUI(h) { root.classList.toggle('kc-noui', !!h); },
    time(t, clip) {
      const [a, b] = on.range();
      const cl = on.clips();
      if (marked !== cl.length) {
        marked = cl.length;
        const marks = $('.kc-marks'); marks.textContent = '';
        for (const c of cl) {
          const m = document.createElement('i'); m.style.left = `${((c.peak - a) / Math.max(0.01, b - a)) * 100}%`;
          m.className = c.w >= 8 ? 'big' : c.w >= 4 ? 'mid' : '';
          m.title = c.title; m.addEventListener('pointerdown', (e) => { e.stopPropagation(); on.seekFrac((c.t0 - a) / Math.max(0.01, b - a)); });
          marks.appendChild(m);
        }
      }
      const u = (t - a) / Math.max(0.01, b - a);
      $('.kc-fill').style.width = `${u * 100}%`;
      $('.kc-head').style.left = `${u * 100}%`;
      const sec = Math.floor(t * 4);
      if (sec !== lastSec) {
        lastSec = sec;
        $('.kc-time').textContent = `${fmt(t - a)} / ${fmt(b - a)}`;
        $('.kc-now').textContent = clip ? T(clip.label || clip.title) : '';
      }
      const icon = on.playing() ? '❚❚' : '▶';
      if ($('.kc-play').textContent !== icon) $('.kc-play').textContent = icon;
    },
  };
  return api;
}
