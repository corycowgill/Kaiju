import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WebSocket } from 'ws';
import { createOnlineServer } from '../server/index.js';
import {
  PROTOCOL,
  newEvents,
  sanitizeInput,
  writeIntent,
  validHostState,
  buildingKey,
} from '../src/online/protocol.js';
import { serverURL, matchConnectionStatus, OnlineClient } from '../src/online/client.js';
import { createCarver } from '../src/wrestling/carve.js';
import { createProps } from '../src/wrestling/props.js';
import { createBus } from '../src/wrestling/events.js';
import { rememberBuilding } from '../src/online/buildings.js';
import { createWorldSync, runClock } from '../src/online/world.js';
const noop = () => {};
function state(tick = 1) {
  const fighter = (key) => ({
    key,
    pos: [0, 0, 62],
    rot: [0, 0, 0],
    hp: 220,
    maxHp: 220,
    stamina: 100,
    momentum: 20,
  });
  return {
    tick,
    match: {
      phase: 'fight',
      bestOf: 3,
      playerFalls: 0,
      rivalFalls: 0,
      time: 1,
    },
    fighters: [fighter('gorrak'), fighter('mecha')],
    events: [],
    world: { destroyed: [], damaged: [], units: [], projectiles: [], time: 1 },
    hold: {},
    pin: {},
    fin: {},
    result: null,
  };
}
function peer(url, options) {
  const ws = new WebSocket(url, options),
    messages = [],
    waiting = [];
  ws.on('message', (bytes) => {
    const value = JSON.parse(bytes);
    messages.push(value);
    for (const w of [...waiting])
      if (w.p(value)) {
        waiting.splice(waiting.indexOf(w), 1);
        clearTimeout(w.timer);
        w.resolve(value);
      }
  });
  return {
    ws,
    messages,
    send: (m) => ws.send(JSON.stringify({ protocol: PROTOCOL, ...m })),
    ready: new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    }),
    wait(p) {
      const previous = messages.find(p);
      if (previous) return Promise.resolve(previous);
      return new Promise((resolve, reject) => {
        const w = {
          p,
          resolve,
          timer: setTimeout(() => {
            waiting.splice(waiting.indexOf(w), 1);
            reject(Error('Timed out: ' + messages.map((v) => v.type).join(',')));
          }, 5000),
        };
        waiting.push(w);
      });
    },
  };
}
async function room({ reconnectMs = 20000, mode = 'title', city = 'chicago', now } = {}) {
  const service = createOnlineServer({ reconnectMs, now }),
    address = await service.listen(0, '127.0.0.1'),
    url = `ws://127.0.0.1:${address.port}/online`,
    a = peer(url),
    b = peer(url);
  await Promise.all([a.ready, b.ready]);
  a.send({ type: 'create', city, mode, fighter: 'gorrak' });
  const joined = await a.wait((m) => m.type === 'joined');
  b.send({ type: 'join', code: joined.room.code, fighter: 'mecha' });
  const bj = await b.wait((m) => m.type === 'joined');
  a.send({ type: 'ready', ready: true });
  b.send({ type: 'ready', ready: true });
  const load = await a.wait((m) => m.type === 'load');
  return {
    service,
    url,
    a,
    b,
    bj,
    code: joined.room.code,
    matchId: load.matchId,
    async start() {
      a.send({ type: 'loaded', matchId: load.matchId });
      b.send({ type: 'loaded', matchId: load.matchId });
      await a.wait((m) => m.type === 'room' && m.room.phase === 'playing');
    },
    async close() {
      a.ws.terminate();
      b.ws.terminate();
      await service.close();
    },
  };
}
test('online input preserves the original world-space movement, facing and grapple flicks', () => {
  const raw = sanitizeInput({
    moveX: 1,
    moveZ: 1,
    faceYaw: 2.1,
    dirX: -1,
    dirZ: 0,
    strike: true,
    grabHeld: true,
    power: 'beam',
    hp: 999,
  });
  assert.ok(Math.abs(Math.hypot(raw.moveX, raw.moveZ) - 1) < 1e-8);
  assert.ok(Math.abs(raw.faceYaw - 2.1) < 1e-12);
  assert.equal(raw.dirX, -1);
  assert.ok(!('hp' in raw));
  const f = {
    intent: {
      moveX: 0,
      moveZ: 0,
      faceYaw: null,
      dirX: 0,
      dirZ: 0,
      strike: false,
      grabHeld: false,
      power: '',
      block: false,
      sprint: false,
      mash: 0,
    },
  };
  writeIntent(f, null, raw);
  assert.equal(f.intent.moveX, raw.moveX);
  assert.equal(f.intent.strike, true);
  assert.equal(f.intent.power, 'beam');
  assert.equal(sanitizeInput({ moveX: Infinity, power: 'kill' }).moveX, 0);
  assert.equal(sanitizeInput(null).power, '');
});
test('secure server URLs and host snapshot shape reject unsupported values', () => {
  assert.equal(PROTOCOL, 3);
  assert.equal(serverURL('https://game.example.com'), 'wss://game.example.com/online');
  assert.throws(() => serverURL('ws://elsewhere.example.com'));
  assert.ok(validHostState(state()));
  const bad = state();
  bad.fighters[0].pos[0] = Infinity;
  assert.equal(validHostState(bad), false);
  assert.equal(buildingKey({ x: 1.123, z: 2, landmarkId: 'tower' }), 'tower@1.12,2.00');
});
test(
  'two clients load the same city, relay guest input and accept state only from the room host',
  { timeout: 15000 },
  async () => {
    const r = await room({ city: 'sf' });
    try {
      r.a.send({ type: 'loaded', matchId: r.matchId });
      assert.equal(r.service.rooms.get(r.code).phase, 'loading');
      await r.start();
      r.b.send({
        type: 'input',
        matchId: r.matchId,
        seq: 1,
        input: { moveX: 0.5, moveZ: 0.3, faceYaw: 1.1, strike: true },
      });
      const input = await r.a.wait((m) => m.type === 'remote-input');
      assert.equal(input.input.moveX, 0.5);
      assert.equal(input.input.strike, true);
      r.b.send({ type: 'state', matchId: r.matchId, state: state(500) });
      r.a.send({ type: 'state', matchId: r.matchId, state: state(1) });
      const view = await r.b.wait((m) => m.type === 'snapshot');
      assert.equal(view.state.tick, 1);
      assert.equal(r.service.rooms.get(r.code).city, 'sf');
      assert.equal(r.service.rooms.get(r.code).game.snapshot.tick, 1);
    } finally {
      await r.close();
    }
  },
);
test(
  'whole-city destruction and held-object state survive reconnect; loading can resume too',
  { timeout: 15000 },
  async () => {
    const r = await room();
    let c;
    try {
      await r.start();
      const snapshot = state();
      snapshot.world.destroyed = ['tower@1.00,2.00'];
      snapshot.spots = {
        props: [{ who: 'player', b: 'tower', phase: 'carry' }],
      };
      r.a.send({ type: 'state', matchId: r.matchId, state: snapshot });
      await r.b.wait((m) => m.type === 'snapshot');
      r.b.ws.close();
      await new Promise((resolve) => r.b.ws.once('close', resolve));
      c = peer(r.url);
      await c.ready;
      c.send({ type: 'resume', code: r.code, token: r.bj.token });
      await c.wait((m) => m.type === 'load');
      c.send({ type: 'loaded', matchId: r.matchId });
      const resumed = await c.wait((m) => m.type === 'snapshot');
      assert.deepEqual(resumed.state.world.destroyed, snapshot.world.destroyed);
      assert.deepEqual(resumed.state.spots, snapshot.spots);
    } finally {
      c?.ws.terminate();
      await r.close();
    }
  },
);
test(
  'disconnects forfeit through the room service and rematches need both players',
  { timeout: 15000 },
  async () => {
    const r = await room({ reconnectMs: 80 });
    try {
      await r.start();
      r.a.send({ type: 'state', matchId: r.matchId, state: state() });
      await r.b.wait((m) => m.type === 'snapshot');
      r.b.ws.close();
      const ended = await r.a.wait((m) => m.type === 'snapshot' && m.state.result);
      assert.equal(ended.state.result.winner, 'player');
      assert.equal(ended.state.result.reason, 'disconnect');
    } finally {
      await r.close();
    }
    const m = await room();
    try {
      await m.start();
      const result = state();
      result.result = { winner: 'player', reason: 'match' };
      m.a.send({ type: 'state', matchId: m.matchId, state: result });
      await m.b.wait((v) => v.type === 'snapshot' && v.state.result);
      m.a.send({ type: 'rematch' });
      assert.equal(m.service.rooms.get(m.code).phase, 'over');
      m.b.send({ type: 'rematch' });
      const next = await m.a.wait((v) => v.type === 'load' && v.matchId !== m.matchId);
      assert.notEqual(next.matchId, m.matchId);
    } finally {
      await m.close();
    }
  },
);
test(
  'a reconnect during loading receives the existing load barrier',
  { timeout: 12000 },
  async () => {
    const r = await room();
    let c;
    try {
      r.a.send({ type: 'loaded', matchId: r.matchId });
      r.b.ws.close();
      await new Promise((resolve) => r.b.ws.once('close', resolve));
      c = peer(r.url);
      await c.ready;
      c.send({ type: 'resume', code: r.code, token: r.bj.token });
      assert.equal((await c.wait((m) => m.type === 'load')).matchId, r.matchId);
      c.send({ type: 'loaded', matchId: r.matchId });
      await r.a.wait((m) => m.type === 'room' && m.room.phase === 'playing');
    } finally {
      c?.ws.terminate();
      await r.close();
    }
  },
);
test(
  'foreign origins, incompatible clients and full rooms are rejected',
  { timeout: 12000 },
  async () => {
    const r = await room();
    let c;
    try {
      c = peer(r.url);
      await c.ready;
      c.send({ type: 'join', code: r.code, fighter: 'gorrak' });
      assert.match((await c.wait((m) => m.type === 'error')).message, /available|full/);
      c.ws.send(JSON.stringify({ type: 'ping', protocol: 1 }));
      assert.match(
        (await c.wait((m) => m.type === 'error' && m.message.includes('versions'))).message,
        /versions/,
      );
    } finally {
      c?.ws.terminate();
      await r.close();
    }
    const service = createOnlineServer({
      allowedOrigins: ['https://game.example.com'],
    });
    const address = await service.listen(0, '127.0.0.1');
    try {
      await new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${address.port}/online`, {
          origin: 'https://wrong.example.com',
        });
        ws.on('unexpected-response', (_, res) => {
          assert.equal(res.statusCode, 403);
          res.resume();
          resolve();
        });
        ws.on('open', () => {
          ws.terminate();
          reject(Error('Wrong origin connected'));
        });
        ws.on('error', noop);
      });
    } finally {
      await service.close();
    }
  },
);
function lot(h = 80) {
  const scene = new THREE.Scene(),
    im = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial(),
      1,
    ),
    matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(0, h / 2, 0),
      new THREE.Quaternion(),
      new THREE.Vector3(20, h, 20),
    );
  im.setMatrixAt(0, matrix);
  scene.add(im);
  const b = {
    x: 0,
    z: 0,
    w: 20,
    d: 20,
    h,
    hp: 500,
    maxHp: 500,
    landmarkId: 'tower',
    _glbSlots: [{ im, idx: 0 }],
    destroyed: false,
  };
  return { scene, im, b };
}
test('torn tower sections and flying chunks round-trip through the original carving renderer', () => {
  const host = lot(),
    guest = lot();
  rememberBuilding(guest.b);
  const ctx = (o) => ({
    scene: o.scene,
    quality: { full: false },
    world: {},
    landmarkName: () => 'Test Tower',
    collapseBuilding: (b) => {
      b.destroyed = true;
    },
    fx: { dustBurst: noop },
    shake: noop,
  });
  const a = createCarver(ctx(host), {}),
    b = createCarver(ctx(guest), {}),
    f = { id: 'player', pos: new THREE.Vector3(-18, 0, 0), yaw: Math.PI / 2 };
  const chunk = a.tear(host.b, f, { maxH: 50, maxSide: 30 });
  assert.ok(chunk);
  chunk.set(new THREE.Matrix4().makeTranslation(30, 50, 10));
  const data = a.networkState();
  assert.equal(data.wounds.length, 1);
  assert.equal(data.chunks.length, 1);
  b.applyNetworkState(data, () => guest.b);
  assert.equal(b.wounds()[0].removed, a.wounds()[0].removed);
  assert.ok(guest.scene.children.length > 1);
  a.dispose();
  b.dispose();
});
test('carried whole buildings retain their own mesh after city collapse on the joining client', () => {
  const h = lot(20),
    g = lot(20);
  rememberBuilding(g.b);
  const make = (o) => {
    const bus = createBus(),
      f = {
        id: 'player',
        isPlayer: true,
        pos: new THREE.Vector3(0, 0, -22),
        yaw: 0,
        radius: 12,
        height: 30,
        intent: { grab: true, moveX: 0, moveZ: 0 },
        _buf: {},
        canAct: true,
        opponent: { state: 'neutral' },
        gapTo: () => 100,
        facing: () => false,
        recover() {
          this.state = 'attacking';
        },
        _syncGate: noop,
      };
    const W = {
      bus,
      player: f,
      rival: null,
      arena: { info: {} },
      match: { state: { phase: 'fight' } },
      anims: { play: noop, carryY: () => 38 },
    };
    const ctx = {
      scene: o.scene,
      world: {},
      player: { control: {} },
      quality: { full: false },
      forEachBuildingNear: (x, z, r, cb) => cb(o.b),
      landmarkName: () => 'Tower',
      collapseBuilding: (b) => {
        b.destroyed = true;
        o.im.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
      },
      fx: { dustBurst: noop },
      shake: noop,
    };
    return {
      f,
      props: createProps(ctx, W, { callout: noop, say: noop, pop: noop }),
    };
  };
  const a = make(h),
    b = make(g);
  assert.ok(a.props.pre(a.f, 0.016, false));
  a.props.update(0.4);
  const data = a.props.networkState();
  b.props.applyNetworkState(data, () => g.b);
  assert.equal(b.props.carrying(b.f).name, 'Tower');
  const m = new THREE.Matrix4();
  g.im.getMatrixAt(0, m);
  assert.ok(m.determinant() > 0);
  const expected = new THREE.Matrix4()
    .fromArray(data[0].matrix)
    .multiply(
      new THREE.Matrix4().compose(
        new THREE.Vector3(0, 10, 0),
        new THREE.Quaternion(),
        new THREE.Vector3(20, 20, 20),
      ),
    );
  assert.ok(m.elements.every((v, i) => Math.abs(v - expected.elements[i]) < 1e-5));
});
test('city sync removes the same landmark and mirrors original military poses without executing guest AI', () => {
  const a = lot(),
    b = lot();
  a.b.destroyed = true;
  const enemy = { type: 'tank', hp: 20, maxHp: 50, root: new THREE.Group() };
  enemy.root.position.set(70, 0, 160);
  const ctx = (o) => ({
    scene: o.scene,
    world: { buildings: [o.b], enemies: [], shells: [], time: 15 },
  });
  const ca = ctx(a),
    cb = ctx(b);
  ca.world.enemies.push(enemy);
  const source = createWorldSync(ca, {}),
    target = createWorldSync(
      cb,
      {
        collapse: (v) => {
          v.destroyed = true;
        },
        enemy: () => ({ root: new THREE.Group() }),
      },
      { replica: true },
    );
  target.apply(source.capture());
  assert.equal(b.b.destroyed, true);
  assert.deepEqual(cb.world.enemies[0].root.position.toArray(), [70, 0, 160]);
  source.dispose();
  target.dispose();
});

test('a phone has other houses on some lots: the one that stands on that spot falls, and never the one beside it', () => {
  const house = (x, z, w, d, more) => ({ x, z, w, d, h: 20, hp: 50, maxHp: 50, destroyed: false, group: new THREE.Group(), ...more }), fell = [];
  const on = (buildings) => ({ scene: new THREE.Scene(), world: { buildings, enemies: [], time: 3 } });
  // the phone: a house where the host has a hero of another middle; one turned by 45 degrees; one beside a lot it leaves bare; one both have
  const phone = [house(1, 2, 16, 16), house(100, 0, 22, 22, { obb: { hw: 14, hd: 2, c: Math.SQRT1_2, s: -Math.SQRT1_2 } }), house(206, 0, 10, 10), house(300, 0, 10, 10)], B = on(phone);
  const sync = createWorldSync(B, { collapse: (b) => { b.destroyed = true; fell.push(phone.indexOf(b)); } }, { replica: true }), say = (...k) => { fell.length = 0; sync.apply({ destroyed: k, time: (B.world.time += 0.05) }); return fell.join(); };
  assert.equal(say('hero@-2.00,0.00'), '0'); assert.equal(say('hero@-2.00,0.00', 'wing@4.00,4.00'), ''); // (two of the host's on one of the phone's: once)
  assert.equal(say('@200.00,0.00'), ''); assert.equal(say('@108.00,-8.00'), ''); assert.equal(say('@108.00,8.00'), '1'); assert.equal(say('@300.00,0.00'), '3');
  assert.equal(say('nonsense', '@x,y'), ''); assert.equal(phone[2].destroyed, false);
  assert.equal(sync.lookup('hero@205.00,1.00'), phone[2]); assert.equal(sync.lookup('hero@500.00,1.00'), undefined); sync.dispose();
  const host = createWorldSync(on([house(0, 0, 10, 10)]), {}); assert.equal(host.lookup('@1.00,1.00'), undefined, 'the host goes by his own city alone'); host.dispose();
});

/** The practice range as city.js builds it, with its real buildings and their falls. */
async function town() {
  const any = (own) => new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => any({})), set: () => true });
  const page = { window: globalThis, innerWidth: 1440, innerHeight: 900, location: { search: '?q=high' }, localStorage: { getItem: () => null } };
  page.document = { createElement: () => ({ getContext: () => any({}) }) };
  const own = Object.keys(page).filter((k) => !(k in globalThis)); // (only while it is built: the other tests have no page)
  for (const k of own) globalThis[k] = page[k];
  const city = await import('../src/city.js');
  const show = [], tell = (name) => () => { show.push(name); };
  const scene = new THREE.Scene(), world = { time: 10, scene, effects: [], debris: [], enemies: [], noCrownSnap: true, shake: noop };
  for (const k of ['spawnExplosion', 'spawnSmoke', 'spawnSparks', 'spawnShockwave', 'spawnDustBurst', 'tremble']) world[k] = tell(k);
  try { Object.assign(world, city.buildCity(scene, world, { range: true, level: 'chicago' })); } finally { for (const k of own) delete globalThis[k]; }
  const im = (b) => { const m = new THREE.Matrix4(); b._bodyIM.getMatrixAt(b._bodyIndex, m); return m.elements; };
  return { city, scene, world, show, im, ctx: { scene, world }, collapse: (b) => { b.hp = 0; b.collapse(world); },
    run(s, each = noop) { for (let i = 0; i < s * 60; i++) { world.time += 1 / 60; world.tickFalls(); each(); } } };
}
const source = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
test('what the host fells comes down on the joining side too, to the end; what was down before it came lies there at once', async () => {
  const T = await town(), [tall, other, mid] = T.world.buildings, low = new T.city.Building(300, 0, 9, 8, 3, { skipWindows: true });
  low._bodyIM = tall._bodyIM; low._bodyIndex = tall._bodyIM.count - 1; T.world.buildings.push(low);
  low._bodyIM.setMatrixAt(low._bodyIndex, new THREE.Matrix4().makeScale(9, 3, 8).setPosition(300, 1.5, 0));
  const sync = createWorldSync(T.ctx, { collapse: T.collapse }, { replica: true }), down = [], say = (b, time) => { down.push(...b.map(buildingKey)); sync.apply({ destroyed: [...down], time }); };
  say([tall, low], 10);
  for (let i = 0; i < 20 && !(tall.destroyed && low.destroyed); i++) sync.update(1 / 60);
  assert.ok(tall.destroyed && low.destroyed && !other.destroyed);
  assert.equal(T.city.getFallStats().all, 0, 'nothing is still falling'); assert.deepEqual(T.show, [], 'no dust, no fire, no shaking');
  assert.ok(T.im(tall)[5] < 0.001, 'the tall one is gone'); assert.ok(T.im(low)[5] > 0 && T.im(low)[5] < 2, 'the low one lies crushed');
  say([other], 10.05); // (and one that falls while both look on)
  assert.ok(other.destroyed); assert.equal(T.city.getFallStats().all, 1); assert.ok(T.show.length);
  T.run(0.5); assert.equal(T.city.getFallStats().all, 1);
  T.run(14.5); assert.equal(T.city.getFallStats().all, 0, 'its fall is over'); assert.ok(T.im(other)[5] < 0.001);
  T.show.length = 0; say([mid], 40); assert.ok(mid.destroyed); assert.equal(T.city.getFallStats().all, 0, 'back after a break: no show'); assert.deepEqual(T.show, []);
  sync.dispose();
  // (the guest has no updateWorld, where the host's city animators run: he runs the falls with his effects)
  const game = source('game.js'), fx = game.slice(game.indexOf('function updateWorldEffects(dt) {')); assert.match(fx.slice(0, fx.indexOf('\n}')), /onlineSession\?\.seat === 1\) \{[^\n]*world\.tickFalls\?\.\(\)/);
});

/** A slender tower as its own model (instanced, so that it falls in pieces), at x. */
function tower(T, x) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial(), 1);
  im.setMatrixAt(0, new THREE.Matrix4().makeScale(9, 40, 9).setPosition(x, 0, 50)); T.scene.add(im);
  const b = new T.city.Building(x, 50, 9, 9, 40, { skipWindows: true }); b._glbSlots = [{ im, idx: 0 }]; T.world.buildings.push(b); return b;
}
test('a building falls on the guest the way it fell on the host, over or down, from the same moment; one he is not told of goes without a show', async () => {
  const H = await town(), G = await town(), xs = [0, 60, 120], host = xs.map((x) => tower(H, x)), guest = xs.map((x) => tower(G, x));
  const from = createWorldSync(H.ctx, {}), to = createWorldSync(G.ctx, { collapse: G.collapse }, { replica: true }), send = () => to.apply(JSON.parse(JSON.stringify(from.capture())));
  H.world.time = 30; G.world.time = 29.96; G.world.kaijuPos = new THREE.Vector3(500, 0, 500); send();
  for (const [i, topple] of [[0, true], [1, false]]) {
    H.world.kaijuPos = new THREE.Vector3(xs[i] - 20, 0, 80 - 70 * i); H.world.fallTopple = topple; H.collapse(host[i]); send();
    const a = H.city.fallOf(host[i]), b = G.city.fallOf(guest[i]); assert.equal(a.topple, topple, 'the host tower does as it is told');
    assert.equal(b.topple, topple); assert.ok(Math.abs(a.ax - b.ax) < 2e-3 && Math.abs(a.az - b.az) < 2e-3, `${a.ax}, ${a.az}: ${b.ax}, ${b.az}`);
    assert.equal(b.t0, a.t0); assert.equal(b.lean, a.lean, 'with the same dice after it');
  }
  G.show.length = 0; from.dispose(); H.collapse(host[2]); // (nobody is told how)
  to.apply({ ...from.capture(), destroyed: [buildingKey(host[2])], falls: [], time: 30.1 });
  assert.ok(guest[2].destroyed); assert.equal(G.city.fallOf(guest[2]), null); assert.deepEqual(G.show, []);
  to.dispose(); for (let i = 0; i < 20 * 60; i++) { H.world.time = G.world.time += 1 / 60; G.world.tickFalls(); } assert.equal(G.city.getFallStats().all, 0);
});
test('a hole in the street reaches the guest once, where the host has it; what makes no sense is not read', async () => {
  const T = await town(), { groundBlow, sameBlow } = await import('../src/groundFall.js'), dug = [];
  T.world.ground = { field: { at: new Map() }, solid: () => true, walls: () => [], crater: (x, z, r, depth, o) => (dug.push([x, z, r, depth, o.burnt, o.now, o.mill, o.seed]), { seed: o.seed }) };
  const hit = (kind, x, z, k) => groundBlow(T.world, kind, x, z, k); hit('shell', 5, 6, 1); sameBlow(T.world, 'shell', 5, 6, 1, { t: 3, seed: 9 });
  assert.deepEqual(dug[0].slice(0, 7), dug[1].slice(0, 7)); assert.equal(dug[1][7], 9); for (const kind of ['nothing', 'toString', 'constructor', '__proto__']) assert.equal(sameBlow(T.world, kind, 5, 6, 1, {}), null, kind);
  assert.equal(dug.length, 2);
  const side = (w) => ({ scene: new THREE.Scene(), world: { buildings: [], enemies: [], shells: [], time: 20, ...w } }), got = [], booms = [];
  let seed = 0; const a = side({ groundBlow: (kind) => (kind === 'dud' ? null : { seed: ++seed }) }), own = () => 'own', b = side({ groundBlow: own, spawnExplosion: (p) => booms.push(p.x) });
  const from = createWorldSync(a, {}), to = createWorldSync(b, { collapse: noop, blow: (...v) => got.push(v) }, { replica: true }), send = () => to.apply(JSON.parse(JSON.stringify(from.capture())));
  for (let i = 0; i < 20; i++) a.world.groundBlow('shell', i, -i); a.world.groundBlow('dud', 1, 1); send(); send();
  assert.equal(got.length, 20); assert.equal(b.world.groundBlow('atomic', 0, 0), null, 'his own bolts dig no second hole');
  a.world.time = 40; b.world.time = 39.95; for (let i = 20; i < 50; i++) a.world.groundBlow('bomb', i + 0.123, -i, 1.5); send(); send();
  assert.equal(got.length, 50); assert.deepEqual(got.map((v) => Math.floor(v[1])), [...Array(50).keys()]); assert.equal(booms.length, 50);
  assert.deepEqual(got[49], ['bomb', 49.12, -49, 1.5, { t: 39.95, seed: 50 }]);
  const late = []; createWorldSync(side({}), { blow: (...v) => late.push(v) }, { replica: true }).apply({ ...from.capture(), time: 90 }); assert.equal(late.length, 32, 'who comes back later gets the last of them');
  to.apply({ time: 41, blows: [[900, 'shell', 1e9, 0, 1, 1, 1], [901, {}, 0, 0, 1, 1, 1], 'x', [902, 'shell', 0, 0, 99, 1, 1], null], falls: [7, [1, 2]] }); assert.equal(got.length, 50);
  to.apply({ time: 41, blows: [[903, 'toString', 0, 0, 1, 40, 1], [904, '__proto__', 0, 0, 1, 40, 1]] }); assert.equal(booms.length, 50, 'a word that is no blow goes off as nothing');
  const s = (w) => { const v = state(); Object.assign(v.world, w); return validHostState(v); }; assert.ok(s(from.capture()) && s({}));
  assert.ok(!s({ blows: [[1, 'shell', 1e9, 0, 1, 1, 1]] }) && !s({ falls: [[1, 'k', NaN, 0, 0]] }) && !s({ falls: {} }) && !s({ blows: Array(33).fill([1, 'shell', 0, 0, 1, 1, 1]) }));
  from.dispose(); to.dispose(); assert.equal(b.world.groundBlow, own);
});
test('the guest clock runs after the host, never back, at half to twice its pace, and jumps only after a break', () => {
  let now = null, worst = 0, seed = 7; const die = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0, t = 50; i < 4000; i++) {
    const dt = 1 / 60; t += dt; const was = now; now = runClock(now, t + (die() - 0.5) * 0.12, dt); // (messages that come early and late)
    if (was === null) continue;
    assert.ok(now >= was && now - was <= 2 * dt + 1e-9); if (i > 60) worst = Math.max(worst, Math.abs(now - t));
  }
  assert.ok(worst < 0.06, 'within ' + worst);
  const held = now; for (let i = 0; i < 300; i++) now = runClock(now, held, 1 / 60); assert.ok(now >= held && now <= held + 0.25, 'it waits for a host who has stopped');
  assert.equal(runClock(now, now + 9, 1 / 60), now + 9);
  assert.match(source('online/presentation.js'), /ctx\.world\.time = clock = runClock\(/); assert.doesNotMatch(source('online/world.js'), /ctx\.world\.time = /);
});

test('who comes back after a break is told what still holds, not every blow he missed at once', () => {
  const list = [], at = (tick, name) => list.push({ id: list.length + 1, tick, name, data: {} });
  at(1, 'match:start'); at(2, 'match:phase'); at(3, 'rope:snap'); at(4, 'rope:snap'); for (let i = 0; i < 100; i++) at(5 + i, 'strike:landed'); at(106, 'match:phase'); at(300, 'strike:landed'); at(310, 'match:phase'); at(311, 'callout');
  const names = (last, tick) => newEvents(list, last, tick).map((e) => e.id);
  assert.deepEqual(names(0, 312), [1, 3, 4, 105, 106, 107, 108]); assert.deepEqual(names(108, 312), []);
  assert.deepEqual(names(4, 30), list.slice(4, 105).concat(list.slice(105)).filter((e) => e.id > 4 && 30 - e.tick <= 20).map((e) => e.id), 'a line that keeps up loses nothing');
  assert.equal(newEvents([{ id: 1, name: 'callout' }], 0, 9).length, 1);
});

test('cars and walkers go with every second message, arrive where the host has them, and glide there instead of stepping', () => {
  const walker = () => ({ root: new THREE.Group(), _currentAnim: 'walk', plays: [], _playAnim(n) { this.plays.push(n); }, mixer: { time: 7.123456, sets: 0, setTime(t) { this.time = t; this.sets++; }, update(dt) { this.time += dt; } } }), car = () => ({ root: new THREE.Group() });
  const cars = Array.from({ length: 150 }, car), civilians = [walker(), walker()], side = () => ({ scene: new THREE.Scene(), world: { buildings: [], enemies: [], shells: [], time: 5 } });
  const a = side(), b = side(), from = createWorldSync(a, { ambient: () => ({ cars, civilians }) }), drawn = { cars: Array.from({ length: 150 }, car), civilians: [walker(), walker()] }, mine = [...drawn.cars], folk = [...drawn.civilians];
  const to = createWorldSync(b, { ambient: () => drawn }, { replica: true }), turn = (i, t) => i * 2.1 + t * 1.2, move = (t) => cars.forEach((c, i) => { c.root.position.set(i * 3.14159 - 200 + t * 11.3, 0.27, Math.sin(i + t) * 90); c.root.rotation.y = turn(i, t); });
  const send = () => { const text = JSON.stringify(from.capture()); to.apply(JSON.parse(text)); return text.length; }, off = () => Math.max(...cars.map((c, i) => c.root.position.distanceTo(mine[i].root.position))), skew = () => Math.max(...cars.map((c, i) => c.root.quaternion.angleTo(mine[i].root.quaternion))) * 57.3;
  move(0); const size = send(); to.update(1 / 60); assert.ok(off() < 0.05 && skew() < 1, 'the first time at once'); assert.ok(size / 152 < 95, `${(size / 152).toFixed(0)} bytes for each`);
  a.world.time += 0.1; move(0.1); send(); const x0 = mine[9].root.position.x, goal = cars[9].root.position.x, xs = [];
  for (let i = 0; i < 6; i++) { to.update(1 / 60); xs.push(mine[9].root.position.x); }
  xs.reduce((was, x) => { assert.ok(x > was && x - was < (goal - x0) * 0.2, 'evenly, a sixth of the way a frame'); return x; }, x0);
  to.update(1 / 60); assert.ok(off() < 0.05 && skew() < 1, `${off()} u, ${skew()} degrees`);
  assert.equal(folk[0].mixer.sets, 1, 'his steps are his own'); assert.ok(folk[0].plays.includes('walk'));
  const { traffic, ...rest } = from.capture(); to.apply({ ...rest, time: a.world.time + 0.05 }); to.update(1 / 60); assert.ok(traffic && mine.every((c) => c.root.visible), 'not told of them: they stay'); assert.ok(off() < 0.05);
  a.world.time += 3; move(3); send(); assert.ok(off() < 0.05, 'after a break they do not slide through the town');
  civilians[0].dead = true; a.world.time += 0.1; send(); assert.equal(folk.filter((f) => f.root.visible).length, 1); from.dispose(); to.dispose();
});
test('every second state does without the city, and a page that draws only some of them gets it all the same', async () => {
  const { createOnlineHost } = await import('../src/online/host.js'), frames = [], now = performance.now;
  const fighter = () => ({ key: 'gorrak', pos: new THREE.Vector3(), root: new THREE.Group(), vel: new THREE.Vector3(), cd: {}, hp: 1, maxHp: 1, stamina: 1, momentum: 1, yaw: 0 });
  const W = { bus: createBus(), player: fighter(), rival: fighter(), match: { state: { phase: 'fight' } }, grapple: { hold: {}, pin: {}, fin: {} }, spots: { networkState: () => ({}) } }, hits = [];
  const ctx = { world: { time: 0, buildings: [], enemies: [], shells: [], crowdHit: (...v) => hits.push(v) } };
  const host = createOnlineHost({ W, start: noop, update: noop, updateIdle: noop, dispose: noop }, ctx, { canPublish: () => true, publish: (s) => frames.push(JSON.parse(JSON.stringify(s))) }, { timeScale: () => 1 });
  let t = 1000; performance.now = () => t;
  try {
    host.start();
    for (let i = 0; i < 200; i++) { t += 51; ctx.world.time += 0.051; if (i % 5 === 0) { W.bus.ev('crowd:intensity').level = i; W.bus.emit('crowd:intensity'); } if (i === 3 || i === 4) { W.bus.ev('callout').text = 'x'; W.bus.emit('callout'); W.bus.emit('rope:snap'); } if (i === 190) ctx.world.crowdHit(1.23456, 2.3456, 3.4567); host.update(0.051, 0.051); }
    host.finish(true);
  } finally { performance.now = now; }
  const has = frames.map((f) => !!f.world), share = has.filter(Boolean).length / has.length; assert.equal(frames.length, 201); assert.ok(share > 0.45 && share < 0.56, share);
  assert.ok(has[0] && has.at(-1), 'the first has it, and the result'); for (let i = 1; i < has.length; i++) assert.ok(has[i] || has[i - 1], 'never two in a row without');
  for (const step of [2, 3, 4, 6]) for (let at = 0; at < step; at++) { let wait = 0; for (let i = at; i < 200; i += step) { wait = has[i] ? 0 : wait + 1; assert.ok(wait * step * 0.05 < 2.5, 'a page that draws one in ' + step); } }
  assert.ok(frames.every(validHostState)); const last = frames.at(-1); assert.equal(last.events.filter((e) => e.name === 'crowd:intensity').length, 1); assert.equal(last.events.find((e) => e.name === 'crowd:intensity').data.level, 195);
  assert.equal(frames[10].events.filter((e) => e.name === 'callout').length, 2); assert.equal(last.events.filter((e) => e.name === 'callout').length, 0, 'four seconds are enough'); assert.equal(last.events.filter((e) => e.name === 'rope:snap').length, 2);
  assert.deepEqual(last.world.crowd, [{ id: 1, x: 1.2, z: 2.3, r2: 3.5 }]); assert.deepEqual(hits, [[1.23456, 2.3456, 3.4567]]); host.dispose();
});

// A room must retain both identities while mobile browsers reconnect.
test('temporary lobby disconnect preserves the seat and token before ready', async () => {
  const service = createOnlineServer();
  const address = await service.listen(0, '127.0.0.1');
  const url = `ws://127.0.0.1:${address.port}/online`;
  const a = peer(url),
    b = peer(url);
  let resumed;
  try {
    await Promise.all([a.ready, b.ready]);
    a.send({
      type: 'create',
      city: 'chicago',
      mode: 'title',
      fighter: 'gorrak',
    });
    const host = await a.wait((m) => m.type === 'joined');
    b.send({ type: 'join', code: host.room.code, fighter: 'mecha' });
    const guest = await b.wait((m) => m.type === 'joined');
    b.ws.close();
    await a.wait((m) => m.type === 'room' && m.room.seats[1]?.connected === false);
    resumed = peer(url);
    await resumed.ready;
    resumed.send({ type: 'resume', code: host.room.code, token: guest.token });
    const joined = await resumed.wait((m) => m.type === 'joined');
    assert.equal(joined.seat, 1);
    assert.equal(joined.token, guest.token);
    a.send({ type: 'ready', ready: true });
    resumed.send({ type: 'ready', ready: true });
    await resumed.wait((m) => m.type === 'load');
  } finally {
    a.ws.terminate();
    b.ws.terminate();
    resumed?.ws.terminate();
    await service.close();
  }
});

test('slow first frames and a backgrounded host recover without a false disconnect forfeit', async () => {
  let clock = Date.now();
  const r = await room({ now: () => clock });
  try {
    await r.start();
    clock += 25000;
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.equal(r.service.rooms.get(r.code).phase, 'playing');
    r.a.send({ type: 'state', matchId: r.matchId, state: state() });
    await r.b.wait((m) => m.type === 'snapshot');
    r.a.send({ type: 'activity', active: false });
    await r.b.wait((m) => m.type === 'room' && m.room.hostActive === false);
    clock += 25000;
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.equal(r.service.rooms.get(r.code).phase, 'playing');
    r.a.send({ type: 'activity', active: true });
    await r.b.wait((m) => m.type === 'room' && m.room.hostActive === true);
    r.a.send({ type: 'state', matchId: r.matchId, state: state(2) });
    await r.b.wait((m) => m.type === 'snapshot' && m.state.tick === 2);
  } finally {
    await r.close();
  }
});
test('match status distinguishes transport loss, loading, host pause and delayed frames', () => {
  const client = {
    connected: true,
    room: {
      phase: 'loading',
      seats: [{ connected: true }, { connected: true }],
    },
  };
  assert.match(matchConnectionStatus(client, 5000), /finish loading/);
  client.room.phase = 'playing';
  assert.match(matchConnectionStatus(client, 5000), /host game state/);
  client.room.hostActive = false;
  assert.match(matchConnectionStatus(client, 5000), /Match paused/);
  client.room.hostActive = true;
  client.snapshot = state();
  client.receivedAt = 4500;
  assert.equal(matchConnectionStatus(client, 5000), '');
  client.room.seats[0].connected = false;
  assert.match(matchConnectionStatus(client, 5000), /opponent to reconnect/);
  client.connected = false;
  assert.match(matchConnectionStatus(client, 5000), /Connection lost/);
});
function event(client, type, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeEventListener(type, receive);
      reject(Error('Timed out waiting for ' + type));
    }, 8000);
    const receive = (e) => {
      if (predicate(e.detail)) {
        clearTimeout(timer);
        client.removeEventListener(type, receive);
        resolve(e.detail);
      }
    };
    client.addEventListener(type, receive);
  });
}
test(
  'real browser client resumes the same loading match after a socket drop',
  { timeout: 15000 },
  async () => {
    const r = await room();
    const client = new OnlineClient();
    try {
      const available = event(client, 'available');
      client.connect(r.url);
      await available;
      // Transfer the guest seat to the actual game client during the loading barrier.
      const load = event(client, 'load');
      client.send({ type: 'resume', code: r.code, token: r.bj.token });
      assert.equal((await load).fresh, true);
      const disconnected = event(client, 'connection', (v) => !v);
      client.ws.close();
      await disconnected;
      const resumed = await event(client, 'load');
      assert.equal(resumed.fresh, false);
      assert.equal(resumed.matchId, r.matchId);
      assert.equal(client.connected, true);
      assert.equal(client.seat, 1);
      const playing = event(client, 'room', (v) => v.phase === 'playing');
      r.a.send({ type: 'loaded', matchId: r.matchId });
      client.send({ type: 'loaded', matchId: r.matchId });
      await playing;
      const snapshot = event(client, 'snapshot');
      r.a.send({ type: 'state', matchId: r.matchId, state: state() });
      assert.equal((await snapshot).tick, 1);
    } finally {
      client.leave();
      await r.close();
    }
  },
);

