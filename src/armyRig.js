// What moves on the army's vehicles (models: tools/army_kit). A Rig finds a model's parts by name and drives them from what
// its unit is doing, whatever the unit's own rules are: it only looks, so nothing here changes how a unit fights.
//
//   turret, gun     turn and rise onto the target at their own pace; the gun runs back on a shot and out again
//   rollL, rollR    shape keys of the belts (roll: a truck's wheels): at 1 every link is where the next one was
//   chin            a helicopter's gun, on its target; rotor_*: with a blur of their own
//   burnerL/R, tipL/R (empties): a jet's flames, and the vapour off its wing tips when it turns hard
import * as THREE from 'three';
import { turnToward } from './militaryMotion.js';

const shared = (g) => { g.userData.shared = true; return g; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A surface with a colour and an opacity at every corner. */
function fading(positions, colours, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  if (index) g.setIndex(index);
  return shared(g);
}
/** A rotor turning too fast to see: a thin disc, darker towards the tips. */
function blurDisc() {
  const n = 28, p = [], c = [], ix = [], rings = [[0.1, 0.06], [0.55, 0.13], [0.93, 0.2], [1, 0]];
  for (const [r, a] of rings) for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; p.push(Math.cos(t) * r, 0, Math.sin(t) * r); c.push(1, 1, 1, a); }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  return fading(p, c, ix);
}
/** Four of them, a drone's. */
function quadDiscs(at, r) {
  const one = blurDisc(), P = one.attributes.position.array, C = one.attributes.color.array, I = one.index.array, p = [], c = [], ix = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z], k) => {
    for (let i = 0; i < P.length; i += 3) p.push(P[i] * r + x * at, 0.3, P[i + 2] * r + z * at);
    for (let i = 0; i < C.length; i += 4) c.push(1, 1, 1, Math.min(1, C[i + 3] * 2.2));
    for (const i of I) ix.push(i + k * P.length / 3);
  });
  return fading(p, c, ix);
}
/** The same thing twice, at x and at -x: a pair in one draw. */
function pair(g, x) {
  const P = g.attributes.position.array, C = g.attributes.color.array, I = g.index.array, p = [], c = [], ix = [];
  [x, -x].forEach((o, k) => { for (let i = 0; i < P.length; i += 3) p.push(P[i] + o, P[i + 1], P[i + 2]); c.push(...C); for (const i of I) ix.push(i + k * P.length / 3); });
  g.dispose();
  return fading(p, c, ix);
}
/** A flame, one unit long down -Z: white hot inside, gone at its end. */
function flame() {
  const n = 10, p = [], c = [], ix = [], rings = [[0, 1, 1, 0.95, 0.8, 0.95], [-0.12, 1.06, 1, 0.8, 0.45, 0.85], [-0.45, 0.72, 1, 0.45, 0.12, 0.5], [-1, 0.06, 0.9, 0.2, 0.05, 0]];
  for (const [z, r, R, G, B, a] of rings) for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; p.push(Math.cos(t) * r, Math.sin(t) * r, z); c.push(R, G, B, a); }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  return fading(p, c, ix);
}
/** A ribbon of vapour, one unit long down -Z, seen from above and from the side. */
function ribbon() {
  const p = [], c = [], ix = [];
  for (const [ax, ay] of [[1, 0], [0, 1]]) {
    const o = p.length / 3;
    for (const [z, w, a] of [[0, 0.35, 0], [-0.08, 0.6, 0.5], [-0.5, 1, 0.3], [-1, 1.5, 0]]) for (const s of [-1, 1]) { p.push(ax * s * w, ay * s * w, z); c.push(1, 1, 1, a); }
    for (let k = 0; k < 3; k++) { const a = o + k * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  return fading(p, c, ix);
}
const DISC = blurDisc(), FLAMES = pair(flame(), 0.6 / 0.34), RIBBONS = pair(ribbon(), 5.45 / 0.12); // (as far apart as the fighter's pipes and wing tips)
export const DRONE_DISCS = quadDiscs(1.75, 1.05);
const _soft = (color, k, additive) => { const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }); m.color.multiplyScalar(k); return m; };
export const BLUR_MAT = _soft(0x3a3f45, 1, false);
const FLAME_MAT = _soft(0xffffff, 2.4, true), VAPOUR_MAT = _soft(0xe8eef4, 1, false);

// (the shadow pass has one material for everything: a mesh with shape keys among those without had its shader looked up again)
const BELT_SHADOW = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

// Before the other see-through things: smoke and dust are drawn many cards at a time (fxBatch.js), as long as nothing of
// another kind lies between two of them in the order
export const FIRST = -1;

/** A loaded model's moving parts made one mesh, each part a bone of it: one draw a vehicle (and one for its shadow)
 *  however much of it moves. The parts keep their names and places; so do the points on them (muzzles, pipes). */
