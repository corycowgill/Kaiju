// The first visit: a run of Havoc on a few blocks of the real Loop (levels/chicago.js loadFirstLayout), in the game itself:
// its buildings and how they break, its traffic, tanks, powers, controls and light. This is what is only here: the way in
// (black, the city, the title over it), one thing to do after the other, and the way out to the menu.
// index.html decides who gets it (window.__taste); which lessons, and when one is learned: firstStreetSteps.js.
import * as THREE from 'three';
import { createLessons, firstLanguage, texts, STEPS } from './firstStreetSteps.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const OPEN = { still: 1.3, fly: 5, hands: 2.8, first: 3.4 }; // (seconds from the first frame shown: the camera sets off, for what is made ready behind the logo holds a frame up here and there; it is down, the controls answer, the first lesson. The logo goes by itself: index.html)
const END = { see: 6.5, black: 1.5, stay: 2.4 }; // (s: the last blow is watched, the picture goes, the last line stands; then the menu's page takes it over)
const LOOK = 2.5; // (s: a look round through its eyes, nothing on the screen but that, before the way back is shown)
const READ = 2.2; // (s: the title stands at least this long before the city shows behind it)

/** g: what game.js lends (its state and world, the hand, the keys' names, the marker light...). */
export function createFirstStreet(g) {
  const { state, world, scene, control } = g, taste = window.__taste, el = $('first-taste');
  let stored = null; try { stored = localStorage.getItem('kaiju_language_v1'); } catch { /* none */ }
  const lang = firstLanguage(stored, navigator.languages || [navigator.language]), t = texts(lang);
  if (!stored && lang !== 'en') g.i18n.setLanguage(lang);
  let at = -1, clock = 0, walked = null, tanks = [], bus = null, target = null, thrown = 0, left = false, after = 0, shown = '', pad = false, padWas = false, marked = null, parked = 0, quiet = 0;
  const lessons = createLessons((s) => { if (s) g.audio.tone(660, 0.09); begin(s); say(); });
  const at0 = new THREE.Vector3(), from = new THREE.Vector3(), look = new THREE.Vector3(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), on: false };

  if (lang !== 'en') $('ft-hello').textContent = t('WELCOME TO'); $('ft-skip').firstElementChild.textContent = t('SKIP TUTORIAL'); { const q = $('quit-btn'); if (q) q.textContent = t('SKIP TUTORIAL'); }
  taste.cry = t('LET THE / DESTRUCTION / BEGIN!!!');

  // ---- what each lesson puts in the street
  const me = () => state.kaiju.root.position, ahead = (p) => { const k = me(), d = Math.hypot(p.x - k.x, p.z - k.z) || 1; return ((p.x - k.x) * Math.sin(state.yaw) + (p.z - k.z) * Math.cos(state.yaw)) / d; };
  const inPlay = (p, pad2 = 4) => p.x > world.bounds.minX + pad2 && p.x < world.bounds.maxX - pad2 && p.z > world.bounds.minZ + pad2 && p.z < world.bounds.maxZ - pad2;
  /** Places in the street in front of the kaiju (a little to one side: it hides what is straight ahead), the best first; apart: how far they are from one another. */
  function places(r0, r1, n, apart = 9) {
    const k = me(), coming = world.buildings.filter((b) => b.destroyed || b.hp < b.maxHp), under = (p) => coming.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.min(30, b.h * 0.7) + 5); // (where one is about to fall)
    const all = g.streetPoints(k.x, k.z, r0, r1, 5).filter((p) => p.wide > 6 && inPlay(p)).map((p) => ({ ...p, score: (1 - Math.abs(ahead(p) - 0.9)) * 3 - (under(p) ? 2 : 0) - p.d / r1 + (Math.abs(p.dx * Math.sin(state.yaw) + p.dz * Math.cos(state.yaw)) > 0.8 ? 0.6 : 0) })).sort((a, b) => b.score - a.score), out = [];
    for (const p of all) { if (out.length >= n) break; if (out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= apart) && tanks.every((e) => e.dead || Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) > apart)) out.push(p); }
    return out;
  }
  function sendTanks(n, r0, r1) {
    for (const p of places(r0, r1, n)) {
      const e = new g.Tank(p.x - p.dz * 1.4, p.z + p.dx * 1.4), k = me();
      e.root.rotation.y = Math.atan2(k.x - p.x, k.z - p.z); e.cooldown = 3 + Math.random() * 2; // (no shot before it has been seen)
      scene.add(e.root); world.enemies.push(e); g.restrictShadowCasters(e.root); tanks.push(e);
    }
  }
  const standing = () => tanks.filter((e) => !e.dead);
  function pickBuilding() {
    const k = me();
    const c = world.buildings.filter((b) => !b.destroyed && b.group && !b.isBridge && !b.isFence && b.h > 5 && b.h < 34 && inPlay(b, 0)).map((b) => { const d = Math.hypot(b.x - k.x, b.z - k.z); return { b, s: ahead(b) * 26 - d - Math.abs(b.h - 16) * 0.5 }; }).sort((x, y) => y.s - x.s)[0];
    return c ? c.b : null;
  }
  /** A bus to pick up, in the street ahead (once more if a falling building lands on it first). */
  function park() {
    const p = places(18, 46, 1)[0] || places(12, 80, 1)[0]; parked = world.time;
    if (p && (bus = g.standCar(scene, 'cta_bus', p))) state.cars.push(bus);
  }
  function begin(s) {
    target = null; after = 0; marked = null; quiet = s?.id === 'back' ? at + LOOK : 0;
    if (!s) { g.audio.tone(880, 0.16); return; }
    if (s.id === 'smash') target = pickBuilding();
    if (s.id === 'grab') park();
    if (s.id === 'throw') { if (!standing().length) sendTanks(2, 34, 62); }
    if (s.id === 'beam') sendTanks(Math.max(0, 3 - standing().length), 28, 66);
    if (s.id === 'ult') state.cooldowns.ult = 0;
  }
  /** Where the lesson is, for the shaft of light over it: { x, z } or null. */
  function goal() {
    const s = lessons.now()?.id;
    if (s === 'smash') { if (!target || target.destroyed) target = pickBuilding(); return target; }
    if (s === 'grab') return bus && !bus.dead ? bus.root.position : null;
    if (s === 'throw' || s === 'beam') { const k = me(); let best = null, bd = Infinity; for (const e of standing()) { const d = Math.hypot(e.root.position.x - k.x, e.root.position.z - k.z) + (e === marked ? -12 : 0); if (d < bd && !e._held) { bd = d; best = e; } } marked = best; return best && best.root.position; }
    return null;
  }

  // ---- the line on the screen
  const chip = (s) => `<kbd>${String(s).replace(/[<&]/g, '')}</kbd>`;
  function keys(s) {
    if (g.touchUI) return `<em>${(s.act && document.querySelector(`.power-wrap.${s.act} .lbl`)?.textContent || t(s.label)).replace(/[<&]/g, '')}</em>`; // (a power is called what its button says)
    if (!s.act) return pad ? chip('L') : ['fwd', 'left', 'back', 'right'].map((a) => chip(g.key(a))).join('');
    return chip(pad ? g.padName(g.pad(s.act)) : g.key(s.act));
  }
  function fill(s) {
    $('ft-line').textContent = t(s.say); $('ft-keys').innerHTML = keys(s);
    $('ft-dots').innerHTML = STEPS.map((_, i) => `<i${i < lessons.index ? ' class="d"' : i === lessons.index ? ' class="n"' : ''}></i>`).join('');
  }
  /** The lesson's line and the word over a car, drawn once behind the logo, too faint to see: either's first drawing holds the picture up for a tenth of a second. */
  function rehearse() {
    fill(lessons.now()); const car = $('grab-prompt'); if (!car) return;
    const write = (what, key) => { car.querySelector('.what').textContent = what; car.querySelector('.kk').textContent = key; car.hidden = !what; };
    write('GRAB CAR', 'E'); setTimeout(() => { if (at < OPEN.hands) write('', ''); }, 700);
  }
  function say() {
    const s = at > OPEN.first && at >= quiet && !left ? lessons.now() : null, box = $('ft-say'), line = s ? `${s.id}|${pad}` : '';
    if (line === shown) return; shown = line;
    for (const o of document.querySelectorAll('.ft-now')) o.classList.remove('ft-now');
    if (!s) { box.classList.remove('on'); return; }
    fill(s); box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    const hud = { move: 'joystick', smash: 'attack-btn', eyes: 'view-btn', back: 'view-btn', grab: 'grab-btn', throw: 'grab-btn', beam: 'pw-beam', ult: 'pw-ult' }[s.id];
    if (hud) $(hud)?.classList.add('ft-now');
  }

  function hands(on) { Object.assign(control, { move: on ? 1 : 0, melee: on, powers: on, ult: on, look: on }); }
  let haste = 1; const hurry = () => { if (at >= 0.6 && at < OPEN.hands) haste = 1.8; }; // (a key on the way in: the rest of it goes faster)
  for (const e of ['keydown', 'pointerdown']) window.addEventListener(e, (ev) => { if (ev.target?.id !== 'ft-skip') { g.audio.init?.(); g.audio.resume?.(); hurry(); } });
  window.addEventListener('gamepadconnected', () => { pad = true; say(); }); window.addEventListener('keydown', () => { if (pad) { pad = false; say(); } });

  return {
    get lessons() { return lessons; }, get time() { return at; }, get tanks() { return tanks; }, get bus() { return bus; }, get goal() { return goal(); },
    hold: 0, // (tools/make_first_still.mjs: the way in stands still here)
    /** The run is set up, still behind the black. */
    start() { state.rage = state.maxRage; hands(false); begin(lessons.now()); },
    /** The first frame is there to be seen (game.js, once the run has loaded). */
    show() { setTimeout(() => { at = 0; clock = performance.now(); $('ft-title').classList.add('on'); el.classList.add('open'); document.body.classList.add('ft-open'); rehearse(); }, Math.max(0, READ * 1000 - (performance.now() - (taste.titled || performance.now())))); },
    /** A building came down: by the player's own blow, or big enough not to have been trodden on by the way. */
    fell(b) { if (at > OPEN.hands && !b.isBridge && (b.h > 5 || state.cooldowns.melee > 0)) lessons.tell('fell'); },
    hand(name) { if (name === 'throw') thrown = 1; },
    update(dt) {
      if (at < 0 || left) return;
      const k = me(), s = lessons.now()?.id;
      state.rage = state.maxRage; // (every power, and ready again at once: it is a taste)
      for (const p of ['beam', 'roar', 'charge']) state.cooldowns[p] = Math.min(state.cooldowns[p] || 0, 1.2);
      state.hp = Math.max(state.hp, state.maxHp * 0.4);
      if (at > OPEN.hands) {
        if (walked) { const d = Math.hypot(k.x - walked.x, k.z - walked.z); if (d < 12 && Math.hypot(state.vel.x, state.vel.z) > 2) lessons.tell('walk', d); walked.copy(k); } else walked = k.clone();
        if (s === 'eyes' || s === 'back') { lessons.tell('view', g.firstPerson() ? 1 : 0); if (quiet && at >= quiet) { quiet = 0; say(); } }
        if (g.grab.held && s === 'grab') lessons.tell('held'); else if (s === 'grab' && (!bus || bus.dead) && world.time - parked > 2.5) park();
        if (s === 'throw' && thrown && !g.flight.live.length && !g.grab.held) { after += dt; if (after > 0.35) { thrown = 0; lessons.tell('hit'); } }
        if (s === 'throw' && !thrown && !g.grab.held && (after += dt) > 1.2) { thrown = 0; lessons.tell('hit'); } // (it broke in the hand)
        if (s !== 'throw') thrown = 0;
        if (s === 'beam') lessons.tell('burnt', standing().length);
        if (s === 'ult' && state.cooldowns.ult > 1) lessons.tell('ult');
        if (lessons.done && (after += dt) > END.see) this.end();
      }
      const p = at > OPEN.first ? goal() : null, light = g.beam();
      if (p) { if (!light.parent) scene.add(light); light.position.set(p.x, 300, p.z); light.material.opacity = 0.85 + 0.15 * Math.sin(world.time * 5); light.rotation.y = Math.atan2(g.camera.position.x - p.x, g.camera.position.z - p.z); } else light.removeFromParent();
    },
    /** Before the game places its camera: put back where it left it. */
    before(cam) { if (pose.on) { cam.position.copy(pose.p); cam.quaternion.copy(pose.q); } },
    /** After: on the way in, down from over the rooftops to where the game has it. */
    camera(cam) {
      if (at < 0) return;
      const now = performance.now(), dt = Math.min(0.1, (now - clock) / 1000), was = at; clock = now; at = this.hold || at + dt * haste;
      const pads = navigator.getGamepads?.() || []; for (const p of pads) if (p?.buttons[8]?.pressed) taste.leave('skipped'); // (VIEW / SELECT)
      if (pad !== padWas) { padWas = pad; $('ft-skip').lastElementChild.textContent = pad ? 'SELECT' : 'TAB'; }
      if (!left && was < OPEN.hands && at >= OPEN.hands) hands(true);
      if (!left && was < OPEN.first && at >= OPEN.first) { el.classList.add('play'); document.body.classList.add('ft-play'); say(); }
      pose.on = at < OPEN.fly;
      if (!pose.on) return;
      pose.p.copy(cam.position); pose.q.copy(cam.quaternion);
      const k = 1 - ease(clamp((at - OPEN.still) / (OPEN.fly - OPEN.still), 0, 1)), sn = Math.sin(state.yaw), cs = Math.cos(state.yaw), p = me();
      from.set(p.x - sn * 46 + cs * 30, 62, p.z - cs * 46 - sn * 30); at0.set(p.x + sn * 60 - cs * 8, 30, p.z + cs * 60 + sn * 8);
      q0.setFromRotationMatrix(m4.lookAt(from, at0, look.set(0, 1, 0)));
      cam.position.lerp(from, k); cam.quaternion.slerp(q0, k);
    },
    /** The way out: black, the last line, the menu. */
    end() {
      if (left) return; left = true; g.beam().removeFromParent(); hands(false); say();
      el.classList.remove('play'); el.classList.add('over'); document.body.classList.remove('ft-play');
      setTimeout(() => {
        $('ft-end').append(taste.line(taste.cry)); $('ft-end').classList.add('on');
        const big = $('ft-end').querySelectorAll('span').length;
        for (let i = 0; i < big; i++) setTimeout(() => { g.audio.explosion?.(1.1 + i * 0.6); if (i === big - 1) g.audio.roar?.(); }, 420 + i * 500);
      }, END.black * 1000);
      setTimeout(() => taste.leave('played'), (END.black + END.stay) * 1000);
    },
  };
}
