// Havoc's order of battle: what each wave of a run sends, from where, and in what formation.
// Every two or three waves bring something the player has not met (a unit or a way of
// fighting), so a run reads as an escalation and not as a growing count of tanks and
// helicopters. Pure data and geometry: game.js (startWave) builds the units and places them.
//
//   wave  name              new on this wave
//   1     FIRST RESPONSE    a tank column down one street
//   2     STREET AMBUSH     rocket teams out of the side streets, on both flanks
//   3     GUNSHIP WING      helicopters in wings that strafe together; jets in pairs
//   4     boss              the Mega-Mech and its escort
//   5     SIEGE LINE        Juggernaut heavy tanks behind a tank screen, a battery behind them
//   6     DRONE SWARM       kamikaze drones
//   7     PINCER ATTACK     armour from two opposite sides at once
//   8     boss              the Mk II and its escort
//   9     MISSILE CARRIERS  stand-off helicopters that ripple rockets
//   10    BLACKOUT          shock trucks that slow the kaiju
//   11    ENCIRCLEMENT      every arm, from all four sides
//   12    boss              the Dreadnought and its escort
//   13+   endless: the later waves in turn, larger each time, a boss every fourth
export const WAVE_KINDS = Object.freeze(['tank', 'jugg', 'mech', 'arty', 'emp', 'soldier', 'heli', 'barrage', 'jet', 'drone']);
export const AIR_KINDS = Object.freeze(['heli', 'barrage', 'jet', 'drone']);
/** The units a run meets for the first time in a scripted wave (tanks and helicopters are there from the start). */
export const NEW_KINDS = Object.freeze(['jugg', 'drone', 'barrage', 'emp']);

// Bearings are relative to the wave's axis (the side its main force arrives from).
const F = 0, L = Math.PI / 2, R = -Math.PI / 2, B = Math.PI, FL = Math.PI / 4, FR = -Math.PI / 4, BL = Math.PI * 0.75, BR = -Math.PI * 0.75;
// How far from the kaiju a formation's head arrives, and how far apart its units stand
const RANGE = { tank: 150, jugg: 188, mech: 158, arty: 238, emp: 170, soldier: 112, heli: 176, barrage: 205, jet: 232, drone: 150 };
const SPACING = { tank: 7.5, jugg: 12, mech: 11, arty: 10, emp: 10, soldier: 13, heli: 10, barrage: 18, jet: 10, drone: 5 };
// The most of one kind a single drop may hold, whatever the wave (frame time, and the fight staying readable)
export const KIND_CAP = Object.freeze({ tank: 30, jugg: 6, mech: 12, arty: 9, emp: 4, soldier: 8, heli: 14, barrage: 5, jet: 10, drone: 24 });

