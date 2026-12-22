// Title match training: a session in the ring with a partner that does what each lesson needs
// (stands there, throws a strike to block, grabs you, lies down), one move at a time, each
// lesson passed by doing the move. Picked in the menu (PLAYERS: Training); on while
// ctx.tutorial is true. The last lesson is the pin: the three-count ends the session through
// the match's own result path.
//
// The composer calls drive(dt) where the rival AI would run (it writes W.rival.intent), and
// update(dt, dtReal) with the presentation modules. What a lesson counts is an event on the bus,
// so a move is passed exactly when the game itself says it happened.
import { EV } from './events.js';
import { BINDINGS } from './input.js';
import { glyph } from './hud.js';

const g = glyph;
const mine = (e) => e.who === 'player';
/**
 * The lessons, in order. goal: how many times; on: [event, test] pairs that count one;
 * rival: what the partner does ('stand' | 'strike' | 'heavy' | 'grab' | 'down');
 * text(B): the instruction for a device's bindings (BINDINGS[device]); skip(B): not on this device.
 */
export const LESSONS = [
  { id: 'move', title: 'MOVE', goal: 2, rival: 'stand',
    text: (B) => `${g(B.move)} moves you around the ring. Hold ${g(B.sprint)} to sprint. Walk, then sprint.` },
  { id: 'strike', title: 'STRIKE', goal: 1, rival: 'stand', on: [[EV.STRIKE_LANDED, (e) => mine(e) && e.kind === 'light' && e.combo === 3]],
    text: (B) => `Tap ${g(B.strike)} three times up close for a 3-hit string. Land the third hit.` },
  { id: 'heavy', title: 'HEAVY STRIKE', goal: 2, rival: 'stand', on: [[EV.STRIKE_LANDED, (e) => mine(e) && e.kind === 'heavy']],
    text: (B) => `Hold ${g(B.strike)}${B.heavyAlt ? ` or tap ${g(B.heavyAlt)}` : ''} for a heavy strike. It is slow, but it staggers. Land two.` },
  { id: 'clothesline', title: 'CLOTHESLINE', goal: 1, rival: 'stand', on: [[EV.STRIKE_LANDED, (e) => mine(e) && e.kind === 'clothesline']],
    text: (B) => `Back off, sprint at your partner with ${g(B.sprint)} and press ${g(B.strike)} on the run.` },
  { id: 'block', title: 'BLOCK', goal: 3, rival: 'strike', on: [[EV.STRIKE_BLOCKED, (e) => e.target === 'player']],
    text: (B) => `Hold ${g(B.block)} to block. Your partner will swing at you: block three strikes. Blocking costs stamina.` },
  { id: 'reversal', title: 'REVERSAL', goal: 1, rival: 'heavy', on: [[EV.STRIKE_REVERSED, mine]],
    text: (B) => `Do not hold the block: press ${g(B.block)} just as the strike comes in, on the gold flash, to reverse it.` },
  { id: 'whip', title: 'GRAB · IRISH WHIP', goal: 1, rival: 'stand', on: [[EV.GRAB_MOVE, (e) => mine(e) && e.type === 'whip']],
    text: (B) => `Press ${g(B.grab)} up close to lock up. Then push TOWARD your partner to whip them across the ring. The wheel shows each direction.` },
  { id: 'suplex', title: 'SUPLEX', goal: 1, rival: 'stand', on: [[EV.GRAB_MOVE, (e) => mine(e) && e.type === 'suplex']],
    text: (B) => `Lock up with ${g(B.grab)}, then pull AWAY from your partner for a suplex.` },
  { id: 'swing', title: 'GIANT SWING', goal: 1, rival: 'stand', on: [[EV.GRAB_MOVE, (e) => mine(e) && e.type === 'swing']],
    text: (B) => `Lock up with ${g(B.grab)}, then push SIDEWAYS for a giant swing.` },
  { id: 'slam', title: 'GORILLA PRESS', goal: 1, rival: 'stand', on: [[EV.GRAB_MOVE, (e) => mine(e) && e.type === 'slam']],
    text: (B) => `Lock up with ${g(B.grab)}, then press ${g(B.grab)} again (or just wait) to hoist them overhead. Walk, and throw with ${g(B.strike)}.` },
  { id: 'escape', title: 'ESCAPE A HOLD', goal: 1, rival: 'grab', on: [[EV.GRAB_ESCAPED, mine], [EV.GRAB_REVERSED, mine]],
    text: (B) => `Your partner will grab you. Mash ${g(B.mash)} to break free. The same mashing kicks out of a pin and gets you up sooner.` },
  { id: 'ground', title: 'GROUND ATTACK', goal: 2, rival: 'down', on: [[EV.STRIKE_LANDED, (e) => mine(e) && (e.kind === 'stomp' || e.kind === 'splash')]],
    text: (B) => `Your partner is down. Stand over them: ${g(B.strike)} stomps, holding it dives on with a splash. Land two.` },
  { id: 'pickup', title: 'PICK UP', goal: 1, rival: 'down', on: [[EV.PICKUP, mine]],
    text: (B) => `TAP ${g(B.grab)} next to a downed rival to drag them up, straight into a lock-up.` },
  { id: 'power', title: 'POWERS', goal: 1, rival: 'stand', skip: (B) => !B.beam, on: [[EV.POWER_FIRED, (e) => mine(e) && e.power !== 'ult']],
    text: (B) => `${g(B.beam)}${g(B.roar)}${g(B.charge)}${g(B.stomp)} fire your kaiju's powers. They leave you open for a moment. Use any one.` },
  { id: 'taunt', title: 'TAUNT', goal: 1, rival: 'stand', on: [[EV.TAUNT_COMPLETE, mine]],
    text: (B) => `${g(B.taunt)} taunts. Finish the pose to build MOMENTUM, the gold bar. You are wide open while you do it.` },
  { id: 'finisher', title: 'FINISHER', goal: 1, rival: 'down', on: [[EV.FINISHER_START, mine]],
    text: (B) => `Momentum is full. Stand over your downed partner (or stun them, or lock up) and press ${g(B.finisher)}.` },
  { id: 'pin', title: 'PIN', goal: 1, rival: 'down', on: [[EV.PIN_FALL, mine]],
    text: (B) => `HOLD ${g(B.grab)} next to your downed partner to cover them. Three counts wins the fall.` },
];

