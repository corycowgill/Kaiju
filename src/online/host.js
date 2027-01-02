import { createWorldSync } from './world.js';
import { EVENTS } from '../wrestling/events.js';
import { matchConnectionStatus } from './client.js';
import { LASTING } from './protocol.js';
const FRESH = 80; // messages (4 s or more) an event is sent with; one that leaves something behind it as long as there is room
export function createOnlineHost(mode, ctx, client, hooks) {
  let tick = 0,
    eventId = 0,
    last = 0,
    result = null,
    deferred = false;
  const events = [];
  let sync, statusT = 0, status = null;
  // Why nothing moves (the other one still loading, or gone from the line): the host saw a frozen ring and no word
  const tellStatus = () => { const s = result ? '' : hooks.i18n.t(matchConnectionStatus(client, 0, true)); if (status.textContent !== s) status.textContent = s; };
  // The city is most of a message: it goes with every second one, and now and then with two in a row (a page so slow that it
  // draws only every second message would have got those without it for ever). A page of any version does without it meanwhile.
  const withCity = (force) => force || !!result || (tick % 15 || 1) % 2 === 1;
  const capture = (force) => {
    const fighter = (f) => ({
      key: f.key,
      pos: f.pos.toArray(),
      rot: [f.root.rotation.x, f.yaw, f.root.rotation.z],
      hp: f.hp,
      maxHp: f.maxHp,
      stamina: f.stamina,
      maxStamina: f.maxStamina,
      momentum: f.momentum,
      state: f.state,
      stateT: f.stateT,
      stateDur: f.stateDur,
      held: f.held,
      anim: f.animName,
      move: f.move ? { ...f.move } : null,
      cd: { ...f.cd },
      lie: f.lie,
      lieByClip: f.lieByClip,
      comeback: f.comeback,
      comebackPhase: f.comebackPhase,
      finished: f.finished,
      falling: f.falling,
      invuln: f.invuln,
      invulnT: f.invulnT,
      tired: f.tired,
      struggle: f.struggle || 0,
      blockT: f.blockT,
      vel: f.vel.toArray(),
      beat: f._beat,
      targetable: f.targetable,
      solid: f.solid,
    });
    const short = (v) => {
      const value = {};
      for (const [k, n] of Object.entries(v))
        if (n === null || ['number', 'boolean', 'string'].includes(typeof n))
          value[k] = Number.isFinite(n) || typeof n !== 'number' ? n : 0;
      return value;
    };
    const W = mode.W;
    return {
      tick: ++tick,
      serverTime: ctx.world.time,
      timeScale: hooks.timeScale(),
      match: { ...W.match.state },
      fighters: [fighter(W.player), fighter(W.rival)],
      hold: short(W.grapple.hold),
      pin: short(W.grapple.pin),
      fin: short(W.grapple.fin),
      events: events.filter((e) => tick - e.tick < FRESH || LASTING.has(e.name)),
      spots: W.spots.networkState(),
      world: withCity(force) ? sync.capture() : undefined,
      result,
    };
  };
  const publish = (force = false) => {
    const now = performance.now();
    if ((!force && deferred) || !sync || (!force && now - last < 50) || !client.canPublish(force || !!result)) return;
    last = now;
    client.publish(capture(force));
  };
  return {
    ...mode,
    start(o) {
      for (const name of Object.keys(EVENTS))
        mode.W.bus.on(name, (p) => {
          const data = {};
          for (const [k, v] of Object.entries(p))
            if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) data[k] = v;
          // (it comes four times a second, and only the last one counts: it was most of a message)
          const was = name === 'crowd:intensity' ? events.findIndex((e) => e.name === name) : -1;
          if (was >= 0) events.splice(was, 1);
          events.push({ id: ++eventId, tick, name, data });
          if (events.length > 128) events.shift();
        });
      mode.start(o);
      sync = createWorldSync(ctx, hooks);
      if (hooks.i18n) {
        status = document.createElement('p');
        status.id = 'online-match-status'; status.setAttribute('role', 'status');
        document.body.append(status); tellStatus(); statusT = setInterval(tellStatus, 250);
      }
    },
    beginFrame() { deferred = true; },
    endFrame() { deferred = false; publish(); },
    update(dt, real) {
      mode.update(dt, real);
      publish();
    },
    updateIdle(real) {
      mode.updateIdle(real);
      publish();
    },
    finish(won) {
      if (result) return;
      result = { winner: won ? 'player' : 'rival', reason: 'match' };
      publish(true);
    },
    publish,
    dispose() {
      clearInterval(statusT); status?.remove();
      sync?.dispose();
      mode.dispose();
    },
  };
}
