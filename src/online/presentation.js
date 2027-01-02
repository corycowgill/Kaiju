import * as THREE from 'three';
// Read-only presentation of authoritative state. Never runs damage or match rules.
import { createFighter } from '../wrestling/fighter.js';
import { createAnims, ANIMS } from '../wrestling/anims.js';
import { createBus, EV } from '../wrestling/events.js';
import { createSfx } from '../wrestling/sfx.js';
import { createVfx } from '../wrestling/vfx.js';
import { createArena } from '../levels/chicago_arena.js';
import { createInput } from '../wrestling/input.js';
import { createHud } from '../wrestling/hud.js';
import { createFightCam } from '../wrestling/fightCam.js';
import { createGrapple } from '../wrestling/grapple.js';
import { createSpots } from '../wrestling/spots.js';
import { createCommentary } from '../wrestling/commentary.js';
import { createWorldSync, runClock } from './world.js';
import { sendOnlineInput } from './input.js';
import { matchConnectionStatus } from './client.js';
import { newEvents } from './protocol.js';
import { frameSeconds } from '../framePerformance.js';
const matrices = [new THREE.Matrix4(), new THREE.Matrix4()],
  positions = [new THREE.Vector3(), new THREE.Vector3()],
  rotations = [new THREE.Quaternion(), new THREE.Quaternion()],
  scales = [new THREE.Vector3(), new THREE.Vector3()];