test('cold city downloads can finish after two minutes without losing the room', async () => {
  let clock = Date.now();
  const r = await room({now: () => clock});
  try {
    clock += 125000;
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.equal(r.service.rooms.get(r.code).phase, 'loading');
    await r.start();
    r.a.send({type:'state',matchId:r.matchId,state:state()});
    await r.b.wait(m => m.type === 'snapshot');
  } finally {await r.close();}
});

test('shader warm-up can defer pongs and still resume the loading seat after a long stall', async () => {
  let clock = Date.now();
  const service = createOnlineServer({now: () => clock, heartbeatMs: 10, heartbeatTimeoutMs: 1000});
  const address = await service.listen(0, '127.0.0.1');
  const url = `ws://127.0.0.1:${address.port}/online`;
  const a = peer(url, {autoPong:false}), b = peer(url, {autoPong:false});
  let c;
  try {
    await Promise.all([a.ready,b.ready]);
    a.send({type:'create',city:'tokyo',mode:'title',fighter:'gorrak'});
    const host = await a.wait(m=>m.type==='joined');
    b.send({type:'join',code:host.room.code,fighter:'mecha'});
    const guest = await b.wait(m=>m.type==='joined');
    a.send({type:'ready',ready:true});b.send({type:'ready',ready:true});
    const load = await a.wait(m=>m.type==='load');
    clock += 90000;
    await new Promise(resolve=>setTimeout(resolve,150));
    assert.equal(a.ws.readyState,WebSocket.OPEN);
    assert.equal(b.ws.readyState,WebSocket.OPEN);
    b.ws.terminate();
    await a.wait(m=>m.type==='room'&&m.room.seats[1]?.connected===false);
    clock += 60000;
    c = peer(url);await c.ready;
    c.send({type:'resume',code:host.room.code,token:guest.token});
    assert.equal((await c.wait(m=>m.type==='load')).matchId,load.matchId);
    a.send({type:'loaded',matchId:load.matchId});c.send({type:'loaded',matchId:load.matchId});
    await c.wait(m=>m.type==='room'&&m.room.phase==='playing');
    assert.equal(a.ws.readyState,WebSocket.OPEN);
  } finally {a.ws.terminate();b.ws.terminate();c?.ws.terminate();await service.close();}
});
test('silent sockets outside loading are still removed by the heartbeat deadline', async () => {
  let clock = Date.now();
  const service = createOnlineServer({now:()=>clock,heartbeatMs:10,heartbeatTimeoutMs:1000});
  const address = await service.listen(0,'127.0.0.1');
  const a = peer(`ws://127.0.0.1:${address.port}/online`,{autoPong:false});
  try {
    await a.ready;
    const closed = new Promise(resolve=>a.ws.once('close',resolve));
    clock += 1001;
    await closed;
    assert.equal(a.ws.readyState,WebSocket.CLOSED);
  } finally {a.ws.terminate();await service.close();}
});

