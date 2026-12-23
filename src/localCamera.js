import * as THREE from 'three';
const point = new THREE.Vector3(), centre = new THREE.Vector3();
// How steeply it looks down, as height over distance: the lowest of these from which nothing of the ring's (a corner tower,
// a big screen, the gate) stands in front of a fighter. The side it looks from never changes: both seats steer by it.
const LIFTS = [.8, 1.15, 1.6, 2.3];
let lift = LIFTS[0], want = 0, clearT = 0, last = 65;
// (the boom keeps its length as it is raised: only the angle changes, not how big the fighters are)
const along = (k) => Math.hypot(1, LIFTS[0]) / Math.hypot(1, k);
/** Fixed screen basis: up = +Z, screen-right = -X for both seats.
 *  hidden(fighter, x, y, z): is this fighter behind something, seen from there? dt: real seconds, for easing up and down. */
export function frameLocalPlayers(camera, player, rival, hidden = null, dt = 0) {
  centre.copy(player.pos).add(rival.pos).multiplyScalar(.5); centre.y = Math.max(player.pos.y, rival.pos.y) + 14;
  let distance = Math.max(65, player.pos.distanceTo(rival.pos) * .65);
  camera.fov = 60; camera.updateProjectionMatrix();
  if (hidden) {
    // (from about where the lens stood last frame: the framing below only changes the distance a little)
    const seen = (k) => { const d = last * along(k); return !hidden(player, centre.x, centre.y + d * k, centre.z - d) && !hidden(rival, centre.x, centre.y + d * k, centre.z - d); };
    let i = 0;
    while (i < LIFTS.length - 1 && !seen(LIFTS[i])) i++;
    if (i >= want) { want = i; clearT = 0; } else if ((clearT += dt) > .8) { want = i; clearT = 0; } // (down again only once it has stayed clear)
    lift += (LIFTS[want] - lift) * (1 - Math.exp(-dt * (LIFTS[want] > lift ? 5 : 1.6)));
  } else { lift = LIFTS[0]; want = 0; }
  for (let pass = 0; pass < 5; pass++) {
    const d = distance * along(lift);
    camera.position.set(centre.x, centre.y + d * lift, centre.z - d); camera.lookAt(centre); camera.updateMatrixWorld(true);
    let scale = 1;
    for (const f of [player, rival]) for (const x of [-f.radius, f.radius]) for (const y of [0, f.height]) {
      point.set(f.pos.x + x, f.pos.y + y, f.pos.z).project(camera);
      scale = Math.max(scale, Math.abs(point.x) / .82, Math.abs(point.y) / .68);
    }
    if (scale <= 1.001) break; distance *= scale * 1.03;
  }
  last = distance;
  return true;
}
export function constrainLocalPosition(position, opponent, max = 260) {
  const dx = position.x - opponent.x, dz = position.z - opponent.z, distance = Math.hypot(dx, dz);
  if (distance > max) { position.x = opponent.x + dx / distance * max; position.z = opponent.z + dz / distance * max; }
}