function mixMatrix(from, to, t) {
  if (!from || !to) return to;
  for (let i = 0; i < 2; i++)
    matrices[i].fromArray(i ? to : from).decompose(positions[i], rotations[i], scales[i]);
  return matrices[0]
    .compose(
      positions[0].lerp(positions[1], t),
      rotations[0].slerp(rotations[1], t),
      scales[0].lerp(scales[1], t),
    )
    .toArray();
}
function mixSpots(from, to, t) {
  if (!to) return {};
  const piece = (a, b) => (a && b ? { ...b, matrix: mixMatrix(a.matrix, b.matrix, t) } : b);
  return {
    ...to,
    props: (to.props || []).map((p) => ({
      ...p,
      matrix: mixMatrix(
        from?.props?.find((q) => q.who === p.who && q.b === p.b)?.matrix,
        p.matrix,
        t,
      ),
    })),
    carve: to.carve
      ? {
          ...to.carve,
          chunks: to.carve.chunks.map((c) => ({
            ...c,
            piece: piece(from?.carve?.chunks.find((a) => a.id === c.id)?.piece, c.piece),
          })),
          wounds: to.carve.wounds.map((w) => {
            const a = from?.carve?.wounds.find((a) => a.key === w.key && a.tears === w.tears);
            return {
              ...w,
              stump: piece(a?.stump, w.stump),
              upper: piece(a?.upper, w.upper),
              rest: piece(a?.rest, w.rest),
            };
          }),
        }
      : undefined,
  };
}
export function createOnlinePresentation(ctx, client, { onResult, i18n, hooks, inputEnabled }) {
  const bus = createBus(),
    W = {
      bus,
      EV,
      running: false,
      player: null,
      rival: null,
      online: client,
      match: {
        state: {
          phase: 'idle',
          fall: 0,
          playerFalls: 0,
          rivalFalls: 0,
          bestOf: 3,
          time: 0,
          defense: 0,
        },
      },
      grapple: { hold: {}, pin: {}, fin: {} },
      input: { ui: {} },
      hitStop: () => {},
      slowMo: () => {},
    };
  let queue = [],
    lastEvent = 0,
    lastTick = -1,
    reported = false;
  let sync, lastWorld = null, clock = null,
    city = null; // (the newest: every second state has none)
  const status = document.createElement('p');
  status.id = 'online-match-status';
  status.setAttribute('role', 'status');
  const mapId = (id) =>
    client.seat === 1 ? (id === 'player' ? 'rival' : id === 'rival' ? 'player' : id) : id;
  const receive = ({ detail: s }) => {
    queue.push({ state: s, at: performance.now() });
    if (queue.length > 8) queue.shift();
  };
  const fields = (data) => {
    const d = { ...data };
    for (const key of ['who', 'target', 'by', 'winner', 'loser', 'src'])
      if (typeof d[key] === 'string') d[key] = mapId(d[key]);
    if (client.seat === 1 && 'playerFalls' in d) [d.playerFalls, d.rivalFalls] = [d.rivalFalls, d.playerFalls];
    return d;
  };
  const render = (dt, real = dt) => {
    real = frameSeconds(real);
    sendOnlineInput(ctx, W, client, dt, inputEnabled() && client.room?.hostActive !== false);
    if (!queue.length) {
      status.textContent = i18n.t(matchConnectionStatus(client));
      return;
    }
    // Both bodies use the same clock; holds and throws must stay paired.
    const target = performance.now() - 75;
    while (queue.length > 2 && queue[1].at <= target) city = queue.shift().state.world || city;
    const a = queue[0],
      b = queue[1] || a,
      t = a === b ? 1 : Math.max(0, Math.min(1, (target - a.at) / Math.max(1, b.at - a.at)));
    const s = b.state,
      scaled = real * (Number.isFinite(s.timeScale) ? Math.max(0, Math.min(1, s.timeScale)) : 1),
      order = client.seat === 0 ? [0, 1] : [1, 0];
    // (the moment of the match that the bodies are drawn at)
    const then = a.state.serverTime, host = then + (s.serverTime - then) * t;
    if (Number.isFinite(host)) ctx.world.time = clock = runClock(clock, host, scaled);
    const m = { ...s.match };
    if (client.seat === 1) {
      [m.playerFalls, m.rivalFalls] = [m.rivalFalls, m.playerFalls];
      m.winner = mapId(m.winner);
    }
    Object.assign(W.match.state, m);
    for (const key of ['hold', 'pin', 'fin']) {
      const value = fields(s[key]);
      Object.assign(W.grapple[key], value, {
        A: W[value.who] || null,
        V: W[value.target] || null,
      });
    }
    for (let i = 0; i < 2; i++) {
      const f = i ? W.rival : W.player,
        index = order[i],
        v = s.fighters[index],
        from = a.state.fighters[index];
      f.pos.set(...v.pos.map((n, k) => from.pos[k] + (n - from.pos[k]) * t));
      f.root.rotation.set(
        ...v.rot.map(
          (n, k) =>
            from.rot[k] + Math.atan2(Math.sin(n - from.rot[k]), Math.cos(n - from.rot[k])) * t,
        ),
        'YXZ',
      );
      f.yaw = f.root.rotation.y;
      f.hp = v.hp;
      f.maxHp = v.maxHp;
      f.stamina = v.stamina;
      f.momentum = v.momentum;
      f.state = v.state;
      f.stateT = v.stateT;
      f.held = v.held;
      f.lie = v.lie;
      f.cd = { ...v.cd };
      if (v.beat !== undefined) f._beat = v.beat;
      if (i === 0) Object.assign(ctx.player.cooldowns, v.cd);
      f.move = v.move;
      f.stateDur = v.stateDur;
      f.maxStamina = v.maxStamina || 100;
      f.vel.fromArray(v.vel || [0, 0, 0]);
      for (const key of [
        'lieByClip',
        'comeback',
        'comebackPhase',
        'finished',
        'falling',
        'invuln',
        'invulnT',
        'tired',
        'blockT',
        'targetable',
        'solid',
      ])
        if (v[key] !== undefined) f[key] = v[key];
      if (v.anim !== f._netAnim || v.stateT < (f._netT || 0) - 0.05) {
        if (v.anim && ANIMS[v.anim]) W.anims.play(f, v.anim);
        else W.anims.stop(f);
        f._netAnim = v.anim;
      }
      f._netT = v.stateT;
      f.root.visible = true;
      f.glb.mixer.update(scaled);
    }
    W.player._syncGate();
    const mixed = mixSpots(a.state.spots, s.spots, t);
    const spotState = {
      ...mixed,
      props: (mixed.props || []).map(fields),
      weapons: (mixed.weapons || []).map((v) => ({
        ...v,
        owner: mapId(v.owner),
      })),
    };
    W.spots.applyNetworkState(spotState, sync.lookup);
    city = s.world || a.state.world || city;
    const news = city !== lastWorld;
    if (news) sync.apply(lastWorld = city);
    sync.update(scaled);
    if (news) W.spots.applyNetworkState(spotState, sync.lookup);
    W.anims.update(scaled, real);
    W.vfx.update(scaled, real);
    W.sfx.update(real, real);
    W.arena.update(scaled, real);
    W.spots.updateReplica(scaled);
    W.cam.update(real, real);
    W.hud.update(real, real);
    W.booth.update(real, real);
    const own = client.seat === 0 ? 'player' : 'rival';
    status.textContent = s.result ? '' : i18n.t(matchConnectionStatus(client));
    if (s.tick !== lastTick) {
      lastTick = s.tick;
      const events = newEvents(s.events, lastEvent, s.tick);
      lastEvent = Math.max(lastEvent, s.events.at(-1)?.id || 0);
      for (const event of events) {
        // The host's own screen: what it may press, its lock-on, its booth. This side works out its own
        if (event.name === 'lockon' || (event.name === 'commentary' && event.data.vo) || (event.name === 'prompt' && event.data.id !== 'skip')) continue;
        // (won and lost are told from the host's corner: its win was this side's fanfare)
        const name = client.seat !== 1 ? event.name : event.name === 'match:won' ? 'match:lost' : event.name === 'match:lost' ? 'match:won' : event.name;
        const payload = bus.ev(name);
        Object.assign(payload, fields(event.data));
        bus.emit(name);
      }
    }
    if (s.result && !reported) {
      reported = true;
      onResult({
        won: s.result.winner === own,
        reason: s.result.reason,
        match: m,
        matchId: client.matchId,
      });
    }
  };
  return {
    W,
    start({ rival }) {
      const P = ctx.player;
      W.player = createFighter(ctx, W, {
        id: 'player',
        key: P.key,
        cfg: P.cfg,
        glb: P.glb,
      });
      W.rival = createFighter(ctx, W, { id: 'rival', ...rival });
      W.player.opponent = W.rival;
      W.rival.opponent = W.player;
      ctx.scene.add(W.rival.root);
      ctx.setRivalBody(W.rival);
      W.anims = createAnims(ctx, W);
      W.vfx = createVfx(ctx, W);
      W.sfx = createSfx(ctx, W);
      W.arena = createArena(ctx, W);
      W.grapple = createGrapple(ctx, W);
      W.input = createInput(ctx, W);
      W.cam = createFightCam(ctx, W);
      W.hud = createHud(ctx, W);
      W.spots = createSpots(ctx, W);
      W.booth = createCommentary(ctx, W);
      sync = createWorldSync(ctx, hooks, { replica: true });
      W.grapple.start();
      W.input.start();
      W.cam.start();
      W.hud.start();
      W.spots.start({ replica: true });
      W.booth.start();
      W.anims.start();
      W.vfx.start();
      W.sfx.start();
      W.arena.start();
      W.running = true;
      document.body.append(status);
      client.addEventListener('snapshot', receive);
      if (client.snapshot) receive({ detail: client.snapshot });
    },
    update: render,
    updateIdle: render,
    onGameOver(won) {
      W.hud.onGameOver(won);
      document.getElementById('wr-defend-btn')?.setAttribute('hidden', '');
    },
    onBuildingDestroyed() {},
    gameOverText() {
      return { keepPose: true };
    },
    dispose() {
      client.removeEventListener('snapshot', receive);
      queue.length = 0; lastWorld = city = null;
      W.running = false;
      for (const module of [
        W.input,
        W.cam,
        W.hud,
        W.booth,
        W.spots,
        W.grapple,
        W.anims,
        W.vfx,
        W.sfx,
        W.arena,
      ])
        module?.dispose();
      ctx.setRivalBody(null);
      W.player?.dispose();
      W.rival?.dispose();
      W.rival?.root.removeFromParent();
      sync?.dispose();
      status.remove();
      bus.clear();
    },
  };
}