test('20 replay-created input readers release every touch and mash handler', async () => {
  const {createInput} = await import('../src/wrestling/input.js');
  const previous = globalThis.document;
  class Control extends EventTarget {
    live = 0;
    addEventListener(...args) {super.addEventListener(...args);this.live++;}
    removeEventListener(...args) {super.removeEventListener(...args);this.live--;}
  }
  const controls = new Map();
  globalThis.document = {getElementById(id) {if(!controls.has(id))controls.set(id,new Control());return controls.get(id);}};
  const held = new Set();
  const ctx = {quality:{touchUI:true},player:{yaw:0,control:{moveYaw:0}},input:{
    moveX:0,moveZ:0,sprint:false,attack:false,held:code=>held.has(code),pressed:()=>false,
    registerTouchControl:noop,pad:{connected:false,reserve:noop,pressed:()=>false,down:()=>false,lt:0,axis:()=>0},
    bindTouchButton(el,code) {const down=()=>held.add(code),up=()=>held.delete(code);el.addEventListener('touchstart',down);el.addEventListener('touchend',up);return()=>{el.removeEventListener('touchstart',down);el.removeEventListener('touchend',up);held.delete(code);};},
  }};
  try {
    let count;
    for(let replay=0;replay<20;replay++) {
      const W={bus:createBus(),player:{intent:{},state:'neutral'},grapple:{hold:{}},match:{state:{phase:'fight'}}};
      const reader=createInput(ctx,W);reader.start();
      const live=[...controls.values()].reduce((n,el)=>n+el.live,0);
      count ??= live;assert.equal(live,count,'listeners must not grow across replays');
      controls.get('wr-btn-grab').dispatchEvent(new Event('touchstart'));
      reader.update(1/60);assert.equal(W.player.intent.grabHeld,true);
      controls.get('wr-mash-zone').dispatchEvent(new Event('touchstart'));
      reader.update(1/60);assert.equal(W.player.intent.mash,1);
      reader.dispose();
      assert.equal(held.size,0);
      assert.equal([...controls.values()].reduce((n,el)=>n+el.live,0),0);
    }
  } finally {globalThis.document=previous;}
});