const WALK = 45, SPRINT = 40;  // u to walk / to sprint in the first lesson
const PASS_HOLD = 1.1;         // s a passed lesson stays up before the next
const SKIP_KEY = 'KeyN', SKIP_PAD = 8; // (pad: BACK / SELECT)

/** @returns {{ start, drive, update, updateIdle, dispose, state, skip }} */
export function createTutorial(ctx, W) {
  const doc = typeof document !== 'undefined' && document.createElement && document.getElementById ? document : null;
  /** For the HUD, the result screen and tests. */
  const state = { on: false, index: 0, count: 0, passed: 0, skipped: 0, total: LESSONS.length, complete: false, id: '' };
  let L = null, offs = [], passT = -1, drawn = '', device = '';
  let el = null, walk = 0, sprint = 0, lx = 0, lz = 0, actT = 0, idleT = 0;

  function panel() {
    if (el || !doc) return;
    const host = doc.getElementById('wr-hud') || doc.body;
    if (!host || !host.appendChild) return;
    el = doc.createElement('div');
    el.id = 'wr-tut';
    el.innerHTML = '<div class="hd"><span class="n"></span><b></b></div><div class="tx"></div><div class="pg"></div><button type="button" class="sk"></button>';
    host.appendChild(el);
    const sk = el.querySelector('.sk');
    sk.addEventListener('click', (e) => { e.preventDefault(); api.skip(); });
    if (ctx.input?.registerTouchControl) ctx.input.registerTouchControl(sk);
  }
  function draw(force) {
    if (!el) return;
    const d = W.input.ui.device, B = BINDINGS[d] || BINDINGS.kbm;
    const key = `${state.index}|${state.count}|${passT >= 0 ? 1 : 0}|${d}|${state.complete ? 1 : 0}`;
    if (!force && key === drawn) return;
    drawn = key; device = d;
    el.classList.toggle('on', state.on && !state.complete && !!L);
    if (!L) return;
    el.classList.toggle('ok', passT >= 0);
    el.querySelector('.n').textContent = `TRAINING ${state.index + 1} / ${state.total}`;
    el.querySelector('b').textContent = passT >= 0 ? `${L.title} · GOOD!` : L.title;
    el.querySelector('.tx').innerHTML = L.text(B);
    let pips = '';
    for (let i = 0; i < L.goal; i++) pips += `<i${i < state.count ? ' class="on"' : ''}></i>`;
    el.querySelector('.pg').innerHTML = pips;
    el.querySelector('.sk').innerHTML = d === 'touch' ? 'SKIP LESSON' : `${g(d === 'pad' ? 'BACK' : 'N')} SKIP LESSON`;
  }

  function begin(i) {
    const B = BINDINGS[W.input.ui.device] || BINDINGS.kbm;
    while (i < LESSONS.length && LESSONS[i].skip && LESSONS[i].skip(B)) { i++; state.skipped++; }
    if (i >= LESSONS.length) { finish(); return; }
    L = LESSONS[i];
    state.index = i; state.count = 0; state.id = L.id;
    passT = -1; walk = 0; sprint = 0; actT = 1.2; idleT = 0;
    const P = W.player, R = W.rival;
    if (P && R) { lx = P.pos.x; lz = P.pos.z; P.stamina = P.maxStamina; R.stamina = R.maxStamina; P.hp = P.maxHp; if (L.id !== 'pin') R.hp = R.maxHp; }
    draw(true);
  }
  function credit() {
    if (!L || passT >= 0 || state.complete) return;
    state.count = Math.min(L.goal, state.count + 1);
    if (state.count >= L.goal) { passT = PASS_HOLD; state.passed++; }
    draw();
  }
  /** Out of lessons without the pin (they were skipped): the session ends as a won fall. */
  function finish() {
    if (state.complete) return;
    state.complete = true; L = null; state.id = '';
    draw(true);
    endWhenFree();
  }
  // (skipped in the middle of a finisher or a fall, the session ends as soon as that is over)
  let ended = false;
  function endWhenFree() {
    if (ended || !(W.match.state.phase === 'fight' || W.match.state.phase === 'pin')) return;
    ended = true; W.match.end('player');
  }

  // ---- the partner ----------------------------------------------------------------
  function approach(it, R, P, near) {
    const dx = P.pos.x - R.pos.x, dz = P.pos.z - R.pos.z, d = Math.hypot(dx, dz) || 1;
    if (R.gapTo(P) > near) { it.moveX = dx / d; it.moveZ = dz / d; }
  }
  function partner(dt) {
    const P = W.player, R = W.rival, it = R.intent;
    it.moveX = 0; it.moveZ = 0; it.sprint = false; it.block = false; it.grabHeld = false; it.strikeHeld = false; it.dirX = 0; it.dirZ = 0;
    it.faceYaw = R.yawTo(P);
    if (W.match.state.phase !== 'fight' || !L) return;
    // Nobody loses a training session: both stay healthy until the pin, where the partner is spent
    if (P.hp < P.maxHp * 0.6) P.hp = P.maxHp * 0.6;
    if (L.id === 'pin') { R.hp = Math.min(R.hp, 1); R.stamina = 0; R.lastImpact = 1; }
    else if (R.hp < R.maxHp * 0.6) R.hp = R.maxHp * 0.6;
    if (L.id === 'finisher' && state.count === 0 && P.momentum < 100) P.momentum = 100;
    const free = R.state === 'neutral' && !R.held;
    const mode = passT >= 0 ? 'stand' : L.rival;
    if (mode === 'stand') { if (free) approach(it, R, P, 40); return; }
    if (mode === 'strike' || mode === 'heavy' || mode === 'grab') {
      if (!free) return;
      approach(it, R, P, 3.5);
      actT -= dt;
      const open = P.state === 'neutral' || P.state === 'blocking';
      if (actT <= 0 && open && R.gapTo(P) <= 5.5 && R.canAct) {
        if (mode === 'strike') it.strike = true; else if (mode === 'heavy') it.heavy = true; else it.grab = true;
        actT = mode === 'strike' ? 1.8 : mode === 'heavy' ? 2.8 : 3.2;
      }
      return;
    }
    // 'down': on the mat, and staying there while the lesson needs it
    if (R.state === 'downed') { idleT = 0; if (!R.held && R.falling <= 0 && R.stateDur - R.stateT < 1.6) R.stateDur = R.stateT + 1.6; }
    else if (free) {
      approach(it, R, P, 14);
      idleT += dt;
      if (idleT > 0.9 && R.gapTo(P) <= 30) { idleT = 0; R.knockDown('player', 'strike', 0.7); }
    } else idleT = 0;
  }

  const api = {
    state,
    start() {
      for (const off of offs) off();
      offs = [];
      state.on = !!ctx.tutorial; state.complete = false; state.passed = 0; state.skipped = 0; state.index = 0; state.count = 0; state.id = '';
      L = null; passT = -1; drawn = '';
      if (!state.on) { if (el) el.classList.remove('on'); return; }
      panel();
      const seen = new Set();
      for (const lesson of LESSONS) for (const [name] of lesson.on || []) {
        if (seen.has(name)) continue;
        seen.add(name);
        offs.push(W.bus.on(name, (e) => { if (L && passT < 0) for (const [n, test] of L.on || []) if (n === name && test(e)) { credit(); break; } }));
      }
      offs.push(W.bus.on(EV.MATCH_OVER, () => { state.complete = true; L = null; state.id = ''; draw(true); }));
      begin(0);
    },
    /** In the rival AI's place: the partner's intent for this frame. */
    drive(dt) {
      if (!state.on || !W.rival || !W.player) return;
      partner(dt);
      // Being held in the escape lesson: every press counts for more than it would in a match
      const hold = W.grapple.hold;
      if (L && L.id === 'escape' && hold && hold.active && hold.V === W.player && W.player.intent.mash > 0 && typeof hold.escape === 'number') hold.escape += W.player.intent.mash * 0.22;
    },
    update(dt, dtReal) {
      if (!state.on) return;
      const m = W.match.state, P = W.player;
      if (m.phase === 'entrance') { W.match.skipEntrance(); return; } // straight to the ring
      if (state.complete) { endWhenFree(); return; }
      if (!L) return;
      if (device !== W.input.ui.device) draw(true);
      const inp = ctx.input;
      if (inp && ((inp.pressed && inp.pressed(SKIP_KEY)) || (inp.pad && inp.pad.pressed && inp.pad.pressed(SKIP_PAD)))) { api.skip(); return; }
      if (passT >= 0) { passT -= dtReal; if (passT < 0) begin(state.index + 1); return; }
      if (L.id === 'move' && m.phase === 'fight') {
        const d = Math.hypot(P.pos.x - lx, P.pos.z - lz);
        lx = P.pos.x; lz = P.pos.z;
        if (P.state === 'neutral' && d < 6) { if (P.intent.sprint) sprint += d; else walk += d; }
        const c = (walk >= WALK || sprint >= WALK + SPRINT ? 1 : 0) + (sprint >= SPRINT ? 1 : 0);
        while (state.count < c && passT < 0) credit();
      }
    },
    updateIdle() { if (state.on && device !== W.input.ui.device) draw(true); },
    /** Move on without passing the current lesson. */
    skip() {
      if (!state.on || state.complete || !L || passT >= 0) return;
      state.skipped++;
      begin(state.index + 1);
    },
    dispose() {
      for (const off of offs) off();
      offs = [];
      state.on = false; L = null; state.id = '';
      if (el) { el.remove(); el = null; } // (each session left its panel behind)
    },
  };
  return api;
}
