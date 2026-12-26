import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';

import {
  PROTOCOL,
  CITIES,
  FIGHTERS,
  sanitizeInput,
  validHostState,
} from '../src/online/protocol.js';
const token = () => randomBytes(24).toString('base64url');
const cleanName = (v) =>
  Array.from(
    String(v || 'Player')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim(),
  )
    .slice(0, 24)
    .join('') || 'Player';
const code = () => randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.ktx2': 'image/ktx2',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};
export function createOnlineServer({
  allowedOrigins = [],
  serveGame = false,
  maxRooms = 100,
  reconnectMs = 20000,
  heartbeatMs = 10000,
  heartbeatTimeoutMs = 60000,
  now = Date.now,
} = {}) {
  const rooms = new Map(),
    peers = new Set();
  let closing = false;
  const send = (ws, data) => {
    if (ws?.readyState === WebSocket.OPEN) {
      if(data.type==='snapshot'&&!data.state?.result&&ws.bufferedAmount>128*1024)return;
      if (ws.bufferedAmount > 1024 * 1024) {
        ws.close(1013, 'Connection too slow');
        return;
      }
      ws.send(JSON.stringify(data));
    }
  };
  const broadcast = (room, data) => room.seats.forEach((s) => send(s?.ws, data));
  function publicRoom(r) {
    return {
      code: r.code,
      mode: r.mode,
      city: r.city,
      phase: r.phase,
      hostActive: r.seats[0]?.active !== false,
      seats: r.seats.map((s) =>
        s
          ? {
              name: s.name,
              fighter: s.fighter,
              ready: s.ready,
              loaded: s.loaded,
              connected: !!s.ws,
              rematch: s.rematch,
            }
          : null,
      ),
    };
  }
  const roomUpdate = (r) => broadcast(r, { type: 'room', room: publicRoom(r) });
  function detach(ws, explicit = false) {
    const r = rooms.get(ws.roomCode),
      seat = ws.seat;
    if (!r || r.seats[seat]?.ws !== ws) return;
    const s = r.seats[seat];
    s.ws = null;
    s.lostAt = now();
    s.ready = false;
    if (explicit && r.game) forfeit(r, seat);
    // Keep the resume token through temporary Wi-Fi drops, including in the lobby.
    if (explicit && !r.game) r.seats[seat] = null;
    ws.roomCode = null;
    // Left while the match was loading: nobody is coming, so the other one is told now, not in five minutes
    if (explicit && r.phase === 'loading') {
      broadcast(r, { type: 'error', message: 'Match interrupted. No result recorded.' });
      r.seats.forEach((v) => { if (v?.ws) v.ws.roomCode = null; });
      rooms.delete(r.code);
      return;
    }
    roomUpdate(r);
  }
  function forfeit(r, seat) {
    if (r.phase === 'over') return;
    const state = r.game?.snapshot;
    r.phase = 'over';
    r.started = now();
    roomUpdate(r);
    if (state) {
      state.result = {
        winner: seat === 0 ? 'rival' : 'player',
        reason: 'disconnect',
      };
      state.tick++;
      r.game.snapshot = state;
      broadcast(r, { type: 'snapshot', matchId: r.matchId, state });
    } else
      broadcast(r, {
        type: 'error',
        message: 'Match interrupted. No result recorded.',
      });
  }
  function beginLoading(r) {
    r.game = null;
    r.phase = 'loading';
    r.started = now();
    r.matchId = token();
    r.seats.forEach((s) => {
      s.loaded = false;
      s.rematch = false;
      s.seq = -1;
    });
    roomUpdate(r);
    broadcast(r, { type: 'load', matchId: r.matchId, room: publicRoom(r) });
  }
  const server = http.createServer(async (req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          ok: true,
          protocol: PROTOCOL,
          rooms: rooms.size,
          build: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || 'development',
        }),
      );
      return;
    }
    if (serveGame && ['GET', 'HEAD'].includes(req.method))
      try {
        const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname),
          rel = pathname === '/' ? 'index.html' : pathname.slice(1);
        if (
          rel.split('/').some((p) => p.startsWith('.')) ||
          (!['index.html', 'node_modules/three/build/three.module.js'].includes(rel) &&
            !['src/', 'assets/'].some((p) => rel.startsWith(p)))
        )
          throw Error();
        const file = path.resolve(ROOT, rel),
          safe = path.relative(ROOT, file);
        if (
          !file.startsWith(ROOT) ||
          (!['index.html', 'node_modules/three/build/three.module.js'].includes(safe) &&
            !['src/', 'assets/'].some((p) => safe.startsWith(p)))
        )
          throw Error();
        const bytes = await readFile(file);
        res.writeHead(200, {
          'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        res.end(req.method === 'HEAD' ? undefined : bytes);
        return;
      } catch {
        /* fall through */
      }
    res.writeHead(404);
    res.end('Not found');
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 1024 * 1024,
    path: '/online',
    perMessageDeflate: {
      threshold: 1024,
      serverNoContextTakeover: true,
      clientNoContextTakeover: true,
      zlibDeflateOptions: { level: 1 },
      concurrencyLimit: 2,
    },
    verifyClient: ({ origin }, done) =>
      done(!allowedOrigins.length || allowedOrigins.includes(origin), 403, 'Origin not allowed'),
  });
  wss.on('connection', (ws) => {
    if (peers.size >= 500) {
      ws.close(1013, 'Server full');
      return;
    }
    peers.add(ws);
    ws.lastSeen = now();
    ws.lastRate = now();
    ws.rate = 0;
    ws.bytes = 0;
    ws.on('pong', () => {
      ws.lastSeen = now();
    });
    send(ws, { type: 'hello', protocol: PROTOCOL });
    ws.on('message', (bytes) => {
      try {
        const time = now();
        if (time - ws.lastRate >= 1000) {
          ws.lastRate = time;
          ws.rate = 0;
          ws.bytes = 0;
        }
        ws.bytes += bytes.length;
        if (
          ((ws.seat !== 0 || !ws.roomCode) && bytes.length > 4096) ||
          ws.bytes > 8 * 1024 * 1024
        ) {
          ws.close(1008, 'Message budget exceeded');
          return;
        }
        if (++ws.rate > 1000) {
          ws.close(1008, 'Too many messages');
          return;
        }
        const m = JSON.parse(bytes);
        // (a stalled line delivers its backlog in one go, some 30 inputs for each second of it: the excess is
        // let drop. It used to be the end of the connection)
        if (ws.rate > 100) {
          if (m?.type === 'input' || m?.type === 'state' || m?.type === 'ping') return;
          if (ws.rate > 200) { ws.close(1008, 'Too many messages'); return; }
        }
        if (!m || typeof m !== 'object') throw Error('Invalid message.');
        if (m.protocol !== PROTOCOL) throw Error('Game versions differ. Reload both games.');
        ws.lastSeen = time;
        let r = rooms.get(ws.roomCode),
          s = r?.seats[ws.seat];
        if (m.type === 'ping') {
          send(ws, { type: 'pong', sent: m.sent });
          return;
        }
        if (m.type === 'leave') {
          detach(ws, true);
          send(ws, { type: 'left' });
          return;
        }
        if (m.type === 'resume') {
          if (r) throw Error('Leave the current room first.');
          r = rooms.get(String(m.code).toUpperCase());
          const seat = r?.seats.findIndex((v) => v?.token === m.token);
          if (seat === undefined || seat < 0) throw Error('This room is no longer available.');
          s = r.seats[seat];
          const resumeWindow = r.phase === 'loading' ? Math.max(reconnectMs, 300000) : reconnectMs;
          if (!s.ws && time - s.lostAt > resumeWindow)
            throw Error('The reconnect window has ended.');
          s.ws?.close(4001, 'Session resumed elsewhere');
          s.ws = ws;
          s.lostAt = 0;
          s.seq = -1;
          ws.roomCode = r.code;
          ws.seat = seat;
          send(ws, {
            type: 'joined',
            seat,
            token: s.token,
            room: publicRoom(r),
          });
          roomUpdate(r);
          if (r.matchId && ['loading', 'playing', 'over'].includes(r.phase))
            send(ws, { type: 'load', matchId: r.matchId, room: publicRoom(r) });
          return;
        }
        if (m.type === 'create' || m.type === 'join') {
          if (!FIGHTERS.includes(m.fighter)) throw Error('Choose a fighter.');
          if (r) throw Error('Leave the current room first.');
          if (m.type === 'create') {
            if (rooms.size >= maxRooms) throw Error('Server full. Try again later.');
            if (!CITIES.includes(m.city) || !['title', 'vs'].includes(m.mode))
              throw Error('Choose a supported match.');
            let id;
            do {
              id = code();
            } while (rooms.has(id));
            r = {
              code: id,
              mode: m.mode,
              city: m.city,
              phase: 'lobby',
              seats: [null, null],
              created: time,
              started: time,
              game: null,
            };
            rooms.set(id, r);
          } else {
            r = rooms.get(String(m.code).toUpperCase());
            if (!r || r.phase !== 'lobby') throw Error('This room is no longer available.');
          }
          const seat = r.seats.findIndex((v) => !v);
          if (seat < 0) throw Error('This room is full.');
          if (!FIGHTERS.includes(m.fighter)) throw Error('Choose a fighter.');
          s = {
            name: cleanName(m.name),
            fighter: m.fighter,
            token: token(),
            ws,
            ready: false,
            active: true,
            loaded: false,
            rematch: false,
            seq: -1,
            lostAt: 0,
          };
          r.seats[seat] = s;
          ws.roomCode = r.code;
          ws.seat = seat;
          send(ws, {
            type: 'joined',
            seat,
            token: s.token,
            room: publicRoom(r),
          });
          roomUpdate(r);
          return;
        }
        if (!r || s?.ws !== ws) throw Error('Join a room first.');
        if (m.type === 'ready') {
          if (r.phase !== 'lobby') return;
          s.ready = !!m.ready;
          if (r.seats.every((v) => v?.ready && v.ws)) beginLoading(r);
          else roomUpdate(r);
        } else if (m.type === 'activity') {
          if (ws.seat === 0 && typeof m.active === 'boolean' && s.active !== m.active) {
            s.active = m.active;
            roomUpdate(r);
          }
        } else if (m.type === 'loaded') {
          if (m.matchId !== r.matchId || !['loading', 'playing', 'over'].includes(r.phase)) return;
          s.loaded = true;
          if (r.phase === 'loading' && r.seats.every((v) => v?.loaded && v.ws)) {
            r.game = { snapshot: null, tick: -1 };
            r.phase = 'playing';
            r.started = time;
            r.lastState = time;
            roomUpdate(r);
          }
          if (r.game?.snapshot)
            send(ws, {
              type: 'snapshot',
              matchId: r.matchId,
              state: r.game.snapshot,
            });
        } else if (m.type === 'input') {
          if (r.phase !== 'playing' || !s.loaded || m.matchId !== r.matchId) return;
          if (!Number.isSafeInteger(m.seq) || m.seq <= s.seq) return;
          s.seq = m.seq;
          if (ws.seat === 1)
            send(r.seats[0]?.ws, {
              type: 'remote-input',
              matchId: r.matchId,
              input: sanitizeInput(m.input),
            });
        } else if (m.type === 'state') {
          if (
            ws.seat !== 0 ||
            r.phase !== 'playing' ||
            m.matchId !== r.matchId ||
            !validHostState(m.state) ||
            !m.state.fighters.every((f, i) => f.key === r.seats[i].fighter) ||
            m.state.tick <= r.game.tick
          )
            return;
          r.game.tick = m.state.tick;
          r.game.snapshot = m.state;
          r.lastState = time;
          if (m.state.result) {
            r.phase = 'over';
            r.started = time;
            roomUpdate(r);
          }
          const packet = { type: 'snapshot', matchId: r.matchId, state: m.state };
          if (m.state.result) broadcast(r, packet);
          else send(r.seats[1]?.ws, packet);
        } else if (m.type === 'rematch') {
          if (r.phase !== 'over') return;
          s.rematch = true;
          roomUpdate(r);
          if (r.seats.every((v) => v?.ws && v.rematch)) beginLoading(r);
        } else throw Error('Unsupported message.');
      } catch (e) {
        send(ws, { type: 'error', message: e.message || 'Invalid message.' });
      }
    });
    ws.on('close', () => {
      peers.delete(ws);
      if (!closing) detach(ws);
    });
    ws.on('error', () => {});
  });
  async function listen(port = process.env.PORT || 8787, host = '0.0.0.0') {
    await new Promise((resolve) => server.listen(port, host, resolve));
    return server.address();
  }
  const timer = setInterval(() => {
    for (const r of rooms.values())
      if (r.game && r.phase === 'playing') {
        // Allow a backgrounded host or a slow first frame to recover.
        // Actual socket disconnects still use the normal reconnect window.
        if (r.seats[0]?.ws && now() - r.lastState > 120000) {
          forfeit(r, 0);
          continue;
        }
        for (let i = 0; i < 2; i++)
          if (!r.seats[i]?.ws && now() - (r.seats[i]?.lostAt || r.started) > reconnectMs)
            forfeit(r, i);
      }
    for (const [id, r] of rooms) {
      if (r.phase === 'lobby') {
        let changed = false;
        r.seats.forEach((s, i) => {
          if (s && !s.ws && now() - s.lostAt > reconnectMs) {
            r.seats[i] = null;
            changed = true;
          }
        });
        if (changed) roomUpdate(r);
      }
      if (r.phase === 'loading' && now() - r.started > 300000) {
        broadcast(r, {
          type: 'error',
          message: 'Loading timed out. Create a new room.',
        });
        r.seats.forEach((s) => {
          if (s?.ws) s.ws.roomCode = null;
        });
        r.game = null;
        rooms.delete(id);
      } else if (
        (!r.seats.some((s) => s?.ws) &&
          now() - Math.max(r.created, ...r.seats.map((s) => s?.lostAt || 0)) > reconnectMs) ||
        (r.phase === 'lobby' && now() - r.created > 1800000) ||
        (r.phase === 'over' && now() - r.started > 600000)
      ) {
        broadcast(r, {
          type: 'error',
          message: 'This room is no longer available.',
        });
        r.seats.forEach((s) => {
          if (s?.ws) s.ws.roomCode = null;
        });
        r.game = null;
        rooms.delete(id);
      }
    }
  }, 100);
  const heartbeat = setInterval(() => {
    for (const ws of peers) {
      // Shader compilation can block a browser's networking callbacks. Keep
      // the socket and seat alive through the existing city-loading window.
      const loading = rooms.get(ws.roomCode)?.phase === 'loading';
      const timeout = loading ? Math.max(heartbeatTimeoutMs, 300000) : heartbeatTimeoutMs;
      if (now() - ws.lastSeen > timeout) ws.terminate();
      else ws.ping();
    }
  }, heartbeatMs);
  return {
    server,
    rooms,
    listen,
    async close() {
      closing = true;
      clearInterval(timer);
      clearInterval(heartbeat);
      for (const ws of peers) ws.terminate();
      for (const r of rooms.values()) r.game = null;
      await new Promise((resolve) => wss.close(resolve));
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const service = createOnlineServer({
    allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean),
    serveGame: process.env.SERVE_GAME === '1',
  });
  service
    .listen()
    .then((address) => console.log(`Kaiju online server listening on ${address.port}`));
  for (const signal of ['SIGTERM', 'SIGINT'])
    process.on(signal, async () => {
      await service.close();
      process.exit(0);
    });
}
