# Online multiplayer

Online Wrestling runs the **same city wrestling game as solo play**, with the
rival AI replaced by the joining player's controls. All six city layouts, city
bounds, water, building destruction, torn and carried buildings, foreign objects,
military interference, entrances, grapples, pins, signatures, finishers, commentary,
HUD, camera and touch controls come from the existing game modules.
There is no separate arena boundary or substitute online move set. Online VS uses
the existing two-player one-fall brawl rules, in the full city.

## Play

Open **Online Multiplayer**, choose a fighter, mode and city, create a room, and
share its six-character code or invite link. The other player joins and chooses
their fighter. Both press **Ready**; both games must finish loading before play
starts. The default server is `https://kaiju-nvvv.onrender.com`.

Use the normal wrestling controls:

- Keyboard/mouse: WASD, mouse look, left click to strike (hold for heavy), F for a
  heavy, right click or C to block, E to grab/reverse/pin, R to taunt, Q to finish,
  Shift to sprint, Tab/T/middle click to toggle lock-on, 1/2/3/Space for powers.
- Controller: the existing wrestling mapping, including left-stick movement,
  A strike, B grab, LT block, RT finisher, LB sprint and R3 lock-on.
- Touch: the existing joystick, camera drag, Smash, powers and wrestling buttons.
  There is no replacement grid of online-only buttons.

Each player has their own original fight/free camera and HUD. Menus do not pause
an online match: your fighter receives neutral controls while your menu is open.
Keep the room host's game active; the host simulates the city for both players.
A lost socket connection has a 20-second reconnect window, including in the
lobby. If the host switches away, the guest sees a paused-host message; returning
to the game resumes synchronization. A connected host has up to two minutes to
resume sending state before a forfeit, including while rendering the first frames.
Cold city downloads have a five-minute loading window. Heartbeats and seat
resumption use that same grace while loading, so shader compilation cannot
consume the normal 20-second reconnect allowance. Outside loading, any valid
message or pong refreshes a 60-second heartbeat deadline. Loading, delayed host state
and a disconnected socket have distinct status messages. There is no host migration or page-reload resume. Both players must
request a rematch; online matches never silently replace a human with AI.

Each player's active local profile records their own result as Online Wrestling
or Online VS, independently of solo achievements, City Challenges and the Tour.
Profile backups include online history. This does not add accounts or cloud saves.

## Architecture

The room host runs `createWrestling` and the original `game.js` world update. The
joining player sends the **original input reader's world-space intents**. The host
supplies the real rival's intents instead of calling `rivalAI.update`. AI-only
handicaps, automatic pin escapes and pursuit bonuses are disabled for the human.

Render brokers rooms, seat credentials, loading barriers, guest inputs, host
snapshots, reconnects, disconnect forfeits and mutual rematches. Only seat 0 can
publish world state, and only seat 1 can supply remote fighter input. Each match
has its own ID and increasing state sequence. Protocol 2 prevents older arena-only
clients and servers from joining these matches.

Snapshots reproduce fighter state and paired grapple poses, original combat
presentation events, destroyed/damaged city lots, torn building sections, carried
and thrown objects, ropes/throwables, military poses and projectiles. Buildings
use stable lot IDs rather than rendering array indices or scene UUIDs. A joining
client applies visual state without running damage, building physics or rival AI.
The original city, prop and carving renderers draw the synchronized objects.

Falls and holes come from the host as well (`src/online/world.js`). `falls` names the
buildings that came down in the last 3 s, which way each went and when; `blows` names the
last 32 holes made by shells and bombs. The guest's own city plays them (`world.fallAs`,
`sameBlow`), on the host's clock. What he could not see, because he was away for more than
4 s, is put down without a show, a few milliseconds' worth a frame. Blocks, dust and cracks
are each side's own.

These are **private matches with a trusted host**, not server-verified ranked
competition. This deliberate change removes the reduced headless simulation that
had omitted core city gameplay. The host can modify its local game, so ranked
ratings or trusted rewards would require a dedicated full-world authority later.
A server restart interrupts rooms, and a host browser must remain active.

## Local development

Node.js 22 or newer:

```sh
npm ci
SERVE_GAME=1 npm run server
```

Open `http://localhost:8787/?vo=0` twice and use the lobby. For other devices use
HTTPS/WSS behind a TLS reverse proxy. Plain WS is allowed only for localhost.
The optional development static server serves game files, not private/server files.