export function weld(scene) {
  scene.updateMatrixWorld(true);
  const parts = [], base = new THREE.Matrix4().copy(scene.matrixWorld).invert(), v = new THREE.Vector3(), uv = new THREE.Vector2();
  scene.traverse((o) => { if (o.isMesh) parts.push(o); });
  const material = parts[0].material, bones = new Map(), P = [], N = [], U = [], S = [], W = [], I = [];
  const keyed = parts.find((o) => o.morphTargetInfluences), M = keyed ? keyed.geometry.morphAttributes.position.map(() => []) : [];
  parts.forEach((o, k) => {
    const b = new THREE.Bone(); b.name = o.name; b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.scale.copy(o.scale); bones.set(o, b);
    const g = o.geometry, to = new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld), turn = new THREE.Matrix3().getNormalMatrix(to), lin = new THREE.Matrix3().setFromMatrix4(to), first = P.length / 3, A = g.attributes, n = A.position.count;
    g.computeBoundingSphere(); b.userData.reach = g.boundingSphere.radius;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(A.position, i).applyMatrix4(to); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(A.normal, i).applyMatrix3(turn).normalize(); N.push(v.x, v.y, v.z);
      uv.fromBufferAttribute(A.uv, i); U.push(uv.x, uv.y);
      S.push(k, 0, 0, 0); W.push(1, 0, 0, 0);
      M.forEach((m, j) => { if (o === keyed) v.fromBufferAttribute(g.morphAttributes.position[j], i).applyMatrix3(lin); else v.set(0, 0, 0); m.push(v.x, v.y, v.z); });
    }
    for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + first);
  });
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geom.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geom.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4)); geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); geom.setIndex(I);
  if (keyed) { geom.morphAttributes.position = M.map((m) => new THREE.Float32BufferAttribute(m, 3)); geom.morphTargetsRelative = true; }
  geom.userData.template = true; // (assetCache.js: shared by every unit of its kind)
  const root = new THREE.Group(), mesh = new THREE.SkinnedMesh(geom, material);
  // the same tree, a bone where a mesh was
  const grow = (from, to) => { for (const c of from.children) { let n = bones.get(c); if (!n) { n = new THREE.Object3D(); n.name = c.name; n.position.copy(c.position); n.quaternion.copy(c.quaternion); n.scale.copy(c.scale); } to.add(n); grow(c, n); } };
  grow(scene, root);
  if (keyed) { mesh.updateMorphTargets(); mesh.morphTargetDictionary = { ...keyed.morphTargetDictionary }; }
  mesh.name = 'welded'; root.add(mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(parts.map((o) => bones.get(o))));
  // (its size, taken once: measured off a copy whose bones have not been posed yet it comes out as anything)
  geom.computeBoundingBox(); mesh.boundingBox = geom.boundingBox.clone();
  geom.computeBoundingSphere(); mesh.boundingSphere = geom.boundingSphere.clone(); mesh.boundingSphere.radius *= 1.25; // (whichever way its turret points)
  for (const o of parts) o.geometry.dispose();
  return root;
}

const TURRET_RATE = 1.7, GUN_RATE = 1.1;

