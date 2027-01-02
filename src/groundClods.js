// What flies when the ground is struck: pieces and dust of the colour of what was there. A lawn throws brown clods and torn off
// sods, sand flies pale, a brick street red; a stomp (kaijuPowers.js), its front of dust (powerVfx.js) and a footstep ask here.
import * as THREE from 'three';
import { KIND, isHard, isBlocked } from './groundField.js';
import { toneOf } from './groundView.js';
import { groundOf } from './groundFall.js';
import { emitGrit } from './grit.js';

const DRY = { [KIND.BRICK]: 0.42, [KIND.GRASS]: 0.2, [KIND.SOIL]: 0.24, [KIND.SAND]: 0.56, [KIND.GRAVEL]: 0.5 }; // (how light the dust of each is: damp earth is dark, sand is pale)
const _c = new THREE.Color(), hex = (r, g, b) => _c.setRGB(Math.min(1, r), Math.min(1, g), Math.min(1, b)).getHex();
/** Where the ground is of this KIND: { soft, bit: a piece of it, sod: a piece of what grows on it (or null), dust: null where it is the
 *  street's own }, each 0xRRGGBB. Null: nothing that gives (a deck, water). snow: it lies on the lawns. */
export function thrownUp(kind, snow = false) {
  if (!(kind >= 0) || isBlocked(kind)) return null;
  const soft = !isHard(kind), T = toneOf(soft && kind < KIND.SAND ? KIND.SOIL : kind), k = soft ? (kind < KIND.SAND ? 1.05 : 0.9) : 1.1, edge = soft ? 0 : 0.03; // (a broken plate shows its pale sides too)
  const d = (DRY[kind] || 0) / (T.x * 0.3 + T.y * 0.59 + T.z * 0.11 || 0.1), w = snow && soft ? 0.5 : 0, G = kind === KIND.GRASS ? toneOf(KIND.GRASS) : null;
  return { soft, bit: hex(T.x * k + edge, T.y * k + edge * 0.95, T.z * k + edge * 0.85), sod: G ? hex(G.x * 1.25, G.y * 1.25, G.z * 1.1) : null,
    dust: d ? hex(T.x * d * (1 - w) + 0.7 * w, T.y * d * (1 - w) + 0.74 * w, T.z * d * (1 - w) + 0.8 * w) : null };
}
/** ...at (x, z). Null as well in a world whose ground cannot break. */
export function thrownAt(world, x, z) { const G = groundOf(world); return G && G.kindAt ? thrownUp(G.kindAt(x, z), !!world.winter) : null; }

const _v = new THREE.Vector3();
/** A foot comes down on soft ground (at: { x, z, yaw, L, W }, its sole; k: the kaiju's size): clods jump from round it, as heavy things
 *  do, not far. Returns what the ground there is thrown up as. */
export function clodsAt(world, at, kind, k = 1) {
  const F = thrownUp(kind, !!world.winter); if (!F || !F.soft || !world.scene) return F;
  const s = Math.sin(at.yaw), c = Math.cos(at.yaw), fine = kind >= KIND.SAND ? 0.55 : 1;
  for (let i = 0; i < 2; i++) { // (most of it at the toes, that go in first and push)
    const v = (i ? -0.3 : 0.42) * at.L; _v.set(at.x + s * v, 0.25 * k, at.z + c * v);
    emitGrit(world.scene, _v, i ? 4 : 8, { spread: at.W * 0.5, speed: [1.5 * k, 5 * k], up: [3.5 * k, 9 * k], size: [0.14 * k * fine, 0.46 * k * fine], color: i && F.sod !== null ? F.sod : F.bit, life: 2.4 });
  }
  return F;
}
