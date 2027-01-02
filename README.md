# KAIJU HAVOC

> A 100% browser-based, three.js-powered city destruction game. Pick one of nine giant monsters. Pick one of six real cities. Stomp it flat. Vaporize the army. Wrestle a rival kaiju through the skyline. Repeat until the high score weeps.

**GitHub Pages URL (once enabled):** [corycowgill.github.io/Kaiju](https://corycowgill.github.io/Kaiju/). Works on desktop, with a gamepad, and on iPhone Safari (landscape).

A [Hallucinated Games](https://www.hallucinatedgames.com) joint -- the studio that lets the model cook, then eats whatever comes out of the oven.

Current build: **v1.42.0** (`index.html` import map; `src/game.js` logs it on boot).

---

## The Pitch

You are a building-sized rage problem.

Chicago, New York, Tokyo, Seattle, San Francisco and Washington DC have not consented. Their tanks, helicopters, jets, rocket teams, walking war-mechs, twitchy infantry squads, artillery batteries and, eventually, a very large land battleship called the Dreadnought are about to make their feelings known. Your feelings are *primarily* a beam. Your secondary feelings are a roar, a charge, a stomp and your fists. Your *ultimate* feeling is best described as "an apology, but cinematic."

There is no plot. There is a city, built from the real one. There is you. There is gravity and the sound of glass.

### Pick your monster

| Kaiju | Vibe | Beam / Roar / Charge |
|---|---|---|
| Gorrak | Reptilian tyrant. Big HP, atomic breath. The classic. | Atomic Breath / Primal Roar / Tail Sweep |
| Tridon | Three-headed storm brute. Faster, electric. Loud at parties. | Volt Beam / Storm Cry / Thunder Slam |
| Mechra | Cybernetic war machine. Plasma cannon, missile barrage. Doesn't sleep. | Plasma Cannon / Missile Barrage / Rocket Dash |
| Cindervault | A basalt gorilla with molten seams and fists that crack the ground. | Magma Jet / Caldera Burst / Basalt Ram |
| Brineveil | A deep-sea angler with a luminous lure and a pressure wave that scatters enemies. | Abyssal Lance / Pressure Wave / Riptide Lunge |
| Rimehorn | A glacier-armored musk ox that takes heavy punishment and charges through the line. | Rime Ray / Whiteout / Glacier Ram |
| Vesperax | A quick amethyst mantis with scythe-like forearms. | Prism Cutter / Chitin Shriek / Scythe Dash |
| Thornwake | A walking siege engine of ancient bark and living roots. | Thorn Volley / Root Eruption / Timber Rush |
| Ferrumaw | A bio-metal pangolin that fires scrap from its magnetic scales. | Rail Burst / Polarity Surge / Coil Crash |

**The holiday guest.** From 1 December to 6 January a tenth card stands under the nine: **Santa** (Candy Cane Beam / Ho Ho Ho! / Sleigh Rush, ultimate: Giftmageddon), and with him a stage of his own, **Winter Chicago**. The rest of the year both are hidden: type `SANTA` on the menu, or tap the big portrait on the fighter screen five times, and they are yours for good. He fights in Havoc and in the Title Match; the tour, the city missions, the trophies and online play stay at nine. (`src/monsters.js` `holiday`, `src/secretFighters.js`, `src/levels/chicagoWinter.js`, `src/levels/winterSnow.js`; the model: Meshy text to image, image to 3D, auto-rig and ten library clips, the cloth regraded to red; card portrait: `tools/portraits.html?kaiju=santa`.)

Each one has its own beam, roar, charge and ultimate, with its own colors, costs, damage and effects (`src/monsters.js`; the six newer kaiju's elemental powers live in `src/kaijuPowers.js`). Mostly the differences will be cosmetic until wave 4, when they will be very, very not. The **MODEL GALLERY** button on the menu lets you turn every model over and play its animations.

### Pick your city

Every city is a real map at 0.2 game units per metre: real street grids, water, parks and landmarks, with each lot at its real angle (`src/levels/<city>.js`, layouts in `assets/levels/`). Thousands of buildings are one-off models of the actual building on that lot, built from public data (OpenStreetMap footprints and parts, Wikidata, reference photos) by the pipeline in `tools/chicago_buildings/`.

| City | Time of day · area | Notes |
|---|---|---|
| Chicago (default) | Golden hour · The Loop | ~580 real towers, the Grant Park festival and wrestling ring, the river, Lake Michigan harbor |
| New York City | Afternoon · Midtown Manhattan | all 1,627 blocks of 30 m and up as one-off models |
| Tokyo | Neon dusk · Tokyo Bay | Otemachi to Odaiba: the Imperial Palace, Tokyo Tower, the Yamanote viaduct, Shinkansen, Monorail and Shuto Expressway, Mount Fuji on the horizon |
| Seattle | Late afternoon · Elliott Bay | 844 one-off models |
| San Francisco | Morning · San Francisco Bay | ~1,150 placed, Fisherman's Wharf and the Embarcadero piers |
| Washington DC | Late morning · The National Mall | 631 real buildings with real rooftops |

---

## Game Modes

| Mode | What it is |
|---|---|
| **Kaiju Havoc** | The main event: raze a city across 12 waves of an escalating army, then claim it or go endless. Easy / Medium / Hard. |
| **Title Match · Wrestling** | Best of three falls in the city's ring against a rival kaiju: strikes, grapples, throws through buildings, signatures, finishers and pins, called by a two-man announce booth. |
| **Championship Tour** | A saved wrestling campaign: win a belt in every city, then the World Heavyweight Championship. |
| **City Challenges** | 24 timed missions with bronze, silver and gold medals, four per city. |
| **Training** | Seventeen short Title Match lessons against a partner who won't fight back. |
| **Local 2 Player** | Title Match or VS on one screen, keyboard and/or controllers. |
| **Online Multiplayer** | Private Wrestling or VS rooms against a friend (needs the match server). |
| **VS · Kaiju Duel** | "Two Kaiju Enter, One Kaiju Leaves": a one-fall brawl through the open city. |
| **Lone Soldier · First Person** | Defend the city as infantry, a tank or a helicopter against an AI kaiju. |

VS and Lone Soldier are hidden from the mode cards for now (one CSS rule in `index.html`); VS is still played through Local 2 Player and Online. The menu also has the **Trophy Room**, the **Evolution Lab** (spend DNA from Havoc runs on starting perks), **Player Profile**, and the **Model Gallery**.

---

## How to Play

### Desktop
- **WASD** -- move
- **Mouse** -- look (click the canvas to lock the pointer)
- **Shift** -- sprint
- **LMB** -- melee smash (also swats helicopters and jets in arm's reach out of the sky)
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

Plug it in. The game auto-detects it via the Gamepad API (Xbox, PlayStation and
Switch Pro pads are recognised and every prompt shows that pad's own button names).

These are the defaults. Every kaiju action can be rebound (see below).

### Settings
**⚙ SETTINGS** is on the title screen, the mode select and the pause menu. Every change
applies immediately and is saved per player profile (`kaiju_settings_v1`, included in
profile backups). Mouse, touch, keyboard (↑↓ select, ←→ adjust, Q / E tabs) and gamepad
(d-pad / stick, LB / RB tabs, Y resets the tab) all work; a side panel explains each row.

| Tab | Settings |
|---|---|
| **Audio** | Master, music, sound effects and commentary volume; commentary on / off |
| **Display** | Field of view (55°–95°), camera shake (off / low / normal / high), HUD size, graphics quality (reloads) |
| **Controls** | Mouse sensitivity, gamepad look speed, invert look up / down, controller vibration, **Customize controls** (the remap screen below) |
| **Accessibility** | Reduce flashing (bloom glare, the ultimate's burst, the red damage flash), SMASH hold or tap-to-toggle, text language |

### Controls screen and remapping
- **Loading screen:** a card shows a picture of the device detected (keyboard + mouse,
  the gamepad in hand, or the phone's touch layout) with every key or button labelled with its action.
- **Setup menu → CONTROLS:** a thumbnail of the device and its bindings. Click it
  (or select it with the pad) to open the full **CONTROLS** screen. The pause menu has a
  **CONTROLS** button too.
- **Remapping:** pick the Keyboard & Mouse or Gamepad tab (Q / E or LB / RB), select a
  primary or alternate slot, then press the new key, mouse button or pad button. If
  another action already uses it, the two actions swap. Backspace (keyboard) or X (pad)
  clears a slot, Esc / Start cancels, and **RESET TO DEFAULTS** (press twice) restores the
  layout. Hover or select an action and its key lights up on the device picture.
- Bindings are saved per player profile (`kaiju_controls_v1`) and included in profile backups.
  The powers bar shows the keys and buttons you chose.
- **Touch (phones / tablets):** the TOUCH tab draws the real on-screen layout (floating
  stick zone, RUN, SMASH, the power arc, drag-to-look, pause) and sets it up: right- or
  **left-handed** (the whole cluster mirrors), button size (small / medium / large),
  floating or fixed joystick, RUN as toggle or hold, and look sensitivity. Phones show the
  touch card on the loading screen and the TOUCH tab opens by default.
- Fixed: mouse / right-stick look, left-stick move, Esc / Start pause. Title Match,
  Lone Soldier, local 2 player and online matches keep their own move sets.

### iPhone / touchscreen
- **Left joystick** -- move
- **Drag right side** -- look
- **SMASH button** -- melee
- **Power buttons** at the bottom -- beam / roar / charge / stomp / ult
- **RUN** -- toggle sprint (or hold, in CONTROLS → TOUCH)
- **II** -- pause

Left-handed layout, button size, fixed joystick and look sensitivity are in CONTROLS → TOUCH.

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

P2 is a guest. The active P1 profile records local wins, losses, falls and the opponent separately from solo modes. Local matches do not advance solo trophies, high scores, challenges or championship campaigns. **Play Again** rematches the same setup.

### Title Match (wrestling)

Pick **Title Match · Wrestling** on the mode screen. Each city has a ring and a title (Chicago's is in Grant Park) and a best-of-three-falls match against a rival kaiju. Strike, block, grab and reverse; whip the rival into the ropes or through the buildings around the ring; build up to signature moves and a finisher; pin for the three-count. Military run-ins, foreign objects and carried buildings are part of it. A two-man announce booth calls the match with 2,945 voiced lines (`?vo=0`, or the setting, mutes the voices). The rules and moves live in `src/wrestling/`. The audience in the stands and at ringside is the festival's people (`src/levels/festivalPeople.js`: nine rigged models skinned on the GPU, three levels of detail), about 3,600 of them on desktop: they dance in their seats, and the match drives them as it drove the box people they replace (they jump with its heat, come off the ground on a pop, rise with the wave, duck from an impact, back away from a kaiju's feet, and go down when one lands on them). The procedural phone tier keeps the box people.

Grab a downed opponent: hold to pin, tap to pick up. In a lock-up, move and strike to choose a throw; grab performs a slam. Mash your own strike, grab or power buttons to escape a pin or hold. The in-game **CONTROLS** panel shows these bindings. Some keyboards limit simultaneous keys; a controller layout avoids that hardware limitation.

New to the Title Match? Pick **Training · learn the moves** in the PLAYERS list on the fighter screen: seventeen short lessons against a partner who will not fight back, from moving and striking through blocks, reversals, every grapple, powers and the finisher to the pin. Nothing in a training session is recorded.

The solo Title Match's **AI LEVEL** sets the rival. **Easy** is meant for a child: the rival reacts
late, attacks one move at a time with long breaks, rarely blocks, never reverses a grab or mashes out
of your hold, hits half as hard with 70% of the health, and can be knocked out with plain punches. Your
kick-outs and hold escapes need about half the mashing, its kick-outs come less often, and you get a
real chance to kick out of its finisher. Medium is the game as tuned; Hard reacts faster, defends more
and hits harder (`AI_LEVELS` in `src/wrestling/match.js`, `AI_BRAIN` in `src/wrestling/rivalAI.js`).

---

## Kaiju Havoc

### The loop
1. Smash buildings, eat the score. Every building comes down for real (see [Destruction](#destruction)).
2. Pop pickups for HP / rage / bonus score (they fall out of the rubble).
3. Survive a wave of military. You start with your fists, the stomp and the beam; the **roar wakes in wave 2, the charge in wave 3 and the Ultimate in wave 4**. Keep turning while a beam burns: it follows your aim. Each wave also marks one named landmark as a **bounty**: raze it in time for score, full rage and a second upgrade pick.
4. **Pick an upgrade card**: Titan Heart, Crushing Blows, Kaiju Fury, Regen Scales, Wrath Overflow, Blood Frenzy, Battle Ready, or a power modifier (Aftershock, Paralyzing Roar, Chain Reaction, Devourer, Adrenal Glands).
5. The army escalates (Local Defense, National Guard, Total War, Last Line). A boss arrives every 4 waves, each followed by an **evolution** (Apex Form, Storm Hide, Blood Rage, Second Wind).
6. Wave 12 is the finale against the **Dreadnought**. Claim the city, or go endless.
7. Die. Yell. Bank your **DNA** in the Evolution Lab. Restart. Beat your high score (yes, it's saved, per profile).

Chained kills and destruction ramp a **combo multiplier** up to 5x. Big kills, felling a tower or landmark, and the Ultimate trigger a **brief slow-mo** because we're not above it. Each city keeps a checklist of the landmarks you have razed.

**The Havoc run.** `src/havocRun.js` owns what a Havoc run builds towards and what
it leaves behind; `src/game.js` wires it in (`_havocRunStart`, `_havocRunUpdate`,
`_afterWave`). Each wave marks one named landmark as a bounty (gold beam, minimap
diamond, timer): razing it in time pays score, full rage and a second upgrade pick.
Powers wake wave by wave (`POWER_WAVES`: stomp and beam 1, roar 2, charge 3, Ultimate 4); a
sleeping one shows its wave on its button, and its upgrade cards are not dealt until it wakes.
Rage comes mostly from fighting: what is wrecked shares a budget (`WRECK_RAGE`, 3 a second with
8 banked), a destroyed unit pays 2.5 times its worth, a rage orb 15, and rubble drops fewer orbs.
A run's blows on buildings are cut (`HAVOC_MASONRY`, `HAVOC_FISTS` in `src/game.js`), the stomp
rests 3 s, the Ultimate 40 s, and a Chain Reaction blast sets off no other, so that a city lasts past the first boss. A mini kaiju keeps every
power and the older numbers, and nothing outside a Havoc run is held back this way.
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
split in Blender into hull, turret, barrels, radar and two racks, front on +Z, painted by `tools/army_kit/repaint.py`): its turret tracks the kaiju but cannot traverse past 100 degrees either side of the bow
(the parts are posed in code each frame: turret yaw, gun elevation and recoil, racks raising
to launch, radar spin, hull shudder and track dust),
its rocket rain marks where each rocket lands, its hull crushes what is alongside, and it
goes into overdrive below half health.

### Military combat and hit feedback

Military units now accelerate and turn smoothly instead of snapping to face the
kaiju. Ground units steer around intact building footprints, including rotated
city blocks, avoid water and play-area edges, and spread out locally. Destroying
a blocker opens the route immediately. A cached footprint index keeps collision
queries local even when a city contains very wide bridges. When a wall stops a unit it takes the way
through the streets (`src/streetFlow.js`), aircraft go round or over towers, and a howitzer out of range drives up.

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
- **Rocket teams**: from wave 5 one soldier in each squad (up to six a drop) carries
  a rocket launcher: a flash, then a rocket.
- **Strike jets**: from wave 6 every other jet drops one bomb per pass, led to where
  the kaiju is walking, with a ground ring. Elite bursts, rocket fans and shells
  are preceded by 0.6 s of red flashes at the muzzle.
- **Damaged units fight differently**, and artillery batteries shoot and shift.

Confirmed hits produce impact sparks, a brief hit marker (gold on a kill), and
local flinch/recoil without changing shared model materials. Surviving ordinary
units briefly stagger and interrupt cannon windups; boss telegraphs remain intact.
**A beam sweeps.** `src/beamSweep.js` owns which way a beam or Gorrak's breath points while it
burns and what each thing in its way takes: it turns after the aim (3.2 rad/s, faster the further
behind it is), whatever it first hits takes the most, what it is drawn across takes a bite once and
then burns for as long as it stays there. Solo wave modes only: in a title match, VS and online a
beam stays on the line it left along, as both sides know it.

Melee, stomp, and charge contacts add a rate-limited impact sound, light camera
kick, and a short hit pause. Continuous beams do not repeatedly freeze combat.
Reduced-motion preferences disable that extra camera kick and hit pause. Ground
melee and trample damage no longer hit jets overhead.

**What they are made of.** `tools/army_kit` builds the vehicles in Blender (`ground.py`: tank, Juggernaut, howitzer,
shock truck; `aircraft.py`: attack helicopter, missile gunship, drone, strike fighter): a light model in metres, one
mesh a moving part, and a detailed twin with bolts, slats, seams and lettering whose colour, bumps, wear and lights are
baked onto it. `src/armyRig.js` moves the parts from what the unit is doing: turrets and chin guns follow the kaiju at
their own pace, guns rise and run back on a shot, hulls rock on their springs, rotors blur, a jet's flames flicker and
its wing tips trail vapour in a turn. A belt and its wheels are one shape key a side: at 1 every link stands where the
next one was, so running it round from 0 to 1 is a track going by. The mechs, soldiers and Dreadnought keep their shapes
and clips and have new pictures (`repaint.py`, from `skins/`).

**Damage and wrecks.** A unit below half health trails smoke, thicker below a
quarter. A killed unit does not vanish: helicopters and jets spin down trailing
smoke and blow up where they land (hurting ground units there), tanks and guns
burn out as charred hulks, often with the turret blown off and lying beside them
(flattened if they were stepped on), mechs topple and then go up, and soldiers are
thrown by what hit them. Wrecks run as world effects (`Wreck` in
`src/enemies.js`), are capped per kind and clear themselves after a few seconds.

`src/militaryMotion.js` owns steering, collision and hit reactions; `src/enemies.js` owns tactics and model animation. `npm test` covers the actual
enemy classes, movement bounds, obstacle avoidance, attack cadence, interrupts,
freeze behavior, and continuous jet passes. Asset smoke checks also verify that
the loaded mech attack and infantry locomotion clips stay active correctly.

---

## Destruction

Destruction is the reward, so it gets the most attention. Everything here is in `src/city.js` (the fall, damage, fire, wreckage) and `src/rubbleHeap.js`, and runs the same in every mode and city. What comes next, and how it compares with the games known for destruction: [docs/destruction-plan.md](docs/destruction-plan.md).

**Structure.** A building of 5 u (25 m) and up has a load-bearing structure under its model,
and breaks and falls by it (`src/structure.js`, the structure section of `src/city.js`,
`src/chunkPhysics.js`). The first blow gives it a coarse grid of structural cells, about
3 u a side (a few bays, three or four storeys; up to 8 x 30 x 8 on desktop, 5 x 14 x 5 on
phones), fitted to the model itself: its outline is sliced level by level, so setbacks,
podiums and round plans are in the grid, and a spire or cornice rides the cell nearest it. A
framed tower (15 u and up) has a core 2.4 times as strong as its perimeter; lower buildings
are masonry, with shorter spans. Every cell is sized for the load it carries when the
building is whole, 2.7 times over.

- **A blow lands where it lands.** Melee, stomps, beams, charges, thrown wrecks and the
  kaiju's own body report the point and reach of the blow; three quarters of its damage goes
  into the cells nearest it until they are crushed (a bite out of the wall), the rest weakens
  everything in reach. The kaiju walks into the holes it has made.
- **The structure is solved after every change.** A cell stands if what is under it stands
  (floors corbel and arch over a gap) or if it reaches a standing cell sideways within its
  span. Every cell's weight flows down through what holds it, and from a floor that hangs
  over a hole onto the columns beside it; a cell asked for more than it has left is crushed
  and its load moves on, which may be too much for its neighbours in turn. Where everything
  above a level has its centre of mass out past the cells left under it, that level's joints
  break and it goes over. So a bite out of the top costs only the top; a storey cut through
  drops everything above it; a tower undermined on one side goes over that way, for a
  fraction of the damage it takes to grind it down.
- **What comes loose is a rigid body.** Loose cells leave in connected pieces that fall, tip,
  slide and pile up in a rigid-body world (Rapier, WebAssembly, 2 MB fetched after the city
  has loaded; until it is there, or where it cannot be had, pieces fall by a simple rule of
  their own). A piece that lands spends its energy in order: on the structure it landed on
  (its own building's floors first: they are crushed one after another while the energy
  lasts, so a loose top pancakes down through the rest or is stopped by it), on the building
  beside it (struck where the piece hit, and from then on with a structure of its own), and
  on itself (it loses the layer that hit and breaks into smaller pieces). What stood in the
  street under it is crushed.
- **Two grids.** The structure is solved on cells of about 15 m; what is seen and what flies is
  three times as fine each way, about 5 m (`st.F`: the same helpers work on both). A blow
  chips the cells it weakens, a few metres at a time, before it crushes a whole bay; what it
  knocks out, and what a piece breaks into when it lands, are lumps of the fine cells; and a
  piece breaks up in layers, a great one into a few large, each of those into smaller, down
  to crumbs that go to rubble.
- **What it is built of.** A steel frame (a tower of 15 u and up) holds together: large pieces;
  a piece that comes loose beside standing structure may hang there by what has not torn,
  swing, and drop a second or two later (a pin in the rigid-body world, let go on a timer or a
  hard knock); the top of a tower that comes loose in one is two or three lengths pinned end to
  end, so it folds as it goes over and breaks its back on what it lands across; and the glass
  goes all round a blow, with its crash. Masonry and low concrete crumble: every blow takes
  nearly twice as much of a piece, it breaks into more and smaller ones, with half as much
  dust again, and nothing hangs (`_ST_MAT`).
- **How much it takes.** Health is counted in plain blows (`src/buildingBash.js`, `toughnessOf`): by
  its height a house stands one or two, a six-storey block three, an office block five, the
  tallest towers up to ten, though cutting away the foot fells one sooner. A power is worth
  three or four, the ultimate seven or more. In third person the fists land at the shoulder,
  one each side of the body, so the holes show past it. Every blow after the first on the same
  building pays more and lands heavier, what stands rocks away from it and settles
  (`_stJolt`), the wall cracks louder as it goes, and working on one building keeps the
  combo alive. There is no health bar: the building shows it. A low house still goes flat under
  a foot.
- **How it is drawn.** No new models. The building leaves the shared instanced meshes and is
  drawn as copies of its own meshes that look each fragment's cell up in a small mask texture
  (the tear shader's mode 4): what stands is one draw per mesh, every loose piece another
  with its body's transform, so the piece in the street is exactly the piece missing from the
  wall. Breaks jog by bays and storeys, in two sizes of block, and char toward the broken face.
  A piece draws only its own part of the model: every mesh's triangles are sorted once into the
  cells they pass through, and a piece gets an index of the triangles of its cells, on the
  building's own vertices (`_stSubset`; its rooms likewise). Drawn whole, eighty pieces of a
  tower with its rooms were five million triangles a frame.
- **What is inside.** A shell in the street is an empty box, so every building with a structure
  has its insides too (`src/buildingInteriors.js`, desktop). Every storey of every cell is one of
  sixteen floor plans (`LAYOUTS`: three open offices, meeting rooms, a break room, private offices off
  a corridor, a lobby, a plant room, flats, servers, a gym, a hotel corridor, a cafe, a floor to let),
  turned and mirrored eight ways, with carpets and walls tinted by whoever rents those storeys. A
  framed tower is mostly offices, with now and then a whole storey of something else; a low block is
  flats. Each floor's lights are on, dim, out or flickering; a piece torn off has no power. The core
  is a real one: a stair of two flights to a storey with rails and half landings, and two lift
  shafts with doors on every landing, rails, cables, a counterweight and a car stopped somewhere; a
  building of some width has a second at its edge, where a torn wall is likelier to show it.
  All of it is quads on one picture (`assets/interiors/rooms.webp`, 2048 x 1536, 0.26 MB): floors
  with the shadows of their own furniture, walls, ceilings, and furniture seen from the side and
  from above, cut out by its alpha, so a row of eight desks with screens and chairs is ten quads. The
  picture is modelled and rendered by `tools/build_interiors.py` (Blender) from the tables in the
  module: move something on it, or change a plan, and it must be made again (the script's head says how).
  It is drawn through the same mask as the shell: a hole in a wall shows the rooms in section, and a
  piece that lands on its side lies there as the stack of floors it is. (Phones keep the boxes of
  bare floors behind a break.)
- **Every tall building has them.** Where there may be rooms is worked out on the fine grid (`roomSpace`): under the
  model's own roof and within its walls, height by height, not in the open air of a gap between two wings. The plans are
  laid by whole cells and clipped to that by the shader (the mask's alpha), so a round, slim, tapering or stepped tower has
  floors up to its glass and none of them come through it. Of the 2,331 buildings of 12 u and up in the six
  cities all have floors but the open ones (`_ST_OPEN`: the Skytree, Tokyo Tower, the Space Needle, bridges, the
  Washington Monument, a ballpark, an arch, a tramway pylon). A slim tower on a broad podium is a building like any other,
  and one set askew between two cells has a structure all the way up.
- **Rooms are made when they are about to be seen.** A tower has some eight hundred floors of rooms, and
  a bite out of it shows forty. A cell's rooms are made when a break comes within two cells of it
  (`_stSoonRooms`): the nearest at once if the frame has time, the rest in 2 ms a frame (0.7 and up in a full one), behind the dust; what a loose piece holds,
  as it comes loose. What is laid open first has all its furniture; there is less to a floor the more of the building (45,000,
  80,000, 115,000 triangles) and of the city is open already (`ROOM_LODS`). The order they were made in, and how much there
  is to each, is part of the recipe, so Kaiju Cam lets them go and makes them again corner for corner.
- **The torn edge.** Slabs are seen in section as solid concrete (the shader paints the back of a
  floor's top and of its underside), and beside a break, and only there, bars stick out of them, cables, ceiling
  panels and ends of duct hang, and paper and plaster lie about. Those are part of the rooms' mesh, each
  masked by the point it is held at, so they go with whatever piece they hang from. A blow throws
  paper and small things off the desks into the street (`emitGrit` with `bits`), the paper fluttering
  down for seconds after. The jog of the break and its soot run along the building's own walls.
- **A blow knocks pieces out.** What a real blow crushes does not all go to dust: its two
  largest lumps leave the wall as rigid pieces, thrown out from the building and up,
  turning, and land in the street as what they are, a corner or a bay of three floors. With
  them fly broken masonry in the building's stone, shards of floor slab and lengths of steel.
  The kaiju shoulders aside what lies in its way.
- **Breaking it well is rewarded.** How a building came down is said and scored
  (`world.onStructStyle`): **UNDERMINED** when it gives out with a quarter of its health or more
  to spare because its foot was cut (worth more the more it had left), **TIMBER!** when a fifth of
  a tower or more lands on its side, **PANCAKED** when its top goes down through three of its own
  floors, **DOMINO** when a piece of it brings down another building. Each feeds the combo.
- **Its pieces are weapons.** A piece in the air (knocked out of a wall, coming down with a
  tower, thrown) hits the units it meets as hard as it is heavy and fast (`world.onChunkFly`): a
  helicopter caught by a falling slab is **SWATTED**. And GRAB picks up the pieces themselves: a
  piece of a building lying where it fell is taken before a boulder out of a heap, carried and
  thrown as the thing it is, a corner with its floors in it, and is a rigid body again where it
  lands (`nearestPiece` in `src/city.js`, `src/grabThrow.js`).
- **What it was made of.** Among the rubble where parts of a building were crushed lie pieces of
  its frame (`src/heroDebris.js`: made in code, a couple of seeded variants each, instanced on
  the rubble heaps' material): tangles of bent and wrung I-beams, slabs of floor with their
  reinforcing bars torn out, a flight of stairs with the next broken off it (where the core
  went), a rooftop water tank on its side (where the roof went), columns snapped with their
  cages splayed. A framed tower leaves mostly steel, a low block mostly slabs. The cars that
  stood at its kerb are there too, crushed flat and askew, half under what fell.
- **What is left.** Where little of the ground floor stands, the foot of the building's own
  walls is left, broken off ragged a storey or two up along its real plan, with its ground
  slab. Rubble stays where parts of the building were crushed against the street, so a tower
  that went over lies along the street it fell on. Nothing of a fallen building has power any
  more: its windows and lamps are out, and dust (in winter snow) settles on each piece as it
  lands; a torn building that stands keeps its lights (`src/wrestling/carve.js`, by the game's
  clock, so a replay turns them on again). The dust and the burn on the ground are
  the shape of the lot, and the mound under it all is turned with the lot.
- **About to go.** A building whose structure is near giving way (its hardest-pressed cells have
  little left), or with under a third of its health, leans a few degrees toward its weak side
  about the foot of that wall, shudders as it leans further, groans, and sheds dust and bits
  from the top of that side (`_stSag`). What comes loose of it starts from where the lean has it.
- **The fall as a show.** What falls trails smoke; where a building or a great piece of one
  lands, dust rolls out in a widening ring down the streets and through the gaps, not through
  the buildings still standing in its way (`_stWave`); pieces that land in the river, the lake
  or the bay go in with a splash and sink. A tower or landmark the player fells still holds its
  beat of slow motion as it starts to go.
- **Low buildings, bridges, landmarks.** Under 6 u a building has no structure worth solving: a
  blow that fells it kicks it apart, all of it, in a handful of pieces thrown the way the blow
  went, and the foot of its walls is left on the lot. Under 5 u that is for blows only: a foot
  coming down on a house, or a blast that razes it outright, still crushes it flat where it
  stands (by the hundred, at no draws). Bridges break up too, their decks into the water;
  landmarks built as their own meshes (the great wheels) come apart as their own pieces.
  Neither has rooms in it, nor has anything else that is not roofed over: the model's
  triangles are laid over a plan of points, and only cells with building all through and model
  above them are furnished, so a stadium's field, a courtyard and a lattice stay empty.
- **What it costs.** All the pieces of one building share one material a mesh (`_stMat`); which piece a mesh is and
  how it glows is an attribute of its triangle list (`aPiece`). With a material each, every light and fog value was
  sent again for every piece. Draws go front to back in bands and by shader within a band (`_opaqueSort`). All the
  breaking in a frame has one budget, 9 ms (`_stSpent`), whatever asks for it: what does not fit waits for the next
  frame. That goes for blows (`_stDefer`), for what the pieces hit (`_stTake`), for the meshes of a new piece, which is a body at
  once (`_stDress`: until they are there it is drawn as part of the wall, or, when a loose piece breaks up, by the old meshes on the
  largest of its parts), for the mask and for rooms. A blow that waits only for the plan of what it hit, or for other
  work of the frame, lands with the effect it would have had at once (`whole` in `_stDefer`); the far end of an attack that
  takes in half a block is dealt more simply. What a building's
  structure and rooms are depends on its model alone and is worked out in steps: ahead of any blow for the big ones near the
  kaiju (`_stAhead`), or while the first blow waits (`_stPlanSteps`). Only the cells of the mask that changed are worked
  out again.
  `node tools/perf_bench.mjs --real --hitch 8` plays the same fight on the machine's own graphics card and names
  what each of the longest frames was spent on.
- **Sizes.** `src/scale.js` holds them all. The houses are drawn at 0.2 units a metre; what moves in the streets is drawn
  about twice that, all of it by the same measure, or it could not be found from the kaiju's camera: a car (0.36 a metre)
  fits its lane, a person is a storey tall, a tank (5 units) fits its street. Lamps and signals go by the city, benches and
  carts by the people. A new vehicle, prop or unit takes its size from there.
- **Bare ground.** `tools/infill_layout.mjs` finds what no building, road, park or water covers in the running game and lays
  it out: side streets, houses, car parks, gardens (ids `fill_*` in the layouts; run it again after changing a layout).
  `src/levels/parkedCars.js` parks the cars along the kerbs and in the lots, `src/levels/outskirts.js` builds up the first
  blocks past the map's edge.
- **Smoke and dust** are picture sheets worked out by `tools/vfx_smoke.py`, light, explosions and water by `tools/vfx_energy.py`.
- **Shared buildings.** `tools/street_kit` makes the street types that fill the lots nobody modelled by hand: 41 for
  Chicago (`chicago.py`: two-flats, workers' cottages, a hot dog stand, a printers' loft, a Loop office...) and 51 for
  New York (`newyork.py`: brownstones with their stoops, tenements with fire escapes, cast-iron lofts, a diner...). Each
  is written in metres, modelled in Blender with its windows, cornices and shopfronts, and baked onto a light mesh of
  one to a few hundred triangles, one draw for the whole city. The second lot of Chicago's was chosen by height: the
  city's own building footprints (data.cityofchicago.org) against what stood in the game. `chicago.js` (`_fillPool`) and
  `nyc.js` (`_dealt`) deal each lot a hand of models about its own height; rare ones (`share`) are thought of for some
  lots only, a model counts for less the more of it stand close by (`entry.vary` in `city.js`), and some wide lots are
  cut into a row of narrow fronts (`entry.split`).
- **What stands on it.** On desktop HIGH `src/roofKit.js` dresses every ordinary building as the city is built: air
  conditioners, stair heads, vents, dishes, skylights, cooling towers, decks and railings on its flat roofs; shopfronts,
  signs and wall units where a wall faces a street. Where they go is read from the model itself, which ones from the
  building's own random stream, so every player sees the same city. Landmarks made by hand are left alone. All of it
  shares one material, is instanced by tile, turns to boxes at 60 units and is gone at 300. To the rest of the code a
  building has one more mesh (`KitSlot`), put together when it is first broken, so it falls, flies and burns with it.
- **Close up.** Also on HIGH: the scene is drawn with four samples a pixel (`RP.msaa`, let go on a machine that stays slow
  at its lowest resolution), facades are read with sharp texel edges when magnified (`lookTex` in `src/look.js`), and
  the wall shader adds brick courses, panel joints, streaks and roofing finer than the pictures. It is laid out where the
  building was built (`vLookR`, `vCarveW`), so it stays put on a piece that falls.
- **Budgets.** 150 buildings with a structure, 220 loose pieces and 1,120 draws at once on
  desktop (4 / 10 / 16 on phones), three new structures a frame. A ruin that must make room
  sinks away; a damaged building far off is made whole again. Past the budgets, and for
  festival kit, buildings seen only as their far model, wrestling's torn buildings and online
  play, the fall below is used unchanged.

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
(not online, where the host tells only which way it goes). About half the blocks of a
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
about a third of them catch fire. A low, sooty mound of its broken roof and floors
lies on what is left of it, tilted with it, so it reads as a wreck and not as a
shorter building (`addRuinCap` in `src/rubbleHeap.js`: one instanced mesh, 1,200 on
desktop, 240 on phones). Bridges under 5 u sink into the river.

**Collapse follows the damage.** A building keeps where it was hurt. Blows high on
a tower (34 u and up; 30 % of its health in its top 38 %) snap its crown off: from
well below the blows it breaks away, tips over away from them as one piece and
breaks into blocks in the street, onto whatever is there; the rest stands, shorter,
burning at the break, carved at its cut for good (`_crownSnap`: TOPPED, a share of
its score, a beat of slow motion). A building hurt mostly at its foot from one side
falls toward that side, and a slender one goes over four times in five. Below 20 %
of its health a building is **about to go**: it sags a few degrees toward the
blows, dust trickles and pieces fall from its upper floors, and it creaks
(`_setCritical`, `audio.creak`).

**Standing stumps.** A tower of 36 u and up keeps its foot: its lowest 10-22 %
stands through the fall and stays as wreckage, charred at the break, rubble on top.

**Fire spreads.** A building that catches (from a burning hole, a crown's break, a
gas main or the fires on wreckage next to it) burns down over 20-34 s and falls;
its fire may jump once to a neighbour within 6 u, at most two jumps from where it
started (12 burning at once on desktop, 4 on phones). **Set pieces**: a power plant
or fuel site that falls goes up a moment later and sets its neighbours alight; any
collapse may rupture a gas main (a fireball and a burning pillar) or burst a water
main (a white geyser).

**Falls land on things.** When a building comes down, the ground units, cars,
civilians and festival crowd in its footprint and the spill of its rubble are
crushed, to the credit of whoever felled it (`_fallCrush` in `src/game.js`; not
buildings, so a pancaking block cannot set off its whole street, not the rival
kaiju, and not online). The damage follows its height: a crushed house kills
soldiers and civilians but not a tank; a mid-rise kills anything on the ground.
Two or more units at once: **BURIED**. A toppled tower still flattens everything
it falls across, buildings included, and the blocks of a breaking band crush what
they land on: units, cars, and up to four low buildings a fall.

**The ground breaks too.** Streets, pavements, lawns and yards can be broken open, in every city and mode
(`world.ground`, `src/groundDamage.js`). Each blow is written into a height field (`src/groundField.js`) that
exists only where something has happened: tiles of 8 u with a sample every half unit, up to 4,096 tiles on desktop
HIGH, 1,764 on LOW and 676 on phones; when it is full, the shallowest old tile far away is whole again. Asphalt
and paving break along plates two units wide, grass and earth in a ragged line. A second blow in the same place
goes a little deeper, then no further. Standing houses, water, piers, bridges, decks and whatever is hollow
underneath are never cut, and a lot that comes free later is broken by the blows that had already reached it.

When a city is built, `src/groundSurface.js` goes through its meshes once and writes down what each square unit of
it is made of (asphalt, paving, brick, grass, soil, sand, gravel, deck, hollow, water), by the names of its
materials. So **a new ground material needs a name that says what it is**: `NAMES` in that file lists the words.
The same walk prepares every sheet that lies on the street, paint and crossings included, to leave marked holes
open: `src/groundView.js` marks the holes in the stencil and draws the earth, plates, shards and sods in them (five
draws in all, no new lit program). Plates show the street as it was, lane lines and all, from a picture taken
from above when a block is first broken (`src/groundBake.js`), and thin cracks run on past the hole
(`src/groundCracks.js`). Kerbs, hedges and low walls that belong to a larger mesh go down with the ground under
them. Craters change no damage, score or speed. Everything runs by `world.time`, so a Kaiju Cam replay shows the
street whole before the blow. `tools/ground_*_test.mjs` check the rules, and the smoke test breaks the ground
in every city.

**Footprints and stomps.** `src/kaijuFeet.js` reads each kaiju's soles off its own model, pads, toes and claws, and sees
when and where a foot really comes down. `src/groundPrints.js` lays the print there: in grass, soil and sand it is
pressed into the height field; on asphalt and paving it is one flat card whose shader draws a hollow of the sole's own
shape into the street, lit from where the sun stands, with a few slabs pushed up at the toes. A stomp opens its crater under the foot or feet that came down, with a
saddle between two of them, and the body stands in the hole afterwards. Each leg finds its own ground (`Feet.plant`): the body
goes down with the lower foot, the other is drawn up by its knee, and the soles lie down on their slope. A step sounds like what
it falls on: one quiet synthetic layer over its sample (`STEPS` in `src/audio.js`; `tools/step_levels.mjs` measures how quiet).
What flies up is of the ground that was struck
(`src/groundClods.js`): brown clods and torn off sods from a lawn, pale sand, red dust from brick. A foot that has been on a lawn or in
earth leaves its next five prints on the street muddy, each less than the last.

**A burst water main.** The first stomp of a run that goes through a street bursts the main under it, and about one in four after
that, three at a time at the most; none under a lawn or a path in a park. A jet stands up beside the kaiju for some eight seconds and the hole fills (`src/groundPools.js`):
level water below the street, with earth showing through at its rim, the sky, the towers and the kaiju mirrored in it, and a splash
when a foot comes down in it. It seeps away after a minute and a half; in Winter Chicago it freezes. One mesh and one shader for all pools; how high the
water stands is worked out from `world.time`, so a replay shows it rise again. Phones have neither, LOW has the jet alone, and there is none online.

**What falls has weight.** A piece of a building weighs its solid volume times the density of what its building is made
of (`src/groundWeight.js`: glass towers 0.65, concrete 1, masonry 1.5, timber 0.5). Where it lands, its energy and the patch
it lands on give the depth of its dent; sideways speed makes a gouge; soft ground gives more and throws up a lip, and
a light landing only cracks the paving. Landings on one spot are added up in a ledger, each adding less than the last,
and small rubble is pooled there. A fallen building also presses its lot down by its height, its stone and how
much of it has come down (`src/groundFall.js`), and pieces lie in the dents they made. What goes down is the plan the building
really stood on (`planDist` in `src/groundField.js`), not the square round it: lawn it did not stand on stays lawn. Only so many tiles may be broken
at a time (fewer on LOW and phones), the heaviest first; the rest crack the street.

**What stands on it goes with it** (`src/groundStand.js`): cars, units, trees, lamps, wrecks, rubble and people follow
the ground down, tip with its slope, or fall over.

**Rubble heaps.** Every building of 5 u and up that comes down (not over water)
leaves a heap of its own floors on its lot (`src/rubbleHeap.js`): a faceted mound
of slabs, chunks and bent beams in the building's stone, as wide as its
footprint, that rises while the building falls into it. All of them are one
instanced mesh (400 lots on desktop, 120 on phones, the oldest reused). Each
band that gives way also blows dust out of every side at the crush line, not
only at the street. Flying chunks lose spin and speed at each bounce, come to rest
on the street instead of skating, a big one kicks up a puff when it lands hard,
and every chunk shrinks away over its last half-second; a chunk that flies into
a standing building bounces off its wall. Every break rains fine grit (`src/grit.js`,
one instanced mesh) and glints of glass; the street round a fallen block is left
coated in its dust (`src/groundMarks.js`).
A collapse sounds in layers: a crack as it gives way, a rumble under the fall, the
landing and a rain of gravel after it (`audio.collapseLayer`). Every random choice
of a fall comes from the building's own seeded stream, so the same lot falls the
same way for every player and run. A block or tower that
comes down (or goes over) leaves a pale dust haze hanging over its street for 7 to
9 s, drifting downwind (`dustHaze` in `src/vfx.js`, five at once on desktop).

---

## Campaigns and Missions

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

---

## Lone Soldier

*(Hidden from the mode cards for now; delete the marked rule in `index.html` to bring it back.)*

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

---

## Profiles, Trophies and Languages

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

---

## Look and Effects

Every lit material in the main scene goes through one shared stylized shading layer (`src/look.js`), driven by one uniform block per city: its time of day and light (each city's `*Look.js`), contact darkening around footprints and a sun-shadow height field that updates as buildings fall. Bloom and god rays sit on top, gated by the quality tier.

### Chicago festival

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

### Power effects

Every blow is told in beats: light and matter drawn in, a crack of light where it leaves and where it lands, the thing
itself, what it throws, and what stays on the street. Each kaiju's element is meant to be recognised with the sound off
and the colour taken away: lava drips and crusts, water stands up in sheets, ice has facets, lightning forks.

- **Cards** (`src/fxBatch.js`). All camera-facing pieces (fire, smoke, dust, sparks, water, light) go out in a few
  instanced draws, whatever the number of effects. A spark is drawn out along its own flight. Light of any colour goes
  through one ramp, deep at its edge and white only at its heart. Smoke and dust take the light of the hour and of the
  effects' own lamps, on the side that faces them. A sheet of water or a tongue of flame keeps the way it is thrown
  (`laid()`), and is turned as it is drawn, so a replay shows it right from any side.
- **The kit** (`src/powerVfx.js`): cards (`puffs`), ribbons of energy or mist (`trail`), explosions, muzzle flashes,
  shells, shock fronts, splashes, missiles, the atomic cloud. Everything is pooled and staged at START; nothing is built
  and no shader is linked in play. `src/powerMatter.js` makes the solid pieces: basalt, ice, blades, roots, torn steel, waves.
- **The moves** (`src/kaijuPowers.js`): beam, impact, roar, charge, ultimate and stomp of the nine kaiju, and the mark
  each leaves on the ground. `src/atomicBlast.js` is Gorrak's breath, with the light that climbs his spines before it.
  What is drawn ends where the damage ends. While a beam burns the shoulder camera leans out to show it, as far as the
  houses leave room (`chaseCamera.js` `room()`; not with a system set to less motion).
- **Shock fronts** of the big blows bend the picture as they pass (`world.bend`, desktop only).
- **Picture sheets** in `assets/vfx`: explosion, burst, wisp, splash, lightning and Brineveil's water are worked out by
  `tools/vfx_energy.py`, smoke and dust by `tools/vfx_smoke.py`.
- **Phones** draw fewer cards and two lamps in place of five. With REDUCE FLASHING, or a system set to less motion, the
  picture does not bend and a storm strikes no more than three times a second. `?vfx=legacy` keeps the original effects.

`npm test` checks cleanup, finite numbers, and the draws and card layers of every move.

---

## How It Was Built

This is a single-page web app -- no build step, no bundler, no npm install ritual to play. Just static files and an `<script type="importmap">` pointing at the game's own copy of three.js (`assets/vendor/`). Nothing it needs to start comes from another server: not the engine, not the physics, not the fonts. Offline play needs only static hosting. Online rooms use the separate relay described in [Online multiplayer](docs/online-multiplayer.md) (`server/`).

### Stack
- **[three.js](https://threejs.org/) 0.160.0** for the WebGL renderer, scene graph, custom GLSL shaders, and `EffectComposer` postprocessing (bloom, god rays, the shared stylized "look" layer in `src/look.js`)
- **GLB models** for the kaiju, military, vehicles, props, trees, debris and every building, loaded with GLTFLoader; desktop building textures are GPU-compressed KTX2, phones get reduced-texture variants (`assets/m/`)
- **Real-data buildings**: a Blender pipeline (`tools/chicago_buildings/`, one city at a time via `KAIJU_CITY`) builds one-off models from OpenStreetMap, Wikidata and reference photos
- **Web Audio API** for all sound: sampled SFX (`assets/sfx/`, 360+ files) with random variations, pitch jitter and voice limits, a procedural synth fallback for every sound until (or unless) its sample decodes, per-city stage music, wrestling themes, and the announce booth's voice lines (`assets/vo/`)
- **HTML / CSS** for HUD, menus and on-screen popups (positioned via 3D-to-2D projection each frame)
- **Vanilla ES modules** -- no framework, no transpiler, no virtual DOM
- **`localStorage` / IndexedDB** for profiles, trophies, campaign saves and high scores, and an IndexedDB asset cache (content-hashed by `src/assetManifest.js`) so a second visit loads from disk
- **Node** only for the tests, the tools and the optional online match server

### Files
```
index.html                # Shell, HUD, menus, mobile controls, CSS, importmap (every src module, versioned)
src/
  game.js                 # Main loop, scene/camera, player + powers, waves, upgrades, modes, menus
  monsters.js             # The nine kaiju: stats, powers, models, previews
  kaijuLoader.js          # GLB model + animation loading for the roster
  kaijuActs.js            # Stomp, charge, breath, grab, throw and ultimate, made in code on each kaiju's own bones
  chaseCamera.js          # Where the camera goes when towers are in its way
  kaijuPowers.js          # The powers and stomps of the nine kaiju, and the marks they leave
  powerVfx.js, powerMatter.js, atomicBlast.js, vfx.js, effects.js, fxBatch.js
                          # Power art, Gorrak's atomic breath, shader VFX manager, legacy effects, batched effect cards
  city.js                 # Buildings, collapse / fall / squash / damage / fire / wreckage, traffic, civilians
  structure.js            # A building's load-bearing structure: cells, load paths, what is crushed, what comes loose
  chunkPhysics.js         # The rigid-body world its loose pieces fall in (Rapier, with a simple fallback)
  heroDebris.js           # What lies in the rubble: twisted steel, rebar slabs, stairs, water tanks, columns (made in code)
  groundDamage.js         # Broken ground: what the game calls when something heavy lands (world.ground)
  groundField.js          # ...the height field blows are stamped into, and their shapes (no three.js: it runs in node)
  groundSurface.js        # ...what each square of a city is made of, and its sheets set up to be cut open
  groundView.js, groundBake.js, groundCracks.js
                          # ...how it is drawn: earth, plates and shards; the street's picture on them; the cracks beyond
  groundFall.js, groundWeight.js
                          # ...what fallen buildings and their pieces do to it, by what they weigh
  groundStand.js, groundCars.js, groundUnits.js
                          # ...what stands on it goes down with it: things, cars, units and their wrecks
  kaijuFeet.js, groundPrints.js
                          # Each kaiju's soles and when they land; the footprints, and where a stomp opens the ground
  rubbleHeap.js, rubbleLook.js
                          # The rubble mounds every fallen building leaves, and their dusty broken surface
  propFall.js             # Trees, lamps, parked cars, boats and Chicago's elevated track fall, flatten or sink
  controls.js             # Key / mouse / pad bindings per action: defaults, swap-on-conflict, per-profile save
  settings.js, settingsUI.js
                          # Game settings (schema + per-profile store) and the SETTINGS screen
  controlsUI.js, controls.css
                          # Device pictures, the loading screen's device card, the CONTROLS remap screen
  levels/                 # One module per city (+ landscape, look, materials, manifest, generated *_heroes.js),
                          # Chicago's festival, harbor, water and wrestling arena; shared by the cities: streets.js
                          # (carriageways, kerbs, junctions), freeway.js, bridges.js, longBridge.js, piers.js, lots.js,
                          # parkedCars.js, outskirts.js, horizon.js
  placeNames.js           # Turns map names into names fit for a banner
  enemies.js              # Tanks, helicopters, jets, mechs, artillery, soldiers, bosses, the Dreadnought, wrecks
  armyRig.js              # What moves on a vehicle: turrets, guns, tracks, rotors, flames
  scale.js                # How big everything in the street is
  militaryMotion.js       # Unit steering, collision and hit reactions
  streetFlow.js           # The way through the streets to the kaiju, for units that a wall stops
  contactShadow.js        # One batch of soft shadows under small units, cars and people
  havocRun.js             # Havoc progression: bounties, evolutions, finale, DNA lab, difficulty
  havocChallenges*.js     # City Challenges: missions, in-world markers, menu
  championshipTour*.js    # Championship Tour campaign and board
  wrestling/              # Title Match: fighters, grapples, signatures, rival AI, fight camera, HUD, booth, tutorial
  kaijuDuel.js, kaijuWrestling.js, kaijuMelee.js, kaijuPursuit.js
                          # VS duel staging, paired poses, contact timing, rival routing
  loneSoldier*.js, loneKaijuAI.js, loneInstruments.js, firstPersonLighting.js
                          # Lone Soldier first-person mode
  localMultiplayer.js, localCamera.js, online/
                          # Local 2 player seats and camera; online client, host, protocol and world sync
  playerProfiles*.js, playerHistory.js, playerStorage.js, achievements*.js, achievementUI.js
                          # Profiles, history, backups, trophies
  i18n.js, i18nDOM.js, locales/
                          # Five text languages
  audio.js                # Sampled + procedural audio, music, voice
  waterPlay.js            # Wading, splashes, boats
  look.js, renderPerf.js, framePerformance.js, quality.js
                          # Shared shading, draw-cost work, frame pacing, quality tiers
  buildingGrid.js, buildingCollision.js, structureRayQuery.js, carBatch.js
                          # Spatial queries, collision, instanced movers
  assetCache.js, assetManifest.js, ktx2Assets.js, mobileAssets.js
                          # Asset cache and generated asset lists
  intro.js, modelGallery.js, padGlyphs.js, pickups.js
server/                   # Optional online match server (Node, Docker)
docs/                     # Online multiplayer, VS wrestling notes
tools/                    # Smoke test, browser look, perf bench, asset and art pipelines
assets/                   # Buildings per city, kaiju, military, cars, props, trees, debris,
                          # textures, VFX sheets, music, sfx, voice, video, UI art
```

### Notable design choices
- **Real cities, real buildings.** Layouts come from map data and the skyline is the actual skyline; generic kit blocks remain only where no one-off model has been built yet.
- **Buildings come down, never just disappear** (see [Destruction](#destruction)), and every collapse effect goes through a per-frame budget, so an ultimate that drops a district doesn't drop the frame rate with it.
- **Shader-based VFX.** Explosions, beams, shockwaves, chain lightning and all other effects use custom GLSL shaders and flipbook sheets registered through a VFX manager, with quality-tiered particle counts. `?vfx=legacy` keeps the original effects for comparison.
- **Three graphics tiers** (low/med/high) auto-detected by device or overridden via `?q=low`. Controls shadows, bloom, particle density, god rays, texture resolution, and anisotropic filtering.
- **Instancing everywhere.** Buildings, windows, traffic, debris, rubble, fires, crowds and effect cards draw as instanced batches; a city of thousands of buildings costs hundreds of draws, not thousands.
- **No mid-play shader hitches.** Every collapse, Havoc and effect material is linked and drawn once behind the loading screen; `?debug` names any program that still gets built in play.
- **Touch controls** use `visualViewport` + `env(safe-area-inset-*)` so the joystick / SMASH button never end up under the notch on landscape iPhone.
- **Camera-vs-building raycast** clamps the third-person camera distance so it never sits inside a tower.
- **Audio is lazily inited** on first user gesture (click / tap) to satisfy iOS autoplay policy, and resumed after tab background.

### How it was *actually* written
By an AI agent, iteratively, in conversation with a human who kept saying things like "the buildings are too tanky" and "the lighting is too dark" and "the strafe is reversed." That's the Hallucinated Games house style: prompt, ship, refine, ship again. The full commit log on `main` reads like a director's cut of the design process.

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

---

## Audio

Sound effects are samples in `assets/sfx/` (OGG with MP3/M4A fallbacks), each with a procedural Web Audio fallback, so the game is never silent while they load. The Havoc loop plays `assets/music.mp3` (or `.ogg` / `.wav` if you drop one in; with none, a synthesized ambient drone), the Chicago festival stages have their own tracks (`assets/music/stages/`), each of Gorrak, Tridon and Mechra has a wrestling theme, and the announce booth's lines are in `assets/vo/`. The cues in `assets/music/` are for the promo videos; `assets/music/README.md` documents how they were made.

The speaker button mutes everything (SFX, music and voice).

---

## Run It Locally

Hosting: a push to `main` runs `.github/workflows/publish.yml`, which puts together
what players need (`tools/build_site.mjs`: about 650 MB of the repo's 1 GB, every file
as it is but the game's own code, which goes without its comments and indentation), checks
that nothing the game names is missing, and publishes it. For that,
**Settings → Pages → Source** must say **GitHub Actions**. With **Deploy from a branch**
(**main**, **/ (root)**) GitHub publishes the whole repo instead; that is also the way
back, as long as the repo stays under GitHub Pages' 1 GB. To undo the release that
brought this file (v1.31.1), set Source back first and push the revert after that: a
revert takes the workflow away, and with **GitHub Actions** nothing would be published.

`npm run site` puts the same folder together on your computer (`_site/`, a new or empty
folder). A model, texture or sound added to `assets/` goes in by itself; what stays out,
and why, is at the top of `tools/build_site.mjs`.

Two folders of `assets/` are made by tools, and `npm test` says when one has to be made again:
- `assets/vendor/` (three.js and the Rapier physics engine): `node tools/make_vendor.mjs`, after changing a
  version or importing a file of three.js the game did not use before.
- `assets/fonts/`: `python tools/make_fonts.py <work-folder>`, after adding text with a character the game never
  had. Each font is a few files, with every character of the game's text in the ones loaded before the menu.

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

### URL options

| Option | Effect |
|---|---|
| `?level=chicago` (`nyc`, `tokyo`, `seattle`, `sf`, `dc`) | Start in that city |
| `?q=low` / `med` / `high` | Force a graphics tier |
| `?mobile=1` | The phone path on a desktop browser |
| `?mode=wrestling` | Preselect the Title Match |
| `?debug` | Debug banner and `window.__qa` test hooks |
| `?vo=0` | Mute the announce booth |
| `?nointro` / `?intro=0` | Skip the intro video |
| `?vfx=legacy` | Original procedural effects |
| `?fastdraw=0` / `1` | Leave all drawing to three.js / use the fast draw path (`src/renderPerf.js`; the default on desktop, not on phones) |
| `?quicklist=0` / `1` | Let three.js make the draw list anew each frame / keep it from one to the next (`src/renderPerf.js`; the default on desktop, not on phones) |
| `?ktx2=0`, `?mtex=full` | Original textures instead of KTX2 / phone variants (testing; needs the whole repo, the published site has no originals) |
| `?tod=0.5` | Fix the time of day, 0 to 1 (look testing) |

### Tests

```bash
npm install          # three, ws and the asset tools
npm test             # unit tests (node --test): progression, saves, enemies, modes, online, i18n ...
npm run smoke        # headless asset + gameplay smoke test: every city on desktop and phone tiers,
                     # destruction, wrestling, powers, trophies; fails on any console warning
node tools/browser_look.mjs --level nyc --power ult --shots 6   # look at it in a headless browser
```

### A busy server

GitHub Pages refuses an address (429) that asks for some four thousand files in a short while, and one START of
New York on a desktop asks for about two thousand. So the game counts them and is patient:

- What a city is made of (models, maps, pictures, sounds, voices) goes through `src/assetCache.js`. When the server refuses one file,
  all asking stops for the time it names (or 3, 6, 8 s), then one file asks ahead of the rest; the loading screen says so.
  A START waits some 90 s in all. What did not come is asked for again by the next START. `index.html` does the same for the code.
- `tools/request_test.mjs` holds the number of files one START of each city may ask for. Raise a number only with a reason.
- Before a release, look at the game on a local server. At most two first visits (empty store) to the published site
  for each release, and none after the first 429.

## Measuring Performance

`tools/perf_bench.mjs` plays scripted runs in your installed Chrome on your own graphics card
(not the software rasteriser `browser_look.mjs` uses) and reports frame rate, 1% lows,
p50/p99/max frame times, how many frames took over 33 and over 50 ms and what they took beyond
33 ms in all, the CPU/GPU split, draws, the JS behind the worst frames, and every
shader program the game had to build mid-play (each one is a freeze). It needs Google Chrome
installed and `playwright-core` where Node can find it: on `NODE_PATH`, or in a folder named by
`PW_DIR` (`npm i playwright-core` there).

```bash
node tools/perf_bench.mjs --level chicago --scenario spin,run,fight --frames 900 --repeat 3
node tools/perf_bench.mjs --root ../other-checkout --level tokyo --scenario fight --hitch 8
node tools/perf_bench.mjs --phone --cpu 4 --level chicago --scenario fight   # as a phone, script 4 times slower
node tools/perf_bench.mjs --hz 144 --frames 2160 --level tokyo               # 15 s of play on a 144 Hz screen
node tools/perf_bench.mjs --level tokyo --scenario fight --census --gpucheck # what is drawn, and what it costs
```

- **Physics.** Loose pieces fall by the real engine (Rapier, from `node_modules`), loaded before the run begins. The
  header line and the JSON rows name it; `--simple` measures the game's fallback rule instead, and says so loudly.
- **`--phone`** is an 844x390 touch screen with an Android browser's name, at the quality the game picks by itself (med);
  the download question is answered for you. `--cpu <n>` slows the script n times. The graphics card is still yours, so GPU
  times say nothing about a phone.
- **`--hz <n>`** sets the length of a frame (default 60; 30, 144 ...). Blows and waves come at the same moments of play, but
  `--frames` stays a number of frames. At 30 the game drops the smooth edges after a while,
  as it does on a slow machine (its resolution too, with `--dpr` above 1 or on a phone).
- **`gpu*`** has the card's waiting for the script in it. `--gpucheck` draws the last frame 30 times more, by itself, and
  prints what that picture costs.
- **`--census`** lists draws and triangles a frame by what they are of: loose pieces, their rooms, far city, cards ...

Runs are deterministic (seeded RNG, a virtual clock of 1/60 s a frame), so frame *n* of two builds is the
same moment of the same fight. That makes "faster, and nothing looks different" provable:

```bash
node tools/perf_bench.mjs --root ../before --level tokyo --shots .look/a --frames 600
node tools/perf_bench.mjs --root .         --level tokyo --shots .look/b --frames 600
node tools/perf_diff.mjs .look/a .look/b --out .look/diff
```

A change that alters nothing on screen comes out at 0.000% of pixels in `spin` and at most
~0.06% in fights. The `run` number at the end of a result is a fingerprint of the draws, triangles and
effects of every frame: with `--shots`, two runs of one build print the same. Wrestling
(`--mode title`) is not deterministic yet: its arena crowd draws random numbers on its own schedule.
Read the header of `perf_bench.mjs` for the rest (`--passes`, `--profile`, `--vsync`).

---

## Credits

**CREDITS** on the mode screen (`src/creditsUI.js`): who and what the game was built with, how it came about, and the
notices its sources ask for (OpenStreetMap, Project PLATEAU, the cities' open data, the libraries, the fonts). Every credit can be
smashed, a building of the skyline falls with each, and the notices are kaiju-proof. The licence texts are in
`assets/licenses.txt`. **A new source, library or tool belongs in both**; `tools/credits_test.mjs` checks that the
notices are there, that every line is translated and that what the jokes count is true.

---

## More Hallucinated Games

This game lives at **[hallucinatedgames.com](https://www.hallucinatedgames.com)** along with whatever else we let the model dream up next week.

Built fast. Built loud. Built by hallucination.