export class Rig {
  /** root: the unit's copy of its model. o: { lob: a howitzer's elevation, kick: how far its gun runs back, turret: rad/s,
   *  pitch: how far one belt link is, u, track: how far each belt is from the middle, u } */
  constructor(root, o = {}) {
    this.root = root; this.o = o;
    const node = (n) => root.getObjectByName(n) || null;
    this.turret = node('turret'); this.gun = node('gun'); this.chin = node('chin'); this.coil = node('coil');
    this.muzzle = node('muzzle'); this.exhaust = node('exhaust') || node('exhaustL');
    this.muzzles = ['muzzleL', 'muzzleR'].map(node).filter(Boolean);
    this.rockets = ['rocketL', 'rocketR'].map(node).filter(Boolean);
    this.rotors = [];
    for (const [name, axis, way] of [['rotor_main', 'y', 1], ['rotor_second', 'y', -1], ['rotor_tail', 'x', 1]]) {
      const r = node(name);
      if (!r) continue;
      this.rotors.push({ r, axis, rate: way * (axis === 'y' ? 30 : 40) });
      const size = r.userData.reach || 1;
      if (axis === 'x') continue;
      const disc = new THREE.Mesh(DISC, BLUR_MAT); disc.scale.setScalar(size); disc.renderOrder = FIRST;
      r.add(disc);
    }
    this.belts = null;
    root.traverse((m) => { if (m.isMesh && m.morphTargetDictionary && !this.belts) this.belts = m; });
    if (this.belts) {
      this.belts.customDepthMaterial = BELT_SHADOW;
      const d = this.belts.morphTargetDictionary;
      this.keys = d.roll != null ? [[d.roll, 0]] : [[d.rollL, 1], [d.rollR, -1]].filter(([i]) => i != null);
      this.phase = this.keys.map(() => Math.random());
    }
    if (this.gun) this.gunRest = this.gun.position.clone();
    this.yaw = 0; this.elev = o.rest || 0; this.sway = 0; this.lean = 0; this._sv = 0; this._speed = 0; this._yaw0 = null; this._kick = 0;
    this.flames = this.vapour = null;
    const pipe = node('burnerL'), tip = node('tipL'), on = (geom, mat, at, w, len) => { const f = new THREE.Mesh(geom, mat); f.position.set(0, at.position.y, at.position.z); f.scale.set(w, w, len); f.renderOrder = FIRST; at.parent.add(f); return f; };
    if (pipe) this.flames = on(FLAMES, FLAME_MAT, pipe, 0.34, 3.4);
    if (tip) { this.vapour = on(RIBBONS, VAPOUR_MAT, tip, 0.12, 0.01); this.vapour.visible = false; }
    // What never moves on the part it is on
    const moves = new Set([root, this.turret, this.gun, this.chin, this.coil, this.flames, this.vapour, ...this.rotors.map((q) => q.r)]);
    root.traverse((o) => { if (!moves.has(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  }

  /** Once a frame. actor: the unit; target: what it is fighting; aim: false while it has none in reach (guns forward). */
  tick(dt, actor, target, aim = true) {
    const root = actor.root, yaw = root.rotation.y, p = root.position;
    const s = Math.sin(yaw), c = Math.cos(yaw), v = (actor._vx || 0) * s + (actor._vz || 0) * c;
    const turn = this._yaw0 === null ? 0 : clamp(wrap(yaw - this._yaw0) / dt, -3, 3);
    this._yaw0 = yaw;
    if (actor._asleep) return;   // (nobody sees it)
    if (this.belts) {
      const half = this.o.track || 1.5, link = this.o.pitch || 0.19, w = this.belts.morphTargetInfluences;
      for (let i = 0; i < this.keys.length; i++) {
        const [key, side] = this.keys[i];
        // (never more than a third of a link a frame: past half of one it would look as if it ran backwards)
        this.phase[i] = (this.phase[i] + clamp((v - turn * half * side) * dt / link, -0.34, 0.34) + 1) % 1;
        w[key] = this.phase[i];
      }
      // On its springs: it squats when it pulls away, dips when it stops, and rocks from its own gun
      const push = clamp((v - this._speed) / dt, -30, 30); this._speed = v;
      this._sv += (-this.sway * 90 - this._sv * 9 - push * 0.1) * dt;
      this.sway = clamp(this.sway + this._sv * dt, -0.07, 0.07);
      this.lean += (clamp(turn * v * 0.006, -0.05, 0.05) - this.lean) * (1 - Math.exp(-dt * 5));
    }
    this._lay(dt, actor, target, aim);
    for (const { r, axis, rate } of this.rotors) r.rotation[axis] += dt * rate;
    if (this.flames) {
      const hot = 0.82 + Math.sin(actor._tacticalTime * 47 + actor._phase) * 0.1 + Math.sin(actor._tacticalTime * 83) * 0.08 + (actor.state === 'egress' ? 0.45 : 0);
      this.flames.scale.z = 3.4 * hot;
      this._pull = (this._pull || 0) + (clamp(Math.abs(turn) * 1.4 - 0.35, 0, 1) - (this._pull || 0)) * (1 - Math.exp(-dt * 4));
      if (this.vapour) { this.vapour.visible = this._pull > 0.04; this.vapour.scale.z = 0.01 + this._pull * 11; }
    }
  }

  /** The guns onto the target. */
  _lay(dt, actor, target, aim) {
    const g = this.turret || this.chin;
    if (!g && !this.gun) return;
    const p = actor.root.position, dx = target.x - p.x, dz = target.z - p.z, dist = Math.hypot(dx, dz) || 1;
    const want = aim ? wrap(Math.atan2(dx, dz) - actor.root.rotation.y) : 0;
    this.yaw = turnToward(this.yaw, this.chin ? clamp(want, -1.6, 1.6) : want, (this.o.turret || TURRET_RATE) * dt);
    if (g) g.rotation.y = this.yaw;
    const up = Math.atan2(target.y * 0.5 + 8 - p.y - 2, dist);
    const goal = !aim ? this.o.rest || 0 : this.o.lob ? clamp(Math.atan2(36, dist / 2.4), .3, 1.15) /* (as spawnArtilleryShell throws it: 2.4 s in the air, however far) */ : clamp(up, this.chin ? -0.9 : -0.08, this.chin ? 0.35 : 0.5);
    this.elev += clamp(goal - this.elev, -GUN_RATE * dt, GUN_RATE * dt);
    const tube = this.gun || this.chin;
    tube.rotation.x = -this.elev;
    if (this.gun) {
      // It goes back at once and comes out slowly
      this._kick = Math.max(this._kick * Math.exp(-dt * 3.2), (actor._recoil || 0) > 0.9 ? 1 : 0);
      const back = this._kick * (this.o.kick || 0.75);
      this.gun.position.set(this.gunRest.x, this.gunRest.y - Math.sin(this.elev) * back, this.gunRest.z - Math.cos(this.elev) * back);
      if (this._kick === 1 && this.belts) this._sv -= 0.55;
    }
  }
}