test('a release bypasses input throttling, cancels queued attacks, and sends only once', () => {
  const c=new OnlineClient(),sent=[];
  c.connected=true;c.seat=1;c.room={phase:'playing'};c.matchId='test';c.send=m=>sent.push(m);
  c.lastSend=performance.now();c.input({moveX:1,strike:true,block:true});
  c.releaseInput();for(let i=0;i<240;i++)c.releaseInput();
  assert.equal(sent.length,1);assert.equal(sent[0].type,'input');
  for(const k of ['strike','block','grabHeld'])assert.equal(sent[0].input[k],false);
  assert.equal(sent[0].input.moveX,0);assert.equal(c.pending.strike,false);
  c.input({moveZ:1});c.releaseInput();assert.equal(sent.length,2);
});

test('stale held controls, power and mash state do not cross rematch boundaries', () => {
  const c=new OnlineClient();
  for(let i=0;i<20;i++){
    c.pending=sanitizeInput({grab:true,moveX:1});c.remotePending=sanitizeInput({block:true,moveZ:1});
    c.remoteAt=performance.now();c.power='beam';c.lastRemoteMash=performance.now();
    c.resetInput();assert.equal(c.pending.grab,false);assert.equal(c.remotePending.block,false);
    assert.equal(c.power,'');assert.equal(c.remoteAt,0);assert.equal(c.lastRemoteMash,0);
  }
});