const g = (kind, n, form, bearing = F, o) => ({ kind, n, form, bearing, range: RANGE[kind], ...o });
const SCRIPT = {
  1: { id: 'response', name: 'FIRST RESPONSE', groups: [
    g('tank', 5, 'column'), g('heli', 2, 'line', FL), g('soldier', 1, 'line', F, { range: 128 })] },
  2: { id: 'ambush', name: 'STREET AMBUSH', intro: 'ROCKET TEAMS', hint: 'ROCKET TEAMS IN THE SIDE STREETS · WATCH YOUR FLANKS', groups: [
    g('soldier', 2, 'line', L, { range: 86, rpg: true }), g('soldier', 2, 'line', R, { range: 86, rpg: true }),
    g('tank', 5, 'wedge'), g('heli', 2, 'line', B), g('mech', 1, 'line', F, { range: 178 }), g('arty', 1, 'line')] },
  3: { id: 'wing', name: 'GUNSHIP WING', intro: 'GUNSHIP WINGS', hint: 'GUNSHIP WINGS STRAFE TOGETHER · JETS HUNT IN PAIRS', groups: [
    g('heli', 3, 'wing', L), g('heli', 2, 'wing', R), g('jet', 2, 'pair'),
    g('tank', 5, 'wedge'), g('tank', 3, 'column', B), g('mech', 2, 'line', F, { range: 182 }), g('arty', 1, 'line'), g('soldier', 2, 'line', FR)] },
  4: { id: 'boss', boss: true, groups: [
    g('tank', 5, 'wedge'), g('heli', 3, 'wing', L), g('jet', 2, 'pair', R), g('arty', 1, 'line', B), g('soldier', 2, 'line', R, { range: 100 })] },
  5: { id: 'siege', name: 'SIEGE LINE', intro: 'JUGGERNAUT TANKS', hint: 'JUGGERNAUTS · HEAVY ARMOUR AND A LONG GUN · GET IN CLOSE', groups: [
    g('tank', 6, 'line', F, { range: 140 }), g('jugg', 2, 'line', F, { range: 178 }), g('arty', 3, 'line', F, { range: 240 }),
    g('tank', 3, 'column', L), g('heli', 3, 'wing', R), g('heli', 2, 'wing', L), g('mech', 3, 'line', B), g('jet', 2, 'pair', B), g('soldier', 3, 'line', FL)] },
  6: { id: 'drones', name: 'DRONE SWARM', intro: 'KAMIKAZE DRONES', hint: 'DRONES DIVE AT YOU · SWAT THEM OR ROAR THEM DOWN', groups: [
    g('drone', 6, 'swarm', L), g('drone', 6, 'swarm', R),
    g('tank', 5, 'wedge'), g('tank', 5, 'wedge', B), g('jugg', 1, 'line'), g('jet', 2, 'pair'), g('jet', 2, 'pair', B),
    g('heli', 3, 'wing', FL), g('heli', 3, 'wing', BR), g('mech', 4, 'line', L, { range: 165 }), g('arty', 2, 'line', B), g('soldier', 3, 'line', R)] },
  7: { id: 'pincer', name: 'PINCER ATTACK', hint: 'THEY ARE COMING FROM BOTH SIDES', groups: [
    g('tank', 7, 'wedge', L), g('jugg', 1, 'line', L), g('tank', 7, 'wedge', R), g('jugg', 1, 'line', R),
    g('mech', 3, 'line', F), g('mech', 3, 'line', B), g('heli', 3, 'wing', F), g('heli', 3, 'wing', B), g('jet', 2, 'pair', FL),
    g('arty', 3, 'line', F), g('soldier', 2, 'line', F, { rpg: true }), g('soldier', 2, 'line', B, { rpg: true }), g('drone', 6, 'swarm', FR)] },
  8: { id: 'boss', boss: true, groups: [
    g('tank', 8, 'wedge'), g('jugg', 2, 'line', F, { range: 195 }), g('heli', 3, 'wing', L), g('heli', 2, 'wing', R),
    g('drone', 8, 'swarm', B), g('soldier', 3, 'line', L), g('arty', 2, 'line', B), g('jet', 2, 'pair', R)] },
  9: { id: 'missiles', name: 'MISSILE CARRIERS', intro: 'MISSILE CARRIERS', hint: 'MISSILE CARRIERS HANG BACK AND RIPPLE ROCKETS · USE THE BUILDINGS', groups: [
    g('barrage', 3, 'line'), g('heli', 3, 'wing', L), g('heli', 3, 'wing', R), g('heli', 3, 'wing', B), g('jet', 2, 'pair', L), g('jet', 2, 'pair', R),
    g('tank', 7, 'column'), g('tank', 7, 'column', B), g('jugg', 2, 'line'), g('mech', 3, 'line', L), g('mech', 3, 'line', R),
    g('arty', 4, 'line', B), g('soldier', 2, 'line', FL), g('soldier', 2, 'line', BR), g('drone', 6, 'swarm', FR)] },
  10: { id: 'blackout', name: 'BLACKOUT', intro: 'SHOCK TRUCKS', hint: 'SHOCK TRUCKS SLOW YOU · BREAK THEIR LINE OF SIGHT OR KILL THEM FIRST', groups: [
    g('emp', 3, 'line'), g('tank', 8, 'wedge', F, { range: 136 }), g('tank', 8, 'wedge', B), g('jugg', 3, 'line', F, { range: 200 }),
    g('mech', 4, 'line', L), g('mech', 3, 'line', R), g('drone', 5, 'swarm', L), g('drone', 5, 'swarm', R),
    g('heli', 3, 'wing', FL), g('heli', 3, 'wing', BR), g('barrage', 2, 'line', B), g('soldier', 2, 'line', L, { rpg: true }), g('soldier', 2, 'line', R, { rpg: true }),
    g('arty', 3, 'line', B), g('jet', 2, 'pair'), g('jet', 2, 'pair', B)] },
  11: { id: 'ring', name: 'ENCIRCLEMENT', hint: 'SURROUNDED · BREAK OUT THROUGH ONE SIDE', groups: [
    ...[F, L, B, R].flatMap((d) => [g('tank', 5, 'wedge', d), g('jugg', 1, 'line', d), g('mech', 2, 'line', d, { range: 172 })]),
    g('heli', 3, 'wing', FL), g('heli', 3, 'wing', FR), g('heli', 3, 'wing', B), g('barrage', 3, 'line', BL), g('drone', 6, 'swarm', FL), g('drone', 6, 'swarm', BR),
    g('jet', 2, 'pair', L), g('jet', 2, 'pair', R), g('emp', 2, 'line', FR), g('arty', 2, 'line', L), g('arty', 2, 'line', R),
    g('soldier', 2, 'line', FL), g('soldier', 2, 'line', BR), g('soldier', 1, 'line', BL)] },
  12: { id: 'boss', boss: true, groups: [
    g('tank', 6, 'wedge', L), g('tank', 6, 'wedge', R), g('jugg', 2, 'line', F, { range: 205 }), g('heli', 3, 'wing', L), g('heli', 3, 'wing', R),
    g('barrage', 2, 'line', B), g('drone', 8, 'swarm', B), g('soldier', 3, 'line', FL), g('emp', 1, 'line', B), g('arty', 2, 'line', B), g('jet', 2, 'pair', FR)] },
};
const LAST = 12;
// Past the campaign: the late waves in turn (bosses keep their every-fourth beat)
const ENDLESS_CYCLE = [9, 10, 11, 7, 6, 5];
/** Which scripted wave an endless wave replays (itself, up to the last scripted one). */
export function scriptWave(n) {
  if (n <= LAST) return Math.max(1, n);
  if (n % 4 === 0) return n % 8 === 4 ? 12 : 8;
  const k = n - LAST - Math.floor((n - LAST) / 4) - 1; // (non-boss waves since the finale, from 0)
  return ENDLESS_CYCLE[k % ENDLESS_CYCLE.length];
}
/** How much larger an endless wave's drop is than the scripted wave it replays. */
export const endlessScale = (n) => (n <= LAST ? 1 : Math.min(2.2, 1 + 0.12 * (n - LAST)));

