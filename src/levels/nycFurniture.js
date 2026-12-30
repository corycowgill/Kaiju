// What stands on New York's pavements, where the survey has it (assets/levels/nyc_streets.json, from OpenStreetMap): subway
// entrances with their globes, bus shelters, racks of blue bicycles, hydrants, letter boxes, newsstands, screens, street clocks;
// and what no map knows: food carts under their umbrellas, bags of rubbish at the kerb, newspaper boxes, steam from the mains.
import * as THREE from 'three';
import { props } from './nycParkGround.js';
import { rnd } from './nycKit.js';

/** c: nyc.js's context; put(name, x, z, ry, inLane): a model of the city's; walks: walksOf (nycStreets.js); not(x, z): kept clear (a plaza's own things). */
export function dressStreets(c, { put, walks, rng, steam = [] }) {
  const { L, lite, inRingBox, isWater } = c, S = L.streets, prop = props(c), stood = new Map(), key = (x, z) => Math.floor(x / 2) * 65536 + Math.floor(z / 2), n = {};
  const clear = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of stood.get(key(x + i * 2, z + j * 2)) || []) if (Math.hypot(q[0] - x, q[1] - z) < r + q[2]) return false; return true; };
  const take = (x, z, r) => { const k = key(x, z); if (stood.has(k)) stood.get(k).push([x, z, r]); else stood.set(k, [[x, z, r]]); };
  const own = (kind, x, z, ry, r) => { if (inRingBox(x, z, 0.6, 0.6) || isWater(x, z) || !clear(x, z, r)) return false; prop(kind, x, z, ry); take(x, z, r); n[kind] = (n[kind] || 0) + 1; return true; };
  const kit = (name, x, z, ry, r) => { if (!clear(x, z, r) || c.taken?.(x, z) || !put(name, x, z, ry)) return false; take(x, z, r); n[name] = (n[name] || 0) + 1; return true; };
  const some = (list, every) => (lite ? list.filter((_, i) => i % every === 0) : list), fx = (ry) => [Math.sin(ry), Math.cos(ry)];
  for (const [x, z, ry] of some(S.subway, 14)) { // (the stair runs along the kerb, its globes at the head of it)
    if (!kit('nyc_subway_entrance', x, z, ry + Math.PI / 2, 0.75)) continue;
    const [a, b] = [Math.cos(ry), -Math.sin(ry)]; if (!lite) prop('globes', x + a * 0.95, z + b * 0.95, ry + Math.PI / 2);
  }
  some(S.stops, 45).forEach(([x, z, ry], i) => { if (lite || rnd(i * 3.1 + 4) < 0.62) kit('nyc_bus_shelter', x, z, ry + Math.PI, 0.8); });
  if (!lite) {
    for (const [x, z, ry] of S.docks) own('dock', x, z, ry + Math.PI, 1.1);
    for (const [x, z, ry] of S.hydrants) kit('nyc_hydrant', x, z, ry, 0.15);
    for (const [x, z, ry] of S.post) kit('nyc_mailbox', x, z, ry + Math.PI, 0.2);
    for (const [x, z, ry] of S.links) own('kiosk', x, z, ry + Math.PI / 2, 0.2);
    for (const [x, z, ry] of S.clocks) own('clock', x, z, ry + Math.PI / 2, 0.2);
  }
  for (const [x, z, ry] of some(S.stands, 4)) kit('nyc_newsstand', x, z, ry + Math.PI, 0.7);
  // the rest by the pavements: at their ends, which are corners, or between
  const at = (w, t, o) => [w.x0 + (w.x1 - w.x0) * t + w.nx * o, w.z0 + (w.z1 - w.z0) * t + w.nz * o, Math.atan2(w.nx, w.nz)], CART = /^(5th|6th|7th|Madison|Lexington) Avenue|Broadway|(34|42|57|59)th Street|Central Park South|8th Avenue/;
  const cap = { cart: lite ? 7 : 70, bin: lite ? 0 : 240, bags: lite ? 0 : 170, racks: lite ? 0 : 70 }, got = { cart: 0, bin: 0, bags: 0, racks: 0 };
  walks.forEach((w, i) => {
    const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), mid = Math.hypot((w.x0 + w.x1) / 2 - 40, (w.z0 + w.z1) / 2 - 20) < 260, r = rnd(i * 1.7 + 2), o = w.big ? 0.28 : 0.12; if (l < 5) return;
    if (r < 0.3 && got.bin < cap.bin && w.big) { const [x, z, ry] = at(w, 0.9 / l, o); if (kit('nyc_trash_can', x, z, ry, 0.15)) got.bin++; }
    if (CART.test(w.name) && w.big && rnd(i * 2.3 + 9) < (mid ? 0.3 : 0.08) && got.cart < cap.cart) {
      const [x, z, ry] = at(w, Math.min(0.5, 2.4 / l), 0.14); if (kit('nyc_food_cart', x, z, ry + Math.PI, 0.75)) { got.cart++; const s = rnd(i) < 0.5 ? 1 : -1; prop('parasol', x + Math.cos(ry) * s * 0.72 - w.nx * 0.12, z - Math.sin(ry) * s * 0.72 - w.nz * 0.12, r * 6); }
    }
    if (!w.big && rnd(i * 3.7 + 1) < 0.16 && got.bags < cap.bags) { const [x, z, ry] = at(w, 0.2 + r * 0.6, 0.13); if (own('bags', x, z, ry + Math.PI, 0.45)) got.bags++; }
    if (w.big && rnd(i * 4.9 + 3) < 0.12 && got.racks < cap.racks) { const [x, z, ry] = at(w, 1 - 1.4 / l, 0.24); if (own('racks', x, z, ry + Math.PI, 0.45)) got.racks++; }
  });
  if (!lite) for (const [x, z] of steam) put('nyc_steam_stack', x, z, 0, true);
  plumes(c, steam);
  return { n: { ...n, ...got }, taken: (x, z, r = 0.3) => !clear(x, z, r) };
}