test('host skips all snapshot traversal while loading or transport is backed up', async () => {
  const {createOnlineHost}=await import('../src/online/host.js');
  let visits=0;
  const world={time:0,enemies:[],shells:[],buildings:new Proxy([], {get(target,key){if(key===Symbol.iterator)visits++;return Reflect.get(target,key);}})};
  const client=new OnlineClient();client.seat=0;client.connected=true;client.room={phase:'loading'};client.ws={readyState:1,bufferedAmount:0};
  const fighter=()=>({key:'gorrak',pos:new THREE.Vector3(),root:new THREE.Group(),vel:new THREE.Vector3(),cd:{}});
  const mode={W:{bus:createBus(),player:fighter(),rival:fighter(),match:{state:{phase:'idle'}},grapple:{hold:{},pin:{},fin:{}},spots:{networkState(){visits++;return {};}}},start:noop,update:noop,updateIdle:noop,dispose:noop};
  const host=createOnlineHost(mode,{world},client,{timeScale:()=>1});host.start();
  visits=0;for(let i=0;i<100;i++)host.update(1/60,1/60);
  assert.equal(visits,0,'a loading match must not capture its entire world');
  client.room.phase='playing';client.ws.bufferedAmount=64000;
  for(let i=0;i<100;i++)host.updateIdle(1/60);
  assert.equal(visits,0,'backpressure must skip capture, not only the final send');
  host.dispose();
});