/**
 * What wave n sends. o: { count = 1 (the difficulty's drop size), reinforce = false }.
 * Returns { wave, id, name, boss, intro, hint, groups: [{ kind, n, form, bearing, range, rpg }], totals }.
 * A reinforcement is half the wave again, from the side opposite each group's first arrival, unannounced.
 */
export function wavePlan(n, o = {}) {
  n = Math.max(1, Math.floor(n) || 1);
  const count = o.count > 0 ? o.count : 1, reinforce = !!o.reinforce;
  const src = SCRIPT[scriptWave(n)], mult = count * endlessScale(n) * (reinforce ? 0.5 : 1);
  const totals = Object.fromEntries(WAVE_KINDS.map((k) => [k, 0])), groups = [];
  for (const s of src.groups) {
    // (the units a wave is about are never scaled away: an easy run still meets one of each)
    const special = NEW_KINDS.includes(s.kind) && !reinforce;
    let k = Math.round(s.n * mult);
    if (special || s.kind === 'tank') k = Math.max(reinforce ? 0 : 1, k);
    if ((s.form === 'wing' || s.form === 'pair') && k === 1 && !reinforce) k = 2; // (a wing of one is not a wing)
    if (s.form === 'wing') k = Math.min(k, 5);
    if (s.form === 'pair') k = Math.min(k, 3);
    k = Math.min(k, KIND_CAP[s.kind] - totals[s.kind]);
    if (k <= 0) continue;
    totals[s.kind] += k;
    groups.push({ kind: s.kind, n: k, form: s.form, bearing: reinforce ? s.bearing + Math.PI : s.bearing, range: s.range, rpg: !!s.rpg });
  }
  const first = n <= LAST && !reinforce;
  return { wave: n, id: src.id, name: src.name || '', boss: !!src.boss && !reinforce, intro: first ? src.intro || '' : '', hint: first ? src.hint || '' : '', groups, totals };
}

