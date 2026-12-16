# KAIJU HAVOC

> A 100% browser-based, three.js-powered Tokyo destruction simulator. Pick a giant monster. Stomp the city. Vaporize the army. Repeat until the high score weeps.

**GitHub Pages URL (once enabled):** [corycowgill.github.io/Kaiju](https://corycowgill.github.io/Kaiju/). Works on iPhone Safari (landscape) too.

A [Hallucinated Games](https://www.hallucinatedgames.com) joint -- the studio that lets the model cook, then eats whatever comes out of the oven.

---

## The Pitch

You are a building-sized rage problem.

Tokyo has not consented. Their tanks, helicopters, jets, walking war-mechs, twitchy infantry squads, and a particularly grumpy boss kaiju are about to make their feelings known. Your feelings are *primarily* a chest beam. Your secondary feelings are a roar, a tail-sweep dash, and a building-pulverizing stomp. Your *ultimate* feeling is best described as "an apology, but cinematic."

There is no plot. There is a city. There is you. There is gravity and the sound of glass.

Pick your monster:

| Name | Vibe |
|---|---|
| Gorrak | Reptilian tyrant. Big HP, atomic breath. The classic. |
| Tridon | Three-headed storm brute. Faster, electric. Loud at parties. |
| Mechra | Cybernetic war machine. Plasma cannon, missile barrage. Doesn't sleep. |
| Cindervault | A basalt gorilla with molten seams and fists that crack the ground. |
| Brineveil | A deep-sea angler with a luminous lure and a pressure wave that scatters enemies. |
| Rimehorn | A glacier-armored musk ox that takes heavy punishment and charges through the line. |
| Vesperax | A quick amethyst mantis with scythe-like forearms. |
| Thornwake | A walking siege engine of ancient bark and living roots. |
| Ferrumaw | A bio-metal pangolin that fires scrap from its magnetic scales. |

Each one has a unique beam, roar, and charge attack with their own colors, costs, and damage profiles. Mostly the differences will be cosmetic until wave 4, when they will be very, very not.

---

## How to Play

### Desktop
- **WASD** -- move
- **Mouse** -- look (click the canvas to lock the pointer)
- **Shift** -- sprint
- **LMB** -- melee smash
- **1 / 2 / 3** -- beam / roar / charge
- **Space** -- stomp shockwave
- **Q** -- Ultimate (when rage is full)
- **Esc** -- pause

### Xbox controller (or any standard gamepad)
- **Left stick** -- move
- **Right stick** -- look
- **A** -- melee smash
- **X** -- beam
- **B** -- roar
- **Y** -- charge
- **RB** -- stomp / **RT** -- Ultimate
- **LB** -- sprint / **Start** -- pause

Plug it in. The game auto-detects it via the Gamepad API.

### iPhone / touchscreen
- **Left joystick** -- move
- **Drag right side** -- look
- **SMASH button** -- melee
- **Power buttons** at the bottom -- beam / roar / charge / stomp / ult
- **RUN** -- toggle sprint
- **II** -- pause

### Online multiplayer

Choose **ONLINE MULTIPLAYER** for private Wrestling or VS city matches. Create
a room, share its code or invite link, and have both players press **Ready**.
Wrestling keeps its original controls, HUD, camera, destructible cities, carried
buildings and military run-ins, with a human controlling the rival.
Online play requires a separate running match server; GitHub Pages hosts only the
frontend. See [server setup, controls, deployment and current limits](docs/online-multiplayer.md).

### Local 2 player

Choose **LOCAL 2 PLAYER** on the mode menu, or select **Local · 2 players** when setting up Title Match or VS. Pick P1's fighter from the roster and P2's fighter from the Player 2 list. Mirror matches are supported. Title Match is best of three falls; local VS is a one-fall brawl using the wrestling combat system. Both players share an automatic camera.

Use a shared keyboard, P1 keyboard + P2 controller, or two standard controllers. Auto selects a layout from the connected controllers; press a button on each controller before launching so the browser can detect it. Device assignments stay fixed until the next match. Disconnecting a controller pauses play; reconnect it and resume, or quit to change layouts. Touch-only local play is not supported.

| Action | P1 keyboard | P2 keyboard | Standard controller |
|---|---|---|---|
| Move | WASD | Arrow keys | Left stick |
| Strike / hold for heavy | V | J | A / ✕ |
| Heavy | F | K | Hold strike |
| Grab / reverse / pin | E | L | B / ○ |
| Block / reverse strike | C | O | LT |
| Taunt / comeback | R | U | D-pad up |
| Finisher / ultimate | Q | P | RT |
| Beam / roar / charge | 1 / 2 / 3 | 7 / 8 / 9 | X / D-pad down / Y |
| Stomp | Space | 0 | RB |
| Sprint / signature modifier | Left Shift | Right Shift | LB |
| Pause | Esc | Esc | Start |

New to the Title Match? Pick **Training · learn the moves** in the PLAYERS list on the fighter screen: seventeen short lessons against a partner who will not fight back, from moving and striking through blocks, reversals, every grapple, powers and the finisher to the pin. Nothing in a training session is recorded.

The solo Title Match's **AI LEVEL** sets the rival. **Easy** is meant for a child: the rival reacts
late, attacks one move at a time with long breaks, rarely blocks, never reverses a grab or mashes out
of your hold, hits half as hard with 70% of the health, and can be knocked out with plain punches. Your
kick-outs and hold escapes need about half the mashing, its kick-outs come less often, and you get a
real chance to kick out of its finisher. Medium is the game as tuned; Hard reacts faster, defends more
and hits harder (`AI_LEVELS` in `src/wrestling/match.js`, `AI_BRAIN` in `src/wrestling/rivalAI.js`).

Grab a downed opponent: hold to pin, tap to pick up. In a lock-up, move and strike to choose a throw; grab performs a slam. Mash your own strike, grab or power buttons to escape a pin or hold. The in-game **CONTROLS** panel shows these bindings. Some keyboards limit simultaneous keys; a controller layout avoids that hardware limitation.

P2 is a guest. The active P1 profile records local wins, losses, falls and the opponent separately from solo modes. Local matches do not advance solo trophies, high scores, challenges or championship campaigns. **Play Again** rematches the same setup.

### The loop
1. Stomp buildings, eat the score.
2. Pop pickups for HP / rage / bonus score (they fall out of the rubble).
3. Survive a wave of military.
4. **Pick an upgrade card** (HP, damage, speed, regen, rage, combo, refill).
5. Wave gets meaner. Boss every 4 waves.
6. Die. Yell. Restart. Beat your high score (yes, it's saved).

Chained kills/destruction ramp a **combo multiplier** up to 5x. Big kills and the Ultimate trigger a **brief slow-mo** because we're not above it.

### Military combat and hit feedback

Military units now accelerate and turn smoothly instead of snapping to face the
kaiju. Ground units steer around intact building footprints, including rotated
city blocks, avoid water and play-area edges, and spread out locally. Destroying
a blocker opens the route immediately. A cached footprint index keeps collision
queries local even when a city contains very wide bridges.

- **Tanks** split into opposing flank lanes, reverse when crowded, then brace,
  align their hull, and show a muzzle charge before firing a leading shot.
- **Infantry** advances and skirmishes laterally, falls back at close range, and
  fires short two-round bursts. Run-and-shoot clips now accompany real movement.
- **Helicopters** make burst-firing passes, bank with their lateral movement,
  and break away between passes, with smoothly changing altitude and rotor motion.
- **Mechs** advance or backstep, plant for telegraphed dual-cannon volleys, and
  retain their attack clip through the firing sequence. Faster movement uses the
  authored in-place running clip; walk playback follows speed and direction.
- **Jets** bank into continuous return passes instead of teleporting to a new
  approach position. Afterburner movement is smooth rather than random each frame.
- **Artillery** relocates if approached, pauses to aim, and fires at a fixed,
  slightly leading target. The warning ring shows the actual 18-unit blast radius,
  with a shrinking countdown ring. Environmental blasts do not award player credit.

Confirmed hits produce impact sparks, a brief hit marker (gold on a kill), and
local flinch/recoil without changing shared model materials. Surviving ordinary
units briefly stagger and interrupt cannon windups; boss telegraphs remain intact.
Melee, stomp, and charge contacts add a rate-limited impact sound, light camera
kick, and a short hit pause. Continuous beams do not repeatedly freeze combat.
Reduced-motion preferences disable that extra camera kick and hit pause. Ground
melee and trample damage no longer hit jets overhead.

`src/militaryMotion.js` owns steering, collision and hit reactions;
**Buildings fall.** A destroyed building does not vanish in a fireball: it comes
down. Its own model is drawn as two to five storey-bands (the tear shader's
boxes, so the break is jogged and charred) that give way from the bottom while
the stack above rides down, leans away from the blow and shears apart. A tower (36 u, about
180 m, and up) goes in five to nine shorter bands on desktop, so it comes down
floor group by floor group over three to four seconds. As each
band gives way it breaks into two to nine blocks of the building's own walls
(`_breakBand`) that tumble outward, bounce once and come to rest around the
footprint. Every band throws dust and chunks from the walls and kicks the
camera; the last one lands with a shock ring, a dust plume, a smoke column and a
second boom, and the blocks settle into the rubble. A block is not a shell: its inside is filled
with boxes of bare floors and columns (`_coreRows`: rows fitted to the
building's real outline at two levels of the band, so turned, round and
stepped plans stay within their walls; all of them one instanced mesh, 3000
boxes on desktop, 260 on phones, wreckage included; lattice structures get none). About half of
slender towers (28 u and up, 1.8 times taller than wide) do not come straight
down but go over sideways, away from the blow: the foot is crushed, the rest
turns about its far edge as one piece and breaks into blocks along the street
where it lands, and `world.onTowerCrush` lets the game flatten what it fell on
(not online, where each client rolls its own dice). About half the blocks of a
building do not sink away with the rest: they bed into the rubble and stay for
the round (`_bakeWreck`: when the fall ends, the building's triangles inside
each kept block's box are cut out on the CPU and merged, one mesh per building
mesh with the building's own shared material; up to 12 blocks a building, 70
buildings and 120 meshes of wreckage on desktop, 4 / 10 / 16 on phones, the
oldest sinking away first). The merge is a generator given 2.5 ms a frame
(`_runBakes`), the live blocks staying drawn until it is done, and the wreckage
is charred toward its breaks (vertex colours, on a copy of the material). It
looks wrecked, not clean: the tear shader's mode 3 soots it in blocks of three
sizes, takes most of the colour out and leaves an ember here and there; broken
masonry is heaped against the blocks and the ground under them is burnt black
(`_scorchAt`, one instanced mesh).

**Damage shows before the fall.** As a building's health passes 60 % and 30 % a
hole is broken into the wall that faces the blow (`_damageHole`): the building
leaves the shared instanced meshes and is drawn as copies of its own meshes
that discard what is inside the holes' boxes (the tear shader: jogged, charred,
glowing edges), both sides of its walls so the far wall is seen dark from
within, with boxes of bare floors fitted behind each hole. Its bands and blocks
keep the holes when it falls. 40 meshes of damaged buildings at once on desktop,
8 on phones; the one damaged longest ago is made whole again for room. The wall
breaks off in pieces too (`_shed`, the collapse's flying debris at small sizes):
chips fly from each blow, more of them once the building is under half health;
an opening hole throws its wall into the street with a burst of dust; and an
open hole keeps crumbling, a piece off its lip now and then.

**Fire.** Some holes (all of those a toppling tower makes in its neighbours)
and a few blocks of each wreck burn for 10 to 20 s: two additive cones a fire,
all in one instanced mesh (24 fires on desktop, 6 on phones), with smoke and
embers (`_updateFires`). How long it takes,
how much dust and debris, how big the chunks and the rubble pile, and how hard
the camera shakes all follow the building's height and footprint; flying
concrete takes the building's stone. A tower or landmark the player fells holds
a beat of slow motion as it starts to go. A handful of buildings fall in bands
at once (110 band and block meshes on desktop, 14 on phones; a band that
would go over is crushed flat instead); the rest of a burst sink and
flatten as one mass at no extra draws, and past 44 falls at once (12 on phones)
they still do, instead of vanishing. Fences and festival kit go at once
(`_startFall` in `src/city.js`).

**Low buildings are crushed, not deleted.** Houses, shops, garages and
warehouses under 5 u are most of every city (46 % of Tokyo's buildings, 74 % of
Chicago's, 84 % of San Francisco's) and used to vanish behind a fireball sized for
a tower. Now each is squashed where it stands: a jolt, the roof caves, the walls
splay out, it lists away from the blow and beds into its lot, and it stays lying
there for the round, crushed to about 1.5 u (a lot may be a raised pier deck). It
runs on its own instance matrices, no draws of its own, 240 at once on desktop
and 70 on phones; past that a low building takes its crushed pose in the same
frame, so an ultimate over a district flattens every house. Its show is its own
size (`_squashFx`, through the same per-frame budget as every collapse): a puff
of dust, crumbs the size of its storeys, a spark, now and then a gas flash, and
about a third of them catch fire. Bridges under 5 u sink into the river.

**Rubble heaps.** Every building of 5 u and up that comes down (not over water)
leaves a heap of its own floors on its lot (`src/rubbleHeap.js`): a faceted mound
of slabs, chunks and bent beams in the building's stone, as wide as its
footprint, that rises while the building falls into it. All of them are one
instanced mesh (400 lots on desktop, 120 on phones, the oldest reused). Each
band that gives way also blows dust out of every side at the crush line, not
only at the street. Flying chunks lose spin and speed at each bounce, come to rest
on the street instead of skating, a big one kicks up a puff when it lands hard,
and every chunk shrinks away over its last half-second.

**Damage and wrecks.** A unit below half health trails smoke, thicker below a
quarter. A killed unit does not vanish: helicopters and jets spin down trailing
smoke and blow up where they land (hurting ground units there), tanks and guns
burn out as charred hulks (flattened if they were stepped on), mechs topple and
then go up, and soldiers drop. Wrecks run as world effects (`Wreck` in
`src/enemies.js`), are capped per kind and clear themselves after a few seconds.

`src/enemies.js` owns tactics and model animation. `npm test` covers the actual
enemy classes, movement bounds, obstacle avoidance, attack cadence, interrupts,
freeze behavior, and continuous jet passes. Asset smoke checks also verify that
the loaded mech attack and infantry locomotion clips stay active correctly.

### Local player profiles

Open **Player Profile** in the top-right of the menu, from pause, or from results.
The profile menu shares the full-screen poster style, player cards, and fixed
red-and-gold command bar used by Championship Tour and City Challenges. Choose a
player, view their career, then continue or switch. You can preview another
player’s records without activating that profile. Arrow keys / D-pad select,
Enter / A confirms, and Escape / B goes back.

Create up to eight named players, rename the current player, and switch players
between runs. Deleting an inactive profile requires a second confirmation and
removes only that player's career. Each profile owns its trophies and unlock dates,
high score, Championship Tour belts, City Challenge medals and personal bests,
menu choices, wrestling tutorial progress, and game history. Graphics, audio,
and downloaded assets remain shared device settings.

Existing saves migrate automatically to **Player 1** on the first visit. Original
save keys remain untouched as a backup; new players start fresh. The selected
player persists between visits. Switching reloads the game after flushing the
current player's saves; delayed writes remain bound to the original player.
Switching and creating players are disabled during a run and when browser
storage is unavailable, while gameplay remains available for the session.

History records the latest 100 results across all game modes, including dates,
fighter, city, active play time, score, challenge medals, and wrestling fall
scores. Wins, losses, quits, and interrupted runs are distinguished, with lifetime
run/win/loss/play-time totals retained beyond the recent-history limit. History
starts with this update; earlier achievements and records are preserved without
inventing earlier match results. An unfinished run is marked interrupted on the
next visit. This is local browser storage, so profiles are specific to this
browser and device and are removed if its site data is cleared.

`src/playerProfiles.js` owns migration and profile-bound storage adapters;
`src/playerHistory.js` records results; `src/playerProfilesUI.js` presents careers.
`npm test` checks real ledger isolation, migration, late writes after switching,
storage failures, profile management, history retention, and interrupted runs.

### Profile backup and restore

Open **Player Profile**, select a player, and choose **Download backup**. The
JSON file includes that player’s achievements and unlock dates, history,
Championship Tour belts, City Challenge medals and records, high score, menu
choices, tutorial progress, and text language. You can back up an inactive
profile too. The game flushes the active career before downloading.

To transfer or recover a career, choose **Restore backup**, select the file,
review its summary, and choose a name. **Restore as new profile** creates a
separate local player and keeps existing careers intact. Duplicate names get a
suggested suffix you can edit. Select **Play as player** afterward to use the
restored profile and its language. Restoring is available between runs and
requires a free slot among the eight local profiles and working browser storage.

Only Kaiju Havoc profile backups up to 2 MB are accepted. Invalid, unsupported,
and unsafe data are rejected before saving. Failed writes do not replace an
existing player. The file transfers saved career progress, not an in-progress
match or the downloaded 3D assets, graphics, or audio settings. An unfinished
run in a restored backup is recorded as interrupted when that profile is loaded.

### Profile languages

Open **Player Profile** and use the **Text language** selector in the header.
Choose English, Español, Français, 日本語, or 简体中文 (Simplified Chinese).
The choice applies immediately and saves separately for each local profile.
New profiles can choose their language during creation; existing profiles start
in English. Switching players restores that player’s language.

The mode and fighter menus, profiles, Tour route, City Challenges, trophy names
and requirements, controls, pause/results screens, and core gameplay prompts
use bundled translations. Trophy search accepts both English and the selected
language. Player names and key bindings retain their original text. Spoken
audio stays in English; unlisted flavor/commentary text falls back to English.
If browser storage is unavailable, the chosen language works for the current
session. A language never changes controls, save identifiers, or achievement
progress.

Translation catalogs live in `src/locales/`; `src/i18n.js` handles profile-bound
preferences, interpolation and fallback. `src/i18nDOM.js` translates the legacy
menus’ text nodes and accessibility labels while preserving elements and their
listeners. It keeps the original text for live language changes and observes
new UI text; brand marks, player names, and key glyphs are excluded. Keep all
four translations and placeholder tokens when adding a catalog entry. For new
UI, `i18n.t(source, values)` is also available directly.

### Achievements and trophies

Open **Trophy Room** from the mode menu, pause menu, or results screen to browse
55 achievements: 31 for Havoc, 20 for wrestling, and four Legacy milestones.
Each has a custom illustrated badge, a Bronze / Silver / Gold / Platinum tier,
trophy points, and visible progress. Search by name or requirement and filter
by mode or unlock status. The original Platinum still requires the same 47
original trophies; the six City Challenge trophies and **America First** are additional rewards.
Unlock **America First** (Gold, 90 TP) by destroying Trump Tower in Chicago or New York
during Havoc. Either city earns the same trophy; destroying both does not award it twice. It has its own tower-and-stars badge and the in-game unlock toast.

Havoc trophies cover destruction, military kills, combos, score, cleared waves,
objectives, pickups, powers, and active survival time. Wrestling trophies track
pins, knockouts, reversals, suplexes, signatures, finishers, near-fall escapes,
environmental throws, match wins, and title defenses. Legacy trophies reward
playing all nine kaiju, visiting all six cities, and winning all six city titles.
VS Duel and Lone Soldier do not advance these trophies.

Unlocks display a queued in-game toast with the badge and a short chime that
respects the sound setting. Progress and unlock dates save automatically in
this browser on this device, across restarts and visits. Run and match targets
must be completed together; their progress shows your previous best. Loading,
pausing, and background time do not count toward survival. With browser storage
disabled or full, trophies still work for the current session.

Trophy Room supports mouse, touch, keyboard (Tab / Shift+Tab; Esc to close), and
gamepad (left/right to filter, up/down to scroll, A to activate, B/Start to close).
Opening it during a paused run preserves the pause when you close it.

The ledger lives in `src/achievements.js`, its collection and toasts in
`src/achievementUI.js` and `src/achievements.css`, and wrestling event subscriptions
in `src/wrestling/achievements.js`. Run `npm test` for progression and save tests;
`npm run smoke` also checks trophy unlocks through the real wrestling director.

### Championship Tour

Select **Championship Tour** on the mode screen to start or resume a saved
wrestling campaign. Choose any of the nine kaiju; each fighter keeps a separate
career and faces seven distinct rivals, with no mirror matches.

Win city belts in **Chicago → Washington DC → New York City → Seattle →
San Francisco → Tokyo**. Each city is best of three falls. Rivals gain health,
damage, and stronger AI pressure as the route advances. Winning all six city
belts unlocks the **World Heavyweight Championship** in Tokyo: the toughest
rival and a best-of-five match, requiring three winning falls. The final victory
awards the saved world crown and a championship trophy celebration.

Losses never remove earned belts: retry the current match from its results
screen or resume from the tour board later. An interrupted match restarts at
the same city. Wins save as soon as the match is decided. The board shows your
belts, opponents, match scores, times, attempts, and the next unlocked stop.
Progress is saved in this browser on this device; if browser storage is blocked
or full, the board identifies that progress will only last for the session.

Open the board during a paused match to inspect progress; close it to return to
the pause menu. Tour matches advance existing wrestling trophies. Ordinary
Title Match, including its title defenses, remains available separately.

The campaign model is `src/championshipTour.js`; the board and responsive styles
are `src/championshipTourUI.js` and `src/championshipTour.css`. `npm test` checks
campaign progression and saves. The asset smoke test also exercises the real
best-of-five final, its difficulty, and its result callback.

The tour uses the main menu’s full-screen poster style, portrait roster,
red-and-gold command bar, and keyboard/controller navigation. Choose a contender,
continue to the title route, then fight or retry the next unlocked stop. Back
returns from the route to contender selection before closing; opening the tour
from match results goes straight to the next title on the route. During a paused
match the route is read-only and closing it preserves the pause.

### Havoc City Challenges

Open **City Challenges** from the mode screen for 24 replayable missions:
four in each city along **Chicago → Washington DC → New York City → Seattle →
San Francisco → Tokyo**. Earn a medal in all four missions to unlock the next
city. Any of the nine kaiju can play; medals and personal bests are shared across
fighters, with the fastest run's fighter recorded in the save.

City Challenges uses the same full-screen campaign menu as Championship Tour:
choose a kaiju from the portrait roster, continue to city/mission selection, then
start the selected mission from the fixed command bar. Scenic city cards show
locks and medal counts; mission cards show medal targets and saved records.
Arrow keys and D-pad navigate the cards, Enter/A confirms, and Escape/B steps
back before closing. The mission board opens directly from results or pause;
during a live run it is read-only, and closing it preserves the pause.

- **Demolition Run:** destroy every gold-marked building before the deadline.
- **Military Siege:** clear three assaults, including the boss in the final one.
- **Precision Rampage:** destroy the marked landmark while preserving all three
  green-marked neighboring buildings. Losing any protected building fails the mission.
- **Power Trial:** destroy the marked buildings using only melee and the city's
  listed ability. Restricted abilities are disabled for all input devices.

Gold beacons and minimap diamonds identify targets; green markers identify
protected buildings. Marked targets have weakened foundations. Every mission
shows its bronze deadline and faster silver/gold thresholds, active countdown,
objective progress, and medal pace. Loading, pauses, and background tabs do not
consume mission time. The ordinary wave/upgrade loop is suspended during missions.

Mission results save medals, fastest completion time, best score, attempts, and
personal-best dates locally on this device. Slower replays and failures never
remove an earned medal. The mission board reports unavailable browser storage;
progress then remains available for the current session. Six new custom badge
trophies reward mission completion, gold medals, precision, siege and power
mastery, and all 24 gold medals. The original Platinum requirement is unchanged.

`src/havocChallenges.js` owns mission definitions, saves and rules;
`src/havocChallengeMode.js` owns in-world markers and the objective HUD;
`src/havocChallengesUI.js` owns the mission menu, with shared campaign shell and
roster styles in `src/championshipTour.css` and mission-specific styles in
`src/havocChallenges.css`. `npm test` covers progression,
medal boundaries, power restrictions, timing, and same-frame collateral. Asset
smoke checks validate actual mission targets and protected structures in every city.

**The Havoc run.** `src/havocRun.js` owns what a Havoc run builds towards and what
it leaves behind; `src/game.js` wires it in (`_havocRunStart`, `_havocRunUpdate`,
`_afterWave`). Each wave marks one named landmark as a bounty (gold beam, minimap
diamond, timer): razing it in time pays score, full rage and a second upgrade pick.
Upgrades include power modifiers (Aftershock, Paralyzing Roar, Chain Reaction,
Devourer, Adrenal Glands) and each boss (waves 4, 8, 12) is followed by an
evolution. Elites and reinforcements arrive at wave 4; from wave 3 a gold-marked command
tank makes the units round it reload faster until it is destroyed, which stuns
them. Clearing a wave fast (SWIFT) or nearly unhurt (UNTOUCHED) pays a bonus.
The menu's DIFFICULTY (Easy / Medium / Hard, `HAVOC_LEVELS` in `src/havocRun.js`)
scales drop size, enemy health, damage taken, gunnery, rage and DNA, and delays the
special units by one or two waves; Hard is the army at full strength.
Wave 12 is the
finale: claim the city or go endless. The last few units of a wave close in and
then retreat instead of being hunted. Runs bank DNA for the Evolution Lab (menu),
which sells starting perks, and each city keeps a checklist of landmarks razed.
Saved under `kaiju_havoc_meta_v1` (per player profile, included in backups).

Elites have an attack of their own (`_eliteAttacks`): the Siege Tank fires three-round
bursts, the Gunship a fan of rockets, the War Mech lobbed shells. The wave-8 boss is the
Mk II mech (tougher, shells from range). The finale's boss is the `Dreadnought`
(`src/enemies.js`, model `assets/military/dreadnought.glb`: Meshy text-to-3D, 24k tris,
split in Blender into hull, turret, barrels, radar and two racks, front on +Z, WebP textures): its turret tracks the kaiju but cannot traverse past 100 degrees either side of the bow
(the parts are posed in code each frame: turret yaw, gun elevation and recoil, racks raising
to launch, radar spin, hull shudder and track dust),
its rocket rain marks where each rocket lands, its hull crushes what is alongside, and it
goes into overdrive below half health.

---

## How It Was Built

This is a single-page web app -- no build step, no bundler, no npm install ritual. Just static files and an `<script type="importmap">` pointing at three.js on a CDN. Offline play needs only static hosting. Online rooms use the separate relay described in [Online multiplayer](docs/online-multiplayer.md).

### Stack
- **[three.js](https://threejs.org/) 0.160.0** for the WebGL renderer, scene graph, shaders, and `EffectComposer` postprocessing (bloom, god rays)
- **[Meshy AI](https://www.meshy.ai/)** for all 3D models -- kaiju, buildings, and debris are GLB assets generated with Meshy, loaded via GLTFLoader
- **Web Audio API** -- every sound effect is procedurally synthesized at runtime (oscillators + filtered noise). Zero audio assets besides background music.
- **HTML / CSS** for HUD, menus, and on-screen popups (positioned via 3D-to-2D projection each frame)
- **Vanilla ES modules** -- no framework, no transpiler, no virtual DOM
- **`localStorage`** for the high score so your shame persists across sessions

### Files
```
index.html            # Shell, HUD, mobile controls, CSS, importmap
src/
  game.js             # Main loop, scene/camera, player + powers, waves, upgrades
  monsters.js         # Selectable kaiju, stats, powers, and procedural fallback meshes
  city.js             # Procedural Tokyo layout + GLB building/debris placement
  enemies.js          # Tank, Helicopter, Mech, Jet, Artillery, Soldier, BossMech
  effects.js          # Legacy particle effects (explosions, sparks, beams)
  vfx.js              # Shader-based VFX manager with quality tiers + flipbook cache
  kaijuLoader.js      # GLB model and animation loading for the kaiju roster
  pickups.js          # HP / rage / score pickups
  audio.js            # Procedural Web Audio synthesis
  quality.js          # Device detection + graphics quality tiers (low/med/high)
assets/
  buildings/          # 22 Meshy AI GLB building models (landmarks + generic)
  debris/             # 6 Meshy AI GLB debris/rubble models
  kaiju_model/        # Gorrak and the six new kaiju, each in one animated GLB
  ghidorah_model/     # Ghidorah GLB animations (21 clips)
  mecha_model/        # Mecha GLB animations (20 clips)
  godzilla.webp       # Character select portrait
  ghidorah.webp       # Character select portrait
  mecha.webp          # Character select portrait
  music.mp3           # Background music loop
```

### 3D Models

The original models were generated with [Meshy AI](https://www.meshy.ai/) and exported as `.glb` files. The game loads building and debris templates once during the loading screen and clones them as needed.

**Kaiju** share a GLB format that packs each model, skin, textures, and animation clips into one file. The `kaijuLoader.js` module creates an `AnimationMixer` and exposes `play()` and `playOnce()` for animation blending.

**Buildings** -- 22 unique building models spanning skyscrapers, condos, shopping centers, and Tokyo landmarks (Tokyo Tower, Skytree, Tokyo Dome, Buddhist temple, Shinto shrine, nuclear plant, etc.). Each is auto-scaled to a target height and given an AABB collision hitbox derived from its bounding box.

**Debris** -- 6 unique concrete/twisted debris models replace the old procedural box chunks. When a building collapses, random debris GLBs are cloned, scaled to the building's proportions, and launched with physics (gravity, bounce, angular velocity). Ground rubble also uses GLB models.

### Notable design choices
- **GLB models + procedural layout.** The city layout, streets, and building placement are procedurally generated, but every visible mesh is a Meshy AI GLB model. The loading screen front-loads all assets in parallel.
- **Building destruction is GLB debris + physics.** When a tower's HP hits zero, it pops a fireball cluster, sprays 10-20 GLB debris chunks with gravity/bounce physics, leaves 3-5 ground rubble pieces, drops a 10-second smoke column, and shakes the camera proportionally to its height.
- **Shader-based VFX.** Explosions, beams, shockwaves, chain lightning, and all other effects use custom GLSL shaders registered through a VFX manager, with quality-tiered particle counts and texture resolutions.
- **Three graphics tiers** (low/med/high) auto-detected by device or overridden via `?q=low`. Controls shadows, bloom, particle density, god rays, texture resolution, and anisotropic filtering.
- **Bloom + god ray postprocessing** gated behind quality checks. iPhone gets a lighter render path.
- **Touch controls** use `visualViewport` + `env(safe-area-inset-*)` so the joystick / SMASH button never end up under the notch on landscape iPhone.
- **Camera-vs-building raycast** clamps the third-person camera distance so it never sits inside a tower.
- **Audio is lazily inited** on first user gesture (click / tap) to satisfy iOS autoplay policy, and resumed after tab background.
- **Loading screen** shows combined progress as kaiju animations, building templates, and debris models load in parallel. Building placement happens synchronously after all templates are ready.

### How it was *actually* written
By an AI agent, iteratively, in conversation with a human who kept saying things like "the buildings are too tanky" and "the lighting is too dark" and "the strafe is reversed." That's the Hallucinated Games house style: prompt, ship, refine, ship again. The full commit log on `claude/kaiju-game-threejs-YQ0SP` reads like a director's cut of the design process.

---

## Soundtrack

Drop a music file at one of these paths and it'll loop automatically when
the level starts:

```
assets/music.mp3
assets/music.ogg
assets/music.wav
```

If no file is found, the game falls back to a synthesized ambient drone
generated live by the Web Audio API, so there's always something playing.

The speaker button mutes everything (SFX + music).

## Run It Locally

To enable hosting, open the repository's **Settings → Pages**, choose
**Deploy from a branch**, select **main** and **/ (root)**, then save.
Once enabled, pushing changes to `main` automatically updates the site.
`.nojekyll` keeps the HTML, ES modules, and game assets served as static files
without Jekyll processing.

Any static server will do. Pick whichever doesn't make you sigh:

```bash
# Python
python3 -m http.server 8000

# Node
npx serve

# Or just drag index.html onto a browser tab. (Most browsers will need
# a real server for ES modules + importmap to resolve, but try it.)
```

Then visit `http://localhost:8000` and start stomping.

## Measuring Performance

`tools/perf_bench.mjs` plays scripted runs in your installed Chrome on your own graphics card
(not the software rasteriser `browser_look.mjs` uses) and reports frame rate, 1% lows,
p50/p99/max frame times, the CPU/GPU split, draws, the JS behind the worst frames, and every
shader program the game had to build mid-play (each one is a freeze). It needs Google Chrome
installed and `playwright-core` where Node can find it: on `NODE_PATH`, or in a folder named by
`PW_DIR` (`npm i playwright-core` there).

```bash
node tools/perf_bench.mjs --level chicago --scenario spin,run,fight --frames 900 --repeat 3
node tools/perf_bench.mjs --root ../other-checkout --level tokyo --scenario fight --hitch 8
```

Runs are deterministic (seeded RNG, a virtual 1/60 s clock), so frame *n* of two builds is the
same moment of the same fight. That makes "faster, and nothing looks different" provable:

```bash
node tools/perf_bench.mjs --root ../before --level tokyo --shots .look/a --frames 600
node tools/perf_bench.mjs --root .         --level tokyo --shots .look/b --frames 600
node tools/perf_diff.mjs .look/a .look/b --out .look/diff
```

A change that alters nothing on screen comes out at 0.000% of pixels in `spin` and at most
~0.06% in fights. Wrestling (`--mode title`) is not deterministic yet: its arena crowd draws
random numbers on its own schedule. Read the header of `perf_bench.mjs` for the rest
(`--passes`, `--profile`, `--vsync`, phone mode with `--query "&mobile=1"`).

---

## More Hallucinated Games

This game lives at **[hallucinatedgames.com](https://www.hallucinatedgames.com)** along with whatever else we let the model dream up next week.

Built fast. Built loud. Built by hallucination.


## Chicago graphics and gameplay pass

Grant Park festival crowds now have articulated limbs and individual reaction
speeds. Nearby guests flee toward safer entrances, steer around live structures
and water, and escape when they reach a gate. Crowd movement uses one instanced
draw with GPU limb animation and a 30 Hz steering update.

Festival lawns have varied wear, concession and entrance pennants move in the
wind, and lakefront foam advances toward the shore with subtle offshore whitecaps.
Tents, fences, and buildings below the kaiju's lower-body clearance crush on
contact without pushing it back. Bridges and taller buildings remain solid.
Festival destruction uses small panels, dust, and sparks, with lighter camera
shake; masonry retains heavier debris and smoke.

Power effects now run their complete expiry callback when removed by the effect
budget or a scene reset. Missile trails also clean up on expiry and retirement.

Run `npm install`, `npm test`, and `npm run smoke` for the regression and asset
checks. To play locally, run `python -m http.server 8765` from the repository,
then open `http://localhost:8765/?level=chicago`.


### Power effects

Power VFX combine the shipped animated fire/smoke/dust sprite sheets with
camera-facing energy ribbons, instanced debris and short impact flashes.
Roars use broken condensation fronts; tail and wing attacks leave directional
vapor and dust; the plasma cannon reveals narrow moving strands; electrical
attacks use thin branching arcs. Missile volleys launch in sequence above the
ground with ballistic flight and textured exhaust. Atomic detonations combine
a short flame eruption, flying embers, and an irregular rising smoke column.
The former luminous domes and large spherical hit flashes are removed from
the upgraded path. Bloom is narrower, and sun shafts no longer smear every
bright effect across the scene. Existing impact scorch decals remain bounded
and fade out.

The textured particles share one instanced draw per layer, with fewer particles
on lower quality tiers. The shader fallback also works before the sheets load.
`npm test` checks cleanup, finite instance data, draw counts, and missile
impacts/cancellation. `?vfx=legacy` retains the original effects for comparison.


## Lone Soldier

Choose **Lone Soldier · First Person** in the main menu, select Infantry,
Tank, or Helicopter, then choose the opposing Kaiju and deploy. Each role
has its own health, movement speed, weapon damage and firing cadence.
The AI Kaiju pursues you, crushes buildings and telegraphs aimed beam attacks.
Move out of its firing solution or use buildings as cover. Defeat its health
bar to win; losing your unit ends the sortie.

WASD moves, mouse aims, hold left mouse / controller attack fires, Shift
sprints, and Escape pauses. Helicopter altitude uses E/Space to ascend and
Q/C to descend. A first-person weapon/cockpit view, crosshair, unit health and
Kaiju health replace the monster powers HUD. The regular Havoc mode remains
available from the mode selector.


### Blender art sources

The infantry first-person rifle, camouflage sleeves and posed gloves are
loaded from `assets/viewmodels/infantry_view.glb`; its editable `.blend` and
rebuild script `tools/build_infantry_view.py` are included. The model uses seven
material batches, embedded camouflage texture, beveled rifle details, recoil
and movement sway.

Festival guests use a Blender-authored 756-triangle human mesh, with shaped
faces, hair, separate shoes, rounded limbs and muted clothing colours.
`tools/build_festival_person.py` rebuilds its editable `.blend` and runtime
`festival_person.json`, including shader articulation metadata. Knee and
elbow bends and varied complexions remain in the single instanced crowd draw.
The deployment selectors and Lone Soldier HUD share the main HUD's colour,
font, panel and spacing tokens.


The crowd's shared 16-style cotton atlas adds weave, fabric folds, stripes,
plaid, seam wear and original Chicago/lakefront/festival prints. It uses one
texture sampler within the existing crowd material, with per-person atlas
selection; it does not add a draw call per person. Rebuild the atlas with
`python tools/build_crowd_shirts.py`.