test('normal world frames reach only the guest, with results still acknowledged by both players', async () => {
  const r=await room();
  try {
    await r.start();
    for(let i=1;i<=20;i++)r.a.send({type:'state',matchId:r.matchId,state:state(i)});
    await r.b.wait(m=>m.type==='snapshot'&&m.state.tick===20);
    assert.equal(r.a.messages.filter(m=>m.type==='snapshot').length,0);
    assert.equal(r.b.messages.filter(m=>m.type==='snapshot').length,20);
    const result=state(21);result.result={winner:'player',reason:'match'};
    r.a.send({type:'state',matchId:r.matchId,state:result});
    await r.a.wait(m=>m.type==='snapshot'&&m.state.result);
    await r.b.wait(m=>m.type==='snapshot'&&m.state.result);
  } finally {await r.close();}
});

test('slow render frames preserve simulation time with bounded steps and one-shot input edges', async () => {
  const {stepOnlineFrame}=await import('../src/framePerformance.js');
  for(const hz of [60,30,20,10,5]) {
    let time=0,position=0,attacks=0,edge=true,steps=0;
    for(let frame=0;frame<hz*3;frame++)stepOnlineFrame(1/hz,dt=>{
      assert.ok(dt<=.05+1e-9);time+=dt;position+=dt*18;attacks+=Number(edge);steps++;
    },()=>{edge=false;});
    assert.ok(Math.abs(time-3)<1e-9);assert.ok(Math.abs(position-54)<1e-9);
    assert.equal(attacks,1);assert.ok(steps<=hz*3*4);
  }
  let calls=0;
  assert.ok(Math.abs(stepOnlineFrame(5,()=>{calls++;})-.2)<1e-9);
  assert.equal(calls,4,'a long stall cannot start an unbounded catch-up loop');
  calls=0;stepOnlineFrame(.2,()=>{calls++;return false;});assert.equal(calls,1,'a result stops remaining steps');
});

