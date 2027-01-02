# Destruction: how the best games do it, where we stand, and the plan

Destruction is the player's reward in Kaiju Havoc. This compares our collapse system (v1.29.84,
`src/city.js`, `src/rubbleHeap.js`, `_fallCrush` in `src/game.js`) with the games known for it,
names the gaps, and orders the work as items a session can pick up and finish. Each item says
what to build, where, and how to know it worked.

## 1. What the best games do

| Game | What it is known for | Technique (as reported) |
|---|---|---|
| **Red Faction: Guerrilla** (Geo-Mod 2.0) | Knock out the supports and the building falls | Pre-broken meshes joined into a structure that is checked for stress; break the bottom and the rest loses integrity and comes down ([Red Faction wiki](https://www.redfactionwiki.com/wiki/GeoMod_2.0)) |
| **Battlefield: Bad Company 2** | Whole buildings collapse | A threshold: once enough wall segments are gone the building plays its collapse and crushes everything inside ([Battlefield wiki](https://battlefield.fandom.com/wiki/Destruction)); walls masked with distance fields, then particles and mesh debris ([DICE, SIGGRAPH 2010](https://www.advances.realtimerendering.com/s2010/Kihl-Destruction%20in%20Frostbite(SIGGRAPH%202010%20Advanced%20RealTime%20Rendering%20Course).pdf)) |
| **Battlefield 6** | "Tactical destruction" | Systemic but controlled; ruins and debris piles persist as cover; buildings "apple-core", their core left standing as rubble piles up round it ([EA](https://www.ea.com/en/news/how-battlefield-6-redefined-destruction), [Battlefield Labs](https://www.ea.com/games/battlefield/battlefield-6/news/battlefield-labs-destruction), [GamesRadar](https://www.gamesradar.com/games/battlefield/battlefield-6-destruction/)) |
| **The Finals** | Buildings blown apart piece by piece | Server-side physics; a structural layer and a debris layer, later a gradual layer so buildings sag before they give; collapsing structures damage other buildings ([KitGuru](https://kitguru.net/gaming/joao-silva/embark-studios-reveals-major-destruction-system-update-for-the-finals), [PC Gamer](https://www.pcgamer.com/uk/i-almost-dont-believe-the-destructibility-in-this-fps-is-real/), [80.lv](https://80.lv/articles/the-finals-new-destruction-system-brings-realism-and-simply-epic-vibes)) |
| **Control** | Dense, layered destruction | Objects pre-fractured in Houdini into connected pieces; layers of mesh particles, decals and sprite particles (embers, sand, dust) fill in density; active rigid bodies capped (reported 200) ([80.lv](https://80.lv/articles/gdc-talk-destructible-environments-in-control), [GDC Vault](https://gdcvault.com/play/1030643/Destructible-Environments-in-Control-Lessons)) |
| **Rainbow Six Siege** (RealBlast) | Destruction that changes the fight | Procedural and pre-fragmented destruction as a core mechanic: openings, sight lines, routes ([GDC Vault](https://gdcvault.com/play/1023003/The-Art-of-Destruction-in), [Ubisoft](https://news.ubisoft.com/en-us/article/4GHX2yepSaKkflLjLAlpwO/the-art-of-destruction-in-rainbow-six-siege-an-interview-with-julien-lheureux)) |
| **Teardown** | Everything is destructible | Fine voxels with physics; fire; no structural stress (a building can hang off one voxel); multiplayer kept in step by determinism ([80.lv](https://80.lv/articles/teardown-developer-breaks-down-multiplayer-and-voxel-destruction-tech), [GMTK](https://gmtk.substack.com/p/how-games-do-destruction)) |
| **War of the Monsters** | The kaiju-genre benchmark | Buildings fall when hit or when a monster is thrown into them; tall ones topple and crush monsters; pick up and throw towers, cars, pillars; climb buildings; rubble hides pickups ([Wikipedia](https://en.wikipedia.org/wiki/War_of_the_Monsters), [GameSpot](https://www.gamespot.com/articles/war-of-the-monsters-preview/1100-2897740)) |
| **GigaBash** | Modern kaiju brawler | Debris and dust persist all match; set-piece events (a dam breaking, a volcano); reviews praise the breadth but miss War of the Monsters' control over what falls ([Destructoid](https://www.destructoid.com/reviews/gigabash-review-kaiju-destructoid/)) |
| **Far Cry 2** (fire) | Fire as destruction | A burning cell damages its neighbours, which catch when they run out of health: a chain reaction ([GMTK](https://gmtk.substack.com/p/how-games-do-destruction)) |

Some of these details come from coverage of talks rather than the talks themselves; treat
reported numbers as indicative.

### The lessons, distilled

1. **Collapse follows the damage.** Where you hit matters: take out the base and it goes; hit
   the top and the top goes (Red Faction, The Finals).
2. **Anticipation.** A building that sags, creaks and sheds before it fails is more satisfying
   than one that drops on the last hit point (The Finals' gradual layer).
3. **Cascades.** Falling things hurt other things: buildings, units, monsters (The Finals,
   War of the Monsters, Battlefield).
4. **Persistence and readable ruins.** What falls stays: rubble, stumps, skeletons; the map
   remembers the fight (Battlefield 6, GigaBash).
5. **Layered effects.** Mesh debris, then fine particles, then dust and smoke, then decals, then
   sound: density comes from cheap layers, not from more rigid bodies (Control).
6. **Destruction is a mechanic.** It opens routes, makes weapons, kills enemies (Siege,
   War of the Monsters).
7. **Budgets.** Everyone caps the live pieces; nobody simulates everything (Control, The Finals).
8. **Determinism** keeps multiplayer and replays consistent (Teardown).

## 2. Kaiju Havoc today

What we already do well, measured against those lessons:

- **Every building comes down; none vanishes.** Towers fall in up to nine storey-bands of their own
  model that pancake from the bottom, lean away from the blow and break into solid blocks
  (`_startFall`, `_breakBand`, `_coreRows`). Slender towers topple across the street and crush what
  they land on (`onTowerCrush`). Low buildings (46-84 % of each city) are crushed in place and stay
  as ruins with rubble on top (`_updateSquash`, `addRuinCap`).
- **Damage before the fall**: holes at 60 % and 30 % health on the side that was hit, with
  floors behind them, some burning (`_damageHole`, `_addFire`).
- **Persistence**: baked wreck blocks (70 buildings desktop / 10 phones), rubble heaps (400 / 120),
  ruin caps (1,200 / 240), scorch, GLB rubble pieces.
- **Cascades, partly**: toppling towers flatten what they fall across; every fall now crushes the
  ground units, cars and people at its feet (`_fallCrush`, BURIED).
- **Layered effects**: fireball, band-by-band dust at the crush line, chunks, sparks, smoke columns,
  dust haze, debris that bounces and settles.
- **Budgets everywhere**: falls, band meshes, squashes, effects per frame, debris, fires; all
  shaders prewarmed behind the loading screen.

### Gaps against the best

| Lesson | Best in class | Kaiju Havoc today | Gap |
|---|---|---|---|
| Collapse follows the damage | Red Faction, The Finals | One health pool per building; it falls the same way wherever it was hit; direction comes from where the kaiju stands | **Big**: no "hit the base, it goes"; no "the top breaks off" |
| Anticipation | The Finals (sag) | A jolt at the moment of the fall; smoke and sparks at 50 % / 25 % | **Medium**: nothing says "one more hit" |
| Cascades | The Finals, War of the Monsters | Topples crush buildings; falls crush units | **Medium**: band blocks and big chunks hurt nothing; fire never spreads |
| Readable ruins | Battlefield 6 (apple-core) | Towers leave lying blocks, a heap and scorch; no standing stump; old wrecks sink away past the cap | **Medium**: a felled tower leaves no silhouette on the skyline |
| Layered effects | Control | Mesh debris, dust, smoke, sparks, haze | **Small to medium**: no fine grit, no glass, no dust settling on the street, sound is one sample per building |
| Destruction as a mechanic | War of the Monsters, Siege | Score, combo, pickups, BURIED; wrestling throws buildings | **Medium**: in Havoc the rubble can't be picked up and thrown |
| Set pieces | GigaBash | None | **Medium**: no gas stations, substations, fuel tanks, water mains |
| Determinism | Teardown | Each client rolls its own dice (topple, lean, blocks); online skips crush | **Small**: seeded per building would make online, replays and perf diffs agree |

## Status (v1.29.92; structural destruction added in v1.30, see below)

Done: 1.1 About to go, 1.2 Grit and glass, 1.3 Dust settles, 1.4 Sound layers, 1.5 Seeded falls,
2.1 Collapse follows the damage (crown snap, base kick), 2.2 Debris that hits, 2.3 Standing stumps,
2.4 Fire spreads, 3.2 Set pieces (generic: plants and fuel sites, gas and water mains; per-city
hand-placed ones still to come), 3.3 Debris meets walls.

Open: 3.1 Throw the rubble (needs its own controls and tutorial design), 3.4 Real-device budget
pass (needs a phone and a real GPU; headless, the destruction systems cost 0.1 ms a frame at p50
and at most ~6 ms in a 66-building cascade, measured in Node).

## Structural destruction (v1.30)

The step past 2.1: a building no longer has three damage zones but a structure, and its
collapse is solved, not chosen. `src/structure.js` (the cells, support, load flow and
overturning; no three.js, runs in node: `tools/structure_test.mjs`), `src/chunkPhysics.js`
(the rigid bodies: Rapier, with a simple fallback), and the structure section of
`src/city.js` (the grid fitted to each model, the mask drawing, the pieces, what they do to
what they land on). The README's Destruction section describes the behaviour.

Since v1.30.2 the rubble is the building: rooms inside every structural building (lobby,
offices, meeting and lunch rooms, flats, lift core), rougher breaks, pieces knocked out of
the wall by every real blow, the foot of the walls left standing along the real plan, and
dust, burn, rubble and mound that follow the lot and where the building actually fell.

Since v1.30.3: a building near failure sags and groans; falls trail smoke and roll dust down
the streets; pieces splash into water; buildings from 5 u have structures, lower ones are
kicked apart by a blow, bridges and own-mesh landmarks break up too.

Since v1.30.4: hero debris in the rubble (`src/heroDebris.js`), crushed cars at the kerb, and
twelve kinds of room at twice the texture detail.

Since v1.30.5: a fine grid (about 5 m) for chips, pieces and layered break-up over the
structural one; pieces that draw only their part of the model; steel that hangs and folds,
masonry that crumbles, glass that goes round a blow (`_ST_MAT`).

Since v1.30.7: destruction as play. Style rewards (UNDERMINED, TIMBER!, PANCAKED, DOMINO), flying
pieces that hit units and swat aircraft, and GRAB picks up the real pieces of a fallen building.
(3.1 Throw the rubble, open since the first plan, is done with it.)

Still to do:
- **Metre-scale fracture and real deformation.** The fine grid is 5 m, and nothing bends: steel
  hangs from a pin and folds at a pin. Glass is particles: the models' windows are painted on.
- **Online.** Structures are off in online play (each client would solve its own). The
  solver is deterministic; what is missing is the host sending each damaged building's cell
  mask and the clients drawing from it.
- **Wreckage merge: measured, not worth it for speed.** Pieces at rest stay as live draws until
  the budget needs them, then sink. In one-minute fights in New York and Tokyo (v1.30.30) only
  15 to 22 draws a frame of about 1,000 were pieces lying still, and hiding every one of them
  made no frame faster: what costs is the pieces that move. Baking them would only be a way to
  let more lie about.
- **The kaiju and the pieces.** Pieces land on the kaiju's enemies but pass through the
  kaiju; a body for it in the rigid-body world would let it shoulder wreckage aside.
- **Real-device pass** (3.4): draws and frame time of a district coming down on a phone and
  on a mid-range desktop GPU.

## 3. The plan

Ordered by reward for the work. S = one short session, M = a full session, L = more than one.
Each item ends with its acceptance check; "smoke" means an assertion in `tools/smoke_test.mjs`,
"look" a before/after with `tools/browser_look.mjs`, "perf" a `tools/perf_bench.mjs` run.

### Phase 1: feel (quick wins)

**1.1 About to go (S).** At 20 % health a building is *critical*: it sags a few degrees toward the
side that was hit (its instance matrices, as the squash does), dust trickles from its upper floors,
a chunk sheds now and then, and it creaks. The player sees "one more hit".
Where: `Building.damage` (state on crossing 20 %), a `_critical` list updated with the falls in
`_updateFalls`, restored by `_dropDamage`-style rules if it is mended; a creak in `src/audio.js`.
Check: smoke (a building at 15 % is tilted, finite, and falls normally); look (sag visible).

**1.2 Fine grit and glass (S).** On every band and squash: a rain of small grit from the crush line
and a glint of glass from the facade, on the shared instanced particle pool (`emitParticles`,
one draw for all). Control's lesson: density from cheap layers.
Where: `_fallStage`, `_squashFx`. Check: look; perf (draws unchanged).

**1.3 Dust settles (S).** After a big fall the street round it is coated: a pale, soft dust decal
(one instanced mesh like `_scorch`) that fades over a minute, and ground cracks where a tower
lands. Where: `rubbleHeap.js` or a sibling, called from the landing stage. Check: smoke (count,
finite), look.

**1.4 Sound layers (S/M).** Pre-collapse groan (1.1), crack at the moment of failure, the rumble of
the fall scaled by size, a tail of debris rain and glass; low-passed with distance. Today it is
one `audio.collapse()` sample. Where: `src/audio.js`, the fall stages. Check: manual listen; no new
console warnings in smoke.

**1.5 Seeded randomness per building (S).** Every random choice of a fall (topple, lean, blocks,
rubble) from a seed of the building's lot id, so two clients, two runs of the perf bench, and a
replay see the same collapse. Then online can crush too. Where: `_startFall` and friends,
`rand` replaced by a seeded stream per fall. Check: smoke (two collapses of the same building in
fresh cities give the same block positions); online test.

### Phase 2: mechanics

**2.1 Collapse follows the damage (M/L).** The biggest gap. Keep damage per zone (base, middle,
crown) and per side as well as the total:
- **Crown snap**: the crown takes a heavy hit (a beam high up, a thrown body) and its zone's
  share runs out: the top bands break off and fall (topple machinery, from the break line), the
  rest stands, shorter and burning, with its health capped to what is left.
- **Base kick**: most of the damage at the base: when it falls it leans or topples toward the
  side that was hit, not away from the kaiju.
- Otherwise as today.
Where: `Building.damage` (zone and side from `hitPoint`), `_startFall` (direction, topple odds),
a new partial fall that reuses bands from a given height and leaves the building alive with a
new `h`. Check: smoke (crown snap leaves a standing stump with fewer bands and a smaller grid box;
base kick topples toward the hit side); look; perf.

**2.2 Debris that hits (M).** Blocks from broken bands and big chunks are projectiles: where they
land they damage ground units and cars, and a block that lands on a low building squashes it
(it is a fall like any other). Capped per fall so a tower cannot cascade a district.
Where: `_moveBlocks` (first bounce), the debris loop in `game.js` (big chunks), a hook like
`_fallCrush`. Check: smoke (a block dropped on a house squashes it; caps hold); look.

**2.3 Standing stumps (M).** A felled tower (36 u and up) leaves its lowest 10-25 % standing in
place as baked wreckage: cut, charred at the break, rubble on top (the wreck merge already cuts
and chars; the cap already exists). The skyline keeps a record of the fight. Counts against the
wreck cap; on phones only the biggest. Where: `_pickKeepers` / `_bakeWreck` (a stump box),
`addRuinCap`. Check: smoke (a stump of the right height, within the wreck triangle budget); look.

**2.4 Fire spreads (M).** A burning building (a fire on its wreck or in a hole) can light its
neighbours through the building grid (Far Cry's cell model): a burning building takes damage over
time and may collapse; low ones squash. Slow, capped, and visible from afar (the smoke columns
exist). Where: `_fires` gains an owner building and a spread timer; `buildingGrid` for neighbours.
Check: smoke (spread stops at the cap and at water; a burning house collapses within its time).

### Phase 3: bigger features

**3.1 Throw the rubble (L).** In Havoc the kaiju can pick up a block, a car or a wreck piece and
throw it at the army or at another building (War of the Monsters, GigaBash). The wrestling mode
already carries and throws buildings (`src/wrestling/props.js`): reuse its carry pose and
contact sweep. Check: gameplay test; look.

**3.2 City set pieces (M per city).** Hazards that make destruction chain: gas stations and fuel
tanks that explode (damage radius, fire), substations that arc and black out a block's windows,
water mains that burst into a geyser, the L's elevated track coming down in Chicago. Where: tags in
each city's layout, a small hazard module. Check: smoke per city; look.

**3.3 Debris meets walls (M).** Flying chunks bounce off buildings instead of passing through them:
a cheap box test against the building grid on each chunk's step. Check: smoke (no chunk ends
inside a standing building's box).

**3.4 Real-device budget pass (S, then ongoing).** A perf bench scenario that ults a dense district
in each city on a mid-range phone and a desktop; budgets for frame time during and after (falls,
squashes, haze, caps). Every item above must hold it. Check: perf (p99 frame time within budget).

## 4. Order of work

1. 1.1 About to go, 1.2 Grit and glass, 1.5 Seeded falls (one session together)
2. 2.1 Collapse follows the damage (the headline change)
3. 1.3 Dust settles, 1.4 Sound layers
4. 2.2 Debris that hits, 2.3 Standing stumps
5. 3.4 Real-device budget pass (before the heavier features)
6. 2.4 Fire spreads, 3.3 Debris meets walls
7. 3.1 Throw the rubble, 3.2 City set pieces

Each item ships on its own: smoke and unit tests green, a look before and after, the README's
Destruction section updated, and the `?v` bumped.

## 5. The ground

Built after the items above: streets and lawns break under stomps, falls and bombs. How it works is in the README's
Destruction section. What was weighed, so that nobody has to do it again:

- **A height field, not voxels or cut meshes.** A city's streets are a few merged sheets of up to a million triangles; changing
  them in play means sending them to the card again. The sheets stay as they are: a hole is marked in the stencil, and a
  patch of its own is drawn in it. No overhangs or tunnels follow from that, and none are seen from a kaiju's height.
- **The cost is where the holes are.** One crater is about 18 tiles: three draws and some 65,000 triangles near the eye
  (2,288 a tile past 80 u, 368 past 170 u), and on desktop HIGH three quarters of that in the shadow map every second frame. 25 craters
  in one view came to 0.44 M triangles. Frames in which nothing breaks cost the script about 0.02 ms.
- **What lies and stands in one mesh.** Streets with kerbs on them are cut as they are; from a mesh with houses or walls in it the broad
  triangles on the ground are taken out into a sheet of their own (up to nine draws a city on desktops); small bits go down with the
  ground. Phones have no draws to spare: there the few plazas that are part of a building's mesh do not break.
- **Reading a city takes 0.1 to 0.3 s** of its load on a desktop, most of it for the corners of merged house meshes.
- **Depth from energy, not from a table of sizes.** The cube root of a piece's energy sets the depth, as with real falling
  weights, so a piece eight times as heavy goes about twice as deep, and a pile of landings levels off by itself. Everything is
  kept in order of size: a footprint is shallower than a piece's dent, that than a stomp, that than a giant's whole lot.
- **Prints on hard ground are flat cards, in soft ground they are real hollows.** A sole goes some 0.25 u into a street: too
  shallow to cut it open for, and there are too many of them. On a lawn the height field gives way, and the card adds the
  toes and claws that its half unit cells are too coarse for.
- **Marks where nothing broke through are plates too.** A star of branching cracks looked like the shadow of a bare tree.
- **Water in a hole is a height and a clock.** A stomp on a street can burst the main under it: each pixel of the pool asks the height field how
  deep the ground lies under it, so the shore is the crater's own, and how high it stands comes from `world.time` alone.
- **Left out:** pipes and cables in the crater walls, water running into holes at the shore, and ground that gets repaired.
