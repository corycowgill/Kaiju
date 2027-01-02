import { EVENTS } from '../wrestling/events.js';
// Private matches relay the original browser-hosted game, not a separate ruleset.
export const PROTOCOL = 3; // (3: Gorrak's and Tridon's fighter keys were renamed)
export const TICK_RATE = 60;
export const SNAPSHOT_RATE = 20;
export const FIGHTERS = Object.freeze([
  'gorrak',
  'tridon',
  'mecha',
  'cindervault',
  'brineveil',
  'rimehorn',
  'vesperax',
  'thornwake',
  'ferrumaw',
]);
export const CITIES = Object.freeze(['chicago', 'nyc', 'tokyo', 'seattle', 'sf', 'dc']); // (the menu's order)
export const EDGES = Object.freeze(['strike', 'heavy', 'grab', 'pin', 'taunt', 'finisher', 'skip']);
export function sanitizeInput(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) value = {};
  const axis = (n) => (Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0);
  let moveX = axis(value.moveX),
    moveZ = axis(value.moveZ),
    length = Math.hypot(moveX, moveZ);
  if (length > 1) {
    moveX /= length;
    moveZ /= length;
  }
  const input = {
    moveX,
    moveZ,
    faceYaw: Number.isFinite(value.faceYaw)
      ? Math.atan2(Math.sin(value.faceYaw), Math.cos(value.faceYaw))
      : null,
    dirX: Math.sign(axis(value.dirX)),
    dirZ: Math.sign(axis(value.dirZ)),
    sprint: value.sprint === true,
    block: value.block === true,
    strikeHeld: value.strikeHeld === true,
    grabHeld: value.grabHeld === true,
    mash: value.mash === 1 ? 1 : 0,
    power: ['beam', 'roar', 'charge', 'stomp', 'ult'].includes(value.power) ? value.power : '',
  };
  for (const key of EDGES) input[key] = value[key] === true;
  return input;
}
export function clearInputEdges(input) {
  for (const key of EDGES) input[key] = false;
  input.power = '';
  input.mash = 0;
  return input;
}
export function writeIntent(f, other, raw, fighting = true) {
  const input = sanitizeInput(raw);
  for (const key of Object.keys(f.intent)) if (key in input) f.intent[key] = input[key];
  if (!fighting) {
    for (const key of ['moveX', 'moveZ', 'mash']) f.intent[key] = 0;
    for (const key of [...EDGES, 'block', 'sprint']) f.intent[key] = false;
    f.intent.power = '';
  }
}
// Stable across city rendering/LOD choices; use the lot, never scene UUIDs or array indices.
export const buildingKey = (b) =>
  `${b.landmarkId || ''}@${Number(b.x).toFixed(2)},${Number(b.z).toFixed(2)}`;
const within = (n, most) => Number.isFinite(n) && Math.abs(n) <= most;
const listed = (v, most, ok) => (Array.isArray(v) ? v.slice(-most).filter((e) => Array.isArray(e) && Number.isSafeInteger(e[0]) && ok(e)) : []);
export const MOST_FALLS = 48,
  MOST_BLOWS = 32;
/** How buildings fell in the last seconds: [no., buildingKey, host time, way (rad), 1: it went over, 2: it was gone at once]. Only what is well formed. */
export const readFalls = (v) =>
  listed(v, MOST_FALLS, (f) => typeof f[1] === 'string' && f[1].length <= 240 && within(f[2], 1e7) && within(f[3], 4) && [0, 1, 2].includes(f[4]));
/** What struck holes in the street: [no., kind, x, z, size, host time, seed]. */
export const readBlows = (v) =>
  listed(v, MOST_BLOWS, (b) => typeof b[1] === 'string' && b[1].length <= 12 && within(b[2], 1e4) && within(b[3], 1e4) && b[4] > 0 && within(b[4], 4) && within(b[5], 1e7) && Number.isInteger(b[6]) && within(b[6], 1000));
// Events that leave something behind them: who was away is told of these however old they are, and of no others.
const EACH = ['rope:snap', 'post:impact']; // (each of them; of the rest the last is enough)
export const LASTING = new Set([...EACH, 'match:start', 'match:phase', 'match:over', 'match:won', 'match:lost', 'entrance:start', 'entrance:end', 'entrance:skip',
  'fall:start', 'fall:end', 'pin:kickout', 'pin:broken', 'finisher:end', 'grab:escaped', 'throw:land', 'stamina:empty', 'stamina:recovered']);
const STALE = 20; // messages: a second, or more
/** Of a state's events those after no. `last` that are still to be told, `tick` being the state's: after a break not all its blows at once. */
export function newEvents(events, last, tick) {
  const old = new Map(), fresh = [];
  for (const e of events)
    if (e.id > last) {
      if (!(tick - e.tick > STALE)) fresh.push(e);
      else if (LASTING.has(e.name)) old.set(EACH.includes(e.name) ? e.id : e.name, e);
    }
  return [...old.values()].sort((a, b) => a.id - b.id).concat(fresh);
}
export function validHostState(state) {
  if (
    !state ||
    !Number.isSafeInteger(state.tick) ||
    state.tick < 0 ||
    !state.match ||
    !Array.isArray(state.fighters) ||
    state.fighters.length !== 2 ||
    !Array.isArray(state.events) ||
    state.events.length > 256
  )
    return false;
  if (
    !['idle', 'entrance', 'fight', 'pin', 'finisher', 'between', 'over'].includes(state.match.phase)
  )
    return false;
  for (const f of state.fighters)
    if (
      !FIGHTERS.includes(f.key) ||
      !Array.isArray(f.pos) ||
      f.pos.length !== 3 ||
      !Array.isArray(f.rot) ||
      f.rot.length !== 3 ||
      ![...f.pos, ...f.rot, f.hp, f.maxHp, f.stamina, f.momentum].every(Number.isFinite)
    )
      return false;
  if (state.events.some((e) => !e || !Number.isSafeInteger(e.id) || !Object.hasOwn(EVENTS, e.name)))
    return false;
  const pose = (p) =>
    p &&
    [p.p, p.q, p.s].every(
      (v, i) =>
        Array.isArray(v) &&
        v.length === [3, 4, 3][i] &&
        v.every((n) => Number.isFinite(n) && Math.abs(n) < 1e12),
    );
  const world = state.world;
  if (world) {
    if (
      !Array.isArray(world.destroyed) ||
      world.destroyed.length > 20000 ||
      world.destroyed.some((k) => typeof k !== 'string' || k.length > 240)
    )
      return false;
    if (
      !Array.isArray(world.units) ||
      world.units.length > 96 ||
      world.units.some(
        (u) =>
          !pose(u.root) ||
          !Array.isArray(u.nodes) ||
          u.nodes.length > 160 ||
          u.nodes.some((p) => !pose(p)),
      )
    )
      return false;
    if (
      !Array.isArray(world.projectiles) ||
      world.projectiles.length > 128 ||
      world.projectiles.some((s) => !pose(s.root))
    )
      return false;
    for (const values of Object.values(world.traffic || {}))
      if (!Array.isArray(values) || values.length > 150 || values.some((a) => !pose(a.root)))
        return false;
    if (world.falls !== undefined && readFalls(world.falls).length !== world.falls?.length) return false;
    if (world.blows !== undefined && readBlows(world.blows).length !== world.blows?.length) return false;
  }
  if (state.result && !['player', 'rival'].includes(state.result.winner)) return false;
  return true;
}