test('adaptive resolution responds to sustained and severe load, respects floors and recovers gradually', async () => {
  const {createResolutionState,resolutionForFrame}=await import('../src/framePerformance.js');
  const s=createResolutionState();let now=0,ratio=1.5;
  const frame=(seconds,enabled=true)=>{now+=seconds*1000;ratio=resolutionForFrame(s,{seconds,now,ratio,min:.7,max:1.5,enabled});};
  for(let i=0;i<70;i++)frame(1/30);
  assert.ok(ratio<1.5);assert.ok(ratio>=.7);
  for(let i=0;i<100;i++)frame(.5);
  assert.ok(Math.abs(ratio-.7)<1e-9,'severe >250ms frames must still reduce resolution');
  for(let i=0;i<3600;i++)frame(1/60);
  assert.ok(ratio>.7&&ratio<=1.5);
  const before=JSON.stringify(s);frame(.5,false);assert.equal(JSON.stringify(s),before);
});

test('host publishes once after all substeps, while a match result bypasses deferral', async () => {
  const {createOnlineHost}=await import('../src/online/host.js');
  const fighter=()=>({key:'gorrak',pos:new THREE.Vector3(),root:new THREE.Group(),vel:new THREE.Vector3(),cd:{}});
  const ctx={world:{time:0,buildings:[],enemies:[],shells:[]}};
  const frames=[];const W={bus:createBus(),player:fighter(),rival:fighter(),match:{state:{phase:'fight'}},grapple:{hold:{},pin:{},fin:{}},spots:{networkState:()=>({})}};
  const mode={W,start:noop,update:dt=>{W.player.pos.x+=dt*18;ctx.world.time+=dt;},updateIdle:noop,dispose:noop};
  const host=createOnlineHost(mode,ctx,{canPublish:()=>true,publish:s=>frames.push(s)},{timeScale:()=>1});
  host.start();host.beginFrame();host.update(.05,.05);host.update(.05,.05);
  assert.equal(frames.length,0);host.endFrame();assert.equal(frames.length,1);
  assert.ok(Math.abs(frames[0].fighters[0].pos[0]-1.8)<1e-9);
  host.beginFrame();host.finish(true);assert.equal(frames.length,2);assert.equal(frames[1].result.winner,'player');
  host.endFrame();host.dispose();
});

