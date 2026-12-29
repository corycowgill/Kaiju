// MINI KAIJU (SETTINGS > GAMEPLAY): in a Havoc run of one's own the kaiju is a sixth of its size and hits a sixth as hard.
//
// MINI.k is what the player's body, its reach and its camera are multiplied by: 1, or MINI_SIZE while it is mini (game.js
// _miniApply sets it; nothing else does). The gameplay numbers are scaled where they are used.
//
// Its powers are not made again small: they are made at the size they always had, in a world six times as large, and that
// world stands in the scene as a group a sixth of the size (miniRoom). So every layer of them shrinks together, whatever
// numbers it has of its own. miniWorld(world) is what such a power is handed for a world: it takes places, radii and lengths
// in that large measure (real / MINI_SIZE) and hands on to the real one what belongs there (water, the ground's marks).
import * as THREE from 'three';

export const MINI_SIZE = 1 / 6, MINI_DAMAGE = 1 / 6;
export const MINI_PACE = 0.45;   // of its full walking and running speed (a sixth would crawl: this is 2.7 x as quick for its size)
export const MINI_REACH = 70;    // u: how far a beam carries (the effects are made for 420 u at the most)
export const MINI = { k: 1 };

let _room = null;
/** The group the small powers live in. */
export function miniRoom(scene) {
  if (!_room) { _room = new THREE.Group(); _room.name = 'mini powers'; _room.scale.setScalar(MINI_SIZE); _room.userData.mini = MINI_SIZE; }
  if (_room.parent !== scene) { _room.clear(); scene.add(_room); _room.updateMatrixWorld(true); }
  return _room;
}
/** What o is drawn at for standing in that group: MINI_SIZE, or 1. */
export function miniOf(o) { for (let p = o; p; p = p.parent) if (p.userData.mini) return p.userData.mini; return 1; }

/** lens(fn) runs fn with the camera and the kaiju (as the effects know them) in the large measure too. */
export function miniWorld(world, lens = (fn) => fn()) {
  const K = MINI_SIZE, W = Object.create(world), at = (v) => new THREE.Vector3(v.x, v.y, v.z).multiplyScalar(K);
  const water = {
    splash: (x, z, size, kind) => world.water?.splash?.(x * K, z * K, size * 0.35, kind),
    ripple: (x, z, size) => world.water?.ripple?.(x * K, z * K, size * 0.35),
  };
  const isWater = (x, z) => world.isWater(x * K, z * K);
  Object.defineProperties(W, {
    mini: { value: K }, real: { value: world },
    scene: { get: () => miniRoom(world.scene) },
    isWater: { get: () => (world.isWater ? isWater : undefined) },
    water: { get: () => (world.water ? water : undefined) },
    bend: { value: (pos, r, k, life) => world.bend(at(pos), r * K, k, life) },
  });
  // (what the world counts for itself is counted there)
  for (const key of ['_fxSpawned', '_dbSpawned', '_shakeMag', '_shakeTime']) Object.defineProperty(W, key, { get: () => world[key], set: (v) => { world[key] = v; } });
  for (const key of Object.keys(world)) if (/^spawn/.test(key) && typeof world[key] === 'function') Object.defineProperty(W, key, { value: (...a) => lens(() => world[key].apply(W, a)) });
  return W;
}