## Render deployment

GitHub Pages serves the game; Render serves the WebSocket endpoint `/online` and
health endpoint `/health` (including the deployed commit in `build`). Existing manually created Render services continue to
use `server/Dockerfile` on branch `main`.

| Setting | Value |
|---|---|
| Runtime | Docker |
| Dockerfile | `server/Dockerfile` |
| Build context | `.` |
| Root directory | Blank |
| Health check | `/health` |
| `PORT` | `8787` |
| `ALLOWED_ORIGINS` | `https://corycowgill.github.io` |

Use one instance because room ownership is in memory. Choose the instance plan in
Render; a free instance may sleep when idle. The optional `render.yaml` Blueprint
selects a paid Starter service, but is not required for a manual Hobby deployment.

After a server change, wait for the Render deployment to finish and refresh both
players' games. A protocol mismatch asks players to reload. A new server address
can be set in the `kaiju-online-server` meta tag in `index.html` or entered in the
lobby. Invite links fill the address/code without connecting automatically and
never include the private reconnect credential.

For another Docker host:

```sh
docker build -f server/Dockerfile -t kaiju-online .
docker run --rm -p 8787:8787 \
  -e ALLOWED_ORIGINS=https://corycowgill.github.io kaiju-online
```

`ALLOWED_ORIGINS` accepts comma-separated exact browser origins, without a path or
trailing slash. An empty value permits development origins. The service bounds
connections, room count, message size and message rate. There is no database.

## Validation

`npm test` covers original movement/facing intents, room admission, loading,
state ownership, remote input relay, reconnects with city/prop state, forfeits and
mutual rematches. Rendering tests round-trip torn tower sections, flying chunks,
whole carried buildings and military poses through the original modules.
`npm run smoke` also exercises the original wrestling director and city assets.
Browser checks use independent players and verify original HUD/camera/controls,
travel outside the ring, city destruction, carried objects and military run-ins.

## Replay and performance checks

Online winners and losers can both request a rematch. Match disposal removes touch
handlers and snapshot listeners. Scene teardown clears mover instance batches,
and batches unused for 60 render frames expire without freeing source geometry; held keys, attacks and pending network commands
are reset on rematch, focus loss and pause boundaries. A neutral release bypasses
normal input throttling without flooding the connection while a menu stays open.

The host checks transport backpressure before capturing the city. Normal snapshots
go to the guest; the host keeps its own state locally. Results and forfeits still
reach both players. The city (`world`) goes with every second state, now and then with two
in a row, and always with a result; a state without it means "as it was". The guest draws
cars, walkers, military and shells on their way from one such state to the next. Events
older than 4 s are sent again only if they matter to somebody who comes back (`LASTING` in
`src/online/protocol.js`).

For repeated original-rules CPU simulations with real city and rig assets:

```sh
KAIJU_REPLAY_ROUNDS=6 KAIJU_NETWORK_PROFILE=1 node tools/smoke_test.mjs --run desktop low chicago wrestling
```

The optional payload profile measures capture, JSON encoding/decoding and replica
application with the seven military rigs and traffic. It reports CPU timings and
packet size, without a GPU frame-rate claim.

## Low-frame-rate behavior

The online host now uses the same adaptive-resolution control as solo play.
Sustained slow frames (including visible hitches over 250 ms) can lower pixel
ratio within the selected quality floor; stable fast frames recover gradually.
Loading frames are excluded.

A host render frame advances gameplay in steps of at most 50 ms, up to 200 ms
in total. This preserves movement and match time at 5–60 render FPS without an
unbounded catch-up loop after a long stall. Raw key/button edges are consumed
once; snapshots are published after the whole frame's simulation. Host menus
still suppress only the host's controls. Guest animation and controller look
use elapsed real time, with the host's slow-motion/freeze scale applied to visuals.

To exercise the original Wrestling and VS movement, strike damage, single-input
handling, match clocks and fall rules at 60, 30, 20, 10 and 5 FPS:

```sh
KAIJU_FRAME_RATE_CHECK=1 KAIJU_REPLAY_ROUNDS=6 node tools/smoke_test.mjs --run desktop low chicago wrestling
```

These are CPU/gameplay checks. They do not certify GPU frame rate or latency on
all devices or internet connections.
