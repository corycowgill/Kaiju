import * as THREE from 'three';
import { groundY } from './groundStand.js';
import { disposeInstance, markShared } from './assetCache.js';
import { puffs, releasePowerPart, randStable } from './powerVfx.js';
import { flipTexture } from './vfx.js';
import { fxEye } from './fxBatch.js';
import { isMobile } from './quality.js';

// Pickups dropped from destroyed buildings / kills.
// types: 'hp' (a heart), 'rage' (a bolt), 'score' (a gold star)

const TYPE_INFO = {
  hp:    { color: 0xff1f38, glow: 0xff3a5c, name: 'HEAL +25' },
  rage:  { color: 0x1f8dff, glow: 0x3a9dff, name: 'RAGE +30' },
  score: { color: 0xffb81f, glow: 0xffb030, name: 'BONUS +500' },
};

// One set of geometry and one set of materials per type, shared by every
// pickup. Each `new Pickup` used to build 4-5 geometries and 3 materials of
// its own: an ultimate that levelled 200 buildings dropped ~130 at once, i.e.
// ~600 geometry uploads and ~390 program lookups in one frame.
// Each is one cut jewel: a shape that says what it is from across a street, its front ground to a ridge so its faces catch the
// light one after another as it turns. (They were bars nailed together inside a soap bubble.)
function _jewel(pts, deep) {
  const P = [], cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, n = pts.length;
  const inner = pts.map(([x, y]) => [cx + (x - cx) * 0.7, cy + (y - cy) * 0.7]);
  const tri = (a, b, c) => P.push(...a, ...b, ...c);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = pts[i], b = pts[j], c = inner[i], d = inner[j];
    for (const s of [1, -1]) {
      const A = [a[0], a[1], s * deep * 0.3], B = [b[0], b[1], s * deep * 0.3], C = [c[0], c[1], s * deep], D = [d[0], d[1], s * deep], M = [cx, cy, s * deep * 1.25];
      if (s > 0) { tri(A, B, D); tri(A, D, C); tri(C, D, M); } else { tri(B, A, D); tri(D, A, C); tri(D, C, M); }
    }
    const e = [a[0], a[1], deep * 0.3], f = [b[0], b[1], deep * 0.3], g = [a[0], a[1], -deep * 0.3], h = [b[0], b[1], -deep * 0.3];
    tri(g, h, f); tri(g, f, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  return geo;
}
// (outlines counter-clockwise, about 3.2 u high)
const _heart = Array.from({ length: isMobile ? 18 : 28 }, (_, i, n = isMobile ? 18 : 28) => { const t = -i / n * Math.PI * 2 + Math.PI, s = Math.sin(t); return [1.62 * s * s * s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.1 + 0.2]; });
const _boltGeo = () => { // (not a shape with one middle: cut out and chamfered instead)
  const s = new THREE.Shape([[0.75, 2], [-1.15, -0.32], [-0.12, -0.32], [-0.72, -2], [1.2, 0.52], [0.22, 0.52]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.16, bevelOffset: -0.1, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -0.18); return g;
};
const _star = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.78 : 1.8; return [Math.cos(a) * r, Math.sin(a) * r]; });
const _G = { hp: _jewel(_heart, 0.62), rage: _boltGeo(), score: _jewel(_star, 0.55) };
markShared(_G.hp, _G.rage, _G.score);
const _M = {};
function _mats(type) {
  if (_M[type]) return _M[type];
  const info = TYPE_INFO[type];
  return (_M[type] = {
    // Emissive kept below the bloom threshold's blow-out range: at 0.9 the
    // blue rage orb (plus halo + beam stacking additively in bloom) read as
    // a white-blue flare next to the kaiju when wave-end kills dropped several.
    body: new THREE.MeshStandardMaterial({ color: info.color, emissive: info.color, emissiveIntensity: 0.42, roughness: 0.18, metalness: 0.3 }),
  });
}

export class Pickup {
  constructor(type, x, y, z) {
    this.type = type;
    this.dead = false;
    this.life = 14.0; // expires after 14 seconds
    this.bobPhase = Math.random() * Math.PI * 2;

    const M = _mats(type);
    const root = new THREE.Group();
    root.position.set(x, y, z); this.y0 = y; this.g = 0;

    const body = new THREE.Mesh(_G[type], M.body);
    root.add(body);
    this.body = body;

    // Its light, in the effects' own cards (drawn with all the others): a shaft it hangs in and strands that wind round it,
    // sparks that rise out of it, and now and then a glint off one of its faces
    const glow = TYPE_INFO[type].glow;
    this.aura = puffs(root, 3, flipTexture, { sheet: 'energy_wisp_8x8', energy: true, color: glow });
    this.sparks = puffs(root, 8, flipTexture, { hot: true, ember: true, color: glow });
    this.star = puffs(root, 1, flipTexture, { star: true, color: glow });
    this.age = 0; this.seed = Math.floor(Math.random() * 300);

    this.root = root;
    this._shine(0);
  }

