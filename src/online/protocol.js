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
  }
  if (state.result && !['player', 'rival'].includes(state.result.winner)) return false;
  return true;
}