/** Where a formation's units stand relative to its head: x to its right, z behind it (away from the kaiju). */
export function formationSlots(form, n, spacing = 12) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (form === 'column') out.push({ x: 0, z: i * spacing });
    else if (form === 'wedge' || form === 'wing' || form === 'pair') {
      const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      out.push({ x: i ? side * rank * spacing * 0.9 : 0, z: rank * spacing * 0.75 });
    } else if (form === 'swarm') {
      const r = spacing * Math.sqrt(i), a = i * 2.399963;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r + spacing * 2 });
    } else out.push({ x: (i - (n - 1) / 2) * spacing, z: 0 }); // line abreast
  }
  return out;
}

/**
 * The side a wave's main force comes from: of eight compass bearings, the one with the most
 * ground to arrive on (the head of the force, its flanks and its rear all inside the city and
 * off the water). ok(x, z) says whether a ground unit may be dropped there.
 */
export function pickAxis(kx, kz, ok, rng = Math.random) {
  const start = Math.floor(rng() * 4);
  let best = 0, bestScore = -1;
  for (let i = 0; i < 8; i++) {
    // (the four street directions first, then the diagonals)
    const a = (i < 4 ? (start + i) % 4 : i - 4 + 0.5) * Math.PI / 2;
    let score = 0;
    for (const [off, w] of [[F, 4], [B, 2], [L, 1.5], [R, 1.5]]) for (const r of [110, 160, 210]) {
      if (ok(kx + Math.cos(a + off) * r, kz + Math.sin(a + off) * r)) score += w;
    }
    if (score > bestScore + 1e-9) { bestScore = score; best = a; }
  }
  return best;
}

/**
 * Put a group on the map. c: { kx, kz (the kaiju), axis, ok(x, z, air) (inside the city, on land),
 * free(x, z) (not inside a building) }. Returns one { x, z, slot, placed } per unit: the formation
 * is slid sideways and pulled in until as many of its units as possible stand on open ground (a
 * column finds the street), and a unit whose own place is still bad comes back placed: false for
 * the caller to drop anywhere it can.
 */
export function placeGroup(group, c) {
  const air = AIR_KINDS.includes(group.kind), a = c.axis + group.bearing;
  const dx = Math.cos(a), dz = Math.sin(a), rx = -dz, rz = dx;
  const slots = formationSlots(group.form, group.n, SPACING[group.kind] || 12);
  const at = (s, r, shift) => [c.kx + dx * (r + s.z) + rx * (s.x + shift), c.kz + dz * (r + s.z) + rz * (s.x + shift)];
  const good = (x, z) => c.ok(x, z, air) && (air || !c.free || c.free(x, z));
  let best = null;
  search: for (const k of [1, 0.86, 0.72, 0.58]) for (const shift of air ? [0] : [0, 9, -9, 18, -18, 27, -27, 36, -36]) {
    let score = 0;
    for (const s of slots) { const [x, z] = at(s, group.range * k, shift); if (good(x, z)) score++; }
    if (!best || score > best.score) best = { score, r: group.range * k, shift };
    if (score === slots.length) break search;
  }
  return slots.map((s, i) => {
    const [x, z] = at(s, best.r, best.shift);
    return { x, z, slot: s, index: i, placed: good(x, z) };
  });
}