  _shine(dt) {
    const T = (this.age += dt), on = Math.min(1, T * 4) * (this.life < 3 ? 0.35 + 0.65 * Math.abs(Math.sin(this.life * 5)) : 1), y0 = this.body.position.y, foot = 0.2 - this.y0;
    // (0: the shaft, from the ground up through it; 1, 2: the strands)
    this.aura.set(0, 0, foot + 4.6, 0, 2.2 + 0.3 * Math.sin(T * 3), 9.6, 0, 0.26 * on, (T * 20) % 63);
    for (let i = 1; i < 3; i++) { const s = (5.2 + 0.5 * Math.sin(T * 2.3 + i * 2)) * (i === 1 ? 1 : 0.8); this.aura.set(i, 0, y0, 0, s, s, (i === 1 ? -1 : 1.3) * T + i * 2, 0.36 * on, (T * 24 + i * 25) % 63); }
    for (let i = 0; i < 8; i++) {
      const u = (T * 0.55 + randStable(this.seed + i, 0, 1)) % 1, a = randStable(this.seed + i + 9, 0, 6.28) + u * 4, r = 1.9 * (1 - u * 0.55);
      this.sparks.set(i, Math.cos(a) * r, foot + u * 7.5, Math.sin(a) * r, randStable(i + 5, 0.22, 0.42), 0, 0, on * Math.min(1, u * 6) * (1 - u));
    }
    const g = (T + this.seed * 0.01) % 1.6, q = g / 0.28;
    this.star.set(0, 0.55, y0 + 0.75, 0, 3.4 + 3 * q, 2.8 + 2.2 * q, 0.2, q < 1 ? on * Math.sin(q * Math.PI) : 0);
    this.aura.flush();
  }

  update(dt, world, kaijuPos) {
    if (this.dead) return false;
    this.life -= dt;
    if (this.life <= 0) { this.destroy(); return false; }

    // (it hangs over the ground there is: down into a crater, up again over its rim)
    const g = groundY(this.root.position.x, this.root.position.z); this.g += (g - this.g) * (1 - Math.exp(-dt * 9)); this.root.position.y = this.y0 + this.g;
    this.bobPhase += dt * 2.5;
    const come = Math.min(1, this.age * 3.2), pop = 1 + 0.45 * Math.sin(come * Math.PI); // (it springs out when it drops)
    this.body.position.y = 1.5 + Math.sin(this.bobPhase) * 0.35;
    // (it swings to and fro facing the lens: turning right round, it was half its time a line)
    this.body.rotation.y = Math.atan2(fxEye.x - this.root.position.x, fxEye.z - this.root.position.z) + Math.sin(this.age * 2.1 + this.seed) * 0.8;
    this.body.scale.setScalar(come * pop);
    this._shine(dt);

    // Magnet toward kaiju when close
    const dx = kaijuPos.x - this.root.position.x;
    const dz = kaijuPos.z - this.root.position.z;
    const dist2 = dx * dx + dz * dz;
    if (dist2 < 25 * 25) {
      const f = 1 - Math.pow(0.94, dt * 60); // (6% a frame at 60 fps: the same pull at any)
      this.root.position.x += dx * f;
      this.root.position.z += dz * f;
    }

    // Pickup
    if (dist2 < 8 * 8) {
      const p = this.root.position;
      if (world.spawnHitPulse) { world.spawnHitPulse(p.clone().setY(p.y + 2), TYPE_INFO[this.type].glow); world.spawnHitPulse(p.clone().setY(p.y + 5), TYPE_INFO[this.type].glow); }
      world.onPickup?.(this.type, p.clone());
      this.destroy();
      return true;
    }
    return false;
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    for (const p of [this.aura, this.sparks, this.star]) releasePowerPart(p.mesh); // (back to the pool of cards)
    this.root.parent && this.root.parent.remove(this.root);
    disposeInstance(this.root);
  }
}

// Roll a random pickup type. Building drops favor HP/Rage; enemy drops favor Rage/Score.
// (scarce: in a Havoc run one building in seven drops something, not two in three. A street of them healed the kaiju and
// filled its rage faster than an army could hurt it)
export function rollDrop(source = 'building', scarce = false) {
  const r = Math.random();
  if (source === 'building' && scarce) {
    if (r < 0.85) return null;
    if (r < 0.91) return 'hp';
    if (r < 0.95) return 'rage';
    return 'score';
  }
  if (source === 'building') {
    if (r < 0.35) return null;       // 65% chance to drop
    if (r < 0.55) return 'hp';
    if (r < 0.85) return 'rage';
    return 'score';
  } else {
    if (r < 0.55) return null;       // 45% chance to drop
    if (r < 0.65) return 'hp';
    if (r < 0.85) return 'rage';
    return 'score';
  }
}