/** Steam: a puff rises, spreads and thins out over each stack; only those round the camera move, and the rest are not drawn. */
function plumes({ scene, animators, world, lite }, at) {
  if (!at.length) return;
  const P = lite ? 4 : 7, NEAR = 5, n = P * NEAR, cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  for (const [x, y, r, a] of [[32, 32, 30, 0.5], [22, 38, 17, 0.4], [43, 26, 16, 0.4], [36, 44, 14, 0.3]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.62, color: 0xe8ecef }), n);
  im.name = 'steam'; im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.procedural = true; scene.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0); let near = [], look = 0, t = 0;
  animators.push({
    update(dt) {
      const eye = world?.crowdViewPosition; if (!eye) return; t += dt;
      if ((look -= dt) <= 0) { look = 0.7; near = at.map((a) => [a, Math.hypot(a[0] - eye.x, a[1] - eye.z)]).filter((a) => a[1] < 170).sort((a, b) => a[1] - b[1]).slice(0, NEAR).map((a) => a[0]); }
      let k = 0;
      for (const [x, z, y = 1.3] of near) {
        q.setFromAxisAngle(up, Math.atan2(eye.x - x, eye.z - z));
        for (let i = 0; i < P; i++) {
          const a = (t * 0.22 + i / P + x * 0.37) % 1, size = (0.35 + a * 1.9) * Math.min(1, a * 6) * (a > 0.72 ? (1 - a) / 0.28 : 1);
          m.compose(p.set(x + a * a * 1.7 + Math.sin(t + i * 2) * 0.1 * a, y + a * 3.6, z + a * a * 0.8), turn.copy(q).multiply(_roll.setFromAxisAngle(Z, i * 1.9 + a)), s.setScalar(Math.max(0.001, size))); im.setMatrixAt(k++, m);
        }
      }
      im.count = k; im.visible = k > 0; if (k) im.instanceMatrix.needsUpdate = true;
    },
  });
}
const _roll = new THREE.Quaternion();