test('leaving while the match loads tells the other player at once', async () => {
  const r = await room();
  try {
    r.a.send({ type: 'ready', ready: true }); r.b.send({ type: 'ready', ready: true });
    await r.b.wait((m) => m.type === 'load');
    r.b.send({ type: 'leave' });
    assert.match((await r.a.wait((m) => m.type === 'error')).message, /Match interrupted/);
    r.a.send({ type: 'create', fighter: 'mecha', mode: 'title', city: 'tokyo', name: 'A' }); // (and may open another room)
    await r.a.wait((m) => m.type === 'joined' && m.room.city === 'tokyo');
  } finally { r.a.ws.close(); r.b.ws.close(); await r.service.close(); }
});
test('a backlog of inputs after a stalled line does not cost the connection', async () => {
  const r = await room();
  try {
    let closed = false; r.b.ws.on('close', () => { closed = true; });
    for (let i = 0; i < 160; i++) r.b.send({ type: 'input', matchId: 'x', seq: i, input: {} });
    await new Promise((done) => setTimeout(done, 1200));
    assert.equal(closed, false);
    r.b.send({ type: 'ping', sent: 1 }); await r.b.wait((m) => m.type === 'pong');
  } finally { r.a.ws.close(); r.b.ws.close(); await r.service.close(); }
});
